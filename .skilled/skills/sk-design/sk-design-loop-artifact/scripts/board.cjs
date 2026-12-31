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
const checkPage = require('./lib/check-page.cjs');

// ─────────────────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const BOARD = path.join(__dirname, 'board.cjs');
const USAGE = 'usage: node ' + path.basename(BOARD) + ' <ask|set|note|build|published|todo|check|status> --packet <dir> [options]';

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
  },
  build: {},
  published: { url: 'value', version: 'value', replace: 'flag' },
  todo: {},
  check: {},
  status: {},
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
    if (kind === 'multi') args[key].push(value);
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

// The title of the board: the notes title, else the title of the owner folder,
// read with the same function as the titles of phases.
function boardTitle(place, notes) {
  if (notes.title) return notes.title;
  return records.titleOf(place.owner);
}

// Stringify with sorted keys at every level, so a hash does not depend on key order.
function stableStringify(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(stableStringify).join(',') + ']';
  const keys = Object.keys(value).sort();
  return '{' + keys.map((k) => JSON.stringify(k) + ':' + stableStringify(value[k])).join(',') + '}';
}

// The hash of the live data without its at, with stable key order.
function hashData(data) {
  const copy = { ...data };
  delete copy.at;
  return crypto.createHash('sha256').update(stableStringify(copy)).digest('hex');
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
    other: notes.other || [],
    need: notes.need || [],
    made: notes.made || [],
    found: notes.found || [],
  };
  if (base) out.base = base;
  return out;
}

// Read the answer and the notes, and read the board afresh. Every stored include
// is checked again at the read.
function readBoard(place) {
  const answer = store.readAnswer(place.owner);
  const notes = store.readNotes(place.owner) || store.emptyNotes();
  const include = store.checkedInclude(place, answer);
  const data = records.readBoard(place.owner, { notes, include, repoRoot: place.repoRoot });
  return { answer, notes, data };
}

// The items and entries that need a note or evidence but have none. Other work is
// named by its position, never by its title.
function missingNotes(data, notes) {
  const missing = [];
  for (const g of data.groups) {
    for (const item of g.items) {
      if (records.needsNote(item) && !(item.note || '').trim()) missing.push({ kind: 'item', id: item.id, title: item.title });
    }
  }
  const other = Array.isArray(notes.other) ? notes.other : [];
  other.forEach((o, i) => {
    if (!o || typeof o !== 'object') return;
    if (!(o.note || '').trim()) missing.push({ kind: 'other', pos: i + 1, why: 'note' });
    else if (o.state === 'done' && !(o.evidence || '').trim()) missing.push({ kind: 'other', pos: i + 1, why: 'evidence' });
  });
  return missing;
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. COMMANDS
// ─────────────────────────────────────────────────────────────────────────────

function cmdAsk(args, place) {
  const starting = args.starting;
  if (starting && starting !== 'loop' && starting !== 'parent-goal') {
    throw store.refusal(2, 'ask takes --starting loop or parent-goal; run ' + store.repair('ask --starting loop', args.packet));
  }
  const { ask, reason } = place ? store.shouldAsk(place, { starting }) : store.askBeforePacket(args.packet, { starting });
  console.log('ask: ' + ask);
  console.log('reason: ' + reason);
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
    throw store.refusal(2, 'set needs --answer live, local or none; run ' + store.repair('set --answer local', place.packet));
  }
  if (args.track && args.track !== 'yes' && args.track !== 'no') {
    throw store.refusal(2, 'set --track takes yes or no; run ' + store.repair('set --answer ' + answer + ' --track yes', place.packet));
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
        failed.push('could not remove ' + store.showText(p, 'the ' + tab + ' page') + '; remove it by hand and run ' + store.repair('set --answer none', place.packet) + ' again');
      }
    }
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
};

// The form of a note call, or a wrong-use message. The primary option chooses the
// form; --title stands alone or modifies --item.
function noteForm(args) {
  const primary = ['item', 'now', 'purpose', 'other', 'ask', 'answered', 'decision', 'found'].filter((k) => args[k] !== undefined);
  if (primary.length > 1) return { error: 'note takes one form per call, not --' + primary.join(' --') };
  const form = primary[0] || (args.title !== undefined ? 'title' : null);
  if (!form) return { form: null };
  for (const key of Object.keys(args)) {
    if (key === 'command' || key === 'packet' || key === 'include') continue;
    if (args[key] === undefined) continue;
    if (!NOTE_FORMS[form].includes(key)) return { error: 'note --' + key + ' does not belong to the --' + form + ' form' };
  }
  return { form };
}

function cmdNote(args, place) {
  // One form per call, and every text non-empty, checked before anything is read or locked.
  const form = noteForm(args);
  if (form.error) {
    throw store.refusal(2, form.error + '; run ' + store.repair('note --now <text>', place.packet));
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
  };
  for (const [key, example] of Object.entries(NOTE_TEXT)) {
    if (args[key] !== undefined && !String(args[key]).trim()) {
      throw store.refusal(2, 'note --' + key + ' needs a non-empty text; run ' + store.repair(example, place.packet));
    }
  }
  const release = store.takeLock(place.owner);
  try {
    noteLocked(args, place);
  } finally {
    release();
  }
}

// A list entry is replaced by the entry with the same title, so a second note
// for the same work stands once.
function replaceByTitle(list, entry) {
  return (Array.isArray(list) ? list : []).filter((e) => e && e.title !== entry.title).concat([entry]);
}

// The note command under the lock, between reading the notes and writing them.
function noteLocked(args, place) {
  const notes = store.readNotes(place.owner) || store.emptyNotes();
  const answer = store.readAnswer(place.owner);
  const include = store.checkedInclude(place, answer);
  const save = () => store.writeNotes(place.owner, notes);

  // --item <id> --text <text> [--title <text>] [--phase <folder>]
  if (args.item !== undefined) {
    const text = args.text;
    if (text === undefined || !text.trim()) {
      throw store.refusal(2, 'note --item needs a non-empty --text; run ' + store.repair('note --item <id> --text <text>', place.packet));
    }
    const data = records.readBoard(place.owner, { notes, include, repoRoot: place.repoRoot });
    const ids = new Set();
    for (const g of data.groups) for (const item of g.items) ids.add(item.id);
    if (!ids.has(args.item)) {
      // A folder number in front or an area behind is what a short id leaves out.
      const near = [...ids].filter((id) => ('/' + id + '/').includes('/' + args.item + '/'));
      const hint = near.length ? '; did you mean ' + near.map((id) => store.showText(id, '<id>')).join(', ') + '?' : '';
      throw store.refusal(1, 'item ' + store.showText(args.item, '<id>') + ' does not exist on this board' + hint + '; write a note for a real item with ' + store.repair('note --item <id> --text <text>', place.packet));
    }
    // A tie to a phase that does not exist would hold nothing back, so a typo is refused.
    const phase = args.phase === undefined ? null : args.phase.trim();
    if (phase && !data.phases.some((known) => known.id === phase || known.name === phase)) {
      throw store.refusal(1, 'phase ' + store.showText(phase, '<folder>') + ' does not exist on this board; name its folder in ' + store.repair('note --item <id> --text <text> --phase <folder>', place.packet));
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
      throw store.refusal(2, 'note --other needs --state open, running, review or done; run ' + store.repair('note --other <title> --state running --text <text>', place.packet));
    }
    if (text === undefined || !text.trim()) {
      throw store.refusal(2, 'note --other needs a non-empty --text; run ' + store.repair('note --other <title> --state ' + state + ' --text <text>', place.packet));
    }
    // Space alone counts as empty: evidence of only space is no evidence.
    const evidence = args.evidence && args.evidence.trim() ? args.evidence : null;
    if (state === 'done' && !evidence) {
      throw store.refusal(1, 'other work is done without evidence; add --evidence <text> to ' + store.repair('note --other <title> --state done --text <text> --evidence <text>', place.packet));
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
      throw store.refusal(2, 'note --ask needs a non-empty --text; run ' + store.repair('note --ask <title> --text <text>', place.packet));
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
      throw store.refusal(2, 'note --decision needs a non-empty --text; run ' + store.repair('note --decision <title> --text <text>', place.packet));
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
      throw store.refusal(2, 'note --found needs a non-empty --text; run ' + store.repair('note --found <title> --text <text>', place.packet));
    }
    const entry = { title, detail: text };
    notes.found = replaceByTitle(notes.found, entry);
    save();
    console.log('note: found');
    return;
  }

  throw store.refusal(2, 'note needs one of --item, --now, --purpose, --title, --other, --ask, --answered, --decision or --found; run ' + store.repair('note --now <text>', place.packet));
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
    page: 'build',
    title: 'note --title <text>',
    purpose: 'note --purpose <text>',
    now: 'note --now <text>',
  }[head];
  return store.repair(command || 'build', packet);
}

// A page target may be replaced only when it is absent or carries the mark of this
// board. Called once for every target before anything is renamed.
function checkTarget(t, key, place) {
  if (!fs.existsSync(t.path)) return;
  let stat;
  try {
    stat = fs.statSync(t.path);
  } catch {
    throw store.refusal(1, 'the page path ' + store.showText(t.path, 'the ' + t.name + ' page') + ' cannot be read; move it away and run ' + store.repair('build', place.packet) + ' again');
  }
  if (!stat.isFile()) {
    throw store.refusal(1, 'the page path ' + store.showText(t.path, 'the ' + t.name + ' page') + ' is not a file; move it away and run ' + store.repair('build', place.packet) + ' again');
  }
  if (!ownsPage(t.path, key)) {
    throw store.refusal(1, store.showText(t.path, 'the ' + t.name + ' page') + ' is not a page of this board; move it away and run ' + store.repair('build', place.packet) + ' again');
  }
}

// A temporary page that a killed build left behind is removed by the next build
// of the same board. Only the temporary names of this board's own pages match.
function removeStaleTemps(names) {
  const root = path.dirname(names.overview);
  let entries;
  try {
    entries = fs.readdirSync(root);
  } catch {
    return;
  }
  const bases = Object.values(names).map((p) => path.basename(p));
  for (const entry of entries) {
    if (bases.some((base) => entry.startsWith(base + '.tmp-') && /\.tmp-\d+$/.test(entry))) store.removeFile(path.join(root, entry));
  }
}

function cmdBuild(args, place) {
  // The answer is read first: without a stored live or local, build prints
  // board: none and exits 0 before it reads the notes or anything else.
  const answer = store.readAnswer(place.owner);
  if (!answer || (answer.answer !== 'live' && answer.answer !== 'local')) {
    console.log('board: none');
    return;
  }
  const notes = store.readNotes(place.owner) || store.emptyNotes();
  const include = store.checkedInclude(place, answer);
  const data = records.readBoard(place.owner, { notes, include, repoRoot: place.repoRoot });

  // Step 1: a done, running or in review item without a note stops the build, and
  // so does other work without a note, whatever its state, and done work without evidence.
  const missing = missingNotes(data, notes);
  if (missing.length) {
    for (const m of missing) {
      if (m.kind === 'item') {
        console.error('item ' + store.showText(m.id, '<id>') + ' has no note; write one with ' + store.repair('note --item ' + store.showText(m.id, '<id>') + ' --text <text>', place.packet));
      } else if (m.why === 'evidence') {
        console.error('other work ' + m.pos + ' is done without evidence; add it with ' + store.repair('note --other <title> --state done --text <text> --evidence <text>', place.packet));
      } else {
        console.error('other work ' + m.pos + ' has no note; write one with ' + store.repair('note --other <title> --state <state> --text <text>', place.packet));
      }
    }
    process.exit(1);
  }

  // The theme may only set tokens that exist, to plain colours.
  const themeFaults = guard.checkTheme(answer.theme || {}, page.tokenNames());
  if (themeFaults.length) {
    for (const f of themeFaults) {
      console.error(f + '; repair the theme in ' + store.showText(path.join(place.owner, 'board.json'), 'board.json') + ' by hand and run ' + store.repair('build', place.packet) + ' again');
    }
    process.exit(1);
  }

  // Build the page data for the local pages and, with live, for the live page.
  // One git call answers for every folder whether it stands on the pushed branch.
  const localData = buildPageData(place, notes, data, '../', null);
  const link = answer.answer === 'live' ? guard.linkBase(place) : null;
  const liveData = link ? buildPageData(place, notes, data, link.base, link.pushed(boardPaths(data))) : null;

  // Join the pages in memory, each with the mark of this board in its head.
  const key = guard.boardKey(place);
  const names = guard.pageNames(place);
  const views = ['overview', 'roadmap', 'kanban', 'decisions'];
  const pages = [];
  for (const view of views) {
    pages.push({ path: names[view], html: markPage(page.joinPage(localData, view, { theme: answer.theme }), key), name: view, data: localData });
  }
  if (liveData) {
    pages.push({ path: names.live, html: markPage(page.joinPage(liveData, 'overview', { theme: answer.theme }), key), name: 'live', data: liveData });
  }

  // Step 2: the scan runs over the data and the finished pages before anything is written.
  const faults = [];
  faults.push(...guard.scan(localData, place));
  if (liveData) faults.push(...guard.scan(liveData, place));
  for (const p of pages) faults.push(...guard.scanPage(p.html, p.name));
  if (faults.length) {
    for (const f of faults) console.error(f + '; repair it with ' + scanRepair(f, place.packet));
    process.exit(1);
  }

  // Step 3: git must ignore the pages and the notes, unless track is the boolean true.
  if (place.repoRoot && answer.track !== true) {
    const files = pages.map((p) => ({ path: p.path, role: 'the ' + p.name + ' page' })).concat([{ path: path.join(place.owner, 'board-notes.json'), role: 'the notes file' }]);
    const tracked = guard.ignoredByGit(place, files.map((f) => f.path));
    if (tracked.length) {
      for (const f of tracked) {
        const role = (files.find((x) => x.path === f) || {}).role || 'that file';
        console.error('git would track ' + store.showText(f, role) + '; ignore it with ' + store.repair('set --answer ' + answer.answer, place.packet) + ' or allow it with --track yes');
      }
      process.exit(1);
    }
  }

  // Step 4: a temporary page a killed build left behind goes first. Then every
  // page is written beside its target and renamed over it. Every target is looked
  // at once before anything is renamed, so a refused build keeps the old pages.
  removeStaleTemps(names);
  const temps = [];
  try {
    for (const p of pages) temps.push(store.writeTemp(p.path, p.html));
    for (const p of pages) checkTarget(p, key, place);
    pages.forEach((p, i) => store.renameTemp(temps[i], p.path));
  } catch (e) {
    for (const temp of temps) store.removeFile(temp);
    if (store.isRefusal(e)) throw e;
    throw store.refusal(1, 'the pages could not be written; run ' + store.repair('build', place.packet) + ' again');
  }

  // Print the summary. The first line counts the four tab pages; the live page has
  // its own second line.
  const allItems = data.groups.flatMap((g) => g.items);
  const done = allItems.filter((i) => i.state === 'done').length;
  const specsRel = place.repoRoot ? path.relative(place.repoRoot, place.specsRoot).split(path.sep).join('/') : place.specsRoot;
  console.log('board: ' + done + ' of ' + allItems.length + ' done, ' + views.length + ' pages in ' + specsRel);
  if (liveData) {
    console.log('publish: ' + names.live + (answer.url ? ' ' + safeAddress(answer.url) : ''));
  }
}

function cmdPublished(args, place) {
  const url = args.url;
  if (!url) {
    throw store.refusal(2, 'published needs --url <https address>; run ' + store.repair('published --url <https address>', place.packet));
  }
  if (!publishable(url)) {
    throw store.refusal(2, 'published --url takes an https address with a host and without credentials; run ' + store.repair('published --url https://example.com/page', place.packet));
  }
  const release = store.takeLock(place.owner);
  try {
    publishedLocked(args, place, url);
  } finally {
    release();
  }
}

// The published command under the lock. Everything is read and checked before
// anything is written, so a refusal keeps the old address and the old notes.
function publishedLocked(args, place, url) {
  const answer = store.readAnswer(place.owner) || {};
  // A board keeps one address. A second address that differs is refused unless --replace is given.
  // The addresses are shown without user name, password or query.
  if (answer.url && answer.url !== url && !args.replace) {
    throw store.refusal(1, 'the board keeps one address ' + store.quote(safeAddress(answer.url)) + ', not ' + store.quote(safeAddress(url)) + '; replace it with ' + store.repair('published --url <https address> --replace', place.packet));
  }
  // The hash is of the live page that stands on the disk, because that is what was published.
  const names = guard.pageNames(place);
  const livePage = names.live;
  if (!livePage || !fs.existsSync(livePage)) {
    throw store.refusal(1, 'no live page stands on the disk; build one with ' + store.repair('build', place.packet));
  }
  const data = dataOfPage(fs.readFileSync(livePage, 'utf8'));
  if (!data) {
    throw store.refusal(1, 'the live page at ' + store.showText(livePage, 'its path') + ' holds no data; build it again with ' + store.repair('build', place.packet));
  }
  const hash = hashData(data);
  const notes = store.readNotes(place.owner) || store.emptyNotes();
  const updated = { ...notes, published: { version: args.version || null, hash } };
  try {
    store.writeNotes(place.owner, updated);
    store.writeAnswer(place.owner, { ...answer, url, at: new Date().toISOString() });
  } catch (e) {
    if (store.isRefusal(e)) throw e;
    throw store.refusal(1, 'the publication could not be stored; run ' + store.repair('published --url <https address> --replace', place.packet) + ' again');
  }
  console.log('published: ' + safeAddress(url));
}

function cmdTodo(args, place) {
  const { notes, data } = readBoard(place);
  const missing = missingNotes(data, notes).filter((m) => m.kind === 'item');
  if (!missing.length) {
    console.log('nothing to write');
    return;
  }
  for (const m of missing) console.log(m.id + ': ' + m.title);
}

async function cmdCheck(args, place) {
  const names = guard.pageNames(place);
  const files = Object.values(names).filter((p) => p && fs.existsSync(p));
  if (!files.length) {
    console.error('not checked: no pages are built; build them with ' + store.repair('build', place.packet));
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
  console.log('address: ' + (answer && answer.url ? safeAddress(answer.url) : 'none'));
  // Compare the hash of the live data with the hash that published stored.
  if (!notes.published || !notes.published.hash) {
    console.log('live page: none');
    return;
  }
  const link = guard.linkBase(place);
  const liveData = buildPageData(place, notes, data, link.base, link.pushed(boardPaths(data)));
  const hash = hashData(liveData);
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
