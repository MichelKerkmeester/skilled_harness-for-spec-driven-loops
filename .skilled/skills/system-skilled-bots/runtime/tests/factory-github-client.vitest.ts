// ───────────────────────────────────────────────────────────────────
// MODULE: Factory GitHub Client Tests
// ───────────────────────────────────────────────────────────────────
//
// The three token purposes, the pull request, comment, issue and check calls
// and the token files of a push and a fetch, against a loopback fake of the
// GitHub API and a key pair made for this file. No real App, key or token is
// used.

import { existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { createGithubClient, isOwnEntry } from '../factory/github-client.js';
import { readRunToken, REMINT_MARGIN_MS, runTokenFile } from '../lib/github-app.js';
import { cleanupTemp, tempDir } from './support.js';
import { generateTestKeyPair, startFakeGithub } from './support/fake-github.js';

import type { ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

import type { GithubClientInput, TokenPurpose } from '../factory/github-client.js';
import type { FakeGithub, FakeGithubOptions } from './support/fake-github.js';

// ───────────────────────────────────────────────────────────────────
// 1. FIXTURES
// ───────────────────────────────────────────────────────────────────

const APP_ID = 4242;
const INSTALLATION_ID = 77;
const REPOSITORY = 'acme/widgets';
const KEYS = generateTestKeyPair();
const MARKER = '<!-- factory-job: run-1 -->';

const fakes: Array<{ close(): Promise<void> }> = [];

afterEach(async () => {
  vi.restoreAllMocks();
  for (const fake of fakes.splice(0)) await fake.close();
  cleanupTemp();
});

async function fake(options: Partial<FakeGithubOptions> = {}): Promise<FakeGithub> {
  const started = await startFakeGithub({ appId: APP_ID, installationId: INSTALLATION_ID, publicKey: KEYS.publicKey, ...options });
  fakes.push(started);
  return started;
}

function client(api: Pick<FakeGithub, 'apiBase'>, overrides: Partial<GithubClientInput> = {}) {
  return createGithubClient({
    appId: APP_ID,
    installationId: INSTALLATION_ID,
    repository: REPOSITORY,
    privateKey: KEYS.privateKey,
    apiBase: api.apiBase,
    ...overrides,
  });
}

// A server that answers in ways the fake never does. It mints as GitHub does unless `mint` answers,
// and gives every other request to `answer`.
async function oddApi(answer: (response: ServerResponse, url: URL) => void, mint?: (response: ServerResponse) => void): Promise<Pick<FakeGithub, 'apiBase'>> {
  const server = createServer((request, response) => {
    let text = '';
    request.on('data', (chunk) => { text += String(chunk); });
    request.on('end', () => {
      const url = new URL(request.url ?? '/', 'http://odd');
      if (!url.pathname.endsWith('/access_tokens')) return answer(response, url);
      if (mint !== undefined) return mint(response);
      const { permissions } = JSON.parse(text) as { permissions: object };
      json(response, 201, {
        token: 'ghs_odd',
        expires_at: new Date(Date.now() + 60 * 60_000).toISOString(),
        permissions,
        repository_selection: 'selected',
        repositories: [{ full_name: REPOSITORY }],
      });
    });
  });
  await new Promise<void>((settle) => server.listen(0, '127.0.0.1', settle));
  const odd = {
    apiBase: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    close: () => new Promise<void>((settle) => {
      server.closeAllConnections();
      server.close(() => settle());
    }),
  };
  fakes.push(odd);
  return odd;
}

function json(response: ServerResponse, status: number, body: unknown, headers: Record<string, string> = {}): void {
  response.writeHead(status, { 'Content-Type': 'application/json', ...headers });
  response.end(JSON.stringify(body));
}

// Promise more bytes than are sent, then drop the connection.
function cutOff(response: ServerResponse, status: number): void {
  response.writeHead(status, { 'Content-Type': 'application/json', 'Content-Length': '500' });
  response.write('{"number": 1, ', () => response.destroy());
}

function mintBodies(api: FakeGithub): unknown[] {
  return api.requests.filter((request) => request.path.endsWith('/access_tokens')).map((request) => request.body);
}

// ───────────────────────────────────────────────────────────────────
// 2. TOKENS
// ───────────────────────────────────────────────────────────────────

describe('tokens', () => {
  const rights: Array<[TokenPurpose, Record<string, string>]> = [
    ['publish', { contents: 'write', pull_requests: 'write' }],
    ['read', { contents: 'read', pull_requests: 'read', checks: 'read', statuses: 'read', actions: 'read', issues: 'read' }],
    ['issues', { issues: 'write' }],
  ];

  it.each(rights)('asks the %s token for one repository and exactly its rights', async (purpose, permissions) => {
    const api = await fake();
    expect(await client(api).token(purpose)).toMatchObject({ ok: true });
    expect(mintBodies(api)).toEqual([{ repositories: ['widgets'], permissions }]);
  });

  it('keeps one token per purpose and mints again near its expiry', async () => {
    let at = Date.now();
    const api = await fake({ now: () => new Date(at) });
    const github = client(api, { now: () => new Date(at) });
    await github.token('publish');
    await github.token('publish');
    await github.token('issues');
    expect(api.tokens).toHaveLength(2);
    at += 60 * 60_000 - REMINT_MARGIN_MS;
    await github.token('publish');
    expect(api.tokens).toHaveLength(3);
  });

  it.each([
    ['one permission more', { permissions: { issues: 'write', contents: 'write', metadata: 'read' } }],
    ['a lower level', { permissions: { issues: 'read', metadata: 'read' } }],
    ['one repository more', { fullNames: ['acme/widgets', 'acme/other'] }],
  ])('refuses a grant with %s as github-auth', async (_label, grant) => {
    const api = await fake({ grant });
    expect(await client(api).token('issues')).toMatchObject({ ok: false, reason: 'github-auth' });
  });

  it('refuses a grant over every repository of the installation, and names no token', async () => {
    const api = await oddApi(() => undefined, (response) => json(response, 201, {
      token: 'ghs_odd',
      expires_at: new Date(Date.now() + 60 * 60_000).toISOString(),
      permissions: { issues: 'write' },
      repository_selection: 'all',
      repositories: [{ full_name: REPOSITORY }],
    }));
    const answer = await client(api).token('issues');
    expect(answer).toMatchObject({ ok: false, reason: 'github-auth' });
    expect(JSON.stringify(answer)).not.toContain('ghs_odd');
  });

  it('refuses a 422 on the mint as github-permission-missing', async () => {
    const api = await fake({ refusePermission: 'contents' });
    expect(await client(api).token('publish')).toMatchObject({ ok: false, reason: 'github-permission-missing' });
  });

  it('refuses a 500 on the mint as github-unavailable, and mints on the next ask', async () => {
    const api = await fake({ failOnce: { status: 500 } });
    const github = client(api);
    expect(await github.token('publish')).toMatchObject({ ok: false, reason: 'github-unavailable' });
    expect(await github.token('publish')).toMatchObject({ ok: true });
  });

  it('refuses a key that does not parse, an App that is refused and a redirect', async () => {
    const api = await fake();
    expect(await client(api, { privateKey: 'no key' }).token('publish')).toMatchObject({ ok: false, reason: 'github-auth' });
    expect(api.requests).toHaveLength(0);
    expect(await client(api, { appId: 1 }).token('publish')).toMatchObject({ ok: false, reason: 'github-auth' });
    const redirecting = await fake({ redirectTokenTo: api.apiBase });
    expect(await client(redirecting).token('publish')).toMatchObject({ ok: false, reason: 'github-unavailable' });
    expect(api.requests).toHaveLength(1);
  });
});

// ───────────────────────────────────────────────────────────────────
// 3. PULL REQUESTS AND COMMENTS
// ───────────────────────────────────────────────────────────────────

describe('pull requests', () => {
  it('opens one, finds it open or closed by its branch and reads it by number', async () => {
    const api = await fake();
    const github = client(api);
    const created = await github.createPull({ head: 'factory/a-1', base: 'main', title: 'A', body: 'B' });
    expect(created).toMatchObject({ ok: true, value: { number: 1, url: 'https://github.com/acme/widgets/pull/1' } });
    Object.assign(api.pulls[0]!, { state: 'closed', headSha: 'a'.repeat(40), headRepository: 'eve/widgets' });
    const expected = {
      number: 1,
      url: 'https://github.com/acme/widgets/pull/1',
      state: 'closed',
      headRef: 'factory/a-1',
      headSha: 'a'.repeat(40),
      headRepository: 'eve/widgets',
      baseRef: 'main',
      merged: false,
    };
    expect(await github.pullsOfBranch('factory/a-1')).toEqual({ ok: true, value: [expected] });
    expect(await github.pull(1)).toEqual({ ok: true, value: expected });
    expect(await github.pull(9)).toEqual({ ok: true, value: null });
    expect(await github.pullsOfBranch('factory/b-1')).toEqual({ ok: true, value: [] });
  });

  it('tells a merged pull request from one that was only closed', async () => {
    const api = await fake();
    const pull = { repository: REPOSITORY, base: 'main', title: 'A', state: 'closed' as const };
    api.pulls.push({ ...pull, head: 'factory/a-1', number: 1, merged: true }, { ...pull, head: 'factory/b-1', number: 2 });
    const github = client(api);
    expect(await github.pull(1)).toMatchObject({ ok: true, value: { state: 'closed', merged: true } });
    expect(await github.pullsOfBranch('factory/b-1')).toMatchObject({ ok: true, value: [{ state: 'closed', merged: false }] });
  });

  it.each([
    ['is missing', {}],
    ['is empty', { merged_at: '' }],
    ['is no date', { merged_at: 'soon' }],
  ])('refuses a closed pull request whose merge date %s, as neither merged nor unmerged', async (_label, date) => {
    const closed = { number: 4, html_url: 'https://github.com/acme/widgets/pull/4', state: 'closed', head: { ref: 'factory/a-1', sha: 'a'.repeat(40), repo: null }, base: { ref: 'main' }, ...date };
    const api = await oddApi((response, url) => json(response, 200, url.pathname.endsWith('/4') ? closed : [closed]));
    const github = client(api);
    expect(await github.pull(4)).toMatchObject({ ok: false, reason: 'github-unavailable' });
    expect(await github.pullsOfBranch('factory/a-1')).toMatchObject({ ok: false, reason: 'github-unavailable' });
  });

  it('lists every open pull request, past the first page too', async () => {
    const api = await fake();
    for (let number = 1; number <= 102; number += 1) {
      api.pulls.push({ repository: REPOSITORY, head: `ann/${number}`, base: 'main', title: 'A', number, ...(number === 1 ? { state: 'closed' as const } : {}) });
    }
    const listed = await client(api).openPulls();
    expect(listed.ok && listed.value.map((pull) => pull.number)).toEqual(Array.from({ length: 101 }, (_, index) => index + 2));
  });

  it('opens with the publish token and reads with the read token', async () => {
    const api = await fake();
    const github = client(api);
    await github.createPull({ head: 'factory/a-1', base: 'main', title: 'A', body: 'B' });
    await github.pull(1);
    const used = api.requests.filter((request) => request.path.startsWith('/repos/')).map((request) => request.authorization);
    expect(used).toEqual(api.tokens.map((token) => `Bearer ${token.token}`));
    expect(mintBodies(api).map((body) => Object.keys((body as { permissions: object }).permissions).length)).toEqual([2, 6]);
  });

  it('answers a failed call with a reason and no token', async () => {
    const api = await fake({ failOnce: { status: 500, path: /\/pulls\/1$/ } });
    const answer = await client(api).pull(1);
    expect(answer).toMatchObject({ ok: false, reason: 'github-unavailable' });
    expect(JSON.stringify(answer)).not.toContain(api.tokens[0]!.token);
    const refused = await fake({ failOnce: { status: 403, path: /\/pulls$/ } });
    expect(await client(refused).createPull({ head: 'x', base: 'main', title: 'A', body: 'B' }))
      .toMatchObject({ ok: false, reason: 'github-permission-missing' });
  });
});

describe('comments', () => {
  it('posts a comment and finds its marker, past the first page too', async () => {
    const api = await fake();
    const github = client(api);
    for (let index = 0; index < 100; index += 1) {
      api.comments.push({ repository: REPOSITORY, issue: 3, id: index + 1, body: 'talk', user: { login: 'ann', type: 'User' }, performed_via_github_app: null });
    }
    expect(await github.findOwnComment(3, MARKER)).toEqual({ ok: true, value: null });
    expect(await github.createComment(3, `Done.\n\n${MARKER}`)).toEqual({ ok: true, value: { id: 101 } });
    expect(await github.findOwnComment(3, MARKER)).toEqual({ ok: true, value: { id: 101 } });
    expect(mintBodies(api)).toMatchObject([{ permissions: { issues: 'read' } }, { permissions: { issues: 'write' } }]);
  });

  it('ignores a marker another account wrote', async () => {
    const api = await fake();
    const written = { repository: REPOSITORY, issue: 3, body: MARKER };
    api.comments.push(
      { ...written, id: 1, user: { login: 'ann', type: 'User' }, performed_via_github_app: null },
      { ...written, id: 2, user: { login: 'other[bot]', type: 'Bot' }, performed_via_github_app: { id: 7, slug: 'other' } },
    );
    expect(await client(api).findOwnComment(3, MARKER)).toEqual({ ok: true, value: null });
  });

  it('knows its own comment when the App is named by its client id', async () => {
    const own = { id: 5, body: MARKER, performed_via_github_app: { id: 7, client_id: 'Iv1.abc' } };
    const api = await oddApi((response) => json(response, 200, [own]));
    expect(await client(api, { appId: 'Iv1.abc' }).findOwnComment(3, MARKER)).toEqual({ ok: true, value: { id: 5 } });
    expect(await client(api, { appId: 'Iv1.other' }).findOwnComment(3, MARKER)).toEqual({ ok: true, value: null });
  });

  const posted = (id: number, body: string) => ({ id, body, performed_via_github_app: { id: APP_ID } });

  it('does not take its own comment on another job for this one, wherever that holds the marker', async () => {
    const api = await oddApi((response) => json(response, 200, [
      posted(1, `Seen.\n\n${MARKER}\n\nMore.\n\n<!-- factory-job: run-2 -->`),
      posted(2, `${MARKER} is the marker.`),
      posted(3, `The marker is ${MARKER}`),
      posted(4, `>     ${MARKER}`),
    ]));
    expect(await client(api).findOwnComment(3, MARKER)).toEqual({ ok: true, value: null });
  });

  it.each([
    ['blank lines after it', `Done.\n\n${MARKER}\n \n\n`],
    ['CRLF line ends', `Done.\r\n\r\n${MARKER}`],
    ['CRLF line ends and blank lines after it', `Done.\r\n\r\n${MARKER}\r\n\r\n`],
  ])('finds the marker with %s', async (_label, body) => {
    const api = await oddApi((response) => json(response, 200, [posted(6, body)]));
    expect(await client(api).findOwnComment(3, MARKER)).toEqual({ ok: true, value: { id: 6 } });
  });

  it('stops at the page limit instead of reporting no marker', async () => {
    const api = await fake();
    for (let index = 0; index < 1000; index += 1) {
      api.comments.push({ repository: REPOSITORY, issue: 3, id: index + 1, body: 'talk', user: { login: 'ann', type: 'User' }, performed_via_github_app: null });
    }
    expect(await client(api).findOwnComment(3, MARKER)).toMatchObject({ ok: false, reason: 'github-unavailable' });
    expect(api.requests.filter((request) => request.path.endsWith('/comments'))).toHaveLength(10);
  });
});

// ───────────────────────────────────────────────────────────────────
// 4. ISSUES
// ───────────────────────────────────────────────────────────────────

const ISSUE = { repository: REPOSITORY, title: 'Fix it', body: 'It broke.', author: 'ann', labels: ['Factory'] };

describe('issues', () => {
  it('lists the open issues with a label, oldest first and past the first page, without pull requests', async () => {
    const api = await fake();
    for (let number = 103; number > 0; number -= 1) api.issues.push({ ...ISSUE, number, labels: ['Factory'] });
    api.issues.push(
      { ...ISSUE, number: 200, pullRequest: true },
      { ...ISSUE, number: 201, state: 'closed' },
      { ...ISSUE, number: 202, labels: ['other'] },
    );
    const listed = await client(api).listIssues('factory');
    expect(listed.ok && listed.value.map((issue) => issue.number)).toEqual(Array.from({ length: 103 }, (_, index) => index + 1));
  });

  it('reads one issue, also without a body or an author, and null for a number that names none', async () => {
    const api = await fake();
    api.issues.push({ ...ISSUE, number: 3 }, { ...ISSUE, number: 4, body: null, author: null, state: 'closed' }, { ...ISSUE, number: 5, pullRequest: true });
    const github = client(api);
    expect(await github.issue(3)).toEqual({
      ok: true,
      value: { number: 3, title: 'Fix it', body: 'It broke.', url: 'https://github.com/acme/widgets/issues/3', author: 'ann', state: 'open', labels: ['Factory'], commentCount: 0, fromSelf: false },
    });
    expect(await github.issue(4)).toMatchObject({ ok: true, value: { body: '', author: null, state: 'closed' } });
    expect(await github.issue(5)).toEqual({ ok: true, value: null });
    expect(await github.issue(9)).toEqual({ ok: true, value: null });
  });

  it('adds and removes a label with the issues token, twice without harm', async () => {
    const api = await fake();
    api.issues.push({ ...ISSUE, number: 3 });
    const github = client(api);
    for (let time = 0; time < 2; time += 1) {
      expect(await github.addLabel(3, 'in work/now')).toEqual({ ok: true, value: null });
      expect(await github.removeLabel(3, 'Factory')).toEqual({ ok: true, value: null });
    }
    expect(api.issues[0]!.labels).toEqual(['in work/now']);
    expect(mintBodies(api)).toEqual([{ repositories: ['widgets'], permissions: { issues: 'write' } }]);
    expect(await github.addLabel(9, 'x')).toMatchObject({ ok: false, reason: 'github-auth' });
  });

  it('names who set a label last, in any case of its name', async () => {
    const api = await fake();
    api.issues.push({ ...ISSUE, number: 3 });
    const event = { repository: REPOSITORY, issue: 3, event: 'labeled' as const, label: 'Factory' };
    const github = client(api);
    expect(await github.labeledBy(3, 'factory')).toEqual({ ok: true, value: null });
    api.labelEvents.push(
      { ...event, actor: 'bob', at: '2026-01-02T00:00:00Z' },
      { ...event, actor: 'ann', at: '2026-01-01T00:00:00Z' },
      { ...event, actor: 'eve', label: 'other', at: '2026-01-03T00:00:00Z' },
      { ...event, actor: 'eve', event: 'unlabeled', at: '2026-01-04T00:00:00Z' },
    );
    expect(await github.labeledBy(3, 'factory')).toEqual({ ok: true, value: 'bob' });
    api.labelEvents.push({ ...event, actor: null, at: '2026-01-05T00:00:00Z' });
    expect(await github.labeledBy(3, 'factory')).toEqual({ ok: true, value: null });
  });

  it('reads the permission of a person, none for a name GitHub does not know', async () => {
    const api = await fake();
    api.permissions.set('ann', 'write').set('bob', 'read').set('odd', 'owner');
    const github = client(api);
    expect(await github.permission('Ann')).toEqual({ ok: true, value: 'write' });
    expect(await github.permission('bob')).toEqual({ ok: true, value: 'read' });
    expect(await github.permission('eve/../ann')).toEqual({ ok: true, value: 'none' });
    expect(await github.permission('odd')).toMatchObject({ ok: false, reason: 'github-unavailable' });
  });

  it('reads the latest comments newest first, across the last page break, and knows its own', async () => {
    const api = await fake();
    api.issues.push({ ...ISSUE, number: 3 });
    const person = { repository: REPOSITORY, issue: 3, user: { login: 'ann', type: 'User' as const }, performed_via_github_app: null };
    for (let id = 1; id <= 200; id += 1) api.comments.push({ ...person, id, body: `talk ${id}` });
    const github = client(api);
    await github.createComment(3, 'mine');
    const latest = await github.latestComments(3);
    if (!latest.ok) throw new Error(latest.reason);
    expect(latest.value.slice(0, 2)).toEqual([
      { id: 201, body: 'mine', author: 'fake-app[bot]', fromSelf: true },
      { id: 200, body: 'talk 200', author: 'ann', fromSelf: false },
    ]);
    expect(latest.value).toHaveLength(101);
    expect(await github.latestComments(9)).toMatchObject({ ok: false });
  });

  it('knows its own comment by the client id too', async () => {
    const api = await fake({ appId: 'Iv1.abc' });
    api.issues.push({ ...ISSUE, number: 3 });
    const bot = { repository: REPOSITORY, issue: 3, body: 'x', user: { login: 'a[bot]', type: 'Bot' as const } };
    api.comments.push(
      { ...bot, id: 1, performed_via_github_app: { id: 7, slug: 'a', client_id: 'Iv1.other' } },
      { ...bot, id: 2, performed_via_github_app: { id: 8, slug: 'b', client_id: 'Iv1.abc' } },
    );
    expect(await client(api, { appId: 'Iv1.abc' }).latestComments(3)).toMatchObject({ ok: true, value: [{ id: 2, fromSelf: true }, { id: 1, fromSelf: false }] });
  });
});

describe('own issues', () => {
  it('lists the ones this App wrote, open and closed, and no pull request, person or other App', async () => {
    const api = await fake();
    const own = { ...ISSUE, author: 'fake-app[bot]', labels: [], app: { id: APP_ID, slug: 'fake-app' } };
    api.issues.push(
      { ...own, number: 1, state: 'closed' },
      { ...own, number: 2, pullRequest: true },
      { ...own, number: 3, app: { id: 9, slug: 'other' } },
      { ...own, number: 4, app: null },
      { ...ISSUE, number: 5 },
    );
    const github = client(api);
    expect(await github.createIssue({ title: 'A rule', body: MARKER })).toEqual({ ok: true, value: { number: 6, url: 'https://github.com/acme/widgets/issues/6' } });
    const listed = await github.listOwnIssues();
    expect(listed.ok && listed.value.map(({ number, state, fromSelf }) => [number, state, fromSelf])).toEqual([[1, 'closed', true], [6, 'open', true]]);
    expect(mintBodies(api)).toMatchObject([{ permissions: { issues: 'write' } }, { permissions: { issues: 'read' } }]);
  });

  it('is told by the App that GitHub names, by its number or its client id', () => {
    const by = (app: unknown) => ({ body: MARKER, user: { login: 'fake-app[bot]' }, performed_via_github_app: app });
    expect(isOwnEntry(by({ id: APP_ID }), APP_ID)).toBe(true);
    expect(isOwnEntry(by({ id: 7, client_id: 'Iv1.abc' }), 'Iv1.abc')).toBe(true);
    for (const app of [null, undefined, {}, { id: 9, client_id: 'Iv1.other' }]) {
      expect(isOwnEntry(by(app), APP_ID)).toBe(false);
      expect(isOwnEntry(by(app), 'Iv1.abc')).toBe(false);
    }
  });
});

// ───────────────────────────────────────────────────────────────────
// 5. CHECKS
// ───────────────────────────────────────────────────────────────────

describe('checks of a commit', () => {
  const commit = 'c'.repeat(40);

  it('gives every check run and the newest status of each context', async () => {
    const api = await fake();
    for (let index = 0; index < 101; index += 1) api.checkRuns.push({ repository: REPOSITORY, commit, name: `job ${index}`, status: 'completed', conclusion: 'success' });
    api.checkRuns.push({ repository: REPOSITORY, commit, name: 'slow', status: 'in_progress', conclusion: null });
    const status = { repository: REPOSITORY, commit, context: 'ci/a' };
    api.statuses.push({ ...status, state: 'pending' }, { ...status, context: 'ci/b', state: 'pending' }, { ...status, state: 'success' });
    const checks = await client(api).commitChecks(commit);
    if (!checks.ok) throw new Error(checks.reason);
    expect(checks.value.runs).toHaveLength(102);
    expect(checks.value.runs.at(-1)).toEqual({ name: 'slow', status: 'in_progress', conclusion: null });
    expect(checks.value.statuses).toEqual([{ context: 'ci/a', state: 'success' }, { context: 'ci/b', state: 'pending' }]);
  });

  it('gives two empty lists for a commit without any', async () => {
    expect(await client(await fake()).commitChecks(commit)).toEqual({ ok: true, value: { runs: [], statuses: [] } });
  });
});

describe('a failed read', () => {
  const reads: Array<[string, RegExp, (github: ReturnType<typeof client>) => Promise<unknown>]> = [
    ['listIssues', /\/issues$/, (github) => github.listIssues('Factory')],
    ['issue', /\/issues\/3$/, (github) => github.issue(3)],
    ['labeledBy', /\/events$/, (github) => github.labeledBy(3, 'Factory')],
    ['permission', /\/permission$/, (github) => github.permission('ann')],
    ['latestComments', /\/comments$/, (github) => github.latestComments(3)],
    ['openPulls', /\/pulls$/, (github) => github.openPulls()],
    ['pullOfTask', /\/pulls$/, (github) => github.pullOfTask({ taskId: '86abc', customId: null })],
    ['listOwnIssues, the App', /^\/app$/, (github) => github.listOwnIssues()],
    ['listOwnIssues, the list', /\/issues$/, (github) => github.listOwnIssues()],
    ['createIssue', /\/issues$/, (github) => github.createIssue({ title: 'A', body: 'B' })],
    ['commitChecks, the runs', /\/check-runs$/, (github) => github.commitChecks('c')],
    ['commitChecks, the statuses', /\/statuses$/, (github) => github.commitChecks('c')],
  ];

  it.each(reads)('is never an empty answer of %s', async (_label, path, read) => {
    const api = await fake();
    api.issues.push({ ...ISSUE, number: 3 });
    api.permissions.set('ann', 'write');
    api.comments.push({ repository: REPOSITORY, issue: 3, id: 1, body: 'x', user: { login: 'ann', type: 'User' }, performed_via_github_app: null });
    api.pulls.push({ repository: REPOSITORY, head: 'CU-86abc', base: 'main', title: 'A', number: 7 });
    const github = client(api);
    for (const [answer, reason] of [[500, 'github-unavailable'], [403, 'github-permission-missing'], ['cut-off', 'github-unavailable']] as const) {
      api.failures.splice(0, 1, { path, answer });
      expect(await read(github)).toMatchObject({ ok: false, reason });
    }
    api.failures.length = 0;
    expect(await read(github)).toMatchObject({ ok: true });
  });

  it.each([
    ['listIssues', (github) => github.listIssues('Factory')],
    ['labeledBy', (github) => github.labeledBy(3, 'Factory')],
    ['openPulls', (github) => github.openPulls()],
    ['commitChecks', (github) => github.commitChecks('c')],
  ] as Array<[string, (github: ReturnType<typeof client>) => Promise<unknown>]>)('is what an unreadable entry gives %s', async (_label, read) => {
    const api = await oddApi((response, url) => json(response, 200, url.pathname.endsWith('/check-runs') ? { check_runs: [{}] } : [{ event: 'labeled' }]));
    expect(await read(client(api))).toMatchObject({ ok: false, reason: 'github-unavailable' });
  });
});

// ───────────────────────────────────────────────────────────────────
// 6. ODD ANSWERS
// ───────────────────────────────────────────────────────────────────

describe('odd answers', () => {
  it('takes a new connection for every request, so none meets one the server closed during a long run', async () => {
    const sockets = new Set<unknown>();
    let asked = 0;
    const api = await oddApi((response) => {
      asked += 1;
      sockets.add(response.req.socket);
      json(response, 200, []);
    });
    const github = client(api);

    for (let read = 0; read < 3; read += 1) await github.latestComments(1);

    expect(asked).toBeGreaterThanOrEqual(3);
    expect(sockets.size).toBe(asked);
  });

  it('reads a cut-off answer as github-unavailable, on the mint too', async () => {
    const api = await oddApi((response) => cutOff(response, 201));
    expect(await client(api).createPull({ head: 'x', base: 'main', title: 'A', body: 'B' })).toMatchObject({ ok: false, reason: 'github-unavailable' });
    const minting = await oddApi((response) => json(response, 200, []), (response) => cutOff(response, 201));
    expect(await client(minting).token('publish')).toMatchObject({ ok: false, reason: 'github-unavailable' });
  });

  it('gives up on a silent API after ten seconds', async () => {
    const limits: number[] = [];
    const timeout = AbortSignal.timeout.bind(AbortSignal);
    vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
      limits.push(ms);
      return timeout(limits.length === 1 ? ms : 50);
    });
    const api = await oddApi(() => undefined);
    expect(await client(api).pull(1)).toMatchObject({ ok: false, reason: 'github-unavailable' });
    expect(limits).toEqual([10_000, 10_000]);
  });

  it('reads on past a short page that names a next one', async () => {
    const own = { id: 9, body: MARKER, performed_via_github_app: { id: APP_ID } };
    const api = await oddApi((response, url) => (url.searchParams.get('page') === '1'
      ? json(response, 200, [], { Link: `<${url.href}>; rel="next", <${url.href}>; rel="last"` })
      : json(response, 200, [own], { Link: `<${url.href}>; rel="prev"` })));
    expect(await client(api).findOwnComment(3, MARKER)).toEqual({ ok: true, value: { id: 9 } });
  });

  it('refuses a comment list with an unreadable entry instead of reporting no marker', async () => {
    const api = await oddApi((response) => json(response, 200, [{ id: 9, performed_via_github_app: { id: APP_ID } }]));
    expect(await client(api).findOwnComment(3, MARKER)).toMatchObject({ ok: false, reason: 'github-unavailable' });
  });

  it('leaves out a pull request of another branch', async () => {
    const other = { number: 4, html_url: 'https://github.com/acme/widgets/pull/4', state: 'open', head: { ref: 'ann/work', sha: 'a'.repeat(40), repo: null }, base: { ref: 'main' } };
    const api = await oddApi((response) => json(response, 200, [other]));
    expect(await client(api).pullsOfBranch('factory/a-1')).toEqual({ ok: true, value: [] });
  });

  it.each([
    ['a spent limit', { message: 'Forbidden' }, { 'x-ratelimit-remaining': '0' }],
    ['a secondary limit without a header', { message: 'You have exceeded a secondary rate limit.' }, {}],
  ])('reads a 403 for %s as github-unavailable', async (_label, body, headers) => {
    const api = await oddApi((response) => json(response, 403, body, headers as Record<string, string>));
    expect(await client(api).pull(1)).toMatchObject({ ok: false, reason: 'github-unavailable' });
  });
});

// ───────────────────────────────────────────────────────────────────
// 7. TOKEN FILES
// ───────────────────────────────────────────────────────────────────

describe('push token', () => {
  it('holds the publish token in an owner-only file for the length of the work, a thrown one too', async () => {
    const api = await fake();
    const github = client(api);
    const stateRoot = tempDir('factory-gh-state-');
    const file = runTokenFile(stateRoot, REPOSITORY, 'job-1');
    const held = await github.withPushToken({ stateRoot, runId: 'job-1' }, () => {
      expect(statSync(file).mode & 0o777).toBe(0o600);
      expect(readRunToken(stateRoot, REPOSITORY, 'job-1')).toMatchObject({ ok: true, value: { token: api.tokens[0]!.token, pid: process.pid } });
      return 'pushed';
    });
    expect(held).toEqual({ ok: true, value: 'pushed' });
    expect(existsSync(file)).toBe(false);
    await expect(github.withPushToken({ stateRoot, runId: 'job-1' }, () => { throw new Error('push broke'); })).rejects.toThrow('push broke');
    expect(existsSync(file)).toBe(false);
    expect(mintBodies(api)).toHaveLength(1);
  });

  it('runs no work when the mint is refused', async () => {
    const api = await fake({ refusePermission: 'contents' });
    let ran = false;
    const held = await client(api).withPushToken({ stateRoot: tempDir('factory-gh-state-'), runId: 'job-1' }, () => { ran = true; });
    expect(held).toMatchObject({ ok: false, reason: 'github-permission-missing' });
    expect(ran).toBe(false);
  });
});

describe('fetch token', () => {
  it('holds the read token for the length of the work, a thrown one too', async () => {
    const api = await fake();
    const github = client(api);
    const stateRoot = tempDir('factory-gh-state-');
    const file = runTokenFile(stateRoot, REPOSITORY, 'fetch-1');
    const held = await github.withReadToken({ stateRoot, runId: 'fetch-1' }, () => readRunToken(stateRoot, REPOSITORY, 'fetch-1'));
    expect(held).toMatchObject({ ok: true, value: { ok: true, value: { token: api.tokens[0]!.token } } });
    expect(existsSync(file)).toBe(false);
    await expect(github.withReadToken({ stateRoot, runId: 'fetch-1' }, () => { throw new Error('fetch broke'); })).rejects.toThrow('fetch broke');
    expect(existsSync(file)).toBe(false);
    expect(mintBodies(api)).toMatchObject([{ permissions: { contents: 'read' } }]);
  });
});
