// ───────────────────────────────────────────────────────────────────
// MODULE: Spend Window Timing Tests
// ───────────────────────────────────────────────────────────────────
//
// The spend window's cost bound lives in its own file so the suite config can
// run it alone, after every other file. Its fixture is 6,000 small files, and a
// wall-clock bound on reading them failed at 245 to 320 ms even when run alone,
// while Spotlight indexed the fresh files and other processes held the cores.
// The bound is therefore on the CPU time the evaluation spends, user plus
// system, which still grows with the work the code does but not with time
// spent waiting for another process. It runs only in the stress run, because
// building the fixture costs the default run seconds and proves no contract the
// spend-window tests do not.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, expect, it } from 'vitest';

import { gatewayPaths } from '../lib/gateway.js';
import { evaluateSpendWindow } from '../lib/spend-window.js';
import { identityStatePaths } from '../lib/state-root.js';
import { IDENTITY } from './runner-support.js';
import { stressDescribe } from './stress-support.js';
import { cleanupTemp, tempDir } from './support.js';

import type { Budget } from '../lib/definition.js';

afterEach(cleanupTemp);

const BOT = 'ticker';
const HOUR = 3_600_000;
const NOW = new Date('2026-12-16T12:00:00.000Z');

function freshRoot(): string {
  return tempDir('bots-spend-window-');
}

function windowBudget(maxWindowCostUsd: number, windowHours = 24): Pick<Budget, 'maxWindowCostUsd' | 'windowHours'> {
  return { maxWindowCostUsd, windowHours };
}

stressDescribe('spend window timing', () => {
  it('timing: one evaluation over 5,000 run records and 1,000 ledger entries spends under 200 ms of CPU time', () => {
    const root = freshRoot();
    const paths = identityStatePaths(root, IDENTITY);
    mkdirSync(paths.records, { recursive: true });
    const nowMs = NOW.getTime();
    for (let index = 0; index < 5_000; index += 1) {
      const botId = index % 2 === 0 ? BOT : 'other';
      const dispatchedAt = new Date(nowMs - (index % 24) * HOUR - 1_000).toISOString();
      const record = {
        schemaVersion: 1,
        identity: { repository: IDENTITY, repositoryPath: '/repo', botId, runId: `timing-${index}`, definitionDigest: `sha256:${'a'.repeat(64)}` },
        request: { requestId: null, leaseNonce: null, resultEventId: null, firedSlot: null },
        dispatch: { source: 'manual', scheduledAt: null, dispatchedAt, latenessSeconds: null, latenessClass: null, skippedSlots: null },
        budget: {
          declared: { maxIterations: 1, maxDurationMinutes: 1, timeoutSeconds: 60 },
          measured: { iterations: 1, elapsedMinutes: 0.1, costUsd: 0.000001, costSource: 'executor@metered' },
        },
        posture: { isolation: 'shared', sandbox: null, executorKind: 'cli-codex', model: null, apps: [] },
        exit: { reason: 'converged', class: null, needsYouItemId: null },
        evidence: { runFolder: '/tmp/run', ledgerDir: null, receiptDir: null, observabilityStream: null, worktreePath: null, branch: null },
        delivery: [],
      };
      writeFileSync(join(paths.records, `timing-${index}.json`), JSON.stringify(record));
    }
    const spendFolder = gatewayPaths(root, IDENTITY).spend;
    mkdirSync(spendFolder, { recursive: true });
    for (let index = 0; index < 1_000; index += 1) {
      const runId = `timing-${index * 2}`;
      writeFileSync(
        join(spendFolder, `run-${runId}.json`),
        JSON.stringify({
          key: `run-${runId}`,
          spentUsd: 0.000001,
          runs: {},
          inflight: {},
          capped: null,
          updatedAt: new Date(nowMs - 1_000).toISOString(),
        }),
      );
    }

    const input = {
      stateRoot: root,
      identity: IDENTITY,
      botId: BOT,
      budget: windowBudget(100),
      expiryDays: 7,
      now: NOW,
    };
    // Warm the filesystem cache and JIT once before measuring, then take the cheapest of five
    // calls. process.cpuUsage counts microseconds this process spent on a core, so a pause while
    // another process runs does not count against the bound.
    const warm = evaluateSpendWindow(input);
    expect(warm).toMatchObject({ ok: true, value: { paused: false, spentUsd: 0.0035 } });
    let best = Number.POSITIVE_INFINITY;
    let result = warm;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const started = process.cpuUsage();
      result = evaluateSpendWindow(input);
      const spent = process.cpuUsage(started);
      const cpuMs = (spent.user + spent.system) / 1_000;
      if (cpuMs < best) best = cpuMs;
    }
    expect(result).toMatchObject({ ok: true, value: { paused: false, spentUsd: 0.0035 } });
    expect(best).toBeLessThan(200);
  }, 30_000);
});
