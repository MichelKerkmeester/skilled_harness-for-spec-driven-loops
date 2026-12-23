// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Feeder Restart Tests
// ───────────────────────────────────────────────────────────────────
//
// What the next cycle makes of one that died. The kill cases end a real
// process, because a thrown error leaves the pid alive that owns the lock and
// the claim. They run the stub bot and the real publisher against a loopback
// GitHub and a local remote. The other cases write down what a kill leaves at a
// place that has no checkpoint.

import { spawn } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync, utimesSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { parkedDigest } from '../factory/clone-prep.js';
import { runCycle } from '../factory/feeder.js';
import { itemFile } from '../factory/factory-state.js';
import { factoryRunEnv } from '../factory/host-check.js';
import { answerItem } from '../lib/answer.js';
import { needsYouExpiry, writeNeedsYouItem } from '../lib/needs-you.js';
import { claimRequest, queueFolders } from '../lib/request-queue.js';
import { requestIdFor } from '../lib/request-record.js';
import { identityStatePaths, writeStateFile } from '../lib/state-root.js';
import { clearSwitch, setSwitch } from '../lib/switches.js';
import { cleanupTemp } from './support.js';
import {
  makeFactoryWorld, moveRemoteBase, stubRuns, WORLD_APP, WORLD_CLICKUP_TOKEN, WORLD_IDENTITY, WORLD_TRACKERS, worldGit, worldRunBot, worldSecrets,
  worldVault, writeFiles, writeItem,
} from './support/factory-support.js';
import { startFakeGithub } from './support/fake-github.js';

import type { Checkpoint, FeederInput } from '../factory/feeder.js';
import type { BotJob, PublishJob, WorkItem } from '../factory/records.js';
import type { NeedsYouItem } from '../lib/needs-you.js';
import type { FactoryWorld } from './support/factory-support.js';
import type { FakeGithub } from './support/fake-github.js';

// ───────────────────────────────────────────────────────────────────
// 1. FIXTURES
// ───────────────────────────────────────────────────────────────────

const NOW = new Date('2026-12-22T12:00:00.000Z');
const AT = '2026-12-22T10:00:00.000Z';
const DRIVER = resolve(import.meta.dirname, 'support', 'factory-feeder-driver.cjs');
const PACKET = 'specs/factory/001-tickets/001-github-12';
const BUILD = [
  'STUB:write=src/new.ts|export const added = 1;',
  `STUB:write=${PACKET}/spec.md|| **Status** | Complete |`,
  `STUB:write=${PACKET}/plan.md|Change one file.`,
  'STUB:last=FACTORY-RESULT: done: built',
].join('\n');
const ASK = `${BUILD}\nSTUB:decide=Plan 001 is ready. Do you approve it?\nSTUB:option=approve\nSTUB:option=reject`;
const BLOCKED = 'STUB:last=FACTORY-RESULT: blocked: needs an account';

const fakes: FakeGithub[] = [];

afterEach(async () => {
  for (const fake of fakes.splice(0)) await fake.close();
  cleanupTemp();
});

interface Factory {
  world: FactoryWorld;
  github: FakeGithub;
  /** A cycle in this process, an hour later for each `hours`. */
  cycle(overrides?: Partial<FeederInput>, hours?: number): ReturnType<typeof runCycle>;
}

/** One factory with issue 12 in the trigger state. Its bot stops for its plan only when told to. */
async function factory(body: string, hasPlanStop = false): Promise<Factory> {
  const { tokenSecret: _none, ...tracker } = WORLD_TRACKERS.github;
  const bots = { 'factory-ticket': { rule: 'ticket', stops: hasPlanStop ? ['plan'] : [] }, 'factory-review': { rule: 'review' } };
  const world = makeFactoryWorld({ trackers: [tracker], bots }, { bots: true, tracker: 'github' });
  const github = await startFakeGithub({ appId: WORLD_APP.appId, installationId: WORLD_APP.installationId, publicKey: world.publicKey });
  fakes.push(github);
  github.permissions.set('maintainer', 'write');
  github.checkRuns.push({ repository: WORLD_IDENTITY, commit: world.base, name: 'ci', status: 'completed', conclusion: 'success' });
  addIssue(github, 12, body);
  const input: FeederInput = {
    checkout: world.loaded.profile.clone, env: world.env, ancestors: [], vault: worldVault(world), githubApiBase: github.apiBase,
    fetchUrl: world.remote, skilledTree: world.skilledTree, installer: { agentsDir: join(world.env.HOME as string, 'agents') }, runBot: worldRunBot,
  };
  return {
    world, github,
    cycle: (overrides = {}, hours = 0) => runCycle({ ...input, clock: () => new Date(NOW.getTime() + hours * 3_600_000), ...overrides }),
  };
}

function addIssue(github: FakeGithub, number: number, body: string): void {
  github.issues.push({ repository: WORLD_IDENTITY, number, title: 'Add a feature', body, author: 'maintainer', labels: ['ready'] });
  github.labelEvents.push({ repository: WORLD_IDENTITY, issue: number, event: 'labeled', label: 'ready', actor: 'maintainer', at: AT });
}

/** Run a cycle in a process of its own with the real publisher, killed at the checkpoint when one is given. */
function drive({ world, github }: Factory, killAt?: Checkpoint): Promise<{ signal: NodeJS.Signals | null; answer: unknown }> {
  const plan = {
    module: 'factory/feeder.ts', call: 'runCycle', world, secrets: worldSecrets(world), input: { githubApiBase: github.apiBase },
    now: NOW.toISOString(), publish: { apiBase: github.apiBase }, killAt,
  };
  return new Promise((settle, reject) => {
    const child = spawn(process.execPath, [DRIVER, JSON.stringify(plan)], { env: { PATH: process.env.PATH, HOME: world.env.HOME }, stdio: ['ignore', 'pipe', 'inherit'] });
    let output = '';
    child.stdout.on('data', (chunk: Buffer) => { output += chunk.toString(); });
    child.on('error', reject);
    child.on('close', (_code, signal) => settle({ signal, answer: output === '' ? null : JSON.parse(output) }));
  });
}

const killed = { signal: 'SIGKILL', answer: null };
const ended = (word: string) => ({ signal: null, answer: { ok: true, value: expect.objectContaining({ word }) } });
const stopAt = (point: Checkpoint): Partial<FeederInput> => ({ checkpoint: (name) => { if (name === point) throw new Error('stopped here'); } });

const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T;
const names = (folder: string): string[] => (existsSync(folder) ? readdirSync(folder).filter((name) => name.endsWith('.json')).sort() : []);
const itemOf = ({ world }: Factory, id = 'github-12'): WorkItem => readJson(itemFile(world.loaded.paths, id));
const foldersOf = ({ world }: Factory) => queueFolders(world.loaded.paths.botsState, world.loaded.identity);
const commentsOf = ({ github }: Factory, issue = 12): string[] => github.comments.filter((entry) => entry.issue === issue).map(({ body }) => body);

/** What a published ticket leaves, once each, however often its cycle died. */
function expectOnePublish(made: Factory, runs: number, comments: number): PublishJob {
  const { world, github } = made;
  const { paths } = world.loaded;
  const item = itemOf(made);
  expect(stubRuns(world)).toHaveLength(runs);
  expect(names(paths.jobs)).toEqual([`${item.runId}.json`]);
  expect(commentsOf(made)).toHaveLength(comments);
  expect(github.pulls).toHaveLength(1);
  const number = github.pulls[0]!.number;
  expect(item).toMatchObject({ state: 'review', attempt: 1, claim: null, pullRequest: number, lastEnding: { word: 'published', tracker: 'written' } });
  expect(names(paths.items)).toEqual(['github-12.json', `pr-${number}.json`]);
  expect(itemOf(made, `pr-${number}`)).toMatchObject({ state: 'review', source: 'github-12', branch: item.branch, headCommit: item.headCommit, fixAttempts: 0 });
  expect(item.headCommit).toMatch(/^[0-9a-f]{40}$/);
  return readJson<PublishJob>(join(paths.jobs, `${item.runId}.json`));
}

/** An item whose run parked with a question that a person answered, and an edit in the clone. */
function parkAnswered(made: Factory, item: Partial<WorkItem> = {}): { isKept: () => boolean; resumeId: string } {
  const { world, github } = made;
  const { paths, profile, identity } = world.loaded;
  addIssue(github, 7, 'Do it.');
  writeFiles(profile.clone, { 'src/parked.ts': 'export const parked = 1;\n' });
  const question: NeedsYouItem = {
    id: 'run-q', runId: 'run-q', botId: 'factory-ticket', identity, question: 'Do you approve it?', options: ['approve', 'reject'],
    createdAt: NOW.toISOString(), expiresAt: needsYouExpiry(NOW, 7), evidence: [], prompt: BLOCKED, specFolder: null, answer: null, resumeRequestId: null,
  };
  expect(writeNeedsYouItem(paths.botsState, question).ok).toBe(true);
  writeStateFile(paths.currentJob, {
    version: 1, itemId: 'github-7', kind: 'ticket', attempt: 1, requestKey: 'github-7:1', packetNumber: null, packetPath: null,
    base: 'main', baseCommit: world.base, workCommit: null, commands: { test: 'npm test' }, inputs: [], limits: {},
  });
  const digest = parkedDigest({ loaded: world.loaded, env: world.env });
  if (!digest.ok) throw new Error(digest.reason);
  writeItem(world, { id: 'github-7', state: 'waiting', runId: 'run-q', questionId: 'run-q', parkedDigest: digest.value, ...item });
  approve(made, 'run-q');
  return { isKept: () => existsSync(join(profile.clone, 'src', 'parked.ts')), resumeId: requestIdFor('factory-ticket', 'run-q') };
}

function approve({ world }: Factory, itemId: string): void {
  const stored = answerItem({
    checkoutRoot: world.loaded.profile.clone, itemId, text: 'approve', surface: 'terminal', actor: 'person', env: factoryRunEnv(world.loaded, world.env), now: NOW,
  });
  expect(stored).toMatchObject({ ok: true });
}

/** Claim a request as a process does that dies right after it. */
function claimAndDie(made: Factory, name: string): void {
  const folders = foldersOf(made);
  expect(claimRequest(folders, name).ok).toBe(true);
  // Without its owner and an hour old, it reads as the claim of a process that is gone.
  for (const file of readdirSync(folders.claimed).filter((entry) => entry !== name)) rmSync(join(folders.claimed, file), { recursive: true });
  const old = new Date(Date.now() - 3_600_000);
  utimesSync(join(folders.claimed, name), old, old);
}

// ───────────────────────────────────────────────────────────────────
// 2. KILLED PROCESS
// ───────────────────────────────────────────────────────────────────

describe('killed process', () => {
  it.each(['after-claim', 'after-prepare', 'after-handover', 'after-enqueue', 'after-run', 'after-job', 'after-publish'] as const)(
    'at %s leaves one run, one job, one comment and one pull request',
    async (point) => {
      const made = await factory(BUILD);

      expect(await drive(made, point)).toEqual(killed);
      await drive(made);
      await drive(made);

      const job = expectOnePublish(made, 1, 1);
      expect(job).toMatchObject({ id: itemOf(made).runId, mode: 'open', result: 'published' });
    },
  );

  it('goes on after a second and a third kill inside the recovery', async () => {
    const made = await factory(BUILD);

    for (const point of ['after-enqueue', 'after-prepare', 'after-run', 'after-job'] as const) expect(await drive(made, point)).toEqual(killed);
    await drive(made);

    expectOnePublish(made, 1, 1);
  });

  it('stays at the commit of the job file when the remote base moves while the request waits', async () => {
    const made = await factory(BUILD);
    const { profile, paths } = made.world.loaded;
    expect(await drive(made, 'after-enqueue')).toEqual(killed);
    const moved = moveRemoteBase(made.world, { 'specs/factory/001-tickets/001-other/spec.md': '# Other\n' });

    expect(await drive(made)).toEqual(ended('published'));

    expect(moved).not.toBe(made.world.base);
    expect(expectOnePublish(made, 1, 1).baseCommit).toBe(made.world.base);
    expect(readJson<BotJob>(paths.currentJob)).toMatchObject({ baseCommit: made.world.base, packetPath: PACKET });
    expect(worldGit(made.world, profile.clone, 'rev-parse', 'HEAD')).toBe(made.world.base);
  });

  it('asks once, resumes once and publishes once, with a kill in each half', async () => {
    const made = await factory(ASK, true);
    expect(await drive(made, 'after-run')).toEqual(killed);
    await drive(made);
    const item = itemOf(made);
    expect(item).toMatchObject({ state: 'waiting', lastEnding: { word: 'question', tracker: 'written' } });

    // What a kill right after the comment leaves: it is posted and nothing on disk says so.
    writeStateFile(itemFile(made.world.loaded.paths, item.id), { ...item, lastEnding: { ...item.lastEnding, tracker: 'pending' } });
    expect(await drive(made)).toEqual(ended('question-open'));
    expect(commentsOf(made)).toEqual([expect.stringMatching(/factory\.cjs" answer github-12 "approve" --repo "[^]*Change one file\./)]);
    expect(stubRuns(made.world)).toHaveLength(1);

    approve(made, item.questionId as string);
    expect(await drive(made, 'after-run')).toEqual(killed);
    await drive(made);
    await drive(made);
    expect(expectOnePublish(made, 2, 2).questionId).toBe(item.questionId);
  });

  it('says once that a plan with a secret was withheld', async () => {
    const made = await factory(ASK.replace('Change one file.', `Use ${WORLD_CLICKUP_TOKEN} here.`), true);
    expect(await drive(made, 'after-run')).toEqual(killed);
    await drive(made);
    const item = itemOf(made);
    writeStateFile(itemFile(made.world.loaded.paths, item.id), { ...item, lastEnding: { ...item.lastEnding, tracker: 'pending' } });
    await drive(made);

    expect(commentsOf(made)).toEqual([expect.stringMatching(/answer github-12 "approve"[^]*The plan was withheld/)]);
    expect(commentsOf(made)[0]).not.toContain(WORLD_CLICKUP_TOKEN);
  });
});

// ───────────────────────────────────────────────────────────────────
// 3. ANSWERED QUESTION
// ───────────────────────────────────────────────────────────────────

describe('lost resume', () => {
  it.each([
    ['whose answer names no request', false, 'waiting'],
    ['whose answer names one that is gone', true, 'waiting'],
    ['that its item names already', true, 'working'],
  ] as const)('%s is queued again on the files a person approved', async (_name, isNamed, state) => {
    const made = await factory('Do it.');
    const requestId = requestIdFor('factory-ticket', 'run-q');
    const { isKept, resumeId } = parkAnswered(made, { state, requestId: state === 'working' ? requestId : null });
    // The enqueue writes its mark first, so a kill inside it leaves the mark alone.
    rmSync(join(foldersOf(made).inbox, `${resumeId}.json`));
    if (!isNamed) {
      const file = join(identityStatePaths(made.world.loaded.paths.botsState, made.world.loaded.identity).needsYou, 'run-q.json');
      writeStateFile(file, { ...readJson<NeedsYouItem>(file), resumeRequestId: null });
    }
    const kinds: Array<string | undefined> = [];

    await made.cycle({ runBot: async (input) => {
      kinds.push(input.request?.kind);
      expect(isKept()).toBe(true);
      return { kind: 'completed', runId: 'run-2', recordPath: null, answer: 'FACTORY-RESULT: blocked: later' };
    } });

    expect(kinds).toEqual(['resume']);
    expect(itemOf(made, 'github-7')).toMatchObject({ attempt: 1, requestId: resumeId, runId: 'run-2', lastEnding: { word: 'blocked' } });
  });

  it('is not put away when a person answered before the question was recorded', async () => {
    const made = await factory(ASK, true);
    await expect(made.cycle(stopAt('after-run'))).rejects.toThrow('stopped here');
    const [question] = names(identityStatePaths(made.world.loaded.paths.botsState, made.world.loaded.identity).needsYou);
    expect(itemOf(made)).toMatchObject({ state: 'working', questionId: null });
    approve(made, (question as string).replace('.json', ''));

    await made.cycle({ publish: async () => 'not now' });

    expect(stubRuns(made.world)).toHaveLength(2);
    expect(itemOf(made)).toMatchObject({ state: 'working', attempt: 1, runId: expect.any(String) });
    expect(names(foldersOf(made).quarantine)).toEqual([]);
    expect(names(made.world.loaded.paths.jobs)).toEqual([`${itemOf(made).runId}.json`]);
  });
});

// ───────────────────────────────────────────────────────────────────
// 4. REQUEST
// ───────────────────────────────────────────────────────────────────

describe('request of a dead cycle', () => {
  it('that was claimed and never ran is put back and runs once', async () => {
    const made = await factory(BLOCKED);
    await expect(made.cycle(stopAt('after-enqueue'))).rejects.toThrow('stopped here');
    claimAndDie(made, `${itemOf(made).requestId}.json`);

    expect(await made.cycle()).toMatchObject({ ok: true, value: { word: 'request-pending' } });
    expect(stubRuns(made.world)).toEqual([]);
    await made.cycle({}, 1);
    expect(stubRuns(made.world)).toHaveLength(1);
    expect(itemOf(made)).toMatchObject({ state: 'waiting', attempt: 1, lastEnding: { word: 'blocked' } });
  });

  it('that was claimed to be put away is put away and holds nothing', async () => {
    const made = await factory(BLOCKED);
    await expect(made.cycle(stopAt('after-enqueue'))).rejects.toThrow('stopped here');
    const item = itemOf(made);
    const name = `${item.requestId}.json`;
    claimAndDie(made, name);
    // Its item ended, so nothing names the request any more and no drain will ask for it.
    writeItem(made.world, { ...item, state: 'failed', claim: null, requestId: null, lastEnding: { word: 'parked-changed', reason: '', runId: null, at: AT, tracker: 'written' } });

    await made.cycle();

    expect(names(foldersOf(made).claimed)).toEqual([]);
    expect(names(foldersOf(made).quarantine)).toContain(name);
    expect(itemOf(made)).toMatchObject({ attempt: 2, lastEnding: { word: 'blocked' } });
    expect(stubRuns(made.world)).toHaveLength(1);
  });

  it('that is done without a run record ends the item', async () => {
    const made = await factory(BLOCKED);
    await expect(made.cycle(stopAt('after-run'))).rejects.toThrow('stopped here');
    const { records } = identityStatePaths(made.world.loaded.paths.botsState, made.world.loaded.identity);
    for (const name of names(records)) rmSync(join(records, name));

    await made.cycle();
    expect(itemOf(made)).toMatchObject({ state: 'failed', attempt: 1, lastEnding: { word: 'run-record-missing' } });
    expect(stubRuns(made.world)).toHaveLength(1);
  });

  it.each(['after-claim', 'after-enqueue'] as const)('waits while its bot is paused, after an end at %s', async (point) => {
    const made = await factory(BLOCKED);
    const { paths, identity } = made.world.loaded;
    await expect(made.cycle(stopAt(point))).rejects.toThrow('stopped here');
    const before = itemOf(made);
    setSwitch(paths.botsState, identity, 'factory-ticket', 'paused');

    expect(await made.cycle()).toMatchObject({ ok: false, reason: 'bot-paused' });
    expect(itemOf(made)).toEqual(before);
    expect(names(foldersOf(made).quarantine)).toEqual([]);

    clearSwitch(paths.botsState, identity, 'factory-ticket', 'paused');
    await made.cycle();
    expect(itemOf(made)).toMatchObject({ attempt: 1, lastEnding: { word: 'blocked' } });
    expect(stubRuns(made.world)).toHaveLength(1);
  });

  it('waits in the inbox when its bot is paused while the clone is prepared', async () => {
    const made = await factory(BLOCKED);
    const { paths, identity } = made.world.loaded;
    const pause = (name: Checkpoint): void => { if (name === 'after-prepare') setSwitch(paths.botsState, identity, 'factory-ticket', 'paused'); };

    expect(await made.cycle({ checkpoint: pause })).toMatchObject({ ok: false, reason: 'bot-paused' });
    expect(itemOf(made)).toMatchObject({ state: 'working', attempt: 1 });
    expect(names(foldersOf(made).inbox)).toEqual([`${itemOf(made).requestId}.json`]);

    clearSwitch(paths.botsState, identity, 'factory-ticket', 'paused');
    await made.cycle();
    expect(itemOf(made)).toMatchObject({ attempt: 1, lastEnding: { word: 'blocked' } });
    expect(stubRuns(made.world)).toHaveLength(1);
  });

  it('keeps its attempt when the clone preparation noted work it could not keep', async () => {
    const made = await factory(BLOCKED);
    await expect(made.cycle(stopAt('after-claim'))).rejects.toThrow('stopped here');
    const item = itemOf(made);
    const note = { time: AT, from: 'working', to: 'working', reason: 'work-not-kept: submodule' };
    writeStateFile(itemFile(made.world.loaded.paths, item.id), { ...item, history: [...item.history, note] });

    await made.cycle();
    expect(itemOf(made)).toMatchObject({ attempt: 1, lastEnding: { word: 'blocked' } });
  });

  it('starts under a new claim when the profile names another bot since', async () => {
    const made = await factory(BLOCKED);
    await expect(made.cycle(stopAt('after-claim'))).rejects.toThrow('stopped here');
    const item = itemOf(made);
    writeStateFile(itemFile(made.world.loaded.paths, item.id), { ...item, claim: { botId: 'factory-old', workCommit: null } });

    expect(await made.cycle()).toMatchObject({ ok: true, value: { word: 'nothing-to-do' } });
    expect(itemOf(made)).toMatchObject({ state: 'queued', claim: null });
    await made.cycle();
    expect(itemOf(made)).toMatchObject({ attempt: 2, lastEnding: { word: 'blocked' } });
    expect(stubRuns(made.world)).toHaveLength(1);
  });
});
