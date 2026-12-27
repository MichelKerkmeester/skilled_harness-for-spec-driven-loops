// ───────────────────────────────────────────────────────────────────
// MODULE: Run Follow
// ───────────────────────────────────────────────────────────────────
//
// Follows one run's cleaned steps file while the run writes it and prints it,
// either as its own lines byte for byte or as readable rows. It reads only the
// cleaned file, never the raw stdout log, so it needs no secret store. The
// wait and the liveness check are passed in, so it can be driven without a run.

import { closeSync, constants, existsSync, fstatSync, lstatSync, openSync, readSync } from 'node:fs';
import { join } from 'node:path';

import type { StepRecord } from './run-steps.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** What one follow needs. */
export interface FollowInput {
  runId: string;
  botId: string;
  runFolder: string;
  /** Only records with a higher `seq` are printed. */
  after: number;
  /** Print the file's own lines instead of readable rows. */
  jsonl: boolean;
  out: (chunk: string | Buffer) => void;
  /** Whether the run's runner still lives. */
  alive: () => boolean;
  wait: () => Promise<void>;
  /** Whether the reader was told to stop or its output is gone. */
  stopped: () => boolean;
}

/** How a follow ended: the exit code and the stderr line, null when there is none. */
export interface FollowResult {
  code: 0 | 1 | 4;
  line: string | null;
}

const STEPS_FILE = 'events.jsonl';
const STDOUT_LOG = 'stdout.log';
/** The newest steps file version this reader understands. */
const READ_VERSION = 1;

const WORD_WIDTH = 9;
const INDENT = ' '.repeat(19);
const TASK_LINES = 5;
const OUTPUT_LINES = 10;
const PATCH_LINES = 40;

const GAP_TEXT: Readonly<Record<string, string>> = Object.freeze({
  'line-too-long': 'a line was too long to read',
  'file-full': 'the steps file is full',
  'recorder-behind': 'the recorder fell behind',
  'recorder-stopped': 'the recorder stopped',
  unread: 'some output could not be read',
});

const PLAIN_OUTCOMES: ReadonlySet<string> = new Set(['completed', 'awaiting-decision']);

/* The file lives in a folder a run can reach, so a control character never reaches a terminal. */
const CONTROL_CHARACTERS = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g;

// ───────────────────────────────────────────────────────────────────
// 2. READABLE ROWS
// ───────────────────────────────────────────────────────────────────

const textOf = (value: unknown): string => (typeof value === 'string' ? value : '');
const numberOf = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);
const objectOf = (value: unknown): Record<string, unknown> => (typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {});
const listOf = (value: unknown): Record<string, unknown>[] => (Array.isArray(value) ? value.map(objectOf) : []);

function linesOf(text: string): string[] {
  const trimmed = text.replace(/\n+$/, '');
  return trimmed === '' ? [] : trimmed.split('\n');
}

/**
 * The size of what a body lacks: the lines this view left out and the ones the
 * recorder cut. A cut inside one long line took no whole line, so it is counted
 * in characters. A cut the CLI made has no count.
 */
function moreText(leftOut: number, cut: unknown): string[] {
  const { lines, chars } = objectOf(cut);
  const count = Math.max(leftOut, 0) + (numberOf(lines) ?? 0);
  if (count > 0) return [`(${count} more ${count === 1 ? 'line' : 'lines'})`];
  const characters = numberOf(chars) ?? 0;
  return characters > 0 ? [`(${characters} more characters)`] : [];
}

/** A body's lines, with the size of what the recorder cut named at the place it was cut from. */
function keptLines(record: Record<string, unknown>): string[] {
  const lines = linesOf(textOf(record.text));
  lines.splice(numberOf(objectOf(record.cut).at) ?? lines.length, 0, ...moreText(0, record.cut));
  return lines;
}

function localTime(at: unknown): string {
  const date = new Date(textOf(at));
  if (Number.isNaN(date.getTime())) return '--:--:--';
  return [date.getHours(), date.getMinutes(), date.getSeconds()].map((part) => String(part).padStart(2, '0')).join(':');
}

function block(at: unknown, word: string, body: string[]): string {
  const lines = body.join('\n').replace(CONTROL_CHARACTERS, '').split('\n');
  const [first, ...rest] = lines;
  return [`${localTime(at)}  ${word.padEnd(WORD_WIDTH)}${first}`, ...rest.map((line) => `${INDENT}${line}`)].join('\n') + '\n';
}

function toolBody(record: Record<string, unknown>, heading: string): string[] {
  const exit = numberOf(record.exit);
  const ms = numberOf(record.ms);
  const parts = [
    exit === null ? '' : `exit ${exit}`,
    ms === null ? '' : `${(ms / 1000).toFixed(1)}s`,
    textOf(record.why),
  ].filter((part) => part !== '');
  const output = linesOf(textOf(record.output));
  const body = [
    parts.length === 0 ? heading : `${heading} (${parts.join(', ')})`,
    ...moreText(output.length - OUTPUT_LINES, record.cut),
    ...output.slice(-OUTPUT_LINES),
  ];
  for (const file of listOf(record.files)) {
    const patch = linesOf(textOf(file.patch));
    body.push(`${textOf(file.change)} ${textOf(file.path)}`, ...patch.slice(0, PATCH_LINES));
    body.push(...moreText(patch.length - PATCH_LINES, file.cut));
  }
  return body;
}

function planText(items: Record<string, unknown>[]): string {
  const done = items.filter((item) => item.state === 'done').length;
  const now = items.find((item) => item.state === 'now');
  return `${done} of ${items.length} done${now === undefined ? '' : `, now: ${textOf(now.text)}`}`;
}

function usageText(record: Record<string, unknown>): string {
  const cost = numberOf(record.costUsd);
  const counts: Array<[string, number | null]> = [
    ['in', numberOf(record.in)],
    ['out', numberOf(record.out)],
    ['thinking', numberOf(record.thinkingTokens)],
  ];
  const parts = counts.filter(([, count]) => count !== null).map(([word, count]) => `${word} ${count}`);
  if (cost !== null) parts.push(`$${cost.toFixed(4)}`);
  return parts.join(', ');
}

/**
 * One record to its printed block, empty for a record that prints nothing. It
 * keeps state between records, so it must see every record of the file in order,
 * printed or not.
 */
function readableRows(): (record: StepRecord) => string {
  const tools = new Map<string, { kind: string; title: string; started: boolean }>();
  let withheldSaid = false;

  return (record) => {
    const at = record.at;
    switch (record.type) {
      case 'task': {
        const lines = linesOf(textOf(record.text));
        return block(at, 'task', [...lines.slice(0, TASK_LINES), ...moreText(lines.length - TASK_LINES, record.cut)]);
      }
      case 'thinking': {
        if (record.form === 'withheld') {
          if (withheldSaid) return '';
          withheldSaid = true;
          return block(at, 'thinking', ['this model does not share its thinking']);
        }
        return textOf(record.text) === '' ? '' : block(at, 'thinking', keptLines(record));
      }
      case 'say':
        return textOf(record.text) === '' ? '' : block(at, 'says', keptLines(record));
      case 'tool': {
        const id = textOf(record.id);
        const known = tools.get(id) ?? { kind: '', title: '', started: false };
        // A later record carries only what changed, so the first one's kind and title stand.
        const kind = textOf(record.kind) || known.kind;
        const title = textOf(record.title) || known.title;
        const state = textOf(record.state);
        const heading = `${kind}: ${title}`;
        tools.set(id, { kind, title, started: known.started || state === 'running' });
        if (state === '') return '';
        if (state === 'running') return known.started ? '' : block(at, 'start', [heading]);
        return block(at, state, toolBody(record, heading));
      }
      case 'plan':
        return block(at, 'plan', [planText(listOf(record.items))]);
      case 'usage':
        return block(at, 'usage', [usageText(record)]);
      case 'note':
        return block(at, 'note', [`${textOf(record.level)}: ${textOf(record.text)}`]);
      case 'gap': {
        const why = textOf(record.why);
        const count = numberOf(record.count);
        return block(at, 'gap', [`${GAP_TEXT[why] ?? why}${count === null ? '' : ` (${count})`}`]);
      }
      case 'end': {
        const outcome = textOf(record.outcome);
        return block(at, 'end', [PLAIN_OUTCOMES.has(outcome) ? outcome : `${outcome}: ${textOf(record.reason)}`]);
      }
      default:
        return '';
    }
  };
}

// ───────────────────────────────────────────────────────────────────
// 3. FOLLOW
// ───────────────────────────────────────────────────────────────────

/** A line of the file as a record, or null when it is not a JSON object. */
function parseRecord(line: Buffer): StepRecord | null {
  try {
    const value = JSON.parse(line.toString('utf8')) as unknown;
    return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as StepRecord) : null;
  } catch {
    return null;
  }
}

/** Whether something that is no regular file stands at a path. A link, a pipe or a socket can also refuse to open. */
function isOtherKind(path: string): boolean {
  try {
    return !lstatSync(path).isFile();
  } catch {
    return false;
  }
}

function readFrom(fd: number, offset: number, size: number): Buffer {
  const buffer = Buffer.alloc(size - offset);
  let filled = 0;
  while (filled < buffer.length) {
    const read = readSync(fd, buffer, filled, buffer.length - filled, offset + filled);
    if (read === 0) break;
    filled += read;
  }
  return buffer.subarray(0, filled);
}

/**
 * Print a run's steps as they are written, until its `end` record, until its
 * runner is gone or until the reader stops. The file is opened again each turn,
 * so a file the end-of-run scan renamed over the old one is picked up and no
 * record it already printed comes twice.
 */
export async function followRun(input: FollowInput): Promise<FollowResult> {
  const path = join(input.runFolder, STEPS_FILE);
  const rows = readableRows();
  const done: FollowResult = { code: 0, line: null };
  const refused = (line: string): FollowResult => ({ code: 4, line: `bots: ${line}` });
  const broken = (error: unknown): FollowResult => ({ code: 1, line: `bots: steps-unreadable: ${(error as NodeJS.ErrnoException).code ?? 'unknown'}` });
  let inode: number | null = null;
  let offset = 0;
  let rest: Buffer = Buffer.alloc(0);
  let printed = input.after;
  let headed = false;

  for (;;) {
    if (input.stopped()) return done;
    // Both are asked before the read: a runner that was gone by then had already written all it would.
    const alive = input.alive();
    const logSeen = existsSync(join(input.runFolder, STDOUT_LOG));
    let chunk: Buffer = Buffer.alloc(0);
    let fd: number | null = null;
    try {
      // Non-blocking, so a pipe put in the file's place is refused instead of holding the reader.
      fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
      const stat = fstatSync(fd);
      if (!stat.isFile()) return refused(`steps-file-refused: ${input.runId}`);
      if (stat.ino !== inode || stat.size < offset) {
        inode = stat.ino;
        offset = 0;
        rest = Buffer.alloc(0);
      }
      chunk = readFrom(fd, offset, stat.size);
      offset += chunk.length;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (isOtherKind(path)) return refused(`steps-file-refused: ${input.runId}`);
      if (code !== 'ENOENT' || inode !== null) return broken(error);
      // A log with no steps file beside it means this run keeps none.
      if (logSeen || !alive) return refused('steps-not-kept: No steps were kept for this run.');
    } finally {
      if (fd !== null) closeSync(fd);
    }

    const text = Buffer.concat([rest, chunk]);
    let start = 0;
    for (let end = text.indexOf(0x0a, start); end !== -1; end = text.indexOf(0x0a, start)) {
      const line = text.subarray(start, end + 1);
      start = end + 1;
      const record = parseRecord(line);
      if (record === null) continue;
      if (typeof record.v === 'number' && record.v > READ_VERSION) return refused(`steps-version-unsupported: ${record.v}`);
      if (typeof record.seq !== 'number') continue;
      const block = input.jsonl ? '' : rows(record);
      if (!input.jsonl && !headed && record.type === 'run') {
        headed = true;
        const model = textOf(record.model);
        const heading = `run ${input.runId} of ${input.botId}: ${textOf(record.runtime)}${model === '' ? '' : `, ${model}`}`;
        input.out(`${heading.replace(CONTROL_CHARACTERS, '')}\n`);
      }
      if (record.seq > printed) {
        printed = record.seq;
        if (input.jsonl) input.out(line);
        else if (block !== '') input.out(block);
      }
      if (record.type === 'end') return done;
    }
    rest = text.subarray(start);

    if (!alive) return { code: 1, line: `bots: follow-incomplete: run ${input.runId} has no end and its runner is gone` };
    await input.wait();
  }
}
