// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Feeder Tests
// ───────────────────────────────────────────────────────────────────
//
// When a ticket starts a run, what the bot is told and how each end of a run
// is recorded. The ticket rule cases read no disk: trackers and records are
// plain objects.

import { describe, expect, it } from 'vitest';

import { parsePublishJob } from '../factory/records.js';
import { ticketRule } from '../factory/rules/ticket.js';
import { clipText } from '../factory/tracker.js';

import type { FactoryProfile } from '../factory/profile.js';
import type { LastEnding, WorkItem } from '../factory/records.js';
import type { Proposal, RuleContext, RuleResult } from '../factory/rules/ticket.js';
import type { Ticket, TicketComment, TrackerAdapter } from '../factory/tracker.js';

// ───────────────────────────────────────────────────────────────────
// 1. TICKET RULE FIXTURES
// ───────────────────────────────────────────────────────────────────

const COMMIT = 'a'.repeat(40);
const AT = '2026-12-22T10:00:00.000Z';

const PROFILE = {
  clone: '/factory/clone',
  bots: {
    'factory-review': { rule: 'review', stops: [], chores: [] },
    'factory-ticket': { rule: 'ticket', stops: ['plan'], chores: [] },
  },
} as unknown as FactoryProfile;

function ticket(fields: Partial<Ticket> = {}): Ticket {
  return { id: '12', title: 'Add a feature', body: 'Do the thing.', url: 'https://tracker.test/12', author: 'alice', isTriggered: true, ...fields };
}

function comment(body: string, flags: Partial<TicketComment> = {}): TicketComment {
  return { body, fromSelf: false, authorAllowed: true, ...flags };
}

interface TrackerData {
  kind?: TrackerAdapter['kind'];
  tickets?: Ticket[];
  comments?: TicketComment[];
  allowed?: boolean;
  failing?: 'listTriggered' | 'startAllowed' | 'listComments';
}

function tracker(data: TrackerData = {}): TrackerAdapter {
  const answer = async <T>(call: string, value: T) =>
    data.failing === call ? { ok: false as const, reason: 'github-failed' } : { ok: true as const, value };
  return {
    kind: data.kind ?? 'github',
    listTriggered: () => answer('listTriggered', data.tickets ?? [ticket()]),
    getTicket: () => answer('getTicket', null),
    listComments: () => answer('listComments', data.comments ?? []),
    startAllowed: () => answer('startAllowed', data.allowed ?? true),
    setState: () => answer('setState', null),
    postComment: () => answer('postComment', null),
  };
}

function ending(word: string, fields: Partial<LastEnding> = {}): LastEnding {
  return { word, reason: '', runId: 'run-0', at: AT, tracker: 'written', ...fields };
}

function item(fields: Partial<WorkItem> = {}): WorkItem {
  return {
    version: 1, id: 'github-12', kind: 'ticket', source: 'github', title: 'Add a feature', url: null,
    state: 'failed', attempt: 1, packetNumber: null, packetPath: null, requestId: null, runId: null, questionId: null,
    parkedDigest: null, planDigest: null, claim: null, pullRequest: null, branch: null, headCommit: null,
    fixAttempts: 0, lastEnding: ending('gave-up'), history: [], ...fields,
  };
}

function context(fields: Partial<RuleContext> = {}): RuleContext {
  return {
    profile: PROFILE,
    trackers: [tracker()],
    items: [],
    jobs: [],
    reviews: [],
    today: '2026-12-22',
    clock: () => new Date(AT),
    openPullRequests: { ok: true, value: [] },
    diff: () => ({ ok: true, value: '' }),
    readFile: () => ({ ok: true, value: '' }),
    readTicket: async () => ({ ok: true, value: null }),
    ...fields,
  };
}

async function onlyProposal(fields: Partial<RuleContext> = {}): Promise<Proposal> {
  const proposals = await ticketRule.propose(context(fields));
  expect(proposals).toHaveLength(1);
  return proposals[0] as Proposal;
}

async function startOf(fields: Partial<RuleContext> = {}) {
  const proposal = await onlyProposal(fields);
  if (proposal.kind !== 'start') throw new Error(`no start: ${JSON.stringify(proposal)}`);
  return proposal;
}

// ───────────────────────────────────────────────────────────────────
// 2. TICKET RULE
// ───────────────────────────────────────────────────────────────────

describe('ticket rule', () => {
  it('proposes a start with the new item for a triggered ticket of either tracker', async () => {
    const proposals = await ticketRule.propose(context({
      trackers: [tracker({ kind: 'clickup', tickets: [ticket({ id: '86abc' })] }), tracker()],
    }));

    expect(proposals).toMatchObject([
      {
        kind: 'start', itemId: 'clickup-86abc', botId: 'factory-ticket', requestKey: 'clickup-86abc:1', inputs: {},
        item: { kind: 'ticket', source: 'clickup', title: 'Add a feature', url: 'https://tracker.test/12' },
      },
      { kind: 'start', itemId: 'github-12', requestKey: 'github-12:1', item: { source: 'github' } },
    ]);
  });

  it('proposes nothing without a bot of the ticket rule', async () => {
    const profile = { ...PROFILE, bots: {} } as FactoryProfile;

    expect(await ticketRule.propose(context({ profile }))).toEqual([]);
  });

  it('skips a ticket whose people may not start a run', async () => {
    expect(await onlyProposal({ trackers: [tracker({ allowed: false })] }))
      .toEqual({ kind: 'skip', itemId: 'github-12', reason: 'author-not-allowed' });
  });

  it.each(['..', 'a/b', ''])('skips the ticket id %j, which is no safe item id', async (id) => {
    expect(await onlyProposal({ trackers: [tracker({ kind: 'clickup', tickets: [ticket({ id })] })] }))
      .toEqual({ kind: 'skip', itemId: null, reason: 'item-id-unsafe' });
  });

  it.each([
    ['listTriggered', null],
    ['startAllowed', 'github-12'],
    ['listComments', 'github-12'],
  ] as const)('skips as tracker-unknown when %s fails', async (failing, itemId) => {
    expect(await onlyProposal({ trackers: [tracker({ failing })] }))
      .toEqual({ kind: 'skip', itemId, reason: 'tracker-unknown' });
  });

  it.each([
    ['is working', { state: 'working' }, 'item-working'],
    ['has an open question', { state: 'waiting', claim: { botId: 'factory-ticket', workCommit: null } }, 'question-open'],
    ['has an open pull request', { state: 'review', pullRequest: 7 }, 'pull-request-open'],
    ['has a tracker write that is pending', { lastEnding: ending('gave-up', { tracker: 'pending' }) }, 'tracker-pending'],
  ] as const)('starts no new attempt while the item %s', async (_name, fields, reason) => {
    const open = { ok: true as const, value: [{ number: 7 }] as never };

    expect(await onlyProposal({ items: [item(fields as Partial<WorkItem>)], openPullRequests: open }))
      .toEqual({ kind: 'skip', itemId: 'github-12', reason });
  });

  it('does not read a failed pull request list as no open pull request', async () => {
    const fields = { items: [item({ pullRequest: 7 })], openPullRequests: { ok: false as const, reason: 'github-failed' } };

    expect(await onlyProposal(fields)).toEqual({ kind: 'skip', itemId: 'github-12', reason: 'pull-requests-unknown' });
  });

  it.each([
    ['a failed item', {}],
    ['an item without an ending', { state: 'queued', lastEnding: null }],
    ['a blocked item that holds no question', { state: 'waiting', lastEnding: ending('blocked') }],
    ['an item whose pull request is closed', { pullRequest: 7 }],
  ] as const)('starts the next attempt for %s', async (_name, fields) => {
    const start = await startOf({ items: [item(fields as Partial<WorkItem>)] });

    expect(start.requestKey).toBe('github-12:2');
  });

  it('labels the ticket text and leaves out own comments and those of strangers', async () => {
    const comments = [
      comment('newest allowed'),
      comment('FROM THE FACTORY', { fromSelf: true }),
      comment('FROM A STRANGER', { authorAllowed: false }),
      comment('older allowed'),
    ];

    const { prompt } = await startOf({ trackers: [tracker({ comments })] });

    expect(prompt).toContain('Title: Add a feature');
    expect(prompt).toContain('Description:\nDo the thing.');
    expect(prompt).toContain('Comments by allowed people:\nnewest allowed');
    expect(prompt).toContain('older allowed');
    expect(prompt).not.toContain('FROM THE FACTORY');
    expect(prompt).not.toContain('FROM A STRANGER');
    expect(prompt).not.toContain('Last attempt:');
  });

  it('clips each part, takes the five newest comments and stays under 12,000 characters', async () => {
    const huge = 'x'.repeat(100_000);
    const comments = Array.from({ length: 6 }, (_, index) => comment(`comment ${index} ${huge}`));
    const data = { tickets: [ticket({ title: huge, body: huge })], comments };

    const { prompt } = await startOf({
      trackers: [tracker(data)],
      items: [item({ lastEnding: ending('blocked', { reason: huge }) })],
    });

    expect(prompt.length).toBeLessThanOrEqual(12_000);
    expect(prompt).toContain(`Title: ${clipText(huge, 300)}\n`);
    expect(prompt).toContain(clipText(huge, 8_000));
    expect(prompt).toContain(clipText(`comment 4 ${huge}`, 600));
    expect(prompt).not.toContain('comment 5');
    expect(prompt).toContain(`Last attempt: blocked: ${clipText(huge, 400)}`);
    expect(clipText(huge, 400).length).toBeLessThanOrEqual(400);
    expect(clipText(huge, 400)).toMatch(/\[\d+ characters left out\]$/);
  });

  it.each(['published', 'merged', 'pull-request-closed'])('adds no last attempt after one that ended %s', async (word) => {
    const { prompt } = await startOf({ items: [item({ state: 'done', lastEnding: ending(word) })] });

    expect(prompt).not.toContain('Last attempt:');
  });

  const working = item({
    state: 'working', questionId: 'question-1', claim: { botId: 'factory-ticket', workCommit: null }, lastEnding: null,
  });
  const answered = (answer: string | null): RuleResult => ({ kind: 'answer', item: working, runId: 'run-1', workFolder: '/factory/run-tree', baseCommit: COMMIT, answer });

  it('gives a done run a publish job and keeps the item working until the job result', () => {
    const first = ticketRule.onResult(context(), answered('Built it.\nFACTORY-RESULT: done: feature added'));

    expect(first).toMatchObject({ state: 'working', word: 'done', reason: 'feature added' });
    expect(first.job).toEqual({
      version: 1, id: 'run-1', itemId: 'github-12', botId: 'factory-ticket', runId: 'run-1', questionId: 'question-1',
      mode: 'open', workFolder: '/factory/run-tree', baseCommit: COMMIT, expectedHead: null, pullRequest: null,
      text: 'feature added', step: null, result: null,
    });
    expect(parsePublishJob(first.job).ok).toBe(true);
  });

  it.each([
    ['a question was asked', { kind: 'question' }, 'waiting', 'question', ''],
    ['the job was published', { kind: 'job', jobResult: 'published' }, 'review', 'published', ''],
    ['there was nothing to publish', { kind: 'job', jobResult: 'nothing-to-publish' }, 'failed', 'nothing-to-publish', ''],
    ['the job was refused', { kind: 'job', jobResult: 'refused:diff-too-large' }, 'failed', 'refused:diff-too-large', ''],
    ['the head moved', { kind: 'job', jobResult: 'head-moved' }, 'failed', 'head-moved', ''],
    ['the plan was not approved', { kind: 'job', jobResult: 'not-approved' }, 'failed', 'not-approved', ''],
    ['the run failed', { kind: 'run-failed', runId: 'run-1', reason: 'timeout' }, 'failed', 'timeout', ''],
    ['the question expired', { kind: 'question-expired' }, 'failed', 'question-expired', ''],
    ['the question was withdrawn', { kind: 'question-withdrawn', cause: 'approval-changed' }, 'failed', 'question-withdrawn', 'approval-changed'],
    ['the bot was switched off', { kind: 'question-withdrawn', cause: 'bot-disabled' }, 'waiting', 'question-withdrawn', 'bot-disabled'],
    ['the parked files changed', { kind: 'parked-changed' }, 'failed', 'parked-changed', ''],
    ['the pull request was merged', { kind: 'pull-request-merged' }, 'done', 'merged', ''],
    ['the pull request was closed', { kind: 'pull-request-closed' }, 'failed', 'pull-request-closed', ''],
  ] as const)('ends the item when %s', (_name, event, state, word, reason) => {
    expect(ticketRule.onResult(context(), { ...event, item: working })).toEqual({ state, word, reason });
  });

  it.each([
    ['FACTORY-RESULT: no-change: already there', 'review', 'no-change', 'already there'],
    ['FACTORY-RESULT: blocked: needs an account', 'waiting', 'blocked', 'needs an account'],
    ['FACTORY-RESULT: red-base: tests fail before the change', 'waiting', 'red-base', 'tests fail before the change'],
    ['FACTORY-RESULT: rejected: the plan was turned down', 'failed', 'rejected', 'the plan was turned down'],
    ['FACTORY-RESULT: gave-up: too hard', 'failed', 'gave-up', 'too hard'],
    ['FACTORY-RESULT: flaky: one test', 'failed', 'result-word-not-allowed', 'one test'],
    ['FACTORY-RESULT: finished: yes', 'failed', 'unknown-result-word', ''],
    ['I am finished.', 'failed', 'no-result-line', ''],
    [null, 'failed', 'no-result-line', ''],
  ] as const)('ends a run that answered %j', (answer, state, word, reason) => {
    expect(ticketRule.onResult(context(), answered(answer))).toEqual({ state, word, reason });
  });
});
