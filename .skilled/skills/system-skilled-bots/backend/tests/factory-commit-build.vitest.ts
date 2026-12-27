// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Commit Build Tests
// ───────────────────────────────────────────────────────────────────
//
// The state of the clone and of a linked worktree against the baseline, the
// tree and commit built beside the real index, and the push of one commit id
// to a bare repository. Every folder is a temporary one.

import { spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { buildTree, checkCloneState, commitTree, gitEnv, jobRef, pushCommit, readCommit, roundRef, takeGitBaseline } from '../factory/commit-build.js';
import { checkDiff } from '../factory/diff-guard.js';
import { readRunRecord } from '../lib/run-record.js';
import { addPullRequestTree, makeFactoryWorld, placeOf, worldGit, writeFiles } from './support/factory-support.js';
import { cleanupTemp, tempDir } from './support.js';

import type { BuiltTree, WorkPlace } from '../factory/commit-build.js';
import type { FactoryWorld } from './support/factory-support.js';

afterEach(() => {
  vi.restoreAllMocks();
  cleanupTemp();
});

// ───────────────────────────────────────────────────────────────────
// 1. FIXTURES
// ───────────────────────────────────────────────────────────────────

interface Setup {
  world: FactoryWorld;
  clone: string;
  /** The folder the job works in. */
  work: string;
  place: WorkPlace;
  /** The commit the job was made for. */
  expected: string;
}

function setup(where: 'clone' | 'worktree'): Setup {
  const world = makeFactoryWorld();
  const { clone } = world.loaded.profile;
  if (where === 'clone') return { world, clone, work: clone, place: placeOf(world), expected: world.base };
  const tree = addPullRequestTree(world);
  return { world, clone, work: tree.folder, place: placeOf(world, tree.folder), expected: tree.head };
}

function built(place: WorkPlace, parent: string, ours?: Parameters<typeof buildTree>[2]): BuiltTree {
  const result = buildTree(place, parent, ours);
  if (!result.ok) throw new Error(`${result.reason} ${result.detail ?? ''}`);
  return result.value;
}

function treeFiles(world: FactoryWorld, tree: string): string[] {
  return worldGit(world, world.loaded.profile.clone, 'ls-tree', '-r', '-z', '--name-only', tree).split('\0').filter((path) => path !== '');
}

function factoryRefs(world: FactoryWorld): string {
  return worldGit(world, world.loaded.profile.clone, 'for-each-ref', 'refs/factory');
}

/** Put a hook in the clone for every event these commands could raise. Each leaves a file when it runs. */
function plantHooks(clone: string): string {
  const marks = tempDir('factory-hooks-');
  mkdirSync(join(clone, '.git', 'hooks'), { recursive: true });
  for (const name of ['pre-commit', 'post-commit', 'post-index-change', 'reference-transaction', 'pre-push']) {
    const hook = join(clone, '.git', 'hooks', name);
    writeFileSync(hook, `#!/bin/sh\ntouch '${join(marks, name)}'\n`);
    chmodSync(hook, 0o755);
  }
  return marks;
}

// ───────────────────────────────────────────────────────────────────
// 2. CLONE STATE
// ───────────────────────────────────────────────────────────────────

it('lets git speak English whatever language the person set', () => {
  const place = placeOf(makeFactoryWorld());
  expect(gitEnv({ ...place, env: { ...place.env, LANG: 'nl_NL.UTF-8', LC_ALL: 'nl_NL.UTF-8' } }).LC_ALL).toBe('C');
});

describe('clone state', () => {
  it('writes head, git folder and config digests, and no config value', () => {
    const { world, clone } = setup('clone');
    worldGit(world, clone, 'config', 'user.name', 'A Private Name');
    expect(takeGitBaseline({ loaded: world.loaded, env: world.env })).toMatchObject({ ok: true });
    const text = readFileSync(world.loaded.paths.gitBaseline, 'utf8');
    expect(JSON.parse(text)).toMatchObject({ version: 1, head: world.base, gitFolder: join(clone, '.git') });
    expect(text).not.toContain('A Private Name');
  });

  describe.each(['clone', 'worktree'] as const)('of the %s', (where) => {
    it('passes when nothing but files changed', () => {
      const { place, work, expected } = setup(where);
      writeFiles(work, { 'src/app.ts': 'changed\n', 'src/new.ts': 'new\n' });
      expect(checkCloneState(place, expected)).toEqual({ ok: true, value: null });
    });

    it('refuses a moved HEAD', () => {
      const { world, place, work, expected } = setup(where);
      worldGit(world, work, 'commit', '-q', '--allow-empty', '-m', 'feat: by the bot');
      expect(checkCloneState(place, expected)).toMatchObject({ ok: false, reason: 'git-head' });
      expect(factoryRefs(world)).toBe('');
    });

    it('refuses a .git that leads to another repository with the same commit', () => {
      const { world, clone, place, work, expected } = setup(where);
      const other = tempDir('factory-other-');
      worldGit(world, other, 'clone', '-q', '--no-hardlinks', clone, 'copy');
      worldGit(world, join(other, 'copy'), 'checkout', '-q', '--detach', expected);
      if (where === 'clone') renameSync(join(work, '.git'), join(work, '.git-before'));
      writeFileSync(join(work, '.git'), `gitdir: ${join(other, 'copy', '.git')}\n`);
      expect(checkCloneState(place, expected)).toMatchObject({ ok: false, reason: 'git-pointer' });
    });

    it.each([['core.sshCommand', 'core.sshcommand'], ['filter.x.clean', 'filter.*.clean']])('refuses a planted %s without its value', (key, shown) => {
      const { world, place, work, expected } = setup(where);
      worldGit(world, work, 'config', key, 'touch /planted');
      expect(checkCloneState(place, expected)).toEqual({ ok: false, reason: 'git-config', detail: shown });
    });

    it('refuses when no baseline was taken or it cannot be read', () => {
      const { world, place, expected } = setup(where);
      writeFileSync(world.loaded.paths.gitBaseline, '{}');
      expect(checkCloneState(place, expected)).toMatchObject({ ok: false, reason: 'baseline-missing' });
      rmSync(world.loaded.paths.gitBaseline);
      expect(checkCloneState(place, expected)).toMatchObject({ ok: false, reason: 'baseline-missing' });
    });
  });

  it('refuses a worktree whose git folder names another tree or another repository', () => {
    const { world, clone, place, expected } = setup('worktree');
    const other = addPullRequestTree(world, 'run-fix-2', 'factory/github-13-1');
    const admin = join(clone, '.git', 'worktrees', 'run-fix-1');
    const back = readFileSync(join(admin, 'gitdir'), 'utf8');
    writeFileSync(join(admin, 'gitdir'), `${join(other.folder, '.git')}\n`);
    expect(checkCloneState(place, expected)).toMatchObject({ ok: false, reason: 'git-pointer' });
    writeFileSync(join(admin, 'gitdir'), back);
    expect(checkCloneState(place, expected).ok).toBe(true);
    writeFileSync(join(admin, 'commondir'), `${tempDir('factory-other-')}\n`);
    expect(checkCloneState(place, expected)).toMatchObject({ ok: false, reason: 'git-pointer' });
  });

  it('refuses a git folder of the clone that takes its refs, objects and config from another one', () => {
    const { clone, place, expected } = setup('clone');
    const other = join(tempDir('factory-other-'), 'git');
    cpSync(join(clone, '.git'), other, { recursive: true });
    writeFileSync(join(clone, '.git', 'commondir'), `${other}\n`);
    expect(checkCloneState(place, expected)).toMatchObject({ ok: false, reason: 'git-pointer' });
  });
});

// ───────────────────────────────────────────────────────────────────
// 3. TREE AND COMMIT
// ───────────────────────────────────────────────────────────────────

describe('tree', () => {
  it('holds every change of the clone and touches no index, branch, HEAD or hook', () => {
    const { world, clone, place, expected } = setup('clone');
    // Flags of the real index that would hide these two edits from it.
    worldGit(world, clone, 'update-index', '--assume-unchanged', 'src/app.ts');
    worldGit(world, clone, 'update-index', '--skip-worktree', 'README.md');
    writeFiles(clone, { 'src/app.ts': 'hidden edit\n', 'README.md': 'second hidden edit\n', 'src/new.ts': 'new\n', 'build/out.js': 'ignored\n' });
    rmSync(join(clone, 'src', 'old.ts'));
    const marks = plantHooks(clone);
    const refs = worldGit(world, clone, 'for-each-ref');
    const index = readFileSync(join(clone, '.git', 'index'));

    const tree = built(place, expected);
    expect([...tree.changes].sort()).toEqual(['README.md', 'src/app.ts', 'src/new.ts', 'src/old.ts']);
    expect(tree.isEmpty).toBe(false);
    expect(treeFiles(world, tree.tree)).toEqual(['.gitignore', 'AGENTS.md', 'README.md', 'src/app.ts', 'src/new.ts']);
    expect(worldGit(world, clone, 'cat-file', 'blob', `${tree.tree}:src/app.ts`)).toBe('hidden edit');

    const commit = commitTree(place, { tree: tree.tree, parent: expected, message: 'chore(factory): apply x\n\nBody.\n', ref: jobRef('run-1') });
    if (!commit.ok) throw new Error(commit.reason);
    expect(readCommit(place, jobRef('run-1'))).toBe(commit.value);
    expect(worldGit(world, clone, 'show', '-s', '--format=%T|%P|%an <%ae>|%cn <%ce>|%B', commit.value)).toBe(
      `${tree.tree}|${expected}|Skilled Factory <skilled-factory@example.invalid>|Skilled Factory <skilled-factory@example.invalid>|chore(factory): apply x\n\nBody.`,
    );

    expect(readFileSync(join(clone, '.git', 'index')).equals(index)).toBe(true);
    expect(worldGit(world, clone, 'for-each-ref')).toBe(`${commit.value} commit\trefs/factory/jobs/run-1\n${refs}`);
    expect(worldGit(world, clone, 'symbolic-ref', 'HEAD')).toBe('refs/heads/main');
    expect(readdirSync(marks)).toEqual([]);
  });

  it('leaves out the links and folders the runner made in a worktree, and nothing else', () => {
    const { world, work, place, expected } = setup('worktree');
    const run = readRunRecord(world.loaded.paths.botsState, world.loaded.identity, 'run-fix-1');
    if (!run.ok || !run.value.record.evidence.worktree) throw new Error('no run record');
    const { links } = run.value.record.evidence.worktree;
    writeFiles(work, { 'src/feature.ts': 'fixed\n', 'packages/made/entry': 'by the runner\n', 'packages/made-by-bot': 'kept\n' });
    expect(built(place, expected).changes).toContain('node_modules');
    const tree = built(place, expected, { links, createdDirs: [join(work, 'packages', 'made')] });
    expect(tree.changes).toEqual(['src/feature.ts', 'packages/made-by-bot']);
    expect(treeFiles(world, tree.tree)).not.toContain('node_modules');
  });

  it('reads a file that became a folder, a folder that became a file and awkward names', () => {
    const { world, clone, place, expected } = setup('clone');
    rmSync(join(clone, 'README.md'));
    rmSync(join(clone, 'src'), { recursive: true });
    writeFiles(clone, { 'README.md/inner': 'x\n', src: 'x\n', '-n': 'x\n', 'a\nb': 'x\n', 'é 1': 'x\n' });
    expect(treeFiles(world, built(place, expected).tree).sort()).toEqual(['-n', '.gitignore', 'AGENTS.md', 'README.md/inner', 'a\nb', 'src', 'é 1'].sort());
  });

  it('reads a folder that became a link', () => {
    const { world, clone, place, expected } = setup('clone');
    renameSync(join(clone, 'src'), join(clone, 'lib'));
    symlinkSync('lib', join(clone, 'src'));
    expect(treeFiles(world, built(place, expected).tree)).toEqual(['.gitignore', 'AGENTS.md', 'README.md', 'lib/app.ts', 'lib/old.ts', 'src']);
  });

  it.each(['clone', 'worktree'] as const)('lets the guard judge exactly the paths it was built from in the %s', (where) => {
    const { work, place, expected } = setup(where);
    // The runner's own link, which another test covers.
    rmSync(join(work, 'node_modules'), { force: true });
    rmSync(join(work, 'README.md'));
    writeFiles(work, { 'src/app.ts': 'changed\n', '-n': 'x\n', 'a\nb': 'x\n', 'é "1"': 'x\n', 'README.md/inner': 'x\n', '.gitattributes': '* -diff\n' });
    chmodSync(join(work, 'AGENTS.md'), 0o755);
    rmSync(join(work, 'src', 'old.ts'));
    symlinkSync('app.ts', join(work, 'src', 'old.ts'));
    const { tree, changes } = built(place, expected);
    const guard = (allowedPaths: string[]) => checkDiff({
      repository: work, env: gitEnv(place), parent: expected, tree, packetPath: null, known: new Map(),
      approvedQuestion: '`AGENTS.md` `.gitattributes`',
      profile: { protectedPaths: [], allowedPaths, specTrack: 'specs/x', limits: { maxDiffFiles: 40, maxDiffLines: 1500 } },
    });
    expect(guard(changes)).toEqual({ ok: true, value: { fileCount: changes.length } });
    // Each path is seen by name: without its own entry it is the one that is refused.
    for (const path of changes.filter((name) => !['AGENTS.md', '.gitattributes'].includes(name))) {
      expect(guard(changes.filter((other) => other !== path))).toEqual({ ok: false, reason: 'path-not-allowed', detail: JSON.stringify(path) });
    }
  });

  it('shows the guard a submodule that moved, whatever .gitmodules says about it', () => {
    const { world, clone, place } = setup('clone');
    const nested = join(clone, 'src', 'lib');
    mkdirSync(nested);
    worldGit(world, nested, 'init', '-q');
    worldGit(world, nested, 'commit', '-q', '--allow-empty', '-m', 'one');
    writeFiles(clone, { '.gitmodules': '[submodule "lib"]\n\tpath = src/lib\n\turl = https://example.invalid/lib\n\tignore = all\n' });
    worldGit(world, clone, 'add', '-A');
    worldGit(world, clone, 'commit', '-q', '-m', 'chore: add lib');
    const parent = worldGit(world, clone, 'rev-parse', 'HEAD');
    worldGit(world, nested, 'commit', '-q', '--allow-empty', '-m', 'two');
    const { tree, changes } = built(place, parent);
    expect(changes).toEqual(['src/lib']);
    expect(checkDiff({
      repository: clone, env: gitEnv(place), parent, tree, packetPath: null, approvedQuestion: null, known: new Map(),
      profile: { protectedPaths: [], allowedPaths: ['src/'], specTrack: 'specs/x', limits: { maxDiffFiles: 40, maxDiffLines: 1500 } },
    })).toEqual({ ok: false, reason: 'submodule', detail: '"src/lib"' });
  });

  it('shows the guard a commit with another one between it and its parent', () => {
    const { world, clone, place, expected } = setup('clone');
    writeFiles(clone, { 'src/app.ts': 'changed\n' });
    const { tree } = built(place, expected);
    const verdict = (commit: string) => checkDiff({
      repository: clone, env: gitEnv(place), parent: expected, tree: commit, packetPath: null, approvedQuestion: null, known: new Map(),
      profile: { protectedPaths: [], allowedPaths: ['src/'], specTrack: 'specs/x', limits: { maxDiffFiles: 40, maxDiffLines: 1500 } },
    });
    const commitOn = (parent: string): string => worldGit(world, clone, 'commit-tree', tree, '-p', parent, '-m', 'x');
    expect(verdict(commitOn(expected))).toEqual({ ok: true, value: { fileCount: 1 } });
    // The push would send the first commit too, which the trees at the two ends do not show.
    expect(verdict(commitOn(commitOn(expected)))).toMatchObject({ ok: false, reason: 'tree-build-failed' });
  });

  it('left-out: a lean worktree with nothing changed builds its parent tree whole', () => {
    const { world, work, place, expected } = setup('worktree');
    const run = readRunRecord(world.loaded.paths.botsState, world.loaded.identity, 'run-fix-1');
    if (!run.ok || !run.value.record.evidence.worktree) throw new Error('no run record');
    const { links, createdDirs } = run.value.record.evidence.worktree;
    // A lean copy marks the files it left out and holds none of them on disk.
    worldGit(world, work, 'update-index', '--skip-worktree', 'src/old.ts', 'README.md');
    rmSync(join(work, 'src', 'old.ts'));
    rmSync(join(work, 'README.md'));
    const tree = built(place, expected, { links, createdDirs });
    expect(tree.changes).toEqual([]);
    expect(tree.isEmpty).toBe(true);
    expect(tree.tree).toBe(worldGit(world, world.loaded.profile.clone, 'rev-parse', `${expected}^{tree}`));
    expect(treeFiles(world, tree.tree)).toContain('src/old.ts');
    expect(treeFiles(world, tree.tree)).toContain('README.md');
  });

  it('left-out: a changed left-out file is committed as it stands and an absent one is not deleted', () => {
    const { world, work, place, expected } = setup('worktree');
    const run = readRunRecord(world.loaded.paths.botsState, world.loaded.identity, 'run-fix-1');
    if (!run.ok || !run.value.record.evidence.worktree) throw new Error('no run record');
    const { links, createdDirs } = run.value.record.evidence.worktree;
    worldGit(world, work, 'update-index', '--skip-worktree', 'src/old.ts', 'README.md');
    rmSync(join(work, 'README.md'));
    writeFiles(work, { 'src/old.ts': 'changed on disk\n' });
    const tree = built(place, expected, { links, createdDirs });
    expect(tree.changes).toEqual(['src/old.ts']);
    expect(tree.isEmpty).toBe(false);
    expect(worldGit(world, world.loaded.profile.clone, 'cat-file', 'blob', `${tree.tree}:src/old.ts`)).toBe('changed on disk');
    expect(treeFiles(world, tree.tree)).toContain('README.md');
  });

  it('left-out: a non-UTF8 left-out name absent on disk does not refuse the build and stays in the tree', () => {
    const { world, clone, work, place, expected } = setup('worktree');
    const run = readRunRecord(world.loaded.paths.botsState, world.loaded.identity, 'run-fix-1');
    if (!run.ok || !run.value.record.evidence.worktree) throw new Error('no run record');
    const { links, createdDirs } = run.value.record.evidence.worktree;
    // The name lives only in a tree and an index, never on a disk: several disks refuse such a
    // name outright, and no argument can carry its bytes, so stdin carries them instead.
    const rawName = Buffer.concat([Buffer.from('left/a'), Buffer.from([0xff]), Buffer.from('.txt')]);
    const gitBytes = (cwd: string, args: string[], input?: Buffer, env: NodeJS.ProcessEnv = world.env): Buffer => {
      const run = spawnSync('git', ['-C', cwd, ...args], { env, input, encoding: null });
      if (run.status !== 0) throw new Error(`git ${args.join(' ')}: ${run.stderr.toString()}`);
      return run.stdout;
    };
    const blob = gitBytes(clone, ['hash-object', '-w', '--stdin'], Buffer.from('A\n')).toString().trim();
    const indexEnv = { ...world.env, GIT_INDEX_FILE: join(tempDir('factory-raw-index-'), 'index') };
    gitBytes(clone, ['read-tree', expected], undefined, indexEnv);
    gitBytes(clone, ['update-index', '-z', '--index-info'], Buffer.concat([Buffer.from(`100644 blob ${blob}\t`), rawName, Buffer.from('\0')]), indexEnv);
    const treeOfParent = gitBytes(clone, ['write-tree'], undefined, indexEnv).toString().trim();
    const parent = gitBytes(clone, ['commit-tree', treeOfParent, '-p', expected, '-m', 'raw name']).toString().trim();
    // The worktree index holds the raw entry marked skip-worktree, and no such file stands on disk.
    gitBytes(work, ['update-index', '-z', '--index-info'], Buffer.concat([Buffer.from(`100644 blob ${blob}\t`), rawName, Buffer.from('\0')]));
    gitBytes(work, ['update-index', '-z', '--skip-worktree', '--stdin'], Buffer.concat([rawName, Buffer.from('\0')]));
    const tree = built(place, parent, { links, createdDirs });
    expect(tree.changes).toEqual([]);
    expect(tree.isEmpty).toBe(true);
    expect(tree.tree).toBe(treeOfParent);
    expect(treeFiles(world, tree.tree).some((path) => path.startsWith('left/a'))).toBe(true);
  });

  it('is empty when nothing changed, also after a kill left a locked index behind', () => {
    const { place, expected, world } = setup('clone');
    const first = built(place, expected);
    expect(first).toMatchObject({ changes: [], isEmpty: true });
    const leftover = join(world.loaded.paths.root, 'commit-index');
    expect(existsSync(leftover)).toBe(false);
    writeFiles(leftover, { index: 'damaged', 'index.lock': '' });
    expect(built(place, expected)).toEqual(first);
  });

  it.each([
    ['git-filter', 'src/app.ts', (clone: string) => writeFiles(clone, { '.gitattributes': '*.ts filter=x\n', 'src/app.ts': 'changed\n' })],
    ['git-filter', 'src/app.ts', (clone: string) => writeFiles(clone, { 'src/.gitattributes': 'app.ts filter\n', 'src/app.ts': 'changed\n' })],
    ['submodule', 'nested/', (clone: string, world: FactoryWorld) => {
      writeFiles(clone, { 'nested/a': 'x\n' });
      worldGit(world, join(clone, 'nested'), 'init', '-q');
    }],
    // Git would take the file out of the tree and leave the repository in its place unsaid.
    ['submodule', 'README.md', (clone: string, world: FactoryWorld) => {
      rmSync(join(clone, 'README.md'));
      mkdirSync(join(clone, 'README.md'));
      worldGit(world, join(clone, 'README.md'), 'init', '-q');
      worldGit(world, join(clone, 'README.md'), 'commit', '-q', '--allow-empty', '-m', 'x');
    }],
  ])('refuses as %s for %s and references no commit', (reason, detail, plant) => {
    const { world, clone, place, expected } = setup('clone');
    plant(clone, world);
    expect(buildTree(place, expected)).toEqual({ ok: false, reason, detail });
    expect(factoryRefs(world)).toBe('');
  });

  it('names a tree or commit that cannot be built, and never moves a ref that exists', () => {
    const { world, place, expected } = setup('clone');
    expect(buildTree(place, 'f'.repeat(40))).toMatchObject({ ok: false, reason: 'tree-build-failed' });
    expect(readCommit(place, jobRef('run-1'))).toBeNull();
    const { tree } = built(place, expected);
    const first = commitTree(place, { tree, parent: expected, message: 'one\n', ref: jobRef('run-1') });
    expect(commitTree(place, { tree, parent: expected, message: 'two\n', ref: jobRef('run-1') })).toMatchObject({ ok: false, reason: 'tree-build-failed' });
    expect(first).toEqual({ ok: true, value: readCommit(place, jobRef('run-1')) });
    expect(factoryRefs(world).split('\n')).toHaveLength(1);
  });

  it('puts a second round on the start commit, though its tree stands at the first round', () => {
    const { world, clone, place, expected: start } = setup('clone');
    writeFiles(clone, { 'src/app.ts': 'round one\n', 'src/dropped.ts': 'round one\n' });
    const ref = roundRef('clickup-abc', 'check-1', 1);
    expect(ref).toBe('refs/factory/parity/clickup-abc/check-1/1');
    const first = commitTree(place, { tree: built(place, start).tree, parent: start, message: 'one\n', ref });
    if (!first.ok) throw new Error(first.reason);

    const folder = join(tempDir('factory-round-'), 'tree');
    worldGit(world, clone, 'worktree', 'add', '-q', '--detach', folder, first.value);
    writeFiles(folder, { 'src/second.ts': 'round two\n' });
    rmSync(join(folder, 'src', 'dropped.ts'));
    const round = placeOf(world, folder);
    expect(checkCloneState(round, first.value)).toEqual({ ok: true, value: null });
    expect(checkCloneState(round, start)).toMatchObject({ ok: false, reason: 'git-head' });

    // The whole fix so far, and nothing of a file that the second round took back.
    const { tree, changes } = built(round, start);
    expect([...changes].sort()).toEqual(['src/app.ts', 'src/second.ts']);
    const second = commitTree(round, { tree, parent: start, message: 'two\n', ref: roundRef('clickup-abc', 'check-1', 2) });
    if (!second.ok) throw new Error(second.reason);
    expect(worldGit(world, clone, 'show', '-s', '--format=%P', second.value)).toBe(start);
    expect(readCommit(place, roundRef('clickup-abc', 'check-1', 2))).toBe(second.value);
    expect(readCommit(place, ref)).toBe(first.value);
  });

  it('names a build that ran out of time apart from one that failed, and leaves no index behind', () => {
    const { world, clone, place, expected } = setup('clone');
    writeFiles(clone, { 'src/app.ts': 'changed\n' });
    expect(buildTree({ ...place, treeTimeoutMs: 1 }, expected)).toEqual({ ok: false, reason: 'tree-build-timeout', detail: 'git read-tree did not end in time' });
    expect(existsSync(join(world.loaded.paths.root, 'commit-index'))).toBe(false);
    expect(built(place, expected).changes).toEqual(['src/app.ts']);
  });

  it('gives all commands of one build ten minutes together', () => {
    const { place, expected } = setup('clone');
    const buildAfter = (elapsedMs: number) => {
      vi.spyOn(Date, 'now').mockReturnValueOnce(0).mockReturnValue(elapsedMs);
      return buildTree(place, expected);
    };
    expect(buildAfter(570_000)).toMatchObject({ ok: true });
    expect(buildAfter(600_000)).toMatchObject({ ok: false, reason: 'tree-build-timeout' });
  });

  it('counts the filter check in the same ten minutes', () => {
    const { clone, place, expected } = setup('clone');
    writeFiles(clone, { 'src/app.ts': 'changed\n' });
    // The start and the five commands before the check take no time here.
    const now = vi.spyOn(Date, 'now').mockReturnValue(600_000);
    for (let call = 0; call < 6; call += 1) now.mockReturnValueOnce(0);
    expect(buildTree(place, expected)).toEqual({ ok: false, reason: 'tree-build-timeout', detail: 'git check-attr did not end in time' });
  });
});

// ───────────────────────────────────────────────────────────────────
// 4. PUSH
// ───────────────────────────────────────────────────────────────────

describe('push', () => {
  interface Pushing extends Setup {
    commit: string;
    /** The arguments and the cache variable of every git call so far. */
    calls: () => string[];
    /** A shell line the next `git push` runs before the real one. */
    beforePush: (line: string) => void;
  }

  /** A commit ready to push, and a `git` first in PATH that writes down each call and then runs the real one. */
  function pushing(where: 'clone' | 'worktree'): Pushing {
    const at = setup(where);
    writeFiles(at.work, { 'src/app.ts': 'changed\n' });
    const { tree } = built(at.place, at.expected);
    const commit = commitTree(at.place, { tree, parent: at.expected, message: 'chore: x\n', ref: jobRef('run-1') });
    if (!commit.ok) throw new Error(commit.reason);
    const bin = tempDir('factory-bin-');
    const log = join(bin, 'log');
    const before = join(bin, 'before');
    writeFileSync(log, '');
    writeFileSync(join(bin, 'git'), [
      '#!/bin/sh',
      `printf '%s ' "cache=$TSX_DISABLE_CACHE" "$@" >> '${log}'`,
      `echo >> '${log}'`,
      'PATH=${PATH#*:}',
      `case " $* " in *" push "*) if [ -f '${before}' ]; then . '${before}'; rm '${before}'; fi ;; esac`,
      'exec git "$@"',
      '',
    ].join('\n'));
    chmodSync(join(bin, 'git'), 0o755);
    return {
      ...at,
      commit: commit.value,
      place: { ...at.place, env: { ...at.world.env, PATH: `${bin}:${at.world.env.PATH}` } },
      calls: () => readFileSync(log, 'utf8').split('\n').filter((line) => line !== ''),
      beforePush: (line) => writeFileSync(before, `${line}\n`),
    };
  }

  const BRANCH = 'factory/github-12-1';

  function remoteTip(world: FactoryWorld): string {
    return worldGit(world, world.remote, 'for-each-ref', '--format=%(objectname)', `refs/heads/${BRANCH}`);
  }

  /** Move the remote branch as another person would. */
  function personCommit(at: Setup): string {
    return worldGit(at.world, at.clone, 'commit-tree', `${at.expected}^{tree}`, '-p', at.expected, '-m', 'fix: by a person');
  }

  it.each(['clone', 'worktree'] as const)('sends one commit id from the %s without force, with no compiled code from the temp folder', (where) => {
    const at = pushing(where);
    const marks = plantHooks(at.clone);
    const push = { jobId: 'run-1', branch: BRANCH, commit: at.commit, expectedHead: where === 'clone' ? null : at.expected, pushUrl: at.world.remote };
    expect(pushCommit(at.place, push)).toEqual({ ok: true, value: null });
    expect(remoteTip(at.world)).toBe(at.commit);
    expect(existsSync(join(marks, 'pre-push'))).toBe(false);

    const sent = at.calls().filter((line) => line.includes(' push '));
    expect(sent).toHaveLength(1);
    expect(sent[0]).toContain(` ${at.commit}:refs/heads/${BRANCH} `);
    expect(sent[0]).toContain('git-credential --run-id run-1');
    expect(sent[0]).not.toMatch(/\+|--force|--mirror| -f /);
    expect(at.calls().every((line) => line.startsWith('cache=1 '))).toBe(true);

    // A restart finds the commit there and sends nothing.
    expect(pushCommit(at.place, push).ok).toBe(true);
    expect(at.calls().filter((line) => line.includes(' push '))).toHaveLength(1);
  });

  it('leaves a branch that moved before the push as it is', () => {
    const at = pushing('worktree');
    const other = personCommit(at);
    worldGit(at.world, at.clone, 'push', '-q', at.world.remote, `${other}:refs/heads/${BRANCH}`);
    const push = { jobId: 'run-1', branch: BRANCH, commit: at.commit, expectedHead: at.expected, pushUrl: at.world.remote };
    expect(pushCommit(at.place, push)).toMatchObject({ ok: false, reason: 'head-moved' });
    expect(remoteTip(at.world)).toBe(other);
    expect(at.calls().some((line) => line.includes(' push '))).toBe(false);
  });

  it('refuses a branch that exists for a new pull request, and one that is gone for an old one', () => {
    const open = pushing('worktree');
    expect(pushCommit(open.place, { jobId: 'run-1', branch: BRANCH, commit: open.commit, expectedHead: null, pushUrl: open.world.remote }))
      .toMatchObject({ ok: false, reason: 'head-moved' });
    const gone = pushing('clone');
    expect(pushCommit(gone.place, { jobId: 'run-1', branch: BRANCH, commit: gone.commit, expectedHead: gone.expected, pushUrl: gone.world.remote }))
      .toMatchObject({ ok: false, reason: 'head-moved' });
    expect(remoteTip(gone.world)).toBe('');
  });

  it('reads the head once more after a refused push', () => {
    const at = pushing('worktree');
    const push = { jobId: 'run-1', branch: BRANCH, commit: at.commit, expectedHead: at.expected, pushUrl: at.world.remote };
    const other = personCommit(at);
    at.beforePush(`git -C '${at.clone}' push -q '${at.world.remote}' ${other}:refs/heads/${BRANCH}`);
    expect(pushCommit(at.place, push)).toMatchObject({ ok: false, reason: 'head-moved' });
    expect(remoteTip(at.world)).toBe(other);

    // The answer of a push that went through got lost.
    worldGit(at.world, at.world.remote, 'update-ref', `refs/heads/${BRANCH}`, at.expected);
    at.beforePush(`git -C '${at.clone}' push -q '${at.world.remote}' ${at.commit}:refs/heads/${BRANCH}; exit 1`);
    expect(pushCommit(at.place, push).ok).toBe(true);

    worldGit(at.world, at.world.remote, 'update-ref', `refs/heads/${BRANCH}`, at.expected);
    at.beforePush('echo "fatal: no route" >&2; exit 1');
    expect(pushCommit(at.place, push)).toEqual({ ok: false, reason: 'push-failed', detail: 'fatal: no route' });
  });

  it('names a remote that cannot be read', () => {
    const at = pushing('clone');
    expect(pushCommit(at.place, { jobId: 'run-1', branch: BRANCH, commit: at.commit, expectedHead: null, pushUrl: join(at.world.remote, 'absent') }))
      .toMatchObject({ ok: false, reason: 'push-failed' });
  });
});
