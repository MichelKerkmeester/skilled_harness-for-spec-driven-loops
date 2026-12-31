// ───────────────────────────────────────────────────────────────────
// MODULE: ClickUp Poll Fetcher
// ───────────────────────────────────────────────────────────────────
//
// It runs inside the operator-side intake, never in a bot or a precheck.
// It reads the ClickUp tasks updated since the last pass and the time each
// entered its current status. Every request goes through a fetch its caller
// passes in, the token travels only in the Authorization header, and a
// failed pass queues nothing and leaves the cursor where it was.

import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { writeStateAtomic } from '../engine/atomic-state.js';
import { translateCronStarts } from './cron-translator.js';
import { adapterFor } from './event-adapters.js';
import {
  DEFAULT_POLL_TOKEN_NAME,
  POLL_SKIP_REASONS,
  pollBots,
  pollIntake,
  pollLeftOut,
  pollStartExpressions,
  reconcileStatusEntries,
  resolvePollToken,
  STATUS_TASK_ID_PATTERN,
} from './event-intake.js';
import { queueContext, queueFolders } from './request-queue.js';
import { eventDigest } from './request-record.js';
import { nextSlots } from './slot-lister.js';
import { identityStatePaths, STATE_DIR_MODE, writeStateFile } from './state-root.js';

import type { PollFetchResult, ReconcileResult, StatusEntry } from './event-intake.js';
import type { Result } from './repo-config.js';
import type { EnqueueResult } from './request-queue.js';
import type { QueuedRequest } from './request-record.js';
import type { SecretStoreOptions } from './secrets.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The ClickUp REST base every request is built on. */
export const CLICKUP_API_BASE = 'https://api.clickup.com/api/v2';

/**
 * The pages one listing reads at most. A list of more than one page is read
 * twice, so the largest pass takes about 150 requests and can wait for a 429.
 */
export const POLL_PAGE_LIMIT = 50;

/** The listings one pass takes at most before a list that keeps changing fails the pass. */
export const POLL_LISTING_LIMIT = 10;

/** The tasks ClickUp returns on a full page. */
export const POLL_PAGE_SIZE = 100;

/** The task ids one time-in-status request carries at most. */
export const POLL_BULK_LIMIT = 100;

/** How long one request may take before its signal aborts it, in milliseconds. */
export const POLL_REQUEST_TIMEOUT_MS = 10_000;

/** The retries of one request after a 429. */
export const POLL_RETRY_LIMIT = 3;

/** The largest Retry-After a pass honours, in seconds. */
export const POLL_RETRY_AFTER_MAX_SECONDS = 60;

/** A ClickUp team id: 1 to 20 digits. */
export const CLICKUP_TEAM_ID_PATTERN = /^[0-9]{1,20}$/;

/** The failure word of a capped read whose tasks all carry the same change time, so its cursor cannot move. */
const SAME_TIME_WORD = 'same-time';

/** The failure word of a capped read whose change times fall from page to page, so the list order is not the one the cursor rule assumes. */
const PAGE_ORDER_WORD = 'page-order';

/** The part of a response the fetcher reads. */
export interface PollResponse {
  /** The HTTP status the provider answered with. */
  status: number;
  /** The response headers, read by name. */
  headers: { get(name: string): string | null };
  /** The body as text, which is parsed only once the status is a success. */
  text(): Promise<string>;
}

/** The fetch a caller passes in. It is required, so no request ever reaches the network by default. */
export type PollFetch = (
  url: string,
  init: { method: 'GET'; headers: Record<string, string>; signal: AbortSignal },
) => Promise<PollResponse>;

/** What a caller gives to run one poll pass. */
export interface ClickUpPollOptions {
  /** The checkout whose bots the entries are filtered against. */
  checkoutRoot: string;
  /** The ClickUp team the tasks are read from. */
  teamId: string;
  /** The vault name of the API token, defaulting to the intake's own. */
  tokenName?: string;
  /** The environment identity and the state root are read from, defaulting to the process's own. */
  env?: NodeJS.ProcessEnv;
  /** Where the token store reads from, defaulting to that environment. */
  secretStore?: SecretStoreOptions;
  /** The clock, defaulting to the system one. */
  now?: () => Date;
  /** The fetch every request goes through. It is required, so the module never reaches the network on its own. */
  fetch: PollFetch;
  /** The wait between a 429 and its retry, defaulting to a timer, so a test passes one that records the wait. */
  sleep?: (ms: number) => Promise<void>;
}

/** What one pass did: the results per bot and the cursor it advanced to. */
export interface ClickUpPollPass {
  /** One result per bot the entries reached. */
  results: ReconcileResult[];
  /** The cursor the pass reached, which the next pass reads from. */
  cursor: number;
}

/**
 * A failed request or a shape the pass does not take.
 *
 * The message is one fixed word, so it never carries a token, a URL or any
 * text the provider sent.
 */
class PollFailure extends Error {
  constructor(word: string) {
    super(word);
    this.name = 'PollFailure';
  }
}

// ───────────────────────────────────────────────────────────────────
// 2. HELPERS
// ───────────────────────────────────────────────────────────────────

/** Whether a value is a plain object, which is the only shape a provider body may take. */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * The file one team's poll cursor is kept in, under the identity's state root.
 *
 * @param stateRoot - The user-level state root.
 * @param identity - The repository identity the cursor belongs to.
 * @param teamId - The ClickUp team the cursor follows.
 * @returns The cursor file path.
 */
export function pollCursorFile(stateRoot: string, identity: string, teamId: string): string {
  return join(identityStatePaths(stateRoot, identity).base, 'intake-poll', `clickup-${teamId}.json`);
}

/** The cursor a previous pass wrote, with the entry floor a catch-up keeps beside it. */
export interface PollCursor {
  /** The change time the next pass reads after. */
  cursor: number;
  /** The time before the first capped pass, which entries must be later than until a pass ends below the cap. Absent in a cursor file written before catch-up existed. */
  floor?: number;
}

/**
 * The cursor a previous pass wrote.
 *
 * A missing file is no cursor, which is a first pass. Every other file that
 * does not read as a version 1 cursor fails the pass instead, so a newer or
 * damaged file is never overwritten and no cursor is lost silently. A file
 * without a floor reads as one written before catch-up existed, and a floor
 * ahead of its cursor reads as damaged.
 *
 * @param path - The cursor file path.
 * @returns The cursor, null for a missing file, or the unreadable refusal for any other file that is not a version 1 cursor.
 */
function readPollCursor(path: string): Result<PollCursor | null> {
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { ok: true, value: null };
    return { ok: false, reason: 'intake-poll-cursor-unreadable' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'intake-poll-cursor-unreadable' };
  }
  if (!isPlainObject(parsed)) return { ok: false, reason: 'intake-poll-cursor-unreadable' };
  if (parsed.schemaVersion !== 1) return { ok: false, reason: 'intake-poll-cursor-unreadable' };
  const cursor = parsed.cursor;
  if (typeof cursor !== 'number' || !Number.isSafeInteger(cursor) || cursor < 0) {
    return { ok: false, reason: 'intake-poll-cursor-unreadable' };
  }
  const floor = parsed.floor;
  if (floor !== undefined && (typeof floor !== 'number' || !Number.isSafeInteger(floor) || floor < 0 || floor > cursor)) {
    return { ok: false, reason: 'intake-poll-cursor-unreadable' };
  }
  return { ok: true, value: floor === undefined ? { cursor } : { cursor, floor } };
}

/**
 * Write the cursor a pass reached, creating the folder it lives in.
 *
 * @param path - The cursor file path.
 * @param cursor - The cursor to store.
 * @param floor - The entry floor to keep beside it, absent when the pass ended below the cap.
 */
function writePollCursor(path: string, cursor: number, floor?: number): void {
  mkdirSync(dirname(path), { recursive: true, mode: STATE_DIR_MODE });
  writeStateAtomic(path, floor === undefined ? { schemaVersion: 1, cursor } : { schemaVersion: 1, cursor, floor });
}

/** The last pass that was refused, as the status read shows it. */
export interface PollRefusal {
  /** The refusal's reason code. */
  reason: string;
  /** When the pass was refused, as an ISO instant. */
  at: string;
}

/**
 * The file the last refused poll pass is kept in until a pass succeeds.
 *
 * It names no team, so a pass for a newly installed team clears the refusal
 * of the one it replaced.
 *
 * @param stateRoot - The user-level state root.
 * @param identity - The repository identity the poll belongs to.
 * @returns The refusal file path.
 */
export function pollRefusalFile(stateRoot: string, identity: string): string {
  return join(identityStatePaths(stateRoot, identity).base, 'intake-poll', 'clickup-refusal.json');
}

/**
 * The refusal of the last poll pass, which the status read prints.
 *
 * @param stateRoot - The user-level state root.
 * @param identity - The repository identity the poll belongs to.
 * @returns The refusal, or null when the last pass succeeded, none ran or the file does not read.
 */
export function readPollRefusal(stateRoot: string, identity: string): PollRefusal | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(pollRefusalFile(stateRoot, identity), 'utf8'));
  } catch {
    return null;
  }
  if (!isPlainObject(parsed) || parsed.schemaVersion !== 1) return null;
  const { reason, at } = parsed;
  // Both values are printed, so only the shapes a pass writes are taken from the file.
  if (typeof reason !== 'string' || !/^[a-z0-9-]{1,64}$/.test(reason)) return null;
  if (typeof at !== 'string' || !/^[0-9TZ:.-]{1,32}$/.test(at)) return null;
  return { reason, at };
}

/** Keep a refused pass for the status read, or clear it after a good one. A failure here never changes what the pass answers. */
function recordPollRefusal(path: string, refusal: PollRefusal | null): void {
  try {
    if (refusal === null) {
      rmSync(path, { force: true });
      return;
    }
    writeStateFile(path, { schemaVersion: 1, ...refusal });
  } catch {
    // The listener's log still carries the reason, so the pass keeps its own answer.
  }
}

/**
 * A provider time as UNIX milliseconds.
 *
 * @param value - The provider's digit string or whole number.
 * @returns The time in milliseconds, or null when the value is neither.
 */
function msField(value: unknown): number | null {
  if (typeof value === 'string') return /^\d{1,16}$/.test(value) ? Number(value) : null;
  if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) return value;
  return null;
}

/** The wait a 429 asks for when ClickUp's reset header lies ahead, capped at the largest honoured wait. */
function rateLimitResetWait(header: string | null, now: Date): number | null {
  if (header === null || !/^\d{1,16}$/.test(header)) return null;
  const value = Number(header);
  // ClickUp documents the header as a Unix timestamp without its unit, so a value of 13 or more
  // digits is read as milliseconds and a shorter one as seconds.
  const resetMs = value >= 1_000_000_000_000 ? value : value * 1000;
  const wait = resetMs - now.getTime();
  if (wait <= 0) return null;
  return Math.min(Math.ceil(wait), POLL_RETRY_AFTER_MAX_SECONDS * 1000);
}

/**
 * Read one JSON body, retrying a 429 within the retry limit.
 *
 * A throw from the fetch itself, such as the timeout abort, is left to
 * propagate, so the caller sees the same failure the request did.
 *
 * @param url - The request URL.
 * @param token - The API token, which travels only in the Authorization header.
 * @param fetch - The caller's fetch.
 * @param sleep - The wait between a 429 and its retry.
 * @param now - The clock a rate-limit reset is measured from.
 * @param extraHeaders - The headers this request adds beyond the two every request sends, defaulting to none.
 * @returns The parsed body.
 * @throws PollFailure for a status outside 200 to 299, a body that does not parse or a 429 past the retry limit.
 */
async function getJson(
  url: string,
  token: string,
  fetch: PollFetch,
  sleep: (ms: number) => Promise<void>,
  now: () => Date,
  extraHeaders: Record<string, string> = {},
): Promise<unknown> {
  for (let attempt = 0; ; attempt += 1) {
    const response = await fetch(url, {
      method: 'GET',
      headers: { Authorization: token, Accept: 'application/json', ...extraHeaders },
      signal: AbortSignal.timeout(POLL_REQUEST_TIMEOUT_MS),
    });

    if (response.status === 429) {
      if (attempt >= POLL_RETRY_LIMIT) throw new PollFailure('rate-limit');
      const header = response.headers.get('Retry-After');
      const seconds = header !== null && /^\d+$/.test(header) ? Number(header) : null;
      const wait =
        rateLimitResetWait(response.headers.get('X-RateLimit-Reset'), now()) ??
        (seconds !== null && seconds <= POLL_RETRY_AFTER_MAX_SECONDS ? seconds * 1000 : 1000 * 2 ** attempt);
      await sleep(wait);
      continue;
    }
    if (response.status < 200 || response.status > 299) throw new PollFailure('status');

    const text = await response.text();
    try {
      return JSON.parse(text) as unknown;
    } catch {
      throw new PollFailure('body');
    }
  }
}

// ───────────────────────────────────────────────────────────────────
// 3. FETCH
// ───────────────────────────────────────────────────────────────────

/**
 * Read the status entries ClickUp holds for one team since a cursor.
 *
 * The provider facts this rests on are inferred, not confirmed, so every
 * shape it does not expect fails the pass rather than being skipped.
 *
 * ClickUp documents `last_page` only on the List endpoint, so on the team
 * endpoint a page of fewer than 100 tasks is what ends the list.
 *
 * The read keeps its page cap. A read that stops at the cap holds the oldest
 * changes and answers `truncated` instead of failing, so a pass that opted
 * into the catch-up can move its cursor to just before the newest change read
 * and the next pass reads the newer changes. A capped read whose tasks all
 * carry the same change time, or whose change times fall from page to page,
 * fails instead, because its cursor could not move or could drop tasks.
 *
 * @param input - The token, the team, the cursor, the entry floor, the caller's fetch, its sleep and its clock.
 * @returns The entries entered after the floor (the cursor when no floor stands), in the order the task list gave them, the cursor the pass reached and whether the read stopped at the cap.
 * @throws PollFailure for a status, a body, a same-time or wrong-order capped read, a list that never settles or a time-in-status shape it does not take.
 */
export async function fetchStatusEntries(input: {
  token: string;
  teamId: string;
  since: number;
  floor?: number;
  /** Skip the time-in-status read when the read stops at the cap, for a pass that will refuse it anyway. */
  skipEntriesWhenCapped?: boolean;
  fetch: PollFetch;
  sleep: (ms: number) => Promise<void>;
  now: () => Date;
}): Promise<{ entries: StatusEntry[]; cursor: number; truncated: boolean }> {
  const ids = new Set<string>();
  let cursor = input.since;
  // The change times of every forward read of the pass, one pair per page, checked when the read stops at the cap.
  let pageTimes: Array<{ min: number; max: number }> = [];

  const readPage = async (page: number, after: number, before: number | null): Promise<{ last: boolean; min: number | null; max: number | null }> => {
    const url =
      `${CLICKUP_API_BASE}/team/${encodeURIComponent(input.teamId)}/task` +
      `?page=${page}&order_by=updated&reverse=true&subtasks=true&include_closed=true&date_updated_gt=${after}` +
      (before === null ? '' : `&date_updated_lt=${before}`);
    const body = await getJson(url, input.token, input.fetch, input.sleep, input.now);
    if (!isPlainObject(body) || !Array.isArray(body.tasks)) throw new PollFailure('body');

    let min: number | null = null;
    let max: number | null = null;
    for (const task of body.tasks) {
      if (!isPlainObject(task)) throw new PollFailure('body');
      const id = task.id;
      const updated = msField(task.date_updated);
      if (typeof id !== 'string' || !STATUS_TASK_ID_PATTERN.test(id) || updated === null) throw new PollFailure('body');
      ids.add(id);
      if (updated > cursor) cursor = updated;
      if (min === null || updated < min) min = updated;
      if (max === null || updated > max) max = updated;
    }
    const last = typeof body.last_page === 'boolean' ? body.last_page : body.tasks.length < POLL_PAGE_SIZE;
    return { last, min, max };
  };

  // An edit or a deletion between two requests moves unread tasks to pages already read. A second
  // read bounded at the newest change seen can only lose tasks, and a loss moves the rest to lower
  // pages, so reading those pages from the last to the first meets every task that stayed. A task
  // edited meanwhile lies past the bound, where the next listing starts. A listing of one page is
  // one answer, so nothing can move within it and the pass ends there.
  let truncated = false;
  for (let listing = 0; ; listing += 1) {
    if (listing === POLL_LISTING_LIMIT) throw new PollFailure('unsettled');
    const after = cursor;
    let last = 0;
    for (;;) {
      const page = await readPage(last, after, null);
      if (page.min !== null && page.max !== null) pageTimes.push({ min: page.min, max: page.max });
      if (page.last) break;
      last += 1;
      if (last === POLL_PAGE_LIMIT) {
        truncated = true;
        break;
      }
    }
    if (truncated) break;
    if (last === 0) break;
    const before = cursor + 1;
    for (let page = last; page >= 0; page -= 1) await readPage(page, after, before);
  }

  if (truncated) {
    // The cursor of a capped pass moves to just before the newest change read, so the read must hold
    // more than one change time and the pages must not fall, or the next pass would repeat the same
    // capped set or drop the tasks a list in another order holds behind the cap.
    const times = pageTimes.flatMap((page) => [page.min, page.max]);
    if (times.length > 0 && Math.min(...times) === Math.max(...times)) throw new PollFailure(SAME_TIME_WORD);
    for (let index = 1; index < pageTimes.length; index += 1) {
      const previous = pageTimes[index - 1];
      const current = pageTimes[index];
      if (previous !== undefined && current !== undefined && current.min < previous.max) throw new PollFailure(PAGE_ORDER_WORD);
    }
  }

  const entries: StatusEntry[] = [];
  // A capped read no bot opted into refuses before its entries are used, so it reads no time-in-status either, exactly as the page-cap refusal always did.
  if (truncated && input.skipEntriesWhenCapped === true) return { entries, cursor, truncated };
  const floor = input.floor ?? input.since;
  for (let start = 0; start < ids.size; start += POLL_BULK_LIMIT) {
    const chunk = [...ids].slice(start, start + POLL_BULK_LIMIT);
    const url =
      `${CLICKUP_API_BASE}/task/bulk_time_in_status/task_ids?` +
      chunk.map((id) => `task_ids=${encodeURIComponent(id)}`).join('&');
    // The time-in-status endpoints list this header as required, and the task list does not.
    const body = await getJson(url, input.token, input.fetch, input.sleep, input.now, {
      'Content-Type': 'application/json',
    });
    if (!isPlainObject(body)) throw new PollFailure('time-in-status');

    for (const id of chunk) {
      if (!Object.prototype.hasOwnProperty.call(body, id)) throw new PollFailure('time-in-status');
      const record = body[id];
      if (!isPlainObject(record)) throw new PollFailure('time-in-status');
      const current = record.current_status;
      if (!isPlainObject(current)) throw new PollFailure('time-in-status');
      const status = current.status;
      if (typeof status !== 'string' || status === '') throw new PollFailure('time-in-status');
      const total = current.total_time;
      const enteredAt = isPlainObject(total) ? msField(total.since) : null;
      if (enteredAt === null) throw new PollFailure('time-in-status');
      // A task can change for another reason long after it entered its status, and only an entry after the floor is a move this pass missed.
      if (enteredAt > floor) entries.push({ taskId: id, status, enteredAt });
    }
  }

  return { entries, cursor, truncated };
}

// ───────────────────────────────────────────────────────────────────
// 4. THE PASS
// ───────────────────────────────────────────────────────────────────

/**
 * Run one poll pass, which the intake runs on its cron start.
 *
 * The token is read from the vault by name inside `pollIntake` and travels
 * only in the Authorization header. The cursor is written only after the
 * pass succeeded, and a first pass with no cursor only records now, so a
 * first poll never replays the workspace's history.
 *
 * @param options - The checkout, the team, the token name, the caller's fetch and the overrides.
 * @returns The results per bot and the cursor the pass reached, or a refusal for a bad team id, a bad config, an unknown identity, an unreadable or unwritable cursor file, an unreadable or empty token, more changed tasks than one pass reads or a failed poll.
 */
export async function pollClickUp(options: ClickUpPollOptions): Promise<Result<ClickUpPollPass>> {
  if (!CLICKUP_TEAM_ID_PATTERN.test(options.teamId)) return { ok: false, reason: 'intake-poll-team-invalid' };

  const env = options.env ?? process.env;
  const now = options.now ?? (() => new Date());
  const sleep =
    options.sleep ??
    ((ms: number) =>
      new Promise<void>((resolve) => {
        setTimeout(resolve, ms);
      }));

  const queue = queueContext(options.checkoutRoot, env);
  if (!queue.ok) return queue;
  const { identity, stateRoot } = queue.value;

  const refusalPath = pollRefusalFile(stateRoot, identity);
  const refuse = (refusal: { ok: false; reason: string; detail?: string }): Result<ClickUpPollPass> => {
    recordPollRefusal(refusalPath, { reason: refusal.reason, at: now().toISOString() });
    return refusal;
  };

  const path = pollCursorFile(stateRoot, identity, options.teamId);
  const stored = readPollCursor(path);
  if (!stored.ok) return refuse(stored);
  const previous = stored.value === null ? null : stored.value.cursor;
  const storedFloor = stored.value === null ? undefined : stored.value.floor;
  let next = previous ?? now().getTime();
  let truncated = false;
  let readUpTo: number | null = null;
  let sawEntries = false;
  let backlogRead = false;

  // The bots are read once, before the token, so one pass parses each definition once. A first pass reads nothing, so it reads no bots either.
  const bots = previous === null ? undefined : pollBots(options.checkoutRoot, 'clickup', now());
  const catchUpActive = bots !== undefined && bots.some((bot) => bot.pollCatchUp !== null);

  const fetchEntries = async (token: string): Promise<PollFetchResult> => {
    if (previous === null) return { entries: [], truncated: false };
    const got = await fetchStatusEntries({
      token,
      teamId: options.teamId,
      since: previous,
      floor: storedFloor,
      skipEntriesWhenCapped: !catchUpActive,
      fetch: options.fetch,
      sleep,
      now,
    }).catch((error: unknown) => {
      // A capped read that cannot move its cursor refuses as a backlog, the same word a backlog no bot opted into gets.
      backlogRead = error instanceof PollFailure && (error.message === SAME_TIME_WORD || error.message === PAGE_ORDER_WORD);
      throw error;
    });
    truncated = got.truncated;
    sawEntries = got.entries.length > 0;
    if (got.truncated) readUpTo = got.cursor;
    // A capped pass moves its cursor to just before the newest change read, so the next pass reads the newer changes and the tasks at that time again, which the seen marker catches.
    next = got.truncated && got.cursor > previous ? got.cursor - 1 : got.cursor;
    return { entries: got.entries, truncated: got.truncated };
  };

  const result = await pollIntake({
    provider: 'clickup',
    checkoutRoot: options.checkoutRoot,
    tokenName: options.tokenName,
    env,
    secretStore: options.secretStore,
    now,
    fetchEntries,
    ...(bots !== undefined ? { bots } : {}),
  });
  if (!result.ok) return refuse(backlogRead ? { ok: false, reason: 'intake-poll-backlog' } : result);

  // The floor of the time before the first capped pass stays until a pass ends below the cap, so a task that moved early and was edited late still counts.
  const floor = truncated && previous !== null ? (storedFloor ?? previous) : undefined;
  if (previous === null || next !== previous || truncated || storedFloor !== undefined) {
    try {
      writePollCursor(path, next, floor);
    } catch {
      // The requests are queued already, and the next pass finds their markers and queues none twice.
      return refuse({ ok: false, reason: 'intake-poll-cursor-unwritable' });
    }
  }

  // The report is one file per team, written whole, and only by a pass in which a bot opted into the catch-up.
  if (catchUpActive && (sawEntries || truncated)) {
    try {
      writeCatchUpReport(stateRoot, identity, options.teamId, result.value, truncated, readUpTo, now());
    } catch {
      // The pass queued its requests and moved its cursor, so a report that takes no write never changes what the pass answers.
    }
  }
  recordPollRefusal(refusalPath, null);
  return { ok: true, value: { results: result.value, cursor: next } };
}

// ───────────────────────────────────────────────────────────────────
// 5. THE CATCH-UP REPORT
// ───────────────────────────────────────────────────────────────────

/** One row of the catch-up report: a decision that queued nothing new, with its fixed reason. */
export interface CatchUpRow {
  /** The task that moved. */
  taskId: string;
  /** When it entered its status, in UNIX milliseconds. */
  enteredAt: number;
  /** The status it entered. */
  status: string;
  /** The bot the decision was made for. */
  botId: string;
  /** One fixed reason word. */
  reason: string;
}

/** The last catch-up pass of one team, as the report file holds it and the status read shows it. */
export interface PollCatchUpReport {
  schemaVersion: 1;
  /** The team the pass read. */
  team: string;
  /** When the pass ran, as an ISO instant. */
  at: string;
  /** Whether the read stopped at the page cap. */
  truncated: boolean;
  /** The newest change the read reached, as an ISO instant, when truncated. */
  readUpTo: string | null;
  /** The one summary row of a truncated pass, null otherwise. */
  summary: string | null;
  /** The decisions that queued a request. */
  kept: number;
  /** The decisions that queued nothing new, one row each. */
  skipped: number;
  /** The skipped decisions. */
  rows: CatchUpRow[];
}

/** The one summary row a pass that stopped at the page cap writes, and the status note says. */
function catchUpSummary(readUpTo: string): string {
  return `read stopped at the page cap, read up to ${readUpTo}, the next pass goes on from there`;
}

/**
 * The file one team's catch-up report is kept in, under the identity's state root.
 *
 * @param stateRoot - The user-level state root.
 * @param identity - The repository identity the report belongs to.
 * @param teamId - The ClickUp team the report follows.
 * @returns The report file path.
 */
export function pollCatchUpReportFile(stateRoot: string, identity: string, teamId: string): string {
  return join(identityStatePaths(stateRoot, identity).base, 'intake-poll', `clickup-${teamId}-catch-up.json`);
}

/**
 * Write the report of one catch-up pass, whole, over the file the last pass wrote.
 *
 * The report names tasks, statuses, bots and fixed reason words only, never the
 * token and never the text of a task.
 */
function writeCatchUpReport(
  stateRoot: string,
  identity: string,
  teamId: string,
  results: ReconcileResult[],
  truncated: boolean,
  readUpTo: number | null,
  at: Date,
): void {
  const rows: CatchUpRow[] = [];
  let kept = 0;
  for (const result of results) {
    if (result.outcome === 'enqueued') {
      kept += 1;
      continue;
    }
    if (result.taskId === undefined || result.enteredAt === undefined || result.status === undefined || result.reason === undefined) continue;
    rows.push({ taskId: result.taskId, enteredAt: result.enteredAt, status: result.status, botId: result.botId, reason: result.reason });
  }
  const readUpToText = truncated && readUpTo !== null ? new Date(readUpTo).toISOString() : null;
  const report: PollCatchUpReport = {
    schemaVersion: 1,
    team: teamId,
    at: at.toISOString(),
    truncated,
    readUpTo: readUpToText,
    summary: readUpToText === null ? null : catchUpSummary(readUpToText),
    kept,
    skipped: rows.length,
    rows,
  };
  writeStateFile(pollCatchUpReportFile(stateRoot, identity, teamId), report);
}

/**
 * The last catch-up report of one team, which the status read prints.
 *
 * The counts, the instant and the summary are read only as a pass writes
 * them, and a row is refused unless its reason is one of the fixed words,
 * so a hand-edited report adds no note rather than printing foreign text.
 *
 * @param stateRoot - The user-level state root.
 * @param identity - The repository identity the report belongs to.
 * @param teamId - The ClickUp team the report follows.
 * @returns The report, or null when the file is missing, unreadable or not one a pass wrote.
 */
export function readPollCatchUpReport(stateRoot: string, identity: string, teamId: string): PollCatchUpReport | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(pollCatchUpReportFile(stateRoot, identity, teamId), 'utf8'));
  } catch {
    return null;
  }
  if (!isPlainObject(parsed)) return null;
  if (parsed.schemaVersion !== 1 || parsed.team !== teamId) return null;
  const { at, truncated, readUpTo, summary, kept, skipped, rows } = parsed;
  if (typeof at !== 'string' || !/^[0-9TZ:.-]{1,32}$/.test(at)) return null;
  if (typeof truncated !== 'boolean') return null;
  if (typeof kept !== 'number' || !Number.isSafeInteger(kept) || kept < 0) return null;
  if (typeof skipped !== 'number' || !Number.isSafeInteger(skipped) || skipped < 0) return null;
  if (truncated) {
    if (typeof readUpTo !== 'string' || !/^[0-9TZ:.-]{1,32}$/.test(readUpTo)) return null;
    if (summary !== catchUpSummary(readUpTo)) return null;
  } else if (readUpTo !== null || summary !== null) {
    return null;
  }
  if (!Array.isArray(rows) || rows.length !== skipped) return null;
  for (const row of rows) {
    if (!isPlainObject(row)) return null;
    if (typeof row.reason !== 'string' || !POLL_SKIP_REASONS.includes(row.reason)) return null;
  }
  return {
    schemaVersion: 1,
    team: teamId,
    at,
    truncated,
    readUpTo: truncated ? (readUpTo as string) : null,
    summary: truncated ? (summary as string) : null,
    kept,
    skipped,
    rows: rows as CatchUpRow[],
  };
}

// ───────────────────────────────────────────────────────────────────
// 6. THE PREVIEW
// ───────────────────────────────────────────────────────────────────

/** What a caller gives to preview one poll pass. */
export interface ClickUpPreviewOptions {
  /** The checkout whose bots the entries are filtered against. */
  checkoutRoot: string;
  /** The ClickUp team the tasks are read from. */
  teamId: string;
  /** The environment identity and the state root are read from, defaulting to the process's own. */
  env?: NodeJS.ProcessEnv;
  /** Where the token store reads from, defaulting to that environment. */
  secretStore?: SecretStoreOptions;
  /** The clock, defaulting to the system one. */
  now?: () => Date;
  /** The fetch every request goes through. */
  fetch: PollFetch;
}

/** What a preview prints: one line per decision and the summary lines. */
export interface ClickUpPreview {
  lines: string[];
}

/**
 * The enqueue seam a preview runs with. It reads the seen marker the real
 * enqueue would claim and writes nothing, so the preview prints the decision
 * the pass would make without queueing it. The marker is the only dedupe path
 * in both.
 */
const probeEnqueue = (stateRoot: string, request: QueuedRequest): Result<EnqueueResult> => {
  const marker = join(queueFolders(stateRoot, request.target.identity).seen, eventDigest(request.workflowId, request.idempotencyKey));
  return existsSync(marker)
    ? { ok: true, value: { status: 'duplicate', requestId: request.id, path: null } }
    : { ok: true, value: { status: 'enqueued', requestId: request.id, path: null } };
};

/** The task id inside a shared status-entry id, which cannot hold a colon itself. */
function taskIdOfEventId(eventId: string): string {
  const rest = eventId.slice(eventId.indexOf(':') + 1);
  return rest.slice(0, rest.lastIndexOf(':'));
}

/**
 * Preview one poll pass: the same fetch and the same decision code a pass runs,
 * printing one line per kept or skipped decision plus a summary, and writing
 * no file, no cursor and no queued request.
 *
 * The token is read from the vault by name, exactly as a pass reads it, so the
 * preview is refused inside a bot run the same way the intake is.
 *
 * @param options - The checkout, the team, the caller's fetch and the overrides.
 * @returns The lines to print, or a refusal for a bad team id, a bad config, an unreadable cursor or token, a capped read no bot opted into or a failed read.
 */
export async function previewClickUp(options: ClickUpPreviewOptions): Promise<Result<ClickUpPreview>> {
  if (!CLICKUP_TEAM_ID_PATTERN.test(options.teamId)) return { ok: false, reason: 'intake-poll-team-invalid' };

  const env = options.env ?? process.env;
  const now = options.now ?? (() => new Date());
  const sleep = (ms: number) =>
    new Promise<void>((resolve) => {
      setTimeout(resolve, ms);
    });

  const queue = queueContext(options.checkoutRoot, env);
  if (!queue.ok) return queue;
  const { identity, stateRoot } = queue.value;

  const stored = readPollCursor(pollCursorFile(stateRoot, identity, options.teamId));
  if (!stored.ok) return stored;
  if (stored.value === null) {
    // No cursor yet: a first pass records the time and reads nothing, so there is nothing to decide.
    return { ok: true, value: { lines: ['kept 0 skipped 0'] } };
  }
  const previous = stored.value.cursor;

  const token = resolvePollToken(stateRoot, identity, DEFAULT_POLL_TOKEN_NAME, options.secretStore ?? { env });
  if (!token.ok) return token;

  const bots = pollBots(options.checkoutRoot, 'clickup', now());
  const catchUpActive = bots.some((bot) => bot.pollCatchUp !== null);

  let got: { entries: StatusEntry[]; cursor: number; truncated: boolean };
  try {
    got = await fetchStatusEntries({
      token: token.value,
      teamId: options.teamId,
      since: previous,
      floor: stored.value.floor,
      skipEntriesWhenCapped: !catchUpActive,
      fetch: options.fetch,
      sleep,
      now,
    });
  } catch (error) {
    if (error instanceof PollFailure && (error.message === SAME_TIME_WORD || error.message === PAGE_ORDER_WORD)) {
      return { ok: false, reason: 'intake-poll-backlog' };
    }
    // A provider's own text could hold the token, so the refusal carries no detail.
    return { ok: false, reason: 'intake-poll-failed' };
  }

  // A capped read no bot opted into refuses in the preview exactly as it refuses in the pass.
  if (got.truncated && !bots.some((bot) => bot.pollCatchUp !== null)) return { ok: false, reason: 'intake-poll-backlog' };

  const decided = await reconcileStatusEntries(
    { adapter: adapterFor('clickup'), checkoutRoot: options.checkoutRoot, identity, stateRoot, now },
    got.entries,
    { capped: got.truncated, bots, enqueue: probeEnqueue },
  );
  if (!decided.ok) return decided;

  const lines: string[] = [];
  let kept = 0;
  let skipped = 0;
  for (const row of decided.value) {
    const taskId = row.taskId ?? taskIdOfEventId(row.eventId);
    if (row.outcome === 'enqueued') {
      kept += 1;
      lines.push(`${row.botId} ${taskId} kept`);
    } else {
      skipped += 1;
      lines.push(`${row.botId} ${taskId} skipped ${row.reason ?? row.outcome}`);
    }
  }
  lines.push(`kept ${kept} skipped ${skipped}`);
  if (got.truncated) lines.push(catchUpSummary(new Date(got.cursor).toISOString()));
  return { ok: true, value: { lines } };
}

// ───────────────────────────────────────────────────────────────────
// 7. THE POLL SCHEDULE
// ───────────────────────────────────────────────────────────────────

/** The longest wait one timer holds. A longer wait would overflow the timer and fire at once, so it is taken in steps. */
export const POLL_TIMER_MAX_MS = 86_400_000;

/** How long the schedule waits before it reads the bots again when none of them holds a poll start. */
export const POLL_IDLE_RECHECK_MS = 900_000;

/** What a caller gives to start the schedule. */
export interface PollScheduleOptions {
  /** The checkout whose bots the poll starts are read from. */
  checkoutRoot: string;
  /** The ClickUp team every pass reads. */
  teamId: string;
  /** The vault name of the API token, defaulting to the intake's own. */
  tokenName?: string;
  /** The environment identity and the state root are read from, defaulting to the process's own. */
  env?: NodeJS.ProcessEnv;
  /** Where the token store reads from, defaulting to that environment. */
  secretStore?: SecretStoreOptions;
  /** The clock, defaulting to the system one. */
  now?: () => Date;
  /** The fetch every request of a pass goes through. */
  fetch: PollFetch;
  /** The wait between a 429 and its retry, defaulting to a timer. */
  sleep?: (ms: number) => Promise<void>;
  /** Starts a timer, defaulting to setTimeout, so a test fires the slots by hand. */
  setTimer?: (run: () => void, ms: number) => unknown;
  /** Clears a timer setTimer returned, defaulting to clearTimeout. */
  clearTimer?: (handle: unknown) => void;
  /** Where each pass writes its one line, which names counts and a refusal reason and never the token. */
  log: (line: string) => void;
}

/** A running schedule, which one call stops. */
export interface PollSchedule {
  /** Stops the schedule: no timer stays armed and no new pass starts. */
  stop(): void;
}

/**
 * Start the schedule that runs one poll pass on each slot of the poll starts.
 *
 * The slots are the merged cron starts of every bot that holds a cron start
 * beside a ClickUp event start, so a bot with several starts polls once per
 * merged slot. A bot the poll leaves out is named in one line when the
 * schedule arms, so its missing reconcile leg is visible. A pass that fails
 * logs its reason and the schedule arms the following slot, so one bad pass
 * never ends the schedule.
 *
 * @param options - The checkout, the team, the caller's fetch, its timers and its log.
 * @returns The running schedule, which one call stops.
 */
export function startPollSchedule(options: PollScheduleOptions): PollSchedule {
  const now = options.now ?? (() => new Date());
  const setTimer = options.setTimer ?? ((run: () => void, ms: number) => setTimeout(run, ms));
  const clearTimer = options.clearTimer ?? ((handle: unknown) => clearTimeout(handle as NodeJS.Timeout));
  let stopped = false;
  let handle: unknown = null;
  let lastSlot: Date | null = null;
  const reported = new Set<string>();

  function arm(): void {
    if (stopped) return;
    const at = now();
    // A bot left out of the poll is named once, so the operator sees that its reconcile leg is off.
    for (const leftOut of pollLeftOut(options.checkoutRoot, 'clickup', at)) {
      const key = `${leftOut.botId} ${leftOut.reason}`;
      if (reported.has(key)) continue;
      reported.add(key);
      options.log(`bots: intake clickup poll leaves out ${leftOut.botId}: ${leftOut.reason}`);
    }
    const expressions = pollStartExpressions(options.checkoutRoot, 'clickup');
    if (expressions.length === 0) {
      handle = setTimer(arm, POLL_IDLE_RECHECK_MS);
      return;
    }
    const translation = translateCronStarts(expressions);
    if (!translation.ok) {
      options.log(`bots: intake clickup poll refused ${translation.reason}`);
      handle = setTimer(arm, POLL_IDLE_RECHECK_MS);
      return;
    }
    // A timer can wake a moment early, so the next slot is read after the last slot polled as well as after now.
    const after = lastSlot !== null && lastSlot.getTime() > at.getTime() ? lastSlot : at;
    const next = nextSlots(translation.value, after, 1);
    const slot = next.ok ? next.value[0] : undefined;
    if (slot === undefined) {
      handle = setTimer(arm, POLL_IDLE_RECHECK_MS);
      return;
    }
    const wait = Math.max(0, slot.getTime() - at.getTime());
    if (wait > POLL_TIMER_MAX_MS) {
      handle = setTimer(arm, POLL_TIMER_MAX_MS);
      return;
    }
    handle = setTimer(() => {
      lastSlot = slot;
      void pass();
    }, wait);
  }

  async function pass(): Promise<void> {
    if (stopped) return;
    try {
      const result = await pollClickUp({
        checkoutRoot: options.checkoutRoot,
        teamId: options.teamId,
        tokenName: options.tokenName,
        env: options.env,
        secretStore: options.secretStore,
        now,
        fetch: options.fetch,
        sleep: options.sleep,
      });
      if (result.ok) {
        const queued = result.value.results.filter((row) => row.outcome === 'enqueued').length;
        options.log(`bots: intake clickup poll found ${result.value.results.length} and queued ${queued}`);
      } else {
        // The reason alone is logged, since a detail could quote what the provider sent.
        options.log(`bots: intake clickup poll refused ${result.reason}`);
      }
    } catch {
      options.log('bots: intake clickup poll refused intake-poll-failed');
    }
    arm();
  }

  arm();
  return {
    stop: () => {
      stopped = true;
      if (handle !== null) clearTimer(handle);
      handle = null;
    },
  };
}
