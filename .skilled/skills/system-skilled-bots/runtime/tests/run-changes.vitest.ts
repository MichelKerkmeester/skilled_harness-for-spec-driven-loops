// ───────────────────────────────────────────────────────────────────
// MODULE: Run Changes Tests
// ───────────────────────────────────────────────────────────────────
//
// Each test has a real repository with a worktree beside it, as a bot's run
// has. What a person approves rests on this list, so most cases are a way to
// change something without it standing there.

import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, lstatSync, mkdirSync, renameSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { measureChange, runChange } from '../lib/run-changes.js';
import { writeRunRecord } from '../lib/run-record.js';
import { IDENTITY } from './runner-support.js';
import { statusWorld, writeRecord } from './status-support.js';
import { cleanupTemp, isolatedEnv, tempDir, tempRepo } from './support.js';

import type { ChangedFile, MeasureChangeInput, RunChange } from '../lib/run-changes.js';
import type { RunRecord, WorktreeEvidence } from '../lib/run-record.js';

afterEach(() => {
  vi.restoreAllMocks();
  cleanupTemp();
});

interface RunTree {
  checkoutRoot: string;
  treePath: string;
  baseCommit: string;
  env: NodeJS.ProcessEnv;
  git(cwd: string, ...args: string[]): string;
  /** Write a file of the tree with the folders it needs. */
  put(name: string, content: string | Buffer): void;
  measure(extra?: Partial<MeasureChangeInput>): RunChange;
}

function put(root: string, name: string, content: string | Buffer): void {
  mkdirSync(dirname(join(root, name)), { recursive: true });
  writeFileSync(join(root, name), content);
}

/** A repository that holds these files, and a run's own tree at its commit. */
function runTree(files: Record<string, string | Buffer>, prepare: (checkoutRoot: string) => void = () => undefined): RunTree {
  const checkoutRoot = tempRepo();
  const treePath = join(tempDir(), 'tree');
  const env = isolatedEnv();
  const git = (cwd: string, ...args: string[]): string =>
    execFileSync('git', ['-C', cwd, '-c', 'user.email=t@example.invalid', '-c', 'user.name=t', ...args], { env, encoding: 'utf8' }).trim();
  for (const [name, content] of Object.entries(files)) put(checkoutRoot, name, content);
  prepare(checkoutRoot);
  git(checkoutRoot, 'add', '-A', '-f');
  git(checkoutRoot, 'commit', '-q', '-m', 'base');
  const baseCommit = git(checkoutRoot, 'rev-parse', 'HEAD');
  git(checkoutRoot, 'worktree', 'add', '-q', '-b', 'run', treePath);
  return {
    checkoutRoot,
    treePath,
    baseCommit,
    env,
    git,
    put: (name, content) => put(treePath, name, content),
    measure: (extra = {}) => measureChange({ checkoutRoot, treePath, baseCommit, env, timeoutMs: 60_000, ...extra }),
  };
}

const lines = (count: number, text = 'x'): string => `${text}\n`.repeat(count);

/** A file as the card draws it: its name, what happened to it and its numbers. */
const row = ({ path, status, linkTo, added, removed }: ChangedFile): string => [path, status, ...(linkTo === undefined ? [] : [linkTo]), `+${added} -${removed}`].join(' ');

const FOLDERS_ONLY = { added: null, removed: null };

describe('the change of a tree', () => {
  it('names what happened to each file, the top group first and then the largest change', () => {
    const tree = runTree(
      {
        '.gitignore': '*.log\nout/\n',
        '.github/workflows/ci.yml': lines(3),
        'package.json': '{"scripts":{"test":"a"},"version":"1"}\n',
        'lib/package.json': '{"scripts":{"test":"a"},"version":"1"}\n',
        'scripts/release.sh': lines(2),
        'src/index.ts': lines(12),
        'src/csv.ts': 'one\ntwo\n',
        'src/same.ts': 'same\n',
        'kept.log': 'old\n',
        'moved.ts': 'moved\n',
      },
      (root) => symlinkSync('a', join(root, 'current')),
    );
    const { treePath, put: write } = tree;
    expect(tree.measure()).toEqual({ state: 'read', files: [], folders: [], added: 0, removed: 0 });

    write('.github/workflows/ci.yml', `${lines(3)}more\n`);
    write('package.json', '{"scripts":{"test":"b"},"version":"1"}\n');
    write('lib/package.json', '{"scripts":{"test":"a"},"version":"2"}\n');
    chmodSync(join(treePath, 'scripts/release.sh'), 0o755);
    write('tool.sh', '#!/bin/sh\n');
    chmodSync(join(treePath, 'tool.sh'), 0o755);
    rmSync(join(treePath, 'current'));
    symlinkSync('../../x', join(treePath, 'current'));
    rmSync(join(treePath, 'src/index.ts'));
    write('src/csv.ts', 'one\n2\n');
    write('deep/new/main.ts', lines(16));
    // Git takes a colon at the start for a search pattern, and a disk takes a line break in a name.
    write(':(odd)\n.ts', 'odd\n');
    renameSync(join(treePath, 'moved.ts'), join(treePath, 'moved2.ts'));
    // A file the commit holds is no ignored file, whatever the rules say. A new one is, also in the bot's own rules.
    write('kept.log', 'new\n');
    write('new.log', 'ignored\n');
    write('out/deep/file.ts', 'ignored\n');
    // A commit of the bot hides nothing.
    tree.git(treePath, 'add', '-A');
    tree.git(treePath, 'commit', '-qm', 'by the bot');

    const change = tree.measure();
    expect(change.files.map(row)).toEqual([
      '.github/workflows/ci.yml changed +1 -0',
      'package.json changed +1 -1',
      'tool.sh new +1 -0',
      'scripts/release.sh mode +0 -0',
      'current link ../../x +0 -0',
      'deep/new/main.ts new +16 -0',
      'src/index.ts deleted +0 -12',
      'kept.log changed +1 -1',
      'lib/package.json changed +1 -1',
      'src/csv.ts changed +1 -1',
      ':(odd)\n.ts new +1 -0',
      'moved.ts deleted +0 -1',
      'moved2.ts new +1 -0',
    ]);
    expect(change.files.map((file) => file.top)).toEqual([...Array(5).fill(true), ...Array(8).fill(false)]);
    expect(change).toMatchObject({ state: 'read', folders: [], added: 24, removed: 17 });
    expect(change.files.find((file) => file.path === 'src/csv.ts')?.patch).toBe('@@ -1,2 +1,2 @@\n one\n-two\n+2\n');
    expect(change.files.find((file) => file.status === 'link')).not.toHaveProperty('patch');
  });

  it('left-out: an absent left-out file is unchanged and a present one is compared as it stands', () => {
    const tree = runTree({ 'leftout/a.txt': 'A\n', 'leftout/b.txt': 'B\n', 'other/x.txt': 'x\n' });
    const { treePath, git, put } = tree;
    // A lean copy marks its left-out files in its own index and writes none of them.
    git(treePath, 'update-index', '--skip-worktree', 'leftout/a.txt', 'leftout/b.txt');
    rmSync(join(treePath, 'leftout'), { recursive: true });
    put('other/x.txt', 'y\n');
    expect(tree.measure().files.map(row)).toEqual(['other/x.txt changed +1 -1']);

    // The file the bot wrote stands on disk under its mark again and is measured as a change.
    put('leftout/a.txt', 'A changed\n');
    const change = tree.measure();
    expect(change.files.map(row).sort()).toEqual(['leftout/a.txt changed +1 -1', 'other/x.txt changed +1 -1']);
    expect(change).toMatchObject({ state: 'read', added: 2, removed: 2 });
  });

  it('left-out: an absent left-out submodule is not called deleted', () => {
    const tree = runTree({ 'a.ts': 'a\n' });
    const { checkoutRoot, treePath, git, put } = tree;
    for (const name of ['left', 'gone']) git(checkoutRoot, 'update-index', '--add', '--cacheinfo', `160000,${tree.baseCommit},${name}`);
    git(checkoutRoot, 'commit', '-qm', 'submodules');
    git(treePath, 'reset', '--hard', '-q', git(checkoutRoot, 'rev-parse', 'HEAD').trim());
    git(treePath, 'update-index', '--skip-worktree', 'left');
    for (const name of ['left', 'gone']) rmSync(join(treePath, name), { recursive: true });
    put('a.ts', 'b\n');
    const baseCommit = git(checkoutRoot, 'rev-parse', 'HEAD').trim();
    expect(tree.measure({ baseCommit }).files.map((file) => file.path).sort()).toEqual(['a.ts', 'gone']);
  });

  it('puts every place a program is started from on top', () => {
    const tree = runTree({ 'a.ts': 'a\n' });
    // The config of the checkout names the folder the hooks are really taken from.
    tree.git(tree.checkoutRoot, 'config', 'core.hooksPath', 'tools/my-hooks');
    const names = ['.GitHub/workflows/x.yml', '.husky/pre-commit', 'sub/.git/hooks/pre-push', 'tools/my-hooks/post-merge', 'bots/hello/BOT.md'];
    for (const name of names) tree.put(name, 'x\n');
    tree.put('a.ts', lines(50));
    const { files } = tree.measure();
    expect(files.filter((file) => file.top).map((file) => file.path)).toEqual([names[0], names[1], names[2], names[3], names[4]]);
    expect(files.at(-1)?.path).toBe('a.ts');
  });

  it('never follows a link and names what is no text', () => {
    const outside = tempDir();
    writeFileSync(join(outside, 'secret.txt'), 'outside\n');
    const tree = runTree({ 'was-folder/a.ts': 'a\n', 'was-file': 'text\n', 'was-binary': Buffer.from([1, 0, 2]) }, (root) => symlinkSync('was-file', join(root, 'was-link')));
    const { treePath, put: write } = tree;
    rmSync(join(treePath, 'was-folder'), { recursive: true });
    symlinkSync(outside, join(treePath, 'was-folder'));
    rmSync(join(treePath, 'was-file'));
    write('was-file/inner.ts', 'inner\n');
    rmSync(join(treePath, 'was-link'));
    write('was-link', 'plain now\n');
    write('was-binary', 'text now\n');
    write('late-zero.txt', `${lines(5000)}\0\n`);
    write('large.txt', lines(524_289));
    execFileSync('mkfifo', [join(treePath, 'pipe')]);
    write('locked.txt', 'locked\n');
    chmodSync(join(treePath, 'locked.txt'), 0);

    const change = tree.measure();
    const byPath = new Map(change.files.map((file) => [file.path, file]));
    expect([...byPath.keys()].sort()).toEqual(['large.txt', 'late-zero.txt', 'locked.txt', 'pipe', 'was-binary', 'was-file', 'was-file/inner.ts', 'was-folder', 'was-folder/a.ts', 'was-link']);
    expect(byPath.get('was-folder')).toEqual({ path: 'was-folder', status: 'link', linkTo: outside, top: true, added: 0, removed: 0 });
    expect(byPath.get('was-folder/a.ts')?.status).toBe('deleted');
    expect([byPath.get('was-file')?.status, byPath.get('was-file/inner.ts')?.status, byPath.get('was-link')?.status]).toEqual(['deleted', 'new', 'changed']);
    for (const name of ['was-binary', 'late-zero.txt', 'pipe']) {
      expect(byPath.get(name), name).toMatchObject(FOLDERS_ONLY);
      expect(byPath.get(name), name).not.toHaveProperty('cut');
    }
    for (const name of ['large.txt', 'locked.txt']) expect(byPath.get(name), name).toMatchObject({ ...FOLDERS_ONLY, cut: { at: 0, lines: 0, chars: 0 } });
    // A sum that leaves a file out would say less than what changed.
    expect(change).toMatchObject({ state: 'read', ...FOLDERS_ONLY });
  });

  it('sees a submodule that was filled or taken away', () => {
    const tree = runTree({ 'a.ts': 'a\n' });
    const { checkoutRoot, treePath, git } = tree;
    for (const name of ['one', 'two']) git(checkoutRoot, 'update-index', '--add', '--cacheinfo', `160000,${tree.baseCommit},${name}`);
    git(checkoutRoot, 'commit', '-qm', 'submodules');
    const baseCommit = git(checkoutRoot, 'rev-parse', 'HEAD');
    for (const name of ['one', 'two']) mkdirSync(join(treePath, name));
    expect(tree.measure({ baseCommit }).files).toEqual([]);
    tree.put('one/file.ts', 'x\n');
    rmSync(join(treePath, 'two'), { recursive: true });
    expect(tree.measure({ baseCommit }).files.map(row)).toEqual(['one/file.ts new +1 -0', 'two deleted +0 -0']);
  });

  it('starts no program the repository names', () => {
    const tree = runTree({ 'a.txt': 'one\n' });
    const { treePath, checkoutRoot, baseCommit, env, git } = tree;
    const marker = join(tempDir(), 'ran');
    const program = join(dirname(marker), 'trap.sh');
    writeFileSync(program, `#!/bin/sh\necho ran >> '${marker}'\ncat "$1" 2>/dev/null\n`);
    chmodSync(program, 0o755);
    for (const name of ['core.fsmonitor', 'core.pager', 'diff.external', 'diff.trap.textconv', 'filter.trap.clean', 'filter.trap.smudge']) git(checkoutRoot, 'config', name, program);
    for (const folder of [checkoutRoot, treePath]) writeFileSync(join(folder, '.gitattributes'), '* diff=trap filter=trap\n');
    writeFileSync(join(treePath, 'a.txt'), 'two\n');
    spawnSync('git', ['diff', '--shortstat', baseCommit], { cwd: treePath, env, stdio: 'ignore' });
    // A trap that never works proves nothing.
    expect(existsSync(marker)).toBe(true);
    rmSync(marker);
    expect(tree.measure().files.map(row)).toEqual(['a.txt changed +1 -1', '.gitattributes new +1 -0']);
    expect(existsSync(marker)).toBe(false);
  });

  it('puts no stored secret into a path, a link or a patch', () => {
    const secret = ['fakeOne1', 'fakeTwo2', 'fakeTri3'].join('\n');
    const tree = runTree({ 'config.txt': `${secret}\nport 1\n` });
    tree.put('config.txt', `${secret}\nport 2\n`);
    tree.put('token-fakeName9/file.ts', 'x\n');
    symlinkSync('/x/fakeName9', join(tree.treePath, 'link'));
    const clean = (text: string): string => text.replaceAll(secret, '[redacted: KEY]').replaceAll('fakeName9', '[redacted: NAME]');
    const change = tree.measure({ clean });
    expect(change.files.map(row)).toEqual(['link link /x/[redacted: NAME] +0 -0', 'config.txt changed +1 -1', 'token-[redacted: NAME]/file.ts new +1 -0']);
    expect(change.files[1]?.patch).toBe('@@ -1,2 +1,2 @@\n [redacted: KEY]\n-port 1\n+port 2\n');
    for (const line of [...secret.split('\n'), 'fakeName9']) expect(JSON.stringify(change)).not.toContain(line);
  });
});

describe('the limits', () => {
  it('takes the lines of a file away and leaves its name and numbers', () => {
    const tree = runTree({ 'a.ts': 'a\n' });
    const long = 'x'.repeat(999);
    tree.put('over.txt', lines(66, long));
    // Each fits alone, and all of them together are more than a megabyte.
    for (let index = 0; index < 20; index += 1) tree.put(`part-${String(index).padStart(2, '0')}.txt`, lines(60, long));
    const change = tree.measure();
    expect(change).toMatchObject({ state: 'read', added: 66 + 20 * 60, removed: 0 });
    expect(change.files[0]).toEqual({ path: 'over.txt', status: 'new', top: false, added: 66, removed: 0, cut: { at: 0, lines: 66, chars: 66 * 1001 + '@@ -0,0 +1,66 @@\n'.length } });
    const kept = change.files.filter((file) => file.patch !== undefined);
    expect(kept).toHaveLength(17);
    expect(change.files.slice(18).every((file) => file.cut?.lines === 60 && file.added === 60)).toBe(true);
  });

  it('names 200 files and counts more by folder with the top group by name', () => {
    const tree = runTree({ 'src/old-1.ts': 'x\n', 'src/old-2.ts': 'x\n', 'src/changed.ts': 'x\n', '.github/workflows/ci.yml': 'a\n' });
    for (let index = 0; index < 200; index += 1) tree.put(`dist/${index}.js`, 'x\n');
    const named = tree.measure();
    expect(named).toMatchObject({ state: 'read', folders: [], added: 200 });
    expect(named.files).toHaveLength(200);

    for (const name of ['old-1.ts', 'old-2.ts']) rmSync(join(tree.treePath, 'src', name));
    tree.put('src/changed.ts', 'y\n');
    tree.put('src/new.ts', 'y\n');
    tree.put('README.md', 'y\n');
    tree.put('.github/workflows/ci.yml', 'b\n');
    const change = tree.measure();
    expect(change.files.map(row)).toEqual(['.github/workflows/ci.yml changed +1 -1']);
    expect(change).toMatchObject({ state: 'read', ...FOLDERS_ONLY });
    expect(change.folders).toEqual([
      { path: 'dist/', new: 200, changed: 0, deleted: 0 },
      { path: 'src/', new: 1, changed: 1, deleted: 2 },
      { path: './', new: 1, changed: 0, deleted: 0 },
    ]);
  });

  it('counts what has no row left in a top group the bot filled', () => {
    const tree = runTree({ 'a.ts': 'a\n' });
    for (let index = 0; index < 205; index += 1) symlinkSync('../a.ts', join(tree.treePath, `link-${index}`));
    tree.put('.husky/pre-commit', 'x\n');
    const { files, folders } = tree.measure();
    expect(files).toHaveLength(200);
    expect(files[0]?.path).toBe('.husky/pre-commit');
    expect(folders).toEqual([{ path: './', new: 6, changed: 0, deleted: 0 }]);
  });

  it('says that it could not read and never shows half a list', () => {
    const tree = runTree({ 'a.ts': 'a\n' });
    for (let index = 0; index < 300; index += 1) tree.put(`dist/${index}.js`, 'x\n');
    const empty = { files: [], folders: [], ...FOLDERS_ONLY };
    expect(tree.measure({ timeoutMs: 0 })).toEqual({ state: 'failed', ...empty });
    expect(tree.measure({ baseCommit: '0'.repeat(40) })).toEqual({ state: 'failed', ...empty });
    expect(tree.measure({ treePath: join(tree.treePath, 'gone') })).toEqual({ state: 'failed', ...empty });

    // The clock stops the search after more files than could be named.
    let looks = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => ((looks += 1) > 250 ? 1e9 : 0));
    expect(tree.measure()).toEqual({ state: 'too-large', ...empty });
  });
});

describe('files older than the run', () => {
  /** A moment after everything on disk now and before everything that comes. */
  const markStart = (): number => {
    const wait = (ms: number): void => void Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
    wait(1100);
    const now = Date.now();
    wait(20);
    return now;
  };

  it('are not read, and nothing a bot can do to a file makes it one of them', () => {
    const tree = runTree({ 'src/a.ts': 'aa\n', 'src/b.ts': 'bb\n', 'one/x.ts': 'one\n', 'two/x.ts': 'two\n', 'deep/er/c.ts': 'c\n', 'gone/d.ts': 'd\n', 'e.ts': 'e\n' });
    const { treePath, put: write } = tree;
    // Written before the start, so only a measurement that reads every file finds it.
    write('e.ts', 'E\n');
    const startedAt = markStart();
    expect(tree.measure({ startedAt }).files).toEqual([]);
    expect(tree.measure().files.map(row)).toEqual(['e.ts changed +1 -1']);

    const old = lstatSync(join(treePath, 'src/a.ts')).mtime;
    write('deep/er/c.ts', 'C\n');
    utimesSync(join(treePath, 'deep/er/c.ts'), old, old);
    // Two files and two folders change places. Nothing in the folders gets a new stamp by that.
    for (const [first, second] of [['src/a.ts', 'src/b.ts'], ['one', 'two']] as const) {
      renameSync(join(treePath, first), join(treePath, 'aside'));
      renameSync(join(treePath, second), join(treePath, first));
      renameSync(join(treePath, 'aside'), join(treePath, second));
      utimesSync(join(treePath, first), old, old);
    }
    renameSync(join(treePath, 'gone'), join(treePath, 'moved'));
    const change = tree.measure({ startedAt });
    expect(change.files.map((file) => `${file.path} ${file.status}`).sort()).toEqual([
      'deep/er/c.ts changed', 'gone/d.ts deleted', 'moved/d.ts new', 'one/x.ts changed', 'src/a.ts changed', 'src/b.ts changed', 'two/x.ts changed',
      // The file from before the start stands in a folder that is looked at again, but its own stamp is old.
    ]);
  });

  it('leaves the links of the runtime out and shows one the bot turned elsewhere', () => {
    const tree = runTree({ 'a.ts': 'a\n' });
    const { checkoutRoot, treePath } = tree;
    put(checkoutRoot, 'pkg/node_modules/x/index.js', 'x\n');
    put(checkoutRoot, 'shared/file', 'x\n');
    const createdDirs = [join(treePath, 'pkg')];
    mkdirSync(createdDirs[0] as string);
    const links = [join(treePath, 'pkg/node_modules'), join(treePath, 'shared')];
    symlinkSync(join(checkoutRoot, 'pkg/node_modules'), links[0] as string);
    symlinkSync(join(checkoutRoot, 'shared'), links[1] as string);
    const startedAt = markStart();
    for (const extra of [{ startedAt }, {}]) expect(tree.measure({ links, createdDirs, ...extra }).files).toEqual([]);

    // The commit does not know the folder, so only the record says that it has to be looked at.
    tree.put('pkg/planted.js', 'x\n');
    rmSync(links[1] as string);
    symlinkSync('/etc', links[1] as string);
    for (const extra of [{ startedAt }, {}]) {
      expect(tree.measure({ links, createdDirs, ...extra }).files.map(row)).toEqual(['shared link /etc +0 -0', 'pkg/planted.js new +1 -0']);
    }
  });
});

describe('the change of a recorded run', () => {
  const kept = (tree: RunTree, extra: Partial<WorktreeEvidence> = {}): WorktreeEvidence => ({
    postureSource: 'definition', baseCommit: tree.baseCommit, links: [], createdDirs: [], setupMs: 5, disposition: 'kept', keptReason: 'awaiting-decision', detail: null, ...extra,
  });

  it('is measured for a run with a tree and says when it cannot be', () => {
    const { stateRoot } = statusWorld();
    const tree = runTree({ 'a.ts': 'a\n' });
    const options = { env: tree.env, timeoutMs: 60_000 };
    const plain = writeRecord(stateRoot, { identity: IDENTITY, botId: 'a', runId: 'r1', dispatchedAt: '2026-11-20T09:00:00.000Z', repositoryPath: tree.checkoutRoot });
    const inCheckout = (sandbox: string | null): RunRecord => ({ ...plain, posture: { ...plain.posture, sandbox } });
    expect(runChange(stateRoot, inCheckout('read-only'), options)).toBeNull();
    for (const sandbox of ['workspace-write', null]) expect(runChange(stateRoot, inCheckout(sandbox), options)?.state).toBe('not-measured');

    const withTree = (worktree: WorktreeEvidence, worktreePath: string | null = tree.treePath): RunRecord => ({ ...plain, evidence: { ...plain.evidence, worktreePath, worktree } });
    tree.put('a.ts', 'b\n');
    expect(runChange(stateRoot, withTree(kept(tree)), options)?.files.map(row)).toEqual(['a.ts changed +1 -1']);
    expect(runChange(stateRoot, withTree(kept(tree, { disposition: 'removed' })), options)).toEqual({ state: 'read', files: [], folders: [], added: 0, removed: 0 });
    expect(runChange(stateRoot, withTree(kept(tree, { baseCommit: null })), options)?.state).toBe('failed');
    expect(runChange(stateRoot, withTree(kept(tree), join(tree.treePath, 'gone')), options)?.state).toBe('failed');
  });

  it('counts from the start of the run that made the tree, through every answer since', () => {
    const { stateRoot } = statusWorld();
    const tree = runTree({ 'a.ts': 'a\n' });
    const options = { env: tree.env, timeoutMs: 60_000 };
    const record = (runId: string, dispatchedAt: Date, setupMs: number, resumedItemId: string | null): RunRecord => {
      const plain = writeRecord(stateRoot, { identity: IDENTITY, botId: 'a', runId, dispatchedAt: dispatchedAt.toISOString(), repositoryPath: tree.checkoutRoot });
      const written: RunRecord = {
        ...plain,
        request: { ...plain.request, resumedItemId },
        evidence: { ...plain.evidence, worktreePath: tree.treePath, branch: 'run', worktree: kept(tree, { setupMs }) },
      };
      expect(writeRunRecord(stateRoot, written).ok).toBe(true);
      return written;
    };
    const first = record('r1', new Date(Date.now() - 60_000), 5, null);
    tree.put('a.ts', 'by the first run\n');
    const later = new Date(Date.now() + 60_000);
    const second = record('r2', later, 0, 'r1');
    const third = record('r3', later, 0, 'r2');
    // Without the run before it nothing says when the bot began, so every file is read.
    const orphan = record('r4', later, 0, 'never-there');
    for (const run of [first, second, third, orphan]) expect(runChange(stateRoot, run, options)?.files.map(row), run.identity.runId).toEqual(['a.ts changed +1 -1']);
    // The control: a run that says it made the tree itself is believed.
    expect(runChange(stateRoot, record('r5', later, 5, null), options)?.files).toEqual([]);
  });
});
