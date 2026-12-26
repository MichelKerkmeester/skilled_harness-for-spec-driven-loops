// ───────────────────────────────────────────────────────────────────
// MODULE: Work Order Checker Tests
// ───────────────────────────────────────────────────────────────────
// Each case plants one fault in a small copy, because a checker that accepts it would let it land.
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const { test } = require('node:test');

const CHECKER = path.join(__dirname, 'check-item.cjs');
// A stand-in for vitest: it runs cases that compare the product file and writes the same report.
const RUNNER = `#!/usr/bin/env node
const fs = require('node:fs');
const out = process.argv.find((word) => word.startsWith('--outputFile=')).slice(13);
const product = fs.existsSync('product.txt') ? fs.readFileSync('product.txt', 'utf8') : '';
const cases = JSON.parse(fs.readFileSync('cases.json', 'utf8'));
const results = cases.map(({ name, wants }) => ({ fullName: name, status: product.includes(wants) ? 'passed' : 'failed' }));
fs.writeFileSync(out, JSON.stringify({ testResults: [{ assertionResults: results }] }));
process.exit(results.every((one) => one.status === 'passed') ? 0 : 1);
`;

function write(file, content, mode) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content, mode ? { mode } : {});
}

function seed(root) {
  write(path.join(root, 'rt/product.txt'), 'old\n');
  write(path.join(root, 'rt/cases.json'), '[]');
  write(path.join(root, 'rt/package.json'), JSON.stringify({ scripts: { typecheck: 'true' } }));
  write(path.join(root, 'rt/node_modules/.bin/vitest'), RUNNER, 0o755);
  write(path.join(root, 'work/tasks.md'), '- [ ] first\n- [ ] second\n');
  write(path.join(root, '.gitignore'), 'node_modules\n');
  const git = (...args) => execFileSync('git', ['-C', root, '-c', 'user.name=t', '-c', 'user.email=t@localhost', '-c', 'core.hooksPath=/dev/null', ...args], { stdio: 'pipe' });
  git('init', '-q');
  git('add', '-A');
  git('commit', '-qm', 'seed');
}

/** Builds a main tree, one worker copy and its report folder, then lets the case change them. */
function setup(t, item, change = () => {}) {
  const base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'check-item-test-')));
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));
  const main = path.join(base, 'main');
  const lead = path.join(base, 'lead');
  const copy = path.join(base, 'w/one');
  const out = path.join(base, 'out/one');
  seed(main);
  seed(copy);
  seed(lead);
  write(path.join(out, 'REPORT.md'), 'done\n');
  const itemsFile = path.join(main, 'items.json');
  fs.writeFileSync(itemsFile, JSON.stringify({ copies: path.join(base, 'w'), reports: path.join(base, 'out'), base: { folder: lead, commit: 'HEAD' }, items: { one: item } }));
  change({ main, copy, out });
  const check = (step) => {
    const result = spawnSync(process.execPath, [CHECKER, itemsFile, step, 'one'], { encoding: 'utf8' });
    return { exit: result.status, text: result.stdout + result.stderr };
  };
  return { main, copy, lead, out, check };
}

const CODE = {
  allowed: ['rt/product.txt', 'rt/cases.json'], product: ['rt/product.txt'],
  tests: { cwd: 'rt', files: ['a'], words: ['new thing'], red: ['new thing'] },
};
const build = (root, cases = [{ name: 'the new thing holds', wants: 'new' }]) => {
  write(path.join(root, 'rt/product.txt'), 'new\n');
  write(path.join(root, 'rt/cases.json'), JSON.stringify(cases));
};

test('a good build passes and the copy keeps its change', (t) => {
  const { copy, check } = setup(t, CODE, ({ copy: root }) => build(root));
  assert.deepEqual(check('build'), { exit: 0, text: 'build one: ok\n' });
  assert.equal(fs.readFileSync(path.join(copy, 'rt/product.txt'), 'utf8'), 'new\n');
});

for (const [name, item, change, message] of [
  ['an untouched copy', CODE, () => {}, /holds no change/],
  ['a missing report', CODE, ({ copy, out }) => { build(copy); fs.rmSync(path.join(out, 'REPORT.md')); }, /REPORT\.md is missing/],
  ['a file outside the allowed paths', CODE, ({ copy }) => { build(copy); write(path.join(copy, 'rt/other.txt'), 'x'); }, /outside the allowed paths: rt\/other\.txt/],
  ['a missing case', CODE, ({ copy }) => build(copy, [{ name: 'something else', wants: 'new' }]), /no case in the copy has "new thing"/],
  ['a failing case', CODE, ({ copy }) => build(copy, [{ name: 'new thing', wants: 'absent' }]), /test files fail/],
  ['a case that passes on the old code', CODE, ({ copy }) => build(copy, [{ name: 'new thing', wants: '' }]), /also passes on the old code/],
  ['a change in the tests only', CODE, ({ copy }) => write(path.join(copy, 'rt/cases.json'), '[{"name":"new thing","wants":""}]'), /touches no product file/],
  ['a missing text', { ...CODE, texts: { 'rt/product.txt': ['absent'] } }, ({ copy }) => build(copy), /has no text for/],
]) {
  test(`a build is refused for ${name}`, (t) => {
    const { check } = setup(t, item, change);
    const { exit, text } = check('build');
    assert.equal(exit, 1);
    assert.match(text, message);
  });
}

test('a review counts only for the state it read', (t) => {
  const { copy, out, check } = setup(t, CODE, ({ copy: root }) => build(root));
  const digest = check('digest').text.trim();
  write(path.join(out, 'REVIEW.md'), `State ${digest}\nCOUNTS p0=0 p1=1\n`);
  assert.match(check('review').text, /counts p0=0 p1=1/);
  write(path.join(out, 'REVIEW.md'), `State ${digest}\nCOUNTS p0=0 p1=0\n`);
  assert.equal(check('review').exit, 0);
  write(path.join(copy, 'rt/product.txt'), 'new and later\n');
  assert.match(check('review').text, /another state/);
});

test('a landing needs the change in the main tree', (t) => {
  const { main, check } = setup(t, CODE, ({ copy: root }) => build(root));
  assert.match(check('land').text, /no case in the main tree/);
  build(main);
  assert.equal(check('land').exit, 0);
});

test('a landing judges the landed tests and never the copy of the worker', (t) => {
  const { main, copy, lead, check } = setup(t, CODE, ({ copy: root }) => build(root));
  fs.rmSync(copy, { recursive: true });
  build(main);
  assert.equal(check('land').exit, 0);
  build(main, [{ name: 'the new thing holds', wants: '' }]);
  assert.match(check('land').text, /also passes on the old code/);
  build(main);
  write(path.join(lead, 'rt/product.txt'), 'new\n');
  assert.match(check('land').text, /copy of the lead was changed/);
  assert.equal(fs.readFileSync(path.join(main, 'rt/product.txt'), 'utf8'), 'new\n');
});

test('a case that does not run on the old code is no proof', (t) => {
  const { main, check } = setup(t, CODE);
  build(main);
  write(path.join(main, 'rt/node_modules/.bin/vitest'), RUNNER, 0o755);
  // This suite hides its case as soon as the product is old.
  const hiding = RUNNER.replace('const results = cases', "const results = (product.includes('new') ? cases : [])");
  write(path.join(main, '../lead/rt/node_modules/.bin/vitest'), hiding, 0o755);
  assert.match(check('land').text, /no case "new thing" runs on the old code/);
});

test('a word inside a longer word needs a case of its own', (t) => {
  const item = { ...CODE, tests: { ...CODE.tests, words: ['overlay', 'fuse-overlayfs'], red: ['overlay'] } };
  const { copy, check } = setup(t, item, ({ copy: root }) => build(root, [{ name: 'fuse-overlayfs is refused', wants: 'new' }]));
  assert.match(check('build').text, /no case in the copy has "overlay"/);
  build(copy, [{ name: 'fuse-overlayfs is refused', wants: 'new' }, { name: 'overlay is refused', wants: 'new' }]);
  assert.equal(check('build').exit, 0);
});

test('a trial needs its exit code and its words', (t) => {
  assert.equal(setup(t, { command: 'echo all good', prints: ['good'] }).check('trial').exit, 0);
  assert.match(setup(t, { command: 'echo bad', prints: ['good'] }).check('trial').text, /printed nothing/);
  assert.match(setup(t, { command: 'echo good; exit 3', prints: ['good'] }).check('trial').text, /ends with 3/);
});

test('a box table needs a row per box, a real proof and ticks that agree', (t) => {
  const item = { allowed: [], artifact: 'boxes.md', landsAt: 'boxes.md', boxes: { folders: ['work'], count: 2 } };
  const table = (proof) => `| Place | Box | Verdict | Proof |\n|---|---|---|---|\n| work/tasks.md:1 | first | DONE | ${proof} |\n| work/tasks.md:2 | second | NOT DONE | nothing found |\n`;
  const { main, out, check } = setup(t, item);
  write(path.join(out, 'boxes.md'), table('`rt/product.txt:1`').replace(/.*tasks\.md:2.*\n/, ''));
  assert.match(check('build').text, /1 open boxes have no row/);
  write(path.join(out, 'boxes.md'), table('`rt/absent.txt:1`'));
  assert.match(check('build').text, /without a file or commit/);
  write(path.join(out, 'boxes.md'), table('`rt/product.txt:1`'));
  assert.equal(check('build').exit, 0);
  write(path.join(main, 'boxes.md'), table('`rt/product.txt:1`'));
  assert.match(check('land').text, /says DONE and its box is open/);
  write(path.join(main, 'work/tasks.md'), '- [x] first\n- [ ] second\n');
  assert.equal(check('land').exit, 0);
});

test('a plan is refused for a cited line that does not exist', (t) => {
  const item = { allowed: [], artifact: 'plan.md', cites: true, artifactTexts: { 'plan.md': ['^## Tests'] } };
  const cite = (line) => `## Tests\n${Array(5).fill(`\`rt/product.txt:${line}\``).join('\n')}\n`;
  const { out, check } = setup(t, item);
  write(path.join(out, 'plan.md'), cite(1));
  assert.equal(check('build').exit, 0);
  write(path.join(out, 'plan.md'), cite(90));
  assert.match(check('build').text, /line 90 is cited/);
});
