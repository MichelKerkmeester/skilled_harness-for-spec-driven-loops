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
  'cli-codex': {
    toolOutputBytes: 'the known output control tool_output_token_limit is denominated in tokens, not bytes',
  },
  'cli-opencode': {
    compactAtTokens: 'no compaction control is known for this executor',
    toolOutputBytes: 'no tool output cap is known for this executor',
  },
  'cli-pi': {
    // Pi exposes compaction.enabled but no threshold control, and compaction stays
    // off by deliberate default, so a token threshold cannot be honored and the
    // switch is never flipped on a budget's behalf.
    compactAtTokens: 'no compaction threshold control is known for this executor; compaction stays off by deliberate default',
    toolOutputBytes: 'no tool output cap is known for this executor',
  },
  'cli-mistral-vibe': {
    skipProjectContext: 'the include_project_context key is not confirmed in the executor source',
  },
});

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
 * @returns {{kind:string,args:string[],env:Object,configToml:Object,applied:Array,notSupported:Array}}
 *   args holds argv entries for a flag-surface kind, env holds environment
 *   entries for an env-surface kind, and configToml holds the lines a
 *   config-file-surface kind writes into its own config file. applied and
 *   notSupported report what each set control mapped to.
 */
function applyContextBudget(kind, budget) {
  const result = {
    kind,
    args: [],
    env: {},
    configToml: { topLevel: [], sections: [] },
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
      if (controls.includes('toolOutputBytes')) unsupported('toolOutputBytes');
      if (controls.includes('skipProjectContext')) {
        result.args.push('-c', 'project_doc_max_bytes=0');
        applied('skipProjectContext', 'flag', '-c project_doc_max_bytes=0');
      }
      break;
    case 'cli-claude-code':
      if (controls.includes('compactAtTokens')) {
        result.env.CLAUDE_CODE_AUTO_COMPACT_WINDOW = String(budget.compactAtTokens);
        applied('compactAtTokens', 'env', `CLAUDE_CODE_AUTO_COMPACT_WINDOW=${budget.compactAtTokens}`);
      }
      if (controls.includes('toolOutputBytes')) {
        result.env.BASH_MAX_OUTPUT_LENGTH = String(budget.toolOutputBytes);
        applied('toolOutputBytes', 'env', `BASH_MAX_OUTPUT_LENGTH=${budget.toolOutputBytes}`);
      }
      if (controls.includes('skipProjectContext')) {
        result.env.CLAUDE_CODE_DISABLE_CLAUDE_MDS = '1';
        applied('skipProjectContext', 'env', 'CLAUDE_CODE_DISABLE_CLAUDE_MDS=1');
      }
      break;
    case 'cli-opencode':
      if (controls.includes('compactAtTokens')) unsupported('compactAtTokens');
      if (controls.includes('toolOutputBytes')) unsupported('toolOutputBytes');
      if (controls.includes('skipProjectContext')) {
        result.env.OPENCODE_DISABLE_PROJECT_CONFIG = '1';
        applied('skipProjectContext', 'env', 'OPENCODE_DISABLE_PROJECT_CONFIG=1');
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
        result.configToml.topLevel.push(`auto_compact_threshold = ${budget.compactAtTokens}`);
        applied('compactAtTokens', 'config-file', `auto_compact_threshold = ${budget.compactAtTokens}`);
      }
      if (controls.includes('toolOutputBytes')) {
        result.configToml.sections.push({ name: 'tools.bash', lines: [`max_output_bytes = ${budget.toolOutputBytes}`] });
        applied('toolOutputBytes', 'config-file', `[tools.bash] max_output_bytes = ${budget.toolOutputBytes}`);
      }
      if (controls.includes('skipProjectContext')) unsupported('skipProjectContext');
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
  const lines = fileSystem.readFileSync(configPath, 'utf8').split('\n');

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

  fileSystem.writeFileSync(configPath, lines.join('\n'), 'utf8');
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. EXPORTS
// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
  applyContextBudget,
  applyConfigToml,
  formatNotSupportedWarnings,
  setControls,
};
