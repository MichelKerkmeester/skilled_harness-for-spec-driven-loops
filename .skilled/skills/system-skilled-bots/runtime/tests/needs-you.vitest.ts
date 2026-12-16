// ───────────────────────────────────────────────────────────────────
// MODULE: Needs-You Item Tests
// ───────────────────────────────────────────────────────────────────
//
// A needs-you item round-trips at the user-level path, derives its state from
// its fields and refuses a bad id or identity by name. A memory proposal item
// never holds a bot.

import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { classifyAction, clipAction } from '../lib/action-kind.js';
import { decideApproval } from '../lib/approval-ladder.js';
import * as needsYou from '../lib/needs-you.js';
import {
  acquireItemLock,
  buildResumedPrompt,
  holdForBot,
  itemAwaitingResume,
  itemKind,
  listNeedsYouItems,
  needsYouExpiry,
  needsYouState,
  openItemForBot,
  readNeedsYouItem,
  releaseItemLock,
  validateNeedsYouItem,
  writeNeedsYouItem,
} from '../lib/needs-you.js';
import { defaultRepoConfig } from '../lib/repo-config.js';
import { identityStatePaths, userStateRoot } from '../lib/state-root.js';
import { cleanupTemp, REAL_CHECKOUT, tempDir } from './support.js';

import type { NeedsYouAnswer, NeedsYouGrant, NeedsYouItem } from '../lib/needs-you.js';

afterEach(cleanupTemp);

const IDENTITY = 'acme/tool';
const CREATED = new Date('2026-11-22T10:00:00Z');

// The answer shape stored before answers named anyone.
const LEGACY = JSON.parse(
  readFileSync(join(REAL_CHECKOUT, 'specs', 'system-skilled-bots', '003-openbot-parity-build', '001-activity-and-actor', 'design', 'fixtures', 'legacy-records.json'), 'utf8'),
) as { answerBefore001: NeedsYouAnswer; answerBefore001ReadsAs: NeedsYouAnswer };

function item(): NeedsYouItem {
  return {
    id: 'r1',
    runId: 'r1',
    botId: 'weekday-deep-review',
    identity: IDENTITY,
    question: 'Merge the fix branch or open a PR?',
    options: ['merge', 'open a PR'],
    createdAt: CREATED.toISOString(),
    expiresAt: needsYouExpiry(CREATED, defaultRepoConfig().needsYou.expiryDays),
    evidence: ['/tree/.skilled/skills/.state/system-skilled-bots/acme%2Ftool/runs/r1/ledger'],
    prompt: 'Bound spec folder: specs/demo\n\nReview the change.',
    specFolder: 'specs/demo',
    answer: null,
    resumeRequestId: null,
  };
}

function stateRoot(): string {
  return userStateRoot(defaultRepoConfig(), { XDG_STATE_HOME: tempDir() });
}

describe('needs-you item', () => {
  it('round-trips at the user-level path and stores no state field', () => {
    const root = stateRoot();
    const written = writeNeedsYouItem(root, item());
    if (!written.ok) throw new Error(written.reason);
    expect(written.value).toBe(`${identityStatePaths(root, IDENTITY).needsYou}/r1.json`);
    expect(readNeedsYouItem(root, IDENTITY, 'r1')).toEqual({ ok: true, value: { ...item(), grants: null } });
    expect(Object.keys(JSON.parse(readFileSync(written.value, 'utf8')))).not.toContain('state');
  });

  it('derives open, expired and answered from the fields', () => {
    const parked = item();
    expect(parked.expiresAt).toBe('2026-11-29T10:00:00.000Z');
    expect(needsYouState(parked, new Date('2026-11-23T00:00:00Z'))).toBe('open');
    expect(needsYouState(parked, new Date('2026-11-29T10:00:00Z'))).toBe('expired');
    const answered = { ...parked, answer: { text: 'merge', answeredAt: '2026-11-30T08:00:00Z' } };
    expect(needsYouState(answered, new Date('2026-12-01T00:00:00Z'))).toBe('answered');
  });

  it('refuses a stored state field and an id that is not the run id', () => {
    const root = stateRoot();
    expect(writeNeedsYouItem(root, { ...item(), state: 'open' } as NeedsYouItem)).toMatchObject({
      reason: 'unknown-key',
      detail: 'state',
    });
    expect(writeNeedsYouItem(root, { ...item(), id: 'other' })).toEqual({ ok: false, reason: 'item-id-not-run-id' });
  });

  it('refuses an unsafe item id or identity by name instead of throwing', () => {
    const root = stateRoot();
    expect(writeNeedsYouItem(root, { ...item(), id: '../x', runId: '../x' })).toEqual({ ok: false, reason: 'item-id-invalid' });
    expect(writeNeedsYouItem(root, { ...item(), identity: '..' })).toEqual({ ok: false, reason: 'identity-invalid' });
  });

  it('reports a damaged or missing item by name', () => {
    const root = stateRoot();
    expect(readNeedsYouItem(root, IDENTITY, 'r1')).toEqual({ ok: false, reason: 'item-missing' });
    const written = writeNeedsYouItem(root, item());
    if (!written.ok) throw new Error(written.reason);
    writeFileSync(written.value, '{ broken');
    expect(readNeedsYouItem(root, IDENTITY, 'r1')).toMatchObject({ ok: false, reason: 'item-invalid' });
  });

  it('lists items with derived state and finds the open item that holds a bot', () => {
    const root = stateRoot();
    writeNeedsYouItem(root, item());
    writeNeedsYouItem(root, { ...item(), id: 'r2', runId: 'r2', answer: { text: 'merge', answeredAt: '2026-11-23T08:00:00Z' } });
    writeFileSync(`${identityStatePaths(root, IDENTITY).needsYou}/r3.json`, '{ broken');
    const listed = listNeedsYouItems(root, IDENTITY, new Date('2026-11-23T00:00:00Z'));
    expect(listed.items.map((entry) => [entry.item.id, entry.state])).toEqual([['r1', 'open'], ['r2', 'answered']]);
    expect(listed.unreadable).toEqual(['r3']);
    expect(openItemForBot(root, IDENTITY, 'weekday-deep-review', new Date('2026-11-23T00:00:00Z'))?.id).toBe('r1');
    expect(openItemForBot(root, IDENTITY, 'weekday-deep-review', new Date('2026-12-01T00:00:00Z'))).toBeNull();
    expect(openItemForBot(root, IDENTITY, 'other-bot', new Date('2026-11-23T00:00:00Z'))).toBeNull();
  });

  it('holds a bot on a damaged item that may be its own, and not on one that names another bot', () => {
    const root = stateRoot();
    const folder = identityStatePaths(root, IDENTITY).needsYou;
    writeNeedsYouItem(root, { ...item(), answer: { text: 'merge', answeredAt: '2026-11-23T08:00:00Z' } });
    expect(holdForBot(root, IDENTITY, 'weekday-deep-review')).toBeNull();
    writeFileSync(`${folder}/r4.json`, JSON.stringify({ botId: 'other-bot', question: 7 }));
    expect(holdForBot(root, IDENTITY, 'weekday-deep-review')).toBeNull();
    writeFileSync(`${folder}/r5.json`, '{ broken');
    expect(holdForBot(root, IDENTITY, 'weekday-deep-review')).toEqual({ kind: 'unreadable', itemIds: ['r5'] });
    writeNeedsYouItem(root, { ...item(), id: 'r6', runId: 'r6' });
    expect(holdForBot(root, IDENTITY, 'weekday-deep-review', new Date('2026-11-23T00:00:00Z'))).toMatchObject({ kind: 'open', item: { id: 'r6' } });
  });

  it('holds a bot when the needs-you folder exists but cannot be listed, and reads only a missing folder as empty', () => {
    const root = stateRoot();
    expect(listNeedsYouItems(root, IDENTITY)).toEqual({ items: [], unreadable: [], listError: null });
    expect(holdForBot(root, IDENTITY, 'weekday-deep-review')).toBeNull();
    const folder = identityStatePaths(root, IDENTITY).needsYou;
    mkdirSync(folder, { recursive: true });
    chmodSync(folder, 0o000);
    try {
      expect(listNeedsYouItems(root, IDENTITY).listError).toBe('EACCES');
      expect(holdForBot(root, IDENTITY, 'weekday-deep-review')).toEqual({ kind: 'unlistable', code: 'EACCES' });
    } finally {
      chmodSync(folder, 0o700);
    }
  });

  it('builds the resumed prompt from the parked prompt, the question and the answer', () => {
    expect(buildResumedPrompt(item())).toEqual({ ok: false, reason: 'item-not-answered' });
    const resumed = buildResumedPrompt({ ...item(), answer: { text: 'open a PR', answeredAt: '2026-11-23T08:00:00Z' } });
    if (!resumed.ok) throw new Error(resumed.reason);
    expect(resumed.value.startsWith(item().prompt)).toBe(true);
    expect(resumed.value).toContain('Question: Merge the fix branch or open a PR?');
    expect(resumed.value).toContain('Answer: open a PR');
  });

  it('refuses an item with no prompt', () => {
    expect(writeNeedsYouItem(stateRoot(), { ...item(), prompt: '' })).toEqual({ ok: false, reason: 'item-field-invalid', detail: 'prompt' });
  });

  it('reads an old answer as by null and scope once', () => {
    const root = stateRoot();
    const written = writeNeedsYouItem(root, { ...item(), answer: LEGACY.answerBefore001 });
    if (!written.ok) throw new Error(written.reason);
    const read = readNeedsYouItem(root, IDENTITY, 'r1');
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.answer).toEqual(LEGACY.answerBefore001ReadsAs);
    const onDisk = JSON.parse(readFileSync(written.value, 'utf8')) as { answer: Record<string, unknown> };
    expect(onDisk.answer).not.toHaveProperty('by');
    expect(onDisk.answer).not.toHaveProperty('scope');
  });

  it('checks the answer by and scope and accepts kind as a key only', () => {
    const answeredAt = LEGACY.answerBefore001.answeredAt;
    expect(validateNeedsYouItem({ ...item(), answer: { text: 'yes', answeredAt, by: 'a/b' } })).toMatchObject({
      ok: false,
      reason: 'item-field-invalid',
      detail: 'answer.by',
    });
    expect(validateNeedsYouItem({ ...item(), answer: { text: 'yes', answeredAt, scope: 'always' } })).toMatchObject({
      ok: false,
      reason: 'item-field-invalid',
      detail: 'answer.scope',
    });
    expect(validateNeedsYouItem({ ...item(), kind: null }).ok).toBe(true);
    expect(validateNeedsYouItem({ ...item(), kind: 'decision' }).ok).toBe(true);
    expect(validateNeedsYouItem({ ...item(), kind: 7 })).toMatchObject({ ok: false, reason: 'item-field-invalid', detail: 'kind' });
  });

  it('writes the grant a parked question classifies', () => {
    const root = stateRoot();
    const question = `Delete the stale branch? ${'x'.repeat(175)}`;
    expect(question).toHaveLength(200);
    const kind = classifyAction(question);
    if (!kind.ok) throw new Error(kind.reason);
    const decision = decideApproval({ kind: kind.value });
    const grants: NeedsYouGrant = {
      kind: kind.value,
      action: clipAction(question),
      rung: decision.rung,
      scope: null,
      grantedBy: null,
      grantedAt: null,
    };
    const written = writeNeedsYouItem(root, { ...item(), question, grants });
    if (!written.ok) throw new Error(written.reason);
    const read = readNeedsYouItem(root, IDENTITY, 'r1');
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.grants).toEqual({
      kind: 'delete',
      action: question.slice(0, 120),
      rung: 'kind',
      scope: null,
      grantedBy: null,
      grantedAt: null,
    });
  });

  it('reads an item written before this phase', () => {
    const root = stateRoot();
    const folder = identityStatePaths(root, IDENTITY).needsYou;
    mkdirSync(folder, { recursive: true });
    const raw = item();
    writeFileSync(`${folder}/r1.json`, JSON.stringify(raw));
    const read = readNeedsYouItem(root, IDENTITY, 'r1');
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.grants).toBeNull();
    expect(validateNeedsYouItem(raw).ok).toBe(true);
    const listed = listNeedsYouItems(root, IDENTITY, new Date('2026-11-23T00:00:00Z'));
    expect(listed.items.map((entry) => entry.item.id)).toEqual(['r1']);
    expect(listed.unreadable).toEqual([]);
  });

  it('names the granted scope in the resumed prompt', () => {
    const golden = readFileSync(
      join(REAL_CHECKOUT, 'specs', 'system-skilled-bots', '003-openbot-parity-build', '006-approval-grants', 'design', 'fixtures', 'resumed-prompt.txt'),
      'utf8',
    );
    const answeredAt = '2026-11-25T21:13:10.000Z';
    const base = {
      ...item(),
      prompt: 'Ship the release when the checks pass.',
      question: 'Ship the release?',
      options: null,
      answer: { text: 'no', answeredAt, by: 'ada', scope: 'deny' as const },
    };
    const denied = buildResumedPrompt({
      ...base,
      grants: { kind: 'post', action: 'Ship the release?', rung: 'kind', scope: 'deny', grantedBy: 'ada', grantedAt: answeredAt },
    });
    if (!denied.ok) throw new Error(denied.reason);
    expect(denied.value).toBe(golden.replace(/\n$/, ''));
    expect(denied.value).not.toContain('Continue the work');

    const once = buildResumedPrompt({
      ...base,
      answer: { text: 'yes', answeredAt, by: 'ada', scope: 'once' as const },
      grants: { kind: 'post', action: 'Ship the release?', rung: 'kind', scope: 'once', grantedBy: 'ada', grantedAt: answeredAt },
    });
    if (!once.ok) throw new Error(once.reason);
    expect(once.value).toContain('Granted scope: once');
    expect(once.value.endsWith('Continue the work from where that run stopped, following the answer.')).toBe(true);

    const bare = buildResumedPrompt(base);
    const nullGrant = buildResumedPrompt({ ...base, grants: null });
    if (!bare.ok) throw new Error(bare.reason);
    if (!nullGrant.ok) throw new Error(nullGrant.reason);
    expect(nullGrant.value).not.toContain('Granted scope');
    expect(nullGrant.value).toBe(bare.value);
  });

  it('refuses a grant whose scope disagrees with the answer', () => {
    const answeredAt = '2026-11-25T21:13:10.000Z';
    const answered = {
      ...item(),
      answer: { text: 'yes', answeredAt, by: 'ada', scope: 'once' as const },
    };
    const grant: NeedsYouGrant = {
      kind: 'post',
      action: 'Ship the release?',
      rung: 'kind',
      scope: 'deny',
      grantedBy: 'ada',
      grantedAt: answeredAt,
    };
    const refused = (grants: unknown) =>
      expect(validateNeedsYouItem({ ...answered, grants })).toEqual({
        ok: false,
        reason: 'item-field-invalid',
        detail: 'grants',
      });
    refused(grant);
    refused({ ...grant, extra: true });
    refused({ ...grant, kind: 'transfer' });
    refused({ ...grant, action: '' });
    refused({ ...grant, action: 'x'.repeat(121) });
    refused({ ...grant, rung: 'maybe' });
    refused({ ...grant, scope: 'always' });
    refused({ ...grant, grantedBy: null });
    refused({ ...grant, grantedAt: 'not a date' });
    // A born-open grant on an answered item is refused, since a real answer writes the answer and the grant in one write.
    expect(validateNeedsYouItem({ ...answered, grants: { ...grant, scope: null, grantedBy: null, grantedAt: null } })).toEqual({
      ok: false,
      reason: 'item-field-invalid',
      detail: 'grants',
    });
    expect(validateNeedsYouItem({ ...answered, grants: { ...grant, scope: 'once', grantedBy: 'ada', grantedAt: answeredAt } }).ok).toBe(true);
  });
});

describe('memory proposal item', () => {
  const PROPOSAL = JSON.parse(
    readFileSync(join(REAL_CHECKOUT, 'specs', 'system-skilled-bots', '003-openbot-parity-build', '005-memory', 'design', 'fixtures', 'proposal-item.json'), 'utf8'),
  ) as NeedsYouItem;
  const PROPOSAL_IDENTITY = 'skilled-scratch/hello';
  const NOW = new Date('2026-11-25T22:00:00Z');

  it('holds nothing', () => {
    const root = stateRoot();
    expect(validateNeedsYouItem(PROPOSAL).ok).toBe(true);
    const written = writeNeedsYouItem(root, PROPOSAL);
    if (!written.ok) throw new Error(written.reason);
    expect(holdForBot(root, PROPOSAL_IDENTITY, 'hello', NOW)).toBeNull();
    expect(holdForBot(root, PROPOSAL_IDENTITY, 'memory-proposals', NOW)).toBeNull();
    const answered = writeNeedsYouItem(root, {
      ...PROPOSAL,
      answer: { text: 'confirm', answeredAt: '2026-11-25T21:30:00.000Z' },
      resumeRequestId: null,
    });
    if (!answered.ok) throw new Error(answered.reason);
    expect(itemAwaitingResume(root, PROPOSAL_IDENTITY, 'hello', NOW)).toBeNull();
    expect(itemAwaitingResume(root, PROPOSAL_IDENTITY, 'memory-proposals', NOW)).toBeNull();
    const decision = writeNeedsYouItem(root, { ...item(), identity: PROPOSAL_IDENTITY, botId: 'hello' });
    if (!decision.ok) throw new Error(decision.reason);
    expect(holdForBot(root, PROPOSAL_IDENTITY, 'hello', NOW)).toMatchObject({ kind: 'open' });
  });

  it('kind filter', () => {
    const root = stateRoot();
    const review = writeNeedsYouItem(root, {
      ...item(),
      identity: PROPOSAL_IDENTITY,
      botId: 'hello',
      kind: 'skill-proposal',
      proposalType: null,
      proposalFact: null,
      proposalBotId: null,
    });
    if (!review.ok) throw new Error(review.reason);
    expect(holdForBot(root, PROPOSAL_IDENTITY, 'hello', NOW)).toBeNull();
    expect(itemKind({})).toBe('decision');
    expect(itemKind({ kind: null })).toBe('decision');
    expect(itemKind({ kind: 'memory-proposal' })).toBe('memory-proposal');
    expect(validateNeedsYouItem({ ...PROPOSAL, kind: 'maybe' })).toMatchObject({
      ok: false,
      reason: 'item-field-invalid',
      detail: 'kind',
    });
    expect(validateNeedsYouItem({ ...PROPOSAL, proposalFact: null })).toMatchObject({
      ok: false,
      reason: 'item-field-invalid',
      detail: 'proposalFact',
    });
    expect(validateNeedsYouItem({ ...PROPOSAL, proposalFact: 'x'.repeat(401) })).toMatchObject({
      ok: false,
      reason: 'item-field-invalid',
      detail: 'proposalFact',
    });
    expect(validateNeedsYouItem({ ...PROPOSAL, proposalBotId: '../x' })).toMatchObject({
      ok: false,
      reason: 'item-field-invalid',
      detail: 'proposalBotId',
    });
    const stored = writeNeedsYouItem(root, { ...item(), identity: PROPOSAL_IDENTITY, id: 'r2', runId: 'r2' });
    if (!stored.ok) throw new Error(stored.reason);
    const read = readNeedsYouItem(root, PROPOSAL_IDENTITY, 'r2');
    if (!read.ok) throw new Error(read.reason);
    expect(Object.keys(read.value)).not.toContain('kind');
  });
});

describe('memory proposal sightings', () => {
  /** An open memory proposal created at the moment a case runs, so its state is open however long the suite takes. */
  function proposal(overrides: Partial<NeedsYouItem> = {}): NeedsYouItem {
    const created = new Date();
    return {
      id: 'r1',
      runId: 'r1',
      botId: 'memory-proposals',
      identity: IDENTITY,
      question: 'Remember this fact for manual-ok: Prefers ISO dates.',
      options: ['confirm', 'reject'],
      createdAt: created.toISOString(),
      expiresAt: needsYouExpiry(created, defaultRepoConfig().needsYou.expiryDays),
      evidence: [],
      prompt: 'Read the sales sheet and report the quarter.',
      specFolder: null,
      answer: null,
      resumeRequestId: null,
      kind: 'memory-proposal',
      proposalType: 'user',
      proposalFact: 'Prefers ISO dates.',
      proposalBotId: 'manual-ok',
      ...overrides,
    };
  }

  function write(root: string, overrides: Partial<NeedsYouItem> = {}): NeedsYouItem {
    const item = proposal(overrides);
    const written = writeNeedsYouItem(root, item);
    if (!written.ok) throw new Error(written.reason);
    return item;
  }

  it('carries the count only on a memory proposal, all three fields together and each one checked', () => {
    // An item written before the fields existed still validates and reads as one sighting.
    expect(validateNeedsYouItem(proposal()).ok).toBe(true);
    const counted = { ...proposal(), sightings: 2, lastSightingRunId: 'run-2', lastSightingSource: 'manual' };
    expect(validateNeedsYouItem(counted).ok).toBe(true);

    // One field alone, or two, is refused by the name of the one that is missing.
    const partial = [
      [{ sightings: 2 }, 'lastSightingRunId'],
      [{ lastSightingRunId: 'run-2' }, 'sightings'],
      [{ lastSightingSource: 'manual' }, 'sightings'],
      [{ sightings: 2, lastSightingRunId: 'run-2' }, 'lastSightingSource'],
      [{ sightings: 2, lastSightingSource: 'manual' }, 'lastSightingRunId'],
      [{ lastSightingRunId: 'run-2', lastSightingSource: 'manual' }, 'sightings'],
    ] as const;
    for (const [fields, missing] of partial) {
      expect(validateNeedsYouItem({ ...proposal(), ...fields })).toMatchObject({ ok: false, reason: 'item-field-invalid', detail: missing });
    }

    // The count is an integer of two or more: one is what an absent count already reads as.
    for (const sightings of [1, 0, -3, 2.5, Number.NaN, Number.POSITIVE_INFINITY, '2', null]) {
      expect(validateNeedsYouItem({ ...counted, sightings })).toMatchObject({ ok: false, reason: 'item-field-invalid', detail: 'sightings' });
    }
    // The last run is a safe segment, and the source is the run's requesting source pattern, bounded.
    for (const lastSightingRunId of ['', '../x', 'a/b', '.hidden']) {
      expect(validateNeedsYouItem({ ...counted, lastSightingRunId })).toMatchObject({ ok: false, reason: 'item-field-invalid', detail: 'lastSightingRunId' });
    }
    for (const lastSightingSource of ['', 'Manual', 'a_b', '1manual', 'a b', 'm'.repeat(65)]) {
      expect(validateNeedsYouItem({ ...counted, lastSightingSource })).toMatchObject({ ok: false, reason: 'item-field-invalid', detail: 'lastSightingSource' });
    }
    expect(validateNeedsYouItem({ ...counted, lastSightingSource: 'm'.repeat(64) }).ok).toBe(true);
    expect(validateNeedsYouItem({ ...counted, lastSightingRunId: 'a'.repeat(64) }).ok).toBe(true);

    // Any of the three on another kind is refused by its own name.
    const decision = { ...proposal(), kind: 'decision', proposalType: null, proposalFact: null, proposalBotId: null };
    for (const [key, value] of [['sightings', 2], ['lastSightingRunId', 'run-2'], ['lastSightingSource', 'manual']] as const) {
      expect(validateNeedsYouItem({ ...decision, [key]: value })).toMatchObject({ ok: false, reason: 'item-field-invalid', detail: key });
    }
  });

  it('counts a repeat on the open item once per run and moves nothing else', () => {
    const root = stateRoot();
    const written = write(root);
    // An item carrying no count reads as one, so its first repeat is the second sighting.
    expect(needsYou.recordProposalSighting(root, IDENTITY, written.id, 'run-2', 'manual')).toEqual({ ok: true, value: 2 });
    expect(needsYou.recordProposalSighting(root, IDENTITY, written.id, 'run-3', 'schedule')).toEqual({ ok: true, value: 3 });
    // The run the item already names last is never counted twice.
    expect(needsYou.recordProposalSighting(root, IDENTITY, written.id, 'run-3', 'schedule')).toMatchObject({ ok: false, reason: 'already-counted' });

    const read = readNeedsYouItem(root, IDENTITY, written.id);
    if (!read.ok) throw new Error(read.reason);
    // The count is all that moved: the question, the options, the grant and the expiry stay as written.
    expect(read.value).toEqual({ ...written, grants: null, sightings: 3, lastSightingRunId: 'run-3', lastSightingSource: 'schedule' });
  });

  it('skips the count while another answer holds the item lock', () => {
    const root = stateRoot();
    const written = write(root, { sightings: 2, lastSightingRunId: 'run-2', lastSightingSource: 'manual' });
    const held = acquireItemLock(root, IDENTITY, written.id);
    if (!held.ok) throw new Error(held.reason);
    try {
      expect(needsYou.recordProposalSighting(root, IDENTITY, written.id, 'run-3', 'manual')).toMatchObject({ ok: false, reason: 'item-busy' });
    } finally {
      releaseItemLock(held.value);
    }
    // A busy lock leaves the item as it was, and no second item appears for the same fact.
    expect(readNeedsYouItem(root, IDENTITY, written.id)).toMatchObject({ ok: true, value: { sightings: 2, lastSightingRunId: 'run-2' } });
    expect(listNeedsYouItems(root, IDENTITY).items).toHaveLength(1);
  }, 15_000);

  it('skips the count on an item answered before it, leaving the stored answer untouched', () => {
    const root = stateRoot();
    const answeredAt = new Date().toISOString();
    const written = write(root, {
      answer: { text: 'confirm', answeredAt, by: 'ada', scope: 'once' },
      grants: { kind: 'other', action: 'Remember this fact', rung: 'bot', scope: 'once', grantedBy: 'ada', grantedAt: answeredAt },
      sightings: 2,
      lastSightingRunId: 'run-2',
      lastSightingSource: 'manual',
    });
    const path = `${identityStatePaths(root, IDENTITY).needsYou}/${written.id}.json`;
    const before = readFileSync(path, 'utf8');
    expect(needsYou.recordProposalSighting(root, IDENTITY, written.id, 'run-3', 'manual')).toMatchObject({ ok: false, reason: 'item-closed' });
    expect(readFileSync(path, 'utf8')).toBe(before);
  });

  it('refuses a count on an item that is not a memory proposal', () => {
    const root = stateRoot();
    const decision = write(root, {
      kind: 'decision',
      proposalType: null,
      proposalFact: null,
      proposalBotId: null,
      question: 'Merge the fix branch or open a PR?',
      options: ['merge', 'open a PR'],
    });
    expect(needsYou.recordProposalSighting(root, IDENTITY, decision.id, 'run-2', 'manual')).toMatchObject({ ok: false, reason: 'not-a-proposal' });
  });

  it('refuses a source that is too long or not the lower-case word shape', () => {
    const root = stateRoot();
    const written = write(root);
    // The item validator bounds the source, so the helper refuses an out-of-shape source before taking the lock.
    expect(needsYou.recordProposalSighting(root, IDENTITY, written.id, 'run-2', 'a'.repeat(65))).toMatchObject({ ok: false, reason: 'source-invalid' });
    for (const bad of ['Manual', 'a_b', '1manual', 'a b', '']) {
      expect(needsYou.recordProposalSighting(root, IDENTITY, written.id, 'run-2', bad)).toMatchObject({ ok: false, reason: 'source-invalid' });
    }
    const read = readNeedsYouItem(root, IDENTITY, written.id);
    if (!read.ok) throw new Error(read.reason);
    expect(read.value).not.toHaveProperty('sightings');
    // The 64-character boundary matches the one validation enforces.
    expect(needsYou.recordProposalSighting(root, IDENTITY, written.id, 'run-2', 'a'.repeat(64))).toEqual({ ok: true, value: 2 });
  });

  it('returns item-unwritable when the item folder cannot be written instead of throwing', () => {
    const root = stateRoot();
    const written = write(root);
    const folder = identityStatePaths(root, IDENTITY).needsYou;
    chmodSync(folder, 0o500);
    try {
      expect(needsYou.recordProposalSighting(root, IDENTITY, written.id, 'run-2', 'manual')).toMatchObject({ ok: false, reason: 'item-unwritable' });
    } finally {
      chmodSync(folder, 0o700);
    }
    const read = readNeedsYouItem(root, IDENTITY, written.id);
    if (!read.ok) throw new Error(read.reason);
    expect(read.value).not.toHaveProperty('sightings');
  });
});

describe('IO-03 failure notice kind', () => {
  const NOW = new Date('2026-11-23T00:00:00Z');

  it('writes and reads a notice that holds no bot', () => {
    const root = stateRoot();
    const written = writeNeedsYouItem(root, { ...item(), kind: 'failure-notice' });
    if (!written.ok) throw new Error(written.reason);
    const read = readNeedsYouItem(root, IDENTITY, 'r1');
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.kind).toBe('failure-notice');
    expect(holdForBot(root, IDENTITY, 'weekday-deep-review', NOW)).toBeNull();
  });

  it('holds a bot when the same item is a decision', () => {
    const root = stateRoot();
    const notice = writeNeedsYouItem(root, { ...item(), kind: 'failure-notice' });
    if (!notice.ok) throw new Error(notice.reason);
    expect(holdForBot(root, IDENTITY, 'weekday-deep-review', NOW)).toBeNull();
    const decision = writeNeedsYouItem(root, item());
    if (!decision.ok) throw new Error(decision.reason);
    expect(holdForBot(root, IDENTITY, 'weekday-deep-review', NOW)).toMatchObject({ kind: 'open', item: { id: 'r1' } });
  });
});
