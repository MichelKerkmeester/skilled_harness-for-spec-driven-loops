// ───────────────────────────────────────────────────────────────────
// MODULE: Run Control
// ───────────────────────────────────────────────────────────────────
//
// What one may ask of a run in flight and read about it. A run's lease side
// file names its bot, its run id and its run folder, so a stop request is a
// small file beside the lease that names the run it is for, and the run's own
// control timer reads it and ends its child's process group. A steer request
// line beside the same lease carries one operator message to a run in flight,
// and its acknowledgment lines say what became of it. The progress of
// a live run is read from the size, the time and the last JSON event type of
// its stdout log, never from the output's text, because that text may hold a
// value the post-run scan has not redacted yet.
// A run's text is shown only from the cleaned steps file. The follow verb
// prints it, and this module reads its tail for the one current step, which a
// read made inside a bot run leaves out.

import { appendFileSync, closeSync, constants, existsSync, fstatSync, openSync, readdirSync, readFileSync, readSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { writeStateAtomic } from '../../../system-deep-loop/runtime/lib/deep-loop/atomic-state.js';
import { ownerAlive, processStartToken } from '../../../system-deep-loop/runtime/lib/deep-loop/loop-lock.js';
import { readRunRecord, STALLED, STOPPED_BY_OPERATOR } from './run-record.js';
import { STEP_CAPS } from './run-steps.js';
import { identityStatePaths } from './state-root.js';

import type { RunProgress, RunStep } from './activity.js';
import type { Result } from './repo-config.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

export { STALLED, STOPPED_BY_OPERATOR };

/** One run in flight, read from its lease side file, whose owner is alive. */
export interface LiveRunFile {
  botId: string;
  runId: string;
  leasePath: string;
  sidePath: string;
  ownerPid: number;
  /** The run folder the seed names, where the child's stdout log is written; null when the seed names none. */
  runFolder: string | null;
}

/** What a stop request file holds. */
export interface StopRequest {
  runId: string;
  by: string;
  at: string;
}

/**
 * The executor child a run started, as its lease side file records it. The child leads its own
 * process group, and the deadline is when the run that started it would have ended it.
 */
export interface RunChild {
  pid: number;
  pgid: number;
  startToken: string | null;
  deadline: string;
}

/** What became of the child a lease side file records. */
export type ChildState = 'none' | 'owned' | 'working' | 'ended' | 'gone';

/** How long a past-deadline child gets after SIGTERM before SIGKILL, the dispatch's own grace. */
export const ORPHAN_CHILD_GRACE_MS = 5_000;

/** How many bytes of a stdout log's tail are read for its last event. */
const TAIL_BYTES = 8192;

/** The steps file's name in a run folder. */
const STEPS_FILE = 'events.jsonl';

/** How many bytes of a steps file's tail are read for the current step. One tool record can be tens of kilobytes. */
const STEP_TAIL_BYTES = 131_072;

/** A JSON event's type word as a reader may see it: short, and only the characters event names use. */
const EVENT_WORD = /^[A-Za-z][A-Za-z0-9_.:-]{0,39}$/;

// ───────────────────────────────────────────────────────────────────
// 2. LIVE RUNS
// ───────────────────────────────────────────────────────────────────

/**
 * The start token a lease recorded for its owner, when the lease names the same
 * pid as its side file. A lease that does not parse or carries no token gives
 * none, so the pid rule alone decides.
 */
export function leaseStartToken(leasePath: string, ownerPid: number): string | null {
  try {
    const lease = JSON.parse(readFileSync(leasePath, 'utf8')) as { owner_pid?: unknown; owner_start_token?: unknown };
    if (lease.owner_pid !== ownerPid || typeof lease.owner_start_token !== 'string') return null;
    return lease.owner_start_token;
  } catch {
    return null;
  }
}

/**
 * Whether the owner a side file names still holds the lease beside it and is
 * alive. A lease naming another owner means the side file no longer serves the
 * run the lease holds, however often its old pid was reused since. The steer
 * and stop verbs and the status read share this, so they never disagree.
 */
export function leaseOwnerLives(leasePath: string, ownerPid: number): boolean {
  let leaseOwnerPid: unknown;
  try {
    leaseOwnerPid = (JSON.parse(readFileSync(leasePath, 'utf8')) as { owner_pid?: unknown }).owner_pid;
  } catch {
    leaseOwnerPid = undefined;
  }
  if (typeof leaseOwnerPid === 'number' && leaseOwnerPid !== ownerPid) return false;
  return ownerAlive(ownerPid, leaseStartToken(leasePath, ownerPid));
}

/**
 * The runs of one identity in flight: a lease side file that parses, whose
 * lease is beside it and whose owner is alive by the lease's start token.
 */
export function liveRunFiles(stateRoot: string, identity: string, botId?: string): LiveRunFile[] {
  const folder = identityStatePaths(stateRoot, identity).leases;
  let names: string[];
  try {
    names = readdirSync(folder).filter((name) => name.endsWith('.lock.run.json')).sort();
  } catch {
    return [];
  }
  const live: LiveRunFile[] = [];
  for (const name of names) {
    const sidePath = join(folder, name);
    let side: { ownerPid?: unknown; seed?: { botId?: unknown; runId?: unknown; evidence?: { runFolder?: unknown } } };
    try {
      side = JSON.parse(readFileSync(sidePath, 'utf8')) as typeof side;
    } catch {
      continue;
    }
    const ownerPid = side.ownerPid;
    if (typeof ownerPid !== 'number' || !Number.isSafeInteger(ownerPid)) continue;
    const seed = side.seed;
    if (seed === undefined || typeof seed.botId !== 'string' || typeof seed.runId !== 'string') continue;
    if (botId !== undefined && seed.botId !== botId) continue;
    const leasePath = sidePath.slice(0, -'.run.json'.length);
    if (!existsSync(leasePath)) continue;
    if (!leaseOwnerLives(leasePath, ownerPid)) continue;
    const runFolder = typeof seed.evidence?.runFolder === 'string' ? seed.evidence.runFolder : null;
    live.push({ botId: seed.botId, runId: seed.runId, leasePath, sidePath, ownerPid, runFolder });
  }
  return live;
}

// ───────────────────────────────────────────────────────────────────
// 3. STOP AND STEER
// ───────────────────────────────────────────────────────────────────

/** The stop request file beside a lease. */
export function stopFile(leasePath: string): string {
  return `${leasePath}.stop.json`;
}

/**
 * Ask the live runs of one bot to end: every one, or only the run a caller
 * names, so a chat send can end the run it started and leave the bot's other
 * runs alone. Each run reads the request on its next control tick, ends its
 * child's process group and records the stop.
 *
 * @returns The run ids asked to stop, or `no-live-run` when none matches.
 */
export function requestStop(input: { stateRoot: string; identity: string; botId: string; by: string; runId?: string; now?: Date }): Result<{ runIds: string[] }> {
  const live = liveRunFiles(input.stateRoot, input.identity, input.botId).filter((run) => input.runId === undefined || run.runId === input.runId);
  if (live.length === 0) return { ok: false, reason: 'no-live-run', detail: input.botId };
  const at = (input.now ?? new Date()).toISOString();
  for (const run of live) {
    writeStateAtomic(stopFile(run.leasePath), { runId: run.runId, by: input.by, at } satisfies StopRequest);
  }
  return { ok: true, value: { runIds: live.map((run) => run.runId) } };
}

/** The stop request for one run, or null when none names it. A request for an earlier run of the bot is not this run's. */
export function readStopRequest(leasePath: string, runId: string): StopRequest | null {
  try {
    const request = JSON.parse(readFileSync(stopFile(leasePath), 'utf8')) as Partial<StopRequest>;
    if (request.runId !== runId || typeof request.by !== 'string' || typeof request.at !== 'string') return null;
    return { runId, by: request.by, at: request.at };
  } catch {
    return null;
  }
}

/** How a steered message reaches a run: before its next model call, or after its current work. */
export type SteerMode = 'steer' | 'followUp';

/** What one steer request line holds: the message, how it should arrive and the conversation it belongs to. */
export interface SteerRequest {
  runId: string;
  messageId: string;
  mode: SteerMode;
  text: string;
  conversationId: string;
  at: string;
}

/** What became of one steer request, written beside the lease for the verb that sent it to read. */
export interface SteerAck {
  messageId: string;
  state: 'delivered' | 'refused';
  /** Why a refused steer was refused, in fixed words. It never holds the text or a value from it. */
  reason?: string;
  at: string;
}

/** The most steer lines of one run that may wait without an acknowledgment. */
export const STEER_PENDING_CAP = 20;

/** The steer request lines beside a lease, one JSON object per line in the order they were sent. */
export function steerFile(leasePath: string): string {
  return `${leasePath}.steer.jsonl`;
}

/** The steer acknowledgment lines beside a lease, one JSON object per line. */
export function steerAckFile(leasePath: string): string {
  return `${leasePath}.steer-ack.jsonl`;
}

/**
 * The one live run a steer goes to. With no run id named, exactly one live run may match. Several live runs
 * and no name is a refusal listing their ids, because guessing would steer a run the operator did not pick.
 *
 * @returns The selected run, `no-live-run` when none matches, or `multiple-live-runs` naming every live run.
 */
export function selectSteerRun(input: { stateRoot: string; identity: string; botId: string; runId?: string }): Result<LiveRunFile> {
  const live = liveRunFiles(input.stateRoot, input.identity, input.botId);
  if (input.runId !== undefined) {
    const one = live.find((run) => run.runId === input.runId);
    return one === undefined ? { ok: false, reason: 'no-live-run', detail: input.botId } : { ok: true, value: one };
  }
  if (live.length === 0) return { ok: false, reason: 'no-live-run', detail: input.botId };
  if (live.length > 1) return { ok: false, reason: 'multiple-live-runs', detail: live.map((run) => run.runId).join(', ') };
  return { ok: true, value: live[0] as LiveRunFile };
}

/** One steer request line as it reads, or null when the record does not hold that shape for this run. */
function parseSteerRequest(raw: unknown, runId: string): SteerRequest | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const record = raw as Partial<SteerRequest>;
  if (record.runId !== runId || typeof record.messageId !== 'string' || record.messageId === '') return null;
  if (record.mode !== 'steer' && record.mode !== 'followUp') return null;
  if (typeof record.text !== 'string' || typeof record.conversationId !== 'string' || typeof record.at !== 'string') return null;
  return { runId, messageId: record.messageId, mode: record.mode, text: record.text, conversationId: record.conversationId, at: record.at };
}

/** One steer acknowledgment as it reads, or null when the record does not hold that shape. */
function parseSteerAck(raw: unknown): SteerAck | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const record = raw as Partial<SteerAck>;
  if (typeof record.messageId !== 'string' || record.messageId === '' || typeof record.at !== 'string') return null;
  if (record.state !== 'delivered' && record.state !== 'refused') return null;
  return { messageId: record.messageId, state: record.state, ...(typeof record.reason === 'string' ? { reason: record.reason } : {}), at: record.at };
}

/**
 * Append one steer line beside a lease. The line is appended whole, so a reader that
 * stops at the last line feed never sees half of it.
 *
 * @returns The request as written, or `steer-write-failed` naming the error code only.
 */
export function appendSteerRequest(leasePath: string, request: Omit<SteerRequest, 'at'> & { at?: string }): Result<SteerRequest> {
  const line: SteerRequest = { ...request, at: request.at ?? new Date().toISOString() };
  try {
    appendFileSync(steerFile(leasePath), `${JSON.stringify(line)}\n`, { mode: 0o600 });
    return { ok: true, value: line };
  } catch (error: unknown) {
    return { ok: false, reason: 'steer-write-failed', detail: (error as NodeJS.ErrnoException).code ?? 'unknown error' };
  }
}

/** One steer line read from an offset, with the byte offsets that bound it in the file. */
export interface SteerLineRead {
  /** The request the line holds. */
  request: SteerRequest;
  /** The byte offset the line starts at. */
  offset: number;
  /** The byte offset just past the line, where the next line starts. */
  nextOffset: number;
}

/**
 * The steer lines of one run written from a byte offset. Only whole lines are read, so a line still being
 * written stays for the next read. Byte offsets count bytes, so a text with wide characters still lines up.
 *
 * @returns The lines in file order and the offset just past the last whole line.
 */
export function readSteerLinesFrom(leasePath: string, runId: string, offset: number): { lines: SteerLineRead[]; endOffset: number } {
  let size: number;
  try {
    size = statSync(steerFile(leasePath)).size;
  } catch {
    return { lines: [], endOffset: offset };
  }
  const start = size < offset ? 0 : offset;
  if (size <= start) return { lines: [], endOffset: start };
  let fd: number | null = null;
  try {
    fd = openSync(steerFile(leasePath), 'r');
    const buffer = Buffer.alloc(size - start);
    const read = readSync(fd, buffer, 0, buffer.length, start);
    const text = buffer.toString('utf8', 0, read);
    const lastFeed = text.lastIndexOf('\n');
    if (lastFeed === -1) return { lines: [], endOffset: start };
    const lines: SteerLineRead[] = [];
    let position = start;
    for (const line of text.slice(0, lastFeed).split('\n')) {
      const nextOffset = position + Buffer.byteLength(line, 'utf8') + 1;
      let parsed: unknown = null;
      try {
        parsed = JSON.parse(line);
      } catch {
        parsed = null;
      }
      const request = parseSteerRequest(parsed, runId);
      if (request !== null) lines.push({ request, offset: position, nextOffset });
      position = nextOffset;
    }
    return { lines, endOffset: position };
  } catch {
    return { lines: [], endOffset: start };
  } finally {
    if (fd !== null) closeSync(fd);
  }
}

/**
 * Append one acknowledgment line beside a lease. A line that cannot be written answers false, because the
 * run that owes it goes on and the verb reads a missing acknowledgment as not delivered.
 */
export function writeSteerAck(leasePath: string, ack: Omit<SteerAck, 'at'> & { at?: string }): boolean {
  const line: SteerAck = { ...ack, at: ack.at ?? new Date().toISOString() };
  try {
    appendFileSync(steerAckFile(leasePath), `${JSON.stringify(line)}\n`, { mode: 0o600 });
    return true;
  } catch {
    return false;
  }
}

/** Every acknowledgment beside a lease, in the order they were written. */
export function readSteerAcks(leasePath: string): SteerAck[] {
  let text: string;
  try {
    text = readFileSync(steerAckFile(leasePath), 'utf8');
  } catch {
    return [];
  }
  const acks: SteerAck[] = [];
  for (const line of text.split('\n')) {
    if (line === '') continue;
    try {
      const ack = parseSteerAck(JSON.parse(line));
      if (ack !== null) acks.push(ack);
    } catch {
      // A line that does not parse names no acknowledgment.
    }
  }
  return acks;
}

/** How many steer lines of one run wait with no acknowledgment yet. A message id counts once however often it was written. */
export function pendingSteerCount(leasePath: string, runId: string): number {
  const acked = new Set(readSteerAcks(leasePath).map((ack) => ack.messageId));
  const pending = new Set<string>();
  for (const { request } of readSteerLinesFrom(leasePath, runId, 0).lines) {
    if (!acked.has(request.messageId)) pending.add(request.messageId);
  }
  return pending.size;
}

// ───────────────────────────────────────────────────────────────────
// 4. PROGRESS
// ───────────────────────────────────────────────────────────────────

/**
 * Whether this process is a bot's own child, by the two marks the CLI refuses
 * writes on. A bot must not read what another bot is doing. A child that clears
 * the marks is not stopped, so this is no authentication.
 */
export function insideBotRun(env: NodeJS.ProcessEnv): boolean {
  return (env.SKILLED_BOT_RUN_ID ?? '') !== '' || env.AI_SESSION_CHILD === '1';
}

/** The end of a steps file, empty for a link, for anything but a regular file and for a file that does not read. */
function stepsTail(path: string): string {
  let fd: number | null = null;
  try {
    // Non-blocking, so a pipe put in the file's place cannot hold the read.
    fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    const stat = fstatSync(fd);
    if (!stat.isFile()) return '';
    const buffer = Buffer.alloc(Math.min(stat.size, STEP_TAIL_BYTES));
    const read = readSync(fd, buffer, 0, buffer.length, stat.size - buffer.length);
    return buffer.toString('utf8', 0, read);
  } catch {
    return '';
  } finally {
    if (fd !== null) closeSync(fd);
  }
}

/** What a step is about in one line, empty when its records in the tail do not say. */
function stepTitle(step: Record<string, unknown>): string {
  const text = step.type === 'tool' ? step.title : step.text;
  // A thought whose words are withheld is still a step the run was at.
  if (step.type === 'thinking' && (typeof text !== 'string' || text.trim() === '')) return 'Thinking';
  if (typeof text !== 'string') return '';
  const line = Array.from(text.trim().split('\n')[0] ?? '').slice(0, STEP_CAPS.title).join('');
  // A strict JSON reader refuses the whole activity payload, every bot's row included, over half a surrogate pair.
  return line.replace(/\p{Surrogate}/gu, '\ufffd');
}

/**
 * The step a run is at, from the tail of its steps file: the newest running
 * tool call, else the newest tool call, thought or speech. A run that has ended
 * is at no step. A call whose title fell out of the tail is passed over.
 */
export function readRunStep(runFolder: string | null): RunStep | null {
  if (runFolder === null) return null;
  // Held in the order of each step's newest record.
  const steps = new Map<string, Record<string, unknown>>();
  for (const line of stepsTail(join(runFolder, STEPS_FILE)).split('\n')) {
    let record: Record<string, unknown>;
    try {
      record = (JSON.parse(line) ?? {}) as Record<string, unknown>;
    } catch {
      // The first line of a tail and a line still being written do not parse.
      continue;
    }
    // A higher version may give these fields another meaning.
    if (record.v !== 1) continue;
    if (record.type === 'end') return null;
    if ((record.type !== 'tool' && record.type !== 'thinking' && record.type !== 'say') || typeof record.id !== 'string') continue;
    const key = `${record.type} ${record.id}`;
    const known = steps.get(key);
    steps.delete(key);
    // A text that still grows brings its new letters alone, and the finished one brings the whole again.
    const { add, ...changed } = record;
    const grown = typeof add === 'string' ? { text: `${typeof known?.text === 'string' ? known.text : ''}${add}`, isGrowing: true } : { isGrowing: false };
    // A later record carries only what changed, and the step began with its first one.
    steps.set(key, { ...known, ...changed, ...grown, since: known === undefined ? record.at : known.since });
  }
  const newest = [...steps.values()].reverse();
  const isGoing = (step: Record<string, unknown>): boolean => (step.type === 'tool' ? step.state === 'running' : step.isGrowing === true);
  const running = newest.filter((step) => step.type === 'tool' && isGoing(step));
  for (const step of [...running, ...newest]) {
    const kind = step.type === 'tool' ? step.kind : step.type;
    const title = stepTitle(step);
    // A run can reach its own folder, so no field is passed on unchecked.
    const since = new Date(typeof step.since === 'string' ? step.since : NaN);
    if (typeof kind !== 'string' || !EVENT_WORD.test(kind) || title === '' || Number.isNaN(since.getTime())) continue;
    return { kind, title, since: since.toISOString(), running: isGoing(step) };
  }
  return null;
}

/**
 * How far a live run has got, from its stdout log: the bytes written, when the
 * log last grew and the type word of the last JSON event. A plain-text stream
 * gives no event. A missing log gives null. With `step`, the current step is
 * read too, even while the log is empty, since some runtimes print nothing to
 * it until they end.
 */
export function readRunProgress(runFolder: string | null, options: { step?: boolean } = {}): RunProgress | null {
  if (runFolder === null) return null;
  const path = join(runFolder, 'stdout.log');
  let size: number;
  let changed: Date;
  try {
    const stat = statSync(path);
    size = stat.size;
    changed = stat.mtime;
  } catch {
    return null;
  }
  const step = options.step === true ? readRunStep(runFolder) : null;
  const current = step === null ? {} : { step };
  if (size === 0) return { outputBytes: 0, lastOutputAt: null, lastEvent: null, ...current };
  return { outputBytes: size, lastOutputAt: changed.toISOString(), lastEvent: lastEventWord(path, size), ...current };
}

/** The type word of the last whole JSON line in a log's tail, or null. */
function lastEventWord(path: string, size: number): string | null {
  const length = Math.min(size, TAIL_BYTES);
  const buffer = Buffer.alloc(length);
  let fd: number;
  try {
    fd = openSync(path, 'r');
  } catch {
    return null;
  }
  try {
    readSync(fd, buffer, 0, length, size - length);
  } catch {
    return null;
  } finally {
    closeSync(fd);
  }
  const lines = buffer.toString('utf8').split(/\r?\n/).filter((line) => line.trim() !== '');
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(lines[index] as string);
    } catch {
      continue;
    }
    if (parsed === null || typeof parsed !== 'object') continue;
    const record = parsed as { type?: unknown; event?: unknown };
    const word = typeof record.type === 'string' ? record.type : typeof record.event === 'string' ? record.event : null;
    return word !== null && EVENT_WORD.test(word) ? word : null;
  }
  return null;
}

/**
 * The line `bots stop` prints for a run that has left the live list. A stop is
 * read only while the child works, so a run that was already past its dispatch,
 * or that finished before the request landed, ended on its own reason.
 */
export function stopOutcomeLine(stateRoot: string, identity: string, botId: string, runId: string): string {
  const read = readRunRecord(stateRoot, identity, runId);
  if (!read.ok) return `bots: ${botId} run ${runId} ended; its record does not read yet`;
  const reason = read.value.record.exit.reason;
  return reason === STOPPED_BY_OPERATOR ? `bots: ${botId} run ${runId} stopped` : `bots: ${botId} run ${runId} ended ${reason} before the stop`;
}

// ───────────────────────────────────────────────────────────────────
// 5. CHILDREN OF A DEAD RUN
// ───────────────────────────────────────────────────────────────────

function readRunChild(raw: unknown): RunChild | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const child = raw as Record<string, unknown>;
  const { pid, pgid, startToken, deadline } = child;
  if (!Number.isInteger(pid) || (pid as number) <= 0 || !Number.isInteger(pgid) || (pgid as number) <= 0) return null;
  if (typeof deadline !== 'string' || Number.isNaN(Date.parse(deadline))) return null;
  return { pid: pid as number, pgid: pgid as number, startToken: typeof startToken === 'string' ? startToken : null, deadline };
}

/**
 * Whether a recorded child's process group still has a member. A group id is not handed out again
 * while the group has members, so a signal that reaches the group reaches this run's processes,
 * unless the leader's pid now leads an unrelated group, which its start token tells apart.
 */
export function childGroupAlive(child: RunChild): boolean {
  try {
    process.kill(-child.pgid, 0);
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException).code !== 'EPERM') return false;
  }
  if (child.startToken === null) return true;
  const current = processStartToken(child.pid);
  return current === null || current === child.startToken;
}

function signalGroup(pgid: number, signal: NodeJS.Signals): void {
  try {
    process.kill(-pgid, signal);
  } catch {
    // The group is already gone.
  }
}

async function waitForGroupExit(child: RunChild, ms: number): Promise<boolean> {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (!childGroupAlive(child)) return true;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return !childGroupAlive(child);
}

/**
 * Settles the child a lease side file records. A child whose run is alive belongs to that run
 * (`owned`). A child whose run is dead keeps working until the deadline that run would have
 * enforced (`working`); past it the group is ended the way a timeout ends it, SIGTERM then
 * SIGKILL after the grace (`ended`), or stays `working` when it outlives SIGKILL. With no recorded
 * child, or one whose group is gone, the answer is `none` or `gone`.
 */
export async function settleRunChild(sidePath: string, now: Date = new Date(), graceMs = ORPHAN_CHILD_GRACE_MS): Promise<{ state: ChildState; child: RunChild | null }> {
  let side: { ownerPid?: unknown; child?: unknown };
  try {
    side = JSON.parse(readFileSync(sidePath, 'utf8')) as typeof side;
  } catch {
    return { state: 'none', child: null };
  }
  const child = readRunChild(side.child);
  if (child === null) return { state: 'none', child: null };
  if (!childGroupAlive(child)) return { state: 'gone', child };
  const leasePath = sidePath.replace(/\.run\.json$/, '');
  const ownerPid = side.ownerPid;
  if (typeof ownerPid === 'number' && ownerAlive(ownerPid, leaseStartToken(leasePath, ownerPid))) return { state: 'owned', child };
  if (now.getTime() < Date.parse(child.deadline)) return { state: 'working', child };
  return endChildGroup(child, graceMs);
}

/**
 * Ends a recorded child's group the way a timeout does, SIGTERM then SIGKILL after the grace, and
 * says `ended` only once the group has no member left. A group that outlives SIGKILL, one that took
 * no signal from this user or a process in uninterruptible sleep, still works, so it is `working`
 * and whatever it holds stays held. A run whose own process is signalled ends its live child this
 * way too, so the child never outlives the run that started it.
 */
export async function endChildGroup(child: RunChild, graceMs: number): Promise<{ state: ChildState; child: RunChild }> {
  signalGroup(child.pgid, 'SIGTERM');
  if (await waitForGroupExit(child, graceMs)) return { state: 'ended', child };
  signalGroup(child.pgid, 'SIGKILL');
  return { state: (await waitForGroupExit(child, 2_000)) ? 'ended' : 'working', child };
}

/** A dead run's executor child that still works, read from the run's lease side file. */
export interface LeftoverChild {
  botId: string;
  runId: string;
  sidePath: string;
  child: RunChild;
}

/**
 * The child a parsed lease side file records when the run that wrote it is dead and the child's
 * group still works, or null. Such a child holds its bot until it ends or its deadline passes, so
 * the reads that list runs in flight show it and `bots stop` can end it.
 */
export function leftoverChildOf(side: { ownerPid?: unknown; child?: unknown }, leasePath: string): RunChild | null {
  const child = readRunChild(side.child);
  if (child === null) return null;
  const ownerPid = side.ownerPid;
  if (typeof ownerPid === 'number' && ownerAlive(ownerPid, leaseStartToken(leasePath, ownerPid))) return null;
  return childGroupAlive(child) ? child : null;
}

/** The leftover children of one identity, of one bot when it is named. */
export function leftoverChildren(stateRoot: string, identity: string, botId?: string): LeftoverChild[] {
  const folder = identityStatePaths(stateRoot, identity).leases;
  let names: string[];
  try {
    names = readdirSync(folder).filter((name) => name.endsWith('.lock.run.json')).sort();
  } catch {
    return [];
  }
  const found: LeftoverChild[] = [];
  for (const name of names) {
    const sidePath = join(folder, name);
    let side: { ownerPid?: unknown; child?: unknown; seed?: { botId?: unknown; runId?: unknown } };
    try {
      side = JSON.parse(readFileSync(sidePath, 'utf8')) as typeof side;
    } catch {
      continue;
    }
    const seed = side.seed;
    if (seed === undefined || typeof seed.botId !== 'string' || typeof seed.runId !== 'string') continue;
    if (botId !== undefined && seed.botId !== botId) continue;
    const child = leftoverChildOf(side, sidePath.slice(0, -'.run.json'.length));
    if (child !== null) found.push({ botId: seed.botId, runId: seed.runId, sidePath, child });
  }
  return found;
}

/**
 * Ends every leftover child of one bot now, its deadline treated as passed, the way a timeout
 * ends a child. Each answer is `ended`, or `working` for a group that outlived SIGKILL.
 */
export async function stopLeftoverChildren(input: { stateRoot: string; identity: string; botId: string; graceMs?: number }): Promise<Array<LeftoverChild & { state: ChildState }>> {
  const ended: Array<LeftoverChild & { state: ChildState }> = [];
  for (const leftover of leftoverChildren(input.stateRoot, input.identity, input.botId)) {
    const settled = await endChildGroup(leftover.child, input.graceMs ?? ORPHAN_CHILD_GRACE_MS);
    ended.push({ ...leftover, state: settled.state });
  }
  return ended;
}

/** The lease side files of an identity whose seed names the request. */
export function sideFilesNaming(stateRoot: string, identity: string, requestId: string): string[] {
  const folder = identityStatePaths(stateRoot, identity).leases;
  let names: string[];
  try {
    names = readdirSync(folder).filter((name) => name.endsWith('.lock.run.json')).sort();
  } catch {
    return [];
  }
  const found: string[] = [];
  for (const name of names) {
    try {
      const side = JSON.parse(readFileSync(join(folder, name), 'utf8')) as { seed?: { requestId?: unknown } };
      if (side.seed?.requestId === requestId) found.push(join(folder, name));
    } catch {
      // An unreadable side file names no request this reader can see.
    }
  }
  return found;
}
