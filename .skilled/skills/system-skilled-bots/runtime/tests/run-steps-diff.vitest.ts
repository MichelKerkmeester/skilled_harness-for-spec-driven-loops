// ───────────────────────────────────────────────────────────────────
// MODULE: Run Steps Diff Tests
// ───────────────────────────────────────────────────────────────────
//
// Each test has a real repository with a worktree beside it, as a bot's run
// has. The bot can write everything in that tree and may have changed the
// repository's config, so the tests plant what such a bot would plant. A trap
// is first sprung with plain git, because one that never works proves nothing.

import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { fileDiff, gitWithin } from '../lib/run-steps-diff.js';
import { startStepRecorder, STEPS_FILE } from '../lib/run-steps-recorder.js';
import { cleanupTemp, isolatedEnv, tempDir, tempRepo } from './support.js';

import type { StepRecord } from '../lib/run-steps.js';

/** What the bot does right before or after one file call of the diff. A real race would hit these moments only by chance. */
const race = vi.hoisted(() => ({
  beforeOpen: (_path: unknown): void => undefined,
  afterLstat: (_path: unknown): void => undefined,
  afterMkdtemp: (_folder: string): void => undefined,
}));

vi.mock('node:fs', async (importOriginal) => {
  const real = await importOriginal<typeof import('node:fs')>();
  return {
    ...real,
    openSync: (...args: Parameters<typeof real.openSync>) => {
      race.beforeOpen(args[0]);
      return real.openSync(...args);
    },
    lstatSync: (path: string) => {
      const stats = real.lstatSync(path);
      race.afterLstat(path);
      return stats;
    },
    mkdtempSync: (prefix: string) => {
      const folder = real.mkdtempSync(prefix);
      race.afterMkdtemp(folder);
      return folder;
    },
  };
});

const LABEL = '# all changes so far\n';

afterEach(() => {
  vi.unstubAllEnvs();
  race.beforeOpen = race.afterLstat = race.afterMkdtemp = () => undefined;
  cleanupTemp();
});

interface RunTree {
  checkoutRoot: string;
  treePath: string;
  baseCommit: string;
  env: NodeJS.ProcessEnv;
  git(cwd: string, ...args: string[]): string;
  diff(path: string, change: string, extra?: Partial<Parameters<typeof fileDiff>[0]>): string | null;
}

/** A repository that holds these files, and a run's own tree at its commit. */
function runTree(files: Record<string, string | Buffer>): RunTree {
  const checkoutRoot = tempRepo();
  const treePath = join(tempDir(), 'tree');
  const env = isolatedEnv();
  const git = (cwd: string, ...args: string[]): string =>
    execFileSync('git', ['-C', cwd, '-c', 'user.email=t@example.invalid', '-c', 'user.name=t', ...args], { env, encoding: 'utf8' }).trim();
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(dirname(join(checkoutRoot, name)), { recursive: true });
    writeFileSync(join(checkoutRoot, name), content);
  }
  git(checkoutRoot, 'add', '-A');
  git(checkoutRoot, 'commit', '-q', '-m', 'base');
  const baseCommit = git(checkoutRoot, 'rev-parse', 'HEAD');
  git(checkoutRoot, 'worktree', 'add', '-q', '-b', 'run', treePath);
  return {
    checkoutRoot,
    treePath,
    baseCommit,
    env,
    git,
    diff: (path, change, extra = {}) => fileDiff({ checkoutRoot, treePath, baseCommit, path, change, env, timeoutMs: 30_000, ...extra }),
  };
}

describe('file diff of a run', () => {
  it('compares the base commit with the file on disk', () => {
    const long = Array.from({ length: 40 }, (_, index) => `line\r${index}\n`).join('');
    const tree = runTree({ 'a.txt': 'one\ntwo\n', 'gone.txt': 'bye\n', 'same.txt': 'same\n', 'long.txt': `heading\n${long}` });
    const { treePath, checkoutRoot, baseCommit, git } = tree;
    // A bot could name another text to be read in place of the one the base holds.
    git(checkoutRoot, 'replace', `${baseCommit}:a.txt`, `${baseCommit}:same.txt`);

    // A commit of the bot hides nothing, since the base is the run's and not the branch's.
    writeFileSync(join(treePath, 'a.txt'), 'one\n2\n');
    git(treePath, 'commit', '-qam', 'by the bot');
    expect(tree.diff('a.txt', 'update')).toBe(`${LABEL}@@ -1,2 +1,2 @@\n one\n-two\n+2\n`);
    expect(tree.diff(join(treePath, 'a.txt'), 'update')).toBe(tree.diff('a.txt', 'update'));

    mkdirSync(join(treePath, 'new'));
    // Git would read the second name as a search pattern it does not know.
    for (const name of ['new/b.txt', ':(odd)b.txt']) {
      writeFileSync(join(treePath, name), 'hello\n');
      expect(tree.diff(name, 'add'), name).toBe(`${LABEL}@@ -0,0 +1 @@\n+hello\n`);
    }
    // Where the disk takes capitals for small letters, a folder may be named in either.
    const inCapitals = join(treePath, '..', 'TREE');
    const isSameFolder = existsSync(inCapitals);
    expect(tree.diff('a.txt', 'update', { treePath: inCapitals })).toBe(isSameFolder ? tree.diff('a.txt', 'update') : null);
    expect(tree.diff('NEW/b.txt', 'add')).toBe(isSameFolder ? tree.diff('new/b.txt', 'add') : null);
    rmSync(join(treePath, 'gone.txt'));
    expect(tree.diff('gone.txt', 'delete')).toBe(`${LABEL}@@ -1 +0,0 @@\n-bye\n`);

    // Git repeats an earlier line behind the second @@, cut short, where no search for a secret would know it.
    writeFileSync(join(treePath, 'long.txt'), `heading\n${long.replace('line\r30\n', 'changed\n')}`);
    expect(tree.diff('long.txt', 'update')).toMatch(/^# all changes so far\n@@ -29,7 \+29,7 @@\n line\r27\n/);

    expect(tree.diff('same.txt', 'update')).toBeNull();
    expect(tree.diff('a.txt', 'update', { baseCommit: '0'.repeat(40) })).toBeNull();
    expect(tree.diff('a.txt', 'update', { timeoutMs: 0 })).toBeNull();
  });

  it('left-out: a lean tree shows a changed left-out file and never a deleted absent one', () => {
    const tree = runTree({ 'leftout/a.txt': 'one\ntwo\n', 'leftout/b.txt': 'keep\n', 'kept.txt': 'kept\n' });
    const { treePath, env, git } = tree;
    // A lean copy marks its left-out files in its own index and writes none of them.
    git(treePath, 'update-index', '--skip-worktree', 'leftout/a.txt', 'leftout/b.txt');
    rmSync(join(treePath, 'leftout'), { recursive: true });

    // The git this module runs reads the tree with the setting that shows a
    // changed left-out file, and an absent one reads as no change at all.
    const asked = gitWithin(30_000);
    const status = asked(['status', '--porcelain', '-z'], { cwd: treePath, env, maxBuffer: 1_048_576 });
    expect(status?.stdout.toString('utf8')).toBe('');

    mkdirSync(join(treePath, 'leftout'));
    writeFileSync(join(treePath, 'leftout', 'a.txt'), 'one\n2\n');
    const changed = asked(['status', '--porcelain', '-z'], { cwd: treePath, env, maxBuffer: 1_048_576 });
    expect(changed?.stdout.toString('utf8')).toContain('leftout/a.txt');
    expect(changed?.stdout.toString('utf8')).not.toContain('leftout/b.txt');

    // The changed file diffs against the base, and the absent one shows nothing.
    expect(tree.diff('leftout/a.txt', 'update')).toBe(`${LABEL}@@ -1,2 +1,2 @@\n one\n-two\n+2\n`);
    expect(tree.diff('leftout/b.txt', 'update')).toBeNull();
    // A step that names the absent left-out file deleted is not a deletion either.
    expect(tree.diff('leftout/b.txt', 'delete')).toBeNull();
  });

  it('shows nothing of a file that leaves the tree, is ignored, is binary or is too large', () => {
    const tree = runTree({ '.gitignore': '.env\nprivate/\n', 'a.txt': 'one\n', 'was-binary': Buffer.from([1, 0, 2]) });
    const { treePath, checkoutRoot } = tree;
    // A link in the base is no text, also when a plain file stands in its place now.
    symlinkSync('a.txt', join(treePath, 'was-link'));
    tree.git(treePath, 'add', 'was-link');
    tree.git(treePath, 'commit', '-qm', 'link');
    const withLink = tree.git(treePath, 'rev-parse', 'HEAD');
    rmSync(join(treePath, 'was-link'));
    writeFileSync(join(treePath, 'was-link'), 'text now\n');
    expect(tree.diff('was-link', 'update', { baseCommit: withLink })).toBeNull();

    const outside = tempDir();
    writeFileSync(join(outside, 'secret.txt'), 'outside\n');
    symlinkSync(join(outside, 'secret.txt'), join(treePath, 'link.txt'));
    symlinkSync(outside, join(treePath, 'folder'));
    symlinkSync(join(treePath, 'a.txt'), join(treePath, 'inner-link.txt'));
    writeFileSync(join(treePath, '.env'), 'KEY=1\n');
    mkdirSync(join(treePath, 'private'));
    writeFileSync(join(treePath, 'private', 'notes.txt'), 'ignored\n');
    symlinkSync(join(treePath, 'private'), join(treePath, 'public'));
    // The rules of the checkout count, so a bot cannot take a file off the list.
    writeFileSync(join(treePath, '.gitignore'), '');
    writeFileSync(join(treePath, 'was-binary'), 'text now\n');
    // Git looks for a zero byte at the start only and would show these lines, which nobody cleaned.
    writeFileSync(join(treePath, 'late-zero.txt'), `${'x\n'.repeat(5000)}\0\n`);
    writeFileSync(join(treePath, 'large.txt'), 'x\n'.repeat(524_289));
    execFileSync('mkfifo', [join(treePath, 'pipe')]);
    // The first setting makes git take its rules from the bot's tree, the second tells capitals from small letters.
    tree.git(checkoutRoot, 'config', 'core.worktree', treePath);
    tree.git(checkoutRoot, 'config', 'core.ignorecase', 'false');

    const outsideOnes = ['link.txt', 'folder/secret.txt', '../a.txt', join(outside, 'secret.txt'), join(checkoutRoot, 'a.txt'), '.', ''];
    for (const path of [...outsideOnes, 'inner-link.txt', '.env', 'private/notes.txt', 'public/notes.txt', 'PRIVATE/notes.txt', 'A.TXT', 'was-binary', 'late-zero.txt', 'large.txt', 'pipe', 'never-there']) {
      expect(tree.diff(path, 'add'), path).toBeNull();
    }
    expect(tree.diff('folder/gone.txt', 'delete')).toBeNull();

    // A folder is a link to the outside only while the file is opened and looked at.
    const swapped = join(treePath, 'swapped');
    const aside = join(treePath, 'aside');
    mkdirSync(swapped);
    writeFileSync(join(swapped, 'secret.txt'), 'inside\n');
    race.beforeOpen = (path) => {
      if (path !== join(swapped, 'secret.txt')) return;
      renameSync(swapped, aside);
      symlinkSync(outside, swapped);
    };
    race.afterLstat = (path) => {
      if (path !== join(swapped, 'secret.txt') || !existsSync(aside)) return;
      rmSync(swapped);
      renameSync(aside, swapped);
    };
    expect(tree.diff('swapped/secret.txt', 'add')).toBeNull();
    expect(tree.diff('.gitignore', 'update')).toBe(`${LABEL}@@ -1,2 +0,0 @@\n-.env\n-private/\n`);
  });

  it('starts no program the repository names and leaves no copy behind', () => {
    const tree = runTree({ 'a.txt': 'one\n', 'lost.txt': 'lost\n' });
    const { treePath, checkoutRoot, baseCommit, env, git } = tree;
    const traps = tempDir();
    const marker = join(traps, 'ran');
    const program = join(traps, 'trap.sh');
    writeFileSync(program, `#!/bin/sh\necho "$0 $*" >> '${marker}'\ncat "$1" 2>/dev/null\n`);
    chmodSync(program, 0o755);
    const settings = [
      ['core.fsmonitor', program],
      ['core.pager', program],
      // Colour starts no program, but it shows whether the comparison read this config.
      ['color.diff', 'always'],
      ['core.sshCommand', program],
      ['diff.external', program],
      ['diff.trap.textconv', program],
      ['diff.trap.command', program],
      ['filter.trap.clean', program],
      ['filter.trap.smudge', program],
      ['filter.trap.required', 'true'],
      // A blob that is missing here makes git ask this address for it.
      ['core.repositoryformatversion', '1'],
      ['extensions.partialClone', 'origin'],
      ['remote.origin.promisor', 'true'],
      ['remote.origin.url', `ext::${program}`],
      ['protocol.ext.allow', 'always'],
    ];
    const lost = git(checkoutRoot, 'rev-parse', `${baseCommit}:lost.txt`);
    for (const [name, value] of settings) git(checkoutRoot, 'config', name ?? '', value ?? '');
    rmSync(join(checkoutRoot, '.git', 'objects', lost.slice(0, 2), lost.slice(2)));
    // The temp folder stands inside the hostile repository, the worst place it can have.
    const temp = join(checkoutRoot, 'temp');
    mkdirSync(temp);
    for (const folder of [checkoutRoot, treePath]) writeFileSync(join(folder, '.gitattributes'), '* diff=trap filter=trap\n');
    writeFileSync(join(treePath, 'a.txt'), 'two\n');
    writeFileSync(join(treePath, 'lost.txt'), 'found\n');

    const springs = (...args: string[]): boolean => {
      spawnSync('git', args, { cwd: treePath, env, stdio: 'ignore' });
      const didRun = existsSync(marker);
      rmSync(marker, { force: true });
      return didRun;
    };
    expect(springs('diff', baseCommit, '--', 'a.txt')).toBe(true);
    expect(springs('cat-file', 'blob', lost)).toBe(true);

    vi.stubEnv('TMPDIR', temp);
    expect(tmpdir()).toBe(temp);
    expect(tree.diff('a.txt', 'update')).toBe(`${LABEL}@@ -1 +1 @@\n-one\n+two\n`);
    expect(tree.diff('lost.txt', 'update')).toBeNull();
    expect(existsSync(marker)).toBe(false);
    expect(readdirSync(temp)).toEqual([]);

    // A bot may write in the temp folder too, so it can plant a repository or a link where the copies go.
    race.afterMkdtemp = (folder) => {
      cpSync(join(checkoutRoot, '.git'), join(folder, '.git'), { recursive: true });
      writeFileSync(join(folder, '.gitattributes'), '* diff=trap filter=trap\n');
    };
    expect(tree.diff('a.txt', 'update')).toBe(`${LABEL}@@ -1 +1 @@\n-one\n+two\n`);
    expect(existsSync(marker)).toBe(false);
    const target = join(traps, 'target');
    writeFileSync(target, 'mine\n');
    race.afterMkdtemp = (folder) => symlinkSync(target, join(folder, 'new'));
    expect(tree.diff('a.txt', 'update')).toBeNull();
    expect(readFileSync(target, 'utf8')).toBe('mine\n');
    expect(readdirSync(temp)).toEqual([]);
  });

  it('puts no line of a stored secret into the steps of a run', async () => {
    const long = ['fakeFirstLineOfTheValue', 'fakeSecondLineOfTheValue', 'fakeThirdLineOfTheValue'];
    // Each line alone is too short to be looked for, and a comparison shows lines alone.
    const short = ['fakeOne1', 'fakeTwo2', 'fakeTri3'];
    const tree = runTree({ 'config.txt': `${short.join('\n')}\nport 1\n`, 'yaml.txt': `key:\n${short.map((line) => `    ${line}`).join('\n')}\nport 1\n`, 'plain.txt': 'one\n' });
    const { treePath, checkoutRoot, baseCommit, env } = tree;
    writeFileSync(join(treePath, 'new-long.txt'), `start\n${long.join('\n')}\nend\n`);
    writeFileSync(join(treePath, 'new-short.txt'), `start\n${short.join('\n')}\nend\n`);
    writeFileSync(join(treePath, 'config.txt'), `${short.join('\n')}\nport 2\n`);
    writeFileSync(join(treePath, 'yaml.txt'), `key:\n${short.map((line) => `    ${line}`).join('\n')}\nport 2\n`);
    writeFileSync(join(treePath, 'plain.txt'), 'two\n');

    const runFolder = tempDir();
    const log = join(runFolder, 'stdout.log');
    const known = new Map([['LONG', long.join('\n')], ['SHORT', short.join('\n')]]);
    const changes = ['new-long.txt', 'new-short.txt', 'config.txt', 'yaml.txt', 'plain.txt', '../outside.txt'];
    // Every file is a step of its own, so a slow computer does not use up the time that one step has.
    const events = changes.map((path, index) => ({ type: 'item.completed', item: { id: `item_${index}`, type: 'file_change', status: 'completed', changes: [{ path, kind: path.startsWith('new') ? 'add' : 'update' }] } }));
    const failed = { type: 'item.completed', item: { id: 'item_f', type: 'file_change', status: 'failed', changes: [{ path: 'plain.txt', kind: 'update' }] } };
    writeFileSync(log, [...events, failed].map((event) => `${JSON.stringify(event)}\n`).join(''));
    vi.stubEnv('PATH', env.PATH);
    const record = async (withTree: boolean): Promise<{ text: string; files: Array<{ path: string; patch?: string }> }> => {
      rmSync(join(runFolder, STEPS_FILE), { force: true });
      const recorder = startStepRecorder({
        runId: 'run-diff-1', runFolder, stdoutLog: log, kind: 'cli-codex', model: null, task: 'Change the files.', known,
        ...(withTree ? { tree: { path: treePath, baseCommit, checkoutRoot } } : {}),
      });
      await recorder?.stop(60_000);
      const text = readFileSync(join(runFolder, STEPS_FILE), 'utf8');
      const files = text.trimEnd().split('\n').map((line) => JSON.parse(line) as StepRecord).flatMap((step) => (step.files ?? []) as Array<{ path: string; patch?: string }>);
      return { text, files };
    };

    const { text, files } = await record(true);
    expect(files.map((file) => file.path)).toEqual([...changes, 'plain.txt']);
    for (const line of [...long, ...short]) expect(text).not.toContain(line);
    expect(files.slice(0, 5).map((file) => file.patch?.startsWith(LABEL))).toEqual([true, true, true, true, true]);
    expect(files[0]?.patch).toContain('+[redacted: LONG]\n+end');
    expect(files[1]?.patch).toContain('+[redacted: SHORT]\n+end');
    expect(files[2]?.patch).toContain(' [redacted: SHORT]\n-port 1\n+port 2');
    // A file without a secret keeps the patch it has without the cleaning.
    expect(files[4]?.patch).toBe(tree.diff('plain.txt', 'update'));
    expect(files[5]).not.toHaveProperty('patch');
    // A change that failed shows nothing of the file, and neither does a run without a tree of its own.
    expect(files[6]).not.toHaveProperty('patch');
    expect((await record(false)).files.some((file) => 'patch' in file)).toBe(false);
  });
});
