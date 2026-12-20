#!/usr/bin/env node
// ───────────────────────────────────────────────────────────────────
// MODULE: Usage Per Step
// ───────────────────────────────────────────────────────────────────
'use strict';

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const fs = require('fs');
const path = require('path');

// ─────────────────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const USAGE = 'usage: usage-per-step.cjs [name=] <export.json | run directory>...';
const UNKNOWN = 'UNKNOWN';
// A journal walk stays shallow: the usage record sits a few levels under the
// journal line, and a deeper search would read message bodies for no gain.
const JOURNAL_WALK_MAX_DEPTH = 8;

// ─────────────────────────────────────────────────────────────────────────────
// 3. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

// The export file a positional names: the file itself, or export.json inside the
// directory it names.
function resolveExportPath(positional) {
  let stat = null;
  try {
    stat = fs.statSync(positional);
  } catch {
    return null;
  }
  if (stat.isDirectory()) {
    const candidate = path.join(positional, 'export.json');
    return fs.existsSync(candidate) ? candidate : null;
  }
  return positional;
}

// The executor label a positional carries: the name before '=', or the export's
// parent directory name when no name is given.
function executorNameOf(positional, exportPath) {
  const eq = positional.indexOf('=');
  if (eq > 0) return positional.slice(0, eq);
  const parent = path.basename(path.dirname(exportPath));
  return parent || path.basename(exportPath);
}

function positionalPath(positional) {
  const eq = positional.indexOf('=');
  return eq > 0 ? positional.slice(eq + 1) : positional;
}

function intOrUnknown(value) {
  return Number.isInteger(value) ? value : UNKNOWN;
}

// Walk a parsed journal line for a contextUsage record, bounded in depth so a
// message body is never mistaken for one.
function findContextUsage(node, depth) {
  if (depth > JOURNAL_WALK_MAX_DEPTH || node === null || typeof node !== 'object') return null;
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findContextUsage(item, depth + 1);
      if (found) return found;
    }
    return null;
  }
  for (const [key, value] of Object.entries(node)) {
    if (key === 'contextUsage' && value && typeof value === 'object'
      && Number.isInteger(value.inputTokens)) {
      return value;
    }
    const found = findContextUsage(value, depth + 1);
    if (found) return found;
  }
  return null;
}

// Per-step usage samples from the session journal next to the export, when one
// is present. The journal records the context each step ran with, so its mean
// input per sample cross-checks the export's total-over-steps average.
function readJournalSamples(exportPath) {
  const journalDir = path.join(path.dirname(exportPath), 'session', 'journal');
  let files = [];
  try {
    files = fs.readdirSync(journalDir).filter((name) => name.endsWith('.jsonl'));
  } catch {
    return { present: false, samples: 0, averageInputTokensPerStep: UNKNOWN };
  }
  const inputs = [];
  for (const name of files) {
    let text = '';
    try {
      text = fs.readFileSync(path.join(journalDir, name), 'utf8');
    } catch {
      continue;
    }
    for (const line of text.split('\n')) {
      if (line.trim() === '') continue;
      let record = null;
      try {
        record = JSON.parse(line);
      } catch {
        continue;
      }
      const usage = findContextUsage(record, 0);
      if (usage) inputs.push(usage.inputTokens);
    }
  }
  if (inputs.length === 0) {
    return { present: files.length > 0, samples: 0, averageInputTokensPerStep: UNKNOWN };
  }
  const total = inputs.reduce((sum, value) => sum + value, 0);
  return {
    present: true,
    samples: inputs.length,
    averageInputTokensPerStep: Math.round(total / inputs.length),
  };
}

// One executor's per-step usage, with UNKNOWN for any field its usage output
// cannot supply. An unreadable export reads UNKNOWN on every field rather than
// failing the whole report, so one missing runtime never hides the others.
function measureExecutor(positional) {
  const rawPath = positionalPath(positional);
  const exportPath = resolveExportPath(rawPath);
  const report = {
    executor: exportPath ? executorNameOf(positional, exportPath) : (positional.split('=')[0] || rawPath),
    export: exportPath || rawPath,
    steps: UNKNOWN,
    totalInputTokens: UNKNOWN,
    cachedInputTokens: UNKNOWN,
    outputTokens: UNKNOWN,
    averageContextPerStepTokens: UNKNOWN,
    journal: { present: false, samples: 0, averageInputTokensPerStep: UNKNOWN },
    unknown: [],
  };
  if (!exportPath) {
    report.unknown = ['steps', 'totalInputTokens', 'cachedInputTokens', 'outputTokens', 'averageContextPerStepTokens'];
    return report;
  }
  let parsed = null;
  try {
    parsed = JSON.parse(fs.readFileSync(exportPath, 'utf8'));
  } catch {
    parsed = null;
  }
  const usage = parsed && typeof parsed === 'object' && parsed.usage && typeof parsed.usage === 'object'
    ? parsed.usage
    : {};
  report.steps = intOrUnknown(parsed && parsed.steps);
  report.totalInputTokens = intOrUnknown(usage.input_tokens);
  report.cachedInputTokens = intOrUnknown(usage.cached_input_tokens);
  report.outputTokens = intOrUnknown(usage.output_tokens);
  if (report.steps !== UNKNOWN && report.totalInputTokens !== UNKNOWN && report.steps > 0) {
    report.averageContextPerStepTokens = Math.round(report.totalInputTokens / report.steps);
  }
  report.journal = readJournalSamples(exportPath);
  report.unknown = ['steps', 'totalInputTokens', 'cachedInputTokens', 'outputTokens', 'averageContextPerStepTokens']
    .filter((field) => report[field] === UNKNOWN);
  return report;
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ─────────────────────────────────────────────────────────────────────────────

function main(argv) {
  const positionals = argv.filter((arg) => arg !== '--help' && arg !== '-h');
  if (positionals.length === 0 || argv.includes('--help') || argv.includes('-h')) {
    process.stderr.write(`${USAGE}\n`);
    return positionals.length === 0 ? 2 : 0;
  }
  const reports = positionals.map((positional) => measureExecutor(positional));
  process.stdout.write(`${JSON.stringify(reports, null, 2)}\n`);
  return 0;
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. EXPORTS
// ─────────────────────────────────────────────────────────────────────────────

module.exports = { main, measureExecutor, readJournalSamples, resolveExportPath };

if (require.main === module) {
  try {
    process.exit(main(process.argv.slice(2)));
  } catch (error) {
    process.stderr.write(`usage-per-step: ${error.message}\n`);
    process.exit(2);
  }
}
