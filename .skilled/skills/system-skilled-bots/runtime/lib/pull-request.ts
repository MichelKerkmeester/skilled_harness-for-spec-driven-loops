// ───────────────────────────────────────────────────────────────────
// MODULE: Pull Request Step
// ───────────────────────────────────────────────────────────────────
//
// A bot that declares `deliver: pull-request` ends a completed run by pushing
// its own branch and opening one pull request as the GitHub App, so its work
// lands where branch rules and a person's review gate it. Merging is always a
// person's act: this step never merges, never force-pushes, and refuses to
// push the base branch or a default branch.
//
// The push is the only moment the App token exists, and the checkout it runs
// from was just in a bot's hands, so every config key, ref and file in it is
// the bot's choice. Git has many keys that start a program or widen a push,
// and a new release can add more, so the checkout's own config is checked
// against a short list of inert keys before any token is minted, and anything
// else, an include among them, refuses the step. A second layer pins the
// risky keys on every git command line, which outranks the checkout. No
// system or global config is read, the helper list is cleared before the bots
// helper is named, hooks, submodule recursion, tag following and signing are
// off, and only the https transport is allowed. Everything read from the
// commit is read with plumbing before the mint. The URL is built from the
// run's identity, never read from a remote the bot could have rewritten, and
// the remote config is never written, so no token can land in it.
//
// Git runs the helper as a child of this process, with an environment built
// from a short list rather than inherited, so it never carries the bot run's
// own markers, which the helper refuses, or a proxy or askpass variable.

import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

import { BRANCH_NAME_PATTERN } from './definition.js';
import { ensureRunToken, withRunToken } from './github-app.js';
import { PINNED_IDENTITY_ENV } from './identity.js';
import { IDENTITY_PATTERN } from './repo-config.js';
import { PINNED_STATE_ROOT_ENV } from './state-root.js';

import type { SpawnSyncReturns } from 'node:child_process';

import type { RunTokenInput } from './github-app.js';
import type { GithubConfig } from './repo-config.js';
import type { PullRequestEvidence } from './run-record.js';
import type { SecretStoreOptions } from './secrets.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** Everything one pull request step needs: the run, its tree and branch, and the App. */
export interface PullRequestStepInput extends Pick<SecretStoreOptions, 'platform' | 'keychainPath'> {
  stateRoot: string;
  /** The run's `owner/name`, the one repository the token reaches and the push targets. */
  identity: string;
  runId: string;
  botId: string;
  /** The run's worktree, which shares its refs with the checkout. */
  workDir: string;
  /** The bot's own branch, named by the runner when it made the tree, never read from the tree. */
  branch: string;
  /** The commit the tree was made at, so commits past it are the run's work. */
  baseCommit: string;
  /** The branch the pull request targets. */
  base: string;
  /** The App block from bots/config.json; absent when the repository names no App. */
  github: GithubConfig | undefined;
  /** The runner's environment, read for PATH, HOME and the locale only, and for the vault. */
  env: NodeJS.ProcessEnv;
  /** Replaces the push URL built from the identity; only tests point it at a local bare repository. */
  pushUrl?: string;
  /** Replaces the bots CLI git runs as its credential helper; only tests point it elsewhere. */
  botsCli?: string;
  /** Asked once before the mint; true skips the step, so a process that is ending never mints. */
  stopping?: () => boolean;
}

/** The bots CLI the credential helper runs, beside the runtime that runs this step. */
export const BOTS_CLI = resolve(import.meta.dirname, '..', '..', '..', '..', 'bin', 'bots.cjs');

/** Branch names refused as a push target on every repository, whatever its base. */
export const ALWAYS_PROTECTED_BRANCHES: readonly string[] = ['main', 'master'];

/** The only variables of the runner's environment git and the helper receive. */
const ENV_PASSTHROUGH = ['PATH', 'HOME', 'LANG', 'LC_ALL', 'LC_CTYPE', 'TMPDIR', 'USER', 'LOGNAME'];

/**
 * The checkout config keys a push may meet, each inert for the commands this step runs: the
 * repository format and file system flags `git init` writes, the worktree extension, the author
 * name and mail, and a branch's upstream names, which a push to an explicit URL never reads.
 */
const ALLOWED_CONFIG_KEYS: ReadonlySet<string> = new Set([
  'core.repositoryformatversion',
  'core.filemode',
  'core.bare',
  'core.logallrefupdates',
  'core.ignorecase',
  'core.precomposeunicode',
  'core.symlinks',
  'extensions.worktreeconfig',
  'extensions.objectformat',
  'user.name',
  'user.email',
]);

/** A branch's upstream remote and ref, read by pull and status, never by a push to a URL. */
const BRANCH_UPSTREAM_KEY = /^branch\..+\.(?:remote|merge)$/;

/** The one fetch refspec a clone or `git remote add` writes for origin. */
const ORIGIN_FETCH = '+refs/heads/*:refs/remotes/origin/*';

const GIT_TIMEOUT_MS = 30_000;
const PUSH_TIMEOUT_MS = 120_000;
const API_TIMEOUT_MS = 10_000;
const TITLE_MAX = 200;
const DETAIL_MAX = 300;

// ───────────────────────────────────────────────────────────────────
// 2. HELPERS
// ───────────────────────────────────────────────────────────────────

function shellQuote(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

function clip(text: string, max = DETAIL_MAX): string {
  const line = text.replace(/\s+/g, ' ').trim();
  return line.length > max ? `${line.slice(0, max - 1)}…` : line;
}

// Git's own words on a failure: a push's porcelain line for each refused ref, which names why
// (such as `[rejected] (fetch first)`), then the last of stderr without its hints.
function gitFailure(result: SpawnSyncReturns<string>): string {
  if (result.error !== undefined) return clip(result.error.message);
  const refused = String(result.stdout ?? '').split('\n').filter((line) => line.startsWith('!')).map((line) => line.split('\t').slice(1).join(' '));
  const lines = String(result.stderr ?? '').split('\n').map((line) => line.trim()).filter((line) => line !== '' && !line.startsWith('hint:'));
  return clip([...refused, ...lines.slice(-1)].join('; ') || `git exited ${String(result.status)}`);
}

/**
 * The environment git and its helper run under: a short list of the runner's variables, no system
 * or global config, no prompt, and the state root and identity the helper reads its token by.
 */
export function transportEnv(env: NodeJS.ProcessEnv, stateRoot: string, identity: string): NodeJS.ProcessEnv {
  const out: NodeJS.ProcessEnv = {};
  for (const key of ENV_PASSTHROUGH) {
    if (typeof env[key] === 'string' && env[key] !== '') out[key] = env[key];
  }
  out.GIT_CONFIG_NOSYSTEM = '1';
  out.GIT_CONFIG_GLOBAL = '/dev/null';
  out.GIT_TERMINAL_PROMPT = '0';
  out[PINNED_STATE_ROOT_ENV] = stateRoot;
  out[PINNED_IDENTITY_ENV] = identity;
  return out;
}

/**
 * The command-line config one push runs with. Command-line values outrank the checkout's, and the
 * empty helper entry clears every helper named before it, so the bots helper is the only one asked.
 */
export function transportArgs(runId: string, botsCli: string = BOTS_CLI): string[] {
  const helper = `!${shellQuote(process.execPath)} ${shellQuote(botsCli)} git-credential --run-id ${runId}`;
  return [
    '-c', 'credential.helper=',
    '-c', `credential.helper=${helper}`,
    '-c', 'credential.useHttpPath=true',
    '-c', 'http.sslVerify=true',
    '-c', 'http.proxy=',
    '-c', 'https.proxy=',
  ];
}

/**
 * The config every git command of this step runs with, outranking the checkout's own: no hooks,
 * no fsmonitor, ssh, askpass or signature program, no submodule recursion, tag following or push
 * signing, and the https transport only. The file transport is allowed only for a push a test
 * points at a local bare repository.
 */
export function gitPins(allowFileTransport = false): string[] {
  return [
    '-c', 'core.hooksPath=/dev/null',
    '-c', 'core.fsmonitor=',
    '-c', 'core.sshCommand=',
    '-c', 'core.askPass=',
    '-c', 'protocol.allow=never',
    '-c', 'protocol.https.allow=always',
    '-c', 'protocol.ext.allow=never',
    '-c', `protocol.file.allow=${allowFileTransport ? 'always' : 'never'}`,
    '-c', 'gpg.program=false',
    '-c', 'gpg.openpgp.program=false',
    '-c', 'gpg.x509.program=false',
    '-c', 'gpg.ssh.program=false',
    '-c', 'log.showSignature=false',
    '-c', 'submodule.recurse=false',
    '-c', 'push.recurseSubmodules=no',
    '-c', 'push.followTags=false',
    '-c', 'push.gpgSign=false',
  ];
}

/**
 * The whole push command after `git -C <tree>`: the pins, the helper, and one explicit refspec
 * with no plus sign, so git refuses a non-fast-forward rather than overwrite, and no submodule,
 * tag or signature rides along.
 */
export function pushArgs(runId: string, url: string, branch: string, allowFileTransport = false, botsCli: string = BOTS_CLI): string[] {
  return [
    ...gitPins(allowFileTransport),
    ...transportArgs(runId, botsCli),
    'push', '--porcelain', '--no-recurse-submodules', '--no-follow-tags', '--no-signed',
    url, `refs/heads/${branch}:refs/heads/${branch}`,
  ];
}

// Every command carries the pins; a push passes its own full argument list, pins included.
function git(cwd: string, args: string[], env: NodeJS.ProcessEnv, timeout = GIT_TIMEOUT_MS, pinned = true): SpawnSyncReturns<string> {
  return spawnSync('git', ['-C', cwd, ...(pinned ? gitPins() : []), ...args], { env, encoding: 'utf8', timeout });
}

// The forms a clone of the run's own repository writes for origin.
function isOwnOrigin(value: string, identity: string): boolean {
  const id = identity.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^(?:https://github\\.com/|git@github\\.com:|ssh://git@github\\.com/)${id}(?:\\.git)?/?$`).test(value.toLowerCase());
}

/** The branches this push must never target: the base, the remote's default if the checkout knows it, main and master. */
export function protectedBranches(workDir: string, base: string, env: NodeJS.ProcessEnv): string[] {
  const names = new Set([base, ...ALWAYS_PROTECTED_BRANCHES]);
  const head = git(workDir, ['symbolic-ref', '--quiet', '--short', 'refs/remotes/origin/HEAD'], env);
  const remoteDefault = head.status === 0 ? String(head.stdout).trim().replace(/^origin\//, '') : '';
  if (remoteDefault !== '') names.add(remoteDefault);
  return [...names];
}

/**
 * The first checkout config key outside the inert list, read as the push reads it, with no system
 * or global config, so the repository and worktree files and anything they include. An include
 * is refused like any other key. Origin's URL passes only when it names the run's own repository,
 * and its fetch refspec only in the form a clone writes.
 *
 * @returns The offending key, null when every key is inert, or a refusal line when the config cannot be read.
 */
export function checkoutConfigProblem(workDir: string, identity: string, env: NodeJS.ProcessEnv): string | null {
  // Read without the pins, which would list as config of their own. Reading config runs nothing.
  const listed = git(workDir, ['config', '--list', '-z'], env, GIT_TIMEOUT_MS, false);
  if (listed.status !== 0) return `the checkout config cannot be read: ${gitFailure(listed)}`;
  for (const entry of String(listed.stdout).split('\0')) {
    if (entry === '') continue;
    const at = entry.indexOf('\n');
    const key = at === -1 ? entry : entry.slice(0, at);
    const value = at === -1 ? '' : entry.slice(at + 1);
    const lower = key.toLowerCase();
    if (ALLOWED_CONFIG_KEYS.has(lower) || BRANCH_UPSTREAM_KEY.test(lower)) continue;
    if (lower === 'remote.origin.url' && isOwnOrigin(value, identity)) continue;
    if (lower === 'remote.origin.fetch' && value === ORIGIN_FETCH) continue;
    return key;
  }
  return null;
}

/**
 * The first line of a commit's message, read with plumbing, which never checks a signature or
 * starts a pager, and parsed here rather than formatted by git.
 *
 * @returns The subject, or an empty string when the commit cannot be read or has none.
 */
export function commitSubject(workDir: string, commit: string, env: NodeJS.ProcessEnv): string {
  const read = git(workDir, ['cat-file', 'commit', commit], env);
  if (read.status !== 0) return '';
  const text = String(read.stdout);
  const body = text.indexOf('\n\n');
  if (body === -1) return '';
  return text.slice(body + 2).split('\n').find((line) => line.trim() !== '')?.trim() ?? '';
}

interface ApiAnswer {
  status: number;
  body: unknown;
}

async function callApi(github: GithubConfig, token: string, method: 'GET' | 'POST', path: string, body?: unknown): Promise<ApiAnswer | { error: string }> {
  try {
    const response = await fetch(`${github.apiBase}${path}`, {
      method,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'User-Agent': 'skilled-bots',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
      // The pulls endpoints never redirect, so a redirect is refused rather than followed with the token.
      redirect: 'error',
    });
    let parsed: unknown = null;
    try {
      parsed = await response.json();
    } catch {
      parsed = null;
    }
    return { status: response.status, body: parsed };
  } catch (error: unknown) {
    const cause = (error as { cause?: { code?: unknown } } | null)?.cause?.code;
    return { error: `network: ${typeof cause === 'string' ? cause : error instanceof Error ? error.message : String(error)}` };
  }
}

// A pull request answer is used only when it names a positive number and an https page.
function pullOf(value: unknown): { number: number; url: string } | null {
  const pull = value as { number?: unknown; html_url?: unknown } | null;
  if (pull === null || typeof pull !== 'object') return null;
  if (!Number.isInteger(pull.number) || (pull.number as number) <= 0) return null;
  if (typeof pull.html_url !== 'string' || !pull.html_url.startsWith('https://')) return null;
  return { number: pull.number as number, url: pull.html_url };
}

function apiFailure(answer: ApiAnswer | { error: string }): string {
  if ('error' in answer) return answer.error;
  const message = (answer.body as { message?: unknown } | null)?.message;
  return clip(`HTTP ${answer.status}${typeof message === 'string' ? `: ${message}` : ''}`);
}

// ───────────────────────────────────────────────────────────────────
// 3. STEP
// ───────────────────────────────────────────────────────────────────

/**
 * Push the run's branch and open its pull request, or find the open one the push just updated.
 * Never throws for a git or API failure, and never changes the run's own outcome: every end is
 * written into the returned evidence, and a failure leaves the commits on the local branch.
 *
 * @returns `opened` or `updated` with the number and URL; `none` with `no-commits`; `skipped` with
 *   `stopping`; `refused` with `push-protected-branch`, `push-branch-invalid` or
 *   `push-config-refused`; or `failed` with
 *   `push-branch-missing`, `push-commits-unknown`, `github-unconfigured`, a token mint refusal,
 *   `push-failed` or `pr-api-failed`.
 */
export async function deliverPullRequest(input: PullRequestStepInput): Promise<PullRequestEvidence> {
  const evidence: PullRequestEvidence = {
    state: 'failed',
    reason: null,
    detail: null,
    branch: input.branch,
    base: input.base,
    pushed: false,
    number: null,
    url: null,
  };
  const end = (state: PullRequestEvidence['state'], reason: string | null, detail: string | null = null): PullRequestEvidence => (
    { ...evidence, state, reason, detail: detail === null ? null : clip(detail) }
  );
  const env = transportEnv(input.env, input.stateRoot, input.identity);

  if (!BRANCH_NAME_PATTERN.test(input.branch)) return end('refused', 'push-branch-invalid', input.branch);
  if (protectedBranches(input.workDir, input.base, env).includes(input.branch)) {
    return end('refused', 'push-protected-branch', `${input.branch} is the base or a default branch`);
  }
  if (!/^[0-9a-f]{40,64}$/.test(input.baseCommit)) return end('failed', 'push-commits-unknown', 'the tree has no recorded base commit');
  const tip = git(input.workDir, ['rev-parse', '--verify', '--quiet', `refs/heads/${input.branch}^{commit}`], env);
  if (tip.status !== 0) return end('failed', 'push-branch-missing', `refs/heads/${input.branch} does not resolve`);
  const tipCommit = String(tip.stdout).trim();
  const counted = git(input.workDir, ['rev-list', '--count', `${input.baseCommit}..${tipCommit}`], env);
  if (counted.status !== 0) return end('failed', 'push-commits-unknown', gitFailure(counted));
  if (Number(String(counted.stdout).trim()) === 0) return end('none', 'no-commits');

  if (input.github === undefined) return end('failed', 'github-unconfigured', 'bots/config.json names no github block');
  if (!IDENTITY_PATTERN.test(input.identity)) return end('failed', 'push-identity-invalid', input.identity);
  const url = input.pushUrl ?? `https://github.com/${input.identity}.git`;
  const problem = checkoutConfigProblem(input.workDir, input.identity, env);
  if (problem !== null) return end('refused', 'push-config-refused', problem);
  const title = clip(commitSubject(input.workDir, tipCommit, env), TITLE_MAX) || `${input.botId}: run ${input.runId}`;
  if (input.stopping?.() === true) return end('skipped', 'stopping', 'the process is ending, so no token was minted');

  const github = input.github;
  const [owner, name] = input.identity.split('/') as [string, string];
  const tokenInput: RunTokenInput = {
    stateRoot: input.stateRoot,
    identity: input.identity,
    runId: input.runId,
    repository: input.identity,
    github,
    env: input.env,
    ...(input.platform !== undefined ? { platform: input.platform } : {}),
    ...(input.keychainPath !== undefined ? { keychainPath: input.keychainPath } : {}),
  };
  const held = await withRunToken(tokenInput, async (): Promise<PullRequestEvidence> => {
    // The helper serves no token inside its re-mint margin, so the token is renewed before the push.
    const fresh = await ensureRunToken(tokenInput);
    if (!fresh.ok) return end('failed', fresh.reason, fresh.detail ?? null);
    const pushed = git(input.workDir, pushArgs(input.runId, url, input.branch, input.pushUrl !== undefined, input.botsCli), env, PUSH_TIMEOUT_MS, false);
    if (pushed.status !== 0) return end('failed', 'push-failed', gitFailure(pushed));
    evidence.pushed = true;

    const current = await ensureRunToken(tokenInput);
    if (!current.ok) return end('failed', current.reason, current.detail ?? null);
    // Only a pull request into the configured base counts, so one a person opened elsewhere is left alone.
    const query = `state=open&head=${encodeURIComponent(`${owner}:${input.branch}`)}&base=${encodeURIComponent(input.base)}`;
    const listed = await callApi(github, current.value.token, 'GET', `/repos/${owner}/${name}/pulls?${query}`);
    if ('error' in listed || listed.status !== 200 || !Array.isArray(listed.body)) return end('failed', 'pr-api-failed', apiFailure(listed));
    const found = listed.body.map(pullOf);
    // An entry that does not read as a pull request may be the open one, so a create could duplicate it.
    if (found.some((pull) => pull === null)) return end('failed', 'pr-api-failed', 'the open pull request list holds an entry without a number and page');
    const open = found[0] ?? null;
    if (open !== null && open !== undefined) return { ...evidence, state: 'updated', number: open.number, url: open.url };

    const created = await callApi(github, current.value.token, 'POST', `/repos/${owner}/${name}/pulls`, {
      title,
      head: input.branch,
      base: input.base,
      body: `Opened by bots for run ${input.runId} of bot ${input.botId}. Merging it is a person's call.`,
    });
    const pull = 'error' in created || created.status !== 201 ? null : pullOf(created.body);
    if (pull === null) return end('failed', 'pr-api-failed', apiFailure(created));
    return { ...evidence, state: 'opened', number: pull.number, url: pull.url };
  });
  return held.ok ? held.value : end('failed', held.reason, held.detail ?? null);
}
