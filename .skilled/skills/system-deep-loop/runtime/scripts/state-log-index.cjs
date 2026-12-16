#!/usr/bin/env node

// ───────────────────────────────────────────────────────────────────
// MODULE: State Log Digest Index
// ───────────────────────────────────────────────────────────────────

// Input:  record --state-log <path> --run <n>
//         check  --state-log <path>
// Output: one JSON object on stdout. `record` prints the entry it appended;
//         `check` prints ok, truncated, edited, index_missing or
//         index_unreadable, plus the first indexed run whose record no longer
//         matches the log.
// Exit:   0=every status a check can report, and a record that could not be
//         written, 1=the state log could not be read, 2=usage.
//
// The index is advisory. It answers one question at resume, whether the state
// log still holds the iteration records this run appended, and it is never read
// to rebuild state: the ledger stays the only source a projection is replayed
// from. A record that cannot be written prints a note and exits 0, so the index
// can never fail an iteration.

'use strict';

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const { createHash } = require('node:crypto');
const { readFileSync, renameSync, writeFileSync } = require('node:fs');

// ─────────────────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const EXIT_UNREADABLE = 1;
const EXIT_USAGE = 2;

const INDEX_VERSION = 1;

// A resume compares the newest runs, so a long-lived artifact directory keeps a
// bounded tail rather than every entry its generations ever appended.
const MAX_ENTRIES = 500;

const INDEX_SUFFIX = '.index.json';
const STATE_LOG_SUFFIX = '.jsonl';
const DIGEST_PATTERN = /^[0-9a-f]{64}$/;
const RUN_PATTERN = /^\d+$/;

const USAGE = [
  'Usage: state-log-index.cjs record --state-log <path> --run <n>',
  '       state-log-index.cjs check --state-log <path>',
].join('\n');

const FLAG_KEYS = Object.freeze({
  '--state-log': 'stateLog',
  '--run': 'run',
});

const FLAGS_BY_KEY = Object.freeze(
  Object.fromEntries(Object.entries(FLAG_KEYS).map(([flag, key]) => [key, flag])),
);

const SUBCOMMAND_FLAGS = Object.freeze({
  record: Object.freeze(['stateLog', 'run']),
  check: Object.freeze(['stateLog']),
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * @param {unknown} error - Thrown value.
 * @returns {string} Human-readable message.
 */
function errorMessage(error) {
  return error instanceof Error ? error.message : String(error);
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
 * @param {string[]} argv - Full argument list.
 * @returns {string} Subcommand name.
 */
function resolveSubcommand(argv) {
  const subcommand = argv[0];
  if (subcommand === undefined) throw new Error('missing subcommand: record or check');
  if (!Object.prototype.hasOwnProperty.call(SUBCOMMAND_FLAGS, subcommand)) {
    throw new Error(`unknown subcommand: ${subcommand}`);
  }
  return subcommand;
}

/**
 * Rejects a flag the subcommand does not read or a required flag left out.
 *
 * @param {string} subcommand - `record` or `check`.
 * @param {Record<string, string>} args - Parsed arguments.
 */
function assertArgs(subcommand, args) {
  const allowed = SUBCOMMAND_FLAGS[subcommand];
  for (const key of Object.keys(args)) {
    if (!allowed.includes(key)) throw new Error(`flag not valid for ${subcommand}: ${FLAGS_BY_KEY[key]}`);
  }
  for (const key of allowed) {
    if (args[key] === undefined) throw new Error(`missing required flag: ${FLAGS_BY_KEY[key]}`);
  }
}

/**
 * The index sits beside the log it describes, named after it, so a lineage
 * whose log is not the default research name still gets its own index.
 *
 * @param {string} stateLogPath - Path to the state log.
 * @returns {string} Path to the index file.
 */
function resolveIndexPath(stateLogPath) {
  const base = stateLogPath.endsWith(STATE_LOG_SUFFIX)
    ? stateLogPath.slice(0, -STATE_LOG_SUFFIX.length)
    : stateLogPath;
  return `${base}${INDEX_SUFFIX}`;
}

/**
 * Serializes a JSON value with every object's keys sorted, so a record that was
 * reordered or reindented by a later write keeps the same digest.
 *
 * @param {unknown} value - Value parsed from the state log.
 * @returns {string} Canonical JSON text.
 */
function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  const members = Object.keys(value)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`);
  return `{${members.join(',')}}`;
}

/**
 * @param {unknown} record - Parsed iteration record.
 * @returns {string} Lowercase sha256 of its canonical JSON.
 */
function digestRecord(record) {
  return createHash('sha256').update(canonicalJson(record), 'utf8').digest('hex');
}

/**
 * The run an iteration row belongs to. The integer iteration counts first and a
 * numeric run is the fallback, because a leaf may write its run id string in
 * `run`, as the state reader counts them.
 *
 * @param {Record<string, unknown>} row - Parsed state log row.
 * @returns {number} Run number, or NaN when the row names none.
 */
function rowRun(row) {
  return Number.isInteger(row.iteration) ? row.iteration : Number(row.run);
}

/**
 * Reads the state log once for every comparison a check makes.
 *
 * @param {string} stateLogPath - Path to the state log.
 * @returns {{ rows: Array<Record<string, unknown>>, lineCount: number }} Parsed rows and the log's line count.
 */
function readStateLog(stateLogPath) {
  let text;
  try {
    text = readFileSync(stateLogPath, 'utf8');
  } catch (error) {
    if (error && error.code === 'ENOENT') return { rows: [], lineCount: 0 };
    throw error;
  }
  const lines = text.split(/\r?\n/).filter((line) => line.trim() !== '');
  // A line that does not parse cannot match a digest, and it still counts
  // towards lineCount, because truncation is measured on the log's length.
  const rows = lines.map(parseRow).filter((row) => row !== null);
  return { rows, lineCount: lines.length };
}

/**
 * @param {string} line - One state log line.
 * @returns {Record<string, unknown> | null} Parsed row, or null when the line is not a JSON object.
 */
function parseRow(line) {
  try {
    const row = JSON.parse(line);
    return row !== null && typeof row === 'object' ? row : null;
  } catch {
    return null;
  }
}

/**
 * The latest iteration record a run appended. A later write replaces an earlier
 * one for the same run, so the newest wins.
 *
 * @param {Array<Record<string, unknown>>} rows - Parsed state log rows.
 * @param {number} run - Run number to look for.
 * @returns {Record<string, unknown> | undefined} The row, or undefined when the run left none.
 */
function latestIterationRow(rows, run) {
  let latest;
  for (const row of rows) {
    if (row.type !== 'iteration') continue;
    if (rowRun(row) !== run) continue;
    latest = row;
  }
  return latest;
}

/**
 * @param {unknown} entry - Candidate index entry.
 * @returns {boolean} True when it carries the three fields a check needs.
 */
function isEntry(entry) {
  if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) return false;
  return Number.isInteger(entry.run)
    && typeof entry.recordDigest === 'string'
    && DIGEST_PATTERN.test(entry.recordDigest)
    && Number.isInteger(entry.lineCount)
    && entry.lineCount >= 0;
}

/**
 * Reads the index without repairing it. A file that exists but cannot be
 * trusted is reported, never merged with what a fresh record would write: a
 * check that half trusts a hand-edited index reports the damage it invented.
 *
 * @param {string} indexPath - Path to the index file.
 * @returns {{ present: boolean, entries?: Array<Record<string, unknown>>, reason?: string }} Parsed index.
 */
function readIndex(indexPath) {
  let text;
  try {
    text = readFileSync(indexPath, 'utf8');
  } catch (error) {
    if (error && error.code === 'ENOENT') return { present: false };
    return { present: true, reason: errorMessage(error) };
  }
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    return { present: true, reason: `it is not JSON: ${errorMessage(error)}` };
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { present: true, reason: 'it is not a JSON object' };
  }
  if (!Array.isArray(parsed.entries)) return { present: true, reason: 'it has no entries array' };
  if (parsed.entries.some((entry) => !isEntry(entry))) {
    return { present: true, reason: 'an entry is not { run, recordDigest, lineCount }' };
  }
  return { present: true, entries: parsed.entries };
}

/**
 * Replaces the index through a temporary file, so a check that runs while a
 * record writes reads either the old file or the new one, never a half one.
 *
 * @param {string} indexPath - Path to the index file.
 * @param {Array<Record<string, unknown>>} entries - Entries to keep.
 */
function writeIndex(indexPath, entries) {
  const tempPath = `${indexPath}.tmp`;
  writeFileSync(tempPath, `${JSON.stringify({ version: INDEX_VERSION, entries }, null, 2)}\n`, 'utf8');
  renameSync(tempPath, indexPath);
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Appends the digest of the run's latest iteration record to the index.
 *
 * @param {{ stateLogPath: string, run: number }} input - Record parameters.
 * @returns {{ status: string, reason?: string, run?: number, recordDigest?: string, lineCount?: number, entries?: number }} What was written or why nothing was.
 */
function record({ stateLogPath, run }) {
  const { rows, lineCount } = readStateLog(stateLogPath);
  const latest = latestIterationRow(rows, run);
  if (latest === undefined) {
    return { status: 'not_recorded', reason: `no iteration record for run ${run} in ${stateLogPath}` };
  }

  const entry = { run, recordDigest: digestRecord(latest), lineCount };
  const indexPath = resolveIndexPath(stateLogPath);
  const index = readIndex(indexPath);
  if (index.present && index.entries === undefined) {
    return { status: 'not_recorded', reason: `the index at ${indexPath} cannot be read: ${index.reason}` };
  }

  // One entry per run: a redispatch that records the same run twice replaces its
  // earlier digest, which the run's newer record would otherwise fail later.
  const prior = index.entries === undefined ? [] : index.entries;
  const entries = [...prior.filter((existing) => existing.run !== run), entry].slice(-MAX_ENTRIES);
  writeIndex(indexPath, entries);
  return {
    status: 'recorded',
    run,
    recordDigest: entry.recordDigest,
    lineCount,
    entries: entries.length,
  };
}

/**
 * Compares the index with the log's current records, one read of the log for
 * every entry. Only indexed runs are compared, so rows a later run appended are
 * not a divergence, and a log that never held an iteration record checks ok.
 *
 * @param {{ stateLogPath: string }} input - Check parameters.
 * @returns {{ status: string, run?: number, indexed?: number, index?: string, note?: string }} One result.
 */
function check({ stateLogPath }) {
  const indexPath = resolveIndexPath(stateLogPath);
  const index = readIndex(indexPath);
  if (!index.present) {
    return { status: 'index_missing', index: indexPath, note: 'no index beside the state log, so resume continues' };
  }
  if (index.entries === undefined) {
    return {
      status: 'index_unreadable',
      index: indexPath,
      note: `the index cannot be read and resume continues: ${index.reason}`,
    };
  }

  const { rows, lineCount } = readStateLog(stateLogPath);
  for (const entry of index.entries) {
    const latest = latestIterationRow(rows, entry.run);
    if (latest === undefined) return { status: 'truncated', run: entry.run };
    if (digestRecord(latest) === entry.recordDigest) continue;
    // A row that changed while the log lost lines is a truncation, not an edit:
    // the record it replaced is the one the removed tail carried.
    return { status: lineCount < entry.lineCount ? 'truncated' : 'edited', run: entry.run };
  }
  return { status: 'ok', indexed: index.entries.length };
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. CLI ENTRY
// ─────────────────────────────────────────────────────────────────────────────

/**
 * @param {unknown} payload - Result to print.
 */
function jsonOut(payload) {
  process.stdout.write(`${JSON.stringify(payload)}\n`);
}

/**
 * @param {string[]} argv - Arguments after the script path.
 */
function main(argv) {
  let subcommand;
  let args;
  try {
    subcommand = resolveSubcommand(argv);
    args = parseArgs(argv.slice(1));
    assertArgs(subcommand, args);
    if (args.run !== undefined && !RUN_PATTERN.test(args.run)) {
      throw new Error(`--run must be a non-negative integer, and got ${JSON.stringify(args.run)}`);
    }
  } catch (error) {
    process.stderr.write(`${USAGE}\n${errorMessage(error)}\n`);
    process.exit(EXIT_USAGE);
  }

  if (subcommand === 'check') {
    let result;
    try {
      result = check({ stateLogPath: args.stateLog });
    } catch (error) {
      process.stderr.write(`the state log could not be read: ${errorMessage(error)}\n`);
      process.exit(EXIT_UNREADABLE);
    }
    jsonOut(result);
    return;
  }

  const run = Number(args.run);
  try {
    const result = record({ stateLogPath: args.stateLog, run });
    if (result.status === 'recorded') {
      jsonOut(result);
      return;
    }
    process.stderr.write(`${result.reason}\n`);
  } catch (error) {
    process.stderr.write(`the state log index was not updated: ${errorMessage(error)}\n`);
  }
}

if (require.main === module) {
  main(process.argv.slice(2));
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. EXPORTS
// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
  parseArgs,
  resolveSubcommand,
  assertArgs,
  resolveIndexPath,
  canonicalJson,
  digestRecord,
  rowRun,
  readStateLog,
  latestIterationRow,
  isEntry,
  readIndex,
  writeIndex,
  record,
  check,
};
