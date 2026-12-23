// ───────────────────────────────────────────────────────────────────
// MODULE: ClickUp Poll Fetcher Tests
// ───────────────────────────────────────────────────────────────────
//
// Every answer here is a recorded shape served by a fake fetch, so no test
// reaches the network and no real token is ever needed. The token is a
// planted string kept in a temp file vault.

import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { DEFAULT_POLL_TOKEN_NAME } from '../lib/event-intake.js';
import {
  CLICKUP_API_BASE,
  POLL_IDLE_RECHECK_MS,
  POLL_PAGE_LIMIT,
  POLL_PAGE_SIZE,
  POLL_TIMER_MAX_MS,
  pollClickUp,
  pollCursorFile,
  pollRefusalFile,
  readPollRefusal,
  startPollSchedule,
} from '../lib/event-poll-clickup.js';
import { queuePaths } from '../lib/request-queue.js';
import { setSecret } from '../lib/secrets.js';
import { botWorld, IDENTITY, writeBot } from './runner-support.js';
import { cleanupTemp } from './support.js';

import type { PollFetch, PollResponse } from '../lib/event-poll-clickup.js';
import type { BotWorld } from './runner-support.js';

afterEach(cleanupTemp);

/** The clock every pass reads, so a cursor is a known number. */
const NOW = new Date('2026-12-01T12:00:00.000Z');

/** That clock reading as UNIX milliseconds. */
const T = NOW.getTime();

/** The ClickUp team the fake provider serves. */
const TEAM = '9001';

/** The planted token the vault holds, which no output may carry. */
const TOKEN = 'planted-clickup-token-4d7e';

/** The bot that opts into the poll with a cron start beside its event start. */
const RECONCILE_BOT = [
  '---',
  'id: reconcile-bot',
  'routine:',
  '  what: review a task that reached code review',
  '  starts:',
  '    - {kind: event, source: clickup, events: [taskStatusUpdated], field: {path: history_items.0.after.status, equals: "code review"}}',
  '    - {kind: cron, expression: "*/30 * * * *"}',
  '  does: act',
  'runtime: {kind: cli-codex}',
  'budget: {maxIterations: 2, timeoutSeconds: 60}',
  'isolation: shared',
  'delivery: local-only',
  'version: 1.0.0.0',
  '---',
  'Review the task the event names and write nothing outside reviews/.',
].join('\n');

/** A temp world holding the one bot that opts into the poll and a vault token. */
function world(): BotWorld {
  const w = botWorld();
  writeBot(w, 'reconcile-bot', RECONCILE_BOT);
  const stored = setSecret({
    stateRoot: w.stateRoot,
    identity: IDENTITY,
    name: DEFAULT_POLL_TOKEN_NAME,
    value: TOKEN,
    store: 'file',
    setBy: null,
  });
  if (!stored.ok) throw new Error(`${stored.reason}: ${stored.detail ?? ''}`);
  return w;
}

/** Write the cursor a previous pass left, so the next pass reads it. */
function seed(w: BotWorld, cursor: number = T): void {
  const path = pollCursorFile(w.stateRoot, IDENTITY, TEAM);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify({ schemaVersion: 1, cursor })}\n`);
}

/** The cursor the file holds, which a failed pass must leave where it was. */
function storedCursor(w: BotWorld): number {
  const parsed = JSON.parse(readFileSync(pollCursorFile(w.stateRoot, IDENTITY, TEAM), 'utf8')) as { cursor: number };
  return parsed.cursor;
}

/** The requests waiting in a world's inbox, or none when the intake never made the folder. */
function inbox(w: BotWorld): string[] {
  const folder = queuePaths(w.stateRoot, IDENTITY).inbox;
  return existsSync(folder) ? readdirSync(folder) : [];
}

/** One recorded provider answer. */
interface Answer {
  status: number;
  body?: string;
  retryAfter?: string;
  rateLimitReset?: string;
}

/** One request the fetcher made, as the fake saw it. */
interface Call {
  url: string;
  headers: Record<string, string>;
  signal: AbortSignal;
}

/** A fetch that serves the answers in order, records each call and refuses to invent one. */
function fakeFetch(answers: Answer[], calls: Call[]): PollFetch {
  let next = 0;
  return async (url, init): Promise<PollResponse> => {
    calls.push({ url, headers: init.headers, signal: init.signal });
    const answer = answers[next];
    next += 1;
    if (answer === undefined) throw new Error('no answer left');
    return {
      status: answer.status,
      headers: {
        get: (name: string) => {
          const lower = name.toLowerCase();
          if (lower === 'retry-after') return answer.retryAfter ?? null;
          if (lower === 'x-ratelimit-reset') return answer.rateLimitReset ?? null;
          return null;
        },
      },
      text: async () => answer.body ?? '',
    };
  };
}

/** One page of the task list, as ClickUp returns it. */
function listPage(tasks: Array<[string, number]>, lastPage?: boolean): Answer {
  return {
    status: 200,
    body: JSON.stringify({
      tasks: tasks.map(([id, updated]) => ({ id, name: `task ${id}`, status: { status: 'code review' }, date_updated: String(updated) })),
      ...(lastPage === undefined ? {} : { last_page: lastPage }),
    }),
  };
}

/** One time-in-status answer, keyed by the task ids the request named. */
function bulk(entries: Record<string, [string, number]>): Answer {
  const body: Record<string, unknown> = {};
  for (const [id, [status, since]] of Object.entries(entries)) {
    body[id] = {
      current_status: { status, color: '#7c4dff', total_time: { by_minute: 5, since: String(since) } },
      status_history: [],
    };
  }
  return { status: 200, body: JSON.stringify(body) };
}

/** What a stand-in provider was asked, by endpoint. */
interface Asked {
  pages: number;
  bulks: number;
  ids: Set<string>;
}

/** The tasks of a stand-in backlog that moved to code review. The others only changed, so few requests are written. */
const MOVED_EVERY = 100;

/** One task of a stand-in provider that changes while a pass reads it. */
interface LiveTask {
  id: string;
  updated: number;
  enteredAt: number;
}

/** `count` tasks that each entered code review after the seeded cursor and changed once more later on. */
function liveTasks(count: number): LiveTask[] {
  return Array.from({ length: count }, (_, index) => ({ id: `t${index}`, updated: T + 10_000 + index, enteredAt: T + index + 1 }));
}

/** Change a task without moving it to another status, as an edited description does. */
function edit(tasks: LiveTask[], id: string): void {
  const task = tasks.find((row) => row.id === id);
  if (task === undefined) throw new Error(`no task ${id}`);
  task.updated = Math.max(...tasks.map((row) => row.updated)) + 1;
}

/** A provider that sorts and filters its current tasks for every request and lets a test change them after each answer. */
function liveProvider(tasks: LiveTask[], newestFirst: boolean, afterRequest: (request: number) => void): PollFetch {
  let requests = 0;
  return async (url): Promise<PollResponse> => {
    const query = new URL(url).searchParams;
    let answer: Answer;
    if (query.has('page')) {
      const since = Number(query.get('date_updated_gt'));
      const before = query.has('date_updated_lt') ? Number(query.get('date_updated_lt')) : Number.POSITIVE_INFINITY;
      const start = Number(query.get('page')) * POLL_PAGE_SIZE;
      const rows = tasks
        .filter((task) => task.updated > since && task.updated < before)
        .sort((left, right) => (newestFirst ? right.updated - left.updated : left.updated - right.updated));
      answer = listPage(rows.slice(start, start + POLL_PAGE_SIZE).map((task): [string, number] => [task.id, task.updated]));
    } else {
      const ids = query.getAll('task_ids');
      answer = bulk(
        Object.fromEntries(ids.map((id): [string, [string, number]] => [id, ['code review', Number(id.slice(1)) + T + 1]])),
      );
    }
    requests += 1;
    afterRequest(requests);
    return { status: answer.status, headers: { get: () => null }, text: async () => answer.body ?? '' };
  };
}

/** A provider that holds `count` changed tasks and answers each page and each time-in-status request from them, with no `last_page`. */
function backlogProvider(count: number, asked: Asked): PollFetch {
  return async (url): Promise<PollResponse> => {
    const query = new URL(url).searchParams;
    let answer: Answer;
    if (query.has('page')) {
      asked.pages += 1;
      // Task n changed at T + n + 1, so the tasks after the cursor start at a known one.
      const start = Number(query.get('date_updated_gt')) - T + Number(query.get('page')) * POLL_PAGE_SIZE;
      const size = Math.max(0, Math.min(POLL_PAGE_SIZE, count - start));
      answer = listPage(Array.from({ length: size }, (_, index): [string, number] => [`t${start + index}`, T + start + index + 1]));
    } else {
      asked.bulks += 1;
      const ids = query.getAll('task_ids');
      for (const id of ids) asked.ids.add(id);
      answer = bulk(
        Object.fromEntries(ids.map((id): [string, [string, number]] => [id, [Number(id.slice(1)) % MOVED_EVERY === 0 ? 'code review' : 'to do', T + 1]])),
      );
    }
    return { status: answer.status, headers: { get: () => null }, text: async () => answer.body ?? '' };
  };
}

/** The options one pass runs with, against a world's own checkout and environment. */
function options(
  w: BotWorld,
  fetch: PollFetch,
  extra: Partial<Parameters<typeof pollClickUp>[0]> = {},
): Parameters<typeof pollClickUp>[0] {
  return { checkoutRoot: w.checkoutRoot, teamId: TEAM, env: w.env, now: () => NOW, fetch, ...extra };
}

describe('WF-17 ClickUp poll fetcher reads the provider and fails closed', () => {
  it('a first pass records the time and sends no request', async () => {
    const w = world();
    const calls: Call[] = [];

    const result = await pollClickUp(options(w, fakeFetch([], calls)));

    expect(result).toEqual({ ok: true, value: { results: [], cursor: T } });
    expect(calls).toHaveLength(0);
    expect(storedCursor(w)).toBe(T);
    expect(inbox(w)).toEqual([]);
  });

  it('refuses a newer or damaged cursor file and leaves it untouched', async () => {
    const bodies = [
      `${JSON.stringify({ schemaVersion: 2, cursor: T - 60_000 })}\n`,
      `${JSON.stringify({ cursor: T - 60_000 })}\n`,
      '{not json',
    ];

    for (const body of bodies) {
      const w = world();
      const path = pollCursorFile(w.stateRoot, IDENTITY, TEAM);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, body);
      const calls: Call[] = [];

      const result = await pollClickUp(options(w, fakeFetch([], calls)));

      expect(result).toEqual({ ok: false, reason: 'intake-poll-cursor-unreadable' });
      expect(calls).toHaveLength(0);
      expect(inbox(w)).toEqual([]);
      expect(readFileSync(path, 'utf8')).toBe(body);
      expect(readPollRefusal(w.stateRoot, IDENTITY)).toEqual({ reason: 'intake-poll-cursor-unreadable', at: NOW.toISOString() });
    }
  });

  it('a pass enqueues the entry and advances the cursor', async () => {
    const w = world();
    seed(w);
    const calls: Call[] = [];
    const fetch = fakeFetch(
      [listPage([['1vj37mc', T + 60_000]], true), bulk({ '1vj37mc': ['code review', T + 30_000] })],
      calls,
    );

    const result = await pollClickUp(options(w, fetch));

    expect(result).toEqual({
      ok: true,
      value: {
        results: [
          { botId: 'reconcile-bot', eventId: `status:1vj37mc:${T + 30_000}`, outcome: 'enqueued', requestId: expect.any(String) },
        ],
        cursor: T + 60_000,
      },
    });
    expect(calls[0].url).toBe(
      `${CLICKUP_API_BASE}/team/9001/task?page=0&order_by=updated&reverse=true&subtasks=true&include_closed=true&date_updated_gt=${T}`,
    );
    expect(calls[1].url).toBe(`${CLICKUP_API_BASE}/task/bulk_time_in_status/task_ids?task_ids=1vj37mc`);
    expect(calls[0]?.headers['Content-Type']).toBeUndefined();
    expect(calls[1]?.headers['Content-Type']).toBe('application/json');
    for (const call of calls) {
      expect(call.headers.Authorization).toBe(TOKEN);
      expect(call.signal).toBeInstanceOf(AbortSignal);
    }
    expect(storedCursor(w)).toBe(T + 60_000);
    expect(inbox(w)).toHaveLength(1);
  });

  it('skips a task that changed since the cursor but entered its status before it', async () => {
    const w = world();
    seed(w);
    const calls: Call[] = [];
    const fetch = fakeFetch(
      [listPage([['1vj37mc', T + 5_000]], true), bulk({ '1vj37mc': ['code review', T - 30 * 86_400_000] })],
      calls,
    );

    const result = await pollClickUp(options(w, fetch));

    expect(result).toEqual({ ok: true, value: { results: [], cursor: T + 5_000 } });
    expect(calls).toHaveLength(2);
    expect(storedCursor(w)).toBe(T + 5_000);
    expect(inbox(w)).toEqual([]);
  });

  it('skips an entry entered exactly at the cursor', async () => {
    const w = world();
    seed(w);
    const calls: Call[] = [];
    const fetch = fakeFetch(
      [listPage([['1vj37mc', T + 5_000]], true), bulk({ '1vj37mc': ['code review', T] })],
      calls,
    );

    const result = await pollClickUp(options(w, fetch));

    expect(result).toEqual({ ok: true, value: { results: [], cursor: T + 5_000 } });
    expect(calls).toHaveLength(2);
    expect(storedCursor(w)).toBe(T + 5_000);
    expect(inbox(w)).toEqual([]);
  });

  it('reads every page until the last one', async () => {
    const w = world();
    seed(w);
    const calls: Call[] = [];
    const fetch = fakeFetch(
      [
        listPage([['a1', T + 1000], ['a2', T + 3000]], false),
        listPage([['a3', T + 2000]], true),
        listPage([['a3', T + 2000]], true),
        listPage([['a1', T + 1000], ['a2', T + 3000]], false),
        listPage([], true),
        bulk({ a1: ['code review', T + 500], a2: ['to do', T + 600], a3: ['code review', T + 700] }),
      ],
      calls,
    );

    const result = await pollClickUp(options(w, fetch));

    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.reason);
    // The pages are read forward, then backward over the changes the first read reached, then once more past them.
    const windows = calls.slice(0, 5).map((call) => {
      const query = new URL(call.url).searchParams;
      return [query.get('page'), query.get('date_updated_gt'), query.get('date_updated_lt')];
    });
    expect(windows).toEqual([
      ['0', String(T), null],
      ['1', String(T), null],
      ['1', String(T), String(T + 3001)],
      ['0', String(T), String(T + 3001)],
      ['0', String(T + 3000), null],
    ]);
    expect(calls).toHaveLength(6);
    expect(calls[5].url).toMatch(/task_ids=a1&task_ids=a2&task_ids=a3$/);
    expect(result.value.cursor).toBe(T + 3000);
    expect(result.value.results).toHaveLength(2);
    expect(inbox(w)).toHaveLength(2);
  });

  it('asks for time in status in chunks of 100 ids', async () => {
    const w = world();
    seed(w);
    const ids = Array.from({ length: 101 }, (_, index) => `t${index}`);
    const entered = (chunk: string[]): Record<string, [string, number]> => {
      const rows: Record<string, [string, number]> = {};
      for (const id of chunk) rows[id] = ['code review', T + 500];
      return rows;
    };
    const calls: Call[] = [];
    const fetch = fakeFetch(
      [
        listPage(ids.slice(0, 100).map((id): [string, number] => [id, T + 1_000])),
        listPage(ids.slice(100).map((id): [string, number] => [id, T + 2_000]), true),
        listPage(ids.slice(100).map((id): [string, number] => [id, T + 2_000]), true),
        listPage(ids.slice(0, 100).map((id): [string, number] => [id, T + 1_000])),
        listPage([]),
        bulk(entered(ids.slice(0, 100))),
        bulk(entered(ids.slice(100))),
      ],
      calls,
    );

    const result = await pollClickUp(options(w, fetch));

    expect(result.ok).toBe(true);
    expect(calls).toHaveLength(7);
    expect(calls[5].url.split('task_ids=').length - 1).toBe(100);
    expect(calls[6].url.split('task_ids=').length - 1).toBe(1);
  });

  it('asks for each task once when it shows on two pages', async () => {
    const w = world();
    seed(w);
    const calls: Call[] = [];
    const fetch = fakeFetch(
      [
        listPage([['a1', T + 2_000], ['b1', T + 1_000]], false),
        listPage([['a1', T + 2_000]], true),
        listPage([['a1', T + 2_000]], true),
        listPage([['a1', T + 2_000], ['b1', T + 1_000]], false),
        listPage([], true),
        bulk({ a1: ['code review', T + 500], b1: ['code review', T + 500] }),
      ],
      calls,
    );

    const result = await pollClickUp(options(w, fetch));

    expect(result.ok).toBe(true);
    expect(calls).toHaveLength(6);
    expect(calls[5].url).toBe(`${CLICKUP_API_BASE}/task/bulk_time_in_status/task_ids?task_ids=a1&task_ids=b1`);
  });

  it.each([499, 500, 4_999])('reads a backlog of %i changed tasks in one pass', async (count) => {
    const w = world();
    seed(w);
    const asked: Asked = { pages: 0, bulks: 0, ids: new Set() };

    const result = await pollClickUp(options(w, backlogProvider(count, asked)));

    if (!result.ok) throw new Error(result.reason);
    expect(asked.ids.size).toBe(count);
    // Every page twice and one more page past the changes the first read reached.
    expect(asked.pages).toBe(2 * (Math.floor(count / POLL_PAGE_SIZE) + 1) + 1);
    expect(asked.bulks).toBe(Math.ceil(count / POLL_PAGE_SIZE));
    expect(result.value.results).toHaveLength(Math.ceil(count / MOVED_EVERY));
    expect(storedCursor(w)).toBe(T + count);
  }, 60_000);

  it.each<[change: string, newestFirst: boolean, apply: (tasks: LiveTask[], request: number) => void]>([
    ['a task on a page already read is edited, oldest first', false, (tasks, request) => { if (request === 1) edit(tasks, 't0'); }],
    ['a task on a page not yet read is edited, newest first', true, (tasks, request) => { if (request === 1) edit(tasks, 't10'); }],
    ['a task is edited after every answer, oldest first', false, (tasks, request) => edit(tasks, `t${request}`)],
    ['a task is edited after every answer, newest first', true, (tasks, request) => edit(tasks, `t${request}`)],
    ['more than one page of tasks is edited at once, oldest first', false, (tasks, request) => {
      if (request === 2) for (let index = 0; index < 130; index += 1) edit(tasks, `t${index}`);
    }],
    ['more than one page of tasks is edited at once, newest first', true, (tasks, request) => {
      if (request === 2) for (let index = 0; index < 130; index += 1) edit(tasks, `t${index}`);
    }],
  ])('queues every status move when %s', async (_change, newestFirst, apply) => {
    const w = world();
    seed(w);
    const tasks = liveTasks(250);

    const result = await pollClickUp(options(w, liveProvider(tasks, newestFirst, (request) => apply(tasks, request))));

    if (!result.ok) throw new Error(result.reason);
    expect(result.value.results.map((row) => row.eventId).sort()).toEqual(tasks.map((task) => `status:${task.id}:${task.enteredAt}`).sort());
    expect(inbox(w)).toHaveLength(250);
  });

  it.each([['oldest', false], ['newest', true]] as const)('queues every other status move when a task is deleted, %s first', async (_order, newestFirst) => {
    const w = world();
    seed(w);
    const tasks = liveTasks(250);
    const [gone] = newestFirst ? tasks.slice(-1) : tasks;

    const result = await pollClickUp(
      options(w, liveProvider(tasks, newestFirst, (request) => { if (request === 1) tasks.splice(tasks.indexOf(gone), 1); })),
    );

    if (!result.ok) throw new Error(result.reason);
    const found = new Set(result.value.results.map((row) => row.eventId));
    expect(tasks.filter((task) => !found.has(`status:${task.id}:${task.enteredAt}`))).toEqual([]);
  });

  it('refuses a pass that cannot store its cursor, keeps the reason and queues nothing twice afterwards', async () => {
    const w = world();
    seed(w);
    const path = pollCursorFile(w.stateRoot, IDENTITY, TEAM);
    const answers = [listPage([['1vj37mc', T + 60_000]]), bulk({ '1vj37mc': ['code review', T + 30_000] })];
    const served = fakeFetch(answers, []);
    // A folder in the cursor's place makes its write fail once the pass has read the cursor.
    const fetch: PollFetch = async (url, init) => {
      if (!existsSync(join(path, 'held'))) {
        rmSync(path);
        mkdirSync(join(path, 'held'), { recursive: true });
      }
      return served(url, init);
    };

    const result = await pollClickUp(options(w, fetch));

    expect(result).toEqual({ ok: false, reason: 'intake-poll-cursor-unwritable' });
    expect(readPollRefusal(w.stateRoot, IDENTITY)).toEqual({ reason: 'intake-poll-cursor-unwritable', at: NOW.toISOString() });

    rmSync(path, { recursive: true });
    seed(w);
    const next = await pollClickUp(options(w, fakeFetch(answers, [])));
    expect(next.ok && next.value.results.map((row) => row.outcome)).toEqual(['duplicate']);
    expect(inbox(w)).toHaveLength(1);
  });

  it('fails closed on a list that never settles', async () => {
    const w = world();
    seed(w);
    const tasks = liveTasks(250);

    const result = await pollClickUp(
      options(w, liveProvider(tasks, false, () => { for (let index = 0; index < 130; index += 1) edit(tasks, `t${index}`); })),
    );

    expect(result).toEqual({ ok: false, reason: 'intake-poll-failed' });
    expect(storedCursor(w)).toBe(T);
    expect(inbox(w)).toEqual([]);
  });

  it('keeps the reason of a pass whose request cannot be written', async () => {
    const w = world();
    seed(w);
    const { inbox: folder } = queuePaths(w.stateRoot, IDENTITY);
    mkdirSync(dirname(folder), { recursive: true });
    writeFileSync(folder, 'a file where the inbox folder belongs');

    const result = await pollClickUp(
      options(w, fakeFetch([listPage([['1vj37mc', T + 60_000]]), bulk({ '1vj37mc': ['code review', T + 30_000] })], [])),
    );

    expect(result).toEqual({ ok: false, reason: 'intake-enqueue-failed' });
    expect(readPollRefusal(w.stateRoot, IDENTITY)).toEqual({ reason: 'intake-enqueue-failed', at: NOW.toISOString() });
    expect(storedCursor(w)).toBe(T);
  });

  it('refuses a backlog past the page limit by its own reason and keeps the cursor', async () => {
    const w = world();
    seed(w);
    const asked: Asked = { pages: 0, bulks: 0, ids: new Set() };

    const result = await pollClickUp(options(w, backlogProvider(5_000, asked)));

    expect(result).toEqual({ ok: false, reason: 'intake-poll-backlog' });
    expect(asked.pages).toBe(POLL_PAGE_LIMIT);
    expect(asked.bulks).toBe(0);
    expect(storedCursor(w)).toBe(T);
    expect(inbox(w)).toEqual([]);
  });

  it('keeps the last refusal for the status read until a pass succeeds', async () => {
    const w = world();
    seed(w);
    const asked: Asked = { pages: 0, bulks: 0, ids: new Set() };
    expect(readPollRefusal(w.stateRoot, IDENTITY)).toBeNull();

    await pollClickUp(options(w, backlogProvider(5_000, asked)));
    expect(readPollRefusal(w.stateRoot, IDENTITY)).toEqual({ reason: 'intake-poll-backlog', at: NOW.toISOString() });
    expect(statSync(pollRefusalFile(w.stateRoot, IDENTITY)).mode & 0o777).toBe(0o600);

    await pollClickUp(options(w, fakeFetch([{ status: 503, body: TOKEN }], [])));
    expect(readPollRefusal(w.stateRoot, IDENTITY)).toEqual({ reason: 'intake-poll-failed', at: NOW.toISOString() });

    const passed = await pollClickUp(options(w, fakeFetch([listPage([])], [])));
    expect(passed.ok).toBe(true);
    expect(readPollRefusal(w.stateRoot, IDENTITY)).toBeNull();
  });

  it('backs off on a 429 by its Retry-After and then succeeds', async () => {
    const w = world();
    seed(w);
    const waits: number[] = [];
    const sleep = async (ms: number): Promise<void> => {
      waits.push(ms);
    };
    const calls: Call[] = [];
    const fetch = fakeFetch(
      [{ status: 429, retryAfter: '2' }, listPage([['1vj37mc', T + 60_000]], true), bulk({ '1vj37mc': ['code review', T + 30_000] })],
      calls,
    );

    const result = await pollClickUp(options(w, fetch, { sleep }));

    expect(result.ok).toBe(true);
    expect(waits).toEqual([2000]);
    expect(inbox(w)).toHaveLength(1);
  });

  it('fails closed after three retries of a 429', async () => {
    const w = world();
    seed(w);
    const waits: number[] = [];
    const sleep = async (ms: number): Promise<void> => {
      waits.push(ms);
    };
    const calls: Call[] = [];
    const fetch = fakeFetch([{ status: 429 }, { status: 429 }, { status: 429 }, { status: 429 }], calls);

    const result = await pollClickUp(options(w, fetch, { sleep }));

    expect(result).toEqual({ ok: false, reason: 'intake-poll-failed' });
    expect(waits).toEqual([1000, 2000, 4000]);
    expect(calls).toHaveLength(4);
    expect(storedCursor(w)).toBe(T);
    expect(inbox(w)).toEqual([]);
  });

  it('waits until X-RateLimit-Reset when it lies ahead, capped at a minute', async () => {
    const rows: Array<[reset: string, retryAfter: string | undefined, expected: number]> = [
      [String(T / 1000 + 5), undefined, 5000],
      [String(T + 7000), undefined, 7000],
      [String(T / 1000 + 3600), undefined, 60000],
      [String(T / 1000 - 5), '2', 2000],
    ];

    for (const [reset, retryAfter, expected] of rows) {
      const w = world();
      seed(w);
      const waits: number[] = [];
      const answers: Answer[] = [
        { status: 429, rateLimitReset: reset, retryAfter },
        listPage([['1vj37mc', T + 60_000]], true),
        bulk({ '1vj37mc': ['code review', T + 30_000] }),
      ];

      const result = await pollClickUp(
        options(w, fakeFetch(answers, []), {
          sleep: async (ms) => {
            waits.push(ms);
          },
        }),
      );

      expect(result.ok).toBe(true);
      expect(waits).toEqual([expected]);
    }
  });

  it('fails closed on a server error without a retry', async () => {
    const w = world();
    seed(w);
    const calls: Call[] = [];

    const result = await pollClickUp(options(w, fakeFetch([{ status: 503, body: 'upstream down' }], calls)));

    expect(result).toEqual({ ok: false, reason: 'intake-poll-failed' });
    expect(calls).toHaveLength(1);
    expect(storedCursor(w)).toBe(T);
    expect(inbox(w)).toEqual([]);
  });

  it('fails closed on a body it cannot read', async () => {
    const bodies: Answer[][] = [
      [{ status: 200, body: 'not json' }],
      [{ status: 200, body: '{"tasks":"x"}' }],
      [listPage([['1vj37mc', T + 60_000]], true), { status: 200, body: '{}' }],
    ];

    for (const answers of bodies) {
      const w = world();
      seed(w);
      const calls: Call[] = [];

      const result = await pollClickUp(options(w, fakeFetch(answers, calls)));

      expect(result).toEqual({ ok: false, reason: 'intake-poll-failed' });
      expect(storedCursor(w)).toBe(T);
      expect(inbox(w)).toEqual([]);
    }
  });

  it('fails closed when a request throws', async () => {
    const w = world();
    seed(w);
    const fetch: PollFetch = async () => {
      throw new Error('aborted');
    };

    const result = await pollClickUp(options(w, fetch));

    expect(result).toEqual({ ok: false, reason: 'intake-poll-failed' });
    expect(storedCursor(w)).toBe(T);
  });

  it('refuses a team id that is not digits before any request', async () => {
    const w = world();
    const calls: Call[] = [];

    const result = await pollClickUp({ ...options(w, fakeFetch([], calls)), teamId: '../9001' });

    expect(result).toEqual({ ok: false, reason: 'intake-poll-team-invalid' });
    expect(calls).toHaveLength(0);
  });

  it('keeps the token out of every output', async () => {
    const w = world();
    seed(w);

    const failedCalls: Call[] = [];
    const failed = await pollClickUp(
      options(w, fakeFetch([{ status: 401, body: `{"err":"${TOKEN} rejected"}` }], failedCalls)),
    );
    expect(failed.ok).toBe(false);

    const calls: Call[] = [];
    const passed = await pollClickUp(
      options(
        w,
        fakeFetch([listPage([['1vj37mc', T + 60_000]], true), bulk({ '1vj37mc': ['code review', T + 30_000] })], calls),
      ),
    );
    expect(passed.ok).toBe(true);

    for (const result of [failed, passed]) expect(JSON.stringify(result)).not.toContain(TOKEN);
    for (const call of [...failedCalls, ...calls]) expect(call.url).not.toContain(TOKEN);
    expect(readFileSync(pollCursorFile(w.stateRoot, IDENTITY, TEAM), 'utf8')).not.toContain(TOKEN);
    for (const name of inbox(w)) {
      expect(readFileSync(join(queuePaths(w.stateRoot, IDENTITY).inbox, name), 'utf8')).not.toContain(TOKEN);
    }
  });
});

describe('WF-17 the intake polls on the slots of the poll start', () => {
  /** One timer the schedule armed, which a test fires by hand. */
  interface Timer {
    run: () => void;
    ms: number;
  }

  it('waits for the next slot, runs one pass and arms the following one', async () => {
    const w = world();
    seed(w);
    const timers: Timer[] = [];
    const lines: string[] = [];
    const calls: Call[] = [];
    let at = NOW;

    const schedule = startPollSchedule({
      checkoutRoot: w.checkoutRoot,
      teamId: TEAM,
      env: w.env,
      now: () => at,
      fetch: fakeFetch([listPage([['t1', T + 1_000]]), bulk({ t1: ['code review', T + 500] })], calls),
      setTimer: (run, ms) => {
        timers.push({ run, ms });
        return timers.length;
      },
      clearTimer: () => {},
      log: (line) => lines.push(line),
    });

    expect(timers).toHaveLength(1);
    expect(timers[0]?.ms).toBe(1_800_000);

    at = new Date(T + 1_800_000);
    timers[0]?.run();
    await vi.waitFor(() => expect(timers).toHaveLength(2));

    expect(inbox(w)).toHaveLength(1);
    expect(lines).toEqual(['bots: intake clickup poll found 1 and queued 1']);
    expect(timers[1]?.ms).toBe(1_800_000);
    expect(lines.join('\n')).not.toContain(TOKEN);
    schedule.stop();
  });

  it('arms the following slot when a timer wakes a moment early', async () => {
    const w = world();
    seed(w);
    const timers: Timer[] = [];
    const calls: Call[] = [];
    let at = NOW;

    const schedule = startPollSchedule({
      checkoutRoot: w.checkoutRoot,
      teamId: TEAM,
      env: w.env,
      now: () => at,
      fetch: fakeFetch([listPage([['t1', T + 1_000]]), bulk({ t1: ['code review', T + 500] })], calls),
      setTimer: (run, ms) => {
        timers.push({ run, ms });
        return timers.length;
      },
      clearTimer: () => {},
      log: () => {},
    });

    expect(timers[0]?.ms).toBe(1_800_000);

    at = new Date(T + 1_800_000 - 5);
    timers[0]?.run();
    await vi.waitFor(() => expect(timers).toHaveLength(2));

    expect(timers[1]?.ms).toBe(1_800_005);
    schedule.stop();
  });

  it('waits at most one day on one timer', () => {
    const w = world();
    writeBot(w, 'reconcile-bot', RECONCILE_BOT.replace('*/30 * * * *', '0 9 1 1 *'));
    const timers: Timer[] = [];
    const calls: Call[] = [];

    const schedule = startPollSchedule({
      checkoutRoot: w.checkoutRoot,
      teamId: TEAM,
      env: w.env,
      now: () => NOW,
      fetch: fakeFetch([], calls),
      setTimer: (run, ms) => {
        timers.push({ run, ms });
        return timers.length;
      },
      clearTimer: () => {},
      log: () => {},
    });

    expect(timers).toHaveLength(1);
    expect(timers[0]?.ms).toBe(POLL_TIMER_MAX_MS);
    schedule.stop();
  });

  it('reads the bots again later when none polls, and arms nothing once stopped', () => {
    const w = botWorld();
    const timers: Timer[] = [];
    const calls: Call[] = [];

    const schedule = startPollSchedule({
      checkoutRoot: w.checkoutRoot,
      teamId: TEAM,
      env: w.env,
      now: () => NOW,
      fetch: fakeFetch([], calls),
      setTimer: (run, ms) => {
        timers.push({ run, ms });
        return timers.length;
      },
      clearTimer: () => {},
      log: () => {},
    });

    expect(timers.map((timer) => timer.ms)).toEqual([POLL_IDLE_RECHECK_MS]);
    schedule.stop();
    timers[0]?.run();
    expect(timers).toHaveLength(1);
    expect(calls).toEqual([]);
  });

  it('names a bot left out of the poll for breaking the floor, once', () => {
    const w = world();
    writeBot(w, 'reconcile-bot', RECONCILE_BOT.replace('*/30 * * * *', '* * * * *'));
    // A plain event bot never opted into the poll, so it is not named as left out.
    writeBot(w, 'plain-bot', RECONCILE_BOT.replace('id: reconcile-bot', 'id: plain-bot').replace('    - {kind: cron, expression: "*/30 * * * *"}\n', ''));
    const timers: Timer[] = [];
    const lines: string[] = [];
    const calls: Call[] = [];

    const schedule = startPollSchedule({
      checkoutRoot: w.checkoutRoot,
      teamId: TEAM,
      env: w.env,
      now: () => NOW,
      fetch: fakeFetch([], calls),
      setTimer: (run, ms) => {
        timers.push({ run, ms });
        return timers.length;
      },
      clearTimer: () => {},
      log: (line) => lines.push(line),
    });

    expect(lines).toEqual(['bots: intake clickup poll leaves out reconcile-bot: routine-floor-15-minutes']);
    expect(timers.map((t) => t.ms)).toEqual([POLL_IDLE_RECHECK_MS]);

    timers[0]?.run();
    expect(lines).toHaveLength(1);
    expect(timers).toHaveLength(2);
    schedule.stop();
  });

  it('logs a failed pass by its reason alone and keeps the schedule', async () => {
    const w = world();
    seed(w);
    const timers: Timer[] = [];
    const lines: string[] = [];
    const calls: Call[] = [];
    let at = NOW;

    const schedule = startPollSchedule({
      checkoutRoot: w.checkoutRoot,
      teamId: TEAM,
      env: w.env,
      now: () => at,
      fetch: fakeFetch([{ status: 500, body: TOKEN }], calls),
      setTimer: (run, ms) => {
        timers.push({ run, ms });
        return timers.length;
      },
      clearTimer: () => {},
      log: (line) => lines.push(line),
    });

    expect(timers).toHaveLength(1);
    expect(timers[0]?.ms).toBe(1_800_000);

    at = new Date(T + 1_800_000);
    timers[0]?.run();
    await vi.waitFor(() => expect(timers).toHaveLength(2));

    expect(lines).toEqual(['bots: intake clickup poll refused intake-poll-failed']);
    expect(inbox(w)).toEqual([]);
    schedule.stop();
  });
});
