#!/usr/bin/env node

// ───────────────────────────────────────────────────────────────────
// MODULE: Run Cost Budget CLI
// ───────────────────────────────────────────────────────────────────

// Input:  admit  --artifact-dir <dir> --max-cost-usd <usd> --iteration <n> [--generation <n>]
//         settle --artifact-dir <dir> --max-cost-usd <usd> --iteration <n> [--generation <n>]
// Output: one JSON object on stdout. `admit` names whether the iteration may
//         dispatch and, when it may not, `maxCostReached` or `costUnknown`.
//         `settle` names the cost it committed and the cost it could not read.
// Exit:   0=the subcommand ran, a denial included, 1=the ledger could not be
//         applied, 2=usage.
//
// `settle` counts every attempt's log, because a redispatch spends money too, and
// it settles a null or exactly 0 total as unknown: a provider that spent nothing
// and one that reported nothing cannot be told apart, so reading 0 as free spend
// would let the run cross its cap.

'use strict';

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const { readFileSync, readdirSync } = require('node:fs');
const path = require('node:path');

require('tsx/cjs');

const { openRunBudget } = require('../lib/deep-loop/run-cost-budget.ts');
const { sumProviderCostFromLog } = require('./fanout-salvage.cjs');

// ─────────────────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const EXIT_LEDGER = 1;
const EXIT_USAGE = 2;

const ITERATION_DIR = 'iterations';
const COST_SCALE = 6;
const COST_PRECISION = 10 ** COST_SCALE;

const INTEGER_PATTERN = /^\d+$/;
const USD_PATTERN = /^\d+(?:\.\d+)?$/;

const USAGE = [
  'Usage: cost-budget.cjs admit --artifact-dir <dir> --max-cost-usd <usd> --iteration <n> [--generation <n>]',
  '       cost-budget.cjs settle --artifact-dir <dir> --max-cost-usd <usd> --iteration <n> [--generation <n>]',
].join('\n');

const FLAG_KEYS = Object.freeze({
  '--artifact-dir': 'artifactDir',
  '--max-cost-usd': 'maxCostUsd',
  '--iteration': 'iteration',
  '--generation': 'generation',
});

const FLAGS_BY_KEY = Object.freeze(
  Object.fromEntries(Object.entries(FLAG_KEYS).map(([flag, key]) => [key, flag])),
);

const SUBCOMMANDS = Object.freeze(['admit', 'settle']);

const REQUIRED_KEYS = Object.freeze(['artifactDir', 'maxCostUsd', 'iteration']);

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
  if (subcommand === undefined) throw new Error('missing subcommand: admit or settle');
  if (!SUBCOMMANDS.includes(subcommand)) throw new Error(`unknown subcommand: ${subcommand}`);
  return subcommand;
}

/**
 * @param {Record<string, string>} args - Parsed arguments.
 */
function assertArgs(args) {
  for (const key of REQUIRED_KEYS) {
    if (args[key] === undefined) throw new Error(`missing required flag: ${FLAGS_BY_KEY[key]}`);
  }
}

/**
 * @param {string} value - The cap as written on the command line.
 * @returns {number} The cap in USD.
 */
function parseUsdAmount(value) {
  const amount = USD_PATTERN.test(value) ? Number(value) : Number.NaN;
  if (!Number.isFinite(amount)) {
    throw new Error(`--max-cost-usd must be a non-negative USD amount, and got ${JSON.stringify(value)}`);
  }
  return amount;
}

/**
 * @param {string} value - The value as written on the command line.
 * @param {string} flag - Flag name, so the message names the field.
 * @returns {number} The value as a number.
 */
function parsePositiveInteger(value, flag) {
  if (!INTEGER_PATTERN.test(value) || Number(value) <= 0) {
    throw new Error(`${flag} must be a positive integer, and got ${JSON.stringify(value)}`);
  }
  return Number(value);
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ─────────────────────────────────────────────────────────────────────────────

/**
 * @param {number} iteration - Iteration number.
 * @returns {RegExp} The names of its own logs: the live attempt and every rotated one.
 */
function iterationLogPattern(iteration) {
  return new RegExp(`^iteration-${String(iteration).padStart(3, '0')}(\\.\\d+)?\\.out$`);
}

/**
 * USD cost of one iteration across every attempt's log, so a retried dispatch is
 * counted too. One attempt that reports no cost makes the whole iteration
 * unknown, the same rule the fan-out reads apply, because that attempt's spend
 * cannot be told from zero. An unreadable or absent log directory reads as
 * unknown rather than as an error, so a failed iteration still settles.
 *
 * @param {string} artifactDir - The run's artifact directory.
 * @param {number} iteration - Iteration number.
 * @returns {number|null} USD total, or null when no attempt reports a cost.
 */
function readIterationCostUsd(artifactDir, iteration) {
  const logDir = path.join(artifactDir, ITERATION_DIR);
  let names;
  try {
    names = readdirSync(logDir);
  } catch {
    return null;
  }
  const pattern = iterationLogPattern(iteration);
  let total = 0;
  let counted = 0;
  for (const name of names.filter((entry) => pattern.test(entry)).sort()) {
    let text;
    try {
      text = readFileSync(path.join(logDir, name), 'utf8');
    } catch {
      return null;
    }
    if (text.trim() === '') continue;
    const cost = sumProviderCostFromLog(text);
    if (cost === null) return null;
    total += cost;
    counted += 1;
  }
  return counted > 0 ? Math.round(total * COST_PRECISION) / COST_PRECISION : null;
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
async function main(argv) {
  let subcommand;
  let args;
  let iteration;
  let maxCostUsd;
  try {
    subcommand = resolveSubcommand(argv);
    args = parseArgs(argv.slice(1));
    assertArgs(args);
    iteration = parsePositiveInteger(args.iteration, '--iteration');
    maxCostUsd = parseUsdAmount(args.maxCostUsd);
    // The ledger keeps one generation per artifact directory, so a restarted run
    // opens a fresh directory instead of reopening this root. The flag is accepted
    // for a caller that carries its own lineage generation, and the output names
    // the generation the ledger actually holds.
    if (args.generation !== undefined) parsePositiveInteger(args.generation, '--generation');
  } catch (error) {
    process.stderr.write(`${USAGE}\n${errorMessage(error)}\n`);
    process.exit(EXIT_USAGE);
  }

  const budget = await openRunBudget(args.artifactDir, maxCostUsd);

  if (subcommand === 'settle') {
    const reportedCostUsd = readIterationCostUsd(args.artifactDir, iteration);
    const settlement = await budget.settleIteration(
      iteration,
      reportedCostUsd === 0 ? null : reportedCostUsd,
    );
    jsonOut({
      command: 'settle',
      iteration,
      generation: budget.generation,
      maxCostUsd: budget.maxCostUsd,
      status: settlement.status,
      budgetReason: settlement.budgetReason,
      costUsd: settlement.costUsd,
      costUnknown: settlement.costUsd === null,
      remainingCostUsd: settlement.remainingCostUsd,
    });
    return;
  }

  const admission = await budget.admitIteration(iteration);
  jsonOut({
    command: 'admit',
    iteration,
    generation: budget.generation,
    maxCostUsd: budget.maxCostUsd,
    allowed: admission.allowed,
    reason: admission.reason,
    costUnknown: admission.costUnknown,
    budgetReason: admission.budgetReason,
    reservationId: admission.reservationId,
    remainingCostUsd: admission.remainingCostUsd,
  });
}

if (require.main === module) {
  main(process.argv.slice(2)).catch((error) => {
    process.stderr.write(`the run cost budget could not be applied: ${errorMessage(error)}\n`);
    process.exit(EXIT_LEDGER);
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. EXPORTS
// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
  parseArgs,
  resolveSubcommand,
  assertArgs,
  parseUsdAmount,
  parsePositiveInteger,
  readIterationCostUsd,
};
