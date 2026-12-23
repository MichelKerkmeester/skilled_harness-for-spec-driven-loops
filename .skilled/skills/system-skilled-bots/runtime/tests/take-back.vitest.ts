// ───────────────────────────────────────────────────────────────────
// MODULE: Take Back Tests
// ───────────────────────────────────────────────────────────────────
//
// An answer can be taken back until its run has started. Either the question
// is open again or the run goes on, never both and never neither.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { answerItem, takeBackAnswer } from '../lib/answer.js';
import { needsYouState, prepareApprovalItem, readNeedsYouItem, writeNeedsYouItem } from '../lib/needs-you.js';
import { claimRequest, finishRequest, notDueYet, readClaimed, retryRequest } from '../lib/request-queue.js';
import { eventDigest } from '../lib/request-record.js';
import { listLiveGrants } from '../lib/state-root.js';
import { entries, queueOf, writeItem } from './queue-support.js';
import { botWorld, IDENTITY } from './runner-support.js';
import { cleanupTemp } from './support.js';

import type { NeedsYouItem } from '../lib/needs-you.js';
import type { BotWorld } from './runner-support.js';

afterEach(cleanupTemp);

const NOW = new Date();

/** An open approval for one delete command, as the runtime stores it. */
function approval(world: BotWorld, folder = 'drafts', options: { createdAt?: Date; expiryDays?: number } = {}): NeedsYouItem {
  const prepared = prepareApprovalItem({ ...writeItem(world, 'manual-ok', { question: 'Delete the old drafts?', ...options }), options: null, grants: { kind: 'delete', action: 'Delete the old drafts?', rung: 'kind', scope: null, grantedBy: null, grantedAt: null } }, { command: `rm -r ${folder}` });
  if (!prepared.ok) throw new Error(prepared.reason);
  const written = writeNeedsYouItem(world.stateRoot, prepared.value);
  if (!written.ok) throw new Error(written.reason);
  return prepared.value;
}

function send(world: BotWorld, itemId: string, extra: Partial<Parameters<typeof answerItem>[0]> = {}): string {
  const sent = answerItem({ checkoutRoot: world.checkoutRoot, itemId, text: 'yes', env: world.env, surface: 'terminal', actor: 'ada', now: NOW, ...extra });
  if (!sent.ok) throw new Error(`${sent.reason} ${sent.detail ?? ''}`);
  return `${sent.value.requestId}.json`;
}

function takeBack(world: BotWorld, itemId: string, extra: Partial<Parameters<typeof takeBackAnswer>[0]> = {}) {
  return takeBackAnswer({ checkoutRoot: world.checkoutRoot, itemId, env: world.env, surface: 'terminal', actor: 'ada', now: NOW, ...extra });
}

function stored(world: BotWorld, itemId: string): NeedsYouItem {
  const read = readNeedsYouItem(world.stateRoot, IDENTITY, itemId);
  if (!read.ok) throw new Error(read.reason);
  return read.value;
}

function grantIds(world: BotWorld): string[] {
  const live = listLiveGrants(world.stateRoot, IDENTITY, NOW);
  if (!live.ok) throw new Error(live.reason);
  return live.value.map((grant) => grant.grantId);
}

describe('an answer holds its run back', () => {
  it('writes the wait on the request, and none without one', () => {
    const world = botWorld();
    const held = send(world, approval(world).id, { hold: 10 });
    expect(notDueYet(queueOf(world), held, new Date(NOW.getTime() + 9_999))).toBe(true);
    expect(notDueYet(queueOf(world), held, new Date(NOW.getTime() + 10_000))).toBe(false);
    const free = send(world, approval(world, 'notes').id);
    expect(JSON.parse(readFileSync(join(queueOf(world).inbox, free), 'utf8'))).not.toHaveProperty('notBefore');
  });

  it.each([61, -1, 1.5, Number.NaN])('refuses a wait of %s seconds and writes nothing', (hold) => {
    const world = botWorld();
    const item = approval(world);
    expect(answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'yes', env: world.env, surface: 'terminal', hold })).toMatchObject({ ok: false, reason: 'hold-invalid' });
    expect(stored(world, item.id).answer).toBeNull();
  });
});

describe('an answer is taken back before its run starts', () => {
  it('opens the question as it was, drops the request and lets another answer land', () => {
    const world = botWorld();
    const item = approval(world);
    const name = send(world, item.id, { hold: 10 });
    expect(takeBack(world, item.id)).toEqual({ ok: true, value: { itemId: item.id, result: 'reopened' } });
    expect(stored(world, item.id)).toEqual(item);
    const folders = queueOf(world);
    expect([entries(folders.inbox), entries(folders.claimed)]).toEqual([[], []]);
    expect(existsSync(join(folders.seen, eventDigest(item.botId, item.id)))).toBe(false);
    // A reply that was lost can be asked for again.
    expect(takeBack(world, item.id)).toMatchObject({ ok: true, value: { result: 'reopened' } });

    expect(send(world, item.id, { text: 'Move them first.', scope: 'deny' })).toBe(name);
    expect(entries(folders.inbox)).toEqual([name]);
    expect(stored(world, item.id).answer).toMatchObject({ text: 'Move them first.', scope: 'deny' });
  });

  it('is not brought back by a caller that read it before', () => {
    const world = botWorld();
    const item = approval(world);
    send(world, item.id, { hold: 10 });
    const { answer } = stored(world, item.id);
    if (answer === null) throw new Error('no answer stored');
    send(world, item.id, { storedAt: answer.answeredAt });
    expect(takeBack(world, item.id)).toMatchObject({ ok: true, value: { result: 'reopened' } });
    expect(answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: answer.text, scope: answer.scope, env: world.env, surface: 'terminal', actor: 'ada', now: NOW, storedAt: answer.answeredAt })).toMatchObject({ ok: false, reason: 'item-answer-changed' });
    expect(stored(world, item.id).answer).toBeNull();
  });

  it('ends the permission given with it and leaves one another question gave', () => {
    const world = botWorld();
    const other = approval(world, 'notes');
    send(world, other.id, { scope: 'always', expires: 2 });
    const kept = grantIds(world);
    const item = approval(world);
    send(world, item.id, { scope: 'always', expires: 2 });
    expect(grantIds(world)).toHaveLength(2);
    expect(takeBack(world, item.id)).toMatchObject({ ok: true, value: { result: 'reopened' } });
    expect(grantIds(world)).toEqual(kept);
  });

  it('opens a question whose answer never got its request', () => {
    const world = botWorld();
    const item = approval(world);
    const name = send(world, item.id);
    expect(claimRequest(queueOf(world), name).ok).toBe(true);
    // The state a crash between the answer and its request leaves behind.
    expect(finishRequest(queueOf(world), name).ok).toBe(true);
    const open = approval(world, 'notes');
    expect(writeNeedsYouItem(world.stateRoot, { ...open, answer: { text: 'yes', answeredAt: NOW.toISOString(), by: 'ada', scope: 'once' }, grants: null }).ok).toBe(true);
    expect(takeBack(world, open.id)).toMatchObject({ ok: true, value: { result: 'reopened' } });
    expect(stored(world, open.id).answer).toBeNull();
    expect(takeBack(world, item.id)).toMatchObject({ ok: true, value: { result: 'already-started' } });
  });

  it('says expired when the question ran out of time while its answer waited, and starts nothing', () => {
    const world = botWorld();
    const item = approval(world, 'drafts', { expiryDays: 1 });
    send(world, item.id);
    const later = new Date(Date.parse(item.expiresAt) + 1);
    expect(takeBack(world, item.id, { now: later })).toMatchObject({ ok: true, value: { result: 'expired' } });
    expect(needsYouState(stored(world, item.id), later)).toBe('expired');
    expect(entries(queueOf(world).inbox)).toEqual([]);
  });
});

describe('an answer whose run has started stays', () => {
  it('leaves the answer, the permission and the request of a drain alone', () => {
    const world = botWorld();
    const item = approval(world);
    const name = send(world, item.id, { scope: 'always', expires: 2 });
    expect(claimRequest(queueOf(world), name).ok).toBe(true);
    const before = stored(world, item.id);
    expect(takeBack(world, item.id)).toMatchObject({ ok: true, value: { result: 'already-started' } });
    expect(stored(world, item.id)).toEqual(before);
    expect(grantIds(world)).toHaveLength(1);

    // A run that failed may have deleted something already, although its request waits again.
    const read = readClaimed(queueOf(world), name);
    if (!read.ok) throw new Error(read.reason);
    expect(retryRequest(queueOf(world), name, read.value).ok).toBe(true);
    expect(takeBack(world, item.id)).toMatchObject({ ok: true, value: { result: 'already-started' } });
    expect(entries(queueOf(world).inbox)).toEqual([name]);
  });
});

describe('only a person at the terminal takes an answer back', () => {
  it.each<[string, Partial<Parameters<typeof takeBackAnswer>[0]>, string]>([
    ['a chat', { surface: 'channel:telegram' }, 'take-back-terminal-only'],
    ['a bot run', { env: { AI_SESSION_CHILD: '1' } }, 'child-write-refused'],
    ['a run id of the runner', { env: { SKILLED_BOT_RUN_ID: 'r-1' } }, 'child-write-refused'],
  ])('refuses it from %s and changes nothing', (_label, extra, reason) => {
    const world = botWorld();
    const item = approval(world);
    const name = send(world, item.id);
    const before = stored(world, item.id);
    expect(takeBack(world, item.id, extra)).toMatchObject({ ok: false, reason });
    expect(stored(world, item.id)).toEqual(before);
    expect(entries(queueOf(world).inbox)).toEqual([name]);
  });

  it('refuses a review, which took effect with its answer', () => {
    const world = botWorld();
    const item = { ...writeItem(world, 'manual-ok'), kind: 'failure-notice' as const };
    expect(writeNeedsYouItem(world.stateRoot, item).ok).toBe(true);
    send(world, item.id, { text: 'dismiss' });
    expect(takeBack(world, item.id)).toMatchObject({ ok: false, reason: 'take-back-unsupported' });
    expect(takeBack(world, 'no-such-item')).toMatchObject({ ok: false, reason: 'item-unknown' });
  });
});
