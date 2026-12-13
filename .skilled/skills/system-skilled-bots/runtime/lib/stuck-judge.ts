// ───────────────────────────────────────────────────────────────────
// MODULE: Stuck Judge
// ───────────────────────────────────────────────────────────────────
//
// A child that loops on the same failing tool call keeps writing, so the
// stall watchdog never fires and the run spends its whole budget. A bot that
// sets `stuck_repeats` has its child's output read line by line while it
// works: each line that reports a tool error gives that error's text, and a
// run whose last errors all carry the same text, as many times in a row as
// the bot allows, is judged stuck. An error whose text changes between tries
// starts the count again, and lines that are no error leave it alone, so a
// run that meets several errors while working, or retries a tool that then
// works, goes on as it always did.

import { closeSync, openSync, readSync } from 'node:fs';
import { StringDecoder } from 'node:string_decoder';

// ───────────────────────────────────────────────────────────────────
// 1. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The longest error text compared and shown, in characters. */
export const ERROR_TEXT_MAX = 300;

/** How deep the reader looks inside one JSON line for an error. */
const JSON_DEPTH_MAX = 6;

/** A plain line reports an error when it holds the word. */
const PLAIN_ERROR = /\berror\b/i;

// ───────────────────────────────────────────────────────────────────
// 2. ERROR TEXT
// ───────────────────────────────────────────────────────────────────

function normalize(text: string): string | null {
  const collapsed = text.replace(/\s+/g, ' ').trim();
  return collapsed === '' ? null : collapsed.slice(0, ERROR_TEXT_MAX);
}

function textOf(value: unknown): string | null {
  if (typeof value === 'string') return value;
  if (value === undefined || value === null) return null;
  return JSON.stringify(value);
}

/**
 * The error a parsed JSON event reports: a tool result marked `is_error`, an
 * event of type `error`, or a tool whose status or state is `error`.
 */
function jsonError(value: unknown, depth: number): string | null {
  if (depth > JSON_DEPTH_MAX || typeof value !== 'object' || value === null) return null;
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = jsonError(item, depth + 1);
      if (found !== null) return found;
    }
    return null;
  }
  const record = value as Record<string, unknown>;
  if (record.is_error === true) return textOf(record.content) ?? textOf(record.error);
  if (record.type === 'error') return textOf(record.message) ?? textOf(record.error);
  if ((record.status === 'error' || record.state === 'error') && record.error !== undefined) return textOf(record.error);
  for (const child of Object.values(record)) {
    const found = jsonError(child, depth + 1);
    if (found !== null) return found;
  }
  return null;
}

/**
 * The tool error one output line reports, normalized, or null when it reports none.
 * A JSON line is read by its fields only, since a field name such as `is_error`
 * would otherwise read as an error on every tool result.
 */
export function errorText(line: string): string | null {
  const trimmed = line.trim();
  if (trimmed === '') return null;
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      parsed = undefined;
    }
    if (parsed !== undefined) {
      const found = jsonError(parsed, 0);
      return found === null ? null : normalize(found);
    }
  }
  return PLAIN_ERROR.test(trimmed) ? normalize(trimmed) : null;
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
  feed(chunk: string): string | null;
  /**
   * Read what the log at `path` gained since the last read and feed it. A log
   * not written yet reads as nothing.
   *
   * @returns Why the run is stuck, or null.
   */
  readLog(path: string): string | null;
}

/** How much of a log one read takes, so a burst of output is judged over several polls instead of one large read. */
const READ_CHUNK_BYTES = 256 * 1024;

/** The longest unfinished line held for its end; a longer one is dropped unread, so one endless line cannot grow the buffer. */
const PARTIAL_LINE_MAX = 1024 * 1024;

/** A judge that calls a run stuck once the same error text comes `repeats` times in a row. */
export function createStuckJudge(repeats: number): StuckJudge {
  let partial = '';
  let last: string | null = null;
  let count = 0;
  let offset = 0;
  const decoder = new StringDecoder('utf8');

  const feed = (chunk: string): string | null => {
    const lines = (partial + chunk).split(/\r?\n/);
    partial = lines.pop() ?? '';
    if (partial.length > PARTIAL_LINE_MAX) partial = '';
    for (const line of lines) {
      const found = errorText(line);
      if (found === null) continue;
      count = found === last ? count + 1 : 1;
      last = found;
      if (count >= repeats) return `the same tool error came ${count} times in a row: ${found}`;
    }
    return null;
  };

  const readLog = (path: string): string | null => {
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
