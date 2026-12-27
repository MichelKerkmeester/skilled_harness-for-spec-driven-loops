// ───────────────────────────────────────────────────────────────────
// MODULE: Spend Window Tests
// ───────────────────────────────────────────────────────────────────
//
// A bot's spend is summed across a rolling window of run records and the
// credential gateway's spend ledger, then paused through the existing paused
// switch with one inbox notice. The fixtures are run records written under a
// temp state root, a fake gateway ledger under the gateway spend folder and
// an injected clock. No test starts a model, reaches a network service or
// spends anything.

import { existsSync, mkdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { answerItem } from '../lib/answer.js';
import { gatewayPaths, readGatewaySpend } from '../lib/gateway.js';
import { listNeedsYouItems, needsYouState, readNeedsYouItem } from '../lib/needs-you.js';
import { readRunRecord, writeRunRecord } from '../lib/run-record.js';
import { runBot } from '../lib/runner.js';
import { evaluateSpendWindow, nextSharedSpend, parseSharedSpend, readSpendWindowState, recordSpendResume, spendWindowFile, windowSpend, writeSpendWindowState } from '../lib/spend-window.js';
import { identityStatePaths } from '../lib/state-root.js';
import { clearSwitch, readSwitch, switchFile } from '../lib/switches.js';
import { approveBots, botWorld, filesUnder, IDENTITY, runCli, stubRunCount, writeBot } from './runner-support.js';
import { writeRecord } from './status-support.js';
import { cleanupTemp, tempDir } from './support.js';

import type { Budget } from '../lib/definition.js';
import type { RunRecord } from '../lib/run-record.js';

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

function writeCostRecord(
  stateRoot: string,
  options: {
    runId: string;
    dispatchedAt: string;
    costUsd: number | null;
    costSource: string | null;
    botId?: string;
    identity?: string;
    requestId?: string | null;
  },
): RunRecord {
  const identity = options.identity ?? IDENTITY;
  const base = writeRecord(stateRoot, {
    identity,
    botId: options.botId ?? BOT,
    runId: options.runId,
    dispatchedAt: options.dispatchedAt,
    repositoryPath: '/repo',
  });
  const record: RunRecord = {
    ...base,
    request: { ...base.request, requestId: options.requestId ?? null },
    budget: {
      ...base.budget,
      measured: { ...base.budget.measured, costUsd: options.costUsd, costSource: options.costSource },
    },
  };
  const written = writeRunRecord(stateRoot, record);
  if (!written.ok) throw new Error(`${written.reason} ${written.detail ?? ''}`);
  return record;
}

function writeLedgerFixture(
  stateRoot: string,
  key: string,
  spentUsd: number,
  updatedAt: string,
  extra: Record<string, unknown> = {},
  identity = IDENTITY,
): void {
  const paths = gatewayPaths(stateRoot, identity);
  mkdirSync(paths.spend, { recursive: true });
  const ledger = {
    key,
    spentUsd,
    runs: {},
    inflight: {},
    capped: null,
    updatedAt,
    ...extra,
  };
  writeFileSync(join(paths.spend, `${key}.json`), JSON.stringify(ledger));
}

function spendItems(stateRoot: string, now: Date, botId = BOT) {
  return listNeedsYouItems(stateRoot, IDENTITY, now).items.filter(
    (entry) => entry.item.botId === botId && entry.item.question.startsWith(`Bot ${botId} reached its spend window`),
  );
}

describe('spend window fixtures', () => {
  it('smoke: reads the run record and the fake gateway ledger fixture back', () => {
    const root = freshRoot();
    writeCostRecord(root, {
      runId: 'smoke-1',
      dispatchedAt: new Date(NOW.getTime() - HOUR).toISOString(),
      costUsd: 1,
      costSource: 'executor@metered',
    });
    writeLedgerFixture(root, 'request-req-smoke', 2, new Date(NOW.getTime() - HOUR).toISOString());

    const record = readRunRecord(root, IDENTITY, 'smoke-1');
    expect(record.ok).toBe(true);
    const ledger = readGatewaySpend(root, IDENTITY);
    expect(ledger).toMatchObject({ ok: true, value: [{ requestId: 'req-smoke', usd: 2, botId: null }] });
  });

  it('sums metered records and one gateway request, skipping subscription, unknown, null and gateway records', () => {
    const root = freshRoot();
    const inside = new Date(NOW.getTime() - 30 * 60 * 1000).toISOString();
    // $3 of subscription records, $2 of unknown-basis records and one null-cost metered record never count.
    writeCostRecord(root, { runId: 'sub-1', dispatchedAt: inside, costUsd: 2, costSource: 'executor@subscription' });
    writeCostRecord(root, { runId: 'sub-2', dispatchedAt: inside, costUsd: 1, costSource: 'tokens@2026-12-12@subscription' });
    writeCostRecord(root, { runId: 'unknown-1', dispatchedAt: inside, costUsd: 2, costSource: 'executor@unknown' });
    writeCostRecord(root, { runId: 'null-metered', dispatchedAt: inside, costUsd: null, costSource: 'executor@metered' });
    // $1 of metered spend counts.
    writeCostRecord(root, { runId: 'metered-1', dispatchedAt: inside, costUsd: 1, costSource: 'executor@metered' });
    // One $2 gateway request over two attempt records counts once, from the ledger, never from the records.
    writeLedgerFixture(root, 'request-req-gw', 2, new Date(NOW.getTime() - 20 * 60 * 1000).toISOString());
    writeCostRecord(root, { runId: 'gw-attempt-1', dispatchedAt: inside, costUsd: 1, costSource: 'gateway', requestId: 'req-gw' });
    writeCostRecord(root, { runId: 'gw-attempt-2', dispatchedAt: new Date(NOW.getTime() - 20 * 60 * 1000).toISOString(), costUsd: 1, costSource: 'gateway', requestId: 'req-gw' });

    expect(windowSpend({ stateRoot: root, identity: IDENTITY, botId: BOT, windowHours: 24, now: NOW })).toEqual({ ok: true, value: 3 });
    const entries = readGatewaySpend(root, IDENTITY);
    if (!entries.ok) throw new Error(entries.reason);
    expect(entries.value).toEqual([
      {
        botId: BOT,
        requestId: 'req-gw',
        runId: null,
        readyId: null,
        usd: 2,
        at: new Date(NOW.getTime() - 20 * 60 * 1000).toISOString(),
      },
    ]);
  });

  it('counts two ready ledgers owned through their runs, each net of carried spend from another host', () => {
    const root = freshRoot();
    const inside = new Date(NOW.getTime() - 20 * 60 * 1000).toISOString();
    writeLedgerFixture(root, 'ready-ready-a', 0.012, inside, { carriedUsd: 0.008, runs: { 'attempt-a': {} } });
    writeLedgerFixture(root, 'ready-ready-b', 0.03, inside, { carriedUsd: 0.01, runs: { 'attempt-b': {} } });
    writeCostRecord(root, { runId: 'attempt-a', dispatchedAt: inside, costUsd: 1, costSource: 'gateway' });
    writeCostRecord(root, { runId: 'attempt-b', dispatchedAt: inside, costUsd: 1, costSource: 'gateway' });
    expect(windowSpend({ stateRoot: root, identity: IDENTITY, botId: BOT, windowHours: 24, now: NOW })).toEqual({ ok: true, value: 0.024 });
  });

  it('places a ready ledger run twice on this host at its latest attempt, not its earliest', () => {
    const root = freshRoot();
    const before = new Date(NOW.getTime() - 30 * HOUR).toISOString();
    const inside = new Date(NOW.getTime() - HOUR).toISOString();
    writeLedgerFixture(root, 'ready-ready-twice', 0.05, inside, { runs: { 'attempt-old': {}, 'attempt-new': {} } });
    writeCostRecord(root, { runId: 'attempt-old', dispatchedAt: before, costUsd: 1, costSource: 'gateway' });
    writeCostRecord(root, { runId: 'attempt-new', dispatchedAt: inside, costUsd: 1, costSource: 'gateway' });
    expect(windowSpend({ stateRoot: root, identity: IDENTITY, botId: BOT, windowHours: 24, now: NOW })).toEqual({ ok: true, value: 0.05 });
    expect(readGatewaySpend(root, IDENTITY)).toMatchObject({ ok: true, value: [{ readyId: 'ready-twice', at: inside }] });
  });

  it('does not count a metered run whose cost is null, unpriced or unreported', () => {
    const root = freshRoot();
    const inside = new Date(NOW.getTime() - HOUR).toISOString();
    writeCostRecord(root, { runId: 'unpriced', dispatchedAt: inside, costUsd: null, costSource: 'unpriced:claude-test-model' });
    writeCostRecord(root, { runId: 'unreported', dispatchedAt: inside, costUsd: null, costSource: 'unreported' });
    writeCostRecord(root, { runId: 'parse-error', dispatchedAt: inside, costUsd: null, costSource: 'parse-error' });
    expect(windowSpend({ stateRoot: root, identity: IDENTITY, botId: BOT, windowHours: 24, now: NOW })).toEqual({ ok: true, value: 0 });
  });

  it('sums only spend inside the rolling window and only after the resume floor, keyed on dispatch time', () => {
    const root = freshRoot();
    writeCostRecord(root, { runId: 'too-old', dispatchedAt: new Date(NOW.getTime() - 25 * HOUR).toISOString(), costUsd: 4, costSource: 'executor@metered' });
    writeCostRecord(root, { runId: 'before-floor', dispatchedAt: new Date(NOW.getTime() - 60 * 60 * 1000).toISOString(), costUsd: 2, costSource: 'executor@metered' });
    writeCostRecord(root, { runId: 'after-floor', dispatchedAt: new Date(NOW.getTime() - 10 * 60 * 1000).toISOString(), costUsd: 0.25, costSource: 'executor@metered' });
    writeSpendWindowState(root, IDENTITY, BOT, {
      schemaVersion: 1,
      pausedAt: null,
      itemId: null,
      floorAt: new Date(NOW.getTime() - 30 * 60 * 1000).toISOString(),
    });
    expect(windowSpend({ stateRoot: root, identity: IDENTITY, botId: BOT, windowHours: 24, now: NOW })).toEqual({ ok: true, value: 0.25 });
  });

  it('never pauses a subscription-billed bot however much equivalent spend it records', () => {
    const root = freshRoot();
    for (let index = 0; index < 5; index += 1) {
      writeCostRecord(root, {
        runId: `sub-heavy-${index}`,
        dispatchedAt: new Date(NOW.getTime() - HOUR).toISOString(),
        costUsd: 10,
        costSource: 'executor@subscription',
      });
    }
    const result = evaluateSpendWindow({
      stateRoot: root,
      identity: IDENTITY,
      botId: BOT,
      budget: windowBudget(1),
      expiryDays: 7,
      runId: 'sub-heavy-4',
      now: NOW,
    });
    expect(result).toMatchObject({ ok: true, value: { paused: false, itemId: null, spentUsd: 0 } });
    expect(readSwitch(root, IDENTITY, BOT, 'paused')).toBeNull();
    expect(spendItems(root, NOW)).toHaveLength(0);
  });
});

describe('spend window evaluation', () => {
  it('pauses a bot at its cap: one failure notice naming bot, sum, cap, hours and resume, then state record and paused switch', () => {
    const root = freshRoot();
    const inside = new Date(NOW.getTime() - HOUR).toISOString();
    writeCostRecord(root, { runId: 'over-1', dispatchedAt: inside, costUsd: 1, costSource: 'executor@metered' });
    writeCostRecord(root, { runId: 'over-2', dispatchedAt: inside, costUsd: 0.2, costSource: 'executor@metered' });

    const result = evaluateSpendWindow({
      stateRoot: root,
      identity: IDENTITY,
      botId: BOT,
      budget: windowBudget(1),
      expiryDays: 7,
      runId: 'trigger-run',
      now: NOW,
    });
    expect(result).toMatchObject({ ok: true, value: { paused: true, spentUsd: 1.2, unreadable: false } });
    if (!result.ok || result.value.itemId === null) throw new Error('expected a paused result with an item id');
    const itemId = result.value.itemId;

    const items = spendItems(root, NOW);
    expect(items).toHaveLength(1);
    const item = items[0]?.item;
    // The app offers a way to go on only for a notice that names itself as a spend stop.
    expect(item).toMatchObject({ id: itemId, kind: 'failure-notice', notice: 'spend', botId: BOT, answer: null });
    expect(item?.question).toContain(BOT);
    expect(item?.question).toContain('$1.20');
    expect(item?.question).toContain('$1');
    expect(item?.question).toContain('24 hours');
    expect(item?.question).toContain(`bots resume ${BOT}`);

    const state = readSpendWindowState(root, IDENTITY, BOT);
    expect(state.damaged).toBe(false);
    expect(state.state).toEqual({
      schemaVersion: 1,
      pausedAt: NOW.toISOString(),
      itemId,
      floorAt: null,
    });
    const stored = JSON.parse(readFileSync(spendWindowFile(root, IDENTITY, BOT), 'utf8')) as Record<string, unknown>;
    expect(Object.keys(stored).sort()).toEqual(['floorAt', 'itemId', 'pausedAt', 'schemaVersion']);
    expect(JSON.stringify(stored)).not.toContain('costUsd');
    expect(readSwitch(root, IDENTITY, BOT, 'paused')).not.toBeNull();
  });

  it('pauses for a run dispatched longer ago than the window when its completion triggers evaluation', () => {
    const root = freshRoot();
    const dispatchedAt = new Date(NOW.getTime() - 25 * HOUR);
    writeCostRecord(root, {
      runId: 'long-run-1',
      dispatchedAt: dispatchedAt.toISOString(),
      costUsd: 1.5,
      costSource: 'executor@metered',
    });

    const result = evaluateSpendWindow({
      stateRoot: root,
      identity: IDENTITY,
      botId: BOT,
      budget: windowBudget(1, 24),
      expiryDays: 7,
      runId: 'long-run-1',
      dispatchedAt,
      now: NOW,
    });
    expect(result).toMatchObject({ ok: true, value: { paused: true, spentUsd: 1.5, unreadable: false } });
    expect(readSwitch(root, IDENTITY, BOT, 'paused')).not.toBeNull();
  });

  it('is idempotent: evaluating a paused bot again keeps one notice and the first item id and repairs a deleted switch', () => {
    const root = freshRoot();
    writeCostRecord(root, {
      runId: 'idem-1',
      dispatchedAt: new Date(NOW.getTime() - HOUR).toISOString(),
      costUsd: 1.2,
      costSource: 'executor@metered',
    });
    const first = evaluateSpendWindow({
      stateRoot: root,
      identity: IDENTITY,
      botId: BOT,
      budget: windowBudget(1),
      expiryDays: 7,
      runId: 'trigger-run',
      now: NOW,
    });
    if (!first.ok || first.value.itemId === null) throw new Error('expected pause');
    const firstId = first.value.itemId;

    for (const offset of [60_000, 120_000]) {
      const again = evaluateSpendWindow({
        stateRoot: root,
        identity: IDENTITY,
        botId: BOT,
        budget: windowBudget(1),
        expiryDays: 7,
        runId: `retry-${offset}`,
        now: new Date(NOW.getTime() + offset),
      });
      expect(again).toMatchObject({ ok: true, value: { paused: true, itemId: firstId } });
    }
    const afterTwo = spendItems(root, new Date(NOW.getTime() + 120_000));
    expect(afterTwo).toHaveLength(1);
    expect(afterTwo[0]?.item.id).toBe(firstId);
    expect(readSpendWindowState(root, IDENTITY, BOT).state).toEqual({
      schemaVersion: 1,
      pausedAt: NOW.toISOString(),
      itemId: firstId,
      floorAt: null,
    });

    unlinkSync(switchFile(root, IDENTITY, BOT, 'paused'));
    expect(readSwitch(root, IDENTITY, BOT, 'paused')).toBeNull();
    const repaired = evaluateSpendWindow({
      stateRoot: root,
      identity: IDENTITY,
      botId: BOT,
      budget: windowBudget(1),
      expiryDays: 7,
      runId: 'repair-run',
      now: new Date(NOW.getTime() + 180_000),
    });
    expect(repaired).toMatchObject({ ok: true, value: { paused: true, itemId: firstId } });
    expect(readSwitch(root, IDENTITY, BOT, 'paused')).not.toBeNull();
    expect(spendItems(root, new Date(NOW.getTime() + 180_000))).toHaveLength(1);
  });

  it('fails closed on an unreadable ledger or a damaged state record and says the spend could not be read', () => {
    // An unreadable ledger pauses even when the records are under the cap.
    const badLedgerRoot = freshRoot();
    writeCostRecord(badLedgerRoot, {
      runId: 'fail-1',
      dispatchedAt: new Date(NOW.getTime() - HOUR).toISOString(),
      costUsd: 0.5,
      costSource: 'executor@metered',
    });
    const spendFolder = gatewayPaths(badLedgerRoot, IDENTITY).spend;
    mkdirSync(spendFolder, { recursive: true });
    writeFileSync(join(spendFolder, 'request-broken.json'), '{ not json');
    const unreadable = evaluateSpendWindow({
      stateRoot: badLedgerRoot,
      identity: IDENTITY,
      botId: BOT,
      budget: windowBudget(5),
      expiryDays: 7,
      runId: 'fail-1',
      now: NOW,
    });
    expect(unreadable).toMatchObject({ ok: true, value: { paused: true, unreadable: true } });
    const unreadableItems = spendItems(badLedgerRoot, NOW);
    expect(unreadableItems).toHaveLength(1);
    expect(unreadableItems[0]?.item.question).toContain('spend could not be read');
    expect(unreadableItems[0]?.item.question).toContain(`bots resume ${BOT}`);
    expect(readSwitch(badLedgerRoot, IDENTITY, BOT, 'paused')).not.toBeNull();

    // A damaged state record pauses the same way and is replaced by a valid record.
    const damagedRoot = freshRoot();
    writeCostRecord(damagedRoot, {
      runId: 'fail-2',
      dispatchedAt: new Date(NOW.getTime() - HOUR).toISOString(),
      costUsd: 0.5,
      costSource: 'executor@metered',
    });
    const statePath = spendWindowFile(damagedRoot, IDENTITY, BOT);
    mkdirSync(dirname(statePath), { recursive: true });
    writeFileSync(statePath, '{ broken');
    expect(readSpendWindowState(damagedRoot, IDENTITY, BOT).damaged).toBe(true);
    const damaged = evaluateSpendWindow({
      stateRoot: damagedRoot,
      identity: IDENTITY,
      botId: BOT,
      budget: windowBudget(5),
      expiryDays: 7,
      runId: 'fail-2',
      now: NOW,
    });
    expect(damaged).toMatchObject({ ok: true, value: { paused: true, unreadable: true } });
    expect(spendItems(damagedRoot, NOW)[0]?.item.question).toContain('spend could not be read');
    const repaired = readSpendWindowState(damagedRoot, IDENTITY, BOT);
    expect(repaired.damaged).toBe(false);
    expect(repaired.state.pausedAt).toBe(NOW.toISOString());
    expect(readSwitch(damagedRoot, IDENTITY, BOT, 'paused')).not.toBeNull();
  });

  it('does not evaluate a bot with no window or read its ledger, and leaves a bot under its cap unpaused', () => {
    // A damaged ledger would fail closed if a no-window bot read it.
    const noWindowRoot = freshRoot();
    writeCostRecord(noWindowRoot, {
      runId: 'huge-1',
      dispatchedAt: new Date(NOW.getTime() - HOUR).toISOString(),
      costUsd: 100,
      costSource: 'executor@metered',
    });
    const spendFolder = gatewayPaths(noWindowRoot, IDENTITY).spend;
    mkdirSync(spendFolder, { recursive: true });
    writeFileSync(join(spendFolder, 'request-broken.json'), '{ not json');
    const noWindow = evaluateSpendWindow({
      stateRoot: noWindowRoot,
      identity: IDENTITY,
      botId: BOT,
      budget: {},
      expiryDays: 7,
      runId: 'huge-1',
      now: NOW,
    });
    expect(noWindow).toMatchObject({ ok: true, value: { paused: false, itemId: null, spentUsd: null } });
    expect(existsSync(spendWindowFile(noWindowRoot, IDENTITY, BOT))).toBe(false);
    expect(spendItems(noWindowRoot, NOW)).toHaveLength(0);
    expect(readSwitch(noWindowRoot, IDENTITY, BOT, 'paused')).toBeNull();

    const underRoot = freshRoot();
    writeCostRecord(underRoot, {
      runId: 'under-1',
      dispatchedAt: new Date(NOW.getTime() - HOUR).toISOString(),
      costUsd: 1,
      costSource: 'executor@metered',
    });
    const under = evaluateSpendWindow({
      stateRoot: underRoot,
      identity: IDENTITY,
      botId: BOT,
      budget: windowBudget(5),
      expiryDays: 7,
      runId: 'under-1',
      now: NOW,
    });
    expect(under).toMatchObject({ ok: true, value: { paused: false, itemId: null, spentUsd: 1 } });
    expect(existsSync(spendWindowFile(underRoot, IDENTITY, BOT))).toBe(false);
    expect(spendItems(underRoot, NOW)).toHaveLength(0);
    expect(readSwitch(underRoot, IDENTITY, BOT, 'paused')).toBeNull();
  });

  it('sums zero with no records and no ledger and does not pause', () => {
    const root = freshRoot();
    expect(windowSpend({ stateRoot: root, identity: IDENTITY, botId: BOT, windowHours: 24, now: NOW })).toEqual({ ok: true, value: 0 });
    const result = evaluateSpendWindow({
      stateRoot: root,
      identity: IDENTITY,
      botId: BOT,
      budget: windowBudget(1),
      expiryDays: 7,
      now: NOW,
    });
    expect(result).toMatchObject({ ok: true, value: { paused: false, spentUsd: 0 } });
    expect(readSwitch(root, IDENTITY, BOT, 'paused')).toBeNull();
  });

  it('keeps a window pause when its notice expires and still clears it on resume', () => {
    const root = freshRoot();
    writeCostRecord(root, {
      runId: 'expire-1',
      dispatchedAt: new Date(NOW.getTime() - HOUR).toISOString(),
      costUsd: 1.2,
      costSource: 'executor@metered',
    });
    const first = evaluateSpendWindow({
      stateRoot: root,
      identity: IDENTITY,
      botId: BOT,
      budget: windowBudget(1),
      expiryDays: 1,
      runId: 'expire-1',
      now: NOW,
    });
    if (!first.ok || first.value.itemId === null) throw new Error('expected pause');
    const itemId = first.value.itemId;
    const later = new Date(NOW.getTime() + 2 * 24 * HOUR);
    const stored = readNeedsYouItem(root, IDENTITY, itemId);
    if (!stored.ok) throw new Error(stored.reason);
    expect(needsYouState(stored.value, later)).toBe('expired');

    // A later evaluation keeps the same notice and the pause.
    const again = evaluateSpendWindow({
      stateRoot: root,
      identity: IDENTITY,
      botId: BOT,
      budget: windowBudget(1),
      expiryDays: 1,
      runId: 'expire-2',
      now: later,
    });
    expect(again).toMatchObject({ ok: true, value: { paused: true, itemId } });
    expect(spendItems(root, later)).toHaveLength(1);
    expect(readSpendWindowState(root, IDENTITY, BOT).state.pausedAt).toBe(NOW.toISOString());

    expect(recordSpendResume(root, IDENTITY, BOT, later)).toMatchObject({ ok: true });
    const resumed = readSpendWindowState(root, IDENTITY, BOT).state;
    expect(resumed.pausedAt).toBeNull();
    expect(resumed.floorAt).toBe(later.toISOString());
    clearSwitch(root, IDENTITY, BOT, 'paused');
    expect(readSwitch(root, IDENTITY, BOT, 'paused')).toBeNull();
  });

  it('resume sets the floor so only spend dispatched after it counts and the next run is not paused again', () => {
    const root = freshRoot();
    writeCostRecord(root, {
      runId: 'floor-1',
      dispatchedAt: new Date(NOW.getTime() - HOUR).toISOString(),
      costUsd: 1.2,
      costSource: 'executor@metered',
    });
    const paused = evaluateSpendWindow({
      stateRoot: root,
      identity: IDENTITY,
      botId: BOT,
      budget: windowBudget(1),
      expiryDays: 7,
      runId: 'floor-1',
      now: NOW,
    });
    if (!paused.ok || !paused.value.paused) throw new Error('expected pause');

    const resumedAt = new Date(NOW.getTime() + 60_000);
    expect(recordSpendResume(root, IDENTITY, BOT, resumedAt)).toMatchObject({ ok: true });
    const state = readSpendWindowState(root, IDENTITY, BOT).state;
    expect(state).toEqual({ schemaVersion: 1, pausedAt: null, itemId: null, floorAt: resumedAt.toISOString() });
    clearSwitch(root, IDENTITY, BOT, 'paused');

    const followUp = new Date(NOW.getTime() + 120_000);
    writeCostRecord(root, {
      runId: 'floor-2',
      dispatchedAt: new Date(NOW.getTime() + 90_000).toISOString(),
      costUsd: 0.1,
      costSource: 'executor@metered',
    });
    const next = evaluateSpendWindow({
      stateRoot: root,
      identity: IDENTITY,
      botId: BOT,
      budget: windowBudget(1),
      expiryDays: 7,
      runId: 'floor-2',
      now: followUp,
    });
    expect(next).toMatchObject({ ok: true, value: { paused: false, spentUsd: 0.1 } });
    expect(readSwitch(root, IDENTITY, BOT, 'paused')).toBeNull();
  });

  it('keeps the spend-window state file and folder owner-only', () => {
    const root = freshRoot();
    writeCostRecord(root, {
      runId: 'mode-1',
      dispatchedAt: new Date(NOW.getTime() - HOUR).toISOString(),
      costUsd: 1.2,
      costSource: 'executor@metered',
    });
    evaluateSpendWindow({
      stateRoot: root,
      identity: IDENTITY,
      botId: BOT,
      budget: windowBudget(1),
      expiryDays: 7,
      runId: 'mode-1',
      now: NOW,
    });
    const file = spendWindowFile(root, IDENTITY, BOT);
    expect(statSync(file).mode & 0o777).toBe(0o600);
    expect(statSync(dirname(file)).mode & 0o777).toBe(0o700);
  });

  it('runner: checks the window after the run record is written and refuses the next run paused', async () => {
    const world = botWorld({ OPENAI_API_KEY: 'sk-fake-window-runner' });
    const usage = JSON.stringify({ type: 'turn.completed', usage: { input_tokens: 1000, cached_input_tokens: 0, output_tokens: 0 } });
    writeBot(
      world,
      'runner-window',
      [
        '---',
        'id: runner-window',
        'trigger: {kind: manual}',
        'runtime: {kind: cli-codex, model: gpt-6-sol}',
        'isolation: shared',
        'metered: true',
        'budget: {maxWindowCostUsd: 0.001, windowHours: 24}',
        '---',
        'Tidy the notes.',
        `STUB:say=${usage}`,
        '',
      ].join('\n'),
    );
    const first = await runBot(world.input('runner-window'));
    expect(first.kind).toBe('completed');
    if (first.kind !== 'completed') throw new Error('expected completion');
    const record = readRunRecord(world.stateRoot, IDENTITY, first.runId);
    if (!record.ok) throw new Error(record.reason);
    expect(record.value.record.budget.measured).toMatchObject({ costUsd: 0.002, costSource: 'tokens@2026-12-12@metered' });
    expect(readSwitch(world.stateRoot, IDENTITY, 'runner-window', 'paused')).not.toBeNull();
    const items = spendItems(world.stateRoot, new Date(), 'runner-window');
    expect(items).toHaveLength(1);
    expect(items[0]?.item.question).toContain('$0.002');
    expect(items[0]?.item.question).toContain('$0.001');

    const second = await runBot(world.input('runner-window'));
    expect(second).toMatchObject({ kind: 'refused', cause: 'paused' });
    expect(stubRunCount(world)).toBe(1);
  }, 120_000);

  it('secret: writes no fake key, run token or prompt text into any file the window writes, paused or resumed', async () => {
    const fakeKey = 'sk-fake-window-0001';
    const ledgerMarker = 'run-token-fake-window-0002';
    const promptMarker = 'PROMPT-TEXT-SECRET-WINDOW-0003';
    const world = botWorld({ OPENAI_API_KEY: fakeKey });
    const usage = JSON.stringify({ type: 'turn.completed', usage: { input_tokens: 1000, cached_input_tokens: 0, output_tokens: 0 } });
    writeBot(
      world,
      'spend-secret',
      [
        '---',
        'id: spend-secret',
        'trigger: {kind: manual}',
        'runtime: {kind: cli-codex, model: gpt-6-sol}',
        'isolation: shared',
        'metered: true',
        'budget: {maxWindowCostUsd: 0.001}',
        '---',
        `Tidy the notes. ${promptMarker}`,
        `STUB:say=${usage}`,
        '',
      ].join('\n'),
    );
    writeLedgerFixture(
      world.stateRoot,
      'request-req-secret',
      0.5,
      new Date().toISOString(),
      { note: fakeKey, authorization: `Bearer ${ledgerMarker}`, prompt: promptMarker },
    );
    const outcome = await runBot(world.input('spend-secret'));
    expect(outcome.kind).toBe('completed');
    expect(readSwitch(world.stateRoot, IDENTITY, 'spend-secret', 'paused')).not.toBeNull();

    const folderPaths = identityStatePaths(world.stateRoot, IDENTITY);
    const writtenDirs = [folderPaths.needsYou, folderPaths.spendWindows, folderPaths.switches];
    const writtenFiles = () => writtenDirs.flatMap((folder) => (existsSync(folder) ? filesUnder(folder) : []));
    const check = (minimum: number) => {
      const files = writtenFiles();
      expect(files.length, files.join(', ')).toBeGreaterThanOrEqual(minimum);
      for (const file of files) {
        const text = readFileSync(file, 'utf8');
        expect(text, file).not.toContain(fakeKey);
        expect(text, file).not.toContain(ledgerMarker);
        expect(text, file).not.toContain(promptMarker);
      }
    };
    check(3);

    const resumed = runCli(world, ['resume', 'spend-secret']);
    expect(resumed.status).toBe(0);
    expect(resumed.stdout).toContain('spend-secret no longer paused');
    // The paused switch is cleared on resume, so the notice and the resumed state record remain.
    check(2);
  }, 120_000);
});

describe('spend shared across hosts', () => {
  const inside = new Date(NOW.getTime() - HOUR).toISOString();
  const older = new Date(NOW.getTime() - 25 * HOUR).toISOString();

  it('adds other hosts\' in-window spend, pauses at the cap it crosses, and fails closed on an unreadable shared list', () => {
    // Spend another host recorded counts toward this bot's window only inside it, and a shared
    // list that cannot be read pauses the bot closed rather than counting this host alone.
    const root = freshRoot();
    writeCostRecord(root, { runId: 'local-1', dispatchedAt: inside, costUsd: 0.5, costSource: 'executor@metered' });
    expect(
      windowSpend({
        stateRoot: root,
        identity: IDENTITY,
        botId: BOT,
        windowHours: 24,
        now: NOW,
        otherHosts: [
          { host: 'host-b', runId: 'other-inside', at: inside, usd: 0.7 },
          { host: 'host-b', runId: 'other-old', at: older, usd: 5 },
        ],
      }),
    ).toEqual({ ok: true, value: 1.2 });
    expect(windowSpend({ stateRoot: root, identity: IDENTITY, botId: BOT, windowHours: 24, now: NOW, otherHosts: null })).toMatchObject({
      ok: false,
      reason: 'spend-window-shared-unreadable',
    });

    const withEntry = evaluateSpendWindow({
      stateRoot: root,
      identity: IDENTITY,
      botId: BOT,
      budget: windowBudget(1),
      expiryDays: 7,
      runId: 'local-1',
      now: NOW,
      otherHosts: [{ host: 'host-b', runId: 'other-inside', at: inside, usd: 0.5 }],
    });
    expect(withEntry).toMatchObject({ ok: true, value: { paused: true, spentUsd: 1, unreadable: false } });
    expect(readSwitch(root, IDENTITY, BOT, 'paused')).not.toBeNull();
  });

  it('parses the shared spend list and replaces a host run entry while pruning old ones', () => {
    expect(parseSharedSpend(undefined)).toEqual([]);
    const entries = [
      { host: 'host-b', runId: 'other-inside', at: inside, usd: 0.7 },
      { host: 'host-c', runId: 'other-2', at: inside, usd: 0.25 },
    ];
    expect(parseSharedSpend({ schemaVersion: 1, entries })).toEqual(entries);
    expect(parseSharedSpend({ schemaVersion: 1, entries: [{ host: 'host-b', runId: 'bad', at: inside, usd: -1 }] })).toBeNull();

    const replaced = { host: 'host-c', runId: 'replace-run', at: new Date(NOW.getTime() - 30 * 60 * 1000).toISOString(), usd: 0.9 };
    expect(
      nextSharedSpend(
        [
          { host: 'host-b', runId: 'old-run', at: older, usd: 9 },
          { host: 'host-b', runId: 'keep-run', at: inside, usd: 0.2 },
          { host: 'host-c', runId: 'replace-run', at: new Date(NOW.getTime() - 2 * HOUR).toISOString(), usd: 0.3 },
        ],
        replaced,
        24,
        NOW,
      ),
    ).toEqual([{ host: 'host-b', runId: 'keep-run', at: inside, usd: 0.2 }, replaced]);
  });
});
