// ───────────────────────────────────────────────────────────────────
// MODULE: Runner Kill Tests
// ───────────────────────────────────────────────────────────────────
//
// A run killed outright, by SIGKILL, holds its lease while it is alive, and so
// does the executor child it left working. Once both are gone the next run
// reclaims the lease and closes the killed run as unknown. A run whose process
// is sent SIGTERM or SIGHUP ends its child's group itself, records itself as
// runner-killed and frees its lease before the signal ends the process.

import { spawn } from 'node:child_process';
import { readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { DISPATCH_KILL_GRACE_MS } from '../lib/dispatch.js';
import { runBot, RUNNER_SIGNALS } from '../lib/runner.js';
import { readDrainBackoff } from '../lib/installer.js';
import { enqueueFromCheckout, listInbox, queueFolders } from '../lib/request-queue.js';
import { failureStreak } from '../lib/routine-state.js';
import { readRunRecord, RUNNER_KILLED } from '../lib/run-record.js';
import { identityStatePaths } from '../lib/state-root.js';
import { cleanupTemp } from './support.js';
import { approveBots, BOTS_CLI, botWorld, commitAll, IDENTITY, startCli, stubReceipt, stubRunCount, waitFor, writeBot } from './runner-support.js';

import type { ChildProcess } from 'node:child_process';

import type { BotWorld } from './runner-support.js';

const orphans: number[] = [];

afterEach(() => {
  for (const pid of orphans.splice(0)) {
    try {
      process.kill(pid, 'SIGKILL');
    } catch {
      // Already gone.
    }
  }
  cleanupTemp();
});

/** The id of the one run the stub has seen start, once it has. */
async function firstStubRun(world: BotWorld): Promise<string> {
  const receipts = join(world.home, 'stub-receipts');
  await waitFor(() => {
    try {
      return readdirSync(receipts).filter((name) => name.endsWith('.json')).length === 1;
    } catch {
      return false;
    }
  });
  return (readdirSync(receipts).filter((name) => name.endsWith('.json'))[0] as string).replace(/\.json$/, '');
}

/** Whether any process of a group is still alive. */
function groupAlive(pgid: number): boolean {
  try {
    process.kill(-pgid, 0);
    return true;
  } catch {
    return false;
  }
}

/** How a started CLI process ended. */
function exitOf(cli: ChildProcess): Promise<{ code: number | null; signal: NodeJS.Signals | null }> {
  return new Promise((done) => cli.once('exit', (code, signal) => done({ code, signal })));
}

describe('a run killed mid-dispatch', () => {
  it('holds its lease while it or its child is alive, then is reclaimed and closed as unknown once both are gone', async () => {
    const world = botWorld();
    const leases = identityStatePaths(world.stateRoot, IDENTITY).leases;
    const receipts = join(world.home, 'stub-receipts');

    const first = startCli(world, ['run', 'slow']);
    await waitFor(() => {
      try {
        return readdirSync(receipts).filter((name) => name.endsWith('.json')).length === 1;
      } catch {
        return false;
      }
    });
    const firstRunId = (readdirSync(receipts).filter((name) => name.endsWith('.json'))[0] as string).replace(/\.json$/, '');
    const stubPid = stubReceipt(world, firstRunId)?.pid;
    if (stubPid !== undefined) orphans.push(stubPid);

    // While the owner lives, a second run is refused at the lease and the first stays open.
    const concurrent = await runBot(world.input('slow'));
    expect(concurrent).toMatchObject({ kind: 'refused', cause: 'lease-held' });
    const concurrentRecord = readRunRecord(world.stateRoot, IDENTITY, concurrent.runId as string);
    expect(concurrentRecord.ok && concurrentRecord.value.record.exit.refusal?.cause).toBe('lease-held');
    expect(readRunRecord(world.stateRoot, IDENTITY, firstRunId)).toEqual({ ok: false, reason: 'record-missing' });

    const exited = new Promise<void>((done) => first.once('exit', () => done()));
    first.kill('SIGKILL');
    await exited;
    expect(readdirSync(leases).filter((name) => name.endsWith('.lock'))).toHaveLength(1);
    expect(readRunRecord(world.stateRoot, IDENTITY, firstRunId)).toEqual({ ok: false, reason: 'record-missing' });

    // The owner is gone but its executor child still works in a group of its own, so the bot
    // stays busy rather than run beside it.
    const whileChildWorks = await runBot(world.input('slow'));
    expect(whileChildWorks).toMatchObject({ kind: 'refused', cause: 'lease-held' });
    if (stubPid === undefined) throw new Error('the stub wrote no pid');
    try {
      process.kill(-stubPid, 'SIGKILL');
    } catch {
      // Already gone.
    }
    await waitFor(() => {
      try {
        process.kill(-stubPid, 0);
        return false;
      } catch {
        return true;
      }
    });

    // With the child gone too, the next run reclaims the lease and closes the killed run.
    writeFileSync(join(world.home, 'fast-flag'), '');
    const next = await runBot(world.input('slow'));
    expect(next.kind).toBe('completed');
    const killed = readRunRecord(world.stateRoot, IDENTITY, firstRunId);
    if (!killed.ok) throw new Error(killed.reason);
    expect(killed.value.record.exit).toMatchObject({ reason: 'unknown', class: 'environment' });
    expect(readdirSync(leases)).toEqual([]);
  }, 60_000);
});

describe('a run whose process is signalled', () => {
  it.each(['SIGTERM', 'SIGHUP'] as const)('records %s as runner-killed, leaves no child group and frees the lease for the next run', async (signal) => {
    const world = botWorld();
    const leases = identityStatePaths(world.stateRoot, IDENTITY).leases;

    const cli = startCli(world, ['run', 'slow']);
    const runId = await firstStubRun(world);
    const stubPid = stubReceipt(world, runId)?.pid;
    if (stubPid === undefined) throw new Error('the stub wrote no pid');
    orphans.push(stubPid);

    const exited = exitOf(cli);
    cli.kill(signal);
    // The signal goes on once the run is closed, so the process ends with the signal's own status.
    expect(await exited).toEqual({ code: null, signal });

    const killed = readRunRecord(world.stateRoot, IDENTITY, runId);
    if (!killed.ok) throw new Error(killed.reason);
    expect(killed.value.record.exit).toMatchObject({ reason: RUNNER_KILLED, class: 'environment', detail: signal });
    expect(groupAlive(stubPid)).toBe(false);
    // No lock and no side file is left, so the next run takes a free lease rather than reclaiming a stale one.
    expect(readdirSync(leases)).toEqual([]);
    // A signal says nothing about the bot, so the killed run does not count toward its failure streak.
    expect(failureStreak(world.stateRoot, IDENTITY, 'slow')).toBe(0);

    writeFileSync(join(world.home, 'fast-flag'), '');
    const next = await runBot(world.input('slow'));
    expect(next.kind).toBe('completed');
    const after = readRunRecord(world.stateRoot, IDENTITY, runId);
    expect(after.ok && after.value.record.exit.reason).toBe(RUNNER_KILLED);
  }, 60_000);

  it.each([[['drain']], [['drain', '--scheduled']]])('ends a drain (%j) at the signal: the running request is recorded as killed, the queued ones stay in the inbox and no back-off is written', async (args) => {
    const world = botWorld();
    approveBots(world);
    for (const eventId of ['evt-1', 'evt-2', 'evt-3']) {
      const sent = enqueueFromCheckout(world.checkoutRoot, { workflowId: 'slow', source: 'test', eventId }, world.env);
      if (!sent.ok) throw new Error(sent.reason);
    }
    const folders = queueFolders(world.stateRoot, IDENTITY);
    expect(listInbox(folders)).toHaveLength(3);

    const cli = startCli(world, args);
    const runId = await firstStubRun(world);
    const stubPid = stubReceipt(world, runId)?.pid;
    if (stubPid === undefined) throw new Error('the stub wrote no pid');
    orphans.push(stubPid);

    const exited = exitOf(cli);
    cli.kill('SIGTERM');
    // Without the stopping state the drain went on to the next request and exited 0; the signal must end it.
    expect(await exited).toEqual({ code: null, signal: 'SIGTERM' });
    expect(stubRunCount(world)).toBe(1);
    const killed = readRunRecord(world.stateRoot, IDENTITY, runId);
    if (!killed.ok) throw new Error(killed.reason);
    expect(killed.value.record.exit).toMatchObject({ reason: RUNNER_KILLED, class: 'environment', detail: 'SIGTERM' });
    expect(listInbox(folders)).toHaveLength(2);
    expect(groupAlive(stubPid)).toBe(false);
    // A signal is no setup fault, so the scheduled drain must not hold the queue back for the next start.
    expect(readDrainBackoff(world.stateRoot, IDENTITY)).toBeNull();
  }, 60_000);

  it('ends a child group that ignores SIGTERM with SIGKILL once the grace has passed, whatever a second signal does', async () => {
    const world = botWorld();
    writeBot(world, 'stubborn', ['---', 'id: stubborn', 'trigger: {kind: manual}', 'runtime: {kind: cli-codex}', 'isolation: shared', '---', 'Keep working through SIGTERM.', 'STUB:ignore-term', 'STUB:sleep=60', ''].join('\n'));
    commitAll(world.checkoutRoot);

    const cli = startCli(world, ['run', 'stubborn']);
    const runId = await firstStubRun(world);
    const stubPid = stubReceipt(world, runId)?.pid;
    if (stubPid === undefined) throw new Error('the stub wrote no pid');
    orphans.push(stubPid);

    const exited = exitOf(cli);
    const sentAt = Date.now();
    cli.kill('SIGTERM');
    // A second signal inside the grace, as an impatient supervisor may send, neither ends the
    // process before the child is gone nor starts a second ending.
    await new Promise((resolve) => setTimeout(resolve, 1_000));
    cli.kill('SIGTERM');
    expect(await exited).toEqual({ code: null, signal: 'SIGTERM' });
    // The child outlived SIGTERM, so it took the grace and SIGKILL to end it, and the process waited for that.
    expect(Date.now() - sentAt).toBeGreaterThanOrEqual(DISPATCH_KILL_GRACE_MS - 500);
    expect(groupAlive(stubPid)).toBe(false);
    const killed = readRunRecord(world.stateRoot, IDENTITY, runId);
    if (!killed.ok) throw new Error(killed.reason);
    expect(killed.value.record.exit).toMatchObject({ reason: RUNNER_KILLED, class: 'environment' });
    expect(readdirSync(identityStatePaths(world.stateRoot, IDENTITY).leases)).toEqual([]);
  }, 60_000);

  it('leaves a signal to a listener the process added itself, and has its handler removed when the run ends', async () => {
    const world = botWorld();
    const before = RUNNER_SIGNALS.map((signal) => process.listeners(signal));
    // A chat send adds its own SIGTERM listener, which asks the run to stop rather than kill it.
    const own = (): void => {};
    process.on('SIGTERM', own);
    try {
      const running = runBot(world.input('slow'));
      await firstStubRun(world);
      // One handler per signal while the run lives.
      const added = RUNNER_SIGNALS.map((signal, index) => process.listeners(signal).filter((listener) => listener !== own && !(before[index] as unknown[]).includes(listener)));
      expect(added.map((listeners) => listeners.length)).toEqual([1, 1]);
      // The run's handler is called directly, so no real signal reaches the test worker, and it leaves the signal alone.
      for (const listener of added[0] as Array<() => void>) listener();

      writeFileSync(join(world.home, 'fast-flag'), '');
      const outcome = await running;
      expect(outcome.kind).toBe('completed');
      RUNNER_SIGNALS.forEach((signal, index) => {
        expect(process.listeners(signal).filter((listener) => listener !== own)).toEqual(before[index]);
      });
    } finally {
      process.removeListener('SIGTERM', own);
    }
  }, 60_000);
});

/** Start `bots channel listen terminal` with its stdin open, so a test can type a line into it. */
function startTerminalListener(world: BotWorld): ChildProcess {
  return spawn(process.execPath, [BOTS_CLI, 'channel', 'listen', 'terminal', '--repo', world.checkoutRoot, '--skilled-tree', world.skilledTree], {
    cwd: world.checkoutRoot,
    env: world.env,
    stdio: ['pipe', 'ignore', 'ignore'],
  });
}

/** How a process ended, or `alive` when it has not within the given time. */
async function exitWithin(exited: Promise<{ code: number | null; signal: NodeJS.Signals | null }>, ms: number): Promise<{ code: number | null; signal: NodeJS.Signals | null } | 'alive'> {
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<'alive'>((done) => {
    timer = setTimeout(() => done('alive'), ms);
  });
  try {
    return await Promise.race([exited, late]);
  } finally {
    clearTimeout(timer);
  }
}

describe('a channel listener that drains a run in-process', () => {
  it('keeps a first SIGTERM for itself: the listener stops, the run in flight finishes and the process exits 0', async () => {
    const world = botWorld();
    approveBots(world);
    const listener = startTerminalListener(world);
    const exited = exitOf(listener);
    listener.stdin?.write('@slow hello there\n');
    const runId = await firstStubRun(world);
    const stubPid = stubReceipt(world, runId)?.pid;
    if (stubPid !== undefined) orphans.push(stubPid);

    listener.kill('SIGTERM');
    // The run is not ended by the signal: the process waits for it.
    expect(await exitWithin(exited, 1_500)).toBe('alive');
    writeFileSync(join(world.home, 'fast-flag'), '');
    expect(await exited).toEqual({ code: 0, signal: null });
    const record = readRunRecord(world.stateRoot, IDENTITY, runId);
    if (!record.ok) throw new Error(record.reason);
    expect(record.value.record.exit.reason).toBe('converged');
  }, 60_000);

  it('ends by a second SIGINT while a run is in flight, the way a second Ctrl-C force-quits', async () => {
    const world = botWorld();
    approveBots(world);
    const listener = startTerminalListener(world);
    const exited = exitOf(listener);
    listener.stdin?.write('@slow hello there\n');
    const runId = await firstStubRun(world);
    const stubPid = stubReceipt(world, runId)?.pid;
    if (stubPid !== undefined) orphans.push(stubPid);

    listener.kill('SIGINT');
    expect(await exitWithin(exited, 1_000)).toBe('alive');
    listener.kill('SIGINT');
    expect(await exitWithin(exited, 10_000)).toEqual({ code: null, signal: 'SIGINT' });
  }, 60_000);
});
