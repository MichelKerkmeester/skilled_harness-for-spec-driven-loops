// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Tracker Tests
// ───────────────────────────────────────────────────────────────────
//
// One set of cases that both tracker adapters have to pass, then what only one
// of them does, against loopback fakes of ClickUp and GitHub. No real tracker,
// token or key is used.

import { afterEach, describe, expect, it, vi } from 'vitest';

import { createGithubClient } from '../factory/github-client.js';
import { buildRuleIssue } from '../factory/outgoing-text.js';
import { createClickupTracker } from '../factory/tracker-clickup.js';
import { createGithubTracker } from '../factory/tracker-github.js';
import { clipText } from '../factory/tracker.js';
import { startFakeClickup } from './support/fake-clickup.js';
import { generateTestKeyPair, startFakeGithub } from './support/fake-github.js';

import type { RuleIssue, RuleIssueInput } from '../factory/outgoing-text.js';
import type { TrackerProfile } from '../factory/profile.js';
import type { ClickupTrackerAdapter } from '../factory/tracker-clickup.js';
import type { GithubTrackerAdapter } from '../factory/tracker-github.js';
import type { TicketState, TrackerAdapter } from '../factory/tracker.js';
import type { FakeClickup, FakeClickupOptions } from './support/fake-clickup.js';
import type { FakeGithub, FakeIssue } from './support/fake-github.js';

// ───────────────────────────────────────────────────────────────────
// 1. FIXTURES
// ───────────────────────────────────────────────────────────────────

const TOKEN = 'pk_test_tracker';
const LIST = '901';
const REPOSITORY = 'acme/widgets';
const APP_ID = 4242;
const KEYS = generateTestKeyPair();
const AT = '2026-12-22T10:00:00Z';

const STATES: TrackerProfile['states'] = {
  queued: 'ready', working: 'working', waiting: 'waiting', review: 'review', failed: 'failed', done: 'done',
};

function profile(kind: TrackerProfile['kind'], overrides: Partial<TrackerProfile> = {}): TrackerProfile {
  return {
    kind,
    scope: kind === 'clickup' ? LIST : REPOSITORY,
    triggerState: 'ready',
    states: STATES,
    allowedAuthors: kind === 'clickup' ? ['1001'] : ['maintainer'],
    tokenSecret: kind === 'clickup' ? 'clickup-token' : null,
    ...overrides,
  };
}

const fakes: Array<{ close(): Promise<void> }> = [];

afterEach(async () => {
  for (const fake of fakes.splice(0)) await fake.close();
});

async function clickup(overrides: Partial<TrackerProfile> = {}, options: Partial<FakeClickupOptions> = {}): Promise<{ api: FakeClickup; adapter: ClickupTrackerAdapter }> {
  const api = await startFakeClickup({ token: TOKEN, ...options });
  fakes.push(api);
  return { api, adapter: createClickupTracker({ tracker: profile('clickup', overrides), token: TOKEN, apiBase: api.apiBase }) };
}

async function github(
  overrides: Partial<TrackerProfile> = {}, appId: number | string = APP_ID, isOwnRules?: boolean,
): Promise<{ api: FakeGithub; adapter: GithubTrackerAdapter }> {
  const api = await startFakeGithub({ appId, installationId: 77, publicKey: KEYS.publicKey });
  fakes.push(api);
  api.permissions.set('maintainer', 'write');
  const client = createGithubClient({ appId, installationId: 77, repository: REPOSITORY, privateKey: KEYS.privateKey, apiBase: api.apiBase });
  const made = createGithubTracker({ tracker: profile('github', overrides), at: 'trackers[0]', repository: REPOSITORY, client, isOwnRules });
  if (!made.ok) throw new Error(made.reason);
  return { api, adapter: made.value };
}

function addIssue(api: FakeGithub, number: number, overrides: Partial<FakeIssue> = {}, labeler = 'maintainer'): void {
  api.issues.push({ repository: REPOSITORY, number, title: `Issue ${number}`, body: 'Do it', author: 'maintainer', labels: ['ready'], ...overrides });
  api.labelEvents.push({ repository: REPOSITORY, issue: number, event: 'labeled', label: 'ready', actor: labeler, at: AT });
}

function addIssueComment(api: FakeGithub, issue: number, body: string, login: string, app: { id: number | string; client_id?: string } | null = null): void {
  api.comments.push({
    repository: REPOSITORY, issue, id: api.comments.length + 1, body,
    user: { login, type: app === null ? 'User' : 'Bot' },
    performed_via_github_app: app === null ? null : { slug: 'app', ...app },
  });
}

/** What a shared case needs of one tracker: the adapter and a way to play what people do there. */
interface Harness {
  adapter: TrackerAdapter;
  /** Ids of two tickets an allowed person wrote, the second outside the trigger state, and one of a stranger. */
  ready: string;
  idle: string;
  foreign: string;
  comment(id: string, text: string, by: 'allowed' | 'stranger'): void;
  posted(id: string): string[];
  held(id: string): string[];
  requestCount(): number;
  breakDown(): void;
}

const HARNESSES: Record<TrackerProfile['kind'], () => Promise<Harness>> = {
  async clickup() {
    const { api, adapter } = await clickup();
    api.addTask({ id: 'abc1', listId: LIST, status: 'ready', name: 'Add a flag', markdown: '**Please**' });
    api.addTask({ id: 'abc2', listId: LIST, status: 'open' });
    api.addTask({ id: 'abc3', listId: LIST, status: 'ready', creatorId: 2002 });
    return {
      adapter,
      ready: 'abc1',
      idle: 'abc2',
      foreign: 'abc3',
      comment: (id, text, by) => void api.addComment(id, text, by === 'allowed' ? 1001 : 2002),
      posted: (id) => api.comments.filter((entry) => entry.taskId === id).map((entry) => entry.text),
      held: (id) => [api.tasks.find((task) => task.id === id)!.status],
      requestCount: () => api.requests.length,
      breakDown: () => void api.failures.push({ status: 500, times: 100 }),
    };
  },
  async github() {
    const { api, adapter } = await github();
    addIssue(api, 1, { title: 'Add a flag', body: '**Please**' });
    addIssue(api, 2, { labels: [] });
    addIssue(api, 3, { author: 'stranger' });
    return {
      adapter,
      ready: '1',
      idle: '2',
      foreign: '3',
      comment: (id, text, by) => addIssueComment(api, Number(id), text, by === 'allowed' ? 'maintainer' : 'stranger'),
      posted: (id) => api.comments.filter((entry) => entry.issue === Number(id)).map((entry) => entry.body),
      held: (id) => api.issues.find((issue) => issue.number === Number(id))!.labels,
      requestCount: () => api.requests.length,
      breakDown: () => void api.failures.push({ path: /./, answer: 500 }),
    };
  },
};

// ───────────────────────────────────────────────────────────────────
// 2. BOTH ADAPTERS
// ───────────────────────────────────────────────────────────────────

describe.each(['clickup', 'github'] as const)('%s tracker', (kind) => {
  it('names its kind and lists the tickets in the trigger state, whoever wrote them', async () => {
    const tracker = await HARNESSES[kind]();
    expect(tracker.adapter.kind).toBe(kind);
    const listed = await tracker.adapter.listTriggered();
    if (!listed.ok) throw new Error(listed.reason);
    expect(listed.value.map((ticket) => ticket.id).sort()).toEqual([tracker.ready, tracker.foreign]);
    expect(listed.value.find((ticket) => ticket.id === tracker.ready)).toMatchObject({
      title: 'Add a flag', body: '**Please**', isTriggered: true, url: expect.stringMatching(/^https:/),
    });
  });

  it('reads one ticket, says whether it is in the trigger state and gives null for none', async () => {
    const tracker = await HARNESSES[kind]();
    expect(await tracker.adapter.getTicket(tracker.idle)).toMatchObject({ ok: true, value: { id: tracker.idle, isTriggered: false } });
    expect(await tracker.adapter.getTicket('999')).toEqual({ ok: true, value: null });
  });

  it('lets an allowed person start and nobody else', async () => {
    const tracker = await HARNESSES[kind]();
    const allowed = async (id: string) => {
      const read = await tracker.adapter.getTicket(id);
      if (!read.ok || read.value === null) throw new Error('no ticket');
      return tracker.adapter.startAllowed(read.value);
    };
    expect(await allowed(tracker.ready)).toEqual({ ok: true, value: true });
    expect(await allowed(tracker.foreign)).toEqual({ ok: true, value: false });
  });

  it('gives the comments newest first and marks the factory and the allowed people', async () => {
    const tracker = await HARNESSES[kind]();
    tracker.comment(tracker.ready, 'first', 'allowed');
    tracker.comment(tracker.ready, 'second', 'stranger');
    await tracker.adapter.postComment(tracker.ready, 'third\nFactory ref: x/1');
    expect(await tracker.adapter.listComments(tracker.ready)).toEqual({
      ok: true,
      value: [
        { body: 'third\nFactory ref: x/1', fromSelf: true, authorAllowed: false },
        { body: 'second', fromSelf: false, authorAllowed: false },
        { body: 'first', fromSelf: false, authorAllowed: true },
      ],
    });
  });

  it.each(['working', 'waiting', 'review', 'failed', 'done'] satisfies TicketState[])('moves a ticket to %s and out of the trigger state', async (state) => {
    const tracker = await HARNESSES[kind]();
    expect(await tracker.adapter.setState(tracker.ready, state)).toEqual({ ok: true, value: null });
    expect(await tracker.adapter.setState(tracker.ready, state)).toEqual({ ok: true, value: null });
    expect(tracker.held(tracker.ready)).toEqual([state]);
  });

  it('posts one comment per reference line, however often it is asked', async () => {
    const tracker = await HARNESSES[kind]();
    const text = 'A plan.\nFactory ref: x/q1';
    expect(await tracker.adapter.postComment(tracker.ready, text)).toEqual({ ok: true, value: null });
    expect(await tracker.adapter.postComment(tracker.ready, text)).toEqual({ ok: true, value: null });
    await tracker.adapter.postComment(tracker.ready, 'Done.\nFactory ref: x/r2');
    expect(tracker.posted(tracker.ready)).toEqual([text, 'Done.\nFactory ref: x/r2']);
  });

  it('posts although a person wrote the same reference line', async () => {
    const tracker = await HARNESSES[kind]();
    tracker.comment(tracker.ready, 'Factory ref: x/q1', 'allowed');
    await tracker.adapter.postComment(tracker.ready, 'A plan.\nFactory ref: x/q1');
    expect(tracker.posted(tracker.ready)).toHaveLength(2);
  });

  it('answers a failed call with a failure and never with an empty list', async () => {
    const tracker = await HARNESSES[kind]();
    tracker.breakDown();
    const unknown = { ok: false, reason: 'tracker-unknown' };
    expect(await tracker.adapter.listTriggered()).toMatchObject(unknown);
    expect(await tracker.adapter.getTicket(tracker.ready)).toMatchObject(unknown);
    expect(await tracker.adapter.listComments(tracker.ready)).toMatchObject(unknown);
    expect(await tracker.adapter.setState(tracker.ready, 'working')).toMatchObject(unknown);
    expect(await tracker.adapter.postComment(tracker.ready, 'x\nFactory ref: x/1')).toMatchObject(unknown);
    expect(tracker.posted(tracker.ready)).toEqual([]);
  });

  it.each(['', '..', 'a/b', '1/../2'])('refuses the id %j before any call', async (id) => {
    const tracker = await HARNESSES[kind]();
    const results = [
      await tracker.adapter.getTicket(id),
      await tracker.adapter.listComments(id),
      await tracker.adapter.setState(id, 'working'),
      await tracker.adapter.postComment(id, 'x'),
    ];
    for (const result of results) expect(result).toMatchObject({ ok: false, reason: 'tracker-unknown' });
    expect(tracker.requestCount()).toBe(0);
  });
});

// ───────────────────────────────────────────────────────────────────
// 3. CLICKUP
// ───────────────────────────────────────────────────────────────────

describe('clickup only', () => {
  it('asks for the trigger state and stops after ten of eleven full pages', async () => {
    const { api, adapter } = await clickup({}, { pageSize: 1 });
    for (let index = 0; index < 11; index += 1) api.addTask({ id: `t${index}`, listId: LIST, status: 'ready' });
    const listed = await adapter.listTriggered();
    expect(listed.ok && listed.value).toHaveLength(10);
    const pages = api.requests.filter((request) => request.path.endsWith(`/list/${LIST}/task`));
    expect(pages.map((request) => request.query.get('page'))).toEqual(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']);
    expect(Object.fromEntries(pages[0]!.query)).toEqual({
      'statuses[]': 'ready', order_by: 'updated', include_markdown_description: 'true', page: '0',
    });
    // No cursor is kept, so a list this long gives tickets again and not only once.
    expect(await adapter.listTriggered()).toEqual(listed);
  });

  it('compares a numeric creator id as text and lets an empty list allow nobody', async () => {
    const listed = await clickup();
    listed.api.addTask({ id: 'abc1', listId: LIST, status: 'ready', creatorId: 1001 });
    const read = await listed.adapter.getTicket('abc1');
    if (!read.ok || read.value === null) throw new Error('no ticket');
    expect(read.value.author).toBe('1001');
    expect(await listed.adapter.startAllowed(read.value)).toEqual({ ok: true, value: true });
    const empty = await clickup({ allowedAuthors: [] });
    expect(await empty.adapter.startAllowed(read.value)).toEqual({ ok: true, value: false });
  });

  it('refuses a token that belongs to an allowed author', async () => {
    const { api, adapter } = await clickup({ allowedAuthors: ['1001', '9000'] });
    api.addTask({ id: 'abc1', listId: LIST, status: 'ready' });
    const refusal = { ok: false, reason: 'tracker-token-is-author' };
    expect(await adapter.listTriggered()).toMatchObject(refusal);
    expect(await adapter.listComments('abc1')).toMatchObject(refusal);
    expect(await adapter.postComment('abc1', 'x\nFactory ref: x/1')).toMatchObject(refusal);
    expect(api.comments).toEqual([]);
  });

  it('posts markdown without notifying anyone', async () => {
    const { api, adapter } = await clickup();
    api.addTask({ id: 'abc1', listId: LIST, status: 'ready' });
    await adapter.postComment('abc1', 'x\nFactory ref: x/1');
    expect(api.requests.find((request) => request.method === 'POST')?.body).toEqual({ comment_markdown: 'x\nFactory ref: x/1', notify_all: false });
  });

  it('waits out a rate limit and gives up after three retries', async () => {
    const { api, adapter } = await clickup();
    api.addTask({ id: 'abc1', listId: LIST, status: 'ready' });
    api.failures.push({ status: 429, headers: { 'Retry-After': '0' }, times: 3 });
    expect(await adapter.getTicket('abc1')).toMatchObject({ ok: true, value: { id: 'abc1' } });
    api.failures.push({ status: 429, headers: { 'Retry-After': '0' }, times: 4 });
    expect(await adapter.getTicket('abc1')).toMatchObject({ ok: false, reason: 'tracker-unknown', detail: 'HTTP 429' });
  });

  it('finds its comment past the first page and posts nothing when an older page does not read', async () => {
    const { api, adapter } = await clickup();
    api.addTask({ id: 'abc1', listId: LIST, status: 'ready' });
    const text = 'A plan.\nFactory ref: x/q1';
    await adapter.postComment('abc1', text);
    for (let index = 0; index < 60; index += 1) api.addComment('abc1', `note ${index}`, 1001);
    // The fake serves the newest page only, so the older ones are played here as ClickUp gives them.
    const real = globalThis.fetch;
    let isOlderDown = false;
    const played = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
      const query = new URL(String(url)).searchParams;
      if (!query.has('start')) return real(url, init);
      if (isOlderDown) return new Response('{', { status: 200 });
      const newest = [...api.comments].reverse();
      const at = newest.findIndex((entry) => entry.id === query.get('start_id') && String(entry.date) === query.get('start'));
      const page = newest.slice(at + 1, at + 26);
      return Response.json({ comments: page.map(({ id, text: body, userId, date }) => ({ id, comment_text: body, user: { id: userId }, date: String(date) })) });
    });
    try {
      expect(await adapter.postComment('abc1', text)).toEqual({ ok: true, value: null });
      expect(api.comments).toHaveLength(61);
      isOlderDown = true;
      expect(await adapter.postComment('abc1', text)).toMatchObject({ ok: false, reason: 'tracker-unknown' });
      expect(api.comments).toHaveLength(61);
    } finally {
      played.mockRestore();
    }
  });

  it('lists the tasks that have the parity tag and status together', async () => {
    const { api, adapter } = await clickup({ parity: { tag: 'Design-Check', state: 'in review' } });
    api.addTask({ id: 'both', listId: LIST, status: 'in review', tags: ['design-check'] });
    api.addTask({ id: 'untagged', listId: LIST, status: 'in review', tags: ['other'] });
    api.addTask({ id: 'elsewhere', listId: LIST, status: 'ready', tags: ['design-check'] });
    // The fake compares tags by case, so it is asked the way ClickUp keeps them.
    expect(await adapter.listTagged()).toMatchObject({ ok: true, value: [{ id: 'both' }] });
    expect(api.requests.at(-1)!.query.getAll('tags[]')).toEqual(['design-check']);
  });

  it('keeps no task without the tag, also when ClickUp does not filter', async () => {
    const { api, adapter } = await clickup({ parity: { tag: 'design-check', state: 'ready' } });
    api.addTask({ id: 'both', listId: LIST, status: 'ready', tags: ['design-check'] });
    api.addTask({ id: 'untagged', listId: LIST, status: 'ready' });
    const real = globalThis.fetch;
    const played = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
      const asked = new URL(String(url));
      asked.searchParams.delete('tags[]');
      return real(asked, init);
    });
    try {
      expect(await adapter.listTagged()).toMatchObject({ ok: true, value: [{ id: 'both' }] });
    } finally {
      played.mockRestore();
    }
  });

  it('gives no partial list of tagged tasks and none without a parity tag', async () => {
    const long = await clickup({ parity: { tag: 'design-check', state: 'ready' } }, { pageSize: 1 });
    for (let index = 0; index < 11; index += 1) long.api.addTask({ id: `t${index}`, listId: LIST, status: 'ready', tags: ['design-check'] });
    expect(await long.adapter.listTagged()).toMatchObject({ ok: false, reason: 'tracker-unknown' });
    const none = await clickup();
    expect(await none.adapter.listTagged()).toMatchObject({ ok: false, reason: 'tracker-unknown' });
    expect(none.api.requests).toEqual([]);
  });

  it('attaches a file once, however often it is asked', async () => {
    const { api, adapter } = await clickup();
    api.addTask({ id: 'abc1', listId: LIST, status: 'ready' });
    const file = { name: 'parity-abc1-1-page.html', bytes: new TextEncoder().encode('<p>page</p>') };
    expect(await adapter.attachFile('abc1', file)).toEqual({ ok: true, value: null });
    expect(await adapter.attachFile('abc1', file)).toEqual({ ok: true, value: null });
    await adapter.attachFile('abc1', { name: 'parity-abc1-2-page.html', bytes: file.bytes });
    expect(api.attachments.map(({ title }) => title)).toEqual([file.name, 'parity-abc1-2-page.html']);
    expect(Buffer.from(api.attachments[0]!.bytes).toString()).toBe('<p>page</p>');
  });

  it('uploads nothing when the files of the task cannot be read, and names a refused upload', async () => {
    const { api, adapter } = await clickup();
    api.addTask({ id: 'abc1', listId: LIST, status: 'ready' });
    const file = { name: 'a.png', bytes: new Uint8Array([1]) };
    api.failures.push({ status: 500, method: 'GET' });
    expect(await adapter.attachFile('abc1', file)).toMatchObject({ ok: false, reason: 'tracker-unknown' });
    expect(api.requests.filter((request) => request.method === 'POST')).toEqual([]);
    api.failures.push({ status: 400, method: 'POST' });
    expect(await adapter.attachFile('abc1', file)).toMatchObject({ ok: false, reason: 'tracker-unknown', detail: 'HTTP 400' });
    expect(await adapter.attachFile('..', file)).toMatchObject({ ok: false, reason: 'tracker-unknown' });
    expect(api.attachments).toEqual([]);
  });

  it('names a status the list does not know', async () => {
    const { api, adapter } = await clickup({}, { statuses: ['ready'] });
    api.addTask({ id: 'abc1', listId: LIST, status: 'ready' });
    expect(await adapter.setState('abc1', 'working')).toMatchObject({ ok: false, reason: 'tracker-state-refused' });
  });
});

// ───────────────────────────────────────────────────────────────────
// 4. GITHUB
// ───────────────────────────────────────────────────────────────────

describe('github only', () => {
  const startOf = async (adapter: TrackerAdapter, id: string) => {
    const read = await adapter.getTicket(id);
    if (!read.ok || read.value === null) throw new Error('no ticket');
    return adapter.startAllowed(read.value);
  };

  it('compares names without case', async () => {
    const { api, adapter } = await github({ allowedAuthors: ['MainTainer'] });
    addIssue(api, 1, { author: 'Maintainer' }, 'MAINTAINER');
    addIssueComment(api, 1, 'hello', 'maintaineR');
    expect(await startOf(adapter, '1')).toEqual({ ok: true, value: true });
    expect(await adapter.listComments('1')).toMatchObject({ value: [{ authorAllowed: true }] });
  });

  it.each([
    ['an author who only reads', 'reader', 'maintainer'],
    ['a labeler who only reads', 'maintainer', 'reader'],
    ['an author whose account is gone', null, 'maintainer'],
  ])('starts nothing for %s', async (_name, author, labeler) => {
    const { api, adapter } = await github({ allowedAuthors: [] });
    api.permissions.set('reader', 'read');
    addIssue(api, 1, { author }, labeler);
    expect(await startOf(adapter, '1')).toEqual({ ok: true, value: false });
  });

  it('asks write access of everyone when the list is empty, and the list beside it when it is not', async () => {
    const open = await github({ allowedAuthors: [] });
    open.api.permissions.set('other', 'admin');
    open.api.permissions.set('reader', 'read');
    addIssue(open.api, 1, { author: 'other' });
    addIssueComment(open.api, 1, 'a', 'reader');
    addIssueComment(open.api, 1, 'b', 'other');
    expect(await startOf(open.adapter, '1')).toEqual({ ok: true, value: true });
    expect(await open.adapter.listComments('1')).toMatchObject({ value: [{ authorAllowed: true }, { authorAllowed: false }] });

    const closed = await github();
    closed.api.permissions.set('other', 'admin');
    addIssue(closed.api, 1, { author: 'other' });
    expect(await startOf(closed.adapter, '1')).toEqual({ ok: true, value: false });
  });

  it.each([
    ['App id', APP_ID, { id: APP_ID }],
    ['client id', 'Iv1.factory', { id: 5, client_id: 'Iv1.factory' }],
  ])('knows its own comment by the %s and no other App', async (_name, appId, app) => {
    const { api, adapter } = await github({}, appId);
    addIssue(api, 1);
    addIssueComment(api, 1, 'other app\nFactory ref: x/1', 'other[bot]', { id: 7, client_id: 'Iv1.other' });
    addIssueComment(api, 1, 'mine\nFactory ref: x/2', 'own[bot]', app);
    expect(await adapter.listComments('1')).toMatchObject({ value: [{ fromSelf: true }, { fromSelf: false }] });
    await adapter.postComment('1', 'again\nFactory ref: x/2');
    expect(api.comments).toHaveLength(2);
    await adapter.postComment('1', 'new\nFactory ref: x/1');
    expect(api.comments).toHaveLength(3);
  });

  it('adds the new label before it takes the others off and leaves a label of a person', async () => {
    const { api, adapter } = await github({ states: { ...STATES, queued: 'queued' } });
    addIssue(api, 1, { labels: ['ready', 'bug', 'failed'] });
    await adapter.setState('1', 'working');
    expect(api.issues[0]!.labels).toEqual(['bug', 'working']);
    const writes = api.requests.filter((request) => request.method !== 'GET' && request.path.includes('/labels'));
    expect(writes[0]!.method).toBe('POST');
    api.issues[0]!.labels.push('ready');
    await adapter.setState('1', 'queued');
    expect(api.issues[0]!.labels).toEqual(['bug', 'ready', 'queued']);
  });

  it('asks who set the label last, not who set it first', async () => {
    const { api, adapter } = await github();
    addIssue(api, 1);
    const event = { repository: REPOSITORY, issue: 1, label: 'ready', actor: 'stranger' };
    api.labelEvents.push({ ...event, event: 'unlabeled', at: '2026-12-22T11:00:00Z' }, { ...event, event: 'labeled', at: '2026-12-22T11:00:01Z' });
    expect(await startOf(adapter, '1')).toEqual({ ok: true, value: false });
  });

  it('finishes a state write that stopped between the new label and the old one', async () => {
    const { api, adapter } = await github();
    addIssue(api, 1);
    api.failures.push({ method: 'DELETE', path: /\/labels\//, answer: 500 });
    expect(await adapter.setState('1', 'working')).toMatchObject({ ok: false, reason: 'tracker-unknown' });
    expect(api.issues[0]!.labels).toEqual(['ready', 'working']);
    api.failures.length = 0;
    expect(await adapter.setState('1', 'working')).toEqual({ ok: true, value: null });
    expect(api.issues[0]!.labels).toEqual(['working']);
  });

  it('names a write GitHub does not take', async () => {
    const { api, adapter } = await github();
    expect(await adapter.setState('44', 'working')).toMatchObject({ ok: false, reason: 'tracker-state-refused' });
    expect(api.issues).toEqual([]);
  });

  it('refuses a scope that is not the repository of the profile before any call', async () => {
    const api = await startFakeGithub({ appId: APP_ID, installationId: 77, publicKey: KEYS.publicKey });
    fakes.push(api);
    const client = createGithubClient({ appId: APP_ID, installationId: 77, repository: REPOSITORY, privateKey: KEYS.privateKey, apiBase: api.apiBase });
    const made = (scope: string) => createGithubTracker({ tracker: profile('github', { scope }), at: 'trackers[1]', repository: REPOSITORY, client });
    expect(made('acme/other')).toEqual({ ok: false, reason: 'field-invalid', detail: 'trackers[1].scope' });
    expect(made('ACME/Widgets').ok).toBe(true);
    expect(api.requests).toEqual([]);
  });
});

// ───────────────────────────────────────────────────────────────────
// 5. ISSUES ON A RULE
// ───────────────────────────────────────────────────────────────────

const RULE_TEXT = '- Use two spaces for indentation.';

/** The issue the factory would file on one rule. Without a trigger label it is a report. */
function ruleIssue(triggerLabel: string | null = 'ready', over: { ruleText?: string; why?: string } = {}): RuleIssue {
  const input: RuleIssueInput = {
    report: {
      commit: 'a'.repeat(40),
      finding: {
        verdict: 'rule-outdated', basis: 'practice', title: 'Tabs are used', ruleFile: 'docs/style.md', ruleText: RULE_TEXT,
        proposedText: 'Use tabs.', evidence: [{ path: 'src/a.ts', line: 1, shows: 'A tab' }], why: 'The code uses tabs.', ...over,
      },
    },
    repository: { host: 'github.com', owner: 'acme', name: 'widgets' },
    isOwnRules: true,
    triggerLabel,
  };
  const built = buildRuleIssue(input, new Map());
  if (!built.ok) throw new Error(built.reason);
  return built.value;
}

describe('own issues', () => {
  it('lists the issues of its App alone, open and closed', async () => {
    const { api, adapter } = await github();
    addIssue(api, 1);
    addIssue(api, 2, { author: 'fake-app[bot]', app: { id: APP_ID, slug: 'fake-app' }, state: 'closed' });
    addIssue(api, 3, { author: 'fake-app[bot]', app: { id: APP_ID, slug: 'fake-app' } });
    expect(await adapter.listOwnIssues()).toMatchObject({ ok: true, value: [{ number: 2, state: 'closed' }, { number: 3 }] });
  });

  it('files one issue per rule, also when the one there was closed or written below', async () => {
    const { api, adapter } = await github();
    const issue = ruleIssue();
    const first = await adapter.fileIssue(issue);
    expect(first).toMatchObject({ ok: true, value: { number: 1 } });
    api.issues[0]!.state = 'closed';
    api.issues[0]!.body = `${api.issues[0]!.body}\n\nI would keep this rule.`;
    expect(await adapter.fileIssue(issue)).toEqual(first);
    expect(await adapter.fileIssue(ruleIssue('ready', { ruleText: 'Another rule.' }))).toMatchObject({ value: { number: 2 } });
    expect(api.issues).toHaveLength(2);
  });

  it('creates nothing when the list fails', async () => {
    const { api, adapter } = await github();
    api.failures.push({ method: 'GET', path: /\/issues$/, answer: 500 });
    expect(await adapter.fileIssue(ruleIssue())).toMatchObject({ ok: false, reason: 'tracker-unknown' });
    expect(api.requests.filter((request) => request.method === 'POST' && request.path.endsWith('/issues'))).toEqual([]);
    expect(api.issues).toEqual([]);
  });
});

describe('rule issue', () => {
  const OWN = { author: 'fake-app[bot]', app: { id: APP_ID, slug: 'fake-app' } };

  const startOf = async (adapter: TrackerAdapter) => {
    const read = await adapter.getTicket('1');
    if (!read.ok || read.value === null) throw new Error('no ticket');
    return adapter.startAllowed(read.value);
  };

  const played = async (issue: Partial<FakeIssue>, labeler = 'maintainer', isOwnRules = true, appId: number | string = APP_ID) => {
    const made = await github({}, appId, isOwnRules);
    addIssue(made.api, 1, { ...OWN, body: ruleIssue().body, ...issue }, labeler);
    return made;
  };

  it.each([
    ['number', APP_ID, { id: APP_ID, slug: 'fake-app' }],
    ['client id', 'Iv1.factory', { id: 5, slug: 'fake-app', client_id: 'Iv1.factory' }],
  ])('starts with a label of an allowed person, the App configured by %s', async (_name, appId, app) => {
    const { adapter } = await played({ app }, 'maintainer', true, appId);
    expect(await startOf(adapter)).toEqual({ ok: true, value: true });
  });

  it('starts when a person changed the proposal', async () => {
    const { adapter } = await played({ body: ruleIssue().body.replace('Use tabs.', 'Use one tab.') });
    expect(await startOf(adapter)).toEqual({ ok: true, value: true });
  });

  it.each([
    ['rule changes are off', {}, 'maintainer', false],
    ['the label is of a person who may not', {}, 'stranger', true],
    ['the factory App set the label', {}, 'fake-app[bot]', true],
    ['another App wrote it', { author: 'other[bot]', app: { id: 7, slug: 'other' } }, 'maintainer', true],
    ['a person copied it into their own issue', { author: 'stranger', app: null }, 'maintainer', true],
    ['the current text was changed', { body: ruleIssue().body.replace('two spaces', 'four spaces') }, 'maintainer', true],
    ['text stands below the marker', { body: `${ruleIssue().body}\nMore.` }, 'maintainer', true],
    ['it is a report that quotes the marker of a change', { body: ruleIssue(null, { why: ruleIssue().body.split('\n').at(-1)! }).body }, 'maintainer', true],
    ['it has no marker', { body: 'Do it' }, 'maintainer', true],
  ] as const)('starts nothing when %s', async (_name, issue, labeler, isOwnRules) => {
    const { adapter } = await played(issue, labeler, isOwnRules);
    expect(await startOf(adapter)).toEqual({ ok: true, value: false });
  });

  it('starts no report of the App, also when its login may write and the list is empty', async () => {
    const { api, adapter } = await github({ allowedAuthors: [] }, APP_ID, true);
    api.permissions.set('fake-app[bot]', 'write');
    addIssue(api, 1, { ...OWN, body: ruleIssue(null).body });
    expect(await startOf(adapter)).toEqual({ ok: true, value: false });
  });

  it('answers a failed read with a failure', async () => {
    const { api, adapter } = await played({});
    const read = await adapter.getTicket('1');
    if (!read.ok || read.value === null) throw new Error('no ticket');
    api.failures.push({ path: /./, answer: 500 });
    expect(await adapter.startAllowed(read.value)).toMatchObject({ ok: false, reason: 'tracker-unknown' });
  });
});

// ───────────────────────────────────────────────────────────────────
// 6. CLIPPING
// ───────────────────────────────────────────────────────────────────

describe('clipText', () => {
  it('keeps a short text and cuts a long one to the limit with a line that says how much', () => {
    expect(clipText('short', 300)).toBe('short');
    const cut = clipText('a'.repeat(1_000), 300);
    expect(cut.length).toBeLessThanOrEqual(300);
    const kept = cut.indexOf('\n');
    expect(cut.slice(kept + 1)).toBe(`[${1_000 - kept} characters left out]`);
  });
});
