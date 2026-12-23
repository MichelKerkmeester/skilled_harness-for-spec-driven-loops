// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Upkeep Rule Tests
// ───────────────────────────────────────────────────────────────────
//
// When a chore is due, why it does not start, which packet its items share and
// what each end of its run means. The rule reads no disk, so records are plain
// objects.

import { describe, expect, it } from 'vitest';

import { upkeepPacket, upkeepRule } from '../factory/rules/upkeep.js';

import type { FactoryProfile } from '../factory/profile.js';
import type { LastEnding, WorkItem } from '../factory/records.js';
import type { RuleContext, RuleResult } from '../factory/rules/ticket.js';

// ───────────────────────────────────────────────────────────────────
// 1. FIXTURES
// ───────────────────────────────────────────────────────────────────

const COMMIT = 'a'.repeat(40);
const NOW = new Date('2026-12-22T10:00:00.000Z');
const TODAY = '2026-12-22';

const profileWith = (chores: string[]): FactoryProfile => ({
  clone: '/factory/clone',
  bots: {
    'factory-ticket': { rule: 'ticket', stops: ['plan'], chores: [] },
    'factory-upkeep': { rule: 'upkeep', stops: [], chores },
  },
}) as unknown as FactoryProfile;

function context(fields: Partial<RuleContext> = {}): RuleContext {
  return {
    profile: profileWith(['dead-code']),
    trackers: [],
    items: [],
    jobs: [],
    reviews: [],
    today: TODAY,
    clock: () => NOW,
    openPullRequests: { ok: true, value: [] },
    diff: () => ({ ok: true, value: '' }),
    readFile: () => ({ ok: true, value: '' }),
    readTicket: async () => ({ ok: true, value: null }),
    ...fields,
  };
}

const daysAgo = (days: number): string => new Date(NOW.getTime() - days * 86_400_000).toISOString();

function ending(word: string, at: string): LastEnding {
  return { word, reason: '', runId: 'run-0', at, tracker: 'written' };
}

function item(fields: Partial<WorkItem> = {}): WorkItem {
  return {
    version: 1, id: 'chore-dead-code-2026-12-01', kind: 'upkeep', source: 'chore', title: 'Upkeep: dead-code', url: null,
    state: 'failed', attempt: 1, packetNumber: null, packetPath: null, requestId: null, runId: null, questionId: null,
    parkedDigest: null, planDigest: null, claim: null, pullRequest: null, branch: null, headCommit: null,
    fixAttempts: 0, lastEnding: null, history: [], ...fields,
  };
}

/** An item of the chore that ended `days` ago with `word`. */
function ran(days: number, word: string, fields: Partial<WorkItem> = {}): WorkItem {
  const at = daysAgo(days);
  return item({ id: `chore-dead-code-${at.slice(0, 10)}`, lastEnding: ending(word, at), ...fields });
}

const reasons = async (fields: Partial<RuleContext>) =>
  (await upkeepRule.propose(context(fields))).map((proposal) => (proposal.kind === 'skip' ? proposal.reason : proposal.kind));

// ───────────────────────────────────────────────────────────────────
// 2. PROPOSALS
// ───────────────────────────────────────────────────────────────────

describe('upkeep rule: start', () => {
  it('proposes each due chore under its own item of today', async () => {
    const proposals = await upkeepRule.propose(context({ profile: profileWith(['dead-code', 'lint-debt']) }));

    expect(proposals).toEqual(['dead-code', 'lint-debt'].map((slug) => ({
      kind: 'start',
      itemId: `chore-${slug}-${TODAY}`,
      botId: 'factory-upkeep',
      requestKey: `chore-${slug}-${TODAY}:1`,
      prompt: `Chore: ${slug}`,
      inputs: {},
      item: { kind: 'upkeep', source: 'chore', title: `Upkeep: ${slug}`, url: null },
    })));
  });

  it('proposes nothing for a chore that already has an item of today', async () => {
    expect(await reasons({ items: [item({ id: `chore-dead-code-${TODAY}`, state: 'done' })] })).toEqual([]);
  });

  it('proposes the item of today again while its claim never became a run', async () => {
    const queued = item({ id: `chore-dead-code-${TODAY}`, state: 'queued', attempt: 0 });

    // The same attempt after a kill needs the same key, and an attempt after a claim that was given back needs a new one.
    for (const attempt of [0, 1]) {
      expect(await upkeepRule.propose(context({ items: [{ ...queued, attempt }] })))
        .toMatchObject([{ kind: 'start', itemId: queued.id, requestKey: `${queued.id}:${attempt + 1}` }]);
    }
  });

  it('does not take the item of a chore whose slug only starts the same', async () => {
    const other = item({ id: `chore-dead-code-${TODAY}`, state: 'done' });

    expect(await reasons({ profile: profileWith(['dead']), items: [other] })).toEqual(['start']);
  });

  it('gives no request while the pull requests could not be read', async () => {
    const openPullRequests = { ok: false as const, reason: 'github-failed' };

    expect(await reasons({ openPullRequests })).toEqual(['pull-query-failed']);
  });

  it('waits while an earlier item of the chore has an open pull request', async () => {
    const earlier = ran(3, 'published', { state: 'review', pullRequest: 7 });
    const open = { ok: true as const, value: [{ number: 7 }] } as RuleContext['openPullRequests'];

    expect(await reasons({ items: [earlier], openPullRequests: open })).toEqual(['chore-open']);
    expect(await reasons({ items: [earlier] })).toEqual(['start']);
  });

  it.each([
    ['gave-up', 'gave-up'],
    ['timeout', 'refused:protected-path'],
  ])('pauses for seven days after two failures: %s, %s', async (first, second) => {
    // Given newest first, because the order of the records on disk is not the order of the days.
    expect(await reasons({ items: [ran(6, second), ran(9, first)] })).toEqual(['chore-paused']);
    expect(await reasons({ items: [ran(8, second), ran(9, first)] })).toEqual(['start']);
  });

  it('counts the seven days from the end of the last run, to the millisecond', async () => {
    const [short, full] = [6.999, 7].map((days) => [ran(9, 'gave-up'), ran(days, 'gave-up', { id: 'chore-dead-code-2026-12-15' })]);

    expect(await reasons({ items: short })).toEqual(['chore-paused']);
    expect(await reasons({ items: full })).toEqual(['start']);
  });

  it('sees two failures in a row past a day whose claim never became a run', async () => {
    const givenBack = item({ id: 'chore-dead-code-2026-12-17', state: 'queued' });

    expect(await reasons({ items: [ran(6, 'gave-up'), givenBack, ran(4, 'gave-up')] })).toEqual(['chore-paused']);
  });

  it.each(['red-base', 'blocked', 'pull-request-closed'])('does not count %s as a failure of the chore', async (word) => {
    expect(await reasons({ items: [ran(9, 'gave-up'), ran(6, word)] })).toEqual(['start']);
  });

  it('does not count an item that ended done', async () => {
    expect(await reasons({ items: [ran(9, 'gave-up'), ran(6, 'no-change', { state: 'done' })] })).toEqual(['start']);
  });

  it('has no chore without an upkeep bot', async () => {
    const profile = { bots: { 'factory-ticket': { rule: 'ticket', stops: [], chores: [] } } } as unknown as FactoryProfile;

    expect(await upkeepRule.propose(context({ profile }))).toEqual([]);
  });
});

// ───────────────────────────────────────────────────────────────────
// 3. SHARED PACKET
// ───────────────────────────────────────────────────────────────────

describe('upkeep rule: packet', () => {
  const track = 'specs/factory';
  const id = `chore-dead-code-${TODAY}`;

  it('names a first packet after the chore and not after the day', () => {
    expect(upkeepPacket([], id, track, '004')).toEqual({ packetNumber: '004', packetPath: 'specs/factory/004-upkeep-dead-code' });
  });

  it('keeps the packet of an earlier item of the chore', () => {
    const earlier = ran(9, 'published', { packetNumber: '002', packetPath: 'specs/factory/002-upkeep-dead-code' });

    expect(upkeepPacket([earlier], id, track, '004')).toEqual({ packetNumber: '002', packetPath: 'specs/factory/002-upkeep-dead-code' });
  });

  it('leaves an item that is no chore to the caller', () => {
    expect(upkeepPacket([], 'github-12', track, '004')).toBeNull();
  });
});

// ───────────────────────────────────────────────────────────────────
// 4. ENDINGS
// ───────────────────────────────────────────────────────────────────

describe('upkeep rule: endings', () => {
  const working = item({ state: 'working', claim: { botId: 'factory-upkeep', workCommit: null } });
  const answer = (text: string): RuleResult => ({ kind: 'answer', item: working, runId: 'run-1', workFolder: '/factory/clone', baseCommit: COMMIT, answer: text });
  const endingOf = (result: RuleResult) => upkeepRule.onResult(context(), result);

  it('publishes a done run as a new pull request', () => {
    expect(endingOf(answer('FACTORY-RESULT: done: removed a helper'))).toMatchObject({
      state: 'working', word: 'done', job: { mode: 'open', botId: 'factory-upkeep', questionId: null, workFolder: '/factory/clone' },
    });
  });

  it.each([
    ['no-change: looked in lib', 'done', 'no-change'],
    ['red-base: a test fails', 'failed', 'red-base'],
    ['blocked: no test command', 'failed', 'blocked'],
    ['gave-up: out of time', 'failed', 'gave-up'],
    ['rejected: no', 'failed', 'result-word-not-allowed'],
    ['flaky: again', 'failed', 'result-word-not-allowed'],
    ['finished: yes', 'failed', 'unknown-result-word'],
  ])('ends an answer of %s as %s %s', (line, state, word) => {
    expect(endingOf(answer(`FACTORY-RESULT: ${line}`))).toMatchObject({ state, word });
  });

  it('ends the other events as a ticket does', () => {
    expect(endingOf({ kind: 'run-failed', item: working, runId: null, reason: 'timeout' })).toMatchObject({ state: 'failed', word: 'timeout' });
    expect(endingOf({ kind: 'job', item: working, jobResult: 'published' })).toMatchObject({ state: 'review', word: 'published' });
    expect(endingOf({ kind: 'pull-request-merged', item: working })).toMatchObject({ state: 'done', word: 'merged' });
  });
});
