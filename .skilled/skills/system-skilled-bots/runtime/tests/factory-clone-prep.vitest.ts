// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Clone Preparation Tests
// ───────────────────────────────────────────────────────────────────
//
// The refusals that leave the clone alone, the work kept before a reset, what
// is left after it, the setup command, the branch a check looks at and the
// digest of a parked clone. The remote is a bare repository in a temporary folder.

import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { jobRef } from '../factory/commit-build.js';
import { installPackages, parkedDigest, prepareClone, readBranch } from '../factory/clone-prep.js';
import { itemFile, readFactoryJson } from '../factory/factory-state.js';
import { runTokenFile } from '../lib/github-app.js';
import { identityStatePaths, writeStateFile } from '../lib/state-root.js';
import { commitToBase, makeFactoryWorld, moveRemoteBase, worldGit, writeFiles, writeItem } from './support/factory-support.js';
import { cleanupTemp, tempDir } from './support.js';

import type { PreparedClone, PrepareInput } from '../factory/clone-prep.js';
import type { WorkItem } from '../factory/records.js';
import type { FactoryWorld } from './support/factory-support.js';

afterEach(cleanupTemp);

// ───────────────────────────────────────────────────────────────────
// 1. FIXTURES
// ───────────────────────────────────────────────────────────────────

function makeWorld(setup?: string): FactoryWorld {
  return makeFactoryWorld(setup === undefined ? {} : { commands: { test: 'npm test', setup } }, { runtimeTree: true });
}

/** Holds a token file for the length of the work, as the real client does. */
function readTokenOf(world: FactoryWorld): PrepareInput['github'] {
  return {
    withReadToken: async ({ stateRoot, runId }, work) => {
      const file = runTokenFile(stateRoot, world.loaded.identity, runId);
      writeStateFile(file, { runId });
      try {
        return { ok: true, value: await work() };
      } finally {
        rmSync(file);
      }
    },
  };
}

function prepare(world: FactoryWorld, fields: Partial<PrepareInput> = {}): ReturnType<typeof prepareClone> {
  return prepareClone({
    loaded: world.loaded, env: world.env, hold: null, skilledTree: world.skilledTree as string,
    github: readTokenOf(world), fetchUrl: world.remote, ...fields,
  });
}

async function prepared(world: FactoryWorld, fields?: Partial<PrepareInput>): Promise<PreparedClone> {
  const result = await prepare(world, fields);
  if (!result.ok) throw new Error(`${result.reason} ${result.detail ?? ''}`);
  return result.value;
}

function cloneOf(world: FactoryWorld): string {
  return world.loaded.profile.clone;
}

function inClone(world: FactoryWorld, ...args: string[]): string {
  return worldGit(world, cloneOf(world), ...args);
}

function readClone(world: FactoryWorld, path: string): string {
  return readFileSync(join(cloneOf(world), path), 'utf8');
}

/** The job file of the run that came before, which names the kept work. */
function writeOldJob(world: FactoryWorld, attempt = 1): void {
  writeStateFile(world.loaded.paths.currentJob, {
    version: 1, itemId: 'github-12', kind: 'ticket', attempt, requestKey: `github-12-${attempt}`, packetNumber: null, packetPath: null,
    base: 'main', baseCommit: world.base, workCommit: null, commands: { test: 'npm test' }, inputs: [], limits: {},
  });
}

function historyReasons(world: FactoryWorld): string[] {
  const read = readFactoryJson(itemFile(world.loaded.paths, 'github-12'));
  return read.ok ? (read.value as WorkItem).history.map(({ reason }) => reason) : [];
}

/** Everything a refusal must leave as it was. */
function cloneState(world: FactoryWorld): string[] {
  return [inClone(world, 'rev-parse', 'HEAD'), inClone(world, 'for-each-ref'), readClone(world, 'src/app.ts'), readClone(world, 'build/out.js')];
}

/** Leave the edits of a bot in the clone, one of them in an ignored folder. */
function leaveEdits(world: FactoryWorld): void {
  writeFiles(cloneOf(world), { 'src/app.ts': 'edited\n', 'src/new.ts': 'new\n', 'build/out.js': 'by the bot\n' });
}

// ───────────────────────────────────────────────────────────────────
// 2. REFUSALS BEFORE THE RESET
// ───────────────────────────────────────────────────────────────────

describe('a refusal before the reset', () => {
  it('names a clone that is not there', async () => {
    const world = makeWorld();
    rmSync(cloneOf(world), { recursive: true });
    expect(await prepare(world)).toEqual({ ok: false, reason: 'clone-missing', detail: cloneOf(world) });
  });

  it('leaves a held clone alone, and one beside a live run', async () => {
    const world = makeWorld();
    leaveEdits(world);
    const before = cloneState(world);
    expect(await prepare(world, { hold: 'question-open' })).toEqual({ ok: false, reason: 'clone-held', detail: 'question-open' });

    const { leases } = identityStatePaths(world.loaded.paths.botsState, world.loaded.identity);
    writeStateFile(join(leases, 'one.lock'), { owner_pid: process.pid });
    writeStateFile(join(leases, 'one.lock.run.json'), { ownerPid: process.pid, seed: { botId: 'by-hand', runId: 'run-9' } });
    expect(await prepare(world)).toEqual({ ok: false, reason: 'run-outside-feeder', detail: 'by-hand run-9' });
    expect(cloneState(world)).toEqual(before);
  });

  it('refuses a config key added since the baseline and runs no filter it names', async () => {
    const world = makeWorld();
    const mark = join(tempDir('factory-mark-'), 'ran');
    leaveEdits(world);
    writeFiles(cloneOf(world), { '.gitattributes': '*.ts filter=planted\n' });
    inClone(world, 'config', 'filter.planted.clean', `touch '${mark}'; cat`);
    // Read without git, because a status by this test would run the filter itself.
    const files = (): string[] => [readClone(world, 'src/app.ts'), readClone(world, 'build/out.js'), readClone(world, '.git/refs/heads/main')];
    const before = files();
    expect(await prepare(world)).toMatchObject({ ok: false, reason: 'git-config', detail: 'filter.*.clean' });
    expect(files()).toEqual(before);
    expect(existsSync(mark)).toBe(false);
  });

  it('refuses a git folder that leads elsewhere or that git cannot read', async () => {
    const world = makeWorld();
    leaveEdits(world);
    const git = join(cloneOf(world), '.git');
    renameSync(git, `${git}-before`);
    const other = tempDir('factory-other-');
    worldGit(world, other, 'clone', '-q', world.remote, '.');
    writeFileSync(git, `gitdir: ${join(other, '.git')}\n`);
    expect(await prepare(world)).toMatchObject({ ok: false, reason: 'git-pointer' });

    // Without a baseline the only sign is that git would work in the repository around the clone.
    rmSync(git);
    mkdirSync(git);
    rmSync(world.loaded.paths.gitBaseline);
    worldGit(world, world.loaded.paths.root, 'init', '-q');
    expect(await prepare(world)).toMatchObject({ ok: false, reason: 'git-pointer' });
    expect([readClone(world, 'src/app.ts'), readClone(world, 'build/out.js')]).toEqual(['edited\n', 'by the bot\n']);
  });

  it('ends as fetch-failed when the base, the token or the named commit cannot be had', async () => {
    const world = makeWorld();
    leaveEdits(world);
    const before = cloneState(world);
    const noToken: PrepareInput['github'] = { withReadToken: async () => ({ ok: false, reason: 'github-auth', detail: '401' }) };
    expect(await prepare(world, { github: noToken })).toEqual({ ok: false, reason: 'fetch-failed', detail: 'github-auth: 401' });
    expect(await prepare(world, { fetchUrl: join(world.remote, 'absent') })).toMatchObject({ ok: false, reason: 'fetch-failed' });
    expect(await prepare(world, { commit: 'a'.repeat(40) })).toMatchObject({ ok: false, reason: 'fetch-failed' });
    expect(cloneState(world)).toEqual(before);
  });
});

// ───────────────────────────────────────────────────────────────────
// 3. KEPT WORK
// ───────────────────────────────────────────────────────────────────

describe('kept work', () => {
  it('keeps edits and a commit of the bot, then stands clean on the new base', async () => {
    const world = makeWorld();
    writeOldJob(world);
    writeFiles(cloneOf(world), { 'src/committed.ts': 'by the bot\n' });
    inClone(world, 'add', '-A');
    inClone(world, 'commit', '-q', '-m', 'feat: by the bot');
    leaveEdits(world);
    const base = moveRemoteBase(world, { 'src/upstream.ts': 'upstream\n' });

    const ref = 'refs/factory/kept/github-12-1';
    expect(await prepared(world)).toEqual({ commit: base, kept: ref, notKept: null });
    expect(inClone(world, 'rev-parse', 'HEAD', `${ref}^`)).toBe(`${base}\n${world.base}`);
    expect(inClone(world, 'status', '--porcelain', '--ignored')).toBe('');
    expect(inClone(world, 'diff', '--name-only', world.base, ref)).toBe('src/app.ts\nsrc/committed.ts\nsrc/new.ts');
    expect(readFactoryJson(world.loaded.paths.gitBaseline)).toMatchObject({ value: { head: base } });

    // The old job still names the base before, and that difference is nobody's work.
    expect(await prepared(world)).toEqual({ commit: base, kept: null, notKept: null });
  });

  it('gives a taken name a number and saves no tree twice', async () => {
    const world = makeWorld();
    const keep = async (text: string): Promise<string | null> => {
      writeFiles(cloneOf(world), { 'src/app.ts': text });
      return (await prepared(world)).kept;
    };
    expect(await keep('one\n')).toBe('refs/factory/kept/unknown-0');
    expect(await keep('two\n')).toBe('refs/factory/kept/unknown-0-2');
    expect(await keep('one\n')).toBe('refs/factory/kept/unknown-0');
    inClone(world, 'update-ref', jobRef('run-1'), 'refs/factory/kept/unknown-0-2');
    inClone(world, 'update-ref', '-d', 'refs/factory/kept/unknown-0-2');
    expect(await keep('two\n')).toBe(jobRef('run-1'));
  });

  it('says in the history of the item that a tree could not be built, and goes on', async () => {
    const world = makeWorld();
    writeOldJob(world);
    writeItem(world);
    writeFiles(cloneOf(world), { '.gitattributes': '*.bin filter=lfs\n', 'src/a.bin': 'data\n' });
    expect(await prepared(world)).toEqual({ commit: world.base, kept: null, notKept: 'git-filter' });
    expect(historyReasons(world)).toEqual(['work-not-kept: git-filter']);
    expect(existsSync(join(cloneOf(world), 'src/a.bin'))).toBe(false);
  });
});

// ───────────────────────────────────────────────────────────────────
// 4. RESET AND SETUP
// ───────────────────────────────────────────────────────────────────

describe('the reset', () => {
  it('restores a file hidden by an index flag and a folder replaced by a link, past a left lock', async () => {
    const world = makeWorld();
    const outside = tempDir('factory-outside-');
    writeFiles(outside, { 'app.ts': 'outside\n' });
    inClone(world, 'update-index', '--assume-unchanged', 'README.md');
    writeFiles(cloneOf(world), { 'README.md': 'hidden\n', '.git/index.lock': '' });
    rmSync(join(cloneOf(world), 'src'), { recursive: true });
    symlinkSync(outside, join(cloneOf(world), 'src'));
    await prepared(world);
    expect(readClone(world, 'README.md')).toBe('# Widgets\n');
    expect(readClone(world, 'src/app.ts')).toBe('export const app = 1;\n');
    expect(readFileSync(join(outside, 'app.ts'), 'utf8')).toBe('outside\n');
  });

  it('stands on the commit the caller names', async () => {
    const world = makeWorld();
    moveRemoteBase(world, { 'src/upstream.ts': 'upstream\n' });
    expect(await prepared(world, { commit: world.base })).toMatchObject({ commit: world.base });
    expect(inClone(world, 'rev-parse', 'HEAD')).toBe(world.base);
  });

  it('removes ignored files, also inside a tracked .skilled, and a nested repository', async () => {
    const setup = 'test ! -e build && test ! -e .skilled/dist && test ! -e vendor && mkdir build && echo built > build/out.js';
    const world = makeWorld(setup);
    commitToBase(world, { '.skilled/tool.js': 'tool\n', '.gitignore': 'node_modules/\nbuild/\ndist/\n' });
    writeFiles(cloneOf(world), { 'build/out.js': 'by the bot\n', '.skilled/dist/run.js': 'by the bot\n', 'vendor/file': 'x\n' });
    worldGit(world, join(cloneOf(world), 'vendor'), 'init', '-q');
    expect((await prepared(world)).notKept).toBe('submodule');
    expect(readClone(world, 'build/out.js')).toBe('built\n');
    expect(readClone(world, '.skilled/tool.js')).toBe('tool\n');
  });

  it('keeps an untracked .skilled link to the runtime tree and refuses one that leads elsewhere', async () => {
    const world = makeWorld('test -d .skilled/skills');
    const link = join(cloneOf(world), '.skilled');
    const target = join(world.skilledTree as string, '.skilled');
    writeFiles(target, { 'mark': 'runtime\n' });
    symlinkSync(target, link);
    writeFiles(cloneOf(world), { 'build/out.js': 'by the bot\n' });
    expect(await prepared(world)).toEqual({ commit: world.base, kept: null, notKept: null });
    expect(realpathSync(link)).toBe(realpathSync(target));
    expect(readFileSync(join(target, 'mark'), 'utf8')).toBe('runtime\n');
    expect(existsSync(join(cloneOf(world), 'build'))).toBe(false);

    rmSync(link);
    symlinkSync(tempDir('factory-elsewhere-'), link);
    leaveEdits(world);
    expect(await prepare(world)).toMatchObject({ ok: false, reason: 'skilled-link-changed' });
    expect(readClone(world, 'src/app.ts')).toBe('edited\n');
  });

  it('ends as reset-failed when the reset itself refuses, and starts no setup after it', async () => {
    const mark = join(tempDir('factory-mark-'), 'ran');
    const world = makeWorld(`touch '${mark}'`);
    const seen = tempDir('factory-seen-');
    // Only the reset refuses, so the word cannot come from a step before it.
    writeFiles(seen, {
      'bin/git': `#!/bin/sh\ncase " $* " in *" reset "*) echo 'the reset refuses' >&2; exit 1;; esac\nPATH="\${PATH#*:}" exec git "$@"\n`,
    });
    chmodSync(join(seen, 'bin/git'), 0o755);
    const env = { ...world.env, PATH: `${join(seen, 'bin')}:${world.env.PATH}` };
    expect(await prepare(world, { env })).toMatchObject({ ok: false, reason: 'reset-failed', detail: 'the reset refuses' });
    expect(existsSync(mark)).toBe(false);
  });
});

describe('what a bot can leave behind', () => {
  it('leaves no git folder, hook or submodule of a bot for the setup to meet', async () => {
    const setup = 'git checkout -q HEAD; ls -A lib > lib.txt; ls .git > git.txt; exit 1';
    const world = makeWorld(setup);
    const clone = cloneOf(world);
    mkdirSync(join(clone, 'lib'));
    inClone(world, 'update-index', '--add', '--cacheinfo', `160000,${world.base},lib`);
    commitToBase(world, { 'src/more.ts': 'more\n' });
    const mark = join(tempDir('factory-mark-'), 'ran');
    const program = `#!/bin/sh\ntouch '${mark}'\n`;
    writeFiles(clone, { '.git/hooks/post-checkout': program, '.git/modules/lib/config': 'planted\n', 'lib/planted.js': 'planted\n' });
    chmodSync(join(clone, '.git/hooks/post-checkout'), 0o755);
    worldGit(world, join(clone, 'src'), 'init', '-q');
    // The index lies where git wants a file, so removing it as a file would throw.
    rmSync(join(clone, '.git/index'));
    mkdirSync(join(clone, '.git/index'));

    expect(await prepare(world)).toMatchObject({ ok: false, reason: 'setup-failed' });
    expect(existsSync(join(clone, 'src/.git'))).toBe(false);
    expect(readClone(world, 'lib.txt')).toBe('');
    expect(readClone(world, 'git.txt').split('\n')).not.toContain('modules');
    expect(existsSync(mark)).toBe(false);
  });

  it('resets past folders that a bot made read-only', async () => {
    const world = makeWorld();
    const clone = cloneOf(world);
    const outside = tempDir('factory-outside-');
    writeFiles(clone, { 'src/app.ts': 'edited\n', 'build/deep/out.js': 'by the bot\n' });
    symlinkSync(outside, join(clone, 'build/link'));
    const locked = [join(clone, 'src'), join(clone, 'build/deep'), join(clone, 'build'), outside];
    for (const folder of locked) chmodSync(folder, 0o555);
    try {
      expect(await prepare(world)).toMatchObject({ ok: true });
      expect(existsSync(join(clone, 'build'))).toBe(false);
      expect(readClone(world, 'src/app.ts')).toBe('export const app = 1;\n');
      expect(statSync(outside).mode & 0o777).toBe(0o555);
    } finally {
      for (const folder of locked) if (existsSync(folder)) chmodSync(folder, 0o755);
    }
  });
});

describe('the setup command', () => {
  it('runs with a bare environment after the read token is gone, and the fetch without a compile cache', async () => {
    const seen = tempDir('factory-seen-');
    const world = makeWorld(`env | cut -d= -f1 | sort > '${join(seen, 'setup')}'; ls '${join(seen, 'tokens')}' > '${join(seen, 'left')}'`);
    const tokens = join(identityStatePaths(world.loaded.paths.botsState, world.loaded.identity).base, 'git-tokens');
    symlinkSync(tokens, join(seen, 'tokens'));
    writeFiles(seen, {
      'bin/git': `#!/bin/sh\ncase " $* " in *" fetch "*) echo "$TSX_DISABLE_CACHE $(ls '${tokens}')" > '${join(seen, 'fetch')}';; esac\nPATH="\${PATH#*:}" exec git "$@"\n`,
    });
    chmodSync(join(seen, 'bin/git'), 0o755);
    const env = { ...world.env, PATH: `${join(seen, 'bin')}:${world.env.PATH}`, LANG: 'C', TMPDIR: seen, FACTORY_SECRET: 'x' };
    await prepared(world, { env });
    const names = readFileSync(join(seen, 'setup'), 'utf8').trim().split('\n');
    // The shell adds these three by itself.
    expect(names.filter((name) => !['PWD', 'SHLVL', '_'].includes(name))).toEqual(['HOME', 'LANG', 'PATH', 'TMPDIR']);
    expect(readFileSync(join(seen, 'left'), 'utf8')).toBe('');
    expect(readFileSync(join(seen, 'fetch'), 'utf8')).toBe('1 clone-fetch.json\n');
  });

  it.each([
    ['setup-failed', 'echo no network >&2; exit 3', 'no network'],
    ['setup-dirty', 'echo changed > README.md', ' M README.md'],
    ['setup-dirty', 'echo new > left.txt', '?? left.txt'],
    ['baseline-failed', 'echo "ref: refs/heads/none" > .git/HEAD', undefined],
    // Git reads this value, but its listing is longer than the reader takes. A broken file would already hide HEAD.
    ['config-unreadable', "{ printf '[big]\\n\\tkey = '; head -c 2000000 /dev/zero | tr '\\0' x; } >> .git/config", undefined],
  ])('ends as %s after `%s`', async (reason, command, detail) => {
    const world = makeWorld(command);
    const result = await prepare(world);
    expect(result).toMatchObject({ ok: false, reason });
    if (detail !== undefined) expect(result).toMatchObject({ detail });
  });

  it('ends with all it started at the time limit', async () => {
    const mark = join(tempDir('factory-late-'), 'late');
    const world = makeWorld(`(sleep 3; touch '${mark}') & wait`);
    expect(await prepare(world, { setupTimeoutMs: 200 })).toMatchObject({ ok: false, reason: 'setup-timeout' });
    await new Promise((resolve) => { setTimeout(resolve, 3_500); });
    expect(existsSync(mark)).toBe(false);
  });

  it('does not take a config key of its own failed try for one of a bot', async () => {
    const world = makeWorld('git config core.abbrev 12; exit 1');
    expect(await prepare(world)).toMatchObject({ ok: false, reason: 'setup-failed' });
    expect(await prepare(world)).toMatchObject({ ok: false, reason: 'setup-failed' });
  });
});

// ───────────────────────────────────────────────────────────────────
// 5. BRANCH OF A DESIGN CHECK
// ───────────────────────────────────────────────────────────────────

describe('a branch by its name', () => {
  /** Push a branch with these files from another checkout, as a person would. */
  function pushBranch(world: FactoryWorld, branch: string, files: Record<string, string>): string {
    const folder = tempDir('factory-person-');
    worldGit(world, folder, 'clone', '-q', world.remote, '.');
    writeFiles(folder, files);
    worldGit(world, folder, 'add', '-A');
    worldGit(world, folder, 'commit', '-q', '-m', 'feat: a branch');
    worldGit(world, folder, 'push', '-q', 'origin', `HEAD:refs/heads/${branch}`);
    return worldGit(world, folder, 'rev-parse', 'HEAD');
  }
  const read = (world: FactoryWorld, branch: string): ReturnType<typeof readBranch> =>
    readBranch({ loaded: world.loaded, env: world.env, github: readTokenOf(world), fetchUrl: world.remote, branch });

  it('gives what it changes since it left the base, and leaves the clone alone', async () => {
    const world = makeWorld();
    // No bot starts in a look of a person, so a changed instruction file does not end it.
    const commit = pushBranch(world, 'feature/pay', { 'src/pay.ts': 'pay\n', 'AGENTS.md': 'by the branch\n' });
    moveRemoteBase(world, { 'src/other.ts': 'by someone else\n' });
    const before = [inClone(world, 'rev-parse', 'HEAD'), inClone(world, 'status', '--porcelain')];

    expect(await read(world, 'feature/pay')).toEqual({
      ok: true, value: { commit, mergeBase: world.base, changes: [{ status: 'M', path: 'AGENTS.md' }, { status: 'A', path: 'src/pay.ts' }] },
    });
    expect([inClone(world, 'rev-parse', 'HEAD'), inClone(world, 'status', '--porcelain')]).toEqual(before);
  });

  it('refuses one that is not there or that changes a lockfile', async () => {
    const world = makeWorld();
    pushBranch(world, 'packages', { 'web/yarn.lock': 'new\n' });
    expect(await read(world, 'gone')).toMatchObject({ ok: false, reason: 'branch-missing', detail: expect.stringContaining('gone') });
    expect(await read(world, 'packages')).toEqual({ ok: false, reason: 'dependencies-changed', detail: 'web/yarn.lock' });
  });
});

describe('the packages of a merged commit', () => {
  const install = (world: FactoryWorld, loaded = world.loaded): ReturnType<typeof installPackages> => installPackages({ loaded, env: world.env }, world.base);
  const cached = ({ loaded: { paths } }: FactoryWorld): string[] => (existsSync(paths.packages) ? readdirSync(paths.packages) : []);

  it('writes nothing while the settings are not approved', async () => {
    const world = makeWorld('mkdir node_modules');
    const { profile } = world.loaded;
    const changed = { ...world.loaded, profile: { ...profile, commands: { ...profile.commands, setup: 'mkdir node_modules other' } } };
    expect(await install(world, changed)).toMatchObject({ ok: false, reason: 'profile-unapproved' });
    expect(cached(world)).toEqual([]);
  });

  it('starts anew after a failed install that left a read-only folder', async () => {
    const mark = join(tempDir('factory-mark-'), 'network');
    const world = makeWorld(`mkdir node_modules && touch node_modules/x && chmod 500 node_modules && cat '${mark}'`);
    expect(await install(world)).toMatchObject({ ok: false, reason: 'setup-failed' });
    writeFileSync(mark, 'up\n');
    const installed = await install(world);
    // Writable again, so the temporary folder can be removed.
    for (const name of cached(world)) chmodSync(join(world.loaded.paths.packages, name, 'node_modules'), 0o700);
    expect(installed).toEqual({ ok: true, value: expect.stringMatching(/\/packages\/[0-9a-f]{64}$/) });
    expect(cached(world)).toHaveLength(1);
  });
});

// ───────────────────────────────────────────────────────────────────
// 6. PARKED DIGEST
// ───────────────────────────────────────────────────────────────────

describe('the parked digest', () => {
  function digestOf(world: FactoryWorld): string {
    const result = parkedDigest({ loaded: world.loaded, env: world.env });
    if (!result.ok) throw new Error(`${result.reason} ${result.detail ?? ''}`);
    return result.value;
  }

  it('changes with content, mode, kind and HEAD, and not with an ignored file', () => {
    const world = makeWorld();
    const clone = cloneOf(world);
    leaveEdits(world);
    const parked = digestOf(world);
    writeFiles(clone, { 'build/out.js': 'another test run\n' });
    expect(digestOf(world)).toBe(parked);

    const seen = [parked];
    const next = (change: () => void): void => {
      change();
      const digest = digestOf(world);
      expect(seen).not.toContain(digest);
      seen.push(digest);
    };
    next(() => writeFiles(clone, { 'src/app.ts': 'editeD\n' }));
    next(() => chmodSync(join(clone, 'src/app.ts'), 0o755));
    next(() => writeFiles(clone, { 'src/later.ts': '' }));
    next(() => rmSync(join(clone, 'src/old.ts')));
    const outside = join(tempDir('factory-outside-'), 'new.ts');
    writeFileSync(outside, 'new\n');
    next(() => {
      rmSync(join(clone, 'src/new.ts'));
      symlinkSync(outside, join(clone, 'src/new.ts'));
    });
    writeFileSync(outside, 'the link is not followed\n');
    expect(digestOf(world)).toBe(seen.at(-1));
    next(() => {
      inClone(world, 'commit', '-q', '--allow-empty', '-m', 'feat: by the bot');
    });
  });

  it('sees other line ends that git would not store', () => {
    const world = makeWorld();
    commitToBase(world, { '.gitattributes': '* text=auto\n' });
    writeFiles(cloneOf(world), { 'src/app.ts': 'edited\n' });
    const parked = digestOf(world);
    writeFiles(cloneOf(world), { 'src/app.ts': 'edited\r\n' });
    expect(digestOf(world)).not.toBe(parked);
  });

  it('refuses a config a bot changed before git reads the files', () => {
    const world = makeWorld();
    inClone(world, 'config', 'filter.planted.clean', 'cat');
    expect(parkedDigest({ loaded: world.loaded, env: world.env })).toMatchObject({ ok: false, reason: 'git-config' });
  });
});
