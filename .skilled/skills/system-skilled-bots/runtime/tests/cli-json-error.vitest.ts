// ───────────────────────────────────────────────────────────────────
// MODULE: CLI JSON Refusal Tests
// ───────────────────────────────────────────────────────────────────
//
// A refusal under --json is one object on stderr and no prose line, so a
// script reads the reason the prose form names. The class comes from the
// runner's refusal taxonomy, and a reason the taxonomy does not hold has none.
// A usage error under --json is one object on stdout, and an error nothing
// caught exits with the internal-error code rather than a run failure's 1.

import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { EXIT_CODES, REFUSAL_CAUSES } from '../lib/runner.js';
import { BOTS_CLI, botWorld, runCli } from './runner-support.js';
import { cleanupTemp } from './support.js';

afterEach(cleanupTemp);

/** The one object a refusal writes to stderr under --json. */
interface RefusalObject {
  version: number;
  reason: string;
  class: string | null;
  detail: string | null;
}

/** The reason a prose refusal names: the text between `bots: ` and the next colon. */
function proseReason(stderr: string): string {
  const first = stderr.split('\n')[0] ?? '';
  return first.slice('bots: '.length).split(':')[0] ?? '';
}

/** The object a refusal wrote, after checking stderr holds exactly one line. */
function refusalObject(stderr: string, where: string): RefusalObject {
  const lines = stderr.trim().split('\n');
  expect(lines, where).toHaveLength(1);
  return JSON.parse(lines[0] ?? '') as RefusalObject;
}

describe('IO-26 json refusal object', () => {
  it('names the reason and its class for a repository with no identity', () => {
    const world = botWorld();
    // An empty config declares no identity, and the temp checkout has no origin remote to fall back on.
    writeFileSync(join(world.checkoutRoot, 'bots', 'config.json'), '{}\n');

    for (const verb of ['routines', 'inbox']) {
      const prose = runCli(world, [verb]);
      const json = runCli(world, [verb, '--json']);
      const reason = proseReason(prose.stderr);

      expect(prose.status, verb).toBe(4);
      expect(json.status, verb).toBe(prose.status);
      expect(reason, verb).toBe('identity-unknown');
      expect(json.stdout, verb).toBe('');

      const object = refusalObject(json.stderr, verb);
      expect(object.reason, verb).toBe(reason);
      expect(object.class, verb).toBe(REFUSAL_CAUSES['identity-unknown'].class);
      expect(object.version, verb).toBe(1);
    }
  }, 60_000);

  it('gives a reason outside the taxonomy a null class', () => {
    const world = botWorld();
    // A config that does not parse is refused before any identity is resolved.
    writeFileSync(join(world.checkoutRoot, 'bots', 'config.json'), '{bad\n');

    const prose = runCli(world, ['status']);
    const json = runCli(world, ['status', '--json']);
    const reason = proseReason(prose.stderr);

    expect(json.status).toBe(prose.status);
    expect(prose.status).toBe(4);

    const object = refusalObject(json.stderr, 'status');
    expect(object.reason).toBe(reason);
    expect(Object.prototype.hasOwnProperty.call(REFUSAL_CAUSES, object.reason)).toBe(false);
    expect(object.class).toBeNull();
  }, 60_000);

  it('writes the object for activity', () => {
    const world = botWorld();
    // A config that does not parse is refused before the activity index is read.
    writeFileSync(join(world.checkoutRoot, 'bots', 'config.json'), '{bad\n');

    const prose = runCli(world, ['activity']);
    const json = runCli(world, ['activity', '--json']);
    const reason = proseReason(prose.stderr);

    expect(prose.status).toBe(4);
    expect(json.status).toBe(prose.status);
    expect(reason).toBe('config-invalid');
    expect(json.stdout).toBe('');

    const object = refusalObject(json.stderr, 'activity');
    expect(object.reason).toBe(reason);
    expect(object.class).toBeNull();
  }, 60_000);

  it('writes the object for channel list', () => {
    const world = botWorld();
    // An empty config declares no identity, and the temp checkout has no origin remote to fall back on.
    writeFileSync(join(world.checkoutRoot, 'bots', 'config.json'), '{}\n');

    const prose = runCli(world, ['channel', 'list']);
    const json = runCli(world, ['channel', 'list', '--json']);
    const reason = proseReason(prose.stderr);

    expect(prose.status).toBe(4);
    expect(json.status).toBe(prose.status);
    expect(reason).toBe('identity-unknown');
    expect(json.stdout).toBe('');

    const object = refusalObject(json.stderr, 'channel list');
    expect(object.reason).toBe(reason);
    expect(object.class).toBe(REFUSAL_CAUSES['identity-unknown'].class);
  }, 60_000);

  it('writes the object for a chat transcript', () => {
    const world = botWorld();

    const prose = runCli(world, ['chat', 'nobody', '--transcript']);
    const json = runCli(world, ['chat', 'nobody', '--transcript', '--json']);
    const reason = proseReason(prose.stderr);

    expect(prose.status).toBe(4);
    expect(json.status).toBe(prose.status);
    expect(reason).toBe('bot-unknown');
    expect(json.stdout).toBe('');

    const object = refusalObject(json.stderr, 'chat transcript');
    expect(object.reason).toBe(reason);
    expect(object.class).toBeNull();
  }, 60_000);
});

/** The one object a usage error writes to stdout under --json. */
interface UsageObject {
  version: number;
  ok: boolean;
  refusal: string;
  detail: string | null;
}

/** Run the CLI with no repository flags, the way a script types a call it got wrong. */
function bare(args: string[]): { status: number | null; stdout: string; stderr: string } {
  const run = spawnSync(process.execPath, [BOTS_CLI, ...args], { encoding: 'utf8', timeout: 60_000 });
  return { status: run.status, stdout: run.stdout, stderr: run.stderr };
}

/** The object a usage error wrote, after checking stdout holds exactly one line and stderr none. */
function usageObject(run: { stdout: string; stderr: string }, where: string): UsageObject {
  const lines = run.stdout.trim().split('\n');
  expect(lines, where).toHaveLength(1);
  expect(run.stderr, where).toBe('');
  return JSON.parse(lines[0] ?? '') as UsageObject;
}

describe('a usage error under --json', () => {
  it('prints one usage refusal object on stdout and exits 2', () => {
    const run = bare(['inbox', '--json', '--bogus']);
    expect(run.status).toBe(2);
    expect(usageObject(run, 'inbox --json --bogus')).toEqual({ version: 1, ok: false, refusal: 'usage', detail: 'unknown option: <value>' });
  });

  it('keeps the prose and the short help without --json', () => {
    const run = bare(['inbox', '--bogus']);
    expect(run.status).toBe(2);
    expect(run.stdout).toBe('');
    expect(run.stderr.split('\n')[0]).toBe('bots: unknown option: --bogus');
    expect(run.stderr).toContain('bots help all lists every verb');
  });

  it('answers bare --json with a usage object instead of the screen or the list', () => {
    const run = bare(['--json']);
    expect(run.status).toBe(2);
    expect(usageObject(run, '--json').detail).toBe('no verb given');
  });

  it('reports the first unknown option when every option is wrong, and a parse refusal after the verb', () => {
    const many = bare(['inbox', '--nope', '--json', '--worse', '--worst']);
    expect(many.status).toBe(2);
    expect(usageObject(many, 'every option wrong').detail).toBe('unknown option: <value>');
    const late = bare(['run', 'one', 'zzq-stray', '--json']);
    expect(late.status).toBe(2);
    expect(usageObject(late, 'run one zzq-stray').detail).toBe('unexpected argument: <value>');
  });

  it('never echoes a typed value, only words the help names', () => {
    // A value with a digit, a word shaped like an option and a dash-joined passphrase each stand in
    // for a secret pasted into the wrong place.
    for (const secret of ['FAKE_s3cret_VALUE_0000', 'hunter-two', 'correct-horse-battery-staple']) {
      const cases = [
        ['inbox', '--json', `--token=${secret}`],
        ['inbox', '--json', `--${secret}`],
        ['run', 'one', secret, '--json'],
        [secret, '--json'],
        ['inbox', '--json', '--with', secret],
        ['inbox', '--json', '--with', `status,${secret}`],
        ['channel', secret, '--json'],
        ['help', secret, '--json'],
      ];
      for (const argv of cases) {
        const run = bare(argv);
        expect(run.status, argv.join(' ')).toBe(2);
        const object = usageObject(run, argv.join(' '));
        expect(object.refusal, argv.join(' ')).toBe('usage');
        expect(JSON.stringify(object), argv.join(' ')).not.toContain(secret);
      }
    }
    const world = botWorld();
    const unregister = runCli(world, ['status', '--unregister', 'hunter-two', '--json']);
    expect(unregister.status).toBe(2);
    expect(usageObject(unregister, 'status --unregister').detail).toBe('--unregister takes owner/name: <value>');
    expect(usageObject(bare(['inbox', '--json', '--token=hunter-two']), 'named').detail).toBe('unknown option: --token=<value>');
    // A word the help itself uses is echoed, so a mistake stays readable.
    expect(usageObject(bare(['schedule', 'install', 'x', '--json']), 'help words').detail).toBe('schedule install takes no --json');
    expect(usageObject(bare(['inbox', '--json', '--with', 'status,runs']), 'help words').detail).toBe('--with names status, activity or routines: runs');
  }, 120_000);
});

describe('an internal error', () => {
  it('exits with the internal-error code and one stderr line, not the run failure code', () => {
    const world = botWorld();
    // A state root that is a file cannot hold the status index, and nothing catches the mkdir error.
    const stateFile = join(world.home, 'state-file');
    writeFileSync(stateFile, '');
    const crashed = runCli({ ...world, env: { ...world.env, SKILLED_BOTS_STATE_ROOT: stateFile } }, ['status', '--json']);
    expect(crashed.status).toBe(70);
    expect(crashed.status).not.toBe(EXIT_CODES.runFailure);
    expect(crashed.stderr.trimEnd().split('\n')).toHaveLength(1);
    expect(crashed.stderr).toMatch(/^bots: ENOTDIR/);
  }, 60_000);

  it('exits 70 with one stderr line for a throw in a callback and for a rejection nobody awaits', () => {
    for (const [fixture, line] of [['throw-in-timer.cjs', 'bots: thrown in a timer'], ['reject-in-timer.cjs', 'bots: rejected in a timer']]) {
      // The fixture is preloaded, so it fails from a timer once main is running and outside its promise.
      const preload = join(import.meta.dirname, 'fixtures', fixture);
      const run = spawnSync(process.execPath, [BOTS_CLI, 'help'], { encoding: 'utf8', timeout: 60_000, env: { ...process.env, NODE_OPTIONS: `--require ${preload}` } });
      expect(run.status, fixture).toBe(70);
      expect(run.stderr.trimEnd().split('\n'), fixture).toEqual([line]);
    }
  }, 60_000);

  it('is named in the exit table help all prints', () => {
    const run = bare(['help', 'all']);
    expect(run.status).toBe(0);
    expect(run.stdout).toMatch(/^exit codes: .*1 run failure.*, 70 internal error$/m);
  });
});
