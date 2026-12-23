// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Work Folder Tests
// ───────────────────────────────────────────────────────────────────
//
// A publish from the tree of a bot, made by the runtime itself at the head of
// a pull request. The first part proves what reaches the branch, the second
// what a bot or a person can do in between and the last one a kill. No test
// reaches the login keychain or the real GitHub.

import { spawn } from 'node:child_process';
import { readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { isProtectedPath } from '../factory/diff-guard.js';
import { jobFile } from '../factory/factory-state.js';
import { publishJob } from '../factory/publisher.js';
import { createBotWorktree, finishBotWorktree, INSTRUCTION_FILES, WORKTREE_BASE_ENV } from '../lib/isolation.js';
import { writeNeedsYouItem } from '../lib/needs-you.js';
import { readRunRecord, writeRunRecord } from '../lib/run-record.js';
import { writeRecord } from './status-support.js';
import { startFakeGithub } from './support/fake-github.js';
import {
  commitToBase, makeFactoryWorld, WORLD_APP, WORLD_IDENTITY, worldGit, worldSecrets, worldVault, writeFiles, writeItem, writeJob,
} from './support/factory-support.js';
import { cleanupTemp, tempSkilledTree } from './support.js';

import type { PublishInput, PublishPoint } from '../factory/publisher.js';
import type { PublishJob } from '../factory/records.js';
import type { BotWorktree } from '../lib/isolation.js';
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
