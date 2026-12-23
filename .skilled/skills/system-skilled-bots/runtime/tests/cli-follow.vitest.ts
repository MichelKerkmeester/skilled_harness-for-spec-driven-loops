// ───────────────────────────────────────────────────────────────────
// MODULE: Show Follow Verb Tests
// ───────────────────────────────────────────────────────────────────
//
// `bots show <bot> --follow` as its own process, over hand-made run folders,
// records and lease side files, so no run and no executor is started.

import { spawn } from 'node:child_process';
import { appendFileSync, mkdirSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { identityStatePaths } from '../lib/state-root.js';
import { BOTS_CLI, botWorld, IDENTITY, runCli, waitFor } from './runner-support.js';
import { writeRecord } from './status-support.js';
import { cleanupTemp, tempDir } from './support.js';

import type { BotWorld } from './runner-support.js';

afterEach(cleanupTemp);

function step(seq: number, type: string, fields: Record<string, unknown> = {}): string {
  return `${JSON.stringify({ v: 1, seq, at: '2026-12-22T10:00:00.000Z', type, ...fields })}\n`;
}

const RUN = step(1, 'run', { runId: 'run-1', runtime: 'cli-codex', source: 'Codex' });
const TASK = step(2, 'task', { text: 'count the lines of the café notes' });
const END = step(3, 'end', { outcome: 'completed' });

/** A run folder holding a steps file and the raw log beside it. */
function runFolder(steps: string | null): string {
  const folder = tempDir('bots-follow-');
  writeFileSync(join(folder, 'stdout.log'), 'raw\n');
  if (steps !== null) writeFileSync(join(folder, 'events.jsonl'), steps);
  return folder;
}

function ended(world: BotWorld, runId: string, folder: string, botId = 'manual-ok', dispatchedAt = '2026-12-22T09:00:00.000Z'): void {
  writeRecord(world.stateRoot, { identity: IDENTITY, botId, runId, dispatchedAt, repositoryPath: world.checkoutRoot, runFolder: folder });
}

/** A run in flight as its lease side file names it, owned by this test process. */
function inFlight(world: BotWorld, runId: string, folder: string): void {
  const leases = identityStatePaths(world.stateRoot, IDENTITY).leases;
  mkdirSync(leases, { recursive: true });
  writeFileSync(join(leases, 'manual-ok.lock'), '{}');
  writeFileSync(join(leases, 'manual-ok.lock.run.json'), JSON.stringify({ ownerPid: process.pid, seed: { botId: 'manual-ok', runId, evidence: { runFolder: folder } } }));
}

function follow(world: BotWorld, args: string[] = []) {
  return runCli(world, ['show', 'manual-ok', '--follow', ...args]);
}

/** Start a follow and collect what it prints while it stays open. */
function followOpen(world: BotWorld) {
  const child = spawn(process.execPath, [BOTS_CLI, 'show', 'manual-ok', '--follow', '--jsonl', '--repo', world.checkoutRoot, '--skilled-tree', world.skilledTree], { cwd: world.checkoutRoot, env: world.env });
  const seen = { stdout: '', stderr: '' };
  child.stdout.on('data', (chunk) => {
    seen.stdout += String(chunk);
  });
  child.stderr.on('data', (chunk) => {
    seen.stderr += String(chunk);
  });
  const closed = new Promise<number | null>((resolve) => child.on('close', resolve));
  return { child, seen, closed };
}

describe('bots show --follow', () => {
  it('prints the newest run byte for byte and exits 0', () => {
    const world = botWorld();
    ended(world, 'run-0', runFolder(null), 'manual-ok', '2026-12-22T08:00:00.000Z');
    ended(world, 'run-1', runFolder(RUN + TASK + END));
    expect(follow(world, ['--jsonl'])).toEqual({ status: 0, stdout: RUN + TASK + END, stderr: '' });
  });

  it('prints a line added while the run is in flight and exits 0 at its end', async () => {
    const world = botWorld();
    const folder = runFolder(RUN);
    inFlight(world, 'run-1', folder);
    const open = followOpen(world);
    await waitFor(() => open.seen.stdout === RUN);
    appendFileSync(join(folder, 'events.jsonl'), END);
    expect(await open.closed).toBe(0);
    expect(open.seen).toEqual({ stdout: RUN + END, stderr: '' });
  });

  it('refuses a run of another bot as unknown', () => {
    const world = botWorld();
    ended(world, 'run-1', runFolder(RUN + END), 'other-bot');
    expect(follow(world, ['--run', 'run-1'])).toEqual({ status: 4, stdout: '', stderr: 'bots: run-unknown: run-1\n' });
  });

  it('says a bot with no run has no runs', () => {
    expect(follow(botWorld())).toEqual({ status: 4, stdout: '', stderr: 'bots: no-runs: manual-ok\n' });
  });

  it('says an old run kept no steps', () => {
    const world = botWorld();
    ended(world, 'run-1', runFolder(null));
    expect(follow(world)).toEqual({ status: 4, stdout: '', stderr: 'bots: steps-not-kept: No steps were kept for this run.\n' });
  });

  it('refuses inside a bot run with nothing on stdout', () => {
    const world = botWorld();
    ended(world, 'run-1', runFolder(RUN + END));
    world.env.SKILLED_BOT_RUN_ID = 'run-9';
    expect(follow(world)).toEqual({
      status: 2,
      stdout: '',
      stderr: 'bots: child-read-refused: show --follow prints the steps of a run and runs no form inside a bot run\n',
    });
  });

  it('refuses the four mistyped forms as usage', () => {
    const world = botWorld();
    const cases: Array<[string[], string]> = [
      [['--run', 'x'], '--run needs --follow'],
      [['--follow', '--json'], '--follow takes no --json'],
      [['--follow', '--run', '../x'], '--run takes a run id'],
      [['--follow', '--after', '1.5'], '--after takes a whole number'],
    ];
    for (const [args, message] of cases) {
      const run = runCli(world, ['show', 'manual-ok', ...args]);
      expect(run.status, message).toBe(2);
      // --json turns the refusal into the usage object every verb prints, with typed words masked.
      if (args.includes('--json')) expect(JSON.parse(run.stdout), message).toMatchObject({ ok: false, refusal: 'usage' });
      else expect(run.stderr, message).toContain(`bots: ${message}\n`);
    }
  });

  it('exits 0 on SIGINT', async () => {
    const world = botWorld();
    inFlight(world, 'run-1', runFolder(RUN));
    const open = followOpen(world);
    await waitFor(() => open.seen.stdout === RUN);
    open.child.kill('SIGINT');
    expect(await open.closed).toBe(0);
    expect(open.seen.stderr).toBe('');
  });

  it('exits 0 on SIGTERM while its reader takes nothing', async () => {
    const world = botWorld();
    // More than a pipe holds, so lines are still waiting for the reader when the signal comes.
    inFlight(world, 'run-1', runFolder(RUN + step(2, 'say', { id: 's1', text: 'x'.repeat(4_000_000) })));
    const open = followOpen(world);
    open.child.stdout.once('data', () => open.child.stdout.pause());
    await waitFor(() => open.seen.stdout !== '');
    const exited = new Promise<number | string | null>((resolve) => open.child.on('exit', (code, signal) => resolve(code ?? signal)));
    open.child.kill('SIGTERM');
    const late = setTimeout(() => open.child.kill('SIGKILL'), 5_000);
    expect(await exited).toBe(0);
    clearTimeout(late);
    expect(open.seen.stderr).toBe('');
  });

  it('exits 0 with no stop line when the reader is gone before a run without an end is read out', async () => {
    const world = botWorld();
    ended(world, 'run-1', runFolder(RUN + step(2, 'say', { id: 's1', text: 'x'.repeat(4_000_000) })));
    const open = followOpen(world);
    open.child.stdout.once('data', () => open.child.stdout.destroy());
    expect(await open.closed).toBe(0);
    expect(open.seen.stderr).toBe('');
  });

  it('ends when another process has taken the pid of a runner that died', async () => {
    const world = botWorld();
    inFlight(world, 'run-1', runFolder(RUN));
    const lease = join(identityStatePaths(world.stateRoot, IDENTITY).leases, 'manual-ok.lock');
    const old = new Date(Date.now() - 60 * 60_000);
    // A lease nobody refreshed is only a reason to look closer: this owner still lives.
    utimesSync(lease, old, old);
    const open = followOpen(world);
    await waitFor(() => open.seen.stdout === RUN);
    await new Promise((resolve) => setTimeout(resolve, 600));
    expect(open.child.exitCode).toBe(null);
    writeFileSync(lease, JSON.stringify({ owner_pid: process.pid, owner_start_token: 'an earlier process' }));
    utimesSync(lease, old, old);
    const late = setTimeout(() => open.child.kill('SIGKILL'), 5_000);
    expect(await open.closed).toBe(1);
    clearTimeout(late);
    expect(open.seen.stderr).toBe('bots: follow-incomplete: run run-1 has no end and its runner is gone\n');
  });
});
