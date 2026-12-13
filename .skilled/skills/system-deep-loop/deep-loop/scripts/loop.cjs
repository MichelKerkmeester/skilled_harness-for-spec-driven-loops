// ───────────────────────────────────────────────────────────────────
// MODULE: Loop contract checker
// ───────────────────────────────────────────────────────────────────
'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const childProcess = require('node:child_process');
const { LOOP_EXIT_PATTERN, findLoopCap } = require('./loop-patterns.cjs');

const EXPECTED_COLUMNS = ['id', 'after', 'executor', 'mutates', 'evidence bar', 'verify'];
const ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
const DEFAULT_FAILURE_CAP = 3;

// A review is answered by a second executor, so only the cli modes that can
// dispatch one are accepted. The list is kept here rather than read from the
// runtime's executor config, so a route file cannot widen the reviewer choice.
const REVIEW_EXECUTOR_KINDS = [
  'cli-codex',
  'cli-claude-code',
  'cli-opencode',
  'cli-cursor',
  'cli-devin',
  'cli-pi',
  'cli-deepseek-harness',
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

function parseLoop(loopText) {
  const errors = [];
  const tableBlocks = collectPipeBlocks(loopText);
  if (tableBlocks.length === 0) {
    addError(errors, 'loop.md must contain one six-column markdown table');
    return {
      items: [],
      repeat: null,
      hasRepeatLine: false,
      protectedFiles: parseProtectedFiles(loopText, errors),
      baselineSkips: {},
      failureCap: parseFailureCap(loopText, errors),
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
  const failureCap = parseFailureCap(loopText, errors);
  return { items, repeat, hasRepeatLine, protectedFiles, baselineSkips, failureCap, errors };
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
  if (loop.failureCap !== DEFAULT_FAILURE_CAP) result.failureCap = loop.failureCap;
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
    const flaw = reasons.has(id) ? reasons.get(id) : null;
    items.push({
      id,
      independent: answer === null ? null : answer.independent,
      covers: answer === null ? null : answer.covers,
      fails_on_wrong: answer === null ? null : answer.fails_on_wrong,
      flaw,
    });
    if (answer === null) {
      addError(flaws, 'no ITEM line for ' + id);
    } else if (answer.independent === 'no' || answer.covers === 'no' || answer.fails_on_wrong === 'no') {
      const answered = VERIFY_REVIEW_QUESTIONS
        .filter((question) => answer[question] === 'no')
        .map((question) => question + '=no')
        .join(', ');
      addError(flaws, flaw === null ? id + ' answers ' + answered : id + ': ' + flaw);
    }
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

class RefusalError extends Error {
  constructor(message) {
    super(message);
    this.name = 'RefusalError';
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
    if (options.unavailable && options.reason === undefined) {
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
// move progress, readiness or the failure count.
function isWorkRow(row) {
  return row.kind === undefined || row.kind === null;
}

function latestRowsByItem(rows) {
  const latest = new Map();
  for (const row of rows) {
    if (!isWorkRow(row)) continue;
    latest.set(row.item, row);
  }
  return latest;
}

function latestUnitRow(rows, itemId, area, round) {
  let latest = null;
  for (const row of rows) {
    if (!isWorkRow(row)) continue;
    if (row.item === itemId && row.area === area && (round === undefined || row.round === round)) {
      latest = row;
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
  const latestNonRepeatRows = latestRowsByItem(rows.filter((row) => isWorkRow(row) && row.round === round));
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

function getStatus(contract, rows) {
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
  const round = contract.shape === 'rotation' ? completed + 1 : 1;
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

  if (cappedFailure) {
    stop = 'no_progress';
    reason = unitLabel(cappedFailure.itemId, cappedFailure.area)
      + ' failed ' + cappedFailure.failures + ' times, reaching the failure cap of ' + failureCap;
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

  return {
    shape: contract.shape,
    cap: contract.cap,
    round,
    items_done: doneUnits,
    items_total: totalUnits,
    open_items: openItems,
    findings: reportedFindings,
    stop,
    reason,
    completedRounds: completed,
  };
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
const OUTPUT_TAIL_LIMIT = 2000;

// The ceiling is fixed so a verify cannot hang a loop. The environment can only
// lower it, which keeps the suite able to prove the timeout path quickly.
function verifyTimeoutMs() {
  const override = Number(process.env.LOOP_VERIFY_TIMEOUT_MS);
  return Number.isSafeInteger(override) && override > 0 && override < DEFAULT_VERIFY_TIMEOUT_MS
    ? override
    : DEFAULT_VERIFY_TIMEOUT_MS;
}

function outputTail(text) {
  const trimmed = String(text || '').replace(/\s+$/, '');
  return trimmed.length > OUTPUT_TAIL_LIMIT ? trimmed.slice(trimmed.length - OUTPUT_TAIL_LIMIT) : trimmed;
}

// The verify runs in the project root rather than the packet, because loop
// commands address the work the project owns. A killed or timed out command has
// no exit code, so the row stores null and marks the timeout.
function runVerify(command, projectRoot) {
  const result = childProcess.spawnSync(command, {
    cwd: projectRoot,
    shell: true,
    encoding: 'utf8',
    timeout: verifyTimeoutMs(),
    killSignal: 'SIGTERM',
    maxBuffer: 8 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const timedOut = Boolean(result.error && (result.error.code === 'ETIMEDOUT' || result.signal));
  return {
    exit: timedOut || !Number.isInteger(result.status) ? null : result.status,
    timed_out: timedOut,
    output_tail: outputTail([result.stdout, result.stderr].filter(Boolean).join('')),
  };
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

function captureBaselineIfNeeded(contract, rows, unit, round, statePath, binding, digests) {
  if (!unit.mutates || Object.prototype.hasOwnProperty.call(contract.baselineSkips || {}, unit.id)) return null;
  const existingBaseline = baselineFor(rows, unit.id, unit.area);
  if (existingBaseline !== null) return existingBaseline;

  const item = contract.items.find((candidate) => candidate.id === unit.id);
  const command = effectiveVerifyCommand(item, rows, unit.area);
  const observed = runVerify(command, binding.project_root);
  const row = {
    ts: new Date().toISOString(),
    packet_path: binding.packet_path,
    worktree: binding.worktree,
    round,
    item: unit.id,
    area: unit.area,
    kind: 'baseline',
    status: 'baseline',
    verify: {
      cmd: command,
      exit: observed.exit,
      timed_out: observed.timed_out,
      output_tail: observed.output_tail,
    },
    contract: digests,
  };

  assertRegularStateFile(statePath);
  ensureTrailingNewline(statePath);
  fs.appendFileSync(statePath, JSON.stringify(row) + '\n', 'utf8');
  rows.push(row);
  return row;
}

function unitArea(row) {
  return row.area === undefined ? null : row.area;
}

function latestUnitRowFor(rows, itemId, area) {
  let latest = null;
  for (const row of rows) {
    if (!isWorkRow(row)) continue;
    if (row.item !== itemId || unitArea(row) !== area) continue;
    latest = row;
  }
  return latest;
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

// A record is accepted only for work the runner offers now, or for the unit whose
// latest row is failed or repaired. A ready item that has not been recorded is
// the state model's form of a dispatched writer, so a mutating item is refused
// while an earlier ready writer is still open.
function assertRecordAllowed(contract, rows, status, item, area) {
  if (['done', 'capped', 'no_progress'].includes(status.stop)) {
    throw new RefusalError('record is refused while the loop stop is ' + status.stop + ' (' + status.reason + ')');
  }

  const ready = collectReadyItems(contract, rows, status);
  const offered = ready.some((unit) => unit.id === item.id && unit.area === area);
  if (offered) {
    const firstWriter = ready.find((unit) => unit.mutates);
    if (item.mutates && firstWriter && (firstWriter.id !== item.id || firstWriter.area !== area)) {
      throw new RefusalError(
        'record is refused for mutating item ' + unitLabel(item.id, area)
        + ' while ' + unitLabel(firstWriter.id, firstWriter.area) + ' is the open writer',
      );
    }
    return;
  }
  if (isRecoverable(latestUnitRowFor(rows, item.id, area))) return;

  const offeredNow = ready.length > 0
    ? 'ready now: ' + ready.map((unit) => unitLabel(unit.id, unit.area)).join(', ')
    : 'nothing is ready now';
  throw new RefusalError('record requires a ready item; ' + unitLabel(item.id, area) + ' is not ready, ' + offeredNow);
}

function validateRecordOptions(contract, rows, options) {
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
    // checkPacket alone and never opens the state log.
    if (command === 'review-prompt') {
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

    if (command === 'status') {
      const { completedRounds: completed, ...status } = getStatus(contract, rows);
      printResult(status);
      return 0;
    }
    if (command === 'next') {
      const status = getStatus(contract, rows);
      const ready = getReadyItems(contract, rows, status);
      if (ready.length > 0 && ready[0].mutates) {
        captureBaselineIfNeeded(contract, rows, ready[0], status.round, statePath, binding, digests);
      }
      printResult({ round: status.round, ready, stop: status.stop });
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
          if (row.contract && typeof row.contract === 'object') {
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

    const { item, isRepeat } = validateRecordOptions(contract, rows, options);
    const status = getStatus(contract, rows);
    const area = options.area === undefined ? null : options.area;
    assertRecordAllowed(contract, rows, status, item, area);

    let recordedStatus = options.status;
    let verify = {
      cmd: options.verifyCmd === undefined ? null : options.verifyCmd,
      exit: options.exit === undefined ? null : options.exit,
    };
    if (options.run) {
      if (item.mutates) {
        captureBaselineIfNeeded(contract, rows, { id: item.id, area, mutates: item.mutates }, status.round, statePath, binding, digests);
      }
      const command = effectiveVerifyCommand(item, rows, area);
      const observed = runVerify(command, binding.project_root);
      recordedStatus = observed.exit === 0 && !observed.timed_out ? 'verified' : 'failed';
      verify = {
        cmd: command,
        exit: observed.exit,
        timed_out: observed.timed_out,
        output_tail: observed.output_tail,
      };
    }

    if (recordedStatus === 'verified' && item.mutates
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

    assertRegularStateFile(statePath);
    ensureTrailingNewline(statePath);
    fs.appendFileSync(statePath, JSON.stringify(row) + '\n', 'utf8');
    printResult(row);
    return 0;
  } catch (error) {
    if (error instanceof UsageError) {
      printResult({ ok: false, errors: [error.message] });
      return 2;
    }
    if (error instanceof RefusalError) {
      printResult({ ok: false, errors: [error.message] });
      return 1;
    }
    printResult({ ok: false, errors: ['unable to run loop ' + command + ': ' + (error && error.message ? error.message : String(error))] });
    return 1;
  }
}

function main(args) {
  const argv = Array.isArray(args) ? args : process.argv.slice(2);
  if (['next', 'record', 'status', 'rebind', 'review', 'review-prompt'].includes(argv[0])) {
    return runRunner(argv[0], argv.slice(1));
  }
  if (argv[0] !== 'check') {
    printResult({ ok: false, errors: ['unknown subcommand. usage: next, record, status, rebind, review, review-prompt or check --packet <dir>'] });
    return 2;
  }

  try {
    const options = parseRunnerArgs('check', argv.slice(1));
    const result = checkPacket(options.packet);
    printResult(result);
    return result.ok ? 0 : 1;
  } catch (error) {
    if (error instanceof UsageError) {
      printResult({ ok: false, errors: [error.message] });
      return 2;
    }
    printResult({ ok: false, errors: ['unable to check packet: ' + (error && error.message ? error.message : String(error))] });
    return 1;
  }
}

module.exports = { parseGoal, parseLoop, parseVerifyReview, checkPacket, main };

if (require.main === module) {
  process.exitCode = main(process.argv.slice(2));
}
