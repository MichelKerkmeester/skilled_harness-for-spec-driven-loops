// ───────────────────────────────────────────────────────────────────
// MODULE: Channel Approval Tests
// ───────────────────────────────────────────────────────────────────
//
// Every test here drives the approval index and the reply grammar against a
// temp state root and a fake transport, so no test opens a socket and no test
// reads the operator's own state. A prompt is written the way a drain writes
// it, and a press or a typed line is answered the way a chat answers it, so
// the file on disk is the only thing a restart carries.

import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Readable } from 'node:stream';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { answerItem } from '../lib/answer.js';
import { approvalText } from '../lib/approval-text.js';
import {
  actionIdFor,
  answerFromChat,
  approvalQuestionOf,
  approvalsFile,
  BATCH_CHAT_REPLY,
  chatAsk,
  clashOf,
  countNotApprover,
  chatOnlyNotifies,
  escalatePrompts,
  issueAnswerToken,
  kindShownOf,
  mayHoldPrompt,
  NOT_APPROVER_REPLY_COOLDOWN_MS,
  notApproverReply,
  queueAnsweredPromptEdits,
  queuePromptEdit,
  readApprovalIndex,
  removePromptEntry,
  replyAmbiguous,
  replyPathState,
  verifyAnswerToken,
  writeEscalation,
  writePromptEntry,
} from '../lib/channel-approval.js';
import { rosterAdd } from '../lib/channel-link.js';
import { linkNtfyReplyTopic } from '../lib/channel-ntfy.js';
import { drainQueue, enqueueChannel, listQueueEntries, noticeKey, promptEditKey, promptForm, queueEntryFile, readQueueEntry, sweepChannelState } from '../lib/channel-queue.js';
import { createTerminalTransport } from '../lib/channel-terminal.js';
import { drawnButtonLabels, promptOpenElsewhereReply, REPLIES, writeChannelConfig, yesNotTakenReply } from '../lib/channel.js';
import { needsYouExpiry, prepareApprovalItem, readNeedsYouItem, writeNeedsYouItem } from '../lib/needs-you.js';
import { newRunId } from '../lib/runner.js';
import { forgetSecret } from '../lib/secrets.js';
import { ensureChannelState, needsYouFile, writeStateFile } from '../lib/state-root.js';
import { fakeTransport } from './channel-support.js';
import { entries, queueOf } from './queue-support.js';
import { approveBots, botWorld, IDENTITY } from './runner-support.js';
import { cleanupTemp } from './support.js';

import type { ApprovalPrompt, ChannelAnswerFn, ChatAnswerOutcome, EscalationTarget } from '../lib/channel-approval.js';
import type { DrainHooks } from '../lib/channel-queue.js';
import type { ChannelConversation, ChannelName, ChannelTier } from '../lib/channel.js';
import type { NeedsYouGrant, NeedsYouItem } from '../lib/needs-you.js';
import type { BotWorld } from './runner-support.js';

// The listing is wrapped, never replaced, so a test can count how often a pass reads the whole queue.
vi.mock('../lib/channel-queue.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/channel-queue.js')>();
  return { ...actual, listQueueEntries: vi.fn(actual.listQueueEntries) };
});

afterEach(cleanupTemp);

// ───────────────────────────────────────────────────────────────────
// 1. HELPERS
// ───────────────────────────────────────────────────────────────────

/** A temp world whose roster names ada as an owner, so a chat answer is an approver's. */
function world(): BotWorld {
  const made = botWorld();
  approveBots(made);
  expect(rosterAdd(made.stateRoot, IDENTITY, 'ada', 'owner').ok).toBe(true);
  return made;
}

/** One open question that asks for an answer, written straight to the state root. Without options a plain yes settles it, unless a test asks for more. */
function item(made: BotWorld, options: string[] | null, more: Partial<NeedsYouItem> = {}): NeedsYouItem {
  const created = new Date();
  const id = newRunId(created);
  const written: NeedsYouItem = {
    id,
    runId: id,
    botId: 'manual-ok',
    identity: IDENTITY,
    question: options === null ? 'Go on with the rest?' : 'Which channel?',
    options,
    asks: 'answer',
    createdAt: created.toISOString(),
    expiresAt: needsYouExpiry(created, 7),
    evidence: [],
    prompt: 'The parked prompt.',
    specFolder: null,
    answer: null,
    resumeRequestId: null,
    ...more,
  };
  const stored = writeNeedsYouItem(made.stateRoot, written);
  if (!stored.ok) throw new Error(stored.reason);
  return written;
}

/** The answer seam a chat press calls, with a counter so a test can prove nothing was answered. */
function answerer(made: BotWorld): { fn: ChannelAnswerFn; calls: { count: number } } {
  const calls = { count: 0 };
  const fn: ChannelAnswerFn = (a) => {
    calls.count += 1;
    return answerItem({
      checkoutRoot: made.checkoutRoot,
      itemId: a.itemId,
      text: a.text,
      env: made.env,
      surface: 'channel',
      actor: 'ada',
    });
  };
  return { fn, calls };
}

/** Write the index entry of one prompt, as a drain that wrote the index and stopped would leave it. */
function prompt(made: BotWorld, itemId: string, channel: ChannelName, conversation: string, now?: Date): ApprovalPrompt {
  const written = writePromptEntry({ stateRoot: made.stateRoot, identity: IDENTITY, itemId, channel, conversation, now });
  if (!written.ok) throw new Error(written.reason);
  return written.value;
}

/** The fields one chat answer names, with the rest pinned by ask. */
interface AskFields {
  channel: ChannelName;
  conversation: ChannelConversation;
  answer: ChannelAnswerFn;
  text?: string;
  actionId?: string | null;
  delivered?: (itemId: string) => boolean;
  tier?: ChannelTier;
  now?: Date;
}

/** One chat answer, with a delivered direct chat and an empty typed line unless a test says otherwise. */
function ask(made: BotWorld, fields: AskFields): ChatAnswerOutcome {
  const result = answerFromChat({
    stateRoot: made.stateRoot,
    identity: IDENTITY,
    actor: 'ada',
    delivered: () => true,
    text: '',
    actionId: null,
    ...fields,
  });
  if (!result.ok) throw new Error(result.reason);
  return result.value;
}

/** An instant without its milliseconds, as a reply prints it. */
function short(iso: string): string {
  return iso.replace(/\.\d{3}Z$/, 'Z');
}

// ───────────────────────────────────────────────────────────────────
// 2. TESTS
// ───────────────────────────────────────────────────────────────────

describe('bots channel approval', () => {
  it('resolves a press after a restart', async () => {
    const made = world();
    const i = item(made, ['merge', 'open a PR']);
    const queued = enqueueChannel({
      stateRoot: made.stateRoot,
      identity: IDENTITY,
      key: noticeKey(i.id, 'telegram'),
      channel: 'telegram',
      conversationId: '81234567',
      text: 'prompt',
      itemId: i.id,
      runId: i.id,
    });
    expect(queued.ok).toBe(true);

    const fake = fakeTransport();
    await drainQueue({
      stateRoot: made.stateRoot,
      identity: IDENTITY,
      transports: { telegram: fake },
      hooks: {
        beforeSend: (e) => {
          const w = writePromptEntry({ stateRoot: made.stateRoot, identity: IDENTITY, itemId: e.itemId as string, channel: e.channel, conversation: e.conversationId });
          return w.ok ? { ok: true, value: { choices: w.value.choices } } : w;
        },
      },
    });

    const sends = fake.calls.filter((call) => call.op === 'send');
    expect(sends).toHaveLength(1);
    expect(sends[0].intent).toMatchObject({ kind: 'buttons', choices: ['merge', 'open a PR'] });

    // The restart: nothing in memory is reused, only the file.
    const file = JSON.parse(readFileSync(approvalsFile(made.stateRoot, IDENTITY), 'utf8')) as {
      prompts: Record<string, { channel: string; conversation: string }>;
    };
    expect(file.prompts[i.id]).toMatchObject({ channel: 'telegram', conversation: '81234567' });

    const a = answerer(made);
    const answered = ask(made, {
      channel: 'telegram',
      conversation: { id: '81234567', isGroup: false },
      actionId: actionIdFor(i.id, 2),
      answer: a.fn,
    });
    expect(answered).toMatchObject({
      kind: 'reply',
      text: REPLIES.M07({ choice: '2', itemId: i.id, actor: 'ada' }),
      reason: null,
    });

    const stored = readNeedsYouItem(made.stateRoot, IDENTITY, i.id);
    if (!stored.ok) throw new Error(stored.reason);
    expect(stored.value.answer?.text).toBe('open a PR');

    expect(entries(queueOf(made).inbox)).toHaveLength(1);

    const after = readApprovalIndex(made.stateRoot, IDENTITY);
    if (!after.ok) throw new Error(after.reason);
    expect(after.value.index.prompts[i.id]).toBeUndefined();
  });

  it('refuses a press after expiresAt', () => {
    const made = world();
    const i = item(made, ['merge', 'open a PR']);
    prompt(made, i.id, 'telegram', '81234567');
    const later = new Date(Date.parse(i.expiresAt) + 1000);

    const a = answerer(made);
    const answered = ask(made, {
      channel: 'telegram',
      conversation: { id: '81234567', isGroup: false },
      actionId: actionIdFor(i.id, 1),
      answer: a.fn,
      now: later,
    });
    expect(answered).toMatchObject({
      kind: 'reply',
      reason: 'item-expired',
      text: REPLIES.M15({ itemId: i.id, instant: short(i.expiresAt) }),
    });
    expect(a.calls.count).toBe(0);

    const after = readApprovalIndex(made.stateRoot, IDENTITY, later);
    if (!after.ok) throw new Error(after.reason);
    expect(after.value.index.prompts[i.id]).toBeUndefined();
  });

  it('refuses a press from a group', () => {
    const made = world();
    const i = item(made, ['merge', 'open a PR']);
    prompt(made, i.id, 'telegram', '81234567');

    const a = answerer(made);
    const answered = ask(made, {
      channel: 'telegram',
      conversation: { id: '81234567', isGroup: true },
      actionId: actionIdFor(i.id, 1),
      answer: a.fn,
    });
    expect(answered).toMatchObject({ kind: 'reply', reason: 'channel-group-approval', text: REPLIES.M16() });
    expect(a.calls.count).toBe(0);

    const after = readApprovalIndex(made.stateRoot, IDENTITY);
    if (!after.ok) throw new Error(after.reason);
    expect(after.value.index.prompts[i.id]).toBeDefined();
  });

  it('falls through to answerItem when the item has no entry', () => {
    const made = world();
    const i = item(made, ['merge', 'open a PR']);
    const host = answerItem({
      checkoutRoot: made.checkoutRoot,
      itemId: i.id,
      text: 'open a PR',
      env: made.env,
      surface: 'terminal',
      actor: 'ada',
    });
    expect(host.ok).toBe(true);
    expect(entries(queueOf(made).inbox)).toHaveLength(1);

    const a = answerer(made);
    const same = ask(made, {
      channel: 'telegram',
      conversation: { id: '81234567', isGroup: false },
      actionId: actionIdFor(i.id, 2),
      answer: a.fn,
    });
    expect(a.calls.count).toBe(1);
    expect(same).toMatchObject({ kind: 'reply', text: REPLIES.M08({ itemId: i.id }), reason: null });

    const answered = readNeedsYouItem(made.stateRoot, IDENTITY, i.id);
    if (!answered.ok) throw new Error(answered.reason);
    const answeredAt = answered.value.answer?.answeredAt ?? '';

    const other = ask(made, {
      channel: 'telegram',
      conversation: { id: '81234567', isGroup: false },
      actionId: actionIdFor(i.id, 1),
      answer: a.fn,
    });
    expect(other).toMatchObject({
      kind: 'reply',
      reason: 'item-answered-differently',
      text: REPLIES.M18({ itemId: i.id, instant: short(answeredAt) }),
    });

    expect(entries(queueOf(made).inbox)).toHaveLength(1);
  });

  it('applies the reply grammar', () => {
    const made = world();
    const a = answerer(made);
    const direct = { id: '81234567', isGroup: false };
    const tooHigh = REPLIES.M20({ highest: 2 });

    const i1 = item(made, ['merge', 'open a PR']);
    prompt(made, i1.id, 'signal', '81234567');

    expect(ask(made, { channel: 'signal', conversation: direct, answer: a.fn, text: 'hello' })).toEqual({ kind: 'chat' });

    expect(ask(made, { channel: 'signal', conversation: direct, answer: a.fn, text: '7' })).toMatchObject({ kind: 'reply', text: tooHigh });
    const held = readApprovalIndex(made.stateRoot, IDENTITY);
    if (!held.ok) throw new Error(held.reason);
    expect(held.value.index.prompts[i1.id]).toBeDefined();

    expect(ask(made, { channel: 'signal', conversation: direct, answer: a.fn, text: 'yes' })).toMatchObject({ kind: 'reply', text: tooHigh });
    expect(ask(made, { channel: 'signal', conversation: direct, answer: a.fn, text: 'Y' })).toMatchObject({ kind: 'reply', text: tooHigh });
    expect(ask(made, { channel: 'signal', conversation: direct, answer: a.fn, text: '2.' })).toEqual({ kind: 'chat' });

    expect(ask(made, { channel: 'signal', conversation: direct, answer: a.fn, text: ' 2 ' })).toMatchObject({
      kind: 'reply',
      text: REPLIES.M07({ choice: '2', itemId: i1.id, actor: 'ada' }),
    });
    const first = readNeedsYouItem(made.stateRoot, IDENTITY, i1.id);
    if (!first.ok) throw new Error(first.reason);
    expect(first.value.answer?.text).toBe('open a PR');

    const i2 = item(made, ['merge', 'open a PR']);
    prompt(made, i2.id, 'signal', '81234567');
    expect(ask(made, { channel: 'signal', conversation: direct, answer: a.fn, text: 'no' })).toMatchObject({
      kind: 'reply',
      text: REPLIES.M07({ choice: 'NO', itemId: i2.id, actor: 'ada' }),
    });
    const second = readNeedsYouItem(made.stateRoot, IDENTITY, i2.id);
    if (!second.ok) throw new Error(second.reason);
    expect(second.value.answer?.text).toBe('no');
    // The question asked for an answer, so a no is one and refuses nothing.
    expect(second.value.answer?.scope).toBe('once');

    const i3 = item(made, ['merge', 'open a PR']);
    prompt(made, i3.id, 'signal', '81234567');
    expect(ask(made, { channel: 'signal', conversation: direct, answer: a.fn, text: 'N' })).toMatchObject({
      kind: 'reply',
      text: REPLIES.M07({ choice: 'NO', itemId: i3.id, actor: 'ada' }),
    });
    const third = readNeedsYouItem(made.stateRoot, IDENTITY, i3.id);
    if (!third.ok) throw new Error(third.reason);
    expect(third.value.answer?.text).toBe('no');
    expect(third.value.answer?.scope).toBe('once');

    const i4 = item(made, null);
    prompt(made, i4.id, 'signal', '81234567');
    expect(ask(made, { channel: 'signal', conversation: direct, answer: a.fn, text: 'Y' })).toMatchObject({
      kind: 'reply',
      text: REPLIES.M07({ choice: 'YES', itemId: i4.id, actor: 'ada' }),
    });
    const fourth = readNeedsYouItem(made.stateRoot, IDENTITY, i4.id);
    if (!fourth.ok) throw new Error(fourth.reason);
    expect(fourth.value.answer?.text).toBe('yes');
    expect(fourth.value.answer?.scope).toBe('once');

    const long = 'a'.repeat(80);
    const i5 = item(made, ['email', long]);
    prompt(made, i5.id, 'slack', 'C0123ABCD');
    expect(ask(made, { channel: 'slack', conversation: { id: 'C0123ABCD', isGroup: false }, answer: a.fn, text: '2' })).toMatchObject({
      kind: 'reply',
      text: REPLIES.M07({ choice: '2', itemId: i5.id, actor: 'ada' }),
    });
    const fifth = readNeedsYouItem(made.stateRoot, IDENTITY, i5.id);
    if (!fifth.ok) throw new Error(fifth.reason);
    expect(fifth.value.answer?.text).toBe(long);

    const i6 = item(made, ['email', 'chat']);
    prompt(made, i6.id, 'slack', 'C0123ABCD');
    expect(ask(made, { channel: 'slack', conversation: { id: 'C0123ABCD', isGroup: false }, answer: a.fn, text: '2' })).toEqual({ kind: 'chat' });
    const sixth = readApprovalIndex(made.stateRoot, IDENTITY);
    if (!sixth.ok) throw new Error(sixth.reason);
    expect(sixth.value.index.prompts[i6.id]).toBeDefined();

    const i7 = item(made, ['email', 'chat']);
    prompt(made, i7.id, 'telegram', '81234567');
    expect(ask(made, { channel: 'telegram', conversation: direct, answer: a.fn, text: '2' })).toEqual({ kind: 'chat' });

    // An approval that carries a grant, so a NO is proved to stamp deny on the grant and not only on the answer.
    const i8 = item(made, null, { asks: 'approval' });
    const grant: NeedsYouGrant = {
      kind: 'post',
      action: 'Post the release notes?',
      rung: 'kind',
      scope: null,
      grantedBy: null,
      grantedAt: null,
    };
    const granted = writeNeedsYouItem(made.stateRoot, {
      ...i8,
      question: 'Post the release notes?',
      grants: grant,
    });
    if (!granted.ok) throw new Error(granted.reason);
    prompt(made, i8.id, 'signal', '81234567');
    expect(ask(made, { channel: 'signal', conversation: direct, answer: a.fn, text: 'N' })).toMatchObject({
      kind: 'reply',
      text: REPLIES.M07({ choice: 'NO', itemId: i8.id, actor: 'ada' }),
    });
    const eighth = readNeedsYouItem(made.stateRoot, IDENTITY, i8.id);
    if (!eighth.ok) throw new Error(eighth.reason);
    expect(eighth.value.answer?.scope).toBe('deny');
    expect(eighth.value.grants?.scope).toBe('deny');
    expect(eighth.value.grants?.grantedBy).toBe('ada');
    expect(eighth.value.grants?.grantedAt).toBe(eighth.value.answer?.answeredAt);
  });

  it('sends a Discord prompt of 26 choices as text and lets a typed reply answer it, while 25 still draw buttons', () => {
    const made = world();
    const a = answerer(made);
    const discordChat = { id: '1090000000000000001', isGroup: false };
    const many = Array.from({ length: 26 }, (_, at) => `option ${at + 1}`);

    // Discord refuses a sixth row of five buttons, so the 26th choice turns the whole prompt to text.
    expect(promptForm('discord', many)).toBe('text');
    expect(promptForm('discord', many.slice(0, 25))).toBe('buttons');

    const wide = item(made, many);
    prompt(made, wide.id, 'discord', discordChat.id);
    expect(ask(made, { channel: 'discord', conversation: discordChat, answer: a.fn, text: '26' })).toMatchObject({
      kind: 'reply',
      text: REPLIES.M07({ choice: '26', itemId: wide.id, actor: 'ada' }),
    });
    const answered = readNeedsYouItem(made.stateRoot, IDENTITY, wide.id);
    if (!answered.ok) throw new Error(answered.reason);
    expect(answered.value.answer?.text).toBe('option 26');

    // A prompt that went out as buttons takes a press, not a typed number.
    const narrow = item(made, many.slice(0, 25));
    prompt(made, narrow.id, 'discord', discordChat.id);
    expect(ask(made, { channel: 'discord', conversation: discordChat, answer: a.fn, text: '2' })).toEqual({ kind: 'chat' });
  });

  it('answers only a delivered prompt', async () => {
    const made = world();
    const a = answerer(made);
    const iq = item(made, ['merge', 'open a PR']);
    const id2 = item(made, ['merge', 'open a PR']);

    // The delivered prompt is queued first, so draining it alone leaves the other undelivered without overtaking it.
    const queuedAt = Date.now();
    for (const [offset, queued] of [id2, iq].entries()) {
      const enqueued = enqueueChannel({
        stateRoot: made.stateRoot,
        identity: IDENTITY,
        key: noticeKey(queued.id, 'signal'),
        channel: 'signal',
        conversationId: '81234567',
        text: 'prompt',
        itemId: queued.id,
        runId: queued.id,
        now: new Date(queuedAt + offset),
      });
      expect(enqueued.ok).toBe(true);
    }

    // A drain that wrote the index and stopped.
    prompt(made, iq.id, 'signal', '81234567');

    await drainQueue({
      stateRoot: made.stateRoot,
      identity: IDENTITY,
      transports: { signal: fakeTransport({ name: 'signal' }) },
      only: noticeKey(id2.id, 'signal'),
      hooks: {
        beforeSend: (e) => {
          const w = writePromptEntry({ stateRoot: made.stateRoot, identity: IDENTITY, itemId: e.itemId as string, channel: e.channel, conversation: e.conversationId });
          return w.ok ? { ok: true, value: { choices: w.value.choices } } : w;
        },
      },
    });

    const delivered = (itemId: string): boolean => {
      const e = readQueueEntry(made.stateRoot, IDENTITY, noticeKey(itemId, 'signal'));
      return e.ok && e.value.state === 'delivered';
    };

    const answered = ask(made, {
      channel: 'signal',
      conversation: { id: '81234567', isGroup: false },
      answer: a.fn,
      text: '1',
      delivered,
    });
    expect(answered).toMatchObject({
      kind: 'reply',
      text: REPLIES.M07({ choice: '1', itemId: id2.id, actor: 'ada' }),
    });

    const quiet = readNeedsYouItem(made.stateRoot, IDENTITY, iq.id);
    if (!quiet.ok) throw new Error(quiet.reason);
    expect(quiet.value.answer).toBeNull();

    const after = readApprovalIndex(made.stateRoot, IDENTITY);
    if (!after.ok) throw new Error(after.reason);
    expect(after.value.index.prompts[iq.id]).toBeDefined();
  });

  it('answers nothing when two delivered prompts are open', () => {
    const made = world();
    const a = answerer(made);
    const direct = { id: '81234567', isGroup: false };
    const ia = item(made, ['merge', 'open a PR']);
    const ib = item(made, ['merge', 'open a PR']);
    const t0 = new Date();
    prompt(made, ia.id, 'signal', '81234567', t0);
    prompt(made, ib.id, 'signal', '81234567', new Date(t0.getTime() + 1000));

    const ambiguous = replyAmbiguous([ia.id, ib.id]);
    expect(ambiguous).toBe(`Two prompts are open in this chat, ${ia.id} and ${ib.id}, so a bare reply answers neither. Answer on the host.`);

    for (const text of ['1', 'YES', 'no']) {
      expect(ask(made, { channel: 'signal', conversation: direct, answer: a.fn, text })).toMatchObject({
        kind: 'reply',
        reason: 'reply-ambiguous',
        text: ambiguous,
      });
    }
    expect(a.calls.count).toBe(0);

    const first = readNeedsYouItem(made.stateRoot, IDENTITY, ia.id);
    if (!first.ok) throw new Error(first.reason);
    expect(first.value.answer).toBeNull();

    const second = readNeedsYouItem(made.stateRoot, IDENTITY, ib.id);
    if (!second.ok) throw new Error(second.reason);
    expect(second.value.answer).toBeNull();

    expect(ask(made, { channel: 'signal', conversation: direct, answer: a.fn, text: 'hello' })).toEqual({ kind: 'chat' });
  });

  it('keeps the first chat a prompt reached', () => {
    const made = world();
    const i = item(made, ['merge', 'open a PR']);
    prompt(made, i.id, 'telegram', '81234567');
    prompt(made, i.id, 'signal', '99887766');

    const after = readApprovalIndex(made.stateRoot, IDENTITY);
    if (!after.ok) throw new Error(after.reason);
    expect(after.value.index.prompts[i.id]).toMatchObject({ channel: 'telegram', conversation: '81234567' });
  });

  it('removes a failed prompt only for the chat that failed', () => {
    // A's send fails for good before B is prompted, so B's write is the first entry the item holds.
    const first = world();
    const i = item(first, ['merge', 'open a PR']);
    const a = answerer(first);
    prompt(first, i.id, 'telegram', '81234567');

    const removedA = removePromptEntry(first.stateRoot, IDENTITY, i.id, { channel: 'telegram', conversation: '81234567' });
    if (!removedA.ok) throw new Error(removedA.reason);
    expect(removedA.value).toBe(true);

    prompt(first, i.id, 'signal', '99887766');
    const heldB = readApprovalIndex(first.stateRoot, IDENTITY);
    if (!heldB.ok) throw new Error(heldB.reason);
    expect(heldB.value.index.prompts[i.id]).toMatchObject({ channel: 'signal', conversation: '99887766' });

    expect(
      ask(first, {
        channel: 'signal',
        conversation: { id: '99887766', isGroup: false },
        actionId: actionIdFor(i.id, 1),
        answer: a.fn,
      }),
    ).toMatchObject({ kind: 'reply', text: REPLIES.M07({ choice: '1', itemId: i.id, actor: 'ada' }) });

    // B's send fails after A holds the entry, so A keeps it and A can still answer.
    const second = world();
    const j = item(second, ['merge', 'open a PR']);
    const b = answerer(second);
    prompt(second, j.id, 'telegram', '81234567');
    prompt(second, j.id, 'signal', '99887766');

    const removedB = removePromptEntry(second.stateRoot, IDENTITY, j.id, { channel: 'signal', conversation: '99887766' });
    if (!removedB.ok) throw new Error(removedB.reason);
    expect(removedB.value).toBe(false);

    const heldA = readApprovalIndex(second.stateRoot, IDENTITY);
    if (!heldA.ok) throw new Error(heldA.reason);
    expect(heldA.value.index.prompts[j.id]).toMatchObject({ channel: 'telegram', conversation: '81234567' });

    expect(
      ask(second, {
        channel: 'telegram',
        conversation: { id: '81234567', isGroup: false },
        actionId: actionIdFor(j.id, 2),
        answer: b.fn,
      }),
    ).toMatchObject({ kind: 'reply', text: REPLIES.M07({ choice: '2', itemId: j.id, actor: 'ada' }) });
  });

  it('tells a press from another chat that the prompt is open in the chat that holds it', () => {
    const made = world();
    const i = item(made, ['merge', 'open a PR']);
    prompt(made, i.id, 'telegram', '81234567');
    const a = answerer(made);

    const fromSignal = ask(made, { channel: 'signal', conversation: { id: '99887766', isGroup: false }, actionId: actionIdFor(i.id, 1), answer: a.fn });
    expect(fromSignal).toEqual({ kind: 'reply', text: 'This prompt is open in telegram, so this press was not recorded. Answer it there.', itemId: i.id, reason: 'item-open-elsewhere' });

    const fromOtherTelegram = ask(made, { channel: 'telegram', conversation: { id: '55555555', isGroup: false }, actionId: actionIdFor(i.id, 2), answer: a.fn });
    expect(fromOtherTelegram).toMatchObject({ kind: 'reply', text: promptOpenElsewhereReply({ channel: 'telegram', sameChannel: true }), reason: 'item-open-elsewhere' });
    expect(fromOtherTelegram).toMatchObject({ text: expect.stringContaining('open in another telegram chat') });
    expect(a.calls.count).toBe(0);
    expect(readNeedsYouItem(made.stateRoot, IDENTITY, i.id)).toMatchObject({ ok: true, value: { answer: null } });
  });

  it('answers a press from the second chat once the holding chat\'s entry is gone, the fallback that stays', () => {
    const made = world();
    const i = item(made, ['merge', 'open a PR']);
    prompt(made, i.id, 'telegram', '81234567');
    const removed = removePromptEntry(made.stateRoot, IDENTITY, i.id, { channel: 'telegram', conversation: '81234567' });
    if (!removed.ok) throw new Error(removed.reason);

    const a = answerer(made);
    const answered = ask(made, { channel: 'signal', conversation: { id: '99887766', isGroup: false }, actionId: actionIdFor(i.id, 1), answer: a.fn });
    expect(answered).toMatchObject({ kind: 'reply', text: REPLIES.M07({ choice: '1', itemId: i.id, actor: 'ada' }) });
    expect(a.calls.count).toBe(1);
  });

  it('replaces an expired entry with the next chat', () => {
    const made = world();
    const i = item(made, ['merge', 'open a PR']);
    prompt(made, i.id, 'telegram', '81234567');
    const later = new Date(Date.parse(i.expiresAt) + 1000);
    prompt(made, i.id, 'signal', '99887766', later);

    // The next chat's entry carries the item's own expiry, so the file is read rather than swept.
    const file = JSON.parse(readFileSync(approvalsFile(made.stateRoot, IDENTITY), 'utf8')) as {
      prompts: Record<string, { channel: string; conversation: string }>;
    };
    expect(file.prompts[i.id]).toMatchObject({ channel: 'signal', conversation: '99887766' });
  });
});

describe('IO-27 a rewrite edits the last message of a prompt sent as several', () => {
  for (const channel of ['slack', 'telegram'] as const) {
    it(`${channel} names the last platform id`, async () => {
      const made = world();
      const asked = item(made, null);
      const key = `send-io27-${channel}-split`;
      const queued = enqueueChannel({ stateRoot: made.stateRoot, identity: IDENTITY, key, channel, conversationId: 'C1', text: 'Which channel?', itemId: asked.id });
      if (!queued.ok) throw new Error(queued.reason);
      // The prompt went out as two messages and the buttons ride the second, so only that one is rewritten.
      const fake = fakeTransport({ name: channel, sends: [{ ok: true, receipt: { platformMessageIds: ['m-1', 'm-2'], primaryPlatformMessageId: 'm-1' } }] });
      await drainQueue({ stateRoot: made.stateRoot, identity: IDENTITY, transports: { [channel]: fake } });
      expect(readQueueEntry(made.stateRoot, IDENTITY, key)).toMatchObject({ ok: true, value: { state: 'delivered' } });

      const answered = writeNeedsYouItem(made.stateRoot, { ...asked, answer: { text: 'YES', answeredAt: new Date().toISOString(), by: 'ada', surface: 'terminal' } });
      if (!answered.ok) throw new Error(answered.reason);

      expect(queuePromptEdit({ stateRoot: made.stateRoot, identity: IDENTITY, itemId: asked.id })).toEqual({ ok: true, value: 1 });
      const edit = readQueueEntry(made.stateRoot, IDENTITY, promptEditKey(channel, 'C1', asked.id));
      if (!edit.ok) throw new Error(edit.reason);
      expect(edit.value.editMessageId).toBe('m-2');
    });
  }
});

describe('IO-27 a rewrite records the form its prompt went out in', () => {
  it('a short option label records buttons', async () => {
    const made = world();
    const asked = item(made, ['merge', 'open a PR']);
    const key = 'send-io27-slack-buttons';
    const queued = enqueueChannel({ stateRoot: made.stateRoot, identity: IDENTITY, key, channel: 'slack', conversationId: 'C1', text: 'Which channel?', itemId: asked.id });
    if (!queued.ok) throw new Error(queued.reason);
    const fake = fakeTransport({ name: 'slack' });
    await drainQueue({
      stateRoot: made.stateRoot,
      identity: IDENTITY,
      transports: { slack: fake },
      hooks: {
        beforeSend: (e) => {
          const w = writePromptEntry({ stateRoot: made.stateRoot, identity: IDENTITY, itemId: e.itemId as string, channel: e.channel, conversation: e.conversationId });
          return w.ok ? { ok: true, value: { choices: w.value.choices } } : w;
        },
      },
    });
    expect(readQueueEntry(made.stateRoot, IDENTITY, key)).toMatchObject({ ok: true, value: { state: 'delivered' } });

    const answered = writeNeedsYouItem(made.stateRoot, { ...asked, answer: { text: 'YES', answeredAt: new Date().toISOString(), by: 'ada', surface: 'terminal' } });
    if (!answered.ok) throw new Error(answered.reason);

    expect(queuePromptEdit({ stateRoot: made.stateRoot, identity: IDENTITY, itemId: asked.id })).toEqual({ ok: true, value: 1 });
    const edit = readQueueEntry(made.stateRoot, IDENTITY, promptEditKey('slack', 'C1', asked.id));
    if (!edit.ok) throw new Error(edit.reason);
    // Every drawn label fits the cap, so the prompt went out as buttons and the rewrite says so.
    expect(edit.value.editForm).toBe('buttons');
    // The rewrite must name the form the drain really sent, so the recorded form matches the send kind.
    expect(fake.calls.filter((call) => call.op === 'send')[0]?.intent?.kind).toBe(edit.value.editForm);
  });

  it('an option label over the cap records text', async () => {
    const made = world();
    const asked = item(made, ['x'.repeat(80), 'no']);
    const key = 'send-io27-slack-text';
    const queued = enqueueChannel({ stateRoot: made.stateRoot, identity: IDENTITY, key, channel: 'slack', conversationId: 'C1', text: 'Which channel?', itemId: asked.id });
    if (!queued.ok) throw new Error(queued.reason);
    const fake = fakeTransport({ name: 'slack' });
    await drainQueue({
      stateRoot: made.stateRoot,
      identity: IDENTITY,
      transports: { slack: fake },
      hooks: {
        beforeSend: (e) => {
          const w = writePromptEntry({ stateRoot: made.stateRoot, identity: IDENTITY, itemId: e.itemId as string, channel: e.channel, conversation: e.conversationId });
          return w.ok ? { ok: true, value: { choices: w.value.choices } } : w;
        },
      },
    });
    expect(readQueueEntry(made.stateRoot, IDENTITY, key)).toMatchObject({ ok: true, value: { state: 'delivered' } });

    const answered = writeNeedsYouItem(made.stateRoot, { ...asked, answer: { text: 'YES', answeredAt: new Date().toISOString(), by: 'ada', surface: 'terminal' } });
    if (!answered.ok) throw new Error(answered.reason);

    expect(queuePromptEdit({ stateRoot: made.stateRoot, identity: IDENTITY, itemId: asked.id })).toEqual({ ok: true, value: 1 });
    const edit = readQueueEntry(made.stateRoot, IDENTITY, promptEditKey('slack', 'C1', asked.id));
    if (!edit.ok) throw new Error(edit.reason);
    // A drawn label past the cap sends the prompt as text, so the rewrite must not claim buttons.
    expect(edit.value.editForm).toBe('text');
    // The rewrite must name the form the drain really sent, so the recorded form matches the send kind.
    expect(fake.calls.filter((call) => call.op === 'send')[0]?.intent?.kind).toBe(edit.value.editForm);
  });
});

describe('IO-27 the rewrite path skips what it cannot rewrite', () => {
  it('queues no rewrite of a delivered WhatsApp prompt', async () => {
    const made = world();
    const asked = item(made, null);
    const key = 'send-io27-whatsapp-no-edit';
    const queued = enqueueChannel({ stateRoot: made.stateRoot, identity: IDENTITY, key, channel: 'whatsapp', conversationId: '15550122', text: 'Which channel?', itemId: asked.id });
    if (!queued.ok) throw new Error(queued.reason);
    const fake = fakeTransport({ name: 'whatsapp' });
    await drainQueue({ stateRoot: made.stateRoot, identity: IDENTITY, transports: { whatsapp: fake } });
    expect(readQueueEntry(made.stateRoot, IDENTITY, key)).toMatchObject({ ok: true, value: { state: 'delivered' } });

    const answered = writeNeedsYouItem(made.stateRoot, { ...asked, answer: { text: 'YES', answeredAt: new Date().toISOString(), by: 'ada', surface: 'terminal' } });
    if (!answered.ok) throw new Error(answered.reason);

    // WhatsApp declares no edit, so its prompt stays as sent.
    expect(queuePromptEdit({ stateRoot: made.stateRoot, identity: IDENTITY, itemId: asked.id })).toEqual({ ok: true, value: 0 });
    expect(listQueueEntries(made.stateRoot, IDENTITY).filter((entry) => entry.editMessageId !== null)).toEqual([]);
  });

  it('keeps rewriting after an item it cannot read', async () => {
    const made = world();
    const first = item(made, null);
    // An id sorts by the instant it was made, so the second item waits a moment and the first one sorts first.
    await new Promise((resolve) => setTimeout(resolve, 5));
    const second = item(made, null);

    const firstKey = 'send-io27-telegram-first';
    const queuedFirst = enqueueChannel({ stateRoot: made.stateRoot, identity: IDENTITY, key: firstKey, channel: 'telegram', conversationId: '81234561', text: 'Which channel?', itemId: first.id });
    if (!queuedFirst.ok) throw new Error(queuedFirst.reason);
    const secondKey = 'send-io27-telegram-second';
    const queuedSecond = enqueueChannel({ stateRoot: made.stateRoot, identity: IDENTITY, key: secondKey, channel: 'telegram', conversationId: '81234562', text: 'Which channel?', itemId: second.id });
    if (!queuedSecond.ok) throw new Error(queuedSecond.reason);

    const fake = fakeTransport();
    await drainQueue({ stateRoot: made.stateRoot, identity: IDENTITY, transports: { telegram: fake } });
    expect(readQueueEntry(made.stateRoot, IDENTITY, firstKey)).toMatchObject({ ok: true, value: { state: 'delivered' } });
    expect(readQueueEntry(made.stateRoot, IDENTITY, secondKey)).toMatchObject({ ok: true, value: { state: 'delivered' } });

    prompt(made, first.id, 'telegram', '81234561');
    prompt(made, second.id, 'telegram', '81234562');

    const answered = writeNeedsYouItem(made.stateRoot, { ...second, answer: { text: 'YES', answeredAt: new Date().toISOString(), by: 'ada', surface: 'terminal' } });
    if (!answered.ok) throw new Error(answered.reason);

    // The first item's file is damaged after its index entry is written, so the sweep meets it first and cannot read it.
    writeFileSync(needsYouFile(made.stateRoot, IDENTITY, first.id), '{not json');

    // One unreadable item must never stop the rewrites after it.
    expect(queueAnsweredPromptEdits({ stateRoot: made.stateRoot, identity: IDENTITY })).toEqual({ ok: true, value: 1 });
    expect(readQueueEntry(made.stateRoot, IDENTITY, promptEditKey('telegram', '81234562', second.id))).toMatchObject({ ok: true });
  });
});

describe('IO-27 a rewrite pass lists the queue once', () => {
  it('lists once a pass for three answered prompts and queues no second rewrite', async () => {
    const made = world();
    const conversations = ['81234571', '81234572', '81234573'];
    const asked: NeedsYouItem[] = [];
    for (const conversation of conversations) {
      const one = item(made, null);
      asked.push(one);
      const queued = enqueueChannel({ stateRoot: made.stateRoot, identity: IDENTITY, key: `send-io27-pass-${conversation}`, channel: 'telegram', conversationId: conversation, text: 'Which channel?', itemId: one.id });
      if (!queued.ok) throw new Error(queued.reason);
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
    await drainQueue({ stateRoot: made.stateRoot, identity: IDENTITY, transports: { telegram: fakeTransport() } });
    asked.forEach((one, index) => {
      prompt(made, one.id, 'telegram', conversations[index]);
      const answered = writeNeedsYouItem(made.stateRoot, { ...one, answer: { text: 'YES', answeredAt: new Date().toISOString(), by: 'ada', surface: 'terminal' } });
      if (!answered.ok) throw new Error(answered.reason);
    });

    // Every queue file is read on each listing and the files are never pruned, so a pass pays for one listing at most.
    const listing = vi.mocked(listQueueEntries);
    listing.mockClear();
    expect(queueAnsweredPromptEdits({ stateRoot: made.stateRoot, identity: IDENTITY })).toEqual({ ok: true, value: 3 });
    expect(listing).toHaveBeenCalledTimes(1);

    // A later pass still lists the queue once, because a chat delivered after the first sweep may need its rewrite, and each edit key stops a second queue.
    listing.mockClear();
    expect(queueAnsweredPromptEdits({ stateRoot: made.stateRoot, identity: IDENTITY })).toEqual({ ok: true, value: 0 });
    expect(listing).toHaveBeenCalledTimes(1);
  });
});

describe('IO-27 a rewrite reaches every chat that holds the prompt', () => {
  it('queues the rewrite of a chat delivered a pass after the first chat was rewritten', async () => {
    const made = world();
    const asked = item(made, null);
    const slackKey = 'send-io27-two-slack';
    const telegramKey = 'send-io27-two-telegram';
    const slackQueued = enqueueChannel({ stateRoot: made.stateRoot, identity: IDENTITY, key: slackKey, channel: 'slack', conversationId: 'C1', text: 'Which channel?', itemId: asked.id });
    if (!slackQueued.ok) throw new Error(slackQueued.reason);
    const telegramQueued = enqueueChannel({ stateRoot: made.stateRoot, identity: IDENTITY, key: telegramKey, channel: 'telegram', conversationId: '81234567', text: 'Which channel?', itemId: asked.id });
    if (!telegramQueued.ok) throw new Error(telegramQueued.reason);
    const beforeSend = (e: { itemId: string | null; channel: ChannelName; conversationId: string }) => {
      const w = writePromptEntry({ stateRoot: made.stateRoot, identity: IDENTITY, itemId: e.itemId as string, channel: e.channel, conversation: e.conversationId });
      return w.ok ? { ok: true as const, value: { choices: w.value.choices } } : w;
    };

    // Slack delivers first, so the index names the Slack chat and keeps it.
    await drainQueue({ stateRoot: made.stateRoot, identity: IDENTITY, transports: { slack: fakeTransport({ name: 'slack' }) }, hooks: { beforeSend } });
    expect(readQueueEntry(made.stateRoot, IDENTITY, slackKey)).toMatchObject({ ok: true, value: { state: 'delivered' } });
    expect(readQueueEntry(made.stateRoot, IDENTITY, telegramKey)).toMatchObject({ ok: true, value: { state: 'queued' } });

    const answered = writeNeedsYouItem(made.stateRoot, { ...asked, answer: { text: 'YES', answeredAt: new Date().toISOString(), by: 'ada', surface: 'terminal' } });
    if (!answered.ok) throw new Error(answered.reason);
    expect(queueAnsweredPromptEdits({ stateRoot: made.stateRoot, identity: IDENTITY })).toEqual({ ok: true, value: 1 });
    expect(readQueueEntry(made.stateRoot, IDENTITY, promptEditKey('slack', 'C1', asked.id))).toMatchObject({ ok: true });

    // Telegram delivers a pass later while the index still names Slack, whose rewrite is already on disk.
    await drainQueue({ stateRoot: made.stateRoot, identity: IDENTITY, transports: { telegram: fakeTransport() }, hooks: { beforeSend } });
    expect(readQueueEntry(made.stateRoot, IDENTITY, telegramKey)).toMatchObject({ ok: true, value: { state: 'delivered' } });
    expect(readApprovalIndex(made.stateRoot, IDENTITY, new Date())).toMatchObject({ ok: true, value: { index: { prompts: { [asked.id]: { channel: 'slack', conversation: 'C1' } } } } });

    // The Telegram chat holds the prompt too, so the next sweep must still queue its own rewrite.
    expect(queueAnsweredPromptEdits({ stateRoot: made.stateRoot, identity: IDENTITY })).toEqual({ ok: true, value: 1 });
    expect(readQueueEntry(made.stateRoot, IDENTITY, promptEditKey('telegram', '81234567', asked.id))).toMatchObject({ ok: true });

    // Both edit keys exist now, so a later sweep queues nothing.
    expect(queueAnsweredPromptEdits({ stateRoot: made.stateRoot, identity: IDENTITY })).toEqual({ ok: true, value: 0 });
  });
});

describe('retention keeps the queue entry of a prompt that is still open', () => {
  it('a 15-day-old Signal prompt on an item that expires after 30 days still answers a typed reply after the sweep', () => {
    const made = world();
    const day = 24 * 3_600_000;
    const now = new Date();
    const sent = new Date(now.getTime() - 15 * day);
    const id = newRunId(sent);
    const stored = writeNeedsYouItem(made.stateRoot, {
      id,
      runId: id,
      botId: 'manual-ok',
      identity: IDENTITY,
      question: 'Which channel?',
      options: ['merge', 'open a PR'],
      asks: 'answer',
      createdAt: sent.toISOString(),
      expiresAt: needsYouExpiry(sent, 30),
      evidence: [],
      prompt: 'The parked prompt.',
      specFolder: null,
      answer: null,
      resumeRequestId: null,
    });
    if (!stored.ok) throw new Error(stored.reason);
    prompt(made, id, 'signal', '99887766', sent);
    const key = noticeKey(id, 'signal');
    const queued = enqueueChannel({ stateRoot: made.stateRoot, identity: IDENTITY, key, channel: 'signal', conversationId: '99887766', text: 'prompt', itemId: id, runId: id, now: sent });
    if (!queued.ok) throw new Error(queued.reason);
    writeStateFile(queueEntryFile(made.stateRoot, IDENTITY, key), { ...queued.value.entry, state: 'delivered', nextAttemptAt: null, updatedAt: sent.toISOString() });

    expect(sweepChannelState({ stateRoot: made.stateRoot, identity: IDENTITY, channel: 'signal', now }).entries).toBe(0);
    expect(readQueueEntry(made.stateRoot, IDENTITY, key).ok).toBe(true);

    const a = answerer(made);
    const delivered = (itemId: string): boolean =>
      listQueueEntries(made.stateRoot, IDENTITY).some((entry) => entry.itemId === itemId && entry.channel === 'signal' && entry.state === 'delivered');
    const answered = ask(made, { channel: 'signal', conversation: { id: '99887766', isGroup: false }, text: '1', answer: a.fn, delivered, now });
    expect(answered).toMatchObject({ kind: 'reply', text: REPLIES.M07({ choice: '1', itemId: id, actor: 'ada' }) });

    // Once the item is answered, the same old entry is no longer held back.
    expect(sweepChannelState({ stateRoot: made.stateRoot, identity: IDENTITY, channel: 'signal', now }).entries).toBe(1);
  });
});

describe('the answer verb on a weakly proven channel', () => {
  it('lets a linked tier c and tier e chat answer a typed reply, and the roster still decides inside the answer call', () => {
    for (const tier of ['c', 'e'] as const) {
      const made = world();
      const open = item(made, null);
      prompt(made, open.id, 'signal', '+15550001');
      const seam = answerer(made);
      const outcome = ask(made, { channel: 'signal', conversation: { id: '+15550001', isGroup: false }, answer: seam.fn, text: '1', tier });
      expect(outcome, tier).toEqual({ kind: 'reply', text: REPLIES.M07({ choice: 'YES', itemId: open.id, actor: 'ada' }), itemId: open.id, reason: null });
      expect(seam.calls.count, tier).toBe(1);
    }
  }, 120_000);
});

// ───────────────────────────────────────────────────────────────────
// 3. HOLDERS AND ESCALATION
// ───────────────────────────────────────────────────────────────────

/** An instant some whole minutes after another. */
function minutesAfter(start: Date, minutes: number): Date {
  return new Date(start.getTime() + minutes * 60_000);
}

/** One escalation target, with the text a drain would send it. */
function target(channel: ChannelName, conversation: string, notifyOnly = false): EscalationTarget {
  return { channel, conversation, chatThreadId: null, text: notifyOnly ? 'Skilled bot ops: needs your decision' : 'Which channel?\n\nReply with a number:\n1  merge\n2  open a PR', notifyOnly };
}

/** The hooks the CLI's drain runs, so a pass here writes and drops holders and escalates exactly as a listener's pass does. */
function cliHooks(made: BotWorld): DrainHooks {
  return {
    beforeSend: (e) => {
      const w = writePromptEntry({ stateRoot: made.stateRoot, identity: IDENTITY, itemId: e.itemId as string, channel: e.channel, conversation: e.conversationId });
      return w.ok ? { ok: true, value: { choices: w.value.choices } } : w;
    },
    afterFailed: (e) => {
      removePromptEntry(made.stateRoot, IDENTITY, e.itemId as string, { channel: e.channel, conversation: e.conversationId });
    },
    beforePass: (now) => {
      queueAnsweredPromptEdits({ stateRoot: made.stateRoot, identity: IDENTITY, now });
      escalatePrompts({ stateRoot: made.stateRoot, identity: IDENTITY, now });
    },
  };
}

/** Queue an item's prompt to its first chat and record the targets it reaches only if it goes unanswered. */
function escalating(made: BotWorld, asked: NeedsYouItem, first: { channel: ChannelName; conversation: string }, targets: EscalationTarget[], start: Date, afterMinutes = 10): void {
  const queued = enqueueChannel({
    stateRoot: made.stateRoot,
    identity: IDENTITY,
    key: noticeKey(asked.runId, first.channel),
    channel: first.channel,
    conversationId: first.conversation,
    text: 'Which channel?',
    itemId: asked.id,
    runId: asked.runId,
    // Queued at the start instant, so a pass run at that instant finds it due.
    now: start,
  });
  if (!queued.ok) throw new Error(queued.reason);
  const recorded = writeEscalation({ stateRoot: made.stateRoot, identity: IDENTITY, itemId: asked.id, runId: asked.runId, afterMs: afterMinutes * 60_000, targets, first, now: start });
  if (!recorded.ok) throw new Error(recorded.reason);
}

/** The chats that hold one item's prompt, in the order they were reached. */
function holdersOf(made: BotWorld, itemId: string): string[] {
  const read = readApprovalIndex(made.stateRoot, IDENTITY);
  if (!read.ok) throw new Error(read.reason);
  return (read.value.index.prompts[itemId]?.holders ?? []).map((holder) => `${holder.channel}:${holder.conversation}`);
}

/** The answer seam of one chat, recording the answer as given on that chat's channel. */
function answererVia(made: BotWorld, channel: ChannelName, actor = 'ada'): ChannelAnswerFn {
  return (a) => answerItem({ checkoutRoot: made.checkoutRoot, itemId: a.itemId, text: a.text, env: made.env, surface: `channel:${channel}`, actor });
}

/** Deliver a prompt to signal first and escalate it to telegram, so both chats hold it. */
async function twoHolders(made: BotWorld, asked: NeedsYouItem): Promise<void> {
  const start = new Date();
  escalating(made, asked, { channel: 'signal', conversation: '99887766' }, [target('telegram', '81234567')], start);
  const transports = { signal: fakeTransport({ name: 'signal' }), telegram: fakeTransport() };
  await drainQueue({ stateRoot: made.stateRoot, identity: IDENTITY, transports, hooks: cliHooks(made), now: start });
  await drainQueue({ stateRoot: made.stateRoot, identity: IDENTITY, transports, hooks: cliHooks(made), now: minutesAfter(start, 11) });
  expect(holdersOf(made, asked.id)).toEqual(['signal:99887766', 'telegram:81234567']);
}

describe('prompt holders', () => {
  it('migration: reads an index file written before holders as one holder and leaves the file as it was until a write changes it', () => {
    const made = world();
    ensureChannelState(made.stateRoot, IDENTITY);
    const fixture = readFileSync(join(import.meta.dirname, 'fixtures', 'approval-index-v1.json'), 'utf8');
    const file = approvalsFile(made.stateRoot, IDENTITY);
    writeFileSync(file, fixture);

    const read = readApprovalIndex(made.stateRoot, IDENTITY);
    if (!read.ok) throw new Error(read.reason);
    const held = read.value.index.prompts['20261212T190000Z-a1b2c3d4'];
    expect(held.holders).toEqual([{ channel: 'telegram', conversation: '81234567', sentAt: '2026-12-12T19:00:05.000Z' }]);
    expect(held).toMatchObject({ channel: 'telegram', conversation: '81234567' });
    // A read and a removal that names a chat which holds nothing both leave the bytes alone.
    expect(removePromptEntry(made.stateRoot, IDENTITY, '20261212T190000Z-a1b2c3d4', { channel: 'signal', conversation: '99887766' })).toEqual({ ok: true, value: false });
    expect(readFileSync(file, 'utf8')).toBe(fixture);

    // The first write that changes the file writes the holder list beside the one chat it always named, and no escalations key.
    expect(countNotApprover(made.stateRoot, IDENTITY, 'mallory').ok).toBe(true);
    const written = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown> & { prompts: Record<string, unknown> };
    expect(written.prompts['20261212T190000Z-a1b2c3d4']).toEqual({
      channel: 'telegram',
      conversation: '81234567',
      choices: ['merge', 'open a PR'],
      expiresAt: '2099-12-31T00:00:00.000Z',
      sentAt: '2026-12-12T19:00:05.000Z',
      holders: [{ channel: 'telegram', conversation: '81234567', sentAt: '2026-12-12T19:00:05.000Z' }],
    });
    expect(Object.keys(written)).toEqual(['schemaVersion', 'prompts', 'notApprover']);
  });

  it('without escalation a second target never joins the holders, and its press is told where the prompt is open in', () => {
    const made = world();
    const i = item(made, ['merge', 'open a PR']);
    prompt(made, i.id, 'telegram', '81234567');
    prompt(made, i.id, 'slack', 'C1');
    expect(holdersOf(made, i.id)).toEqual(['telegram:81234567']);
    const a = answerer(made);
    const fromSlack = ask(made, { channel: 'slack', conversation: { id: 'C1', isGroup: false }, actionId: actionIdFor(i.id, 1), answer: a.fn });
    expect(fromSlack).toMatchObject({ kind: 'reply', text: promptOpenElsewhereReply({ channel: 'telegram', sameChannel: false }), reason: 'item-open-elsewhere' });
    expect(a.calls.count).toBe(0);
  });

  it('no answer verb: a chat whose channel lacks the answer verb is never a holder, and escalation skips it', () => {
    // The tier table decides first: a tier that grants answer only after a link admits a linked chat alone, and a notify-only channel never answers.
    expect(mayHoldPrompt('signal', false, 'e')).toBe(false);
    expect(mayHoldPrompt('signal', true, 'e')).toBe(true);
    expect(mayHoldPrompt('ntfy', false)).toBe(false);
    expect(mayHoldPrompt('telegram', false)).toBe(true);

    const made = world();
    const i = item(made, ['merge', 'open a PR']);
    const start = new Date();
    prompt(made, i.id, 'telegram', '81234567', start);
    escalating(made, i, { channel: 'telegram', conversation: '81234567' }, [target('ntfy', 'skilled-alerts'), target('slack', 'C1')], start);

    // A write for the ntfy chat holds nothing, so its buttons could never look live.
    prompt(made, i.id, 'ntfy', 'skilled-alerts');
    expect(holdersOf(made, i.id)).toEqual(['telegram:81234567']);

    // The step skips the target that cannot hold the prompt and reaches the next one at once.
    expect(escalatePrompts({ stateRoot: made.stateRoot, identity: IDENTITY, now: minutesAfter(start, 10) })).toEqual({ ok: true, value: 1 });
    const queued = listQueueEntries(made.stateRoot, IDENTITY);
    expect(queued.filter((entry) => entry.channel === 'ntfy')).toEqual([]);
    expect(queued.filter((entry) => entry.channel === 'slack')).toMatchObject([{ conversationId: 'C1', itemId: i.id }]);
  });
});

describe('prompt escalation', () => {
  it('escalation: a second chat receives the prompt only after escalateAfter passes with no answer', async () => {
    const made = world();
    const i = item(made, ['merge', 'open a PR']);
    const start = new Date();
    escalating(made, i, { channel: 'telegram', conversation: '81234567' }, [target('signal', '99887766')], start);
    const telegram = fakeTransport();
    const signal = fakeTransport({ name: 'signal' });
    const transports = { telegram, signal };

    // Nine minutes in, only the first chat was sent the prompt and holds it.
    await drainQueue({ stateRoot: made.stateRoot, identity: IDENTITY, transports, hooks: cliHooks(made), now: minutesAfter(start, 9) });
    expect(telegram.calls.filter((call) => call.op === 'send')).toHaveLength(1);
    expect(signal.calls.filter((call) => call.op === 'send')).toHaveLength(0);
    expect(holdersOf(made, i.id)).toEqual(['telegram:81234567']);

    // Eleven minutes in with no answer, the second chat gets it in the same pass and holds it too.
    await drainQueue({ stateRoot: made.stateRoot, identity: IDENTITY, transports, hooks: cliHooks(made), now: minutesAfter(start, 11) });
    const signalSends = signal.calls.filter((call) => call.op === 'send');
    expect(signalSends).toHaveLength(1);
    expect(signalSends[0].intent).toMatchObject({ conversationId: '99887766', kind: 'text' });
    expect(holdersOf(made, i.id)).toEqual(['telegram:81234567', 'signal:99887766']);
    expect(readQueueEntry(made.stateRoot, IDENTITY, noticeKey(i.runId, 'signal'))).toMatchObject({ ok: true, value: { state: 'delivered', itemId: i.id } });

    // The second holder's typed reply answers the item.
    const delivered = (itemId: string): boolean => listQueueEntries(made.stateRoot, IDENTITY).some((entry) => entry.itemId === itemId && entry.channel === 'signal' && entry.state === 'delivered');
    const answered = ask(made, { channel: 'signal', conversation: { id: '99887766', isGroup: false }, text: '2', answer: answererVia(made, 'signal'), delivered });
    expect(answered).toMatchObject({ kind: 'reply', text: REPLIES.M07({ choice: '2', itemId: i.id, actor: 'ada' }) });
  });

  it('escalation: a target whose prompt asks for a press is queued with its text form as the fallback', async () => {
    const made = world();
    const i = item(made, ['merge', 'open a PR']);
    const start = new Date();
    const pressed: EscalationTarget = { ...target('telegram', '81234567'), text: 'Which channel?\n\nPress a button to answer.', fallback: 'Which channel?\n\nReply with a number:\n1  merge\n2  open a PR' };
    escalating(made, i, { channel: 'signal', conversation: '99887766' }, [pressed], start);
    const transports = { signal: fakeTransport({ name: 'signal' }), telegram: fakeTransport() };
    await drainQueue({ stateRoot: made.stateRoot, identity: IDENTITY, transports, hooks: cliHooks(made), now: start });
    await drainQueue({ stateRoot: made.stateRoot, identity: IDENTITY, transports, hooks: cliHooks(made), now: minutesAfter(start, 11) });
    expect(readQueueEntry(made.stateRoot, IDENTITY, noticeKey(i.runId, 'telegram'))).toMatchObject({ ok: true, value: { rich: { kind: 'buttons', fallback: pressed.fallback }, state: 'delivered' } });
  });

  it('escalation reaches one target per step in the order the bot names them, and a notify-only target gets a notice it never holds', () => {
    const made = world();
    const i = item(made, ['merge', 'open a PR']);
    const start = new Date();
    prompt(made, i.id, 'telegram', '81234567', start);
    escalating(made, i, { channel: 'telegram', conversation: '81234567' }, [target('slack', 'C1'), target('ntfy', 'skilled-alerts', true), target('whatsapp', '15550001')], start);
    const reached = (): string[] => listQueueEntries(made.stateRoot, IDENTITY).filter((entry) => entry.channel !== 'telegram').map((entry) => `${entry.channel}:${entry.itemId ?? 'notice'}`);

    const step = (minutes: number): number => {
      const result = escalatePrompts({ stateRoot: made.stateRoot, identity: IDENTITY, now: minutesAfter(start, minutes) });
      if (!result.ok) throw new Error(result.reason);
      return result.value;
    };
    expect(step(10)).toBe(1);
    expect(reached()).toEqual([`slack:${i.id}`]);
    // The next target waits a full escalation time after the last one, never a moment less.
    expect(step(15)).toBe(0);
    expect(step(20)).toBe(1);
    expect(reached()).toEqual([`slack:${i.id}`, 'ntfy:notice']);
    expect(step(30)).toBe(1);
    expect(reached()).toEqual([`slack:${i.id}`, 'ntfy:notice', `whatsapp:${i.id}`]);
    expect(step(40)).toBe(0);
  });

  it('escalation stops once the item is answered on the host', () => {
    const made = world();
    const i = item(made, ['merge', 'open a PR']);
    const start = new Date();
    prompt(made, i.id, 'telegram', '81234567', start);
    escalating(made, i, { channel: 'telegram', conversation: '81234567' }, [target('slack', 'C1')], start);
    const settled = answerItem({ checkoutRoot: made.checkoutRoot, itemId: i.id, text: 'merge', env: made.env, surface: 'terminal', actor: 'ada' });
    expect(settled.ok).toBe(true);
    expect(escalatePrompts({ stateRoot: made.stateRoot, identity: IDENTITY, now: minutesAfter(start, 11) })).toEqual({ ok: true, value: 0 });
    expect(listQueueEntries(made.stateRoot, IDENTITY).filter((entry) => entry.channel === 'slack')).toEqual([]);
  });

  it('a holder whose send fails is dropped alone, and once no chat holds the prompt the next target is due at once', async () => {
    const made = world();
    const i = item(made, ['merge', 'open a PR']);
    const start = new Date();
    escalating(made, i, { channel: 'telegram', conversation: '81234567' }, [target('slack', 'C1'), target('signal', '99887766')], start);
    const refusal = { ok: false as const, error: { kind: 'bad-request', message: 'channel_not_found', unsupported: false, retryable: false, sentBeforeError: false } };
    const transports = { telegram: fakeTransport(), slack: fakeTransport({ name: 'slack', sends: [refusal] }), signal: fakeTransport({ name: 'signal' }) };

    await drainQueue({ stateRoot: made.stateRoot, identity: IDENTITY, transports, hooks: cliHooks(made), now: start });
    await drainQueue({ stateRoot: made.stateRoot, identity: IDENTITY, transports, hooks: cliHooks(made), now: minutesAfter(start, 11) });
    // Slack's send failed for good, so only Slack's hold went and the first chat keeps its buttons.
    expect(readQueueEntry(made.stateRoot, IDENTITY, noticeKey(i.runId, 'slack'))).toMatchObject({ ok: true, value: { state: 'failed' } });
    expect(holdersOf(made, i.id)).toEqual(['telegram:81234567']);

    // The first chat's hold goes too, so no chat is left to wait on and the last target is reached on the next pass.
    removePromptEntry(made.stateRoot, IDENTITY, i.id, { channel: 'telegram', conversation: '81234567' });
    expect(holdersOf(made, i.id)).toEqual([]);
    expect(escalatePrompts({ stateRoot: made.stateRoot, identity: IDENTITY, now: minutesAfter(start, 12) })).toEqual({ ok: true, value: 1 });
    expect(listQueueEntries(made.stateRoot, IDENTITY).filter((entry) => entry.channel === 'signal')).toMatchObject([{ conversationId: '99887766', itemId: i.id }]);
  });
});

describe('the answered fan-out', () => {
  it('answered via: the item resolves once and the other holder is told which channel answered it', async () => {
    const made = world();
    const i = item(made, ['merge', 'open a PR']);
    await twoHolders(made, i);

    // Chat 2 presses first, so its answer wins and chat 1, which cannot be rewritten in place, gets a note.
    const won = ask(made, { channel: 'telegram', conversation: { id: '81234567', isGroup: false }, actionId: actionIdFor(i.id, 2), answer: answererVia(made, 'telegram') });
    expect(won).toMatchObject({ kind: 'reply', text: REPLIES.M07({ choice: '2', itemId: i.id, actor: 'ada' }), reason: null });
    const notes = listQueueEntries(made.stateRoot, IDENTITY).filter((entry) => entry.idempotencyKey.startsWith('answered-'));
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatchObject({ channel: 'signal', conversationId: '99887766', itemId: null, runId: null, threadRunId: i.runId });
    expect(notes[0].text).toBe(`Prompt ${i.id} was answered via telegram: Answered open a PR by ada.`);
    // The answering chat's own prompt is rewritten in place, as it always was.
    expect(readQueueEntry(made.stateRoot, IDENTITY, promptEditKey('telegram', '81234567', i.id))).toMatchObject({ ok: true });

    // Chat 1 answers after, and the item keeps the one answer it has.
    const lost = ask(made, { channel: 'signal', conversation: { id: '99887766', isGroup: false }, actionId: actionIdFor(i.id, 1), answer: answererVia(made, 'signal') });
    expect(lost).toMatchObject({ kind: 'reply', reason: 'item-answered-differently' });
    expect(readNeedsYouItem(made.stateRoot, IDENTITY, i.id)).toMatchObject({ ok: true, value: { answer: { text: 'open a PR' } } });
    expect(listQueueEntries(made.stateRoot, IDENTITY).filter((entry) => entry.idempotencyKey.startsWith('answered-'))).toHaveLength(1);
  });

  it('answered via: a holder whose prompt can be rewritten reads the answer in place and gets no second message', async () => {
    const made = world();
    const i = item(made, ['merge', 'open a PR']);
    await twoHolders(made, i);
    const delivered = (itemId: string): boolean => listQueueEntries(made.stateRoot, IDENTITY).some((entry) => entry.itemId === itemId && entry.channel === 'signal' && entry.state === 'delivered');
    const answered = ask(made, { channel: 'signal', conversation: { id: '99887766', isGroup: false }, text: '1', answer: answererVia(made, 'signal'), delivered });
    expect(answered).toMatchObject({ kind: 'reply', text: REPLIES.M07({ choice: '1', itemId: i.id, actor: 'ada' }) });
    expect(readQueueEntry(made.stateRoot, IDENTITY, promptEditKey('telegram', '81234567', i.id))).toMatchObject({ ok: true, value: { editSuffix: 'Answered merge by ada from signal.' } });
    expect(listQueueEntries(made.stateRoot, IDENTITY).filter((entry) => entry.idempotencyKey.startsWith('answered-'))).toEqual([]);
  });

  it('answered via a chat: an email address that holds the prompt beside the chat is told by a note, because a sent mail cannot be rewritten', async () => {
    const made = world();
    const i = item(made, ['merge', 'open a PR']);
    const start = new Date();
    escalating(made, i, { channel: 'telegram', conversation: '81234567' }, [target('email', 'ops@example.com')], start);
    const transports = { telegram: fakeTransport(), email: fakeTransport({ name: 'email' }) };
    await drainQueue({ stateRoot: made.stateRoot, identity: IDENTITY, transports, hooks: cliHooks(made), now: start });
    await drainQueue({ stateRoot: made.stateRoot, identity: IDENTITY, transports, hooks: cliHooks(made), now: minutesAfter(start, 11) });
    expect(holdersOf(made, i.id)).toEqual(['telegram:81234567', 'email:ops@example.com']);

    const won = ask(made, { channel: 'telegram', conversation: { id: '81234567', isGroup: false }, actionId: actionIdFor(i.id, 1), answer: answererVia(made, 'telegram') });
    expect(won).toMatchObject({ kind: 'reply', text: REPLIES.M07({ choice: '1', itemId: i.id, actor: 'ada' }), reason: null });
    const notes = listQueueEntries(made.stateRoot, IDENTITY).filter((entry) => entry.idempotencyKey.startsWith('answered-'));
    expect(notes.map((note) => [note.channel, note.conversationId, note.text])).toEqual([['email', 'ops@example.com', `Prompt ${i.id} was answered via telegram: Answered merge by ada.`]]);
    // The chat's own prompt is rewritten in place, and the mail, which cannot be, gets no rewrite entry.
    expect(readQueueEntry(made.stateRoot, IDENTITY, promptEditKey('telegram', '81234567', i.id))).toMatchObject({ ok: true });
    expect(readQueueEntry(made.stateRoot, IDENTITY, promptEditKey('email', 'ops@example.com', i.id)).ok).toBe(false);
  });

  it('answered via the terminal: every holder the rewrite cannot reach is told once, over any number of passes', async () => {
    const made = world();
    const i = item(made, ['merge', 'open a PR']);
    await twoHolders(made, i);
    const settled = answerItem({ checkoutRoot: made.checkoutRoot, itemId: i.id, text: 'merge', env: made.env, surface: 'terminal', actor: 'ada' });
    expect(settled.ok).toBe(true);
    queueAnsweredPromptEdits({ stateRoot: made.stateRoot, identity: IDENTITY });
    queueAnsweredPromptEdits({ stateRoot: made.stateRoot, identity: IDENTITY });
    const notes = listQueueEntries(made.stateRoot, IDENTITY).filter((entry) => entry.idempotencyKey.startsWith('answered-'));
    expect(notes.map((note) => [note.channel, note.text])).toEqual([['signal', `Prompt ${i.id} was answered via the terminal: Answered merge by ada.`]]);
  });

  it('race: a second holder answers while the first is recording its answer, and the item resolves once', async () => {
    const made = world();
    const i = item(made, ['merge', 'open a PR']);
    await twoHolders(made, i);

    // Chat 1 has read its prompt and is about to record its answer when chat 2's press lands, so chat 2's answer is recorded first.
    let inner: ChatAnswerOutcome | null = null;
    let recorded = 0;
    const slow: ChannelAnswerFn = (a) => {
      inner = ask(made, { channel: 'telegram', conversation: { id: '81234567', isGroup: false }, actionId: actionIdFor(i.id, 2), answer: (b) => { recorded += 1; return answererVia(made, 'telegram')(b); } });
      recorded += 1;
      return answererVia(made, 'signal')(a);
    };
    const delivered = (itemId: string): boolean => listQueueEntries(made.stateRoot, IDENTITY).some((entry) => entry.itemId === itemId && entry.channel === 'signal' && entry.state === 'delivered');
    const outer = ask(made, { channel: 'signal', conversation: { id: '99887766', isGroup: false }, text: '1', answer: slow, delivered });

    expect(recorded).toBe(2);
    expect(inner).toMatchObject({ kind: 'reply', text: REPLIES.M07({ choice: '2', itemId: i.id, actor: 'ada' }), reason: null });
    // The item takes one answer: the loser is refused and told when the item was answered.
    expect(outer).toMatchObject({ kind: 'reply', reason: 'item-answered-differently' });
    const stored = readNeedsYouItem(made.stateRoot, IDENTITY, i.id);
    if (!stored.ok) throw new Error(stored.reason);
    expect(stored.value.answer).toMatchObject({ text: 'open a PR', surface: 'channel:telegram' });
    // No chat holds a live prompt any more, and the loser was told how the item was answered.
    expect(holdersOf(made, i.id)).toEqual([]);
    expect(listQueueEntries(made.stateRoot, IDENTITY).filter((entry) => entry.idempotencyKey.startsWith('answered-')).map((entry) => entry.channel)).toEqual(['signal']);
  });

  it('an escalated holder whose actor is not on the roster cannot approve', async () => {
    const made = world();
    const i = item(made, ['merge', 'open a PR']);
    await twoHolders(made, i);
    const refused = answerFromChat({
      stateRoot: made.stateRoot,
      identity: IDENTITY,
      channel: 'telegram',
      conversation: { id: '81234567', isGroup: false },
      actor: 'mallory',
      actionId: actionIdFor(i.id, 1),
      text: '',
      delivered: () => true,
      answer: answererVia(made, 'telegram', 'mallory'),
    });
    expect(refused).toMatchObject({ ok: true, value: { kind: 'reply', text: REPLIES.M14({ actor: 'mallory' }), reason: 'answer-not-approver' } });
    expect(readNeedsYouItem(made.stateRoot, IDENTITY, i.id)).toMatchObject({ ok: true, value: { answer: null } });
    expect(holdersOf(made, i.id)).toEqual(['signal:99887766', 'telegram:81234567']);
  });
});

describe('review fixes for escalation', () => {
  /** The answered notes on the queue, as channel and text. */
  function notesOf(made: BotWorld): Array<[string, string]> {
    return listQueueEntries(made.stateRoot, IDENTITY).filter((entry) => entry.idempotencyKey.startsWith('answered-')).map((entry) => [entry.channel, entry.text]);
  }

  it('answered via: a chat escalation queued but did not send yet is told instead of sent the prompt', async () => {
    const made = world();
    const i = item(made, ['merge', 'open a PR']);
    const start = new Date();
    prompt(made, i.id, 'telegram', '81234567', start);
    escalating(made, i, { channel: 'telegram', conversation: '81234567' }, [target('signal', '99887766')], start);
    expect(escalatePrompts({ stateRoot: made.stateRoot, identity: IDENTITY, now: minutesAfter(start, 10) })).toEqual({ ok: true, value: 1 });

    // The answer lands after the signal prompt was queued and before signal's drain sends it.
    const answered = ask(made, { channel: 'telegram', conversation: { id: '81234567', isGroup: false }, actionId: actionIdFor(i.id, 1), answer: answererVia(made, 'telegram') });
    expect(answered).toMatchObject({ kind: 'reply', text: REPLIES.M07({ choice: '1', itemId: i.id, actor: 'ada' }) });
    expect(notesOf(made)).toEqual([['signal', `Prompt ${i.id} was answered via telegram: Answered merge by ada.`]]);
    expect(readQueueEntry(made.stateRoot, IDENTITY, noticeKey(i.runId, 'signal'))).toMatchObject({ ok: true, value: { state: 'failed', error: { kind: 'item-answered' } } });

    // Signal's drain sends the note and never the stale prompt, and no chat comes to hold the answered item.
    const signal = fakeTransport({ name: 'signal' });
    await drainQueue({ stateRoot: made.stateRoot, identity: IDENTITY, transports: { signal }, hooks: cliHooks(made), now: minutesAfter(start, 11) });
    const sends = signal.calls.filter((call) => call.op === 'send').map((call) => call.intent?.text);
    expect(sends).toEqual([`Prompt ${i.id} was answered via telegram: Answered merge by ada.`]);
    expect(holdersOf(made, i.id)).toEqual([]);
    // A drain that meets the queued prompt before the answer's fan-out ended it is refused at the holder write.
    expect(writePromptEntry({ stateRoot: made.stateRoot, identity: IDENTITY, itemId: i.id, channel: 'signal', conversation: '99887766' })).toMatchObject({ ok: false, reason: 'item-answered' });
  });

  it('answered via the terminal: a chat escalation queued but did not send yet is told on the next pass', async () => {
    const made = world();
    const i = item(made, ['merge', 'open a PR']);
    const start = new Date();
    prompt(made, i.id, 'telegram', '81234567', start);
    escalating(made, i, { channel: 'telegram', conversation: '81234567' }, [target('signal', '99887766')], start);
    expect(escalatePrompts({ stateRoot: made.stateRoot, identity: IDENTITY, now: minutesAfter(start, 10) })).toEqual({ ok: true, value: 1 });
    expect(answerItem({ checkoutRoot: made.checkoutRoot, itemId: i.id, text: 'merge', env: made.env, surface: 'terminal', actor: 'ada' }).ok).toBe(true);

    const signal = fakeTransport({ name: 'signal' });
    await drainQueue({ stateRoot: made.stateRoot, identity: IDENTITY, transports: { signal }, hooks: cliHooks(made), now: minutesAfter(start, 11) });
    expect(signal.calls.filter((call) => call.op === 'send').map((call) => call.intent?.text)).toEqual([`Prompt ${i.id} was answered via the terminal: Answered merge by ada.`]);
    expect(holdersOf(made, i.id)).toEqual(['telegram:81234567']);
  });

  it('race: a losing answer that removes the entry before the winner tells anyone still tells the third holder', async () => {
    const made = world();
    const i = item(made, ['merge', 'open a PR']);
    const start = new Date();
    escalating(made, i, { channel: 'signal', conversation: '99887766' }, [target('telegram', '81234567'), target('whatsapp', '15550001')], start);
    const transports = { signal: fakeTransport({ name: 'signal' }), telegram: fakeTransport(), whatsapp: fakeTransport({ name: 'whatsapp' }) };
    for (const minutes of [0, 11, 22]) await drainQueue({ stateRoot: made.stateRoot, identity: IDENTITY, transports, hooks: cliHooks(made), now: minutesAfter(start, minutes) });
    expect(holdersOf(made, i.id)).toEqual(['signal:99887766', 'telegram:81234567', 'whatsapp:15550001']);

    // Telegram's answer is recorded first, and signal's losing answer settles completely before telegram's own settle runs.
    let loser: ChatAnswerOutcome | null = null;
    const winnerThenLoser: ChannelAnswerFn = (a) => {
      const won = answererVia(made, 'telegram')(a);
      const delivered = (itemId: string): boolean => listQueueEntries(made.stateRoot, IDENTITY).some((entry) => entry.itemId === itemId && entry.channel === 'signal' && entry.state === 'delivered');
      loser = ask(made, { channel: 'signal', conversation: { id: '99887766', isGroup: false }, text: '1', answer: answererVia(made, 'signal'), delivered });
      return won;
    };
    const winner = ask(made, { channel: 'telegram', conversation: { id: '81234567', isGroup: false }, actionId: actionIdFor(i.id, 2), answer: winnerThenLoser });

    expect(winner).toMatchObject({ kind: 'reply', text: REPLIES.M07({ choice: '2', itemId: i.id, actor: 'ada' }) });
    expect(loser).toMatchObject({ kind: 'reply', reason: 'item-answered-differently' });
    expect(readNeedsYouItem(made.stateRoot, IDENTITY, i.id)).toMatchObject({ ok: true, value: { answer: { text: 'open a PR' } } });
    expect(notesOf(made)).toEqual([['whatsapp', `Prompt ${i.id} was answered via telegram: Answered open a PR by ada.`]]);
  });

  it('answered via the terminal: a chat is told once even after retention clears the queue entries', async () => {
    const made = world();
    const i = item(made, ['merge', 'open a PR']);
    await twoHolders(made, i);
    expect(answerItem({ checkoutRoot: made.checkoutRoot, itemId: i.id, text: 'merge', env: made.env, surface: 'terminal', actor: 'ada' }).ok).toBe(true);
    queueAnsweredPromptEdits({ stateRoot: made.stateRoot, identity: IDENTITY });
    expect(notesOf(made)).toHaveLength(1);

    // Retention deletes every final entry of an answered item: the prompts, the rewrite and the note.
    for (const entry of listQueueEntries(made.stateRoot, IDENTITY)) rmSync(queueEntryFile(made.stateRoot, IDENTITY, entry.idempotencyKey));
    queueAnsweredPromptEdits({ stateRoot: made.stateRoot, identity: IDENTITY });
    expect(notesOf(made)).toEqual([]);
  });

  it('escalation: a first chat that is never sent holds no one back past the delivery deadline', async () => {
    const made = world();
    const i = item(made, ['merge', 'open a PR']);
    const start = new Date();
    escalating(made, i, { channel: 'telegram', conversation: '81234567' }, [target('signal', '99887766')], start);

    // The first chat has no transport, so its prompt never goes out, and the second chat is reached on the deadline alone.
    const signal = fakeTransport({ name: 'signal' });
    await drainQueue({ stateRoot: made.stateRoot, identity: IDENTITY, transports: { signal }, hooks: cliHooks(made), now: minutesAfter(start, 9) });
    expect(signal.calls.filter((call) => call.op === 'send')).toHaveLength(0);
    await drainQueue({ stateRoot: made.stateRoot, identity: IDENTITY, transports: { signal }, hooks: cliHooks(made), now: minutesAfter(start, 11) });
    expect(signal.calls.filter((call) => call.op === 'send')).toHaveLength(1);
    expect(holdersOf(made, i.id)).toEqual(['signal:99887766']);

    // When the first chat's prompt does go out later, it joins the holders and does not restart the clock.
    const late = writePromptEntry({ stateRoot: made.stateRoot, identity: IDENTITY, itemId: i.id, channel: 'telegram', conversation: '81234567', now: minutesAfter(start, 15) });
    expect(late.ok).toBe(true);
    expect(holdersOf(made, i.id)).toEqual(['signal:99887766', 'telegram:81234567']);
    const read = readApprovalIndex(made.stateRoot, IDENTITY);
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.index.escalations[i.id]).toMatchObject({ started: true, nextAt: minutesAfter(start, 21).toISOString() });
  });

  it('escalation: a first chat sent before the deadline restarts the clock from its send', () => {
    const made = world();
    const i = item(made, ['merge', 'open a PR']);
    const start = new Date();
    escalating(made, i, { channel: 'telegram', conversation: '81234567' }, [target('signal', '99887766')], start);
    // The first chat is sent five minutes after delivery, so the second is due ten minutes after that send.
    expect(writePromptEntry({ stateRoot: made.stateRoot, identity: IDENTITY, itemId: i.id, channel: 'telegram', conversation: '81234567', now: minutesAfter(start, 5) }).ok).toBe(true);
    expect(escalatePrompts({ stateRoot: made.stateRoot, identity: IDENTITY, now: minutesAfter(start, 11) })).toEqual({ ok: true, value: 0 });
    expect(escalatePrompts({ stateRoot: made.stateRoot, identity: IDENTITY, now: minutesAfter(start, 16) })).toEqual({ ok: true, value: 1 });
  });
});

// ───────────────────────────────────────────────────────────────────
// 4. NTFY: ANSWER TOKENS AND A HOLDER BESIDE A CHAT
// ───────────────────────────────────────────────────────────────────

/** A token key long enough for any channel, distinct so a leak anywhere is found by a plain search. */
const TOKEN_KEY = 'test-ntfy-answer-key-approval-0123456789';

describe('ntfy token', () => {
  it('ntfy token: answers only the item and choice it was issued for, under its own key and purpose', () => {
    const issued = issueAnswerToken(TOKEN_KEY, 'ntfy-answer', 'ny-item-1', 2);
    expect(issued.token.startsWith(`${issued.nonce}.`)).toBe(true);
    expect(verifyAnswerToken(TOKEN_KEY, 'ntfy-answer', issued.token, 'ny-item-1', 2)).toBe(issued.nonce);
    // Another item, another choice, another channel's purpose or another key: the HMAC does not verify.
    expect(verifyAnswerToken(TOKEN_KEY, 'ntfy-answer', issued.token, 'ny-item-2', 2)).toBeNull();
    expect(verifyAnswerToken(TOKEN_KEY, 'ntfy-answer', issued.token, 'ny-item-1', 1)).toBeNull();
    expect(verifyAnswerToken(TOKEN_KEY, 'webpush-answer', issued.token, 'ny-item-1', 2)).toBeNull();
    expect(verifyAnswerToken(`${TOKEN_KEY}-other`, 'ntfy-answer', issued.token, 'ny-item-1', 2)).toBeNull();
    // A forged MAC of the right shape, and a token of the wrong shape, are refused alike.
    const [nonce, mac] = issued.token.split('.');
    const flipped = `${nonce}.${mac.startsWith('A') ? 'B' : 'A'}${mac.slice(1)}`;
    expect(verifyAnswerToken(TOKEN_KEY, 'ntfy-answer', flipped, 'ny-item-1', 2)).toBeNull();
    expect(verifyAnswerToken(TOKEN_KEY, 'ntfy-answer', `${issued.token}x`, 'ny-item-1', 2)).toBeNull();
    // Every token is new: two issues for the same pair never share a nonce.
    expect(issueAnswerToken(TOKEN_KEY, 'ntfy-answer', 'ny-item-1', 2).nonce).not.toBe(issued.nonce);
  });

  it('ntfy token: a token bound to an actor verifies only for that actor', () => {
    const bound = issueAnswerToken(TOKEN_KEY, 'ntfy-answer', 'ny-item-1', 1, 'ada');
    expect(verifyAnswerToken(TOKEN_KEY, 'ntfy-answer', bound.token, 'ny-item-1', 1, 'ada')).toBe(bound.nonce);
    expect(verifyAnswerToken(TOKEN_KEY, 'ntfy-answer', bound.token, 'ny-item-1', 1, 'bob')).toBeNull();
    expect(verifyAnswerToken(TOKEN_KEY, 'ntfy-answer', bound.token, 'ny-item-1', 1)).toBeNull();
    // A token issued with no actor keeps its old HMAC input, which is how web push tokens stay byte for byte the same.
    const unbound = issueAnswerToken(TOKEN_KEY, 'webpush-answer', 'ny-item-1', 1);
    expect(verifyAnswerToken(TOKEN_KEY, 'webpush-answer', unbound.token, 'ny-item-1', 1)).toBe(unbound.nonce);
    expect(verifyAnswerToken(TOKEN_KEY, 'webpush-answer', unbound.token, 'ny-item-1', 1, 'ada')).toBeNull();
  });
});

/** Set ntfy up and link its reply topic to ada, storing the made values in the file store only. */
function linkNtfy(made: BotWorld): string {
  writeChannelConfig(made.stateRoot, IDENTITY, { schemaVersion: 1, channels: { ntfy: { secret: 'ntfy', enabled: true } } });
  const linked = linkNtfyReplyTopic({ stateRoot: made.stateRoot, identity: IDENTITY, actor: 'ada', store: 'file', secretOptions: { env: { PATH: '' } } });
  if (!linked.ok) throw new Error(linked.reason);
  return linked.value.replyTopic;
}

/** Deliver a prompt to signal first and escalate it to the ntfy topic, so both hold it once the reply topic is linked. */
async function signalThenNtfy(made: BotWorld, asked: NeedsYouItem): Promise<void> {
  const start = new Date();
  escalating(made, asked, { channel: 'signal', conversation: '99887766' }, [target('ntfy', 'skilled-alerts')], start);
  const transports = { signal: fakeTransport({ name: 'signal' }), ntfy: fakeTransport({ name: 'ntfy' }) };
  await drainQueue({ stateRoot: made.stateRoot, identity: IDENTITY, transports, hooks: cliHooks(made), now: start });
  await drainQueue({ stateRoot: made.stateRoot, identity: IDENTITY, transports, hooks: cliHooks(made), now: minutesAfter(start, 11) });
  // The ntfy prompt goes out as a prompt, with its item, so its buttons can answer it.
  expect(transports.ntfy.calls.filter((call) => call.op === 'send').map((call) => call.intent?.kind)).toEqual(['buttons']);
}

describe('ntfy as a prompt holder', () => {
  it('ntfy: holds a prompt beside a chat only once its reply topic is linked', async () => {
    const made = world();
    expect(mayHoldPrompt('ntfy', true)).toBe(true);
    const before = item(made, ['merge', 'open a PR']);
    prompt(made, before.id, 'signal', '99887766');
    // Unlinked, an ntfy write holds nothing.
    prompt(made, before.id, 'ntfy', 'skilled-alerts');
    expect(holdersOf(made, before.id)).toEqual(['signal:99887766']);

    linkNtfy(made);
    const after = item(made, ['merge', 'open a PR']);
    await signalThenNtfy(made, after);
    expect(holdersOf(made, after.id)).toEqual(['signal:99887766', 'ntfy:skilled-alerts']);
  });

  it('ntfy: a link whose answer key is gone is reported, holds nothing and is sent notices only', () => {
    const made = world();
    linkNtfy(made);
    expect(replyPathState(made.stateRoot, IDENTITY, 'ntfy')).toEqual({ linked: true, ready: true, reason: null });
    expect(forgetSecret({ stateRoot: made.stateRoot, identity: IDENTITY, name: 'ntfy-answer-key', env: { PATH: '' } }).ok).toBe(true);

    expect(replyPathState(made.stateRoot, IDENTITY, 'ntfy')).toEqual({ linked: true, ready: false, reason: 'ntfy-answer-key-unset' });
    expect(chatOnlyNotifies(made.stateRoot, IDENTITY, { channel: 'ntfy', conversation: 'skilled-alerts' })).toBe(true);
    const asked = item(made, ['merge', 'open a PR']);
    prompt(made, asked.id, 'signal', '99887766');
    prompt(made, asked.id, 'ntfy', 'skilled-alerts');
    expect(holdersOf(made, asked.id)).toEqual(['signal:99887766']);
  });

  it('ntfy: an answer in the chat sends the ntfy topic the answered-via note', async () => {
    const made = world();
    linkNtfy(made);
    const i = item(made, ['merge', 'open a PR']);
    await signalThenNtfy(made, i);

    const delivered = (itemId: string): boolean => listQueueEntries(made.stateRoot, IDENTITY).some((entry) => entry.itemId === itemId && entry.channel === 'signal' && entry.state === 'delivered');
    const answered = ask(made, { channel: 'signal', conversation: { id: '99887766', isGroup: false }, text: '1', answer: answererVia(made, 'signal'), delivered });
    expect(answered).toMatchObject({ kind: 'reply', text: REPLIES.M07({ choice: '1', itemId: i.id, actor: 'ada' }), reason: null });
    const notes = listQueueEntries(made.stateRoot, IDENTITY).filter((entry) => entry.idempotencyKey.startsWith('answered-'));
    expect(notes.map((note) => [note.channel, note.conversationId, note.itemId, note.text])).toEqual([
      ['ntfy', 'skilled-alerts', null, `Prompt ${i.id} was answered via signal: Answered merge by ada.`],
    ]);
  });

  it('ntfy: an answer from the ntfy topic sends the chat the answered-via note', async () => {
    const made = world();
    linkNtfy(made);
    const i = item(made, ['merge', 'open a PR']);
    await signalThenNtfy(made, i);

    const answered = ask(made, { channel: 'ntfy', conversation: { id: 'skilled-alerts', isGroup: false }, actionId: actionIdFor(i.id, 2), answer: answererVia(made, 'ntfy') });
    expect(answered).toMatchObject({ kind: 'reply', text: REPLIES.M07({ choice: '2', itemId: i.id, actor: 'ada' }), reason: null });
    const notes = listQueueEntries(made.stateRoot, IDENTITY).filter((entry) => entry.idempotencyKey.startsWith('answered-'));
    expect(notes.map((note) => [note.channel, note.conversationId, note.text])).toEqual([
      ['signal', '99887766', `Prompt ${i.id} was answered via ntfy: Answered open a PR by ada.`],
    ]);
  });
});

describe('stranger reply cooldown', () => {
  it('cooldown: ten messages from a stranger in one cooldown are all counted and get one reply', () => {
    const made = world();
    const start = new Date('2026-12-13T10:00:00.000Z');
    const reply = REPLIES.M24({ actor: 'mallory' });
    const told: Array<string | null> = [];
    for (let n = 0; n < 10; n += 1) told.push(notApproverReply(made.stateRoot, IDENTITY, 'mallory', reply, new Date(start.getTime() + n * 30_000)));
    expect(told).toEqual([reply, ...Array.from({ length: 9 }, () => null)]);
    const counted = readApprovalIndex(made.stateRoot, IDENTITY, start);
    if (!counted.ok) throw new Error(counted.reason);
    expect(counted.value.index.notApprover.mallory).toMatchObject({ failures: 10, lastReplyAt: start.toISOString() });
    // Another stranger has a cooldown of their own.
    expect(notApproverReply(made.stateRoot, IDENTITY, 'eve', REPLIES.M24({ actor: 'eve' }), start)).toBe(REPLIES.M24({ actor: 'eve' }));
    // The next refusal of that same millisecond is inside the cooldown too.
    expect(notApproverReply(made.stateRoot, IDENTITY, 'eve', REPLIES.M24({ actor: 'eve' }), start)).toBeNull();
    // A broken index costs the cooldown and never the reply.
    writeFileSync(approvalsFile(made.stateRoot, IDENTITY), 'not json');
    expect(notApproverReply(made.stateRoot, IDENTITY, 'mallory', reply, new Date(start.getTime() + 60_000))).toBe(reply);
  });

  it('cooldown: ten presses from a stranger in one cooldown are all counted and get one reply', () => {
    const made = world();
    const i = item(made, ['merge', 'open a PR']);
    const direct: ChannelConversation = { id: '81234567', isGroup: false };
    const start = new Date('2026-12-13T10:00:00.000Z');
    prompt(made, i.id, 'telegram', direct.id, start);
    const press = (at: Date) =>
      answerFromChat({
        stateRoot: made.stateRoot,
        identity: IDENTITY,
        channel: 'telegram',
        conversation: direct,
        actor: 'mallory',
        actionId: actionIdFor(i.id, 1),
        text: '',
        delivered: () => true,
        answer: answererVia(made, 'telegram', 'mallory'),
        now: at,
      });
    const replies: Array<string | null> = [];
    for (let n = 0; n < 10; n += 1) {
      const outcome = press(new Date(start.getTime() + n * 30_000));
      if (!outcome.ok || outcome.value.kind !== 'reply') throw new Error('expected a reply outcome');
      expect(outcome.value.reason).toBe('answer-not-approver');
      replies.push(outcome.value.text);
    }
    expect(replies.filter((text) => text !== null)).toEqual([REPLIES.M14({ actor: 'mallory' })]);
    expect(replies[0]).toBe(REPLIES.M14({ actor: 'mallory' }));
    const counted = readApprovalIndex(made.stateRoot, IDENTITY, start);
    if (!counted.ok) throw new Error(counted.reason);
    expect(counted.value.index.notApprover.mallory).toMatchObject({ failures: 10, lastReplyAt: start.toISOString() });

    // Once the cooldown has passed the stranger is told again, and the count keeps climbing.
    const later = new Date(start.getTime() + NOT_APPROVER_REPLY_COOLDOWN_MS);
    const again = press(later);
    expect(again).toMatchObject({ ok: true, value: { kind: 'reply', text: REPLIES.M14({ actor: 'mallory' }), reason: 'answer-not-approver' } });
    const recounted = readApprovalIndex(made.stateRoot, IDENTITY, later);
    if (!recounted.ok) throw new Error(recounted.reason);
    expect(recounted.value.index.notApprover.mallory).toMatchObject({ failures: 11, lastReplyAt: later.toISOString() });
    expect(readNeedsYouItem(made.stateRoot, IDENTITY, i.id)).toMatchObject({ ok: true, value: { answer: null } });
  });

  it('cooldown: a count row written before replies were rate-limited replies once, and a damaged reply time is dropped', () => {
    const made = world();
    const at = new Date('2026-12-13T10:00:00.000Z');
    ensureChannelState(made.stateRoot, IDENTITY);
    writeFileSync(approvalsFile(made.stateRoot, IDENTITY), JSON.stringify({ schemaVersion: 1, prompts: {}, notApprover: { mallory: { failures: 3, lastAt: '2026-12-12T10:00:00.000Z' }, eve: { failures: 1, lastAt: '2026-12-12T10:00:00.000Z', lastReplyAt: 'not a time' } } }));
    const first = countNotApprover(made.stateRoot, IDENTITY, 'mallory', at);
    expect(first).toMatchObject({ ok: true, value: { failures: 4, lastReplyAt: at.toISOString() } });
    const second = countNotApprover(made.stateRoot, IDENTITY, 'mallory', new Date(at.getTime() + 1_000));
    expect(second).toMatchObject({ ok: true, value: { failures: 5, lastReplyAt: at.toISOString() } });
    expect(countNotApprover(made.stateRoot, IDENTITY, 'eve', at)).toMatchObject({ ok: true, value: { failures: 2, lastReplyAt: at.toISOString() } });
  });
});

// ───────────────────────────────────────────────────────────────────
// 3. WHAT A CHAT MAY ANSWER
// ───────────────────────────────────────────────────────────────────

/** One open approval with the action it shows, prepared as a run prepares it. */
function approval(made: BotWorld, question: string, action: unknown): NeedsYouItem {
  const open = item(made, null);
  const prepared = prepareApprovalItem({ ...open, question, asks: undefined }, action);
  if (!prepared.ok) throw new Error(prepared.reason);
  const stored = writeNeedsYouItem(made.stateRoot, prepared.value);
  if (!stored.ok) throw new Error(stored.reason);
  return prepared.value;
}

/** Queue the message of an approval as delivery does, or another text in its place. */
function sendApproval(made: BotWorld, asked: NeedsYouItem, channel: ChannelName, conversation: string, text = approvalText(approvalQuestionOf(asked, null), channel).text): void {
  const queued = enqueueChannel({ stateRoot: made.stateRoot, identity: IDENTITY, key: noticeKey(asked.runId, channel), channel, conversationId: conversation, text, itemId: asked.id, runId: asked.runId });
  if (!queued.ok) throw new Error(queued.reason);
}

const DIRECT: ChannelConversation = { id: '81234567', isGroup: false };

describe('what a chat may answer', () => {
  it('reads the choices from what the question asks for and never offers a reply beside an action', () => {
    const made = world();
    expect(chatAsk(item(made, ['merge', 'open a PR']), 'telegram')).toEqual({ kind: 'answer', choices: ['merge', 'open a PR'], words: false });
    expect(chatAsk(item(made, null), 'telegram')).toEqual({ kind: 'answer', choices: ['YES', 'NO'], words: true });
    expect(chatAsk(item(made, null, { question: 'Which channel?' }), 'telegram')).toEqual({ kind: 'answer', choices: [], words: true });
    // A mail answers with a choice alone, so words cannot come back from it.
    expect(chatAsk(item(made, null, { question: 'Which channel?' }), 'email')).toEqual({ kind: 'answer', choices: [], words: false });
    expect(chatAsk({ ...approval(made, 'Delete the old build?', { command: 'rm -r dist' }), options: ['go', 'stop'] }, 'telegram')).toEqual({ kind: 'approval' });
    expect(chatAsk(item(made, ['merge'], { asks: undefined }), 'telegram')).toEqual({ kind: 'approval' });
  });

  it('offers reject alone for a skill and a test, and both words for a memory', () => {
    const made = world();
    const proposed = item(made, ['confirm', 'reject']);
    expect(chatAsk({ ...proposed, kind: 'skill-proposal' }, 'telegram')).toMatchObject({ choices: ['reject'] });
    expect(chatAsk({ ...proposed, kind: 'fixture-candidate' }, 'telegram')).toMatchObject({ choices: ['reject'] });
    expect(chatAsk({ ...proposed, kind: 'memory-proposal' }, 'telegram')).toMatchObject({ choices: ['confirm', 'reject'] });
  });

  it('draws a single NO by its word', () => {
    expect(drawnButtonLabels(['NO'])).toEqual(['NO']);
    expect(drawnButtonLabels(['reject'])).toEqual(['1  reject']);
  });

  it.each([
    ['Delete the old build?', 'rm -r dist', 'delete', null],
    ['Delete the old build?', 'npm run deploy', null, { row: 'other', command: 'deploy', question: 'delete' }],
    ['Delete the deployment folder?', 'npm run deploy', null, { row: 'other', command: 'deploy', question: 'delete' }],
    ['Delete the old build?', 'rm -r dist && npm run deploy', 'delete', { row: 'also', command: 'deploy', question: 'delete' }],
    ['Go on?', 'rm -r dist', null, { row: 'unsaid', command: 'delete', question: null }],
    ['Delete the old build?', './clean.sh', null, { row: 'not-shown', command: null, question: 'delete' }],
    ['Go on?', './clean.sh', null, null],
  ])('reads %s beside %s', (question, command, kind, clash) => {
    const asked = approval(world(), question, { command });
    expect(kindShownOf(asked)).toBe(kind);
    expect(clashOf(asked)).toEqual(clash);
  });

  it('takes the kind of details from the question alone and names none for a plan', () => {
    const made = world();
    expect(kindShownOf(approval(made, 'Post the note to #releases?', { channel: '#releases', text: 'out' }))).toBe('post');
    expect(kindShownOf(approval(made, 'Delete the old build?', { plan: ['Delete it'] }))).toBeNull();
    expect(kindShownOf(approval(made, 'Delete the old build?', {}))).toBeNull();
  });

  it('stores YES and NO only when the queued message is the one that shows everything', () => {
    const made = world();
    const whole = approval(made, 'Delete the old build?', { command: 'rm -r dist' });
    sendApproval(made, whole, 'telegram', DIRECT.id);
    expect(prompt(made, whole.id, 'telegram', DIRECT.id).choices).toEqual(['YES', 'NO']);

    const changed = approval(made, 'Delete the old build?', { command: 'rm -r dist' });
    sendApproval(made, changed, 'telegram', DIRECT.id, approvalText(approvalQuestionOf(changed, { state: 'read', files: [{}] }), 'telegram').text);
    expect(prompt(made, changed.id, 'telegram', DIRECT.id).choices).toEqual(['NO']);

    const unsent = approval(made, 'Delete the old build?', { command: 'rm -r dist' });
    expect(prompt(made, unsent.id, 'telegram', DIRECT.id).choices).toEqual(['NO']);
  });

  it('takes no typed yes where only NO was offered, and a 1 there is the NO', () => {
    const made = world();
    const long = approval(made, 'Delete the old build?', { command: `rm -r ${'x'.repeat(5000)}` });
    sendApproval(made, long, 'telegram', DIRECT.id);
    prompt(made, long.id, 'telegram', DIRECT.id);
    const a = answerer(made);
    expect(ask(made, { channel: 'telegram', conversation: DIRECT, answer: a.fn, text: 'yes' })).toEqual({
      kind: 'reply', text: yesNotTakenReply({ itemId: long.id, numbersOnly: false }), itemId: long.id, reason: 'approval-not-shown',
    });
    expect(a.calls.count).toBe(0);
    expect(ask(made, { channel: 'telegram', conversation: DIRECT, answer: a.fn, text: '1' })).toMatchObject({ text: REPLIES.M07({ choice: 'NO', itemId: long.id, actor: 'ada' }) });
    expect(readNeedsYouItem(made.stateRoot, IDENTITY, long.id)).toMatchObject({ ok: true, value: { answer: { text: 'no', scope: 'deny' } } });
  });

  it('keeps what each chat was offered when one shows the action whole and another does not', () => {
    const made = world();
    const asked = approval(made, 'Delete the old build?', { command: `rm -r ${'x'.repeat(2500)}` });
    sendApproval(made, asked, 'telegram', DIRECT.id);
    sendApproval(made, asked, 'signal', '99887766');
    const target: EscalationTarget = { channel: 'signal', conversation: '99887766', chatThreadId: null, text: 'x', notifyOnly: false };
    expect(writeEscalation({ stateRoot: made.stateRoot, identity: IDENTITY, itemId: asked.id, runId: asked.runId, afterMs: 60_000, targets: [target], first: { channel: 'signal', conversation: '99887766' } }).ok).toBe(true);
    expect(prompt(made, asked.id, 'telegram', DIRECT.id).choices).toEqual(['YES', 'NO']);
    expect(prompt(made, asked.id, 'signal', '99887766').choices).toEqual(['NO']);

    const a = answerer(made);
    expect(ask(made, { channel: 'signal', conversation: { id: '99887766', isGroup: false }, answer: a.fn, text: 'yes' })).toMatchObject({ reason: 'approval-not-shown' });
    expect(a.calls.count).toBe(0);
  });

  it('answers nothing on a press whose message is gone', () => {
    const made = world();
    const asked = approval(made, 'Delete the old build?', { command: 'rm -r dist' });
    const a = answerer(made);
    expect(ask(made, { channel: 'telegram', conversation: DIRECT, answer: a.fn, actionId: actionIdFor(asked.id, 1) })).toMatchObject({ reason: 'approval-not-shown' });
    expect(a.calls.count).toBe(0);
  });

  /** One batch item held by a telegram chat, with the first question also in the legacy fields. */
  function batchPrompt(made: BotWorld): NeedsYouItem {
    const asked = item(made, ['email', 'chat'], {
      question: 'Which channel should hold the notes?',
      questions: [
        { id: 'q1', text: 'Which channel should hold the notes?', required: true, options: [{ label: 'email', description: null }, { label: 'chat', description: null }], asks: 'answer' },
        { id: 'q2', text: 'Which notes folder should I use?', required: true, options: null, asks: 'answer' },
      ],
    });
    expect(prompt(made, asked.id, 'telegram', DIRECT.id).choices).toEqual([]);
    return asked;
  }

  it('refuses a bare number for a batch prompt as a chat line', () => {
    const made = world();
    const asked = batchPrompt(made);
    const a = answerer(made);
    expect(ask(made, { channel: 'telegram', conversation: DIRECT, answer: a.fn, text: '1' })).toEqual({ kind: 'chat' });
    expect(a.calls.count).toBe(0);
    expect(readNeedsYouItem(made.stateRoot, IDENTITY, asked.id)).toMatchObject({ ok: true, value: { answer: null } });
  });

  it('refuses a press for a batch prompt with a pointer to the app', () => {
    const made = world();
    const asked = batchPrompt(made);
    const a = answerer(made);
    expect(ask(made, { channel: 'telegram', conversation: DIRECT, answer: a.fn, actionId: actionIdFor(asked.id, 1) })).toMatchObject({ kind: 'reply', text: BATCH_CHAT_REPLY, itemId: asked.id, reason: 'batch-needs-answers' });
    expect(a.calls.count).toBe(0);
    expect(readNeedsYouItem(made.stateRoot, IDENTITY, asked.id)).toMatchObject({ ok: true, value: { answer: null } });
  });
});

describe('an answer in words', () => {
  it.each(['#releases, but only the short one', 'yes', '2'])('hands %s to the bot as a plain answer that approves nothing', (text) => {
    const made = world();
    const asked = item(made, null, { question: 'Which channel should I post to?' });
    expect(prompt(made, asked.id, 'telegram', DIRECT.id).choices).toEqual([]);
    const a = answerer(made);
    expect(ask(made, { channel: 'telegram', conversation: DIRECT, answer: a.fn, text: ` ${text} ` })).toMatchObject({ kind: 'reply', text: REPLIES.M07({ choice: null, itemId: asked.id, actor: 'ada' }) });
    const stored = readNeedsYouItem(made.stateRoot, IDENTITY, asked.id);
    if (!stored.ok) throw new Error(stored.reason);
    expect(stored.value.answer?.text).toBe(text);
    expect(stored.value.grants ?? null).toBeNull();
  });

  it('leaves an address, a reset and a group line to the chat', () => {
    const made = world();
    const asked = item(made, null, { question: 'Which channel should I post to?' });
    prompt(made, asked.id, 'telegram', DIRECT.id);
    const a = answerer(made);
    for (const text of ['@manual-ok do the rest', '/reset']) expect(ask(made, { channel: 'telegram', conversation: DIRECT, answer: a.fn, text })).toEqual({ kind: 'chat' });
    expect(ask(made, { channel: 'telegram', conversation: { ...DIRECT, isGroup: true }, answer: a.fn, text: '#releases' })).toEqual({ kind: 'chat' });
    expect(a.calls.count).toBe(0);
  });

  it('never gives words to an approval, and answers neither of two questions', () => {
    const made = world();
    const asked = approval(made, 'Delete the old build?', { command: 'rm -r dist' });
    sendApproval(made, asked, 'telegram', DIRECT.id);
    prompt(made, asked.id, 'telegram', DIRECT.id);
    const a = answerer(made);
    expect(ask(made, { channel: 'telegram', conversation: DIRECT, answer: a.fn, text: 'sure, go on' })).toEqual({ kind: 'chat' });

    const ids = ['Which channel?', 'Which day?'].map((question) => {
      const open = item(made, null, { question });
      prompt(made, open.id, 'telegram', DIRECT.id, new Date(Date.now() + 1000 * question.length));
      return open.id;
    });
    const told = ask(made, { channel: 'telegram', conversation: DIRECT, answer: a.fn, text: 'Tuesday' });
    expect(told).toMatchObject({ reason: 'reply-ambiguous' });
    for (const id of ids) expect(told.kind === 'reply' && told.text).toContain(id);
    expect(a.calls.count).toBe(0);
  });

  it('works in the terminal too, where a question that offers NO alone takes no yes', async () => {
    const made = world();
    const wanted = item(made, null, { question: 'Which channel should I post to?' });
    const long = approval(made, 'Delete the old build?', { command: 'rm -r dist' });
    const printed: string[] = [];
    const run = (open: NeedsYouItem, choices: string[], words: boolean): ReturnType<typeof createTerminalTransport> => createTerminalTransport({
      stateRoot: made.stateRoot, identity: IDENTITY, checkoutRoot: made.checkoutRoot, env: made.env, resolveEnv: made.env, osUser: 'ada',
      input: Readable.from([]), output: { write: (text) => printed.push(text) },
      listOpen: () => [{ itemId: open.id, botId: open.botId, options: null, choices, words, expiresAt: open.expiresAt, text: open.question }],
      knownSecrets: () => ({ ok: false, reason: 'unused' }), drainRequest: async () => null,
    });

    const asking = run(wanted, [], true);
    asking.refresh();
    await asking.handleLine('yes');
    expect(readNeedsYouItem(made.stateRoot, IDENTITY, wanted.id)).toMatchObject({ ok: true, value: { answer: { text: 'yes', surface: 'channel:terminal' } } });

    const refusing = run(long, ['NO'], false);
    refusing.refresh();
    await refusing.handleLine('yes');
    expect(printed.join('')).toContain(yesNotTakenReply({ itemId: long.id, numbersOnly: false }));
    expect(readNeedsYouItem(made.stateRoot, IDENTITY, long.id)).toMatchObject({ ok: true, value: { answer: null } });
  });
});
