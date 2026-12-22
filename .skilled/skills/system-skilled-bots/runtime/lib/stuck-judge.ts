// ───────────────────────────────────────────────────────────────────
// MODULE: Stuck Judge
// ───────────────────────────────────────────────────────────────────
//
// A child that loops on the same failing tool call keeps writing, so the
// stall watchdog never fires and the run spends its whole budget. A bot that
// sets `stuck_repeats` has its child's output read line by line while it
// works. Each line is an error, a success or neither. A run is judged stuck
// when its last outcomes are the same error, as many times in a row as the
// bot allows. An error whose text differs, anywhere in it, starts the count
// again, and so does a success between two errors, so a run that meets
// several errors while working, or retries a tool that then works, goes on as
// it always did.
//
// The error text is the child's own output and may hold a secret, so the
// judge never hands it on, not even as a digest, which a short secret in a
// known sentence could be guessed back from: the reason it gives names the
// count only. It also says whether the repeated error was the executor's own
// error event, the one place a provider outage speaks for itself; an error
// inside a tool result or on a plain line may be any tool's.

import { createHash } from 'node:crypto';
import { closeSync, openSync, readSync } from 'node:fs';
import { StringDecoder } from 'node:string_decoder';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** Who reported an error: the executor in its own error event, or a tool, which covers every plain line. */
export type ErrorSource = 'executor' | 'tool';

/** What one output line says about the child's last tool call. */
export type LineOutcome = { kind: 'error'; text: string; source: ErrorSource } | { kind: 'success' } | null;

/** Why a run is stuck: a reason that holds no output, and whether the error was the executor's own. */
export interface StuckVerdict {
  detail: string;
  executorError: boolean;
}

/** How deep the reader looks inside one JSON line. */
const JSON_DEPTH_MAX = 6;

/** A plain line reports an error when it holds the word. */
const PLAIN_ERROR = /\berror\b/i;

/** The status or state values a JSON tool event reports a finished, working call with. */
const SUCCESS_STATES = new Set(['completed', 'success', 'succeeded']);

/** How much of a log one read takes, so a burst of output is judged over several polls instead of one large read. */
const READ_CHUNK_BYTES = 256 * 1024;

/** The longest unfinished line held for its end; a longer one is dropped unread, so one endless line cannot grow the buffer. */
const PARTIAL_LINE_MAX = 1024 * 1024;

// ───────────────────────────────────────────────────────────────────
// 2. LINE OUTCOMES
// ───────────────────────────────────────────────────────────────────

function normalize(text: string): string | null {
  const collapsed = text.replace(/\s+/g, ' ').trim();
  return collapsed === '' ? null : collapsed;
}

function textOf(value: unknown): string | null {
  if (typeof value === 'string') return value;
  if (value === undefined || value === null) return null;
  return JSON.stringify(value);
}

/**
 * What a parsed JSON event reports. An error is a tool result marked
 * `is_error`, an event of type `error`, or a tool whose status or state is
 * `error`. A success is a tool result not marked as an error, or a tool whose
 * status or state says it finished. An error anywhere in the event wins.
 */
function jsonOutcome(value: unknown, depth: number): LineOutcome {
  if (depth > JSON_DEPTH_MAX || typeof value !== 'object' || value === null) return null;
  const children: unknown[] = Array.isArray(value) ? value : [];
  let success = false;
  if (!Array.isArray(value)) {
    const record = value as Record<string, unknown>;
    // Only a top-level error or failed result event is the executor speaking; anything nested is a tool's report.
    const top = depth === 0;
    if (record.is_error === true) {
      return errorOf(textOf(record.content) ?? textOf(record.result) ?? textOf(record.error), top && record.type === 'result' ? 'executor' : 'tool');
    }
    if (record.type === 'error') return errorOf(textOf(record.message) ?? textOf(record.error), top ? 'executor' : 'tool');
    const state = record.status ?? record.state;
    if (state === 'error' && record.error !== undefined) return errorOf(textOf(record.error), 'tool');
    if (record.type === 'tool_result' || (typeof state === 'string' && SUCCESS_STATES.has(state))) success = true;
    children.push(...Object.values(record));
  }
  for (const child of children) {
    const found = jsonOutcome(child, depth + 1);
    if (found?.kind === 'error') return found;
    if (found?.kind === 'success') success = true;
  }
  return success ? { kind: 'success' } : null;
}

function errorOf(text: string | null, source: ErrorSource): LineOutcome {
  const normalized = text === null ? null : normalize(text);
  return normalized === null ? null : { kind: 'error', text: normalized, source };
}

/**
 * What one output line reports. A JSON line is read by its fields only, since
 * a field name such as `is_error` would otherwise read as an error on every
 * tool result, and a JSON line that reports neither, such as the model's own
 * message, leaves the count alone. A plain line holding the word `error` is
 * an error; any other plain line that is not blank counts as a success, since
 * plain output marks no tool call, and only back-to-back errors may count.
 */
export function lineOutcome(line: string): LineOutcome {
  const trimmed = line.trim();
  if (trimmed === '') return null;
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      parsed = undefined;
    }
    if (parsed !== undefined) return jsonOutcome(parsed, 0);
  }
  return PLAIN_ERROR.test(trimmed) ? errorOf(trimmed, 'tool') : { kind: 'success' };
}

/**
 * What a Codex item event reports, or undefined for any other line. An item is judged by its own
 * status only: its arguments and results are the tool's data and may hold a status or an error of
 * something else. A harmless warning is an item of type `error` without a status, so it says nothing
 * about a tool. A tool that failed or was refused may have no error field, so its content is the
 * error text, without the item id, because every attempt gets a new one.
 */
function codexItemOutcome(line: string): LineOutcome | undefined {
  let event: { type?: unknown; item?: Record<string, unknown> | null } | null;
  try {
    event = JSON.parse(line) as typeof event;
  } catch {
    return undefined;
  }
  if (typeof event?.type !== 'string' || !event.type.startsWith('item.')) return undefined;
  const status = event.item?.status;
  if (status === 'failed' || status === 'declined') return errorOf(JSON.stringify({ ...event.item, id: undefined }), 'tool');
  return status === 'completed' ? { kind: 'success' } : null;
}

/** A digest of an error text, held only in memory, so two texts of any length compare in fixed space. */
function errorDigest(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

// ───────────────────────────────────────────────────────────────────
// 3. JUDGE
// ───────────────────────────────────────────────────────────────────

/** One judge over one run's output. */
export interface StuckJudge {
  /**
   * Read the next piece of output. A line cut off at the end of the piece is
   * held until the rest arrives.
   *
   * @returns Why the run is stuck, once the same error has repeated the allowed number of times, or null.
   */
  feed(chunk: string): StuckVerdict | null;
  /**
   * Read what the log at `path` gained since the last read and feed it. A log
   * not written yet reads as nothing.
   *
   * @returns Why the run is stuck, or null.
   */
  readLog(path: string): StuckVerdict | null;
}

/**
 * A judge that calls a run stuck once the same error comes `repeats` times in a row.
 *
 * @param repeats - How many times in a row the bot allows.
 * @param options.skipWarnings - Set for a Codex run that prints JSON: its warnings are passed over and its failed tools count.
 */
export function createStuckJudge(repeats: number, options: { skipWarnings?: boolean } = {}): StuckJudge {
  let partial = '';
  let last: string | null = null;
  let count = 0;
  let offset = 0;
  const decoder = new StringDecoder('utf8');

  const feed = (chunk: string): StuckVerdict | null => {
    const lines = (partial + chunk).split(/\r?\n/);
    partial = lines.pop() ?? '';
    if (partial.length > PARTIAL_LINE_MAX) partial = '';
    for (const line of lines) {
      const codex = options.skipWarnings === true ? codexItemOutcome(line) : undefined;
      const outcome = codex === undefined ? lineOutcome(line) : codex;
      if (outcome === null) continue;
      if (outcome.kind === 'success') {
        last = null;
        count = 0;
        continue;
      }
      // The whole text is compared through its digest, so two errors that differ only past any length never match.
      const key = `${outcome.source}:${errorDigest(outcome.text)}`;
      count = key === last ? count + 1 : 1;
      last = key;
      if (count >= repeats) return { detail: `the same tool error came ${count} times in a row`, executorError: outcome.source === 'executor' };
    }
    return null;
  };

  const readLog = (path: string): StuckVerdict | null => {
    let fd: number;
    try {
      fd = openSync(path, 'r');
    } catch {
      // The child has not written its log yet.
      return null;
    }
    try {
      const buffer = Buffer.alloc(READ_CHUNK_BYTES);
      const read = readSync(fd, buffer, 0, READ_CHUNK_BYTES, offset);
      if (read === 0) return null;
      offset += read;
      return feed(decoder.write(buffer.subarray(0, read)));
    } finally {
      closeSync(fd);
    }
  };

  return { feed, readLog };
}
