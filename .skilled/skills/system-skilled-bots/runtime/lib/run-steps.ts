// ───────────────────────────────────────────────────────────────────
// MODULE: Run Steps
// ───────────────────────────────────────────────────────────────────
//
// Turns the raw output of a working bot into the step records its operator
// may see: one raw line in, clean numbered records out. It also holds the
// arguments that make a runtime print that output. It reads no file and
// starts nothing, so the thread that owns the files can be tested apart.
//
// The raw text may hold a stored secret in many shapes, so the order of the
// work is the safety rule: known secrets go first, then escape codes and
// invisible characters, then known secrets again because one may have been
// hidden behind those, then text shaped like a key, and only then is
// anything cut. A cut before that could leave half a secret no matcher finds.
// A value broken up by something a reader does see, such as an accent or a
// line number, is looked for in a view of the text without it.
// The readers therefore hand on raw values, and one place cleans them all.
//
// A thought or an answer that still grows comes in pieces, and a secret may be
// split over two of them. So the raw text of an open block is kept here, and
// only the part no later letter can turn into a secret is cleaned and shown.
// The output of a command at work goes the same way, but only as finished lines.
//
// Tool output can be built to be slow to clean. Every expression here costs
// in line with the length of the text.

import { createHoldBack } from './hold-back.js';
import { isLiveLine } from './live-lines.js';
import { createSecretRedactor, encodedSecretForms, MIN_SECRET_LENGTH } from './secret-matcher.js';
import { bareText, cleanText, CODE_START, ESCAPE_SEQUENCE, OUTER_STARTS, withoutLineStarts } from './step-text.js';
import type { HoldBack } from './hold-back.js';
import type { RunOutputFormat } from './run-record.js';
import type { SecretForm } from './secret-matcher.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** One clean line of the steps file. */
export type StepRecord = { v: 1; seq: number; at: string; type: string } & Record<string, unknown>;

/**
 * What a reader makes of an event: raw values, not yet cleaned, cut or numbered. A `thinking` or `say` with
 * `piece` is only the next letters of a text that still grows, and its finished step comes later under the same id.
 * A `tool` with `soFar` is a command at work with all it printed yet, or only the end of that when `isEnd` is set.
 */
export type LooseStep = { type: string } & Record<string, unknown>;

/** One raw event in, loose steps out. null means the event is not known. Made fresh per run, so it may keep state. */
export type StepReader = (event: unknown) => LooseStep[] | null;

/** Size limits. `title`, `text`, `output`, `patch` and `line` count characters, `smallFrom`, `file` and `liveUntil` bytes of the steps file. */
export const STEP_CAPS = {
  title: 200,
  text: 16384,
  output: 16384,
  patch: 32768,
  line: 1048576,
  /** The length every body is cut to once the file has reached `smallFrom`. */
  smallBody: 500,
  smallFrom: 4194304,
  file: 8388608,
  /** From this many bytes on no growing text is written, so the finished steps keep their room. */
  liveUntil: 2097152,
} as const;

/** The prefix the runner gives a stored secret's key, left out of the name a reader sees. */
const VAULT_KEY_PREFIX = 'vault:';

/** How much of each end of an over-long line is searched for the call it closes. */
const LONG_LINE_END = 4096;

const KEY_LIKE = '[redacted: key-like text]';
const IMAGE = '(image, not shown)';

/** Fields that must hold a number. Text in one of them is dropped, since it could be anything. */
const NUMBER_FIELDS = new Set(['exit', 'ms', 'in', 'out', 'thinkingTokens', 'costUsd', 'count']);

/** Fields that only ever hold a word chosen in this file, so a stored value that equals such a word cannot break them. */
const FIXED_FIELDS = new Set(['runtime', 'source', 'kind', 'form', 'state', 'level', 'scope', 'shares', 'final']);

// ───────────────────────────────────────────────────────────────────
// 2. CLEANING
// ───────────────────────────────────────────────────────────────────

/** Key prefixes, found anywhere in a text. The literal check in dispatch.ts knows the same ones, but loading it pulls in half the runtime. */
const KEY_SHAPES: readonly RegExp[] = [
  /gh[pousr]_[A-Za-z0-9]{20,}/g,
  /github_pat_[A-Za-z0-9_]{20,}/g,
  /glpat-[A-Za-z0-9_-]{20,}/g,
  /sk-(?:ant|proj)-[A-Za-z0-9_-]{20,}/g,
  /\bsk-[A-Za-z0-9]{32,}/g,
  /xox[abprs]-[A-Za-z0-9-]{10,}/g,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /AIza[0-9A-Za-z_-]{35,}/g,
];

const BEARER_TOKEN = /(\bBearer +)[A-Za-z0-9._~+/=-]{16,}/gi;

/** A word long enough to be a signed token. Looking word by word costs one pass, where one expression for the whole token would not. */
const LONG_WORD = /[A-Za-z0-9_.-]{40,}/g;

const KEY_BLOCK_START = /-----BEGIN [A-Z0-9 ]{0,40}PRIVATE KEY(?: BLOCK)?-----/g;
const KEY_BLOCK_END = '-----END ';

function isSignedToken(word: string): boolean {
  const start = word.indexOf('eyJ');
  return start !== -1 && word.slice(start).split('.').length >= 3;
}

/** Hides private key blocks. One without an end is hidden to the end of the text. */
function hideKeyBlocks(text: string): string {
  let out = '';
  let at = 0;
  for (const { index } of text.matchAll(KEY_BLOCK_START)) {
    if (index < at) continue;
    out += text.slice(at, index) + KEY_LIKE;
    const end = text.indexOf(KEY_BLOCK_END, index);
    const close = end === -1 ? -1 : text.indexOf('-----', end + KEY_BLOCK_END.length);
    at = close === -1 ? text.length : close + 5;
  }
  return out + text.slice(at);
}

function hideKeyShapes(text: string): string {
  let out = hideKeyBlocks(text);
  for (const shape of KEY_SHAPES) out = out.replace(shape, KEY_LIKE);
  return out.replace(BEARER_TOKEN, `$1${KEY_LIKE}`).replace(LONG_WORD, (word) => (isSignedToken(word) ? KEY_LIKE : word));
}

/** Every text a stored value may be printed as, itself first. */
function printedForms(value: string): string[] {
  const json = JSON.stringify(value).slice(1, -1);
  const forms = [value, cleanText(value), bareText(value), ...encodedSecretForms(value), json, JSON.stringify(json).slice(1, -1)];
  if (value.includes('\n')) {
    // The redactor takes these apart line by line, so a numbered line is found escaped twice too.
    const escapedLines = value.replace(/\r\n/g, '\n').replace(/[^\n]+/g, (line) => JSON.stringify(line).slice(1, -1));
    const bare = bareText(value);
    // A line number goes together with the spaces behind it, so a line of the value that starts with a number of its own loses its indent only.
    forms.push(escapedLines, withoutLineStarts(bare), bare.replace(/^ +/gm, ''));
  }
  try {
    const percent = encodeURIComponent(value);
    forms.push(percent, percent.replace(/%[0-9A-F]{2}/g, (code) => code.toLowerCase()));
  } catch {
    // A lone surrogate has no percent-encoded form, so there is none to match.
  }
  return forms;
}

/** A password up to the first at sign, and up to the last one before the path. Neither sign belongs there unescaped, but clients take both. */
const ADDRESS_PASSWORDS = [/^[a-z][a-z0-9+.-]*:\/\/[^/\s:@]*:([^@\s]+)@/i, /^[a-z][a-z0-9+.-]*:\/\/[^/\s:@]*:([^/?#\s]+)@/i];

/** The password inside a stored address, as it stands and decoded, since a program prints either. */
function addressPasswords(value: string): string[] {
  return ADDRESS_PASSWORDS.flatMap((shape) => {
    const password = shape.exec(value)?.[1];
    if (password === undefined) return [];
    try {
      return [password, decodeURIComponent(password)];
    } catch {
      return [password];
    }
  });
}

/** Every text one stored value is looked for as, under the name a reader sees. */
export function secretForms(key: string, value: string): SecretForm[] {
  const name = key.startsWith(VAULT_KEY_PREFIX) ? key.slice(VAULT_KEY_PREFIX.length) : key;
  return [value, ...addressPasswords(value)]
    .filter((secret) => secret.length >= MIN_SECRET_LENGTH)
    .flatMap(printedForms)
    .filter((form) => form.length >= MIN_SECRET_LENGTH)
    .map((form) => ({ name, value: form }));
}

// ───────────────────────────────────────────────────────────────────
// 3. CUTTING
// ───────────────────────────────────────────────────────────────────

/** What a cut took out: after how many lines, how many whole lines and how many characters. */
interface Cut {
  at: number;
  lines: number;
  chars: number;
  /** The CLI had already cut this output itself. How much it took is not known. */
  byCli?: true;
  /** The command printed more than its live lines show. How much is not known while it works. */
  more?: true;
}

/** The first `length` characters, without half of a surrogate pair at the end. */
function headOf(text: string, length: number): string {
  return text.slice(0, /[\ud800-\udbff]/.test(text[length - 1] ?? '') ? length - 1 : length);
}

/** The last `length` characters, without half of a surrogate pair at the start. */
function tailOf(text: string, length: number): string {
  const start = text.length - length;
  return text.slice(/[\udc00-\udfff]/.test(text[start] ?? '') ? start + 1 : start);
}

/** Keeps the start and the end of a text, at line breaks where one is near the cut. */
function cutBody(text: string, max: number): { text: string; cut?: Cut } {
  if (text.length <= max) return { text };
  const half = Math.floor((max - 1) / 2);
  let head = headOf(text, half);
  let tail = tailOf(text, half);
  const headBreak = head.lastIndexOf('\n');
  const tailBreak = tail.indexOf('\n');
  // A break far from the cut would give up most of what fits, as in a file of one long line.
  if (headBreak > half / 2) head = head.slice(0, headBreak);
  if (tailBreak !== -1 && tailBreak < half / 2) tail = tail.slice(tailBreak + 1);
  const gone = text.slice(head.length, text.length - tail.length);
  return {
    text: `${head}\n${tail}`,
    cut: { at: head.split('\n').length, lines: Math.max(0, gone.split('\n').length - 2), chars: gone.length },
  };
}

function cutLine(line: string, max: number): string {
  if (line.length <= max) return line;
  const half = Math.floor((max - 1) / 2);
  return `${headOf(line, max - 1 - half)}…${tailOf(line, half)}`;
}

function oneLine(text: string): string {
  return text.split('\n').map((line) => line.trim()).filter(Boolean).join(' ⏎ ');
}

// ───────────────────────────────────────────────────────────────────
// 4. READING EVENTS
// ───────────────────────────────────────────────────────────────────

type Raw = Record<string, unknown>;

/** The value as an object, an empty one when it is something else, so an odd event never throws. */
function asObject(value: unknown): Raw {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Raw) : {};
}

function asObjects(value: unknown): Raw[] {
  return Array.isArray(value) ? value.map(asObject) : [];
}

/** The text of message content: a string, or a list of text and image parts. */
function contentText(content: unknown): unknown {
  if (!Array.isArray(content)) return content;
  return asObjects(content)
    .map((part) => (typeof part.text === 'string' ? part.text : part.type === 'image' ? IMAGE : ''))
    .join('');
}

/** What each tool does, by its name in small letters. */
const TOOL_KINDS: ReadonlyMap<string, string> = new Map(
  Object.entries({
    command: ['bash', 'shell', 'powershell'],
    read: ['read'],
    edit: ['write', 'edit', 'multiedit', 'notebookedit', 'patch', 'apply_patch'],
    search: ['grep', 'glob', 'find', 'ls', 'list'],
    web: ['webfetch', 'websearch'],
    agent: ['task', 'agent', 'subagent'],
  }).flatMap(([kind, names]) => names.map((name): [string, string] => [name, kind])),
);

function toolKind(name: unknown): string {
  const known = String(name).toLowerCase();
  return known.startsWith('mcp__') ? 'mcp' : TOOL_KINDS.get(known) ?? 'other';
}

/** The input fields that say best what a call is about, the most telling first. A search names a folder too, so its pattern goes before that. */
const TITLE_FIELDS = ['command', 'file_path', 'filePath', 'pattern', 'path', 'url', 'query', 'subject', 'description'];

/** The one thing a call is about, or its whole input when no field is known. */
function toolTitle(input: unknown): unknown {
  const fields = asObject(input);
  const telling = TITLE_FIELDS.find((field) => fields[field] !== undefined && fields[field] !== null);
  if (telling !== undefined) return fields[telling];
  return Object.keys(fields).length === 0 ? '' : fields;
}

/** What a bot said. A message that only makes a call has no words, and is no step. */
function spoken(id: unknown, content: unknown): LooseStep[] {
  const text = contentText(content);
  return text ? [{ type: 'say', id, text }] : [];
}

function thinking(id: unknown, form: 'text' | 'summary', text: unknown, parent?: unknown, ms?: unknown): LooseStep {
  // A runtime that withholds the words still says how long it thought.
  return text ? { type: 'thinking', id, form, text, parent, ms } : { type: 'thinking', id, form: 'withheld', parent, ms };
}

/** A to-do list as Claude Code and OpenCode write it. The whole list comes each time, so it has one id. */
function todoPlan(input: unknown): LooseStep {
  const items = asObjects(asObject(input).todos).map((todo) => ({
    text: todo.content,
    state: todo.status === 'completed' ? 'done' : todo.status === 'in_progress' ? 'now' : 'open',
  }));
  return { type: 'plan', id: 'plan', items };
}

/** A new file as a patch that adds every line of it. */
function addedPatch(content: string): string | undefined {
  if (content === '') return undefined;
  const lines = content.replace(/\n$/, '').split('\n');
  return `@@ -0,0 +1,${lines.length} @@\n${lines.map((line) => `+${line}`).join('\n')}`;
}

// ───────────────────────────────────────────────────────────────────
// 5. ONE READER PER RUNTIME
// ───────────────────────────────────────────────────────────────────

const CODEX_CHANGES: ReadonlyMap<unknown, string> = new Map([['add', 'add'], ['delete', 'delete']]);

function codexCommandState(item: Raw): string {
  if (item.status === 'declined') return 'denied';
  return item.status === 'failed' || (item.exit_code ?? 0) !== 0 ? 'failed' : 'ok';
}

/** `codex exec --json`. A tool starts at `item.started` and ends at `item.completed` under the same id. */
function readCodex(event: unknown): LooseStep[] | null {
  const { type, item: rawItem, usage: rawUsage, error, message } = asObject(event);
  if (type === 'thread.started' || type === 'turn.started') return [];
  if (type === 'turn.completed') {
    const usage = asObject(rawUsage);
    return [{ type: 'usage', id: 'run', scope: 'run', in: usage.input_tokens, out: usage.output_tokens, thinkingTokens: usage.reasoning_output_tokens }];
  }
  if (type === 'turn.failed') return [{ type: 'note', level: 'error', text: asObject(error).message ?? 'The turn failed' }];
  if (type === 'error') return [{ type: 'note', level: 'error', text: message ?? 'The runtime reported an error' }];
  if (type !== 'item.started' && type !== 'item.updated' && type !== 'item.completed') return null;

  const item = asObject(rawItem);
  const { id } = item;
  const isDone = type === 'item.completed';
  switch (item.type) {
    case 'reasoning':
      return isDone ? [thinking(id, 'summary', item.text)] : [];
    case 'agent_message':
      return isDone ? [{ type: 'say', id, text: item.text, final: item.phase === 'final_answer' ? true : undefined }] : [];
    case 'command_execution': {
      const start = { type: 'tool', id, kind: 'command', name: 'command', title: item.command };
      return [isDone ? { ...start, state: codexCommandState(item), exit: item.exit_code, output: item.aggregated_output } : { ...start, state: 'running' }];
    }
    case 'file_change': {
      const files = asObjects(item.changes).map((change) => ({ path: change.path, change: CODEX_CHANGES.get(change.kind) ?? 'update' }));
      const state = !isDone ? 'running' : item.status === 'completed' ? 'ok' : 'failed';
      return [{ type: 'tool', id, kind: 'edit', name: 'file change', title: files.map((file) => file.path).join(', '), state, files }];
    }
    case 'mcp_tool_call': {
      const start = { type: 'tool', id, kind: 'mcp', name: `${item.server}.${item.tool}`, title: item.arguments };
      if (!isDone) return [{ ...start, state: 'running' }];
      const failure = asObject(item.error).message;
      const isFailed = item.status === 'failed' || failure !== undefined;
      return [{ ...start, state: isFailed ? 'failed' : 'ok', output: failure ?? contentText(asObject(item.result).content) }];
    }
    case 'collab_tool_call':
      return [{ type: 'tool', id, kind: 'agent', name: item.tool, title: item.prompt, state: !isDone ? 'running' : item.status === 'failed' ? 'failed' : 'ok' }];
    case 'web_search':
      return [{ type: 'tool', id, kind: 'web', name: 'web search', title: item.query, state: isDone ? 'ok' : 'running' }];
    case 'todo_list':
      return [{ type: 'plan', id, items: asObjects(item.items).map((entry) => ({ text: entry.text, state: entry.completed === true ? 'done' : 'open' })) }];
    case 'error':
      return isDone ? [{ type: 'note', level: 'warn', text: item.message }] : [];
    default:
      return null;
  }
}

/** Claude Code events that say nothing a step could show. */
const CLAUDE_QUIET = new Set(['rate_limit_event', 'tool_progress', 'tool_use_summary', 'auth_status']);

/** The files one Claude Code result changed, or undefined when it changed none. */
function claudeFiles(detail: Raw): Raw[] | undefined {
  const hunks = asObjects(detail.structuredPatch);
  if (hunks.length > 0) {
    const patch = hunks
      .map((hunk) => {
        const lines = Array.isArray(hunk.lines) ? hunk.lines : [];
        return `@@ -${hunk.oldStart},${hunk.oldLines} +${hunk.newStart},${hunk.newLines} @@\n${lines.join('\n')}`;
      })
      .join('\n');
    return [{ path: detail.filePath, change: 'update', patch }];
  }
  if (detail.type === 'create' && typeof detail.content === 'string') return [{ path: detail.filePath, change: 'add', patch: addedPatch(detail.content) }];
  return undefined;
}

/** `claude --output-format stream-json`. A tool starts in the assistant's message and ends with its result. */
function createClaudeReader(): StepReader {
  // The results of a to-do call say nothing the plan does not, and a refused call's own result reads as a plain failure.
  const todoCalls = new Set<unknown>();
  const denied = new Set<unknown>();
  // A growing block and its finished one carry different ids, so the pieces get one here that the finished block takes over.
  const growing = new Map<unknown, { message: unknown; blocks: Array<{ type: unknown; index: unknown; id: string }> }>();

  /** One event of a message that is still being written. Each subagent writes its own. */
  const readPiece = (event: Raw, parent: unknown): LooseStep[] => {
    if (event.type === 'message_start') {
      growing.set(parent, { message: asObject(event.message).id, blocks: [] });
      return [];
    }
    const open = growing.get(parent);
    if (open === undefined) return [];
    if (event.type === 'content_block_start') {
      const { type } = asObject(event.content_block);
      if (type === 'thinking' || type === 'text') open.blocks.push({ type, index: event.index, id: `${open.message}:${event.index}` });
      return [];
    }
    const block = event.type === 'content_block_delta' ? open.blocks.find(({ index }) => index === event.index) : undefined;
    if (block === undefined) return [];
    const delta = asObject(event.delta);
    if (delta.type === 'thinking_delta') return [{ type: 'thinking', id: block.id, form: 'summary', piece: delta.thinking, parent }];
    return delta.type === 'text_delta' ? [{ type: 'say', id: block.id, piece: delta.text, parent }] : [];
  };

  /** The id the pieces of a finished block were shown under. The blocks finish in the order they were begun. */
  const takeGrown = (message: unknown, type: unknown, parent: unknown): string | undefined => {
    const open = growing.get(parent);
    if (open === undefined || open.message !== message) return undefined;
    const at = open.blocks.findIndex((block) => block.type === type);
    return at === -1 ? undefined : open.blocks.splice(at, 1)[0]?.id;
  };

  const readBlock = (block: Raw, id: string, parent: unknown, ms: unknown): LooseStep[] => {
    if (block.type === 'thinking') return [thinking(id, 'summary', block.thinking, parent, ms)];
    if (block.type === 'redacted_thinking') return [thinking(id, 'summary', undefined, parent, ms)];
    if (block.type === 'text') return [{ type: 'say', id, text: block.text, parent }];
    if (block.type !== 'tool_use') return [];
    if (block.name === 'TodoWrite') {
      todoCalls.add(block.id);
      return [todoPlan(block.input)];
    }
    return [{ type: 'tool', id: block.id, kind: toolKind(block.name), name: block.name, title: toolTitle(block.input), state: 'running', parent }];
  };

  const readResult = (block: Raw, detail: Raw): LooseStep => {
    const shown = contentText(block.content);
    const text = typeof shown === 'string' ? shown : '';
    const exit = /^Exit code (\d+)/.exec(text)?.[1];
    const step = {
      type: 'tool',
      id: block.tool_use_id,
      state: denied.has(block.tool_use_id) ? 'denied' : block.is_error === true ? 'failed' : 'ok',
      exit: exit === undefined ? undefined : Number(exit),
    };
    const files = claudeFiles(detail);
    if (files !== undefined) return { ...step, files };
    // The message holds a short preview of a long output, the detail beside it holds more.
    const isFuller = typeof detail.stdout === 'string' && detail.stdout.length > text.length;
    return { ...step, output: isFuller ? detail.stdout : shown, byCli: detail.persistedOutputPath !== undefined };
  };

  return (event) => {
    const { type, subtype, message: rawMessage, ...rest } = asObject(event);
    if (typeof type === 'string' && CLAUDE_QUIET.has(type)) return [];
    if (type === 'stream_event') return readPiece(asObject(rest.event), rest.parent_tool_use_id ?? undefined);
    if (type === 'system') {
      if (subtype === 'api_retry') return [{ type: 'note', level: 'warn', text: 'The provider did not answer, trying again' }];
      if (subtype !== 'permission_denied') return [];
      denied.add(rest.tool_use_id);
      return [{ type: 'tool', id: rest.tool_use_id, state: 'denied', why: rawMessage }];
    }
    if (type === 'result') {
      const usage = asObject(rest.usage);
      const spent: LooseStep = {
        type: 'usage',
        id: 'run',
        scope: 'run',
        in: usage.input_tokens,
        out: usage.output_tokens,
        thinkingTokens: asObject(usage.output_tokens_details).thinking_tokens,
        costUsd: rest.total_cost_usd,
      };
      return rest.is_error === true ? [{ type: 'note', level: 'error', text: rest.result ?? subtype }, spent] : [spent];
    }
    const message = asObject(rawMessage);
    const parent = rest.parent_tool_use_id ?? undefined;
    const blocks = asObjects(message.content);
    if (type === 'assistant') {
      return blocks.flatMap((block, index) => {
        const id = takeGrown(message.id, block.type, parent) ?? `${message.id}:${rest.uuid}:${index}`;
        return readBlock(block, id, parent, rest.thinking_duration_ms);
      });
    }
    if (type !== 'user') return null;
    const results = blocks.filter((block) => block.type === 'tool_result' && !todoCalls.has(block.tool_use_id));
    // The detail belongs to the one result of the line. With several it is not known to which.
    const detail = results.length === 1 ? asObject(rest.tool_use_result) : {};
    return results.map((block) => readResult(block, detail));
  };
}

const OPENCODE_CHANGES: ReadonlyMap<unknown, string> = new Map([['added', 'add'], ['deleted', 'delete']]);

/** One OpenCode tool, which is printed once, when it is done. */
function readOpencodeTool(part: Raw): LooseStep {
  const state = asObject(part.state);
  if (part.tool === 'todowrite') return todoPlan(state.input);
  // Newer versions keep the tool's own facts one level deeper.
  const outer = asObject(state.metadata);
  const facts = outer.metadata === undefined ? outer : asObject(outer.metadata);
  const time = asObject(state.time);
  const files = asObjects(facts.files).map((file) => ({ path: file.file, change: OPENCODE_CHANGES.get(file.status) ?? 'update', patch: file.patch }));
  const step = {
    type: 'tool',
    id: part.callID ?? part.id,
    kind: toolKind(part.tool),
    name: part.tool,
    title: toolTitle(state.input),
    state: state.status === 'completed' && (facts.exit ?? 0) === 0 ? 'ok' : 'failed',
    exit: facts.exit,
    ms: Number(time.end) - Number(time.start),
  };
  if (files.length > 0) return { ...step, files };
  return { ...step, output: state.output ?? state.error, byCli: facts.truncated === true };
}

/** `opencode run --format json`. */
function readOpencode(event: unknown): LooseStep[] | null {
  const { type, part: rawPart, error } = asObject(event);
  const part = asObject(rawPart);
  switch (type) {
    case 'step_start':
    case 'background_wait':
      return [];
    case 'text':
      return [{ type: 'say', id: part.id, text: part.text }];
    case 'reasoning': {
      const { start, end } = asObject(part.time);
      // A time with one end missing would read as a count from 1970.
      const ms = typeof start === 'number' && typeof end === 'number' ? end - start : undefined;
      return [thinking(part.id, 'text', part.text, undefined, ms)];
    }
    case 'tool_use':
      return [readOpencodeTool(part)];
    case 'step_finish': {
      const tokens = asObject(part.tokens);
      // OpenCode prints a cost of zero for a model it holds no price for, so beside used tokens a zero is not a cost.
      const isPriced = part.cost !== 0 || !(tokens.input || tokens.output);
      return [{ type: 'usage', id: part.id, scope: 'step', in: tokens.input, out: tokens.output, thinkingTokens: tokens.reasoning, costUsd: isPriced ? part.cost : undefined }];
    }
    case 'retry':
      return [{ type: 'note', level: 'warn', text: 'The provider did not answer, trying again' }];
    case 'error': {
      const failure = asObject(error);
      return [{ type: 'note', level: 'error', text: asObject(failure.data).message ?? failure.name ?? 'The runtime reported an error' }];
    }
    default:
      return null;
  }
}

/** What each Vibe effect does. An effect of another kind is known by the name of its tool. */
const VIBE_KINDS: ReadonlyMap<unknown, string> = new Map([
  ['shell', 'command'],
  ['file_read', 'read'],
  ['file_edit', 'edit'],
  ['file_write', 'edit'],
  ['file_search', 'search'],
  ['web_search', 'web'],
  ['web_fetch', 'web'],
  ['subagent', 'agent'],
]);

/** Vibe effects whose input says less than the text Vibe shows for the call. */
const VIBE_SUMMED_UP = new Set<unknown>(['subagent', 'skill']);

/** Vibe history entries that say nothing a step could show. */
const VIBE_QUIET = new Set<unknown>(['checkpoint', 'notice', 'callback', 'agent_result']);

function signedLines(sign: '+' | '-', text: unknown): string[] {
  if (typeof text !== 'string' || text === '') return [];
  return text.replace(/\n$/, '').split('\n').map((line) => `${sign}${line}`);
}

/** The texts a Vibe edit replaced, as a patch without line numbers. */
function vibePatch(input: Raw): string {
  const changes = Array.isArray(input.changes) ? asObjects(input.changes) : [input];
  return changes.flatMap((change) => ['@@', ...signedLines('-', change.oldString), ...signedLines('+', change.newString)]).join('\n');
}

/** How a Vibe effect ended, and why when it did not simply work or fail. */
function vibeState(state: Raw): { state: string; why?: unknown } {
  const error = asObject(state.error);
  // A command that failed is completed too. Only the text Vibe shows for it tells the two apart.
  if (state.status === 'completed') return { state: asObject(state.display).success === false ? 'failed' : 'ok' };
  // A call that needed an approval nobody can give in a headless run comes as a failure with this code.
  if (state.status === 'failed') return error.code === 'tool_denied' ? { state: 'denied', why: error.message } : { state: 'failed' };
  if (state.status === 'blocked' || state.status === 'skipped') return { state: 'denied', why: state.reason };
  return { state: 'ended', why: state.reason ?? 'the runtime gave no result' };
}

/**
 * One Vibe tool, which is printed once, when it is done. Its output may carry
 * the whole old text of a file, so only the fields named here are ever read.
 */
function readVibeEffect(entry: Raw): LooseStep {
  const detail = asObject(entry.detail);
  const state = asObject(entry.state);
  const input = asObject(detail.input);
  const output = asObject(state.output);
  const { summary } = asObject(detail.display);
  if (detail.kind === 'todo' && Array.isArray(output.todos)) return todoPlan(output);
  const step = {
    type: 'tool',
    id: entry.id,
    kind: VIBE_KINDS.get(detail.kind) ?? toolKind(detail.toolName),
    name: detail.toolName,
    title: (VIBE_SUMMED_UP.has(detail.kind) && summary) || toolTitle(input) || summary,
    ...vibeState(state),
    // Vibe prints zero for a time it did not measure.
    ms: state.durationMs || undefined,
  };
  if (step.state === 'ok' && detail.kind === 'file_edit') {
    return { ...step, files: [{ path: input.filePath ?? output.file, change: 'update', patch: detail.input ? vibePatch(input) : undefined }] };
  }
  if (step.state === 'ok' && detail.kind === 'file_write') {
    return { ...step, files: [{ path: input.filePath ?? output.filePath, change: output.fileExisted === true ? 'update' : 'add' }] };
  }
  const texts = [asObject(state.error).message, output.output, state.outputText, contentText(output.content), output.matches, output.answer, output.response];
  return {
    ...step,
    output: texts.find((text) => typeof text === 'string' && text !== ''),
    byCli: output.truncated === true || output.wasTruncated === true,
  };
}

/** `vibe --output streaming`: one history entry per line, printed when it is complete. */
function readVibe(event: unknown): LooseStep[] | null {
  const entry = asObject(event);
  // The reader of the final answer passes over what Vibe threw away too.
  if (VIBE_QUIET.has(entry.type) || asObject(entry.outcome).type === 'discarded') return [];
  if (entry.type === 'message') {
    // Each block is a paragraph of its own, as in the final answer.
    const paragraphs = asObjects(entry.content).map((block) => contentText([block])).filter(Boolean);
    return entry.role === 'assistant' ? spoken(entry.id, paragraphs.join('\n\n')) : [];
  }
  if (entry.type === 'reasoning') {
    if (entry.text) return [thinking(entry.id, 'text', entry.text)];
    return [thinking(entry.id, 'summary', Array.isArray(entry.summary) ? entry.summary.join('\n') : undefined)];
  }
  return entry.type === 'effect' ? [readVibeEffect(entry)] : null;
}

/** Message roles of a Pi session that are not the bot's own work. */
const PI_QUIET_ROLES = new Set<unknown>(['system', 'user', 'bashExecution', 'custom', 'branchSummary', 'compactionSummary']);

/** The ways a Pi answer can end before it is whole, and what to say when Pi gives no text of its own. */
const PI_CUT_SHORT: ReadonlyMap<unknown, { level: string; text: string }> = new Map([
  ['error', { level: 'error', text: 'The provider reported an error' }],
  ['aborted', { level: 'warn', text: 'The answer was stopped' }],
  ['length', { level: 'warn', text: 'The answer reached its length limit' }],
]);

/**
 * `pi --mode json`. A tool starts in the assistant's message and ends with its result. The messages carry no id, so the
 * assistant's are counted. What the other events say comes again in a message.
 */
function createPiReader(): StepReader {
  // A result names its call and not the file the call was about.
  const paths = new Map<unknown, unknown>();
  let answers = 0;
  let isAnswering = false;

  const readBlock = (block: Raw, id: string, stopReason: unknown): LooseStep[] => {
    if (block.type === 'thinking') return [thinking(id, 'text', block.redacted === true ? undefined : block.thinking)];
    if (block.type === 'text') return spoken(id, block.text);
    if (block.type !== 'toolCall') return [];
    paths.set(block.id, asObject(block.arguments).path);
    // Pi makes no call of an answer that broke off, so no result will ever close it.
    const isDropped = stopReason === 'error' || stopReason === 'aborted';
    return [{
      type: 'tool',
      id: block.id,
      kind: toolKind(block.name),
      name: block.name,
      title: toolTitle(block.arguments),
      state: isDropped ? 'ended' : 'running',
      why: isDropped ? 'the answer broke off before this call was made' : undefined,
    }];
  };

  const readAnswer = (entryId: unknown, message: Raw): LooseStep[] => {
    const usage = asObject(message.usage);
    const cut = PI_CUT_SHORT.get(message.stopReason);
    return [
      ...asObjects(message.content).flatMap((block, index) => readBlock(block, `${entryId}:${index}`, message.stopReason)),
      // Pi counts a model it holds no price for as free, so a zero is not a cost.
      { type: 'usage', id: entryId, scope: 'step', in: usage.input, out: usage.output, thinkingTokens: usage.reasoning, costUsd: asObject(usage.cost).total || undefined },
      ...(cut === undefined ? [] : [{ type: 'note', level: cut.level, text: message.errorMessage ?? cut.text }]),
    ];
  };

  const readResult = (message: Raw): LooseStep => {
    const details = asObject(message.details);
    const isFailed = message.isError === true;
    const step = { type: 'tool', id: message.toolCallId, kind: toolKind(message.toolName), name: message.toolName, state: isFailed ? 'failed' : 'ok' };
    if (!isFailed && typeof details.patch === 'string') {
      return { ...step, files: [{ path: paths.get(message.toolCallId), change: 'update', patch: details.patch }] };
    }
    return { ...step, output: contentText(message.content), byCli: asObject(details.truncation).truncated === true };
  };

  const readPiece = (event: Raw): LooseStep[] => {
    const id = `m${answers}:${event.contentIndex}`;
    if (event.type === 'thinking_delta') return [{ type: 'thinking', id, form: 'text', piece: event.delta }];
    return event.type === 'text_delta' ? [{ type: 'say', id, piece: event.delta }] : [];
  };

  /** What a command at work printed. Each update brings all of it again, or only its end once it is long. */
  const readOutput = ({ toolCallId, toolName, partialResult }: Raw): LooseStep[] => {
    if (toolKind(toolName) !== 'command') return [];
    const { content, details } = asObject(partialResult);
    return [{ type: 'tool', id: toolCallId, state: 'running', soFar: contentText(content), isEnd: asObject(asObject(details).truncation).truncated === true }];
  };

  return (event) => {
    const { type, message: rawMessage, assistantMessageEvent } = asObject(event);
    if (typeof type !== 'string') return null;
    if (type === 'tool_execution_update') return readOutput(asObject(event));
    if (type === 'message_update') return readPiece(asObject(assistantMessageEvent));
    if (type !== 'message_start' && type !== 'message_end') return [];
    const message = asObject(rawMessage);
    if (message.role === 'assistant') {
      if (!isAnswering) answers += 1;
      isAnswering = type === 'message_start';
      return isAnswering ? [] : readAnswer(`m${answers}`, message);
    }
    if (type === 'message_start') return [];
    if (message.role === 'toolResult') return [readResult(message)];
    return PI_QUIET_ROLES.has(message.role) ? [] : null;
  };
}

/** The runtimes whose output can be read as steps, and what each one shares. */
export const STEP_KINDS: Readonly<Record<string, { source: string; shares: object; reader: () => StepReader }>> = {
  'cli-codex': {
    source: 'codex exec --json',
    shares: { thinking: 'summary', toolStart: true, diff: 'paths', cost: 'none' },
    reader: () => readCodex,
  },
  'cli-claude-code': {
    source: 'claude stream-json',
    shares: { thinking: 'summary', toolStart: true, diff: 'patch', cost: 'end' },
    reader: createClaudeReader,
  },
  'cli-opencode': {
    source: 'opencode run --format json',
    shares: { thinking: 'unknown', toolStart: false, diff: 'patch', cost: 'step' },
    reader: () => readOpencode,
  },
  'cli-mistral-vibe': {
    source: 'vibe --output streaming',
    shares: { thinking: 'unknown', toolStart: false, diff: 'text', cost: 'none' },
    reader: () => readVibe,
  },
  'cli-pi': {
    source: 'pi --mode json',
    shares: { thinking: 'unknown', toolStart: true, diff: 'patch', cost: 'step' },
    reader: createPiReader,
  },
};

/** Makes Claude Code print each message while it is written. */
const CLAUDE_PIECES = '--include-partial-messages';

/** The file in a run folder that Codex writes its final answer to when the run shows its steps. */
export const FINAL_ANSWER_FILE = 'final-answer.txt';

/**
 * A built command with the arguments that make its kind print its steps. Codex then prints events
 * instead of its answer, so it is also told to write the answer to a file. Vibe prints its answer
 * as one of its history entries. Claude Code and Pi also print a thought while it grows. A command
 * line that is not the builder's known shape is returned unchanged, because an argument put in the wrong place
 * could change what the child does.
 *
 * @param kind - The executor kind the command starts.
 * @param built - The builder's finished command.
 * @param finalAnswerPath - Where Codex writes its answer.
 * @returns The command, and the output format when it is no longer the kind's own.
 */
export function withLiveStepArgs<T extends { args: string[] }>(kind: string, built: T, finalAnswerPath: string): { built: T; outputFormat?: RunOutputFormat } {
  const last = built.args.at(-1);
  const beforeLast = (...extra: string[]): T => ({ ...built, args: [...built.args.slice(0, -1), ...extra, last as string] });
  if (kind === 'cli-codex' && last === '-') {
    return { built: beforeLast('--json', '-o', finalAnswerPath, '-c', 'model_reasoning_summary=auto'), outputFormat: 'codex-json' };
  }
  if (kind === 'cli-claude-code') {
    // Claude Code takes one settings value, so a line that already carries one keeps it.
    const settings = built.args.includes('--settings') ? [] : ['--settings', '{"showThinkingSummaries":true}'];
    // It refuses to start when it is asked for pieces in any other output format.
    const pieces = built.args.includes('stream-json') && !built.args.includes(CLAUDE_PIECES) ? [CLAUDE_PIECES] : [];
    return { built: { ...built, args: [...built.args, ...settings, ...pieces] } };
  }
  if (kind === 'cli-pi' && built.args[0] === '-p' && built.args.length > 1 && !built.args.includes('--mode')) {
    return { built: beforeLast('--mode', 'json'), outputFormat: 'pi-json' };
  }
  if (kind === 'cli-opencode' && built.args[0] === 'run' && built.args.length > 1) return { built: beforeLast('--thinking') };
  if (kind === 'cli-mistral-vibe' && built.args.includes('--prompt-file') && !built.args.includes('--output')) {
    return { built: { ...built, args: [...built.args, '--output', 'streaming'] }, outputFormat: 'vibe-stream' };
  }
  return { built };
}

/** The id the first RPC prompt command carries, so its response is read as the opening one. */
export const PI_INITIAL_COMMAND_ID = 'initial-prompt';

/**
 * Rewrite a Pi command the live step transform already shaped for JSON events into the RPC shape. RPC mode
 * takes no prompt from its arguments, so the trailing prompt goes away and the same words open the run as a
 * stdin prompt command instead. The one mode pair the live transform put before the prompt becomes an RPC
 * pair in its place, because a later mode value would win over an earlier one. A command line that is not
 * that shape is returned unchanged, because an argument put in the wrong place could change what the child does.
 *
 * @param built - The command after the live step transform.
 * @param prompt - The prompt the trailing argument held.
 * @returns The rewritten command with its opening stdin line, and whether the rewrite was made.
 */
export function withPiRpcArgs<T extends { args: string[]; input?: string }>(built: T, prompt: string): { built: T; rpc: boolean } {
  const { args } = built;
  const modeAt = args.length - 3;
  const modePairs = args.filter((arg) => arg === '--mode').length;
  if (args[0] !== '-p' || args.length < 4 || modePairs !== 1 || args[modeAt] !== '--mode' || args[modeAt + 1] !== 'json') return { built, rpc: false };
  const rewritten = [...args.slice(1, modeAt), '--mode', 'rpc', ...args.slice(modeAt + 2, -1)];
  // The opening line ends with its line feed, because the runner writes the input value as it stands.
  return { built: { ...built, args: rewritten, input: `${piPromptCommand(prompt, PI_INITIAL_COMMAND_ID)}\n` }, rpc: true };
}

/** What a run is filed under when Pi's last answer failed. Fixed words, because Pi's own can hold a secret. */
export const PI_ANSWER_FAILED = 'the last answer of Pi failed';

/** The event that holds a whole answer, and as much of an event's type as stands in a line that broke off. */
const PI_ANSWER_EVENT = 'message_end';
const PI_EVENT_TYPE = /^\{"type":"([a-z_]*)/;

/** How a `pi --mode json` run ended. */
export interface PiFinal {
  /** The last answer, or null when it failed or cannot be known. */
  answer: string | null;
  /** Why the last answer failed, in Pi's own words, which nothing has cleaned yet. */
  failure: string | null;
}

/**
 * Read how a `pi --mode json` run ended. The answer is the text Pi prints without that mode. There Pi
 * also exits with an error when its last answer failed, and in this mode it always exits with 0.
 *
 * @param output - The child's stdout, one event per line.
 * @returns The answer and the failure. A later event that cannot be read may have been a newer answer, so then neither is known.
 */
export function readPiFinal(output: string): PiFinal {
  let final: PiFinal = { answer: null, failure: null };
  for (const line of output.split('\n')) {
    // The pieces of an answer can take many times the room of the answer, so they are not parsed.
    if (!line.startsWith('{') || isLiveLine('cli-pi', line)) continue;
    let event: Raw;
    try {
      event = asObject(JSON.parse(line));
    } catch {
      const type = PI_EVENT_TYPE.exec(line)?.[1];
      if (type === undefined || PI_ANSWER_EVENT.startsWith(type)) final = { answer: null, failure: null };
      continue;
    }
    // An opening prompt that was turned down starts no work, so its reason is all this run has to say.
    if (event.type === 'response' && event.command === 'prompt' && event.id === PI_INITIAL_COMMAND_ID && event.success === false) {
      final = { answer: null, failure: typeof event.error === 'string' && event.error !== '' ? event.error : 'the prompt was refused' };
      continue;
    }
    const message = asObject(event.message);
    if (event.type !== PI_ANSWER_EVENT || message.role !== 'assistant') continue;
    const { stopReason, errorMessage } = message;
    if (stopReason === 'error' || stopReason === 'aborted') {
      final = { answer: null, failure: typeof errorMessage === 'string' && errorMessage !== '' ? `${stopReason}: ${errorMessage}` : stopReason };
      continue;
    }
    // Words that go with a call are no answer, as the result of the call comes after them.
    const texts = stopReason === 'toolUse' ? [] : asObjects(message.content).flatMap((block) => (block.type === 'text' && typeof block.text === 'string' ? [block.text] : []));
    final = { answer: texts.join('\n'), failure: null };
  }
  return final;
}

/** How a steered message reaches a Pi run in RPC mode: before the next model call, or after the current work. */
export type PiSteerMode = 'steer' | 'followUp';

/** The stdin prompt command that opens an RPC run, carrying the id its response answers to. */
export function piPromptCommand(message: string, id: string): string {
  return JSON.stringify({ id, type: 'prompt', message });
}

/** The stdin command that adds one message to a Pi run already at work, under the id its response answers to. */
export function piSteerCommand(message: string, id: string, mode: PiSteerMode): string {
  return JSON.stringify({ id, type: mode === 'steer' ? 'steer' : 'follow_up', message });
}

/** The requests of an extension that block until somebody answers. Every other one only shows something. */
const PI_DIALOGS = new Set(['select', 'confirm', 'input', 'editor']);

/** The stdin line that turns a dialog down, as a run without a person at it does. */
export function piDialogCancel(id: string): string {
  return JSON.stringify({ type: 'extension_ui_response', id, cancelled: true });
}

/** What one Pi RPC line says that a watcher needs: its event, the command a response answers, and a user text. */
export interface PiRpcEvent {
  /** The event type word, or null when the line names none. */
  type: string | null;
  /** The command id a response line answers, or null for a line that answers none. */
  commandId: string | null;
  /** The command a response line answers, or null for a line that answers none. */
  command: string | null;
  /** Why the command a response answers was turned down, or null when it was taken. */
  refusal: string | null;
  /** Whether an extension took the command itself, so no work follows it. */
  isHandled: boolean;
  /** The id of a dialog that waits for a person, or null for every other line. */
  dialogId: string | null;
  /** The text of a user message start, or null for a line that starts none. */
  userText: string | null;
}

/**
 * Read one Pi RPC line for a watcher. Only the facts a steer attribution needs are lifted out, so a response,
 * a user start and the settled line are each told apart without reading the rest of the event.
 *
 * @param line - One stdout line of an RPC run.
 * @returns The lifted facts, or null when the line is not a JSON object.
 */
export function readPiRpcEvent(line: string): PiRpcEvent | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(line);
  } catch {
    return null;
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null;
  const record = asObject(parsed);
  const type = typeof record.type === 'string' ? record.type : null;
  const commandId = type === 'response' && typeof record.id === 'string' ? record.id : null;
  const command = type === 'response' && typeof record.command === 'string' ? record.command : null;
  const refusal = type === 'response' && record.success === false ? (typeof record.error === 'string' && record.error !== '' ? record.error : 'the command was refused') : null;
  const isHandled = type === 'response' && asObject(record.data).disposition === 'handled';
  const dialogId = type === 'extension_ui_request' && typeof record.id === 'string' && PI_DIALOGS.has(record.method as string) ? record.id : null;
  let userText: string | null = null;
  if (type === 'message_start') {
    const message = asObject(record.message);
    if (message.role === 'user') {
      userText = typeof message.content === 'string' ? message.content : asObjects(message.content).flatMap((block) => (block.type === 'text' && typeof block.text === 'string' ? [block.text] : [])).join('\n');
    }
  }
  return { type, commandId, command, refusal, isHandled, dialogId, userText };
}

/** Whether a line is the settled event that ends a Pi RPC run's work. */
export function isPiSettledLine(line: string): boolean {
  return readPiRpcEvent(line)?.type === 'agent_settled';
}

// ───────────────────────────────────────────────────────────────────
// 6. THE STREAM
// ───────────────────────────────────────────────────────────────────

/** A thought, an answer or the output of a command that still grows. */
interface GrowingText {
  /** What its records carry beside the letters. */
  step: LooseStep;
  raw: string;
  /** The cleaned letters written so far. */
  shown: string;
  hasNews: boolean;
  /** No more of it is written. The finished step brings the whole. */
  isGivenUp: boolean;
  /** Set for the output of a command, of which only finished lines are shown. */
  isOutput: boolean;
  /** `raw` is only the end of what was printed, so it does not go on from what is shown. */
  isEnd: boolean;
}

/** The raw letters kept of one growing text, for each letter that may be shown. Colour codes and the like take the rest. */
const GROWING_RAW_FACTOR = 4;

/** How often the finished lines of an output are asked about again. Output that needs more waits for its next line. */
const LINE_ROUNDS = 8;

/** The steps of one run, in the order their lines arrive. */
export interface StepStream {
  /** The two records every file starts with. */
  first(run: { runId: string; model: string | null }, task: string): StepRecord[];
  line(raw: string): StepRecord[];
  /** Whether a text is open that may still show more letters. */
  isGrowing(): boolean;
  /** The new letters of every text that grew, as far as they may be shown. */
  flush(): StepRecord[];
  /** A line too long to read, of which only both ends were kept. */
  tooLong(head: string, tail: string): StepRecord[];
  gap(why: string, count?: number): StepRecord[];
  addSecret(name: string, value: string): void;
  /** Lines and events no reader knew, for the one `unread` gap at the end. */
  unread(): number;
}

/**
 * Start the steps of one run.
 *
 * @param input - A runtime of STEP_KINDS, the secrets the runner knows by name, and the clock.
 *   `complete` may add to a step what its runtime left out. It comes before the cleaning, and
 *   gets a function that hides secrets and keys in a whole text but changes nothing else in it.
 * @returns The stream. It counts from 1 and keeps count of what it gave out.
 * @throws When the runtime has no reader.
 */
export function createStepStream(input: {
  kind: string;
  known: ReadonlyMap<string, string>;
  now?: () => string;
  complete?: (step: LooseStep, hideSecrets: (text: string) => string) => LooseStep;
}): StepStream {
  const { kind, known, now = () => new Date().toISOString(), complete = (step) => step } = input;
  const runtime = STEP_KINDS[kind];
  if (runtime === undefined) throw new Error(`no step reader for ${kind}`);
  const read = runtime.reader();
  const forms = [...known].flatMap(([name, value]) => secretForms(name, value));
  let redact = createSecretRedactor(forms);
  /** The hold-back rule, made with the first piece. null when these secrets allow none. */
  let holdBack: HoldBack | null | undefined;
  const growing = new Map<string, GrowingText>();
  /** The calls still working, by the id they were written under, with the id the runtime uses. */
  const open = new Map<unknown, string>();
  let seq = 0;
  let bytes = 0;
  let unread = 0;
  let isFull = false;

  /** Redacts what only a view of the text shows. The view takes the place of the text then, so a text that hides nothing stays as it is. */
  const hideIn = (text: string, view: string): string => {
    if (view === text) return text;
    const { text: redacted, stretches } = redact(view);
    return stretches > 0 ? redacted : text;
  };

  /**
   * Hides the values of several lines that show only in a view of the text with
   * the same lines. Such a value takes its line breaks with it, so lines that
   * lose no more of them in the view than as they stand hid nothing. Every other
   * line stays as it is.
   */
  const hideLines = (text: string, view: string): string => {
    if (view === text) return text;
    const spans: Array<[number, number]> = [];
    let line = 0;
    let at = 0;
    const lineOf = (offset: number): number => {
      for (let next = view.indexOf('\n', at); next !== -1 && next < offset; next = view.indexOf('\n', at)) {
        at = next + 1;
        line += 1;
      }
      return line;
    };
    for (const [start, end] of redact.ranges(view)) {
      const first = lineOf(start);
      const last = lineOf(end);
      if (first === last) continue;
      const before = spans.at(-1);
      if (before !== undefined && first <= before[1]) before[1] = last;
      else spans.push([first, last]);
    }
    if (spans.length === 0) return text;
    const lines = text.split('\n');
    const viewLines = view.split('\n');
    const out: string[] = [];
    let done = 0;
    for (const [first, last] of spans) {
      const hidden = redact(viewLines.slice(first, last + 1).join('\n')).text;
      if (hidden.split('\n').length >= redact(lines.slice(first, last + 1).join('\n')).text.split('\n').length) continue;
      for (; done < first; done += 1) out.push(lines[done] as string);
      out.push(hidden);
      done = last + 1;
    }
    for (; done < lines.length; done += 1) out.push(lines[done] as string);
    return out.join('\n');
  };

  /** Hides a value of several lines that has something before each line. */
  const hideNumbered = (text: string): string => {
    if (!text.includes('\n')) return text;
    const bare = bareText(text.replace(ESCAPE_SEQUENCE, ''));
    let out = hideLines(bare, withoutLineStarts(bare));
    for (const start of OUTER_STARTS) {
      const view = out.replace(start, '');
      if (view !== out) out = hideLines(out, withoutLineStarts(view));
    }
    return out === bare ? text : out;
  };

  const hide = (text: string): string => {
    let out = redact(hideNumbered(text)).text;
    out = hideIn(out, bareText(out.replace(ESCAPE_SEQUENCE, '')));
    // A broken code takes a letter of the value with it above, so the text is also read with only its start gone.
    if (/[\u001b\u0090-\u009f]/.test(out)) out = hideIn(out, bareText(out.replace(CODE_START, '')));
    return hideKeyShapes(redact(cleanText(out)).text);
  };

  /** Hides what `hide` does in a file that is compared before it is shown, but leaves every other character. */
  const hideSecrets = (text: string): string => hideKeyShapes(redact(hideNumbered(text)).text);

  const toText = (value: unknown): string => {
    if (typeof value === 'string') return hide(value);
    if (value === undefined || value === null) return '';
    if (typeof value !== 'object') return hide(String(value));
    // JSON writes an escape code out as plain letters, so each text and name inside is cleaned before that. The whole is cleaned for its numbers.
    const clean = (_key: string, inner: unknown): unknown => {
      if (typeof inner === 'string') return hide(inner);
      if (typeof inner !== 'object' || inner === null || Array.isArray(inner)) return inner;
      return Object.fromEntries(Object.entries(inner).map(([name, field]) => [hide(name), field]));
    };
    return hide(JSON.stringify(value, clean));
  };

  const toLine = (value: unknown): string => cutLine(oneLine(toText(value)), STEP_CAPS.title);

  const toBody = (value: unknown, max: number): { text: string; cut?: Cut } =>
    cutBody(toText(value), bytes >= STEP_CAPS.smallFrom ? STEP_CAPS.smallBody : max);

  const toFile = (file: Raw): Raw => {
    const clean: Raw = { path: toLine(file.path), change: file.change };
    if (file.patch === undefined) return clean;
    const { text, cut } = toBody(file.patch, STEP_CAPS.patch);
    return { ...clean, patch: text, ...(cut && { cut }) };
  };

  const build = (step: LooseStep): StepRecord => {
    const { type, byCli, files, items, ...fields } = step;
    const record: StepRecord = { v: 1, seq: seq + 1, at: now(), type };
    for (const [key, value] of Object.entries(fields)) {
      if (value === undefined) continue;
      if (NUMBER_FIELDS.has(key)) {
        // A stored value of digits alone fits here as well.
        if (typeof value === 'number' && Number.isFinite(value) && hide(String(value)) === String(value)) record[key] = value;
      } else if (FIXED_FIELDS.has(key)) {
        record[key] = value;
      } else if (key === 'text' || key === 'output') {
        const { text, cut } = toBody(value, STEP_CAPS[key]);
        record[key] = text;
        if (cut) record.cut = cut;
      } else {
        record[key] = toLine(value);
      }
    }
    if (byCli === true) record.cut = { ...((record.cut as Cut | undefined) ?? { at: 0, lines: 0, chars: 0 }), byCli: true };
    if (files !== undefined) record.files = asObjects(files).map(toFile);
    if (items !== undefined) record.items = asObjects(items).map((item) => ({ text: toLine(item.text), state: item.state }));
    return record;
  };

  const commit = (record: StepRecord, step: LooseStep, size: number): StepRecord => {
    seq = record.seq;
    bytes += size;
    if (record.type === 'tool') {
      if (record.state === 'running') open.set(record.id, String(step.id));
      else open.delete(record.id);
    }
    return record;
  };

  const sizeOf = (record: StepRecord): number => Buffer.byteLength(JSON.stringify(record)) + 1;

  const emit = (step: LooseStep): StepRecord[] => {
    const written: StepRecord[] = [];
    if (!isFull) {
      const record = build(step);
      const size = sizeOf(record);
      if (bytes + size <= STEP_CAPS.file) return [commit(record, step, size)];
      isFull = true;
      const gap = { type: 'gap', why: 'file-full' };
      written.push(commit(build(gap), gap, 0));
    }
    // A full file still learns how an open step ended, so none stays running for ever.
    if (step.type !== 'tool' || step.state === 'running' || !open.has(toLine(step.id))) return written;
    const { type, id, state, exit, ms, why } = step;
    written.push(commit(build({ type, id, state, exit, ms, why }), step, 0));
    return written;
  };

  const growingKey = ({ type, id }: LooseStep): string => `${type} ${String(id)}`;

  const grow = ({ piece, soFar, isEnd, ...step }: LooseStep): void => {
    const isOutput = soFar !== undefined;
    const letters = isOutput ? soFar : piece;
    if (typeof letters !== 'string' || letters === '') return;
    // An update that comes after the result would show the command at work again.
    if (isOutput && ![...open.values()].includes(String(step.id))) return;
    const key = growingKey(step);
    const text = growing.get(key) ?? { step, raw: '', shown: '', hasNews: false, isGivenUp: false, isOutput, isEnd: false };
    growing.set(key, text);
    if (text.isGivenUp) return;
    text.raw = isOutput ? letters : text.raw + letters;
    text.isEnd = isEnd === true;
    text.hasNews = true;
  };

  const giveUp = (text: GrowingText): StepRecord[] => {
    text.isGivenUp = true;
    text.raw = '';
    return [];
  };

  /** The raw length of the finished lines that may be shown. A line can end inside a secret, so the shorter text is judged anew. */
  const safeLines = (rule: HoldBack, raw: string): number => {
    let end = raw.lastIndexOf('\n') + 1;
    for (let round = 0; round < LINE_ROUNDS && end > 0; round += 1) {
      const safe = rule(raw.slice(0, end));
      if (safe >= end) return end;
      if (safe === 0) return 0;
      end = raw.lastIndexOf('\n', safe - 1) + 1;
    }
    return 0;
  };

  /** New output lines, and the mark that more was printed once no further line can follow the shown ones. */
  const flushOutput = (text: GrowingText, rule: HoldBack): StepRecord[] => {
    let isMore = text.isEnd || text.raw.length > STEP_CAPS.output * GROWING_RAW_FACTOR;
    let next = isMore ? text.shown : hide(text.raw.slice(0, safeLines(rule, text.raw))).trimEnd();
    if (!isMore && text.shown.startsWith(next)) return [];
    if (!next.startsWith(text.shown)) {
      next = text.shown;
      isMore = true;
    } else if (next.length > STEP_CAPS.output) {
      next = next.slice(0, Math.max(text.shown.length, next.lastIndexOf('\n', STEP_CAPS.output))).trimEnd();
      isMore = true;
    }
    const record = build(text.step);
    if (next !== text.shown) record.add = next.slice(text.shown.length);
    if (isMore) {
      record.cut = { at: next === '' ? 0 : next.split('\n').length, lines: 0, chars: 0, more: true } satisfies Cut;
      giveUp(text);
    }
    text.shown = next;
    return [commit(record, text.step, sizeOf(record))];
  };

  const flushText = (text: GrowingText): StepRecord[] => {
    text.hasNews = false;
    if (text.isOutput && bytes < STEP_CAPS.liveUntil) {
      try {
        if (holdBack === undefined) holdBack = createHoldBack(redact.values);
        return holdBack === null ? giveUp(text) : flushOutput(text, holdBack);
      } catch {
        // Output that was not judged is never written. The result is cleaned as a whole and still comes.
        return giveUp(text);
      }
    }
    if (bytes >= STEP_CAPS.liveUntil || text.raw.length > STEP_CAPS.text * GROWING_RAW_FACTOR) return giveUp(text);
    try {
      if (holdBack === undefined) holdBack = createHoldBack(redact.values);
      if (holdBack === null) return giveUp(text);
      const next = hide(text.raw.slice(0, holdBack(text.raw))).trimEnd();
      // Fewer letters than before are no news. Other letters, as after a carriage return, cannot be put at the end.
      if (text.shown.startsWith(next)) return [];
      if (!next.startsWith(text.shown) || next.length > STEP_CAPS.text) return giveUp(text);
      const record = { ...build(text.step), add: next.slice(text.shown.length) };
      text.shown = next;
      return [commit(record, text.step, sizeOf(record))];
    } catch {
      // Nothing that was not judged is ever written. The finished step is cleaned as a whole and still comes.
      return giveUp(text);
    }
  };

  const emitAll = (steps: LooseStep[]): StepRecord[] =>
    steps.flatMap((step) => {
      // Without its id a step could never be paired or updated. An object is no id, and turning it into text can throw.
      if ('id' in step && typeof step.id !== 'number' && (typeof step.id !== 'string' || step.id === '')) {
        unread += 1;
        return [];
      }
      if ('piece' in step || 'soFar' in step) {
        grow(step);
        return [];
      }
      growing.delete(growingKey(step));
      try {
        return emit(isFull ? step : complete(step, hideSecrets));
      } catch {
        // A value nested too deep to print costs its own step only. Nothing was numbered yet, so no hole is left.
        unread += 1;
        return [];
      }
    });

  const tooLong = (head: string, tail: string): StepRecord[] => {
    // The call this one runs under is named too, and it goes on working.
    const ends = `${head}\n${tail}`.replace(/"parent_tool_use_id":\s*"[^"]*"/g, '');
    const closed = [...open.values()].filter((id) => ends.includes(JSON.stringify(id)));
    if (closed.length === 0) return emit({ type: 'gap', why: 'line-too-long' });
    return closed.flatMap((id) => {
      const step = { type: 'tool', id, state: 'ended', why: 'result too large to show' };
      growing.delete(growingKey(step));
      return emit(step);
    });
  };

  return {
    first: ({ runId, model }, task) => [
      ...emit({ type: 'run', runId, runtime: kind, source: runtime.source, model: model ?? undefined, shares: runtime.shares }),
      ...emit({ type: 'task', text: task }),
      // A stored value too short to be looked for is printed as it stands, so the run says up front which secrets those are.
      ...[...known].flatMap(([key, value]) => {
        if (value === '' || value.length >= MIN_SECRET_LENGTH) return [];
        const name = key.startsWith(VAULT_KEY_PREFIX) ? key.slice(VAULT_KEY_PREFIX.length) : key;
        return emit({ type: 'note', level: 'warn', text: `The secret ${name} has fewer than ${MIN_SECRET_LENGTH} characters, so it is not hidden here` });
      }),
    ],
    line(raw) {
      if (raw.trim() === '') return [];
      if (raw.length > STEP_CAPS.line) return tooLong(raw.slice(0, LONG_LINE_END), raw.slice(-LONG_LINE_END));
      let steps: LooseStep[] | null = null;
      try {
        steps = read(JSON.parse(raw));
      } catch {
        // A line the child broke off must not end the view. It is counted with the unknown ones.
      }
      if (steps !== null) return emitAll(steps);
      unread += 1;
      return [];
    },
    isGrowing: () => [...growing.values()].some((text) => !text.isGivenUp),
    flush: () => [...growing.values()].filter((text) => text.hasNews).flatMap(flushText),
    tooLong,
    gap: (why, count) => emit({ type: 'gap', why, count }),
    addSecret(name, value) {
      forms.push(...secretForms(name, value));
      redact = createSecretRedactor(forms);
      holdBack = undefined;
    },
    unread: () => unread,
  };
}

// ───────────────────────────────────────────────────────────────────
// 7. CLOSING A FILE
// ───────────────────────────────────────────────────────────────────

/**
 * What closes a steps file: one `ended` per open tool, then `end`.
 *
 * @param fileText - The whole file, clean already.
 * @param outcome - How the run ended.
 * @param reason - Why, kept for a refused or failed run only.
 * @param at - The time to stamp.
 * @returns The records to append, none when the text already ends in `end`.
 */
export function closingRecords(fileText: string, outcome: string, reason: string | null, at: string): StepRecord[] {
  const open = new Set<unknown>();
  let seq = 0;
  let last: unknown;
  for (const line of fileText.split('\n')) {
    let record: Raw;
    try {
      record = asObject(JSON.parse(line));
    } catch {
      // The line a killed writer broke off holds no record.
      continue;
    }
    if (typeof record.seq === 'number') seq = Math.max(seq, record.seq);
    last = record.type;
    if (record.type !== 'tool') continue;
    if (record.state === 'running') open.add(record.id);
    else open.delete(record.id);
  }
  if (last === 'end') return [];
  const next = (step: LooseStep): StepRecord => ({ v: 1, seq: (seq += 1), at, ...step });
  const hasReason = reason !== null && (outcome === 'refused' || outcome === 'failed');
  return [
    ...[...open].map((id) => next({ type: 'tool', id, state: 'ended', why: 'the run ended first' })),
    next({ type: 'end', outcome, ...(hasReason && { reason }) }),
  ];
}
