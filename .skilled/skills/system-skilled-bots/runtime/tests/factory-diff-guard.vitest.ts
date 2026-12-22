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

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { checkDiff, isProtectedPath } from '../factory/diff-guard.js';
import { cleanupTemp, isolatedEnv, tempDir, tempRepo } from './support.js';

import type { DiffGuardInput } from '../factory/diff-guard.js';

const STORED = 'planted-app-key-value-0123456789';
const KNOWN = new Map([['vault:github-app-key', STORED]]);
const TOKEN = `ghp_${'a1B2'.repeat(9)}`;
const PACKET = 'specs/factory/001-tickets/001-fix';
const MIB = 1024 * 1024;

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
});
