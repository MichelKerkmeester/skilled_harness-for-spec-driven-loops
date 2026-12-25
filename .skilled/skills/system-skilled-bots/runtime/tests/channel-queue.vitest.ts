// ───────────────────────────────────────────────────────────────────
// MODULE: Channel Queue Tests
// ───────────────────────────────────────────────────────────────────
//
// Every entry is written under a temp state root and every send goes to a
// scripted fake transport. No test reaches a provider, so no message leaves
// the machine and no socket is opened. A parked run is the fixture that
// queues a prompt, because the runner is what turns a chat target into a
// queue entry.

import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { BUTTON_LABEL_MAX, drawnButtonLabels, readSeenRecord, recordLastInbound, writeSeenRecord } from '../lib/channel.js';
import { readApprovalIndex, writePromptEntry } from '../lib/channel-approval.js';
import { CHANNEL_OFFLINE } from '../lib/channel-errors.js';
import {
  BACKOFF_MS,
  chatTarget,
  CLAIM_MAX_AGE_MS,
  createReconciler,
  createRetentionSweeper,
  dismissDeadLetter,
  dismissDeadLettersOlderThan,
  drainQueue,
  enqueueChannel,
  failDeliveredEntry,
  listDeadLetters,
  listQueueEntries,
  MAX_ATTEMPTS,
  m21Line,
  noticeKey,
  postedOutsideThread,
  promptSent,
  queueEntryFile,
  queueFolder,
  readQueueEntry,
  RECONCILE_INTERVAL_MS,
  RECONCILE_SETTLE_MS,
  RECONCILE_SKEW_MS,
  reconcileUnknown,
  resendDeadLetter,
  resendKey,
  RETENTION_SWEEP_INTERVAL_MS,
  splitChatThread,
  sweepChannelState,
  uploadLinkKey,
  writeSentRecord,
} from '../lib/channel-queue.js';
import { attachmentsFolder, UPLOAD_MAY_HAVE_LANDED_LINE } from '../lib/channel-format.js';
import { createSlackTransport } from '../lib/channel-slack.js';
import { createTelegramTransport, TELEGRAM_CHUNK_BYTES } from '../lib/channel-telegram.js';
import { createWhatsAppTransport, WHATSAPP_PAIR_RATE_LIMIT_CODE } from '../lib/channel-whatsapp.js';
import { appendMessage, conversationFile, humanMessage } from '../lib/conversation.js';
import { deliverRecord } from '../lib/delivery.js';
import { readNeedsYouItem, writeNeedsYouItem } from '../lib/needs-you.js';
import { readRunRecord, writeRunRecord } from '../lib/run-record.js';
import { runBot } from '../lib/runner.js';
import { setSecret } from '../lib/secrets.js';
import { AGENT_LOG_CAP_BYTES, agentLogFile, agentLogFolder, writeStateFile } from '../lib/state-root.js';
import { fakeTransport, temporaryStateRoot } from './channel-support.js';
import { approveBots, botWorld, IDENTITY, writeBot } from './runner-support.js';
import { cleanupTemp, tempDir, tempRepo, writeConfig } from './support.js';

import type { ChannelAdapter, ChannelName, ChannelSendError, ChannelSendResult, ReconcileAnswer, ReconcileQuery } from '../lib/channel.js';
import type { DrainHooks, QueueEntry, QueueState } from '../lib/channel-queue.js';
import type { FetchLike as CloudFetch } from '../lib/channel-telegram.js';
import type { RunRecord } from '../lib/run-record.js';
import type { RunBotInput } from '../lib/runner.js';
import type { FakeCall, FakeTransport, TemporaryStateRoot } from './channel-support.js';
import type { BotWorld } from './runner-support.js';

// A claim file can be replaced between the read and the link, so a test reaches
// the interleaving two drains only meet when they race.
const fsControl = vi.hoisted(() => ({ beforeLink: undefined as ((from: string, to: string) => void) | undefined }));

vi.mock('node:fs', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs')>();
  return {
    ...actual,
    linkSync: (from: string, to: string) => {
      fsControl.beforeLink?.(from, to);
      return actual.linkSync(from, to);
    },
  };
});

afterEach(() => {
  fsControl.beforeLink = undefined;
  cleanupTemp();
});

/** The question a parked run asks, with two options, so a prompt has a choice block. */
const PARK = 'STUB:decide=Which channel?\nSTUB:option=email\nSTUB:option=chat\n';

/** A bot definition whose delivery line is left out when the bot declares none. */
function bot(id: string, delivery: string | null, stub = ''): string {
  const line = delivery === null ? '' : `delivery: ${delivery}\n`;
  return `---\nid: ${id}\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\n${line}---\nReport on the notes folder.\n${stub}`;
}

/** Write a bot, run it and hand back the run and item a parked run left. */
async function parked(
  world: BotWorld,
  id: string,
  delivery: string | null,
  stub = PARK,
  extra: Partial<RunBotInput> = {},
): Promise<{ runId: string; itemId: string }> {
  writeBot(world, id, bot(id, delivery, stub));
  const outcome = await runBot(world.input(id, extra));
  if (outcome.kind !== 'awaiting-decision') throw new Error(`expected a parked run, got ${outcome.kind}`);
  return { runId: outcome.runId, itemId: outcome.itemId };
}

/** The record of one run, or a throw naming the read refusal. */
function recordOf(world: BotWorld, runId: string): RunRecord {
  const read = readRunRecord(world.stateRoot, IDENTITY, runId);
  if (!read.ok) throw new Error(read.reason);
  return read.value.record;
}

/** One queue entry, or a throw naming the read refusal. */
function entryOf(world: BotWorld, key: string): QueueEntry {
  const read = readQueueEntry(world.stateRoot, IDENTITY, key);
  if (!read.ok) throw new Error(read.reason);
  return read.value;
}

/** The drain hooks a real caller binds: the approval index entry is written before the entry goes sending. */
function hooks(world: BotWorld): DrainHooks {
  return {
    beforeSend: (entry) => {
      const written = writePromptEntry({
        stateRoot: world.stateRoot,
        identity: IDENTITY,
        itemId: entry.itemId as string,
        channel: entry.channel,
        conversation: entry.conversationId,
      });
      return written.ok ? { ok: true, value: { choices: written.value.choices } } : written;
    },
  };
}

/** Every send the fake transport received, in order. */
function sends(fake: FakeTransport): FakeCall[] {
  return fake.calls.filter((call) => call.op === 'send');
}

/** A send error whose message carries a provider token, so a stored entry can be checked for it. */
function err(fields: Partial<ChannelSendError>): ChannelSendResult {
  return {
    ok: false,
    error: {
      kind: 'timeout',
      message: 'POST https://api.telegram.org/bot<redacted>/sendMessage timed out',
      unsupported: false,
      retryable: false,
      sentBeforeError: false,
      ...fields,
    },
  };
}

describe('bots channel queue', () => {
  it('records an uncertain send as unknown', async () => {
    const world = botWorld();
    const { runId } = await parked(world, 'ask-tg', '{targets: [telegram:81234567]}');
    const key = noticeKey(runId, 'telegram');
    expect(existsSync(queueEntryFile(world.stateRoot, IDENTITY, key))).toBe(true);

    const fake = fakeTransport({ sends: [err({ sentBeforeError: true })] });
    const report = await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: fake }, hooks: hooks(world) });
    const entry = entryOf(world, key);
    expect(entry.state).toBe('unknown');
    expect(report.unknown.map((held) => held.idempotencyKey)).toEqual([key]);
    expect(m21Line(entry)).toBe(`bots: channel telegram: ${key} is unknown: the send may have landed, so it is not retried`);
    expect(recordOf(world, runId).delivery[0]?.state).toBe('unknown');

    await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: fake }, hooks: hooks(world) });
    expect(sends(fake)).toHaveLength(1);

    const raw = readFileSync(queueEntryFile(world.stateRoot, IDENTITY, key), 'utf8');
    expect(raw).toContain('<redacted>');
    expect(raw).not.toMatch(/bot[0-9]+:[A-Za-z0-9_-]{20,}/);

    const sendingKey = `send-${'a'.repeat(32)}`;
    const queued = enqueueChannel({ stateRoot: world.stateRoot, identity: IDENTITY, key: sendingKey, channel: 'telegram', conversationId: '81234567', text: 'hello' });
    expect(queued.ok).toBe(true);
    writeStateFile(queueEntryFile(world.stateRoot, IDENTITY, sendingKey), { ...entryOf(world, sendingKey), state: 'sending' });
    const second = await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: fake }, hooks: hooks(world) });
    expect(entryOf(world, sendingKey).state).toBe('unknown');
    expect(second.unknown.map((held) => held.idempotencyKey)).toEqual([sendingKey]);
    expect(sends(fake)).toHaveLength(1);
  });

  it('moves an error that may have landed to unknown', async () => {
    const world = botWorld();
    const { runId } = await parked(world, 'ask-tg', '{targets: [telegram:81234567]}');
    const key = noticeKey(runId, 'telegram');
    const fake = fakeTransport({ sends: [err({ retryable: true, sentBeforeError: true })] });

    const report = await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: fake }, hooks: hooks(world) });
    expect(entryOf(world, key).state).toBe('unknown');
    expect(report.unknown.map((held) => held.idempotencyKey)).toEqual([key]);
    expect(report.failed).toBe(0);
    expect(recordOf(world, runId).delivery[0]?.state).toBe('unknown');

    await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: fake }, hooks: hooks(world) });
    expect(sends(fake)).toHaveLength(1);
  });

  it('keeps a platform failure that lands while the send is still running', async () => {
    const world = botWorld();
    const key = `send-${'d'.repeat(32)}`;
    const queued = enqueueChannel({ stateRoot: world.stateRoot, identity: IDENTITY, key, channel: 'telegram', conversationId: '81234567', text: 'hello' });
    expect(queued.ok).toBe(true);

    let moved: boolean | null = null;
    const fake = fakeTransport();
    const racing: FakeTransport = {
      ...fake,
      send: async (intent) => {
        writeSentRecord({ stateRoot: world.stateRoot, identity: IDENTITY, channel: 'telegram', platformMessageId: 'wamid-race-1', key: intent.idempotencyKey });
        const failed = failDeliveredEntry({
          stateRoot: world.stateRoot,
          identity: IDENTITY,
          channel: 'telegram',
          platformMessageId: 'wamid-race-1',
          detail: 'the platform reported the chunk failed',
        });
        moved = failed.ok ? failed.value.moved : null;
        return { ok: true, receipt: { platformMessageIds: ['wamid-race-1'], primaryPlatformMessageId: 'wamid-race-1' } };
      },
    };

    const report = await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: racing } });
    const entry = entryOf(world, key);
    expect(moved).toBe(true);
    expect(entry.state).toBe('failed');
    expect(entry.error?.kind).toBe('platform-failed');
    expect(entry.error?.message).toBe('the platform reported the chunk failed');
    expect(report.lines.map((line) => line.state)).toEqual(['failed']);
    expect(report.failed).toBe(1);
  });

  it('sends one entry once when two drains run at the same time', async () => {
    const world = botWorld();
    const key = `send-${'e'.repeat(32)}`;
    const queued = enqueueChannel({ stateRoot: world.stateRoot, identity: IDENTITY, key, channel: 'telegram', conversationId: '81234567', text: 'hello' });
    expect(queued.ok).toBe(true);

    const fake = fakeTransport();
    let open: () => void = () => {};
    const held = new Promise<void>((resolve) => { open = () => resolve(); });
    let calls = 0;
    const slow: FakeTransport = {
      ...fake,
      send: async (intent) => {
        calls += 1;
        await held;
        return fake.send(intent);
      },
    };

    // The first drain reaches its send before it yields, so the second one starts with the entry already sending.
    const first = drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: slow } });
    const second = await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: slow } });
    expect(second.unknown).toEqual([]);
    expect(second.lines).toEqual([]);
    expect(calls).toBe(1);

    open();
    await first;
    expect(calls).toBe(1);
    expect(sends(fake)).toHaveLength(1);
    expect(entryOf(world, key).state).toBe('delivered');
  });

  it('takes over a claim a stopped drain left behind', async () => {
    const world = botWorld();
    const folder = queueFolder(world.stateRoot, IDENTITY);
    const exited = spawnSync(process.execPath, ['-e', '']);
    const deadPid = exited.pid;
    if (!Number.isSafeInteger(deadPid) || deadPid <= 0) throw new Error('the spawned process left no pid');

    const staleKey = `send-${'f'.repeat(32)}`;
    const liveKey = `send-${'g'.repeat(32)}`;
    for (const key of [staleKey, liveKey]) {
      const queued = enqueueChannel({ stateRoot: world.stateRoot, identity: IDENTITY, key, channel: 'telegram', conversationId: '81234567', text: 'hello' });
      expect(queued.ok).toBe(true);
    }
    const at = new Date().toISOString();
    writeFileSync(join(folder, `${staleKey}.claim`), `${JSON.stringify({ pid: deadPid, at }, null, 2)}\n`);
    writeFileSync(join(folder, `${liveKey}.claim`), `${JSON.stringify({ pid: process.pid, at }, null, 2)}\n`);

    const fake = fakeTransport();
    const report = await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: fake } });

    expect(entryOf(world, staleKey).state).toBe('delivered');
    expect(entryOf(world, liveKey).state).toBe('queued');
    expect(sends(fake).map((call) => call.intent?.idempotencyKey)).toEqual([staleKey]);
    expect(report.lines).toContainEqual({ key: liveKey, channel: 'telegram', state: 'queued', note: 'held by another drain' });
    expect(report.lines).toContainEqual({ key: staleKey, channel: 'telegram', state: 'delivered', note: null });
    expect(readdirSync(folder).filter((name) => name.startsWith(`${staleKey}.claim`))).toEqual([]);
  });

  it('leaves a sending entry that finished before the sweep read it again', async () => {
    const world = botWorld();
    const folder = queueFolder(world.stateRoot, IDENTITY);
    const exited = spawnSync(process.execPath, ['-e', '']);
    const deadPid = exited.pid;
    if (!Number.isSafeInteger(deadPid) || deadPid <= 0) throw new Error('the spawned process left no pid');

    const key = `send-${'i'.repeat(32)}`;
    const queued = enqueueChannel({ stateRoot: world.stateRoot, identity: IDENTITY, key, channel: 'telegram', conversationId: '81234567', text: 'hello' });
    expect(queued.ok).toBe(true);
    const sending = { ...entryOf(world, key), state: 'sending' as const };
    writeStateFile(queueEntryFile(world.stateRoot, IDENTITY, key), sending);
    writeFileSync(join(folder, `${key}.claim`), `${JSON.stringify({ pid: deadPid, at: new Date().toISOString() }, null, 2)}\n`);

    // The owner finishes between the list and the sweep's claim, so the entry is delivered by the time the sweep reads it again.
    fsControl.beforeLink = (from, to) => {
      if (!to.includes('.claim.stale-')) return;
      fsControl.beforeLink = undefined;
      writeStateFile(queueEntryFile(world.stateRoot, IDENTITY, key), { ...sending, state: 'delivered', nextAttemptAt: null });
    };

    const fake = fakeTransport();
    const report = await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: fake } });

    expect(entryOf(world, key).state).toBe('delivered');
    expect(report.unknown).toEqual([]);
    expect(report.lines).toEqual([]);
    expect(sends(fake)).toEqual([]);
    expect(readdirSync(folder).filter((name) => name.startsWith(`${key}.claim`))).toEqual([]);
  });

  it('leaves a fresh claim in place when the link catches one', async () => {
    const world = botWorld();
    const folder = queueFolder(world.stateRoot, IDENTITY);
    const exited = spawnSync(process.execPath, ['-e', '']);
    const deadPid = exited.pid;
    if (!Number.isSafeInteger(deadPid) || deadPid <= 0) throw new Error('the spawned process left no pid');

    const key = `send-${'h'.repeat(32)}`;
    const queued = enqueueChannel({ stateRoot: world.stateRoot, identity: IDENTITY, key, channel: 'telegram', conversationId: '81234567', text: 'hello' });
    expect(queued.ok).toBe(true);

    const claimFile = join(folder, `${key}.claim`);
    writeFileSync(claimFile, `${JSON.stringify({ pid: deadPid, at: new Date().toISOString() }, null, 2)}\n`);

    // The other drain takes the stale claim over and writes its own claim between this drain's read and its link.
    const freshAt = new Date().toISOString();
    fsControl.beforeLink = (from, to) => {
      if (!to.includes('.claim.stale-')) return;
      fsControl.beforeLink = undefined;
      writeFileSync(from, `${JSON.stringify({ pid: process.pid, at: freshAt }, null, 2)}\n`);
    };

    const fake = fakeTransport();
    const report = await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: fake } });

    expect(JSON.parse(readFileSync(claimFile, 'utf8'))).toEqual({ pid: process.pid, at: freshAt });
    expect(entryOf(world, key).state).toBe('queued');
    expect(sends(fake)).toEqual([]);
    expect(report.lines).toContainEqual({ key, channel: 'telegram', state: 'queued', note: 'held by another drain' });
  });

  it('queues the text form for a Slack label over 75 characters', async () => {
    const world = botWorld();
    const long = 'a'.repeat(80);
    const { runId } = await parked(world, 'ask-slack', '{targets: [slack:C0123ABCD]}', `STUB:decide=Which channel?\nSTUB:option=email\nSTUB:option=${long}\n`);
    const key = noticeKey(runId, 'slack');
    const entry = entryOf(world, key);
    expect(entry.text.endsWith(`\n\nReply with a number:\n1  email\n2  ${long}`)).toBe(true);
    expect(entry.text).not.toContain('Press a button');
    expect(recordOf(world, runId).delivery[0]?.state).toBe('queued');

    const fake = fakeTransport({ name: 'slack' });
    await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { slack: fake } });
    const sent = sends(fake);
    expect(sent).toHaveLength(1);
    expect(sent[0]?.intent).toMatchObject({ kind: 'text', choices: null });
  });

  it('measures the Slack cap against the drawn label', async () => {
    // 74 code points plus the number and its two spaces is 77, over the 75 cap.
    const over = 'a'.repeat(74);
    const overWorld = botWorld();
    const overRun = await parked(overWorld, 'ask-slack-over', '{targets: [slack:C0123ABCD]}', `STUB:decide=Which channel?\nSTUB:option=email\nSTUB:option=${over}\n`);
    const overEntry = entryOf(overWorld, noticeKey(overRun.runId, 'slack'));
    expect(overEntry.text.endsWith(`\n\nReply with a number:\n1  email\n2  ${over}`)).toBe(true);
    expect(overEntry.text).not.toContain('Press a button');

    const overFake = fakeTransport({ name: 'slack' });
    await drainQueue({ stateRoot: overWorld.stateRoot, identity: IDENTITY, transports: { slack: overFake }, hooks: hooks(overWorld) });
    const overSent = sends(overFake);
    expect(overSent).toHaveLength(1);
    expect(overSent[0]?.intent).toMatchObject({ kind: 'text', choices: null });

    // 70 code points plus the number and its two spaces is 73, inside the cap.
    const under = 'b'.repeat(70);
    const underWorld = botWorld();
    const underRun = await parked(underWorld, 'ask-slack-under', '{targets: [slack:C0123ABCD]}', `STUB:decide=Which channel?\nSTUB:option=email\nSTUB:option=${under}\n`);
    const underEntry = entryOf(underWorld, noticeKey(underRun.runId, 'slack'));
    expect(underEntry.text.endsWith('\n\nPress a button to answer.')).toBe(true);
    expect(underEntry.text).not.toContain('Reply with a number');

    const underFake = fakeTransport({ name: 'slack' });
    await drainQueue({ stateRoot: underWorld.stateRoot, identity: IDENTITY, transports: { slack: underFake }, hooks: hooks(underWorld) });
    const underSent = sends(underFake);
    expect(underSent).toHaveLength(1);
    expect(underSent[0]?.intent).toMatchObject({ kind: 'buttons', choices: ['email', under] });
  });

  it('draws a button label from the channel contract', () => {
    expect(BUTTON_LABEL_MAX).toEqual({ slack: 75, discord: 80 });
    expect(drawnButtonLabels(['YES', 'NO'])).toEqual(['YES', 'NO']);
    expect(drawnButtonLabels(['email', 'chat'])).toEqual(['1  email', '2  chat']);
  });

  it('waits the backoff ladder', async () => {
    expect(BACKOFF_MS).toEqual([0, 5000, 25000, 120000, 600000]);
    expect(MAX_ATTEMPTS).toBe(5);

    const world = botWorld();
    const t0 = new Date('2026-11-25T21:05:04.000Z');
    const key = `send-${'b'.repeat(32)}`;
    const queued = enqueueChannel({ stateRoot: world.stateRoot, identity: IDENTITY, key, channel: 'telegram', conversationId: '81234567', text: 'hello', now: t0 });
    expect(queued.ok).toBe(true);
    expect(entryOf(world, key).nextAttemptAt).toBe(t0.toISOString());

    const fake = fakeTransport({ sends: [err({ retryable: true }), err({ retryable: true }), err({ retryable: true }), err({ retryable: true }), err({ retryable: true })] });
    let due = t0;
    for (let n = 1; n <= 4; n += 1) {
      await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: fake }, now: due });
      const entry = entryOf(world, key);
      expect(entry.attempts).toBe(n);
      expect(entry.state).toBe('queued');
      expect(entry.nextAttemptAt).toBe(new Date(due.getTime() + BACKOFF_MS[n]).toISOString());
      const before = sends(fake).length;
      await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: fake }, now: new Date(due.getTime() + BACKOFF_MS[n] - 1) });
      expect(sends(fake).length).toBe(before);
      due = new Date(due.getTime() + BACKOFF_MS[n]);
    }

    const last = await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: fake }, now: due });
    const failed = entryOf(world, key);
    expect(failed.state).toBe('failed');
    expect(failed.attempts).toBe(5);
    expect(last.failed).toBe(1);

    const limitedKey = `send-${'c'.repeat(32)}`;
    const limitedQueued = enqueueChannel({ stateRoot: world.stateRoot, identity: IDENTITY, key: limitedKey, channel: 'telegram', conversationId: '81234567', text: 'hello', now: t0 });
    expect(limitedQueued.ok).toBe(true);
    const waitError = { kind: 'rate-limited', message: 'HTTP 429', unsupported: false, retryable: true, sentBeforeError: false, retryAfterMs: 9000 };
    const limited = fakeTransport({ sends: [{ ok: false, error: waitError }] });
    await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: limited }, now: t0 });
    const waited = entryOf(world, limitedKey);
    expect(waited.nextAttemptAt).toBe(new Date(t0.getTime() + 9000).toISOString());
    expect(Object.keys(waited.error ?? {}).sort()).toEqual(['kind', 'message', 'retryable', 'sentBeforeError', 'unsupported']);
  });

  it('withholds a prompt whose option holds a secret', async () => {
    const world = botWorld();
    const SECRET = 'planted-vault-value-7731';
    const { runId, itemId } = await parked(world, 'ask-local', null);

    const stored = setSecret({ stateRoot: world.stateRoot, identity: IDENTITY, name: 'demo', value: SECRET, store: 'file', setBy: null });
    expect(stored.ok).toBe(true);

    const item = readNeedsYouItem(world.stateRoot, IDENTITY, itemId);
    if (!item.ok) throw new Error(item.reason);
    expect(writeNeedsYouItem(world.stateRoot, { ...item.value, options: ['email', `send ${SECRET}`] }).ok).toBe(true);

    const record = recordOf(world, runId);
    const queuedRow = { channel: 'telegram', target: 'telegram:81234567', state: 'queued' as const, evidence: null, itemId };
    expect(writeRunRecord(world.stateRoot, { ...record, delivery: [queuedRow] }).ok).toBe(true);

    const delivered = deliverRecord({ stateRoot: world.stateRoot, identity: IDENTITY, runId, env: world.env, checkoutRoot: world.checkoutRoot });
    expect(delivered.ok).toBe(true);
    const row = recordOf(world, runId).delivery[0];
    expect(row?.state).toBe('not-attempted');
    expect(row?.evidence).toBe('withheld: the message holds a literal of key vault:demo');
    expect(listQueueEntries(world.stateRoot, IDENTITY)).toEqual([]);
  });

  it('queues the button form on a buttons channel', async () => {
    const world = botWorld();
    const { runId, itemId } = await parked(world, 'ask-tg', '{targets: [telegram:81234567]}');
    const entry = entryOf(world, noticeKey(runId, 'telegram'));
    expect(entry.text.endsWith('\n\nPress a button to answer.')).toBe(true);
    expect(entry.text).toContain(`Needs-you item ${itemId}: Which channel?`);
    expect(entry.text).not.toContain('Reply with a number');

    const fake = fakeTransport();
    await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: fake }, hooks: hooks(world) });
    const sent = sends(fake);
    expect(sent).toHaveLength(1);
    expect(sent[0]?.intent).toMatchObject({ kind: 'buttons', itemId, choices: ['email', 'chat'] });
  });

  it('queues the text form otherwise', async () => {
    const world = botWorld();
    const { runId } = await parked(world, 'ask-signal', '{targets: [signal:+15550001]}');
    const entry = entryOf(world, noticeKey(runId, 'signal'));
    expect(entry.text.endsWith('\n\nReply with a number:\n1  email\n2  chat')).toBe(true);

    const fake = fakeTransport({ name: 'signal' });
    await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { signal: fake }, hooks: hooks(world) });
    const sent = sends(fake);
    expect(sent).toHaveLength(1);
    expect(sent[0]?.intent).toMatchObject({ kind: 'text', choices: null });
  });

  it('queues a prompt for the channel that asked', async () => {
    const world = botWorld();
    const { runId, itemId } = await parked(world, 'ask-tg', '{targets: [telegram:81234567]}');
    const key = noticeKey(runId, 'telegram');
    expect(recordOf(world, runId).delivery).toEqual([{ channel: 'telegram', target: 'telegram:81234567', state: 'queued', evidence: key, itemId }]);
    expect(entryOf(world, key)).toMatchObject({ state: 'queued', conversationId: '81234567', itemId, runId });

    const before = readApprovalIndex(world.stateRoot, IDENTITY);
    if (!before.ok) throw new Error(before.reason);
    expect(before.value.index.prompts[itemId]).toBeUndefined();

    const fake = fakeTransport();
    await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: fake }, hooks: hooks(world) });
    const after = readApprovalIndex(world.stateRoot, IDENTITY);
    if (!after.ok) throw new Error(after.reason);
    expect(after.value.index.prompts[itemId]).toMatchObject({ channel: 'telegram', conversation: '81234567', choices: ['email', 'chat'] });
    expect(entryOf(world, key).state).toBe('delivered');
    expect(recordOf(world, runId).delivery[0]?.state).toBe('delivered');
  });

  it("queues a prompt for the request's reply target", async () => {
    const world = botWorld();
    // A queued run uses only approved bytes, so the definition is approved before it runs.
    writeBot(world, 'ask-chat', bot('ask-chat', null, PARK));
    approveBots(world);
    const { runId, itemId } = await parked(world, 'ask-chat', null, PARK, {
      request: { kind: 'queued', requestId: 'rq-reply-target', source: 'telegram', firedSlot: null, prompt: '', delivery: 'telegram:81234567' },
    });
    const key = noticeKey(runId, 'telegram');
    expect(recordOf(world, runId).delivery).toEqual([{ channel: 'telegram', target: 'telegram:81234567', state: 'queued', evidence: key, itemId }]);
    expect(entryOf(world, key).conversationId).toBe('81234567');
    expect(entryOf(world, key).state).toBe('queued');

    const fake = fakeTransport();
    await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: fake }, hooks: hooks(world) });
    expect(recordOf(world, runId).delivery[0]?.state).toBe('delivered');
  });
});

describe('IO-27 a rewrite hook that throws stops no send', () => {
  it('delivers a queued entry when beforePass throws', async () => {
    const world = botWorld();
    const queued = enqueueChannel({
      stateRoot: world.stateRoot,
      identity: IDENTITY,
      key: 'send-io27-throw',
      channel: 'telegram',
      conversationId: '81234567',
      text: 'hello',
    });
    if (!queued.ok) throw new Error(queued.reason);
    const fake = fakeTransport();

    // A rewrite reads the approval index, which can throw while another process holds its lock, and that must never block a send.
    await drainQueue({
      stateRoot: world.stateRoot,
      identity: IDENTITY,
      transports: { telegram: fake },
      hooks: { beforePass: () => { throw new Error('channel-busy'); } },
    });

    const read = readQueueEntry(world.stateRoot, IDENTITY, 'send-io27-throw');
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.state).toBe('delivered');
    expect(fake.calls.filter((call) => call.op === 'send')).toHaveLength(1);
  });
});

describe('a reply target that names a thread', () => {
  it('queues the chat and its thread apart, sends into the thread and records the outcome on the run', async () => {
    const world = botWorld();
    const { runId, itemId } = await parked(world, 'ask-thread', null);
    const target = 'slack:C07ADA0002#1764104800.000100';
    const record = recordOf(world, runId);
    const queuedRow = { channel: 'slack', target, state: 'queued' as const, evidence: null, itemId };
    expect(writeRunRecord(world.stateRoot, { ...record, delivery: [queuedRow] }).ok).toBe(true);

    expect(deliverRecord({ stateRoot: world.stateRoot, identity: IDENTITY, runId, env: world.env, checkoutRoot: world.checkoutRoot }).ok).toBe(true);
    const entry = entryOf(world, noticeKey(runId, 'slack'));
    expect(entry.conversationId).toBe('C07ADA0002');
    expect(entry.chatThreadId).toBe('1764104800.000100');

    const fake = fakeTransport();
    await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { slack: fake }, hooks: hooks(world) });
    const sent = sends(fake);
    expect(sent).toHaveLength(1);
    expect(sent[0]?.intent).toMatchObject({ conversationId: 'C07ADA0002', chatThreadId: '1764104800.000100' });
    expect(recordOf(world, runId).delivery[0]).toMatchObject({ target, state: 'delivered' });
  });

  it('leaves an entry outside a thread in the shape it always had, and reads a Signal group id whole', () => {
    const world = botWorld();
    const plain = enqueueChannel({ stateRoot: world.stateRoot, identity: IDENTITY, key: `send-${'d'.repeat(32)}`, channel: 'telegram', conversationId: '81234567', text: 'hi' });
    if (!plain.ok) throw new Error(plain.reason);
    expect('chatThreadId' in plain.value.entry).toBe(false);
    expect(splitChatThread('signal', 'group:ab#cd')).toEqual({ chatId: 'group:ab#cd', threadId: null });
    expect(splitChatThread('telegram', '-100123#7')).toEqual({ chatId: '-100123', threadId: '7' });
    expect(chatTarget('whatsapp', '15550122', '7')).toBe('whatsapp:15550122');
  });
});

describe('per-chat order in the drain', () => {
  const START = Date.parse('2026-12-12T10:00:00.000Z');

  /** Queue one text entry at a fixed instant, so the queue order is the order a test names. */
  function queueAt(world: BotWorld, key: string, channel: 'telegram' | 'slack' | 'whatsapp', conversationId: string, offsetMs: number, runId: string | null = null): void {
    const queued = enqueueChannel({ stateRoot: world.stateRoot, identity: IDENTITY, key, channel, conversationId, text: key, runId, now: new Date(START + offsetMs) });
    if (!queued.ok) throw new Error(queued.reason);
  }

  /** The keys a fake transport was asked to send, in order. */
  function sentKeys(fake: FakeTransport): (string | undefined)[] {
    return sends(fake).map((call) => call.intent?.idempotencyKey);
  }

  it('sends entries of one millisecond in the order they were queued, whatever their keys say', async () => {
    const world = botWorld();
    const queued = ['c', 'a', 'b'].map((letter) => `reply-${letter.repeat(32)}`);
    for (const key of queued) queueAt(world, key, 'telegram', '81234567', 0);
    const entries = listQueueEntries(world.stateRoot, IDENTITY);
    expect(entries.map((entry) => entry.idempotencyKey)).toEqual(queued);
    expect(entries.map((entry) => entry.enqueuedTie)).toEqual([undefined, 1, 2]);

    const fake = fakeTransport({});
    await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: fake }, now: new Date(START + 1000) });
    expect(sentKeys(fake)).toEqual(queued);
    // The drain wrote each entry again, and its place stays with it.
    expect(listQueueEntries(world.stateRoot, IDENTITY).map((entry) => entry.idempotencyKey)).toEqual(queued);
  });

  it('holds a chat behind a backed-off head of line while another chat drains', async () => {
    const world = botWorld();
    const [a1, a2, a3, b1] = ['a', 'b', 'c', 'd'].map((letter) => `send-${letter.repeat(32)}`);
    queueAt(world, a1, 'telegram', '81234567', 0);
    queueAt(world, a2, 'telegram', '81234567', 1);
    queueAt(world, a3, 'telegram', '81234567', 2);
    queueAt(world, b1, 'telegram', '99887766', 3);

    const fake = fakeTransport({ sends: [err({ kind: 'rate-limited', retryable: true })] });
    const first = await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: fake }, now: new Date(START + 10) });
    expect(sentKeys(fake)).toEqual([a1, b1]);
    expect(entryOf(world, a1)).toMatchObject({ state: 'queued', attempts: 1 });
    expect(entryOf(world, a2).state).toBe('queued');
    expect(entryOf(world, a3).state).toBe('queued');
    expect(entryOf(world, b1).state).toBe('delivered');
    expect(first.lines).toContainEqual({ key: a2, channel: 'telegram', state: 'queued', note: `waits for ${a1} in its chat` });

    // While the head is still in back-off, nothing of its chat goes.
    await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: fake }, now: new Date(START + 20) });
    expect(sentKeys(fake)).toEqual([a1, b1]);

    // Once the head is due and lands, the rest of the chat follows in the same pass, in order.
    await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: fake }, now: new Date(START + 10 + BACKOFF_MS[1]) });
    expect(sentKeys(fake)).toEqual([a1, b1, a1, a2, a3]);
    for (const key of [a1, a2, a3]) expect(entryOf(world, key).state).toBe('delivered');
  });

  it('holds a chat behind a head of line another live drain is sending, and sends an untried earlier entry first in a one-key drain', async () => {
    const world = botWorld();
    const [head, later, untried, wanted] = ['e', 'f', 'g', 'h'].map((letter) => `send-${letter.repeat(32)}`);
    queueAt(world, head, 'telegram', '81234567', 0);
    queueAt(world, later, 'telegram', '81234567', 1);
    queueAt(world, untried, 'telegram', '99887766', 2);
    queueAt(world, wanted, 'telegram', '99887766', 3);
    writeStateFile(queueEntryFile(world.stateRoot, IDENTITY, head), { ...entryOf(world, head), state: 'sending' });
    writeFileSync(join(queueFolder(world.stateRoot, IDENTITY), `${head}.claim`), `${JSON.stringify({ pid: process.pid, at: new Date(START).toISOString() }, null, 2)}\n`);

    const fake = fakeTransport();
    const held = await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: fake }, only: later, now: new Date(START + 10), wallClock: () => new Date(START + 10) });
    expect(entryOf(world, later).state).toBe('queued');
    expect(held.lines).toContainEqual({ key: later, channel: 'telegram', state: 'queued', note: `waits for ${head} in its chat` });

    // A one-key drain tries the earlier entry of its chat first, so the wanted message never overtakes it.
    await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: fake }, only: wanted, now: new Date(START + 10) });
    expect(sentKeys(fake)).toEqual([untried, wanted]);
    expect(entryOf(world, untried).state).toBe('delivered');
    expect(entryOf(world, wanted).state).toBe('delivered');
  });

  it('never lets a manual send overtake a head of line whose back-off ran out', async () => {
    const world = botWorld();
    const [head, manual] = ['m', 'n'].map((letter) => `send-${letter.repeat(32)}`);
    queueAt(world, head, 'telegram', '81234567', 0);
    const fake = fakeTransport({ sends: [err({ kind: 'rate-limited', retryable: true })] });
    await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: fake }, now: new Date(START + 10) });
    expect(entryOf(world, head)).toMatchObject({ state: 'queued', attempts: 1 });

    // While the head is still in back-off, the manual send stays queued behind it.
    queueAt(world, manual, 'telegram', '81234567', 20);
    const early = await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: fake }, only: manual, now: new Date(START + 30) });
    expect(sentKeys(fake)).toEqual([head]);
    expect(early.lines).toContainEqual({ key: manual, channel: 'telegram', state: 'queued', note: `waits for ${head} in its chat` });

    // Once the head's wait ran out, the manual send's drain sends the head first, then the manual message.
    await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: fake }, only: manual, now: new Date(START + 10 + BACKOFF_MS[1]) });
    expect(sentKeys(fake)).toEqual([head, head, manual]);
    expect(entryOf(world, head).state).toBe('delivered');
    expect(entryOf(world, manual).state).toBe('delivered');
  });

  it('releases a chat whose head of line has a sending claim past the age limit, as unknown and never resent', async () => {
    const world = botWorld();
    const [head, later] = ['o', 'p'].map((letter) => `send-${letter.repeat(32)}`);
    queueAt(world, head, 'telegram', '81234567', 0);
    queueAt(world, later, 'telegram', '81234567', 1);
    writeStateFile(queueEntryFile(world.stateRoot, IDENTITY, head), { ...entryOf(world, head), state: 'sending', attempts: 1 });
    // The claim names a live process, as a reused process id would, but it is older than any send can run.
    writeFileSync(join(queueFolder(world.stateRoot, IDENTITY), `${head}.claim`), `${JSON.stringify({ pid: process.pid, at: new Date(START).toISOString() }, null, 2)}\n`);

    const fake = fakeTransport();
    const fresh = await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: fake }, now: new Date(START + CLAIM_MAX_AGE_MS), wallClock: () => new Date(START + CLAIM_MAX_AGE_MS) });
    expect(entryOf(world, head).state).toBe('sending');
    expect(fresh.lines).toContainEqual({ key: later, channel: 'telegram', state: 'queued', note: `waits for ${head} in its chat` });

    const report = await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: fake }, now: new Date(START + CLAIM_MAX_AGE_MS + 1), wallClock: () => new Date(START + CLAIM_MAX_AGE_MS + 1) });
    expect(entryOf(world, head).state).toBe('unknown');
    expect(report.unknown.map((entry) => entry.idempotencyKey)).toEqual([head]);
    expect(sentKeys(fake)).toEqual([later]);
    expect(entryOf(world, later).state).toBe('delivered');
  });

  it('stamps a claim with the wall clock it is taken at, so a pass that runs long never looks stopped to another drain', async () => {
    const world = botWorld();
    const key = `send-${'s'.repeat(32)}`;
    queueAt(world, key, 'telegram', '81234567', 0);

    // The first pass began at START but reaches this entry twenty minutes later on the wall clock.
    let wall = START + 20 * 60 * 1000;
    const fake = fakeTransport();
    let open: () => void = () => {};
    const gate = new Promise<void>((resolve) => { open = () => resolve(); });
    let calls = 0;
    const slow: FakeTransport = { ...fake, send: async (intent) => { calls += 1; await gate; return fake.send(intent); } };
    const first = drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: slow }, now: new Date(START), wallClock: () => new Date(wall) });

    // A second drain a minute later on the wall clock finds a claim one minute old, which is live.
    wall += 60 * 1000;
    const second = await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: slow }, now: new Date(wall), wallClock: () => new Date(wall) });
    expect(second.unknown).toEqual([]);
    expect(entryOf(world, key).state).toBe('sending');
    expect(calls).toBe(1);

    open();
    await first;
    expect(entryOf(world, key).state).toBe('delivered');
    expect(calls).toBe(1);
  });

  it('lets a later message go when the prompt ahead of it cannot be indexed because its item is gone', async () => {
    const world = botWorld();
    const prompt = `send-${'t'.repeat(32)}`;
    const later = `send-${'u'.repeat(32)}`;
    const queued = enqueueChannel({ stateRoot: world.stateRoot, identity: IDENTITY, key: prompt, channel: 'telegram', conversationId: '81234567', text: 'Which channel?', itemId: '20261212T100000Z-deadbeef', now: new Date(START) });
    if (!queued.ok) throw new Error(queued.reason);
    queueAt(world, later, 'telegram', '81234567', 1);

    const fake = fakeTransport();
    const report = await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: fake }, hooks: hooks(world), now: new Date(START + 10) });
    expect(sentKeys(fake)).toEqual([later]);
    expect(entryOf(world, prompt).state).toBe('queued');
    expect(entryOf(world, later).state).toBe('delivered');
    expect(report.lines.find((line) => line.key === prompt)?.note).toMatch(/^held: /);
  });

  it('tries an entry whose next attempt time does not parse rather than holding its chat', async () => {
    const world = botWorld();
    const [head, later] = ['q', 'r'].map((letter) => `send-${letter.repeat(32)}`);
    queueAt(world, head, 'telegram', '81234567', 0);
    queueAt(world, later, 'telegram', '81234567', 1);
    writeStateFile(queueEntryFile(world.stateRoot, IDENTITY, head), { ...entryOf(world, head), nextAttemptAt: 'not a time' });

    const fake = fakeTransport();
    await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram: fake }, now: new Date(START + 10) });
    expect(sentKeys(fake)).toEqual([head, later]);
  });

  it('keeps a backed-off first message as the thread parent of its run', async () => {
    const world = botWorld();
    const runId = '20261212T100000Z-0a1b2c3d';
    const opener = `notice-${runId}-slack`;
    const followUp = `send-${'i'.repeat(32)}`;
    queueAt(world, opener, 'slack', 'C07ADA0002', 0, runId);
    queueAt(world, followUp, 'slack', 'C07ADA0002', 1, runId);

    const fake = fakeTransport({ name: 'slack', sends: [err({ kind: 'rate-limited', retryable: true })] });
    await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { slack: fake }, now: new Date(START + 10) });
    expect(sentKeys(fake)).toEqual([opener]);

    await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { slack: fake }, now: new Date(START + 10 + BACKOFF_MS[1]) });
    const sent = sends(fake);
    expect(sentKeys(fake)).toEqual([opener, opener, followUp]);
    expect(sent.slice(0, 2).every((call) => call.intent?.threadId === null)).toBe(true);
    const parent = entryOf(world, opener).platformMessageIds[0];
    expect(parent).toBeDefined();
    expect(sent[2]?.intent?.threadId).toBe(parent);
  });

  it(`backs off only the chat a WhatsApp ${WHATSAPP_PAIR_RATE_LIMIT_CODE} names while another chat sends in the same drain`, async () => {
    const world = botWorld();
    for (const [name, value] of [['whatsapp', 'test-whatsapp-token-pacing-1'], ['whatsapp-phone-number-id', '100000000000001']]) {
      const stored = setSecret({ stateRoot: world.stateRoot, identity: IDENTITY, name, value, store: 'file', setBy: null });
      if (!stored.ok) throw new Error(stored.reason);
    }
    const [a1, a2, b1] = ['j', 'k', 'l'].map((letter) => `send-${letter.repeat(32)}`);
    queueAt(world, a1, 'whatsapp', '15550101', 0);
    queueAt(world, a2, 'whatsapp', '15550101', 1);
    queueAt(world, b1, 'whatsapp', '15550202', 2);

    const posted: string[] = [];
    const transport = createWhatsAppTransport({
      stateRoot: world.stateRoot,
      identity: IDENTITY,
      checkoutRoot: world.checkoutRoot,
      secretName: 'whatsapp',
      env: world.env,
      resolveEnv: world.env,
      listenPort: 0,
      log: () => {},
      fetch: async (_url, init) => {
        const to = String((JSON.parse(init.body) as { to: unknown }).to);
        posted.push(to);
        const limited = to === '15550101';
        const body = limited
          ? { error: { message: '(#131056) (Business Account, Consumer Account) pair rate limit hit', type: 'OAuthException', code: WHATSAPP_PAIR_RATE_LIMIT_CODE } }
          : { messaging_product: 'whatsapp', contacts: [{ input: to, wa_id: to }], messages: [{ id: `wamid.pacing-${to}` }] };
        return { status: limited ? 400 : 200, headers: { get: () => null }, text: async () => JSON.stringify(body) };
      },
    });

    const now = new Date(START + 10);
    await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { whatsapp: transport }, now });
    expect(posted).toEqual(['15550101', '15550202']);
    expect(entryOf(world, a1)).toMatchObject({
      state: 'queued',
      attempts: 1,
      nextAttemptAt: new Date(now.getTime() + BACKOFF_MS[1]).toISOString(),
      error: { kind: 'pair-rate-limited', retryable: true, sentBeforeError: false },
    });
    expect(entryOf(world, a2).state).toBe('queued');
    expect(entryOf(world, b1).state).toBe('delivered');
  });
});

describe('the listener tick keeps channel state bounded by retention', () => {
  const HOUR = 3_600_000;
  const DAY = 24 * HOUR;

  /** One entry of a channel that last moved `age` before now, in the state a test names. */
  function aged(world: BotWorld, key: string, channel: ChannelName, state: QueueState, age: number, now: Date): void {
    const then = new Date(now.getTime() - age);
    const made = enqueueChannel({ stateRoot: world.stateRoot, identity: IDENTITY, key, channel, conversationId: '81234567', text: key, now: then });
    if (!made.ok) throw new Error(made.reason);
    const settled = state !== 'queued' && state !== 'sending';
    writeStateFile(queueEntryFile(world.stateRoot, IDENTITY, key), { ...made.value.entry, state, nextAttemptAt: settled ? null : then.toISOString(), updatedAt: then.toISOString() });
  }

  it('deletes a final entry past 14 days and keeps a 13-day one, an unfinished one, an open dead letter and another channel\'s', () => {
    const world = botWorld();
    const now = new Date('2026-12-12T12:00:00Z');
    aged(world, 'retention-delivered-15d', 'telegram', 'delivered', 15 * DAY, now);
    aged(world, 'retention-failed-15d', 'telegram', 'failed', 15 * DAY, now);
    aged(world, 'retention-unknown-15d', 'telegram', 'unknown', 15 * DAY, now);
    aged(world, 'retention-delivered-13d', 'telegram', 'delivered', 13 * DAY, now);
    aged(world, 'retention-queued-15d', 'telegram', 'queued', 15 * DAY, now);
    aged(world, 'retention-slack-15d', 'slack', 'delivered', 15 * DAY, now);
    // A dead letter the operator dismissed 15 days ago has had its retention, counted from the dismissal.
    aged(world, 'retention-dismissed-15d', 'telegram', 'unknown', 20 * DAY, now);
    const dismissed = dismissDeadLetter({ stateRoot: world.stateRoot, identity: IDENTITY, key: 'retention-dismissed-15d', now: new Date(now.getTime() - 15 * DAY) });
    expect(dismissed.ok).toBe(true);

    const swept = sweepChannelState({ stateRoot: world.stateRoot, identity: IDENTITY, channel: 'telegram', now });

    expect(swept.entries).toBe(2);
    expect(listQueueEntries(world.stateRoot, IDENTITY).map((entry) => entry.idempotencyKey).sort()).toEqual([
      'retention-delivered-13d',
      'retention-failed-15d',
      'retention-queued-15d',
      'retention-slack-15d',
      'retention-unknown-15d',
    ]);
  });

  it('deletes a 40-hour WhatsApp seen record, keeps a 30-hour one, and holds Telegram to its own shorter window', () => {
    const world = botWorld();
    const now = new Date('2026-12-12T12:00:00Z');
    const seen = (channel: ChannelName, messageId: string, age: number): void => {
      writeSeenRecord(world.stateRoot, IDENTITY, { channel, messageId, requestId: null }, new Date(now.getTime() - age));
    };
    seen('whatsapp', 'wamid.30h', 30 * HOUR);
    seen('whatsapp', 'wamid.40h', 40 * HOUR);
    seen('telegram', 'update:25h', 25 * HOUR);
    seen('telegram', 'update:30h', 30 * HOUR);

    expect(sweepChannelState({ stateRoot: world.stateRoot, identity: IDENTITY, channel: 'whatsapp', now }).seen).toBe(1);
    expect(readSeenRecord(world.stateRoot, IDENTITY, 'whatsapp', 'wamid.30h')).not.toBeNull();
    expect(readSeenRecord(world.stateRoot, IDENTITY, 'whatsapp', 'wamid.40h')).toBeNull();
    // A WhatsApp sweep never reaches Telegram's records, and Telegram's 30-hour record is past its 24-hour window plus the margin.
    expect(readSeenRecord(world.stateRoot, IDENTITY, 'telegram', 'update:30h')).not.toBeNull();

    expect(sweepChannelState({ stateRoot: world.stateRoot, identity: IDENTITY, channel: 'telegram', now }).seen).toBe(1);
    expect(readSeenRecord(world.stateRoot, IDENTITY, 'telegram', 'update:25h')).not.toBeNull();
    expect(readSeenRecord(world.stateRoot, IDENTITY, 'telegram', 'update:30h')).toBeNull();
  });

  it('sweeps nothing on a host that has no channel state yet', () => {
    const world = botWorld();
    expect(sweepChannelState({ stateRoot: world.stateRoot, identity: IDENTITY, channel: 'whatsapp' })).toEqual({ entries: 0, seen: 0 });
  });
});

describe('an offline send stays queued', () => {
  /** What Node's fetch throws when the host cannot reach the provider: one shared message, and the code on the cause. */
  function offlineFetch(code: string, calls: string[]): CloudFetch {
    return async (url) => {
      calls.push(url);
      throw new TypeError('fetch failed', { cause: Object.assign(new Error(`connect ${code}`), { code }) });
    };
  }

  /** A fetch that answers every call with one body, the provider once the network is back. */
  function answering(body: unknown, calls: string[]): CloudFetch {
    return async (url) => {
      calls.push(url);
      return { status: 200, headers: { get: () => null }, text: async () => JSON.stringify(body) };
    };
  }

  /** Store one vault value in the file backend, or throw naming the refusal. */
  function store(world: BotWorld, name: string, value: string): void {
    const stored = setSecret({ stateRoot: world.stateRoot, identity: IDENTITY, name, value, store: 'file', setBy: null });
    if (!stored.ok) throw new Error(stored.reason);
  }

  interface OfflineCase {
    channel: 'telegram' | 'slack' | 'whatsapp';
    conversationId: string;
    /** The body the provider answers a send with once the network is back. */
    online: unknown;
    prepare(world: BotWorld): void;
    transport(world: BotWorld, fetch: CloudFetch): Pick<ChannelAdapter, 'send'>;
  }

  const shared = (world: BotWorld) => ({
    stateRoot: world.stateRoot,
    identity: IDENTITY,
    checkoutRoot: world.checkoutRoot,
    env: world.env,
    resolveEnv: world.env,
    log: () => {},
  });

  const cases: OfflineCase[] = [
    {
      channel: 'telegram',
      conversationId: '81234567',
      online: { ok: true, result: { message_id: 7 } },
      prepare: (world) => store(world, 'telegram', 'test-telegram-token-offline-1'),
      transport: (world, fetch) => createTelegramTransport({ ...shared(world), secretName: 'telegram', fetch, sleep: async () => {} }),
    },
    {
      channel: 'slack',
      conversationId: 'D07ADA0001',
      online: { ok: true, ts: '1764104800.000100' },
      prepare: (world) => store(world, 'slack-bot', 'test-slack-bot-token-offline-1'),
      transport: (world, fetch) => createSlackTransport({ ...shared(world), secretName: 'slack', fetch, sleep: async () => {} }),
    },
    {
      channel: 'whatsapp',
      conversationId: '15550122',
      online: { messages: [{ id: 'wamid.TEST.offline.1' }] },
      prepare: (world) => {
        store(world, 'whatsapp', 'test-whatsapp-token-offline-1');
        store(world, 'whatsapp-phone-number-id', '100000000000001');
        recordLastInbound(world.stateRoot, IDENTITY, 'whatsapp', '15550122', new Date());
      },
      transport: (world, fetch) => createWhatsAppTransport({ ...shared(world), secretName: 'whatsapp', fetch, listenPort: 0 }),
    },
  ];

  for (const held of cases) {
    for (const code of ['ECONNREFUSED', 'ENOTFOUND']) {
      it(`keeps a ${held.channel} entry queued offline on ${code} and sends it once the provider answers`, async () => {
        const world = botWorld();
        held.prepare(world);
        const keys = [`send-${'a'.repeat(32)}`, `send-${'b'.repeat(32)}`];
        for (const key of keys) {
          const queued = enqueueChannel({ stateRoot: world.stateRoot, identity: IDENTITY, key, channel: held.channel, conversationId: held.conversationId, text: 'hello' });
          expect(queued.ok).toBe(true);
        }

        const offlineCalls: string[] = [];
        const offline = await drainQueue({
          stateRoot: world.stateRoot,
          identity: IDENTITY,
          transports: { [held.channel]: held.transport(world, offlineFetch(code, offlineCalls)) },
        });
        expect(offline.refusal?.reason).toBe(CHANNEL_OFFLINE);
        expect(offline.unknown).toEqual([]);
        // The channel is held after its first refusal, so the second entry is never tried against a network that is not there.
        expect(offlineCalls).toHaveLength(1);
        for (const key of keys) {
          const entry = entryOf(world, key);
          expect(entry.state).toBe('queued');
          expect(entry.attempts).toBe(0);
        }

        const onlineCalls: string[] = [];
        const later = new Date(Date.now() + 60_000);
        const online = await drainQueue({
          stateRoot: world.stateRoot,
          identity: IDENTITY,
          transports: { [held.channel]: held.transport(world, answering(held.online, onlineCalls)) },
          now: later,
        });
        expect(online.refusal).toBeNull();
        expect(onlineCalls).toHaveLength(2);
        for (const key of keys) {
          const entry = entryOf(world, key);
          expect(entry.state).toBe('delivered');
          expect(entry.attempts).toBe(1);
        }
      });
    }
  }

  it('sends the other channels when one is offline, and keeps the refusal of the first that is down', async () => {
    const world = botWorld();
    for (const held of cases) held.prepare(world);
    const [telegram, slack, whatsapp] = cases as [OfflineCase, OfflineCase, OfflineCase];
    const queue: Array<[string, OfflineCase]> = [['1', telegram], ['2', telegram], ['3', slack], ['4', whatsapp]];
    const keyOf = (id: string): string => `send-${id.repeat(32)}`;
    queue.forEach(([id, held], at) => {
      const queued = enqueueChannel({
        stateRoot: world.stateRoot, identity: IDENTITY, key: keyOf(id), channel: held.channel, conversationId: held.conversationId, text: 'hello', now: new Date(Date.now() - 60_000 + at),
      });
      expect(queued.ok).toBe(true);
    });

    const calls: Record<string, string[]> = { telegram: [], slack: [], whatsapp: [] };
    const report = await drainQueue({
      stateRoot: world.stateRoot,
      identity: IDENTITY,
      transports: {
        telegram: telegram.transport(world, offlineFetch('ECONNREFUSED', calls.telegram as string[])),
        slack: slack.transport(world, answering(slack.online, calls.slack as string[])),
        whatsapp: whatsapp.transport(world, offlineFetch('ENOTFOUND', calls.whatsapp as string[])),
      },
    });

    expect(entryOf(world, keyOf('3')).state).toBe('delivered');
    for (const id of ['1', '2', '4']) expect(entryOf(world, keyOf(id))).toMatchObject({ state: 'queued', attempts: 0 });
    expect(calls.telegram).toHaveLength(1);
    expect(calls.whatsapp).toHaveLength(1);
    expect(report.lines.find((line) => line.key === keyOf('2'))).toMatchObject({ state: 'queued', note: 'channel unreachable in this pass' });
    expect(report.refusal).toMatchObject({ reason: CHANNEL_OFFLINE, detail: expect.stringMatching(/telegram|ECONNREFUSED/i) });
    expect(report.lines).toHaveLength(4);
  });

  it('keeps an offline code after a chunk landed queued, because the landed chunk is on record and is not sent again', async () => {
    const world = botWorld();
    cases[0]?.prepare(world);
    const key = `send-${'c'.repeat(32)}`;
    const queued = enqueueChannel({ stateRoot: world.stateRoot, identity: IDENTITY, key, channel: 'telegram', conversationId: '81234567', text: 'a'.repeat(5000) });
    expect(queued.ok).toBe(true);

    let call = 0;
    const halfway: CloudFetch = async () => {
      call += 1;
      if (call === 2) throw new TypeError('fetch failed', { cause: Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' }) });
      return { status: 200, headers: { get: () => null }, text: async () => JSON.stringify({ ok: true, result: { message_id: 7 + call } }) };
    };
    const telegram = createTelegramTransport({ ...shared(world), secretName: 'telegram', fetch: halfway, sleep: async () => {} });
    const report = await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram } });
    expect(report.refusal?.reason).toBe(CHANNEL_OFFLINE);
    expect(entryOf(world, key).state).toBe('queued');
    expect(call).toBe(2);

    await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { telegram }, now: new Date(Date.now() + 60_000) });
    // The landed first chunk is never posted again: the second drain makes one call, for the second chunk.
    expect(call).toBe(3);
    expect(entryOf(world, key)).toMatchObject({ state: 'delivered', platformMessageIds: ['8', '10'] });
  });
});

describe('the part cursor', () => {
  /** A Telegram transport over a scripted fetch, with no pacing wait, so a long message drains at once. */
  function telegramOver(world: TemporaryStateRoot, fetch: CloudFetch) {
    return createTelegramTransport({
      stateRoot: world.stateRoot,
      identity: world.identity,
      checkoutRoot: world.checkoutRoot,
      env: world.env,
      resolveEnv: world.env,
      log: () => {},
      secretName: 'telegram',
      fetch,
      sleep: async () => {},
    });
  }

  /** A state root holding a test Telegram token, so the real transport runs over a fake wire. */
  function partWorld(): TemporaryStateRoot {
    const world = temporaryStateRoot();
    const stored = setSecret({ stateRoot: world.stateRoot, identity: world.identity, name: 'telegram', value: 'test-telegram-token-parts-1', store: 'file', setBy: null });
    if (!stored.ok) throw new Error(stored.reason);
    return world;
  }

  /** A message that Telegram cuts into one full chunk per letter, so each post names its part. */
  function partsText(letters: string): string {
    return [...letters].map((letter) => letter.repeat(TELEGRAM_CHUNK_BYTES)).join('');
  }

  type Outcome = 'ok' | 'offline' | 'limited' | 'uncertain' | 'refused';

  /**
   * A Telegram wire that answers each post from a script, the last answer
   * repeating, and records the part every post that reached the provider
   * carried. An offline post never reaches it, so it is not recorded.
   */
  function scriptedWire(script: Outcome[]): { fetch: CloudFetch; reached: string[]; landed: string[] } {
    const reached: string[] = [];
    const landed: string[] = [];
    let call = 0;
    const fetch: CloudFetch = async (_url, init) => {
      const outcome = script[Math.min(call, script.length - 1)] as Outcome;
      call += 1;
      if (outcome === 'offline') throw new TypeError('fetch failed', { cause: Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' }) });
      const part = String((JSON.parse(init.body) as { text: string }).text[0]);
      reached.push(part);
      if (outcome === 'limited') {
        return { status: 429, headers: { get: () => null }, text: async () => JSON.stringify({ ok: false, error_code: 429, description: 'Too Many Requests', parameters: { retry_after: 1 } }) };
      }
      if (outcome === 'uncertain') return { status: 502, headers: { get: () => null }, text: async () => 'bad gateway' };
      if (outcome === 'refused') return { status: 400, headers: { get: () => null }, text: async () => JSON.stringify({ ok: false, error_code: 400, description: 'Bad Request' }) };
      landed.push(part);
      return { status: 200, headers: { get: () => null }, text: async () => JSON.stringify({ ok: true, result: { message_id: 100 + landed.length } }) };
    };
    return { fetch, reached, landed };
  }

  /** Queue one Telegram message under one key. */
  function queue(world: TemporaryStateRoot, key: string, text: string, extra: { runId?: string } = {}): void {
    const queued = enqueueChannel({ stateRoot: world.stateRoot, identity: world.identity, key, channel: 'telegram', conversationId: '81234567', text, ...extra });
    if (!queued.ok) throw new Error(queued.reason);
  }

  /** One entry under a state root, or a throw naming the read refusal. */
  function partEntry(world: TemporaryStateRoot, key: string): QueueEntry {
    const read = readQueueEntry(world.stateRoot, world.identity, key);
    if (!read.ok) throw new Error(read.reason);
    return read.value;
  }

  it('keeps the entry queued on an offline part 3 with its attempt count unchanged, then sends parts 3 to 5 only', async () => {
    const world = partWorld();
    const key = `send-${'1'.repeat(32)}`;
    queue(world, key, partsText('abcde'));

    const wire = scriptedWire(['ok', 'ok', 'offline', 'ok']);
    const first = await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { telegram: telegramOver(world, wire.fetch) } });
    expect(first.refusal?.reason).toBe(CHANNEL_OFFLINE);
    const held = partEntry(world, key);
    expect(held.state).toBe('queued');
    expect(held.attempts).toBe(0);
    expect(held.parts.map((part) => part.state)).toEqual(['delivered', 'delivered', 'queued', 'queued', 'queued']);
    expect(held.platformMessageIds).toEqual(['101', '102']);

    await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { telegram: telegramOver(world, wire.fetch) }, now: new Date(Date.now() + 60_000) });
    expect(wire.landed).toEqual(['a', 'b', 'c', 'd', 'e']);
    const done = partEntry(world, key);
    expect(done.state).toBe('delivered');
    expect(done.attempts).toBe(1);
    expect(done.platformMessageIds).toEqual(['101', '102', '103', '104', '105']);
  });

  it('marks part 3 and the entry unknown on an uncertain failure there, records parts 1 and 2, and posts nothing again', async () => {
    const world = partWorld();
    const key = `send-${'2'.repeat(32)}`;
    queue(world, key, partsText('abcde'));

    const wire = scriptedWire(['ok', 'ok', 'uncertain', 'ok']);
    const report = await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { telegram: telegramOver(world, wire.fetch) } });
    expect(report.unknown.map((entry) => entry.idempotencyKey)).toEqual([key]);
    const entry = partEntry(world, key);
    expect(entry.state).toBe('unknown');
    expect(entry.parts.map((part) => part.state)).toEqual(['delivered', 'delivered', 'unknown', 'queued', 'queued']);
    expect(entry.platformMessageIds).toEqual(['101', '102']);
    expect(entry.error?.sentBeforeError).toBe(true);

    await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { telegram: telegramOver(world, wire.fetch) }, now: new Date(Date.now() + 60_000) });
    expect(wire.reached).toEqual(['a', 'b', 'c']);
  });

  it('resumes a 40-part message from part 37 after a rate limit there', async () => {
    const world = partWorld();
    const key = `send-${'3'.repeat(32)}`;
    // Each part starts with its own two-letter tag, so the posts name their parts.
    const letters = Array.from({ length: 40 }, (_, at) => String.fromCharCode(0x41 + (at % 26)) + String.fromCharCode(0x61 + Math.floor(at / 26)));
    const text = letters.map((tag) => tag + 'x'.repeat(TELEGRAM_CHUNK_BYTES - 2)).join('');
    queue(world, key, text);

    const script: Outcome[] = [...Array<Outcome>(36).fill('ok'), 'limited', 'ok'];
    const posts: string[] = [];
    const tagged = scriptedWire(script);
    const fetch: CloudFetch = async (url, init) => {
      posts.push((JSON.parse(init.body) as { text: string }).text.slice(0, 2));
      return tagged.fetch(url, init);
    };
    const now = new Date();
    await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { telegram: telegramOver(world, fetch) }, now });
    const held = partEntry(world, key);
    expect(held.state).toBe('queued');
    expect(held.parts).toHaveLength(40);
    expect(held.parts.findIndex((part) => part.state !== 'delivered')).toBe(36);
    expect(Date.parse(held.nextAttemptAt ?? '')).toBeGreaterThan(now.getTime());

    await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { telegram: telegramOver(world, fetch) }, now: new Date(now.getTime() + 10 * 60_000) });
    expect(partEntry(world, key).state).toBe('delivered');
    // Part 37 was refused once and then posted with the three after it, and no part before it was posted twice.
    expect(posts.slice(37)).toEqual(letters.slice(36));
    expect(new Set(posts.slice(0, 36)).size).toBe(36);
  });

  it('leaves the landed parts on record when a drain stops between two parts, and posts none of them again', async () => {
    const world = partWorld();
    const key = `send-${'4'.repeat(32)}`;
    queue(world, key, partsText('abcde'));
    const file = queueEntryFile(world.stateRoot, world.identity, key);

    // The file as it stands when part 3 is posted is what a drain that died there would leave behind.
    let snapshot: string | null = null;
    const wire = scriptedWire(['ok']);
    const fetch: CloudFetch = async (url, init) => {
      if ((JSON.parse(init.body) as { text: string }).text[0] === 'c') snapshot = readFileSync(file, 'utf8');
      return wire.fetch(url, init);
    };
    await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { telegram: telegramOver(world, fetch) } });
    if (snapshot === null) throw new Error('part 3 was never posted');
    writeFileSync(file, snapshot);
    const stopped = partEntry(world, key);
    expect(stopped.state).toBe('sending');
    expect(stopped.parts.map((part) => part.state)).toEqual(['delivered', 'delivered', 'sending', 'queued', 'queued']);

    const swept = await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { telegram: telegramOver(world, wire.fetch) } });
    expect(swept.unknown.map((entry) => entry.idempotencyKey)).toEqual([key]);
    const entry = partEntry(world, key);
    expect(entry.parts.map((part) => part.state)).toEqual(['delivered', 'delivered', 'unknown', 'queued', 'queued']);
    expect(entry.platformMessageIds).toEqual(['101', '102']);
    expect(wire.reached).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('resumes from the file, not the listed copy, when another drain landed parts after the list', async () => {
    const world = partWorld();
    const earlier = `send-${'9'.repeat(32)}`;
    const key = `send-${'a'.repeat(32)}`;
    const queuedEarlier = enqueueChannel({ stateRoot: world.stateRoot, identity: world.identity, key: earlier, channel: 'slack', conversationId: 'D07ADA0001', text: 'first', now: new Date(Date.now() - 1000) });
    if (!queuedEarlier.ok) throw new Error(queuedEarlier.reason);
    queue(world, key, partsText('abc'));

    // While the drain sends the earlier entry, another drain lands parts 1 and 2 of the later one and leaves it queued.
    const file = queueEntryFile(world.stateRoot, world.identity, key);
    const slack: Pick<ChannelAdapter, 'send'> = {
      send: async () => {
        const listed = partEntry(world, key);
        const parts = partsText('abc').match(new RegExp(`.{${TELEGRAM_CHUNK_BYTES}}`, 'g')) ?? [];
        writeFileSync(file, `${JSON.stringify({
          ...listed,
          parts: parts.map((text, at) => ({ text, state: at < 2 ? 'delivered' : 'queued', platformMessageIds: at < 2 ? [String(201 + at)] : [] })),
        }, null, 2)}\n`);
        return { ok: true, receipt: { platformMessageIds: ['s-1'], primaryPlatformMessageId: 's-1' } };
      },
    };
    const wire = scriptedWire(['ok']);
    await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { slack, telegram: telegramOver(world, wire.fetch) } });
    expect(wire.reached).toEqual(['c']);
    expect(partEntry(world, key)).toMatchObject({ state: 'delivered', platformMessageIds: ['201', '202', '101'] });
  });

  it('ends a refusal on part 3 failed, with parts 1 and 2 recorded and the prompt index entry removed once', async () => {
    const world = partWorld();
    const key = `send-${'b'.repeat(32)}`;
    const queued = enqueueChannel({ stateRoot: world.stateRoot, identity: world.identity, key, channel: 'telegram', conversationId: '81234567', text: partsText('abcde'), itemId: 'item-parts-1' });
    if (!queued.ok) throw new Error(queued.reason);

    const failedFor: string[] = [];
    const wire = scriptedWire(['ok', 'ok', 'refused', 'ok']);
    const report = await drainQueue({
      stateRoot: world.stateRoot,
      identity: world.identity,
      transports: { telegram: telegramOver(world, wire.fetch) },
      hooks: { beforeSend: () => ({ ok: true, value: { choices: ['YES', 'NO'] } }), afterFailed: (entry) => failedFor.push(entry.idempotencyKey) },
    });
    expect(report.failed).toBe(1);
    expect(report.unknown).toEqual([]);
    const entry = partEntry(world, key);
    expect(entry.state).toBe('failed');
    expect(entry.error?.sentBeforeError).toBe(false);
    expect(entry.parts.map((part) => part.state)).toEqual(['delivered', 'delivered', 'queued', 'queued', 'queued']);
    expect(entry.platformMessageIds).toEqual(['101', '102']);
    expect(failedFor).toEqual([key]);

    await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { telegram: telegramOver(world, wire.fetch) }, now: new Date(Date.now() + 60_000) });
    expect(wire.reached).toEqual(['a', 'b', 'c']);
  });

  it('ends a queued entry unknown without a send when the part it would resume from may have landed', async () => {
    const world = partWorld();
    for (const [at, open] of [['c', 'unknown'], ['d', 'sending']] as const) {
      const key = `send-${at.repeat(32)}`;
      queue(world, key, 'abc');
      const entry = partEntry(world, key);
      writeStateFile(queueEntryFile(world.stateRoot, world.identity, key), {
        ...entry,
        parts: [
          { text: 'a', state: 'delivered', platformMessageIds: ['1'] },
          { text: 'b', state: open, platformMessageIds: [] },
          { text: 'c', state: 'queued', platformMessageIds: [] },
        ],
      });
    }

    const fake = fakeTransport();
    const report = await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { telegram: fake } });
    expect(sends(fake)).toEqual([]);
    expect(report.unknown).toHaveLength(2);
    for (const at of ['c', 'd']) {
      const entry = partEntry(world, `send-${at.repeat(32)}`);
      expect(entry.state).toBe('unknown');
      expect(entry.attempts).toBe(0);
      expect(entry.parts.map((part) => part.state)).toEqual(['delivered', 'unknown', 'queued']);
    }
  });

  it('closes the part a send stopped at when a platform failure report raced the send', async () => {
    const world = partWorld();
    const outcomes: Array<{ result: ChannelSendResult; parts: string[] }> = [
      { result: err({ sentBeforeError: true }), parts: ['unknown'] },
      { result: err({ kind: 'rejected', sentBeforeError: false }), parts: ['queued'] },
      { result: { ok: true, receipt: { platformMessageIds: ['race-ok'], primaryPlatformMessageId: 'race-ok' } }, parts: ['delivered'] },
    ];
    for (const [index, outcome] of outcomes.entries()) {
      const key = `send-${String(index + 1).repeat(32)}`;
      queue(world, key, 'hello');
      const racing: Pick<ChannelAdapter, 'send'> = {
        send: async (intent) => {
          writeSentRecord({ stateRoot: world.stateRoot, identity: world.identity, channel: 'telegram', platformMessageId: `race-${index}`, key: intent.idempotencyKey });
          failDeliveredEntry({ stateRoot: world.stateRoot, identity: world.identity, channel: 'telegram', platformMessageId: `race-${index}`, detail: 'the platform reported the message failed' });
          return outcome.result;
        },
      };
      await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { telegram: racing }, only: key });
      const entry = partEntry(world, key);
      expect(entry.state, key).toBe('failed');
      expect(entry.error?.kind).toBe('platform-failed');
      expect(entry.parts.map((part) => part.state), key).toEqual(outcome.parts);
    }
    expect(partEntry(world, `send-${'3'.repeat(32)}`).platformMessageIds).toEqual(['race-ok']);
  });

  it('delivers a queued entry whose every part already landed without posting anything', async () => {
    const world = partWorld();
    const key = `send-${'5'.repeat(32)}`;
    queue(world, key, 'hello');
    const entry = partEntry(world, key);
    writeStateFile(queueEntryFile(world.stateRoot, world.identity, key), { ...entry, parts: [{ text: 'hello', state: 'delivered', platformMessageIds: ['77'] }] });

    const fake = fakeTransport();
    await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { telegram: fake } });
    expect(sends(fake)).toEqual([]);
    expect(partEntry(world, key)).toMatchObject({ state: 'delivered', platformMessageIds: ['77'] });
  });

  it('gives part 1 of a delivered five-part entry to the thread lookup of its run and to the outside-thread check', async () => {
    const world = partWorld();
    const first = `send-${'6'.repeat(32)}`;
    queue(world, first, partsText('abcde'), { runId: 'run-parts-1' });
    const wire = scriptedWire(['ok']);
    await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { telegram: telegramOver(world, wire.fetch) } });
    expect(partEntry(world, first).platformMessageIds).toEqual(['101', '102', '103', '104', '105']);

    const second = `send-${'7'.repeat(32)}`;
    queue(world, second, 'a follow-up', { runId: 'run-parts-1' });
    const fake = fakeTransport();
    await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { telegram: fake } });
    expect(sends(fake)[0]?.intent?.threadId).toBe('101');
    expect(postedOutsideThread(world.stateRoot, world.identity, 'telegram', '81234567', '104')).toBe(true);
  });
});

describe('the read-time migration of an entry written before parts', () => {
  const FIXTURE = join(import.meta.dirname, 'fixtures', 'queue-v1-entry.json');

  /** Place the older-schema fixture in one state root's queue and hand back its key and file. */
  function plant(world: TemporaryStateRoot, fields: Record<string, unknown> = {}): { key: string; file: string } {
    const fixture = JSON.parse(readFileSync(FIXTURE, 'utf8')) as { idempotencyKey: string };
    const key = fixture.idempotencyKey;
    mkdirSync(queueFolder(world.stateRoot, world.identity), { recursive: true });
    const file = queueEntryFile(world.stateRoot, world.identity, key);
    if (Object.keys(fields).length === 0) copyFileSync(FIXTURE, file);
    else writeFileSync(file, `${JSON.stringify({ ...fixture, ...fields }, null, 2)}\n`);
    return { key, file };
  }

  it('migration: drains the fixture with the same receipt as before and writes it in the new schema only once its state moves', async () => {
    const world = temporaryStateRoot();
    const { key, file } = plant(world);
    const raw = readFileSync(file, 'utf8');

    const listed = listQueueEntries(world.stateRoot, world.identity);
    expect(listed.map((entry) => entry.idempotencyKey)).toEqual([key]);
    expect(listed[0]?.parts).toEqual([{ text: 'A message queued before entries held parts.', state: 'queued', platformMessageIds: [] }]);
    // Reading changes nothing on disk.
    expect(readFileSync(file, 'utf8')).toBe(raw);

    const fake = fakeTransport({ sends: [{ ok: true, receipt: { platformMessageIds: ['m-1', 'm-2'], primaryPlatformMessageId: 'm-1' } }] });
    await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { telegram: fake } });
    expect(sends(fake)).toHaveLength(1);
    expect(sends(fake)[0]?.intent?.text).toBe('A message queued before entries held parts.');
    const written = JSON.parse(readFileSync(file, 'utf8')) as QueueEntry;
    expect(written.schemaVersion).toBe(2);
    expect(written.state).toBe('delivered');
    expect(written.platformMessageIds).toEqual(['m-1', 'm-2']);
    // The part now records the form it went out in, plain for a message with no rich form, and where it was posted.
    expect(written.parts).toEqual([{ text: 'A message queued before entries held parts.', state: 'delivered', platformMessageIds: ['m-1', 'm-2'], form: 'plain', postedIn: { conversationId: '81234567', threadId: null } }]);
  });

  it('migration: reads a delivered older entry as one landed part whose first id stays the thread parent', async () => {
    const world = temporaryStateRoot();
    const { file } = plant(world, { state: 'delivered', runId: 'run-old-1', platformMessageIds: ['41', '42'], nextAttemptAt: null });
    const raw = readFileSync(file, 'utf8');
    const later = `send-${'8'.repeat(32)}`;
    expect(enqueueChannel({ stateRoot: world.stateRoot, identity: world.identity, key: later, channel: 'telegram', conversationId: '81234567', text: 'next', runId: 'run-old-1' }).ok).toBe(true);

    const fake = fakeTransport();
    await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { telegram: fake } });
    expect(sends(fake)[0]?.intent?.threadId).toBe('41');
    // The delivered entry never moved, so its file is left as it was written.
    expect(readFileSync(file, 'utf8')).toBe(raw);
  });

  it('a torn parts list reads as invalid and the drain sends nothing for it', async () => {
    const world = temporaryStateRoot();
    const torn: unknown[] = [[], [{ text: 'a', state: 'queued' }], [{ text: 1, state: 'queued', platformMessageIds: [] }], [{ text: 'a', state: 'lost', platformMessageIds: [] }], 'parts', undefined];
    const keys: string[] = [];
    torn.forEach((parts, at) => {
      const key = `send-${String(at).repeat(32)}`;
      keys.push(key);
      queue(key);
      const entry = JSON.parse(readFileSync(queueEntryFile(world.stateRoot, world.identity, key), 'utf8')) as Record<string, unknown>;
      writeFileSync(queueEntryFile(world.stateRoot, world.identity, key), `${JSON.stringify({ ...entry, parts }, null, 2)}\n`);
    });
    const future = `send-${'f'.repeat(32)}`;
    queue(future);
    writeFileSync(queueEntryFile(world.stateRoot, world.identity, future), `${JSON.stringify({ ...JSON.parse(readFileSync(queueEntryFile(world.stateRoot, world.identity, future), 'utf8')) as object, schemaVersion: 3 }, null, 2)}\n`);
    keys.push(future);

    for (const key of keys) {
      const read = readQueueEntry(world.stateRoot, world.identity, key);
      expect(read.ok, key).toBe(false);
      if (!read.ok) expect(read.reason).toBe('queue-entry-invalid');
    }
    expect(listQueueEntries(world.stateRoot, world.identity)).toEqual([]);
    const fake = fakeTransport();
    await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { telegram: fake } });
    expect(sends(fake)).toEqual([]);

    function queue(key: string): void {
      const queued = enqueueChannel({ stateRoot: world.stateRoot, identity: world.identity, key, channel: 'telegram', conversationId: '81234567', text: 'hello' });
      if (!queued.ok) throw new Error(queued.reason);
    }
  });
});

describe('the identity retention sweep a listener tick runs', () => {
  it('trims job logs over the cap and removes conversations past the configured age, at most once per interval', () => {
    const stateRoot = tempDir('bots-sweep-');
    const identity = 'acme/tool';
    const checkoutRoot = tempRepo();
    writeConfig(checkoutRoot, { identity, channels: { conversationDays: 30 } });
    const talk = (id: string, when: string): void => {
      const path = conversationFile(stateRoot, identity, id);
      if (!path.ok) throw new Error(path.reason);
      const written = appendMessage(path.value, humanMessage({ id: `m-${id}`, conversationId: id, botId: 'hello', text: 'hi', by: 'ada', at: new Date(when) }), { create: true });
      if (!written.ok) throw new Error(written.reason);
    };
    mkdirSync(agentLogFolder(stateRoot, identity), { recursive: true });
    const log = agentLogFile(stateRoot, identity, 'com.skilled.bots.acme-tool.listen-slack');
    writeFileSync(log, 'retry line\n'.repeat(Math.ceil((AGENT_LOG_CAP_BYTES * 2) / 11)));
    talk('old-talk', '2026-10-01T00:00:00.000Z');
    talk('fresh-talk', '2026-12-10T00:00:00.000Z');

    const sweeper = createRetentionSweeper();
    const now = new Date('2026-12-13T00:00:00.000Z');
    expect(sweeper.run({ stateRoot, identity, checkoutRoot, now })).toEqual({ agentLogsTrimmed: [log], conversationsDeleted: ['old-talk'] });
    expect(statSync(log).size).toBeLessThanOrEqual(AGENT_LOG_CAP_BYTES);

    // Inside the interval the tick does nothing, however much has grown since.
    writeFileSync(log, 'retry line\n'.repeat(Math.ceil((AGENT_LOG_CAP_BYTES * 2) / 11)));
    expect(sweeper.run({ stateRoot, identity, checkoutRoot, now: new Date(now.getTime() + RETENTION_SWEEP_INTERVAL_MS - 1) })).toBeNull();
    expect(statSync(log).size).toBeGreaterThan(AGENT_LOG_CAP_BYTES);
    expect(sweeper.run({ stateRoot, identity, checkoutRoot, now: new Date(now.getTime() + RETENTION_SWEEP_INTERVAL_MS) })?.agentLogsTrimmed).toEqual([log]);
  });

  it('removes no conversation when the age is 0 or the checkout config does not read, and still trims the logs', () => {
    const stateRoot = tempDir('bots-sweep-');
    const identity = 'acme/tool';
    const path = conversationFile(stateRoot, identity, 'ancient');
    if (!path.ok) throw new Error(path.reason);
    appendMessage(path.value, humanMessage({ id: 'm1', conversationId: 'ancient', botId: 'hello', text: 'hi', by: 'ada', at: new Date('2019-06-01T00:00:00.000Z') }), { create: true });
    const keepAll = tempRepo();
    writeConfig(keepAll, { identity, channels: { conversationDays: 0 } });
    expect(createRetentionSweeper().run({ stateRoot, identity, checkoutRoot: keepAll })).toEqual({ agentLogsTrimmed: [], conversationsDeleted: [] });
    const broken = tempRepo();
    writeConfig(broken, {});
    writeFileSync(join(broken, 'bots', 'config.json'), '{ not json');
    expect(createRetentionSweeper().run({ stateRoot, identity, checkoutRoot: broken })).toEqual({ agentLogsTrimmed: [], conversationsDeleted: [] });
  });
});

describe('every rich part carries a fallback', () => {
  /** A drain hook that hands over the prompt's choices, as the approval index does when a prompt goes out. */
  const choicesHook = (choices: string[]): DrainHooks => ({ beforeSend: () => ({ ok: true, value: { choices } }) });

  /** A refusal that names nothing landed and no retry, the platform saying no outright. */
  const refused = (kind: string): ChannelSendResult => ({ ok: false, error: { kind, message: `${kind} by the platform`, unsupported: false, retryable: false, sentBeforeError: false, formRefused: true } });

  it('fallback: refuses a buttons part with no fallback, an empty one, or one that answers no item, and queues nothing', () => {
    const world = temporaryStateRoot();
    const base = { stateRoot: world.stateRoot, identity: world.identity, channel: 'telegram' as const, conversationId: '81234567', text: 'Deploy?\n\nPress a button to answer.', itemId: 'ny-fallback-1' };
    const missing = enqueueChannel({ ...base, key: 'notice-fallback-1', rich: { kind: 'buttons', fallback: undefined as unknown as string } });
    expect(missing).toEqual({ ok: false, reason: 'queue-fallback-missing', detail: 'buttons' });
    expect(enqueueChannel({ ...base, key: 'notice-fallback-2', rich: { kind: 'buttons', fallback: '  \n ' } })).toEqual({ ok: false, reason: 'queue-fallback-missing', detail: 'buttons' });
    expect(enqueueChannel({ ...base, key: 'notice-fallback-3', itemId: null, rich: { kind: 'buttons', fallback: 'Deploy?\n\nReply YES or NO.' } })).toMatchObject({ ok: false, reason: 'queue-rich-invalid' });
    expect(listQueueEntries(world.stateRoot, world.identity)).toEqual([]);
  });

  it('fallback: refuses a Markdown or file part with no fallback, and a file outside the allowed roots', () => {
    const world = temporaryStateRoot();
    const outside = tempDir('bots-fallback-out-');
    writeFileSync(join(outside, 'report.txt'), 'report');
    const base = { stateRoot: world.stateRoot, identity: world.identity, channel: 'slack' as const, conversationId: 'C07FALLBACK', text: 'Report' };
    expect(enqueueChannel({ ...base, key: 'send-fallback-md', rich: { kind: 'markdown', fallback: '' } })).toEqual({ ok: false, reason: 'queue-fallback-missing', detail: 'markdown' });
    expect(enqueueChannel({ ...base, key: 'send-fallback-file', rich: { kind: 'file', fallback: '', path: join(outside, 'report.txt') } })).toEqual({ ok: false, reason: 'queue-fallback-missing', detail: 'file' });
    expect(enqueueChannel({ ...base, key: 'send-fallback-out', rich: { kind: 'file', fallback: 'Report: report.txt', path: join(outside, 'report.txt') } })).toMatchObject({ ok: false, reason: 'queue-file-refused' });
    // The same file inside a root the caller names is taken, and the entry keeps its resolved path.
    const taken = enqueueChannel({ ...base, key: 'send-fallback-in', rich: { kind: 'file', fallback: 'Report: report.txt', path: join(outside, 'report.txt') }, fileRoots: [outside] });
    expect(taken.ok && taken.value.entry.rich).toEqual({ kind: 'file', fallback: 'Report: report.txt', path: join(outside, 'report.txt') });
  });

  it('fallback: a buttons part the platform refuses outright goes out once more as its fallback in the same pass, and says numbered', async () => {
    const world = temporaryStateRoot();
    const fallback = 'Deploy?\n\nReply with a number:\n1  now\n2  later';
    const queued = enqueueChannel({ stateRoot: world.stateRoot, identity: world.identity, key: 'notice-fallback-run', channel: 'telegram', conversationId: '81234567', text: 'Deploy?\n\nPress a button to answer.', itemId: 'ny-fallback-run', rich: { kind: 'buttons', fallback } });
    expect(queued.ok).toBe(true);
    const fake = fakeTransport({ sends: [refused('rejected')] });
    const report = await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { telegram: fake }, hooks: choicesHook(['now', 'later']) });

    expect(sends(fake).map((call) => [call.intent?.kind, call.intent?.text])).toEqual([
      ['buttons', 'Deploy?\n\nPress a button to answer.'],
      ['text', fallback],
    ]);
    expect(report.lines.map((line) => line.state)).toEqual(['delivered']);
    const entry = readQueueEntry(world.stateRoot, world.identity, 'notice-fallback-run');
    expect(entry.ok && entry.value.attempts).toBe(1);
    expect(entry.ok && entry.value.parts.map((part) => [part.form, part.state])).toEqual([['numbered', 'delivered']]);
  });

  it('fallback: a send that may have landed or is due a retry never falls to the fallback', async () => {
    const world = temporaryStateRoot();
    enqueueChannel({ stateRoot: world.stateRoot, identity: world.identity, key: 'notice-fallback-maybe', channel: 'telegram', conversationId: '81234567', text: 'Deploy?', itemId: 'ny-fallback-maybe', rich: { kind: 'buttons', fallback: 'Deploy? Reply YES or NO.' } });
    const fake = fakeTransport({ sends: [{ ok: false, error: { kind: 'transport-error', message: 'socket hang up', unsupported: false, retryable: false, sentBeforeError: true } }] });
    await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { telegram: fake }, hooks: choicesHook(['YES', 'NO']) });
    expect(sends(fake)).toHaveLength(1);
    const entry = readQueueEntry(world.stateRoot, world.identity, 'notice-fallback-maybe');
    expect(entry.ok && entry.value.state).toBe('unknown');
  });

  it('fallback: a server error, a timeout, a rate limit or a refusal the transport did not name a form refusal each make exactly one send', async () => {
    const world = temporaryStateRoot();
    const error = (kind: string, retryable: boolean, sentBeforeError: boolean): ChannelSendResult => ({ ok: false, error: { kind, message: kind, unsupported: false, retryable, sentBeforeError } });
    const cases: Array<[string, ChannelSendResult, string]> = [
      ['server', error('server-error', false, true), 'unknown'],
      ['timeout', error('transport-error', false, true), 'unknown'],
      ['limited', error('rate-limited', true, false), 'queued'],
      ['unlisted', error('rejected', false, false), 'failed'],
    ];
    for (const [name, sent, state] of cases) {
      const key = `notice-one-send-${name}`;
      enqueueChannel({ stateRoot: world.stateRoot, identity: world.identity, key, channel: 'telegram', conversationId: key, text: 'Deploy?', itemId: `ny-${key}`, rich: { kind: 'buttons', fallback: 'Deploy? Reply YES or NO.' } });
      const fake = fakeTransport({ sends: [sent] });
      await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { telegram: fake }, hooks: choicesHook(['YES', 'NO']), only: key });
      expect(sends(fake), name).toHaveLength(1);
      const entry = readQueueEntry(world.stateRoot, world.identity, key);
      expect(entry.ok && entry.value.state, name).toBe(state);
    }
  });

  it('fallback: the fallback is on record as posting before it posts, so a stop mid-send leaves a receipt that names it', async () => {
    const world = temporaryStateRoot();
    const fallback = 'Deploy?\n\nReply with a number:\n1  now\n2  later';
    enqueueChannel({ stateRoot: world.stateRoot, identity: world.identity, key: 'notice-fallback-record', channel: 'telegram', conversationId: '81234567', text: 'Deploy?\n\nPress a button to answer.', itemId: 'ny-fallback-record', rich: { kind: 'buttons', fallback } });
    const fake = fakeTransport({ sends: [refused('rejected')] });
    const seen: unknown[] = [];
    const watching: ChannelAdapter = {
      ...fake,
      send: async (intent, cursor) => {
        const onDisk = readQueueEntry(world.stateRoot, world.identity, 'notice-fallback-record');
        seen.push(onDisk.ok ? onDisk.value.parts.map((part) => [part.form ?? null, part.state, part.text]) : onDisk.reason);
        return fake.send(intent, cursor);
      },
    };
    await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { telegram: watching }, hooks: choicesHook(['now', 'later']) });
    expect(seen).toEqual([
      [['buttons', 'sending', 'Deploy?\n\nPress a button to answer.']],
      [['numbered', 'sending', fallback]],
    ]);
  });

  it('fallback: once a part landed, a later part refused outright ends the entry failed and sends no fallback, so nothing shows twice', async () => {
    const world = temporaryStateRoot();
    enqueueChannel({ stateRoot: world.stateRoot, identity: world.identity, key: 'send-fallback-landed', channel: 'telegram', conversationId: '81234567', text: '**one**', rich: { kind: 'markdown', fallback: 'one' } });
    const fake = fakeTransport();
    const landedThenRefused: ChannelAdapter = {
      ...fake,
      send: async (intent, cursor) => {
        fake.calls.push({ op: 'send', intent });
        cursor?.plan(['**one**', '**two**']);
        cursor?.landed(0, 'm-1', 'markdown');
        return refused('rejected');
      },
    };
    const report = await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { telegram: landedThenRefused } });
    expect(report.lines.map((line) => line.state)).toEqual(['failed']);
    expect(sends(fake)).toHaveLength(1);
    const entry = readQueueEntry(world.stateRoot, world.identity, 'send-fallback-landed');
    expect(entry.ok && entry.value.parts.map((part) => [part.form, part.state, part.platformMessageIds])).toEqual([['markdown', 'delivered', ['m-1']], ['markdown', 'queued', []]]);
  });

  it('upload: an entry a stopped drain left mid-upload ends unknown and queues its link, and is never uploaded again', async () => {
    const world = temporaryStateRoot();
    const folder = attachmentsFolder(world.stateRoot, world.identity);
    mkdirSync(folder, { recursive: true });
    const path = join(folder, 'report.txt');
    writeFileSync(path, 'report');
    const key = 'send-upload-stopped';
    enqueueChannel({ stateRoot: world.stateRoot, identity: world.identity, key, channel: 'telegram', conversationId: '81234567', text: 'Report', rich: { kind: 'file', fallback: `Report: ${path}`, path } });
    const queued = readQueueEntry(world.stateRoot, world.identity, key);
    if (!queued.ok) throw new Error(queued.reason);
    writeStateFile(queueEntryFile(world.stateRoot, world.identity, key), { ...queued.value, state: 'sending', attempts: 1, parts: [{ text: 'Report', state: 'sending', platformMessageIds: [], form: 'upload' }] });

    const fake = fakeTransport();
    await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { telegram: fake } });
    await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { telegram: fake } });

    expect(sends(fake).map((call) => [call.intent?.kind, call.intent?.text])).toEqual([['text', `${UPLOAD_MAY_HAVE_LANDED_LINE}\nReport: ${path}`]]);
    const entry = readQueueEntry(world.stateRoot, world.identity, key);
    expect(entry.ok && entry.value.state).toBe('unknown');
    const link = readQueueEntry(world.stateRoot, world.identity, uploadLinkKey(key));
    expect(link.ok && link.value.state).toBe('delivered');
  });

  it('fallback: a parked run queues its buttons prompt with the text form as the fallback, and a text channel with none', async () => {
    const world = botWorld();
    const { runId } = await parked(world, 'ask-rich', '{targets: [telegram:81234567, signal:+15550101]}');
    const buttons = entryOf(world, noticeKey(runId, 'telegram'));
    expect(buttons.rich?.kind).toBe('buttons');
    expect(buttons.rich?.fallback).toBe(buttons.text.replace('Press a button to answer.', 'Reply with a number:\n1  email\n2  chat'));
    // The text channel's prompt is already in its text form, so it carries no rich part.
    expect(entryOf(world, noticeKey(runId, 'signal')).rich).toBeUndefined();
  });

  it('fallback: a prompt that fell to its text form is rewritten from that text, and a buttons one from its own', async () => {
    const world = temporaryStateRoot();
    const fallback = 'Deploy?\n\nReply YES or NO.';
    for (const [key, sendsScript] of [['notice-sent-fell', [refused('rejected')]], ['notice-sent-buttons', []]] as const) {
      enqueueChannel({ stateRoot: world.stateRoot, identity: world.identity, key, channel: 'telegram', conversationId: key, text: 'Deploy?\n\nPress a button to answer.', itemId: `ny-${key}`, rich: { kind: 'buttons', fallback } });
      await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { telegram: fakeTransport({ sends: [...sendsScript] }) }, hooks: choicesHook(['YES', 'NO']), only: key });
    }
    const sent = (key: string): unknown => {
      const read = readQueueEntry(world.stateRoot, world.identity, key);
      return read.ok ? promptSent(read.value) : read.reason;
    };
    expect(sent('notice-sent-fell')).toEqual({ text: fallback, form: 'text' });
    expect(sent('notice-sent-buttons')).toEqual({ text: 'Deploy?\n\nPress a button to answer.', form: 'buttons' });
  });

  it('form: a plain message records plain, and a prompt queued before rich parts existed records the rung it took', async () => {
    const world = temporaryStateRoot();
    enqueueChannel({ stateRoot: world.stateRoot, identity: world.identity, key: 'send-form-plain', channel: 'telegram', conversationId: '81234567', text: 'Done.' });
    enqueueChannel({ stateRoot: world.stateRoot, identity: world.identity, key: 'notice-form-legacy', channel: 'telegram', conversationId: '81234568', text: 'Deploy?\n\nPress a button to answer.', itemId: 'ny-form-legacy' });
    await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { telegram: fakeTransport() }, hooks: choicesHook(['YES', 'NO']) });
    const forms = (key: string): unknown => {
      const read = readQueueEntry(world.stateRoot, world.identity, key);
      return read.ok ? read.value.parts.map((part) => part.form) : read.reason;
    };
    expect(forms('send-form-plain')).toEqual(['plain']);
    expect(forms('notice-form-legacy')).toEqual(['buttons']);
  });
});

describe('reconcile asks the provider about an unknown send and moves it only on a definite answer', () => {
  const NOW = new Date('2026-12-12T12:00:00Z');
  const STOPPED = new Date(NOW.getTime() - 10 * 60_000);

  /** One entry on disk in the state a test names, with its parts, last moved when the send stopped. */
  function planted(world: TemporaryStateRoot, key: string, state: QueueState, parts: Array<[string, 'queued' | 'delivered' | 'unknown', string[]]>, extra: Partial<QueueEntry> = {}): void {
    const made = enqueueChannel({ stateRoot: world.stateRoot, identity: world.identity, key, channel: 'slack', conversationId: 'C0RECON', text: parts.map(([text]) => text).join(''), now: new Date(STOPPED.getTime() - 1000) });
    if (!made.ok) throw new Error(made.reason);
    const error: ChannelSendError | null = state === 'unknown'
      ? { kind: 'transport-error', message: 'socket hang up', unsupported: false, retryable: false, sentBeforeError: true }
      : null;
    writeStateFile(queueEntryFile(world.stateRoot, world.identity, key), {
      ...made.value.entry,
      state,
      nextAttemptAt: null,
      updatedAt: STOPPED.toISOString(),
      // Each part carries the place its send aimed it, as the drain records it.
      parts: parts.map(([text, partState, ids]) => ({ text, state: partState, platformMessageIds: ids, postedIn: { conversationId: 'C0RECON', threadId: null } })),
      error,
      ...extra,
    });
  }

  /** A transport that answers every lookup with one answer and records each query. It has no send, so the pass can post nothing. */
  function lookup(answer: ReconcileAnswer | (() => Promise<ReconcileAnswer>)): { transport: Pick<ChannelAdapter, 'reconcile'>; queries: ReconcileQuery[] } {
    const queries: ReconcileQuery[] = [];
    return {
      queries,
      transport: {
        reconcile: async (query) => {
          queries.push(query);
          return typeof answer === 'function' ? answer() : answer;
        },
      },
    };
  }

  function entryIn(world: TemporaryStateRoot, key: string): QueueEntry {
    const read = readQueueEntry(world.stateRoot, world.identity, key);
    if (!read.ok) throw new Error(read.reason);
    return read.value;
  }

  it('reconcile turns a one-part unknown entry delivered when the provider holds the part', async () => {
    const world = temporaryStateRoot();
    planted(world, 'send-recon1', 'unknown', [['hello', 'unknown', []]]);
    const asked = lookup({ kind: 'sent', platformMessageId: '1765540800.000100' });

    const lines = await reconcileUnknown({ stateRoot: world.stateRoot, identity: world.identity, channel: 'slack', transport: asked.transport, now: NOW });

    expect(asked.queries).toEqual([{
      idempotencyKey: 'send-recon1',
      part: 0,
      conversationId: 'C0RECON',
      threadId: null,
      notBefore: new Date(STOPPED.getTime() - 1000 - RECONCILE_SKEW_MS),
    }]);
    expect(lines).toEqual([{ key: 'send-recon1', state: 'delivered', note: 'the provider holds part 1 of 1, so the message arrived' }]);
    const entry = entryIn(world, 'send-recon1');
    expect(entry.state).toBe('delivered');
    expect(entry.error).toBeNull();
    expect(entry.platformMessageIds).toEqual(['1765540800.000100']);
    expect(listDeadLetters(world.stateRoot, world.identity, NOW)).toEqual([]);
  });

  it('reconcile fails an unknown entry the provider holds no trace of, and it stays a dead letter', async () => {
    const world = temporaryStateRoot();
    planted(world, 'send-recon2', 'unknown', [['hello', 'unknown', []]]);

    await reconcileUnknown({ stateRoot: world.stateRoot, identity: world.identity, channel: 'slack', transport: lookup({ kind: 'not-sent' }).transport, now: NOW });

    const entry = entryIn(world, 'send-recon2');
    expect(entry.state).toBe('failed');
    expect(entry.error?.kind).toBe('reconcile-not-sent');
    expect(entry.parts[0].state).toBe('queued');
    expect(listDeadLetters(world.stateRoot, world.identity, NOW).map((dead) => [dead.key, dead.state, dead.landedParts])).toEqual([['send-recon2', 'failed', []]]);
  });

  it('reconcile never settles as not sent an entry whose earlier try may have landed, whatever its stored error says', async () => {
    const world = temporaryStateRoot();
    // The stored error claims nothing went out, so only the entry's own flag can keep the pass from failing it.
    planted(world, 'send-recon-doubt', 'unknown', [['hello', 'unknown', []]], {
      mayHaveLanded: true,
      error: { kind: 'rejected', message: 'refused', unsupported: false, retryable: false, sentBeforeError: false },
    });

    const lines = await reconcileUnknown({ stateRoot: world.stateRoot, identity: world.identity, channel: 'slack', transport: lookup({ kind: 'not-sent' }).transport, now: NOW });

    expect(lines).toEqual([{ key: 'send-recon-doubt', state: 'unknown', note: 'unresolved: an earlier try may have landed, so a lookup that finds nothing does not settle it' }]);
    expect(entryIn(world, 'send-recon-doubt')).toMatchObject({ state: 'unknown', mayHaveLanded: true });
  });

  it('reconcile fails a long message whose uncertain part landed while the parts after it were never sent', async () => {
    const world = temporaryStateRoot();
    planted(world, 'send-recon3', 'unknown', [['a', 'delivered', ['1.1']], ['b', 'unknown', []], ['c', 'queued', []]]);
    const asked = lookup({ kind: 'sent', platformMessageId: '1.2' });

    await reconcileUnknown({ stateRoot: world.stateRoot, identity: world.identity, channel: 'slack', transport: asked.transport, now: NOW });

    expect(asked.queries.map((query) => query.part)).toEqual([1]);
    const entry = entryIn(world, 'send-recon3');
    expect(entry.state).toBe('failed');
    expect(entry.error?.kind).toBe('reconcile-incomplete');
    expect(entry.parts.map((part) => part.state)).toEqual(['delivered', 'delivered', 'queued']);
    expect(listDeadLetters(world.stateRoot, world.identity, NOW)[0]?.landedParts).toEqual([1, 2]);
  });

  it('reconcile leaves the entry unknown on an unresolved answer and on a lookup that throws', async () => {
    const world = temporaryStateRoot();
    planted(world, 'send-recon4', 'unknown', [['hello', 'unknown', []]]);

    const unresolved = await reconcileUnknown({ stateRoot: world.stateRoot, identity: world.identity, channel: 'slack', transport: lookup({ kind: 'unresolved', detail: 'missing_scope' }).transport, now: NOW });
    expect(unresolved).toEqual([{ key: 'send-recon4', state: 'unknown', note: 'unresolved: missing_scope' }]);
    const threw = await reconcileUnknown({ stateRoot: world.stateRoot, identity: world.identity, channel: 'slack', transport: lookup(async () => { throw new Error('boom'); }).transport, now: NOW });
    expect(threw).toEqual([{ key: 'send-recon4', state: 'unknown', note: 'unresolved: boom' }]);
    expect(entryIn(world, 'send-recon4').state).toBe('unknown');
    expect(entryIn(world, 'send-recon4').updatedAt).toBe(STOPPED.toISOString());
  });

  it('reconcile asks nothing about an entry still settling, a dismissed one, another channel\'s or a transport with no lookup', async () => {
    const world = temporaryStateRoot();
    planted(world, 'send-recon5', 'unknown', [['fresh', 'unknown', []]], { updatedAt: new Date(NOW.getTime() - RECONCILE_SETTLE_MS + 1000).toISOString() });
    planted(world, 'send-recon6', 'unknown', [['closed', 'unknown', []]], { dismissedAt: STOPPED.toISOString() });
    planted(world, 'send-recon7', 'unknown', [['telegram', 'unknown', []]], { channel: 'telegram' });
    const asked = lookup({ kind: 'not-sent' });

    expect(await reconcileUnknown({ stateRoot: world.stateRoot, identity: world.identity, channel: 'slack', transport: asked.transport, now: NOW })).toEqual([]);
    expect(await reconcileUnknown({ stateRoot: world.stateRoot, identity: world.identity, channel: 'slack', transport: {}, now: NOW })).toEqual([]);
    expect(asked.queries).toEqual([]);
    expect(['send-recon5', 'send-recon6', 'send-recon7'].map((key) => entryIn(world, key).state)).toEqual(['unknown', 'unknown', 'unknown']);
  });

  it('reconcile runs at most once per interval on a listener tick', async () => {
    const world = temporaryStateRoot();
    planted(world, 'send-recon8', 'unknown', [['hello', 'unknown', []]]);
    const asked = lookup({ kind: 'unresolved', detail: 'not yet' });
    const reconciler = createReconciler();
    const input = { stateRoot: world.stateRoot, identity: world.identity, channel: 'slack' as const, transport: asked.transport };

    expect(await reconciler.run({ ...input, now: NOW })).toHaveLength(1);
    expect(await reconciler.run({ ...input, now: new Date(NOW.getTime() + RECONCILE_INTERVAL_MS - 1) })).toBeNull();
    expect(await reconciler.run({ ...input, now: new Date(NOW.getTime() + RECONCILE_INTERVAL_MS) })).toHaveLength(1);
    expect(asked.queries).toHaveLength(2);
  });

  it('reconcile looks a part up only where its send aimed it, never in a thread worked out again from the queue', async () => {
    const world = temporaryStateRoot();
    // The run's first message A settled delivered after C was posted at the top of the chat while A was still unknown.
    planted(world, 'send-recon-a', 'delivered', [['A', 'delivered', ['111.000']]], { runId: 'run-1' });
    planted(world, 'send-recon-c', 'unknown', [['C', 'unknown', []]], { runId: 'run-1' });
    const asked = lookup({ kind: 'unresolved', detail: 'probe' });

    await reconcileUnknown({ stateRoot: world.stateRoot, identity: world.identity, channel: 'slack', transport: asked.transport, now: NOW });

    expect(asked.queries.map((query) => [query.idempotencyKey, query.conversationId, query.threadId])).toEqual([['send-recon-c', 'C0RECON', null]]);
  });

  it('reconcile leaves a part with no recorded target unknown and asks nothing', async () => {
    const world = temporaryStateRoot();
    planted(world, 'send-recon-old', 'unknown', [['old', 'unknown', []]]);
    const file = queueEntryFile(world.stateRoot, world.identity, 'send-recon-old');
    const raw = JSON.parse(readFileSync(file, 'utf8')) as { parts: Array<Record<string, unknown>> };
    delete raw.parts[0].postedIn;
    writeStateFile(file, raw);
    const asked = lookup({ kind: 'not-sent' });

    const lines = await reconcileUnknown({ stateRoot: world.stateRoot, identity: world.identity, channel: 'slack', transport: asked.transport, now: NOW });

    expect(lines).toEqual([{ key: 'send-recon-old', state: 'unknown', note: 'unresolved: the part has no recorded target' }]);
    expect(asked.queries).toEqual([]);
    expect(entryIn(world, 'send-recon-old').state).toBe('unknown');
  });

  it('the drain records the chat and thread a part was aimed at when it goes sending', async () => {
    const world = temporaryStateRoot();
    const made = enqueueChannel({ stateRoot: world.stateRoot, identity: world.identity, key: 'send-aim', channel: 'slack', conversationId: 'C0AIM', text: 'hi', chatThreadId: '222.000', now: NOW });
    if (!made.ok) throw new Error(made.reason);
    const transport: Pick<ChannelAdapter, 'send'> = {
      send: async () => ({ ok: false, error: { kind: 'transport-error', message: 'socket hang up', unsupported: false, retryable: false, sentBeforeError: true } }),
    };

    await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { slack: transport }, now: NOW });

    const entry = entryIn(world, 'send-aim');
    expect(entry.state).toBe('unknown');
    expect(entry.parts[0].postedIn).toEqual({ conversationId: 'C0AIM', threadId: '222.000' });
  });

  it('reconcile keeps a platform failure report that arrives during the lookup', async () => {
    const world = temporaryStateRoot();
    planted(world, 'send-recon-race', 'unknown', [['a', 'delivered', ['wamid.r1']], ['b', 'unknown', []]], { channel: 'whatsapp' });
    writeSentRecord({ stateRoot: world.stateRoot, identity: world.identity, channel: 'whatsapp', platformMessageId: 'wamid.r1', key: 'send-recon-race' });
    const asked = lookup(async () => {
      failDeliveredEntry({ stateRoot: world.stateRoot, identity: world.identity, channel: 'whatsapp', platformMessageId: 'wamid.r1', detail: 'undeliverable', now: NOW });
      return { kind: 'sent', platformMessageId: 'wamid.r2' };
    });

    const lines = await reconcileUnknown({ stateRoot: world.stateRoot, identity: world.identity, channel: 'whatsapp', transport: asked.transport, now: NOW });

    expect(lines).toEqual([{ key: 'send-recon-race', state: 'failed', note: 'unresolved: the entry moved during the lookup' }]);
    expect(entryIn(world, 'send-recon-race').error?.kind).toBe('platform-failed');
  });

  it('reconcile starts no further lookup once its time budget is spent', async () => {
    const world = temporaryStateRoot();
    planted(world, 'send-recon-b1', 'unknown', [['one', 'unknown', []]]);
    planted(world, 'send-recon-b2', 'unknown', [['two', 'unknown', []]]);
    let wall = NOW.getTime();
    const asked = lookup(async () => {
      wall += 5_000;
      return { kind: 'unresolved', detail: 'slow' };
    });

    await reconcileUnknown({ stateRoot: world.stateRoot, identity: world.identity, channel: 'slack', transport: asked.transport, now: NOW, wallClock: () => new Date(wall), budgetMs: 1_000 });

    expect(asked.queries).toHaveLength(1);
  });

  it('a failure report that comes before its part\'s receipt still leaves that part out of the landed parts', () => {
    const world = temporaryStateRoot();
    planted(world, 'send-early', 'sending', [['a', 'delivered', ['wamid.e1']], ['b', 'queued', []]], { channel: 'whatsapp' });
    writeSentRecord({ stateRoot: world.stateRoot, identity: world.identity, channel: 'whatsapp', platformMessageId: 'wamid.e2', key: 'send-early' });

    failDeliveredEntry({ stateRoot: world.stateRoot, identity: world.identity, channel: 'whatsapp', platformMessageId: 'wamid.e2', detail: 'undeliverable', now: NOW });
    // The drain then writes the second part's receipt onto the entry as it stands.
    const after = entryIn(world, 'send-early');
    writeStateFile(queueEntryFile(world.stateRoot, world.identity, 'send-early'), { ...after, parts: [after.parts[0], { ...after.parts[1], state: 'delivered', platformMessageIds: ['wamid.e2'] }] });

    expect(entryIn(world, 'send-early').failedMessageId).toBe('wamid.e2');
    expect(listDeadLetters(world.stateRoot, world.identity, NOW)[0]?.landedParts).toEqual([1]);
  });

  it('a platform failure report on a part of an unknown entry fails it and leaves that part out of the landed parts', () => {
    const world = temporaryStateRoot();
    planted(world, 'send-recon9', 'unknown', [['a', 'delivered', ['wamid.a']], ['b', 'delivered', ['wamid.b']], ['c', 'unknown', []]], { channel: 'whatsapp' });
    writeSentRecord({ stateRoot: world.stateRoot, identity: world.identity, channel: 'whatsapp', platformMessageId: 'wamid.b', key: 'send-recon9' });

    const moved = failDeliveredEntry({ stateRoot: world.stateRoot, identity: world.identity, channel: 'whatsapp', platformMessageId: 'wamid.b', detail: 'whatsapp 131026: undeliverable', now: NOW });

    expect(moved.ok && moved.value.moved).toBe(true);
    const entry = entryIn(world, 'send-recon9');
    expect(entry.state).toBe('failed');
    expect(entry.failedPart).toBe(1);
    expect(entry.error?.message).toBe('part 2 of 3: whatsapp 131026: undeliverable');
    expect(listDeadLetters(world.stateRoot, world.identity, NOW)[0]?.landedParts).toEqual([1]);
  });
});

describe('the dead-letter view lists every send that may not have arrived until the operator closes it', () => {
  const NOW = new Date('2026-12-12T12:00:00Z');

  function settled(world: TemporaryStateRoot, key: string, state: QueueState, extra: Partial<QueueEntry> = {}): void {
    const made = enqueueChannel({ stateRoot: world.stateRoot, identity: world.identity, key, channel: 'telegram', conversationId: '81234567', text: key, now: new Date(NOW.getTime() - 3_600_000) });
    if (!made.ok) throw new Error(made.reason);
    const partState = state === 'unknown' ? 'unknown' : state === 'delivered' ? 'delivered' : 'queued';
    writeStateFile(queueEntryFile(world.stateRoot, world.identity, key), {
      ...made.value.entry,
      state,
      nextAttemptAt: null,
      updatedAt: new Date(NOW.getTime() - 3_600_000).toISOString(),
      parts: [{ text: key, state: partState, platformMessageIds: [] }],
      ...extra,
    });
  }

  it('lists unknown and failed entries and leaves out delivered, dismissed and answered-first ones', () => {
    const world = temporaryStateRoot();
    settled(world, 'send-dead1', 'unknown');
    settled(world, 'send-dead2', 'failed', { error: { kind: 'rejected', message: 'chat not found', unsupported: false, retryable: false, sentBeforeError: false } });
    settled(world, 'send-dead3', 'delivered');
    settled(world, 'send-dead4', 'failed', { dismissedAt: NOW.toISOString() });
    settled(world, 'send-dead5', 'failed', { error: { kind: 'item-answered', message: 'answered first', unsupported: false, retryable: false, sentBeforeError: false } });

    const dead = listDeadLetters(world.stateRoot, world.identity, NOW);
    expect(dead.map((letter) => [letter.key, letter.state, letter.ageSeconds, letter.partCount])).toEqual([
      ['send-dead1', 'unknown', 3600, 1],
      ['send-dead2', 'failed', 3600, 1],
    ]);
  });

  it('resend queues the message under a new key, closes the old entry, and refuses a second resend', () => {
    const world = temporaryStateRoot();
    settled(world, 'send-dead6', 'unknown', { runId: 'run-1' });

    const resent = resendDeadLetter({ stateRoot: world.stateRoot, identity: world.identity, key: 'send-dead6', now: NOW });
    if (!resent.ok) throw new Error(resent.reason);

    expect(resent.value.entry.idempotencyKey).toBe(resendKey('send-dead6'));
    expect(resent.value.entry.idempotencyKey).not.toBe('send-dead6');
    expect(resent.value.entry).toMatchObject({ state: 'queued', channel: 'telegram', conversationId: '81234567', text: 'send-dead6', runId: 'run-1', attempts: 0 });
    const old = readQueueEntry(world.stateRoot, world.identity, 'send-dead6');
    expect(old.ok && old.value).toMatchObject({ state: 'unknown', dismissedAt: NOW.toISOString(), resentAs: resendKey('send-dead6') });
    expect(listDeadLetters(world.stateRoot, world.identity, NOW)).toEqual([]);

    const again = resendDeadLetter({ stateRoot: world.stateRoot, identity: world.identity, key: 'send-dead6', now: NOW });
    expect(again).toEqual({ ok: false, reason: 'queue-not-dead-letter', detail: 'send-dead6 is dismissed' });
  });

  it('refuses to resend or dismiss an entry that is no dead letter, and a missing one', () => {
    const world = temporaryStateRoot();
    settled(world, 'send-dead7', 'delivered');

    expect(resendDeadLetter({ stateRoot: world.stateRoot, identity: world.identity, key: 'send-dead7', now: NOW })).toEqual({ ok: false, reason: 'queue-not-dead-letter', detail: 'send-dead7 is delivered' });
    expect(dismissDeadLetter({ stateRoot: world.stateRoot, identity: world.identity, key: 'send-dead8', now: NOW })).toEqual({ ok: false, reason: 'queue-entry-unknown', detail: 'send-dead8' });
    expect(listQueueEntries(world.stateRoot, world.identity)).toHaveLength(1);
  });

  it('refuses to close an entry a drain or a reconcile holds, and leaves it open', () => {
    const world = temporaryStateRoot();
    settled(world, 'send-dead-busy', 'unknown');
    writeFileSync(join(queueFolder(world.stateRoot, world.identity), 'send-dead-busy.claim'), `${JSON.stringify({ pid: process.pid, at: new Date().toISOString() })}\n`);

    expect(dismissDeadLetter({ stateRoot: world.stateRoot, identity: world.identity, key: 'send-dead-busy', now: NOW })).toEqual({ ok: false, reason: 'queue-entry-busy', detail: 'send-dead-busy' });
    expect(resendDeadLetter({ stateRoot: world.stateRoot, identity: world.identity, key: 'send-dead-busy', now: NOW })).toEqual({ ok: false, reason: 'queue-entry-busy', detail: 'send-dead-busy' });
    expect(listDeadLetters(world.stateRoot, world.identity, NOW).map((dead) => dead.key)).toEqual(['send-dead-busy']);
  });

  it('a resend cut short after it queued the new entry finishes on a rerun without queuing twice', () => {
    const world = temporaryStateRoot();
    settled(world, 'send-dead-cut', 'unknown');
    // The first run queued the new entry and stopped before it closed the old one.
    const first = enqueueChannel({ stateRoot: world.stateRoot, identity: world.identity, key: resendKey('send-dead-cut'), channel: 'telegram', conversationId: '81234567', text: 'send-dead-cut', now: NOW });
    expect(first.ok).toBe(true);

    const rerun = resendDeadLetter({ stateRoot: world.stateRoot, identity: world.identity, key: 'send-dead-cut', now: NOW });

    expect(rerun.ok && rerun.value.entry.idempotencyKey).toBe(resendKey('send-dead-cut'));
    expect(listQueueEntries(world.stateRoot, world.identity).map((entry) => entry.idempotencyKey).sort()).toEqual([resendKey('send-dead-cut'), 'send-dead-cut'].sort());
    expect(listDeadLetters(world.stateRoot, world.identity, NOW)).toEqual([]);
  });

  it('a bulk dismiss closes every dead letter older than the age and leaves a newer one open', () => {
    const world = temporaryStateRoot();
    settled(world, 'send-dead-old', 'unknown');
    settled(world, 'send-dead-new', 'failed', { updatedAt: new Date(NOW.getTime() - 60_000).toISOString() });

    const report = dismissDeadLettersOlderThan({ stateRoot: world.stateRoot, identity: world.identity, olderThanMs: 30 * 60_000, now: NOW });

    expect(report).toEqual({ dismissed: ['send-dead-old'], busy: [] });
    expect(listDeadLetters(world.stateRoot, world.identity, NOW).map((dead) => dead.key)).toEqual(['send-dead-new']);
  });

  it('the dead-letter view carries the entry flag that an earlier try may have landed, read from the entry and never from its error', () => {
    const world = temporaryStateRoot();
    settled(world, 'send-dead-doubt', 'unknown', { mayHaveLanded: true, error: { kind: 'rejected', message: 'refused', unsupported: false, retryable: false, sentBeforeError: false } });
    settled(world, 'send-dead-plain', 'failed', { error: { kind: 'transport-error', message: 'socket hang up', unsupported: false, retryable: false, sentBeforeError: true } });

    expect(listDeadLetters(world.stateRoot, world.identity, NOW).map((dead) => [dead.key, dead.mayHaveLanded])).toEqual([
      ['send-dead-doubt', true],
      ['send-dead-plain', false],
    ]);
  });

  it('refuses to resend an entry that may have landed until the resend is confirmed with that shown', () => {
    const world = temporaryStateRoot();
    settled(world, 'send-dead-landed', 'unknown', { mayHaveLanded: true, error: { kind: 'rejected', message: 'refused', unsupported: false, retryable: false, sentBeforeError: false } });

    const unconfirmed = resendDeadLetter({ stateRoot: world.stateRoot, identity: world.identity, key: 'send-dead-landed', now: NOW });
    expect(unconfirmed.ok ? null : unconfirmed.reason).toBe('queue-may-have-landed');
    expect(listQueueEntries(world.stateRoot, world.identity).map((entry) => entry.idempotencyKey)).toEqual(['send-dead-landed']);

    const confirmed = resendDeadLetter({ stateRoot: world.stateRoot, identity: world.identity, key: 'send-dead-landed', now: NOW, confirmedMayHaveLanded: true });
    expect(confirmed.ok && confirmed.value.entry.idempotencyKey).toBe(resendKey('send-dead-landed'));
  });

  it('refuses to resend a prompt whose item is no longer open', () => {
    const world = temporaryStateRoot();
    settled(world, 'notice-dead9', 'unknown', { itemId: 'item-gone' });

    const resent = resendDeadLetter({ stateRoot: world.stateRoot, identity: world.identity, key: 'notice-dead9', now: NOW });

    expect(resent.ok ? null : resent.reason).toBe('queue-item-closed');
    expect(listDeadLetters(world.stateRoot, world.identity, NOW).map((dead) => dead.key)).toEqual(['notice-dead9']);
  });
});
