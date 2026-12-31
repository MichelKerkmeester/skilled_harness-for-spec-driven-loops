// ───────────────────────────────────────────────────────────────────
// MODULE: Cross-Run Spend Window
// ───────────────────────────────────────────────────────────────────
//
// A bot's declared budget bounds one run. This module adds an optional
// rolling window over what a bot spends across runs: metered run records plus
// each credential gateway request read once from the gateway ledger. When the
// sum reaches the cap after a run record is written, the bot is paused
// through the existing paused switch, with one inbox notice and one small
// state record. The notice, state record and switch are written in that
// order and each write is safe to repeat, so an interrupted pause converges
// on the next evaluation.
//
// The state record holds only instants and the notice id, never a dollar
// figure: the ledger of truth stays the run records and the gateway ledger.
// A resume records a floor instant so spend dispatched before it no longer
// counts toward the window. A damaged state record or an unreadable gateway
// ledger fails closed to paused rather than reading as zero.

import { randomBytes } from 'node:crypto';
import { chmodSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { writeStateAtomic } from '../engine/atomic-state.js';
import { latestSpendOwner, readGatewaySpend } from './gateway.js';
import { listNeedsYouItems } from './needs-you.js';
import { raiseFailureNotice } from './routine-state.js';
import { costSourceBasis } from './run-cost.js';
import { identityStatePaths, isSafeSegment, STATE_DIR_MODE, STATE_FILE_MODE } from './state-root.js';
import { setSwitch } from './switches.js';

import type { Budget } from './definition.js';
import type { Result } from './repo-config.js';
import type { GatewaySpendOwner } from './gateway.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The schema version this runtime writes and accepts in a spend-window state file. */
export const SPEND_WINDOW_SCHEMA_VERSION = 1;

/** The default rolling window length in hours when a bot sets a cap and no length. */
export const DEFAULT_WINDOW_HOURS = 24;

/** The most fractional hours a window may take. */
export const MAX_WINDOW_HOURS = 720;

/** The non-prompt placeholder a spend-window notice stores, since an item requires prompt text. */
export const SPEND_WINDOW_PROMPT_PLACEHOLDER = 'spend-window notice';

/** The per-bot spend-window state: instants and the notice id, never a dollar figure. */
export interface SpendWindowState {
  schemaVersion: 1;
  /** When the window pause was recorded; null while the bot runs or after a resume. */
  pausedAt: string | null;
  /** The notice id of the pause; null after a resume. */
  itemId: string | null;
  /** When the operator last resumed the bot; only spend dispatched after this counts. */
  floorAt: string | null;
}

/** The state a bot has before any window pause or resume. */
export const EMPTY_SPEND_WINDOW_STATE: Readonly<SpendWindowState> = Object.freeze({
  schemaVersion: 1,
  pausedAt: null,
  itemId: null,
  floorAt: null,
});

/** A state read: the state, and whether a file was there but did not read. */
export interface SpendWindowStateRead {
  state: SpendWindowState;
  damaged: boolean;
}

/** One run's spend as a host recorded it in the shared state service. */
export interface SharedSpendEntry { host: string; runId: string; at: string; usd: number }

/** What windowSpend reads to sum a bot's spend. */
export interface WindowSpendInput {
  stateRoot: string;
  identity: string;
  botId: string;
  windowHours: number;
  now?: Date;
  /** The instant the window starts windowHours before; defaults to now. */
  anchorAt?: Date;
  /** Other hosts' recorded spend in shared mode; null when the shared list could not be read, which fails closed; absent outside shared mode. */
  otherHosts?: readonly SharedSpendEntry[] | null;
}

/** What evaluateSpendWindow reads to check a bot's window after a run. */
export interface EvaluateSpendWindowInput {
  stateRoot: string;
  identity: string;
  botId: string;
  /** The bot's budget; without maxWindowCostUsd the window is off and nothing is read or written. */
  budget: Pick<Budget, 'maxWindowCostUsd' | 'windowHours'>;
  /** The repository's needs-you expiry, in days, for the notice. */
  expiryDays: number;
  /** The run that triggered this evaluation, used in a new notice id. */
  runId?: string;
  /** The triggering run's dispatch instant, so a run longer than the window still counts. */
  dispatchedAt?: Date;
  now?: Date;
  /** Other hosts' recorded spend in shared mode; null when the shared list could not be read, which fails closed; absent outside shared mode. */
  otherHosts?: readonly SharedSpendEntry[] | null;
}

/** What one evaluation found. */
export interface SpendWindowEvaluation {
  paused: boolean;
  itemId: string | null;
  /** The summed spend when it was read, or null when no window is set or the read failed. */
  spentUsd: number | null;
  /** True when an unreadable ledger or damaged state record forced the pause. */
  unreadable: boolean;
}

/** The fields of one run record this module reads. */
interface RecordFields {
  runId: string;
  botId: string;
  at: string;
  requestId: string | null;
  cost: number | null;
  source: string | null;
}

// ───────────────────────────────────────────────────────────────────
// 2. PATHS & STATE
// ───────────────────────────────────────────────────────────────────

/** The spend-window state file of one bot. Creates nothing. */
export function spendWindowFile(stateRoot: string, identity: string, botId: string): string {
  return join(identityStatePaths(stateRoot, identity).spendWindows, `${botId}.json`);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isInstant(value: unknown): value is string {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value));
}

/**
 * Read one bot's spend-window state. A missing file is empty, an unsafe id is empty, and a file
 * that is unreadable, damaged or carries an unknown key reads as damaged so the caller fails closed.
 */
export function readSpendWindowState(stateRoot: string, identity: string, botId: string): SpendWindowStateRead {
  const empty: SpendWindowStateRead = { state: { ...EMPTY_SPEND_WINDOW_STATE }, damaged: false };
  const damaged: SpendWindowStateRead = { state: { ...EMPTY_SPEND_WINDOW_STATE }, damaged: true };
  if (!isSafeSegment(botId)) return empty;
  let raw: string;
  try {
    raw = readFileSync(spendWindowFile(stateRoot, identity, botId), 'utf8');
  } catch (error: unknown) {
    return (error as NodeJS.ErrnoException).code === 'ENOENT' ? empty : damaged;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    return damaged;
  }
  if (!isPlainObject(parsed)) return damaged;
  const allowed = new Set(Object.keys(EMPTY_SPEND_WINDOW_STATE));
  for (const key of Object.keys(parsed)) if (!allowed.has(key)) return damaged;
  if (parsed.schemaVersion !== SPEND_WINDOW_SCHEMA_VERSION) return damaged;
  for (const key of ['pausedAt', 'floorAt'] as const) {
    const value = parsed[key];
    if (value !== undefined && value !== null && !isInstant(value)) return damaged;
  }
  const itemId = parsed.itemId;
  if (itemId !== undefined && itemId !== null && typeof itemId !== 'string') return damaged;
  return {
    state: {
      schemaVersion: 1,
      pausedAt: (parsed.pausedAt as string | null | undefined) ?? null,
      itemId: (itemId as string | null | undefined) ?? null,
      floorAt: (parsed.floorAt as string | null | undefined) ?? null,
    },
    damaged: false,
  };
}

/**
 * Write one bot's spend-window state by temp file and rename, owner-only. The folder is made
 * owner-only on first write, never by a read, and the file's mode is set on every write.
 */
export function writeSpendWindowState(stateRoot: string, identity: string, botId: string, state: SpendWindowState): Result<string> {
  if (!isSafeSegment(botId)) return { ok: false, reason: 'bot-id-invalid' };
  const path = spendWindowFile(stateRoot, identity, botId);
  try {
    const folder = dirname(path);
    mkdirSync(folder, { recursive: true, mode: STATE_DIR_MODE });
    chmodSync(folder, STATE_DIR_MODE);
    writeStateAtomic(path, {
      schemaVersion: SPEND_WINDOW_SCHEMA_VERSION,
      pausedAt: state.pausedAt,
      itemId: state.itemId,
      floorAt: state.floorAt,
    });
    chmodSync(path, STATE_FILE_MODE);
    return { ok: true, value: path };
  } catch (error: unknown) {
    return { ok: false, reason: 'spend-window-unwritten', detail: error instanceof Error ? error.message : String(error) };
  }
}

// ───────────────────────────────────────────────────────────────────
// 3. WINDOW SUM
// ───────────────────────────────────────────────────────────────────

function roundUsd(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

function recordFieldsOf(raw: unknown): RecordFields | null {
  if (!isPlainObject(raw)) return null;
  const identity = raw.identity;
  const dispatch = raw.dispatch;
  if (!isPlainObject(identity) || !isPlainObject(dispatch)) return null;
  const { botId, runId } = identity;
  const at = dispatch.dispatchedAt;
  if (typeof botId !== 'string' || typeof runId !== 'string' || typeof at !== 'string') return null;
  const request = raw.request;
  const requestId = isPlainObject(request) && typeof request.requestId === 'string' ? request.requestId : null;
  const budget = raw.budget;
  let cost: number | null = null;
  let source: string | null = null;
  if (isPlainObject(budget) && isPlainObject(budget.measured)) {
    const measured = budget.measured;
    if (typeof measured.costUsd === 'number' && Number.isFinite(measured.costUsd) && measured.costUsd >= 0) cost = measured.costUsd;
    if (typeof measured.costSource === 'string') source = measured.costSource;
  }
  return { runId, botId, at, requestId, cost, source };
}

/** What one walk over the run records gives: the metered sum, the highest cost of one run, and the owners the gateway ledger resolves against. */
interface RecordWalk {
  total: number;
  highest: number | null;
  byRun: Map<string, GatewaySpendOwner>;
  byRequest: Map<string, GatewaySpendOwner>;
}

/**
 * Read every run record of one identity once: the metered spend of the bot inside the window, the
 * highest metered or gateway cost of one of its finished runs inside the window, and the run and
 * request owners the gateway ledger resolves against. Each record file is read and parsed once.
 */
function walkRunRecords(
  stateRoot: string,
  identity: string,
  botId: string,
  inWindow: (iso: string) => boolean,
): Result<RecordWalk> {
  const folder = identityStatePaths(stateRoot, identity).records;
  let names: string[];
  try {
    names = readdirSync(folder);
  } catch (error: unknown) {
    const code = (error as NodeJS.ErrnoException | null)?.code;
    if (code === 'ENOENT') return { ok: true, value: { total: 0, highest: null, byRun: new Map(), byRequest: new Map() } };
    return { ok: false, reason: 'spend-records-unreadable', detail: code ?? 'unknown error' };
  }
  const byRun = new Map<string, GatewaySpendOwner>();
  const byRequest = new Map<string, GatewaySpendOwner>();
  let total = 0;
  let highest: number | null = null;
  for (const name of names) {
    if (!name.endsWith('.json')) continue;
    let raw: string;
    try {
      raw = readFileSync(join(folder, name), 'utf8');
    } catch {
      continue;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw) as unknown;
    } catch {
      continue;
    }
    const field = recordFieldsOf(parsed);
    if (field === null) continue;
    const owner: GatewaySpendOwner = { botId: field.botId, at: field.at };
    if (!byRun.has(field.runId)) byRun.set(field.runId, owner);
    if (field.requestId !== null) {
      const previous = byRequest.get(field.requestId);
      if (previous === undefined || Date.parse(field.at) >= Date.parse(previous.at)) byRequest.set(field.requestId, owner);
    }
    if (field.botId !== botId || field.cost === null) continue;
    const basis = costSourceBasis(field.source);
    if (basis !== 'metered' && basis !== 'gateway') continue;
    if (!inWindow(field.at)) continue;
    if (basis === 'metered') total += field.cost;
    if (highest === null || field.cost > highest) highest = field.cost;
  }
  return { ok: true, value: { total, highest, byRun, byRequest } };
}

/** What one window read gives: the spend sum and the cost guess, from the same walk over the run records. */
export interface WindowSpendAndGuess {
  /** The rounded sum in US dollars, the value `windowSpend` returns. */
  spentUsd: number;
  /** The highest metered or gateway cost of one finished run of the bot inside the window, null when no run qualifies. */
  highestRunCostUsd: number | null;
}

/**
 * Read one bot's window once and give both figures a drain needs: the spend sum and the guessed
 * cost of one waiting request.
 *
 * Metered run records count by their dispatch instant; gateway run records are skipped in the sum
 * and each gateway ledger request counts once by its request id. The guess is the highest metered
 * or gateway cost of one finished run of the bot inside the window, read in the same walk over
 * the run records, so each record file is read and parsed once. Subscription and unknown bases
 * and null costs never count. When the window holds no such run the guess is null, so the caller
 * counts the request as not covered. Other hosts' entries count by their dispatch instant. An
 * unreadable gateway ledger, an unreadable records folder, an unreadable shared spend list or a
 * damaged state record returns a refusal so the caller can fail closed.
 *
 * @returns The rounded sum and the rounded guess, or the refusal.
 */
export function windowSpendAndGuess(input: WindowSpendInput): Result<WindowSpendAndGuess> {
  const stateRead = readSpendWindowState(input.stateRoot, input.identity, input.botId);
  if (stateRead.damaged) return { ok: false, reason: 'spend-window-state-damaged', detail: spendWindowFile(input.stateRoot, input.identity, input.botId) };
  const now = input.now ?? new Date();
  const floorAt = stateRead.state.floorAt;
  const floorMs = floorAt === null ? null : Date.parse(floorAt);
  if (floorAt !== null && Number.isNaN(floorMs)) return { ok: false, reason: 'spend-window-state-damaged', detail: 'floorAt' };
  const anchorAt = input.anchorAt;
  const anchorMs = anchorAt !== undefined && Number.isFinite(anchorAt.getTime()) ? anchorAt.getTime() : now.getTime();
  const windowStartMs = anchorMs - input.windowHours * 3_600_000;
  const inWindow = (iso: string): boolean => {
    const at = Date.parse(iso);
    if (!Number.isFinite(at)) return false;
    if (at < windowStartMs) return false;
    if (floorMs !== null && at <= floorMs) return false;
    if (at > now.getTime()) return false;
    return true;
  };

  const records = walkRunRecords(input.stateRoot, input.identity, input.botId, inWindow);
  if (!records.ok) return records;
  let total = records.value.total;

  const ledger = readGatewaySpend(input.stateRoot, input.identity, ({ requestId, runId, readyId, runIds }) => {
    if (requestId !== null) {
      const byRequestOwner = records.value.byRequest.get(requestId);
      if (byRequestOwner !== undefined) return byRequestOwner;
      for (const id of runIds) {
        const byRunOwner = records.value.byRun.get(id);
        if (byRunOwner !== undefined) return byRunOwner;
      }
    }
    if (readyId !== null) return latestSpendOwner(runIds, (id) => records.value.byRun.get(id));
    if (runId !== null) return records.value.byRun.get(runId) ?? null;
    return null;
  });
  if (!ledger.ok) return ledger;

  const seen = new Set<string>();
  for (const entry of ledger.value) {
    if (entry.botId !== input.botId) continue;
    const key = entry.readyId !== null ? `ready:${entry.readyId}` : entry.requestId !== null ? `request:${entry.requestId}` : `run:${entry.runId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (!inWindow(entry.at)) continue;
    total += entry.usd;
  }

  if (input.otherHosts === null) return { ok: false, reason: 'spend-window-shared-unreadable', detail: 'the shared spend list could not be read' };
  if (Array.isArray(input.otherHosts)) {
    for (const entry of input.otherHosts) {
      if (!inWindow(entry.at)) continue;
      total += entry.usd;
    }
  }
  return {
    ok: true,
    value: {
      spentUsd: roundUsd(total),
      highestRunCostUsd: records.value.highest === null ? null : roundUsd(records.value.highest),
    },
  };
}

/**
 * Sum one bot's spend inside its rolling window and after its resume floor, the value
 * `windowSpendAndGuess` gives as `spentUsd`. Kept for the callers that read the sum alone.
 *
 * @returns The rounded sum in US dollars, or the refusal `windowSpendAndGuess` gives.
 */
export function windowSpend(input: WindowSpendInput): Result<number> {
  const read = windowSpendAndGuess(input);
  return read.ok ? { ok: true, value: read.value.spentUsd } : read;
}

// ───────────────────────────────────────────────────────────────────
// 4. SHARED SPEND LIST
// ───────────────────────────────────────────────────────────────────

/**
 * Parse a shared spend list as a host recorded it in the shared state service.
 *
 * Nothing stored yet (null or undefined) is an empty list. Any other shape than
 * `{ schemaVersion: 1, entries: [...] }` with well-formed entries, or any bad entry, is null so
 * the caller fails closed rather than reading a damaged list as zero.
 *
 * @returns The entries, an empty list when nothing is stored, or null when the value is damaged.
 */
export function parseSharedSpend(value: unknown): SharedSpendEntry[] | null {
  if (value === null || value === undefined) return [];
  if (!isPlainObject(value)) return null;
  if (value.schemaVersion !== 1 || !Array.isArray(value.entries)) return null;
  const entries: SharedSpendEntry[] = [];
  for (const rawEntry of value.entries) {
    if (!isPlainObject(rawEntry)) return null;
    const { host, runId, at, usd } = rawEntry;
    if (typeof host !== 'string' || typeof runId !== 'string' || !isInstant(at)) return null;
    if (typeof usd !== 'number' || !Number.isFinite(usd) || usd < 0) return null;
    entries.push({ host, runId, at, usd });
  }
  return entries;
}

/**
 * Build the next shared spend list from the entries hosts already recorded.
 *
 * Entries older than the window are dropped and any entry for the added run is replaced, then
 * the added entry is appended when one is given, so a repeated write for one run never appears
 * twice in the list.
 *
 * @returns A new list with the surviving entries and the added entry last.
 */
export function nextSharedSpend(
  entries: readonly SharedSpendEntry[],
  add: SharedSpendEntry | null,
  windowHours: number,
  now: Date,
): SharedSpendEntry[] {
  const cutoffMs = now.getTime() - windowHours * 3_600_000;
  const kept = entries.filter((entry) => {
    const atMs = Date.parse(entry.at);
    if (!Number.isFinite(atMs) || atMs < cutoffMs) return false;
    if (add !== null && entry.runId === add.runId) return false;
    return true;
  });
  return add === null ? kept : [...kept, add];
}

// ───────────────────────────────────────────────────────────────────
// 5. EVALUATION & PAUSE
// ───────────────────────────────────────────────────────────────────

function formatUsd(value: number): string {
  const rounded = roundUsd(value);
  if (Number.isInteger(rounded)) return `$${rounded}`;
  const fixed = rounded.toFixed(6).replace(/0+$/, '').replace(/\.$/, '');
  const decimals = fixed.split('.')[1]?.length ?? 0;
  return `$${decimals < 2 ? rounded.toFixed(2) : fixed}`;
}

/** The sentence a spend-window notice shows when the cap was reached, naming the bot and how to resume. */
function capQuestion(botId: string, sumUsd: number, capUsd: number, windowHours: number): string {
  return `Bot ${botId} reached its spend window: spent ${formatUsd(sumUsd)} of ${formatUsd(capUsd)} across ${windowHours} hours. It is paused; run: bots resume ${botId}.`;
}

/** The sentence a spend-window notice shows when the spend could not be read, and the bot was paused closed. */
function unreadableQuestion(botId: string, capUsd: number, windowHours: number): string {
  return `Bot ${botId} reached its spend window of ${formatUsd(capUsd)} across ${windowHours} hours, but the spend could not be read. It is paused; run: bots resume ${botId}.`;
}

/** Whether a question was written by this module for one bot. */
export function isSpendWindowQuestion(botId: string, question: string): boolean {
  return question.startsWith(`Bot ${botId} reached its spend window`);
}

function findOpenSpendNotice(stateRoot: string, identity: string, botId: string, now: Date): string | null {
  const listed = listNeedsYouItems(stateRoot, identity, now);
  return listed.items.find(
    (entry) => entry.state === 'open' && entry.item.botId === botId && isSpendWindowQuestion(botId, entry.item.question),
  )?.item.id ?? null;
}

function newSpendItemId(botId: string, runId: string | undefined, now: Date): string {
  const seed = runId !== undefined && isSafeSegment(runId) ? runId : String(now.getTime());
  return `spend-window-${botId}-${seed}-${randomBytes(3).toString('hex')}`;
}

function pauseWithNotice(input: {
  stateRoot: string;
  identity: string;
  botId: string;
  state: SpendWindowState;
  damaged: boolean;
  itemId: string;
  question: string;
  now: Date;
  expiryDays: number;
}): Result<string> {
  // Notice first so a stop leaves something the operator can see, then the state record, then the switch.
  const notice = raiseFailureNotice({
    stateRoot: input.stateRoot,
    identity: input.identity,
    botId: input.botId,
    runId: input.itemId,
    reason: 'spend-window',
    prompt: SPEND_WINDOW_PROMPT_PLACEHOLDER,
    expiryDays: input.expiryDays,
    noticeId: input.itemId,
    question: input.question,
    notice: 'spend',
    now: input.now,
  });
  if (!notice.ok) return notice;
  const pausedAt = input.damaged ? input.now.toISOString() : input.state.pausedAt ?? input.now.toISOString();
  const floorAt = input.damaged ? null : input.state.floorAt;
  const written = writeSpendWindowState(input.stateRoot, input.identity, input.botId, {
    schemaVersion: SPEND_WINDOW_SCHEMA_VERSION,
    pausedAt,
    itemId: input.itemId,
    floorAt,
  });
  if (!written.ok) return written;
  const switched = setSwitch(input.stateRoot, input.identity, input.botId, 'paused', input.now);
  if (!switched.ok) return switched;
  return { ok: true, value: input.itemId };
}

/**
 * Check one bot's spend window after a run record is written, and pause it through the existing
 * paused switch when its spend reaches the cap or cannot be read.
 *
 * A bot with no maxWindowCostUsd returns before reading the ledger, records or state files. An
 * already paused bot keeps its first notice id and repairs a missing notice or switch. Every
 * step is safe to repeat, so an interrupted pause converges on the next evaluation.
 *
 * @returns Whether the bot is paused, the notice id and the sum found; a refusal only when a write failed.
 */
export function evaluateSpendWindow(input: EvaluateSpendWindowInput): Result<SpendWindowEvaluation> {
  const cap = input.budget.maxWindowCostUsd;
  if (cap === undefined) {
    return { ok: true, value: { paused: false, itemId: null, spentUsd: null, unreadable: false } };
  }
  const windowHours = input.budget.windowHours ?? DEFAULT_WINDOW_HOURS;
  const now = input.now ?? new Date();
  const stateRead = readSpendWindowState(input.stateRoot, input.identity, input.botId);
  const openNotice = () => findOpenSpendNotice(input.stateRoot, input.identity, input.botId, now);

  if (stateRead.damaged) {
    const itemId = openNotice() ?? newSpendItemId(input.botId, input.runId, now);
    const paused = pauseWithNotice({
      stateRoot: input.stateRoot,
      identity: input.identity,
      botId: input.botId,
      state: stateRead.state,
      damaged: true,
      itemId,
      question: unreadableQuestion(input.botId, cap, windowHours),
      now,
      expiryDays: input.expiryDays,
    });
    if (!paused.ok) return paused;
    return { ok: true, value: { paused: true, itemId: paused.value, spentUsd: null, unreadable: true } };
  }

  const spent = windowSpend({
    stateRoot: input.stateRoot,
    identity: input.identity,
    botId: input.botId,
    windowHours,
    now,
    ...(input.dispatchedAt !== undefined ? { anchorAt: input.dispatchedAt } : {}),
    ...(input.otherHosts !== undefined ? { otherHosts: input.otherHosts } : {}),
  });

  // An already paused bot stays paused until the operator resumes it, even if the window has since rolled past.
  if (stateRead.state.pausedAt !== null) {
    const itemId = stateRead.state.itemId ?? openNotice() ?? newSpendItemId(input.botId, input.runId, now);
    const question = spent.ok
      ? capQuestion(input.botId, spent.value, cap, windowHours)
      : unreadableQuestion(input.botId, cap, windowHours);
    const repaired = pauseWithNotice({
      stateRoot: input.stateRoot,
      identity: input.identity,
      botId: input.botId,
      state: stateRead.state,
      damaged: false,
      itemId,
      question,
      now,
      expiryDays: input.expiryDays,
    });
    if (!repaired.ok) return repaired;
    return { ok: true, value: { paused: true, itemId: repaired.value, spentUsd: spent.ok ? spent.value : null, unreadable: !spent.ok } };
  }

  if (!spent.ok) {
    const itemId = openNotice() ?? newSpendItemId(input.botId, input.runId, now);
    const paused = pauseWithNotice({
      stateRoot: input.stateRoot,
      identity: input.identity,
      botId: input.botId,
      state: stateRead.state,
      damaged: false,
      itemId,
      question: unreadableQuestion(input.botId, cap, windowHours),
      now,
      expiryDays: input.expiryDays,
    });
    if (!paused.ok) return paused;
    return { ok: true, value: { paused: true, itemId: paused.value, spentUsd: null, unreadable: true } };
  }

  if (spent.value < cap) {
    return { ok: true, value: { paused: false, itemId: null, spentUsd: spent.value, unreadable: false } };
  }

  const itemId = openNotice() ?? newSpendItemId(input.botId, input.runId, now);
  const paused = pauseWithNotice({
    stateRoot: input.stateRoot,
    identity: input.identity,
    botId: input.botId,
    state: stateRead.state,
    damaged: false,
    itemId,
    question: capQuestion(input.botId, spent.value, cap, windowHours),
    now,
    expiryDays: input.expiryDays,
  });
  if (!paused.ok) return paused;
  return { ok: true, value: { paused: true, itemId: paused.value, spentUsd: spent.value, unreadable: false } };
}

// ───────────────────────────────────────────────────────────────────
// 6. RESUME FLOOR
// ───────────────────────────────────────────────────────────────────

/**
 * Record that the operator resumed a bot, setting the floor to now and clearing the window pause.
 * A bot whose state record is undamaged and not window-paused gets no write, so a manual pause or a
 * repeated resume never advances the floor or erases counted spend.
 *
 * @returns The state file path, null when there was nothing to record, or a write refusal.
 */
export function recordSpendResume(stateRoot: string, identity: string, botId: string, now: Date = new Date()): Result<string | null> {
  if (!isSafeSegment(botId)) return { ok: false, reason: 'bot-id-invalid' };
  const read = readSpendWindowState(stateRoot, identity, botId);
  if (!read.damaged && read.state.pausedAt === null) return { ok: true, value: null };
  const written = writeSpendWindowState(stateRoot, identity, botId, {
    schemaVersion: SPEND_WINDOW_SCHEMA_VERSION,
    pausedAt: null,
    itemId: null,
    floorAt: now.toISOString(),
  });
  return written.ok ? { ok: true, value: written.value } : written;
}
