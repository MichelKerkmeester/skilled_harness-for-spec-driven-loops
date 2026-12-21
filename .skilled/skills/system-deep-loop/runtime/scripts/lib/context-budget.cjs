#!/usr/bin/env node
// ───────────────────────────────────────────────────────────────────
// MODULE: Context Budget
// ───────────────────────────────────────────────────────────────────
'use strict';

// Translates an executor context budget into the controls one executor kind
// exposes. Only controls the kind is known to expose are mapped; a control with
// no known surface reads not-supported and is reported, never guessed. A kind
// with no subprocess (native) takes no flags: it runs inside the parent session
// and inherits that session's context handling.

// ─────────────────────────────────────────────────────────────────────────────
// 1. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

// The reason each unsupported control carries, per kind. A reason names the
// missing surface, so the report says what would have to exist.
const NOT_SUPPORTED = Object.freeze({
  native: 'native runs inside the parent session and inherits its context handling; no per-executor control exists',
  'cli-opencode': {
    // OpenCode compacts at the model's window minus compaction.buffer, so an absolute
    // token threshold would need each model's window, which the command builder does
    // not know.
    compactAtTokens: 'compaction triggers at the model window minus compaction.buffer; no absolute token threshold exists',
  },
  'cli-pi': {
    // Pi compacts at the model's window minus compaction.reserveTokens, read only from
    // settings files, and compaction stays off by deliberate default, so the switch is
    // never flipped on a budget's behalf.
    compactAtTokens: 'compaction triggers at the model window minus reserveTokens, set only in settings files; compaction stays off by deliberate default',
    toolOutputBytes: 'the tool output caps are fixed constants with no setting, flag or environment variable',
  },
});

// Claude Code ignores an auto-compact window below this many tokens, so a lower
// threshold sets the floor window and a percentage of it instead.
const CLAUDE_MIN_COMPACT_WINDOW = 100000;

// Codex counts tool output in approximate tokens. Its open-source truncation
// code estimates four bytes per token, so a byte cap converts at that ratio and
// the resulting cap is approximate, as Codex's own count is.
const CODEX_BYTES_PER_TOKEN = 4;

// ─────────────────────────────────────────────────────────────────────────────
// 2. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

function isBudget(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

// The controls a budget actually sets, in a stable order.
function setControls(budget) {
  const controls = [];
  if (Number.isInteger(budget.compactAtTokens)) controls.push('compactAtTokens');
  if (Number.isInteger(budget.toolOutputBytes)) controls.push('toolOutputBytes');
  if (budget.skipProjectContext === true) controls.push('skipProjectContext');
  return controls;
}

function notSupportedEntry(kind, control) {
  const reasons = NOT_SUPPORTED[kind];
  const reason = typeof reasons === 'string'
    ? reasons
    : (reasons && reasons[control]) || `no ${control} control is known for this executor`;
  return { control, reason };
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. TRANSLATION
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Translate a context budget into one kind's controls.
 *
 * @param {string} kind - The executor kind, one of the EXECUTOR_KINDS roster.
 * @param {Object|null} budget - The contextBudget block, or null for no budget.
 * @returns {{kind:string,args:string[],env:Object,configToml:Object,configJson:Object,applied:Array,notSupported:Array,keepProjectPlugins?:boolean}}
 *   args holds argv entries, env holds environment entries, configToml holds the
 *   lines a kind writes into its own TOML config file, and configJson holds the
 *   keys a kind merges into its inline JSON config. applied and notSupported
 *   report what each set control mapped to. keepProjectPlugins is set only when the
 *   caller must point OPENCODE_CONFIG_DIR at buildOpencodePluginConfigDir's folder.
 */
function applyContextBudget(kind, budget) {
  const result = {
    kind,
    args: [],
    env: {},
    configToml: { topLevel: [], sections: [] },
    configJson: {},
    applied: [],
    notSupported: [],
  };
  if (!isBudget(budget)) return result;
  const controls = setControls(budget);
  if (controls.length === 0) return result;

  const unsupported = (control) => {
    result.notSupported.push(notSupportedEntry(kind, control));
  };
  const applied = (control, surface, detail) => {
    result.applied.push({ control, surface, detail });
  };

  switch (kind) {
    case 'cli-codex':
      if (controls.includes('compactAtTokens')) {
        result.args.push('-c', `model_auto_compact_token_limit=${budget.compactAtTokens}`);
        applied('compactAtTokens', 'flag', `-c model_auto_compact_token_limit=${budget.compactAtTokens}`);
      }
      if (controls.includes('toolOutputBytes')) {
        const tokens = Math.ceil(budget.toolOutputBytes / CODEX_BYTES_PER_TOKEN);
        result.args.push('-c', `tool_output_token_limit=${tokens}`);
        applied(
          'toolOutputBytes',
          'flag',
          `-c tool_output_token_limit=${tokens} (${budget.toolOutputBytes} bytes at ${CODEX_BYTES_PER_TOKEN} bytes per token)`,
        );
      }
      if (controls.includes('skipProjectContext')) {
        result.args.push('-c', 'project_doc_max_bytes=0');
        applied('skipProjectContext', 'flag', '-c project_doc_max_bytes=0');
      }
      break;
    case 'cli-claude-code':
      if (controls.includes('compactAtTokens')) {
        if (budget.compactAtTokens >= CLAUDE_MIN_COMPACT_WINDOW) {
          result.env.CLAUDE_CODE_AUTO_COMPACT_WINDOW = String(budget.compactAtTokens);
          applied('compactAtTokens', 'env', `CLAUDE_CODE_AUTO_COMPACT_WINDOW=${budget.compactAtTokens}`);
        } else {
          const percent = Math.max(1, Math.ceil((budget.compactAtTokens * 100) / CLAUDE_MIN_COMPACT_WINDOW));
          result.env.CLAUDE_CODE_AUTO_COMPACT_WINDOW = String(CLAUDE_MIN_COMPACT_WINDOW);
          result.env.CLAUDE_AUTOCOMPACT_PCT_OVERRIDE = String(percent);
          applied(
            'compactAtTokens',
            'env',
            `CLAUDE_CODE_AUTO_COMPACT_WINDOW=${CLAUDE_MIN_COMPACT_WINDOW} CLAUDE_AUTOCOMPACT_PCT_OVERRIDE=${percent} (the window floor, compacting at ${percent} percent of it)`,
          );
        }
      }
      if (controls.includes('toolOutputBytes')) {
        // bashOutputMaxChars sizes what reaches the model inline; the older
        // BASH_MAX_OUTPUT_LENGTH variable only sizes the read-back window. Claude
        // Code clamps the setting into its own allowed range.
        const settings = JSON.stringify({ bashOutputMaxChars: budget.toolOutputBytes });
        result.args.push('--settings', settings);
        applied('toolOutputBytes', 'flag', `--settings ${settings}`);
      }
      if (controls.includes('skipProjectContext')) {
        result.env.CLAUDE_CODE_DISABLE_CLAUDE_MDS = '1';
        applied('skipProjectContext', 'env', 'CLAUDE_CODE_DISABLE_CLAUDE_MDS=1');
      }
      break;
    case 'cli-opencode':
      if (controls.includes('compactAtTokens')) unsupported('compactAtTokens');
      if (controls.includes('toolOutputBytes')) {
        result.configJson.tool_output = { max_bytes: budget.toolOutputBytes };
        applied('toolOutputBytes', 'inline-config', `OPENCODE_CONFIG_CONTENT tool_output.max_bytes=${budget.toolOutputBytes}`);
      }
      if (controls.includes('skipProjectContext')) {
        // One switch gates the project config file and project instruction discovery, but
        // with it set OpenCode falls back to ~/.claude/CLAUDE.md, so the Claude Code prompt
        // switch goes with it. The project switch also drops the repository's plugins,
        // which carry its guard hooks, so the caller restores them through a per-run
        // config folder built by buildOpencodePluginConfigDir.
        result.env.OPENCODE_DISABLE_PROJECT_CONFIG = '1';
        result.env.OPENCODE_DISABLE_CLAUDE_CODE_PROMPT = '1';
        result.keepProjectPlugins = true;
        applied(
          'skipProjectContext',
          'env',
          'OPENCODE_DISABLE_PROJECT_CONFIG=1 OPENCODE_DISABLE_CLAUDE_CODE_PROMPT=1 OPENCODE_CONFIG_DIR=<per-run folder keeping the global config and every global and project plugin>',
        );
      }
      break;
    case 'cli-pi':
      if (controls.includes('compactAtTokens')) unsupported('compactAtTokens');
      if (controls.includes('toolOutputBytes')) unsupported('toolOutputBytes');
      if (controls.includes('skipProjectContext')) {
        result.args.push('--no-context-files');
        applied('skipProjectContext', 'flag', '--no-context-files');
      }
      break;
    case 'cli-mistral-vibe':
      if (controls.includes('compactAtTokens')) {
        // The top-level threshold fills every model row without its own, which covers
        // the repository's roster rows; Vibe moves a value outside the window's
        // allowed range into it with a warning.
        result.configToml.topLevel.push(`auto_compact_threshold = ${budget.compactAtTokens}`);
        applied('compactAtTokens', 'config-file', `auto_compact_threshold = ${budget.compactAtTokens}`);
      }
      if (controls.includes('toolOutputBytes')) {
        result.configToml.sections.push({ name: 'tools.bash', lines: [`max_output_bytes = ${budget.toolOutputBytes}`] });
        applied('toolOutputBytes', 'config-file', `[tools.bash] max_output_bytes = ${budget.toolOutputBytes}`);
      }
      if (controls.includes('skipProjectContext')) {
        result.configToml.topLevel.push('include_project_context = false');
        applied('skipProjectContext', 'config-file', 'include_project_context = false');
      }
      break;
    default:
      // Native and any kind without a command surface: every set control reads
      // not-supported with the inherited-session reason.
      for (const control of controls) unsupported(control);
      break;
  }
  return result;
}

// One stderr line per not-supported control, so a budget that asks for a
// control the kind cannot honor says so where the run is watched.
function formatNotSupportedWarnings(translation) {
  return translation.notSupported.map(
    (entry) => `[context-budget] ${translation.kind}: ${entry.control} not supported: ${entry.reason}`,
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. CONFIG FILE SURFACE
// ─────────────────────────────────────────────────────────────────────────────

// Write a config-file-surface translation into an executor config file. Top-level
// keys land before the first section header, and a section's keys land inside
// that section, so an appended key never falls into a section it does not belong
// to. An existing key is replaced rather than duplicated, because a duplicate
// key or section header is a TOML error.
function applyConfigToml(configPath, configToml, fs) {
  const fileSystem = fs || require('fs');
  // The final newline is set aside before the split, so the empty string it would leave
  // never counts as the file's last line: keys appended at the end then land inside the
  // last section, and the newline is restored on write.
  const text = fileSystem.readFileSync(configPath, 'utf8');
  const endsWithNewline = text.endsWith('\n');
  const lines = (endsWithNewline ? text.slice(0, -1) : text).split('\n');

  const isSectionHeader = (line) => /^\s*\[\[?[^\]]+\]\]?\s*$/.test(line);
  const keyName = (keyLine) => keyLine.split('=')[0].trim();
  const findKey = (key, from, to) => {
    for (let i = from; i < to; i += 1) {
      const trimmed = lines[i].trim();
      if (trimmed.startsWith(`${key} =`) || trimmed.startsWith(`${key}=`)) return i;
    }
    return -1;
  };
  const sectionEndFrom = (headerIndex) => {
    for (let i = headerIndex + 1; i < lines.length; i += 1) {
      if (isSectionHeader(lines[i])) return i;
    }
    return lines.length;
  };

  for (const keyLine of configToml.topLevel || []) {
    let firstSection = lines.findIndex((line) => isSectionHeader(line));
    if (firstSection === -1) firstSection = lines.length;
    const existing = findKey(keyName(keyLine), 0, firstSection);
    if (existing !== -1) lines[existing] = keyLine;
    else lines.splice(firstSection, 0, keyLine);
  }

  for (const section of configToml.sections || []) {
    let headerIndex = lines.findIndex((line) => line.trim() === `[${section.name}]`);
    if (headerIndex === -1) {
      if (lines.length > 0 && lines[lines.length - 1].trim() !== '') lines.push('');
      lines.push(`[${section.name}]`);
      headerIndex = lines.length - 1;
    }
    for (const keyLine of section.lines) {
      const end = sectionEndFrom(headerIndex);
      const existing = findKey(keyName(keyLine), headerIndex + 1, end);
      if (existing !== -1) lines[existing] = keyLine;
      else lines.splice(end, 0, keyLine);
    }
  }

  fileSystem.writeFileSync(configPath, lines.join('\n') + (endsWithNewline ? '\n' : ''), 'utf8');
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. INLINE CONFIG SURFACE
// ─────────────────────────────────────────────────────────────────────────────

function deepMerge(base, overlay) {
  const merged = { ...base };
  for (const [key, value] of Object.entries(overlay)) {
    merged[key] = isBudget(value) && isBudget(merged[key]) ? deepMerge(merged[key], value) : value;
  }
  return merged;
}

// Merge a translation's inline config keys into the inline JSON config a command
// already carries, so a budget key never drops a key the caller set. Returns the
// base unchanged when the budget adds no key, and throws on a base that is not a
// JSON object, because overwriting it would silently drop the caller's config.
function mergeConfigContent(base, configJson) {
  if (!isBudget(configJson) || Object.keys(configJson).length === 0) return base;
  let parsed = {};
  if (typeof base === 'string' && base.trim() !== '') {
    try {
      parsed = JSON.parse(base);
    } catch (error) {
      throw new Error(`context budget cannot merge into the inline config: not valid JSON (${error.message})`);
    }
    if (!isBudget(parsed)) {
      throw new Error('context budget cannot merge into the inline config: it is not a JSON object');
    }
  }
  return JSON.stringify(deepMerge(parsed, configJson));
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. OPENCODE PLUGIN CONFIG FOLDER
// ─────────────────────────────────────────────────────────────────────────────

const OPENCODE_PLUGIN_DIRS = ['plugin', 'plugins'];
const OPENCODE_PLUGIN_FILE = /\.(js|mjs|ts)$/;

// The global OpenCode config folder the run would read without an override.
function opencodeGlobalConfigDir(env, os) {
  if (env.OPENCODE_CONFIG_DIR) return env.OPENCODE_CONFIG_DIR;
  const path = require('path');
  if (env.XDG_CONFIG_HOME) return path.join(env.XDG_CONFIG_HOME, 'opencode');
  return path.join(env.HOME || os.homedir(), '.config', 'opencode');
}

// Every .opencode folder from the project root up to the enclosing git root, outermost
// first, which are the folders OpenCode reads project plugins from.
function opencodeProjectDirs(projectRoot, fileSystem) {
  const path = require('path');
  const dirs = [];
  let current = path.resolve(projectRoot);
  for (;;) {
    const candidate = path.join(current, '.opencode');
    if (fileSystem.existsSync(candidate)) dirs.unshift(candidate);
    if (fileSystem.existsSync(path.join(current, '.git'))) break;
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return dirs;
}

/**
 * Build a per-run OpenCode config folder that keeps the global config and every plugin.
 *
 * OPENCODE_CONFIG_DIR replaces the global folder rather than adding to it, and the
 * project-config switch drops the repository's plugins, so the folder links each global
 * entry except the plugin folders and gathers the global and project plugin files into one
 * real plugins folder. The inline plugin config key cannot do this: OpenCode refuses file
 * entries there and loads nothing from a folder entry. The folder sits in the OS temp
 * folder, never in a lineage or artifact folder, because those live inside spec packets
 * where the links could be committed.
 *
 * @param {Object} input
 * @param {string} input.projectRoot - The folder the OpenCode call runs in.
 * @param {Object} [input.env] - The parent environment.
 * @param {Object} [input.fs] - A file system module, for tests.
 * @param {Object} [input.os] - An os module, for tests.
 * @returns {string} The folder to pass as OPENCODE_CONFIG_DIR.
 */
function buildOpencodePluginConfigDir({ projectRoot, env = process.env, fs, os } = {}) {
  const fileSystem = fs || require('fs');
  const osModule = os || require('os');
  const path = require('path');
  const dir = fileSystem.mkdtempSync(path.join(osModule.tmpdir(), 'skilled-opencode-config-'));
  const pluginsDir = path.join(dir, 'plugins');
  fileSystem.mkdirSync(pluginsDir);

  const globalDir = opencodeGlobalConfigDir(env, osModule);
  const globalEntries = fileSystem.existsSync(globalDir) ? fileSystem.readdirSync(globalDir) : [];
  for (const entry of globalEntries) {
    if (OPENCODE_PLUGIN_DIRS.includes(entry)) continue;
    fileSystem.symlinkSync(path.join(globalDir, entry), path.join(dir, entry));
  }

  const linked = new Set();
  const linkedSources = new Set();
  const linkPluginsFrom = (base) => {
    for (const name of OPENCODE_PLUGIN_DIRS) {
      const from = path.join(base, name);
      if (!fileSystem.existsSync(from)) continue;
      for (const file of fileSystem.readdirSync(from).sort()) {
        if (!OPENCODE_PLUGIN_FILE.test(file)) continue;
        // The global folder can be a project .opencode folder too (a worktree session
        // started with OPENCODE_CONFIG_DIR pointing at it), so one file is reached twice.
        // Link each real file once, or OpenCode loads the same plugin twice.
        const source = fileSystem.realpathSync(path.join(from, file));
        if (linkedSources.has(source)) continue;
        linkedSources.add(source);
        // Two plugins sharing a file name both load: the later one takes a numbered name.
        const ext = path.extname(file);
        const stem = file.slice(0, -ext.length);
        let target = file;
        for (let n = 2; linked.has(target); n += 1) target = `${stem}-${n}${ext}`;
        linked.add(target);
        fileSystem.symlinkSync(path.join(from, file), path.join(pluginsDir, target));
      }
    }
  };
  linkPluginsFrom(globalDir);
  for (const projectDir of opencodeProjectDirs(projectRoot, fileSystem)) linkPluginsFrom(projectDir);
  return dir;
}

// ─────────────────────────────────────────────────────────────────────────────
// 7. REPO DEFAULT
// ─────────────────────────────────────────────────────────────────────────────

// The variable a repository sets to change the budget every new deep-loop config
// starts with. It holds one JSON object, or `off` for no budget.
const CONTEXT_BUDGET_ENV = 'DEEP_LOOP_CONTEXT_BUDGET';

// The shared hook config parser, so this file reads hook-flags.env the same way
// every other reader of it does, including the HOOK_FLAGS_CONFIG override.
const HOOK_FLAGS_MODULE = require('path').join(__dirname, '..', '..', '..', '..', '..', 'hooks', 'shared', 'hook-flags.cjs');

class ContextBudgetUsageError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ContextBudgetUsageError';
  }
}

// The operator config file's entries. A missing parser or file reads as empty,
// so a tree without the hooks folder falls through to the template.
function readHookFlagsFile() {
  try {
    const { loadConfigFile, configPath } = require(HOOK_FLAGS_MODULE);
    return loadConfigFile(configPath());
  } catch {
    return {};
  }
}

/**
 * Parse one budget value as text. Blank reads as unset (undefined), so the
 * caller falls through to the next source; `off` or `null` reads as no budget.
 * A malformed value throws, naming its source, because a budget that fails to
 * parse must never read as unset.
 *
 * @param {string|undefined} raw - The text to parse.
 * @param {string} label - The source name used in an error.
 * @returns {Object|null|undefined}
 */
function parseBudgetText(raw, label) {
  if (typeof raw !== 'string' || raw.trim() === '') return undefined;
  const text = raw.trim();
  if (text.toLowerCase() === 'off' || text === 'null') return null;
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new ContextBudgetUsageError(`${label} must be a JSON object or off, got '${text}'`);
  }
  if (!isBudget(parsed)) {
    throw new ContextBudgetUsageError(`${label} must be a JSON object or off, got '${text}'`);
  }
  for (const control of ['compactAtTokens', 'toolOutputBytes']) {
    const value = parsed[control];
    if (value === undefined || value === null) continue;
    if (!Number.isInteger(value) || value < 1) {
      throw new ContextBudgetUsageError(`${label} control '${control}' must be a positive integer, got '${value}'`);
    }
  }
  if (parsed.skipProjectContext !== undefined && parsed.skipProjectContext !== null
    && typeof parsed.skipProjectContext !== 'boolean') {
    throw new ContextBudgetUsageError(`${label} control 'skipProjectContext' must be a boolean, got '${parsed.skipProjectContext}'`);
  }
  return parsed;
}

/**
 * Resolve the budget a new deep-loop config starts with when no flag or marker
 * sets one: the process environment first, hook-flags.env second, the config
 * template last. The environment wins over the file, the same order the hook
 * flags take, so a per-session value overrides a saved preference.
 *
 * @param {Object} [input]
 * @param {Object} [input.env] - The environment to read, process.env by default.
 * @param {Object} [input.fileConfig] - hook-flags.env entries, read from disk by default.
 * @param {Object|null} [input.templateBudget] - The template's executor.contextBudget.
 * @returns {{budget: Object|null, source: string}}
 */
function resolveDefaultBudget({ env = process.env, fileConfig, templateBudget = null } = {}) {
  const fromEnv = parseBudgetText(env[CONTEXT_BUDGET_ENV], `${CONTEXT_BUDGET_ENV} in the environment`);
  if (fromEnv !== undefined) return { budget: fromEnv, source: 'environment' };
  const file = fileConfig || readHookFlagsFile();
  const fromFile = parseBudgetText(file[CONTEXT_BUDGET_ENV], `${CONTEXT_BUDGET_ENV} in hook-flags.env`);
  if (fromFile !== undefined) return { budget: fromFile, source: 'hook-flags.env' };
  return { budget: isBudget(templateBudget) ? templateBudget : null, source: 'template' };
}

// ─────────────────────────────────────────────────────────────────────────────
// 8. CLI
// ─────────────────────────────────────────────────────────────────────────────

const CLI_USAGE = 'usage: context-budget.cjs resolve-default --template <config.json>';

// Prints the resolved default budget as JSON (or null) on stdout and its source
// on stderr, so a setup step copies the result instead of resolving it by hand.
// Exits 2 on a usage error or a malformed value.
function main(argv) {
  const [command, ...rest] = argv;
  const templateAt = rest.indexOf('--template');
  const templatePath = templateAt === -1 ? undefined : rest[templateAt + 1];
  if (command !== 'resolve-default' || !templatePath) {
    process.stderr.write(`${CLI_USAGE}\n`);
    return 2;
  }
  try {
    let template;
    try {
      template = JSON.parse(require('fs').readFileSync(templatePath, 'utf8'));
    } catch (error) {
      throw new ContextBudgetUsageError(`cannot read the config template ${templatePath}: ${error.message}`);
    }
    const templateBudget = template && template.executor ? template.executor.contextBudget : null;
    const { budget, source } = resolveDefaultBudget({ templateBudget });
    process.stdout.write(`${JSON.stringify(budget)}\n`);
    process.stderr.write(`[context-budget] default from ${source}\n`);
    return 0;
  } catch (error) {
    if (!(error instanceof ContextBudgetUsageError)) throw error;
    process.stderr.write(`[context-budget] ${error.message}\n`);
    return 2;
  }
}

if (require.main === module) {
  process.exitCode = main(process.argv.slice(2));
}

// ─────────────────────────────────────────────────────────────────────────────
// 9. EXPORTS
// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
  CONTEXT_BUDGET_ENV,
  ContextBudgetUsageError,
  applyContextBudget,
  applyConfigToml,
  buildOpencodePluginConfigDir,
  formatNotSupportedWarnings,
  mergeConfigContent,
  parseBudgetText,
  readHookFlagsFile,
  resolveDefaultBudget,
  setControls,
};
