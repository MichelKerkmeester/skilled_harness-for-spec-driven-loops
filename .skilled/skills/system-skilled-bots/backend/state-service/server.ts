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

import { randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { dirname } from 'node:path';

import type { IncomingMessage, Server, ServerResponse } from 'node:http';

import { SHARED_LEASE_TERM_MS } from '../lib/shared-lease.js';

export { SHARED_LEASE_TERM_MS };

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

/** The request a ready run carries to the bridge that claims it. */
export type ReadyRunRequest =
  | { kind: 'manual' }
  | { kind: 'scheduled'; scheduleIndex: number; firedAt?: string };

/** One ready run as the service stores and returns it. */
export interface ReadyRunView {
  id: string;
  identity: string;
  botId: string;
  specFolder: string | null;
  request: ReadyRunRequest;
  runOn: string;
  enqueuedAt: string;
}

/** One claim of a ready run: the run and the fenced lease that guards its report. */
export interface ReadyClaimView {
  run: ReadyRunView;
  lease: LeaseView;
  /** The highest spend a host reported for this ready run while it held the lease; 0 when none. */
  spentUsd: number;
}

/** The running service handle. */
export interface StateService {
  readonly url: string;
  readonly port: number;
  readonly host: string;
  /** Mint a one-time pairing token for a second machine; the caller prints it for the operator. */
  issuePairingToken(): string;
  start(): Promise<void>;
  close(): Promise<void>;
}

interface PairingTokenRow {
  token: string;
  used_at: number | null;
}

interface ReadyRunRow {
  id: string;
  identity: string;
  bot_id: string;
  spec_folder: string | null;
  request_json: string;
  run_on: string;
  enqueued_at: number;
  state: string;
  lease_token: number | null;
  lease_expires_at: number | null;
  spent_usd: number;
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requiredText(value: unknown, name: string, maxLength: number): string {
  if (typeof value !== 'string' || value.trim() === '' || value.length > maxLength || /[\u0000-\u001f\u007f]/.test(value)) {
    throw new RequestRefusal(400, 'invalid-request', `${name} must be a non-empty string`);
  }
  return value.trim();
}

function parseReadyRequest(value: unknown): ReadyRunRequest {
  if (!isRecord(value)) throw new RequestRefusal(400, 'invalid-request', 'request must be an object');
  if (value.kind === 'manual') return { kind: 'manual' };
  if (value.kind === 'scheduled') {
    const scheduleIndex = value.scheduleIndex;
    if (typeof scheduleIndex !== 'number' || !Number.isInteger(scheduleIndex) || scheduleIndex < 0 || scheduleIndex > 10_000) {
      throw new RequestRefusal(400, 'invalid-request', 'request.scheduleIndex must be a whole number');
    }
    if (value.firedAt === undefined || value.firedAt === null) return { kind: 'scheduled', scheduleIndex };
    if (typeof value.firedAt !== 'string' || !Number.isFinite(Date.parse(value.firedAt))) {
      throw new RequestRefusal(400, 'invalid-request', 'request.firedAt must be an ISO time');
    }
    return { kind: 'scheduled', scheduleIndex, firedAt: value.firedAt };
  }
  throw new RequestRefusal(400, 'invalid-request', 'request.kind must be manual or scheduled');
}

function readyViewFromRow(row: Pick<ReadyRunRow, 'id' | 'identity' | 'bot_id' | 'spec_folder' | 'request_json' | 'run_on' | 'enqueued_at'>): ReadyRunView {
  let request: ReadyRunRequest = { kind: 'manual' };
  try {
    request = parseReadyRequest(JSON.parse(row.request_json));
  } catch {
    // A row written by this service always parses; a damaged one reads as a manual run.
  }
  return {
    id: row.id,
    identity: row.identity,
    botId: row.bot_id,
    specFolder: row.spec_folder,
    request,
    runOn: row.run_on,
    enqueuedAt: new Date(row.enqueued_at).toISOString(),
  };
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
  const staticHostNames = new Set(credentials.map((entry) => entry.host));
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
  db.exec(`
    CREATE TABLE IF NOT EXISTS bridge_pairing_tokens (
      token TEXT PRIMARY KEY,
      created_at INTEGER NOT NULL,
      used_at INTEGER,
      used_by TEXT
    );
    CREATE TABLE IF NOT EXISTS bridge_hosts (
      host TEXT PRIMARY KEY,
      token TEXT NOT NULL,
      registered_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS ready_runs (
      id TEXT PRIMARY KEY,
      identity TEXT NOT NULL,
      bot_id TEXT NOT NULL,
      spec_folder TEXT,
      request_json TEXT NOT NULL,
      run_on TEXT NOT NULL,
      enqueued_at INTEGER NOT NULL,
      state TEXT NOT NULL,
      claimed_by TEXT,
      claimed_at INTEGER,
      claim_token INTEGER,
      report_json TEXT,
      reported_at INTEGER,
      spent_usd REAL NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS ready_runs_order ON ready_runs (state, identity, enqueued_at, id);
  `);
  const readyColumns = db.pragma('table_info(ready_runs)') as Array<{ name: string }>;
  if (!readyColumns.some((column) => column.name === 'spent_usd')) {
    db.exec('ALTER TABLE ready_runs ADD COLUMN spent_usd REAL NOT NULL DEFAULT 0');
  }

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
  const updateReadySpent = db.prepare('UPDATE ready_runs SET spent_usd = MAX(spent_usd, ?) WHERE id = ?');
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
  const selectPairing = db.prepare('SELECT token, used_at FROM bridge_pairing_tokens WHERE token = ?');
  const insertPairing = db.prepare('INSERT INTO bridge_pairing_tokens (token, created_at) VALUES (?, ?)');
  const usePairing = db.prepare('UPDATE bridge_pairing_tokens SET used_at = ?, used_by = ? WHERE token = ? AND used_at IS NULL');
  const selectBridgeHost = db.prepare('SELECT host FROM bridge_hosts WHERE host = ?');
  const selectBridgeHosts = db.prepare('SELECT host, token FROM bridge_hosts');
  const dynamicCredentials: Array<{ host: string; token: Buffer }> = (selectBridgeHosts.all() as Array<{ host: string; token: string }>).map((entry) => ({
    host: entry.host,
    token: Buffer.from(entry.token, 'utf8'),
  }));
  const insertBridgeHost = db.prepare('INSERT INTO bridge_hosts (host, token, registered_at) VALUES (?, ?, ?)');
  const insertReady = db.prepare(
    `INSERT INTO ready_runs (id, identity, bot_id, spec_folder, request_json, run_on, enqueued_at, state)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'ready')`,
  );
  const selectClaimCandidates = db.prepare(
    `SELECT r.id, r.identity, r.bot_id, r.spec_folder, r.request_json, r.run_on, r.enqueued_at, r.spent_usd,
            l.token AS lease_token, l.expires_at AS lease_expires_at
     FROM ready_runs r
     LEFT JOIN leases l ON l.lease_key = 'ready:' || r.id
     WHERE r.state = 'ready' AND r.identity = ? AND (r.run_on = 'any' OR r.run_on = ?)
     ORDER BY r.enqueued_at ASC, r.id ASC`,
  );
  const markReadyClaimed = db.prepare('UPDATE ready_runs SET claimed_by = ?, claimed_at = ?, claim_token = ? WHERE id = ?');
  const selectReadyRow = db.prepare('SELECT id, state FROM ready_runs WHERE id = ?');
  const markReadyDone = db.prepare("UPDATE ready_runs SET state = 'done', report_json = ?, reported_at = ? WHERE id = ?");

  function authenticate(header: string | string[] | undefined): string | null {
    if (typeof header !== 'string') return null;
    const match = /^Bearer\s+(\S.*)$/i.exec(header.trim());
    if (match === null) return null;
    const given = Buffer.from(match[1] as string, 'utf8');
    for (const entry of credentials) {
      if (given.length === entry.token.length && timingSafeEqual(given, entry.token)) return entry.host;
    }
    for (const entry of dynamicCredentials) {
      if (given.length === entry.token.length && timingSafeEqual(given, entry.token)) return entry.host;
    }
    return null;
  }

  function issuePairingToken(): string {
    const token = randomBytes(24).toString('hex');
    insertPairing.run(token, nowMs(options.now));
    return token;
  }

  function claimReady(identity: string, host: string, at: number, manualOnly: boolean): ReadyClaimView | null {
    return inTransaction(db, () => {
      const rows = selectClaimCandidates.all(identity, host) as ReadyRunRow[];
      for (const row of rows) {
        if (row.lease_token !== null && row.lease_expires_at !== null && row.lease_expires_at > at) continue;
        if (manualOnly && readyViewFromRow(row).request.kind !== 'manual') continue;
        const key = `ready:${row.id}`;
        const counter = selectCounter.get(key) as CounterRow | undefined;
        const next = (counter?.last_token ?? 0) + 1;
        upsertCounter.run(key, next);
        const expiresAt = at + termMs;
        upsertLease.run(key, host, next, at, expiresAt);
        markReadyClaimed.run(host, at, next, row.id);
        return {
          run: readyViewFromRow(row),
          lease: { key, host, token: next, acquiredAt: new Date(at).toISOString(), expiresAt: new Date(expiresAt).toISOString() },
          spentUsd: row.spent_usd,
        };
      }
      return null;
    });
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

  function renew(key: string, token: number, at: number, spentUsd?: number): LeaseView | null {
    return inTransaction(db, () => {
      const expiresAt = at + termMs;
      const result = renewLease.run(expiresAt, key, token, at);
      if (result.changes !== 1) return null;
      if (key.startsWith('ready:') && typeof spentUsd === 'number' && Number.isFinite(spentUsd) && spentUsd >= 0) {
        updateReadySpent.run(spentUsd, key.slice('ready:'.length));
      }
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

  const waiters = new Set<() => void>();
  let closing = false;
  function wakeWaiters(): void {
    for (const wake of [...waiters]) wake();
    waiters.clear();
  }
  function waitForChange(ms: number): Promise<void> {
    return new Promise((resolveWait) => {
      const done = (): void => {
        clearTimeout(timer);
        waiters.delete(done);
        resolveWait();
      };
      const timer = setTimeout(done, ms);
      timer.unref?.();
      waiters.add(done);
    });
  }

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    const method = req.method ?? 'GET';
    try {
      // Registration uses the one-time pairing token, so it is the one route without a host bearer.
      if (method === 'POST' && url.pathname === '/v1/pair') {
        const body = await readJsonBody(req, bodyLimit);
        const pairingToken = typeof body.pairingToken === 'string' ? body.pairingToken.trim() : '';
        if (pairingToken === '' || pairingToken.length > 256) {
          throw new RequestRefusal(400, 'invalid-request', 'pairingToken must be a non-empty string');
        }
        const hostName = typeof body.host === 'string' ? body.host.trim() : '';
        if (hostName === '' || hostName.length > 255 || /[\u0000-\u001f\u007f]/.test(hostName)) {
          throw new RequestRefusal(400, 'invalid-request', 'host must be a non-empty string');
        }
        const at = nowMs(options.now);
        const outcome = inTransaction(db, () => {
          const row = selectPairing.get(pairingToken) as PairingTokenRow | undefined;
          if (row === undefined) return { kind: 'invalid' as const };
          if (row.used_at !== null) return { kind: 'used' as const };
          if (staticHostNames.has(hostName) || selectBridgeHost.get(hostName) !== undefined) return { kind: 'taken' as const };
          const token = randomBytes(24).toString('hex');
          const used = usePairing.run(at, hostName, pairingToken);
          if (used.changes !== 1) return { kind: 'used' as const };
          insertBridgeHost.run(hostName, token, at);
          dynamicCredentials.push({ host: hostName, token: Buffer.from(token, 'utf8') });
          return { kind: 'paired' as const, token };
        });
        if (outcome.kind === 'invalid') sendJson(res, 401, { ok: false, error: 'pairing-token-invalid' });
        else if (outcome.kind === 'used') sendJson(res, 409, { ok: false, error: 'pairing-token-used' });
        else if (outcome.kind === 'taken') sendJson(res, 409, { ok: false, error: 'host-taken' });
        else sendJson(res, 200, { ok: true, host: hostName, token: outcome.token });
        return;
      }
      const host = authenticate(req.headers.authorization);
      if (host === null) {
        req.resume();
        sendJson(res, 401, { ok: false, error: 'unauthorized' });
        return;
      }
      if (method === 'POST' && url.pathname === '/v1/pairing-token') {
        req.resume();
        // Only a static operator host may mint pairing tokens; a paired bridge machine cannot enroll another host.
        if (!staticHostNames.has(host)) {
          sendJson(res, 403, { ok: false, error: 'forbidden', detail: 'pairing tokens are issued only to static operator hosts' });
          return;
        }
        sendJson(res, 200, { ok: true, pairingToken: issuePairingToken() });
        return;
      }
      if (method === 'POST' && url.pathname === '/v1/ready') {
        const body = await readJsonBody(req, bodyLimit);
        const identity = requiredText(body.identity, 'identity', 512);
        const botId = requiredText(body.botId, 'botId', 200);
        if (body.specFolder !== undefined && body.specFolder !== null && (typeof body.specFolder !== 'string' || body.specFolder.length > PATH_MAX_LENGTH)) {
          throw new RequestRefusal(400, 'invalid-request', 'specFolder must be a string or null');
        }
        const specFolder = typeof body.specFolder === 'string' && body.specFolder.trim() !== '' ? body.specFolder.trim() : null;
        const request = parseReadyRequest(body.request);
        const runOn = requiredText(body.runOn, 'runOn', 255);
        const at = nowMs(options.now);
        const id = `rr-${randomBytes(12).toString('hex')}`;
        insertReady.run(id, identity, botId, specFolder, JSON.stringify(request), runOn, at);
        wakeWaiters();
        sendJson(res, 200, {
          ok: true,
          ready: {
            id,
            identity,
            botId,
            specFolder,
            request,
            runOn,
            enqueuedAt: new Date(at).toISOString(),
          } satisfies ReadyRunView,
        });
        return;
      }
      if (method === 'POST' && url.pathname === '/v1/ready/claim') {
        const body = await readJsonBody(req, bodyLimit);
        const identity = requiredText(body.identity, 'identity', 512);
        const waitMs = body.waitMs === undefined ? 0 : body.waitMs;
        if (typeof waitMs !== 'number' || !Number.isInteger(waitMs) || waitMs < 0 || waitMs > 30_000) {
          throw new RequestRefusal(400, 'invalid-request', 'waitMs must be a whole number from 0 to 30000');
        }
        const manualOnly = body.manualOnly === undefined ? false : body.manualOnly;
        if (typeof manualOnly !== 'boolean') {
          throw new RequestRefusal(400, 'invalid-request', 'manualOnly must be true or false');
        }
        const deadline = Date.now() + waitMs;
        for (;;) {
          const claim = claimReady(identity, host, nowMs(options.now), manualOnly);
          if (claim !== null) {
            sendJson(res, 200, { ok: true, claim });
            return;
          }
          const remaining = deadline - Date.now();
          if (remaining <= 0 || closing) {
            sendJson(res, 200, { ok: true, claim: null });
            return;
          }
          await waitForChange(Math.min(remaining, 250));
        }
      }
      if (method === 'POST' && url.pathname === '/v1/ready/report') {
        const body = await readJsonBody(req, bodyLimit);
        const key = requiredKey(body);
        const token = requiredToken(body);
        const runId = requiredText(body.runId, 'runId', 512);
        if (!Object.prototype.hasOwnProperty.call(body, 'record') || body.record === undefined) {
          throw new RequestRefusal(400, 'invalid-request', 'record is required');
        }
        const encoded = JSON.stringify(body.record);
        if (encoded === undefined) throw new RequestRefusal(400, 'invalid-request', 'record must be JSON');
        const at = nowMs(options.now);
        const id = key.startsWith('ready:') ? key.slice('ready:'.length) : '';
        const outcome = inTransaction(db, () => {
          const ready = selectReadyRow.get(id) as { id: string; state: string } | undefined;
          if (ready === undefined) return { kind: 'invalid' as const };
          const lease = selectLease.get(key) as LeaseRow | undefined;
          if (lease === undefined || lease.token !== token || lease.expires_at <= at) return { kind: 'fenced' as const };
          const path = `records/${runId}.json`;
          upsertWrite.run(key, path, token, encoded, at);
          markReadyDone.run(encoded, at, id);
          return { kind: 'stored' as const, path };
        });
        if (outcome.kind === 'invalid') sendJson(res, 404, { ok: false, error: 'ready-run-unknown' });
        else if (outcome.kind === 'fenced') sendJson(res, 409, { ok: false, error: 'lease-fenced' });
        else sendJson(res, 200, { ok: true, path: outcome.path, token });
        return;
      }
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
        const spentUsd = typeof body.spentUsd === 'number' ? body.spentUsd : undefined;
        const lease = renew(key, token, nowMs(options.now), spentUsd);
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
    closing = true;
    wakeWaiters();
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
    issuePairingToken,
    start,
    close,
  };
}
