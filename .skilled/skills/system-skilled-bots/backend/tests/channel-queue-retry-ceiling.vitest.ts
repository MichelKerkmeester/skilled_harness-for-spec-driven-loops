// ───────────────────────────────────────────────────────────────────
// MODULE: Channel Queue Retry Ceiling Tests
// ───────────────────────────────────────────────────────────────────
//
// A provider's asked retry wait is honoured up to a named ceiling and no
// further, so one huge ask can never park an entry, or the chat waiting behind
// it. Above the ceiling the send ends failed as an ordinary dead letter the
// operator can resend or dismiss.
//
// Every entry is written under a temp state root and every send answers from a
// scripted fake transport, so no provider is reached and no socket is opened.

import { readFileSync } from 'node:fs';

import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  BACKOFF_MS,
  drainQueue,
  enqueueChannel,
  listDeadLetters,
  queueEntryFile,
  readQueueEntry,
  resendDeadLetter,
  resendKey,
  RETRY_AFTER_CEILING_MS,
  RETRY_AFTER_TOO_LONG_KIND,
} from '../lib/channel-queue.js';
import { writeStateFile } from '../lib/state-root.js';
import { fakeTransport } from './channel-support.js';
import { botWorld, IDENTITY } from './runner-support.js';
import { cleanupTemp } from './support.js';

import type { ChannelSendResult } from '../lib/channel.js';
import type { QueueEntry, SendErrorWithWait } from '../lib/channel-queue.js';
import type { FakeTransport } from './channel-support.js';
import type { BotWorld } from './runner-support.js';

afterEach(() => {
  cleanupTemp();
});

/** The pass's own instant, so a scheduled wait is read back as an exact string. */
const T0 = new Date('2026-11-25T21:05:04.000Z');

/** One queue entry, or a throw naming the read refusal. */
function entryOf(world: BotWorld, key: string): QueueEntry {
  const read = readQueueEntry(world.stateRoot, IDENTITY, key);
  if (!read.ok) throw new Error(read.reason);
  return read.value;
}

/** Queue one plain message in its own chat, so nothing else holds it. */
function queued(world: BotWorld, key: string, conversationId = '81234567', text = 'hello', itemId: string | null = null): string {
  const made = enqueueChannel({
    stateRoot: world.stateRoot,
    identity: IDENTITY,
    key,
    channel: 'telegram',
    conversationId,
    text,
    itemId,
    now: T0,
  });
  if (!made.ok) throw new Error(made.reason);
  return key;
}

/**
 * A retryable rate-limited answer that asks the provider's own wait, when it
 * asks one. The wait is set only when the caller names it, so a send that asks
 * nothing is played as an error that carries no wait at all.
 */
function asked(askedMs?: number, extra: Partial<SendErrorWithWait> = {}): ChannelSendResult {
  const error: SendErrorWithWait = {
    kind: 'rate-limited',
    message: 'HTTP 429',
    unsupported: false,
    retryable: true,
    sentBeforeError: false,
    ...extra,
  };
  if (askedMs !== undefined) error.retryAfterMs = askedMs;
  return { ok: false, error };
}

/** How many sends the fake transport received, in order. */
function sendCount(fake: FakeTransport): number {
  return fake.calls.filter((call) => call.op === 'send').length;
}

describe('bots channel retry ceiling', () => {
  it('fails a send whose asked wait is above the ceiling', async () => {
    const world = botWorld();
    const key = queued(world, `send-${'a'.repeat(32)}`);
    const fake = fakeTransport({ sends: [asked(RETRY_AFTER_CEILING_MS + 1)] });

    const report = await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: fake }, now: T0 });

    const entry = entryOf(world, key);
    expect(entry.state).toBe('failed');
    expect(entry.nextAttemptAt).toBeNull();
    expect(entry.error?.kind).toBe(RETRY_AFTER_TOO_LONG_KIND);
    expect(report.failed).toBe(1);
    expect(listDeadLetters(world.stateRoot, IDENTITY, T0).map((dead) => dead.key)).toEqual([key]);
  });

  it('honours an asked wait at or below the ceiling', async () => {
    expect(RETRY_AFTER_CEILING_MS).toBe(3_600_000);
    const world = botWorld();

    const atKey = queued(world, `send-${'b'.repeat(32)}`, '81234567', 'at the ceiling');
    const at = fakeTransport({ sends: [asked(RETRY_AFTER_CEILING_MS)] });
    await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: at }, now: T0 });
    const held = entryOf(world, atKey);
    expect(held.state).toBe('queued');
    expect(held.attempts).toBe(1);
    expect(held.nextAttemptAt).toBe(new Date(T0.getTime() + RETRY_AFTER_CEILING_MS).toISOString());

    const shortKey = queued(world, `send-${'c'.repeat(32)}`, '80000001', 'under the ceiling');
    const short = fakeTransport({ sends: [asked(9000)] });
    await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: short }, now: T0 });
    expect(entryOf(world, shortKey).nextAttemptAt).toBe(new Date(T0.getTime() + 9000).toISOString());

    // A wait the error does not carry, or carries as not a number, reads as no ask at all, so the ladder decides.
    const silentKey = queued(world, `send-${'d'.repeat(32)}`, '80000002', 'no wait asked');
    const silent = fakeTransport({ sends: [asked()] });
    await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: silent }, now: T0 });
    expect(entryOf(world, silentKey).nextAttemptAt).toBe(new Date(T0.getTime() + BACKOFF_MS[1]).toISOString());

    const endlessKey = queued(world, `send-${'e'.repeat(32)}`, '80000003', 'an endless wait');
    const endless = fakeTransport({ sends: [asked(Number.POSITIVE_INFINITY)] });
    await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: endless }, now: T0 });
    expect(entryOf(world, endlessKey).nextAttemptAt).toBe(new Date(T0.getTime() + BACKOFF_MS[1]).toISOString());
  });

  it('frees the chat behind a send failed by the ceiling', async () => {
    const world = botWorld();
    const headKey = queued(world, `send-${'f'.repeat(32)}`, '81234567', 'head');
    const nextKey = queued(world, `send-${'g'.repeat(32)}`, '81234567', 'next');
    const fake = fakeTransport({ sends: [asked(7_200_000)] });

    const first = await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: fake }, now: T0 });
    const second = await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: fake }, now: T0 });

    expect(entryOf(world, headKey).state).toBe('failed');
    const nextLines = [...first.lines, ...second.lines].filter((line) => line.key === nextKey);
    expect(nextLines.length).toBeGreaterThan(0);
    expect(nextLines.some((line) => (line.note ?? '').includes('waits for'))).toBe(false);
    expect(entryOf(world, nextKey).state).toBe('delivered');
    expect(sendCount(fake)).toBe(2);
  });

  it('pins the ceiling at one hour', () => {
    expect(RETRY_AFTER_CEILING_MS).toBe(3_600_000);
    expect(RETRY_AFTER_TOO_LONG_KIND).toBe('retry-after-too-long');
  });

  it('runs the failed hook for a prompt failed by the ceiling', async () => {
    const world = botWorld();
    const key = queued(world, `notice-${'h'.repeat(32)}`, '81234567', 'Which channel?', 'item-4c1f');
    const afterFailed = vi.fn();
    const fake = fakeTransport({ sends: [asked(RETRY_AFTER_CEILING_MS + 1)] });

    await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: fake }, hooks: { afterFailed }, now: T0 });

    expect(afterFailed).toHaveBeenCalledTimes(1);
    const handed = afterFailed.mock.calls[0]?.[0] as QueueEntry;
    expect(handed.idempotencyKey).toBe(key);
    expect(entryOf(world, key).state).toBe('failed');
  });

  it('stores the ceiling error without the asked wait', async () => {
    const world = botWorld();
    const key = queued(world, `send-${'i'.repeat(32)}`);
    const askedMs = RETRY_AFTER_CEILING_MS + 1;
    const fake = fakeTransport({ sends: [asked(askedMs)] });

    await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: fake }, now: T0 });

    const raw = readFileSync(queueEntryFile(world.stateRoot, IDENTITY, key), 'utf8');
    const stored = JSON.parse(raw) as { error: Record<string, unknown> };
    expect(Object.keys(stored.error).sort()).toEqual(['kind', 'message', 'retryable', 'sentBeforeError', 'unsupported']);
    expect(stored.error.kind).toBe(RETRY_AFTER_TOO_LONG_KIND);
    expect(stored.error.retryable).toBe(false);
    expect(stored.error.sentBeforeError).toBe(false);
    expect(stored.error.message).toBe('rate-limited: HTTP 429 (the provider asked to wait 3601 s, above the 3600 s ceiling)');
    expect(raw).not.toContain('retryAfterMs');
    expect(raw).not.toContain(String(askedMs));
  });

  it('resends a dead letter failed by the ceiling', async () => {
    const world = botWorld();
    const key = queued(world, `send-${'j'.repeat(32)}`);
    const fake = fakeTransport({ sends: [asked(RETRY_AFTER_CEILING_MS + 1)] });
    await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: fake }, now: T0 });
    expect(entryOf(world, key).state).toBe('failed');

    const later = new Date(T0.getTime() + 60_000);
    const resent = resendDeadLetter({ stateRoot: world.stateRoot, identity: IDENTITY, key, now: later });

    expect(resent.ok).toBe(true);
    const fresh = entryOf(world, resendKey(key));
    expect(fresh.state).toBe('queued');
    expect(entryOf(world, key).dismissedAt).toBe(later.toISOString());
  });

  it('fails an over-ceiling wait on the final attempt and leaves an uncertain send unknown', async () => {
    const world = botWorld();
    const finalKey = queued(world, `send-${'k'.repeat(32)}`, '81234567', 'the last attempt');
    writeStateFile(queueEntryFile(world.stateRoot, IDENTITY, finalKey), { ...entryOf(world, finalKey), attempts: 4 });
    const fake = fakeTransport({ sends: [asked(RETRY_AFTER_CEILING_MS + 1)] });

    const report = await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: fake }, now: T0 });

    const last = entryOf(world, finalKey);
    expect(last.attempts).toBe(5);
    expect(last.state).toBe('failed');
    expect(last.error?.kind).toBe(RETRY_AFTER_TOO_LONG_KIND);
    expect(report.failed).toBe(1);

    // A send that may have landed is unknown whatever wait it asked for, so the ceiling never reaches it.
    const uncertainKey = queued(world, `send-${'m'.repeat(32)}`, '99887766', 'may have landed');
    const uncertain = fakeTransport({ sends: [asked(RETRY_AFTER_CEILING_MS + 1, { kind: 'timeout', message: 'POST timed out', sentBeforeError: true })] });
    await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: uncertain }, now: T0 });

    const held = entryOf(world, uncertainKey);
    expect(held.state).toBe('unknown');
    expect(held.error?.kind).toBe('timeout');
    expect(sendCount(uncertain)).toBe(1);
  });
});
