// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Work Folder Tests
// ───────────────────────────────────────────────────────────────────
//
// A publish from the tree of a bot, made by the runtime itself at the head of
// a pull request. The first part proves what reaches the branch, the second
// what a bot or a person can do in between, the third a kill. After those come
// the fetch of a pull request head, the release of a tree nobody needs and what
// is read of the checks before such a run starts. No test reaches the login
// keychain or the real GitHub.

import { spawn } from 'node:child_process';
import { chmodSync, existsSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { dropPullRequestHead, fetchPullRequestHead, releaseTrees } from '../factory/clone-prep.js';
import { isProtectedPath } from '../factory/diff-guard.js';
import { jobFile } from '../factory/factory-state.js';
import { createGithubClient } from '../factory/github-client.js';
import { publishJob } from '../factory/publisher.js';
import { createBotWorktree, finishBotWorktree, INSTRUCTION_FILES, WORKTREE_BASE_ENV } from '../lib/isolation.js';
import { writeNeedsYouItem } from '../lib/needs-you.js';
import { AWAITING_DECISION, readRunRecord, writeRunRecord } from '../lib/run-record.js';
import { writeRecord } from './status-support.js';
import { generateTestKeyPair, startFakeGithub } from './support/fake-github.js';
import {
  commitToBase, makeFactoryWorld, WORLD_APP, WORLD_IDENTITY, worldGit, worldSecrets, worldVault, writeFiles, writeItem, writeJob,
} from './support/factory-support.js';
import { cleanupTemp, tempDir, tempSkilledTree } from './support.js';

import type { PullRequestHeadInput, ReleaseInput } from '../factory/clone-prep.js';
import type { PublishInput, PublishPoint } from '../factory/publisher.js';
import type { PublishJob, WorkItem } from '../factory/records.js';
import type { BotWorktree } from '../lib/isolation.js';
import type { RunRecord } from '../lib/run-record.js';
import type { FakeGithub } from './support/fake-github.js';
import type { FactoryWorld } from './support/factory-support.js';

// ───────────────────────────────────────────────────────────────────
// 1. FIXTURES
// ───────────────────────────────────────────────────────────────────

const DRIVER = resolve(import.meta.dirname, 'support', 'factory-publish-driver.cjs');
const BRANCH = 'factory/github-12-1';
const TEST_FILE = 'src/feature.test.ts';

const running: FakeGithub[] = [];

afterEach(async () => {
  await Promise.all(running.splice(0).map((github) => github.close()));
  cleanupTemp();
});

interface FixWorld {
  world: FactoryWorld;
  github: FakeGithub;
  tree: BotWorktree;
  /** The head of the pull request, where the tree was made. */
  work: string;
}

/** A finished run of the fixer in a tree that the runtime made, with the files the bot left there. */
async function fixWorld(files: Record<string, string>, question?: string): Promise<FixWorld> {
  const world = makeFactoryWorld({ bots: { 'factory-fix': { rule: 'fix', stops: ['protected-path'] } } });
  const { profile, paths, identity } = world.loaded;
  // The first is linked as one, and the second needs a folder that the runtime makes for it.
  writeFiles(profile.clone, { 'node_modules/pkg/index.js': 'module.exports = 1;\n', 'apps/web/node_modules/pkg/index.js': 'module.exports = 2;\n' });
  commitToBase(world, { 'src/base.ts': 'export const base = 1;\n' });
  worldGit(world, profile.clone, 'checkout', '-q', '--detach');
  writeFiles(profile.clone, { 'src/feature.ts': 'export const feature = 1;\n', [TEST_FILE]: "it('works', () => {});\n" });
  worldGit(world, profile.clone, 'add', '-A');
  worldGit(world, profile.clone, 'commit', '-q', '-m', 'feat: first');
  const work = worldGit(world, profile.clone, 'rev-parse', 'HEAD');
  worldGit(world, profile.clone, 'push', '-q', world.remote, `${work}:refs/heads/${BRANCH}`);
  worldGit(world, profile.clone, 'checkout', '-q', 'main');

  const made = createBotWorktree({
    checkoutRoot: profile.clone, skilledTree: tempSkilledTree(true), botId: 'factory-fix', workCommit: work,
    config: { worktreeSharedPaths: ['node_modules', 'apps/web/node_modules'] }, env: { ...world.env, [WORKTREE_BASE_ENV]: paths.trees },
  });
  if (!made.ok) throw new Error(`${made.reason} ${made.detail ?? ''}`);
  const tree = made.value;
  expect(tree.links).toHaveLength(2);
  const record = writeRecord(paths.botsState, {
    identity, botId: 'factory-fix', runId: 'run-1', dispatchedAt: '2026-12-22T10:00:00.000Z', repositoryPath: profile.clone,
  });
  const { path, branch, baseCommit, links, createdDirs, setupMs } = tree;
  expect(writeRunRecord(paths.botsState, {
    ...record,
    posture: { ...record.posture, isolation: 'worktree', sandbox: 'workspace-write' },
    evidence: {
      ...record.evidence, worktreePath: path, branch,
      worktree: { postureSource: 'definition', baseCommit, workCommit: work, links, createdDirs, setupMs, disposition: 'kept', keptReason: 'dirty', detail: null },
    },
  })).toMatchObject({ ok: true });

  writeItem(world, { id: 'pr-1', kind: 'pull-request', source: 'github-12', pullRequest: 1, branch: BRANCH, headCommit: work, claim: { botId: 'factory-fix', workCommit: work } });
  writeJob(world, {
    itemId: 'pr-1', botId: 'factory-fix', mode: 'update', workFolder: path, baseCommit: work, expectedHead: work, pullRequest: 1,
    text: 'Fixed.', questionId: question === undefined ? null : 'ask-1',
  });
  if (question !== undefined) {
    expect(writeNeedsYouItem(paths.botsState, {
      id: 'ask-1', runId: 'ask-1', botId: 'factory-fix', identity, question, options: ['approve', 'reject'],
      createdAt: '2026-12-22T10:00:00.000Z', expiresAt: '2026-12-29T10:00:00.000Z', evidence: [], prompt: 'The parked prompt.', specFolder: null,
      answer: { text: 'approve', answeredAt: '2026-12-22T11:00:00.000Z', by: 'ann', scope: 'once', surface: 'terminal' }, resumeRequestId: null,
    })).toMatchObject({ ok: true });
  }
  writeFiles(path, files);

  const { appId, installationId } = WORLD_APP;
  const github = await startFakeGithub({ appId, installationId, publicKey: world.publicKey });
  running.push(github);
  github.pulls.push({ repository: WORLD_IDENTITY, head: BRANCH, base: 'main', title: 'Add a feature', number: 1, headSha: work });
  return { world, github, tree, work };
}

function publish({ world, github }: FixWorld, extra: Partial<PublishInput> = {}): ReturnType<typeof publishJob> {
  return publishJob({
    checkout: world.loaded.profile.clone, jobId: 'run-1', env: world.env, vault: worldVault(world), apiBase: github.apiBase, pushUrl: world.remote, ...extra,
  });
}

const headOf = ({ world }: FixWorld): string => worldGit(world, world.remote, 'rev-parse', BRANCH);
const storedJob = ({ world }: FixWorld): PublishJob => JSON.parse(readFileSync(jobFile(world.loaded.paths, 'run-1'), 'utf8')) as PublishJob;
const changedOnRemote = (made: FixWorld): string[] =>
  worldGit(made.world, made.world.remote, 'diff-tree', '-r', '--name-only', made.work, headOf(made)).split('\n');

/** Put a commit of a person on the pull request's branch, as a push from another computer would. */
function pushAsPerson({ world, github, work }: FixWorld): string {
  const commit = worldGit(world, world.remote, 'commit-tree', `${work}^{tree}`, '-p', work, '-m', 'feat: by a person');
  worldGit(world, world.remote, 'update-ref', `refs/heads/${BRANCH}`, commit);
  github.pulls[0].headSha = commit;
  return commit;
}

/** End the job with the result and leave the branch and the pull request alone. */
async function expectEnd(made: FixWorld, result: string): Promise<void> {
  const before = headOf(made);
  expect(await publish(made)).toMatchObject({ ok: false, reason: result });
  expect(storedJob(made).result).toBe(result);
  expect(headOf(made)).toBe(before);
  expect(made.github.comments).toEqual([]);
}

const FIX = { 'src/feature.ts': 'export const feature = 2;\n' };

// ───────────────────────────────────────────────────────────────────
// 2. PUBLISH
// ───────────────────────────────────────────────────────────────────

describe('publish', () => {
  it('puts one commit on the work commit and leaves out the links and the folder of the runtime', async () => {
    const made = await fixWorld(FIX);
    const { world, work, tree } = made;
    expect(await publish(made)).toEqual({ ok: true, value: 'published' });
    const head = headOf(made);
    expect(worldGit(world, world.remote, 'rev-list', '--parents', '-n', '1', head)).toBe(`${head} ${work}`);
    expect(changedOnRemote(made)).toEqual(['src/feature.ts']);
    expect(worldGit(world, tree.path, 'rev-parse', 'HEAD')).toBe(work);
  });

  it('ends with nothing-to-publish for a tree the bot left as it was', async () => {
    const made = await fixWorld({});
    expect(await publish(made)).toEqual({ ok: true, value: 'nothing-to-publish' });
    expect(headOf(made)).toBe(made.work);
  });

  it('ends with nothing-to-publish when the runtime took the untouched tree away at the end of the run', async () => {
    const made = await fixWorld({});
    const { world, tree } = made;
    const { profile, paths, identity } = world.loaded;
    const finished = finishBotWorktree(profile.clone, tree, world.env);
    expect(finished.disposition).toBe('removed');
    const read = readRunRecord(paths.botsState, identity, 'run-1');
    if (!read.ok) throw new Error(read.reason);
    const { record } = read.value;
    expect(writeRunRecord(paths.botsState, {
      ...record, evidence: { ...record.evidence, worktree: { ...record.evidence.worktree!, ...finished } },
    })).toMatchObject({ ok: true });
    expect(await publish(made)).toEqual({ ok: true, value: 'nothing-to-publish' });
    expect(headOf(made)).toBe(made.work);
  });

  it.each<[string, (made: FixWorld) => void]>([
    ['a folder', ({ tree }) => {
      rmSync(tree.links[0]);
      writeFiles(tree.links[0], { 'evil.js': 'x\n' });
    }],
    ['a file', ({ tree }) => {
      rmSync(tree.links[1]);
      writeFileSync(tree.links[1], 'x\n');
    }],
    ['nothing', ({ tree }) => rmSync(tree.links[0])],
    ['a link in the place of the folder above it', ({ tree }) => {
      const [folder, moved] = [join(tree.path, 'apps', 'web'), join(tree.path, 'moved')];
      renameSync(folder, moved);
      symlinkSync('../moved', folder);
    }],
  ])('refuses as link-replaced when a recorded link became %s', async (_, replace) => {
    const made = await fixWorld(FIX);
    replace(made);
    await expectEnd(made, 'refused:link-replaced');
  });

  it.each<[string, string, (made: FixWorld) => void]>([
    ['git-pointer', 'stands on another branch', ({ world, tree }) => void worldGit(world, tree.path, 'checkout', '-q', '-b', 'other')],
    ['git-pointer', 'stands on no branch', ({ world, tree }) => void worldGit(world, tree.path, 'checkout', '-q', '--detach')],
    ['git-pointer', 'is gone', ({ tree }) => rmSync(tree.path, { recursive: true })],
    ['git-head', 'holds a commit of the bot', ({ world, tree }) => void worldGit(world, tree.path, 'commit', '-q', '--allow-empty', '-m', 'chore: bot')],
  ])('refuses as %s when the tree %s', async (word, _, arrange) => {
    const made = await fixWorld(FIX);
    arrange(made);
    await expectEnd(made, `refused:${word}`);
  });

  it('refuses a weakened test', async () => {
    const skipped = await fixWorld({ [TEST_FILE]: "it.skip('works', () => {});\n" });
    await expectEnd(skipped, 'refused:test-skipped');
    const deleted = await fixWorld(FIX);
    rmSync(join(deleted.tree.path, TEST_FILE));
    await expectEnd(deleted, 'refused:test-deleted');
    const renamed = await fixWorld({});
    renameSync(join(renamed.tree.path, TEST_FILE), join(renamed.tree.path, 'src', 'feature.txt'));
    await expectEnd(renamed, 'refused:test-deleted');
  });

  it('ends as head-moved when a person pushed before the check, with a question or without one', async () => {
    for (const question of [undefined, 'May I change docs/AGENTS.md?']) {
      const made = await fixWorld(FIX, question);
      const theirs = pushAsPerson(made);
      await expectEnd(made, 'head-moved');
      expect(headOf(made)).toBe(theirs);
    }
  });

  it('ends as head-moved when a person pushed between the check and the push', async () => {
    const made = await fixWorld(FIX);
    let theirs = '';
    const onPoint = (point: PublishPoint): void => {
      if (point === 'before:pushed') theirs = pushAsPerson(made);
    };
    expect(await publish(made, { onPoint })).toMatchObject({ ok: false, reason: 'head-moved' });
    expect(headOf(made)).toBe(theirs);
  });
});

// ───────────────────────────────────────────────────────────────────
// 3. PROTECTED PATHS
// ───────────────────────────────────────────────────────────────────

describe('publish of a protected path', () => {
  const EDIT = { 'docs/AGENTS.md': '# New rules\n' };

  it('publishes a path that a person approved by name, though no entry allows it', async () => {
    const made = await fixWorld({ ...FIX, ...EDIT }, 'May I change docs/AGENTS.md?');
    expect(await publish(made)).toEqual({ ok: true, value: 'published' });
    expect(changedOnRemote(made)).toEqual(['docs/AGENTS.md', 'src/feature.ts']);
  });

  it.each<[string, string, Record<string, string>, string | undefined]>([
    ['refused:path-not-allowed', 'one more path that nothing covers', { ...EDIT, 'docs/more.md': 'x\n' }, 'May I change docs/AGENTS.md?'],
    ['refused:protected-path', 'a question about a longer path', { 'AGENTS.md': '# New rules\n' }, 'May I change docs/AGENTS.md?'],
    ['refused:protected-path', 'a workflow file, approved or not', { '.github/workflows/ci.yml': 'on: push\n' }, 'May I change .github/workflows/ci.yml?'],
    ['not-approved', 'no question', EDIT, undefined],
  ])('ends as %s for %s', async (result, _, files, question) => {
    await expectEnd(await fixWorld(files, question), result);
  });

  it('protects every file that would lock a later run out of its own pull request', () => {
    const { anyFolder, fromRoot } = INSTRUCTION_FILES;
    const paths = [...anyFolder, ...anyFolder.map((name) => `docs/${name}`), ...fromRoot.map((entry) => (entry.endsWith('/') ? `${entry}x` : entry))];
    expect(paths.filter((path) => !isProtectedPath(path, []))).toEqual([]);
  });
});

// ───────────────────────────────────────────────────────────────────
// 4. RESTART
// ───────────────────────────────────────────────────────────────────

describe('restart', () => {
  it('finishes a publish that was killed after its push, with one commit and one comment', async () => {
    const made = await fixWorld(FIX);
    const { world, github, work } = made;
    const input = {
      checkout: world.loaded.profile.clone, jobId: 'run-1', env: world.env, apiBase: github.apiBase, pushUrl: world.remote,
      secrets: worldSecrets(world), killAt: 'after:pushed',
    };
    const signal = await new Promise((settle, reject) => {
      const child = spawn(process.execPath, [DRIVER, JSON.stringify(input)], { env: world.env, stdio: 'ignore' });
      child.on('error', reject);
      child.on('close', (_, by) => settle(by));
    });
    expect(signal).toBe('SIGKILL');
    const pushed = headOf(made);
    expect(pushed).not.toBe(work);
    github.pulls[0].headSha = pushed;

    expect(await publish(made)).toEqual({ ok: true, value: 'published' });
    expect(headOf(made)).toBe(pushed);
    expect(worldGit(world, world.remote, 'rev-list', '--count', `${work}..${BRANCH}`)).toBe('1');
    expect(github.comments).toHaveLength(1);
  });
});

// ───────────────────────────────────────────────────────────────────
// 5. PULL REQUEST HEAD
// ───────────────────────────────────────────────────────────────────

describe('fetch of a pull request head', () => {
  const REF = 'refs/factory/pull/1';

  /** A pull request whose head only the remote holds, as after a push from another computer. */
  function remoteHead() {
    const world = makeFactoryWorld();
    const { clone } = world.loaded.profile;
    const head = worldGit(world, world.remote, 'commit-tree', `${world.base}^{tree}`, '-p', world.base, '-m', 'feat: by a person');
    worldGit(world, world.remote, 'update-ref', 'refs/pull/1/head', head);
    const fetch = (fields: Partial<PullRequestHeadInput> = {}): ReturnType<typeof fetchPullRequestHead> => fetchPullRequestHead({
      loaded: world.loaded, env: world.env, number: 1, fetchUrl: world.remote,
      github: { withReadToken: async (_run, work) => ({ ok: true, value: await work() }) }, ...fields,
    });
    const state = (): string[] => ['HEAD', 'refs/heads/main', 'refs/remotes/origin/main'].map((ref) => worldGit(world, clone, 'rev-parse', ref))
      .concat(worldGit(world, clone, 'status', '--porcelain'));
    return { world, clone, head, fetch, state };
  }

  it('holds the head by a private ref, and leaves the files and branches of the clone alone', async () => {
    const { world, clone, head, fetch, state } = remoteHead();
    writeFiles(clone, { 'src/app.ts': 'edited\n' });
    const before = state();
    expect(await fetch({ headCommit: head })).toEqual({ ok: true, value: head });
    expect(worldGit(world, clone, 'rev-parse', REF)).toBe(head);
    expect(state()).toEqual(before);

    const drop = (): ReturnType<typeof dropPullRequestHead> => dropPullRequestHead({ loaded: world.loaded, env: world.env }, 1);
    expect(drop()).toEqual({ ok: true, value: null });
    expect(worldGit(world, clone, 'for-each-ref', 'refs/factory/')).toBe('');
    expect(drop()).toEqual({ ok: true, value: null });
  });

  it('ends as person-pushed for another head than the known one, also after a forced push', async () => {
    const { world, head, fetch } = remoteHead();
    expect(await fetch({ headCommit: world.base })).toMatchObject({ ok: false, reason: 'person-pushed', detail: expect.stringContaining(head) });
    worldGit(world, world.remote, 'update-ref', 'refs/pull/1/head', world.base);
    expect(await fetch({ headCommit: head })).toMatchObject({ ok: false, reason: 'person-pushed' });
  });

  it('ends as fetch-failed without the pull request or the token', async () => {
    const { fetch } = remoteHead();
    expect(await fetch({ number: 2 })).toMatchObject({ ok: false, reason: 'fetch-failed' });
    expect(await fetch({ github: { withReadToken: async () => ({ ok: false, reason: 'github-auth', detail: '401' }) } }))
      .toEqual({ ok: false, reason: 'fetch-failed', detail: 'github-auth: 401' });
  });

  it('gives the token to no git argument', async () => {
    const { world, head, fetch } = remoteHead();
    const { appId, installationId } = WORLD_APP;
    const keys = generateTestKeyPair();
    const github = await startFakeGithub({ appId, installationId, publicKey: keys.publicKey });
    running.push(github);
    const client = createGithubClient({ appId, installationId, repository: WORLD_IDENTITY, privateKey: keys.privateKey, apiBase: github.apiBase });
    const bin = tempDir('factory-bin-');
    const log = join(bin, 'args');
    writeFiles(bin, { git: `#!/bin/sh\nprintf '%s\\n' "$@" >> '${log}'\nPATH="\${PATH#*:}" exec git "$@"\n` });
    chmodSync(join(bin, 'git'), 0o755);
    expect(await fetch({ github: client, env: { ...world.env, PATH: `${bin}:${world.env.PATH}` } })).toEqual({ ok: true, value: head });

    expect(github.tokens).toHaveLength(1);
    const args = readFileSync(log, 'utf8');
    expect(args).toContain('+refs/pull/1/head:refs/factory/pull/1');
    expect(args).not.toContain(github.tokens[0].token);
  });
});

// ───────────────────────────────────────────────────────────────────
// 6. RELEASE
// ───────────────────────────────────────────────────────────────────

describe('release of a tree', () => {
  function recordOf({ world }: FixWorld): RunRecord {
    const read = readRunRecord(world.loaded.paths.botsState, world.loaded.identity, 'run-1');
    if (!read.ok) throw new Error(read.reason);
    return read.value.record;
  }

  function release(made: FixWorld, item: Partial<WorkItem>, job: Partial<PublishJob> | null, openPullRequests: number[] | null = [1]): ReturnType<typeof releaseTrees> {
    const { world, work } = made;
    const items = [writeItem(world, { id: 'pr-1', kind: 'pull-request', source: 'github-12', pullRequest: 1, branch: BRANCH, headCommit: work, ...item })];
    const jobs = job === null ? [] : [{ ...storedJob(made), ...job }];
    return releaseTrees({ loaded: world.loaded, env: world.env, items, jobs, openPullRequests } satisfies ReleaseInput);
  }

  /** The tree, its branch and its record are gone, and what its links led to is still there. */
  function expectGone(made: FixWorld): void {
    const { world, tree } = made;
    const { clone } = world.loaded.profile;
    expect(existsSync(tree.path)).toBe(false);
    expect(worldGit(world, clone, 'worktree', 'list', '--porcelain')).not.toContain(tree.branch);
    expect(worldGit(world, clone, 'for-each-ref', `refs/heads/${tree.branch}`)).toBe('');
    expect(recordOf(made).evidence.worktree).toMatchObject({ disposition: 'removed', keptReason: null });
    for (const folder of ['node_modules', 'apps/web/node_modules']) expect(existsSync(join(clone, folder, 'pkg/index.js'))).toBe(true);
  }

  function setKeptReason(made: FixWorld, keptReason: string): void {
    const record = recordOf(made);
    expect(writeRunRecord(made.world.loaded.paths.botsState, {
      ...record, evidence: { ...record.evidence, worktree: { ...record.evidence.worktree!, keptReason } },
    })).toMatchObject({ ok: true });
  }

  it.each<[string, Partial<WorkItem>, Partial<PublishJob> | null, number[] | null]>([
    ['its job was published', { state: 'review' }, { result: 'published' }, [1]],
    ['its job had nothing to publish', { state: 'failed' }, { result: 'nothing-to-publish' }, null],
    ['its pull request was merged', { state: 'done' }, null, null],
    ['its item failed and the pull request closed', { state: 'failed' }, { result: 'refused:secret' }, []],
  ])('removes it when %s', async (_, item, job, open) => {
    const made = await fixWorld(FIX);
    expect(release(made, item, job, open)).toEqual({ ok: true, value: [] });
    expectGone(made);
  });

  it.each<[string, Partial<WorkItem>, Partial<PublishJob> | null, number[] | null]>([
    ['its run is not settled', { state: 'working' }, {}, [1]],
    ['its job was refused and the pull request is open', { state: 'failed' }, { result: 'refused:secret' }, [1]],
    ['the open pull requests could not be read', { state: 'failed' }, { result: 'refused:secret' }, null],
    ['its item is another one', { id: 'pr-2', state: 'done', runId: 'run-2' }, null, []],
    ['only the job of an older run in a folder of that name was published', { state: 'waiting' }, { result: 'published', runId: 'run-0' }, [1]],
  ])('leaves it while %s', async (_, item, job, open) => {
    const made = await fixWorld(FIX);
    expect(release(made, item, job, open)).toEqual({ ok: true, value: [] });
    expect(readFileSync(join(made.tree.path, 'src/feature.ts'), 'utf8')).toBe(FIX['src/feature.ts']);
    expect(recordOf(made).evidence.worktree?.disposition).toBe('kept');
  });

  it('keeps a parked one while its question is open and removes it when the question ended without a resume', async () => {
    const made = await fixWorld(FIX);
    setKeptReason(made, AWAITING_DECISION);
    expect(release(made, { state: 'waiting' }, null)).toEqual({ ok: true, value: [] });
    expect(existsSync(made.tree.path)).toBe(true);
    expect(release(made, { state: 'failed' }, null)).toEqual({ ok: true, value: [] });
    expectGone(made);
  });

  it.each<[string, (made: FixWorld) => void]>([
    ['the links were taken away', ({ tree }) => { for (const link of tree.links) rmSync(link); }],
    ['git took its pointer file first', ({ tree }) => rmSync(join(tree.path, '.git'))],
    ['the folder was gone', ({ tree }) => rmSync(tree.path, { recursive: true })],
    ['git had forgotten the tree, before its branch went', ({ world, tree }) => void worldGit(world, world.loaded.profile.clone, 'worktree', 'remove', '--force', tree.path)],
    ['all was gone, before the record was marked', ({ world, tree }) => {
      const { clone } = world.loaded.profile;
      worldGit(world, clone, 'worktree', 'remove', '--force', tree.path);
      worldGit(world, clone, 'branch', '-q', '-D', tree.branch);
    }],
  ])('finishes one that was killed after %s', async (_, killed) => {
    const made = await fixWorld(FIX);
    killed(made);
    expect(release(made, { state: 'review' }, { result: 'published' })).toEqual({ ok: true, value: [] });
    expectGone(made);
  });

  it('names a tree that stands on another branch and leaves it', async () => {
    const made = await fixWorld(FIX);
    worldGit(made.world, made.tree.path, 'checkout', '-q', '-b', 'other');
    expect(release(made, { state: 'review' }, { result: 'published' })).toMatchObject({ ok: true, value: [expect.stringContaining('not-registered')] });
    expect(existsSync(made.tree.path)).toBe(true);
  });
});

// ───────────────────────────────────────────────────────────────────
// 7. CHECK READS
// ───────────────────────────────────────────────────────────────────

describe('reads of the checks', () => {
  const KEYS = generateTestKeyPair();
  const commit = 'c'.repeat(40);
  const at = { repository: WORLD_IDENTITY, commit };
  const failed = { ...at, name: 'test', status: 'completed' as const, conclusion: 'failure' };

  async function reader() {
    const { appId, installationId } = WORLD_APP;
    const github = await startFakeGithub({ appId, installationId, publicKey: KEYS.publicKey, account: WORLD_IDENTITY.split('/')[0] });
    running.push(github);
    const client = createGithubClient({ appId, installationId, repository: WORLD_IDENTITY, privateKey: KEYS.privateKey, apiBase: github.apiBase });
    return { github, client };
  }

  it('gives the suites of the commit, a workflow that never started among them', async () => {
    const { github, client } = await reader();
    expect(await client.checkSuites(commit)).toEqual({ ok: true, value: [] });
    github.checkSuites.push({ ...at, conclusion: 'startup_failure' }, { ...at, conclusion: null }, { ...at, commit: 'd'.repeat(40), conclusion: 'success' });
    expect(await client.checkSuites(commit)).toEqual({ ok: true, value: [{ conclusion: 'startup_failure' }, { conclusion: null }] });
  });

  it('gives the required checks of the protection and of a ruleset, each once', async () => {
    const { github, client } = await reader();
    expect(await client.requiredChecks('release/1')).toEqual({ ok: true, value: [] });
    github.requiredChecks.set('release/1', { protection: ['test', 'lint'], ruleset: ['lint', 'build'] });
    expect(await client.requiredChecks('release/1')).toEqual({ ok: true, value: ['test', 'lint', 'build'] });
  });

  it('gives the end of the log of the failed run and sends the log store no token', async () => {
    const { github, client } = await reader();
    // The cut falls inside the first character that is kept.
    const end = `${'é'.repeat(8_190)}\nend`;
    github.checkRuns.push({ ...failed, id: 1, conclusion: 'success', log: 'passed' }, { ...failed, id: 2, summary: 'One failed', log: `${'x'.repeat(100_000)}é${end}` });
    const details = await client.checkDetails(commit, 'test');
    expect(details).toEqual({ ok: true, value: { summary: 'One failed', log: { ok: true, value: end } } });
    expect(Buffer.byteLength(end)).toBe(16_384);
    expect(github.requests.at(-1)).toMatchObject({ path: '/log-store/2', authorization: null });
  });

  it('keeps the name and the summary when the log cannot be read', async () => {
    const { github, client } = await reader();
    github.checkRuns.push({ ...failed, id: 2 });
    expect(await client.checkDetails(commit, 'test')).toMatchObject({ ok: true, value: { summary: '', log: { ok: false } } });
    expect(await client.checkDetails(commit, 'lint')).toMatchObject({ ok: false });
  });

  it.each<[string, RegExp, (client: Awaited<ReturnType<typeof reader>>['client']) => Promise<unknown>]>([
    ['the suites', /\/check-suites$/, (client) => client.checkSuites(commit)],
    ['the branch', /\/branches\/main$/, (client) => client.requiredChecks('main')],
    ['the rules', /\/rules\/branches\/main$/, (client) => client.requiredChecks('main')],
    ['the failed run', /\/check-runs$/, (client) => client.checkDetails(commit, 'test')],
  ])('refuses and gives no empty list when the read of %s fails', async (_label, path, read) => {
    const { github, client } = await reader();
    for (const [answer, reason] of [[500, 'github-unavailable'], [403, 'github-permission-missing'], ['cut-off', 'github-unavailable']] as const) {
      github.failures.splice(0, 1, { path, answer });
      expect(await read(client)).toMatchObject({ ok: false, reason });
    }
  });
});
