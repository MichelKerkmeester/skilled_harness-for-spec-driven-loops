#!/usr/bin/env node

// ───────────────────────────────────────────────────────────────────
// MODULE: Run Index
// ───────────────────────────────────────────────────────────────────
//
// One append-only line per run event, in one file, so an operator can tell a
// live run from a dead one without opening every packet. Every writer appends
// and nothing rewrites: the fold below decides what a run is doing now, from the
// rows alone.
//
// A torn last line is skipped and counted rather than repaired. A repair would
// need a lock this file does not have, and reading a half-written line as a row
// would report a status no writer ever wrote.

'use strict';

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const { isLineageAlive } = require('./fanout-pool.cjs');

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

const RUN_INDEX_FILE = 'run-index.jsonl';
const RUN_INDEX_ENV = 'DEEP_LOOP_RUN_INDEX';
const BOT_RUN_ID_ENV = 'SKILLED_BOT_RUN_ID';
const LOOP_STATE_FILE = 'loop-state.jsonl';

// The index belongs to the repository, not to the packet: a run outlives the doc
// tree it reads, and the folder is gitignored runtime state.
const STATE_SUBDIR = Object.freeze(['.skilled', 'skills', '.state', 'deep-loop']);

const RUNNERS = Object.freeze(['fanout', 'single', 'loop']);
const STARTED = 'started';
const RUNNING = 'running';
const INTERRUPTED = 'interrupted';

// The lock library's own acquire default, used when a lock file omits ttl_ms.
const DEFAULT_LOCK_TTL_MS = 300_000;
const GIT_PROBE_TIMEOUT_MS = 5_000;

const FLAG_KEYS = Object.freeze({
  '--since': 'since',
  '--spec-folder': 'specFolder',
  '--status': 'status',
  '--limit': 'limit',
  '--run-id': 'runId',
  '--loop-type': 'loopType',
  '--runner': 'runner',
  '--lock-path': 'lockPath',
  '--stop-reason': 'stopReason',
  '--cost-usd': 'costUsd',
  '--pid': 'pid',
});

// A flag one subcommand does not read is refused, so a workflow cannot believe it
// passed a value that had no effect.
const SUBCOMMAND_FLAGS = Object.freeze({
  list: Object.freeze(['since', 'specFolder', 'status', 'limit']),
  append: Object.freeze([
    'status',
    'runId',
    'loopType',
    'runner',
    'specFolder',
    'lockPath',
    'stopReason',
    'costUsd',
    'pid',
  ]),
});

const FLAGS_BY_KEY = Object.freeze(
  Object.fromEntries(Object.entries(FLAG_KEYS).map(([flag, key]) => [key, flag])),
);

// ───────────────────────────────────────────────────────────────────
// 3. HELPERS
// ───────────────────────────────────────────────────────────────────

/**
 * @param {unknown} error - Thrown value.
 * @returns {string} Human-readable message.
 */
function errorMessage(error) {
  return error instanceof Error ? error.message : String(error);
}

/**
 * @param {unknown} value - Candidate.
 * @returns {boolean} True for a plain object.
 */
function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Milliseconds for a row's `at`, or 0 when it carries no readable timestamp.
 *
 * @param {{ at?: unknown }} row - A run row.
 * @returns {number} Epoch milliseconds.
 */
function rowTime(row) {
  const at = isRecord(row) && typeof row.at === 'string' ? row.at : '';
  const parsed = Date.parse(at);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Parses `--flag value` pairs. The token after a flag is always its value, so a
 * caller learns about a missing value from the requirement check rather than
 * from a silent default.
 *
 * @param {string[]} argv - Arguments after the subcommand.
 * @returns {Record<string, string>} Values keyed by camelCase flag name.
 */
function parseArgs(argv) {
  const args = {};
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (!Object.prototype.hasOwnProperty.call(FLAG_KEYS, token)) {
      throw new Error(token.startsWith('--') ? `unknown flag: ${token}` : `unknown argument: ${token}`);
    }
    const value = argv[index + 1];
    if (value === undefined) throw new Error(`missing value for flag: ${token}`);
    const key = FLAG_KEYS[token];
    if (Object.prototype.hasOwnProperty.call(args, key)) throw new Error(`repeated flag: ${token}`);
    args[key] = value;
    index += 1;
  }
  return args;
}

/**
 * @param {string} subcommand - `list` or `append`.
 * @param {Record<string, string>} args - Parsed arguments.
 * @returns {void}
 */
function assertKnownFlags(subcommand, args) {
  const allowed = SUBCOMMAND_FLAGS[subcommand];
  for (const key of Object.keys(args)) {
    if (!allowed.includes(key)) {
      throw new Error(`flag not valid for ${subcommand}: ${FLAGS_BY_KEY[key]}`);
    }
  }
}

/**
 * @param {Record<string, string>} args - Parsed arguments.
 * @param {string} key - camelCase flag key.
 * @returns {string} The flag value.
 */
function requireFlag(args, key) {
  const value = args[key];
  if (value === undefined) throw new Error(`missing required flag: ${FLAGS_BY_KEY[key]}`);
  return value;
}

/**
 * @param {unknown} value - Candidate runner.
 * @returns {string} The runner name.
 */
function normalizeRunner(value) {
  if (!RUNNERS.includes(String(value))) {
    throw new Error(`runner must be one of ${RUNNERS.join(', ')}, got ${String(value)}`);
  }
  return String(value);
}

/**
 * @param {unknown} value - Candidate value.
 * @param {string} key - Field name used in the error.
 * @returns {string|null} The trimmed text, or null when absent.
 */
function normalizeText(value, key) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') throw new Error(`${key} must be a string or null`);
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

/**
 * @param {unknown} value - Candidate cost.
 * @returns {number|null} The cost, or null when unknown.
 */
function normalizeCostUsd(value) {
  // Unknown stays null, never 0: a zero is summed as a free run and hides the
  // spend the budget check exists to see.
  if (value === undefined || value === null) return null;
  if (typeof value === 'string' && value.trim() === '') {
    throw new Error('cost_usd must be a non-negative number or null');
  }
  const cost = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(cost) || cost < 0) {
    throw new Error(`cost_usd must be a non-negative number or null, got ${String(value)}`);
  }
  return cost;
}

/**
 * @param {unknown} value - Candidate pid.
 * @returns {number|null} The pid, or null when absent.
 */
function normalizePid(value) {
  if (value === undefined || value === null) return null;
  const pid = typeof value === 'number' ? value : Number(value);
  if (!Number.isInteger(pid) || pid <= 0) {
    throw new Error(`pid must be a positive integer or null, got ${String(value)}`);
  }
  return pid;
}

/**
 * @param {unknown} value - Candidate timestamp.
 * @returns {string} The ISO-8601 timestamp to store.
 */
function normalizeAt(value) {
  if (value === undefined || value === null) return new Date().toISOString();
  if (value instanceof Date) return value.toISOString();
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) {
    throw new Error(`at must be an ISO-8601 timestamp, got ${String(value)}`);
  }
  return value;
}

/**
 * A run fired inside a bot carries the bot's run id so the index can tell a
 * scheduled fire from an operator one without reading the bot's own state.
 *
 * @param {unknown} [trigger] - Explicit trigger, overriding the environment.
 * @returns {{kind: string, run_id?: string}} The stored trigger.
 */
function resolveTrigger(trigger) {
  if (trigger !== undefined && trigger !== null) {
    if (!isRecord(trigger)) throw new Error('trigger must be an object');
    if (trigger.kind === 'operator') return { kind: 'operator' };
    if (trigger.kind === 'bot') {
      const runId = normalizeText(trigger.run_id, 'trigger.run_id');
      if (runId === null) throw new Error('a bot trigger needs a run_id');
      return { kind: 'bot', run_id: runId };
    }
    throw new Error(`trigger kind must be bot or operator, got ${String(trigger.kind)}`);
  }
  const botRunId = normalizeText(process.env[BOT_RUN_ID_ENV], BOT_RUN_ID_ENV);
  return botRunId === null ? { kind: 'operator' } : { kind: 'bot', run_id: botRunId };
}

/**
 * Builds the row this module stores, in the one shape every reader expects. The
 * object literal is the field contract: a new field here is a new field on disk.
 *
 * @param {Record<string, unknown>} input - Partial row from a writer.
 * @returns {Record<string, unknown>} The stored row.
 */
function buildRow(input) {
  if (!isRecord(input)) throw new Error('run index row must be an object');
  return {
    run_id: requireField(input, 'run_id'),
    loop_type: requireField(input, 'loop_type'),
    runner: normalizeRunner(input.runner),
    spec_folder: requireField(input, 'spec_folder'),
    status: requireField(input, 'status'),
    stop_reason: normalizeText(input.stop_reason, 'stop_reason'),
    cost_usd: normalizeCostUsd(input.cost_usd),
    pid: normalizePid(input.pid),
    lock_path: normalizeText(input.lock_path, 'lock_path'),
    at: normalizeAt(input.at),
    trigger: resolveTrigger(input.trigger),
  };
}

/**
 * @param {Record<string, unknown>} row - Partial row.
 * @param {string} key - Field name.
 * @returns {string} The non-empty text.
 */
function requireField(row, key) {
  const value = normalizeText(row[key], key);
  if (value === null) throw new Error(`run index row needs a non-empty ${key}`);
  return value;
}

// ───────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/**
 * The git toplevel of `startDir`, or the nearest folder holding a `.git` marker
 * when git itself is unavailable. Both answer the same folder in a worktree,
 * where `.git` is a file.
 *
 * @param {string} startDir - Folder to start from.
 * @returns {string} Absolute folder path.
 */
function gitToplevel(startDir) {
  try {
    const printed = execFileSync('git', ['rev-parse', '--show-toplevel'], {
      cwd: startDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: GIT_PROBE_TIMEOUT_MS,
    }).trim();
    if (printed !== '') return printed;
  } catch {
    // Not a git checkout, or git is missing: the marker walk below still answers.
  }
  let current = path.resolve(startDir);
  while (current !== path.dirname(current)) {
    if (fs.existsSync(path.join(current, '.git'))) return current;
    current = path.dirname(current);
  }
  return path.resolve(startDir);
}

/**
 * The index file this process writes and reads.
 *
 * @returns {string} Absolute path, with the folder created only when a row is
 *   appended.
 */
function resolveRunIndexPath() {
  const override = normalizeText(process.env[RUN_INDEX_ENV], RUN_INDEX_ENV);
  if (override !== null) return path.resolve(override);
  return path.join(gitToplevel(process.cwd()), ...STATE_SUBDIR, RUN_INDEX_FILE);
}

/**
 * Reads every complete row. A torn or malformed line is skipped and counted, so
 * the caller can report how much of the file it could not use.
 *
 * @param {string} [target] - Index path; defaults to the resolved one.
 * @returns {{path: string, rows: Array<Record<string, unknown>>, skipped_lines: number}}
 *   Parsed rows in file order, and the number of lines dropped.
 */
function readRunIndex(target) {
  const file = target === undefined ? resolveRunIndexPath() : target;
  let content;
  try {
    content = fs.readFileSync(file, 'utf8');
  } catch (error) {
    // A missing index is an empty index; any other read failure must surface, or
    // a permission problem would read as "no runs have happened".
    if (isRecord(error) && error.code === 'ENOENT') {
      return { path: file, rows: [], skipped_lines: 0 };
    }
    throw new Error(`cannot read ${file}: ${errorMessage(error)}`);
  }
  const rows = [];
  let skippedLines = 0;
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (trimmed === '') continue;
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      skippedLines += 1;
      continue;
    }
    if (!isRecord(parsed)) {
      skippedLines += 1;
      continue;
    }
    rows.push(parsed);
  }
  return { path: file, rows, skipped_lines: skippedLines };
}

/**
 * Whether a run id already holds a started row, which makes a resumed run's
 * second started row a duplicate rather than a new run.
 *
 * @param {string} file - Index path.
 * @param {string} runId - Run id to look for.
 * @returns {boolean} True when a started row exists.
 */
function hasStartedRow(file, runId) {
  return readRunIndex(file).rows.some((row) => row.run_id === runId && row.status === STARTED);
}

/**
 * Appends one row in a single write. A started row is written once per run id, so
 * a resumed writer cannot turn one run into two.
 *
 * @param {Record<string, unknown>} input - Partial row from a writer.
 * @returns {{path: string, row: Record<string, unknown>, written: boolean}}
 *   Where it went, the normalized row, and whether a write happened.
 */
function appendRunIndexRow(input) {
  const row = buildRow(input);
  const file = resolveRunIndexPath();
  if (row.status === STARTED && hasStartedRow(file, row.run_id)) {
    return { path: file, row, written: false };
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.appendFileSync(file, `${JSON.stringify(row)}\n`, 'utf8');
  return { path: file, row, written: true };
}

/**
 * A started single-executor run holds a lock file, so its lock's heartbeat is the
 * only liveness signal the index can trust. A pid probe would call a resumed run
 * dead when the previous holder's pid was recycled, which is the one state this
 * fold must never invent.
 *
 * @param {unknown} lockPath - Lock file from the row.
 * @returns {boolean} True when the lock is gone, unreadable or expired.
 */
function defaultLockStale(lockPath) {
  if (typeof lockPath !== 'string' || lockPath === '') return true;
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
  } catch {
    return true;
  }
  if (!isRecord(raw)) return true;
  const heartbeat = Date.parse(typeof raw.last_heartbeat_iso === 'string' ? raw.last_heartbeat_iso : '');
  if (!Number.isFinite(heartbeat)) return true;
  const ttlMs = Number.isFinite(raw.ttl_ms) ? raw.ttl_ms : DEFAULT_LOCK_TTL_MS;
  return Date.now() - heartbeat > ttlMs * 2;
}

/**
 * The status a started row reads as when no finished row has landed.
 *
 * @param {Record<string, unknown>} row - Started row.
 * @param {{isAlive: (pid: unknown) => boolean, isLockStale: (lockPath: unknown) => boolean}} probes
 *   Liveness checks.
 * @returns {string} `running` or `interrupted`.
 */
function startedStatus(row, probes) {
  if (row.runner === 'fanout') return probes.isAlive(row.pid) ? RUNNING : INTERRUPTED;
  if (row.runner === 'single') return probes.isLockStale(row.lock_path) ? INTERRUPTED : RUNNING;
  // A loop run probes neither: it has no executor process of its own, so nothing
  // can distinguish a slow loop from a dead one, and only its finished row can.
  return RUNNING;
}

/**
 * The later of two rows for one run. Rows arrive in file order, so an equal
 * timestamp lets the later line win.
 *
 * @param {Record<string, unknown>|undefined} current - Row kept so far.
 * @param {Record<string, unknown>} candidate - Row being considered.
 * @returns {Record<string, unknown>} The row to keep.
 */
function laterRow(current, candidate) {
  if (current === undefined) return candidate;
  return rowTime(candidate) >= rowTime(current) ? candidate : current;
}

/**
 * Folds rows into one entry per run: the latest finished row wins, and a run with
 * only a started row reads as running or interrupted. Output is newest first.
 *
 * @param {Array<Record<string, unknown>>} rows - Rows in file order.
 * @param {{isAlive?: (pid: unknown) => boolean, isLockStale?: (lockPath: unknown) => boolean}}
 *   [options] - Liveness probes, injectable so a fold can be tested without real
 *   processes or lock files.
 * @returns {Array<Record<string, unknown>>} One row per run, `status` resolved.
 */
function foldRuns(rows, options = {}) {
  const probes = {
    isAlive: typeof options.isAlive === 'function'
      ? options.isAlive
      : (pid) => isLineageAlive(pid),
    isLockStale: typeof options.isLockStale === 'function'
      ? options.isLockStale
      : defaultLockStale,
  };
  const started = new Map();
  const finished = new Map();
  for (const row of rows) {
    if (!isRecord(row) || typeof row.run_id !== 'string' || row.run_id === '') continue;
    const bucket = row.status === STARTED ? started : finished;
    bucket.set(row.run_id, laterRow(bucket.get(row.run_id), row));
  }

  const folded = [];
  for (const runId of new Set([...started.keys(), ...finished.keys()])) {
    const ended = finished.get(runId);
    if (ended !== undefined) {
      folded.push({ ...ended });
      continue;
    }
    const open = started.get(runId);
    folded.push({ ...open, status: startedStatus(open, probes) });
  }
  return folded.sort((left, right) => rowTime(right) - rowTime(left));
}

/**
 * The run id a `/deep:loop` run indexes under: the packet folder plus the
 * timestamp of the loop's first state row, of any kind, so a rollback and a
 * restart of the same packet still name one run.
 *
 * @param {string} packetDir - Packet folder holding `loop-state.jsonl`.
 * @returns {string} `<packet basename>-<ts>`.
 */
function loopRunId(packetDir) {
  const dir = path.resolve(String(packetDir === undefined ? '' : packetDir));
  const statePath = path.join(dir, LOOP_STATE_FILE);
  let content;
  try {
    content = fs.readFileSync(statePath, 'utf8');
  } catch (error) {
    throw new Error(`cannot read ${statePath}: ${errorMessage(error)}`);
  }
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (trimmed === '') continue;
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      continue;
    }
    if (isRecord(parsed) && typeof parsed.ts === 'string' && parsed.ts !== '') {
      return `${path.basename(dir)}-${parsed.ts}`;
    }
  }
  throw new Error(`${statePath} holds no row with a ts`);
}

/**
 * @param {string} value - `--limit` value.
 * @returns {number} A non-negative integer.
 */
function parseLimit(value) {
  const limit = Number(value);
  if (!Number.isInteger(limit) || limit < 0) {
    throw new Error(`--limit must be a non-negative integer, got ${String(value)}`);
  }
  return limit;
}

/**
 * @param {string} value - `--since` value.
 * @returns {number} Epoch milliseconds.
 */
function parseSince(value) {
  const since = Date.parse(value);
  if (!Number.isFinite(since)) {
    throw new Error(`--since must be an ISO-8601 timestamp, got ${String(value)}`);
  }
  return since;
}

/**
 * @param {Record<string, unknown>} row - A folded run.
 * @param {string} wanted - `--spec-folder` value.
 * @returns {boolean} True when both name the same folder.
 */
function matchesSpecFolder(row, wanted) {
  if (row.spec_folder === wanted) return true;
  if (typeof row.spec_folder !== 'string' || row.spec_folder === '') return false;
  return path.resolve(row.spec_folder) === path.resolve(wanted);
}

/**
 * @param {Record<string, string>} args - Parsed `list` arguments.
 * @returns {{path: string, runs: Array<Record<string, unknown>>, skipped_lines: number}}
 *   The folded runs a caller asked for.
 */
function listRuns(args) {
  const read = readRunIndex();
  let runs = foldRuns(read.rows);
  if (args.since !== undefined) {
    const since = parseSince(args.since);
    runs = runs.filter((row) => rowTime(row) >= since);
  }
  if (args.specFolder !== undefined) {
    runs = runs.filter((row) => matchesSpecFolder(row, args.specFolder));
  }
  if (args.status !== undefined) {
    runs = runs.filter((row) => row.status === args.status);
  }
  if (args.limit !== undefined) {
    runs = runs.slice(0, parseLimit(args.limit));
  }
  return { path: read.path, runs, skipped_lines: read.skipped_lines };
}

/**
 * @param {Record<string, string>} args - Parsed `append` arguments.
 * @returns {{path: string, row: Record<string, unknown>, written: boolean}}
 *   The append outcome.
 */
function appendFromArgs(args) {
  const runner = normalizeRunner(requireFlag(args, 'runner'));
  const specFolder = requireFlag(args, 'specFolder');
  if (args.runId === undefined && runner !== 'loop') {
    throw new Error('missing required flag: --run-id');
  }
  const runId = args.runId === undefined ? loopRunId(specFolder) : args.runId;
  return appendRunIndexRow({
    run_id: runId,
    loop_type: requireFlag(args, 'loopType'),
    runner,
    spec_folder: specFolder,
    status: requireFlag(args, 'status'),
    stop_reason: args.stopReason,
    cost_usd: args.costUsd,
    pid: args.pid,
    lock_path: args.lockPath,
  });
}

// ───────────────────────────────────────────────────────────────────
// 5. CLI
// ───────────────────────────────────────────────────────────────────

/**
 * @param {string[]} argv - Full argument list.
 * @returns {string} The subcommand.
 */
function resolveSubcommand(argv) {
  const subcommand = argv[0];
  if (subcommand === undefined) throw new Error('missing subcommand: list or append');
  if (!Object.prototype.hasOwnProperty.call(SUBCOMMAND_FLAGS, subcommand)) {
    throw new Error(`unknown subcommand: ${subcommand}`);
  }
  return subcommand;
}

/**
 * @param {string[]} argv - The arguments after the script path.
 * @returns {unknown} The JSON payload to print.
 */
function runCli(argv) {
  const subcommand = resolveSubcommand(argv);
  const args = parseArgs(argv.slice(1));
  assertKnownFlags(subcommand, args);
  return subcommand === 'list' ? listRuns(args) : appendFromArgs(args);
}

/**
 * Run the CLI and exit: 0 on success, 2 on any refusal or read error.
 *
 * @param {string[]} [argv] - The arguments after the script path.
 * @returns {void}
 */
function main(argv = process.argv.slice(2)) {
  try {
    process.stdout.write(`${JSON.stringify(runCli(argv))}\n`);
    process.exit(0);
  } catch (error) {
    process.stderr.write(`[run-index] ${errorMessage(error)}\n`);
    process.exit(2);
  }
}

if (require.main === module) {
  main();
}

// ───────────────────────────────────────────────────────────────────
// 6. EXPORTS
// ───────────────────────────────────────────────────────────────────

module.exports = {
  resolveRunIndexPath,
  appendRunIndexRow,
  readRunIndex,
  foldRuns,
  loopRunId,
  main,
};
