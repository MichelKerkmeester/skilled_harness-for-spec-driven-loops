// ───────────────────────────────────────────────────────────────────
// MODULE: Board Guard Tests
// ───────────────────────────────────────────────────────────────────
'use strict';

// Cases for the faults found in the board generator. Cases with one cause join
// into one table of inputs; sensitive texts are built from pieces so no scanner stops here.

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const http = require('node:http');
const { execFile } = require('node:child_process');

// ─────────────────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const NODE = process.execPath;
const BOARD = process.env.BOARD_SCRIPT || path.join(__dirname, '..', 'board.cjs');
const STORE = path.join(path.dirname(BOARD), 'lib', 'store.cjs');
const GUARD = path.join(path.dirname(BOARD), 'lib', 'guard.cjs');

// ─────────────────────────────────────────────────────────────────────────────
// 3. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

// ---- Running commands. A refusal is a result, so nothing here throws.
function run(cmd, args, opt = {}) {
  return new Promise((resolve) => {
    execFile(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 24, timeout: 60000, ...opt }, (err, stdout, stderr) => {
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
const board = (cwd, packet, cmd, ...args) => run(NODE, [BOARD, cmd, '--packet', packet, ...args], { cwd });
// ---- The records a case plants, in the shapes the board reads
const spec = (title, status) =>
  '---\ntitle: "Feature Specification: ' + title + '"\n---\n# Feature Specification: ' + title + '\n\n## 1. METADATA\n\n| Field | Value |\n|-------|-------|\n| **Level** | 1 |\n' +
  (status == null ? '' : '| **Status** | ' + status + ' |\n') +
  '| **Created** | 2027-01-01 |\n';
const goal = (box) =>
  '# Goal: x\n\n## 1. DURABLE DIRECTIVE\n\n### Decisions\n\n| ID | Decision |\n|----|----------|\n| D1 | x |\n\n## 3. COMPLETION CRITERIA\n\n- [' + box + '] It works.\n\n## 4. LOG\n';
const tasks = (...boxes) => '# Tasks: x\n\n' + boxes.map((b) => '- [' + b + '] Do it\n').join('');
const acc = (...st) =>
  '# Acceptance\n\n| AC-ID | REQ | Text | Verification | Status | Waiver | Verified-At |\n|--|--|--|--|--|--|--|\n' +
  st.map((s, n) => '| A' + (n + 1) + ' | R' + (n + 1) + ' | x | y | ' + s + ' | - | - |\n').join('');
function phase(dir, title, status) {
  return {
    [dir + '/spec.md']: spec(title, status),
    [dir + '/goal.md']: goal('x'),
    [dir + '/tasks.md']: tasks('x'),
    [dir + '/acceptance-criteria.md']: acc('Met'),
  };
}
const parent = (dir) => ({ [dir + '/spec.md']: spec('Board', 'Draft'), [dir + '/goal.md']: goal(' ') });
// ---- A folder per case, removed when the process ends
const spaces = [];
process.on('exit', () => spaces.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
function space() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'board-guard-'));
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
  // The operator's global ignore file must not decide what a fixture repository sees
  await gitOk(root, 'config', 'core.excludesFile', '/dev/null');
  write(root, { 'README.md': 'x\n', ...files });
  await gitOk(root, 'add', '-A');
  await gitOk(root, 'commit', '-qm', 'start');
  return root;
}
// The fixture most cases start from: a parent board with one draft phase
async function fixture(dir, files = {}) {
  const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Draft'), ...files });
  return { r, packet: path.join(r, P) };
}
// ---- The data of a built page, read out of its const D= line the way a browser reads it
function pages(root) {
  const dir = path.join(root, 'specs');
  return fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.startsWith('board--') && f.endsWith('.html')).sort() : [];
}
function pageFile(root, tab) {
  const f = pages(root).find((x) => x.endsWith('--' + tab + '.html'));
  return f ? path.join(root, 'specs', f) : null;
}
// ---- The notes file, read and written the way the board stores it
const notesFile = (dir) => path.join(dir, 'board-notes.json');
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const writeJson = (f, o) => fs.writeFileSync(f, JSON.stringify(o));
const readNotes = (dir) => (fs.existsSync(notesFile(dir)) ? readJson(notesFile(dir)) : {});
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
// ---- Sensitive texts, built from pieces so that no scanner stops on this file
const bs = String.fromCharCode(92);
const ROOT_PATH = '/' + 'root/' + 'private' + '/key';
const HOME_PATH = '/' + 'home/' + String.fromCharCode(0x674e) + '/notes';
const USERS_PATH = '/' + 'Users/' + 'anna' + '/files' + '/x';
const WIN_PATH = 'C:' + bs + 'Users' + bs + 'anna' + bs + 'x';
const HOME_LEE = '/' + 'home/' + 'lee' + '/report';
const PRIV_DOT = '192.168' + '.1' + '.5' + '.';
const V6_PRIVATE = 'http' + '://[' + 'fd00' + ':' + ':1' + ']/x';
const V6_LOOPBACK = 'http' + '://[' + ':' + ':1' + ']/x';
const V6_LINKLOCAL = 'fe80' + ':' + ':1';
const MAIL_TITLE = 'person' + '@' + 'example.org';
const TOKEN_ASSIGN = 'token' + '=' + 'abcdefghijklmnop';
const CRED_URL = 'https' + '://' + 'user' + ':' + 'secretpw' + '@' + 'example.com' + '/a';
const QUERY_URL = 'https' + '://' + 'example.com' + '/b?to' + 'ken=' + 'querysecret';
const LOOPBACK = '127.' + '0.0.1';
// ---- A repository with a pushed branch and a recorded remote address
const HOST = 'github' + '.com';
const PROJECT = 'example' + '/project';
const HTTPS_URL = 'https://' + HOST + '/' + PROJECT + '.git';
const PUB_ONE = 'https://' + 'example' + '.com' + '/board/one';
const PUB_TWO = 'https://' + 'example' + '.com' + '/board/two';
async function liveRepo(dir) {
  const { r } = await fixture(dir);
  const bare = path.join(dir, 'remote.git');
  await gitOk(dir, 'init', '-q', '--bare', bare);
  await gitOk(r, 'remote', 'add', 'origin', bare);
  await gitOk(r, 'push', '-q', '-u', 'origin', 'main');
  await gitOk(r, 'remote', 'set-url', 'origin', HTTPS_URL);
  return r;
}
// ---- The scan: one build refuses every bad text, one build allows every good one
// [text, kind named in the refusal when the kind is asserted]
const SCAN_BAD = [
  ['at ' + PRIV_DOT + ' now', 'private address'],
  ['see ' + V6_PRIVATE],
  ['see ' + V6_LOOPBACK],
  ['ping ' + V6_LINKLOCAL + ' now'],
  ['see ' + ROOT_PATH, 'home folder'],
  ['see ' + HOME_PATH, 'home folder'],
  ['see ' + USERS_PATH, 'home folder'],
  ['see ' + WIN_PATH, 'home folder'],
  ['[' + HOME_LEE + ']', 'home folder'],
  ['path=' + HOME_LEE, 'home folder'],
  [TOKEN_ASSIGN, 'secret assignment'],
  ['password' + ': ' + 'hunter22x'],
  ['passwd' + '=' + 'abcdefgh'],
  ['secret' + '=' + 'abcdefgh'],
  ['api key' + ' = ' + 'abcdefgh'],
  ['access_key' + ': ' + 'abcdefgh'],
  ['GITHUB_' + 'TOKEN=' + 'abcdefghijklmnop'],
  ['{"' + 'password' + '":"' + 'abcdefghijklmnop' + '"}'],
  ['password' + '=' + 'abc123'],
  ['my' + '_api' + '_key: ' + 'abcdefgh'],
  ['Author' + 'ization: ' + 'Bearer ' + 'abcdefghijklmnopqrstuvwxyz', 'credential in a header'],
  ['{"' + 'Author' + 'ization' + '": "' + 'Basic ' + 'abcdefghijkl' + '"}'],
  ['https' + '://:' + 'abcdefgh' + '@intranet/', 'credentials in an address'],
  ['git@' + 'example.org' + ': please reply', 'mail address'],
  [MAIL_TITLE, 'mail address'],
  ['http' + '://[::' + 'ffff:' + 'c0a8' + ':101]/'],
  ['http' + '://[::' + 'c0a8' + ':101]/'],
  ['http' + '://[64:' + 'ff9b::' + 'c0a8' + ':101]/'],
  ['http' + '://[::ffff:' + '192.168' + '.1.1]/'],
];
const SCAN_GOOD = [
  'Version 1.10.0.3 is out',
  'Ratio 10.5 and 192 files',
  'users/home folder',
  'the home folder of the project',
  'the token bucket is full',
  'token' + ': short',
  'token' + ': short lived',
  'The password field is empty',
  'the authorization step comes last',
  'https' + '://example.com' + ':8443/x',
  'clone ' + 'git@' + 'github' + '.com' + ':me/repo.git now',
  '2001:db8::1',
  'meet at 12:34:56',
  'aa:bb:cc:dd:ee:ff',
];
const scanId = (i) => String(i + 1).padStart(3, '0');
case_('[scan] every bad text is refused by place, every good text is allowed', async () => {
  const dir = space();
  try {
    const files = { ...parent(P) };
    SCAN_BAD.forEach((row, i) => { files[P + '/' + scanId(i) + '-t' + (i + 1) + '/spec.md'] = spec('T' + (i + 1), 'Draft'); });
    const r = await repo(dir, files);
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'local');
    const b0 = await board(r, packet, 'build');
    assert.strictEqual(b0.code, 0, 'the clean board builds: ' + b0.err);
    const f = pageFile(r, 'overview');
    const good = fs.readFileSync(f, 'utf8');
    // Every bad text on its own item, so one build names every place
    const items = {};
    SCAN_BAD.forEach((row, i) => (items[scanId(i)] = { note: row[0] }));
    writeJson(notesFile(packet), { items });
    const x = await board(r, packet, 'build');
    assert.strictEqual(x.code, 1, 'the build refuses the bad texts: ' + x.code);
    SCAN_BAD.forEach((row, i) => {
      const id = scanId(i);
      assert.ok(x.err.includes('item ' + id + ' note:'), 'the refusal names item ' + id + ': ' + x.err.slice(0, 400));
      if (row[1]) assert.ok(x.err.includes(row[1]), 'the refusal names the kind ' + row[1] + ': ' + x.err.slice(0, 400));
      assert.ok(!x.err.includes(row[0]) && !x.out.includes(row[0]), 'the refusal never repeats the text ' + JSON.stringify(row[0]));
    });
    assert.ok(/repair it with/.test(x.err) && /note --item/.test(x.err), 'the refusal names the repair command: ' + x.err.slice(0, 400));
    assert.strictEqual(fs.readFileSync(f, 'utf8'), good, 'the old page stands');
    // The good texts on the same items build again
    const good2 = {};
    SCAN_GOOD.forEach((text, i) => (good2[scanId(i)] = { note: text }));
    writeJson(notesFile(packet), { items: good2 });
    const y = await board(r, packet, 'build');
    assert.strictEqual(y.code, 0, 'the good texts are allowed: ' + y.err);
  } finally {
    gone(dir);
  }
});
// ---- Stored entries that break a rule are refused by position, never by title
case_('[notes] stored entries that break a rule are refused by position', async () => {
  const dir = space();
  try {
    const { r, packet } = await fixture(dir);
    await board(r, packet, 'set', '--answer', 'local');
    const b0 = await board(r, packet, 'build');
    assert.strictEqual(b0.code, 0, b0.err);
    const f = pageFile(r, 'overview');
    const good = fs.readFileSync(f, 'utf8');
    const nf = notesFile(packet);
    // [entries, key, position word, secret title]
    const variants = [
      [[{ title: 'ShipIt', kind: null, state: 'done', note: 'ready', evidence: null, at: '2027-01-01T00:00' }], 'other', /other work 1/, 'ShipIt'],
      [[{ title: 'QuietTask', kind: null, state: 'open', note: '', evidence: null, at: '2027-01-01T00:00' }], 'other', /other work 1/, 'QuietTask'],
      [[{ title: 'ShipIt', kind: null, state: ['done'], note: 'ready', evidence: 'seen', at: '2027-01-01T00:00' }], 'other', /other work 1/, 'ShipIt'],
      [[{ title: 'ShipIt', kind: null, state: 'Done', note: 'ready', evidence: 'seen', at: '2027-01-01T00:00' }], 'other', /other work 1/, 'ShipIt'],
      [[{ title: 'ShipIt', kind: null, note: 'ready', evidence: 'seen', at: '2027-01-01T00:00' }], 'other', /other work 1/, 'ShipIt'],
      [[{ title: MAIL_TITLE, group: null, detail: 'clean text', advice: null }], 'need', /question 1 title/, MAIL_TITLE],
    ];
    for (const [entries, key, position, secret] of variants) {
      writeJson(nf, { [key]: entries });
      const x = await board(r, packet, 'build');
      assert.strictEqual(x.code, 1, 'the build refuses ' + key + ': ' + x.code);
      assert.ok(position.test(x.err), 'the refusal names the position: ' + x.err);
      assert.ok(!x.err.includes(secret) && !x.out.includes(secret), 'the refusal never repeats the title: ' + x.err);
      assert.strictEqual(fs.readFileSync(f, 'utf8'), good, 'the old page stands');
    }
    // Space alone is no evidence, at the command; the stored file stays byte for byte
    const before = fs.readFileSync(nf, 'utf8');
    const bad = await board(r, packet, 'note', '--other', 'Ship', '--state', 'done', '--text', 'ready', '--evidence', ' ');
    assert.notStrictEqual(bad.code, 0, 'space alone is refused as evidence: ' + bad.code);
    assert.strictEqual(fs.readFileSync(nf, 'utf8'), before, 'nothing is stored');
    // One of the four states with a note builds again
    writeJson(nf, { other: [{ title: 'ShipIt', kind: null, state: 'review', note: 'ready', evidence: null, at: '2027-01-01T00:00' }] });
    const ok = await board(r, packet, 'build');
    assert.strictEqual(ok.code, 0, 'a valid entry builds: ' + ok.err);
  } finally {
    gone(dir);
  }
});
// ---- Published takes only a valid https address, and no message shows its secrets
case_('[published] only a valid https address is stored, and no message shows its secrets', async () => {
  const dir = space();
  try {
    const r = await liveRepo(dir);
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'live');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    const bj = path.join(r, P, 'board.json');
    for (const url of ['https://', 'https:///x', 'https://?q', 'http://example.com/x', 'https' + '://example.com' + ':bad/', 'https' + '://example.com' + ':99999/']) {
      const x = await board(r, packet, 'published', '--url', url);
      assert.strictEqual(x.code, 2, 'the address is refused: ' + url + ' -> ' + x.code);
      assert.strictEqual(readJson(bj).url, null, 'nothing is stored for ' + url);
    }
    const token = 'ghp' + '_' + 'A1b2C3d4'.repeat(5);
    for (const url of [PUB_ONE + '?token=' + token, PUB_ONE + '?key=abcdef123456', 'https://' + '192.168' + '.1.10/b']) {
      const x = await board(r, packet, 'published', '--url', url);
      assert.strictEqual(x.code, 1, 'a secret or private address is refused: ' + x.code);
      assert.strictEqual(readJson(bj).url, null, 'nothing is stored');
      assert.ok(!x.err.includes(token), 'the secret is never repeated');
    }
    const ok = await board(r, packet, 'published', '--url', PUB_ONE, '--version', 'v1');
    assert.strictEqual(ok.code, 0, ok.err);
    assert.strictEqual(readJson(bj).url, PUB_ONE, 'a valid address is stored');
    const second = await board(r, packet, 'published', '--url', PUB_TWO);
    assert.strictEqual(second.code, 1, 'a second address is refused: ' + second.code);
    assert.strictEqual(readJson(bj).url, PUB_ONE, 'the first address stands');
    // A stored address with credentials or a query never reaches a message
    const stored = readJson(bj);
    stored.url = CRED_URL;
    writeJson(bj, stored);
    const x = await board(r, packet, 'published', '--url', PUB_TWO);
    assert.strictEqual(x.code, 1, 'a second address is refused: ' + x.code);
    assert.ok(!x.err.includes('secretpw') && !x.err.includes('user:'), 'the refusal redacts the credentials: ' + x.err);
    assert.strictEqual(readJson(bj).url, CRED_URL, 'the stored address stands');
    const y = await board(r, packet, 'published', '--url', QUERY_URL, '--replace');
    assert.strictEqual(y.code, 1, 'a secret in the query is refused: ' + y.code);
    assert.ok(!y.err.includes('querysecret'), 'the refusal redacts the query: ' + y.err);
    // An address an older board stored with a query stays out of every message
    writeJson(bj, { ...readJson(bj), url: QUERY_URL });
    const st = await board(r, packet, 'status');
    assert.ok(!st.out.includes('querysecret'), 'the status line redacts the query: ' + st.out);
    const b2 = await board(r, packet, 'build');
    assert.strictEqual(b2.code, 0, b2.err);
    assert.ok(!b2.out.includes('querysecret'), 'the build line redacts the query: ' + b2.out);
    const lines = b2.out.trim().split('\n');
    assert.ok(/ done, page \S+--overview\.html in /.test(lines[0]) && !/--live\.html/.test(lines[0]), 'the first line names the local page: ' + JSON.stringify(lines[0]));
    assert.ok(/^publish: .*--live\.html/.test(lines[1] || ''), 'the live page has its own second line: ' + JSON.stringify(lines));
    const z = await board(r, packet, 'published', '--url', CRED_URL, '--replace');
    assert.notStrictEqual(z.code, 0, 'credentials in the new address are refused: ' + z.code);
    assert.ok(!z.err.includes('secretpw') && !z.out.includes('secretpw'), 'the refusal redacts them: ' + z.err);
    // A broken notes file refuses the command before anything is written
    const nf = notesFile(path.join(r, P));
    fs.writeFileSync(nf, '{broken');
    const url = readJson(bj).url;
    const w = await board(r, packet, 'published', '--url', PUB_TWO, '--replace');
    assert.strictEqual(w.code, 1, 'the broken notes refuse the command: ' + w.code);
    assert.ok(/board-notes\.json/.test(w.err), 'the refusal names the file: ' + w.err);
    assert.strictEqual(readJson(bj).url, url, 'the previous address stands');
    assert.strictEqual(fs.readFileSync(nf, 'utf8'), '{broken', 'the broken notes are not overwritten');
  } finally {
    gone(dir);
  }
});
// ---- Includes stay inside the repository and inside the specs root of the board
case_('[include] a stored include stays inside the repository and the specs root', async () => {
  const dir = space();
  try {
    const { r, packet } = await fixture(dir, { 'private/specs/other/spec.md': spec('Outside heading', 'Draft') });
    write(dir, { 'outside/001-x/spec.md': spec('Outside heading', 'Draft') });
    await board(r, packet, 'set', '--answer', 'local');
    const b0 = await board(r, packet, 'build');
    assert.strictEqual(b0.code, 0, b0.err);
    const f = pageFile(r, 'overview');
    const good = fs.readFileSync(f, 'utf8');
    const bj = path.join(packet, 'board.json');
    const noLeak = () => !pages(r).some((p) => fs.readFileSync(path.join(r, 'specs', p), 'utf8').includes('Outside heading'));
    // [folder, the refusal says why], named at set and stored in the answer file
    for (const [inc, why] of [['../outside', /include/i], ['private/specs/other', /outside the specs folder/]]) {
      const s = await board(r, packet, 'set', '--answer', 'local', '--include', inc);
      assert.strictEqual(s.code, 2, 'set refuses ' + inc + ': ' + s.code);
      assert.ok(why.test(s.err), 'the refusal says why: ' + s.err);
      const stored = readJson(bj);
      stored.include = [inc];
      writeJson(bj, stored);
      const x = await board(r, packet, 'build');
      assert.strictEqual(x.code, 1, 'the build refuses the stored include ' + inc + ': ' + x.code);
      assert.ok(why.test(x.err), 'the refusal names the include: ' + x.err);
      assert.strictEqual(fs.readFileSync(f, 'utf8'), good, 'the old page stands');
      assert.ok(noLeak(), 'no outside heading reaches a page');
    }
    // A stored include that escapes through a symlink inside specs
    fs.symlinkSync(path.join(dir, 'outside'), path.join(r, 'specs', 'link'));
    const stored = readJson(bj);
    stored.include = ['specs/link'];
    writeJson(bj, stored);
    const y = await board(r, packet, 'build');
    assert.strictEqual(y.code, 1, 'a stored include that escapes through a symlink is refused: ' + y.code);
    assert.ok(noLeak(), 'still no outside heading on a page');
    stored.include = [];
    writeJson(bj, stored);
    const back = await board(r, packet, 'build');
    assert.strictEqual(back.code, 0, 'an empty include builds again: ' + back.err);
  } finally {
    gone(dir);
  }
});
// ---- A temporary page a killed build left behind is removed by the next build
case_('[tmp] a killed build leaves a temporary page that the next build removes', async () => {
  const dir = space();
  try {
    const { r, packet } = await fixture(dir);
    await board(r, packet, 'set', '--answer', 'local');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    const store = require(STORE);
    const guard = require(GUARD);
    // Git wants paths against the real root; the temp dir may reach it through a symlink
    const root = fs.realpathSync(r);
    const names = guard.pageNames(store.findOwner(packet));
    const stale = [names.overview + '.tmp-999999', names.overview + '.tmp-12345'];
    const foreign = path.join(root, 'specs', 'board--zz--overview.html.tmp-1');
    for (const f of stale.concat([foreign])) fs.writeFileSync(f, 'left by a killed build\n');
    // The ignore lines cover the temporary names, so git never sees them
    const rels = stale.concat([foreign]).map((f) => path.relative(root, f));
    const ig = await git(r, 'check-ignore', ...rels);
    assert.strictEqual(ig.code, 0, 'git ignores the temporary names: ' + ig.err);
    for (const n of rels) assert.ok(ig.out.includes(n), 'git ignores ' + n + ': ' + JSON.stringify(ig.out));
    const st = await git(r, 'status', '--porcelain', '-uall');
    assert.ok(!/\.tmp-/.test(st.out), 'git status shows no temporary file: ' + JSON.stringify(st.out));
    const x = await board(r, packet, 'build');
    assert.strictEqual(x.code, 0, 'the next build runs: ' + x.err);
    for (const f of stale) assert.ok(!fs.existsSync(f), 'the stale temporary page is removed: ' + path.basename(f));
    assert.ok(fs.existsSync(foreign), 'another board temporary file is left alone');
    assert.strictEqual(pages(r).length, 1, 'the page stands: ' + pages(r).join());
  } finally {
    gone(dir);
  }
});
// ---- A file that is not a page of this board is never touched, and a refused
// build keeps the old pages and leaves no temporary file
case_('[ownership] a foreign target is never touched and a refused build keeps the old pages', async () => {
  const dir = space();
  try {
    const { r, packet } = await fixture(dir);
    const store = require(STORE);
    const guard = require(GUARD);
    const names = guard.pageNames(store.findOwner(packet));
    fs.writeFileSync(names.overview, 'precious unrelated content\n');
    await board(r, packet, 'set', '--answer', 'local');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 1, 'the build refuses the foreign file: ' + b.code);
    assert.ok(b.err.includes(path.basename(names.overview)), 'the refusal names the file: ' + b.err);
    assert.strictEqual(fs.readFileSync(names.overview, 'utf8'), 'precious unrelated content\n', 'the file is untouched');
    const n = await board(r, packet, 'set', '--answer', 'none');
    assert.strictEqual(n.code, 0, 'none still succeeds: ' + n.err);
    assert.strictEqual(fs.readFileSync(names.overview, 'utf8'), 'precious unrelated content\n', 'none leaves the file');
    assert.ok((n.err + n.out).includes(path.basename(names.overview)), 'none says so: ' + n.err + n.out);
    // A target that cannot be replaced refuses the build before anything is renamed
    fs.rmSync(names.overview);
    await board(r, packet, 'set', '--answer', 'live');
    const ok = await board(r, packet, 'build');
    assert.strictEqual(ok.code, 0, ok.err);
    const f = pageFile(r, 'overview');
    const good = fs.readFileSync(f, 'utf8');
    const stood = pages(r).map((p) => [p, fs.readFileSync(path.join(r, 'specs', p), 'utf8')]);
    await board(r, packet, 'note', '--now', 'something new');
    const live = pageFile(r, 'live');
    fs.unlinkSync(live);
    fs.mkdirSync(live);
    const x = await board(r, packet, 'build');
    assert.strictEqual(x.code, 1, 'the build refuses: ' + x.code);
    assert.ok(!/^\s+at\s/m.test(x.err), 'the refusal is a clean message, not a crash: ' + x.err.slice(0, 200));
    assert.ok(x.err.includes(path.basename(live)), 'the refusal names the file: ' + x.err);
    assert.strictEqual(fs.readFileSync(f, 'utf8'), good, 'the old overview stands');
    assert.ok(fs.statSync(live).isDirectory(), 'the directory is untouched');
    for (const [p, text] of stood) {
      if (p === path.basename(live)) continue;
      assert.strictEqual(fs.readFileSync(path.join(r, 'specs', p), 'utf8'), text, 'the old ' + p + ' stands');
    }
    const leftovers = fs.readdirSync(path.join(r, 'specs')).filter((n2) => n2.includes('.tmp-'));
    assert.strictEqual(leftovers.length, 0, 'no temporary file stays: ' + leftovers.join());
  } finally {
    gone(dir);
  }
});
// ---- Page names stay unique even when a folder looks like the added hash
case_('[names] a last folder that looks like the added hash still gets its own hash', async () => {
  const dir = space();
  try {
    const A = 'specs/a--b';
    fs.mkdirSync(path.join(dir, 'repo', A), { recursive: true });
    const h = crypto.createHash('sha256').update(fs.realpathSync(path.join(dir, 'repo', A))).digest('hex').slice(0, 8);
    const B = 'specs/a/b/' + h;
    const r = await repo(dir, { [A + '/spec.md']: spec('A', 'Draft'), [B + '/spec.md']: spec('B', 'Draft') });
    for (const d of [A, B]) {
      await board(r, path.join(r, d), 'set', '--answer', 'local');
      const x = await board(r, path.join(r, d), 'build');
      assert.strictEqual(x.code, 0, d + ' builds: ' + x.err);
    }
    const ps = pages(r);
    assert.strictEqual(ps.length, 2, 'no packet overwrites another: ' + ps.join());
    assert.strictEqual(new Set(ps).size, 2, 'every page name stands once: ' + ps.join());
  } finally {
    gone(dir);
  }
});
// ---- Broken stored files are refused by name and never overwritten; without an
// answer the build says none before it reads the notes
case_('[stored] a broken stored file is refused by name and never overwritten', async () => {
  const dir = space();
  try {
    const { r, packet } = await fixture(dir);
    const nf = notesFile(packet);
    fs.writeFileSync(nf, '{broken');
    const x = await board(r, packet, 'build');
    assert.strictEqual(x.code, 0, 'build exits 0 without an answer: ' + x.code + ' ' + x.err);
    assert.ok(/board: none/.test(x.out), 'the line says none: ' + JSON.stringify(x.out));
    assert.ok(!x.err.includes('board-notes.json'), 'the notes are not read: ' + x.err);
    const s = await board(r, packet, 'set', '--answer', 'local');
    assert.strictEqual(s.code, 0, s.err);
    const y = await board(r, packet, 'build');
    assert.strictEqual(y.code, 1, 'the malformed notes refuse the build: ' + y.code);
    assert.ok(/board-notes\.json/.test(y.err), 'the refusal names the file: ' + y.err);
    for (const bad of [{ items: [] }, { other: {} }, { title: 123 }, { need: [null] }]) {
      const text = JSON.stringify(bad);
      fs.writeFileSync(nf, text);
      const n = await board(r, packet, 'note', '--item', '001', '--text', 'saved');
      assert.strictEqual(n.code, 1, 'the note refuses ' + text + ': ' + n.code);
      assert.ok(/board-notes\.json/.test(n.err), 'the refusal names the file: ' + n.err);
      assert.strictEqual(fs.readFileSync(nf, 'utf8'), text, 'the file is not overwritten');
    }
    writeJson(nf, { now: 'later' });
    const filled = await board(r, packet, 'note', '--item', '001', '--text', 'saved');
    assert.strictEqual(filled.code, 0, filled.err);
    assert.strictEqual(readJson(nf).items['001'].note, 'saved', 'a missing key is filled in');
    const bj = path.join(packet, 'board.json');
    const keep = fs.readFileSync(bj, 'utf8');
    for (const bad of [{ answer: 'local', include: 'x' }, { answer: 'local', theme: [] }]) {
      writeJson(bj, bad);
      const z = await board(r, packet, 'build');
      assert.strictEqual(z.code, 1, 'the build refuses ' + JSON.stringify(bad) + ': ' + z.code);
      assert.ok(/board\.json/.test(z.err), 'the refusal names the file: ' + z.err);
    }
    fs.writeFileSync(bj, keep);
    const back = await board(r, packet, 'build');
    assert.strictEqual(back.code, 0, 'the restored answer builds again: ' + back.err);
  } finally {
    gone(dir);
  }
});
// ---- A board.json that cannot be read is refused by name, and a theme fault
// names the token and the command that repairs it
case_('[ask] a broken answer file is refused by name, and a theme fault names its repair', async () => {
  const dir = space();
  try {
    const { r, packet } = await fixture(dir);
    const bj = path.join(r, P, 'board.json');
    for (const bad of ['{broken', '{}', '{"answer":"maybe"}']) {
      fs.writeFileSync(bj, bad);
      const x = await board(r, packet, 'ask', '--starting', 'loop');
      assert.strictEqual(x.code, 1, 'ask refuses ' + bad + ': ' + x.code);
      assert.ok(/board\.json/.test(x.err), 'the refusal names the file: ' + x.err);
      assert.ok(!/^ask:/m.test(x.out), 'no answer is printed: ' + JSON.stringify(x.out));
      assert.strictEqual(fs.readFileSync(bj, 'utf8'), bad, 'the file is not overwritten');
    }
    writeJson(bj, { answer: 'none', at: '2027-01-01T00:00:00.000Z', url: null, include: [], track: false, theme: {} });
    const ok = await board(r, packet, 'ask', '--starting', 'loop');
    assert.strictEqual(ok.code, 0, ok.err);
    assert.ok(/^ask: false$/m.test(ok.out), 'a stored answer still answers false: ' + JSON.stringify(ok.out));
    await board(r, packet, 'set', '--answer', 'local');
    const stored = readJson(bj);
    stored.theme = { '--nothing': '#111111' };
    writeJson(bj, stored);
    const t = await board(r, packet, 'build');
    assert.strictEqual(t.code, 1, 'the build refuses the theme: ' + t.code);
    assert.ok(t.err.includes('--nothing'), 'the refusal names the token: ' + t.err);
    assert.ok(t.err.includes('board.cjs') && t.err.includes('build --packet'), 'the refusal names the repair command: ' + t.err);
    stored.theme = { [MAIL_TITLE]: '#111111' };
    writeJson(bj, stored);
    const t2 = await board(r, packet, 'build');
    assert.strictEqual(t2.code, 1, 'the build refuses the scanned key: ' + t2.code);
    assert.ok(/theme key 1/.test(t2.err), 'the refusal names the position: ' + t2.err);
    assert.ok(!t2.err.includes(MAIL_TITLE) && !t2.out.includes(MAIL_TITLE), 'the refusal never repeats the address: ' + t2.err);
  } finally {
    gone(dir);
  }
});
// ---- Track counts only as the boolean true, and a non-ASCII folder is not quoted
case_('[track] only the boolean true disables the ignore check, and git sees no page', async () => {
  const dir = space();
  try {
    const C = 'specs/caf' + String.fromCharCode(0xe9);
    const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Draft'), [C + '/spec.md']: spec('Cafe', 'Draft') });
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'local');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    const bj = path.join(r, P, 'board.json');
    const stored = readJson(bj);
    stored.track = 'false';
    writeJson(bj, stored);
    await gitOk(r, 'add', '-f', path.relative(r, pageFile(r, 'overview')));
    const x = await board(r, packet, 'build');
    assert.strictEqual(x.code, 1, 'a string track does not disable the check: ' + x.code);
    stored.track = true;
    writeJson(bj, stored);
    const y = await board(r, packet, 'build');
    assert.strictEqual(y.code, 0, 'the boolean true still allows it: ' + y.err);
    // The force-added page leaves the index again, so only the ignore lines hide it
    await gitOk(r, 'reset', '-q');
    // A board under a non-ASCII folder builds and stays out of git status
    const c = path.join(r, C);
    await board(r, c, 'set', '--answer', 'local');
    const z = await board(r, c, 'build');
    assert.strictEqual(z.code, 0, 'the cafe board builds: ' + z.err);
    const st = await git(r, 'status', '--porcelain', '-uall');
    assert.ok(!/board--/.test(st.out), 'git sees no page: ' + JSON.stringify(st.out));
  } finally {
    gone(dir);
  }
});
// ---- Note takes one form per call, and an unknown id names the ids that end with it
case_('[note] wrong use is refused, and an unknown id names the known ids that end with it', async () => {
  const dir = space();
  try {
    const r = await repo(dir, { ...parent(P), ...phase(P + '/001-one', 'One', 'Draft'), ...phase(P + '/002-two', 'Two', 'Draft') });
    const packet = path.join(r, P);
    await board(r, packet, 'set', '--answer', 'local');
    const x = await board(r, packet, 'note', '--now', 'first', '--purpose', 'second');
    assert.strictEqual(x.code, 2, 'two forms are wrong use: ' + x.code);
    assert.ok(/one form per call/.test(x.err), 'the refusal says why: ' + x.err);
    const y = await board(r, packet, 'note', '--now', 'x', '--text', 'y');
    assert.strictEqual(y.code, 2, 'an option outside the form is wrong use: ' + y.code);
    assert.ok(/does not belong/.test(y.err), 'the refusal names the option: ' + y.err);
    const z = await board(r, packet, 'note', '--other', 'T', '--state', 'open', '--text', 'x', '--title', 'y');
    assert.strictEqual(z.code, 2, 'a title outside the other form is wrong use: ' + z.code);
    assert.ok(!readNotes(packet).now && !readNotes(packet).purpose, 'nothing is stored');
    writeJson(notesFile(packet), { now: 'first', purpose: 'why', title: 'Board' });
    for (const [flag, key, was] of [['--now', 'now', 'first'], ['--purpose', 'purpose', 'why'], ['--title', 'title', 'Board']]) {
      const e = await board(r, packet, 'note', flag, ' ');
      assert.notStrictEqual(e.code, 0, flag + ' with space alone is refused: ' + e.code);
      assert.strictEqual(readNotes(packet)[key], was, flag + ' keeps the previous text');
    }
    // An unknown id that ends a known id names that known id
    const near = await board(r, packet, 'note', '--item', '01', '--text', 'x');
    assert.strictEqual(near.code, 1, 'the unknown id is refused: ' + near.code);
    assert.ok(near.err.includes('01') && near.err.includes('001'), 'the refusal names the supplied id and the known id: ' + near.err);
    const far = await board(r, packet, 'note', '--item', 'nope', '--text', 'x');
    assert.strictEqual(far.code, 1, 'an id that ends nothing is refused: ' + far.code);
    assert.ok(!far.err.includes('did you mean'), 'no suggestion stands when no id ends with it: ' + far.err);
  } finally {
    gone(dir);
  }
});
// ---- The page check reports its faults on stderr and blocks outside requests
case_('[check] a failing page check prints its faults and blocks outside requests', async () => {
  const dir = space();
  let server = null;
  try {
    const { r, packet } = await fixture(dir);
    await board(r, packet, 'set', '--answer', 'local');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    const f = pageFile(r, 'overview');
    const clean = fs.readFileSync(f, 'utf8');
    // An outside image is blocked before the request leaves the browser
    let hits = 0;
    server = http.createServer((req, res) => {
      hits += 1;
      res.statusCode = 404;
      res.end('no');
    });
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, LOOPBACK, resolve);
    });
    const src = 'http' + '://' + LOOPBACK + ':' + server.address().port + '/x.png';
    // A faint paragraph on a white ground cannot reach the contrast ratio
    const faint = '<p style="color:#eeeeee;background:#ffffff">faint words here</p>';
    fs.writeFileSync(f, clean.replace('</body>', faint + '\n<img src="' + src + '">\n</body>'));
    const x = await board(r, packet, 'check');
    const said = x.out + x.err;
    if (x.code === 2 && /not checked:/.test(said)) return { skip: said.trim().split('\n')[0] };
    assert.strictEqual(x.code, 1, 'the checker reports the faults: ' + x.code);
    assert.ok(/contrast/i.test(x.err) && !/contrast/i.test(x.out), 'the contrast fault is on stderr, not stdout: ' + x.err.slice(0, 200));
    assert.ok(/loads/.test(x.err), 'the outside load is named: ' + said.slice(0, 200));
    assert.strictEqual(hits, 0, 'no request reached the server');
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    gone(dir);
  }
});
case_('[ask] a packet without a folder yet is asked for, unless a board above it holds an answer', async () => {
  const r = space();
  const bare = space();
  try {
    write(r, parent('specs/area/001-parent'));
    await gitOk(r, 'init', '-q');
    const ask = async (packet, ...args) => {
      const x = await board(r, packet, 'ask', ...args);
      return x.code + ' ' + (/^ask: (true|false)$/m.exec(x.out) || [])[1];
    };
    assert.strictEqual(await ask('specs/area/002-new', '--starting', 'loop'), '0 true');
    assert.strictEqual(await ask('specs/area/002-new', '--starting', 'parent-goal'), '0 true');
    assert.strictEqual(await ask('specs/area/002-new'), '0 false');
    assert.strictEqual(await ask('elsewhere/002-new', '--starting', 'loop'), '2 undefined');
    assert.strictEqual((await board(r, 'specs/area/001-parent', 'set', '--answer', 'none')).code, 0);
    assert.strictEqual(await ask('specs/area/001-parent/004-new', '--starting', 'loop'), '0 false');
    assert.ok(!fs.existsSync(path.join(r, 'specs/area/002-new')));
    assert.strictEqual((await board(bare, 'specs/001-first', 'ask', '--starting', 'loop')).code, 0);
  } finally {
    gone(r);
    gone(bare);
  }
});
// ---- Two commands that read before either writes both survive, and a refusal
// inside the lock leaves nothing behind
case_('[lock] two notes that read before either writes both survive', async () => {
  const dir = space();
  try {
    const { r, packet } = await fixture(dir);
    await board(r, packet, 'set', '--answer', 'local');
    const store = require(STORE);
    const marks = path.join(dir, 'marks');
    fs.mkdirSync(marks);
    // The wrapper announces the reach for the lock and the read of the notes,
    // then waits for the other command, so both would read the same old file
    // when nothing serializes them; the wait ends on the other command, not a clock
    const wrap = path.join(dir, 'wrap.cjs');
    fs.writeFileSync(wrap, `'use strict';
const fs = require('node:fs');
const path = require('node:path');
const store = require(process.env.STORE_UNDER_TEST);
const nap = new Int32Array(new SharedArrayBuffer(4));
const role = process.env.ROLE;
const other = role === 'a' ? 'b' : 'a';
const mark = (n) => fs.writeFileSync(path.join(process.env.MARK_DIR, n), 'x');
const seen = (n) => fs.existsSync(path.join(process.env.MARK_DIR, n));
const take = store.takeLock;
store.takeLock = function (owner) {
  mark(role + '-trying');
  return take.call(store, owner);
};
const read = fs.readFileSync.bind(fs);
fs.readFileSync = function (file, ...rest) {
  const notes = String(file).endsWith('board-notes.json');
  let result;
  try {
    result = read(file, ...rest);
  } finally {
    if (notes) {
      mark(role + '-read');
      const held = fs.existsSync(path.join(process.env.OWNER_UNDER_TEST, store.LOCK));
      const until = Date.now() + 10000;
      while (!seen(other + '-read') && !(held && seen(other + '-trying'))) {
        if (Date.now() > until) throw new Error('the other note never arrived');
        Atomics.wait(nap, 0, 0, 10);
      }
    }
  }
  return result;
};
process.argv = [process.execPath, process.env.BOARD_UNDER_TEST, 'note', '--packet', process.env.PACKET_UNDER_TEST].concat(JSON.parse(process.env.NOTE_ARGS));
require(process.env.BOARD_UNDER_TEST);
`);
    const note = (role, args) =>
      run(NODE, [wrap], {
        cwd: r,
        env: { ...process.env, BOARD_UNDER_TEST: BOARD, STORE_UNDER_TEST: STORE, PACKET_UNDER_TEST: packet, OWNER_UNDER_TEST: packet, MARK_DIR: marks, ROLE: role, NOTE_ARGS: JSON.stringify(args) },
      });
    const [a, b] = await Promise.all([note('a', ['--now', 'first']), note('b', ['--purpose', 'second'])]);
    assert.strictEqual(a.code, 0, 'the first note succeeds: ' + a.err);
    assert.strictEqual(b.code, 0, 'the second note succeeds: ' + b.err);
    const n = readNotes(packet);
    assert.strictEqual(n.now, 'first', 'the first note survives: ' + JSON.stringify(n));
    assert.strictEqual(n.purpose, 'second', 'the second note survives: ' + JSON.stringify(n));
    assert.ok(!fs.existsSync(path.join(packet, store.LOCK)), 'no lock folder is left');
    const x = await board(r, packet, 'note', '--item', 'nope', '--text', 'x');
    assert.strictEqual(x.code, 1, 'the unknown item refuses: ' + x.code);
    assert.ok(!fs.existsSync(path.join(packet, store.LOCK)), 'the refusal leaves no lock');
    const w = await board(r, packet, 'note', '--now', 'a', '--purpose', 'b');
    assert.strictEqual(w.code, 2, 'wrong use refuses: ' + w.code);
    assert.ok(!fs.existsSync(path.join(packet, store.LOCK)), 'wrong use never takes the lock');
  } finally {
    gone(dir);
  }
});
// ---- A page that cannot be removed is reported, not silently kept
case_('[set] a page that cannot be removed is reported', async () => {
  const dir = space();
  try {
    const { r, packet } = await fixture(dir);
    await board(r, packet, 'set', '--answer', 'local');
    const b = await board(r, packet, 'build');
    assert.strictEqual(b.code, 0, b.err);
    assert.strictEqual(pages(r).length, 1, 'the page stands');
    // A wrapper refuses every removal of a page inside its own process, then runs set there
    const wrap = path.join(dir, 'wrap.cjs');
    fs.writeFileSync(wrap, `'use strict';
const fs = require('node:fs');
const unlink = fs.unlinkSync.bind(fs);
fs.unlinkSync = (p) => {
  if (String(p).includes('board--')) {
    const e = new Error('simulated permission failure');
    e.code = 'EACCES';
    throw e;
  }
  return unlink(p);
};
process.argv = [process.execPath, process.env.BOARD_UNDER_TEST, 'set', '--packet', process.env.PACKET_UNDER_TEST, '--answer', 'none'];
require(process.env.BOARD_UNDER_TEST);
`);
    const x = await run(NODE, [wrap], { cwd: r, env: { ...process.env, BOARD_UNDER_TEST: BOARD, PACKET_UNDER_TEST: packet } });
    assert.strictEqual(x.code, 1, 'the failed removal refuses: ' + x.code);
    assert.ok(/could not remove/.test(x.err), 'the refusal names the failure: ' + x.err);
    assert.ok(x.err.includes(path.basename(pageFile(r, 'overview'))), 'the refusal names the page: ' + x.err);
    assert.strictEqual(pages(r).length, 1, 'the page still stands');
    assert.ok(!/board: none/.test(x.out), 'no success is claimed: ' + JSON.stringify(x.out));
  } finally {
    gone(dir);
  }
});
// ---- A write that fails halfway leaves no partial file behind
case_('[tmp] a write that fails halfway leaves no partial file', async () => {
  const dir = space();
  try {
    const { r, packet } = await fixture(dir);
    await board(r, packet, 'set', '--answer', 'local');
    // The wrapper writes a partial temporary file and then fails, inside its own process
    const partial = `'use strict';
const fs = require('node:fs');
const write = fs.writeFileSync.bind(fs);
fs.writeFileSync = (file, ...rest) => {
  if (!String(file).includes('.tmp-')) return write(file, ...rest);
  write(file, 'partial');
  const e = new Error('simulated disk exhaustion');
  e.code = 'ENOSPC';
  throw e;
};
`;
    const wrapBuild = path.join(dir, 'wrap-build.cjs');
    fs.writeFileSync(wrapBuild, partial + `process.argv = [process.execPath, process.env.BOARD_UNDER_TEST, 'build', '--packet', process.env.PACKET_UNDER_TEST];
require(process.env.BOARD_UNDER_TEST);
`);
    const x = await run(NODE, [wrapBuild], { cwd: r, env: { ...process.env, BOARD_UNDER_TEST: BOARD, PACKET_UNDER_TEST: packet } });
    assert.strictEqual(x.code, 1, 'the build fails: ' + x.code);
    const left = fs.readdirSync(path.join(r, 'specs')).filter((n) => n.includes('.tmp-'));
    assert.strictEqual(left.length, 0, 'no partial page file stays: ' + left.join());
    assert.strictEqual(pages(r).length, 0, 'no page is written');
    // The store writes its files the same way
    const bj = path.join(packet, 'board.json');
    const before = fs.readFileSync(bj, 'utf8');
    const wrapStore = path.join(dir, 'wrap-store.cjs');
    fs.writeFileSync(wrapStore, partial + `const store = require(process.env.STORE_UNDER_TEST);
try {
  store.writeAnswer(process.env.OWNER_UNDER_TEST, { answer: 'local' });
  console.log('ok');
} catch (e) {
  console.log('threw ' + e.code);
}
`);
    const y = await run(NODE, [wrapStore], { cwd: r, env: { ...process.env, STORE_UNDER_TEST: STORE, OWNER_UNDER_TEST: packet } });
    assert.strictEqual(y.code, 0, 'the wrapper runs: ' + y.err);
    assert.ok(/threw/.test(y.out), 'the write fails: ' + JSON.stringify(y.out));
    assert.strictEqual(fs.readFileSync(bj, 'utf8'), before, 'the answer file stands');
    const left2 = fs.readdirSync(packet).filter((n) => n.includes('.tmp-'));
    assert.strictEqual(left2.length, 0, 'no partial answer file stays: ' + left2.join());
  } finally {
    gone(dir);
  }
});
// ---- A place that itself fails the scan is named by its position, never repeated
case_('[scan] a row whose id fails the scan is named by its position', () => {
  const guard = require(GUARD);
  const data = {
    groups: [
      { id: 'g1', title: 'Group', path: 'specs/x', items: [{ id: MAIL_TITLE, title: 'Item', state: 'open', note: 'clean', path: 'specs/x/y' }] },
      { id: MAIL_TITLE, title: 'Group', path: 'specs/z', items: [] },
    ],
  };
  const faults = guard.scan(data, null);
  assert.deepStrictEqual(faults, ['item 1 id: mail address', 'group 2 id: mail address'], 'the positions are named: ' + JSON.stringify(faults));
  assert.ok(!faults.join(' ').includes(MAIL_TITLE), 'the address is never repeated');
});
// ---- The scan allows every text of the sample data
case_('[sample] the scan allows every text of the sample data', () => {
  const guard = require(GUARD);
  const files = [path.join(__dirname, '../../assets/system/preview/sample.json')];
  const stringsOf = (v, out = []) => {
    if (typeof v === 'string') out.push(v);
    else if (v && typeof v === 'object') Object.entries(v).forEach(([k, x]) => { stringsOf(k, out); stringsOf(x, out); });
    return out;
  };
  for (const f of files) {
    const data = readJson(f);
    const bad = [];
    for (const s of stringsOf(data)) {
      const kinds = guard.kindsIn(s);
      if (kinds.length) bad.push(JSON.stringify(s).slice(0, 60) + ' -> ' + kinds.join(', '));
    }
    assert.deepStrictEqual(bad, [], 'no text of ' + path.basename(f) + ' is refused: ' + bad.join(' | '));
    assert.deepStrictEqual(guard.scan(data, null), [], 'the scan of ' + path.basename(f) + ' has no fault');
  }
});
// ---- The preview pages are built from the parts as they are now
case_('[previews] the stored previews match their parts', () => {
  const { previewPages } = require('../build-previews.cjs');
  for (const [name, html] of Object.entries(previewPages())) {
    const stored = fs.readFileSync(path.join(__dirname, '../../assets/previews', name), 'utf8');
    assert.ok(stored === html, name + ' is behind; run node build-previews.cjs');
  }
});

// ---- Every folder of the design system shows itself: a README, its pictures and its functions
case_('[docs] every design folder has a README with its pictures and functions', () => {
  const assets = path.join(__dirname, '../../assets');
  const faults = [];
  const visit = (dir) => {
    const names = fs.readdirSync(dir, { withFileTypes: true });
    for (const d of names) if (d.isDirectory()) visit(path.join(dir, d.name));
    const at = path.relative(assets, dir);
    const file = path.join(dir, 'README.md');
    if (!fs.existsSync(file)) return faults.push(at + ' has no README');
    const readme = fs.readFileSync(file, 'utf8');
    const shown = [...readme.matchAll(/!\[[^\]]+\]\(([^)]+)\)/g)].map((m) => path.resolve(dir, m[1]));
    if (!shown.length) faults.push(at + ' shows no picture');
    for (const picture of shown) if (!fs.existsSync(picture)) faults.push(at + ' shows a missing picture: ' + path.basename(picture));
    for (const { name } of names) {
      if (name.endsWith('.png') && !shown.includes(path.join(dir, name))) faults.push(at + ' does not show ' + name);
      if (!name.endsWith('.js')) continue;
      const code = fs.readFileSync(path.join(dir, name), 'utf8');
      for (const [, fn, arrow] of code.matchAll(/^(?:function (\w+)|const ([\w$]+) = \((?:[^()]|\([^()]*\))*\) =>)/gm)) {
        if (!readme.includes('`' + (fn || arrow) + '`')) faults.push(at + ' does not name ' + (fn || arrow));
      }
    }
  };
  visit(path.join(assets, 'system'));
  visit(path.join(assets, 'previews'));
  assert.deepStrictEqual(faults, []);
});

case_('[notes] a wrong phase or a short id is refused with what is meant', async () => {
  const r = space();
  try {
    const owner = 'specs/001-parent';
    write(r, { ...parent(owner), ...phase(owner + '/001-one', 'One', 'Draft'), ...parent(owner + '/002-two'), ...phase(owner + '/002-two/003-deep', 'Deep', 'Draft') });
    await gitOk(r, 'init', '-q');
    await board(r, owner, 'set', '--answer', 'local');
    const note = (id, ...more) => board(r, owner, 'note', '--item', id, '--text', 'x', ...more);
    const typo = await note('001', '--phase', '001-onee');
    assert.strictEqual(typo.code, 1);
    assert.match(typo.err, /phase 001-onee does not exist/);
    assert.strictEqual((await note('001', '--phase', '001-one')).code, 0);
    for (const [text, code] of [['see C:' + '\\users\\Alex\\work', 1], ['see C:' + '/users/Alex/work', 1], ['ask git@' + 'example.org or see https://example.org/help', 1], ['clone git@' + 'github.com:me/repo.git', 0]]) {
      assert.strictEqual((await board(r, owner, 'note', '--item', '001', '--text', text)).code, 0);
      assert.strictEqual((await board(r, owner, 'build')).code, code, text);
    }
    assert.strictEqual((await note('003')).code, 1, 'a part of a phase takes no note of its own');
  } finally {
    gone(r);
  }
});
