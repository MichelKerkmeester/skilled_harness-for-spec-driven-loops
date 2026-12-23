// ───────────────────────────────────────────────────────────────────
// MODULE: Provider Reset Delay Tests
// ───────────────────────────────────────────────────────────────────
//
// A provider outage that states a reset time should defer its queued request
// until that time, up to seven days away, while any value the queue cannot
// trust falls back to the ten-minute provider floor.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import * as executorAudit from '../../../system-deep-loop/runtime/lib/deep-loop/executor-audit.js';
import { parseExecutorConfig } from '../../../system-deep-loop/runtime/lib/deep-loop/executor-config.js';
import { dispatchHeadless } from '../lib/dispatch.js';
import { routeOutcome } from '../lib/request-drain.js';
import * as requestQueue from '../lib/request-queue.js';
import { enqueueFromCheckout, PROVIDER_WAIT_MIN_MS } from '../lib/request-queue.js';
import { COST_CAPPED, PROVIDER_UNAVAILABLE } from '../lib/run-record.js';
import { runBot } from '../lib/runner.js';
import { drain, queueOf } from './queue-support.js';
import { botWorld } from './runner-support.js';
import { cleanupTemp, tempDir, TEST_MARKER_ENV } from './support.js';

import type { CommandBuilder } from '../lib/dispatch.js';
import type { RunOutcome } from '../lib/runner.js';

afterEach(cleanupTemp);

const MINUTE = 60_000;
const MAX_RESET_MS = 7 * 24 * 60 * 60_000;

const extractProviderResetAt = (executorAudit as unknown as {
  extractProviderResetAt?: (stdout: string, stderr: string, nowMs: number) => number | null;
}).extractProviderResetAt;

function extract(stdout: string, stderr: string, nowMs: number): number | null {
  if (extractProviderResetAt === undefined) throw new Error('extractProviderResetAt is not exported');
  return extractProviderResetAt(stdout, stderr, nowMs);
}

function providerResetMaxMs(): unknown {
  return (requestQueue as unknown as Record<string, unknown>).PROVIDER_RESET_MAX_MS;
}

function localTime(year: number, month: number, day: number, hour: number, minute = 0): number {
  return new Date(year, month, day, hour, minute, 0, 0).getTime();
}

function failedOutcome(reason: string, resetAt?: unknown): RunOutcome {
  return {
    kind: 'failed',
    reason,
    class: 'environment',
    runId: 'run-reset',
    recordPath: null,
    recursionGuard: false,
    ...(resetAt !== undefined ? { resetAt } : {}),
  } as unknown as RunOutcome;
}

function send(world: ReturnType<typeof botWorld>, eventId: string): string {
  const sent = enqueueFromCheckout(world.checkoutRoot, { workflowId: 'manual-ok', source: 'webhook', eventId }, world.env);
  if (!sent.ok) throw new Error(sent.reason);
  return sent.value.requestId;
}

function dispatchWorld(initialLog = '', buildCommand: () => { command: string; args: string[] } = () => ({ command: process.execPath, args: ['-e', 'process.exit(0)'] })) {
  const root = tempDir('bots-reset-dispatch-');
  const cwd = join(root, 'work');
  const tmp = join(root, 'tmp');
  const home = join(root, 'home');
  for (const folder of [cwd, tmp, home]) mkdirSync(folder);
  const stateLogPath = join(root, 'state.jsonl');
  writeFileSync(stateLogPath, initialLog, 'utf8');
  return {
    root,
    input: {
      executor: parseExecutorConfig({ kind: 'cli-pi', model: 'opencode-go/deepseek-v4.1-flash', sandboxMode: 'workspace-write', timeoutSeconds: 30 }),
      prompt: 'Do the work.',
      cwd,
      runId: 'reset-dispatch-run',
      parentEnv: { PATH: '/usr/bin:/bin:/usr/sbin:/sbin', HOME: home, TMPDIR: tmp, ...TEST_MARKER_ENV },
      boundSeconds: 30,
      boundIsBudget: false,
      stateLogPath,
      receiptDir: join(root, 'receipts'),
      stdoutLogPath: join(root, 'stdout.log'),
      guard: { ancestryCmdlines: [], statePaths: [] },
      buildCommand,
    },
  };
}

function inboxRecord(world: ReturnType<typeof botWorld>, requestId: string): { id: string; attempts: number; notBefore?: string; deferrals?: number; waitCause?: string } {
  return JSON.parse(readFileSync(join(queueOf(world).inbox, `${requestId}.json`), 'utf8')) as {
    id: string;
    attempts: number;
    notBefore?: string;
    deferrals?: number;
    waitCause?: string;
  };
}

describe('provider reset time', () => {
  it('extracts resetAt from a structured result event and a prose usage-limit line', () => {
    const now = localTime(2026, 11, 17, 9);
    const resetAt = now + 2 * 60 * MINUTE;
    const structured = JSON.stringify({
      type: 'result',
      is_error: true,
      result: 'Claude AI usage limit reached',
      resetsAt: resetAt,
    });
    expect(extract(structured, '', now)).toBe(resetAt);

    const seconds = Math.floor((now + 3 * 60 * MINUTE) / 1000);
    const structuredSeconds = JSON.stringify({ type: 'error', resets_at: seconds });
    expect(extract(structuredSeconds, '', now)).toBe(seconds * 1000);

    expect(extract('', 'Error: rate limit reached, try again at 11:26 AM', now)).toBe(localTime(2026, 11, 17, 11, 26));
    expect(extract('', 'Claude AI usage limit reached, resets at 5pm', now)).toBe(localTime(2026, 11, 17, 17));
  });

  it('dispatch carries resetAt from the row to the provider-unavailable outcome', async () => {
    const resetAt = Date.now() + 45 * MINUTE;
    const row = {
      type: 'event',
      event: 'dispatch_failure',
      reason: 'crash',
      iteration: 1,
      detail: 'executor exited with status 1',
      executorUnavailable: true,
      matchedMarker: 'rate limit',
      resetAt,
      timestamp: new Date().toISOString(),
    };
    const world = dispatchWorld(`${JSON.stringify(row)}\n`);
    const outcome = await dispatchHeadless(world.input);
    expect(outcome).toMatchObject({
      clean: false,
      reason: PROVIDER_UNAVAILABLE,
      detail: 'rate limit',
      resetAt,
    });
  });

  it('runBot carries resetAt only on provider-unavailable failed outcomes', async () => {
    const world = botWorld();
    const resetAt = Date.now() + 90 * MINUTE;
    const payload = JSON.stringify({
      type: 'result',
      is_error: true,
      result: 'Claude AI usage limit reached',
      resetsAt: resetAt,
    });
    const limited: CommandBuilder = () => ({
      command: process.execPath,
      args: ['-e', `process.stdout.write(${JSON.stringify(`${payload}\n`)}); process.exit(1)`],
    });
    const outcome = await runBot(world.input('manual-ok', { buildCommand: limited }));
    expect(outcome).toMatchObject({ kind: 'failed', reason: PROVIDER_UNAVAILABLE, resetAt });

    const crashed: CommandBuilder = () => ({
      command: process.execPath,
      args: ['-e', "process.stderr.write('Error: something broke\\n'); process.exit(1)"],
    });
    const crash = await runBot(world.input('manual-ok', { buildCommand: crashed }));
    expect(crash).toMatchObject({ kind: 'failed', reason: 'crash' });
    expect(Object.hasOwn(crash, 'resetAt')).toBe(false);
  });

  it('other failure reasons omit resetAt', async () => {
    const cleanWorld = dispatchWorld();
    const cleanOutcome = await dispatchHeadless(cleanWorld.input);
    expect(cleanOutcome).toMatchObject({ clean: true, reason: null });
    expect(Object.hasOwn(cleanOutcome, 'resetAt')).toBe(false);

    const crashWorld = dispatchWorld('', () => ({
      command: process.execPath,
      args: ['-e', "process.stderr.write('Error: something broke\\n'); process.exit(1)"],
    }));
    const crashOutcome = await dispatchHeadless(crashWorld.input);
    expect(crashOutcome).toMatchObject({ clean: false, reason: 'crash' });
    expect(Object.hasOwn(crashOutcome, 'resetAt')).toBe(false);

    const now = Date.now();
    const resetAt = now + 30 * MINUTE;
    expect(routeOutcome(failedOutcome(PROVIDER_UNAVAILABLE, resetAt), { now: new Date(now) })).toEqual({
      kind: 'defer',
      cause: PROVIDER_UNAVAILABLE,
      minDelayMs: 30 * MINUTE,
    });
  });

  it('honors a stated reset time up to seven days and persists the wait across a restart', async () => {
    const world = botWorld();
    const requestId = send(world, 'evt-reset-wait');
    const base = Date.now();
    const resetAt = base + 30 * MINUTE;
    const providerDown = async (): Promise<RunOutcome> => failedOutcome(PROVIDER_UNAVAILABLE, resetAt);

    const first = await drain(world, { runBot: providerDown, clock: () => new Date(base) });
    if (!first.ok) throw new Error(first.reason);
    expect(first.value.lines).toMatchObject([{ requestId, outcome: 'deferred', reason: PROVIDER_UNAVAILABLE }]);
    const record = inboxRecord(world, requestId);
    expect(record).toMatchObject({
      id: requestId,
      attempts: 0,
      deferrals: 1,
      waitCause: PROVIDER_UNAVAILABLE,
      notBefore: new Date(base + 30 * MINUTE).toISOString(),
    });
    const inboxPath = join(queueOf(world).inbox, `${requestId}.json`);
    const persisted = readFileSync(inboxPath, 'utf8');

    let calls = 0;
    const completed = async (): Promise<RunOutcome> => {
      calls += 1;
      return { kind: 'completed', runId: 'run-after-wait', recordPath: null, answer: null };
    };
    const early = await drain(world, { runBot: completed, clock: () => new Date(resetAt - 1) });
    if (!early.ok) throw new Error(early.reason);
    expect(calls).toBe(0);
    expect(early.value.lines).toEqual([]);
    expect(readFileSync(inboxPath, 'utf8')).toBe(persisted);

    const due = await drain(world, { runBot: completed, clock: () => new Date(resetAt) });
    if (!due.ok) throw new Error(due.reason);
    expect(calls).toBe(1);
    expect(due.value.lines).toMatchObject([{ requestId, outcome: 'ran' }]);
    expect(existsSync(join(queueOf(world).done, `${requestId}.json`))).toBe(true);
  });

  it('omits resetAt for a past, unparseable, non-integer or too-far reset', async () => {
    const now = Date.now();
    const nowDate = new Date(now);
    const tooFar = now + 8 * 24 * 60 * MINUTE;
    const control = now + 30 * MINUTE;
    expect(routeOutcome(failedOutcome(PROVIDER_UNAVAILABLE, control), { now: nowDate })).toEqual({
      kind: 'defer',
      cause: PROVIDER_UNAVAILABLE,
      minDelayMs: 30 * MINUTE,
    });

    for (const resetAt of [undefined, Number.NaN, Number.POSITIVE_INFINITY, 1.5, -5, 0, '123', now - MINUTE, tooFar]) {
      expect(routeOutcome(failedOutcome(PROVIDER_UNAVAILABLE, resetAt), { now: nowDate })).toEqual({
        kind: 'defer',
        cause: PROVIDER_UNAVAILABLE,
        minDelayMs: PROVIDER_WAIT_MIN_MS,
      });
    }

    for (const invalid of ['123', 1.5, -5, 0, Number.MAX_SAFE_INTEGER + 1, null]) {
      const row = {
        type: 'event',
        event: 'dispatch_failure',
        reason: 'crash',
        iteration: 1,
        executorUnavailable: true,
        matchedMarker: 'rate limit',
        resetAt: invalid,
        timestamp: new Date().toISOString(),
      };
      const world = dispatchWorld(`${JSON.stringify(row)}\n`);
      const outcome = await dispatchHeadless(world.input);
      expect(outcome).toMatchObject({ clean: false, reason: PROVIDER_UNAVAILABLE, detail: 'rate limit' });
      expect(Object.hasOwn(outcome, 'resetAt')).toBe(false);
    }
  });

  it('uses the ten-minute floor when the stated reset is sooner or absent', async () => {
    const now = Date.now();
    const nowDate = new Date(now);
    expect(routeOutcome(failedOutcome(PROVIDER_UNAVAILABLE, now + 30 * MINUTE), { now: nowDate })).toEqual({
      kind: 'defer',
      cause: PROVIDER_UNAVAILABLE,
      minDelayMs: 30 * MINUTE,
    });

    for (const resetAt of [undefined, now, now + 2 * MINUTE, now + PROVIDER_WAIT_MIN_MS]) {
      expect(routeOutcome(failedOutcome(PROVIDER_UNAVAILABLE, resetAt), { now: nowDate })).toEqual({
        kind: 'defer',
        cause: PROVIDER_UNAVAILABLE,
        minDelayMs: PROVIDER_WAIT_MIN_MS,
      });
    }

    const world = botWorld();
    const requestId = send(world, 'evt-soon-reset');
    const base = Date.now();
    const soon = async (): Promise<RunOutcome> => failedOutcome(PROVIDER_UNAVAILABLE, base + 2 * MINUTE);
    const report = await drain(world, { runBot: soon, clock: () => new Date(base) });
    if (!report.ok) throw new Error(report.reason);
    expect(inboxRecord(world, requestId)).toMatchObject({
      attempts: 0,
      notBefore: new Date(base + PROVIDER_WAIT_MIN_MS).toISOString(),
    });
  });

  it('pins PROVIDER_RESET_MAX_MS at seven days', () => {
    expect(providerResetMaxMs()).toBe(604_800_000);
    expect(providerResetMaxMs()).toBe(MAX_RESET_MS);
  });

  it('ignores a reset time in a tool result and ordinary report prose', () => {
    const now = localTime(2026, 11, 17, 9);
    const toolResult = JSON.stringify({
      type: 'user',
      message: {
        content: [{ type: 'tool_result', content: 'docs say: usage limit reached, resets at 5pm' }],
      },
    });
    expect(extract(toolResult, '', now)).toBeNull();
    const report = 'Provider summary: the dashboard says resets at 5pm and try again at 11:26 AM';
    expect(extract(report, '', now)).toBeNull();
  });

  it('honors the seven-day cap exactly and ignores one millisecond more', () => {
    const now = Date.now();
    const nowDate = new Date(now);
    const max = providerResetMaxMs() as number;
    expect(max).toBe(MAX_RESET_MS);
    expect(routeOutcome(failedOutcome(PROVIDER_UNAVAILABLE, now + max), { now: nowDate })).toEqual({
      kind: 'defer',
      cause: PROVIDER_UNAVAILABLE,
      minDelayMs: max,
    });
    expect(routeOutcome(failedOutcome(PROVIDER_UNAVAILABLE, now + max + 1), { now: nowDate })).toEqual({
      kind: 'defer',
      cause: PROVIDER_UNAVAILABLE,
      minDelayMs: PROVIDER_WAIT_MIN_MS,
    });
  });

  it('cost-capped still quarantines with resetAt present', () => {
    const now = Date.now();
    const resetAt = now + 30 * MINUTE;
    const options = { now: new Date(now) };
    expect(routeOutcome(failedOutcome(PROVIDER_UNAVAILABLE, resetAt), options)).toEqual({
      kind: 'defer',
      cause: PROVIDER_UNAVAILABLE,
      minDelayMs: 30 * MINUTE,
    });
    expect(routeOutcome(failedOutcome(COST_CAPPED, resetAt), options)).toEqual({
      kind: 'quarantine',
      reason: COST_CAPPED,
      detail: null,
    });
  });
});
