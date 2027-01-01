// ───────────────────────────────────────────────────────────────────
// MODULE: Board Records Tests
// ───────────────────────────────────────────────────────────────────
'use strict';

// Cases for the state reader. The cases that only read share one repository,
// because each owner folder in it is a board of its own; runner cases keep their own.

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
const LOOP = path.join(__dirname, '..', '..', '..', '..', 'system-deep-loop', 'deep-loop', 'scripts', 'loop.cjs');
const { readBoard } = require(path.join(__dirname, '..', 'lib', 'records.cjs'));

// ─────────────────────────────────────────────────────────────────────────────
// 3. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

// ---- Running commands. A refusal is a result, so nothing here throws.
function run(cmd, args, opt = {}) {
  return new Promise((resolve) => {
    execFile(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 24, timeout: 30000, ...opt }, (err, stdout, stderr) => {
      const ran = !!err && typeof err.code === 'number';
      resolve({ code: err ? (ran ? err.code : 1) : 0, out: stdout || '', err: err && !ran ? String(err.message || err) : stderr || '' });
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
const loop = (cwd, packet, cmd, ...args) =>
  run(NODE, [LOOP, cmd, '--packet', packet, ...args], { cwd, env: { ...process.env, DEEP_LOOP_RUN_INDEX: path.join(cwd, '.git', 'run-index.jsonl') } });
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
// A spec text with a predecessor row and a Dependencies section, for the from cases
const specFrom = (title, status, predecessor, dependencies) =>
  spec(title, status) +
  (predecessor === null ? '' : '| **Predecessor** | ' + predecessor + ' |\n') +
  '\n## Phase Context\n\n**Dependencies**:\n' + dependencies + '\n\n**Deliverables**:\n- x\n';
const LOOP_HEAD = '---\ntitle: "Loop: x"\n---\n\n| id | after | executor | mutates | evidence bar | verify |\n|---|---|---|---|---|---|\n';
function loopPacket(dir, ids) {
  return {
    [dir + '/spec.md']: spec('Import loop', 'In Progress'),
    [dir + '/goal.md']: goal(' ', '| D2 | Loop: list. Round cap: at most 3 rounds. No-progress exit: stop after 3 failures. |\n'),
    [dir + '/loop.md']: LOOP_HEAD + ids.map((i) => '| ' + i + ' | | local agent | yes | the file ' + i + ' exists | test -f done/' + i + ' |').join('\n') + '\n',
  };
}
const parent = (dir) => ({ [dir + '/spec.md']: spec('Board', 'Draft'), [dir + '/goal.md']: goal(' ') });
const rotationGoal = goal(' ', '| D2 | Loop: rotation. Round cap: at most 3 rotations. No-progress exit: stop after 3 failures. |\n');
const listGoal = goal(' ', '| D2 | Loop: list. Round cap: at most 3 rounds. No-progress exit: stop after 3 failures. |\n');
const rotationLoop = LOOP_HEAD + '| test | | local agent | yes | the file test exists | test -f done/test |\n\nrepeat: test over A, B\n';
// The no-progress case stops after two failures instead of three, to save rounds
const cappedLoop = rotationLoop + 'failure cap: 2\n';
// ---- A folder per case, removed when the process ends
const spaces = [];
process.on('exit', () => spaces.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
function space() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'records-cases-'));
  spaces.push(d);
  return d;
}
const gone = (dir) => fs.rmSync(dir, { recursive: true, force: true });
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
  await gitOk(root, 'config', 'core.excludesFile', '/dev/null');
  write(root, { 'README.md': 'x\n', ...files });
  await gitOk(root, 'add', '-A');
  await gitOk(root, 'commit', '-qm', 'start');
  return root;
}
// ---- The board data, read straight from the state reader
const itemsOf = (d) => (d && d.groups ? d.groups.flatMap((g) => g.items || []) : []);
const item = (d, id) => itemsOf(d).find((i) => i.id === id);
const stateOf = (d, id) => {
  const i = item(d, id);
  return i ? i.state + (i.flag ? '/' + i.flag : '') : 'missing';
};
// ---- Cases run side by side: top level tests wait one at a time, so each case
// starts its work when it is declared and its test only waits for the result.
const SLOTS = 12;
let active = 0;
const waiting = [];
function case_(name, fn) {
  const p = (async () => {
    if (active >= SLOTS) await new Promise((r) => waiting.push(r));
    else active += 1;
    try {
      return await fn();
    } finally {
      const next = waiting.shift();
      if (next) next();
      else active -= 1;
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
// ---- The shared repository. Every owner folder below is a board of its own.
// B1 holds the fixture texts, one phase folder per text, each with its own number.
const B1 = 'specs/101-texts';
const HEAD = '---\ntitle: "Feature Specification: One"\n---\n# Feature Specification: One\n\n';
const META = '## 1. METADATA\n\n| Field | Value |\n|-------|-------|\n| **Level** | 1 |\n| **Status** | Incomplete |\n';
const STATUS_TABLE = '| Field | Value |\n|-------|-------|\n| **Status** | Complete |\n';
// [folder, files beside the standard complete phase, expected state, expected open boxes]
const TEXT_CASES = [
  ['001-fenced-status', { 'spec.md': HEAD + '```markdown\n' + STATUS_TABLE + '```\n\n' + META }, 'unknown'],
  ['002-commented-status', { 'spec.md': HEAD + '<!--\n' + STATUS_TABLE + '-->\n\n' + META }, 'unknown'],
  ['003-indented-status', { 'spec.md': HEAD + '    | Status | Complete |\n    |--------|----------|\n\n' + META }, 'unknown'],
  ['004-header-status', { 'spec.md': HEAD + '## 1. METADATA\n\n| Status | Complete |\n|--------|----------|\n| Deploy | Incomplete |\n' }, 'unknown'],
  ['005-unclosed-fence', { 'spec.md': HEAD + '```markdown\n' + STATUS_TABLE }, 'unknown'],
  ['006-fenced-criteria', { 'goal.md': '# Goal: x\n\n## 3. COMPLETION CRITERIA\n\n- [x] First criterion.\n\n```markdown\n# example\n```\n\n- [ ] Second criterion.\n\n## 4. LOG\n' }, 'done', 1],
  ['007-fenced-box', { 'tasks.md': '# Tasks: x\n\n```\n- [ ] example box\n```\n\n- [x] Real task\n' }, 'done'],
  ['008-numbered-box', { 'tasks.md': '# Tasks: x\n\n1. [ ] ship\n2. [x] document\n' }, 'done', 1],
  ['009-paren-box', { 'tasks.md': '# Tasks: x\n\n1) [ ] ship\n' }, 'done', 1],
  ['010-quoted-box', { 'tasks.md': '# Tasks: x\n\n- [x] done\n\n> - [ ] ship\n' }, 'done', 1],
  ['011-second-table-unmet', { 'acceptance-criteria.md': '# Acceptance\n\n| AC-ID | Status |\n|--|--|\n| A1 | Met |\n\n| AC-ID | Status |\n|--|--|\n| A2 | Unmet |\n' }, 'done', 1],
  ['012-heading-above-table', { 'acceptance-criteria.md': '# Acceptance\n\n## Acceptance | ship\n| AC-ID | Text | Status |\n|--|--|--|\n| A1 | x | Unmet |\n' }, 'done', 1],
  ['013-second-criteria', { 'goal.md': '# Goal: x\n\n## Completion criteria\n\n- [x] First.\n\n## More detail\n\n## Completion criteria\n\n- [ ] Second.\n' }, 'done', 1],
  ['014-indented-heading', { 'goal.md': '# Goal: x\n\n## Completion criteria\n\n- [x] First.\n\n    # example\n\n- [ ] Second.\n\n## Log\n' }, 'done', 1],
  ['015-underlined-heading', { 'goal.md': '# Goal: x\n\nCompletion criteria\n-------------------\n\n- [ ] Only criterion.\n\nLog\n---\n' }, 'done', 1],
  ['016-no-criteria-box', { 'goal.md': '# Goal: x\n\n## Notes\n\n- [ ] An unticked box beside no criteria section.\n' }, 'done', 1],
  ['017-unreadable-tasks', {}, 'unknown'],
  ['018-outside-spec', {}, 'unknown'],
];

// B2 unreadable loop files, B3 shared ids, B3B nested loops, B4 colliding ids,
// B5 an unreadable loop with a tie, B6 a prefixed tie, B7 an included phase,
// B8 mark fixtures, B9 a fenced heading, B10 phases beside their own loop
const B2 = 'specs/102-loopfile';
const B3 = 'specs/103-shared';
const B3B = 'specs/110-nested';
const B4 = 'specs/104-ids';
const B5 = 'specs/106-tied';
const B6 = 'specs/108-solo';
const B7 = 'specs/105-owner';
const INC = 'specs/109-include';
const B8 = 'specs/107-marks';
const B9 = 'specs/111-title';
const B10 = 'specs/112-both';

const MARKS = [
  ['001-comment', '- [x] a\n<!-- never closed\n- [ ] b\n', 'done', 1],
  ['002-fence', '- [x] a\n```\n- [ ] b\n', 'done', 1],
  ['003-inline', '- [x] handles `<!--` marks\n- [ ] b\n\n<!-- note -->\n', 'done', 1],
  ['004-longer', '- [x] a\n````\n```\n- [ ] example\n````\n', 'done'],
  ['005-two', '- [x] a <!-- one --> <!-- - [ ] two -->\n<!--\n- [ ] example\n-->\n', 'done'],
  ['006-info', '```\n- [ ] example\n```js\n```\n- [ ] b\n', 'done', 1],
];

let sharedPromise = null;
function sharedRepo() {
  if (!sharedPromise) sharedPromise = buildShared();
  return sharedPromise;
}
async function buildShared() {
  const dir = space();
  const files = { ...parent(B1) };
  for (const [folder, rel] of TEXT_CASES) {
    const d = B1 + '/' + folder;
    Object.assign(files, phase(d, folder, 'Complete', folder === '017-unreadable-tasks' ? { t: null } : {}));
    for (const [f, text] of Object.entries(rel)) files[d + '/' + f] = text;
  }
  Object.assign(
    files,
    parent(B2),
    phase(B2 + '/001-ship', 'Ship it', 'Complete'),
    loopPacket(B2 + '/002-loop', ['alpha']),
    phase(B2 + '/003-one', 'One', 'Complete'),
    phase(B2 + '/005-ship2', 'Ship two', 'Complete'),
    parent(B3),
    phase(B3 + '/001-one', 'One', 'Complete'),
    loopPacket(B3 + '/002-alpha', ['test']),
    loopPacket(B3 + '/003-beta', ['test']),
    parent(B3B),
    { [B3B + '/001-pa/spec.md']: spec('Parent A', 'Draft') },
    loopPacket(B3B + '/001-pa/001-loop', ['test']),
    { [B3B + '/002-pb/spec.md']: spec('Parent B', 'Draft') },
    loopPacket(B3B + '/002-pb/001-loop', ['test']),
    parent(B4),
    phase(B4 + '/001-one', 'One', 'Draft'),
    loopPacket(B4 + '/002-loop', ['001']),
    parent(B5),
    phase(B5 + '/001-one', 'One', 'Complete'),
    loopPacket(B5 + '/002-loop', ['test']),
    parent(B6),
    phase(B6 + '/001-one', 'One', 'Complete'),
    loopPacket(B6 + '/002-alpha', ['test']),
    parent(B7),
    phase(B7 + '/001-one', 'One', 'Draft'),
    { [INC + '/spec.md']: spec('Include', 'Draft') },
    phase(INC + '/001-two', 'Two', 'Draft'),
    { [B8 + '/spec.md']: spec('Parent', 'Phase Parent') },
    { [B9 + '/spec.md']: '---\ntitle: "Feature Specification: Real Title"\n---\n```md\n# Example\n```\n# Feature Specification: Real Title\n\n## 1. METADATA\n\n| Field | Value |\n|-------|-------|\n| **Level** | 1 |\n| **Created** | 2027-01-01 |\n' },
    phase(B9 + '/001-one', 'One', 'Draft'),
    loopPacket(B10, ['solo']),
    phase(B10 + '/001-one', 'One', 'Draft')
  );
  // A truncated row beside a valid one, and a blank line before a further row
  files[B2 + '/002-loop/loop.md'] =
    LOOP_HEAD + '| alpha | | local agent | yes | the file alpha exists | test -f done/alpha |\n| ship | | local agent |\n\n| ship2 | | local agent | yes | the file ship2 exists | test -f done/ship2 |\n';
  files[B5 + '/002-loop/loop.md'] = '';
  for (const [name, body] of MARKS) {
    files[B8 + '/' + name + '/spec.md'] = spec(name, 'Complete');
    files[B8 + '/' + name + '/tasks.md'] = body;
  }
  const r = await repo(dir, files);
  // A directory where a record should be, a spec.md that points outside the specs
  // tree, and a loop.md that dangles: each exists by name but cannot be read.
  fs.mkdirSync(path.join(r, B1, '017-unreadable-tasks', 'tasks.md'));
  fs.writeFileSync(path.join(dir, 'private-document.md'), '# Secret Project: hidden\n\n| Field | Value |\n|-------|-------|\n| **Status** | Complete |\n');
  fs.rmSync(path.join(r, B1, '018-outside-spec', 'spec.md'));
  fs.symlinkSync(path.join(dir, 'private-document.md'), path.join(r, B1, '018-outside-spec', 'spec.md'));
  fs.symlinkSync(path.join(r, 'no-such-file.md'), path.join(r, B2, '003-one', 'loop.md'));
  return r;
}
// ---- The fixture texts decide their phases, one read over the whole table
case_('[texts] every fixture text decides its phase', async () => {
  const r = await sharedRepo();
  const d = readBoard(path.join(r, B1), { notes: {}, repoRoot: r });
  for (const [folder, , expect, open] of TEXT_CASES) {
    const id = folder.slice(0, 3);
    assert.strictEqual(stateOf(d, id), expect, folder + ' reads ' + stateOf(d, id) + ', expected ' + expect);
    assert.strictEqual(item(d, id).open, open, folder + ' counts open ' + item(d, id).open + ', expected ' + open);
  }
  const outside = item(d, '018');
  assert.ok(outside && outside.title !== 'Secret Project: hidden', 'the outside heading does not enter: ' + JSON.stringify(outside));
});
// ---- A loop below the owner gives parts, never items
case_('[loop-file] a loop below the owner gives parts, and every phase answers to its own record', async () => {
  const r = await sharedRepo();
  const d = readBoard(path.join(r, B2), { notes: {}, repoRoot: r });
  assert.strictEqual(stateOf(d, '001'), 'done', 'the dropped row decides nothing: ' + stateOf(d, '001'));
  assert.strictEqual(stateOf(d, '005'), 'done', 'the row after a blank line decides nothing: ' + stateOf(d, '005'));
  const loop = item(d, '002');
  assert.ok(loop, 'the loop folder is one item: ' + JSON.stringify(itemsOf(d).map((i) => i.id)));
  assert.strictEqual(loop.state, 'running', 'its own record decides: ' + loop.state);
  assert.deepStrictEqual(loop.parts.map((p) => p.title), ['alpha', 'ship', 'ship2'], 'the rows are its parts: ' + JSON.stringify(loop.parts));
  assert.ok(loop.parts.every((p) => p.state === 'unknown'), 'a refused loop gives unknown parts: ' + JSON.stringify(loop.parts));
  const dangling = item(d, '003');
  assert.ok(dangling && dangling.state === 'done', 'an unreadable loop leaves the own record: ' + JSON.stringify(dangling));
  assert.deepStrictEqual(dangling.parts, [], 'an unreadable loop gives no parts');
  assert.ok(!item(d, '003-one'), 'the folder is no row of its own: ' + JSON.stringify(itemsOf(d).map((i) => i.id)));
});
// ---- Loop folders below the owner are cards of their own, and a tie to a row
// that is no item counts as unknown, so its phase is never Done
case_('[shared-ids] two loop folders are two cards, and an unanswered tie holds the phase unknown', async () => {
  const r = await sharedRepo();
  const owner = path.join(r, B3);
  const notes = {
    items: {
      test: { note: 'the old note', title: 'Old title', phase: '001-one' },
      '002/test': { note: 'tied note', title: null, phase: '001-one' },
    },
  };
  const d = readBoard(owner, { notes, repoRoot: r });
  const ids = itemsOf(d).map((i) => i.id);
  assert.deepStrictEqual(ids, ['001', '002', '003'], 'the folders are the items: ' + ids.join());
  for (const id of ['002', '003']) {
    const card = item(d, id);
    assert.ok(card.parts.some((p) => p.title === 'test'), 'the row is a part of ' + id + ': ' + JSON.stringify(card.parts));
  }
  assert.ok(!itemsOf(d).some((i) => i.id.endsWith('test')), 'no row is an item: ' + ids.join());
  assert.strictEqual(stateOf(d, '001'), 'unknown', 'the unanswered tie prevents Done: ' + stateOf(d, '001'));
});
case_('[shared-ids] a loop below a phase flattens into the parts of that phase', async () => {
  const r = await sharedRepo();
  const d = readBoard(path.join(r, B3B), { notes: {}, repoRoot: r });
  const ids = itemsOf(d).map((i) => i.id);
  assert.deepStrictEqual(ids, ['001', '002'], 'the parents are the items: ' + ids.join());
  for (const id of ['001', '002']) {
    const card = item(d, id);
    assert.ok(card.parts.some((p) => p.title === 'test'), 'the nested row is a part of ' + id + ': ' + JSON.stringify(card.parts));
    assert.ok(card.parts.some((p) => /001-loop$/.test(p.path)), 'the loop folder is a part too: ' + JSON.stringify(card.parts));
  }
  assert.strictEqual(d.groups.length, 1, 'one group holds both cards: ' + JSON.stringify(d.groups.map((g) => g.id)));
});
// ---- A tie to a row that is no item is never answered, so it holds the phase unknown
case_('[tied] a tie to a row below the owner keeps the phase unknown', async () => {
  const r = await sharedRepo();
  const solo = readBoard(path.join(r, B6), { notes: { items: { '002/test': { note: 'tied note', title: null, phase: '001-one' } } }, repoRoot: r });
  assert.strictEqual(stateOf(solo, '001'), 'unknown', 'the tie names no item on the board: ' + stateOf(solo, '001'));
  const broken = readBoard(path.join(r, B5), { notes: { items: { test: { note: 'tied note', title: null, phase: '001-one' } } }, repoRoot: r });
  assert.strictEqual(stateOf(broken, '001'), 'unknown', 'an unreadable loop answers no tie: ' + stateOf(broken, '001'));
});
// ---- Every row and every group gets its own id
case_('[ids] a phase and a loop folder keep their ids, and an included phase collides once', async () => {
  const r = await sharedRepo();
  const owner = path.join(r, B4);
  let d = readBoard(owner, { notes: { items: { '001': { note: 'phase note', title: null, phase: null } } }, repoRoot: r });
  let ids = itemsOf(d).map((i) => i.id);
  assert.deepStrictEqual(ids, ['001', '002'], 'the phase and the loop folder are the items: ' + ids.join());
  const phaseRow = item(d, '001');
  assert.strictEqual(phaseRow.note, 'phase note', 'the note reaches the phase row');
  const loopCard = item(d, '002');
  assert.ok(loopCard.parts.some((p) => p.title === '001'), 'the row named like the phase is a part: ' + JSON.stringify(loopCard.parts));
  const incl = (notes) => readBoard(path.join(r, B7), { notes, repoRoot: r, include: [INC] });
  d = incl({});
  ids = itemsOf(d).map((i) => i.id);
  assert.strictEqual(new Set(ids).size, ids.length, 'the included rows stand once: ' + ids.join());
  d = incl({ items: { '001': { note: 'owner note', title: null, phase: null } } });
  assert.strictEqual(itemsOf(d).filter((i) => i.note === 'owner note').length, 1, 'the note reaches exactly one row');
});
// ---- A folder with phases and its own loop gives two distinct group ids
case_('[groups] a folder with phases and its own loop gives two distinct group ids', async () => {
  const r = await sharedRepo();
  const d = readBoard(path.join(r, B10), { notes: {}, repoRoot: r });
  const ids = d.groups.map((g) => g.id);
  assert.strictEqual(d.groups.length, 2, 'both groups are there: ' + JSON.stringify(d.groups.map((g) => [g.id, g.path])));
  assert.strictEqual(new Set(ids).size, ids.length, 'no two groups share an id: ' + ids.join());
});
// ---- A mark that never closes hides no open box, and a fenced heading is no title
case_('[marks] an unclosed mark hides nothing and a fenced heading is no title', async () => {
  const r = await sharedRepo();
  const d = readBoard(path.join(r, B8), { notes: {}, repoRoot: r });
  assert.deepStrictEqual(d.groups[0].items.map((i) => i.state), MARKS.map((m) => m[2]), 'the mark fixtures read as expected');
  assert.deepStrictEqual(d.groups[0].items.map((i) => i.open), MARKS.map((m) => m[3]), 'the open boxes are counted: ' + JSON.stringify(d.groups[0].items.map((i) => i.open)));
  const t = readBoard(path.join(r, B9), { notes: {}, repoRoot: r });
  assert.strictEqual(t.groups[0].title, 'Real Title', 'the first real heading is the title: ' + JSON.stringify(t.groups[0].title));
});
// ---- The cases that need the real runner keep their own repository
async function finish(root, packet, id) {
  await loopOk(root, packet, 'next');
  await loopOk(root, packet, 'start', '--item', id, '--owner', 'case');
  fs.mkdirSync(path.join(root, 'done'), { recursive: true });
  fs.writeFileSync(path.join(root, 'done', id), 'v1');
  const rec = await loopOk(root, packet, 'record', '--item', id, '--run');
  assert.strictEqual(JSON.parse(rec.out).status, 'verified', 'the fixture verifies ' + id);
}
// One area of one round: the evidence file is cleared, the area opened and
// started, the file written, and the run recorded with its findings
async function verifyArea(r, packet, area, p0, fixed) {
  const done = path.join(r, 'done', 'test');
  fs.rmSync(done, { force: true });
  await loopOk(r, packet, 'next');
  await loopOk(r, packet, 'start', '--item', 'test', '--area', area, '--owner', 'case');
  fs.mkdirSync(path.dirname(done), { recursive: true });
  fs.writeFileSync(done, 'v1');
  await loopOk(r, packet, 'record', '--item', 'test', '--area', area, '--run', '--p0', p0, '--p1', '0', '--fixed', fixed);
}
case_('[tied] a verified tied item makes a draft phase done', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { ...loopPacket(P, ['last']), ...phase(P + '/001-one', 'One', 'Draft') });
    const packet = path.join(r, P);
    await loopOk(r, packet, 'rebind', '--no-review');
    await finish(r, packet, 'last');
    const d = readBoard(path.join(r, P), { notes: { items: { last: { note: 'tied and verified', title: null, phase: '001-one' } } }, repoRoot: r });
    assert.strictEqual(stateOf(d, '001'), 'done', 'every tied item verified makes the phase done: ' + stateOf(d, '001'));
  } finally {
    gone(dir);
  }
});
case_('[rotation] a new round is open and a tie covers the areas', async () => {
  const dir = space();
  try {
    const r = await repo(dir, {
      [P + '/spec.md']: spec('Import loop', 'In Progress'),
      [P + '/goal.md']: rotationGoal,
      [P + '/loop.md']: rotationLoop,
      ...phase(P + '/001-one', 'One', 'Complete')
    });
    const packet = path.join(r, P);
    await loopOk(r, packet, 'rebind', '--no-review');
    const notes = { items: { test: { note: 'tied note', title: null, phase: '001-one' } } };
    // Round one: both areas verified, so the runner opens them again for round two
    for (const area of ['A', 'B']) await verifyArea(r, packet, area, '1', '1');
    const st = await loop(r, packet, 'status');
    assert.strictEqual(st.code, 0, 'status runs: ' + st.err);
    assert.strictEqual(JSON.parse(st.out).open_items.length, 2, 'the runner opens both areas for round two');
    const d = readBoard(path.join(r, P), { notes, repoRoot: r });
    for (const area of ['A', 'B']) {
      const it = itemsOf(d).find((i) => i.id.endsWith('/' + area));
      assert.ok(it && it.state === 'open', 'area ' + area + ' is open in the new round: ' + JSON.stringify(it));
    }
    assert.strictEqual(stateOf(d, '001'), 'open', 'the tie still holds the phase open: ' + stateOf(d, '001'));
  } finally {
    gone(dir);
  }
});
case_('[no-progress] a failed unit outside the open list shows failed, not unknown', async () => {
  const dir = space();
  try {
    const r = await repo(dir, {
      [P + '/spec.md']: spec('Import loop', 'In Progress'),
      [P + '/goal.md']: rotationGoal,
      [P + '/loop.md']: cappedLoop
    });
    const packet = path.join(r, P);
    await loopOk(r, packet, 'rebind', '--no-review');
    // Round one: both areas verified, with findings and fixes recorded
    for (const [area, p0, fixed] of [['A', '1', '1'], ['B', '0', '0']]) await verifyArea(r, packet, area, p0, fixed);
    // Round two: area A fails twice, reaching the failure cap
    fs.rmSync(path.join(r, 'done', 'test'), { force: true });
    for (let n = 0; n < 2; n += 1) {
      await loopOk(r, packet, 'next');
      await loopOk(r, packet, 'start', '--item', 'test', '--area', 'A', '--owner', 'case');
      await loopOk(r, packet, 'record', '--item', 'test', '--area', 'A', '--run');
    }
    const st = await loop(r, packet, 'status');
    assert.strictEqual(st.code, 0, 'status runs: ' + st.err);
    const status = JSON.parse(st.out);
    assert.strictEqual(status.stop, 'no_progress', 'the runner stopped with no_progress: ' + status.stop);
    assert.strictEqual(status.open_items.length, 0, 'the runner lists no open items: ' + JSON.stringify(status.open_items));
    const d = readBoard(path.join(r, P), { notes: {}, repoRoot: r });
    const a = itemsOf(d).find((i) => i.id.endsWith('/A'));
    assert.ok(a, 'area A has a row: ' + JSON.stringify(itemsOf(d).map((i) => i.id)));
    assert.strictEqual(a.state + (a.flag ? '/' + a.flag : ''), 'review/failed', 'the failed area shows failed: ' + JSON.stringify(a));
  } finally {
    gone(dir);
  }
});

test('[shared-ids] a group keeps its number when one of its phases has the same one', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'board-records-'));
  try {
    const parent = path.join(root, 'specs/001-parent');
    fs.mkdirSync(path.join(parent, '001-child'), { recursive: true });
    for (const dir of [parent, path.join(parent, '001-child')]) fs.writeFileSync(path.join(dir, 'spec.md'), spec('X', 'Draft'));
    const [group] = readBoard(parent, { repoRoot: root }).groups;
    assert.deepStrictEqual([group.id, group.items[0].id], ['001', '001']);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('[phase-state] the status decides done, and open counts what the records leave open', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'board-records-'));
  try {
    const parent = path.join(root, 'specs/001-parent');
    const table = (gap) => '| AC | Status |\n|--|--|\n| A1 | Met |\n' + gap + '| A2 | Unmet |\n';
    const records = {
      '001-empty': ['tasks.md', ''],
      '002-cut': ['tasks.md', '- [x] first\n- ['],
      '003-rule': ['goal.md', '## Completion criteria\n\n- [x] a\n- [ ] b\n---\n\n## Log\n'],
      '004-gap': ['acceptance-criteria.md', table('\n')],
      '005-title': ['tasks.md', '# Tasks\n'],
      '006-bare': ['tasks.md', '- [x] first\n- [] second\n'],
      '007-quote': ['goal.md', '## Completion criteria\n\n- [x] a\n>- [ ] b\n---\n'],
      '008-example': ['tasks.md', '- [x] a\n\n```\n- [\n```\n'],
      '008-wide': ['tasks.md', '- [x] first\n- [  ] second\n'],
      '008-tight': ['tasks.md', '- [x] first\n- [ ]second\n'],
      '008-owner': ['acceptance-criteria.md', '| Field | Value |\n|--|--|\n| Owner | me |\n'],
      '008-later': ['acceptance-criteria.md', table('\n## Remaining\n\n')],
      '008-number': ['tasks.md', '1. [x] first\n2.[ ] second\n'],
      '008-header': ['acceptance-criteria.md', '| Criterion | Met |\n|--|--|\n| Login | No |\n'],
      '009-summary': ['acceptance-criteria.md', table('').replace('Unmet', 'Met') + '\n| Total | Met | Unmet |\n|--|--|--|\n| 2 | 2 | 0 |\n'],
      '009-fine': ['goal.md', '## Completion criteria\n\n- [x] a\n---\n\n## Log\n\n- [ ] later\n'],
    };
    for (const [name, [file, text]] of Object.entries(records)) {
      fs.mkdirSync(path.join(parent, name), { recursive: true });
      fs.writeFileSync(path.join(parent, name, 'spec.md'), spec(name, 'Complete'));
      fs.writeFileSync(path.join(parent, name, file), text);
    }
    fs.writeFileSync(path.join(parent, 'spec.md'), spec('Parent', 'Phase Parent'));
    fs.mkdirSync(path.join(parent, '010-old'));
    fs.writeFileSync(path.join(parent, '010-old/spec.md'), '| Field | Value |\n|--|--|\n| Owner | me |\n\n## Previous release\n\n| Status | Complete |\n');
    fs.mkdirSync(path.join(parent, '010-split'));
    fs.writeFileSync(path.join(parent, '010-split/spec.md'), spec('Split', 'Complete') + '\n| Status | In progress |\n');
    for (const name of ['010-old', '010-split']) fs.writeFileSync(path.join(parent, name, 'tasks.md'), '- [x] a\n');
    const items = readBoard(parent, { repoRoot: root }).groups[0].items;
    // [state, open] per folder: the status word decides done, and open counts the
    // unticked boxes and unmet rows the one record of the folder still holds.
    const expected = {
      '001-empty': ['done'],
      '002-cut': ['done'],
      '003-rule': ['done', 1],
      '004-gap': ['done', 1],
      '005-title': ['done'],
      '006-bare': ['done', 1],
      '007-quote': ['done', 1],
      '008-example': ['done'],
      '008-wide': ['done', 1],
      '008-tight': ['done', 1],
      '008-owner': ['done'],
      '008-later': ['done', 1],
      '008-number': ['done', 1],
      '008-header': ['done'],
      '009-summary': ['done'],
      '009-fine': ['done'],
      '010-old': ['unknown'],
      '010-split': ['unknown']
    };
    const names = Object.keys(expected).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    assert.deepStrictEqual(items.map((i) => i.state), names.map((n) => expected[n][0]), 'the states: ' + JSON.stringify(items.map((i) => [i.title, i.state])));
    assert.deepStrictEqual(items.map((i) => i.open), names.map((n) => expected[n][1]), 'the open counts: ' + JSON.stringify(items.map((i) => [i.title, i.open])));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('[ties] a tie to an item the opened loop does not hold keeps the phase unknown', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'board-records-'));
  try {
    const parent = 'specs/001-parent';
    const files = { ...loopPacket(parent, ['real']), ...phase(parent + '/001-ship', 'Ship', 'Complete') };
    for (const [file, text] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      fs.writeFileSync(path.join(root, file), text);
    }
    const ship = (tie) => readBoard(path.join(root, parent), { repoRoot: root, notes: { items: { [tie]: { phase: '001-ship' } } } }).groups[0].items[0].state;
    assert.strictEqual(ship('ghost'), 'unknown', 'a tie to no row prevents Done, whatever the own record says');
    assert.strictEqual(ship('real'), 'open', 'a tie to a real row decides the phase');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---- The status forms real specs use, one folder per cause
test('[status-forms] the status words of real specs decide the state and say why', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'board-records-'));
  try {
    const parent = 'specs/001-forms';
    // A word with punctuation or a qualifying word after it decides; a sentence
    // that merely begins with the word decides nothing.
    const forms = [
      ['001-colon', 'Done: closed on 2027-01-02 in the first lane', 'done'],
      ['002-stop', 'In progress. Slice 0 stands, not compiled', 'running'],
      ['003-semicolon', 'Implemented within the night run; docs pass', 'done'],
      ['004-on', 'Closed on 2027-01-05', 'done'],
      ['005-in', 'Landed in `91a8fce3`, records closed later', 'done'],
      ['006-by', 'Closed by the operator on 2027-01-03', 'done'],
      ['007-round', 'Review round 4 fixes built and verified', 'review'],
      ['008-ready', 'Ready', 'open'],
      ['009-sentence', 'Complete the import first', 'unknown'],
      ['010-not', 'Not done yet', 'unknown'],
      ['011-none', null, 'unknown']
    ];
    const files = { [parent + '/spec.md']: spec('Forms', 'Draft') };
    for (const [folder, status] of forms) Object.assign(files, phase(parent + '/' + folder, folder, status));
    // Superseded and withdrawn close by their own word, without any evidence.
    Object.assign(files, phase(parent + '/012-superseded', 'Old', 'Superseded: replaced by 002 Other', { g: null, t: null, a: null }));
    Object.assign(files, phase(parent + '/013-withdrawn', 'Old', 'Withdrawn by the operator on 2027-01-03', { g: null, t: null, a: null }));
    // A done word decides; the boxes its records leave open are counted.
    Object.assign(files, phase(parent + '/014-open-box', 'Open box', 'Done: closed on 2027-01-04', { t: ['x', ' '] }));
    write(root, files);
    const d = readBoard(path.join(root, parent), { repoRoot: root });
    for (const [folder, , expect] of forms) {
      const row = item(d, folder.slice(0, 3));
      assert.ok(row, folder + ' has an item');
      assert.strictEqual(row.state, expect, folder + ' reads ' + row.state + ', expected ' + expect);
      if (expect === 'unknown') assert.ok((row.reason || '').length > 10, folder + ' says why: ' + row.reason);
      else assert.strictEqual(row.reason, undefined, folder + ' keeps no reason');
    }
    const superseded = item(d, '012');
    assert.strictEqual(superseded.state, 'done', 'superseded needs no evidence: ' + superseded.state);
    assert.ok(/superseded/i.test(superseded.proof || ''), 'the proof names superseded: ' + superseded.proof);
    const withdrawn = item(d, '013');
    assert.strictEqual(withdrawn.state, 'done', 'withdrawn needs no evidence: ' + withdrawn.state);
    assert.ok(/withdrawn/i.test(withdrawn.proof || ''), 'the proof names withdrawn: ' + withdrawn.proof);
    assert.strictEqual(item(d, '014').state, 'done', 'the done word decides: ' + item(d, '014').state);
    assert.strictEqual(item(d, '014').open, 1, 'the open box is counted: ' + item(d, '014').open);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---- A numbered folder below a phase is a part of it, never an item
test('[parts] a numbered folder below a phase is a part of it, never an item', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'board-records-'));
  try {
    const parent = 'specs/001-parts';
    const wave = parent + '/001-wave';
    const files = {
      [parent + '/spec.md']: spec('Parts', 'Draft'),
      ...phase(wave, 'Wave', 'Complete'),
      ...phase(wave + '/001-step', 'Step one', 'Complete'),
      ...phase(wave + '/002-step', 'Step two', 'Planned')
    };
    write(root, files);
    const d = readBoard(path.join(root, parent), { repoRoot: root });
    const rows = itemsOf(d);
    assert.strictEqual(rows.length, 1, 'the phase is one item and its folders are parts: ' + JSON.stringify(rows.map((r) => r.id)));
    const row = rows[0];
    assert.strictEqual(row.id, '001');
    assert.strictEqual(row.state, 'done', 'an open part does not move the finished parent: ' + row.state);
    assert.deepStrictEqual(row.parts.map((p) => p.state), ['done', 'open']);
    assert.deepStrictEqual(row.parts.map((p) => p.title), ['Step one', 'Step two']);
    assert.deepStrictEqual(
      row.parts.map((p) => p.path),
      ['specs/001-parts/001-wave/001-step', 'specs/001-parts/001-wave/002-step']
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---- A part follows the status of its own spec, and never moves its phase
test('[parts] a part follows its status and never moves the state of its phase', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'board-records-'));
  try {
    const parent = 'specs/001-guards';
    const files = {
      [parent + '/spec.md']: spec('Guards', 'Draft'),
      // A phase whose status says done is done, and its open box is counted, even beside a done part.
      ...phase(parent + '/001-wave', 'Wave', 'Complete', { t: ['x', ' '] }),
      ...phase(parent + '/001-wave/001-step', 'Step', 'Complete'),
      // A part whose status says done is done, and the finished parent stays done.
      ...phase(parent + '/002-wave', 'Wave two', 'Complete'),
      ...phase(parent + '/002-wave/001-step', 'Step', 'Complete', { t: ['x', ' '] })
    };
    write(root, files);
    const d = readBoard(path.join(root, parent), { repoRoot: root });
    assert.strictEqual(stateOf(d, '001'), 'done', 'the status of the phase decides it: ' + stateOf(d, '001'));
    assert.strictEqual(item(d, '001').open, 1, 'its open box is counted: ' + item(d, '001').open);
    assert.deepStrictEqual(item(d, '001').parts.map((p) => p.state), ['done']);
    assert.strictEqual(stateOf(d, '002'), 'done', 'a part does not move the parent: ' + stateOf(d, '002'));
    assert.deepStrictEqual(item(d, '002').parts.map((p) => p.state), ['done'], 'the status of the part decides it: ' + JSON.stringify(item(d, '002').parts));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---- An agent is named only by what the cell says
case_('[agents] the forms real loop tables use, and no agent without a name', async () => {
  const dir = space();
  try {
    const cells = [
      ['cli-opencode deepseek-v4.1-flash max', [['DeepSeek V4.1 Flash', 'max', 'OpenCode', '']]],
      ['Sonnet 5.6 medium builds, one at a time, the main session joins', [['Sonnet 5.6', 'medium', '', 'builder']]],
      ['Muse Ember max through opencode builds, one Sonnet medium reviews', [['Muse Ember', 'max', 'OpenCode', 'builder'], ['Sonnet', 'medium', '', 'reviewer']]],
      ['cli-mistral-vibe mistral-5-flash lanes', [['Mistral 5 Flash', '', 'Vibe', '']]],
      ['the main session joins', []]
    ];
    const r = await repo(dir, {
      [P + '/spec.md']: spec('Agents', 'In Progress'),
      [P + '/goal.md']: listGoal,
      [P + '/loop.md']: LOOP_HEAD + cells.map(([cell], n) => `| row-${n} | | ${cell} | yes | a file | test -f done/${n} |\n`).join('')
    });
    const d = readBoard(path.join(r, P), { notes: {}, repoRoot: r });
    cells.forEach(([cell, want], n) => {
      assert.deepStrictEqual(item(d, 'row-' + n).agents.map((a) => [a.model, a.effort, a.cli, a.role]), want, cell);
    });
  } finally {
    gone(dir);
  }
});

// ---- A row of the opened loop that works on a phase is one item with that phase
case_('[merge] a row that works on a phase is one item with it', async () => {
  const dir = space();
  try {
    const r = await repo(dir, {
      [P + '/spec.md']: spec('Import loop', 'In Progress'),
      [P + '/goal.md']: listGoal,
      [P + '/loop.md']:
        LOOP_HEAD +
        '| q075-swift-alignment | | Mistral 5 Flash max through Vibe | yes | the file q075 exists | test -f done/q075 |\n' +
        '| build-110 | q075-swift-alignment | GPT-6.3 Astra medium through Codex | yes | the file build exists | test -f done/build |\n' +
        '| plain-row | build-110, q075-swift-alignment | the lead of this loop | yes | the file plain exists | test -f done/plain |\n',
      ...phase(P + '/075-anything', 'Any thing', 'Complete'),
      ...phase(P + '/110-other', 'Other', 'Complete')
    });
    const packet = path.join(r, P);
    await loopOk(r, packet, 'rebind', '--no-review');
    const d = readBoard(path.join(r, P), { notes: {}, repoRoot: r });
    const ids = itemsOf(d).map((i) => i.id).sort();
    assert.deepStrictEqual(ids, ['075', '110', 'plain-row'], 'one item per phase and one for the plain row: ' + ids.join());
    const wave = item(d, '075');
    assert.strictEqual(wave.state, 'open', 'the runner answers, so the row state decides: ' + wave.state);
    assert.strictEqual(wave.title, '075-anything', 'the title is the folder name: ' + wave.title);
    assert.deepStrictEqual(
      wave.agents.map((a) => [a.model, a.effort, a.cli, a.on]),
      [['Mistral 5 Flash', 'max', 'Vibe', false]],
      JSON.stringify(wave.agents)
    );
    const other = item(d, '110');
    assert.deepStrictEqual(other.after, ['075'], 'a merged row id becomes the phase id: ' + JSON.stringify(other.after));
    assert.deepStrictEqual(other.agents.map((a) => a.model), ['GPT-6.3 Astra'], JSON.stringify(other.agents));
    const plain = item(d, 'plain-row');
    assert.deepStrictEqual(plain.after, ['110', '075'], 'after holds item ids, without doubles: ' + JSON.stringify(plain.after));
    assert.deepStrictEqual(plain.agents, [], 'the lead names no agent: ' + JSON.stringify(plain.agents));
    assert.strictEqual(plain.title, 'plain-row', 'a loop row is titled by its id: ' + plain.title);
    assert.strictEqual(plain.label, 'the file plain exists', 'its label is the evidence bar: ' + plain.label);
  } finally {
    gone(dir);
  }
});

case_('[merge] the page gets no circle, no missing id, and the open boxes of a merged phase', async () => {
  const dir = space();
  try {
    const row = (id, after) => '| ' + id + ' | ' + after + ' | local agent | yes | the file stands | test -f done/x |\n';
    const r = await repo(dir, {
      [P + '/spec.md']: spec('Import loop', 'In Progress'),
      [P + '/goal.md']: listGoal,
      [P + '/loop.md']: LOOP_HEAD + row('alpha', 'beta') + row('beta', 'alpha') + row('gamma', 'no-such-row')
    });
    const d = readBoard(path.join(r, P), { notes: {}, repoRoot: r });
    const waits = itemsOf(d).map((i) => i.id + '<' + i.after.join());
    assert.deepStrictEqual(waits, ['alpha<beta', 'beta<', 'gamma<'], 'the wait that closes a circle and the missing id are left out');

    const done = await repo(path.join(dir, 'two'), {
      [P + '/spec.md']: spec('Import loop', 'In Progress'),
      [P + '/goal.md']: listGoal,
      [P + '/loop.md']: LOOP_HEAD + row('build-110', ''),
      ...phase(P + '/110-other', 'Other', 'Complete'),
      [P + '/110-other/tasks.md']: '# Tasks: x\n\n- [x] T001 Do it\n- [ ] T002 Do it\n'
    });
    const packet = path.join(done, P);
    await loopOk(done, packet, 'rebind', '--no-review');
    await loopOk(done, packet, 'next');
    fs.mkdirSync(path.join(done, 'done'));
    fs.writeFileSync(path.join(done, 'done', 'x'), '');
    await loopOk(done, packet, 'record', '--item', 'build-110', '--run');
    const other = item(readBoard(packet, { notes: {}, repoRoot: done }), '110');
    assert.deepStrictEqual([other.state, other.open], ['done', 1], JSON.stringify(other));
  } finally {
    gone(dir);
  }
});

case_('[merge] when the runner refuses, the own record of the phase decides', async () => {
  const dir = space();
  try {
    const r = await repo(dir, {
      [P + '/spec.md']: spec('Import loop', 'In Progress'),
      [P + '/goal.md']: listGoal,
      [P + '/loop.md']:
        LOOP_HEAD +
        '| alpha | | local agent | yes | the file alpha exists | test -f done/alpha |\n' +
        '| build-110 | alpha | Mistral 5 Flash max through Vibe | yes | the file build exists | test -f done/build |\n',
      ...phase(P + '/110-other', 'Other', 'Complete')
    });
    const packet = path.join(r, P);
    await loopOk(r, packet, 'rebind', '--no-review');
    // The table changes after the approval, so the runner refuses the packet.
    const md = path.join(r, P, 'loop.md');
    fs.writeFileSync(md, fs.readFileSync(md, 'utf8').replace('the file build exists', 'the file build is present'));
    const d = readBoard(path.join(r, P), { notes: {}, repoRoot: r });
    const other = item(d, '110');
    assert.ok(other, 'the phase is still one item: ' + JSON.stringify(itemsOf(d).map((i) => i.id)));
    assert.strictEqual(other.state, 'done', 'the own record decides: ' + other.state);
    assert.deepStrictEqual(other.after, ['alpha'], 'the row still gives what it waits for: ' + JSON.stringify(other.after));
    assert.strictEqual(other.agents[0] && other.agents[0].model, 'Mistral 5 Flash', 'the row still gives its agent: ' + JSON.stringify(other.agents));
    assert.strictEqual(stateOf(d, 'alpha'), 'unknown', 'a plain row reads unknown on a refusal: ' + stateOf(d, 'alpha'));
    assert.ok(!item(d, 'build-110'), 'the merged row keeps no item of its own');
  } finally {
    gone(dir);
  }
});

case_('[parts] a phase folder with its own loop is one card and its rows are parts', async () => {
  const dir = space();
  try {
    const wave = P + '/001-wave';
    const r = await repo(dir, {
      [P + '/spec.md']: spec('Card', 'Draft'),
      ...phase(wave, 'Wave', 'In Progress'),
      [wave + '/goal.md']: listGoal,
      [wave + '/loop.md']:
        LOOP_HEAD +
        '| step-a | | local agent | yes | the file step-a exists | test -f done/step-a |\n' +
        '| step-b | step-a | local agent | yes | the file step-b exists | test -f done/step-b |\n'
    });
    const d = readBoard(path.join(r, P), { notes: {}, repoRoot: r });
    const ids = itemsOf(d).map((i) => i.id);
    assert.deepStrictEqual(ids, ['001'], 'the phase is one item: ' + ids.join());
    const card = item(d, '001');
    assert.strictEqual(card.state, 'running', 'its own record decides: ' + card.state);
    assert.deepStrictEqual(card.parts.map((p) => p.title), ['step-a', 'step-b'], 'the rows are its parts: ' + JSON.stringify(card.parts));
    assert.deepStrictEqual(card.parts.map((p) => p.state), ['open', 'open'], 'the parts carry the loop reading: ' + JSON.stringify(card.parts));
    assert.deepStrictEqual(card.parts.map((p) => p.path), [wave, wave], 'a row part points at its loop folder');
    assert.ok(card.files.includes('loop.md'), 'the loop document is named: ' + JSON.stringify(card.files));
  } finally {
    gone(dir);
  }
});

test('[fields] the title is the folder name, the label the spec title, the note the description', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'board-records-'));
  try {
    const parent = 'specs/001-fields';
    const described = (description) =>
      '---\ndescription: "' + description + '"\ntitle: "Feature Specification: Real title"\n---\n# Feature Specification: Real title\n\n| Field | Value |\n|-------|-------|\n| **Status** | Draft |\n';
    const files = {
      [parent + '/spec.md']: spec('Fields', 'Draft'),
      [parent + '/001-one/spec.md']: described('First sentence here. Second sentence follows.'),
      [parent + '/001-one/plan.md']: '# Plan\n',
      [parent + '/001-one/tasks.md']: '# Tasks\n',
      [parent + '/002-two/spec.md']: described('A written note wins over this description.'),
      [parent + '/003-three/spec.md']: described('word '.repeat(60).trim() + '. Tail.')
    };
    write(root, files);
    const d = readBoard(path.join(root, parent), { notes: { items: { '002': { note: 'written note' } } }, repoRoot: root });
    const one = item(d, '001');
    assert.strictEqual(one.title, '001-one', 'the title is the folder name: ' + one.title);
    assert.strictEqual(one.label, 'Real title', 'the label is the title of the spec: ' + one.label);
    assert.strictEqual(one.note, 'First sentence here.', 'the note is the first sentence: ' + one.note);
    assert.deepStrictEqual(one.files, ['spec.md', 'plan.md', 'tasks.md'], 'the documents that exist: ' + JSON.stringify(one.files));
    assert.strictEqual(one.path, parent + '/001-one', 'the path stands from the repository root: ' + one.path);
    assert.strictEqual(item(d, '002').note, 'written note', 'a written note wins over the description');
    const cut = item(d, '003').note;
    assert.ok(cut.length <= 200 && cut.endsWith('\u2026'), 'the note stops at 200 characters with an ellipsis: ' + cut.length);
    assert.ok('word '.repeat(60).startsWith(cut.slice(0, -1) + ' '), 'the cut ends at a whole word: ' + JSON.stringify(cut.slice(-12)));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

case_('[events] the log gives the history of an item in order of time', async () => {
  const dir = space();
  try {
    const D = P + '/002-loop';
    const r = await repo(dir, loopPacket(D, ['alpha', 'beta']));
    const packet = path.join(r, D);
    await loopOk(r, packet, 'rebind', '--no-review');
    await loopOk(r, packet, 'next');
    await loopOk(r, packet, 'start', '--item', 'alpha', '--owner', 'case');
    fs.mkdirSync(path.join(r, 'done'), { recursive: true });
    fs.writeFileSync(path.join(r, 'done', 'alpha'), 'v1');
    await loopOk(r, packet, 'record', '--item', 'alpha', '--run');
    const d = readBoard(path.join(r, D), { notes: {}, repoRoot: r });
    const pairs = (d.events || []).map((e) => [e.id, e.to]);
    assert.deepStrictEqual(pairs, [['alpha', 'running'], ['alpha', 'done']], 'the history of alpha: ' + JSON.stringify(d.events));
    assert.ok((d.events || []).every((e) => typeof e.at === 'string' && e.at.length > 0), 'every event carries its time');
    const ats = (d.events || []).map((e) => e.at);
    assert.deepStrictEqual(ats, ats.slice().sort(), 'the events stand in order of time: ' + JSON.stringify(ats));
  } finally {
    gone(dir);
  }
});

test('[events] the date in a record gives the event of a phase its own record decides', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'board-records-'));
  try {
    const parent = 'specs/001-dated';
    const files = {
      [parent + '/spec.md']: spec('Dated', 'Draft'),
      [parent + '/001-one/spec.md']:
        '---\ntitle: "Feature Specification: One"\nlast_updated_at: "2027-01-02"\n---\n# Feature Specification: One\n\n| Field | Value |\n|-------|-------|\n| **Status** | Draft |\n',
      [parent + '/002-two/spec.md']: '---\nlast_updated_at: done\n---\n' + spec('Two', 'Draft'),
      [parent + '/003-three/spec.md']: '---\nlast_updated_at: 2027-02-30\n---\n' + spec('Three', 'Draft')
    };
    write(root, files);
    const d = readBoard(path.join(root, parent), { repoRoot: root });
    assert.deepStrictEqual(d.events, [{ id: '001', to: 'open', at: '2027-01-02' }], 'only a real date in a record is an event: ' + JSON.stringify(d.events));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---- from: the siblings a spec names as coming before it, as board ids
test('[from] a predecessor row and the Dependencies text name the sibling, as a whole name only', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'board-records-'));
  try {
    const parent = 'specs/001-from';
    const files = {
      [parent + '/spec.md']: spec('From', 'Draft'),
      [parent + '/001-a/spec.md']: spec('A', 'Complete'),
      [parent + '/002-b/spec.md']: specFrom('B', 'Complete', '001-a', '- None'),
      [parent + '/003-c/spec.md']: specFrom('C', 'Complete', '001-a-long', '- None'),
      [parent + '/004-d/spec.md']: specFrom('D', 'Complete', null, '- See `../001-a/spec.md`'),
      [parent + '/005-e/spec.md']: specFrom('E', 'Complete', 'None', '- `001-a`'),
      [parent + '/006-f/spec.md']: specFrom('F', 'Complete', 'None', '- None')
    };
    write(root, files);
    const d = readBoard(path.join(root, parent), { repoRoot: root });
    assert.deepStrictEqual(item(d, '002').from, ['001'], 'the predecessor row gives the sibling id: ' + JSON.stringify(item(d, '002').from));
    assert.deepStrictEqual(item(d, '003').from, [], 'a longer name that holds the name matches nothing: ' + JSON.stringify(item(d, '003').from));
    assert.deepStrictEqual(item(d, '004').from, ['001'], 'a path behind the name matches: ' + JSON.stringify(item(d, '004').from));
    assert.deepStrictEqual(item(d, '005').from, ['001'], 'backticks around the name match: ' + JSON.stringify(item(d, '005').from));
    assert.deepStrictEqual(item(d, '006').from, [], 'None matches no folder: ' + JSON.stringify(item(d, '006').from));
    assert.deepStrictEqual(item(d, '001').from, [], 'the first phase names no predecessor: ' + JSON.stringify(item(d, '001').from));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('[from] after wins over from, and a circle over after and from together is cut', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'board-records-'));
  try {
    const parent = 'specs/001-order';
    const files = {
      [parent + '/spec.md']: spec('Order', 'Draft'),
      [parent + '/loop.md']:
        LOOP_HEAD +
        '| 001-a | 002-b | local agent | yes | the file stands | test -f done/x |\n' +
        '| 002-b | | local agent | yes | the file stands | test -f done/x |\n',
      [parent + '/001-a/spec.md']: specFrom('A', 'Complete', '002-b', '- None'),
      [parent + '/002-b/spec.md']: specFrom('B', 'Complete', '001-a', '- None'),
      [parent + '/003-c/spec.md']: specFrom('C', 'Complete', '001-a', '- None')
    };
    write(root, files);
    const d = readBoard(path.join(root, parent), { repoRoot: root });
    const one = item(d, '001');
    assert.deepStrictEqual(one.after, ['002'], 'the loop row gives what the phase waits for: ' + JSON.stringify(one.after));
    assert.deepStrictEqual(one.from, [], 'an id already in after stays out of from: ' + JSON.stringify(one.from));
    assert.deepStrictEqual(item(d, '002').from, [], 'the from that would close a circle over after and from is cut: ' + JSON.stringify(item(d, '002').from));
    assert.deepStrictEqual(item(d, '003').from, ['001'], 'a from beside no circle stands: ' + JSON.stringify(item(d, '003').from));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('[from] an unfinished predecessor moves no state', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'board-records-'));
  try {
    const parent = 'specs/001-state';
    const files = {
      [parent + '/spec.md']: spec('State', 'Draft'),
      [parent + '/001-a/spec.md']: spec('A', 'Draft'),
      [parent + '/002-b/spec.md']: specFrom('B', 'Complete', '001-a', '- None')
    };
    write(root, files);
    const d = readBoard(path.join(root, parent), { repoRoot: root });
    assert.strictEqual(stateOf(d, '001'), 'open', 'the predecessor stays open: ' + stateOf(d, '001'));
    assert.strictEqual(stateOf(d, '002'), 'done', 'the item stays done beside an open predecessor: ' + stateOf(d, '002'));
    assert.deepStrictEqual(item(d, '002').from, ['001'], 'the link is drawn all the same: ' + JSON.stringify(item(d, '002').from));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---- trees: the files of every item folder, breadth first, with the caps
test('[trees] the tree skips hidden files, links and board files, and counts the rest in more', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'board-records-'));
  try {
    const parent = 'specs/001-tree';
    write(root, {
      [parent + '/spec.md']: spec('Tree', 'Draft'),
      [parent + '/001-a/spec.md']: spec('A', 'Draft'),
      [parent + '/002-b/spec.md']: spec('B', 'Draft')
    });
    const a = path.join(root, parent, '001-a');
    fs.mkdirSync(path.join(a, 'research'), { recursive: true });
    fs.mkdirSync(path.join(a, 'node_modules'), { recursive: true });
    for (const name of ['tasks.md', 'b.md', 'a.md', 'board.html', 'board-live.html', 'board-notes.json', 'board.json', '.hidden']) {
      fs.writeFileSync(path.join(a, name), 'x');
    }
    fs.writeFileSync(path.join(a, 'research', 'notes.md'), 'x');
    fs.writeFileSync(path.join(a, 'research', '.secret'), 'x');
    fs.writeFileSync(path.join(a, 'node_modules', 'x.js'), 'x');
    fs.symlinkSync(path.join(a, 'spec.md'), path.join(a, 'link.md'));
    // 305 files in the second folder: 300 stand, the rest is only counted
    const b = path.join(root, parent, '002-b');
    for (let n = 0; n < 304; n += 1) fs.writeFileSync(path.join(b, 'f' + String(n).padStart(3, '0') + '.md'), 'x');
    const d = readBoard(path.join(root, parent), { repoRoot: root });
    assert.deepStrictEqual(Object.keys(d.trees), [parent + '/001-a', parent + '/002-b'], 'one entry per item folder: ' + JSON.stringify(Object.keys(d.trees)));
    const treeA = d.trees[parent + '/001-a'];
    assert.deepStrictEqual(
      treeA.files,
      ['a.md', 'b.md', 'spec.md', 'tasks.md', 'research/notes.md'],
      'hidden names, links, node_modules and board files are left out, breadth first: ' + JSON.stringify(treeA.files)
    );
    assert.strictEqual(treeA.more, 0, 'nothing is left out here: ' + treeA.more);
    const treeB = d.trees[parent + '/002-b'];
    assert.strictEqual(treeB.files.length, 300, 'at most 300 files stand: ' + treeB.files.length);
    assert.strictEqual(treeB.more, 5, 'the rest is counted in more: ' + treeB.more);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
