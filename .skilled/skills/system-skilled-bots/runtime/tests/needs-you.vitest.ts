// ───────────────────────────────────────────────────────────────────
// MODULE: Needs-You Item Tests
// ───────────────────────────────────────────────────────────────────
//
// A needs-you item round-trips at the user-level path, derives its state from
// its fields and refuses a bad id or identity by name. A memory proposal item
// never holds a bot.

import { createHash } from 'node:crypto';
import { chmodSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { classifyAction, clipAction } from '../lib/action-kind.js';
import { approvalKeyOf, approveDefinition, readApproval } from '../lib/approval.js';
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
import { enqueueRequest } from '../lib/request-queue.js';
import { defaultRepoConfig } from '../lib/repo-config.js';
import { writeRunRecord } from '../lib/run-record.js';
import { identityStatePaths, userStateRoot, writeStandingGrant } from '../lib/state-root.js';
import { clearSwitch, setSwitch } from '../lib/switches.js';
import { ADA, GRANT_BINDING } from './runner-support.js';
import { cleanupTemp, REAL_CHECKOUT, tempDir } from './support.js';

import type { NeedsYouAnswer, NeedsYouGrant, NeedsYouItem } from '../lib/needs-you.js';
import type { RunRecord } from '../lib/run-record.js';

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
    approveDefinition({ stateRoot: root, identity: IDENTITY, checkoutRoot: '/nonexistent-bots-checkout', botId: 'weekday-deep-review', definitionDigest: 'sha256:abc', by: 'enable' });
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
    approveDefinition({ stateRoot: root, identity: IDENTITY, checkoutRoot: '/nonexistent-bots-checkout', botId: 'weekday-deep-review', definitionDigest: 'sha256:abc', by: 'enable' });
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

  it('tells the next run what was declined or approved, and names the scope only on an approval', () => {
    const answeredAt = '2026-11-25T21:13:10.000Z';
    const base = {
      ...item(),
      prompt: 'Ship the release when the checks pass.',
      question: 'Publish the release?',
      shownArgs: '{"command":"npm publish"}',
      options: null,
      answer: { text: 'no', answeredAt, by: 'ada', scope: 'deny' as const },
    };
    const denied = buildResumedPrompt({
      ...base,
      grants: { kind: 'post', action: 'Ship the release?', rung: 'kind', scope: 'deny', grantedBy: 'ada', grantedAt: answeredAt },
    });
    if (!denied.ok) throw new Error(denied.reason);
    expect(denied.value).toBe([
      base.prompt,
      '',
      'An earlier run of this bot stopped to ask the operator a question. The operator has answered it.',
      'Question: Publish the release?',
      'Answer: no',
      'Granted scope: deny',
      'Declined action: {"command":"npm publish"}',
      'The operator declined this action. Do not do it and do not reach the same result another way. Say in your output that it was not done, and carry on only with work that does not need it.',
    ].join('\n'));
    const worded = buildResumedPrompt({ ...base, answer: { ...base.answer, text: 'Tag it first' } });
    expect(worded.ok && worded.value.endsWith("Answer: Tag it first\nDeclined action: {\"command\":\"npm publish\"}\nThe operator declined this action. Do not do it. Follow the operator's words instead. Do not reach the same result another way unless those words say so.")).toBe(true);

    const once = buildResumedPrompt({
      ...base,
      answer: { text: 'yes', answeredAt, by: 'ada', scope: 'once' as const },
      grants: { kind: 'post', action: 'Ship the release?', rung: 'kind', scope: 'once', grantedBy: 'ada', grantedAt: answeredAt },
    });
    if (!once.ok) throw new Error(once.reason);
    expect(once.value).toContain('Granted scope: once\nApproved action (use exactly this, ask again for anything else): {"command":"npm publish"}');
    expect(once.value.endsWith('Continue the work from where that run stopped, following the answer.')).toBe(true);

    const bare = buildResumedPrompt(base);
    const nullGrant = buildResumedPrompt({ ...base, grants: null });
    if (!bare.ok) throw new Error(bare.reason);
    if (!nullGrant.ok) throw new Error(nullGrant.reason);
    expect(nullGrant.value).not.toContain('Granted scope');
    expect(nullGrant.value).toBe(bare.value);
  });

  it('builds each resume from the first prompt, so an older yes approves nothing in the third run', () => {
    const answeredAt = '2026-11-25T21:13:10.000Z';
    const first = needsYou.prepareApprovalItem({ ...item(), createdAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 60_000).toISOString(), question: 'Send the notes?', options: null, basePrompt: 'Write the notes.' }, { to: 'a@example.com' });
    if (!first.ok) throw new Error(first.reason);
    const yes: NeedsYouItem = { ...first.value, answer: { text: 'yes', answeredAt, scope: 'once' } };
    const second = buildResumedPrompt(yes);
    if (!second.ok) throw new Error(second.reason);
    expect(second.value).toContain('Question: Send the notes?\nAnswer: yes');
    expect(second.value).toContain('Approved action (use exactly this, ask again for anything else): {"to":"a@example.com"}');

    const next: NeedsYouItem = { ...item(), id: 'r2', runId: 'r2', question: 'Which day comes next?', options: null, asks: 'answer', grants: null, prompt: second.value, basePrompt: 'Write the notes.', earlier: needsYou.earlierOf(yes), answer: { text: 'Friday', answeredAt } };
    expect(validateNeedsYouItem(next).ok).toBe(true);
    expect(buildResumedPrompt(next)).toEqual({ ok: true, value: [
      'Write the notes.',
      '',
      'Earlier question: Send the notes? Answer: yes. This is over and approves nothing now.',
      'An earlier run of this bot stopped to ask the operator a question. The operator has answered it.',
      'Question: Which day comes next?',
      'Answer: Friday',
      'This is an answer and not an approval. Ask again before an action that needs one.',
      'Continue the work from where that run stopped, following the answer.',
    ].join('\n') });
  });

  it.each([
    ['approve', true], [' approve ', true], ['change: keep the old name', true], ['approve, and add a test', true],
    ['approve\nand add a test', true],
    ['approved', false], ['Approve', false], ['#general', false], ['I approve', false], ['approve nothing yet, wait', false],
  ])('says for the answer %j whether it settles the question by an offered option: %s', (text, isSettled) => {
    const answered: NeedsYouItem = { ...item(), question: 'Plan 001 is ready. Do you approve it?', options: ['approve', 'change', 'reject'], asks: 'answer', answer: { text, answeredAt: '2026-11-25T21:13:10.000Z' } };
    const free = 'This is an answer and not an approval. Ask again before an action that needs one.';
    const settled = 'This settles the question above and nothing else. Ask again before any action the question does not name.';
    for (const [options, line, other] of [[answered.options, isSettled ? settled : free, isSettled ? free : settled], [null, free, settled]] as const) {
      const built = buildResumedPrompt({ ...answered, options });
      if (!built.ok) throw new Error(built.reason);
      expect(built.value.split('\n')).toContain(line);
      expect(built.value).not.toContain(other);
    }
  });

  it.each([
    ['Delete the production database?', false],
    ['Delete the production database or keep it?', false],
    ['May I go on? [ACTION:pay]', false],
    ['Transfer 500 euro to Anna?', false],
    ['Drop the production database?', false],
    ['Run `./deploy.sh`?', false],
    ['Keep the remove button?', false],
    ['Plan 001 is ready. Do you approve it? Then delete the old one.', false],
    ['May I change `.github/workflows/deploy.yml`, because the check is too slow?', false],
    ['May I change `AGENTS.md` and drop the database?', false],
    ['May I change `https://bank.example/limit`?', false],
    ['Plan system/014-login is ready. Do you approve it?', true],
    ['May I change `.github/workflows/deploy.yml`?', true],
    ['May I change `AGENTS.md`, `bots/remove-stale/BOT.md` and `.gitattributes`?', true],
  ])('lets an offered yes to %j settle it only when it is a fixed question of the factory: %s', (question, isSettled) => {
    const built = buildResumedPrompt({ ...item(), question, options: ['approve', 'reject'], asks: 'answer', answer: { text: 'approve', answeredAt: '2026-11-25T21:13:10.000Z' } });
    if (!built.ok) throw new Error(built.reason);
    expect(built.value.includes('This settles the question above')).toBe(isSettled);
    expect(built.value.includes('This is an answer and not an approval.')).toBe(!isSettled);
  });

  it('reads an option given with a refusal as a no', () => {
    const built = buildResumedPrompt({ ...item(), question: 'Do you approve it?', options: ['approve', 'reject'], asks: 'answer', answer: { text: 'approve', answeredAt: '2026-11-25T21:13:10.000Z', scope: 'deny' } });
    if (!built.ok) throw new Error(built.reason);
    expect(built.value).toContain('The operator declined this action.');
    expect(built.value).not.toContain('This settles the question above');
    expect(built.value).not.toContain('Continue the work');
  });

  it('stores what a question asks and shows, and refuses a field that does not fit it', () => {
    const open = { ...item(), createdAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 60_000).toISOString(), options: null };
    const shown = needsYou.prepareApprovalItem({ ...open, question: 'Delete the old build?' }, { command: 'rm -r [redacted: TOKEN]' });
    if (!shown.ok) throw new Error(shown.reason);
    expect(shown.value).toMatchObject({ asks: 'approval', masked: true, commandKinds: ['delete'], actionDigest: createHash('sha256').update('{"command":"rm -r [redacted: TOKEN]"}').digest('hex') });
    expect(validateNeedsYouItem(shown.value).ok).toBe(true);
    // The word message alone places it in send, and an answer to it must not become an approval of one.
    const plain = needsYou.prepareApprovalItem({ ...open, question: 'What should the commit message say?' }, {});
    if (!plain.ok) throw new Error(plain.reason);
    expect(plain.value).toMatchObject({ asks: 'answer', grants: null });
    expect(plain.value).not.toHaveProperty('nonce');
    expect(needsYou.approvalKindOf(plain.value)).toBe('other');

    for (const [detail, bad] of [
      ['asks', { asks: 'maybe' }],
      ['actionDigest', { actionDigest: 'a'.repeat(64) }],
      ['masked', { masked: 'no' }],
      ['commandKinds', { commandKinds: ['transfer'] }],
      ['basePrompt', { basePrompt: '' }],
      ['earlier', { earlier: [{ question: 'Send it?' }] }],
      ['notice', { notice: 'other' }],
      ['changedKeys', { notice: 'failure', changedKeys: [] }],
      ['askedAgainAt', { askedAgain: 'used-up', askedAgainAt: open.createdAt }],
    ] as const) {
      expect(validateNeedsYouItem({ ...shown.value, ...bad }), detail).toEqual({ ok: false, reason: 'item-field-invalid', detail });
    }
    expect(validateNeedsYouItem({ ...open, notice: 'config-changed', changedKeys: [{ key: 'core.hookspath', before: null, after: '/tmp/x' }] }).ok).toBe(true);
    expect(validateNeedsYouItem({ ...shown.value, askedAgain: 'expired', askedAgainAt: open.createdAt }).ok).toBe(true);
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
    approveDefinition({ stateRoot: root, identity: PROPOSAL_IDENTITY, checkoutRoot: '/nonexistent-bots-checkout', botId: 'hello', definitionDigest: 'sha256:abc', by: 'enable' });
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
    approveDefinition({ stateRoot: root, identity: IDENTITY, checkoutRoot: tempDir('bots-approve-'), botId: 'weekday-deep-review', definitionDigest: 'sha256:' + 'a'.repeat(64), by: 'enable' });
    const notice = writeNeedsYouItem(root, { ...item(), kind: 'failure-notice' });
    if (!notice.ok) throw new Error(notice.reason);
    expect(holdForBot(root, IDENTITY, 'weekday-deep-review', NOW)).toBeNull();
    const decision = writeNeedsYouItem(root, item());
    if (!decision.ok) throw new Error(decision.reason);
    expect(holdForBot(root, IDENTITY, 'weekday-deep-review', NOW)).toMatchObject({ kind: 'open', item: { id: 'r1' } });
  });
});

describe('withdrawn needs-you state', () => {
  const NOW = new Date('2026-11-23T00:00:00Z');

  function parked(runId: string): RunRecord {
    return {
      schemaVersion: 1 as const,
      identity: { repository: IDENTITY, repositoryPath: '/tmp/repo', botId: 'weekday-deep-review', runId, definitionDigest: `sha256:${'a'.repeat(64)}` },
      request: { requestId: null, leaseNonce: null, resultEventId: null, firedSlot: null },
      dispatch: { source: 'manual', scheduledAt: null, dispatchedAt: CREATED.toISOString(), latenessSeconds: null, latenessClass: null, skippedSlots: null },
      budget: { declared: { maxIterations: 1, maxDurationMinutes: 5, timeoutSeconds: 60 }, measured: { iterations: 0, elapsedMinutes: null, costUsd: null, costSource: null } },
      posture: { isolation: 'shared', sandbox: 'read-only', executorKind: 'cli-codex', model: null, apps: [] },
      exit: { reason: 'awaiting-decision', class: 'operator', needsYouItemId: runId },
      evidence: { runFolder: '/tmp/run', ledgerDir: null, receiptDir: null, observabilityStream: null, worktreePath: null, branch: null },
      delivery: [],
    };
  }

  function writeBotFile(checkoutRoot: string, botId: string, body: string): void {
    mkdirSync(join(checkoutRoot, 'bots', botId), { recursive: true });
    writeFileSync(join(checkoutRoot, 'bots', botId, 'BOT.md'), body);
  }

  function openItem(botId: string, id = botId): NeedsYouItem {
    return { ...item(), id, runId: id, botId };
  }

  it('derives withdrawn from a removed, a disabled and a re-approved bot', () => {
    const root = stateRoot();
    const checkoutRoot = tempDir('bots-withdraw-checkout-');
    for (const botId of ['removed-bot', 'disabled-bot', 'reapproved-bot', 'untouched-bot']) {
      writeBotFile(checkoutRoot, botId, `First definition of ${botId}.\n`);
    }
    const bots = ['removed-bot', 'disabled-bot', 'reapproved-bot', 'untouched-bot'];
    const oldDigest = `sha256:${'a'.repeat(64)}`;
    for (const botId of bots) {
      approveDefinition({ stateRoot: root, identity: IDENTITY, checkoutRoot, botId, definitionDigest: oldDigest, by: 'enable', now: new Date('2026-11-20T00:00:00Z') });
    }
    const oldApproval = readApproval(root, IDENTITY, 'reapproved-bot');
    if (oldApproval === null) throw new Error('no old approval');
    const oldKey = approvalKeyOf(oldApproval);
    for (const botId of ['removed-bot', 'disabled-bot', 'untouched-bot']) {
      const approval = readApproval(root, IDENTITY, botId);
      if (approval === null) throw new Error('no approval');
      const record = parked(botId);
      const written = writeRunRecord(root, { ...record, identity: { ...record.identity, botId, runId: botId, approvalKey: approvalKeyOf(approval) } });
      if (!written.ok) throw new Error(written.reason);
      const item = writeNeedsYouItem(root, openItem(botId));
      if (!item.ok) throw new Error(item.reason);
    }
    const oldRecord = parked('reapproved-bot');
    const writtenOld = writeRunRecord(root, { ...oldRecord, identity: { ...oldRecord.identity, botId: 'reapproved-bot', runId: 'reapproved-bot', definitionDigest: oldDigest, approvalKey: oldKey } });
    if (!writtenOld.ok) throw new Error(writtenOld.reason);
    const reapprovedItem = writeNeedsYouItem(root, openItem('reapproved-bot'));
    if (!reapprovedItem.ok) throw new Error(reapprovedItem.reason);
    writeBotFile(checkoutRoot, 'reapproved-bot', 'Second definition of reapproved-bot.\n');
    approveDefinition({ stateRoot: root, identity: IDENTITY, checkoutRoot, botId: 'reapproved-bot', definitionDigest: `sha256:${'b'.repeat(64)}`, by: 'manual-run', now: new Date('2026-11-21T00:00:00Z') });
    rmSync(join(checkoutRoot, 'bots', 'removed-bot', 'BOT.md'));
    expect(setSwitch(root, IDENTITY, 'disabled-bot', 'disabled').ok).toBe(true);

    const listed = listNeedsYouItems(root, IDENTITY, NOW, checkoutRoot);
    const byBot = new Map(listed.items.map((entry) => [entry.item.botId, entry]));
    expect(byBot.get('removed-bot')).toMatchObject({ state: 'withdrawn', withdrawnCause: 'bot-removed' });
    expect(byBot.get('disabled-bot')).toMatchObject({ state: 'withdrawn', withdrawnCause: 'bot-disabled' });
    expect(byBot.get('reapproved-bot')).toMatchObject({ state: 'withdrawn', withdrawnCause: 'approval-changed' });
    expect(byBot.get('untouched-bot')).toMatchObject({ state: 'open', withdrawnCause: null });
    expect(needsYouState(openItem('removed-bot'), NOW)).toBe('open');
  });

  it('a withdrawn item holds no bot', () => {
    const root = stateRoot();
    expect(setSwitch(root, IDENTITY, 'weekday-deep-review', 'disabled').ok).toBe(true);
    const written = writeNeedsYouItem(root, openItem('weekday-deep-review'));
    if (!written.ok) throw new Error(written.reason);
    const listed = listNeedsYouItems(root, IDENTITY, NOW);
    expect(listed.items[0]).toMatchObject({ state: 'withdrawn', withdrawnCause: 'bot-disabled' });
    expect(holdForBot(root, IDENTITY, 'weekday-deep-review', NOW)).toBeNull();
    expect(openItemForBot(root, IDENTITY, 'weekday-deep-review', NOW)).toBeNull();
    // A disabled bot re-enabled under the same files turns the unexpired item open again.
    expect(clearSwitch(root, IDENTITY, 'weekday-deep-review', 'disabled').ok).toBe(true);
    const approval = approveDefinition({ stateRoot: root, identity: IDENTITY, checkoutRoot: tempDir('bots-approve-'), botId: 'weekday-deep-review', definitionDigest: `sha256:${'a'.repeat(64)}`, by: 'enable' });
    expect(approvalKeyOf(approval)).toMatch(/^sha256:/);
    expect(listNeedsYouItems(root, IDENTITY, NOW).items[0]).toMatchObject({ state: 'open', withdrawnCause: null });
  });

  it('keeps the precedence and never withdraws a non-decision kind', () => {
    const root = stateRoot();
    expect(setSwitch(root, IDENTITY, 'weekday-deep-review', 'disabled').ok).toBe(true);
    const expired = { ...openItem('weekday-deep-review', 'expired1'), createdAt: '2026-10-01T00:00:00.000Z', expiresAt: '2026-10-02T00:00:00.000Z' };
    const answered = { ...openItem('weekday-deep-review', 'answered1'), answer: { text: 'merge', answeredAt: CREATED.toISOString() } };
    const open = openItem('weekday-deep-review', 'open1');
    const proposal = { ...openItem('weekday-deep-review', 'proposal1'), kind: 'memory-proposal' as const, proposalType: 'user' as const, proposalFact: 'Prefers tea.', proposalBotId: 'weekday-deep-review' };
    const notice = { ...openItem('weekday-deep-review', 'notice1'), kind: 'failure-notice' as const };
    for (const entry of [expired, answered, open, proposal, notice]) {
      const written = writeNeedsYouItem(root, entry);
      if (!written.ok) throw new Error(written.reason);
    }
    const listed = listNeedsYouItems(root, IDENTITY, NOW);
    const byId = new Map(listed.items.map((entry) => [entry.item.id, entry]));
    expect(byId.get('expired1')).toMatchObject({ state: 'expired' });
    expect(byId.get('answered1')).toMatchObject({ state: 'answered' });
    expect(byId.get('open1')).toMatchObject({ state: 'withdrawn', withdrawnCause: 'bot-disabled' });
    expect(byId.get('proposal1')).toMatchObject({ state: 'open', withdrawnCause: null });
    expect(byId.get('notice1')).toMatchObject({ state: 'open', withdrawnCause: null });
  });

  it('a standing grant cannot answer a withdrawn item', () => {
    const root = stateRoot();
    const checkoutRoot = tempDir('bots-grant-checkout-');
    writeBotFile(checkoutRoot, 'weekday-deep-review', 'Definition.\n');
    const parked = openItem('weekday-deep-review');
    const written = writeNeedsYouItem(root, parked);
    if (!written.ok) throw new Error(written.reason);
    expect(setSwitch(root, IDENTITY, 'weekday-deep-review', 'disabled').ok).toBe(true);
    const grant = writeStandingGrant(root, IDENTITY, { ...GRANT_BINDING, botId: 'weekday-deep-review', kind: 'send', target: ADA, grantedBy: 'ada', hours: 1, now: CREATED });
    if (!grant.ok) throw new Error(grant.reason);
    const at = new Date(CREATED.getTime() + 60_000);
    const refused = needsYou.answerByGrant({
      stateRoot: root,
      item: parked,
      grant: grant.value,
      checkoutRoot,
      enqueue: enqueueRequest,
      now: at,
    });
    expect(refused).toEqual({ ok: false, reason: 'item-withdrawn', detail: 'bot-disabled' });
    const read = readNeedsYouItem(root, IDENTITY, 'weekday-deep-review');
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.answer).toBeNull();
    expect(read.value.resumeRequestId).toBeNull();
    expect(itemAwaitingResume(root, IDENTITY, 'weekday-deep-review', at)).toBeNull();
  });

  it('does not judge removal without a checkout root and falls back to the definition digest for a keyless record', () => {
    const root = stateRoot();
    const checkoutRoot = join(tempDir('bots-missing-'), 'not-there');
    const record = parked('r1');
    const legacy = writeRunRecord(root, { ...record, identity: { ...record.identity, definitionDigest: `sha256:${'c'.repeat(64)}` } });
    if (!legacy.ok) throw new Error(legacy.reason);
    const written = writeNeedsYouItem(root, openItem('weekday-deep-review', 'r1'));
    if (!written.ok) throw new Error(written.reason);
    approveDefinition({ stateRoot: root, identity: IDENTITY, checkoutRoot: tempDir('bots-approve-'), botId: 'weekday-deep-review', definitionDigest: `sha256:${'c'.repeat(64)}`, by: 'enable' });
    expect(listNeedsYouItems(root, IDENTITY, NOW, checkoutRoot).items[0]).toMatchObject({ state: 'open' });
    approveDefinition({ stateRoot: root, identity: IDENTITY, checkoutRoot: tempDir('bots-approve-'), botId: 'weekday-deep-review', definitionDigest: `sha256:${'d'.repeat(64)}`, by: 'enable' });
    expect(listNeedsYouItems(root, IDENTITY, NOW, checkoutRoot).items[0]).toMatchObject({ state: 'withdrawn', withdrawnCause: 'approval-changed' });
  });
});
