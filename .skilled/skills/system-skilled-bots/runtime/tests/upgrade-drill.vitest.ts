// ---------------------------------------------------------------------------
// MODULE: Upgrade Drill Tests
// ---------------------------------------------------------------------------
//
// Most cases spawn the drill as its own process and read its report lines.
// One case loads the drill module inside the test body through createRequire.
// That load stays out of the top level, so every case still collects when
// the drill file itself is absent or empty.

import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, lstatSync, readdirSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { REAL_CHECKOUT } from './support.js';

const SCRIPT = resolve(import.meta.dirname, '..', '..', 'scripts', 'upgrade-drill.cjs');
const STANDIN_DIR = resolve(import.meta.dirname, 'fixtures', 'upgrade-drill');
const OLD_IMAGE = 'sw-drill-standin-old';
const NEW_IMAGE = 'sw-drill-standin-new';
const KINDS = ['question', 'message', 'conversation', 'memory', 'secret', 'schedule', 'run'];

/** The newest v4 tag, read from git the way an operator reads it, or null in a checkout without tags. */
function lastTag(): string | null {
  const out = execFileSync('git', ['-C', REAL_CHECKOUT, 'tag', '--list', 'v4.*', '--sort=-creatordate'], { encoding: 'utf8' });
  return out.split('\n').map((line) => line.trim()).find((line) => line !== '') ?? null;
}

// A shallow CI checkout has no release tags and a macOS runner has no Docker. The drill's own CI job
// has both and fails when a case skips, so nothing is skipped everywhere.
const TAG = lastTag();
const HAS_DOCKER = spawnSync('docker', ['info'], { timeout: 60_000, stdio: 'ignore' }).status === 0;

/** One drill run as a child process, with its exit and output collected. */
function runDrill(args: string[]): { status: number | null; stdout: string; stderr: string } {
  const run = spawnSync(process.execPath, [SCRIPT, ...args], {
    cwd: REAL_CHECKOUT,
    encoding: 'utf8',
    timeout: 600_000,
  });
  return { status: run.status, stdout: run.stdout ?? '', stderr: run.stderr ?? '' };
}

/** The report lines of one drill run. */
function linesOf(run: { stdout: string }): string[] {
  return run.stdout.split('\n');
}

/** The rows one report part carries for one kind, matched as a whole word. */
function rowsOf(run: { stdout: string }, prefix: string, kind: string): string[] {
  return linesOf(run).filter((line) => {
    if (!line.startsWith(prefix)) return false;
    const words = line.slice(prefix.length).split(' ');
    return words[0] === kind || (['PASS', 'REFUSED', 'FAIL'].includes(words[0] ?? '') && words[1] === kind);
  });
}

/** The workspace path the drill prints on its first line, or an empty string. */
function workspaceOf(run: { stdout: string }): string {
  const line = linesOf(run).find((each) => each.startsWith('workspace: '));
  return line === undefined ? '' : line.slice('workspace: '.length).trim();
}

/** Every file under the real state root, as a sorted relative listing. */
function realStateListing(): string[] {
  const xdg = process.env.XDG_STATE_HOME?.trim();
  const home = process.env.HOME?.trim() ?? '';
  const root = join(xdg !== '' && xdg !== undefined ? xdg : join(home, '.local', 'state'), 'system-skilled-bots');
  if (!existsSync(root)) return [];
  const found: string[] = [];
  const walk = (folder: string): void => {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      const path = join(folder, entry.name);
      if (entry.isDirectory()) walk(path);
      else found.push(`${relative(root, path)} ${lstatSync(path).size}`);
    }
  };
  walk(root);
  return found.sort();
}

let mainRun: { status: number | null; stdout: string; stderr: string } | null = null;
let stateBefore: string[] = [];

describe.skipIf(TAG === null)('the drill from the last release to the tested commit', () => {
  beforeAll(() => {
    stateBefore = realStateListing();
    mainRun = runDrill(['--from', TAG as string]);
  }, 900_000);

  it('reports seven kinds after the update', () => {
    expect(mainRun).not.toBeNull();
    const run = mainRun as NonNullable<typeof mainRun>;
    expect(run.status, run.stdout + run.stderr).toBe(0);
    expect(run.stdout).toContain('RESULT: PASS');
    for (const kind of KINDS) {
      expect(rowsOf(run, 'upgrade: PASS ', kind), kind).toHaveLength(1);
      expect(rowsOf(run, 'fill: PASS ', kind), kind).toHaveLength(1);
    }
  });

  it('keeps two rows per kind on the way back', () => {
    const run = mainRun as NonNullable<typeof mainRun>;
    for (const kind of KINDS) {
      expect(rowsOf(run, 'rollback-without-backup: ', kind), kind).toHaveLength(1);
      expect(rowsOf(run, 'rollback-with-backup: ', kind), kind).toHaveLength(1);
    }
  });

  it('uses its own temp folder and leaves the real state root unchanged', () => {
    const run = mainRun as NonNullable<typeof mainRun>;
    const workspace = workspaceOf(run);
    expect(workspace).not.toBe('');
    expect(workspace.startsWith(realpathSync(tmpdir()))).toBe(true);
    expect(existsSync(workspace)).toBe(false);
    expect(realStateListing()).toEqual(stateBefore);
  });
});

describe('the drill with the same version on both sides', () => {
  it('passes with the same version on both sides', () => {
    const run = runDrill(['--from', 'HEAD']);
    expect(run.status, run.stdout + run.stderr).toBe(0);
    expect(run.stdout).toContain('RESULT: PASS');
    for (const kind of KINDS) {
      expect(rowsOf(run, 'upgrade: PASS ', kind), kind).toHaveLength(1);
    }
  }, 900_000);
});

describe.skipIf(TAG === null)('the drill with a planted fault', () => {
  it.each(KINDS)('fails with a planted fault in %s and names the kind', (kind) => {
    const run = runDrill(['--from', TAG as string, '--plant-fault', kind]);
    expect(run.status).toBe(1);
    expect(run.stdout).toContain(`planted fault: ${kind}`);
    const failedRows = linesOf(run).filter((line) => new RegExp(`^upgrade: (FAIL|REFUSED) ${kind}\\b`).test(line));
    expect(failedRows).toHaveLength(1);
    expect(run.stdout).toContain('RESULT: FAIL');
    if (kind === 'secret') {
      const questionRows = linesOf(run).filter((line) => /^upgrade: FAIL question/.test(line));
      expect(questionRows.join('\n')).toContain('planted secret fault');
    }
  }, 900_000);
});

describe('the drill refusal naming rule', () => {
  it('counts a refusal only when it names the kind or the item', async () => {
    type RunnerResult = { status: number | null; stdout: string; stderr: string };
    type RunnerFn = (args: string[], input?: string) => Promise<RunnerResult>;
    type CheckFn = (kind: string, runner: RunnerFn, expected: unknown, phase: string) => Promise<{ verdict: string; detail: string }>;
    const drill = createRequire(import.meta.url)(SCRIPT) as { checkKind?: CheckFn };
    expect(typeof drill.checkKind).toBe('function');
    const checkKind = drill.checkKind as CheckFn;
    const genericCrash: RunnerFn = async () => ({ status: 1, stdout: '', stderr: 'boom generic crash' });
    const namedRefusal: RunnerFn = async () => ({ status: 1, stdout: '', stderr: 'bots: read failed: drill-queue BOT.md' });
    const messageExpected = { botId: 'drill-queue', at: '2026-01-01T00:00:00.000Z', requestId: 'rq-1' };
    expect((await checkKind('message', genericCrash, messageExpected, 'open')).verdict).toBe('fail');
    expect((await checkKind('message', namedRefusal, messageExpected, 'open')).verdict).toBe('refused');
    const exploding: RunnerFn = async () => { throw new Error('totally generic explosion'); };
    const questionExpected = { id: 'item-1', question: 'q', options: ['merge'] };
    expect((await checkKind('question', exploding, questionExpected, 'open')).verdict).toBe('fail');
    const secretExpected = { name: 'drill-secret', store: 'file', setAt: 't1', updatedAt: 't2' };
    const secretGeneric: RunnerFn = async () => ({ status: 4, stdout: '', stderr: 'catastrophe' });
    expect((await checkKind('secret', secretGeneric, secretExpected, 'open')).verdict).toBe('fail');
    const secretNamed: RunnerFn = async () => ({ status: 4, stdout: '', stderr: 'bots: secret-store-unreadable: index schemaVersion 2 is newer' });
    expect((await checkKind('secret', secretNamed, secretExpected, 'open')).verdict).toBe('refused');
    const invalidArgument: RunnerFn = async () => ({ status: 1, stdout: '', stderr: 'invalid argument xyz exploded' });
    expect((await checkKind('message', invalidArgument, messageExpected, 'open')).verdict).toBe('fail');
    const digestRunner = (stdout: string, digest: string | null): RunnerFn => Object.assign(
      async (): Promise<RunnerResult> => ({ status: 0, stdout, stderr: '' }),
      { stateFileDigest: async (): Promise<string | null> => digest },
    ) as RunnerFn;
    const secretList = 'drill-secret file t1 t2\n';
    expect((await checkKind('secret', digestRunner(secretList, null), { ...secretExpected, valueDigest: null }, 'open')).verdict).toBe('fail');
    expect((await checkKind('secret', digestRunner(secretList, 'abc123'), { ...secretExpected, valueDigest: 'abc123' }, 'open')).verdict).toBe('pass');
    const schedulePreview = `${JSON.stringify({ expression: '0 9 * * *', starts: 'daily 09:00' })}\n`;
    const scheduleExpected = { botId: 'drill-cron', expression: '0 9 * * *', starts: 'daily 09:00' };
    expect((await checkKind('schedule', digestRunner(schedulePreview, null), { ...scheduleExpected, stateDigest: null }, 'open')).verdict).toBe('fail');
    expect((await checkKind('schedule', digestRunner(schedulePreview, 'def456'), { ...scheduleExpected, stateDigest: 'def456' }, 'open')).verdict).toBe('pass');
    // A reason that names neither the bot nor a refusal code is a crash, also when it comes as JSON.
    const refusedPreview = (reason: string): string => `${JSON.stringify({ reason, detail: 'oops' })}\n`;
    expect((await checkKind('schedule', digestRunner(refusedPreview('error'), 'def456'), { ...scheduleExpected, stateDigest: 'def456' }, 'open')).verdict).toBe('fail');
    expect((await checkKind('schedule', digestRunner(refusedPreview('cron-field-count'), 'def456'), { ...scheduleExpected, stateDigest: 'def456' }, 'open')).verdict).toBe('refused');
  });
});

describe.skipIf(!HAS_DOCKER)('the drill with images', () => {
  let imageRun: { status: number | null; stdout: string; stderr: string } | null = null;

  const docker = (args: string[]): void => {
    execFileSync('docker', args, { encoding: 'utf8', timeout: 600_000, stdio: 'pipe' });
  };

  beforeAll(() => {
    // Always built, so an image left by an older fixture is never tested by mistake.
    docker(['build', '--build-arg', 'DRILL_VERSION=old', '-t', OLD_IMAGE, '-f', join(STANDIN_DIR, 'Dockerfile.standin'), STANDIN_DIR]);
    docker(['build', '--build-arg', 'DRILL_VERSION=new', '-t', NEW_IMAGE, '-f', join(STANDIN_DIR, 'Dockerfile.standin'), STANDIN_DIR]);
    imageRun = runDrill(['--image', OLD_IMAGE, NEW_IMAGE]);
  }, 900_000);

  afterAll(() => {
    for (const name of [OLD_IMAGE, NEW_IMAGE]) {
      try {
        execFileSync('docker', ['image', 'rm', '-f', name], { timeout: 120_000, stdio: 'ignore' });
      } catch {
        // A missing image needs no removal.
      }
    }
  }, 300_000);

  it('runs on two images with the same volumes', () => {
    const run = imageRun as NonNullable<typeof imageRun>;
    expect(run.status, run.stdout + run.stderr).toBe(0);
    expect(run.stdout).toContain(OLD_IMAGE);
    expect(run.stdout).toContain(NEW_IMAGE);
    expect(run.stdout).toContain('RESULT: PASS');
    for (const kind of KINDS) {
      expect(rowsOf(run, 'upgrade: PASS ', kind), kind).toHaveLength(1);
      expect(rowsOf(run, 'rollback-without-backup: ', kind), kind).toHaveLength(1);
      expect(rowsOf(run, 'rollback-with-backup: ', kind), kind).toHaveLength(1);
    }
    const upgradeRunRow = rowsOf(run, 'upgrade: PASS ', 'run')[0] ?? '';
    expect(upgradeRunRow).toContain('stand-in new');
    const backRunRow = rowsOf(run, 'rollback-with-backup: ', 'run')[0] ?? '';
    expect(backRunRow).toContain('stand-in old');
  }, 900_000);
});
