// ───────────────────────────────────────────────────────────────────
// MODULE: Approval Narrowing Tests
// ───────────────────────────────────────────────────────────────────
//
// An approval for an action with no later gate is bound to the digest
// of its exact arguments and to one use through a random nonce, and a
// standing grant for such a kind is issued only from the terminal.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';

import { createHash } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';

import {
  ACTION_KINDS,
  ALL_ACTION_KINDS,
  UNGATED_ACTION_KINDS,
  classifyAction,
  isUngatedActionKind,
} from '../lib/action-kind.js';
import { answerItem } from '../lib/answer.js';
import {
  argsDigestOf,
  canonicalArguments,
  decideApproval,
  newApprovalNonce,
} from '../lib/approval-ladder.js';
import { rosterAdd } from '../lib/channel-link.js';
import { deliveryMessage } from '../lib/delivery.js';
import {
  needsYouExpiry,
  prepareApprovalItem,
  readNeedsYouItem,
  useApproval,
  writeNeedsYouItem,
} from '../lib/needs-you.js';
import { grantsFolder, needsYouFile, readLiveGrant } from '../lib/state-root.js';
import { botWorld, IDENTITY } from './runner-support.js';
import { cleanupTemp } from './support.js';

import type { NeedsYouGrant, NeedsYouItem } from '../lib/needs-you.js';
import type { RunRecord } from '../lib/run-record.js';
import type { BotWorld } from './runner-support.js';

afterEach(cleanupTemp);

let sequence = 0;

function nextId(): string {
  sequence += 1;
  return `narrow-${sequence}`;
}

function baseItem(overrides: Partial<NeedsYouItem> = {}): NeedsYouItem {
  const now = new Date();
  const id = overrides.id ?? nextId();
  const question = overrides.question ?? 'Email the weekly notes to the team?';
  const classified = classifyAction(question);
  if (!classified.ok) throw new Error(`${classified.reason}${classified.detail !== undefined ? `: ${classified.detail}` : ''}`);
  const grants: NeedsYouGrant = {
    kind: classified.value,
    action: question.slice(0, 120),
    rung: decideApproval({ kind: classified.value }).rung,
    scope: null,
    grantedBy: null,
    grantedAt: null,
  };
  return {
    id,
    runId: id,
    botId: 'manual-ok',
    identity: IDENTITY,
    question,
    options: null,
    createdAt: now.toISOString(),
    expiresAt: needsYouExpiry(now, 7),
    evidence: [],
    prompt: 'The parked prompt.',
    specFolder: null,
    answer: null,
    resumeRequestId: null,
    grants,
    ...overrides,
  };
}

function store(world: BotWorld, item: NeedsYouItem): NeedsYouItem {
  const written = writeNeedsYouItem(world.stateRoot, item);
  if (!written.ok) throw new Error(`${written.reason}${written.detail !== undefined ? `: ${written.detail}` : ''}`);
  return item;
}

function approved(world: BotWorld, item: NeedsYouItem, actor = 'ada'): NeedsYouItem {
  const answered = answerItem({
    checkoutRoot: world.checkoutRoot,
    itemId: item.id,
    text: 'approve',
    env: world.env,
    surface: 'terminal',
    actor,
    resume: false,
  });
  if (!answered.ok) throw new Error(`${answered.reason}${answered.detail !== undefined ? `: ${answered.detail}` : ''}`);
  const read = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
  if (!read.ok) throw new Error(`${read.reason}${read.detail !== undefined ? `: ${read.detail}` : ''}`);
  return read.value;
}

function stored(world: BotWorld, item: NeedsYouItem): NeedsYouItem {
  const read = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
  if (!read.ok) throw new Error(`${read.reason}${read.detail !== undefined ? `: ${read.detail}` : ''}`);
  return read.value;
}

function preparedAndApproved(world: BotWorld, args: unknown, question?: string): NeedsYouItem {
  const prepared = prepareApprovalItem(baseItem(question === undefined ? {} : { question }), args);
  store(world, prepared);
  return approved(world, prepared);
}

function minimalRecord(item: NeedsYouItem): RunRecord {
  return {
    identity: { repository: IDENTITY, botId: item.botId, runId: item.id },
    exit: { reason: 'awaiting-decision', class: 'operator', needsYouItemId: item.id, refusal: null },
    evidence: { worktree: null, worktreePath: null, branch: null },
  } as unknown as RunRecord;
}

describe('ungated action kinds', () => {
  it('names send, merge, deploy and credentials as the kinds with no later gate', () => {
    expect(UNGATED_ACTION_KINDS).toEqual(['send', 'merge', 'deploy', 'credentials']);
    for (const kind of UNGATED_ACTION_KINDS) {
      expect(ALL_ACTION_KINDS, kind).toContain(kind);
      expect(isUngatedActionKind(kind), kind).toBe(true);
    }
    for (const kind of ['pay', 'delete', 'share', 'post', 'other']) {
      expect(isUngatedActionKind(kind), kind).toBe(false);
    }
    expect(ACTION_KINDS).toEqual(['pay', 'credentials', 'delete', 'send', 'share', 'post']);
    expect(classifyAction('Merge the fix branch?')).toEqual({ ok: true, value: 'merge' });
    expect(classifyAction('Deploy the app to production?')).toEqual({ ok: true, value: 'deploy' });
  });

  it('canonicalizes arguments and hashes exactly the canonical JSON as sha256', () => {
    const args = { b: 1, a: { d: [3, { f: 2, e: 1 }], c: 'text' } };
    const reordered = { a: { c: 'text', d: [3, { e: 1, f: 2 }] }, b: 1 };
    expect(canonicalArguments(args)).toBe('{"a":{"c":"text","d":[3,{"e":1,"f":2}]},"b":1}');
    expect(canonicalArguments(reordered)).toBe(canonicalArguments(args));
    expect(canonicalArguments()).toBe('{}');
    expect(canonicalArguments(null)).toBe('{}');

    const expected = `sha256:${createHash('sha256').update(canonicalArguments(args)).digest('hex')}`;
    expect(argsDigestOf(args)).toBe(expected);
    expect(argsDigestOf(reordered)).toBe(expected);
    expect(argsDigestOf({ value: 'A' })).not.toBe(argsDigestOf({ value: 'B' }));
    expect(argsDigestOf()).toBe(argsDigestOf({}));
    expect(argsDigestOf()).toMatch(/^sha256:[0-9a-f]{64}$/);
  });

  it('draws a fresh 128-bit nonce as 32 random hex characters', () => {
    const first = newApprovalNonce();
    const second = newApprovalNonce();
    expect(first).toMatch(/^[0-9a-f]{32}$/);
    expect(second).toMatch(/^[0-9a-f]{32}$/);
    expect(first).not.toBe(second);
  });

  it('binds an ungated item at ask time and renders the arguments for chat', () => {
    const world = botWorld();
    const args = { recipient: 'ops@example.com', subject: 'Weekly notes' };
    const item = prepareApprovalItem(baseItem(), args);
    expect(item.argsDigest).toBe(argsDigestOf(args));
    expect(item.nonce).toMatch(/^[0-9a-f]{32}$/);
    expect(item.nonceSpentAt).toBeNull();
    expect(item.question).toContain('Email the weekly notes to the team?');
    expect(item.question).toContain('"recipient":"ops@example.com"');
    expect(item.question).toContain('"subject":"Weekly notes"');

    store(world, item);
    const read = stored(world, item);
    expect(read.argsDigest).toBe(item.argsDigest);
    expect(read.nonce).toBe(item.nonce);
    const message = deliveryMessage(minimalRecord(read), read, world.stateRoot, { HOME: world.home });
    expect(message.body).toContain('"recipient":"ops@example.com"');
    expect(message.body).toContain('"subject":"Weekly notes"');

    const gated = baseItem({ question: 'Pay the invoice?' });
    expect(prepareApprovalItem(gated, args)).toBe(gated);
    expect(prepareApprovalItem(baseItem(), args).nonce).not.toBe(item.nonce);
  });

  it('shows the first 2 KB of large arguments with a note while digesting all of them', () => {
    const longA = `${'x'.repeat(70_000)}a`;
    const longB = `${'x'.repeat(70_000)}b`;
    const argsA = { body: longA };
    const argsB = { body: longB };
    expect(argsDigestOf(argsA)).not.toBe(argsDigestOf(argsB));

    const item = prepareApprovalItem(baseItem({ question: 'Send the report?' }), argsA);
    expect(item.argsDigest).toBe(argsDigestOf(argsA));
    const canonical = canonicalArguments(argsA);
    expect(Buffer.byteLength(canonical, 'utf8')).toBeGreaterThan(65_536);
    expect(item.question).toContain('2 KB');
    expect(item.question).toContain('truncated');
    expect(item.question).toContain(canonical.slice(0, 2048));
    expect(item.question).not.toContain(canonical.slice(0, 2049));
  });
});

describe('point of use', () => {
  it('approves empty arguments under the empty object digest and spends the nonce', () => {
    const world = botWorld();
    const prepared = prepareApprovalItem(baseItem({ question: 'Send the report?' }));
    expect(prepared.argsDigest).toBe(argsDigestOf({}));
    expect(prepared.question).toContain('Arguments: {}');
    store(world, prepared);
    const item = approved(world, prepared);

    const first = useApproval({ stateRoot: world.stateRoot, identity: IDENTITY, itemId: item.id, args: {}, nonce: item.nonce as string });
    expect(first.ok).toBe(true);
    if (first.ok) expect(typeof first.value.nonceSpentAt).toBe('string');
    const afterFirst = stored(world, item);
    expect(typeof afterFirst.nonceSpentAt).toBe('string');

    const second = useApproval({ stateRoot: world.stateRoot, identity: IDENTITY, itemId: item.id, args: {}, nonce: item.nonce as string });
    expect(second).toMatchObject({ ok: false, reason: 'approval-reused' });
  });

  it('refuses a reused nonce with approval-reused and records it spent in one write', () => {
    const world = botWorld();
    const args = { to: 'ops@example.com', message: 'Weekly notes' };
    const item = preparedAndApproved(world, args);
    expect(item.argsDigest).toBe(argsDigestOf(args));
    expect(item.nonceSpentAt ?? null).toBeNull();

    const first = useApproval({ stateRoot: world.stateRoot, identity: IDENTITY, itemId: item.id, args, nonce: item.nonce as string });
    expect(first.ok).toBe(true);
    const spent = JSON.parse(readFileSync(needsYouFile(world.stateRoot, IDENTITY, item.id), 'utf8')) as NeedsYouItem;
    expect(typeof spent.nonceSpentAt).toBe('string');
    if (first.ok) expect(first.value.nonceSpentAt).toBe(spent.nonceSpentAt);

    const second = useApproval({ stateRoot: world.stateRoot, identity: IDENTITY, itemId: item.id, args, nonce: item.nonce as string });
    expect(second).toMatchObject({ ok: false, reason: 'approval-reused' });
    expect(stored(world, item).nonceSpentAt).toBe(spent.nonceSpentAt);
  });

  it('refuses a different argument digest with approval-args-mismatch without spending the nonce', () => {
    const world = botWorld();
    const argsA = { to: 'ops@example.com', message: 'Message A' };
    const argsB = { to: 'ops@example.com', message: 'Message B' };
    const item = preparedAndApproved(world, argsA);

    const mismatch = useApproval({ stateRoot: world.stateRoot, identity: IDENTITY, itemId: item.id, args: argsB, nonce: item.nonce as string });
    expect(mismatch).toMatchObject({ ok: false, reason: 'approval-args-mismatch' });
    expect(stored(world, item).nonceSpentAt ?? null).toBeNull();

    const reordered = { message: 'Message A', to: 'ops@example.com' };
    const first = useApproval({ stateRoot: world.stateRoot, identity: IDENTITY, itemId: item.id, args: reordered, nonce: item.nonce as string });
    expect(first.ok).toBe(true);
    const second = useApproval({ stateRoot: world.stateRoot, identity: IDENTITY, itemId: item.id, args: argsA, nonce: item.nonce as string });
    expect(second).toMatchObject({ ok: false, reason: 'approval-reused' });
  });

  it('refuses an unknown nonce, an unapproved item, a denied item and a torn approval file', () => {
    const world = botWorld();
    const args = { to: 'ops@example.com', message: 'Weekly notes' };
    const prepared = prepareApprovalItem(baseItem(), args);
    store(world, prepared);

    const unapproved = useApproval({ stateRoot: world.stateRoot, identity: IDENTITY, itemId: prepared.id, args, nonce: prepared.nonce as string });
    expect(unapproved).toMatchObject({ ok: false, reason: 'approval-unapproved' });

    const approvedItem = approved(world, prepared);
    const wrongNonce = useApproval({ stateRoot: world.stateRoot, identity: IDENTITY, itemId: approvedItem.id, args, nonce: '0'.repeat(32) });
    expect(wrongNonce).toMatchObject({ ok: false, reason: 'approval-nonce-invalid' });
    expect(stored(world, approvedItem).nonceSpentAt ?? null).toBeNull();

    const deniedPrepared = prepareApprovalItem(baseItem(), args);
    store(world, deniedPrepared);
    const deniedAnswer = answerItem({
      checkoutRoot: world.checkoutRoot,
      itemId: deniedPrepared.id,
      text: 'no',
      env: world.env,
      surface: 'terminal',
      actor: 'ada',
      resume: false,
    });
    expect(deniedAnswer.ok).toBe(true);
    const denied = useApproval({ stateRoot: world.stateRoot, identity: IDENTITY, itemId: deniedPrepared.id, args, nonce: deniedPrepared.nonce as string });
    expect(denied).toMatchObject({ ok: false, reason: 'approval-denied' });

    const tornPrepared = prepareApprovalItem(baseItem(), args);
    store(world, tornPrepared);
    const tornApproved = approved(world, tornPrepared);
    writeFileSync(needsYouFile(world.stateRoot, IDENTITY, tornApproved.id), '{ broken');
    const torn = useApproval({ stateRoot: world.stateRoot, identity: IDENTITY, itemId: tornApproved.id, args, nonce: tornApproved.nonce as string });
    expect(torn).toMatchObject({ ok: false, reason: 'approval-unreadable' });

    const legacy = store(world, baseItem({ question: 'Send the weekly notes?' }));
    const legacyApproved = approved(world, legacy);
    const unbound = useApproval({ stateRoot: world.stateRoot, identity: IDENTITY, itemId: legacyApproved.id, args, nonce: 'unused' });
    expect(unbound).toMatchObject({ ok: false, reason: 'approval-unreadable' });
  });

  it('leaves gated kinds unchanged at ask time and at use', () => {
    const world = botWorld();
    const gated = baseItem({ question: 'Pay the invoice?' });
    expect(prepareApprovalItem(gated, { amount: 10 })).toBe(gated);
    expect(gated.argsDigest).toBeUndefined();
    expect(gated.nonce).toBeUndefined();
    store(world, gated);
    const item = approved(world, gated);
    expect(item.argsDigest).toBeUndefined();
    expect(item.nonceSpentAt ?? null).toBeNull();

    const first = useApproval({ stateRoot: world.stateRoot, identity: IDENTITY, itemId: item.id, args: { amount: 10 } });
    const second = useApproval({ stateRoot: world.stateRoot, identity: IDENTITY, itemId: item.id, args: { amount: 999 }, nonce: 'anything' });
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    expect(stored(world, item).nonceSpentAt ?? null).toBeNull();
  });
});

describe('terminal-only standing grants', () => {
  it('refuses always from channel surfaces for an ungated kind and grants it from the terminal', () => {
    const world = botWorld();
    expect(rosterAdd(world.stateRoot, IDENTITY, 'ada', 'owner').ok).toBe(true);
    const prepared = prepareApprovalItem(baseItem(), { to: 'ops@example.com' });
    store(world, prepared);

    for (const surface of ['channel', 'channel:telegram'] as const) {
      const refused = answerItem({
        checkoutRoot: world.checkoutRoot,
        itemId: prepared.id,
        text: 'approve',
        env: world.env,
        surface,
        actor: 'ada',
        scope: 'always',
        expires: 1,
      });
      expect(refused, surface).toMatchObject({ ok: false, reason: 'grant-terminal-only', detail: 'send' });
      const after = stored(world, prepared);
      expect(after.answer, surface).toBeNull();
      expect(after.grants?.scope, surface).toBeNull();
      expect(readLiveGrant(world.stateRoot, IDENTITY, 'manual-ok', 'send'), surface).toBeNull();
      expect(existsSync(grantsFolder(world.stateRoot, IDENTITY)), surface).toBe(false);
    }

    const terminal = answerItem({
      checkoutRoot: world.checkoutRoot,
      itemId: prepared.id,
      text: 'approve',
      env: world.env,
      surface: 'terminal',
      actor: 'ada',
      scope: 'always',
      expires: 1,
      resume: false,
    });
    expect(terminal.ok).toBe(true);
    const after = stored(world, prepared);
    expect(after.answer?.text).toBe('approve');
    expect(after.grants?.scope).toBe('once');
    const grant = readLiveGrant(world.stateRoot, IDENTITY, 'manual-ok', 'send');
    expect(grant).not.toBeNull();
    expect(grant?.grantedBy).toBe('ada');
  });

  it('keeps always from a channel working for a gated kind', () => {
    const world = botWorld();
    expect(rosterAdd(world.stateRoot, IDENTITY, 'ada', 'owner').ok).toBe(true);
    const item = store(world, baseItem({ question: 'Pay the invoice?' }));

    const given = answerItem({
      checkoutRoot: world.checkoutRoot,
      itemId: item.id,
      text: 'approve',
      env: world.env,
      surface: 'channel:telegram',
      actor: 'ada',
      scope: 'always',
      expires: 1,
      resume: false,
    });
    expect(given.ok).toBe(true);
    expect(readLiveGrant(world.stateRoot, IDENTITY, 'manual-ok', 'pay')).not.toBeNull();
    expect(stored(world, item).grants?.scope).toBe('once');
  });
});
