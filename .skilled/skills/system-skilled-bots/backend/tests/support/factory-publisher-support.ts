// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Publisher Test Support
// ───────────────────────────────────────────────────────────────────
//
// What every publisher suite file shares: the fake GitHub each test starts,
// the vault seam, one publish call, a publish that dies at a named point in
// this process or in a process of its own, the readers of the stored job,
// item, remote refs and push token files, and the worlds of a ticket run, a
// run on a pull request and a parked question. The publisher cases are split
// over several files only so Vitest can run them side by side; each test
// still builds its own world from nothing.

import { spawn } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { expect } from 'vitest';

import { takeGitBaseline } from '../../factory/commit-build.js';
import { itemFile, jobFile } from '../../factory/factory-state.js';
import { publishJob } from '../../factory/publisher.js';
import { RUN_TOKEN_FOLDER } from '../../lib/github-app.js';
import { writeNeedsYouItem } from '../../lib/needs-you.js';
import { readRunRecord, writeRunRecord } from '../../lib/run-record.js';
import { listSecrets } from '../../lib/secrets.js';
import { identityStatePaths } from '../../lib/state-root.js';
import {
  addPullRequestTree, makeFactoryWorld, secretReader, WORLD_APP, WORLD_IDENTITY, worldGit, writeFiles, writeItem, writeJob, writeSharedRun,
} from './factory-support.js';
import { startFakeGithub } from './fake-github.js';

import type { PublishInput, PublishPoint } from '../../factory/publisher.js';
import type { PublishJob, WorkItem } from '../../factory/records.js';
import type { NeedsYouAnswer } from '../../lib/needs-you.js';
import type { FactoryWorld, PullRequestTree } from './factory-support.js';
import type { FakeGithub, FakeGithubOptions, FakeRequest } from './fake-github.js';

// ───────────────────────────────────────────────────────────────────
// 1. CONSTANTS
// ───────────────────────────────────────────────────────────────────

const DRIVER = resolve(import.meta.dirname, 'factory-publish-driver.cjs');
export const BRANCH = 'factory/github-12-1';
/** A stored value that no token shape gives away. */
export const PLANTED = 'planted-value-7Qx2mLw9';

const running: FakeGithub[] = [];

// ───────────────────────────────────────────────────────────────────
// 2. FAKES AND PUBLISH
// ───────────────────────────────────────────────────────────────────

/** Close every fake GitHub the test started. Each suite file calls it after each test. */
export async function closeFakeGithubs(): Promise<void> {
  await Promise.all(running.splice(0).map((github) => github.close()));
}

export async function fakeGithub(world: FactoryWorld, options: Partial<FakeGithubOptions> = {}): Promise<FakeGithub> {
  const { appId, installationId } = WORLD_APP;
  const github = await startFakeGithub({ appId, installationId, publicKey: world.publicKey, ...options });
  running.push(github);
  return github;
}

export function vaultOf(world: FactoryWorld): NonNullable<PublishInput['vault']> {
  return {
    list: listSecrets,
    read: secretReader(world),
    known: () => ({ ok: true, value: new Map([[`vault:${WORLD_APP.keySecret}`, world.storedKey], ['vault:planted', PLANTED]]) }),
  };
}

export function publish(world: FactoryWorld, github: FakeGithub, extra: Partial<PublishInput> = {}): ReturnType<typeof publishJob> {
  return publishJob({
    checkout: world.loaded.profile.clone, jobId: 'run-1', env: world.env, vault: vaultOf(world),
    apiBase: github.apiBase, pushUrl: world.remote, ...extra,
  });
}

/** Leave a publish where a kill at the point would, without the cost of a second process. */
export async function breakAt(world: FactoryWorld, github: FakeGithub, at: PublishPoint, extra: Partial<PublishInput> = {}): Promise<void> {
  const onPoint = (point: PublishPoint): void => {
    if (point === at) throw new Error(`broken at ${at}`);
  };
  await expect(publish(world, github, { ...extra, onPoint })).rejects.toThrow(`broken at ${at}`);
}

/** Publish in a process of its own, which ends itself at the point when one is given. */
export function drive(world: FactoryWorld, github: FakeGithub, killAt: PublishPoint | null): Promise<{ signal: NodeJS.Signals | null; out: string; err: string }> {
  const input = {
    checkout: world.loaded.profile.clone, jobId: 'run-1', env: world.env, apiBase: github.apiBase, pushUrl: world.remote,
    secrets: { [WORLD_APP.keySecret]: world.storedKey }, killAt,
  };
  return new Promise((settle, reject) => {
    const child = spawn(process.execPath, [DRIVER, JSON.stringify(input)], { env: world.env, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    child.stdout.on('data', (chunk: Buffer) => { out += chunk.toString(); });
    child.stderr.on('data', (chunk: Buffer) => { err += chunk.toString(); });
    child.on('error', reject);
    child.on('close', (_, signal) => settle({ signal, out, err }));
  });
}

// ───────────────────────────────────────────────────────────────────
// 3. READERS
// ───────────────────────────────────────────────────────────────────

export const storedJob = (world: FactoryWorld, id = 'run-1'): PublishJob => JSON.parse(readFileSync(jobFile(world.loaded.paths, id), 'utf8')) as PublishJob;
export const storedItem = (world: FactoryWorld, id = 'github-12'): WorkItem => JSON.parse(readFileSync(itemFile(world.loaded.paths, id), 'utf8')) as WorkItem;
export const remoteRefs = (world: FactoryWorld): string => worldGit(world, world.remote, 'for-each-ref', '--format=%(refname) %(objectname)');
export const tokenFiles = (world: FactoryWorld): string[] => {
  const folder = join(identityStatePaths(world.loaded.paths.botsState, world.loaded.identity).base, RUN_TOKEN_FOLDER);
  return readdirSync(folder, { withFileTypes: true }).map((entry) => entry.name);
};

/** The requests that change something at GitHub. Asking for a token changes nothing. */
export const writes = (github: FakeGithub): FakeRequest[] =>
  github.requests.filter(({ method, path }) => method !== 'GET' && !path.endsWith('/access_tokens'));

// ───────────────────────────────────────────────────────────────────
// 4. WORLDS
// ───────────────────────────────────────────────────────────────────

/** A finished ticket run in the clone, with its item and its job. */
export function openWorld(input: { profile?: Record<string, unknown>; files?: Record<string, string>; item?: Partial<WorkItem>; job?: Partial<PublishJob> } = {}): FactoryWorld {
  const world = makeFactoryWorld(input.profile);
  writeSharedRun(world, 'run-1');
  writeItem(world, input.item);
  writeJob(world, input.job);
  writeFiles(world.loaded.profile.clone, input.files ?? { 'src/feature.ts': 'export const feature = 1;\n' });
  return world;
}

/** Commit files to the base branch before the bot runs, and make the job start there. */
export function addToBase(world: FactoryWorld, files: Record<string, string>): void {
  const { clone } = world.loaded.profile;
  writeFiles(clone, files);
  worldGit(world, clone, 'add', '-A');
  worldGit(world, clone, 'commit', '-q', '-m', 'chore: more');
  expect(takeGitBaseline({ loaded: world.loaded, env: world.env })).toMatchObject({ ok: true });
  writeJob(world, { baseCommit: worldGit(world, clone, 'rev-parse', 'HEAD') });
}

export interface UpdateWorld {
  world: FactoryWorld;
  tree: PullRequestTree;
  github: FakeGithub;
}

/** A finished run on pull request 1, in a linked worktree with one change. */
export async function updateWorld(input: { job?: Partial<PublishJob>; branch?: string; files?: Record<string, string> } = {}): Promise<UpdateWorld> {
  const world = makeFactoryWorld();
  const tree = addPullRequestTree(world, 'run-1', input.branch ?? BRANCH);
  writeItem(world, { id: 'pr-1', kind: 'pull-request', source: 'github-12', state: 'working', pullRequest: 1, branch: tree.branch, headCommit: tree.head });
  writeJob(world, {
    itemId: 'pr-1', botId: 'factory-fix', mode: 'update', workFolder: tree.folder, expectedHead: tree.head, pullRequest: 1, text: '', ...input.job,
  });
  writeFiles(tree.folder, input.files ?? { 'src/feature.ts': 'export const feature = 2;\n' });
  const github = await fakeGithub(world);
  github.pulls.push({ repository: WORLD_IDENTITY, head: tree.branch, base: 'main', title: 'Add a feature', number: 1, headSha: tree.head });
  return { world, tree, github };
}

/** A review of pull request 1, whose head stands on the remote. */
export function commentWorld(job: Partial<PublishJob> = {}): Promise<UpdateWorld> {
  return updateWorld({ job: { mode: 'comment', text: 'Two findings.', ...job } });
}

export function parkQuestion(world: FactoryWorld, answer: Partial<NeedsYouAnswer> | null, question = 'Plan 014 is ready. Do you approve it?', botId = 'factory-ticket'): void {
  const written = writeNeedsYouItem(world.loaded.paths.botsState, {
    id: 'ask-1', runId: 'ask-1', botId, identity: world.loaded.identity, question,
    options: ['approve', 'change', 'reject'], createdAt: '2026-12-22T10:00:00.000Z', expiresAt: '2026-12-29T10:00:00.000Z',
    evidence: [], prompt: 'The parked prompt.', specFolder: null,
    answer: answer === null ? null : { text: 'approve', answeredAt: '2026-12-22T11:00:00.000Z', by: 'ann', scope: 'once', surface: 'terminal', ...answer },
    resumeRequestId: null,
  });
  if (!written.ok) throw new Error(`${written.reason} ${written.detail ?? ''}`);
}

/** Mark the stored run as one that opted out of the locked start. */
export function optOut(world: FactoryWorld): void {
  const { botsState } = world.loaded.paths;
  const read = readRunRecord(botsState, world.loaded.identity, 'run-1');
  if (!read.ok) throw new Error(read.reason);
  const { record } = read.value;
  expect(writeRunRecord(botsState, { ...record, posture: { ...record.posture, lockedStart: false } })).toMatchObject({ ok: true });
}
