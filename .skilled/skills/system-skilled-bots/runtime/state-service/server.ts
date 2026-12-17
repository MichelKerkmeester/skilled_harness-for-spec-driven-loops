// ───────────────────────────────────────────────────────────────────
// MODULE: Shared State Service
// ───────────────────────────────────────────────────────────────────
//
// A small HTTP service over one SQLite file that holds bot run leases by
// compare-and-swap and fences every run state write with a monotonically
// increasing token. Acquire, renew, release and each fenced write run in one
// SQLite transaction on the service clock, so two hosts can never both hold
// a lease and a lapsed holder's write is refused. Bearer tokens identify the
// host on every request; the host name always comes from the token, never
// from the request body.

import { timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { dirname } from 'node:path';

import type { IncomingMessage, Server, ServerResponse } from 'node:http';

const requireCjs = createRequire(import.meta.url);

interface SqliteRunResult {
  readonly changes: number;
  readonly lastInsertRowid: number | bigint;
}

interface SqliteStatement {
  get(...params: unknown[]): unknown;
  all(...params: unknown[]): unknown[];
  run(...params: unknown[]): SqliteRunResult;
}

interface SqliteDatabase {
  pragma(source: string): unknown;
  prepare(source: string): SqliteStatement;
  exec(source: string): unknown;
  close(): unknown;
}

type SqliteDatabaseCtor = new (filename: string, options?: { readonly?: boolean; fileMustExist?: boolean; timeout?: number }) => SqliteDatabase;

const Database = requireCjs('better-sqlite3') as SqliteDatabaseCtor;

/** The lease term every acquire and renew grants, in milliseconds. */
export const SHARED_LEASE_TERM_MS = 90_000;

const DEFAULT_HOST = '127.0.0.1';
const DEFAULT_BODY_LIMIT_BYTES = 1_048_576;
const BUSY_TIMEOUT_MS = 5_000;
const KEY_MAX_LENGTH = 1024;
const PATH_MAX_LENGTH = 512;

/** How the service is configured. */
export interface StateServiceOptions {
  /** The SQLite file that holds leases, fence counters and run state writes. */
  databasePath: string;
  /** Each registered host name and its bearer token. */
  hosts: Record<string, string>;
  /** The address to bind; loopback unless the operator names a tunnel address. */
  host?: string;
  /** The port to bind; 0 picks a free port. */
  port?: number;
  /** The lease term; the default is 90 seconds. */
  termMs?: number;
  /** The service clock; tests substitute a fake one. */
  now?: () => number | Date;
  /** The largest accepted request body. */
  bodyLimitBytes?: number;
}

/** A lease as the service returns it. */
export interface LeaseView {
  key: string;
  host: string;
  token: number;
  acquiredAt: string;
  expiresAt: string;
}

/** A run state write stored behind the fence check. */
export interface StateWriteView {
  path: string;
  token: number;
  value: unknown;
  writtenAt: string;
}

/** The running service handle. */
export interface StateService {
  readonly url: string;
  readonly port: number;
  readonly host: string;
  start(): Promise<void>;
  close(): Promise<void>;
}

interface LeaseRow {
  lease_key: string;
  holder_host: string;
  token: number;
  acquired_at: number;
  expires_at: number;
}

interface CounterRow {
  last_token: number;
}

interface WriteRow {
  path: string;
  token: number;
  value: string;
  written_at: number;
}

class RequestRefusal extends Error {
  readonly status: number;
  readonly code: string;
  readonly detail: string | undefined;

  constructor(status: number, code: string, detail?: string) {
    super(code);
    this.status = status;
    this.code = code;
    this.detail = detail;
  }
}

function nowMs(clock: (() => number | Date) | undefined): number {
  const value = clock === undefined ? Date.now() : clock();
  return typeof value === 'number' ? value : value.getTime();
}

function toLeaseView(row: LeaseRow): LeaseView {
  return {
    key: row.lease_key,
    host: row.holder_host,
    token: row.token,
    acquiredAt: new Date(row.acquired_at).toISOString(),
    expiresAt: new Date(row.expires_at).toISOString(),
  };
}

function inTransaction<T>(db: SqliteDatabase, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const value = fn();
    db.exec('COMMIT');
    return value;
  } catch (error: unknown) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // The transaction already ended; the original failure is the one to report.
    }
    throw error;
  }
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  if (res.headersSent) return;
  const body = JSON.stringify(payload);
  res.writeHead(status, { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body), 'cache-control': 'no-store' });
  res.end(body);
}

async function readJsonBody(req: IncomingMessage, limitBytes: number): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buffer = typeof chunk === 'string' ? Buffer.from(chunk) : (chunk as Buffer);
    total += buffer.length;
    if (total > limitBytes) throw new RequestRefusal(413, 'invalid-request', 'request body too large');
    chunks.push(buffer);
  }
  const text = Buffer.concat(chunks).toString('utf8');
  if (text.trim() === '') return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new RequestRefusal(400, 'invalid-request', 'body is not valid JSON');
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new RequestRefusal(400, 'invalid-request', 'body must be a JSON object');
  }
  return parsed as Record<string, unknown>;
}

function requiredKey(body: Record<string, unknown>): string {
  const key = body.key;
  if (typeof key !== 'string' || key.trim() === '' || key.length > KEY_MAX_LENGTH) {
    throw new RequestRefusal(400, 'invalid-request', 'key must be a non-empty string');
  }
  return key;
}

function requiredToken(body: Record<string, unknown>): number {
  const token = body.token;
  if (typeof token !== 'number' || !Number.isInteger(token) || token < 1) {
    throw new RequestRefusal(400, 'invalid-request', 'token must be a positive integer');
  }
  return token;
}

function requiredPath(body: Record<string, unknown>): string {
  const path = body.path;
  if (typeof path !== 'string' || path.trim() === '' || path.length > PATH_MAX_LENGTH) {
    throw new RequestRefusal(400, 'invalid-request', 'path must be a non-empty string');
  }
  return path;
}

/**
 * Create a state service over one SQLite file. The database opens at once and
 * the HTTP server starts only when `start()` is called, so a test can pick a
 * free loopback port and read the actual URL after start.
 */
export function createStateService(options: StateServiceOptions): StateService {
  if (options.databasePath.trim() === '') throw new Error('state-service-database-invalid');
  const credentials: Array<{ host: string; token: Buffer }> = Object.entries(options.hosts ?? {}).map(([host, token]) => {
    if (host.trim() === '' || typeof token !== 'string' || token === '') throw new Error('state-service-host-invalid');
    return { host, token: Buffer.from(token, 'utf8') };
  });
  const termMs = options.termMs ?? SHARED_LEASE_TERM_MS;
  if (!Number.isFinite(termMs) || termMs <= 0) throw new Error('state-service-term-invalid');
  const bodyLimit = options.bodyLimitBytes ?? DEFAULT_BODY_LIMIT_BYTES;
  const bindHost = options.host ?? DEFAULT_HOST;
  const requestedPort = options.port ?? 0;

  mkdirSync(dirname(options.databasePath), { recursive: true });
  const db = new Database(options.databasePath);
  db.pragma(`busy_timeout = ${BUSY_TIMEOUT_MS}`);
  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = FULL');
  db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));

  const selectLease = db.prepare('SELECT lease_key, holder_host, token, acquired_at, expires_at FROM leases WHERE lease_key = ?');
  const upsertLease = db.prepare(
    `INSERT INTO leases (lease_key, holder_host, token, acquired_at, expires_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(lease_key) DO UPDATE SET
       holder_host = excluded.holder_host,
       token = excluded.token,
       acquired_at = excluded.acquired_at,
       expires_at = excluded.expires_at`,
  );
  const selectCounter = db.prepare('SELECT last_token FROM fence_counters WHERE lease_key = ?');
  const upsertCounter = db.prepare(
    `INSERT INTO fence_counters (lease_key, last_token)
     VALUES (?, ?)
     ON CONFLICT(lease_key) DO UPDATE SET last_token = excluded.last_token`,
  );
  const renewLease = db.prepare('UPDATE leases SET expires_at = ? WHERE lease_key = ? AND token = ? AND expires_at > ?');
  const deleteLease = db.prepare('DELETE FROM leases WHERE lease_key = ? AND token = ?');
  const selectWrite = db.prepare('SELECT path, token, value, written_at FROM run_state_writes WHERE lease_key = ? AND path = ?');
  const upsertWrite = db.prepare(
    `INSERT INTO run_state_writes (lease_key, path, token, value, written_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(lease_key, path) DO UPDATE SET
       token = excluded.token,
       value = excluded.value,
       written_at = excluded.written_at`,
  );

  function authenticate(header: string | string[] | undefined): string | null {
    if (typeof header !== 'string') return null;
    const match = /^Bearer\s+(.+)$/i.exec(header.trim());
    if (match === null) return null;
    const given = Buffer.from(match[1] as string, 'utf8');
    for (const entry of credentials) {
      if (given.length === entry.token.length && timingSafeEqual(given, entry.token)) return entry.host;
    }
    return null;
  }

  function acquire(key: string, host: string, at: number): { lease: LeaseView } | { held: string } {
    return inTransaction(db, () => {
      const existing = selectLease.get(key) as LeaseRow | undefined;
      if (existing !== undefined && existing.expires_at > at) return { held: existing.holder_host };
      const counter = selectCounter.get(key) as CounterRow | undefined;
      const next = (counter?.last_token ?? 0) + 1;
      upsertCounter.run(key, next);
      const expiresAt = at + termMs;
      upsertLease.run(key, host, next, at, expiresAt);
      return {
        lease: {
          key,
          host,
          token: next,
          acquiredAt: new Date(at).toISOString(),
          expiresAt: new Date(expiresAt).toISOString(),
        },
      };
    });
  }

  function renew(key: string, token: number, at: number): LeaseView | null {
    return inTransaction(db, () => {
      const expiresAt = at + termMs;
      const result = renewLease.run(expiresAt, key, token, at);
      if (result.changes !== 1) return null;
      const row = selectLease.get(key) as LeaseRow | undefined;
      return row === undefined ? null : toLeaseView(row);
    });
  }

  function release(key: string, token: number): { kind: 'released'; released: boolean } | { kind: 'fenced' } {
    return inTransaction(db, () => {
      const row = selectLease.get(key) as LeaseRow | undefined;
      if (row === undefined) return { kind: 'released', released: false };
      if (row.token !== token) return { kind: 'fenced' };
      const result = deleteLease.run(key, token);
      return { kind: 'released', released: result.changes === 1 };
    });
  }

  function writeState(key: string, token: number, path: string, valueJson: string, at: number): boolean {
    return inTransaction(db, () => {
      const row = selectLease.get(key) as LeaseRow | undefined;
      if (row === undefined || row.token !== token || row.expires_at <= at) return false;
      upsertWrite.run(key, path, token, valueJson, at);
      return true;
    });
  }

  function readLeaseView(key: string): LeaseView | null {
    const row = selectLease.get(key) as LeaseRow | undefined;
    return row === undefined ? null : toLeaseView(row);
  }

  function readWriteView(key: string, path: string): StateWriteView | null {
    const row = selectWrite.get(key, path) as WriteRow | undefined;
    if (row === undefined) return null;
    let value: unknown = row.value;
    try {
      value = JSON.parse(row.value);
    } catch {
      // A row written by this service always parses; a damaged one reads as its stored text.
    }
    return { path: row.path, token: row.token, value, writtenAt: new Date(row.written_at).toISOString() };
  }

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    const host = authenticate(req.headers.authorization);
    if (host === null) {
      req.resume();
      sendJson(res, 401, { ok: false, error: 'unauthorized' });
      return;
    }
    const method = req.method ?? 'GET';
    try {
      if (method === 'POST' && url.pathname === '/v1/acquire') {
        const body = await readJsonBody(req, bodyLimit);
        const key = requiredKey(body);
        const at = nowMs(options.now);
        const outcome = acquire(key, host, at);
        if ('held' in outcome) {
          sendJson(res, 409, { ok: false, error: 'lease-held', holder: outcome.held });
        } else {
          sendJson(res, 200, { ok: true, lease: outcome.lease });
        }
        return;
      }
      if (method === 'POST' && url.pathname === '/v1/renew') {
        const body = await readJsonBody(req, bodyLimit);
        const key = requiredKey(body);
        const token = requiredToken(body);
        const lease = renew(key, token, nowMs(options.now));
        if (lease === null) sendJson(res, 409, { ok: false, error: 'lease-fenced' });
        else sendJson(res, 200, { ok: true, lease });
        return;
      }
      if (method === 'POST' && url.pathname === '/v1/release') {
        const body = await readJsonBody(req, bodyLimit);
        const key = requiredKey(body);
        const token = requiredToken(body);
        const outcome = release(key, token);
        if (outcome.kind === 'fenced') sendJson(res, 409, { ok: false, error: 'lease-fenced' });
        else sendJson(res, 200, { ok: true, released: outcome.released });
        return;
      }
      if (method === 'POST' && url.pathname === '/v1/write') {
        const body = await readJsonBody(req, bodyLimit);
        const key = requiredKey(body);
        const token = requiredToken(body);
        const path = requiredPath(body);
        if (!Object.prototype.hasOwnProperty.call(body, 'value') || body.value === undefined) {
          throw new RequestRefusal(400, 'invalid-request', 'value is required');
        }
        const encoded = JSON.stringify(body.value);
        if (encoded === undefined) throw new RequestRefusal(400, 'invalid-request', 'value must be JSON');
        const accepted = writeState(key, token, path, encoded, nowMs(options.now));
        if (!accepted) sendJson(res, 409, { ok: false, error: 'lease-fenced' });
        else sendJson(res, 200, { ok: true, path, token });
        return;
      }
      if (method === 'GET' && url.pathname === '/v1/lease') {
        const key = url.searchParams.get('key');
        if (key === null || key.trim() === '' || key.length > KEY_MAX_LENGTH) {
          throw new RequestRefusal(400, 'invalid-request', 'key must be a non-empty string');
        }
        sendJson(res, 200, { ok: true, lease: readLeaseView(key) });
        return;
      }
      if (method === 'GET' && url.pathname === '/v1/state') {
        const key = url.searchParams.get('key');
        const path = url.searchParams.get('path');
        if (key === null || key.trim() === '' || key.length > KEY_MAX_LENGTH) {
          throw new RequestRefusal(400, 'invalid-request', 'key must be a non-empty string');
        }
        if (path === null || path.trim() === '' || path.length > PATH_MAX_LENGTH) {
          throw new RequestRefusal(400, 'invalid-request', 'path must be a non-empty string');
        }
        sendJson(res, 200, { ok: true, write: readWriteView(key, path) });
        return;
      }
      sendJson(res, 404, { ok: false, error: 'not-found' });
    } catch (error: unknown) {
      if (error instanceof RequestRefusal) {
        sendJson(res, error.status, {
          ok: false,
          error: error.code,
          ...(error.detail !== undefined ? { detail: error.detail } : {}),
        });
      } else {
        sendJson(res, 500, { ok: false, error: 'internal-error' });
      }
    }
  }

  const server: Server = createServer((req, res) => {
    void handle(req, res).catch(() => {
      sendJson(res, 500, { ok: false, error: 'internal-error' });
    });
  });

  let running = false;
  let closed = false;
  let actualPort = requestedPort;

  const start = (): Promise<void> => {
    if (running) return Promise.resolve();
    return new Promise<void>((resolve, reject) => {
      const onError = (error: Error): void => {
        server.off('listening', onListening);
        reject(error);
      };
      const onListening = (): void => {
        server.off('error', onError);
        running = true;
        const address = server.address();
        if (typeof address === 'object' && address !== null) actualPort = address.port;
        resolve();
      };
      server.once('error', onError);
      server.once('listening', onListening);
      server.listen(requestedPort, bindHost);
    });
  };

  const close = (): Promise<void> => {
    if (closed) return Promise.resolve();
    closed = true;
    return new Promise<void>((resolve) => {
      const finish = (): void => {
        try {
          db.close();
        } catch {
          // A close after a failed startup has nothing left to release.
        }
        resolve();
      };
      if (!running) {
        finish();
        return;
      }
      server.close(() => finish());
      const withConnections = server as Server & { closeAllConnections?: () => void };
      withConnections.closeAllConnections?.();
    });
  };

  return {
    get url(): string {
      return `http://${bindHost}:${actualPort}`;
    },
    get port(): number {
      return actualPort;
    },
    get host(): string {
      return bindHost;
    },
    start,
    close,
  };
}
