// ───────────────────────────────────────────────────────────────────
// MODULE: Shared Lease Client
// ───────────────────────────────────────────────────────────────────
//
// The runner's client of the optional shared state service. It acquires,
// renews and releases a bot's lease over HTTP with this host's bearer token,
// carries the fence token on every run state write, and maps a refused write
// to `lease-fenced` and an unreachable service to `state-service-unavailable`.
// The renewal timer extends a live lease and stops once the service refuses
// the token, so a lost holder sees one message and no further renewals.

import type { Result } from './repo-config.js';

/** The lease term every acquire and renew grants, in milliseconds. */
export const SHARED_LEASE_TERM_MS = 90_000;

const DEFAULT_INTERVAL_MS = 15_000;
const DEFAULT_REQUEST_TIMEOUT_MS = 5_000;

/** How the client reaches the service as one host. */
export interface SharedLeaseClientOptions {
  /** The base URL of the state service. */
  url: string;
  /** This host's name, registered in the service's host table. */
  host: string;
  /** This host's own bearer token. */
  token: string;
  /** Replaces the global fetch in tests. */
  fetchImpl?: typeof fetch;
  /** How long one request may wait before the service counts as unavailable. */
  requestTimeoutMs?: number;
}

/** A lease granted by the service. */
export interface SharedLeaseGrant {
  key: string;
  host: string;
  token: number;
  acquiredAt: string;
  expiresAt: string;
}

/** One stored run state write read back from the service. */
export interface SharedStateWrite {
  path: string;
  token: number;
  value: unknown;
  writtenAt: string;
}

interface ServiceReply {
  status: number;
  payload: Record<string, unknown>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseLease(value: unknown): SharedLeaseGrant | null {
  if (!isRecord(value)) return null;
  const { key, host, token, acquiredAt, expiresAt } = value;
  if (typeof key !== 'string' || typeof host !== 'string' || typeof token !== 'number' || !Number.isInteger(token)) return null;
  if (typeof acquiredAt !== 'string' || typeof expiresAt !== 'string') return null;
  return { key, host, token, acquiredAt, expiresAt };
}

function parseWrite(value: unknown): SharedStateWrite | null {
  if (!isRecord(value)) return null;
  const { path, token, value: stored, writtenAt } = value;
  if (typeof path !== 'string' || typeof token !== 'number' || !Number.isInteger(token) || typeof writtenAt !== 'string') return null;
  return { path, token, value: stored, writtenAt };
}

/** The HTTP client of the shared state service, used only when `state.mode` is `shared`. */
export class SharedLeaseClient {
  private readonly baseUrl: string;
  private readonly bearer: string;
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;

  /** The host name this client authenticates as; the service confirms it from the token. */
  readonly host: string;

  constructor(options: SharedLeaseClientOptions) {
    this.baseUrl = options.url.replace(/\/+$/, '');
    this.host = options.host;
    this.bearer = `Bearer ${options.token}`;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.timeoutMs = options.requestTimeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS;
  }

  private async call(method: 'GET' | 'POST', path: string, body?: unknown): Promise<Result<ServiceReply>> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    timer.unref?.();
    try {
      // A run can block for longer than the service keeps an idle connection, and a reused one is then reset.
      const headers: Record<string, string> = { authorization: this.bearer, accept: 'application/json', connection: 'close' };
      if (body !== undefined) headers['content-type'] = 'application/json';
      const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
        method,
        headers,
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
        signal: controller.signal,
      });
      let payload: Record<string, unknown> = {};
      try {
        const parsed: unknown = await response.json();
        if (isRecord(parsed)) payload = parsed;
      } catch {
        // A non-JSON body is mapped by status below.
      }
      return { ok: true, value: { status: response.status, payload } };
    } catch (error: unknown) {
      return { ok: false, reason: 'state-service-unavailable', detail: error instanceof Error ? error.message : String(error) };
    } finally {
      clearTimeout(timer);
    }
  }

  private failure(reply: ServiceReply): { ok: false; reason: string; detail?: string } {
    const error = typeof reply.payload.error === 'string' ? reply.payload.error : null;
    const detail = typeof reply.payload.detail === 'string' ? reply.payload.detail : undefined;
    if (reply.status === 401 || error === 'unauthorized') {
      return { ok: false, reason: 'unauthorized', ...(detail !== undefined ? { detail } : {}) };
    }
    if (reply.status >= 500) {
      return { ok: false, reason: 'state-service-unavailable', detail: detail ?? `http ${reply.status}` };
    }
    if (error === 'lease-held') {
      const holder = typeof reply.payload.holder === 'string' ? reply.payload.holder : detail;
      return { ok: false, reason: 'lease-held', ...(holder !== undefined ? { detail: holder } : {}) };
    }
    if (error === 'lease-fenced') {
      return { ok: false, reason: 'lease-fenced', ...(detail !== undefined ? { detail } : {}) };
    }
    return { ok: false, reason: error ?? 'request-rejected', ...(detail !== undefined ? { detail } : {}) };
  }

  /** Acquire one lease key for this host. A held lease answers `lease-held` with the holder's host name. */
  async acquire(key: string): Promise<Result<SharedLeaseGrant>> {
    const reply = await this.call('POST', '/v1/acquire', { key });
    if (!reply.ok) return reply;
    if (reply.value.status !== 200) return this.failure(reply.value);
    const lease = parseLease(reply.value.payload.lease);
    if (lease === null) return { ok: false, reason: 'state-service-unavailable', detail: 'malformed lease response' };
    return { ok: true, value: lease };
  }

  /** Extend a held lease while its token is still current. */
  async renew(key: string, token: number): Promise<Result<SharedLeaseGrant>> {
    const reply = await this.call('POST', '/v1/renew', { key, token });
    if (!reply.ok) return reply;
    if (reply.value.status !== 200) return this.failure(reply.value);
    const lease = parseLease(reply.value.payload.lease);
    if (lease === null) return { ok: false, reason: 'state-service-unavailable', detail: 'malformed lease response' };
    return { ok: true, value: lease };
  }

  /** Release a held lease; a lease already gone answers released false. */
  async release(key: string, token: number): Promise<Result<{ released: boolean }>> {
    const reply = await this.call('POST', '/v1/release', { key, token });
    if (!reply.ok) return reply;
    if (reply.value.status !== 200) return this.failure(reply.value);
    return { ok: true, value: { released: reply.value.payload.released === true } };
  }

  /** Write one run state entry under the fence token; a stale or lapsed holder is refused `lease-fenced`. */
  async writeState(key: string, token: number, path: string, value: unknown): Promise<Result<{ path: string }>> {
    const reply = await this.call('POST', '/v1/write', { key, token, path, value });
    if (!reply.ok) return reply;
    if (reply.value.status !== 200) return this.failure(reply.value);
    return { ok: true, value: { path } };
  }

  /** Read the current lease of a key, or null when none is recorded. */
  async getLease(key: string): Promise<Result<SharedLeaseGrant | null>> {
    const reply = await this.call('GET', `/v1/lease?key=${encodeURIComponent(key)}`);
    if (!reply.ok) return reply;
    if (reply.value.status !== 200) return this.failure(reply.value);
    const raw = reply.value.payload.lease;
    if (raw === null || raw === undefined) return { ok: true, value: null };
    const lease = parseLease(raw);
    if (lease === null) return { ok: false, reason: 'state-service-unavailable', detail: 'malformed lease response' };
    return { ok: true, value: lease };
  }

  /** Read one stored run state write back, or null when it was never written. */
  async getState(key: string, path: string): Promise<Result<SharedStateWrite | null>> {
    const query = `key=${encodeURIComponent(key)}&path=${encodeURIComponent(path)}`;
    const reply = await this.call('GET', `/v1/state?${query}`);
    if (!reply.ok) return reply;
    if (reply.value.status !== 200) return this.failure(reply.value);
    const raw = reply.value.payload.write;
    if (raw === null || raw === undefined) return { ok: true, value: null };
    const write = parseWrite(raw);
    if (write === null) return { ok: false, reason: 'state-service-unavailable', detail: 'malformed state response' };
    return { ok: true, value: write };
  }
}

/** Options of the renewal timer. */
export interface SharedLeaseRenewalOptions {
  client: SharedLeaseClient;
  key: string;
  token: number;
  /** How often to renew; the runner passes its heartbeat interval. */
  intervalMs?: number;
  /** Told once when the service stops honouring the token, so the run can say it lost its lease. */
  onLost?: (reason: string) => void;
}

/** A running renewal timer. */
export interface SharedLeaseRenewal {
  stop(): void;
  /** Renew once now; false when refused, unavailable or stopped. */
  renew(): Promise<boolean>;
}

/**
 * Renew a shared lease on a timer until it is stopped or the service refuses
 * the token. A refused token (`lease-fenced`) stops the timer and reports the
 * loss once; an unreachable service keeps trying on the next tick.
 */
export function startSharedLeaseRenewal(options: SharedLeaseRenewalOptions): SharedLeaseRenewal {
  const intervalMs = options.intervalMs ?? DEFAULT_INTERVAL_MS;
  let stopped = false;
  let inFlight = false;
  let timer: ReturnType<typeof setInterval> | null = null;

  const stop = (): void => {
    stopped = true;
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  };

  const renew = async (): Promise<boolean> => {
    if (stopped) return false;
    const result = await options.client.renew(options.key, options.token);
    if (stopped) return false;
    if (result.ok) return true;
    if (result.reason === 'lease-fenced' || result.reason === 'unauthorized' || result.reason === 'request-rejected') {
      stop();
      options.onLost?.(result.reason);
    }
    return false;
  };

  timer = setInterval(() => {
    if (stopped || inFlight) return;
    inFlight = true;
    void renew()
      .catch(() => false)
      .finally(() => {
        inFlight = false;
      });
  }, intervalMs);
  timer.unref?.();

  return { stop, renew };
}
