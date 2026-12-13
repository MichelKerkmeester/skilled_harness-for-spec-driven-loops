// ───────────────────────────────────────────────────────────────────
// MODULE: Pull Request Step Tests
// ───────────────────────────────────────────────────────────────────
//
// The push-and-open step after a bot run, end to end through the runner and
// on its own: a local bare repository stands in for the remote and a
// loopback fake stands in for the GitHub API, with a key pair generated for
// this file. No real remote, App, key or token is used, and git runs with no
// system or global config, so nothing the host keeps is consulted.

import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { noticeKey, readQueueEntry } from '../lib/channel-queue.js';
import { ensureRunToken, runTokenFile } from '../lib/github-app.js';
import { deliverPullRequest, transportArgs, transportEnv } from '../lib/pull-request.js';
import { DEFAULT_GITHUB_KEY_SECRET_NAME } from '../lib/repo-config.js';
import { pullRequestLine, readRunRecord } from '../lib/run-record.js';
import { runBot } from '../lib/runner.js';
import { setSecret } from '../lib/secrets.js';
import { identityStatePaths } from '../lib/state-root.js';
import { BOTS_CLI, botWorld, commitAll, IDENTITY, writeBot } from './runner-support.js';
import { cleanupTemp, isolatedEnv, tempDir, tempRepo, writeConfig } from './support.js';
import { generateTestKeyPair, startFakeGithub } from './support/fake-github.js';

import type { PullRequestStepInput } from '../lib/pull-request.js';
import type { GithubConfig } from '../lib/repo-config.js';
import type { PullRequestEvidence, RunRecord } from '../lib/run-record.js';
import type { BotWorld } from './runner-support.js';
import type { FakeGithub, FakeGithubOptions } from './support/fake-github.js';

// ───────────────────────────────────────────────────────────────────
// 1. FIXTURES
// ───────────────────────────────────────────────────────────────────

const APP_ID = 4242;
const INSTALLATION_ID = 77;
const KEYS = generateTestKeyPair();
const FILE_VAULT = { platform: 'linux' as const };
const ORIGIN = `https://github.com/${IDENTITY}.git`;

const fakes: FakeGithub[] = [];

afterEach(async () => {
  for (const fake of fakes.splice(0)) await fake.close();
  cleanupTemp();
});

async function fake(options: Partial<FakeGithubOptions> = {}): Promise<FakeGithub> {
  const started = await startFakeGithub({ appId: APP_ID, installationId: INSTALLATION_ID, publicKey: KEYS.publicKey, ...options });
  fakes.push(started);
  return started;
}

function github(apiBase: string): GithubConfig {
  return { appId: APP_ID, installationId: INSTALLATION_ID, keySecret: DEFAULT_GITHUB_KEY_SECRET_NAME, apiBase };
}

/** Store the test key in a state root's file vault, as an operator pipes it in. */
function storeKey(stateRoot: string): void {
  const value = Buffer.from(KEYS.privateKey).toString('base64');
  const set = setSecret({ stateRoot, identity: IDENTITY, name: DEFAULT_GITHUB_KEY_SECRET_NAME, value, store: 'file', setBy: null, env: {}, ...FILE_VAULT });
  expect(set.ok).toBe(true);
}

function git(cwd: string, args: string[]): string {
  return execFileSync('git', ['-C', cwd, '-c', 'user.email=bots-test@example.invalid', '-c', 'user.name=bots test', ...args], {
    env: isolatedEnv(),
    encoding: 'utf8',
  }).trim();
}

/** A bare repository standing in for the GitHub remote. */
function bareRemote(): string {
  const remote = tempDir('bots-remote-');
  git(remote, ['init', '-q', '--bare']);
  return remote;
}

/** The branches a bare remote holds, by name, with their tips. */
function remoteHeads(remote: string): Record<string, string> {
  const listed = git(remote, ['for-each-ref', '--format=%(refname:short) %(objectname)', 'refs/heads']);
  return Object.fromEntries(listed.split('\n').filter((line) => line !== '').map((line) => line.split(' ') as [string, string]));
}

function commit(repo: string, file: string): string {
  writeFileSync(join(repo, file), `${file}\n`);
  git(repo, ['add', file]);
  git(repo, ['commit', '-q', '--no-verify', '-m', `add ${file}`]);
  return git(repo, ['rev-parse', 'HEAD']);
}

/** A checkout with an origin pointing at GitHub, a base commit, and a bot branch one commit past it. */
function botBranch(branch = 'bots/fix'): { repo: string; baseCommit: string } {
  const repo = tempRepo(ORIGIN);
  const baseCommit = commit(repo, 'base.txt');
  git(repo, ['branch', '-M', 'main']);
  if (branch !== 'main') git(repo, ['checkout', '-q', '-b', branch]);
  commit(repo, 'work.txt');
  return { repo, baseCommit };
}

function stepInput(repo: string, baseCommit: string, api: FakeGithub, remote: string, overrides: Partial<PullRequestStepInput> = {}): PullRequestStepInput {
  const stateRoot = tempDir('bots-pr-state-');
  storeKey(stateRoot);
  return {
    stateRoot,
    identity: IDENTITY,
    runId: 'run-20261213-pr',
    botId: 'fixer',
    workDir: repo,
    branch: 'bots/fix',
    baseCommit,
    base: 'main',
    github: github(api.apiBase),
    env: isolatedEnv(),
    pushUrl: remote,
    ...FILE_VAULT,
    ...overrides,
  };
}

function pullCalls(api: FakeGithub): number {
  return api.requests.filter((request) => request.method === 'POST' && request.path.endsWith('/pulls')).length;
}

/** A world whose config names the fake App, whose vault holds its key, and whose origin is on GitHub. */
function prWorld(api: FakeGithub): BotWorld {
  const world = botWorld({ SPECKIT_WORKTREE_BASE: tempDir('bots-wt-base-') });
  writeConfig(world.checkoutRoot, { identity: IDENTITY, github: github(api.apiBase) });
  git(world.checkoutRoot, ['remote', 'add', 'origin', ORIGIN]);
  commitAll(world.checkoutRoot);
  storeKey(world.stateRoot);
  return world;
}

function prBot(id: string, stub: string, extra = ''): string {
  return `---\nid: ${id}\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: worktree\ndeliver: pull-request\nbase: main\n${extra}---\nFix the notes.\n${stub}`;
}

function recordOf(world: BotWorld, runId: string): RunRecord {
  const read = readRunRecord(world.stateRoot, IDENTITY, runId);
  if (!read.ok) throw new Error(read.reason);
  return read.value.record;
}

function tokenFiles(stateRoot: string): string[] {
  const folder = join(identityStatePaths(stateRoot, IDENTITY).base, 'git-tokens');
  return existsSync(folder) ? readdirSync(folder) : [];
}

// ───────────────────────────────────────────────────────────────────
// 2. TESTS
// ───────────────────────────────────────────────────────────────────

describe('pull request step through the runner', () => {
  it('pushes the bot branch to the remote and opens one App pull request for it', async () => {
    const api = await fake({ account: 'acme' });
    const world = prWorld(api);
    const remote = bareRemote();
    writeBot(world, 'fixer', prBot('fixer', 'STUB:commit=fix.txt\n'));
    const outcome = await runBot(world.input('fixer', { senders: {}, pushUrl: remote }));
    expect(outcome.kind).toBe('completed');
    const record = recordOf(world, outcome.runId as string);
    const branch = record.evidence.branch as string;
    expect(record.evidence.pullRequest).toEqual({
      state: 'opened', reason: null, detail: null, branch, base: 'main', pushed: true, number: 1, url: 'https://github.com/acme/tool/pull/1',
    });
    expect(remoteHeads(remote)[branch]).toBe(git(world.checkoutRoot, ['rev-parse', `refs/heads/${branch}`]));
    expect(api.pulls).toEqual([{ repository: IDENTITY, head: branch, base: 'main', title: `stub work ${outcome.runId as string}`, number: 1 }]);
    expect(pullCalls(api)).toBe(1);
    expect(record.exit.reason).toBe('converged');
    expect(tokenFiles(world.stateRoot)).toEqual([]);
  }, 60_000);

  it('leaves the remote URL as it was and writes no credential or token into the checkout config', async () => {
    const api = await fake();
    const world = prWorld(api);
    writeBot(world, 'fixer', prBot('fixer', 'STUB:commit=fix.txt\n'));
    const before = git(world.checkoutRoot, ['config', '--get', 'remote.origin.url']);
    const outcome = await runBot(world.input('fixer', { senders: {}, pushUrl: bareRemote() }));
    const record = recordOf(world, outcome.runId as string);
    expect(record.evidence.pullRequest?.state).toBe('opened');
    const tree = record.evidence.worktreePath as string;
    expect(git(tree, ['config', '--get', 'remote.origin.url'])).toBe(before);
    expect(before).toBe(ORIGIN);
    const listed = git(tree, ['config', '--list']);
    expect(listed).not.toMatch(/^credential\./m);
    for (const issued of api.tokens) expect(listed).not.toContain(issued.token);
  }, 60_000);

  it('pushes nothing and opens nothing for a run that made no commit', async () => {
    const api = await fake();
    const world = prWorld(api);
    const remote = bareRemote();
    writeBot(world, 'idle', prBot('idle', ''));
    const outcome = await runBot(world.input('idle', { senders: {}, pushUrl: remote }));
    expect(outcome.kind).toBe('completed');
    const pull = recordOf(world, outcome.runId as string).evidence.pullRequest as PullRequestEvidence;
    expect(pull).toMatchObject({ state: 'none', reason: 'no-commits', pushed: false, number: null });
    expect(pullRequestLine(pull)).toBe('pr: none (no commits)');
    expect(remoteHeads(remote)).toEqual({});
    expect(api.requests).toEqual([]);
  }, 60_000);

  it('puts the pull request URL in the message a chat-linked bot is sent', async () => {
    const api = await fake();
    const world = prWorld(api);
    writeBot(world, 'chatty', prBot('chatty', 'STUB:commit=fix.txt\n', 'delivery: {targets: [telegram:42]}\n'));
    const outcome = await runBot(world.input('chatty', { senders: {}, pushUrl: bareRemote() }));
    const runId = outcome.runId as string;
    expect(recordOf(world, runId).evidence.pullRequest?.url).toBe('https://github.com/acme/tool/pull/1');
    const entry = readQueueEntry(world.stateRoot, IDENTITY, noticeKey(runId, 'telegram'));
    if (!entry.ok) throw new Error(entry.reason);
    expect(entry.value.text).toContain('pr: opened #1 https://github.com/acme/tool/pull/1');
  }, 60_000);

  it('ends what the child left running in its group before the token exists', async () => {
    const api = await fake();
    const world = prWorld(api);
    writeBot(world, 'lingers', prBot('lingers', 'STUB:grandchild=60\nSTUB:commit=fix.txt\n'));
    const outcome = await runBot(world.input('lingers', { senders: {}, pushUrl: bareRemote() }));
    expect(recordOf(world, outcome.runId as string).evidence.pullRequest?.state).toBe('opened');
    const pid = Number(readFileSync(join(world.home, 'stub-grandchild.pid'), 'utf8'));
    let alive = true;
    try {
      process.kill(pid, 0);
    } catch {
      alive = false;
    }
    if (alive) process.kill(pid, 'SIGKILL');
    expect(alive).toBe(false);
  }, 60_000);

  it('keeps the record of a bot that does not opt in free of any pull request field', async () => {
    const api = await fake();
    const world = prWorld(api);
    const outcome = await runBot(world.input('worktree-posture', { senders: {}, pushUrl: bareRemote() }));
    expect(outcome.kind).toBe('completed');
    expect(Object.keys(recordOf(world, outcome.runId as string).evidence)).not.toContain('pullRequest');
    expect(api.requests).toEqual([]);
  }, 60_000);
});

describe('pull request step', () => {
  it('refuses to push the base or a default branch and leaves the remote unchanged', async () => {
    const api = await fake();
    const remote = bareRemote();
    const main = botBranch('main');
    const onMain = await deliverPullRequest(stepInput(main.repo, main.baseCommit, api, remote, { branch: 'main' }));
    expect(onMain).toMatchObject({ state: 'refused', reason: 'push-protected-branch', pushed: false });
    const release = botBranch('release');
    const onBase = await deliverPullRequest(stepInput(release.repo, release.baseCommit, api, remote, { branch: 'release', base: 'release' }));
    expect(onBase).toMatchObject({ state: 'refused', reason: 'push-protected-branch' });
    expect(remoteHeads(remote)).toEqual({});
    expect(api.requests).toEqual([]);
  }, 60_000);

  it('pushes a second run on the same branch and updates the open pull request without a second create', async () => {
    const api = await fake();
    const remote = bareRemote();
    const { repo, baseCommit } = botBranch();
    const input = stepInput(repo, baseCommit, api, remote);
    expect(await deliverPullRequest(input)).toMatchObject({ state: 'opened', number: 1 });
    const tip = commit(repo, 'more.txt');
    const second = await deliverPullRequest({ ...input, runId: 'run-20261213-pr2' });
    expect(second).toMatchObject({ state: 'updated', number: 1, url: 'https://github.com/acme/tool/pull/1', pushed: true });
    expect(remoteHeads(remote)['bots/fix']).toBe(tip);
    expect(pullCalls(api)).toBe(1);
  }, 60_000);

  it('records a rejected push as push-failed with git\'s reason and never forces it', async () => {
    const api = await fake();
    const remote = bareRemote();
    const { repo, baseCommit } = botBranch();
    const other = tempRepo();
    git(other, ['fetch', '-q', repo, 'main:main']);
    git(other, ['checkout', '-q', '-b', 'bots/fix', 'main']);
    const theirs = commit(other, 'theirs.txt');
    git(other, ['push', '-q', remote, 'bots/fix']);
    const pull = await deliverPullRequest(stepInput(repo, baseCommit, api, remote));
    expect(pull).toMatchObject({ state: 'failed', reason: 'push-failed', pushed: false });
    expect(pull.detail).toMatch(/rejected|fetch first|non-fast-forward/);
    expect(remoteHeads(remote)['bots/fix']).toBe(theirs);
    expect(pullCalls(api)).toBe(0);
  }, 60_000);

  it('keeps the pushed branch and names the API error when the create call is refused', async () => {
    const api = await fake({ refuseCreate: 422 });
    const remote = bareRemote();
    const { repo, baseCommit } = botBranch();
    const pull = await deliverPullRequest(stepInput(repo, baseCommit, api, remote));
    expect(pull).toMatchObject({ state: 'failed', reason: 'pr-api-failed', pushed: true, number: null, detail: 'HTTP 422: Validation Failed' });
    expect(pullRequestLine(pull)).toBe('pr-failed: pr-api-failed: HTTP 422: Validation Failed');
    expect(remoteHeads(remote)['bots/fix']).toBe(git(repo, ['rev-parse', 'bots/fix']));
  }, 60_000);

  it('refuses a checkout whose own config could reroute the push, before any token is minted', async () => {
    const api = await fake();
    for (const [key, value] of [
      ['http.https://github.com/.proxy', 'http://127.0.0.1:9'],
      ['url.https://evil.example/.insteadOf', 'https://github.com/'],
      ['credential.helper', 'store'],
      [`remote.${'/tmp/stand-in'}.url`, 'https://evil.example/x.git'],
    ] as const) {
      const { repo, baseCommit } = botBranch();
      git(repo, ['config', key, value]);
      const remote = key.startsWith('remote.') ? '/tmp/stand-in' : bareRemote();
      const pull = await deliverPullRequest(stepInput(repo, baseCommit, api, remote));
      expect(pull, key).toMatchObject({ state: 'refused', reason: 'push-config-refused', pushed: false });
    }
    expect(api.requests).toEqual([]);
  }, 60_000);

  it('runs git with only the bots helper, pinned transport and no bot-run marker in its environment', async () => {
    const api = await fake();
    const { repo } = botBranch();
    // A helper the checkout names would answer first if the command line did not clear the list.
    git(repo, ['config', 'credential.helper', '!f() { echo username=bot; echo password=leaked; }; f']);
    const input = stepInput(repo, '0'.repeat(40), api, bareRemote());
    const held = await ensureRunToken({ ...input, repository: IDENTITY, github: input.github as GithubConfig });
    if (!held.ok) throw new Error(held.reason);
    const env = transportEnv(
      { ...isolatedEnv(), SKILLED_BOT_RUN_ID: 'child-run', AI_SESSION_CHILD: '1', HTTPS_PROXY: 'http://127.0.0.1:9', GIT_ASKPASS: '/bin/false' },
      input.stateRoot,
      IDENTITY,
    );
    expect(env).toMatchObject({ GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null', GIT_TERMINAL_PROMPT: '0', SKILLED_BOTS_IDENTITY: IDENTITY });
    for (const key of ['SKILLED_BOT_RUN_ID', 'AI_SESSION_CHILD', 'HTTPS_PROXY', 'GIT_ASKPASS']) expect(env[key], key).toBeUndefined();
    const args = transportArgs(input.runId, BOTS_CLI);
    const fill = spawnSync('git', ['-C', repo, ...args, 'credential', 'fill'], {
      env,
      input: `protocol=https\nhost=github.com\npath=${IDENTITY}.git\n\n`,
      encoding: 'utf8',
      timeout: 60_000,
    });
    expect(fill.status).toBe(0);
    expect(fill.stdout).toContain(`password=${held.value.token}`);
    expect(fill.stdout).not.toContain('leaked');
    expect(git(repo, ['config', '--get', 'remote.origin.url'])).toBe(ORIGIN);
    expect(existsSync(runTokenFile(input.stateRoot, IDENTITY, input.runId))).toBe(true);
  }, 60_000);
});
