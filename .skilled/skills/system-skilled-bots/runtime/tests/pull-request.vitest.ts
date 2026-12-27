// ───────────────────────────────────────────────────────────────────
// MODULE: Pull Request Step Tests
// ───────────────────────────────────────────────────────────────────
//
// The push-and-open step after a bot run, end to end through the runner and
// on its own: a local bare repository stands in for the remote and a
// loopback fake stands in for the GitHub API, with a key pair generated for
// this file. No real remote, App, key or token is used, and git runs with no
// system or global config, so nothing the host keeps is consulted.

import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { noticeKey, readQueueEntry } from '../lib/channel-queue.js';
import { deliveryMessage } from '../lib/delivery.js';
import { ensureRunToken, runTokenFile } from '../lib/github-app.js';
import { commitSubject, CONFIG_CHANGED_NOTICE_SUFFIX, configBaseline, deliverPullRequest, gitPins, pushArgs, readConfigBaseline, sweepConfigBaselines, transportArgs, transportEnv, writeConfigBaseline } from '../lib/pull-request.js';
import { DEFAULT_GITHUB_KEY_SECRET_NAME } from '../lib/repo-config.js';
import { listNeedsYouItems, readNeedsYouItem } from '../lib/needs-you.js';
import { enqueueFromCheckout, listInbox, queueFolders } from '../lib/request-queue.js';
import { failureNoticeQuestion } from '../lib/routine-state.js';
import { pullRequestLine, readRunRecord, RUNNER_KILLED } from '../lib/run-record.js';
import { runBot } from '../lib/runner.js';
import { setSecret } from '../lib/secrets.js';
import { identityStatePaths } from '../lib/state-root.js';
import { approveBots, BOTS_CLI, botWorld, commitAll, IDENTITY, stubRunCount, waitFor, writeBot } from './runner-support.js';
import { statusWorld, writeRecord } from './status-support.js';
import { cleanupTemp, isolatedEnv, tempDir, tempRepo, writeConfig } from './support.js';
import { generateTestKeyPair, startFakeGithub } from './support/fake-github.js';

import type { ChildProcess } from 'node:child_process';

import type { PullRequestStepInput } from '../lib/pull-request.js';
import type { GithubConfig } from '../lib/repo-config.js';
import type { PullRequestEvidence, PullRequestState, RunRecord } from '../lib/run-record.js';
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

/**
 * One end of the pull request step, with the fields its line never reads filled in.
 * An opened or updated pull request carries the number and url the line prints.
 */
function pullEnd(state: PullRequestState, pushed: boolean, reason: string | null, detail: string | null): PullRequestEvidence {
  const opened = state === 'opened' || state === 'updated';
  return {
    state,
    reason: opened ? null : reason,
    detail: opened ? null : detail,
    branch: 'bots/fix',
    base: 'main',
    pushed,
    number: opened ? 3 : null,
    url: opened ? 'https://github.com/acme/tool/pull/3' : null,
  };
}

/** A failed create call whose push already landed, and the words that evidence reads as. */
const PUSHED_FAILURE = pullEnd('failed', true, 'pr-api-failed', 'HTTP 422: Validation Failed');
const PUSHED_FAILURE_LINE = 'pr-failed (branch pushed): pr-api-failed: HTTP 422: Validation Failed';

/**
 * Every end the step reaches, by whether the branch landed, so no end can drift from its
 * words: the marker appears exactly when the branch was pushed on a failed, refused or
 * skipped end, and never on an opened, updated or none one.
 */
const PULL_LINE_ROWS: Array<{ name: string; pull: PullRequestEvidence; line: string }> = [
  { name: 'an opened pull request whose branch landed', pull: pullEnd('opened', true, null, null), line: 'pr: opened #3 https://github.com/acme/tool/pull/3' },
  { name: 'an opened pull request that records no push', pull: pullEnd('opened', false, null, null), line: 'pr: opened #3 https://github.com/acme/tool/pull/3' },
  { name: 'an updated pull request whose branch landed', pull: pullEnd('updated', true, null, null), line: 'pr: updated #3 https://github.com/acme/tool/pull/3' },
  { name: 'an updated pull request that records no push', pull: pullEnd('updated', false, null, null), line: 'pr: updated #3 https://github.com/acme/tool/pull/3' },
  { name: 'nothing to push after the branch landed', pull: pullEnd('none', true, 'no-commits', null), line: 'pr: none (no commits)' },
  { name: 'nothing to push with no push recorded', pull: pullEnd('none', false, 'no-commits', null), line: 'pr: none (no commits)' },
  { name: 'a skipped end after the branch landed', pull: pullEnd('skipped', true, 'stopping', 'the process is ending, so no token was minted'), line: 'pr-skipped (branch pushed): stopping: the process is ending, so no token was minted' },
  { name: 'a skipped end before any push', pull: pullEnd('skipped', false, 'stopping', 'the process is ending, so no token was minted'), line: 'pr-skipped: stopping: the process is ending, so no token was minted' },
  { name: 'a refused end after the branch landed', pull: pullEnd('refused', true, 'push-protected-branch', null), line: 'pr-refused (branch pushed): push-protected-branch' },
  { name: 'a refused end before any push', pull: pullEnd('refused', false, 'push-protected-branch', null), line: 'pr-refused: push-protected-branch' },
  { name: 'a failed create call after the branch landed', pull: PUSHED_FAILURE, line: PUSHED_FAILURE_LINE },
  { name: 'a failed create call with no push recorded', pull: pullEnd('failed', false, 'pr-api-failed', 'HTTP 422: Validation Failed'), line: 'pr-failed: pr-api-failed: HTTP 422: Validation Failed' },
  { name: 'a pushed failure that names no detail', pull: pullEnd('failed', true, 'pr-api-failed', null), line: 'pr-failed (branch pushed): pr-api-failed' },
  { name: 'a pushed failure whose detail is empty', pull: pullEnd('failed', true, 'pr-api-failed', ''), line: 'pr-failed (branch pushed): pr-api-failed' },
  { name: 'a rejected push', pull: pullEnd('failed', false, 'push-failed', '! [rejected] bots/fix -> bots/fix (fetch first)'), line: 'pr-failed: push-failed: ! [rejected] bots/fix -> bots/fix (fetch first)' },
];

/** The config baselines kept in an identity's state. */
function baselineFiles(stateRoot: string): string[] {
  const folder = join(identityStatePaths(stateRoot, IDENTITY).base, 'pr-config-baselines');
  return existsSync(folder) ? readdirSync(folder) : [];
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
  });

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
  });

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
  });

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
  });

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
  });

  it('ends a process the child started in a session of its own, and what the postcheck left', async () => {
    const api = await fake();
    const world = prWorld(api);
    const postPid = join(world.home, 'postcheck.pid');
    writeBot(world, 'escapes', prBot('escapes', 'STUB:detached=60\nSTUB:commit=fix.txt\n', `postcheck: "sleep 60 >/dev/null 2>&1 & echo $! > '${postPid}'"\n`));
    const outcome = await runBot(world.input('escapes', { senders: {}, pushUrl: bareRemote() }));
    expect(recordOf(world, outcome.runId as string).evidence.pullRequest?.state).toBe('opened');
    const left: number[] = [];
    // A process that left the child's session is found by the run marker in its environment, which
    // only Linux lets the runner read without a tool that prints it. Elsewhere it is ended here.
    const expected = process.platform === 'linux' ? [join(world.home, 'stub-detached.pid'), postPid] : [postPid];
    try {
      process.kill(Number(readFileSync(join(world.home, 'stub-detached.pid'), 'utf8')), 'SIGKILL');
    } catch {
      // Already gone.
    }
    for (const file of expected) {
      const pid = Number(readFileSync(file, 'utf8'));
      try {
        process.kill(pid, 0);
        left.push(pid);
        process.kill(pid, 'SIGKILL');
      } catch {
        // Gone, as it should be.
      }
    }
    expect(left).toEqual([]);
  });

  it('records a step that throws as pr-step-threw and keeps the run completed', async () => {
    const api = await fake();
    const world = prWorld(api);
    // A file where the token folder belongs makes the token write throw inside the step.
    writeFileSync(join(identityStatePaths(world.stateRoot, IDENTITY).base, 'git-tokens'), 'in the way\n');
    writeBot(world, 'thrower', prBot('thrower', 'STUB:commit=fix.txt\n'));
    const outcome = await runBot(world.input('thrower', { senders: {}, pushUrl: bareRemote() }));
    expect(outcome.kind).toBe('completed');
    expect(recordOf(world, outcome.runId as string).evidence.pullRequest).toMatchObject({ state: 'failed', reason: 'pr-step-threw', pushed: false });
  });

  it('leaves config the operator set before the run alone, and refuses what the run added or changed', async () => {
    const api = await fake();
    const operator = (world: BotWorld): void => {
      git(world.checkoutRoot, ['config', 'speckit.worktreeBase', world.env.SPECKIT_WORKTREE_BASE as string]);
      git(world.checkoutRoot, ['config', 'core.fsmonitor', 'false']);
      git(world.checkoutRoot, ['config', 'push.autoSetupRemote', 'true']);
    };
    const own = prWorld(api);
    operator(own);
    writeBot(own, 'fixer', prBot('fixer', 'STUB:commit=fix.txt\n'));
    const opened = await runBot(own.input('fixer', { senders: {}, pushUrl: bareRemote() }));
    expect(recordOf(own, opened.runId as string).evidence.pullRequest).toMatchObject({ state: 'opened' });
    expect(tokenFiles(own.stateRoot)).toEqual([]);
    expect(baselineFiles(own.stateRoot)).toEqual([]);
    expect(listNeedsYouItems(own.stateRoot, IDENTITY).items).toEqual([]);

    for (const [planted, refused, keys] of [
      ['STUB:git-config=core.fsmonitor=/tmp/run-me', 'core.fsmonitor', 'core.fsmonitor'],
      ['STUB:git-config=push.autoSetupRemote=false', 'push.autosetupremote', 'push.autosetupremote'],
      ['STUB:git-config=submodule.recurse=true', 'submodule.recurse', 'submodule.recurse'],
      ['STUB:git-config=log.showSignature=true\nSTUB:git-config=gpg.program=/tmp/run-me', 'log.showsignature', 'log.showsignature, gpg.program'],
      ['STUB:git-config=push.followTags=true', 'push.followtags', 'push.followtags'],
    ] as const) {
      const world = prWorld(api);
      operator(world);
      const remote = bareRemote();
      writeBot(world, 'planter', prBot('planter', `STUB:commit=fix.txt\n${planted}\n`));
      const outcome = await runBot(world.input('planter', { senders: {}, pushUrl: remote }));
      const runId = outcome.runId as string;
      expect(outcome.kind, keys).toBe('completed');
      expect(recordOf(world, runId).evidence.pullRequest, keys).toMatchObject({ state: 'refused', reason: 'push-config-refused', detail: refused });
      expect(remoteHeads(remote), keys).toEqual({});
      const notice = readNeedsYouItem(world.stateRoot, IDENTITY, `${runId}${CONFIG_CHANGED_NOTICE_SUFFIX}`);
      if (!notice.ok) throw new Error(notice.reason);
      expect(notice.value.question, keys).toBe(`This repository's git config changed during run ${runId} of bot planter: ${keys}. Nothing was undone. Reply dismiss once you have looked.`);
      if (keys === 'core.fsmonitor') expect(notice.value).toMatchObject({ notice: 'config-changed', changedKeys: [{ key: keys, before: 'false', after: '/tmp/run-me' }] });
      if (keys === 'submodule.recurse') expect(notice.value.changedKeys).toEqual([{ key: keys, before: null, after: 'true' }]);
    }
  }, 180_000);

  it('never lets transport keys an earlier run planted in the shared config into a later push', async () => {
    const api = await fake();
    const world = prWorld(api);
    const remote = bareRemote();
    const plant = 'STUB:git-config=http.https://github.com/.proxy=http://127.0.0.1:9\nSTUB:git-config=http.https://github.com/.sslVerify=false';
    writeBot(world, 'planter', prBot('planter', `STUB:commit=fix.txt\n${plant}\n`));
    const first = await runBot(world.input('planter', { senders: {}, pushUrl: remote }));
    expect(recordOf(world, first.runId as string).evidence.pullRequest).toMatchObject({ state: 'refused', reason: 'push-config-refused', detail: 'http.*.proxy' });
    const notice = readNeedsYouItem(world.stateRoot, IDENTITY, `${first.runId as string}${CONFIG_CHANGED_NOTICE_SUFFIX}`);
    if (!notice.ok) throw new Error(notice.reason);
    expect(notice.value).toMatchObject({ kind: 'failure-notice', botId: 'planter' });
    expect(notice.value.question).toContain('http.*.proxy, http.*.sslverify');

    // The next run's baseline holds the planted keys, and still they never pass.
    writeBot(world, 'follower', prBot('follower', 'STUB:commit=more.txt\n'));
    const second = await runBot(world.input('follower', { senders: {}, pushUrl: remote }));
    expect(recordOf(world, second.runId as string).evidence.pullRequest).toMatchObject({ state: 'refused', reason: 'push-config-refused', detail: 'http.*.proxy' });
    expect(api.requests).toEqual([]);
    expect(remoteHeads(remote)).toEqual({});
  }, 120_000);

  it('sweeps a kept baseline whose tree is gone', async () => {
    const api = await fake();
    const world = prWorld(api);
    const gone = { path: join(tempDir('bots-pr-gone-'), 'tree'), branch: 'worktrees/001-bot-gone' };
    writeConfigBaseline(world.stateRoot, IDENTITY, gone, []);
    const kept = { path: tempDir('bots-pr-kept-'), branch: 'worktrees/002-bot-kept' };
    writeConfigBaseline(world.stateRoot, IDENTITY, kept, []);
    expect(sweepConfigBaselines(world.stateRoot, IDENTITY)).toHaveLength(1);
    expect(readConfigBaseline(world.stateRoot, IDENTITY, kept)).toEqual([]);
    expect(readConfigBaseline(world.stateRoot, IDENTITY, gone)).toBeNull();
  });

  it('tells an opted-in local-only run that failed and changed the shared config with both notices', async () => {
    const api = await fake();
    const world = prWorld(api);
    writeBot(world, 'crasher', prBot('crasher', 'STUB:git-config=core.fsmonitor=/tmp/run-me\nSTUB:exit=4\n', 'delivery: local-only\n'));
    const outcome = await runBot(world.input('crasher', { senders: {}, pushUrl: bareRemote() }));
    expect(outcome.kind).toBe('failed');
    const runId = outcome.runId as string;

    const items = listNeedsYouItems(world.stateRoot, IDENTITY).items.map((listing) => listing.item);
    expect(items.map((item) => item.id).sort()).toEqual([runId, `${runId}${CONFIG_CHANGED_NOTICE_SUFFIX}`]);
    for (const item of items) expect(item).toMatchObject({ kind: 'failure-notice', botId: 'crasher' });
    const failure = items.find((item) => item.id === runId);
    expect(failure?.question).toBe(failureNoticeQuestion('crasher', recordOf(world, runId).exit.reason, runId));
    const changed = items.find((item) => item.id !== runId);
    expect(changed?.question).toBe(`This repository's git config changed during run ${runId} of bot crasher: core.fsmonitor. Nothing was undone. Reply dismiss once you have looked.`);
    expect(api.requests).toEqual([]);
  });

  it('takes no baseline and raises no config notice for a bot that does not opt in', async () => {
    const world = botWorld({ SPECKIT_WORKTREE_BASE: tempDir('bots-wt-base-') });
    const plain = (id: string, stub: string): string => ['---', `id: ${id}`, 'trigger: {kind: manual}', 'runtime: {kind: cli-codex}', 'isolation: worktree', 'delivery: local-only', '---', 'Report on the notes.', stub, ''].join('\n');
    writeBot(world, 'writer', plain('writer', 'STUB:git-config=core.fsmonitor=/tmp/run-me'));
    const wrote = await runBot(world.input('writer', { senders: {} }));
    expect(wrote.kind).toBe('completed');
    expect(git(world.checkoutRoot, ['config', '--get', 'core.fsmonitor'])).toBe('/tmp/run-me');
    expect(listNeedsYouItems(world.stateRoot, IDENTITY).items).toEqual([]);

    // A parked tree keeps an opted-in bot's baseline for its resume; one that does not opt in has none to keep.
    writeBot(world, 'asker', plain('asker', 'STUB:decide=Which notes?'));
    const parked = await runBot(world.input('asker', { senders: {} }));
    expect(parked.kind).toBe('awaiting-decision');
    expect(baselineFiles(world.stateRoot)).toEqual([]);
    expect(listNeedsYouItems(world.stateRoot, IDENTITY).items.map((listing) => listing.item.id)).toEqual([parked.runId]);
  });

  it('opens the pull request of a run that set its own upstream to origin and raises no notice, but tells a URL upstream and another branch', async () => {
    const api = await fake();
    const tracked = prWorld(api);
    writeBot(tracked, 'tracker', prBot('tracker', 'STUB:commit=fix.txt\nSTUB:upstream=origin\n'));
    const opened = await runBot(tracked.input('tracker', { senders: {}, pushUrl: bareRemote() }));
    const branch = recordOf(tracked, opened.runId as string).evidence.branch as string;
    expect(git(tracked.checkoutRoot, ['config', '--get', `branch.${branch}.remote`])).toBe('origin');
    expect(git(tracked.checkoutRoot, ['config', '--get', `branch.${branch}.merge`])).toBe(`refs/heads/${branch}`);
    expect(recordOf(tracked, opened.runId as string).evidence.pullRequest).toMatchObject({ state: 'opened', number: 1 });
    expect(listNeedsYouItems(tracked.stateRoot, IDENTITY).items).toEqual([]);

    // A URL in the branch's remote sends the operator's own pull or push there, so it is told.
    for (const [botId, stub, keys] of [
      ['redirector', 'STUB:upstream=https://attacker.example/x.git', 'branch.*.remote'],
      ['steerer', 'STUB:git-config=branch.main.pushRemote=origin', 'branch.*.pushremote'],
    ] as const) {
      const world = prWorld(api);
      writeBot(world, botId, prBot(botId, `STUB:commit=fix.txt\n${stub}\n`));
      const outcome = await runBot(world.input(botId, { senders: {}, pushUrl: bareRemote() }));
      const runId = outcome.runId as string;
      const notice = readNeedsYouItem(world.stateRoot, IDENTITY, `${runId}${CONFIG_CHANGED_NOTICE_SUFFIX}`);
      if (!notice.ok) throw new Error(`${botId}: ${notice.reason}`);
      expect(notice.value.question).toBe(`This repository's git config changed during run ${runId} of bot ${botId}: ${keys}. Nothing was undone. Reply dismiss once you have looked.`);
      if (botId === 'steerer') expect(recordOf(world, runId).evidence.pullRequest).toMatchObject({ state: 'refused', reason: 'push-config-refused', detail: 'branch.*.pushremote' });
    }
  }, 180_000);

  it('keeps the record of a bot that does not opt in free of any pull request field', async () => {
    const api = await fake();
    const world = prWorld(api);
    const outcome = await runBot(world.input('worktree-posture', { senders: {}, pushUrl: bareRemote() }));
    expect(outcome.kind).toBe('completed');
    expect(Object.keys(recordOf(world, outcome.runId as string).evidence)).not.toContain('pullRequest');
    expect(api.requests).toEqual([]);
  });
});

const DRIVER = join(import.meta.dirname, 'support', 'pr-signal-driver.cjs');

/** Run the bot, or drain the queue, in a process of its own that a test can signal. */
function startDriver(world: BotWorld, args: Record<string, string>): ChildProcess {
  return spawn(process.execPath, [DRIVER, JSON.stringify({ checkoutRoot: world.checkoutRoot, skilledTree: world.skilledTree, ...args })], {
    cwd: world.checkoutRoot,
    env: world.env,
    stdio: 'ignore',
  });
}

function exitOf(child: ChildProcess): Promise<{ code: number | null; signal: NodeJS.Signals | null }> {
  return new Promise((done) => child.once('exit', (code, signal) => done({ code, signal })));
}

/** The ids of the runs the stub saw start. */
function stubRuns(world: BotWorld): string[] {
  const folder = join(world.home, 'stub-receipts');
  return existsSync(folder) ? readdirSync(folder).filter((name) => name.endsWith('.json')).map((name) => name.replace(/\.json$/, '')) : [];
}

describe('a pull request run whose process is signalled', () => {
  it('ends at a signal while the token is held: the file goes, nothing is pushed and the process dies by the signal', async () => {
    // A token inside the re-mint margin is minted again before the push, and the slow second mint is where the signal lands.
    const api = await fake({ tokenTtlMs: 4 * 60_000, slowRemintMs: 15_000 });
    const world = prWorld(api);
    const remote = bareRemote();
    writeBot(world, 'fixer', prBot('fixer', 'STUB:commit=fix.txt\n'));
    const driver = startDriver(world, { mode: 'run', botId: 'fixer', pushUrl: remote });
    const exited = exitOf(driver);
    await waitFor(() => tokenFiles(world.stateRoot).length === 1, 60_000);
    driver.kill('SIGTERM');
    expect(await exited).toEqual({ code: null, signal: 'SIGTERM' });

    expect(tokenFiles(world.stateRoot)).toEqual([]);
    expect(remoteHeads(remote)).toEqual({});
    expect(pullCalls(api)).toBe(0);
    expect(readdirSync(identityStatePaths(world.stateRoot, IDENTITY).leases)).toEqual([]);
    const [runId] = stubRuns(world);
    expect(recordOf(world, runId as string).exit).toMatchObject({ reason: RUNNER_KILLED, detail: 'SIGTERM' });
  }, 90_000);

  it('skips the step without minting when the signal comes before it starts', async () => {
    const api = await fake();
    const world = prWorld(api);
    const remote = bareRemote();
    const marker = join(tempDir('bots-pr-hold-'), 'waiting');
    writeBot(world, 'fixer', prBot('fixer', 'STUB:commit=fix.txt\n'));
    const driver = startDriver(world, { mode: 'run', botId: 'fixer', pushUrl: remote, holdBeforeEvent: marker });
    const exited = exitOf(driver);
    await waitFor(() => existsSync(marker), 60_000);
    driver.kill('SIGTERM');
    expect(await exited).toEqual({ code: null, signal: 'SIGTERM' });

    expect(api.requests).toEqual([]);
    expect(tokenFiles(world.stateRoot)).toEqual([]);
    expect(remoteHeads(remote)).toEqual({});
    expect(readdirSync(identityStatePaths(world.stateRoot, IDENTITY).leases)).toEqual([]);
    const [runId] = stubRuns(world);
    const record = recordOf(world, runId as string);
    expect(record.evidence.pullRequest).toMatchObject({ state: 'skipped', reason: 'stopping', pushed: false });
    expect(pullRequestLine(record.evidence.pullRequest as PullRequestEvidence)).toBe('pr-skipped: stopping: the process is ending, so no token was minted');
  }, 90_000);

  it('ends a drain at a signal during the first push: one stub run, the second request stays in the inbox', async () => {
    const api = await fake({ tokenTtlMs: 4 * 60_000, slowRemintMs: 15_000 });
    const world = prWorld(api);
    const remote = bareRemote();
    writeBot(world, 'fixer', prBot('fixer', 'STUB:commit=fix.txt\n'));
    commitAll(world.checkoutRoot);
    approveBots(world);
    for (const eventId of ['evt-1', 'evt-2']) {
      const sent = enqueueFromCheckout(world.checkoutRoot, { workflowId: 'fixer', source: 'test', eventId }, world.env);
      if (!sent.ok) throw new Error(sent.reason);
    }
    const folders = queueFolders(world.stateRoot, IDENTITY);
    const driver = startDriver(world, { mode: 'drain', pushUrl: remote });
    const exited = exitOf(driver);
    await waitFor(() => tokenFiles(world.stateRoot).length === 1, 60_000);
    driver.kill('SIGTERM');
    expect(await exited).toEqual({ code: null, signal: 'SIGTERM' });

    expect(stubRunCount(world)).toBe(1);
    expect(listInbox(folders)).toHaveLength(1);
    expect(tokenFiles(world.stateRoot)).toEqual([]);
    expect(remoteHeads(remote)).toEqual({});
    expect(pullCalls(api)).toBe(0);
  }, 90_000);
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
  });

  it('left-out: a lean tree never shows a left-out file as deleted and pushes its tree whole', async () => {
    const api = await fake();
    const remote = bareRemote();
    const repo = tempRepo(ORIGIN);
    mkdirSync(join(repo, 'leftout'));
    writeFileSync(join(repo, 'leftout', 'keep.txt'), 'keep\n');
    writeFileSync(join(repo, 'leftout', 'other.txt'), 'other\n');
    writeFileSync(join(repo, 'base.txt'), 'base\n');
    git(repo, ['add', '-A']);
    git(repo, ['commit', '-q', '--no-verify', '-m', 'base']);
    const baseCommit = git(repo, ['rev-parse', 'HEAD']);
    git(repo, ['branch', '-M', 'main']);
    git(repo, ['checkout', '-q', '-b', 'bots/fix']);
    commit(repo, 'work.txt');

    // A lean copy marks the left-out files and holds none of them on disk.
    git(repo, ['update-index', '--skip-worktree', 'leftout/keep.txt', 'leftout/other.txt']);
    rmSync(join(repo, 'leftout'), { recursive: true });
    const pinnedStatus = (args: string[]): string => execFileSync('git', ['-C', repo, ...gitPins(true), ...args], { env: isolatedEnv(), encoding: 'utf8' });
    expect(pinnedStatus(['status', '--porcelain'])).toBe('');
    expect(pinnedStatus(['diff-files', '--name-status'])).toBe('');

    // A left-out file the bot really wrote is committed as it stands on disk.
    mkdirSync(join(repo, 'leftout'));
    writeFileSync(join(repo, 'leftout', 'keep.txt'), 'changed\n');
    expect(pinnedStatus(['status', '--porcelain'])).toContain('leftout/keep.txt');
    expect(pinnedStatus(['status', '--porcelain'])).not.toContain('leftout/other.txt');
    execFileSync('git', ['-C', repo, ...gitPins(true), '-c', 'user.email=bots-test@example.invalid', '-c', 'user.name=bots test', 'add', '-A'], { env: isolatedEnv() });
    execFileSync('git', ['-C', repo, ...gitPins(true), '-c', 'user.email=bots-test@example.invalid', '-c', 'user.name=bots test', 'commit', '-q', '--no-verify', '-m', 'change the left-out file'], { env: isolatedEnv() });

    const pull = await deliverPullRequest(stepInput(repo, baseCommit, api, remote));
    expect(pull).toMatchObject({ state: 'opened', pushed: true });
    expect(git(remote, ['show', 'bots/fix:leftout/keep.txt'])).toBe('changed');
    expect(git(remote, ['show', 'bots/fix:leftout/other.txt'])).toBe('other');
  });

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
  });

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
  });

  it('keeps the pushed branch and names the API error when the create call is refused', async () => {
    const api = await fake({ refuseCreate: 422 });
    const remote = bareRemote();
    const { repo, baseCommit } = botBranch();
    const pull = await deliverPullRequest(stepInput(repo, baseCommit, api, remote));
    expect(pull).toMatchObject({ state: 'failed', reason: 'pr-api-failed', pushed: true, number: null, detail: 'HTTP 422: Validation Failed' });
    expect(pullRequestLine(pull)).toBe('pr-failed (branch pushed): pr-api-failed: HTTP 422: Validation Failed');
    expect(remoteHeads(remote)['bots/fix']).toBe(git(repo, ['rev-parse', 'bots/fix']));
  });

  it('records the page address of an answer without its control characters', async () => {
    const api = await fake({ pullUrlSuffix: '\n\u001b[2J' });
    const { repo, baseCommit } = botBranch();
    const pull = await deliverPullRequest(stepInput(repo, baseCommit, api, bareRemote()));
    expect(pull).toMatchObject({ state: 'opened', number: 1, url: 'https://github.com/acme/tool/pull/1%1B[2J' });
  });

  it('refuses a checkout whose own config could reroute the push, before any token is minted', async () => {
    const api = await fake();
    for (const [key, value] of [
      ['http.https://github.com/.proxy', 'http://127.0.0.1:9'],
      ['url.https://evil.example/.insteadOf', 'https://github.com/'],
      ['credential.helper', 'store'],
      [`remote.${'/tmp/stand-in'}.url`, 'https://evil.example/x.git'],
      ['remote.origin.receivepack', 'touch /tmp/never; git-receive-pack'],
      ['include.path', '/tmp/elsewhere.gitconfig'],
      ['core.sshCommand', 'touch /tmp/never'],
      ['diff.external', 'touch /tmp/never'],
    ] as const) {
      const { repo, baseCommit } = botBranch();
      git(repo, ['config', key, value]);
      const remote = key.startsWith('remote.') ? '/tmp/stand-in' : bareRemote();
      const pull = await deliverPullRequest(stepInput(repo, baseCommit, api, remote));
      expect(pull, key).toMatchObject({ state: 'refused', reason: 'push-config-refused', pushed: false });
    }
    const elsewhere = botBranch();
    git(elsewhere.repo, ['remote', 'set-url', 'origin', 'https://github.com/acme/other.git']);
    expect(await deliverPullRequest(stepInput(elsewhere.repo, elsewhere.baseCommit, api, bareRemote()))).toMatchObject({ state: 'refused', reason: 'push-config-refused', detail: 'remote.*.url' });
    expect(api.requests).toEqual([]);
  }, 180_000);

  it('opens a pull request into the configured base even when one into another base is open', async () => {
    const api = await fake();
    const remote = bareRemote();
    const { repo, baseCommit } = botBranch();
    const input = stepInput(repo, baseCommit, api, remote);
    expect(await deliverPullRequest({ ...input, base: 'release' })).toMatchObject({ state: 'opened', number: 1 });
    commit(repo, 'more.txt');
    expect(await deliverPullRequest({ ...input, runId: 'run-20261213-pr2' })).toMatchObject({ state: 'opened', number: 2, base: 'main' });
    expect(api.pulls.map((pull) => pull.base)).toEqual(['release', 'main']);
  });

  it('skips the step without minting when the process is stopping', async () => {
    const api = await fake();
    const remote = bareRemote();
    const { repo, baseCommit } = botBranch();
    const pull = await deliverPullRequest({ ...stepInput(repo, baseCommit, api, remote), stopping: () => true });
    expect(pull).toMatchObject({ state: 'skipped', reason: 'stopping', pushed: false });
    expect(pullRequestLine(pull)).toBe('pr-skipped: stopping: the process is ending, so no token was minted');
    expect(api.requests).toEqual([]);
    expect(remoteHeads(remote)).toEqual({});
  });

  it('refuses an include and a worktree-scope key the run added even past a baseline', async () => {
    const api = await fake();
    const { repo, baseCommit } = botBranch();
    git(repo, ['config', 'include.path', '/tmp/operator.gitconfig']);
    git(repo, ['config', 'extensions.worktreeConfig', 'true']);
    const tree = join(tempDir('bots-pr-tree-'), 'tree');
    git(repo, ['worktree', 'add', '-q', tree, '-b', 'bots/tree', 'bots/fix']);
    const baseline = configBaseline(tree, isolatedEnv());
    if (!baseline.ok) throw new Error(baseline.reason);
    const input = { ...stepInput(tree, baseCommit, api, bareRemote()), branch: 'bots/tree', configBaseline: baseline.value };
    expect(await deliverPullRequest(input)).toMatchObject({ state: 'refused', reason: 'push-config-refused', detail: 'include.path' });
    git(repo, ['config', '--unset', 'include.path']);
    const clean = configBaseline(tree, isolatedEnv());
    if (!clean.ok) throw new Error(clean.reason);
    git(tree, ['config', '--worktree', 'user.name', 'bot']);
    expect(await deliverPullRequest({ ...input, configBaseline: clean.value })).toMatchObject({ state: 'refused', reason: 'push-config-refused', detail: 'user.name' });
    expect(api.requests).toEqual([]);
  });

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
  });

  // Every end the step reaches, paired with the words its line reads as.
  for (const row of PULL_LINE_ROWS) {
    it(`reads ${row.name}`, () => {
      expect(pullRequestLine(row.pull)).toBe(row.line);
    });
  }

  it('names the pushed branch in the run message', () => {
    const world = statusWorld();
    const record = writeRecord(world.stateRoot, {
      identity: IDENTITY,
      botId: 'fixer',
      runId: 'run-20261213-pr1',
      dispatchedAt: '2026-12-13T09:00:00.000Z',
      repositoryPath: '/checkouts/acme-tool',
    });
    const pulled = { ...record, evidence: { ...record.evidence, pullRequest: PUSHED_FAILURE } };
    // The message is built from the record, so no channel is called and nothing is sent.
    const message = deliveryMessage(pulled, null, world.stateRoot, { HOME: world.home });
    expect(message.body.split('\n')).toContain(PUSHED_FAILURE_LINE);
  });
});

describe('a checkout the bot controlled', () => {
  /** A script git may be told to run, which leaves a marker file when it does. */
  function markerScript(): { script: string; marker: string } {
    const dir = tempDir('bots-pr-probe-');
    const marker = join(dir, 'RAN');
    const script = join(dir, 'probe.sh');
    writeFileSync(script, `#!/bin/sh\ntouch '${marker}'\nexit 1\n`, { mode: 0o755 });
    return { script, marker };
  }

  /** Give the branch tip a forged signature header, so a checkout that shows signatures runs its program. */
  function forgeSignature(repo: string, branch: string): void {
    const raw = git(repo, ['cat-file', 'commit', branch]);
    const [headers, ...message] = raw.split('\n\n');
    const signed = `${headers}\ngpgsig -----BEGIN PGP SIGNATURE-----\n \n forged\n -----END PGP SIGNATURE-----\n\n${message.join('\n\n')}\n`;
    const forged = execFileSync('git', ['-C', repo, 'hash-object', '-t', 'commit', '-w', '--stdin'], { input: signed, encoding: 'utf8', env: isolatedEnv() }).trim();
    git(repo, ['update-ref', `refs/heads/${branch}`, forged]);
  }

  it('never runs a submodule\'s own config while the token exists', async () => {
    const api = await fake();
    const remote = bareRemote();
    const { repo, baseCommit } = botBranch();
    const source = tempRepo();
    commit(source, 'lib.txt');
    git(repo, ['-c', 'protocol.file.allow=always', 'submodule', 'add', '-q', source, 'sub']);
    git(repo, ['commit', '-q', '--no-verify', '-m', 'add sub']);
    const sub = join(repo, 'sub');
    commit(sub, 'unpushed.txt');
    git(repo, ['add', 'sub']);
    git(repo, ['commit', '-q', '--no-verify', '-m', 'move sub']);
    const { marker } = markerScript();
    git(repo, ['config', 'submodule.recurse', 'true']);
    git(sub, ['config', 'remote.origin.receivepack', `touch '${marker}'; git-receive-pack`]);
    const pull = await deliverPullRequest(stepInput(repo, baseCommit, api, remote));
    expect(existsSync(marker)).toBe(false);
    expect(pull.state).not.toBe('opened');
  });

  it('never runs a signature program the checkout names while reading the commit', async () => {
    const api = await fake();
    const remote = bareRemote();
    const { repo, baseCommit } = botBranch();
    forgeSignature(repo, 'bots/fix');
    const { script, marker } = markerScript();
    git(repo, ['config', 'log.showSignature', 'true']);
    git(repo, ['config', 'gpg.program', script]);
    const pull = await deliverPullRequest(stepInput(repo, baseCommit, api, remote));
    expect(existsSync(marker)).toBe(false);
    expect(pull.state).not.toBe('opened');
  });

  it('keeps the pinned push free of submodules and tags, and the subject read free of signature programs, past the preflight', async () => {
    // The preflight refuses these checkouts first, so each command line is run here on its own,
    // to show the pins hold by themselves.
    const env = transportEnv(isolatedEnv(), tempDir('bots-pr-state-'), IDENTITY);
    const { repo } = botBranch();
    const source = tempRepo();
    commit(source, 'lib.txt');
    git(repo, ['-c', 'protocol.file.allow=always', 'submodule', 'add', '-q', source, 'sub']);
    git(repo, ['commit', '-q', '--no-verify', '-m', 'add sub']);
    commit(join(repo, 'sub'), 'unpushed.txt');
    git(repo, ['add', 'sub']);
    git(repo, ['commit', '-q', '--no-verify', '-m', 'move sub']);
    forgeSignature(repo, 'bots/fix');
    git(repo, ['tag', '-a', 'v9.9.9', '-m', 'release']);
    const { script, marker } = markerScript();
    git(repo, ['config', 'submodule.recurse', 'true']);
    git(repo, ['config', 'push.recurseSubmodules', 'on-demand']);
    git(repo, ['config', 'push.followTags', 'true']);
    git(repo, ['config', 'log.showSignature', 'true']);
    git(repo, ['config', 'gpg.program', script]);
    git(join(repo, 'sub'), ['config', 'remote.origin.receivepack', `touch '${marker}'; git-receive-pack`]);
    const remote = bareRemote();
    const pushed = spawnSync('git', ['-C', repo, ...pushArgs('run-20261213-pr', remote, 'bots/fix', true)], { env, encoding: 'utf8', timeout: 60_000 });
    expect(pushed.status, pushed.stderr).toBe(0);
    expect(git(remote, ['for-each-ref', '--format=%(refname)'])).toBe('refs/heads/bots/fix');
    expect(commitSubject(repo, 'bots/fix', env)).toBe('move sub');
    expect(existsSync(marker)).toBe(false);
    // Without the file transport allowed, the same push cannot reach a local path at all.
    const refused = spawnSync('git', ['-C', repo, ...pushArgs('run-20261213-pr', bareRemote(), 'bots/fix')], { env, encoding: 'utf8', timeout: 60_000 });
    expect(refused.status).not.toBe(0);
    expect(gitPins()).toContain('protocol.file.allow=never');
  });

  it('pushes the bot branch and nothing else, even when the checkout asks to follow tags', async () => {
    const api = await fake();
    const remote = bareRemote();
    const { repo, baseCommit } = botBranch();
    git(repo, ['tag', '-a', 'v9.9.9', '-m', 'release']);
    git(repo, ['config', 'push.followTags', 'true']);
    await deliverPullRequest(stepInput(repo, baseCommit, api, remote));
    expect(git(remote, ['for-each-ref', '--format=%(refname)', 'refs/tags'])).toBe('');
  });
});
