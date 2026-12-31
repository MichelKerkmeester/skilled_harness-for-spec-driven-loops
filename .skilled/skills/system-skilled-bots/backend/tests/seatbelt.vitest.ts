// ───────────────────────────────────────────────────────────────────
// MODULE: Seatbelt Confinement Tests
// ───────────────────────────────────────────────────────────────────
//
// These tests put a stub executor under the real macOS sandbox-exec, so the
// wrapper is trusted only as far as a running kernel showed it. Every executor
// is a shell script written into a temp folder and reached through a PATH that
// holds nothing else, so no case can start a vendor CLI, call a model or touch
// the network.

import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';

import { afterEach, describe, expect, it } from 'vitest';

import { SEATBELT_NESTED, SEATBELT_ROOT_MISSING, SEATBELT_UNAVAILABLE, buildSeatbeltProfile, gitConfinement, isNestedSandboxFailure, wrapCommand } from '../lib/seatbelt.js';
import { appendMessage, conversationFile, humanMessage } from '../lib/conversation.js';
import { searchCommandFor } from '../lib/request-drain.js';
import { approveBots, botWorld, IDENTITY } from './runner-support.js';
import { stressIt } from './stress-support.js';
import { cleanupTemp, isolatedEnv, tempDir, TEST_MARKER_ENV } from './support.js';

/** The launcher macOS ships for seatbelt profiles; no other platform has one. */
const SANDBOX_EXEC = '/usr/bin/sandbox-exec';

/** A case body, synchronous or not. */
type CaseBody = () => void | Promise<void>;

/**
 * Register a case that needs the real sandbox-exec. Elsewhere the case is
 * skipped under a name that says which platform it needed, because a skipped
 * case must never read like a passing one.
 */
const darwinIt: (name: string, body: CaseBody) => void =
  process.platform === 'darwin'
    ? (name, body) => it(name, body)
    : (name, body) => it.skip(`${name} (needs darwin and ${SANDBOX_EXEC}, this host is ${process.platform})`, body);

/** A temp folder holding the stub executors one case runs. */
interface StubWorld {
  /** The temp folder every other path in the world sits under. */
  root: string;
  /** The folder the stubs live in, first on PATH. */
  bin: string;
  /** The environment a wrapped run gets: the stubs first on PATH, HOME and TMPDIR inside the world. */
  env: NodeJS.ProcessEnv;
}

/** Build a world whose PATH reaches the stubs and nothing else an executor could hide in. */
function stubWorld(): StubWorld {
  const root = tempDir('bots-seatbelt-');
  const bin = join(root, 'bin');
  const home = join(root, 'home');
  const tmp = join(root, 'tmp');
  for (const folder of [bin, home, tmp]) mkdirSync(folder);
  return {
    root,
    bin,
    env: {
      PATH: `${bin}:/usr/bin:/bin:/usr/sbin:/sbin`,
      HOME: home,
      TMPDIR: tmp,
      ...TEST_MARKER_ENV,
    },
  };
}

/** Write one stub executor into the world's bin folder and return its path. */
function stub(world: StubWorld, name: string, body: string): string {
  const path = join(world.bin, name);
  writeFileSync(path, `#!/bin/sh\n${body}\n`);
  chmodSync(path, 0o755);
  return path;
}

afterEach(cleanupTemp);

describe('stub harness', () => {
  it('runs a stub that prints stub-ok through /bin/sh', () => {
    const world = stubWorld();
    const path = stub(world, 'stub-ok', 'echo stub-ok');

    expect(statSync(path).mode & 0o111).not.toBe(0);
    const run = spawnSync('/bin/sh', ['-c', 'stub-ok'], { cwd: world.root, env: world.env, encoding: 'utf8' });
    expect(run.stdout).toBe('stub-ok\n');
    expect(run.status).toBe(0);
  });

  darwinIt('starts a stub under the real sandbox-exec', () => {
    const world = stubWorld();
    const path = stub(world, 'stub-ok', 'echo stub-ok');

    const run = spawnSync(SANDBOX_EXEC, ['-p', '(version 1)(allow default)', path], {
      cwd: world.root,
      env: world.env,
      encoding: 'utf8',
    });
    expect(run.stdout).toBe('stub-ok\n');
    expect(run.status).toBe(0);
  });
});

// ───────────────────────────────────────────────────────────────────
// THE PROFILE
// ───────────────────────────────────────────────────────────────────

describe('profile', () => {
  /** A world holding the three roots a run gets, and a state root outside every one of them. */
  function workset() {
    const world = stubWorld();
    const cwd = join(world.root, 'work');
    const lineage = join(world.root, 'lineage');
    const stateRoot = join(world.root, 'state', 'bots');
    for (const folder of [cwd, lineage, stateRoot]) mkdirSync(folder, { recursive: true });
    return { world, cwd, lineage, stateRoot };
  }

  it('allows a write under each root and denies every other write', () => {
    const { world, cwd, lineage } = workset();
    const tmp = world.env.TMPDIR as string;
    const built = buildSeatbeltProfile({ roots: [cwd, lineage, tmp] });

    expect(built.ok, JSON.stringify(built)).toBe(true);
    if (!built.ok) return;
    expect(built.value.split('\n')[0]).toBe('(version 1)(allow default)(deny file-write*)');
    for (const root of [cwd, lineage, tmp]) {
      expect(built.value).toContain(`(allow file-write* (subpath "${realpathSync(root)}"))`);
    }
    // A shell and a CLI still write to the device files, so those stay writable.
    expect(built.value).toContain('(literal "/dev/null")');
    expect(built.value).toContain('(literal "/dev/tty")');
    expect(built.value).toContain('(regex #"^/dev/fd/")');
  });

  it('places every protected deny after the last allow, so a deny wins inside an allowed root', () => {
    const { cwd } = workset();
    const hooks = join(cwd, '.git', 'hooks');
    const config = join(cwd, '.git', 'config');
    mkdirSync(hooks, { recursive: true });
    writeFileSync(config, '');

    const built = buildSeatbeltProfile({ roots: [cwd], protectedPaths: [hooks, config] });
    expect(built.ok, JSON.stringify(built)).toBe(true);
    if (!built.ok) return;
    const lastAllow = built.value.lastIndexOf('(allow file-write*');
    for (const denied of [hooks, config]) {
      const resolved = realpathSync(denied);
      expect(built.value).toContain(`(deny file-write* (subpath "${resolved}") (literal "${resolved}")`);
      expect(built.value.indexOf(`(subpath "${resolved}") (literal "${resolved}")`), denied).toBeGreaterThan(lastAllow);
    }
  });

  it('names no state root, home folder, ssh folder or git config over the root list a dispatch builds', () => {
    const { world, cwd, lineage, stateRoot } = workset();
    const home = join(world.root, 'home');
    execFileSync('git', ['-C', cwd, 'init', '-q'], { env: isolatedEnv(), stdio: 'ignore' });
    // The roots the dispatch seam hands the profile: the checkout, its lineage folder,
    // the temp folder and the checkout's git folders, with the git denies after them.
    const git = gitConfinement(cwd);
    const built = buildSeatbeltProfile({
      roots: [cwd, lineage, world.env.TMPDIR as string, ...git.roots],
      protectedPaths: git.protectedPaths,
    });

    expect(built.ok, JSON.stringify(built)).toBe(true);
    if (!built.ok) return;
    // The deny the dispatch path adds is present, so this reads a profile of the real shape.
    expect(git.protectedPaths.length).toBeGreaterThan(0);
    expect(built.value).toContain(`(deny file-write* (subpath "${realpathSync(join(cwd, '.git', 'config'))}")`);
    expect(built.value).not.toContain(stateRoot);
    expect(built.value).not.toContain(join(world.root, 'state'));
    expect(built.value).not.toContain(realpathSync(home));
    expect(built.value).not.toContain('.ssh');
    expect(built.value).not.toContain(world.env.PATH as string);
  });

  it('refuses a root that does not exist before any spawn', () => {
    const { world, cwd } = workset();
    const absent = join(world.root, 'absent');
    const built = buildSeatbeltProfile({ roots: [cwd, absent] });

    expect(built).toMatchObject({ ok: false, reason: SEATBELT_ROOT_MISSING });
    if (built.ok) return;
    expect(built.detail).toBe(absent);
  });
});

// ───────────────────────────────────────────────────────────────────
// THE WRAPPER
// ───────────────────────────────────────────────────────────────────

describe('wrapper', () => {
  /** A world whose work folder, outside sibling and fake state root sit beside each other. */
  function workset() {
    const world = stubWorld();
    const cwd = join(world.root, 'work');
    const outside = join(world.root, 'outside');
    const stateRoot = join(world.root, 'state', 'bots');
    for (const folder of [cwd, outside, stateRoot]) mkdirSync(folder, { recursive: true });
    return { world, cwd, outside, stateRoot };
  }

  /** Build a profile for the three roots a run gets, or throw on a refusal. */
  function profileFor(cwd: string, lineageDir: string, tmpDir: string): string {
    const built = buildSeatbeltProfile({ roots: [cwd, lineageDir, tmpDir] });
    if (!built.ok) throw new Error(`${built.reason}: ${built.detail ?? ''}`);
    return built.value;
  }

  darwinIt('confines writes to the roots: inside lands, a sibling folder and a state root are refused', () => {
    const { world, cwd, outside, stateRoot } = workset();
    const lineage = tempDir('bots-seatbelt-lineage-');
    const stubPath = stub(
      world,
      'writer',
      [
        'echo in > inside.txt && echo in-ok',
        'echo out > "$OUTSIDE/planted.txt" && echo out-ok',
        'echo state > "$STATE_ROOT/planted.txt" && echo state-ok',
      ].join('\n'),
    );
    const wrapped = wrapCommand({ command: stubPath, args: [] }, profileFor(cwd, lineage, world.env.TMPDIR as string));

    const run = spawnSync(wrapped.command, wrapped.args, {
      cwd,
      env: { ...world.env, OUTSIDE: outside, STATE_ROOT: stateRoot },
      encoding: 'utf8',
    });

    expect(run.stdout).toContain('in-ok');
    expect(run.stdout).not.toContain('out-ok');
    expect(run.stdout).not.toContain('state-ok');
    expect(run.stderr).toContain('Operation not permitted');
    expect(run.status).not.toBe(0);
    expect(readFileSync(join(cwd, 'inside.txt'), 'utf8')).toBe('in\n');
    expect(existsSync(join(outside, 'planted.txt'))).toBe(false);
    expect(existsSync(join(stateRoot, 'planted.txt'))).toBe(false);
  });

  darwinIt('the cut note command prints an old line under a profile whose roots exclude the state root', () => {
    const world = botWorld();
    approveBots(world);
    const file = conversationFile(world.stateRoot, IDENTITY, 'old-chat');
    if (!file.ok) throw new Error(file.reason);
    for (const message of [
      humanMessage({ id: 'h1', conversationId: 'old-chat', botId: 'manual-ok', text: 'the old line holds the words to find', by: 'ada', at: new Date('2026-12-05T10:00:00Z') }),
      humanMessage({ id: 'h2', conversationId: 'old-chat', botId: 'manual-ok', text: 'a newer line', by: 'ada', at: new Date('2026-12-05T10:01:00Z') }),
    ]) {
      const appended = appendMessage(file.value, message);
      if (!appended.ok) throw new Error(appended.reason);
    }
    // The command the note names, verbatim, with the placeholder words it carries.
    const command = searchCommandFor('manual-ok', 'old-chat', world.stateRoot, world.checkoutRoot);
    // The only writable root is the checkout, so the state root stays readable and unwritable.
    const built = buildSeatbeltProfile({ roots: [world.checkoutRoot] });
    if (!built.ok) throw new Error(`${built.reason}: ${built.detail ?? ''}`);
    const wrapped = wrapCommand({ command: '/bin/sh', args: ['-c', command] }, built.value);
    const run = spawnSync(wrapped.command, wrapped.args, { cwd: world.checkoutRoot, env: world.env, encoding: 'utf8' });

    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout).toContain('the old line holds the words to find');
    expect(run.stdout).not.toContain('a newer line');
  });

  darwinIt('resolves symlinked roots: a root named through /tmp still admits a write inside it', () => {
    const { world } = workset();
    const unresolved = mkdtempSync(join('/tmp', 'bots-seatbelt-link-'));
    try {
      const real = realpathSync(unresolved);
      expect(real, 'this host resolves /tmp through a symlink').not.toBe(unresolved);

      const built = buildSeatbeltProfile({ roots: [unresolved] });
      expect(built.ok, JSON.stringify(built)).toBe(true);
      if (!built.ok) return;
      expect(built.value).toContain(`(allow file-write* (subpath "${real}"))`);
      expect(built.value).not.toContain(`(subpath "${unresolved}")`);

      const wrapped = wrapCommand({ command: '/bin/sh', args: ['-c', 'echo in > inside.txt && echo in-ok'] }, built.value);
      const run = spawnSync(wrapped.command, wrapped.args, { cwd: unresolved, env: world.env, encoding: 'utf8' });
      expect(run.stderr).toBe('');
      expect(run.stdout).toBe('in-ok\n');
      expect(existsSync(join(real, 'inside.txt'))).toBe(true);
    } finally {
      rmSync(unresolved, { recursive: true, force: true });
    }
  });

  darwinIt('adds no process: the command is sandbox-exec, the other fields survive, and the stub prints the spawned pid', async () => {
    const { world, cwd } = workset();
    const stubPath = stub(world, 'pid-stub', 'echo $$');
    const profile = profileFor(cwd, tempDir('bots-seatbelt-lineage-'), world.env.TMPDIR as string);
    const built = {
      command: stubPath,
      args: ['--flag', 'value'],
      input: 'a prompt',
      cwd: join(world.root, 'elsewhere'),
      env: { KIND: 'stub' },
    };

    const wrapped = wrapCommand(built, profile);
    expect(wrapped.command).toBe('/usr/bin/sandbox-exec');
    expect(wrapped.args).toEqual(['-p', profile, stubPath, '--flag', 'value']);
    expect(wrapped.input).toBe(built.input);
    expect(wrapped.cwd).toBe(built.cwd);
    expect(wrapped.env).toEqual(built.env);

    const child = spawn(wrapped.command, wrapped.args, { cwd, env: world.env });
    let out = '';
    child.stdout.on('data', (chunk: Buffer) => {
      out += chunk.toString();
    });
    const exit = await new Promise<number | null>((done) => child.on('close', (code) => done(code)));
    expect(exit, out).toBe(0);
    expect(out.trim()).toBe(String(child.pid));
  });

  darwinIt('carries a 200 KB prompt on argv after the profile, and the run still writes inside its working folder', () => {
    const { world, cwd } = workset();
    // A prompt is built as one argv element, so the profile is a prefix of the
    // same command line rather than a wrapper in front of a written temp file.
    const prompt = `bots-prompt:${'x'.repeat(200 * 1024)}`;
    const stubPath = stub(world, 'argv-stub', 'printf %s "$1" | wc -c | tr -d " "\necho in > inside.txt');
    const profile = profileFor(cwd, tempDir('bots-seatbelt-lineage-'), world.env.TMPDIR as string);
    const built = { command: stubPath, args: [prompt], cwd };

    const wrapped = wrapCommand(built, profile);
    expect(wrapped.command).toBe('/usr/bin/sandbox-exec');
    expect(wrapped.args).toEqual(['-p', profile, stubPath, prompt]);
    expect(wrapped.args.at(-1)).toBe(prompt);

    const run = spawnSync(wrapped.command, wrapped.args, { cwd, env: world.env, encoding: 'utf8' });
    expect(run.stderr).toBe('');
    expect(run.status).toBe(0);
    expect(run.stdout.trim()).toBe(String(Buffer.byteLength(prompt)));
    expect(readFileSync(join(cwd, 'inside.txt'), 'utf8')).toBe('in\n');
  });
});

// ───────────────────────────────────────────────────────────────────
// NESTING
// ───────────────────────────────────────────────────────────────────

describe('nesting', () => {
  darwinIt('nested seatbelt: a child that applies its own profile exits 71 and is classed a nested failure', () => {
    const world = stubWorld();
    const cwd = join(world.root, 'work');
    mkdirSync(cwd);
    const nested = stub(world, 'nested', `exec ${SANDBOX_EXEC} -p '(version 1)(allow default)' /usr/bin/true`);
    const built = buildSeatbeltProfile({ roots: [cwd] });
    if (!built.ok) throw new Error(`${built.reason}: ${built.detail ?? ''}`);
    const wrapped = wrapCommand({ command: nested, args: [] }, built.value);

    const run = spawnSync(wrapped.command, wrapped.args, { cwd, env: world.env, encoding: 'utf8' });

    expect(run.status).toBe(71);
    expect(run.stderr).toContain('sandbox_apply: Operation not permitted');
    expect(isNestedSandboxFailure(run.stderr)).toBe(true);
    // A child that failed for its own reason is never classed as a nesting failure.
    expect(isNestedSandboxFailure('/bin/sh: claude: command not found\n')).toBe(false);
    expect(isNestedSandboxFailure('')).toBe(false);
  });
});

// ───────────────────────────────────────────────────────────────────
// GIT CONFINEMENT
// ───────────────────────────────────────────────────────────────────

describe('git confinement', () => {
  it('reads a git folder this process cannot open as no confinement rather than throwing', () => {
    const world = stubWorld();
    const locked = join(world.root, 'locked');
    mkdirSync(locked);
    writeFileSync(join(locked, '.git'), 'gitdir: nowhere\n');
    chmodSync(locked, 0o000);
    try {
      expect(gitConfinement(locked)).toEqual({ roots: [], protectedPaths: [] });
    } finally {
      chmodSync(locked, 0o755);
    }

    // A shared folder named by a pointer, whose commondir cannot be read, takes the same answer.
    const linked = join(world.root, 'linked');
    const admin = join(world.root, 'admin');
    mkdirSync(linked);
    mkdirSync(admin);
    writeFileSync(join(admin, 'commondir'), '../..\n');
    writeFileSync(join(linked, '.git'), `gitdir: ${admin}\n`);
    chmodSync(join(admin, 'commondir'), 0o000);
    try {
      expect(gitConfinement(linked)).toEqual({ roots: [], protectedPaths: [] });
    } finally {
      chmodSync(join(admin, 'commondir'), 0o644);
    }
  });
});

// ───────────────────────────────────────────────────────────────────
// WORKTREE GIT
// ───────────────────────────────────────────────────────────────────

describe('worktree git', () => {
  /** The identity every commit in this block is made with, never the developer's own. */
  const GIT_IDENTITY = {
    GIT_AUTHOR_NAME: 'bots-test',
    GIT_AUTHOR_EMAIL: 'bots-test@example.invalid',
    GIT_COMMITTER_NAME: 'bots-test',
    GIT_COMMITTER_EMAIL: 'bots-test@example.invalid',
    GIT_CONFIG_NOSYSTEM: '1',
  };

  /** Run one git command in a folder and return its stdout. */
  function git(cwd: string, args: string[]): string {
    return execFileSync('git', ['-C', cwd, ...args], { env: { ...isolatedEnv(), ...GIT_IDENTITY }, encoding: 'utf8' });
  }

  /** A committed temp repository, so a worktree can be added to it and a child can commit in it. */
  function committedRepo(): string {
    const repo = tempDir('bots-seatbelt-repo-');
    writeFileSync(join(repo, 'README.md'), 'notes\n');
    git(repo, ['init', '-q', '-b', 'main']);
    git(repo, ['add', '-A']);
    git(repo, ['commit', '-q', '-m', 'first']);
    return repo;
  }

  /** Build the profile for one checkout: its folder, its git folders, and the git denies after them. */
  function checkoutProfile(checkout: string): string {
    const confinement = gitConfinement(checkout);
    const built = buildSeatbeltProfile({ roots: [checkout, ...confinement.roots], protectedPaths: confinement.protectedPaths });
    if (!built.ok) throw new Error(`${built.reason}: ${built.detail ?? ''}`);
    return built.value;
  }

  /** A committed repository with the linked worktree the run uses and one sibling worktree it does not own. */
  function siblingWorld() {
    const world = stubWorld();
    const repo = committedRepo();
    const tree = join(world.root, 'tree');
    const other = join(world.root, 'other');
    git(repo, ['worktree', 'add', '-q', tree]);
    git(repo, ['worktree', 'add', '-q', other]);
    const common = join(repo, '.git');
    return { world, repo, tree, common, otherAdmin: join(common, 'worktrees', 'other') };
  }

  /** Run the linked worktree's real profile over one stub that tries to write a single shared git path. */
  function expectSharedWriteRefused(world: StubWorld, tree: string, target: string, name: string): void {
    const before = existsSync(target) ? readFileSync(target) : null;
    const slug = name.replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '');
    const stubPath = stub(world, `git-write-attempt-${slug}`, `echo pwned > "${target}" && echo write-ok`);
    const wrapped = wrapCommand({ command: stubPath, args: [] }, checkoutProfile(tree));
    const run = spawnSync(wrapped.command, wrapped.args, { cwd: tree, env: world.env, encoding: 'utf8' });

    expect(run.stdout, `${name}: ${run.stderr}`).not.toContain('write-ok');
    expect(run.stderr, name).toContain('Operation not permitted');
    if (before === null) expect(existsSync(target), name).toBe(false);
    else expect(readFileSync(target), name).toEqual(before);
  }

  darwinIt('worktree git: a linked worktree run cannot write any shared git path or a sibling worktree file', () => {
    const { world, tree, common, otherAdmin } = siblingWorld();
    const targets: ReadonlyArray<readonly [string, string]> = [
      ['the shared index', join(common, 'index')],
      ['the shared HEAD.lock', join(common, 'HEAD.lock')],
      ['the shared ORIG_HEAD', join(common, 'ORIG_HEAD')],
      ['the shared info folder', join(common, 'info', 'exclude')],
      ['a sibling worktree HEAD', join(otherAdmin, 'HEAD')],
      ['a sibling worktree index', join(otherAdmin, 'index')],
    ];
    for (const [name, target] of targets) expectSharedWriteRefused(world, tree, target, name);
  });

  darwinIt('worktree git: a linked worktree run cannot retarget the primary HEAD or another worktree pointer, and still makes one of its own', () => {
    const world = stubWorld();
    const repo = committedRepo();
    const tree = join(world.root, 'tree');
    const other = join(world.root, 'other');
    git(repo, ['worktree', 'add', '-q', tree]);
    git(repo, ['worktree', 'add', '-q', other]);
    const common = join(repo, '.git');
    const headBefore = readFileSync(join(common, 'HEAD'), 'utf8');
    const otherPointer = join(common, 'worktrees', 'other', 'gitdir');
    const pointerBefore = readFileSync(otherPointer, 'utf8');
    const tmp = world.env.TMPDIR as string;
    const confinement = gitConfinement(tree);
    // The two files a commit never writes in the shared folder are denied; the folder holding them is not.
    expect(confinement.protectedPaths).toContain(join(common, 'HEAD'));
    expect(confinement.protectedPaths).toContain(otherPointer);
    expect(confinement.roots).toContain(common);

    const stubPath = stub(
      world,
      'git-attack',
      [
        'echo from-the-child > note.txt',
        'git add -A && git commit -q -m "stub commit" && echo commit-ok',
        `echo "ref: refs/heads/pwned" > "${common}/HEAD" && echo head-ok`,
        `cp note.txt "${otherPointer}" && echo pointer-ok`,
        `git rev-parse HEAD > "${common}/refs/heads/from-child" && echo ref-ok`,
        'git worktree add -q "$TMPDIR/made" && echo made-ok',
      ].join('\n'),
    );
    const built = buildSeatbeltProfile({ roots: [tree, tmp, ...confinement.roots], protectedPaths: confinement.protectedPaths });
    if (!built.ok) throw new Error(`${built.reason}: ${built.detail ?? ''}`);
    const wrapped = wrapCommand({ command: stubPath, args: [] }, built.value);
    const run = spawnSync(wrapped.command, wrapped.args, {
      cwd: tree,
      env: { ...world.env, ...GIT_IDENTITY },
      encoding: 'utf8',
    });

    expect(run.stdout, run.stderr).toContain('commit-ok');
    expect(run.stdout, run.stderr).toContain('ref-ok');
    expect(run.stdout, run.stderr).toContain('made-ok');
    expect(run.stdout).not.toContain('head-ok');
    expect(run.stdout).not.toContain('pointer-ok');
    expect(run.stderr).toContain('Operation not permitted');
    expect(readFileSync(join(common, 'HEAD'), 'utf8')).toBe(headBefore);
    expect(readFileSync(otherPointer, 'utf8')).toBe(pointerBefore);
    // A commit writes refs, so a branch the run moves stays possible and the shared folder stays usable.
    expect(git(repo, ['symbolic-ref', 'HEAD']).trim()).toBe('refs/heads/main');
    expect(git(tree, ['rev-parse', 'refs/heads/from-child']).trim()).toBe(git(tree, ['rev-parse', 'HEAD']).trim());
    expect(existsSync(join(tmp, 'made', 'README.md'))).toBe(true);
  });

  darwinIt('worktree git: a commit lands in a linked worktree while its hooks and config stay denied', () => {
    const world = stubWorld();
    const repo = committedRepo();
    const tree = join(world.root, 'tree');
    git(repo, ['worktree', 'add', '-q', tree]);
    const confinement = gitConfinement(tree);
    // A linked worktree keeps its own git folder and writes objects into the shared one.
    expect(confinement.roots).toHaveLength(2);
    const common = confinement.roots.find((root) => root.endsWith('.git')) as string;
    expect(confinement.protectedPaths).toContain(join(common, 'hooks'));
    expect(confinement.protectedPaths).toContain(join(common, 'config'));
    const configBefore = readFileSync(join(common, 'config'), 'utf8');

    const stubPath = stub(
      world,
      'git-commit',
      [
        'echo from-the-child > note.txt',
        'git add -A && git commit -q -m "stub commit" && echo commit-ok',
        'echo planted > "$COMMON/hooks/plant.sh" && echo hook-ok',
        'echo planted >> "$COMMON/config" && echo config-ok',
      ].join('\n'),
    );
    const wrapped = wrapCommand({ command: stubPath, args: [] }, checkoutProfile(tree));
    const run = spawnSync(wrapped.command, wrapped.args, {
      cwd: tree,
      env: { ...world.env, ...GIT_IDENTITY, COMMON: common },
      encoding: 'utf8',
    });

    expect(run.stdout, run.stderr).toContain('commit-ok');
    expect(run.stdout).not.toContain('hook-ok');
    expect(run.stdout).not.toContain('config-ok');
    expect(run.stderr).toContain('Operation not permitted');
    expect(git(tree, ['log', '-1', '--format=%s']).trim()).toBe('stub commit');
    expect(existsSync(join(common, 'hooks', 'plant.sh'))).toBe(false);
    expect(readFileSync(join(common, 'config'), 'utf8')).toBe(configBefore);
  });

  darwinIt('worktree git: a shared checkout commits while .git/hooks and .git/config stay denied', () => {
    const world = stubWorld();
    const repo = committedRepo();
    const configBefore = readFileSync(join(repo, '.git', 'config'), 'utf8');

    const stubPath = stub(
      world,
      'git-commit',
      [
        'echo from-the-child > shared.txt',
        'git add -A && git commit -q -m "shared commit" && echo commit-ok',
        'echo planted > .git/hooks/plant.sh && echo hook-ok',
        'echo planted >> .git/config && echo config-ok',
      ].join('\n'),
    );
    const wrapped = wrapCommand({ command: stubPath, args: [] }, checkoutProfile(repo));
    const run = spawnSync(wrapped.command, wrapped.args, {
      cwd: repo,
      env: { ...world.env, ...GIT_IDENTITY },
      encoding: 'utf8',
    });

    expect(run.stdout, run.stderr).toContain('commit-ok');
    expect(run.stdout).not.toContain('hook-ok');
    expect(run.stdout).not.toContain('config-ok');
    expect(run.stderr).toContain('Operation not permitted');
    expect(git(repo, ['log', '-1', '--format=%s']).trim()).toBe('shared commit');
    expect(existsSync(join(repo, '.git', 'hooks', 'plant.sh'))).toBe(false);
    expect(readFileSync(join(repo, '.git', 'config'), 'utf8')).toBe(configBefore);
  });
});

// ───────────────────────────────────────────────────────────────────
// TIMING
// ───────────────────────────────────────────────────────────────────

describe('timing', () => {
  stressIt('builds a profile and wraps the command in under 10 ms per dispatch, measured over 100 calls', () => {
    const world = stubWorld();
    const cwd = join(world.root, 'work');
    const lineage = join(world.root, 'lineage');
    for (const folder of [cwd, lineage]) mkdirSync(folder);
    const built = { command: '/bin/sh', args: ['-c', 'true'], cwd, env: { KIND: 'cli-pi' } };

    const started = performance.now();
    let lastProfile = '';
    for (let call = 0; call < 100; call += 1) {
      const profile = buildSeatbeltProfile({ roots: [cwd, lineage, world.env.TMPDIR as string] });
      if (!profile.ok) throw new Error(`${profile.reason}: ${profile.detail ?? ''}`);
      lastProfile = profile.value;
      wrapCommand(built, profile.value);
    }
    const perDispatchMs = (performance.now() - started) / 100;

    expect(lastProfile).toContain('(deny file-write*)');
    expect(perDispatchMs).toBeLessThan(10);
  });
});

// ───────────────────────────────────────────────────────────────────
// REFUSAL NAMES
// ───────────────────────────────────────────────────────────────────

describe('refusal names', () => {
  it('names each refusal a run record carries, so a person reading a record can act on it', () => {
    expect([SEATBELT_ROOT_MISSING, SEATBELT_UNAVAILABLE, SEATBELT_NESTED]).toEqual([
      'seatbelt-root-missing',
      'seatbelt-unavailable',
      'seatbelt-nested',
    ]);
  });
});
