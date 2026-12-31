// ───────────────────────────────────────────────────────────────────
// MODULE: Queue Priority Tests
// ───────────────────────────────────────────────────────────────────
//
// A queued request may carry a priority of high, normal or low, set only by
// `bots enqueue`. A bot with a spend window runs its high waiting requests
// first when the window cannot cover them all, inside the slots it already
// holds. A pass over requests with none marked high or low reads no spend
// and no run record for the order.

import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { buildRequest, validateRequest } from '../lib/request-record.js';
import { enqueueFromCheckout, orderInboxByPriority } from '../lib/request-queue.js';
import { spendWindowFile, windowSpend, windowSpendAndGuess } from '../lib/spend-window.js';
import { writeRunRecord } from '../lib/run-record.js';
import { newRunId } from '../lib/runner.js';
import { drain, entries, queueOf } from './queue-support.js';
import { writeRecord } from './status-support.js';
import { BOTS_CLI, botWorld, IDENTITY, runCli, writeBot } from './runner-support.js';
import { cleanupTemp } from './support.js';

import type { InboxEntry } from '../lib/request-queue.js';
import type { RunOutcome } from '../lib/runner.js';
import type { BotWorld } from './runner-support.js';

afterEach(cleanupTemp);

const target = { identity: IDENTITY, path: '/tmp/checkout' };
const CLOCK = new Date('2026-12-30T12:00:00.000Z');
const HOUR = 3_600_000;
const MINUTE = 60_000;

const cli = createRequire(import.meta.url)(BOTS_CLI) as { parseArgs: (argv: string[]) => unknown };

describe('request record priority', () => {
  it('accepts each of the three values and refuses any other', () => {
    const base = { workflowId: 'review', source: 'webhook', eventId: 'evt-1', target };
    for (const priority of ['high', 'normal', 'low'] as const) {
      const built = buildRequest({ ...base, priority });
      expect(built.ok, priority).toBe(true);
      if (!built.ok) continue;
      expect(built.value.priority).toBe(priority);
      expect(validateRequest(JSON.parse(JSON.stringify(built.value)))).toEqual(built);
    }
    const valid = buildRequest(base);
    if (!valid.ok) throw new Error(valid.reason);
    for (const bad of ['urgent', '', 42, null]) {
      expect(buildRequest({ ...base, priority: bad as never }), String(bad)).toMatchObject({ ok: false, reason: 'request-field-invalid', detail: 'priority' });
      expect(validateRequest({ ...valid.value, priority: bad }), String(bad)).toMatchObject({ ok: false, reason: 'request-field-invalid', detail: 'priority' });
    }
  });

  it('changes no id and no dedupe key and rebuilds an old request to the same bytes', () => {
    const base = { workflowId: 'review', source: 'webhook', eventId: 'evt-1', target, now: CLOCK };
    const plain = buildRequest(base);
    const high = buildRequest({ ...base, priority: 'high' });
    const low = buildRequest({ ...base, priority: 'low' });
    if (!plain.ok || !high.ok || !low.ok) throw new Error('build failed');
    expect(high.value.id).toBe(plain.value.id);
    expect(low.value.id).toBe(plain.value.id);
    expect(high.value.idempotencyKey).toBe(plain.value.idempotencyKey);
    expect('priority' in plain.value).toBe(false);

    const stored = '{"schemaVersion":1,"id":"rq-7621ff5a9e4f6725d9b21d5605b3f16d","kind":"run","workflowId":"review","prompt":"Look at the change.","source":"webhook","origin":null,"enqueuedAt":"2026-12-01T08:00:00.000Z","target":{"identity":"acme/tool","path":"/tmp/checkout"},"firedSlot":null,"idempotencyKey":"webhook:evt-1","delivery":null,"attempts":0}';
    expect(validateRequest(JSON.parse(stored))).toEqual({ ok: true, value: JSON.parse(stored) });
    const rebuilt = buildRequest({ workflowId: 'review', source: 'webhook', eventId: 'evt-1', prompt: 'Look at the change.', target, now: new Date('2026-12-01T08:00:00.000Z') });
    expect(rebuilt.ok && JSON.stringify(rebuilt.value)).toBe(stored);
  });
});

/** Write one finished run record of a bot with the metered cost and source given. */
function recordWithCost(world: BotWorld, botId: string, runId: string, costUsd: number | null, costSource: string | null, dispatchedAt: string): void {
  const base = writeRecord(world.stateRoot, { identity: IDENTITY, botId, runId, dispatchedAt, repositoryPath: '/repo' });
  const full = { ...base, budget: { ...base.budget, measured: { ...base.budget.measured, costUsd, costSource } } };
  const written = writeRunRecord(world.stateRoot, full);
  if (!written.ok) throw new Error(written.reason);
}

describe('window spend and cost guess', () => {
  it('reads the spend sum and the highest run cost from one walk over the records', () => {
    const world = botWorld();
    const at = new Date(CLOCK.getTime() - HOUR).toISOString();
    recordWithCost(world, 'ticker', 'run-a', 1, 'executor@metered', at);
    recordWithCost(world, 'ticker', 'run-b', 3, 'executor@metered', at);
    recordWithCost(world, 'ticker', 'run-c', 2, 'gateway', at);
    const input = { stateRoot: world.stateRoot, identity: IDENTITY, botId: 'ticker', windowHours: 24, now: CLOCK };
    expect(windowSpendAndGuess(input)).toEqual({ ok: true, value: { spentUsd: 4, highestRunCostUsd: 3 } });
    expect(windowSpend(input)).toEqual({ ok: true, value: 4 });
  });

  it('guesses no cost when the window holds no qualifying run', () => {
    const world = botWorld();
    recordWithCost(world, 'ticker', 'run-old', 5, 'executor@metered', new Date(CLOCK.getTime() - 48 * HOUR).toISOString());
    recordWithCost(world, 'ticker', 'run-sub', 4, 'executor@subscription', new Date(CLOCK.getTime() - HOUR).toISOString());
    recordWithCost(world, 'ticker', 'run-null', null, null, new Date(CLOCK.getTime() - HOUR).toISOString());
    const input = { stateRoot: world.stateRoot, identity: IDENTITY, botId: 'ticker', windowHours: 24, now: CLOCK };
    expect(windowSpendAndGuess(input)).toEqual({ ok: true, value: { spentUsd: 0, highestRunCostUsd: null } });
  });
});

function entry(name: string, botId: string, priority: string | null, options: { at?: string; conversationId?: string | null } = {}): InboxEntry {
  return {
    name,
    at: options.at ?? new Date(CLOCK.getTime() - MINUTE).toISOString(),
    conversationId: options.conversationId ?? null,
    idempotencyKey: `key-${name}`,
    workflowId: botId,
    priority,
  };
}

describe('orderInboxByPriority', () => {
  it('ranks high then normal then low inside the slots a bot already holds', () => {
    const entries = [
      entry('a.json', 'bot-a', 'low'),
      entry('b.json', 'bot-b', 'high'),
      entry('c.json', 'bot-a', 'high'),
      entry('d.json', 'bot-a', 'normal'),
      entry('e.json', 'bot-a', 'normal'),
      entry('f.json', 'bot-b', 'low'),
    ];
    expect(orderInboxByPriority(entries, new Set(['bot-a']), CLOCK)).toEqual(['c.json', 'b.json', 'd.json', 'e.json', 'a.json', 'f.json']);
  });

  it('counts a low request older than the wait age bound as normal', () => {
    const old = new Date(CLOCK.getTime() - 7 * HOUR).toISOString();
    const recent = new Date(CLOCK.getTime() - HOUR).toISOString();
    const entries = [
      entry('old.json', 'bot-a', 'low', { at: old }),
      entry('new.json', 'bot-a', 'normal', { at: recent }),
    ];
    expect(orderInboxByPriority(entries, new Set(['bot-a']), CLOCK)).toEqual(['old.json', 'new.json']);
  });

  it('keeps the requests of one conversation in mutual send order', () => {
    const entries = [
      entry('a.json', 'bot-a', 'low', { conversationId: 'conv-1' }),
      entry('b.json', 'bot-a', 'high', { conversationId: 'conv-2' }),
      entry('c.json', 'bot-a', 'normal', { conversationId: 'conv-1' }),
    ];
    expect(orderInboxByPriority(entries, new Set(['bot-a']), CLOCK)).toEqual(['b.json', 'a.json', 'c.json']);
  });
});

describe('bots enqueue --priority', () => {
  it('writes the priority and refuses a bad value and the git forms', () => {
    const world = botWorld();
    const ok = runCli(world, ['enqueue', 'manual-ok', '--source', 'manual', '--key', 'k1', '--priority', 'high']);
    expect(ok.status, ok.stderr).toBe(0);
    const [name] = entries(queueOf(world).inbox);
    const stored = JSON.parse(readFileSync(join(queueOf(world).inbox, name as string), 'utf8')) as { priority?: string };
    expect(stored.priority).toBe('high');

    expect(cli.parseArgs(['enqueue', 'manual-ok', '--source', 'manual', '--key', 'k2', '--priority', 'urgent'])).toEqual({ error: '--priority takes high, normal or low' });
    expect(cli.parseArgs(['enqueue', '--git-commit', 'abc123', '--priority', 'high'])).toEqual({ error: '--git-commit takes no --priority' });
    expect(cli.parseArgs(['enqueue', '--git-rewrite', 'amend', '--priority', 'high'])).toEqual({ error: '--git-rewrite takes no --priority' });
  });
});

function botWithWindow(id: string, cap: number): string {
  return ['---', `id: ${id}`, 'trigger: {kind: manual}', 'runtime: {kind: cli-codex}', 'isolation: shared', `budget: {maxWindowCostUsd: ${cap}, windowHours: 24}`, '---', 'Do the work.', ''].join('\n');
}

function botPlain(id: string): string {
  return ['---', `id: ${id}`, 'trigger: {kind: manual}', 'runtime: {kind: cli-codex}', 'isolation: shared', '---', 'Do the work.', ''].join('\n');
}

function completedRun(): RunOutcome {
  return { kind: 'completed', runId: newRunId(), recordPath: null, answer: null };
}

describe('drain with priority', () => {
  it('runs a later high before an earlier low and keeps every other bot in its place', async () => {
    const world = botWorld();
    writeBot(world, 'windowed', botWithWindow('windowed', 4));
    writeBot(world, 'fresh', botWithWindow('fresh', 1));
    writeBot(world, 'plain', botPlain('plain'));
    writeBot(world, 'covering', botWithWindow('covering', 100));
    writeBot(world, 'quiet', botWithWindow('quiet', 1));

    // A past run of windowed and of covering cost $3 inside the window.
    recordWithCost(world, 'windowed', 'run-windowed', 3, 'executor@metered', new Date(CLOCK.getTime() - HOUR).toISOString());
    recordWithCost(world, 'covering', 'run-covering', 3, 'executor@metered', new Date(CLOCK.getTime() - HOUR).toISOString());

    // The window record of quiet is damaged: a scan that read it would refuse.
    const quietState = spendWindowFile(world.stateRoot, IDENTITY, 'quiet');
    mkdirSync(dirname(quietState), { recursive: true });
    writeFileSync(quietState, '{broken');

    const send = (botId: string, eventId: string, priority: 'high' | 'normal' | 'low' | null, at: Date, conversationId: string | null = null): string => {
      const sent = enqueueFromCheckout(world.checkoutRoot, {
        workflowId: botId,
        source: 'webhook',
        eventId,
        ...(priority !== null ? { priority } : {}),
        ...(conversationId !== null ? { conversationId } : {}),
        now: at,
      }, world.env);
      if (!sent.ok) throw new Error(sent.reason);
      return sent.value.requestId;
    };
    const at = (ms: number) => new Date(CLOCK.getTime() + ms);

    const wOldLow = send('windowed', 'evt-w-oldlow', 'low', at(-7 * HOUR));
    const pLow = send('plain', 'evt-p-low', 'low', at(-6 * HOUR));
    const pHigh = send('plain', 'evt-p-high', 'high', at(-6 * HOUR + MINUTE));
    const wLow = send('windowed', 'evt-w-low', 'low', at(-2 * HOUR));
    const wHigh = send('windowed', 'evt-w-high', 'high', at(-2 * HOUR + MINUTE));
    const wConvA = send('windowed', 'evt-w-conva', 'normal', at(-2 * HOUR + 2 * MINUTE), 'conv-1');
    const wConvB = send('windowed', 'evt-w-convb', 'normal', at(-2 * HOUR + 3 * MINUTE), 'conv-1');
    const wNormal = send('windowed', 'evt-w-normal', 'normal', at(-2 * HOUR + 4 * MINUTE));
    const fLow = send('fresh', 'evt-f-low', 'low', at(-HOUR));
    const fHigh = send('fresh', 'evt-f-high', 'high', at(-HOUR + MINUTE));
    const cLow = send('covering', 'evt-c-low', 'low', at(-30 * MINUTE));
    const cHigh = send('covering', 'evt-c-high', 'high', at(-30 * MINUTE + MINUTE));
    const q1 = send('quiet', 'evt-q-1', null, at(-10 * MINUTE));
    const q2 = send('quiet', 'evt-q-2', null, at(-10 * MINUTE + MINUTE));

    const report = await drain(world, { clock: () => CLOCK, runBot: async () => completedRun() });
    if (!report.ok) throw new Error(report.reason);
    const ran = report.value.lines.filter((line) => line.outcome === 'ran').map((line) => line.requestId);
    expect(ran).toEqual([wHigh, pLow, pHigh, wOldLow, wConvA, wConvB, wNormal, wLow, fHigh, fLow, cLow, cHigh, q1, q2]);
  });

  it('keeps the send order and returns a normal report when the window record is damaged', async () => {
    const world = botWorld();
    writeBot(world, 'broken', botWithWindow('broken', 1));
    const stateFile = spendWindowFile(world.stateRoot, IDENTITY, 'broken');
    mkdirSync(dirname(stateFile), { recursive: true });
    writeFileSync(stateFile, '{broken');

    const send = (eventId: string, priority: 'high' | 'low', at: Date): string => {
      const sent = enqueueFromCheckout(world.checkoutRoot, { workflowId: 'broken', source: 'webhook', eventId, priority, now: at }, world.env);
      if (!sent.ok) throw new Error(sent.reason);
      return sent.value.requestId;
    };
    const lowId = send('evt-b-low', 'low', new Date(CLOCK.getTime() - 2 * HOUR));
    const highId = send('evt-b-high', 'high', new Date(CLOCK.getTime() - 2 * HOUR + MINUTE));

    const report = await drain(world, { clock: () => CLOCK, runBot: async () => completedRun() });
    if (!report.ok) throw new Error(report.reason);
    const ran = report.value.lines.filter((line) => line.outcome === 'ran').map((line) => line.requestId);
    expect(ran).toEqual([lowId, highId]);
  });
});
