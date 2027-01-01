// ───────────────────────────────────────────────────────────────────
// MODULE: Board Records Reader
// ───────────────────────────────────────────────────────────────────
'use strict';

// Reads the records of a packet tree into board data: groups, items and their states.
// A broken record never throws here; it reads as unknown. Only a programming fault throws.

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const fs = require('node:fs');
const path = require('node:path');
const childProcess = require('node:child_process');

// ─────────────────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

// The loop runner lives in the neighbouring skill folder, four levels up from this file.
const RUNNER = path.resolve(__dirname, '../../../../system-deep-loop/deep-loop/scripts/loop.cjs');

// The runner supplies the table reading of loop.md, so a missing runner costs loops only.
let parseLoop = null;
try {
  parseLoop = require(RUNNER).parseLoop;
} catch {
  parseLoop = null;
}

// The status words of a phase, longest first so a long phrase wins over its first word.
const WORDS = [
  ['complete', 'done'],
  ['completed', 'done'],
  ['done', 'done'],
  ['implemented', 'done'],
  ['landed', 'done'],
  ['shipped', 'done'],
  ['closed', 'done'],
  ['superseded', 'done'],
  ['withdrawn', 'done'],
  ['review', 'review'],
  ['in review', 'review'],
  ['in progress', 'running'],
  ['active', 'running'],
  ['draft', 'open'],
  ['planned', 'open'],
  ['pending', 'open'],
  ['ready', 'open'],
  ['not started', 'open'],
  ['scaffolded', 'open'],
  ['approved', 'open']
].sort((a, b) => b[0].length - a[0].length);

// A status may go on after the word with one of these, as in Complete (research)
// or Done: closed on 2027-01-02.
const CONTINUES = new Set(['(', '[', '{', ',', '-', '/', '–', '—', ':', '.', ';']);

// A word that qualifies the status rather than continuing a sentence, as in
// Closed on 2027-01-05, Landed in `91a8fce3`, Withdrawn by the operator or
// Review round 4. A sentence that merely begins with a status word, such as
// Complete the import first, names no state.
const QUALIFIES = new Set(['on', 'in', 'by', 'within', 'round', 'at', 'via', 'during', 'after', 'before', 'since', 'until', 'per']);

// A table separator cell: dashes with optional colons, at least two so the
// short form a test fixture writes counts as well as the long form.
const SEPARATOR = /^:?-{2,}:?$/;

function isSeparatorRow(cells) {
  return cells.length > 0 && cells.every((cell) => SEPARATOR.test(cell));
}

// A box is a list line that starts with brackets around one character or none; only x and X count as ticked.
// Numbered lists count too, as in 1. [ ] and 1) [ ]. Quoted and nested boxes count
// as well: a > mark in front never turns an open box into a finished one.
const BOX = /^\s*(?:>\s*)*(?:[-*+]|\d+[.)])\s*\[(\s*|[^\]\n])\](?!\()/;

const NO_BOXES = { total: 0, ticked: 0 };

// The files of the board itself are never documents of an item.
const BOARD_FILES = new Set(['board.html', 'board-live.html', 'board-notes.json', 'board.json']);

// One item folder gives at most this many files, and a whole board at most that many.
const TREE_FILE_CAP = 300;
const TREE_BOARD_CAP = 6000;

// ─────────────────────────────────────────────────────────────────────────────
// 3. TEXT HELPERS
// ─────────────────────────────────────────────────────────────────────────────

// The line that closes a fence: the same character, at least as long, with nothing after it.
function fenceEnd(lines, index) {
  const open = /^\s*(`{3,}|~{3,})(.*)$/.exec(lines[index]);
  if (!open || (open[1].charAt(0) === '`' && open[2].includes('`'))) return -1;
  for (let at = index + 1; at < lines.length; at += 1) {
    const close = /^\s*(`{3,}|~{3,})\s*$/.exec(lines[at]);
    if (close && close[1].charAt(0) === open[1].charAt(0) && close[1].length >= open[1].length) return at;
  }
  return -1;
}

// Code fences and HTML comments hold examples, never records. Blanking them
// before any reading keeps a fenced table, box or heading from deciding a state.
// A fence or comment that never closes hides nothing, and neither does a comment
// mark in inline code, because a hidden open box would read as finished work.
// Lines keep their place, so section detection by line number still works.
function blankExamples(text) {
  const lines = String(text).split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const end = fenceEnd(lines, index);
    if (end >= 0) {
      lines.fill('', index, end + 1);
      index = end;
      continue;
    }
    for (let from = 0; ;) {
      const code = lines[index].replace(/(`+)(?!`).*?[^`]\1(?!`)/g, (span) => ' '.repeat(span.length));
      const start = code.indexOf('<!--', from);
      if (start < 0) break;
      let last = index;
      let stop = lines[index].indexOf('-->', start + 4);
      while (stop < 0 && last + 1 < lines.length) {
        last += 1;
        stop = lines[last].indexOf('-->');
      }
      if (stop < 0) break;
      const rest = lines[last].slice(stop + 3);
      if (last === index) {
        lines[index] = lines[index].slice(0, start) + rest;
        from = start;
        continue;
      }
      lines[index] = lines[index].slice(0, start);
      lines.fill('', index + 1, last);
      lines[last] = rest;
      break;
    }
  }
  return lines.join('\n');
}

// After blankExamples, any fence marker left in the text opens a fence that
// never closes, and any line indented by four spaces is a code block. Lines in
// either can add doubt about a record, but never supply the only one.
function doubtfulFlags(lines) {
  const flags = new Array(lines.length).fill(false);
  let open = false;
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (open) {
      flags[index] = true;
      continue;
    }
    if (/^\s*(`{3,}|~{3,})/.test(line)) {
      open = true;
      flags[index] = true;
      continue;
    }
    if (/^( {4}|\t)/.test(line) && line.trim()) flags[index] = true;
  }
  return flags;
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. FOLDERS AND RECORDS
// ─────────────────────────────────────────────────────────────────────────────

// The nearest ancestor folder named specs, or null when there is none. The real
// path is returned so a symlinked temporary folder compares equal to the real
// path of a file inside it.
function specsTree(dir) {
  let current = path.resolve(dir);
  for (;;) {
    if (path.basename(current) === 'specs') {
      try {
        return fs.realpathSync(current);
      } catch {
        return current;
      }
    }
    const parent = path.dirname(current);
    if (parent === current) return null;
    current = parent;
  }
}

function isFile(file) {
  try {
    return fs.statSync(file).isFile();
  } catch {
    return false;
  }
}

// Paths on the board are relative to the repository; outside git the folder that
// holds the specs folder stands in for the repository root.
function baseOf(owner, repoRoot) {
  if (typeof repoRoot === 'string' && repoRoot) return path.resolve(repoRoot);
  let dir = path.resolve(owner);
  for (;;) {
    if (path.basename(dir) === 'specs') return path.dirname(dir);
    const parent = path.dirname(dir);
    if (parent === dir) return path.dirname(path.resolve(owner));
    dir = parent;
  }
}

// One build reads each file once and walks each folder once. The texts stand in
// one map for the length of the build; nothing is kept on disk or between runs.
function openBuild(owner, options) {
  const opts = options || {};
  const base = baseOf(owner, opts.repoRoot);
  return {
    notes: opts.notes && typeof opts.notes === 'object' ? opts.notes : {},
    base,
    rel: (dir) => path.relative(base, path.resolve(dir)).split(path.sep).join('/'),
    trees: new Map(),
    texts: new Map(),
    dirs: new Map(),
    loops: new Map()
  };
}

function treeOf(ctx, dir) {
  if (!ctx.trees.has(dir)) ctx.trees.set(dir, specsTree(dir));
  return ctx.trees.get(dir);
}

function readInner(file) {
  try {
    return { text: fs.readFileSync(file, 'utf8'), missing: false };
  } catch (error) {
    if (error && error.code === 'ENOENT') return { text: null, missing: true };
    return { text: null, missing: false };
  }
}

// Read a record file only when its real path stays inside the specs tree of
// the folder that holds it. The result says whether the file is missing by
// name or exists but cannot be read: a dangling link, no permission, or a real
// path outside the tree. An existing record that cannot be read never counts
// as absent, because absence leaves a rule out and doubt must not.
function record(ctx, file, dir) {
  if (ctx.texts.has(file)) return ctx.texts.get(file);
  const tree = treeOf(ctx, dir);
  let out = null;
  if (tree) {
    let real = null;
    try {
      real = fs.realpathSync(file);
    } catch {
      try {
        fs.lstatSync(file);
        out = { text: null, missing: false };
      } catch {
        out = { text: null, missing: true };
      }
    }
    if (!out) {
      const rel = path.relative(tree, real);
      out = rel.startsWith('..') || path.isAbsolute(rel) ? { text: null, missing: false } : readInner(file);
    }
  } else {
    out = readInner(file);
  }
  ctx.texts.set(file, out);
  return out;
}

// A loop.md that exists by name but cannot be read (dangling link, folder, no
// permission) still makes a loop, with one unknown row, never a plain phase.
function namesLoop(dir) {
  try {
    fs.lstatSync(path.join(dir, 'loop.md'));
    return true;
  } catch {
    return false;
  }
}

function arrayOf(value) {
  return Array.isArray(value) ? value : [];
}

// The child phase folders: numbered name folders that hold a spec.md, in name order.
function childPhases(ctx, dir) {
  if (ctx.dirs.has(dir)) return ctx.dirs.get(dir);
  let entries = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    ctx.dirs.set(dir, []);
    return [];
  }
  const found = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || !/^\d+-.+/.test(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (isFile(path.join(full, 'spec.md'))) found.push(full);
  }
  found.sort((a, b) => path.basename(a).localeCompare(path.basename(b), undefined, { numeric: true }));
  ctx.dirs.set(dir, found);
  return found;
}

// The files of one item folder, breadth first and sorted by name inside a
// folder. Hidden names, links, node_modules and the files of the board itself
// are left out, and what the caps leave out is only counted in more. An
// unreadable folder gives an empty list and never throws.
function listTree(dir, budget) {
  const out = { files: [], more: 0 };
  const queue = [{ full: dir, rel: '' }];
  while (queue.length > 0) {
    const at = queue.shift();
    let entries = [];
    try {
      entries = fs.readdirSync(at.full, { withFileTypes: true });
    } catch {
      continue;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    for (const entry of entries) {
      if (entry.name.startsWith('.') || entry.isSymbolicLink()) continue;
      const rel = at.rel ? at.rel + '/' + entry.name : entry.name;
      if (entry.isDirectory()) {
        if (entry.name !== 'node_modules') queue.push({ full: path.join(at.full, entry.name), rel });
        continue;
      }
      if (!entry.isFile() || BOARD_FILES.has(entry.name)) continue;
      if (out.files.length < TREE_FILE_CAP && budget.left > 0) {
        out.files.push(rel);
        budget.left -= 1;
      } else {
        out.more += 1;
      }
    }
  }
  return out;
}

function folderNumber(dir) {
  const name = path.basename(dir);
  const match = /^\d+/.exec(name);
  return match ? match[0] : name;
}

function humanize(name) {
  const bare = String(name).replace(/^\d+[-_]/, '').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!bare) return String(name);
  return bare.charAt(0).toUpperCase() + bare.slice(1);
}

// The title of a folder comes from the first heading of its spec.md, without the prefix up to the colon.
function headingTitle(ctx, dir) {
  const text = record(ctx, path.join(dir, 'spec.md'), dir).text;
  if (text === null) return null;
  for (const line of blankExamples(text).split(/\r?\n/)) {
    const heading = /^#{1,6}\s+(.*\S)\s*$/.exec(line.trim());
    if (!heading) continue;
    const colon = heading[1].indexOf(':');
    const title = (colon < 0 ? heading[1] : heading[1].slice(colon + 1)).replace(/^\s*Phase \d+:/i, '').trim();
    return title || null;
  }
  return null;
}

function titleOfBuild(ctx, dir) {
  return headingTitle(ctx, dir) || humanize(path.basename(dir));
}

/**
 * The title of a folder outside a build, for the command line.
 *
 * @param {string} dir - Folder to name
 * @returns {string} The title
 */
function titleOf(dir) {
  return titleOfBuild(openBuild(dir, {}), dir);
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. TABLES AND PHASE STATES
// ─────────────────────────────────────────────────────────────────────────────

// Tables are runs of lines that hold a pipe, read the way the runner reads them.
function pipeBlocks(text) {
  const blocks = [];
  let current = [];
  for (const line of String(text).split(/\r?\n/)) {
    if (line.includes('|')) {
      current.push(line);
    } else if (current.length > 0) {
      blocks.push(current);
      current = [];
    }
  }
  if (current.length > 0) blocks.push(current);
  return blocks;
}

function splitRow(line) {
  let text = line.trim();
  if (text.startsWith('|')) text = text.slice(1);
  if (text.endsWith('|') && !text.endsWith('\\|')) text = text.slice(0, -1);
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

// A cell reads as a key once its emphasis marks are gone.
function keyCell(cell) {
  return String(cell == null ? '' : cell).replace(/[*_`]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

// Every data row of the text. The rows above a separator are a header, never a record.
// A row in a block without a separator stands loose, and like a row in an unclosed
// fence or an indented block it is doubtful: it can take Done away, never supply a status.
function dataRows(text) {
  const lines = blankExamples(text).split(/\r?\n/);
  const doubtful = doubtfulFlags(lines);
  const out = [];
  let block = [];
  const flush = () => {
    const rows = block.map((index) => ({ cells: splitRow(lines[index]), doubtful: doubtful[index] }));
    const separator = rows.findIndex((row) => isSeparatorRow(row.cells));
    if (separator >= 0) out.push(...rows.slice(separator + 1));
    else out.push(...rows.map((row) => ({ ...row, doubtful: true })));
    block = [];
  };
  lines.forEach((line, index) => {
    if (line.includes('|')) block.push(index);
    else flush();
  });
  flush();
  return out;
}

// Every Status data row of the whole raw spec.md, outside closed fences and closed comments.
function statusRows(text) {
  return dataRows(text)
    .filter((row) => row.cells.length > 1 && keyCell(row.cells[0]) === 'status')
    .map((row) => ({ value: row.cells[1], doubtful: row.doubtful }));
}

// The status of a phase from all its status rows: the kind and the word that gave
// it, or no kind with one plain sentence why. No data row, a row that gives no
// kind, rows that disagree, or only doubtful rows all mean no kind.
function phaseStatus(text) {
  const rows = statusRows(text);
  if (rows.length === 0) return { kind: null, reason: 'the spec names no status' };
  if (rows.every((row) => row.doubtful)) return { kind: null, reason: 'the only status rows stand inside examples' };
  const reads = rows.map((row) => statusKind(row.value));
  if (reads.some((read) => read === null)) return { kind: null, reason: 'the status text names no state word' };
  if (reads.some((read) => read.kind === null)) return { kind: null, reason: 'the status begins a sentence instead of naming a state' };
  if (!reads.every((read) => read.kind === reads[0].kind)) return { kind: null, reason: 'the status rows of the spec disagree' };
  return { kind: reads[0].kind, word: reads[0].word, value: rows[0].value };
}

// The state a status cell names: {kind, word} when a word decides, {kind: null, word}
// when a word starts the text but a sentence follows it, and null when no status
// word starts the text.
function statusKind(cell) {
  const text = String(cell == null ? '' : cell)
    .replace(/[*`]/g, ' ')
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return null;
  let began = null;
  for (const [word, kind] of WORDS) {
    if (!text.startsWith(word)) continue;
    const rest = text.slice(word.length).replace(/^\s+/, '');
    if (rest === '' || CONTINUES.has(rest.charAt(0))) return { kind, word };
    const first = /^[a-z]+/.exec(rest);
    if (first && QUALIFIES.has(first[0])) return { kind, word };
    if (!began) began = word;
  }
  return began ? { kind: null, word: began } : null;
}

// Boxes inside a code fence or an HTML comment are examples, not records.
function boxesOf(text) {
  let total = 0;
  let ticked = 0;
  for (const line of blankExamples(text).split(/\r?\n/)) {
    const box = BOX.exec(line);
    if (!box) continue;
    total += 1;
    if (box[1] === 'x' || box[1] === 'X') ticked += 1;
  }
  return { total, ticked };
}

// Every section whose heading names completion criteria decides, in both
// heading forms: the hash form and the underlined form. A line indented by
// four spaces is a code example, never a heading. When the file has boxes but
// no such section can be found, every box in the file counts, so an unticked
// box beside the criteria still takes Done away.
function criteriaBoxes(text) {
  const lines = blankExamples(text).split(/\r?\n/);
  const headings = [];
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (/^( {4}|\t)/.test(line)) continue;
    const trimmed = line.trim();
    if (!trimmed) continue;
    const atx = /^(#{1,6})\s+(.*)$/.exec(trimmed);
    if (atx) {
      headings.push({ index, level: atx[1].length, text: atx[2], body: index + 1 });
      continue;
    }
    // A list line above a rule is an item, never an underlined heading.
    if (index + 1 < lines.length && !trimmed.includes('|') && !/^(>|([-*+]|\d+[.)])[\s[])/.test(trimmed)) {
      const underline = /^(=+|-+)\s*$/.exec(lines[index + 1].trim());
      if (underline && !/^( {4}|\t)/.test(lines[index + 1])) {
        headings.push({
          index,
          level: underline[1].charAt(0) === '=' ? 1 : 2,
          text: trimmed,
          body: index + 2
        });
      }
    }
  }
  const sections = [];
  for (let h = 0; h < headings.length; h += 1) {
    if (!/completion criteria/i.test(headings[h].text)) continue;
    let end = lines.length;
    for (let next = h + 1; next < headings.length; next += 1) {
      if (headings[next].level <= headings[h].level) {
        end = headings[next].index;
        break;
      }
    }
    sections.push({ start: headings[h].body, end });
  }
  if (sections.length === 0) return boxesOf(text);
  let total = 0;
  let ticked = 0;
  for (const section of sections) {
    const boxes = boxesOf(lines.slice(section.start, section.end).join('\n'));
    total += boxes.total;
    ticked += boxes.ticked;
  }
  return { total, ticked };
}

// The verdicts of an acceptance file: every cell after the first of a data row, whatever its column. The first cell holds an id, or a word of the legend.
function verdicts(text) {
  return dataRows(text).flatMap((row) => row.cells.slice(1).map(keyCell));
}

// A day a month does not have rolls over to the next month, so the date has to come back as it was written.
function isRealDay(day) {
  const parsed = new Date(day + 'T00:00:00Z');
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === day;
}

// The records carry their own time in their front matter; a file time is never read.
function lastUpdated(ctx, dir) {
  let latest = null;
  for (const name of ['spec.md', 'goal.md', 'tasks.md', 'acceptance-criteria.md']) {
    const text = record(ctx, path.join(dir, name), dir).text;
    if (text === null) continue;
    const match = /last_updated_at\s*:\s*"?(\d{4}-(?:0[1-9]|1[0-2])-\d{2}(?!\d)[^"\s,]*)"?/.exec(blankExamples(text));
    if (match && isRealDay(match[1].slice(0, 10)) && (latest === null || match[1] > latest)) latest = match[1];
  }
  return latest;
}

// A phase without a deciding loop item reads its own files. The status of the
// spec decides: a done word makes the item done, and open counts the boxes and
// criteria its records still leave open. A record that exists and cannot be
// read keeps the item unknown, because an unreadable record cannot be counted.
function phaseRecord(ctx, dir) {
  const at = lastUpdated(ctx, dir) || undefined;
  const spec = record(ctx, path.join(dir, 'spec.md'), dir);
  if (spec.text === null) return { state: 'unknown', reason: 'the spec record is missing or cannot be read', at };
  const status = phaseStatus(spec.text);
  if (status.kind === null) return { state: 'unknown', reason: status.reason, at };
  // Superseded and Withdrawn close an item by their own word and need no evidence.
  if (status.word === 'superseded' || status.word === 'withdrawn') {
    return { state: 'done', proof: String(status.value == null ? status.word : status.value).trim(), at };
  }
  if (status.kind !== 'done') return { state: status.kind, at };
  const goal = record(ctx, path.join(dir, 'goal.md'), dir);
  const tasks = record(ctx, path.join(dir, 'tasks.md'), dir);
  const acceptance = record(ctx, path.join(dir, 'acceptance-criteria.md'), dir);
  if ([goal, tasks, acceptance].some((file) => !file.missing && file.text === null)) {
    return { state: 'unknown', reason: 'a record of the phase exists but cannot be read', at };
  }
  const work = tasks.missing ? NO_BOXES : boxesOf(tasks.text);
  const criteria = goal.missing ? NO_BOXES : criteriaBoxes(goal.text);
  const judged = acceptance.missing ? [] : verdicts(acceptance.text);
  const open = work.total - work.ticked + (criteria.total - criteria.ticked) + judged.filter((v) => v === 'unmet').length;
  const out = { state: 'done', proof: String(status.value == null ? status.word : status.value).trim(), at };
  if (open > 0) out.open = open;
  return out;
}

// A folder name stands in a text as a whole name when no letter, digit, dash or
// underscore touches it. So ../017-x/spec.md and `017-x` count, and 017-x2 does not.
function standsWhole(text, name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp('(^|[^A-Za-z0-9_-])' + escaped + '($|[^A-Za-z0-9_-])').test(text);
}

// The text under a bold Dependencies label: the rest of its line and the list
// lines directly below it. A heading, another bold label or any line that is no
// list line ends the text.
function dependenciesParts(lines) {
  const parts = [];
  for (let index = 0; index < lines.length; index += 1) {
    const label = /^\s*\*\*dependencies\*\*(.*)$/i.exec(lines[index]);
    if (!label) continue;
    parts.push(label[1]);
    for (let at = index + 1; at < lines.length; at += 1) {
      if (!/^\s*(?:[-*+]|\d+[.)])\s+\S/.test(lines[at])) break;
      parts.push(lines[at]);
    }
  }
  return parts;
}

// The folder names of the sibling phases a spec names as coming before it: the
// cell of a predecessor row and the text under a Dependencies label. A doubtful
// row is skipped, None and the like match no folder, and the phase itself never
// counts. The names become board ids later, once the order is clean.
function namedPredecessors(ctx, dir, siblings) {
  const text = record(ctx, path.join(dir, 'spec.md'), dir).text;
  if (text === null) return [];
  const names = siblings.filter((phase) => phase.dir !== dir).map((phase) => path.basename(phase.dir));
  if (names.length === 0) return [];
  const parts = [];
  for (const row of dataRows(text)) {
    if (row.doubtful || row.cells.length < 2) continue;
    if (keyCell(row.cells[0]) === 'predecessor') parts.push(row.cells[1]);
  }
  parts.push(...dependenciesParts(blankExamples(text).split(/\r?\n/)));
  const haystack = parts.join('\n');
  return names.filter((name) => standsWhole(haystack, name));
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. LOOP STATES
// ─────────────────────────────────────────────────────────────────────────────

function unitKey(item, area) {
  const left = item === undefined || item === null ? '' : String(item);
  const right = area === undefined || area === null ? '' : String(area);
  return left + '\u0000' + right;
}

function isWorkRow(row) {
  return Boolean(row) && (row.kind === undefined || row.kind === null);
}

function text0(value) {
  return typeof value === 'string' && value ? value : undefined;
}

// The runner answers status; a refusal, a crash, a timeout or no JSON reads as unknown.
function runStatus(dir) {
  let result;
  try {
    result = childProcess.spawnSync(process.execPath, [RUNNER, 'status', '--packet', dir], {
      cwd: dir,
      encoding: 'utf8',
      timeout: 10000,
      maxBuffer: 4 * 1024 * 1024
    });
  } catch {
    return null;
  }
  if (result.error || result.status !== 0) return null;
  let data = null;
  try {
    data = JSON.parse(String(result.stdout).trim());
  } catch {
    return null;
  }
  if (!data || typeof data !== 'object' || data.ok === false) return null;
  return data;
}

// The log adds the last row and its time per unit; a rollback row stands in for the line it takes back.
function readLog(dir) {
  const file = path.join(dir, 'loop-state.jsonl');
  let text = null;
  try {
    const stat = fs.lstatSync(file);
    if (!stat.isFile()) return null;
    text = fs.readFileSync(file, 'utf8');
  } catch (error) {
    if (error && error.code === 'ENOENT') return { byLine: new Map(), latest: new Map(), starts: new Map(), rollbacks: new Map() };
    return null;
  }
  const entries = [];
  const byLine = new Map();
  const rollbacks = new Map();
  const lines = text.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    if (!lines[index].trim()) continue;
    let row = null;
    try {
      row = JSON.parse(lines[index]);
    } catch {
      return null;
    }
    if (!row || typeof row !== 'object') return null;
    entries.push([index + 1, row]);
    byLine.set(index + 1, row);
    if (row.kind === 'rollback' && Number.isSafeInteger(row.supersedes_line)) rollbacks.set(row.supersedes_line, row);
  }
  const latest = new Map();
  const starts = new Map();
  for (const [line, row] of entries) {
    if (row.kind === 'started') starts.set(unitKey(row.item, row.area), line);
    if (!isWorkRow(row)) continue;
    latest.set(unitKey(row.item, row.area), { row: rollbacks.get(line) || row, line });
  }
  return { byLine, latest, starts, rollbacks };
}

function statusContext(status, log) {
  const open = new Set();
  for (const entry of arrayOf(status.open_items)) open.add(unitKey(entry && entry.id, entry && entry.area));
  const flight = new Map();
  for (const entry of arrayOf(status.in_flight)) flight.set(unitKey(entry && entry.item, entry && entry.area), entry || {});
  const staleUnits = new Map();
  const unresolvedStale = new Set();
  for (const entry of arrayOf(status.stale)) {
    const line = entry && Number.isSafeInteger(entry.line) ? entry.line : null;
    const row = line === null ? null : log.byLine.get(line);
    if (row && String(row.item) === String(entry.item)) staleUnits.set(unitKey(row.item, row.area), line);
    else unresolvedStale.add(String(entry && entry.item));
  }
  return { open, flight, staleUnits, unresolvedStale, log };
}

// Status decides done, open, running and stale; the log adds the last row and its time.
// Where the two disagree the unit is unknown, never guessed.
function combineUnit(unit, context) {
  const key = unitKey(unit.baseId, unit.area);
  const last = context.log.latest.get(key) || null;
  const staleLine = context.staleUnits.get(key);
  if (staleLine !== undefined || context.unresolvedStale.has(unit.baseId)) {
    if (staleLine !== undefined && last && last.line === staleLine && isWorkRow(last.row) && last.row.status === 'verified') {
      return { state: 'review', flag: 'stale', at: text0(last.row.ts) };
    }
    return {
      state: 'unknown',
      reason: staleLine !== undefined ? 'the last loop row of the item is stale' : 'a stale loop row names the item without a log line'
    };
  }
  const started = context.flight.get(key);
  // The runner drops a row that was taken back, so the start that row had closed looks open again.
  // Only a start written after that row is new work.
  const reopened = Boolean(last) && last.row.kind === 'rollback' && (context.log.starts.get(key) || 0) < last.line;
  if (started && !reopened) return { state: 'running', at: text0(started.started_at) };
  const listed = context.open.has(key);
  if (!last) return listed ? { state: 'open' } : { state: 'unknown', reason: 'the loop has no row for the item' };
  const row = last.row;
  const at = text0(row.ts);
  if (row.kind === 'rollback') return { state: 'review', flag: 'rolled_back', at };
  // Trouble shows even when the runner no longer lists the unit as open.
  if (row.status === 'failed' || row.status === 'repaired') return { state: 'review', flag: row.status, at };
  if (row.status !== 'verified') return { state: 'unknown', reason: 'the last loop row of the item is not verified' };
  // Open with a verified last row is a new round of a rotation without a row in it yet.
  return listed ? { state: 'open' } : { state: 'done', proof: 'verified by the loop', at };
}

// The item ids of the loop table, read directly from the text. Every table
// with an id column gives its rows, not only the first: a blank line between
// two blocks must not hide a row the runner refuses. A block without its own
// header reuses the id column of an earlier block with the same width. A row
// the runner drops still gives an unknown item under its id when the id can be
// read, so it still decides its phase.
function rawLoopIds(text) {
  const ids = [];
  let knownColumn = -1;
  let knownWidth = -1;
  for (const block of pipeBlocks(blankExamples(text))) {
    const rows = block.map(splitRow);
    const first = rows[0] || [];
    let column = first.findIndex((cell) => keyCell(cell) === 'id');
    let dataStart = 1;
    if (column < 0 && knownColumn >= 0 && first.length === knownWidth) {
      column = knownColumn;
      dataStart = 0;
    }
    if (column < 0) continue;
    if (knownColumn < 0) {
      knownColumn = column;
      knownWidth = first.length;
    }
    for (let r = dataStart; r < rows.length; r += 1) {
      const cells = rows[r];
      if (isSeparatorRow(cells)) continue;
      const id = (cells[column] || '').trim();
      if (id && !ids.includes(id)) ids.push(id);
    }
  }
  return ids;
}

// The history a loop log tells: every row that moved a unit to a state, in file
// order. A baseline, a rebind or a final row moves no unit, and a row taken back
// by a rollback is left to the rollback row that took it.
function logEvents(log) {
  const out = [];
  for (const [line, row] of log.byLine) {
    if (row.item === undefined || row.item === null) continue;
    const base = String(row.item);
    const area = row.area === undefined || row.area === null ? null : String(row.area);
    const id = area === null ? base : base + '/' + area;
    if (row.kind === 'started') {
      const at = text0(row.started_at);
      if (at) out.push({ id, to: 'running', at });
      continue;
    }
    if (row.kind === 'rollback') {
      const at = text0(row.ts);
      if (at) out.push({ id, to: 'review', at });
      continue;
    }
    if (!isWorkRow(row) || log.rollbacks.has(line)) continue;
    const at = text0(row.ts);
    if (!at) continue;
    if (row.status === 'verified') out.push({ id, to: 'done', at });
    else if (row.status === 'failed' || row.status === 'repaired') out.push({ id, to: 'review', at });
  }
  return out;
}

// The units the log shows in flight: a start that no later work row has closed.
function flightKeys(log) {
  const keys = new Set();
  for (const [key, line] of log.starts) {
    const last = log.latest.get(key);
    if (!last || last.line < line) keys.add(key);
  }
  return keys;
}

// The loop of one folder, read once per build: its units, the table cells behind
// them, the history its log tells and the units the log shows in flight.
function readLoop(ctx, dir) {
  if (ctx.loops.has(dir)) return ctx.loops.get(dir);
  const read = readLoopInner(ctx, dir);
  ctx.loops.set(dir, read);
  return read;
}

function readLoopInner(ctx, dir) {
  const text = record(ctx, path.join(dir, 'loop.md'), dir).text;
  if (text === null) return { folderUnknown: true, reason: 'the loop table cannot be read', events: [], flight: new Set() };
  if (typeof parseLoop !== 'function') return { folderUnknown: true, reason: 'the loop runner is missing', events: [], flight: new Set() };
  const parsed = parseLoop(text);
  if (!parsed || typeof parsed !== 'object') return { folderUnknown: true, reason: 'the loop table cannot be read', events: [], flight: new Set() };
  const items = arrayOf(parsed.items).filter((item) => item && typeof item.id === 'string' && item.id);
  // The cells a row gives its item: what it waits for, who runs it, its evidence bar.
  const table = new Map();
  for (const item of items) {
    table.set(item.id, {
      after: arrayOf(item.after).map((id) => String(id)),
      executor: typeof item.executor === 'string' ? item.executor : '',
      evidenceBar: typeof item.evidenceBar === 'string' ? item.evidenceBar : ''
    });
  }
  const repeat = parsed.repeat && arrayOf(parsed.repeat.areas).length > 0 ? parsed.repeat : null;
  const repeating = new Set(repeat ? arrayOf(repeat.items) : []);
  const makeUnits = (ids) => {
    const units = [];
    for (const id of ids) {
      if (repeating.has(id)) {
        for (const area of arrayOf(repeat.areas)) units.push({ baseId: id, area: String(area) });
      } else {
        units.push({ baseId: id, area: null });
      }
    }
    return units;
  };
  const log = readLog(dir);
  const events = log ? logEvents(log) : [];
  const flight = log ? flightKeys(log) : new Set();
  const status = runStatus(dir);
  if (status === null) {
    // The runner refuses. Every row with a readable id gives an unknown item,
    // including rows the parser dropped. A row that works on a phase gives it
    // no state then: the phase answers to its own record.
    const ids = items.map((item) => item.id);
    for (const id of rawLoopIds(text)) if (!ids.includes(id)) ids.push(id);
    if (ids.length === 0) return { folderUnknown: true, reason: 'the loop table names no item', events, flight };
    return { refused: true, table, events, flight, units: makeUnits(ids).map((unit) => ({ ...unit, state: 'unknown', reason: 'the loop runner refuses the packet' })) };
  }
  // A loop whose table cannot be read gives one unknown row for the folder.
  if (items.length === 0) return { folderUnknown: true, reason: 'the loop table names no item', events, flight };
  const units = makeUnits(items.map((item) => item.id));
  if (log === null) return { table, events: [], flight: new Set(), units: units.map((unit) => ({ ...unit, state: 'unknown', reason: 'the loop log cannot be read' })) };
  const context = statusContext(status, log);
  return { table, events, flight, units: units.map((unit) => ({ ...unit, ...combineUnit(unit, context) })) };
}

// ─────────────────────────────────────────────────────────────────────────────
// 7. ROWS AND IDS
// ─────────────────────────────────────────────────────────────────────────────

function groupBy(list, keyOf) {
  const map = new Map();
  for (const entry of list) {
    const key = keyOf(entry);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(entry);
  }
  return map;
}

// Deciders combine: done when all are done, else the furthest behind wins.
// From furthest behind: trouble, unknown, running, review, open.
function rank(decider) {
  if (decider.state === 'review' && decider.flag) return 0;
  if (decider.state === 'unknown') return 1;
  if (decider.state === 'running') return 2;
  if (decider.state === 'review') return 3;
  if (decider.state === 'open') return 4;
  return 5;
}

function combineDeciders(list) {
  if (list.length === 0) return { state: 'unknown', reason: 'no record decides the item' };
  if (list.length === 1) return list[0];
  if (list.every((decider) => decider.state === 'done')) {
    // A proof that names its own cause, such as the status word, outranks the loop's phrase.
    const own = list.map((decider) => decider.proof).find((proof) => proof && proof !== 'verified by the loop');
    const times = list.map((decider) => decider.at).filter((at) => typeof at === 'string' && at).sort();
    const open = list.reduce((n, decider) => n + (decider.open || 0), 0);
    const out = { state: 'done', proof: own || 'verified by the loop', at: times.length > 0 ? times[times.length - 1] : undefined };
    if (open > 0) out.open = open;
    return out;
  }
  let worst = list[0];
  for (const decider of list) if (rank(decider) < rank(worst)) worst = decider;
  const decided = { state: worst.state, flag: worst.flag, at: worst.at };
  if (worst.state === 'unknown' && worst.reason) decided.reason = worst.reason;
  return decided;
}

// The note entry of an id, when the notes hold one.
function noteOf(notes, id) {
  const items = notes && typeof notes === 'object' ? notes.items : null;
  const entry = items && typeof items === 'object' ? items[id] : null;
  return entry && typeof entry === 'object' ? entry : {};
}

// The first sentence of the description in the front matter of a spec: the note
// an item carries when no note was written for it. The length limit is cutNote's.
function descriptionNote(ctx, dir) {
  const text = record(ctx, path.join(dir, 'spec.md'), dir).text;
  if (text === null) return '';
  const matter = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!matter) return '';
  const match = /^description\s*:\s*(.+?)\s*$/m.exec(matter[1]);
  if (!match) return '';
  let value = match[1];
  if (value.length > 1 && ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'")))) {
    value = value.slice(1, -1);
  }
  // A template line nobody filled in says nothing about the work.
  if (/YOUR_?VALUE_?HERE/.test(value)) return '';
  const sentence = /^(.*?[.!?])(\s|$)/.exec(value);
  return sentence ? sentence[1] : value;
}

// A note holds at most 200 characters. A longer one is cut at a whole word and
// ends with an ellipsis character, so the cut never stands inside a word and
// the total, ellipsis included, stays within the limit.
function cutNote(text) {
  const value = String(text == null ? '' : text);
  if (value.length <= 200) return value;
  return value.slice(0, 199).replace(/[\s,;:]+\S*$/, '') + '\u2026';
}

// The main documents a folder holds, in the order the contract names them.
const MAIN_DOCUMENTS = ['spec.md', 'plan.md', 'tasks.md', 'goal.md', 'loop.md', 'decision-record.md', 'implementation-summary.md', 'acceptance-criteria.md'];

function mainFiles(ctx, dir) {
  return MAIN_DOCUMENTS.filter((name) => !record(ctx, path.join(dir, name), dir).missing);
}

// An executor cell names an agent by a model of a known family, with its effort
// behind it and its command line before or after it, as in Mistral 5 Flash max
// through Vibe or cli-opencode deepseek-v4.1-flash max. A cell can name several.
const MODEL = /\b(GPT|Opus|Sonnet|Haiku|Fable|Mistral|DeepSeek|Muse|GLM|Gemini)\b((?:[- ](?:v?\d+(?:\.\d+)*|flash|ember|astra|large|pro|mini)\b)*)/gi;
const FAMILY = { gpt: 'GPT', deepseek: 'DeepSeek', glm: 'GLM' };
const COMMAND_LINES = { vibe: 'Vibe', 'mistral-vibe': 'Vibe', opencode: 'OpenCode', codex: 'Codex', 'claude-code': 'Claude Code', pi: 'Pi' };
const EFFORT = /^(?:\s+(?:worker|reviewer)\s+at)?[ #]+((?:low|medium|high|xhigh|max)(?: or (?:low|medium|high|xhigh|max))?)\b/i;
const ROLES = [['builder', /\b(?:build|implement|write)/i], ['reviewer', /\b(?:review|look|judge)/i], ['designer', /\b(?:design|draw)/i]];

const capital = (word) => word.charAt(0).toUpperCase() + word.slice(1);

function agentsOf(cell) {
  const text = String(cell == null ? '' : cell);
  const found = [...text.matchAll(MODEL)].filter((match) => text.slice(match.index - 4, match.index) !== 'cli-');
  return found.map((match, at) => {
    const from = at > 0 ? found[at - 1].index + found[at - 1][0].length : 0;
    const before = text.slice(from, match.index);
    const tail = text.slice(match.index + match[0].length, at + 1 < found.length ? found[at + 1].index : text.length);
    const effort = EFFORT.exec(tail);
    const cli = /\b(?:through|via)\s+(?:cli-)?([a-z-]+)/i.exec(tail) || /\bcli-([a-z-]+)\s+(?:[\w-]+\/)?$/i.exec(before);
    const words = tail.split(/[,;]/)[0];
    const role = ROLES.map(([name, verb]) => [name, words.search(verb)]).filter((entry) => entry[1] >= 0).sort((a, b) => a[1] - b[1])[0];
    const family = match[1].toLowerCase();
    const version = match[2].replace(/^[- ]/, '').split(/[- ]/).filter(Boolean).map(capital).join(' ');
    return {
      model: (FAMILY[family] || capital(family)) + (version ? (family === 'gpt' ? '-' : ' ') + version : ''),
      effort: effort ? effort[1].toLowerCase() : '',
      cli: cli ? COMMAND_LINES[cli[1].toLowerCase()] || cli[1] : '',
      role: role ? role[0] : ''
    };
  });
}

// One agent stands once in a list, and it works now when one of its rows is in flight.
function addAgents(list, cell, on) {
  for (const agent of agentsOf(cell)) {
    const same = list.find((a) => a.model === agent.model && a.effort === agent.effort && a.cli === agent.cli && a.role === agent.role);
    if (same) same.on = same.on || on;
    else list.push({ ...agent, on });
  }
  return list;
}

// The ids an item waits for: the id of a row that merged into a phase becomes
// the id of that phase, an item never waits for itself, and no id stands twice.
function afterIds(list, ownId, mergeMap) {
  const out = [];
  for (const raw of list) {
    const id = mergeMap.get(raw) || raw;
    if (id === ownId || out.includes(id)) continue;
    out.push(id);
  }
  return out;
}

// The page follows the order from item to item, so it gets only ids that stand on
// the board and no circle: the wait that would close a circle is left out. The
// runner already refuses such a loop table, and its items say so.
function cleanOrder(items) {
  const byId = new Map(items.map((item) => [item.id, item]));
  const done = new Set();
  const open = new Set();
  const visit = (item) => {
    open.add(item.id);
    item.after = item.after.filter((id) => {
      if (!byId.has(id) || open.has(id)) return false;
      if (!done.has(id)) visit(byId.get(id));
      return true;
    });
    open.delete(item.id);
    done.add(item.id);
  };
  for (const item of items) if (!done.has(item.id)) visit(item);
  return byId;
}

// A from id that would close a circle over after and from together is left out,
// and so is an id that stands on no item. The edges kept so far decide, so the
// page never draws a circle. from moves no state, no after and no event.
function cleanFrom(items) {
  const byId = new Map(items.map((item) => [item.id, item]));
  // Whether one id reaches another over the edges that stand now.
  const reaches = (fromId, toId) => {
    const seen = new Set([fromId]);
    const queue = [fromId];
    while (queue.length > 0) {
      const id = queue.shift();
      if (id === toId) return true;
      const item = byId.get(id);
      if (!item) continue;
      for (const next of item.after.concat(item.from)) {
        if (seen.has(next)) continue;
        seen.add(next);
        queue.push(next);
      }
    }
    return false;
  };
  for (const item of items) item.from = item.from.filter((id) => byId.has(id) && !reaches(id, item.id));
}

function makeRow(ctx, id, decided, dir, shape) {
  const entry = noteOf(ctx.notes, id);
  const written = typeof entry.note === 'string' && entry.note.trim() ? entry.note : '';
  const row = {
    id,
    title: shape.title,
    label: shape.label || '',
    state: decided.state,
    note: cutNote(written || descriptionNote(ctx, dir)),
    after: shape.after || [],
    // Loop rows keep from empty. A phase gets its from once the order is clean.
    from: [],
    agents: shape.agents || [],
    parts: [],
    path: ctx.rel(dir),
    files: mainFiles(ctx, dir)
  };
  if (decided.flag) row.flag = decided.flag;
  if (decided.state === 'unknown' && decided.reason) row.reason = decided.reason;
  if (decided.proof) row.proof = decided.proof;
  if (decided.open) row.open = decided.open;
  if (decided.at) row.at = decided.at;
  return row;
}

// A part is a folder below the phase, read from its own records, or a row of a
// loop below the phase, read from the loop.
function partOf(ctx, part) {
  if (part.dir) {
    return { title: titleOfBuild(ctx, part.dir), state: phaseRecord(ctx, part.dir).state, path: ctx.rel(part.dir) };
  }
  const unit = part.unit;
  return {
    title: unit.area === null ? unit.baseId : unit.baseId + '/' + unit.area,
    state: unit.state,
    path: ctx.rel(part.loop)
  };
}

// The items a tie names: the row or item with that id, else every item with that name.
// Folder numbers in front hold on their own only while they name exactly one loop, so
// a tie to a lost item never moves to its namesake.
function tiedUnits(tieId, entries, loops) {
  const names = (unit, id) => [id, ...(unit.area === null ? [] : [id + '/' + unit.area])];
  const pick = (test) => entries.flatMap((entry) => entry.units.filter((unit) => test(unit, entry)));
  const exact = pick((unit, entry) => names(unit, entry.id).includes(tieId));
  if (exact.length > 0) return exact;
  return pick((unit, entry) => names(unit, entry.baseId).some((name) => {
    if (tieId === name) return true;
    if (!tieId.endsWith('/' + name)) return false;
    const folders = tieId.slice(0, -name.length);
    const named = loops.filter((loop) => (loop.chain.join('/') + '/').endsWith(folders));
    return named.length === 1 && named[0] === entry.loop;
  }));
}

// A loop item named like a phase folder, with or without its number, decides that phase.
// An id that holds the folder number after letters works on the phase too, as
// q075-swift-alignment works on 075-anything and build-110 on 110-anything.
// The phase stands beside the loop folder or under it, never in a far branch.
function matchesPhase(baseId, phaseDir, loopDir) {
  const parent = path.dirname(phaseDir);
  if (parent !== loopDir && parent !== path.dirname(loopDir)) return false;
  const name = path.basename(phaseDir);
  if (baseId === name || baseId === name.replace(/^\d+[-_]/, '')) return true;
  const number = /^\d+/.exec(name);
  if (!number) return false;
  return new RegExp('[a-zA-Z][-_]?' + number[0] + '(?![0-9])').test(baseId);
}

// The walk carries `item`: the phase entry when dir is an item or a part below
// one, and null at a folder that is opened or named with include. Only the
// loop.md of such a folder gives items; a loop below an item gives its rows as
// parts of that item. A numbered folder below a phase is a part of that phase
// and never an item.
function walkFolder(ctx, dir, prefix, walk, chain, item) {
  const kids = childPhases(ctx, dir).map((kid) => ({ dir: kid, loop: namesLoop(kid) }));
  if (item) {
    for (const kid of kids) {
      item.parts.push({ dir: kid.dir });
      walkFolder(ctx, kid.dir, prefix.concat([folderNumber(kid.dir)]), walk, chain.concat([folderNumber(kid.dir)]), item);
    }
    if (namesLoop(dir)) addLoopParts(ctx, item, dir);
    return;
  }
  if (kids.length > 0) {
    const group = { kind: 'phase', dir, id: folderNumber(dir), title: titleOfBuild(ctx, dir), path: ctx.rel(dir), items: [], chain: chain.slice() };
    walk.groups.push(group);
    for (const kid of kids) {
      const entry = {
        dir: kid.dir,
        id: prefix.concat([folderNumber(kid.dir)]).join('/'),
        group,
        deciders: [],
        chain: chain.concat([folderNumber(kid.dir)]),
        parts: [],
        agents: [],
        merges: []
      };
      walk.phases.push(entry);
      walkFolder(ctx, kid.dir, prefix.concat([folderNumber(kid.dir)]), walk, chain.concat([folderNumber(kid.dir)]), entry);
    }
  }
  // A parent folder with its own loop.md gives both groups when phases stand
  // beside the loop, so no two groups share an id.
  if (namesLoop(dir)) {
    const id = kids.length > 0 ? folderNumber(dir) + '-loop' : folderNumber(dir);
    const group = { kind: 'loop', dir, id, title: titleOfBuild(ctx, dir), path: ctx.rel(dir), items: [], chain: chain.slice() };
    walk.groups.push(group);
    walk.loops.push({ dir, group, chain });
  }
}

// The rows of a loop below an item are parts of that item, never items of their own.
function addLoopParts(ctx, item, dir) {
  const read = readLoop(ctx, dir);
  for (const unit of read.units || []) {
    item.parts.push({ loop: dir, unit });
    const info = read.table ? read.table.get(unit.baseId) : null;
    if (info) addAgents(item.agents, info.executor, read.flight.has(unitKey(unit.baseId, unit.area)));
  }
}

// Find a unique id for an entry that collides with an earlier one. Folder
// numbers from the chain go in front, deepest first; when numbers do not help,
// the folder name goes in front instead.
function uniquePrefix(id, chain, used) {
  for (let depth = 1; depth <= chain.length; depth += 1) {
    const parts = chain.slice(Math.max(0, chain.length - depth));
    const candidate = parts.join('/') + '/' + id;
    if (!used.has(candidate)) return candidate;
  }
  const name = chain.length > 0 ? String(chain[chain.length - 1]) : 'row';
  let candidate = name + '-' + id;
  let n = 2;
  while (used.has(candidate)) {
    candidate = name + '-' + n + '-' + id;
    n += 1;
  }
  return candidate;
}

// The first prefix length of folder numbers that sets all entries with one id apart.
function sharedPrefix(entries) {
  const deepest = Math.max(...entries.map((entry) => entry.loop.chain.length));
  for (let depth = 1; ; depth += 1) {
    const ids = entries.map((entry) => entry.loop.chain.slice(-depth).join('/') + '/' + entry.baseId);
    if (new Set(ids).size === ids.length || depth >= deepest) return ids;
  }
}

// One step gives every row and every group its own id, before any note is read,
// so a note always addresses one row. Phase rows come first and the owner comes
// before its includes, so those keep theirs. Loop items that share an id all get
// folder numbers in front. Groups are named apart from rows.
function giveIds(walk, entries) {
  const claim = (used, id, chain) => {
    const own = used.has(id) ? uniquePrefix(id, chain, used) : id;
    used.add(own);
    return own;
  };
  const rows = new Set();
  for (const phase of walk.phases) phase.id = claim(rows, phase.id, phase.chain.slice(0, -1));
  for (const same of groupBy(entries, (entry) => entry.baseId).values()) {
    const ids = same.length > 1 ? sharedPrefix(same) : [same[0].baseId];
    same.forEach((entry, index) => {
      const id = claim(rows, ids[index], entry.loop.chain);
      entry.id = id;
      for (const unit of entry.units) unit.id = unit.area === null ? id : id + '/' + unit.area;
    });
  }
  const groups = new Set();
  for (const group of walk.groups) {
    const above = group.chain.slice(0, -1);
    group.id = claim(groups, group.id, above.length > 0 ? above : [path.basename(path.dirname(group.dir))]);
  }
}

// Every tie in the notes must be answered: a tie that finds no row counts as an
// unknown decider, so its phase is never Done.
function addTies(ctx, walk, entries) {
  for (const [tieId, entry] of Object.entries(ctx.notes.items || {})) {
    const name = entry && typeof entry.phase === 'string' ? entry.phase.trim() : '';
    if (!name) continue;
    const target = walk.phases.find((phase) => path.basename(phase.dir) === name)
      || walk.phases.find((phase) => phase.id === name);
    if (!target) continue;
    const matching = tiedUnits(tieId, entries, walk.loops);
    target.deciders.push(...(matching.length > 0 ? matching : [{ state: 'unknown', reason: 'a note names an item the loop does not hold' }]));
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 8. BOARD DATA
// ─────────────────────────────────────────────────────────────────────────────

function assemble(ctx, walk) {
  // A row of an opened loop that works on a phase is one item with that phase.
  // It gives the phase what it waits for and who runs it, and its state while
  // the runner answers; when the runner refuses, the own record decides.
  const entries = [];
  const merges = [];
  for (const loop of walk.loops) {
    loop.read = readLoop(ctx, loop.dir);
    for (const [baseId, units] of groupBy(loop.read.units || [], (unit) => unit.baseId)) {
      const target = walk.phases.find((phase) => matchesPhase(baseId, phase.dir, loop.dir));
      if (target) {
        if (!loop.read.refused) target.deciders.push(combineDeciders(units));
        const merge = { baseId, units, loop, phase: target };
        merges.push(merge);
        target.merges.push(merge);
      } else {
        entries.push({ baseId, units, loop });
      }
    }
  }
  giveIds(walk, entries);
  addTies(ctx, walk, entries);

  // The id of a row that merged into a phase becomes the id of that phase.
  const mergeMap = new Map();
  for (const merge of merges) mergeMap.set(merge.baseId, merge.phase.id);

  // The history of the board: the loop logs, with the ids the items carry now.
  const events = [];
  for (const loop of walk.loops) {
    const ids = new Map();
    for (const entry of entries) {
      if (entry.loop !== loop) continue;
      for (const unit of entry.units) ids.set(unitKey(unit.baseId, unit.area), unit.id);
    }
    for (const merge of merges) {
      if (merge.loop !== loop) continue;
      for (const unit of merge.units) {
        ids.set(unitKey(unit.baseId, unit.area), merge.phase.id + (unit.area === null ? '' : '/' + unit.area));
      }
    }
    for (const event of loop.read.events || []) {
      const slash = event.id.indexOf('/');
      const base = slash < 0 ? event.id : event.id.slice(0, slash);
      const area = slash < 0 ? null : event.id.slice(slash + 1);
      events.push({ id: ids.get(unitKey(base, area)) || event.id, to: event.to, at: event.at });
    }
  }

  // The phases beside each other, and the folders that hold an item.
  const byParent = groupBy(walk.phases, (phase) => path.dirname(phase.dir));
  const itemDirs = new Set();

  // Loop items that decide a phase replace the state of its own record. The boxes
  // that record leaves open still count on a done phase. A numbered folder
  // below the phase is a part of it, read from its own records, never an item; the
  // state of a part never moves the state of its phase.
  for (const phase of walk.phases) {
    const deciders = phase.deciders.length > 0 ? phase.deciders : [phaseRecord(ctx, phase.dir)];
    const decided = { ...combineDeciders(deciders) };
    if (phase.deciders.length > 0 && decided.state === 'done') {
      const left = (decided.open || 0) + (phaseRecord(ctx, phase.dir).open || 0);
      if (left > 0) decided.open = left;
    }
    const after = [];
    const agents = phase.agents;
    for (const merge of phase.merges) {
      const info = merge.loop.read.table ? merge.loop.read.table.get(merge.baseId) : null;
      if (!info) continue;
      for (const id of afterIds(info.after, phase.id, mergeMap)) if (!after.includes(id)) after.push(id);
      addAgents(agents, info.executor, merge.units.some((unit) => merge.loop.read.flight.has(unitKey(unit.baseId, unit.area))));
    }
    // The siblings this spec names as coming before it, by folder name. The ids
    // are mapped once the order is clean, when every item has its board id.
    phase.namedFrom = namedPredecessors(ctx, phase.dir, byParent.get(path.dirname(phase.dir)) || []);
    itemDirs.add(phase.dir);
    const row = makeRow(ctx, phase.id, decided, phase.dir, {
      title: path.basename(phase.dir),
      label: headingTitle(ctx, phase.dir) || '',
      after,
      agents
    });
    row.parts = phase.parts.map((part) => partOf(ctx, part));
    phase.group.items.push(row);
    // The dates in the records give the history of a phase its own record decides.
    if (phase.deciders.length === 0 && typeof decided.at === 'string' && decided.at) {
      events.push({ id: phase.id, to: decided.state, at: decided.at });
    }
  }
  for (const { dir, group, read } of walk.loops) {
    if (read.folderUnknown) {
      itemDirs.add(dir);
      group.items.push(
        makeRow(ctx, path.basename(dir), { state: 'unknown', reason: read.reason }, dir, {
          title: path.basename(dir),
          label: headingTitle(ctx, dir) || '',
          after: [],
          agents: []
        })
      );
    }
  }
  for (const { baseId, units, loop } of entries) {
    itemDirs.add(loop.dir);
    const info = loop.read.table ? loop.read.table.get(baseId) : null;
    for (const unit of units) {
      const row = makeRow(ctx, unit.id, unit, loop.dir, {
        title: unit.id,
        label: info ? info.evidenceBar : '',
        after: info ? afterIds(info.after, unit.id, mergeMap) : [],
        agents: info ? addAgents([], info.executor, loop.read.flight.has(unitKey(unit.baseId, unit.area))) : []
      });
      loop.group.items.push(row);
    }
  }

  const rows = walk.groups.flatMap((group) => group.items);
  const byId = cleanOrder(rows);
  // from: the named siblings as board ids. An id already in after stays out, and
  // so does an id that stands on no item of the board. from draws links only.
  for (const phase of walk.phases) {
    const row = byId.get(phase.id);
    if (!row) continue;
    const from = [];
    for (const sibling of byParent.get(path.dirname(phase.dir)) || []) {
      if (sibling === phase || !phase.namedFrom.includes(path.basename(sibling.dir))) continue;
      if (!byId.has(sibling.id) || row.after.includes(sibling.id) || from.includes(sibling.id)) continue;
      from.push(sibling.id);
    }
    row.from = from;
  }
  cleanFrom(rows);
  const history = events.filter((event) => byId.has(event.id));
  history.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));

  const filled = walk.groups.filter((group) => group.items.length > 0);
  const has = (kind) => filled.some((group) => group.kind === kind);
  const kind = has('loop') ? (has('phase') ? 'loop and goals' : 'loop') : 'goals';
  const phases = walk.phases.map((phase) => ({ id: phase.id, name: path.basename(phase.dir) }));
  // The files of every item folder, for the documents a local page offers.
  const trees = {};
  const budget = { left: TREE_BOARD_CAP };
  for (const dir of itemDirs) trees[ctx.rel(dir)] = listTree(dir, budget);
  return { kind, phases, groups: filled.map(({ id, title, path: folder, items }) => ({ id, title, path: folder, items })), trees, events: history };
}

function includeDirs(include, base) {
  if (!Array.isArray(include)) return [];
  return include
    .filter((entry) => typeof entry === 'string' && entry.trim())
    .map((entry) => path.resolve(base, entry));
}

/**
 * Reads the owner folder and its include folders into groups, items and states.
 *
 * @param {string} owner - Folder that owns the board
 * @param {Object} [options] - Notes, include folders and roots of the build
 * @returns {{kind: string, phases: Object[], groups: Object[], trees: Object, events: Object[]}} The board data
 */
function readBoard(owner, options) {
  const opts = options || {};
  const ctx = openBuild(owner, opts);
  const walk = { groups: [], phases: [], loops: [] };
  const ownerDir = path.resolve(owner);
  walkFolder(ctx, ownerDir, [], walk, [folderNumber(ownerDir)], null);
  // A packet with no phase folders and no loop rows shows itself as its one
  // item, read with the same phaseRecord as a phase. Its id is the folder
  // number, its title the folder name. Packets with phases or a loop do not
  // change.
  if (walk.groups.length === 0 && walk.phases.length === 0 && walk.loops.length === 0) {
    const id = folderNumber(ownerDir);
    const group = { kind: 'phase', dir: ownerDir, id, title: titleOfBuild(ctx, ownerDir), path: ctx.rel(ownerDir), items: [], chain: [id] };
    walk.groups.push(group);
    walk.phases.push({ dir: ownerDir, id, group, deciders: [], chain: [id], parts: [], agents: [], merges: [] });
  }
  for (const dir of includeDirs(opts.include, ctx.base)) {
    const includeDir = path.resolve(dir);
    walkFolder(ctx, includeDir, [], walk, [folderNumber(includeDir)], null);
  }
  return assemble(ctx, walk);
}

// ─────────────────────────────────────────────────────────────────────────────
// 9. EXPORTS
// ─────────────────────────────────────────────────────────────────────────────

module.exports = { readBoard, titleOf };
