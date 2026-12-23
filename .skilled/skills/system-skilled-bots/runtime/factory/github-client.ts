// ───────────────────────────────────────────────────────────────────
// MODULE: Factory GitHub Client
// ───────────────────────────────────────────────────────────────────
//
// The factory's calls to GitHub as its App. A token is asked for one purpose
// and one repository, and is used only when the grant is exactly what was
// asked, so a read can never carry the right to push and a comment can never
// carry the right to open a pull request. A token reaches a file only for the
// length of a push or a fetch, where the git credential helper reads it.

import { DEFAULT_GITHUB_API_BASE } from '../lib/repo-config.js';
import {
  GITHUB_HOST,
  IMPLICIT_PERMISSIONS,
  MINT_TIMEOUT_MS,
  parsePrivateKey,
  processStartTime,
  REMINT_MARGIN_MS,
  removeRunToken,
  runTokenFile,
  signAppJwt,
} from '../lib/github-app.js';
import { writeStateFile } from '../lib/state-root.js';

import type { InstallationToken, RunToken } from '../lib/github-app.js';
import type { Result } from '../lib/repo-config.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** What one token is for. */
export type TokenPurpose = 'publish' | 'read' | 'issues';

/** The causes a call fails for. `github-unavailable` is the one a later try may not meet. */
export type GithubFailure = 'github-auth' | 'github-permission-missing' | 'github-unavailable';

/** The App, the one repository it is asked for and where the API answers. */
export interface GithubClientInput {
  appId: number | string;
  installationId: number;
  /** The `owner/name` every token is scoped to. */
  repository: string;
  /** The App's private key in any form the vault may hold it. */
  privateKey: string;
  apiBase?: string;
  now?: () => Date;
}

/** A pull request as far as the factory reads it. */
export interface PullRequest {
  number: number;
  url: string;
  state: 'open' | 'closed';
  headRef: string;
  headSha: string;
  /** The `owner/name` the head branch lives in, null when that repository is gone. */
  headRepository: string | null;
  baseRef: string;
  /** Whether a closed one was merged. */
  merged: boolean;
}

/** The fields a new pull request is opened with. */
export interface NewPullRequest {
  head: string;
  base: string;
  title: string;
  body: string;
}

/** An issue as far as the factory reads it. */
export interface Issue {
  number: number;
  title: string;
  /** Empty when the issue has no description. */
  body: string;
  url: string;
  /** The login of its author, null when that account is gone. */
  author: string | null;
  state: 'open' | 'closed';
  labels: string[];
  commentCount: number;
  /** This App wrote it. */
  fromSelf: boolean;
}

/** The fields a new issue is made with. */
export interface NewIssue {
  title: string;
  body: string;
}

/** A comment on an issue or pull request. */
export interface IssueComment {
  id: number;
  body: string;
  /** The login of its author, null when that account is gone. */
  author: string | null;
  /** This App posted it. */
  fromSelf: boolean;
}

/** What a person may do in the repository, as GitHub sums it up. */
export type RepositoryPermission = (typeof PERMISSIONS)[number];

/** A check run in GitHub's own words. `conclusion` is null until it has ended. */
export interface CheckRun {
  name: string;
  status: string;
  conclusion: string | null;
}

/** A check suite. `conclusion` is null until it has ended. */
export interface CheckSuite {
  conclusion: string | null;
}

/** The newest status of one context, in GitHub's own words. */
export interface CommitStatus {
  context: string;
  state: string;
}

/** Everything CI said about one commit. Both lists are empty when it said nothing. */
export interface CommitChecks {
  runs: CheckRun[];
  statuses: CommitStatus[];
}

/** What GitHub says about one failed check. */
export interface CheckDetails {
  /** Empty when the check wrote none. */
  summary: string;
  /** The end of its log, at most 16,384 bytes. A check without a log of its own fails here alone. */
  log: Result<string>;
}

/** The two ids a person may name a task by in a branch or a title. */
export interface TaskIds {
  taskId: string;
  customId: string | null;
}

/** Why the code of a task is not clear. A later try meets the same until a person changes the pull requests. */
export type TaskPullProblem = 'branch-missing' | 'branch-unclear' | 'fork-head';

/** The calls the factory makes. None of them throws for an API or network failure. */
export interface GithubClient {
  token(purpose: TokenPurpose): Promise<Result<InstallationToken>>;
  /**
   * Every pull request into this repository, open or closed, from a branch of this name in a
   * repository of the same owner. `headRepository` says which one.
   */
  pullsOfBranch(branch: string): Promise<Result<PullRequest[]>>;
  /** One pull request, or null when the number names none. */
  pull(number: number): Promise<Result<PullRequest | null>>;
  createPull(fields: NewPullRequest): Promise<Result<{ number: number; url: string }>>;
  /** The first comment this App posted on an issue or pull request whose last line is the marker. */
  findOwnComment(issue: number, marker: string): Promise<Result<{ id: number } | null>>;
  createComment(issue: number, body: string): Promise<Result<{ id: number }>>;
  /** Every open pull request into this repository, whoever opened it, oldest first. */
  openPulls(): Promise<Result<PullRequest[]>>;
  /**
   * The one open pull request whose branch or title names a task, without the ones a design check
   * opened. Fails with a `TaskPullProblem` when there is none, more than one or one from a fork.
   */
  pullOfTask(ids: TaskIds): Promise<Result<PullRequest>>;
  /** The open issues that carry a label, oldest first. Pull requests are left out. */
  listIssues(label: string): Promise<Result<Issue[]>>;
  /** Every issue this App wrote, open or closed, oldest first. */
  listOwnIssues(): Promise<Result<Issue[]>>;
  createIssue(fields: NewIssue): Promise<Result<{ number: number; url: string }>>;
  /** One issue, or null when the number names none or names a pull request. */
  issue(number: number): Promise<Result<Issue | null>>;
  /** The login that put a label on an issue last, or null when nobody did or that account is gone. */
  labeledBy(issue: number, label: string): Promise<Result<string | null>>;
  /** The latest comments on an issue, newest first: at least the last 100 when it has that many. */
  latestComments(issue: number): Promise<Result<IssueComment[]>>;
  addLabel(issue: number, label: string): Promise<Result<null>>;
  /** Take a label off an issue. One that is not on it counts as taken off. */
  removeLabel(issue: number, label: string): Promise<Result<null>>;
  /** What a person may do in this repository, `none` for a login GitHub does not know here. */
  permission(login: string): Promise<Result<RepositoryPermission>>;
  /** The latest run of each check on a commit and the newest status of each context. */
  commitChecks(commit: string): Promise<Result<CommitChecks>>;
  /** The check suites of a commit. A workflow that never started shows only here and has no check run. */
  checkSuites(commit: string): Promise<Result<CheckSuite[]>>;
  /** The names of the checks a branch requires, by its protection or by a ruleset. Empty when it requires none. */
  requiredChecks(branch: string): Promise<Result<string[]>>;
  /** The details of the failed check run of this name on a commit. */
  checkDetails(commit: string, name: string): Promise<Result<CheckDetails>>;
  /**
   * Run work while the publish token lies in the run token file, and remove the file when the
   * work ends, whether it returned or threw. A signal that ends the process leaves the file for
   * the next sweep.
   */
  withPushToken<T>(place: TokenPlace, work: () => T | Promise<T>): Promise<Result<T>>;
  /** As `withPushToken`, with the read token, for a fetch. */
  withReadToken<T>(place: TokenPlace, work: () => T | Promise<T>): Promise<Result<T>>;
}

/**
 * Where a token file lies and the run it is named after. Two calls that overlap need two run ids,
 * because the first to end removes the file of its id.
 */
export interface TokenPlace {
  stateRoot: string;
  runId: string;
}

const PERMISSIONS = ['admin', 'write', 'read', 'none'] as const;

const PURPOSE_PERMISSIONS: Readonly<Record<TokenPurpose, Readonly<Record<string, string>>>> = Object.freeze({
  publish: Object.freeze({ contents: 'write', pull_requests: 'write' }),
  read: Object.freeze({ contents: 'read', pull_requests: 'read', checks: 'read', statuses: 'read', actions: 'read', issues: 'read' }),
  issues: Object.freeze({ issues: 'write' }),
});

const API_TIMEOUT_MS = 10_000;

// A list is read to its end or refused: a marker or a pull request past the limit would otherwise
// read as absent, and the factory would post or open it a second time.
const PAGE_SIZE = 100;
const PAGE_LIMIT = 10;

/** A log can be many megabytes, and its end is what says why the check failed. */
const LOG_TAIL_BYTES = 16_384;

const FAILED_CONCLUSIONS: readonly unknown[] = ['failure', 'timed_out'];

/** The branch of a design check, by the start of its item id. */
const CHECK_BRANCH = /(?<![\p{L}\p{N}])parity-/iu;

// ───────────────────────────────────────────────────────────────────
// 2. HELPERS
// ───────────────────────────────────────────────────────────────────

type Method = 'GET' | 'POST' | 'DELETE';

interface ApiAnswer {
  status: number;
  body: unknown;
  rateLimited: boolean;
  /** Whether the answer names a further page. */
  hasNext: boolean;
}

function fail(reason: GithubFailure, detail: string): { ok: false; reason: GithubFailure; detail: string } {
  return { ok: false, reason, detail };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isPositiveInteger(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) > 0;
}

function headersOf(authorization: string): Record<string, string> {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${authorization}`,
    'Content-Type': 'application/json',
    // Git and a bot run block this process, and a connection the server closes meanwhile would end the next request
    // in a reset. Nobody could tell whether a write had arrived, so each request takes a new connection.
    Connection: 'close',
    'User-Agent': 'skilled-bots',
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

function networkFailure(error: unknown): { ok: false; reason: GithubFailure; detail: string } {
  const cause = (error as { cause?: { code?: unknown } } | null)?.cause?.code;
  return fail('github-unavailable', `network: ${typeof cause === 'string' ? cause : error instanceof Error ? error.name : 'failed'}`);
}

async function send(url: string, authorization: string, method: Method, timeoutMs: number, body?: unknown): Promise<Result<ApiAnswer>> {
  try {
    const response = await fetch(url, {
      method,
      headers: headersOf(authorization),
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(timeoutMs),
      // Only a renamed repository or an issue moved to another one redirects. That lies outside the
      // one repository the token is for, so it is refused rather than followed with the token.
      redirect: 'error',
    });
    // A body that is cut off throws here and counts as a network failure, whatever its status said.
    const text = await response.text();
    let parsed: unknown = null;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
    const rateLimited = response.headers.has('retry-after') || response.headers.get('x-ratelimit-remaining') === '0';
    const hasNext = /;\s*rel="next"/.test(response.headers.get('link') ?? '');
    return { ok: true, value: { status: response.status, body: parsed, rateLimited, hasNext } };
  } catch (error: unknown) {
    return networkFailure(error);
  }
}

/** The end of a job's log. GitHub answers with the address of a file store, which gets no token. */
async function fetchLogTail(url: string, authorization: string): Promise<Result<string>> {
  try {
    const signal = AbortSignal.timeout(API_TIMEOUT_MS);
    const asked = await fetch(url, { headers: headersOf(authorization), redirect: 'manual', signal });
    await asked.body?.cancel();
    const location = asked.headers.get('location');
    if (asked.status !== 302 || location === null) return fail('github-unavailable', `the log answered HTTP ${asked.status}`);
    const stored = await fetch(location, { redirect: 'error', signal });
    if (stored.status !== 200 || stored.body === null) {
      await stored.body?.cancel();
      return fail('github-unavailable', `the log store answered HTTP ${stored.status}`);
    }
    let tail = Buffer.alloc(0);
    for await (const chunk of stored.body) tail = Buffer.concat([tail, chunk]).subarray(-LOG_TAIL_BYTES);
    // The cut may fall inside a character, whose other bytes would read as noise.
    let start = 0;
    while (start < 3 && (tail[start] ?? 0) >> 6 === 0b10) start += 1;
    return { ok: true, value: tail.subarray(start).toString('utf8') };
  } catch (error: unknown) {
    return networkFailure(error);
  }
}

// GitHub answers a spent rate limit with 403 as well, which a later try does not meet. A
// secondary limit may say so in its message alone.
function statusFailure(answer: ApiAnswer): { ok: false; reason: GithubFailure; detail: string } {
  const message = isPlainObject(answer.body) && typeof answer.body.message === 'string' ? `: ${answer.body.message.slice(0, 200)}` : '';
  const detail = `HTTP ${answer.status}${message}`;
  if (answer.status === 403 && !answer.rateLimited && !/rate limit/i.test(message)) return fail('github-permission-missing', detail);
  if (answer.status === 401 || answer.status === 404) return fail('github-auth', detail);
  return fail('github-unavailable', detail);
}

// A token is used only once the response shows it reaches the one repository with exactly the
// asked rights, beside the ones GitHub adds to every App token.
function grantProblem(body: Record<string, unknown>, repository: string, asked: Readonly<Record<string, string>>): string | null {
  if (body.repository_selection !== 'selected') return 'token scope: not limited to selected repositories';
  const repositories = body.repositories;
  const only = Array.isArray(repositories) && repositories.length === 1 ? (repositories[0] as { full_name?: unknown } | null) : null;
  if (typeof only?.full_name !== 'string' || only.full_name.toLowerCase() !== repository.toLowerCase()) {
    return `token scope: not exactly ${repository}`;
  }
  const granted = body.permissions;
  if (!isPlainObject(granted)) return 'token scope: no permissions reported';
  for (const [name, level] of Object.entries(asked)) {
    if (granted[name] !== level) return `token scope: ${name} is not ${level}`;
  }
  for (const [name, level] of Object.entries(granted)) {
    if (!Object.hasOwn(asked, name) && IMPLICIT_PERMISSIONS[name] !== level) return `token scope: ${name} was granted beyond the request`;
  }
  return null;
}

function pullOf(value: unknown): PullRequest | null {
  if (!isPlainObject(value)) return null;
  const { number, html_url: url, state, head, base, merged_at: mergedAt } = value;
  if (!isPositiveInteger(number) || typeof url !== 'string' || !url.startsWith('https://')) return null;
  if (state !== 'open' && state !== 'closed') return null;
  if (!isPlainObject(head) || typeof head.ref !== 'string' || typeof head.sha !== 'string') return null;
  if (!isPlainObject(base) || typeof base.ref !== 'string') return null;
  // A closed one ends its item as merged or as failed, so an unclear merge date is not read as either.
  const merged = typeof mergedAt === 'string' && Number.isFinite(Date.parse(mergedAt));
  if (state === 'closed' && !merged && mergedAt !== null) return null;
  const headRepository = isPlainObject(head.repo) && typeof head.repo.full_name === 'string' ? head.repo.full_name : null;
  return { number, url, state, headRef: head.ref, headSha: head.sha, headRepository, baseRef: base.ref, merged: state === 'closed' && merged };
}

// An account that is gone reads as null, and a caller that asks who wrote something then trusts nobody.
function loginOf(user: unknown): string | null {
  return isPlainObject(user) && typeof user.login === 'string' ? user.login : null;
}

/**
 * Whether this App wrote an issue or a comment, by the entry as GitHub gives it. Nobody else can
 * set that field, while a login or a marker in the text can be copied. The App may be configured
 * by its number or by its client id.
 */
export function isOwnEntry(entry: Record<string, unknown>, appId: number | string): boolean {
  const app = entry.performed_via_github_app;
  return isPlainObject(app) && (String(app.id) === String(appId) || app.client_id === appId);
}

function issueOf(value: unknown, appId: number | string): Issue | null {
  if (!isPlainObject(value)) return null;
  const { number, title, body, html_url: url, state, labels, comments } = value;
  if (!isPositiveInteger(number) || typeof title !== 'string' || typeof url !== 'string' || !url.startsWith('https://')) return null;
  if ((typeof body !== 'string' && body !== null) || (state !== 'open' && state !== 'closed')) return null;
  if (!Array.isArray(labels) || typeof comments !== 'number') return null;
  const names = labels.map((label: unknown) => (isPlainObject(label) ? label.name : label)).filter((label) => typeof label === 'string');
  return { number, title, body: body ?? '', url, author: loginOf(value.user), state, labels: names, commentCount: comments, fromSelf: isOwnEntry(value, appId) };
}

function checkRunOf(value: unknown): CheckRun | null {
  if (!isPlainObject(value)) return null;
  const { name, status, conclusion } = value;
  if (typeof name !== 'string' || typeof status !== 'string' || (typeof conclusion !== 'string' && conclusion !== null)) return null;
  return { name, status, conclusion };
}

function checkSuiteOf(value: unknown): CheckSuite | null {
  if (!isPlainObject(value) || (typeof value.conclusion !== 'string' && value.conclusion !== null)) return null;
  return { conclusion: value.conclusion };
}

/** The names in a list of required checks, or null when it does not read. */
function contextsOf(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const names = value.map((entry: unknown) => (isPlainObject(entry) ? entry.context : entry));
  return names.every((name) => typeof name === 'string') ? names : null;
}

/** The checks one rule of a ruleset requires, none for a rule about something else. */
function ruleContextsOf(value: unknown): string[] | null {
  if (!isPlainObject(value) || typeof value.type !== 'string') return null;
  if (value.type !== 'required_status_checks') return [];
  return isPlainObject(value.parameters) ? contextsOf(value.parameters.required_status_checks) : null;
}

/** Whether a text holds an id as a word of its own, so `CU-86abc_name` holds `86abc` and `86abcd` does not. */
function namesId(text: string, id: string): boolean {
  const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return id !== '' && new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'iu').test(text);
}

function statusOf(value: unknown): CommitStatus | null {
  if (!isPlainObject(value) || typeof value.context !== 'string' || typeof value.state !== 'string') return null;
  return { context: value.context, state: value.state };
}

// An entry that does not read is never dropped: it may be the one the caller has to act on.
function readAll<T>(entries: readonly unknown[], read: (entry: unknown) => T | null, what: string): Result<T[]> {
  const all: T[] = [];
  for (const entry of entries) {
    const value = read(entry);
    if (value === null) return fail('github-unavailable', `the ${what} list holds an unreadable entry`);
    all.push(value);
  }
  return { ok: true, value: all };
}

// ───────────────────────────────────────────────────────────────────
// 3. CLIENT
// ───────────────────────────────────────────────────────────────────

/** Make the client for one App and one repository. Nothing is sent until a call needs it. */
export function createGithubClient(input: GithubClientInput): GithubClient {
  const apiBase = input.apiBase ?? DEFAULT_GITHUB_API_BASE;
  const now = input.now ?? (() => new Date());
  const [owner, name] = input.repository.split('/') as [string, string];
  const held = new Map<TokenPurpose, InstallationToken>();

  async function token(purpose: TokenPurpose): Promise<Result<InstallationToken>> {
    const cached = held.get(purpose);
    if (cached !== undefined && Date.parse(cached.expiresAt) - now().getTime() > REMINT_MARGIN_MS) return { ok: true, value: cached };
    const key = parsePrivateKey(input.privateKey);
    if (!key.ok) return fail('github-auth', key.detail ?? key.reason);
    const asked = PURPOSE_PERMISSIONS[purpose];
    const sent = await send(
      `${apiBase}/app/installations/${input.installationId}/access_tokens`,
      signAppJwt(input.appId, key.value, now()),
      'POST',
      MINT_TIMEOUT_MS,
      { repositories: [name], permissions: asked },
    );
    if (!sent.ok) return sent;
    const { status, body } = sent.value;
    // The API answers 422 when the App or its installation lacks an asked right.
    if (status === 422) return fail('github-permission-missing', `the ${purpose} token was refused`);
    if (status !== 201) return statusFailure(sent.value);
    if (!isPlainObject(body) || typeof body.token !== 'string' || !/^[\x21-\x7e]+$/.test(body.token)
      || typeof body.expires_at !== 'string' || !Number.isFinite(Date.parse(body.expires_at))) {
      return fail('github-auth', 'the token response carries no usable token and expiry');
    }
    const problem = grantProblem(body, input.repository, asked);
    if (problem !== null) return fail('github-auth', problem);
    const minted = { token: body.token, expiresAt: body.expires_at };
    held.set(purpose, minted);
    return { ok: true, value: minted };
  }

  async function call(purpose: TokenPurpose, method: Method, path: string, body?: unknown): Promise<Result<ApiAnswer>> {
    const minted = await token(purpose);
    if (!minted.ok) return minted;
    return send(`${apiBase}/repos/${owner}/${name}${path}`, minted.value.token, method, API_TIMEOUT_MS, body);
  }

  // `field` names the list in an answer that wraps it in an object.
  async function list(path: string, field?: string): Promise<Result<unknown[]>> {
    const all: unknown[] = [];
    const joint = path.includes('?') ? '&' : '?';
    for (let page = 1; page <= PAGE_LIMIT; page += 1) {
      const answer = await call('read', 'GET', `${path}${joint}per_page=${PAGE_SIZE}&page=${page}`);
      if (!answer.ok) return answer;
      const { status, body, hasNext } = answer.value;
      if (status !== 200) return statusFailure(answer.value);
      const entries = field !== undefined && isPlainObject(body) ? body[field] : body;
      if (!Array.isArray(entries)) return fail('github-unavailable', 'the answer is not a list');
      all.push(...entries);
      // GitHub may hold entries back from a page, so a short one is the last only when it names no next.
      if (entries.length < PAGE_SIZE && !hasNext) return { ok: true, value: all };
    }
    return fail('github-unavailable', `the list does not end within ${PAGE_LIMIT} pages of ${PAGE_SIZE}`);
  }

  /** The issues of a list, without the pull requests GitHub lists among them. */
  async function listIssuesAt(path: string): Promise<Result<Issue[]>> {
    const listed = await list(path);
    if (!listed.ok) return listed;
    const issues = listed.value.filter((entry) => !isPlainObject(entry) || !isPlainObject(entry.pull_request));
    return readAll(issues, (entry) => issueOf(entry, input.appId), 'issue');
  }

  function commentOf(value: unknown): IssueComment | null {
    if (!isPlainObject(value) || !isPositiveInteger(value.id) || typeof value.body !== 'string') return null;
    return { id: value.id, body: value.body, author: loginOf(value.user), fromSelf: isOwnEntry(value, input.appId) };
  }

  async function issue(number: number): Promise<Result<Issue | null>> {
    const answer = await call('read', 'GET', `/issues/${number}`);
    if (!answer.ok) return answer;
    const { status, body } = answer.value;
    // A deleted issue answers 410.
    if (status === 404 || status === 410) return { ok: true, value: null };
    if (status !== 200) return statusFailure(answer.value);
    if (isPlainObject(body) && isPlainObject(body.pull_request)) return { ok: true, value: null };
    const read = issueOf(body, input.appId);
    return read === null ? fail('github-unavailable', 'the issue answer is unreadable') : { ok: true, value: read };
  }

  async function withToken<T>(purpose: TokenPurpose, place: TokenPlace, work: () => T | Promise<T>): Promise<Result<T>> {
    // Named first, so an unsafe run id throws before any request is made.
    const file = runTokenFile(place.stateRoot, input.repository, place.runId);
    const minted = await token(purpose);
    if (!minted.ok) return minted;
    const record: RunToken = {
      schemaVersion: 1,
      runId: place.runId,
      repository: input.repository,
      host: GITHUB_HOST,
      ...minted.value,
      pid: process.pid,
      pidStart: processStartTime(process.pid),
    };
    try {
      writeStateFile(file, record);
      return { ok: true, value: await work() };
    } finally {
      removeRunToken(place.stateRoot, input.repository, place.runId);
    }
  }

  return {
    token,

    async pullsOfBranch(branch) {
      const listed = await list(`/pulls?state=all&head=${encodeURIComponent(`${owner}:${branch}`)}`);
      if (!listed.ok) return listed;
      const pulls = listed.value.map(pullOf);
      // An entry that does not read may be the branch's own, so a create could duplicate it.
      if (pulls.some((pull) => pull === null)) return fail('github-unavailable', 'the pull request list holds an unreadable entry');
      return { ok: true, value: (pulls as PullRequest[]).filter((pull) => pull.headRef === branch) };
    },

    async pull(number) {
      const answer = await call('read', 'GET', `/pulls/${number}`);
      if (!answer.ok) return answer;
      if (answer.value.status === 404) return { ok: true, value: null };
      if (answer.value.status !== 200) return statusFailure(answer.value);
      const pull = pullOf(answer.value.body);
      return pull === null ? fail('github-unavailable', 'the pull request answer is unreadable') : { ok: true, value: pull };
    },

    async createPull(fields) {
      const answer = await call('publish', 'POST', '/pulls', fields);
      if (!answer.ok) return answer;
      if (answer.value.status !== 201) return statusFailure(answer.value);
      const { number, html_url: url } = isPlainObject(answer.value.body) ? answer.value.body : {};
      if (!isPositiveInteger(number) || typeof url !== 'string' || !url.startsWith('https://')) {
        return fail('github-unavailable', 'the created pull request has no number and page');
      }
      return { ok: true, value: { number, url } };
    },

    async findOwnComment(issue, marker) {
      const listed = await list(`/issues/${issue}/comments`);
      if (!listed.ok) return listed;
      for (const entry of listed.value) {
        // An entry that does not read may be the App's own, so a create could post it twice.
        if (!isPlainObject(entry) || !isPositiveInteger(entry.id) || typeof entry.body !== 'string') {
          return fail('github-unavailable', 'the comment list holds an unreadable entry');
        }
        // A marker further up is quoted text, and the comment belongs to the job its last line names.
        if (isOwnEntry(entry, input.appId) && entry.body.trimEnd().split(/\r?\n/).at(-1) === marker) return { ok: true, value: { id: entry.id } };
      }
      return { ok: true, value: null };
    },

    async createComment(issue, body) {
      const answer = await call('issues', 'POST', `/issues/${issue}/comments`, { body });
      if (!answer.ok) return answer;
      if (answer.value.status !== 201) return statusFailure(answer.value);
      const id = isPlainObject(answer.value.body) ? answer.value.body.id : null;
      return isPositiveInteger(id) ? { ok: true, value: { id } } : fail('github-unavailable', 'the created comment has no id');
    },

    async openPulls() {
      // Oldest first, so one opened between two pages lands at the end and shifts none of the others.
      const listed = await list('/pulls?state=open&sort=created&direction=asc');
      return listed.ok ? readAll(listed.value, pullOf, 'pull request') : listed;
    },

    async pullOfTask({ taskId, customId }) {
      const listed = await list('/pulls?state=open&sort=created&direction=asc');
      if (!listed.ok) return listed;
      const found: PullRequest[] = [];
      for (const entry of listed.value) {
        const pull = pullOf(entry);
        const { title, user } = isPlainObject(entry) ? entry : {};
        if (pull === null || typeof title !== 'string') return fail('github-unavailable', 'the pull request list holds an unreadable entry');
        const isNamed = [taskId, customId ?? ''].some((id) => namesId(pull.headRef, id) || namesId(title, id));
        // A design check of any task names its branch after its own item, and its title may name this one. A person's
        // branch may read the same, so the author counts too.
        const isOfCheck = isPlainObject(user) && user.type === 'Bot' && CHECK_BRANCH.test(pull.headRef);
        if (isNamed && !isOfCheck) found.push(pull);
      }
      const [pull] = found;
      if (pull === undefined) return { ok: false, reason: 'branch-missing' satisfies TaskPullProblem, detail: `no open pull request names ${taskId}` };
      if (found.length > 1) {
        return { ok: false, reason: 'branch-unclear' satisfies TaskPullProblem, detail: found.map(({ number }) => `#${number}`).join(', ') };
      }
      if (pull.headRepository?.toLowerCase() !== input.repository.toLowerCase()) {
        return { ok: false, reason: 'fork-head' satisfies TaskPullProblem, detail: `#${pull.number}` };
      }
      return { ok: true, value: pull };
    },

    listIssues: (label) => listIssuesAt(`/issues?state=open&labels=${encodeURIComponent(label)}&sort=created&direction=asc`),

    async listOwnIssues() {
      const key = parsePrivateKey(input.privateKey);
      if (!key.ok) return fail('github-auth', key.detail ?? key.reason);
      // Asked for by author, because the list of a busy repository would run past the page limit.
      const answer = await send(`${apiBase}/app`, signAppJwt(input.appId, key.value, now()), 'GET', API_TIMEOUT_MS);
      if (!answer.ok) return answer;
      if (answer.value.status !== 200) return statusFailure(answer.value);
      const slug = isPlainObject(answer.value.body) ? answer.value.body.slug : null;
      if (typeof slug !== 'string' || slug === '') return fail('github-unavailable', 'the App answer is unreadable');
      const issues = await listIssuesAt(`/issues?state=all&creator=${encodeURIComponent(`${slug}[bot]`)}&sort=created&direction=asc`);
      return issues.ok ? { ok: true, value: issues.value.filter(({ fromSelf }) => fromSelf) } : issues;
    },

    async createIssue(fields) {
      const answer = await call('issues', 'POST', '/issues', fields);
      if (!answer.ok) return answer;
      if (answer.value.status !== 201) return statusFailure(answer.value);
      const made = issueOf(answer.value.body, input.appId);
      return made === null ? fail('github-unavailable', 'the created issue is unreadable') : { ok: true, value: { number: made.number, url: made.url } };
    },

    issue,

    async labeledBy(number, label) {
      const listed = await list(`/issues/${number}/events`);
      if (!listed.ok) return listed;
      let latest: { at: number; login: string | null } | null = null;
      for (const entry of listed.value) {
        if (isPlainObject(entry) && typeof entry.event === 'string' && entry.event !== 'labeled') continue;
        const name = isPlainObject(entry) && isPlainObject(entry.label) ? entry.label.name : null;
        const at = isPlainObject(entry) && typeof entry.created_at === 'string' ? Date.parse(entry.created_at) : Number.NaN;
        // Skipping one that does not read could name an earlier person in place of the last.
        if (!isPlainObject(entry) || typeof name !== 'string' || !Number.isFinite(at)) {
          return fail('github-unavailable', 'the event list holds an unreadable entry');
        }
        // GitHub takes two cases of a label name for one label. Of two events in one second the later entry counts.
        if (name.toLowerCase() === label.toLowerCase() && (latest === null || at >= latest.at)) latest = { at, login: loginOf(entry.actor) };
      }
      return { ok: true, value: latest?.login ?? null };
    },

    async latestComments(number) {
      const read = await issue(number);
      if (!read.ok) return read;
      if (read.value === null) return fail('github-unavailable', 'the issue is gone');
      // The list runs oldest first. The last page may hold a single comment, so the one before it is read too.
      const last = Math.max(1, Math.ceil(read.value.commentCount / PAGE_SIZE));
      const entries: unknown[] = [];
      for (let page = Math.max(1, last - 1); page <= last; page += 1) {
        const answer = await call('read', 'GET', `/issues/${number}/comments?per_page=${PAGE_SIZE}&page=${page}`);
        if (!answer.ok) return answer;
        if (answer.value.status !== 200) return statusFailure(answer.value);
        if (!Array.isArray(answer.value.body)) return fail('github-unavailable', 'the answer is not a list');
        entries.push(...answer.value.body);
      }
      const comments = readAll(entries, commentOf, 'comment');
      return comments.ok ? { ok: true, value: comments.value.reverse() } : comments;
    },

    async addLabel(number, label) {
      const answer = await call('issues', 'POST', `/issues/${number}/labels`, { labels: [label] });
      if (!answer.ok) return answer;
      return answer.value.status === 200 ? { ok: true, value: null } : statusFailure(answer.value);
    },

    async removeLabel(number, label) {
      const answer = await call('issues', 'DELETE', `/issues/${number}/labels/${encodeURIComponent(label)}`);
      if (!answer.ok) return answer;
      // A label that is not on the issue answers 404, which is what a repeated call meets.
      return answer.value.status === 200 || answer.value.status === 404 ? { ok: true, value: null } : statusFailure(answer.value);
    },

    async permission(login) {
      const answer = await call('read', 'GET', `/collaborators/${encodeURIComponent(login)}/permission`);
      if (!answer.ok) return answer;
      if (answer.value.status === 404) return { ok: true, value: 'none' };
      if (answer.value.status !== 200) return statusFailure(answer.value);
      const held = isPlainObject(answer.value.body) ? answer.value.body.permission : null;
      const known = PERMISSIONS.find((permission) => permission === held);
      return known === undefined ? fail('github-unavailable', 'the permission answer is unreadable') : { ok: true, value: known };
    },

    async commitChecks(commit) {
      const listedRuns = await list(`/commits/${commit}/check-runs`, 'check_runs');
      if (!listedRuns.ok) return listedRuns;
      const runs = readAll(listedRuns.value, checkRunOf, 'check run');
      if (!runs.ok) return runs;
      const listedStatuses = await list(`/commits/${commit}/statuses`);
      if (!listedStatuses.ok) return listedStatuses;
      const statuses = readAll(listedStatuses.value, statusOf, 'status');
      if (!statuses.ok) return statuses;
      // GitHub keeps every status ever set and lists the newest first.
      const newest = new Map<string, CommitStatus>();
      for (const status of statuses.value) if (!newest.has(status.context)) newest.set(status.context, status);
      return { ok: true, value: { runs: runs.value, statuses: [...newest.values()] } };
    },

    async checkSuites(commit) {
      const listed = await list(`/commits/${commit}/check-suites`, 'check_suites');
      return listed.ok ? readAll(listed.value, checkSuiteOf, 'check suite') : listed;
    },

    async requiredChecks(branch) {
      // The protection's own route asks for a right over the settings. The branch itself names its checks too.
      const answer = await call('read', 'GET', `/branches/${encodeURIComponent(branch)}`);
      if (!answer.ok) return answer;
      if (answer.value.status !== 200) return statusFailure(answer.value);
      const protection = isPlainObject(answer.value.body) ? answer.value.body.protection : null;
      if (!isPlainObject(protection)) return fail('github-unavailable', 'the branch answer is unreadable');
      const required = protection.required_status_checks ?? { contexts: [] };
      const names = isPlainObject(required) ? contextsOf(required.contexts) : null;
      if (names === null) return fail('github-unavailable', 'the branch answer is unreadable');
      const listed = await list(`/rules/branches/${encodeURIComponent(branch)}`);
      if (!listed.ok) return listed;
      const ofRules = readAll(listed.value, ruleContextsOf, 'rule');
      return ofRules.ok ? { ok: true, value: [...new Set([...names, ...ofRules.value.flat()])] } : ofRules;
    },

    async checkDetails(commit, check) {
      const listed = await list(`/commits/${commit}/check-runs?check_name=${encodeURIComponent(check)}`, 'check_runs');
      if (!listed.ok) return listed;
      // Two workflows may each have a job of this name, and one of them may have passed.
      const run = listed.value.filter(isPlainObject).find((entry) => entry.name === check && FAILED_CONCLUSIONS.includes(entry.conclusion));
      if (run === undefined || !isPositiveInteger(run.id)) return fail('github-unavailable', 'no failed check run of this name');
      const summary = isPlainObject(run.output) && typeof run.output.summary === 'string' ? run.output.summary : '';
      const minted = await token('read');
      if (!minted.ok) return minted;
      // GitHub Actions gives a job and its check run one number. A check of another App has no such job.
      const log = await fetchLogTail(`${apiBase}/repos/${owner}/${name}/actions/jobs/${run.id}/logs`, minted.value.token);
      return { ok: true, value: { summary, log } };
    },

    withPushToken: (place, work) => withToken('publish', place, work),
    withReadToken: (place, work) => withToken('read', place, work),
  };
}
