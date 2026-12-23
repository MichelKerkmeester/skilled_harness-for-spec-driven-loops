// ───────────────────────────────────────────────────────────────────
// MODULE: Fake ClickUp API
// ───────────────────────────────────────────────────────────────────
//
// A loopback stand-in for the ClickUp calls the factory makes: the tasks of a
// list by state, tag and page, one task, its comments, a status write, a new
// comment, a new attachment and the user of the token. It keeps what was written, records every request
// and fails on request, so a test can read what was sent and play a refused or
// throttled call. It serves the `/api/v2` paths of the real API only, so a
// wrong path reads as a 404. No test reaches ClickUp and no real token is used.

import { createServer } from 'node:http';

import type { IncomingMessage, Server, ServerResponse } from 'node:http';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The path every call starts with, as in the real API's base address. */
const API_PREFIX = '/api/v2';
const TASK_PAGE_SIZE = 100;
const COMMENT_PAGE_SIZE = 25;
/** The first time a fake task or comment gets. Each later one gets the next second. */
const FIRST_DATE_MS = Date.UTC(2026, 11, 22, 10);

/** The user the token belongs to unless a test names another. */
export const FAKE_CLICKUP_SELF_ID = 9000;

/** A task the fake holds. A test may change its fields to play a ticket that moved. */
export interface FakeClickupTask {
  id: string;
  listId: string;
  name: string;
  /** The description, sent as markdown when a call asks for it. Null is a task without one. */
  markdown: string | null;
  status: string;
  creatorId: number;
  dateUpdated: number;
  tags: string[];
}

/** A file on a task. */
export interface FakeClickupAttachment {
  taskId: string;
  title: string;
  bytes: Uint8Array;
}

/** A comment on a task. */
export interface FakeClickupComment {
  taskId: string;
  id: string;
  /** The text as it was written. One sent as markdown is read back rendered, as plain text. */
  text: string;
  isMarkdown: boolean;
  userId: number;
  date: number;
}

/** One request the fake received, with its JSON body when it had one. */
export interface FakeClickupRequest {
  method: string;
  /** The path as it was sent, without the query. */
  path: string;
  query: URLSearchParams;
  authorization: string | null;
  body: unknown;
}

/** A planned failure. It is used up by the calls that match it. */
export interface FakeClickupFailure {
  status: number;
  method?: string;
  /** Matched against the whole path, `/api/v2` included. */
  path?: RegExp;
  /** Added to the answer. A 429 has the rate limit headers without them, with a reset that is due. */
  headers?: Record<string, string>;
  /** How many matching calls fail, one when absent. */
  times?: number;
}

/** What the fake answers as. */
export interface FakeClickupOptions {
  /** The only value of the Authorization header that is accepted. */
  token: string;
  selfId?: number;
  /** Tasks on one page, so a test needs no hundred tasks for a second page. */
  pageSize?: number;
  /** The status names the list knows. A write of another one is refused. Any is taken when absent. */
  statuses?: string[];
}

/** A task as a test adds it. */
export type NewFakeClickupTask = Pick<FakeClickupTask, 'id' | 'listId' | 'status'> & Partial<FakeClickupTask>;

/** A running fake, its base address and what it holds and saw. */
export interface FakeClickup {
  /** The base address with the `/api/v2` path, in the form of the real one. */
  apiBase: string;
  selfId: number;
  requests: FakeClickupRequest[];
  tasks: FakeClickupTask[];
  comments: FakeClickupComment[];
  attachments: FakeClickupAttachment[];
  /** Planned failures, which a test may add to at any time. */
  failures: FakeClickupFailure[];
  addTask(task: NewFakeClickupTask): FakeClickupTask;
  /** Add a comment as a person wrote it, by default as the token's own user. */
  addComment(taskId: string, text: string, userId?: number): FakeClickupComment;
  close(): Promise<void>;
}

// ───────────────────────────────────────────────────────────────────
// 2. HELPERS
// ───────────────────────────────────────────────────────────────────

function send(response: ServerResponse, status: number, body: unknown, headers: Record<string, string> = {}): void {
  response.writeHead(status, { 'Content-Type': 'application/json', ...headers });
  response.end(JSON.stringify(body));
}

async function readBody(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  const bytes = Buffer.concat(chunks);
  const type = request.headers['content-type'] ?? '';
  if (/^multipart\/form-data\b/i.test(type)) return new Response(bytes, { headers: { 'Content-Type': type } }).formData();
  const text = bytes.toString('utf8');
  if (text === '') return null;
  // Without the JSON type the real API sees no fields, so the text stays a text here.
  if (!/^application\/json\b/i.test(type)) return text;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Markdown as ClickUp shows it in its plain text fields, without quote marks, headings, bold and
 * code marks. A caller that needs the markdown back has to ask for the field that holds it.
 */
const renderedText = (markdown: string): string => markdown.replace(/^(?:> ?|#+ )+/gm, '').replace(/[*`]/g, '');

const rateLimitHeaders = (): Record<string, string> => ({
  'X-RateLimit-Limit': '100',
  'X-RateLimit-Remaining': '0',
  'X-RateLimit-Reset': String(Math.floor(Date.now() / 1000)),
});

/** ClickUp takes status names without regard to case. */
const sameStatus = (left: string, right: string): boolean => left.toLowerCase() === right.toLowerCase();

function takeFailure(failures: FakeClickupFailure[], method: string, path: string): FakeClickupFailure | null {
  const at = failures.findIndex((failure) => (failure.method ?? method) === method && (failure.path?.test(path) ?? true));
  if (at === -1) return null;
  const failure = failures[at];
  failure.times = (failure.times ?? 1) - 1;
  if (failure.times <= 0) failures.splice(at, 1);
  return failure;
}

function taskBody(task: FakeClickupTask, withMarkdown: boolean): Record<string, unknown> {
  return {
    id: task.id,
    name: task.name,
    description: renderedText(task.markdown ?? ''),
    ...(withMarkdown ? { markdown_description: task.markdown ?? '' } : {}),
    status: { status: task.status },
    creator: { id: task.creatorId, username: `user-${task.creatorId}` },
    url: `https://app.clickup.com/t/${task.id}`,
    date_updated: String(task.dateUpdated),
    list: { id: task.listId },
    tags: task.tags.map((name) => ({ name })),
  };
}

function commentBody(comment: FakeClickupComment): Record<string, unknown> {
  return {
    id: comment.id,
    // Rich text ends its last line, so the plain text of it closes on a line end.
    comment_text: comment.isMarkdown ? `${renderedText(comment.text)}\n` : comment.text,
    user: { id: comment.userId, username: `user-${comment.userId}` },
    date: String(comment.date),
  };
}

// ───────────────────────────────────────────────────────────────────
// 3. SERVER
// ───────────────────────────────────────────────────────────────────

/** Start a fake on a free loopback port. */
export async function startFakeClickup(options: FakeClickupOptions): Promise<FakeClickup> {
  const selfId = options.selfId ?? FAKE_CLICKUP_SELF_ID;
  const pageSize = options.pageSize ?? TASK_PAGE_SIZE;
  const requests: FakeClickupRequest[] = [];
  const tasks: FakeClickupTask[] = [];
  const comments: FakeClickupComment[] = [];
  const attachments: FakeClickupAttachment[] = [];
  const failures: FakeClickupFailure[] = [];
  let ticks = 0;
  const nextDate = (): number => FIRST_DATE_MS + 1000 * ticks++;

  const addComment = (taskId: string, text: string, userId: number = selfId, isMarkdown = false): FakeClickupComment => {
    const comment = { taskId, id: `comment-${comments.length + 1}`, text, isMarkdown, userId, date: nextDate() };
    comments.push(comment);
    return comment;
  };

  const listTasks = (listId: string, query: URLSearchParams): Record<string, unknown> => {
    const wanted = query.getAll('statuses[]');
    const tags = query.getAll('tags[]');
    const found = tasks.filter((task) => task.listId === listId
      && (tags.length === 0 || task.tags.some((tag) => tags.includes(tag)))
      && (wanted.length === 0 || wanted.some((status) => sameStatus(status, task.status))));
    if (query.get('order_by') === 'updated') found.sort((left, right) => right.dateUpdated - left.dateUpdated);
    if (query.get('reverse') === 'true') found.reverse();
    const page = Number(query.get('page') ?? 0);
    const withMarkdown = query.get('include_markdown_description') === 'true';
    return {
      tasks: found.slice(page * pageSize, (page + 1) * pageSize).map((task) => taskBody(task, withMarkdown)),
      last_page: (page + 1) * pageSize >= found.length,
    };
  };

  const answer = async (response: ServerResponse, entry: FakeClickupRequest): Promise<void> => {
    const route = entry.path.startsWith(`${API_PREFIX}/`) ? entry.path.slice(API_PREFIX.length) : '';
    const fields = (typeof entry.body === 'object' && entry.body !== null ? entry.body : {}) as Record<string, unknown>;

    if (entry.method === 'GET' && route === '/user') return send(response, 200, { user: { id: selfId, username: `user-${selfId}` } });

    const list = /^\/list\/([^/]+)\/task$/.exec(route);
    if (entry.method === 'GET' && list !== null) return send(response, 200, listTasks(decodeURIComponent(list[1]), entry.query));

    const onTask = /^\/task\/([^/]+)(\/comment|\/attachment)?$/.exec(route);
    const task = onTask === null ? undefined : tasks.find((known) => known.id === decodeURIComponent(onTask[1]));
    if (onTask === null || task === undefined) return send(response, 404, { err: 'Not found', ECODE: 'ITEM_013' });
    const ofComments = onTask[2] === '/comment';

    if (onTask[2] === '/attachment') {
      const file = entry.body instanceof FormData ? entry.body.get('attachment') : null;
      if (entry.method !== 'POST' || !(file instanceof File)) return send(response, 400, { err: 'No file', ECODE: 'GBUSED_005' });
      attachments.push({ taskId: task.id, title: file.name, bytes: new Uint8Array(await file.arrayBuffer()) });
      return send(response, 200, { id: `attachment-${attachments.length}`, title: file.name });
    }

    if (ofComments && entry.method === 'GET') {
      // Newest first, the first page only: the factory never asks for an older one.
      const newest = comments.filter((comment) => comment.taskId === task.id).reverse().slice(0, COMMENT_PAGE_SIZE);
      return send(response, 200, { comments: newest.map(commentBody) });
    }
    if (ofComments && entry.method === 'POST') {
      if (typeof fields.notify_all !== 'boolean' || (fields.comment_markdown !== undefined && fields.comment_text !== undefined)) {
        return send(response, 400, { err: 'Comment fields invalid', ECODE: 'INPUT_005' });
      }
      const text = fields.comment_markdown ?? fields.comment_text;
      if (typeof text !== 'string' || text === '') return send(response, 400, { err: 'Comment is empty', ECODE: 'INPUT_005' });
      const added = addComment(task.id, text, selfId, fields.comment_markdown !== undefined);
      return send(response, 200, { id: added.id, date: added.date });
    }
    if (!ofComments && entry.method === 'GET') {
      const files = attachments.filter((file) => file.taskId === task.id).map(({ title }) => ({ title }));
      return send(response, 200, { ...taskBody(task, entry.query.get('include_markdown_description') === 'true'), attachments: files });
    }
    if (!ofComments && entry.method === 'PUT') {
      const status = fields.status;
      if (status !== undefined) {
        // The list's own spelling is kept, so a caller that compares names by case is found out.
        const known = options.statuses === undefined ? status : options.statuses.find((name) => typeof status === 'string' && sameStatus(name, status));
        if (typeof known !== 'string') return send(response, 400, { err: 'Status not found', ECODE: 'CRTSK_001' });
        task.status = known;
        task.dateUpdated = nextDate();
      }
      return send(response, 200, taskBody(task, false));
    }
    return send(response, 404, { err: 'Route not found', ECODE: 'APP_001' });
  };

  const server: Server = createServer((request, response) => {
    void (async () => {
      const url = new URL(request.url ?? '/', 'http://fake');
      const entry: FakeClickupRequest = {
        method: request.method ?? '',
        path: url.pathname,
        query: url.searchParams,
        authorization: typeof request.headers.authorization === 'string' ? request.headers.authorization : null,
        body: await readBody(request),
      };
      requests.push(entry);

      const failure = takeFailure(failures, entry.method, entry.path);
      if (failure !== null) {
        const headers = { ...(failure.status === 429 ? rateLimitHeaders() : {}), ...failure.headers };
        return send(response, failure.status, { err: 'Planned failure', ECODE: 'FAKE' }, headers);
      }
      if (entry.authorization !== options.token) return send(response, 401, { err: 'Token invalid', ECODE: 'OAUTH_025' });
      return await answer(response, entry);
    })().catch(() => send(response, 500, { err: 'Fake failed', ECODE: 'FAKE' }));
  });

  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const address = server.address();
  if (address === null || typeof address === 'string') throw new Error('the fake has no port');

  return {
    apiBase: `http://127.0.0.1:${address.port}${API_PREFIX}`,
    selfId,
    requests,
    tasks,
    comments,
    attachments,
    failures,
    addTask: (task) => {
      const added: FakeClickupTask = { name: `Task ${task.id}`, markdown: null, creatorId: 1001, dateUpdated: nextDate(), tags: [], ...task };
      tasks.push(added);
      return added;
    },
    addComment: (taskId, text, userId) => addComment(taskId, text, userId),
    close: () => new Promise<void>((done) => {
      server.closeAllConnections();
      server.close(() => done());
    }),
  };
}
