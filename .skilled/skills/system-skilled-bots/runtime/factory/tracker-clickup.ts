// ───────────────────────────────────────────────────────────────────
// MODULE: Factory ClickUp Tracker
// ───────────────────────────────────────────────────────────────────
//
// The tracker interface over one ClickUp list. ClickUp names no person for a
// status change, so the creator of a task is the one who has to be allowed.
// The token's own user is how the factory knows its comments, so that user may
// not be an allowed author: the person's words would read as the factory's.
// A design check is asked for with a tag, and ends with files on the task.

import {
  CLICKUP_API_BASE,
  POLL_REQUEST_TIMEOUT_MS,
  POLL_RETRY_AFTER_MAX_SECONDS,
  POLL_RETRY_LIMIT,
} from '../lib/event-poll-clickup.js';

import type { Result } from '../lib/repo-config.js';
import type { TrackerProfile } from './profile.js';
import type { Ticket, TicketComment, TrackerAdapter } from './tracker.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The list, its token and where the API answers. */
export interface ClickupTrackerInput {
  tracker: TrackerProfile;
  token: string;
  apiBase?: string;
}

/** The calls on a ClickUp list, with what a design check needs beside those of every tracker. */
export interface ClickupTrackerAdapter extends TrackerAdapter {
  /**
   * Every task that has the tag and the status of `tracker.parity`, whoever wrote it. A list
   * that could not be read to its end is a failure, because a task missing from it would
   * count as newly arrived the next time.
   */
  listTagged(): Promise<Result<Ticket[]>>;
  /** Attach a file to a task. Uploads nothing when the task has a file of this name. */
  attachFile(id: string, file: { name: string; bytes: Uint8Array }): Promise<Result<null>>;
}

interface ApiAnswer {
  status: number;
  body: unknown;
}

// A task id goes into a path, so nothing that could leave it is taken.
const TASK_ID = /^[A-Za-z0-9_-]{1,64}$/;

// The query asks for the trigger state itself, so what lies past the limit is met once the
// tickets before it have left that state.
const PAGE_LIMIT = 10;
const PAGE_SIZE = 100;

// A sheet of pictures takes longer to send than a call that only reads.
const UPLOAD_TIMEOUT_MS = 60_000;

const COMMENT_PAGE_SIZE = 25;
// How far back a post looks for its own comment. Only what people wrote between a kill and the
// next start lies before it, so a longer list is posted to and not refused for good.
const COMMENT_PAGE_LIMIT = 4;

// ───────────────────────────────────────────────────────────────────
// 2. HELPERS
// ───────────────────────────────────────────────────────────────────

function unknown(detail: string): { ok: false; reason: 'tracker-unknown'; detail: string } {
  return { ok: false, reason: 'tracker-unknown', detail };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** How long a 429 asks to be left alone: the reset time, else Retry-After, else a growing pause. */
function retryWaitMs(headers: Headers, attempt: number): number {
  const cap = POLL_RETRY_AFTER_MAX_SECONDS * 1000;
  const reset = headers.get('x-ratelimit-reset') ?? '';
  if (/^\d{1,16}$/.test(reset)) {
    // ClickUp gives no unit, so 13 digits or more are read as milliseconds.
    const wait = (Number(reset) >= 1_000_000_000_000 ? Number(reset) : Number(reset) * 1000) - Date.now();
    if (wait > 0) return Math.min(wait, cap);
  }
  const seconds = headers.get('retry-after') ?? '';
  return /^\d+$/.test(seconds) ? Math.min(Number(seconds) * 1000, cap) : 1000 * 2 ** attempt;
}

function textOfId(value: unknown): string | null {
  return typeof value === 'number' || (typeof value === 'string' && value !== '') ? String(value) : null;
}

/** Whether a task has a tag, or null when its tags do not read. */
function hasTag(task: unknown, tag: string): boolean | null {
  if (!isPlainObject(task) || !Array.isArray(task.tags)) return null;
  return task.tags.some((held: unknown) => isPlainObject(held) && typeof held.name === 'string' && held.name.toLowerCase() === tag);
}

// ───────────────────────────────────────────────────────────────────
// 3. ADAPTER
// ───────────────────────────────────────────────────────────────────

/** Make the adapter for one ClickUp list. Nothing is sent until a call needs it. */
export function createClickupTracker(input: ClickupTrackerInput): ClickupTrackerAdapter {
  const { tracker, token } = input;
  const apiBase = input.apiBase ?? CLICKUP_API_BASE;
  let self: string | null = null;

  async function call(method: 'GET' | 'POST' | 'PUT', path: string, body?: unknown): Promise<Result<ApiAnswer>> {
    // A form names its own content type, with the boundary between its parts.
    const form = body instanceof FormData ? body : null;
    for (let attempt = 0; ; attempt += 1) {
      try {
        const response = await fetch(`${apiBase}${path}`, {
          method,
          headers: { Authorization: token, Accept: 'application/json', ...(form === null ? { 'Content-Type': 'application/json' } : {}) },
          ...(body !== undefined ? { body: form ?? JSON.stringify(body) } : {}),
          signal: AbortSignal.timeout(form === null ? POLL_REQUEST_TIMEOUT_MS : UPLOAD_TIMEOUT_MS),
          redirect: 'error',
        });
        const text = await response.text();
        // A 429 was not acted on, so a write is as safe to send again as a read.
        if (response.status === 429 && attempt < POLL_RETRY_LIMIT) {
          await new Promise<void>((done) => setTimeout(done, retryWaitMs(response.headers, attempt)));
          continue;
        }
        let parsed: unknown = null;
        try {
          parsed = JSON.parse(text);
        } catch {
          parsed = null;
        }
        return { ok: true, value: { status: response.status, body: parsed } };
      } catch (error: unknown) {
        return unknown(`network: ${error instanceof Error ? error.name : 'failed'}`);
      }
    }
  }

  async function read(path: string): Promise<Result<Record<string, unknown>>> {
    const answer = await call('GET', path);
    if (!answer.ok) return answer;
    const { status, body } = answer.value;
    if (status !== 200) return unknown(`HTTP ${status}`);
    return isPlainObject(body) ? { ok: true, value: body } : unknown('the answer is unreadable');
  }

  async function ownUser(): Promise<Result<string>> {
    if (self === null) {
      const answer = await read('/user');
      if (!answer.ok) return answer;
      const id = isPlainObject(answer.value.user) ? textOfId(answer.value.user.id) : null;
      if (id === null) return unknown('the user of the token is unreadable');
      self = id;
    }
    if (tracker.allowedAuthors.includes(self)) {
      return { ok: false, reason: 'tracker-token-is-author', detail: `user ${self} is in allowedAuthors` };
    }
    return { ok: true, value: self };
  }

  function ticketOf(value: unknown): Ticket | null {
    if (!isPlainObject(value)) return null;
    const { id, name, url, status, creator } = value;
    const author = isPlainObject(creator) ? textOfId(creator.id) : null;
    if (typeof id !== 'string' || typeof name !== 'string' || typeof url !== 'string' || !url.startsWith('https://')) return null;
    if (!isPlainObject(status) || typeof status.status !== 'string' || author === null) return null;
    const body = value.markdown_description ?? value.description ?? '';
    if (typeof body !== 'string') return null;
    // ClickUp takes status names without regard to case.
    const isTriggered = status.status.toLowerCase() === tracker.triggerState.toLowerCase();
    return { id, title: name, body, url, author, isTriggered };
  }

  /** One page of the comments, newest first. `older` is the query of the page after it, null at the end. */
  async function commentPage(id: string, query: string): Promise<Result<{ comments: TicketComment[]; older: string | null }>> {
    if (!TASK_ID.test(id)) return unknown('the id is no task id');
    const user = await ownUser();
    if (!user.ok) return user;
    const answer = await read(`/task/${id}/comment${query}`);
    if (!answer.ok) return answer;
    if (!Array.isArray(answer.value.comments)) return unknown('the answer holds no comment list');
    const entries = answer.value.comments as unknown[];
    const comments: TicketComment[] = [];
    for (const entry of entries) {
      const author = isPlainObject(entry) && isPlainObject(entry.user) ? textOfId(entry.user.id) : null;
      // An entry that does not read may be the factory's own, so a post could come twice.
      if (!isPlainObject(entry) || typeof entry.comment_text !== 'string' || author === null) {
        return unknown('the comment list holds an unreadable entry');
      }
      const fromSelf = author === user.value;
      // Rich text comes back with a line end after its last line.
      comments.push({ body: entry.comment_text.trimEnd(), fromSelf, authorAllowed: !fromSelf && tracker.allowedAuthors.includes(author) });
    }
    if (entries.length < COMMENT_PAGE_SIZE) return { ok: true, value: { comments, older: null } };
    // ClickUp takes the date and id of the oldest comment it gave as the place to go on from.
    const { id: lastId, date } = entries.at(-1) as Record<string, unknown>;
    const [start, startId] = [textOfId(date), textOfId(lastId)];
    if (start === null || startId === null) return unknown('the comment list holds an unreadable entry');
    return { ok: true, value: { comments, older: `?start=${encodeURIComponent(start)}&start_id=${encodeURIComponent(startId)}` } };
  }

  /** The tasks of one status, with a tag when one is named. `isWhole` says the list was read to its end. */
  async function listTasks(status: string, tag: string | null): Promise<Result<{ tickets: Ticket[]; isWhole: boolean }>> {
    const user = await ownUser();
    if (!user.ok) return user;
    const tickets: Ticket[] = [];
    const filter = tag === null ? '' : `&tags%5B%5D=${encodeURIComponent(tag)}`;
    const query = `statuses%5B%5D=${encodeURIComponent(status)}${filter}&order_by=updated&include_markdown_description=true`;
    for (let page = 0; page < PAGE_LIMIT; page += 1) {
      const answer = await read(`/list/${encodeURIComponent(tracker.scope)}/task?${query}&page=${page}`);
      if (!answer.ok) return answer;
      const { tasks, last_page: lastPage } = answer.value;
      if (!Array.isArray(tasks)) return unknown('the answer holds no task list');
      for (const task of tasks as unknown[]) {
        const ticket = ticketOf(task);
        if (ticket === null) return unknown('the task list holds an unreadable entry');
        // Looked at here too, so a filter ClickUp did not apply cannot ask for a check of every task.
        if (tag !== null) {
          const held = hasTag(task, tag);
          if (held === null) return unknown('the task list holds an unreadable entry');
          if (!held) continue;
        }
        tickets.push(ticket);
      }
      if (lastPage === true || (typeof lastPage !== 'boolean' && tasks.length < PAGE_SIZE)) return { ok: true, value: { tickets, isWhole: true } };
    }
    return { ok: true, value: { tickets, isWhole: false } };
  }

  return {
    kind: 'clickup',

    async listTriggered() {
      const listed = await listTasks(tracker.triggerState, null);
      return listed.ok ? { ok: true, value: listed.value.tickets } : listed;
    },

    async listTagged() {
      const { parity } = tracker;
      // An empty list here would read as every tag taken off.
      if (parity === undefined) return unknown('the tracker has no parity tag');
      // ClickUp keeps tag names in lower case.
      const listed = await listTasks(parity.state, parity.tag.toLowerCase());
      if (!listed.ok) return listed;
      return listed.value.isWhole ? { ok: true, value: listed.value.tickets } : unknown('the list of tagged tasks is too long to read whole');
    },

    async attachFile(id, { name, bytes }) {
      if (!TASK_ID.test(id)) return unknown('the id is no task id');
      const task = await read(`/task/${id}`);
      if (!task.ok) return task;
      const { attachments } = task.value;
      // Without the list a repeat cannot be told from a first upload.
      if (!Array.isArray(attachments)) return unknown('the answer holds no attachment list');
      if (attachments.some((file) => isPlainObject(file) && file.title === name)) return { ok: true, value: null };
      const form = new FormData();
      form.set('attachment', new Blob([new Uint8Array(bytes)]), name);
      const answer = await call('POST', `/task/${id}/attachment`, form);
      if (!answer.ok) return answer;
      return answer.value.status === 200 ? { ok: true, value: null } : unknown(`HTTP ${answer.value.status}`);
    },

    async getTicket(id) {
      if (!TASK_ID.test(id)) return unknown('the id is no task id');
      const answer = await call('GET', `/task/${id}?include_markdown_description=true`);
      if (!answer.ok) return answer;
      if (answer.value.status === 404) return { ok: true, value: null };
      if (answer.value.status !== 200) return unknown(`HTTP ${answer.value.status}`);
      const ticket = ticketOf(answer.value.body);
      return ticket === null ? unknown('the task answer is unreadable') : { ok: true, value: ticket };
    },

    async listComments(id) {
      const page = await commentPage(id, '');
      return page.ok ? { ok: true, value: page.value.comments } : page;
    },

    async startAllowed(ticket) {
      return { ok: true, value: tracker.allowedAuthors.includes(ticket.author) };
    },

    async setState(id, state) {
      if (!TASK_ID.test(id)) return unknown('the id is no task id');
      const status = tracker.states[state];
      const answer = await call('PUT', `/task/${id}`, { status });
      if (!answer.ok) return answer;
      if (answer.value.status === 200) return { ok: true, value: null };
      // The list does not know the status, which only a person can mend.
      if (answer.value.status === 400) return { ok: false, reason: 'tracker-state-refused', detail: `status "${status}": HTTP 400` };
      return unknown(`HTTP ${answer.value.status}`);
    },

    async postComment(id, text) {
      const lastLine = (body: string): string | undefined => body.trimEnd().split(/\r?\n/).at(-1);
      const marker = lastLine(text);
      let query: string | null = '';
      for (let count = 0; query !== null && count < COMMENT_PAGE_LIMIT; count += 1) {
        const page: Awaited<ReturnType<typeof commentPage>> = await commentPage(id, query);
        if (!page.ok) return page;
        if (page.value.comments.some((comment) => comment.fromSelf && lastLine(comment.body) === marker)) return { ok: true, value: null };
        query = page.value.older;
      }
      const answer = await call('POST', `/task/${id}/comment`, { comment_markdown: text, notify_all: false });
      if (!answer.ok) return answer;
      return answer.value.status === 200 ? { ok: true, value: null } : unknown(`HTTP ${answer.value.status}`);
    },
  };
}
