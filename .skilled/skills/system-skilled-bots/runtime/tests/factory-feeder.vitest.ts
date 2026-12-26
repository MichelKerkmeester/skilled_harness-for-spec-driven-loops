// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Feeder Tests
// ───────────────────────────────────────────────────────────────────
//
// When a ticket starts a run, what the bot is told and how each end of a run
// is recorded. The ticket rule cases read no disk: trackers and records are
// plain objects. The cycle cases work in a temporary repository against
// loopback fakes of ClickUp and GitHub, and no real account is reached.

import { spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { parkedDigest } from '../factory/clone-prep.js';
import { runCycle } from '../factory/feeder.js';
import { factoryRunEnv } from '../factory/host-check.js';
import { approveProfile } from '../factory/person-verbs.js';
import { parseBotJob, parsePublishJob, planDigest } from '../factory/records.js';
import { ticketRule } from '../factory/rules/ticket.js';
import { clipText } from '../factory/tracker.js';
import { answerItem, takeBackAnswer } from '../lib/answer.js';
import { needsYouExpiry, writeNeedsYouItem } from '../lib/needs-you.js';
import { claimRequest, enqueueRequest, queueFolders, reasonFile } from '../lib/request-queue.js';
import { buildRequest } from '../lib/request-record.js';
import { identityStatePaths, setHostRole, writeStateFile } from '../lib/state-root.js';
import { runTokenFile } from '../lib/github-app.js';
import { readRunRecord, writeRunRecord } from '../lib/run-record.js';
import { setSwitch } from '../lib/switches.js';
import { cleanupTemp, REAL_CHECKOUT, tempDir } from './support.js';
import {
  approveWorldBots, commitToBase, makeFactoryWorld, moveRemoteBase, stubRuns, WORLD_APP, WORLD_CLICKUP_TOKEN, WORLD_IDENTITY, WORLD_TRACKERS, worldGit, worldRunBot,
  worldSecrets, worldVault, writeFiles, writeItem, writeJob, writeSharedRun,
} from './support/factory-support.js';
import { startFakeClickup } from './support/fake-clickup.js';
import { startFakeGithub } from './support/fake-github.js';

import type { FeederInput, Heartbeat } from '../factory/feeder.js';
import type { FactoryProfile, TrackerProfile } from '../factory/profile.js';
import type { LastEnding, PublishJob, PublishResult, ReviewRecord, WorkItem } from '../factory/records.js';
import type { FactoryRule, Proposal, RuleContext, RuleResult } from '../factory/rules/ticket.js';
import type { Ticket, TicketComment, TrackerAdapter } from '../factory/tracker.js';
import type { NeedsYouItem } from '../lib/needs-you.js';
import type { QuarantineReason } from '../lib/request-queue.js';
import type { RunBotInput, RunOutcome } from '../lib/runner.js';
import type { FactoryWorld } from './support/factory-support.js';
import type { FakeClickup } from './support/fake-clickup.js';
import type { FakeGithub } from './support/fake-github.js';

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

  it('passes on that a tracker token belongs to an allowed author', async () => {
    const refusing = { ...tracker(), listTriggered: async () => ({ ok: false as const, reason: 'tracker-token-is-author' }) };

    expect(await onlyProposal({ trackers: [refusing] })).toEqual({ kind: 'skip', itemId: null, reason: 'tracker-token-is-author' });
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

// ───────────────────────────────────────────────────────────────────
// 3. CYCLE FIXTURES
// ───────────────────────────────────────────────────────────────────

const NOW = new Date('2026-12-22T12:00:00.000Z');
const later = (hours: number) => () => new Date(NOW.getTime() + hours * 3_600_000);
const DRIVER = resolve(import.meta.dirname, 'support', 'factory-feeder-driver.cjs');
const PROGRAM = resolve(import.meta.dirname, '..', '..', 'scripts', 'factory.cjs');

const fakes: Array<{ close(): Promise<void> }> = [];

afterEach(async () => {
  for (const fake of fakes.splice(0)) await fake.close();
  cleanupTemp();
});

/** One factory with one ticket in the trigger state, whose base branch has a green check. */
interface Factory {
  world: FactoryWorld;
  github: FakeGithub;
  clickup: FakeClickup;
  itemId: string;
  input: FeederInput;
  cycle(overrides?: Partial<FeederInput>): ReturnType<typeof runCycle>;
}

/** A provider that is away: the run ends at once and its request goes on waiting. */
const OUTAGE: RunOutcome = { kind: 'failed', reason: 'provider-unavailable', class: 'environment', runId: 'run-away', recordPath: null, recursionGuard: false };

async function factory(options: { tracker?: TrackerProfile['kind']; profile?: Record<string, unknown>; title?: string; body?: string } = {}): Promise<Factory> {
  const { tracker: kind = 'github', profile, title = 'Add a feature', body = 'Do the thing.' } = options;
  // The parser takes a GitHub tracker without this key and refuses the null of a parsed one.
  const { tokenSecret, ...entry } = WORLD_TRACKERS[kind];
  const trackers = [tokenSecret === null ? entry : { ...entry, tokenSecret }];
  const world = makeFactoryWorld({ trackers, ...profile }, { bots: true, tracker: kind });
  const github = await startFakeGithub({ appId: WORLD_APP.appId, installationId: WORLD_APP.installationId, publicKey: world.publicKey });
  const clickup = await startFakeClickup({ token: WORLD_CLICKUP_TOKEN });
  fakes.push(github, clickup);
  github.permissions.set('maintainer', 'write');
  github.checkRuns.push({ repository: WORLD_IDENTITY, commit: world.base, name: 'ci', status: 'completed', conclusion: 'success' });
  if (kind === 'clickup') clickup.addTask({ id: '86abc', listId: WORLD_TRACKERS.clickup.scope, status: 'ready', name: title, markdown: body });
  else addIssue(github, 12, title, body);
  const input: FeederInput = {
    checkout: world.loaded.profile.clone,
    env: world.env,
    clock: () => NOW,
    ancestors: [],
    vault: worldVault(world),
    githubApiBase: github.apiBase,
    clickupApiBase: clickup.apiBase,
    fetchUrl: world.remote,
    skilledTree: world.skilledTree,
    installer: { agentsDir: join(world.env.HOME as string, 'agents') },
    // So a case that is not about a run sees what the feeder left in the queue.
    runBot: async () => OUTAGE,
  };
  return { world, github, clickup, itemId: kind === 'clickup' ? 'clickup-86abc' : 'github-12', input, cycle: (overrides = {}) => runCycle({ ...input, ...overrides }) };
}

function addIssue(github: FakeGithub, number: number, title = `Issue ${number}`, body = 'Do it.', author = 'maintainer', labeler = 'maintainer'): void {
  github.issues.push({ repository: WORLD_IDENTITY, number, title, body, author, labels: ['ready'] });
  github.labelEvents.push({ repository: WORLD_IDENTITY, issue: number, event: 'labeled', label: 'ready', actor: labeler, at: AT });
}

const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T;
const itemOf = ({ world }: Factory, id: string): WorkItem => readJson(join(world.loaded.paths.items, `${id}.json`));
const skipsOf = ({ world }: Factory): Heartbeat['skips'] => readJson<Heartbeat>(world.loaded.paths.heartbeat).skips;
const queueOf = ({ world }: Factory) => identityStatePaths(world.loaded.paths.botsState, world.loaded.identity).requests;
const listed = (folder: string): string[] => (existsSync(folder) ? readdirSync(folder).filter((name) => name.endsWith('.json')) : []);
const inboxOf = (made: Factory): string[] => listed(queueOf(made).inbox);
const startsOf = ({ world }: Factory): unknown[] => {
  const file = join(world.loaded.paths.days, '2026-12-22.json');
  return existsSync(file) ? readJson<{ starts: unknown[] }>(file).starts : [];
};

/** How many starts every day file counts together. */
const startsOfAll = ({ world: { loaded: { paths } } }: Factory): number =>
  listed(paths.days).reduce((sum, name) => sum + readJson<{ starts: unknown[] }>(join(paths.days, name)).starts.length, 0);

/** Leave an edit in the clone, as a parked run does. It is gone after any reset. */
function leaveEdit({ world }: Factory): () => boolean {
  writeFiles(world.loaded.profile.clone, { 'src/parked.ts': 'export const parked = 1;\n' });
  return () => existsSync(join(world.loaded.profile.clone, 'src', 'parked.ts'));
}

function askQuestion({ world }: Factory, fields: Partial<NeedsYouItem> = {}): NeedsYouItem {
  const question: NeedsYouItem = {
    id: 'run-q', runId: 'run-q', botId: 'factory-ticket', identity: world.loaded.identity,
    question: 'Plan 001 is ready. Do you approve it?', options: ['approve', 'change', 'reject'],
    createdAt: NOW.toISOString(), expiresAt: needsYouExpiry(NOW, 7), evidence: [], prompt: 'STUB', specFolder: null, answer: null, resumeRequestId: null,
    ...fields,
  };
  const written = writeNeedsYouItem(world.loaded.paths.botsState, question);
  if (!written.ok) throw new Error(written.reason);
  return question;
}

/** An item whose run parked with a question and an edit in the clone. */
function parkItem(made: Factory, fields: Partial<WorkItem> = {}): () => boolean {
  const isKept = leaveEdit(made);
  writeStateFile(made.world.loaded.paths.currentJob, {
    version: 1, itemId: 'github-7', kind: 'ticket', attempt: 1, requestKey: 'github-7:1', packetNumber: null, packetPath: null,
    base: 'main', baseCommit: made.world.base, workCommit: null, commands: { test: 'npm test' }, inputs: [], limits: {},
  });
  const digest = parkedDigest({ loaded: made.world.loaded, env: made.world.env });
  if (!digest.ok) throw new Error(digest.reason);
  writeItem(made.world, { id: 'github-7', state: 'waiting', runId: 'run-q', questionId: 'run-q', parkedDigest: digest.value, lastEnding: ending('question'), ...fields });
  return isKept;
}

function answer({ world }: Factory, text = 'approve', hold?: number): void {
  const { profile, paths } = world.loaded;
  const stored = answerItem({ checkoutRoot: profile.clone, itemId: 'run-q', text, surface: 'terminal', actor: 'person', env: factoryRunEnv(world.loaded, world.env), now: NOW, ...(hold === undefined ? {} : { hold }) });
  if (!stored.ok) throw new Error(`${stored.reason} in ${paths.botsState}`);
}

function takeBack({ world }: Factory): void {
  const taken = takeBackAnswer({ checkoutRoot: world.loaded.profile.clone, itemId: 'run-q', surface: 'terminal', actor: 'person', env: factoryRunEnv(world.loaded, world.env), now: NOW });
  expect(taken).toMatchObject({ ok: true, value: { result: 'reopened' } });
}

/** A rule that wants one run on a pull request of its own. */
const reviewRule: FactoryRule = {
  kind: 'review',
  propose: async () => [{
    kind: 'start', itemId: 'pr-5', botId: 'factory-review', requestKey: 'pr-5:1', prompt: 'Review.', inputs: { 'diff.txt': 'a diff' },
    item: { kind: 'pull-request', source: 'github-1', title: 'Change', url: null },
  }],
  onResult: () => ({ state: 'review', word: 'clear', reason: '' }),
};

function openPull(github: FakeGithub, number: number): void {
  github.pulls.push({ repository: WORLD_IDENTITY, head: `factory/${number}`, base: 'main', title: 'Change', number });
}

// ───────────────────────────────────────────────────────────────────
// 4. START
// ───────────────────────────────────────────────────────────────────

describe('cycle start', () => {
  it.each(['clickup', 'github'] as const)('claims a %s ticket once, however often it is seen', async (tracker) => {
    const made = await factory({ tracker });
    const { paths, profile, identity } = made.world.loaded;

    expect(await made.cycle()).toMatchObject({ ok: true, value: { word: 'request-pending' } });
    expect(await made.cycle()).toMatchObject({ ok: true, value: { word: 'request-pending' } });

    const item = itemOf(made, made.itemId);
    expect(item).toMatchObject({
      state: 'working', attempt: 1, title: 'Add a feature', claim: { botId: 'factory-ticket', workCommit: null },
      packetNumber: '001', packetPath: `specs/factory/001-tickets/001-${made.itemId}`,
    });
    expect(inboxOf(made)).toEqual([`${item.requestId}.json`]);
    expect(readJson(join(queueOf(made).inbox, `${item.requestId}.json`))).toMatchObject({
      source: 'factory', idempotencyKey: `${made.itemId}:1`, target: { identity, path: profile.clone }, prompt: expect.stringContaining('Do the thing.'),
    });
    expect(startsOf(made)).toEqual([{ itemId: made.itemId, requestId: item.requestId, at: NOW.toISOString() }]);
    expect(readJson<Heartbeat>(paths.heartbeat)).toMatchObject({ version: 1, cycle: 2, step: 'idle', time: NOW.toISOString() });
  });

  it('gives the bot a job file without ticket text and without the commands the profile lacks', async () => {
    const made = await factory({ title: 'Secretive title', body: 'Peculiar body', profile: { protectedPaths: ['deploy/'] } });
    await made.cycle();

    const text = readFileSync(made.world.loaded.paths.currentJob, 'utf8');
    expect(parseBotJob(JSON.parse(text))).toMatchObject({
      ok: true, value: { itemId: 'github-12', attempt: 1, requestKey: 'github-12:1', base: 'main', baseCommit: made.world.base, workCommit: null, commands: { test: 'npm test' }, inputs: [], allowedPaths: ['src/'],
        protectedPaths: expect.arrayContaining(['AGENTS.md', '.github/', 'deploy/']) },
    });
    expect(text).not.toMatch(/secretive|peculiar/i);
  });

  it('numbers a packet past the ones at the base and the ones of other items', async () => {
    const made = await factory();
    made.github.checkRuns.push({ repository: WORLD_IDENTITY, commit: moveRemoteBase(made.world, { 'specs/factory/001-tickets/004-old/spec.md': '# Old\n' }), name: 'ci', status: 'completed', conclusion: 'success' });
    writeItem(made.world, { id: 'github-3', state: 'failed', claim: null, packetNumber: '006', packetPath: 'specs/factory/001-tickets/006-github-3' });
    await made.cycle();

    expect(itemOf(made, 'github-12').packetPath).toBe('specs/factory/001-tickets/007-github-12');
  });

  it.each([
    ['a ClickUp creator outside the list', 'clickup', ({ clickup }: Factory) => { clickup.tasks[0]!.creatorId = 2002; }],
    ['a GitHub author with read access', 'github', ({ github }: Factory) => { github.permissions.set('maintainer', 'read'); }],
    ['a labeler with read access', 'github', ({ github }: Factory) => {
      github.permissions.set('reader', 'read');
      github.labelEvents[0]!.actor = 'reader';
    }],
  ] as const)('starts nothing for %s', async (_name, tracker, change) => {
    const made = await factory({ tracker });
    change(made);

    expect(await made.cycle()).toEqual({ ok: true, value: { word: 'nothing-to-do' } });
    expect(skipsOf(made)).toEqual([{ itemId: made.itemId, reason: 'author-not-allowed' }]);
    expect(listed(made.world.loaded.paths.items)).toEqual([]);
  });

  it('gives a ticket that a person put back attempt 2, a new request and the last ending in its prompt', async () => {
    const huge = 'x'.repeat(100_000);
    const made = await factory({ title: huge, body: huge });
    writeItem(made.world, {
      state: 'waiting', claim: null, requestId: 'rq-old', questionId: 'run-q', pullRequest: 5, branch: 'factory/5', headCommit: COMMIT, lastEnding: ending('blocked', { reason: 'needs an account' }),
    });
    await made.cycle();

    const item = itemOf(made, 'github-12');
    expect(item).toMatchObject({ state: 'working', attempt: 2, questionId: null, runId: null, pullRequest: null, branch: null, headCommit: null });
    const { idempotencyKey, prompt } = readJson<{ idempotencyKey: string; prompt: string }>(join(queueOf(made).inbox, `${item.requestId}.json`));
    expect(idempotencyKey).toBe('github-12:2');
    expect(prompt).toContain('Last attempt: blocked: needs an account');
    expect(prompt.length).toBeLessThan(12_000);
  });

  it('gives a ticket back that left the trigger state after the claim', async () => {
    const made = await factory();
    const { itemId, github } = made;

    const end = await made.cycle({ checkpoint: (name) => { if (name === 'after-claim') github.issues[0]!.labels = []; } });

    expect(end).toEqual({ ok: true, value: { word: 'nothing-to-do', detail: `${itemId}: ticket-moved` } });
    expect(itemOf(made, itemId)).toMatchObject({ state: 'queued', attempt: 1, claim: null });
    expect(inboxOf(made)).toEqual([]);
  });

  it('stops as approval-needed when the base brings another definition', async () => {
    const made = await factory();
    const file = join(made.world.loaded.profile.clone, 'bots', 'factory-ticket', 'BOT.md');
    moveRemoteBase(made.world, { 'bots/factory-ticket/BOT.md': `${readFileSync(file, 'utf8')}One more line.\n` });

    expect(await made.cycle()).toMatchObject({ ok: false, reason: 'approval-needed', detail: expect.stringContaining('approve factory-ticket') });
    expect(itemOf(made, 'github-12')).toMatchObject({ state: 'working', attempt: 1, requestId: null });
    expect(inboxOf(made)).toEqual([]);
  });

  it('ends a design check as fork-head and fetches, prepares and pictures nothing of the fork', async () => {
    const { clickup: tracker } = WORLD_TRACKERS;
    const made = await factory({
      tracker: 'clickup',
      profile: {
        trackers: [{ ...tracker, parity: { tag: 'design', state: 'check' } }], bots: { 'factory-parity': { rule: 'parity' } },
        commands: { test: 'npm test', setup: 'mkdir node_modules' }, design: { tokenSecret: 'figma-token', fileKeys: ['APP'], preview: 'node server.mjs {port}' },
      },
    });
    const { world, github, clickup } = made;
    const { clone } = world.loaded.profile;
    const definition = readFileSync(join(clone, 'bots/factory-ticket/BOT.md'), 'utf8').replace('id: factory-ticket', 'id: factory-parity').replace('isolation: shared', 'isolation: worktree');
    const base = commitToBase(world, { 'bots/factory-parity/BOT.md': definition, '.gitignore': 'node_modules\n' });
    approveWorldBots(world);
    github.checkRuns.push({ repository: WORLD_IDENTITY, commit: base, name: 'ci', status: 'completed', conclusion: 'success' });
    Object.assign(clickup.tasks[0]!, { status: 'check', tags: ['design'], markdown: 'https://www.figma.com/design/APP/App?node-id=1-0' });
    // The head lies on the remote under the number of the pull request, as GitHub keeps it, and never in the clone.
    const fork = tempDir('factory-fork-');
    worldGit(world, fork, 'clone', '-q', world.remote, '.');
    writeFiles(fork, { 'src/fork.ts': 'export const fork = 1;\n' });
    worldGit(world, fork, 'add', '-A');
    worldGit(world, fork, 'commit', '-q', '-m', 'feat: from a fork');
    worldGit(world, fork, 'push', '-q', 'origin', 'HEAD:refs/pull/7/head');
    const head = worldGit(world, fork, 'rev-parse', 'HEAD');
    github.pulls.push({ repository: WORLD_IDENTITY, head: 'CU-86abc', headRepository: 'eve/widgets', base: 'main', title: 'Checkout', number: 7, headSha: head });
    const captured: string[] = [];

    await made.cycle({ capture: async ({ commit }) => { captured.push(commit); return { ok: false, reason: 'preview-failed' }; } });

    expect(itemOf(made, 'parity-86abc')).toMatchObject({ state: 'failed', claim: null, parity: { startCommit: null }, lastEnding: { word: 'fork-head', tracker: 'written' } });
    expect(clickup.comments.at(-1)?.text).toContain('comes from a fork');
    expect(spawnSync('git', ['-C', clone, 'cat-file', '-e', head], { env: world.env }).status).not.toBe(0);
    expect(existsSync(world.loaded.paths.packages)).toBe(false);
    expect({ captured, inbox: inboxOf(made) }).toEqual({ captured: [], inbox: [] });
  });

  it('goes on by itself once the base is repaired that a host check refused', async () => {
    const made = await factory();
    const path = 'bots/factory-ticket/BOT.md';
    const good = readFileSync(join(made.world.loaded.profile.clone, path), 'utf8');
    const refused = { ok: false, reason: 'run-limit-too-high' };
    moveRemoteBase(made.world, { [path]: good.replace('timeoutSeconds: 3600', 'timeoutSeconds: 90000') });

    expect(await made.cycle()).toMatchObject(refused);
    expect(await made.cycle()).toMatchObject(refused);
    expect(itemOf(made, 'github-12')).toMatchObject({ state: 'working', attempt: 1, requestId: null });

    moveRemoteBase(made.world, { [path]: good });
    expect(await made.cycle()).toMatchObject({ ok: true, value: { word: 'request-pending' } });
    expect(itemOf(made, 'github-12').attempt).toBe(1);
    expect(inboxOf(made)).toHaveLength(1);
  });

  it('does not reset parked work to leave a base that the host check refuses', async () => {
    const made = await factory();
    commitToBase(made.world, { 'bots/config.json': '{"needsYou": {"expiryDays": 3}}\n' });
    askQuestion(made);
    const isKept = parkItem(made);
    moveRemoteBase(made.world, { 'bots/config.json': '{}\n' });

    expect(await made.cycle()).toMatchObject({ ok: false, reason: 'question-days-mismatch' });
    expect(isKept()).toBe(true);
    expect(itemOf(made, 'github-7')).toMatchObject({ state: 'waiting', questionId: 'run-q' });
  });

  it('runs no setup command and no bot on merged settings that nobody approved, and starts after a yes', async () => {
    const mark = join(tempDir('factory-mark-'), 'ran');
    const made = await factory({ profile: { commands: { setup: `echo first >> '${mark}'`, test: 'npm test' } } });
    const { world, github } = made;
    const { paths, profile: { clone } } = world.loaded;
    const settings = readJson<Record<string, unknown>>(paths.profile);
    const isGreen = (commit: string): void => { github.checkRuns.push({ repository: WORLD_IDENTITY, commit, name: 'ci', status: 'completed', conclusion: 'success' }); };
    const approve = () => approveProfile({ checkout: clone, env: world.env, ask: async () => 'yes' });
    isGreen(commitToBase(world, { 'bots/factory.json': JSON.stringify(settings) }));
    rmSync(paths.profile);
    expect(await approve()).toMatchObject({ ok: true });
    isGreen(moveRemoteBase(world, { 'bots/factory.json': JSON.stringify({ ...settings, commands: { setup: `echo merged >> '${mark}'`, test: 'npm test' } }) }));

    expect(await made.cycle()).toMatchObject({ ok: false, reason: 'profile-unapproved' });
    expect(existsSync(mark)).toBe(false);
    expect(inboxOf(made)).toEqual([]);
    expect(startsOf(made)).toEqual([]);

    expect(await approve()).toMatchObject({ ok: true });
    expect(await made.cycle()).toMatchObject({ ok: true, value: { word: 'request-pending' } });
    expect(readFileSync(mark, 'utf8')).toBe('merged\n');
    expect(startsOf(made)).toHaveLength(1);
  });

  it('keeps the claim and adds no attempt when the host fails', async () => {
    const mark = join(makeFactoryWorld().loaded.paths.root, 'ready');
    const made = await factory({ profile: { commands: { setup: `test -f '${mark}'`, test: 'npm test' } } });

    expect(await made.cycle()).toMatchObject({ ok: false, reason: 'setup-failed' });
    expect(itemOf(made, 'github-12')).toMatchObject({ state: 'working', attempt: 1, requestId: null });
    writeFileSync(mark, '');
    expect(await made.cycle()).toMatchObject({ ok: true, value: { word: 'request-pending' } });
    expect(itemOf(made, 'github-12').attempt).toBe(1);
    expect(startsOf(made)).toHaveLength(1);
  });

  it.each(['after-claim', 'after-prepare', 'after-handover', 'after-enqueue'] as const)('goes on after an end at %s with one attempt and one request', async (point) => {
    const made = await factory();
    const checkpoint = (name: string): void => { if (name === point) throw new Error('stopped here'); };

    await expect(made.cycle({ checkpoint })).rejects.toThrow('stopped here');
    expect(await made.cycle()).toMatchObject({ ok: true, value: { word: 'request-pending' } });

    const item = itemOf(made, 'github-12');
    expect(item).toMatchObject({ state: 'working', attempt: 1 });
    expect(inboxOf(made)).toEqual([`${item.requestId}.json`]);
    expect(startsOf(made)).toHaveLength(1);
  });

  it('goes on after a killed process, through the driver, with one run', async () => {
    const made = await factory({ body: 'STUB:last=FACTORY-RESULT: blocked: needs an account' });
    const { world, github } = made;
    // Loopback fakes live in this process, so the child runs beside it and may not block it.
    const run = (killAt?: string) => new Promise<{ signal: string | null; output: string }>((settle) => {
      const plan = { module: 'factory/feeder.ts', call: 'runCycle', world, secrets: worldSecrets(world), input: { githubApiBase: github.apiBase }, now: NOW.toISOString(), killAt };
      const child = spawn(process.execPath, [DRIVER, JSON.stringify(plan)], { env: { PATH: process.env.PATH, HOME: world.env.HOME }, stdio: ['ignore', 'pipe', 'inherit'] });
      let output = '';
      child.stdout.on('data', (chunk: Buffer) => { output += chunk.toString(); });
      child.on('close', (_code, signal) => settle({ signal, output }));
    });

    expect(await run('after-enqueue')).toEqual({ signal: 'SIGKILL', output: '' });
    expect(JSON.parse((await run()).output)).toEqual({ ok: true, value: { word: 'blocked', detail: 'github-12' } });
    expect(itemOf(made, 'github-12')).toMatchObject({ state: 'waiting', attempt: 1, claim: null });
    expect(inboxOf(made)).toEqual([]);
    expect(stubRuns(world)).toHaveLength(1);
  });
});

// ───────────────────────────────────────────────────────────────────
// 5. HOLDS, CAPS AND FAILED QUERIES
// ───────────────────────────────────────────────────────────────────

describe('cycle hold', () => {
  const holds: ReadonlyArray<readonly [name: string, word: string, isGood: boolean, prepare: (made: Factory) => void]> = [
    ['an open question', 'question-open', true, (made) => { askQuestion(made); }],
    ['an answer that is not resumed', 'resume-pending', true, (made) => {
      askQuestion(made, { answer: { text: 'approve', answeredAt: NOW.toISOString(), by: 'person', scope: 'once', surface: 'terminal' } });
    }],
    ['a queued request', 'request-pending', true, (made) => {
      const { loaded } = made.world;
      const request = buildRequest({ workflowId: 'factory-ticket', source: 'factory', key: 'github-7:1', prompt: 'x', target: { identity: loaded.identity, path: loaded.profile.clone }, now: NOW });
      if (!request.ok) throw new Error(request.reason);
      enqueueRequest(loaded.paths.botsState, { ...request.value, notBefore: later(1)().toISOString() });
      writeItem(made.world, { id: 'github-7', requestId: request.value.id, runId: null });
    }],
    ['a claimed request that no item names', 'request-pending', true, (made) => { writeStateFile(join(queueOf(made).claimed, 'rq-1.json'), {}); }],
    ['a run the feeder did not start', 'run-outside-feeder', true, (made) => {
      const { leases } = identityStatePaths(made.world.loaded.paths.botsState, made.world.loaded.identity);
      writeStateFile(join(leases, 'one.lock'), { owner_pid: process.pid });
      writeStateFile(join(leases, 'one.lock.run.json'), { ownerPid: process.pid, seed: { botId: 'by-hand', runId: 'run-9' } });
    }],
    ['a job without a result', 'unpublished-work', false, (made) => {
      writeItem(made.world, { id: 'github-7' });
      writeJob(made.world, { itemId: 'github-7' });
    }],
    ['a question file that does not read', 'questions-unreadable', false, (made) => {
      writeFiles(identityStatePaths(made.world.loaded.paths.botsState, made.world.loaded.identity).needsYou, { 'run-q.json': '{' });
    }],
    ['an item file that does not read', 'item-unreadable', false, (made) => { writeFiles(made.world.loaded.paths.items, { 'github-7.json': '{' }); }],
    ['an item file that does not parse', 'item-unreadable', false, (made) => { writeFiles(made.world.loaded.paths.items, { 'github-7.json': '{"version":1}' }); }],
  ];

  it.each(holds)('starts nothing and resets nothing beside %s', async (_name, word, isGood, prepare) => {
    const made = await factory();
    prepare(made);
    const isKept = leaveEdit(made);

    const end = await made.cycle({ publish: async () => 'github-unavailable' });

    expect(end).toMatchObject(isGood ? { ok: true, value: { word } } : { ok: false, reason: word });
    if (word === 'unpublished-work') expect(end).toMatchObject({ detail: 'run-1: github-unavailable' });
    expect(isKept()).toBe(true);
    expect(existsSync(join(made.world.loaded.paths.items, 'github-12.json'))).toBe(false);
    expect(startsOf(made)).toEqual([]);
  });

  it('starts although a failed run left a notice', async () => {
    const made = await factory();
    askQuestion(made, { kind: 'failure-notice', question: 'The run failed.' });
    askQuestion(made, { id: 'run-f', runId: 'run-f', question: 'This bot failed 3 runs in a row. Enable it again?' });

    await made.cycle();
    expect(itemOf(made, 'github-12').state).toBe('working');
  });

  it('puts away a request that no item names and starts', async () => {
    const made = await factory();
    const { loaded } = made.world;
    const request = buildRequest({ workflowId: 'factory-ticket', source: 'factory', key: 'gone:1', prompt: 'x', target: { identity: loaded.identity, path: loaded.profile.clone }, now: NOW });
    if (!request.ok) throw new Error(request.reason);
    enqueueRequest(loaded.paths.botsState, request.value);

    await made.cycle();
    expect(listed(queueOf(made).quarantine)).toContain(`${request.value.id}.json`);
    expect(itemOf(made, 'github-12').state).toBe('working');
  });

  it('lets one of two cycles at once work', async () => {
    const made = await factory();
    const ends = await Promise.all([made.cycle(), made.cycle()]);

    expect(ends.filter((end) => !end.ok)).toMatchObject([{ reason: 'locked' }]);
    expect(itemOf(made, 'github-12').attempt).toBe(1);
  });

  it('stops at the day cap, and at a day file that does not read', async () => {
    const made = await factory({ profile: { limits: { runsPerDay: 1 } } });
    const file = join(made.world.loaded.paths.days, '2026-12-22.json');
    writeStateFile(file, { version: 1, date: '2026-12-22', starts: [{ itemId: 'github-1', requestId: 'rq-1', at: AT }] });
    expect(await made.cycle()).toMatchObject({ ok: true, value: { word: 'day-cap' } });

    for (const text of ['{', '{"starts":[null]}']) {
      writeFileSync(file, text);
      expect(await made.cycle()).toMatchObject({ ok: false, reason: 'day-unreadable' });
    }
    expect(listed(made.world.loaded.paths.items)).toEqual([]);
  });

  it('asks only for work on open pull requests at their cap', async () => {
    const made = await factory({ profile: { limits: { openPullRequests: 1 } } });
    openPull(made.github, 5);
    writeItem(made.world, { id: 'pr-5', kind: 'pull-request', state: 'review', claim: null, runId: null, pullRequest: 5 });

    expect(await made.cycle()).toEqual({ ok: true, value: { word: 'pull-request-cap' } });
    expect(existsSync(join(made.world.loaded.paths.items, 'github-12.json'))).toBe(false);
    await made.cycle({ rules: [reviewRule, ticketRule] });
    expect(itemOf(made, 'pr-5')).toMatchObject({ state: 'working', pullRequest: 5, packetPath: null });
    expect(readFileSync(join(made.world.loaded.paths.jobInput, 'diff.txt'), 'utf8')).toBe('a diff');
  });

  it('refuses a base branch that no check looked at', async () => {
    const made = await factory();
    made.github.checkRuns.length = 0;

    expect(await made.cycle()).toMatchObject({ ok: false, reason: 'no-ci' });
    expect(listed(made.world.loaded.paths.items)).toEqual([]);
  });

  it.each([
    ['the tracker', /\/issues$/, 'tracker-unknown'],
    ['the pull request list', /\/pulls$/, 'pull-requests-unknown'],
    ['the check read', /check-runs/, 'ci-unknown'],
  ] as const)('starts nothing when %s fails', async (_name, path, word) => {
    const made = await factory();
    made.github.failures.push({ path, answer: 500 });

    expect(await made.cycle()).toMatchObject({ ok: false, reason: word });
    expect(listed(made.world.loaded.paths.items)).toEqual([]);
  });

  it('stops at a ClickUp token that belongs to an allowed author', async () => {
    const made = await factory({ tracker: 'clickup', profile: { trackers: [{ ...WORLD_TRACKERS.clickup, allowedAuthors: ['1001', '9000'] }] } });

    expect(await made.cycle()).toMatchObject({ ok: false, reason: 'tracker-token-is-author' });
    expect(listed(made.world.loaded.paths.items)).toEqual([]);
  });

  it('refuses inside a bot run and below a coding CLI before it writes anything', async () => {
    const made = await factory();
    const { env, loaded } = made.world;

    expect(await made.cycle({ env: { ...env, AI_SESSION_CHILD: '1' } })).toEqual({ ok: false, reason: 'inside-bot-run' });
    expect(await made.cycle({ env: { ...env, SKILLED_BOT_RUN_ID: 'run-1' } })).toEqual({ ok: false, reason: 'inside-bot-run' });
    expect(await made.cycle({ ancestors: ['/usr/local/bin/codex exec'] })).toEqual({ ok: false, reason: 'inside-ai-session' });
    expect(existsSync(loaded.paths.heartbeat)).toBe(false);
  });
});

// ───────────────────────────────────────────────────────────────────
// 6. SWITCHES, QUESTIONS AND FOLLOW-UP
// ───────────────────────────────────────────────────────────────────

describe('cycle switches and questions', () => {
  it.each(['disabled', 'paused'] as const)('skips a %s bot, lets the next rule start and names the switch when none does', async (kind) => {
    const made = await factory();
    const { paths, identity } = made.world.loaded;
    setSwitch(paths.botsState, identity, 'factory-ticket', kind);

    expect(await made.cycle()).toMatchObject({ ok: false, reason: `bot-${kind}`, detail: expect.stringMatching(/SKILLED_BOTS_STATE_ROOT=.* (enable|resume) factory-ticket/) });
    expect(listed(paths.items)).toEqual([]);

    await made.cycle({ rules: [ticketRule, reviewRule] });
    expect(listed(paths.items)).toEqual(['pr-5.json']);
    expect(skipsOf(made)).toContainEqual({ itemId: 'github-12', reason: `bot-${kind}` });
  });

  it('takes up an answered question in the same files, without a new attempt and past the day cap', async () => {
    const made = await factory({ profile: { limits: { runsPerDay: 1 } } });
    writeStateFile(join(made.world.loaded.paths.days, '2026-12-22.json'), { version: 1, date: '2026-12-22', starts: [{ itemId: 'github-1', requestId: 'rq-1', at: AT }] });
    askQuestion(made);
    const isKept = parkItem(made);
    answer(made);

    expect(await made.cycle()).toMatchObject({ ok: true, value: { word: 'request-pending' } });
    const item = itemOf(made, 'github-7');
    expect(item).toMatchObject({ state: 'working', attempt: 1, questionId: 'run-q', claim: { botId: 'factory-ticket' } });
    expect(inboxOf(made)).toEqual([`${item.requestId}.json`]);
    expect(startsOf(made)).toHaveLength(2);
    expect(isKept()).toBe(true);
  });

  it('queues the resume of an answer whose process died before it did', async () => {
    const made = await factory();
    askQuestion(made, { answer: { text: 'approve', answeredAt: NOW.toISOString(), by: 'person', scope: 'once', surface: 'terminal' } });
    parkItem(made);

    await made.cycle();
    expect(inboxOf(made)).toEqual([`${itemOf(made, 'github-7').requestId}.json`]);
  });

  it('leaves an answered question of a paused bot waiting', async () => {
    const made = await factory();
    askQuestion(made);
    const isKept = parkItem(made);
    answer(made);
    setSwitch(made.world.loaded.paths.botsState, made.world.loaded.identity, 'factory-ticket', 'paused');

    expect(await made.cycle()).toMatchObject({ ok: false, reason: 'bot-paused' });
    expect(itemOf(made, 'github-7').state).toBe('waiting');
    expect(inboxOf(made)).toHaveLength(1);
    expect(isKept()).toBe(true);
  });

  it.each([
    ['a parked file changed', 'parked-changed', (made: Factory) => {
      answer(made);
      writeFiles(made.world.loaded.profile.clone, { 'src/parked.ts': 'export const parked = 2;\n' });
    }, NOW],
    ['its question expired', 'question-expired', () => {}, new Date('2026-12-30T12:00:00.000Z')],
  ] as const)('ends the item when %s and starts the next ticket', async (_name, word, change, at) => {
    const made = await factory();
    addIssue(made.github, 7);
    askQuestion(made);
    parkItem(made);
    change(made);

    await made.cycle({ clock: () => at });
    expect(itemOf(made, 'github-7')).toMatchObject({ state: 'failed', claim: null, lastEnding: { word, tracker: 'written' } });
    expect(made.github.issues.find(({ number }) => number === 7)?.labels).toEqual(['failed']);
    expect(made.github.comments.filter(({ issue }) => issue === 7)).toHaveLength(1);
    expect(itemOf(made, 'github-12').state).toBe('working');
    expect(inboxOf(made)).toEqual([`${itemOf(made, 'github-12').requestId}.json`]);
  });

  it('leaves an answer alone that can still be taken back, and resumes it once its hold is over', async () => {
    const made = await factory();
    askQuestion(made);
    const isKept = parkItem(made);
    answer(made, 'approve', 10);

    expect(await made.cycle()).toMatchObject({ ok: true, value: { word: 'resume-pending' } });
    expect(itemOf(made, 'github-7').state).toBe('waiting');
    expect(inboxOf(made)).toHaveLength(1);

    await made.cycle({ clock: () => new Date(NOW.getTime() + 10_000) });
    expect(itemOf(made, 'github-7')).toMatchObject({ state: 'working', attempt: 1 });
    expect(isKept()).toBe(true);
  });

  /** An item whose resume waits for its provider, beside a pull request that a person merged meanwhile. */
  async function deferredResume(): Promise<Factory> {
    const made = await factory();
    addIssue(made.github, 7);
    askQuestion(made);
    parkItem(made, { lastEnding: ending('question', { runId: 'run-q', tracker: 'pending' }) });
    await made.cycle();
    expect(commentsOn(made, 7)).toHaveLength(1);
    answer(made);
    await made.cycle();
    expect(itemOf(made, 'github-7').state).toBe('working');
    expect(labelsOf(made, 7)).toEqual(['working']);
    addIssue(made.github, 1);
    made.github.issues.at(-1)!.labels = ['review'];
    openPull(made.github, 31);
    Object.assign(made.github.pulls.at(-1)!, { state: 'closed', merged: true });
    writeItem(made.world, { id: 'github-1', state: 'review', claim: null, runId: 'run-31', pullRequest: 31, branch: 'factory/31', headCommit: COMMIT });
    return made;
  }

  it('waits again for an answer that was taken back between two cycles, and takes up the next one', async () => {
    const made = await deferredResume();
    takeBack(made);

    expect(await made.cycle()).toMatchObject({ ok: true, value: { word: 'question-open' } });
    expect(itemOf(made, 'github-7')).toMatchObject({ state: 'waiting', attempt: 1, requestId: null, claim: { botId: 'factory-ticket' }, lastEnding: { word: 'question', tracker: 'written' } });
    expect(labelsOf(made, 7)).toEqual(['waiting']);
    expect(commentsOn(made, 7)).toHaveLength(1);
    expect(itemOf(made, 'github-1')).toMatchObject({ state: 'done', lastEnding: { word: 'merged' } });

    answer(made, 'reject');
    await made.cycle({ runBot: async () => completed('FACTORY-RESULT: rejected: too big', 'run-2') });
    expect(itemOf(made, 'github-7')).toMatchObject({ state: 'failed', attempt: 1, lastEnding: { word: 'rejected' } });
  });

  it.each([
    ['expired', 'question-expired', () => {}, new Date('2026-12-30T12:00:00.000Z')],
    ['is gone', 'question-withdrawn', (made: Factory) => {
      rmSync(join(identityStatePaths(made.world.loaded.paths.botsState, made.world.loaded.identity).needsYou, 'run-q.json'));
    }, NOW],
  ] as const)('ends an item whose answer was taken back and whose question %s, and starts the next ticket', async (_name, word, change, at) => {
    const made = await deferredResume();
    takeBack(made);
    change(made);

    await made.cycle({ clock: () => at });
    expect(itemOf(made, 'github-7')).toMatchObject({ state: 'failed', claim: null, lastEnding: { word, tracker: 'written' } });
    expect(labelsOf(made, 7)).toEqual(['failed']);
    expect(commentsOn(made, 7)).toHaveLength(2);
    expect(itemOf(made, 'github-1').state).toBe('done');
    expect(itemOf(made, 'github-12').state).toBe('working');
  });

  it('neither ends nor resumes an item whose answer is taken back while its files are checked', async () => {
    const made = await factory();
    askQuestion(made);
    parkItem(made);
    answer(made);
    writeFiles(made.world.loaded.profile.clone, { 'src/parked.ts': 'export const parked = 2;\n' });
    let isTaken = false;
    const { agentsDir } = made.input.installer!;
    // The host check reads this first, so the answer goes after it was found and before the files are compared.
    const installer = { get agentsDir() {
      if (!isTaken && readJson<Heartbeat>(made.world.loaded.paths.heartbeat).step === 'questions') {
        isTaken = true;
        takeBack(made);
      }
      return agentsDir;
    } };

    expect(await made.cycle({ installer })).toMatchObject({ ok: true, value: { word: 'question-open' } });
    expect(isTaken).toBe(true);
    expect(itemOf(made, 'github-7')).toMatchObject({ state: 'waiting', attempt: 1, claim: { botId: 'factory-ticket' } });
    expect(startsOf(made)).toEqual([]);
  });

  it('repeats a tracker write until it lands, and holds that ticket until then', async () => {
    const made = await factory();
    writeItem(made.world, { state: 'failed', claim: null, lastEnding: ending('gave-up', { tracker: 'pending', runId: 'run-1' }) });
    made.github.failures.push({ method: 'POST', path: /\/labels/, answer: 500 });
    expect(await made.cycle()).toMatchObject({ ok: true, value: { word: 'nothing-to-do' } });
    expect(itemOf(made, 'github-12')).toMatchObject({ state: 'failed', attempt: 1, lastEnding: { tracker: 'pending' } });

    made.github.failures.length = 0;
    await made.cycle();
    expect(itemOf(made, 'github-12').lastEnding?.tracker).toBe('written');
    expect(made.github.issues[0]!.labels).toEqual(['failed']);
    expect(made.github.comments.map(({ body }) => body)).toEqual([expect.stringMatching(/gave-up[^]*Factory ref: github-12\/run-1$/)]);
  });

  it('follows a merge and a close, and makes one item for a published pull request', async () => {
    const made = await factory();
    made.github.issues.length = 0;
    addIssue(made.github, 1);
    addIssue(made.github, 2);
    for (const issue of made.github.issues) issue.labels = ['review'];
    for (const [number, isMerged] of [[31, true], [32, false]] as const) {
      openPull(made.github, number);
      Object.assign(made.github.pulls.at(-1)!, { state: 'closed', ...(isMerged ? { merged: true } : {}) });
      writeItem(made.world, { id: `github-${number - 30}`, state: 'review', claim: null, runId: `run-${number}`, pullRequest: number, branch: `factory/${number}`, headCommit: COMMIT });
    }
    writeJob(made.world, { id: 'run-31', runId: 'run-31', itemId: 'github-1', step: 'finished', result: 'published' });

    expect(await made.cycle()).toMatchObject({ ok: true, value: { word: 'nothing-to-do' } });
    expect(itemOf(made, 'github-1')).toMatchObject({ state: 'done', lastEnding: { word: 'merged', tracker: 'written' } });
    expect(itemOf(made, 'github-2')).toMatchObject({ state: 'failed', lastEnding: { word: 'pull-request-closed', tracker: 'written' } });
    expect(itemOf(made, 'pr-31')).toMatchObject({ source: 'github-1', state: 'done', pullRequest: 31, branch: 'factory/31', headCommit: COMMIT, fixAttempts: 0 });
    expect(made.github.issues.map(({ labels }) => labels)).toEqual([['done'], ['failed']]);
    expect(listed(made.world.loaded.paths.items)).toEqual(['github-1.json', 'github-2.json', 'pr-31.json']);
  });
});

// ───────────────────────────────────────────────────────────────────
// 7. RUNS AND ENDINGS
// ───────────────────────────────────────────────────────────────────

const completed = (last: string, runId = 'run-1'): RunOutcome => ({ kind: 'completed', runId, recordPath: null, answer: `All of it.\n${last}` });
const failedRun = (reason: string): RunOutcome => ({ kind: 'failed', reason, class: 'environment', runId: 'run-1', recordPath: null, recursionGuard: false });
const labelsOf = ({ github }: Factory, number = 12): string[] | undefined => github.issues.find((issue) => issue.number === number)?.labels;
const commentsOn = ({ github }: Factory, number = 12): string[] => github.comments.filter(({ issue }) => issue === number).map(({ body }) => body);

/** A runner that gives one outcome after the other, the last one again and again, and keeps its inputs. */
function runner(...outcomes: RunOutcome[]): { runs: RunBotInput[]; runBot: (input: RunBotInput) => Promise<RunOutcome> } {
  const runs: RunBotInput[] = [];
  return {
    runs,
    runBot: async (input) => {
      runs.push(input);
      return outcomes[Math.min(runs.length, outcomes.length) - 1]!;
    },
  };
}

/** A publisher that decides a job as told and writes what the real one writes. */
function publisher({ world }: Factory, result: PublishResult, number: number | null = 31, detail?: string): (jobId: string) => Promise<string> {
  return async (jobId) => {
    const file = join(world.loaded.paths.jobs, `${jobId}.json`);
    const job = readJson<PublishJob>(file);
    const itemPath = join(world.loaded.paths.items, `${job.itemId}.json`);
    writeStateFile(file, { ...job, step: 'finished', result, detail });
    writeStateFile(itemPath, { ...readJson<WorkItem>(itemPath), branch: 'factory/github-12-1', headCommit: COMMIT, pullRequest: number });
    return result;
  };
}

/** Put the queued request where a drain that died after its run began leaves it. */
function orphanRequest(made: Factory, id: string): void {
  const { paths, identity } = made.world.loaded;
  const name = `${itemOf(made, id).requestId}.json`;
  const old = new Date(Date.now() - 3_600_000);
  renameSync(join(queueOf(made).inbox, name), join(queueOf(made).claimed, name));
  utimesSync(join(queueOf(made).claimed, name), old, old);
  writeSharedRun(made.world, 'run-9');
  const read = readRunRecord(paths.botsState, identity, 'run-9');
  if (!read.ok) throw new Error(read.reason);
  const { record } = read.value;
  writeRunRecord(paths.botsState, {
    ...record,
    request: { ...record.request, requestId: itemOf(made, id).requestId },
    exit: { reason: 'runner-killed', class: 'environment', needsYouItemId: null },
  });
}

/** Leave a token file as a killed push does. Its holder is gone. */
function leaveToken({ world }: Factory): string {
  const { paths, identity } = world.loaded;
  const file = runTokenFile(paths.botsState, identity, 'run-dead');
  writeStateFile(file, { schemaVersion: 1, runId: 'run-dead', token: 'ghs_left' });
  return file;
}

/** No secret may stand in what a person or a bot can read afterwards: the state folder and the given texts. */
function expectNoSecret({ world, github }: Factory, given: readonly string[]): void {
  const files = readdirSync(world.loaded.paths.root, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile());
  const texts = [...files.map((entry) => readFileSync(join(entry.parentPath, entry.name), 'latin1')), ...given];
  const secrets = [...Object.values(worldSecrets(world)), ...github.tokens.map(({ token }) => token)];
  expect(files.length).toBeGreaterThan(20);
  expect(secrets.length).toBeGreaterThan(2);
  for (const secret of secrets) expect(texts.some((text) => text.includes(secret))).toBe(false);
}

describe('cycle endings', () => {
  it.each([
    ['no-change', 'FACTORY-RESULT: no-change: nothing to do', 'review', 'no-change'],
    ['blocked', 'FACTORY-RESULT: blocked: needs an account', 'waiting', 'blocked'],
    ['red-base', 'FACTORY-RESULT: red-base: main fails', 'waiting', 'red-base'],
    ['rejected', 'FACTORY-RESULT: rejected: too big', 'failed', 'rejected'],
    ['gave-up', 'FACTORY-RESULT: gave-up: no way', 'failed', 'gave-up'],
    ['a word of another bot', 'FACTORY-RESULT: flaky: again', 'failed', 'result-word-not-allowed'],
    ['an unknown word', 'FACTORY-RESULT: great: yes', 'failed', 'unknown-result-word'],
    ['no result line', 'That is all.', 'failed', 'no-result-line'],
  ] as const)('ends the item and its ticket for %s', async (_name, last, state, word) => {
    const made = await factory();
    const { runs, runBot } = runner(completed(last));

    expect(await made.cycle({ runBot })).toEqual({ ok: true, value: { word, detail: 'github-12' } });
    await made.cycle({ runBot });

    expect(itemOf(made, 'github-12')).toMatchObject({ state, claim: null, runId: 'run-1', lastEnding: { word, runId: 'run-1', tracker: 'written' } });
    expect(labelsOf(made)).toEqual([state]);
    expect(commentsOn(made)).toEqual([expect.stringMatching(new RegExp(`${word}[^]*Factory ref: github-12/run-1$`))]);
    expect(listed(made.world.loaded.paths.jobs)).toEqual([]);
    expect(runs).toHaveLength(1);
  });

  it.each([
    ['a failure the queue would try again', failedRun('executor-failed'), 'executor-failed'],
    ['a run that was killed', failedRun('runner-killed'), 'runner-killed'],
    ['a run over its time', failedRun('timeout'), 'timeout'],
    ['a refused run', { kind: 'refused', cause: 'definition-drifted', detail: null, runId: null, recordPath: null, itemId: null }, 'definition-drifted'],
  ] as ReadonlyArray<readonly [string, RunOutcome, string]>)('ends the item as failed after %s and leaves no request behind', async (_name, outcome, word) => {
    const made = await factory();
    const { runs, runBot } = runner(outcome);

    expect(await made.cycle({ runBot })).toMatchObject({ ok: true, value: { word } });
    await made.cycle({ runBot, clock: later(1) });

    expect(itemOf(made, 'github-12')).toMatchObject({ state: 'failed', attempt: 1, lastEnding: { word, tracker: 'written' } });
    expect(labelsOf(made)).toEqual(['failed']);
    expect(inboxOf(made)).toEqual([]);
    expect(runs).toHaveLength(1);
  });

  it.each([
    ['nothing-to-publish', 'failed', 'nothing-to-publish', null],
    ['head-moved', 'failed', 'head-moved', null],
    ['not-approved', 'failed', 'not-approved', null],
    ['refused:protected-path', 'failed', 'refused:protected-path', null],
    ['refused:pull-request-closed', 'done', 'merged', { state: 'closed', merged: true }],
    ['refused:pull-request-closed', 'failed', 'pull-request-closed', { state: 'closed' }],
    ['refused:pull-request-closed', 'failed', 'refused:pull-request-closed', {}],
  ] as const)('ends a done run whose job says %s as %s with %s', async (result, state, word, pull) => {
    const made = await factory();
    if (pull !== null) {
      openPull(made.github, 31);
      // The publisher names no pull request here, so only the branch leads to it.
      Object.assign(made.github.pulls[0]!, { head: 'factory/github-12-1', ...pull });
    }

    expect(await made.cycle({ ...runner(completed('FACTORY-RESULT: done: built')), publish: publisher(made, result, null) })).toMatchObject({ ok: true, value: { word } });

    expect(itemOf(made, 'github-12')).toMatchObject({ state, claim: null, lastEnding: { word, runId: 'run-1', tracker: 'written' } });
    expect(labelsOf(made)).toEqual([state]);
    expect(listed(made.world.loaded.paths.items)).toEqual(['github-12.json']);
  });

  it('keeps what a refused publish was about and shows it on the ticket as quoted code', async () => {
    const made = await factory();
    const publish = publisher(made, 'refused:path-not-allowed', null, 'docs/@maintainer.md');

    await made.cycle({ ...runner(completed('FACTORY-RESULT: done: built')), publish });

    expect(itemOf(made, 'github-12').lastEnding).toMatchObject({ word: 'refused:path-not-allowed', reason: 'docs/@maintainer.md' });
    expect(commentsOn(made)).toEqual([expect.stringContaining('\n>     docs/@maintainer.md\n')]);
  });

  it('keeps the item working while a closed pull request cannot be read', async () => {
    const made = await factory();
    const publish = publisher(made, 'refused:pull-request-closed', 31);
    made.github.failures.push({ path: /\/pulls\/31$/, answer: 500 });
    const run = runner(completed('FACTORY-RESULT: done: built'));

    expect(await made.cycle({ ...run, publish })).toMatchObject({ ok: false, reason: 'pull-requests-unknown' });
    expect(itemOf(made, 'github-12').state).toBe('working');

    made.github.failures.length = 0;
    openPull(made.github, 31);
    Object.assign(made.github.pulls[0]!, { state: 'closed' });
    await made.cycle({ ...run, publish });
    expect(itemOf(made, 'github-12')).toMatchObject({ state: 'failed', lastEnding: { word: 'pull-request-closed' } });
    expect(run.runs).toHaveLength(1);
  });

  it.each([null, 'after-run', 'after-job', 'after-publish'] as const)('makes one job, one comment and one pull request item, with an end at %s', async (point) => {
    const made = await factory();
    openPull(made.github, 31);
    const { runs, runBot } = runner(completed('FACTORY-RESULT: done: built'));
    const input = { runBot: point === 'after-run' ? worldRunBot : runBot, publish: publisher(made, 'published') };
    if (point === 'after-run') made.github.issues[0]!.body = 'STUB:last=FACTORY-RESULT: done: built';
    if (point !== null) {
      await expect(made.cycle({ ...input, checkpoint: (name) => { if (name === point) throw new Error('stopped here'); } })).rejects.toThrow('stopped here');
    }
    await made.cycle(input);
    await made.cycle(input);

    const item = itemOf(made, 'github-12');
    expect(item).toMatchObject({ state: 'review', attempt: 1, claim: null, lastEnding: { word: 'published', tracker: 'written' } });
    expect(itemOf(made, 'pr-31')).toMatchObject({
      kind: 'pull-request', state: 'review', source: 'github-12', pullRequest: 31, branch: 'factory/github-12-1', headCommit: COMMIT,
      fixAttempts: 0, packetPath: item.packetPath,
    });
    expect(listed(made.world.loaded.paths.items)).toEqual(['github-12.json', 'pr-31.json']);
    expect(listed(made.world.loaded.paths.jobs)).toEqual([`${item.runId}.json`]);
    expect(readJson(join(made.world.loaded.paths.jobs, `${item.runId}.json`))).toMatchObject({ id: item.runId, mode: 'open', baseCommit: made.world.base, workFolder: made.world.loaded.profile.clone });
    expect(commentsOn(made)).toEqual([expect.stringContaining('/pull/31')]);
    expect(labelsOf(made)).toEqual(['review']);
    expect(point === 'after-run' ? stubRuns(made.world) : runs).toHaveLength(1);
  });

  it('counts a pull request that the recovery published towards the cap of the same cycle', async () => {
    const made = await factory({ profile: { limits: { openPullRequests: 1 } }, body: 'STUB:last=FACTORY-RESULT: done: built' });
    addIssue(made.github, 13);
    const publish = async (jobId: string): Promise<string> => {
      openPull(made.github, 31);
      return publisher(made, 'published')(jobId);
    };
    const stop = (name: string): void => { if (name === 'after-run') throw new Error('stopped here'); };
    await expect(made.cycle({ runBot: worldRunBot, publish, checkpoint: stop })).rejects.toThrow('stopped here');

    expect(await made.cycle({ runBot: worldRunBot, publish })).toEqual({ ok: true, value: { word: 'pull-request-cap' } });
    expect(itemOf(made, 'github-12')).toMatchObject({ state: 'review', pullRequest: 31 });
    expect(stubRuns(made.world)).toHaveLength(1);
  });

  it('waits for a publisher that left the job open, whatever it said', async () => {
    const made = await factory();
    const run = runner(completed('FACTORY-RESULT: done: built'));

    expect(await made.cycle({ ...run, publish: async () => 'locked' })).toEqual({ ok: false, reason: 'unpublished-work', detail: 'run-1: locked' });
    expect(itemOf(made, 'github-12')).toMatchObject({ state: 'working', runId: 'run-1' });

    await made.cycle({ ...run, publish: publisher(made, 'published') });
    expect(itemOf(made, 'github-12')).toMatchObject({ state: 'review', lastEnding: { word: 'published' } });
    expect(run.runs).toHaveLength(1);
  });

  it('does not take the job of an earlier attempt for the one of this attempt', async () => {
    const made = await factory();
    writeItem(made.world, { state: 'failed', claim: null, runId: 'run-0', lastEnding: ending('nothing-to-publish') });
    writeJob(made.world, { id: 'run-0', runId: 'run-0', step: 'finished', result: 'nothing-to-publish' });
    const { runs, runBot } = runner(OUTAGE, completed('FACTORY-RESULT: blocked: later'));

    await made.cycle({ runBot });
    expect(itemOf(made, 'github-12')).toMatchObject({ state: 'working', attempt: 2, runId: null });
    await made.cycle({ runBot, clock: later(1) });
    expect(itemOf(made, 'github-12').lastEnding?.word).toBe('blocked');
    expect(runs).toHaveLength(2);
  });
});

describe('cycle rule order', () => {
  const REVIEW_SKILL = join('.skilled', 'skills', 'sk-code', 'sk-code-review');
  const CLEAR = '```json\n{"findings": [], "notChecked": []}\n```\nFACTORY-RESULT: done: 0 findings';
  const UPKEEP_BOT = 'bots/factory-upkeep/BOT.md';
  const BOTS = {
    'factory-ticket': { rule: 'ticket', stops: ['plan'] },
    'factory-review': { rule: 'review' },
    'factory-upkeep': { rule: 'upkeep', chores: ['dead-code'] },
  };

  /** A factory with work for every rule: a ticket, a chore and an open pull request whose checks passed. */
  async function busyFactory(fields: Partial<WorkItem> = {}): Promise<{ made: Factory; head: string }> {
    const made = await factory({ profile: { bots: BOTS } });
    const { world, github } = made;
    const { clone } = world.loaded.profile;
    const definition = readFileSync(join(clone, 'bots', 'factory-ticket', 'BOT.md'), 'utf8').replace('id: factory-ticket', 'id: factory-upkeep');
    const base = commitToBase(world, { [UPKEEP_BOT]: definition });
    approveWorldBots(world);
    writeFiles(clone, { 'src/feature.ts': 'export const feature = 1;\n' });
    worldGit(world, clone, 'add', '-A');
    const head = worldGit(world, clone, 'commit-tree', '-p', base, '-m', 'feat: feature', worldGit(world, clone, 'write-tree'));
    worldGit(world, clone, 'reset', '-q', '--hard', base);
    for (const commit of [base, head]) github.checkRuns.push({ repository: WORLD_IDENTITY, commit, name: 'ci', status: 'completed', conclusion: 'success' });
    openPull(github, 5);
    github.pulls[0]!.headSha = head;
    worldGit(world, clone, 'push', '-q', world.remote, `${head}:refs/pull/5/head`);
    writeItem(world, { id: 'pr-5', kind: 'pull-request', source: 'chore-lint-debt-2026-12-01', state: 'review', attempt: 0, claim: null, runId: null, pullRequest: 5, branch: 'factory/5', headCommit: head, ...fields });
    for (const folder of ['references', 'assets']) {
      cpSync(join(REAL_CHECKOUT, REVIEW_SKILL, folder), join(world.skilledTree!, REVIEW_SKILL, folder), { recursive: true });
    }
    return { made, head };
  }

  it('starts only the review when a review, a ticket and a chore are due', async () => {
    const { made, head } = await busyFactory();

    expect(await made.cycle()).toMatchObject({ ok: true, value: { word: 'request-pending' } });

    expect(listed(made.world.loaded.paths.items)).toEqual(['pr-5.json']);
    const item = itemOf(made, 'pr-5');
    expect(item).toMatchObject({ state: 'working', claim: { botId: 'factory-review', workCommit: head }, fixAttempts: 0 });
    expect(inboxOf(made)).toEqual([`${item.requestId}.json`]);
    const input = made.world.loaded.paths.jobInput;
    expect(readFileSync(join(input, 'changed-files.txt'), 'utf8')).toBe('src/feature.ts\n');
    expect(readFileSync(join(input, 'diff.patch'), 'utf8')).toContain('+export const feature = 1;');
  });

  it('asks the ticket before the chore, and gives a chore the packet of its earlier item', async () => {
    const { made } = await busyFactory({ state: 'failed', lastEnding: ending('gave-up') });
    const packet = { packetNumber: '004', packetPath: 'specs/factory/001-tickets/004-upkeep-dead-code' };
    writeItem(made.world, { id: 'chore-dead-code-2026-12-15', kind: 'upkeep', source: 'chore', state: 'done', claim: null, ...packet });
    const { runBot } = runner(completed('FACTORY-RESULT: gave-up: no way'), completed('FACTORY-RESULT: no-change: nothing found', 'run-2'));

    expect(await made.cycle({ runBot })).toEqual({ ok: true, value: { word: 'gave-up', detail: 'github-12' } });
    expect(await made.cycle({ runBot })).toEqual({ ok: true, value: { word: 'no-change', detail: 'chore-dead-code-2026-12-22' } });

    expect(itemOf(made, 'chore-dead-code-2026-12-22')).toMatchObject({ state: 'done', ...packet, lastEnding: { word: 'no-change', tracker: 'written' } });
  });

  it.each([
    ['commented', {}, 'review', 'clear'],
    ['refused:pull-request-closed', { state: 'closed', merged: true }, 'done', 'merged'],
  ] as const)('stores the review before its comment job, and a job that says %s ends the item', async (result, pull, state, word) => {
    const { made, head } = await busyFactory();
    const { paths } = made.world.loaded;
    let stored: ReviewRecord | null = null;
    const publish = async (jobId: string): Promise<string> => {
      stored = readJson<ReviewRecord>(join(paths.reviews, `pr-5-${head}.json`));
      const file = join(paths.jobs, `${jobId}.json`);
      writeStateFile(file, { ...readJson<PublishJob>(file), step: 'finished', result });
      Object.assign(made.github.pulls[0]!, pull);
      return result;
    };

    expect(await made.cycle({ ...runner(completed(CLEAR)), publish })).toEqual({ ok: true, value: { word, detail: 'pr-5' } });

    expect(stored).toMatchObject({ itemId: 'pr-5', head, runId: 'run-1', verdict: 'clear', failures: [] });
    expect(itemOf(made, 'pr-5')).toMatchObject({ state, claim: null, headCommit: head, lastEnding: { word, tracker: 'written' } });
  });

  it('tells a pull request once that nobody reviews its head any more', async () => {
    const { made, head } = await busyFactory();
    const failures = ['run-a', 'run-b'].map((runId) => ({ runId, word: 'timeout' }));
    const record: ReviewRecord = { version: 1, itemId: 'pr-5', head, runId: 'run-b', verdict: null, findings: [], notChecked: [], failures };
    writeStateFile(join(made.world.loaded.paths.reviews, `pr-5-${head}.json`), record);
    const { runBot } = runner(completed('FACTORY-RESULT: gave-up: no way'));

    await made.cycle({ runBot });
    await made.cycle({ runBot });

    expect(itemOf(made, 'pr-5')).toMatchObject({ state: 'review', lastEnding: { word: 'review-failed-twice', tracker: 'written' } });
    expect(commentsOn(made, 5)).toEqual([expect.stringContaining('review-failed-twice')]);
  });

  it('keeps the claim of a review while the checks cannot be read, and gives it back to review when the head moved', async () => {
    const { made, head } = await busyFactory();
    await expect(made.cycle({ checkpoint: () => { throw new Error('stopped here'); } })).rejects.toThrow('stopped here');
    made.github.failures.push({ path: new RegExp(`/commits/${head}/check-runs$`), answer: 500 });

    expect(await made.cycle()).toMatchObject({ ok: false, reason: 'checks-read-failed' });
    expect(itemOf(made, 'pr-5')).toMatchObject({ state: 'working', attempt: 1 });

    made.github.failures.length = 0;
    made.github.pulls[0]!.headSha = COMMIT;
    await made.cycle();
    expect(itemOf(made, 'pr-5')).toMatchObject({ state: 'review', attempt: 1, claim: null });
  });
});

describe('cycle fix', () => {
  const FIX_BOT = 'bots/factory-fix/BOT.md';
  const EDIT = 'STUB:write=src/feature.ts|export const feature = 2;';

  /** A factory whose one open pull request has a failed check, with a fixer that works in a tree of its own. The stub reads the title. */
  async function fixFactory(title: string): Promise<{ made: Factory; head: string }> {
    const made = await factory({ profile: { bots: { 'factory-fix': { rule: 'fix', stops: ['protected-path'] } } } });
    const { world, github } = made;
    const { clone } = world.loaded.profile;
    const definition = readFileSync(join(clone, 'bots', 'factory-ticket', 'BOT.md'), 'utf8')
      .replace('id: factory-ticket', 'id: factory-fix').replace('isolation: shared', 'isolation: worktree');
    const base = commitToBase(world, { [FIX_BOT]: definition });
    approveWorldBots(world);
    writeFiles(clone, { 'src/feature.ts': 'export const feature = 1;\n' });
    worldGit(world, clone, 'add', '-A');
    const head = worldGit(world, clone, 'commit-tree', '-p', base, '-m', 'feat: feature', worldGit(world, clone, 'write-tree'));
    worldGit(world, clone, 'reset', '-q', '--hard', base);
    worldGit(world, clone, 'push', '-q', world.remote, `${head}:refs/pull/5/head`);
    github.checkRuns.push(
      { repository: WORLD_IDENTITY, commit: base, name: 'ci', status: 'completed', conclusion: 'success' },
      { repository: WORLD_IDENTITY, commit: head, name: 'ci', status: 'completed', conclusion: 'failure' },
    );
    openPull(github, 5);
    github.pulls[0]!.headSha = head;
    writeItem(world, { id: 'pr-5', kind: 'pull-request', source: 'github-1', title, state: 'review', attempt: 0, claim: null, runId: null, pullRequest: 5, branch: 'factory/5', headCommit: head });
    return { made, head };
  }

  const treesOf = ({ world }: Factory): string[] => (existsSync(world.loaded.paths.trees) ? readdirSync(world.loaded.paths.trees) : []);

  function pushByPerson({ world, github }: Factory): void {
    const theirs = worldGit(world, world.remote, 'commit-tree', '-p', 'refs/pull/5/head', '-m', 'feat: by a person', 'refs/pull/5/head^{tree}');
    worldGit(world, world.remote, 'update-ref', 'refs/pull/5/head', theirs);
    github.pulls[0]!.headSha = theirs;
  }

  /** Run the fixer until it asks, and store the approval of a person. */
  async function askAndApprove(): Promise<{ made: Factory; tree: string }> {
    const { made } = await fixFactory(`Feature\n${EDIT}\nSTUB:decide=May I change AGENTS.md?\nSTUB:option=approve\nSTUB:last=FACTORY-RESULT: gave-up: no way`);
    const { profile } = made.world.loaded;
    expect(await made.cycle({ runBot: worldRunBot })).toEqual({ ok: true, value: { word: 'question', detail: 'pr-5' } });
    const { questionId } = itemOf(made, 'pr-5');
    const stored = answerItem({
      checkoutRoot: profile.clone, itemId: questionId as string, text: 'approve', surface: 'terminal', actor: 'person',
      env: factoryRunEnv(made.world.loaded, made.world.env), now: NOW,
    });
    expect(stored).toMatchObject({ ok: true });
    return { made, tree: join(made.world.loaded.paths.trees, treesOf(made)[0] as string) };
  }

  it('publishes a repair from the tree of its run and then removes that tree', async () => {
    const { made, head } = await fixFactory(`Feature\n${EDIT}\nSTUB:last=FACTORY-RESULT: done: fixed`);
    const { paths, profile } = made.world.loaded;
    let job: PublishJob | null = null;
    let edited = '';
    const publish = async (jobId: string): Promise<string> => {
      job = readJson<PublishJob>(join(paths.jobs, `${jobId}.json`));
      edited = readFileSync(join(job.workFolder, 'src', 'feature.ts'), 'utf8');
      return publisher(made, 'published', 5)(jobId);
    };

    expect(await made.cycle({ runBot: worldRunBot, publish })).toEqual({ ok: true, value: { word: 'published', detail: 'pr-5' } });

    expect(job).toMatchObject({ mode: 'update', baseCommit: head, expectedHead: head, workFolder: expect.stringMatching(/\/trees\/[^/]+$/) });
    expect(edited).toContain('feature = 2');
    expect(itemOf(made, 'pr-5')).toMatchObject({ state: 'review', attempt: 1, fixAttempts: 1, headCommit: COMMIT, claim: null });
    expect(treesOf(made)).toEqual([]);
    expect(worldGit(made.world, profile.clone, 'worktree', 'list', '--porcelain').match(/^worktree /gm)).toHaveLength(1);
  });

  it('goes on in the parked tree after an approval', async () => {
    const { made, tree } = await askAndApprove();
    expect(commentsOn(made, 5)).toEqual([expect.stringContaining('answer pr-5 "approve"')]);

    expect(await made.cycle({ runBot: worldRunBot })).toEqual({ ok: true, value: { word: 'gave-up', detail: 'pr-5' } });

    expect(itemOf(made, 'pr-5')).toMatchObject({ state: 'failed', attempt: 1, fixAttempts: 1 });
    expect(stubRuns(made.world).map(({ cwd }) => cwd.endsWith(treesOf(made)[0] as string))).toEqual([true, true]);
    // A person may still want to look at what the repair left.
    expect(existsSync(tree)).toBe(true);
  });

  it.each([
    ['parked-changed', 'the parked tree changed', (_made: Factory, tree: string): void => writeFiles(tree, { 'src/feature.ts': 'export const feature = 3;\n' })],
    ['person-pushed', 'a person pushed', pushByPerson],
  ] as const)('ends as %s and runs no resume when %s', async (word, _name, change) => {
    const { made, tree } = await askAndApprove();
    change(made, tree);

    await made.cycle({ runBot: worldRunBot });

    expect(itemOf(made, 'pr-5')).toMatchObject({ state: 'failed', claim: null, lastEnding: { word, tracker: 'written' } });
    expect(inboxOf(made)).toEqual([]);
    expect(stubRuns(made.world)).toHaveLength(1);
  });

  it('ends for good when the commit is refused, with the path as quoted code and not in the word', async () => {
    const { made } = await fixFactory('Feature');
    const { runs, runBot } = runner({ kind: 'refused', cause: 'worktree-refused', detail: 'work-commit-instructions: docs/AGENTS.md', runId: null, recordPath: null, itemId: null });

    expect(await made.cycle({ runBot })).toEqual({ ok: true, value: { word: 'work-commit-instructions', detail: 'pr-5' } });
    await made.cycle({ runBot });

    expect(itemOf(made, 'pr-5')).toMatchObject({ state: 'failed', lastEnding: { reason: expect.stringMatching(/^docs\/AGENTS\.md\nThe last head .* has no review\.$/) } });
    expect(commentsOn(made, 5)).toEqual([expect.stringContaining('\n>     docs/AGENTS.md\n')]);
    expect(runs).toHaveLength(1);
  });

  it('ends a finished repair without an edit as no change, because its tree is gone already', async () => {
    const { made } = await fixFactory('Feature\nSTUB:last=FACTORY-RESULT: done: fixed');
    const published: string[] = [];

    expect(await made.cycle({ runBot: worldRunBot, publish: async (jobId) => {
      published.push(jobId);
      return publisher(made, 'refused:git-head')(jobId);
    } })).toEqual({ ok: true, value: { word: 'no-change', detail: 'pr-5' } });

    expect(published).toEqual([]);
    expect(itemOf(made, 'pr-5')).toMatchObject({ state: 'failed', fixAttempts: 1, claim: null, lastEnding: { word: 'no-change', tracker: 'written' } });
    expect(treesOf(made)).toEqual([]);
  });

  it('starts no repair after an outage in which a person pushed', async () => {
    const { made } = await fixFactory('Feature');
    const { runs, runBot } = runner(OUTAGE, completed('FACTORY-RESULT: gave-up: no'));
    await made.cycle({ runBot });
    expect(runs).toHaveLength(1);
    pushByPerson(made);

    expect(await made.cycle({ runBot, clock: later(1) })).toEqual({ ok: true, value: { word: 'nothing-to-do', detail: 'pr-5: person-pushed' } });
    expect(itemOf(made, 'pr-5')).toMatchObject({ state: 'review', attempt: 1, fixAttempts: 0, claim: null });
    expect(inboxOf(made)).toEqual([]);

    await made.cycle({ runBot, clock: later(1) });
    expect(itemOf(made, 'pr-5')).toMatchObject({ state: 'failed', lastEnding: { word: 'person-pushed' } });
    expect(runs).toHaveLength(1);
  });

  it('does not judge a pull request by the head that GitHub still lists after a publish of the same cycle', async () => {
    const { made, head } = await fixFactory('Feature');
    writeItem(made.world, { ...itemOf(made, 'pr-5'), state: 'working', attempt: 1, fixAttempts: 1, runId: 'run-1', requestId: 'request-1', claim: { botId: 'factory-fix', workCommit: head } });
    writeJob(made.world, { itemId: 'pr-5', botId: 'factory-fix', mode: 'update', baseCommit: head, expectedHead: head, pullRequest: 5 });

    expect(await made.cycle({ publish: publisher(made, 'published', 5) })).toMatchObject({ ok: true, value: { word: 'nothing-to-do' } });

    expect(itemOf(made, 'pr-5')).toMatchObject({ state: 'review', headCommit: COMMIT, lastEnding: { word: 'published' } });
  });
});

describe('cycle plan stop', () => {
  const SPEC = '# Spec\n';
  const askingRunner = (made: Factory, plan: string) => async (): Promise<RunOutcome> => {
    const { profile } = made.world.loaded;
    writeFiles(join(profile.clone, itemOf(made, 'github-12').packetPath as string), { 'spec.md': SPEC, 'plan.md': plan });
    askQuestion(made);
    return { kind: 'awaiting-decision', runId: 'run-q', recordPath: null, itemId: 'run-q' };
  };

  it('records the question with both digests and posts the plan with the answer command', async () => {
    const made = await factory();
    const plan = '# Plan\n\nChange one file for @maintainer.\n';

    expect(await made.cycle({ runBot: askingRunner(made, plan) })).toMatchObject({ ok: true, value: { word: 'question' } });
    expect(await made.cycle()).toMatchObject({ ok: true, value: { word: 'question-open' } });

    const digest = parkedDigest({ loaded: made.world.loaded, env: made.world.env });
    expect(itemOf(made, 'github-12')).toMatchObject({
      state: 'waiting', claim: { botId: 'factory-ticket' }, runId: 'run-q', questionId: 'run-q',
      parkedDigest: digest.ok && digest.value, planDigest: planDigest(SPEC, plan), lastEnding: { word: 'question', tracker: 'written' },
    });
    expect(labelsOf(made)).toEqual(['waiting']);
    expect(commentsOn(made)).toHaveLength(1);
    expect(commentsOn(made)[0]).toMatch(/factory\.cjs" answer github-12 "approve" --repo "[^]*>\s+Change one file for @maintainer\.[^]*Factory ref: github-12\/run-q$/);
  });

  it('withholds a plan that holds a secret', async () => {
    const made = await factory();
    await made.cycle({ runBot: askingRunner(made, `Use ${WORLD_CLICKUP_TOKEN} here.\n`) });

    expect(commentsOn(made)).toEqual([expect.stringMatching(/answer github-12 "approve"[^]*The plan was withheld/)]);
    expect(commentsOn(made)[0]).not.toContain(WORLD_CLICKUP_TOKEN);
  });

  it('shows nothing of a plan that is a link', async () => {
    const made = await factory();
    const outside = join(made.world.env.HOME as string, 'private.md');
    writeFileSync(outside, 'A file of the host.\n');
    const ask = askingRunner(made, 'x');
    await made.cycle({ runBot: async () => {
      const outcome = await ask();
      const plan = join(made.world.loaded.profile.clone, itemOf(made, 'github-12').packetPath as string, 'plan.md');
      renameSync(plan, `${plan}.old`);
      symlinkSync(outside, plan);
      return outcome;
    } });

    expect(itemOf(made, 'github-12')).toMatchObject({ state: 'waiting', planDigest: null });
    expect(commentsOn(made)[0]).not.toContain('A file of the host.');
  });

  it('runs the resume of an answer once and ends the item by it', async () => {
    const made = await factory();
    const left = leaveToken(made);
    askQuestion(made);
    parkItem(made);
    answer(made);
    let isLeft = true;

    expect(await made.cycle({ runBot: async (input) => {
      isLeft = existsSync(left);
      expect(input.request).toMatchObject({ kind: 'resume', itemId: 'run-q' });
      return completed('FACTORY-RESULT: rejected: too big', 'run-2');
    } })).toMatchObject({ ok: true, value: { word: 'rejected', detail: 'github-7' } });
    expect(isLeft).toBe(false);
    expect(itemOf(made, 'github-7')).toMatchObject({ state: 'failed', attempt: 1, runId: 'run-2', questionId: 'run-q', claim: null });
  });
});

describe('cycle batch questions', () => {
  const batchFields = (first: string, second: string): Partial<NeedsYouItem> => ({
    question: first,
    options: ['email', 'chat'],
    questions: [
      {
        id: 'q1', text: first, required: true, asks: 'answer',
        options: [{ label: 'email', description: 'One message a day.' }, { label: 'chat', description: 'Everyone sees it at once.' }],
      },
      {
        id: 'q2', text: second, required: true, asks: 'answer',
        options: [{ label: 'notes folder', description: null }, { label: 'inbox folder', description: null }],
      },
    ],
  });

  const batchRunner = (made: Factory, fields: Partial<NeedsYouItem>) => async (): Promise<RunOutcome> => {
    const { profile } = made.world.loaded;
    writeFiles(join(profile.clone, itemOf(made, 'github-12').packetPath as string), { 'spec.md': '# Spec\n', 'plan.md': '# Plan\n\nChange one file.\n' });
    askQuestion(made, fields);
    return { kind: 'awaiting-decision', runId: 'run-q', recordPath: null, itemId: 'run-q' };
  };

  it('posts every question of a batch with the answers command', async () => {
    const made = await factory();
    const fields = batchFields('Which channel should hold the notes?', 'Which folder should hold the build?');

    expect(await made.cycle({ runBot: batchRunner(made, fields) })).toMatchObject({ ok: true, value: { word: 'question' } });

    expect(commentsOn(made)).toHaveLength(1);
    const posted = commentsOn(made)[0]!;
    expect(posted).toContain('q1: Which channel should hold the notes?');
    expect(posted).toContain('q2: Which folder should hold the build?');
    for (const label of ['email', 'chat', 'notes folder', 'inbox folder']) expect(posted).toContain(`- ${label}`);
    expect(posted).toContain('--answers');
    expect(posted).toContain('"questionId":"q1","text":"","selected":[],"note":null');
    expect(posted).toContain('"questionId":"q2","text":"","selected":[],"note":null');
    expect(posted).not.toContain('answer github-12 "approve"');
  });

  it('withholds a batch when a stored value is split over two questions', async () => {
    const made = await factory();
    const firstHalf = WORLD_CLICKUP_TOKEN.slice(0, 13);
    const secondHalf = WORLD_CLICKUP_TOKEN.slice(13);
    const fields = batchFields(`First part ${firstHalf}`, `${secondHalf} marks the second part.`);

    expect(await made.cycle({ runBot: batchRunner(made, fields) })).toMatchObject({ ok: true, value: { word: 'question' } });

    expect(commentsOn(made)).toHaveLength(1);
    const posted = commentsOn(made)[0]!;
    expect(posted).toContain('The plan was withheld, because it holds a secret.');
    expect(posted).not.toContain(firstHalf);
    expect(posted).not.toContain(secondHalf);
  });

  it('queues a lost batch resume again with the stored set', async () => {
    const made = await factory();
    askQuestion(made, batchFields('Which channel should hold the notes?', 'Which folder should hold the build?'));
    parkItem(made);
    const { profile } = made.world.loaded;
    const stored = answerItem({
      checkoutRoot: profile.clone, itemId: 'run-q', surface: 'terminal', actor: 'person', now: NOW,
      env: factoryRunEnv(made.world.loaded, made.world.env),
      answers: [
        { questionId: 'q1', text: 'email', selected: ['email'], note: null },
        { questionId: 'q2', text: 'notes folder', selected: ['notes folder'], note: 'first choice' },
      ],
    });
    if (!stored.ok) throw new Error(stored.reason);
    const queued = inboxOf(made);
    expect(queued).toHaveLength(1);
    rmSync(join(queueOf(made).inbox, queued[0]!));

    await made.cycle();

    expect(inboxOf(made)).toEqual(queued);
    expect(skipsOf(made).map((skip) => skip.reason)).not.toContain('item-answered-differently');
  });
});

// ───────────────────────────────────────────────────────────────────
// 8. DRAIN
// ───────────────────────────────────────────────────────────────────

describe('cycle drain', () => {
  it('runs the stub once from the runtime tree, with no token left, and keeps every secret out', async () => {
    const made = await factory({ body: 'STUB:write=src/new.ts|export const added = 1;\nSTUB:last=FACTORY-RESULT: done: built' });
    const { world } = made;
    const { paths, profile, identity } = world.loaded;
    const left = leaveToken(made);
    let isLeft = true;

    const ends = [
      await made.cycle({ runBot: (input) => {
        isLeft = existsSync(left);
        return worldRunBot(input);
      }, publish: publisher(made, 'published') }),
      await made.cycle({ runBot: worldRunBot }),
    ];

    expect(ends[0]).toEqual({ ok: true, value: { word: 'published', detail: 'github-12' } });
    expect(isLeft).toBe(false);
    const runs = stubRuns(world);
    expect(runs).toHaveLength(1);
    const record = readRunRecord(paths.botsState, identity, itemOf(made, 'github-12').runId as string);
    const { runFolder } = record.ok ? record.value.record.evidence : { runFolder: '' };
    expect(runFolder.startsWith(`${world.skilledTree}/`)).toBe(true);
    expect(existsSync(join(runFolder, 'stdout.log'))).toBe(true);
    expect(runFolder.startsWith(profile.clone)).toBe(false);

    expectNoSecret(made, [JSON.stringify([ends, runs]), ...commentsOn(made)]);
  });

  it('gives a read-only Claude bot the job folder', async () => {
    const made = await factory();
    openPull(made.github, 5);

    await made.cycle({ rules: [reviewRule], runBot: worldRunBot });
    const [run] = stubRuns(made.world);
    expect(run?.argv[(run?.argv.indexOf('--add-dir') ?? -2) + 1]).toBe(made.world.loaded.paths.job);
    expect(itemOf(made, 'pr-5')).toMatchObject({ state: 'review', lastEnding: { word: 'clear' } });
  });

  it('stops as push-token-left while a token file cannot be removed', async () => {
    const made = await factory();
    // A folder in the place of the file is one thing the sweep cannot take away.
    mkdirSync(leaveToken(made).replace('run-dead', 'run-stuck'));
    const { runs, runBot } = runner(completed('x'));

    expect(await made.cycle({ runBot })).toMatchObject({ ok: false, reason: 'push-token-left', detail: expect.stringContaining('run-stuck.json') });
    expect(itemOf(made, 'github-12')).toMatchObject({ state: 'working', attempt: 1 });
    expect(runs).toEqual([]);
  });

  it('goes on without a tracker that refuses the state at the start of a run', async () => {
    const made = await factory();
    made.github.failures.push({ method: 'POST', path: /\/labels/, answer: 500 });

    await made.cycle(runner(completed('FACTORY-RESULT: gave-up: no')));
    expect(itemOf(made, 'github-12')).toMatchObject({ state: 'failed', lastEnding: { word: 'gave-up', tracker: 'pending' } });
    made.github.failures.length = 0;
    await made.cycle();
    expect(labelsOf(made)).toEqual(['failed']);
  });

  it('keeps item and request through an outage and starts again on a clean clone', async () => {
    const made = await factory();
    const { runs, runBot } = runner(OUTAGE, completed('FACTORY-RESULT: gave-up: no'));
    await made.cycle({ runBot });
    const { requestId } = itemOf(made, 'github-12');
    const isKept = leaveEdit(made);

    expect(await made.cycle({ runBot })).toMatchObject({ ok: true, value: { word: 'request-pending' } });
    expect(itemOf(made, 'github-12')).toMatchObject({ state: 'working', attempt: 1, requestId });
    expect(inboxOf(made)).toEqual([`${requestId}.json`]);
    expect(runs).toHaveLength(1);

    await made.cycle({ runBot, clock: later(1) });
    expect(runs).toHaveLength(2);
    expect(isKept()).toBe(false);
    expect(itemOf(made, 'github-12')).toMatchObject({ state: 'failed', attempt: 1, lastEnding: { word: 'gave-up' } });
    expect(startsOf(made)).toHaveLength(1);
  });

  it.each(['a first run', 'a resume'] as const)('queues %s again once after an outage over six hours', async (kind) => {
    const made = await factory();
    const id = kind === 'a resume' ? 'github-7' : 'github-12';
    if (kind === 'a resume') {
      addIssue(made.github, 7);
      askQuestion(made);
      parkItem(made);
      answer(made);
    }
    const { runs, runBot } = runner(OUTAGE, OUTAGE, completed('FACTORY-RESULT: gave-up: no', 'run-2'));
    await made.cycle({ runBot });
    expect(await made.cycle({ runBot, clock: later(7) })).toMatchObject({ ok: true, value: { word: 'request-pending' } });
    const { requestId } = itemOf(made, id);
    expect(itemOf(made, id)).toMatchObject({ state: 'working', attempt: 1 });
    expect(inboxOf(made)).toEqual([]);
    expect(listed(queueOf(made).quarantine)).toContain(`${requestId}.json`);

    await made.cycle({ runBot, clock: later(7.5) });
    expect(runs).toHaveLength(3);
    expect(itemOf(made, id)).toMatchObject({ state: 'failed', attempt: 1, requestId, lastEnding: { word: 'gave-up' } });
  });

  it('ends the item when the queue gave up waiting for another cause', async () => {
    const made = await factory();
    const { runBot } = runner({ kind: 'refused', cause: 'lease-held', detail: null, runId: null, recordPath: null, itemId: null });
    await made.cycle({ runBot });
    expect(itemOf(made, 'github-12').state).toBe('working');

    await made.cycle({ runBot, clock: later(7) });
    expect(itemOf(made, 'github-12')).toMatchObject({ state: 'failed', lastEnding: { word: 'wait-bound' } });
  });

  it.each([[true, 'claim-recovered'], [false, 'claim-orphaned']])('starts no second run after a drain that died, with recovery: %s', async (recovery, word) => {
    const made = await factory();
    const file = join(made.world.loaded.profile.clone, 'bots', 'factory-ticket', 'BOT.md');
    const commit = commitToBase(made.world, { 'bots/factory-ticket/BOT.md': readFileSync(file, 'utf8').replace('memory: false', `memory: false\nrecovery: ${recovery}`) });
    made.github.checkRuns.push({ repository: WORLD_IDENTITY, commit, name: 'ci', status: 'completed', conclusion: 'success' });
    approveWorldBots(made.world);
    await expect(made.cycle({ checkpoint: (name) => { if (name === 'after-enqueue') throw new Error('stopped here'); } })).rejects.toThrow('stopped here');
    orphanRequest(made, 'github-12');
    const { runs, runBot } = runner(completed('x'));

    await made.cycle({ runBot });
    await made.cycle({ runBot, clock: later(1) });
    expect(itemOf(made, 'github-12')).toMatchObject({ state: 'failed', attempt: 1, lastEnding: { word } });
    expect(inboxOf(made)).toEqual([]);
    expect(runs).toEqual([]);
    const { requestId } = itemOf(made, 'github-12');
    // The word the request was put away under: the feeder's own when it settled the request itself.
    expect(readJson<QuarantineReason>(reasonFile(queueOf(made), `${requestId}.json`))).toMatchObject(
      recovery ? { reason: 'factory-settled', detail: word } : { reason: word },
    );
  });

  it('keeps claim and request when the drain refuses as a whole', async () => {
    const made = await factory();
    const { runs, runBot } = runner(failedRun('executor-unavailable'), completed('FACTORY-RESULT: gave-up: no'));
    expect(await made.cycle({ runBot })).toEqual({ ok: false, reason: 'drain-stopped', detail: 'executor-unavailable' });
    expect(itemOf(made, 'github-12')).toMatchObject({ state: 'working', attempt: 1 });
    expect(inboxOf(made)).toHaveLength(1);

    const { paths } = made.world.loaded;
    setHostRole(paths.botsState, 'standby');
    expect(await made.cycle({ runBot })).toMatchObject({ ok: false, reason: 'host-not-active' });
    expect(inboxOf(made)).toHaveLength(1);

    setHostRole(paths.botsState, 'active');
    await made.cycle({ runBot });
    expect(itemOf(made, 'github-12')).toMatchObject({ state: 'failed', attempt: 1, lastEnding: { word: 'gave-up' } });
    expect(runs).toHaveLength(2);
  });

  it('stops as claim-stuck while its own process holds the claim', async () => {
    const made = await factory();
    await made.cycle();
    const { requestId } = itemOf(made, 'github-12');
    const { paths, identity } = made.world.loaded;
    expect(claimRequest(queueFolders(paths.botsState, identity), `${requestId}.json`).ok).toBe(true);

    expect(await made.cycle({ clock: later(1) })).toEqual({ ok: false, reason: 'claim-stuck', detail: requestId });
    expect(itemOf(made, 'github-12')).toMatchObject({ state: 'working', requestId });
  });

  it('settles a failed run whose process died before it could', async () => {
    const made = await factory({ body: 'STUB:exit=3' });
    await made.cycle({ runBot: async (input) => {
      await worldRunBot(input);
      return OUTAGE;
    } });
    expect(inboxOf(made)).toHaveLength(1);

    const { runs, runBot } = runner(completed('x'));
    await made.cycle({ runBot, clock: later(1) });
    expect(itemOf(made, 'github-12')).toMatchObject({ state: 'failed', lastEnding: { tracker: 'written' } });
    expect(inboxOf(made)).toEqual([]);
    expect(runs).toEqual([]);
  });
});

// ───────────────────────────────────────────────────────────────────
// 9. FULL PASS
// ───────────────────────────────────────────────────────────────────

describe('full pass', () => {
  it.each(['github', 'clickup'] as const)('ticket to pull request from %s', async (tracker) => {
    const packet = `specs/factory/001-tickets/001-${tracker === 'clickup' ? 'clickup-86abc' : 'github-12'}`;
    const made = await factory({ tracker, body: [
      'STUB:write=src/new.ts|export const added = 1;',
      `STUB:write=${packet}/spec.md|| **Status** | Complete |`,
      `STUB:write=${packet}/plan.md|Change one file.`,
      'STUB:decide=Plan 001 is ready. Do you approve it?',
      'STUB:option=approve',
      'STUB:option=reject',
      'STUB:last=FACTORY-RESULT: done: feature added',
    ].join('\n') });
    const { world, github, clickup, itemId } = made;
    const { paths, profile } = world.loaded;
    // Feeder, bot and publisher are processes, and the fakes they call live in this one.
    const cycle = () => new Promise<unknown>((settle, reject) => {
      const plan = {
        module: 'factory/feeder.ts', call: 'runCycle', world, secrets: worldSecrets(world),
        input: { githubApiBase: github.apiBase, clickupApiBase: clickup.apiBase }, publish: { apiBase: github.apiBase },
      };
      const child = spawn(process.execPath, [DRIVER, JSON.stringify(plan)], { env: { PATH: process.env.PATH, HOME: world.env.HOME }, stdio: ['ignore', 'pipe', 'inherit'] });
      let output = '';
      child.stdout.on('data', (chunk: Buffer) => { output += chunk.toString(); });
      child.on('error', reject);
      child.on('close', () => settle(output === '' ? null : JSON.parse(output)));
    });
    const told = (): string[] => (tracker === 'clickup' ? clickup.comments : github.comments).map((entry) => ('text' in entry ? entry.text : entry.body));
    const ticketState = (): string | string[] => (tracker === 'clickup' ? clickup.tasks[0]!.status : github.issues[0]!.labels);

    expect(await cycle()).toEqual({ ok: true, value: { word: 'question', detail: itemId } });
    const asked = itemOf(made, itemId);
    expect(asked).toMatchObject({ state: 'waiting', packetPath: packet, lastEnding: { word: 'question', tracker: 'written' } });
    expect(told()).toEqual([expect.stringMatching(new RegExp(`answer ${itemId} "approve"[^]*Change one file\\.`))]);
    expect(github.pulls).toEqual([]);

    const answered = spawnSync(process.execPath, [PROGRAM, 'answer', itemId, 'approve', '--repo', profile.clone], { env: world.env, encoding: 'utf8' });
    expect(answered).toMatchObject({ status: 0, stderr: '' });
    expect(await cycle()).toEqual({ ok: true, value: { word: 'published', detail: itemId } });

    expect(github.pulls).toHaveLength(1);
    const { number, head } = github.pulls[0]!;
    const ended = itemOf(made, itemId);
    expect(ended).toMatchObject({ state: 'review', attempt: 1, claim: null, pullRequest: number, branch: head, lastEnding: { word: 'published', tracker: 'written' } });
    expect(itemOf(made, `pr-${number}`)).toMatchObject({ state: 'review', source: itemId, headCommit: ended.headCommit });
    expect(readJson<PublishJob>(join(paths.jobs, `${ended.runId}.json`))).toMatchObject({ mode: 'open', questionId: asked.questionId, result: 'published' });
    expect(worldGit(world, world.remote, 'rev-parse', `refs/heads/${head}`)).toBe(ended.headCommit);
    expect(worldGit(world, world.remote, 'show', `${head}:src/new.ts`)).toContain('export const added = 1;');
    expect(told()).toHaveLength(2);
    expect(told()[1]).toContain(`/pull/${number}`);
    expect(ticketState()).toEqual(tracker === 'clickup' ? 'review' : ['review']);
    expect(stubRuns(world)).toHaveLength(2);
    expect(startsOfAll(made)).toBe(2);
    expectNoSecret(made, [JSON.stringify(stubRuns(world)), ...told(), JSON.stringify(github.pulls)]);
  }, 120_000);

  it('starts the publisher of the factory program by itself, which joins the lock and keeps the job open without a key', async () => {
    const made = await factory({ profile: { bots: { 'factory-ticket': { rule: 'ticket' } } }, body: 'STUB:write=src/new.ts|export const added = 1;\nSTUB:last=FACTORY-RESULT: done: built' });

    const end = await made.cycle({ runBot: worldRunBot });

    // The program has no seam for a vault, so it ends where the first call to GitHub would need the key.
    const { runId } = itemOf(made, 'github-12');
    expect(end).toMatchObject({ ok: false, reason: 'unpublished-work', detail: expect.stringMatching(new RegExp(`^${runId}: github-auth`)) });
    expect(readJson<PublishJob>(join(made.world.loaded.paths.jobs, `${runId}.json`))).toMatchObject({ step: null, result: null });
  }, 60_000);
});
