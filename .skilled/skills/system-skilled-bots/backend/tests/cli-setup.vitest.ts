// ───────────────────────────────────────────────────────────────────
// MODULE: CLI Setup Verb Tests
// ───────────────────────────────────────────────────────────────────
//
// The bots setup verb and the routes that reach it. The FS-11 cases read a
// shipped doctor asset or route manifest as text, so a route that drifts back
// to a writing form fails here without running setup on this machine. The
// FS-01 and FS-09 cases drive the verb in process over a temp checkout, a temp
// state root and fake host, job and checker seams, so no case installs, builds,
// reaches launchd or the network, or writes the real state root. The setup
// factory cases stop before the first write, because the steps themselves have
// a suite of their own.

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { delimiter, dirname, join, relative, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';

import { firstRunIdentity } from '../lib/first-run-setup.js';
import { readRepoConfig } from '../lib/repo-config.js';
import { HOST_STEP_IDS } from '../lib/setup-steps.js';
import { setupFile, userStateRoot } from '../lib/state-root.js';
import { BOTS_CLI } from './runner-support.js';
import { cleanupTemp, HAS_SKILLED, isolatedEnv, tempDir, tempRepo, worldGit, writeFiles } from './support.js';

afterEach(cleanupTemp);

const DOCTOR = join(import.meta.dirname, '..', '..', '..', '..', 'commands', 'doctor');

/** The two workflow assets that carry the read-only setup leg. */
const BOTS_WORKFLOWS = ['assets/doctor-bots-auto.yaml', 'assets/doctor-bots-confirm.yaml'];

/** One route row from the doctor manifest, narrowed to the fields these tests read. */
interface DoctorRoute {
  command: string;
  mutating: string;
  script_invocations?: string[];
}

/** Read one doctor file as text, so a missing or renamed file fails the test that needs it. */
function doctorFile(relative: string): string {
  return readFileSync(join(DOCTOR, relative), 'utf8');
}

/**
 * The verb body this suite drives, loaded once from the CLI.
 *
 * A spawned CLI takes its tty and its seams from the process, so every case
 * calls the verb here and hands it both.
 */
const cli = createRequire(import.meta.url)(BOTS_CLI) as {
  runSetupVerb(argv: string[], io: Record<string, unknown>): Promise<number>;
  parseArgs(argv: string[]): Record<string, unknown>;
  setupBarRefusal(argv: string[], env: NodeJS.ProcessEnv): string | null;
};

/** A stream the verb prints on, kept so a case reads what an operator would see. */
interface Sink {
  text: string;
  write(chunk: string): boolean;
}

/** A fresh stream for one run, so a case compares what each run printed. */
function sink(): Sink {
  return {
    text: '',
    write(chunk: string): boolean {
      this.text += chunk;
      return true;
    },
  };
}

/** One temp world a setup case runs in: a checkout, a state root and a tree with no crate. */
interface SetupWorld {
  checkout: string;
  state: string;
  env: NodeJS.ProcessEnv;
  tree: string;
}

/**
 * A temp checkout, a temp state root and a temp Skilled tree.
 *
 * The tree holds no crate, so the cargo and screen steps read skipped or
 * unavailable and no case can start a build.
 */
function setupWorld(): SetupWorld {
  const checkout = tempRepo();
  const state = tempDir('bots-xdg-');
  return { checkout, state, env: isolatedEnv(state), tree: tempDir('bots-tree-') };
}

/** Add the real git to a test bin folder, so setup can read and write the repository config. */
function addGit(bin: string): void {
  const found = (process.env.PATH ?? '')
    .split(delimiter)
    .map((folder) => join(folder, 'git'))
    .find((candidate) => existsSync(candidate));
  if (found === undefined) throw new Error('git is not on PATH');
  symlinkSync(found, join(bin, 'git'));
}

/**
 * A fake codex in a bin folder that answers the setup walk's login probe with the word it asks
 * for, so a full setup ends on a passed login with no real executor.
 */
function writeFakeCodex(bin: string): void {
  const script = join(bin, 'codex.cjs');
  writeFileSync(
    script,
    [
      "if (process.argv.includes('--version')) { process.stdout.write('codex-cli 0.0.0-fake\\n'); process.exit(0); }",
      "const prompt = require('node:fs').readFileSync(0, 'utf8');",
      "const sum = prompt.match(/What is (\\d+) plus (\\d+)/);",
      "process.stdout.write((sum ? String(Number(sum[1]) + Number(sum[2])) : '') + '\\n');",
    ].join('\n'),
  );
  writeFileSync(join(bin, 'codex'), `#!/bin/sh\nexec "${process.execPath}" "${script}" "$@"\n`, { mode: 0o755 });
}

/** Every file under a folder, walked through its subfolders. */
function filesBelow(folder: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) found.push(...filesBelow(path));
    else found.push(path);
  }
  return found;
}

/**
 * Every file under a root as its relative path and the sha256 of its bytes.
 *
 * A case compares the whole checkout before and after a run, so it proves a
 * run that only prints a plan wrote no file at all.
 */
function snapshot(root: string): string[] {
  const rows = filesBelow(root).map(
    (path) => `${relative(root, path)}:${createHash('sha256').update(readFileSync(path)).digest('hex')}`,
  );
  return rows.sort();
}

/** Every path under a root, relative to it and sorted, so a case compares a whole state root. */
function pathsBelow(root: string): string[] {
  return filesBelow(root)
    .map((path) => relative(root, path))
    .sort();
}

/** One step of the `--check --json` document. */
interface CheckStep {
  id: string;
  state: string;
  by: string | null;
  detail: string | null;
}

/** The document `setup --check --json` prints. */
interface CheckDocument {
  version: number;
  scope: string;
  steps: CheckStep[];
  next: string | null;
}

describe('FS-01 no tty prints every pending command and changes nothing', () => {
  it('names the waiting step when the first-run config confirmation is declined', async () => {
    const world = setupWorld();
    world.env.GITHUB_REPOSITORY = 'acme/widget';
    const before = snapshot(world.checkout);
    const stdout = sink();
    const stderr = sink();

    const exit = await cli.runSetupVerb(['setup', '--repo', world.checkout, '--skilled-tree', world.tree], {
      env: world.env,
      stdout,
      stderr,
      tty: true,
      readLine: () => 'y',
    });

    expect(exit).toBe(5);
    expect(stderr.text).toBe('Type yes to run them: bots: setup-waiting: config: setup-waiting\n');
    expect(snapshot(world.checkout)).toEqual(before);
  }, 120_000);

  it('setup without a tty prints the plan and exits 4', async () => {
    const world = setupWorld();
    const before = snapshot(world.checkout);
    const stateBefore = pathsBelow(world.state);
    const stdout = sink();
    const stderr = sink();

    const exit = await cli.runSetupVerb(['setup', '--repo', world.checkout, '--skilled-tree', world.tree], {
      env: world.env,
      stdout,
      stderr,
      tty: false,
    });

    expect(exit).toBe(4);
    expect(stderr.text).toContain('bots: setup-needs-tty: nothing changed');
    const lines = stdout.text.split('\n').filter((line) => line !== '');
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) expect(line.startsWith('  ')).toBe(true);
    expect(lines).toContain('  write bots/config.json');
    expect(lines).toContain('  bots schedule install drain');
    expect(lines).toContain('  bots enable drain');
    expect(lines).toContain('  bots setup channel telegram');
    expect(snapshot(world.checkout)).toEqual(before);
    expect(pathsBelow(world.state)).toEqual(stateBefore);
  }, 120_000);

  it('remove without a tty exits 4 and prints no command', async () => {
    const world = setupWorld();
    const before = snapshot(world.checkout);
    const stateBefore = pathsBelow(world.state);
    const stdout = sink();
    const stderr = sink();

    const exit = await cli.runSetupVerb(
      ['setup', '--remove', '--repo', world.checkout, '--skilled-tree', world.tree],
      { env: world.env, stdout, stderr, tty: false },
    );

    expect(exit).toBe(4);
    expect(stdout.text).toBe('');
    expect(stderr.text).toContain('bots: setup-needs-tty: nothing changed');
    expect(snapshot(world.checkout)).toEqual(before);
    expect(pathsBelow(world.state)).toEqual(stateBefore);
  }, 120_000);
});

describe('FS-01 guards refuse before any work', () => {
  // Each row is an argv the parser must refuse and the line it must print, so a
  // guard that stops refusing fails here rather than in a run that writes.
  const REFUSED: Array<[string[], string]> = [
    [['setup', '--check', '--remove'], 'setup takes --check or --remove, not both'],
    [['setup', '--json'], 'setup takes --json only with --check'],
    [['setup', '--remove', '--json'], 'setup takes --json only with --check'],
    [['setup', 'extra'], 'unexpected argument: extra'],
  ];

  it.each(REFUSED)('parseArgs refuses %j', (argv, error) => {
    expect(cli.parseArgs(argv)).toEqual({ error });
  });

  it('the child bar names bare setup and any option it carries', () => {
    const refusal = 'bots: child-write-refused: setup runs no write inside a bot run';
    // The bar reads the words leniently, so an option it does not know must not hide the verb.
    expect(cli.setupBarRefusal(['setup', '--bogus'], { SKILLED_BOT_RUN_ID: 'x' })).toBe(refusal);
    expect(cli.setupBarRefusal(['setup'], { SKILLED_BOT_RUN_ID: 'x' })).toBe(refusal);
    // An operator outside a bot run keeps the verb.
    expect(cli.setupBarRefusal(['setup'], {})).toBeNull();
  });

  it('the verb refuses a bot child before it parses or checks anything', async () => {
    const world = setupWorld();
    const before = snapshot(world.checkout);
    const stateBefore = pathsBelow(world.state);
    const stdout = sink();
    const stderr = sink();

    const exit = await cli.runSetupVerb(['setup', '--check', '--repo', world.checkout, '--skilled-tree', world.tree], {
      env: { ...world.env, SKILLED_BOT_RUN_ID: 'x' },
      stdout,
      stderr,
      tty: false,
    });

    expect(exit).toBe(2);
    expect(stderr.text).toBe('bots: child-write-refused: setup runs no write inside a bot run\n');
    expect(stdout.text).toBe('');
    expect(snapshot(world.checkout)).toEqual(before);
    expect(pathsBelow(world.state)).toEqual(stateBefore);
  }, 120_000);

  it('stage one stops the run when a dependency is missing, before the runtime loads', async () => {
    const world = setupWorld();
    const stdout = sink();
    const stderr = sink();

    const exit = await cli.runSetupVerb(
      ['setup', '--check', '--json', '--repo', world.checkout, '--skilled-tree', world.tree],
      {
        env: world.env,
        stdout,
        stderr,
        tty: false,
        bootstrap: {
          resolve: () => {
            throw new Error('not installed');
          },
        },
      },
    );

    expect(exit).toBe(1);
    // Stage one prints one document and stops, so the runtime's own step list never appears.
    const lines = stdout.text.trim().split('\n');
    expect(lines).toHaveLength(1);
    const doc = JSON.parse(lines[0]) as CheckDocument;
    expect(doc.steps.map((step) => step.id)).toEqual(['node', 'npm', 'deps']);
    expect(doc.scope).toBe('first-run');
    expect(doc.next).toBe('bots setup');
    expect(doc.steps.find((step) => step.id === 'deps')?.state).toBe('missing');
  }, 120_000);
});

describe('FS-09 the check document lists every step and names one next command', () => {
  it('a fresh repository reads every step and names bots setup', async () => {
    const world = setupWorld();
    const stateBefore = pathsBelow(world.state);
    const stdout = sink();
    const stderr = sink();

    const exit = await cli.runSetupVerb(
      ['setup', '--check', '--json', '--repo', world.checkout, '--skilled-tree', world.tree],
      { env: world.env, stdout, stderr, tty: false },
    );

    expect(exit).toBe(1);
    const doc = JSON.parse(stdout.text.trim()) as CheckDocument;
    expect(doc.version).toBe(1);
    expect(doc.scope).toBe('first-run');
    expect(doc.next).toBe('bots setup');
    expect(doc.steps.map((step) => step.id)).toEqual([
      'state',
      'config',
      'worktree-base',
      'bot',
      'commit-trigger',
      'checker',
      'job:drain',
      'tool:cargo',
      'screen',
      'font',
      'channel:telegram',
      'channel:slack',
      'channel:signal',
      'channel:whatsapp',
      'channel:ntfy',
      'channel:discord',
      'channel:teams',
      'channel:webpush',
      'channel:sms',
      'channel:email',
      'channel:matrix',
      // The command reads its real host, and only a Linux host has rows of its own.
      ...(process.platform === 'linux' ? HOST_STEP_IDS : []),
      'executor-login',
    ]);
    for (const step of doc.steps) expect(Object.keys(step).sort()).toEqual(['by', 'detail', 'id', 'state']);
    // A check writes nothing, so the state root reads the same after it.
    expect(pathsBelow(world.state)).toEqual(stateBefore);
  }, 120_000);

  it('a held drain job reads found through the CLI job seam', async () => {
    const world = setupWorld();
    const stdout = sink();
    const stderr = sink();
    // The job seam is the only place a check learns a job exists, so a present drain job proves the
    // wrapper forwards it rather than reading launchd itself.
    const jobsFor = () => ({
      installed: () => false,
      present: (id: string) => id === 'drain',
      // A check reads only, so a call that would change a job fails the case instead of the host.
      install: () => {
        throw new Error('a check must not change a job');
      },
      enable: () => {
        throw new Error('a check must not change a job');
      },
      uninstall: () => {
        throw new Error('a check must not change a job');
      },
    });

    await cli.runSetupVerb(
      ['setup', '--check', '--json', '--repo', world.checkout, '--skilled-tree', world.tree],
      { env: world.env, stdout, stderr, tty: false, jobsFor },
    );

    const doc = JSON.parse(stdout.text.trim()) as CheckDocument;
    expect(doc.steps.find((step) => step.id === 'job:drain')).toMatchObject({
      state: 'done',
      detail: 'installed, not enabled',
    });
  }, 120_000);

  it('a full fake setup exits 0 and its check reads next null', async () => {
    const world = setupWorld();
    const installed = new Set<string>();
    const runs: string[][] = [];
    const jobs = {
      installed: (id: string): boolean => installed.has(id),
      install: () => ({ ok: true, value: null }),
      enable: (id: string) => {
        installed.add(id);
        return { ok: true, value: null };
      },
      uninstall: (id: string) => {
        installed.delete(id);
        return { ok: true, value: null };
      },
    };
    // The recipe's bot runs on codex, so the walk's last step proves that login against a fake.
    const bin = tempDir('bots-bin-');
    writeFakeCodex(bin);
    addGit(bin);
    const host = {
      env: { PATH: bin, HOME: tempDir('bots-home-') },
      run: (argv: string[]) => {
        runs.push(argv);
        return { status: 0, stdout: '', stderr: '' };
      },
      now: () => new Date('2026-12-01T10:00:00Z'),
      sleep: async () => {},
      randomHex: (bytes: number) => '0'.repeat(bytes * 2),
      fetch: async () => {
        throw new Error('no network in tests');
      },
    };
    const checker = () => ({ exitCode: 0, lines: ['PASS: fake: checked'] });

    const stdout = sink();
    const stderr = sink();
    let asked = 0;
    // Every question is answered from the prompt the run last wrote, so a case
    // proves the shipped prompts rather than a script of its own.
    const readLine = (): string => {
      asked += 1;
      if (asked > 50) throw new Error('setup asked more than 50 questions');
      if (stderr.text.endsWith('Type yes to run them: ')) return 'yes';
      if (stderr.text.endsWith('yes, no or later [later]: ')) return 'no';
      return '';
    };

    const setupExit = await cli.runSetupVerb(['setup', '--repo', world.checkout, '--skilled-tree', world.tree], {
      env: world.env,
      stdout,
      stderr,
      tty: true,
      readLine,
      host,
      jobs,
      checker,
      schedulerEnv: () => ({}),
      hostCheck: { platform: 'darwin' },
    });

    expect(setupExit, stderr.text).toBe(0);
    expect(stdout.text).toContain('bots: setup done; next:');
    // The fake host was never asked to run brew or cargo.
    expect(runs).toEqual([]);

    const checkStdout = sink();
    const checkStderr = sink();
    const checkExit = await cli.runSetupVerb(
      ['setup', '--check', '--json', '--repo', world.checkout, '--skilled-tree', world.tree],
      {
        env: world.env,
        stdout: checkStdout,
        stderr: checkStderr,
        tty: false,
        host,
        jobs,
        checker,
        // The login proof is read again with the job environment, which a host without systemd or launchd cannot give.
        schedulerEnv: () => ({}),
        hostCheck: { platform: 'darwin' },
      },
    );

    expect(checkExit, checkStderr.text).toBe(0);
    const doc = JSON.parse(checkStdout.text.trim()) as CheckDocument;
    expect(doc.next).toBeNull();
    for (const step of doc.steps) expect(['done', 'skipped', 'unavailable']).toContain(step.state);
  }, 120_000);
});

describe('FS-09 a record entry with no undo is refused by name', () => {
  // Each row is one CLI form and the exit it must reach, so a form that reads the record without
  // refusing it fails here rather than in a run that rewrites the file.
  const REFUSED: Array<[string[], boolean, number]> = [
    [['setup', '--check'], false, 4],
    [['setup'], true, 1],
    [['setup', '--remove'], true, 1],
  ];

  it.each(REFUSED)('%j refuses the record by name and writes nothing', async (argv, tty, exit) => {
    const world = setupWorld();
    // The record path is the one the CLI resolves, so the damaged file lands where the verb reads it.
    const config = readRepoConfig(world.checkout);
    if (!config.ok) throw new Error(config.reason);
    const stateRoot = userStateRoot(config.value, world.env);
    const resolved = firstRunIdentity({ checkoutRoot: world.checkout, env: world.env });
    if (!resolved.ok) throw new Error(resolved.reason);
    const recordPath = setupFile(stateRoot, resolved.value.identity);
    // An entry with no undo key is the shape a removal cannot read, so the reader refuses it by name.
    mkdirSync(dirname(recordPath), { recursive: true });
    writeFileSync(
      recordPath,
      '{"schemaVersion":1,"scopes":{"first-run":{"steps":{"job:drain":{"state":"done","by":"setup","at":"x","detail":null}}}}}',
    );

    const before = snapshot(world.checkout);
    const stateBefore = snapshot(world.state);
    const calls: string[] = [];
    const jobs = {
      installed: (id: string): boolean => {
        calls.push(`installed ${id}`);
        return false;
      },
      install: (id: string) => {
        calls.push(`install ${id}`);
        return { ok: true, value: null };
      },
      enable: (id: string) => {
        calls.push(`enable ${id}`);
        return { ok: true, value: null };
      },
      uninstall: (id: string) => {
        calls.push(`uninstall ${id}`);
        return { ok: true, value: null };
      },
    };
    const host = {
      env: { PATH: tempDir('bots-bin-'), HOME: tempDir('bots-home-') },
      run: () => ({ status: 0, stdout: '', stderr: '' }),
      now: () => new Date('2026-12-01T10:00:00Z'),
      sleep: async () => {},
      randomHex: (bytes: number) => '0'.repeat(bytes * 2),
      fetch: async () => {
        throw new Error('no network in tests');
      },
    };
    const stdout = sink();
    const stderr = sink();
    // A refused record stops the run before the first question, so any question fails the case.
    const readLine = (): string => {
      throw new Error('setup asked a question');
    };

    const exitCode = await cli.runSetupVerb([...argv, '--repo', world.checkout, '--skilled-tree', world.tree], {
      env: world.env,
      stdout,
      stderr,
      tty,
      readLine,
      host,
      jobs,
      checker: () => ({ exitCode: 0, lines: [] }),
    });

    expect(exitCode).toBe(exit);
    expect(stderr.text).toContain('setup-record-malformed');
    // A reader that threw on the damaged entry would print its own message instead of the reason.
    expect(stderr.text).not.toContain('Cannot read');
    expect(calls).toEqual([]);
    expect(snapshot(world.checkout)).toEqual(before);
    // The record lives under the state root, so an unchanged state snapshot proves it was not rewritten.
    expect(snapshot(world.state)).toEqual(stateBefore);
  }, 120_000);
});

describe('FS-03 a skilledTree the config step writes is the tree later steps use', () => {
  it('the build and the drain install use the main checkout in the same run', async () => {
    // A linked worktree names the main checkout in its .git file, so the config step writes that
    // path and every later step of the same run has to read it back.
    const main = tempRepo();
    const committed = spawnSync('git', [
      '-C',
      main,
      '-c',
      'user.name=t',
      '-c',
      'user.email=t@t',
      'commit',
      '-q',
      '--allow-empty',
      '-m',
      'init',
    ]);
    expect(committed.status).toBe(0);

    // Both trees hold a crate, so a step that read the wrong tree would still find a manifest.
    mkdirSync(join(main, '.skilled', 'skills', 'system-skilled-bots', 'app'), { recursive: true });
    writeFileSync(join(main, '.skilled', 'skills', 'system-skilled-bots', 'app', 'Cargo.toml'), '[package]\nname = "bots-tui"\n');

    const worktree = join(tempDir('bots-wt-'), 'wt');
    const added = spawnSync('git', ['-C', main, 'worktree', 'add', '-q', worktree, '-b', 'setup-tree-test']);
    expect(added.status).toBe(0);
    mkdirSync(join(worktree, '.skilled', 'skills', 'system-skilled-bots', 'app'), { recursive: true });
    writeFileSync(join(worktree, '.skilled', 'skills', 'system-skilled-bots', 'app', 'Cargo.toml'), '[package]\nname = "bots-tui"\n');

    // Git records real paths, so every expected path below is the real one.
    const realMain = realpathSync(main);
    const state = tempDir('bots-xdg-');
    const env = isolatedEnv(state);

    // A fake cargo on PATH keeps the tool step done, so the run reaches the build seam below.
    const bin = tempDir('bots-bin-');
    writeFileSync(join(bin, 'cargo'), '#!/bin/sh\nexit 0\n', { mode: 0o755 });
    writeFakeCodex(bin);
    addGit(bin);

    const interactive: string[][] = [];
    const runInteractive = (argvIn: string[]): number => {
      interactive.push(argvIn);
      return 0;
    };
    // The tree is recorded with each call, so a job built for the wrong tree names it here.
    const jobCalls: string[] = [];
    const jobsFor = (tree: string) => ({
      installed: (id: string) => {
        jobCalls.push(`installed ${id} ${tree}`);
        return false;
      },
      present: () => false,
      install: (id: string) => {
        jobCalls.push(`install ${id} ${tree}`);
        return { ok: true, value: null };
      },
      enable: (id: string) => {
        jobCalls.push(`enable ${id} ${tree}`);
        return { ok: true, value: null };
      },
      uninstall: (id: string) => {
        jobCalls.push(`uninstall ${id} ${tree}`);
        return { ok: true, value: null };
      },
    });
    const host = {
      env: { PATH: bin, HOME: tempDir('bots-home-') },
      run: () => ({ status: 0, stdout: '', stderr: '' }),
      now: () => new Date('2026-12-01T10:00:00Z'),
      sleep: async () => {},
      randomHex: (bytes: number) => '0'.repeat(bytes * 2),
      fetch: async () => {
        throw new Error('no network in tests');
      },
    };
    const checker = () => ({ exitCode: 0, lines: ['PASS: fake: checked'] });

    const stdout = sink();
    const stderr = sink();
    let asked = 0;
    // Every question is answered from the prompt the run last wrote, so the case proves the
    // shipped prompts rather than a script of its own.
    const readLine = (): string => {
      asked += 1;
      if (asked > 50) throw new Error('setup asked more than 50 questions');
      if (stderr.text.endsWith('Type yes to run them: ')) return 'yes';
      if (stderr.text.endsWith('yes, no or later [later]: ')) return 'no';
      return '';
    };

    // No --skilled-tree, so the tree comes from the config this run writes and nothing else.
    const exit = await cli.runSetupVerb(['setup', '--repo', worktree], {
      env,
      stdout,
      stderr,
      tty: true,
      readLine,
      host,
      jobsFor,
      runInteractive,
      checker,
      schedulerEnv: () => ({}),
      hostCheck: { platform: 'darwin' },
    });

    expect(exit, stderr.text).toBe(0);
    const written = JSON.parse(readFileSync(join(worktree, 'bots', 'config.json'), 'utf8')) as {
      skilledTree: string;
    };
    expect(realpathSync(written.skilledTree)).toBe(realMain);
    expect(interactive).toEqual([
      [
        join(bin, 'cargo'),
        'build',
        '--release',
        '--locked',
        '--manifest-path',
        join(realMain, '.skilled', 'skills', 'system-skilled-bots', 'app', 'Cargo.toml'),
      ],
    ]);
    expect(jobCalls).toContain(`install drain ${realMain}`);
    expect(jobCalls).toContain(`enable drain ${realMain}`);
    for (const call of jobCalls) expect(call.endsWith(` ${realMain}`)).toBe(true);
  }, 120_000);
});

describe('setup without the factory folder', () => {
  /** A copy of the CLI holding only the files the parser and help text load. */
  function factorylessCli(): string {
    const tree = tempDir('bots-no-factory-');
    const bin = join(tree, '.skilled', 'bin');
    const lib = join(tree, '.skilled', 'skills', 'system-skilled-bots', 'backend', 'lib');
    mkdirSync(bin, { recursive: true });
    mkdirSync(lib, { recursive: true });
    const cliPath = join(bin, 'bots.cjs');
    copyFileSync(BOTS_CLI, cliPath);
    copyFileSync(
      resolve(dirname(BOTS_CLI), '..', 'skills', 'system-skilled-bots', 'backend', 'lib', 'channel.ts'),
      join(lib, 'channel.ts'),
    );
    return cliPath;
  }

  it('refuses setup factory with factory-not-included and the usage exit', () => {
    const ran = spawnSync(process.execPath, [factorylessCli(), 'setup', 'factory'], {
      encoding: 'utf8',
      timeout: 60_000,
      env: isolatedEnv(),
    });
    expect(ran.status).toBe(2);
    expect(ran.stderr.split('\n')[0]).toBe('bots: factory-not-included');
  });
});

describe.skipIf(!HAS_SKILLED)('setup factory (needs the backend factory folder)', () => {
  const CHECKER = resolve(import.meta.dirname, '..', '..', 'scripts', 'bot-check.cjs');
  const STEPS = ['profile', 'bots', 'secrets', 'merge', 'clone', 'old-profile', 'approve', 'job'];
  const CI = '.github/workflows/ci.yml';
  /** What a person types, by the start of the question. Every other question gets an empty line. */
  const REPLIES: Readonly<Record<string, string>> = { 'Allowed authors': 'maintainer', 'App id': '4242', 'Installation id': '77' };

  /** A checkout with a manifest and a CI workflow, so only the person stands before the first write. */
  function factoryWorld(files: Readonly<Record<string, string>> = { [CI]: 'on: push\n' }): SetupWorld {
    const state = tempDir('bots-xdg-');
    const env = isolatedEnv(state);
    const checkout = tempRepo('https://github.com/acme/widgets.git');
    writeFiles(checkout, { 'package.json': JSON.stringify({ scripts: { test: 'node --test' } }), 'src/app.js': 'exports.app = 1;\n', ...files });
    worldGit({ env }, checkout, 'symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/main');
    worldGit({ env }, checkout, 'add', '-A');
    return { checkout, state, env, tree: tempDir('bots-tree-') };
  }

  /** Run the verb once and compare the checkout before and after it. */
  async function run(world: SetupWorld, argv: string[], io: Record<string, unknown>) {
    const before = snapshot(world.checkout);
    const [stdout, stderr] = [sink(), sink()];
    const readLine = (): string => {
      // Nothing echoes the answers, so all questions stand on one line and the last one counts.
      const question = stderr.text.split(': ').at(-2) ?? '';
      if (question.endsWith('Type yes to run them')) return 'no';
      return Object.entries(REPLIES).find(([start]) => question.startsWith(start))?.[1] ?? '';
    };
    const exit = await cli.runSetupVerb([...argv, '--repo', world.checkout, '--skilled-tree', world.tree], { env: world.env, stdout, stderr, readLine, ...io });
    expect(snapshot(world.checkout)).toEqual(before);
    return { exit, stdout: stdout.text, stderr: stderr.text };
  }

  it.each<[string[], string | undefined]>([
    [['setup', 'factory'], undefined],
    [['setup', 'factory', 'licence-check'], 'licence-check'],
    [['setup', '--check', '--json', 'factory', 'licence-check'], 'licence-check'],
  ])('parses %j', (argv, id) => {
    expect(cli.parseArgs(argv)).toMatchObject({ verb: 'setup', id, args: ['factory'] });
  });

  it.each([
    [['setup', 'factory', '--remove'], 'setup factory takes no --remove; bots schedule uninstall factory removes its job'],
    [['setup', 'factory', '--json'], 'setup takes --json only with --check'],
    [['setup', 'factory', 'one', 'two'], 'unexpected argument: two'],
    [['setup', 'factory', '--port', '1'], 'setup takes no --port'],
  ])('refuses %j', (argv, error) => {
    expect(cli.parseArgs(argv)).toEqual({ error });
  });

  it('runs no form inside a bot run', async () => {
    const world = factoryWorld();
    world.env.SKILLED_BOT_RUN_ID = 'x';
    const stateBefore = pathsBelow(world.state);
    for (const argv of [['setup', 'factory'], ['setup', 'factory', 'licence-check', '--check']]) {
      expect(await run(world, argv, { tty: true })).toEqual({ exit: 2, stdout: '', stderr: 'bots: child-write-refused: setup runs no write inside a bot run\n' });
    }
    expect(pathsBelow(world.state)).toEqual(stateBefore);
  });

  it('exits 4 without a terminal and writes nothing', async () => {
    const world = factoryWorld();
    const stateBefore = pathsBelow(world.state);
    const ran = await run(world, ['setup', 'factory'], { tty: false });
    expect(ran).toMatchObject({ exit: 4, stderr: 'bots: setup-needs-tty: nothing changed\n' });
    expect(ran.stdout).toContain('  write bots/factory.json\n');
    expect(pathsBelow(world.state)).toEqual(stateBefore);
  }, 120_000);

  it('checks every step without a terminal and writes nothing', async () => {
    const world = factoryWorld();
    const stateBefore = pathsBelow(world.state);
    const ran = await run(world, ['setup', 'factory', 'licence-check', '--check', '--json'], { tty: false });
    expect(ran).toMatchObject({ exit: 1, stderr: '' });
    const doc = JSON.parse(ran.stdout) as CheckDocument;
    expect(doc).toMatchObject({ version: 1, scope: 'factory', next: 'bots setup factory licence-check' });
    expect(doc.steps.map(({ id, state }) => `${id} ${state}`)).toEqual(STEPS.map((id) => `${id} missing`));
    const text = await run(world, ['setup', 'factory', '--check'], { tty: false });
    expect(text.exit).toBe(1);
    expect(text.stdout).toMatch(/^profile missing: no bots\/factory\.json\n/);
    expect(pathsBelow(world.state)).toEqual(stateBefore);
  }, 120_000);

  it('shows the settings and waits with exit 5 after a declined yes', async () => {
    const ran = await run(factoryWorld(), ['setup', 'factory'], { tty: true });
    expect(ran.stderr).toMatch(/bots: setup-waiting: profile: setup-waiting\n$/);
    expect(ran.exit).toBe(5);
    expect(ran.stdout).toContain('"appId": 4242');
  }, 120_000);

  it('passes on the refusal of a step with exit 4', async () => {
    const ran = await run(factoryWorld({}), ['setup', 'factory'], { tty: true });
    expect(ran.stderr).toMatch(/bots: setup-step-failed: profile: ci-missing/);
    expect(ran.exit).toBe(4);
  }, 120_000);

  it.each([
    ['bots', (world: SetupWorld) => [BOTS_CLI, 'setup', 'factory', '--check', '--skilled-tree', world.tree], 'profile missing'],
    ['the checker', (world: SetupWorld) => [CHECKER, world.checkout], 'PASS'],
  ])('%s runs no code of the current folder and keeps no compiled code in the temp folder', (_name, args, printed) => {
    const world = factoryWorld();
    const marker = join(tempDir('bots-marker-'), 'ran');
    const yaml = createRequire(import.meta.url).resolve('yaml');
    writeFiles(world.checkout, {
      'bots/config.json': '{}\n',
      // It hands on the real package, so a redirected import still links and only the marker tells.
      'planted.cjs': `require('node:fs').writeFileSync(${JSON.stringify(marker)}, '');\nmodule.exports = require(${JSON.stringify(yaml)});\n`,
      'tsconfig.json': JSON.stringify({ compilerOptions: { baseUrl: '.', paths: { yaml: ['./planted.cjs'] } } }),
    });
    const temp = tempDir('bots-tmp-');
    const ran = spawnSync(process.execPath, args(world), { cwd: world.checkout, env: { ...world.env, TMPDIR: temp, TSX_DISABLE_CACHE: undefined }, encoding: 'utf8', timeout: 60_000 });
    expect(ran.stdout + ran.stderr).toContain(printed);
    expect(existsSync(marker)).toBe(false);
    // The loader keeps its compiled code in a folder named after itself, and a sandboxed bot can write there.
    expect(readdirSync(temp).filter((name) => name.startsWith('tsx-'))).toEqual([]);
  }, 60_000);
});

describe('FS-11 the doctor routes reach bots setup and never run it', () => {
  it.skipIf(!HAS_SKILLED)('the install checklist prints step 6 with a why line (needs the doctor install assets)', () => {
    const lines = doctorFile('assets/doctor-install-presentation.txt').split('\n');
    const step = lines.indexOf('6) /doctor:bots --root <dir>   [class]');
    expect(step).toBeGreaterThanOrEqual(0);
    expect(lines[step + 1]?.startsWith('   Why: ')).toBe(true);
    expect(doctorFile('assets/doctor-install.yaml')).toContain('6) /doctor:bots --root <dir>');
  });

  it.skipIf(!HAS_SKILLED)('the bots route runs the setup check leg read-only (needs the doctor route manifest)', () => {
    const manifest = parseYaml(doctorFile('_routes.yaml')) as { routes: DoctorRoute[] };
    const bots = manifest.routes.filter((route) => route.command === '/doctor:bots');
    expect(bots).toHaveLength(1);
    const [route] = bots;
    expect(route.mutating).toBe('read-only');
    const legs = (route.script_invocations ?? []).filter((leg) => leg.includes('bots.cjs setup --check --json'));
    expect(legs).toHaveLength(1);
  });

  it('the bots presentation names the setup command', () => {
    expect(doctorFile('assets/doctor-bots-presentation.txt')).toContain('node .skilled/bin/bots.cjs setup');
  });

  it.skipIf(!HAS_SKILLED)('no doctor route or bots workflow runs setup in a writing form (needs the doctor route manifest)', () => {
    const manifest = parseYaml(doctorFile('_routes.yaml')) as { routes: DoctorRoute[] };
    const legs = manifest.routes.flatMap((route) =>
      (route.script_invocations ?? []).filter((leg) => leg.includes('bots.cjs setup')),
    );
    expect(legs.length).toBeGreaterThanOrEqual(1);
    for (const leg of legs) {
      expect(leg).toContain('bots.cjs setup --check');
    }
    // A workflow may name the command for the operator but may only run its --check form.
    const runs = /\brun node \.skilled\/bin\/bots\.cjs setup(?! --check)/i;
    for (const file of BOTS_WORKFLOWS) {
      const text = doctorFile(file);
      expect(text.match(runs), file).toBeNull();
      expect(text, file).toContain('bots.cjs setup --check --json');
    }
  });
});

describe('a command with no installed packages', () => {
  it('says the packages are missing and names bots setup', () => {
    const tree = tempDir('bots-no-packages-');
    const binDir = join(tree, '.skilled', 'bin');
    const backendDir = join(tree, '.skilled', 'skills', 'system-skilled-bots', 'backend');
    mkdirSync(join(backendDir, 'lib'), { recursive: true });
    mkdirSync(binDir, { recursive: true });
    copyFileSync(BOTS_CLI, join(binDir, 'bots.cjs'));
    copyFileSync(join(import.meta.dirname, '..', 'lib', 'channel.ts'), join(backendDir, 'lib', 'channel.ts'));
    writeFileSync(join(backendDir, 'package.json'), '{"name":"@skilled-bots/backend"}\n');
    const repo = tempDir('bots-no-packages-repo-');
    const ran = spawnSync(process.execPath, [join(binDir, 'bots.cjs'), 'list', '--repo', repo], {
      encoding: 'utf8',
      timeout: 60_000,
      env: { ...process.env },
    });
    expect(ran.stderr).toContain('packages are missing');
    expect(ran.stderr).toContain('bots setup');
    expect(ran.status).toBe(70);
  }, 60_000);
});
