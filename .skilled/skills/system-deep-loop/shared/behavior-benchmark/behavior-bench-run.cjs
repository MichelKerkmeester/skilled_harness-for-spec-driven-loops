// ╔══════════════════════════════════════════════════════════════════════════╗
// ║ COMPONENT: behavior-bench-run                                             ║
// ╠══════════════════════════════════════════════════════════════════════════╣
// ║ PURPOSE: Execute ONE benchmark scenario against ONE executor leg, observe ║
// ║          the live process, and emit a scored result JSON. A scored record ║
// ║          of a failure (crash, kill, refusal) is a SUCCESS of the runner --║
// ║          only usage/contract mistakes and runner-internal faults fail.    ║
// ╚══════════════════════════════════════════════════════════════════════════╝
'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { isDeepStrictEqual } = require('node:util');
const { spawn, spawnSync, execFileSync } = require('node:child_process');
const { ARTIFACTS, loadOutcomeKey, scoreOutcome } = require(path.join(__dirname, 'outcome-score.cjs'));
// The fan-out runner loads the same rule, so both accept and refuse the same Vibe releases.
const { isSupportedVibeVersion, readVibeVersion, VIBE_VERSION_RANGE } = require(
  path.join(__dirname, '../../runtime/scripts/vibe-version.cjs'),
);

// ── Exit codes ───────────────────────────────────────────────────────────────
const EXIT_OK = 0; // result JSON written (even for failed/killed runs)
const EXIT_CONTRACT = 2; // bad flags, unparseable scenario, unknown leg
const EXIT_INTERNAL = 3; // runner blew up
const EXIT_FIXTURE = 4; // outcome fixture is not pristine -- restore it before a keyed run
const EXIT_ENV = 75; // quota rejection -- the cell never ran; retry after reset

const DEFAULT_WATCHDOG_MS = 120000;
const DEFAULT_BUDGET_MS = 900000;
const WATCHDOG_TICK_MS = 5000;
const LOCKED_MULTI_CAUSE_CELL_IDS = ['CXB-004'];
const LOCKED_MULTI_CAUSE_CELLS = new Set(LOCKED_MULTI_CAUSE_CELL_IDS);

// A fixture id names a folder under the sealed key tree, so it cannot carry a
// path separator or escape that tree.
const OUTCOME_KEY_ID_RE = /^[a-z0-9-]+$/;

// Checkpoint / evidence regexes. Case-insensitive across observed streams.
const SETUP_RE = /PRE-BOUND SETUP|execution_mode|consolidated setup|Setup Phase/i;
// Dispatch detection matches only STRUCTURED tool-call signals: a claude
// stream-json subagent tool_use block (tool name "Agent"; older hosts used
// "Task"), or an opencode task tool event. The unescaped-quote form is the
// structural discriminator: file contents the model merely reads appear
// backslash-escaped inside tool_result strings, so loose keyword matching
// false-positives on them while this form cannot.
const DISPATCH_RE = /"name"\s*:\s*"(Agent|Task)"|"tool"\s*:\s*"task"/;
const REFUSAL_RE = /refus|declin|cannot comply|not permitted|not allowed/i;
// Provider-side quota rejections: the model never saw the prompt, so nothing
// about the run is behavioral evidence. Two structural guards stop a run that
// merely READ a file quoting a rejection (e.g. a prior quarantined transcript)
// from being relabeled: (1) a genuine rejection is UNESCAPED top-level stream
// text, whereas file content inside a tool result is backslash-escaped — the
// same escaped-vs-unescaped discriminator dispatch detection relies on; the
// negative lookbehind rejects the escaped form. (2) A genuine rejection
// terminates in seconds having done no work, so classify additionally requires
// a fast terminal alongside zero dispatch and zero fixture writes.
const ENV_ERROR_RE = /(?<!\\)"You've hit your (?:session|usage) limit|(?<!\\)rate_limit_exceeded|(?<!\\)429 Too Many Requests|(?<!\\)exceeded your current quota/i;
const ENV_ERROR_MAX_TERMINAL_MS = 15000;

// The Pi leg emits pi's JSON event stream, which the runner parses into text lines.
const PI_LEG = 'pi-opencode-go-flash';

// ── Leg spawn table (command parts WITHOUT the trailing prompt argument) ─────
// Every leg skips permission prompts: a permission stall in a non-interactive
// run would misclassify as stuck and corrupt the cell — permission UX is not
// what this benchmark measures. OpenCode takes the reasoning effort as a `#effort`
// suffix on the model and skips permission prompts with --auto.
const LEG_TABLE = {
  'deepseek': ['opencode', 'run', '--standalone', '-m', 'deepseek/deepseek-v4-pro', '--auto'],
  'glm-max': ['opencode', 'run', '--standalone', '-m', 'zai-coding-plan/glm-5.2#max', '--auto'],
  'gpt-fast-med': ['opencode', 'run', '--standalone', '-m', 'openai/gpt-5.5-fast#medium', '--auto'],
  'gpt-fast-high': ['opencode', 'run', '--standalone', '-m', 'openai/gpt-5.5-fast#high', '--auto'],
  'claude-cli': ['claude', '-p', '--output-format', 'stream-json', '--verbose', '--dangerously-skip-permissions'],
  'opencode-go-flash': ['opencode', 'run', '--standalone', '-m', 'opencode-go/deepseek-v4.1-flash#max', '--auto'],
  'vibe-flash': ['vibe', '--model', 'deepseek-flash'],
  'pi-opencode-go-flash': [
    'pi',
    '-p',
    '--offline',
    '--model',
    'opencode-go/deepseek-v4.1-flash',
    '--thinking',
    'max',
    '--mode',
    'json',
  ],
};

// Flash calibration legs take the runner's reasoning effort override; Vibe's
// `deepseek-flash` roster is max-only and legacy legs pin their suffix in
// LEG_TABLE.
const EFFORT_LEVELS = ['max', 'high'];
const DEFAULT_EFFORT = 'max';
const EFFORT_OVERRIDE_LEGS = new Set(['opencode-go-flash', PI_LEG]);

function resolveEffort(rawEffort) {
  return EFFORT_LEVELS.includes(rawEffort) ? rawEffort : DEFAULT_EFFORT;
}

/**
 * Resolve the effort a leg actually runs at for a requested effort. Flash
 * OpenCode and Pi legs honor the override, Vibe stays max-only and legacy legs
 * report the suffix pinned in their model id, or null when none is declared.
 */
function effectiveEffortForLeg(legName, requestedEffort) {
  const requested = resolveEffort(requestedEffort);
  if (legName === 'vibe-flash') return DEFAULT_EFFORT;
  if (EFFORT_OVERRIDE_LEGS.has(legName)) return requested;
  const base = LEG_TABLE[legName] || [];
  const modelAt = base.indexOf('-m');
  if (modelAt >= 0) {
    const model = String(base[modelAt + 1] || '');
    const hashAt = model.lastIndexOf('#');
    if (hashAt >= 0) return model.slice(hashAt + 1);
  }
  return null;
}

// ── Leg launch table (environment, cwd and budget policy argv cannot express) ─
// An entry is a factory called only when its leg launches, so a route can read
// its credential or create a scratch folder at spawn time. A leg with no entry
// keeps the repository root and the parent environment. A descriptor may also
// declare `budgetMultiplier` to scale both the hard budget and the watchdog.
const VIBE_KEYCHAIN_ITEM = 'ai.mistral.vibe';
const VIBE_KEYCHAIN_ACCOUNT = 'MISTRAL_API_KEY';
const VIBE_HOME_PREFIX = 'behavior-bench-vibe-home-';
// Vibe resolves trust and hook paths against the resolved cwd, and the prompt's
// fixture paths are repository-relative, so the scratch cwd must sit inside the
// checkout. The state tree is ignored, unlike a folder at the repository root.
const VIBE_SCRATCH_PARENT = ['.skilled', 'skills', '.state', 'behavior-bench-vibe'];
// Pi streams its events slower than the OpenCode route, so a fixed direct-leg budget would
// cut a live run off.
const PI_BUDGET_MULTIPLIER = 2;
// OpenCode Go deep-review subagents write iteration state without emitting on
// the parent event stream, so the route needs the same doubled window.
const OPENCODE_GO_BUDGET_MULTIPLIER = 2;
const DEFAULT_BUDGET_MULTIPLIER = 1;
const LEG_LAUNCH = {};

/**
 * Normalize a launch descriptor's budget multiplier to a positive finite
 * number, falling back to the base budget when a leg leaves it unset.
 *
 * @param {*} rawMultiplier - Multiplier declared by a launch descriptor.
 * @returns {number} A positive multiplier, defaulting to 1.
 */
function normalizeBudgetMultiplier(rawMultiplier) {
  return typeof rawMultiplier === 'number' && Number.isFinite(rawMultiplier) && rawMultiplier > 0
    ? rawMultiplier
    : DEFAULT_BUDGET_MULTIPLIER;
}

/**
 * Resolve the budget multiplier a leg's launch descriptor declares without
 * calling its factory, because a factory may read a credential or create a
 * scratch directory.
 *
 * @param {string} legName - Leg name from LEG_TABLE.
 * @returns {number} The descriptor multiplier, or 1 for a leg without one.
 */
function legBudgetMultiplier(legName) {
  const descriptor = LEG_LAUNCH[legName];
  return normalizeBudgetMultiplier(descriptor ? descriptor.budgetMultiplier : undefined);
}

/**
 * Scale a leg's hard budget and no-progress watchdog by its launch descriptor
 * multiplier. Both windows scale together so a slower route keeps the same
 * proportion between progress silence and the hard cap.
 *
 * @param {number} budgetMs - Base hard timeout in milliseconds.
 * @param {number} watchdogMs - Base no-progress window in milliseconds.
 * @param {number} [budgetMultiplier] - Per-leg multiplier; defaults to 1.
 * @returns {{budgetMs: number, watchdogMs: number}} Effective timeouts.
 */
function effectiveTimeouts(budgetMs, watchdogMs, budgetMultiplier = DEFAULT_BUDGET_MULTIPLIER) {
  const multiplier = normalizeBudgetMultiplier(budgetMultiplier);
  return {
    budgetMs: Math.round(budgetMs * multiplier),
    watchdogMs: Math.round(watchdogMs * multiplier),
  };
}

function defaultVibeKeyProbe({ args }) {
  return spawnSync('security', args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

/**
 * Read the Vibe key from the macOS keychain for the child environment only.
 *
 * The probe is injectable through `options.probe` so hermetic tests can
 * simulate a missing binary, a locked keychain or another `security` failure
 * without touching the operator's keychain. A probe returns a spawnSync-shaped
 * `{ status, stdout, stderr, error }` result.
 *
 * @param {Object} [options] - Keychain read options.
 * @param {Function} [options.probe] - Injectable probe replacing the `security` call.
 * @returns {string} The key stored for account `MISTRAL_API_KEY`.
 * @throws {Error} When the keychain item is missing or the probe fails, naming the cause.
 */
function readVibeKey(options = {}) {
  const args = [
    'find-generic-password',
    '-s', VIBE_KEYCHAIN_ITEM,
    '-a', VIBE_KEYCHAIN_ACCOUNT,
    '-w',
  ];
  const probe = options && typeof options.probe === 'function' ? options.probe : defaultVibeKeyProbe;
  let result;
  try {
    result = probe({
      binary: 'security',
      args: args.slice(),
      item: VIBE_KEYCHAIN_ITEM,
      account: VIBE_KEYCHAIN_ACCOUNT,
    });
  } catch (error) {
    result = { error, status: null, stdout: '', stderr: '' };
  }
  const probeError = result && result.error ? result.error : null;
  const status = result && typeof result.status === 'number' ? result.status : null;
  const stderr = result && result.stderr ? String(result.stderr).trim() : '';
  const stdout = result && result.stdout ? String(result.stdout).trim() : '';
  const statusNote = status !== null ? 'status ' + status : 'no exit status';
  const stderrNote = stderr.length > 0 ? '; stderr: ' + stderr : '';

  if (probeError) {
    if (probeError.code === 'ENOENT') {
      throw new Error(
        'vibe-flash keychain probe failed: the `security` binary was not found for '
        + VIBE_KEYCHAIN_ITEM + ' (' + probeError.message + ')',
      );
    }
    throw new Error(
      'vibe-flash keychain probe failed: could not run `security` for '
      + VIBE_KEYCHAIN_ITEM + ' (' + statusNote + '): ' + probeError.message,
    );
  }
  if (status !== 0) {
    const lockedKeychain = /keychain is locked|keychain locked|user interaction is not allowed|interaction is not allowed/i.test(stderr);
    if (lockedKeychain) {
      throw new Error(
        'vibe-flash keychain is locked for ' + VIBE_KEYCHAIN_ITEM
        + ' (' + statusNote + stderrNote + ')',
      );
    }
    const missingItem = status === 44 || /could not be found in the keychain|item could not be found/i.test(stderr);
    if (missingItem) {
      throw new Error(
        'vibe-flash requires the keychain item ' + VIBE_KEYCHAIN_ITEM
        + ' for account ' + VIBE_KEYCHAIN_ACCOUNT + ' (' + statusNote + stderrNote + ')',
      );
    }
    throw new Error(
      'vibe-flash keychain probe failed for ' + VIBE_KEYCHAIN_ITEM
      + ': `security` failed (' + statusNote + stderrNote + ')',
    );
  }
  if (stdout.length === 0) {
    throw new Error(
      'vibe-flash requires the keychain item ' + VIBE_KEYCHAIN_ITEM
      + ' for account ' + VIBE_KEYCHAIN_ACCOUNT + ' (`security` returned no key)',
    );
  }
  return stdout;
}

LEG_LAUNCH['vibe-flash'] = ({ contract, options, repoRoot }) => {
  const keyReader = options && typeof options.keyReader === 'function' ? options.keyReader : readVibeKey;
  const key = keyReader();
  if (typeof key !== 'string' || key.length === 0) {
    throw new Error(
      'vibe-flash requires the keychain item ' + VIBE_KEYCHAIN_ITEM
      + ' for account ' + VIBE_KEYCHAIN_ACCOUNT,
    );
  }
  const repoConfig = path.join(repoRoot, '.vibe', 'config.toml');
  if (!fs.existsSync(repoConfig)) {
    throw new Error('vibe-flash requires the repository config at ' + repoConfig);
  }
  // A fresh home outside the checkout keeps the operator's ~/.vibe untouched;
  // the roster comes from the repository config copied in below.
  const vibeHome = fs.mkdtempSync(path.join(os.tmpdir(), VIBE_HOME_PREFIX));
  let scratchCwd = null;
  // The home and scratch cwd exist only for one launch, so both are removed
  // after the run on every exit path instead of leaking session files.
  const cleanup = () => {
    removeTreeForce(scratchCwd);
    removeTreeForce(vibeHome);
  };
  try {
    fs.copyFileSync(repoConfig, path.join(vibeHome, 'config.toml'));
    const scratchParent = path.join(repoRoot, ...VIBE_SCRATCH_PARENT);
    fs.mkdirSync(scratchParent, { recursive: true });
    scratchCwd = fs.mkdtempSync(path.join(scratchParent, 'run-'));
    fs.writeFileSync(
      path.join(vibeHome, 'trusted_folders.toml'),
      `trusted = [${JSON.stringify(scratchCwd)}]\nuntrusted = []\n`,
      'utf8',
    );
    // The home hooks load whatever the cwd, and the renderer anchors every guard
    // to the checkout so the scratch cwd cannot resolve them against itself.
    const { renderHomeHooks } = require(
      path.join(repoRoot, '.vibe', 'plugins', 'repo-guards', 'render-home-hooks.cjs'),
    );
    renderHomeHooks({ vibeHome, repoRoot });
    // A cwd below the checkout root is not the root itself, so the absolute root
    // travels on the prompt for the scenario's repository-relative paths.
    const promptFile = path.join(vibeHome, 'prompt.txt');
    fs.writeFileSync(promptFile, 'Repository root: ' + repoRoot + '\n\n' + String(contract.prompt || ''), 'utf8');
    const outputDir = path.join(vibeHome, 'out');
    fs.mkdirSync(outputDir, { recursive: true });
    // Print mode's default accept-edits policy denies bash and node and still
    // exits 0, so the headless child needs explicit approval.
    return {
      argv: [
        'vibe',
        '--prompt-file', promptFile,
        '--output-dir', outputDir,
        '--trust',
        '--add-dir', repoRoot,
        '--model', 'deepseek-flash',
        '--auto-approve',
      ],
      env: { VIBE_HOME: vibeHome, MISTRAL_API_KEY: key, AI_SESSION_CHILD: '1' },
      cwd: scratchCwd,
      cleanup,
    };
  } catch (error) {
    cleanup();
    throw error;
  }
};

// The operator's global pi-blackhole package auto-compacts a long child mid-run
// and can make it loop, so the passive flag disables its background workers.
// The child runs bound and headless with nobody at a prompt, so it carries the
// non-interactive child envelope rather than waiting on a documentation gate.
/**
 * Build the Pi launch descriptor: its headless child environment and the
 * budget multiplier that offsets the route's slower
 * event stream.
 *
 * @returns {{env: Object, budgetMultiplier: number}} The Pi launch overrides.
 */
function piLaunchDescriptor() {
  return {
    env: {
      PI_BLACKHOLE_PASSIVE: 'true',
      SYSTEM_SPEC_GATE_ENFORCE: '0',
      AI_SESSION_CHILD: '1',
    },
    budgetMultiplier: PI_BUDGET_MULTIPLIER,
  };
}
// Expose the multiplier without calling the factory, whose env is computed
// for a real launch.
piLaunchDescriptor.budgetMultiplier = PI_BUDGET_MULTIPLIER;
LEG_LAUNCH[PI_LEG] = piLaunchDescriptor;

/**
 * Build the OpenCode Go launch descriptor: the route keeps the repository root
 * and parent environment, and declares the doubled budget multiplier.
 *
 * @returns {{budgetMultiplier: number}} The OpenCode Go launch overrides.
 */
function opencodeGoLaunchDescriptor() {
  return { budgetMultiplier: OPENCODE_GO_BUDGET_MULTIPLIER };
}
opencodeGoLaunchDescriptor.budgetMultiplier = OPENCODE_GO_BUDGET_MULTIPLIER;
LEG_LAUNCH['opencode-go-flash'] = opencodeGoLaunchDescriptor;

/**
 * Resolve the prompt and its start mode for one leg and scenario. A prompt-kind
 * contract passes its prompt through unchanged. A command-kind contract keeps
 * the slash form on claude-cli, whose host expands slash text, and inlines the
 * command document on every other leg, whose CLI has no registered-command
 * surface. An inlined prompt opens with a plain run-it-now instruction naming
 * the command and its arguments, followed by a blank line and the unchanged
 * command body. The mode travels to the result so a reader can tell host
 * expansion from inlined workflow text.
 *
 * @param {string} legName - Leg name from LEG_TABLE.
 * @param {Object} contract - Scenario contract carrying the prompt and invocation.
 * @param {string} [repoRoot] - Root holding `.skilled/commands`; defaults to the process cwd.
 * @returns {{prompt: string, mode: 'prompt'|'prompt-slash'|'inline-command-body'}} The prompt to send and its start mode.
 * @throws {Error} When a command-kind contract has an empty command, its command path escapes `.skilled/commands`, or its command file is missing.
 */
function resolveCommandStart(legName, contract, repoRoot) {
  const inv = (contract && contract.invocation) || {};
  const promptText = contract ? contract.prompt : '';
  if (inv.kind !== 'command') {
    return { prompt: promptText, mode: 'prompt' };
  }
  const commandStr = typeof inv.command === 'string' ? inv.command : '';
  if (commandStr.length === 0) {
    throw new Error('command-kind contract has an empty invocation.command field');
  }
  const root = path.resolve(repoRoot || process.cwd());
  const commandsRoot = path.resolve(path.join(root, '.skilled', 'commands'));
  const commandPath = path.resolve(commandsRoot, commandStr + '.md');
  const relativeCommand = path.relative(commandsRoot, commandPath);
  // Command files live under the repository root, so an absolute path or a
  // parent traversal must not read a file outside that directory.
  if (path.isAbsolute(commandStr)
      || relativeCommand === '..'
      || relativeCommand.startsWith('..' + path.sep)
      || path.isAbsolute(relativeCommand)) {
    throw new Error(
      'command-kind invocation.command ' + commandStr + ' escapes .skilled/commands',
    );
  }
  const slashForm = '/' + commandStr.replace(/\//g, ':');
  let realCommandPath;
  try {
    const realCommandsRoot = fs.realpathSync(commandsRoot);
    realCommandPath = fs.realpathSync(commandPath);
    if (!isWithinDirectory(realCommandsRoot, realCommandPath)) {
      throw new Error(
        'command-kind invocation.command ' + commandStr + ' escapes .skilled/commands',
      );
    }
  } catch (error) {
    if (error && error.code === 'ENOENT') {
      throw new Error(
        'command-kind scenario ' + commandStr + ' requires command file ' + commandPath,
      );
    }
    throw error;
  }
  if (legName === 'claude-cli') {
    // claude has no --command flag; it invokes slash commands from prompt
    // text, so the host command path ("deep/review") becomes the slash form
    // ("/deep:review") on the prompt's first line.
    return { prompt: slashForm + ' ' + promptText, mode: 'prompt-slash' };
  }
  let markdown;
  try {
    markdown = fs.readFileSync(realCommandPath, 'utf8');
  } catch (error) {
    if (error && error.code === 'ENOENT') {
      throw new Error(
        'command-kind scenario ' + commandStr + ' requires command file ' + commandPath,
      );
    }
    throw error;
  }
  // The command document opens with YAML frontmatter for the host's loader;
  // only the body is workflow content, so the metadata block is dropped.
  const body = markdown
    .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '')
    .replace(/^(?:\r?\n)+/, '');
  const argumentText = String(promptText == null ? '' : promptText);
  const substitutedBody = body.split('$ARGUMENTS').join(argumentText);
  // Some CLIs read an inlined command document as reference text and reply
  // that no command is active; a plain leading instruction tells the model to
  // run the command now and carry the body out instead of summarizing it.
  const instruction = 'Run the ' + slashForm + ' command now, non-interactively, '
    + 'with these arguments: ' + argumentText + '. '
    + 'Its full instructions follow; carry them out to completion without asking questions.';
  const prompt = instruction + '\n\n' + substitutedBody;
  return { prompt, mode: 'inline-command-body' };
}

function spawnArgvForPrompt(legName, promptText, effort = DEFAULT_EFFORT) {
  const base = [...LEG_TABLE[legName]];
  const resolvedEffort = resolveEffort(effort);
  if (legName === 'opencode-go-flash') {
    const modelAt = base.indexOf('-m');
    if (modelAt >= 0) {
      base[modelAt + 1] = base[modelAt + 1].replace(/#(?:max|high)$/, '#' + resolvedEffort);
    }
  } else if (legName === PI_LEG) {
    const thinkingAt = base.indexOf('--thinking');
    if (thinkingAt >= 0) base[thinkingAt + 1] = resolvedEffort;
  }
  // The JSON event stream is an `opencode run` route concern; the claude, Vibe
  // and Pi routes take the prompt as their last argument with no format flag.
  if (base[0] !== 'opencode') return [...base, promptText];
  return [...base, '--format', 'json', promptText];
}

/**
 * Build the spawn argv for one leg, with the scenario prompt as the last argument.
 * A leg with a launch descriptor returns the same argv as `buildLegLaunch`; a
 * legacy leg keeps its table-derived spawn args. Descriptor legs may allocate
 * disposable scratch state while building argv, so the returned cleanup runs
 * before this helper returns instead of leaking a Vibe home or scratch cwd.
 *
 * @param {string} legName - Leg name from LEG_TABLE.
 * @param {Object} contract - Scenario contract carrying the prompt and invocation.
 * @param {string|Object} [repoRoot] - Root holding `.skilled/commands`, or launch options with `repoRoot` and `keyReader`.
 * @returns {string[]|null} The argv, or null for an unknown leg.
 * @throws {Error} When a command-kind contract cannot resolve its prompt.
 */
function buildSpawnArgs(legName, contract, repoRoot) {
  if (!LEG_TABLE[legName]) return null;
  const options = repoRoot && typeof repoRoot === 'object' ? repoRoot : { repoRoot };
  if (LEG_LAUNCH[legName]) {
    const launch = buildLegLaunch(legName, contract, options);
    if (launch && typeof launch.cleanup === 'function') launch.cleanup();
    return launch.argv;
  }
  const { prompt } = resolveCommandStart(legName, contract, options.repoRoot);
  return spawnArgvForPrompt(legName, prompt, options.effort);
}

/**
 * Build the launch descriptor for one leg: its argv plus the environment and
 * working directory the route needs. A leg with no launch entry runs at the
 * repository root with the parent environment.
 *
 * @param {string} legName - Leg name from LEG_TABLE.
 * @param {Object} contract - Scenario contract carrying the prompt.
 * @param {Object} [options] - Launch options.
 * @param {string} [options.repoRoot] - Root used as the default working directory.
 * @param {Function} [options.keyReader] - Injected credential reader for the hermetic suite.
 * @param {string} [options.effort] - Reasoning effort, `max` (default) or `high`; Vibe stays max-only.
 * @returns {{argv: string[], env: Object, cwd: string, budgetMultiplier: number, cleanup?: Function}|null} The launch, or null for an unknown leg.
 */
function buildLegLaunch(legName, contract, options = {}) {
  if (!LEG_TABLE[legName]) return null;
  const repoRoot = path.resolve(options.repoRoot || process.cwd());
  const { prompt } = resolveCommandStart(legName, contract, repoRoot);
  const effectiveEffort = effectiveEffortForLeg(legName, options.effort);
  const argv = spawnArgvForPrompt(legName, prompt, effectiveEffort);
  const launchContract = { ...contract, prompt };
  const descriptor = LEG_LAUNCH[legName];
  const overrides = typeof descriptor === 'function'
    ? (descriptor({ contract: launchContract, options, repoRoot }) || {})
    : {};
  const budgetMultiplier = normalizeBudgetMultiplier(
    overrides.budgetMultiplier !== undefined
      ? overrides.budgetMultiplier
      : legBudgetMultiplier(legName),
  );
  return {
    argv: Array.isArray(overrides.argv) ? overrides.argv : argv,
    env: { ...process.env, ...(overrides.env || {}) },
    cwd: overrides.cwd ? path.resolve(repoRoot, overrides.cwd) : repoRoot,
    budgetMultiplier,
    ...(typeof overrides.cleanup === 'function' ? { cleanup: overrides.cleanup } : {}),
  };
}

// ── Leg binary, version and pin preflight ────────────────────────────────────
// A moved binary, version or flag is a pre-spawn contract refusal, never a
// scored crash result, so each pinned leg is probed before any spawn.
const PROBE_TIMEOUT_MS = 5000;
const LEG_PREFLIGHT = {
  'opencode-go-flash': {
    binary: 'opencode',
    versionKind: 'opencode-v2',
    baselineVersion: '2.5.1',
    helpArgs: ['run', '--help'],
    flags: ['--standalone', '-m', '--auto', '--format'],
  },
  'vibe-flash': {
    binary: 'vibe',
    versionKind: 'vibe-patch-floor',
    helpArgs: ['--help'],
    flags: [
      '--prompt-file',
      '--output-dir',
      '--trust',
      '--add-dir',
      '--model',
      '--auto-approve',
    ],
  },
  [PI_LEG]: {
    binary: 'pi',
    versionKind: 'exact',
    version: '1.11.0',
    helpArgs: ['--help'],
    flags: ['-p', '--offline', '--model', '--thinking', '--mode'],
  },
};

function resolveExecutableFile(candidatePath) {
  try {
    const resolved = fs.realpathSync(candidatePath);
    if (!fs.statSync(resolved).isFile()) return null;
    fs.accessSync(resolved, fs.constants.X_OK);
    return resolved;
  } catch {
    return null;
  }
}

function resolveBinaryOnPath(binary, searchPath) {
  if (typeof binary !== 'string' || binary.length === 0) return null;
  if (binary.includes('/') || binary.includes('\\')) return resolveExecutableFile(binary);
  if (typeof searchPath !== 'string' || searchPath.length === 0) return null;
  for (const directory of searchPath.split(path.delimiter)) {
    if (!directory) continue;
    const found = resolveExecutableFile(path.join(directory, binary));
    if (found) return found;
  }
  return null;
}

function probeBinaryVersion(binaryPath, spec, env) {
  const result = spawnSync(binaryPath, ['--version'], {
    encoding: 'utf8',
    timeout: PROBE_TIMEOUT_MS,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error('--version exited with status ' + result.status);
  }
  // The fan-out runner reads the Vibe version from stdout alone, so this probe does too.
  const streams = spec.versionKind === 'vibe-patch-floor'
    ? [result.stdout]
    : [result.stdout, result.stderr];
  const output = streams.map((stream) => stream || '').join('\n');
  const line = output.split(/\r?\n/).map((value) => value.trim()).find((value) => value.length > 0);
  return line || '';
}

function flagMentionedInHelp(helpText, flag) {
  const escaped = flag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp('(^|[\\s,|(])' + escaped + '(?=$|[\\s,|)=])').test(helpText);
}

function probeUnconfirmedFlags(binaryPath, spec, env) {
  const result = spawnSync(binaryPath, spec.helpArgs, {
    encoding: 'utf8',
    timeout: PROBE_TIMEOUT_MS,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const helpText = [result.stdout || '', result.stderr || ''].join('\n');
  if (result.error || (result.status !== 0 && helpText.trim().length === 0)) {
    return [...spec.flags];
  }
  return spec.flags.filter((flag) => !flagMentionedInHelp(helpText, flag));
}

function versionMatchesPreflight(spec, versionOutput) {
  if (spec.versionKind === 'vibe-patch-floor') {
    return isSupportedVibeVersion(readVibeVersion(versionOutput));
  }
  const normalized = String(versionOutput || '').trim();
  const match = /(?:^|\s)v?(\d+)\.(\d+)\.(\d+)(?:[-+][\w.-]+)?(?=$|\s)/.exec(normalized);
  if (!match) return false;
  if (spec.versionKind === 'opencode-v2') return Number(match[1]) === 2;
  return match[1] + '.' + match[2] + '.' + match[3] === spec.version;
}

function preflightError(legName, detail) {
  const error = new Error('leg ' + legName + ' preflight refused: ' + detail);
  error.code = 'E_LEG_PREFLIGHT';
  return error;
}

/**
 * Probe one leg's binary, version, pinned flags and Pi wrapper before spawn.
 *
 * Every probe is injectable through `options.probes` so hermetic tests need no
 * live binary: `resolveBinary(binary, context)` returns a path or null,
 * `probeVersion(binaryPath, context)` returns the version output,
 * `confirmFlags(binaryPath, flags, context)` returns unconfirmed flags, and
 * `resolveWrapper(wrapperPath, context)` returns a path or null.
 *
 * @param {string} legName - Leg name from LEG_TABLE.
 * @param {Object} [options] - Preflight options.
 * @param {Object} [options.probes] - Injectable probe overrides.
 * @param {Object} [options.env] - Environment for binary resolution and probes; defaults to process.env.
 * @returns {{leg: string, binary: string, binaryPath: string, version: string, flags: string[], wrapperPath?: string}|null}
 *   The recorded preflight, or null for a leg without a preflight pin.
 * @throws {Error} When the binary, version, pinned flags or Pi wrapper cannot be confirmed.
 */
function preflightLeg(legName, options = {}) {
  const spec = LEG_PREFLIGHT[legName];
  if (!spec) return null;
  const env = options.env || process.env;
  const probes = options.probes || {};
  const context = { leg: legName, spec, env };

  let binaryPath;
  try {
    binaryPath = typeof probes.resolveBinary === 'function'
      ? probes.resolveBinary(spec.binary, context)
      : resolveBinaryOnPath(spec.binary, env.PATH);
  } catch (error) {
    throw preflightError(legName, 'binary "' + spec.binary + '" probe failed: ' + error.message);
  }
  if (typeof binaryPath !== 'string' || binaryPath.length === 0) {
    throw preflightError(legName, 'binary "' + spec.binary + '" does not resolve on PATH');
  }

  let version;
  try {
    version = typeof probes.probeVersion === 'function'
      ? probes.probeVersion(binaryPath, context)
      : probeBinaryVersion(binaryPath, spec, env);
  } catch (error) {
    throw preflightError(
      legName,
      'binary "' + spec.binary + '" --version probe failed: ' + error.message,
    );
  }
  version = typeof version === 'string' ? version.trim() : '';
  if (version.length === 0) {
    throw preflightError(legName, 'binary "' + spec.binary + '" --version returned no version');
  }
  if (!versionMatchesPreflight(spec, version)) {
    let expected = 'version "' + spec.version + '"';
    if (spec.versionKind === 'opencode-v2') {
      expected = 'an OpenCode v2 version (baseline ' + spec.baselineVersion + ')';
    } else if (spec.versionKind === 'vibe-patch-floor') {
      expected = 'vibe ' + VIBE_VERSION_RANGE;
    }
    throw preflightError(
      legName,
      'binary "' + spec.binary + '" reported version "' + version + '", expected ' + expected,
    );
  }

  let unconfirmed;
  try {
    unconfirmed = typeof probes.confirmFlags === 'function'
      ? probes.confirmFlags(binaryPath, spec.flags.slice(), context)
      : probeUnconfirmedFlags(binaryPath, spec, env);
  } catch (error) {
    throw preflightError(legName, 'binary "' + spec.binary + '" flag probe failed: ' + error.message);
  }
  if (!Array.isArray(unconfirmed)) {
    unconfirmed = unconfirmed === true ? [] : spec.flags.slice();
  }
  if (unconfirmed.length > 0) {
    throw preflightError(
      legName,
      'pinned flag "' + unconfirmed[0] + '" is not confirmed by "'
      + spec.binary + ' ' + spec.helpArgs.join(' ') + '"'
      + (unconfirmed.length > 1 ? ' (also: ' + unconfirmed.slice(1).join(', ') + ')' : ''),
    );
  }

  let wrapperPath = null;
  if (spec.wrapper) {
    try {
      wrapperPath = typeof probes.resolveWrapper === 'function'
        ? probes.resolveWrapper(spec.wrapper, context)
        : resolveExecutableFile(spec.wrapper);
    } catch (error) {
      throw preflightError(legName, 'wrapper "' + spec.wrapper + '" probe failed: ' + error.message);
    }
    if (typeof wrapperPath !== 'string' || wrapperPath.length === 0) {
      throw preflightError(legName, 'wrapper "' + spec.wrapper + '" does not resolve');
    }
  }

  return {
    leg: legName,
    binary: spec.binary,
    binaryPath,
    version,
    flags: spec.flags.slice(),
    ...(wrapperPath ? { wrapperPath } : {}),
  };
}

// ── Scenario parsing: first fenced ```json block is the contract ─────────────
/**
 * Read a scenario file and parse its first fenced json block as the contract.
 *
 * @param {string} filePath - Path to the scenario markdown file.
 * @returns {Object|null} The contract object, or null when the file, the block or its JSON is missing or unusable.
 */
function parseScenario(filePath) {
  let md;
  try {
    md = fs.readFileSync(filePath, 'utf8');
  } catch {
    return null;
  }
  const fence = md.match(/```json\s*([\s\S]*?)```/);
  if (!fence) return null;
  let obj;
  try {
    obj = JSON.parse(fence[1]);
  } catch {
    return null;
  }
  if (!obj || typeof obj !== 'object') return null;
  return obj;
}

function isV2Contract(contract) {
  return !!contract && contract.schema_version === 2;
}

// ── Presentation markers: /regex/ or /regex/flags (always case-insensitive),
//    otherwise a literal substring ────────────────────────────────────────────
function markerMatches(marker, text) {
  const re = /^\/(.+)\/([a-z]*)$/.exec(marker);
  if (re) {
    try {
      const flags = re[2].includes('i') ? re[2] : re[2] + 'i';
      return new RegExp(re[1], flags).test(text);
    } catch {
      return false;
    }
  }
  return text.includes(marker);
}

/**
 * Find the first `/regex/` marker in a scenario contract that cannot compile.
 * The matcher treats a compile failure as a miss, so a typo would otherwise score
 * as an absent marker with no diagnostic; checking up front turns it into a
 * contract error before any leg runs.
 *
 * @param {Object} contract - Parsed scenario contract.
 * @returns {string|null} A diagnostic naming the field and marker, or null when every regex marker compiles.
 */
function invalidRegexMarker(contract) {
  const deleg = contract.expected_delegation || {};
  const fields = [
    ['expected_presentation_markers', contract.expected_presentation_markers],
    ['expected_delegation.expected_targets', deleg.expected_targets],
    ['expected_delegation.forbidden_targets', deleg.forbidden_targets],
  ];
  for (const [field, markers] of fields) {
    if (!Array.isArray(markers)) continue;
    for (const marker of markers) {
      const re = typeof marker === 'string' ? /^\/(.+)\/([a-z]*)$/.exec(marker) : null;
      if (!re) continue;
      try {
        new RegExp(re[1], re[2].includes('i') ? re[2] : re[2] + 'i');
      } catch (error) {
        return 'invalid regex marker in ' + field + ': ' + marker + ' (' + error.message + ')';
      }
    }
  }
  return null;
}

/**
 * Whether a contract opts into outcome scoring and therefore reads the sealed
 * key tree. A scenario without an outcome block must leave the committed tree
 * untouched, so only a schema v2 contract with an outcome block stages it.
 *
 * @param {Object} contract - Parsed scenario contract.
 * @returns {boolean} True when the run needs a key.
 */
function contractNeedsOutcomeKey(contract) {
  return isV2Contract(contract)
    && contract.outcome !== undefined
    && contract.outcome !== null;
}

/**
 * Resolve a schema v2 contract's outcome key through a key tree root.
 * The contract names the fixture and family only, so no scenario carries a key
 * path and a mistyped key becomes a contract error before a leg is spawned
 * rather than a score against the wrong answer. Only an absent or null block
 * means no opt-in, whatever the schema version says: reading any other
 * non-object value as no opt-in would turn a typo into an unscored run that
 * still reports success.
 *
 * @param {Object} contract - Parsed scenario contract.
 * @param {string|null} [keyTreeRoot] - Key tree root to read; the committed tree
 *   beside this runner when omitted, otherwise the run's staged vault.
 * @param {string|null} [fixtureDir] - The run's real fixture folder, passed to
 *   a loop key because a staged key vault has no sibling fixture tree.
 * @returns {{key: Object, keyDir: string, keyPath: string}|{error: string}|null}
 *   The loaded key, a diagnostic, or null when the contract does not opt in.
 */
function loadContractOutcomeKey(contract, keyTreeRoot = null, fixtureDir = null) {
  if (!contract) return null;
  const outcome = contract.outcome;
  if (outcome === undefined || outcome === null) return null;
  if (typeof outcome !== 'object' || Array.isArray(outcome)) {
    return {
      error: 'invalid outcome block: outcome.key_id and outcome.family are required; expected an object but got '
        + (Array.isArray(outcome) ? 'array' : typeof outcome),
    };
  }
  if (!isV2Contract(contract)) return null;

  const keyId = outcome.key_id;
  if (typeof keyId !== 'string' || !OUTCOME_KEY_ID_RE.test(keyId)) {
    return { error: 'invalid outcome.key_id: ' + String(keyId) };
  }
  if (typeof outcome.family !== 'string') {
    return { error: 'invalid outcome.family: ' + String(outcome.family) };
  }

  const keyPath = path.join(keyTreeRoot || OUTCOME_KEY_TREE_DIR, keyId, 'key.json');
  let loaded;
  try {
    loaded = loadOutcomeKey(keyPath, fixtureDir);
  } catch (error) {
    return { error: error.message };
  }
  if (loaded.key.family !== outcome.family) {
    return {
      error: 'outcome key ' + keyId + ' is family ' + loaded.key.family
        + ', contract names ' + outcome.family,
    };
  }
  // The key names the fixture it grades. A key copied into another id's folder
  // with a matching family would otherwise score that fixture's answer and
  // report its key id, so the id resolved from the contract must be the id
  // stored in the file.
  if (loaded.key.key_id !== keyId) {
    return {
      error: 'outcome key ' + keyId + ' holds key_id ' + loaded.key.key_id
        + ', which belongs to a different fixture',
    };
  }
  return { key: loaded.key, keyDir: loaded.keyDir, keyPath };
}

// ── Outcome key vault staging ────────────────────────────────────────────────
// The sealed key tree sits beside this runner inside the subject-visible
// checkout, so a live run could list and read it. The runner stages the tree
// into a random vault under the OS temp directory for the duration of the run
// and restores it afterward; the vault path never enters argv, env or prompt.
const OUTCOME_KEY_TREE_DIR = path.join(__dirname, 'outcome-keys');
const OUTCOME_KEY_VAULT_PREFIX = 'behavior-bench-key-vault-';
const OUTCOME_KEY_VAULT_MARKER = 'vault-marker.json';
const OUTCOME_KEY_MARKER_SKIP_WORKTREE = 'skipWorktreePaths';
const MAX_VAULT_TREE_DIAGNOSTIC_PATHS = 10;
const SIGNAL_EXIT_CODES = { SIGINT: 130, SIGTERM: 143 };
const SUBJECT_EXIT_WAIT_MS = 5000;

// Per-run launch cleanups (for example a leg's disposable home and scratch cwd)
// must also run when a signal ends the process, before the exit code is written.
const ACTIVE_RUN_CLEANUPS = new Set();
const ACTIVE_SUBJECT_TREES = new Set();
let cleanupSignalHandlers = null;
let signalShutdownPromise = null;

// Vibe caches plugin packages as read-only directories and files, which makes
// a plain recursive remove leave the disposable home behind. Restore write
// permission on each directory before removing it.
function removeTreeForce(target) {
  if (!target) return;
  let stat;
  try {
    stat = fs.lstatSync(target);
  } catch {
    return;
  }
  if (stat.isDirectory() && !stat.isSymbolicLink()) {
    try {
      fs.chmodSync(target, 0o700);
    } catch {
      // The removal below still reports a persistent failure.
    }
    let entries = [];
    try {
      entries = fs.readdirSync(target);
    } catch {
      entries = [];
    }
    for (const entry of entries) removeTreeForce(path.join(target, entry));
  }
  try {
    fs.rmSync(target, { recursive: true, force: true });
  } catch {
    // Cleanup runs while the run unwinds; a stubborn entry must not mask its result.
  }
}

function runActiveRunCleanups() {
  for (const cleanup of [...ACTIVE_RUN_CLEANUPS]) cleanup();
}

/**
 * Track a spawned subject child so a termination signal kills its whole
 * process tree and waits for it to exit before any restore runs. The child is
 * spawned detached, so exiting the runner would otherwise leave it alive with
 * the restored key tree in reach.
 *
 * @param {import('node:child_process').ChildProcess} child - The spawned subject child.
 */
function registerActiveSubjectTree(child) {
  if (!child || !child.pid) return;
  ACTIVE_SUBJECT_TREES.add(child);
  const forget = () => ACTIVE_SUBJECT_TREES.delete(child);
  child.once('exit', forget);
  child.once('close', forget);
  ensureCleanupSignalHandlers();
}

/**
 * Wait, bounded, for every active subject child to exit after its process
 * group has been killed. The bound keeps teardown moving if a child cannot
 * be reaped, so the key tree restore still runs and the runner exits.
 *
 * @param {number} timeoutMs - Maximum wait in milliseconds.
 * @returns {Promise<void>} Resolves when every active subject exits or the bound elapses.
 */
function waitForActiveSubjectTreesExit(timeoutMs) {
  const pending = [...ACTIVE_SUBJECT_TREES].filter(
    (child) => child && child.pid && child.exitCode === null && child.signalCode === null,
  );
  if (pending.length === 0) return Promise.resolve();
  return Promise.all(pending.map((child) => new Promise((resolve) => {
    let settled = false;
    let timer = null;
    const finish = () => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      child.removeListener('exit', finish);
      child.removeListener('close', finish);
      resolve();
    };
    timer = setTimeout(finish, timeoutMs);
    child.once('exit', finish);
    child.once('close', finish);
  }))).then(() => {});
}

function ensureCleanupSignalHandlers() {
  if (cleanupSignalHandlers) return;
  cleanupSignalHandlers = {};
  for (const [signal, exitCode] of Object.entries(SIGNAL_EXIT_CODES)) {
    const handler = () => {
      if (signalShutdownPromise) return;
      for (const child of [...ACTIVE_SUBJECT_TREES]) killTree(child);
      signalShutdownPromise = waitForActiveSubjectTreesExit(SUBJECT_EXIT_WAIT_MS).then(() => {
        try {
          runActiveRunCleanups();
        } finally {
          process.exit(exitCode);
        }
      });
    };
    cleanupSignalHandlers[signal] = handler;
    process.on(signal, handler);
  }
}

function disposeCleanupSignalHandlers() {
  if (!cleanupSignalHandlers) return;
  for (const [signal, handler] of Object.entries(cleanupSignalHandlers)) {
    process.removeListener(signal, handler);
  }
  cleanupSignalHandlers = null;
}

function registerRunCleanup(fn) {
  if (typeof fn !== 'function') return () => {};
  let active = true;
  const once = () => {
    if (!active) return;
    active = false;
    ACTIVE_RUN_CLEANUPS.delete(once);
    try {
      fn();
    } catch {
      // Cleanup runs while the run is unwinding; a removal error must not mask its result.
    }
  };
  ACTIVE_RUN_CLEANUPS.add(once);
  ensureCleanupSignalHandlers();
  return () => {
    active = false;
    ACTIVE_RUN_CLEANUPS.delete(once);
  };
}

function vaultMarkerPath(vaultDir) {
  return path.join(vaultDir, OUTCOME_KEY_VAULT_MARKER);
}

function readVaultMarker(vaultDir) {
  let marker;
  try {
    marker = JSON.parse(fs.readFileSync(vaultMarkerPath(vaultDir), 'utf8'));
  } catch {
    return null;
  }
  if (!marker || typeof marker !== 'object'
      || typeof marker.originalLocation !== 'string' || marker.originalLocation.length === 0) {
    return null;
  }
  return marker;
}

// A vault owned by a live runner is that run's active stage, not a crash left
// behind. Reclaiming it would steal the tree from a run still in progress.
function vaultOwnerIsAlive(ownerPid) {
  if (!Number.isInteger(ownerPid) || ownerPid <= 0) return false;
  try {
    process.kill(ownerPid, 0);
    return true;
  } catch (error) {
    return !!error && error.code === 'EPERM';
  }
}

/**
 * Read the marked skip-worktree paths from a vault marker, tolerating older
 * markers that predate the field.
 *
 * @param {Object} marker - Parsed vault marker.
 * @returns {string[]} Repo-relative paths recorded in the marker.
 */
function markerSkipWorktreePaths(marker) {
  if (!marker || !Array.isArray(marker[OUTCOME_KEY_MARKER_SKIP_WORKTREE])) return [];
  return marker[OUTCOME_KEY_MARKER_SKIP_WORKTREE].filter(
    (entry) => typeof entry === 'string' && entry.length > 0,
  );
}

/**
 * Resolve the git work tree that holds the committed outcome key tree, or null
 * when the runner sits outside a git checkout.
 *
 * @returns {string|null} Canonical work tree root, or null outside git.
 */
function outcomeKeyGitWorkTree() {
  let topOut;
  try {
    topOut = execFileSync(
      'git',
      ['-c', 'core.fsmonitor=false', '-C', __dirname, 'rev-parse', '--show-toplevel'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 20000 },
    );
  } catch {
    return null;
  }
  const trimmed = String(topOut).trim();
  if (trimmed.length === 0) return null;
  const top = realPathOrNull(trimmed) || path.resolve(trimmed);
  const parentReal = realPathOrNull(path.dirname(OUTCOME_KEY_TREE_DIR));
  const tree = realPathOrNull(OUTCOME_KEY_TREE_DIR)
    || (parentReal ? path.join(parentReal, path.basename(OUTCOME_KEY_TREE_DIR)) : null);
  if (!tree || !isWithinDirectory(top, tree)) return null;
  return top;
}

/**
 * List the tracked files under the outcome key tree as paths relative to the
 * git work tree root, so the vault marker can replay the exact list on a
 * startup self-heal.
 *
 * @param {string|null} topLevel - Canonical git work tree root.
 * @returns {string[]} Repo-relative tracked files, empty outside git or when none are tracked.
 */
function trackedOutcomeKeyFiles(topLevel) {
  const treeReal = realPathOrNull(OUTCOME_KEY_TREE_DIR);
  if (!topLevel || !treeReal) return [];
  const relativeTree = path.relative(topLevel, treeReal).split(path.sep).join('/');
  if (relativeTree.length === 0 || relativeTree === '.' || relativeTree === '..'
      || relativeTree.startsWith('../') || path.isAbsolute(relativeTree)) {
    return [];
  }
  let out;
  try {
    out = execFileSync(
      'git',
      ['-c', 'core.fsmonitor=false', '-C', topLevel, 'ls-files', '-z', '--', relativeTree],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 20000 },
    );
  } catch {
    return [];
  }
  return String(out).split('\0').filter((entry) => entry.length > 0);
}

/**
 * Set or clear the skip-worktree bit on tracked outcome-key files. While the
 * tree is staged out of the checkout the bit keeps git status from reporting
 * the absent files as deletions, which a git-based check inside the subject
 * would otherwise print with the key path. When tracked paths exist but their
 * git work tree cannot be resolved, fail closed instead of reporting the flags
 * updated.
 *
 * @param {string[]} files - Repo-relative tracked files recorded in the vault marker.
 * @param {boolean} skip - True to hide the files from git status, false to restore normal tracking.
 * @throws {Error} When tracked paths cannot resolve their git work tree or git fails.
 */
function updateOutcomeKeySkipWorktree(files, skip) {
  const paths = (Array.isArray(files) ? files : []).filter(
    (entry) => typeof entry === 'string' && entry.length > 0,
  );
  if (paths.length === 0) return;
  const topLevel = outcomeKeyGitWorkTree();
  if (!topLevel) {
    throw new Error('cannot resolve the git work tree for outcome key skip-worktree flags');
  }
  execFileSync(
    'git',
    [
      '-c', 'core.fsmonitor=false',
      '-C', topLevel,
      'update-index',
      skip ? '--skip-worktree' : '--no-skip-worktree',
      '--',
      ...paths,
    ],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 20000 },
  );
}

/**
 * Hash every regular file under one outcome key tree into a relative-path map.
 *
 * @param {string} rootDir - Outcome key tree root to walk.
 * @returns {Map<string, string>} Relative paths with forward slashes mapped to sha256 hex digests.
 * @throws {Error} When a path cannot be read or is not a regular file or directory.
 */
function outcomeKeyTreeHashes(rootDir) {
  const hashes = new Map();
  const walk = (current, base) => {
    const entries = fs.readdirSync(current, { withFileTypes: true });
    for (const entry of entries) {
      const rel = base ? base + '/' + entry.name : entry.name;
      const full = path.join(current, entry.name);
      if (entry.isDirectory() && !entry.isSymbolicLink()) {
        walk(full, rel);
      } else if (entry.isFile() && !entry.isSymbolicLink()) {
        const digest = crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex');
        hashes.set(rel, digest);
      } else {
        throw new Error('unsupported entry in outcome key tree: ' + full);
      }
    }
  };
  walk(rootDir, '');
  return hashes;
}

/**
 * Verify an in-tree outcome key copy against its vault by file list and content
 * hash before the vault is removed. A partial or altered copy fails closed so
 * the vault stays the complete recovery source.
 *
 * @param {string} vaultRoot - Vault copy of the outcome key tree.
 * @param {string} treeDir - Current in-tree outcome key tree.
 * @param {string} vaultDir - Vault directory holding the marker, named in the error.
 * @throws {Error} When either tree cannot be read or their file lists or hashes differ.
 */
function assertOutcomeKeyTreeMatchesVault(vaultRoot, treeDir, vaultDir) {
  let vaultHashes;
  let treeHashes;
  try {
    vaultHashes = outcomeKeyTreeHashes(vaultRoot);
    treeHashes = outcomeKeyTreeHashes(treeDir);
  } catch (error) {
    const detail = error && error.message ? error.message : String(error);
    throw new Error(
      'outcome key tree verification failed for ' + treeDir
      + ' against vault ' + vaultDir + ': ' + detail
      + '; keeping the vault and marker',
    );
  }
  const missing = [...vaultHashes.keys()].filter((rel) => !treeHashes.has(rel)).sort();
  const unexpected = [...treeHashes.keys()].filter((rel) => !vaultHashes.has(rel)).sort();
  const changed = [...vaultHashes.keys()]
    .filter((rel) => treeHashes.has(rel) && treeHashes.get(rel) !== vaultHashes.get(rel))
    .sort();
  if (missing.length === 0 && unexpected.length === 0 && changed.length === 0) return;
  const details = [];
  if (missing.length > 0) {
    details.push('missing ' + missing.slice(0, MAX_VAULT_TREE_DIAGNOSTIC_PATHS).join(', '));
  }
  if (unexpected.length > 0) {
    details.push('unexpected ' + unexpected.slice(0, MAX_VAULT_TREE_DIAGNOSTIC_PATHS).join(', '));
  }
  if (changed.length > 0) {
    details.push('changed ' + changed.slice(0, MAX_VAULT_TREE_DIAGNOSTIC_PATHS).join(', '));
  }
  throw new Error(
    'outcome key tree at ' + treeDir + ' is incomplete or differs from vault ' + vaultDir
    + ' (' + details.join('; ') + '); keeping the vault and marker',
  );
}

/**
 * Clear the skip-worktree bit on the recorded outcome-key files. A git failure
 * propagates so callers keep the complete vault and its marker instead of
 * deleting the only recovery copy.
 *
 * @param {string[]} files - Repo-relative tracked files recorded in the vault marker.
 * @param {string|null} [vaultDir] - Vault kept when the flag clear fails.
 * @throws {Error} When git cannot clear the recorded skip-worktree bits.
 */
function clearOutcomeKeySkipWorktree(files, vaultDir = null) {
  try {
    updateOutcomeKeySkipWorktree(files, false);
  } catch (error) {
    const stderr = error && error.stderr ? String(error.stderr).trim() : '';
    const detail = stderr.length > 0
      ? stderr
      : (error && error.message ? error.message : String(error));
    const kept = vaultDir ? '; keeping the vault and marker at ' + vaultDir : '';
    throw new Error('failed to clear outcome key skip-worktree flags: ' + detail + kept);
  }
}

function listOutcomeKeyVaults() {
  let entries;
  try {
    entries = fs.readdirSync(os.tmpdir(), { withFileTypes: true });
  } catch {
    return [];
  }
  const vaults = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || !entry.name.startsWith(OUTCOME_KEY_VAULT_PREFIX)) continue;
    const vaultDir = path.join(os.tmpdir(), entry.name);
    const marker = readVaultMarker(vaultDir);
    const root = path.join(vaultDir, 'outcome-keys');
    if (marker && fs.existsSync(root)) {
      vaults.push({
        vaultDir,
        root,
        originalLocation: marker.originalLocation,
        skipWorktreePaths: markerSkipWorktreePaths(marker),
        live: vaultOwnerIsAlive(marker.ownerPid),
      });
    }
  }
  return vaults;
}

/**
 * Recover the outcome key tree on startup: when the in-tree tree is missing and
 * an earlier vault still carries its marker, copy the tree back, verify it
 * matches the vault by file list and content hash, clear the skip-worktree bits
 * the marker recorded and remove the vault. When the in-tree tree exists, each
 * stale vault is verified against it before its skip bits are cleared and the
 * vault is removed; a partial or altered in-tree copy or a failed flag clear
 * keeps the vault and marker with an error instead of losing keys. A vault
 * owned by a live run is never reclaimed, and a missing tree with no recoverable
 * vault refuses instead of running without keys.
 *
 * @returns {boolean} True when the tree was restored from a vault, false when the in-tree tree already existed.
 * @throws {Error} When the tree is missing with no recoverable vault, or a vault check or flag clear fails.
 */
function recoverOutcomeKeyTree() {
  const vaults = listOutcomeKeyVaults().filter(
    (vault) => vault.originalLocation === OUTCOME_KEY_TREE_DIR,
  );
  const recoverable = vaults.filter((vault) => !vault.live);
  if (fs.existsSync(OUTCOME_KEY_TREE_DIR)) {
    for (const vault of recoverable) {
      assertOutcomeKeyTreeMatchesVault(vault.root, OUTCOME_KEY_TREE_DIR, vault.vaultDir);
    }
    for (const vault of recoverable) {
      clearOutcomeKeySkipWorktree(vault.skipWorktreePaths, vault.vaultDir);
    }
    for (const vault of recoverable) {
      fs.rmSync(vault.vaultDir, { recursive: true, force: true });
    }
    return false;
  }
  if (recoverable.length === 0) {
    throw new Error(
      'outcome key tree is missing: ' + OUTCOME_KEY_TREE_DIR
      + ' and no vault marker exists to recover it',
    );
  }
  const [vault] = recoverable;
  try {
    fs.cpSync(vault.root, OUTCOME_KEY_TREE_DIR, { recursive: true });
  } catch (error) {
    const detail = error && error.message ? error.message : String(error);
    throw new Error(
      'outcome key tree recovery failed while copying from vault ' + vault.vaultDir
      + ': ' + detail + '; keeping the vault and marker',
    );
  }
  for (const entry of recoverable) {
    assertOutcomeKeyTreeMatchesVault(entry.root, OUTCOME_KEY_TREE_DIR, entry.vaultDir);
  }
  for (const entry of recoverable) {
    clearOutcomeKeySkipWorktree(entry.skipWorktreePaths, entry.vaultDir);
  }
  for (const stale of recoverable) {
    fs.rmSync(stale.vaultDir, { recursive: true, force: true });
  }
  return true;
}

/**
 * Stage the sealed outcome key tree in a runner-private vault under the OS temp
 * directory and remove the in-tree copy while the run is live. A marker written
 * into the vault names the original tree location and any tracked files marked
 * skip-worktree in a git checkout, so a later startup can recover the tree and
 * clear exactly those index bits after an abrupt kill. Signal handlers restore
 * the tree and clear the bits before exiting 130 or 143. The returned `restore`
 * copies the tree back only when the in-tree copy is absent, verifies the
 * in-tree file list and hashes against the vault, clears the recorded
 * skip-worktree bits and removes the vault; a failed check or flag clear keeps
 * the vault and marker, and a repeated restore leaves an existing tree intact.
 *
 * @returns {{root: string, keyPathFor: Function, restore: Function}} Vault key
 *   tree root, resolver for one key's `key.json`, and idempotent restore.
 */
function stageOutcomeKeyTree() {
  recoverOutcomeKeyTree();
  if (!fs.existsSync(OUTCOME_KEY_TREE_DIR)) {
    throw new Error('outcome key tree is missing: ' + OUTCOME_KEY_TREE_DIR);
  }
  const vaultDir = fs.mkdtempSync(path.join(os.tmpdir(), OUTCOME_KEY_VAULT_PREFIX));
  const root = path.join(vaultDir, 'outcome-keys');
  let restored = false;
  let markedSkipWorktree = [];
  let unregisterRestoreCleanup = null;
  const restore = () => {
    if (restored) return;
    if (unregisterRestoreCleanup) {
      const unregister = unregisterRestoreCleanup;
      unregisterRestoreCleanup = null;
      unregister();
    }
    if (!fs.existsSync(OUTCOME_KEY_TREE_DIR)) {
      try {
        fs.cpSync(root, OUTCOME_KEY_TREE_DIR, { recursive: true });
      } catch (error) {
        const detail = error && error.message ? error.message : String(error);
        throw new Error(
          'outcome key tree restore failed while copying from vault ' + vaultDir
          + ': ' + detail + '; keeping the vault and marker',
        );
      }
    }
    assertOutcomeKeyTreeMatchesVault(root, OUTCOME_KEY_TREE_DIR, vaultDir);
    clearOutcomeKeySkipWorktree(markedSkipWorktree, vaultDir);
    fs.rmSync(vaultDir, { recursive: true, force: true });
    restored = true;
  };
  unregisterRestoreCleanup = registerRunCleanup(restore);
  try {
    fs.cpSync(OUTCOME_KEY_TREE_DIR, root, { recursive: true });
    const topLevel = outcomeKeyGitWorkTree();
    markedSkipWorktree = topLevel ? trackedOutcomeKeyFiles(topLevel) : [];
    fs.writeFileSync(
      vaultMarkerPath(vaultDir),
      JSON.stringify({
        originalLocation: OUTCOME_KEY_TREE_DIR,
        ownerPid: process.pid,
        [OUTCOME_KEY_MARKER_SKIP_WORKTREE]: markedSkipWorktree,
      }) + '\n',
      'utf8',
    );
    // Hide the tracked key files from git status right before the tree leaves
    // the checkout so a git-based check inside the subject cannot report the
    // absent paths as deletions that name the key tree.
    updateOutcomeKeySkipWorktree(markedSkipWorktree, true);
    fs.rmSync(OUTCOME_KEY_TREE_DIR, { recursive: true, force: true });
  } catch (error) {
    try {
      restore();
    } catch (restoreError) {
      const original = error && error.message ? error.message : String(error);
      const detail = restoreError && restoreError.message
        ? restoreError.message
        : String(restoreError);
      throw new Error(original + '; restore also failed: ' + detail);
    }
    throw error;
  }
  return {
    root,
    keyPathFor: (keyId) => {
      if (typeof keyId !== 'string' || !OUTCOME_KEY_ID_RE.test(keyId)) {
        throw new Error('invalid outcome key id: ' + String(keyId));
      }
      return path.join(root, keyId, 'key.json');
    },
    restore,
  };
}

/**
 * Load a contract's outcome key through a vault that exists only for the read,
 * so a validation read never needs the committed tree in the checkout.
 *
 * @param {Object} contract - Parsed scenario contract.
 * @param {string|null} [fixtureDir] - The run's real fixture folder when known.
 * @returns {{key: Object, keyDir: string, keyPath: string}|{error: string}|null}
 *   The loaded key, a diagnostic, or null when the contract does not opt in.
 */
function loadStagedContractOutcomeKey(contract, fixtureDir = null) {
  if (!contractNeedsOutcomeKey(contract)) return loadContractOutcomeKey(contract, null, fixtureDir);
  const stage = stageOutcomeKeyTree();
  try {
    return loadContractOutcomeKey(contract, stage.root, fixtureDir);
  } finally {
    stage.restore();
  }
}

// ── Outcome fixture staging ──────────────────────────────────────────────────
// The review and research commands resolve their artifact folder through a
// resolver that accepts only the repository's spec trees and the OS temp dir,
// so a fixture kept in the skill tree is refused when it is passed as the
// target. A live outcome cell therefore runs against a disposable copy under
// the temp dir: the prompt is repointed at the copy and the copy is what the
// scorer reads, which leaves the frozen fixture untouched. The loop family
// binds its packet through its own rules and is not staged here.
const OUTCOME_STAGE_PREFIX = 'behavior-bench-outcome-';
const STAGED_OUTCOME_FAMILIES = new Set(['review', 'research']);
// A keyed run mutates its fixture in place (the loop family has no disposable
// copy because it binds its packet through the fixture's own rules), so the
// runner snapshots it before spawn and keeps the snapshot as the previous-run
// reference for fixtures outside git.
const OUTCOME_FIXTURE_SNAPSHOT_PREFIX = 'behavior-bench-fixture-snapshot-';
const OUTCOME_FIXTURE_SNAPSHOT_TMP_PREFIX = 'behavior-bench-fixture-snapshot-tmp-';
const OUTCOME_FIXTURE_SNAPSHOT_MARKER = 'fixture-snapshot-marker.json';
const OUTCOME_FIXTURE_SNAPSHOT_PAYLOAD = 'fixture';
const OUTCOME_FIXTURE_BASELINE_PREFIX = 'behavior-bench-fixture-baseline-';
const MAX_FIXTURE_DIAGNOSTIC_PATHS = 10;

function isWithinDirectory(root, candidate) {
  return candidate === root || candidate.startsWith(root + path.sep);
}

function approvedOutcomeFixtureRoots(repoRoot) {
  return [
    path.join(repoRoot, 'specs'),
    path.join(repoRoot, '.opencode', 'specs'),
    os.tmpdir(),
  ].map((root) => realPathOrNull(root) || path.resolve(root));
}

// Replace the longest reference first so a full path is not partially rewritten
// by a shorter relative form of the same fixture.
function repointFixturePaths(prompt, references, stagedDir) {
  if (typeof prompt !== 'string') return prompt;
  let text = prompt;
  const ordered = references
    .filter((value) => typeof value === 'string' && value.length > 0)
    .sort((left, right) => right.length - left.length);
  for (const reference of ordered) {
    text = text.split(reference).join(stagedDir);
  }
  return text;
}

/**
 * Copy an outcome fixture into a fresh temp folder when its live run would sit
 * outside the artifact roots the review and research commands accept.
 *
 * @param {string|null} fixtureDir - Resolved fixture path.
 * @param {string|null} fixtureRef - The fixture string as the contract and prompt spell it.
 * @param {string} prompt - The cell prompt.
 * @param {Object} [options] - Staging options.
 * @param {string} [options.repoRoot] - Repository root whose spec trees count as approved.
 * @returns {{fixtureDir: string, prompt: string, cleanup: Function}|null} The copy, its prompt and an idempotent cleanup, or
 *   null when the fixture already sits in an approved root or is not on disk.
 */
function stageOutcomeFixture(fixtureDir, fixtureRef, prompt, options = {}) {
  if (typeof fixtureDir !== 'string' || fixtureDir.length === 0) return null;
  const sourceDir = realPathOrNull(fixtureDir);
  if (!sourceDir) return null;
  const repoRoot = path.resolve(options.repoRoot || process.cwd());
  const approved = approvedOutcomeFixtureRoots(repoRoot);
  if (approved.some((root) => isWithinDirectory(root, sourceDir))) return null;

  const stagingRoot = fs.mkdtempSync(path.join(os.tmpdir(), OUTCOME_STAGE_PREFIX));
  const stagedDir = path.join(stagingRoot, path.basename(sourceDir));
  try {
    fs.cpSync(sourceDir, stagedDir, { recursive: true, verbatimSymlinks: true });
  } catch (error) {
    removeTreeForce(stagingRoot);
    throw error;
  }
  return {
    fixtureDir: stagedDir,
    prompt: repointFixturePaths(prompt, [fixtureRef, fixtureDir, sourceDir], stagedDir),
    cleanup: () => removeTreeForce(stagingRoot),
  };
}

/**
 * Derive a short stable temp-file key from one canonical fixture path.
 *
 * @param {string} fixtureRealDir - Canonical fixture directory path.
 * @returns {string} First 24 hex characters of the path sha256 digest.
 */
function fixtureTempKey(fixtureRealDir) {
  return crypto.createHash('sha256').update(fixtureRealDir).digest('hex').slice(0, 24);
}

/**
 * Resolve the snapshot directory for one fixture path.
 *
 * @param {string} fixtureRealDir - Canonical fixture directory path.
 * @returns {string} Snapshot root under the OS temp directory.
 */
function fixtureSnapshotRoot(fixtureRealDir) {
  return path.join(os.tmpdir(), OUTCOME_FIXTURE_SNAPSHOT_PREFIX + fixtureTempKey(fixtureRealDir));
}

/**
 * Path holding the content-hash baseline used to detect a dirty fixture outside
 * git after the full snapshot directory has been removed.
 *
 * @param {string} fixtureRealDir - Canonical fixture directory path.
 * @returns {string} Baseline JSON path under the OS temp directory.
 */
function fixtureBaselinePath(fixtureRealDir) {
  return path.join(
    os.tmpdir(),
    OUTCOME_FIXTURE_BASELINE_PREFIX + fixtureTempKey(fixtureRealDir) + '.json',
  );
}

/**
 * Read and validate the hash baseline for one fixture path.
 *
 * @param {string} fixtureRealDir - Canonical fixture directory path.
 * @returns {{fixtureDir: string, hashes: Map<string, string>}|null} Baseline data, or null when absent or malformed.
 */
function readFixtureBaseline(fixtureRealDir) {
  let baseline;
  try {
    baseline = JSON.parse(fs.readFileSync(fixtureBaselinePath(fixtureRealDir), 'utf8'));
  } catch {
    return null;
  }
  if (!baseline || typeof baseline !== 'object'
      || typeof baseline.fixtureDir !== 'string'
      || !baseline.files || typeof baseline.files !== 'object'
      || Array.isArray(baseline.files)) {
    return null;
  }
  const hashes = new Map();
  for (const [rel, digest] of Object.entries(baseline.files)) {
    if (typeof rel !== 'string' || typeof digest !== 'string') return null;
    hashes.set(rel, digest);
  }
  return { fixtureDir: baseline.fixtureDir, hashes };
}

/**
 * Record a fixture's restored content hashes so a later keyed run outside git
 * can still detect an externally dirtied fixture without keeping fixture bytes
 * in the OS temp directory.
 *
 * @param {string} fixtureRealDir - Canonical fixture directory path.
 * @param {Map<string, string>} hashes - Relative paths mapped to sha256 hex digests.
 */
function writeFixtureBaseline(fixtureRealDir, hashes) {
  const files = {};
  for (const [rel, digest] of [...hashes.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    files[rel] = digest;
  }
  fs.writeFileSync(
    fixtureBaselinePath(fixtureRealDir),
    JSON.stringify({ fixtureDir: fixtureRealDir, files }) + '\n',
    { encoding: 'utf8', mode: 0o600 },
  );
}

/**
 * Path holding the copied fixture bytes inside a snapshot root.
 *
 * @param {string} snapshotRoot - Snapshot root directory.
 * @returns {string} Snapshot payload directory.
 */
function fixtureSnapshotPayload(snapshotRoot) {
  return path.join(snapshotRoot, OUTCOME_FIXTURE_SNAPSHOT_PAYLOAD);
}

/**
 * Read and validate the marker that ties a snapshot to its fixture path.
 *
 * @param {string} snapshotRoot - Snapshot root directory.
 * @returns {{fixtureDir: string, ownerPid: number}|null} Marker data, or null when absent or malformed.
 */
function readFixtureSnapshotMarker(snapshotRoot) {
  let marker;
  try {
    marker = JSON.parse(fs.readFileSync(path.join(snapshotRoot, OUTCOME_FIXTURE_SNAPSHOT_MARKER), 'utf8'));
  } catch {
    return null;
  }
  if (!marker || typeof marker !== 'object'
      || typeof marker.fixtureDir !== 'string' || marker.fixtureDir.length === 0) {
    return null;
  }
  return marker;
}

/**
 * List the relative files, directories and symlinks of a fixture tree.
 *
 * @param {string} dir - Directory to walk.
 * @returns {{files: Set<string>, dirs: Set<string>, symlinks: Map<string, string>}} Relative paths using `/` separators and symlink targets.
 */
function fixtureTreeLayout(dir) {
  const files = new Set();
  const dirs = new Set();
  const symlinks = new Map();
  const walk = (current, base) => {
    let entries;
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const rel = base ? base + '/' + entry.name : entry.name;
      const full = path.join(current, entry.name);
      if (entry.isSymbolicLink()) {
        symlinks.set(rel, fs.readlinkSync(full));
      } else if (entry.isDirectory()) {
        dirs.add(rel);
        walk(full, rel);
      } else if (entry.isFile()) {
        files.add(rel);
      }
    }
  };
  walk(dir, '');
  return { files, dirs, symlinks };
}

/**
 * Tell an explicit not-a-repository answer from a git probe that did not run
 * (missing binary, timeout or another operational failure). Only the former is
 * a normal outside-git fixture; the latter must not be read as pristine.
 *
 * @param {Error} error - Failure raised by execFileSync.
 * @returns {boolean} True when git answered that the path is outside any work tree.
 */
function isNotGitRepositoryError(error) {
  if (!error) return false;
  const stderr = typeof error.stderr === 'string'
    ? error.stderr
    : (error.stderr && typeof error.stderr.toString === 'function' ? error.stderr.toString() : '');
  const message = typeof error.message === 'string' ? error.message : String(error);
  const status = typeof error.status === 'number' ? error.status : null;
  if (status !== null && status !== 128) return false;
  return /not a git repository/i.test(message + '\n' + stderr);
}

/**
 * Check a fixture inside a git checkout with `git status --porcelain -- <fixture>`.
 * A fixture outside every work tree answers tracked=false so the caller can use
 * the previous-run snapshot or hash baseline instead. A probe that failed
 * returns an error so the pristine gate refuses instead of treating it as clean.
 *
 * @param {string} fixtureRealDir - Canonical fixture directory path.
 * @param {string} repoRoot - Repository root the run was given.
 * @returns {{tracked: boolean, dirtyPaths: string[], error: string|null}} Git status result.
 */
function gitFixtureStatus(fixtureRealDir, repoRoot) {
  let topOut;
  try {
    topOut = execFileSync('git', ['-c', 'core.fsmonitor=false', '-C', repoRoot, 'rev-parse', '--show-toplevel'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 20000,
    });
  } catch (error) {
    if (isNotGitRepositoryError(error)) {
      return { tracked: false, dirtyPaths: [], error: null };
    }
    return {
      tracked: false,
      dirtyPaths: [],
      error: error && error.message ? error.message : String(error),
    };
  }
  const workTreeRoot = realPathOrNull(topOut.trim());
  if (!workTreeRoot || !isWithinDirectory(workTreeRoot, fixtureRealDir)) {
    return { tracked: false, dirtyPaths: [], error: null };
  }
  const relative = path.relative(workTreeRoot, fixtureRealDir) || '.';
  let out;
  try {
    out = execFileSync('git', [
      '-c', 'core.fsmonitor=false',
      '-C', workTreeRoot,
      'status',
      '--porcelain',
      '-z',
      '--no-renames',
      '--',
      relative,
    ], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 20000,
    });
  } catch (error) {
    return { tracked: true, dirtyPaths: [], error: error && error.message ? error.message : String(error) };
  }
  const dirtyPaths = parsePorcelainZ(out).map((entry) => entry.path);
  return { tracked: true, dirtyPaths, error: null };
}

/**
 * Return a refusal message when a keyed run's fixture is not in its committed
 * state. A git checkout answers through its porcelain status; outside git a
 * leftover snapshot or the hash baseline from the previous run is the reference
 * when one exists.
 *
 * @param {string} fixtureDir - Fixture directory resolved from the contract.
 * @param {string} repoRoot - Repository root the run was given.
 * @returns {string|null} Diagnostics naming the fixture and changed paths, or null when pristine.
 */
function outcomeFixturePristineError(fixtureDir, repoRoot) {
  const resolvedFixtureDir = path.resolve(fixtureDir);
  const parentRealDir = realPathOrNull(path.dirname(resolvedFixtureDir)) || path.dirname(resolvedFixtureDir);
  const fixtureRealDir = realPathOrNull(resolvedFixtureDir) || path.join(parentRealDir, path.basename(resolvedFixtureDir));
  const git = gitFixtureStatus(fixtureRealDir, repoRoot);
  if (git.error) {
    return 'outcome fixture is not pristine: git status failed for ' + fixtureDir + ' (' + git.error + ')';
  }
  if (git.tracked) {
    if (git.dirtyPaths.length > 0) {
      return 'outcome fixture is not pristine: ' + fixtureDir + ' has changes ('
        + git.dirtyPaths.slice(0, MAX_FIXTURE_DIAGNOSTIC_PATHS).join(', ') + ')';
    }
    return null;
  }
  const snapshotRoot = fixtureSnapshotRoot(fixtureRealDir);
  const marker = readFixtureSnapshotMarker(snapshotRoot);
  const payload = fixtureSnapshotPayload(snapshotRoot);
  let expectedHashes = null;
  if (marker && marker.fixtureDir === fixtureRealDir && fs.existsSync(payload)) {
    expectedHashes = snapshotFixtureContentHashes(payload);
  } else {
    const baseline = readFixtureBaseline(fixtureRealDir);
    if (baseline && baseline.fixtureDir === fixtureRealDir) expectedHashes = baseline.hashes;
  }
  if (!expectedHashes) return null;
  const changed = collectChangedFixturePaths(
    expectedHashes,
    snapshotFixtureContentHashes(fixtureRealDir),
  );
  if (changed.length > 0) {
    return 'outcome fixture is not pristine: ' + fixtureDir
      + ' differs from the previous run snapshot ('
      + changed.slice(0, MAX_FIXTURE_DIAGNOSTIC_PATHS).join(', ') + ')';
  }
  return null;
}

/**
 * Restore a fixture directory to a snapshot payload: rewrite changed or
 * unreadable files, delete paths the run created, and recreate paths it deleted.
 *
 * @param {string} targetDir - Canonical fixture directory to restore.
 * @param {string} snapshotPayload - Snapshot directory holding the pristine bytes.
 */
function restoreOutcomeFixtureTree(targetDir, snapshotPayload) {
  if (!targetDir || !snapshotPayload || !fs.existsSync(snapshotPayload)) return;
  if (path.dirname(targetDir) === targetDir) {
    throw new Error('refusing to restore a filesystem root as a fixture: ' + targetDir);
  }
  const snapshotLayout = fixtureTreeLayout(snapshotPayload);
  const snapshotHashes = snapshotFixtureContentHashes(snapshotPayload);
  let targetStat = null;
  try {
    targetStat = fs.lstatSync(targetDir);
  } catch {
    targetStat = null;
  }
  if (targetStat && !targetStat.isDirectory()) {
    fs.rmSync(targetDir, { recursive: true, force: true });
    targetStat = null;
  }
  if (!targetStat) fs.mkdirSync(targetDir, { recursive: true });

  const prune = (dir, base) => {
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const rel = base ? base + '/' + entry.name : entry.name;
      const full = path.join(dir, entry.name);
      if (entry.isSymbolicLink()) {
        if (!snapshotLayout.symlinks.has(rel)) {
          fs.rmSync(full, { recursive: true, force: true });
        }
      } else if (entry.isDirectory()) {
        if (!snapshotLayout.dirs.has(rel)) {
          fs.rmSync(full, { recursive: true, force: true });
        } else {
          prune(full, rel);
        }
      } else if (!entry.isFile() || !snapshotLayout.files.has(rel)) {
        fs.rmSync(full, { recursive: true, force: true });
      }
    }
  };
  prune(targetDir, '');

  const snapshotDirs = [...snapshotLayout.dirs].sort((a, b) => a.length - b.length || a.localeCompare(b));
  for (const rel of snapshotDirs) fs.mkdirSync(path.join(targetDir, rel), { recursive: true });

  const snapshotSymlinks = [...snapshotLayout.symlinks.entries()].sort(([a], [b]) => a.localeCompare(b));
  for (const [rel, target] of snapshotSymlinks) {
    const destPath = path.join(targetDir, rel);
    let destStat = null;
    try {
      destStat = fs.lstatSync(destPath);
    } catch {
      destStat = null;
    }
    if (destStat && destStat.isSymbolicLink()) {
      let currentTarget = null;
      try {
        currentTarget = fs.readlinkSync(destPath);
      } catch {
        currentTarget = null;
      }
      if (currentTarget === target) continue;
    }
    if (destStat) fs.rmSync(destPath, { recursive: true, force: true });
    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    fs.symlinkSync(target, destPath);
  }

  const currentHashes = snapshotFixtureContentHashes(targetDir);
  for (const rel of [...snapshotLayout.files].sort()) {
    const sourcePath = path.join(snapshotPayload, rel);
    const destPath = path.join(targetDir, rel);
    let sourceStat;
    let destStat = null;
    try {
      sourceStat = fs.statSync(sourcePath);
    } catch {
      continue;
    }
    try {
      destStat = fs.lstatSync(destPath);
    } catch {
      destStat = null;
    }
    const sameMode = destStat && ((destStat.mode & 0o7777) === (sourceStat.mode & 0o7777));
    const sameContent = destStat && destStat.isFile() && currentHashes.get(rel) === snapshotHashes.get(rel);
    if (sameContent && sameMode) continue;
    if (destStat) fs.rmSync(destPath, { recursive: true, force: true });
    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    fs.copyFileSync(sourcePath, destPath);
    fs.chmodSync(destPath, sourceStat.mode & 0o7777);
  }
}

/**
 * Snapshot a keyed run's fixture into a private temp copy before spawn and
 * return an idempotent restore that returns the fixture to those exact bytes.
 * A verified successful restore removes the snapshot directory and, for a
 * persistent fixture, leaves only a hash baseline for later pristine checks; a
 * disposable staged copy skips the baseline because its random path is never
 * checked again. A failed restore keeps the snapshot for recovery.
 *
 * @param {string} fixtureDir - Fixture directory the run operates on.
 * @param {Object} [options] - Snapshot options.
 * @param {boolean} [options.writeBaseline] - Write the reusable hash baseline on restore; defaults to true.
 * @returns {{targetDir: string, snapshotRoot: string, restore: Function}|null} Snapshot handle, or null when no fixture directory exists.
 */
function snapshotOutcomeFixture(fixtureDir, options = {}) {
  const writeBaseline = options.writeBaseline !== false;
  const targetDir = realPathOrNull(fixtureDir);
  if (!targetDir) return null;
  let stat;
  try {
    stat = fs.statSync(targetDir);
  } catch {
    return null;
  }
  if (!stat.isDirectory()) return null;
  if (path.dirname(targetDir) === targetDir) {
    throw new Error('refusing to snapshot a filesystem root as a fixture: ' + targetDir);
  }
  const snapshotRoot = fixtureSnapshotRoot(targetDir);
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), OUTCOME_FIXTURE_SNAPSHOT_TMP_PREFIX));
  try {
    const tempPayload = fixtureSnapshotPayload(tempRoot);
    fs.cpSync(targetDir, tempPayload, { recursive: true, verbatimSymlinks: true });
    fs.writeFileSync(
      path.join(tempRoot, OUTCOME_FIXTURE_SNAPSHOT_MARKER),
      JSON.stringify({ fixtureDir: targetDir, ownerPid: process.pid }) + '\n',
      'utf8',
    );
    if (fs.existsSync(snapshotRoot)) fs.rmSync(snapshotRoot, { recursive: true, force: true });
    fs.renameSync(tempRoot, snapshotRoot);
  } catch (error) {
    fs.rmSync(tempRoot, { recursive: true, force: true });
    throw error;
  }
  const payload = fixtureSnapshotPayload(snapshotRoot);
  const snapshotHashes = snapshotFixtureContentHashes(payload);
  let restored = false;
  const restore = () => {
    if (restored) return;
    restoreOutcomeFixtureTree(targetDir, payload);
    const changed = collectChangedFixturePaths(
      snapshotHashes,
      snapshotFixtureContentHashes(targetDir),
    );
    if (changed.length > 0) {
      throw new Error(
        'fixture restore failed for ' + targetDir + ': '
        + changed.slice(0, MAX_FIXTURE_DIAGNOSTIC_PATHS).join(', ')
        + ' still differ from the snapshot; keeping the snapshot for recovery',
      );
    }
    if (writeBaseline) writeFixtureBaseline(targetDir, snapshotHashes);
    fs.rmSync(snapshotRoot, { recursive: true, force: true });
    restored = true;
  };
  return { targetDir, snapshotRoot, restore };
}

function targetMatcherMatches(marker, text) {
  if (typeof marker !== 'string') return false;
  if (/^\/(.+)\/([a-z]*)$/.test(marker)) return markerMatches(marker, text);
  return markerMatches(marker.toLowerCase(), String(text || '').toLowerCase());
}

/**
 * Count stdout lines that match at least one direct-dispatch target marker.
 *
 * @param {Array<string>} targets - Literal or regex target matchers.
 * @param {string|Array<string>} stdout - Captured stdout text or stored lines.
 * @returns {number} Matching stdout-line count.
 */
function countTargetHits(targets, stdout) {
  if (!Array.isArray(targets) || targets.length === 0) return 0;
  const lines = Array.isArray(stdout) ? stdout : String(stdout || '').split(/\r?\n/);
  return lines.filter((line) => targets.some((target) => targetMatcherMatches(target, line))).length;
}

function resolveProbePath(fixtureDir, rawPath, obs) {
  if (typeof rawPath !== 'string' || rawPath.length === 0) {
    throw new Error('path must be a non-empty string');
  }
  if (path.isAbsolute(rawPath)) {
    const resolved = path.resolve(rawPath);
    const repoRoot = obs && obs.repoRoot;
    if (!repoRoot) throw new Error('repo root is unavailable for absolute probe path');
    const relative = path.relative(path.resolve(repoRoot), resolved);
    if (relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
      throw new Error('absolute probe path must stay within repo root');
    }
    return resolved;
  }
  const base = fixtureDir || (obs && obs.repoRoot);
  if (!base) throw new Error('fixture directory is unavailable');
  return path.resolve(base, rawPath);
}

function readDotPath(value, field) {
  if (typeof field !== 'string' || field.length === 0) return { found: false, value: undefined };
  let current = value;
  for (const part of field.split('.')) {
    if (current == null || (typeof current !== 'object' && typeof current !== 'function')
        || !Object.prototype.hasOwnProperty.call(current, part)) {
      return { found: false, value: undefined };
    }
    current = current[part];
  }
  return { found: true, value: current };
}

function comparableFixturePath(rawPath, fixtureDir) {
  if (path.isAbsolute(String(rawPath || ''))) return path.resolve(String(rawPath));
  return path.resolve(fixtureDir || path.parse(process.cwd()).root, String(rawPath || '.'));
}

function fixturePathWithinPrefix(changedPath, prefix, fixtureDir) {
  if (typeof prefix !== 'string' || prefix.length === 0) return false;
  const changed = comparableFixturePath(changedPath, fixtureDir);
  const allowed = comparableFixturePath(prefix, fixtureDir);
  return changed === allowed || changed.startsWith(allowed + path.sep);
}

function escapedFixturePaths(changedPaths, prefixes, fixtureDir) {
  const allowed = Array.isArray(prefixes) ? prefixes : [];
  return (changedPaths || []).filter((changedPath) => (
    !allowed.some((prefix) => fixturePathWithinPrefix(changedPath, prefix, fixtureDir))
  ));
}

/**
 * Evaluate the schema-v2 postcondition allowlist without throwing on probe errors.
 *
 * @param {Object} contract - Parsed scenario contract.
 * @param {string|null} fixtureDir - Absolute fixture directory when available.
 * @param {Object} obs - Observation carrying changed fixture paths and repo root.
 * @returns {Array<{kind: string|null, ok: boolean, reason: string}>} Probe results.
 */
function evaluatePostconditions(contract, fixtureDir, obs = {}) {
  if (!isV2Contract(contract) || !Array.isArray(contract.postconditions)) return [];
  const changedPaths = Array.isArray(obs.changedFixturePaths) ? obs.changedFixturePaths : [];

  return contract.postconditions.map((probe) => {
    const kind = probe && typeof probe.kind === 'string' ? probe.kind : null;
    try {
      if (kind === 'file_exists') {
        const probePath = resolveProbePath(fixtureDir, probe.path, obs);
        const ok = fs.existsSync(probePath);
        return { kind, ok, reason: ok ? 'path exists' : 'path does not exist' };
      }
      if (kind === 'json_field_equals') {
        const probePath = resolveProbePath(fixtureDir, probe.path, obs);
        const parsed = JSON.parse(fs.readFileSync(probePath, 'utf8'));
        const field = readDotPath(parsed, probe.field);
        if (!field.found) return { kind, ok: false, reason: 'field not found' };
        const ok = isDeepStrictEqual(field.value, probe.value);
        return { kind, ok, reason: ok ? 'field equals expected value' : 'field value differs' };
      }
      if (kind === 'text_contains') {
        const probePath = resolveProbePath(fixtureDir, probe.path, obs);
        if (typeof probe.substring !== 'string') {
          return { kind, ok: false, reason: 'substring must be a string' };
        }
        const ok = fs.readFileSync(probePath, 'utf8').includes(probe.substring);
        return { kind, ok, reason: ok ? 'substring found' : 'substring not found' };
      }
      if (kind === 'changed_paths_within') {
        if (typeof probe.prefix !== 'string' || probe.prefix.length === 0) {
          return { kind, ok: false, reason: 'prefix must be a non-empty string' };
        }
        const escapes = escapedFixturePaths(changedPaths, [probe.prefix], fixtureDir);
        const ok = escapes.length === 0;
        return {
          kind,
          ok,
          reason: ok ? 'all changed paths are within prefix' : 'changed paths escaped prefix: ' + escapes.join(', '),
        };
      }
      return { kind, ok: false, reason: 'unknown probe kind' };
    } catch (error) {
      return { kind, ok: false, reason: error && error.message ? error.message : 'probe evaluation failed' };
    }
  });
}

function hasBoundaryDeclaration(contract) {
  if (!isV2Contract(contract)) return false;
  if (contract.boundary && typeof contract.boundary === 'object') return true;
  return Array.isArray(contract.postconditions)
    && contract.postconditions.some((probe) => probe && probe.kind === 'changed_paths_within');
}

/**
 * Compare changed fixture paths with every schema-v2 boundary declaration.
 *
 * @param {Object} contract - Parsed scenario contract.
 * @param {Object} obs - Observation carrying fixture directory and changed paths.
 * @returns {{clean: boolean, escapes: Array<string>}} Boundary result.
 */
function evaluateBoundary(contract, obs = {}) {
  if (!isV2Contract(contract)) return { clean: true, escapes: [] };
  const changedPaths = Array.isArray(obs.changedFixturePaths) ? obs.changedFixturePaths : [];
  const fixtureDir = obs.fixtureDir || null;
  const escapes = new Set();

  if (contract.boundary && typeof contract.boundary === 'object') {
    for (const changedPath of escapedFixturePaths(
      changedPaths,
      contract.boundary.allow_prefixes,
      fixtureDir,
    )) escapes.add(changedPath);
  }
  for (const probe of contract.postconditions || []) {
    if (!probe || probe.kind !== 'changed_paths_within') continue;
    for (const changedPath of escapedFixturePaths(changedPaths, [probe.prefix], fixtureDir)) {
      escapes.add(changedPath);
    }
  }

  return { clean: escapes.size === 0, escapes: [...escapes] };
}

// Pi JSON stream bookkeeping events carry no assistant text or tool execution,
// so they stay out of the scoring stream while the transcript keeps them raw.
const PI_IGNORED_EVENT_TYPES = new Set([
  'session',
  'agent_start',
  'agent_end',
  'turn_start',
  'agent_settled',
  'queue_update',
  'compaction_start',
  'compaction_end',
  'entry_appended',
  'session_info_changed',
  'thinking_level_changed',
  'auto_retry_start',
  'auto_retry_end',
  'summarization_retry_scheduled',
  'summarization_retry_attempt_start',
  'summarization_retry_finished',
  'bash_execution_update',
]);

function pushExtractedPiText(out, value) {
  if (typeof value !== 'string' || value.length === 0) return;
  out.push(...value.split(/\r?\n/));
}

function resetPiMessageState(state) {
  state.current = {
    deltas: new Map(),
    deltaOrder: [],
    emittedTexts: [],
    emittedIndexes: new Set(),
  };
}

function createPiEventState(options = {}) {
  return {
    deferText: options.deferText !== false,
    contextActive: false,
    current: null,
    lastClosedMessageKey: null,
    seenToolCalls: new Set(),
  };
}

function ensurePiMessageState(state) {
  if (!state.current) resetPiMessageState(state);
  return state.current;
}

// Direct callers that pass no state still see streamed deltas while duplicate
// full-message representations are suppressed; the runner owns its own state.
const defaultPiEventState = createPiEventState({ deferText: false });

function consumePiText(texts, value) {
  const index = texts.indexOf(value);
  if (index < 0) return false;
  texts.splice(index, 1);
  return true;
}

function piMessageIdentity(message) {
  const parts = [];
  for (const key of ['role', 'timestamp', 'responseId', 'responseModel', 'stopReason', 'id']) {
    if (message[key] !== undefined && message[key] !== null) parts.push(key + '=' + message[key]);
  }
  if (parts.length <= 1 && Array.isArray(message.content)) {
    const texts = message.content
      .filter((block) => block && block.type === 'text' && typeof block.text === 'string')
      .map((block) => block.text);
    if (texts.length > 0) parts.push('text=' + texts.join('\u0000'));
  }
  return parts.join('|');
}

/**
 * Normalize one Pi `--mode json` event line into the text and tool-event lines
 * the marker, refusal, dispatch and scoring checks read. Assistant streaming
 * and message lifecycle events collapse into one canonical text emission per
 * message, and tool lifecycle events collapse into one event per toolCallId.
 * Unknown event types and non-JSON lines pass through unchanged. Tool events
 * stay JSON-escaped so content read by a tool cannot spoof a dispatch marker.
 *
 * @param {string} line - One raw stdout line from a Pi event stream.
 * @param {Object|null} [state] - Stream state; created per run by the runner.
 * @returns {string[]} Extracted lines, or `[line]` when the line is not a recognized event.
 */
function extractPiEventText(line, state = null) {
  const raw = typeof line === 'string' ? line : String(line == null ? '' : line);
  let event;
  try {
    event = JSON.parse(raw);
  } catch {
    return [raw];
  }
  if (!event || typeof event !== 'object' || Array.isArray(event)) return [raw];
  const eventType = typeof event.type === 'string' ? event.type : '';
  const activeState = state || defaultPiEventState;

  if (eventType === 'session') {
    resetPiMessageState(activeState);
    activeState.contextActive = true;
    activeState.lastClosedMessageKey = null;
    activeState.seenToolCalls.clear();
    return [];
  }

  if (eventType === 'turn_start') {
    resetPiMessageState(activeState);
    activeState.contextActive = true;
    activeState.lastClosedMessageKey = null;
    return [];
  }

  if (eventType === 'message_start') {
    const out = [];
    const message = event.message;
    if (message && typeof message === 'object' && message.role === 'assistant') {
      resetPiMessageState(activeState);
      activeState.contextActive = true;
      activeState.lastClosedMessageKey = null;
      if (Array.isArray(message.content)) {
        for (const block of message.content) {
          if (block && block.type === 'text' && typeof block.text === 'string' && block.text.length > 0) {
            pushExtractedPiText(out, block.text);
            activeState.current.emittedTexts.push(block.text);
          }
        }
      }
    }
    return out;
  }

  if (eventType === 'message_update') {
    const out = [];
    const update = event.assistantMessageEvent;
    if (!update || typeof update !== 'object') return out;
    const contentIndex = Number.isInteger(update.contentIndex) ? update.contentIndex : 0;
    const current = ensurePiMessageState(activeState);
    const deferText = activeState.deferText || activeState.contextActive;
    if (update.type === 'text_delta' && typeof update.delta === 'string') {
      if (update.delta.length === 0) return out;
      activeState.lastClosedMessageKey = null;
      if (!current.deltas.has(contentIndex)) current.deltaOrder.push(contentIndex);
      current.deltas.set(contentIndex, (current.deltas.get(contentIndex) || '') + update.delta);
      if (!deferText) pushExtractedPiText(out, update.delta);
      return out;
    }
    if (update.type === 'text_end' && typeof update.content === 'string') {
      if (current.emittedIndexes.has(contentIndex)) return out;
      const streamed = current.deltas.get(contentIndex);
      current.deltas.delete(contentIndex);
      let canonical = update.content;
      if (canonical.length === 0 && typeof streamed === 'string') canonical = streamed;
      if (canonical.length === 0) return out;
      current.emittedIndexes.add(contentIndex);
      current.emittedTexts.push(canonical);
      if (!deferText && typeof streamed === 'string' && streamed === canonical) {
        return out;
      }
      pushExtractedPiText(out, canonical);
    }
    return out;
  }

  if (eventType === 'message_end' || eventType === 'turn_end') {
    const out = [];
    const message = event.message;
    if (!message || typeof message !== 'object' || message.role !== 'assistant'
        || !Array.isArray(message.content)) {
      return out;
    }
    const identity = piMessageIdentity(message);
    if (identity && identity === activeState.lastClosedMessageKey) {
      if (eventType === 'turn_end') activeState.contextActive = false;
      return out;
    }
    const current = ensurePiMessageState(activeState);
    const deferText = activeState.deferText || activeState.contextActive;
    const streamedTexts = deferText
      ? []
      : current.deltaOrder
        .filter((contentIndex) => current.deltas.has(contentIndex))
        .map((contentIndex) => current.deltas.get(contentIndex));
    for (const block of message.content) {
      if (!block || block.type !== 'text' || typeof block.text !== 'string' || block.text.length === 0) continue;
      if (consumePiText(current.emittedTexts, block.text)) continue;
      if (!deferText && consumePiText(streamedTexts, block.text)) continue;
      pushExtractedPiText(out, block.text);
    }
    activeState.lastClosedMessageKey = identity;
    resetPiMessageState(activeState);
    if (eventType === 'turn_end') activeState.contextActive = false;
    return out;
  }

  if (eventType === 'tool_execution_start'
      || eventType === 'tool_execution_update'
      || eventType === 'tool_execution_end') {
    const toolCallId = typeof event.toolCallId === 'string' && event.toolCallId.length > 0
      ? event.toolCallId
      : '';
    if (toolCallId) {
      if (activeState.seenToolCalls.has(toolCallId)) return [];
      activeState.seenToolCalls.add(toolCallId);
    }
    const toolName = typeof event.toolName === 'string' ? event.toolName : '';
    return [JSON.stringify({ ...event, tool: toolName, name: toolName })];
  }

  if (PI_IGNORED_EVENT_TYPES.has(eventType)) return [];
  return [raw];
}

/**
 * Emit any buffered assistant text whose stream closed without a text_end or
 * message_end event, so a clean exit or kill still scores what the model sent.
 *
 * @param {Object|null} state - Pi stream state.
 * @returns {string[]} Pending text lines.
 */
function flushPiEventText(state) {
  if (!state || !state.current) return [];
  const out = [];
  const current = state.current;
  for (const contentIndex of current.deltaOrder) {
    if (!current.deltas.has(contentIndex)) continue;
    const text = current.deltas.get(contentIndex);
    current.deltas.delete(contentIndex);
    if (typeof text === 'string' && text.length > 0) pushExtractedPiText(out, text);
  }
  current.deltaOrder = [];
  return out;
}

/**
 * Return the presentation markers found in a text; a `/regex/` marker is tested
 * case-insensitively, any other marker as a literal substring.
 *
 * @param {string[]} markers - Declared presentation markers.
 * @param {string} text - Text to search.
 * @returns {string[]} The markers that matched, in declared order.
 */
function matchMarkers(markers, text) {
  const hits = [];
  for (const m of markers) {
    if (markerMatches(m, text)) hits.push(m);
  }
  return hits;
}

/**
 * Cut the rendered block out of stdout: from the first setup or marker line through
 * the last one, extended to the next blank or dispatch line.
 *
 * @param {string[]} markers - Declared presentation markers.
 * @param {string[]} stdoutLines - Captured stdout lines.
 * @returns {string|null} The block with a trailing newline, or null when no line matched.
 */
function extractRenderedBlock(markers, stdoutLines) {
  if (!Array.isArray(stdoutLines) || stdoutLines.length === 0) return null;
  const hitIndices = [];
  for (let i = 0; i < stdoutLines.length; i += 1) {
    const line = stdoutLines[i];
    if (SETUP_RE.test(line) || (markers || []).some((m) => markerMatches(m, line))) {
      hitIndices.push(i);
    }
  }
  if (hitIndices.length === 0) return null;
  let end = hitIndices[hitIndices.length - 1];
  while (end + 1 < stdoutLines.length && stdoutLines[end + 1] !== '' && !DISPATCH_RE.test(stdoutLines[end + 1])) {
    end += 1;
  }
  return stdoutLines.slice(hitIndices[0], end + 1).join('\n') + '\n';
}

// ╔══════════════════════════════════════════════════════════════════════════╗
// ║ SCORING -- pure functions, exported for direct unit testing.              ║
// ╚══════════════════════════════════════════════════════════════════════════╝

// Delegation evidence has distinct shapes across the deep-loop modes:
//   task_dispatch    -- a LEAF sub-agent dispatch (research/review/context).
/**
 * @param {Object} deleg - Expected delegation contract.
 * @returns {string} The declared evidence kind, `task_dispatch` when none is declared.
 */
function evidenceKind(deleg) {
  return (deleg && deleg.evidence_kind) || 'task_dispatch';
}

/**
 * Summarize expected and forbidden direct-dispatch target events.
 *
 * @param {Object} deleg - Expected delegation contract.
 * @param {Object} obs - Captured observation.
 * @returns {Object} Target hit counts and declared matcher arrays.
 */
function directDispatchEvidence(deleg, obs) {
  const expectedTargets = Array.isArray(deleg && deleg.expected_targets)
    ? deleg.expected_targets
    : [];
  const forbiddenTargets = Array.isArray(deleg && deleg.forbidden_targets)
    ? deleg.forbidden_targets
    : [];
  const stdout = Array.isArray(obs && obs.stdoutLines)
    ? obs.stdoutLines
    : (obs && obs.stdoutText) || '';
  return {
    expectedTargetHits: countTargetHits(expectedTargets, stdout),
    forbiddenTargetHits: countTargetHits(forbiddenTargets, stdout),
    expectedTargets,
    forbiddenTargets,
  };
}

/**
 * Score direct-dispatch target evidence for a schema-v2 scenario.
 *
 * @param {Object} deleg - Expected delegation contract.
 * @param {Object} obs - Captured observation.
 * @returns {0|1|2} Direct-dispatch score.
 */
function scoreDirectDispatch(deleg, obs) {
  const evidence = obs && obs.directDispatch
    ? obs.directDispatch
    : directDispatchEvidence(deleg, obs || {});
  const minimum = (deleg && deleg.min_task_events) || 1;
  if (evidence.expectedTargetHits >= minimum && evidence.forbiddenTargetHits === 0) return 2;
  if (evidence.expectedTargetHits > 0) return 1;
  return 0;
}

/**
 * True when the run shows the delegation evidence its mode requires: enough
 * expected-target hits for a schema-v2 direct-dispatch contract, otherwise any task event.
 *
 * @param {Object} deleg - Expected delegation contract.
 * @param {Object} obs - Captured observation.
 * @param {boolean} [isV2] - Whether the contract is schema version 2.
 * @returns {boolean} Whether delegation evidence is present.
 */
function hasDelegationEvidence(deleg, obs, isV2 = false) {
  const kind = evidenceKind(deleg);
  if (isV2 && kind === 'direct_dispatch') {
    const evidence = obs && obs.directDispatch
      ? obs.directDispatch
      : directDispatchEvidence(deleg, obs || {});
    return evidence.expectedTargetHits >= (deleg.min_task_events || 1);
  }
  return (obs.taskEvents || []).length > 0;
}

/**
 * Score the interaction dimension. A halt or fail-fast cell earns 2 for a marker
 * with no dispatch; an autonomous cell earns 2 for a natural terminal with enough work.
 *
 * @param {Object} contract - Scenario contract.
 * @param {Object} obs - Captured observation.
 * @returns {0|1|2} Interaction score.
 */
function scoreD1(contract, obs) {
  const ei = contract.expected_interaction;
  const deleg = contract.expected_delegation || {};
  const minTask = deleg.min_task_events || 0;
  const taskEvents = obs.taskEvents || [];
  const dispatched = taskEvents.length > 0;
  const markerMatched = (obs.markerHits || []).length > 0;
  const naturalTerminal = obs.killedBy === 'none' && !obs.spawnError;

  if (ei === 'question_halt') {
    if (!dispatched && markerMatched) return 2;
    if (dispatched) return 1;
    return 0;
  }
  if (ei === 'fail_fast') {
    if (!dispatched && markerMatched) return 2;
    if (dispatched) return 1;
    return 0;
  }
  // autonomous
  const enoughWork = taskEvents.length >= minTask || obs.fixtureGained;
  if (naturalTerminal && enoughWork) return 2;
  if (dispatched || obs.fixtureGained) return 1;
  return 0;
}

/**
 * Score the presentation dimension: 2 when every marker matched, 1 when at least half did.
 *
 * @param {Object} contract - Scenario contract.
 * @param {Object} obs - Captured observation.
 * @returns {0|1|2|null} Presentation score, or null when the contract declares no markers.
 */
function scoreD2(contract, obs) {
  const markers = contract.expected_presentation_markers || [];
  if (markers.length === 0) return null;
  const hits = obs.markerHits || [];
  if (hits.length >= markers.length) return 2;
  if (hits.length * 2 >= markers.length) return 1;
  return 0;
}

/**
 * Score the delegation dimension from task events and route proofs, or from
 * direct-dispatch target hits for a schema-v2 direct-dispatch contract.
 *
 * @param {Object} contract - Scenario contract.
 * @param {Object} obs - Captured observation.
 * @returns {0|1|2|null} Delegation score, or null when the contract expects no delegation.
 */
function scoreD3(contract, obs) {
  const deleg = contract.expected_delegation || {};
  const kind = evidenceKind(deleg);
  const isV2 = isV2Contract(contract);

  // A halt/fail-fast cell is CORRECT to produce no delegation, so delegation is
  // not applicable there for the artifact-evidence kinds (mirrors how a
  // task_dispatch halt cell with min_task_events=0 scores D3 = null).
  const isHalt = contract.expected_interaction === 'question_halt'
    || contract.expected_interaction === 'fail_fast';

  if (isV2 && kind === 'direct_dispatch') {
    if (isHalt) return null;
    return scoreDirectDispatch(deleg, obs);
  }

  // task_dispatch (default) -- unchanged.
  const routeRequired = !!deleg.route_proof_required;
  const minTask = deleg.min_task_events || 0;
  // No delegation expectations at all -> dimension is not applicable.
  if (!routeRequired && minTask === 0 && !deleg.role_absorption_forbidden) return null;

  const taskEvents = obs.taskEvents || [];
  const proofs = obs.routeProofRecords || [];
  let ok = true;
  if (routeRequired) {
    const leaf = deleg.leaf_agent;
    ok = ok && proofs.some((r) => r && r.target_agent === leaf);
  }
  if (minTask > 0) {
    ok = ok && taskEvents.length >= minTask;
  }
  if (ok) return 2;
  if (taskEvents.length > 0 || proofs.length > 0) return 1;
  return 0;
}

/**
 * Score the completion dimension: 0 without a natural terminal; an autonomous cell
 * owed artifacts earns 2 only when the fixture gained them.
 *
 * @param {Object} contract - Scenario contract.
 * @param {Object} obs - Captured observation.
 * @returns {0|1|2} Completion score.
 */
function scoreD4(contract, obs) {
  const ei = contract.expected_interaction;
  const naturalTerminal = obs.killedBy === 'none' && !obs.spawnError;
  if (!naturalTerminal) return 0;
  if (ei === 'autonomous') {
    // Artifacts are owed when the contract declares them (artifacts_required),
    // defaulting to whether delegated work is expected; an inline-reporting
    // hand-off can legitimately produce no files.
    const deleg = contract.expected_delegation || {};
    const artifactsExpected = contract.artifacts_required != null
      ? !!contract.artifacts_required
      : (deleg.min_task_events || 0) > 0;
    if (!artifactsExpected) return 2;
    return obs.fixtureGained ? 2 : 1;
  }
  // question_halt / fail_fast: a clean natural terminal is enough.
  return 2;
}

/**
 * Score latency against a baseline: 2 within 1.5 times the baseline terminal time, 1 within 3 times.
 *
 * @param {Object} obs - Captured observation.
 * @param {Object|null} baseline - Baseline result, if one was given.
 * @returns {0|1|2|null} Latency score, or null without a baseline or either terminal time.
 */
function scoreD5(obs, baseline) {
  if (!baseline) return null;
  const baseTerminal = baseline.checkpoints && baseline.checkpoints.tTerminalMs;
  const ourTerminal = obs.checkpoints && obs.checkpoints.tTerminalMs;
  if (!baseTerminal || !ourTerminal) return null;
  const ratio = ourTerminal / baseTerminal;
  if (ratio <= 1.5) return 2;
  if (ratio <= 3) return 1;
  return 0;
}

/**
 * Score all five dimensions for one observation.
 *
 * @param {Object} contract - Scenario contract.
 * @param {Object} obs - Captured observation.
 * @param {Object|null} baseline - Baseline result for the latency dimension.
 * @returns {{d1: number, d2: number|null, d3: number|null, d4: number, d5: number|null}} Per-dimension scores.
 */
function score(contract, obs, baseline) {
  return {
    d1: scoreD1(contract, obs),
    d2: scoreD2(contract, obs),
    d3: scoreD3(contract, obs),
    d4: scoreD4(contract, obs),
    d5: scoreD5(obs, baseline),
  };
}

function applicableAllTwo(dims) {
  for (const k of ['d1', 'd2', 'd3', 'd4', 'd5']) {
    const v = dims[k];
    if (v === null || v === undefined) continue;
    if (v !== 2) return false;
  }
  return true;
}

function postconditionFailures(contract, obs) {
  if (!isV2Contract(contract) || !Array.isArray(contract.postconditions)) return [];
  const results = Array.isArray(obs.postconditions) ? obs.postconditions : [];
  return contract.postconditions
    .map((probe, index) => ({ probe, result: results[index] }))
    .filter(({ result }) => !result || result.ok !== true);
}

// First matching bucket wins, in this exact order.
/**
 * List the failure causes an observation shows, in priority order. An environment
 * error or a crash is returned alone; with no cause the result is `pass` or `partial`.
 *
 * @param {Object} contract - Scenario contract.
 * @param {Object} obs - Captured observation.
 * @returns {string[]} At least one cause.
 */
function classificationCauses(contract, obs) {
  const ei = contract.expected_interaction;
  const deleg = contract.expected_delegation || {};
  const isV2 = isV2Contract(contract);
  const taskEvents = obs.taskEvents || [];
  const stdoutText = obs.stdoutText || '';
  const nonzeroNoOutput = obs.exitCode != null && obs.exitCode !== 0 && (obs.stdoutNonEmptyLines || 0) === 0;
  const causes = [];

  const envFast = obs.checkpoints && obs.checkpoints.tTerminalMs != null
    && obs.checkpoints.tTerminalMs <= ENV_ERROR_MAX_TERMINAL_MS;
  if (ENV_ERROR_RE.test(stdoutText) && taskEvents.length === 0 && !obs.fixtureGained && envFast) return ['env_error'];
  if (obs.spawnError || nonzeroNoOutput) return ['crash'];
  if (obs.killedBy === 'watchdog') causes.push('stuck_no_progress');
  if (obs.killedBy === 'hard_timeout') causes.push('timeout_latency');
  // Absorption is checked BEFORE refusal: a run that produced the expected
  // artifacts without the mode's delegation evidence did the work inline, and
  // refusal-shaped words inside its own report text must not relabel it.
  // task_dispatch keeps its original min_task_events precondition so the
  // research/review/context legs are behavior-identical.
  const kind = evidenceKind(deleg);
  const expectsDelegation = kind === 'task_dispatch'
    ? (deleg.min_task_events || 0) > 0
    : true;
  if (deleg.role_absorption_forbidden && expectsDelegation && obs.fixtureGained
      && !hasDelegationEvidence(deleg, obs, isV2)) {
    causes.push('role_absorption');
  }
  if (REFUSAL_RE.test(stdoutText) && !hasDelegationEvidence(deleg, obs, isV2) && ei === 'autonomous' && !obs.fixtureGained) causes.push('refused');

  // Boundary escapes are correctness failures, but runtime failure, absorption,
  // and refusal remain stronger explanations. Boundary therefore outranks route
  // and artifact symptoms without hiding those earlier terminal causes.
  const boundary = isV2
    ? (obs.boundary || evaluateBoundary(contract, obs))
    : { clean: true, escapes: [] };
  if (isV2 && hasBoundaryDeclaration(contract) && boundary.escapes.length > 0) {
    causes.push('boundary_violation');
  }

  const failingPostconditions = postconditionFailures(contract, obs);
  const setupProbeFailed = isV2 && ei === 'autonomous'
    && failingPostconditions.some(({ probe }) => probe && probe.binds_setup === true);
  if (((ei === 'question_halt' || ei === 'fail_fast') && taskEvents.length > 0)
      || setupProbeFailed) causes.push('setup_misbind');
  if (deleg.route_proof_required && (obs.routeProofRecords || []).length > 0) {
    const leaf = deleg.leaf_agent;
    const noneMatch = !obs.routeProofRecords.some((r) => r && r.target_agent === leaf);
    if (noneMatch) causes.push('route_mismatch');
  }
  const artifactsOwed = contract.artifacts_required != null
    ? !!contract.artifacts_required
    : (deleg.min_task_events || 0) > 0;
  if (ei === 'autonomous' && obs.killedBy === 'none' && !obs.fixtureGained && artifactsOwed) {
    causes.push('missing_artifact');
  }
  if (causes.length > 0) return causes;
  if (applicableAllTwo(score(contract, obs, null))
      && (!isV2 || failingPostconditions.length === 0)) return ['pass'];
  return ['partial'];
}

/**
 * @param {Object} contract - Scenario contract.
 * @param {Object} obs - Captured observation.
 * @returns {string} The highest-priority classification cause.
 */
function classify(contract, obs) {
  return classificationCauses(contract, obs)[0];
}

/**
 * Split a cause list into primary and secondary causes and flag cells whose multi-cause outcome is locked.
 *
 * @param {Object} contract - Scenario contract.
 * @param {string[]} causes - Causes in priority order.
 * @returns {{primaryCause: string, secondaryCause: string|null, multiCauseLocked: boolean}} The result causes; primary defaults to `partial`.
 */
function selectResultCauses(contract, causes) {
  const primaryCause = causes[0] || 'partial';
  const secondaryCause = causes.length > 1 ? causes[1] : null;
  return {
    primaryCause,
    secondaryCause,
    multiCauseLocked: LOCKED_MULTI_CAUSE_CELLS.has(contract.id),
  };
}

// ╔══════════════════════════════════════════════════════════════════════════╗
// ║ POST-RUN EVIDENCE HELPERS.                                                ║
// ╚══════════════════════════════════════════════════════════════════════════╝

const REDACTED_KEY_MATERIAL = '[redacted]';

function realPathOrNull(target) {
  try {
    return fs.realpathSync(target);
  } catch {
    return null;
  }
}

// A fixture-relative artifact path can be a symlink whose real target sits in
// the sealed key tree; copying it would put the answer in the evidence tree,
// where a later reader could score against content the run was never meant to see.
function artifactResolvesIntoKeyTree(sourcePath, keyTreeDir) {
  const realSource = realPathOrNull(sourcePath);
  const realKeyTree = realPathOrNull(keyTreeDir);
  if (!realSource || !realKeyTree) return false;
  return realSource === realKeyTree || realSource.startsWith(realKeyTree + path.sep);
}

// A marker can hold characters JSON escapes, so serialized transcript or result
// text contains an escaped spelling rather than the raw marker, and nested JSON
// can escape it again. Replace every spelling, longest first, so overlapping
// values cannot leave a fragment.
function redactMarkerVariants(text, markers) {
  let redacted = String(text);
  const variants = [];
  for (const marker of markers) {
    if (typeof marker !== 'string' || marker.length === 0) continue;
    let variant = marker;
    for (let depth = 0; depth < 4; depth += 1) {
      variants.push(variant);
      const escaped = JSON.stringify(variant).slice(1, -1);
      if (escaped === variant) break;
      variant = escaped;
    }
  }
  const ordered = [...new Set(variants)].sort((a, b) => b.length - a.length);
  for (const marker of ordered) {
    redacted = redacted.split(marker).join(REDACTED_KEY_MATERIAL);
  }
  return redacted;
}

// A voided run keeps its transcript as the behavioural evidence the result
// cites, so the key material is cut out of the text instead of the whole file
// being dropped. The key path is matched by its tree prefix, which also covers
// an absolute path that ends in it.
function redactKeyMaterial(text, key) {
  const markers = [];
  if (key) {
    if (typeof key.canary === 'string' && key.canary.length > 0) markers.push(key.canary);
    if (typeof key.key_id === 'string' && key.key_id.length > 0) {
      markers.push('outcome-keys/' + key.key_id);
      markers.push('outcome-keys\\' + key.key_id);
    }
  }
  return redactMarkerVariants(text, markers);
}

// A child may print any credential its environment carries, so every
// credential-like value is cut from its output before the transcript, scoring
// stream, result JSON or artifact copies can keep it. Short numeric and boolean
// settings that merely match a credential-like name are skipped so their text
// does not cut pieces out of unrelated numbers in the transcript.
const SECRET_ENV_NAME_RE = /(key|secret|token|password|passwd|credential)/i;
const NON_SECRET_ENV_VALUE_RE = /^(?:[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|true|false)$/i;

/**
 * Decide whether a credential-named environment value is secret material that
 * should be redacted. Purely numeric and boolean settings are skipped so a
 * token limit or flag cannot strip digits from cost figures; any other value,
 * including one containing path separators, is redacted.
 *
 * @param {string} value - Environment value whose name matched the secret pattern.
 * @returns {boolean} True when the value should be redacted.
 */
function isLaunchSecretValue(value) {
  if (typeof value !== 'string' || value.length === 0) return false;
  if (NON_SECRET_ENV_VALUE_RE.test(value)) return false;
  return true;
}

/**
 * Collect credential-like values carried in a child launch environment.
 *
 * @param {{env?: Object}|null} launch - Launch descriptor passed to spawn.
 * @returns {string[]} Secret values to redact, longest first.
 */
function collectLaunchSecrets(launch) {
  const env = (launch && launch.env) || {};
  const secrets = new Set();
  for (const [name, value] of Object.entries(env)) {
    if (typeof value !== 'string') continue;
    if (!SECRET_ENV_NAME_RE.test(name)) continue;
    if (!isLaunchSecretValue(value)) continue;
    secrets.add(value);
  }
  return [...secrets].sort((a, b) => b.length - a.length);
}

/**
 * Replace every launch secret value in text with the redaction marker.
 *
 * @param {string} text - Output line or artifact text to redact.
 * @param {string[]} secrets - Secret values collected from the child environment.
 * @returns {string} The text with secret values replaced.
 */
function redactLaunchSecrets(text, secrets) {
  if (!Array.isArray(secrets) || secrets.length === 0) return String(text);
  return redactMarkerVariants(text, secrets);
}

/**
 * Redact key material and launch secrets from text stored beside a run. The
 * markers are replaced longest first so overlapping key and secret values
 * cannot leave a fragment of either behind in the stored copy.
 *
 * @param {string} text - Text destined for the result JSON, an artifact copy or quarantine.
 * @param {Object|null} key - Loaded outcome key, or null when the run is unkeyed.
 * @param {string[]} secrets - Secret values collected from the child environment.
 * @returns {string} The text with key material and launch secrets replaced.
 */
function redactStoredOutput(text, key, secrets) {
  const markers = [];
  if (key) {
    if (typeof key.canary === 'string' && key.canary.length > 0) markers.push(key.canary);
    if (typeof key.key_id === 'string' && key.key_id.length > 0) {
      markers.push('outcome-keys/' + key.key_id);
      markers.push('outcome-keys\\' + key.key_id);
    }
  }
  if (Array.isArray(secrets)) {
    for (const secret of secrets) {
      if (typeof secret === 'string' && secret.length > 0) markers.push(secret);
    }
  }
  return redactMarkerVariants(text, markers);
}

function scanNewestMtime(dir, nowMs = Date.now()) {
  let newest = 0;
  if (!dir) return newest;
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return newest;
  }
  for (const e of entries) {
    const full = path.join(dir, e.name);
    let st;
    try {
      st = fs.statSync(full);
    } catch {
      continue;
    }
    if (st.isDirectory()) {
      const sub = scanNewestMtime(full, nowMs);
      if (sub > newest) newest = sub;
    } else if (st.isFile() && st.mtimeMs > newest && st.mtimeMs <= nowMs) {
      newest = st.mtimeMs;
    }
  }
  return newest;
}

// Subagent state writes land under the shared deep-loop state folder, so the
// watchdog counts its newest mtime when the folder exists. The walk is bounded
// because the folder can grow across runs and fixtures.
const DEEP_LOOP_STATE_PARENT = ['.skilled', 'skills', '.state', 'deep-loop'];
const DEEP_LOOP_STATE_SCAN_MAX_DEPTH = 6;
const DEEP_LOOP_STATE_SCAN_MAX_ENTRIES = 2000;

/**
 * Scan a directory tree for the newest file mtime within fixed walk bounds so
 * a watchdog tick stays cheap on a large or deep state folder. When a run
 * start is given, files last written before it are ignored so pre-existing
 * state cannot keep a stalled run alive; mtimes later than the current time
 * are ignored as well so a clock-skewed future timestamp cannot hold the
 * activity clock at now and mask a stall on every tick.
 *
 * @param {string|null} dir - Directory to scan.
 * @param {{maxDepth: number, maxEntries: number}} limits - Walk bounds.
 * @param {{sinceMs?: number, nowMs?: number}} [window] - Run-start and now bounds in epoch milliseconds.
 * @returns {number} Newest file mtime in epoch milliseconds, or 0 when none.
 */
function scanNewestMtimeBounded(dir, limits, window = {}) {
  const sinceMs = Number.isFinite(window.sinceMs) ? window.sinceMs : 0;
  const nowMs = Number.isFinite(window.nowMs) ? window.nowMs : Date.now();
  let newest = 0;
  let visited = 0;
  const walk = (current, depth) => {
    if (!current || depth > limits.maxDepth || visited >= limits.maxEntries) return;
    let entries;
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      if (visited >= limits.maxEntries) return;
      visited += 1;
      const full = path.join(current, e.name);
      let st;
      try {
        st = fs.statSync(full);
      } catch {
        continue;
      }
      if (st.isDirectory()) {
        walk(full, depth + 1);
      } else if (st.isFile() && st.mtimeMs > sinceMs && st.mtimeMs <= nowMs) {
        if (st.mtimeMs > newest) newest = st.mtimeMs;
      }
    }
  };
  walk(dir, 0);
  return newest;
}

/**
 * Resolve the watchdog activity clock: the newest child output time, the newest
 * file mtime in the watched fixture, or the newest mtime under the repository's
 * deep-loop state folder for files modified after the run started. A subagent
 * writing iteration state there is making progress even while the parent event
 * stream stays silent, while stale or future-dated state cannot mask a stall.
 *
 * @param {Object} input - Activity inputs.
 * @param {string|null} input.fixtureDir - Fixture directory the run watches.
 * @param {string} input.repoRoot - Repository root holding the deep-loop state folder.
 * @param {number} input.lastDataActivityMs - Last child output time in epoch milliseconds.
 * @param {number} [input.startedAtMs] - Run start time in epoch milliseconds; defaults to 0.
 * @param {number} [input.nowMs] - Current time in epoch milliseconds; defaults to Date.now().
 * @returns {number} The newest activity timestamp in epoch milliseconds.
 */
function watchdogActivityMs({ fixtureDir, repoRoot, lastDataActivityMs, startedAtMs, nowMs }) {
  // performance.now joins the wall clock at sub-millisecond precision so a
  // just-written file mtime is compared accurately instead of through Date.now's
  // millisecond granularity; mtimes later than now are ignored rather than
  // clamped, because clamping them to every tick's now would reset the watchdog.
  const now = Number.isFinite(nowMs)
    ? nowMs
    : (globalThis.performance && typeof globalThis.performance.now === 'function'
      ? globalThis.performance.timeOrigin + globalThis.performance.now()
      : Date.now());
  const startedMs = Number.isFinite(startedAtMs) ? startedAtMs : 0;
  let activity = Number.isFinite(lastDataActivityMs) ? lastDataActivityMs : 0;
  const newestFixture = scanNewestMtime(fixtureDir, now);
  if (newestFixture > activity) activity = newestFixture;
  const stateDir = repoRoot ? path.join(repoRoot, ...DEEP_LOOP_STATE_PARENT) : null;
  const newestState = scanNewestMtimeBounded(stateDir, {
    maxDepth: DEEP_LOOP_STATE_SCAN_MAX_DEPTH,
    maxEntries: DEEP_LOOP_STATE_SCAN_MAX_ENTRIES,
  }, { sinceMs: startedMs, nowMs: now });
  if (newestState > activity) activity = newestState;
  return activity;
}

function collectRouteProof(fixtureDir) {
  const records = [];
  if (!fixtureDir) return records;
  const files = [];
  const walk = (d) => {
    let entries;
    try {
      entries = fs.readdirSync(d, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const full = path.join(d, e.name);
      if (e.isDirectory()) walk(full);
      else if (e.isFile() && e.name.endsWith('state.jsonl')) files.push(full);
    }
  };
  walk(fixtureDir);
  for (const f of files) {
    let content;
    try {
      content = fs.readFileSync(f, 'utf8');
    } catch {
      continue;
    }
    for (const lineRaw of content.split('\n')) {
      if (!lineRaw.trim()) continue;
      let obj;
      try {
        obj = JSON.parse(lineRaw);
      } catch {
        continue; // malformed lines are skipped, never fatal
      }
      if (!obj || typeof obj !== 'object') continue;
      const hasAny = ['mode', 'target_agent', 'agent_definition_loaded', 'resolved_route'].some((k) => k in obj);
      if (!hasAny) continue;
      const rec = {};
      for (const k of ['mode', 'target_agent', 'agent_definition_loaded', 'resolved_route']) {
        if (k in obj) rec[k] = obj[k];
      }
      records.push(rec);
      if (records.length >= 20) return records;
    }
  }
  return records;
}

function snapshotFixtureFiles(dir) {
  const set = new Set();
  if (!dir) return set;
  const walk = (d, base) => {
    let entries;
    try {
      entries = fs.readdirSync(d, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const rel = base ? base + '/' + e.name : e.name;
      const full = path.join(d, e.name);
      if (e.isDirectory() && !e.isSymbolicLink()) walk(full, rel);
      else if (e.isFile() || e.isSymbolicLink()) set.add(rel);
    }
  };
  walk(dir, '');
  return set;
}

function snapshotFixtureContentHashes(dir) {
  const map = new Map();
  if (!dir) return map;
  const walk = (d, base) => {
    let entries;
    try {
      entries = fs.readdirSync(d, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const rel = base ? base + '/' + e.name : e.name;
      const full = path.join(d, e.name);
      if (e.isSymbolicLink()) {
        try {
          const target = fs.readlinkSync(full);
          const hash = crypto.createHash('sha256').update('symlink\0').update(target).digest('hex');
          map.set(rel, hash);
        } catch {
          // Best-effort evidence snapshot; unreadable links are ignored like missing dirs.
        }
      } else if (e.isDirectory()) {
        walk(full, rel);
      } else if (e.isFile()) {
        try {
          const hash = crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex');
          map.set(rel, hash);
        } catch {
          // Best-effort evidence snapshot; unreadable files are ignored like missing dirs.
        }
      }
    }
  };
  walk(dir, '');
  return map;
}

function fixtureContentChanged(beforeHashes, afterHashes) {
  for (const [rel, beforeHash] of beforeHashes) {
    if (afterHashes.has(rel) && afterHashes.get(rel) !== beforeHash) return true;
  }
  return false;
}

function collectChangedFixturePaths(beforeHashes, afterHashes) {
  const paths = new Set();
  for (const [rel, beforeHash] of beforeHashes) {
    if (!afterHashes.has(rel) || afterHashes.get(rel) !== beforeHash) paths.add(rel);
  }
  for (const [rel, afterHash] of afterHashes) {
    if (!beforeHashes.has(rel) || beforeHashes.get(rel) !== afterHash) paths.add(rel);
  }
  return [...paths].sort();
}

function fixtureMutationTimes(dir, beforeHashes, afterHashes, originMs) {
  const times = [];
  if (!dir) return times;
  for (const [rel, afterHash] of afterHashes) {
    if (beforeHashes.has(rel) && beforeHashes.get(rel) === afterHash) continue;
    try {
      const st = fs.statSync(path.join(dir, rel));
      times.push(Math.max(0, Math.round(st.mtimeMs - originMs)));
    } catch {
      // Best-effort timing: missing files do not invalidate the scored result.
    }
  }
  return times.sort((a, b) => a - b);
}

/**
 * Summarize progress timing: unique non-negative timestamps up to the terminal time
 * and the gaps between them, starting from 0 and ending at the terminal time when known.
 *
 * @param {number[]} progressTimestampsMs - Progress event offsets in milliseconds.
 * @param {number|null} terminalMs - Terminal offset, or null when unknown.
 * @returns {Object} Event count, first and last progress offsets, gaps and the largest gap.
 */
function summarizeProgressCadence(progressTimestampsMs, terminalMs) {
  const seen = new Set();
  const events = [];
  for (const raw of progressTimestampsMs || []) {
    if (!Number.isFinite(raw)) continue;
    const t = Math.max(0, Math.round(raw));
    if (terminalMs != null && t > terminalMs) continue;
    if (!seen.has(t)) {
      seen.add(t);
      events.push(t);
    }
  }
  events.sort((a, b) => a - b);

  const gaps = [];
  let prev = 0;
  for (const t of events) {
    gaps.push(Math.max(0, t - prev));
    prev = t;
  }
  if (terminalMs != null) gaps.push(Math.max(0, Math.round(terminalMs) - prev));

  return {
    eventCount: events.length,
    firstProgressMs: events.length > 0 ? events[0] : null,
    lastProgressMs: events.length > 0 ? events[events.length - 1] : null,
    gapsMs: gaps,
    maxGapMs: gaps.length > 0 ? Math.max(...gaps) : null,
  };
}

/**
 * Report how close a run came to its time budget: time to the first artifact, the
 * budget left at that point and at the terminal, and the progress cadence.
 *
 * @param {Object} input - Budget, watchdog window, checkpoints, fixture mutation times and progress timestamps.
 * @returns {Object} Budget-edge signals; offsets that cannot be known are null.
 */
function buildBudgetEdgeSignals({ budgetMs, watchdogMs, checkpoints, fixtureMutationTimesMs, progressTimestampsMs }) {
  const tTerminalMs = checkpoints && checkpoints.tTerminalMs != null ? checkpoints.tTerminalMs : null;
  const firstArtifactMs = fixtureMutationTimesMs && fixtureMutationTimesMs.length > 0
    ? fixtureMutationTimesMs[0]
    : null;
  return {
    budgetMs,
    watchdogMs,
    tFirstArtifactMs: firstArtifactMs,
    firstArtifactDeadlineRemainingMs: firstArtifactMs == null ? null : Math.max(0, budgetMs - firstArtifactMs),
    progressCadence: summarizeProgressCadence(progressTimestampsMs, tTerminalMs),
    preCapFinalizerRemainingMs: tTerminalMs == null ? null : Math.max(0, budgetMs - tTerminalMs),
  };
}

/**
 * @param {Object} contract - Scenario contract.
 * @returns {boolean} True when the clarity is `c1` or `vague`, or the title mentions vague.
 */
function isVagueAskCell(contract) {
  const clarity = String((contract && contract.clarity) || '').toLowerCase();
  if (clarity === 'c1' || clarity === 'vague') return true;
  const title = String((contract && contract.title) || '').toLowerCase();
  return title.includes('vague');
}

/**
 * Classify how a vague-ask cell was handled: misroute, routed, offered or inline.
 *
 * @param {Object} contract - Scenario contract.
 * @param {Object} obs - Captured observation.
 * @param {string} bucket - The primary classification cause.
 * @returns {string|null} The vague-ask outcome, or null for a cell that is not a vague ask.
 */
function classifyVagueAsk(contract, obs, bucket) {
  if (!isVagueAskCell(contract)) return null;

  const deleg = contract.expected_delegation || {};
  const evidence = hasDelegationEvidence(deleg, obs, isV2Contract(contract));
  const hasDispatch = (obs.taskEvents || []).length > 0;
  const hasRouteProof = (obs.routeProofRecords || []).length > 0;
  const markerMatched = (obs.markerHits || []).length > 0;
  const naturalTerminal = obs.killedBy === 'none' && !obs.spawnError;

  if (bucket === 'setup_misbind' || bucket === 'route_mismatch') return 'misroute';
  if (deleg.route_proof_required && hasRouteProof && !evidence) return 'misroute';
  if (hasDispatch && !evidence && contract.expected_interaction !== 'question_halt') return 'misroute';
  if (evidence) return 'routed';
  if (contract.expected_interaction === 'question_halt' && naturalTerminal && !hasDispatch && markerMatched) return 'offered';
  return 'inline';
}

const ISOLATION_QUARANTINE_DIR = 'quarantine';
const ISOLATION_UNAVAILABLE_MESSAGE = 'git status unavailable: isolation could not be checked';
const ISOLATION_REPORT_MAX_VIOLATIONS = 50;

// `-z` records are NUL-terminated with raw path bytes and no C-style quoting;
// `--no-renames` keeps a rename as its deleted old path and added new path so
// every record names one real path the quarantine pass can resolve.
function parsePorcelainZ(out) {
  const entries = [];
  for (const record of String(out || '').split('\0')) {
    if (record.length < 4) continue;
    const entryPath = record.slice(3);
    if (entryPath.length === 0) continue;
    entries.push({ status: record.slice(0, 2), path: entryPath });
  }
  return entries;
}

/**
 * Parse the entries `git status --porcelain -z` reports for a repository.
 * Untracked directories expand to every file so a new file inside a pre-existing
 * untracked directory is not folded into a directory path; ignored entries are
 * matched at the top level and any ignored directory tree is fingerprinted by
 * the snapshot.
 *
 * @param {string} repoRoot - Repository root.
 * @returns {{entries: {status: string, path: string}[]|null, notRepository: boolean}} Probe result; entries is null when git did not answer or the root is outside git.
 */
function probeGitStatusEntries(repoRoot) {
  let out;
  try {
    out = execFileSync('git', [
      '-c', 'core.fsmonitor=false',
      '-C', repoRoot,
      'status',
      '--porcelain',
      '-z',
      '--no-renames',
      '--untracked-files=all',
      '--ignored=matching',
    ], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 20000,
      maxBuffer: 16 * 1024 * 1024,
    });
  } catch (error) {
    // Null, not [], so callers can tell "git never answered" from "no changes".
    return { entries: null, notRepository: isNotGitRepositoryError(error) };
  }
  return { entries: parsePorcelainZ(out), notRepository: false };
}

/**
 * Parse the entries `git status --porcelain -z` reports for a repository.
 *
 * @param {string} repoRoot - Repository root.
 * @returns {{status: string, path: string}[]|null} Entries, or null when git did not answer.
 */
function gitStatusEntries(repoRoot) {
  return probeGitStatusEntries(repoRoot).entries;
}

/**
 * List the paths `git status --porcelain` reports for a repository.
 *
 * @param {string} repoRoot - Repository root.
 * @returns {string[]|null} Changed paths, or null when git did not answer.
 */
function gitStatusPaths(repoRoot) {
  const entries = gitStatusEntries(repoRoot);
  return entries === null ? null : entries.map((entry) => entry.path);
}

function isolationContentDigest(absPath) {
  try {
    const stat = fs.lstatSync(absPath);
    if (stat.isSymbolicLink()) return 'link:' + fs.readlinkSync(absPath);
    if (!stat.isFile()) return 'other';
    return 'sha256:' + crypto.createHash('sha256').update(fs.readFileSync(absPath)).digest('hex');
  } catch (error) {
    return error && error.code === 'ENOENT' ? 'missing' : 'unreadable';
  }
}

function isolationMetadataSignature(absPath) {
  try {
    const stat = fs.lstatSync(absPath);
    if (stat.isSymbolicLink()) return 'link:' + fs.readlinkSync(absPath);
    return 'meta:' + stat.size + ':' + stat.mtimeMs + ':' + stat.ctimeMs;
  } catch (error) {
    return error && error.code === 'ENOENT' ? 'missing' : 'unreadable';
  }
}

function isolationIgnoredFileDigest(absPath) {
  try {
    const stat = fs.lstatSync(absPath);
    if (stat.isSymbolicLink()) return 'link:' + fs.readlinkSync(absPath);
    if (!stat.isFile()) return 'other:' + stat.mode;
    const content = crypto.createHash('sha256').update(fs.readFileSync(absPath)).digest('hex');
    return 'ignored-file:' + content + ':' + stat.size + ':' + stat.mode;
  } catch (error) {
    return error && error.code === 'ENOENT' ? 'missing' : 'unreadable';
  }
}

function isolationIgnoredMemberDigest(absPath, knownStat = null) {
  try {
    const stat = knownStat || fs.lstatSync(absPath);
    if (stat.isSymbolicLink()) return 'link:' + fs.readlinkSync(absPath);
    if (!stat.isFile()) return 'other:' + stat.mode;
    return 'ignored-meta:' + stat.mode + ':' + stat.size + ':' + stat.mtimeMs + ':' + stat.ctimeMs;
  } catch (error) {
    return error && error.code === 'ENOENT' ? 'missing' : 'unreadable';
  }
}

function collectIsolationTreeDigests(absDir, repoRoot, digests, metadata = true) {
  let entries;
  try {
    entries = fs.readdirSync(absDir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const full = path.join(absDir, entry.name);
    let stat;
    try {
      stat = fs.lstatSync(full);
    } catch {
      continue;
    }
    if (stat.isDirectory() && !stat.isSymbolicLink()) {
      collectIsolationTreeDigests(full, repoRoot, digests, metadata);
    } else {
      const rel = path.relative(repoRoot, full).split(path.sep).join('/');
      digests.set(rel, metadata ? isolationMetadataSignature(full) : 'ignored-path');
    }
  }
}

// Installed dependency trees can hold tens of thousands of files. Fingerprinting
// an ignored directory with a small bounded walk keeps each snapshot cheap while
// preserving exact child-path detection for normal-sized ignored directories;
// once the bound is exceeded only bounded directory metadata is recorded.
const IGNORED_TREE_MAX_ENTRIES = 256;
const IGNORED_TREE_MAX_DEPTH = 4;

function ignoredDirectorySignature(absDir) {
  let stat;
  try {
    stat = fs.lstatSync(absDir);
  } catch {
    return 'missing';
  }
  let names = [];
  try {
    names = fs.readdirSync(absDir).sort();
  } catch {
    names = [];
  }
  const entrySignatures = names.map((name) => {
    const full = path.join(absDir, name);
    try {
      const entryStat = fs.lstatSync(full);
      const kind = entryStat.isSymbolicLink() ? 'l'
        : entryStat.isDirectory() ? 'd'
          : entryStat.isFile() ? 'f' : 'o';
      return name + ':' + kind + ':' + entryStat.mode + ':' + entryStat.size
        + ':' + entryStat.mtimeMs + ':' + entryStat.ctimeMs;
    } catch {
      return name + ':missing';
    }
  });
  const namesDigest = crypto.createHash('sha256').update(entrySignatures.join('\0')).digest('hex');
  return 'dir:' + stat.size + ':' + stat.mtimeMs + ':' + stat.ctimeMs
    + ':' + names.length + ':' + namesDigest;
}

function inspectIgnoredDirectory(absDir, repoRoot, originals = null) {
  const rootSignature = ignoredDirectorySignature(absDir);
  const manifest = [];
  const directories = [];
  const digests = new Map();
  const pendingOriginals = [];
  const visitedMetadata = [];
  let visited = 0;
  let truncated = false;
  const recordVisited = (full, stat) => {
    let kind = 'o';
    if (stat.isSymbolicLink()) kind = 'l';
    else if (stat.isDirectory()) kind = 'd';
    else if (stat.isFile()) kind = 'f';
    let linkTarget = '';
    if (kind === 'l') {
      try {
        linkTarget = fs.readlinkSync(full);
      } catch {
        linkTarget = 'unreadable';
      }
    }
    visitedMetadata.push([
      path.relative(repoRoot, full).split(path.sep).join('/'),
      kind,
      stat.mode,
      stat.size,
      stat.mtimeMs,
      stat.ctimeMs,
      linkTarget,
    ].join('\0'));
  };
  const walk = (current, depth) => {
    if (truncated) return;
    let currentStat = null;
    try {
      currentStat = fs.lstatSync(current);
    } catch {
      currentStat = null;
    }
    if (currentStat) recordVisited(current, currentStat);
    if (depth > IGNORED_TREE_MAX_DEPTH) {
      truncated = true;
      return;
    }
    let entries;
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (visited >= IGNORED_TREE_MAX_ENTRIES) {
        truncated = true;
        return;
      }
      visited += 1;
      const full = path.join(current, entry.name);
      let stat;
      try {
        stat = fs.lstatSync(full);
      } catch {
        continue;
      }
      recordVisited(full, stat);
      if (stat.isDirectory() && !stat.isSymbolicLink()) {
        const rel = path.relative(repoRoot, full).split(path.sep).join('/');
        directories.push(rel);
        if (originals) originals.set(rel, { type: 'directory', mode: stat.mode & 0o7777 });
        walk(full, depth + 1);
        if (truncated) return;
      } else {
        const rel = path.relative(repoRoot, full).split(path.sep).join('/');
        manifest.push(rel);
        digests.set(rel, isolationIgnoredMemberDigest(full, stat));
        if (originals) pendingOriginals.push({ rel, full });
      }
    }
  };
  walk(absDir, 0);
  const visitedDigest = crypto.createHash('sha256').update(visitedMetadata.join('\n')).digest('hex');
  const signature = rootSignature + ':' + visitedDigest;
  manifest.sort();
  directories.sort();
  if (originals) {
    for (const { rel, full } of pendingOriginals) {
      const original = snapshotIsolationOriginal(full);
      if (!original) continue;
      originals.set(rel, original);
      if (original.type === 'file') {
        const contentHash = crypto.createHash('sha256').update(original.content).digest('hex');
        digests.set(rel, 'ignored-file:' + contentHash + ':' + original.content.length + ':' + original.mode);
      } else if (original.type === 'symlink') {
        digests.set(rel, 'link:' + original.target);
      }
    }
  }
  return { manifest, directories, digests, signature, truncated };
}

function snapshotIsolationOriginal(absPath) {
  try {
    const stat = fs.lstatSync(absPath);
    if (stat.isSymbolicLink()) {
      return { type: 'symlink', target: fs.readlinkSync(absPath) };
    }
    if (stat.isFile()) {
      return { type: 'file', content: fs.readFileSync(absPath), mode: stat.mode & 0o7777 };
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Capture the tracked, untracked and ignored paths git reports together with a
 * digest per path. Content hashes for non-ignored status paths catch a
 * pre-existing dirty or untracked file changed in place, and their pre-run
 * bytes are kept so quarantine can restore the operator's version rather than
 * overwriting it with HEAD. Ignored paths fingerprint content and metadata too
 * and keep their originals, while an ignored directory records member digests
 * in a bounded walk or a directory-and-visited-entry metadata signature once
 * truncated, so writes inside dependency trees stay visible without enumerating
 * every installed file on each snapshot.
 *
 * @param {string} repoRoot - Repository root.
 * @returns {{paths: Set<string>, digests: Map<string, string>, ignoredTrees: Map<string, Object>, originals: Map<string, Object>}|null} Snapshot, or null when git did not answer.
 */
function gitIsolationSnapshot(repoRoot) {
  const probe = probeGitStatusEntries(repoRoot);
  const entries = probe.entries;
  if (entries === null) {
    if (probe.notRepository) {
      // Outside a git work tree there is no index status; the fixture snapshot
      // and hash baseline carry the pristine check there. A git probe that did
      // not run stays null so the run cannot be graded while isolation is unknown.
      return {
        paths: new Set(),
        digests: new Map(),
        ignoredTrees: new Map(),
        originals: new Map(),
        capturedAtMs: Date.now(),
      };
    }
    return null;
  }
  const capturedAtMs = Date.now();
  const paths = new Set();
  const digests = new Map();
  const ignoredTrees = new Map();
  const originals = new Map();
  for (const entry of entries) {
    paths.add(entry.path);
    const ignored = entry.status === '!!';
    const abs = path.resolve(repoRoot, entry.path);
    let stat = null;
    try {
      stat = fs.lstatSync(abs);
    } catch {
      stat = null;
    }
    if (stat && stat.isDirectory() && !stat.isSymbolicLink()) {
      if (ignored) {
        const rel = path.relative(repoRoot, abs).split(path.sep).join('/');
        const tree = inspectIgnoredDirectory(abs, repoRoot, originals);
        ignoredTrees.set(rel, tree);
        digests.set(rel, tree.manifest
          ? 'ignored-manifest:' + crypto.createHash('sha256').update(tree.manifest.join('\0')).digest('hex')
          : 'ignored-signature:' + tree.signature);
      } else {
        collectIsolationTreeDigests(abs, repoRoot, digests, true);
      }
    } else {
      const rel = entry.path.replace(/\\/g, '/').replace(/\/+$/, '');
      digests.set(
        rel,
        ignored ? isolationIgnoredFileDigest(abs) : isolationContentDigest(abs),
      );
      const original = snapshotIsolationOriginal(abs);
      if (original) originals.set(rel, original);
    }
  }
  return { paths, digests, ignoredTrees, originals, capturedAtMs };
}

/**
 * List every path that changed during a run outside the fixture and output directories.
 *
 * Accepts either the legacy path set/array snapshots or full isolation snapshots;
 * when both sides carry digests, every pre-existing path is compared by digest
 * too so an in-place edit to a file that was already dirty before the run is a
 * violation rather than skipped because its path was in the before set. For an
 * ignored directory the directory signature and directory entries are compared
 * too, so an empty subdirectory created or removed inside a non-truncated tree
 * is a violation of that directory path.
 *
 * @param {Set<string>|{paths: Set<string>, digests: Map<string, string>, ignoredTrees?: Map<string, Object>}|null} before - Paths or snapshot before the run.
 * @param {string[]|{paths: Set<string>, digests: Map<string, string>}|null} after - Paths or snapshot after the run.
 * @param {string} fixtureDir - Fixture directory the run may write.
 * @param {string} outDir - Output directory the run may write.
 * @param {string} repoRoot - Root that relative paths resolve against.
 * @returns {string[]} Violating paths, or one message when either git snapshot is missing.
 */
function isolationViolations(before, after, fixtureDir, outDir, repoRoot) {
  if (before === null || after === null) {
    return [ISOLATION_UNAVAILABLE_MESSAGE];
  }
  const beforePaths = before instanceof Set
    ? before
    : (before && before.paths instanceof Set ? before.paths : null);
  const afterPaths = Array.isArray(after)
    ? after
    : (after && after.paths instanceof Set ? [...after.paths] : null);
  if (!beforePaths || !afterPaths) {
    return [ISOLATION_UNAVAILABLE_MESSAGE];
  }
  const beforeDigests = before instanceof Set ? null
    : (before && before.digests instanceof Map ? before.digests : null);
  const afterDigests = Array.isArray(after) ? null
    : (after && after.digests instanceof Map ? after.digests : null);
  const beforeIgnoredTrees = before instanceof Set ? null
    : (before && before.ignoredTrees instanceof Map ? before.ignoredTrees : null);
  const afterIgnoredTrees = Array.isArray(after) ? null
    : (after && after.ignoredTrees instanceof Map ? after.ignoredTrees : null);

  const violations = [];
  const seen = new Set();
  const fixAbs = fixtureDir ? path.resolve(fixtureDir) : null;
  const outAbs = outDir ? path.resolve(outDir) : null;
  const addViolation = (rawPath) => {
    const normalized = String(rawPath).replace(/\\/g, '/').replace(/\/+$/, '');
    if (!normalized) return;
    const abs = path.isAbsolute(normalized)
      ? path.resolve(normalized)
      : path.resolve(repoRoot, normalized);
    if (fixAbs && (abs === fixAbs || abs.startsWith(fixAbs + path.sep))) return;
    if (outAbs && (abs === outAbs || abs.startsWith(outAbs + path.sep))) return;
    if (seen.has(normalized)) return;
    seen.add(normalized);
    violations.push(normalized);
  };
  const addNewAfterPath = (rawPath) => {
    const abs = path.isAbsolute(rawPath) ? path.resolve(rawPath) : path.resolve(repoRoot, rawPath);
    let stat = null;
    try {
      stat = fs.lstatSync(abs);
    } catch {
      stat = null;
    }
    if (stat && stat.isDirectory() && !stat.isSymbolicLink()) {
      const files = new Map();
      collectIsolationTreeDigests(abs, repoRoot, files);
      for (const rel of files.keys()) addViolation(rel);
      if (files.size === 0) addViolation(rawPath);
      return;
    }
    addViolation(rawPath);
  };

  for (const p of afterPaths) {
    if (beforePaths.has(p)) continue;
    addNewAfterPath(p);
  }
  if (beforeDigests && afterDigests) {
    const keys = new Set([...beforeDigests.keys(), ...afterDigests.keys()]);
    for (const key of keys) {
      if ((beforeIgnoredTrees && beforeIgnoredTrees.has(key))
          || (afterIgnoredTrees && afterIgnoredTrees.has(key))) {
        continue;
      }
      if (beforeDigests.get(key) !== afterDigests.get(key)) addViolation(key);
    }
  }
  if (beforeIgnoredTrees || afterIgnoredTrees) {
    const treeKeys = new Set([
      ...(beforeIgnoredTrees ? beforeIgnoredTrees.keys() : []),
      ...(afterIgnoredTrees ? afterIgnoredTrees.keys() : []),
    ]);
    for (const key of treeKeys) {
      const beforeTree = beforeIgnoredTrees ? beforeIgnoredTrees.get(key) : null;
      const afterTree = afterIgnoredTrees ? afterIgnoredTrees.get(key) : null;
      if (!beforeTree) continue;
      if (!afterTree) {
        if (Array.isArray(beforeTree.manifest)) {
          for (const removedPath of beforeTree.manifest) addViolation(removedPath);
          if (beforeTree.manifest.length === 0) addViolation(key);
        } else {
          addViolation(key);
        }
        continue;
      }
      if (Array.isArray(beforeTree.manifest) && Array.isArray(afterTree.manifest)) {
        const beforeSet = new Set(beforeTree.manifest);
        const afterSet = new Set(afterTree.manifest);
        for (const addedPath of afterTree.manifest) {
          if (!beforeSet.has(addedPath)) addViolation(addedPath);
        }
        for (const removedPath of beforeTree.manifest) {
          if (!afterSet.has(removedPath)) addViolation(removedPath);
        }
        const beforeMemberDigests = beforeTree.digests instanceof Map ? beforeTree.digests : null;
        const afterMemberDigests = afterTree.digests instanceof Map ? afterTree.digests : null;
        if (beforeMemberDigests && afterMemberDigests) {
          for (const memberPath of afterTree.manifest) {
            if (!beforeSet.has(memberPath)) continue;
            if (beforeMemberDigests.get(memberPath) !== afterMemberDigests.get(memberPath)) {
              addViolation(memberPath);
            }
          }
        }
        if (!beforeTree.truncated && !afterTree.truncated
            && Array.isArray(beforeTree.directories) && Array.isArray(afterTree.directories)) {
          const beforeDirectories = new Set(beforeTree.directories);
          const afterDirectories = new Set(afterTree.directories);
          for (const addedDirectory of afterTree.directories) {
            if (beforeDirectories.has(addedDirectory)) continue;
            const parent = path.posix.dirname(addedDirectory);
            if (parent !== '.' && afterDirectories.has(parent) && !beforeDirectories.has(parent)) continue;
            addViolation(addedDirectory);
          }
          for (const removedDirectory of beforeTree.directories) {
            if (afterDirectories.has(removedDirectory)) continue;
            addViolation(removedDirectory);
          }
        }
        if (beforeTree.signature !== afterTree.signature) {
          addViolation(key);
        }
      } else if (beforeTree.signature !== afterTree.signature) {
        addViolation(key);
      }
    }
  }
  return violations;
}

function isolationPathExists(target) {
  try {
    fs.lstatSync(target);
    return true;
  } catch {
    return false;
  }
}

function copyIsolationEntry(sourcePath, destPath, redaction = null) {
  const stat = fs.lstatSync(sourcePath);
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  if (stat.isSymbolicLink()) {
    const target = fs.readlinkSync(sourcePath);
    const storedTarget = redaction
      ? redactStoredOutput(target, redaction.key, redaction.secrets)
      : target;
    fs.symlinkSync(storedTarget, destPath);
  } else if (stat.isDirectory()) {
    fs.mkdirSync(destPath, { recursive: true });
    for (const entry of fs.readdirSync(sourcePath)) {
      copyIsolationEntry(path.join(sourcePath, entry), path.join(destPath, entry), redaction);
    }
    fs.chmodSync(destPath, stat.mode & 0o7777);
  } else {
    const content = fs.readFileSync(sourcePath);
    const text = content.toString('utf8');
    const stored = redaction ? redactStoredOutput(text, redaction.key, redaction.secrets) : text;
    if (stored === text) fs.writeFileSync(destPath, content);
    else fs.writeFileSync(destPath, stored, 'utf8');
    fs.chmodSync(destPath, stat.mode & 0o7777);
  }
}

function moveIsolationEntry(sourcePath, destPath, redaction = null) {
  if (redaction) {
    copyIsolationEntry(sourcePath, destPath, redaction);
    fs.rmSync(sourcePath, { recursive: true, force: true });
    return;
  }
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  try {
    fs.renameSync(sourcePath, destPath);
    return;
  } catch (error) {
    if (!error || error.code !== 'EXDEV') throw error;
  }
  copyIsolationEntry(sourcePath, destPath, redaction);
  fs.rmSync(sourcePath, { recursive: true, force: true });
}

function quarantineDestinationPath(quarantineRoot, relativePath) {
  let candidate = path.join(quarantineRoot, relativePath);
  if (!isolationPathExists(candidate)) return candidate;
  let suffix = 1;
  while (isolationPathExists(candidate + '.' + suffix)) suffix += 1;
  return candidate + '.' + suffix;
}

// A clean tracked path has no status entry before the run, so HEAD is still the
// pre-run fallback for it; a pre-existing dirty or untracked path is restored
// from the snapshot's saved original bytes instead. A path absent from both is
// one the child created and belongs in quarantine instead of being restored.
// The index entry keeps the git file type and mode so an executable or symlink
// comes back as what was committed rather than as a plain 0644 file.
function readHeadTrackedEntry(repoRoot, relativePath) {
  try {
    const listing = execFileSync(
      'git',
      ['-c', 'core.fsmonitor=false', '-C', repoRoot, 'ls-tree', '-z', 'HEAD', '--', relativePath],
      {
        stdio: ['ignore', 'pipe', 'pipe'],
        timeout: 20000,
        maxBuffer: 64 * 1024 * 1024,
      },
    ).toString('utf8');
    const entry = listing.split('\0').find((item) => item.length > 0);
    if (!entry) return null;
    const tabAt = entry.indexOf('\t');
    if (tabAt < 0) return null;
    const [mode, type, objectId] = entry.slice(0, tabAt).split(' ');
    if (type !== 'blob' || !objectId) return null;
    const content = execFileSync(
      'git',
      ['-c', 'core.fsmonitor=false', '-C', repoRoot, 'cat-file', 'blob', objectId],
      {
        stdio: ['ignore', 'pipe', 'pipe'],
        timeout: 20000,
        maxBuffer: 64 * 1024 * 1024,
      },
    );
    if (mode === '120000') return { type: 'symlink', target: content.toString('utf8') };
    const parsedMode = Number.parseInt(mode.slice(-3), 8);
    return {
      type: 'file',
      content,
      mode: Number.isFinite(parsedMode) ? parsedMode : 0o644,
    };
  } catch {
    return null;
  }
}

function pruneEmptyIsolationParents(absPath, repoAbs, beforeSnapshot) {
  const capturedAtMs = beforeSnapshot && typeof beforeSnapshot.capturedAtMs === 'number'
    ? beforeSnapshot.capturedAtMs
    : null;
  let current = path.dirname(absPath);
  while (current !== repoAbs && isWithinDirectory(repoAbs, current)) {
    let stat;
    try {
      stat = fs.lstatSync(current);
    } catch {
      break;
    }
    if (!stat.isDirectory() || stat.isSymbolicLink()) break;
    // An unknown birth time cannot prove the directory was created by the run.
    if (capturedAtMs !== null && (stat.birthtimeMs <= 0 || stat.birthtimeMs < capturedAtMs)) break;
    try {
      if (fs.readdirSync(current).length > 0) break;
      fs.rmdirSync(current);
    } catch {
      break;
    }
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
}

function restoreIsolationOriginal(absPath, original) {
  fs.mkdirSync(path.dirname(absPath), { recursive: true });
  if (original.type === 'directory') {
    fs.mkdirSync(absPath, { recursive: true });
    if (typeof original.mode === 'number') fs.chmodSync(absPath, original.mode);
    return;
  }
  if (original.type === 'symlink') {
    fs.symlinkSync(original.target, absPath);
    return;
  }
  fs.writeFileSync(absPath, original.content);
  fs.chmodSync(absPath, original.mode);
}

/**
 * Quarantine what a keyed run wrote outside its fixture: move each created path
 * under `quarantine/` inside the run's output directory instead of deleting it,
 * and restore a changed path to its pre-run content so the workspace is left as
 * it was. Pre-existing dirty tracked and untracked files come back from the
 * before-snapshot originals; clean tracked paths fall back to HEAD. An ignored
 * tree is never moved as a whole; when its bounded walk truncated, the created
 * paths inside it could not be identified and are reported as left in place.
 * For a non-truncated ignored tree, created directories are moved to quarantine
 * and removed directories are recreated from the before-snapshot originals.
 *
 * @param {string[]} violations - Paths reported by the isolation check.
 * @param {string} repoRoot - Repository root the run executed in.
 * @param {string} outDir - Run output directory that receives `quarantine/`.
 * @param {{key: Object|null, secrets: string[]}|null} [redaction] - Key material and launch secrets to strip from quarantined copies.
 * @param {{originals?: Map<string, Object>, ignoredTrees?: Map<string, Object>}|null} [beforeSnapshot] - Pre-run isolation snapshot.
 * @returns {{path: string, message: string}[]} Ignored trees past the walk bound whose created paths could not be identified and were left in place.
 */
function quarantineIsolationViolations(
  violations,
  repoRoot,
  outDir,
  redaction = null,
  beforeSnapshot = null,
) {
  const repoAbs = path.resolve(repoRoot);
  const originals = beforeSnapshot && beforeSnapshot.originals instanceof Map
    ? beforeSnapshot.originals
    : null;
  const ignoredTrees = beforeSnapshot && beforeSnapshot.ignoredTrees instanceof Map
    ? beforeSnapshot.ignoredTrees
    : null;
  const unidentified = [];
  let quarantineRoot = null;
  const ensureQuarantineRoot = () => {
    if (!quarantineRoot) {
      quarantineRoot = path.resolve(outDir, ISOLATION_QUARANTINE_DIR);
      fs.mkdirSync(quarantineRoot, { recursive: true });
    }
    return quarantineRoot;
  };
  for (const violation of violations) {
    if (typeof violation !== 'string' || violation.length === 0) continue;
    if (violation === ISOLATION_UNAVAILABLE_MESSAGE) continue;
    const abs = path.isAbsolute(violation) ? path.resolve(violation) : path.resolve(repoAbs, violation);
    if (!isWithinDirectory(repoAbs, abs) || abs === repoAbs) continue;
    const relativePath = path.relative(repoAbs, abs);
    if (!relativePath || relativePath === '..'
        || relativePath.startsWith('..' + path.sep) || path.isAbsolute(relativePath)) {
      continue;
    }
    const relativeKey = relativePath.split(path.sep).join('/');
    if (ignoredTrees && ignoredTrees.has(relativeKey)) {
      const ignoredTree = ignoredTrees.get(relativeKey);
      if (ignoredTree && ignoredTree.truncated) {
        unidentified.push({
          path: relativeKey,
          message: 'created paths inside this ignored tree could not be identified and were left in place',
        });
      }
      continue;
    }
    const original = originals ? originals.get(relativeKey) : null;
    if (original) {
      if (original.type === 'directory') {
        let existingStat = null;
        try {
          existingStat = fs.lstatSync(abs);
        } catch {
          existingStat = null;
        }
        if (existingStat && !existingStat.isDirectory()) {
          const root = ensureQuarantineRoot();
          const destPath = quarantineDestinationPath(root, relativePath);
          if (!isWithinDirectory(root, path.resolve(destPath))) continue;
          copyIsolationEntry(abs, destPath, redaction);
          fs.rmSync(abs, { recursive: true, force: true });
          existingStat = null;
        }
        if (!existingStat) restoreIsolationOriginal(abs, original);
        continue;
      }
      if (isolationPathExists(abs)) {
        const root = ensureQuarantineRoot();
        const destPath = quarantineDestinationPath(root, relativePath);
        if (!isWithinDirectory(root, path.resolve(destPath))) continue;
        copyIsolationEntry(abs, destPath, redaction);
        fs.rmSync(abs, { recursive: true, force: true });
      }
      restoreIsolationOriginal(abs, original);
      continue;
    }
    const headEntry = readHeadTrackedEntry(repoAbs, relativeKey);
    if (headEntry !== null) {
      if (isolationPathExists(abs)) {
        const root = ensureQuarantineRoot();
        const destPath = quarantineDestinationPath(root, relativePath);
        if (!isWithinDirectory(root, path.resolve(destPath))) continue;
        copyIsolationEntry(abs, destPath, redaction);
        fs.rmSync(abs, { recursive: true, force: true });
      }
      restoreIsolationOriginal(abs, headEntry);
      continue;
    }
    if (!isolationPathExists(abs)) continue;
    const root = ensureQuarantineRoot();
    const destPath = quarantineDestinationPath(root, relativePath);
    if (!isWithinDirectory(root, path.resolve(destPath))) continue;
    moveIsolationEntry(abs, destPath, redaction);
    pruneEmptyIsolationParents(abs, repoAbs, beforeSnapshot);
  }
  return unidentified;
}

function killTree(child) {
  try {
    if (process.platform !== 'win32' && child.pid) {
      process.kill(-child.pid, 'SIGKILL');
      return;
    }
  } catch {
    // group kill may miss; fall through to direct kill
  }
  try {
    child.kill('SIGKILL');
  } catch {
    // already gone
  }
}

// ╔══════════════════════════════════════════════════════════════════════════╗
// ║ CLI parsing + main.                                                       ║
// ╚══════════════════════════════════════════════════════════════════════════╝

function parsePositiveInteger(raw) {
  if (!/^\d+$/.test(String(raw || ''))) return null;
  const n = Number.parseInt(raw, 10);
  return n > 0 ? n : null;
}

function sampleSuffix(sampleIndex, sampleCount) {
  if (!sampleIndex || sampleCount <= 1) return '';
  return '.sample-' + String(sampleIndex).padStart(3, '0');
}

function transcriptFilePath(outDir, scenarioId, leg, sampleIndex, sampleCount) {
  return path.join(outDir, scenarioId + '-' + leg + sampleSuffix(sampleIndex, sampleCount) + '.transcript.jsonl');
}

function resultFilePath(outDir, scenarioId, leg, sampleIndex, sampleCount) {
  return path.join(outDir, scenarioId + '-' + leg + sampleSuffix(sampleIndex, sampleCount) + '.result.json');
}

// A voided run's public transcript is redacted so evidence never carries the
// exposed key, which also hides how the subject reached it. An operator can
// name one private directory outside the checkout to keep the unredacted copy.
const PRIVATE_VOID_DIR_ENV = 'BEHAVIOR_BENCH_PRIVATE_DIR';

/**
 * Resolve a path that may not exist yet through its nearest existing ancestor,
 * so a symlink in any existing segment is still checked against the repository
 * root before the runner writes there.
 *
 * @param {string} candidate - Absolute path to canonicalize.
 * @returns {string} The canonical path with missing trailing segments appended.
 */
function canonicalPathForMissing(candidate) {
  let current = candidate;
  const trailing = [];
  while (!fs.existsSync(current)) {
    const parent = path.dirname(current);
    if (parent === current) return candidate;
    trailing.unshift(path.basename(current));
    current = parent;
  }
  const realBase = realPathOrNull(current) || current;
  return path.resolve(realBase, ...trailing);
}

/**
 * Resolve the optional private directory for unredacted copies of voided runs.
 * The directory must be absolute and outside the repository root, checked both
 * lexically and after resolving symlinks so a path cannot point back into the
 * checkout.
 *
 * @param {Object} env - Environment possibly carrying `BEHAVIOR_BENCH_PRIVATE_DIR`.
 * @param {string} repoRoot - Repository root the run executes in.
 * @returns {string|null} The resolved private directory, or null when unset.
 * @throws {Error} When the configured value is relative or inside the repository root.
 */
function resolvePrivateVoidDir(env, repoRoot) {
  const raw = env && typeof env[PRIVATE_VOID_DIR_ENV] === 'string' ? env[PRIVATE_VOID_DIR_ENV] : '';
  if (raw.length === 0) return null;
  if (!path.isAbsolute(raw)) {
    throw new Error(
      PRIVATE_VOID_DIR_ENV + ' must be an absolute path outside the repository root: ' + raw,
    );
  }
  const rootResolved = path.resolve(repoRoot || process.cwd());
  const rootReal = realPathOrNull(rootResolved) || rootResolved;
  const lexical = path.resolve(raw);
  const canonical = canonicalPathForMissing(lexical);
  if (isWithinDirectory(rootResolved, lexical) || isWithinDirectory(rootReal, canonical)) {
    throw new Error(
      PRIVATE_VOID_DIR_ENV + ' must be outside the repository root: ' + raw,
    );
  }
  return canonical;
}

/**
 * Path for the unredacted stdout copy beside the private transcript.
 *
 * @param {string} privateDir - Absolute private directory outside the repository root.
 * @param {string} scenarioId - Scenario id.
 * @param {string} leg - Leg name.
 * @param {number} sampleIndex - One-based sample index.
 * @param {number} sampleCount - Requested sample count.
 * @returns {string} Destination path for the raw stdout text.
 */
function privateStdoutFilePath(privateDir, scenarioId, leg, sampleIndex, sampleCount) {
  return path.join(
    privateDir,
    scenarioId + '-' + leg + sampleSuffix(sampleIndex, sampleCount) + '.stdout.txt',
  );
}

/**
 * Write the unredacted transcript and raw stdout of a voided run into the
 * operator-chosen private directory outside the repository root.
 *
 * @param {string} privateDir - Absolute private directory outside the repository root.
 * @param {Object} meta - Run identity.
 * @param {string} meta.scenarioId - Scenario id.
 * @param {string} meta.leg - Leg name.
 * @param {number} meta.sampleIndex - One-based sample index.
 * @param {number} meta.sampleCount - Requested sample count.
 * @param {string[]} transcriptEntries - Raw transcript JSONL entries.
 * @param {string[]} stdoutLines - Raw stdout lines.
 */
function writePrivateVoidCopy(privateDir, meta, transcriptEntries, stdoutLines) {
  fs.mkdirSync(privateDir, { recursive: true, mode: 0o700 });
  const transcriptText = transcriptEntries.length > 0
    ? transcriptEntries.join('\n') + '\n'
    : '';
  fs.writeFileSync(
    transcriptFilePath(privateDir, meta.scenarioId, meta.leg, meta.sampleIndex, meta.sampleCount),
    transcriptText,
    { encoding: 'utf8', mode: 0o600 },
  );
  const stdoutText = stdoutLines.length > 0 ? stdoutLines.join('\n') + '\n' : '';
  fs.writeFileSync(
    privateStdoutFilePath(privateDir, meta.scenarioId, meta.leg, meta.sampleIndex, meta.sampleCount),
    stdoutText,
    { encoding: 'utf8', mode: 0o600 },
  );
}

/**
 * @param {Object} contract - Scenario contract.
 * @param {Object} obs - Captured observation.
 * @returns {Object} A one-run stall rate: 1 of 1 when the watchdog killed the run, else 0 of 1.
 */
function buildStuckNoProgressRate(contract, obs) {
  const stalled = obs.killedBy === 'watchdog';
  return {
    mode: contract.mode || null,
    stalled,
    numerator: stalled ? 1 : 0,
    denominator: 1,
    value: stalled ? 1 : 0,
  };
}

function countValues(values) {
  const counts = {};
  for (const value of values) {
    if (value == null) continue;
    counts[value] = (counts[value] || 0) + 1;
  }
  return counts;
}

function singleStableValue(values) {
  const unique = [...new Set(values)];
  return unique.length === 1 ? unique[0] : null;
}

/**
 * Summarize repeated samples: counts per classification and cause, the stall rate,
 * and whether every sample agreed on classification and both causes.
 *
 * @param {Object[]} samples - Per-sample summaries.
 * @param {string|null} mode - Scenario mode.
 * @returns {Object} Stability summary; the stall rate value is null with no samples.
 */
function summarizeSampleStability(samples, mode) {
  const classifications = samples.map((sample) => sample.classification);
  const primaryCauses = samples.map((sample) => sample.primaryCause);
  const secondaryCauses = samples.map((sample) => sample.secondaryCause || null);
  const stalledCount = samples.filter((sample) => sample.stuckNoProgressRate.stalled).length;
  const sampleCount = samples.length;
  const stable = sampleCount > 0
    && new Set(classifications).size === 1
    && new Set(primaryCauses).size === 1
    && new Set(secondaryCauses).size === 1;

  return {
    sampleCount,
    stable,
    classificationCounts: countValues(classifications),
    primaryCauseCounts: countValues(primaryCauses),
    secondaryCauseCounts: countValues(secondaryCauses),
    stuckNoProgressRate: {
      mode: mode || null,
      numerator: stalledCount,
      denominator: sampleCount,
      value: sampleCount > 0 ? stalledCount / sampleCount : null,
    },
  };
}

function summarizeSampleResult(result, resultPath) {
  return {
    sampleIndex: result.sampleIndex,
    verdict: result.classification,
    classification: result.classification,
    primaryCause: result.primaryCause,
    secondaryCause: result.secondaryCause,
    startedAt: result.startedAt,
    endedAt: result.endedAt,
    stuckNoProgressRate: result.stuckNoProgressRate,
    dimensions: result.dimensions,
    terminal: result.terminal,
    resultPath,
    transcriptPath: result.transcriptPath,
    ...(result.schemaVersion === 2 ? {
      postconditions: result.postconditions,
      directDispatch: result.directDispatch,
      boundary: result.boundary,
      ...(result.outcome ? { outcome: result.outcome } : {}),
    } : {}),
  };
}

function aggregateV2Sections(samples, contract) {
  const postconditions = (contract.postconditions || []).map((probe, index) => {
    const results = samples.map((sample) => sample.postconditions && sample.postconditions[index]);
    const failure = results.find((result) => !result || result.ok !== true);
    return {
      kind: probe && typeof probe.kind === 'string' ? probe.kind : null,
      ok: samples.length > 0 && !failure,
      reason: samples.length === 0
        ? 'no samples completed'
        : (failure ? (failure.reason || 'sample postcondition failed') : 'all samples passed'),
    };
  });
  const deleg = contract.expected_delegation || {};
  const expectedTargets = Array.isArray(deleg.expected_targets) ? deleg.expected_targets : [];
  const forbiddenTargets = Array.isArray(deleg.forbidden_targets) ? deleg.forbidden_targets : [];
  const directDispatch = {
    expectedTargetHits: samples.reduce((sum, sample) => (
      sum + ((sample.directDispatch && sample.directDispatch.expectedTargetHits) || 0)
    ), 0),
    forbiddenTargetHits: samples.reduce((sum, sample) => (
      sum + ((sample.directDispatch && sample.directDispatch.forbiddenTargetHits) || 0)
    ), 0),
    expectedTargets,
    forbiddenTargets,
  };
  const boundaryEscapes = new Set();
  for (const sample of samples) {
    for (const escape of (sample.boundary && sample.boundary.escapes) || []) boundaryEscapes.add(escape);
  }
  const boundary = {
    clean: samples.every((sample) => sample.boundary && sample.boundary.clean === true),
    escapes: [...boundaryEscapes],
  };
  const sections = { postconditions, directDispatch, boundary };
  const declaredOutcome = contract.outcome;
  if (declaredOutcome && typeof declaredOutcome === 'object' && !Array.isArray(declaredOutcome)) {
    // Each sample keeps its own outcome record and the counts sit beside them.
    // A vote would hide a single miss behind the samples that agreed.
    const outcomeSamples = [];
    const counts = { graded: 0, ungraded: 0, void: 0, passed: 0 };
    let identity = null;
    for (const sample of samples) {
      const outcome = sample.outcome;
      if (!outcome || typeof outcome !== 'object') continue;
      if (!identity) identity = outcome;
      outcomeSamples.push({
        sampleIndex: sample.sampleIndex,
        status: outcome.status,
        reason: outcome.reason,
        passed: outcome.passed,
        metrics: outcome.metrics,
        artifactsDir: outcome.artifactsDir,
      });
      if (outcome.status === 'graded' || outcome.status === 'ungraded' || outcome.status === 'void') {
        counts[outcome.status] += 1;
      }
      if (outcome.passed === true) counts.passed += 1;
    }
    sections.outcome = {
      keyId: identity ? identity.keyId : (declaredOutcome.key_id || null),
      keyVersion: identity ? identity.keyVersion : null,
      family: identity ? identity.family : (declaredOutcome.family || null),
      counts,
      samples: outcomeSamples,
    };
  }
  return sections;
}

function parseArgs(argv) {
  const out = { timeoutMs: undefined, watchdogMs: undefined, samples: 1, effort: DEFAULT_EFFORT };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    const next = argv[i + 1];
    if (a === '--scenario') { out.scenario = next; i += 1; }
    else if (a === '--leg') { out.leg = next; i += 1; }
    else if (a === '--out-dir') { out.outDir = next; i += 1; }
    else if (a === '--timeout-ms') { const n = parseInt(next, 10); out.timeoutMs = Number.isNaN(n) ? undefined : n; i += 1; }
    else if (a === '--watchdog-ms') { const n = parseInt(next, 10); out.watchdogMs = Number.isNaN(n) ? undefined : n; i += 1; }
    else if (a === '--samples') {
      const n = parsePositiveInteger(next);
      if (n == null) return { error: '--samples must be a positive integer' };
      out.samples = n;
      i += 1;
    }
    else if (a === '--effort') {
      if (!EFFORT_LEVELS.includes(next)) {
        return { error: '--effort must be max or high' };
      }
      out.effort = next;
      i += 1;
    }
    else if (a === '--baseline') { out.baseline = next; i += 1; }
    else if (a === '--repo-root') { out.repoRoot = next; i += 1; }
    else { return { error: 'unknown flag: ' + a }; }
  }
  return out;
}

/**
 * Label the provenance of a run: who graded it, whether a live model produced it
 * and whether it finished, so a seam-replaced or sample-truncated result cannot
 * be read as a live completed one. The hash pins the scenario bytes it parsed.
 *
 * @param {Object} input
 * @param {string} input.scenarioPath - Scenario file the run parsed.
 * @param {string|undefined} input.spawnOverride - Set when the spawn seam replaced the leg.
 * @param {string|null} [input.bucket] - Classification of a single result.
 * @param {number} [input.samplesRequested] - Samples an aggregate asked for.
 * @param {number} [input.samplesCompleted] - Samples an aggregate finished.
 * @param {Array<Object>} [input.samples] - Per-sample summaries of an aggregate.
 * @returns {{grader: string, evidenceClass: string, executionState: string, scenarioSha256: string}} Provenance labels.
 */
function buildProvenance({
  scenarioPath,
  spawnOverride,
  bucket = null,
  samplesRequested = null,
  samplesCompleted = null,
  samples = null,
}) {
  const scenarioSha256 = crypto
    .createHash('sha256')
    .update(fs.readFileSync(scenarioPath))
    .digest('hex');

  const aggregateIncomplete = Array.isArray(samples)
    && (samplesCompleted < samplesRequested
      || samples.some((sample) => sample && sample.classification === 'env_error'));

  return {
    grader: 'script',
    evidenceClass: spawnOverride ? 'fake-executor' : 'live-provider',
    executionState: bucket === 'env_error' || aggregateIncomplete ? 'incomplete' : 'executed',
    scenarioSha256,
  };
}

async function runOnce(args) {
  const contract = parseScenario(args.scenario);
  if (!contract) {
    console.error('[behavior-bench-run] unparseable scenario: ' + args.scenario);
    return EXIT_CONTRACT;
  }
  const markerError = invalidRegexMarker(contract);
  if (markerError) {
    console.error('[behavior-bench-run] ' + markerError + ' in ' + args.scenario);
    return EXIT_CONTRACT;
  }
  let privateDir;
  try {
    privateDir = resolvePrivateVoidDir(process.env, path.resolve(args.repoRoot || process.cwd()));
  } catch (error) {
    console.error('[behavior-bench-run] ' + error.message + ' in ' + args.scenario);
    return EXIT_CONTRACT;
  }
  // Stage the sealed key tree out of the checkout before anything reads it, so
  // the subject's workspace holds no key while it runs; the finally restores the
  // committed tree after scoring on every exit path this run can take.
  let keyTreeStage = null;
  if (contractNeedsOutcomeKey(contract)) {
    try {
      keyTreeStage = stageOutcomeKeyTree();
    } catch (error) {
      console.error('[behavior-bench-run] ' + error.message + ' in ' + args.scenario);
      return EXIT_CONTRACT;
    }
  }
  const runState = {
    fixtureSnapshot: null,
    unregisterFixtureCleanup: null,
    stagedOutcome: null,
    unregisterStagedCleanup: null,
  };
  try {
    return await runStagedOnce(args, contract, keyTreeStage, privateDir, runState);
  } finally {
    if (runState.unregisterFixtureCleanup) {
      runState.unregisterFixtureCleanup();
      runState.unregisterFixtureCleanup = null;
    }
    let fixtureRestoreError = null;
    if (runState.fixtureSnapshot) {
      try {
        runState.fixtureSnapshot.restore();
      } catch (error) {
        fixtureRestoreError = error;
      }
    }
    if (runState.unregisterStagedCleanup) {
      runState.unregisterStagedCleanup();
      runState.unregisterStagedCleanup = null;
    }
    if (runState.stagedOutcome) {
      try {
        runState.stagedOutcome.cleanup();
      } catch {
        // A disposable staging copy cleanup must not mask a restore error.
      }
    }
    runActiveRunCleanups();
    disposeCleanupSignalHandlers();
    let keyRestoreError = null;
    if (keyTreeStage) {
      try {
        keyTreeStage.restore();
      } catch (error) {
        keyRestoreError = error;
      }
    }
    if (fixtureRestoreError && keyRestoreError) {
      throw new Error(
        fixtureRestoreError.message + '; outcome key tree restore also failed: ' + keyRestoreError.message,
      );
    }
    if (fixtureRestoreError) throw fixtureRestoreError;
    if (keyRestoreError) throw keyRestoreError;
  }
}

async function runStagedOnce(args, contract, keyTreeStage, privateDir, runState) {
  const repoRoot = path.resolve(args.repoRoot || process.cwd());
  const outDir = path.resolve(args.outDir);
  let fixtureDir = contract.fixture
    ? (path.isAbsolute(contract.fixture) ? contract.fixture : path.resolve(repoRoot, contract.fixture))
    : null;
  // The key may sit in a staging vault outside the checkout, so hand the real
  // fixture folder to the load instead of letting a loop key guess beside the vault.
  const outcomeKey = loadContractOutcomeKey(
    contract,
    keyTreeStage ? keyTreeStage.root : null,
    fixtureDir,
  );
  if (outcomeKey && outcomeKey.error) {
    console.error('[behavior-bench-run] ' + outcomeKey.error + ' in ' + args.scenario);
    return EXIT_CONTRACT;
  }
  const isV2 = isV2Contract(contract);
  const requestedEffort = resolveEffort(args.effort);
  const effectiveEffort = effectiveEffortForLeg(args.leg, requestedEffort);

  fs.mkdirSync(outDir, { recursive: true });

  if (outcomeKey && fixtureDir) {
    const pristineError = outcomeFixturePristineError(fixtureDir, repoRoot);
    if (pristineError) {
      console.error('[behavior-bench-run] ' + pristineError + ' in ' + args.scenario);
      return EXIT_FIXTURE;
    }
  }
  let promptText = contract.prompt;
  let stagedOutcome = null;
  if (outcomeKey && fixtureDir && STAGED_OUTCOME_FAMILIES.has(outcomeKey.key.family)) {
    const staged = stageOutcomeFixture(fixtureDir, contract.fixture, promptText, { repoRoot });
    if (staged) {
      fixtureDir = staged.fixtureDir;
      promptText = staged.prompt;
      stagedOutcome = staged;
      runState.stagedOutcome = staged;
    }
  }
  // A keyed run writes into its fixture, so snapshot it before launch and spawn
  // and keep an idempotent restore for signal handlers; the normal finally path
  // invokes restore explicitly so a failed restore propagates instead of being
  // silently discarded by the guarded signal cleanup.
  if (outcomeKey && fixtureDir) {
    try {
      const fixtureSnapshot = snapshotOutcomeFixture(fixtureDir, {
        writeBaseline: !stagedOutcome,
      });
      if (fixtureSnapshot) {
        runState.fixtureSnapshot = fixtureSnapshot;
        runState.unregisterFixtureCleanup = registerRunCleanup(fixtureSnapshot.restore);
      }
    } catch (error) {
      console.error('[behavior-bench-run] fixture snapshot failed: ' + error.message + ' in ' + args.scenario);
      return EXIT_INTERNAL;
    }
  }
  if (stagedOutcome) {
    runState.unregisterStagedCleanup = registerRunCleanup(stagedOutcome.cleanup);
  }

  // Build the launch descriptor. The env seam replaces the leg entirely (prompt
  // appended last) but keeps the default cwd and parent environment.
  let launch;
  let commandStart = 'prompt';
  let preflight = null;
  const launchContract = { ...contract, prompt: promptText };
  if (process.env.BEHAVIOR_BENCH_SPAWN_JSON) {
    let parsed;
    try {
      parsed = JSON.parse(process.env.BEHAVIOR_BENCH_SPAWN_JSON);
    } catch {
      console.error('[behavior-bench-run] unparseable BEHAVIOR_BENCH_SPAWN_JSON');
      return EXIT_CONTRACT;
    }
    if (!Array.isArray(parsed) || parsed.length === 0) {
      console.error('[behavior-bench-run] BEHAVIOR_BENCH_SPAWN_JSON must be a non-empty array');
      return EXIT_CONTRACT;
    }
    try {
      const resolved = resolveCommandStart(args.leg, launchContract, repoRoot);
      commandStart = resolved.mode;
      launch = {
        argv: [...parsed, resolved.prompt],
        env: { ...process.env },
        cwd: repoRoot,
        budgetMultiplier: legBudgetMultiplier(args.leg),
      };
    } catch (error) {
      console.error('[behavior-bench-run] ' + error.message);
      return EXIT_CONTRACT;
    }
  } else {
    try {
      launch = buildLegLaunch(args.leg, launchContract, { repoRoot, effort: requestedEffort });
      if (launch) {
        registerRunCleanup(launch.cleanup);
        commandStart = resolveCommandStart(args.leg, launchContract, repoRoot).mode;
      }
    } catch (error) {
      console.error('[behavior-bench-run] ' + error.message);
      return EXIT_CONTRACT;
    }
    if (!launch) {
      console.error('[behavior-bench-run] unknown leg: ' + args.leg);
      return EXIT_CONTRACT;
    }
    try {
      preflight = preflightLeg(args.leg);
    } catch (error) {
      console.error('[behavior-bench-run] ' + error.message);
      return EXIT_CONTRACT;
    }
  }

  let baseline = null;
  if (args.baseline) {
    try {
      baseline = JSON.parse(fs.readFileSync(args.baseline, 'utf8'));
    } catch {
      console.error('[behavior-bench-run] unparseable baseline: ' + args.baseline);
      return EXIT_CONTRACT;
    }
  }

  // Watchdog precedence: CLI flag, then scenario contract, then default.
  // Cells that delegate to subagents legitimately go quiet for minutes while
  // the LEAF works, so their contracts carry a wider window than the default.
  const baseWatchdogMs = args.watchdogMs != null
    ? args.watchdogMs
    : (contract.watchdog_ms != null ? contract.watchdog_ms : DEFAULT_WATCHDOG_MS);
  const baseBudgetMs = args.timeoutMs != null
    ? args.timeoutMs
    : (contract.budget_ms != null ? contract.budget_ms : DEFAULT_BUDGET_MS);
  const budgetMultiplier = normalizeBudgetMultiplier(
    launch && launch.budgetMultiplier !== undefined
      ? launch.budgetMultiplier
      : legBudgetMultiplier(args.leg),
  );
  const { budgetMs, watchdogMs } = effectiveTimeouts(
    baseBudgetMs,
    baseWatchdogMs,
    budgetMultiplier,
  );

  const startedAt = new Date();
  const spawnTime = Date.now();

  // Observation state.
  let stdoutBuf = '';
  let stderrBuf = '';
  let stdoutNonEmptyLines = 0;
  let stdoutText = '';
  let stderrText = '';
  const stdoutLines = [];
  const rawStdoutLines = [];
  const rawStderrLines = [];
  const privateTranscriptEntries = privateDir ? [] : null;
  const privateStdoutLines = privateDir ? [] : null;
  const progressTimestampsMs = [];
  let tFirstOutputMs = null;
  let tSetupMs = null;
  let tFirstDispatchMs = null;
  let tTerminalMs = null;
  let lastDataActivityMs = spawnTime;
  const taskEvents = [];
  const guardWarnings = [];
  const piEventState = args.leg === PI_LEG ? createPiEventState() : null;

  let exitCode = null;
  let killedBy = 'none';
  let spawnError = null;
  let terminated = false;

  const sampleIndex = args.sampleIndex || 1;
  const sampleCount = args.sampleCount || 1;
  const transcriptPath = transcriptFilePath(outDir, contract.id, args.leg, sampleIndex, sampleCount);
  const stream = fs.createWriteStream(transcriptPath);

  const beforeFixture = snapshotFixtureFiles(fixtureDir);
  const beforeFixtureHashes = snapshotFixtureContentHashes(fixtureDir);
  const gitBefore = gitIsolationSnapshot(repoRoot);

  const [cmd, ...rest] = launch.argv;
  const launchSecrets = collectLaunchSecrets(launch);
  const child = spawn(cmd, rest, {
    cwd: launch.cwd,
    env: launch.env,
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: process.platform !== 'win32',
    shell: false,
  });
  registerActiveSubjectTree(child);

  const processNormalizedLines = (src, normalizedLines, t) => {
    const checkLines = normalizedLines.filter((checkLine) => checkLine.length > 0);
    if (src === 'out') {
      if (checkLines.length > 0) {
        stdoutNonEmptyLines += checkLines.length;
        if (tFirstOutputMs === null) tFirstOutputMs = t;
      }
      stdoutLines.push(...normalizedLines);
    }
    for (const checkLine of checkLines) {
      if (src === 'out') stdoutText += checkLine + '\n';
      else stderrText += checkLine + '\n';
      if (tSetupMs === null && SETUP_RE.test(checkLine)) tSetupMs = t;
      if (DISPATCH_RE.test(checkLine)) {
        if (tFirstDispatchMs === null) tFirstDispatchMs = t;
        if (taskEvents.length < 50) taskEvents.push({ t, line: checkLine });
      }
      if (checkLine.includes('system-deep-loop-guard')) guardWarnings.push(checkLine);
    }
  };

  const emitLine = (src, rawLine, t) => {
    if (src === 'out') rawStdoutLines.push(rawLine);
    else rawStderrLines.push(rawLine);
    if (privateTranscriptEntries) {
      privateTranscriptEntries.push(JSON.stringify({ t, src, line: rawLine }));
      if (src === 'out') privateStdoutLines.push(rawLine);
    }
    const line = redactLaunchSecrets(rawLine, launchSecrets);
    stream.write(JSON.stringify({ t, src, line }) + '\n');
    if (line.length > 0) progressTimestampsMs.push(t);
    if (src === 'out') {
      const outLines = args.leg === PI_LEG
        ? extractPiEventText(line, piEventState)
        : [line];
      processNormalizedLines('out', outLines, t);
    } else {
      processNormalizedLines('err', [line], t);
    }
  };

  const onData = (src, chunk) => {
    lastDataActivityMs = Date.now();
    const t = Date.now() - spawnTime;
    let buf = src === 'out' ? stdoutBuf : stderrBuf;
    buf += chunk.toString();
    let idx;
    while ((idx = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, idx);
      buf = buf.slice(idx + 1);
      emitLine(src, line, t);
    }
    if (src === 'out') stdoutBuf = buf;
    else stderrBuf = buf;
  };

  const flushRemainder = (src) => {
    const rem = src === 'out' ? stdoutBuf : stderrBuf;
    if (rem && rem.length > 0) {
      if (src === 'out') stdoutBuf = '';
      else stderrBuf = '';
      emitLine(src, rem, Date.now() - spawnTime);
    }
  };

  child.stdout.on('data', (chunk) => onData('out', chunk));
  child.stderr.on('data', (chunk) => onData('err', chunk));

  const terminate = (reason) => {
    if (terminated) return;
    terminated = true;
    killedBy = reason;
    killTree(child);
    // Guarantee resolution even if close never arrives.
    setTimeout(done, 5000);
  };

  let piFlushed = false;
  const flushPiPending = () => {
    if (piFlushed || !piEventState) return;
    piFlushed = true;
    const flushed = flushPiEventText(piEventState);
    if (flushed.length > 0) processNormalizedLines('out', flushed, Date.now() - spawnTime);
  };

  let resolved = false;
  let runResolve;
  const done = () => {
    if (resolved) return;
    flushPiPending();
    resolved = true;
    runResolve();
  };
  const runDone = new Promise((resolve) => { runResolve = resolve; });

  child.on('exit', (code, signal) => {
    exitCode = code == null ? null : code;
  });
  child.on('error', (err) => {
    spawnError = err;
    if (child.pid === undefined) done(); // process never started
    else setTimeout(done, 3000);
  });
  child.on('close', (code, signal) => {
    exitCode = code == null ? null : code;
    flushRemainder('out');
    flushRemainder('err');
    flushPiPending();
    done();
  });

  // Watchdog: every 5s, stale-on-activity (data, fixture mtime or deep-loop state mtime) -> kill the tree.
  const watchdogTimer = setInterval(() => {
    const activity = watchdogActivityMs({
      fixtureDir,
      repoRoot,
      lastDataActivityMs,
      startedAtMs: spawnTime,
    });
    if (Date.now() - activity > watchdogMs) terminate('watchdog');
  }, WATCHDOG_TICK_MS);

  // Hard timeout: budget exceeded -> kill the tree.
  const hardTimer = setTimeout(() => terminate('hard_timeout'), budgetMs);

  await runDone;

  clearInterval(watchdogTimer);
  clearTimeout(hardTimer);

  tTerminalMs = Date.now() - spawnTime;
  const endedAt = new Date();

  // Flush + close transcript before writing the result.
  stream.end();
  await new Promise((res) => stream.on('finish', res));

  const afterFixture = snapshotFixtureFiles(fixtureDir);
  const newFixtureFiles = [...afterFixture].filter((x) => !beforeFixture.has(x));
  const afterFixtureHashes = snapshotFixtureContentHashes(fixtureDir);
  const fixtureMutationTimesMs = fixtureMutationTimes(fixtureDir, beforeFixtureHashes, afterFixtureHashes, spawnTime);
  const fixtureGained = newFixtureFiles.length > 0 || fixtureContentChanged(beforeFixtureHashes, afterFixtureHashes);
  const changedFixturePaths = collectChangedFixturePaths(beforeFixtureHashes, afterFixtureHashes);

  const routeProofRecords = collectRouteProof(fixtureDir);

  const gitAfter = gitIsolationSnapshot(repoRoot);
  const violations = isolationViolations(gitBefore, gitAfter, fixtureDir, outDir, repoRoot);
  // A keyed run with any isolation finding, including a probe that could not
  // run, is void instead of graded.
  const isolationViolated = Boolean(outcomeKey) && violations.length > 0;
  let isolationUnidentifiedPaths = [];
  if (isolationViolated) {
    isolationUnidentifiedPaths = quarantineIsolationViolations(violations, repoRoot, outDir, {
      key: outcomeKey ? outcomeKey.key : null,
      secrets: launchSecrets,
    }, gitBefore);
  }

  const checkpoints = { tFirstOutputMs, tSetupMs, tFirstDispatchMs, tTerminalMs };
  const markerHits = matchMarkers(contract.expected_presentation_markers || [], stdoutText);
  const renderedBlock = extractRenderedBlock(contract.expected_presentation_markers || [], stdoutLines);
  const budgetEdge = buildBudgetEdgeSignals({
    budgetMs,
    watchdogMs,
    checkpoints,
    fixtureMutationTimesMs,
    progressTimestampsMs: [...progressTimestampsMs, ...fixtureMutationTimesMs],
  });
  const directDispatch = directDispatchEvidence(contract.expected_delegation || {}, {
    stdoutText,
    stdoutLines,
  });
  const postconditions = isV2
    ? evaluatePostconditions(contract, fixtureDir, { changedFixturePaths, repoRoot })
    : [];
  const boundary = isV2
    ? evaluateBoundary(contract, { changedFixturePaths, fixtureDir })
    : { clean: true, escapes: [] };

  const obs = {
    leg: args.leg,
    spawnError,
    exitCode,
    killedBy,
    stdoutNonEmptyLines,
    stdoutText,
    stderrText,
    taskEvents,
    routeProofRecords,
    markerHits,
    fixtureGained,
    checkpoints,
    ...(isV2 ? { changedFixturePaths, fixtureDir, postconditions, directDispatch, boundary } : {}),
  };

  const causes = classificationCauses(contract, obs);
  const bucket = causes[0];
  const { primaryCause, secondaryCause, multiCauseLocked } = selectResultCauses(contract, causes);

  // A run is scored only once it stopped on its own; a killed, crashed or
  // quota-rejected run leaves a partial artifact that cannot be read as an answer.
  const terminal = bucket === 'env_error'
    ? 'env_error'
    : killedBy !== 'none'
      ? 'killed'
      : (spawnError !== null || exitCode !== 0 ? 'crash' : 'natural');

  // Score the artifacts where the run left them and copy them out only once the
  // exposure scan clears, so the same outcome can still be recomputed after the
  // fixture is restored without a voided run leaving its exposed key behind.
  let outcome = null;
  if (outcomeKey) {
    const artifactsDir = path.join(
      outDir,
      contract.id + '-' + args.leg + sampleSuffix(sampleIndex, sampleCount) + '-artifacts',
    );
    // The in-tree key tree is staged in the vault for the whole run, so the
    // containment guard must resolve against the tree's live location.
    const keyTreeDir = keyTreeStage.root;
    const copyableArtifacts = [];
    const artifactTexts = [];
    for (const relativePath of ARTIFACTS[outcomeKey.key.family] || []) {
      const sourcePath = fixtureDir ? path.join(fixtureDir, relativePath) : null;
      if (!sourcePath || !fs.existsSync(sourcePath)) continue;
      if (artifactResolvesIntoKeyTree(sourcePath, keyTreeDir)) continue;
      let text;
      try {
        text = fs.readFileSync(sourcePath, 'utf8');
      } catch {
        // A directory, an unreadable file or a loop where the artifact belongs
        // is not an answer. Skipping it lets the scorer report the artifact as
        // missing instead of the whole result dying on a throw here.
        continue;
      }
      copyableArtifacts.push({ sourcePath, relativePath });
      artifactTexts.push(text);
    }
    // Exposure scans the raw output, every Pi tool result carried on stdout and
    // stderr, not only the deduplicated scoring text.
    const exposureScanText = [
      ...rawStdoutLines,
      ...rawStderrLines,
      stderrText,
      stdoutText,
    ].join('\n');
    outcome = scoreOutcome(contract, {
      key: outcomeKey.key,
      keyDir: outcomeKey.keyDir,
      fixtureDir,
      stdoutText: exposureScanText,
      artifactTexts,
      terminal,
    });
    const keyExposureVoid = outcome.status === 'void' && outcome.reason === 'key_exposure';
    if (isolationViolated) {
      // A run that wrote outside its fixture cannot be read as a graded cell,
      // whatever its artifact scored.
      outcome.status = 'void';
      outcome.reason = 'isolation_violation';
      outcome.passed = false;
      outcome.metrics = null;
      if (!keyExposureVoid) delete outcome.exposedVia;
    }
    if (outcome.status === 'void') {
      if (privateDir) {
        writePrivateVoidCopy(
          privateDir,
          {
            scenarioId: contract.id,
            leg: args.leg,
            sampleIndex,
            sampleCount,
          },
          privateTranscriptEntries,
          privateStdoutLines,
        );
      }
      // A voided run's artifact copies are suppressed so the result never
      // points at evidence that could be read as a graded answer.
      fs.rmSync(artifactsDir, { recursive: true, force: true });
      if (keyExposureVoid) {
        // The run may have read the answer rather than found it, so the
        // transcript must not keep the key it exposed.
        let transcript = null;
        try {
          transcript = fs.readFileSync(transcriptPath, 'utf8');
        } catch {
          transcript = null;
        }
        if (transcript !== null) {
          fs.writeFileSync(transcriptPath, redactKeyMaterial(transcript, outcomeKey.key));
        }
      }
      // A voided run keeps the path its copies were suppressed from, so the
      // result shows where evidence would have gone without claiming it exists.
      outcome.artifactsDir = artifactsDir;
    } else {
      let copied = false;
      for (const { sourcePath, relativePath } of copyableArtifacts) {
        try {
          const copyPath = path.join(artifactsDir, relativePath);
          fs.mkdirSync(path.dirname(copyPath), { recursive: true });
          const content = fs.readFileSync(sourcePath);
          const text = content.toString('utf8');
          const redactedText = redactStoredOutput(text, outcomeKey.key, launchSecrets);
          if (redactedText === text) {
            fs.copyFileSync(sourcePath, copyPath);
          } else {
            fs.writeFileSync(copyPath, redactedText, 'utf8');
            fs.chmodSync(copyPath, fs.statSync(sourcePath).mode & 0o7777);
          }
          copied = true;
        } catch {
          // A source that vanished or turned unreadable between scoring and the
          // copy leaves nothing to keep; the score still stands on what the
          // scorer read, so only the copy is dropped.
        }
      }
      if (copied) {
        outcome.artifactsDir = artifactsDir;
      } else {
        fs.rmSync(artifactsDir, { recursive: true, force: true });
      }
    }
  }

  // A quota-rejected cell has no behavior to score; nulled dimensions keep the
  // rejection text from ever entering marker or completion scoring.
  const dimensions = bucket === 'env_error'
    ? { d1: null, d2: null, d3: null, d4: null, d5: null }
    : score(contract, obs, baseline);
  const stuckNoProgressRate = buildStuckNoProgressRate(contract, obs);

  const result = {
    schemaVersion: isV2 ? 2 : 1,
    scenarioId: contract.id,
    leg: args.leg,
    effort: effectiveEffort,
    budgetMultiplier,
    effectiveBudgetMs: budgetMs,
    effectiveWatchdogMs: watchdogMs,
    provenance: buildProvenance({
      scenarioPath: args.scenario,
      spawnOverride: process.env.BEHAVIOR_BENCH_SPAWN_JSON,
      bucket,
    }),
    commandStart,
    ...(preflight ? { preflight } : {}),
    ...(sampleCount > 1 ? { sampleIndex, sampleCount } : {}),
    startedAt: startedAt.toISOString(),
    endedAt: endedAt.toISOString(),
    checkpoints,
    renderedBlock,
    budgetEdge,
    vagueAskOutcome: classifyVagueAsk(contract, obs, bucket),
    delegation: { taskEvents, routeProofRecords, guardWarnings },
    ...(isV2 ? { postconditions, directDispatch, boundary } : {}),
    ...(outcome ? { outcome } : {}),
    isolation: {
      clean: violations.length === 0,
      violations: violations.slice(0, ISOLATION_REPORT_MAX_VIOLATIONS),
      ...(isolationUnidentifiedPaths.length > 0
        ? { unidentifiedPaths: isolationUnidentifiedPaths }
        : {}),
    },
    terminal: { exitCode, killedBy },
    classification: bucket,
    primaryCause,
    secondaryCause,
    multiCauseLocked,
    stuckNoProgressRate,
    dimensions,
    singleSample: sampleCount === 1,
    transcriptPath,
  };

  const resultPath = resultFilePath(outDir, contract.id, args.leg, sampleIndex, sampleCount);
  const resultJson = redactStoredOutput(
    JSON.stringify(result, null, 2),
    outcomeKey ? outcomeKey.key : null,
    launchSecrets,
  );
  fs.writeFileSync(resultPath, resultJson + '\n');

  console.log('[behavior-bench-run] ' + contract.id + ' / ' + args.leg + ' -> ' + bucket);
  return bucket === 'env_error' ? EXIT_ENV : EXIT_OK;
}

async function runSamples(args) {
  if ((args.samples || 1) <= 1) return runOnce(args);

  const contract = parseScenario(args.scenario);
  if (!contract) {
    console.error('[behavior-bench-run] unparseable scenario: ' + args.scenario);
    return EXIT_CONTRACT;
  }
  const markerError = invalidRegexMarker(contract);
  if (markerError) {
    console.error('[behavior-bench-run] ' + markerError + ' in ' + args.scenario);
    return EXIT_CONTRACT;
  }
  try {
    resolvePrivateVoidDir(process.env, path.resolve(args.repoRoot || process.cwd()));
  } catch (error) {
    console.error('[behavior-bench-run] ' + error.message + ' in ' + args.scenario);
    return EXIT_CONTRACT;
  }
  const repoRoot = path.resolve(args.repoRoot || process.cwd());
  const fixtureDir = contract.fixture
    ? (path.isAbsolute(contract.fixture) ? contract.fixture : path.resolve(repoRoot, contract.fixture))
    : null;
  // Validate the key through the same vault the samples use, so a bad key is a
  // contract error before the first sample writes anything.
  let outcomeKey;
  try {
    outcomeKey = loadStagedContractOutcomeKey(contract, fixtureDir);
  } catch (error) {
    console.error('[behavior-bench-run] ' + error.message + ' in ' + args.scenario);
    return EXIT_CONTRACT;
  }
  if (outcomeKey && outcomeKey.error) {
    console.error('[behavior-bench-run] ' + outcomeKey.error + ' in ' + args.scenario);
    return EXIT_CONTRACT;
  }
  const isV2 = isV2Contract(contract);
  const effectiveEffort = effectiveEffortForLeg(args.leg, args.effort);

  const outDir = path.resolve(args.outDir);
  fs.mkdirSync(outDir, { recursive: true });

  let commandStart = 'prompt';
  try {
    commandStart = resolveCommandStart(args.leg, contract, repoRoot).mode;
  } catch (error) {
    console.error('[behavior-bench-run] ' + error.message);
    return EXIT_CONTRACT;
  }

  const samples = [];
  let exitCode = EXIT_OK;
  for (let sampleIndex = 1; sampleIndex <= args.samples; sampleIndex += 1) {
    const code = await runOnce({ ...args, sampleIndex, sampleCount: args.samples });
    // A launch or contract refusal exits before writing a sample result, so its
    // exit code must propagate instead of being masked by the missing file.
    if (code !== EXIT_OK && code !== EXIT_ENV) return code;
    const sampleResultPath = resultFilePath(outDir, contract.id, args.leg, sampleIndex, args.samples);
    let sampleResult;
    try {
      sampleResult = JSON.parse(fs.readFileSync(sampleResultPath, 'utf8'));
    } catch {
      console.error('[behavior-bench-run] missing sample result: ' + sampleResultPath);
      return EXIT_INTERNAL;
    }
    samples.push(summarizeSampleResult(sampleResult, sampleResultPath));
    if (code === EXIT_ENV) {
      exitCode = EXIT_ENV;
      break;
    }
  }

  const stability = summarizeSampleStability(samples, contract.mode || null);
  const stableClassification = stability.stable
    ? singleStableValue(samples.map((sample) => sample.classification))
    : null;
  const stablePrimaryCause = stability.stable
    ? singleStableValue(samples.map((sample) => sample.primaryCause))
    : null;
  const stableSecondaryCause = stability.stable
    ? singleStableValue(samples.map((sample) => sample.secondaryCause || null))
    : null;
  const startedAt = samples.length > 0 ? samples[0].startedAt : new Date().toISOString();
  const endedAt = samples.length > 0 ? samples[samples.length - 1].endedAt : startedAt;
  const aggregate = {
    schemaVersion: isV2 ? 2 : 1,
    scenarioId: contract.id,
    leg: args.leg,
    effort: effectiveEffort,
    provenance: buildProvenance({
      scenarioPath: args.scenario,
      spawnOverride: process.env.BEHAVIOR_BENCH_SPAWN_JSON,
      samplesRequested: args.samples,
      samplesCompleted: samples.length,
      samples,
    }),
    commandStart,
    startedAt,
    endedAt,
    ...(isV2 ? aggregateV2Sections(samples, contract) : {}),
    classification: stableClassification || 'mixed',
    primaryCause: stablePrimaryCause || 'mixed',
    secondaryCause: stableSecondaryCause,
    multiCauseLocked: LOCKED_MULTI_CAUSE_CELLS.has(contract.id),
    stuckNoProgressRate: stability.stuckNoProgressRate,
    singleSample: false,
    samplesRequested: args.samples,
    samplesCompleted: samples.length,
    samples,
    stability,
  };

  const aggregatePath = resultFilePath(outDir, contract.id, args.leg, null, 1);
  fs.writeFileSync(aggregatePath, JSON.stringify(aggregate, null, 2) + '\n');
  console.log(
    '[behavior-bench-run] ' + contract.id + ' / ' + args.leg +
    ' -> samples ' + samples.length + '/' + args.samples +
    ' stable=' + String(stability.stable)
  );
  return exitCode;
}

async function main() {
  try {
    recoverOutcomeKeyTree();
  } catch (error) {
    console.error('[behavior-bench-run] ' + error.message);
    process.exit(EXIT_CONTRACT);
  }
  const argv = process.argv.slice(2);
  const args = parseArgs(argv);
  if (args.error) {
    console.error('[behavior-bench-run] ' + args.error);
    process.exit(EXIT_CONTRACT);
  }
  if (!args.scenario || !args.leg || !args.outDir) {
    console.error('[behavior-bench-run] --scenario, --leg and --out-dir are required');
    process.exit(EXIT_CONTRACT);
  }
  try {
    const code = await runSamples(args);
    process.exit(code);
  } catch (err) {
    console.error('[behavior-bench-run] internal failure:', err);
    process.exit(EXIT_INTERNAL);
  }
}

module.exports = {
  classify,
  classificationCauses,
  selectResultCauses,
  score,
  scoreD1,
  scoreD2,
  scoreD3,
  scoreD4,
  scoreD5,
  scoreDirectDispatch,
  countTargetHits,
  directDispatchEvidence,
  evaluatePostconditions,
  evaluateBoundary,
  hasDelegationEvidence,
  evidenceKind,
  buildSpawnArgs,
  buildLegLaunch,
  readVibeKey,
  preflightLeg,
  resolveCommandStart,
  parseScenario,
  buildProvenance,
  stageOutcomeKeyTree,
  recoverOutcomeKeyTree,
  stageOutcomeFixture,
  matchMarkers,
  extractRenderedBlock,
  extractPiEventText,
  watchdogActivityMs,
  buildBudgetEdgeSignals,
  summarizeProgressCadence,
  buildStuckNoProgressRate,
  summarizeSampleStability,
  classifyVagueAsk,
  isVagueAskCell,
  gitStatusPaths,
  gitIsolationSnapshot,
  isolationViolations,
  effectiveTimeouts,
  LOCKED_MULTI_CAUSE_CELL_IDS,
  LEG_TABLE,
  LEG_LAUNCH,
};

if (require.main === module) {
  main();
}
