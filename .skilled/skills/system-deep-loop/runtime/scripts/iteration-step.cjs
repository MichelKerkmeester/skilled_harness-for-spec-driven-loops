#!/usr/bin/env node

// ───────────────────────────────────────────────────────────────────
// MODULE: Iteration Step
// ───────────────────────────────────────────────────────────────────

'use strict';

// Thin command over the iteration library functions a workflow step can only
// name today: the executor recursion guard, the prompt-pack renderer and the
// executor audit writers. It keeps the command boundary here and copies no
// domain behavior out of those functions.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

const fs = require('node:fs');

require('./runtime-bootstrap.cjs').registerTsx();

const { parseExecutorConfig } = require('../lib/deep-loop/executor-config.ts');
const {
  RECURSION_GUARD_EXIT_CODE,
  USAGE_EXIT_CODE,
  appendExecutorAuditToLastRecord,
  formatRecursionGuardRefusal,
  validateExecutorDispatchAllowed,
  writeFirstRecordExecutor,
} = require('../lib/deep-loop/executor-audit.ts');
const { PromptPackError, renderPromptPack } = require('../lib/deep-loop/prompt-pack.ts');

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

const USAGE = 'Usage: iteration-step.cjs executor --config <file> | '
  + 'render-prompt --template <file> --variables <file> [--budget <file>] --output <file> | '
  + 'record-executor --state-log <file> --config <file> --session-id <id> [--iteration <n>]';

const FLAG_KEYS = Object.freeze({
  '--config': 'config',
  '--template': 'template',
  '--variables': 'variables',
  '--budget': 'budget',
  '--output': 'output',
  '--state-log': 'stateLog',
  '--session-id': 'sessionId',
  '--iteration': 'iteration',
});

const FLAGS_BY_KEY = Object.freeze(
  Object.fromEntries(Object.entries(FLAG_KEYS).map(([flag, key]) => [key, flag])),
);

const SUBCOMMAND_FLAGS = Object.freeze({
  executor: Object.freeze({
    required: Object.freeze(['config']),
    optional: Object.freeze([]),
  }),
  'render-prompt': Object.freeze({
    required: Object.freeze(['template', 'variables', 'output']),
    optional: Object.freeze(['budget']),
  }),
  'record-executor': Object.freeze({
    required: Object.freeze(['stateLog', 'config', 'sessionId']),
    optional: Object.freeze(['iteration']),
  }),
});

const BUDGET_KEY_RENAMES = Object.freeze({
  max_section_bytes: 'maxSectionBytes',
  max_prompt_bytes: 'maxPromptBytes',
  must_keep: 'mustKeep',
  cut_order: 'cutOrder',
});

// ───────────────────────────────────────────────────────────────────
// 3. HELPERS
// ───────────────────────────────────────────────────────────────────

class UsageError extends Error {}

/** Reads and parses one JSON file. */
function readJsonFile(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

/**
 * Resolves the loop config's `executor` block through the executor parser.
 * An absent or null key names the native executor.
 */
function loadExecutor(configPath) {
  const config = readJsonFile(configPath);
  const rawExecutor = config !== null && typeof config === 'object' && !Array.isArray(config)
    ? config.executor
    : undefined;
  const candidate = rawExecutor === undefined || rawExecutor === null
    ? { kind: 'native' }
    : rawExecutor;
  return parseExecutorConfig(candidate);
}

/** Names the subcommand being invoked, refusing an absent or unknown one. */
function resolveSubcommand(argv) {
  const subcommand = argv[0];
  if (subcommand === undefined) {
    throw new UsageError('missing subcommand');
  }
  if (!Object.prototype.hasOwnProperty.call(SUBCOMMAND_FLAGS, subcommand)) {
    throw new UsageError(`unknown subcommand: ${subcommand}`);
  }
  return subcommand;
}

/** Parses `--flag value` pairs and checks them against the subcommand's flags. */
function parseArgs(argv, subcommand) {
  const definition = SUBCOMMAND_FLAGS[subcommand];
  const allowed = new Set([...definition.required, ...definition.optional]);
  const args = {};

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (!Object.prototype.hasOwnProperty.call(FLAG_KEYS, token)) {
      throw new UsageError(token.startsWith('--') ? `unknown flag: ${token}` : `unexpected argument: ${token}`);
    }
    const key = FLAG_KEYS[token];
    if (!allowed.has(key)) {
      throw new UsageError(`flag not valid for ${subcommand}: ${token}`);
    }
    const value = argv[index + 1];
    if (value === undefined) {
      throw new UsageError(`missing value for flag: ${token}`);
    }
    if (Object.prototype.hasOwnProperty.call(args, key)) {
      throw new UsageError(`repeated flag: ${token}`);
    }
    args[key] = value;
    index += 1;
  }

  for (const key of definition.required) {
    if (args[key] === undefined) {
      throw new UsageError(`missing required flag: ${FLAGS_BY_KEY[key]}`);
    }
  }

  return args;
}

/** Renames the workflow budget's snake_case keys and requires a section heading. */
function normalizeBudget(raw) {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new UsageError('budget file must contain a JSON object');
  }

  const budget = { ...raw };
  for (const [snakeKey, camelKey] of Object.entries(BUDGET_KEY_RENAMES)) {
    if (Object.prototype.hasOwnProperty.call(budget, snakeKey)) {
      budget[camelKey] = budget[snakeKey];
      delete budget[snakeKey];
    }
  }

  if (typeof budget.section !== 'string' || budget.section.trim() === '') {
    throw new UsageError('budget file must name its section');
  }

  return budget;
}

// ───────────────────────────────────────────────────────────────────
// 4. SUBCOMMANDS
// ───────────────────────────────────────────────────────────────────

/** Prints the parsed executor when the guard allows it, or the refusal on stderr. */
function runExecutor(args) {
  const executor = loadExecutor(args.config);
  const verdict = validateExecutorDispatchAllowed(executor, { env: process.env });
  if (!verdict.allowed) {
    process.stderr.write(`${formatRecursionGuardRefusal(verdict, executor)}\n`);
    return RECURSION_GUARD_EXIT_CODE;
  }
  process.stdout.write(`${JSON.stringify(executor)}\n`);
  return 0;
}

/** Renders the prompt pack to the named output file, or stdout for `-`. */
function runRenderPrompt(args) {
  const variables = readJsonFile(args.variables);
  const options = args.budget === undefined
    ? undefined
    : { budget: normalizeBudget(readJsonFile(args.budget)) };
  const rendered = renderPromptPack(args.template, variables, options);

  if (args.output === '-') {
    process.stdout.write(rendered);
  } else {
    fs.writeFileSync(args.output, rendered, 'utf8');
  }
  return 0;
}

/** Writes the first record's executor, or appends the audit to the last record. */
function runRecordExecutor(args) {
  let iteration;
  if (args.iteration !== undefined) {
    iteration = Number(args.iteration);
    if (!Number.isSafeInteger(iteration) || iteration < 1) {
      throw new UsageError(`flag '--iteration' must be a positive integer, got '${args.iteration}'`);
    }
  }

  const executor = loadExecutor(args.config);
  if (iteration === undefined) {
    appendExecutorAuditToLastRecord(args.stateLog, executor, args.sessionId);
  } else {
    writeFirstRecordExecutor(args.stateLog, executor, iteration, args.sessionId);
  }
  return 0;
}

// ───────────────────────────────────────────────────────────────────
// 5. CLI ENTRY
// ───────────────────────────────────────────────────────────────────

function main(argv = process.argv.slice(2)) {
  try {
    const subcommand = resolveSubcommand(argv);
    const args = parseArgs(argv.slice(1), subcommand);
    if (subcommand === 'executor') {
      return runExecutor(args);
    }
    if (subcommand === 'render-prompt') {
      return runRenderPrompt(args);
    }
    return runRecordExecutor(args);
  } catch (error) {
    if (error instanceof UsageError) {
      process.stderr.write(`${USAGE}\n${error.message}\n`);
      return USAGE_EXIT_CODE;
    }
    if (error instanceof PromptPackError) {
      process.stderr.write(`${error.message}\n`);
      return 1;
    }
    throw error;
  }
}

if (require.main === module) {
  process.exit(main());
}

// ───────────────────────────────────────────────────────────────────
// 6. EXPORTS
// ───────────────────────────────────────────────────────────────────

module.exports = { main, normalizeBudget, parseArgs };
