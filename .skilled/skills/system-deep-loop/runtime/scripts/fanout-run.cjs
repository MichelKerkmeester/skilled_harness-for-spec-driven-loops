#!/usr/bin/env node

// ───────────────────────────────────────────────────────────────────
// MODULE: Fan-Out Lineage Pool Runner
// ───────────────────────────────────────────────────────────────────

'use strict';

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { createHash, randomBytes } = require('node:crypto');

const { resolveOpencodeBinary } = require('./opencode-version.cjs');
const {
  isSupportedVibeVersion,
  readVibeVersion,
  VIBE_VERSION,
  VIBE_VERSION_RANGE,
} = require('./vibe-version.cjs');
const { STOP_REASONS } = require('../lib/deep-loop/lifecycle-taxonomy.cjs');
const { SECRET_PATTERNS } = require('../lib/deep-loop/secret-redaction.cjs');

const {
  classifyExitCode,
  detectPendingQuestion,
  detectQuotaExhaustion,
  parseQuotaResetAt,
  assertKnownFlags,
  maybeThrowTestFault,
  validateNamespaceValue,
} = require('./lib/cli-guards.cjs');
const { buildQuotaPoolRegistry, resolveQuotaPoolsSource } = require('./lib/quota-pool-registry.cjs');
const {
  VIBE_MECHANISM_ENV,
  VIBE_SHELL_KEY,
  assertVibeKeychainSignIn,
  vibeExportErrorText,
  vibeFileSignInHome,
  vibeKeychainSignInPresent,
} = require('./lib/vibe-account-home.cjs');
const {
  createQuotaAccountState,
  exhaustedUntilMs,
  resolveQuotaStateFile,
} = require('./lib/quota-account-state.cjs');
const {
  applyContextBudget,
  applyConfigToml,
  buildOpencodePluginConfigDir,
  formatNotSupportedWarnings,
  mergeConfigContent,
} = require('./lib/context-budget.cjs');

const FANOUT_FLAGS = [
  'specFolder', 'loopType', 'researchTopic', 'reviewFocus', 'reviewTarget', 'reviewTargetType', 'fanoutConfigJson', 'baseArtifactDir',
  'researchTopicFile', 'reviewFocusFile', 'reviewTargetFile', 'fanoutConfigJsonFile', 'reviewScopeFile',
  'convergenceThreshold', 'lineageTimeoutHours', 'stopPolicy', 'convergenceMode', 'depthMode', 'containmentMode',
  'sandboxWidening',
  'preDispatchWaitMs', 'stallWatchdogMs', 'maxCostUnitsPerLineage',
  'maxAggregateCostUnits', 'maxTokensPerLineage', 'maxTokenBudget', 'maxTokenBudgetPerLineage',
  'costUnitsPerIteration', 'estimatedTokensPerIteration', 'onlyLineage', 'preview', 'status',
  'stop', 'preempt', 'maxIterations',
];

const {
  runCappedPool,
  appendStatusLedger,
  detectLiveLineages,
  isLineageAlive,
  markOrphanedLineages,
  readLedgerRecords,
  readRetryCountsFromLedger,
  createWavePlannerInterface,
  writeOrchestrationSummary,
  buildPoolSummary,
  CONTAINMENT_ADVISORY_STATUS,
} = require('./fanout-pool.cjs');

const {
  runSalvageSweep,
  extractTextFromOpencodeJson,
  readLineagePassSummary,
} = require('./fanout-salvage.cjs');

const { appendRunIndexRow } = require('./run-index.cjs');

const {
  appendObservabilityEvent,
} = require('../lib/deep-loop/observability-events.cjs');

// ─────────────────────────────────────────────────────────────────────────────
// 2. TSX BOOTSTRAP
// ─────────────────────────────────────────────────────────────────────────────

const TSX_LOADER = require.resolve('./tsx-loader.mjs');
const isTsxLoaded = process.env.DEEP_LOOP_TSX_LOADED === '1';
// A hangup is how a closed terminal or a dropped SSH session ends the run, so it is
// forwarded beside the two signals an operator sends by hand.
const FORWARDED_SIGNALS = ['SIGINT', 'SIGTERM', 'SIGHUP'];
// The bootstrap parent as the child first saw it. Read at load, before main() spends
// seconds on imports, so a parent that dies during them is still noticed.
const BOOTSTRAP_PARENT_PID = isTsxLoaded ? process.ppid : null;

/**
 * Forward every operator signal to the child until the child closes.
 *
 * The handlers stay installed for the child's whole life: a once handler would leave the
 * second signal at its default and kill the bootstrap while the child is still stopping its
 * lineages, so the run would end with the bootstrap's death in place of the child's exit code.
 * They are removed on close so no handler outlives the child.
 *
 * @param {import('node:child_process').ChildProcess} child - The TSX child to signal.
 * @returns {void}
 */
function forwardSignalsToChild(child) {
  const handlers = FORWARDED_SIGNALS.map((signal) => [signal, () => child.kill(signal)]);
  for (const [signal, handler] of handlers) process.on(signal, handler);
  child.once('close', () => {
    for (const [signal, handler] of handlers) process.off(signal, handler);
  });
}

function runTsxBootstrap() {
  const child = spawn(
    process.execPath,
    ['--import', TSX_LOADER, __filename, ...process.argv.slice(2)],
    {
      cwd: process.cwd(),
      env: require('./runtime-bootstrap.cjs').tsxChildEnv({ DEEP_LOOP_TSX_LOADED: '1' }),
      stdio: [process.stdin.isTTY ? 'ignore' : 'pipe', 'pipe', 'pipe'],
    },
  );

  if (!process.stdin.isTTY && child.stdin) {
    child.stdin.on('error', () => {});
    process.stdin.pipe(child.stdin);
  }

  child.stdout?.pipe(process.stdout);
  child.stderr?.pipe(process.stderr);

  forwardSignalsToChild(child);

  child.on('close', (status, signal) => {
    if (status !== null) {
      process.exit(status);
    }
    process.exit(FORWARDED_SIGNALS.includes(signal) ? signalExitCode(signal) : 1);
  });
}

if (require.main === module && !isTsxLoaded) {
  runTsxBootstrap();
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

// Per-run opencode config folders live until this process exits, since the child that
// reads one is spawned and awaited here. One exit listener serves every folder, so a
// fan-out building a folder per lineage and iteration never stacks listeners.
const opencodeConfigDirsToRemove = new Set();
function removeOpencodeConfigDirOnExit(dir) {
  if (opencodeConfigDirsToRemove.size === 0) {
    process.once('exit', () => {
      for (const pending of opencodeConfigDirsToRemove) {
        try {
          fs.rmSync(pending, { recursive: true, force: true });
        } catch (_error) {
          // A folder the OS already cleared, or one still busy, is left behind harmlessly.
        }
      }
      opencodeConfigDirsToRemove.clear();
    });
  }
  opencodeConfigDirsToRemove.add(dir);
}

function parseArgs(argv = process.argv.slice(2)) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith('--')) {
      throw inputError(`Unexpected positional argument: ${token}`);
    }
    const key = token.slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) {
      args[key] = true;
    } else {
      args[key] = next;
      i += 1;
    }
  }
  assertKnownFlags(args, FANOUT_FLAGS, inputError);
  return args;
}

// Each file flag carries the same text as its inline flag. A workflow writes that
// text with its file tool and passes the path, because inside a shell argument a backtick,
// $() or quote in the text is expanded or ends the argument before this script reads it.
const TEXT_FILE_FLAGS = Object.freeze({
  researchTopicFile: 'researchTopic',
  reviewFocusFile: 'reviewFocus',
  reviewTargetFile: 'reviewTarget',
  fanoutConfigJsonFile: 'fanoutConfigJson',
});

/**
 * Replace each file flag with the text its file holds.
 *
 * The text lands under the inline flag's key, so both paths share one normalization.
 *
 * @param {Record<string, unknown>} args - The parsed argv.
 * @returns {Record<string, unknown>} The argv with every file flag read into its text flag.
 */
function readTextFileFlags(args) {
  const resolved = { ...args };
  for (const [fileKey, textKey] of Object.entries(TEXT_FILE_FLAGS)) {
    if (resolved[fileKey] === undefined) continue;
    if (typeof resolved[fileKey] !== 'string') {
      throw inputError(`${fileKey} must be a file path`);
    }
    if (resolved[textKey] !== undefined) {
      throw inputError(`pass ${textKey} inline or from a file, not both`);
    }
    try {
      resolved[textKey] = fs.readFileSync(resolved[fileKey], 'utf8');
    } catch (error) {
      throw inputError(`cannot read ${fileKey} ${resolved[fileKey]}: ${error instanceof Error ? error.message : String(error)}`);
    }
    delete resolved[fileKey];
  }
  return resolved;
}

function inputError(message) {
  const err = new Error(message);
  err.code = 'INPUT_VALIDATION';
  return err;
}

// An executor binary that is not on PATH. It stays an input-validation error, so this
// runner's own exit mapping is unchanged, and the class lets the single-iteration dispatcher
// report it as a usage error without reclassifying every other input-validation throw.
class ExecutorUnavailableError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ExecutorUnavailableError';
    this.code = 'INPUT_VALIDATION';
  }
}

// A lineage of a kind without a default model that names none. The operator fixes it in the
// setup, so the dispatcher reports it as a usage error too.
class ModelRequiredError extends Error {
  constructor(kind) {
    super(`${kind} needs a model: it has no default, so name one with --model=<id> or the config's model field`);
    this.name = 'ModelRequiredError';
    this.code = 'INPUT_VALIDATION';
  }
}

function agentPersonaBlock(agentName, repoRoot) {
  const personaPath = path.join(repoRoot, '.skilled', 'agents', `${agentName}.md`);
  let persona;
  try {
    persona = fs.readFileSync(personaPath, 'utf8');
  } catch (err) {
    if (err && err.code === 'ENOENT') {
      throw inputError(`Agent persona file not found: ${personaPath}`);
    }
    throw err;
  }

  return [
    `=== BEGIN AGENT PERSONA (resolved runtime path: .skilled/agents/${agentName}.md) ===`,
    persona.trimEnd(),
    `=== END AGENT PERSONA (resolved persona: ${agentName}) ===`,
    `You are dispatched AS the @${agentName} agent defined above. Obey its role, tool-scope, verification gates, and output contract.`,
  ].join('\n');
}

/**
 * Prepend an agent's persona block to a lineage prompt.
 *
 * @param {string} agentName - The agent whose definition is embedded.
 * @param {string} prompt - The lineage prompt.
 * @param {string} repoRoot - The repository root the agent file is read from.
 * @returns {string} The persona block, a blank line, then the prompt.
 */
function withAgentPersona(agentName, prompt, repoRoot) {
  return `${agentPersonaBlock(agentName, repoRoot)}\n\n${prompt}`;
}

function ensureString(args, key) {
  if (!args[key] || typeof args[key] !== 'string') {
    throw inputError(`${key} is required`);
  }
  return args[key];
}

function parseOptionalNumber(args, key) {
  const raw = args[key];
  if (raw === undefined || raw === false || raw === null || raw === '') {
    return null;
  }
  if (raw === true || typeof raw !== 'string') {
    throw inputError(`${key} must be a number`);
  }
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) {
    throw inputError(`${key} must be a non-negative number`);
  }
  return value;
}

const REVIEW_FOCUS_MAX_LENGTH = 1000;
// C0 and C1 controls, DEL, and the Unicode line and paragraph separators. Each would
// split a one-line setup binding into a second line.
const REVIEW_FOCUS_CONTROL_PATTERN = /[\u0000-\u001F\u007F-\u009F\u2028\u2029]/g;

/**
 * Normalize the operator's optional review focus into one bounded line.
 *
 * The focus travels as a single `review_focus:` setup binding in every lineage prompt, so a
 * control character would end that binding early and let the rest read as new instructions.
 *
 * @param {unknown} raw - The `--review-focus` value as parsed from argv.
 * @returns {string|null} The single-line focus text, or null when no focus was given.
 */
function normalizeReviewFocus(raw) {
  if (raw === undefined || raw === null || raw === false || raw === '') {
    return null;
  }
  if (typeof raw !== 'string') {
    throw inputError('reviewFocus must be a text value');
  }
  const focus = raw.replace(REVIEW_FOCUS_CONTROL_PATTERN, ' ').replace(/\s+/g, ' ').trim();
  if (focus === '') {
    return null;
  }
  if (focus.length > REVIEW_FOCUS_MAX_LENGTH) {
    throw inputError(`reviewFocus must be at most ${REVIEW_FOCUS_MAX_LENGTH} characters, got ${focus.length}`);
  }
  return focus;
}

// Each lineage copies this list into its config, where the terminal scope gate reads it.
const REVIEW_SCOPE_LINEAGE_FILE = 'review-scope-files.txt';
const REVIEW_SCOPE_CONTROL_PATTERN = /[\u0000-\u001F\u007F-\u009F\u2028\u2029]/;

/**
 * Read the review scope a fan-out root discovered, one repo-relative path per line.
 *
 * A fan-out root skips its own scope discovery, so the list arrives from the workflow as a
 * file. Every entry must name an existing file inside the repository, once, because the
 * terminal scope gate trusts this list to decide which findings were in scope. All bad lines
 * are reported together so one fix pass can repair the file.
 *
 * @param {unknown} raw - The `--review-scope-file` value as parsed from argv.
 * @param {string} repoRoot - The repository root every entry is relative to.
 * @returns {string[]|null} The normalized paths in declared order, or null when none were given.
 */
function readReviewScopeFile(raw, repoRoot) {
  if (raw === undefined) return null;
  if (typeof raw !== 'string' || raw.trim() === '') {
    throw inputError('reviewScopeFile must be a file path');
  }
  let text;
  try {
    text = fs.readFileSync(raw, 'utf8');
  } catch (error) {
    throw inputError(`cannot read reviewScopeFile ${raw}: ${error instanceof Error ? error.message : String(error)}`);
  }
  const physicalRoot = physicalPathForValidation(path.resolve(repoRoot));
  const files = [];
  const firstLineByPath = new Map();
  const errors = [];
  text.split(/\r?\n/).forEach((rawLine, index) => {
    const lineNumber = index + 1;
    const entry = rawLine.trim();
    if (entry === '' || entry.startsWith('#')) return;
    const fail = (reason) => errors.push(`line ${lineNumber}: ${reason} (${JSON.stringify(entry)})`);
    if (REVIEW_SCOPE_CONTROL_PATTERN.test(entry)) return fail('control character');
    if (path.isAbsolute(entry) || /^[A-Za-z]:[\\/]/.test(entry) || entry.startsWith('~')) return fail('absolute path');
    if (entry.split(/[\\/]+/).includes('..')) return fail('path leaves the repository');
    const normalized = path.posix.normalize(entry.replace(/\\/g, '/')).replace(/\/+$/, '');
    if (normalized === '' || normalized === '.') return fail('names the repository root');
    const physical = physicalPathForValidation(path.resolve(repoRoot, normalized));
    if (!isPathInside(physical, physicalRoot)) return fail('path leaves the repository');
    if (firstLineByPath.has(normalized)) return fail(`duplicate of line ${firstLineByPath.get(normalized)}`);
    firstLineByPath.set(normalized, lineNumber);
    let stat;
    try {
      stat = fs.statSync(physical);
    } catch {
      return fail('file not found');
    }
    if (!stat.isFile()) return fail('not a file');
    files.push(normalized);
  });
  if (errors.length > 0) {
    throw inputError(`reviewScopeFile ${raw} has invalid entries: ${errors.join('; ')}`);
  }
  return files.length > 0 ? files : null;
}

// A list given as an array, or as an object of arrays, counts once it names any path.
function hasRecordedScope(reviewScopeFiles) {
  if (Array.isArray(reviewScopeFiles)) return reviewScopeFiles.length > 0;
  if (isRecord(reviewScopeFiles)) {
    return Object.values(reviewScopeFiles).some((value) => Array.isArray(value) && value.length > 0);
  }
  return false;
}

const REVIEW_TARGET_TYPES = Object.freeze(['spec-folder', 'skill', 'agent', 'track', 'files']);

/**
 * Resolve the review target every lineage is bound to.
 *
 * A review can audit something other than its own packet. Without an explicit target each
 * lineage is told to review the spec folder, whatever the operator asked for.
 *
 * @param {unknown} rawTarget - The `--review-target` value as parsed from argv.
 * @param {unknown} rawType - The `--review-target-type` value as parsed from argv.
 * @param {string} specFolder - The packet that owns the run, and the default target.
 * @returns {{target:string,type:string}} The single-line target and its type.
 */
function resolveReviewTarget(rawTarget, rawType, specFolder) {
  if (rawTarget !== undefined && rawTarget !== null && rawTarget !== false && typeof rawTarget !== 'string') {
    throw inputError('reviewTarget must be a text value');
  }
  const target = typeof rawTarget === 'string'
    ? rawTarget.replace(REVIEW_FOCUS_CONTROL_PATTERN, ' ').replace(/\s+/g, ' ').trim()
    : '';
  if (target.length > REVIEW_FOCUS_MAX_LENGTH) {
    throw inputError(`reviewTarget must be at most ${REVIEW_FOCUS_MAX_LENGTH} characters, got ${target.length}`);
  }
  const type = typeof rawType === 'string' ? rawType.trim() : '';
  if (type && !REVIEW_TARGET_TYPES.includes(type)) {
    throw inputError(`reviewTargetType must be one of ${REVIEW_TARGET_TYPES.join(', ')}, got ${type}`);
  }
  if (!target || target === specFolder) {
    return { target: specFolder, type: type || 'spec-folder' };
  }
  return { target, type: type || 'files' };
}

function readRawConfigNumber(rawConfig, names, fieldName) {
  if (!isRecord(rawConfig)) return null;
  for (const name of names) {
    if (!Object.prototype.hasOwnProperty.call(rawConfig, name)) continue;
    const raw = rawConfig[name];
    if (raw === undefined || raw === null || raw === '') return null;
    if (raw === true || raw === false) {
      throw inputError(`${fieldName} must be a non-negative number`);
    }
    const value = Number(raw);
    if (!Number.isFinite(value) || value < 0) {
      throw inputError(`${fieldName} must be a non-negative number`);
    }
    return Math.floor(value);
  }
  return null;
}

function readPositiveRawConfigNumber(rawConfig, names, fieldName, fallback) {
  const value = readRawConfigNumber(rawConfig, names, fieldName);
  if (value === null) return fallback;
  if (value <= 0) {
    throw inputError(`${fieldName} must be greater than 0`);
  }
  return value;
}

function rawConfigWithCliBudgetOverrides(rawConfig, args) {
  const merged = { ...(isRecord(rawConfig) ? rawConfig : {}) };
  const mappings = [
    ['stallWatchdogMs', 'stallWatchdogMs'],
    ['maxCostUnitsPerLineage', 'maxCostUnitsPerLineage'],
    ['maxAggregateCostUnits', 'maxAggregateCostUnits'],
    ['maxTokensPerLineage', 'maxTokensPerLineage'],
    ['maxTokenBudget', 'maxTokenBudget'],
    ['maxTokenBudgetPerLineage', 'maxTokenBudgetPerLineage'],
    ['costUnitsPerIteration', 'costUnitsPerIteration'],
    ['estimatedTokensPerIteration', 'estimatedTokensPerIteration'],
  ];
  for (const [targetKey, argKey] of mappings) {
    if (Object.prototype.hasOwnProperty.call(args, argKey)) {
      merged[targetKey] = args[argKey];
    }
  }
  return merged;
}

// The command surface documents --convergence-mode, but a fan-out lineage had no
// way to carry it: the runner never read the flag, so every lineage silently took
// the default while the caller believed convergence was disabled. Only the stop
// policy reached the leaf, which happens to produce the same no-early-stop
// behaviour and hid the gap.
function normalizeConvergenceMode(raw) {
  if (raw === undefined || raw === false || raw === null || raw === '') {
    return null;
  }
  const allowed = ['default', 'off', 'sliding-window', 'divergent'];
  if (raw === true || typeof raw !== 'string' || !allowed.includes(raw)) {
    throw inputError(`convergenceMode must be one of: ${allowed.join(', ')}`);
  }
  return raw;
}

/**
 * Validate the depthMode option.
 *
 * @param {*} raw - The raw depthMode value.
 * @returns {string|null} `expansive`, or null for an unset or `default` value.
 * @throws {Error} An input error for any other value.
 */
function normalizeDepthMode(raw) {
  if (raw === undefined || raw === false || raw === null || raw === '' || raw === 'default') return null;
  if (raw !== 'expansive') throw inputError('depthMode must be one of: default, expansive');
  return raw;
}

/**
 * Open depth-1 nodes are dealt round-robin in node-id order, so the same seed
 * always gives each lineage the same share and the merge guard can check it.
 *
 * @param {string} baseArtifactDir - The run's artifact directory holding the node store.
 * @param {string[]} labels - The lineage labels, in deal order.
 * @returns {Object<string, Object[]>} The nodes dealt to each label.
 */
function partitionFrontierNodes(baseArtifactDir, labels) {
  const { readNodeStore } = require('./frontier-admit.cjs');
  const nodes = [...readNodeStore(path.join(baseArtifactDir, 'frontier-nodes.jsonl')).values()]
    .filter((node) => node.depth === 1 && (node.status === 'open' || node.status === 'active'))
    .sort((left, right) => (left.nodeId < right.nodeId ? -1 : left.nodeId > right.nodeId ? 1 : 0));
  const partition = Object.fromEntries(labels.map((label) => [label, []]));
  nodes.forEach((node, index) => { partition[labels[index % labels.length]].push(node); });
  return partition;
}

/**
 * The spawn step needs the same deal the budget step already made, so it reuses that
 * partition and reads the node store again only when no budget step ran, as for a
 * loop type the budget step does not size.
 *
 * @param {Object} params - Partition inputs.
 * @param {string|null} params.depthMode - The run's depth mode.
 * @param {Object<string, Object[]>|null} params.budgetPartition - The budget step's partition, if it ran.
 * @param {string} params.baseArtifactDir - The run's artifact directory holding the node store.
 * @param {string[]} params.labels - The lineage labels.
 * @returns {Object<string, Object[]>|null} The partition, or null outside expansive depth.
 */
function resolveFrontierPartition({ depthMode, budgetPartition, baseArtifactDir, labels }) {
  if (depthMode !== 'expansive') return null;
  return budgetPartition || partitionFrontierNodes(baseArtifactDir, labels);
}

// The root config cannot tell an operator's explicit iteration count from the workflow
// default, so an explicit count arrives as --max-iterations. It binds every lineage the
// matrix gave no iterations, in either depth mode, ahead of any seed-share derivation.
// A matrix iterations value is still kept as given.
function parseMaxIterationsFlag(args) {
  const raw = args.maxIterations;
  if (raw === undefined) return null;
  const value = typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : NaN;
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw inputError('maxIterations must be a positive integer');
  }
  return value;
}

/** Gives every lineage without its own positive iteration budget the `--max-iterations` value, and returns the lineages unchanged when that flag is unset. */
function flagLineageBudgets(lineages, maxIterations) {
  if (maxIterations === null) return lineages;
  return lineages.map((lineage) => (
    Number.isInteger(lineage.iterations) && lineage.iterations > 0
      ? lineage
      : { ...lineage, iterations: maxIterations }
  ));
}

function flagLineageBudgetNotes(expanded, budgeted) {
  return budgeted.flatMap((lineage, index) => (lineage === expanded[index]
    ? []
    : [`[fanout-run] lineage ${lineage.label} budget ${lineage.iterations} iterations, from --max-iterations`]));
}

/**
 * Under expansive depth a lineage the matrix gave no iterations is sized from its own
 * share of the seed, the way a single-executor run is sized after its seed step. The
 * floor is the budget that lineage would otherwise have run, the workflow default for
 * its loop, and a lineage dealt no seed node runs at that floor. Every such lineage gets
 * an explicit iteration count, so a max-iterations stop policy never finds it uncapped.
 * A review lineage reviews the canonical four dimensions. A matrix iterations value is
 * explicit and always kept.
 *
 * @param {Object[]} lineages - The expanded lineages.
 * @param {Object} params - Budget inputs.
 * @param {string} params.loopType - The fan-out loop type.
 * @param {Object<string, Object[]>|null} params.partition - The seed nodes dealt per lineage label.
 * @returns {Object[]} The lineages, each with a positive iteration count.
 */
function expansiveLineageBudgets(lineages, { loopType, partition }) {
  const { expansiveBudget, LOOP_DEFAULT_MAX_ITERATIONS } = require('./frontier-admit.cjs');
  return lineages.map((lineage) => {
    if (Number.isInteger(lineage.iterations) && lineage.iterations > 0) return lineage;
    const share = partition && Array.isArray(partition[lineage.label]) ? partition[lineage.label].length : 0;
    const iterations = expansiveBudget({
      target: loopType,
      seeded: share,
      loopDefault: LOOP_DEFAULT_MAX_ITERATIONS[loopType],
    });
    return { ...lineage, iterations };
  });
}

/**
 * The stderr lines that explain each derived lineage budget. A lineage dealt no seed
 * node is named as such, and one warning says when there are more lineages than open
 * seed nodes, since the extra lineages have no frontier to work.
 *
 * @param {Object[]} expanded - The lineages before budgeting.
 * @param {Object[]} budgeted - The same lineages after expansiveLineageBudgets.
 * @param {Object<string, Object[]>|null} partition - The seed nodes dealt per lineage label.
 * @returns {string[]} The note lines, prefixed `[fanout-run]`.
 */
function expansiveLineageBudgetNotes(expanded, budgeted, partition) {
  const shareOf = (label) => (partition && Array.isArray(partition[label]) ? partition[label].length : 0);
  const seedCount = expanded.reduce((total, lineage) => total + shareOf(lineage.label), 0);
  const notes = [];
  if (expanded.length > seedCount) {
    const idle = expanded.length - seedCount;
    notes.push(`[fanout-run] ${expanded.length} lineages share ${seedCount} open seed node${seedCount === 1 ? '' : 's'}, `
      + `so ${idle} lineage${idle === 1 ? '' : 's'} get${idle === 1 ? 's' : ''} no seed share`);
  }
  budgeted.forEach((lineage, index) => {
    if (lineage === expanded[index]) return;
    notes.push(shareOf(lineage.label) === 0
      ? `[fanout-run] lineage ${lineage.label} got no seed share and runs at its loop default of ${lineage.iterations} iterations`
      : `[fanout-run] lineage ${lineage.label} budget ${lineage.iterations} iterations, derived from its seed share`);
  });
  return notes;
}

/**
 * A fan-out root config's maxIterations is the largest lineage cap. The workflow writes
 * the root config from the single-run template before the lineages are sized, so for a
 * defaulted budget it holds the loop default, which no lineage may run. It is rewritten
 * from the whole matrix, so a rerun of one lineage writes the same value. A root config
 * that is absent or unreadable is left alone: the runner never creates one.
 *
 * @param {Object} params - Write inputs.
 * @param {string} params.loopType - The fan-out loop type.
 * @param {string} params.baseArtifactDir - The run's artifact directory holding the root config.
 * @param {Object[]} params.lineages - Every lineage of the matrix, each with its iteration cap.
 * @returns {string|null} The budget table line, or null when no root config was there to write.
 */
function writeRootConfigBudget({ loopType, baseArtifactDir, lineages }) {
  const configPath = path.join(baseArtifactDir, LINEAGE_CONFIG_BY_LOOP_TYPE[loopType]);
  const config = readJsonRecord(configPath);
  if (!config) return null;
  const largest = Math.max(...lineages.map((lineage) => lineage.iterations));
  if (config.maxIterations !== largest) atomicWriteJson(configPath, { ...config, maxIterations: largest });
  return `[fanout-run] budget table: ${lineages.map((lineage) => `${lineage.label} ${lineage.iterations}`).join(', ')} iterations; `
    + `root maxIterations ${largest}, the largest lineage cap`;
}

/**
 * A lineage starts from its own store and inbox. They are written only when the
 * lineage has no store yet, so a resumed lineage keeps the nodes it already closed.
 * Review carries no inbox: its nodes reach the leaf through the FRONTIER block, so
 * a seeded inbox would only hand the finding pipeline a file nothing reads.
 * The store is the seeded marker, so it is written last: a failed inbox write leaves
 * no store, and the next spawn attempt seeds both. A retry after the inbox landed but
 * the store did not appends the rows again, which the research reducer folds by text.
 *
 * @param {string} lineageDir - The lineage's artifact directory.
 * @param {Object[]} nodes - The frontier nodes dealt to this lineage.
 * @param {Object} [options={}] - `{ inbox }`; `inbox: false` skips the inbox rows.
 * @returns {boolean} True when the store was written, false when it existed or no node was dealt.
 */
function writeLineageFrontierStore(lineageDir, nodes, options = {}) {
  const storePath = path.join(lineageDir, 'frontier-nodes.jsonl');
  if (fs.existsSync(storePath) || nodes.length === 0) return false;
  fs.mkdirSync(lineageDir, { recursive: true });
  if (options.inbox !== false) {
    const inboxRows = nodes.map((node) => JSON.stringify({ id: node.nodeId, text: node.question, source: 'frontier', origin: 'frontier', injectedAtIteration: 0 }));
    fs.appendFileSync(path.join(lineageDir, 'inbox.jsonl'), `${inboxRows.join('\n')}\n`, 'utf8');
  }
  fs.writeFileSync(storePath, nodes.map((node) => `${JSON.stringify(node)}\n`).join(''), 'utf8');
  return true;
}

function normalizeStopPolicy(raw) {
  if (raw === undefined || raw === false || raw === null || raw === '') {
    return 'convergence';
  }
  if (raw === true || typeof raw !== 'string') {
    throw inputError('stopPolicy must be convergence or max-iterations');
  }
  if (raw !== 'convergence' && raw !== 'max-iterations') {
    throw inputError('stopPolicy must be convergence or max-iterations');
  }
  return raw;
}

// Returns null when the flag is absent, so the fan-out config value can supply the mode
// instead. Preserve is the default because the guard cannot prove which writer made an
// out-of-scope change on a shared checkout, and a restore acts on that guess by overwriting
// the bytes on disk; restore stays reachable only by asking for it, here or in the config.
function normalizeContainmentMode(raw) {
  if (raw === undefined || raw === false || raw === null || raw === '') {
    return null;
  }
  if (raw === true || typeof raw !== 'string') {
    throw inputError('containmentMode must be preserve or restore');
  }
  if (raw !== 'preserve' && raw !== 'restore') {
    throw inputError('containmentMode must be preserve or restore');
  }
  return raw;
}

// A run refuses a sandbox wider than its lineage asked for only when the operator says so, so
// the default lets every run behave as it does today. An empty or unknown value is a usage
// error, because either reading of it would silently keep the run permissive.
function normalizeSandboxWideningPolicy(raw) {
  if (raw === undefined) {
    return 'allow';
  }
  if (typeof raw !== 'string' || (raw !== 'allow' && raw !== 'refuse')) {
    throw inputError('sandboxWidening must be allow or refuse');
  }
  return raw;
}

function jsonOut(payload) {
  process.stdout.write(`${JSON.stringify(payload)}\n`);
}

function signalExitCode(signal) {
  if (signal === 'SIGINT') return 130;
  if (signal === 'SIGHUP') return 129;
  return 143;
}

const PARENT_DEATH_POLL_MS = 1000;

/**
 * Call onParentDeath once the bootstrap parent is gone.
 *
 * A SIGKILL of the bootstrap is never forwarded, and the lineage groups are detached, so
 * without this the runner and every lineage outlive it. The child's ppid changes when its
 * parent dies, which holds for every launch. Its stdin closing does not: the bootstrap
 * hands the child an ignored stdin when its own stdin is a terminal.
 */
function watchBootstrapParent(onParentDeath, parentPid = BOOTSTRAP_PARENT_PID) {
  if (!parentPid) return;
  const timer = setInterval(() => {
    if (process.ppid === parentPid) return;
    clearInterval(timer);
    onParentDeath();
  }, PARENT_DEATH_POLL_MS);
  timer.unref();
}

let fanoutSignalHandlersInstalled = false;

function installFanoutSignalHandlers(onStop) {
  if (fanoutSignalHandlersInstalled) return;
  fanoutSignalHandlersInstalled = true;

  const stopAndExit = (signal) => {
    try {
      onStop(signal);
    } finally {
      process.exit(signalExitCode(signal));
    }
  };
  // Kept installed until exit: a once handler leaves the signal at its default, so a second
  // one sent while the stop waits on its lineages would kill the runner before it records them.
  for (const signal of FORWARDED_SIGNALS) {
    process.on(signal, () => stopAndExit(signal));
  }
  // A dead parent is the hangup the terminal would have sent, so it is recorded as one.
  watchBootstrapParent(() => stopAndExit('SIGHUP'));
}

/**
 * Fold one lineage lifecycle event into the per-lineage snapshot map, in place.
 *
 * @param {Map<string, Object>} snapshots - The latest snapshot per lineage label.
 * @param {Object} event - A status ledger event; one without a string label is ignored.
 * @returns {void}
 */
function updateLineageSnapshot(snapshots, event) {
  if (!event || typeof event.label !== 'string') return;
  const existing = snapshots.get(event.label) || { label: event.label };

  if (event.event === 'started') {
    snapshots.set(event.label, { ...existing, status: 'running', started_at_iso: event.at });
    return;
  }
  if (event.event === 'completed') {
    snapshots.set(event.label, {
      ...existing,
      status: 'fulfilled',
      completed_at_iso: event.at,
      duration_ms: event.duration_ms,
    });
    return;
  }
  if (event.event === 'failed') {
    snapshots.set(event.label, {
      ...existing,
      status: event.terminal === false ? 'retrying' : 'rejected',
      completed_at_iso: event.at,
      duration_ms: event.duration_ms,
      error: event.error,
    });
    return;
  }
  if (event.event === 'retry_scheduled' || event.event === 'orphan_requeued') {
    snapshots.set(event.label, { ...existing, status: 'requeued', updated_at_iso: event.at });
    return;
  }
  if (event.event === 'preempted') {
    // A preempted attempt returned to the queue with its work kept rather than ending,
    // so the snapshot reads as queued until the pool dispatches it again.
    snapshots.set(event.label, { ...existing, status: 'queued', updated_at_iso: event.at });
    return;
  }
  if (event.event === 'preempt_requested' || event.event === 'preempt_expired' || event.event === 'resumed_after_preempt') {
    // None of these ends an attempt: a request and its expiry both leave the lineage in
    // its slot, and a resume puts it back in one.
    snapshots.set(event.label, { ...existing, status: 'running', updated_at_iso: event.at });
    return;
  }
  if (event.event === 'progress') {
    snapshots.set(event.label, {
      ...existing,
      status: 'running',
      updated_at_iso: event.at,
      duration_ms: event.duration_ms,
    });
  }
}

function buildLineageSnapshots(lineages, snapshots) {
  return lineages.map((lineage) => snapshots.get(lineage.label) || { label: lineage.label, status: 'pending' });
}

function summarizeSnapshots(lineages, snapshots) {
  const results = buildLineageSnapshots(lineages, snapshots);
  const succeeded = results.filter((result) => result.status === 'fulfilled').length;
  const failed = results.filter((result) => result.status === 'rejected').length;
  return {
    results,
    summary: {
      total: lineages.length,
      succeeded,
      failed,
      all_failed: lineages.length > 0 && failed === lineages.length,
    },
  };
}

/**
 * Why a run ended, in the one word the run index stores beside the summary it writes.
 * A stop, a run that lost every lineage, a run that lost some and an empty tick each
 * name themselves, so a reader of the index can tell them apart without opening the
 * packet.
 *
 * @param {Object} summary - The summary the runner is about to write.
 * @returns {string} The stop reason stored with that summary.
 */
function runSummaryStopReason(summary) {
  if (summary.stopped === true) return 'stopped';
  if (summary.all_failed === true) return 'all_failed';
  if (Number(summary.failed) > 0) return 'failed';
  const convergenceReason = summary.convergence && summary.convergence.reason;
  return typeof convergenceReason === 'string' && convergenceReason !== '' ? convergenceReason : 'done';
}

/**
 * Render the fan-out's per-lineage table from its status ledger: each lineage's
 * latest status and the fields its latest progress row carries.
 *
 * @param {Object[]} records - The status ledger's rows in append order.
 * @returns {string} A fixed-width table, one line per lineage.
 */
function formatFanoutStatusTable(records) {
  const rows = new Map();
  for (const record of records) {
    if (!record || typeof record.label !== 'string') continue;
    const row = rows.get(record.label) || { label: record.label, status: 'unknown', progress: null };
    // A warning row such as a containment notice names no lifecycle state, and a beat
    // whose fields could not be read carries none, so neither replaces the last known one.
    const status = statusForLedgerEvent(record);
    if (status !== 'unknown') row.status = status;
    if (record.event === 'progress' && (record.iterations !== undefined || !row.progress)) row.progress = record;
    rows.set(record.label, row);
  }
  const show = (value) => (value === null ? 'unknown' : String(value));
  const header = ['lineage', 'status', 'iterations', 'last commit', 'nodes answered/open/total', 'flagged passes', 'updated'];
  const lines = [...rows.values()].map(({ label, status, progress }) => {
    if (!progress || progress.iterations === undefined) return [label, status, '-', '-', '-', '-', progress ? progress.at : '-'];
    const nodes = progress.nodes || {};
    return [
      label,
      status,
      show(progress.iterations),
      show(progress.lastCommitAt),
      `${show(nodes.answered)}/${show(nodes.open)}/${show(nodes.total)}`,
      show(progress.flaggedPasses),
      progress.at,
    ];
  });
  const widths = header.map((title, column) => Math.max(title.length, ...lines.map((line) => String(line[column]).length)));
  return [header, ...lines]
    .map((line) => line.map((cell, column) => String(cell).padEnd(widths[column])).join('  ').trimEnd())
    .join('\n');
}

function observabilityPathForLedger(ledgerPath) {
  return path.join(path.dirname(ledgerPath), OBSERVABILITY_EVENTS_FILENAME);
}

/**
 * Map a status ledger row to the lineage status it implies.
 *
 * @param {Object} entry - A status ledger row.
 * @returns {string} The row's own status, else the status its event implies, else `unknown`.
 */
function statusForLedgerEvent(entry) {
  // A preempt never ends the attempt: a request, its expiry and a resume all arrive while
  // the lineage still runs, and a preempted attempt is back in the queue with its work
  // kept. These read before the row's own status, which names the preempt outcome itself.
  if (entry && entry.event === 'preempted') return 'queued';
  if (entry && (entry.event === 'preempt_requested' || entry.event === 'preempt_expired' || entry.event === 'resumed_after_preempt')) return 'running';
  if (entry && typeof entry.status === 'string' && entry.status.trim() !== '') {
    return entry.status;
  }
  if (!entry || typeof entry.event !== 'string') return 'unknown';
  if (entry.event === 'started' || entry.event === 'progress' || entry.event === 'resume_waiting') return 'running';
  if (entry.event === 'completed' || entry.event === 'resume_waiting_complete') return 'completed';
  if (entry.event === 'failed') return entry.terminal === false ? 'retrying' : 'failed';
  if (entry.event === 'stopped' || entry.event === 'run_stopped') return 'stopped';
  if (entry.event === 'retry_scheduled' || entry.event === 'orphan_requeued') return 'retrying';
  // Lag-ceiling signals from the pool: a stall warning while work remains pending, or a
  // forced abort of the stalled attempt. Map both to typed statuses instead of 'unknown'.
  if (entry.event === 'lag_ceiling_exceeded') return entry.action === 'abort' ? 'failed' : 'warning';
  if (entry.event === 'lag_ceiling_abort') return 'failed';
  if (entry.event === 'stall_detected') return 'warning';
  if (entry.event === 'budget_cap_exceeded') return 'failed';
  if (entry.event === 'aggregate_budget_cap_exceeded') return 'failed';
  return 'unknown';
}

function appendFanoutStatusLedger(ledgerPath, entry) {
  appendStatusLedger(ledgerPath, entry);
  try {
    appendObservabilityEvent(observabilityPathForLedger(ledgerPath), entry, {
      producer: 'fanout-run',
      stream: 'orchestration-status',
      subject: {
        run_id: entry.run_id ?? null,
        label: entry.label ?? null,
        loop_type: entry.loop_type ?? null,
        spec_folder: entry.spec_folder ?? null,
      },
      event: entry.event,
      status: statusForLedgerEvent(entry),
    });
  } catch {
    // Observability must not make the primary orchestration ledger fail.
  }
}

const FLAT_POOL_ASSIGNMENT_MODEL = 'flat_pool';
const WAVE_ASSIGNMENT_MODEL = 'wave';
const WAVE_ASSIGNMENT_MODEL_REJECTION = 'REJECTED: wave assignment_model requires conflict-safety substrate';
const WAVE_ASSIGNMENT_METADATA_REJECTION = 'REJECTED: wave assignment metadata requires conflict-safety substrate';
const STATE_LOG_BY_LOOP_TYPE = {
  research: 'deep-research-state.jsonl',
  review: 'deep-review-state.jsonl',
};
const LINEAGE_CONFIG_BY_LOOP_TYPE = {
  research: 'deep-research-config.json',
  review: 'deep-review-config.json',
};
// Each loop's workflow checks its own pause sentinel between iterations, and a fan-out
// lineage's artifact dir is its own lineage folder, so the request lands inside that folder.
const PAUSE_SENTINEL_BY_LOOP_TYPE = {
  research: '.deep-research-pause',
  review: '.deep-review-pause',
};
// A label names the lineage's folder, so the verb that writes there accepts exactly the
// shape the fan-out schema accepts for a lineage label.
const LINEAGE_LABEL_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
const ACTIVE_FANOUT_LOOP_TYPES = new Set(['research', 'review']);
const DEPRECATED_CONTEXT_FANOUT_MESSAGE = 'loopType must be "research" or "review"; context fan-out is deprecated. Use @context for one-shot retrieval, /deep:research or /deep:review bounded snapshots for iterative work, or /speckit:plan for implementation planning.';

function assertActiveFanoutLoopType(loopType) {
  if (!ACTIVE_FANOUT_LOOP_TYPES.has(loopType)) {
    throw inputError(DEPRECATED_CONTEXT_FANOUT_MESSAGE);
  }
}

function hasNonEmptyArrayField(value) {
  return Array.isArray(value) && value.length > 0;
}

function collectFlatPoolGuardRejections(fanoutConfig) {
  const rejections = [];
  if (fanoutConfig.assignment_model === WAVE_ASSIGNMENT_MODEL) {
    rejections.push({
      scope: 'fanout',
      label: null,
      field: 'assignment_model',
      message: WAVE_ASSIGNMENT_MODEL_REJECTION,
    });
  }

  for (const lineage of fanoutConfig.executors) {
    if (lineage.assignment_model === WAVE_ASSIGNMENT_MODEL) {
      rejections.push({
        scope: 'lineage',
        label: lineage.label,
        field: 'assignment_model',
        message: WAVE_ASSIGNMENT_MODEL_REJECTION,
      });
    }

    const reservedFields = [];
    if (hasNonEmptyArrayField(lineage.depends_on)) {
      reservedFields.push('depends_on');
    }
    if (hasNonEmptyArrayField(lineage.touches)) {
      reservedFields.push('touches');
    }
    if (reservedFields.length > 0) {
      rejections.push({
        scope: 'lineage',
        label: lineage.label,
        field: reservedFields.join(','),
        message: WAVE_ASSIGNMENT_METADATA_REJECTION,
      });
    }
  }

  return rejections;
}

/**
 * Force fan-out execution onto the existing flat pool while wave planning is gated.
 *
 * @param {Object} fanoutConfig - Parsed fan-out config.
 * @returns {{ config: Object, rejections: Array<Object> }} Guarded config and rejection records.
 */
function applyFlatPoolAssignmentGuard(fanoutConfig) {
  const rejections = collectFlatPoolGuardRejections(fanoutConfig);
  return {
    config: {
      ...fanoutConfig,
      assignment_model: FLAT_POOL_ASSIGNMENT_MODEL,
      executors: fanoutConfig.executors.map((lineage) => ({
        ...lineage,
        assignment_model: FLAT_POOL_ASSIGNMENT_MODEL,
      })),
    },
    rejections,
  };
}

function logFlatPoolGuardRejections({ rejections, ledgerPath, runId, loopType, specFolder }) {
  if (rejections.length === 0) {
    return;
  }
  const wavePlanner = createWavePlannerInterface();
  for (const rejection of rejections) {
    const labelSuffix = rejection.label ? ` lineage=${rejection.label}` : '';
    process.stderr.write(`[fanout-run] ${rejection.message}${labelSuffix}\n`);
    appendFanoutStatusLedger(ledgerPath, {
      event: 'assignment_model_rejected',
      severity: 'warning',
      at: new Date().toISOString(),
      run_id: runId,
      loop_type: loopType,
      spec_folder: specFolder,
      planner_status: wavePlanner.status,
      fallback_assignment_model: FLAT_POOL_ASSIGNMENT_MODEL,
      ...rejection,
    });
  }
}

// Per-kind first state-dir env var (used for lockfile isolation across same-kind replicas).
const SPECKIT_STATE_ENV_BY_KIND = {
  'cli-codex': 'SPECKIT_CODEX_STATE_DIR',
  'cli-claude-code': 'SPECKIT_CLAUDE_CODE_STATE_DIR',
  'cli-opencode': 'SPECKIT_OPENCODE_STATE_DIR',
  'cli-pi': 'SPECKIT_PI_STATE_DIR',
  'cli-mistral-vibe': 'SPECKIT_MISTRAL_VIBE_STATE_DIR',
};

const activeLineageProcesses = new Set();
const WAIT_CHECKPOINT_FILENAME = 'orchestration-wait-checkpoint.json';
// A lineage waiting out a provider reset keeps its own checkpoint, so an operator
// reading the lineage folder sees when it will run again.
const QUOTA_WAIT_CHECKPOINT_FILENAME = 'quota-wait-checkpoint.json';
const WAIT_CHECKPOINT_SCHEMA_VERSION = 1;
const WAIT_SLEEP_CHUNK_MS = 200;
const OBSERVABILITY_EVENTS_FILENAME = 'observability-events.jsonl';
const DEFAULT_POST_EXIT_GRACE_MS = 5 * 60 * 1000;
// The iteration count fan-out assumes for a lineage the matrix gives none: the budget
// and timeout bounds size every such lineage from it.
const DEFAULT_LINEAGE_ITERATIONS = 12;
/**
 * Signal every lineage process this runner still holds, as an operator's --stop would.
 *
 * Each child is named by the latest spawned row for its pid and goes through the classify
 * step --stop uses, so a leader that still answers is signalled as a group, an exited
 * leader's members one by one, and a member --stop would spare is left alone. A child with
 * no spawned row cannot be named, and only this runner can reach it, so it is signalled as
 * before. A held child whose row records no start time is terminated directly: this runner
 * has not reaped it, so its pid cannot have been reused.
 *
 * @param {string} signal - The signal that is stopping the runner.
 * @param {Object[]} records - The run's status ledger rows.
 * @returns {{live: Array<{label: string, pid: number, members?: number[]}>, refused: Array<{label: string, pid: number, reason: string}>, spared: Array<{label: string, pid: number, process_start: string}>}}
 */
// Refusal reasons that still leave a child the runner holds as its own lineage. The child
// was never reaped, so its pid cannot have been reused: a missing start time and a start
// time that ps cannot read both leave nothing to prove. A mismatch can only come from a
// ledger row the child does not own, so it stays refused.
const HELD_CHILD_UNPROVEN_REASONS = new Set(['no_recorded_identity', 'identity_unreadable']);

function stopActiveLineageProcesses(signal, records) {
  const lineages = [];
  const heldChildren = new Map();
  for (const child of activeLineageProcesses) {
    const spawnedRow = records.filter((record) => record
      && record.event === 'spawned'
      && typeof record.label === 'string'
      && Number(record.pid) === child.pid).at(-1);
    if (spawnedRow) {
      lineages.push({ label: spawnedRow.label, pid: child.pid });
      heldChildren.set(child.pid, child);
    } else {
      terminateLineageProcess(child, signal);
    }
  }
  const outcome = classifyLineagesForStop(records, lineages);
  for (const lineage of outcome.live) signalStoppingLineage(lineage, signal);
  // The identity check guards a pid a later --stop reads from a ledger, where the number may
  // already belong to another process. A child still held here was never reaped, so its pid
  // is still its own and an unproven identity leaves nothing to prove.
  for (const lineage of outcome.refused) {
    if (!HELD_CHILD_UNPROVEN_REASONS.has(lineage.reason)) continue;
    terminateLineageProcess(heldChildren.get(lineage.pid), signal);
  }
  return outcome;
}

function expandHomeDir(inputPath) {
  if (inputPath === '~') {
    return os.homedir();
  }
  if (typeof inputPath === 'string' && inputPath.startsWith('~/')) {
    return path.join(os.homedir(), inputPath.slice(2));
  }
  return inputPath;
}

function isPathInside(childPath, parentPath) {
  const relative = path.relative(parentPath, childPath);
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
}

function physicalPathForValidation(targetPath) {
  try {
    return fs.realpathSync.native(targetPath);
  } catch {
    const parentPath = path.dirname(targetPath);
    try {
      return path.join(fs.realpathSync.native(parentPath), path.basename(targetPath));
    } catch {
      return targetPath;
    }
  }
}

/**
 * The session id a lineage's config stored at init, or null when there is none to reuse.
 *
 * A resumed run writes its state under the session id its config already names, so minting a
 * fresh id on every dispatch would strand the prior run's records under a name nothing reads
 * back. A complete config is deliberately not reused: that run is over, and the next dispatch
 * of the same label starts a new session rather than continuing a finished one.
 */
function readStoredLineageSessionId(loopType, lineageDir) {
  const configName = LINEAGE_CONFIG_BY_LOOP_TYPE[loopType];
  if (!configName) return null;
  let config;
  try {
    config = JSON.parse(fs.readFileSync(path.join(lineageDir, configName), 'utf8'));
  } catch {
    return null;
  }
  if (!config || typeof config !== 'object' || config.status === 'complete') return null;
  const storedId = loopType === 'review'
    ? config.sessionId
    : config.lineage?.sessionId ?? config.sessionId;
  if (typeof storedId !== 'string' || storedId.trim() === '') return null;
  return storedId;
}

// A research config nests its lineage fields under `lineage`; a review config keeps them flat.
function lineageFieldsOf(loopType, config) {
  if (loopType === 'review') return config;
  return isRecord(config.lineage) ? config.lineage : null;
}

/**
 * The lineage values every lineage of this run inherits from the root config, or null.
 *
 * Each lineage is a new session one level under the root session, in the root's generation.
 * A missing or partial root config yields null, so nothing is invented in its place. A
 * review re-review generation also hands down its rereview block, because each lineage's
 * own stop check is what must demand the replay of the prior generation's findings.
 */
function readRootLineageValues(loopType, baseArtifactDir) {
  const config = readJsonRecord(path.join(baseArtifactDir, LINEAGE_CONFIG_BY_LOOP_TYPE[loopType]));
  const fields = config ? lineageFieldsOf(loopType, config) : null;
  if (!fields || !Number.isInteger(fields.generation)) return null;
  if (typeof fields.sessionId !== 'string' || fields.sessionId.trim() === '') return null;
  const values = { generation: fields.generation, parentSessionId: fields.sessionId, lineageMode: 'new' };
  if (loopType === 'review' && isRecord(config.rereview)) values.rereview = config.rereview;
  return values;
}

/**
 * Write the root's lineage values into the config a lineage's model created.
 *
 * The model writes the config from the workflow template, which knows nothing of the
 * fan-out, so runtimes have filled these fields differently. The runner cannot write the
 * config before the lineage starts: the workflow reads a config with no state log beside it
 * as a broken session and halts. Every other field, the session id among them, is kept.
 */
function writeLineageValues(loopType, lineageDir, rootValues, reviewScopeFiles = null) {
  const seedScope = loopType === 'review' && Array.isArray(reviewScopeFiles) && reviewScopeFiles.length > 0;
  if (!rootValues && !seedScope) return;
  const configPath = path.join(lineageDir, LINEAGE_CONFIG_BY_LOOP_TYPE[loopType]);
  const config = readJsonRecord(configPath);
  if (!config) return;
  let next = config;
  if (rootValues) {
    next = loopType === 'review'
      ? { ...next, ...rootValues }
      : { ...next, lineage: { ...(lineageFieldsOf(loopType, next) || {}), ...rootValues } };
  }
  // The seed is the one scope every lineage of the run shares, so it replaces whatever a
  // lineage discovered on its own. A file-list target is the exception: frontier-admit
  // rewrites that list from git for a commit range, and a plain file list expands the same
  // way in every lineage, so a non-empty list there is kept.
  const keepLineageScope = next.reviewTargetType === 'files' && hasRecordedScope(next.reviewScopeFiles);
  if (seedScope && !keepLineageScope) {
    next = { ...next, reviewScopeFiles: [...reviewScopeFiles] };
  }
  if (next === config) return;
  atomicWriteJson(configPath, next);
}

/**
 * Artifact directories under this packet owned by a DIFFERENT deep-loop run that is still live.
 *
 * A run in a sibling phase folder writes its own lock, ledgers, iterations and receipts for the
 * whole life of this leaf's dispatch. Those writes land after this leaf's baseline was taken and
 * a tree diff cannot tell them from the leaf's own, so blaming this leaf for them is unsound in
 * exactly the way a sibling lineage's writes are — with a sharper edge: any of them already in
 * HEAD is restored from HEAD, so the guard destroys the live work of a run it never dispatched.
 *
 * The live lock is the evidence of ownership. A stale lock left behind by a finished run proves
 * nothing and grants no exemption (the repo carries many), so a leaf that writes junk into a
 * quiet sibling phase folder still fails the iteration exactly as before.
 */
async function discoverForeignLiveRunDirs({ specFolder, baseArtifactDir }) {
  const { discoverForeignLiveRunDirs: discover } = await import('../lib/deep-loop/write-containment.ts');
  return discover({ repoRoot: process.cwd(), artifactDir: baseArtifactDir || specFolder });
}

function validateBaseArtifactDir(baseArtifactDir, specFolder, loopType) {
  if (baseArtifactDir.includes('\0')) {
    throw inputError('baseArtifactDir must not contain null bytes');
  }
  if (baseArtifactDir.split(/[\\/]+/).includes('..')) {
    throw inputError('baseArtifactDir must not contain ".." path segments');
  }
  const resolvedBase = physicalPathForValidation(path.resolve(process.cwd(), baseArtifactDir));
  const resolvedSpecFolder = physicalPathForValidation(path.resolve(process.cwd(), specFolder));
  const expectedRoot = path.join(resolvedSpecFolder, loopType);
  if (!isPathInside(resolvedBase, expectedRoot)) {
    throw inputError(`baseArtifactDir must resolve inside the spec folder's ${loopType} artifact tree`);
  }
  return baseArtifactDir;
}

/**
 * Resolve a Claude Code config directory and confine it to a `.claude*` root.
 *
 * @param {*} configDir - The configured directory, absolute, home-relative or repo-relative.
 * @returns {string} The resolved directory under `~/.claude*` or a repo-local `.claude*`.
 * @throws {Error} An input error for an empty value, a bad path or a directory outside those roots.
 */
function validateClaudeConfigDir(configDir) {
  if (typeof configDir !== 'string' || configDir.trim() === '') {
    throw inputError('configDir must be a non-empty string when set');
  }
  // An absolute path skips the repository-only namespace rule: the root check below is the
  // rule for it, and a workflow may hand over a home path it already expanded.
  if (path.isAbsolute(configDir)) {
    if (configDir.includes('\0')) {
      throw inputError('configDir must not contain null bytes');
    }
  } else {
    validateNamespaceValue(configDir, 'configDir', inputError);
  }

  const expanded = expandHomeDir(configDir);
  const resolved = path.resolve(process.cwd(), expanded);
  const homeDir = path.resolve(os.homedir());
  const cwd = path.resolve(process.cwd());
  const homeRelative = path.relative(homeDir, resolved);
  const cwdRelative = path.relative(cwd, resolved);
  const homeTop = homeRelative.split(path.sep)[0] || '';
  const cwdTop = cwdRelative.split(path.sep)[0] || '';
  const allowedConfigRoot = (segment) => segment === '.claude' || segment.startsWith('.claude-');

  if (isPathInside(resolved, homeDir) && allowedConfigRoot(homeTop)) {
    return resolved;
  }
  if (isPathInside(resolved, cwd) && allowedConfigRoot(cwdTop)) {
    return resolved;
  }
  throw inputError('configDir must resolve under ~/.claude*, or a repo-local .claude* directory');
}

function terminateLineageProcess(child, signal) {
  if (!child || child.killed) return;
  if (process.platform !== 'win32' && child.pid) {
    try {
      process.kill(-child.pid, signal);
      return;
    } catch (error) {
      if (error && error.code !== 'ESRCH') {
        try {
          child.kill(signal);
        } catch {
          // The process may have already exited between the group and direct kill attempts.
        }
      }
      return;
    }
  }
  try {
    child.kill(signal);
  } catch {
    // The process may have already exited.
  }
}

const STOP_CONFIRM_TIMEOUT_MS = 10_000;

function signalIfPresent(target, signal) {
  try {
    process.kill(target, signal);
  } catch {
    // Gone already, which is the outcome a stop wants.
  }
}

/**
 * The runner that spawned a live lineage, or null.
 *
 * Read from the kernel's parent link, not from a pid written down earlier, which may since
 * belong to an unrelated process. Only a parent running this script is returned.
 */
function fanoutRunnerPidOf(lineagePid) {
  if (process.platform === 'win32') return null;
  const psField = (field, pid) => {
    const result = spawnSync('ps', ['-o', `${field}=`, '-p', String(pid)], { encoding: 'utf8' });
    return result.status === 0 ? result.stdout.trim() : '';
  };
  const parentPid = Number(psField('ppid', lineagePid));
  if (!Number.isInteger(parentPid) || parentPid <= 1) return null;
  return psField('command', parentPid).includes(path.basename(__filename)) ? parentPid : null;
}

/**
 * The kernel's start time for a pid, or '' when it cannot be read.
 *
 * A pid is reused once its process exits; the start time is not, so the pair names one
 * process. The locale and zone are pinned so the runner and a later --stop, run from
 * different shells, render the same process the same way.
 */
function processStartOf(pid) {
  if (process.platform === 'win32') return '';
  const result = spawnSync('ps', ['-o', 'lstart=', '-p', String(pid)], {
    encoding: 'utf8',
    env: { ...process.env, LC_ALL: 'C', TZ: 'UTC' },
  });
  return result.status === 0 ? result.stdout.trim() : '';
}

function spawnedRowOf(records, lineage) {
  return records.filter((record) => record
    && record.event === 'spawned'
    && record.label === lineage.label
    && Number(record.pid) === lineage.pid).at(-1);
}

function recordedProcessStart(records, lineage) {
  const spawnedRow = spawnedRowOf(records, lineage);
  return spawnedRow && typeof spawnedRow.process_start === 'string' ? spawnedRow.process_start : '';
}

/**
 * The runner the spawned row names, or null when it is gone or cannot be proven to be it.
 *
 * An exited leader takes the kernel's parent link with it, and its members are reparented
 * away from the runner, so the row is the only way back to a runner that is still waiting
 * on their output. The recorded start time is checked like a lineage pid's, since the
 * number alone may now belong to an unrelated process.
 */
function recordedRunnerPidOf(records, lineage) {
  const spawnedRow = spawnedRowOf(records, lineage);
  const runnerPid = spawnedRow ? Number(spawnedRow.runner_pid) : Number.NaN;
  const recorded = spawnedRow && typeof spawnedRow.runner_start === 'string' ? spawnedRow.runner_start : '';
  if (!Number.isInteger(runnerPid) || runnerPid <= 1 || !recorded) return null;
  return processStartOf(runnerPid) === recorded ? runnerPid : null;
}

/**
 * Why a live ledger pid may not be signalled, or null when it is still its lineage.
 *
 * Fails closed: a row with no recorded start time, as an older runner wrote, or a pid whose
 * start time cannot be read, is refused like a mismatch.
 */
function lineageIdentityRefusal(records, lineage) {
  const recorded = recordedProcessStart(records, lineage);
  if (!recorded) return 'no_recorded_identity';
  const current = processStartOf(lineage.pid);
  if (!current) return 'identity_unreadable';
  return current === recorded ? null : 'identity_mismatch';
}

const LSTART_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * An lstart rendering as epoch milliseconds, or NaN when it is not one.
 *
 * Read field by field rather than through Date.parse, which would take the zone-less text in
 * the stopping shell's zone; both sides are rendered under TZ=UTC, so UTC is the right zone.
 */
function lstartMs(text) {
  const match = /^[A-Za-z]{3}\s+([A-Za-z]{3})\s+(\d{1,2})\s+(\d{2}):(\d{2}):(\d{2})\s+(\d{4})$/.exec(String(text).trim());
  const month = match ? LSTART_MONTHS.indexOf(match[1]) : -1;
  if (month < 0) return Number.NaN;
  return Date.UTC(Number(match[6]), month, Number(match[2]), Number(match[3]), Number(match[4]), Number(match[5]));
}

function pidAnswers(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return !(error && error.code === 'ESRCH');
  }
}

/**
 * The live members of an exited leader's process group, split by whether they can be the
 * lineage's, or null when the leader itself still answers.
 *
 * A group outlives its leader, and the leader's children may still be doing lineage work. A
 * member started before the leader's recorded start cannot descend from it, so it is set aside
 * rather than signalled; one whose start time cannot be read is set aside too.
 */
function exitedLeaderGroupMembers(recordedStart, groupId) {
  if (process.platform === 'win32' || pidAnswers(groupId)) return null;
  const spawnMs = lstartMs(recordedStart);
  const result = spawnSync('ps', ['-A', '-o', 'pid=,pgid=,lstart='], {
    encoding: 'utf8',
    env: { ...process.env, LC_ALL: 'C', TZ: 'UTC' },
  });
  const members = [];
  const spared = [];
  if (result.status !== 0 || !Number.isFinite(spawnMs)) return { members, spared };
  for (const line of result.stdout.split('\n')) {
    const match = /^\s*(\d+)\s+(\d+)\s+(.+?)\s*$/.exec(line);
    if (!match || Number(match[2]) !== groupId) continue;
    const pid = Number(match[1]);
    if (pid === process.pid) continue;
    const startedMs = lstartMs(match[3]);
    if (Number.isFinite(startedMs) && startedMs >= spawnMs) members.push(pid);
    else spared.push({ pid, process_start: match[3] });
  }
  return { members, spared };
}

/**
 * Sort the lineages a stop is about to signal into the ones it may signal and the ones it
 * must refuse, and list the group members it must spare.
 *
 * Both stop paths call this, so the runner ending its own lineages on a signal spares the
 * same processes an operator's --stop reports as spared. A live lineage whose leader exited
 * carries the member pids to signal one by one; the rest are signalled as a group.
 *
 * @param {Object[]} records - The run's status ledger rows.
 * @param {Array<{label: string, pid: number}>} lineages - The lineages to stop.
 * @returns {{live: Array<{label: string, pid: number, members?: number[]}>, refused: Array<{label: string, pid: number, reason: string}>, spared: Array<{label: string, pid: number, process_start: string}>}}
 */
function classifyLineagesForStop(records, lineages) {
  const live = [];
  const refused = [];
  const spared = [];
  for (const lineage of lineages) {
    const reason = lineageIdentityRefusal(records, lineage);
    // Only an unreadable start time can mean an exited leader; a mismatch is a reused pid,
    // whose new group must never be searched for members.
    const group = reason === 'identity_unreadable'
      ? exitedLeaderGroupMembers(recordedProcessStart(records, lineage), lineage.pid)
      : null;
    if (group) spared.push(...group.spared.map((member) => ({ label: lineage.label, ...member })));
    if (group && group.members.length > 0) live.push({ ...lineage, members: group.members });
    else if (reason) refused.push({ label: lineage.label, pid: lineage.pid, reason });
    else live.push(lineage);
  }
  return { live, refused, spared };
}

function signalStoppingLineage(lineage, signal) {
  if (lineage.members) {
    for (const memberPid of lineage.members) signalIfPresent(memberPid, signal);
    return;
  }
  signalIfPresent(process.platform === 'win32' ? lineage.pid : -lineage.pid, signal);
}

/**
 * The pids and process groups that hold a process which has not exited, from one ps
 * snapshot, or null when ps cannot be read.
 *
 * An exited child stays a zombie until its parent reaps it, and a zombie still answers
 * signal 0. The runner waits on its own lineages without running the event loop, which is
 * where Node reaps, so a probe by signal alone would read every exited leader as alive.
 */
function liveProcessTable() {
  if (process.platform === 'win32') return null;
  const result = spawnSync('ps', ['-A', '-o', 'pid=,pgid=,stat='], { encoding: 'utf8' });
  if (result.status !== 0) return null;
  const pids = new Set();
  const groups = new Set();
  for (const line of result.stdout.split('\n')) {
    const match = /^\s*(\d+)\s+(\d+)\s+(\S+)/.exec(line);
    if (!match || match[3].startsWith('Z')) continue;
    pids.add(Number(match[1]));
    groups.add(Number(match[2]));
  }
  return { pids, groups };
}

/**
 * Whether a lineage a stop has signalled still answers, judged as both stop paths judge it.
 *
 * A spared member keeps the group answering, so a lineage stopped member by member is
 * confirmed by its signalled members alone. Without a process table the signal probes stand in.
 *
 * @param {{pid: number, members?: number[]}} lineage - A lineage from the classify step.
 * @param {{pids: Set<number>, groups: Set<number>}|null} table - A `liveProcessTable` snapshot.
 * @returns {boolean} True while the group, the leader or a signalled member is still running.
 */
function stoppingLineageAnswers(lineage, table) {
  if (!table) return lineage.members ? lineage.members.some(pidAnswers) : isLineageAlive(lineage.pid);
  if (lineage.members) return lineage.members.some((memberPid) => table.pids.has(memberPid));
  return table.groups.has(lineage.pid) || table.pids.has(lineage.pid);
}

// Well under the --stop confirm window, so a --stop that signalled this runner sees it exit,
// and finds every lineage it closed already closed, before that window ends.
const RUNNER_STOP_GRACE_MS = 2_500;

// How long a --stop leaves the lineages to a runner it signalled. Longer than the runner's own
// grace, and short enough that a runner that never answers leaves half the confirm window.
const RUNNER_FIRST_WAIT_MS = 5_000;

/**
 * The lineages still answering once they stop or the runner's grace runs out.
 *
 * The wait blocks the thread on purpose: the event loop would let the pool settle, retry or
 * respawn the lineages being stopped while the stop is still deciding what to record.
 */
function lineagesStillAnsweringAfterGrace(lineages, graceMs = RUNNER_STOP_GRACE_MS) {
  const pause = new Int32Array(new SharedArrayBuffer(4));
  const deadline = Date.now() + graceMs;
  let remaining = lineages;
  for (;;) {
    const table = liveProcessTable();
    remaining = remaining.filter((lineage) => stoppingLineageAnswers(lineage, table));
    if (remaining.length === 0 || Date.now() >= deadline) return remaining;
    Atomics.wait(pause, 0, 0, 100);
  }
}

/**
 * Prove a lineage again after a wait, with the group members it has now.
 *
 * A refusal alone does not say why: the lineage may have ended, only spared members may be
 * left, or ps may have failed. Only the first two count as gone.
 *
 * @param {Object[]} records - The run's status ledger rows.
 * @param {{label: string, pid: number}} lineage - A lineage proven before the wait.
 * @returns {{current?: {label: string, pid: number, members?: number[]}, gone: boolean}} The lineage to signal, or whether it ended.
 */
function reproveLineageForStop(records, lineage) {
  const { live, refused, spared } = classifyLineagesForStop(records, [{ label: lineage.label, pid: lineage.pid }]);
  if (live.length > 0) return { current: live[0], gone: false };
  // The kernel reuses a pid only once its old process and group are gone.
  if (refused[0].reason === 'identity_mismatch' || spared.length > 0) return { gone: true };
  return { gone: !stoppingLineageAnswers({ pid: lineage.pid }, liveProcessTable()) };
}

/**
 * Stop the lineages the ledger shows as live, from a process other than their runner.
 *
 * Live means what a re-run refuses on: a spawned row after the lineage's latest start, no
 * terminal row since, and a group or pid that still answers. A live pid is signalled only
 * when its process start time still matches the one recorded at spawn, since the number
 * alone may now belong to an unrelated process group; the others are reported as refused.
 * When the leader has exited but its group still answers, each member started at or after the
 * recorded start is signalled on its own, and the others are listed under spared; with no such
 * member the lineage stays refused. The runner goes first and is waited for: it stops its own
 * lineages, and once it is gone it cannot retry the ones stopped here. Ending a lineage while
 * its runner still runs lets the runner see the closed output before it handles the signal, and
 * record a failure in place of a stop. A lineage is recorded as stopped only once it no longer answers.
 *
 * @param {string} ledgerPath - The run's orchestration-status.log.
 * @param {string[]} argv - The run's own argv plus --stop, which the rerun command drops.
 * @returns {Promise<{stopped: Array<{label: string, pid: number}>, survivors: Array<{label: string, pid: number}>, refused: Array<{label: string, pid: number, reason: string}>, spared: Array<{label: string, pid: number, process_start: string}>, remedy?: string}>}
 */
async function stopLiveFanoutRun(ledgerPath, argv = process.argv.slice(2)) {
  const records = readLedgerRecords(ledgerPath);
  const { live, refused, spared } = classifyLineagesForStop(records, detectLiveLineages(records));
  // A runner still waiting on a leaderless group would settle the lineage again once its
  // members end, so it is stopped first and closes the lineage itself, as it does when the
  // leader still answers.
  const runnerOf = (lineage) => (lineage.members
    ? recordedRunnerPidOf(records, lineage)
    : fanoutRunnerPidOf(lineage.pid));
  const runnerPids = new Set(live.map(runnerOf).filter(Boolean));
  for (const runnerPid of runnerPids) signalIfPresent(runnerPid, 'SIGTERM');

  const deadline = Date.now() + STOP_CONFIRM_TIMEOUT_MS;
  const runnerDeadline = Date.now() + RUNNER_FIRST_WAIT_MS;
  let runners = [...runnerPids];
  while (runners.length > 0 && Date.now() < runnerDeadline) {
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 100));
    runners = runners.filter((runnerPid) => isLineageAlive(runnerPid));
  }

  // With no runner to wait for, the proof above is still fresh. A wait makes it stale: a pid
  // can be reused and a group can replace its members, so each lineage is proven again, and
  // one that cannot be proven yet is retried until the window ends.
  let unproven = runnerPids.size > 0 ? live : [];
  let survivors = runnerPids.size > 0 ? [] : live;
  for (const lineage of survivors) signalStoppingLineage(lineage, 'SIGTERM');
  const signalProvenLineages = () => {
    unproven = unproven.filter((lineage) => {
      const { current, gone } = reproveLineageForStop(records, lineage);
      if (!current) return !gone;
      signalStoppingLineage(current, 'SIGTERM');
      survivors.push(current);
      return false;
    });
  };
  signalProvenLineages();
  while ((survivors.length > 0 || unproven.length > 0 || runners.length > 0) && Date.now() < deadline) {
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 100));
    signalProvenLineages();
    const table = liveProcessTable();
    survivors = survivors.filter((lineage) => stoppingLineageAnswers(lineage, table));
    runners = runners.filter((runnerPid) => isLineageAlive(runnerPid));
  }
  // Never signalled, so it is refused rather than reported as a lineage that outlived a signal.
  refused.push(...unproven.map(({ label, pid }) => ({ label, pid, reason: 'identity_unreadable' })));

  // A runner that took the signal has already closed its lineages, so only the ones still
  // open get a row here, and a lineage is never closed twice.
  const stillOpen = new Set(detectLiveLineages(readLedgerRecords(ledgerPath), { isAlive: () => true })
    .map((lineage) => lineage.label));
  const runArgv = argv.filter((token) => token !== '--stop');
  const notStopped = new Set([...survivors, ...unproven].map((lineage) => lineage.pid));
  const stopped = live.filter((lineage) => !notStopped.has(lineage.pid));
  // The ledger sits in the base artifact directory, beside the lineages directory.
  const lineagesDir = path.join(path.dirname(ledgerPath), 'lineages');
  for (const lineage of stopped) {
    if (!stillOpen.has(lineage.label)) continue;
    appendFanoutStatusLedger(ledgerPath, stoppedLineageRow({ label: lineage.label, pid: lineage.pid, argv: runArgv }));
    redactTerminalLineageLogs(path.join(lineagesDir, lineage.label));
  }
  const brief = ({ label, pid }) => ({ label, pid });
  // A host that records no start time refuses every lineage, and nothing here can end them.
  // The runner that spawned them still holds them, so the operator is told to stop that.
  const remedy = refused.some((lineage) => lineage.reason === 'no_recorded_identity')
    ? 'These lineages recorded no process start time, so --stop cannot prove each pid is still the lineage and signals none of them. Stop the runner that spawned them, with Ctrl+C in its console or a signal to its pid, and it ends the lineages it holds.'
    : undefined;
  return {
    stopped: stopped.map(brief),
    survivors: survivors.map(brief),
    refused,
    spared,
    ...(remedy ? { remedy } : {}),
  };
}

/**
 * The ledger row that closes a lineage a stop ended, with the command that reruns it alone.
 *
 * Both stop paths write this one shape: an operator's --stop from a second process, and the
 * runner itself when a signal or its parent's death ends it.
 */
function stoppedLineageRow({ label, pid, argv, signal }) {
  return {
    event: 'stopped',
    status: 'stopped',
    label,
    pid: Number.isInteger(pid) ? pid : null,
    ...(signal ? { signal } : {}),
    at: new Date().toISOString(),
    rerun_command: rerunCommandFor(label, argv),
  };
}

/**
 * Ask one live lineage to pause at its next iteration boundary.
 *
 * The pause is cooperative: the loop's own workflow checks the sentinel before it
 * dispatches, so no signal is sent and the attempt is not ended here. The ledger row is
 * what the runner reads back to settle the attempt as preempted and what an expiry cancels.
 *
 * @param {Object} params - The request inputs.
 * @param {string} params.label - The live lineage's label.
 * @param {string} params.loopType - `research` or `review`, which picks the sentinel name.
 * @param {string} params.ledgerPath - The run's orchestration-status.log.
 * @param {string} params.lineagesDir - The run's lineages directory.
 * @returns {{label: string, sentinel_path: string, at: string}} The sentinel and row written.
 */
function requestLineagePreempt({ label, loopType, ledgerPath, lineagesDir }) {
  const sentinelPath = path.join(lineagesDir, label, PAUSE_SENTINEL_BY_LOOP_TYPE[loopType]);
  fs.mkdirSync(path.dirname(sentinelPath), { recursive: true });
  // The workflows test the sentinel for existence, so its bytes are never read.
  fs.writeFileSync(sentinelPath, '');
  const at = new Date().toISOString();
  appendFanoutStatusLedger(ledgerPath, { event: 'preempt_requested', label, at });
  return { label, sentinel_path: sentinelPath, at };
}

/**
 * Cancel a preempt request whose pause never landed within its grace.
 *
 * The loop reads the sentinel only at an iteration boundary, so a request written during a
 * long iteration can wait far past the point the operator wanted the slot back. Left in
 * place, the sentinel would pause the lineage on a later attempt instead, and the request
 * would settle as a preempt the lineage never answered. Expiring it clears the sentinel and
 * records the row the settle path reads as "not a preempt". The attempt keeps running and
 * is never signalled or killed: freeing a slot early is the operator's --stop, not this.
 *
 * @param {Object} params - The expiry inputs.
 * @param {string} params.loopType - `research` or `review`, which pick the sentinel name.
 * @param {string} params.lineagesDir - The run's lineages directory.
 * @param {string} params.ledgerPath - The run's orchestration-status.log.
 * @param {number} params.graceMs - How long a request may wait for its pause.
 * @param {number} [params.nowMs=Date.now()] - The clock, injectable so a test needs no wait.
 * @returns {Array<{label: string, at: string}>} The requests this pass expired.
 */
function expireStalePreemptRequests({ loopType, lineagesDir, ledgerPath, graceMs, nowMs = Date.now() }) {
  if (!Number.isFinite(graceMs) || graceMs <= 0) return [];
  const records = readLedgerRecords(ledgerPath);
  // Only a running lineage can answer a request, so a request left behind by a finished
  // one is history rather than something to cancel.
  const liveLabels = new Set(detectLiveLineages(records).map((lineage) => lineage.label));
  if (liveLabels.size === 0) return [];
  const pending = new Map();
  for (const record of records) {
    if (!isRecord(record) || typeof record.label !== 'string' || !liveLabels.has(record.label)) continue;
    if (record.event === 'preempt_requested') pending.set(record.label, record);
    // A settle or an earlier expiry consumes the request, so only one still standing expires.
    else if (record.event === 'preempted' || record.event === 'preempt_expired') pending.delete(record.label);
  }
  const sentinelName = PAUSE_SENTINEL_BY_LOOP_TYPE[loopType];
  const expired = [];
  for (const [label, request] of pending) {
    const requestedAtMs = Date.parse(request.at);
    if (!Number.isFinite(requestedAtMs) || nowMs - requestedAtMs < graceMs) continue;
    fs.rmSync(path.join(lineagesDir, label, sentinelName), { force: true });
    const at = new Date(nowMs).toISOString();
    appendFanoutStatusLedger(ledgerPath, {
      event: 'preempt_expired',
      label,
      requested_at: request.at,
      grace_ms: graceMs,
      at,
    });
    expired.push({ label, at });
  }
  return expired;
}

/**
 * The latest time the lineage's own pause records carry, or null when its state log holds none.
 *
 * Research writes the `userPaused` row itself. Review hands the gateway a
 * `deep_review.pause_recorded` stem that the state projection writes back as the same
 * `userPaused` row, so either shape proves the safe point the workflow reached. The latest
 * row is read, not the first, so an older pause from an earlier attempt cannot mask the one
 * the pending request produced.
 *
 * @param {string} loopType - `research` or `review`, which pick the pause record.
 * @param {Array<Object>} records - Rows read from the lineage's state log.
 * @returns {number|null} The newest pause row's time in ms, or null when there is none.
 */
function latestPauseRecordAtMs(loopType, records) {
  let latestMs = null;
  for (const record of records) {
    if (!isRecord(record)) continue;
    const userPaused = record.type === 'event'
      && record.event === 'userPaused'
      && (loopType === 'research' || record.stopReason === 'userPaused');
    const reviewStemPause = loopType === 'review'
      && record.stem === 'deep_review.pause_recorded'
      && isRecord(record.data)
      && record.data.normalizedStopReason === 'userPaused';
    if (!userPaused && !reviewStemPause) continue;
    const atMs = Date.parse(record.timestamp);
    if (Number.isFinite(atMs) && (latestMs === null || atMs > latestMs)) latestMs = atMs;
  }
  return latestMs;
}

/**
 * The index of the preempt request this attempt has still to answer, or -1 when none stands.
 *
 * A request written before the attempt's own `started` row belongs to an earlier attempt,
 * which is why the scan restarts there, and a `preempted` or `preempt_expired` row after the
 * request consumes it. Both the settle path and the dispatch that inherits a ledger ask this
 * question, so the answer is defined once instead of restated at each caller.
 *
 * @param {Array<Object>} records - Rows read from the run's orchestration-status.log.
 * @param {string} label - The lineage's label.
 * @returns {number} The request row's index, or -1.
 */
function openPreemptRequestIndex(records, label) {
  let startedIndex = -1;
  let requestIndex = -1;
  records.forEach((record, index) => {
    if (!isRecord(record) || record.label !== label) return;
    if (record.event === 'started') {
      startedIndex = index;
      requestIndex = -1;
      return;
    }
    if (record.event === 'preempt_requested' && startedIndex !== -1) requestIndex = index;
  });
  if (requestIndex === -1) return -1;
  for (let index = requestIndex + 1; index < records.length; index += 1) {
    const record = records[index];
    if (!isRecord(record) || record.label !== label) continue;
    // A settle or expiry consumes the request, so the resumed lineage's later exit is its
    // own verdict; an expiry says the pause never landed, which is also not a preempt.
    if (record.event === 'preempted' || record.event === 'preempt_expired') return -1;
  }
  return requestIndex;
}

/**
 * Settle a lineage that stopped at its own pause record as a preempted attempt.
 *
 * Only an unconsumed request makes the halt a preempt: the request must follow this
 * attempt's latest `started` row, no `preempted` or `preempt_expired` row may follow the
 * request, and the pause record must be stamped after it. Any other halt is the failed
 * attempt it has always been, so the caller keeps its failure gates for that case.
 *
 * @param {Object} params - The settle inputs.
 * @param {string} params.loopType - `research` or `review`, which pick the pause record.
 * @param {string} params.label - The lineage's label.
 * @param {Array<Object>} params.stateRecords - Rows read from the lineage's state log.
 * @param {string} params.ledgerPath - The run's orchestration-status.log.
 * @param {number} params.attempt - The one-based attempt this dispatch ran.
 * @param {string} params.runId - The run id carried on the appended row.
 * @returns {{label:string, exitCode:number, timedOut:boolean, preempted:boolean}|null}
 *   The worker output that requeues the lineage, or null when the halt is not a preempt.
 */
function settlePreemptedLineage({ loopType, label, stateRecords, ledgerPath, attempt, runId }) {
  const records = readLedgerRecords(ledgerPath);
  const requestIndex = openPreemptRequestIndex(records, label);
  if (requestIndex === -1) return null;
  const requestAtMs = Date.parse(records[requestIndex].at);
  if (!Number.isFinite(requestAtMs)) return null;
  const pausedAtMs = latestPauseRecordAtMs(loopType, stateRecords);
  if (pausedAtMs === null || pausedAtMs <= requestAtMs) return null;
  appendFanoutStatusLedger(ledgerPath, {
    event: 'preempted',
    status: 'preempted',
    label,
    attempt,
    run_id: runId,
    at: new Date().toISOString(),
  });
  return { label, exitCode: 0, timedOut: false, preempted: true };
}

/**
 * The latest ledger row a label wrote before this dispatch, ignoring its own `started` row.
 *
 * The pool announces an attempt before the worker runs, so the state the dispatch inherits
 * is the newest row behind that announcement rather than the newest row overall.
 *
 * @param {Array<Object>} records - Rows read from the run's orchestration-status.log.
 * @param {string} label - The lineage's label.
 * @returns {Object|null} The newest inherited row, or null when the label has none.
 */
function latestPreDispatchLineageRow(records, label) {
  for (let index = records.length - 1; index >= 0; index -= 1) {
    const record = records[index];
    if (!isRecord(record) || record.label !== label) continue;
    if (record.event === 'started') continue;
    return record;
  }
  return null;
}

/**
 * Resume a lineage whose latest attempt settled preempted.
 *
 * A cooperative pause leaves the request's sentinel in place, so the next dispatch would stop
 * at the same boundary before doing any work; clearing it here lets that dispatch run, and the
 * stored session id keeps the iterations the paused attempt recorded. A pause can land between
 * an iteration file and its state row, and no later step reconciles the two, so the mismatch is
 * recorded for the operator instead of being repaired here.
 *
 * @param {Object} params - The resume inputs.
 * @param {string} params.loopType - `research` or `review`, which pick the sentinel and log.
 * @param {string} params.label - The lineage's label.
 * @param {string} params.lineageDir - The lineage's artifact directory.
 * @param {string} params.ledgerPath - The run's orchestration-status.log.
 * @param {number} params.attempt - The one-based attempt this dispatch runs.
 * @param {string} params.runId - The run id carried on the appended rows.
 * @returns {{resumed: boolean, sessionId?: string|null}} Whether the attempt was resumed.
 */
function resumePreemptedLineage({ loopType, label, lineageDir, ledgerPath, attempt, runId }) {
  const previous = latestPreDispatchLineageRow(readLedgerRecords(ledgerPath), label);
  if (!previous || (previous.event !== 'preempted' && previous.status !== 'preempted')) {
    return { resumed: false };
  }
  const sentinelPath = path.join(lineageDir, PAUSE_SENTINEL_BY_LOOP_TYPE[loopType]);
  const sentinelRemoved = fs.existsSync(sentinelPath);
  fs.rmSync(sentinelPath, { force: true });
  const sessionId = readStoredLineageSessionId(loopType, lineageDir);
  const stateRead = readLineageStateRecords(loopType, lineageDir);
  const iterationsOnDisk = iterationNumbersOnDisk(lineageDir).length;
  const iterationsRecorded = retainIterationRecords(stateRead.records).size;
  const at = new Date().toISOString();
  appendFanoutStatusLedger(ledgerPath, {
    event: 'resumed_after_preempt',
    status: 'resumed',
    label,
    attempt,
    run_id: runId,
    session_id: sessionId,
    sentinel_removed: sentinelRemoved,
    at,
  });
  if (iterationsOnDisk > iterationsRecorded) {
    appendFanoutStatusLedger(ledgerPath, {
      event: 'preempt_uncertain',
      status: 'preempt_uncertain',
      label,
      attempt,
      run_id: runId,
      iterations_on_disk: iterationsOnDisk,
      iterations_recorded: iterationsRecorded,
      at,
    });
  }
  return { resumed: true, sessionId };
}

/**
 * Remove a lineage's pause sentinel, reporting whether one was there.
 *
 * @param {string} loopType - `research` or `review`, which picks the sentinel name.
 * @param {string} lineageDir - The lineage's artifact directory.
 * @returns {boolean} Whether a sentinel was removed.
 */
function removeLineagePauseSentinel(loopType, lineageDir) {
  const sentinelPath = path.join(lineageDir, PAUSE_SENTINEL_BY_LOOP_TYPE[loopType]);
  if (!fs.existsSync(sentinelPath)) return false;
  fs.rmSync(sentinelPath, { force: true });
  return true;
}

/**
 * Clear the pause sentinel a finished preempt left behind when no request still stands.
 *
 * A cooperative pause leaves the file in place and the resume or the expiry is what removes
 * it. A stop or a crash between those two writes its own row instead, so both skip the
 * lineage and the file survives. The attempt that followed would then stop at its first
 * boundary with no request it could answer, and the settle path would fail it having done no
 * work, so a sentinel no open request explains must not outlive the dispatch.
 *
 * @param {Object} params - The cleanup inputs.
 * @param {string} params.loopType - `research` or `review`, which picks the sentinel name.
 * @param {string} params.label - The lineage's label.
 * @param {string} params.lineageDir - The lineage's artifact directory.
 * @param {string} params.ledgerPath - The run's orchestration-status.log.
 * @returns {boolean} Whether a sentinel was removed.
 */
function clearPreemptSentinelWithNoRequest({ loopType, label, lineageDir, ledgerPath }) {
  if (openPreemptRequestIndex(readLedgerRecords(ledgerPath), label) !== -1) return false;
  return removeLineagePauseSentinel(loopType, lineageDir);
}

function expectedLineageArtifactPaths(loopType, lineageDir) {
  assertActiveFanoutLoopType(loopType);
  if (loopType === 'review') return [path.join(lineageDir, 'review-report.md')];
  return [path.join(lineageDir, 'research.md')];
}

function requiredLineageStateLogPath(loopType, lineageDir) {
  const name = lineageStateLogName(loopType);
  if (!name) return null;
  return path.join(lineageDir, name);
}

// A failed attempt's log moves to the first free numbered name instead of being replaced.
// The artifact directory is committed, so the kept copy is masked like a ledger row.
function rotateLineageLog(logPath) {
  if (!hasNonEmptyFile(logPath)) return;
  const { dir, name, ext } = path.parse(logPath);
  let index = 1;
  while (fs.existsSync(path.join(dir, `${name}.${index}${ext}`))) index += 1;
  writeRedactedLineageLog(logPath, path.join(dir, `${name}.${index}${ext}`));
  fs.unlinkSync(logPath);
}

/** Copies a lineage log to a new path with provider ids, URLs and email addresses redacted. */
function writeRedactedLineageLog(fromPath, toPath) {
  fs.writeFileSync(toPath, redactProviderText(fs.readFileSync(fromPath, 'utf8')), 'utf8');
}

// Every lineage keeps its last log in the committed artifact directory, whether it
// succeeded, failed with no retry left or was stopped, and a provider echoes account
// ids and the repository author's email into that log. So the log is masked once the
// lineage has settled, after the worker's own reads of the raw text. Masking is
// idempotent, so a log masked by an earlier run is left as it is.
function redactTerminalLineageLogs(lineageDir) {
  for (const name of ['fanout-lineage.out', 'fanout-lineage.err']) {
    const logPath = path.join(lineageDir, 'logs', name);
    if (hasNonEmptyFile(logPath)) writeRedactedLineageLog(logPath, logPath);
  }
}

// A provider's refusal body names the account it refused: workspace, organisation and
// session ids, and console links that carry them. The failure message reaches the
// ledger, the summary, the observability log and stdout, all of which can be committed,
// so those parts are masked here while the error type, status and retry-after stay.
// Claude's stream-json also stamps every event with a message uuid and a request id; no
// reader of a settled log keys on either, so they are masked like the session id.
//
// Every shape below is a row of the one shared redaction table, compiled here again because a
// settled lineage log is read with this copy's placeholders rather than the table's own. A row
// keeps its source and flags rather than a RegExp, so each reader compiles its own and no
// `lastIndex` carries from one caller to the next.
function sharedPattern(secretClass, flags) {
  const rule = SECRET_PATTERNS.find((row) => row.class === secretClass);
  return new RegExp(rule.source, flags ?? rule.flags);
}

const PROVIDER_ID_FIELD_PATTERN = sharedPattern('id-field');
const PROVIDER_ID_PATTERN = sharedPattern('provider-id');
// An auth refusal can echo the key it refused. The row's digit-or-capital lookahead keeps an
// all-lowercase skill name such as sk-create-manual-testing-playbook readable.
const PROVIDER_KEY_PATTERN = sharedPattern('provider-key');
// HTTP auth schemes are case-insensitive, so a provider may echo `bearer` or `BEARER` too.
// The scheme and its spacing stay readable, and the token after them is what gets replaced.
const PROVIDER_BEARER_PATTERN = sharedPattern('bearer');
// A provider writes a scheme in either case, so this row is compiled case-insensitively.
const PROVIDER_URL_PATTERN = sharedPattern('url', 'gi');
// The address scan steps from the start of each local-part run, so this copy is sticky.
const PROVIDER_EMAIL_PATTERN = sharedPattern('email', 'y');
const EMAIL_LOCAL_RUN_PATTERN = /[A-Za-z0-9._%+-]+/g;
// A refusal body can also carry a GitHub token, an AWS key id or a whole PEM block. Each is
// masked under its own class name, so a reader can tell which credential was found. The PEM
// block runs first, because a body of base64 would otherwise be taken apart by the rows below.
const PROVIDER_GITHUB_TOKEN_PATTERN = sharedPattern('github-token');
const PROVIDER_AWS_KEY_ID_PATTERN = sharedPattern('aws-key-id');
const PROVIDER_PEM_KEY_PATTERN = sharedPattern('pem-key');

// A global replace tries the address pattern at every position of a run of local-part
// characters, which is quadratic on a long run with no '@'. Every position of a run ends
// its local part at the same '@', so the result is the same when only the run's first
// position is tried, or the end of the address before it.
function maskEmailAddresses(text) {
  let masked = '';
  let copied = 0;
  let from = 0;
  while (from < text.length) {
    EMAIL_LOCAL_RUN_PATTERN.lastIndex = from;
    const run = EMAIL_LOCAL_RUN_PATTERN.exec(text);
    if (!run) break;
    from = run.index + run[0].length;
    if (text[from] !== '@') continue;
    PROVIDER_EMAIL_PATTERN.lastIndex = run.index;
    const address = PROVIDER_EMAIL_PATTERN.exec(text);
    if (!address) continue;
    masked += `${text.slice(copied, run.index)}<email>`;
    copied = run.index + address[0].length;
    from = copied;
  }
  return masked + text.slice(copied);
}

/** Masks provider id fields, URLs, email addresses, API keys, bearer tokens, GitHub tokens, AWS key ids and PEM blocks in a string, and returns a non-string unchanged. */
function redactProviderText(text) {
  if (typeof text !== 'string') return text;
  const unmailed = text
    .replace(PROVIDER_PEM_KEY_PATTERN, '[redacted:pem-key]')
    .replace(PROVIDER_GITHUB_TOKEN_PATTERN, '[redacted:github-token]')
    .replace(PROVIDER_AWS_KEY_ID_PATTERN, '[redacted:aws-key-id]')
    // The id-field row stops before the closing quote, so only the value between the quotes goes.
    .replace(PROVIDER_ID_FIELD_PATTERN, '$1<redacted>')
    .replace(PROVIDER_URL_PATTERN, '<url>')
    .replace(PROVIDER_BEARER_PATTERN, (match) => match.replace(/\S+$/, '<token>'))
    .replace(PROVIDER_KEY_PATTERN, '<key>');
  return maskEmailAddresses(unmailed).replace(PROVIDER_ID_PATTERN, '<id>');
}

function hasNonEmptyFile(filePath) {
  try {
    return fs.statSync(filePath).isFile() && fs.statSync(filePath).size > 0;
  } catch {
    return false;
  }
}

/**
 * List the iteration numbers of the `iterations/iteration-NNN.md` files in a lineage.
 *
 * @param {string} lineageDir - The lineage's artifact directory.
 * @returns {number[]} The numbers in ascending order, duplicates kept, or an empty array.
 */
function iterationNumbersOnDisk(lineageDir) {
  try {
    const iterDir = path.join(lineageDir, 'iterations');
    if (!fs.statSync(iterDir).isDirectory()) return [];
    return fs.readdirSync(iterDir)
      .map((name) => /^iteration-(\d+)\.md$/.exec(name))
      .filter(Boolean)
      .map((match) => Number.parseInt(match[1], 10))
      .sort((left, right) => left - right);
  } catch {
    return [];
  }
}

function countIterationFiles(lineageDir) {
  return iterationNumbersOnDisk(lineageDir).length;
}

/**
 * Keep one state record per iteration number.
 *
 * @param {Object[]} records - The lineage state log records.
 * @returns {Map<number, Object>} The retained iteration record per iteration number.
 */
function retainIterationRecords(records) {
  // Collapse repeated iteration numbers to one record each, preferring the copy the
  // append gateway wrote over a bare direct-write copy of the same iteration.
  const routeProofFields = ['target_agent', 'resolved_route', 'agent_definition_loaded', 'mode'];
  const hasRouteProof = (record) => routeProofFields.every((field) => record[field] !== undefined);
  const retained = new Map();
  for (const record of records || []) {
    if (!record || record.type !== 'iteration' || !Number.isInteger(record.iteration)) continue;
    const kept = retained.get(record.iteration);
    if (kept === undefined || (!hasRouteProof(kept) && hasRouteProof(record))) {
      retained.set(record.iteration, record);
    }
  }
  return retained;
}

/**
 * A count alone lets a gapped or out-of-range set pass for a full run: files 1, 2
 * and 4 count as three, and a stray iteration-099 fills in for a missing one.
 * Forced depth means every iteration from 1 to the cap ran once, so the set on
 * disk and the set the state log recorded both have to be exactly 1..cap.
 *
 * A repeated state record is not that failure. Two independent executor models
 * recorded every iteration twice, once by writing the state log directly and once
 * through the append gateway, so the contract this validator would enforce is one
 * the leaves already broke. Duplicates collapse to one record per iteration,
 * preferring the copy that carries the gateway's route-proof fields and the first
 * copy when neither does. A duplicate iteration file on disk stays a violation:
 * that is an extra artifact, not one artifact recorded twice.
 *
 * A log that names its iteration under another key is a different failure, and the
 * quieter one: those records collapse to nothing, so the set check below passes
 * vacuously and a lane with a full set of iteration files and not one usable record
 * is reported complete. Zero usable records is therefore a violation in its own
 * right — the state log has to prove the depth the artifact files suggest, and a log
 * that never numbered an iteration proves nothing about it.
 *
 * @param {Object} params - The sets to compare.
 * @param {number[]|null} params.diskNumbers - Iteration numbers on disk, or null to skip the disk check.
 * @param {Object[]} params.records - The lineage state log records.
 * @param {number} params.cap - The iteration cap.
 * @param {string|null} params.stateLogPath - The state log path named in a violation.
 * @returns {string|null} The violation, or null when both sets are exactly 1..cap.
 */
function forcedDepthIterationViolation({ diskNumbers, records, cap, stateLogPath }) {
  const expected = Array.from({ length: cap }, (_, index) => index + 1);
  const describe = (numbers) => (numbers.length === 0 ? 'none' : numbers.join(','));
  const unique = (numbers) => [...new Set(numbers)].sort((left, right) => left - right);
  const sameSet = (numbers) => {
    const set = unique(numbers);
    return set.length === expected.length && set.every((value, index) => value === expected[index]);
  };
  if (Array.isArray(diskNumbers)) {
    if (diskNumbers.length !== unique(diskNumbers).length) {
      return `duplicate iteration files on disk: ${describe(diskNumbers)}`;
    }
    if (!sameSet(diskNumbers)) {
      return `expected iteration files 1..${cap}, got ${describe(diskNumbers)}`;
    }
  }
  const stateLog = stateLogPath || 'the lineage state log';
  const iterationRecords = (records || []).filter((record) => record && record.type === 'iteration');
  const recorded = [...retainIterationRecords(records).keys()];
  if (recorded.length === 0) {
    return iterationRecords.length > 0
      ? `no usable iteration records in ${stateLog}: ${iterationRecords.length} iteration records carry no integer iteration`
      : `no usable iteration records in ${stateLog}: it holds no iteration record at all`;
  }
  if (!sameSet(recorded)) {
    return `expected state records for iterations 1..${cap}, got ${describe(unique(recorded))}`;
  }
  return null;
}

function findMissingLineageArtifacts(loopType, lineageDir) {
  return expectedLineageArtifactPaths(loopType, lineageDir)
    .filter((artifactPath) => !hasNonEmptyFile(artifactPath));
}

// A projection refusal comes after the event is durable; a provenance refusal
// comes before it, when the state log already holds a config row the ledger never
// produced. Either one means retrying the lineage replays the same refusal, and its
// record carries the code that names which one it was.
const GATEWAY_STATE_REFUSAL_PHASES = new Set(['projection', 'provenance']);

function readGatewayProjectionRefusal(lineageDir, attemptStartedAtIso) {
  const attemptStartedAtMs = Date.parse(attemptStartedAtIso);
  if (!Number.isFinite(attemptStartedAtMs)) return null;

  let lines;
  try {
    lines = fs.readFileSync(path.join(lineageDir, 'gateway-refusals.jsonl'), 'utf8').split(/\r?\n/);
  } catch {
    return null;
  }

  for (let index = lines.length - 1; index >= 0; index -= 1) {
    const line = lines[index].trim();
    if (!line) continue;

    let record;
    try {
      record = JSON.parse(line);
    } catch {
      continue;
    }

    const refusedAtMs = Date.parse(record?.at);
    if (
      GATEWAY_STATE_REFUSAL_PHASES.has(record?.phase)
      && Number.isFinite(refusedAtMs)
      && refusedAtMs >= attemptStartedAtMs
    ) {
      return record;
    }
  }
  return null;
}

// A throttled request rate and a spent allowance need different operator
// action, so the failure message names which one the provider reported.
function quotaRefusalLabel(quotaExhaustion) {
  return quotaExhaustion.kind === 'rate_limit' ? 'provider rate limited' : 'provider quota exhausted';
}

function attachGatewayProjectionRefusal(failure, record) {
  if (!record) return;
  failure.projectionRefused = true;
  if (record.code === UNATTRIBUTED_STATE_LOG_CODE) failure.unattributedStateLog = true;
  if (typeof record.code === 'string') failure.code = record.code;
  if (typeof record.reason === 'string') failure.reason = record.reason;
}

// The code the append gateway gives a state log whose rows its ledger never
// produced; the runner names a lineage that never reached the gateway the same way.
const UNATTRIBUTED_STATE_LOG_CODE = 'STATE_LOG_UNATTRIBUTED';

const LEDGER_DIR_BY_LOOP_TYPE = {
  research: 'deep-research-ledger',
  review: 'deep-review-ledger',
};

function countLineageLedgerFrames(loopType, lineageDir) {
  const ledgerName = LEDGER_DIR_BY_LOOP_TYPE[loopType];
  if (!ledgerName) return null;
  try {
    return fs.readdirSync(path.join(lineageDir, ledgerName, 'frames'))
      .filter((name) => name.endsWith('.frame'))
      .length;
  } catch {
    return 0;
  }
}

/**
 * Name a CLI lineage whose state log has rows while its ledger has none.
 *
 * The state log is a projection the append gateway rebuilds from the ledger,
 * so a lineage that ran the workflow leaves at least one ledger record behind
 * every state row. Rows with no ledger record were written straight to the
 * file, and the gateway itself never saw the run, so no refusal record exists
 * to explain it.
 */
function findUnledgeredStateLog({ loopType, lineageDir, stateRead }) {
  if (!stateRead || !stateRead.statePath || stateRead.missing) return null;
  const frames = countLineageLedgerFrames(loopType, lineageDir);
  if (frames === null || frames > 0) return null;
  const rowCount = stateRead.records.length;
  const rows = stateRead.parseError ? 'rows' : `${rowCount} row${rowCount === 1 ? '' : 's'}`;
  return `${path.basename(stateRead.statePath)} holds ${rows} but ${LEDGER_DIR_BY_LOOP_TYPE[loopType]} `
    + 'holds no records: the lineage wrote its state log without the append gateway';
}

// The ledger event the append gateway writes for one finished iteration. A state
// row of type `iteration` is the projection of exactly this event.
const ITERATION_EVENT_TYPE_BY_LOOP_TYPE = {
  research: 'deep-research.ledger.iteration-completed',
  review: 'deep-review.ledger.iteration-recorded',
};

// Row fields that name the run a row belongs to. `run` is left out on purpose: both
// loops use it as the iteration counter, so it never names a session.
const RECORD_IDENTITY_FIELDS = ['sessionId', 'runId'];

// The scope fields a ledger event names its run by. A research event's lineageId may
// name the root run as its parent, so it is not an identity claim about this lane.
const FRAME_IDENTITY_FIELDS = ['runId', 'sessionId'];

const MAX_ADMISSION_VALUE_LENGTH = 120;

const GENESIS_RECORD_HASH = '0'.repeat(64);

function canonicalFrameJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalFrameJson).join(',')}]`;
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  const members = Object.keys(value)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${canonicalFrameJson(value[key])}`);
  return `{${members.join(',')}}`;
}

/**
 * Decode every ledger frame of a lineage into the event it carries.
 *
 * A frame whose file or event bytes cannot be read comes back with `event: null`,
 * so it is never counted as backing a state row. A frame counts as backing only
 * when the writer's chain vouches for it: its sequence continues the previous
 * frame, its prev_record_hash matches the previous record_hash, and its
 * record_hash matches the canonical frame bytes. Once a frame breaks the chain,
 * every later frame is rejected too because the chain can no longer be trusted.
 *
 * @param {string} loopType - The loop type, research or review.
 * @param {string} lineageDir - The lineage directory.
 * @returns {{name:string, event:Object|null}[]} One entry per frame file, in sequence order.
 */
function readLineageLedgerEvents(loopType, lineageDir) {
  const ledgerName = LEDGER_DIR_BY_LOOP_TYPE[loopType];
  if (!ledgerName) return [];
  const framesDir = path.join(lineageDir, ledgerName, 'frames');
  let names;
  try {
    names = fs.readdirSync(framesDir).filter((name) => name.endsWith('.frame')).sort();
  } catch {
    return [];
  }
  let previousSequence = 0;
  let previousHash = GENESIS_RECORD_HASH;
  let chainIntact = true;
  return names.map((name) => {
    let frame;
    try {
      frame = JSON.parse(fs.readFileSync(path.join(framesDir, name), 'utf8'));
    } catch {
      chainIntact = false;
      return { name, event: null };
    }
    if (chainIntact) {
      const hashInput = { ...frame };
      delete hashInput.record_hash;
      const recomputedHash = createHash('sha256')
        .update(canonicalFrameJson(hashInput), 'utf8')
        .digest('hex');
      if (
        frame.sequence !== previousSequence + 1
        || frame.prev_record_hash !== previousHash
        || frame.record_hash !== recomputedHash
      ) {
        chainIntact = false;
      } else {
        previousSequence = frame.sequence;
        previousHash = frame.record_hash;
      }
    }
    if (!chainIntact) return { name, event: null };
    try {
      const event = JSON.parse(Buffer.from(frame.canonical_event_bytes, 'base64').toString('utf8'));
      return { name, event: isRecord(event) ? event : null };
    } catch {
      return { name, event: null };
    }
  });
}

// A research event scopes its iteration directly; a review event carries the whole
// projected row, iteration included, as its data.
function frameIteration(event) {
  const scope = event?.payload?.scope;
  if (Number.isInteger(scope?.iteration)) return scope.iteration;
  const projected = event?.payload?.data?.record;
  return Number.isInteger(projected?.iteration) ? projected.iteration : null;
}

function frameSessionMismatch(event, sessionId) {
  const scope = event?.payload?.scope;
  if (!isRecord(scope)) return null;
  const field = FRAME_IDENTITY_FIELDS.find((name) => typeof scope[name] === 'string' && scope[name] !== sessionId);
  return field ? { field, value: scope[field] } : null;
}

/**
 * Count, per iteration, the iteration events in a lineage's ledger that name this lane's session.
 *
 * Counts per iteration replace the lineage-wide frame count as the proof that a state
 * row came through the append gateway: one genuine frame no longer vouches for rows
 * of other iterations written straight to the file.
 *
 * @param {string} loopType - The loop type, research or review.
 * @param {{name:string, event:Object|null}[]} frames - The decoded ledger frames.
 * @param {string} sessionId - The session id the runner dispatched this lane under.
 * @returns {Map<number, {name:string, event:Object}[]>} The bound frames for each iteration.
 */
function countIterationFrames(loopType, frames, sessionId) {
  const eventType = ITERATION_EVENT_TYPE_BY_LOOP_TYPE[loopType];
  const bound = new Map();
  for (const frame of frames || []) {
    if (!frame.event || frame.event.event_type !== eventType) continue;
    if (frameSessionMismatch(frame.event, sessionId)) continue;
    const iteration = frameIteration(frame.event);
    if (iteration === null) continue;
    bound.set(iteration, [...(bound.get(iteration) || []), frame]);
  }
  return bound;
}

// The field a frame's payload breaks, or null when the event's field rules accept it.
function frameFieldFailure(schema, event) {
  try {
    schema.registry.validatePayload(event.event_type, event.event_version, event.payload);
    return null;
  } catch (error) {
    const named = error?.details?.field;
    if (typeof named === 'string') return named;
    const stem = event?.payload?.stem;
    const data = event?.payload?.data;
    const mistyped = typeof schema.findMistypedField === 'function' && isRecord(data)
      ? schema.findMistypedField(stem, data)
      : null;
    return mistyped ? `data.${mistyped}` : 'payload';
  }
}

function recordEventName(record) {
  if (record.type === 'event' && typeof record.event === 'string') return record.event;
  return typeof record.type === 'string' ? record.type : 'untyped row';
}

function admissionValue(value) {
  const text = String(redactProviderText(value));
  return text.length > MAX_ADMISSION_VALUE_LENGTH ? `${text.slice(0, MAX_ADMISSION_VALUE_LENGTH)}...` : text;
}

/**
 * Admit a lane's state-log rows, or name the first one that fails.
 *
 * The state log is a projection, so its rows are judged through what stands behind
 * them. A row that names a run must name the session the runner dispatched this lane
 * under. Every iteration row must have an iteration event in this lineage's ledger
 * that names the same session, and that event must pass the field rules its mode's
 * ledger schema declares. A row written straight to the file fails the second rule,
 * and a row another run wrote fails the first.
 *
 * @param {Object[]} records - The lane's parsed state-log rows.
 * @param {Object} params - Inputs.
 * @param {string} params.loopType - The loop type, research or review.
 * @param {string} params.sessionId - The session id the runner dispatched this lane under.
 * @param {{name:string, event:Object|null}[]} params.frames - The decoded ledger frames.
 * @param {{registry:Object, findMistypedField:Function|null}} params.schema - The mode's ledger schema.
 * @returns {{event:string, field:string, detail:string}|null} The first failure, or null when every row is admitted.
 */
function admitLineageRecords(records, { loopType, sessionId, frames, schema }) {
  const eventType = ITERATION_EVENT_TYPE_BY_LOOP_TYPE[loopType];
  if (!eventType || !schema || typeof sessionId !== 'string' || sessionId === '') return null;

  for (const [index, record] of (records || []).entries()) {
    if (!isRecord(record)) continue;
    const field = RECORD_IDENTITY_FIELDS.find((name) => typeof record[name] === 'string' && record[name] !== sessionId);
    if (!field) continue;
    const event = recordEventName(record);
    return {
      event,
      field,
      detail: `state row ${index + 1} (${event}) names ${field} ${admissionValue(record[field])}, `
        + `not this lane's session ${sessionId}`,
    };
  }

  const bound = countIterationFrames(loopType, frames, sessionId);
  for (const iteration of [...retainIterationRecords(records).keys()].sort((left, right) => left - right)) {
    const backing = bound.get(iteration) || [];
    if (backing.length === 0) {
      return {
        event: eventType,
        field: 'iteration',
        detail: `iteration ${iteration} has no ${eventType} event for session ${sessionId} in `
          + `${LEDGER_DIR_BY_LOOP_TYPE[loopType]}: the row was not written through the append gateway`,
      };
    }
    for (const frame of backing) {
      const field = frameFieldFailure(schema, frame.event);
      if (field) {
        return {
          event: eventType,
          field,
          detail: `iteration ${iteration} event ${frame.name} (${eventType}) fails its field rules at ${field}`,
        };
      }
    }
  }
  return null;
}

/**
 * Load the field rules of both mode ledger schemas, the same modules the append gateway validates writes with.
 *
 * @returns {Promise<Object<string, {registry:Object, findMistypedField:Function|null}>>} The schema per loop type.
 */
async function loadLedgerSchemas() {
  const research = await import('../lib/deep-research-ledger-schema/deep-research-ledger-schema.ts');
  const review = await import('../lib/deep-review-ledger-schema/index.ts');
  return {
    research: {
      registry: research.createDeepResearchEventRegistry(),
      findMistypedField: research.findMistypedDeepResearchField,
    },
    review: { registry: review.createDeepReviewEventRegistry(), findMistypedField: null },
  };
}

function findMissingLineageStateLog(loopType, lineageDir) {
  const stateLogPath = requiredLineageStateLogPath(loopType, lineageDir);
  if (stateLogPath && !hasNonEmptyFile(stateLogPath)) {
    return stateLogPath;
  }
  return null;
}

function parseJsonlRecords(filePath) {
  const text = fs.readFileSync(filePath, 'utf8');
  return text
    .split(/\r?\n/)
    .filter((line) => line.trim() !== '')
    .map((line) => JSON.parse(line));
}

function lineageStateLogName(loopType) {
  return STATE_LOG_BY_LOOP_TYPE[loopType] || null;
}

function readLineageStateRecords(loopType, lineageDir) {
  const stateLogName = lineageStateLogName(loopType);
  if (!stateLogName) {
    return { statePath: null, records: [], missing: true, parseError: null };
  }
  const statePath = path.join(lineageDir, stateLogName);
  if (!hasNonEmptyFile(statePath)) {
    return { statePath, records: [], missing: true, parseError: null };
  }
  try {
    return { statePath, records: parseJsonlRecords(statePath), missing: false, parseError: null };
  } catch (error) {
    return {
      statePath,
      records: [],
      missing: false,
      parseError: error instanceof Error ? error.message : String(error),
    };
  }
}

// Registry file a settled lineage is expected to have written, per loop type. Research also
// has a compatibility name the merge reads, so either name counts as the lane's registry.
const LINEAGE_REGISTRY_FILES = {
  research: ['findings-registry.json', 'deep-research-findings-registry.json'],
  review: ['deep-review-findings-registry.json'],
};

// The findings field each loop type's registry aggregates. Research collects `keyFindings`;
// review collects `openFindings`, so reading one loop's field for the other would report every
// lane that did register findings as empty.
const LINEAGE_REGISTRY_FINDINGS_FIELDS = {
  research: 'keyFindings',
  review: 'openFindings',
};

// Count the finding rows a lane recorded across its delta files. Rows other than findings are
// ignored: only findings are what the registry exists to aggregate.
function countDeltaFindingRecords(lineageDir) {
  const deltaDir = path.join(lineageDir, 'deltas');
  let fileNames;
  try {
    fileNames = fs.readdirSync(deltaDir).filter((name) => /^iter-\d+\.jsonl$/.test(name));
  } catch {
    return 0;
  }

  let count = 0;
  for (const fileName of fileNames) {
    let records;
    try {
      records = parseJsonlRecords(path.join(deltaDir, fileName));
    } catch {
      // A malformed delta is surfaced by the reducer's own corruption path; this advisory
      // counts only the rows readable here.
      continue;
    }
    for (const record of records) {
      if (record && typeof record === 'object' && record.type === 'finding') {
        count += 1;
      }
    }
  }
  return count;
}

function hasLineageRegisteredFindings(loopType, lineageDir) {
  const findingsField = LINEAGE_REGISTRY_FINDINGS_FIELDS[loopType];
  for (const registryName of LINEAGE_REGISTRY_FILES[loopType] ?? []) {
    const registryPath = path.join(lineageDir, registryName);
    if (!hasNonEmptyFile(registryPath)) {
      continue;
    }
    try {
      const registry = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
      if (findingsField && hasNonEmptyArrayField(registry?.[findingsField])) {
        return true;
      }
    } catch {
      // An unreadable registry cannot evidence findings; the delta count still decides.
    }
  }
  return false;
}

/**
 * The warning payload for a lane that fulfilled with fragments the merge cannot aggregate,
 * or null when the lane either recorded no findings or registered some.
 *
 * @param {string} loopType - The fan-out loop type.
 * @param {string} lineageDir - The lineage's artifact directory.
 * @returns {{delta_finding_count:number}|null} The delta finding count, or null.
 */
function findEmptyLineageRegistry(loopType, lineageDir) {
  const deltaFindingCount = countDeltaFindingRecords(lineageDir);
  if (deltaFindingCount === 0 || hasLineageRegisteredFindings(loopType, lineageDir)) {
    return null;
  }
  return { delta_finding_count: deltaFindingCount };
}

// The rows the containment guard writes about a lane when it has something to report. A git
// contention row is one of them: that snapshot read nothing, so its silence clears no path.
const CONTAINMENT_REPORT_EVENTS = new Set([
  'containment_contested', 'containment_advisory', 'containment_violation', 'containment_git_contention',
]);

/**
 * Whether the guard reported nothing about a lane in any attempt the status ledger holds.
 *
 * The ledger is read rather than the closing attempt's own result, because a retry can pass
 * clean after an earlier attempt was contested. A lane without a single row was not read, which
 * proves nothing, so it does not count as clean.
 *
 * @param {Array<Object>} records - Rows read from the run's orchestration-status.log.
 * @param {string} label - The lineage's label.
 * @returns {boolean} True when the lane has rows and none of them is a containment report.
 */
function hasCleanContainment(records, label) {
  const rows = records.filter((record) => isRecord(record) && record.label === label);
  return rows.length > 0 && !rows.some((record) => CONTAINMENT_REPORT_EVENTS.has(record.event));
}

// How long the closing of one lane may block the runner while its copies are compared. One capture
// holds at most 64 MiB, which reads in well under a second even on a busy machine. Thousands of
// small files or a stalled disk can take longer, and then keeping the copies costs only space.
const BASELINE_COMPARE_BUDGET_MS = 2_000;

/**
 * Why a lane's pre-dispatch byte copies must stay, or null when the tree still holds each of them.
 *
 * The guard compares git status before and after, so a path the lane restored or committed reads
 * as clean and is reported nowhere, and a status git could not produce reads as clean everywhere.
 * The copy is then the only one left of what an operator had not committed. The bytes on disk
 * settle it without git: every copy must stand in the tree as a real file with the same bytes,
 * reached through real folders. The walk stops at the first copy that does not. A `.later` folder
 * holds the other bytes a retry found at a path, and one tree cannot hold both.
 *
 * @param {string} baselineDir - The lane's `containment/baseline` folder.
 * @param {string} repoRoot - The tree the copies were taken from, whose paths they mirror.
 * @param {number} [budgetMs] - How long the comparison may take before the copies are kept.
 * @returns {string|null} The reason to keep the copies, or null when they may be removed.
 */
function baselineKeepReason(baselineDir, repoRoot, budgetMs = BASELINE_COMPARE_BUDGET_MS) {
  const deadline = Date.now() + budgetMs;
  const compare = (treeRoot, relativePath) => {
    if (Date.now() >= deadline) return `comparing them with the tree took longer than ${budgetMs} ms`;
    const named = relativePath || '.';
    const copyPath = path.join(baselineDir, relativePath);
    const treePath = path.join(treeRoot, relativePath);
    const copy = fs.lstatSync(copyPath);
    if (!copy.isDirectory() && !copy.isFile()) return `the copy of ${named} is not a real file or folder`;
    const current = fs.lstatSync(treePath, { throwIfNoEntry: false });
    if (!current) return `${named} is gone from the tree`;
    if (copy.isDirectory()) {
      if (!current.isDirectory()) return `${named} is no longer a folder in the tree`;
      const names = fs.readdirSync(copyPath);
      if (relativePath === '' && names.includes('.later')) {
        return 'a later attempt found other bytes than the first one copied, and stored them under .later';
      }
      for (const name of names) {
        const reason = compare(treeRoot, path.join(relativePath, name));
        if (reason !== null) return reason;
      }
      return null;
    }
    if (!current.isFile()) return `${named} is no longer a regular file in the tree`;
    // The size first, so a file that has grown far past the capture limit is never read.
    if (current.size !== copy.size || !fs.readFileSync(treePath).equals(fs.readFileSync(copyPath))) {
      return `${named} holds other bytes in the tree`;
    }
    return null;
  };
  try {
    // The capture resolved the root too, so a checkout reached through a link is the same tree.
    return compare(fs.realpathSync(repoRoot), '');
  } catch (error) {
    return `they could not be compared with the tree: ${error instanceof Error ? error.message : String(error)}`;
  }
}

/**
 * Remove a lane's pre-dispatch byte copies when the tree still holds every one of them, and leave
 * the rest of its containment folder.
 *
 * The copies are written through real folders only, so a `containment` that is a link holds none
 * of them and is left alone rather than followed out of the lineage directory.
 *
 * @param {string} lineageDir - The lineage's artifact directory.
 * @param {string} repoRoot - The tree the copies were taken from.
 * @returns {string|null} Why the copies were kept, or null when none are left.
 */
function removeContainmentBaseline(lineageDir, repoRoot) {
  const containmentDir = path.join(lineageDir, 'containment');
  const baselineDir = path.join(containmentDir, 'baseline');
  try {
    const stat = fs.lstatSync(containmentDir, { throwIfNoEntry: false });
    if (!stat || !stat.isDirectory()) return null;
    if (!fs.lstatSync(baselineDir, { throwIfNoEntry: false })) return null;
    const keepReason = baselineKeepReason(baselineDir, repoRoot);
    if (keepReason !== null) return keepReason;
    fs.rmSync(baselineDir, { recursive: true, force: true });
    return null;
  } catch (error) {
    return `they could not be removed: ${error instanceof Error ? error.message : String(error)}`;
  }
}

/**
 * A lineage's synthesis stopReason is written by its model and cannot be held to an exact
 * spelling. The iteration-count check above already proves the lineage ran every iteration,
 * so this only needs to confirm the reason belongs to the max-iterations family (e.g.
 * "maxIterationsReached", "max-iterations (10/10)") and is not a genuinely different outcome
 * such as convergence, a manual stop, or an error.
 *
 * @param {*} stopReason - The synthesis record's stopReason.
 * @returns {boolean} True when the letters of the reason start with `maxiteration`.
 */
function isMaxIterationsStopReason(stopReason) {
  if (typeof stopReason !== 'string') return false;
  return stopReason.toLowerCase().replace(/[^a-z]/g, '').startsWith('maxiteration');
}

// A synthesis record under any of the names producers have actually written. The
// contract asks for `synthesis_complete`; the variants below were all observed in
// real runs, so matching only the contract name fails lineages that complied in
// substance. An explicit `synthesis_incomplete` is excluded — that one is a
// producer correctly reporting it did not finish.
const SYNTHESIS_EVENT_NAMES = new Set(['synthesis_complete', 'phase_synthesis_complete', 'synthesis']);

// The state-log row that proves a lineage reached a legal stop. A review loop runs its
// terminal gates on every path into synthesis, so that row and not a synthesis row is the
// stop; a synthesis row alone can be written by a lineage that skipped every stop gate.
// The research loop has no gate step: its closeout records a synthesis row carrying the stop
// reason once the loop has stopped, on a cap stop and a converged stop alike. A
// `synthesis_incomplete` row is the closeout reporting the synthesis failed its invariants,
// so it proves a stop but not a finished lineage.
const TERMINAL_STOP_EVENTS_BY_LOOP_TYPE = {
  research: [...SYNTHESIS_EVENT_NAMES],
  review: ['terminal_gates'],
};

// Research writes no stop-check row, so its closeout row is the only stop evidence: it must
// name a stop reason from the frozen enum the workflow writes, and a cap stop must have run
// to the cap in the lineage's own config. A review stop is proved by its gate row instead.
const RESEARCH_STOP_REASONS = Object.freeze(Object.values(STOP_REASONS));

function shellQuoteArg(value) {
  const text = String(value);
  return /^[A-Za-z0-9_/.,:=@%+-]+$/.test(text) ? text : `'${text.replace(/'/g, `'\\''`)}'`;
}

// The command that reruns one lineage of this run against the same matrix: the run's own
// argv with any earlier --only-lineage pair replaced, so the lineage keeps its budget share.
// Path values are resolved against this process's cwd, so the command runs from any directory.
const RERUN_PATH_FLAGS = new Set(['baseArtifactDir', ...Object.keys(TEXT_FILE_FLAGS)]);

/** Builds the shell-quoted command that reruns only the named lineage, with the original flags kept and their path values made absolute. */
function rerunCommandFor(label, argv = process.argv.slice(2)) {
  const kept = [];
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === '--only-lineage') {
      if (argv[index + 1] !== undefined && !argv[index + 1].startsWith('--')) index += 1;
      continue;
    }
    kept.push(argv[index]);
    const flag = argv[index].startsWith('--') ? argv[index].slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase()) : null;
    const value = argv[index + 1];
    if (flag && RERUN_PATH_FLAGS.has(flag) && value !== undefined && !value.startsWith('--')) {
      kept.push(path.resolve(value));
      index += 1;
    }
  }
  return [process.execPath, __filename, ...kept, '--only-lineage', label].map(shellQuoteArg).join(' ');
}

// One row per lineage so a reader sees which lineage failed and how to rerun it alone. A
// succeeded or skipped lineage gets no rerun command: a rerun would skip it as finished.
// Nor does a failed lineage whose config is complete: the workflow halts at its
// completed-session check in that folder, so the folder must be archived before a rerun.
function buildLineageOutcomes(results, { loopType, lineagesDir, argv } = {}) {
  return results.filter(Boolean).map((result) => {
    if (result.status === 'fulfilled') {
      const output = result.output || {};
      return {
        label: result.label,
        status: output.skipped === true ? 'skipped_complete' : 'succeeded',
        failure_class: null,
        exit_code: Number.isInteger(output.exitCode) ? output.exitCode : null,
        rerun_command: null,
      };
    }
    const error = result.error || {};
    const outcome = {
      label: result.label,
      status: 'failed',
      failure_class: typeof error.failure_class === 'string' ? error.failure_class : 'exit',
      exit_code: Number.isInteger(error.exit_code) ? error.exit_code : null,
      rerun_command: rerunCommandFor(result.label, argv),
    };
    const lineageDir = lineagesDir ? path.join(lineagesDir, result.label) : null;
    if (lineageDir && lineageConfigStatus(loopType, lineageDir) === 'complete') {
      outcome.rerun_note = `archive ${lineageDir} first: its config is complete, so a rerun in place `
        + `cannot run it again; then rerun it with ${outcome.rerun_command}`;
      outcome.rerun_command = null;
    }
    return outcome;
  });
}

/**
 * Read back the settled result of each named lineage from the run's status ledger.
 *
 * A rerun of one lineage settles only that one, while the merge distrusts every lineage the
 * summary does not list, so the summary takes the others from here. A lineage whose last
 * attempt never settled, because it was stopped, orphaned or is waiting for a retry, has no
 * result to report and is left out. So is a succeeded lineage whose folder was archived, because
 * its results are gone. A failed one keeps its row, so archiving a folder never hides a failure.
 *
 * @param {Array<Object>} records - Rows read from the run's orchestration-status.log.
 * @param {string[]} labels - The lineages to report, in the order their rows should appear.
 * @param {string} lineagesDir - The folder that holds one folder per lineage.
 * @returns {Array<Object>} Results in the shape the pool settles, without a lineage's output.
 */
function settledResultsFromLedger(records, labels, lineagesDir) {
  const settled = new Map();
  const skipped = new Set();
  for (const row of records) {
    if (!isRecord(row) || typeof row.label !== 'string') continue;
    const { label, event } = row;
    if (event === 'skipped_complete') {
      skipped.add(label);
    } else if (event === 'completed') {
      const advisory = row.containment_advisory === true ? { status: CONTAINMENT_ADVISORY_STATUS } : {};
      settled.set(label, { label, status: 'fulfilled', output: { skipped: skipped.has(label), ...advisory } });
    } else if (event === 'failed' && row.terminal !== false) {
      settled.set(label, { label, status: 'rejected', error: isRecord(row.error) ? row.error : {} });
    } else if (['started', 'stopped', 'failed', 'preempted', 'orphan_requeued'].includes(event)) {
      settled.delete(label);
      skipped.delete(label);
    }
  }
  return labels.map((label) => settled.get(label)).filter((result) => (
    result && (result.status !== 'fulfilled' || fs.existsSync(path.join(lineagesDir, result.label)))
  ));
}

function lineageConfigStatus(loopType, lineageDir) {
  const configName = LINEAGE_CONFIG_BY_LOOP_TYPE[loopType];
  if (!configName) return null;
  try {
    const config = JSON.parse(fs.readFileSync(path.join(lineageDir, configName), 'utf8'));
    return config && typeof config.status === 'string' ? config.status : null;
  } catch {
    return null;
  }
}

/**
 * Record in a lineage's own config that the runner accepted it as complete.
 *
 * A model writes that config and often leaves its first status in place. A rerun skips only a
 * lineage whose config says complete, so without this a finished lineage would run again.
 * Call it only once every completion check has passed. A lineage without a readable config is
 * left as it is.
 *
 * @param {string} loopType - `review` or `research`.
 * @param {string} lineageDir - The lineage's artifact directory.
 * @returns {string|null} Why the status could not be written, or null when nothing is wrong.
 */
function markLineageConfigComplete(loopType, lineageDir) {
  const configPath = path.join(lineageDir, LINEAGE_CONFIG_BY_LOOP_TYPE[loopType]);
  const config = readJsonRecord(configPath);
  if (!config || config.status === 'complete') return null;
  try {
    atomicWriteJson(configPath, { ...config, status: 'complete' });
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

/**
 * The stop evidence a lineage of this loop type must leave to count as complete.
 *
 * @param {string} loopType - `review` or `research`.
 * @param {string} lineageDir - The lineage's artifact directory.
 * @returns {{terminalEvents:string[]|undefined, stopReasons?:string[], iterationCap?:number|null}}
 *   The terminal events, plus for research the allowed stop reasons and the config's iteration cap.
 */
function lineageCompletionPolicy(loopType, lineageDir) {
  const terminalEvents = TERMINAL_STOP_EVENTS_BY_LOOP_TYPE[loopType];
  if (loopType !== 'research') return { terminalEvents };
  let iterationCap = null;
  try {
    const config = JSON.parse(fs.readFileSync(path.join(lineageDir, LINEAGE_CONFIG_BY_LOOP_TYPE.research), 'utf8'));
    if (Number.isInteger(config && config.maxIterations) && config.maxIterations > 0) iterationCap = config.maxIterations;
  } catch {
    // No readable config leaves the cap unknown, which fails a cap stop rather than passing it.
  }
  return { terminalEvents, stopReasons: RESEARCH_STOP_REASONS, iterationCap };
}

// Claude Code in print mode refuses every tool call that needs an approval, and still exits
// 0, so a lineage below bypassPermissions cannot run the append gateway or the reducer.
function claudePermissionHint(lineage, resolvedPermission) {
  if (lineage.kind !== 'cli-claude-code' || resolvedPermission === 'bypassPermissions') return null;
  return `cli-claude-code lineage ${lineage.label} runs under --permission-mode ${resolvedPermission}, `
    + 'which cannot run Bash non-interactively, so it cannot record state; add '
    + '--sandbox-mode=danger-full-access to its --executor group (sandboxMode "danger-full-access" '
    + 'in an --executors matrix)';
}

function findSynthesisRecord(records) {
  return [...records].reverse().find((record) => record
    && record.type === 'event'
    && typeof record.event === 'string'
    && SYNTHESIS_EVENT_NAMES.has(record.event));
}

/**
 * Decide completion from the artifacts a lineage left behind, for the case where
 * no synthesis event can be recognised.
 *
 * The report and the per-iteration files are produced by the work itself rather
 * than asserted about it, so they are the stronger evidence of the two. The
 * iteration count must still meet the cap: a lineage that stopped early is
 * genuinely a policy violation, not a naming mishap.
 *
 * Without a forced depth there is no cap to meet, so one recorded iteration beside the report
 * is enough: a lineage that converged early stopped legally.
 *
 * @param {Object} params - Validation inputs.
 * @returns {{complete: boolean, reason: string}} Verdict and, when incomplete, why.
 */
function completionFromArtifacts({ lineageDir, lineage, records, loopType, forcedDepth = true }) {
  if (!lineageDir) return { complete: false, reason: 'no lineage artifact directory to check' };
  const dir = lineageDir;

  // The terminal report artifact differs by loop type: a research lineage leaves research.md,
  // a review lineage leaves review-report.md. Research also never emits a review-style
  // synthesis event (its terminal event is maxIterationsReached), so this artifact check is
  // the authoritative completion signal for a forced-depth research run.
  const reportName = loopType === 'research' ? 'research.md' : 'review-report.md';
  const reportPath = path.join(dir, reportName);
  if (!fs.existsSync(reportPath)) return { complete: false, reason: `no ${reportName} on disk` };

  const diskNumbers = iterationNumbersOnDisk(dir);
  const recordCount = records.filter((r) => r && r.type === 'iteration').length;
  const observed = Math.max(diskNumbers.length, recordCount);
  if (!forcedDepth) {
    return observed > 0 ? { complete: true, reason: '' } : { complete: false, reason: 'no iteration on disk' };
  }
  if (observed < lineage.iterations) {
    return { complete: false, reason: `only ${observed} of ${lineage.iterations} iterations on disk` };
  }
  const violation = forcedDepthIterationViolation({
    diskNumbers: diskNumbers.length > 0 ? diskNumbers : null,
    records,
    cap: lineage.iterations,
    stateLogPath: requiredLineageStateLogPath(loopType, dir),
  });
  if (violation) return { complete: false, reason: violation };
  return { complete: true, reason: '' };
}

/**
 * Why a lineage is already finished and needs no new attempt, or null when it should run.
 *
 * A finished lineage re-dispatched under its label would start a new session, halt at the
 * workflow's completed-session check without recording a stop, and fail the post-attempt
 * completion check. So the runner skips it. A lineage that recorded a terminal stop row must
 * pass the same stop-reason and cap checks the post-attempt check applies to that row, or a
 * lineage that run rejected would be skipped as finished on its rerun. Only an older lineage
 * with no terminal row is judged more loosely: it finished before that row was demanded, and
 * its config and artifacts are the evidence it ran to a stop.
 */
function finishedLineageSkipReason({ loopType, lineageDir, lineage, stopPolicy }) {
  if (lineageConfigStatus(loopType, lineageDir) !== 'complete') return null;
  const stateRead = readLineageStateRecords(loopType, lineageDir);
  if (stateRead.parseError) return null;
  const evidence = completionFromArtifacts({
    lineageDir,
    lineage,
    records: stateRead.records,
    loopType,
    forcedDepth: stopPolicy === 'max-iterations',
  });
  if (!evidence.complete) return null;
  const { checkLineageStopEvidence } = require('../lib/deep-loop/lineage-timestamp-window.ts');
  const stop = checkLineageStopEvidence(stateRead.records, lineageCompletionPolicy(loopType, lineageDir));
  if (!stop.complete && stop.failure !== 'no_terminal_event') return null;
  return `${LINEAGE_CONFIG_BY_LOOP_TYPE[loopType]} is complete and its artifacts are on disk`;
}

// A lineage can stop legally, close out and write its report, then hang without exiting:
// the runner settles a lineage only on process close, so one such lineage held a slot for
// thirty minutes and was then killed by hand and marked failed. A finished lineage is reaped
// once every completion check passes for this attempt and its artifacts stay unchanged
// through the grace window. Silence, a stall warning or an idle queue never count.
const LINEAGE_REAP_GRACE_MS = 120_000;
const LINEAGE_REAP_POLL_MS = 15_000;
// A reaped child that ignores SIGTERM this long gets SIGKILL, so the slot still frees.
const LINEAGE_REAP_KILL_AFTER_MS = 10_000;

function lastSynthesisOutcome(records) {
  const last = [...records].reverse().find((record) => record
    && record.type === 'event'
    && typeof record.event === 'string'
    && (SYNTHESIS_EVENT_NAMES.has(record.event) || record.event === 'synthesis_incomplete'));
  return last || null;
}

/**
 * Whether a still-running lineage has finished in this attempt and may be reaped.
 *
 * Every check is bound to this attempt's window, so a report or a stop row an earlier
 * attempt left behind never makes a live lineage look finished. The signature lets the
 * caller require the artifacts to stay unchanged through the grace window, so a lineage
 * still writing its synthesis is never cut off.
 *
 * @param {Object} params - Readiness inputs.
 * @param {string} params.loopType - `review` or `research`.
 * @param {string} params.lineageDir - The lineage's artifact directory.
 * @param {string} params.windowStartIso - When this attempt started.
 * @param {string} params.nowIso - The time of this check.
 * @param {Function} params.checkCompletion - The post-attempt completion check.
 * @returns {{ready: boolean, reason: string, signature: string|null}} The verdict.
 */
function lineageReapReadiness({ loopType, lineageDir, windowStartIso, nowIso, checkCompletion }) {
  const notReady = (reason) => ({ ready: false, reason, signature: null });
  if (lineageConfigStatus(loopType, lineageDir) !== 'complete') return notReady('config is not complete');
  const stateRead = readLineageStateRecords(loopType, lineageDir);
  if (stateRead.missing || stateRead.parseError) return notReady('state log is missing or unreadable');
  const completion = checkCompletion(stateRead.records, {
    ...lineageCompletionPolicy(loopType, lineageDir),
    windowStart: windowStartIso,
    windowEnd: nowIso,
  });
  if (!completion.complete) return notReady(`no legal stop in this attempt: ${completion.detail}`);
  const windowStartMs = Date.parse(windowStartIso);
  const synthesis = lastSynthesisOutcome(stateRead.records);
  if (!synthesis || synthesis.event === 'synthesis_incomplete') return notReady('synthesis is not complete');
  const synthesisMs = Date.parse(synthesis.timestamp);
  if (!Number.isFinite(synthesisMs) || synthesisMs < windowStartMs) return notReady('synthesis row predates this attempt');
  for (const artifactPath of expectedLineageArtifactPaths(loopType, lineageDir)) {
    if (!hasNonEmptyFile(artifactPath)) return notReady(`${path.basename(artifactPath)} is missing`);
    if (fs.statSync(artifactPath).mtimeMs < windowStartMs) return notReady(`${path.basename(artifactPath)} predates this attempt`);
  }
  return { ready: true, reason: '', signature: JSON.stringify(computeLineageArtifactSignature(lineageDir)) };
}

const FINISHED_LINEAGE_MISMATCH_REASON = 'finished_lineage_mismatch';

/**
 * Compose the refusal of a run whose finished lineages belong to another topic or executor.
 *
 * The ways out come before the recorded values, so a long topic cannot push them out of a
 * clipped line, and they are said once however many lineages differ.
 *
 * @param {Object} params - Message inputs.
 * @param {string} params.loopType - `review` or `research`, which names the workflow command.
 * @param {Array<{reason:string, values:string}>} params.mismatches - One entry per lineage.
 * @param {string[]} params.openLabels - The matrix lineages that have not finished.
 * @returns {string} The refusal.
 */
function finishedLineageRefusal({ loopType, mismatches, openLabels }) {
  const sameRun = openLabels.length > 0
    ? `run this command with --only-lineage LABEL, once for each open lineage: ${openLabels.join(', ')}`
    : 'nothing is left to run, because every lineage has finished';
  return `fan-out refused (${FINISHED_LINEAGE_MISMATCH_REASON}): ${mismatches.map(({ reason }) => reason).join('; ')}. `
    + 'Nothing was started, because a finished folder is never run again. '
    + `If this is the same run, ${sameRun}. `
    + `If it is a new one, start /deep:${loopType} again with --restart, which archives this packet and starts a fresh session. `
    + 'To stop a run that is still going, run this command with --stop. '
    + `Differences: ${mismatches.map(({ values }) => values).join('; ')}`;
}

// The recorded executor fields a finished lineage must share with this run's build of it. The
// executable path and version are left out: a CLI upgrade changes them without changing the
// executor, and refusing on that would force a restart that archives the whole packet.
const FINISHED_LINEAGE_EXECUTOR_FIELDS = Object.freeze([
  'kind', 'model', 'reasoningEffort', 'serviceTier', 'sandboxMode', 'permissionMode', 'webSearch',
]);

// The sandbox mode a lineage asked for. A builder that runs another mode reports that one and keeps
// the request beside it, and the report can change while the command does not, so a finished
// lineage is matched on the request.
function requestedSandboxMode(config) {
  return config.sandboxWidenedFrom ?? config.sandboxNarrowedFrom ?? config.sandboxMode;
}

function readJsonRecord(filePath) {
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function collapseBindingText(value) {
  return typeof value === 'string' ? value.replace(REVIEW_FOCUS_CONTROL_PATTERN, ' ').replace(/\s+/g, ' ').trim() : '';
}

/**
 * Whether the runner recorded a lineage under another topic or target than this run's.
 *
 * Only the runner's own record counts. A config may hold a topic its model shortened, so a
 * lineage without the record is not judged.
 *
 * @param {string} lineageDir - The lineage's artifact directory.
 * @param {string} binding - This run's topic or review target.
 * @returns {boolean} True when both sides are known and differ.
 */
function isRecordedOnOtherBinding(lineageDir, binding) {
  const recorded = collapseBindingText(readJsonRecord(path.join(lineageDir, 'invocation-metadata.json'))?.binding);
  const current = collapseBindingText(binding);
  return Boolean(recorded && current && recorded !== current);
}

/**
 * How a finished lineage shows it belongs to a different run than this one, or null.
 *
 * A skipped lineage hands its old results to this run's synthesis, so it may be skipped only
 * when it finished on this run's topic (research) or review target (review) and under the same
 * executor. The topic or target is the one the runner recorded at dispatch: the config is the
 * model's, which may shorten a long one, so it is read only for a lineage without that record.
 * A side with no recorded value is an older lineage and is not judged on it.
 *
 * @returns {{reason:string, values:string}|null} What differs and the values on both sides.
 */
function finishedLineageMismatch({ loopType, lineageDir, label, binding, effectiveConfig }) {
  const field = loopType === 'review' ? 'reviewTarget' : 'topic';
  const metadata = readJsonRecord(path.join(lineageDir, 'invocation-metadata.json'));
  const config = readJsonRecord(path.join(lineageDir, LINEAGE_CONFIG_BY_LOOP_TYPE[loopType]));
  const recorded = collapseBindingText(metadata && metadata.binding) || collapseBindingText(config && config[field]);
  const current = collapseBindingText(binding);
  if (recorded && current && recorded !== current) {
    return {
      reason: `lineage ${label} finished on a different ${field}`,
      values: `${label} recorded ${JSON.stringify(recorded)}, this run ${JSON.stringify(current)}`,
    };
  }
  const prior = metadata && isRecord(metadata.effectiveConfig) ? metadata.effectiveConfig : null;
  if (!prior || !isRecord(effectiveConfig)) return null;
  const compared = (record, name) => (name === 'sandboxMode' ? requestedSandboxMode(record) : record[name]) ?? null;
  const changed = FINISHED_LINEAGE_EXECUTOR_FIELDS.filter((name) => (
    Object.prototype.hasOwnProperty.call(effectiveConfig, name)
    && compared(prior, name) !== compared(effectiveConfig, name)
  ));
  if (changed.length === 0) return null;
  return {
    reason: `lineage ${label} finished under a different executor`,
    values: `${label} ${changed.map((name) => `${name} ${JSON.stringify(compared(prior, name))} -> ${JSON.stringify(compared(effectiveConfig, name))}`).join(', ')}`,
  };
}

/**
 * Check that a lineage under stopPolicy=max-iterations ran every iteration and completed.
 *
 * @param {Object} params - The lineage under check.
 * @param {string} params.loopType - `review` or `research`; any other type is not checked.
 * @param {Object} params.stateRead - The parsed lineage state log.
 * @param {Object} params.lineage - The lineage config, carrying its iteration cap.
 * @param {string} params.stopPolicy - The run's stop policy.
 * @param {string} [params.lineageDir] - The lineage's artifact directory.
 * @returns {string|null} The violation, or null when the policy is met or does not apply.
 */
function findMaxIterationsPolicyViolation({ loopType, stateRead, lineage, stopPolicy, lineageDir }) {
  // Forced-depth validation applies to both loop types: stopPolicy=max-iterations means the
  // lineage must run every iteration and convergence before the cap is telemetry only. The
  // iteration count is the shared signal, but the terminal completion artifact differs — a
  // research lineage leaves research.md plus a terminal maxIterationsReached event (no review-
  // style synthesis event), a review lineage leaves review-report.md — so completion detection
  // is loop-type-aware below.
  if ((loopType !== 'review' && loopType !== 'research') || stopPolicy !== 'max-iterations') return null;
  if (typeof lineage.iterations !== 'number' || lineage.iterations <= 0) {
    return 'stopPolicy=max-iterations requires a positive lineage iteration cap';
  }

  const stateFile = lineageStateLogName(loopType) || 'the lineage state log';
  if (!stateRead || stateRead.missing) {
    return `missing ${stateFile} for max-iterations stop-policy validation`;
  }
  if (stateRead.parseError) {
    return `could not parse ${stateFile}: ${stateRead.parseError}`;
  }

  const records = stateRead.records;
  const iterationCount = records.filter((record) => record && record.type === 'iteration').length;
  const synthesis = findSynthesisRecord(records);
  if (!synthesis) {
    // The event is a self-report, and a producer that did the work can still name
    // it something the contract never listed — observed across runs of one model
    // on one prompt: `synthesis_complete`, then `phase_synthesis_complete`, then
    // `synthesis`. Discarding a finished review over the word it chose destroys
    // hours of real analysis to enforce a spelling. Fall back to what the lineage
    // actually left on disk, which is the evidence the event was only claiming.
    const evidence = completionFromArtifacts({ lineageDir, lineage, records, loopType });
    if (evidence.complete) return null;
    return `missing synthesis event and ${evidence.reason} for max-iterations stop-policy validation`;
  }

  const totalIterations = lineageDir
    ? countIterationFiles(lineageDir)
    : iterationCount;
  if (totalIterations !== lineage.iterations) {
    return `expected ${lineage.iterations} iterations, got ${totalIterations}`;
  }
  const setViolation = forcedDepthIterationViolation({
    diskNumbers: lineageDir ? iterationNumbersOnDisk(lineageDir) : null,
    records,
    cap: lineage.iterations,
    stateLogPath: stateRead.statePath
      || (lineageDir ? requiredLineageStateLogPath(loopType, lineageDir) : null),
  });
  if (setViolation) return setViolation;
  if (!isMaxIterationsStopReason(synthesis.stopReason)) {
    return `expected stopReason=maxIterationsReached, got ${synthesis.stopReason || 'unknown'}`;
  }
  return null;
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Read the stall watchdog threshold from raw config.
 *
 * @param {Object} rawConfig - The raw fan-out config.
 * @returns {number} The configured threshold in ms, or 300000 when unset.
 * @throws {Error} An input error when the threshold is 0 or not a non-negative number.
 */
function normalizeStallWatchdogMs(rawConfig) {
  // Defaults ON (mirrors the fan-out lagCeilingMs default): without a watchdog a stalled
  // lineage hangs silently until the hours-scale timeout. Read through the raw alias set
  // because this knob is intentionally outside fanoutConfigSchema. Non-disableable while
  // running autonomously: an explicit 0 no longer opts out, it is rejected.
  const value = readRawConfigNumber(rawConfig, [
    'stallWatchdogMs',
    'stall_watchdog_ms',
    'stallWatchdogMillis',
    'stall_watchdog_millis',
  ], 'stallWatchdogMs');
  if (value === 0) {
    throw inputError('stallWatchdogMs must be greater than 0; stall detection cannot be disabled for autonomous fan-out runs');
  }
  return value ?? 300000;
}

const DEFAULT_MAX_COST_UNITS_PER_LINEAGE = 72;

/**
 * Read the per-lineage cost cap and per-iteration cost from raw config through their alias sets.
 *
 * @param {Object} [rawConfig={}] - The raw fan-out config.
 * @returns {{max_cost_units_per_lineage:number, cost_units_per_iteration:number}} The guards, with defaults filled in.
 */
function normalizeLineageBudgetGuards(rawConfig = {}) {
  return {
    max_cost_units_per_lineage: readRawConfigNumber(rawConfig, [
      'maxCostUnitsPerLineage',
      'max_cost_units_per_lineage',
      'maxLineageCostUnits',
      'max_lineage_cost_units',
      'maxTokensPerLineage',
      'max_tokens_per_lineage',
      'maxTokenBudget',
      'max_token_budget',
      'maxTokenBudgetPerLineage',
      'max_token_budget_per_lineage',
    ], 'maxCostUnitsPerLineage') ?? DEFAULT_MAX_COST_UNITS_PER_LINEAGE,
    cost_units_per_iteration: readPositiveRawConfigNumber(rawConfig, [
      'costUnitsPerIteration',
      'cost_units_per_iteration',
      'estimatedTokensPerIteration',
      'estimated_tokens_per_iteration',
    ], 'costUnitsPerIteration', 1),
  };
}

/**
 * Compute a lineage's guaranteed and worst-case cost units.
 *
 * @param {Object} lineage - The lineage; its `iterations` falls back to the default.
 * @param {Object} [guardsInput={}] - Raw config carrying the budget knobs.
 * @param {number} [maxRetries=0] - Retries allowed after the first attempt.
 * @returns {Object} The guards plus iterations, total_attempts, base_cost_units and estimated_cost_units.
 */
function computeLineageBudgetUpperBound(lineage, guardsInput = {}, maxRetries = 0) {
  const guards = normalizeLineageBudgetGuards(guardsInput);
  const rawIterations = Number(lineage && lineage.iterations);
  const iterations = Number.isFinite(rawIterations) && rawIterations > 0 ? Math.floor(rawIterations) : DEFAULT_LINEAGE_ITERATIONS;
  const normalizedRetries = Number.isFinite(Number(maxRetries)) && Number(maxRetries) >= 0
    ? Math.floor(Number(maxRetries))
    : 0;
  const totalAttempts = normalizedRetries + 1;
  // base_cost_units is the GUARANTEED spend: one attempt, no retries. Retries only
  // fire on failure, so they are contingency, not a certainty -- the pre-dispatch
  // cap gates on base_cost_units below. estimated_cost_units keeps the old
  // worst-case-if-every-attempt-fails total for logging/visibility only; treating
  // it as guaranteed spend used to block legitimate long configs (e.g. a
  // 20-iteration lineage with the default 5 retries) before a single attempt ran.
  const baseCostUnits = iterations * guards.cost_units_per_iteration;
  return {
    ...guards,
    iterations,
    total_attempts: totalAttempts,
    base_cost_units: baseCostUnits,
    estimated_cost_units: baseCostUnits * totalAttempts,
  };
}

/**
 * Decide whether one lineage's guaranteed spend fits the per-lineage cost cap.
 *
 * @param {Object} [input={}] - `{ lineage, guards, maxRetries }`; without `guards` the input
 *   itself is read as the guards.
 * @returns {{continue_allowed:boolean, stop_reasons:string[], upper_bound:Object}} The verdict and the bound it used.
 */
function evaluateLineageBudgetCap(input = {}) {
  const upperBound = computeLineageBudgetUpperBound(
    input.lineage || {},
    input.guards || input,
    input.maxRetries,
  );
  const exceeded = upperBound.max_cost_units_per_lineage > 0
    && upperBound.base_cost_units > upperBound.max_cost_units_per_lineage;
  return {
    continue_allowed: !exceeded,
    stop_reasons: exceeded ? ['max_cost_units_per_lineage'] : [],
    upper_bound: upperBound,
  };
}

// Aggregate budget across every expanded lineage in a run. This is a SEPARATE ceiling
// from DEFAULT_MAX_COST_UNITS_PER_LINEAGE above: the per-lineage cap bounds any single
// lineage, this bounds the whole fan-out submission, and both are enforced independently
// (a run may pass one and still fail the other).
const DEFAULT_MAX_AGGREGATE_COST_UNITS = 288;

/**
 * Read the aggregate cost cap from raw config through its alias set.
 *
 * @param {Object} [rawConfig={}] - The raw fan-out config.
 * @returns {{max_aggregate_cost_units:number}} The configured cap, or the default.
 */
function normalizeAggregateBudgetGuards(rawConfig = {}) {
  return {
    max_aggregate_cost_units: readRawConfigNumber(rawConfig, [
      'maxAggregateCostUnits',
      'max_aggregate_cost_units',
      'maxTotalCostUnits',
      'max_total_cost_units',
    ], 'maxAggregateCostUnits') ?? DEFAULT_MAX_AGGREGATE_COST_UNITS,
  };
}

/**
 * Sum the guaranteed cost units of every lineage in a run.
 *
 * @param {Object[]} lineages - The expanded lineages.
 * @param {Object} [guardsInput={}] - Raw config carrying the budget knobs.
 * @param {number} [maxRetries=0] - Retries per lineage, used for each lineage's worst case.
 * @returns {{max_aggregate_cost_units:number, estimated_cost_units:number, lineage_count:number,
 *   per_lineage:Object[]}} The aggregate cap, summed base spend and per-lineage figures.
 */
function computeAggregateBudgetUpperBound(lineages, guardsInput = {}, maxRetries = 0) {
  const aggregateGuards = normalizeAggregateBudgetGuards(guardsInput);
  const lineageGuards = normalizeLineageBudgetGuards(guardsInput);
  const perLineage = (lineages || []).map((lineage) => {
    const upperBound = computeLineageBudgetUpperBound(lineage, lineageGuards, maxRetries);
    return {
      label: lineage && lineage.label,
      base_cost_units: upperBound.base_cost_units,
      estimated_cost_units: upperBound.estimated_cost_units,
    };
  });
  // Sum guaranteed (base) spend across lineages, matching the per-lineage cap's
  // guaranteed-vs-contingency split above -- the worst-case retry ladder for every
  // lineage failing and exhausting retries simultaneously is not guaranteed spend.
  const estimatedCostUnits = perLineage.reduce((sum, entry) => sum + entry.base_cost_units, 0);
  return {
    max_aggregate_cost_units: aggregateGuards.max_aggregate_cost_units,
    estimated_cost_units: estimatedCostUnits,
    lineage_count: perLineage.length,
    per_lineage: perLineage,
  };
}

/**
 * Decide whether a run's summed guaranteed spend fits the aggregate cost cap.
 *
 * @param {Object} [input={}] - `{ lineages, guards, maxRetries }`; without `guards` the input
 *   itself is read as the guards.
 * @returns {{continue_allowed:boolean, stop_reasons:string[], upper_bound:Object}} The verdict and the bound it used.
 */
function evaluateAggregateBudgetCap(input = {}) {
  const upperBound = computeAggregateBudgetUpperBound(
    input.lineages || [],
    input.guards || input,
    input.maxRetries,
  );
  const exceeded = upperBound.max_aggregate_cost_units > 0
    && upperBound.estimated_cost_units > upperBound.max_aggregate_cost_units;
  return {
    continue_allowed: !exceeded,
    stop_reasons: exceeded ? ['max_aggregate_cost_units'] : [],
    upper_bound: upperBound,
  };
}

function buildTimestampAnomalyCounts(check) {
  return {
    anomalous: check.anomalous,
    untimestamped: check.untimestamped,
    unparseable: check.unparseable,
    total: check.total,
  };
}

function buildTimestampAnomalyPayload({ lineage, statePath, check }) {
  return {
    label: lineage.label,
    state_log: statePath,
    window: {
      start_at_iso: check.windowStart,
      end_at_iso: check.windowEnd,
      tolerance_ms: check.toleranceMs,
    },
    counts: buildTimestampAnomalyCounts(check),
    sample: check.sample,
  };
}

function collectTimestampAnomalies(results) {
  return results
    .filter((result) => result && result.status === 'fulfilled' && result.output && result.output.timestamp_anomaly)
    .map((result) => result.output.timestamp_anomaly);
}

// The mean in flight divides two live clocks, so its low-order digits follow machine load
// rather than the pool, and a second run of the same input cannot agree with them.
const MEAN_IN_FLIGHT_DECIMALS = 1;

/**
 * Hold the measured width block to digits a rerun of the same input can reproduce.
 *
 * @param {Object} concurrency - The pool summary's width block.
 * @returns {Object} The block with the mean rounded to the reported precision.
 */
function stableConcurrencyReport(concurrency) {
  if (!isRecord(concurrency) || !Number.isFinite(concurrency.mean_in_flight)) return concurrency;
  return {
    ...concurrency,
    mean_in_flight: Number(concurrency.mean_in_flight.toFixed(MEAN_IN_FLIGHT_DECIMALS)),
  };
}

function normalizeNonNegativeDelayMs(value) {
  if (value === undefined || value === null) return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.floor(n);
}

function normalizeWaitDurationMs(value) {
  return normalizeNonNegativeDelayMs(value) ?? 0;
}

function waitCheckpointPath(baseArtifactDir) {
  return path.join(baseArtifactDir, WAIT_CHECKPOINT_FILENAME);
}

function atomicWriteJson(filePath, payload) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function buildWaitCheckpoint({ waitMs, runId, loopType, specFolder, nowMs = Date.now() }) {
  const durationMs = normalizeWaitDurationMs(waitMs);
  const updatedAt = new Date(nowMs).toISOString();
  if (durationMs <= 0) {
    return {
      schemaVersion: WAIT_CHECKPOINT_SCHEMA_VERSION,
      status: 'idle',
      nextRunAt: null,
      remainingDelayMs: null,
      updatedAt,
      runId,
      loopType,
      specFolder,
    };
  }

  return {
    schemaVersion: WAIT_CHECKPOINT_SCHEMA_VERSION,
    status: 'waiting',
    nextRunAt: new Date(nowMs + durationMs).toISOString(),
    remainingDelayMs: durationMs,
    updatedAt,
    runId,
    loopType,
    specFolder,
  };
}

function normalizeWaitCheckpoint(raw, context) {
  if (!isRecord(raw)) {
    throw inputError('wait checkpoint must be a JSON object');
  }

  const nowMs = Number.isFinite(Number(context.nowMs)) ? Number(context.nowMs) : Date.now();
  const hasNextRunAt = Object.prototype.hasOwnProperty.call(raw, 'nextRunAt');
  const hasRemainingDelayMs = Object.prototype.hasOwnProperty.call(raw, 'remainingDelayMs');
  const nextRunAt = typeof raw.nextRunAt === 'string' && raw.nextRunAt.trim() !== ''
    ? raw.nextRunAt
    : null;
  const nextRunAtMs = nextRunAt === null ? NaN : Date.parse(nextRunAt);
  const waiting = Number.isFinite(nextRunAtMs) && nextRunAtMs > nowMs;
  const remainingDelayMs = waiting ? Math.max(0, Math.ceil(nextRunAtMs - nowMs)) : null;
  const base = {
    runId: typeof raw.runId === 'string' && raw.runId ? raw.runId : context.runId,
    loopType: typeof raw.loopType === 'string' && raw.loopType ? raw.loopType : context.loopType,
    specFolder: typeof raw.specFolder === 'string' && raw.specFolder ? raw.specFolder : context.specFolder,
  };

  const checkpoint = waiting
    ? {
        schemaVersion: WAIT_CHECKPOINT_SCHEMA_VERSION,
        status: 'waiting',
        nextRunAt,
        remainingDelayMs,
        updatedAt: new Date(nowMs).toISOString(),
        ...base,
      }
    : buildWaitCheckpoint({ waitMs: 0, nowMs, ...base });
  const staleWaitingFields = !waiting
    && (raw.nextRunAt !== null || raw.remainingDelayMs !== null || raw.status === 'waiting');
  const staleRemainingDelay = waiting && Number(raw.remainingDelayMs) !== remainingDelayMs;

  return {
    checkpoint,
    migrated: !hasNextRunAt || !hasRemainingDelayMs || staleWaitingFields || staleRemainingDelay,
  };
}

function readWaitCheckpoint(checkpointPath, context) {
  if (!fs.existsSync(checkpointPath)) {
    return { exists: false, checkpoint: null, migrated: false };
  }

  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(checkpointPath, 'utf8'));
  } catch (error) {
    throw inputError(
      `wait checkpoint is not valid JSON: ${error instanceof Error ? error.message : String(error)}`,
    );
  }

  const normalized = normalizeWaitCheckpoint(raw, context);
  if (normalized.migrated) {
    atomicWriteJson(checkpointPath, normalized.checkpoint);
  }
  return { exists: true, ...normalized };
}

function sleepWaitChunk(ms) {
  return new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
}

async function waitUntilCheckpointExpires({ checkpointPath, checkpoint, context, sleep = sleepWaitChunk }) {
  const nextRunAtMs = Date.parse(checkpoint.nextRunAt);
  let remainingDelayMs = Math.max(0, Math.ceil(nextRunAtMs - Date.now()));

  while (remainingDelayMs > 0) {
    atomicWriteJson(checkpointPath, {
      ...checkpoint,
      remainingDelayMs,
      updatedAt: new Date().toISOString(),
    });
    await sleep(Math.min(remainingDelayMs, WAIT_SLEEP_CHUNK_MS));
    remainingDelayMs = Math.max(0, Math.ceil(nextRunAtMs - Date.now()));
  }

  atomicWriteJson(checkpointPath, buildWaitCheckpoint({ waitMs: 0, ...context }));
}

/**
 * Hold a lineage until its provider's limit resets, through the same wait
 * checkpoint a run-level wait writes, kept in the lineage's own folder.
 *
 * @param {Object} input - `{ lineageDir, label, delayMs, runId, loopType, specFolder, ledgerPath }`.
 * @returns {Promise<void>} Resolves once the reset time has passed.
 */
async function waitForQuotaReset({ lineageDir, label, delayMs, runId, loopType, specFolder, ledgerPath }) {
  const context = { runId, loopType, specFolder };
  const checkpoint = buildWaitCheckpoint({ waitMs: delayMs, ...context });
  if (checkpoint.status !== 'waiting') return;
  fs.mkdirSync(lineageDir, { recursive: true });
  const checkpointPath = path.join(lineageDir, QUOTA_WAIT_CHECKPOINT_FILENAME);
  atomicWriteJson(checkpointPath, checkpoint);
  // The quota action word, so a ledger reader can match this row to its retry row.
  appendFanoutStatusLedger(ledgerPath, {
    event: 'wait_until_reset',
    at: new Date().toISOString(),
    run_id: runId,
    label,
    next_run_at: checkpoint.nextRunAt,
    remaining_delay_ms: checkpoint.remainingDelayMs,
  });
  await waitUntilCheckpointExpires({ checkpointPath, checkpoint, context });
}

async function resumeWaitingCheckpoint({ checkpointPath, ledgerPath, runId, loopType, specFolder }) {
  const context = { runId, loopType, specFolder, nowMs: Date.now() };
  const loaded = readWaitCheckpoint(checkpointPath, context);
  if (!loaded.checkpoint || loaded.checkpoint.status !== 'waiting') {
    return { didWait: false, migrated: loaded.migrated };
  }

  appendFanoutStatusLedger(ledgerPath, {
    event: 'resume_waiting',
    at: new Date().toISOString(),
    run_id: runId,
    loop_type: loopType,
    spec_folder: specFolder,
    nextRunAt: loaded.checkpoint.nextRunAt,
    remainingDelayMs: loaded.checkpoint.remainingDelayMs,
  });

  await waitUntilCheckpointExpires({
    checkpointPath,
    checkpoint: loaded.checkpoint,
    context: { runId, loopType, specFolder },
  });

  appendFanoutStatusLedger(ledgerPath, {
    event: 'resume_waiting_complete',
    at: new Date().toISOString(),
    run_id: runId,
    loop_type: loopType,
    spec_folder: specFolder,
  });

  return { didWait: true, migrated: loaded.migrated };
}

async function persistPreDispatchWait({ checkpointPath, ledgerPath, runId, loopType, specFolder, waitMs }) {
  const durationMs = normalizeWaitDurationMs(waitMs);
  if (durationMs <= 0) {
    return { didWait: false };
  }

  const checkpoint = buildWaitCheckpoint({ waitMs: durationMs, runId, loopType, specFolder });
  atomicWriteJson(checkpointPath, checkpoint);
  appendFanoutStatusLedger(ledgerPath, {
    event: 'wait_checkpoint_persisted',
    at: checkpoint.updatedAt,
    run_id: runId,
    loop_type: loopType,
    spec_folder: specFolder,
    nextRunAt: checkpoint.nextRunAt,
    remainingDelayMs: checkpoint.remainingDelayMs,
  });

  await waitUntilCheckpointExpires({
    checkpointPath,
    checkpoint,
    context: { runId, loopType, specFolder },
  });

  appendFanoutStatusLedger(ledgerPath, {
    event: 'wait_checkpoint_cleared',
    at: new Date().toISOString(),
    run_id: runId,
    loop_type: loopType,
    spec_folder: specFolder,
  });

  return { didWait: true };
}

/**
 * Build the "run the full loop" prompt text for a CLI lineage subprocess.
 * The subprocess reads this, loads the skill, and runs the requested stop policy
 * with config.fanout_lineage_artifact_dir overriding step_resolve_artifact_root.
 */
function buildLoopPrompt(loopType, specFolder, lineageDir, sessionId, lineage, researchTopic, options = {}) {
  assertActiveFanoutLoopType(loopType);
  const skillFile =
    loopType === 'review'
      ? '.skilled/skills/system-deep-loop/deep-review/SKILL.md'
      : '.skilled/skills/system-deep-loop/deep-research/SKILL.md';
  // The child copies one directory path into every tool call; a repo-relative form drops the
  // home prefix that a retyped absolute path most often corrupts.
  const absoluteLineageDir = path.resolve(process.cwd(), lineageDir);
  const relativeLineageDir = path.relative(process.cwd(), absoluteLineageDir);
  const lineageDirStaysInsideCwd = relativeLineageDir !== ''
    && !relativeLineageDir.startsWith('..')
    && !path.isAbsolute(relativeLineageDir);
  const promptDir = lineageDirStaysInsideCwd ? relativeLineageDir : absoluteLineageDir;
  const agentName = loopType === 'review' ? 'deep-review' : 'deep-research';
  const detachedIntro = lineage.kind === 'cli-opencode'
    ? [
        `This is an explicit parallel-detached OpenCode lineage, not a self-invocation of the parent session.`,
        `Use the separate lineage directory and session id below as the detached state boundary.`,
        ``,
      ]
    : [];
  // A CLI lineage subprocess IS the executor for its own iterations. Left unsaid, a leaf reads
  // the workflow YAML's per-iteration executor-dispatch step literally and spawns a nested CLI
  // from inside its own sandbox, where nested dispatch is denied — the lineage then burns every
  // iteration on dispatch failures and produces zero findings.
  // A state row written beside the ledger carries keys the projection cannot rebuild,
  // so the gateway refuses every later projection and the lineage records nothing.
  const stateLogName = lineageStateLogName(loopType);
  // The workflow keeps its reducer on the lineage directory during fan-out, and the
  // merge reads the reducer's dashboard stamp as proof the lineage registry was
  // reduced rather than left as the seeded empty file. A leaf that runs each
  // iteration inline reads this list as the whole job, so the reducer is named here.
  const reducerCommand = loopType === 'review'
    ? `node .skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs ${specFolder} --artifact-dir ${promptDir} --create-missing-anchors`
    : `node .skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs ${specFolder} --artifact-dir ${promptDir}`;
  // The recorder turns a finding's citations into the evidence file the merge reads, and it
  // runs before the reducer as in the workflow, so a leaf that skips it proves no source.
  const evidenceLines = loopType === 'research'
    ? [
        `After each iteration's gateway append, record its evidence (step_record_iteration_evidence); a failed capture never stops the loop:`,
        `node .skilled/skills/system-deep-loop/runtime/scripts/record-iteration-evidence.cjs --loop-type research --artifact-dir ${promptDir} --iteration <N>`,
      ]
    : [];
  const inProcessDirective = [
    `EXECUTION MODE (read this first): THIS process is the executor for EVERY iteration.`,
    `Perform each iteration yourself in THIS session — read the sources, then write the iteration`,
    `file, its delta, and the synthesis into the lineage directory below.`,
    `State records go through the append gateway instead: hand every one, from the run-opening`,
    `config row (step_create_state_log) to the synthesis closeout record, to`,
    `.skilled/skills/system-deep-loop/runtime/scripts/append-mode-event.cjs exactly as the workflow YAML runs it.`,
    `Never create, append to, or rewrite ${stateLogName} yourself: a row written there beside the`,
    `ledger makes the gateway refuse every later projection, and the lineage fails.`,
    ...evidenceLines,
    `${evidenceLines.length > 0 ? 'Then' : `After each iteration's gateway append,`} run the workflow's step_reduce_state reducer exactly as the YAML runs it:`,
    `${reducerCommand}`,
    `It writes the lineage registry, dashboard, and strategy the merge reads; skipping it leaves the lineage merged with unverified provenance.`,
    `NEVER spawn a nested CLI, agent, or subprocess to run an iteration: no 'codex exec', no`,
    `'opencode run', no 'pi', no 'claude', no Task/agent dispatch.`,
    `The workflow YAML's per-iteration executor-dispatch steps are ALREADY SATISFIED by this`,
    `process: treat them as done and run the iteration inline. A nested dispatch is a failure of`,
    `this lineage, not a way to run it.`,
    ``,
  ];
  // Detached executors receive one prompt for the whole loop, so repeat the
  // mode's artifact contract where the per-iteration prompt would have rendered.
  const iterationTemplateFile = `.skilled/skills/system-deep-loop/${agentName}/assets/prompt-pack-iteration.md.tmpl`;
  const leafContract = loopType === 'review'
    ? [
        `CLI OUTPUT CONTRACT (binds every iteration even though per-iteration prompt rendering is already satisfied):`,
        `Before iteration 1, read ${iterationTemplateFile}; follow its OUTPUT CONTRACT for each iteration.`,
        `- The narrative uses Findings by Severity with numbered findings under P0 Findings, P1 Findings, and P2 Findings.`,
        `- The canonical iteration state record includes findingDetails with one object per finding, each carrying id, severity, and title.`,
        `- Use only P0, P1, or P2. A positive findingsCount or findingsSummary needs a non-empty findingDetails that lists the findings behind it.`,
        `- The delta contains the iteration row followed by one {"type":"finding","id":"<id>","severity":"P0|P1|P2","title":"<text>","file":"<path:line>","iteration":N} row per finding.`,
        `- End the narrative with exactly one final Review verdict: PASS, CONDITIONAL, or FAIL line.`,
        `- Read and log rules: find with rg -n first, then read at most 80 lines around a hit with sed -n; never read a file of more than 300 lines whole. Send test and gate output to a log file, print the failure count, then tail -40 the log.`,
        `- Read the reducer summary in the strategy and dashboard files plus the last 50 rows of the state log (tail -n 50) instead of the whole log; keep open questions verbatim; the strategy's FILES UNDER REVIEW table is machine-owned, so consult it before rereading a file and never edit it.`,
        `- Read the timestamp from the clock when writing and hand the iteration record to the gateway immediately after its iteration, never in a batch at the end.`,
        ``,
      ]
    : [
        `CLI OUTPUT CONTRACT (binds every iteration even though per-iteration prompt rendering is already satisfied):`,
        `Before iteration 1, read ${iterationTemplateFile}; follow its OUTPUT CONTRACT for each iteration.`,
        `- The iteration narrative has a ## Findings section with one numbered line per finding.`,
        `- The delta contains the iteration row followed by one {"type":"finding","id":"<id>","label":"<text>","iteration":N,"sources":["<path or URL>"],"citations":[{"ref":"<path:start-end or URL>","quote":"<verbatim text from the cited lines>"}]} row per finding.`,
        `- The delta's iteration row and the iteration record handed to the gateway carry findingsCount equal to the number of findings enumerated for that iteration.`,
        `- Read and log rules: find with rg -n first, then read at most 80 lines around a hit with sed -n; never read a file of more than 300 lines whole. Send test and gate output to a log file, print the failure count, then tail -40 the log.`,
        `- Read the reducer summary in the strategy and dashboard files plus the last 50 rows of the state log (tail -n 50) instead of the whole log; keep open questions verbatim; the strategy's SOURCES ALREADY READ section is reducer-built, so consult it before rereading a source and never edit it.`,
        `- Read the timestamp from the clock when writing and hand the iteration record to the gateway immediately after its iteration, never in a batch at the end.`,
        ``,
      ];
  // A CLI leaf runs every iteration from this one prompt, so the operator's focus has to be
  // restated where the leaf reads its per-iteration contract, not only in the setup bindings.
  const reviewFocus = loopType === 'review' && options.reviewFocus ? options.reviewFocus : null;
  // The root already discovered the review scope, and each lineage's config must carry it
  // before its stop step, where the terminal scope gate reads it.
  const reviewScopeFile = loopType === 'review' && options.reviewScopeFiles && options.reviewScopeFiles.length > 0
    ? path.join(promptDir, REVIEW_SCOPE_LINEAGE_FILE)
    : null;
  if (reviewScopeFile) {
    leafContract.splice(
      leafContract.length - 1,
      0,
      `- The review scope is pre-bound as review_scope_file: step_scope_discovery sets review_scope_files to the paths in that file, one per line in order, instead of discovering them, and step_create_config writes that list as reviewScopeFiles.`,
    );
  }
  if (reviewFocus) {
    leafContract.splice(
      leafContract.length - 1,
      0,
      `- Every iteration covers its dimension AND the operator review focus bound as review_focus, and the narrative says how that iteration addressed the focus.`,
    );
  }
  if (options.depthMode === 'expansive' && loopType === 'research' && leafContract.length > 0) {
    leafContract.splice(
      leafContract.length - 1,
      0,
      `- Expansive depth: work the frontier nodes bound as frontier_scope. Before each iteration, write its focus to ${promptDir}/frontier-focus.txt with the file-write tool, then print its FRONTIER block with: node .skilled/skills/system-deep-loop/runtime/scripts/frontier-admit.cjs block --artifact-dir ${promptDir} --focus-file ${promptDir}/frontier-focus.txt. Propose follow-up questions only as frontier_proposal delta rows under the node your focus names, at most the slots that block allows and none when it prints nothing, and never write the inbox or the node store.`,
    );
  }
  if (options.depthMode === 'expansive' && loopType === 'review' && leafContract.length > 0) {
    leafContract.splice(
      leafContract.length - 1,
      0,
      `- Expansive depth: work the frontier nodes bound as frontier_scope, one node and its next uncovered dimension per iteration. Before each iteration, print that node's FRONTIER block with: node .skilled/skills/system-deep-loop/runtime/scripts/frontier-admit.cjs block --target review --artifact-dir ${promptDir} --node-id <node id> --dimension <dimension>. Propose sub-targets only as frontier_proposal delta rows under that node, at most the slots that block allows and none when it prints nothing, never outside the review target, and never write the node store or a coverage surface.`,
    );
  }
  const hasIterationCap = typeof lineage.iterations === 'number' && lineage.iterations > 0;
  const stopPolicy = options.stopPolicy || 'convergence';
  const stopClause = hasIterationCap && stopPolicy === 'max-iterations'
    ? 'until config.maxIterations is reached; treat convergence before that as telemetry only and broaden review angles instead of synthesizing early'
    : hasIterationCap
      ? 'to legal convergence OR config.maxIterations, whichever comes first'
      : 'to legal convergence';
  const params = [
    `  spec_folder: ${specFolder}`,
    `  config.fanout_lineage_artifact_dir: ${lineageDir}`,
    `  session_id: ${sessionId}`,
    `  executor: ${lineage.kind} model=${lineage.model || 'default'}`,
    `  loop_type: ${loopType}`,
    `  config.stopPolicy: ${stopPolicy}`,
  ];
  if (researchTopic) {
    // A research lineage's phase_init binds research_topic from this line. Without it a
    // fan-out research loop has no question to investigate and degrades to an empty topic.
    // Review loops scope by spec_folder and intentionally pass no topic.
    params.push(`  research_topic: ${researchTopic}`);
  }
  if (hasIterationCap) {
    params.push(`  config.maxIterations: ${lineage.iterations}`);
  }
  if (options.convergenceThreshold !== null && options.convergenceThreshold !== undefined) {
    params.push(`  config.convergenceThreshold: ${options.convergenceThreshold}`);
  }
  if (options.convergenceMode) {
    params.push(`  config.convergenceMode: ${options.convergenceMode}`);
  }
  if (options.depthMode === 'expansive') {
    params.push(`  config.depthMode: expansive`);
    params.push(`  frontier_scope: ${(options.frontierScope || []).join(', ') || 'none'}`);
  }
  // Review lineages scope by spec_folder but the auto-workflow preflight still requires
  // the review setup bindings. Without these, a detached CLI lineage can fail first-run
  // initialization or infer a different setup contract than the workflow expects.
  const setupBindings =
    loopType === 'review'
      ? [
          ``,
          `Review setup bindings (emit before any writes, as PRE-BOUND SETUP ANSWERS):`,
          `review_target: ${options.reviewTarget || specFolder}`,
          `review_target_type: ${options.reviewTargetType || 'spec-folder'}`,
          `review_dimensions: all`,
          ...(reviewFocus ? [`review_focus: ${reviewFocus}`] : []),
          ...(reviewScopeFile ? [`review_scope_file: ${reviewScopeFile}`] : []),
          ...(options.depthMode === 'expansive' ? [`frontier_scope: ${(options.frontierScope || []).join(', ') || 'none'}`] : []),
          `spec_folder: ${specFolder}`,
          `execution_mode: AUTONOMOUS`,
          `lineage_mode: auto`,
          ``,
        ]
      : [];
  // A leaf that writes its own config has been seen copying the root run's config from the
  // parent folder, session id included, and carrying a value between tool calls in a fixed
  // /tmp file the other lineages also read. Either way its rows name another run.
  const runIdentityLines = [
    `Run identity: step_create_config writes ${sessionId} as this lineage's session id (sessionId, or lineage.sessionId in a research config), and every state record you hand the gateway is scoped by it.`,
    `Never build this lineage's config from the root config in a parent folder: the gateway refuses a lineage row scoped by the root run's session id.`,
    `Keep every working file, a file that carries a value between tool calls included, inside ${promptDir}: a fixed path under /tmp is shared with the lineages running beside this one, and the gateway refuses a closeout event another run staged.`,
  ];
  // A review lineage that counts its iterations to the cap and jumps to synthesis never
  // reaches the stop branch that records the terminal gates, and that gate row is what the
  // runner reads as the review's stop.
  const reviewStopGateLines = loopType === 'review'
    ? [
        `Stop gate (binds every review stop, the iteration cap included): before phase_synthesis, run record_terminal_gates from step_handle_convergence exactly as the YAML runs it:`,
        `node .skilled/skills/system-deep-loop/runtime/scripts/terminal-gates.cjs --config-path "${promptDir}/deep-review-config.json" --state-log "${promptDir}/${stateLogName}" --registry-path "${promptDir}/deep-review-findings-registry.json"`,
        `then hand its deep_review.terminal_gates_recorded event, scoped by runId and sessionId ${sessionId}, to the gateway. That row, not the synthesis record, is this lineage's stop: the runner fails a review lineage whose state log holds no terminal_gates row, even when its synthesis is complete.`,
      ]
    : [];
  const prompt = [
    `GATE 3 IS PRE-RESOLVED. DO NOT ASK THE DOCUMENTATION-SCOPE QUESTION.`,
    `You are a non-interactive dispatched worker: AI_SESSION_CHILD=1 is set, which AGENTS.md defines as the autonomous child-dispatch exemption. Nobody is at a prompt, so no answer can reach you.`,
    `Your write authority is already bound to ${promptDir}. The dispatcher's answer to every other stop-and-ask rule (Halt Conditions, Logic-Sync, stop-for-yes): follow the workflow within this prompt's write limits, record the conflict in the current iteration, and continue. Never end a turn with a question or A/B/C/D options.`,
    `A failed call means re-check the path and retry; halt only after three failures on the same call. The lineage is complete only when its files exist on disk and the completion line below is printed.`,
    ``,
    `You are orchestrating the ${agentName} workflow YAML as a detached fan-out lineage.`,
    ...detachedIntro,
    ``,
    ...inProcessDirective,
    agentPersonaBlock(agentName, path.resolve(__dirname, '../../../../../')),
    ...leafContract,
    `Read ${skillFile} and execute the ${loopType} loop with these parameters:`,
    ...params,
    ...setupBindings,
    `The step_resolve_artifact_root step will bind artifact_dir to ${lineageDir} via the`,
    `config.fanout_lineage_artifact_dir override — do NOT run the resolveArtifactRoot node`,
    `command; bind artifact_dir directly to the override value.`,
    ``,
    `Run phase_init, phase_main_loop (${stopClause}), and phase_synthesis.`,
    `Write EVERY file you create or modify inside ${promptDir} and nowhere else — that directory is`,
    `your entire write surface. Its absolute path is ${absoluteLineageDir}; the`,
    `relative form is resolved from the repository root, so a path that drops the leading`,
    `directories (for example one starting with review/ or research/) lands OUTSIDE the lineage and`,
    `fails it. You may read anywhere, but do NOT modify, create, or delete any file`,
    `outside ${promptDir}, and do NOT run any command that writes outside it: in particular do NOT`,
    `run generate-context.js, validate.sh (especially --recursive), or any git write/checkout/commit`,
    `command. Producing findings does not mean running the repo's tooling — a single out-of-scope`,
    `write fails this whole lineage.`,
    `Use the repository-relative form ${promptDir} in every tool call, copied character for character; never type the absolute home prefix or rebuild the path from the packet or track name.`,
    `A "file not found" on a path you just wrote means the path was mistyped: re-copy ${promptDir} and retry.`,
    // A CLI lineage runs every iteration from this one prompt, so a lead's review file reaches
    // later iterations only when the prompt names it.
    `Before init, before each iteration, and before resolving any conflict, read ${path.join(promptDir, 'steer.md')} when it exists.`,
    `It is the lead's channel: its rulings are the dispatcher's answers to questions this lineage would otherwise ask, and they bind inside the lineage directory.`,
    `It grants no write outside the lineage. When you read it, list it among that iteration's sources.`,
    ...runIdentityLines,
    ...reviewStopGateLines,
    ...(hasIterationCap && stopPolicy === 'max-iterations'
      ? [
          `The synthesis closeout record must carry stopReason "maxIterationsReached"; the runner`,
          `rejects a lineage whose synthesis reaches the cap without recording that reason.`,
        ]
      : []),
    ``,
    `When complete, output a single line: FANOUT_LINEAGE_COMPLETE:${lineage.label}`,
  ].join('\n');
  return prompt;
}

// Full-lineage lifetime is non-disableable in autonomous mode: 4 hours is the hard
// ceiling and a positive override may only narrow it, never widen past it.
const LINEAGE_LIFETIME_HARD_MAX_HOURS = 4;

/**
 * Refuse a lineage lifetime override above the hard ceiling.
 *
 * @param {number} ceilingHoursOverride - The caller's lifetime override in hours.
 * @throws {Error} An input error when the override exceeds LINEAGE_LIFETIME_HARD_MAX_HOURS.
 */
function assertLineageTimeoutHoursOverrideWithinCeiling(ceilingHoursOverride) {
  if (Number.isFinite(ceilingHoursOverride) && ceilingHoursOverride > LINEAGE_LIFETIME_HARD_MAX_HOURS) {
    throw inputError(
      `lineageTimeoutHours override (${ceilingHoursOverride}) exceeds the hard maximum of `
        + `${LINEAGE_LIFETIME_HARD_MAX_HOURS} hours`,
    );
  }
}

/**
 * Compute a generous timeout for a full lineage loop run.
 * A single iteration is timeoutSeconds; a full loop is up to iterations * timeoutSeconds.
 * We double it for safety and cap at 4 hours. A caller-provided ceiling override may only
 * narrow this hard ceiling, never widen it — full-lineage lifetime is non-disableable.
 */
function computeLineageTimeoutMs(lineage, ceilingHoursOverride) {
  assertLineageTimeoutHoursOverrideWithinCeiling(ceilingHoursOverride);
  const iters = lineage.iterations || DEFAULT_LINEAGE_ITERATIONS;
  const perIterSecs = lineage.timeoutSeconds || 900;
  const ceilingMs = Number.isFinite(ceilingHoursOverride) && ceilingHoursOverride > 0
    ? ceilingHoursOverride * 60 * 60 * 1000
    : LINEAGE_LIFETIME_HARD_MAX_HOURS * 60 * 60 * 1000;
  return Math.min(iters * perIterSecs * 2 * 1000, ceilingMs);
}

/**
 * Convert a heartbeat cadence in seconds to milliseconds.
 *
 * @param {*} seconds - Cadence in seconds.
 * @returns {number} At least 1 ms, or 0 (disabled) for a non-finite or non-positive value.
 */
function normalizeProgressHeartbeatMs(seconds) {
  const value = Number(seconds);
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.max(1, Math.floor(value * 1000));
}

/**
 * Resolve the grace period after a lineage subprocess exits.
 *
 * @param {Object} rawConfig - The raw fan-out config.
 * @param {number} [progressHeartbeatMs=0] - The heartbeat cadence, doubled for the derived floor.
 * @returns {number} The configured grace, else the larger of the default and twice the heartbeat.
 */
function normalizePostExitGraceMs(rawConfig, progressHeartbeatMs = 0) {
  const explicit = readRawConfigNumber(rawConfig, [
    'postExitGraceMs',
    'post_exit_grace_ms',
    'postSubprocessExitGraceMs',
    'post_subprocess_exit_grace_ms',
    'orchestratorPostExitGraceMs',
    'orchestrator_post_exit_grace_ms',
  ], 'postExitGraceMs');
  if (explicit !== null) return explicit;

  const heartbeatDerived = Number.isFinite(progressHeartbeatMs) && progressHeartbeatMs > 0
    ? progressHeartbeatMs * 2
    : 0;
  return Math.max(DEFAULT_POST_EXIT_GRACE_MS, heartbeatDerived);
}

function slotDurationMsFromHrtime(hrStart) {
  const [seconds, nanoseconds] = process.hrtime(hrStart);
  return Math.max(0, (seconds * 1000) + (nanoseconds / 1e6));
}

/**
 * Count the whole intervals a slot overran beyond its first.
 *
 * @param {number} slotDurationMs - How long the slot ran.
 * @param {number} intervalMs - The interval being counted.
 * @returns {number} The skipped intervals, or 0 for a non-finite or non-positive input.
 */
function computeSkippedCount(slotDurationMs, intervalMs) {
  const elapsed = Number(slotDurationMs);
  const interval = Number(intervalMs);
  if (!Number.isFinite(elapsed) || !Number.isFinite(interval) || interval <= 0) {
    return 0;
  }
  return Math.max(0, Math.floor(elapsed / interval) - 1);
}

function buildSlotAccounting(hrStart, intervalMs) {
  const slotDurationMs = slotDurationMsFromHrtime(hrStart);
  return {
    slotDurationMs,
    skippedCount: computeSkippedCount(slotDurationMs, intervalMs),
  };
}

/**
 * Add slot accounting to a lineage's `completed` or `failed` event.
 *
 * @param {Object} event - A status ledger event.
 * @param {Map<string, {skippedCount:number, slotDurationMs:number}>} accountingByLabel - Accounting per lineage label.
 * @returns {Object} The event with skippedCount and slotDurationMs, or the event unchanged.
 */
function decorateSlotAccountingEvent(event, accountingByLabel) {
  if (!event || typeof event.label !== 'string') return event;
  if (event.event !== 'completed' && event.event !== 'failed') return event;

  const accounting = accountingByLabel.get(event.label);
  if (!accounting) return event;
  return {
    ...event,
    skippedCount: accounting.skippedCount,
    slotDurationMs: accounting.slotDurationMs,
  };
}

/**
 * The fields a lineage's progress row carries: committed passes, the last commit,
 * its frontier nodes and the passes its own log flags as unexamined.
 *
 * @param {string} lineageDir - The lineage's artifact directory.
 * @param {string} [liveStdout] - The running attempt's stdout so far.
 * @returns {{iterations:number, lastCommitAt:string|null,
 *   nodes:{answered:number, open:number, total:number}, flaggedPasses:number|null}}
 */
function readLineageProgressFields(lineageDir, liveStdout = '') {
  const { readNodeStore } = require('./frontier-admit.cjs');
  const { iterations, lastCommitAt, flaggedPasses } = readLineagePassSummary(lineageDir, liveStdout);
  // A review node's answered status is derived by the reducer into its registry
  // frontier and never written back to the store, so that derived status wins
  // where the registry has the node; a node admitted after the last reduce keeps
  // its stored status.
  const derivedStatus = new Map();
  try {
    const registry = JSON.parse(fs.readFileSync(path.join(lineageDir, 'deep-review-findings-registry.json'), 'utf8'));
    for (const node of Array.isArray(registry?.frontier?.nodes) ? registry.frontier.nodes : []) {
      if (node && typeof node.nodeId === 'string') derivedStatus.set(node.nodeId, node.status);
    }
  } catch {
    // No reduced frontier yet, or a torn write: the store's own statuses stand.
  }
  const nodes = { answered: 0, open: 0, total: 0 };
  for (const node of readNodeStore(path.join(lineageDir, 'frontier-nodes.jsonl'), { warnings: [] }).values()) {
    const status = derivedStatus.has(node.nodeId) ? derivedStatus.get(node.nodeId) : node.status;
    nodes.total += 1;
    if (status === 'answered') nodes.answered += 1;
    else if (status === 'open' || status === 'active') nodes.open += 1;
  }
  return { iterations, lastCommitAt, nodes, flaggedPasses };
}

/**
 * Append a `progress` row to the status ledger on every heartbeat of a running lineage.
 *
 * @param {Object} params - Heartbeat settings.
 * @param {number} params.cadenceMs - Heartbeat interval; 0 or less disables it.
 * @param {string} params.label - The lineage label written on each row.
 * @param {string} params.ledgerPath - The fan-out status ledger path.
 * @param {Function} params.getGauges - Returns the gauges written on each row.
 * @param {Function} [params.onProgress] - Called after each row is written.
 * @param {Function} [params.getProgress] - Returns extra progress fields for the row.
 * @returns {Function} Stops the heartbeat.
 */
function startLineageProgressHeartbeat({ cadenceMs, label, ledgerPath, getGauges, onProgress, getProgress }) {
  if (!Number.isFinite(cadenceMs) || cadenceMs <= 0) {
    return () => {};
  }
  const startedAtMs = Date.now();
  const timer = setInterval(() => {
    let progress = {};
    try {
      if (typeof getProgress === 'function') progress = getProgress();
    } catch {
      // The fields are a view of the lineage's own files; a torn read skips them for
      // this beat rather than throwing out of the timer and killing the run.
    }
    appendFanoutStatusLedger(ledgerPath, {
      event: 'progress',
      label,
      at: new Date().toISOString(),
      duration_ms: Math.max(0, Date.now() - startedAtMs),
      ...progress,
        gauges: getGauges(),
      });
      if (typeof onProgress === 'function') onProgress();
    }, cadenceMs);
  timer.unref?.();
  return () => clearInterval(timer);
}

/**
 * Shared-checkout churn detector.
 *
 * Write containment cannot tell its own leaf's churn from a second writer's, and its
 * remedy is destructive: a restore overwrites bytes this run never wrote. The tree
 * alone cannot name the writer, but the timing can. A lineage edits under its own
 * artifact dir, so a BURST of newly dirty paths outside that dir between two
 * heartbeats is another writer, while a couple of files coming and going is ordinary
 * working-tree life. A burst is not the only shape a second writer has: one that
 * spreads its paths a heartbeat apart stays under any per-window count, so the same
 * sample also feeds a running total, and either count crossing its own threshold is
 * proof enough. Sampling reuses the containment snapshot so the detector and the
 * guard agree on what "dirty outside the lineage" means; a threshold of 0 disables
 * that arm, and both at 0 disable the detector.
 *
 * Returns a sample function. The first sample only establishes the baseline, and a
 * detection is final: sampling stops because the run's remaining heartbeats cannot
 * make a restore safe once a foreign writer is proven.
 */
function startSharedCheckoutChurnDetector({
  threshold,
  cumulativeThreshold,
  sampleDirtyPaths,
  onDetected,
}) {
  const limit = Number(threshold);
  const limitEnabled = Number.isFinite(limit) && limit > 0;
  const cumulativeLimit = Number(cumulativeThreshold);
  const cumulativeEnabled = Number.isFinite(cumulativeLimit) && cumulativeLimit > 0;
  if (!limitEnabled && !cumulativeEnabled) return () => {};
  let previousPaths = null;
  let cumulativeDirty = 0;
  let stopped = false;
  return () => {
    if (stopped) return;
    try {
      const currentPaths = new Set(sampleDirtyPaths());
      const newlyDirty = previousPaths === null
        ? 0
        : Array.from(currentPaths).filter((path) => !previousPaths.has(path)).length;
      previousPaths = currentPaths;
      cumulativeDirty += newlyDirty;
      const burstDetected = limitEnabled && newlyDirty > limit;
      const cumulativeDetected = cumulativeEnabled && cumulativeDirty > cumulativeLimit;
      if (burstDetected || cumulativeDetected) {
        // Both counts are reported whichever arm fired, so the ledger says how close
        // the other one came without a second sample to recompute it from.
        stopped = true;
        onDetected({ newlyDirty, cumulativeDirty });
      }
    } catch {
      // A detector that can fail a lane is worse than no detector: an unreadable
      // tree (git absent, checkout gone) ends sampling and changes nothing.
      stopped = true;
    }
  };
}

/**
 * Append one `stall_detected` warning to the status ledger once a lineage stays
 * quiet for the threshold.
 *
 * @param {Object} params - Watchdog settings.
 * @param {number} params.thresholdMs - Quiet time that counts as a stall; 0 or less disables it.
 * @param {string} params.label - The lineage label written on the ledger row.
 * @param {string} params.ledgerPath - The fan-out status ledger path.
 * @param {Function} params.getLastEventAtMs - Returns the epoch ms of the lineage's last event.
 * @param {Function} params.getGauges - Returns the gauges written on the ledger row.
 * @returns {Function} Stops the watchdog.
 */
function startLineageStallWatchdog({ thresholdMs, label, ledgerPath, getLastEventAtMs, getGauges }) {
  if (!Number.isFinite(thresholdMs) || thresholdMs <= 0) {
    return () => {};
  }

  let timer = null;
  let fired = false;
  const schedule = () => {
    if (fired) return;
    const quietMs = Math.max(0, Date.now() - getLastEventAtMs());
    const delayMs = Math.max(1, thresholdMs - quietMs);
    timer = setTimeout(() => {
      timer = null;
      const latestQuietMs = Math.max(0, Date.now() - getLastEventAtMs());
      if (latestQuietMs >= thresholdMs) {
        fired = true;
        appendFanoutStatusLedger(ledgerPath, {
          event: 'stall_detected',
          label,
          at: new Date().toISOString(),
          severity: 'warning',
          metric: 'time_since_last_lineage_event',
          stall_watchdog_ms: thresholdMs,
          quiet_ms: Math.floor(latestQuietMs),
          gauges: getGauges(),
        });
        return;
      }
      schedule();
    }, delayMs);
    timer.unref?.();
  };

  schedule();
  return () => {
    fired = true;
    if (timer) clearTimeout(timer);
  };
}

/**
 * Cheap, monotonic-ish signature of a lineage's on-disk artifacts. It advances
 * whenever files are added, grown, or rewritten, so a change between polls means
 * the lineage produced real output — the liveness signal a non-streaming executor
 * cannot express through incremental stdout.
 */
function computeLineageArtifactSignature(dir) {
  let count = 0;
  let bytes = 0;
  let maxMtimeMs = 0;
  const walk = (current) => {
    let entries;
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        walk(full);
        continue;
      }
      let stat;
      try {
        stat = fs.statSync(full);
      } catch {
        continue;
      }
      count += 1;
      bytes += stat.size;
      if (stat.mtimeMs > maxMtimeMs) maxMtimeMs = stat.mtimeMs;
    }
  };
  walk(dir);
  return { count, bytes, maxMtimeMs };
}

function lineageArtifactProgressed(prev, next) {
  if (!prev) return next.count > 0 || next.bytes > 0;
  return next.count > prev.count || next.bytes > prev.bytes || next.maxMtimeMs > prev.maxMtimeMs;
}

/**
 * Poll cadence for artifact progress: a few checks per heartbeat window so a write
 * is noticed well before any stall/lag threshold keyed off the same cadence, floored
 * and capped so it neither busy-loops nor lags a slow writer.
 */
function computeArtifactPollCadenceMs(progressHeartbeatMs) {
  const base = Number.isFinite(progressHeartbeatMs) && progressHeartbeatMs > 0
    ? progressHeartbeatMs
    : 60000;
  return Math.max(5000, Math.min(30000, Math.floor(base / 2)));
}

/**
 * Watch a lineage's artifact directory and fire onArtifactProgress whenever its
 * on-disk output advances. Baselines the current signature at start so only writes
 * made after dispatch count (a retry that reuses a populated dir does not false-fire).
 */
function startLineageArtifactProgressPoller({ lineageDir, cadenceMs, onArtifactProgress }) {
  if (!Number.isFinite(cadenceMs) || cadenceMs <= 0) return () => {};
  let lastSignature = computeLineageArtifactSignature(lineageDir);
  const timer = setInterval(() => {
    const signature = computeLineageArtifactSignature(lineageDir);
    if (lineageArtifactProgressed(lastSignature, signature)) {
      lastSignature = signature;
      try {
        onArtifactProgress();
      } catch {
        // The progress signal is best-effort liveness; never let it break the run.
      }
    }
  }, cadenceMs);
  timer.unref?.();
  return () => clearInterval(timer);
}

const LINEAGE_STDERR_CAP_BYTES = 256 * 1024;

/**
 * Run a lineage subprocess without blocking the Node event loop.
 *
 * Resolves a spawnSync-shaped result ({ status, signal, stdout, error }) so the
 * pool's K-in-flight cap actually overlaps lineages. spawnSync blocked the single
 * thread until each child exited, serializing every lineage regardless of the
 * concurrency cap; an awaited async spawn yields to the loop so K run at once.
 *
 * On timeout the child is killed with SIGTERM and result.signal is set to
 * 'SIGTERM', preserving the timeout-as-failure signal the caller relies on.
 *
 * @param {string} command - Executable to run.
 * @param {string[]} cmdArgs - Arguments for the executable.
 * @param {Object} opts - { cwd, env, timeoutMs, maxBuffer, input?, onOutput?(chunk, keptStdout) }.
 * @returns {Promise<{status:number|null, signal:string|null, stdout:string, error?:Error}>}
 */
function runLineageProcess(command, cmdArgs, opts) {
  const { cwd, env, timeoutMs, maxBuffer } = opts;
  const hasInput = typeof opts.input === 'string';

  return new Promise((resolvePromise) => {
    let child;
    try {
      child = spawn(command, cmdArgs, {
        cwd,
        // spawn() moves the working directory but passes the parent's PWD on unchanged,
        // and some executors read PWD to tell the model where it is.
        env: cwd ? { ...(env || process.env), PWD: path.resolve(cwd) } : env,
        stdio: [hasInput ? 'pipe' : 'ignore', 'pipe', 'pipe'],
        detached: process.platform !== 'win32',
      });
    } catch (error) {
      resolvePromise({ status: null, signal: null, stdout: '', error });
      return;
    }
    activeLineageProcesses.add(child);
    if (typeof opts.onSpawn === 'function') {
      opts.onSpawn({ pid: child.pid });
    }

    let stdout = '';
    let stdoutBytes = 0;
    let stderr = '';
    let stderrBytes = 0;
    let truncated = false;
    let timedOut = false;
    let settled = false;
    let spawnError;
    let reaped = null;
    let reapTimer = null;
    let killTimer = null;

    const timer = setTimeout(() => {
      timedOut = true;
      terminateLineageProcess(child, 'SIGTERM');
    }, timeoutMs);
    timer.unref?.();

    // The probe returns a signature while the lineage looks finished, else null. The same
    // signature must hold for the whole grace window before the reap.
    if (typeof opts.reapProbe === 'function') {
      const graceMs = Number.isFinite(opts.reapGraceMs) ? opts.reapGraceMs : LINEAGE_REAP_GRACE_MS;
      const pollMs = Number.isFinite(opts.reapPollMs) ? opts.reapPollMs : LINEAGE_REAP_POLL_MS;
      let candidate = null;
      reapTimer = setInterval(() => {
        if (settled || reaped || timedOut) return;
        let signature = null;
        try {
          signature = opts.reapProbe();
        } catch {
          signature = null;
        }
        const now = Date.now();
        if (signature === null || signature === undefined) {
          candidate = null;
          return;
        }
        if (!candidate || candidate.signature !== signature) {
          candidate = { signature, since: now };
          return;
        }
        if (now - candidate.since < graceMs) return;
        reaped = { graceMs };
        clearTimeout(timer);
        clearInterval(reapTimer);
        terminateLineageProcess(child, 'SIGTERM');
        const killAfterMs = Number.isFinite(opts.reapKillAfterMs) ? opts.reapKillAfterMs : LINEAGE_REAP_KILL_AFTER_MS;
        killTimer = setTimeout(() => terminateLineageProcess(child, 'SIGKILL'), killAfterMs);
        killTimer.unref?.();
      }, pollMs);
      reapTimer.unref?.();
    }

    const abortHandler = () => {
      terminateLineageProcess(child, 'SIGTERM');
    };
    if (opts.abortSignal) {
      if (opts.abortSignal.aborted) {
        abortHandler();
      } else {
        opts.abortSignal.addEventListener('abort', abortHandler, { once: true });
      }
    }

    child.stdout?.setEncoding('utf8');
    child.stdout?.on('data', (chunk) => {
      if (!truncated) {
        stdoutBytes += Buffer.byteLength(chunk, 'utf8');
        if (stdoutBytes > maxBuffer) {
          truncated = true;
          // The stop below sends the signal a timeout sends, and a child may survive it and
          // exit 0, so the overflow travels as its own error, the code spawnSync uses for it.
          if (!spawnError) {
            spawnError = new Error(`stdout passed the ${maxBuffer}-byte cap`);
            spawnError.code = 'ENOBUFS';
          }
          terminateLineageProcess(child, 'SIGTERM');
        } else {
          stdout += chunk;
        }
      }
      // The kept stdout goes beside the chunk, so a reader of the running attempt judges the
      // text the result will carry instead of a second copy that grows past the cap.
      if (typeof opts.onOutput === 'function') opts.onOutput(chunk, stdout);
    });
    // Keep a bounded copy of stderr: an executor refusal (usage limit, auth,
    // sandbox) is reported there and nowhere else, and without it a failed
    // lineage shows only an exit code. Past the cap the pipe is still drained
    // so the child never blocks.
    child.stderr?.setEncoding('utf8');
    child.stderr?.on('data', (chunk) => {
      if (stderrBytes >= LINEAGE_STDERR_CAP_BYTES) return;
      stderrBytes += Buffer.byteLength(chunk, 'utf8');
      stderr += chunk;
    });

    child.on('error', (error) => {
      spawnError = error;
    });

    child.on('close', (code, signal) => {
      if (settled) return;
      settled = true;
      activeLineageProcesses.delete(child);
      clearTimeout(timer);
      if (reapTimer) clearInterval(reapTimer);
      if (killTimer) clearTimeout(killTimer);
      opts.abortSignal?.removeEventListener?.('abort', abortHandler);
      // A reaped lineage had already finished; the signal only ended a process that would
      // not exit, so it reads as a clean exit and the usual completion checks then judge it.
      const effectiveSignal = reaped ? null : (timedOut ? 'SIGTERM' : signal);
      const effectiveStatus = reaped ? 0 : (timedOut ? null : code);
      if (typeof opts.onExit === 'function') {
        opts.onExit({ status: effectiveStatus, signal: effectiveSignal, pid: child.pid, exitedAtMs: Date.now() });
      }
      resolvePromise({
        status: effectiveStatus,
        signal: effectiveSignal,
        stdout,
        stderr,
        ...(reaped ? { reaped: { ...reaped, signal: signal ?? null } } : {}),
        ...(spawnError ? { error: spawnError } : {}),
      });
    });

    if (hasInput) {
      child.stdin?.on('error', () => {});
      child.stdin?.end(opts.input);
    }
  });
}

function digestText(value) {
  return createHash('sha256').update(String(value)).digest('hex');
}

const executableIdentityCache = new Map();

function resolveExecutableVersion(command, options = {}) {
  if (typeof options.executableVersion === 'string' && options.executableVersion.trim()) {
    return options.executableVersion.trim();
  }
  const env = options.env || process.env;
  const pathEntries = String(env.PATH || '').split(path.delimiter).filter(Boolean);
  for (const entry of pathEntries) {
    const candidate = path.join(entry, command);
    // An entry that does not resolve or is not a regular file holds no binary,
    // so the search moves on to the next entry as the shell does.
    let executablePath;
    let stat;
    try {
      executablePath = fs.realpathSync(candidate);
      stat = fs.statSync(executablePath);
    } catch {
      continue;
    }
    if (!stat.isFile()) continue;
    const cacheKey = `${executablePath}:${stat.size}:${stat.mtimeMs}`;
    const cached = executableIdentityCache.get(cacheKey);
    if (cached) return cached;
    let bytes;
    try {
      bytes = fs.readFileSync(executablePath);
    } catch {
      // An executable the hash cannot read is still the one the shell runs, so a
      // later match must not stand in for it. One the shell cannot run is passed over.
      try {
        fs.accessSync(executablePath, fs.constants.X_OK);
      } catch {
        continue;
      }
      return 'unknown';
    }
    const identity = `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
    executableIdentityCache.set(cacheKey, identity);
    return identity;
  }
  return 'unknown';
}

function resolveOpencodeExecutableVersion(executablePath, options = {}) {
  if (executablePath.includes(path.sep)) {
    return resolveExecutableVersion(path.basename(executablePath), {
      ...options,
      env: {
        ...(options.env || process.env),
        PATH: path.dirname(executablePath),
      },
    });
  }
  return resolveExecutableVersion(executablePath, options);
}

function effectiveWebSearchPolicy(lineage) {
  return lineage.liveTools?.webSearch || 'inherit';
}

/**
 * Build the allowlisted fingerprint payload without raw prompts or environment maps.
 *
 * @param {Object} input - Resolved invocation fields.
 * @returns {Object} Canonical JSON-safe payload.
 */
// Translate a lineage's context budget into its kind's controls, reporting every
// control the kind cannot honor. The budget stays out of the invocation
// fingerprint: the argv entries it adds are excluded by index, and the env and
// config-file channels never enter the fingerprint payload, so a resumed lineage
// keeps the same invocation identity with or without a budget.
function contextBudgetTranslation(lineage) {
  const translation = applyContextBudget(lineage.kind, lineage.contextBudget ?? null);
  for (const warning of formatNotSupportedWarnings(translation)) {
    process.stderr.write(`${warning}\n`);
  }
  return translation;
}

// Splice budget argv entries into a command at the given index and record their
// indexes so the fingerprint can leave them out. Returns the args unchanged when
// the kind's budget adds no argv entries.
function spliceBudgetArgs(args, translation, insertAt) {
  if (translation.args.length === 0) return { args, budgetArgIndexes: [] };
  const at = insertAt === undefined ? args.length : insertAt;
  return {
    args: [...args.slice(0, at), ...translation.args, ...args.slice(at)],
    budgetArgIndexes: translation.args.map((_, offset) => at + offset),
  };
}

// Merge budget environment entries over the env a builder already passes, or
// return that env unchanged when the budget adds none.
function mergeBudgetEnv(env, translation) {
  const budgetEnv = translation.env || {};
  if (Object.keys(budgetEnv).length === 0) return env;
  return { ...(env || {}), ...budgetEnv };
}

// The report a built command carries for the budget it applied, or undefined
// when no control was set, so a run without a budget keeps its exact effective
// config shape.
function contextBudgetReport(translation) {
  if (translation.applied.length === 0 && translation.notSupported.length === 0) return undefined;
  return { applied: translation.applied, notSupported: translation.notSupported };
}

function buildInvocationFingerprintPayload(input) {
  const promptDigest = digestText(input.prompt);
  const promptArgIndexes = new Set(input.promptArgIndexes || []);
  // Budget argv entries stay out of the invocation identity: a context budget is
  // a resource policy rather than part of what a resumed lineage must reproduce.
  const budgetArgIndexes = new Set(input.budgetArgIndexes || []);
  const argv = input.args
    .map((arg, index) => (
      promptArgIndexes.has(index) ? `<prompt:${promptDigest}>` : arg
    ))
    .filter((_, index) => !budgetArgIndexes.has(index));
  return {
    kind: input.kind,
    executable: input.command,
    executableVersion: input.executableVersion || 'unknown',
    model: input.model,
    effort: input.reasoningEffort,
    tier: input.serviceTier,
    sandboxPosture: {
      // A widened mode is only a new label for the command the request already ran, so the
      // request stays in the identity.
      sandboxMode: requestedSandboxReport(input).sandboxWidenedFrom ?? input.resolvedSandbox,
      permissionMode: input.resolvedPermission,
    },
    webSearch: input.webSearch,
    argv,
    promptDigest,
  };
}

// The value the command passes to --permission-mode, or null when it passes none. Each kind
// owns its own vocabulary, so the resolved Claude mode is never reported for another kind.
function emittedPermissionMode(input) {
  const promptIndexes = new Set(input.promptArgIndexes || []);
  const flagIndex = input.args.findIndex((arg, index) => arg === '--permission-mode' && !promptIndexes.has(index));
  return flagIndex >= 0 && flagIndex + 1 < input.args.length ? input.args[flagIndex + 1] : null;
}

// preventive: the executor's own confinement is on in this command. compensating: the builder
// emitted a non-OS restriction (an approval mode or a tool allowlist). none: neither.
function sandboxEnforcementFor(input) {
  const { EXECUTOR_PREVENTIVE_SANDBOX_CAPABILITY } = require('../lib/deep-loop/executor-config.ts');
  const confines = input.confines ?? (input.resolvedSandbox !== 'danger-full-access'
    && input.resolvedPermission !== 'bypassPermissions');
  if (EXECUTOR_PREVENTIVE_SANDBOX_CAPABILITY[input.kind] === true && confines) return 'preventive';
  return input.compensatingControl === true ? 'compensating' : 'none';
}

const SANDBOX_MODE_REACH = Object.freeze({ 'read-only': 0, 'workspace-write': 1, 'danger-full-access': 2 });

// A builder that runs a different mode than the one asked for reports the mode it runs and
// keeps the asked-for mode under the key that says which way the run moved.
function requestedSandboxReport(input) {
  if (!input.requestedSandbox || input.requestedSandbox === input.resolvedSandbox) return {};
  return SANDBOX_MODE_REACH[input.requestedSandbox] > SANDBOX_MODE_REACH[input.resolvedSandbox]
    ? { sandboxNarrowedFrom: input.requestedSandbox }
    : { sandboxWidenedFrom: input.requestedSandbox };
}

/**
 * Whether a lineage's command runs with more reach than its request asked for.
 *
 * The built config is the direct evidence: a builder that runs a wider command than it was
 * asked for records the abandoned mode under `sandboxWidenedFrom`. The kind rules cover the
 * requests no builder can report, because pi runs a write request through its
 * full-access command and Vibe passes no sandbox flag at all, so every request but read-only
 * runs with its full toolset. A full-access request is the widest mode there is, so a builder
 * can only run it as asked or narrower, never wider, and it is never refused.
 *
 * @param {string} kind - The lineage's executor kind.
 * @param {string} requestedMode - The sandbox mode the request asked for.
 * @param {Object} [effectiveConfig] - The built command's effective config, when one exists.
 * @returns {{reason:string,requestedMode:string,from:string}|null} The refusal, or null when allowed.
 */
function sandboxWideningRefusal(kind, requestedMode, effectiveConfig) {
  if (effectiveConfig && effectiveConfig.sandboxWidenedFrom) {
    return { reason: 'widened', requestedMode, from: 'effective-config' };
  }
  if (requestedMode === 'danger-full-access') return null;
  if (kind === 'cli-pi' && requestedMode === 'workspace-write') {
    return { reason: 'widened', requestedMode, from: 'executor-kind' };
  }
  if (kind === 'cli-mistral-vibe' && requestedMode !== 'read-only') {
    return { reason: 'widened', requestedMode, from: 'executor-kind' };
  }
  return null;
}

function finalizeLineageCommand(input) {
  const effectiveConfig = {
    kind: input.kind,
    executable: input.command,
    executableVersion: input.executableVersion || 'unknown',
    model: input.model,
    reasoningEffort: input.reasoningEffort,
    serviceTier: input.serviceTier,
    sandboxMode: input.resolvedSandbox,
    ...requestedSandboxReport(input),
    permissionMode: emittedPermissionMode(input),
    sandboxEnforcement: sandboxEnforcementFor(input),
    effortApplied: input.effortApplied ?? (input.reasoningEffort ? 'flag' : 'none'),
    webSearch: input.webSearch,
    ...(input.contextBudgetReport ? { contextBudget: input.contextBudgetReport } : {}),
  };
  // The fingerprint keeps the resolved permission so a lineage's invocation identity
  // stays stable across runs; effectiveConfig reports what the command actually passes.
  const fingerprintPayload = buildInvocationFingerprintPayload(input);
  const invocationFingerprint = `inv:${digestText(JSON.stringify(fingerprintPayload))}`;
  // The preview prints the real argv with every prompt argument replaced by its
  // digest, budget entries included, so an operator sees what will actually run.
  const previewPromptIndexes = new Set(input.promptArgIndexes || []);
  const previewPromptDigest = digestText(input.prompt);
  const redactedArgs = input.args.map((arg, index) => (
    previewPromptIndexes.has(index) ? `<prompt:${previewPromptDigest}>` : arg
  ));
  return {
    command: input.command,
    args: input.args,
    ...(Object.prototype.hasOwnProperty.call(input, 'input') ? { input: input.input } : {}),
    ...(input.cwd ? { cwd: input.cwd } : {}),
    ...(input.env ? { env: input.env } : {}),
    effectiveConfig,
    invocationFingerprint,
    redactedArgs,
  };
}

// A locked start skips the operator's config file, and these are off only because such a file
// says so. The start carries them itself, so skipping the file turns nothing on.
const CODEX_LOCKED_SETTINGS = Object.freeze([
  'features.apps=false',
  'features.plugins=false',
  'features.memories=false',
]);

function buildCodexLineageCommand(lineage, prompt, resolvedSandbox, resolvedPermission, options) {
  if (!isCodexBinaryAvailable(options.env || process.env)) {
    throw new ExecutorUnavailableError('cli-codex executor unavailable: command -v codex failed');
  }
  const webSearch = effectiveWebSearchPolicy(lineage);
  const model = lineage.model || CODEX_DEFAULT_MODEL;
  const reasoningEffort = lineage.reasoningEffort || 'medium';
  const args = [];
  if (webSearch === 'live') {
    args.push('--search');
  }
  args.push(
    'exec',
    '--model',
    model,
    '-c',
    `model_reasoning_effort=${reasoningEffort}`,
  );
  if (lineage.serviceTier) {
    args.push('-c', `service_tier=${lineage.serviceTier}`);
  }
  args.push('-c', 'approval_policy=never');
  if (webSearch === 'disabled') {
    args.push('-c', 'web_search="disabled"');
  }
  // An operator rule can allow a command outside the sandbox, so a run that names its
  // start ignores the rules in both cases. A run that names none keeps them.
  if (options.lockedStart !== undefined) {
    args.push('--ignore-rules');
  }
  if (options.lockedStart === true) {
    args.push('--ignore-user-config', ...CODEX_LOCKED_SETTINGS.flatMap((setting) => ['-c', setting]));
  }
  args.push('--sandbox', resolvedSandbox, '-');
  // Budget argv entries land before the trailing stdin marker.
  const budget = contextBudgetTranslation(lineage);
  const budgeted = spliceBudgetArgs(args, budget, args.length - 1);
  return finalizeLineageCommand({
    kind: lineage.kind,
    command: 'codex',
    args: budgeted.args,
    budgetArgIndexes: budgeted.budgetArgIndexes,
    contextBudgetReport: contextBudgetReport(budget),
    input: prompt,
    prompt,
    promptArgIndexes: [],
    executableVersion: resolveExecutableVersion('codex', options),
    model,
    reasoningEffort,
    serviceTier: lineage.serviceTier || null,
    resolvedSandbox,
    resolvedPermission,
    webSearch,
  });
}

function buildClaudeLineageCommand(lineage, prompt, resolvedSandbox, resolvedPermission, options) {
  if (!isClaudeBinaryAvailable(options.env || process.env)) {
    throw new ExecutorUnavailableError('cli-claude-code executor unavailable: command -v claude failed');
  }
  const model = lineage.model || CLAUDE_DEFAULT_MODEL;
  const args = [
    '-p',
    prompt,
    '--model',
    model,
    '--permission-mode',
    resolvedPermission,
    // One JSON event per line gives the log its tool calls and their timestamps;
    // print mode refuses stream-json without --verbose.
    '--output-format',
    'stream-json',
    '--verbose',
    // A lineage that stops to ask waits on an answer nobody is there to give, so the
    // question tool is denied by name as well as forbidden by the prompt's prose rule.
    '--disallowedTools',
    'AskUserQuestion',
  ];
  if (resolvedSandbox === 'read-only') {
    // Plan mode is no sandbox, so a read-only run starts without a shell, the operator's
    // connectors or a settings file, each of which could write or send something out.
    if (options.lockedStart !== false) {
      args.push('--strict-mcp-config', '--restricted', '--tools', 'Read,Grep,Glob');
    }
    if (options.readDir) {
      args.push('--add-dir', options.readDir);
    }
  }
  if (lineage.reasoningEffort) {
    args.push('--effort', lineage.reasoningEffort);
  }
  // The claude budget rides in the environment, except the inline output cap, which is a
  // setting passed with --settings at the end of the argv.
  const budget = contextBudgetTranslation(lineage);
  const budgeted = spliceBudgetArgs(args, budget, args.length);
  return finalizeLineageCommand({
    kind: lineage.kind,
    command: 'claude',
    args: budgeted.args,
    budgetArgIndexes: budgeted.budgetArgIndexes,
    contextBudgetReport: contextBudgetReport(budget),
    env: mergeBudgetEnv(undefined, budget),
    input: undefined,
    prompt,
    promptArgIndexes: [1],
    executableVersion: resolveExecutableVersion('claude', options),
    model,
    reasoningEffort: lineage.reasoningEffort || null,
    serviceTier: null,
    resolvedSandbox,
    resolvedPermission,
    // --permission-mode is an approval gate, not OS confinement; only bypass drops it.
    compensatingControl: resolvedPermission !== 'bypassPermissions',
    webSearch: effectiveWebSearchPolicy(lineage),
  });
}

// Mirrors isFlashMaxDefaultModel in executor-config.ts. DeepSeek V4 Flash is a reasoning
// model that runs at its top tier, `max`, unless the lineage names an effort. Its id is
// provider-prefixed on both runtimes, and the OpenRouter `-latest` and `-vision-exp`
// variants are the same family and share the default.
//
// Gemini 3.7 Flash tops at `high` (no `max`) and is intentionally not matched. Duplicated as a plain function
// so the default lands inside the synchronous command builders below.
function isFlashMaxDefaultModel(model) {
  return /(^|\/)(deepseek-v4-flash(-latest|-vision-exp)?|deepseek-v4\.1-flash)$/.test(model);
}

// The effort a lineage runs at: the one it names, or `max` for a Flash model that names none.
// Mirrors resolveReasoningEffortForModel in executor-config.ts.
function resolveReasoningEffortForModel(model, reasoningEffort) {
  return reasoningEffort || !isFlashMaxDefaultModel(model) ? reasoningEffort : 'max';
}

// The read actions a read-only lineage keeps. OpenCode passes these v1 permission keys through
// under the same names, and its built-in explore agent names read, grep and glob as actions too.
// A name OpenCode does not use only loses a tool; it cannot open one.
const OPENCODE_READ_ACTIONS = Object.freeze(['read', 'grep', 'glob', 'list']);

// The permission rules each confined mode lays over the inherited config. Under --auto OpenCode
// approves every action no rule denies, and that includes MCP tools a project registers, so
// read-only is an allowlist: a catch-all deny first, then only the read actions. OpenCode
// applies the last rule that matches, so the order of these keys is the policy. Both modes deny
// the question action, because a headless lineage that stops to ask waits on an answer nobody is
// there to give; read-only's catch-all already covers it.
const OPENCODE_SANDBOX_PERMISSIONS = Object.freeze({
  'workspace-write': Object.freeze({ external_directory: 'deny', question: 'deny' }),
  'read-only': Object.freeze({
    '*': 'deny',
    ...Object.fromEntries(OPENCODE_READ_ACTIONS.map((action) => [action, 'allow'])),
    external_directory: 'deny',
  }),
});

// The agent a read-only lineage runs, named on the command line so a project's default_agent
// cannot pick one the read-only profile does not cover.
const OPENCODE_READ_ONLY_AGENT = 'build';

// A read-only lineage OpenCode would run with a write action left open. It stays an
// input-validation error, so every caller's exit mapping is unchanged, and the name lets a
// caller report it as a refusal rather than a broken command.
const OPENCODE_READ_ONLY_UNCONFINED = 'OpencodeReadOnlyUnconfinedError';
class OpencodeReadOnlyUnconfinedError extends Error {
  constructor(message) {
    super(message);
    this.name = OPENCODE_READ_ONLY_UNCONFINED;
    this.code = 'INPUT_VALIDATION';
  }
}

// Lay a mode's rules over one permission map: each rule is removed and written again, so it
// lands after every inherited key and no inherited rule can come after it.
function layPermissionRules(inherited, rules) {
  const permission = { ...(inherited || {}) };
  for (const [tool, rule] of Object.entries(rules)) {
    delete permission[tool];
    permission[tool] = rule;
  }
  return permission;
}

// OpenCode reads OPENCODE_CONFIG_CONTENT as inline config that overrides the project's
// opencode.json, so a confined lineage gets its denies there. An inherited value keeps every
// other key, and the denies are written last so no inherited permission can re-allow a tool
// the mode denies. A value this cannot merge into is refused rather than replaced, because
// replacing it would silently drop the caller's own settings. An agent's own permission
// rules come after the top-level ones, so a project's agent block could re-allow a tool;
// read-only therefore writes the same rules under the agent it runs too, which OpenCode
// applies after the project's agent rules.
function opencodeSandboxConfigContent(sandbox, inherited) {
  let config = {};
  if (inherited !== undefined && inherited !== '') {
    try {
      config = JSON.parse(inherited);
    } catch (error) {
      throw inputError(`cli-opencode ${sandbox} cannot merge into OPENCODE_CONFIG_CONTENT: not valid JSON (${error.message})`);
    }
    if (!isRecord(config)) {
      throw inputError(`cli-opencode ${sandbox} cannot merge into OPENCODE_CONFIG_CONTENT: it is not a JSON object`);
    }
  }
  if (config.permission !== undefined && !isRecord(config.permission)) {
    throw inputError(`cli-opencode ${sandbox} cannot merge into OPENCODE_CONFIG_CONTENT: its permission key is not an object`);
  }
  const rules = OPENCODE_SANDBOX_PERMISSIONS[sandbox];
  const merged = { ...config, permission: layPermissionRules(config.permission, rules) };
  if (sandbox !== 'read-only') return JSON.stringify(merged);

  if (config.agent !== undefined && !isRecord(config.agent)) {
    throw inputError(`cli-opencode ${sandbox} cannot merge into OPENCODE_CONFIG_CONTENT: its agent key is not an object`);
  }
  const agent = (config.agent || {})[OPENCODE_READ_ONLY_AGENT];
  if (agent !== undefined && (!isRecord(agent) || (agent.permission !== undefined && !isRecord(agent.permission)))) {
    throw inputError(`cli-opencode ${sandbox} cannot merge into OPENCODE_CONFIG_CONTENT: its agent.${OPENCODE_READ_ONLY_AGENT} permission is not an object`);
  }
  merged.agent = {
    ...(config.agent || {}),
    [OPENCODE_READ_ONLY_AGENT]: { ...(agent || {}), permission: layPermissionRules(agent && agent.permission, rules) },
  };
  return JSON.stringify(merged);
}

/**
 * Why an OpenCode agent's resolved rules leave a read-only run open, or null when they do not.
 *
 * OpenCode applies the last rule that matches an action, and --auto approves anything not
 * denied, so an `ask` counts as an allow. The run is confined only when a catch-all deny comes
 * last for every action but the read actions: some `*` deny on every resource, and after it no
 * rule that is not a deny, unless it names a read action.
 * @param {unknown} agents - The parsed output of `opencode debug agents`.
 * @param {string} agentId - The agent the run will use.
 * @returns {string|null} The gap, or null when every non-read action ends on a deny.
 */
function opencodeReadOnlyGap(agents, agentId) {
  if (!Array.isArray(agents)) return 'the resolved agent list is not an array';
  const agent = agents.find((entry) => isRecord(entry) && entry.id === agentId);
  if (!agent) return `agent ${agentId} is not among the resolved agents`;
  if (!Array.isArray(agent.permissions)) return `agent ${agentId} lists no permission rules`;
  const rules = agent.permissions;
  let catchAll = -1;
  rules.forEach((rule, index) => {
    if (isRecord(rule) && rule.action === '*' && rule.resource === '*' && rule.effect === 'deny') catchAll = index;
  });
  if (catchAll === -1) return `agent ${agentId} has no catch-all deny, so an unlisted tool would run`;
  for (const rule of rules.slice(catchAll + 1)) {
    if (!isRecord(rule)) return `agent ${agentId} has a permission rule that is not an object`;
    if (rule.effect === 'deny' || OPENCODE_READ_ACTIONS.includes(rule.action)) continue;
    return `agent ${agentId} ends on ${rule.action}:${rule.resource}=${rule.effect} after its catch-all deny`;
  }
  return null;
}

// The environment the child itself gets: the per-kind allowlist over the caller's environment,
// then the builder's own keys. A resolver run with any other environment could load a
// different config than the child does. The executor-audit module is TypeScript, so the TS
// loader is registered first for a caller that runs without it.
function opencodeChildEnv(parentEnv, configContent) {
  require('./runtime-bootstrap.cjs').registerTsx();
  const { buildExecutorDispatchEnv } = require('../lib/deep-loop/executor-audit.ts');
  return { ...buildExecutorDispatchEnv({ kind: 'cli-opencode' }, parentEnv), OPENCODE_CONFIG_CONTENT: configContent };
}

// `opencode debug agents --standalone` resolves every config source the run would load, the
// inline one included, and prints each agent's rules in the order they apply. It starts a
// private server and calls no model.
function resolveOpencodeAgents({ command, cwd, env }) {
  const result = spawnSync(command, ['debug', 'agents', '--standalone'], {
    cwd,
    env,
    encoding: 'utf8',
    timeout: 60_000,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  if (result.error || result.status !== 0) {
    const why = result.error ? result.error.message : `exit ${result.status}: ${String(result.stderr || '').trim().slice(0, 200)}`;
    throw new Error(`opencode debug agents failed (${why})`);
  }
  return JSON.parse(result.stdout);
}

// Refuse a read-only lineage unless the agent it will run denies every non-read action. The
// inline rules are written to win, but a config source OpenCode orders after them (a future
// release, a plugin) would leave a write open with nothing on the command line to show it.
function assertOpencodeReadOnlyConfined({ command, cwd, env, resolve }) {
  let agents;
  try {
    agents = resolve({ command, cwd, env });
  } catch (error) {
    throw new OpencodeReadOnlyUnconfinedError(
      `cli-opencode read-only refused: the agent it would run could not be resolved: ${error.message}`,
    );
  }
  const gap = opencodeReadOnlyGap(agents, OPENCODE_READ_ONLY_AGENT);
  if (gap !== null) {
    throw new OpencodeReadOnlyUnconfinedError(`cli-opencode read-only refused: ${gap}`);
  }
}

function buildOpencodeLineageCommand(lineage, prompt, resolvedSandbox, resolvedPermission, options) {
  const parentEnv = options.env || process.env;
  let opencode;
  try {
    opencode = resolveOpencodeBinary(parentEnv);
  } catch (error) {
    throw new ExecutorUnavailableError(`cli-opencode executor unavailable: ${error.message}`);
  }

  const model = requireLineageModel('cli-opencode', lineage);
  const opencodeEffort = resolveReasoningEffortForModel(model, lineage.reasoningEffort);
  // Every headless mode runs with --auto, which approves any permission not explicitly
  // denied, MCP tools included. workspace-write adds an explicit external_directory deny,
  // which stops the file tools (edit, write, read) at the working directory; Bash is not
  // path-confined there. It also denies the question action, since an answer nobody gives would
  // stall the lineage. read-only denies every action, then allows only the read actions,
  // at the top level and on the agent it names, and is refused unless OpenCode resolves that
  // agent with every other action denied. Both are compensating controls, a tool gate inside
  // OpenCode, never a sandbox.
  const confined = Object.prototype.hasOwnProperty.call(OPENCODE_SANDBOX_PERMISSIONS, resolvedSandbox)
    ? resolvedSandbox
    : null;
  const args = [
    'run',
    '--standalone',
    '-m',
    opencodeEffort ? `${model}#${opencodeEffort}` : model,
    '--format',
    'json',
    '--auto',
    ...(confined === 'read-only' ? ['--agent', OPENCODE_READ_ONLY_AGENT] : []),
    prompt,
  ];
  const cwd = options.directoryRoot || process.cwd();
  const sandboxContent = confined !== null
    ? opencodeSandboxConfigContent(confined, parentEnv.OPENCODE_CONFIG_CONTENT)
    : null;
  // A budget's inline keys merge into the inline config the run already carries, the
  // sandbox rules or the inherited value, so neither drops the other. With no inline
  // budget key the content stays exactly as it was.
  const budget = contextBudgetTranslation(lineage);
  if (budget.keepProjectPlugins) {
    // The project-context skip drops the repository's plugins with its config, so the run
    // reads a per-run config folder that restores them; the read-only probe below gets the
    // same folder through the budget env.
    const buildConfigDir = options.buildOpencodePluginConfigDir || buildOpencodePluginConfigDir;
    budget.env.OPENCODE_CONFIG_DIR = buildConfigDir({ projectRoot: cwd, env: parentEnv });
    removeOpencodeConfigDirOnExit(budget.env.OPENCODE_CONFIG_DIR);
  }
  let configContent = sandboxContent;
  if (Object.keys(budget.configJson).length > 0) {
    try {
      configContent = mergeConfigContent(sandboxContent ?? parentEnv.OPENCODE_CONFIG_CONTENT, budget.configJson);
    } catch (error) {
      throw inputError(`cli-opencode ${error.message}`);
    }
  }
  if (confined === 'read-only') {
    // The probe resolves the agent under the same config sources the run loads, the
    // budget's included, so it judges the confinement the run actually gets.
    assertOpencodeReadOnlyConfined({
      command: opencode.command,
      cwd,
      env: { ...opencodeChildEnv(parentEnv, configContent), ...budget.env },
      resolve: options.resolveOpencodeAgents || resolveOpencodeAgents,
    });
  }

  // Budget argv entries land before the trailing prompt, which moves back by the
  // number of entries inserted, so its index is recomputed after the splice.
  const budgeted = spliceBudgetArgs(args, budget, args.length - 1);
  const budgetEnv = mergeBudgetEnv(
    configContent !== null ? { OPENCODE_CONFIG_CONTENT: configContent } : undefined,
    budget,
  );
  const built = finalizeLineageCommand({
    kind: lineage.kind,
    command: opencode.command,
    args: budgeted.args,
    budgetArgIndexes: budgeted.budgetArgIndexes,
    contextBudgetReport: contextBudgetReport(budget),
    input: '',
    prompt,
    promptArgIndexes: [budgeted.args.length - 1],
    executableVersion: resolveOpencodeExecutableVersion(opencode.command, options),
    model,
    reasoningEffort: opencodeEffort || null,
    serviceTier: null,
    resolvedSandbox,
    resolvedPermission,
    compensatingControl: confined !== null,
    webSearch: effectiveWebSearchPolicy(lineage),
    cwd,
    ...(budgetEnv ? { env: budgetEnv } : {}),
  });
  const label = lineage.label || '(cli-opencode)';
  if (confined === 'read-only') {
    process.stderr.write(`WARN: lineage ${label} runs with --auto and every tool but ${OPENCODE_READ_ACTIONS.join(', ')} `
      + 'denied in its inline permission config: a tool gate inside OpenCode, not an OS sandbox.\n');
  } else if (confined === 'workspace-write') {
    process.stderr.write(`WARN: lineage ${label} runs with --auto and external_directory denied: `
      + 'file tools outside the working directory are refused, but Bash is not confined and can still '
      + 'write anywhere, so the lineageDir write boundary is prompt-only for Bash.\n');
  } else {
    process.stderr.write(`WARN: lineage ${label} runs with --auto and no path restriction. `
      + 'The lineageDir write boundary is prompt-only, not sandbox-enforced.\n');
  }
  return built;
}

// An unpinned lineage falls back to these. They are deliberately NOT the model each
// packet recommends for a hand-written dispatch: that recommendation is advice to an
// operator choosing a model, while these keep an existing fan-out reproducible. A test
// asserts each one matches the fallback its packet documents, so the two cannot drift
// apart again in silence.
//
// cli-opencode and cli-pi have none: they front many providers, so a default would pick the
// account that pays. A lineage of either kind that names no model is refused.
const CODEX_DEFAULT_MODEL = 'gpt-6-luna';
const CLAUDE_DEFAULT_MODEL = 'claude-opus-4-8';

function requireLineageModel(kind, lineage) {
  if (lineage.model) return lineage.model;
  throw new ModelRequiredError(kind);
}

// Mirrors PI_SUPPORTED_MODELS in executor-config.ts. Pi is a provider
// pass-through with no house model, so this synchronous duplicate keeps
// command construction fail-closed without importing the TypeScript module.
const PI_ALLOWED_MODELS = new Set([
  // DeepSeek V4.1 Flash through opencode-go. The literal names its provider, so it maps to
  // exactly one route.
  'opencode-go/deepseek-v4.1-flash',
  // Muse Ember 1.1 through opencode-go, declared in .pi/models.json because Pi's shipped
  // catalog lists only a deprecated free id for it.
  'opencode-go/muse-ember-1.1',
  'minimax-m3',
  'gpt-6-luna',
  'gpt-6-sol',
  'gpt-6.1-terra',
  'gpt-6.2-sol',
  'gpt-6.3-astra',
  // OpenRouter carries exactly one model; the id keeps its upstream provider path so
  // `${provider}/${model}` composes the full openrouter/<upstream>/<model> selector.
  'deepseek/deepseek-v4-flash-vision-exp',
]);

// Provider that fronts each allowlisted Pi model, captured from `pi --list-models`
// (openai fronts the GPT-6 tunes; minimax fronts its own family; opencode-go fronts
// DeepSeek V4.1 Flash). Pi selects a model as `<provider>/<id>`; without the
// provider prefix it falls back to its default provider and dispatches the wrong
// model. Hand-duplicated as a plain literal so command construction stays
// synchronous and unit-testable, matching this file's per-kind convention.
const PI_MODEL_PROVIDERS = new Map([
  ['opencode-go/deepseek-v4.1-flash', 'opencode-go'],
  ['opencode-go/muse-ember-1.1', 'opencode-go'],
  ['minimax-m3', 'minimax'],
  ['gpt-6-luna', 'openai'],
  ['gpt-6-sol', 'openai'],
  ['gpt-6.1-terra', 'openai'],
  ['gpt-6.2-sol', 'openai'],
  ['gpt-6.3-astra', 'openai'],
  // The model id already carries its upstream provider path, so `${provider}/${model}` yields
  // the 3-segment openrouter/<upstream>/<model> selector Pi's OpenRouter roster expects.
  ['deepseek/deepseek-v4-flash-vision-exp', 'openrouter'],
]);
// A provider-qualified literal already carries its route, so the default
// `${provider}/${model}` composition would repeat the provider. This literal maps to the
// exact selector Pi lists for it instead: opencode-go names the model bare.
const PI_MODEL_SELECTORS = new Map([
  ['opencode-go/deepseek-v4.1-flash', 'opencode-go/deepseek-v4.1-flash'],
  ['opencode-go/muse-ember-1.1', 'opencode-go/muse-ember-1.1'],
]);
// Map each shared reasoningEffort level to the name Pi's `--thinking` uses (from the
// installed `pi --help`): the config's 'none' is Pi's 'off', and the config's 'ultra'
// caps at Pi's top level 'max'; every other level is identity. A map (not a plain
// allowlist) is required so a valid reasoningEffort never fails closed on a naming gap.
const REASONING_TO_PI_THINKING = new Map([
  ['none', 'off'],
  ['minimal', 'minimal'],
  ['low', 'low'],
  ['medium', 'medium'],
  ['high', 'high'],
  ['xhigh', 'xhigh'],
  ['max', 'max'],
  ['ultra', 'max'],
]);

function buildPiLineageCommand(lineage, prompt, resolvedSandbox, resolvedPermission, options) {
  if (!isPiBinaryAvailable(options.env || process.env)) {
    throw new ExecutorUnavailableError('cli-pi executor unavailable: command -v pi failed');
  }
  const model = requireLineageModel('cli-pi', lineage);
  if (!PI_ALLOWED_MODELS.has(model)) {
    throw inputError(
      `cli-pi model '${model}' is not in the enforced allowlist: ${[...PI_ALLOWED_MODELS].join(', ')}`,
    );
  }
  const provider = PI_MODEL_PROVIDERS.get(model);
  if (!provider) {
    throw inputError(`cli-pi model '${model}' has no known provider mapping`);
  }
  // Pi has no --dir flag (it runs in the spawned working directory) and no
  // service-tier surface, so neither is forwarded. --offline is mandatory: a
  // non-interactive dispatch without it can hang for minutes on startup network
  // probes. The caller must read the OUTPUT TEXT for the result and for
  // "No API key found" — Pi's exit code is not a reliable success or auth signal.
  const selector = PI_MODEL_SELECTORS.get(model) ?? `${provider}/${model}`;
  const args = ['-p', '--offline', '--model', selector];
  // Pi enforces no OS-level sandbox (its flag support intentionally omits one);
  // a read-only leaf is bounded by restricting the tool allowlist to reads AND by
  // disabling auto-discovered extensions, skills, and prompt templates. Their
  // lifecycle code loads and can run independent of the tool allowlist, so a
  // genuinely read-only leaf must not load a write-capable extension/skill/template.
  if (resolvedSandbox === 'read-only') {
    args.push('--tools', 'read,grep,find,ls', '--no-extensions', '--no-skills', '--no-prompt-templates');
  }
  const piEffort = resolveReasoningEffortForModel(model, lineage.reasoningEffort);
  if (piEffort) {
    const thinking = REASONING_TO_PI_THINKING.get(piEffort);
    if (!thinking) {
      throw inputError(
        `cli-pi reasoningEffort '${piEffort}' has no pi --thinking mapping: ${[...REASONING_TO_PI_THINKING.keys()].join(', ')}`,
      );
    }
    args.push('--thinking', thinking);
  }
  args.push(prompt);
  // Every mode but read-only runs the same unrestricted command, so it is reported as full access.
  const runsSandbox = resolvedSandbox === 'read-only' ? 'read-only' : 'danger-full-access';
  // Budget argv entries land before the trailing prompt, which moves back by the
  // number of entries inserted, so its index is recomputed after the splice.
  const budget = contextBudgetTranslation(lineage);
  const budgeted = spliceBudgetArgs(args, budget, args.length - 1);
  return finalizeLineageCommand({
    kind: lineage.kind,
    command: 'pi',
    args: budgeted.args,
    budgetArgIndexes: budgeted.budgetArgIndexes,
    contextBudgetReport: contextBudgetReport(budget),
    input: '',
    prompt,
    promptArgIndexes: [budgeted.args.length - 1],
    executableVersion: resolveExecutableVersion('pi', options),
    model,
    reasoningEffort: piEffort || null,
    serviceTier: null,
    resolvedSandbox: runsSandbox,
    requestedSandbox: resolvedSandbox,
    resolvedPermission,
    compensatingControl: args.includes('--tools'),
    webSearch: effectiveWebSearchPolicy(lineage),
  });
}

// Mirrors VIBE_SUPPORTED_MODELS in lib/deep-loop/executor-config.ts; the runner and the
// config validator must refuse the same aliases, and a test asserts the copies agree.
const VIBE_ALLOWED_MODELS = new Set(['deepseek-flash', 'mistral-5-flash']);
// The one builtin read tool vibe 3.2.x accepts in `--enabled-tools`: it reports `grep` there
// as matching no tool, because the agent searches through `bash`. Every other builtin can
// write a file, run a command, start an agent or reach the network.
const VIBE_READ_ONLY_TOOLS = Object.freeze(['read_file']);
const VIBE_PARTIAL_REASON = 'partial';

/**
 * True when the `vibe` binary is on PATH for this environment.
 * @param {NodeJS.ProcessEnv} [env] - The environment the probe runs in.
 * @returns {boolean} Whether `command -v vibe` succeeded.
 */
function isVibeBinaryAvailable(env = process.env) {
  const result = spawnSync('/bin/sh', ['-c', 'command -v vibe >/dev/null 2>&1'], {
    env,
    stdio: 'ignore',
  });
  return result.status === 0;
}

function readVibeExportRecord(lineageDir, sinceMs = null) {
  if (typeof lineageDir !== 'string' || lineageDir.trim() === '') return null;
  try {
    const exportPath = path.join(lineageDir, 'vibe-output', 'export.json');
    if (sinceMs !== null && fs.statSync(exportPath).mtimeMs < sinceMs) return null;
    const parsed = JSON.parse(fs.readFileSync(exportPath, 'utf8'));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * The verdict a Vibe lineage's export record supports, independent of the pool's settle status.
 *
 * Exit 3 is Vibe's "stopped without finishing" code, so it is a partial run rather than a
 * plain failure, but it still must not count as succeeded. A clean exit with no record, or a
 * record whose exit_code is not the integer 0, is a failure: a denied tool call can leave
 * stdout clean while the run itself did not finish, and a null or string value is not a code.
 */
function resolveVibeLineageOutcome(exitCode, lineageDir) {
  const exportRecord = readVibeExportRecord(lineageDir);
  if (
    exitCode === 0
    && exportRecord
    && Number.isInteger(exportRecord.exit_code)
    && exportRecord.exit_code === 0
    && (exportRecord.outcome === undefined || exportRecord.outcome === 'finished')
  ) {
    return 'success';
  }
  if (exitCode === 3 && exportRecord) return 'partial';
  return 'failure';
}

/**
 * The failure message for a Vibe lineage, or null when it finished cleanly.
 * @param {number} exitCode - The executor process exit code.
 * @param {string} lineageDir - The lineage folder holding vibe-output/export.json.
 * @returns {string|null} The reason the lineage failed, or null on success.
 */
function validateVibeCompletion(exitCode, lineageDir) {
  const outcome = resolveVibeLineageOutcome(exitCode, lineageDir);
  if (outcome === 'success') return null;
  if (outcome === 'partial') return 'reported a partial run (exit 3)';
  const exportRecord = readVibeExportRecord(lineageDir);
  if (!exportRecord) return `exited with code ${exitCode} without an export.json record`;
  // The record's own outcome is the only place an unfinished run is named, so the
  // message carries it; otherwise a failed run reads as a clean exit with a zero code.
  const recordedOutcome = typeof exportRecord.outcome === 'string' && exportRecord.outcome
    ? `, outcome ${exportRecord.outcome}`
    : '';
  return `exited with code ${exitCode} with export.json exit_code ${exportRecord.exit_code}${recordedOutcome}`;
}

/**
 * Build the print-mode `vibe` command for one lineage, with a lineage-local home.
 * @param {object} lineage - The executor row, carrying the model alias.
 * @param {string|object} prompt - The prompt text, or an options object.
 * @param {string} resolvedSandbox - The resolved sandbox policy.
 * @param {string} resolvedPermission - The resolved permission policy.
 * @param {object} [options] - Environment, repo root, prompt and lineage directory.
 * @param {boolean} [options.allowProviderKey] - Accept a provider key in the env as the login,
 *   so a host without a macOS keychain can run Vibe. Only for a caller that hands that key on.
 * @param {boolean} [options.hostSignIn] - False for a child that runs on another machine, where
 *   the sign-in file of this host does not exist.
 * @param {string} [options.platform] - The host platform, for tests.
 * @returns {object} The finalized lineage command.
 */
function buildVibeLineageCommand(lineage, prompt, resolvedSandbox, resolvedPermission, options) {
  // The adapter registry passes the prompt positionally; a direct caller may pass one
  // options object instead, since Vibe reads the prompt from a file rather than argv.
  if (options === undefined && prompt && typeof prompt === 'object') {
    options = prompt;
    prompt = typeof options.prompt === 'string' ? options.prompt : '';
  }
  options = options || {};
  const env = options.env || process.env;
  if (!isVibeBinaryAvailable(env)) {
    throw new ExecutorUnavailableError('cli-mistral-vibe executor unavailable: command -v vibe failed');
  }
  // A version probe still touches Vibe's home, so it runs in a throwaway home outside the
  // checkout and is removed before the lineage's own home is created.
  const probeHome = fs.mkdtempSync(path.join(os.tmpdir(), 'vibe-version-'));
  const versionResult = spawnSync('vibe', ['--version'], {
    env: { ...env, VIBE_HOME: probeHome },
    cwd: probeHome,
    encoding: 'utf8',
    timeout: 5000,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  fs.rmSync(probeHome, { recursive: true, force: true });
  const reportedVersion = readVibeVersion(versionResult.stdout);
  if (versionResult.error || versionResult.status !== 0 || !isSupportedVibeVersion(reportedVersion)) {
    throw inputError(
      `cli-mistral-vibe requires vibe ${VIBE_VERSION_RANGE}; found '${reportedVersion || 'unknown'}'`,
    );
  }

  const model = lineage.model;
  if (!VIBE_ALLOWED_MODELS.has(model)) {
    throw inputError(
      `cli-mistral-vibe model '${model}' is not in the enforced allowlist: ${[...VIBE_ALLOWED_MODELS].join(', ')}`,
    );
  }
  if (typeof options.lineageDir !== 'string' || options.lineageDir.trim() === '') {
    throw inputError('cli-mistral-vibe requires a lineage directory');
  }

  const repoRoot = options.repoRoot || path.resolve(__dirname, '../../../../..');
  const repoConfig = path.join(repoRoot, '.vibe', 'config.toml');
  if (!fs.existsSync(repoConfig)) {
    throw inputError('cli-mistral-vibe repository config is missing: .vibe/config.toml');
  }
  // A lineage without the repository's guards would run --auto-approve unguarded, so a
  // missing hooks file refuses the lineage rather than starting it.
  if (!fs.existsSync(path.join(repoRoot, '.vibe', 'hooks.toml'))) {
    throw inputError('cli-mistral-vibe repository hooks are missing: .vibe/hooks.toml');
  }
  // The run reads the operator's one shared sign-in. A private token copy would revoke it
  // for every other run, so a missing sign-in fails closed before any home is made. A key in the
  // env stands in for the sign-in only when the caller says so, because this file's own runner
  // deletes that key before it starts the child.
  const hasProviderKey = options.allowProviderKey === true && (env[VIBE_SHELL_KEY] || '').trim() !== '';
  // A host without a keychain keeps the sign-in in a file of the operator's home. Runs can share
  // that file only by sharing the home, so such a run brings its settings in its own folder.
  const signInHome = hasProviderKey || options.hostSignIn === false || vibeKeychainSignInPresent(env)
    ? null
    : vibeFileSignInHome(env, options.platform);
  if (!hasProviderKey && signInHome === null) {
    try {
      assertVibeKeychainSignIn(env);
    } catch (error) {
      throw new ExecutorUnavailableError(error.message);
    }
  }

  fs.mkdirSync(path.resolve(options.lineageDir), { recursive: true });
  // Vibe matches trust entries against the resolved cwd, so a lineage under a symlinked
  // temp root (/var -> /private/var) must be spelled resolved or no project config loads.
  const lineageDir = fs.realpathSync(path.resolve(options.lineageDir));
  const promptFile = path.join(lineageDir, 'vibe-prompt.txt');
  fs.writeFileSync(promptFile, typeof prompt === 'string' ? prompt : '', 'utf8');

  // Vibe reads its model roster and trust store from VIBE_HOME. A fresh home per lineage
  // keeps the operator's ~/.vibe untouched and gives two replicas independent state.
  // With the sign-in in a file the same settings go to the project folder of the lineage
  // instead, which Vibe loads over the home because the command carries --trust.
  const settingsDir = path.join(lineageDir, signInHome === null ? 'vibe-home' : '.vibe');
  const vibeHome = signInHome === null ? settingsDir : signInHome;
  fs.mkdirSync(settingsDir, { recursive: true });
  fs.copyFileSync(repoConfig, path.join(settingsDir, 'config.toml'));
  // A context budget reaches Vibe through the home config file this lineage already
  // owns, so the operator's own config is never touched.
  const budget = contextBudgetTranslation(lineage);
  if (budget.configToml.topLevel.length > 0 || budget.configToml.sections.length > 0) {
    applyConfigToml(path.join(settingsDir, 'config.toml'), budget.configToml);
  }
  if (signInHome === null) {
    fs.writeFileSync(
      path.join(vibeHome, 'trusted_folders.toml'),
      `trusted = [${JSON.stringify(lineageDir)}]\nuntrusted = []\n`,
      'utf8',
    );
  }
  // The checkout's own hooks file never loads from the lineage folder, because its commands ask
  // git for the checkout. This copy does, with each script anchored to the checkout. The
  // renderer is loaded here rather than at module scope, so a checkout without .vibe/
  // fails only its Vibe lineages, never the runner's other executor kinds.
  const rendererPath = path.resolve(
    __dirname,
    '../../../../../.vibe/plugins/repo-guards/render-home-hooks.cjs',
  );
  const { renderHomeHooks } = require(rendererPath);
  renderHomeHooks({ vibeHome: settingsDir, repoRoot });

  const outputDir = path.join(lineageDir, 'vibe-output');
  const args = [
    '--prompt-file', promptFile,
    '--output-dir', outputDir,
    '--trust',
    '--model', model,
    '--auto-approve',
  ];
  // In print mode --enabled-tools disables every tool it does not name, so a read-only
  // lineage runs with the one read tool only. The flag repeats once per tool.
  const readOnly = resolvedSandbox === 'read-only';
  if (readOnly) {
    for (const tool of VIBE_READ_ONLY_TOOLS) args.push('--enabled-tools', tool);
  }
  return finalizeLineageCommand({
    kind: lineage.kind,
    command: 'vibe',
    args,
    input: '',
    prompt,
    cwd: lineageDir,
    contextBudgetReport: contextBudgetReport(budget),
    // The session-start hook's default self-heal rebuilds stale dist output in the checkout,
    // lifecycle code no tool allowlist stops, so a read-only lineage keeps it warning-only.
    env: {
      VIBE_HOME: vibeHome,
      // Empty reads as unset, so an inherited choice cannot move this run to an API key.
      ...(signInHome === null ? {} : { [VIBE_MECHANISM_ENV]: '' }),
      ...(readOnly ? { SPECKIT_DIST_AUTO_REBUILD: '0' } : {}),
    },
    executableVersion: resolveExecutableVersion('vibe', options),
    model,
    reasoningEffort: null,
    serviceTier: null,
    // Vibe exposes no confinement flag. Read-only is the tool allowlist above, a compensating
    // control; any other request would claim a boundary the process never had, so it stays null.
    resolvedSandbox: readOnly ? 'read-only' : null,
    resolvedPermission: null,
    compensatingControl: readOnly,
    webSearch: effectiveWebSearchPolicy(lineage),
  });
}

// A native lineage ran the whole loop as `opencode run --command deep/<loop>`. OpenCode 2
// run has no --command and does not expand a slash message, so that adapter has no
// supported host. Native stays the single-executor kind, dispatched by the workflow.
const NATIVE_LINEAGE_REFUSAL = 'native fan-out lineages are not supported: OpenCode 2 run cannot start a '
  + 'registered command. Give each fan-out lineage a cli-* executor kind, or run the single-executor '
  + 'workflow with --executor=native.';

const LINEAGE_COMMAND_ADAPTERS = Object.freeze({
  'cli-codex': buildCodexLineageCommand,
  'cli-claude-code': buildClaudeLineageCommand,
  'cli-opencode': buildOpencodeLineageCommand,
  'cli-pi': buildPiLineageCommand,
  'cli-mistral-vibe': buildVibeLineageCommand,
});

/**
 * Build the subprocess command and deterministic invocation identity for a lineage.
 *
 * @returns {{command:string,args:string[],input?:string,cwd?:string,effectiveConfig:Object,invocationFingerprint:string}}
 */
function buildLineageCommand(lineage, prompt, resolvedSandbox, resolvedPermission, options = {}) {
  if (lineage.kind === 'native') {
    throw inputError(NATIVE_LINEAGE_REFUSAL);
  }
  const adapter = LINEAGE_COMMAND_ADAPTERS[lineage.kind];
  if (!adapter) {
    throw inputError(`Unknown fan-out executor kind: ${lineage.kind}`);
  }
  return adapter(lineage, prompt, resolvedSandbox, resolvedPermission, options);
}

/**
 * Whether `codex` resolves on the PATH of the given environment.
 *
 * @param {Object} [env=process.env] - Environment the lookup shell runs with.
 * @returns {boolean} True when `command -v codex` succeeds.
 */
function isCodexBinaryAvailable(env = process.env) {
  const result = spawnSync('/bin/sh', ['-c', 'command -v codex >/dev/null 2>&1'], {
    env,
    stdio: 'ignore',
  });
  return result.status === 0;
}

// Claude and OpenCode were the only two kinds spawning without this check, so an absent
// binary surfaced as a spawn failure mid-lineage rather than a refusal before the run.
function isClaudeBinaryAvailable(env = process.env) {
  const result = spawnSync('/bin/sh', ['-c', 'command -v claude >/dev/null 2>&1'], {
    env,
    stdio: 'ignore',
  });
  return result.status === 0;
}

/**
 * Whether an OpenCode binary resolves for the given environment.
 *
 * @param {Object} [env=process.env] - Environment the binary is resolved against.
 * @returns {boolean} True when resolveOpencodeBinary does not throw.
 */
function isOpencodeBinaryAvailable(env = process.env) {
  try {
    resolveOpencodeBinary(env);
    return true;
  } catch {
    return false;
  }
}

function isPiBinaryAvailable(env = process.env) {
  const result = spawnSync('/bin/sh', ['-c', 'command -v pi >/dev/null 2>&1'], {
    env,
    stdio: 'ignore',
  });
  return result.status === 0;
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ─────────────────────────────────────────────────────────────────────────────

async function main() {
  const args = readTextFileFlags(parseArgs());
  // A read-only view of a run in flight or settled: it reads the ledger and exits
  // before any config, lineage or ledger write is touched.
  if (args.status === true || args.status === 'true') {
    const statusLedgerPath = path.join(ensureString(args, 'baseArtifactDir'), 'orchestration-status.log');
    if (!fs.existsSync(statusLedgerPath)) throw inputError(`no fan-out status ledger at ${statusLedgerPath}`);
    process.stdout.write(`${formatFanoutStatusTable(readLedgerRecords(statusLedgerPath))}\n`);
    return;
  }
  const specFolder = validateNamespaceValue(ensureString(args, 'specFolder'), 'specFolder', inputError);
  const loopType = ensureString(args, 'loopType');
  assertActiveFanoutLoopType(loopType);
  // Optional shared research question, threaded into each lineage prompt so a research
  // fan-out can bind research_topic. Absent for review, which scopes by folder. Collapsed
  // to one line like the review focus, so a line break cannot forge a binding below it.
  const normalizedTopic = typeof args.researchTopic === 'string'
    ? args.researchTopic.replace(REVIEW_FOCUS_CONTROL_PATTERN, ' ').replace(/\s+/g, ' ').trim()
    : '';
  const researchTopic = normalizedTopic || null;
  // Optional operator review focus, carried into every review lineage beside its dimensions.
  const reviewFocus = normalizeReviewFocus(args.reviewFocus);
  if (reviewFocus && loopType !== 'review') {
    throw inputError('reviewFocus applies only to the review loop type');
  }
  if ((args.reviewTarget || args.reviewTargetType) && loopType !== 'review') {
    throw inputError('reviewTarget applies only to the review loop type');
  }
  const reviewTargetBinding = resolveReviewTarget(args.reviewTarget, args.reviewTargetType, specFolder);
  if (args.reviewScopeFile !== undefined && loopType !== 'review') {
    throw inputError('reviewScopeFile applies only to the review loop type');
  }
  const reviewScopeFiles = readReviewScopeFile(args.reviewScopeFile, process.cwd());
  const fanoutConfigJson = ensureString(args, 'fanoutConfigJson');
  const baseArtifactDir = validateBaseArtifactDir(ensureString(args, 'baseArtifactDir'), specFolder, loopType);
  const convergenceThreshold = parseOptionalNumber(args, 'convergenceThreshold');
  const lineageTimeoutHoursOverride = parseOptionalNumber(args, 'lineageTimeoutHours');
  const maxIterationsFlag = parseMaxIterationsFlag(args);
  assertLineageTimeoutHoursOverrideWithinCeiling(lineageTimeoutHoursOverride);
  const stopPolicy = normalizeStopPolicy(args.stopPolicy);
  const convergenceMode = normalizeConvergenceMode(args.convergenceMode);
  const depthMode = normalizeDepthMode(args.depthMode);
  const containmentModeOverride = normalizeContainmentMode(args.containmentMode);
  const sandboxWideningPolicy = normalizeSandboxWideningPolicy(args.sandboxWidening);

  const {
    parseFanoutConfig,
    expandLineages,
    preflightFanoutCapabilities,
    resolveSandboxMode,
    resolveClaudePermissionMode,
  } = await import('../lib/deep-loop/executor-config.ts');
  const {
    buildExecutorDispatchEnv,
    describeDispatchEnvGrant,
    deriveReceiptKeyForDispatch,
    detectSameKindFromStack,
    CLI_DISPATCH_STACK_ENV,
  } = await import('../lib/deep-loop/executor-audit.ts');
  const { snapshotOutOfScopeDirtyPaths, enforceWriteContainment, drainGitContentionWarnings, __internals: containmentInternals } = await import('../lib/deep-loop/write-containment.ts');
  const {
    DEFAULT_LINEAGE_TIMESTAMP_TOLERANCE_MS,
    checkLineageCompletion,
    checkLineageTimestampWindow,
  } = await import('../lib/deep-loop/lineage-timestamp-window.ts');
  // Route the executor spawn through the shipped effect gateway so a
  // fail-closed intent is recorded before the subprocess runs and a
  // confirmation after, into the effect ledger the enablement step reads.
  const { dispatchExecutorEffect } = await import('../lib/deep-loop/fanout-effect-dispatch.ts');
  // The field rules the append gateway validates ledger writes with, reused to admit a lane's records.
  const ledgerSchemas = await loadLedgerSchemas();

  maybeThrowTestFault();

  let rawConfig;
  try {
    rawConfig = JSON.parse(fanoutConfigJson);
  } catch {
    throw inputError('fanoutConfigJson is not valid JSON');
  }

  const lineagesDir = path.join(baseArtifactDir, 'lineages');
  const ledgerPath = path.join(baseArtifactDir, 'orchestration-status.log');
  // Placed before the live-lineage refusal, which throws in exactly the state a stop is for.
  if (args.stop !== undefined) {
    if (args.stop !== true) throw inputError('--stop takes no value');
    const stopOutcome = await stopLiveFanoutRun(ledgerPath);
    const stopExitCode = stopOutcome.survivors.length > 0 || stopOutcome.refused.length > 0 ? 2 : 0;
    jsonOut({ status: stopExitCode === 0 ? 'ok' : 'partial', ...stopOutcome });
    process.exit(stopExitCode);
  }
  // Beside --stop and before the live-lineage refusal for the same reason. A label is
  // checked before any path is built from it, and only a live lineage may be asked to
  // pause, so an unknown or finished label writes nothing.
  if (args.preempt !== undefined) {
    if (typeof args.preempt !== 'string') throw inputError('--preempt takes a lineage label');
    if (!LINEAGE_LABEL_PATTERN.test(args.preempt)) {
      throw inputError('--preempt label must match /^[a-z0-9][a-z0-9-]*$/ (lowercase, digits, hyphens; dir-safe)');
    }
    const liveLabels = new Set(detectLiveLineages(readLedgerRecords(ledgerPath))
      .map((lineage) => lineage.label));
    if (!liveLabels.has(args.preempt)) {
      throw inputError(`--preempt refused: lineage ${args.preempt} is not live`);
    }
    jsonOut({
      status: 'ok',
      ...requestLineagePreempt({
        label: args.preempt,
        loopType,
        ledgerPath,
        lineagesDir,
      }),
    });
    process.exit(0);
  }
  const summaryPath = path.join(baseArtifactDir, 'orchestration-summary.json');
  // This process appends to its own ledgers throughout every lineage's dispatch —
  // a heartbeat on a timer, plus each start and settle. They sit above every
  // lineage dir, so a tree diff attributes the supervisor's own bookkeeping to
  // whichever leaf happened to be running, and once these files are committed the
  // revert restores them from HEAD and erases the record of the run in progress.
  // Named as whole paths so a neighbour sharing a prefix stays guarded.
  const orchestratorOwnedPaths = [
    ledgerPath,
    summaryPath,
    observabilityPathForLedger(ledgerPath),
  ];
  // Repo root for write containment, resolved once for the whole run: the working
  // directory, unless an operator pins DEEP_LOOP_REPO_ROOT or the artifact tree
  // resolves into a different checkout via symlink. Every lineage lives under the
  // same tree, so this is the same for all of them (see runtime-bootstrap).
  const containmentRepoRoot = require('./runtime-bootstrap.cjs')
    .resolveContainmentRepoRoot(process.env, process.cwd(), {
      artifactDir: lineagesDir,
      gitToplevel: (dir) => containmentInternals.resolveGitToplevel(dir),
    });
  const runId = `${Date.now()}-${randomBytes(3).toString('hex')}`;
  const parsedFanoutConfig = parseFanoutConfig(rawConfig);
  // CLI flag first, then the fan-out config value, then the schema default. Mutable
  // because a detected second writer latches this run into preserve for good.
  let containmentMode = containmentModeOverride ?? parsedFanoutConfig.containment.mode ?? 'preserve';
  const containmentChurnThreshold = parsedFanoutConfig.containment.churnThreshold;
  // The cumulative arm needs no flag of its own: it takes the same config route the per-window
  // threshold already takes, and a caller who wants one arm and not the other sets the other
  // to 0.
  const containmentChurnCumulativeThreshold = parsedFanoutConfig.containment.churnCumulativeThreshold;

  const rawGuardConfig = rawConfigWithCliBudgetOverrides(rawConfig, args);
  const stallWatchdogMs = normalizeStallWatchdogMs(rawGuardConfig);
  const lineageBudgetGuards = normalizeLineageBudgetGuards(rawGuardConfig);
  // Built once for the run and checked here, so a broken pool entry stops the run before
  // any lineage starts instead of surfacing on the first quota failure hours in.
  // A config without its own quotaPools takes the operator's default pools file, so the
  // accounts are declared once rather than in every run's config.
  let quotaPools;
  try {
    const poolSource = resolveQuotaPoolsSource(rawConfig);
    // Exhausted accounts are read from and written to the shared state file, so a run
    // skips an account an earlier run or a single dispatch already found spent.
    quotaPools = buildQuotaPoolRegistry(poolSource.pools, {
      accountState: createQuotaAccountState({ filePath: resolveQuotaStateFile() }),
    });
    if (poolSource.source && poolSource.source !== 'config' && quotaPools.pools.length > 0) {
      process.stderr.write(
        `[fanout-run] quota pools: ${quotaPools.pools.map((pool) => pool.id).join(', ')} from ${poolSource.source}\n`,
      );
    }
  } catch (error) {
    throw inputError(`fan-out refused: ${error.message}`);
  }
  const guardedAssignment = applyFlatPoolAssignmentGuard(parsedFanoutConfig);
  const fanoutConfig = guardedAssignment.config;
  const matrixExpandedLineages = expandLineages(fanoutConfig);
  const expandedLineages = flagLineageBudgets(matrixExpandedLineages, maxIterationsFlag);
  for (const note of flagLineageBudgetNotes(matrixExpandedLineages, expandedLineages)) {
    process.stderr.write(`${note}\n`);
  }
  const nativeLineages = expandedLineages.filter((lineage) => lineage.kind === 'native');
  if (nativeLineages.length > 0) {
    const labels = nativeLineages.map((lineage) => lineage.label).join(', ');
    throw inputError(`fan-out refused for lineage(s) ${labels}: ${NATIVE_LINEAGE_REFUSAL}`);
  }
  const expansiveBudgets = depthMode === 'expansive' && ACTIVE_FANOUT_LOOP_TYPES.has(loopType);
  const budgetPartition = expansiveBudgets
    ? partitionFrontierNodes(baseArtifactDir, expandedLineages.map((lineage) => lineage.label))
    : null;
  const matrixLineages = expansiveBudgets
    ? expansiveLineageBudgets(expandedLineages, { loopType, partition: budgetPartition })
    : expandedLineages;
  if (expansiveBudgets) {
    for (const note of expansiveLineageBudgetNotes(expandedLineages, matrixLineages, budgetPartition)) {
      process.stderr.write(`${note}\n`);
    }
  }
  // A rerun of one lineage names it against the same matrix, so the lineage keeps the
  // budget and frontier share it had in the full run and nobody edits the matrix by hand.
  if (args.onlyLineage !== undefined
    && (typeof args.onlyLineage !== 'string'
      || !matrixLineages.some((lineage) => lineage.label === args.onlyLineage))) {
    throw inputError(
      `--only-lineage must name a lineage of this executor matrix (${matrixLineages.map((lineage) => lineage.label).join(', ')})`,
    );
  }
  const allLineages = args.onlyLineage === undefined
    ? matrixLineages
    : matrixLineages.filter((lineage) => lineage.label === args.onlyLineage);
  // One lineage is not a fan-out. A caller who lands here with one lineage has left the
  // workflow that owns the packet init, synthesis and save phases, and a CLI lineage
  // would then run every iteration in one process.
  if (ACTIVE_FANOUT_LOOP_TYPES.has(loopType)
    && matrixLineages.length === 1
    && args.onlyLineage === undefined) {
    throw inputError(
      `fan-out refused: this ${loopType} executor matrix expands to one lineage. `
        + `Run the single-executor /deep:${loopType} workflow instead; it runs the packet `
        + 'init, synthesis and save phases, which this runner does not.',
    );
  }
  if ((loopType === 'research' || loopType === 'review') && stopPolicy === 'max-iterations') {
    const uncappedLineages = allLineages.filter((lineage) => (
      !Number.isInteger(lineage.iterations) || lineage.iterations <= 0
    ));
    if (uncappedLineages.length > 0) {
      const labels = uncappedLineages.map((lineage) => lineage.label).join(', ');
      throw inputError(
        `stopPolicy=max-iterations requires a positive lineage iteration cap for lineage(s): ${labels}`,
      );
    }
  }
  try {
    preflightFanoutCapabilities(allLineages);
  } catch (error) {
    throw inputError(error instanceof Error ? error.message : String(error));
  }
  for (const lineage of allLineages) {
    const hint = claudePermissionHint(lineage, resolveClaudePermissionMode(lineage.sandboxMode));
    if (hint) process.stderr.write(`[fanout-run] warning: ${hint}\n`);
  }

  // Aggregate budget is a SEPARATE ceiling from the per-lineage cap enforced inside the
  // worker below — both must pass, neither replaces the other. Checked upfront (before any
  // lineage spawns) because it is fully computable from static config, so failing fast here
  // avoids burning real subprocess time on a run that was already over budget at submission.
  const aggregateBudgetDecision = evaluateAggregateBudgetCap({
    lineages: allLineages,
    guards: rawGuardConfig,
    maxRetries: fanoutConfig.maxRetries,
  });

  // One builder for the real dispatch and the preview, so the preview shows the command
  // a run would spawn and not a reconstruction of it.
  const buildLineageDispatch = (lineage, lineageDir, frontierScope) => {
    const sessionId = readStoredLineageSessionId(loopType, lineageDir) || `fanout-${lineage.label}-${runId}`;
    const promptLineageDir = path.resolve(process.cwd(), lineageDir);
    const prompt = buildLoopPrompt(loopType, specFolder, promptLineageDir, sessionId, lineage, researchTopic, {
      convergenceThreshold,
      convergenceMode,
      depthMode,
      frontierScope,
      stopPolicy,
      reviewFocus,
      reviewScopeFiles,
      reviewTarget: reviewTargetBinding.target,
      reviewTargetType: reviewTargetBinding.type,
    });

    // Sandbox resolution stays write-capable by default even for review lineages:
    // the review subprocess writes its own iteration artifacts (iterations/iteration-NNN.md,
    // deep-review-state.jsonl, review-report.md, resource-map.md) INTO lineageDir, so a
    // blanket read-only default would break those writes. The lineageDir-only write boundary
    // is enforced by the lineage prompt's explicit write-scope instruction (which also names the
    // repo tooling a weaker model must not run) rather than by a narrower sandbox; a path-scoped
    // workspace-write would be the stronger fix if the CLIs exposed one. Callers can still pass an
    // explicit sandboxMode to override.
    //
    // cli-opencode takes the same workspace-write default. It has no OS-level sandbox, so its
    // builder honours workspace-write by denying external_directory to the file tools and
    // records that as a compensating control: Bash can still write outside the working
    // directory. An explicit read-only is a catch-all deny with only the read tools allowed,
    // and the lineage is refused unless OpenCode resolves the pinned agent that way.
    const effectiveSandbox = resolveSandboxMode(lineage.sandboxMode);
    const effectivePermission = resolveClaudePermissionMode(lineage.sandboxMode);

    const built = buildLineageCommand(lineage, prompt, effectiveSandbox, effectivePermission, {
      loopType,
      specFolder,
      lineageDir: promptLineageDir,
      sessionId,
      convergenceThreshold,
      convergenceMode,
      depthMode,
      frontierScope,
      stopPolicy,
      researchTopic,
      reviewFocus,
      reviewTarget: reviewTargetBinding.target,
      reviewTargetType: reviewTargetBinding.type,
    });
    // A lineage the operator let widen records that permission where the run already records how
    // its command came out, so whoever reads the dispatch metadata sees who allowed the wider
    // sandbox rather than inferring it from the flags of the run.
    const effectiveConfig = lineage.allowSandboxWidening === true
      ? { ...built.effectiveConfig, sandboxWideningAllowed: true }
      : built.effectiveConfig;
    return { ...built, sessionId, prompt, promptLineageDir, effectivePermission, effectiveConfig };
  };

  // Both dispatch guards run here, before the preview branch and before any lineage directory,
  // ledger row, lock or spawn, so a refused run leaves the artifact tree as it found it and a
  // preview reports the refusal a real run reports instead of a command it would never spawn.
  for (const lineage of allLineages) {
    // A listed key the kind filter could never hand the child makes the grant a narrower promise
    // than the caller asked for, so it is refused under either widening policy.
    // A quota pool's credential key is a grant the runner may apply on a reroute, so it
    // passes the same filter check before the first dispatch.
    for (const key of [...(lineage.envGrant ?? []), ...quotaPools.grantKeysFor(lineage)]) {
      // The per-kind filter is the one answer to what a child can receive, so the key is read
      // through it. The probe value is empty and never read: the filter keeps a key by its name.
      const carried = Object.prototype.hasOwnProperty.call(
        buildExecutorDispatchEnv(lineage, { [key]: '' }),
        key,
      );
      if (carried) continue;
      throw inputError(
        `fan-out refused: lineage ${lineage.label} (${lineage.kind}) grants ${key}, `
          + `which is outside the ${lineage.kind} environment filter`,
      );
    }
    if (sandboxWideningPolicy !== 'refuse' || lineage.allowSandboxWidening === true) continue;
    const requestedMode = resolveSandboxMode(lineage.sandboxMode);
    // The refusal is decided from the kind and the requested mode alone, never by building the
    // command. A build runs every builder precondition, so one missing binary, one model outside
    // the kind allowlist or one unresolvable agent roster would abort the whole run where the same
    // config without this policy fails only that lineage, and the builders write or spawn while
    // they build, so a refused run would leave a workspace or a probe behind anyway. The pi
    // builder is the only one that reports a widening, and it reports it at the mode this
    // rule refuses, so deciding here loses no refusal.
    const refusal = sandboxWideningRefusal(lineage.kind, requestedMode);
    if (refusal === null) continue;
    throw inputError(
      `fan-out refused (sandbox-widening ${sandboxWideningPolicy}): lineage ${lineage.label} `
        + `(${lineage.kind}) requests ${requestedMode} and its command runs wider than that `
        + `(${refusal.from}). Allow it with allowSandboxWidening: true on the lineage, or run `
        + 'with --sandbox-widening allow',
    );
  }

  // A preview builds every lineage's command exactly as a run would, prints it with the
  // prompt replaced by its digest, and exits before any directory, ledger, lock,
  // checkpoint or frontier store is written.
  if (args.preview === true || args.preview === 'true') {
    const previewPartition = resolveFrontierPartition({
      depthMode,
      budgetPartition,
      baseArtifactDir,
      labels: allLineages.map((lineage) => lineage.label),
    });
    const lineages = allLineages.map((lineage) => {
      if (lineage.kind === 'cli-mistral-vibe') {
        return {
          label: lineage.label,
          kind: lineage.kind,
          command: null,
          note: 'cli-mistral-vibe writes its home and prompt file into the lineage directory '
            + 'while its command is built, so the preview does not build it',
        };
      }
      const frontierScope = previewPartition ? (previewPartition[lineage.label] || []).map((node) => node.nodeId) : [];
      const built = buildLineageDispatch(lineage, path.join(lineagesDir, lineage.label), frontierScope);
      const promptToken = `<prompt:${digestText(built.prompt)}>`;
      return {
        label: lineage.label,
        kind: lineage.kind,
        command: built.command,
        args: built.redactedArgs,
        ...(typeof built.input === 'string' ? { stdin: built.input === built.prompt ? promptToken : '<input>' } : {}),
        cwd: built.cwd ?? process.cwd(),
        // The Claude config dir reaches the child through its environment, not the argv.
        ...(lineage.kind === 'cli-claude-code' && lineage.configDir
          ? { config_dir: validateClaudeConfigDir(lineage.configDir) }
          : {}),
        session_id: built.sessionId,
        iterations: lineage.iterations ?? null,
        frontier_scope: frontierScope,
        effective_config: built.effectiveConfig,
        invocation_fingerprint: built.invocationFingerprint,
      };
    });
    // The aggregate sums one attempt per lineage, which is what its cap gates on, while each
    // lineage's estimated_cost_units also counts every retry. The two keys share a name, so
    // the preview says what each one counts.
    const aggregateBudget = {
      ...aggregateBudgetDecision,
      units: {
        'upper_bound.estimated_cost_units':
          'sum of every lineage\'s base_cost_units: one attempt each, the spend the aggregate cap gates on',
        'upper_bound.per_lineage[].base_cost_units':
          'iterations x cost units per iteration for one attempt of this lineage',
        'upper_bound.per_lineage[].estimated_cost_units':
          'base_cost_units x (retries + 1): the worst case if every retry runs; reported, never gated',
      },
    };
    // The halt line a dry run prints for the spawn this preview withheld, written here so it
    // does not depend on the conductor composing it.
    const dryRunHalt = {
      type: 'event',
      event: 'dry_run_halt',
      mode: loopType,
      boundary: 'child-spawn',
      step: 'step_fanout_spawn',
      timestamp: new Date().toISOString(),
      detail: `fanout-run --preview previewed ${lineages.length} lineage(s) `
        + `(${lineages.map((lineage) => lineage.label).join(', ')}), spawned none and wrote nothing`,
    };
    const topicDigest = researchTopic ? digestText(researchTopic) : null;
    jsonOut({
      status: 'preview', topic_digest: topicDigest, dry_run_halt: dryRunHalt, lineages, aggregate_budget: aggregateBudget,
    });
    return;
  }
  if (!aggregateBudgetDecision.continue_allowed) {
    appendFanoutStatusLedger(ledgerPath, {
      event: 'aggregate_budget_cap_exceeded',
      at: new Date().toISOString(),
      run_id: runId,
      loop_type: loopType,
      spec_folder: specFolder,
      severity: 'error',
      stop_reasons: aggregateBudgetDecision.stop_reasons,
      upper_bound: aggregateBudgetDecision.upper_bound,
    });
    throw inputError(
      `fan-out aggregate budget exceeded: ${aggregateBudgetDecision.upper_bound.estimated_cost_units} > `
        + `${aggregateBudgetDecision.upper_bound.max_aggregate_cost_units} cost units across `
        + `${aggregateBudgetDecision.upper_bound.lineage_count} lineage(s)`,
    );
  }

  // A fan-out run is one run in the index, and this process is its only writer: a lineage
  // that wrote its own would show one run as several. The started row lands here, after
  // every refusal and after the preview returned, so a run that dispatched nothing leaves
  // no row, and before the first summary write, so no summary exists without it.
  // The index records a run, never gates it: an index that cannot be written says so on
  // stderr and the run keeps its dispatch, its summary and the exit code its lineages earned.
  const appendFanoutRunRow = (status, stopReason = null) => {
    try {
      return appendRunIndexRow({
        run_id: runId,
        loop_type: loopType,
        runner: 'fanout',
        spec_folder: specFolder,
        status,
        stop_reason: stopReason,
        pid: process.pid,
        lock_path: null,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      process.stderr.write(`[fanout-run] run index row not written (${status}): ${message}\n`);
      return null;
    }
  };
  appendFanoutRunRow('started');

  const progressHeartbeatMs = normalizeProgressHeartbeatMs(fanoutConfig.progressHeartbeatSeconds);
  const postExitGraceMs = normalizePostExitGraceMs(rawGuardConfig, progressHeartbeatMs);
  const slotIntervalMs = progressHeartbeatMs;

  logFlatPoolGuardRejections({
    rejections: guardedAssignment.rejections,
    ledgerPath,
    runId,
    loopType,
    specFolder,
  });

  // Fan-out pool owns every lineage kind. The old YAML-native branch dispatched the
  // LEAF review agent with a full-loop prompt, which is invalid; keep full-loop
  // ownership here so all lineages share the same retries and artifact validation.
  const cliLineages = allLineages;
  const frontierPartition = resolveFrontierPartition({
    depthMode,
    budgetPartition,
    baseArtifactDir,
    labels: cliLineages.map((lineage) => lineage.label),
  });
  const frontierPartitionSummary = frontierPartition
    ? { frontier_partition: Object.fromEntries(Object.entries(frontierPartition).map(([label, nodes]) => [label, nodes.map((node) => node.nodeId)])) }
    : {};
  const checkpointPath = waitCheckpointPath(baseArtifactDir);
  const resumeWaiting = await resumeWaitingCheckpoint({
    checkpointPath,
    ledgerPath,
    runId,
    loopType,
    specFolder,
  });
  if (!resumeWaiting.didWait) {
    await persistPreDispatchWait({
      checkpointPath,
      ledgerPath,
      runId,
      loopType,
      specFolder,
      waitMs: args.preDispatchWaitMs,
    });
  }

  if (cliLineages.length === 0) {
    const summary = {
      total: 0,
      succeeded: 0,
      failed: 0,
      all_failed: false,
      gauges: { lag: 0, pending: 0, failed: 0 },
      convergence: { status: 'converged', reason: 'empty_tick', no_new_findings: true },
    };
    writeOrchestrationSummary(summaryPath, {
      run_id: runId,
      loop_type: loopType,
      spec_folder: specFolder,
      base_artifact_dir: baseArtifactDir,
      total_cli_lineages: 0,
      ...summary,
    });
    appendFanoutRunRow('finished', runSummaryStopReason(summary));
    jsonOut({ status: 'ok', message: 'no CLI lineages to spawn', run_id: runId, results: [], summary });
    return;
  }

  fs.mkdirSync(lineagesDir, { recursive: true });
  // A lineage that outlived its runner still holds the lineage directory and the
  // stored session id. Dispatching under that same directory would put a second
  // writer beside it, so refuse the whole run before any orphan mark or spawn and
  // let the operator stop the surviving process first.
  const liveLineages = detectLiveLineages(readLedgerRecords(ledgerPath));
  if (liveLineages.length > 0) {
    const running = liveLineages
      .map((lineage) => `${lineage.label} (pid ${lineage.pid})`)
      .join(', ');
    throw inputError(
      `fan-out refused: lineage still running from an earlier run: ${running}. `
        + 'Stop it before re-running: run this command with --stop.',
    );
  }
  const runBinding = loopType === 'review' ? reviewTargetBinding.target : researchTopic;
  // Judged once, before any attempt: a retry of a lineage that failed after writing its
  // completed config must meet the strict check again, not be waved through as finished.
  const finishedLineageSkipReasons = new Map();
  const finishedLineageRefusals = [];
  // A vibe command writes its home and prompt file into the lineage folder while it is built,
  // so a finished vibe lineage is matched on its kind alone instead of being built in place.
  const currentEffectiveConfig = (lineage, lineageDir) => {
    if (lineage.kind === 'cli-mistral-vibe') return { kind: lineage.kind };
    const frontierScope = frontierPartition ? (frontierPartition[lineage.label] || []).map((node) => node.nodeId) : [];
    try {
      return buildLineageDispatch(lineage, lineageDir, frontierScope).effectiveConfig;
    } catch {
      return null;
    }
  };
  for (const lineage of cliLineages) {
    const lineageDir = path.join(lineagesDir, lineage.label);
    const skipReason = finishedLineageSkipReason({ loopType, lineageDir, lineage, stopPolicy });
    if (!skipReason) continue;
    const mismatch = finishedLineageMismatch({
      loopType,
      lineageDir,
      label: lineage.label,
      binding: runBinding,
      effectiveConfig: currentEffectiveConfig(lineage, lineageDir),
    });
    if (mismatch) finishedLineageRefusals.push(mismatch);
    else finishedLineageSkipReasons.set(lineage.label, skipReason);
  }
  // A skipped lineage hands its old results to the merge, which reads every lineage folder.
  // Refusing only the mismatched ones would still merge them beside the fresh ones, so one
  // mismatch refuses the whole run before any orphan mark, spawn or summary write.
  if (finishedLineageRefusals.length > 0) {
    // An older lineage can be accepted in the ledger while its model left the config's first
    // status. Listing it as open would send the operator to run finished work again.
    const accepted = new Set(settledResultsFromLedger(readLedgerRecords(ledgerPath), matrixLineages.map(({ label }) => label), lineagesDir)
      .filter((result) => result.status === 'fulfilled')
      .map((result) => result.label));
    const openLabels = matrixLineages
      .filter((lineage) => !accepted.has(lineage.label) && !finishedLineageSkipReason({
        loopType, lineageDir: path.join(lineagesDir, lineage.label), lineage, stopPolicy,
      }))
      .map((lineage) => lineage.label);
    throw inputError(finishedLineageRefusal({ loopType, mismatches: finishedLineageRefusals, openLabels }));
  }
  // Written only once every refusal has passed, so a refused run leaves the root config
  // as the workflow wrote it. An explicit --max-iterations already sits in the root
  // config, so only a defaulted budget is rewritten.
  if (expansiveBudgets && maxIterationsFlag === null) {
    const budgetTable = writeRootConfigBudget({ loopType, baseArtifactDir, lineages: matrixLineages });
    if (budgetTable) process.stderr.write(`${budgetTable}\n`);
  }
  const orphanedLineages = markOrphanedLineages(ledgerPath);
  const initialRetryCounts = readRetryCountsFromLedger(ledgerPath);
  const rootLineageValues = readRootLineageValues(loopType, baseArtifactDir);

  const lineageSnapshots = new Map();
  const lineageSlotAccounting = new Map();
  const lineageProcessLiveness = new Map();
  let latestGauges = { lag: cliLineages.length, pending: cliLineages.length, failed: 0 };
  let stoppedSummaryWritten = false;

  const writeStoppedSummary = (signal) => {
    if (stoppedSummaryWritten) return;
    stoppedSummaryWritten = true;
    const ledgerRecords = readLedgerRecords(ledgerPath);
    const { live, refused } = stopActiveLineageProcesses(signal, ledgerRecords);
    // A held child refused for an unproven identity was still terminated above and still
    // owns its group, so it can survive the grace period like a live one. A mismatch means
    // what answers at that pid is not the lineage and must not keep it open.
    const survivors = lineagesStillAnsweringAfterGrace([
      ...live,
      ...refused.filter((lineage) => HELD_CHILD_UNPROVEN_REASONS.has(lineage.reason))
        .map(({ label, pid }) => ({ label, pid })),
    ]).map(({ label, pid }) => ({ label, pid }));
    const survivorLabels = new Set(survivors.map((survivor) => survivor.label));
    const stoppedAtIso = new Date().toISOString();
    // Each lineage still running, or waiting in the queue after a preempt, is closed with
    // its own row, so the next run neither requeues it as an orphan nor charges it a retry,
    // and the summary reads it as stopped. A survivor gets no row: it is still running, and
    // a later --stop or rerun must see it live.
    for (const lineage of cliLineages) {
      const snapshot = lineageSnapshots.get(lineage.label);
      // A preempted attempt is closed in the ledger while its lineage waits in the queue
      // with its work kept, so a stop closes it too: the ledger's last word on it must be
      // the stop, not a preempt a later reader would take for a lineage still in flight.
      const latestRow = ledgerRecords.filter((record) => record
        && record.label === lineage.label).at(-1);
      const queuedAfterPreempt = latestRow !== undefined
        && (latestRow.event === 'preempted' || latestRow.status === 'preempted');
      const open = queuedAfterPreempt
        || (snapshot !== undefined && (snapshot.status === 'running' || snapshot.status === 'queued'));
      if (!open || survivorLabels.has(lineage.label)) continue;
      const spawnedRow = ledgerRecords.filter((record) => record
        && record.event === 'spawned'
        && record.label === lineage.label).at(-1);
      appendFanoutStatusLedger(ledgerPath, stoppedLineageRow({
        label: lineage.label,
        pid: spawnedRow ? Number(spawnedRow.pid) : null,
        signal,
      }));
      // A preempt's sentinel outlives its attempt by design, because the dispatch that resumes
      // the lineage is what removes it. A stop ends that dispatch, so the pause file of this
      // run's preempt goes with the row that closes the lineage: left behind, it would pause a
      // later attempt at its first boundary without a request that attempt could answer.
      if (ledgerRecords.some((record) => record
        && record.label === lineage.label
        && record.event === 'preempt_requested')) {
        removeLineagePauseSentinel(loopType, path.join(lineagesDir, lineage.label));
      }
      redactTerminalLineageLogs(path.join(lineagesDir, lineage.label));
      lineageSnapshots.set(lineage.label, { ...snapshot, label: lineage.label, status: 'stopped', stopped_at_iso: stoppedAtIso });
    }
    const partial = summarizeSnapshots(cliLineages, lineageSnapshots);
    const gauges = {
      lag: latestGauges.lag,
      pending: latestGauges.pending,
      failed: Math.max(latestGauges.failed, partial.summary.failed),
    };
    appendFanoutStatusLedger(ledgerPath, {
      event: 'run_stopped',
      status: 'stopped',
      run_id: runId,
      signal,
      at: stoppedAtIso,
      gauges,
      survivors,
    });
    const stoppedSummary = {
      run_id: runId,
      loop_type: loopType,
      spec_folder: specFolder,
      base_artifact_dir: baseArtifactDir,
      total_cli_lineages: cliLineages.length,
      ...frontierPartitionSummary,
      stopped: true,
      stopped_signal: signal,
      stopped_at_iso: stoppedAtIso,
      status: 'partial',
      ...partial.summary,
      // A stopped run never measured the width it held, so it reports the configured
      // width alone rather than a peak and a mean the partial run did not observe.
      concurrency: { configured: fanoutConfig.concurrency },
      gauges,
      survivors,
      results: partial.results,
    };
    writeOrchestrationSummary(summaryPath, stoppedSummary);
    appendFanoutRunRow('finished', runSummaryStopReason(stoppedSummary));
  };

  installFanoutSignalHandlers(writeStoppedSummary);
  // Recorded with each spawn, so a --stop can still reach this runner once a lineage's
  // leader has exited and its kernel parent link is gone.
  const runnerProcessStart = processStartOf(process.pid);

  const { results, summary } = await runCappedPool({
    items: cliLineages,
    concurrency: fanoutConfig.concurrency,
    maxRetries: fanoutConfig.maxRetries,
    priorityOf: (lineage) => lineage.priority ?? null,
    ageUpMs: fanoutConfig.priorityAgeUpMs,
    lagCeilingMs: fanoutConfig.lagCeilingMs,
    postExitGraceMs,
    initialRetryCounts,
    quotaRecovery: {
      registry: quotaPools.registry,
      modelIdOf: (lineage) => quotaPools.profileIdOf(lineage),
      onQuotaExhausted: ({ item, label, resetAtMs }) => {
        const pool = quotaPools.poolForLineage(item);
        if (!pool) return;
        const nowMs = Date.now();
        const untilMs = exhaustedUntilMs({ resetAtMs, nowMs });
        quotaPools.markPoolExhausted(pool, untilMs);
        appendFanoutStatusLedger(ledgerPath, {
          event: 'quota_account_exhausted',
          at: new Date(nowMs).toISOString(),
          run_id: runId,
          label,
          pool: pool.id,
          until: new Date(untilMs).toISOString(),
        });
      },
      // The row names both pools and the grant by its id, never a credential value.
      reroute: ({ item, label }) => {
        const outcome = quotaPools.rerouteLineage(item);
        if (!outcome.applied) return outcome.reason;
        appendFanoutStatusLedger(ledgerPath, {
          event: 'quota_reroute',
          at: new Date().toISOString(),
          run_id: runId,
          label,
          from_pool: outcome.fromPool,
          to_pool: outcome.toPool,
          model: outcome.model,
          grant_id: outcome.grantId,
          reason: outcome.reason,
        });
        return true;
      },
      waitUntilReset: ({ label, delayMs }) => waitForQuotaReset({
        lineageDir: path.join(lineagesDir, label),
        label,
        delayMs,
        runId,
        loopType,
        specFolder,
        ledgerPath,
      }),
    },
    getAttemptLiveness: (attempt) => lineageProcessLiveness.get(`${attempt.label}:${attempt.attempt}`) ?? { alive: true },
    onEvent: (event) => {
      const enrichedEvent = decorateSlotAccountingEvent(event, lineageSlotAccounting);
      updateLineageSnapshot(lineageSnapshots, enrichedEvent);
      if (enrichedEvent.gauges) latestGauges = enrichedEvent.gauges;
      appendFanoutStatusLedger(ledgerPath, enrichedEvent);
      if (enrichedEvent.event === 'completed' && enrichedEvent.label) {
        redactTerminalLineageLogs(path.join(lineagesDir, enrichedEvent.label));
      }
      // Only the pool knows when a failure has no retry left. Said the moment it settles,
      // so an operator watching the run learns a lineage is gone before the run ends.
      if (enrichedEvent.event === 'failed' && enrichedEvent.terminal === true) {
        if (enrichedEvent.label) redactTerminalLineageLogs(path.join(lineagesDir, enrichedEvent.label));
        const error = enrichedEvent.error || {};
        process.stderr.write(
          `[fanout-run] lineage ${enrichedEvent.label} failed (${error.failure_class || 'unknown'}): `
            + `${String(error.message || 'no message').slice(0, 400)}\n`,
        );
      }
    },
    worker: async (lineage, context) => {
      const slotWindowStartIso = new Date().toISOString();
      const hrStart = process.hrtime();
      const attempt = Number.isFinite(Number(context.attempt)) ? Number(context.attempt) : 1;
      const livenessKey = `${lineage.label}:${attempt}`;
      const lineageDir = path.join(lineagesDir, lineage.label);
      const skipReason = finishedLineageSkipReasons.get(lineage.label);
      if (skipReason) {
        appendFanoutStatusLedger(ledgerPath, {
          event: 'skipped_complete',
          status: 'skipped',
          label: lineage.label,
          attempt,
          run_id: runId,
          reason: skipReason,
          at: new Date().toISOString(),
        });
        process.stderr.write(`[fanout-run] lineage ${lineage.label} skipped: ${skipReason}\n`);
        return { label: lineage.label, exitCode: 0, timedOut: false, skipped: true, skipReason };
      }
      const resumed = resumePreemptedLineage({ loopType, label: lineage.label, lineageDir, ledgerPath, attempt, runId });
      // The resume above answers a settled preempt; a stop or a crash ends one before it can,
      // and that path leaves the sentinel with no request this attempt could answer.
      if (!resumed.resumed) {
        clearPreemptSentinelWithNoRequest({ loopType, label: lineage.label, lineageDir, ledgerPath });
      }
      if (frontierPartition) writeLineageFrontierStore(lineageDir, frontierPartition[lineage.label] || [], { inbox: loopType !== 'review' });
      const frontierScope = frontierPartition ? (frontierPartition[lineage.label] || []).map((node) => node.nodeId) : [];

      const budgetDecision = evaluateLineageBudgetCap({
        lineage,
        guards: lineageBudgetGuards,
        maxRetries: fanoutConfig.maxRetries,
      });
      if (!budgetDecision.continue_allowed) {
        appendFanoutStatusLedger(ledgerPath, {
          event: 'budget_cap_exceeded',
          label: lineage.label,
          at: new Date().toISOString(),
          severity: 'error',
          stop_reasons: budgetDecision.stop_reasons,
          upper_bound: budgetDecision.upper_bound,
          gauges: latestGauges,
        });
        const failure = new Error(
          `lineage ${lineage.label} exceeds configured budget cap: `
            + `${budgetDecision.upper_bound.estimated_cost_units} > ${budgetDecision.upper_bound.max_cost_units_per_lineage} cost units`,
        );
        failure.label = lineage.label;
        failure.exitCode = null;
        failure.timedOut = false;
        failure.budgetCap = budgetDecision;
        throw failure;
      }

      const stateDir = path.join(lineageDir, '.executor-state');
      fs.mkdirSync(lineageDir, { recursive: true });
      fs.mkdirSync(stateDir, { recursive: true });

      const {
        sessionId,
        promptLineageDir,
        effectivePermission,
        command,
        args: cmdArgs,
        input,
        cwd: commandCwd,
        env: commandEnv,
        effectiveConfig,
        invocationFingerprint,
      } = buildLineageDispatch(lineage, lineageDir, frontierScope);

      // Persist invocation provenance before dispatch so the worker can read it. The topic or
      // target is kept word for word, because a rerun is matched on it.
      fs.writeFileSync(
        path.join(lineageDir, 'invocation-metadata.json'),
        JSON.stringify({ binding: runBinding, effectiveConfig, invocationFingerprint }) + '\n',
        'utf8',
      );
      // Written before the containment baseline, so the lineage's own read file is never
      // charged to it, and on every attempt, so a retry reads the same list.
      if (reviewScopeFiles) {
        fs.writeFileSync(path.join(lineageDir, REVIEW_SCOPE_LINEAGE_FILE), `${reviewScopeFiles.join('\n')}\n`, 'utf8');
        // A resumed lineage skips scope discovery and its config creation, so its gate would
        // read the list an earlier run recorded. Only a config that already exists is
        // touched, so a fresh lineage still starts with no config, as the workflow requires.
        if (readStoredLineageSessionId(loopType, lineageDir)) {
          writeLineageValues(loopType, lineageDir, null, reviewScopeFiles);
        }
      }

      // Advertise a per-replica state dir hint to the child via SPECKIT_<KIND>_STATE_DIR.
      // This is DETECTION-ONLY: the native CLIs read their own home env (OPENCODE_HOME /
      // OPENCODE_HOME / CLAUDE_CODE_HOME), not this var, so it does NOT relocate the
      // native lockfile. Real same-kind-replica isolation comes from each lineage's
      // unique artifact dir (lineage.label); remapping the CLI home to isolate the lock
      // is deliberately avoided here because relocating the home breaks credential/auth
      // lookup (the "Not logged in" failure the dispatch-env allowlist guards against).
      const stateEnvKey = SPECKIT_STATE_ENV_BY_KIND[lineage.kind];
      // Resolved once and reused below for write-containment attribution: a claude-code
      // lineage's own config dir (when it resolves inside the repo, e.g. a repo-local
      // `.claude*` directory) is a write location that kind legitimately touches outside
      // lineageDir, so containment must exclude it the same way it excludes sibling dirs.
      const resolvedClaudeConfigDir = lineage.kind === 'cli-claude-code' && lineage.configDir
        ? validateClaudeConfigDir(lineage.configDir)
        : null;
      const extraEnv = {
        SPECKIT_FANOUT_LINEAGE_ID: lineage.label,
        // A fan-out lineage is an orchestrated sub-session running an autonomous
        // workflow: it has no user turn to answer Gate 3, so the spec-gate must be
        // fully inert. ENFORCE=0 alone is NOT enough -- that only stops the deny, while
        // an unbound child could still open the gate and meet the mutation-time notice
        // instead of doing its work. DISABLED makes both classify and enforce no-ops;
        // AI_SESSION_CHILD lets the session wrapper exec in place.
        // buildExecutorDispatchEnv filters these keys (outside the per-kind allowlist),
        // so they are re-injected here to reach the child. Harmless for the codex path.
        SYSTEM_SPEC_GATE_DISABLED: '1',
        AI_SESSION_CHILD: '1',
        // The coverage graph store defaults to the shared runtime database, which sits
        // outside the lineage's write surface, so a leaf that honors the write limit
        // skips every graph step and the lineage stops only at its cap. Each lineage
        // keeps its own store inside its directory instead.
        DEEP_LOOP_COVERAGE_DB_DIR: path.join(promptLineageDir, 'graph-db'),
        ...(stateEnvKey ? { [stateEnvKey]: stateDir } : {}),
        // The adapter names its own lineage-local home; applying it after the allowlist
        // filter keeps an inherited VIBE_HOME from reaching the child.
        ...(commandEnv || {}),
        // The Vibe session-start hook names the packet from this marker, on the same terms.
        // Every Vibe lineage runs the session-start dist check, and its default self-heal
        // compiles into the checkout; parallel lineages would race that compile, so a
        // lineage keeps the warning and leaves the rebuild to the parent session.
        ...(lineage.kind === 'cli-mistral-vibe'
          ? {
            VIBE_SPEC_FOLDER: path.resolve(process.cwd(), specFolder),
            SPECKIT_DIST_AUTO_REBUILD: '0',
          }
          : {}),
        ...(resolvedClaudeConfigDir ? { CLAUDE_CONFIG_DIR: resolvedClaudeConfigDir } : {}),
      };

      // Recursion guard (fail closed): the executor stack can already name the hosting
      // runtime before the first detached fan-out spawn. The lineage marker is added only
      // to a spawned seat, so both signals are required to prove that a seat is trying to
      // fan out its own executor kind again.
      const inheritedLineageId = process.env.SPECKIT_FANOUT_LINEAGE_ID;
      const isInsideFanoutLineage = typeof inheritedLineageId === 'string'
        && inheritedLineageId.trim() !== '';
      if (
        isInsideFanoutLineage
        && detectSameKindFromStack(process.env[CLI_DISPATCH_STACK_ENV], lineage.kind)
      ) {
        throw new Error(
          `recursive ${lineage.kind} dispatch blocked for lineage ${lineage.label}: ${lineage.kind} already on ${CLI_DISPATCH_STACK_ENV}`,
        );
      }

      // Stamp the dispatch stack with this lineage's executor kind so a seat that
      // tries to recursively launch the same kind is detectable by the runtime
      // recursion guard (detectSameKindFromStack reads SPECKIT_CLI_DISPATCH_STACK).
      // buildExecutorDispatchEnv filters the parent env to the per-kind allowlist,
      // so the SPECKIT_* lineage/state-dir keys are applied AFTER the filter to
      // preserve the per-replica lockfile isolation they provide.
      const kindFilteredEnv = buildExecutorDispatchEnv(lineage, process.env);
      // A lineage that names a grant keeps only those credential keys, so a seat whose work needs
      // one token never holds every token its kind admits. The grant removes names from the set the
      // kind filter already chose and leaves the rest, because PATH and the lineage markers are what
      // let the child run; the names come from the description the single dispatch writes into its
      // receipt, so one pattern decides what counts as a credential in both runners.
      const envGrantKey = deriveReceiptKeyForDispatch(lineage.label);
      const admittedCredentials = new Set(
        describeDispatchEnvGrant(lineage.kind, kindFilteredEnv, envGrantKey).keys,
      );
      // A lineage in a quota pool holds that pool's credential and nothing else, so a lineage
      // moved to a second account can never carry the first account's key along.
      const poolGrant = quotaPools.grantFor(lineage);
      const effectiveGrant = poolGrant ? poolGrant.envGrant : lineage.envGrant;
      const grantedEnv = effectiveGrant === null
        ? kindFilteredEnv
        : Object.fromEntries(Object.entries(kindFilteredEnv)
          .filter(([key]) => !admittedCredentials.has(key) || effectiveGrant.includes(key)));
      const dispatchEnv = { ...grantedEnv, ...(poolGrant ? poolGrant.extraEnv : {}), ...extraEnv };
      // Every Vibe lineage reads the shared keychain sign-in. The grant already keeps the
      // provider key out, and deleting it again keeps the run on the keychain sign-in
      // whatever the kind filter admits later.
      if (lineage.kind === 'cli-mistral-vibe') {
        delete dispatchEnv[VIBE_SHELL_KEY];
      }
      // A retry writes into the same output folder, so an export older than this attempt
      // belongs to an earlier one and never names this attempt's refusal.
      const attemptStartedAtMs = Date.now();
      // The row names what the child was handed, read from the env the spawn uses. A fan-out
      // lineage keeps no executor-audit receipt, so the grant id is never written.
      const envGrantKeys = describeDispatchEnvGrant(lineage.kind, dispatchEnv, envGrantKey).keys;

      const timeoutMs = computeLineageTimeoutMs(lineage, lineageTimeoutHoursOverride);
      let lastLineageEventAtMs = Date.now();
      const markLineageEvent = () => {
        lastLineageEventAtMs = Date.now();
      };
      const stopStallWatchdog = startLineageStallWatchdog({
        thresholdMs: stallWatchdogMs,
        label: lineage.label,
        ledgerPath,
        getLastEventAtMs: () => lastLineageEventAtMs,
        getGauges: () => latestGauges,
      });

      // A non-streaming executor (a print-mode CLI that returns output only at the
      // end) emits no incremental stdout, so the stall-watchdog and the pool's stall
      // clock -- both fed by streamed output -- would flag a genuinely-working lineage
      // as idle and, where the abort/orphan guards are armed, requeue it. Count real
      // artifact writes under the lineage dir as liveness: while iteration and state
      // files keep appearing, the lineage is making progress regardless of streaming,
      // and a lineage that writes nothing at all is still caught by its own timeout.
      const stopArtifactProgressPoller = startLineageArtifactProgressPoller({
        lineageDir,
        cadenceMs: computeArtifactPollCadenceMs(progressHeartbeatMs),
        onArtifactProgress: () => {
          markLineageEvent();
          if (typeof context.reportProgress === 'function') context.reportProgress();
        },
      });

      // Every dispatch kind runs write-containment uniformly: an out-of-scope path is
      // preserved on disk and reported (never deleted, and never restored from HEAD by
      // default). That makes monitoring every kind safe even for dispatch models whose
      // CLI may legitimately write outside lineageDir -- the guard can no longer destroy
      // such a write, only flag it.
      const containmentEnabled = true;
      // containmentRepoRoot is resolved once per run above.
      // A snapshot that spends its whole retry budget losing to a neighbour's
      // .git/index.lock returns exactly what a clean tree returns. The loss is reported
      // on the ledger rather than left to read as a clean tree, and the lane's verdict
      // is untouched: an empty snapshot stays the guard's fail-open answer.
      const appendContainmentGitContentionWarnings = () => {
        for (const warning of drainGitContentionWarnings()) {
          appendFanoutStatusLedger(ledgerPath, {
            type: 'event',
            event: 'containment_git_contention',
            severity: 'warning',
            at: new Date().toISOString(),
            label: lineage.label,
            run_id: runId,
            loop_type: loopType,
            spec_folder: specFolder,
            iteration: attempt,
            command: warning.command,
            attempts: warning.attempts,
            gauges: latestGauges,
          });
        }
      };
      // Sibling lineages run concurrently and write their own artifacts after this
      // leaf's baseline is captured. Those writes are indistinguishable from this
      // leaf's, so treating them as its violations reverts a sibling's legitimate
      // in-flight work — a completed lineage can be erased by an unrelated leaf
      // tripping containment. Exclude them from attribution; everything outside
      // both this leaf's dir and its siblings' stays guarded.
      const siblingLineageDirs = allLineages
        .filter((other) => other.label !== lineage.label)
        .map((other) => path.join(lineagesDir, other.label));
      // A dispatch kind's own known legitimate out-of-lineageDir write location (e.g. a
      // repo-local CLI config dir) is excluded from attribution the same way sibling
      // dirs are, so a legitimate write is never mistaken for a violation.
      const kindLegitimateDirs = resolvedClaudeConfigDir ? [resolvedClaudeConfigDir] : [];
      // A concurrent run in a sibling PHASE folder is the same unattributable-writer problem as
      // a sibling lineage, one level up: its artifact dir is not under this run's base dir, so
      // nothing above knows about it. Discovered from the live locks under the shared packet, and
      // re-discovered before the containment check because such a run can start mid-iteration.

      const staticUnattributableDirs = [
        ...siblingLineageDirs,
        ...kindLegitimateDirs,
        // The run's artifact plane is written live by the supervisor and by siblings as they
        // publish, so a checkout-rooted scan cannot tell those writes from a lane's stray one.
        // Exempting the plane also covers the published, staging and claim names a scan would
        // otherwise read as new paths; the exemption is inert for a tree-rooted scan, which
        // never reaches outside its own tree.
        lineagesDir,
      ];

      // Kept for the containment check as well as the baseline: a run that was live when this
      // leaf started but released its lock before the check would otherwise have the files it
      // left behind become unowned, and land back on this leaf.
      const preDispatchForeignRunDirs = containmentEnabled
        ? await discoverForeignLiveRunDirs({ specFolder, baseArtifactDir })
        : [];
      const preDispatchDirtyPaths = containmentEnabled
        ? snapshotOutOfScopeDirtyPaths({
          repoRoot: containmentRepoRoot,
          artifactDir: lineageDir,
          captureContentDir: lineageDir,
          unattributableDirs: [...staticUnattributableDirs, ...preDispatchForeignRunDirs],
          unattributablePaths: orchestratorOwnedPaths,
        })
        : [];
      appendContainmentGitContentionWarnings();

      // Churn sampling reuses the containment snapshot, exclusions included, so a
      // sibling lineage's in-flight writes are not mistaken for a foreign writer's.
      const sampleSharedCheckoutChurn = startSharedCheckoutChurnDetector({
        threshold: containmentChurnThreshold,
        cumulativeThreshold: containmentChurnCumulativeThreshold,
        sampleDirtyPaths: () => {
          const dirtyPaths = snapshotOutOfScopeDirtyPaths({
            repoRoot: containmentRepoRoot,
            artifactDir: lineageDir,
            unattributableDirs: [...staticUnattributableDirs, ...preDispatchForeignRunDirs],
            unattributablePaths: orchestratorOwnedPaths,
          }).map((entry) => entry.path);
          appendContainmentGitContentionWarnings();
          return dirtyPaths;
        },
        onDetected: ({ newlyDirty, cumulativeDirty }) => {
          // Latch preserve for the rest of the run, overriding the flag and the
          // config: a later quiet sample cannot un-prove the foreign writer this
          // sample shows, and restore acts on bytes this run did not write. Set
          // before the append so a ledger write failure cannot leave the
          // destructive mode armed on a checkout another writer shares.
          containmentMode = 'preserve';
          appendFanoutStatusLedger(ledgerPath, {
            event: 'shared_checkout_detected',
            label: lineage.label,
            at: new Date().toISOString(),
            severity: 'warning',
            newly_dirty_paths: newlyDirty,
            churn_threshold: containmentChurnThreshold,
            // Reported whichever arm fired, so a burst that pre-empted the running total
            // still says how far along it was.
            cumulative_dirty_paths: cumulativeDirty,
            churn_cumulative_threshold: containmentChurnCumulativeThreshold,
            gauges: latestGauges,
          });
        },
      });

      // The attempt's stdout reaches its log file only on exit, so the progress row
      // judges the passes of the attempt in flight from the runner's kept stdout, the
      // capped head the log will hold.
      let liveStdout = '';
      // Started here so the sampler exists for every heartbeat it takes; the first
      // sample is the baseline, so no detection can fire before dispatch.
      const stopProgressHeartbeat = startLineageProgressHeartbeat({
        cadenceMs: progressHeartbeatMs,
        label: lineage.label,
        ledgerPath,
        getGauges: () => latestGauges,
        onProgress: () => {
          sampleSharedCheckoutChurn();
          try {
            expireStalePreemptRequests({
              loopType,
              lineagesDir,
              ledgerPath,
              graceMs: fanoutConfig.preemptGraceMs,
            });
          } catch {
            // A bookkeeping beat must not end the run it beats for: a torn ledger or a
            // sentinel it cannot remove is retried on the next beat by every live lineage.
          }
        },
        getProgress: () => readLineageProgressFields(lineageDir, liveStdout),
      });

      let result;
      try {
        // The dispatch options carry the liveness callbacks, abort signal, and
        // streaming hooks the runner needs; they are forwarded verbatim through
        // the effect gateway so liveness tracking stays identical to a direct
        // spawn. The canonical mode name (not the raw loopType) keys the effect
        // ledger so the enablement consumer can read it back.
        const dispatchOpts = {
          cwd: commandCwd ?? process.cwd(),
          timeoutMs,
          env: dispatchEnv,
          maxBuffer: 20 * 1024 * 1024,
          abortSignal: context.signal,
          onOutput: (_chunk, keptStdout) => {
            markLineageEvent();
            if (typeof keptStdout === 'string') liveStdout = keptStdout;
          },
          onSpawn: ({ pid }) => {
            lineageProcessLiveness.set(livenessKey, { alive: true, pid });
            // The in-memory map dies with this runner, so the pid a later run needs
            // to prove this lineage is still alive has to reach the durable ledger.
            // The start time lets a later --stop tell this process from a reuse of its pid.
            const processStart = processStartOf(pid);
            appendFanoutStatusLedger(ledgerPath, {
              event: 'spawned',
              label: lineage.label,
              attempt,
              pid,
              at: new Date().toISOString(),
              status: 'running',
              env_grant: envGrantKeys,
              ...(processStart ? { process_start: processStart } : {}),
              ...(runnerProcessStart ? { runner_pid: process.pid, runner_start: runnerProcessStart } : {}),
            });
          },
          onExit: ({ pid, exitedAtMs }) => {
            lineageProcessLiveness.set(livenessKey, { alive: false, pid, exitedAtMs });
          },
          reapProbe: () => {
            const readiness = lineageReapReadiness({
              loopType,
              lineageDir,
              windowStartIso: slotWindowStartIso,
              nowIso: new Date().toISOString(),
              checkCompletion: checkLineageCompletion,
            });
            return readiness.ready ? readiness.signature : null;
          },
          ...(typeof input === 'string' ? { input } : {}),
        };
        result = await dispatchExecutorEffect({
          lineageDir,
          canonicalMode: loopType === 'review' ? 'deep-review' : 'deep-research',
          sessionId,
          lineageLabel: lineage.label,
          attempt,
          command,
          cmdArgs,
          dispatchOpts,
          dispatch: (cmd, args, opts) => runLineageProcess(cmd, args, opts),
        });
      } finally {
        stopArtifactProgressPoller();
        stopProgressHeartbeat();
        stopStallWatchdog();
      }

      // Write-containment observes the tree once the lane process has ended and BEFORE any
      // verdict gate below decides the outcome. A lane that exits non-zero, is killed, or
      // leaves artifacts missing is exactly the one whose out-of-scope writes must still be
      // snapshotted, quarantined and reported; running the guard after the gates would skip
      // those lanes entirely. The gates keep their own verdict: a finding is recorded on the
      // ledger and never turns a failed lane into a passing one.
      //
      // Uniform across every dispatch kind: diff the working tree for NEW
      // out-of-artifact-dir writes. Under the default preserve mode the path stays on disk
      // and is reported, never deleted, since it may be a concurrent parent/sibling write
      // this leaf cannot be proven to own; restore mode is an explicit opt-in that rolls a
      // path back. The leaf must still be free to write its iteration file/delta/state
      // record inside lineageDir; only OUT-of-lineageDir writes are detected. An artifact
      // dir outside the git worktree is refused before the lane spawns; with no worktree at
      // all, containment is a no-op.
      let containmentFindings = null;
      let containmentRecoveryHint = null;
      let containmentQuarantinePath = null;
      let containmentContested = null;
      if (containmentEnabled) {
        const containment = enforceWriteContainment({
          repoRoot: containmentRepoRoot,
          artifactDir: lineageDir,
          unattributableDirs: [
            ...staticUnattributableDirs,
            ...preDispatchForeignRunDirs,
            ...(await discoverForeignLiveRunDirs({ specFolder, baseArtifactDir })),
          ],
          unattributablePaths: orchestratorOwnedPaths,
          preDispatchDirtyPaths,
          baselineContentRoot: lineageDir,
          mode: containmentMode,
          iteration: attempt,
          label: lineage.label,
        });
        appendContainmentGitContentionWarnings();
        // A path someone else already had dirty before the dispatch and that changed again is
        // reported here and nowhere else: the tree cannot say whose bytes they are, so the lane
        // is not charged with them and nothing is copied under its directory.
        if (containment.contested.length > 0) {
          containmentContested = {
            paths: containment.contested.map((v) => ({ path: v.path, kind: v.kind, status: v.status })),
            note: containment.contestedNote,
          };
          appendFanoutStatusLedger(ledgerPath, {
            type: 'event',
            event: 'containment_contested',
            severity: 'warning',
            at: new Date().toISOString(),
            label: lineage.label,
            run_id: runId,
            loop_type: loopType,
            spec_folder: specFolder,
            iteration: attempt,
            gauges: latestGauges,
            ...containmentContested,
          });
        }
        if (containment.advisories.length > 0) {
          appendFanoutStatusLedger(ledgerPath, {
            type: 'event',
            event: 'containment_advisory',
            severity: 'warning',
            at: new Date().toISOString(),
            label: lineage.label,
            run_id: runId,
            loop_type: loopType,
            spec_folder: specFolder,
            iteration: attempt,
            gauges: latestGauges,
            violations: containment.advisories.map((v) => ({ path: v.path, kind: v.kind, status: v.status })),
            detected: containment.revertResult.reverted.filter((r) => r.action === 'preserved_untracked'),
          });
        }
        if (containment.violations.length > 0) {
          if (containment.event) {
            appendFanoutStatusLedger(ledgerPath, {
              ...containment.event,
              at: new Date().toISOString(),
              label: lineage.label,
              run_id: runId,
              loop_type: loopType,
              spec_folder: specFolder,
              gauges: latestGauges,
            });
          }
          containmentFindings = containment.violations;
          containmentRecoveryHint = containment.recoveryHint;
          containmentQuarantinePath = containment.quarantinePath;
        }
      }

      // After the containment snapshot, so the runner's own write is never charged to the lane.
      writeLineageValues(loopType, lineageDir, rootLineageValues, reviewScopeFiles);

      // Save subprocess stdout for salvage sweep (write failures in weak CLI executors).
      // An earlier attempt's log is kept beside this one, since it may be the only
      // record of why that attempt failed.
      const logsDir = path.join(lineageDir, 'logs');
      fs.mkdirSync(logsDir, { recursive: true });
      const savedStdout = typeof result.stdout === 'string' ? result.stdout : '';
      rotateLineageLog(path.join(logsDir, 'fanout-lineage.out'));
      fs.writeFileSync(path.join(logsDir, 'fanout-lineage.out'), savedStdout, 'utf8');
      const savedStderr = typeof result.stderr === 'string' ? result.stderr : '';
      rotateLineageLog(path.join(logsDir, 'fanout-lineage.err'));
      fs.writeFileSync(path.join(logsDir, 'fanout-lineage.err'), savedStderr, 'utf8');

      // A lineage can exit cleanly on a question the operator still owes an answer to. That
      // failure is terminal until answered, so the exit-0 gates below mark it needs_input
      // instead of letting the salvage branches label it a retryable artifact gap.
      const pendingQuestion = detectPendingQuestion(savedStdout);

      // Recover missing iteration files from captured stdout when possible. Runs
      // BEFORE the failure throw below so iteration recovery is never lost.
      const salvage = runSalvageSweep(lineageDir, loopType, savedStdout);
      const slotAccounting = buildSlotAccounting(hrStart, slotIntervalMs);
      lineageSlotAccounting.set(lineage.label, slotAccounting);

      const exitCode = result.status ?? (result.error ? 1 : 0);
      const outputOverflow = result.error?.code === 'ENOBUFS';
      const timedOut = !outputOverflow && result.signal === 'SIGTERM';
      // Any signal-kill is abnormal, not just the orchestrator's own SIGTERM timeout — a
      // stall-watchdog / lag-ceiling abort or an external SIGKILL leaves result.status null,
      // so exitCode computes to 0 and the lineage would otherwise be masked as success.
      const killedBySignal = result.signal != null;
      const vibeOutcome = lineage.kind === 'cli-mistral-vibe'
        ? resolveVibeLineageOutcome(exitCode, lineageDir)
        : null;
      const vibeCompletionFailure = vibeOutcome !== null && vibeOutcome !== 'success'
        ? validateVibeCompletion(exitCode, lineageDir)
        : null;
      const missingArtifacts = findMissingLineageArtifacts(loopType, lineageDir);
      const stateRead = readLineageStateRecords(loopType, lineageDir);
      const stopPolicyViolation = findMaxIterationsPolicyViolation({
        loopType,
        stateRead,
        lineage,
        stopPolicy,
        lineageDir,
      });
      const gatewayProjectionRefusal = readGatewayProjectionRefusal(lineageDir, slotWindowStartIso);

      // A lineage that stopped at its own pause record after an unconsumed preempt request
      // kept every iteration it had written, so it frees its slot without counting as a
      // failure. This runs before every verdict gate below, because the missing-artifact
      // and terminal-stop checks both read a deliberate pause as an ordinary failed exit.
      const preempted = settlePreemptedLineage({
        loopType,
        label: lineage.label,
        stateRecords: stateRead.records,
        ledgerPath,
        attempt,
        runId,
      });
      if (preempted) return preempted;

      // A lineage whose CLI exits non-zero or is killed by the timeout is a FAILURE,
      // not a success. Throw so the pool settles this item as rejected and counts it
      // in summary.failed/all_failed, which drives the process exit code. Returning a
      // plain object here would let the pool record any completed worker as fulfilled
      // regardless of the underlying CLI exit, masking failed/timed-out lineages.
      //
      // Pi is the exception: it returns a non-zero exit code non-deterministically even
      // on a successful dispatch (identical unauthenticated runs returned 0 then 1), so
      // for cli-pi a non-zero exit is not a failure signal. The artifact validation below
      // is its success gate instead — a genuinely failed pi run produces no artifact and
      // is rejected there. Timeouts and signal kills remain real failures for every kind.
      const exitCodeIsFailure = (exitCode !== 0 && lineage.kind !== 'cli-pi')
        || vibeCompletionFailure !== null;
      if (outputOverflow || timedOut || killedBySignal || exitCodeIsFailure) {
        const reason = outputOverflow
          ? result.error.message
          : timedOut
            ? 'timed out'
            : killedBySignal
              ? `killed by signal ${result.signal}`
              : vibeCompletionFailure
                ? vibeCompletionFailure
                : `exited with code ${exitCode}`;
        // A provider that refuses the run on an exhausted allowance exits like any crash.
        // Name it and keep its own words, so the roll-up shows an outage the operator can
        // act on instead of an anonymous exit.
        // Vibe names its refusal in the export record, so that error joins stderr here.
        const vibeErrorText = lineage.kind === 'cli-mistral-vibe'
          ? vibeExportErrorText(readVibeExportRecord(lineageDir, attemptStartedAtMs))
          : '';
        const refusalStderr = vibeErrorText ? `${savedStderr}\n${vibeErrorText}` : savedStderr;
        const quotaExhaustion = !outputOverflow && !timedOut && !killedBySignal
          ? detectQuotaExhaustion(refusalStderr, savedStdout)
          : null;
        const quotaDetail = quotaExhaustion
          ? (lineage.kind === 'cli-mistral-vibe' && quotaExhaustion.kind === 'quota'
            ? `vibe usage limit reached, ending the lineage without account rotation (${redactProviderText(quotaExhaustion.cause)})`
            : `${quotaRefusalLabel(quotaExhaustion)} (${redactProviderText(quotaExhaustion.cause)})`)
          : '';
        const failure = new Error(
          quotaExhaustion
            ? `lineage ${lineage.label} ${reason}: ${quotaDetail}`
            : `lineage ${lineage.label} ${reason}`,
        );
        failure.label = lineage.label;
        failure.exitCode = exitCode;
        failure.timedOut = timedOut;
        failure.killedBySignal = killedBySignal;
        if (quotaExhaustion) {
          failure.quotaExhausted = true;
          failure.quotaKind = quotaExhaustion.kind;
          failure.quotaResetAt = parseQuotaResetAt(refusalStderr, savedStdout);
          failure.reason = quotaExhaustion.kind;
        }
        if (
          lineage.kind === 'cli-mistral-vibe'
          && vibeOutcome === 'partial'
          && !timedOut
          && !killedBySignal
        ) {
          // The pool keeps only a bounded error shape, so the partial verdict travels in
          // `reason`; the settled result record reads it back into `outcome`. A timeout or
          // signal kill is a failure even when the interrupted run left an export behind.
          failure.reason = VIBE_PARTIAL_REASON;
        }
        failure.salvage = salvage;
        attachGatewayProjectionRefusal(failure, gatewayProjectionRefusal);
        throw failure;
      }

      if (missingArtifacts.length > 0) {
        const hint = claudePermissionHint(lineage, effectivePermission);
        // A lineage whose exit status is not trusted, as pi's is not, reaches this branch
        // even when its provider refused the run. Read stderr for that refusal here too:
        // read as a missing artifact it would be retried into the same refusal. Stdout is
        // left out because on a clean exit it is the model's own text.
        const quotaExhaustion = detectQuotaExhaustion(savedStderr);
        const failure = new Error(
          quotaExhaustion
            ? `lineage ${lineage.label} exited ${exitCode} without its expected artifact (${missingArtifacts.join(', ')}): `
              + `${quotaRefusalLabel(quotaExhaustion)} (${redactProviderText(quotaExhaustion.cause)})`
            : `lineage ${lineage.label} exited ${exitCode} but did not produce expected artifact: ${missingArtifacts.join(', ')}`
              + (hint ? `; ${hint}` : ''),
        );
        failure.label = lineage.label;
        failure.exitCode = exitCode;
        failure.timedOut = false;
        failure.salvage = { salvaged: salvage.salvaged, failed: Math.max(1, salvage.failed) };
        failure.missingArtifacts = missingArtifacts;
        if (quotaExhaustion) {
          failure.quotaExhausted = true;
          failure.quotaKind = quotaExhaustion.kind;
          failure.quotaResetAt = parseQuotaResetAt(savedStderr);
          failure.reason = quotaExhaustion.kind;
        } else if (pendingQuestion) {
          failure.needsInput = true;
          failure.reason = 'needs_input';
          appendFanoutStatusLedger(ledgerPath, {
            event: 'needs_input',
            status: 'needs_input',
            label: lineage.label,
            attempt,
            run_id: runId,
            question: pendingQuestion.question,
            at: new Date().toISOString(),
          });
        }
        attachGatewayProjectionRefusal(failure, gatewayProjectionRefusal);
        throw failure;
      }

      if (stopPolicyViolation) {
        const failure = new Error(
          `lineage ${lineage.label} violated max-iterations stop policy: ${stopPolicyViolation}`,
        );
        failure.label = lineage.label;
        failure.exitCode = exitCode;
        failure.timedOut = false;
        failure.salvage = salvage;
        failure.stopPolicyViolation = stopPolicyViolation;
        attachGatewayProjectionRefusal(failure, gatewayProjectionRefusal);
        throw failure;
      }

      // An exit-0 lineage whose salvage sweep could not recover every iteration
      // markdown is NOT fulfilled, even when the top-level report exists. Returning
      // here would let a lineage with a fanout_salvage_failed marker pass as complete,
      // dropping durable per-iteration evidence from merge/synthesis. Throw so the
      // pool retries it (the classifier maps salvage.failed > 0 to artifact_miss).
      if (salvage && salvage.failed > 0) {
        const failure = new Error(
          `lineage ${lineage.label} exited 0 but ${salvage.failed} iteration markdown file(s) were unrecoverable`,
        );
        failure.label = lineage.label;
        failure.exitCode = exitCode;
        failure.timedOut = false;
        failure.salvage = { salvaged: salvage.salvaged, failed: salvage.failed };
        failure.missingArtifacts = [];
        if (pendingQuestion) {
          failure.needsInput = true;
          failure.reason = 'needs_input';
          appendFanoutStatusLedger(ledgerPath, {
            event: 'needs_input',
            status: 'needs_input',
            label: lineage.label,
            attempt,
            run_id: runId,
            question: pendingQuestion.question,
            at: new Date().toISOString(),
          });
        }
        attachGatewayProjectionRefusal(failure, gatewayProjectionRefusal);
        throw failure;
      }

      const unledgeredStateLog = findUnledgeredStateLog({ loopType, lineageDir, stateRead });
      if (unledgeredStateLog) {
        const failure = new Error(`lineage ${lineage.label} ${unledgeredStateLog}`);
        failure.label = lineage.label;
        failure.exitCode = exitCode;
        failure.timedOut = false;
        failure.salvage = salvage;
        failure.unattributedStateLog = true;
        failure.code = UNATTRIBUTED_STATE_LOG_CODE;
        failure.reason = unledgeredStateLog;
        throw failure;
      }

      // An exit-0 lineage with its report on disk is still not done until its state log
      // proves it reached a legal stop in this attempt, in order, before its slot settled.
      // The window ends when the check runs, not when the tracked process exited, because
      // the pool keeps a slot open while a child the CLI handed off to is still writing.
      // A row the gateway committed is therefore never late, and only a row stamped more than
      // the two-minute tolerance past the check can fail as stamped after completion.
      const completion = stateRead.missing || stateRead.parseError
        ? {
          complete: false,
          detail: stateRead.parseError
            ? `its state log could not be parsed: ${stateRead.parseError}`
            : `it landed no iteration state in ${lineageStateLogName(loopType)}`,
        }
        : checkLineageCompletion(stateRead.records, {
          ...lineageCompletionPolicy(loopType, lineageDir),
          windowStart: slotWindowStartIso,
          windowEnd: new Date().toISOString(),
        });
      if (!completion.complete) {
        const hint = claudePermissionHint(lineage, effectivePermission);
        const failure = new Error(
          `lineage ${lineage.label} exited 0 but is not complete: ${completion.detail}${hint ? `; ${hint}` : ''}`,
        );
        failure.label = lineage.label;
        failure.exitCode = exitCode;
        failure.timedOut = false;
        failure.salvage = salvage;
        failure.reason = completion.failure || 'no_iteration_records';
        throw failure;
      }

      // A lane's own records are admitted only when each is backed by a ledger event this
      // lane's session wrote and that event passes its mode's field rules. A plain throw is
      // fatal, not retried: a second attempt would read the same records.
      const admissionFailure = stateRead.missing || stateRead.parseError
        ? null
        : admitLineageRecords(stateRead.records, {
          loopType,
          sessionId,
          frames: readLineageLedgerEvents(loopType, lineageDir),
          schema: ledgerSchemas[loopType],
        });
      if (admissionFailure) {
        const failure = new Error(
          `lineage ${lineage.label} record_admission_failed: ${admissionFailure.detail}`,
        );
        failure.label = lineage.label;
        failure.exitCode = exitCode;
        failure.timedOut = false;
        failure.salvage = salvage;
        failure.reason = 'record_admission_failed';
        failure.admission = admissionFailure;
        throw failure;
      }

      const output = {
        label: lineage.label,
        exitCode,
        timedOut,
        salvage,
        ...slotAccounting,
        ...(vibeOutcome ? { outcome: vibeOutcome } : {}),
      };
      if (result.reaped) {
        // Every completion check above passed after the reap, so the lineage succeeds; the
        // note says its process had to be ended, which a reader of the ledger should know.
        output.reaped = result.reaped;
        appendFanoutStatusLedger(ledgerPath, {
          type: 'event',
          event: 'lineage_reaped',
          status: 'warning',
          severity: 'warning',
          at: new Date().toISOString(),
          label: lineage.label,
          run_id: runId,
          attempt,
          grace_ms: result.reaped.graceMs,
          note: 'the lineage had stopped legally and closed out but did not exit, so its process was ended',
        });
      }
      if (containmentContested !== null) output.containmentContested = containmentContested;
      if (containmentFindings !== null) {
        // Every artifact and stop-policy gate has passed by the time this output is built,
        // so an out-of-scope write found by the guard describes a COMPLETE lineage: report
        // it as an advisory rather than reject a lineage whose deliverables all exist. A
        // lane that failed its gates threw before the findings could reach here, keeping
        // its own verdict.
        output.status = CONTAINMENT_ADVISORY_STATUS;
        output.containment = { violations: containmentFindings, recoveryHint: containmentRecoveryHint, quarantinePath: containmentQuarantinePath };
      }
      if (stateRead.statePath && !stateRead.missing && !stateRead.parseError) {
        const slotWindowEndIso = new Date().toISOString();
        try {
          const timestampCheck = checkLineageTimestampWindow(stateRead.records, {
            windowStart: slotWindowStartIso,
            windowEnd: slotWindowEndIso,
            toleranceMs: DEFAULT_LINEAGE_TIMESTAMP_TOLERANCE_MS,
          });
          if (timestampCheck.anomalous > 0) {
            const timestampAnomaly = buildTimestampAnomalyPayload({
              lineage,
              statePath: stateRead.statePath,
              check: timestampCheck,
            });
            appendFanoutStatusLedger(ledgerPath, {
              event: 'timestamp_anomaly',
              status: 'warning',
              severity: 'warning',
              label: lineage.label,
              at: new Date().toISOString(),
              ...timestampAnomaly,
            });
            output.timestamp_anomaly = timestampAnomaly;
          }
        } catch {
          // Timestamp telemetry is advisory and cannot affect lineage fulfillment.
        }
      }

      // A fulfilled lane whose deltas hold finding records but whose registry holds none
      // leaves the merge with evidence it cannot aggregate. Every artifact gate above
      // already passed, so the lane keeps its verdict and the gap is named on the ledger.
      const emptyRegistry = findEmptyLineageRegistry(loopType, lineageDir);
      if (emptyRegistry) {
        appendFanoutStatusLedger(ledgerPath, {
          type: 'event',
          event: 'lineage_registry_empty',
          severity: 'warning',
          at: new Date().toISOString(),
          label: lineage.label,
          run_id: runId,
          loop_type: loopType,
          spec_folder: specFolder,
          gauges: latestGauges,
          ...emptyRegistry,
        });
      }

      // The byte copies serve the guard, which has finished with them, and an operator who weighs
      // a reported path or lost an unreported one. A lane that passed with nothing reported and
      // whose copies all still match the tree has neither reader, and its copies would otherwise
      // stay on disk for as long as the run folder does.
      if (hasCleanContainment(readLedgerRecords(ledgerPath), lineage.label)) {
        const keepReason = removeContainmentBaseline(lineageDir, containmentRepoRoot);
        if (keepReason !== null) {
          appendFanoutStatusLedger(ledgerPath, {
            type: 'event',
            event: 'containment_baseline_kept',
            severity: 'warning',
            at: new Date().toISOString(),
            label: lineage.label,
            run_id: runId,
            attempt,
            detail: `the pre-dispatch byte copies stay: ${keepReason}`,
          });
        }
      }

      // An aborted attempt may already have a retry in this folder, which would halt on a
      // config that reads complete.
      const statusError = context.signal?.aborted ? null : markLineageConfigComplete(loopType, lineageDir);
      if (statusError !== null) {
        appendFanoutStatusLedger(ledgerPath, {
          type: 'event',
          event: 'lineage_status_not_written',
          severity: 'warning',
          at: new Date().toISOString(),
          label: lineage.label,
          run_id: runId,
          attempt,
          detail: `the config could not be marked complete, so a rerun starts this lineage again: ${statusError}`,
        });
      }

      return output;
    },
  });

  // A Vibe lineage's verdict is the export record's pair, not the pool's settle status:
  // exit 3 settles like a failure but records `partial`. The pool result is the record the
  // JSON output carries, so the outcome is attached there for Vibe only.
  const vibeLabels = new Set(
    cliLineages.filter((lineage) => lineage.kind === 'cli-mistral-vibe').map((lineage) => lineage.label),
  );
  for (const result of results) {
    if (!result || !vibeLabels.has(result.label)) continue;
    if (result.status === 'fulfilled') {
      result.outcome = result.output?.outcome || 'success';
    } else {
      result.outcome = result.error?.reason === VIBE_PARTIAL_REASON ? 'partial' : 'failure';
    }
  }

  const timestampAnomalies = collectTimestampAnomalies(results);
  const finalSummary = {
    ...summary,
    // The width block lands in both the summary file and the run envelope, so it is held
    // to the precision two runs of the same input can share.
    concurrency: stableConcurrencyReport(summary.concurrency),
    lineages: buildLineageOutcomes(results, { loopType, lineagesDir }),
    ...(timestampAnomalies.length > 0 ? { timestamp_anomalies: timestampAnomalies } : {}),
  };

  // The file replaces the one the full run left, and the merge reads its rows as the verdict on
  // every lineage, so a rerun of one lineage carries the others over from the ledger. A succeeded
  // lineage recorded on another topic or target is left out, because a row would make the merge
  // trust its findings as this run's. A failed one keeps its row: the runner may have refused it
  // before it recorded this run's topic, and a failure row never earns trust. The exit code and
  // the printed result stay with the lineage that ran.
  let fileSummary = finalSummary;
  if (args.onlyLineage !== undefined) {
    const ran = new Map(results.filter(Boolean).map((result) => [result.label, result]));
    const labels = matrixLineages.map((lineage) => lineage.label);
    const earlier = new Map(settledResultsFromLedger(readLedgerRecords(ledgerPath), labels, lineagesDir)
      .filter((result) => result.status !== 'fulfilled'
        || !isRecordedOnOtherBinding(path.join(lineagesDir, result.label), runBinding))
      .map((result) => [result.label, result]));
    const rows = labels.map((label) => ran.get(label) ?? earlier.get(label)).filter(Boolean);
    fileSummary = {
      ...finalSummary,
      ...buildPoolSummary(rows).summary,
      concurrency: finalSummary.concurrency,
      preempted: finalSummary.preempted,
      lineages: buildLineageOutcomes(rows, { loopType, lineagesDir }),
    };
  }

  writeOrchestrationSummary(summaryPath, {
    run_id: runId,
    loop_type: loopType,
    spec_folder: specFolder,
    base_artifact_dir: baseArtifactDir,
    total_cli_lineages: cliLineages.length,
    ...frontierPartitionSummary,
    orphaned_lineages: orphanedLineages,
    ...fileSummary,
  });
  appendFanoutRunRow('finished', runSummaryStopReason(finalSummary));

  const exitCode = finalSummary.all_failed ? 3 : finalSummary.failed > 0 ? 2 : 0;
  jsonOut({ status: exitCode === 0 ? 'ok' : 'partial', run_id: runId, results, summary: finalSummary });
  process.exit(exitCode);
}

if (require.main === module && isTsxLoaded) {
  main().catch((err) => {
    const code = classifyExitCode(err);
    jsonOut({
      status: 'error',
      error: err instanceof Error ? err.message : String(err),
      code: err && err.code ? err.code : 'SCRIPT_ERROR',
    });
    if (code === 1) {
      process.stderr.write(
        JSON.stringify({ error: err instanceof Error ? err.message : String(err), stack: err && err.stack }) + '\n',
      );
    }
    process.exit(code);
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. EXPORTS
// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
  forwardSignalsToChild,
  expansiveLineageBudgets,
  flagLineageBudgets,
  redactProviderText,
  rotateLineageLog,
  writeRedactedLineageLog,
  rerunCommandFor,
  expansiveLineageBudgetNotes,
  runLineageProcess,
  forcedDepthIterationViolation,
  retainIterationRecords,
  admitLineageRecords,
  countIterationFrames,
  readLineageLedgerEvents,
  loadLedgerSchemas,
  findEmptyLineageRegistry,
  baselineKeepReason,
  iterationNumbersOnDisk,
  CODEX_DEFAULT_MODEL,
  CLAUDE_DEFAULT_MODEL,
  PI_ALLOWED_MODELS,
  ExecutorUnavailableError,
  ModelRequiredError,
  buildLineageCommand,
  sandboxWideningRefusal,
  buildInvocationFingerprintPayload,
  isCodexBinaryAvailable,
  isOpencodeBinaryAvailable,
  isPiBinaryAvailable,
  isVibeBinaryAvailable,
  VIBE_ALLOWED_MODELS,
  VIBE_VERSION,
  buildVibeLineageCommand,
  validateVibeCompletion,
  OPENCODE_READ_ONLY_UNCONFINED,
  opencodeReadOnlyGap,
  resolveVibeLineageOutcome,
  withAgentPersona,
  validateClaudeConfigDir,
  buildLoopPrompt,
  normalizeReviewFocus,
  readReviewScopeFile,
  readRootLineageValues,
  writeLineageValues,
  lineageReapReadiness,
  normalizeDepthMode,
  partitionFrontierNodes,
  resolveFrontierPartition,
  writeLineageFrontierStore,
  REVIEW_FOCUS_MAX_LENGTH,
  findMaxIterationsPolicyViolation,
  isMaxIterationsStopReason,
  computeLineageTimeoutMs,
  assertLineageTimeoutHoursOverrideWithinCeiling,
  computeLineageBudgetUpperBound,
  evaluateLineageBudgetCap,
  computeAggregateBudgetUpperBound,
  evaluateAggregateBudgetCap,
  normalizeAggregateBudgetGuards,
  normalizeProgressHeartbeatMs,
  normalizePostExitGraceMs,
  normalizeLineageBudgetGuards,
  normalizeStallWatchdogMs,
  computeSkippedCount,
  decorateSlotAccountingEvent,
  discoverForeignLiveRunDirs,
  readStoredLineageSessionId,
  finishedLineageSkipReason,
  finishedLineageMismatch,
  TERMINAL_STOP_EVENTS_BY_LOOP_TYPE,
  lineageCompletionPolicy,
  startLineageProgressHeartbeat,
  readLineageProgressFields,
  formatFanoutStatusTable,
  startLineageStallWatchdog,
  statusForLedgerEvent,
  updateLineageSnapshot,
  applyFlatPoolAssignmentGuard,
};
