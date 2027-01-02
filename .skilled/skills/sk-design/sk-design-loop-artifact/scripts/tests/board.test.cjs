// ───────────────────────────────────────────────────────────────────
// MODULE: Board Generator Tests
// ───────────────────────────────────────────────────────────────────
'use strict';

// Cases for the board generator, one per rule. Every case runs the command line
// only, builds its own git repository with a spec tree under specs/ inside a
// temporary folder, and removes that folder when the case ends. The script under
// test is the one BOARD_SCRIPT names, or board.cjs one folder above this file.
// Loop states come from the real runner found relative to this file, with its run
// index inside the temporary folder, and the approval row from rebind --no-review.

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFile } = require('node:child_process');

// ─────────────────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const NODE = process.execPath;
const BOARD = process.env.BOARD_SCRIPT || path.join(__dirname, '..', 'board.cjs');
const LOOP = path.join(__dirname, '..', '..', '..', '..', 'system-deep-loop', 'deep-loop', 'scripts', 'loop.cjs');

// ─────────────────────────────────────────────────────────────────────────────
// 3. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

// ---- Running commands. A refusal is a result, so nothing here throws.
function run(cmd, args, opt = {}) {
  return new Promise((resolve) => {
    execFile(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 24, timeout: 30000, ...opt }, (err, stdout, stderr) => {
      // A process that ran and exited speaks through its own stderr; the spawn error
      // text only appears when the command never ran, and it echoes the arguments
      const ran = !!err && typeof err.code === 'number';
      const code = err ? (ran ? err.code : 1) : 0;
      const text = err && !ran ? String(err.message || err) : stderr || '';
      resolve({ code, out: stdout || '', err: text });
    });
  });
}
const GIT = ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null'];
const git = (cwd, ...args) => run('git', [...GIT, ...args], { cwd });
async function gitOk(cwd, ...args) {
  const x = await git(cwd, ...args);
  assert.strictEqual(x.code, 0, 'git ' + args.join(' ') + ' failed: ' + x.err);
  return x;
}
const board = (cwd, packet, cmd, ...args) => run(NODE, [BOARD, cmd, '--packet', packet, ...args], { cwd });
const loop = (cwd, packet, cmd, ...args) =>
  run(NODE, [LOOP, cmd, '--packet', packet, ...args], {
    cwd,
    env: { ...process.env, DEEP_LOOP_RUN_INDEX: path.join(cwd, '.git', 'run-index.jsonl') },
  });
async function loopOk(cwd, packet, cmd, ...args) {
  const x = await loop(cwd, packet, cmd, ...args);
  assert.strictEqual(x.code, 0, 'runner ' + cmd + ' ' + args.join(' ') + ' refused: ' + (x.out + x.err).slice(0, 300));
  return x;
}

// ---- The records a case plants, in the shapes the runner and the board read
const spec = (title, status) =>
  '---\ntitle: "Feature Specification: ' + title + '"\n---\n# Feature Specification: ' + title + '\n\n## 1. METADATA\n\n| Field | Value |\n|-------|-------|\n| **Level** | 1 |\n' +
  (status == null ? '' : '| **Status** | ' + status + ' |\n') +
  '| **Created** | 2027-01-01 |\n';
const goal = (box, extra = '') =>
  '# Goal: x\n\n## 1. DURABLE DIRECTIVE\n\n### Decisions\n\n| ID | Decision |\n|----|----------|\n| D1 | x |\n' +
  extra +
  '\n## 3. COMPLETION CRITERIA\n\n- [' + box + '] It works.\n\n## 4. LOG\n';
const tasks = (...boxes) => '# Tasks: x\n\n' + boxes.map((b) => '- [' + b + '] Do it\n').join('');
const acc = (...st) =>
  '# Acceptance\n\n| AC-ID | REQ | Text | Verification | Status | Waiver | Verified-At |\n|--|--|--|--|--|--|--|\n' +
  st.map((s, n) => '| A' + (n + 1) + ' | R' + (n + 1) + ' | x | y | ' + s + ' | - | - |\n').join('');
function phase(dir, title, status, opt = {}) {
  const { g = 'x', t = ['x'], a = ['Met'] } = opt;
  const f = { [dir + '/spec.md']: spec(title, status) };
  if (g !== null) f[dir + '/goal.md'] = goal(g);
  if (t !== null) f[dir + '/tasks.md'] = tasks(...t);
  if (a !== null) f[dir + '/acceptance-criteria.md'] = acc(...a);
  return f;
}
function loopPacket(dir, ids, extra = '') {
  return {
    [dir + '/spec.md']: spec('Import loop', 'In Progress'),
    [dir + '/goal.md']: goal(' ', '| D2 | Loop: list. Round cap: at most 3 rounds. No-progress exit: stop after 3 failures. |\n'),
    [dir + '/loop.md']:
      '---\ntitle: "Loop: x"\n---\n\n| id | after | executor | mutates | evidence bar | verify |\n|---|---|---|---|---|---|\n' +
      ids.map((i) => '| ' + i + ' | | local agent | yes | the file ' + i + ' exists | test -f done/' + i + ' |').join('\n') +
      '\n' +
      extra,
  };
}
const parent = (dir) => ({ [dir + '/spec.md']: spec('Board', 'Draft'), [dir + '/goal.md']: goal(' ') });

// ---- A repository per case, inside a folder the case removes
const spaces = [];
process.on('exit', () => {
  for (const d of spaces) fs.rmSync(d, { recursive: true, force: true });
});
function space() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'board-cases-'));
  spaces.push(d);
  return d;
}
function write(root, files) {
  for (const [f, text] of Object.entries(files)) {
    const p = path.join(root, f);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, text);
  }
}
async function repo(dir, files) {
  const root = path.join(dir, 'repo');
  fs.mkdirSync(root, { recursive: true });
  await gitOk(root, 'init', '-q', '-b', 'main');
  // The operator's global ignore file must not decide what a fixture repository sees
  await gitOk(root, 'config', 'core.excludesFile', '/dev/null');
  write(root, { 'README.md': 'x\n', ...files });
  await gitOk(root, 'add', '-A');
  await gitOk(root, 'commit', '-qm', 'start');
  return root;
}

// ---- The data of a built page, read out of its const D= line the way a browser reads it
function pages(root) {
  const dir = path.join(root, 'specs');
  return fs.existsSync(dir) ? fs.readdirSync(dir, { recursive: true }).filter((f) => /^board(-live)?\.html$/.test(path.basename(f))).sort() : [];
}
function pageFile(root, tab) {
  const f = pages(root).find((x) => path.basename(x) === (tab === 'live' ? 'board-live.html' : 'board.html'));
  return f ? path.join(root, 'specs', f) : null;
}
function dataOf(file) {
  const s = fs.readFileSync(file, 'utf8');
  const at = s.search(/const D\s*=\s*\{/);
  if (at < 0) return null;
  const from = s.indexOf('{', at);
  let depth = 0;
  let str = false;
  for (let i = from; i < s.length; i++) {
    const c = s[i];
    if (str) {
      if (c === '\\') i++;
      else if (c === '"') str = false;
    } else if (c === '"') str = true;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return JSON.parse(s.slice(from, i + 1));
  }
  return null;
}
const dataIn = (root, tab = 'overview') => {
  const f = pageFile(root, tab);
  return f ? dataOf(f) : null;
};
// The texts of the documents in a built page, read out of its docs block
function docsOf(file) {
  const s = fs.readFileSync(file, 'utf8');
  const m = /<script type="application\/json" id="docs">([\s\S]*?)<\/script>/.exec(s);
  return m ? JSON.parse(m[1]) : null;
}
const itemsOf = (d) => (d && d.groups ? d.groups.flatMap((g) => g.items || []) : []);
const item = (d, id) => itemsOf(d).find((i) => i.id === id);

// ---- The notes file, read and written the way the board stores it
const notesFile = (owner) => path.join(owner, 'board-notes.json');
function readNotes(owner) {
  const f = notesFile(owner);
  if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, 'utf8'));
  return { title: null, now: null, purpose: null, items: {}, other: [], need: [], made: [], found: [], published: { version: null, hash: null } };
}
function plantNote(owner, id, text) {
  const n = readNotes(owner);
  n.items = n.items || {};
  n.items[id] = { title: null, phase: null, ...(n.items[id] || {}), note: text };
  fs.writeFileSync(notesFile(owner), JSON.stringify(n));
}

async function statusCounts(root, packet) {
  const x = await board(root, packet, 'status');
  assert.strictEqual(x.code, 0, 'status exits 0: ' + x.err);
  assert.strictEqual(x.out.trim().split('\n').filter(Boolean).length, 4, 'status prints four lines: ' + JSON.stringify(x.out));
  const m = /(\d+) done, (\d+) in review, (\d+) running, (\d+) open, (\d+) unknown/.exec(x.out);
  assert.ok(m, 'status prints the counts: ' + JSON.stringify(x.out));
  return { done: +m[1], review: +m[2], running: +m[3], open: +m[4], unknown: +m[5] };
}

// ---- Loop fixtures. The runner captures an item's baseline when next offers the
// item, so the done file is written only after that offer, and items are finished
// in table order because only the first ready item may be worked at a time.
async function finish(root, packet, id) {
  await loopOk(root, packet, 'next');
  await loopOk(root, packet, 'start', '--item', id, '--owner', 'case');
  fs.mkdirSync(path.join(root, 'done'), { recursive: true });
  fs.writeFileSync(path.join(root, 'done', id), 'v1');
  const rec = await loopOk(root, packet, 'record', '--item', id, '--run');
  assert.strictEqual(JSON.parse(rec.out).status, 'verified', 'the fixture verifies ' + id);
}
async function attempt(root, packet, id) {
  await loopOk(root, packet, 'next');
  await loopOk(root, packet, 'start', '--item', id, '--owner', 'case');
  const rec = await loopOk(root, packet, 'record', '--item', id, '--run');
  assert.strictEqual(JSON.parse(rec.out).status, 'failed', 'the fixture fails ' + id);
  return rec;
}
function verifiedLine(packet, id) {
  const rows = fs.readFileSync(path.join(packet, 'loop-state.jsonl'), 'utf8').trim().split('\n');
  const n = rows.findIndex((l) => {
    try {
      const o = JSON.parse(l);
      return !o.kind && o.item === id && o.status === 'verified';
    } catch {
      return false;
    }
  });
  assert.ok(n >= 0, 'the log holds a verified row for ' + id);
  return n + 1;
}

// ---- Cases run side by side. Top level tests wait one at a time, so each case
// starts its work when it is declared and its test only waits for the result.
const SLOTS = 12;
let active = 0;
const waiting = [];
function acquire() {
  return new Promise((resolve) => {
    if (active < SLOTS) {
      active += 1;
      resolve();
    } else waiting.push(resolve);
  });
}
function release() {
  const next = waiting.shift();
  if (next) next();
  else active -= 1;
}
function case_(name, fn) {
  const p = (async () => {
    await acquire();
    try {
      return await fn();
    } finally {
      release();
    }
  })();
  p.catch(() => {});
  test(name, async (t) => {
    const r = await p;
    if (r && r.skip) t.skip(r.skip);
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. CASES
// ─────────────────────────────────────────────────────────────────────────────

const P = 'specs/001-board';
const L = 'specs/002-loop';
const gone = (dir) => fs.rmSync(dir, { recursive: true, force: true });

// ---- Ask
case_('[ask] a stored answer is never asked again', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Draft'), ...phase(P + '/002-two', 'Two', 'Draft') });
    const packet = path.join(r, P);
    let x = await board(r, packet, 'ask');
    assert.strictEqual(x.code, 0, x.err);
    assert.ok(/^ask: true$/m.test(x.out) && /^reason: \S/m.test(x.out), 'without an answer the board is offered: ' + JSON.stringify(x.out));
    assert.ok(/^question: Do you want a loop progress artifact for this work\?$/m.test(x.out), 'the agreed words come with the yes to ask: ' + x.out);
    await board(r, packet, 'set', '--answer', 'local');
    x = await board(r, packet, 'ask');
    assert.ok(/^ask: false$/m.test(x.out) && /^reason: \S/m.test(x.out), 'a stored answer is not asked again: ' + JSON.stringify(x.out));
    x = await board(r, path.join(r, P + '/002-two'), 'ask', '--starting', 'loop');
    assert.ok(/^ask: false$/m.test(x.out), 'not even from a child with a starting flag: ' + JSON.stringify(x.out));
  } finally {
    gone(dir);
  }
});

case_('[ask] a packet with a loop in reach is asked', async () => {
  const dir = space();
  try {
    const r = await repo(dir, loopPacket(L, ['import-files']));
    const x = await board(r, path.join(r, L), 'ask');
    assert.strictEqual(x.code, 0, x.err);
    assert.ok(/^ask: true$/m.test(x.out) && /^reason: \S/m.test(x.out), JSON.stringify(x.out));
  } finally {
    gone(dir);
  }
});

case_('[ask] phases numbered with two digits count like any other', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { ...parent(P), ...phase(P + '/01-one', 'One', 'Draft'), ...phase(P + '/02-two', 'Two', 'Draft') });
    const x = await board(r, path.join(r, P), 'ask');
    assert.ok(/^ask: true$/m.test(x.out), JSON.stringify(x.out + x.err));
  } finally {
    gone(dir);
  }
});

case_('[ask] a plain packet without a loop or a goal is not asked', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { 'specs/005-plain/spec.md': spec('Plain', 'Draft') });
    const x = await board(r, path.join(r, 'specs/005-plain'), 'ask');
    assert.strictEqual(x.code, 0, x.err);
    assert.ok(/^ask: false$/m.test(x.out) && /^reason: \S/m.test(x.out), JSON.stringify(x.out));
  } finally {
    gone(dir);
  }
});

case_('[ask] the starting flag asks even for a plain packet', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { 'specs/005-plain/spec.md': spec('Plain', 'Draft') });
    const packet = path.join(r, 'specs/005-plain');
    for (const start of ['loop', 'parent-goal', 'request']) {
      const x = await board(r, packet, 'ask', '--starting', start);
      assert.strictEqual(x.code, 0, x.err);
      assert.ok(/^ask: true$/m.test(x.out), start + ': ' + JSON.stringify(x.out));
    }
  } finally {
    gone(dir);
  }
});

// ---- Owner
case_('[owner] a child phase writes the answer into its parent', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Draft') });
    const x = await board(r, path.join(r, P + '/001-one'), 'set', '--answer', 'local');
    assert.strictEqual(x.code, 0, x.err);
    const f = path.join(r, P, 'board.json');
    assert.ok(fs.existsSync(f), 'the answer file stands in the parent');
    assert.ok(!fs.existsSync(path.join(r, P + '/001-one', 'board.json')), 'no answer file in the child');
    assert.strictEqual(JSON.parse(fs.readFileSync(f, 'utf8')).answer, 'local');
  } finally {
    gone(dir);
  }
});

case_('[owner] a packet outside a specs folder is refused', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { 'elsewhere/spec.md': spec('Elsewhere', 'Draft') });
    const x = await board(r, path.join(r, 'elsewhere'), 'set', '--answer', 'local');
    assert.strictEqual(x.code, 2, 'outside specs is wrong use: ' + x.code + ' ' + x.err);
    assert.ok(x.err.trim().length > 0, 'the refusal says why');
    assert.ok(!fs.existsSync(path.join(r, 'elsewhere', 'board.json')), 'nothing is written');
  } finally {
    gone(dir);
  }
});

case_('[owner] an answer file above the packet owns the board', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Draft'), ...phase(P + '/002-two', 'Two', 'Draft') });
    await board(r, path.join(r, P), 'set', '--answer', 'local');
    const x = await board(r, path.join(r, P + '/002-two'), 'status');
    assert.strictEqual(x.code, 0, x.err);
    assert.ok(/^board: local,/m.test(x.out), 'the child reads the parent answer: ' + JSON.stringify(x.out));
  } finally {
    gone(dir);
  }
});

case_('[owner] a build without a stored answer prints board none and writes no page', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Draft') });
    const x = await board(r, path.join(r, P), 'build');
    assert.strictEqual(x.code, 0, x.err);
    assert.ok(/board: none/.test(x.out), JSON.stringify(x.out));
    assert.strictEqual(pages(r).length, 0, pages(r).join());
  } finally {
    gone(dir);
  }
});

// ---- Phase states, one case per row of the table. The last column is the open
// count the built page carries: the boxes and criteria the records leave open.
const ZERO = { done: 0, review: 0, running: 0, open: 0, unknown: 0 };
const PHASES = [
  ['complete with every box ticked is done', 'Complete', {}, { ...ZERO, done: 1 }],
  ['complete with an unticked box is done and counts it open', 'Complete', { t: ['x', ' '] }, { ...ZERO, done: 1 }, 1],
  ['complete with an unmet row is done and counts it open', 'Complete', { a: ['Met', 'Unmet'] }, { ...ZERO, done: 1 }, 1],
  ['the words in review give review', 'In Review', {}, { ...ZERO, review: 1 }],
  ['the words in progress give running', 'In Progress', {}, { ...ZERO, running: 1 }],
  ['in progress with an underscore gives running', 'in_progress', {}, { ...ZERO, running: 1 }],
  ['draft gives open', 'Draft', {}, { ...ZERO, open: 1 }],
  ['planned with a dash tail gives open', 'Planned - not yet implemented', {}, { ...ZERO, open: 1 }],
  ['not started gives open', 'Not Started', {}, { ...ZERO, open: 1 }],
  ['no status word gives unknown', null, {}, { ...ZERO, unknown: 1 }],
  ['any other word gives unknown', 'Blocked', {}, { ...ZERO, unknown: 1 }],
  ['incomplete is not done', 'Incomplete', {}, { ...ZERO, unknown: 1 }],
  ['not complete is not done', 'Not complete', {}, { ...ZERO, unknown: 1 }],
  ['complete with a bracket tail is done', 'Complete (research)', {}, { ...ZERO, done: 1 }],
  ['complete in capitals is done', 'COMPLETED', {}, { ...ZERO, done: 1 }],
  ['complete with no goal tasks or acceptance file is done', 'Complete', { g: null, t: null, a: null }, { ...ZERO, done: 1 }],
  ['a missing goal file leaves its rule out', 'Complete', { g: null, t: ['X'] }, { ...ZERO, done: 1 }],
  ['a waived row is not unmet', 'Complete', { a: ['Met', 'Waived'] }, { ...ZERO, done: 1 }],
];
for (const [name, status, opt, want, open] of PHASES) {
  case_('[phase-state] ' + name, async () => {
    const dir = space();
    try {
      const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', status, opt) });
      const packet = path.join(r, P);
      await board(r, packet, 'set', '--answer', 'local');
      const got = await statusCounts(r, packet);
      assert.deepStrictEqual(got, want, name);
      const b = await board(r, packet, 'build');
      assert.strictEqual(b.code, 0, b.err);
      assert.strictEqual((item(dataIn(r, 'overview'), '001') || {}).open, open, name + ' counts open: ' + JSON.stringify(item(dataIn(r, 'overview'), '001')));
    } finally {
      gone(dir);
    }
  });
}

case_('[phase-state] a done phase shows its proof on the page', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Complete') });
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'local');
    await board(r, packet, 'note', '--item', '001', '--text', 'closed by its records');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    const it = item(dataIn(r, 'overview'), '001');
    assert.ok(it && it.state === 'done', JSON.stringify(it));
    assert.strictEqual(it.proof, 'Complete', 'the proof names the status word: ' + it.proof);
  } finally {
    gone(dir);
  }
});

case_('[phase-state] a packet with no phases and no loop shows itself as its one item', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { ...parent(P) });
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'local');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    const items = itemsOf(dataIn(r, 'overview'));
    assert.strictEqual(items.length, 1, 'the lone packet is one item: ' + JSON.stringify(items));
    const it = items[0];
    assert.strictEqual(it.id, '001', 'the id is the folder number: ' + it.id);
    assert.strictEqual(it.title, '001-board', 'the title is the folder name: ' + it.title);
    assert.strictEqual(it.state, 'open', 'the state comes from its own spec: ' + it.state);
  } finally {
    gone(dir);
  }
});

// ---- Loop states
case_('[loop-state] a verified item is done', async () => {
  const dir = space();
  try {
    const r = await repo(dir, loopPacket(L, ['import-files', 'find-faces']));
    const packet = path.join(r, L);
    await board(r, packet, 'set', '--answer', 'local');
    await loopOk(r, packet, 'rebind', '--no-review');
    await finish(r, packet, 'import-files');
    await board(r, packet, 'note', '--item', 'import-files', '--text', 'done and noted');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    const d = dataIn(r, 'overview');
    const one = item(d, 'import-files');
    assert.ok(one && one.state === 'done', JSON.stringify(one));
    assert.strictEqual(one.proof, 'verified by the loop');
    assert.ok(/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(one.at || ''), 'the time of the row: ' + one.at);
    const two = item(d, 'find-faces');
    assert.ok(two && two.state === 'open', JSON.stringify(two));
  } finally {
    gone(dir);
  }
});

case_('[loop-state] a verified item whose file changed is in review as stale', async () => {
  const dir = space();
  try {
    const r = await repo(dir, loopPacket(L, ['import-files'], 'scope: import-files done/import-files\n'));
    const packet = path.join(r, L);
    await board(r, packet, 'set', '--answer', 'local');
    await loopOk(r, packet, 'rebind', '--no-review');
    await finish(r, packet, 'import-files');
    fs.writeFileSync(path.join(r, 'done', 'import-files'), 'v2');
    await board(r, packet, 'note', '--item', 'import-files', '--text', 'done and noted');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    const it = item(dataIn(r, 'overview'), 'import-files');
    assert.ok(it && it.state === 'review' && it.flag === 'stale', JSON.stringify(it));
  } finally {
    gone(dir);
  }
});

case_('[loop-state] a started item with no record is running', async () => {
  const dir = space();
  try {
    const r = await repo(dir, loopPacket(L, ['import-files', 'find-faces']));
    const packet = path.join(r, L);
    await board(r, packet, 'set', '--answer', 'local');
    await loopOk(r, packet, 'rebind', '--no-review');
    await loopOk(r, packet, 'next');
    await loopOk(r, packet, 'start', '--item', 'import-files', '--owner', 'case');
    await board(r, packet, 'note', '--item', 'import-files', '--text', 'under way');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    const it = item(dataIn(r, 'overview'), 'import-files');
    assert.ok(it && it.state === 'running', JSON.stringify(it));
  } finally {
    gone(dir);
  }
});

case_('[loop-state] a failed latest row is in review as failed', async () => {
  const dir = space();
  try {
    const r = await repo(dir, loopPacket(L, ['import-files']));
    const packet = path.join(r, L);
    await board(r, packet, 'set', '--answer', 'local');
    await loopOk(r, packet, 'rebind', '--no-review');
    await attempt(r, packet, 'import-files');
    await board(r, packet, 'note', '--item', 'import-files', '--text', 'failed and noted');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    const it = item(dataIn(r, 'overview'), 'import-files');
    assert.ok(it && it.state === 'review' && it.flag === 'failed', JSON.stringify(it));
  } finally {
    gone(dir);
  }
});

case_('[loop-state] a repaired row is in review as repaired', async () => {
  const dir = space();
  try {
    const r = await repo(dir, loopPacket(L, ['import-files']));
    const packet = path.join(r, L);
    await board(r, packet, 'set', '--answer', 'local');
    await loopOk(r, packet, 'rebind', '--no-review');
    await attempt(r, packet, 'import-files');
    const rec = await loopOk(r, packet, 'record', '--item', 'import-files', '--status', 'repaired', '--old-cmd', 'test -f done/import-files', '--reason', 'the check was wrong', '--new-cmd', 'test -f done/import-files');
    assert.strictEqual(JSON.parse(rec.out).status, 'repaired');
    await board(r, packet, 'note', '--item', 'import-files', '--text', 'repaired and noted');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    const it = item(dataIn(r, 'overview'), 'import-files');
    assert.ok(it && it.state === 'review' && it.flag === 'repaired', JSON.stringify(it));
  } finally {
    gone(dir);
  }
});

case_('[loop-state] a verified row taken back is in review as rolled back', async () => {
  const dir = space();
  try {
    const r = await repo(dir, loopPacket(L, ['import-files']));
    const packet = path.join(r, L);
    await board(r, packet, 'set', '--answer', 'local');
    await loopOk(r, packet, 'rebind', '--no-review');
    await finish(r, packet, 'import-files');
    await loopOk(r, packet, 'rollback', '--line', String(verifiedLine(packet, 'import-files')), '--reason', 'taken back');
    await board(r, packet, 'note', '--item', 'import-files', '--text', 'taken back and noted');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    const it = item(dataIn(r, 'overview'), 'import-files');
    assert.ok(it && it.state === 'review' && it.flag === 'rolled_back', JSON.stringify(it));
  } finally {
    gone(dir);
  }
});

case_('[loop-state] an item with no row is open', async () => {
  const dir = space();
  try {
    const r = await repo(dir, loopPacket(L, ['import-files', 'find-faces']));
    const packet = path.join(r, L);
    await board(r, packet, 'set', '--answer', 'local');
    await loopOk(r, packet, 'rebind', '--no-review');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    const items = itemsOf(dataIn(r, 'overview'));
    assert.strictEqual(items.length, 2, JSON.stringify(items));
    assert.ok(items.every((i) => i.state === 'open'), JSON.stringify(items));
  } finally {
    gone(dir);
  }
});

case_('[loop-state] a loop without a state log is all open', async () => {
  const dir = space();
  try {
    const r = await repo(dir, loopPacket(L, ['import-files', 'find-faces']));
    const packet = path.join(r, L);
    await board(r, packet, 'set', '--answer', 'local');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    const items = itemsOf(dataIn(r, 'overview'));
    assert.strictEqual(items.length, 2, JSON.stringify(items));
    assert.ok(items.every((i) => i.state === 'open'), JSON.stringify(items));
  } finally {
    gone(dir);
  }
});

case_('[loop-state] a row of the opened loop that works on a phase is one item with it', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { ...loopPacket(P, ['share', 'other']), ...phase(P + '/002-share', 'Share it', 'Draft') });
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'local');
    await loopOk(r, packet, 'rebind', '--no-review');
    await finish(r, packet, 'share');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    const d = dataIn(r, 'overview');
    const ph = item(d, '002');
    assert.ok(ph && ph.state === 'done' && ph.proof === 'verified by the loop', JSON.stringify(ph));
    assert.ok(!item(d, 'share'), 'the row keeps no item of its own');
    assert.strictEqual(ph.title, '002-share', 'the title is the folder name: ' + ph.title);
    const other = item(d, 'other');
    assert.ok(other && other.state === 'open', JSON.stringify(other));
  } finally {
    gone(dir);
  }
});

case_('[loop-state] an item tied to a phase decides it together and keeps its row', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { ...loopPacket(P, ['last']), ...phase(P + '/001-one', 'One', 'Complete') });
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'local');
    const n = await board(r, packet, 'note', '--item', 'last', '--text', 'tied to the phase', '--phase', '001-one');
    assert.strictEqual(n.code, 0, n.err);
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    const d = dataIn(r, 'overview');
    const ph = item(d, '001');
    assert.ok(ph && ph.state === 'open', 'an open tied item takes done away: ' + JSON.stringify(ph));
    const last = item(d, 'last');
    assert.ok(last && last.state === 'open', 'the tied item keeps its row: ' + JSON.stringify(last));
  } finally {
    gone(dir);
  }
});

// ---- Unknown
case_('[unknown] a broken state log makes every loop item unknown', async () => {
  const dir = space();
  try {
    const r = await repo(dir, loopPacket(L, ['import-files', 'find-faces', 'sort']));
    const packet = path.join(r, L);
    await board(r, packet, 'set', '--answer', 'local');
    await loopOk(r, packet, 'rebind', '--no-review');
    await finish(r, packet, 'import-files');
    fs.writeFileSync(path.join(r, L, 'loop-state.jsonl'), 'garbage\n');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    const items = itemsOf(dataIn(r, 'overview'));
    assert.strictEqual(items.length, 3, JSON.stringify(items));
    assert.ok(items.every((i) => i.state === 'unknown'), JSON.stringify(items.map((i) => i.state)));
    assert.ok(!items.some((i) => i.state === 'done'), 'none of them is done');
  } finally {
    gone(dir);
  }
});

case_('[unknown] a loop contract changed after approval makes every item unknown', async () => {
  const dir = space();
  try {
    const r = await repo(dir, loopPacket(L, ['import-files', 'find-faces']));
    const packet = path.join(r, L);
    await board(r, packet, 'set', '--answer', 'local');
    await loopOk(r, packet, 'rebind', '--no-review');
    await finish(r, packet, 'import-files');
    const md = path.join(r, L, 'loop.md');
    fs.writeFileSync(md, fs.readFileSync(md, 'utf8').replace('the file import-files exists', 'the file import-files is present'));
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    const items = itemsOf(dataIn(r, 'overview'));
    assert.strictEqual(items.length, 2, JSON.stringify(items));
    assert.ok(items.every((i) => i.state === 'unknown'), JSON.stringify(items.map((i) => i.state)));
  } finally {
    gone(dir);
  }
});

case_('[unknown] a loop table that cannot be read gives one unknown row', async () => {
  const dir = space();
  try {
    const files = loopPacket(L, ['import-files']);
    files[L + '/loop.md'] = '# nothing\n';
    const r = await repo(dir, files);
    const packet = path.join(r, L);
    await board(r, packet, 'set', '--answer', 'local');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    const d = dataIn(r, 'overview');
    const g = d && d.groups ? d.groups.find((x) => x.path === L) : null;
    assert.ok(g, 'the loop folder still gives a group: ' + JSON.stringify(d && d.groups));
    assert.strictEqual(g.items.length, 1, JSON.stringify(g.items));
    assert.strictEqual(g.items[0].state, 'unknown');
  } finally {
    gone(dir);
  }
});

// ---- Notes
case_('[notes] a running item without a note builds, because the note is optional', async () => {
  const dir = space();
  try {
    const r = await repo(dir, loopPacket(L, ['import-files']));
    const packet = path.join(r, L);
    await board(r, packet, 'set', '--answer', 'local');
    await loopOk(r, packet, 'rebind', '--no-review');
    await loopOk(r, packet, 'next');
    await loopOk(r, packet, 'start', '--item', 'import-files', '--owner', 'case');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, 'the build needs no written note: ' + b.code + ' ' + b.err);
    const it = item(dataIn(r, 'overview'), 'import-files');
    assert.ok(it && it.state === 'running', JSON.stringify(it));
  } finally {
    gone(dir);
  }
});

case_('[notes] a broken notes file is refused by name and never overwritten', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Draft') });
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'local');
    const f = notesFile(path.join(r, P));
    fs.writeFileSync(f, '{broken');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 1, 'the build refuses: ' + b.code);
    assert.ok(/board-notes\.json/.test(b.err), 'the refusal names the file: ' + b.err);
    const n = await board(r, packet, 'note', '--now', 'x');
    assert.strictEqual(n.code, 1, 'the note refuses too: ' + n.code);
    assert.strictEqual(fs.readFileSync(f, 'utf8'), '{broken', 'the broken file is not overwritten');
  } finally {
    gone(dir);
  }
});

case_('[notes] an unknown item id is refused', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Draft') });
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'local');
    const x = await board(r, packet, 'note', '--item', 'nope', '--text', 'x');
    assert.strictEqual(x.code, 1, 'the note refuses: ' + x.code);
    assert.ok(x.err.includes('nope'), 'the refusal names the id: ' + x.err);
  } finally {
    gone(dir);
  }
});

case_('[notes] an empty note text is refused', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Draft') });
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'local');
    const x = await board(r, packet, 'note', '--item', '001', '--text', '   ');
    assert.notStrictEqual(x.code, 0, 'an empty text is refused');
    assert.ok(x.err.trim().length > 0, 'the refusal says why');
  } finally {
    gone(dir);
  }
});

case_('[notes] a done entry without evidence is refused', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Draft') });
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'local');
    const bad = await board(r, packet, 'note', '--other', 'Release', '--state', 'done', '--text', 'Out');
    assert.strictEqual(bad.code, 1, 'done without evidence is refused: ' + bad.code);
    const good = await board(r, packet, 'note', '--other', 'Release', '--state', 'done', '--text', 'Out', '--kind', 'Release', '--evidence', 'v1');
    assert.strictEqual(good.code, 0, 'done with evidence is accepted: ' + good.err);
  } finally {
    gone(dir);
  }
});

case_('[notes] the same title again replaces the entry', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Draft') });
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'local');
    await board(r, packet, 'note', '--now', 'first');
    await board(r, packet, 'note', '--now', 'second');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    const d = dataIn(r, 'overview');
    assert.ok(d && d.now === 'second', 'the later text wins: ' + JSON.stringify(d && d.now));
  } finally {
    gone(dir);
  }
});

case_('[notes] a before and after stands on the page, in its order and scanned', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Draft') });
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'local');
    const change = (title, before, after, ...more) => board(r, packet, 'note', '--change', title, '--before', before, '--text', 'It is new.', '--after', after, ...more);
    await change('First', 'By hand.', 'Draft text.', '--spec', '001');
    await change('Second', 'Never.', 'Every day.');
    await change('First', 'By hand.', 'By itself.');
    const hole = await board(r, packet, 'note', '--change', 'Third', '--before', 'Old.');
    assert.strictEqual(hole.code, 2, 'a story without its end is refused: ' + hole.err);
    const typo = await board(r, packet, 'note', '--change', 'Third', '--before', 'a', '--text', 'b', '--after', 'c', '--spec', '099');
    assert.ok(typo.code === 1 && typo.err.includes('does not exist'), 'a spec that is not on the board is refused: ' + typo.err);
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    assert.deepStrictEqual(dataIn(r, 'overview').changes, [
      { title: 'First', before: 'By hand.', change: 'It is new.', after: 'By itself.', specs: ['001'] },
      { title: 'Second', before: 'Never.', change: 'It is new.', after: 'Every day.', specs: [] },
    ]);
    await change('Second', 'Never.', 'Mail ' + ['someone', 'example.org'].join('@'));
    const x = await board(r, packet, 'build');
    assert.strictEqual(x.code, 1, 'an address in the last text is refused');
    assert.ok(x.err.includes('change 2 after') && x.err.includes('note --change'), 'the refusal names place and repair: ' + x.err);
  } finally {
    gone(dir);
  }
});

case_('[notes] the answer none removes the pages and keeps the notes', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Draft') });
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'local');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    assert.strictEqual(pages(r).length, 1, pages(r).join());
    const x = await board(r, packet, 'set', '--answer', 'none');
    assert.strictEqual(x.code, 0, x.err);
    assert.strictEqual(pages(r).length, 0, 'the pages are removed: ' + pages(r).join());
    assert.ok(fs.existsSync(notesFile(path.join(r, P))), 'the notes are kept');
    const a = await board(r, packet, 'ask');
    assert.ok(/^ask: false$/m.test(a.out), 'none is a stored answer: ' + JSON.stringify(a.out));
  } finally {
    gone(dir);
  }
});

// ---- Scan. The secret texts are built from pieces so that no scanner stops on this file.
const bs = String.fromCharCode(92);
const SCAN = [
  ['a home folder path in a note is refused', ['/Users/' + 'someone' + '/files/x', '/home/' + 'someone' + '/x', 'C:' + bs + 'Users' + bs + 'someone' + bs + 'x']],
  ['a mail address in a note is refused', ['ask ' + 'someone' + '.' + 'doe' + '@' + 'example' + '.com' + ' now']],
  [
    'a private network address in a note is refused',
    ['at ' + '10' + '.0.3.4', 'at ' + 'http://' + '192.168' + '.1.20:80', 'at ' + '172' + '.20.1.1', 'at ' + 'http://' + 'localhost' + ':3000/x'],
  ],
  ['an access key or a token in a note is refused', ['AK' + 'IA' + 'ABCD1234EFGH5678', 'gh' + 'p_' + 'a1B2'.repeat(9), 'sk' + '-' + 'aB3dE'.repeat(8), 'xox' + 'b-' + '1234567890-abcdefghij']],
  ['a private key block in a note is refused', ['-----BEGIN ' + 'RSA PRIVATE' + ' KEY-----']],
  ['a credential inside an address is refused', ['https://' + 'bob' + ':' + 'hunter' + '22' + '@' + 'example' + '.com' + '/x']],
];
const ALLOWED = ['Version 1.10.0.3 is out', 'Ratio 10.5 and 192 files', 'Use @' + 'someone' + ' in chat', 'users/home folder', 'https://' + 'github.com' + '/a/b'];

async function scanRepo(dir) {
  const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Complete') });
  const packet = path.join(r, P);
  await board(r, packet, 'set', '--answer', 'local');
  await board(r, packet, 'note', '--item', '001', '--text', 'a clean note');
  const b = await board(r, packet, 'build');
  assert.strictEqual(b.code, 0, 'the clean build works: ' + b.err);
  const f = pageFile(r, 'overview');
  assert.ok(f, 'the clean build writes a page');
  return { r, packet, f, good: fs.readFileSync(f, 'utf8') };
}

for (const [name, texts] of SCAN) {
  case_('[scan] ' + name, async () => {
    const dir = space();
    try {
      const { r, packet, f, good } = await scanRepo(dir);
      for (const text of texts) {
        plantNote(path.join(r, P), '001', text);
        const x = await board(r, packet, 'build');
        assert.strictEqual(x.code, 1, 'the build refuses the planted text: ' + x.code);
        assert.ok(x.err.includes('001') && /note/i.test(x.err), 'the refusal names the place: ' + x.err);
        assert.ok(!x.err.includes(text) && !x.out.includes(text), 'the refusal never repeats the text');
        assert.strictEqual(fs.readFileSync(f, 'utf8'), good, 'the old page stands');
      }
    } finally {
      gone(dir);
    }
  });
}

case_('[scan] plain words, versions and clean links are allowed', async () => {
  const dir = space();
  try {
    const { r, packet } = await scanRepo(dir);
    for (const text of ALLOWED) {
      await board(r, packet, 'note', '--item', '001', '--text', text);
      const x = await board(r, packet, 'build');
      assert.strictEqual(x.code, 0, 'the build allows this text: ' + x.err);
      const d = dataIn(r, 'overview');
      assert.ok(item(d, '001') && item(d, '001').note === text, 'the text reaches the page: ' + text);
    }
  } finally {
    gone(dir);
  }
});

// ---- Text
case_('[text] a dollar amp in a note reaches the page as text', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Draft') });
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'local');
    const text = 'cost ' + '$' + '&' + ' and ' + '$' + '1' + ' more';
    await board(r, packet, 'note', '--item', '001', '--text', text);
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    const f = pageFile(r, 'overview');
    assert.ok(f, 'the build writes a page');
    const d = dataOf(f);
    assert.ok(item(d, '001') && item(d, '001').note === text, 'the text survives whole: ' + JSON.stringify(item(d, '001')));
    assert.ok(fs.readFileSync(f, 'utf8').includes('$' + '&'), 'the page holds the characters as they are');
  } finally {
    gone(dir);
  }
});

case_('[text] a script tag in a spec title shows as text and never as markup', async () => {
  const dir = space();
  try {
    const tag = '<' + 'script' + '>' + 'alert' + '(1)' + '<' + '/script' + '>';
    const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One ' + tag, 'Draft') });
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'local');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    const f = pageFile(r, 'overview');
    assert.ok(f, 'the build writes a page');
    const d = dataOf(f);
    const it = item(d, '001');
    assert.ok(it && it.title === '001-one' && it.label === 'One ' + tag, 'the label survives as text: ' + JSON.stringify(it));
    const raw = fs.readFileSync(f, 'utf8');
    assert.ok(raw.includes('\\u003c'), 'every less than sign is escaped in the data');
    assert.ok(!raw.includes('<' + 'script' + '>' + 'alert'), 'no live tag stands in the page');
  } finally {
    gone(dir);
  }
});

case_('[text] a line separator in a note reaches the page as text', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Draft') });
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'local');
    const text = 'line' + String.fromCharCode(0x2028) + 'break';
    await board(r, packet, 'note', '--item', '001', '--text', text);
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    const f = pageFile(r, 'overview');
    assert.ok(f, 'the build writes a page');
    const d = dataOf(f);
    assert.ok(item(d, '001') && item(d, '001').note === text, 'the separator survives: ' + JSON.stringify(item(d, '001')));
    assert.ok(fs.readFileSync(f, 'utf8').includes('\\u2028'), 'the separator is escaped in the page source');
  } finally {
    gone(dir);
  }
});

// ---- Names
case_('[names] two packets with the same last name build two different pages', async () => {
  const dir = space();
  try {
    const A = 'specs/alpha/001-same';
    const B = 'specs/beta/001-same';
    const r = await repo(dir, { [A + '/spec.md']: spec('Same', 'Draft'), [B + '/spec.md']: spec('Same', 'Draft') });
    for (const d of [A, B]) {
      await board(r, path.join(r, d), 'set', '--answer', 'local');
      const x = await board(r, path.join(r, d), 'build');
      assert.strictEqual(x.code, 0, x.err);
    }
    const ps = pages(r);
    assert.deepStrictEqual(ps, ['alpha/001-same/board.html', 'beta/001-same/board.html'], 'each page stands beside its spec');
  } finally {
    gone(dir);
  }
});

case_('[names] a build and a none take the page of this board out of the specs root', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Draft') });
    const packet = path.join(r, P);
    const mark = (key) => '<head><meta name="progress-board" content="' + key + '"></head>';
    const own = path.join(r, 'specs', 'board--001-board--overview.html');
    const other = path.join(r, 'specs', 'board--002-other--overview.html');
    fs.writeFileSync(other, mark('002-other'));
    await board(r, packet, 'set', '--answer', 'local');
    // The board of an older version has none of the new ignore lines yet
    fs.writeFileSync(path.join(r, '.git/info/exclude'), '/specs/board--*.html\n/' + P + '/board-notes.json\n');
    for (const step of [['build'], ['set', '--answer', 'none']]) {
      fs.writeFileSync(own, mark('001-board'));
      const x = await board(r, packet, ...step);
      assert.strictEqual(x.code, 0, x.err);
      assert.ok(!fs.existsSync(own), step[0] + ' removes the old page');
      assert.ok(fs.existsSync(other), step[0] + ' leaves the page of another board');
    }
  } finally {
    gone(dir);
  }
});

case_('[names] a folder below a phase is a part of it and no item', async () => {
  const dir = space();
  try {
    const N = P + '/002-nested';
    const r = await repo(dir, {
      ...parent(P),
      ...phase(P + '/001-one', 'One', 'Draft'),
      [N + '/spec.md']: spec('Nested', 'Draft'),
      ...phase(N + '/001-a', 'A', 'Draft'),
      ...phase(N + '/002-b', 'B', 'Draft'),
    });
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'local');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    const d = dataIn(r, 'overview');
    const items = itemsOf(d);
    assert.deepStrictEqual(items.map((i) => i.id), ['001', '002']);
    assert.deepStrictEqual(items[1].parts.map((part) => part.path), [N + '/001-a', N + '/002-b']);
  } finally {
    gone(dir);
  }
});

case_('[names] two loop folders under one owner are two cards with their rows as parts', async () => {
  const dir = space();
  try {
    const A = P + '/001-alpha';
    const B = P + '/002-beta';
    const r = await repo(dir, { ...parent(P), ...loopPacket(A, ['same', 'x']), ...loopPacket(B, ['same', 'y']) });
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'local');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    const d = dataIn(r, 'overview');
    const items = itemsOf(d);
    assert.deepStrictEqual(items.map((i) => i.id), ['001', '002'], JSON.stringify(items.map((i) => i.id)));
    assert.deepStrictEqual(item(d, '001').parts.map((p) => p.title), ['same', 'x'], JSON.stringify(item(d, '001').parts));
    assert.deepStrictEqual(item(d, '002').parts.map((p) => p.title), ['same', 'y'], JSON.stringify(item(d, '002').parts));
  } finally {
    gone(dir);
  }
});

case_('[names] a loop item is titled by its id and labelled by its evidence bar', async () => {
  const dir = space();
  try {
    const r = await repo(dir, loopPacket(L, ['import-files']));
    const packet = path.join(r, L);
    await board(r, packet, 'set', '--answer', 'local');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    const it = item(dataIn(r, 'overview'), 'import-files');
    assert.ok(it && it.title === 'import-files', JSON.stringify(it));
    assert.strictEqual(it.label, 'the file import-files exists', JSON.stringify(it));
  } finally {
    gone(dir);
  }
});

case_('[names] a phase is titled by its folder and labelled by its spec', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'Photo archive', 'Draft') });
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'local');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    const it = item(dataIn(r, 'overview'), '001');
    assert.ok(it && it.title === '001-one' && it.label === 'Photo archive' && it.path === P + '/001-one', JSON.stringify(it));
  } finally {
    gone(dir);
  }
});

// ---- Ignore
case_('[ignore] a local build keeps pages and notes out of git status', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Draft') });
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'local');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    assert.strictEqual(pages(r).length, 1, pages(r).join());
    assert.ok(fs.existsSync(notesFile(path.join(r, P))), 'the notes exist');
    const st = await git(r, 'status', '--porcelain', '-uall');
    assert.strictEqual(st.out.trim(), '?? ' + P + '/board.json', 'git sees only the answer: ' + JSON.stringify(st.out));
    const ex = await git(r, 'rev-parse', '--git-path', 'info/exclude');
    const exFile = path.isAbsolute(ex.out.trim()) ? ex.out.trim() : path.join(r, ex.out.trim());
    const lines = fs.readFileSync(exFile, 'utf8').split('\n').filter((l) => /board/.test(l));
    assert.ok(lines.some((l) => /board\.html/.test(l)) && lines.some((l) => /board-notes/.test(l)), 'the ignore lines stand: ' + lines.join());
  } finally {
    gone(dir);
  }
});

case_('[ignore] the ignore lines stand once after a second set', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Draft') });
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'local');
    await board(r, packet, 'set', '--answer', 'local');
    const ex = await git(r, 'rev-parse', '--git-path', 'info/exclude');
    const exFile = path.isAbsolute(ex.out.trim()) ? ex.out.trim() : path.join(r, ex.out.trim());
    const lines = fs.readFileSync(exFile, 'utf8').split('\n').filter((l) => /board/.test(l));
    assert.ok(lines.length >= 2 && new Set(lines).size === lines.length, 'the lines stand once: ' + lines.join());
  } finally {
    gone(dir);
  }
});

case_('[ignore] a linked worktree writes its lines in the shared exclude file', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Draft') });
    const wt = path.join(dir, 'wt');
    await gitOk(r, 'worktree', 'add', '-q', wt, '-b', 'side');
    const packet = path.join(wt, P);
    await board(wt, packet, 'set', '--answer', 'local');
    const b = await board(wt, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    assert.strictEqual(pages(wt).length, 1, pages(wt).join());
    const st = await git(wt, 'status', '--porcelain', '-uall');
    assert.strictEqual(st.out.trim(), '?? ' + P + '/board.json', 'the worktree stays clean: ' + JSON.stringify(st.out));
    const ex = await git(wt, 'rev-parse', '--git-path', 'info/exclude');
    const exFile = path.isAbsolute(ex.out.trim()) ? ex.out.trim() : path.join(wt, ex.out.trim());
    assert.ok(/board\.html/.test(fs.readFileSync(exFile, 'utf8')), 'the shared exclude file holds the lines: ' + exFile);
  } finally {
    gone(dir);
  }
});

case_('[ignore] track yes leaves the pages visible to git', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Draft') });
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'local', '--track', 'yes');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    assert.strictEqual(pages(r).length, 1, pages(r).join());
    const st = await git(r, 'status', '--porcelain', '-uall');
    assert.ok(/board\.html/.test(st.out), 'the pages are visible: ' + JSON.stringify(st.out));
  } finally {
    gone(dir);
  }
});

// ---- Links. A bare repository takes the push so no network is needed, and the
// recorded address is the one the base is read from.
const HOST = 'github' + '.com';
const PROJECT = 'example' + '/project';
const HTTPS_URL = 'https://' + HOST + '/' + PROJECT + '.git';
const SSH_URL = 'git' + '@' + HOST + ':' + PROJECT + '.git';
const CRED_URL = 'https://' + 'token' + '123@' + HOST + '/' + PROJECT + '.git';
const BASE_URL = 'https://' + HOST + '/' + PROJECT + '/tree/main/';
const TOKEN = 'token' + '123';
const PUB_ONE = 'https://' + 'example' + '.com' + '/board/one';
const PUB_TWO = 'https://' + 'example' + '.com' + '/board/two';

async function liveRepo(dir, url) {
  const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Draft') });
  if (url) {
    const bare = path.join(dir, 'remote.git');
    await gitOk(dir, 'init', '-q', '--bare', bare);
    await gitOk(r, 'remote', 'add', 'origin', bare);
    await gitOk(r, 'push', '-q', '-u', 'origin', 'main');
    await gitOk(r, 'remote', 'set-url', 'origin', url);
  }
  return r;
}

case_('[links] a pushed folder links and an unpushed folder shows its path as text', async () => {
  const dir = space();
  try {
    const r = await liveRepo(dir, HTTPS_URL);
    write(r, phase(P + '/002-new', 'New', 'Draft'));
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'live');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    assert.strictEqual(pages(r).length, 2, pages(r).join());
    const live = dataIn(r, 'live');
    assert.ok(live, 'the live page carries data');
    assert.strictEqual(live.base, BASE_URL);
    assert.ok(item(live, '001') && !item(live, '001').nolink, 'the pushed folder links: ' + JSON.stringify(item(live, '001')));
    assert.strictEqual(item(live, '002') && item(live, '002').nolink, true, 'the unpushed folder shows its path as text: ' + JSON.stringify(item(live, '002')));
    const local = dataIn(r, 'overview');
    assert.ok(local && local.base === '../../', 'local pages use the relative base: ' + JSON.stringify(local && local.base));
    assert.ok(!item(local, '001').nolink && !item(local, '002').nolink, 'local pages link both');
  } finally {
    gone(dir);
  }
});

case_('[links] an ssh remote becomes an https base', async () => {
  const dir = space();
  try {
    const r = await liveRepo(dir, SSH_URL);
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'live');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    const live = dataIn(r, 'live');
    assert.ok(live && live.base === BASE_URL, JSON.stringify(live && live.base));
    assert.ok(!pages(r).some((p) => fs.readFileSync(path.join(r, 'specs', p), 'utf8').includes('git' + '@')), 'no ssh userinfo stands in a page');
  } finally {
    gone(dir);
  }
});

case_('[links] credentials in a remote address are dropped', async () => {
  const dir = space();
  try {
    const r = await liveRepo(dir, CRED_URL);
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'live');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    const live = dataIn(r, 'live');
    assert.ok(live && live.base === BASE_URL, JSON.stringify(live && live.base));
    assert.ok(!pages(r).some((p) => fs.readFileSync(path.join(r, 'specs', p), 'utf8').includes(TOKEN)), 'no credential stands in a page');
  } finally {
    gone(dir);
  }
});

case_('[links] a board without a remote has no base', async () => {
  const dir = space();
  try {
    const r = await liveRepo(dir, null);
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'live');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    const live = dataIn(r, 'live');
    assert.ok(live && !live.base, 'no remote, no base: ' + JSON.stringify(live && live.base));
    const local = dataIn(r, 'overview');
    assert.ok(local && local.base === '../../', JSON.stringify(local && local.base));
    const st = await board(r, packet, 'status');
    assert.ok(/^address: none$/m.test(st.out) && /^live page: none$/m.test(st.out), JSON.stringify(st.out));
  } finally {
    gone(dir);
  }
});

// ---- Theme
async function themeRepo(dir, theme) {
  const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Draft') });
  const packet = path.join(r, P);
  await board(r, packet, 'set', '--answer', 'local');
  const f = path.join(r, P, 'board.json');
  assert.ok(fs.existsSync(f), 'set writes the answer file');
  const b = JSON.parse(fs.readFileSync(f, 'utf8'));
  b.theme = theme;
  fs.writeFileSync(f, JSON.stringify(b));
  return { r, packet };
}

case_('[theme] a token from the tokens file takes its colour on the page', async () => {
  const dir = space();
  try {
    const { r, packet } = await themeRepo(dir, { '--canvas': '#123456' });
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    assert.ok(pages(r).some((p) => fs.readFileSync(path.join(r, 'specs', p), 'utf8').includes('#123456')), 'the colour stands in a page: ' + pages(r).join());
  } finally {
    gone(dir);
  }
});

case_('[theme] a theme key that is not a token is refused', async () => {
  const dir = space();
  try {
    const { r, packet } = await themeRepo(dir, { '--nothing': '#111111' });
    const x = await board(r, packet, 'build');
    assert.strictEqual(x.code, 1, 'the build refuses: ' + x.code);
    assert.ok(x.err.includes('--nothing'), 'the refusal names the key: ' + x.err);
  } finally {
    gone(dir);
  }
});

case_('[theme] a theme value that is not a plain colour is refused', async () => {
  const dir = space();
  try {
    const { r, packet } = await themeRepo(dir, { '--canvas': '#123456' });
    const f = path.join(r, P, 'board.json');
    for (const value of ['red;}' + '</style' + '><script', 'url(' + 'https://' + 'x.test' + '/a)']) {
      const b = JSON.parse(fs.readFileSync(f, 'utf8'));
      b.theme = { '--canvas': value };
      fs.writeFileSync(f, JSON.stringify(b));
      const x = await board(r, packet, 'build');
      assert.strictEqual(x.code, 1, 'the build refuses this value: ' + x.code);
    }
  } finally {
    gone(dir);
  }
});

// ---- Publish
case_('[publish] a second address that differs is refused unless replace is given', async () => {
  const dir = space();
  try {
    const r = await liveRepo(dir, HTTPS_URL);
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'live');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    const first = await board(r, packet, 'published', '--url', PUB_ONE, '--version', 'v1');
    assert.strictEqual(first.code, 0, first.err);
    const bj = path.join(r, P, 'board.json');
    assert.strictEqual(JSON.parse(fs.readFileSync(bj, 'utf8')).url, PUB_ONE);
    const notes = JSON.parse(fs.readFileSync(notesFile(path.join(r, P)), 'utf8'));
    assert.strictEqual(notes.published.version, 'v1');
    assert.ok(typeof notes.published.hash === 'string' && notes.published.hash.length > 0, 'a content hash is stored');
    const second = await board(r, packet, 'published', '--url', PUB_TWO);
    assert.strictEqual(second.code, 1, 'a second address is refused: ' + second.code);
    assert.ok(second.err.trim().length > 0, 'the refusal says why');
    assert.strictEqual(JSON.parse(fs.readFileSync(bj, 'utf8')).url, PUB_ONE, 'the first address stands');
    const replaced = await board(r, packet, 'published', '--url', PUB_TWO, '--replace');
    assert.strictEqual(replaced.code, 0, replaced.err);
    assert.strictEqual(JSON.parse(fs.readFileSync(bj, 'utf8')).url, PUB_TWO);
  } finally {
    gone(dir);
  }
});

case_('[publish] a live page behind the stored hash shows behind and current again', async () => {
  const dir = space();
  try {
    const r = await liveRepo(dir, HTTPS_URL);
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'live');
    let b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    let st = await board(r, packet, 'status');
    assert.ok(st.out.includes('\npage: ' + P + '/board.html\n') && /^address: none$/m.test(st.out) && /^live page: none$/m.test(st.out), JSON.stringify(st.out));
    const pub = await board(r, packet, 'published', '--url', PUB_ONE, '--version', 'v1');
    assert.strictEqual(pub.code, 0, pub.err);
    st = await board(r, packet, 'status');
    assert.ok(st.out.includes('address: ' + PUB_ONE) && /^live page: current$/m.test(st.out), JSON.stringify(st.out));
    await board(r, packet, 'note', '--now', 'Something new');
    b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    assert.ok(/^publish: .*\/board-live\.html/m.test(b.out) && b.out.includes(PUB_ONE), 'the build says where to publish: ' + JSON.stringify(b.out));
    st = await board(r, packet, 'status');
    assert.ok(/^live page: behind$/m.test(st.out), JSON.stringify(st.out));
    const again = await board(r, packet, 'published', '--url', PUB_ONE, '--version', 'v2');
    assert.strictEqual(again.code, 0, again.err);
    st = await board(r, packet, 'status');
    assert.ok(/^live page: current$/m.test(st.out), JSON.stringify(st.out));
  } finally {
    gone(dir);
  }
});

// ---- Todo
case_('[todo] todo names nothing because of a missing note', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Complete'), ...phase(P + '/002-two', 'Two', 'Draft') });
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'local');
    const x = await board(r, packet, 'todo');
    assert.strictEqual(x.code, 0, x.err);
    assert.ok(/nothing to write/.test(x.out), 'a missing note names nothing: ' + JSON.stringify(x.out));
    assert.ok(!/^001: /m.test(x.out), 'the done item without a note is not named: ' + JSON.stringify(x.out));
  } finally {
    gone(dir);
  }
});

case_('[todo] todo prints nothing to write when every item has a note', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Complete') });
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'local');
    await board(r, packet, 'note', '--item', '001', '--text', 'noted');
    const x = await board(r, packet, 'todo');
    assert.strictEqual(x.code, 0, x.err);
    assert.ok(/nothing to write/.test(x.out), JSON.stringify(x.out));
  } finally {
    gone(dir);
  }
});

case_('[todo] todo names other work a build would refuse', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Complete') });
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'local');
    await board(r, packet, 'note', '--other', 'Release', '--state', 'open', '--text', 'Waits');
    const file = path.join(packet, 'board-notes.json');
    const notes = JSON.parse(fs.readFileSync(file, 'utf8'));
    notes.other[0].note = '';
    fs.writeFileSync(file, JSON.stringify(notes));
    const x = await board(r, packet, 'todo');
    assert.strictEqual(x.code, 0, x.err);
    assert.ok(/^other work 1 has no note; write one with /m.test(x.out), JSON.stringify(x.out));
  } finally {
    gone(dir);
  }
});

// ---- Check
case_('[check] check names the faults of a broken page or says not checked', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Draft') });
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'local');
    await board(r, packet, 'build');
    let f = pageFile(r, 'overview');
    if (!f) {
      // No page was built, so plant one where the board would put it
      f = path.join(r, P, 'board.html');
      fs.writeFileSync(f, '<!doctype html><html><body>broken</body></html>');
    } else {
      const raw = fs.readFileSync(f, 'utf8');
      const planted = raw.replace(/--ink:[^;]+;/, '--ink:light-dark(#fafafa,#09090b);');
      fs.writeFileSync(f, planted === raw ? '<!doctype html><html><body>broken</body></html>' : planted);
    }
    const x = await board(r, packet, 'check');
    const said = x.out + x.err;
    if (x.code === 2 && /not checked:/.test(said)) return { skip: said.trim().split('\n')[0] };
    assert.strictEqual(x.code, 1, 'check exits 1 on a broken page: ' + x.code + ' ' + said.slice(0, 200));
    assert.ok(said.trim().length > 0, 'check names its faults');
  } finally {
    gone(dir);
  }
});

// ---- Keep-old-page
case_('[keep-old-page] a refused build keeps the old page bytes', async () => {
  const dir = space();
  try {
    const r = await repo(dir, loopPacket(L, ['import-files']));
    const packet = path.join(r, L);
    await board(r, packet, 'set', '--answer', 'local');
    await loopOk(r, packet, 'rebind', '--no-review');
    await finish(r, packet, 'import-files');
    await board(r, packet, 'note', '--item', 'import-files', '--text', 'a clean note');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    const f = pageFile(r, 'overview');
    assert.ok(f, 'the first build writes a page');
    const good = fs.readFileSync(f, 'utf8');
    assert.ok(dataOf(f), 'the first page carries data');
    plantNote(path.join(r, L), 'import-files', SCAN[1][1][0]);
    const x = await board(r, packet, 'build');
    assert.strictEqual(x.code, 1, 'the second build is refused: ' + x.code);
    assert.strictEqual(fs.readFileSync(f, 'utf8'), good, 'the old page stands');
  } finally {
    gone(dir);
  }
});

case_('[keep-old-page] a build after new work without notes writes a new page', async () => {
  const dir = space();
  try {
    const r = await repo(dir, loopPacket(L, ['import-files', 'find-faces']));
    const packet = path.join(r, L);
    await board(r, packet, 'set', '--answer', 'local');
    await loopOk(r, packet, 'rebind', '--no-review');
    await finish(r, packet, 'import-files');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    const f = pageFile(r, 'overview');
    assert.ok(f, 'the first build writes a page');
    const good = fs.readFileSync(f, 'utf8');
    await finish(r, packet, 'find-faces');
    const x = await board(r, packet, 'build');
    assert.strictEqual(x.code, 0, 'the second build needs no note either: ' + x.code + ' ' + x.err);
    assert.notStrictEqual(fs.readFileSync(f, 'utf8'), good, 'the page is written again');
    const it = item(dataIn(r, 'overview'), 'find-faces');
    assert.ok(it && it.state === 'done', 'the new work stands on the page: ' + JSON.stringify(it));
  } finally {
    gone(dir);
  }
});

// ---- Show. The one command reads, checks, builds and prints a few lines.
// The lines of a show answer, by their key.
function showLines(out) {
  const lines = {};
  for (const l of out.trim().split('\n')) {
    const m = /^([a-z]+): (.*)$/.exec(l);
    if (m) lines[m[1]] = m[2];
  }
  return lines;
}

case_('[show] --out writes one page outside the packet and changes nothing in it', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Complete'), ...phase(P + '/002-two', 'Two', 'Draft') });
    const packet = path.join(r, P);
    const out = path.join(dir, 'out');
    const before = (await gitOk(r, 'status', '--porcelain', '--ignored')).out;
    const x = await board(r, packet, 'show', '--out', out);
    assert.strictEqual(x.code, 0, x.err);
    assert.ok(x.out.trim().split('\n').length <= 10, 'at most ten lines: ' + JSON.stringify(x.out));
    const lines = showLines(x.out);
    assert.ok(lines.page && lines.page.startsWith(out), 'the page stands in the out folder: ' + lines.page);
    assert.ok(fs.existsSync(lines.page), 'the page is written');
    assert.ok(lines.title.length > 0, 'it names a title');
    assert.strictEqual(lines.live, 'none', 'no address is known yet');
    assert.strictEqual(lines.state, '2 items, 1 done, 0 running, 0 review, 1 open, 0 unknown', 'the counts are right: ' + lines.state);
    assert.ok(lines.next.length > 10, 'it says what comes next');
    assert.strictEqual(itemsOf(dataOf(lines.page)).length, 2, 'the one page holds every item');
    assert.strictEqual((await gitOk(r, 'status', '--porcelain', '--ignored')).out, before, 'nothing changed in the repository');
    assert.ok(!fs.existsSync(path.join(r, P, 'board.json')), 'no answer is stored');
    assert.ok(!fs.existsSync(notesFile(path.join(r, P))), 'no notes file is written');
    assert.ok(!fs.existsSync(path.join(r, P, 'board.lock')), 'no lock is left behind');
    // With a stored answer the stored files stay byte for byte what they were.
    await board(r, packet, 'set', '--answer', 'local');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    const answer = fs.readFileSync(path.join(r, P, 'board.json'), 'utf8');
    const notes = fs.readFileSync(notesFile(path.join(r, P)), 'utf8');
    const y = await board(r, packet, 'show', '--out', out);
    assert.strictEqual(y.code, 0, y.err);
    assert.strictEqual(fs.readFileSync(path.join(r, P, 'board.json'), 'utf8'), answer, 'the stored answer is untouched');
    assert.strictEqual(fs.readFileSync(notesFile(path.join(r, P)), 'utf8'), notes, 'the stored notes are untouched');
  } finally {
    gone(dir);
  }
});

case_('[show] without --out the answer becomes live and the build runs as today', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Complete') });
    const packet = path.join(r, P);
    const x = await board(r, packet, 'show');
    assert.strictEqual(x.code, 0, x.err);
    const lines = showLines(x.out);
    assert.strictEqual(JSON.parse(fs.readFileSync(path.join(r, P, 'board.json'), 'utf8')).answer, 'live', 'the typed show is the yes');
    assert.ok(fs.existsSync(notesFile(path.join(r, P))), 'the notes file is created');
    assert.strictEqual(pages(r).length, 2, 'the build writes the local and the live page: ' + pages(r).join());
    assert.ok(lines.page.endsWith('/board-live.html') && fs.existsSync(lines.page), 'the page to put online is the live page: ' + lines.page);
    assert.strictEqual(lines.local, P + '/board.html', 'the page to open without an artifact tool is named');
    const pub = await board(r, packet, 'published', '--url', PUB_ONE);
    assert.strictEqual(pub.code, 0, pub.err);
    const again = showLines((await board(r, packet, 'show')).out);
    assert.ok(again.live.includes(PUB_ONE), 'the known address is shown: ' + again.live);
    assert.ok(/^The live page is current/.test(again.next) && !again.page, 'an unchanged board ends after one call: ' + again.next);
    await board(r, packet, 'note', '--now', 'Something new');
    const later = showLines((await board(r, packet, 'show')).out);
    assert.ok(later.page && /new version/.test(later.next), 'a changed board asks for an update: ' + later.next);
    const update = await board(r, packet, 'published', '--version', 'v2');
    assert.strictEqual(update.code, 0, 'an update needs no address: ' + update.err);
    assert.ok(/is current/.test(showLines((await board(r, packet, 'show')).out).next), 'the update is stored');
  } finally {
    gone(dir);
  }
});

case_('[show] a board with --out keeps its notes, address and version beside its page', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Complete') });
    const packet = path.join(r, P);
    const out = ['--out', path.join(dir, 'out')];
    const before = fs.readdirSync(packet).join();
    const note = await board(r, packet, 'note', '--now', 'Told outside', ...out);
    assert.strictEqual(note.code, 0, note.err);
    const first = showLines((await board(r, packet, 'show', ...out)).out);
    assert.ok(fs.readFileSync(first.page, 'utf8').includes('Told outside'), 'the page holds the note');
    const pub = await board(r, packet, 'published', '--url', PUB_ONE, '--version', 'v1', ...out);
    assert.strictEqual(pub.code, 0, pub.err);
    assert.ok(/is current/.test(showLines((await board(r, packet, 'show', ...out)).out).next), 'the publish is stored');
    await board(r, packet, 'note', '--now', 'Told again', ...out);
    const later = showLines((await board(r, packet, 'show', ...out)).out);
    assert.ok(later.live.includes(PUB_ONE) && later.version === 'v1', 'an update knows address and version: ' + JSON.stringify(later));
    assert.strictEqual(fs.readdirSync(packet).join(), before, 'nothing is written in the packet');
  } finally {
    gone(dir);
  }
});

case_('[notes] one file writes the whole story, and a fault stores nothing', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Complete'), ...phase(P + '/002-two', 'Two', 'Complete') });
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'local');
    const file = path.join(dir, 'notes.json');
    const send = (given) => {
      fs.writeFileSync(file, JSON.stringify(given));
      return board(r, packet, 'note', '--file', file);
    };
    const topic = { title: 'First', before: 'By hand.', change: 'It is new.', after: 'By itself.', specs: ['001'] };
    const ok = await send({ purpose: 'Why it exists', changes: [topic], made: [{ title: 'A', detail: 'Chosen.' }] });
    assert.strictEqual(ok.code, 0, ok.err);
    const stored = fs.readFileSync(notesFile(packet), 'utf8');
    for (const bad of [{ changes: [{ ...topic, after: ' ' }] }, { changes: [{ ...topic, specs: ['099'] }] }, { items: {} }, []]) {
      const x = await send(bad);
      assert.strictEqual(x.code, 1, 'refused: ' + JSON.stringify(bad));
      assert.strictEqual(fs.readFileSync(notesFile(packet), 'utf8'), stored, 'nothing is stored');
    }
    const story = await board(r, packet, 'story');
    assert.ok(/^002: /m.test(story.out) && !/^001: /m.test(story.out), 'story names only what no topic tells: ' + story.out);
    await board(r, packet, 'build');
    assert.deepStrictEqual(dataIn(r, 'overview').changes, [topic]);
  } finally {
    gone(dir);
  }
});

case_('[show] a stored none becomes live', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Complete') });
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'none');
    const x = await board(r, packet, 'show');
    assert.strictEqual(x.code, 0, x.err);
    assert.strictEqual(JSON.parse(fs.readFileSync(path.join(r, P, 'board.json'), 'utf8')).answer, 'live', 'the person now asks for a board');
  } finally {
    gone(dir);
  }
});

case_('[show] a stored local stays local', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Complete') });
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'local');
    const x = await board(r, packet, 'show');
    assert.strictEqual(x.code, 0, x.err);
    const lines = showLines(x.out);
    assert.strictEqual(JSON.parse(fs.readFileSync(path.join(r, P, 'board.json'), 'utf8')).answer, 'local', 'the owner chose local files');
    assert.ok(fs.existsSync(lines.page), 'the local page is named: ' + lines.page);
    assert.ok(/stays local/.test(lines.next), 'nobody is told to put it online: ' + lines.next);
  } finally {
    gone(dir);
  }
});

case_('[show] a secret stops the page with exit 1 and nothing is written', async () => {
  const dir = space();
  try {
    const secret = 'sk' + '-ant-' + 'api03-' + 'A1b2C3d4'.repeat(6);
    const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'Key ' + secret, 'Complete') });
    const out = path.join(dir, 'out');
    const x = await board(r, path.join(r, P), 'show', '--out', out);
    assert.strictEqual(x.code, 1, 'the secret stops the page: ' + x.code);
    assert.ok(/^problem: .+; .+/m.test(x.err), 'a problem is one line with its repair: ' + x.err);
    assert.ok(!x.err.includes(secret) && !x.out.includes(secret), 'the secret is never repeated');
    assert.ok(!fs.existsSync(path.join(out, 'board.html')), 'no page is written');
    assert.ok(!fs.existsSync(path.join(r, P, 'board.json')), 'nothing is stored in the packet');
  } finally {
    gone(dir);
  }
});

case_('[show] --out links only where the live page would', async () => {
  const dir = space();
  try {
    const r = await liveRepo(dir, HTTPS_URL);
    write(r, phase(P + '/002-new', 'New', 'Draft'));
    const out = path.join(dir, 'out');
    const x = await board(r, path.join(r, P), 'show', '--out', out);
    assert.strictEqual(x.code, 0, x.err);
    const d = dataOf(showLines(x.out).page);
    assert.ok(d && d.base === BASE_URL, 'the out page carries the https base: ' + JSON.stringify(d && d.base));
    assert.ok(item(d, '001') && !item(d, '001').nolink, 'the pushed folder links');
    assert.strictEqual(item(d, '002') && item(d, '002').nolink, true, 'the unpushed folder shows its path as text');
  } finally {
    gone(dir);
  }
});

// ---- Docs. The command file and the show answer stay short, so a reader pays little.
case_('[docs] the command file stays short and show prints four to ten lines', async () => {
  const dir = space();
  try {
    // Six folders up from this file is the repository root that holds the command
    const root = path.join(__dirname, '..', '..', '..', '..', '..', '..');
    const bytes = fs.statSync(path.join(root, '.skilled', 'commands', 'design', 'board.md')).size;
    assert.ok(bytes <= 2000, 'the command file stays at most 2000 bytes: ' + bytes);
    const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Complete') });
    const x = await board(r, path.join(r, P), 'show', '--out', path.join(dir, 'out'));
    assert.strictEqual(x.code, 0, x.err);
    const lines = x.out.trim().split('\n').length;
    assert.ok(lines >= 4 && lines <= 10, 'show prints four to ten lines: ' + lines);
  } finally {
    gone(dir);
  }
});

// ---- Documents. The texts go into the local page only, after the scan and right
// before the write. A live page, an out page and a page meant for git hold none.
case_('[docs] the local page holds the text of its documents', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Draft') });
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'local');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    const f = pageFile(r, 'overview');
    assert.ok(f, 'the build writes the local page');
    const key = P + '/001-one/spec.md';
    const text = fs.readFileSync(path.join(r, P, '001-one', 'spec.md'), 'utf8');
    const docs = docsOf(f) || {};
    assert.strictEqual(docs[key], text, 'the docs hold the spec byte for byte: ' + Object.keys(docs).join());
    // Show without --out writes the local page with the texts too
    const x = await board(r, packet, 'show');
    assert.strictEqual(x.code, 0, x.err);
    assert.strictEqual((docsOf(f) || {})[key], text, 'the shown local page holds the spec too');
  } finally {
    gone(dir);
  }
});

case_('[docs] the live page and the out page hold no text', async () => {
  const dir = space();
  try {
    const r = await liveRepo(dir, HTTPS_URL);
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'live');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    const local = docsOf(pageFile(r, 'overview')) || {};
    assert.ok(Object.keys(local).length > 0, 'the local page holds the texts: ' + Object.keys(local).join());
    assert.deepStrictEqual(docsOf(pageFile(r, 'live')), {}, 'the live page holds none');
    const out = path.join(dir, 'out');
    const x = await board(r, packet, 'show', '--out', out);
    assert.strictEqual(x.code, 0, x.err);
    assert.deepStrictEqual(docsOf(path.join(out, 'board.html')), {}, 'the out page holds none');
  } finally {
    gone(dir);
  }
});

case_('[docs] a document with a token is left out and a home path is kept', async () => {
  const dir = space();
  try {
    const token = 'gh' + 'p_' + 'a1B2'.repeat(9);
    const home = '/' + 'Users' + '/' + 'anna' + '/files/x';
    const r = await repo(dir, {
      ...parent(P),
      ...phase(P + '/001-one', 'One', 'Draft'),
      [P + '/001-one/secret.md']: 'the token ' + token + ' stands here\n',
      [P + '/001-one/home.md']: 'see ' + home + ' for the notes\n',
    });
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'local');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, 'the build does not stop on a document: ' + b.err);
    const docs = docsOf(pageFile(r, 'overview')) || {};
    const keys = Object.keys(docs);
    assert.ok(!keys.some((k) => k.endsWith('secret.md')), 'the document with the token is left out: ' + keys.join());
    assert.strictEqual(docs[P + '/001-one/home.md'], 'see ' + home + ' for the notes\n', 'the document with the home path is kept: ' + keys.join());
    assert.ok(!JSON.stringify(docs).includes(token), 'the token never reaches the page');
  } finally {
    gone(dir);
  }
});

case_('[docs] a document that holds a script close or a data line breaks nothing', async () => {
  const dir = space();
  try {
    const tricky = 'a close ' + '</script' + '> and a data line const D = { inside\n';
    const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Draft'), [P + '/001-one/tricky.md']: tricky });
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'local');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    const f = pageFile(r, 'overview');
    const raw = fs.readFileSync(f, 'utf8');
    assert.strictEqual((raw.match(/id="docs"/g) || []).length, 1, 'the page has one docs block');
    const d = dataOf(f);
    assert.ok(d && Array.isArray(d.groups), 'the data still reads out of the page');
    assert.strictEqual((docsOf(f) || {})[P + '/001-one/tricky.md'], tricky, 'the text survives whole');
  } finally {
    gone(dir);
  }
});

case_('[docs] a page meant for git holds no text', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Draft') });
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'local', '--track', 'yes');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    assert.deepStrictEqual(docsOf(pageFile(r, 'overview')), {}, 'the tracked page holds no texts');
  } finally {
    gone(dir);
  }
});
