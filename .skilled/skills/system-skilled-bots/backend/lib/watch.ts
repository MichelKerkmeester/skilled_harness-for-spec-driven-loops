// MODULE: Watch Checks
// ───────────────────────────────────────────────────────────────────
//
// One rule reads one JSON number and keeps one owner-only state file under
// the identity's watches folder. The reading command runs through the
// runner's precheck process-group bound. Its stderr and error text are
// discarded. Only a parsed finite number reaches the transition and the
// state file. A missing reading writes nothing.

import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { runPrecheck } from './runner.js';
import { identityStatePaths, isSafeSegment, writeStateFile } from './state-root.js';

import type { PrecheckObservation } from './runner.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

export const WATCH_READING_TIMEOUT_MS = 30_000;
const DURATION_MAX_SECONDS = 2_592_000;
const RULE_KEYS = ['id', 'command', 'direction', 'fire_at', 'clear_at', 'lasting_seconds', 'cooling_seconds'] as const;
const STATE_KEYS = ['id', 'state', 'since', 'firedAt', 'coolingUntil', 'lastReading', 'observedAt'] as const;
const STATE_NAMES = ['armed', 'lasting', 'fired', 'cooling'] as const;

export type WatchStateName = (typeof STATE_NAMES)[number];

export interface WatchRule {
  id: string;
  command: string;
  direction: 'above' | 'below';
  fire_at: number;
  clear_at: number;
  lasting_seconds: number;
  cooling_seconds: number;
  record: boolean;
}

export interface WatchState {
  id: string;
  state: WatchStateName;
  since: string | null;
  firedAt: string | null;
  coolingUntil: string | null;
  lastReading: number | null;
  observedAt: string | null;
}

export interface WatchTransition {
  state: WatchState;
  fired: boolean;
}

export type WatchRuleRead =
  | { ok: true; value: WatchRule }
  | { ok: false; reason: 'watch-rule-missing' | 'watch-rule-invalid'; detail: string };

export type WatchCheckResult =
  | { ok: true; value: { id: string; state: WatchState | null; reading: number | null; fired: boolean } }
  | { ok: false; reason: 'watch-rule-missing' | 'watch-rule-invalid'; detail: string };

export interface WatchCheckInput {
  rulePath: string;
  checkoutRoot: string;
  stateRoot: string;
  identity: string;
  env?: NodeJS.ProcessEnv;
  nowMs?: number;
  timeoutMs?: number;
}

// ───────────────────────────────────────────────────────────────────
// 2. RULE & STATE FILES
// ───────────────────────────────────────────────────────────────────

/** The armed state a missing or damaged file reads as. */
export function initialWatchState(id: string): WatchState {
  return { id, state: 'armed', since: null, firedAt: null, coolingUntil: null, lastReading: null, observedAt: null };
}

/** The one state file a rule owns. The rule validator checks the id first. */
export function watchStateFile(stateRoot: string, identity: string, ruleId: string): string {
  return join(identityStatePaths(stateRoot, identity).watches, `${ruleId}.json`);
}

function invalid(detail: string): WatchRuleRead {
  return { ok: false, reason: 'watch-rule-invalid', detail };
}

function duration(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= DURATION_MAX_SECONDS;
}

/** Read and validate one rule. No command runs and no state is written on refusal. */
export function readWatchRule(rulePath: string, checkoutRoot: string = process.cwd()): WatchRuleRead {
  let raw: string;
  try {
    raw = readFileSync(resolve(checkoutRoot, rulePath), 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return { ok: false, reason: 'watch-rule-missing', detail: rulePath };
    }
    return invalid('the file cannot be read');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return invalid('the file is not JSON');
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return invalid('the file is not a JSON object');
  const record = parsed as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (!(RULE_KEYS as readonly string[]).includes(key) && key !== 'record') return invalid(`unknown key ${key}`);
  }
  for (const key of RULE_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(record, key)) return invalid(`missing key ${key}`);
  }
  if (typeof record.id !== 'string' || !isSafeSegment(record.id)) return invalid('id is not a safe name');
  if (typeof record.command !== 'string' || record.command.trim() === '') return invalid('command is empty');
  if (record.direction !== 'above' && record.direction !== 'below') return invalid('direction is not above or below');
  if (typeof record.fire_at !== 'number' || !Number.isFinite(record.fire_at)) return invalid('fire_at is not a finite number');
  if (typeof record.clear_at !== 'number' || !Number.isFinite(record.clear_at)) return invalid('clear_at is not a finite number');
  if (!duration(record.lasting_seconds)) return invalid(`lasting_seconds is not a whole number from 1 to ${DURATION_MAX_SECONDS}`);
  if (!duration(record.cooling_seconds)) return invalid(`cooling_seconds is not a whole number from 1 to ${DURATION_MAX_SECONDS}`);
  if (record.record !== undefined && typeof record.record !== 'boolean') return invalid('record is not a boolean');
  if (record.direction === 'above' && record.clear_at >= record.fire_at) return invalid('clear_at must be less than fire_at above');
  if (record.direction === 'below' && record.clear_at <= record.fire_at) return invalid('clear_at must be greater than fire_at below');
  return {
    ok: true,
    value: {
      id: record.id,
      command: record.command,
      direction: record.direction,
      fire_at: record.fire_at,
      clear_at: record.clear_at,
      lasting_seconds: record.lasting_seconds,
      cooling_seconds: record.cooling_seconds,
      record: record.record === true,
    },
  };
}

function timeValue(value: unknown): value is string | null {
  return value === null || (typeof value === 'string' && Number.isFinite(Date.parse(value)));
}

/** Read one state file. Missing and damaged bytes both read as armed. */
export function readWatchState(stateRoot: string, identity: string, ruleId: string): WatchState {
  const initial = initialWatchState(ruleId);
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(watchStateFile(stateRoot, identity, ruleId), 'utf8'));
  } catch {
    return initial;
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return initial;
  const record = parsed as Record<string, unknown>;
  const keys = Object.keys(record);
  if (keys.length !== STATE_KEYS.length || !STATE_KEYS.every((key) => Object.prototype.hasOwnProperty.call(record, key))) return initial;
  if (record.id !== ruleId || !(STATE_NAMES as readonly unknown[]).includes(record.state)) return initial;
  if (!timeValue(record.since) || !timeValue(record.firedAt) || !timeValue(record.coolingUntil) || !timeValue(record.observedAt)) return initial;
  if (record.lastReading !== null && (typeof record.lastReading !== 'number' || !Number.isFinite(record.lastReading))) return initial;
  if (record.state === 'lasting' && typeof record.since !== 'string') return initial;
  if (record.state === 'fired' && typeof record.firedAt !== 'string') return initial;
  if (record.state === 'cooling' && (typeof record.firedAt !== 'string' || typeof record.coolingUntil !== 'string')) return initial;
  return {
    id: ruleId,
    state: record.state as WatchStateName,
    since: record.since,
    firedAt: record.firedAt,
    coolingUntil: record.coolingUntil,
    lastReading: record.lastReading,
    observedAt: record.observedAt,
  };
}

// ───────────────────────────────────────────────────────────────────
// 3. PURE TRANSITION
// ───────────────────────────────────────────────────────────────────

/**
 * Apply one good reading at one instant. Null is a missing reading and asks
 * the caller to write nothing. All threshold comparisons are inclusive.
 */
export function transitionWatch(rule: WatchRule, state: WatchState, reading: number | null, nowMs: number): WatchTransition | null {
  if (reading === null) return null;
  const observedAt = new Date(nowMs).toISOString();
  if (rule.record) {
    return { state: { ...initialWatchState(rule.id), lastReading: reading, observedAt }, fired: false };
  }
  const firing = rule.direction === 'above' ? reading >= rule.fire_at : reading <= rule.fire_at;
  const clearing = rule.direction === 'above' ? reading <= rule.clear_at : reading >= rule.clear_at;
  const base = { ...state, lastReading: reading, observedAt };
  const armed = (): WatchTransition => ({
    state: { ...base, state: 'armed', since: null, firedAt: null, coolingUntil: null },
    fired: false,
  });
  const lasting = (since: string): WatchTransition => ({
    state: { ...base, state: 'lasting', since, firedAt: null, coolingUntil: null },
    fired: false,
  });

  if (state.state === 'armed') return firing ? lasting(observedAt) : armed();
  if (state.state === 'lasting') {
    if (clearing) return armed();
    if (firing && state.since !== null && nowMs >= Date.parse(state.since) + rule.lasting_seconds * 1000) {
      return { state: { ...base, state: 'fired', firedAt: observedAt, coolingUntil: null }, fired: true };
    }
    return lasting(state.since as string);
  }
  if (state.state === 'fired') {
    const firedAt = state.firedAt as string;
    return {
      state: {
        ...base,
        state: 'cooling',
        since: null,
        firedAt,
        coolingUntil: new Date(Date.parse(firedAt) + rule.cooling_seconds * 1000).toISOString(),
      },
      fired: false,
    };
  }
  if (state.coolingUntil !== null && nowMs < Date.parse(state.coolingUntil)) {
    return { state: { ...base, state: 'cooling' }, fired: false };
  }
  return firing ? lasting(observedAt) : armed();
}

// ───────────────────────────────────────────────────────────────────
// 4. ONE CHECK
// ───────────────────────────────────────────────────────────────────

/** Parse exactly one JSON number. Every other output is a missing reading. */
function readingOf(stdout: string): number | null {
  try {
    const parsed: unknown = JSON.parse(stdout);
    return typeof parsed === 'number' && Number.isFinite(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** Run one rule once and atomically write its next state after a good reading. */
export async function checkWatch(input: WatchCheckInput): Promise<WatchCheckResult> {
  const rule = readWatchRule(input.rulePath, input.checkoutRoot);
  if (!rule.ok) return rule;
  const env = input.env ?? process.env;
  let observation: PrecheckObservation | undefined;
  await runPrecheck(rule.value.command, input.checkoutRoot, env, input.timeoutMs ?? WATCH_READING_TIMEOUT_MS, () => {}, [], {
    pins: { stateRoot: input.stateRoot, identity: input.identity },
    onObservation: (close) => {
      observation = close;
    },
  });
  const reading = observation !== undefined && observation.code === 0 && !observation.timedOut ? readingOf(observation.stdout) : null;
  if (reading === null) return { ok: true, value: { id: rule.value.id, state: null, reading: null, fired: false } };

  const previous = rule.value.record ? initialWatchState(rule.value.id) : readWatchState(input.stateRoot, input.identity, rule.value.id);
  const transition = transitionWatch(rule.value, previous, reading, input.nowMs ?? Date.now());
  if (transition === null) return { ok: true, value: { id: rule.value.id, state: null, reading: null, fired: false } };
  // No lock: the runner holds the bot's lease across its precheck, so two runner-driven
  // checks of one bot never overlap. Two bots can name one rule file and a lease holds
  // one bot only, so each bot needs a rule id of its own. A hand-run check beside a
  // scheduled fire can at worst delay or repeat a fire, and the atomic rename keeps the
  // file whole either way.
  writeStateFile(watchStateFile(input.stateRoot, input.identity, rule.value.id), transition.state);
  return { ok: true, value: { id: rule.value.id, state: transition.state, reading, fired: transition.fired } };
}
