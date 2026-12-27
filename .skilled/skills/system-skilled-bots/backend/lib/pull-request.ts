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
// and a new release can add more, so before any token is minted every config
// key the run added or changed must be on a short list of inert keys, and an
// include refuses the step wherever it came from. A bot tree is a linked
// worktree that shares the operator checkout's config, so the keys the
// operator had before the run are read from a baseline the runner took when
// it made the tree, held outside the tree, and are left alone. A baseline is
// only what the shared config held when the tree was made, which an earlier
// run may have written, so it never vouches for a key that steers the
// transport: those must be inert on every run. A second layer pins the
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
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { BRANCH_NAME_PATTERN } from './definition.js';
import { ensureRunToken, withRunToken } from './github-app.js';
import { PINNED_IDENTITY_ENV } from './identity.js';
import { PROCESS_STOPPING } from './process-stop.js';
import { IDENTITY_PATTERN } from './repo-config.js';
import { httpsAddress } from './run-record.js';
import { identityStatePaths, PINNED_STATE_ROOT_ENV, writeStateFile } from './state-root.js';

import type { SpawnSyncReturns } from 'node:child_process';

import type { RunTokenInput } from './github-app.js';
import type { GithubConfig, Result } from './repo-config.js';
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
  /**
   * The digests of the checkout config entries taken when the tree was made, before the bot ran.
   * Those entries are the operator's and pass. Null holds every entry to the inert list.
   */
  configBaseline?: readonly string[] | null;
}

/** The reason a run that wrote the operator's shared repository config is told in the inbox. */
export const CONFIG_CHANGED = 'config-changed';

/** Added to the run id to name that notice, so it never takes the place of the run's failure notice. */
export const CONFIG_CHANGED_NOTICE_SUFFIX = '.config-changed';

/** The folder under an identity's state that holds the config baseline of each bot tree. */
export const CONFIG_BASELINE_FOLDER = 'pr-config-baselines';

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

/**
 * Keys that steer where the push and its credential go: every http setting, scoped by URL or
 * not, which outranks a plain command-line pin, URL rewrites, credential and protocol settings,
 * remotes, and the programs git starts for ssh, a proxy or a prompt. No baseline vouches for them.
 */
const TRANSPORT_KEY = /^(?:http\.|url\.|credential\.|protocol\.|remote\.|core\.sshcommand$|core\.gitproxy$|core\.askpass$)/;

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
  return { ...gitEnv(env), [PINNED_STATE_ROOT_ENV]: stateRoot, [PINNED_IDENTITY_ENV]: identity };
}

// The short list of the runner's variables, with no system or global config and no prompt.
function gitEnv(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const out: NodeJS.ProcessEnv = {};
  for (const key of ENV_PASSTHROUGH) {
    if (typeof env[key] === 'string' && env[key] !== '') out[key] = env[key];
  }
  out.GIT_CONFIG_NOSYSTEM = '1';
  out.GIT_CONFIG_GLOBAL = '/dev/null';
  out.GIT_TERMINAL_PROMPT = '0';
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
 * signing, and the https transport only. The sparse setting keeps a change to a left-out file of
 * a lean copy visible here. The file transport is allowed only for a push a test
 * points at a local bare repository.
 */
export function gitPins(allowFileTransport = false): string[] {
  return [
    '-c', 'core.hooksPath=/dev/null',
    '-c', 'core.fsmonitor=',
    '-c', 'core.sparseCheckout=true',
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

interface ConfigEntry {
  scope: string;
  key: string;
  value: string;
}

/**
 * Every config entry of a checkout with the scope it comes from, read as the push reads it, with
 * no system or global config: the repository file, the worktree file and anything they include.
 * Read without the pins, which would list as config of their own. Reading config runs nothing.
 */
function listCheckoutConfig(workDir: string, env: NodeJS.ProcessEnv): Result<ConfigEntry[]> {
  const listed = git(workDir, ['config', '--list', '-z', '--show-scope'], env, GIT_TIMEOUT_MS, false);
  if (listed.status !== 0) return { ok: false, reason: 'config-unreadable', detail: gitFailure(listed) };
  const parts = String(listed.stdout).split('\0');
  const entries: ConfigEntry[] = [];
  for (let at = 0; at + 1 < parts.length; at += 2) {
    const pair = parts[at + 1] ?? '';
    const cut = pair.indexOf('\n');
    entries.push({ scope: parts[at] ?? '', key: cut === -1 ? pair : pair.slice(0, cut), value: cut === -1 ? '' : pair.slice(cut + 1) });
  }
  return { ok: true, value: entries };
}

// A digest rather than the value, so a baseline never copies an operator's config value to disk.
function entryDigest(entry: ConfigEntry): string {
  return createHash('sha256').update(`${entry.scope}\0${entry.key.toLowerCase()}\0${entry.value}`).digest('hex');
}

/**
 * The baseline of a checkout's config: one digest per entry, scope, name and value together.
 *
 * @returns The digests, or `config-unreadable`.
 */
export function configBaseline(workDir: string, env: NodeJS.ProcessEnv): Result<string[]> {
  const listed = listCheckoutConfig(workDir, gitEnv(env));
  return listed.ok ? { ok: true, value: listed.value.map(entryDigest) } : listed;
}

/** The baseline file of one bot tree, named by a digest of its path and branch. */
export function configBaselineFile(stateRoot: string, identity: string, tree: { path: string; branch: string }): string {
  const name = createHash('sha256').update(`${tree.path}\n${tree.branch}`).digest('hex').slice(0, 32);
  return join(identityStatePaths(stateRoot, identity).base, CONFIG_BASELINE_FOLDER, `${name}.json`);
}

/** Keep a tree's baseline in the identity's state, outside the tree, for a resumed run to read. */
export function writeConfigBaseline(stateRoot: string, identity: string, tree: { path: string; branch: string }, digests: readonly string[]): void {
  writeStateFile(configBaselineFile(stateRoot, identity, tree), { schemaVersion: 1, treePath: tree.path, digests });
}

/**
 * Remove every kept baseline whose tree is gone or that does not read, so a run refused after its
 * tree was made leaves nothing behind for long. Never throws.
 *
 * @returns The names removed.
 */
export function sweepConfigBaselines(stateRoot: string, identity: string): string[] {
  const folder = join(identityStatePaths(stateRoot, identity).base, CONFIG_BASELINE_FOLDER);
  let names: string[];
  try {
    names = readdirSync(folder);
  } catch {
    return [];
  }
  const removed: string[] = [];
  for (const name of names) {
    try {
      const parsed = JSON.parse(readFileSync(join(folder, name), 'utf8')) as { treePath?: unknown };
      if (typeof parsed.treePath === 'string' && existsSync(parsed.treePath)) continue;
    } catch {
      // A file that does not read is no baseline, and goes too.
    }
    try {
      rmSync(join(folder, name), { force: true });
      removed.push(name);
    } catch {
      // Tried again by the next sweep.
    }
  }
  return removed;
}

/**
 * A config key as it may be shown to the operator: its section and name, with any subsection,
 * which the bot could have chosen, replaced by `*`.
 */
export function configKeyName(key: string): string {
  const lower = key.toLowerCase();
  const first = lower.indexOf('.');
  const last = lower.lastIndexOf('.');
  const shown = first === last ? lower : `${lower.slice(0, first)}.*.${lower.slice(last + 1)}`;
  return shown.replace(/[^a-z0-9.*_-]/g, '?');
}

/** A config key's section, subsection and variable; the section and variable lowercased, the subsection as written. */
function keyParts(key: string): { section: string; subsection: string | null; variable: string } {
  const first = key.indexOf('.');
  const last = key.lastIndexOf('.');
  if (first === last) return { section: key.slice(0, first).toLowerCase(), subsection: null, variable: key.slice(last + 1).toLowerCase() };
  return { section: key.slice(0, first).toLowerCase(), subsection: key.slice(first + 1, last), variable: key.slice(last + 1).toLowerCase() };
}

/**
 * Whether an entry is the upstream of the run's own branch, the branch name compared exactly: its
 * `merge`, or its `remote` when that names, plainly, a remote the baseline already had. A remote
 * given as a URL, a push remote, a rebase setting or any other variable of the branch is not one,
 * because it can send the operator's own push or pull somewhere new.
 */
function ownUpstreamEntry(entry: ConfigEntry, branch: string, knownRemotes: ReadonlySet<string>): boolean {
  const { section, subsection, variable } = keyParts(entry.key);
  if (section !== 'branch' || subsection !== branch) return false;
  if (variable === 'merge') return true;
  return variable === 'remote' && /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(entry.value) && knownRemotes.has(entry.value);
}

/**
 * The repository-scope config entries a run added or changed against its baseline: the shared
 * config of the operator's checkout, which a bot tree writes through. A removed entry is not one,
 * and neither is the upstream a bot set for the run's own branch to a remote the baseline had.
 *
 * @returns The keys as configKeyName shows them, in listing order, or `config-unreadable`.
 */
export function sharedConfigChanges(workDir: string, env: NodeJS.ProcessEnv, baseline: readonly string[], ownBranch: string | null = null): Result<string[]> {
  const listed = listCheckoutConfig(workDir, gitEnv(env));
  if (!listed.ok) return listed;
  const before = new Map<string, number>();
  for (const digest of baseline) before.set(digest, (before.get(digest) ?? 0) + 1);
  // A remote the baseline had is one whose URL entry is in it unchanged.
  const knownRemotes = new Set<string>();
  for (const entry of listed.value) {
    const { section, subsection, variable } = keyParts(entry.key);
    if (section === 'remote' && subsection !== null && variable === 'url' && before.has(entryDigest(entry))) knownRemotes.add(subsection);
  }
  const changed: string[] = [];
  for (const entry of listed.value) {
    const digest = entryDigest(entry);
    const left = before.get(digest) ?? 0;
    if (left > 0) {
      before.set(digest, left - 1);
      continue;
    }
    if (entry.scope === 'local' && !(ownBranch !== null && ownUpstreamEntry(entry, ownBranch, knownRemotes))) changed.push(configKeyName(entry.key));
  }
  return { ok: true, value: [...new Set(changed)] };
}

/** A tree's kept baseline, or null when none was kept or it does not read, which holds every entry to the inert list. */
export function readConfigBaseline(stateRoot: string, identity: string, tree: { path: string; branch: string }): string[] | null {
  try {
    const parsed = JSON.parse(readFileSync(configBaselineFile(stateRoot, identity, tree), 'utf8')) as { schemaVersion?: unknown; digests?: unknown };
    const digests = parsed.digests;
    if (parsed.schemaVersion !== 1 || !Array.isArray(digests) || digests.some((digest) => typeof digest !== 'string')) return null;
    return digests as string[];
  } catch {
    return null;
  }
}

/** Remove a tree's kept baseline. One already gone is not an error. */
export function removeConfigBaseline(stateRoot: string, identity: string, tree: { path: string; branch: string }): void {
  rmSync(configBaselineFile(stateRoot, identity, tree), { force: true });
}

/**
 * The first checkout config key the push must not run under. An include is refused wherever it
 * came from, because the file it names can change after any baseline. A transport key is judged
 * on every run whatever the baseline says: only origin's URL naming the run's own repository and
 * its fetch refspec in the form a clone writes pass. Of the rest, an entry in the baseline, the
 * same scope, name and value the operator had before the run, passes. Any other entry is one the
 * run added or changed: a worktree-scope one is refused, and a repository-scope one passes only
 * when it is inert.
 *
 * @param baseline - The digests taken before the run, or null to hold every entry to the inert list.
 * @returns The offending key, null when there is none, or a refusal line when the config cannot be read.
 */
export function checkoutConfigProblem(workDir: string, identity: string, env: NodeJS.ProcessEnv, baseline: readonly string[] | null = null): string | null {
  const listed = listCheckoutConfig(workDir, env);
  if (!listed.ok) return `the checkout config cannot be read: ${listed.detail ?? listed.reason}`;
  // Counted, so a value repeated during the run is not passed by the operator's single copy.
  const before = new Map<string, number>();
  for (const digest of baseline ?? []) before.set(digest, (before.get(digest) ?? 0) + 1);
  for (const entry of listed.value) {
    const lower = entry.key.toLowerCase();
    if (lower.startsWith('include.') || lower.startsWith('includeif.')) return entry.key;
    if (TRANSPORT_KEY.test(lower)) {
      if (lower === 'remote.origin.url' && isOwnOrigin(entry.value, identity)) continue;
      if (lower === 'remote.origin.fetch' && entry.value === ORIGIN_FETCH) continue;
      return entry.key;
    }
    const digest = entryDigest(entry);
    const left = before.get(digest) ?? 0;
    if (left > 0) {
      before.set(digest, left - 1);
      continue;
    }
    if (entry.scope === 'worktree') return entry.key;
    if (ALLOWED_CONFIG_KEYS.has(lower) || BRANCH_UPSTREAM_KEY.test(lower)) continue;
    return entry.key;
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
  const url = typeof pull.html_url === 'string' ? httpsAddress(pull.html_url) : null;
  return url === null ? null : { number: pull.number as number, url };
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
  const problem = checkoutConfigProblem(input.workDir, input.identity, env, input.configBaseline ?? null);
  if (problem !== null) return end('refused', 'push-config-refused', problem.startsWith('the checkout config') ? problem : configKeyName(problem));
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
  if (held.ok) return held.value;
  // The hold refuses before it mints once the process is told to end, so the step was stopped, not failed.
  if (held.reason === PROCESS_STOPPING) return end('skipped', 'stopping', 'the process is ending, so no token was minted');
  return end('failed', held.reason, held.detail ?? null);
}
