// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Publisher Tests
// ───────────────────────────────────────────────────────────────────
//
// One publish job from its first check to its result, in each mode, against
// a bare repository and a fake GitHub on the loopback address. The last part
// ends a publish at every point where a real one could die and lets a second
// start finish it. No test reaches the login keychain or the real GitHub.

import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { commitTree, jobRef, readCommit, roundRef, takeGitBaseline } from '../factory/commit-build.js';
import { DESIGN_MAP_FILE } from '../factory/design-map.js';
import { acquireFactoryLock, itemFile, jobFile } from '../factory/factory-state.js';
import { commentMarker } from '../factory/outgoing-text.js';
import { publishJob } from '../factory/publisher.js';
import { planDigest } from '../factory/records.js';
import { RUN_TOKEN_FOLDER, runTokenFile } from '../lib/github-app.js';
import { writeNeedsYouItem } from '../lib/needs-you.js';
import { readRunRecord, writeRunRecord } from '../lib/run-record.js';
import { listSecrets } from '../lib/secrets.js';
import { identityStatePaths, recordFile, writeStateFile } from '../lib/state-root.js';
import { startFakeGithub } from './support/fake-github.js';
import {
  addPullRequestTree, makeFactoryWorld, placeOf, secretReader, WORLD_APP, WORLD_IDENTITY, worldGit, writeFiles, writeItem, writeJob, writeSharedRun,
} from './support/factory-support.js';
import { cleanupTemp, tempDir } from './support.js';

import type { ParityPublishJob, PublishInput, PublishPoint } from '../factory/publisher.js';
import type { PublishJob, WorkItem } from '../factory/records.js';
import type { NeedsYouAnswer } from '../lib/needs-you.js';
import type { FakeGithub, FakeGithubOptions, FakeRequest } from './support/fake-github.js';
import type { FactoryWorld, PullRequestTree } from './support/factory-support.js';

// ───────────────────────────────────────────────────────────────────
// 1. FIXTURES
// ───────────────────────────────────────────────────────────────────

const PROGRAM = resolve(import.meta.dirname, '..', '..', 'scripts', 'factory.cjs');
const DRIVER = resolve(import.meta.dirname, 'support', 'factory-publish-driver.cjs');
const BRANCH = 'factory/github-12-1';
const PACKET = 'specs/factory/001-tickets/001-feature';
/** A stored value that no token shape gives away. */
const PLANTED = 'planted-value-7Qx2mLw9';

const running: FakeGithub[] = [];

afterEach(async () => {
  await Promise.all(running.splice(0).map((github) => github.close()));
  cleanupTemp();
});

async function fakeGithub(world: FactoryWorld, options: Partial<FakeGithubOptions> = {}): Promise<FakeGithub> {
  const { appId, installationId } = WORLD_APP;
  const github = await startFakeGithub({ appId, installationId, publicKey: world.publicKey, ...options });
  running.push(github);
  return github;
}

function vaultOf(world: FactoryWorld): NonNullable<PublishInput['vault']> {
  return {
    list: listSecrets,
    read: secretReader(world),
    known: () => ({ ok: true, value: new Map([[`vault:${WORLD_APP.keySecret}`, world.storedKey], ['vault:planted', PLANTED]]) }),
  };
}

function publish(world: FactoryWorld, github: FakeGithub, extra: Partial<PublishInput> = {}): ReturnType<typeof publishJob> {
  return publishJob({
    checkout: world.loaded.profile.clone, jobId: 'run-1', env: world.env, vault: vaultOf(world),
    apiBase: github.apiBase, pushUrl: world.remote, ...extra,
  });
}

/** Leave a publish where a kill at the point would, without the cost of a second process. */
async function breakAt(world: FactoryWorld, github: FakeGithub, at: PublishPoint, extra: Partial<PublishInput> = {}): Promise<void> {
  const onPoint = (point: PublishPoint): void => {
    if (point === at) throw new Error(`broken at ${at}`);
  };
  await expect(publish(world, github, { ...extra, onPoint })).rejects.toThrow(`broken at ${at}`);
}

const storedJob = (world: FactoryWorld, id = 'run-1'): PublishJob => JSON.parse(readFileSync(jobFile(world.loaded.paths, id), 'utf8')) as PublishJob;
const storedItem = (world: FactoryWorld, id = 'github-12'): WorkItem => JSON.parse(readFileSync(itemFile(world.loaded.paths, id), 'utf8')) as WorkItem;
const remoteRefs = (world: FactoryWorld): string => worldGit(world, world.remote, 'for-each-ref', '--format=%(refname) %(objectname)');
const tokenFiles = (world: FactoryWorld): string[] => {
  const folder = join(identityStatePaths(world.loaded.paths.botsState, world.loaded.identity).base, RUN_TOKEN_FOLDER);
  return readdirSync(folder, { withFileTypes: true }).map((entry) => entry.name);
};

/** The requests that change something at GitHub. Asking for a token changes nothing. */
const writes = (github: FakeGithub): FakeRequest[] =>
  github.requests.filter(({ method, path }) => method !== 'GET' && !path.endsWith('/access_tokens'));

/** A finished ticket run in the clone, with its item and its job. */
function openWorld(input: { profile?: Record<string, unknown>; files?: Record<string, string>; item?: Partial<WorkItem>; job?: Partial<PublishJob> } = {}): FactoryWorld {
  const world = makeFactoryWorld(input.profile);
  writeSharedRun(world, 'run-1');
  writeItem(world, input.item);
  writeJob(world, input.job);
  writeFiles(world.loaded.profile.clone, input.files ?? { 'src/feature.ts': 'export const feature = 1;\n' });
  return world;
}

/** Commit files to the base branch before the bot runs, and make the job start there. */
function addToBase(world: FactoryWorld, files: Record<string, string>): void {
  const { clone } = world.loaded.profile;
  writeFiles(clone, files);
  worldGit(world, clone, 'add', '-A');
  worldGit(world, clone, 'commit', '-q', '-m', 'chore: more');
  expect(takeGitBaseline({ loaded: world.loaded, env: world.env })).toMatchObject({ ok: true });
  writeJob(world, { baseCommit: worldGit(world, clone, 'rev-parse', 'HEAD') });
}

interface UpdateWorld {
  world: FactoryWorld;
  tree: PullRequestTree;
  github: FakeGithub;
}

/** A finished run on pull request 1, in a linked worktree with one change. */
async function updateWorld(input: { job?: Partial<PublishJob>; branch?: string; files?: Record<string, string> } = {}): Promise<UpdateWorld> {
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
function commentWorld(job: Partial<PublishJob> = {}): Promise<UpdateWorld> {
  return updateWorld({ job: { mode: 'comment', text: 'Two findings.', ...job } });
}

function parkQuestion(world: FactoryWorld, answer: Partial<NeedsYouAnswer> | null, question = 'Plan 014 is ready. Do you approve it?', botId = 'factory-ticket'): void {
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
function optOut(world: FactoryWorld): void {
  const { botsState } = world.loaded.paths;
  const read = readRunRecord(botsState, world.loaded.identity, 'run-1');
  if (!read.ok) throw new Error(read.reason);
  const { record } = read.value;
  expect(writeRunRecord(botsState, { ...record, posture: { ...record.posture, lockedStart: false } })).toMatchObject({ ok: true });
}

// ───────────────────────────────────────────────────────────────────
// 2. A NEW PULL REQUEST
// ───────────────────────────────────────────────────────────────────

describe('open', () => {
  it('publishes a clean diff as one commit on one new branch with one pull request, once', async () => {
    const world = openWorld();
    const { clone } = world.loaded.profile;
    const github = await fakeGithub(world);
    expect(await publish(world, github)).toEqual({ ok: true, value: 'published' });

    const commit = worldGit(world, world.remote, 'rev-parse', BRANCH);
    expect(remoteRefs(world).split('\n')).toEqual([`refs/heads/${BRANCH} ${commit}`, `refs/heads/main ${world.base}`]);
    expect(worldGit(world, world.remote, 'rev-list', '--parents', '-n', '1', commit)).toBe(`${commit} ${world.base}`);
    expect(worldGit(world, world.remote, 'diff-tree', '-r', '--name-only', world.base, commit)).toBe('src/feature.ts');
    expect(worldGit(world, world.remote, 'show', '-s', '--format=%an <%ae>%n%B', commit)).toContain('chore(factory): apply github-12 attempt 1');
    expect(github.pulls).toMatchObject([{ head: BRANCH, base: 'main', title: 'Add a feature' }]);
    expect(storedJob(world)).toMatchObject({ step: 'finished', result: 'published' });
    expect(storedItem(world)).toMatchObject({ state: 'working', branch: BRANCH, headCommit: commit, pullRequest: 1 });
    expect(worldGit(world, clone, 'rev-parse', 'HEAD')).toBe(world.base);

    const sent = github.requests.length;
    expect(await publish(world, github)).toEqual({ ok: true, value: 'published' });
    expect(github.requests).toHaveLength(sent);
  });

  it('leaves no token in the job, the item or the answer, and none in a file', async () => {
    const world = openWorld();
    const github = await fakeGithub(world);
    const answer = await publish(world, github);
    expect(github.tokens.length).toBeGreaterThan(0);
    const kept = JSON.stringify([answer, storedJob(world), storedItem(world), worldGit(world, world.loaded.profile.clone, 'config', '--list')]);
    for (const { token } of github.tokens) expect(kept).not.toContain(token);
    expect(tokenFiles(world)).toEqual([]);
  });

  it('clears the token that a dead publish of another job left behind, also when it pushes nothing itself', async () => {
    const world = openWorld({ files: {} });
    const { paths, identity } = world.loaded;
    writeStateFile(runTokenFile(paths.botsState, identity, 'run-0'), {
      schemaVersion: 1, runId: 'run-0', repository: identity, host: 'github.com', token: 'ghs_fakeleftover',
      expiresAt: new Date(Date.now() + 3_600_000).toISOString(), pid: spawnSync('true').pid, pidStart: null,
    });
    expect(tokenFiles(world)).toEqual(['run-0.json']);
    expect(await publish(world, await fakeGithub(world))).toEqual({ ok: true, value: 'nothing-to-publish' });
    expect(tokenFiles(world)).toEqual([]);
  });

  it('ends with nothing-to-publish when nothing changed, and sends nothing', async () => {
    const world = openWorld({ files: {} });
    const github = await fakeGithub(world);
    const before = remoteRefs(world);
    expect(await publish(world, github)).toEqual({ ok: true, value: 'nothing-to-publish' });
    expect(storedJob(world).result).toBe('nothing-to-publish');
    expect(github.requests).toEqual([]);
    expect(remoteRefs(world)).toBe(before);
    expect(readCommit(placeOf(world), jobRef('run-1'))).toBeNull();
  });

  it('takes a number from the naming script, and keeps the branch when it starts again', async () => {
    const world = openWorld({ profile: { branchTemplate: 'worktrees/{number}-bot-{item}' } });
    const github = await fakeGithub(world, { failOnce: { status: 500, method: 'POST', path: /\/pulls$/ } });
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: 'github-unavailable' });
    expect(storedJob(world)).toMatchObject({ step: 'opened', result: null });
    expect(await publish(world, github)).toEqual({ ok: true, value: 'published' });
    expect(github.pulls).toMatchObject([{ head: 'worktrees/001-bot-github-12' }]);
    expect(remoteRefs(world).split('\n')).toHaveLength(2);
  });

  it('gives a second attempt a branch of its own', async () => {
    const world = openWorld({
      profile: { branchTemplate: 'worktrees/{number}-bot-{item}' },
      item: { attempt: 2, branch: 'worktrees/001-bot-github-12', headCommit: 'a'.repeat(40), pullRequest: 9 },
    });
    worldGit(world, world.loaded.profile.clone, 'update-ref', 'refs/remotes/origin/worktrees/001-bot-github-12', world.base);
    const github = await fakeGithub(world);
    expect(await publish(world, github)).toEqual({ ok: true, value: 'published' });
    expect(storedItem(world)).toMatchObject({ branch: 'worktrees/002-bot-github-12', pullRequest: 1 });
  });

  it.each<[string, Parameters<typeof openWorld>[0]]>([
    ['a stored name outside the template', { item: { branch: 'feature/x' }, job: { step: 'committed' } }],
    ['the branch of another attempt', { item: { branch: 'factory/github-12-7' }, job: { step: 'committed' } }],
    ['the base', { profile: { base: BRANCH } }],
    ['a name that git does not take', { profile: { branchTemplate: 'factory/{attempt}-{item}' }, item: { id: 'github-12.lock' }, job: { itemId: 'github-12.lock' } }],
  ])('refuses the branch when it is %s', async (_, input) => {
    const world = openWorld(input);
    const github = await fakeGithub(world);
    const before = remoteRefs(world);
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: 'refused:branch' });
    expect(remoteRefs(world)).toBe(before);
    expect(readCommit(placeOf(world), jobRef('run-1'))).toBeNull();
    expect(writes(github)).toEqual([]);
  });

  it('opens no second pull request when a person closed the first one', async () => {
    const world = openWorld();
    const github = await fakeGithub(world);
    await breakAt(world, github, 'after:opened');
    github.pulls[0].state = 'closed';
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: 'refused:pull-request-closed' });
    expect(storedJob(world).result).toBe('refused:pull-request-closed');
    expect(github.pulls).toHaveLength(1);
  });

  it('takes a linked pull request for done, also when a person merged it before the restart', async () => {
    const world = openWorld();
    const github = await fakeGithub(world);
    await breakAt(world, github, 'after:linked');
    github.pulls[0].state = 'closed';
    expect(await publish(world, github)).toEqual({ ok: true, value: 'published' });
    expect(storedItem(world).pullRequest).toBe(1);
    expect(github.pulls).toHaveLength(1);
  });

  it('does not take the pull request of another repository for its own', async () => {
    const world = openWorld();
    const github = await fakeGithub(world);
    github.pulls.push({ repository: WORLD_IDENTITY, head: BRANCH, base: 'main', title: 'Not ours', number: 1, headRepository: 'acme/other' });
    expect(await publish(world, github)).toEqual({ ok: true, value: 'published' });
    expect(storedItem(world).pullRequest).toBe(2);
  });

  it('leaves a remote branch of that name as it is', async () => {
    const world = openWorld();
    const github = await fakeGithub(world);
    worldGit(world, world.loaded.profile.clone, 'push', '-q', world.remote, `${world.base}:refs/heads/${BRANCH}`);
    const before = remoteRefs(world);
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: 'head-moved' });
    expect(storedJob(world).result).toBe('head-moved');
    expect(remoteRefs(world)).toBe(before);
    expect(writes(github)).toEqual([]);
  });

  it('refuses an App key in a file before any request and leaves the job for later', async () => {
    const world = openWorld();
    const github = await fakeGithub(world);
    const index = join(identityStatePaths(world.loaded.paths.botsState, world.loaded.identity).secrets, 'index.json');
    writeFileSync(index, readFileSync(index, 'utf8').replace('"keychain"', '"file"'));
    expect(await publish(world, github)).toEqual({ ok: false, reason: 'secret-in-file', detail: WORLD_APP.keySecret });
    expect(github.requests).toEqual([]);
    expect(storedJob(world)).toMatchObject({ step: null, result: null });
  });

  it('says in the pull request that the plan changed after it was approved', async () => {
    const spec = '| **Status** | Complete |\n';
    const files = { [`${PACKET}/spec.md`]: spec, [`${PACKET}/plan.md`]: 'New plan.\n' };
    for (const [approved, isChanged] of [['New plan.\n', false], ['Old plan.\n', true]] as const) {
      const world = openWorld({ files, item: { packetPath: PACKET, planDigest: planDigest(spec, approved) } });
      const github = await fakeGithub(world);
      expect(await publish(world, github)).toEqual({ ok: true, value: 'published' });
      const { body } = writes(github)[0].body as { body: string };
      expect(body.includes('The plan changed after it was approved.')).toBe(isChanged);
    }
  });
});

// ───────────────────────────────────────────────────────────────────
// 3. REFUSALS OF THE TREE
// ───────────────────────────────────────────────────────────────────

describe('refused tree', () => {
  const lines = (count: number): string => 'x\n'.repeat(count);
  const cases: Array<[word: string, arrange: (world: FactoryWorld, clone: string) => void]> = [
    ['diff-size', (_, clone) => writeFiles(clone, { 'src/long.ts': lines(1501) })],
    ['file-size', (_, clone) => writeFiles(clone, { 'src/big.ts': 'x'.repeat(1024 * 1024 + 1) })],
    ['submodule', (world, clone) => {
      mkdirSync(join(clone, 'src', 'nested'));
      worldGit(world, join(clone, 'src', 'nested'), 'init', '-q');
      writeFiles(join(clone, 'src', 'nested'), { 'a.ts': 'a\n' });
    }],
    ['symlink', (_, clone) => symlinkSync('../../x', join(clone, 'src', 'link'))],
    ['secret-file', (_, clone) => writeFiles(clone, { 'src/.env': 'A=b\n' })],
    ['protected-path', (_, clone) => writeFiles(clone, { '.github/workflows/x.yml': 'on: push\n' })],
    ['path-not-allowed', (_, clone) => writeFiles(clone, { 'docs/x.md': 'x\n' })],
    ['test-deleted', (world, clone) => {
      addToBase(world, { 'src/a.test.ts': 'test\n' });
      rmSync(join(clone, 'src', 'a.test.ts'));
    }],
    ['test-skipped', (_, clone) => writeFiles(clone, { 'src/a.test.ts': "it.skip('a', () => {});\n" })],
    ['secret', (_, clone) => writeFiles(clone, { 'src/a.ts': `const a = '${PLANTED}';\n` })],
    ['packet-unfinished', (world, clone) => {
      writeItem(world, { packetPath: PACKET });
      writeFiles(clone, { [`${PACKET}/spec.md`]: '| **Status** | Draft |\n' });
    }],
    ['git-head', (world, clone) => worldGit(world, clone, 'commit', '-q', '--allow-empty', '-m', 'chore: bot')],
    ['git-config', (world, clone) => worldGit(world, clone, 'config', 'core.sshCommand', 'touch x')],
    ['git-filter', (_, clone) => writeFiles(clone, { 'src/.gitattributes': '*.ts filter=x\n', 'src/a.ts': 'a\n' })],
    ['tree-build-failed', (world, clone) => {
      // A folder's tree, because without the root tree the profile read refuses before the build starts.
      const tree = worldGit(world, clone, 'rev-parse', `${world.base}:src`);
      rmSync(join(clone, '.git', 'objects', tree.slice(0, 2), tree.slice(2)));
    }],
  ];

  it.each(cases)('ends as %s with no commit, no push and no write to GitHub', async (word, arrange) => {
    const world = openWorld({ files: {} });
    arrange(world, world.loaded.profile.clone);
    const github = await fakeGithub(world);
    const before = remoteRefs(world);
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: `refused:${word}` });
    expect(storedJob(world).result).toBe(`refused:${word}`);
    expect(remoteRefs(world)).toBe(before);
    expect(readCommit(placeOf(world), jobRef('run-1'))).toBeNull();
    expect(writes(github)).toEqual([]);
  });

  it.each<[string, Parameters<typeof openWorld>[0]]>([
    ['the job text', { job: { text: `The key is ${PLANTED}.` } }],
    ['the job text in base64', { job: { text: `See ${Buffer.from(PLANTED).toString('base64')}` } }],
    ['the ticket title', { item: { title: `Use ${PLANTED}` } }],
    ['a file name', { files: { [`src/${PLANTED}.ts`]: 'a\n' } }],
  ])('sends no request that holds a stored value from %s', async (_, input) => {
    const world = openWorld(input);
    const github = await fakeGithub(world);
    const answer = await publish(world, github);
    expect(answer).toMatchObject({ ok: false, reason: 'refused:secret', detail: 'vault:planted' });
    expect(github.requests).toEqual([]);
    expect(remoteRefs(world).split('\n')).toHaveLength(1);
  });

  it.each([
    ['a stored value', `src/${PLANTED}.ts`, 'left out, because it holds a secret'],
    ['a line break', 'src/a\nrefused.ts', 'src/a refused.ts'],
  ])('answers without %s that a bot put in a file name', async (_, path, detail) => {
    const world = openWorld({ files: { 'src/.gitattributes': '*.ts filter=x\n', [path]: 'a\n' } });
    const answer = await publish(world, await fakeGithub(world));
    expect(answer).toEqual({ ok: false, reason: 'refused:git-filter', detail });
  });

  it('checks the stored commit again before it pushes', async () => {
    const world = openWorld();
    const github = await fakeGithub(world);
    await breakAt(world, github, 'after:committed');
    writeStateFile(world.loaded.paths.profile, { ...(JSON.parse(readFileSync(world.loaded.paths.profile, 'utf8')) as object), allowedPaths: ['lib/'] });
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: 'refused:path-not-allowed' });
    expect(remoteRefs(world).split('\n')).toHaveLength(1);
  });
});

// ───────────────────────────────────────────────────────────────────
// 4. FAILURES THAT LEAVE THE JOB
// ───────────────────────────────────────────────────────────────────

describe('failure', () => {
  const failures: Array<[string, { arrange?: (world: FactoryWorld) => void; github?: Partial<FakeGithubOptions>; input?: Partial<PublishInput>; profile?: Record<string, unknown> }]> = [
    ['baseline-missing', { arrange: (world) => rmSync(world.loaded.paths.gitBaseline) }],
    ['naming-failed', {
      profile: { branchTemplate: 'worktrees/{number}-bot-{item}' },
      arrange: (world) => void mkdirSync(join(world.loaded.profile.clone, '.git', 'worktrees-number.highwater')),
    }],
    ['push-failed', { input: { pushUrl: '/nonexistent-remote' } }],
    ['github-auth', { github: { installationId: 1 } }],
    ['github-permission-missing', { github: { refusePermission: 'contents' } }],
    ['github-unavailable', { github: { failOnce: { status: 500 } } }],
  ];

  it.each(failures)('%s keeps the result open for the next start', async (reason, { arrange, github: options, input, profile }) => {
    const world = openWorld({ profile });
    arrange?.(world);
    const github = await fakeGithub(world, options);
    expect(await publish(world, github, input)).toMatchObject({ ok: false, reason });
    expect(storedJob(world).result).toBeNull();
    expect(github.pulls).toEqual([]);
  });

  it('publishes at the next start after a tree build ran out of time', async () => {
    const world = openWorld();
    const github = await fakeGithub(world);
    expect(await publish(world, github, { treeTimeoutMs: 1 })).toMatchObject({ ok: false, reason: 'tree-build-timeout' });
    expect(storedJob(world)).toMatchObject({ step: 'checked', result: null });
    expect(readdirSync(world.loaded.paths.root)).not.toContain('commit-index');
    expect(github.requests).toEqual([]);
    // It also needs the lock, which the first start has to have given back.
    expect(await publish(world, github)).toEqual({ ok: true, value: 'published' });
  });

  it('says when the vault cannot be read or holds no App key', async () => {
    const world = openWorld();
    const github = await fakeGithub(world);
    const vault = vaultOf(world);
    const unread = { ok: false, reason: 'secret-store-unreadable', detail: 'locked' } as const;
    expect(await publish(world, github, { vault: { ...vault, known: () => unread } })).toEqual(unread);
    expect(await publish(world, github, { vault: { ...vault, read: () => unread } })).toEqual(unread);
    const none = { ok: false, reason: 'secret-unknown', detail: 'no such name' } as const;
    expect(await publish(world, github, { vault: { ...vault, read: () => none } })).toMatchObject({ ok: false, reason: 'github-auth' });
    expect(storedJob(world).result).toBeNull();
    expect(github.requests).toEqual([]);
  });

  it('names a job that is missing or no JSON', async () => {
    const world = openWorld();
    const github = await fakeGithub(world);
    expect(await publish(world, github, { jobId: 'run-2' })).toMatchObject({ ok: false, reason: 'job-missing' });
    expect(await publish(world, github, { jobId: '../run-1' })).toMatchObject({ ok: false, reason: 'job-missing' });
    writeFileSync(jobFile(world.loaded.paths, 'run-1'), '{"version":');
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: 'job-unreadable' });
  });

  // A disk that ignores case opens the job under this name, and on any other there is none.
  it('keeps the result of a job that is asked for in another case', async () => {
    const world = openWorld({ job: { step: 'finished', result: 'published' } });
    expect(await publish(world, await fakeGithub(world), { jobId: 'RUN-1' })).toMatchObject({ ok: false, reason: 'job-missing' });
    expect(storedJob(world).result).toBe('published');
  });

  it('ends a job that no later start could finish', async () => {
    const world = openWorld();
    const github = await fakeGithub(world);
    writeStateFile(jobFile(world.loaded.paths, 'run-1'), { ...storedJob(world), baseCommit: 'main' });
    expect(await publish(world, github)).toEqual({ ok: false, reason: 'refused:job-invalid', detail: 'baseCommit' });
    expect(storedJob(world).result).toBe('refused:job-invalid');
    writeJob(world, { botId: 'factory-other' });
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: 'refused:job-invalid', detail: 'botId' });
    writeStateFile(jobFile(world.loaded.paths, 'run-1'), { ...storedJob(world), id: 'run-7', result: null });
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: 'refused:job-invalid', detail: 'id' });
    writeJob(world);
    writeFileSync(itemFile(world.loaded.paths, 'github-12'), '{}');
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: 'refused:item-invalid' });
    expect(storedJob(world).result).toBe('refused:item-invalid');
  });

  it('writes to no other item when the stored one names another id', async () => {
    const world = openWorld();
    const other = writeItem(world, { id: 'github-13' });
    writeStateFile(itemFile(world.loaded.paths, 'github-12'), other);
    expect(await publish(world, await fakeGithub(world))).toEqual({ ok: false, reason: 'refused:item-invalid', detail: 'id' });
    expect(storedItem(world, 'github-13')).toEqual(other);
  });

  it('lets one process work at a time, and a child of the holder beside it', async () => {
    const world = openWorld();
    const github = await fakeGithub(world);
    const lock = acquireFactoryLock(world.loaded.paths.lock);
    if (!lock.ok) throw new Error(lock.reason);
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: 'locked' });
    expect(storedJob(world).step).toBeNull();
    expect(await drive(world, github, null)).toEqual({ signal: null, out: '{"ok":true,"value":"published"}', err: '' });
    lock.value.release();
  });
});

// ───────────────────────────────────────────────────────────────────
// 5. RUNS THAT STARTED UNLOCKED
// ───────────────────────────────────────────────────────────────────

describe('launch-unlocked', () => {
  const plant: Array<[string, (world: FactoryWorld) => void]> = [
    ['a run that opted out', optOut],
    ['a missing record', (world) => rmSync(recordFile(world.loaded.paths.botsState, world.loaded.identity, 'run-1'))],
    ['a damaged record', (world) => writeFileSync(recordFile(world.loaded.paths.botsState, world.loaded.identity, 'run-1'), '{}')],
  ];

  it.each(plant)('refuses an open job of %s before the clone is read', async (_, arrange) => {
    const world = openWorld();
    arrange(world);
    // Would end the job with another word if the clone were looked at first.
    rmSync(world.loaded.paths.gitBaseline);
    const github = await fakeGithub(world);
    const before = remoteRefs(world);
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: 'refused:launch-unlocked' });
    expect(storedJob(world).result).toBe('refused:launch-unlocked');
    expect(remoteRefs(world)).toBe(before);
    expect(github.requests).toEqual([]);
  });

  it.each(plant)('refuses a comment job of %s', async (_, arrange) => {
    const { world, github } = await commentWorld();
    arrange(world);
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: 'refused:launch-unlocked' });
    expect(github.requests).toEqual([]);
  });

  it('accepts a job that a person made by hand, which names no run', async () => {
    const world = openWorld({ job: { runId: null } });
    rmSync(recordFile(world.loaded.paths.botsState, world.loaded.identity, 'run-1'));
    expect(await publish(world, await fakeGithub(world))).toEqual({ ok: true, value: 'published' });
  });
});

// ───────────────────────────────────────────────────────────────────
// 6. WHAT A PERSON APPROVED
// ───────────────────────────────────────────────────────────────────

describe('approval', () => {
  const planned = { profile: { bots: { 'factory-ticket': { rule: 'ticket', stops: ['plan'] } } }, job: { questionId: 'ask-1' } };
  const answers: Array<[string, string, Partial<NeedsYouAnswer> | null | undefined]> = [
    ['published', 'approve by a person', {}],
    ['published', 'approve with a remark', { text: 'approve: go ahead' }],
    ['not-approved', 'no question on record', undefined],
    ['not-approved', 'a question without an answer', null],
    ['not-approved', 'a change', { text: 'change: smaller steps' }],
    ['not-approved', 'a reject', { text: 'reject' }],
    ['not-approved', 'a word that only begins like it', { text: 'approved? no, wait' }],
    ['not-approved', 'approve with the scope deny', { scope: 'deny' }],
    ['not-approved', 'approve by nobody', { by: null }],
    ['not-approved', 'approve by a standing grant', { grantId: 'grant-1' }],
  ];

  it.each(answers)('ends as %s for %s', async (result, _, answer) => {
    const world = openWorld(planned);
    if (answer !== undefined) parkQuestion(world, answer);
    const github = await fakeGithub(world);
    const before = remoteRefs(world);
    await publish(world, github);
    expect(storedJob(world).result).toBe(result);
    if (result === 'published') return;
    expect(remoteRefs(world)).toBe(before);
    expect(github.requests).toEqual([]);
  });

  it('does not publish a planned change that names no question', async () => {
    const world = openWorld({ ...planned, job: { questionId: null } });
    expect(await publish(world, await fakeGithub(world))).toMatchObject({ ok: false, reason: 'not-approved' });
  });

  it('takes no approval that a person gave to another bot', async () => {
    const world = openWorld(planned);
    parkQuestion(world, {}, 'May I rename the label?', 'factory-upkeep');
    expect(await publish(world, await fakeGithub(world))).toMatchObject({ ok: false, reason: 'not-approved' });
    expect(remoteRefs(world).split('\n')).toHaveLength(1);
  });

  it('refuses a job that names another bot than its run, whose stops would then not count', async () => {
    const world = openWorld({ profile: { bots: { ...planned.profile.bots, 'factory-upkeep': { rule: 'upkeep' } } }, job: { botId: 'factory-upkeep' } });
    expect(await publish(world, await fakeGithub(world))).toEqual({ ok: false, reason: 'refused:job-invalid', detail: 'botId' });
    expect(remoteRefs(world).split('\n')).toHaveLength(1);
  });

  const guarded = { profile: { bots: { 'factory-ticket': { rule: 'ticket', stops: ['protected-path'] } } }, job: { questionId: 'ask-1' } };
  const question = 'May I change docs/AGENTS.md?';

  it.each<[string, string, Partial<NeedsYouAnswer>]>([
    ['published', 'docs/AGENTS.md', {}],
    ['refused:protected-path', 'AGENTS.md', {}],
    ['not-approved', 'docs/AGENTS.md', { text: 'reject' }],
  ])('ends as %s for an edit of %s after the answer %j', async (result, path, answer) => {
    const world = openWorld({ ...guarded, files: { [path]: '# New rules\n' } });
    parkQuestion(world, answer, question);
    await publish(world, await fakeGithub(world));
    expect(storedJob(world).result).toBe(result);
  });

  it('asks no approval of that bot for a change of no protected path', async () => {
    const world = openWorld({ ...guarded, job: { questionId: null } });
    expect(await publish(world, await fakeGithub(world))).toEqual({ ok: true, value: 'published' });
  });

  it('opens no protected path for a bot without the stop, whatever a question says', async () => {
    const world = openWorld({ job: { questionId: 'ask-1' }, files: { 'docs/AGENTS.md': '# New rules\n' } });
    parkQuestion(world, {}, question);
    expect(await publish(world, await fakeGithub(world))).toMatchObject({ ok: false, reason: 'refused:protected-path' });
  });
});

// ───────────────────────────────────────────────────────────────────
// 7. A COMMIT ON A PULL REQUEST
// ───────────────────────────────────────────────────────────────────

describe('update', () => {
  it('adds one commit on the pull request head and leaves the clone as it was', async () => {
    const { world, tree, github } = await updateWorld({ job: { text: 'Fixed it, @octocat.' } });
    const { clone } = world.loaded.profile;
    const state = (): string[] => [worldGit(world, clone, 'rev-parse', 'HEAD'), worldGit(world, clone, 'status', '--porcelain', '--branch')];
    const before = state();
    expect(await publish(world, github)).toEqual({ ok: true, value: 'published' });

    const commit = worldGit(world, world.remote, 'rev-parse', tree.branch);
    expect(worldGit(world, world.remote, 'rev-list', '--parents', '-n', '1', commit)).toBe(`${commit} ${tree.head}`);
    // The link that the runner made is no change of the bot.
    expect(worldGit(world, world.remote, 'diff-tree', '-r', '--name-only', tree.head, commit)).toBe('src/feature.ts');
    expect(state()).toEqual(before);
    expect(storedItem(world, 'pr-1')).toMatchObject({ branch: tree.branch, headCommit: commit, pullRequest: 1 });
    expect(github.pulls).toHaveLength(1);
    expect(github.comments).toMatchObject([{ issue: 1, body: `>     Fixed it, @octocat.\n\n${commentMarker('run-1')}` }]);
  });

  it('finds its branch after the push when the item named none', async () => {
    const { world, tree, github } = await updateWorld();
    writeItem(world, { ...storedItem(world, 'pr-1'), branch: null });
    await breakAt(world, github, 'before:linked');
    const commit = worldGit(world, world.remote, 'rev-parse', tree.branch);
    github.pulls[0].headSha = commit;
    expect(await publish(world, github)).toEqual({ ok: true, value: 'published' });
    expect(storedItem(world, 'pr-1')).toMatchObject({ branch: tree.branch, headCommit: commit, pullRequest: 1 });
  });

  it('posts no comment for an empty text', async () => {
    const { world, github } = await updateWorld();
    expect(await publish(world, github)).toEqual({ ok: true, value: 'published' });
    expect(github.comments).toEqual([]);
  });

  it('ends with nothing-to-publish when the tree is the pull request head', async () => {
    const { world, github } = await updateWorld({ files: {}, job: { text: 'Nothing to do.' } });
    const before = remoteRefs(world);
    expect(await publish(world, github)).toEqual({ ok: true, value: 'nothing-to-publish' });
    expect(remoteRefs(world)).toBe(before);
    expect(writes(github)).toEqual([]);
  });

  it.each<[string, string, (made: UpdateWorld) => void]>([
    ['head-moved', 'a person pushed and GitHub shows it', ({ github }) => { github.pulls[0].headSha = 'b'.repeat(40); }],
    ['head-moved', 'a person pushed and GitHub does not show it yet', ({ world }) => {
      worldGit(world, world.remote, 'update-ref', `refs/heads/${BRANCH}`, world.base);
    }],
    ['refused:pull-request-foreign', 'the head is in another repository', ({ github }) => { github.pulls[0].headRepository = 'someone/widgets'; }],
    ['refused:pull-request-closed', 'the pull request is closed', ({ github }) => { github.pulls[0].state = 'closed'; }],
    ['refused:pull-request-closed', 'the pull request does not exist', ({ github }) => { github.pulls.pop(); }],
    ['refused:git-pointer', 'the tree points to another git folder', ({ tree, world }) => writeFileSync(join(tree.folder, '.git'), `gitdir: ${world.remote}\n`)],
  ])('ends as %s when %s', async (result, _, arrange) => {
    const made = await updateWorld();
    arrange(made);
    const before = remoteRefs(made.world);
    expect(await publish(made.world, made.github)).toMatchObject({ ok: false, reason: result });
    expect(storedJob(made.world).result).toBe(result);
    expect(remoteRefs(made.world)).toBe(before);
    expect(writes(made.github)).toEqual([]);
  });

  it('refuses a pull request branch that the template could not give', async () => {
    const { world, github } = await updateWorld({ branch: 'feature/x' });
    const before = remoteRefs(world);
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: 'refused:branch' });
    expect(remoteRefs(world)).toBe(before);
  });

  it('refuses a stored value in the comment before anything is pushed', async () => {
    const { world, github } = await updateWorld({ job: { text: PLANTED } });
    const before = remoteRefs(world);
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: 'refused:secret' });
    expect(remoteRefs(world)).toBe(before);
  });
});

// ───────────────────────────────────────────────────────────────────
// 8. A COMMENT
// ───────────────────────────────────────────────────────────────────

describe('comment', () => {
  it('posts one comment after two starts, and changes no ref', async () => {
    const { world, github } = await commentWorld();
    const before = remoteRefs(world);
    await breakAt(world, github, 'after:linked');
    // The comment is out, so what a person pushed since no longer matters.
    github.pulls[0].headSha = 'b'.repeat(40);
    expect(await publish(world, github)).toEqual({ ok: true, value: 'commented' });
    const sent = github.requests.length;
    expect(await publish(world, github)).toEqual({ ok: true, value: 'commented' });
    expect(github.requests).toHaveLength(sent);
    expect(github.comments).toMatchObject([{ issue: 1, body: `Two findings.\n\n${commentMarker('run-1')}` }]);
    expect(remoteRefs(world)).toBe(before);
    expect(readCommit(placeOf(world), jobRef('run-1'))).toBeNull();
  });

  it('looks at the head again when the comment was not posted yet', async () => {
    const { world, github } = await commentWorld();
    await breakAt(world, github, 'before:linked');
    github.pulls[0].headSha = 'b'.repeat(40);
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: 'head-moved' });
    expect(github.comments).toEqual([]);
  });

  it('does not take the marker inside the text of another job for its own', async () => {
    const { world, github } = await commentWorld({ id: 'run-0', runId: null, text: `Seen.\n\n${commentMarker('run-1')}\n\nMore.` });
    expect(await publish(world, github, { jobId: 'run-0' })).toEqual({ ok: true, value: 'commented' });
    writeJob(world, { itemId: 'pr-1', botId: 'factory-fix', mode: 'comment', expectedHead: github.pulls[0].headSha, pullRequest: 1 });
    expect(await publish(world, github)).toEqual({ ok: true, value: 'commented' });
    expect(github.comments).toHaveLength(2);
  });

  it('refuses an empty text and a missing item, and sends nothing', async () => {
    const { world, github } = await commentWorld();
    writeStateFile(jobFile(world.loaded.paths, 'run-1'), { ...storedJob(world), text: ' ' });
    expect(await publish(world, github)).toEqual({ ok: false, reason: 'refused:job-invalid', detail: 'text' });
    writeStateFile(jobFile(world.loaded.paths, 'run-1'), { ...storedJob(world), text: 'x', result: null });
    rmSync(itemFile(world.loaded.paths, 'pr-1'));
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: 'refused:item-missing' });
    expect(storedJob(world).result).toBe('refused:item-missing');
    expect(github.requests).toEqual([]);
  });

  it('refuses a stored value before any request', async () => {
    const { world, github } = await commentWorld({ text: `It prints ${PLANTED}.` });
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: 'refused:secret' });
    expect(github.requests).toEqual([]);
  });

  it('refuses a closed pull request', async () => {
    const { world, github } = await commentWorld();
    github.pulls[0].state = 'closed';
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: 'refused:pull-request-closed' });
    expect(writes(github)).toEqual([]);
  });
});

// ───────────────────────────────────────────────────────────────────
// 9. PROGRAM
// ───────────────────────────────────────────────────────────────────

describe('program', () => {
  function program(world: FactoryWorld, ...args: string[]): { code: number | null; out: string; err: string } {
    const run = spawnSync(process.execPath, [PROGRAM, ...args], { cwd: world.loaded.profile.clone, env: world.env, encoding: 'utf8' });
    return { code: run.status, out: run.stdout, err: run.stderr };
  }

  // Each of these answers comes before the vault is read, which the program could only do for real.
  it('maps each answer to its exit code', () => {
    const world = openWorld();
    const stored = (result: PublishJob['result']): void => void writeJob(world, { step: 'finished', result });
    for (const result of ['published', 'commented', 'nothing-to-publish'] as const) {
      stored(result);
      expect(program(world, 'publish', 'run-1')).toEqual({ code: 0, out: `${result}\n`, err: '' });
    }
    for (const result of ['refused:secret', 'head-moved', 'not-approved'] as const) {
      stored(result);
      expect(program(world, 'publish', 'run-1')).toEqual({ code: 4, out: '', err: `${result}\n` });
    }
    expect(JSON.parse(program(world, 'publish', 'run-1', '--json').out)).toEqual({ ok: false, reason: 'not-approved' });
    stored('published');
    expect(JSON.parse(program(world, 'publish', 'run-1', '--json').out)).toEqual({ ok: true, result: 'published' });

    const missing = program(world, 'publish', 'run-2');
    expect(missing).toMatchObject({ code: 1, out: '' });
    expect(missing.err).toMatch(/^job-missing: /);
    writeFileSync(jobFile(world.loaded.paths, 'run-1'), 'x');
    expect(program(world, 'publish', 'run-1')).toMatchObject({ code: 1, out: '' });
    expect(program(world, 'publish')).toMatchObject({ code: 2, out: '' });
    expect(program(world, 'publish', 'run-1', 'run-2')).toMatchObject({ code: 2, out: '' });
  });

  // The program reads the vault before it builds a tree, so a module hook gives this answer in the publisher's place.
  it('exits 1 for a tree build that ran out of time', () => {
    const asModule = (code: string): string => `data:text/javascript,${encodeURIComponent(code)}`;
    const answer = asModule("export const publishJob = async () => ({ ok: false, reason: 'tree-build-timeout' });");
    const hook = asModule(`import { registerHooks } from 'node:module';
      registerHooks({ resolve: (name, context, next) => name.endsWith('/factory/publisher.ts')
        ? { url: ${JSON.stringify(answer)}, shortCircuit: true } : next(name, context) });`);
    const world = openWorld();
    const hooked = { ...world, env: { ...world.env, NODE_OPTIONS: `--import ${hook}` } };
    expect(program(hooked, 'publish', 'run-1')).toEqual({ code: 1, out: '', err: 'tree-build-timeout\n' });
  });
});

// ───────────────────────────────────────────────────────────────────
// 10. RESTART
// ───────────────────────────────────────────────────────────────────

/** Publish in a process of its own, which ends itself at the point when one is given. */
function drive(world: FactoryWorld, github: FakeGithub, killAt: PublishPoint | null): Promise<{ signal: NodeJS.Signals | null; out: string; err: string }> {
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

describe('kill', () => {
  const around = (...steps: Array<PublishJob['step'] & string>): PublishPoint[] =>
    [...steps.flatMap((step): PublishPoint[] => [`before:${step}`, `after:${step}`]), 'after:finished'];
  const rows: Array<[PublishJob['mode'], PublishPoint]> = [
    ...around('checked', 'committed', 'pushed', 'opened', 'linked').map((point): [PublishJob['mode'], PublishPoint] => ['open', point]),
    ...around('checked', 'committed', 'pushed', 'linked').map((point): [PublishJob['mode'], PublishPoint] => ['update', point]),
    ...around('checked', 'linked').map((point): [PublishJob['mode'], PublishPoint] => ['comment', point]),
  ];

  async function arrange(mode: PublishJob['mode']): Promise<{ world: FactoryWorld; github: FakeGithub; parent: string }> {
    if (mode === 'open') {
      const world = openWorld();
      return { world, github: await fakeGithub(world), parent: world.base };
    }
    const { world, github, tree } = mode === 'update' ? await updateWorld({ job: { text: 'Fixed.' } }) : await commentWorld();
    return { world, github, parent: tree.head };
  }

  it.each(rows)('in %s mode at %s is finished by the next start', async (mode, point) => {
    const { world, github, parent } = await arrange(mode);
    expect(await drive(world, github, point)).toMatchObject({ signal: 'SIGKILL', out: '' });
    // The step is on disk before its action, or the next start would not know that the action may have happened.
    expect(storedJob(world).step).toBe(point.split(':')[1]);
    // The kill at the push comes while the token lies in its file, or finding none at the end would prove nothing.
    if (point.endsWith(':pushed')) expect(tokenFiles(world)).toEqual(['run-1.json']);
    // GitHub shows a pushed commit as the head of its pull request.
    if (mode === 'update') github.pulls[0].headSha = worldGit(world, world.remote, 'rev-parse', BRANCH);

    const result = mode === 'comment' ? 'commented' : 'published';
    expect(await publish(world, github)).toEqual({ ok: true, value: result });
    expect(storedJob(world)).toMatchObject({ step: 'finished', result });
    expect(worldGit(world, world.remote, 'rev-list', '--count', `${parent}..${BRANCH}`)).toBe(mode === 'comment' ? '0' : '1');
    expect(remoteRefs(world).split('\n')).toHaveLength(2);
    expect(github.pulls).toHaveLength(1);
    expect(github.comments).toHaveLength(mode === 'open' ? 0 : 1);
    if (mode !== 'comment') {
      const item = storedItem(world, mode === 'open' ? 'github-12' : 'pr-1');
      expect(item).toMatchObject({ pullRequest: 1, branch: BRANCH, headCommit: worldGit(world, world.remote, 'rev-parse', BRANCH) });
      expect(tokenFiles(world)).toEqual([]);
    }
  });
});

// ───────────────────────────────────────────────────────────────────
// 11. RULE FILES
// ───────────────────────────────────────────────────────────────────

describe('rule-file-edit', () => {
  const HUB = '.skilled/skills/sk-code/';
  const REGISTRY = `${HUB}sk-code-quality/assets/quality-defaults.json`;
  const CHECKLIST = '.skilled/skills/system-spec-kit/references/workflows/spec-folder-authoring-checklist.md';
  const ROW = { file: `hub:${CHECKLIST.slice('.skilled/skills/'.length)}`, hubRepo: true };
  const BOTS = { 'factory-ticket': { rule: 'ticket', stops: ['plan'] }, 'factory-fix': { rule: 'fix' }, 'factory-upkeep': { rule: 'upkeep' } };

  /** A finished run of a bot in a repository that holds the rules. */
  function ruleWorld(input: { botId: string; ruleChanges: boolean; files: Record<string, string>; registry?: string }): FactoryWorld {
    const bots = { ...BOTS, 'factory-standards': { rule: 'standards', ruleChanges: input.ruleChanges } };
    const world = makeFactoryWorld({ bots, allowedPaths: ['src/', '.skilled/skills/'] });
    addToBase(world, { [REGISTRY]: input.registry ?? JSON.stringify({ checklists: [ROW] }), [CHECKLIST]: '# Checklist\n', [`${HUB}SKILL.md`]: '# Rules\n' });
    writeSharedRun(world, 'run-1', input.botId);
    writeItem(world);
    writeJob(world, { botId: input.botId, baseCommit: worldGit(world, world.loaded.profile.clone, 'rev-parse', 'HEAD') });
    writeFiles(world.loaded.profile.clone, input.files);
    return world;
  }

  it.each<[string, string, boolean, Record<string, string>]>([
    ['the rule bot under .skilled/ without an entry', 'factory-standards', false, { '.skilled/notes.md': 'x\n' }],
    ['the rule bot under .skilled/bin/', 'factory-standards', false, { '.skilled/bin/x.cjs': 'x\n' }],
    ['the rule bot on a rule where rules may change', 'factory-standards', true, { [`${HUB}SKILL.md`]: 'x\n' }],
    ['the rule bot on a default row that the same tree takes out', 'factory-standards', true, { [CHECKLIST]: 'x\n', [REGISTRY]: '{"checklists":[]}' }],
    ['the upkeep bot on a rule', 'factory-upkeep', true, { [`${HUB}SKILL.md`]: 'x\n' }],
    ['the fixer on the file of a default row', 'factory-fix', true, { [CHECKLIST]: 'x\n' }],
  ])('refuses %s', async (_, botId, ruleChanges, files) => {
    const world = ruleWorld({ botId, ruleChanges, files });
    const github = await fakeGithub(world);
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: 'refused:rule-file-edit' });
    expect(remoteRefs(world).split('\n')).toHaveLength(1);
    expect(github.requests).toEqual([]);
  });

  it.each<[string, string, boolean, Record<string, string>]>([
    ['an approved ticket', 'factory-ticket', true, { [`${HUB}SKILL.md`]: 'x\n', [CHECKLIST]: 'x\n' }],
    ['the fixer where no rule is developed', 'factory-fix', false, { [CHECKLIST]: 'x\n' }],
    ['a code fix of the rule bot', 'factory-standards', true, { 'src/feature.ts': 'export const feature = 1;\n' }],
  ])('publishes the tree of %s', async (_, botId, ruleChanges, files) => {
    const world = ruleWorld({ botId, ruleChanges, files });
    parkQuestion(world, {}, 'May I change the rule?', botId);
    writeJob(world, { ...storedJob(world), questionId: 'ask-1' });
    expect(await publish(world, await fakeGithub(world))).toEqual({ ok: true, value: 'published' });
  });

  it('publishes nothing when the base commit has a registry it cannot read', async () => {
    const world = ruleWorld({ botId: 'factory-standards', ruleChanges: true, files: { 'src/a.ts': 'a\n' }, registry: '{"checklists":[{"file":"x.md"}]}' });
    expect(await publish(world, await fakeGithub(world))).toMatchObject({ ok: false, reason: 'refused:tree-build-failed' });
  });
});

// ───────────────────────────────────────────────────────────────────
// 12. A COMMIT THAT IS ALREADY BUILT
// ───────────────────────────────────────────────────────────────────

describe('source commit', () => {
  const CHECKED = 'feature/checkout';
  const FIX_BRANCH = 'factory/parity-86abc-1';
  const JOB = 'parity-86abc-1';
  const PAGE = 'src/Page.tsx';
  const COPY = '<main>\n  <span data-part="total" className="a">x</span>\n</main>\n';
  const MAP = JSON.stringify({
    version: 1,
    entries: {
      Checkout: { design: 'https://www.figma.com/design/abc/x?node-id=1-2', at: 'app:/checkout?fixture=design', root: 'main', parts: { Total: '[data-part="total"]' } },
    },
  });

  interface SourceWorld {
    world: FactoryWorld;
    github: FakeGithub;
    /** The commit of the person's branch that was checked. */
    start: string;
    source: string;
  }

  /** A kept repair round on a person's branch, while the clone stands on the base. */
  async function sourceWorld(files: Record<string, string>, job: Partial<ParityPublishJob> = {}): Promise<SourceWorld> {
    const world = makeFactoryWorld({ bots: { 'factory-parity': { rule: 'parity' } } });
    const { clone } = world.loaded.profile;
    addToBase(world, { [DESIGN_MAP_FILE]: MAP });
    const folder = join(tempDir('factory-round-'), 'tree');
    worldGit(world, clone, 'worktree', 'add', '-q', '--detach', folder, 'HEAD');
    writeFiles(folder, { [PAGE]: COPY });
    worldGit(world, folder, 'add', '-A');
    worldGit(world, folder, 'commit', '-q', '-m', 'feat: checkout');
    worldGit(world, folder, 'push', '-q', world.remote, `HEAD:refs/heads/${CHECKED}`);
    const start = worldGit(world, folder, 'rev-parse', 'HEAD');
    writeFiles(folder, files);
    worldGit(world, folder, 'add', '-A');
    const built = commitTree(placeOf(world), {
      tree: worldGit(world, folder, 'write-tree'), parent: start, message: 'fix: round', ref: roundRef('parity-86abc', '1', 1),
    });
    if (!built.ok) throw new Error(built.reason);
    writeSharedRun(world, 'run-1', 'factory-parity');
    writeItem(world, { id: 'parity-86abc', kind: 'parity', source: 'clickup' });
    const fields: Partial<ParityPublishJob> = {
      id: JOB, itemId: 'parity-86abc', botId: 'factory-parity', workFolder: '/nonexistent-tree', baseCommit: start,
      baseBranch: CHECKED, sourceCommit: built.value, text: 'Two layers fixed.', ...job,
    };
    writeJob(world, fields);
    return { world, github: await fakeGithub(world), start, source: built.value };
  }

  const FIXED = { [PAGE]: COPY.replace('"a"', '"b"') };
  const send = ({ world, github }: SourceWorld): ReturnType<typeof publishJob> => publish(world, github, { jobId: JOB });
  const bodyOf = (github: FakeGithub): string => (writes(github)[0].body as { body: string }).body;

  /** What a person does to the checked branch from another computer. */
  function pushElsewhere({ world }: SourceWorld, from: string, ...force: string[]): string {
    const folder = tempDir('factory-person-');
    worldGit(world, folder, 'clone', '-q', world.remote, '.');
    worldGit(world, folder, 'checkout', '-q', '-B', 'own', from);
    worldGit(world, folder, 'commit', '-q', '--allow-empty', '-m', 'feat: more');
    worldGit(world, folder, 'push', '-q', ...force, 'origin', `HEAD:refs/heads/${CHECKED}`);
    return worldGit(world, folder, 'rev-parse', 'HEAD');
  }

  it('pushes that very commit to a new branch and asks to merge it into the checked one', async () => {
    const made = await sourceWorld(FIXED);
    const { world, github, start, source } = made;
    const { clone } = world.loaded.profile;
    const head = worldGit(world, clone, 'rev-parse', 'HEAD');
    expect(await send(made)).toEqual({ ok: true, value: 'published' });
    expect(worldGit(world, world.remote, 'rev-parse', FIX_BRANCH, CHECKED).split('\n')).toEqual([source, start]);
    expect(github.pulls).toMatchObject([{ head: FIX_BRANCH, base: CHECKED }]);
    expect(bodyOf(github)).not.toContain('branch is now at');
    expect(storedItem(world, 'parity-86abc')).toMatchObject({ branch: FIX_BRANCH, headCommit: source, pullRequest: 1 });
    expect(readCommit(placeOf(world), jobRef(JOB))).toBeNull();
    expect(worldGit(world, clone, 'rev-parse', 'HEAD')).toBe(head);
    expect(tokenFiles(world)).toEqual([]);
  });

  it('names both commits once when the checked branch moved on, also after a restart', async () => {
    const made = await sourceWorld(FIXED);
    const { world, github, start } = made;
    const now = pushElsewhere(made, `origin/${CHECKED}`);
    await breakAt(world, github, 'before:opened', { jobId: JOB });
    expect(await send(made)).toEqual({ ok: true, value: 'published' });
    expect(bodyOf(github).split(`checked at ${start}, branch is now at ${now}`)).toHaveLength(2);
    expect(bodyOf(github)).toContain('Two layers fixed.');
    expect(worldGit(world, world.remote, 'rev-parse', CHECKED)).toBe(now);
  });

  it.each<[string, (made: SourceWorld) => void]>([
    ['rewritten', (made) => void pushElsewhere(made, 'origin/main', '--force')],
    ['deleted', ({ world }) => void worldGit(world, world.remote, 'update-ref', '-d', `refs/heads/${CHECKED}`)],
  ])('ends as head-moved when the checked branch was %s', async (_, arrange) => {
    const made = await sourceWorld(FIXED);
    arrange(made);
    const before = remoteRefs(made.world);
    expect(await send(made)).toMatchObject({ ok: false, reason: 'head-moved' });
    expect(remoteRefs(made.world)).toBe(before);
    expect(writes(made.github)).toEqual([]);
  });

  it.each<PublishPoint>(['after:checked', 'before:pushed', 'after:pushed', 'after:opened', 'after:linked'])('is published once after a stop at %s', async (point) => {
    const made = await sourceWorld(FIXED);
    await breakAt(made.world, made.github, point, { jobId: JOB });
    expect(await send(made)).toEqual({ ok: true, value: 'published' });
    expect(worldGit(made.world, made.world.remote, 'rev-parse', FIX_BRANCH)).toBe(made.source);
    expect(made.github.pulls).toHaveLength(1);
  });

  it.each<[string, Record<string, string>]>([
    ['measuring-attribute', { [PAGE]: COPY.replace('<span data-part="total"', '<b data-part="total"') }],
    ['fixture-switch', { ...FIXED, 'src/data.ts': "export const isWide = location.search.includes('fixture=design');\n" }],
    ['protected-path', { ...FIXED, [DESIGN_MAP_FILE]: '{}' }],
  ])('runs the guard again and refuses a round as %s', async (word, files) => {
    const made = await sourceWorld(files);
    expect(await send(made)).toMatchObject({ ok: false, reason: `refused:${word}` });
    expect(made.github.requests).toEqual([]);
  });

  it('lets a measuring attribute move in a file that the job lists for a copied component', async () => {
    const made = await sourceWorld({ [PAGE]: COPY.replace('<span data-part="total"', '<b data-part="total"') }, { oneOffFiles: [PAGE] });
    expect(await send(made)).toEqual({ ok: true, value: 'published' });
  });

  it.each<[string, string, (made: SourceWorld) => void]>([
    ['job-invalid', 'a commit that no round made', ({ world, start }) => {
      const other = worldGit(world, world.loaded.profile.clone, 'commit-tree', `${start}^{tree}`, '-p', start, '-m', 'x');
      writeJob(world, { ...storedJob(world, JOB), sourceCommit: other });
    }],
    ['job-invalid', 'a job that writes to a pull request', ({ world, start }) => {
      writeJob(world, { ...storedJob(world, JOB), mode: 'update', pullRequest: 1, expectedHead: start });
    }],
    ['tree-build-failed', 'a round on another start commit', ({ world }) => writeJob(world, { ...storedJob(world, JOB), baseCommit: worldGit(world, world.loaded.profile.clone, 'rev-parse', 'HEAD') })],
    ['git-head', 'a clone that left its recorded commit', ({ world }) => worldGit(world, world.loaded.profile.clone, 'commit', '-q', '--allow-empty', '-m', 'chore: bot')],
  ])('refuses as %s %s', async (word, _, arrange) => {
    const made = await sourceWorld(FIXED);
    arrange(made);
    const before = remoteRefs(made.world);
    expect(await send(made)).toMatchObject({ ok: false, reason: `refused:${word}` });
    expect(remoteRefs(made.world)).toBe(before);
    expect(made.github.requests).toEqual([]);
  });
});
