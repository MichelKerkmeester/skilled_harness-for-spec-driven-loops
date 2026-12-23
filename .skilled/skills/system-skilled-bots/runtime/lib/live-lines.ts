// ───────────────────────────────────────────────────────────────────
// MODULE: Live Lines
// ───────────────────────────────────────────────────────────────────
//
// Claude Code and Pi print an answer piece by piece and then once more as a
// whole. The pieces are for the recorder, which reads them while the child
// works. They say nothing new, so they do not count against the size limit of
// a log and do not stay in the saved one.
//
// A line can be megabytes long, so it is judged by its first bytes alone. Both
// runtimes print the type of an event first.

import { randomBytes } from 'node:crypto';
import { closeSync, constants, fstatSync, openSync, readSync, renameSync, rmSync, writeSync } from 'node:fs';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The events that only repeat, or are repeated by, a whole message. */
const LIVE_EVENTS: ReadonlyMap<string, ReadonlySet<string>> = new Map([
  ['cli-claude-code', new Set(['stream_event'])],
  ['cli-pi', new Set(['message_update', 'tool_execution_start', 'tool_execution_update', 'tool_execution_end', 'turn_end', 'agent_end'])],
]);

/** How much of a line is looked at. */
const HEAD_BYTES = 128;
const EVENT_TYPE = /^\{"type":"([a-z_]+)"/;

const CHUNK_BYTES = 1024 * 1024;
const LINE_FEED = 0x0a;

interface LinePart {
  bytes: Buffer;
  isLive: boolean;
}

interface LiveSplitter {
  push(chunk: Buffer): LinePart[];
  /** Hand on a last line that is too short to be judged and has no line feed. */
  end(): LinePart[];
}

/** Counts the live bytes of one growing log. */
export interface LiveCounter {
  /** The live bytes up to this size of the log. Only what is new since the last call is read. */
  upTo(size: number): number;
}

// ───────────────────────────────────────────────────────────────────
// 2. JUDGING
// ───────────────────────────────────────────────────────────────────

/** Whether a line of this runtime is a live event. */
export function isLiveLine(kind: string, line: string): boolean {
  const type = EVENT_TYPE.exec(line.slice(0, HEAD_BYTES))?.[1];
  return type !== undefined && LIVE_EVENTS.get(kind)?.has(type) === true;
}

/** Cuts a log that comes in chunks at the borders between live and other lines. */
function createLiveSplitter(kind: string): LiveSplitter {
  let head: Buffer = Buffer.alloc(0);
  let isLive: boolean | null = null;

  return {
    push(chunk) {
      const parts: LinePart[] = [];
      for (let at = 0; at < chunk.length;) {
        const feed = chunk.indexOf(LINE_FEED, at);
        const end = feed === -1 ? chunk.length : feed + 1;
        let bytes = chunk.subarray(at, end);
        at = end;
        if (isLive === null) {
          bytes = head.length === 0 ? bytes : Buffer.concat([head, bytes]);
          if (bytes.length < HEAD_BYTES && feed === -1) {
            // Copied, because the caller reads its next chunk into the same memory.
            head = Buffer.from(bytes);
            break;
          }
          head = Buffer.alloc(0);
          isLive = isLiveLine(kind, bytes.toString('latin1', 0, HEAD_BYTES));
        }
        parts.push({ bytes, isLive });
        if (feed !== -1) isLive = null;
      }
      return parts;
    },
    end: () => (head.length === 0 ? [] : [{ bytes: head, isLive: isLiveLine(kind, head.toString('latin1')) }]),
  };
}

// ───────────────────────────────────────────────────────────────────
// 3. LOGS
// ───────────────────────────────────────────────────────────────────

/**
 * Count the live bytes of a log while it grows.
 *
 * @param kind - The runtime that writes the log.
 * @param path - The log.
 * @returns The counter. A log it cannot read adds nothing to the count.
 */
export function createLiveCounter(kind: string, path: string): LiveCounter {
  const splitter = createLiveSplitter(kind);
  let position = 0;
  let live = 0;
  return {
    upTo(size) {
      if (!LIVE_EVENTS.has(kind) || size <= position) return live;
      let fd: number | null = null;
      try {
        fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW);
        const buffer = Buffer.alloc(Math.min(CHUNK_BYTES, size - position));
        while (position < size) {
          const bytes = readSync(fd, buffer, 0, Math.min(buffer.length, size - position), position);
          if (bytes === 0) break;
          position += bytes;
          for (const part of splitter.push(buffer.subarray(0, bytes))) if (part.isLive) live += part.bytes.length;
        }
      } catch {
        // The next look tries again from where this one came to.
      } finally {
        if (fd !== null) closeSync(fd);
      }
      return live;
    },
  };
}

function writeAll(fd: number, bytes: Buffer): void {
  for (let at = 0; at < bytes.length;) at += writeSync(fd, bytes, at);
}

/**
 * Take the live lines out of a log nobody writes to any more. The cleaned copy
 * is renamed over it, so a reader never sees a half-written one.
 *
 * @param kind - The runtime that wrote the log.
 * @param path - The log. One that was never made is left alone.
 * @returns Whether there were any.
 * @throws When the log cannot be read or replaced. It is then as it was.
 */
export function removeLiveLines(kind: string, path: string): boolean {
  if (!LIVE_EVENTS.has(kind)) return false;
  let from: number;
  try {
    from = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW);
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false;
    throw error;
  }
  const temp = `${path}.${process.pid}.${randomBytes(6).toString('hex')}.tmp`;
  let to: number | null = null;
  let hadLive = false;
  try {
    to = openSync(temp, 'wx', fstatSync(from).mode & 0o777);
    const splitter = createLiveSplitter(kind);
    const buffer = Buffer.alloc(CHUNK_BYTES);
    const keep = (parts: LinePart[]): void => {
      for (const { bytes, isLive } of parts) {
        if (isLive) hadLive = true;
        else writeAll(to as number, bytes);
      }
    };
    for (let bytes = readSync(from, buffer); bytes > 0; bytes = readSync(from, buffer)) keep(splitter.push(buffer.subarray(0, bytes)));
    keep(splitter.end());
    if (hadLive) renameSync(temp, path);
    return hadLive;
  } finally {
    closeSync(from);
    if (to !== null) closeSync(to);
    rmSync(temp, { force: true });
  }
}
