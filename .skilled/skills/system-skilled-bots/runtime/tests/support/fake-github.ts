// ───────────────────────────────────────────────────────────────────
// MODULE: Fake GitHub API
// ───────────────────────────────────────────────────────────────────
//
// A loopback stand-in for the GitHub REST endpoints bots calls: the
// installation token exchange, opening, listing and reading pull requests,
// issues with their comments, labels and events, a person's permission, the
// checks of a commit with the log of a job, the checks a branch requires, and
// reading a branch ref. It checks the App JWT the way
// GitHub does (RS256 under the App's public key, the right issuer, an expiry at
// most ten minutes out), issues tokens of its own, and records every request so
// a test can read what was sent. No test reaches the real API, and no real key
// or token is used.

import { createPublicKey, generateKeyPairSync, randomBytes, verify } from 'node:crypto';
import { createServer } from 'node:http';

import type { IncomingMessage, Server, ServerResponse } from 'node:http';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** One request the fake received, with its JSON body when it had one. */
export interface FakeRequest {
  method: string;
  path: string;
  authorization: string | null;
  body: unknown;
  /** The decoded JWT header of an App-authenticated request, after the signature checked out. */
  header: Record<string, unknown> | null;
  /** The decoded JWT claims of an App-authenticated request, after the signature checked out. */
  claims: Record<string, unknown> | null;
  /** Why the fake refused the request's JWT, or null when it did not. */
  refusal: string | null;
}

/** A token the fake handed out, and what it was scoped to. */
export interface FakeToken {
  token: string;
  expiresAt: string;
  repositories: string[];
}

/** What the fake answers as, and the clock it reads. */
export interface FakeGithubOptions {
  appId: number | string;
  installationId: number;
  /** The PEM public key the App JWT must verify under. */
  publicKey: string;
  /** The clock the fake reads JWT and token times from. */
  now?: () => Date;
  /** How long an issued token lives. GitHub's is one hour. */
  tokenTtlMs?: number;
  /** The account the installation belongs to, which prefixes each granted repository's full name. */
  account?: string;
  /** What the token response reports as granted, in place of the request, to play a wider grant. */
  grant?: { permissions?: Record<string, string>; fullNames?: string[] };
  /** Answer the token request with a 307 to this base, to play a redirect. */
  redirectTokenTo?: string;
  /** Answer every create-pull-request call with this status and no pull, to play a refused create. */
  refuseCreate?: number;
  /** Text added to the page address the create call answers with. */
  pullUrlSuffix?: string;
  /** Hold the answer to every token request after the first this long, to play a slow re-mint. */
  slowRemintMs?: number;
  /** A permission the installation lacks, so a token request that asks for it is refused. */
  refusePermission?: string;
  /** Answer the first request that matches with this status, and every later one as usual. */
  failOnce?: { status: number; method?: string; path?: RegExp };
}

/** A pull request the fake holds. A test sets the optional fields to play one that moved or ended. */
export interface FakePull {
  repository: string;
  head: string;
  base: string;
  title: string;
  number: number;
  /** Absent reads as open. */
  state?: 'closed';
  /** Set beside a closed state to play a merge. */
  merged?: true;
  /** The head commit, all zeros when a test names none. */
  headSha?: string;
  /** The `owner/name` the head branch lives in, the pull request's own repository when absent. */
  headRepository?: string;
  /** Set to play one that an App opened. */
  byApp?: true;
}

/** A comment on an issue or pull request, shaped as the API returns one an App or a person wrote. */
export interface FakeComment {
  repository: string;
  issue: number;
  id: number;
  body: string;
  user: { login: string; type: 'Bot' | 'User' };
  performed_via_github_app: { id: number | string; slug: string; client_id?: string } | null;
}

/** An issue the fake holds. */
export interface FakeIssue {
  repository: string;
  number: number;
  title: string;
  body: string | null;
  /** The login of its author, null for an account that is gone. */
  author: string | null;
  labels: string[];
  /** Absent reads as open. */
  state?: 'closed';
  /** Set to play the entry GitHub lists for a pull request. */
  pullRequest?: true;
  /** The App that wrote it. Absent reads as a person's. */
  app?: FakeComment['performed_via_github_app'];
}

/** A label put on or taken off an issue. The label routes add their own. */
export interface FakeLabelEvent {
  repository: string;
  issue: number;
  event: 'labeled' | 'unlabeled';
  label: string;
  /** The login, null for an account that is gone. */
  actor: string | null;
  at: string;
}

/** A check run of a commit. */
export interface FakeCheckRun {
  repository: string;
  commit: string;
  name: string;
  status: 'queued' | 'in_progress' | 'completed';
  conclusion: string | null;
  /** The number of the run and of its job, its place in the list when absent. */
  id?: number;
  summary?: string;
  /** The log of its job. A run without one answers 404, as a run of another App does. */
  log?: string;
}

/** A check suite of a commit. */
export interface FakeCheckSuite {
  repository: string;
  commit: string;
  conclusion: string | null;
}

/** A status of a commit. The fake lists the last one added first, as GitHub does. */
export interface FakeCommitStatus {
  repository: string;
  commit: string;
  context: string;
  state: 'pending' | 'success' | 'failure' | 'error';
}

/** How every matching request fails, for as long as the entry stands in the list. */
export interface FakeFailure {
  method?: string;
  path: RegExp;
  answer: 403 | 404 | 500 | 'cut-off';
}

/** A running fake, its base URL and what it saw. */
export interface FakeGithub {
  apiBase: string;
  requests: FakeRequest[];
  tokens: FakeToken[];
  pulls: FakePull[];
  comments: FakeComment[];
  issues: FakeIssue[];
  labelEvents: FakeLabelEvent[];
  /** The permission of each person by lower-case login. Anyone else is answered with 404. */
  permissions: Map<string, string>;
  checkRuns: FakeCheckRun[];
  statuses: FakeCommitStatus[];
  checkSuites: FakeCheckSuite[];
  /** The checks each branch requires, by its protection and by a ruleset. */
  requiredChecks: Map<string, { protection?: string[]; ruleset?: string[] }>;
  /** Empty by default. A test adds and removes entries while the fake runs. */
  failures: FakeFailure[];
  close(): Promise<void>;
}

/** A throwaway RSA key pair generated for one test, never a real App key. */
export interface TestKeyPair {
  privateKey: string;
  publicKey: string;
}

/** The most a JWT may live, as GitHub enforces it. */
export const JWT_MAX_SECONDS = 600;

// ───────────────────────────────────────────────────────────────────
// 2. HELPERS
// ───────────────────────────────────────────────────────────────────

/** Generate a fresh 2048-bit RSA key pair in PEM, for one test run only. */
export function generateTestKeyPair(): TestKeyPair {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
  });
  return { privateKey, publicKey };
}

function send(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { 'Content-Type': 'application/json' });
  response.end(JSON.stringify(body));
}

// Promise more bytes than are sent, then drop the connection.
function cutOff(response: ServerResponse): void {
  response.writeHead(200, { 'Content-Type': 'application/json', 'Content-Length': '500' });
  response.write('{"number": 1, ', () => response.destroy());
}

function pageOf<T>(all: readonly T[], query: URLSearchParams): T[] {
  const size = Number(query.get('per_page') ?? 30);
  const from = (Number(query.get('page') ?? 1) - 1) * size;
  return all.slice(from, from + size);
}

async function readBody(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  const text = Buffer.concat(chunks).toString('utf8');
  if (text === '') return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** The claims of a JWT that verifies under the key, else the reason it does not. */
function checkJwt(
  authorization: string | null,
  options: FakeGithubOptions,
  nowSeconds: number,
): { header: Record<string, unknown>; claims: Record<string, unknown> } | { refusal: string } {
  const match = /^Bearer ([^.]+)\.([^.]+)\.([^.]+)$/.exec(authorization ?? '');
  if (match === null) return { refusal: 'no bearer JWT' };
  const [, header, payload, signature] = match;
  const signed = verify('sha256', Buffer.from(`${header}.${payload}`), createPublicKey(options.publicKey), Buffer.from(signature, 'base64url'));
  if (!signed) return { refusal: 'signature' };
  const decoded = JSON.parse(Buffer.from(header, 'base64url').toString('utf8')) as Record<string, unknown>;
  if (decoded.alg !== 'RS256') return { refusal: 'algorithm' };
  const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Record<string, unknown>;
  if (String(claims.iss) !== String(options.appId)) return { refusal: 'issuer' };
  if (typeof claims.iat !== 'number' || claims.iat > nowSeconds) return { refusal: 'issued-in-future' };
  if (typeof claims.exp !== 'number' || claims.exp <= nowSeconds || claims.exp - nowSeconds > JWT_MAX_SECONDS) return { refusal: 'expiry' };
  return { header: decoded, claims };
}

// ───────────────────────────────────────────────────────────────────
// 3. SERVER
// ───────────────────────────────────────────────────────────────────

/**
 * Start the fake on an ephemeral 127.0.0.1 port.
 *
 * @returns The running fake; call close() when the test ends.
 */
export async function startFakeGithub(options: FakeGithubOptions): Promise<FakeGithub> {
  const now = options.now ?? (() => new Date());
  const ttl = options.tokenTtlMs ?? 60 * 60_000;
  const requests: FakeRequest[] = [];
  const tokens: FakeToken[] = [];
  const pulls: FakeGithub['pulls'] = [];
  const comments: FakeGithub['comments'] = [];
  const issues: FakeGithub['issues'] = [];
  const labelEvents: FakeGithub['labelEvents'] = [];
  const permissions: FakeGithub['permissions'] = new Map();
  const checkRuns: FakeGithub['checkRuns'] = [];
  const statuses: FakeGithub['statuses'] = [];
  const checkSuites: FakeGithub['checkSuites'] = [];
  const requiredChecks: FakeGithub['requiredChecks'] = new Map();
  const failures: FakeGithub['failures'] = [];
  let failure = options.failOnce;

  const pullBody = (pull: FakePull) => ({
    number: pull.number,
    title: pull.title,
    user: pull.byApp === true ? { login: 'fake-app[bot]', type: 'Bot' } : { login: 'ann', type: 'User' },
    state: pull.state ?? 'open',
    merged_at: pull.merged === true ? '2026-01-02T00:00:00Z' : null,
    head: { ref: pull.head, sha: pull.headSha ?? '0'.repeat(40), repo: { full_name: pull.headRepository ?? pull.repository } },
    base: { ref: pull.base },
    html_url: `https://github.com/${pull.repository}/pull/${pull.number}`,
  });

  const issueBody = (issue: FakeIssue) => ({
    number: issue.number,
    title: issue.title,
    body: issue.body,
    state: issue.state ?? 'open',
    user: issue.author === null ? null : { login: issue.author },
    labels: issue.labels.map((name) => ({ name })),
    comments: comments.filter((entry) => entry.repository === issue.repository && entry.issue === issue.number).length,
    html_url: `https://github.com/${issue.repository}/issues/${issue.number}`,
    ...(issue.pullRequest === true ? { pull_request: {} } : {}),
    performed_via_github_app: issue.app ?? null,
  });

  // Answers the issue, label, event, permission and check routes, and says whether the path was one.
  const answerTicketRoute = (request: FakeRequest, query: URLSearchParams, repository: string, rest: string, response: ServerResponse): boolean => {
    const { method } = request;
    const notFound = (message = 'Not Found'): boolean => { send(response, 404, { message }); return true; };
    const ok = (body: unknown): boolean => { send(response, 200, body); return true; };
    if (method === 'GET' && rest === 'issues') {
      const wanted = (query.get('labels') ?? '').toLowerCase().split(',').filter((label) => label !== '');
      const state = query.get('state') ?? 'open';
      const creator = query.get('creator');
      const found = issues.filter((issue) => issue.repository === repository
        && (creator === null || issue.author === creator)
        && (state === 'all' || (issue.state ?? 'open') === state)
        && wanted.every((label) => issue.labels.some((held) => held.toLowerCase() === label)));
      // Newest first unless the query asks otherwise, by number, which grows with the age of the repository.
      found.sort((a, b) => (query.get('direction') === 'asc' ? a.number - b.number : b.number - a.number));
      return ok(pageOf(found, query).map(issueBody));
    }
    if (method === 'POST' && rest === 'issues') {
      const { title, body } = request.body as { title: string; body: string };
      const issue: FakeIssue = {
        repository, title, body, number: Math.max(0, ...issues.map((entry) => entry.number)) + 1,
        author: 'fake-app[bot]', labels: [], app: { id: options.appId, slug: 'fake-app' },
      };
      issues.push(issue);
      send(response, 201, issueBody(issue));
      return true;
    }
    const permission = /^collaborators\/([^/]+)\/permission$/.exec(rest);
    if (method === 'GET' && permission !== null) {
      const held = permissions.get(decodeURIComponent(permission[1]!).toLowerCase());
      return held === undefined ? notFound() : ok({ permission: held });
    }
    const commit = /^commits\/([^/]+)\/(check-runs|check-suites|statuses)$/.exec(rest);
    if (method === 'GET' && commit !== null) {
      const ofCommit = (entry: { repository: string; commit: string }): boolean => entry.repository === repository && entry.commit === commit[1];
      if (commit[2] === 'statuses') return ok(pageOf(statuses.filter(ofCommit).reverse(), query));
      if (commit[2] === 'check-suites') {
        const suites = checkSuites.filter(ofCommit);
        return ok({ total_count: suites.length, check_suites: pageOf(suites, query) });
      }
      const wanted = query.get('check_name');
      const runs = checkRuns.filter((run) => ofCommit(run) && (wanted === null || run.name === wanted));
      const bodies = pageOf(runs, query).map(({ summary, log: _log, ...run }) => (
        { ...run, id: run.id ?? checkRuns.findIndex((entry) => entry.name === run.name && ofCommit(entry)) + 1, output: { summary: summary ?? null } }));
      return ok({ total_count: runs.length, check_runs: bodies });
    }
    const guarded = /^(rules\/)?branches\/([^/]+)$/.exec(rest);
    if (method === 'GET' && guarded !== null) {
      const { protection, ruleset } = requiredChecks.get(decodeURIComponent(guarded[2]!)) ?? {};
      if (guarded[1] === undefined) {
        return ok({ protection: { enabled: protection !== undefined, required_status_checks: { contexts: protection ?? [], checks: [] } } });
      }
      const rule = { type: 'required_status_checks', parameters: { required_status_checks: (ruleset ?? []).map((context) => ({ context })) } };
      return ok(ruleset === undefined ? [] : [{ type: 'deletion' }, rule]);
    }
    const job = /^actions\/jobs\/(\d+)\/logs$/.exec(rest);
    if (method === 'GET' && job !== null) {
      if (checkRuns.find((run) => run.repository === repository && run.id === Number(job[1]))?.log === undefined) return notFound();
      response.writeHead(302, { Location: `${apiBase()}/log-store/${job[1]}` });
      response.end();
      return true;
    }
    const route = /^issues\/(\d+)(?:\/(events|labels)(?:\/([^/]+))?)?$/.exec(rest);
    if (route === null) return false;
    const issue = issues.find((entry) => entry.repository === repository && entry.number === Number(route[1]));
    if (issue === undefined) return notFound();
    const record = (event: FakeLabelEvent['event'], label: string): void => {
      labelEvents.push({ repository, issue: issue.number, event, label, actor: 'fake-app[bot]', at: now().toISOString() });
    };
    if (method === 'GET' && route[2] === undefined) return ok(issueBody(issue));
    if (method === 'GET' && route[2] === 'events') {
      const found = labelEvents.filter((entry) => entry.repository === repository && entry.issue === issue.number);
      return ok(pageOf(found, query).map(({ event, label, actor, at }) => (
        { event, label: { name: label }, actor: actor === null ? null : { login: actor }, created_at: at })));
    }
    if (method === 'POST' && route[2] === 'labels' && route[3] === undefined) {
      for (const label of (request.body as { labels: string[] }).labels) {
        if (issue.labels.some((held) => held.toLowerCase() === label.toLowerCase())) continue;
        issue.labels.push(label);
        record('labeled', label);
      }
      return ok(issue.labels.map((name) => ({ name })));
    }
    if (method === 'DELETE' && route[2] === 'labels' && route[3] !== undefined) {
      const label = decodeURIComponent(route[3]);
      const index = issue.labels.findIndex((held) => held.toLowerCase() === label.toLowerCase());
      if (index === -1) return notFound('Label does not exist');
      issue.labels.splice(index, 1);
      record('unlabeled', label);
      return ok(issue.labels.map((name) => ({ name })));
    }
    return false;
  };

  const apiBase = (): string => {
    const address = server.address();
    return `http://127.0.0.1:${typeof address === 'object' && address !== null ? address.port : 0}`;
  };

  const tokenScope = (authorization: string | null): FakeToken | null => {
    const token = /^(?:token|Bearer) (\S+)$/.exec(authorization ?? '')?.[1];
    const found = tokens.find((entry) => entry.token === token);
    return found !== undefined && Date.parse(found.expiresAt) > now().getTime() ? found : null;
  };

  const server: Server = createServer((request, response) => {
    void (async () => {
      const path = new URL(request.url ?? '/', 'http://fake').pathname;
      const authorization = typeof request.headers.authorization === 'string' ? request.headers.authorization : null;
      const body = await readBody(request);
      const entry: FakeRequest = { method: request.method ?? '', path, authorization, body, header: null, claims: null, refusal: null };
      requests.push(entry);

      if (failure !== undefined && (failure.method ?? entry.method) === entry.method && (failure.path?.test(path) ?? true)) {
        const { status } = failure;
        failure = undefined;
        return send(response, status, { message: 'Server Error' });
      }

      const planned = failures.find((entry) => (entry.method ?? request.method) === request.method && entry.path.test(path));
      if (planned !== undefined) return planned.answer === 'cut-off' ? cutOff(response) : send(response, planned.answer, { message: 'Planned failure' });

      const tokenRoute = /^\/app\/installations\/(\d+)\/access_tokens$/.exec(path);
      if (request.method === 'POST' && tokenRoute !== null && options.redirectTokenTo !== undefined) {
        response.writeHead(307, { Location: `${options.redirectTokenTo}${path}` });
        return response.end();
      }
      if (request.method === 'POST' && tokenRoute !== null) {
        if (options.slowRemintMs !== undefined && tokens.length > 0) await new Promise((done) => setTimeout(done, options.slowRemintMs));
        const checked = checkJwt(authorization, options, Math.floor(now().getTime() / 1000));
        if ('refusal' in checked) {
          entry.refusal = checked.refusal;
          return send(response, 401, { message: 'A JSON web token could not be decoded' });
        }
        entry.header = checked.header;
        entry.claims = checked.claims;
        if (Number(tokenRoute[1]) !== options.installationId) return send(response, 404, { message: 'Not Found' });
        const repositories = (body as { repositories?: unknown } | null)?.repositories;
        if (!Array.isArray(repositories) || repositories.some((name) => typeof name !== 'string')) {
          return send(response, 422, { message: 'repositories must be names' });
        }
        const asked = (body as { permissions?: Record<string, string> }).permissions ?? {};
        if (options.refusePermission !== undefined && Object.hasOwn(asked, options.refusePermission)) {
          return send(response, 422, { message: 'The permissions requested are not granted to this installation.' });
        }
        const issued: FakeToken = {
          token: `ghs_fake${randomBytes(18).toString('hex')}`,
          expiresAt: new Date(now().getTime() + ttl).toISOString(),
          repositories: [...repositories] as string[],
        };
        tokens.push(issued);
        const account = options.account ?? 'acme';
        const fullNames = options.grant?.fullNames ?? issued.repositories.map((name) => `${account}/${name}`);
        return send(response, 201, {
          token: issued.token,
          expires_at: issued.expiresAt,
          // GitHub adds metadata: read to every App token, whatever the request asked for.
          permissions: options.grant?.permissions ?? { ...((body as { permissions?: Record<string, string> }).permissions ?? {}), metadata: 'read' },
          repository_selection: 'selected',
          repositories: fullNames.map((fullName) => ({ name: fullName.split('/')[1], full_name: fullName })),
        });
      }

      if (request.method === 'GET' && path === '/app') {
        const checked = checkJwt(authorization, options, Math.floor(now().getTime() / 1000));
        return 'refusal' in checked ? send(response, 401, { message: checked.refusal }) : send(response, 200, { slug: 'fake-app' });
      }
      const stored = /^\/log-store\/(\d+)$/.exec(path);
      if (request.method === 'GET' && stored !== null) {
        response.writeHead(200, { 'Content-Type': 'text/plain' });
        return response.end(checkRuns.find((run) => run.id === Number(stored[1]))?.log);
      }

      const query = new URL(request.url ?? '/', 'http://fake').searchParams;
      const repoRoute = /^\/repos\/([^/]+)\/([^/]+)\/(pulls(?:\/(\d+))?|issues\/(\d+)\/comments|git\/ref\/heads\/(.+))$/.exec(path);
      if (repoRoute !== null) {
        const [, owner, name, rest, number, issue, branch] = repoRoute;
        const scope = tokenScope(authorization);
        if (scope === null) return send(response, 401, { message: 'Bad credentials' });
        if (!scope.repositories.includes(name)) return send(response, 404, { message: 'Not Found' });
        if (request.method === 'POST' && rest === 'pulls' && options.refuseCreate !== undefined) {
          return send(response, options.refuseCreate, { message: 'Validation Failed' });
        }
        // A head filter names a pull as `owner:branch` and a base filter by its base. As at GitHub, only open
        // pulls are listed unless the state asks for more.
        if (request.method === 'GET' && rest === 'pulls') {
          const head = query.get('head');
          const base = query.get('base');
          const state = query.get('state') ?? 'open';
          const found = pulls.filter((pull) => pull.repository === `${owner}/${name}`
            && (state === 'all' || (pull.state ?? 'open') === state)
            && (head === null || `${owner}:${pull.head}` === head)
            && (base === null || pull.base === base));
          return send(response, 200, pageOf(found, query).map(pullBody));
        }
        if (request.method === 'GET' && number !== undefined) {
          const pull = pulls.find((entry) => entry.repository === `${owner}/${name}` && entry.number === Number(number));
          return pull === undefined ? send(response, 404, { message: 'Not Found' }) : send(response, 200, pullBody(pull));
        }
        if (issue !== undefined && request.method === 'POST') {
          const comment: FakeComment = {
            repository: `${owner}/${name}`,
            issue: Number(issue),
            id: comments.length + 1,
            body: String((body as { body?: unknown } | null)?.body),
            user: { login: 'fake-app[bot]', type: 'Bot' },
            performed_via_github_app: { id: options.appId, slug: 'fake-app' },
          };
          comments.push(comment);
          return send(response, 201, comment);
        }
        if (issue !== undefined && request.method === 'GET') {
          const listed = comments.filter((entry) => entry.repository === `${owner}/${name}` && entry.issue === Number(issue));
          return send(response, 200, pageOf(listed, query));
        }
        if (request.method === 'POST' && rest === 'pulls') {
          const fields = (body ?? {}) as { head?: string; base?: string; title?: string };
          const pull = { repository: `${owner}/${name}`, head: String(fields.head), base: String(fields.base), title: String(fields.title), number: pulls.length + 1 };
          pulls.push(pull);
          return send(response, 201, { number: pull.number, html_url: `https://github.com/${owner}/${name}/pull/${pull.number}${options.pullUrlSuffix ?? ''}` });
        }
        if (request.method === 'GET' && branch !== undefined) {
          return send(response, 200, { ref: `refs/heads/${branch}`, object: { type: 'commit', sha: '0'.repeat(40) } });
        }
      }
      const ticketRoute = /^\/repos\/([^/]+)\/([^/]+)\/((?:issues|collaborators|commits|branches|rules|actions)(?:\/.+)?)$/.exec(path);
      if (ticketRoute !== null) {
        const [, owner, name, rest] = ticketRoute;
        const scope = tokenScope(authorization);
        if (scope === null) return send(response, 401, { message: 'Bad credentials' });
        if (scope.repositories.includes(name!) && answerTicketRoute(entry, query, `${owner}/${name}`, rest!, response)) return;
      }
      return send(response, 404, { message: 'Not Found' });
    })();
  });

  await new Promise<void>((settle) => server.listen(0, '127.0.0.1', settle));
  return {
    apiBase: apiBase(),
    requests,
    tokens,
    pulls,
    comments,
    issues,
    labelEvents,
    permissions,
    checkRuns,
    statuses,
    checkSuites,
    requiredChecks,
    failures,
    close: () => new Promise<void>((settle) => {
      server.closeAllConnections();
      server.close(() => settle());
    }),
  };
}
