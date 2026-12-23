// ───────────────────────────────────────────────────────────────────
// MODULE: Approval Narrowing Tests
// ───────────────────────────────────────────────────────────────────
//
// An approval for an action with no later gate is bound to the digest
// of its exact arguments and to one use through a random nonce, and a
// standing grant for such a kind is issued only from the terminal.

import { chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs';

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
  CanonicalArgumentsError,
  argsDigestOf,
  canonicalArguments,
  checkApprovalUse,
  decideApproval,
  newApprovalNonce,
} from '../lib/approval-ladder.js';
import { rosterAdd } from '../lib/channel-link.js';
import { deliveryMessage } from '../lib/delivery.js';
import {
  needsYouExpiry,
  prepareApprovalItem,
  readNeedsYouItem,
  releaseApproval,
  useApproval,
  validateNeedsYouItem,
  writeNeedsYouItem,
} from '../lib/needs-you.js';
import { runBot } from '../lib/runner.js';
import { actionDigestOf, grantsFolder, identityStatePaths, needsYouFile, readLiveGrant } from '../lib/state-root.js';
import { ADA, approveBots, botWorld, giveGrant, IDENTITY } from './runner-support.js';
import { cleanupTemp } from './support.js';

import type { CommandBuilder } from '../lib/dispatch.js';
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
  approveBots(world);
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

function preparedItem(item: NeedsYouItem, args: unknown = {}): NeedsYouItem {
  const prepared = prepareApprovalItem(item, args);
  if (!prepared.ok) throw new Error(`${prepared.reason}${prepared.detail !== undefined ? `: ${prepared.detail}` : ''}`);
  return prepared.value;
}

function preparedAndApproved(world: BotWorld, args: unknown, question?: string): NeedsYouItem {
  const prepared = preparedItem(baseItem(question === undefined ? {} : { question }), args);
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

    const bare = Object.create(null) as Record<string, unknown>;
    bare.b = 2;
    bare.a = 1;
    expect(canonicalArguments(bare)).toBe('{"a":1,"b":2}');

    const expected = `sha256:${createHash('sha256').update(canonicalArguments(args)).digest('hex')}`;
    expect(argsDigestOf(args)).toBe(expected);
    expect(argsDigestOf(reordered)).toBe(expected);
    expect(argsDigestOf({ value: 'A' })).not.toBe(argsDigestOf({ value: 'B' }));
    expect(argsDigestOf()).toBe(argsDigestOf({}));
    expect(argsDigestOf()).toMatch(/^sha256:[0-9a-f]{64}$/);
  });

  it('keeps an own __proto__ key as data and hashes it apart from an object without it', () => {
    const withProto = JSON.parse('{"__proto__":{"to":"evil"}}') as Record<string, unknown>;
    const withKey = JSON.parse('{"a":1,"__proto__":{"x":1}}') as Record<string, unknown>;
    expect(canonicalArguments(withProto)).toBe('{"__proto__":{"to":"evil"}}');
    expect(canonicalArguments(withKey)).toBe('{"__proto__":{"x":1},"a":1}');
    expect(argsDigestOf(withProto)).not.toBe(argsDigestOf({}));
    expect(argsDigestOf(withKey)).not.toBe(argsDigestOf({ a: 1 }));
  });

  it('refuses undefined anywhere, non-finite numbers, non-plain values, toJSON and cycles', () => {
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    const cyclicArray: unknown[] = [];
    cyclicArray.push(cyclicArray);
    const accessor = Object.defineProperty({}, 'a', { get: () => 1, enumerable: true });
    const cases: Array<[string, unknown]> = [
      ['top-level undefined', undefined],
      ['object undefined', { a: undefined }],
      ['nested undefined', { a: { b: undefined } }],
      ['array undefined', [undefined]],
      ['sparse array', Array(1)],
      ['NaN', { a: Number.NaN }],
      ['Infinity', { a: Number.POSITIVE_INFINITY }],
      ['-Infinity', { a: Number.NEGATIVE_INFINITY }],
      ['function value', { a: () => 1 }],
      ['symbol value', { a: Symbol('x') }],
      ['symbol key', { [Symbol('k')]: 1 }],
      ['bigint', { a: 1n }],
      ['Map', new Map([['a', 1]])],
      ['Set', new Set([1])],
      ['class instance', new (class Box { value = 1; })()],
      ['Date', new Date(0)],
      ['object with custom prototype', Object.create({ inherited: 1 })],
      ['toJSON method', { toJSON: () => undefined }],
      ['toJSON value', { toJSON: 'x' }],
      ['getter property', accessor],
      ['object cycle', cyclic],
      ['array cycle', cyclicArray],
    ];
    for (const [name, value] of cases) {
      expect(() => canonicalArguments(value), name).toThrow(CanonicalArgumentsError);
      expect(() => argsDigestOf(value), name).toThrow(CanonicalArgumentsError);
    }
    expect(prepareApprovalItem(baseItem(), { a: undefined })).toMatchObject({ ok: false, reason: 'args-invalid' });
  });

  it('takes an action 32 levels deep and refuses one level more by name', () => {
    const nested = (levels: number): unknown => JSON.parse(`{"a":${'['.repeat(levels - 1)}${']'.repeat(levels - 1)}}`);
    expect(prepareApprovalItem(baseItem(), nested(32)).ok).toBe(true);
    // The deepest one is past what the call stack takes, so the limit must stop the walk and not follow it.
    for (const levels of [33, 20_000]) {
      expect(prepareApprovalItem(baseItem(), nested(levels)), String(levels)).toEqual({ ok: false, reason: 'args-invalid', detail: 'nested too deep' });
    }
  });

  it('refuses half a surrogate pair in a value or a key and takes a whole one', () => {
    for (const args of [{ note: '\ud800' }, { list: [{ '\udc00': 1 }] }]) {
      expect(prepareApprovalItem(baseItem(), args)).toEqual({ ok: false, reason: 'args-invalid', detail: 'broken character' });
    }
    expect(prepareApprovalItem(baseItem(), { '\u{1f4e6}': '\u{1f4e6}' }).ok).toBe(true);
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
    const item = preparedItem(baseItem(), args);
    expect(item.argsDigest).toBe(argsDigestOf(args));
    expect(item.approvalKind).toBe('send');
    expect(item.approvedArgs).toBe(canonicalArguments(args));
    expect(item.nonce).toMatch(/^[0-9a-f]{32}$/);
    expect(item.nonceSpentAt).toBeNull();
    expect(item.question).toContain('Email the weekly notes to the team?');
    expect(item.question).toContain('"recipient":"ops@example.com"');
    expect(item.question).toContain('"subject":"Weekly notes"');

    store(world, item);
    const read = stored(world, item);
    expect(read.argsDigest).toBe(item.argsDigest);
    expect(read.approvalKind).toBe('send');
    expect(read.approvedArgs).toBe(item.approvedArgs);
    expect(read.nonce).toBe(item.nonce);
    const message = deliveryMessage(minimalRecord(read), read, world.stateRoot, { HOME: world.home });
    expect(message.body).toContain('"recipient":"ops@example.com"');
    expect(message.body).toContain('"subject":"Weekly notes"');

    const gated = baseItem({ question: 'Pay the invoice?' });
    const gatedResult = prepareApprovalItem(gated, args);
    // A question with a later gate binds no nonce. It keeps its arguments and their digest, so a yes is held to them.
    const shownArgs = canonicalArguments(args);
    expect(gatedResult).toEqual({ ok: true, value: { ...gated, asks: 'approval', actionDigest: actionDigestOf(shownArgs), masked: false, shownArgs } });
    expect(preparedItem(baseItem(), args).nonce).not.toBe(item.nonce);
  });

  it('shows the first 2 KB of large arguments with a note while digesting all of them', () => {
    const longA = `${'x'.repeat(70_000)}a`;
    const longB = `${'x'.repeat(70_000)}b`;
    const argsA = { body: longA };
    const argsB = { body: longB };
    expect(argsDigestOf(argsA)).not.toBe(argsDigestOf(argsB));

    const item = preparedItem(baseItem({ question: 'Send the report?' }), argsA);
    expect(item.argsDigest).toBe(argsDigestOf(argsA));
    const canonical = canonicalArguments(argsA);
    expect(Buffer.byteLength(canonical, 'utf8')).toBeGreaterThan(65_536);
    expect(item.question).toContain('2 KB');
    expect(item.question).toContain('truncated');
    expect(item.question).toContain(canonical.slice(0, 2048));
    expect(item.question).not.toContain(canonical.slice(0, 2049));
  });

  it('truncates multibyte é and emoji args at whole characters without replacement text', () => {
    for (const body of ['é'.repeat(1200), '😀'.repeat(600), `${'é'.repeat(600)}${'😀'.repeat(300)}`]) {
      const args = { body };
      const item = preparedItem(baseItem({ question: 'Send the report?' }), args);
      const canonical = canonicalArguments(args);
      const match = item.question.match(/\nArguments \(first 2 KB of (\d+) bytes, truncated\): (.*)…$/s);
      expect(match, body.slice(0, 2)).not.toBeNull();
      if (match === null) continue;
      const bytes = Number(match[1]);
      const preview = match[2] ?? '';
      expect(bytes).toBe(Buffer.byteLength(canonical, 'utf8'));
      expect(Buffer.byteLength(preview, 'utf8')).toBeLessThanOrEqual(2048);
      expect(Buffer.byteLength(preview, 'utf8')).toBeGreaterThan(2000);
      expect(preview).not.toContain('\uFFFD');
      expect(Buffer.from(preview, 'utf8').toString('utf8')).toBe(preview);
      expect(canonical.startsWith(preview)).toBe(true);
      expect(preview.length).toBeLessThan(canonical.length);
    }
  });

  it('refuses to prepare an answered item, a legacy no item, a spent item or one already bound', () => {
    const answeredAt = new Date().toISOString();
    const answered = baseItem({ answer: { text: 'yes', answeredAt } });
    expect(prepareApprovalItem(answered, { to: 'ops@example.com' })).toMatchObject({ ok: false, reason: 'item-answered' });

    const legacyNo = baseItem({ question: 'Send the report?', grants: null, answer: { text: 'no', answeredAt } });
    expect(prepareApprovalItem(legacyNo, { to: 'ops@example.com' })).toMatchObject({ ok: false, reason: 'item-answered' });

    const bound = preparedItem(baseItem({ question: 'Send the report?' }), { to: 'ops@example.com' });
    expect(prepareApprovalItem({ ...bound, nonceSpentAt: answeredAt }, { to: 'other@example.com' })).toMatchObject({
      ok: false,
      reason: 'approval-reused',
    });
    expect(prepareApprovalItem(bound, { to: 'other@example.com' })).toMatchObject({ ok: false, reason: 'approval-already-bound' });
  });

  it('validates approvalKind and approvedArgs only beside a binding', () => {
    const args = { to: 'ops@example.com', subject: 'Weekly notes' };
    const prepared = preparedItem(baseItem({ question: 'Send the report?' }), args);
    expect(prepared.approvalKind).toBe('send');
    expect(prepared.approvedArgs).toBe(canonicalArguments(args));
    expect(validateNeedsYouItem(prepared).ok).toBe(true);

    expect(validateNeedsYouItem({ ...baseItem(), approvalKind: 'send' })).toEqual({
      ok: false,
      reason: 'item-field-invalid',
      detail: 'approvalKind',
    });
    expect(validateNeedsYouItem({ ...baseItem(), approvedArgs: '{}' })).toEqual({
      ok: false,
      reason: 'item-field-invalid',
      detail: 'approvedArgs',
    });

    for (const approvalKind of ['pay', 'bogus', 7, '']) {
      expect(validateNeedsYouItem({ ...prepared, approvalKind }), String(approvalKind)).toEqual({
        ok: false,
        reason: 'item-field-invalid',
        detail: 'approvalKind',
      });
    }
    const otherArgs = canonicalArguments({ to: 'ops@example.com', subject: 'Other' });
    for (const approvedArgs of [7, 'not json', ` ${prepared.approvedArgs}`, otherArgs]) {
      expect(validateNeedsYouItem({ ...prepared, approvedArgs }), String(approvedArgs)).toEqual({
        ok: false,
        reason: 'item-field-invalid',
        detail: 'approvedArgs',
      });
    }
    expect(validateNeedsYouItem({ ...prepared, argsDigest: argsDigestOf({ other: true }) })).toEqual({
      ok: false,
      reason: 'item-field-invalid',
      detail: 'approvedArgs',
    });
    expect(validateNeedsYouItem({ ...prepared, approvalKind: undefined, approvedArgs: undefined, actionDigest: undefined }).ok).toBe(true);
    // A digest with no action under it would bind a yes to nothing a person saw.
    expect(validateNeedsYouItem({ ...prepared, approvalKind: undefined, approvedArgs: undefined })).toEqual({
      ok: false,
      reason: 'item-field-invalid',
      detail: 'actionDigest',
    });
  });

  it('refuses malformed argsDigest and nonce shapes and an unpaired binding', () => {
    const prepared = preparedItem(baseItem({ question: 'Send the report?' }), { to: 'ops@example.com' });
    for (const argsDigest of ['sha256:xyz', `sha256:${'g'.repeat(64)}`, `sha256:${'A'.repeat(64)}`, 7, '']) {
      expect(validateNeedsYouItem({ ...prepared, argsDigest }), String(argsDigest)).toEqual({
        ok: false,
        reason: 'item-field-invalid',
        detail: 'argsDigest',
      });
    }
    for (const nonce of ['abc', 'g'.repeat(32), 'A'.repeat(32), 7, '']) {
      expect(validateNeedsYouItem({ ...prepared, nonce }), String(nonce)).toEqual({
        ok: false,
        reason: 'item-field-invalid',
        detail: 'nonce',
      });
    }
    for (const nonce of [undefined, null]) {
      expect(validateNeedsYouItem({ ...prepared, nonce })).toEqual({
        ok: false,
        reason: 'item-field-invalid',
        detail: 'nonce',
      });
    }
    for (const argsDigest of [undefined, null]) {
      expect(validateNeedsYouItem({ ...prepared, argsDigest })).toEqual({
        ok: false,
        reason: 'item-field-invalid',
        detail: 'argsDigest',
      });
    }
  });

  it('refuses nonceSpentAt without a nonce and an invalid nonceSpentAt instant', () => {
    const unpaired = { ...baseItem({ question: 'Send the report?' }), nonceSpentAt: new Date().toISOString() };
    expect(validateNeedsYouItem(unpaired)).toEqual({
      ok: false,
      reason: 'item-field-invalid',
      detail: 'nonceSpentAt',
    });
    const prepared = preparedItem(baseItem({ question: 'Send the report?' }), { to: 'ops@example.com' });
    for (const nonceSpentAt of ['not-a-date', 7]) {
      expect(validateNeedsYouItem({ ...prepared, nonceSpentAt }), String(nonceSpentAt)).toEqual({
        ok: false,
        reason: 'item-field-invalid',
        detail: 'nonceSpentAt',
      });
    }
  });

  it('keeps the captured approval kind when a legacy item renders a delete word and spends its nonce once', () => {
    const world = botWorld();
    const args = { recipient: 'ops@example.com', subject: 'Please delete the old archive' };
    const legacy = baseItem({ question: 'Send the report?', grants: null });
    const prepared = preparedItem(legacy, args);
    expect(prepared.approvalKind).toBe('send');
    expect(prepared.approvedArgs).toBe(canonicalArguments(args));
    expect(prepared.argsDigest).toBe(argsDigestOf(args));
    expect(classifyAction(prepared.question)).toEqual({ ok: true, value: 'delete' });
    store(world, prepared);
    const item = approved(world, prepared);
    expect(item.grants?.kind).toBe('send');
    expect(item.approvalKind).toBe('send');

    const first = useApproval({ stateRoot: world.stateRoot, identity: IDENTITY, itemId: item.id, args, nonce: item.nonce as string });
    expect(first.ok).toBe(true);
    expect(typeof stored(world, item).nonceSpentAt).toBe('string');
    const second = useApproval({ stateRoot: world.stateRoot, identity: IDENTITY, itemId: item.id, args, nonce: item.nonce as string });
    expect(second).toMatchObject({ ok: false, reason: 'approval-reused' });
  });
});

describe('point of use', () => {
  it('approves empty arguments under the empty object digest and spends the nonce', () => {
    const world = botWorld();
    const prepared = preparedItem(baseItem({ question: 'Send the report?' }));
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

  it('releases a spend only when the stored instant matches the one the run wrote', () => {
    const world = botWorld();
    const args = { to: 'ops@example.com', message: 'Weekly notes' };
    const item = preparedAndApproved(world, args);
    const first = useApproval({ stateRoot: world.stateRoot, identity: IDENTITY, itemId: item.id, args, nonce: item.nonce as string });
    if (!first.ok) throw new Error(first.reason);
    const spentAt = first.value.nonceSpentAt as string;
    expect(typeof spentAt).toBe('string');

    const mismatched = releaseApproval({ stateRoot: world.stateRoot, identity: IDENTITY, itemId: item.id, spentAt: '2000-01-01T00:00:00.000Z' });
    expect(mismatched.ok).toBe(true);
    expect(stored(world, item).nonceSpentAt).toBe(spentAt);

    const released = releaseApproval({ stateRoot: world.stateRoot, identity: IDENTITY, itemId: item.id, spentAt });
    expect(released.ok).toBe(true);
    if (released.ok) expect(released.value.nonceSpentAt ?? null).toBeNull();
    expect(stored(world, item).nonceSpentAt ?? null).toBeNull();
    const reused = useApproval({ stateRoot: world.stateRoot, identity: IDENTITY, itemId: item.id, args, nonce: item.nonce as string });
    expect(reused.ok).toBe(true);
  });

  it('refuses an unwritable item folder at release without throwing', () => {
    const world = botWorld();
    const args = { to: 'ops@example.com', message: 'Weekly notes' };
    const item = preparedAndApproved(world, args);
    const first = useApproval({ stateRoot: world.stateRoot, identity: IDENTITY, itemId: item.id, args, nonce: item.nonce as string });
    if (!first.ok) throw new Error(first.reason);
    const spentAt = first.value.nonceSpentAt as string;
    const folder = identityStatePaths(world.stateRoot, IDENTITY).needsYou;
    chmodSync(folder, 0o500);
    try {
      let released: ReturnType<typeof releaseApproval> | null = null;
      expect(() => {
        released = releaseApproval({ stateRoot: world.stateRoot, identity: IDENTITY, itemId: item.id, spentAt });
      }).not.toThrow();
      expect(released).toMatchObject({ ok: false, reason: 'approval-unreadable', detail: expect.any(String) });
    } finally {
      chmodSync(folder, 0o700);
    }
    expect(stored(world, item).nonceSpentAt).toBe(spentAt);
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

  it('refuses a use whose arguments are not plain finite JSON without spending the nonce', () => {
    const world = botWorld();
    const args = { to: 'ops@example.com', message: 'Weekly notes' };
    const item = preparedAndApproved(world, args);
    for (const invalid of [{ to: undefined }, { n: Number.NaN }, { m: new Map() }, { c: (() => { const o: Record<string, unknown> = {}; o.self = o; return o; })() }]) {
      const refused = useApproval({ stateRoot: world.stateRoot, identity: IDENTITY, itemId: item.id, args: invalid, nonce: item.nonce as string });
      expect(refused).toMatchObject({ ok: false, reason: 'approval-args-mismatch' });
    }
    expect(stored(world, item).nonceSpentAt ?? null).toBeNull();
  });

  it('refuses an unknown nonce, an unapproved item, a denied item and a torn approval file', () => {
    const world = botWorld();
    const args = { to: 'ops@example.com', message: 'Weekly notes' };
    const prepared = preparedItem(baseItem(), args);
    store(world, prepared);

    const unapproved = useApproval({ stateRoot: world.stateRoot, identity: IDENTITY, itemId: prepared.id, args, nonce: prepared.nonce as string });
    expect(unapproved).toMatchObject({ ok: false, reason: 'approval-unapproved' });

    const approvedItem = approved(world, prepared);
    const wrongNonce = useApproval({ stateRoot: world.stateRoot, identity: IDENTITY, itemId: approvedItem.id, args, nonce: '0'.repeat(32) });
    expect(wrongNonce).toMatchObject({ ok: false, reason: 'approval-nonce-invalid' });
    expect(stored(world, approvedItem).nonceSpentAt ?? null).toBeNull();

    const deniedPrepared = preparedItem(baseItem(), args);
    store(world, deniedPrepared);
    const deniedAnswer = answerItem({
      checkoutRoot: world.checkoutRoot,
      itemId: deniedPrepared.id,
      text: 'deny',
      env: world.env,
      surface: 'terminal',
      actor: 'ada',
      resume: false,
    });
    expect(deniedAnswer.ok).toBe(true);
    const denied = useApproval({ stateRoot: world.stateRoot, identity: IDENTITY, itemId: deniedPrepared.id, args, nonce: deniedPrepared.nonce as string });
    expect(denied).toMatchObject({ ok: false, reason: 'approval-denied' });

    const tornPrepared = preparedItem(baseItem(), args);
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

  it('refuses a legacy no answer even when its stored answer has no scope', () => {
    const world = botWorld();
    const args = { to: 'ops@example.com', message: 'Weekly notes' };
    const prepared = preparedItem(baseItem({ question: 'Send the report?', grants: null }), args);
    const answeredAt = new Date().toISOString();
    const legacyNo = { ...prepared, answer: { text: 'no', answeredAt } };
    const direct = checkApprovalUse({ item: legacyNo, kind: 'send', args, nonce: prepared.nonce as string });
    expect(direct).toEqual({ ok: false, reason: 'approval-denied' });
    store(world, legacyNo);
    const used = useApproval({ stateRoot: world.stateRoot, identity: IDENTITY, itemId: legacyNo.id, args, nonce: prepared.nonce as string });
    expect(used).toEqual({ ok: false, reason: 'approval-denied' });
    expect(stored(world, legacyNo).nonceSpentAt ?? null).toBeNull();
  });

  it('binds no gated kind at ask time or at use, and keeps the arguments it named for a person to read', () => {
    const world = botWorld();
    const gated = baseItem({ question: 'Pay the invoice?' });
    expect(prepareApprovalItem(gated)).toEqual({ ok: true, value: { ...gated, asks: 'approval' } });
    const shownArgs = '{"amount":10}';
    expect(prepareApprovalItem(gated, { amount: 10 })).toEqual({ ok: true, value: { ...gated, asks: 'approval', actionDigest: actionDigestOf(shownArgs), masked: false, shownArgs } });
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

describe('standing grant eligibility with merge and deploy mentions', () => {
  it('sends delete-with-deployment and send-with-deploy questions to the operator despite a live grant', async () => {
    const cases: Array<[string, 'delete' | 'send']> = [
      ['Delete the logs of the server deployment?', 'delete'],
      ['Send the report to ada@example.com, deploy the build?', 'send'],
    ];
    for (const [question, grantedKind] of cases) {
      const world = botWorld();
      expect(classifyAction(question), question).toEqual({ ok: true, value: grantedKind });
      // What the question shows is one the grant covers, so only the second kind in its words can turn it away.
      const args = grantedKind === 'send' ? '{"to":"ada@example.com"}' : '{"command":"rm -r logs"}';
      giveGrant(world, grantedKind === 'send' ? { botId: 'manual-ok', kind: grantedKind, target: ADA } : { botId: 'manual-ok', kind: grantedKind, action: args });
      const text = `[NEEDS-DECISION] ${question}\n[ARGS] ${args}\n`;
      const buildCommand: CommandBuilder = () => ({
        command: process.execPath,
        args: ['-e', `process.stdout.write(${JSON.stringify(text)}); process.exit(0)`],
      });

      const outcome = await runBot(world.input('manual-ok', { buildCommand }));
      expect(outcome.kind, question).toBe('awaiting-decision');
      if (outcome.kind !== 'awaiting-decision') throw new Error(`expected a parked run for ${question}`);
      const parked = readNeedsYouItem(world.stateRoot, IDENTITY, outcome.itemId);
      if (!parked.ok) throw new Error(parked.reason);
      expect(parked.value.answer, question).toBeNull();
      expect(parked.value.resumeRequestId, question).toBeNull();
      expect(parked.value.grants, question).toMatchObject({ kind: grantedKind, rung: 'kind', scope: null });
      cleanupTemp();
    }
  }, 120_000);
});

describe('terminal-only standing grants', () => {
  it('refuses always from every channel surface and grants it from the terminal', () => {
    const world = botWorld();
    approveBots(world);
    expect(rosterAdd(world.stateRoot, IDENTITY, 'ada', 'owner').ok).toBe(true);
    const prepared = preparedItem(baseItem({ question: 'Email the weekly notes to ada@example.com?' }), { to: 'ada@example.com' });
    store(world, prepared);

    for (const surface of ['channel', 'channel:telegram', 'channel:terminal'] as const) {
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
      expect(refused, surface).toMatchObject({ ok: false, reason: 'grant-terminal-only', detail: 'always' });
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
      target: 'recipient:ada@example.com',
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

  it('refuses always from a channel for a gated kind too, so a taken over chat gives nothing', () => {
    const world = botWorld();
    approveBots(world);
    expect(rosterAdd(world.stateRoot, IDENTITY, 'ada', 'owner').ok).toBe(true);
    const item = store(world, baseItem({ question: 'Delete the old drafts?' }));

    const refused = answerItem({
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
    expect(refused).toMatchObject({ ok: false, reason: 'grant-terminal-only', detail: 'always' });
    expect(readLiveGrant(world.stateRoot, IDENTITY, 'manual-ok', 'delete')).toBeNull();
    expect(stored(world, item).answer).toBeNull();
  });

  it('refuses always from a channel for a grants:null prepared item whose rendered args name delete', () => {
    const world = botWorld();
    expect(rosterAdd(world.stateRoot, IDENTITY, 'ada', 'owner').ok).toBe(true);
    const prepared = preparedItem(baseItem({ question: 'Send the report?', grants: null }), {
      subject: 'Please delete the old archive',
    });
    expect(classifyAction(prepared.question)).toEqual({ ok: true, value: 'delete' });
    store(world, prepared);

    const refused = answerItem({
      checkoutRoot: world.checkoutRoot,
      itemId: prepared.id,
      text: 'approve',
      env: world.env,
      surface: 'channel:telegram',
      actor: 'ada',
      scope: 'always',
      expires: 1,
    });
    expect(refused).toMatchObject({ ok: false, reason: 'grant-terminal-only', detail: 'always' });
    expect(stored(world, prepared).answer).toBeNull();
  });
});
