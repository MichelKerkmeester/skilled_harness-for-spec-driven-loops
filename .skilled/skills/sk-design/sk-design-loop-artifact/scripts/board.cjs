#!/usr/bin/env node
// ───────────────────────────────────────────────────────────────────
// MODULE: Progress Board Command Line
// ───────────────────────────────────────────────────────────────────
'use strict';

// The command line of the progress board. Reads arguments, calls the modules, prints.

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const store = require('./lib/store.cjs');
const records = require('./lib/records.cjs');
const guard = require('./lib/guard.cjs');
const page = require('./lib/page.cjs');
const documents = require('./lib/documents.cjs');
const checkPage = require('./lib/check-page.cjs');

// ─────────────────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const BOARD = path.join(__dirname, 'board.cjs');
const USAGE = 'usage: node ' + path.basename(BOARD) + ' <show|published|note|story|ask|set|build|todo|check|status> --packet <dir> [options]';

// Options per command. 'value' takes one argument, 'multi' takes one and may repeat, 'flag' takes none.
const OPTIONS = {
  ask: { starting: 'value' },
  set: { answer: 'value', include: 'multi', track: 'value' },
  note: {
    item: 'value', text: 'value', title: 'value', phase: 'value',
    now: 'value', purpose: 'value',
    other: 'value', state: 'value', kind: 'value', evidence: 'value',
    ask: 'value', advice: 'value', group: 'value', answered: 'value',
    decision: 'value', found: 'value',
    change: 'value', before: 'value', after: 'value', spec: 'multi',
    file: 'value', out: 'value',
  },
  build: {},
  published: { url: 'value', version: 'value', replace: 'flag', out: 'value' },
  story: { out: 'value' },
  todo: {},
  check: {},
  status: {},
  show: { out: 'value' },
};

// ─────────────────────────────────────────────────────────────────────────────
// 3. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

// Parse the command line. Returns { error } on wrong use, else the command and its options.
function parseArgs(argv) {
  const command = argv[0];
  if (!command || !Object.hasOwn(OPTIONS, command)) return { error: USAGE };
  const spec = OPTIONS[command];
  const args = { command, include: [] };
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) return { error: USAGE };
    const key = a.slice(2);
    if (key === 'packet') {
      if (i + 1 >= argv.length || argv[i + 1].startsWith('--')) return { error: USAGE };
      args.packet = argv[++i];
      continue;
    }
    const kind = spec[key];
    if (!kind) return { error: USAGE };
    if (kind === 'flag') {
      args[key] = true;
      continue;
    }
    if (i + 1 >= argv.length || argv[i + 1].startsWith('--')) return { error: USAGE };
    const value = argv[++i];
    if (kind === 'multi') (args[key] ||= []).push(value);
    else args[key] = value;
  }
  if (!args.packet) return { error: USAGE };
  return args;
}

// The local time without seconds, as 2027-03-19T17:10.
function localTime(d) {
  const t = d || new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate()) + 'T' + pad(t.getHours()) + ':' + pad(t.getMinutes());
}

// Escape a text for an HTML attribute value.
function escapeAttr(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Put the mark of this board in the head of a finished page, after the join, so a
// page can be recognised as this board's own.
function markPage(html, key) {
  const meta = '<meta name="progress-board" content="' + escapeAttr(key) + '">';
  return html.replace('</head>', () => meta + '\n</head>');
}

// Whether the file at a page path carries the mark of this board.
function ownsPage(file, key) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    return false;
  }
  return text.includes('<meta name="progress-board" content="' + escapeAttr(key) + '">');
}

// An address as a message may show it: scheme, host and path, never a user name,
// a password or a query, because those can hold secrets. What remains must still
// pass the scan, else a placeholder stands in its place.
function safeAddress(url) {
  const text = String(url == null ? '' : url);
  const m = /^([a-z][a-z0-9+.-]*):\/\/([^\/?#\s]*)([^?#\s]*)/i.exec(text);
  const shown = m ? m[1].toLowerCase() + '://' + m[2].replace(/^[\s\S]*@/, '') + m[3] : text.replace(/[?#][\s\S]*$/, '');
  return guard.showPlace(shown, '<address>');
}

// A publishable address: https, a host, and no user name or password in it. The
// address is read with the URL class, so an invalid port or host is refused. The
// authority must stand in the text itself: the class reads https:///x as the host
// x, but no host was written.
function publishable(url) {
  const text = String(url || '');
  let u;
  try {
    u = new URL(text);
  } catch {
    return false;
  }
  if (u.protocol !== 'https:') return false;
  if (!/^https:\/\/[^/?#]/i.test(text)) return false;
  if (!u.host) return false;
  if (u.username || u.password) return false;
  return true;
}

// Pages once stood in the root of the specs folder. Those that carry the mark of
// this board go, so one board never stands in two places. Returns what stayed.
function removeOldPages(place) {
  const key = guard.boardKey(place);
  return guard.oldPages(place).filter((p) => {
    if (!ownsPage(p, key)) return false;
    store.removeFile(p);
    return fs.existsSync(p);
  });
}

// The title of the board: the notes title, else the title of the owner folder,
// read with the same function as the titles of phases.
function boardTitle(place, notes) {
  if (notes.title) return notes.title;
  return records.titleOf(place.owner);
}

// Read the data out of a finished page, the way a browser reads the const D line.
function dataOfPage(html) {
  const at = html.search(/const D\s*=\s*\{/);
  if (at < 0) return null;
  const from = html.indexOf('{', at);
  let depth = 0;
  let str = false;
  for (let i = from; i < html.length; i++) {
    const c = html[i];
    if (str) {
      if (c === '\\') i++;
      else if (c === '"') str = false;
    } else if (c === '"') str = true;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return JSON.parse(html.slice(from, i + 1));
  }
  return null;
}

// The hash of a page without its build time. It covers the design too, so a page
// drawn by an older version of this skill counts as behind.
function hashPage(html) {
  const data = dataOfPage(html);
  if (!data) return null;
  const timeless = html.replace('"at":' + JSON.stringify(data.at), () => '"at":""');
  return crypto.createHash('sha256').update(timeless).digest('hex');
}

// The paths of every group and item, so one git call answers whether they all
// stand on the pushed branch.
function boardPaths(data) {
  const paths = [];
  for (const g of data.groups) {
    paths.push(g.path);
    for (const item of g.items) paths.push(item.path);
  }
  return paths;
}

// The states of every item, counted for the state line. A state outside the five
// counts as unknown.
function stateCounts(data) {
  const counts = { total: 0, done: 0, running: 0, review: 0, open: 0, unknown: 0 };
  const known = ['done', 'running', 'review', 'open', 'unknown'];
  for (const g of data.groups) {
    for (const item of g.items) {
      counts.total += 1;
      counts[known.includes(item.state) ? item.state : 'unknown'] += 1;
    }
  }
  return counts;
}

// The trees with every file name the scan refuses left out. A strange name in a
// folder can then never stop a board, on any page. Done once per read, not per page.
function cleanTrees(trees) {
  const out = {};
  if (!trees || typeof trees !== 'object') return out;
  for (const [itemPath, tree] of Object.entries(trees)) {
    if (!tree || typeof tree !== 'object') continue;
    const files = (Array.isArray(tree.files) ? tree.files : []).filter((name) => typeof name === 'string' && guard.kindsIn(name).length === 0);
    out[itemPath] = { ...tree, files };
  }
  return out;
}

// Build the page data from the records and the notes. When pushed is given, items
// and groups whose folder is not in that set get nolink, and the base is the https
// address.
function buildPageData(place, notes, data, base, pushed) {
  const groups = data.groups.map((g) => {
    const group = { id: g.id, title: g.title, path: g.path, items: g.items.map((i) => ({ ...i })) };
    if (pushed) {
      if (!pushed.has(g.path)) group.nolink = true;
      for (const item of group.items) {
        if (!pushed.has(item.path)) item.nolink = true;
      }
    }
    return group;
  });
  const out = {
    title: boardTitle(place, notes),
    purpose: notes.purpose || '',
    now: notes.now || '',
    at: localTime(),
    kind: data.kind,
    groups,
    events: data.events || [],
    other: notes.other || [],
    need: notes.need || [],
    made: notes.made || [],
    found: notes.found || [],
    changes: notes.changes || [],
    // The file trees of the items, with the names the scan refuses already left out.
    trees: data.trees && typeof data.trees === 'object' ? data.trees : {},
  };
  if (base) out.base = base;
  return out;
}

// A board with --out keeps its answer and notes beside its page, so the packet
// stays untouched. Until something is stored there, those of the packet hold.
const homeOf = (place) => place.out || place.owner;
const readAnswer = (place) => store.readAnswer(homeOf(place)) || store.readAnswer(place.owner);
const readNotes = (place) => store.readNotes(homeOf(place)) || store.readNotes(place.owner) || store.emptyNotes();

// The command that repairs a fault. It names the out folder when the call had one.
function repair(command, target) {
  const place = typeof target === 'string' ? { packet: target } : target;
  const out = place.out && !command.includes('--out') ? ' --out ' + store.showText(place.out, '<dir>') : '';
  return store.repair(command + out, place.packet);
}

// Read the answer and the notes, and read the board afresh. Every stored include
// is checked again at the read.
function readBoard(place) {
  const answer = readAnswer(place);
  const notes = readNotes(place);
  const include = store.checkedInclude(place, answer);
  const data = records.readBoard(place.owner, { notes, include, repoRoot: place.repoRoot });
  // The file names the scan refuses are left out of the trees once per read, so a
  // strange name cannot stop a board on any page.
  data.trees = cleanTrees(data.trees);
  return { answer, notes, data };
}

// The entries that need a note or evidence but have none. An item never owes a
// written note: its note falls back to the description of its spec. Other work
// is named by its position, never by its title.
function missingNotes(notes) {
  const missing = [];
  const other = Array.isArray(notes.other) ? notes.other : [];
  other.forEach((o, i) => {
    if (!o || typeof o !== 'object') return;
    if (!(o.note || '').trim()) missing.push({ pos: i + 1, why: 'note' });
    else if (o.state === 'done' && !(o.evidence || '').trim()) missing.push({ pos: i + 1, why: 'evidence' });
  });
  return missing;
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. COMMANDS
// ─────────────────────────────────────────────────────────────────────────────

function cmdAsk(args, place) {
  const starting = args.starting;
  if (starting && !['loop', 'parent-goal', 'request'].includes(starting)) {
    throw store.refusal(2, 'ask takes --starting loop, parent-goal or request; run ' + repair('ask --starting loop', args.packet));
  }
  const { ask, reason } = place ? store.shouldAsk(place, { starting }) : store.askBeforePacket(args.packet, { starting });
  console.log('ask: ' + ask);
  console.log('reason: ' + reason);
  // A session words the question itself unless the words stand in what it reads right before asking.
  if (ask) {
    console.log('question: Do you want a loop progress artifact for this work?');
    console.log('choices: Live page and local files | Local files only | No board');
    console.log('Ask exactly this question with exactly these choices, in no other words. Only a typed /design:board needs no question.');
  }
}

// Resolve an include folder to a path relative to the repository. The shared check
// in the store holds the boundary: the real path lies inside the repository and
// inside the specs root of this board.
function resolveInclude(place, dir) {
  let abs = path.resolve(process.cwd(), dir);
  if (!fs.existsSync(abs) && place.repoRoot) abs = path.resolve(place.repoRoot, dir);
  const real = store.checkInclude(place, abs, 2, dir);
  return path.relative(fs.realpathSync(place.repoRoot), real).split(path.sep).join('/');
}

function cmdSet(args, place) {
  const answer = args.answer;
  if (!answer || !['live', 'local', 'none'].includes(answer)) {
    throw store.refusal(2, 'set needs --answer live, local or none; run ' + repair('set --answer local', place));
  }
  if (args.track && args.track !== 'yes' && args.track !== 'no') {
    throw store.refusal(2, 'set --track takes yes or no; run ' + repair('set --answer ' + answer + ' --track yes', place));
  }
  const release = store.takeLock(place.owner);
  try {
    setLocked(args, place, answer);
  } finally {
    release();
  }
}

// The set command under the lock, between reading the old answer and writing the new.
function setLocked(args, place, answer) {
  const existing = store.readAnswer(place.owner) || {};
  // A second set keeps address, theme and include unless new values are given.
  let include = existing.include || [];
  if (args.include.length) include = args.include.map((dir) => resolveInclude(place, dir));
  const board = {
    answer,
    at: new Date().toISOString(),
    url: existing.url || null,
    include,
    // Track counts as true only when it is the boolean true, never a truthy string
    track: args.track ? args.track === 'yes' : existing.track === true,
    theme: existing.theme || {},
  };
  store.writeAnswer(place.owner, board);
  if (answer === 'none') {
    // Remove the built pages of this board, keep the notes. A file that does not
    // carry this board's mark is left where it is and said so. A page that could
    // not be removed is reported, and the command refuses.
    const key = guard.boardKey(place);
    const names = guard.pageNames(place);
    const failed = [];
    for (const [tab, p] of Object.entries(names)) {
      if (!p || !fs.existsSync(p)) continue;
      if (!ownsPage(p, key)) {
        console.error('kept ' + store.showText(p, 'the ' + tab + ' page') + ': it does not carry the mark of this board');
        continue;
      }
      try {
        fs.unlinkSync(p);
      } catch {
        failed.push('could not remove ' + store.showText(p, 'the ' + tab + ' page') + '; remove it by hand and run ' + repair('set --answer none', place) + ' again');
      }
    }
    failed.push(...removeOldPages(place).map((p) => 'could not remove ' + store.showText(p, 'an old page') + '; remove it by hand and run ' + repair('set --answer none', place) + ' again'));
    if (failed.length) throw store.refusal(1, failed.join('\n'));
    console.log('board: none');
    return;
  }
  // Live and local create the notes file when missing. The ignore lines are added
  // unless the operator tracks the pages, because tracked pages must stay visible.
  if (!fs.existsSync(path.join(place.owner, 'board-notes.json'))) {
    store.writeNotes(place.owner, store.emptyNotes());
  }
  if (!board.track) store.addIgnoreLines(place);
  console.log('board: ' + answer);
}

// Show without --out is the yes for the packet: without an answer, or with a stored
// none, the answer becomes live. A stored local stays, because its owner chose that
// nothing goes online. What was stored beside the answer stays, and the notes file
// and the ignore lines are written the way set writes them for a live answer.
function storeLive(place, existing) {
  if (existing && (existing.answer === 'live' || existing.answer === 'local')) return existing;
  const board = {
    answer: 'live',
    at: new Date().toISOString(),
    url: (existing && existing.url) || null,
    include: (existing && existing.include) || [],
    track: Boolean(existing && existing.track === true),
    theme: (existing && existing.theme) || {},
  };
  store.writeAnswer(place.owner, board);
  if (!fs.existsSync(path.join(place.owner, 'board-notes.json'))) {
    store.writeNotes(place.owner, store.emptyNotes());
  }
  if (!board.track) store.addIgnoreLines(place);
  return board;
}

// The options each form of note accepts. One form per call: a second form, or an
// option that does not belong to the form, is wrong use and never silently dropped.
const NOTE_FORMS = {
  item: ['item', 'text', 'title', 'phase'],
  now: ['now'],
  purpose: ['purpose'],
  title: ['title'],
  other: ['other', 'state', 'text', 'kind', 'evidence'],
  ask: ['ask', 'text', 'advice', 'group'],
  answered: ['answered'],
  decision: ['decision', 'text', 'group'],
  found: ['found', 'text'],
  change: ['change', 'before', 'text', 'after', 'spec'],
  file: ['file'],
};

const CHANGE_NOTE = 'note --change <title> --before <text> --text <what changed> --after <text> --spec <id>';

const FILE_NOTE = 'note --file -';

// What a notes file may hold: the texts, and per list the fields an entry needs and may have.
const FILE_TEXTS = ['title', 'purpose', 'now'];
const FILE_LISTS = {
  changes: [['title', 'before', 'change', 'after'], ['specs']],
  need: [['title', 'detail'], ['advice', 'group']],
  made: [['title', 'detail'], ['group', 'at']],
  found: [['title', 'detail'], []],
  other: [['title', 'state', 'note'], ['kind', 'evidence', 'at']],
};

// Read a notes file, or the standard input for -. Every fault is refused by its
// place and never by its text, and nothing is stored while one stands.
function readNotesFile(file, place) {
  const fail = (why) => {
    throw store.refusal(1, 'the notes ' + why + '; correct them and run ' + repair(FILE_NOTE, place) + ' again');
  };
  let given;
  try {
    given = JSON.parse(fs.readFileSync(file === '-' ? 0 : file, 'utf8'));
  } catch {
    fail('are not a readable JSON file');
  }
  if (!given || typeof given !== 'object' || Array.isArray(given)) fail('are not one JSON object');
  const filled = (value) => typeof value === 'string' && value.trim() !== '';
  for (const [key, value] of Object.entries(given)) {
    if (FILE_TEXTS.includes(key)) {
      if (!filled(value)) fail('hold ' + key + ' without a text');
      continue;
    }
    if (!Object.hasOwn(FILE_LISTS, key)) fail('may hold only ' + FILE_TEXTS.concat(Object.keys(FILE_LISTS)).join(', '));
    if (!Array.isArray(value)) fail('hold ' + key + ' that is not a list');
    const [needs, may] = FILE_LISTS[key];
    value.forEach((entry, i) => {
      const where = key + ' ' + (i + 1);
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) fail('hold ' + where + ' that is not an object');
      const hole = needs.find((field) => !filled(entry[field]));
      if (hole) fail('hold ' + where + ' without ' + hole);
      if (Object.keys(entry).some((field) => !needs.includes(field) && !may.includes(field))) fail('hold ' + where + ' with a field other than ' + needs.concat(may).join(', '));
      if (entry.specs !== undefined && !(Array.isArray(entry.specs) && entry.specs.every(filled))) fail('hold ' + where + ' with specs that are not a list of ids');
      if (key === 'other' && !['open', 'running', 'review', 'done'].includes(entry.state)) fail('hold ' + where + ' with a state other than open, running, review or done');
    });
  }
  return given;
}

// The form of a note call, or a wrong-use message. The primary option chooses the
// form; --title stands alone or modifies --item.
function noteForm(args) {
  const primary = ['item', 'now', 'purpose', 'other', 'ask', 'answered', 'decision', 'found', 'change', 'file'].filter((k) => args[k] !== undefined);
  if (primary.length > 1) return { error: 'note takes one form per call, not --' + primary.join(' --') };
  const form = primary[0] || (args.title !== undefined ? 'title' : null);
  if (!form) return { form: null };
  for (const key of Object.keys(args)) {
    if (['command', 'packet', 'include', 'out'].includes(key)) continue;
    if (args[key] === undefined) continue;
    if (!NOTE_FORMS[form].includes(key)) return { error: 'note --' + key + ' does not belong to the --' + form + ' form' };
  }
  return { form };
}

function cmdNote(args, place) {
  // One form per call, and every text non-empty, checked before anything is read or locked.
  const form = noteForm(args);
  if (form.error) {
    throw store.refusal(2, form.error + '; run ' + repair('note --now <text>', place));
  }
  // Every text option must hold more than space, in every form of note. A title or
  // another free text never stands in a message, so the repair commands use placeholders.
  const NOTE_TEXT = {
    text: 'note --item <id> --text <text>',
    title: 'note --title <text>',
    phase: 'note --item <id> --text <text> --phase <folder>',
    now: 'note --now <text>',
    purpose: 'note --purpose <text>',
    other: 'note --other <title> --state running --text <text>',
    kind: 'note --other <title> --state running --text <text> --kind <text>',
    ask: 'note --ask <title> --text <text>',
    advice: 'note --ask <title> --text <text> --advice <text>',
    group: 'note --ask <title> --text <text> --group <text>',
    answered: 'note --answered <title>',
    decision: 'note --decision <title> --text <text>',
    found: 'note --found <title> --text <text>',
    change: CHANGE_NOTE,
    before: CHANGE_NOTE,
    after: CHANGE_NOTE,
    file: FILE_NOTE,
  };
  for (const [key, example] of Object.entries(NOTE_TEXT)) {
    if (args[key] !== undefined && !String(args[key]).trim()) {
      throw store.refusal(2, 'note --' + key + ' needs a non-empty text; run ' + repair(example, place));
    }
  }
  // The input is read before the lock, so a slow sender never holds the board.
  const given = args.file === undefined ? null : readNotesFile(args.file, place);
  if (place.out) makeOut(place);
  const release = store.takeLock(homeOf(place));
  try {
    noteLocked(args, place, given);
  } finally {
    release();
  }
}

// A list entry is replaced by the entry with the same title, so a second note
// for the same work stands once.
function replaceByTitle(list, entry) {
  return (Array.isArray(list) ? list : []).filter((e) => e && e.title !== entry.title).concat([entry]);
}

// Refuses an id that is not on the board and names the ones that come close.
function checkItem(data, id, repairText) {
  const ids = data.groups.flatMap((g) => g.items.map((item) => item.id));
  if (ids.includes(id)) return;
  // A folder number in front or an area behind is what a short id leaves out.
  const near = ids.filter((known) => ('/' + known + '/').includes('/' + id + '/'));
  const hint = near.length ? '; did you mean ' + near.map((known) => store.showText(known, '<id>')).join(', ') + '?' : '';
  throw store.refusal(1, 'item ' + store.showText(id, '<id>') + ' does not exist on this board' + hint + '; ' + repairText);
}

// The note command under the lock, between reading the notes and writing them.
function noteLocked(args, place, given) {
  const notes = readNotes(place);
  const answer = readAnswer(place);
  const include = store.checkedInclude(place, answer);
  const save = () => store.writeNotes(homeOf(place), notes);
  const readRecords = () => records.readBoard(place.owner, { notes, include, repoRoot: place.repoRoot });

  // --file <path or ->: every part the file names takes the place of the stored one
  if (given) {
    const specs = (given.changes || []).flatMap((c) => c.specs || []);
    if (specs.length) {
      const data = readRecords();
      for (const id of specs) checkItem(data, id, 'name a real one and run ' + repair(FILE_NOTE, place) + ' again');
    }
    const at = localTime();
    Object.assign(notes, given);
    if (given.changes) notes.changes = given.changes.map((c) => ({ ...c, specs: c.specs || [] }));
    for (const key of ['made', 'other']) if (given[key]) notes[key] = given[key].map((e) => ({ at, ...e }));
    save();
    console.log('note: ' + Object.keys(given).join(', '));
    return;
  }

  // --item <id> --text <text> [--title <text>] [--phase <folder>]
  if (args.item !== undefined) {
    const text = args.text;
    if (text === undefined || !text.trim()) {
      throw store.refusal(2, 'note --item needs a non-empty --text; run ' + repair('note --item <id> --text <text>', place));
    }
    const data = readRecords();
    checkItem(data, args.item, 'write a note for a real item with ' + repair('note --item <id> --text <text>', place));
    // A tie to a phase that does not exist would hold nothing back, so a typo is refused.
    const phase = args.phase === undefined ? null : args.phase.trim();
    if (phase && !data.phases.some((known) => known.id === phase || known.name === phase)) {
      throw store.refusal(1, 'phase ' + store.showText(phase, '<folder>') + ' does not exist on this board; name its folder in ' + repair('note --item <id> --text <text> --phase <folder>', place));
    }
    const prev = notes.items[args.item] || {};
    notes.items[args.item] = {
      note: text,
      title: args.title !== undefined ? args.title : prev.title || null,
      phase: args.phase !== undefined ? args.phase : prev.phase || null,
    };
    save();
    console.log('note: ' + guard.showPlace(args.item, '<id>'));
    return;
  }

  // --now <text>, --purpose <text>, --title <text> alone
  for (const key of ['now', 'purpose', 'title']) {
    if (args[key] === undefined) continue;
    notes[key] = args[key];
    save();
    console.log('note: ' + key);
    return;
  }

  // --other <title> --state <state> --text <text> [--kind <text>] [--evidence <text>]
  if (args.other !== undefined) {
    const title = args.other;
    const state = args.state;
    const text = args.text;
    if (!state || !['open', 'running', 'review', 'done'].includes(state)) {
      throw store.refusal(2, 'note --other needs --state open, running, review or done; run ' + repair('note --other <title> --state running --text <text>', place));
    }
    if (text === undefined || !text.trim()) {
      throw store.refusal(2, 'note --other needs a non-empty --text; run ' + repair('note --other <title> --state ' + state + ' --text <text>', place));
    }
    // Space alone counts as empty: evidence of only space is no evidence.
    const evidence = args.evidence && args.evidence.trim() ? args.evidence : null;
    if (state === 'done' && !evidence) {
      throw store.refusal(1, 'other work is done without evidence; add --evidence <text> to ' + repair('note --other <title> --state done --text <text> --evidence <text>', place));
    }
    const entry = { title, kind: args.kind || null, state, note: text, evidence, at: localTime() };
    notes.other = replaceByTitle(notes.other, entry);
    save();
    console.log('note: other');
    return;
  }

  // --ask <title> --text <text> [--advice <text>] [--group <text>]
  if (args.ask !== undefined) {
    const title = args.ask;
    const text = args.text;
    if (text === undefined || !text.trim()) {
      throw store.refusal(2, 'note --ask needs a non-empty --text; run ' + repair('note --ask <title> --text <text>', place));
    }
    const entry = { title, group: args.group || null, detail: text, advice: args.advice || null };
    notes.need = replaceByTitle(notes.need, entry);
    save();
    console.log('note: ask');
    return;
  }

  // --answered <title>
  if (args.answered !== undefined) {
    const title = args.answered;
    notes.need = (notes.need || []).filter((e) => e.title !== title);
    save();
    console.log('note: answered');
    return;
  }

  // --decision <title> --text <text> [--group <text>]
  if (args.decision !== undefined) {
    const title = args.decision;
    const text = args.text;
    if (text === undefined || !text.trim()) {
      throw store.refusal(2, 'note --decision needs a non-empty --text; run ' + repair('note --decision <title> --text <text>', place));
    }
    const entry = { group: args.group || null, title, detail: text, at: localTime() };
    notes.made = replaceByTitle(notes.made, entry);
    save();
    console.log('note: decision');
    return;
  }

  // --found <title> --text <text>
  if (args.found !== undefined) {
    const title = args.found;
    const text = args.text;
    if (text === undefined || !text.trim()) {
      throw store.refusal(2, 'note --found needs a non-empty --text; run ' + repair('note --found <title> --text <text>', place));
    }
    const entry = { title, detail: text };
    notes.found = replaceByTitle(notes.found, entry);
    save();
    console.log('note: found');
    return;
  }

  // --change <title> --before <text> --text <what changed> --after <text> [--spec <id>]...
  if (args.change !== undefined) {
    // One text missing leaves a hole in the story, so all three are asked for.
    if ([args.before, args.text, args.after].some((t) => t === undefined)) {
      throw store.refusal(2, 'note --change needs --before, --text and --after; run ' + repair(CHANGE_NOTE, place));
    }
    if (args.spec) {
      const data = readRecords();
      for (const id of args.spec) checkItem(data, id, 'name a real one in ' + repair(CHANGE_NOTE, place));
    }
    // A topic keeps its place when it is written again, because the page tells them in order.
    const at = notes.changes.findIndex((c) => c.title === args.change);
    const specs = args.spec || (at < 0 ? [] : notes.changes[at].specs || []);
    const entry = { title: args.change, before: args.before, change: args.text, after: args.after, specs };
    if (at < 0) notes.changes.push(entry);
    else notes.changes[at] = entry;
    save();
    console.log('note: change');
    return;
  }

  throw store.refusal(2, 'note needs one of --item, --now, --purpose, --title, --other, --ask, --answered, --decision, --found, --change or --file; run ' + repair('note --now <text>', place));
}

// The command that repairs a scan fault, by the kind of place the fault names.
// Free texts stand as placeholders, so the command never repeats what was found.
function scanRepair(where, packet) {
  const head = String(where).split(' ')[0];
  const command = {
    item: 'note --item <id> --text <text>',
    group: 'build',
    other: 'note --other <title> --state <state> --text <text>',
    question: 'note --ask <title> --text <text>',
    decision: 'note --decision <title> --text <text>',
    finding: 'note --found <title> --text <text>',
    change: CHANGE_NOTE,
    page: 'build',
    title: 'note --title <text>',
    purpose: 'note --purpose <text>',
    now: 'note --now <text>',
  }[head];
  return repair(command || 'build', packet);
}

// A page target may be replaced only when it is absent or carries the mark of this
// board. Called once for every target before anything is renamed.
function checkTarget(t, key, repairCmd) {
  if (!fs.existsSync(t.path)) return;
  let stat;
  try {
    stat = fs.statSync(t.path);
  } catch {
    throw store.refusal(1, 'the page path ' + store.showText(t.path, 'the ' + t.name + ' page') + ' cannot be read; move it away and run ' + repairCmd + ' again');
  }
  if (!stat.isFile()) {
    throw store.refusal(1, 'the page path ' + store.showText(t.path, 'the ' + t.name + ' page') + ' is not a file; move it away and run ' + repairCmd + ' again');
  }
  if (!ownsPage(t.path, key)) {
    throw store.refusal(1, store.showText(t.path, 'the ' + t.name + ' page') + ' is not a page of this board; move it away and run ' + repairCmd + ' again');
  }
}

// A temporary page that a killed build left behind is removed by the next build
// of the same board. Only the temporary names of this board's own pages match.
function removeStaleTemps(paths) {
  const byDir = new Map();
  for (const p of paths) {
    const dir = path.dirname(p);
    if (!byDir.has(dir)) byDir.set(dir, []);
    byDir.get(dir).push(path.basename(p));
  }
  for (const [dir, bases] of byDir) {
    let entries;
    try {
      entries = fs.readdirSync(dir);
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (bases.some((base) => entry.startsWith(base + '.tmp-') && /\.tmp-\d+$/.test(entry))) store.removeFile(path.join(dir, entry));
    }
  }
}

// The faults of the notes, each with the command that repairs it. Other work
// without a note stops a build, whatever its state, and done other work without
// evidence. An item is never stopped for a missing note, because its note falls
// back to the description of its spec.
function noteFaults(place, notes) {
  return missingNotes(notes).map((m) =>
    m.why === 'evidence'
      ? 'other work ' + m.pos + ' is done without evidence; add it with ' + repair('note --other <title> --state done --text <text> --evidence <text>', place)
      : 'other work ' + m.pos + ' has no note; write one with ' + repair('note --other <title> --state <state> --text <text>', place)
  );
}

// The faults of a stored theme, each with its repair. The theme may only set
// tokens that exist, to plain colours.
function themeFaults(place, answer) {
  return guard
    .checkTheme((answer && answer.theme) || {}, page.tokenNames())
    .map((f) => f + '; repair the theme in ' + store.showText(path.join(place.owner, 'board.json'), 'board.json') + ' by hand and run ' + repair('build', place) + ' again');
}

// The faults of the scan over the page data and the finished pages, each with its
// repair. The scan runs before anything is written.
function scanFaults(place, pages) {
  const faults = [];
  for (const p of pages) faults.push(...guard.scan(p.data, place));
  for (const p of pages) faults.push(...guard.scanPage(p.html, p.name));
  return faults.map((f) => f + '; repair it with ' + scanRepair(f, place));
}

// The pages git would track among the pages and the notes, each with its repair.
// Git must ignore them, unless track is the boolean true.
function gitFaults(place, answer, pages) {
  if (!place.repoRoot || answer.track === true) return [];
  const files = pages.map((p) => ({ path: p.path, role: 'the ' + p.name + ' page' })).concat([{ path: path.join(place.owner, 'board-notes.json'), role: 'the notes file' }]);
  const tracked = guard.ignoredByGit(place, files.map((f) => f.path));
  return tracked.map((f) => {
    const role = (files.find((x) => x.path === f) || {}).role || 'that file';
    return 'git would track ' + store.showText(f, role) + '; ignore it with ' + repair('set --answer ' + answer.answer, place) + ' or allow it with --track yes';
  });
}

// The pages a build writes, joined in memory, each with the mark of this board in
// its head. With out given, one page stands in that folder with the links the live
// page would have, because an out page is meant to go online. One git call answers
// for every folder whether it stands on the pushed branch.
function joinPages(place, answer, notes, data, out) {
  const key = guard.boardKey(place);
  const theme = answer ? answer.theme : undefined;
  if (out) {
    const link = guard.linkBase(place);
    const liveData = buildPageData(place, notes, data, link.base, link.pushed(boardPaths(data)));
    const target = path.join(out, 'board.html');
    return [{ path: target, html: markPage(page.joinPage(liveData, 'overview', { theme }), key), name: 'live', data: liveData }];
  }
  const names = guard.pageNames(place);
  const localData = buildPageData(place, notes, data, guard.localBase(place), null);
  const pages = [{ path: names.overview, html: markPage(page.joinPage(localData, 'overview', { theme }), key), name: 'overview', data: localData }];
  if (answer.answer === 'live') {
    const link = guard.linkBase(place);
    const liveData = buildPageData(place, notes, data, link.base, link.pushed(boardPaths(data)));
    pages.push({ path: names.live, html: markPage(page.joinPage(liveData, 'overview', { theme }), key), name: 'live', data: liveData });
  }
  return pages;
}

// The texts of the documents go into the local page only, and never into a page
// meant for git. A live page and an out page hold no text. Called after the scan
// and right before the write, so a home path in a document can never stop a board.
function addDocs(pages, place, answer, data) {
  if (!answer || answer.track === true) return;
  const local = pages.find((p) => p.name === 'overview');
  if (!local) return;
  const root = place.repoRoot || path.dirname(place.specsRoot);
  local.html = page.withDocs(local.html, documents.readDocuments(data.trees, root));
}

// Write every page through a temporary file beside its target and rename it over,
// so a refused or broken write keeps the old pages. A temporary page a killed
// build left behind goes first, and every target is looked at once before
// anything is renamed.
function writePages(pages, key, repairCmd, stalePaths) {
  removeStaleTemps(stalePaths);
  const temps = [];
  try {
    for (const p of pages) temps.push(store.writeTemp(p.path, p.html));
    for (const p of pages) checkTarget(p, key, repairCmd);
    pages.forEach((p, i) => store.renameTemp(temps[i], p.path));
  } catch (e) {
    for (const temp of temps) store.removeFile(temp);
    if (store.isRefusal(e)) throw e;
    throw store.refusal(1, 'the pages could not be written; run ' + repairCmd + ' again');
  }
}

// The local page as a line names it, relative to the repository when there is one.
function localPage(place) {
  const file = guard.pageNames(place).overview;
  return place.repoRoot ? path.relative(place.repoRoot, file).split(path.sep).join('/') : file;
}

function cmdBuild(args, place) {
  // The answer is read first: without a stored live or local, build prints
  // board: none and exits 0 before it reads the notes or anything else.
  const answer = store.readAnswer(place.owner);
  if (!answer || (answer.answer !== 'live' && answer.answer !== 'local')) {
    console.log('board: none');
    return;
  }
  const { notes, data } = readBoard(place);

  // Step 1: the notes and the theme are checked before anything is joined.
  const missing = noteFaults(place, notes);
  if (missing.length) {
    for (const f of missing) console.error(f);
    process.exit(1);
  }
  const theme = themeFaults(place, answer);
  if (theme.length) {
    for (const f of theme) console.error(f);
    process.exit(1);
  }

  // Step 2: the pages are joined in memory and the scan runs over the data and
  // the finished pages before anything is written.
  const pages = joinPages(place, answer, notes, data, null);
  const faults = scanFaults(place, pages);
  if (faults.length) {
    for (const f of faults) console.error(f);
    process.exit(1);
  }

  // Step 3: git must ignore the pages and the notes, unless track is the boolean true.
  // A board from before the pages moved, or in a fresh clone, still lacks its lines.
  if (answer.track !== true) store.addIgnoreLines(place);
  const tracked = gitFaults(place, answer, pages);
  if (tracked.length) {
    for (const f of tracked) console.error(f);
    process.exit(1);
  }

  // Step 4: the texts go into the local page, after the scan and right before the write.
  addDocs(pages, place, answer, data);

  // Step 5: the pages are written where they stand.
  const names = guard.pageNames(place);
  writePages(pages, guard.boardKey(place), repair('build', place), Object.values(names));
  removeOldPages(place);

  // Print the summary. The live page has its own second line.
  const allItems = data.groups.flatMap((g) => g.items);
  const done = allItems.filter((i) => i.state === 'done').length;
  console.log('board: ' + done + ' of ' + allItems.length + ' done, page ' + localPage(place));
  if (pages.some((p) => p.name === 'live')) {
    console.log('publish: ' + names.live + (answer.url ? ' ' + safeAddress(answer.url) : ''));
  }
}

// The folder of --out, made when it is missing.
function makeOut(place) {
  try {
    fs.mkdirSync(place.out, { recursive: true });
  } catch {
    throw store.refusal(1, 'the out folder ' + store.showText(place.out, '<dir>') + ' cannot be created; pass a writable folder with ' + repair('show --out <dir>', place));
  }
}

// Show reads, checks and builds, and prints the few lines an agent needs to put
// the page online. With --out the one page stands in that folder and nothing in
// the packet changes; without it a packet that has no yes yet gets the answer live
// and the build runs as today. It asks nothing.
function cmdShow(args, place) {
  const out = place.out;
  if (!out) {
    // The typed show is the yes for the packet, so the answer is stored first.
    const release = store.takeLock(place.owner);
    try {
      storeLive(place, store.readAnswer(place.owner));
    } finally {
      release();
    }
  }
  const { answer, notes, data } = readBoard(place);
  const pages = joinPages(place, answer, notes, data, out);

  // Every check of a build runs here too. A problem is one line with its repair.
  const problems = noteFaults(place, notes).concat(themeFaults(place, answer), scanFaults(place, pages));
  if (!out) {
    if (answer.track !== true) store.addIgnoreLines(place);
    problems.push(...gitFaults(place, answer, pages));
  }
  if (problems.length) {
    for (const p of problems) console.error('problem: ' + p);
    process.exit(1);
  }

  if (out) makeOut(place);
  // The texts go into the local page, after the scan and right before the write.
  addDocs(pages, place, answer, data);
  writePages(
    pages,
    guard.boardKey(place),
    repair(out ? 'show --out <dir>' : 'show', place),
    out ? pages.map((p) => p.path) : Object.values(guard.pageNames(place))
  );
  if (!out) removeOldPages(place);

  // The answer holds only what the next step needs: a current page needs no path.
  const shown = out ? pages[0] : pages.find((p) => p.name === 'live') || pages[0];
  const staysLocal = !out && answer.answer === 'local';
  const counts = stateCounts(data);
  const url = answer && answer.url && !staysLocal ? safeAddress(answer.url) : 'none';
  const current = url !== 'none' && hashPage(shown.html) === notes.published.hash;
  let next = 'Publish the page as a new version of the live artifact, then run: ' + repair('published --version <new version>', place);
  if (current) next = 'The live page is current. Publish nothing.';
  else if (staysLocal) next = 'This board stays local, so give the path of the page. Only when its owner wants it online, run ' + repair('set --answer live', place) + ' and show again.';
  else if (url === 'none') next = 'Publish the page as a new private artifact under this title, then run: ' + repair('published --url <address> --version <version>', place);
  if (!current) {
    console.log('page: ' + shown.path);
    console.log('title: ' + boardTitle(place, notes));
  }
  // A runtime without an artifact tool opens the local page, so it is named too.
  if (!out && shown.name === 'live') console.log('local: ' + localPage(place));
  console.log('live: ' + url);
  if (!current && url !== 'none' && notes.published.version) console.log('version: ' + notes.published.version);
  console.log('state: ' + counts.total + ' items, ' + counts.done + ' done, ' + counts.running + ' running, ' + counts.review + ' review, ' + counts.open + ' open, ' + counts.unknown + ' unknown');
  console.log('next: ' + next);
}

// Story prints what an agent needs to write the before and after, so it opens no
// spec: the topics that stand, then the done items no topic names, newest first.
const STORY_ITEMS = 40;

function cmdStory(args, place) {
  const { notes, data } = readBoard(place);
  const told = new Set(notes.changes.flatMap((c) => c.specs || []));
  const open = data.groups
    .flatMap((g) => g.items)
    .filter((i) => i.state === 'done' && !told.has(i.id))
    .sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
  console.log('topics: ' + (notes.changes.map((c) => guard.showPlace(c.title, '<title>')).join(' | ') || 'none'));
  for (const i of open.slice(0, STORY_ITEMS)) console.log(guard.showPlace(i.id + ': ' + (i.note || i.label || i.title), i.id));
  if (open.length > STORY_ITEMS) console.log('and ' + (open.length - STORY_ITEMS) + ' older items');
  console.log(
    'next: ' +
      (open.length
        ? 'Write three to seven topics a user would notice, one to three short plain sentences per text, and only what is true. The list replaces the stored topics. Send {"changes":[{"title":"","before":"","change":"","after":"","specs":["<id>"]}]} to ' + repair(FILE_NOTE, place)
        : 'Every done item stands in a topic. Write nothing.')
  );
}

function cmdPublished(args, place) {
  // An update goes to the stored address, so only the first publish has to name it.
  const url = args.url || (readAnswer(place) || {}).url;
  if (!url) {
    throw store.refusal(2, 'published needs --url <https address>; run ' + repair('published --url <https address>', place));
  }
  if (!publishable(url)) {
    throw store.refusal(2, 'published --url takes an https address with a host and without credentials; run ' + repair('published --url https://example.com/page', place));
  }
  if (args.version !== undefined && !/^[\w.-]{1,80}$/.test(args.version)) {
    throw store.refusal(2, 'published --version takes the version id the artifact tool gave; run ' + repair('published --version <version>', place));
  }
  // The address is stored in a file git tracks, so it passes the same scan as every text.
  const kinds = guard.kindsIn(url);
  // A bare `key` is a plain word in a text, but in a query it carries a credential.
  if ([...new URL(url).searchParams.keys()].some((name) => /^key$/i.test(name))) kinds.push('a key in the query');
  if (kinds.length) {
    throw store.refusal(1, 'the address holds what may not be stored: ' + kinds.join(', ') + '; run ' + repair('published --url <https address>', place) + ' with the plain address of the page');
  }
  const home = homeOf(place);
  if (!fs.existsSync(home)) {
    throw store.refusal(1, 'no page stands in the out folder; build one with ' + repair('show', place));
  }
  const release = store.takeLock(home);
  try {
    publishedLocked(args, place, url);
  } finally {
    release();
  }
}

// The published command under the lock. Everything is read and checked before
// anything is written, so a refusal keeps the old address and the old notes.
function publishedLocked(args, place, url) {
  const answer = readAnswer(place) || {};
  // A board keeps one address. A second address that differs is refused unless --replace is given.
  // The addresses are shown without user name, password or query.
  if (answer.url && answer.url !== url && !args.replace) {
    throw store.refusal(1, 'the board keeps one address ' + store.quote(safeAddress(answer.url)) + ', not ' + store.quote(safeAddress(url)) + '; replace it with ' + repair('published --url <https address> --replace', place));
  }
  // The hash is of the live page that stands on the disk, because that is what was published.
  const livePage = place.out ? path.join(place.out, 'board.html') : guard.pageNames(place).live;
  if (!livePage || !fs.existsSync(livePage)) {
    throw store.refusal(1, 'no live page stands on the disk; build one with ' + repair('build', place));
  }
  const hash = hashPage(fs.readFileSync(livePage, 'utf8'));
  if (!hash) {
    throw store.refusal(1, 'the live page at ' + store.showText(livePage, 'its path') + ' holds no data; build it again with ' + repair('build', place));
  }
  const notes = readNotes(place);
  const updated = { ...notes, published: { version: args.version || null, hash } };
  try {
    store.writeNotes(homeOf(place), updated);
    store.writeAnswer(homeOf(place), { answer: 'live', ...answer, url, at: new Date().toISOString() });
  } catch (e) {
    if (store.isRefusal(e)) throw e;
    throw store.refusal(1, 'the publication could not be stored; run ' + repair('published --url <https address> --replace', place) + ' again');
  }
  console.log('published: ' + safeAddress(url));
}

function cmdTodo(args, place) {
  // The same lines a build refuses on. An item never owes a note, so only other work is named.
  const { notes } = readBoard(place);
  const faults = noteFaults(place, notes);
  console.log(faults.length ? faults.join('\n') : 'nothing to write');
}

async function cmdCheck(args, place) {
  const names = guard.pageNames(place);
  const files = Object.values(names).filter((p) => p && fs.existsSync(p));
  if (!files.length) {
    console.error('not checked: no pages are built; build them with ' + repair('build', place));
    process.exit(2);
  }
  const result = await checkPage.checkPages(files);
  if (result.missing) {
    console.error('not checked: ' + result.missing);
    process.exit(2);
  }
  if (result.faults && result.faults.length) {
    for (const f of result.faults) console.error(f);
    process.exit(1);
  }
  console.log('check: ok');
}

function cmdStatus(args, place) {
  const { answer, notes, data } = readBoard(place);
  const answerText = answer ? answer.answer : 'none';
  // Count the states of every item.
  const counts = { done: 0, review: 0, running: 0, open: 0, unknown: 0 };
  for (const g of data.groups) {
    for (const item of g.items) {
      const state = Object.hasOwn(counts, item.state) ? item.state : 'unknown';
      counts[state] += 1;
    }
  }
  console.log('board: ' + answerText + ', ' + counts.done + ' done, ' + counts.review + ' in review, ' + counts.running + ' running, ' + counts.open + ' open, ' + counts.unknown + ' unknown');
  console.log('page: ' + (fs.existsSync(guard.pageNames(place).overview) ? localPage(place) : 'none'));
  console.log('address: ' + (answer && answer.url ? safeAddress(answer.url) : 'none'));
  // Compare the hash of the live data with the hash that published stored.
  if (!notes.published || !notes.published.hash) {
    console.log('live page: none');
    return;
  }
  const [live] = joinPages(place, answer, notes, data, place.owner);
  const hash = hashPage(live.html);
  console.log('live page: ' + (hash === notes.published.hash ? 'current' : 'behind'));
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. ENTRY POINT
// ─────────────────────────────────────────────────────────────────────────────

const COMMANDS = {
  ask: cmdAsk,
  set: cmdSet,
  note: cmdNote,
  build: cmdBuild,
  published: cmdPublished,
  todo: cmdTodo,
  check: cmdCheck,
  status: cmdStatus,
  show: cmdShow,
  story: cmdStory,
};

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.error) {
    console.error(args.error);
    process.exit(2);
  }
  try {
    const early = args.command === 'ask' && !fs.existsSync(args.packet);
    const place = early ? null : store.findOwner(args.packet);
    if (place && args.out) place.out = path.resolve(args.out);
    await COMMANDS[args.command](args, place);
  } catch (e) {
    if (store.isRefusal(e)) {
      console.error(e.message);
      process.exit(e.code);
    }
    throw e;
  }
}

main().catch((e) => {
  console.error(e.stack || String(e));
  process.exit(1);
});
