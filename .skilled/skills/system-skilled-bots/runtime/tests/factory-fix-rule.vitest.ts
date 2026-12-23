// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Fix Rule Tests
// ───────────────────────────────────────────────────────────────────
//
// These tests prove that a finding is known again in a later review and that
// the next reviewer gets what the reviews before asked to repair. They also
// go through each row that decides when a fix starts and what its end means.
// All of these read no repository and no network. The last part runs whole
// cycles in a temporary repository against a loopback fake of GitHub.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { runCycle } from '../factory/feeder.js';
import { fixRule } from '../factory/rules/fix.js';
import { findingKey, reviewRule } from '../factory/rules/review.js';
import { identityStatePaths } from '../lib/state-root.js';
import { cleanupTemp, REAL_CHECKOUT } from './support.js';
import {
  approveWorldBots, commitToBase, makeFactoryWorld, WORLD_APP, WORLD_IDENTITY, worldGit, worldVault, writeFiles, writeItem,
} from './support/factory-support.js';
import { startFakeGithub } from './support/fake-github.js';

import type { FeederInput } from '../factory/feeder.js';
import type { FactoryProfile } from '../factory/profile.js';
import type { CommitChecks, PullRequest } from '../factory/github-client.js';
import type { PublishJob, PublishResult, ReviewRecord, WorkItem } from '../factory/records.js';
import type { FixContext } from '../factory/rules/fix.js';
import type { Finding, ReviewContext } from '../factory/rules/review.js';
import type { Ending, Proposal, RuleResult } from '../factory/rules/ticket.js';
import type { RunBotInput, RunOutcome } from '../lib/runner.js';
import type { FactoryWorld } from './support/factory-support.js';
import type { FakeGithub } from './support/fake-github.js';

describe('finding', () => {
  const HEAD = 'a'.repeat(40);
  const FINDING: Finding = {
    severity: 'P1', path: 'src/a.js', line: 12, rule: 'review.correctness-minimums', title: 'Line 12: empty list crashes',
    case: 'an empty list', evidence: 'reads the first entry unchecked', fix: 'return early',
  };

  it.each<[string, Partial<Finding>]>([
    ['a moved line', { line: 40 }],
    ['another severity', { severity: 'P2' }],
    ['other digits', { title: 'Line 4087: empty list crashes' }],
    ['another letter case', { title: 'LINE 12: Empty List crashes' }],
    ['another mark and a blank end', { title: 'Line 12; empty list crashes ' }],
    ['a mark less', { title: 'Line 12 empty list crashes' }],
    ['a mark more', { title: 'Line 12: empty list - crashes' }],
    ['wide letters', { title: 'Ｌine 12: empty list crashes' }],
    ['another text', { case: 'x', evidence: 'y', fix: 'z' }],
  ])('keeps its key with %s', (_, change) => {
    expect(findingKey({ ...FINDING, ...change })).toBe(findingKey(FINDING));
  });

  it.each<[string, Partial<Finding>]>([
    ['rule', { rule: 'review.security-minimums' }],
    ['path', { path: 'src/b.js' }],
    ['title', { title: 'Line 12: full list crashes' }],
  ])('gets another key with another %s', (_, change) => {
    expect(findingKey({ ...FINDING, ...change })).not.toBe(findingKey(FINDING));
  });

  function context(reviews: ReviewRecord[]): ReviewContext {
    const item: WorkItem = {
      version: 1, id: 'pr-7', kind: 'pull-request', source: 'manual', title: 'Add a feature', url: null, state: 'review', attempt: 0,
      packetNumber: null, packetPath: null, requestId: null, runId: null, questionId: null, parkedDigest: null, planDigest: null,
      claim: null, pullRequest: 7, branch: 'factory/x', headCommit: HEAD, fixAttempts: 1, lastEnding: null, history: [],
    };
    return {
      profile: {
        repository: { host: 'github.com', owner: 'acme', name: 'widgets' },
        limits: { runSeconds: 3600, maxDiffLines: 10, maxDiffFiles: 2 },
        bots: { 'factory-review': { rule: 'review', stops: [], chores: [] } },
      } as unknown as FactoryProfile,
      trackers: [],
      items: [item],
      jobs: [],
      reviews,
      today: '2026-12-22',
      clock: () => new Date('2026-12-22T10:00:00Z'),
      openPullRequests: {
        ok: true,
        value: [{ number: 7, url: '', state: 'open', headRef: 'factory/x', headSha: HEAD, headRepository: 'acme/widgets', baseRef: 'main', merged: false }],
      },
      diff: () => ({ ok: true, value: '' }),
      readFile: () => ({ ok: true, value: '' }),
      readTicket: async () => ({ ok: true, value: null }),
      skilledTree: REAL_CHECKOUT,
      checks: new Map([[HEAD, { ok: true, value: { runs: [{ name: 'test', status: 'completed', conclusion: 'success' }], statuses: [] } }]]),
      mergeBase: () => ({ ok: true, value: 'b'.repeat(40) }),
      commitTime: () => ({ ok: true, value: '2026-12-22T09:59:00Z' }),
      numstat: () => ({ ok: true, value: '1\t0\tsrc/a.js\0' }),
    };
  }

  function review(head: string, findings: Finding[], itemId = 'pr-7'): ReviewRecord {
    return { version: 1, itemId, head, runId: 'run-1', verdict: 'changes-requested', findings, notChecked: [], failures: [] };
  }

  it('goes to the next reviewer once when an earlier head had it and it blocks, with the head as the work commit', async () => {
    const other = { ...FINDING, path: 'src/other.js' };
    const reviews = [
      review('c'.repeat(40), [FINDING, { ...FINDING, severity: 'P2', title: 'Only a wish' }]),
      review('d'.repeat(40), [{ ...FINDING, line: 40 }]),
      review('c'.repeat(40), [other], 'pr-8'),
    ];
    const [start] = await reviewRule.propose(context(reviews));

    if (start?.kind !== 'start') throw new Error(`no start: ${JSON.stringify(start)}`);
    expect(start.workCommit).toBe(HEAD);
    expect(JSON.parse(start.inputs['earlier-findings.json'] ?? '')).toEqual([{ ...FINDING, line: 40 }]);
  });

  it('gives a first review no list of earlier findings', async () => {
    const [start] = await reviewRule.propose(context([]));

    if (start?.kind !== 'start') throw new Error(`no start: ${JSON.stringify(start)}`);
    expect(start.inputs).not.toHaveProperty(['earlier-findings.json']);
  });
});

// ───────────────────────────────────────────────────────────────────
// FIX RULE
// ───────────────────────────────────────────────────────────────────

const HEAD = 'a'.repeat(40);
const BASE = 'b'.repeat(40);
const OLD_HEAD = 'c'.repeat(40);
const NO_REVIEW = 'The last head aaaaaaa has no review.';
const BEFORE_WAIT = '2026-12-22T09:59:00Z';
const AFTER_WAIT = '2026-12-22T09:00:00Z';

const BLOCKER: Finding = {
  severity: 'P1', path: 'src/a.js', line: 12, rule: 'review.correctness-minimums', title: 'Empty list crashes',
  case: 'an empty list', evidence: 'reads the first entry unchecked', fix: 'return early',
};

const run = (name: string, conclusion: string | null) => ({ name, status: conclusion === null ? 'in_progress' : 'completed', conclusion });
const GREEN: CommitChecks = { runs: [run('test', 'success')], statuses: [] };
const RED: CommitChecks = { runs: [run('lint', 'success'), run('test', 'failure')], statuses: [] };
const RUNNING: CommitChecks = { runs: [run('test', null)], statuses: [] };
const NONE: CommitChecks = { runs: [], statuses: [] };

function pullItem(fields: Partial<WorkItem> = {}): WorkItem {
  return {
    version: 1, id: 'pr-7', kind: 'pull-request', source: 'manual', title: 'Add a feature', url: null, state: 'review', attempt: 0,
    packetNumber: null, packetPath: null, requestId: null, runId: null, questionId: null, parkedDigest: null, planDigest: null,
    claim: null, pullRequest: 7, branch: 'factory/x', headCommit: HEAD, fixAttempts: 0, lastEnding: null, history: [], ...fields,
  };
}

function pull(fields: Partial<PullRequest> = {}): PullRequest {
  return { number: 7, url: '', state: 'open', headRef: 'factory/x', headSha: HEAD, headRepository: 'acme/widgets', baseRef: 'main', merged: false, ...fields };
}

function reviewOf(findings: Finding[], fields: Partial<ReviewRecord> = {}): ReviewRecord {
  const verdict = findings.some(({ severity }) => severity !== 'P2') ? 'changes-requested' : 'clear';
  return { version: 1, itemId: 'pr-7', head: HEAD, runId: 'run-1', verdict, findings, notChecked: [], failures: [], ...fields };
}

function publishedFix(id: string, workCommit: string, fields: Partial<PublishJob> = {}): PublishJob {
  return {
    version: 1, id, itemId: 'pr-7', botId: 'factory-fix', runId: id, questionId: null, mode: 'update', workFolder: '/factory/trees/001',
    baseCommit: workCommit, expectedHead: workCommit, pullRequest: 7, text: '', step: 'finished', result: 'published', ...fields,
  };
}

function fixContext(fields: Partial<FixContext> = {}, checks: CommitChecks = GREEN): FixContext {
  return {
    profile: {
      repository: { host: 'github.com', owner: 'acme', name: 'widgets' },
      protectedPaths: ['deploy/'],
      limits: { runSeconds: 3600, fixAttempts: 2, maxDiffLines: 10, maxDiffFiles: 2 },
      bots: {
        'factory-review': { rule: 'review', stops: [], chores: [] },
        'factory-fix': { rule: 'fix', stops: ['protected-path'], chores: [] },
      },
    } as unknown as FactoryProfile,
    trackers: [],
    items: [pullItem()],
    jobs: [],
    reviews: [],
    today: '2026-12-22',
    clock: () => new Date('2026-12-22T10:00:00Z'),
    openPullRequests: { ok: true, value: [pull()] },
    diff: () => ({ ok: true, value: '' }),
    readFile: () => ({ ok: true, value: '' }),
    readTicket: async () => ({ ok: true, value: null }),
    skilledTree: REAL_CHECKOUT,
    checks: new Map([[HEAD, { ok: true, value: checks }]]),
    mergeBase: () => ({ ok: true, value: `${BASE}\n` }),
    commitTime: () => ({ ok: true, value: AFTER_WAIT }),
    numstat: () => ({ ok: true, value: '1\t0\tsrc/a.js\0' }),
    checkSuites: async () => ({ ok: true, value: [{ conclusion: 'success' }, { conclusion: null }] }),
    requiredChecks: async () => ({ ok: true, value: [] }),
    checkDetails: async () => ({ ok: true, value: { summary: '1 test failed', log: { ok: true, value: 'expected 1 to be 2' } } }),
    ...fields,
  };
}

const proposed = (fields: Partial<FixContext> = {}, checks: CommitChecks = GREEN): Promise<Proposal[]> => fixRule.propose(fixContext(fields, checks));

async function startOf(fields: Partial<FixContext> = {}, checks: CommitChecks = GREEN): Promise<Extract<Proposal, { kind: 'start' }>> {
  const proposals = await proposed(fields, checks);
  if (proposals.length !== 1 || proposals[0].kind !== 'start') throw new Error(`no single start: ${JSON.stringify(proposals)}`);
  return proposals[0];
}

const end = (word: string, reason: string): Proposal => ({ kind: 'end', itemId: 'pr-7', ending: { state: 'failed', word, reason } });
const skip = (reason: string): Proposal => ({ kind: 'skip', itemId: 'pr-7', reason });

describe('fix start', () => {
  it('repairs a failed check in a tree at the head', async () => {
    expect(await startOf({ items: [pullItem({ attempt: 3 })] }, RED)).toEqual({
      kind: 'start',
      itemId: 'pr-7',
      botId: 'factory-fix',
      requestKey: `pr-7:${HEAD}:4`,
      prompt: 'Repair pull request 7: Add a feature',
      inputs: { 'failed-check-1.txt': 'Check: test\nSummary:\n1 test failed\nEnd of the log:\nexpected 1 to be 2\n' },
      workCommit: HEAD,
      item: { kind: 'pull-request', source: 'manual', title: 'Add a feature', url: null },
    });
  });

  it.each(['P0', 'P1'] as const)('repairs a %s of the review of this head', async (severity) => {
    const findings = [{ ...BLOCKER, severity }];
    const { inputs } = await startOf({ reviews: [reviewOf(findings)] });

    expect(Object.keys(inputs)).toEqual(['findings.json']);
    expect(JSON.parse(inputs['findings.json'] ?? '')).toEqual(findings);
  });

  it('puts a check that failed after the review and the findings into one run', async () => {
    const { inputs } = await startOf({ reviews: [reviewOf([BLOCKER])] }, RED);

    expect(Object.keys(inputs)).toEqual(['failed-check-1.txt', 'findings.json']);
  });

  it.each<[string, CommitChecks]>([
    ['a timed out run', { runs: [run('test', 'timed_out')], statuses: [] }],
    ['a failed status', { runs: [], statuses: [{ context: 'ci', state: 'failure' }] }],
    ['a broken status', { runs: [], statuses: [{ context: 'ci', state: 'error' }] }],
  ])('counts %s as failed', async (_, checks) => {
    expect((await startOf({}, checks)).kind).toBe('start');
  });

  it.each<[string, Partial<FixContext>, CommitChecks]>([
    ['green checks and no review', {}, GREEN],
    ['green checks and a P2 alone', { reviews: [reviewOf([{ ...BLOCKER, severity: 'P2' }])] }, GREEN],
    ['a cancelled check', {}, { runs: [run('test', 'cancelled')], statuses: [] }],
    ['a review of another head or item', { reviews: [reviewOf([BLOCKER], { head: OLD_HEAD }), reviewOf([BLOCKER], { itemId: 'pr-8' })] }, GREEN],
    ['an item in another state', { items: [pullItem({ state: 'failed' })] }, RED],
    ['an item that is no pull request', { items: [pullItem({ id: 'github-7' })] }, RED],
    ['a pull request that is not open', { openPullRequests: { ok: true, value: [] } }, RED],
    ['a profile without a fix bot', { profile: { ...fixContext().profile, bots: {} } }, RED],
  ])('proposes nothing for %s', async (_, fields, checks) => {
    expect(await proposed(fields, checks)).toEqual([]);
  });

  it('looks only at the required checks when GitHub lists them', async () => {
    const asked: string[] = [];
    const only = (names: string[]): Partial<FixContext> => ({
      requiredChecks: async (branch) => {
        asked.push(branch);
        return { ok: true, value: names };
      },
    });

    expect(await proposed(only(['lint']), RED)).toEqual([]);
    expect((await startOf(only(['test']), RED)).kind).toBe('start');
    expect(asked).toEqual(['main', 'main']);
  });

  it('counts every failed check when the token may not read the required ones', async () => {
    expect((await startOf({ requiredChecks: async () => ({ ok: false, reason: 'github-permission-missing' }) }, RED)).kind).toBe('start');
  });

  it.each<[string, Partial<FixContext>, string]>([
    ['pull requests', { openPullRequests: { ok: false, reason: 'github-unavailable' } }, 'pull-query-failed'],
    ['checks', { checks: new Map([[HEAD, { ok: false, reason: 'github-unavailable' }]]) }, 'checks-read-failed'],
    ['checks that nobody read', { checks: new Map() }, 'checks-read-failed'],
    ['check suites', { checkSuites: async () => ({ ok: false, reason: 'github-unavailable' }) }, 'checks-read-failed'],
    ['required checks', { requiredChecks: async () => ({ ok: false, reason: 'github-unavailable' }) }, 'checks-read-failed'],
    ['merge base', { mergeBase: () => ({ ok: false, reason: 'git-failed' }) }, 'diff-read-failed'],
    ['changed files', { numstat: () => ({ ok: false, reason: 'git-failed' }) }, 'diff-read-failed'],
    ['a list of changed files that makes no sense', { numstat: () => ({ ok: true, value: 'src/a.js\0' }) }, 'diff-read-failed'],
  ])('starts nothing after a failed read: %s', async (_, fields, reason) => {
    expect(await proposed(fields, RED)).toEqual([skip(reason)]);
  });

  it.each<[string, CommitChecks]>([['a pending check', RUNNING], ['no check', NONE]])('waits with %s and then repairs the findings', async (_, checks) => {
    const reviews = [reviewOf([BLOCKER])];

    expect(await proposed({ reviews, commitTime: () => ({ ok: true, value: BEFORE_WAIT }) }, checks)).toEqual([skip('checks-pending')]);
    expect(Object.keys((await startOf({ reviews }, checks)).inputs)).toEqual(['findings.json']);
  });

  it.each<[string, CommitChecks]>([['a pending check', RUNNING], ['no check', NONE]])('starts nothing with %s after the wait when the review found nothing', async (_, checks) => {
    expect(await proposed({ reviews: [reviewOf([])] }, checks)).toEqual([]);
  });

  it('holds a failed check back while another one still runs', async () => {
    const checks: CommitChecks = { runs: [run('lint', null), run('test', 'failure')], statuses: [] };

    expect(await proposed({ commitTime: () => ({ ok: true, value: BEFORE_WAIT }) }, checks)).toEqual([skip('checks-pending')]);
    expect(Object.keys((await startOf({}, checks)).inputs)).toEqual(['failed-check-1.txt']);
  });

  it.each<[string, FixContext['checkDetails'], string]>([
    ['log', async () => ({ ok: true, value: { summary: '1 test failed', log: { ok: false, reason: 'github-unavailable' } } }), 'Check: test\nSummary:\n1 test failed\n'],
    ['details', async () => ({ ok: false, reason: 'github-unavailable' }), 'Check: test\n'],
  ])('starts without the %s when that read fails', async (_, checkDetails, text) => {
    expect((await startOf({ checkDetails }, RED)).inputs).toEqual({ 'failed-check-1.txt': text });
  });
});

describe('fix end without a run', () => {
  it.each<[string, Partial<FixContext>, Proposal]>([
    ['a fork', { openPullRequests: { ok: true, value: [pull({ headRepository: 'someone/widgets', headSha: OLD_HEAD })] } }, end('fork-head', NO_REVIEW)],
    ['a head repository that is gone', { openPullRequests: { ok: true, value: [pull({ headRepository: null })] } }, end('fork-head', NO_REVIEW)],
    ['a push by a person', { openPullRequests: { ok: true, value: [pull({ headSha: OLD_HEAD })] } }, end('person-pushed', NO_REVIEW)],
    ['a path of the built-in list', { numstat: () => ({ ok: true, value: '1\t0\tsrc/a.js\0' + '1\t0\tAGENTS.md\0' }) }, end('protected-path-in-branch', `AGENTS.md\n${NO_REVIEW}`)],
    ['a path of the profile', { numstat: () => ({ ok: true, value: '-\t-\tdeploy/key.bin\0' }) }, end('protected-path-in-branch', `deploy/key.bin\n${NO_REVIEW}`)],
  ])('ends the item for %s', async (_, fields, expected) => {
    expect(await proposed(fields, RED)).toEqual([expected]);
  });

  it('ends for a workflow that never started, with no check run and before the wait is over', async () => {
    const fields: Partial<FixContext> = {
      checkSuites: async () => ({ ok: true, value: [{ conclusion: 'success' }, { conclusion: 'startup_failure' }] }),
      commitTime: () => ({ ok: true, value: BEFORE_WAIT }),
    };

    expect(await proposed(fields, NONE)).toEqual([end('blocked', `workflow-file\n${NO_REVIEW}`)]);
  });

  it.each([2, 3])('starts no third attempt when %i were spent, and says when the last head has no review', async (fixAttempts) => {
    const items = [pullItem({ fixAttempts })];

    expect(await proposed({ items }, RED)).toEqual([end('fix-attempts-spent', NO_REVIEW)]);
    expect(await proposed({ items, reviews: [reviewOf([BLOCKER])] })).toEqual([end('fix-attempts-spent', '')]);
    // A review that gave no usable answer is none.
    expect(await proposed({ items, reviews: [reviewOf([], { verdict: null, failures: [{ runId: 'run-1', word: 'timeout' }] })] }, RED))
      .toEqual([end('fix-attempts-spent', NO_REVIEW)]);
  });

  it('leaves an unreviewed head after the second fix to the review rule', async () => {
    const context = fixContext({
      items: [pullItem({ fixAttempts: 2 })], jobs: [publishedFix('20261222T080000Z-aaaaaaaa', OLD_HEAD)], reviews: [reviewOf([BLOCKER], { head: OLD_HEAD })],
    });

    expect(await fixRule.propose(context)).toEqual([]);
    expect(await reviewRule.propose(context)).toMatchObject([{ kind: 'start', itemId: 'pr-7', workCommit: HEAD }]);
  });
});

describe('fix end for a finding that survived', () => {
  const OLDER_HEAD = 'd'.repeat(40);
  const LAST_FIX = publishedFix('20261222T080000Z-aaaaaaaa', OLD_HEAD);
  const now = reviewOf([{ ...BLOCKER, severity: 'P0', line: 40, title: 'EMPTY list crashes' }]);
  const before = reviewOf([BLOCKER], { head: OLD_HEAD });

  it('ends the item, also when the attempts are spent', async () => {
    for (const fixAttempts of [1, 2]) {
      const items = [pullItem({ fixAttempts })];
      expect(await proposed({ items, jobs: [LAST_FIX], reviews: [before, now] })).toEqual([end('finding-survived', 'EMPTY list crashes')]);
    }
  });

  it('compares with the head before the last published fix and no other', async () => {
    const jobs = [
      LAST_FIX,
      publishedFix('20261222T070000Z-bbbbbbbb', OLDER_HEAD),
      publishedFix('20261222T090000Z-cccccccc', OLDER_HEAD, { result: 'refused:test-deleted' }),
      publishedFix('20261222T091000Z-dddddddd', OLDER_HEAD, { mode: 'comment' }),
      publishedFix('20261222T092000Z-eeeeeeee', OLDER_HEAD, { itemId: 'pr-8' }),
    ];

    expect(await proposed({ jobs, reviews: [before, now] })).toMatchObject([{ ending: { word: 'finding-survived' } }]);
    expect((await startOf({ jobs, reviews: [reviewOf([BLOCKER], { head: OLDER_HEAD }), now] })).kind).toBe('start');
  });

  it.each<[string, Partial<FixContext>, CommitChecks]>([
    ['no fix was published', { reviews: [before, now] }, GREEN],
    ['the head before the fix has no record', { jobs: [LAST_FIX], reviews: [now] }, GREEN],
    ['the finding is another one', { jobs: [LAST_FIX], reviews: [reviewOf([{ ...BLOCKER, path: 'src/b.js' }], { head: OLD_HEAD }), now] }, GREEN],
    ['nobody was asked to repair it before', { jobs: [LAST_FIX], reviews: [reviewOf([{ ...BLOCKER, severity: 'P2' }], { head: OLD_HEAD }), now] }, GREEN],
    ['a check failed as well', { jobs: [LAST_FIX], reviews: [before, now] }, RED],
  ])('goes on to the count when %s', async (_, fields, checks) => {
    expect((await startOf(fields, checks)).kind).toBe('start');
  });
});

describe('fix ending', () => {
  const RUN_ID = '20261222T095000Z-aaaaaaaa';
  const working = pullItem({ state: 'working', attempt: 1, fixAttempts: 1, claim: { botId: 'factory-fix', workCommit: HEAD }, questionId: 'q-1' });
  const context = fixContext({ items: [working] });
  type Event = RuleResult extends infer Each ? (Each extends RuleResult ? Omit<Each, 'item'> : never) : never;
  const ending = (event: Event, from: FixContext = context): Ending => fixRule.onResult(from, { ...event, item: working } as RuleResult);
  const answer = (text: string | null): Event => ({ kind: 'answer', runId: RUN_ID, workFolder: '/factory/trees/001', baseCommit: BASE, answer: text });

  it('gives a finished repair a job from the tree onto the same head', () => {
    expect(ending(answer('Fixed.\nFACTORY-RESULT: done: the list is checked first'))).toEqual({
      state: 'working',
      word: 'done',
      reason: 'the list is checked first',
      job: {
        version: 1, id: RUN_ID, itemId: 'pr-7', botId: 'factory-fix', runId: RUN_ID, questionId: 'q-1', mode: 'update',
        workFolder: '/factory/trees/001', baseCommit: HEAD, expectedHead: HEAD, pullRequest: 7, text: 'the list is checked first', step: null, result: null,
      },
    });
  });

  it.each(['no-change', 'flaky', 'blocked', 'gave-up', 'red-base', 'rejected'])('hands the item to a person after %s', (word) => {
    expect(ending(answer(`FACTORY-RESULT: ${word}: because`))).toEqual({ state: 'failed', word, reason: `because\n${NO_REVIEW}` });
  });

  it.each<[string | null, string]>([
    ['I fixed it.', 'no-result-line'], [null, 'no-result-line'], ['FACTORY-RESULT: fixed: yes', 'unknown-result-word'],
  ])('leaves the next attempt open after the answer %j', (text, word) => {
    expect(ending(answer(text))).toEqual({ state: 'review', word, reason: '' });
  });

  it.each<[PublishResult, string, string]>([
    ['published', 'review', 'published'],
    ['nothing-to-publish', 'failed', 'no-change'],
    ['head-moved', 'failed', 'person-pushed'],
    ['not-approved', 'failed', 'not-approved'],
    ['refused:test-deleted', 'failed', 'refused:test-deleted'],
    ['refused:pull-request-closed', 'failed', 'refused:pull-request-closed'],
  ])('turns the job result %s into %s, %s', (jobResult, state, word) => {
    expect(ending({ kind: 'job', jobResult })).toEqual({ state, word, reason: state === 'failed' ? NO_REVIEW : '' });
  });

  it.each(['work-commit-missing', 'work-commit-unrelated', 'work-commit-instructions', 'work-commit-unsupported'])('ends the item when its commit is refused as %s', (reason) => {
    expect(ending({ kind: 'run-failed', runId: null, reason })).toEqual({ state: 'failed', word: reason, reason: NO_REVIEW });
  });

  it.each(['timeout', 'claim-recovered', 'worktree-refused'])('leaves the next attempt open after a run that failed with %s', (reason) => {
    expect(ending({ kind: 'run-failed', runId: null, reason })).toEqual({ state: 'review', word: reason, reason: '' });
  });

  it.each<[Event, string, string, string]>([
    [{ kind: 'question' }, 'waiting', 'question', ''],
    [{ kind: 'question-expired' }, 'failed', 'question-expired', NO_REVIEW],
    [{ kind: 'pull-request-merged' }, 'done', 'merged', ''],
    [{ kind: 'pull-request-closed' }, 'failed', 'pull-request-closed', ''],
  ])('ends %j as %s, %s', (event, state, word, reason) => {
    expect(ending(event)).toEqual({ state, word, reason });
  });

  it('says nothing about a missing review when the head was reviewed', () => {
    const reviewed = fixContext({ items: [working], reviews: [reviewOf([BLOCKER])] });

    expect(ending(answer('FACTORY-RESULT: gave-up: too hard'), reviewed)).toEqual({ state: 'failed', word: 'gave-up', reason: 'too hard' });
  });
});

// ───────────────────────────────────────────────────────────────────
// CYCLE
// ───────────────────────────────────────────────────────────────────

const fakes: FakeGithub[] = [];

afterEach(async () => {
  for (const fake of fakes.splice(0)) await fake.close();
  cleanupTemp();
});

interface FixFactory {
  world: FactoryWorld;
  github: FakeGithub;
  head: string;
  cycle(overrides?: Partial<FeederInput>): ReturnType<typeof runCycle>;
  item(): WorkItem;
  /** The requests that wait for a run. */
  inbox(): Array<{ workCommit?: string }>;
}

/** A provider that is away, so the request stays in the queue. */
const AWAY: RunOutcome = { kind: 'failed', reason: 'provider-unavailable', class: 'environment', runId: 'run-away', recordPath: null, recursionGuard: false };

/** A factory whose one open pull request has a failed check. */
async function fixFactory(fields: Partial<WorkItem> = {}): Promise<FixFactory> {
  const world = makeFactoryWorld({ bots: { 'factory-fix': { rule: 'fix', stops: ['protected-path'] } } }, { bots: true });
  const { paths, profile, identity } = world.loaded;
  const { clone } = profile;
  const definition = readFileSync(join(clone, 'bots', 'factory-ticket', 'BOT.md'), 'utf8')
    .replace('id: factory-ticket', 'id: factory-fix').replace('isolation: shared', 'isolation: worktree');
  const base = commitToBase(world, { 'bots/factory-fix/BOT.md': definition });
  approveWorldBots(world);
  writeFiles(clone, { 'src/feature.ts': 'export const feature = 1;\n' });
  worldGit(world, clone, 'add', '-A');
  const head = worldGit(world, clone, 'commit-tree', '-p', base, '-m', 'feat: feature', worldGit(world, clone, 'write-tree'));
  worldGit(world, clone, 'reset', '-q', '--hard', base);
  worldGit(world, clone, 'push', '-q', world.remote, `${head}:refs/pull/7/head`);

  const github = await startFakeGithub({ appId: WORLD_APP.appId, installationId: WORLD_APP.installationId, publicKey: world.publicKey });
  fakes.push(github);
  github.checkRuns.push(
    { repository: WORLD_IDENTITY, commit: base, name: 'test', status: 'completed', conclusion: 'success' },
    { repository: WORLD_IDENTITY, commit: head, name: 'test', status: 'completed', conclusion: 'failure', summary: '1 test failed' },
  );
  github.pulls.push({ repository: WORLD_IDENTITY, head: 'factory/x', base: 'main', title: 'Add a feature', number: 7, headSha: head });
  writeItem(world, pullItem({ headCommit: head, ...fields }));

  const input: FeederInput = {
    checkout: clone, env: world.env, ancestors: [], vault: worldVault(world), githubApiBase: github.apiBase, fetchUrl: world.remote,
    skilledTree: world.skilledTree, installer: { agentsDir: join(world.env.HOME as string, 'agents') }, runBot: async () => AWAY,
  };
  const { inbox } = identityStatePaths(paths.botsState, identity).requests;
  const read = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T;
  return {
    world,
    github,
    head,
    cycle: (overrides = {}) => runCycle({ ...input, ...overrides }),
    item: () => read(join(paths.items, 'pr-7.json')),
    inbox: () => (existsSync(inbox) ? readdirSync(inbox).filter((name) => name.endsWith('.json')).map((name) => read(join(inbox, name))) : []),
  };
}

const stopAt = (point: string) => (name: string): void => {
  if (name === point) throw new Error('stopped here');
};

describe('count', () => {
  it.each([
    [0, 'after-claim'], [0, 'after-handover'], [1, 'after-claim'],
  ] as const)('goes up once from %i with the claim, and an end at %s leaves one request', async (before, point) => {
    const { cycle, item, inbox, head, world } = await fixFactory({ fixAttempts: before });

    await expect(cycle({ checkpoint: stopAt(point) })).rejects.toThrow('stopped here');
    expect(item()).toMatchObject({ state: 'working', attempt: 1, fixAttempts: before + 1, claim: { botId: 'factory-fix', workCommit: head } });
    expect(inbox()).toEqual([]);

    expect(await cycle()).toMatchObject({ ok: true, value: { word: 'request-pending' } });
    expect(item()).toMatchObject({ state: 'working', attempt: 1, fixAttempts: before + 1 });
    expect(inbox()).toMatchObject([{ workCommit: head }]);
    expect(readFileSync(join(world.loaded.paths.jobInput, 'failed-check-1.txt'), 'utf8')).toContain('1 test failed');
  });

  it('starts no third repair and tells the pull request once', async () => {
    const { cycle, item, inbox, github, head } = await fixFactory({ fixAttempts: 2 });

    await cycle();
    await cycle();

    expect(item()).toMatchObject({ state: 'failed', fixAttempts: 2, lastEnding: { word: 'fix-attempts-spent', tracker: 'written' } });
    expect(inbox()).toEqual([]);
    expect(github.comments.map(({ body }) => body)).toEqual([expect.stringContaining(`The last head ${head.slice(0, 7)} has no review.`)]);
  });

  it('spends nothing on a claim that is given back before its run', async () => {
    const { cycle, item, inbox, world } = await fixFactory();
    // The list still shows the old head, and only the fetch sees what a person pushed.
    const theirs = worldGit(world, world.remote, 'commit-tree', '-p', 'refs/pull/7/head', '-m', 'feat: by a person', 'refs/pull/7/head^{tree}');
    worldGit(world, world.remote, 'update-ref', 'refs/pull/7/head', theirs);

    expect(await cycle()).toEqual({ ok: true, value: { word: 'nothing-to-do', detail: 'pr-7: person-pushed' } });

    expect(item()).toMatchObject({ state: 'review', attempt: 1, fixAttempts: 0, claim: null });
    expect(inbox()).toEqual([]);
  });
});

describe('clean clone', () => {
  it('has lost a file planted in an ignored folder before the run, which starts from the runtime tree', async () => {
    const { cycle, world, head } = await fixFactory();
    const { clone } = world.loaded.profile;
    const planted = join(clone, 'node_modules', 'evil', 'index.js');
    writeFiles(clone, { 'node_modules/evil/index.js': 'module.exports = 1;\n' });
    const seen: Array<{ input: RunBotInput; isPlanted: boolean }> = [];

    await cycle({ runBot: async (input) => {
      seen.push({ input, isPlanted: existsSync(planted) });
      return AWAY;
    } });

    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatchObject({ isPlanted: false, input: { skilledTree: world.skilledTree, request: { workCommit: head }, env: { SPECKIT_WORKTREE_BASE: world.loaded.paths.trees } } });
  });
});
