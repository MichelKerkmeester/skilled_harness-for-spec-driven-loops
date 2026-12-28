// ───────────────────────────────────────────────────────────────────
// MODULE: Answer Tests
// ───────────────────────────────────────────────────────────────────
//
// bots answer: the answer is recorded before one resume request keyed by the
// item, and the item can expire.

import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { userInfo } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import { afterEach, describe, expect, it } from 'vitest';

import { classifyAction, clipAction } from '../lib/action-kind.js';
import { answerItem, takeBackAnswer } from '../lib/answer.js';
import { approveDefinition, readApproval } from '../lib/approval.js';
import { decideApproval } from '../lib/approval-ladder.js';
import { CHANNEL_NAMES } from '../lib/channel.js';
import { rosterAdd } from '../lib/channel-link.js';
import { appendMemoryEntry, botMemoryFile, forgetMemoryEntry, MEMORY_LIMITS, readMemoryFile } from '../lib/memory.js';
import { itemAwaitingResume, needsYouExpiry, needsYouState, prepareApprovalItem, readNeedsYouItem, validateNeedsYouItem, writeNeedsYouItem } from '../lib/needs-you.js';
import { requestIdFor } from '../lib/request-record.js';
import { claimRequest, finishRequest, quarantineRequest, RETRY_BOUND_REASON } from '../lib/request-queue.js';
import { fatigueQuestion } from '../lib/routine-state.js';
import { readRunRecord, writeRunRecord } from '../lib/run-record.js';
import { generationStampFile, newRunId, runBot } from '../lib/runner.js';
import { proposalFile, writeProposal } from '../lib/skill-proposal.js';
import { loadSkills } from '../lib/skills.js';
import { grantCoversQuestion, grantsFolder, identityStatePaths, needsYouFile, parseGrantTarget, readLiveBypass, readLiveGrant } from '../lib/state-root.js';
import { setSwitch } from '../lib/switches.js';
import { approveBots, botWorld, filesUnder, IDENTITY, runCli, writeBot } from './runner-support.js';
import { entries, queueOf, records, writeItem } from './queue-support.js';
import { cleanupTemp, HAS_SKILLED, REAL_CHECKOUT, tempDir, writeConfig } from './support.js';

import type { AnswerOrigin, AnswerScope, NeedsYouItem, ParkedAnswer, ParkedQuestion } from '../lib/needs-you.js';
import type { RunRecord } from '../lib/run-record.js';
import type { BotWorld } from './runner-support.js';

afterEach(cleanupTemp);

const DAY_MS = 24 * 60 * 60 * 1000;

// The answer shape stored before answers named anyone.
const LEGACY_PATH = join(REAL_CHECKOUT, 'specs', 'system-skilled-bots', '003-openbot-parity-build', '001-activity-and-actor', 'design', 'fixtures', 'legacy-records.json');

// A tree without the specs fixtures has no legacy shape to read, so the file still loads and only the case that reads it stands down.
const LEGACY = (existsSync(LEGACY_PATH)
  ? JSON.parse(readFileSync(LEGACY_PATH, 'utf8'))
  : { answerBefore001: { text: '', answeredAt: '' } }) as { answerBefore001: { text: string; answeredAt: string } };

// The child that races one answer: it announces itself, waits for the other child, then answers.
const ANSWER_CHILD = `
import { existsSync, writeFileSync } from 'node:fs';

const [answerUrl, mineReady, otherReady, checkoutRoot, itemId, text, surface = 'terminal', actor] = process.argv.slice(2);
const { answerItem } = await import(answerUrl);
writeFileSync(mineReady, '');
const sleeper = new Int32Array(new SharedArrayBuffer(4));
const until = Date.now() + 15_000;
while (!existsSync(otherReady) && Date.now() < until) Atomics.wait(sleeper, 0, 0, 5);
// A child that never saw the other would answer alone, and two lone answers in turn pass for a race that never ran.
if (!existsSync(otherReady)) {
  process.stderr.write('the other child never announced itself, so no race ran');
  process.exit(3);
}
const result = answerItem({ checkoutRoot, itemId, text, env: process.env, surface, ...(actor === undefined ? {} : { actor }) });
process.stdout.write(JSON.stringify(result));
`;

function generation(world: BotWorld): number {
  const path = generationStampFile(world.stateRoot, IDENTITY);
  return existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as { generation: number }).generation : 0;
}

async function parkedItemId(world: BotWorld): Promise<string> {
  const parked = await runBot(world.input('needs-decision'));
  if (parked.kind !== 'awaiting-decision') throw new Error(`expected a parked run, got ${parked.kind}`);
  return parked.itemId;
}

/** A question with its own replies, as the runtime stores one now. */
function replyItem(world: BotWorld): NeedsYouItem {
  const item: NeedsYouItem = { ...writeItem(world, 'manual-ok'), asks: 'answer' };
  const written = writeNeedsYouItem(world.stateRoot, item);
  if (!written.ok) throw new Error(written.reason);
  return item;
}

function proposal(world: BotWorld, overrides: Partial<NeedsYouItem> = {}): NeedsYouItem {
  const now = new Date();
  const id = newRunId(now);
  const item: NeedsYouItem = {
    id,
    runId: id,
    botId: 'memory-proposals',
    identity: IDENTITY,
    question: 'Remember this fact for manual-ok: Prefers ISO dates.',
    options: ['confirm', 'reject'],
    createdAt: now.toISOString(),
    expiresAt: needsYouExpiry(now, 7),
    evidence: [],
    prompt: 'The dispatched prompt.',
    specFolder: null,
    answer: null,
    resumeRequestId: null,
    kind: 'memory-proposal',
    proposalType: 'user',
    proposalFact: 'Prefers ISO dates.',
    proposalBotId: 'manual-ok',
    ...overrides,
  };
  const written = writeNeedsYouItem(world.stateRoot, item);
  if (!written.ok) throw new Error(written.reason);
  return item;
}

// A record with every field group filled, for one completed run of the manual-ok bot.
function completedRecord(runFolder: string, runId: string): RunRecord {
  return {
    schemaVersion: 1,
    identity: {
      repository: IDENTITY,
      repositoryPath: '/work/acme/tool',
      botId: 'manual-ok',
      runId,
      definitionDigest: 'sha256:abc123',
    },
    request: { requestId: 'req-1', leaseNonce: 'nonce-1', resultEventId: 'evt-1', firedSlot: '2026-11-25T21:02:04Z' },
    dispatch: {
      source: 'launchd',
      scheduledAt: '2026-11-25T21:02:04Z',
      dispatchedAt: '2026-11-25T21:02:08Z',
      latenessSeconds: 4,
      latenessClass: 'on-time',
      skippedSlots: { count: 0, slots: [] },
    },
    budget: {
      declared: { maxIterations: 6, maxDurationMinutes: 120, timeoutSeconds: 900 },
      measured: { iterations: 3, elapsedMinutes: 12.5, costUsd: null, costSource: null },
    },
    posture: { isolation: 'worktree', sandbox: 'workspace-write', executorKind: 'cli-opencode', model: 'deepseek-v4-flash', apps: [] },
    exit: { reason: 'completed', class: null, needsYouItemId: null },
    evidence: {
      runFolder,
      ledgerDir: `${runFolder}/ledger`,
      receiptDir: `${runFolder}/receipts`,
      observabilityStream: `${runFolder}/events.jsonl`,
      worktreePath: '/work/acme/tool-wt/r1',
      branch: 'bots/r1',
    },
    delivery: [{ channel: 'desktop', target: 'local', state: 'attempted', evidence: null }],
  };
}

/** Where a confirmed proposal of one name installs in a world's Skilled tree. */
function botSkillFolder(world: BotWorld, name: string): string {
  return join(world.skilledTree, '.skilled', 'bot-skills', name);
}

/**
 * A world holding one completed run of manual-ok and the skill proposal that run produced. The
 * draft's placeholder description is rewritten, the edit an operator makes before a confirm can
 * install it, unless the test keeps it.
 */
function skillProposal(world: BotWorld, name = 'report', rewrite = true): { runId: string; actor: string } {
  const runId = newRunId();
  const written = writeRunRecord(world.stateRoot, completedRecord(tempDir('bots-run-'), runId));
  if (!written.ok) throw new Error(written.reason);
  const proposed = writeProposal({
    stateRoot: world.stateRoot,
    identity: IDENTITY,
    checkoutRoot: world.checkoutRoot,
    skilledTree: world.skilledTree,
    runId,
    name,
    expiryDays: 7,
    env: world.env,
  });
  expect(proposed.ok).toBe(true);
  if (!proposed.ok) throw new Error(proposed.reason);
  if (rewrite) {
    const draft = readFileSync(proposed.value.draftPath, 'utf8');
    writeFileSync(proposed.value.draftPath, draft.replace(/^description: .*$/m, 'description: "Writes the report the way manual-ok did."'));
  }
  return { runId, actor: userInfo().username };
}

describe('bots answer', () => {
  it('stores one resume request for the same answer twice, marks the item answered and drains into one run', async () => {
    const world = botWorld();
    const itemId = await parkedItemId(world);
    const stampBefore = generation(world);

    const first = runCli(world, ['answer', itemId, 'merge']);
    expect(first.status).toBe(0);
    expect(first.stdout).toMatch(/resume request rq-[0-9a-f]{32} enqueued/);
    const second = runCli(world, ['answer', itemId, 'merge']);
    expect(second.status).toBe(0);
    expect(second.stdout).toContain('duplicate');
    expect(generation(world)).toBe(stampBefore + 1);

    const requestId = /rq-[0-9a-f]{32}/.exec(first.stdout)?.[0] as string;
    expect(entries(queueOf(world).inbox)).toEqual([`${requestId}.json`]);
    const item = readNeedsYouItem(world.stateRoot, IDENTITY, itemId);
    if (!item.ok) throw new Error(item.reason);
    expect(needsYouState(item.value)).toBe('answered');
    expect(item.value.resumeRequestId).toBe(requestId);

    const drained = runCli(world, ['drain']);
    expect(drained.status).toBe(0);
    expect(drained.stdout).toBe(`${requestId} ran\n`);
    const joined = records(world).filter((record) => record.request.resumedItemId === itemId);
    expect(joined).toHaveLength(1);
    expect(joined[0]?.request.requestId).toBe(requestId);
  }, 120_000);

  it('records the answer before it enqueues', async () => {
    const world = botWorld();
    const itemId = await parkedItemId(world);
    let seen: string | null = 'not called';
    const result = answerItem({
      checkoutRoot: world.checkoutRoot,
      itemId,
      text: 'merge',
      env: world.env,
      surface: 'terminal',
      enqueue: (stateRoot, request) => {
        const item = readNeedsYouItem(stateRoot, IDENTITY, itemId);
        seen = item.ok ? needsYouState(item.value) : item.reason;
        return { ok: true, value: { status: 'enqueued', requestId: request.id, path: null } };
      },
    });
    expect(result.ok).toBe(true);
    expect(seen).toBe('answered');
  }, 60_000);

  it('queues one resume when the same answer is sent twice', () => {
    const world = botWorld();
    const item = writeItem(world, 'manual-ok');
    const calls: string[] = [];
    const enqueue = (_stateRoot: string, request: { id: string }) => {
      calls.push(request.id);
      return { ok: true as const, value: { status: 'enqueued' as const, requestId: request.id, path: null } };
    };

    const first = answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'merge', env: world.env, surface: 'terminal', actor: 'ada', enqueue });
    if (!first.ok) throw new Error(first.reason);
    expect(first.value.status).toBe('enqueued');

    const second = answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'merge', env: world.env, surface: 'terminal', actor: 'ada', enqueue });
    expect(second).toMatchObject({ ok: true, value: { status: 'duplicate', requestId: first.value.requestId, itemId: item.id } });
    expect(calls).toEqual([first.value.requestId]);
  }, 60_000);

  it('answers again once the resume is quarantined and queues a fresh resume', () => {
    const world = botWorld();
    const item = writeItem(world, 'manual-ok');
    const answer = () => answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'merge', scope: 'once', env: world.env, surface: 'terminal', actor: 'ada' });
    const first = answer();
    if (!first.ok) throw new Error(first.reason);
    expect(first.value.status).toBe('enqueued');
    const name = `${first.value.requestId}.json`;
    expect(entries(queueOf(world).inbox)).toEqual([name]);

    // The drain quarantines the resume it took, so the request never ran and the item still names it.
    expect(claimRequest(queueOf(world), name).ok).toBe(true);
    expect(quarantineRequest(queueOf(world), name, first.value.requestId, RETRY_BOUND_REASON, null).ok).toBe(true);
    expect(entries(queueOf(world).quarantine)).toContain(name);

    const again = answer();
    if (!again.ok) throw new Error(again.reason);
    expect(again.value.status).toBe('enqueued');
    expect(again.value.requestId).toBe(first.value.requestId);
    expect(entries(queueOf(world).inbox)).toEqual([name]);
  }, 60_000);

  it('answers as a duplicate once a fresh resume waits after the quarantine', () => {
    const world = botWorld();
    const item = writeItem(world, 'manual-ok');
    const answer = () => answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'merge', scope: 'once', env: world.env, surface: 'terminal', actor: 'ada' });
    const first = answer();
    if (!first.ok) throw new Error(first.reason);
    expect(first.value.status).toBe('enqueued');
    const name = `${first.value.requestId}.json`;

    expect(claimRequest(queueOf(world), name).ok).toBe(true);
    expect(quarantineRequest(queueOf(world), name, first.value.requestId, RETRY_BOUND_REASON, null).ok).toBe(true);

    const again = answer();
    expect(again).toMatchObject({ ok: true, value: { status: 'enqueued', requestId: first.value.requestId } });
    expect(entries(queueOf(world).inbox)).toEqual([name]);

    // The quarantined file stays behind, so the queued copy is what tells this answer the resume was already sent.
    const third = answer();
    expect(third).toMatchObject({ ok: true, value: { status: 'duplicate', requestId: first.value.requestId } });
    expect(entries(queueOf(world).inbox)).toEqual([name]);
    expect(entries(queueOf(world).quarantine)).toContain(name);
  }, 60_000);

  it('answers as a duplicate once the fresh resume has finished', () => {
    const world = botWorld();
    const item = writeItem(world, 'manual-ok');
    const answer = () => answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'merge', scope: 'once', env: world.env, surface: 'terminal', actor: 'ada' });
    const first = answer();
    if (!first.ok) throw new Error(first.reason);
    expect(first.value.status).toBe('enqueued');
    const name = `${first.value.requestId}.json`;

    expect(claimRequest(queueOf(world), name).ok).toBe(true);
    expect(quarantineRequest(queueOf(world), name, first.value.requestId, RETRY_BOUND_REASON, null).ok).toBe(true);

    const again = answer();
    expect(again).toMatchObject({ ok: true, value: { status: 'enqueued', requestId: first.value.requestId } });

    // The fresh resume runs, so its done file is what tells a later answer that nothing waits to be sent again.
    expect(claimRequest(queueOf(world), name).ok).toBe(true);
    expect(finishRequest(queueOf(world), name).ok).toBe(true);

    // The quarantine copy leaves with the run, so no finished resume reads as one still waiting to be sent.
    expect(entries(queueOf(world).quarantine)).toEqual([]);

    const third = answer();
    expect(third).toMatchObject({ ok: true, value: { status: 'duplicate', requestId: first.value.requestId } });
    expect(entries(queueOf(world).inbox)).toEqual([]);
    expect(entries(queueOf(world).done)).toEqual([name]);

    // A retention prune takes the done file away, and the finished resume is still no fresh request.
    rmSync(join(queueOf(world).done, name), { force: true });
    const fourth = answer();
    expect(fourth).toMatchObject({ ok: true, value: { status: 'duplicate', requestId: first.value.requestId } });
    expect(entries(queueOf(world).inbox)).toEqual([]);
  }, 60_000);

  it('keeps a resend duplicate while the resume is claimed, before it is quarantined', () => {
    const world = botWorld();
    const item = writeItem(world, 'manual-ok');
    const answer = () => answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'merge', scope: 'once', env: world.env, surface: 'terminal', actor: 'ada' });
    const first = answer();
    if (!first.ok) throw new Error(first.reason);
    expect(first.value.status).toBe('enqueued');
    const name = `${first.value.requestId}.json`;

    const queued = answer();
    expect(queued).toMatchObject({ ok: true, value: { status: 'duplicate', requestId: first.value.requestId } });
    expect(entries(queueOf(world).inbox)).toEqual([name]);

    // The claim moves the one live request out of the inbox, and the answer is still no fresh request.
    expect(claimRequest(queueOf(world), name).ok).toBe(true);
    const claimed = answer();
    expect(claimed).toMatchObject({ ok: true, value: { status: 'duplicate', requestId: first.value.requestId } });
    expect(entries(queueOf(world).inbox)).toEqual([]);
  }, 60_000);

  it('refuses a different answer, an unknown item, a missing text and a secret named by key', async () => {
    const secret = 'Zx9-deploy-token-value-42';
    const world = botWorld({ DEPLOY_TOKEN: secret });
    const itemId = await parkedItemId(world);
    expect(runCli(world, ['answer', itemId, 'merge']).status).toBe(0);

    const different = runCli(world, ['answer', itemId, 'open a PR']);
    expect(different.status).not.toBe(0);
    expect(different.stderr).toContain('item-answered-differently');

    const unknown = runCli(world, ['answer', '20991231T000000Z-deadbeef', 'merge']);
    expect(unknown.status).not.toBe(0);
    expect(unknown.stderr).toContain('item-unknown');

    expect(runCli(world, ['answer', itemId]).status).toBe(2);

    const open = writeItem(world, 'manual-ok');
    const leaked = runCli(world, ['answer', open.id, `use ${secret}`]);
    expect(leaked.status).not.toBe(0);
    expect(leaked.stderr).toContain('DEPLOY_TOKEN');
    expect(leaked.stderr).not.toContain(secret);
    const stillOpen = readNeedsYouItem(world.stateRoot, IDENTITY, open.id);
    expect(stillOpen.ok && needsYouState(stillOpen.value)).toBe('open');
  }, 120_000);

  it('answer refuses a broken secret', () => {
    const secret = 'Zx9BrokenValue42qProofToken';
    const world = botWorld({ DEPLOY_TOKEN: secret });
    const item = writeItem(world, 'manual-ok');
    const broken = `use ${secret.slice(0, 10)}\n    ${secret.slice(10)}`;
    const refused = answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: broken, env: world.env, surface: 'terminal', actor: 'ada' });
    expect(refused).toMatchObject({ ok: false, reason: 'answer-secret' });
    if (!refused.ok) {
      expect(refused.detail).toContain('DEPLOY_TOKEN');
      expect(refused.detail).not.toContain(secret);
    }
    const stored = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
    if (!stored.ok) throw new Error(stored.reason);
    expect(stored.value.answer).toBeNull();
    expect(needsYouState(stored.value)).toBe('open');
    expect(entries(queueOf(world).inbox)).toEqual([]);
  }, 60_000);

  it('reads an unanswered item as expired once needsYou.expiryDays have passed, and refuses to answer it', async () => {
    const world = botWorld();
    writeConfig(world.checkoutRoot, { identity: IDENTITY, needsYou: { expiryDays: 2 } });
    const itemId = await parkedItemId(world);
    const item = readNeedsYouItem(world.stateRoot, IDENTITY, itemId);
    if (!item.ok) throw new Error(item.reason);
    const expiresAt = Date.parse(item.value.expiresAt);
    expect(expiresAt - Date.parse(item.value.createdAt)).toBe(2 * DAY_MS);
    expect(needsYouState(item.value, new Date(expiresAt - 1))).toBe('open');
    expect(needsYouState(item.value, new Date(expiresAt))).toBe('expired');
    expect(
      answerItem({ checkoutRoot: world.checkoutRoot, itemId, text: 'merge', env: world.env, surface: 'terminal', now: new Date(expiresAt) }),
    ).toMatchObject({ ok: false, reason: 'item-expired' });

    const stale = writeItem(world, 'manual-ok', { createdAt: new Date(Date.now() - 3 * DAY_MS), expiryDays: 2 });
    const refused = runCli(world, ['answer', stale.id, 'merge']);
    expect(refused.status).not.toBe(0);
    expect(refused.stderr).toContain('item-expired');
    expect(runCli(world, ['inbox']).stdout).toContain(`expired\t${stale.id}`);
    expect(entries(queueOf(world).inbox)).toEqual([]);
  }, 120_000);

  it('records the actor in by', async () => {
    const world = botWorld();
    const first = await parkedItemId(world);
    const answered = answerItem({ checkoutRoot: world.checkoutRoot, itemId: first, text: 'merge', env: world.env, surface: 'terminal', actor: 'ada' });
    expect(answered.ok).toBe(true);
    const firstItem = readNeedsYouItem(world.stateRoot, IDENTITY, first);
    if (!firstItem.ok) throw new Error(firstItem.reason);
    expect(firstItem.value.answer?.by).toBe('ada');
    const record = readRunRecord(world.stateRoot, IDENTITY, first);
    if (!record.ok) throw new Error(record.reason);
    expect(record.value.record.answeredBy).toBe('ada');

    const second = await parkedItemId(world);
    const anonymous = answerItem({ checkoutRoot: world.checkoutRoot, itemId: second, text: 'merge', env: world.env, surface: 'terminal' });
    expect(anonymous.ok).toBe(true);
    const secondItem = readNeedsYouItem(world.stateRoot, IDENTITY, second);
    if (!secondItem.ok) throw new Error(secondItem.reason);
    const osName = userInfo().username;
    expect(secondItem.value.answer?.by).toBe(/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(osName) ? osName : null);

    const third = await parkedItemId(world);
    const cased = answerItem({ checkoutRoot: world.checkoutRoot, itemId: third, text: 'merge', env: world.env, surface: 'terminal', actor: 'Ada' });
    expect(cased.ok).toBe(true);
    const thirdItem = readNeedsYouItem(world.stateRoot, IDENTITY, third);
    if (!thirdItem.ok) throw new Error(thirdItem.reason);
    expect(thirdItem.value.answer?.by).toBe('Ada');
    expect(thirdItem.value.answer?.by).not.toBe(firstItem.value.answer?.by);
  }, 120_000);

  it.skipIf(!HAS_SKILLED)('records the scope and refuses another (needs the specs legacy-records fixture)', async () => {
    const world = botWorld();
    const denied = await parkedItemId(world);
    const deniedAnswer = answerItem({ checkoutRoot: world.checkoutRoot, itemId: denied, text: 'merge', env: world.env, surface: 'terminal', actor: 'ada', scope: 'deny' });
    expect(deniedAnswer.ok).toBe(true);
    const deniedItem = readNeedsYouItem(world.stateRoot, IDENTITY, denied);
    if (!deniedItem.ok) throw new Error(deniedItem.reason);
    expect(deniedItem.value.answer?.scope).toBe('deny');

    const fresh = await parkedItemId(world);
    const onceAnswer = answerItem({ checkoutRoot: world.checkoutRoot, itemId: fresh, text: 'merge', env: world.env, surface: 'terminal', actor: 'ada' });
    expect(onceAnswer.ok).toBe(true);
    const freshItem = readNeedsYouItem(world.stateRoot, IDENTITY, fresh);
    if (!freshItem.ok) throw new Error(freshItem.reason);
    expect(freshItem.value.answer?.scope).toBe('once');

    const duplicate = answerItem({ checkoutRoot: world.checkoutRoot, itemId: fresh, text: 'merge', env: world.env, surface: 'terminal', actor: 'ada', scope: 'once' });
    expect(duplicate.ok && duplicate.value.status).toBe('duplicate');
    const other = answerItem({ checkoutRoot: world.checkoutRoot, itemId: fresh, text: 'merge', env: world.env, surface: 'terminal', actor: 'ada', scope: 'deny' });
    expect(other).toMatchObject({ ok: false, reason: 'item-answered-differently' });

    const legacy = writeItem(world, 'manual-ok');
    const written = writeNeedsYouItem(world.stateRoot, { ...legacy, answer: LEGACY.answerBefore001 });
    if (!written.ok) throw new Error(written.reason);
    const legacySent = answerItem({ checkoutRoot: world.checkoutRoot, itemId: legacy.id, text: LEGACY.answerBefore001.text, env: world.env, surface: 'terminal', actor: 'ada' });
    expect(legacySent.ok && legacySent.value.status).toBe('enqueued');
    const legacyDuplicate = answerItem({ checkoutRoot: world.checkoutRoot, itemId: legacy.id, text: LEGACY.answerBefore001.text, env: world.env, surface: 'terminal', actor: 'ada' });
    expect(legacyDuplicate.ok && legacyDuplicate.value.status).toBe('duplicate');
    const legacyOther = answerItem({ checkoutRoot: world.checkoutRoot, itemId: legacy.id, text: LEGACY.answerBefore001.text, env: world.env, surface: 'terminal', actor: 'ada', scope: 'deny' });
    expect(legacyOther).toMatchObject({ ok: false, reason: 'item-answered-differently' });
  }, 120_000);

  it('takes an explicit actor with no tty', async () => {
    expect(process.stdin.isTTY).not.toBe(true);
    const world = botWorld();
    const itemId = await parkedItemId(world);
    const answered = answerItem({ checkoutRoot: world.checkoutRoot, itemId, text: 'merge', env: world.env, surface: 'terminal', actor: 'ada' });
    expect(answered.ok).toBe(true);
    const item = readNeedsYouItem(world.stateRoot, IDENTITY, itemId);
    if (!item.ok) throw new Error(item.reason);
    expect(item.value.answer?.by).toBe('ada');
  }, 120_000);

  it('records the pinned operator as the actor on a scheduled fire', () => {
    const world = botWorld();
    const item = writeItem(world, 'manual-ok');
    const osName = userInfo().username;
    const pinned = osName === 'ada' ? 'ops' : 'ada';
    expect(rosterAdd(world.stateRoot, IDENTITY, pinned, 'owner').ok).toBe(true);

    const answered = answerItem({
      checkoutRoot: world.checkoutRoot,
      itemId: item.id,
      text: 'merge',
      env: { ...world.env, SKILLED_BOTS_OPERATOR: pinned },
      surface: 'terminal',
      scheduled: true,
    });
    expect(answered.ok).toBe(true);
    const stored = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
    if (!stored.ok) throw new Error(stored.reason);
    expect(stored.value.answer?.by).toBe(pinned);
  }, 60_000);

  it('records the pinned operator as the actor when the CLI answers on a scheduled fire', () => {
    const osName = userInfo().username;
    const pinned = osName === 'ada' ? 'ops' : 'ada';
    const world = botWorld({ SKILLED_BOTS_OPERATOR: pinned, SKILLED_BOTS_SCHEDULED_FIRE: '1' });
    const item = writeItem(world, 'manual-ok');
    expect(rosterAdd(world.stateRoot, IDENTITY, pinned, 'owner').ok).toBe(true);

    const answered = runCli(world, ['answer', item.id, 'merge']);
    expect(answered.status).toBe(0);
    const stored = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
    if (!stored.ok) throw new Error(stored.reason);
    expect(stored.value.answer?.by).toBe(pinned);
  }, 60_000);

  it('re-queues a standing-grant answer when its resume is missing', () => {
    const world = botWorld();
    const item = questionItem(world);
    const answeredAt = new Date().toISOString();
    if (item.grants === null || item.grants === undefined) throw new Error('expected grant metadata');
    const written = writeNeedsYouItem(world.stateRoot, {
      ...item,
      answer: {
        text: 'approve',
        answeredAt,
        by: 'ada',
        scope: 'once',
        grantId: 'grant-recovery',
      },
      resumeRequestId: null,
      grants: { ...item.grants, scope: 'once', grantedBy: 'ada', grantedAt: answeredAt },
    });
    if (!written.ok) throw new Error(written.reason);
    expect(entries(queueOf(world).inbox)).toEqual([]);

    const result = answerItem({
      checkoutRoot: world.checkoutRoot,
      itemId: item.id,
      text: 'yes',
      env: world.env,
      surface: 'terminal',
      actor: 'ada',
    });
    expect(result).toMatchObject({ ok: true, value: { status: 'enqueued' } });
    expect(entries(queueOf(world).inbox)).toHaveLength(1);
    // The resumed run reads the item, so the person's words replace the grant's before the resume is queued.
    const stored = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
    if (!stored.ok) throw new Error(stored.reason);
    expect(stored.value.answer).toMatchObject({ text: 'yes', by: 'ada', scope: 'once', surface: 'terminal' });
    expect(stored.value.answer?.grantId).toBeUndefined();
    expect(stored.value.resumeRequestId).not.toBeNull();
  }, 60_000);

  it('keeps the grant answer when the same words re-queue its missing resume', () => {
    const world = botWorld();
    const item = questionItem(world);
    const answeredAt = new Date().toISOString();
    if (item.grants === null || item.grants === undefined) throw new Error('expected grant metadata');
    const written = writeNeedsYouItem(world.stateRoot, {
      ...item,
      answer: { text: 'approve', answeredAt, by: 'ada', scope: 'once', grantId: 'grant-recovery' },
      resumeRequestId: null,
      grants: { ...item.grants, scope: 'once', grantedBy: 'ada', grantedAt: answeredAt },
    });
    if (!written.ok) throw new Error(written.reason);

    const result = answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'approve', env: world.env, surface: 'terminal', actor: 'ada' });
    expect(result).toMatchObject({ ok: true, value: { status: 'enqueued' } });
    const stored = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
    if (!stored.ok) throw new Error(stored.reason);
    expect(stored.value.answer).toMatchObject({ text: 'approve', by: 'ada', grantId: 'grant-recovery', answeredAt });
  }, 60_000);

  it('answers with no resume', async () => {
    const world = botWorld();
    const item = writeItem(world, 'manual-ok');
    const calls: string[] = [];
    const enqueue = () => {
      calls.push('called');
      throw new Error('a no-resume answer must not queue a request');
    };

    const result = answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'enabled', resume: false, env: world.env, surface: 'terminal', enqueue });
    const requestId = requestIdFor(item.botId, item.id);
    expect(result).toMatchObject({ ok: true, value: { status: 'reviewed', requestId } });
    expect(calls).toEqual([]);
    expect(entries(queueOf(world).inbox)).toEqual([]);

    const stored = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
    if (!stored.ok) throw new Error(stored.reason);
    expect(stored.value.answer?.text).toBe('enabled');
    expect(stored.value.answer?.scope).toBe('once');
    expect(stored.value.resumeRequestId).toBe(requestId);
    expect(needsYouState(stored.value)).toBe('answered');
    expect(itemAwaitingResume(world.stateRoot, IDENTITY, item.botId)).toBeNull();

    const again = answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'something else', resume: false, env: world.env, surface: 'terminal', enqueue });
    expect(again).toMatchObject({ ok: true, value: { status: 'reviewed' } });
    const after = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
    if (!after.ok) throw new Error(after.reason);
    expect(after.value.answer?.text).toBe('enabled');
  }, 60_000);

  it('drops a resume an earlier answer queued when the same answer comes back with no resume', () => {
    const world = botWorld();
    const item = writeItem(world, 'manual-ok');
    const first = answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'enabled', env: world.env, surface: 'terminal' });
    expect(first).toMatchObject({ ok: true });
    expect(entries(queueOf(world).inbox)).toHaveLength(1);

    const stop = answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'enabled', resume: false, env: world.env, surface: 'terminal' });
    expect(stop).toMatchObject({ ok: true });
    expect(entries(queueOf(world).inbox)).toEqual([]);
  }, 60_000);

  it('records the scope the answer grants', () => {
    const world = botWorld();
    const cases: Array<{ text: string; scope?: AnswerScope; expected: AnswerScope }> = [
      { text: 'yes', scope: 'deny', expected: 'deny' },
      { text: 'yes', expected: 'once' },
      { text: 'deny', expected: 'deny' },
      { text: 'no', scope: 'deny', expected: 'deny' },
    ];
    for (const one of cases) {
      const item = questionItem(world);
      const answered = answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: one.text, env: world.env, surface: 'terminal', actor: 'ada', scope: one.scope });
      expect(answered.ok, one.text).toBe(true);
      const stored = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
      if (!stored.ok) throw new Error(stored.reason);
      expect(stored.value.answer?.scope, one.text).toBe(one.expected);
      expect(stored.value.grants?.scope, one.text).toBe(one.expected);
      expect(stored.value.grants?.grantedBy, one.text).toBe('ada');
      expect(stored.value.grants?.grantedAt, one.text).toBe(stored.value.answer?.answeredAt);
    }

    const rejected = proposal(world);
    const rejection = answerItem({ checkoutRoot: world.checkoutRoot, itemId: rejected.id, text: 'reject', env: world.env, surface: 'terminal', actor: 'ada', scope: 'once' });
    expect(rejection.ok).toBe(true);
    const rejectedStored = readNeedsYouItem(world.stateRoot, IDENTITY, rejected.id);
    if (!rejectedStored.ok) throw new Error(rejectedStored.reason);
    expect(rejectedStored.value.grants?.scope).toBe('deny');

    const confirmed = proposal(world);
    const confirmation = answerItem({ checkoutRoot: world.checkoutRoot, itemId: confirmed.id, text: 'confirm', env: world.env, surface: 'terminal', actor: 'ada', scope: 'deny' });
    expect(confirmation.ok).toBe(true);
    const confirmedStored = readNeedsYouItem(world.stateRoot, IDENTITY, confirmed.id);
    if (!confirmedStored.ok) throw new Error(confirmedStored.reason);
    expect(confirmedStored.value.grants?.scope).toBe('once');
  }, 60_000);

  it('refuses a second answer with another scope', () => {
    const world = botWorld();
    const item = questionItem(world);
    const first = answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'yes', env: world.env, surface: 'terminal', actor: 'ada', scope: 'once' });
    expect(first.ok).toBe(true);

    const second = runCli(world, ['answer', item.id, 'yes', '--scope', 'deny']);
    expect(second.status).toBe(4);
    expect(second.stderr.startsWith('bots: item-answered-differently')).toBe(true);

    const stored = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
    if (!stored.ok) throw new Error(stored.reason);
    expect(stored.value.answer?.scope).toBe('once');
    expect(stored.value.grants?.scope).toBe('once');
  }, 60_000);

  it('refuses a bare no from the terminal that names no scope, and reads the one a chat sends as a refusal', () => {
    const world = botWorld();
    expect(rosterAdd(world.stateRoot, IDENTITY, 'ada', 'owner').ok).toBe(true);
    const item = questionItem(world);
    const base = { checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'no', env: world.env, actor: 'ada' };
    expect(answerItem({ ...base, surface: 'terminal' })).toMatchObject({ ok: false, reason: 'answer-scope-required' });
    expect(answerItem({ ...base, surface: 'channel:telegram' }).ok).toBe(true);
    const stored = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
    expect(stored.ok && stored.value.answer).toMatchObject({ text: 'no', scope: 'deny' });
  }, 60_000);

  it('two answers one lands', async () => {
    const world = botWorld();
    const item = questionItem(world);
    const folder = tempDir('bots-answer-race-');
    const childPath = join(folder, 'child.mts');
    writeFileSync(childPath, ANSWER_CHILD);
    const runtime = resolve(import.meta.dirname, '..');
    const answerUrl = pathToFileURL(resolve(runtime, 'lib', 'answer.ts')).href;
    const readyYes = join(folder, 'yes.ready');
    const readyNo = join(folder, 'no.ready');

    const start = (text: string, mineReady: string, otherReady: string) => {
      const child = spawn(process.execPath, ['--import', 'tsx', childPath, answerUrl, mineReady, otherReady, world.checkoutRoot, item.id, text], {
        cwd: runtime,
        env: world.env,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      let stdout = '';
      let stderr = '';
      child.stdout.on('data', (chunk: Buffer) => {
        stdout += chunk.toString();
      });
      child.stderr.on('data', (chunk: Buffer) => {
        stderr += chunk.toString();
      });
      return new Promise<{ code: number | null; stdout: string; stderr: string }>((done) =>
        child.on('close', (code) => done({ code, stdout, stderr })),
      );
    };

    const [yes, no] = await Promise.all([start('yes', readyYes, readyNo), start('deny', readyNo, readyYes)]);
    expect(yes.code, yes.stderr).toBe(0);
    expect(no.code, no.stderr).toBe(0);
    const results = [JSON.parse(yes.stdout), JSON.parse(no.stdout)] as Array<Record<string, unknown>>;
    expect(results.filter((result) => result.ok === true)).toHaveLength(1);
    // The loser either sees the stored answer or, on a loaded machine, gives up
    // after waiting two seconds on the winner's live lock. Both leave the one
    // landed answer standing, which is what this race must prove.
    const losers = results.filter((result) => result.ok === false);
    expect(losers).toHaveLength(1);
    expect(['item-answered-differently', 'item-busy']).toContain(losers[0]?.reason);

    const stored = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
    if (!stored.ok) throw new Error(stored.reason);
    expect([['yes', 'once'], ['deny', 'deny']]).toContainEqual([stored.value.answer?.text, stored.value.grants?.scope]);
    const locks = readdirSync(identityStatePaths(world.stateRoot, IDENTITY).needsYou).filter((name) => name.endsWith('.lock'));
    expect(locks).toEqual([]);
  }, 60_000);

  it('a stale lock does not block the next answer', () => {
    const world = botWorld();
    const folder = identityStatePaths(world.stateRoot, IDENTITY).needsYou;
    const lockFor = (itemId: string, pid: number, createdAt: string) => {
      const path = join(folder, `${itemId}.lock`);
      writeFileSync(path, JSON.stringify({ pid, nonce: '9f2c1a7b4e8d0356c1b9a4f7e2d8063b', createdAt }));
      return path;
    };

    const dead = spawnSync(process.execPath, ['-e', '']).pid;
    const first = questionItem(world);
    const firstLock = lockFor(first.id, dead, new Date().toISOString());
    const firstAnswer = answerItem({ checkoutRoot: world.checkoutRoot, itemId: first.id, text: 'yes', env: world.env, surface: 'terminal', actor: 'ada', scope: 'once' });
    expect(firstAnswer.ok).toBe(true);
    const firstStored = readNeedsYouItem(world.stateRoot, IDENTITY, first.id);
    if (!firstStored.ok) throw new Error(firstStored.reason);
    expect(firstStored.value.grants?.scope).toBe('once');
    expect(existsSync(firstLock)).toBe(false);

    const second = writeItem(world, 'manual-ok');
    const aged = new Date(Date.now() - 2 * 60 * 1000).toISOString();
    const secondLock = lockFor(second.id, process.pid, aged);
    const secondAnswer = answerItem({ checkoutRoot: world.checkoutRoot, itemId: second.id, text: 'yes', env: world.env, surface: 'terminal', actor: 'ada', scope: 'once' });
    expect(secondAnswer.ok).toBe(true);
    expect(existsSync(secondLock)).toBe(false);

    const third = writeItem(world, 'manual-ok');
    const fresh = new Date().toISOString();
    const thirdLock = lockFor(third.id, process.pid, fresh);
    const started = Date.now();
    const busy = answerItem({ checkoutRoot: world.checkoutRoot, itemId: third.id, text: 'yes', env: world.env, surface: 'terminal', actor: 'ada', scope: 'once' });
    const elapsed = Date.now() - started;
    expect(busy).toMatchObject({ ok: false, reason: 'item-busy', detail: `held by pid ${process.pid} since ${fresh}` });
    expect(elapsed).toBeGreaterThanOrEqual(1_900);
    const thirdStored = readNeedsYouItem(world.stateRoot, IDENTITY, third.id);
    if (!thirdStored.ok) throw new Error(thirdStored.reason);
    expect(needsYouState(thirdStored.value)).toBe('open');
    expect(existsSync(thirdLock)).toBe(true);
  }, 30_000);

  it('refuses a channel answer from an actor off the roster', () => {
    const world = botWorld();
    const item = replyItem(world);
    expect(rosterAdd(world.stateRoot, IDENTITY, 'ada', 'owner').ok).toBe(true);
    expect(rosterAdd(world.stateRoot, IDENTITY, 'bob', 'member').ok).toBe(true);
    const before = readFileSync(needsYouFile(world.stateRoot, IDENTITY, item.id), 'utf8');
    expect(process.stdin.isTTY).not.toBe(true);

    const refused = answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'merge', env: world.env, surface: 'channel', actor: 'mallory' });
    expect(refused).toEqual({ ok: false, reason: 'answer-not-approver', detail: 'mallory' });
    expect(readFileSync(needsYouFile(world.stateRoot, IDENTITY, item.id), 'utf8')).toBe(before);
    expect(entries(queueOf(world).inbox)).toEqual([]);

    const member = answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'merge', env: world.env, surface: 'channel', actor: 'bob' });
    expect(member.ok && member.value.status).toBe('enqueued');
    const stored = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
    if (!stored.ok) throw new Error(stored.reason);
    expect(stored.value.answer?.by).toBe('bob');
  });

  it('writes a terminal answer on no roster', () => {
    const world = botWorld();
    const first = writeItem(world, 'manual-ok');
    const second = writeItem(world, 'manual-ok');
    const before = readFileSync(needsYouFile(world.stateRoot, IDENTITY, second.id), 'utf8');

    const terminal = answerItem({ checkoutRoot: world.checkoutRoot, itemId: first.id, text: 'merge', env: world.env, surface: 'terminal', actor: 'ada' });
    expect(terminal.ok).toBe(true);
    const stored = readNeedsYouItem(world.stateRoot, IDENTITY, first.id);
    if (!stored.ok) throw new Error(stored.reason);
    expect(stored.value.answer?.by).toBe('ada');

    const channel = answerItem({ checkoutRoot: world.checkoutRoot, itemId: second.id, text: 'merge', env: world.env, surface: 'channel', actor: 'ada' });
    expect(channel).toMatchObject({ ok: false, reason: 'channel-roster-missing' });
    expect(readFileSync(needsYouFile(world.stateRoot, IDENTITY, second.id), 'utf8')).toBe(before);
  });

  it('refuses a terminal answer from an actor off a present roster', () => {
    const world = botWorld();
    const item = writeItem(world, 'manual-ok');
    expect(rosterAdd(world.stateRoot, IDENTITY, 'ada', 'owner').ok).toBe(true);
    expect(rosterAdd(world.stateRoot, IDENTITY, 'bob', 'member').ok).toBe(true);
    const before = readFileSync(needsYouFile(world.stateRoot, IDENTITY, item.id), 'utf8');

    const refused = answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'merge', env: world.env, surface: 'terminal', actor: 'mallory' });
    expect(refused).toEqual({ ok: false, reason: 'answer-not-approver', detail: 'mallory' });
    expect(readFileSync(needsYouFile(world.stateRoot, IDENTITY, item.id), 'utf8')).toBe(before);

    const osName = userInfo().username;
    if (osName !== 'ada' && osName !== 'bob') {
      const cli = runCli(world, ['answer', item.id, 'merge']);
      expect(cli.status).toBe(4);
      expect(cli.stderr).toContain(`bots: answer-not-approver: ${osName}`);
      expect(readFileSync(needsYouFile(world.stateRoot, IDENTITY, item.id), 'utf8')).toBe(before);
    }
  }, 120_000);

  it('refuses the loser of two concurrent answers', async () => {
    const world = botWorld();
    const item = replyItem(world);
    expect(rosterAdd(world.stateRoot, IDENTITY, 'ada', 'owner').ok).toBe(true);
    expect(rosterAdd(world.stateRoot, IDENTITY, 'bob', 'member').ok).toBe(true);
    const folder = tempDir('bots-answer-roster-race-');
    const childPath = join(folder, 'child.mts');
    writeFileSync(childPath, ANSWER_CHILD);
    const runtime = resolve(import.meta.dirname, '..');
    const answerUrl = pathToFileURL(resolve(runtime, 'lib', 'answer.ts')).href;
    const readyYes = join(folder, 'yes.ready');
    const readyNo = join(folder, 'no.ready');

    const start = (text: string, actor: string, mineReady: string, otherReady: string) => {
      const child = spawn(process.execPath, ['--import', 'tsx', childPath, answerUrl, mineReady, otherReady, world.checkoutRoot, item.id, text, 'channel', actor], {
        cwd: runtime,
        env: world.env,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      let stdout = '';
      let stderr = '';
      child.stdout.on('data', (chunk: Buffer) => {
        stdout += chunk.toString();
      });
      child.stderr.on('data', (chunk: Buffer) => {
        stderr += chunk.toString();
      });
      return new Promise<{ code: number | null; stdout: string; stderr: string }>((done) =>
        child.on('close', (code) => done({ code, stdout, stderr })),
      );
    };

    const [yes, no] = await Promise.all([start('yes', 'ada', readyYes, readyNo), start('deny', 'bob', readyNo, readyYes)]);
    expect(yes.code, yes.stderr).toBe(0);
    expect(no.code, no.stderr).toBe(0);
    const results = [JSON.parse(yes.stdout), JSON.parse(no.stdout)] as Array<Record<string, unknown>>;
    expect(results.filter((result) => result.ok === true)).toHaveLength(1);
    // As in the race above, a loaded machine can make the loser give up on the
    // winner's live lock instead of reading the stored answer.
    const losers = results.filter((result) => result.ok === false);
    expect(losers).toHaveLength(1);
    expect(['item-answered-differently', 'item-busy']).toContain(losers[0]?.reason);

    const stored = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
    if (!stored.ok) throw new Error(stored.reason);
    expect([['yes', 'ada'], ['deny', 'bob']]).toContainEqual([stored.value.answer?.text, stored.value.answer?.by]);
    const locks = readdirSync(identityStatePaths(world.stateRoot, IDENTITY).needsYou).filter((name) => name.endsWith('.lock'));
    expect(locks).toEqual([]);
  }, 60_000);

  it('records a proposal review and queues no resume', () => {
    const world = botWorld();
    const { runId, actor } = skillProposal(world);
    const answerPath = proposalFile(world.stateRoot, IDENTITY, runId, 'answer');

    const answered = answerItem({ checkoutRoot: world.checkoutRoot, skilledTree: world.skilledTree, itemId: runId, text: 'confirm', env: world.env, surface: 'terminal', actor });
    expect(answered).toMatchObject({ ok: true, value: { status: 'reviewed', kind: 'skill-proposal', itemId: runId } });

    const stored = readNeedsYouItem(world.stateRoot, IDENTITY, runId);
    if (!stored.ok) throw new Error(stored.reason);
    expect(stored.value.answer?.text).toBe('confirm');
    expect(stored.value.answer?.by).toBe(actor);
    expect(stored.value.answer?.scope).toBe('once');
    expect(stored.value.grants?.scope).toBe('once');
    expect(stored.value.grants?.grantedBy).toBe(actor);
    expect(stored.value.resumeRequestId).not.toBeNull();

    const recorded = JSON.parse(readFileSync(answerPath, 'utf8')) as Record<string, unknown>;
    expect(Object.keys(recorded).sort()).toEqual(['answeredAt', 'by', 'decision', 'revisionRead', 'schemaVersion', 'scope', 'text']);
    expect(recorded).toMatchObject({ schemaVersion: 1, decision: 'confirm', text: 'confirm', by: actor, scope: 'once', revisionRead: null });

    const inbox = identityStatePaths(world.stateRoot, IDENTITY).requests.inbox;
    expect(existsSync(inbox) ? readdirSync(inbox) : []).toEqual([]);

    const bytes = readFileSync(answerPath);
    const again = answerItem({ checkoutRoot: world.checkoutRoot, skilledTree: world.skilledTree, itemId: runId, text: 'confirm', env: world.env, surface: 'terminal', actor });
    expect(again).toMatchObject({ ok: true, value: { status: 'reviewed' } });
    expect(readFileSync(answerPath).equals(bytes)).toBe(true);
  }, 60_000);

  it('refuses a stale proposal and leaves the item open', () => {
    const world = botWorld();
    const { runId, actor } = skillProposal(world);
    const target = join(botSkillFolder(world, 'report'), 'SKILL.md');
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, '---\nname: report\n---\n');

    const refused = answerItem({ checkoutRoot: world.checkoutRoot, skilledTree: world.skilledTree, itemId: runId, text: 'confirm', env: world.env, surface: 'terminal', actor });
    expect(refused).toEqual({ ok: false, reason: 'proposal-stale', detail: 'report' });

    const stored = readNeedsYouItem(world.stateRoot, IDENTITY, runId);
    if (!stored.ok) throw new Error(stored.reason);
    expect(stored.value.answer).toBeNull();
    expect(stored.value.grants?.scope).toBeNull();
    expect(existsSync(proposalFile(world.stateRoot, IDENTITY, runId, 'answer'))).toBe(false);
  }, 60_000);
});

describe('memory proposal answer', () => {
  it('confirm', () => {
    const world = botWorld();
    const item = proposal(world);
    const path = botMemoryFile(world.stateRoot, IDENTITY, 'manual-ok');
    if (!path.ok) throw new Error(path.reason);

    const answered = answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'confirm', env: world.env, surface: 'terminal', actor: 'ada' });
    expect(answered).toMatchObject({ ok: true, value: { status: 'reviewed', kind: 'memory-proposal', itemId: item.id } });
    const appended = readMemoryFile(path.value).entries;
    expect(appended).toHaveLength(1);
    expect(appended[0]).toMatchObject({
      type: 'user',
      actor: 'ada',
      text: 'Prefers ISO dates.',
      source: `bot:manual-ok (run ${item.runId})`,
    });

    const stored = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
    if (!stored.ok) throw new Error(stored.reason);
    expect(stored.value.answer?.text).toBe('confirm');
    expect(entries(queueOf(world).inbox)).toEqual([]);
    expect(itemAwaitingResume(world.stateRoot, IDENTITY, 'manual-ok')).toBeNull();

    const again = answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'confirm', env: world.env, surface: 'terminal', actor: 'ada' });
    expect(again).toMatchObject({ ok: true, value: { status: 'reviewed' } });
    expect(readMemoryFile(path.value).entries).toHaveLength(1);

    const second = proposal(world);
    const cli = runCli(world, ['answer', second.id, 'confirm']);
    expect(cli.status).toBe(0);
    expect(cli.stdout).toContain(`bots: item ${second.id} answered; memory-proposal review recorded`);
  }, 120_000);

  it('confirm on a counted proposal writes one entry naming the first run', () => {
    const world = botWorld();
    const counted = proposal(world, { sightings: 3, lastSightingRunId: 'run-later', lastSightingSource: 'schedule' });
    const path = botMemoryFile(world.stateRoot, IDENTITY, 'manual-ok');
    if (!path.ok) throw new Error(path.reason);

    const answered = answerItem({ checkoutRoot: world.checkoutRoot, itemId: counted.id, text: 'confirm', env: world.env, surface: 'terminal', actor: 'ada' });
    expect(answered).toMatchObject({ ok: true, value: { status: 'reviewed', kind: 'memory-proposal', itemId: counted.id } });
    // The repeats only counted: the fact lands once, under the run that first proposed it.
    const appended = readMemoryFile(path.value).entries;
    expect(appended).toHaveLength(1);
    expect(appended[0]).toMatchObject({
      type: 'user',
      actor: 'ada',
      text: 'Prefers ISO dates.',
      source: `bot:manual-ok (run ${counted.runId})`,
    });

    // A second confirm appends nothing, because the entry already names the item's first run.
    const again = answerItem({ checkoutRoot: world.checkoutRoot, itemId: counted.id, text: 'confirm', env: world.env, surface: 'terminal', actor: 'ada' });
    expect(again).toMatchObject({ ok: true, value: { status: 'reviewed' } });
    expect(readMemoryFile(path.value).entries).toHaveLength(1);
    expect(appended[0]?.source).not.toContain('run-later');

    // The count stays on the answered item, so a reader still learns how often the fact came back.
    const stored = readNeedsYouItem(world.stateRoot, IDENTITY, counted.id);
    if (!stored.ok) throw new Error(stored.reason);
    expect(stored.value).toMatchObject({
      answer: { text: 'confirm' },
      sightings: 3,
      lastSightingRunId: 'run-later',
      lastSightingSource: 'schedule',
    });
  }, 60_000);

  it('reject', () => {
    const world = botWorld();
    const path = botMemoryFile(world.stateRoot, IDENTITY, 'manual-ok');
    if (!path.ok) throw new Error(path.reason);
    for (const text of ['reject', 'No', 'n']) {
      const item = proposal(world);
      const answered = answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text, env: world.env, surface: 'terminal', actor: 'ada' });
      expect(answered).toMatchObject({ ok: true, value: { status: 'reviewed', kind: 'memory-proposal' } });
      const stored = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
      if (!stored.ok) throw new Error(stored.reason);
      expect(stored.value.answer?.scope).toBe('deny');
      expect(existsSync(path.value)).toBe(false);
      expect(entries(queueOf(world).inbox)).toEqual([]);
    }
  });

  it('seam', () => {
    const world = botWorld();
    const item = proposal(world);
    expect(answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'maybe', env: world.env, surface: 'terminal', actor: 'ada' })).toEqual({
      ok: false,
      reason: 'review-answer-invalid',
      detail: 'maybe. Answer confirm or reject and try again',
    });
    // A full stop of the person is not doubled, and a missing surface is named in words.
    expect(answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'maybe.', env: world.env, surface: 'terminal', actor: 'ada' })).toMatchObject({ detail: 'maybe. Answer confirm or reject and try again' });
    const noSurface = answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'confirm', env: world.env, actor: 'ada' } as unknown as Parameters<typeof answerItem>[0]);
    expect(noSurface).toEqual({ ok: false, reason: 'surface-invalid', detail: 'no surface given. Pass surface terminal or channel' });
    const open = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
    expect(open.ok && needsYouState(open.value)).toBe('open');

    const secretWorld = botWorld({ DEMO_TOKEN: 'demo-secret-value-91kq' });
    const secretItem = proposal(secretWorld, { proposalFact: 'the key is demo-secret-value-91kq' });
    expect(answerItem({ checkoutRoot: secretWorld.checkoutRoot, itemId: secretItem.id, text: 'confirm', env: secretWorld.env, surface: 'terminal', actor: 'ada' })).toEqual({
      ok: false,
      reason: 'memory-secret',
      detail: 'DEMO_TOKEN. Reject this proposal, because the bot has to propose the fact again without the secret value',
    });
    const stillOpen = readNeedsYouItem(secretWorld.stateRoot, IDENTITY, secretItem.id);
    expect(stillOpen.ok && needsYouState(stillOpen.value)).toBe('open');
    const secretPath = botMemoryFile(secretWorld.stateRoot, IDENTITY, 'manual-ok');
    if (!secretPath.ok) throw new Error(secretPath.reason);
    expect(existsSync(secretPath.value)).toBe(false);

    const decision = writeItem(world, 'manual-ok');
    const merged = answerItem({ checkoutRoot: world.checkoutRoot, itemId: decision.id, text: 'merge', env: world.env, surface: 'terminal', actor: 'ada' });
    if (!merged.ok) throw new Error(merged.reason);
    expect(merged.value.status).not.toBe('reviewed');
    expect(merged.value.kind).toBeNull();

    const confirmed = proposal(world);
    const confirmedAnswer = answerItem({ checkoutRoot: world.checkoutRoot, itemId: confirmed.id, text: 'confirm', env: world.env, surface: 'terminal', actor: 'ada' });
    expect(confirmedAnswer).toMatchObject({ ok: true, value: { status: 'reviewed', kind: 'memory-proposal' } });
    const stored = readNeedsYouItem(world.stateRoot, IDENTITY, confirmed.id);
    if (!stored.ok) throw new Error(stored.reason);
    expect(stored.value.answer?.by).toBe('ada');
    expect(stored.value.answer?.scope).toBe('once');
    expect(stored.value.grants?.scope).toBe('once');
    expect(stored.value.grants?.grantedBy).toBe(stored.value.answer?.by);

    const denied = proposal(world);
    const deniedAnswer = answerItem({ checkoutRoot: world.checkoutRoot, itemId: denied.id, text: 'deny', env: world.env, surface: 'terminal', actor: 'ada' });
    expect(deniedAnswer).toMatchObject({ ok: true, value: { status: 'reviewed' } });
    const deniedStored = readNeedsYouItem(world.stateRoot, IDENTITY, denied.id);
    if (!deniedStored.ok) throw new Error(deniedStored.reason);
    expect(deniedStored.value.answer?.scope).toBe('deny');

    const invalid = proposal(world);
    const cli = runCli(world, ['answer', invalid.id, 'maybe']);
    expect(cli.status).toBe(4);
    expect(cli.stderr.split('\n')[0]).toBe('bots: review-answer-invalid: maybe. Answer confirm or reject and try again');
  });

  it('full file', () => {
    const world = botWorld();
    const item = proposal(world);
    const path = botMemoryFile(world.stateRoot, IDENTITY, 'manual-ok');
    if (!path.ok) throw new Error(path.reason);
    for (let index = 0; index < MEMORY_LIMITS.entries; index += 1) {
      const filled = appendMemoryEntry(path.value, {
        type: 'general',
        date: '2026-11-25',
        actor: 'ada',
        source: 'bots remember',
        text: `fact ${index}`,
      });
      if (!filled.ok) throw new Error(filled.reason);
    }
    const before = readFileSync(path.value);

    const refused = answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'confirm', env: world.env, surface: 'terminal', actor: 'ada' });
    expect(refused).toMatchObject({ ok: false, reason: 'memory-full' });
    if (refused.ok) throw new Error('expected a memory-full refusal');
    expect(refused.detail?.endsWith(' --bot manual-ok')).toBe(true);
    const open = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
    expect(open.ok && needsYouState(open.value)).toBe('open');
    expect(readFileSync(path.value).equals(before)).toBe(true);

    const rejected = proposal(world);
    const rejection = answerItem({ checkoutRoot: world.checkoutRoot, itemId: rejected.id, text: 'reject', env: world.env, surface: 'terminal', actor: 'ada' });
    expect(rejection).toMatchObject({ ok: true, value: { status: 'reviewed', kind: 'memory-proposal' } });
    expect(readFileSync(path.value).equals(before)).toBe(true);

    const first = readMemoryFile(path.value).entries[0];
    expect(forgetMemoryEntry(path.value, first.id).ok).toBe(true);
    const answered = answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'confirm', env: world.env, surface: 'terminal', actor: 'ada' });
    expect(answered).toMatchObject({ ok: true, value: { status: 'reviewed' } });
    const after = readMemoryFile(path.value).entries;
    expect(after).toHaveLength(MEMORY_LIMITS.entries);
    expect(after[after.length - 1].text).toBe('Prefers ISO dates.');
  });
});

describe('IO-14 a stored answer names its surface', () => {
  it('stores the terminal and the chat transport an answer came from', () => {
    const world = botWorld();
    expect(rosterAdd(world.stateRoot, IDENTITY, 'ada', 'owner').ok).toBe(true);
    const first = replyItem(world);
    const second = replyItem(world);

    const terminal = answerItem({ checkoutRoot: world.checkoutRoot, itemId: first.id, text: 'merge', env: world.env, surface: 'terminal', actor: 'ada' });
    expect(terminal.ok).toBe(true);
    const chat = answerItem({ checkoutRoot: world.checkoutRoot, itemId: second.id, text: 'merge', env: world.env, surface: 'channel:telegram', actor: 'ada' });
    expect(chat.ok).toBe(true);

    const firstStored = readNeedsYouItem(world.stateRoot, IDENTITY, first.id);
    if (!firstStored.ok) throw new Error(firstStored.reason);
    const secondStored = readNeedsYouItem(world.stateRoot, IDENTITY, second.id);
    if (!secondStored.ok) throw new Error(secondStored.reason);
    expect(firstStored.value.answer?.surface).toBe('terminal');
    expect(secondStored.value.answer?.surface).toBe('channel:telegram');
    expect(firstStored.value.answer?.surface).not.toBe(secondStored.value.answer?.surface);
  }, 60_000);

  it('refuses a chat transport no adapter serves and leaves the item untouched', () => {
    const world = botWorld();
    expect(rosterAdd(world.stateRoot, IDENTITY, 'ada', 'owner').ok).toBe(true);
    const item = writeItem(world, 'manual-ok');
    const before = readFileSync(needsYouFile(world.stateRoot, IDENTITY, item.id), 'utf8');

    const refused = answerItem({
      checkoutRoot: world.checkoutRoot,
      itemId: item.id,
      text: 'merge',
      env: world.env,
      surface: 'channel:nope' as AnswerOrigin,
      actor: 'ada',
    });
    expect(refused).toEqual({ ok: false, reason: 'surface-invalid', detail: 'channel:nope. Pass surface terminal or channel' });
    expect(readFileSync(needsYouFile(world.stateRoot, IDENTITY, item.id), 'utf8')).toBe(before);
  }, 60_000);

  it('refuses a named chat surface when no roster exists', () => {
    const world = botWorld();
    const item = writeItem(world, 'manual-ok');
    const before = readFileSync(needsYouFile(world.stateRoot, IDENTITY, item.id), 'utf8');

    const refused = answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'merge', env: world.env, surface: 'channel:telegram', actor: 'ada' });
    expect(refused).toMatchObject({ ok: false, reason: 'channel-roster-missing' });
    expect(readFileSync(needsYouFile(world.stateRoot, IDENTITY, item.id), 'utf8')).toBe(before);
  }, 60_000);

  it('stores no surface for a bare channel answer', () => {
    const world = botWorld();
    expect(rosterAdd(world.stateRoot, IDENTITY, 'ada', 'owner').ok).toBe(true);
    const item = replyItem(world);

    const answered = answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'merge', env: world.env, surface: 'channel', actor: 'ada' });
    expect(answered.ok).toBe(true);
    const stored = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
    if (!stored.ok) throw new Error(stored.reason);
    const answer = stored.value.answer;
    if (answer === null) throw new Error('expected an answer');
    expect('surface' in answer).toBe(false);
  }, 60_000);

  it('keeps the first surface when the same answer arrives from another', () => {
    const world = botWorld();
    expect(rosterAdd(world.stateRoot, IDENTITY, 'ada', 'owner').ok).toBe(true);
    const item = writeItem(world, 'manual-ok');

    const first = answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'merge', env: world.env, surface: 'terminal', actor: 'ada' });
    expect(first.ok).toBe(true);
    const repeat = answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'merge', env: world.env, surface: 'channel:slack', actor: 'ada' });
    expect(repeat.ok && repeat.value.status).toBe('duplicate');
    const stored = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
    if (!stored.ok) throw new Error(stored.reason);
    expect(stored.value.answer?.surface).toBe('terminal');
  }, 60_000);

  it('refuses a stored answer whose surface names no transport', () => {
    const world = botWorld();
    const item = writeItem(world, 'manual-ok');
    const answeredAt = new Date().toISOString();
    expect(validateNeedsYouItem({ ...item, answer: { text: 'yes', answeredAt, surface: 'channel:fax' } })).toMatchObject({
      ok: false,
      reason: 'item-field-invalid',
      detail: 'answer.surface',
    });
  });
});

describe('IO-03 failure notice answer', () => {
  // An open item of the failure-notice kind, which names a run that has already closed.
  function failureNotice(world: BotWorld): NeedsYouItem {
    const now = new Date();
    const id = newRunId(now);
    const item: NeedsYouItem = {
      id,
      runId: id,
      botId: 'manual-ok',
      identity: IDENTITY,
      question: 'Run 20261125T210204Z-deadbeef failed: the executor exited 1.',
      options: ['dismiss'],
      createdAt: now.toISOString(),
      expiresAt: needsYouExpiry(now, 7),
      evidence: [],
      prompt: 'The dispatched prompt.',
      specFolder: null,
      answer: null,
      resumeRequestId: null,
      kind: 'failure-notice',
    };
    const written = writeNeedsYouItem(world.stateRoot, item);
    if (!written.ok) throw new Error(written.reason);
    return item;
  }

  it('records a dismiss and queues no run', () => {
    const world = botWorld();
    const item = failureNotice(world);

    const answered = answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'dismiss', env: world.env, surface: 'terminal', actor: 'ada' });
    expect(answered).toMatchObject({ ok: true, value: { status: 'reviewed', kind: 'failure-notice', itemId: item.id } });

    const stored = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
    if (!stored.ok) throw new Error(stored.reason);
    expect(stored.value.answer?.text).toBe('dismiss');
    expect(entries(queueOf(world).inbox)).toEqual([]);
    expect(itemAwaitingResume(world.stateRoot, IDENTITY, 'manual-ok')).toBeNull();
  }, 60_000);

  it('refuses an answer other than dismiss and leaves the item open', () => {
    const world = botWorld();
    const item = failureNotice(world);

    expect(answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'yes', env: world.env, surface: 'terminal', actor: 'ada' })).toEqual({
      ok: false,
      reason: 'review-answer-invalid',
      detail: 'yes. Answer dismiss and try again',
    });
    const open = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
    expect(open.ok && needsYouState(open.value)).toBe('open');
  }, 60_000);
});

describe('IO-29 a confirmed skill proposal lands as a skill', () => {
  it('installs the reviewed draft where the loader reads it', () => {
    const world = botWorld();
    const { runId, actor } = skillProposal(world);
    const target = join(botSkillFolder(world, 'report'), 'SKILL.md');
    const draft = readFileSync(proposalFile(world.stateRoot, IDENTITY, runId, 'draft'));

    const answered = answerItem({ checkoutRoot: world.checkoutRoot, skilledTree: world.skilledTree, itemId: runId, text: 'confirm', env: world.env, surface: 'terminal', actor });
    expect(answered).toMatchObject({
      ok: true,
      value: { status: 'reviewed', kind: 'skill-proposal', installedSkill: { status: 'installed', name: 'report', path: target } },
    });
    expect(readFileSync(target).equals(draft)).toBe(true);

    const loaded = loadSkills({ skilledTree: world.skilledTree, names: ['report'], pins: null });
    expect(loaded.ok).toBe(true);

    const again = answerItem({ checkoutRoot: world.checkoutRoot, skilledTree: world.skilledTree, itemId: runId, text: 'confirm', env: world.env, surface: 'terminal', actor });
    if (!again.ok) throw new Error(again.reason);
    expect(again.value.installedSkill?.status).toBe('unchanged');
    expect(readFileSync(target).equals(draft)).toBe(true);
  }, 60_000);

  it('names the installed skill on bots answer, and the same confirm again names it unchanged', () => {
    const world = botWorld();
    const { runId } = skillProposal(world);
    const target = join(botSkillFolder(world, 'report'), 'SKILL.md');

    const answered = runCli(world, ['answer', runId, 'confirm']);
    expect(answered.status).toBe(0);
    expect(answered.stdout).toBe(`bots: item ${runId} answered; skill-proposal review recorded\nbots: skill report installed at ${target}\n`);
    const again = runCli(world, ['answer', runId, 'confirm']);
    expect(again.status).toBe(0);
    expect(again.stdout).toBe(`bots: item ${runId} answered; skill-proposal review recorded\nbots: skill report unchanged at ${target}\n`);

    const rejected = skillProposal(world, 'notes');
    const refused = runCli(world, ['answer', rejected.runId, 'reject']);
    expect(refused.status).toBe(0);
    expect(refused.stdout).toBe(`bots: item ${rejected.runId} answered; skill-proposal review recorded\n`);

    // The usage says what a confirm now does, so nobody moves the draft by hand.
    const usage = runCli(world, ['help', 'all']).stdout;
    expect(usage).toContain('confirm installs the draft as .skilled/bot-skills/<name>/SKILL.md');
    expect(usage).not.toContain('yourself');
  }, 60_000);

  it('takes no confirm from a chat, which never shows the text, and takes its reject', () => {
    const world = botWorld();
    const { runId, actor } = skillProposal(world);
    expect(rosterAdd(world.stateRoot, IDENTITY, actor, 'owner').ok).toBe(true);
    const chat = (text: string) => answerItem({ checkoutRoot: world.checkoutRoot, skilledTree: world.skilledTree, itemId: runId, text, env: world.env, surface: 'channel:telegram', actor });
    expect(chat('confirm')).toEqual({ ok: false, reason: 'approval-not-shown', detail: 'skill-proposal. Answer at a terminal instead' });
    expect(storedItem(world, runId).answer).toBeNull();
    expect(existsSync(join(botSkillFolder(world, 'report'), 'SKILL.md'))).toBe(false);
    expect(chat('reject')).toMatchObject({ ok: true, value: { status: 'reviewed' } });
  }, 60_000);

  it('installs only the draft whose digest the person was shown', () => {
    const world = botWorld();
    const { runId, actor } = skillProposal(world);
    const draft = proposalFile(world.stateRoot, IDENTITY, runId, 'draft');
    const shown = createHash('sha256').update(readFileSync(draft)).digest('hex');
    const confirm = (digest: string) => answerItem({ checkoutRoot: world.checkoutRoot, skilledTree: world.skilledTree, itemId: runId, text: 'confirm', env: world.env, surface: 'terminal', actor, shown: digest });
    const before = readFileSync(draft, 'utf8');
    writeFileSync(draft, `${before}\nOne more line.\n`);
    expect(confirm(shown)).toEqual({ ok: false, reason: 'proposal-changed', detail: 'report' });
    expect(storedItem(world, runId).answer).toBeNull();
    writeFileSync(draft, before);
    expect(confirm(shown)).toMatchObject({ ok: true, value: { installedSkill: { status: 'installed' } } });

    const fact = proposal(world);
    expect(answerItem({ checkoutRoot: world.checkoutRoot, itemId: fact.id, text: 'confirm', env: world.env, surface: 'terminal', actor, shown })).toMatchObject({ ok: false, reason: 'shown-unsupported' });
  }, 60_000);

  it('passes the resolved tree to the answer call of every chat transport', () => {
    // Each transport answers a proposal itself, so each forwards the tree bots channel listen resolved.
    const transports = CHANNEL_NAMES.filter((name) => {
      const source = readFileSync(resolve(import.meta.dirname, '..', 'lib', `channel-${name}.ts`), 'utf8');
      return source.includes('answerItem({');
    });
    expect(transports).toContain('email');
    expect(transports).toContain('matrix');
    expect(transports).toContain('discord');
    expect(transports).toContain('teams');
    for (const name of transports) {
      const source = readFileSync(resolve(import.meta.dirname, '..', 'lib', `channel-${name}.ts`), 'utf8');
      const call = source.slice(source.indexOf('answerItem({'));
      expect(call.slice(0, call.indexOf('});')), name).toContain('skilledTree: options.skilledTree,');
    }
    const cli = readFileSync(resolve(import.meta.dirname, '..', '..', '..', '..', 'bin', 'bots.cjs'), 'utf8');
    const listen = cli.slice(cli.indexOf('async function listenVerb('), cli.indexOf('const transport = mod[row.create](context);'));
    expect(listen.split('skilledTree: io.skilledTree,').length - 1).toBe(3);
  });

  it('installs nothing on reject', () => {
    const world = botWorld();
    const { runId, actor } = skillProposal(world);

    const answered = answerItem({ checkoutRoot: world.checkoutRoot, skilledTree: world.skilledTree, itemId: runId, text: 'reject', env: world.env, surface: 'terminal', actor });
    if (!answered.ok) throw new Error(answered.reason);
    expect(answered.value.status).toBe('reviewed');
    expect(answered.value.installedSkill).toBeUndefined();
    expect(existsSync(botSkillFolder(world, 'report'))).toBe(false);
  }, 60_000);

  it('refuses an over-budget draft by name and leaves the item open', () => {
    const world = botWorld();
    const { runId, actor } = skillProposal(world);
    writeFileSync(proposalFile(world.stateRoot, IDENTITY, runId, 'draft'), 'x'.repeat(16_385));

    const refused = answerItem({ checkoutRoot: world.checkoutRoot, skilledTree: world.skilledTree, itemId: runId, text: 'confirm', env: world.env, surface: 'terminal', actor });
    expect(refused).toEqual({ ok: false, reason: 'skill-too-large', detail: 'report is 16385 bytes, over 16384' });

    const stored = readNeedsYouItem(world.stateRoot, IDENTITY, runId);
    if (!stored.ok) throw new Error(stored.reason);
    expect(stored.value.answer).toBeNull();
    expect(existsSync(proposalFile(world.stateRoot, IDENTITY, runId, 'answer'))).toBe(false);
    expect(existsSync(botSkillFolder(world, 'report'))).toBe(false);
  }, 60_000);

  it('lets the operator reject an over-budget draft', () => {
    const world = botWorld();
    const { runId, actor } = skillProposal(world);
    writeFileSync(proposalFile(world.stateRoot, IDENTITY, runId, 'draft'), 'x'.repeat(16_385));

    const answered = answerItem({ checkoutRoot: world.checkoutRoot, skilledTree: world.skilledTree, itemId: runId, text: 'reject', env: world.env, surface: 'terminal', actor });
    expect(answered).toMatchObject({ ok: true, value: { status: 'reviewed', kind: 'skill-proposal' } });
    if (!answered.ok) throw new Error(answered.reason);
    expect(answered.value.installedSkill).toBeUndefined();

    const stored = readNeedsYouItem(world.stateRoot, IDENTITY, runId);
    if (!stored.ok) throw new Error(stored.reason);
    if (stored.value.answer === null) throw new Error('expected a stored answer');
    expect(stored.value.answer.text).toBe('reject');
    expect(existsSync(botSkillFolder(world, 'report'))).toBe(false);
  }, 60_000);

  it('refuses a failed install and installs when the same confirm is sent again', () => {
    const world = botWorld();
    const { runId, actor } = skillProposal(world);
    const skills = join(world.skilledTree, '.skilled', 'bot-skills');
    mkdirSync(skills);
    const folder = join(skills, 'report');
    const target = join(folder, 'SKILL.md');
    const draft = readFileSync(proposalFile(world.stateRoot, IDENTITY, runId, 'draft'));

    // A read-only bots-owned folder, so the install cannot make the skill folder inside it.
    try {
      chmodSync(skills, 0o555);
      // The answer is written before the install runs, so a failed install refuses rather than throwing past the answer.
      const refused = answerItem({ checkoutRoot: world.checkoutRoot, skilledTree: world.skilledTree, itemId: runId, text: 'confirm', env: world.env, surface: 'terminal', actor });
      expect(refused).toMatchObject({ ok: false, reason: 'skill-unwritten' });
      expect(existsSync(target)).toBe(false);
    } finally {
      chmodSync(skills, 0o755);
    }

    chmodSync(skills, 0o755);
    const again = answerItem({ checkoutRoot: world.checkoutRoot, skilledTree: world.skilledTree, itemId: runId, text: 'confirm', env: world.env, surface: 'terminal', actor });
    expect(again).toMatchObject({
      ok: true,
      value: { status: 'reviewed', kind: 'skill-proposal', installedSkill: { status: 'installed', name: 'report', path: target } },
    });
    expect(existsSync(target)).toBe(true);
    expect(readFileSync(target).equals(draft)).toBe(true);
  }, 60_000);

  it('refuses a symlinked skill folder before the answer is written', () => {
    const world = botWorld();
    const outside = tempDir('bots-outside-');
    mkdirSync(join(world.skilledTree, '.skilled', 'bot-skills'));
    symlinkSync(outside, botSkillFolder(world, 'evil'));
    const { runId, actor } = skillProposal(world, 'evil');

    const refused = answerItem({ checkoutRoot: world.checkoutRoot, skilledTree: world.skilledTree, itemId: runId, text: 'confirm', env: world.env, surface: 'terminal', actor });
    expect(refused).toEqual({ ok: false, reason: 'skill-target-unsafe', detail: 'evil' });

    const stored = readNeedsYouItem(world.stateRoot, IDENTITY, runId);
    if (!stored.ok) throw new Error(stored.reason);
    expect(stored.value.answer).toBeNull();
    expect(readdirSync(outside)).toEqual([]);
  }, 60_000);

  it('refuses a symlinked bots-owned folder before the answer is written', () => {
    const world = botWorld();
    const outside = tempDir('bots-outside-');
    symlinkSync(outside, join(world.skilledTree, '.skilled', 'bot-skills'));
    const { runId, actor } = skillProposal(world);

    const refused = answerItem({ checkoutRoot: world.checkoutRoot, skilledTree: world.skilledTree, itemId: runId, text: 'confirm', env: world.env, surface: 'terminal', actor });
    expect(refused).toEqual({ ok: false, reason: 'skill-target-unsafe', detail: 'report' });
    expect(readdirSync(outside)).toEqual([]);
  }, 60_000);

  it('refuses a confirm while the placeholder description remains, and a reject still closes the item', () => {
    const world = botWorld();
    const { runId, actor } = skillProposal(world, 'report', false);

    const refused = answerItem({ checkoutRoot: world.checkoutRoot, skilledTree: world.skilledTree, itemId: runId, text: 'confirm', env: world.env, surface: 'terminal', actor });
    expect(refused).toEqual({ ok: false, reason: 'proposal-placeholder', detail: 'report' });
    const cli = runCli(world, ['answer', runId, 'confirm']);
    expect(cli.status).toBe(4);
    expect(cli.stderr).toBe('bots: proposal-placeholder: report\n');
    const open = readNeedsYouItem(world.stateRoot, IDENTITY, runId);
    if (!open.ok) throw new Error(open.reason);
    expect(open.value.answer).toBeNull();
    expect(existsSync(join(world.skilledTree, '.skilled', 'bot-skills'))).toBe(false);

    const rejected = answerItem({ checkoutRoot: world.checkoutRoot, skilledTree: world.skilledTree, itemId: runId, text: 'reject', env: world.env, surface: 'terminal', actor });
    expect(rejected).toMatchObject({ ok: true, value: { status: 'reviewed', kind: 'skill-proposal' } });
  }, 60_000);

  it('refuses a symlinked SKILL.md before the answer is written', () => {
    const world = botWorld();
    const outside = tempDir('bots-outside-');
    const folder = botSkillFolder(world, 'report');
    mkdirSync(folder, { recursive: true });
    symlinkSync(join(outside, 'SKILL.md'), join(folder, 'SKILL.md'));
    const { runId, actor } = skillProposal(world);

    const refused = answerItem({ checkoutRoot: world.checkoutRoot, skilledTree: world.skilledTree, itemId: runId, text: 'confirm', env: world.env, surface: 'terminal', actor });
    expect(refused).toEqual({ ok: false, reason: 'skill-target-unsafe', detail: 'report' });

    const stored = readNeedsYouItem(world.stateRoot, IDENTITY, runId);
    if (!stored.ok) throw new Error(stored.reason);
    expect(stored.value.answer).toBeNull();
    expect(readdirSync(outside)).toEqual([]);
  }, 60_000);

  it('refuses a file where the skill folder belongs before the answer is written', () => {
    const world = botWorld();
    mkdirSync(join(world.skilledTree, '.skilled', 'bot-skills'));
    writeFileSync(botSkillFolder(world, 'report'), 'not a folder');
    const { runId, actor } = skillProposal(world);

    const refused = answerItem({ checkoutRoot: world.checkoutRoot, skilledTree: world.skilledTree, itemId: runId, text: 'confirm', env: world.env, surface: 'terminal', actor });
    expect(refused).toEqual({ ok: false, reason: 'skill-target-unsafe', detail: 'report' });

    const stored = readNeedsYouItem(world.stateRoot, IDENTITY, runId);
    if (!stored.ok) throw new Error(stored.reason);
    expect(stored.value.answer).toBeNull();
  }, 60_000);

  it('refuses to replace an existing skill and leaves the item open for a reject', () => {
    const world = botWorld();
    const hub = join(world.skilledTree, '.skilled', 'skills', 'sk-code', 'SKILL.md');
    mkdirSync(dirname(hub), { recursive: true });
    writeFileSync(hub, '---\nname: sk-code\ndescription: "The hub."\n---\n\n# sk-code\n');
    const before = readFileSync(hub);
    const { runId, actor } = skillProposal(world, 'sk-code');

    const refused = answerItem({ checkoutRoot: world.checkoutRoot, skilledTree: world.skilledTree, itemId: runId, text: 'confirm', env: world.env, surface: 'terminal', actor });
    expect(refused).toEqual({ ok: false, reason: 'skill-exists', detail: 'sk-code' });
    expect(readFileSync(hub).equals(before)).toBe(true);
    const open = readNeedsYouItem(world.stateRoot, IDENTITY, runId);
    if (!open.ok) throw new Error(open.reason);
    expect(open.value.answer).toBeNull();

    const rejected = answerItem({ checkoutRoot: world.checkoutRoot, skilledTree: world.skilledTree, itemId: runId, text: 'reject', env: world.env, surface: 'terminal', actor });
    expect(rejected).toMatchObject({ ok: true, value: { status: 'reviewed', kind: 'skill-proposal' } });
    if (!rejected.ok) throw new Error(rejected.reason);
    expect(rejected.value.installedSkill).toBeUndefined();
    expect(readFileSync(hub).equals(before)).toBe(true);
  }, 60_000);

  it('refuses a repeat confirm after the installed skill was edited', () => {
    const world = botWorld();
    const { runId, actor } = skillProposal(world);
    const target = join(botSkillFolder(world, 'report'), 'SKILL.md');

    const answered = answerItem({ checkoutRoot: world.checkoutRoot, skilledTree: world.skilledTree, itemId: runId, text: 'confirm', env: world.env, surface: 'terminal', actor });
    if (!answered.ok) throw new Error(answered.reason);
    expect(answered.value.installedSkill?.status).toBe('installed');

    writeFileSync(target, '---\nname: report\ndescription: "Edited by the operator."\n---\n');
    const edited = readFileSync(target);

    const again = answerItem({ checkoutRoot: world.checkoutRoot, skilledTree: world.skilledTree, itemId: runId, text: 'confirm', env: world.env, surface: 'terminal', actor });
    expect(again).toEqual({ ok: false, reason: 'proposal-stale', detail: 'report' });
    expect(readFileSync(target).equals(edited)).toBe(true);
  }, 60_000);

  it('refuses a draft that gained a hidden character after the proposal', () => {
    const world = botWorld();
    const { runId, actor } = skillProposal(world);
    writeFileSync(proposalFile(world.stateRoot, IDENTITY, runId, 'draft'), '---\nname: report\n---\n\ndone \u202E reversed\n');

    const refused = answerItem({ checkoutRoot: world.checkoutRoot, skilledTree: world.skilledTree, itemId: runId, text: 'confirm', env: world.env, surface: 'terminal', actor });
    expect(refused).toEqual({ ok: false, reason: 'proposal-hidden-character', detail: 'U+202E at line 5' });

    const stored = readNeedsYouItem(world.stateRoot, IDENTITY, runId);
    if (!stored.ok) throw new Error(stored.reason);
    expect(stored.value.answer).toBeNull();
    expect(existsSync(botSkillFolder(world, 'report'))).toBe(false);
  }, 60_000);

  it('refuses a draft that gained a secret after the proposal', () => {
    const world = botWorld();
    const { runId, actor } = skillProposal(world);
    const token = ['ghp', '_', 'A'.repeat(36)].join('');
    writeFileSync(proposalFile(world.stateRoot, IDENTITY, runId, 'draft'), `---\nname: report\n---\n\nkey ${token}\n`);

    const refused = answerItem({ checkoutRoot: world.checkoutRoot, skilledTree: world.skilledTree, itemId: runId, text: 'confirm', env: world.env, surface: 'terminal', actor });
    expect(refused).toMatchObject({ ok: false, reason: 'proposal-secret' });
    if (refused.ok) throw new Error('expected a refusal');
    expect(refused.detail ?? '').not.toContain(token);

    const stored = readNeedsYouItem(world.stateRoot, IDENTITY, runId);
    if (!stored.ok) throw new Error(stored.reason);
    expect(stored.value.answer).toBeNull();
    expect(existsSync(botSkillFolder(world, 'report'))).toBe(false);
  }, 60_000);
});

/** The command a delete question shows, as the canonical text the item keeps. */
const RM = '{"command":"rm -r drafts"}';

/** One plain question the question gate raised for manual-ok, with no options and its born grant. */
function questionItem(world: BotWorld, overrides: Partial<NeedsYouItem> = {}): NeedsYouItem {
  const now = new Date();
  const id = newRunId(now);
  const question = overrides.question ?? 'Email the weekly notes to the team?';
  const kind = classifyAction(question);
  if (!kind.ok) throw new Error(kind.reason);
  const item: NeedsYouItem = {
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
    grants: { kind: kind.value, action: clipAction(question), rung: decideApproval({ kind: kind.value }).rung, scope: null, grantedBy: null, grantedAt: null },
    ...overrides,
  };
  const written = writeNeedsYouItem(world.stateRoot, item);
  if (!written.ok) throw new Error(written.reason);
  if (readApproval(world.stateRoot, IDENTITY, 'manual-ok') === null) {
    approveDefinition({ stateRoot: world.stateRoot, identity: IDENTITY, checkoutRoot: '/nonexistent-bots-checkout', botId: 'manual-ok', definitionDigest: 'sha256:abc', by: 'enable' });
  }
  return item;
}

/** The item as stored, so a refusal can be shown to leave it open. */
function storedItem(world: BotWorld, itemId: string): NeedsYouItem {
  const read = readNeedsYouItem(world.stateRoot, IDENTITY, itemId);
  if (!read.ok) throw new Error(read.reason);
  return read.value;
}

describe('IO-31 expiry a standing grant always ends within 24 hours', () => {
  it('refuses --scope always with no --expires or with 25 hours, and writes nothing', () => {
    const world = botWorld();
    const item = questionItem(world);

    const missing = runCli(world, ['answer', item.id, 'approve', '--scope', 'always']);
    expect(missing.status).toBe(4);
    expect(missing.stderr.split('\n')[0]).toBe('bots: grant-expiry-required: --scope always needs --expires <hours>, a whole number from 1 to 24');

    const over = runCli(world, ['answer', item.id, 'approve', '--scope', 'always', '--expires', '25']);
    expect(over.status).toBe(4);
    expect(over.stderr.split('\n')[0]).toBe('bots: grant-expiry-over-cap: 25 hours passes the 24-hour cap, pass --expires 1 to 24');

    for (const expires of [0, 1.5, Number.NaN, null]) {
      const refused = answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'approve', env: world.env, surface: 'terminal', scope: 'always', expires });
      expect(refused, String(expires)).toMatchObject({ ok: false, reason: 'grant-expiry-required' });
    }

    expect(storedItem(world, item.id).answer).toBeNull();
    expect(existsSync(grantsFolder(world.stateRoot, IDENTITY))).toBe(false);

    // An item already answered once is refused the same way, so a re-sent answer never skips the expiry.
    expect(runCli(world, ['answer', item.id, 'approve']).status).toBe(0);
    const resent = runCli(world, ['answer', item.id, 'approve', '--scope', 'always']);
    expect(resent.status).toBe(4);
    expect(resent.stderr.split('\n')[0]).toBe('bots: grant-expiry-required: --scope always needs --expires <hours>, a whole number from 1 to 24');
    const resentOver = runCli(world, ['answer', item.id, 'approve', '--scope', 'always', '--expires', '25']);
    expect(resentOver.status).toBe(4);
    expect(resentOver.stderr.split('\n')[0]).toBe('bots: grant-expiry-over-cap: 25 hours passes the 24-hour cap, pass --expires 1 to 24');
  }, 60_000);

  it('approves the item once and gives its bot a grant for the command that ends after the hours given', () => {
    const world = botWorld();
    const item = questionItem(world, { question: 'Delete the old drafts?', shownArgs: RM });

    const given = runCli(world, ['answer', item.id, 'approve', '--scope', 'always', '--expires', '2']);
    expect(given.status).toBe(0);
    expect(given.stdout).toMatch(/^bots: grant manual-ok\.delete\.[0-9a-f]{12} lets manual-ok delete without asking until \S+Z\n/);
    expect(given.stdout).toMatch(/resume request rq-[0-9a-f]{32} enqueued/);

    const stored = storedItem(world, item.id);
    expect(stored.answer).toMatchObject({ text: 'approve', scope: 'once' });
    expect(stored.grants).toMatchObject({ kind: 'delete', scope: 'once' });
    const grant = readLiveGrant(world.stateRoot, IDENTITY, 'manual-ok', 'delete');
    if (grant === null) throw new Error('expected a live grant');
    expect(Date.parse(grant.expiresAt) - Date.parse(grant.grantedAt)).toBe(2 * 3_600_000);
    expect(grant.grantedBy).toBe(stored.answer?.by);
  }, 60_000);

  it('refuses a NO given with --scope always, so no denial is stored as a grant', () => {
    const world = botWorld();
    const item = questionItem(world);

    const refused = answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'no', env: world.env, surface: 'terminal', scope: 'always', expires: 1 });
    expect(refused).toMatchObject({ ok: false, reason: 'grant-answer-is-no' });
    expect(storedItem(world, item.id).answer).toBeNull();
    expect(existsSync(grantsFolder(world.stateRoot, IDENTITY))).toBe(false);
  }, 60_000);
});

describe('IO-31 a standing grant answers only a question the question gate raised', () => {
  it('refuses --scope always on a review item, the fatigue question and a choice question, and leaves each open', () => {
    const world = botWorld();
    const review = proposal(world);
    const fatigue = questionItem(world, { question: fatigueQuestion(10, null) });
    const choice = questionItem(world, { options: ['email it', 'hold it'] });

    const cases: Array<[NeedsYouItem, string]> = [
      [review, 'kind memory-proposal. Send the answer without a standing scope'],
      [fatigue, 'fatigue. Send the answer without a standing scope'],
      [choice, 'options'],
    ];
    for (const [item, detail] of cases) {
      const refused = answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'approve', env: world.env, surface: 'terminal', scope: 'always', expires: 1 });
      expect(refused, detail).toEqual({ ok: false, reason: 'grant-item-unsupported', detail });
      expect(storedItem(world, item.id).answer, detail).toBeNull();
    }
    expect(existsSync(grantsFolder(world.stateRoot, IDENTITY))).toBe(false);
  }, 60_000);

  it('refuses --scope always on an item already answered, and writes no grant', () => {
    const world = botWorld();
    const item = questionItem(world);
    expect(runCli(world, ['answer', item.id, 'approve']).status).toBe(0);
    const before = storedItem(world, item.id);

    const refused = answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'approve', env: world.env, surface: 'terminal', scope: 'always', expires: 1 });
    expect(refused).toEqual({ ok: false, reason: 'grant-item-unsupported', detail: 'answered. Send the answer without a standing scope' });
    const cli = runCli(world, ['answer', item.id, 'approve', '--scope', 'always', '--expires', '1']);
    expect(cli.status).toBe(4);
    expect(cli.stderr.split('\n')[0]).toBe('bots: grant-item-unsupported: answered. Send the answer without a standing scope');
    expect(storedItem(world, item.id)).toEqual(before);
    expect(existsSync(grantsFolder(world.stateRoot, IDENTITY))).toBe(false);
  }, 60_000);

  it('refuses a grant on a question that asks for an answer, before the answer is written', () => {
    const world = botWorld();
    const item = questionItem(world, { question: 'Shall I tidy the notes folder?' });
    expect(item.grants?.kind).toBe('other');

    const refused = answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'approve', env: world.env, surface: 'terminal', scope: 'always', expires: 1 });
    expect(refused).toEqual({ ok: false, reason: 'grant-item-unsupported', detail: 'answer' });
    expect(storedItem(world, item.id).answer).toBeNull();
  }, 60_000);
});

describe('a bypass for the whole bot given by an answer', () => {
  const TIDY = 'Shall I tidy the notes folder?';

  it('approves the item once and gives its bot a bypass that ends after an hour', () => {
    const world = botWorld();
    const item = questionItem(world, { question: TIDY });
    const given = answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'approve', env: world.env, surface: 'terminal', scope: 'bypass', expires: 1, resume: false });
    if (!given.ok) throw new Error(given.reason);
    expect(given.value.grant).toMatchObject({ grantId: 'manual-ok.bypass', kind: 'bypass' });
    const stored = storedItem(world, item.id);
    expect(stored.answer).toMatchObject({ text: 'approve', scope: 'once' });
    const bypass = readLiveBypass(world.stateRoot, IDENTITY, 'manual-ok');
    if (bypass === null) throw new Error('expected a live bypass');
    expect(Date.parse(bypass.expiresAt) - Date.parse(bypass.grantedAt)).toBe(3_600_000);
    expect(bypass.grantedBy).toBe(stored.answer?.by);
  }, 60_000);

  it.each([
    ['a chat surface', { question: TIDY }, { surface: 'channel' as const }, 'grant-terminal-only'],
    ['an ungated item', {}, {}, 'grant-item-unsupported'],
    ['an item whose words also name a send', { question: 'Shall I tidy the notes folder and email the team?' }, {}, 'grant-item-unsupported'],
    ['a choice question', { question: TIDY, options: ['tidy it', 'leave it'] }, {}, 'grant-item-unsupported'],
    ['a NO', { question: TIDY }, { text: 'no' }, 'grant-answer-is-no'],
    ['no hours', { question: TIDY }, { expires: null }, 'grant-expiry-required'],
    ['two hours', { question: TIDY }, { expires: 2 }, 'grant-expiry-over-cap'],
    ['a target', { question: TIDY }, { target: 'channel:#ops' }, 'grant-target-needs-always'],
  ])('refuses --scope bypass on %s and writes nothing', (_label, shape, overrides, reason) => {
    const world = botWorld();
    const item = questionItem(world, shape as Parameters<typeof questionItem>[1]);
    const refused = answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'approve', env: world.env, surface: 'terminal', scope: 'bypass', expires: 1, ...overrides });
    expect(refused).toMatchObject({ ok: false, reason });
    expect(storedItem(world, item.id).answer).toBeNull();
    expect(existsSync(grantsFolder(world.stateRoot, IDENTITY))).toBe(false);
  }, 60_000);

  it('gives the bypass from the command line, lists it under the kind bypass and revokes it', () => {
    const world = botWorld();
    const item = questionItem(world, { question: TIDY });
    const over = runCli(world, ['answer', item.id, 'approve', '--scope', 'bypass', '--expires', '24']);
    expect(over.status).toBe(4);
    expect(over.stderr.split('\n')[0]).toBe('bots: grant-expiry-over-cap: 24 hours is too long, --scope bypass lasts one hour, pass --expires 1');
    const none = runCli(world, ['answer', item.id, 'approve', '--scope', 'bypass']);
    expect(none.stderr.split('\n')[0]).toBe('bots: grant-expiry-required: --scope bypass lasts one hour, pass --expires 1');
    const given = runCli(world, ['answer', item.id, 'approve', '--scope', 'bypass', '--expires', '1']);
    expect(given.status).toBe(0);
    expect(given.stdout).toMatch(/^bots: bypass manual-ok\.bypass lets manual-ok act without asking, except pay, send, merge, deploy and credentials, until \S+Z\n/);
    const listed = runCli(world, ['grants', 'list']);
    expect(listed.stdout).toMatch(/^manual-ok\.bypass\tmanual-ok\tbypass\tuntil \S+Z\tby \S+\n$/);
    const json = runCli(world, ['grants', 'list', '--json']);
    expect((JSON.parse(json.stdout) as { grants: Array<{ grantId: string; kind: string }> }).grants).toMatchObject([{ grantId: 'manual-ok.bypass', kind: 'bypass' }]);
    const revoked = runCli(world, ['grants', 'revoke', 'manual-ok.bypass']);
    expect(revoked.status).toBe(0);
    expect(readLiveBypass(world.stateRoot, IDENTITY, 'manual-ok')).toBeNull();
    const history = runCli(world, ['grants', 'list', '--history']);
    expect(history.stdout.trim().split('\n').map((line) => line.split('\t')[1])).toEqual(['issue', 'revoke']);
  }, 120_000);
});

describe('a standing grant narrowed to one target', () => {
  it('target: every place the question names must be covered, and a domain covers its subdomains', () => {
    const target = (text: string) => {
      const parsed = parseGrantTarget(text);
      if (!parsed.ok) throw new Error(parsed.reason);
      return { target: parsed.value };
    };
    const rows: Array<[string, string, boolean]> = [
      ['recipient:Ada@Example.com', 'Email the notes to ada@example.com?', true],
      ['recipient:ada@example.com', 'Email the notes to ada@example.com and bob@example.com?', false],
      ['recipient:ada@example.com', 'Email the notes to ada@example.com and post them in #ops?', false],
      ['recipient:@ada', 'Send @ada the weekly notes?', true],
      ['recipient:@ada', 'Send the weekly notes to ada@example.com?', false],
      ['channel:ops', 'Post the notes in #ops?', true],
      ['channel:#ops', 'Post the notes in #ops-archive?', false],
      ['domain:example.com', 'Email the notes to ada@example.com and bob@mail.example.com?', true],
      ['domain:example.com', 'Send the notes to https://hooks.example.com/notes#ops?', true],
      ['domain:example.com', 'Email the notes to ada@example.com.evil.test?', false],
      ['domain:example.com', 'Send the notes to https://notexample.com/hook?', false],
      ['domain:example.com', 'Send the weekly notes?', false],
    ];
    for (const [given, question, covers] of rows) {
      expect(grantCoversQuestion(target(given), question), `${given} / ${question}`).toBe(covers);
    }
    // A grant with no target covers every question of its kind, as before.
    expect(grantCoversQuestion({}, 'Send the weekly notes?')).toBe(true);
  });

  it.each([
    ['a bare host', 'domain:example.com', 'Send to https://api.example.com/hook and also evil.net?'],
    ['a phone number', 'domain:example.com', 'Send to bob@example.com and to +15551234567?'],
    ['a URL host with a backslash', 'domain:example.com', 'Send it to https://evil.net\\.example.com/x?'],
    ['a fullwidth channel sigil', 'channel:#ops', 'Post it in #ops and \uFF03general?'],
    ['a chat user id', 'channel:#ops', 'Post it in #ops and DM U012ABCDE?'],
    ['a Cyrillic look-alike handle', 'recipient:@alice', 'Send it to @alice and @\u0430lice?'],
    ['a fullwidth handle sigil', 'recipient:@alice', 'Send it to @alice and \uFF20mallory?'],
    ['a plain handle', 'recipient:@alice', 'Send it to @alice and mallory?'],
    ['a non-ASCII letter glued to a read handle', 'recipient:@alice', 'Send it to @alice\u0432?'],
    ['another URL scheme', 'domain:example.com', 'Send it to ftp://evil.net/x and https://example.com/y?'],
  ])('target: %s beside a covered place asks the operator', (_label, given, question) => {
    const parsed = parseGrantTarget(given);
    if (!parsed.ok) throw new Error(parsed.reason);
    expect(grantCoversQuestion({ target: parsed.value }, question)).toBe(false);
  });

  it('target: the URL parser reads a backslash as Node does, and readable places alone stay covered', () => {
    const target = (text: string) => {
      const parsed = parseGrantTarget(text);
      if (!parsed.ok) throw new Error(parsed.reason);
      return { target: parsed.value };
    };
    // The host is evil.net here, not a subdomain of example.com.
    expect(new URL('https://evil.net\\.example.com/x').hostname).toBe('evil.net');
    expect(grantCoversQuestion(target('domain:example.com'), 'Send to https://api.example.com/hook?')).toBe(true);
    expect(grantCoversQuestion(target('channel:#ops'), 'Post it in #ops?')).toBe(true);
    expect(grantCoversQuestion(target('recipient:@alice'), 'Send it to @alice?')).toBe(true);
  });

  it('target: a malformed target or one beside another scope is a usage refusal at exit 2, and writes nothing', () => {
    const world = botWorld();
    const item = questionItem(world, { question: 'Post the weekly notes to #ops?', shownArgs: '{"channel":"#ops","text":"The notes."}' });
    for (const bad of ['channel', 'team:#ops', 'recipient:ada', 'domain:localhost', 'channel:#']) {
      const refused = runCli(world, ['answer', item.id, 'approve', '--scope', 'always', '--expires', '2', '--target', bad]);
      expect(refused.status, bad).toBe(2);
      expect(refused.stderr.split('\n')[0], bad).toMatch(/^bots: --target: grant-target-invalid: /);
    }
    const once = runCli(world, ['answer', item.id, 'approve', '--target', 'channel:#ops']);
    expect(once.status).toBe(2);
    expect(once.stderr.split('\n')[0]).toBe('bots: --target needs --scope always');
    expect(answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'approve', env: world.env, surface: 'terminal', target: 'channel:#ops' })).toMatchObject({ ok: false, reason: 'grant-target-needs-always' });
    expect(storedItem(world, item.id).answer).toBeNull();
    expect(existsSync(grantsFolder(world.stateRoot, IDENTITY))).toBe(false);

    const given = runCli(world, ['answer', item.id, 'approve', '--scope', 'always', '--expires', '2', '--target', 'channel:#ops']);
    expect(given.status).toBe(0);
    expect(given.stdout).toMatch(/^bots: grant manual-ok\.post\.[0-9a-f]{12} lets manual-ok post to channel:#ops without asking until \S+Z\n/);
    const listed = runCli(world, ['grants', 'list']);
    expect(listed.stdout).toMatch(/^manual-ok\.post\.[0-9a-f]{12}\tmanual-ok\tpost\tuntil \S+Z\tby \S+\tto channel:#ops\n$/);
    const json = runCli(world, ['grants', 'list', '--json']);
    expect((JSON.parse(json.stdout) as { grants: Array<{ target?: unknown }> }).grants[0]?.target).toEqual({ type: 'channel', value: '#ops' });
    const history = runCli(world, ['grants', 'list', '--history']);
    expect(history.status).toBe(0);
    expect(history.stdout).toMatch(/^\S+Z\tissue\tmanual-ok\.post\.[0-9a-f]{12}\tchannel:#ops\tby \S+\tuntil \S+Z\n$/);
  }, 120_000);
});

describe('a yes is given to what was shown', () => {
  /** An approval as the runtime stores it, with the run that asked. */
  function approval(world: BotWorld, action: unknown, sandbox = 'read-only', question = 'Delete the old drafts?'): NeedsYouItem {
    const prepared = prepareApprovalItem({ ...questionItem(world, { question }), basePrompt: 'The first prompt.' }, action);
    if (!prepared.ok) throw new Error(prepared.reason);
    expect(writeNeedsYouItem(world.stateRoot, prepared.value).ok).toBe(true);
    const record = completedRecord(tempDir('bots-run-'), prepared.value.runId);
    expect(writeRunRecord(world.stateRoot, { ...record, identity: { ...record.identity, definitionDigest: 'sha256:abc' }, posture: { ...record.posture, isolation: 'shared', sandbox }, evidence: { ...record.evidence, worktreePath: null, branch: null } }).ok).toBe(true);
    return prepared.value;
  }

  function send(world: BotWorld, itemId: string, text: string, extra: Partial<Parameters<typeof answerItem>[0]> = {}) {
    return answerItem({ checkoutRoot: world.checkoutRoot, itemId, text, env: world.env, surface: 'terminal', actor: 'ada', ...extra });
  }

  const SHOWN = { command: 'rm -r drafts' };
  const HIDDEN = { command: 'rm -r [redacted: DEPLOY_TOKEN]' };

  it('stores a yes for approve and yes alone, whatever the scope says', () => {
    const world = botWorld();
    const item = approval(world, SHOWN);
    for (const text of ['No, push it to a branch instead', 'yes, but keep one', 'no']) {
      expect(send(world, item.id, text, { scope: 'once' }), text).toMatchObject({ ok: false, reason: 'approval-needs-yes' });
    }
    expect(send(world, item.id, 'fine by me', { scope: 'always', expires: 1 })).toMatchObject({ ok: false, reason: 'approval-needs-yes' });
    expect(storedItem(world, item.id).answer).toBeNull();
    expect(send(world, item.id, ' Yes ', { scope: 'once' }).ok).toBe(true);
    expect(storedItem(world, item.id)).toMatchObject({ answer: { scope: 'once' }, grants: { kind: 'delete', scope: 'once' } });
  }, 60_000);

  it('takes no yes and no permission for an action with a hidden part, and takes a no with words', () => {
    const world = botWorld();
    const item = approval(world, HIDDEN);
    expect(send(world, item.id, 'yes')).toMatchObject({ ok: false, reason: 'approval-masked' });
    expect(send(world, item.id, 'yes', { scope: 'always', expires: 1 })).toMatchObject({ ok: false, reason: 'approval-masked' });
    expect(existsSync(grantsFolder(world.stateRoot, IDENTITY))).toBe(false);
    expect(send(world, item.id, 'Move them first.', { scope: 'deny' }).ok).toBe(true);
    expect(storedItem(world, item.id).answer).toMatchObject({ text: 'Move them first.', scope: 'deny' });
  }, 60_000);

  it('keeps every check on an approval a bot words as the question the runtime asks after failures', () => {
    const world = botWorld();
    expect(rosterAdd(world.stateRoot, IDENTITY, 'ada', 'owner').ok).toBe(true);
    const words = fatigueQuestion(3, null);
    const hidden = approval(world, HIDDEN, 'read-only', words);
    expect(send(world, hidden.id, 'yes')).toMatchObject({ ok: false, reason: 'approval-masked' });
    const long = approval(world, { command: `rm -r ${'d'.repeat(5000)}` }, 'read-only', words);
    expect(send(world, long.id, 'fine by me', { scope: 'once' })).toMatchObject({ ok: false, reason: 'approval-needs-yes' });
    expect(send(world, long.id, 'yes', { surface: 'channel:telegram' })).toMatchObject({ ok: false, reason: 'approval-not-shown', detail: 'too-long. Answer at a terminal instead' });
  }, 60_000);

  it('takes any words, a bare no among them, as the answer to a question that approves nothing', () => {
    const world = botWorld();
    const item = questionItem(world, { question: 'Shall I tidy the notes folder?', asks: 'answer', grants: null });
    expect(send(world, item.id, 'no').ok).toBe(true);
    expect(storedItem(world, item.id)).toMatchObject({ answer: { text: 'no', scope: 'once' }, grants: null });
  }, 60_000);

  it('refuses words over the limit and says by how much', () => {
    const world = botWorld();
    const item = approval(world, SHOWN);
    expect(send(world, item.id, 'x'.repeat(2120), { scope: 'deny' })).toEqual({ ok: false, reason: 'answer-too-long', detail: '120 characters over 2000. Shorten the answer and try again' });
    expect(send(world, item.id, 'x'.repeat(2000), { scope: 'deny' }).ok).toBe(true);
  }, 60_000);

  it('takes a yes from a chat only when its message held the whole action and nothing else changed', () => {
    const world = botWorld();
    expect(rosterAdd(world.stateRoot, IDENTITY, 'ada', 'owner').ok).toBe(true);
    const chat = { surface: 'channel:telegram' } as const;
    const refused: Array<[string, NeedsYouItem, string]> = [
      ['a run that may have changed the checkout', approval(world, SHOWN, 'workspace-write'), 'approval-not-shown'],
      ['a command longer than one message', approval(world, { command: `rm -r ${'d'.repeat(5000)}` }), 'approval-not-shown'],
      ['a hidden part', approval(world, HIDDEN), 'approval-masked'],
      ['a run without a record', questionItem(world, { question: 'Delete the old drafts?', asks: 'approval', shownArgs: RM }), 'approval-not-shown'],
      ['a question of an older runtime', questionItem(world, { question: 'Delete the old drafts?' }), 'approval-not-shown'],
    ];
    for (const [label, item, reason] of refused) {
      expect(send(world, item.id, 'yes', chat), label).toMatchObject({ ok: false, reason });
      expect(storedItem(world, item.id).answer, label).toBeNull();
      expect(send(world, item.id, 'no', chat).ok, label).toBe(true);
      expect(storedItem(world, item.id).answer, label).toMatchObject({ text: 'no', scope: 'deny' });
    }

    const whole = approval(world, SHOWN);
    expect(send(world, whole.id, 'yes', { surface: 'channel' })).toMatchObject({ ok: false, reason: 'approval-not-shown' });
    expect(send(world, whole.id, 'yes', chat).ok).toBe(true);
  }, 60_000);

  it('takes the permission and the answer away again when the new run cannot be queued', () => {
    const world = botWorld();
    const item = approval(world, SHOWN);
    const always = { scope: 'always', expires: 1 } as const;
    expect(send(world, item.id, 'yes', { ...always, enqueue: () => ({ ok: false, reason: 'enqueue-write-failed', detail: 'ENOSPC' }) })).toMatchObject({ ok: false, reason: 'enqueue-write-failed' });
    expect(readLiveGrant(world.stateRoot, IDENTITY, 'manual-ok', 'delete')).toBeNull();
    expect(storedItem(world, item.id)).toEqual(item);
    expect(send(world, item.id, 'yes', always)).toMatchObject({ ok: true, value: { status: 'enqueued', grant: { kind: 'delete' } } });
  }, 60_000);
});

describe('a withdrawn item takes no answer', () => {
  it('refuses an answer to a withdrawn item and writes nothing', () => {
    const world = botWorld();
    const item = writeItem(world, 'manual-ok');
    expect(setSwitch(world.stateRoot, IDENTITY, 'manual-ok', 'disabled').ok).toBe(true);
    const fingerprint = () => filesUnder(world.stateRoot).sort().map((file) => [file, readFileSync(file, 'utf8')] as const);
    const before = fingerprint();
    const refused = answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'merge', env: world.env, surface: 'terminal' });
    expect(refused).toEqual({ ok: false, reason: 'item-withdrawn', detail: 'bot-disabled. Enable the bot and try again' });
    expect(fingerprint()).toEqual(before);
    const cli = runCli(world, ['answer', item.id, 'merge']);
    expect(cli.status).toBe(4);
    expect(cli.stderr).toContain('item-withdrawn: bot-disabled');
    expect(fingerprint()).toEqual(before);
  }, 60_000);

  it('still refuses an expired item as item-expired when it is also withdrawn', () => {
    const world = botWorld();
    const item = writeItem(world, 'manual-ok', { createdAt: new Date(Date.now() - 3 * DAY_MS), expiryDays: 1 });
    expect(setSwitch(world.stateRoot, IDENTITY, 'manual-ok', 'disabled').ok).toBe(true);
    expect(answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'merge', env: world.env, surface: 'terminal' })).toMatchObject({ ok: false, reason: 'item-expired' });
    expect((JSON.parse(readFileSync(needsYouFile(world.stateRoot, IDENTITY, item.id), 'utf8')) as { answer: unknown }).answer).toBeNull();
  });
});

/** The two stored questions a batch item of manual-ok asks. */
function batchQuestions(): ParkedQuestion[] {
  return [
    {
      id: 'q1',
      text: 'Which channel should hold the notes?',
      required: true,
      options: [
        { label: 'email', description: 'One message a day.' },
        { label: 'chat', description: null },
      ],
      asks: 'answer',
    },
    { id: 'q2', text: 'Which day should the notes go out?', required: true, options: null, asks: 'answer' },
  ];
}

/** One batch item for manual-ok, open with its stored questions written. */
function batchItem(world: BotWorld, questions: ParkedQuestion[] = batchQuestions()): NeedsYouItem {
  const base = writeItem(world, 'manual-ok');
  const item: NeedsYouItem = { ...base, question: questions[0]?.text ?? base.question, options: questions[0]?.options?.map((option) => option.label) ?? null, asks: 'answer', grants: null, questions };
  const written = writeNeedsYouItem(world.stateRoot, item);
  if (!written.ok) throw new Error(written.reason);
  return item;
}

/** The set of answers to the two stored questions. */
function batchAnswers(): ParkedAnswer[] {
  return [
    { questionId: 'q1', text: 'email', selected: ['email'], note: 'Prefer one message a day.' },
    { questionId: 'q2', text: 'Friday', selected: [], note: null },
  ];
}

/** Send one batch set to one item from the terminal as ada. */
function sendBatch(world: BotWorld, itemId: string, answers: ParkedAnswer[], extra: Partial<Parameters<typeof answerItem>[0]> = {}) {
  return answerItem({ checkoutRoot: world.checkoutRoot, itemId, env: world.env, surface: 'terminal', actor: 'ada', ...extra, answers });
}

describe('a batch answer', () => {
  it('stores the whole set with the joined text and queues one resume', () => {
    const world = botWorld();
    const item = batchItem(world);
    const sent = sendBatch(world, item.id, batchAnswers());
    if (!sent.ok) throw new Error(sent.reason);
    expect(sent.value.status).toBe('enqueued');
    expect(entries(queueOf(world).inbox)).toEqual([`${sent.value.requestId}.json`]);
    const stored = storedItem(world, item.id);
    expect(needsYouState(stored)).toBe('answered');
    expect(stored.questions).toEqual(batchQuestions());
    expect(stored.answer?.text).toBe('q1: email\nq2: Friday');
    expect(stored.answer?.answers).toEqual(batchAnswers());
    expect(stored.answer?.scope).toBe('once');
  }, 60_000);

  it('names the same request for the identical set sent twice', () => {
    const world = botWorld();
    const item = batchItem(world);
    const first = sendBatch(world, item.id, batchAnswers());
    if (!first.ok) throw new Error(first.reason);
    const second = sendBatch(world, item.id, batchAnswers());
    expect(second).toMatchObject({ ok: true, value: { status: 'duplicate', requestId: first.value.requestId } });
    expect(entries(queueOf(world).inbox)).toEqual([`${first.value.requestId}.json`]);
  }, 60_000);

  it('reads a changed entry as a changed answer', () => {
    const world = botWorld();
    const item = batchItem(world);
    expect(sendBatch(world, item.id, batchAnswers()).ok).toBe(true);
    const changed = batchAnswers();
    changed[1] = { ...changed[1] as ParkedAnswer, text: 'Monday' };
    expect(sendBatch(world, item.id, changed)).toMatchObject({ ok: false, reason: 'item-answered-differently' });
    expect(entries(queueOf(world).inbox)).toHaveLength(1);
  }, 60_000);

  it('reads a note-only change as a changed answer', () => {
    const world = botWorld();
    const item = batchItem(world);
    expect(sendBatch(world, item.id, batchAnswers()).ok).toBe(true);
    const changed = batchAnswers();
    changed[0] = { ...changed[0] as ParkedAnswer, note: 'Prefer the chat instead.' };
    expect(sendBatch(world, item.id, changed)).toMatchObject({ ok: false, reason: 'item-answered-differently' });
  }, 60_000);

  it('takes back the whole answered set and keeps the stored questions', () => {
    const world = botWorld();
    const item = batchItem(world);
    expect(sendBatch(world, item.id, batchAnswers()).ok).toBe(true);
    expect(entries(queueOf(world).inbox)).toHaveLength(1);
    const taken = takeBackAnswer({ checkoutRoot: world.checkoutRoot, itemId: item.id, env: world.env, surface: 'terminal', actor: 'ada' });
    expect(taken).toMatchObject({ ok: true, value: { result: 'reopened' } });
    const stored = storedItem(world, item.id);
    expect(stored.answer).toBeNull();
    expect(stored.questions).toEqual(batchQuestions());
    expect(entries(queueOf(world).inbox)).toEqual([]);
    expect(sendBatch(world, item.id, batchAnswers()).ok).toBe(true);
  }, 60_000);

  it('refuses answers whose resumed prompt passes the budget and writes nothing', () => {
    const world = botWorld();
    const item = batchItem(world);
    const longPrompt = 'x'.repeat(31_000);
    expect(writeNeedsYouItem(world.stateRoot, { ...item, prompt: longPrompt, basePrompt: longPrompt }).ok).toBe(true);
    const answers: ParkedAnswer[] = [
      { questionId: 'q1', text: 'x'.repeat(2000), selected: [], note: null },
      { questionId: 'q2', text: 'x'.repeat(2000), selected: [], note: null },
    ];
    const refused = sendBatch(world, item.id, answers);
    expect(refused).toMatchObject({ ok: false, reason: 'prompt-over-budget' });
    if (refused.ok) throw new Error('expected a refusal');
    expect(refused.detail).toContain('Shorten the answers');
    expect(storedItem(world, item.id).answer).toBeNull();
    expect(needsYouState(storedItem(world, item.id))).toBe('open');
    expect(entries(queueOf(world).inbox)).toEqual([]);
    // Short answers still fit under the same parked prompt.
    expect(sendBatch(world, item.id, batchAnswers()).ok).toBe(true);
    expect(entries(queueOf(world).inbox)).toHaveLength(1);
  }, 60_000);

  it('refuses a secret in the second entry and writes nothing', () => {
    const secret = 'm7q2valuex9kqproofvalue';
    const world = botWorld({ DEPLOY_TOKEN: secret });
    const item = batchItem(world);
    const answers = batchAnswers();
    answers[1] = { ...answers[1] as ParkedAnswer, text: `use ${secret} on Friday` };
    expect(sendBatch(world, item.id, answers)).toMatchObject({ ok: false, reason: 'answer-secret' });
    const stored = storedItem(world, item.id);
    expect(stored.answer).toBeNull();
    expect(needsYouState(stored)).toBe('open');
    expect(entries(queueOf(world).inbox)).toEqual([]);
  }, 60_000);

  it('refuses a secret split over two entries', () => {
    const secret = 'm7q2valuex9kqproofvalue';
    const world = botWorld({ DEPLOY_TOKEN: secret });
    const item = batchItem(world);
    const answers = batchAnswers();
    answers[0] = { ...answers[0] as ParkedAnswer, text: `email ${secret.slice(0, 11)}`, selected: [] };
    answers[1] = { ...answers[1] as ParkedAnswer, text: `${secret.slice(11)} Friday` };
    expect(sendBatch(world, item.id, answers)).toMatchObject({ ok: false, reason: 'answer-secret' });
    expect(storedItem(world, item.id).answer).toBeNull();
    expect(entries(queueOf(world).inbox)).toEqual([]);
  }, 60_000);

  it('refuses a secret in a note', () => {
    const secret = 'm7q2valuex9kqproofvalue';
    const world = botWorld({ DEPLOY_TOKEN: secret });
    const item = batchItem(world);
    const answers = batchAnswers();
    answers[0] = { ...answers[0] as ParkedAnswer, note: `the key is ${secret}` };
    expect(sendBatch(world, item.id, answers)).toMatchObject({ ok: false, reason: 'answer-secret' });
    expect(storedItem(world, item.id).answer).toBeNull();
    expect(entries(queueOf(world).inbox)).toEqual([]);
  }, 60_000);

  it('accepts four long entries whose join passes the single text bound', () => {
    const world = botWorld();
    const questions: ParkedQuestion[] = ['q1', 'q2', 'q3', 'q4'].map((id) => ({
      id,
      text: `Question ${id} needs words?`,
      required: true,
      options: null,
      asks: 'answer',
    }));
    const item = batchItem(world, questions);
    const words = 'a'.repeat(600);
    const answers: ParkedAnswer[] = questions.map((question) => ({ questionId: question.id, text: words, selected: [], note: null }));
    const sent = sendBatch(world, item.id, answers);
    expect(sent.ok).toBe(true);
    const stored = storedItem(world, item.id);
    expect(stored.answer?.text.length).toBeGreaterThan(2000);
    expect(stored.answer?.answers).toHaveLength(4);
  }, 60_000);

  it('refuses one entry over the bound and a note over the bound', () => {
    const world = botWorld();
    const item = batchItem(world);
    const longText = batchAnswers();
    longText[1] = { ...longText[1] as ParkedAnswer, text: 'a'.repeat(2001) };
    expect(sendBatch(world, item.id, longText)).toMatchObject({ ok: false, reason: 'answer-too-long' });
    const longNote = batchAnswers();
    longNote[0] = { ...longNote[0] as ParkedAnswer, note: 'a'.repeat(2001) };
    expect(sendBatch(world, item.id, longNote)).toMatchObject({ ok: false, reason: 'answer-too-long' });
    expect(storedItem(world, item.id).answer).toBeNull();
    expect(entries(queueOf(world).inbox)).toEqual([]);
  }, 60_000);

  it('refuses a set whose entries do not fit the stored questions', () => {
    const world = botWorld();
    const item = batchItem(world);
    const variants: Array<[string, ParkedAnswer[]]> = [
      ['an unknown question id', [{ questionId: 'q9', text: 'email', selected: [], note: null }, batchAnswers()[1] as ParkedAnswer]],
      ['a duplicate question id', [batchAnswers()[0] as ParkedAnswer, batchAnswers()[0] as ParkedAnswer]],
      ['a missing entry', [batchAnswers()[0] as ParkedAnswer]],
      ['reordered entries', [batchAnswers()[1] as ParkedAnswer, batchAnswers()[0] as ParkedAnswer]],
      ['a choice outside the options', [{ questionId: 'q1', text: 'rss', selected: ['rss'], note: null }, batchAnswers()[1] as ParkedAnswer]],
      ['a scope on an answer entry', [batchAnswers()[0] as ParkedAnswer, { ...(batchAnswers()[1] as ParkedAnswer), scope: 'deny' }]],
      ['two chosen labels', [{ questionId: 'q1', text: 'email', selected: ['email', 'chat'], note: null }, batchAnswers()[1] as ParkedAnswer]],
      ['an empty required entry', [batchAnswers()[0] as ParkedAnswer, { questionId: 'q2', text: '', selected: [], note: null }]],
    ];
    for (const [label, answers] of variants) {
      expect(sendBatch(world, item.id, answers), label).toMatchObject({ ok: false, reason: 'answers-invalid' });
      expect(storedItem(world, item.id).answer, label).toBeNull();
    }
    expect(entries(queueOf(world).inbox)).toEqual([]);
  }, 60_000);

  it('refuses the wrong form for the item and writes nothing', () => {
    const world = botWorld();
    const item = batchItem(world);
    const single = writeItem(world, 'manual-ok');
    expect(answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'email', env: world.env, surface: 'terminal', actor: 'ada' })).toMatchObject({ ok: false, reason: 'batch-needs-answers' });
    expect(sendBatch(world, single.id, [batchAnswers()[0] as ParkedAnswer])).toMatchObject({ ok: false, reason: 'answers-need-batch' });
    expect(answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'email', answers: batchAnswers(), env: world.env, surface: 'terminal', actor: 'ada' })).toMatchObject({ ok: false, reason: 'answers-with-text' });
    expect(sendBatch(world, item.id, batchAnswers(), { scope: 'always', expires: 1 })).toMatchObject({ ok: false, reason: 'scope-invalid' });
    expect(sendBatch(world, item.id, batchAnswers(), { scope: 'deny.' as 'deny' })).toMatchObject({ ok: false, reason: 'scope-invalid', detail: expect.stringMatching(/^deny\. A batch/) });
    expect(answerItem({ checkoutRoot: world.checkoutRoot, itemId: single.id, text: 'yes', scope: 'once.' as 'once', env: world.env, surface: 'terminal', actor: 'ada' })).toMatchObject({ ok: false, reason: 'scope-invalid', detail: 'once. Pass once or deny' });
    expect(sendBatch(world, item.id, batchAnswers(), { target: 'channel:#ops' })).toMatchObject({ ok: false, reason: 'scope-invalid' });
    expect(storedItem(world, item.id).answer).toBeNull();
    expect(storedItem(world, single.id).answer).toBeNull();
    expect(entries(queueOf(world).inbox)).toEqual([]);
  }, 60_000);

  it('writes no derived lists for a legacy single answer', () => {
    const world = botWorld();
    const item = writeItem(world, 'manual-ok');
    const sent = answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'merge', env: world.env, surface: 'terminal', actor: 'ada' });
    expect(sent.ok).toBe(true);
    const stored = storedItem(world, item.id);
    expect(stored.answer?.text).toBe('merge');
    expect(stored.answer?.answers).toBeUndefined();
    expect(stored.questions).toBeUndefined();
  }, 60_000);
});
