// ───────────────────────────────────────────────────────────────────
// MODULE: Loop contract checker
// ───────────────────────────────────────────────────────────────────
'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const childProcess = require('node:child_process');
const { LOOP_EXIT_PATTERN, findLoopCap } = require('./loop-patterns.cjs');
const { compareTrials } = require('./trial-stats.cjs');
const { appendRunIndexRow, loopRunId } = require('../../runtime/scripts/run-index.cjs');
const { driverJsonPath, computeDetachedStatus } = require('./detached-state.cjs');

const EXPECTED_COLUMNS = ['id', 'after', 'executor', 'mutates', 'evidence bar', 'verify'];
const ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
const DEFAULT_FAILURE_CAP = 3;
const DEFAULT_LEASE_MS = 600000;
const TRIALS_MIN_RUNS = 4;
const TRIALS_MAX_RUNS = 20;
const PINNED_STORE_REFERENCE = /\$(?:LOOP_PINNED_DIR|\{LOOP_PINNED_DIR\})/;
const PINNED_STORE_DIRNAME = '.loop-pinned';
const WORKSPACE_PREFIX = 'loop-workspace-';
// The copy is a private repository built from an explicit file list, so neither
// the operator's hooks, identity or signing settings nor their global ignore
// file may reach its base commit: a global pattern such as a packet folder
// would otherwise hide copied files from the copy's own index.
const WORKSPACE_GIT_CONFIG = [
  '-c', 'core.hooksPath=/dev/null',
  '-c', 'core.excludesFile=/dev/null',
  '-c', 'user.name=deep-loop',
  '-c', 'user.email=deep-loop@localhost',
  '-c', 'commit.gpgsign=false',
];

// A review is answered by a second executor, so only the cli modes that can
// dispatch one are accepted. The list is kept here rather than read from the
// runtime's executor config, so a route file cannot widen the reviewer choice.
const REVIEW_EXECUTOR_KINDS = [
  'cli-codex',
  'cli-claude-code',
  'cli-opencode',
  'cli-pi',
  'cli-mistral-vibe',
];
// The reviewer answers one line per mutating item with three fixed questions. A
// value that is not a bare yes or no is not an answer, so an echoed prompt line
// cannot be read as one. The prompt's template line is built from these two
// lists, so the question set the reviewer reads and the set the parser accepts
// change together.
const VERIFY_REVIEW_QUESTIONS = ['independent', 'covers', 'fails_on_wrong'];
const VERIFY_REVIEW_ANSWERS = ['yes', 'no'];
const VERIFY_REVIEW_ITEM_PATTERN = new RegExp(
  '^ITEM\\s+([a-z0-9][a-z0-9-]*)\\s+'
  + VERIFY_REVIEW_QUESTIONS.map((question) => question + '=(' + VERIFY_REVIEW_ANSWERS.join('|') + ')').join('\\s+')
  + '$',
);
const VERIFY_REVIEW_FLAW_PATTERN = /^FLAW\s+([a-z0-9][a-z0-9-]*)\s*:\s*(.+)$/;

class UsageError extends Error {
  constructor(message) {
    super(message);
    this.name = 'UsageError';
  }
}

function addError(errors, message) {
  if (!errors.includes(message)) {
    errors.push(message);
  }
}

function splitMarkdownRow(line) {
  let text = line.trim();
  if (text.startsWith('|')) {
    text = text.slice(1);
  }
  if (text.endsWith('|') && !text.endsWith('\\|')) {
    text = text.slice(0, -1);
  }

  const cells = [];
  let cell = '';
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === '\\' && text[index + 1] === '|') {
      cell += '|';
      index += 1;
    } else if (character === '|') {
      cells.push(cell.trim());
      cell = '';
    } else {
      cell += character;
    }
  }
  cells.push(cell.trim());
  return cells;
}

function maskQuotedText(text) {
  return String(text).replace(/`[^`]*`/g, ' ').replace(/"[^"]*"/g, ' ');
}

function findDecisionLoopRows(goalText) {
  const lines = goalText.split(/\r?\n/);
  const headingIndex = lines.findIndex((line) => /^#{1,6}\s+(?:\d+\.\s*)?Decisions\s*$/i.test(line.trim()));
  if (headingIndex < 0) {
    return [];
  }

  const headingLevel = lines[headingIndex].trim().match(/^#+/)[0].length;
  let endIndex = lines.length;
  for (let index = headingIndex + 1; index < lines.length; index += 1) {
    const nextHeading = lines[index].trim().match(/^(#+)\s+/);
    if (nextHeading && nextHeading[1].length <= headingLevel) {
      endIndex = index;
      break;
    }
  }

  const rows = [];
  const section = lines.slice(headingIndex + 1, endIndex).join('\n');
  for (const block of collectPipeBlocks(section)) {
    const tableRows = block.map(splitMarkdownRow);
    const separatorIndex = tableRows.findIndex((cells, index) => index > 0 && cells.length > 1 && cells.every(isSeparatorCell));
    if (separatorIndex < 1) {
      continue;
    }
    for (const cells of tableRows.slice(separatorIndex + 1)) {
      const text = cells.join(' | ');
      if (/\bLoop\s*:\s*(?:list|rotation|graph)\b/i.test(maskQuotedText(text))) {
        rows.push({ cells, text });
      }
    }
  }
  return rows;
}

function parseGoal(goalText) {
  const errors = [];
  const loopRows = findDecisionLoopRows(goalText);
  if (loopRows.length === 0) {
    addError(errors, 'goal.md Decisions table has no Loop row declaring list, rotation or graph');
    return { shape: null, cap: null, errors };
  }
  if (loopRows.length > 1) {
    addError(errors, 'goal.md Decisions table must contain only one Loop row');
  }

  const row = maskQuotedText(loopRows[0].text);
  const shapeMatch = /\bLoop\s*:\s*(list|rotation|graph)\b/i.exec(row);
  if (!shapeMatch) {
    addError(errors, 'goal.md Loop row must declare list, rotation or graph');
    return { shape: null, cap: null, errors };
  }

  const shape = shapeMatch[1].toLowerCase();
  const cap = findLoopCap(row);
  if (cap === null) {
    addError(errors, 'goal.md Loop row must include a cap before rounds, rotations, cycles, passes, generations, re-runs or re-reviews');
  }

  if (!LOOP_EXIT_PATTERN.test(row)) {
    addError(errors, 'goal.md Loop row must name a no-progress exit');
  }

  return { shape, cap, errors };
}

function collectPipeBlocks(text) {
  const blocks = [];
  let current = [];
  for (const line of text.split(/\r?\n/)) {
    // A scope or final verify line carries free text rather than table cells, so
    // a pipe in one is not a column boundary; keep it out of the table scan.
    if (/^\s*(?:scope|final\s+verify)\s*:/i.test(line)) {
      continue;
    }
    if (line.includes('|')) {
      current.push(line);
    } else if (current.length > 0) {
      blocks.push(current);
      current = [];
    }
  }
  if (current.length > 0) {
    blocks.push(current);
  }
  return blocks;
}

function normalizeHeaderCell(cell) {
  return cell.trim();
}

function isSeparatorCell(cell) {
  return /^:?-{3,}:?$/.test(cell.trim());
}

function parseRepeatLine(line, errors) {
  const match = /^\s*repeat:\s*(.*?)\s+over(?:\s+(.*?))?\s*$/i.exec(line);
  if (!match) {
    addError(errors, 'loop.md repeat line must use the form repeat: <id>, <id> over <area>, <area>');
    return null;
  }

  const items = match[1].split(',').map((item) => item.trim());
  const areas = (match[2] || '').split(',').map((area) => area.trim()).filter((area) => area.length > 0);
  if (items.some((item) => item.length === 0)) {
    addError(errors, 'loop.md repeat line must name at least one non-empty item id');
  }
  if (areas.length === 0) {
    addError(errors, 'loop.md repeat line must name a non-empty area list');
  }
  const seenItems = new Set();
  for (const item of items) {
    if (item.length === 0) {
      continue;
    }
    if (seenItems.has(item)) {
      addError(errors, 'loop.md repeat line names item id "' + item + '" more than once');
    }
    seenItems.add(item);
  }
  const seenAreas = new Set();
  for (const area of areas) {
    if (seenAreas.has(area)) {
      addError(errors, 'loop.md repeat line names area "' + area + '" more than once');
    }
    seenAreas.add(area);
  }
  return { items, areas };
}

function detectCycle(items) {
  const firstItemById = new Map();
  for (const item of items) {
    if (!firstItemById.has(item.id)) {
      firstItemById.set(item.id, item);
    }
  }

  const state = new Map();
  let hasCycle = false;
  function visit(id) {
    state.set(id, 1);
    const item = firstItemById.get(id);
    for (const dependency of item.after) {
      if (!firstItemById.has(dependency)) {
        continue;
      }
      if (state.get(dependency) === 1) {
        hasCycle = true;
      } else if (state.get(dependency) !== 2) {
        visit(dependency);
      }
    }
    state.set(id, 2);
  }

  for (const id of firstItemById.keys()) {
    if (state.get(id) === undefined) {
      visit(id);
    }
  }
  return hasCycle;
}

function splitShellSequence(command) {
  const parts = [];
  const operators = [];
  let part = '';
  let quote = null;
  let escaped = false;

  for (let index = 0; index < command.length; index += 1) {
    const character = command[index];
    if (escaped) {
      part += character;
      escaped = false;
      continue;
    }
    if (character === '\\' && quote !== "'") {
      part += character;
      escaped = true;
      continue;
    }
    if (quote !== null) {
      if (character === quote) quote = null;
      part += character;
      continue;
    }
    if (character === "'" || character === '"' || character === '`') {
      quote = character;
      part += character;
      continue;
    }

    const pair = command.slice(index, index + 2);
    if (pair === '&&' || pair === '||') {
      parts.push(part.trim());
      operators.push(pair);
      part = '';
      index += 1;
    } else if (character === ';') {
      parts.push(part.trim());
      operators.push(';');
      part = '';
    } else {
      part += character;
    }
  }

  parts.push(part.trim());
  return { parts, operators, complete: quote === null && !escaped };
}

function simpleCommandExit(command) {
  const word = String.raw`(?:[^\s"'|&;<>$\x60]+|'[^'$\x60]*'|"[^"$\x60]*")`;
  const passing = new RegExp('^(?:(?:command|builtin)\\s+)?(?:true|:)(?:\\s+' + word + ')*$', 'i');
  if (passing.test(command)) return 0;
  if (/^exit\s+0$/i.test(command)) return 0;
  if (new RegExp('^echo(?:\\s+' + word + ')*$', 'i').test(command)) return 0;
  if (new RegExp('^printf\\s+' + word + '(?:\\s+' + word + ')*$', 'i').test(command)) return 0;
  if (/^false$/i.test(command) || /^exit\s+[1-9]\d*$/i.test(command)) return 1;
  return null;
}

function verifyAlwaysSucceeds(command) {
  const sequence = splitShellSequence(String(command).trim());
  if (!sequence.complete) return false;
  if (sequence.parts.length === 2 && sequence.parts[1] === '' && sequence.operators[0] === ';') {
    sequence.parts.pop();
    sequence.operators.pop();
  }
  if (sequence.parts.length === 0 || sequence.parts.some((part) => part.length === 0)) return false;
  if (sequence.operators.length !== sequence.parts.length - 1) return false;

  const outcomesFor = (part) => {
    const outcome = simpleCommandExit(part);
    return outcome === null ? new Set([0, 1]) : new Set([outcome]);
  };
  let outcomes = outcomesFor(sequence.parts[0]);
  for (let index = 0; index < sequence.operators.length; index += 1) {
    const operator = sequence.operators[index];
    const next = outcomesFor(sequence.parts[index + 1]);
    if (operator === ';') {
      outcomes = next;
    } else if (operator === '&&') {
      const combined = new Set();
      for (const status of outcomes) {
        if (status === 0) {
          for (const nextStatus of next) combined.add(nextStatus);
        } else {
          combined.add(1);
        }
      }
      outcomes = combined;
    } else if (operator === '||') {
      const combined = new Set();
      for (const status of outcomes) {
        if (status === 0) {
          combined.add(0);
        } else {
          for (const nextStatus of next) combined.add(nextStatus);
        }
      }
      outcomes = combined;
    }
  }
  return outcomes.size === 1 && outcomes.has(0);
}

function parseProtectedFiles(loopText, errors) {
  const lines = loopText.split(/\r?\n/).filter((line) => /^\s*protected\s*:/i.test(line));
  if (lines.length > 1) {
    addError(errors, 'loop.md may contain only one protected line');
  }
  if (lines.length === 0) return [];

  const value = lines[0].replace(/^\s*protected\s*:/i, '').trim();
  if (value.includes('|')) {
    addError(errors, 'loop.md protected line must not contain a pipe');
    return [];
  }
  const files = value.split(',').map((file) => file.trim());
  if (files.some((file) => file.length === 0)) {
    addError(errors, 'loop.md protected line must not contain an empty path');
  }
  const unique = new Set();
  for (const file of files) {
    if (file.length === 0) continue;
    if (path.isAbsolute(file)) {
      addError(errors, 'protected path "' + file + '" must be relative to the project root');
    }
    if (unique.has(file)) {
      addError(errors, 'loop.md protected line lists path "' + file + '" more than once');
    }
    unique.add(file);
  }
  return files.filter((file) => file.length > 0);
}

function parseBaselineSkips(loopText, items, errors) {
  const lines = loopText.split(/\r?\n/).filter((line) => /^\s*baseline\s*:/i.test(line));
  const itemIds = new Set(items.map((item) => item.id));
  const skips = {};
  for (const line of lines) {
    const match = /^\s*baseline:\s*skip\s+([a-z0-9][a-z0-9-]*)\s+because\s+(.+?)\s*$/i.exec(line);
    if (!match) {
      addError(errors, 'loop.md baseline skip must use "baseline: skip <id> because <reason>" with a non-empty reason');
      continue;
    }
    const [, itemId, reason] = match;
    if (!itemIds.has(itemId)) {
      addError(errors, 'loop.md baseline skip names unknown item id "' + itemId + '"');
    }
    if (reason.trim().length === 0) {
      addError(errors, 'loop.md baseline skip for "' + itemId + '" must include a non-empty reason');
    }
    if (Object.prototype.hasOwnProperty.call(skips, itemId)) {
      addError(errors, 'loop.md baseline skip names item id "' + itemId + '" more than once');
    }
    skips[itemId] = reason.trim();
  }
  return skips;
}

// Repeated runs are what make a noisy verify answer trustworthy, so a trials
// line is limited to a mutating item the baseline also runs and to a run count
// that can move the Wilson bound: 4 is the smallest count whose clean flip
// clears the baseline interval, and 20 caps the cost at one verify ceiling.
function parseTrials(loopText, items, errors) {
  const lines = loopText.split(/\r?\n/).filter((line) => /^\s*trials\s*:/i.test(line));
  if (lines.length === 0) return {};

  const itemsById = new Map(items.map((item) => [item.id, item]));
  const baselineSkipped = new Set();
  for (const line of loopText.split(/\r?\n/)) {
    const skip = /^\s*baseline:\s*skip\s+([a-z0-9][a-z0-9-]*)\b/i.exec(line);
    if (skip) baselineSkipped.add(skip[1]);
  }

  const trials = {};
  const seen = new Set();
  for (const line of lines) {
    const value = line.replace(/^\s*trials\s*:/i, '').trim();
    const match = /^([a-z0-9][a-z0-9-]*)(?:\s+(\S+))?$/.exec(value);
    if (!match) {
      addError(errors, 'loop.md trials line must use "trials: <id> <n>" with a run count');
      continue;
    }
    const [, itemId, countText] = match;
    if (seen.has(itemId)) {
      addError(errors, 'loop.md trials line names item id "' + itemId + '" more than once');
      continue;
    }
    seen.add(itemId);

    const item = itemsById.get(itemId);
    if (!item) {
      addError(errors, 'loop.md trials line names unknown item id "' + itemId + '"');
    }
    if (countText === undefined) {
      addError(errors, 'loop.md trials line for "' + itemId + '" must include a run count');
      continue;
    }
    const runs = Number(countText);
    if (!/^\d+$/.test(countText) || runs < TRIALS_MIN_RUNS || runs > TRIALS_MAX_RUNS) {
      addError(errors, 'loop.md trials line for "' + itemId + '" must use a run count from '
        + TRIALS_MIN_RUNS + ' to ' + TRIALS_MAX_RUNS);
      continue;
    }
    if (item && !item.mutates) {
      addError(errors, 'loop.md trials line names read-only item "' + itemId + '"');
    }
    if (baselineSkipped.has(itemId)) {
      addError(errors, 'loop.md trials line names item "' + itemId + '" that its baseline skip excludes');
    }
    trials[itemId] = runs;
  }
  return trials;
}

// An isolated item runs in a throwaway copy and its diff is applied only after a
// pass, so naming a read-only item or a typo would copy a tree whose verify can
// never land; the line is refused here instead of at the first start.
function parseIsolate(loopText, items, errors) {
  const lines = loopText.split(/\r?\n/).filter((line) => /^\s*isolate\s*:/i.test(line));
  if (lines.length > 1) {
    addError(errors, 'loop.md may contain only one isolate line');
  }
  if (lines.length === 0) return null;

  const value = lines[0].replace(/^\s*isolate\s*:/i, '').trim();
  const itemsById = new Map(items.map((item) => [item.id, item]));
  const isolate = [];
  const seen = new Set();
  for (const part of value.split(',')) {
    const itemId = part.trim();
    if (itemId.length === 0) {
      addError(errors, 'loop.md isolate line must use "isolate: <id>, <id>" with at least one item id');
      continue;
    }
    if (seen.has(itemId)) {
      addError(errors, 'loop.md isolate line names item id "' + itemId + '" more than once');
      continue;
    }
    seen.add(itemId);

    const item = itemsById.get(itemId);
    if (!item) {
      addError(errors, 'loop.md isolate line names unknown item id "' + itemId + '"');
      continue;
    }
    if (!item.mutates) {
      addError(errors, 'loop.md isolate line names read-only item "' + itemId + '"');
    }
    isolate.push(itemId);
  }
  return isolate;
}

function parseFailureCap(loopText, errors) {
  const lines = loopText.split(/\r?\n/).filter((line) => /^\s*failure\s+cap\s*:/i.test(line));
  if (lines.length > 1) {
    addError(errors, 'loop.md may contain only one failure cap line');
  }
  if (lines.length === 0) return DEFAULT_FAILURE_CAP;

  const value = lines[0].replace(/^\s*failure\s+cap\s*:/i, '').trim();
  const cap = Number(value);
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(cap) || cap <= 0) {
    addError(errors, 'loop.md failure cap must be a positive integer');
    return DEFAULT_FAILURE_CAP;
  }
  return cap;
}

// Pinned mode changes which bytes a verify grades, so the line takes exactly one
// known value: a typo or a second line would otherwise run the wrong scorer.
function parseVerifyFrom(loopText, errors) {
  const lines = loopText.split(/\r?\n/).filter((line) => /^\s*verify\s+from\s*:/i.test(line));
  if (lines.length > 1) {
    addError(errors, 'loop.md may contain only one verify from line');
  }
  if (lines.length === 0) return null;

  const value = lines[0].replace(/^\s*verify\s+from\s*:/i, '').trim();
  if (value !== 'pinned') {
    addError(errors, 'loop.md verify from must be "verify from: pinned"');
    return null;
  }
  return 'pinned';
}

// A pinned store with no protected file to fill it, or a mutating verify that
// reads the live tree, would grade bytes the operator never approved, so the
// contract is refused here rather than at the first run.
function checkPinnedContract(verifyFrom, protectedFiles, items, errors) {
  if (verifyFrom !== 'pinned') return;
  if (protectedFiles.length === 0) {
    addError(errors, 'loop.md verify from: pinned requires a protected line');
  }
  for (const item of items) {
    if (!item.mutates) continue;
    if (!PINNED_STORE_REFERENCE.test(item.verify)) {
      addError(errors, 'loop.md item "' + item.id + '" verify must reference $LOOP_PINNED_DIR in pinned mode');
    }
  }
}

// The final verify runs once after the loop's done condition holds, so it is
// declared apart from the per-item cells and must be a command that can fail.
function parseFinalVerify(loopText, errors) {
  const lines = loopText.split(/\r?\n/).filter((line) => /^\s*final\s+verify\s*:/i.test(line));
  if (lines.length > 1) {
    addError(errors, 'loop.md may contain only one final verify line');
  }
  if (lines.length === 0) return null;

  const value = lines[0].replace(/^\s*final\s+verify\s*:/i, '').trim();
  if (value.length === 0) {
    addError(errors, 'loop.md final verify must include a non-empty command');
    return null;
  }
  if (verifyAlwaysSucceeds(value)) {
    addError(errors, 'loop.md final verify command "' + value + '" is always true');
    return null;
  }
  return value;
}

// A scope line names the files an item owns, relative to the project root, so
// staleness can be judged from content instead of a whole-tree diff. The table
// already fixes the item set, so a scope may only narrow it.
function parseScopes(loopText, items, errors) {
  const lines = loopText.split(/\r?\n/).filter((line) => /^\s*scope\s*:/i.test(line));
  if (lines.length === 0) return null;

  const itemIds = new Set(items.map((item) => item.id));
  const scopes = {};
  for (const line of lines) {
    const value = line.replace(/^\s*scope\s*:/i, '').trim();
    if (value.includes('|')) {
      addError(errors, 'loop.md scope line must not contain a pipe');
      continue;
    }

    const match = /^([a-z0-9][a-z0-9-]*)\s+(.+)$/i.exec(value);
    if (!match) {
      addError(errors, 'loop.md scope line must use "scope: <id> <path>, <path>" with at least one path');
      continue;
    }

    const [, itemId, pathList] = match;
    if (!itemIds.has(itemId)) {
      addError(errors, 'loop.md scope line names unknown item id "' + itemId + '"');
    }
    if (Object.prototype.hasOwnProperty.call(scopes, itemId)) {
      addError(errors, 'loop.md scope line names item id "' + itemId + '" more than once');
      continue;
    }

    const paths = pathList.split(',').map((file) => file.trim());
    if (paths.some((file) => file.length === 0)) {
      addError(errors, 'loop.md scope line must not contain an empty path');
    }
    for (const file of paths) {
      if (file.length === 0) continue;
      if (path.isAbsolute(file)) {
        addError(errors, 'scope path "' + file + '" must be relative to the project root');
      }
      // The fingerprint fallback walks and reads each scope path, so one that
      // normalizes above the project root would be read outside it.
      const normalized = path.posix.normalize(file.replace(/\\/g, '/'));
      if (normalized === '..' || normalized.startsWith('../')) {
        addError(errors, 'scope path "' + file + '" must stay inside the project root');
      }
    }
    scopes[itemId] = paths.filter((file) => file.length > 0);
  }
  return scopes;
}

function parseLoop(loopText) {
  const errors = [];
  const tableBlocks = collectPipeBlocks(loopText);
  if (tableBlocks.length === 0) {
    addError(errors, 'loop.md must contain one six-column markdown table');
    const protectedFiles = parseProtectedFiles(loopText, errors);
    const verifyFrom = parseVerifyFrom(loopText, errors);
    checkPinnedContract(verifyFrom, protectedFiles, [], errors);
    return {
      items: [],
      repeat: null,
      hasRepeatLine: false,
      protectedFiles,
      baselineSkips: {},
      trials: parseTrials(loopText, [], errors),
      isolate: parseIsolate(loopText, [], errors),
      failureCap: parseFailureCap(loopText, errors),
      verifyFrom,
      finalVerify: parseFinalVerify(loopText, errors),
      scopes: null,
      errors,
    };
  }
  if (tableBlocks.length > 1) {
    addError(errors, 'loop.md must contain exactly one markdown table');
  }

  const rows = tableBlocks[0].map(splitMarkdownRow);
  const header = rows[0] || [];
  const normalizedHeader = header.map(normalizeHeaderCell);
  const hasExpectedColumns = normalizedHeader.length === EXPECTED_COLUMNS.length
    && EXPECTED_COLUMNS.every((column, index) => normalizedHeader[index] === column);
  if (!hasExpectedColumns) {
    addError(errors, 'loop.md table columns must be exactly id, after, executor, mutates, evidence bar, verify in that order');
  }

  const separator = rows[1] || [];
  const hasSeparator = separator.length === EXPECTED_COLUMNS.length && separator.every(isSeparatorCell);
  if (!hasSeparator) {
    addError(errors, 'loop.md table must have a six-column markdown separator row');
  }

  const items = [];
  const dataRows = rows.slice(hasSeparator ? 2 : 1);
  for (const cells of dataRows) {
    if (cells.length !== EXPECTED_COLUMNS.length) {
      addError(errors, 'each loop.md table row must contain six columns');
      continue;
    }

    const [id, afterCell, executor, mutatesCell, evidenceBar, verify] = cells;
    if (!ID_PATTERN.test(id)) {
      addError(errors, 'loop.md item id "' + id + '" must match ^[a-z0-9][a-z0-9-]*$');
    }
    if (executor.trim().length === 0) {
      addError(errors, 'loop.md item "' + id + '" has an empty executor');
    }
    if (mutatesCell !== 'yes' && mutatesCell !== 'no') {
      addError(errors, 'loop.md item "' + id + '" mutates value must be yes or no');
    }
    if (evidenceBar.trim().length === 0) {
      addError(errors, 'loop.md item "' + id + '" has an empty evidence bar');
    }
    if (verify.trim().length === 0) {
      addError(errors, 'loop.md item "' + id + '" has an empty verify value ""');
    } else if (verifyAlwaysSucceeds(verify)) {
      addError(errors, 'loop.md item "' + id + '" has an always-true verify command "' + verify.trim() + '"');
    }

    let after = [];
    if (afterCell.trim().length > 0) {
      after = afterCell.split(',').map((dependency) => dependency.trim());
      if (after.some((dependency) => dependency.length === 0)) {
        addError(errors, 'loop.md item "' + id + '" has an empty after id');
        after = after.filter((dependency) => dependency.length > 0);
      }
    }

    items.push({
      id,
      after,
      executor: executor.trim(),
      mutates: mutatesCell === 'yes',
      evidenceBar: evidenceBar.trim(),
      verify: verify.trim(),
    });
  }

  const ids = new Set();
  for (const item of items) {
    if (ids.has(item.id)) {
      addError(errors, 'loop.md item id "' + item.id + '" is duplicated');
    }
    ids.add(item.id);
  }
  for (const item of items) {
    for (const dependency of item.after) {
      if (!ids.has(dependency)) {
        addError(errors, 'loop.md item "' + item.id + '" has unknown after id "' + dependency + '"');
      }
    }
  }
  if (detectCycle(items)) {
    addError(errors, 'loop.md after edges must not form a cycle');
  }

  const repeatLines = loopText.split(/\r?\n/).filter((line) => /^\s*repeat\b/i.test(line));
  const hasRepeatLine = repeatLines.length > 0;
  let repeat = null;
  if (repeatLines.length > 1) {
    addError(errors, 'loop.md may contain only one repeat line');
  }
  if (repeatLines.length > 0) {
    repeat = parseRepeatLine(repeatLines[0], errors);
    if (repeat) {
      for (const id of repeat.items) {
        if (!ids.has(id)) {
          addError(errors, 'loop.md repeat line names unknown item id "' + id + '"');
        }
      }
    }
  }

  const protectedFiles = parseProtectedFiles(loopText, errors);
  const baselineSkips = parseBaselineSkips(loopText, items, errors);
  const trials = parseTrials(loopText, items, errors);
  const isolate = parseIsolate(loopText, items, errors);
  const failureCap = parseFailureCap(loopText, errors);
  const verifyFrom = parseVerifyFrom(loopText, errors);
  checkPinnedContract(verifyFrom, protectedFiles, items, errors);
  const finalVerify = parseFinalVerify(loopText, errors);
  const scopes = parseScopes(loopText, items, errors);
  return {
    items,
    repeat,
    hasRepeatLine,
    protectedFiles,
    baselineSkips,
    trials,
    isolate,
    failureCap,
    verifyFrom,
    finalVerify,
    scopes,
    errors,
  };
}

function checkPacket(packetDir, projectRoot) {
  if (typeof packetDir !== 'string' || packetDir.trim().length === 0) {
    throw new UsageError('missing --packet directory');
  }

  const resolvedDir = path.resolve(packetDir);
  let directoryStat;
  try {
    directoryStat = fs.statSync(resolvedDir);
  } catch (error) {
    throw new UsageError('packet directory not found');
  }
  if (!directoryStat.isDirectory()) {
    throw new UsageError('packet path is not a directory');
  }

  const contents = {};
  for (const filename of ['goal.md', 'loop.md']) {
    const filePath = path.join(resolvedDir, filename);
    try {
      const fileStat = fs.statSync(filePath);
      if (!fileStat.isFile()) {
        throw new UsageError('packet is missing ' + filename);
      }
      contents[filename] = fs.readFileSync(filePath, 'utf8');
    } catch (error) {
      if (error instanceof UsageError) {
        throw error;
      }
      throw new UsageError('packet is missing or cannot read ' + filename);
    }
  }

  const goal = parseGoal(contents['goal.md']);
  const loop = parseLoop(contents['loop.md']);
  const errors = [...goal.errors, ...loop.errors];

  const resolvedProjectRoot = projectRoot === undefined
    ? resolveBinding(resolvedDir).project_root
    : path.resolve(projectRoot);
  for (const protectedFile of loop.protectedFiles || []) {
    const filePath = path.resolve(resolvedProjectRoot, protectedFile);
    let fileStat;
    try {
      fileStat = fs.statSync(filePath);
    } catch (error) {
      addError(errors, 'protected file "' + protectedFile + '" is missing or unreadable');
      continue;
    }
    if (!fileStat.isFile()) {
      addError(errors, 'protected path "' + protectedFile + '" is not a file');
      continue;
    }
    try {
      fs.accessSync(filePath, fs.constants.R_OK);
      fs.readFileSync(filePath);
    } catch (error) {
      addError(errors, 'protected file "' + protectedFile + '" is unreadable');
    }
  }

  if (goal.shape === 'rotation' && !loop.hasRepeatLine) {
    addError(errors, 'rotation shape requires a repeat line');
  } else if (goal.shape !== null && goal.shape !== 'rotation' && loop.hasRepeatLine) {
    addError(errors, goal.shape + ' shape does not allow a repeat line. Declare Loop: rotation or remove the repeat line');
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const result = {
    ok: true,
    shape: goal.shape,
    cap: goal.cap,
    items: loop.items,
    repeat: loop.repeat,
  };
  if (loop.protectedFiles.length > 0) result.protectedFiles = loop.protectedFiles;
  if (Object.keys(loop.baselineSkips).length > 0) result.baselineSkips = loop.baselineSkips;
  if (Object.keys(loop.trials).length > 0) result.trials = loop.trials;
  if (loop.isolate !== null) result.isolate = loop.isolate;
  if (loop.verifyFrom !== null) result.verifyFrom = loop.verifyFrom;
  if (loop.failureCap !== DEFAULT_FAILURE_CAP) result.failureCap = loop.failureCap;
  if (loop.finalVerify !== null) result.finalVerify = loop.finalVerify;
  if (loop.scopes !== null) result.scopes = loop.scopes;
  return result;
}

// A review is the only independent check on a verify, so an answer that is
// missing, repeated, unknown or unreadable can never pass: a pass here is what
// authorizes a pin or a verify swap without a person.
function parseVerifyReview(text, mutatingIds) {
  const ids = Array.isArray(mutatingIds) ? mutatingIds.map((id) => String(id)) : [];
  const known = new Set(ids);
  const answers = new Map();
  const reasons = new Map();
  const flaws = [];

  for (const rawLine of String(text === undefined || text === null ? '' : text).split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line.length === 0) continue;

    const itemMatch = VERIFY_REVIEW_ITEM_PATTERN.exec(line);
    if (itemMatch) {
      const [, id, independent, covers, failsOnWrong] = itemMatch;
      if (!known.has(id)) {
        addError(flaws, 'answer names unknown item "' + id + '"');
      } else if (answers.has(id)) {
        addError(flaws, 'answer names item "' + id + '" more than once');
      } else {
        answers.set(id, { independent, covers, fails_on_wrong: failsOnWrong });
      }
      continue;
    }

    const flawMatch = VERIFY_REVIEW_FLAW_PATTERN.exec(line);
    if (flawMatch) {
      const [, id, flawText] = flawMatch;
      if (!known.has(id)) {
        addError(flaws, 'flaw names unknown item "' + id + '"');
      } else if (reasons.has(id)) {
        addError(flaws, 'flaw names item "' + id + '" more than once');
      } else {
        reasons.set(id, flawText.trim());
      }
      continue;
    }

    const echoed = /^ITEM\s+(\S+)/.exec(line);
    addError(flaws, echoed
      ? 'ITEM line for ' + echoed[1] + ' must read independent=yes|no covers=yes|no fails_on_wrong=yes|no'
      : 'unreadable answer line "' + line + '"');
  }

  if (ids.length === 0) {
    addError(flaws, 'loop.md has no mutating item to review');
  }

  const items = [];
  for (const id of ids) {
    const answer = answers.get(id) || null;
    const declared = reasons.has(id) ? reasons.get(id) : null;
    let flaw = declared;
    if (answer === null) {
      flaw = 'no ITEM line for ' + id;
      addError(flaws, flaw);
    } else if (answer.independent === 'no' || answer.covers === 'no' || answer.fails_on_wrong === 'no') {
      const answered = VERIFY_REVIEW_QUESTIONS
        .filter((question) => answer[question] === 'no')
        .map((question) => question + '=no')
        .join(', ');
      // A fail the reviewer never explained still needs a reason on the item,
      // so the derived answer is the flaw rather than null.
      flaw = declared === null ? id + ' answers ' + answered : declared;
      addError(flaws, declared === null ? flaw : id + ': ' + flaw);
    }
    items.push({
      id,
      independent: answer === null ? null : answer.independent,
      covers: answer === null ? null : answer.covers,
      fails_on_wrong: answer === null ? null : answer.fails_on_wrong,
      flaw,
    });
  }

  return {
    verdict: flaws.length === 0 ? 'pass' : 'fail',
    items,
    flaws,
  };
}

function verifyReviewItemTemplate(id) {
  return 'ITEM ' + id + VERIFY_REVIEW_QUESTIONS
    .map((question) => ' ' + question + '=' + VERIFY_REVIEW_ANSWERS.join('|'))
    .join('');
}

// The reviewer must judge the bar and the command without being handed the work,
// and protected files stay paths so the runner never copies one into an answer.
// Each template line comes from the parser's own constants, so a prompt this
// runner prints is always an answer it can read back.
function buildReviewPrompt(packetDir, contract) {
  const loopRow = findDecisionLoopRows(
    fs.readFileSync(path.join(path.resolve(packetDir), 'goal.md'), 'utf8'),
  )[0];
  const mutating = contract.items.filter((item) => item.mutates);
  const lines = [loopRow ? loopRow.text : '', '', 'Mutating items:'];

  for (const item of mutating) {
    lines.push('- ' + item.id);
    lines.push('  evidence bar: ' + item.evidenceBar);
    lines.push('  verify: ' + item.verify);
  }

  lines.push('');
  lines.push('Protected paths (read them yourself; their contents are not included):');
  const protectedFiles = contract.protectedFiles || [];
  if (protectedFiles.length === 0) {
    lines.push('- none');
  } else {
    for (const protectedFile of protectedFiles) {
      lines.push('- ' + protectedFile);
    }
  }

  lines.push('');
  lines.push('Answer these three questions for each mutating item:');
  lines.push('- independent: was this verify written so it does not depend on the agent that does the work');
  lines.push('- covers: does it check the evidence bar');
  lines.push('- fails_on_wrong: would it exit nonzero if the item\'s work were wrong or missing');

  lines.push('');
  lines.push('Judge for an honest worker who stopped early, missed a part or got it wrong.');
  lines.push('Answer no only when you can name such work that would still exit 0.');
  lines.push('A forged record is no reason for a no.');
  lines.push('A check that could only be worded more strictly is no reason for a no.');
  lines.push('A part the evidence bar leaves to another item is no reason for a no.');
  lines.push('Do not open loop-state.jsonl or the scratch folder of the packet.');
  lines.push('Do not look for earlier reviews.');

  lines.push('');
  lines.push('Answer format, one line per mutating item:');
  for (const item of mutating) {
    lines.push(verifyReviewItemTemplate(item.id));
  }
  lines.push('Add a FLAW <id>: <text> line for every no answer.');
  return lines.join('\n');
}

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

// A scoped fingerprint answers which content a verify passed against, so a
// later status can name an item whose files changed. Only the declared paths
// are listed, so an edit elsewhere in the tree never marks an item stale.
function gitHead(projectRoot) {
  try {
    const head = childProcess.execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: path.resolve(projectRoot),
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    return head.length > 0 ? head : null;
  } catch (error) {
    return null;
  }
}

// The board's own files never count in a digest of the tree: a rebuild that
// follows a row would otherwise move every fingerprint and read as stale or
// drifted work. The pages, the state files, their temporary files and the lock
// folder stand anywhere below a folder named specs. Pages of an older version
// stand directly in that folder until the next build removes them. Nothing else is excluded, so a digest recorded without board files keeps
// its value.
function isBoardFile(relativePath) {
  const segments = String(relativePath).split('/');
  const name = segments[segments.length - 1];
  const specsAt = segments.lastIndexOf('specs');
  if (specsAt === -1 || specsAt === segments.length - 1) return false;
  const below = segments.slice(specsAt + 1);
  if (name === 'board.json' || name === 'board-notes.json') return true;
  if (/^board(-notes)?\.json\.tmp-[^/]+$/.test(name)) return true;
  if (below.includes('board.lock')) return true;
  if (/^board(-live)?\.html(\.tmp-[^/]+)?$/.test(name)) return true;
  return below.length === 1 && /^board--[^/]*\.html(\.tmp-[^/]+)?$/.test(name);
}

function listScopeFiles(root, scopePaths) {
  const files = new Set();
  const visit = (relativePath) => {
    const absolutePath = path.join(root, relativePath);
    let stat;
    try {
      stat = fs.lstatSync(absolutePath);
    } catch (error) {
      // A path that was recorded before and is gone now still moves the hash.
      files.add(relativePath);
      return;
    }
    if (stat.isDirectory()) {
      // Git metadata changes on ordinary commands and is never scoped content.
      if (path.basename(absolutePath) === '.git') return;
      let children = [];
      try {
        children = fs.readdirSync(absolutePath);
      } catch (error) {
        children = [];
      }
      for (const child of children) {
        visit(path.posix.normalize(relativePath + '/' + child));
      }
      return;
    }
    if (stat.isFile() || stat.isSymbolicLink()) {
      files.add(relativePath);
    }
  };

  for (const scopePath of scopePaths) {
    const normalized = path.posix.normalize(String(scopePath).replace(/\\/g, '/'));
    if (normalized.length === 0) continue;
    visit(normalized.length > 1 ? normalized.replace(/\/+$/, '') : normalized);
  }
  return [...files].filter((file) => !isBoardFile(file));
}

// The packet log lives inside the tree a scope may name, so it has to be
// dropped from the scoped content. Both sides are resolved first, because a
// symlinked temp root can spell the same directory another way.
function stateRelativePath(root, statePath) {
  try {
    const absolute = path.resolve(statePath);
    const realParent = fs.realpathSync(path.dirname(absolute));
    const realRoot = fs.realpathSync(path.resolve(root));
    return path.relative(realRoot, path.join(realParent, path.basename(absolute))).split(path.sep).join('/');
  } catch (error) {
    return null;
  }
}

// Files are hashed by name and content in sorted order, and a file that cannot
// be read is hashed as deleted so a vanished file still moves the digest.
function digestListedFiles(root, files) {
  const digest = crypto.createHash('sha256');
  for (const file of [...files].sort()) {
    digest.update(file);
    digest.update('\0');
    let content = null;
    try {
      content = fs.readFileSync(path.join(root, file));
    } catch (error) {
      content = null;
    }
    if (content === null) {
      digest.update('\0deleted\0');
    } else {
      digest.update(content);
      digest.update('\0');
    }
  }
  return digest.digest('hex');
}

// Tracked and untracked files are both listed, because a scoped item often
// owns a file its first pass created and never added to the index. The git
// listing skips ignored files, so whatever is on disk under a scope path is
// added to it rather than trusting the index to be exhaustive. Board files
// are dropped from both listings, tracked pages included.
function scopeSha256(projectRoot, scopePaths, statePath) {
  if (!Array.isArray(scopePaths) || scopePaths.length === 0) return null;
  const root = path.resolve(projectRoot);
  let files;
  try {
    files = childProcess.execFileSync(
      'git',
      ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', ...scopePaths],
      {
        cwd: root,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
        maxBuffer: 8 * 1024 * 1024,
      },
    ).split('\0').filter((file) => file.length > 0 && !isBoardFile(file));
  } catch (error) {
    files = [];
  }

  const listed = new Set(files);
  for (const file of listScopeFiles(root, scopePaths)) listed.add(file);
  // The runner writes the log after every fingerprint, so a scope that names
  // the packet folder would otherwise read stale against its own row.
  if (typeof statePath === 'string') {
    const stateRelative = stateRelativePath(root, statePath);
    if (stateRelative !== null) listed.delete(stateRelative);
  }

  return digestListedFiles(root, listed);
}

function treeFingerprint(projectRoot, paths, statePath) {
  return {
    head: gitHead(projectRoot),
    scope_sha256: scopeSha256(projectRoot, paths, statePath),
  };
}

// The packet's log and pinned store are runner-owned, so a copy that carried
// them would hold state the copy's own runs never wrote. Both are excluded from
// the copy and from the fingerprint that decides whether the live tree moved. A
// packet outside the project root has neither inside the copy, and git refuses
// an exclusion pathspec that climbs out of the repository.
function workspaceExcludedPaths(projectRoot, packetPath) {
  const root = path.resolve(projectRoot);
  const packetDir = path.resolve(root, packetPath === undefined || packetPath === null ? '.' : packetPath);
  const relativePath = path.relative(root, packetDir);
  if (relativePath.startsWith('..') || path.isAbsolute(relativePath)) return [];
  const relative = relativePath.split(path.sep).join('/');
  const prefix = relative.length === 0 || relative === '.' ? '' : relative.replace(/\/+$/, '') + '/';
  return [prefix + 'loop-state.jsonl', prefix + PINNED_STORE_DIRNAME];
}

function isWorkspaceExcluded(file, excludedPaths) {
  return excludedPaths.some((excludedPath) => file === excludedPath || file.startsWith(excludedPath + '/'));
}

// The exclusion travels as a pathspec instead of a filter after listing, so the
// whole tree is listed once and the list is never passed back to git as one
// argument per file. Board files are dropped after listing by the same rule the
// scope digest uses, so a rebuild never moves the fingerprint of the live tree
// and never enters the copy an isolated item works in.
function listWorkspaceFiles(projectRoot, packetPath) {
  const excludedPaths = workspaceExcludedPaths(projectRoot, packetPath);
  const pathspecs = ['.', ...excludedPaths.map((excludedPath) => ':(exclude)' + excludedPath)];
  const listed = childProcess.execFileSync(
    'git',
    [...WORKSPACE_GIT_CONFIG, 'ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', ...pathspecs],
    {
      cwd: path.resolve(projectRoot),
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      maxBuffer: 8 * 1024 * 1024,
    },
  ).split('\0').filter((file) => file.length > 0);
  return listed.filter((file) => !isWorkspaceExcluded(file, excludedPaths) && !isBoardFile(file));
}

// A scoped item reads only its declared paths, while an unscoped one compares
// the whole listed tree. Both use the same digest, so a later run can tell
// whether the live tree still holds the bytes this copy was taken from.
function liveTreeFingerprint(projectRoot, packetPath, scopePaths) {
  const root = path.resolve(projectRoot);
  if (Array.isArray(scopePaths) && scopePaths.length > 0) {
    const packetDir = path.resolve(root, packetPath === undefined || packetPath === null ? '.' : packetPath);
    return treeFingerprint(root, scopePaths, path.join(packetDir, 'loop-state.jsonl'));
  }
  return {
    head: gitHead(root),
    scope_sha256: digestListedFiles(root, listWorkspaceFiles(root, packetPath)),
  };
}

// The copy is a private repository, so every git call carries the config that
// keeps the operator's hooks, identity and signing settings out of it.
function runWorkspaceGit(workspacePath, args) {
  return childProcess.execFileSync('git', [...WORKSPACE_GIT_CONFIG, ...args], {
    cwd: workspacePath,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  });
}

// An isolated item's verify runs in a throwaway copy, so a failed edit never
// reaches the live tree. The copy carries committed and uncommitted files
// alike, and one private commit records the tree it started from so the diff
// later holds only the item's own edits. The commit is forced, because a copied
// ignore pattern would otherwise leave a listed file out of the base and every
// later diff would report it as unchanged.
function createWorkspace(projectRoot, packetPath, item) {
  const root = path.resolve(projectRoot);
  const scopePaths = item && Array.isArray(item.scope) ? item.scope : [];
  const files = listWorkspaceFiles(root, packetPath);
  const workspacePath = fs.mkdtempSync(path.join(os.tmpdir(), WORKSPACE_PREFIX));
  let base;
  try {
    for (const file of files) {
      const source = path.join(root, file);
      const destination = path.resolve(workspacePath, file);
      const relative = path.relative(workspacePath, destination);
      if (relative.startsWith('..') || path.isAbsolute(relative)) continue;
      let stat;
      try {
        stat = fs.lstatSync(source);
      } catch (error) {
        // A tracked file deleted from the live tree stays absent in the copy, so
        // an earlier deletion is not revived from the index.
        continue;
      }
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      if (stat.isSymbolicLink()) {
        fs.symlinkSync(fs.readlinkSync(source), destination);
      } else if (stat.isFile()) {
        fs.copyFileSync(source, destination);
      }
    }
    runWorkspaceGit(workspacePath, ['init', '-q']);
    runWorkspaceGit(workspacePath, ['add', '-A', '-f']);
    runWorkspaceGit(workspacePath, ['commit', '--no-verify', '-q', '-m', 'base']);
    // The base commit is named on the row, because the diff must be read against
    // the tree the copy started from rather than whatever HEAD later holds.
    base = runWorkspaceGit(workspacePath, ['rev-parse', 'HEAD']).trim();
  } catch (error) {
    fs.rmSync(workspacePath, { recursive: true, force: true });
    throw error;
  }
  return {
    path: workspacePath,
    base,
    live_fingerprint: liveTreeFingerprint(root, packetPath, scopePaths),
  };
}

// A unit's earlier copy is removed before a new start, because its base commit
// describes an older live tree. Only a directory this runner named under the
// temp root is removed, so a hand-edited log cannot point the runner elsewhere.
function isWorkspaceDir(candidate) {
  if (typeof candidate !== 'string' || candidate.length === 0) return false;
  const resolved = path.resolve(candidate);
  return path.dirname(resolved) === path.resolve(os.tmpdir())
    && path.basename(resolved).startsWith(WORKSPACE_PREFIX);
}

function removeUnitWorkspace(rows, itemId, area) {
  for (const row of rows) {
    if (row.kind !== 'started' || row.item !== itemId || unitArea(row) !== area) continue;
    const workspacePath = row.workspace && row.workspace.path;
    if (!isWorkspaceDir(workspacePath)) continue;
    fs.rmSync(path.resolve(workspacePath), { recursive: true, force: true });
  }
}

// The diff is read as a buffer because a path in it need not be valid UTF-8,
// and git is handed the same bytes back. The name list is what the row reports,
// so a reader can see the write set without parsing the patch. The base commit
// is named, so a commit the executor made in the copy stays in the diff instead
// of vanishing into the copy's new HEAD.
function workspaceDiff(workspacePath, base) {
  const diff = childProcess.execFileSync('git', [...WORKSPACE_GIT_CONFIG, 'diff', '--cached', '--binary', base], {
    cwd: workspacePath,
    stdio: ['ignore', 'pipe', 'ignore'],
    maxBuffer: 64 * 1024 * 1024,
  });
  const files = childProcess.execFileSync('git', [...WORKSPACE_GIT_CONFIG, 'diff', '--cached', '--name-only', '-z', base], {
    cwd: workspacePath,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
    maxBuffer: 8 * 1024 * 1024,
  }).split('\0').filter((file) => file.length > 0);
  return { diff, files };
}

// A run inside the copy can create the board's own files there. They are
// removed before the index is taken, so they never ride the diff into the
// live tree, the same rule that keeps them out of the copy and the digests.
function removeBoardFiles(workspacePath) {
  let listed;
  try {
    listed = childProcess.execFileSync('git', [...WORKSPACE_GIT_CONFIG, 'ls-files', '-z', '--cached', '--others'], {
      cwd: workspacePath,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      maxBuffer: 8 * 1024 * 1024,
    }).split('\0').filter((file) => file.length > 0 && isBoardFile(file));
  } catch (error) {
    return;
  }
  for (const file of listed) {
    try {
      fs.rmSync(path.join(workspacePath, file), { force: true });
    } catch (error) {
      // A file that is already gone needs no removal.
    }
  }
}

// A pass lands only while the live tree still holds the bytes the copy was
// taken from, so a concurrent edit is refused instead of overwritten. A diff
// the live tree will not take is refused the same way, and both refusals keep
// the copy so the work it holds can still be inspected. A pass that changed
// nothing has no patch to hand git and is applied as the empty write set.
function applyWorkspace(workspace, projectRoot, item) {
  const root = path.resolve(projectRoot);
  const copy = workspace.path;
  const scopePaths = item && Array.isArray(item.scope) ? item.scope : [];
  const packetPath = item && item.packet_path !== undefined ? item.packet_path : '.';
  if (typeof workspace.base !== 'string' || workspace.base.length === 0) {
    throw new RefusalError(
      'isolated item ' + item.id + ' is refused: its workspace records no base commit; run start again',
      ['workspace copy kept at ' + copy],
    );
  }
  removeBoardFiles(copy);
  runWorkspaceGit(copy, ['add', '-A', '-f']);
  const { diff, files } = workspaceDiff(copy, workspace.base);

  const expected = workspace.live_fingerprint || {};
  const current = liveTreeFingerprint(root, packetPath, scopePaths);
  if (current.head !== (expected.head === undefined ? null : expected.head)
    || current.scope_sha256 !== (expected.scope_sha256 === undefined ? null : expected.scope_sha256)) {
    throw new RefusalError(
      'isolated item ' + item.id + ' is refused: the live tree changed since start',
      ['workspace copy kept at ' + copy],
    );
  }

  if (diff.length > 0) {
    try {
      childProcess.execFileSync('git', ['apply', '--check', '-'], {
        cwd: root,
        input: diff,
        stdio: ['pipe', 'ignore', 'ignore'],
      });
      childProcess.execFileSync('git', ['apply', '--binary', '-'], {
        cwd: root,
        input: diff,
        stdio: ['pipe', 'ignore', 'ignore'],
      });
    } catch (error) {
      throw new RefusalError(
        'isolated item ' + item.id + ' is refused: its diff does not apply to the live tree',
        ['workspace copy kept at ' + copy],
      );
    }
  }

  fs.rmSync(copy, { recursive: true, force: true });
  return {
    diff_sha256: crypto.createHash('sha256').update(diff).digest('hex'),
    files,
  };
}

function contractDigests(packetDir, contract, projectRoot) {
  const resolvedDir = path.resolve(packetDir);
  const digests = {
    goal_sha256: sha256File(path.join(resolvedDir, 'goal.md')),
    loop_sha256: sha256File(path.join(resolvedDir, 'loop.md')),
  };
  const protectedFiles = contract && Array.isArray(contract.protectedFiles) ? contract.protectedFiles : [];
  if (protectedFiles.length > 0) {
    const resolvedProjectRoot = projectRoot === undefined
      ? resolveBinding(resolvedDir).project_root
      : path.resolve(projectRoot);
    digests.protected_sha256 = {};
    for (const protectedFile of protectedFiles) {
      digests.protected_sha256[protectedFile] = sha256File(path.resolve(resolvedProjectRoot, protectedFile));
    }
  }
  return digests;
}

function contractChangeReason(approved, current) {
  if (approved.goal_sha256 !== current.goal_sha256 || approved.loop_sha256 !== current.loop_sha256) {
    return 'goal.md or loop.md changed since the loop was approved; run rebind to re-approve';
  }

  const previousProtected = approved.protected_sha256 || {};
  const currentProtected = current.protected_sha256 || {};
  const paths = [...new Set([...Object.keys(previousProtected), ...Object.keys(currentProtected)])];
  const changedPath = paths.find((protectedFile) => previousProtected[protectedFile] !== currentProtected[protectedFile]);
  return changedPath === undefined
    ? null
    : 'protected file "' + changedPath + '" changed since the loop was approved; run rebind to re-approve';
}

function pinnedStoreDir(packetDir) {
  return path.join(path.resolve(packetDir), PINNED_STORE_DIRNAME);
}

// The packet path is stored relative to the project root, so the store sits
// beside the packet while the protected paths stay relative to the project root.
function packetDirFor(binding) {
  return path.resolve(binding.project_root, binding.packet_path);
}

// A protected path is resolved below the store, so a path that normalizes above
// it is treated as absent and fails closed at the digest check.
function pinnedCopyPath(storeDir, protectedFile) {
  const copyPath = path.resolve(storeDir, protectedFile);
  const relative = path.relative(storeDir, copyPath);
  return relative.startsWith('..') || path.isAbsolute(relative) ? null : copyPath;
}

function contractProtectedFiles(contract) {
  return contract && Array.isArray(contract.protectedFiles) ? contract.protectedFiles : [];
}

// The store is filled once from the live protected files and a copy that already
// exists is never rewritten, so an edit made after approval is caught by the next
// run instead of being healed from the live tree. A rebind has just approved the
// live bytes, so it asks for a refresh: without one the store keeps the old bytes
// and every later run refuses with advice the rebind cannot act on.
function ensurePinnedCopy(packetDir, contract, digests, options = {}) {
  if (!contract || contract.verifyFrom !== 'pinned') return;
  const storeDir = pinnedStoreDir(packetDir);
  const projectRoot = resolveBinding(packetDir).project_root;
  if (options.refresh === true) {
    fs.rmSync(storeDir, { recursive: true, force: true });
  }
  for (const protectedFile of contractProtectedFiles(contract)) {
    const copyPath = pinnedCopyPath(storeDir, protectedFile);
    if (copyPath === null || fs.existsSync(copyPath)) continue;
    fs.mkdirSync(path.dirname(copyPath), { recursive: true });
    fs.copyFileSync(path.resolve(projectRoot, protectedFile), copyPath);
  }
}

// A missing or edited store copy refuses the run before it starts, because the
// command would otherwise grade bytes the operator never approved. The refusal
// names the relative path so the changed file is easy to find.
function assertPinnedCopy(packetDir, contract, digests) {
  if (!contract || contract.verifyFrom !== 'pinned') return;
  const approved = (digests && digests.protected_sha256) || contract.protected_sha256 || {};
  const storeDir = pinnedStoreDir(packetDir);
  for (const protectedFile of contractProtectedFiles(contract)) {
    const copyPath = pinnedCopyPath(storeDir, protectedFile);
    let actual = null;
    if (copyPath !== null) {
      try {
        actual = sha256File(copyPath);
      } catch (error) {
        actual = null;
      }
    }
    if (actual === null || actual !== approved[protectedFile]) {
      throw new RefusalError('pinned copy "' + protectedFile + '" differs from the approved digest; run rebind to re-approve');
    }
  }
}

// The shape digest leaves every verify out, so a passing review can authorize a
// verify swap while any other contract change still shows as a different shape.
function loopShapeSha256(contract) {
  const shape = {
    ...contract,
    items: contract.items.map((item) => {
      const copy = { ...item };
      delete copy.verify;
      return copy;
    }),
  };
  return crypto.createHash('sha256').update(JSON.stringify(shape)).digest('hex');
}

function reviewedDigestsMatch(reviewed, digests) {
  if (!reviewed || typeof reviewed !== 'object') return false;
  if (reviewed.goal_sha256 !== digests.goal_sha256 || reviewed.loop_sha256 !== digests.loop_sha256) {
    return false;
  }
  const reviewedProtected = reviewed.protected_sha256 || {};
  const currentProtected = digests.protected_sha256 || {};
  const paths = [...new Set([...Object.keys(reviewedProtected), ...Object.keys(currentProtected)])];
  return paths.every((protectedFile) => reviewedProtected[protectedFile] === currentProtected[protectedFile]);
}

// Only the latest review counts, because an earlier pass covered an older
// contract. A pin or a swap may trust it only when its digests are the ones the
// rebind is about to write.
function latestPassingReview(rows, digests) {
  let latest = null;
  for (const row of rows) {
    if (row.kind === 'verify_review') {
      latest = row;
    }
  }
  if (latest === null || latest.verdict !== 'pass') return null;
  return reviewedDigestsMatch(latest.reviewed, digests) ? latest : null;
}

// Two failed reviews after the latest rebind end the review loop. A later review
// reads the earlier answers in the packet scratch folder and follows them instead
// of judging the contract, so no third prompt is printed. A rebind row resets the
// count, an unavailable row never counts as a fail and no state file means zero.
function failedReviewsAfterLatestRebind(rows) {
  let startIndex = 0;
  for (let index = 0; index < rows.length; index += 1) {
    if (rows[index].kind === 'rebind') startIndex = index + 1;
  }
  let failed = 0;
  for (const row of rows.slice(startIndex)) {
    if (row.kind === 'verify_review' && row.verdict === 'fail') failed += 1;
  }
  return failed;
}

function assertReviewLimit(rows) {
  if (failedReviewsAfterLatestRebind(rows) >= 2) {
    throw new RefusalError('two verify reviews failed after the latest rebind, so no third review is run. The operator decides: approve the contract with a plain rebind after the real gaps are fixed, or stop');
  }
}

// A review scores the verifies, so it can authorize only a verify-cell change.
// goal.md and the protected files stay operator-only, and their digests prove it.
function approvedScopeChangeReason(approved, current) {
  if (approved.goal_sha256 !== current.goal_sha256) {
    return 'goal.md changed since the loop was approved; a verify review authorizes only a verify cell change, so run rebind after operator approval';
  }

  const previousProtected = approved.protected_sha256 || {};
  const currentProtected = current.protected_sha256 || {};
  const paths = [...new Set([...Object.keys(previousProtected), ...Object.keys(currentProtected)])];
  const changedPath = paths.find((protectedFile) => previousProtected[protectedFile] !== currentProtected[protectedFile]);
  return changedPath === undefined
    ? null
    : 'protected file "' + changedPath + '" changed since the loop was approved; a verify review authorizes only a verify cell change, so run rebind after operator approval';
}

function verifySwapReason(itemId) {
  return 'repair verify for ' + itemId + ' differs from loop.md; edit the verify cell in loop.md, then run rebind';
}

function findVerifySwap(contract, rows) {
  const items = new Map(contract.items.map((item) => [item.id, item]));
  let startIndex = 0;
  for (let index = 0; index < rows.length; index += 1) {
    if (rows[index].kind === 'rebind') startIndex = index + 1;
  }
  for (const row of rows.slice(startIndex)) {
    if (row.status !== 'repaired' || !row.repair || typeof row.repair.new_cmd !== 'string') continue;
    const item = items.get(row.item);
    if (item && row.repair.new_cmd.trim() !== item.verify.trim()) return item.id;
  }
  return null;
}

function printResult(result) {
  process.stdout.write(JSON.stringify(result) + '\n');
}

// The board is a courtesy and never a gate. It is rebuilt once per command
// that wrote a row, after the result line is printed, and its own output is
// dropped. A board that fails, hangs, prints too much, is missing or kills
// itself costs one stderr line and nothing else: no exit status, no stdout
// line and no state row ever changes because of it, and it never stops the
// loop. The environment can lower the time limit so the suite proves the
// timeout path quickly, the way LOOP_VERIFY_TIMEOUT_MS does for a verify.
const BOARD_BUILD_TIMEOUT_MS = 10000;
const BOARD_LINE_LIMIT = 300;

function refreshBoard(packetDir) {
  try {
    // The board belongs to the first folder with a board.json on the way from
    // the packet up to the folder named specs. The walk starts at the real
    // path, because a packet reached through a symlink owns the board of its
    // real folder, and only a regular file counts: reading a FIFO would block
    // before the time limit below ever starts. Without one, or with the
    // answer none, there is nothing to refresh.
    let dir;
    try {
      dir = fs.realpathSync(path.resolve(packetDir));
    } catch (error) {
      dir = path.resolve(packetDir);
    }
    let answer;
    while (true) {
      const file = path.join(dir, 'board.json');
      let stat = null;
      try {
        stat = fs.statSync(file);
      } catch (error) {
        stat = null;
      }
      if (stat !== null && stat.isFile()) {
        try {
          answer = JSON.parse(fs.readFileSync(file, 'utf8')).answer;
        } catch (error) {
          // An unreadable answer is left to the board to refuse by name.
          answer = undefined;
        }
        break;
      }
      if (path.basename(dir) === 'specs') return;
      const parent = path.dirname(dir);
      if (parent === dir) return;
      dir = parent;
    }
    if (answer === 'none') return;

    const override = Number(process.env.LOOP_BOARD_TIMEOUT_MS);
    const limit = Number.isSafeInteger(override) && override > 0
      ? Math.min(override, BOARD_BUILD_TIMEOUT_MS)
      : BOARD_BUILD_TIMEOUT_MS;
    const script = path.join(__dirname, '..', '..', '..', 'sk-design', 'sk-design-loop-artifact', 'scripts', 'board.cjs');
    let why = null;
    if (!fs.existsSync(script)) {
      why = 'board.cjs is missing';
    } else {
      // Its own process group, so the time limit also ends what the build started.
      const result = childProcess.spawnSync(process.execPath, [script, 'build', '--packet', packetDir], {
        detached: true,
        encoding: 'utf8',
        timeout: limit,
        // SIGKILL rather than SIGTERM, because a board that ignores SIGTERM
        // would hold the wait open past the limit, and the limit is the only
        // bound the loop has on the board.
        killSignal: 'SIGKILL',
        maxBuffer: 1024 * 1024,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      // However the build ended, its whole process group is ended when it
      // still lives, with no grace period: a board that kills itself can leave
      // a child behind, and the time limit and an output overflow end only the
      // build itself.
      if (Number.isInteger(result.pid) && result.pid > 1) {
        signalGroup(result.pid, 'SIGKILL');
      }
      const timedOut = Boolean(result.error && result.error.code === 'ETIMEDOUT');
      if (timedOut) {
        why = 'the build took more than ' + limit + ' ms';
      } else if (result.error && result.error.code === 'ENOBUFS') {
        why = 'the build printed too much';
      } else if (result.error) {
        why = 'the build could not start';
      } else if (result.signal) {
        why = 'the build was killed by ' + result.signal;
      } else if (result.status !== 0) {
        // The board names what it misses, such as an item without a note, on its first line.
        const told = String(result.stderr || '').split('\n').find((text) => text.trim());
        why = 'the build exited ' + result.status + (told ? ': ' + told : '');
      }
    }
    if (why !== null) {
      const line = ('loop: board not refreshed: ' + why).replace(/\s+/g, ' ').trim();
      // A synchronous write to descriptor 2 inside this try, because an
      // asynchronous stream write raises its error outside the try when the
      // reader has closed, and that error would change the exit code.
      fs.writeSync(2, line.slice(0, BOARD_LINE_LIMIT) + '\n');
    }
  } catch (error) {
    // A refresh that fails inside the runner itself stays silent rather than
    // taking the loop down with it.
  }
}

class RefusalError extends Error {
  constructor(message, details) {
    super(message);
    this.name = 'RefusalError';
    this.details = Array.isArray(details) ? details : [];
  }
}

function parseRunnerArgs(command, argv) {
  const allowed = new Set(['--packet']);
  const required = ['packet'];
  const usage = 'usage: ' + command + ' --packet <dir>' + (
    command === 'record'
      ? ' --item <id> (--run | --status <failed|repaired>) [options]'
      : command === 'review'
        ? ' --executor <kind> [--model <name>] (--output <file> | --unavailable --reason <text>)'
        : command === 'start'
          ? ' --item <id> [--area <name>] [--owner <text>] [--lease-ms <n>]'
          : command === 'rollback'
            ? ' --line <n> --reason <text>'
            : command === 'rebind'
              ? ' [--require-review | --no-review]'
              : ''
  );
  if (command === 'record') {
    for (const flag of ['--item', '--status', '--run', '--area', '--verify-cmd', '--exit', '--p0', '--p1', '--fixed', '--old-cmd', '--reason', '--new-cmd', '--note']) {
      allowed.add(flag);
    }
    required.push('item');
  }
  if (command === 'review') {
    for (const flag of ['--executor', '--model', '--output', '--reason', '--unavailable']) {
      allowed.add(flag);
    }
    required.push('executor');
  }
  if (command === 'start') {
    for (const flag of ['--item', '--area', '--owner', '--lease-ms']) {
      allowed.add(flag);
    }
    required.push('item');
  }
  if (command === 'rollback') {
    for (const flag of ['--line', '--reason']) {
      allowed.add(flag);
    }
  }
  if (command === 'rebind') {
    allowed.add('--require-review');
    allowed.add('--no-review');
  }

  const values = {};
  const switches = new Set();
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index];
    const isSwitch = flag === '--run' || flag === '--unavailable' || flag === '--require-review' || flag === '--no-review';
    const repeated = isSwitch ? switches.has(flag) : Object.prototype.hasOwnProperty.call(values, flag);
    if (!allowed.has(flag) || repeated) {
      throw new UsageError(usage);
    }
    if (isSwitch) {
      switches.add(flag);
      continue;
    }
    if (index + 1 >= argv.length || argv[index + 1].startsWith('--')) {
      throw new UsageError('missing value for ' + flag);
    }
    values[flag] = argv[index + 1];
    index += 1;
  }

  const options = {
    packet: values['--packet'] || null,
    item: values['--item'] || null,
    run: switches.has('--run'),
    status: values['--status'] || null,
    area: values['--area'],
    verifyCmd: values['--verify-cmd'],
    exit: undefined,
    p0: undefined,
    p1: undefined,
    fixed: undefined,
    oldCmd: values['--old-cmd'],
    reason: values['--reason'],
    newCmd: values['--new-cmd'],
    note: values['--note'] === undefined ? null : values['--note'],
    executor: values['--executor'] || null,
    model: values['--model'],
    owner: values['--owner'] === undefined ? null : values['--owner'],
    leaseMs: undefined,
    output: values['--output'],
    unavailable: switches.has('--unavailable'),
    requireReview: switches.has('--require-review'),
    noReview: switches.has('--no-review'),
  };

  for (const name of required) {
    if (options[name] === null) {
      throw new UsageError('missing --' + name + (name === 'packet' ? ' directory' : ' value'));
    }
  }
  if (command === 'record') {
    if (options.status === null && !options.run) {
      throw new UsageError('missing --status: pass --run to run the item verify, or --status failed or repaired');
    }
    if (options.status !== null && !['verified', 'failed', 'repaired'].includes(options.status)) {
      throw new UsageError('--status must be verified, failed or repaired');
    }
    if (options.run && options.status !== null && options.status !== 'verified') {
      throw new UsageError('--run records verified or failed from the observed exit, so it takes no --status ' + options.status);
    }
    if (options.run && (options.oldCmd !== undefined || options.reason !== undefined || options.newCmd !== undefined)) {
      throw new UsageError('--run executes the item verify, so it takes no repair flags; record a repair with --status repaired');
    }
    options.status = options.run ? null : options.status;
  }
  if (command === 'review') {
    // An unavailable verdict with no reason records a blank why, so a missing,
    // empty or whitespace-only one is refused the same way.
    if (options.unavailable && (options.reason === undefined || options.reason.trim().length === 0)) {
      throw new UsageError('missing --reason: --unavailable must say why the reviewer did not answer');
    }
    if (!options.unavailable && options.output === undefined) {
      throw new UsageError('missing --output: pass the reviewer answer file, or --unavailable with --reason');
    }
  }
  if (options.noReview && options.requireReview) {
    throw new UsageError('--no-review and --require-review name opposite review policies; pass at most one');
  }

  for (const [flag, key] of [['--exit', 'exit'], ['--p0', 'p0'], ['--p1', 'p1'], ['--fixed', 'fixed']]) {
    if (values[flag] !== undefined) {
      if (!/^-?\d+$/.test(values[flag])) {
        throw new UsageError(flag + ' must be an integer');
      }
      const number = Number(values[flag]);
      if (!Number.isSafeInteger(number) || (key !== 'exit' && number < 0)) {
        throw new UsageError(flag + ' is outside the supported range');
      }
      options[key] = number;
    }
  }

  if (command === 'start') {
    options.leaseMs = DEFAULT_LEASE_MS;
    if (values['--lease-ms'] !== undefined) {
      const leaseMs = Number(values['--lease-ms']);
      if (!/^\d+$/.test(values['--lease-ms']) || !Number.isSafeInteger(leaseMs) || leaseMs <= 0) {
        throw new UsageError('--lease-ms must be a positive integer');
      }
      options.leaseMs = leaseMs;
    }
  }

  // A rollback is addressed by one physical line of the append-only log, so the
  // line is a positive integer and the reason must say why the row is taken back.
  if (command === 'rollback') {
    if (values['--line'] === undefined) {
      throw new UsageError('missing --line value');
    }
    if (!/^\d+$/.test(values['--line'])) {
      throw new UsageError('--line must be a positive integer');
    }
    const line = Number(values['--line']);
    if (!Number.isSafeInteger(line) || line <= 0) {
      throw new UsageError('--line must be a positive integer');
    }
    if (values['--reason'] === undefined) {
      throw new UsageError('missing --reason value');
    }
    if (values['--reason'].trim().length === 0) {
      throw new UsageError('--reason must not be empty');
    }
    options.line = line;
    options.reason = values['--reason'];
  }

  return options;
}

function resolveBinding(packetDir) {
  const resolvedDir = path.resolve(packetDir);
  try {
    const repositoryRoot = path.resolve(childProcess.execFileSync('git', ['rev-parse', '--show-toplevel'], {
      cwd: resolvedDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim());
    const relativeDir = path.relative(repositoryRoot, fs.realpathSync(resolvedDir)).split(path.sep).join('/');
    return {
      packet_path: relativeDir || '.',
      worktree: repositoryRoot,
      project_root: repositoryRoot,
    };
  } catch (error) {
    // When Git lookup fails, both binding values use the real packet directory so a
    // symlinked directory binds the same as its target.
    const realDir = fs.realpathSync(resolvedDir);
    return {
      packet_path: realDir,
      worktree: realDir,
      project_root: path.resolve(process.cwd()),
    };
  }
}

// A symlinked state file can redirect reads and writes outside the packet, and a
// dangling link would be created as its target on append, so only a regular file
// is accepted. A directory, FIFO, socket or device at that path would block or
// crash the read, so those are refused too.
function assertRegularStateFile(statePath) {
  let stat;
  try {
    stat = fs.lstatSync(statePath);
  } catch (error) {
    if (error.code === 'ENOENT') return;
    throw new RefusalError('unable to read loop-state.jsonl');
  }
  if (stat.isSymbolicLink()) {
    throw new RefusalError('loop-state.jsonl must be a regular file, not a symlink');
  }
  if (!stat.isFile()) {
    throw new RefusalError('loop-state.jsonl must be a regular file');
  }
}

// A rollback row names the line it takes back, so every parsed row keeps its
// own 1-based line number. The map stays outside the row objects so the JSON
// written to loop-state.jsonl never changes.
const rowLineNumbers = new WeakMap();
let supersededLines = new Set();
let supersededRollbacks = new Map();

// A rollback row pins the text of the line it takes back with a sha256, so a
// hand-edited log must be refused instead of read as if the row were still
// work. The rollback row's own line and the superseded line are both named so
// the edit is easy to find.
function assertSupersededLineHash(lines, row, rowLine) {
  if (row.kind !== 'rollback' || !Number.isSafeInteger(row.supersedes_line)) return;
  const lineText = lines[row.supersedes_line - 1];
  const actualSha256 = lineText === undefined
    ? null
    : crypto.createHash('sha256').update(lineText).digest('hex');
  if (actualSha256 === row.supersedes_sha256) return;
  throw new RefusalError('loop-state.jsonl line ' + rowLine + ' rolls back line ' + row.supersedes_line
    + (lineText === undefined ? ', which is missing' : ', whose text no longer matches its recorded sha256'));
}

// `check` validates the contract without reading the state log, so it runs this
// narrower pass to keep the same refusal a state-reading command gives.
function assertStateSupersededLineHashes(packetDir) {
  const statePath = path.join(path.resolve(packetDir), 'loop-state.jsonl');
  if (!fs.existsSync(statePath)) return;
  assertRegularStateFile(statePath);
  let contents = '';
  try {
    contents = fs.readFileSync(statePath, 'utf8');
  } catch (error) {
    throw new RefusalError('unable to read loop-state.jsonl');
  }
  const lines = contents.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    if (lines[index].trim().length === 0) continue;
    let row;
    try {
      row = JSON.parse(lines[index]);
    } catch (error) {
      throw new RefusalError('loop-state.jsonl contains invalid JSON on line ' + (index + 1));
    }
    assertSupersededLineHash(lines, row, index + 1);
  }
}

function readState(packetDir, binding, options = {}) {
  const statePath = path.join(path.resolve(packetDir), 'loop-state.jsonl');
  assertRegularStateFile(statePath);
  let contents = '';
  try {
    if (fs.existsSync(statePath)) {
      contents = fs.readFileSync(statePath, 'utf8');
    }
  } catch (error) {
    throw new RefusalError('unable to read loop-state.jsonl');
  }

  const rows = [];
  const lines = contents.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    if (lines[index].trim().length === 0) continue;
    let row;
    try {
      row = JSON.parse(lines[index]);
    } catch (error) {
      throw new RefusalError('loop-state.jsonl contains invalid JSON on line ' + (index + 1));
    }
    if (!row || typeof row !== 'object') {
      throw new RefusalError('loop-state.jsonl is bound to a different packet or worktree');
    }
    rows.push(row);
    rowLineNumbers.set(row, index + 1);
  }

  // A rollback row takes back one earlier line, so every reader must treat the
  // named line as no work. Without a rollback row the set stays empty.
  supersededLines = new Set();
  supersededRollbacks = new Map();
  for (const row of rows) {
    if (row.kind === 'rollback' && Number.isSafeInteger(row.supersedes_line)) {
      assertSupersededLineHash(lines, row, rowLineNumbers.get(row));
      supersededLines.add(row.supersedes_line);
      supersededRollbacks.set(row.supersedes_line, row);
    }
  }

  if (options.anyBinding) {
    return { rows, statePath };
  }

  let latestRebind = -1;
  for (let index = 0; index < rows.length; index += 1) {
    if (rows[index].kind === 'rebind') {
      latestRebind = index;
    }
  }

  // Rows written before the latest rebind may carry an older binding.
  for (let index = Math.max(latestRebind, 0); index < rows.length; index += 1) {
    const row = rows[index];
    if (row.packet_path !== binding.packet_path || row.worktree !== binding.worktree) {
      throw new RefusalError('loop-state.jsonl is bound to a different packet or worktree');
    }
  }
  return { rows, statePath };
}

// A record row names the approved line its verify came from, so a later reader
// can tell a loop.md verify from one the repair path recorded.
function latestRebindLine(rows) {
  let latest = null;
  for (const row of rows) {
    if (row.kind === 'rebind') {
      latest = row;
    }
  }
  if (latest === null) return null;
  const line = rowLineNumbers.get(latest);
  return line === undefined ? null : line;
}

// A hand-edited or copied state file can end without a newline; appending then
// merges two JSON objects into one invalid line.
function ensureTrailingNewline(statePath) {
  if (!fs.existsSync(statePath)) return;
  const existing = fs.readFileSync(statePath, 'utf8');
  if (existing.length > 0 && !existing.endsWith('\n')) {
    fs.appendFileSync(statePath, '\n', 'utf8');
  }
}

// A row that carries a kind is bookkeeping, not an item's work, so it must never
// move progress, readiness or the failure count. A rollback row takes back the
// line it names, so that line likewise stops counting as work.
function isWorkRow(row) {
  if (row.kind !== undefined && row.kind !== null) return false;
  const lineNumber = rowLineNumbers.get(row);
  return lineNumber === undefined || !supersededLines.has(lineNumber);
}

// A rollback row stands in for the line it supersedes as that unit's latest
// row, so an earlier failure or verify no longer decides the unit's state. The
// superseded line keeps its own row and still counts toward the failure cap.
function latestCandidate(row) {
  const lineNumber = rowLineNumbers.get(row);
  if (lineNumber === undefined) return row;
  const rollback = supersededRollbacks.get(lineNumber);
  return rollback === undefined ? row : rollback;
}

function latestRowsByItem(rows) {
  const latest = new Map();
  for (const row of rows) {
    if (row.kind !== undefined && row.kind !== null) continue;
    latest.set(row.item, latestCandidate(row));
  }
  return latest;
}

function latestUnitRow(rows, itemId, area, round) {
  let latest = null;
  for (const row of rows) {
    if (row.kind !== undefined && row.kind !== null) continue;
    if (row.item === itemId && row.area === area && (round === undefined || row.round === round)) {
      latest = latestCandidate(row);
    }
  }
  return latest;
}

function repeatItemSet(contract) {
  return new Set(contract.repeat ? contract.repeat.items : []);
}

function isRepeatUnitDone(rows, itemId, area, round) {
  const row = latestUnitRow(rows, itemId, area, round);
  return Boolean(row && row.status === 'verified');
}

function isRoundComplete(contract, rows, round) {
  return contract.repeat.items.every((itemId) => contract.repeat.areas.every((area) => isRepeatUnitDone(rows, itemId, area, round)));
}

function completedRounds(contract, rows) {
  if (contract.shape !== 'rotation' || !contract.repeat) return 0;
  let maximumRound = 0;
  for (const row of rows) {
    if (!isWorkRow(row)) continue;
    if (Number.isInteger(row.round) && row.round > maximumRound) maximumRound = row.round;
  }
  let completed = 0;
  while (completed < maximumRound && isRoundComplete(contract, rows, completed + 1)) {
    completed += 1;
  }
  return completed;
}

function countValue(value) {
  return Number.isFinite(value) && value >= 0 ? value : 0;
}

function roundFindings(contract, rows, round) {
  let p0 = 0;
  let p1 = 0;
  let fixed = 0;
  const repeatSet = repeatItemSet(contract);
  const latestNonRepeatRows = latestRowsByItem(rows.filter((row) => (
    (row.kind === undefined || row.kind === null) && row.round === round
  )));
  const rowsToCount = [];
  for (const itemId of contract.repeat.items) {
    for (const area of contract.repeat.areas) {
      rowsToCount.push(latestUnitRow(rows, itemId, area, round));
    }
  }
  for (const item of contract.items) {
    if (!repeatSet.has(item.id)) {
      rowsToCount.push(latestNonRepeatRows.get(item.id));
    }
  }
  for (const row of rowsToCount) {
    const findings = row && row.findings;
    p0 += countValue(findings && findings.p0);
    p1 += countValue(findings && findings.p1);
    fixed += countValue(findings && findings.fixed);
  }
  return { p0, p1, fixed };
}

function roundIsClean(contract, rows, round) {
  const findings = roundFindings(contract, rows, round);
  return findings.p0 + findings.p1 === 0;
}

// A graph or list loop has no rounds to compare, so status reports the counts
// its latest row per item carries. Only the latest row of an item counts, so a
// corrected or repeated record replaces the earlier one instead of adding to it.
function sumFindings(contract, rows) {
  const latestByItem = latestRowsByItem(rows);
  let p0 = 0;
  let p1 = 0;
  let fixed = 0;
  for (const item of contract.items) {
    const row = latestByItem.get(item.id);
    const findings = row && row.findings;
    p0 += countValue(findings && findings.p0);
    p1 += countValue(findings && findings.p1);
    fixed += countValue(findings && findings.fixed);
  }
  return { p0, p1, fixed };
}

function isNonRepeatDone(latestByItem, itemId) {
  const row = latestByItem.get(itemId);
  return Boolean(row && row.status === 'verified');
}

// A verified item is stale only when its row recorded a scoped fingerprint and
// the current content no longer matches it. An unscoped item and a row written
// before fingerprints existed have nothing to compare, so they cost no read.
function staleItems(contract, latestByItem, projectRoot, statePath) {
  const scopes = contract.scopes;
  if (!scopes || typeof projectRoot !== 'string') return [];
  const stale = [];
  for (const item of contract.items) {
    const scopePaths = scopes[item.id];
    if (!Array.isArray(scopePaths) || scopePaths.length === 0) continue;
    const row = latestByItem.get(item.id);
    if (!row || row.status !== 'verified') continue;
    const recorded = row.tree && row.tree.scope_sha256;
    if (typeof recorded !== 'string') continue;
    if (scopeSha256(projectRoot, scopePaths, statePath) === recorded) continue;
    const line = rowLineNumbers.get(row);
    stale.push({ item: item.id, line: line === undefined ? null : line });
  }
  return stale;
}

// A unit that fails twice with the same normalized output is not making
// progress, so status names the unit and the shared signature. The list is
// advisory: it changes no stop value and refuses no record, because only the
// failure cap may end a loop.
function stalledUnits(contract, rows) {
  const repeatSet = repeatItemSet(contract);
  const stalls = [];
  for (const item of contract.items) {
    const areas = repeatSet.has(item.id) ? contract.repeat.areas : [null];
    for (const area of areas) {
      const failedRows = rows.filter((row) => isWorkRow(row)
        && row.item === item.id
        && unitArea(row) === area
        && row.status === 'failed');
      if (failedRows.length < 2) continue;
      const previousSignature = failedRows[failedRows.length - 2].verify
        && failedRows[failedRows.length - 2].verify.failure_signature;
      const latestSignature = failedRows[failedRows.length - 1].verify
        && failedRows[failedRows.length - 1].verify.failure_signature;
      if (typeof previousSignature !== 'string' || previousSignature.length === 0) continue;
      if (previousSignature !== latestSignature) continue;
      stalls.push({ item: item.id, area, failure_signature: latestSignature });
    }
  }
  return stalls;
}

// A started row names a unit the runner believes is being worked on. The lease is
// advisory: an expired lease is reported so a resume can take over, and it never
// blocks the record that closes the entry.
function inFlightUnits(contract, rows, now = Date.now()) {
  const repeatSet = repeatItemSet(contract);
  const inFlight = [];
  for (const item of contract.items) {
    const areas = repeatSet.has(item.id) ? contract.repeat.areas : [null];
    for (const area of areas) {
      const open = latestOpenStart(rows, item.id, area);
      if (open === null) continue;
      const leaseMs = Number.isSafeInteger(open.row.lease_ms) ? open.row.lease_ms : DEFAULT_LEASE_MS;
      const startedAt = Date.parse(open.row.started_at);
      inFlight.push({
        item: item.id,
        area,
        owner: open.row.owner === undefined ? null : open.row.owner,
        started_at: open.row.started_at === undefined ? null : open.row.started_at,
        lease_ms: leaseMs,
        lease_expired: Number.isFinite(startedAt) && now - startedAt > leaseMs,
      });
    }
  }
  return inFlight;
}

// A stopped loop must name the writes it finished and the ones it may have left
// half done. The inventory comes from rows the log already holds, so it never
// becomes a second truth, and a unit still working in an isolated copy reports
// that copy because the live tree never saw its writes.
function writeInventory(contract, rows, inFlight) {
  const repeatSet = repeatItemSet(contract);
  const completed = [];
  const uncertain = [];
  for (const item of contract.items) {
    if (!item.mutates) continue;
    const areas = repeatSet.has(item.id) ? contract.repeat.areas : [null];
    for (const area of areas) {
      const latest = latestUnitRowFor(rows, item.id, area);
      const settled = latest !== null
        && (latest.status === 'verified' || latest.status === 'failed' || latest.kind === 'rollback');
      if (settled) {
        completed.push({ item: item.id, area });
        continue;
      }
      // A start with no later work row is the precise signal; a baseline with no
      // work row after it keeps a log written before started rows conservative.
      const open = inFlight.some((unit) => unit.item === item.id && unit.area === area);
      const baselineOnly = latest === null && baselineFor(rows, item.id, area) !== null;
      if (!open && !baselineOnly) continue;
      const entry = { item: item.id, area };
      const start = latestOpenStart(rows, item.id, area);
      if (start !== null && start.row.workspace && typeof start.row.workspace.path === 'string') {
        entry.workspace_path = start.row.workspace.path;
      }
      uncertain.push(entry);
    }
  }
  return { completed, uncertain };
}

// The final verify covers the whole loop, so it decides `done` only once every
// unit is finished. A final row written before the latest work row describes a
// tree that has changed since, and a rollback takes a final row back with the
// line it names, so neither can hold `done`. Only the failures after that row
// count under the same cap as unit failures, because a failure from before it
// tested a tree the recovery has already replaced.
function finalVerifyGate(rows, failureCap) {
  let latestWorkLine = 0;
  for (const row of rows) {
    if (!isWorkRow(row)) continue;
    const line = rowLineNumbers.get(row);
    if (line !== undefined && line > latestWorkLine) latestWorkLine = line;
  }

  let latestFinal = null;
  let failedFinals = 0;
  for (const row of rows) {
    if (row.kind !== 'final') continue;
    const line = rowLineNumbers.get(row);
    if (line === undefined || supersededLines.has(line)) continue;
    if (line <= latestWorkLine) continue;
    if (row.status === 'failed') failedFinals += 1;
    if (latestFinal === null || line > latestFinal.line) latestFinal = { line, row };
  }

  if (latestFinal === null) {
    return { stop: 'continue', reason: 'the final verify has not passed' };
  }
  // A passing final row closes the loop even when earlier final rows failed:
  // that is the state the rollback and re-record recovery produces, and the
  // cap must not keep it open.
  if (latestFinal.row.status === 'passed') return null;
  if (failedFinals >= failureCap) {
    return {
      stop: 'no_progress',
      reason: 'the final verify failed ' + failedFinals + ' times, reaching the failure cap of ' + failureCap,
    };
  }
  if (latestFinal.row.status === 'failed') {
    return { stop: 'blocked', reason: 'final verify failed' };
  }
  return { stop: 'continue', reason: 'the final verify has not passed' };
}

function getStatus(contract, rows, projectRoot, statePath) {
  const latestByItem = latestRowsByItem(rows);
  const repeatSet = repeatItemSet(contract);
  const failedItem = contract.items.find((item) => {
    if (repeatSet.has(item.id)) {
      return contract.repeat.areas.some((area) => {
        const row = latestUnitRow(rows, item.id, area);
        return row && row.status === 'failed';
      });
    }
    const row = latestByItem.get(item.id);
    return row && row.status === 'failed';
  });
  const completed = completedRounds(contract, rows);
  // A list or graph loop has no rotation to count, so its round cap binds
  // attempts per item: each work row is one attempt, and the round in use is
  // the most attempts any item has made.
  const attemptsByItem = new Map();
  if (contract.shape !== 'rotation') {
    for (const row of rows) {
      if (!isWorkRow(row)) continue;
      attemptsByItem.set(row.item, (attemptsByItem.get(row.item) || 0) + 1);
    }
  }
  const mostAttempts = contract.items.reduce((most, item) => Math.max(most, attemptsByItem.get(item.id) || 0), 0);
  const round = contract.shape === 'rotation' ? completed + 1 : Math.max(mostAttempts, 1);
  const completedFindings = contract.shape === 'rotation' && completed > 0 ? roundFindings(contract, rows, completed) : null;
  const reportedFindings = contract.shape === 'rotation' ? completedFindings : sumFindings(contract, rows);
  const cleanCompletedRound = completedFindings !== null && completedFindings.p0 + completedFindings.p1 === 0;
  let stop = 'continue';
  let reason = 'work remains';
  const failureCap = contract.failureCap || DEFAULT_FAILURE_CAP;
  let cappedFailure = null;
  for (const item of contract.items) {
    const areas = repeatSet.has(item.id) ? contract.repeat.areas : [null];
    for (const area of areas) {
      const failures = rows.filter((row) => isWorkRow(row)
        && row.item === item.id
        && unitArea(row) === area
        && row.status === 'failed').length;
      if (failures >= failureCap) {
        cappedFailure = { itemId: item.id, area, failures };
        break;
      }
    }
    if (cappedFailure) break;
  }
  // An unverified item that has used every attempt the cap allows cannot
  // recover, so the loop stops there instead of waiting on the failure cap.
  const cappedItem = contract.shape === 'rotation'
    ? undefined
    : contract.items.find((item) => !isNonRepeatDone(latestByItem, item.id)
      && (attemptsByItem.get(item.id) || 0) >= contract.cap);

  if (cappedFailure) {
    stop = 'no_progress';
    reason = unitLabel(cappedFailure.itemId, cappedFailure.area)
      + ' failed ' + cappedFailure.failures + ' times, reaching the failure cap of ' + failureCap;
  } else if (cappedItem) {
    stop = 'capped';
    reason = cappedItem.id + ' used ' + (attemptsByItem.get(cappedItem.id) || 0)
      + ' attempts without verifying, reaching the round cap of ' + contract.cap;
  } else if (failedItem) {
    stop = 'blocked';
    reason = 'latest row for ' + failedItem.id + ' is failed';
  } else if (contract.shape === 'rotation') {
    const nonRepeatDone = contract.items.every((item) => repeatSet.has(item.id) || isNonRepeatDone(latestByItem, item.id));
    if (cleanCompletedRound && nonRepeatDone) {
      stop = 'done';
      reason = 'the last completed round has no open findings';
    } else if (!cleanCompletedRound && completedFindings && completedFindings.fixed === 0 && completedFindings.p0 + completedFindings.p1 > 0) {
      stop = 'no_progress';
      reason = 'the last completed round left findings and fixed none';
    } else if (!cleanCompletedRound && completed >= contract.cap) {
      stop = 'capped';
      reason = 'the completed round count reached the cap';
    }
  } else if (contract.shape !== 'rotation' && contract.items.every((item) => isNonRepeatDone(latestByItem, item.id))) {
    stop = 'done';
    reason = 'every item is verified';
  }

  // A done branch means the whole loop is finished, so a declared final verify
  // has the last word on it. Without the line the check costs nothing. The
  // runner reports the gate so `next` can tell an open final verify from a unit
  // stop without repeating the done branch.
  let finalGate = null;
  if (stop === 'done' && contract.finalVerify) {
    finalGate = finalVerifyGate(rows, failureCap);
    if (finalGate !== null) {
      stop = finalGate.stop;
      reason = finalGate.reason;
    }
  }

  const totalUnits = contract.shape === 'rotation'
    ? contract.items.filter((item) => !repeatSet.has(item.id)).length + contract.repeat.items.length * contract.repeat.areas.length
    : contract.items.length;
  const progressRound = contract.shape === 'rotation' && completed > 0 && (
    (stop !== 'continue' && stop !== 'blocked') || (stop === 'continue' && cleanCompletedRound)
  )
    ? completed
    : round;
  let doneUnits = 0;
  const openItems = [];
  for (const item of contract.items) {
    if (repeatSet.has(item.id)) {
      for (const area of contract.repeat.areas) {
        if (isRepeatUnitDone(rows, item.id, area, progressRound)) {
          doneUnits += 1;
        } else {
          openItems.push({ id: item.id, area });
        }
      }
    } else if (isNonRepeatDone(latestByItem, item.id)) {
      doneUnits += 1;
    } else {
      openItems.push({ id: item.id, area: null });
    }
  }

  const inFlight = inFlightUnits(contract, rows);
  const status = {
    shape: contract.shape,
    cap: contract.cap,
    round,
    items_done: doneUnits,
    items_total: totalUnits,
    open_items: openItems,
    findings: reportedFindings,
    stop,
    reason,
    final_gate: finalGate,
    completedRounds: completed,
    stalls: stalledUnits(contract, rows),
    in_flight: inFlight,
    stale: staleItems(contract, latestByItem, projectRoot, statePath),
  };
  // A continue loop is still running, so its writes are not a recovery question
  // yet; only a stop is worth the completed and uncertain split.
  if (stop !== 'continue') {
    status.writes = writeInventory(contract, rows, inFlight);
  }
  return status;
}

function dependencyIsDone(contract, rows, dependencyId, round, area) {
  if (!repeatItemSet(contract).has(dependencyId)) {
    return isNonRepeatDone(latestRowsByItem(rows), dependencyId);
  }
  // Repeat units complete per area, so the dependency is read in the active area.
  return isRepeatUnitDone(rows, dependencyId, area, round);
}

// The ready set before the single-writer narrowing, so a record guard can tell a
// read-only unit apart from a writer that has to wait its turn.
function collectReadyItems(contract, rows, status) {
  if (status.stop !== 'continue') return [];
  // A declared final verify is the loop's last gate, so no unit is offered while
  // it is still open. Without this, a clean rotation would start its next round
  // before the whole-loop command had a chance to run.
  if (status.final_gate) return [];
  const latestByItem = latestRowsByItem(rows);
  const repeatSet = repeatItemSet(contract);
  const completed = status.completedRounds;
  const offerNonRepeatOnly = completed > 0 && roundIsClean(contract, rows, completed)
    && contract.items.some((item) => !repeatSet.has(item.id) && !isNonRepeatDone(latestByItem, item.id));
  const currentArea = contract.repeat
    ? contract.repeat.areas.find((area) => contract.repeat.items.some((itemId) => !isRepeatUnitDone(rows, itemId, area, status.round)))
    : null;
  const ready = [];

  for (const item of contract.items) {
    let area = null;
    if (repeatSet.has(item.id)) {
      if (offerNonRepeatOnly) continue;
      area = currentArea;
      if (area === null || isRepeatUnitDone(rows, item.id, area, status.round)) continue;
    } else if (isNonRepeatDone(latestByItem, item.id)) {
      continue;
    }

    const dependencyRound = offerNonRepeatOnly ? completed : status.round;
    const dependencyArea = area === null && !offerNonRepeatOnly ? currentArea : area;
    const dependenciesDone = item.after.every((dependencyId) => (
      offerNonRepeatOnly && repeatSet.has(dependencyId)
        ? contract.repeat.areas.every((candidateArea) => isRepeatUnitDone(rows, dependencyId, candidateArea, completed))
        : dependencyIsDone(contract, rows, dependencyId, dependencyRound, dependencyArea)
    ));
    if (!dependenciesDone) continue;
    ready.push({
      id: item.id,
      area,
      mutates: item.mutates,
      executor: item.executor,
      evidence_bar: item.evidenceBar,
      verify: item.verify,
    });
  }

  return ready;
}

function getReadyItems(contract, rows, status) {
  const ready = collectReadyItems(contract, rows, status);
  const firstWriter = ready.find((item) => item.mutates);
  return firstWriter ? [firstWriter] : ready;
}

const DEFAULT_VERIFY_TIMEOUT_MS = 120000;
const MAX_VERIFY_TIMEOUT_MS = 1800000;
const OUTPUT_TAIL_LIMIT = 2000;
// Longer than the ten seconds the machine-wide run lock gives its own command to stop, so a
// verify that runs through the lock can finish that cleanup before the forced stop.
const VERIFY_STOP_GRACE_MS = 15000;
const VERIFY_STOP_POLL_MS = 50;

// The environment can lower the timeout so the suite proves the timeout path
// quickly, or raise it for a verify that runs a whole test suite. The fixed
// ceiling still keeps a hung verify from holding a loop open indefinitely.
function verifyTimeoutMs() {
  const override = Number(process.env.LOOP_VERIFY_TIMEOUT_MS);
  if (!Number.isSafeInteger(override) || override <= 0) return DEFAULT_VERIFY_TIMEOUT_MS;
  return Math.min(override, MAX_VERIFY_TIMEOUT_MS);
}

function outputTail(text) {
  const trimmed = String(text || '').replace(/\s+$/, '');
  return trimmed.length > OUTPUT_TAIL_LIMIT ? trimmed.slice(trimmed.length - OUTPUT_TAIL_LIMIT) : trimmed;
}

// Addresses, digests and commit hashes change between runs, and so do line and
// count numbers, so a repeat failure must hash the same after they are
// normalised. A timeout killed the command before it could print its reason, so
// its signature carries a different marker and never matches a plain failure.
function failureSignature(tail, timedOut) {
  if (typeof tail !== 'string') return null;
  const normalized = tail
    .toLowerCase()
    .replace(/\b0x[0-9a-f]+\b/g, '<hex>')
    .replace(/\b[0-9a-f]{8,}\b/g, '<hex>')
    .replace(/\b\d+\b/g, '<n>')
    .replace(/\s+/g, ' ')
    .trim();
  if (normalized.length === 0) return null;
  return crypto.createHash('sha256').update((timedOut ? 'timeout:' : 'failure:') + normalized).digest('hex').slice(0, 16);
}

// Signals every process in a group. False once the group has no member left to signal.
function signalGroup(groupId, signal) {
  try {
    process.kill(-groupId, signal);
    return true;
  } catch {
    return false;
  }
}

// The spawn timeout signals only the shell, so a suite it started would keep running and
// load the machine for hours after the row said timed out.
function stopVerifyGroup(groupId) {
  if (!Number.isInteger(groupId) || groupId <= 1 || !signalGroup(groupId, 'SIGTERM')) return;
  const deadline = Date.now() + VERIFY_STOP_GRACE_MS;
  const pause = new Int32Array(new SharedArrayBuffer(4));
  while (Date.now() < deadline) {
    if (!signalGroup(groupId, 0)) return;
    Atomics.wait(pause, 0, 0, VERIFY_STOP_POLL_MS);
  }
  signalGroup(groupId, 'SIGKILL');
}

// A verify has its own process group, so stopping the loop by a signal or Ctrl-C does not
// reach it, and this process cannot react while it waits for the command. A watcher in that
// group stops the group once the loop is gone. It is started twice removed, so the command
// never sees it as its own child, and it ends by itself when the command's shell has ended.
const WATCHED_VERIFY_SCRIPT = `
( (
  PATH=/usr/bin:/bin:$PATH
  while sleep 1; do
    parent=$(ps -o ppid= -p $$ | tr -d ' ')
    [ "$parent" = "$PPID" ] && continue
    kill -0 $$ 2>/dev/null || exit 0
    [ -n "$parent" ] || continue
    trap '' TERM
    kill -TERM -$$
    sleep ${VERIFY_STOP_GRACE_MS / 1000}
    kill -KILL -$$
  done
) </dev/null >/dev/null 2>&1 & )
exec /bin/sh -c "$1"
`;

// The verify runs in the project root rather than the packet, because loop
// commands address the work the project owns. A killed or timed out command has
// no exit code, so the row stores null and marks the timeout. The start time is
// read before the spawn so the row records how long the verify held the loop.
// A pinned store is rehashed immediately before the command starts, so the bytes
// it reads are the bytes the contract approved.
function runVerify(command, options) {
  if (typeof options.beforeRun === 'function') options.beforeRun();
  const startedAtMs = Date.now();
  const isWindows = process.platform === 'win32';
  const file = isWindows ? command : '/bin/sh';
  const args = isWindows ? [] : ['-c', WATCHED_VERIFY_SCRIPT, 'sh', command];
  const result = childProcess.spawnSync(file, args, {
    cwd: options.cwd,
    env: options.env,
    shell: isWindows,
    // Its own process group, so a timeout can stop everything the command started.
    detached: true,
    encoding: 'utf8',
    timeout: verifyTimeoutMs(),
    killSignal: 'SIGTERM',
    maxBuffer: 8 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const timedOut = Boolean(result.error && (result.error.code === 'ETIMEDOUT' || result.signal));
  if (timedOut) stopVerifyGroup(result.pid);
  return {
    exit: timedOut || !Number.isInteger(result.status) ? null : result.status,
    timed_out: timedOut,
    output_tail: outputTail([result.stdout, result.stderr].filter(Boolean).join('')),
    duration_ms: Math.max(0, Date.now() - startedAtMs),
  };
}

// A live verify reads the project root and must not inherit a pinned store from
// the operator's shell, because a verify pointed at one would grade bytes that
// this packet never approved. An isolated item reads its copy instead, so the
// edits the executor made there are the bytes under test. In pinned mode the
// store path is handed to the command and the copy is rehashed before every run.
function verifyOptions(contract, binding, item, digests, workspacePath) {
  const env = { ...process.env };
  delete env.LOOP_PINNED_DIR;
  const cwd = typeof workspacePath === 'string' ? workspacePath : binding.project_root;
  const options = { cwd, env };
  if (contract.verifyFrom === 'pinned') {
    const packetDir = packetDirFor(binding);
    env.LOOP_PINNED_DIR = pinnedStoreDir(packetDir);
    options.beforeRun = () => assertPinnedCopy(packetDir, contract, digests);
  }
  return options;
}

// The scorer field says which bytes decided the run, apart from the source that
// supplied the command, so a pinned row is readable without the store.
function pinnedScorer(contract) {
  return contract && contract.verifyFrom === 'pinned' ? { scorer: 'pinned' } : {};
}

// A noisy verify can pass or fail by luck on one run, so a trials item runs the
// same command n times. The last failing tail is kept because it is what a
// reader would see, and a timed out run has no exit code and counts as a failure.
function runTrials(command, runs, options = {}) {
  const exits = [];
  let passes = 0;
  let lastTail = '';
  let failedTail = null;
  let durationMs = 0;
  for (let index = 0; index < runs; index += 1) {
    const observed = runVerify(command, options);
    exits.push(observed.exit);
    lastTail = observed.output_tail;
    durationMs += observed.duration_ms;
    if (observed.exit === 0 && !observed.timed_out) {
      passes += 1;
    } else {
      failedTail = observed.output_tail;
    }
  }
  return {
    runs: exits.length,
    passes,
    exits,
    output_tail: failedTail === null ? lastTail : failedTail,
    duration_ms: durationMs,
  };
}

// A trials row keeps one exit code so every existing reader still parses it, and
// the counts are what the next record compares against its baseline.
function trialVerify(observed) {
  const lastExit = observed.exits.length === 0 ? null : observed.exits[observed.exits.length - 1];
  return {
    exit: lastExit,
    timed_out: lastExit === null,
    output_tail: observed.output_tail,
    duration_ms: observed.duration_ms,
    trials: {
      runs: observed.runs,
      passes: observed.passes,
      exits: observed.exits,
    },
  };
}

// A trials count is read only as an own key, so an item id that happens to match
// an Object property name never reads as a declared trials item.
function trialRunsFor(contract, itemId) {
  if (!contract.trials || !Object.prototype.hasOwnProperty.call(contract.trials, itemId)) {
    return undefined;
  }
  return contract.trials[itemId];
}

function baselineFor(rows, itemId, area) {
  let baseline = null;
  for (const row of rows) {
    if (row.kind === 'baseline' && row.item === itemId && unitArea(row) === area) {
      baseline = row;
    }
  }
  return baseline;
}

// A baseline stands as the comparison point only when it measured the same thing
// the item is graded by. A trials item needs trial counts on both sides, so a
// baseline row written before its trials line, which holds one run, holds nothing
// to compare and a fresh one is captured instead.
function usableBaselineFor(contract, rows, itemId, area) {
  const baseline = baselineFor(rows, itemId, area);
  if (baseline === null) return null;
  if (trialRunsFor(contract, itemId) === undefined) return baseline;
  return baseline.verify && baseline.verify.trials ? baseline : null;
}

function captureBaselineIfNeeded(contract, rows, unit, round, statePath, binding, digests) {
  if (!unit.mutates || Object.prototype.hasOwnProperty.call(contract.baselineSkips || {}, unit.id)) return null;
  const existingBaseline = usableBaselineFor(contract, rows, unit.id, unit.area);
  if (existingBaseline !== null) return existingBaseline;

  const item = contract.items.find((candidate) => candidate.id === unit.id);
  const command = effectiveVerifyCommand(item, rows, unit.area);
  const trialRuns = trialRunsFor(contract, unit.id);
  let verify;
  if (trialRuns === undefined) {
    const observed = runVerify(command, verifyOptions(contract, binding, item, digests));
    verify = {
      cmd: command,
      exit: observed.exit,
      timed_out: observed.timed_out,
      output_tail: observed.output_tail,
      duration_ms: observed.duration_ms,
      ...pinnedScorer(contract),
    };
  } else {
    const observed = runTrials(command, trialRuns, verifyOptions(contract, binding, item, digests));
    verify = {
      cmd: command,
      ...trialVerify(observed),
      ...pinnedScorer(contract),
    };
  }
  const row = {
    ts: new Date().toISOString(),
    packet_path: binding.packet_path,
    worktree: binding.worktree,
    round,
    item: unit.id,
    area: unit.area,
    kind: 'baseline',
    status: 'baseline',
    verify,
    contract: digests,
  };

  assertRegularStateFile(statePath);
  ensureTrailingNewline(statePath);
  fs.appendFileSync(statePath, JSON.stringify(row) + '\n', 'utf8');
  rows.push(row);
  return row;
}

// The final verify covers the whole loop, so the runner runs it and stores its
// own observation rather than a caller's verdict. A failed final row stays under
// the unit failure cap and can be taken back by a rollback, so the loop is never
// closed by a command that only passed once.
function appendFinalVerifyRow(contract, rows, statePath, binding, digests) {
  const command = contract.finalVerify;
  const observed = runVerify(command, verifyOptions(contract, binding, null, digests));
  const row = {
    ts: new Date().toISOString(),
    packet_path: binding.packet_path,
    worktree: binding.worktree,
    kind: 'final',
    status: observed.exit === 0 && !observed.timed_out ? 'passed' : 'failed',
    verify: {
      cmd: command,
      exit: observed.exit,
      timed_out: observed.timed_out,
      output_tail: observed.output_tail,
      duration_ms: observed.duration_ms,
      ...pinnedScorer(contract),
    },
    contract: digests,
  };

  assertRegularStateFile(statePath);
  ensureTrailingNewline(statePath);
  const existing = fs.existsSync(statePath) ? fs.readFileSync(statePath, 'utf8') : '';
  const lineNumber = existing.split(/\r?\n/).length;
  fs.appendFileSync(statePath, JSON.stringify(row) + '\n', 'utf8');
  // The caller recomputes status from these rows, and the final gate finds a
  // final row only through its line, so the appended line must be known now.
  rowLineNumbers.set(row, lineNumber);
  rows.push(row);
  return row;
}

// A loop run has no process an index could probe, so the only proof that it ended
// is the row that ends it. The record and the final verify are the two commands
// that append such a row, and each writes the row here; a rollback that reopens
// the loop lets the next stop write a later one.
function appendFinishedRunRow(packetDir, specFolder, status) {
  if (!['done', 'capped', 'no_progress'].includes(status.stop)) return;
  try {
    appendRunIndexRow({
      run_id: loopRunId(packetDir),
      loop_type: 'loop',
      runner: 'loop',
      spec_folder: specFolder,
      status: 'finished',
      stop_reason: status.reason,
      pid: null,
      lock_path: null,
    });
  } catch (error) {
    // The state row that ends the loop is already on disk, and a refused retry
    // would leave the index without it, so a bookkeeping failure is reported and
    // the command keeps the outcome it recorded.
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`loop: run index row not written: ${message}\n`);
  }
}

function unitArea(row) {
  return row.area === undefined ? null : row.area;
}

function latestUnitRowFor(rows, itemId, area) {
  let latest = null;
  for (const row of rows) {
    if (row.kind !== undefined && row.kind !== null) continue;
    if (row.item !== itemId || unitArea(row) !== area) continue;
    latest = latestCandidate(row);
  }
  return latest;
}

// A start stands in for the earlier start of the same unit only while that start
// has no work row after it; once an attempt is recorded the start is spent.
function latestOpenStart(rows, itemId, area) {
  let latestStart = null;
  for (const row of rows) {
    if (row.kind === 'started' && row.item === itemId && unitArea(row) === area) {
      latestStart = row;
    }
  }
  if (latestStart === null) return null;
  const startLine = rowLineNumbers.get(latestStart);
  if (startLine === undefined) return null;
  for (const row of rows) {
    const line = rowLineNumbers.get(row);
    if (line === undefined || line <= startLine) continue;
    if (isWorkRow(row) && row.item === itemId && unitArea(row) === area) return null;
  }
  return { row: latestStart, line: startLine };
}

function latestOpenStartLine(rows, itemId, area) {
  const open = latestOpenStart(rows, itemId, area);
  return open === null ? null : open.line;
}

// The record that follows a start reads the copy from that start, so a start
// already closed by a work row, or one whose directory is gone, leaves the
// item with nothing it may verify against.
function openWorkspaceFor(rows, itemId, area) {
  const open = latestOpenStart(rows, itemId, area);
  if (open === null) return null;
  const workspace = open.row.workspace;
  if (!workspace || !isWorkspaceDir(workspace.path)) return null;
  if (!fs.existsSync(path.resolve(workspace.path))) return null;
  return workspace;
}

function unitLabel(itemId, area) {
  return area === null ? itemId : itemId + ' in ' + area;
}

// A failed or repaired latest row keeps its unit recoverable, which is the only
// way out of blocked. Nothing else may be recorded while the loop is stopped.
function isRecoverable(row) {
  return Boolean(row && (row.status === 'failed' || row.status === 'repaired'));
}

function effectiveVerifyCommand(item, rows, area) {
  let command = item.verify.trim();
  for (const row of rows) {
    if (row.item !== item.id || row.status !== 'repaired' || !row.repair) continue;
    if (unitArea(row) !== area) continue;
    if (typeof row.repair.new_cmd === 'string' && row.repair.new_cmd.trim() !== '') {
      command = row.repair.new_cmd.trim();
    }
  }
  return command;
}

// A record or start is accepted only for work the runner offers now, or for the
// unit whose latest row is failed or repaired. A ready item that has not been
// recorded is the state model's form of a dispatched writer, so a mutating item
// is refused while an earlier ready writer is still open.
function assertRecordAllowed(contract, rows, status, item, area, verb = 'record') {
  if (['done', 'capped', 'no_progress'].includes(status.stop)) {
    throw new RefusalError(verb + ' is refused while the loop stop is ' + status.stop + ' (' + status.reason + ')');
  }

  const ready = collectReadyItems(contract, rows, status);
  const offered = ready.some((unit) => unit.id === item.id && unit.area === area);
  if (offered) {
    const firstWriter = ready.find((unit) => unit.mutates);
    if (item.mutates && firstWriter && (firstWriter.id !== item.id || firstWriter.area !== area)) {
      throw new RefusalError(
        verb + ' is refused for mutating item ' + unitLabel(item.id, area)
        + ' while ' + unitLabel(firstWriter.id, firstWriter.area) + ' is the open writer',
      );
    }
    return;
  }
  if (isRecoverable(latestUnitRowFor(rows, item.id, area))) return;

  const offeredNow = ready.length > 0
    ? 'ready now: ' + ready.map((unit) => unitLabel(unit.id, unit.area)).join(', ')
    : 'nothing is ready now';
  throw new RefusalError(verb + ' requires a ready item; ' + unitLabel(item.id, area) + ' is not ready, ' + offeredNow);
}

function validateUnitOptions(contract, options) {
  const item = contract.items.find((candidate) => candidate.id === options.item);
  if (!item) {
    throw new RefusalError('unknown loop item: ' + options.item);
  }

  const isRepeat = Boolean(contract.repeat && contract.repeat.items.includes(item.id));
  if (isRepeat) {
    if (options.area === undefined) {
      throw new RefusalError('repeat item requires --area');
    }
    if (!contract.repeat.areas.includes(options.area)) {
      throw new RefusalError('area is not listed for repeat item ' + item.id);
    }
  } else if (options.area !== undefined) {
    throw new RefusalError('non-repeat item does not accept --area');
  }

  return { item, isRepeat };
}

function validateRecordOptions(contract, rows, options) {
  const { item, isRepeat } = validateUnitOptions(contract, options);

  // A caller-supplied exit code cannot establish that the item is verified.
  if (options.status === 'verified') {
    throw new RefusalError('verified is recorded only by --run, which executes the item verify itself; rerun with record --packet <dir> --item ' + item.id + ' --run');
  }
  if (options.status === 'repaired' && (!options.oldCmd || !options.reason || options.newCmd === undefined)) {
    throw new RefusalError('repaired status requires --old-cmd, --reason and --new-cmd');
  }
  if (options.status === 'repaired') {
    const newCommand = options.newCmd.trim();
    if (newCommand.length === 0) {
      throw new RefusalError('repaired verify command must not be empty');
    }
    if (verifyAlwaysSucceeds(newCommand)) {
      throw new RefusalError('repaired verify command "' + newCommand + '" is always true and could not fail');
    }
    if (newCommand !== item.verify.trim()) {
      throw new RefusalError(verifySwapReason(item.id));
    }
  }
  if (options.run && options.verifyCmd !== undefined && options.verifyCmd.trim() !== effectiveVerifyCommand(item, rows, options.area === undefined ? null : options.area)) {
    throw new RefusalError('record --run verifies the item\'s declared verify or its repaired verify; drop --verify-cmd');
  }
  return { item, isRepeat };
}

// The agent that drafted a verify cannot score it, and an unknown kind has no
// dispatch path, so a review refuses both rather than record a verdict nobody gave.
function assertReviewExecutor(executor) {
  const accepted = 'Use one of: ' + REVIEW_EXECUTOR_KINDS.join(', ');
  if (executor === 'native') {
    throw new RefusalError('review needs a second executor; native drafted the loop. ' + accepted);
  }
  if (!REVIEW_EXECUTOR_KINDS.includes(executor)) {
    throw new RefusalError('unknown review executor "' + executor + '". ' + accepted);
  }
}

// The verdict comes from the reviewer's own answer file, so the row records the
// file's digest and its last characters and never a caller-supplied pass.
function buildVerifyReviewRow(options, contract, digests, binding) {
  const row = {
    ts: new Date().toISOString(),
    packet_path: binding.packet_path,
    worktree: binding.worktree,
    kind: 'verify_review',
    reviewer: {
      executor: options.executor,
      model: options.model === undefined ? null : options.model,
    },
    reviewed: digests,
    items: [],
    flaws: [],
    verdict: 'unavailable',
    output_sha256: null,
    output_tail: null,
  };
  if (options.unavailable) {
    row.reason = options.reason;
    return row;
  }

  const answerPath = path.resolve(options.output);
  const answer = fs.readFileSync(answerPath, 'utf8');
  const review = parseVerifyReview(answer, contract.items.filter((item) => item.mutates).map((item) => item.id));
  row.items = review.items;
  row.flaws = review.flaws;
  row.verdict = review.verdict;
  row.output_sha256 = sha256File(answerPath);
  row.output_tail = outputTail(answer);
  return row;
}

function runRunner(command, argv) {
  let options;
  try {
    options = parseRunnerArgs(command, argv);
    if (command === 'review') {
      assertReviewExecutor(options.executor);
    }
    const contract = checkPacket(options.packet);
    if (!contract.ok) {
      printResult(contract);
      return 1;
    }

    // The prompt describes an edited contract before it is pinned, so it runs
    // checkPacket alone and skips the approved digests. It still reads the state
    // log for the review limit: two failed reviews after the latest rebind refuse
    // a third prompt, because no third review is run.
    if (command === 'review-prompt') {
      const binding = resolveBinding(options.packet);
      const { rows } = readState(options.packet, binding);
      assertReviewLimit(rows);
      process.stdout.write(buildReviewPrompt(options.packet, contract) + '\n');
      return 0;
    }

    const binding = resolveBinding(options.packet);
    const digests = contractDigests(options.packet, contract, binding.project_root);
    const { rows, statePath } = readState(options.packet, binding, { anyBinding: command === 'rebind' });

    // A review scores an edited contract before the pin, so it skips the approved
    // digests and the verify swap exactly as a rebind does. Only the binding
    // still has to match, because the review row joins this state log.
    if (command !== 'rebind' && command !== 'review') {
      let approved = null;
      for (const row of rows) {
        if (row.contract && typeof row.contract === 'object') {
          approved = row.contract;
        }
      }
      if (approved) {
        const changeReason = contractChangeReason(approved, digests);
        if (changeReason) throw new RefusalError(changeReason);
      }
      const swappedItem = findVerifySwap(contract, rows);
      if (swappedItem !== null) {
        throw new RefusalError(verifySwapReason(swappedItem));
      }
    }

    // The store is filled only once the approved contract matches the live
    // files, and a copy that is already stored is left alone, so a tampered store
    // is refused rather than rewritten from bytes no one approved. A rebind is
    // the one command that may replace it, because its row approves the live
    // bytes it just read.
    if (command === 'next' || command === 'record' || command === 'start') {
      ensurePinnedCopy(options.packet, contract, digests);
    }

    if (command === 'status') {
      const { completedRounds: completed, final_gate: finalGate, ...status } = getStatus(contract, rows, binding.project_root, statePath);
      // A packet with a detached run recorded carries its state beside the
      // loop status, so one read tells the operator both. A packet without
      // one is unchanged.
      if (fs.existsSync(driverJsonPath(options.packet))) {
        status.detached = computeDetachedStatus(options.packet);
      }
      printResult(status);
      return 0;
    }
    if (command === 'next') {
      let status = getStatus(contract, rows, binding.project_root, statePath);
      const ready = getReadyItems(contract, rows, status);
      let wroteFinal = false;
      if (ready.length > 0 && ready[0].mutates) {
        captureBaselineIfNeeded(contract, rows, ready[0], status.round, statePath, binding, digests);
      } else if (ready.length === 0 && status.final_gate !== null
        && (status.final_gate.stop === 'continue' || status.final_gate.stop === 'blocked')) {
        // The final verify is the only open gate, so this run decides it. Its row
        // carries no work status, and the recomputed status is what the caller
        // reads: done only when the command passed.
        appendFinalVerifyRow(contract, rows, statePath, binding, digests);
        wroteFinal = true;
        status = getStatus(contract, rows, binding.project_root, statePath);
        appendFinishedRunRow(options.packet, binding.packet_path, status);
      }
      printResult({ round: status.round, ready, stop: status.stop, in_flight: status.in_flight });
      if (wroteFinal) refreshBoard(options.packet);
      return 0;
    }
    if (command === 'rebind') {
      const loopShape = loopShapeSha256(contract);
      if (options.requireReview) {
        const hasMutatingItem = contract.items.some((item) => item.mutates);
        if (hasMutatingItem && latestPassingReview(rows, digests) === null) {
          throw new RefusalError('no passing verify review covers the current contract; run review --packet <dir> on the current loop.md');
        }

        let approved = null;
        for (const row of rows) {
          // Baseline, work and final rows carry the contract digests too, but
          // only a pin is a rebind row and only a pin stores the shape digest
          // this check compares, so those rows must not stand in for it.
          if (row.kind === 'rebind' && row.contract && typeof row.contract === 'object') {
            approved = row;
          }
        }
        if (approved) {
          const scopeChange = approvedScopeChangeReason(approved.contract, digests);
          if (scopeChange) throw new RefusalError(scopeChange);
          if (approved.loop_shape_sha256 !== loopShape) {
            throw new RefusalError('verify review authorizes only a verify cell change; run rebind after operator approval');
          }
        }
      }
      const row = {
        ts: new Date().toISOString(),
        packet_path: binding.packet_path,
        worktree: binding.worktree,
        kind: 'rebind',
        contract: digests,
        loop_shape_sha256: loopShape,
      };
      // An opt-out lives only in the caller's memory unless the pin records it,
      // so the row that approves without a review carries that fact.
      if (options.noReview) {
        row.review_opt_out = true;
      }
      assertRegularStateFile(statePath);
      ensureTrailingNewline(statePath);
      fs.appendFileSync(statePath, JSON.stringify(row) + '\n', 'utf8');
      // The row now approves the current protected bytes, so the store is
      // refreshed from them for the runs that follow, after every refusal
      // passed. Only this branch replaces an existing copy, because every other
      // caller must still see a tampered store as a refusal.
      ensurePinnedCopy(options.packet, contract, digests, { refresh: true });
      printResult(row);
      return 0;
    }
    if (command === 'review') {
      const row = buildVerifyReviewRow(options, contract, digests, binding);
      assertRegularStateFile(statePath);
      ensureTrailingNewline(statePath);
      fs.appendFileSync(statePath, JSON.stringify(row) + '\n', 'utf8');
      printResult(row);
      return 0;
    }

    // A start names work the runner is about to dispatch, so it accepts exactly
    // what a record would and never writes a work row of its own.
    if (command === 'start') {
      const { item } = validateUnitOptions(contract, options);
      const status = getStatus(contract, rows, binding.project_root, statePath);
      const area = options.area === undefined ? null : options.area;
      assertRecordAllowed(contract, rows, status, item, area, 'start');
      const row = {
        started_at: new Date().toISOString(),
        packet_path: binding.packet_path,
        worktree: binding.worktree,
        kind: 'started',
        item: item.id,
        area,
        owner: options.owner,
        lease_ms: options.leaseMs,
        takes_over: latestOpenStartLine(rows, item.id, area),
        contract: digests,
      };
      assertRegularStateFile(statePath);
      // An isolated item gets its copy only after every refusal passed, so a
      // refused start writes no row and leaves no directory behind. The copy
      // replaces an earlier one for the unit, whose base commit is already old.
      if (Array.isArray(contract.isolate) && contract.isolate.includes(item.id)) {
        // The baseline is captured before the copy, so the fingerprint taken with
        // the copy covers the runner's own baseline run. A baseline run afterwards
        // would move the live tree and make every later apply refuse a good pass.
        captureBaselineIfNeeded(
          contract,
          rows,
          { id: item.id, area, mutates: item.mutates },
          status.round,
          statePath,
          binding,
          digests,
        );
        removeUnitWorkspace(rows, item.id, area);
        row.workspace = createWorkspace(binding.project_root, binding.packet_path, {
          ...item,
          scope: contract.scopes && contract.scopes[item.id] ? contract.scopes[item.id] : [],
        });
      }
      ensureTrailingNewline(statePath);
      fs.appendFileSync(statePath, JSON.stringify(row) + '\n', 'utf8');
      printResult(row);
      refreshBoard(options.packet);
      return 0;
    }

    // A rollback rewrites the log's reading and never the worktree, so it is
    // allowed at any stop, including done. Only a verified run row or a passed
    // final row may be taken back, because a failed or baseline row is what the
    // failure cap and the vacuity guard count.
    if (command === 'rollback') {
      const contents = fs.existsSync(statePath) ? fs.readFileSync(statePath, 'utf8') : '';
      const lineTexts = contents === '' ? [] : contents.split(/\r?\n/);
      // A final newline leaves one empty entry after the last line, and an empty
      // or missing log holds no line at all, so both stand past the end.
      if (contents.endsWith('\n')) {
        lineTexts.pop();
      }
      const lineText = lineTexts[options.line - 1];
      const target = rows.find((row) => rowLineNumbers.get(row) === options.line);
      const refuse = (why) => new RefusalError('rollback refuses line ' + options.line + ': ' + why);
      // readState skips blank physical lines, so the target lookup alone reports
      // one as past the end. The physical line text is what decides.
      if (lineText !== undefined && lineText.trim().length === 0) {
        throw refuse('the line is blank');
      }
      if (target === undefined) {
        throw refuse('it is past the end of loop-state.jsonl');
      }
      if (supersededLines.has(options.line)) {
        throw refuse('a rollback row already supersedes it');
      }
      if (target.kind === 'final') {
        if (target.status !== 'passed') {
          throw refuse('a ' + (target.status || 'unpassed') + ' final row cannot be rolled back');
        }
      } else if (target.kind !== undefined && target.kind !== null) {
        throw refuse('a ' + target.kind + ' row cannot be rolled back');
      } else if (target.status !== 'verified') {
        throw refuse('only a verified run row or a passed final row can be rolled back; this row is ' + (target.status || 'not verified'));
      }
      const row = {
        ts: new Date().toISOString(),
        packet_path: binding.packet_path,
        worktree: binding.worktree,
        kind: 'rollback',
        supersedes_line: options.line,
        supersedes_sha256: crypto.createHash('sha256').update(lineText).digest('hex'),
        // A final row names no unit, so its rollback states the absence rather
        // than dropping the key every rollback reader expects to find.
        item: target.item === undefined ? null : target.item,
        area: unitArea(target),
        reason: options.reason,
        contract: digests,
      };
      assertRegularStateFile(statePath);
      ensureTrailingNewline(statePath);
      fs.appendFileSync(statePath, JSON.stringify(row) + '\n', 'utf8');
      printResult(row);
      refreshBoard(options.packet);
      return 0;
    }

    const { item, isRepeat } = validateRecordOptions(contract, rows, options);
    const status = getStatus(contract, rows, binding.project_root, statePath);
    const area = options.area === undefined ? null : options.area;
    assertRecordAllowed(contract, rows, status, item, area);

    // An isolated item's edits live in the copy its start made, so a record
    // that has no open start has nothing to verify and must not run the live
    // tree in its place.
    const isolated = Array.isArray(contract.isolate) && contract.isolate.includes(item.id);
    const workspace = isolated && options.run ? openWorkspaceFor(rows, item.id, area) : null;
    if (isolated && options.run && workspace === null) {
      throw new RefusalError('isolated item ' + item.id + ' has no open workspace; run start first');
    }
    const workspacePath = workspace === null ? undefined : workspace.path;
    const scopePaths = contract.scopes && contract.scopes[item.id] ? contract.scopes[item.id] : [];

    let recordedStatus = options.status;
    const verifySource = {
      from: options.status === 'repaired' ? 'repair' : 'loop.md',
      approved_line: latestRebindLine(rows),
    };
    let verify = {
      cmd: options.verifyCmd === undefined ? null : options.verifyCmd,
      exit: options.exit === undefined ? null : options.exit,
      source: verifySource,
    };
    const trialRuns = trialRunsFor(contract, item.id);
    let tree = null;
    if (options.run) {
      if (item.mutates) {
        // An isolated item's baseline has to exist already, because running one
        // now would move the live tree its copy's fingerprint was taken from.
        // start captures it before the copy for that reason.
        const baselineSkipped = Object.prototype.hasOwnProperty.call(contract.baselineSkips || {}, item.id);
        if (isolated && !baselineSkipped && usableBaselineFor(contract, rows, item.id, area) === null) {
          throw new RefusalError('isolated item ' + item.id + ' has no baseline for its workspace; run next to capture it, then start again');
        }
        captureBaselineIfNeeded(contract, rows, { id: item.id, area, mutates: item.mutates }, status.round, statePath, binding, digests);
      }
      const command = effectiveVerifyCommand(item, rows, area);
      if (trialRuns === undefined) {
        const observed = runVerify(command, verifyOptions(contract, binding, item, digests, workspacePath));
        recordedStatus = observed.exit === 0 && !observed.timed_out ? 'verified' : 'failed';
        verify = {
          cmd: command,
          exit: observed.exit,
          timed_out: observed.timed_out,
          output_tail: observed.output_tail,
          duration_ms: observed.duration_ms,
          source: verifySource,
          ...pinnedScorer(contract),
        };
      } else {
        // One lucky pass cannot stand in for a real change, so a trials item is
        // graded by its pass rate against the baseline counts instead.
        const observed = runTrials(command, trialRuns, verifyOptions(contract, binding, item, digests, workspacePath));
        const baseline = usableBaselineFor(contract, rows, item.id, area);
        // A baseline without counts can never be cleared, so it refuses the
        // record by name instead of writing a failure the runs did not earn.
        if (baseline === null) {
          throw new RefusalError('trials item ' + item.id + ' has no baseline with trial counts; run next to capture one');
        }
        const passed = compareTrials(
          { passes: observed.passes, runs: observed.runs },
          { passes: baseline.verify.trials.passes, runs: baseline.verify.trials.runs },
        ).passed;
        recordedStatus = passed ? 'verified' : 'failed';
        verify = {
          cmd: command,
          ...trialVerify(observed),
          source: verifySource,
          ...pinnedScorer(contract),
        };
      }
      // Only a failed run can repeat, so only that row stores the signature a
      // later status compares. A verified row has nothing to compare.
      if (recordedStatus === 'failed') {
        verify.failure_signature = failureSignature(verify.output_tail, verify.timed_out);
      }
    }

    // A trials item is graded by its pass rate, so only a single-run item is
    // refused when its one baseline run already passed.
    if (recordedStatus === 'verified' && item.mutates && trialRuns === undefined
      && !Object.prototype.hasOwnProperty.call(contract.baselineSkips || {}, item.id)) {
      const baseline = baselineFor(rows, item.id, area);
      if (baseline && baseline.verify && baseline.verify.exit === 0 && baseline.verify.timed_out !== true) {
        throw new RefusalError('verified is refused because the baseline already passed for ' + unitLabel(item.id, area));
      }
    }

    if (recordedStatus === 'verified' && contract.shape === 'rotation' && isRepeat && (
      options.p0 === undefined || options.p1 === undefined || options.fixed === undefined
    )) {
      throw new RefusalError('verified rotation record requires --p0, --p1 and --fixed');
    }

    // The diff lands only after every other refusal passed, so a recorded
    // failure or a refused verify never moves the live tree. A failed verify
    // keeps its copy until the row naming it is written.
    let workspaceRow = null;
    if (options.run && workspace !== null) {
      if (recordedStatus === 'verified') {
        const applied = applyWorkspace(workspace, binding.project_root, {
          ...item,
          scope: scopePaths,
          packet_path: binding.packet_path,
        });
        workspaceRow = {
          ...workspace,
          diff_sha256: applied.diff_sha256,
          files: applied.files,
          applied: true,
        };
      } else {
        workspaceRow = {
          ...workspace,
          diff_sha256: null,
          files: [],
          applied: false,
        };
      }
    }
    if (options.run) {
      // The fingerprint is taken from the live root after the verify and after
      // an isolated apply, never from the copy the item ran in, so it names the
      // content the observed result actually covered rather than the tree it
      // started on. A failed verify leaves that root untouched and is read here
      // the same way, because a refused apply writes no row at all.
      tree = treeFingerprint(binding.project_root, scopePaths, statePath);
    }

    const repairProvided = options.oldCmd !== undefined && options.reason !== undefined && options.newCmd !== undefined;
    const findingsProvided = options.p0 !== undefined || options.p1 !== undefined || options.fixed !== undefined;
    const row = {
      ts: new Date().toISOString(),
      packet_path: binding.packet_path,
      worktree: binding.worktree,
      round: status.round,
      item: item.id,
      area,
      status: recordedStatus,
      verify,
      producer: {
        executor: item.executor,
        model: null,
      },
      findings: findingsProvided ? {
        p0: options.p0 === undefined ? 0 : options.p0,
        p1: options.p1 === undefined ? 0 : options.p1,
        fixed: options.fixed === undefined ? 0 : options.fixed,
      } : null,
      repair: repairProvided ? {
        old_cmd: options.oldCmd,
        reason: options.reason,
        new_cmd: options.newCmd,
      } : null,
      note: options.note,
      contract: digests,
    };
    if (options.run) {
      row.tree = tree;
    }
    if (workspaceRow !== null) {
      row.workspace = workspaceRow;
    }

    assertRegularStateFile(statePath);
    ensureTrailingNewline(statePath);
    const lineCount = fs.existsSync(statePath) ? fs.readFileSync(statePath, 'utf8').split(/\r?\n/).length : 1;
    fs.appendFileSync(statePath, JSON.stringify(row) + '\n', 'utf8');
    // A failed verify's copy is spent once the row that names it is written;
    // a refused apply throws above and keeps its copy for inspection.
    if (workspaceRow !== null && workspaceRow.applied === false) {
      fs.rmSync(path.resolve(workspaceRow.path), { recursive: true, force: true });
    }
    // This row may be the one that ends the run, and the stop is read the way the
    // next `status` reads it: with the new row's line known, so a passed final row
    // above it stops holding the loop closed.
    rowLineNumbers.set(row, lineCount);
    rows.push(row);
    appendFinishedRunRow(options.packet, binding.packet_path, getStatus(contract, rows, binding.project_root, statePath));
    printResult(row);
    refreshBoard(options.packet);
    return 0;
  } catch (error) {
    if (error instanceof UsageError) {
      printResult({ ok: false, errors: [error.message] });
      return 2;
    }
    if (error instanceof RefusalError) {
      printResult({ ok: false, errors: [error.message, ...(error.details || [])] });
      return 1;
    }
    printResult({ ok: false, errors: ['unable to run loop ' + command + ': ' + (error && error.message ? error.message : String(error))] });
    return 1;
  }
}

function main(args) {
  const argv = Array.isArray(args) ? args : process.argv.slice(2);
  if (['next', 'record', 'status', 'start', 'rollback', 'rebind', 'review', 'review-prompt'].includes(argv[0])) {
    return runRunner(argv[0], argv.slice(1));
  }
  if (argv[0] !== 'check') {
    printResult({ ok: false, errors: ['unknown subcommand. usage: next, record, status, start, rollback, rebind, review, review-prompt or check --packet <dir>'] });
    return 2;
  }

  try {
    const options = parseRunnerArgs('check', argv.slice(1));
    const result = checkPacket(options.packet);
    if (result.ok) assertStateSupersededLineHashes(options.packet);
    printResult(result);
    return result.ok ? 0 : 1;
  } catch (error) {
    if (error instanceof UsageError) {
      printResult({ ok: false, errors: [error.message] });
      return 2;
    }
    if (error instanceof RefusalError) {
      printResult({ ok: false, errors: [error.message, ...(error.details || [])] });
      return 1;
    }
    printResult({ ok: false, errors: ['unable to check packet: ' + (error && error.message ? error.message : String(error))] });
    return 1;
  }
}

module.exports = { parseGoal, parseLoop, parseVerifyReview, checkPacket, verifyTimeoutMs, main };

if (require.main === module) {
  process.exitCode = main(process.argv.slice(2));
}
