// ───────────────────────────────────────────────────────────────────
// MODULE: CLI Verb Alias Tests
// ───────────────────────────────────────────────────────────────────
//
// The CLI's daily surface is a short help of about ten verbs, and the names it
// replaced keep working. These cases pin the short help and the full one, the
// one stderr line an old name prints and the calls that print none: --json,
// a scheduled fire and every form an installed job or the git hook runs. They
// also pin what bare bots does, and setup channel as the new name of channel
// setup.

import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

import { afterEach, describe, expect, it } from 'vitest';

import { BOTS_CLI, botWorld, runCli } from './runner-support.js';
import { cleanupTemp } from './support.js';

afterEach(cleanupTemp);

const cli = createRequire(import.meta.url)(BOTS_CLI) as {
  VERB_SPECS: Record<string, unknown>;
  USAGE: string;
  SHORT_USAGE: string;
  parseArgs: (argv: string[]) => Record<string, unknown>;
  aliasNotice: (argv: string[], env: NodeJS.ProcessEnv) => string | null;
  bareVerb: (io: { stdinTty: boolean; stdoutTty: boolean }) => 'ui' | 'list';
  setupBarRefusal: (argv: string[], env: NodeJS.ProcessEnv) => string | null;
};

/** The lines of a stream that are an old-name notice. */
function notices(stderr: string): string[] {
  return stderr.split('\n').filter((line) => / is now 'bots /.test(line));
}

/** Run the CLI with no repository flags, the way a person types a bare command. */
function bare(args: string[]): { status: number | null; stdout: string; stderr: string } {
  const run = spawnSync(process.execPath, [BOTS_CLI, ...args], { encoding: 'utf8', timeout: 60_000 });
  return { status: run.status, stdout: run.stdout, stderr: run.stderr };
}

describe('bots short help', () => {
  it('prints the daily verbs in at most 40 lines, and bots help all names every verb', () => {
    const short = bare(['--help']);
    expect(short.status).toBe(0);
    expect(short.stdout.trimEnd().split('\n').length).toBeLessThanOrEqual(40);
    for (const verb of ['list', 'show', 'run', 'stop', 'chat', 'answer', 'schedule', 'setup']) {
      expect(short.stdout, verb).toMatch(new RegExp(`^  ${verb}\\b`, 'm'));
    }
    expect(bare(['help']).stdout).toBe(short.stdout);

    const all = bare(['help', 'all']);
    expect(all.status).toBe(0);
    expect(all.stdout).toBe(`${cli.USAGE}\n`);
    for (const verb of Object.keys(cli.VERB_SPECS)) {
      expect(all.stdout, verb).toMatch(new RegExp(`^  ${verb}\\b`, 'm'));
    }
  });

  it('answers an unknown verb with exit 2 and the short help, not the full list', () => {
    const typo = bare(['teleport']);
    expect(typo.status).toBe(2);
    expect(typo.stderr.split('\n')[0]).toBe('bots: unknown verb: teleport');
    expect(typo.stderr).toContain(cli.SHORT_USAGE);
    expect(typo.stderr).not.toContain('  workflow approve');
    expect(bare(['help', 'me']).status).toBe(2);
  });
});

describe('old verb names', () => {
  it('print one notice on stderr and leave stdout and the exit code as they were', () => {
    const world = botWorld();
    const fired = { ...world, env: { ...world.env, SKILLED_BOTS_SCHEDULED_FIRE: '1' } };
    for (const argv of [['status'], ['activity'], ['routines'], ['inbox'], ['activity', '--explain', 'manual-ok'], ['runs', 'show', 'missing-run']]) {
      const typed = runCli(world, argv);
      const quiet = runCli(fired, argv);
      expect(notices(typed.stderr), argv.join(' ')).toHaveLength(1);
      expect(notices(quiet.stderr), argv.join(' ')).toEqual([]);
      expect(typed.stdout, argv.join(' ')).toBe(quiet.stdout);
      expect(typed.status, argv.join(' ')).toBe(quiet.status);
    }
    expect(notices(runCli(world, ['activity', '--explain', 'manual-ok']).stderr)).toEqual([
      "bots: 'activity --explain' is now 'bots show <bot>'; the old name keeps working",
    ]);
    expect(notices(runCli(world, ['status']).stderr)).toEqual(["bots: 'status' is now 'bots list'; the old name keeps working"]);
  }, 180_000);

  it('print nothing under --json, the screen refresh or a current name', () => {
    const world = botWorld();
    for (const argv of [['status', '--json'], ['activity', '--json'], ['routines', '--json'], ['inbox', '--json'], ['inbox', '--json', '--with', 'status,activity,routines'], ['list'], ['runs']]) {
      const run = runCli(world, argv);
      expect(run.status, `${argv.join(' ')}: ${run.stderr}`).toBe(0);
      expect(notices(run.stderr), argv.join(' ')).toEqual([]);
    }
  }, 180_000);

  it('never name a form an installed job or the git hook runs', () => {
    for (const argv of [
      ['run', 'nightly', '--schedule-index', '0'],
      ['drain', '--scheduled'],
      ['channel', 'listen', 'telegram'],
      ['intake', 'listen', 'github', '--port', '47800'],
      ['enqueue', '--git-commit', 'abc1234'],
    ]) {
      expect(cli.parseArgs(argv).error, argv.join(' ')).toBeUndefined();
      expect(cli.aliasNotice(argv, {}), argv.join(' ')).toBeNull();
    }
    expect(cli.aliasNotice(['routines'], { SKILLED_BOTS_SCHEDULED_FIRE: '1' })).toBeNull();
    expect(cli.aliasNotice(['routines'], { SKILLED_BOT_RUN_ID: 'r1' })).toBeNull();
    expect(cli.aliasNotice(['routines'], {})).toBe("bots: 'routines' is now 'bots list'; the old name keeps working");
  });
});

describe('bare bots', () => {
  it('opens the screen only when both ends are a terminal', () => {
    expect(cli.bareVerb({ stdinTty: true, stdoutTty: true })).toBe('ui');
    expect(cli.bareVerb({ stdinTty: true, stdoutTty: false })).toBe('list');
    expect(cli.bareVerb({ stdinTty: false, stdoutTty: true })).toBe('list');
  });

  it('prints bots list when piped, and still needs a verb for any other option', () => {
    const world = botWorld();
    const piped = runCli(world, []);
    const listed = runCli(world, ['list']);
    expect(piped.status, piped.stderr).toBe(0);
    expect(piped.stdout).toBe(listed.stdout);
    expect(cli.parseArgs(['--json'])).toEqual({ error: 'no verb given' });
  }, 120_000);
});

describe('setup channel', () => {
  it('parses as channel setup, takes its options and meets the same bar inside a bot run', () => {
    expect(cli.parseArgs(['setup', 'channel', 'whatsapp', '--check', '--json', '--tunnel', 'quick'])).toEqual(
      cli.parseArgs(['channel', 'setup', 'whatsapp', '--check', '--json', '--tunnel', 'quick']),
    );
    expect(cli.parseArgs(['setup', 'channel', 'telegram', '--port', '1'])).toEqual({ error: 'setup channel takes no --port' });
    expect(cli.aliasNotice(['setup', 'channel', 'telegram', '--check'], {})).toBeNull();
    expect(cli.aliasNotice(['channel', 'setup', 'telegram', '--check'], {})).toBe(
      "bots: 'channel setup' is now 'bots setup channel'; the old name keeps working",
    );
    expect(cli.setupBarRefusal(['setup', 'channel', 'telegram'], { SKILLED_BOT_RUN_ID: 'r1' })).toBe(
      'bots: child-write-refused: setup runs no write inside a bot run',
    );
  });

  it('checks a channel with the same rows and exit as channel setup, which alone prints the notice', () => {
    const world = botWorld();
    const now = runCli(world, ['setup', 'channel', 'telegram', '--check', '--json']);
    const old = runCli(world, ['channel', 'setup', 'telegram', '--check', '--json']);
    expect(now.stdout).not.toBe('');
    expect(now.stdout).toBe(old.stdout);
    expect(now.status).toBe(old.status);
    expect(notices(runCli(world, ['channel', 'setup', 'telegram', '--check']).stderr)).toHaveLength(1);
    expect(notices(runCli(world, ['setup', 'channel', 'telegram', '--check']).stderr)).toEqual([]);
  }, 120_000);
});
