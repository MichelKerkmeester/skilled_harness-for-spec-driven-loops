// ───────────────────────────────────────────────────────────────────
// MODULE: Drain Race Tests
// ───────────────────────────────────────────────────────────────────
//
// Race: two drain processes released together against one request leave exactly
// one run, joined to it. A claim whose drain died is quarantined instead of
// being dispatched a second time. Two claimers that both find a dead drain's
// owner sidecar leave the winner's own sidecar in place, so its live claim
// never reads as orphaned.

import { spawn } from 'node:child_process';
import { existsSync, readFileSync, renameSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { claimRequest, enqueueFromCheckout, orphanedClaimDetail, readQuarantineReasons } from '../lib/request-queue.js';
import { approveBots, botWorld, deadPid, stubRunCount, waitFor } from './runner-support.js';
import { drain, entries, plantDispatchEvidence, queueOf, records } from './queue-support.js';
import { repetitions, STRESS } from './stress-support.js';
import { cleanupTemp, tempDir } from './support.js';

import type { DrainLine, DrainReport } from '../lib/request-drain.js';
import type { Result } from '../lib/repo-config.js';
import type { BotWorld } from './runner-support.js';

// A claimer can be paused right after it reads an owner sidecar, so a second
// claimer runs to the end inside that gap: the one interleaving a real pair of
// drains meets only by chance.
const pause = vi.hoisted(() => ({ afterOwnerRead: null as (() => void) | null }));

vi.mock('node:fs', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs')>();
  const read = actual.readFileSync as (...args: unknown[]) => unknown;
  return {
    ...actual,
    readFileSync: (...args: unknown[]) => {
      const value = read(...args);
      const hook = pause.afterOwnerRead;
      if (hook !== null && String(args[0]).endsWith('.owner.json')) {
        pause.afterOwnerRead = null;
        hook();
      }
      return value;
    },
  };
});

// Removing fifty stress rounds of bot checkouts outlasts the default ten-second
// hook limit on a busy machine, and a cleanup timeout says nothing about the race.
afterEach(cleanupTemp, 120_000);

// On a machine with free cores the barrier makes the loser report a lost claim in
// nearly every round, so a few rounds already exercise the rename race. The stress
// run keeps fifty for the rare interleaving.
const ROUNDS = repetitions(5, 50);
// A busy machine can start one drain late, and its round then never contends. The
// run goes on until one round did, up to this many, rather than pass without a race.
const MAX_ROUNDS = ROUNDS * 4;
const RUNTIME = resolve(import.meta.dirname, '..');
const DRIVER = resolve(import.meta.dirname, 'fixtures', 'drain-race-driver.cjs');

function startDriver(world: BotWorld, readyFile: string, startFile: string): Promise<{ code: number | null; stdout: string; stderr: string }> {
  const child = spawn(process.execPath, [DRIVER, RUNTIME, world.checkoutRoot, world.skilledTree, readyFile, startFile], {
    cwd: world.checkoutRoot,
    env: world.env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (chunk: Buffer) => {
    stdout += chunk.toString();
  });
  child.stderr.on('data', (chunk: Buffer) => {
    stderr += chunk.toString();
  });
  return new Promise((done) => child.on('close', (code) => done({ code, stdout, stderr })));
}

function linesOf(stdout: string): DrainLine[] {
  const report = JSON.parse(stdout.trim().split('\n').at(-1) ?? '{}') as { ok: boolean; value?: DrainReport; reason?: string };
  if (!report.ok || report.value === undefined) throw new Error(`drain refused: ${report.reason ?? stdout}`);
  return report.value.lines;
}

/** Enqueue one resume request and return its id. */
function enqueueResume(world: BotWorld, itemId: string): string {
  const sent = enqueueFromCheckout(
    world.checkoutRoot,
    { kind: 'resume', workflowId: 'manual-ok', source: 'answer', eventId: itemId },
    world.env,
  );
  if (!sent.ok) throw new Error(sent.reason);
  return sent.value.requestId;
}

/** Put one resume request in the claimed folder with an owner sidecar naming `pid`. */
function claimWithOwner(world: BotWorld, requestId: string, pid: number): void {
  const folders = queueOf(world);
  const name = `${requestId}.json`;
  renameSync(join(folders.inbox, name), join(folders.claimed, name));
  writeFileSync(join(folders.claimed, `${name}.owner.json`), `${JSON.stringify({ pid, claimedAt: new Date().toISOString() })}\n`);
}

describe('drain race', () => {
  it('leaves exactly one run record joined to the request in every round', async () => {
    const world = botWorld();
    approveBots(world);
    const signals = tempDir('bots-race-');
    let lostClaims = 0;
    let round = 0;

    for (; round < ROUNDS || (lostClaims === 0 && round < MAX_ROUNDS); round += 1) {
      const firedSlot = `2026-11-23T${String(round % 24).padStart(2, '0')}:00:00Z`;
      const sent = enqueueFromCheckout(
        world.checkoutRoot,
        { workflowId: 'manual-ok', source: 'test', eventId: `race-${round}`, firedSlot },
        world.env,
      );
      if (!sent.ok) throw new Error(sent.reason);
      const requestId = sent.value.requestId;

      const start = join(signals, `start-${round}`);
      const ready = [join(signals, `ready-${round}-a`), join(signals, `ready-${round}-b`)];
      const runs = ready.map((file) => startDriver(world, file, start));
      await waitFor(() => ready.every((file) => existsSync(file)), 60_000);
      writeFileSync(start, 'go');
      const results = await Promise.all(runs);
      for (const result of results) expect(result.code, result.stderr).toBe(0);

      const lines = results.flatMap((result) => linesOf(result.stdout));
      expect(lines.filter((line) => line.outcome === 'ran')).toMatchObject([{ requestId }]);
      if (lines.some((line) => line.outcome === 'lost-claim' && line.requestId === requestId)) lostClaims += 1;

      const joined = records(world).filter((record) => record.request.requestId === requestId);
      expect(joined).toHaveLength(1);
      expect(joined[0]?.request.leaseNonce).toEqual(expect.any(String));
      expect(joined[0]?.request.resultEventId).toEqual(expect.any(String));
      expect(joined[0]?.request.firedSlot).toBe(firedSlot);
      expect(records(world)).toHaveLength(round + 1);
      expect(entries(queueOf(world).inbox)).toEqual([]);
    }

    expect(stubRunCount(world)).toBe(round);
    // The barrier makes both drains list the request before either claims it; without it the
    // loser usually finds an empty folder and the rename race is never exercised. How often it
    // does so depends on free cores, so only the quiet stress run holds it to most rounds.
    console.log(`drain race: lost claim reported in ${lostClaims} of ${round} rounds`);
    expect(lostClaims).toBeGreaterThan(STRESS ? round / 2 : 0);
  }, 900_000);
});

describe('orphaned claims', () => {
  it('quarantines a claimed resume request whose owner is gone instead of dispatching it again', async () => {
    const world = botWorld();
    const requestId = enqueueResume(world, 'item-orphaned');
    const owner = deadPid();
    claimWithOwner(world, requestId, owner);
    // The dead drain's run had written its side file, so it may have dispatched the request.
    plantDispatchEvidence(world, requestId, owner);

    const report = await drain(world);
    if (!report.ok) throw new Error(report.reason);
    expect(report.value.lines).toMatchObject([{ requestId, outcome: 'quarantined', reason: 'claim-orphaned' }]);
    expect(entries(queueOf(world).claimed)).toEqual([]);
    expect(readQuarantineReasons(queueOf(world))).toMatchObject([
      { requestId, reason: 'claim-orphaned', detail: expect.stringContaining('pid') },
    ]);
    expect(stubRunCount(world)).toBe(0);
  });

  it('leaves a claimed request whose owner is still running in the claimed folder', async () => {
    const world = botWorld();
    const requestId = enqueueResume(world, 'item-live');
    claimWithOwner(world, requestId, process.pid);

    const report = await drain(world);
    if (!report.ok) throw new Error(report.reason);
    expect(report.value.lines).toEqual([]);
    expect(report.value.claimedAtStart).toEqual([`${requestId}.json`]);
    expect(entries(queueOf(world).claimed)).toEqual([`${requestId}.json`, `${requestId}.json.owner.json`]);
    expect(entries(queueOf(world).quarantine)).toEqual([]);
  });

  it('leaves a claim it recovered for a retry out of the claims it reports as not redispatched', async () => {
    const world = botWorld();
    const sent = enqueueFromCheckout(
      world.checkoutRoot,
      { workflowId: 'manual-ok', source: 'test', eventId: 'item-recovered' },
      world.env,
    );
    if (!sent.ok) throw new Error(sent.reason);
    const requestId = sent.value.requestId;
    // No dispatch evidence: the claim died before its run started, so the pass puts the request back to try it again.
    claimWithOwner(world, requestId, deadPid());
    // The put-back entry waits one retry delay. The clock moves on with every read, the way a pass whose own runs
    // outlast that delay does.
    let passClock = Date.now();
    const report = await drain(world, { clock: () => new Date((passClock += 60_000)) });
    if (!report.ok) throw new Error(report.reason);
    expect(report.value.lines).toMatchObject([
      { requestId, outcome: 'retry', reason: 'claim-orphaned' },
      { requestId, outcome: 'ran' },
    ]);
    expect(stubRunCount(world)).toBe(1);
    expect(report.value.claimedAtStart).toEqual([]);
    expect(entries(queueOf(world).claimed)).toEqual([]);
  });
});

describe('a stale owner sidecar', () => {
  const TEN_MINUTES_AGO = (): Date => new Date(Date.now() - 10 * 60_000);

  /** Enqueue one request and leave it in the inbox as if it had waited ten minutes. */
  function staleInboxRequest(world: BotWorld, eventId: string): string {
    const sent = enqueueFromCheckout(world.checkoutRoot, { workflowId: 'manual-ok', source: 'test', eventId }, world.env);
    if (!sent.ok) throw new Error(sent.reason);
    const name = `${sent.value.requestId}.json`;
    const old = TEN_MINUTES_AGO();
    utimesSync(join(queueOf(world).inbox, name), old, old);
    return name;
  }

  it('keeps the winner\'s own sidecar when two claimers race past a dead drain\'s sidecar, so the request runs once', () => {
    const world = botWorld();
    const folders = queueOf(world);
    const name = staleInboxRequest(world, 'item-stale-sidecar');
    // A drain wrote its sidecar and died before its rename, so the request is still in the inbox.
    const sidecar = join(folders.claimed, `${name}.owner.json`);
    writeFileSync(sidecar, `${JSON.stringify({ pid: deadPid(), claimedAt: TEN_MINUTES_AGO().toISOString() })}\n`);

    // The second claimer reads the dead holder, then the first claimer runs to the end before it acts.
    let first: Result<string> | null = null;
    pause.afterOwnerRead = () => {
      first = claimRequest(folders, name);
    };
    const second = claimRequest(folders, name);

    expect(first).toMatchObject({ ok: true });
    expect(second).toEqual({ ok: false, reason: 'claim-lost' });
    expect(entries(folders.claimed)).toEqual([name, `${name}.owner.json`]);
    expect((JSON.parse(readFileSync(sidecar, 'utf8')) as { pid: number }).pid).toBe(process.pid);
    // The claim's drain is alive, so no pass may recover it and run it a second time.
    expect(orphanedClaimDetail(folders, name)).toBeNull();
    expect(entries(folders.inbox)).toEqual([]);
  });

  it('ages a claim with no sidecar from when it was claimed, not from when it was enqueued', () => {
    const world = botWorld();
    const folders = queueOf(world);
    const name = staleInboxRequest(world, 'item-bare-claim');
    expect(claimRequest(folders, name)).toMatchObject({ ok: true });
    // A claim from before owners were recorded carries no sidecar.
    rmSync(join(folders.claimed, `${name}.owner.json`));

    expect(orphanedClaimDetail(folders, name)).toBeNull();
    expect(orphanedClaimDetail(folders, name, new Date(Date.now() + 6 * 60_000))).toBe('no owner');
  });
});
