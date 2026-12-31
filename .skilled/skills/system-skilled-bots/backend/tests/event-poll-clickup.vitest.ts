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

import { DEFAULT_POLL_TOKEN_NAME, POLL_SKIP_REASONS } from '../lib/event-intake.js';
import {
  CLICKUP_API_BASE,
  POLL_IDLE_RECHECK_MS,
  POLL_PAGE_LIMIT,
  POLL_PAGE_SIZE,
  POLL_TIMER_MAX_MS,
  pollCatchUpReportFile,
  pollClickUp,
  pollCursorFile,
  pollRefusalFile,
  previewClickUp,
  readPollCatchUpReport,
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
function world(bot: string = RECONCILE_BOT): BotWorld {
  const w = botWorld();
  writeBot(w, 'reconcile-bot', bot);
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

/** The poll bot with the catch-up limits line added, so the world's bot opts into the catch-up. */
function catchUpBot(limits: string): string {
  return RECONCILE_BOT.replace('runtime: {kind: cli-codex}', `poll_catch_up: ${limits}\nruntime: {kind: cli-codex}`);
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

/** The whole cursor file, so a test reads the entry floor beside the cursor. */
function storedCursorFile(w: BotWorld): { cursor: number; floor?: number } {
  return JSON.parse(readFileSync(pollCursorFile(w.stateRoot, IDENTITY, TEAM), 'utf8')) as { cursor: number; floor?: number };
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

/** One task of a provider that serves from memory. */
interface MemoryTask {
  id: string;
  updated: number;
  status: string;
  enteredAt: number;
}

/** `count` tasks that each changed once after the seeded cursor, every hundredth one moving to code review. */
function backlogTasks(count: number): MemoryTask[] {
  const tasks: MemoryTask[] = [];
  for (let n = 0; n < count; n += 1) {
    const moved = n % MOVED_EVERY === 0;
    tasks.push({ id: `t${n}`, updated: T + n + 1, status: moved ? 'code review' : 'to do', enteredAt: moved ? T + n + 1 : T });
  }
  return tasks;
}

/** A provider that serves every page and every time-in-status answer from one in-memory task list, oldest first unless asked otherwise. */
function memoryProvider(tasks: MemoryTask[], newestFirst = false, served?: Set<string>, beforeServe?: (request: number) => void): PollFetch {
  const byId = new Map(tasks.map((task) => [task.id, task]));
  let requests = 0;
  return async (url): Promise<PollResponse> => {
    requests += 1;
    beforeServe?.(requests);
    const query = new URL(url).searchParams;
    let answer: Answer;
    if (query.has('page')) {
      const since = Number(query.get('date_updated_gt'));
      const before = query.has('date_updated_lt') ? Number(query.get('date_updated_lt')) : Number.POSITIVE_INFINITY;
      const start = Number(query.get('page')) * POLL_PAGE_SIZE;
      const rows = tasks
        .filter((task) => task.updated > since && task.updated < before)
        .sort(
          (left, right) =>
            (newestFirst ? right.updated - left.updated : left.updated - right.updated) || (left.id < right.id ? -1 : left.id > right.id ? 1 : 0),
        );
      const page = rows.slice(start, start + POLL_PAGE_SIZE);
      for (const task of page) served?.add(task.id);
      answer = listPage(page.map((task): [string, number] => [task.id, task.updated]));
    } else {
      const ids = query.getAll('task_ids');
      answer = bulk(
        Object.fromEntries(
          ids.map((id): [string, [string, number]] => {
            const task = byId.get(id) ?? tasks.find((row) => row.id === id);
            if (task === undefined) throw new Error(`no task ${id}`);
            return [id, [task.status, task.enteredAt]];
          }),
        ),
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
      `${JSON.stringify({ schemaVersion: 1, cursor: T - 60_000, floor: T })}\n`,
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

  it('backlog refusal when no poll bot opts in keeps the cursor and queues nothing', async () => {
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

describe('WF-17 the clickup catch-up pass', () => {
  const HOUR = 3_600_000;
  const DAY = 86_400_000;

  it('two passes over 5000 tasks', async () => {
    const w = world(catchUpBot('{max_age_days: 365, max_tasks: 5000}'));
    seed(w);
    const tasks = backlogTasks(6000);
    // The task at the cap boundary moved to code review too, so the second pass reads it again and the seen marker catches the repeat.
    tasks[4999]!.status = 'code review';
    tasks[4999]!.enteredAt = T + 5000;
    // A task behind the cap that only changed, until it moves in the span of the first pass and is edited in the span of the second.
    const late: MemoryTask = { id: 'x', updated: T + 5000, status: 'to do', enteredAt: T };
    tasks.push(late);

    const served = new Set<string>();
    const first = await pollClickUp(options(w, memoryProvider(tasks, false, served)));
    expect(first.ok).toBe(true);
    if (!first.ok) throw new Error(first.reason);
    // The first pass stops at the page cap and moves the cursor to the newest change read minus 1 ms, keeping the floor of the time before it.
    expect(first.value.cursor).toBe(T + 4999);
    expect(storedCursorFile(w)).toMatchObject({ cursor: T + 4999, floor: T });
    const report1 = readPollCatchUpReport(w.stateRoot, IDENTITY, TEAM);
    expect(report1).toMatchObject({
      truncated: true,
      readUpTo: new Date(T + 5000).toISOString(),
      summary: `read stopped at the page cap, read up to ${new Date(T + 5000).toISOString()}, the next pass goes on from there`,
      kept: 51,
      skipped: 0,
    });

    // The task moved in the span of the first pass and is edited in the span of the second.
    late.status = 'code review';
    late.enteredAt = T + 2600;
    late.updated = T + 5500;

    const second = await pollClickUp(options(w, memoryProvider(tasks, false, served)));
    expect(second.ok).toBe(true);
    if (!second.ok) throw new Error(second.reason);
    // The second pass goes on from the cursor the first pass left and ends below the cap, so the floor is dropped.
    expect(second.value.cursor).toBe(T + 6000);
    expect(storedCursorFile(w)).toMatchObject({ cursor: T + 6000 });
    expect(storedCursorFile(w).floor).toBeUndefined();

    // Both passes together read every task, and no task is queued twice.
    expect(served.size).toBe(6001);
    const enqueued = [...first.value.results, ...second.value.results].filter((row) => row.outcome === 'enqueued').map((row) => row.taskId);
    expect(new Set(enqueued).size).toBe(enqueued.length);
    expect(enqueued.sort()).toEqual([...Array.from({ length: 60 }, (_, n) => `t${n * 100}`), 't4999', 'x'].sort());
    expect(inbox(w)).toHaveLength(62);

    // The boundary task is read again and queued once, and the late task is queued once by the floor alone.
    expect(second.value.results.filter((row) => row.taskId === 't4999')).toMatchObject([{ outcome: 'duplicate', reason: 'already-queued' }]);
    expect(first.value.results.some((row) => row.taskId === 'x')).toBe(false);
    expect(second.value.results.some((row) => row.taskId === 'x' && row.outcome === 'enqueued')).toBe(true);
  });

  it('truncated summary row', async () => {
    const w = world(catchUpBot('{max_age_days: 365, max_tasks: 10}'));
    seed(w);
    const tasks = backlogTasks(5100);

    const result = await pollClickUp(options(w, memoryProvider(tasks)));
    expect(result.ok).toBe(true);

    const report = readPollCatchUpReport(w.stateRoot, IDENTITY, TEAM);
    expect(report).toMatchObject({
      truncated: true,
      readUpTo: new Date(T + 5000).toISOString(),
      summary: `read stopped at the page cap, read up to ${new Date(T + 5000).toISOString()}, the next pass goes on from there`,
      kept: 10,
      skipped: 40,
    });
    if (report === null) throw new Error('no report');
    // No per-task row names a task behind the cap, which this pass never read.
    expect(report.rows).toHaveLength(40);
    for (const row of report.rows) {
      expect(Number(row.taskId.slice(1))).toBeLessThan(5000);
      expect(POLL_SKIP_REASONS).toContain(row.reason);
    }
  });

  it('writes one skip reason per task', async () => {
    const w = world(catchUpBot('{max_age_days: 1, max_tasks: 2}'));
    seed(w, T - 10 * DAY);
    const tasks: MemoryTask[] = [
      { id: 'a', updated: T + 1000, status: 'code review', enteredAt: T - 5 * DAY },
      { id: 'b', updated: T + 2000, status: 'code review', enteredAt: T - 2 * HOUR },
      { id: 'c', updated: T + 3000, status: 'code review', enteredAt: T - HOUR },
      { id: 'd', updated: T + 4000, status: 'code review', enteredAt: T - 30 * 60_000 },
    ];

    const result = await pollClickUp(options(w, memoryProvider(tasks)));
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.reason);
    expect(result.value.results).toMatchObject([
      { taskId: 'a', outcome: 'skipped', reason: 'older-than-max-age' },
      { taskId: 'b', outcome: 'skipped', reason: 'over-max-tasks' },
      { taskId: 'c', outcome: 'enqueued' },
      { taskId: 'd', outcome: 'enqueued' },
    ]);

    const report = readPollCatchUpReport(w.stateRoot, IDENTITY, TEAM);
    if (report === null) throw new Error('no report');
    expect(report.truncated).toBe(false);
    expect(report.summary).toBeNull();
    expect(report.kept).toBe(2);
    expect(report.skipped).toBe(2);
    expect(report.rows).toEqual([
      { taskId: 'a', enteredAt: T - 5 * DAY, status: 'code review', botId: 'reconcile-bot', reason: 'older-than-max-age' },
      { taskId: 'b', enteredAt: T - 2 * HOUR, status: 'code review', botId: 'reconcile-bot', reason: 'over-max-tasks' },
    ]);
    expect(inbox(w)).toHaveLength(2);
  });

  it('same-time capped read', async () => {
    const w = world(catchUpBot('{max_age_days: 365, max_tasks: 5000}'));
    seed(w);
    // Every task carries the same change time, so a capped read cannot move its cursor past any of them.
    const tasks: MemoryTask[] = [];
    for (let n = 0; n < 5000; n += 1) tasks.push({ id: `t${n}`, updated: T + 1000, status: 'to do', enteredAt: T });

    const result = await pollClickUp(options(w, memoryProvider(tasks)));

    expect(result).toEqual({ ok: false, reason: 'intake-poll-backlog' });
    expect(storedCursor(w)).toBe(T);
    expect(inbox(w)).toEqual([]);
    expect(readPollRefusal(w.stateRoot, IDENTITY)).toEqual({ reason: 'intake-poll-backlog', at: NOW.toISOString() });
    expect(existsSync(pollCatchUpReportFile(w.stateRoot, IDENTITY, TEAM))).toBe(false);
  });

  it('wrong-order capped read', async () => {
    const w = world(catchUpBot('{max_age_days: 365, max_tasks: 5000}'));
    seed(w);
    // The change times fall from page to page, so the tasks behind the cap would move when the cursor moves.
    const tasks: MemoryTask[] = [];
    for (let n = 0; n < 5000; n += 1) tasks.push({ id: `t${n}`, updated: T + 5000 - n, status: 'to do', enteredAt: T });

    const result = await pollClickUp(options(w, memoryProvider(tasks, true)));

    expect(result).toEqual({ ok: false, reason: 'intake-poll-backlog' });
    expect(storedCursor(w)).toBe(T);
    expect(inbox(w)).toEqual([]);
    expect(readPollRefusal(w.stateRoot, IDENTITY)).toEqual({ reason: 'intake-poll-backlog', at: NOW.toISOString() });
  });

  it('a capped read after older times moves its cursor', async () => {
    const w = world(catchUpBot('{max_age_days: 365, max_tasks: 5000}'));
    seed(w);
    const tasks: MemoryTask[] = [];
    for (let n = 0; n < 150; n += 1) tasks.push({ id: `f${n}`, updated: T + n + 1, status: 'to do', enteredAt: T });
    // The first listing settles; before the second listing reads, 5000 tasks appear at one change time.
    const fetch = memoryProvider(tasks, false, undefined, (request) => {
      if (request !== 5) return;
      for (let n = 0; n < 5000; n += 1) tasks.push({ id: `g${n}`, updated: T + 1000, status: 'to do', enteredAt: T });
      tasks.push({ id: 'g5000', updated: T + 1001, status: 'to do', enteredAt: T });
    });

    const result = await pollClickUp(options(w, fetch));

    // The pass read older times in the first listing and newer ones in the capped second, so its cursor moves.
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.reason);
    expect(result.value.cursor).toBe(T + 999);
    expect(storedCursorFile(w)).toMatchObject({ cursor: T + 999, floor: T });
    expect(inbox(w)).toEqual([]);
  });

  it('never writes the token', async () => {
    const w = world(catchUpBot('{max_age_days: 30, max_tasks: 1}'));
    seed(w);
    const tasks: MemoryTask[] = [
      { id: 'a', updated: T + 1000, status: 'code review', enteredAt: T + 100 },
      { id: 'b', updated: T + 2000, status: 'code review', enteredAt: T + 200 },
      { id: 'c', updated: T + 3000, status: 'code review', enteredAt: T + 300 },
    ];

    const preview = await previewClickUp({ checkoutRoot: w.checkoutRoot, teamId: TEAM, env: w.env, now: () => NOW, fetch: memoryProvider(tasks) });
    expect(preview).toMatchObject({
      ok: true,
      value: {
        lines: ['reconcile-bot a skipped over-max-tasks', 'reconcile-bot b skipped over-max-tasks', 'reconcile-bot c kept', 'kept 1 skipped 2'],
      },
    });
    const pass = await pollClickUp(options(w, memoryProvider(tasks)));
    expect(pass.ok).toBe(true);

    const texts = [
      JSON.stringify(pass),
      JSON.stringify(preview),
      readFileSync(pollCursorFile(w.stateRoot, IDENTITY, TEAM), 'utf8'),
      readFileSync(pollCatchUpReportFile(w.stateRoot, IDENTITY, TEAM), 'utf8'),
      ...(preview.ok ? preview.value.lines : []),
    ];
    for (const name of inbox(w)) texts.push(readFileSync(join(queuePaths(w.stateRoot, IDENTITY).inbox, name), 'utf8'));
    for (const text of texts) expect(text).not.toContain(TOKEN);

    // The reasons are fixed words.
    const report = readPollCatchUpReport(w.stateRoot, IDENTITY, TEAM);
    if (report === null) throw new Error('no report');
    for (const row of report.rows) expect(POLL_SKIP_REASONS).toContain(row.reason);
  });

  it('queues its requests before the cursor is written, so a stop costs a repeat the seen marker catches', async () => {
    const w = world(catchUpBot('{max_age_days: 30, max_tasks: 2}'));
    seed(w);
    const path = pollCursorFile(w.stateRoot, IDENTITY, TEAM);
    const tasks: MemoryTask[] = [
      { id: 'a', updated: T + 1000, status: 'code review', enteredAt: T + 100 },
      { id: 'b', updated: T + 2000, status: 'code review', enteredAt: T + 200 },
      { id: 'c', updated: T + 3000, status: 'code review', enteredAt: T + 300 },
    ];
    const served = memoryProvider(tasks);
    // A folder in the cursor's place makes its write fail once the pass has read the cursor.
    const fetch: PollFetch = async (url, init) => {
      if (!existsSync(join(path, 'held'))) {
        rmSync(path);
        mkdirSync(join(path, 'held'), { recursive: true });
      }
      return served(url, init);
    };

    const stopped = await pollClickUp(options(w, fetch));
    expect(stopped).toEqual({ ok: false, reason: 'intake-poll-cursor-unwritable' });
    // The requests are queued already, so the stop costs no task.
    expect(inbox(w)).toHaveLength(2);

    rmSync(path, { recursive: true });
    seed(w);
    const repeated = await pollClickUp(options(w, memoryProvider(tasks)));
    expect(repeated.ok).toBe(true);
    if (!repeated.ok) throw new Error(repeated.reason);
    // b and c are already queued, so they take no max_tasks place and a is kept.
    expect(repeated.value.results).toMatchObject([
      { taskId: 'a', outcome: 'enqueued' },
      { taskId: 'b', outcome: 'duplicate', reason: 'already-queued' },
      { taskId: 'c', outcome: 'duplicate', reason: 'already-queued' },
    ]);
    expect(inbox(w)).toHaveLength(3);
  });

  it('an already-queued task takes no max_tasks place', async () => {
    const w = world(catchUpBot('{max_age_days: 365, max_tasks: 1}'));
    seed(w);
    const tasks: MemoryTask[] = [];
    for (let n = 0; n < 4998; n += 1) tasks.push({ id: `f${n}`, updated: T + n + 1, status: 'to do', enteredAt: T });
    tasks.push({ id: 'b', updated: T + 4999, status: 'code review', enteredAt: T + 200 });
    tasks.push({ id: 'top', updated: T + 5000, status: 'to do', enteredAt: T });
    tasks.push({ id: 'behind', updated: T + 5001, status: 'to do', enteredAt: T });

    const first = await pollClickUp(options(w, memoryProvider(tasks)));
    expect(first.ok).toBe(true);
    if (!first.ok) throw new Error(first.reason);
    expect(first.value.results).toMatchObject([{ taskId: 'b', outcome: 'enqueued' }]);
    expect(storedCursorFile(w)).toMatchObject({ cursor: T + 4999, floor: T });

    // b is edited and a new task n appears, so the second pass reads both.
    tasks.find((task) => task.id === 'b')!.updated = T + 5500;
    tasks.push({ id: 'n', updated: T + 6000, status: 'code review', enteredAt: T + 150 });

    const second = await pollClickUp(options(w, memoryProvider(tasks)));
    expect(second.ok).toBe(true);
    if (!second.ok) throw new Error(second.reason);
    // b is already queued, so it takes no place and n is kept instead of being skipped for good.
    expect(second.value.results).toMatchObject([
      { taskId: 'b', outcome: 'duplicate', reason: 'already-queued' },
      { taskId: 'n', outcome: 'enqueued' },
    ]);
    expect(inbox(w)).toHaveLength(2);

    const third = await pollClickUp(options(w, memoryProvider(tasks)));
    expect(third.ok).toBe(true);
    expect(inbox(w)).toHaveLength(2);
    expect(readPollCatchUpReport(w.stateRoot, IDENTITY, TEAM)).toMatchObject({ kept: 1, skipped: 1 });
  });

  it('writes the report only for a pass where a bot opted in', async () => {
    const tasks: MemoryTask[] = [{ id: 'a', updated: T + 1000, status: 'code review', enteredAt: T + 100 }];

    const plain = world();
    seed(plain);
    const plainPass = await pollClickUp(options(plain, memoryProvider(tasks)));
    expect(plainPass.ok).toBe(true);
    expect(existsSync(pollCatchUpReportFile(plain.stateRoot, IDENTITY, TEAM))).toBe(false);

    const opted = world(catchUpBot('{max_age_days: 30, max_tasks: 10}'));
    seed(opted);
    const optedPass = await pollClickUp(options(opted, memoryProvider(tasks)));
    expect(optedPass.ok).toBe(true);
    expect(readPollCatchUpReport(opted.stateRoot, IDENTITY, TEAM)).toMatchObject({ kept: 1, skipped: 0, truncated: false });
  });
});
