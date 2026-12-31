// ───────────────────────────────────────────────────────────────────
// MODULE: Delivery Tests
// ───────────────────────────────────────────────────────────────────
//
// Every send goes to a stub sender that counts its calls. No test reaches
// the real desktop channel, so no notice is ever shown.

import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { answerItem } from '../lib/answer.js';
import { escalatePrompts, queueAnsweredPromptEdits, readApprovalIndex, writePromptEntry } from '../lib/channel-approval.js';
import { noticeKey, queueEntryFile, readQueueEntry } from '../lib/channel-queue.js';
import { webpushTitle } from '../lib/channel-webpush.js';
import { linkKey, linksFile } from '../lib/channel-link.js';
import { appendMessage, CHAT_SOURCE, conversationFile, humanMessage, removeConversation } from '../lib/conversation.js';
import { chatMessage, createDesktopSender, deliverRecord, deliveryMessage, ESCALATION_WAITING, insideQuietHours, NO_SEND_ENTRY, QUIET_FAILURE_EVIDENCE, releaseHeldNotices, resolveDeliveryEntries } from '../lib/delivery.js';
import { holdForBot, listNeedsYouItems, readNeedsYouItem, writeNeedsYouItem } from '../lib/needs-you.js';
import { readRunRecord, writeRunRecord } from '../lib/run-record.js';
import { failureNoticeQuestion, readRoutineState } from '../lib/routine-state.js';
import { enqueueFromCheckout, queuePaths } from '../lib/request-queue.js';
import { runBot } from '../lib/runner.js';
import { deliveryClaimFolder, deliveryHoldFolder, deliveryRecentFile, generationStampFile, identityStatePaths, recordFile, writeStateFile } from '../lib/state-root.js';
import { readSwitch, setSwitch } from '../lib/switches.js';
import { cleanupTemp, tempDir, writeConfig } from './support.js';
import { approveBots, botWorld, IDENTITY, writeBot } from './runner-support.js';
import { drain, writeItem } from './queue-support.js';

import type { Delivery, QuietHours } from '../lib/definition.js';
import type { DeliveryMessage, DeliverySenders, SendResult } from '../lib/delivery.js';
import type { NeedsYouItem, ParkedOption, ParkedQuestion } from '../lib/needs-you.js';
import type { DeliveryEntry, RunExit, RunRecord } from '../lib/run-record.js';
import type { BotWorld } from './runner-support.js';

// A pass-through wrapper: the real readdirSync still runs, and the spy only
// counts how often a folder was listed.
vi.mock('node:fs', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs')>();
  return { ...actual, readdirSync: vi.fn(actual.readdirSync) };
});

/** How many times the records folder of the world's identity was listed since the last clear. */
function recordListings(world: BotWorld): number {
  const folder = identityStatePaths(world.stateRoot, IDENTITY).records;
  return vi.mocked(readdirSync).mock.calls.filter((call) => call[0] === folder).length;
}

afterEach(cleanupTemp);

const HALF_PROVISIONED_STUB = resolve(import.meta.dirname, 'fixtures', 'naming-stub', 'half-provisioned.sh');

const completed: RunExit = { reason: 'converged', class: null, needsYouItemId: null, refusal: null };
const failed: RunExit = { reason: 'error', class: 'author', needsYouItemId: null, refusal: null };

/** A stub desktop sender that records every message and answers as told. */
function stubSender(answer: () => SendResult) {
  const messages: DeliveryMessage[] = [];
  const senders: DeliverySenders = {
    desktop: (message) => {
      messages.push(message);
      return answer();
    },
  };
  return { messages, senders };
}

function recordOf(world: BotWorld, runId: string | null): RunRecord {
  const read = readRunRecord(world.stateRoot, IDENTITY, runId as string);
  if (!read.ok) throw new Error(read.reason);
  return read.value.record;
}

function bot(id: string, delivery: string, stub = ''): string {
  return `---\nid: ${id}\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: ${delivery}\n---\nReport on the notes folder.\n${stub}`;
}

describe('target resolution', () => {
  it('writes not-attempted for local-only, an empty list and a refusal that is not a failure', () => {
    expect(resolveDeliveryEntries({ mode: 'local-only' }, completed)).toEqual([NO_SEND_ENTRY]);
    expect(resolveDeliveryEntries({ mode: 'targets', targets: [], onFailure: null }, completed)).toEqual([NO_SEND_ENTRY]);
    const paused: RunExit = { reason: 'userPaused', class: null, needsYouItemId: null, refusal: { cause: 'paused', itemId: null, detail: null } };
    expect(resolveDeliveryEntries({ mode: 'targets', targets: ['desktop'], onFailure: null }, paused)).toEqual([NO_SEND_ENTRY]);
    expect(resolveDeliveryEntries(null, failed)).toEqual([NO_SEND_ENTRY]);
  });

  it('picks the failure override on a failed run and the target list otherwise', () => {
    const delivery = { mode: 'targets' as const, targets: ['desktop:team'], onFailure: ['desktop:oncall', 'desktop:oncall'] };
    expect(resolveDeliveryEntries(delivery, failed)).toEqual([{ channel: 'desktop', target: 'desktop:oncall', state: 'queued', evidence: null }]);
    expect(resolveDeliveryEntries(delivery, completed)).toEqual([{ channel: 'desktop', target: 'desktop:team', state: 'queued', evidence: null }]);
    expect(resolveDeliveryEntries({ mode: 'targets', targets: ['pager:ops'], onFailure: null }, completed)).toEqual([
      { channel: 'pager', target: 'pager:ops', state: 'not-attempted', evidence: 'channel-unsupported' },
    ]);
  });
});

describe('IO-03 one failure notice per streak', () => {
  it('queues one failure entry over three failed runs with an onFailure target', () => {
    const delivery = { mode: 'targets' as const, targets: ['desktop:team'], onFailure: ['desktop:oncall'] };
    const runs = [1, 2, 3].map((streak) => resolveDeliveryEntries(delivery, failed, null, streak));
    const queued = runs.flat().filter((entry) => entry.state === 'queued');
    expect(queued).toHaveLength(1);
    expect(queued[0]?.target).toBe('desktop:oncall');
    expect(runs[1]).toEqual([{ ...NO_SEND_ENTRY, evidence: QUIET_FAILURE_EVIDENCE }]);
    expect(runs[2]).toEqual([{ ...NO_SEND_ENTRY, evidence: QUIET_FAILURE_EVIDENCE }]);
  });

  it('never quiets a refusal that carries a class', () => {
    const refusedExit: RunExit = { reason: 'posture-refused', class: 'author', needsYouItemId: null, refusal: { cause: 'posture-refused', itemId: null, detail: null } };
    expect(resolveDeliveryEntries({ mode: 'targets', targets: ['desktop:team'], onFailure: ['desktop:oncall'] }, refusedExit, null, 3)).toEqual([
      { channel: 'desktop', target: 'desktop:oncall', state: 'queued', evidence: null },
    ]);
  });

  it('keeps the asking chat, every success send and a null streak', () => {
    const delivery = { mode: 'targets' as const, targets: ['desktop:team'], onFailure: ['desktop:oncall'] };
    const asked = resolveDeliveryEntries(delivery, failed, 'telegram:42', 3);
    expect(asked).toHaveLength(1);
    expect(asked[0]).toMatchObject({ channel: 'telegram', state: 'queued' });
    expect(resolveDeliveryEntries(delivery, completed, null, 3)).toEqual([{ channel: 'desktop', target: 'desktop:team', state: 'queued', evidence: null }]);
    expect(resolveDeliveryEntries(delivery, failed, null, null)).toEqual([{ channel: 'desktop', target: 'desktop:oncall', state: 'queued', evidence: null }]);
  });

  it('sends a chat run its reply alone, and a failed chat run also to the failure targets, which carry no chat text', () => {
    const delivery = { mode: 'targets' as const, targets: ['desktop:team'], onFailure: ['desktop:oncall'] };
    expect(resolveDeliveryEntries(delivery, completed, 'telegram:42', null).map((entry) => entry.target)).toEqual(['telegram:42']);
    expect(resolveDeliveryEntries(delivery, failed, 'telegram:42', null).map((entry) => entry.target)).toEqual(['telegram:42', 'desktop:oncall']);
    const noOverride = { mode: 'targets' as const, targets: ['desktop:team'], onFailure: null };
    expect(resolveDeliveryEntries(noOverride, failed, 'telegram:42', null).map((entry) => entry.target)).toEqual(['telegram:42']);
  });

  it('sends one failure notice over three failed runs of one bot and records each as the last run', async () => {
    const world = botWorld();
    writeBot(world, 'notify-crash', bot('notify-crash', '{targets: [desktop:team], onFailure: [desktop:oncall]}', 'STUB:exit=4\n'));
    const { messages, senders } = stubSender(() => ({ outcome: 'attempted', evidence: null }));
    const first = await runBot(world.input('notify-crash', { senders }));
    const second = await runBot(world.input('notify-crash', { senders }));
    const third = await runBot(world.input('notify-crash', { senders }));
    for (const outcome of [first, second, third]) expect(outcome.kind).toBe('failed');
    expect(messages).toHaveLength(1);
    expect(messages[0]?.target).toBe('desktop:oncall');
    expect(recordOf(world, second.runId).delivery).toEqual([{ ...NO_SEND_ENTRY, evidence: QUIET_FAILURE_EVIDENCE }]);
    expect(recordOf(world, third.runId).delivery).toEqual([{ ...NO_SEND_ENTRY, evidence: QUIET_FAILURE_EVIDENCE }]);
    const state = readRoutineState(world.stateRoot, IDENTITY, 'notify-crash').state;
    expect(state.lastRunId).toBe(third.runId);
    expect(state.lastRunOutcome).toBe('failed');
  }, 60_000);

  it('lists the records folder zero times for a completed run and a paused refusal', async () => {
    const world = botWorld();
    writeBot(world, 'notify-ok', bot('notify-ok', '{targets: [desktop]}'));
    const { senders } = stubSender(() => ({ outcome: 'attempted', evidence: null }));
    vi.mocked(readdirSync).mockClear();
    const done = await runBot(world.input('notify-ok', { senders }));
    expect(done.kind).toBe('completed');
    expect(recordListings(world)).toBe(0);

    // A paused run is refused before dispatch, so no streak is read for it either.
    setSwitch(world.stateRoot, IDENTITY, 'notify-ok', 'paused');
    vi.mocked(readdirSync).mockClear();
    const paused = await runBot(world.input('notify-ok', { senders }));
    expect(paused.kind).toBe('refused');
    expect(recordListings(world)).toBe(0);
  }, 60_000);

  it('tells the second failure when the first notice failed to send', async () => {
    const world = botWorld();
    writeBot(world, 'notify-crash', bot('notify-crash', '{targets: [desktop:team], onFailure: [desktop:oncall]}', 'STUB:exit=4\n'));
    let calls = 0;
    const { messages, senders } = stubSender(() => {
      calls += 1;
      return calls === 1 ? { outcome: 'failed', evidence: 'stub down' } : { outcome: 'attempted', evidence: null };
    });
    const first = await runBot(world.input('notify-crash', { senders }));
    const second = await runBot(world.input('notify-crash', { senders }));
    const third = await runBot(world.input('notify-crash', { senders }));
    for (const outcome of [first, second, third]) expect(outcome.kind).toBe('failed');

    // The first notice never reached anyone, so the streak counts as untold and the second failure tells again.
    expect(messages).toHaveLength(2);
    expect(recordOf(world, second.runId).delivery).toEqual([{ channel: 'desktop', target: 'desktop:oncall', state: 'attempted', evidence: null }]);
    expect(recordOf(world, third.runId).delivery).toEqual([{ ...NO_SEND_ENTRY, evidence: QUIET_FAILURE_EVIDENCE }]);
  }, 60_000);

  it('queues one chat notice over three failed runs before any drain', async () => {
    const world = botWorld();
    writeBot(world, 'chat-crash', bot('chat-crash', '{targets: [telegram:42]}', 'STUB:exit=4\n'));
    const first = await runBot(world.input('chat-crash'));
    const second = await runBot(world.input('chat-crash'));
    const third = await runBot(world.input('chat-crash'));
    for (const outcome of [first, second, third]) expect(outcome.kind).toBe('failed');
    // No drain runs, so the first notice still reads queued, and it already counts as told.
    expect(recordOf(world, first.runId).delivery).toHaveLength(1);
    expect(recordOf(world, first.runId).delivery[0]).toMatchObject({ channel: 'telegram', state: 'queued' });
    expect(recordOf(world, second.runId).delivery).toEqual([{ ...NO_SEND_ENTRY, evidence: QUIET_FAILURE_EVIDENCE }]);
    expect(recordOf(world, third.runId).delivery).toEqual([{ ...NO_SEND_ENTRY, evidence: QUIET_FAILURE_EVIDENCE }]);
  }, 60_000);

  it('never sends again after an uncertain first notice', async () => {
    const world = botWorld();
    writeBot(world, 'notify-crash', bot('notify-crash', '{targets: [desktop:team], onFailure: [desktop:oncall]}', 'STUB:exit=4\n'));
    let calls = 0;
    const { messages, senders } = stubSender(() => {
      calls += 1;
      return calls === 1 ? { outcome: 'uncertain', evidence: 'osascript ended by SIGTERM' } : { outcome: 'attempted', evidence: null };
    });
    const first = await runBot(world.input('notify-crash', { senders }));
    const second = await runBot(world.input('notify-crash', { senders }));
    const third = await runBot(world.input('notify-crash', { senders }));
    for (const outcome of [first, second, third]) expect(outcome.kind).toBe('failed');
    // An uncertain send may have reached the operator, so the streak counts as told.
    expect(messages).toHaveLength(1);
  }, 60_000);

  it('raises one inbox notice for a local-only bot and keeps it running', async () => {
    const world = botWorld();
    writeBot(world, 'local-crash', bot('local-crash', 'local-only', 'STUB:exit=4\n'));
    const first = await runBot(world.input('local-crash'));
    const second = await runBot(world.input('local-crash'));
    expect(first.kind).toBe('failed');
    expect(second.kind).toBe('failed');

    const firstRunId = first.runId as string;
    const items = listNeedsYouItems(world.stateRoot, IDENTITY).items;
    expect(items).toHaveLength(1);
    const notice = items[0]?.item;
    expect(notice?.kind).toBe('failure-notice');
    expect(notice?.id).toBe(firstRunId);
    expect(notice?.question).toBe(failureNoticeQuestion('local-crash', recordOf(world, firstRunId).exit.reason, firstRunId));
    // A failure notice asks for a look and never for an answer, so it holds no bot.
    expect(holdForBot(world.stateRoot, IDENTITY, 'local-crash')).toBeNull();
  }, 60_000);
});

describe('IO-21 fatigue threshold through the runner', () => {
  it('switches a bot off at the repository threshold', async () => {
    const world = botWorld();
    writeConfig(world.checkoutRoot, { identity: IDENTITY, fatigueThreshold: 2 });
    writeBot(world, 'notify-crash', bot('notify-crash', '{targets: [desktop:team], onFailure: [desktop:oncall]}', 'STUB:exit=4\n'));
    const { messages, senders } = stubSender(() => ({ outcome: 'attempted', evidence: null }));
    const first = await runBot(world.input('notify-crash', { senders }));
    const second = await runBot(world.input('notify-crash', { senders }));
    for (const outcome of [first, second]) expect(outcome.kind).toBe('failed');

    // The failure that stops the bot tells its declared failure targets, so the channel hears the stop.
    expect(messages).toHaveLength(2);
    expect(messages[1]?.target).toBe('desktop:oncall');
    expect(readSwitch(world.stateRoot, IDENTITY, 'notify-crash', 'disabled')).not.toBeNull();
    const open = listNeedsYouItems(world.stateRoot, IDENTITY).items.filter((listing) => listing.state === 'open');
    expect(open).toHaveLength(1);
    expect(open[0]?.item.question.startsWith('This bot failed 2 runs')).toBe(true);
  }, 60_000);
});

describe('desktop channel', () => {
  // An absolute stub path, so no test can resolve the real osascript.
  const STUB = resolve(import.meta.dirname, 'fixtures', 'osascript-stub.sh');

  it('hands title and body over as separate arguments and claims only attempted', () => {
    const log = `${tempDir('bots-osa-')}/argv.log`;
    process.env.OSASCRIPT_STUB_LOG = log;
    process.env.OSASCRIPT_STUB_EXIT = '0';
    try {
      const sent = createDesktopSender(STUB)({ channel: 'desktop', target: 'desktop', title: 'Skilled bot x', body: 'Run r1: "quoted" & done' });
      expect(sent).toEqual({ outcome: 'attempted', evidence: 'osascript exit 0' });
      const argv = readFileSync(log, 'utf8').split('\n--\n').filter((entry) => entry !== '');
      expect(argv.slice(-2)).toEqual(['Skilled bot x', 'Run r1: "quoted" & done']);
      expect(argv.join(' ')).not.toContain('"quoted" & done"');

      process.env.OSASCRIPT_STUB_EXIT = '1';
      expect(createDesktopSender(STUB)({ channel: 'desktop', target: 'desktop', title: 't', body: 'b' })).toEqual({
        outcome: 'failed',
        evidence: 'osascript exit 1',
      });
    } finally {
      delete process.env.OSASCRIPT_STUB_LOG;
      delete process.env.OSASCRIPT_STUB_EXIT;
    }
  });
});

describe('delivery through the runner', () => {
  it('writes the terminal record before the first send and records a desktop notice as attempted, never delivered', async () => {
    const world = botWorld();
    writeBot(world, 'notify-ok', bot('notify-ok', '{targets: [desktop]}'));
    const seen: Array<{ reason: string; state: string }> = [];
    const { messages, senders } = stubSender(() => ({ outcome: 'acknowledged', evidence: 'stub' }));
    const wrapped: DeliverySenders = {
      desktop: (message) => {
        // The record on disk at send time is already terminal, with this send claimed.
        const runId = /^Run (\S+):/.exec(message.body)?.[1] ?? '';
        const onDisk = JSON.parse(readFileSync(recordFile(world.stateRoot, IDENTITY, runId), 'utf8')) as RunRecord;
        seen.push({ reason: onDisk.exit.reason, state: onDisk.delivery[0]?.state ?? '' });
        return (senders.desktop as (m: DeliveryMessage) => SendResult)(message);
      },
    };
    const outcome = await runBot(world.input('notify-ok', { senders: wrapped }));
    expect(outcome.kind).toBe('completed');
    expect(seen).toEqual([{ reason: 'converged', state: 'claimed' }]);
    const rec = recordOf(world, outcome.runId);
    expect(rec.exit.reason).toBe('converged');
    expect(rec.delivery).toEqual([{ channel: 'desktop', target: 'desktop', state: 'attempted', evidence: 'stub' }]);
    expect(messages).toHaveLength(1);
    expect(messages[0]?.title).toBe('Skilled bot notify-ok');
    expect(messages[0]?.body).toContain(`Run ${outcome.runId}: completed`);
  });

  it('stores an uncertain send as unknown, sends once and never retries it, and leaves the run outcome alone', async () => {
    const world = botWorld();
    writeBot(world, 'notify-unsure', bot('notify-unsure', '{targets: [desktop]}'));
    let calls = 0;
    const senders: DeliverySenders = {
      desktop: () => {
        calls += 1;
        throw new Error('connection dropped after write');
      },
    };
    const outcome = await runBot(world.input('notify-unsure', { senders }));
    expect(outcome.kind).toBe('completed');
    const rec = recordOf(world, outcome.runId);
    expect(rec.exit).toMatchObject({ reason: 'converged', class: null });
    expect(rec.delivery).toHaveLength(1);
    expect(rec.delivery[0]).toMatchObject({ state: 'unknown' });
    expect(calls).toBe(1);

    const again = deliverRecord({ stateRoot: world.stateRoot, identity: IDENTITY, runId: outcome.runId as string, senders });
    expect(again).toMatchObject({ ok: true, value: { sends: 0 } });
    expect(calls).toBe(1);
    expect(recordOf(world, outcome.runId).delivery[0]?.state).toBe('unknown');
  });

  it('notes a refused record rewrite in the claim file and advances the generation stamp once per pass', async () => {
    const world = botWorld();
    writeBot(world, 'notify-stamp', bot('notify-stamp', '{targets: [desktop]}'));
    const { messages, senders } = stubSender(() => ({ outcome: 'attempted', evidence: null }));
    const outcome = await runBot(world.input('notify-stamp', { senders }));
    const runId = outcome.runId as string;
    // Queue one more target by hand, then make the records folder refuse every write.
    const queued = { ...recordOf(world, runId), delivery: [{ channel: 'desktop', target: 'desktop:later', state: 'queued' as const, evidence: null }] };
    expect(writeRunRecord(world.stateRoot, queued).ok).toBe(true);
    const stamp = () => JSON.parse(readFileSync(generationStampFile(world.stateRoot, IDENTITY), 'utf8')).generation as number;
    const before = stamp();
    const records = dirname(recordFile(world.stateRoot, IDENTITY, runId));
    chmodSync(records, 0o500);
    let pass;
    try {
      pass = deliverRecord({ stateRoot: world.stateRoot, identity: IDENTITY, runId, senders, platform: 'darwin' });
    } finally {
      chmodSync(records, 0o700);
    }
    expect(pass).toMatchObject({ ok: true, value: { sends: 1 } });
    expect(messages.map((message) => message.target)).toEqual(['desktop', 'desktop:later']);
    expect(stamp()).toBe(before + 1);
    const claims = readdirSync(deliveryClaimFolder(world.stateRoot, IDENTITY)).map(
      (name) => JSON.parse(readFileSync(join(deliveryClaimFolder(world.stateRoot, IDENTITY), name), 'utf8')) as { target: string; state: string; evidence: string | null },
    );
    const later = claims.find((claim) => claim.target === 'desktop:later');
    expect(later).toMatchObject({ state: 'attempted', evidence: expect.stringMatching(/^record write failed: as claimed: .*EACCES.*; as attempted: .*EACCES/) });
    // The record on disk still says queued, and the claim file is what stops a second send.
    expect(recordOf(world, runId).delivery[0]?.state).toBe('queued');
    expect(deliverRecord({ stateRoot: world.stateRoot, identity: IDENTITY, runId, senders })).toMatchObject({ ok: true, value: { sends: 0 } });
    expect(messages).toHaveLength(2);
    expect(stamp()).toBe(before + 2);
  });

  it('sends a failed run to its failure override', async () => {
    const world = botWorld();
    writeBot(world, 'notify-crash', bot('notify-crash', '{targets: [desktop:team], onFailure: [desktop:oncall]}', 'STUB:exit=4\n'));
    const { messages, senders } = stubSender(() => ({ outcome: 'attempted', evidence: null }));
    const outcome = await runBot(world.input('notify-crash', { senders }));
    expect(outcome.kind).toBe('failed');
    expect(recordOf(world, outcome.runId).delivery).toEqual([{ channel: 'desktop', target: 'desktop:oncall', state: 'attempted', evidence: null }]);
    expect(messages.map((message) => message.target)).toEqual(['desktop:oncall']);
    expect(messages[0]?.body).toMatch(/: failed \(/);
  });

  it('sends one needs-you notice per target, keyed by the item id, and nothing on a second pass', async () => {
    const world = botWorld();
    writeBot(
      world,
      'notify-ask',
      bot('notify-ask', '{targets: [desktop, desktop:phone]}', 'STUB:decide=Merge the fix branch or open a PR?\nSTUB:option=merge\n'),
    );
    const { messages, senders } = stubSender(() => ({ outcome: 'attempted', evidence: null }));
    const outcome = await runBot(world.input('notify-ask', { senders }));
    expect(outcome.kind).toBe('awaiting-decision');
    const itemId = outcome.kind === 'awaiting-decision' ? outcome.itemId : '';
    const rec = recordOf(world, outcome.runId);
    expect(rec.delivery).toEqual([
      { channel: 'desktop', target: 'desktop', state: 'attempted', evidence: null, itemId },
      { channel: 'desktop', target: 'desktop:phone', state: 'attempted', evidence: null, itemId },
    ]);
    expect(messages.map((message) => message.target)).toEqual(['desktop', 'desktop:phone']);
    for (const message of messages) {
      expect(message.title).toContain('notify-ask');
      expect(message.body).toContain(`Run ${outcome.runId}: needs your decision`);
      expect(message.body).toContain(`Needs-you item ${itemId}: Merge the fix branch or open a PR?`);
    }

    const second = deliverRecord({ stateRoot: world.stateRoot, identity: IDENTITY, runId: outcome.runId as string, senders });
    expect(second).toMatchObject({ ok: true, value: { sends: 0 } });
    expect(messages).toHaveLength(2);
  });

  it('queues an ntfy notice as one title line with no item, so the chat beside it holds the prompt', async () => {
    const world = botWorld();
    writeBot(
      world,
      'notify-phone',
      bot('notify-phone', '{targets: [ntfy:skilled-alerts, telegram:81234567]}', 'STUB:decide=Merge the fix branch or open a PR?\nSTUB:option=merge\n'),
    );
    const outcome = await runBot(world.input('notify-phone'));
    expect(outcome.kind).toBe('awaiting-decision');
    const itemId = outcome.kind === 'awaiting-decision' ? outcome.itemId : '';

    const phone = readQueueEntry(world.stateRoot, IDENTITY, noticeKey(outcome.runId as string, 'ntfy'));
    expect(phone).toMatchObject({ ok: true, value: { channel: 'ntfy', conversationId: 'skilled-alerts', text: 'Skilled bot notify-phone: needs your decision', itemId: null } });
    // The chat still gets the whole prompt and holds its item, so an answer has somewhere to land.
    const chat = readQueueEntry(world.stateRoot, IDENTITY, noticeKey(outcome.runId as string, 'telegram'));
    expect(chat).toMatchObject({ ok: true, value: { itemId } });
    expect(chat.ok && chat.value.text).toContain('Merge the fix branch or open a PR?');
  });

  it('escalation: a bot that opts in queues its question to the first chat that can hold it and hands every later target to the approval index', async () => {
    const world = botWorld();
    writeBot(
      world,
      'escalate',
      bot('escalate', '{targets: [ntfy:skilled-alerts, telegram:81234567, slack:C1], escalateAfter: 10m}', 'STUB:decide=Merge the fix branch or open a PR?\nSTUB:option=merge\n'),
    );
    const outcome = await runBot(world.input('escalate'));
    expect(outcome.kind).toBe('awaiting-decision');
    const runId = outcome.runId as string;
    const itemId = outcome.kind === 'awaiting-decision' ? outcome.itemId : '';

    // The notice before the first chat goes at once, and the first chat that can hold the prompt gets it now.
    expect(readQueueEntry(world.stateRoot, IDENTITY, noticeKey(runId, 'ntfy'))).toMatchObject({ ok: true, value: { itemId: null } });
    expect(readQueueEntry(world.stateRoot, IDENTITY, noticeKey(runId, 'telegram'))).toMatchObject({ ok: true, value: { itemId } });
    expect(readQueueEntry(world.stateRoot, IDENTITY, noticeKey(runId, 'slack'))).toMatchObject({ ok: false });
    expect(recordOf(world, runId).delivery.find((entry) => entry.channel === 'slack')).toMatchObject({ state: 'not-attempted', evidence: ESCALATION_WAITING, itemId });

    const index = readApprovalIndex(world.stateRoot, IDENTITY);
    if (!index.ok) throw new Error(index.reason);
    expect(index.value.index.escalations[itemId]).toMatchObject({ runId, afterMs: 600_000, waiting: [{ channel: 'slack', conversation: 'C1', notifyOnly: false }] });
    expect(index.value.index.escalations[itemId].waiting[0].text).toContain('Merge the fix branch or open a PR?');

    // Nothing escalates before the delivery deadline, and the first chat's send, which a drain marks by writing its holder, restarts the clock from that send.
    expect(escalatePrompts({ stateRoot: world.stateRoot, identity: IDENTITY, now: new Date(Date.now() + 5 * 60_000) })).toEqual({ ok: true, value: 0 });
    expect(writePromptEntry({ stateRoot: world.stateRoot, identity: IDENTITY, itemId, channel: 'telegram', conversation: '81234567' }).ok).toBe(true);
    const started = readApprovalIndex(world.stateRoot, IDENTITY);
    if (!started.ok) throw new Error(started.reason);
    expect(started.value.index.escalations[itemId]).toMatchObject({ started: true });

    // Once the time passes with no answer, the waiting chat gets the prompt delivery built for it.
    const later = new Date(Date.parse(started.value.index.escalations[itemId].nextAt) + 1000);
    expect(escalatePrompts({ stateRoot: world.stateRoot, identity: IDENTITY, now: later })).toEqual({ ok: true, value: 1 });
    expect(readQueueEntry(world.stateRoot, IDENTITY, noticeKey(runId, 'slack'))).toMatchObject({ ok: true, value: { itemId, conversationId: 'C1', runId } });
  });

  it('escalation: an ntfy target waiting behind the first chat holds and is sent no question text', async () => {
    const world = botWorld();
    writeBot(
      world,
      'escalate-phone',
      bot('escalate-phone', '{targets: [telegram:81234567, ntfy:skilled-alerts], escalateAfter: 10m}', 'STUB:decide=Merge the fix branch or open a PR?\nSTUB:option=merge\nSTUB:option=open a PR\n'),
    );
    const outcome = await runBot(world.input('escalate-phone'));
    expect(outcome.kind).toBe('awaiting-decision');
    const runId = outcome.runId as string;
    const itemId = outcome.kind === 'awaiting-decision' ? outcome.itemId : '';
    expect(readQueueEntry(world.stateRoot, IDENTITY, noticeKey(runId, 'ntfy'))).toMatchObject({ ok: false });

    // The stored target is the one title line, never the question or its choices.
    const index = readApprovalIndex(world.stateRoot, IDENTITY);
    if (!index.ok) throw new Error(index.reason);
    const waiting = index.value.index.escalations[itemId].waiting;
    expect(waiting).toEqual([{ channel: 'ntfy', conversation: 'skilled-alerts', chatThreadId: null, text: 'Skilled bot escalate-phone: needs your decision', notifyOnly: true }]);

    // At its turn the notice goes out with no item, so ntfy never holds the prompt and carries none of its text.
    expect(writePromptEntry({ stateRoot: world.stateRoot, identity: IDENTITY, itemId, channel: 'telegram', conversation: '81234567' }).ok).toBe(true);
    expect(escalatePrompts({ stateRoot: world.stateRoot, identity: IDENTITY, now: new Date(Date.now() + 11 * 60_000) })).toEqual({ ok: true, value: 1 });
    const phone = readQueueEntry(world.stateRoot, IDENTITY, noticeKey(runId, 'ntfy'));
    if (!phone.ok) throw new Error(phone.reason);
    expect(phone.value).toMatchObject({ itemId: null, text: 'Skilled bot escalate-phone: needs your decision' });
    expect(phone.value.text).not.toContain('Merge the fix branch');
    expect(phone.value.text).not.toContain('open a PR');
  });

  it('escalation: a target whose queued prompt is cancelled because the item was answered first says so in the run record', async () => {
    const world = botWorld();
    writeBot(
      world,
      'escalate-cancel',
      bot('escalate-cancel', '{targets: [telegram:81234567, slack:C1], escalateAfter: 10m}', 'STUB:decide=Merge the fix branch or open a PR?\nSTUB:option=merge\n'),
    );
    const outcome = await runBot(world.input('escalate-cancel'));
    expect(outcome.kind).toBe('awaiting-decision');
    const runId = outcome.runId as string;
    const itemId = outcome.kind === 'awaiting-decision' ? outcome.itemId : '';
    const sentAt = new Date();
    expect(writePromptEntry({ stateRoot: world.stateRoot, identity: IDENTITY, itemId, channel: 'telegram', conversation: '81234567', now: sentAt }).ok).toBe(true);
    expect(escalatePrompts({ stateRoot: world.stateRoot, identity: IDENTITY, now: new Date(sentAt.getTime() + 11 * 60_000) })).toEqual({ ok: true, value: 1 });
    expect(recordOf(world, runId).delivery.find((entry) => entry.channel === 'slack')).toMatchObject({ state: 'not-attempted', evidence: ESCALATION_WAITING });

    // The item is answered before the slack prompt goes out, so the next pass ends that prompt and the record says why.
    expect(answerItem({ checkoutRoot: world.checkoutRoot, itemId, text: 'merge', env: world.env, surface: 'terminal' }).ok).toBe(true);
    queueAnsweredPromptEdits({ stateRoot: world.stateRoot, identity: IDENTITY });
    expect(readQueueEntry(world.stateRoot, IDENTITY, noticeKey(runId, 'slack'))).toMatchObject({ ok: true, value: { state: 'failed', error: { kind: 'item-answered' } } });
    expect(recordOf(world, runId).delivery.find((entry) => entry.channel === 'slack')).toMatchObject({ state: 'not-attempted', evidence: 'escalation-cancelled: item-answered' });
  });

  it('escalation: a queued prompt whose earlier try may have landed ends unknown, never failed, when its item is answered first', async () => {
    const world = botWorld();
    writeBot(
      world,
      'escalate-doubt',
      bot('escalate-doubt', '{targets: [telegram:81234567, signal:99887766], escalateAfter: 10m}', 'STUB:decide=Merge the fix branch or open a PR?\nSTUB:option=merge\n'),
    );
    const outcome = await runBot(world.input('escalate-doubt'));
    expect(outcome.kind).toBe('awaiting-decision');
    const runId = outcome.runId as string;
    const itemId = outcome.kind === 'awaiting-decision' ? outcome.itemId : '';
    const key = noticeKey(runId, 'telegram');
    const queued = readQueueEntry(world.stateRoot, IDENTITY, key);
    if (!queued.ok) throw new Error(queued.reason);
    // A try already went out under a provider key and may have landed, though its error reads as a plain refusal.
    writeStateFile(queueEntryFile(world.stateRoot, IDENTITY, key), { ...queued.value, attempts: 1, mayHaveLanded: true, error: { kind: 'rejected', message: 'refused', unsupported: false, retryable: false, sentBeforeError: false } });

    expect(answerItem({ checkoutRoot: world.checkoutRoot, itemId, text: 'merge', env: world.env, surface: 'terminal' }).ok).toBe(true);
    queueAnsweredPromptEdits({ stateRoot: world.stateRoot, identity: IDENTITY });

    expect(readQueueEntry(world.stateRoot, IDENTITY, key)).toMatchObject({ ok: true, value: { state: 'unknown', mayHaveLanded: true, error: { kind: 'item-answered', sentBeforeError: true } } });
    expect(recordOf(world, runId).delivery.find((entry) => entry.channel === 'telegram')).toMatchObject({ state: 'unknown' });
  });

  it('escalation: a first chat whose queued prompt is cancelled because the item was answered first says so in the run record', async () => {
    const world = botWorld();
    writeBot(
      world,
      'escalate-first',
      bot('escalate-first', '{targets: [telegram:81234567, signal:99887766], escalateAfter: 10m}', 'STUB:decide=Merge the fix branch or open a PR?\nSTUB:option=merge\n'),
    );
    const outcome = await runBot(world.input('escalate-first'));
    expect(outcome.kind).toBe('awaiting-decision');
    const runId = outcome.runId as string;
    const itemId = outcome.kind === 'awaiting-decision' ? outcome.itemId : '';
    expect(recordOf(world, runId).delivery.find((entry) => entry.channel === 'telegram')).toMatchObject({ state: 'queued', evidence: noticeKey(runId, 'telegram') });

    // The item is answered on the host before telegram ever drains, so the first chat's prompt is ended and its row no longer reads as pending.
    expect(answerItem({ checkoutRoot: world.checkoutRoot, itemId, text: 'merge', env: world.env, surface: 'terminal' }).ok).toBe(true);
    queueAnsweredPromptEdits({ stateRoot: world.stateRoot, identity: IDENTITY });
    expect(readQueueEntry(world.stateRoot, IDENTITY, noticeKey(runId, 'telegram'))).toMatchObject({ ok: true, value: { state: 'failed', error: { kind: 'item-answered' } } });
    expect(recordOf(world, runId).delivery.find((entry) => entry.channel === 'telegram')).toMatchObject({ state: 'not-attempted', evidence: 'escalation-cancelled: item-answered' });
  });

  it('escalation: a bot that does not opt in still queues its question to every chat target at once', async () => {
    const world = botWorld();
    writeBot(
      world,
      'no-escalate',
      bot('no-escalate', '{targets: [telegram:81234567, slack:C1]}', 'STUB:decide=Merge the fix branch or open a PR?\nSTUB:option=merge\n'),
    );
    const outcome = await runBot(world.input('no-escalate'));
    expect(outcome.kind).toBe('awaiting-decision');
    const runId = outcome.runId as string;
    expect(readQueueEntry(world.stateRoot, IDENTITY, noticeKey(runId, 'telegram'))).toMatchObject({ ok: true });
    expect(readQueueEntry(world.stateRoot, IDENTITY, noticeKey(runId, 'slack'))).toMatchObject({ ok: true });
    const index = readApprovalIndex(world.stateRoot, IDENTITY);
    if (!index.ok) throw new Error(index.reason);
    expect(index.value.index.escalations).toEqual({});
  });

  it('queues a web push prompt with its item, so the page its link opens can answer it', async () => {
    const world = botWorld();
    writeBot(world, 'ask-phone', bot('ask-phone', '{targets: [webpush:phone]}', 'STUB:decide=Merge the fix branch or open a PR?\nSTUB:option=merge\n'));
    const outcome = await runBot(world.input('ask-phone'));
    expect(outcome.kind).toBe('awaiting-decision');
    const itemId = outcome.kind === 'awaiting-decision' ? outcome.itemId : '';

    const phone = readQueueEntry(world.stateRoot, IDENTITY, noticeKey(outcome.runId as string, 'webpush'));
    expect(phone).toMatchObject({ ok: true, value: { channel: 'webpush', conversationId: 'phone', itemId } });
    // The transport sends only this first line, with the decision suffix, as the title; the rest stays in the host's queue.
    expect(phone.ok && webpushTitle(phone.value.text, true)).toBe('Skilled bot ask-phone: needs your decision');
  });

  it('tells only the chat that asked, never the declared targets of the bot', async () => {
    const world = botWorld();
    writeBot(world, 'notify-chat', bot('notify-chat', '{targets: [telegram:declared, desktop:team]}'));
    // A queued run uses only approved bytes, so the definition is approved before it runs.
    approveBots(world);
    const outcome = await runBot(
      world.input('notify-chat', {
        request: { kind: 'queued', requestId: 'rq-asked', source: 'telegram', firedSlot: null, prompt: '', delivery: 'telegram:asked' },
      }),
    );
    expect(outcome.kind).toBe('completed');
    const key = noticeKey(outcome.runId as string, 'telegram');
    expect(recordOf(world, outcome.runId).delivery).toEqual([
      { channel: 'telegram', target: 'telegram:asked', state: 'queued', evidence: key },
    ]);
    expect(readQueueEntry(world.stateRoot, IDENTITY, key)).toMatchObject({ ok: true, value: { conversationId: 'asked', state: 'queued' } });
  });

  it('puts no environment value, secret or command line in any delivery body', async () => {
    const world = botWorld({
      PLANTED_API_KEY: 'sk-planted-value-9xq7w2',
      OPENAI_API_KEY: 'sk-proj-planted-openai-4k2m',
      LANG: 'en_US.UTF-8',
    });
    writeBot(world, 'notify-env', bot('notify-env', '{targets: [desktop]}', 'FIXTURE-PROMPT-TEXT-7f3a\n'));
    writeBot(world, 'notify-env-ask', bot('notify-env-ask', '{targets: [desktop]}', 'STUB:decide=Keep the old notes?\n'));
    writeBot(world, 'notify-env-crash', bot('notify-env-crash', '{targets: [desktop]}', 'STUB:exit=4\n'));
    const { messages, senders } = stubSender(() => ({ outcome: 'attempted', evidence: null }));
    for (const id of ['notify-env', 'notify-env-ask', 'notify-env-crash']) await runBot(world.input(id, { senders }));
    expect(messages).toHaveLength(3);

    const values = Object.values(world.env).filter((value): value is string => typeof value === 'string' && value.length >= 8);
    expect(values.length).toBeGreaterThan(3);
    for (const message of messages) {
      const text = `${message.title}\n${message.body}`;
      for (const value of values) expect(text).not.toContain(value);
      expect(text).not.toContain('FIXTURE-PROMPT-TEXT');
      expect(text).not.toMatch(/codex|exec |--sandbox/);
    }
  });

  it('names a kept worktree, its branch and its reason in the notice', async () => {
    const world = botWorld({ SPECKIT_WORKTREE_BASE: tempDir('bots-wt-base-') });
    writeBot(world, 'notify-tree', bot('notify-tree', '{targets: [desktop]}').replace('isolation: shared', 'isolation: worktree'));
    const { messages, senders } = stubSender(() => ({ outcome: 'attempted', evidence: null }));
    const outcome = await runBot(world.input('notify-tree', { senders, namingScript: HALF_PROVISIONED_STUB }));
    expect(outcome).toMatchObject({ kind: 'refused', cause: 'worktree-setup-failed' });
    expect(messages).toHaveLength(1);
    expect(messages[0]?.body).toMatch(/^Worktree kept \(half-provisioned\): \/.+\/001-bot-notify-tree on worktrees\/001-bot-notify-tree$/m);
  });

  it('keeps a tree whose real linking step fails, and names it half-provisioned in the notice', async () => {
    const world = botWorld({ SPECKIT_WORKTREE_BASE: tempDir('bots-wt-base-') });
    writeConfig(world.checkoutRoot, { identity: IDENTITY, worktreeSharedPaths: ['node_modules'] });
    writeBot(world, 'notify-link', bot('notify-link', '{targets: [desktop]}').replace('isolation: shared', 'isolation: worktree'));
    // A scope folder nobody may list makes the real linking step throw part way.
    const scope = join(world.checkoutRoot, 'node_modules', '@ws');
    mkdirSync(join(world.checkoutRoot, 'pkgs', 'own'), { recursive: true });
    mkdirSync(scope, { recursive: true });
    symlinkSync('../../pkgs/own', join(scope, 'own'));
    chmodSync(scope, 0o000);
    const { messages, senders } = stubSender(() => ({ outcome: 'attempted', evidence: null }));
    let outcome;
    try {
      outcome = await runBot(world.input('notify-link', { senders }));
    } finally {
      chmodSync(scope, 0o700);
    }
    expect(outcome).toMatchObject({ kind: 'refused', cause: 'worktree-setup-failed', detail: expect.stringContaining('linking failed') });
    const record = recordOf(world, outcome.runId);
    expect(record.evidence.worktree).toMatchObject({ disposition: 'kept', keptReason: 'half-provisioned' });
    expect(record.exit.refusal?.detail).toMatch(/^worktree-half-provisioned: linking failed: .*EACCES/);
    expect(existsSync(record.evidence.worktreePath as string)).toBe(true);
    expect(messages).toHaveLength(1);
    expect(messages[0]?.body).toMatch(/^Worktree kept \(half-provisioned\): \/.+\/001-bot-notify-link on worktrees\/001-bot-notify-link$/m);
  });

  it('withholds a message that would carry a known secret literal', async () => {
    const world = botWorld({ PLANTED_TOKEN: 'notify-withheld-x' });
    writeBot(world, 'notify-withheld-x', bot('notify-withheld-x', '{targets: [desktop]}'));
    const { messages, senders } = stubSender(() => ({ outcome: 'attempted', evidence: null }));
    const outcome = await runBot(world.input('notify-withheld-x', { senders }));
    expect(outcome.kind).toBe('completed');
    expect(messages).toHaveLength(0);
    expect(recordOf(world, outcome.runId).delivery[0]).toMatchObject({
      state: 'not-attempted',
      evidence: expect.stringContaining('PLANTED_TOKEN'),
    });
  });
});

describe('desktop delivery off macOS', () => {
  /** A finished run whose one delivery entry is a queued desktop target, so the platform a pass is handed decides it. */
  async function desktopRun(world: BotWorld): Promise<string> {
    writeBot(world, 'notify-host', bot('notify-host', 'local-only'));
    const outcome = await runBot(world.input('notify-host'));
    const runId = outcome.runId as string;
    const queued = { ...recordOf(world, runId), delivery: [{ channel: 'desktop', target: 'desktop', state: 'queued' as const, evidence: null }] };
    expect(writeRunRecord(world.stateRoot, queued).ok).toBe(true);
    return runId;
  }

  /** Link one chat to the host, written straight to the links file the delivery reads. */
  function linkChat(world: BotWorld, channel: 'telegram' | 'slack', chatId: string, linkedAt: string): void {
    const path = linksFile(world.stateRoot, IDENTITY);
    const links = existsSync(path)
      ? (JSON.parse(readFileSync(path, 'utf8')) as { links: Record<string, unknown> })
      : { schemaVersion: 1, links: {} as Record<string, unknown>, codes: {}, lockouts: {} };
    links.links[linkKey(channel, chatId)] = { channel, chatId, senderId: chatId, actor: 'ada', linkedAt };
    writeStateFile(path, links);
  }

  it('sends a desktop target to the chat linked first on linux and names that chat in the record', async () => {
    const world = botWorld();
    const runId = await desktopRun(world);
    linkChat(world, 'slack', 'C024BE91L', '2026-12-02T09:00:00.000Z');
    linkChat(world, 'telegram', '81234567', '2026-12-01T09:00:00.000Z');
    const { messages, senders } = stubSender(() => ({ outcome: 'attempted', evidence: 'stub' }));

    const pass = deliverRecord({ stateRoot: world.stateRoot, identity: IDENTITY, runId, senders, platform: 'linux' });

    expect(pass).toMatchObject({ ok: true, value: { sends: 0 } });
    expect(messages).toEqual([]);
    const key = noticeKey(runId, 'telegram');
    expect(recordOf(world, runId).delivery).toEqual([{ channel: 'telegram', target: 'telegram:81234567', state: 'queued', evidence: key }]);
    expect(readQueueEntry(world.stateRoot, IDENTITY, key)).toMatchObject({ ok: true, value: { channel: 'telegram', conversationId: '81234567' } });
  });

  it('records local-only with its evidence on linux when no chat is linked, and names a links file that does not read', async () => {
    const world = botWorld();
    const runId = await desktopRun(world);
    const { messages, senders } = stubSender(() => ({ outcome: 'attempted', evidence: 'stub' }));

    expect(deliverRecord({ stateRoot: world.stateRoot, identity: IDENTITY, runId, senders, platform: 'linux' })).toMatchObject({ ok: true, value: { sends: 0 } });
    expect(messages).toEqual([]);
    expect(recordOf(world, runId).delivery).toEqual([{ channel: 'local-only', target: 'desktop', state: 'not-attempted', evidence: 'desktop unavailable on linux' }]);

    const broken = botWorld();
    const brokenRun = await desktopRun(broken);
    mkdirSync(dirname(linksFile(broken.stateRoot, IDENTITY)), { recursive: true });
    writeFileSync(linksFile(broken.stateRoot, IDENTITY), 'not json');
    deliverRecord({ stateRoot: broken.stateRoot, identity: IDENTITY, runId: brokenRun, senders, platform: 'linux' });
    expect(recordOf(broken, brokenRun).delivery[0]).toMatchObject({ channel: 'local-only', state: 'not-attempted', evidence: 'desktop unavailable on linux: channel-links-invalid' });
    expect(messages).toEqual([]);
  });

  it('keeps the osascript desktop sender on macOS, with a chat linked as well', async () => {
    const world = botWorld();
    const runId = await desktopRun(world);
    linkChat(world, 'telegram', '81234567', '2026-12-01T09:00:00.000Z');
    const { messages, senders } = stubSender(() => ({ outcome: 'attempted', evidence: 'stub' }));

    expect(deliverRecord({ stateRoot: world.stateRoot, identity: IDENTITY, runId, senders, platform: 'darwin' })).toMatchObject({ ok: true, value: { sends: 1 } });
    expect(messages.map((message) => message.target)).toEqual(['desktop']);
    expect(recordOf(world, runId).delivery).toEqual([{ channel: 'desktop', target: 'desktop', state: 'attempted', evidence: 'stub' }]);
  });
});

describe('a question in a chat', () => {
  const speak = (text: string) => () => ({ command: process.execPath, args: ['-e', `process.stdout.write(${JSON.stringify(text)})`] });
  const readOnly = (id: string): string => bot(id, '{targets: [telegram:81234567]}').replace('isolation: shared\n', 'isolation: shared\nsandbox: read-only\n');

  async function sent(world: BotWorld, definition: string, output: string): Promise<{ itemId: string; text: string; choices: string[] }> {
    writeBot(world, 'asker', definition);
    const outcome = await runBot(world.input('asker', { buildCommand: speak(output) }));
    if (outcome.kind !== 'awaiting-decision') throw new Error(JSON.stringify(outcome));
    const entry = readQueueEntry(world.stateRoot, IDENTITY, noticeKey(outcome.runId as string, 'telegram'));
    if (!entry.ok) throw new Error(entry.reason);
    const held = writePromptEntry({ stateRoot: world.stateRoot, identity: IDENTITY, itemId: outcome.itemId, channel: 'telegram', conversation: '81234567' });
    if (!held.ok) throw new Error(held.reason);
    return { itemId: outcome.itemId, text: entry.value.text, choices: held.value.choices };
  }

  it('sends an approval as its whole action with YES and NO, and nothing around it', async () => {
    const { text, choices } = await sent(botWorld(), readOnly('asker'), '[NEEDS-DECISION] Delete the old build folder?\n[ARGS] {"command":"rm -r dist"}\n');
    expect(text).toBe('asker wants to delete\nDelete the old build folder?\n\nCommand\nrm -r dist\n\nAnswer YES or NO.');
    expect(choices).toEqual(['YES', 'NO']);
  }, 60_000);

  it('offers NO alone when the run could change the checkout', async () => {
    const { text, choices } = await sent(botWorld(), bot('asker', '{targets: [telegram:81234567]}'), '[NEEDS-DECISION] Delete the old build folder?\n[ARGS] {"command":"rm -r dist"}\n');
    expect(text).toContain('asker works in your checkout. Its changes are not measured.\nOpen the app to say yes. Answer NO to refuse.');
    expect(choices).toEqual(['NO']);
  }, 60_000);

  it('asks for words on a question no yes settles, and tells a mail that it cannot take them', async () => {
    const world = botWorld();
    const { itemId, text, choices } = await sent(world, readOnly('asker'), '[NEEDS-DECISION] Which channel should I post to?\n');
    expect(text).toMatch(/Which channel should I post to\?[^]*\n\nType your answer as a reply\.$/);
    expect(choices).toEqual([]);

    const item = readNeedsYouItem(world.stateRoot, IDENTITY, itemId);
    if (!item.ok) throw new Error(item.reason);
    const change = (): never => {
      throw new Error('a plain question needs no measurement');
    };
    expect(chatMessage({ item: item.value, channel: 'email', notice: 'N', change })).toEqual({ text: 'N\n\nThis answer needs words. Open the app to give it.', choices: [], words: false, fallback: null, isAnswerable: false });
    expect(chatMessage({ item: { ...item.value, question: 'Go on?' }, channel: 'telegram', notice: 'N', change })).toMatchObject({
      text: 'N\n\nYou can also type your answer as a reply.\nPress a button to answer.',
      fallback: 'N\n\nYou can also type your answer as a reply.\nReply YES or NO.',
      choices: ['YES', 'NO'],
    });
  }, 60_000);
});

describe('a batch question in a chat', () => {
  const noChange = (): null => null;
  const opt = (label: string, description: string | null = null): ParkedOption => ({ label, description });
  const question = (index: number, text: string, options: ParkedQuestion['options']): ParkedQuestion => ({ id: `q${index}`, text, required: true, options, asks: 'answer' });

  /** Write one batch item over a plain stored item, with the first question also carried by the legacy fields. */
  function batchItem(world: BotWorld, questions: ParkedQuestion[]): NeedsYouItem {
    const first = questions[0];
    if (first === undefined) throw new Error('a batch needs a first question');
    const item: NeedsYouItem = {
      ...writeItem(world, 'manual-ok'),
      question: first.text,
      options: first.options?.map((option) => option.label) ?? null,
      questions,
      asks: 'answer',
      answer: null,
    };
    const stored = writeNeedsYouItem(world.stateRoot, item);
    if (!stored.ok) throw new Error(stored.reason);
    return item;
  }

  it('shows every question with its descriptions and holds no answerable prompt', () => {
    const world = botWorld();
    const item = batchItem(world, [
      question(1, 'Which channel should hold the notes?', [opt('email', 'One message a day, easy to search later.'), opt('chat', 'Everyone sees it at once.')]),
      question(2, 'Which notes folder should I use?', null),
    ]);
    const message = chatMessage({ item, channel: 'telegram', notice: 'N', change: noChange });
    expect(message).toMatchObject({ choices: [], words: false, fallback: null, isAnswerable: false });
    expect(message.text).toContain('Which channel should hold the notes?');
    expect(message.text).toContain('Which notes folder should I use?');
    expect(message.text).toContain('One message a day, easy to search later.');
    expect(message.text).toContain('Open the app to answer these questions.');
  });

  it('keeps a lone described question answerable with the description under its option', () => {
    const world = botWorld();
    const item = batchItem(world, [question(1, 'Which channel should hold the notes?', [opt('email', 'One message a day.'), opt('chat')])]);
    const message = chatMessage({ item, channel: 'telegram', notice: 'N', change: noChange });
    expect(message.isAnswerable).toBe(true);
    expect(message.choices).toEqual(['email', 'chat']);
    expect(message.text).toContain('One message a day.');
  });

  it('shows every question in a desktop notice body', async () => {
    const world = botWorld();
    const { senders } = stubSender(() => ({ outcome: 'attempted', evidence: null }));
    writeBot(world, 'batch-notice', bot('batch-notice', '{targets: [desktop]}'));
    const outcome = await runBot(world.input('batch-notice', { senders }));
    expect(outcome.kind).toBe('completed');
    const item = batchItem(world, [
      question(1, 'Which channel should hold the notes?', [opt('email', 'One message a day.')]),
      question(2, 'Which notes folder should I use?', null),
    ]);
    const message = deliveryMessage(recordOf(world, outcome.runId), item, world.stateRoot, world.env);
    expect(message.body).toContain(`Needs-you item ${item.id}: Which channel should hold the notes?`);
    expect(message.body).toContain('Which notes folder should I use?');
  }, 60_000);

  /** Queue one telegram delivery for a batch item and deliver it, returning the record row the pass wrote. */
  async function withheld(world: BotWorld, questions: ParkedQuestion[]): Promise<string> {
    const { messages, senders } = stubSender(() => ({ outcome: 'attempted', evidence: null }));
    writeBot(world, 'batch-notice', bot('batch-notice', '{targets: [desktop]}'));
    const outcome = await runBot(world.input('batch-notice', { senders }));
    expect(outcome.kind).toBe('completed');
    const runId = outcome.runId as string;
    expect(messages).toHaveLength(1);
    const item = batchItem(world, questions);
    const queued = { ...recordOf(world, runId), delivery: [{ channel: 'telegram', target: 'telegram:81234567', state: 'queued' as const, evidence: null, itemId: item.id }] };
    expect(writeRunRecord(world.stateRoot, queued).ok).toBe(true);
    const pass = deliverRecord({ stateRoot: world.stateRoot, identity: IDENTITY, runId, senders, env: world.env, platform: 'darwin' });
    expect(pass).toMatchObject({ ok: true, value: { sends: 0 } });
    expect(messages).toHaveLength(1);
    expect(readQueueEntry(world.stateRoot, IDENTITY, noticeKey(runId, 'telegram')).ok).toBe(false);
    const entry = recordOf(world, runId).delivery[0];
    expect(entry?.state).toBe('not-attempted');
    return entry?.evidence ?? '';
  }

  it('withholds the whole prompt for a token shape in the second question', async () => {
    const evidence = await withheld(botWorld(), [
      question(1, 'Which channel should hold the notes?', [opt('email')]),
      question(2, `Use ${['ghp', '_', 'A'.repeat(36)].join('')} for the notes?`, null),
    ]);
    expect(evidence).toContain('withheld: the message holds a literal of prefix ghp_');
  }, 60_000);

  it('withholds the whole prompt for a stored value in an option of the second question', async () => {
    const evidence = await withheld(botWorld({ BATCH_STORED_SECRET: 'batch-stored-value-9xq7w2' }), [
      question(1, 'Which channel should hold the notes?', [opt('email')]),
      question(2, 'Which notes folder should I use?', [opt('batch-stored-value-9xq7w2')]),
    ]);
    expect(evidence).toContain('withheld: the message holds a literal of key BATCH_STORED_SECRET');
  }, 60_000);

  it('withholds the whole prompt for a stored value broken over both questions', async () => {
    const stored = 'batch-stored-value-9xq7w2';
    const evidence = await withheld(botWorld({ BATCH_STORED_SECRET: stored }), [
      question(1, `Which channel should hold the notes? ${stored.slice(0, 12)}`, [opt('email')]),
      question(2, `${stored.slice(12)} is the notes folder?`, null),
    ]);
    expect(evidence).toContain('withheld: the message holds a literal of key BATCH_STORED_SECRET');
  }, 60_000);
});

describe('a resumed chat run', () => {
  it('answers the chat that asked, and appends nothing to a conversation reset while it was parked', async () => {
    const world = botWorld();
    writeBot(world, 'chat-ask', bot('chat-ask', '{targets: [desktop:team]}', 'STUB:decide=Merge the fix branch or open a PR?\nSTUB:option=merge\n'));
    const file = conversationFile(world.stateRoot, IDENTITY, 'chat-parked');
    if (!file.ok) throw new Error(file.reason);
    const asked = appendMessage(file.value, humanMessage({ id: 'telegram:update:500', conversationId: 'chat-parked', botId: 'chat-ask', text: '@chat-ask ship it?', by: 'ada' }));
    if (!asked.ok) throw new Error(asked.reason);
    const queued = enqueueFromCheckout(world.checkoutRoot, { workflowId: 'chat-ask', source: CHAT_SOURCE, eventId: 'telegram:update:500', prompt: 'SEND-TIME', delivery: 'telegram:42', conversationId: 'chat-parked' }, world.env);
    if (!queued.ok) throw new Error(queued.reason);
    const parked = await drain(world);
    if (!parked.ok) throw new Error(parked.reason);
    const item = listNeedsYouItems(world.stateRoot, IDENTITY).items[0]?.item;
    if (item === undefined) throw new Error('the chat run did not park');

    const answered = answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'merge', env: world.env, surface: 'terminal' });
    if (!answered.ok) throw new Error(answered.reason);
    const resume = JSON.parse(readFileSync(join(queuePaths(world.stateRoot, IDENTITY).inbox, `${answered.value.requestId}.json`), 'utf8')) as Record<string, unknown>;
    expect(resume.delivery).toBe('telegram:42');

    const removed = removeConversation(world.stateRoot, IDENTITY, 'chat-parked');
    if (!removed.ok) throw new Error(removed.reason);
    const resumed = await drain(world);
    if (!resumed.ok) throw new Error(resumed.reason);
    expect(existsSync(file.value)).toBe(false);
    const runId = resumed.value.lines[0]?.runId ?? null;
    expect(recordOf(world, runId).delivery.map((entry) => entry.target)).toEqual(['telegram:42']);
  }, 120_000);
});
describe('quiet hours and a repeat window', () => {
  const INSIDE = new Date('2026-12-30T23:30:00.000Z');
  const END = new Date('2026-12-31T07:00:00.000Z');
  const QUIET: QuietHours = { from: '22:00', to: '07:00', timeZone: 'UTC' };

  const settings = (quietHours?: QuietHours, repeatWindowMs?: number): Delivery => ({
    mode: 'targets',
    targets: ['desktop'],
    onFailure: null,
    quietHours,
    repeatWindowMs,
  });

  /** A hand-written record with one queued desktop entry. No real run is the thing to prove here. */
  function queuedRecord(world: BotWorld, botId: string, runId: string, exit: RunExit = completed, entry: Partial<DeliveryEntry> = {}): RunRecord {
    const record: RunRecord = {
      schemaVersion: 1,
      identity: { repository: IDENTITY, repositoryPath: world.checkoutRoot, botId, runId, definitionDigest: 'digest' },
      request: { requestId: null, leaseNonce: null, resultEventId: null, firedSlot: null, resumedItemId: null },
      dispatch: { source: 'manual', scheduledAt: null, dispatchedAt: '2026-12-30T23:00:00.000Z', latenessSeconds: null, latenessClass: null, skippedSlots: null },
      budget: { declared: { maxIterations: 1, maxDurationMinutes: 5, timeoutSeconds: 60 }, measured: { iterations: 1, elapsedMinutes: 0.1, costUsd: null, costSource: null } },
      posture: { isolation: 'shared', sandbox: 'read-only', executorKind: 'cli-codex', model: null, apps: [] },
      exit,
      evidence: { runFolder: join(world.skilledTree, '.skilled', 'skills', '.state', runId), ledgerDir: null, receiptDir: null, observabilityStream: null, worktreePath: null, branch: null },
      delivery: [{ channel: 'desktop', target: 'desktop', state: 'queued', evidence: null, ...entry }],
    };
    const written = writeRunRecord(world.stateRoot, record);
    if (!written.ok) throw new Error(`${written.reason}${written.detail === undefined ? '' : ` (${written.detail})`}`);
    return record;
  }

  function pass(world: BotWorld, runId: string, delivery: Delivery, now: Date, senders: DeliverySenders, replyTarget: string | null = null) {
    const outcome = deliverRecord({
      stateRoot: world.stateRoot,
      identity: IDENTITY,
      runId,
      senders,
      env: world.env,
      checkoutRoot: world.checkoutRoot,
      platform: 'darwin',
      delivery,
      replyTarget,
      now,
    });
    if (!outcome.ok) throw new Error(outcome.reason);
    return outcome.value;
  }

  function release(world: BotWorld, now: Date, senders: DeliverySenders): void {
    releaseHeldNotices({
      stateRoot: world.stateRoot,
      identity: IDENTITY,
      checkoutRoot: world.checkoutRoot,
      senders,
      env: world.env,
      platform: 'darwin',
      now,
    });
  }

  function holdFiles(world: BotWorld): string[] {
    const folder = deliveryHoldFolder(world.stateRoot, IDENTITY);
    return existsSync(folder) ? readdirSync(folder).sort() : [];
  }

  function recentPath(world: BotWorld, botId: string): string {
    return deliveryRecentFile(world.stateRoot, IDENTITY, botId);
  }

  it('holds a completed notice inside the window and releases it once after a sleep past the window', () => {
    const world = botWorld();
    const stub = stubSender(() => ({ outcome: 'attempted', evidence: 'stub' }));
    writeBot(world, 'quiet-bot', bot('quiet-bot', '{targets: [desktop], quietHours: {from: "22:00", to: "07:00", timeZone: UTC}, repeatWindow: 2h}'));
    queuedRecord(world, 'quiet-bot', 'run-quiet-1');

    const held = pass(world, 'run-quiet-1', settings(QUIET, 7_200_000), INSIDE, stub.senders);
    expect(held.held).toBe(true);
    expect(held.sends).toBe(0);
    expect(stub.messages).toHaveLength(0);
    expect(recordOf(world, 'run-quiet-1').delivery).toEqual([{ channel: 'desktop', target: 'desktop', state: 'queued', evidence: null }]);
    expect(readdirSync(deliveryClaimFolder(world.stateRoot, IDENTITY)).filter((name) => name.endsWith('.json'))).toEqual([]);
    expect(existsSync(recentPath(world, 'quiet-bot'))).toBe(false);
    // The marker is named by the run id, holds no settings and is owner-only.
    expect(holdFiles(world)).toEqual(['run-quiet-1']);
    const marker = join(deliveryHoldFolder(world.stateRoot, IDENTITY), 'run-quiet-1');
    expect(statSync(marker).mode & 0o777).toBe(0o600);
    expect(JSON.parse(readFileSync(marker, 'utf8'))).toEqual({});

    // A pass still inside the window holds it again.
    release(world, INSIDE, stub.senders);
    expect(stub.messages).toHaveLength(0);
    expect(holdFiles(world)).toEqual(['run-quiet-1']);

    // A sleep past the whole window: the first pass after it sends once and removes the marker.
    release(world, new Date('2027-01-02T12:00:00.000Z'), stub.senders);
    expect(stub.messages).toHaveLength(1);
    expect(holdFiles(world)).toEqual([]);
    expect(recordOf(world, 'run-quiet-1').delivery[0]?.state).toBe('attempted');
    release(world, new Date('2027-01-02T13:00:00.000Z'), stub.senders);
    expect(stub.messages).toHaveLength(1);
  });

  it('reads the window on the wall clock: midnight, a named zone, the host zone, daylight saving and the end minute', () => {
    const at = (quiet: QuietHours, iso: string) => insideQuietHours(quiet, new Date(iso));
    const night: QuietHours = { from: '22:00', to: '07:00', timeZone: 'UTC' };
    expect(at(night, '2026-12-30T21:59:00.000Z')).toBe(false);
    expect(at(night, '2026-12-30T22:00:00.000Z')).toBe(true);
    expect(at(night, '2026-12-31T06:59:00.000Z')).toBe(true);
    expect(at(night, '2026-12-31T07:00:00.000Z')).toBe(false);
    expect(at(night, '2026-12-31T12:00:00.000Z')).toBe(false);
    // A named zone reads its own wall clock, here UTC+1 in winter.
    const amsterdam: QuietHours = { from: '22:00', to: '07:00', timeZone: 'Europe/Amsterdam' };
    expect(at(amsterdam, '2026-12-31T05:59:00.000Z')).toBe(true);
    expect(at(amsterdam, '2026-12-31T06:00:00.000Z')).toBe(false);
    // No named zone reads the host zone.
    const previous = process.env.TZ;
    process.env.TZ = 'America/New_York';
    try {
      const host: QuietHours = { from: '22:00', to: '07:00' };
      expect(at(host, '2026-12-31T02:59:00.000Z')).toBe(false);
      expect(at(host, '2026-12-31T03:00:00.000Z')).toBe(true);
      expect(at(host, '2026-12-31T11:59:00.000Z')).toBe(true);
      expect(at(host, '2026-12-31T12:00:00.000Z')).toBe(false);
    } finally {
      if (previous === undefined) delete process.env.TZ;
      else process.env.TZ = previous;
    }
    // A daylight-saving jump follows the zone clock, here 02:00 to 03:00 on 2026-03-08 in New York.
    const dst: QuietHours = { from: '01:00', to: '03:00', timeZone: 'America/New_York' };
    expect(at(dst, '2026-03-08T06:30:00.000Z')).toBe(true);
    expect(at(dst, '2026-03-08T06:59:00.000Z')).toBe(true);
    expect(at(dst, '2026-03-08T07:00:00.000Z')).toBe(false);
    expect(at(dst, '2026-03-08T07:30:00.000Z')).toBe(false);
  });

  it('lets a failure, a question, an approval and a reply pass both windows', () => {
    const world = botWorld();
    const stub = stubSender(() => ({ outcome: 'attempted', evidence: 'stub' }));
    const delivery = settings(QUIET, 7_200_000);
    writeBot(world, 'pass-bot', bot('pass-bot', '{targets: [desktop], quietHours: {from: "22:00", to: "07:00", timeZone: UTC}, repeatWindow: 2h}'));

    queuedRecord(world, 'pass-bot', 'run-failed', failed);
    const question = writeItem(world, 'pass-bot', { question: 'Choose the next step?' });
    queuedRecord(world, 'pass-bot', 'run-question', { reason: 'awaiting-decision', class: 'operator', needsYouItemId: question.id, refusal: null }, { itemId: question.id });
    const approval = writeItem(world, 'pass-bot', { question: 'Publish the build?' });
    approval.options = ['YES', 'NO'];
    approval.asks = 'approval';
    const saved = writeNeedsYouItem(world.stateRoot, approval);
    expect(saved.ok).toBe(true);
    queuedRecord(world, 'pass-bot', 'run-approval', { reason: 'awaiting-decision', class: 'operator', needsYouItemId: approval.id, refusal: null }, { itemId: approval.id });
    queuedRecord(world, 'pass-bot', 'run-reply', completed, { target: 'desktop:asked' });

    pass(world, 'run-failed', delivery, INSIDE, stub.senders);
    pass(world, 'run-question', delivery, INSIDE, stub.senders);
    pass(world, 'run-approval', delivery, INSIDE, stub.senders);
    const replied = pass(world, 'run-reply', delivery, INSIDE, stub.senders, 'desktop:asked');

    expect(replied.held).toBeUndefined();
    expect(stub.messages).toHaveLength(4);
    expect(stub.messages[1]?.body).toContain('Choose the next step?');
    expect(stub.messages[2]?.body).toContain('Publish the build?');
    expect(holdFiles(world)).toEqual([]);
    expect(existsSync(recentPath(world, 'pass-bot'))).toBe(false);
    for (const runId of ['run-failed', 'run-question', 'run-approval', 'run-reply']) {
      expect(recordOf(world, runId).delivery[0]?.state).toBe('attempted');
    }
  });

  it('sends same news once when the kept-worktree line differs', () => {
    const world = botWorld();
    const stub = stubSender(() => ({ outcome: 'attempted', evidence: 'stub' }));
    const delivery = settings(undefined, 7_200_000);
    queuedRecord(world, 'same-bot', 'run-same-1');
    const later = queuedRecord(world, 'same-bot', 'run-same-2');
    later.dispatch.dispatchedAt = '2026-12-30T23:05:00.000Z';
    later.evidence = {
      ...later.evidence,
      worktreePath: '/tmp/kept-worktree',
      branch: 'feature',
      worktree: { postureSource: 'repository-default', baseCommit: null, links: [], createdDirs: [], setupMs: null, disposition: 'kept', keptReason: 'dirty', detail: null },
    };
    const written = writeRunRecord(world.stateRoot, later);
    expect(written.ok).toBe(true);

    pass(world, 'run-same-1', delivery, INSIDE, stub.senders);
    const duplicate = pass(world, 'run-same-2', delivery, new Date('2026-12-30T23:45:00.000Z'), stub.senders);
    expect(stub.messages).toHaveLength(1);
    expect(duplicate.record.delivery).toEqual([{ channel: 'desktop', target: 'desktop', state: 'not-attempted', evidence: 'repeat-window' }]);
    const recent = JSON.parse(readFileSync(recentPath(world, 'same-bot'), 'utf8')) as { notices: unknown[] };
    expect(recent.notices).toHaveLength(1);
    expect(statSync(recentPath(world, 'same-bot')).mode & 0o777).toBe(0o600);
  });

  it('sends different news twice inside the repeat window', () => {
    const world = botWorld();
    const stub = stubSender(() => ({ outcome: 'attempted', evidence: 'stub' }));
    const delivery = settings(undefined, 7_200_000);
    queuedRecord(world, 'news-bot', 'run-news-1');
    queuedRecord(world, 'news-bot', 'run-news-2', { reason: 'step-limit', class: null, needsYouItemId: null, refusal: null });

    pass(world, 'run-news-1', delivery, INSIDE, stub.senders);
    const second = pass(world, 'run-news-2', delivery, new Date('2026-12-30T23:45:00.000Z'), stub.senders);
    expect(stub.messages).toHaveLength(2);
    expect(second.record.delivery[0]?.state).toBe('attempted');
  });

  it('writes the recent file only after the sender returns', () => {
    const world = botWorld();
    const delivery = settings(undefined, 7_200_000);
    for (const runId of ['run-order-1', 'run-order-2', 'run-order-3']) queuedRecord(world, 'order-bot', runId);
    let calls = 0;
    const recentExistedAtSend: boolean[] = [];
    const senders: DeliverySenders = {
      desktop: () => {
        calls += 1;
        recentExistedAtSend.push(existsSync(recentPath(world, 'order-bot')));
        if (calls === 1) throw new Error('stop before send');
        return { outcome: 'attempted', evidence: 'stub' };
      },
    };
    const stopped = pass(world, 'run-order-1', delivery, INSIDE, senders);
    expect(stopped.record.delivery[0]?.state).toBe('unknown');
    expect(existsSync(recentPath(world, 'order-bot'))).toBe(false);
    pass(world, 'run-order-2', delivery, new Date('2026-12-30T23:31:00.000Z'), senders);
    expect(recentExistedAtSend).toEqual([false, false]);
    const duplicate = pass(world, 'run-order-3', delivery, new Date('2026-12-30T23:32:00.000Z'), senders);
    expect(duplicate.record.delivery[0]?.evidence).toBe('repeat-window');
    expect(calls).toBe(2);
  });

  it('releases a good hold beside bad ones and clears the orphans', () => {
    const world = botWorld();
    const stub = stubSender(() => ({ outcome: 'attempted', evidence: 'stub' }));
    const windowed = '{targets: [desktop], quietHours: {from: "22:00", to: "07:00", timeZone: UTC}}';
    // A good hold whose window has ended by the release pass.
    writeBot(world, 'good-bot', bot('good-bot', windowed));
    queuedRecord(world, 'good-bot', 'run-good');
    pass(world, 'run-good', settings(QUIET), INSIDE, stub.senders);
    // A hold whose run record is gone by the release pass.
    writeBot(world, 'gone-bot', bot('gone-bot', windowed));
    queuedRecord(world, 'gone-bot', 'run-gone');
    pass(world, 'run-gone', settings(QUIET), INSIDE, stub.senders);
    rmSync(recordFile(world.stateRoot, IDENTITY, 'run-gone'));
    // A hold whose bot's BOT.md is gone by the release pass.
    writeBot(world, 'ghost-bot', bot('ghost-bot', windowed));
    queuedRecord(world, 'ghost-bot', 'run-ghost');
    pass(world, 'run-ghost', settings(QUIET), INSIDE, stub.senders);
    rmSync(join(world.checkoutRoot, 'bots', 'ghost-bot', 'BOT.md'));
    // A hold whose BOT.md no longer parses by the release pass.
    writeBot(world, 'broken-bot', bot('broken-bot', windowed));
    queuedRecord(world, 'broken-bot', 'run-broken');
    pass(world, 'run-broken', settings(QUIET), INSIDE, stub.senders);
    writeBot(world, 'broken-bot', 'this is not a definition\n');
    // A file whose name is no safe segment.
    writeFileSync(join(deliveryHoldFolder(world.stateRoot, IDENTITY), '.peek'), '{}\n');
    expect(holdFiles(world)).toEqual(['.peek', 'run-broken', 'run-ghost', 'run-gone', 'run-good']);

    expect(() => release(world, END, stub.senders)).not.toThrow();
    // The good hold sends and loses its marker.
    expect(recordOf(world, 'run-good').delivery[0]?.state).toBe('attempted');
    // The gone record loses its marker and sends nothing.
    // The gone BOT.md has no window in force, so its notice sends and loses its marker.
    expect(recordOf(world, 'run-ghost').delivery[0]?.state).toBe('attempted');
    // The BOT.md that does not parse keeps its marker and its notice waits.
    expect(recordOf(world, 'run-broken').delivery[0]?.state).toBe('queued');
    // The unsafe name is skipped and stays.
    expect(holdFiles(world)).toEqual(['.peek', 'run-broken']);
    expect(stub.messages).toHaveLength(2);
  });

  it('releases a claimed notice once when another pass starts inside the sender', () => {
    const world = botWorld();
    writeBot(world, 'race-bot', bot('race-bot', '{targets: [desktop], quietHours: {from: "22:00", to: "07:00", timeZone: UTC}, repeatWindow: 2h}'));
    queuedRecord(world, 'race-bot', 'run-race');
    const outer = stubSender(() => ({ outcome: 'attempted', evidence: 'outer' }));
    pass(world, 'run-race', settings(QUIET, 7_200_000), INSIDE, outer.senders);
    expect(holdFiles(world)).toEqual(['run-race']);

    let innerCalls = 0;
    const senders: DeliverySenders = {
      desktop: (message) => {
        outer.messages.push(message);
        release(world, END, {
          desktop: () => {
            innerCalls += 1;
            return { outcome: 'attempted', evidence: 'inner' };
          },
        });
        expect(holdFiles(world)).toEqual(['run-race']);
        expect(recordOf(world, 'run-race').delivery[0]?.state).toBe('claimed');
        return { outcome: 'attempted', evidence: 'outer' };
      },
    };
    release(world, END, senders);
    expect(innerCalls).toBe(0);
    expect(outer.messages).toHaveLength(1);
    expect(holdFiles(world)).toEqual([]);
    expect(recordOf(world, 'run-race').delivery[0]?.state).toBe('attempted');
  });

  it('runs a bot with both keys through runBot: held, released by the next run, and a different answer reads repeat-window', async () => {
    const world = botWorld();
    const stub = stubSender(() => ({ outcome: 'attempted', evidence: 'stub' }));
    const hm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    const now = Date.now();
    const from = hm(new Date(now - 5 * 60_000));
    const to = hm(new Date(now + 5 * 60_000));
    writeBot(world, 'wired-bot', bot('wired-bot', `{targets: [desktop], quietHours: {from: "${from}", to: "${to}"}, repeatWindow: 24h}`, 'STUB:say=first answer\n'));

    const first = await runBot(world.input('wired-bot', { senders: stub.senders }));
    if (first.kind !== 'completed' || first.runId === null) throw new Error('the first stub run did not complete');
    expect(stub.messages).toHaveLength(0);
    expect(recordOf(world, first.runId).delivery[0]).toEqual({ channel: 'desktop', target: 'desktop', state: 'queued', evidence: null });
    expect(holdFiles(world)).toEqual([first.runId]);

    // The window is gone from the definition, so this run's release pass sends the held notice first.
    writeBot(world, 'wired-bot', bot('wired-bot', '{targets: [desktop], repeatWindow: 24h}', 'STUB:say=second answer\n'));
    const second = await runBot(world.input('wired-bot', { senders: stub.senders }));
    if (second.kind !== 'completed' || second.runId === null) throw new Error('the second stub run did not complete');

    expect(stub.messages).toHaveLength(1);
    expect(stub.messages[0]?.body).not.toContain('first answer');
    expect(stub.messages[0]?.body).not.toContain('second answer');
    expect(recordOf(world, first.runId).delivery[0]?.state).toBe('attempted');
    expect(holdFiles(world)).toEqual([]);
    expect(recordOf(world, second.runId).delivery[0]).toEqual({ channel: 'desktop', target: 'desktop', state: 'not-attempted', evidence: 'repeat-window' });
    const recent = JSON.parse(readFileSync(recentPath(world, 'wired-bot'), 'utf8')) as { notices: unknown[] };
    expect(recent.notices).toHaveLength(1);
  }, 120_000);
});
