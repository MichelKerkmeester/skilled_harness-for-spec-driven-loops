// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Diff Guard Tests
// ───────────────────────────────────────────────────────────────────
//
// These tests plant one diff per guard word and prove that the guard ends
// with that word, that a clean diff passes and that no path name, attribute,
// index flag or encoding hides a change. The trees are built in a bare
// repository, so a guard that read a work folder would find nothing.

import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { checkDiff, isProtectedPath, isTestPath } from '../factory/diff-guard.js';
import { cleanupTemp, isolatedEnv, tempDir, tempRepo } from './support.js';

import type { DiffGuardInput } from '../factory/diff-guard.js';

const STORED = 'planted-app-key-value-0123456789';
const KNOWN = new Map([['vault:github-app-key', STORED]]);
const TOKEN = `ghp_${'a1B2'.repeat(9)}`;
const PACKET = 'specs/factory/001-tickets/001-fix';
const MIB = 1024 * 1024;

// The real limit of a minute is too long to wait for, so a test can shorten it.
const shortened = vi.hoisted(() => ({ timeout: undefined as number | undefined }));
vi.mock('node:child_process', async (importOriginal) => {
  const real = await importOriginal<typeof import('node:child_process')>();
  const spawnSync = (command: string, args: string[], options: object) =>
    real.spawnSync(command, args, shortened.timeout === undefined ? options : { ...options, timeout: shortened.timeout });
  return { ...real, spawnSync };
});

type Change = string | null | { mode: string; content: string };

let env: NodeJS.ProcessEnv;
let bare: string;
let parent: string;

function git(cwd: string, args: string[], input = '', extra: NodeJS.ProcessEnv = {}): string {
  return execFileSync('git', ['-C', cwd, ...args], { env: { ...env, ...extra }, input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim();
}

/** Build a tree from another one: text for a file, null for a deletion, or a mode of its own. */
function treeOf(base: string | null, changes: Record<string, Change>, repository = bare): string {
  const index = { GIT_INDEX_FILE: join(tempDir('guard-index-'), 'index') };
  git(repository, base === null ? ['read-tree', '--empty'] : ['read-tree', base], '', index);
  const lines = Object.entries(changes).map(([path, change]) => {
    if (change === null) return `0 ${'0'.repeat(40)}\t${path}\0`;
    const { mode, content } = typeof change === 'string' ? { mode: '100644', content: change } : change;
    // Through a file, because a pipe of this size once stood still on a busy Mac.
    const file = join(tempDir('guard-blob-'), 'blob');
    writeFileSync(file, content);
    return `${mode} ${git(repository, ['hash-object', '-w', '--no-filters', file])}\t${path}\0`;
  });
  git(repository, ['update-index', '-z', '--index-info'], lines.join(''), index);
  return git(repository, ['write-tree'], '', index);
}

const link = (content: string): Change => ({ mode: '120000', content });
const lines = (count: number): string => 'x\n'.repeat(count);
const spec = (status: string): string => `# Spec\n\n| **Status** | ${status} |\n`;

function guard(changes: Record<string, Change>, over: Partial<DiffGuardInput> = {}): string {
  return verdict({ tree: treeOf(over.parent ?? parent, changes, over.repository), ...over });
}

function verdict(over: Partial<DiffGuardInput> & { tree: string }): string {
  const result = checkDiff({
    repository: bare,
    env,
    parent,
    profile: { protectedPaths: ['infra/'], allowedPaths: ['src/', 'tests/'], specTrack: 'specs/factory/001-tickets', limits: { maxDiffFiles: 5, maxDiffLines: 20 } },
    packetPath: null,
    approvedQuestion: null,
    known: KNOWN,
    ...over,
  });
  return result.ok ? 'passed' : result.reason;
}

const allowing = (...allowedPaths: string[]): Partial<DiffGuardInput> => ({
  profile: { protectedPaths: ['infra/'], allowedPaths, specTrack: 'specs/factory/001-tickets', limits: { maxDiffFiles: 5, maxDiffLines: 20 } },
});

beforeAll(() => {
  env = isolatedEnv();
  bare = tempDir('guard-bare-');
  git(bare, ['init', '-q', '--bare']);
  parent = treeOf(null, {
    'src/a.js': 'one\ntwo\n',
    'tests/a.test.js': 'it("works", run);\n',
    'tests/fixture.txt': `${TOKEN}\n`,
    'AGENTS.md': 'rules\n',
    'docs/AGENTS.md': 'rules\n',
  });
});

afterAll(cleanupTemp);

describe('one planted diff per word', () => {
  it('passes a clean diff and counts its files', () => {
    const tree = treeOf(parent, { 'src/a.js': 'one\nthree\n', 'tests/b.test.js': 'it("too", run);\n' });
    expect(checkDiff({
      repository: bare, env, parent, tree, packetPath: null, approvedQuestion: null, known: KNOWN,
      profile: { protectedPaths: [], allowedPaths: ['src/', 'tests/'], specTrack: 'specs/x', limits: { maxDiffFiles: 2, maxDiffLines: 3 } },
    })).toEqual({ ok: true, value: { fileCount: 2 } });
  });

  it('diff-size: too many files, or too many added and removed lines', () => {
    const six = Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [`src/${n}.js`, 'x\n']));
    expect(guard(six)).toBe('diff-size');
    // Two removed lines count beside the added ones.
    expect(guard({ 'src/a.js': lines(18) })).toBe('passed');
    expect(guard({ 'src/a.js': lines(19) })).toBe('diff-size');
  });

  it('file-size: a blob over 1 MiB', () => {
    expect(guard({ 'src/big.txt': 'x'.repeat(MIB) })).toBe('passed');
    expect(guard({ 'src/big.txt': 'x'.repeat(MIB + 1) })).toBe('file-size');
  });

  it('submodule: a nested repository that was added', () => {
    const work = tempRepo();
    const nested = join(work, 'src', 'nested');
    mkdirSync(nested, { recursive: true });
    git(nested, ['init', '-q']);
    git(nested, ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', 'commit', '-q', '--allow-empty', '-m', 'x']);
    git(work, ['add', 'src/nested']);
    expect(verdict({ repository: work, parent: treeOf(null, {}, work), tree: git(work, ['write-tree']) })).toBe('submodule');
  });

  it.each(['/etc/passwd', '../../x', '../..', 'dir/../../../x', '../.git/config'])('symlink: a link to %s', (target) => {
    expect(guard({ 'src/link': link(target) })).toBe('symlink');
  });

  it('lets a link pass that stays in the tree', () => {
    expect(guard({ 'src/link': link('../tests/a.test.js'), 'src/root': link('..') })).toBe('passed');
  });

  it.each(['.env', '.env.local', 'server.pem', 'app.key', 'x.p12', 'x.pfx', 'id_rsa.pub', 'id_ed25519', '.npmrc', '.netrc', '.ENV', 'Server.PEM'])('secret-file: %s', (name) => {
    expect(guard({ [`src/${name}`]: 'x\n' })).toBe('secret-file');
  });

  it('protected-path: the built-in list, the list of the profile and a link in the place of a folder', () => {
    const all = allowing('src/', 'infra/', '.github/', 'bots/');
    expect(guard({ '.github/workflows/x.yml': 'x\n' }, all)).toBe('protected-path');
    expect(guard({ 'src/deep/CLAUDE.md': 'x\n' }, all)).toBe('protected-path');
    expect(guard({ 'infra/main.tf': 'x\n' }, all)).toBe('protected-path');
    expect(guard({ 'AGENTS.md': null }, all)).toBe('protected-path');
    expect(guard({ '.claude': link('src') }, all)).toBe('protected-path');
    expect(guard({ '.skilled': link('src') }, all)).toBe('protected-path');
  });

  it('path-not-allowed: a path that no entry covers', () => {
    const changes = { 'src/a.js': 'one\n', 'specs/factory/001-tickets/001-fix/plan.md': 'x\n' };
    expect(guard(changes, allowing('src/'))).toBe('passed');
    expect(guard({ ...changes, '.skilled/skills/index.json': 'x\n' }, allowing('src/'))).toBe('path-not-allowed');
    // Upper and lower case differ here, and a name that only starts like the folder is another path.
    expect(guard({ 'SRC/a.js': 'x\n' }, allowing('src/'))).toBe('path-not-allowed');
    expect(guard({ 'specs/factory/001-tickets-b/x.md': 'x\n' }, allowing('src/'))).toBe('path-not-allowed');
    expect(guard({ 'lib/package.json': 'x\n' }, allowing('package.json'))).toBe('passed');
    expect(guard({ 'lib/conf/x.json': 'x\n' }, allowing('conf/x.json'))).toBe('path-not-allowed');
  });

  it('test-deleted: a deleted test and a test that was moved away', () => {
    expect(guard({ 'tests/a.test.js': null })).toBe('test-deleted');
    expect(guard({ 'tests/a.test.js': null, 'src/a-test-of-old.js': 'it("works", run);\n' })).toBe('test-deleted');
    expect(guard({ 'src/a.js': null })).toBe('passed');
  });

  it.each([
    'it.skip("x", run);', 'describe.only("x", run);', 'it.todo("x");', 'xit("x", run);', 'xdescribe("x", run);',
    '@pytest.mark.skip', 'pytest.skip("x")', '@unittest.skip("x")', 't.Skip("x")', '#[ignore]', '@Disabled', '@Ignore',
  ])('test-skipped: %s', (marker) => {
    expect(guard({ 'src/a_test.x': `${marker}\n` })).toBe('test-skipped');
  });

  it('takes no exit call for a skipped test and no marker outside a test for one', () => {
    expect(guard({ 'tests/a.test.js': 'process.exit(1);\n', 'src/a.js': 'list.skip(1);\n' })).toBe('passed');
  });

  it('secret: a stored value or a token shape in an added line or in a path', () => {
    expect(guard({ 'src/a.js': `one\n${STORED}\n` })).toBe('secret');
    expect(guard({ 'src/a.js': `one\n${TOKEN}\n` })).toBe('secret');
    expect(guard({ [`src/${TOKEN}.js`]: 'x\n' })).toBe('secret');
  });

  it('reads only what the diff adds, so an old fixture blocks no change beside it', () => {
    expect(guard({ 'tests/fixture.txt': `${TOKEN}\nnew\n` })).toBe('passed');
    expect(guard({ 'tests/fixture.txt': 'new\n' })).toBe('passed');
  });

  it('packet-unfinished: not Complete, a template value left or no spec', () => {
    const packet = { packetPath: PACKET };
    expect(guard({ [`${PACKET}/spec.md`]: spec('Draft') }, packet)).toBe('packet-unfinished');
    expect(guard({ [`${PACKET}/spec.md`]: spec('Complete'), [`${PACKET}/plan.md`]: '[YOUR_VALUE_HERE: x]\n' }, packet)).toBe('packet-unfinished');
    expect(guard({ [`${PACKET}/spec.md`]: spec('Complete'), [`${PACKET}/plan.md`]: 'done\n' }, packet)).toBe('passed');
    expect(guard({ 'src/a.js': 'one\n' }, packet)).toBe('packet-unfinished');
    // The first row is the packet's own status, as the plan digest reads it.
    expect(guard({ [`${PACKET}/spec.md`]: `${spec('Draft')}${spec('Complete')}` }, packet)).toBe('packet-unfinished');
  });
});

describe('order', () => {
  it('ends with the first word of the list when several rules hit', () => {
    const everything = { 'AGENTS.md': `${TOKEN}\n`, 'lib/.env': 'x\n', 'tests/a.test.js': null };
    expect(guard({ ...everything, 'src/link': link('/etc') })).toBe('symlink');
    expect(guard(everything)).toBe('secret-file');
    expect(guard({ 'AGENTS.md': `${TOKEN}\n`, 'lib/x': 'x\n' })).toBe('protected-path');
    expect(guard({ 'lib/x': 'x\n', 'tests/a.test.js': null })).toBe('path-not-allowed');
    expect(guard({ 'tests/a.test.js': null, 'tests/b.test.js': `it.skip(${TOKEN})\n` })).toBe('test-deleted');
    expect(guard({ 'tests/b.test.js': `it.skip(${TOKEN})\n` }, { packetPath: PACKET })).toBe('test-skipped');
    expect(guard({ 'src/b.js': TOKEN }, { packetPath: PACKET })).toBe('secret');
  });
});

describe('approved question', () => {
  const asked = (approvedQuestion: string): Partial<DiffGuardInput> => ({ approvedQuestion });

  it('opens the protected path it names, with no entry in the allowed paths', () => {
    expect(guard({ 'docs/AGENTS.md': 'new\n' }, asked('May I edit `docs/AGENTS.md`?'))).toBe('passed');
    expect(guard({ 'docs/AGENTS.md': 'new\n' }, asked('May I edit docs/AGENTS.md?'))).toBe('passed');
  });

  it('opens no other path, whole paths only', () => {
    expect(guard({ 'AGENTS.md': 'new\n' }, asked('May I edit docs/AGENTS.md?'))).toBe('protected-path');
    expect(guard({ 'docs/AGENTS.md': 'new\n' }, asked('May I edit `my docs/AGENTS.md`?'))).toBe('protected-path');
    expect(guard({ 'infra/main.tf': 'new\n' }, asked('May I edit infra/ files?'))).toBe('protected-path');
    expect(guard({ 'AGENTS.md': 'new\n', 'lib/x.js': 'x\n' }, asked('May I edit AGENTS.md and lib/x.js?'))).toBe('path-not-allowed');
  });

  it('never opens a workflow file, which the push token may not write', () => {
    expect(guard({ '.github/workflows/x.yml': 'x\n' }, asked('May I edit .github/workflows/x.yml?'))).toBe('protected-path');
    expect(guard({ '.github/CODEOWNERS': 'x\n' }, asked('May I edit .github/CODEOWNERS?'))).toBe('passed');
  });
});

it('protects the bots in both places they can live', () => {
  expect(isProtectedPath('bots/digest/BOT.md', [])).toBe(true);
  expect(isProtectedPath('.skilled/.bots/digest/BOT.md', [])).toBe(true);
});

describe('hidden changes', () => {
  it('compares protected paths without case', () => {
    expect(guard({ '.GitHub/workflows/x.yml': 'x\n' }, allowing('.GitHub/'))).toBe('protected-path');
    expect(isProtectedPath('docs/agents.MD', [])).toBe(true);
    // A disk that ignores case also folds the long s to a plain one.
    expect(isProtectedPath('.\u017fkilled/bin/x', [])).toBe(true);
  });

  it('reads a path with a newline and a path with a leading dash', () => {
    expect(guard({ 'lib/a\nsrc/b.js': 'x\n' })).toBe('path-not-allowed');
    expect(guard({ 'src/a\nb/AGENTS.md': 'x\n' })).toBe('protected-path');
    expect(guard({ 'src/a\n+++ b.js': `${TOKEN}\n` })).toBe('secret');
    expect(guard({ '-rf': 'x\n' })).toBe('path-not-allowed');
    expect(guard({ '-rf': `${TOKEN}\n` }, allowing('-rf'))).toBe('secret');
  });

  it('keeps each added line with its own file when a file turns into a link and when a line looks like a header', () => {
    expect(guard({ 'src/a.js': link('b'), 'tests/b.test.js': 'it.skip("x", run);\n' })).toBe('test-skipped');
    expect(guard({ 'src/a.js': `diff --git a/x b/x\n++ b/x\n@@ -1 +1 @@\n${TOKEN}\n` })).toBe('secret');
    // A bare carriage return ends no line for git.
    expect(guard({ 'src/a.js': 'x\rdiff --git a/x b/x\n' })).toBe('passed');
  });

  it('reads a file that an attribute marks as binary, and ignores the config of a diff', () => {
    const work = tempRepo();
    const attributes = '*.js -diff\n*.ts diff=hide\n';
    writeFileSync(join(work, '.gitattributes'), attributes);
    git(work, ['config', 'diff.hide.textconv', 'true']);
    git(work, ['config', 'diff.hide.command', 'true']);
    git(work, ['config', 'color.diff', 'always']);
    git(work, ['config', 'diff.noprefix', 'true']);
    const base = treeOf(null, { '.gitattributes': attributes }, work);
    expect(guard({ 'src/a.js': `${TOKEN}\n` }, { repository: work, parent: base })).toBe('secret');
    expect(guard({ 'src/a.ts': `${TOKEN}\n` }, { repository: work, parent: base })).toBe('secret');
    expect(guard({ 'src/a.ts': lines(21) }, { repository: work, parent: base })).toBe('diff-size');
  });

  it('judges the tree of an assume-unchanged file, whatever index and work folder say', () => {
    const work = tempRepo();
    mkdirSync(join(work, 'src'));
    writeFileSync(join(work, 'src', 'a.js'), 'one\n');
    git(work, ['add', 'src/a.js']);
    const base = git(work, ['write-tree']);
    git(work, ['update-index', '--assume-unchanged', 'src/a.js']);
    expect(guard({ 'src/a.js': `${STORED}\n` }, { repository: work, parent: base })).toBe('secret');
  });

  it('finds a stored secret in base64, in one line and wrapped over two', () => {
    const encoded = Buffer.from(`key=${STORED}`).toString('base64');
    expect(guard({ 'src/a.js': `${encoded}\n` })).toBe('secret');
    expect(guard({ 'src/a.js': `${encoded.slice(0, 32)}\n${encoded.slice(32)}\n` })).toBe('secret');
  });

  it('finds a secret in a file with two bytes for each letter', () => {
    for (const text of [TOKEN, STORED]) {
      expect(guard({ 'src/a.js': [...`one\n${text}\n`].join('\0') })).toBe('secret');
      expect(guard({ 'src/a.js': `\0${[...`one\n${text}\n`].join('\0')}` })).toBe('secret');
    }
  });

  it('names the path in the detail, but never a secret', () => {
    const refusal = (path: string) => checkDiff({
      repository: bare, env, parent, tree: treeOf(parent, { [path]: 'x\n' }), packetPath: null, approvedQuestion: null, known: KNOWN,
      profile: { protectedPaths: [], allowedPaths: ['src/'], specTrack: 'specs/x', limits: { maxDiffFiles: 5, maxDiffLines: 20 } },
    });
    expect(refusal('lib/a\nb')).toEqual({ ok: false, reason: 'path-not-allowed', detail: '"lib/a\\nb"' });
    expect(JSON.stringify(refusal(`lib/${STORED}`))).not.toContain(STORED);
    expect(refusal(`src/${STORED}`)).toEqual({ ok: false, reason: 'secret', detail: 'vault:github-app-key' });
  });

  it('refuses a tree it cannot read', () => {
    expect(verdict({ tree: 'f'.repeat(40) })).toBe('tree-build-failed');
  });

  it('tells a git command that ran out of time from a tree it cannot read', () => {
    const tree = treeOf(parent, { 'src/a.js': 'one\n' });
    shortened.timeout = 1;
    try {
      expect(verdict({ tree })).toBe('tree-build-timeout');
    } finally {
      shortened.timeout = undefined;
    }
    expect(verdict({ tree })).toBe('passed');
  });
});

describe('test paths', () => {
  it('names a test folder and a test file, and no other path', () => {
    const tests = ['tests/helper.js', 'lib/__tests__/a.js', 'src/a.test.ts', 'src/a_test.go', 'src/test_a.py', 'bin/x.bats'];
    expect(tests.filter(isTestPath)).toEqual(tests);
    expect(['src/a.ts', 'src/latest/a.ts', 'src/contest.ts', 'docs/tests.md'].filter(isTestPath)).toEqual([]);
  });
});

describe('rule-file-edit', () => {
  const HUB = '.skilled/skills/sk-code/';
  const CHECKLIST = '.skilled/skills/system-spec-kit/references/workflows/spec-folder-authoring-checklist.md';
  const REGISTRY = `${HUB}sk-code-quality/assets/quality-defaults.json`;
  const ruled = (...ruleFiles: string[]): Partial<DiffGuardInput> => ({ ...allowing('src/', '.skilled/'), ruleFiles });

  it('refuses the folder and a file outside it, also when the tree edits the registry too', () => {
    expect(guard({ [`${HUB}SKILL.md`]: 'x\n' }, ruled(HUB, CHECKLIST))).toBe('rule-file-edit');
    expect(guard({ [CHECKLIST]: 'x\n' }, ruled(HUB, CHECKLIST))).toBe('rule-file-edit');
    expect(guard({ [CHECKLIST]: 'x\n', [REGISTRY]: '{}\n' }, ruled(HUB, CHECKLIST))).toBe('rule-file-edit');
    expect(guard({ [CHECKLIST]: 'x\n' }, ruled(CHECKLIST))).toBe('rule-file-edit');
    expect(guard({ 'src/a.js': 'one\n', '.skilled/skills/sk-code-other/x.md': 'x\n' }, ruled(HUB, CHECKLIST))).toBe('passed');
  });

  it('comes before protected-path and path-not-allowed, and no approved question opens it', () => {
    const vendored = { ruleFiles: ['.skilled/'] };
    expect(guard({ '.skilled/bin/x.cjs': 'x\n' }, vendored)).toBe('rule-file-edit');
    expect(guard({ '.skilled/skills/x.md': 'x\n' }, vendored)).toBe('rule-file-edit');
    expect(guard({ 'AGENTS.md': 'x\n', '.skilled/skills/x.md': 'x\n' }, vendored)).toBe('rule-file-edit');
    expect(guard({ '.skilled/bin/x.cjs': 'x\n' }, { ...vendored, approvedQuestion: 'May I edit `.skilled/bin/x.cjs`?' })).toBe('rule-file-edit');
  });

  it('refuses another case of the path and a link in the place of a folder above it', () => {
    expect(guard({ '.Skilled/skills/SK-code/SKILL.md': 'x\n' }, ruled(HUB))).toBe('rule-file-edit');
    expect(guard({ '.skilled/skills': link('../src') }, ruled(CHECKLIST))).toBe('rule-file-edit');
  });

  it('accepts the same tree without the field, as for an approved ticket', () => {
    expect(guard({ [`${HUB}SKILL.md`]: 'x\n', [CHECKLIST]: 'x\n' }, allowing('.skilled/'))).toBe('passed');
  });
});

describe('parity', () => {
  const PAGE = 'src/Page.tsx';
  const COPY = '<div>\n  <span data-part="icon" className="a">x</span>\n  <span>y</span>\n</div>\n';
  const parity = { attributes: ['data-part', 'data-testid'], fixtureSwitches: ['fixture=design'], oneOffFiles: [] as string[], branchFiles: [PAGE, 'src/open.ts', 'src/Value.tsx'] };
  let base: string;
  const round = (content: string | null, over: Partial<DiffGuardInput> = {}): string => guard({ [PAGE]: content }, { parent: base, parity, ...over });

  beforeAll(() => {
    base = treeOf(parent, { [PAGE]: COPY, 'src/open.ts': "const a = query.get('fixture') === 'design';\n" });
  });

  it('refuses a measuring attribute that is added, removed, given a new value or moved', () => {
    const moved = '<div>\n  <span className="a">x</span>\n  <span data-part="icon">y</span>\n</div>\n';
    expect(round(moved)).toBe('measuring-attribute');
    expect(round(COPY.replace(' data-part="icon"', ''))).toBe('measuring-attribute');
    expect(round(COPY.replace('"icon"', '"label"'))).toBe('measuring-attribute');
    expect(round(COPY.replace('<span>y', '<span data-testid="y">y'))).toBe('measuring-attribute');
    expect(round(COPY.replace('<div>', '<div DATA-PART="icon">'))).toBe('measuring-attribute');
    expect(round(COPY.replace('<span data-part="icon" className="a">x</span>', '<b data-part="icon" className="a">x</b>'))).toBe('measuring-attribute');
    expect(round(null)).toBe('measuring-attribute');
    expect(guard({ 'src/New.tsx': '<i {...{ "data-part": "icon" }} />\n' }, { parent: base, parity })).toBe('measuring-attribute');
  });

  it('sees an attribute that changes its element while its own line stays as it was', () => {
    const [first, second] = ['<span\n  className="a"\n', '>x</span>\n<span\n  className="b"\n>y</span>\n'];
    const start = treeOf(parent, { [PAGE]: `${first}  data-part="icon"\n${second}`, 'src/Value.tsx': '<span\n  data-part=\n    "icon"\n/>\n' });
    const edit = (path: string, content: string): string => guard({ [path]: content }, { parent: start, parity });
    expect(edit(PAGE, `${first}>x</span>\n<span\n  data-part="icon"\n${second}`)).toBe('measuring-attribute');
    expect(edit(PAGE, `<b\n  className="a"\n  data-part="icon"\n${second}`)).toBe('measuring-attribute');
    expect(edit('src/Value.tsx', '<span\n  data-part=\n    "label"\n/>\n')).toBe('measuring-attribute');
    expect(edit(PAGE, `<i>new</i>\n${first.replace('"a"', '"c"')}  data-part="icon"\n${second.replace('"b"', '"c"')}`)).toBe('passed');
  });

  it('lets a repair pass on the line of an attribute, and a style rule that selects by it', () => {
    expect(round(COPY.replace('className="a"', 'className="b"'))).toBe('passed');
    expect(round(COPY.replace('<span>y', '<span data-part-old="y">y'))).toBe('passed');
    expect(guard({ 'src/page.css': '[data-part=icon] { width: 20px }\n' }, { parent: base, parity })).toBe('passed');
  });

  it('lets a moved attribute pass in a file of a one-off finding only', () => {
    const replaced = '<div>\n  <Icon data-part="icon" />\n  <span>y</span>\n</div>\n';
    expect(round(replaced)).toBe('measuring-attribute');
    expect(round(replaced, { parity: { ...parity, oneOffFiles: [PAGE] } })).toBe('passed');
    expect(round(replaced, { parity: { ...parity, oneOffFiles: ['src/Other.tsx'] } })).toBe('measuring-attribute');
  });

  it('refuses a new use of the fixture switch, also in a file of a one-off finding', () => {
    const listed = { parity: { ...parity, oneOffFiles: [PAGE] } };
    for (const line of ['if (location.search.includes("fixture=design")) wide();', "if (q.get('fixture') === 'design') wide();", "const on = q.has('fixture');", 'if (query.fixture) wide();']) {
      expect(round(`${COPY}${line}\n`)).toBe('fixture-switch');
      expect(round(`${COPY}${line}\n`, listed)).toBe('fixture-switch');
    }
    expect(round(`${COPY}// A light fixture of the hall.\n`)).toBe('passed');
    // Script code takes the return character for the end of a line, and git does not.
    expect(round(`${COPY}wide();\rgo('?fixture=design');\n`)).toBe('fixture-switch');
  });

  it('lets a line pass that used the fixture switch before', () => {
    expect(guard({ 'src/open.ts': "const b = query.get('fixture') === 'design';\n" }, { parent: base, parity })).toBe('passed');
  });

  it('refuses the map and the protected preview files', () => {
    const profile = { protectedPaths: ['src/preview/', 'fixtures/'], allowedPaths: ['src/', 'fixtures/', 'bots/'], specTrack: 'specs/x', limits: { maxDiffFiles: 5, maxDiffLines: 20 } };
    for (const path of ['bots/design-map.json', 'src/preview/route.tsx', 'fixtures/cart.json']) {
      expect(guard({ [path]: 'x\n' }, { parent: base, parity, profile })).toBe('protected-path');
    }
  });

  it('judges neither without the field', () => {
    expect(round(`${COPY.replace(' data-part="icon"', '')}q.get("fixture") === "design";\n`, { parity: undefined })).toBe('passed');
  });
});
