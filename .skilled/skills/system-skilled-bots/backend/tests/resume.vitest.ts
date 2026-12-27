// ───────────────────────────────────────────────────────────────────
// MODULE: Resume Request Tests
// ───────────────────────────────────────────────────────────────────
//
// Resume requests: keyed by the needs-you item, so a second send is a
// duplicate, and drained like any request.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { answerItem } from '../lib/answer.js';
import { DEFAULT_BUDGET } from '../lib/definition.js';
import { RUN_END_PREFIX } from '../lib/dispatch.js';
import { enqueueFromCheckout, RETRY_BOUND, readQuarantineReasons } from '../lib/request-queue.js';
import { runBot } from '../lib/runner.js';
import { installFile } from '../lib/state-root.js';
import { buildResumedPrompt, earlierOf, writeNeedsYouItem, readNeedsYouItem } from '../lib/needs-you.js';
import { approveBots, botWorld, IDENTITY, stubReceipt, stubRunCount, writeBot } from './runner-support.js';
import { drain, entries, queueOf, records, writeItem } from './queue-support.js';
import { cleanupTemp, tempDir } from './support.js';

import type { NeedsYouItem, ParkedAnswer, ParkedQuestion } from '../lib/needs-you.js';
import type { BotWorld } from './runner-support.js';

afterEach(cleanupTemp);

/** The item as a real answer leaves it: the answer and its grant written together, with one scope, actor and instant. */
function answeredAs(item: NeedsYouItem, text: string, extra: Partial<NeedsYouItem> = {}): NeedsYouItem {
  const answeredAt = new Date().toISOString();
  const grants = item.grants ?? null;
  return {
    ...item,
    ...extra,
    answer: { text, answeredAt, by: 'ada', scope: 'once' },
    grants: grants === null ? null : { ...grants, scope: 'once', grantedBy: 'ada', grantedAt: answeredAt },
  };
}

function enqueueResume(world: BotWorld, botId: string, itemId: string) {
  return enqueueFromCheckout(world.checkoutRoot, { kind: 'resume', workflowId: botId, source: 'answer', eventId: itemId }, world.env);
}

describe('resume requests', () => {
  it('stores two resume sends for one item once and drains them into one run that joins the item', async () => {
    const world = botWorld();
    const parked = await runBot(world.input('needs-decision'));
    if (parked.kind !== 'awaiting-decision') throw new Error(`expected a parked run, got ${parked.kind}`);
    const item = readNeedsYouItem(world.stateRoot, IDENTITY, parked.itemId);
    if (!item.ok) throw new Error(item.reason);
    writeNeedsYouItem(world.stateRoot, answeredAs(item.value, 'merge'));

    const first = enqueueResume(world, 'needs-decision', parked.itemId);
    const second = enqueueResume(world, 'needs-decision', parked.itemId);
    expect(first).toMatchObject({ ok: true, value: { status: 'enqueued' } });
    expect(second).toMatchObject({ ok: true, value: { status: 'duplicate' } });
    const requestId = first.ok ? first.value.requestId : '';

    const before = records(world).length;
    const report = await drain(world);
    if (!report.ok) throw new Error(report.reason);
    expect(report.value.lines).toMatchObject([{ requestId, outcome: 'ran' }]);
    const resumed = records(world).filter((record) => record.request.resumedItemId === parked.itemId);
    expect(records(world)).toHaveLength(before + 1);
    expect(resumed).toHaveLength(1);
    expect(resumed[0]?.request.requestId).toBe(requestId);
  }, 120_000);

  it('keeps danger-full-access for a full-access bot the drain resumes', async () => {
    const world = botWorld();
    const botId = 'full-access-decision';
    writeBot(world, botId, [
      '---',
      `id: ${botId}`,
      'trigger: {kind: manual}',
      'runtime: {kind: cli-codex}',
      'isolation: shared',
      'sandbox: danger-full-access',
      '---',
      'Merge the fix branch when it is ready.',
      'STUB:decide=Merge the fix branch or open a PR?',
      'STUB:option=merge',
      'STUB:option=open a PR',
      '',
    ].join('\n'));
    // The operator's install-time flag is the only thing that lifts the cap on a declared class.
    const installPath = installFile(world.stateRoot, IDENTITY, botId);
    mkdirSync(dirname(installPath), { recursive: true });
    writeFileSync(installPath, JSON.stringify({ schemaVersion: 1, agent: 'bot', botId, identity: IDENTITY, labels: [], plistPaths: [], fullAccess: true }));

    const parked = await runBot(world.input(botId));
    if (parked.kind !== 'awaiting-decision') throw new Error(`expected a parked run, got ${parked.kind}`);
    const item = readNeedsYouItem(world.stateRoot, IDENTITY, parked.itemId);
    if (!item.ok) throw new Error(item.reason);
    writeNeedsYouItem(world.stateRoot, answeredAs(item.value, 'merge'));
    const sent = enqueueResume(world, botId, parked.itemId);
    if (!sent.ok) throw new Error(sent.reason);

    const report = await drain(world);
    if (!report.ok) throw new Error(report.reason);
    expect(report.value.lines).toMatchObject([{ requestId: sent.value.requestId, outcome: 'ran' }]);

    const parkedRecord = records(world).find((record) => record.identity.runId === parked.runId);
    expect(parkedRecord?.posture.sandbox).toBe('danger-full-access');
    const resumed = records(world).filter((record) => record.request.resumedItemId === parked.itemId);
    expect(resumed).toHaveLength(1);
    expect(resumed[0]?.posture.sandbox).toBe('danger-full-access');
    expect(resumed[0]?.exit.refusal?.cause).not.toBe('resume-posture-changed');
  }, 120_000);

  it.each([
    // An item from before items said what they ask is read from its words, so this one names a merge and offers no choice.
    { shape: 'legacy', stored: {} },
    { shape: 'stored', stored: { asks: 'approval' as const } },
  ])('refuses an answered $shape unbound merge approval approval-unreadable with no child', async ({ stored: fields }) => {
    const world = botWorld();
    approveBots(world);
    const item = writeItem(world, 'manual-ok', { question: 'Merge the fix branch?', answer: 'approve' });
    const written = writeNeedsYouItem(world.stateRoot, { ...item, options: null, ...fields });
    if (!written.ok) throw new Error(written.reason);
    const outcome = await runBot(world.input('manual-ok', {
      request: { kind: 'resume', requestId: 'rq-legacy-unbound', itemId: item.id },
    }));

    expect(outcome).toMatchObject({ kind: 'refused', cause: 'approval-unreadable', itemId: item.id });
    expect(stubRunCount(world)).toBe(0);
    const stored = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
    if (!stored.ok) throw new Error(stored.reason);
    expect(stored.value.nonceSpentAt ?? null).toBeNull();
  }, 120_000);

  it('retries a failing resume run to the bound and then quarantines it', async () => {
    const world = botWorld();
    // A resumed run dispatches the parked prompt, so the failing directive rides in it.
    const item = writeItem(world, 'crash', { answer: 'go ahead', prompt: 'Exit with a failure status.\nSTUB:exit=4' });
    const sent = enqueueResume(world, 'crash', item.id);
    if (!sent.ok) throw new Error(sent.reason);

    // Each retry waits a growing delay, so every pass runs an hour after the last.
    const start = Date.now();
    for (let pass = 0; pass < RETRY_BOUND; pass += 1) {
      const report = await drain(world, { clock: () => new Date(start + pass * 60 * 60_000) });
      if (!report.ok) throw new Error(report.reason);
    }
    expect(stubRunCount(world)).toBe(RETRY_BOUND);
    const queue = queueOf(world);
    expect(entries(queue.inbox)).toEqual([]);
    expect(readQuarantineReasons(queue)).toMatchObject([{ requestId: sent.value.requestId, reason: 'retry-bound' }]);
  }, 120_000);

  it('holds scheduled and queued runs while an answered item waits for its resume, and still runs the resume', async () => {
    const world = botWorld();
    writeBot(world, 'tick', ['---', 'id: tick', 'trigger: {kind: cron, expression: "*/5 * * * *"}', 'runtime: {kind: cli-codex}', 'isolation: shared', '---', 'Count the open notes.', ''].join('\n'));
    // Answered by hand with no resume request recorded yet: the same state `bots answer` leaves between its two writes.
    const item = writeItem(world, 'tick', { answer: 'merge' });
    approveBots(world);

    const queued = await runBot(world.input('tick', { request: { kind: 'queued', requestId: 'rq-queued', source: 'test', firedSlot: null, prompt: '' } }));
    expect(queued).toMatchObject({ kind: 'refused', cause: 'awaiting-resume-hold', itemId: item.id });
    const scheduled = await runBot(world.input('tick', { request: { kind: 'scheduled', scheduleIndex: 0, firedAt: new Date() } }));
    expect(scheduled).toMatchObject({ kind: 'refused', cause: 'awaiting-resume-hold', itemId: item.id });
    const held = records(world).find((record) => record.identity.runId === scheduled.runId);
    expect(held?.dispatch.heldSlot).toMatchObject({ reason: 'held-needs-you' });
    expect(stubRunCount(world)).toBe(0);

    const resumed = await runBot(world.input('tick', { request: { kind: 'resume', requestId: 'rq-resume', itemId: item.id } }));
    expect(resumed.kind).toBe('completed');
    expect(stubRunCount(world)).toBe(1);
  }, 120_000);

  it('lets a request queued behind an answer wait for the resume, then run once the resume has run', async () => {
    const world = botWorld();
    const open = writeItem(world, 'manual-ok');
    const queued = enqueueFromCheckout(world.checkoutRoot, { workflowId: 'manual-ok', source: 'test', eventId: 'evt-behind' }, world.env);
    if (!queued.ok) throw new Error(queued.reason);
    // The window `bots answer` leaves between writing the answer and queueing its resume.
    writeNeedsYouItem(world.stateRoot, { ...open, answer: { text: 'merge', answeredAt: new Date().toISOString() } });

    const held = await drain(world);
    if (!held.ok) throw new Error(held.reason);
    expect(held.value.lines).toMatchObject([{ requestId: queued.value.requestId, outcome: 'deferred', reason: 'awaiting-resume-hold' }]);
    expect(stubRunCount(world)).toBe(0);

    const answered = answerItem({ checkoutRoot: world.checkoutRoot, itemId: open.id, text: 'merge', env: world.env, surface: 'terminal' });
    if (!answered.ok) throw new Error(answered.reason);
    // Inbox order follows request ids, so the queued request may meet the hold once more before the resume runs.
    // A deferred request waits for its not-before time, so each pass runs an hour after the last.
    const start = Date.now();
    for (let pass = 0; pass < 2 && entries(queueOf(world).inbox).length > 0; pass += 1) {
      const report = await drain(world, { clock: () => new Date(start + (pass + 1) * 60 * 60_000) });
      if (!report.ok) throw new Error(report.reason);
    }
    expect(entries(queueOf(world).inbox)).toEqual([]);
    expect(entries(queueOf(world).quarantine)).toEqual([]);
    const resumedAt = records(world).find((record) => record.request.requestId === answered.value.requestId)?.dispatch.dispatchedAt;
    const queuedRuns = records(world).filter((record) => record.request.requestId === queued.value.requestId && record.exit.refusal == null);
    expect(queuedRuns).toHaveLength(1);
    expect(resumedAt).toBeDefined();
    expect(Date.parse(queuedRuns[0]?.dispatch.dispatchedAt ?? '')).toBeGreaterThanOrEqual(Date.parse(resumedAt ?? ''));
  }, 120_000);

  it('keeps the parked tree when the resumed dispatch starts no child', async () => {
    const world = botWorld({ SPECKIT_WORKTREE_BASE: tempDir('bots-wt-base-') });
    writeBot(world, 'park-tree', [
      '---',
      'id: park-tree',
      'trigger: {kind: manual}',
      'runtime: {kind: cli-codex}',
      'isolation: worktree',
      '---',
      'Review the notes and ask before deleting any.',
      'STUB:decide=Delete the stale notes?',
      '',
    ].join('\n'));
    const parked = await runBot(world.input('park-tree', { senders: {} }));
    if (parked.kind !== 'awaiting-decision') throw new Error(`expected a parked run, got ${parked.kind}`);
    const tree = records(world).find((record) => record.identity.runId === parked.runId)?.evidence.worktreePath as string;
    const item = readNeedsYouItem(world.stateRoot, IDENTITY, parked.itemId);
    if (!item.ok) throw new Error(item.reason);
    writeNeedsYouItem(world.stateRoot, answeredAs(item.value, 'keep them'));

    // The recursion guard refuses the resumed dispatch, so no child starts in the tree.
    const resumed = await runBot(world.input('park-tree', {
      senders: {},
      guard: { ancestryCmdlines: ['codex'], statePaths: [] },
      request: { kind: 'resume', requestId: 'rq-guard-tree', itemId: parked.itemId },
    }));
    expect(resumed).toMatchObject({ kind: 'failed', class: 'hub', recursionGuard: true });
    expect(stubRunCount(world)).toBe(1);
    const resumedRecord = records(world).find((record) => record.identity.runId === resumed.runId);
    expect(resumedRecord?.evidence.worktree).toMatchObject({ disposition: 'kept', keptReason: 'awaiting-decision' });
    expect(existsSync(tree)).toBe(true);
  }, 90_000);

  it('run end line: a resumed run states its own time, in one line, with an old line or none', async () => {
    /** Every end time a prompt states, in order. */
    const endTimes = (prompt: string): number[] => prompt
      .split('\n')
      .filter((line) => line.startsWith(RUN_END_PREFIX))
      .map((line) => Date.parse(new RegExp(`^${RUN_END_PREFIX}(\\S+)`).exec(line)?.[1] ?? ''));

    for (const variant of ['an old line', 'no line'] as const) {
      const world = botWorld();
      const started = Date.now();
      const parked = await runBot(world.input('needs-decision'));
      if (parked.kind !== 'awaiting-decision') throw new Error(`expected a parked run, got ${parked.kind}`);
      const item = readNeedsYouItem(world.stateRoot, IDENTITY, parked.itemId);
      if (!item.ok) throw new Error(item.reason);
      const parkedPrompt = item.value.prompt;
      // The body parks the parked run; without its directive the resumed child answers instead.
      // A prompt parked before the line existed carries none of it at all.
      const prompt = parkedPrompt
        .split('\n')
        .filter((line) => !line.startsWith('STUB:decide') && (variant === 'an old line' || !line.startsWith(RUN_END_PREFIX)))
        .join('\n');
      expect(prompt, variant).not.toBe(parkedPrompt);
      // A resume is built from the first prompt of the chain. An item from before the line existed stores only its own.
      const basePrompt = variant === 'an old line' ? prompt : undefined;
      const written = writeNeedsYouItem(world.stateRoot, answeredAs(item.value, 'merge', { prompt, basePrompt }));
      if (!written.ok) throw new Error(written.reason);

      const resumed = await runBot(world.input('needs-decision', {
        senders: {},
        request: { kind: 'resume', requestId: `rq-end-${variant.replace(' ', '-')}`, itemId: parked.itemId },
      }));
      expect(resumed.kind, JSON.stringify(resumed)).toBe('completed');
      const seen = stubReceipt(world, resumed.runId as string)?.prompt ?? '';
      const times = endTimes(seen);
      expect(times, variant).toHaveLength(1);
      // The resumed run states its own end, not the one its parked prompt carried.
      expect(times[0], variant).toBeGreaterThanOrEqual(started + DEFAULT_BUDGET.timeoutSeconds * 1000);
      const parkedTimes = endTimes(parkedPrompt);
      if (variant === 'an old line') expect(times[0], variant).toBeGreaterThan(parkedTimes[0] as number);
    }
  }, 120_000);
});

describe('a withdrawn resume is refused', () => {
  it('refuses the resume of an item whose approval changed', async () => {
    const world = botWorld();
    const parked = await runBot(world.input('needs-decision'));
    if (parked.kind !== 'awaiting-decision') throw new Error(`expected a parked run, got ${parked.kind}`);
    const item = readNeedsYouItem(world.stateRoot, IDENTITY, parked.itemId);
    if (!item.ok) throw new Error(item.reason);
    writeNeedsYouItem(world.stateRoot, answeredAs(item.value, 'merge'));
    const path = join(world.checkoutRoot, 'bots', 'needs-decision', 'BOT.md');
    writeFileSync(path, `${readFileSync(path, 'utf8')}Also leave a note.\n`);
    approveBots(world);
    const sent = enqueueResume(world, 'needs-decision', parked.itemId);
    if (!sent.ok) throw new Error(sent.reason);
    const before = stubRunCount(world);

    const report = await drain(world);
    if (!report.ok) throw new Error(report.reason);
    expect(report.value.lines).toMatchObject([{ requestId: sent.value.requestId, outcome: 'quarantined', reason: 'item-withdrawn' }]);
    expect(stubRunCount(world)).toBe(before);
    expect(readQuarantineReasons(queueOf(world))).toMatchObject([{ requestId: sent.value.requestId, reason: 'item-withdrawn' }]);
    const resumed = records(world).find((record) => record.request.resumedItemId === parked.itemId && record.exit.refusal !== null);
    expect(resumed).toMatchObject({
      identity: { runId: expect.any(String) },
      exit: { refusal: { cause: 'item-withdrawn', itemId: parked.itemId, detail: 'approval-changed' }, class: null },
    });
  }, 120_000);
});

/** The two stored questions a batch item asks. */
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

/** The set of answers to the two stored questions. */
function batchAnswers(): ParkedAnswer[] {
  return [
    { questionId: 'q1', text: 'email', selected: ['email'], note: 'Prefer one message a day.' },
    { questionId: 'q2', text: 'Friday', selected: [], note: null },
  ];
}

/** One open batch item for manual-ok. */
function batchItem(world: BotWorld): NeedsYouItem {
  const base = writeItem(world, 'manual-ok');
  const questions = batchQuestions();
  const item: NeedsYouItem = { ...base, question: questions[0]?.text as string, options: ['email', 'chat'], asks: 'answer', grants: null, questions };
  const written = writeNeedsYouItem(world.stateRoot, item);
  if (!written.ok) throw new Error(written.reason);
  return item;
}

/** The item as stored. */
function storedBatchItem(world: BotWorld, itemId: string): NeedsYouItem {
  const read = readNeedsYouItem(world.stateRoot, IDENTITY, itemId);
  if (!read.ok) throw new Error(read.reason);
  return read.value;
}

describe('resuming after a batch answer', () => {
  it('queues one resume and builds a prompt with every question and answer', () => {
    const world = botWorld();
    const item = batchItem(world);
    const sent = answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, answers: batchAnswers(), env: world.env, surface: 'terminal', actor: 'ada' });
    if (!sent.ok) throw new Error(sent.reason);
    expect(sent.value.status).toBe('enqueued');
    expect(entries(queueOf(world).inbox)).toEqual([`${sent.value.requestId}.json`]);

    const resumed = buildResumedPrompt(storedBatchItem(world, item.id));
    if (!resumed.ok) throw new Error(resumed.reason);
    for (const text of ['Which channel should hold the notes?', 'Which day should the notes go out?', 'email', 'Friday', 'Prefer one message a day.']) {
      expect(resumed.value).toContain(text);
    }
  }, 60_000);

  it('carries the answered set into the chain as one joined entry', () => {
    const world = botWorld();
    const item = batchItem(world);
    expect(answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, answers: batchAnswers(), env: world.env, surface: 'terminal', actor: 'ada' }).ok).toBe(true);
    const chain = earlierOf(storedBatchItem(world, item.id));
    expect(chain).toHaveLength(1);
    expect(chain[0]?.question).toContain('Which channel should hold the notes?');
    expect(chain[0]?.question).toContain('Which day should the notes go out?');
    expect(chain[0]?.answer).toContain('q1: email');
    expect(chain[0]?.answer).toContain('q2: Friday');
  }, 60_000);

  it('runs one resumed child whose prompt holds every question and answer', async () => {
    const world = botWorld();
    const open = batchItem(world);
    const answered: NeedsYouItem = { ...open, answer: { text: 'q1: email\nq2: Friday', answers: batchAnswers(), answeredAt: new Date().toISOString(), by: 'ada', scope: 'once' } };
    const written = writeNeedsYouItem(world.stateRoot, answered);
    if (!written.ok) throw new Error(written.reason);
    const sent = enqueueResume(world, 'manual-ok', open.id);
    if (!sent.ok) throw new Error(sent.reason);

    const report = await drain(world);
    if (!report.ok) throw new Error(report.reason);
    expect(report.value.lines).toMatchObject([{ requestId: sent.value.requestId, outcome: 'ran' }]);
    const resumed = records(world).filter((record) => record.request.resumedItemId === open.id);
    expect(resumed).toHaveLength(1);
    const seen = stubReceipt(world, resumed[0]?.identity.runId as string)?.prompt ?? '';
    for (const text of ['Which channel should hold the notes?', 'Which day should the notes go out?', 'Friday']) {
      expect(seen).toContain(text);
    }
  }, 120_000);
});
