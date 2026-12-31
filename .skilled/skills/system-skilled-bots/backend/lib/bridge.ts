// ───────────────────────────────────────────────────────────────────
// MODULE: Executor Bridge
// ───────────────────────────────────────────────────────────────────
//
// A registered machine claims ready runs from the shared state service over
// outbound HTTP only, executes one at a time through the existing runner and
// reports the record back under the claim's fence token. Registration trades
// a one-time pairing token for a per-machine bearer token stored in the
// vault; the registration file holds only the service URL and host name.
//
// A bot opts in by a `run-on.json` marker beside its BOT.md holding
// `{"runOn": "any"}` or `{"runOn": "<machine>"}`. In shared state mode a fire
// for a marked bot becomes a ready run instead of running locally; in local
// mode, and for every unmarked bot, the fire runs exactly as before.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { hostname } from 'node:os';
import { dirname, isAbsolute, join } from 'node:path';

import { botsFolder } from './bots-folder.cjs';
import { PINNED_OPERATOR_ENV, resolveActor } from './actor.js';
import { checkApproval, digestOf } from './approval.js';
import { BOT_ID_PATTERN, definitionPath, parseDefinition, readDefinition } from './definition.js';
import { PINNED_IDENTITY_ENV } from './identity.js';
import { PINNED_STATE_ROOT_ENV, identityStatePaths, readHostResult } from './state-root.js';

import type { PinnedJobValues } from './plist-render.js';
import type { Result } from './repo-config.js';
import type { LeaseView, ReadyClaimView, ReadyRunRequest, ReadyRunView } from '../state-service/server.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The vault name the per-machine bridge bearer token is stored under. */
export const BRIDGE_TOKEN_SECRET = 'bridge-token';

const BRIDGE_REGISTRATION_FILENAME = 'bridge.json';
const DEFAULT_REQUEST_TIMEOUT_MS = 5_000;
const DEFAULT_LONG_POLL_MS = 25_000;
const MAX_LONG_POLL_MS = 30_000;
const DEFAULT_LEASE_HEARTBEAT_MS = 15_000;
const MAX_MACHINE_NAME_LENGTH = 255;

/** The placement marker of one bot, read from `bots/<id>/run-on.json`. */
export interface RunOnPlacement {
  runOn: string;
}

/** Where the service is and which machine this bridge registered as. Never holds the token. */
export interface BridgeRegistration {
  url: string;
  host: string;
}

/** What registering a machine needs. */
export interface RegisterBridgeInput {
  url: string;
  pairingToken: string;
  stateRoot: string;
  identity: string;
  env?: NodeJS.ProcessEnv;
  host?: string;
  fetchImpl?: typeof fetch;
}

/** What one shared-mode fire asks: queue it or run it locally as before. */
export interface RouteFireInput {
  checkoutRoot: string;
  stateRoot: string;
  identity: string;
  botId: string;
  request: ReadyRunRequest;
  env?: NodeJS.ProcessEnv;
  fetchImpl?: typeof fetch;
}

/** One bridge poll, run and report pass. */
export interface BridgeRunInput {
  checkoutRoot: string;
  skilledTree: string;
  stateRoot: string;
  identity: string;
  env?: NodeJS.ProcessEnv;
  fetchImpl?: typeof fetch;
  waitMs?: number;
  leaseHeartbeatMs?: number;
}

/** What one poll returned. */
export type BridgeRunOutcome =
  /** `released` marks a run that was claimed and given back, because this host is on standby. */
  | { kind: 'idle'; released?: true }
  | { kind: 'ran'; readyId: string; botId: string; runId: string; runOutcome: string; reportPath: string };

/** One notice the loop emits, so a caller or a test can see retries and runs. */
export interface BridgeLoopEvent {
  type: 'idle' | 'ran' | 'unavailable';
  reason?: string;
  detail?: string;
  readyId?: string;
  botId?: string;
  runId?: string;
  reportPath?: string;
}

/** Options of the kept-alive bridge loop. */
export interface BridgeLoopInput extends BridgeRunInput {
  once?: boolean;
  backoffMs?: number;
  maxBackoffMs?: number;
  signal?: AbortSignal;
  onEvent?: (event: BridgeLoopEvent) => void;
}

/** The fields the kept-alive bridge job's property list is rendered from. */
export interface BridgePlistInput {
  label: string;
  interpreter: string;
  runnerPath: string;
  checkoutRoot: string;
  skilledTree: string;
  logPath: string;
  throttleSeconds: number;
  stateHome?: string | null;
  pinned?: PinnedJobValues | null;
}

/** Options of the service HTTP client. */
export interface BridgeClientOptions {
  url: string;
  host: string;
  token: string;
  fetchImpl?: typeof fetch;
  requestTimeoutMs?: number;
}

// ───────────────────────────────────────────────────────────────────
// 2. PLACEMENT MARKER
// ───────────────────────────────────────────────────────────────────

/** The placement marker file beside one bot's BOT.md. */
export function runOnFile(checkoutRoot: string, botId: string): string {
  return join(checkoutRoot, botsFolder(checkoutRoot), botId, 'run-on.json');
}

/**
 * Read one bot's placement marker.
 *
 * @returns `{ runOn }`, null when the bot carries no marker, or `run-on-invalid`.
 */
export function readRunOn(checkoutRoot: string, botId: string): Result<RunOnPlacement | null> {
  if (!BOT_ID_PATTERN.test(botId)) return { ok: false, reason: 'run-on-invalid', detail: 'bot id is not a safe segment' };
  const file = runOnFile(checkoutRoot, botId);
  let text: string;
  try {
    text = readFileSync(file, 'utf8');
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException | null)?.code === 'ENOENT') return { ok: true, value: null };
    return { ok: false, reason: 'run-on-invalid', detail: 'run-on.json cannot be read' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'run-on-invalid', detail: 'run-on.json is not valid JSON' };
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { ok: false, reason: 'run-on-invalid', detail: 'run-on.json must be an object' };
  }
  const raw = (parsed as { runOn?: unknown }).runOn;
  if (
    typeof raw !== 'string' ||
    raw.trim() === '' ||
    raw.trim().length > MAX_MACHINE_NAME_LENGTH ||
    /[\u0000-\u001f\u007f]/.test(raw)
  ) {
    return { ok: false, reason: 'run-on-invalid', detail: 'runOn must be "any" or a machine name' };
  }
  return { ok: true, value: { runOn: raw.trim() } };
}

// ───────────────────────────────────────────────────────────────────
// 3. REGISTRATION AND VAULT TOKEN
// ───────────────────────────────────────────────────────────────────

/** The per-identity bridge registration file under the user-level state root. */
export function bridgeRegistrationPath(stateRoot: string, identity: string): string {
  return join(identityStatePaths(stateRoot, identity).base, BRIDGE_REGISTRATION_FILENAME);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeServiceUrl(raw: string): Result<string> {
  let parsed: URL;
  try {
    parsed = new URL(raw.trim());
  } catch {
    return { ok: false, reason: 'bridge-url-invalid', detail: 'expected an http or https URL' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, reason: 'bridge-url-invalid', detail: 'expected an http or https URL' };
  }
  return { ok: true, value: `${parsed.origin}${parsed.pathname === '/' ? '' : parsed.pathname.replace(/\/+$/, '')}` };
}

/** Read the bridge registration of one identity; null when this machine never registered. */
export function readBridgeRegistration(stateRoot: string, identity: string): Result<BridgeRegistration | null> {
  let text: string;
  try {
    text = readFileSync(bridgeRegistrationPath(stateRoot, identity), 'utf8');
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException | null)?.code === 'ENOENT') return { ok: true, value: null };
    return { ok: false, reason: 'bridge-registration-invalid', detail: 'bridge.json cannot be read' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'bridge-registration-invalid', detail: 'bridge.json is not valid JSON' };
  }
  if (!isRecord(parsed) || typeof parsed.url !== 'string' || typeof parsed.host !== 'string' || parsed.host.trim() === '') {
    return { ok: false, reason: 'bridge-registration-invalid', detail: 'bridge.json needs url and host' };
  }
  const url = normalizeServiceUrl(parsed.url);
  if (!url.ok) return url;
  return { ok: true, value: { url: url.value, host: parsed.host.trim() } };
}

async function resolveBridgeAuth(stateRoot: string, identity: string, env?: NodeJS.ProcessEnv): Promise<Result<{ url: string; host: string; token: string }>> {
  const registration = readBridgeRegistration(stateRoot, identity);
  if (!registration.ok) return registration;
  if (registration.value === null) {
    return { ok: false, reason: 'bridge-not-registered', detail: 'run bots bridge register <service-url> first' };
  }
  const secrets = await import('./secrets.js');
  const token = secrets.resolveSecret(stateRoot, identity, BRIDGE_TOKEN_SECRET, env === undefined ? {} : { env });
  if (!token.ok) {
    return {
      ok: false,
      reason: token.reason === 'secret-store-unreadable' ? token.reason : 'bridge-token-missing',
      detail: token.detail ?? token.reason,
    };
  }
  return { ok: true, value: { url: registration.value.url, host: registration.value.host, token: token.value } };
}

// ───────────────────────────────────────────────────────────────────
// 4. HTTP CLIENT
// ───────────────────────────────────────────────────────────────────

interface ServiceReply {
  status: number;
  payload: Record<string, unknown>;
}

async function callJson(input: {
  fetchImpl: typeof fetch;
  url: string;
  method: 'GET' | 'POST';
  path: string;
  token?: string;
  body?: unknown;
  timeoutMs?: number;
}): Promise<Result<ServiceReply>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), input.timeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS);
  timer.unref?.();
  try {
    // A bridge can work for longer than the service keeps an idle connection, and a reused one is then reset.
    const headers: Record<string, string> = { accept: 'application/json', connection: 'close' };
    if (input.token !== undefined) headers.authorization = `Bearer ${input.token}`;
    if (input.body !== undefined) headers['content-type'] = 'application/json';
    const response = await input.fetchImpl(`${input.url}${input.path}`, {
      method: input.method,
      headers,
      ...(input.body !== undefined ? { body: JSON.stringify(input.body) } : {}),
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

function failureOf(reply: ServiceReply): { ok: false; reason: string; detail?: string } {
  const error = typeof reply.payload.error === 'string' ? reply.payload.error : null;
  const detail = typeof reply.payload.detail === 'string' ? reply.payload.detail : undefined;
  if (error === 'pairing-token-invalid') {
    return { ok: false, reason: error, ...(detail !== undefined ? { detail } : {}) };
  }
  if (reply.status === 401 || error === 'unauthorized') {
    return { ok: false, reason: 'unauthorized', ...(detail !== undefined ? { detail } : {}) };
  }
  if (reply.status >= 500) {
    return { ok: false, reason: 'state-service-unavailable', detail: detail ?? `http ${reply.status}` };
  }
  if (error !== null && error !== '') {
    return { ok: false, reason: error, ...(detail !== undefined ? { detail } : {}) };
  }
  return { ok: false, reason: 'request-rejected', ...(detail !== undefined ? { detail } : {}) };
}

function parseLease(value: unknown): LeaseView | null {
  if (!isRecord(value)) return null;
  const { key, host, token, acquiredAt, expiresAt } = value;
  if (typeof key !== 'string' || typeof host !== 'string' || typeof token !== 'number' || !Number.isInteger(token)) return null;
  if (typeof acquiredAt !== 'string' || typeof expiresAt !== 'string') return null;
  return { key, host, token, acquiredAt, expiresAt };
}

function parseReadyRequest(value: unknown): ReadyRunRequest | null {
  if (!isRecord(value)) return null;
  if (value.kind === 'manual') return { kind: 'manual' };
  if (value.kind === 'scheduled' && typeof value.scheduleIndex === 'number' && Number.isInteger(value.scheduleIndex)) {
    return typeof value.firedAt === 'string'
      ? { kind: 'scheduled', scheduleIndex: value.scheduleIndex, firedAt: value.firedAt }
      : { kind: 'scheduled', scheduleIndex: value.scheduleIndex };
  }
  return null;
}

function parseReadyRun(value: unknown): ReadyRunView | null {
  if (!isRecord(value)) return null;
  const { id, identity, botId, specFolder, request, runOn, enqueuedAt } = value;
  if (typeof id !== 'string' || typeof identity !== 'string' || typeof botId !== 'string') return null;
  if (typeof specFolder !== 'string' && specFolder !== null) return null;
  if (typeof runOn !== 'string' || typeof enqueuedAt !== 'string') return null;
  const parsedRequest = parseReadyRequest(request);
  if (parsedRequest === null) return null;
  return { id, identity, botId, specFolder, request: parsedRequest, runOn, enqueuedAt };
}

function parseClaim(value: unknown): ReadyClaimView | null {
  if (!isRecord(value)) return null;
  const run = parseReadyRun(value.run);
  const lease = parseLease(value.lease);
  if (run === null || lease === null) return null;
  // An older service sends no spend, which reads as none made yet.
  const spentUsd = typeof value.spentUsd === 'number' && Number.isFinite(value.spentUsd) && value.spentUsd >= 0 ? value.spentUsd : 0;
  return { run, lease, spentUsd };
}

/** The outbound HTTP client a machine uses to pair, enqueue, claim and report. */
export class BridgeClient {
  private readonly baseUrl: string;
  private readonly bearer: string;
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;

  /** The machine name this client authenticates as. */
  readonly host: string;

  constructor(options: BridgeClientOptions) {
    this.baseUrl = options.url.replace(/\/+$/, '');
    this.host = options.host;
    this.bearer = options.token;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.timeoutMs = options.requestTimeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS;
  }

  private call(method: 'GET' | 'POST', path: string, body?: unknown, timeoutMs?: number): Promise<Result<ServiceReply>> {
    return callJson({
      fetchImpl: this.fetchImpl,
      url: this.baseUrl,
      method,
      path,
      token: this.bearer,
      ...(body !== undefined ? { body } : {}),
      ...(timeoutMs !== undefined ? { timeoutMs } : { timeoutMs: this.timeoutMs }),
    });
  }

  /** Enqueue one ready run for a bridge of the marked machine. */
  async enqueue(input: { identity: string; botId: string; specFolder: string | null; request: ReadyRunRequest; runOn: string }): Promise<Result<{ readyId: string }>> {
    const reply = await this.call('POST', '/v1/ready', input);
    if (!reply.ok) return reply;
    if (reply.value.status !== 200) return failureOf(reply.value);
    const ready = reply.value.payload.ready;
    if (!isRecord(ready) || typeof ready.id !== 'string') return { ok: false, reason: 'state-service-unavailable', detail: 'malformed ready run response' };
    return { ok: true, value: { readyId: ready.id } };
  }

  /**
   * Long-poll for one claim this host is allowed to run, or null when the wait ended empty. With `manualOnly` the
   * service passes over scheduled runs. A service from before that field ignores it and may still return one.
   */
  async claim(identity: string, waitMs = 0, manualOnly = false): Promise<Result<ReadyClaimView | null>> {
    const bounded = Number.isInteger(waitMs) && waitMs >= 0 ? Math.min(waitMs, MAX_LONG_POLL_MS) : 0;
    const reply = await this.call('POST', '/v1/ready/claim', { identity, waitMs: bounded, ...(manualOnly ? { manualOnly } : {}) }, Math.max(this.timeoutMs, bounded + 5_000));
    if (!reply.ok) return reply;
    if (reply.value.status !== 200) return failureOf(reply.value);
    const raw = reply.value.payload.claim;
    if (raw === null || raw === undefined) return { ok: true, value: null };
    const claim = parseClaim(raw);
    if (claim === null) return { ok: false, reason: 'state-service-unavailable', detail: 'malformed claim response' };
    return { ok: true, value: claim };
  }

  /** Extend the claim lease while the bridge is still working. */
  async renew(key: string, token: number, spentUsd?: number | null): Promise<Result<LeaseView>> {
    const sendsSpend = typeof spentUsd === 'number' && Number.isFinite(spentUsd) && spentUsd >= 0;
    const reply = await this.call('POST', '/v1/renew', sendsSpend ? { key, token, spentUsd } : { key, token });
    if (!reply.ok) return reply;
    if (reply.value.status !== 200) return failureOf(reply.value);
    const lease = parseLease(reply.value.payload.lease);
    if (lease === null) return { ok: false, reason: 'state-service-unavailable', detail: 'malformed lease response' };
    return { ok: true, value: lease };
  }

  /** Release a claim this bridge will not run, so the ready run is claimable again at once. */
  async release(key: string, token: number): Promise<Result<{ released: boolean }>> {
    const reply = await this.call('POST', '/v1/release', { key, token });
    if (!reply.ok) return reply;
    if (reply.value.status !== 200) return failureOf(reply.value);
    return { ok: true, value: { released: reply.value.payload.released === true } };
  }

  /** Report a finished run's record under the claim's fence token; a lapsed claim answers lease-fenced. */
  async report(key: string, token: number, runId: string, record: unknown): Promise<Result<{ path: string }>> {
    const reply = await this.call('POST', '/v1/ready/report', { key, token, runId, record });
    if (!reply.ok) return reply;
    if (reply.value.status !== 200) return failureOf(reply.value);
    const path = reply.value.payload.path;
    if (typeof path !== 'string') return { ok: false, reason: 'state-service-unavailable', detail: 'malformed report response' };
    return { ok: true, value: { path } };
  }
}

async function pairWithService(input: {
  url: string;
  pairingToken: string;
  host: string;
  fetchImpl?: typeof fetch;
}): Promise<Result<{ host: string; token: string }>> {
  const reply = await callJson({
    fetchImpl: input.fetchImpl ?? fetch,
    url: input.url,
    method: 'POST',
    path: '/v1/pair',
    body: { pairingToken: input.pairingToken, host: input.host },
  });
  if (!reply.ok) return reply;
  if (reply.value.status !== 200) return failureOf(reply.value);
  const { host, token } = reply.value.payload;
  if (typeof host !== 'string' || typeof token !== 'string' || token === '') {
    return { ok: false, reason: 'state-service-unavailable', detail: 'malformed pairing response' };
  }
  return { ok: true, value: { host, token } };
}

/**
 * Trade a one-time pairing token for this machine's bearer token and store the
 * token in the vault. Only the service URL and host name go in bridge.json.
 */
export async function registerBridge(input: RegisterBridgeInput): Promise<Result<{ host: string; tokenStored: true; backend: 'keychain' | 'file' }>> {
  const url = normalizeServiceUrl(input.url);
  if (!url.ok) return url;
  const pairingToken = input.pairingToken.trim();
  if (pairingToken === '') return { ok: false, reason: 'pairing-token-missing', detail: 'pipe the pairing token on stdin' };
  let host = input.host?.trim();
  if (host === undefined || host === '') {
    const current = readHostResult(input.stateRoot);
    host = current.ok ? current.value.name : hostname();
  }
  if (host === '' || host.length > MAX_MACHINE_NAME_LENGTH || /[\u0000-\u001f\u007f]/.test(host)) {
    return { ok: false, reason: 'bridge-host-invalid', detail: 'host name must be a short plain string' };
  }
  const paired = await pairWithService({
    url: url.value,
    pairingToken,
    host,
    ...(input.fetchImpl !== undefined ? { fetchImpl: input.fetchImpl } : {}),
  });
  if (!paired.ok) return paired;
  const secrets = await import('./secrets.js');
  const actor = resolveActor({ env: input.env ?? process.env, scheduled: false });
  const stored = secrets.setSecret({
    stateRoot: input.stateRoot,
    identity: input.identity,
    name: BRIDGE_TOKEN_SECRET,
    value: paired.value.token,
    setBy: actor.ok ? actor.value : null,
    ...(input.env !== undefined ? { env: input.env } : {}),
  });
  if (!stored.ok) return stored;
  try {
    const path = bridgeRegistrationPath(input.stateRoot, input.identity);
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    writeFileSync(path, `${JSON.stringify({ schemaVersion: 1, url: url.value, host: paired.value.host })}\n`, { mode: 0o600 });
  } catch (error: unknown) {
    return { ok: false, reason: 'bridge-registration-write-failed', detail: error instanceof Error ? error.message : String(error) };
  }
  return { ok: true, value: { host: paired.value.host, tokenStored: true, backend: stored.value.backend } };
}

// ───────────────────────────────────────────────────────────────────
// 5. FIRE ROUTING
// ───────────────────────────────────────────────────────────────────

/**
 * Decide what a fire does: a bot with a runOn marker on a host in shared state
 * mode becomes a ready run on the service; every other case stays local.
 */
export async function routeFire(input: RouteFireInput): Promise<Result<{ queued: boolean; readyId?: string; runOn?: string }>> {
  const placement = readRunOn(input.checkoutRoot, input.botId);
  if (!placement.ok) return placement;
  if (placement.value === null) return { ok: true, value: { queued: false } };
  const hostResult = readHostResult(input.stateRoot);
  // An invalid local host file is left to the runner, which refuses an unattended fire by name.
  if (!hostResult.ok) return { ok: true, value: { queued: false } };
  const state = hostResult.value.state;
  if (state?.mode !== 'shared') return { ok: true, value: { queued: false } };
  if (state.url === undefined || state.token === undefined) {
    return { ok: false, reason: 'state-service-unavailable', detail: 'shared state mode needs state.url and state.token in host.json' };
  }
  const definition = readDefinition(definitionPath(input.checkoutRoot, input.botId));
  const specFolder = definition.ok ? definition.value.specFolder : null;
  const client = new BridgeClient({
    url: state.url,
    host: hostResult.value.name,
    token: state.token,
    ...(input.fetchImpl !== undefined ? { fetchImpl: input.fetchImpl } : {}),
  });
  const sent = await client.enqueue({
    identity: input.identity,
    botId: input.botId,
    specFolder,
    request: input.request,
    runOn: placement.value.runOn,
  });
  if (!sent.ok) return sent;
  return { ok: true, value: { queued: true, readyId: sent.value.readyId, runOn: placement.value.runOn } };
}

// ───────────────────────────────────────────────────────────────────
// 6. CLAIM, RUN, REPORT
// ───────────────────────────────────────────────────────────────────

/**
 * Renew a claim lease until the caller stops it. A fenced renewal tells the
 * caller, because another host may now hold the claim.
 */
function startClaimRenewal(
  client: BridgeClient,
  lease: LeaseView,
  intervalMs: number,
  onFenced: () => void,
  spentUsd: () => number | null,
): () => void {
  let stopped = false;
  const timer = setInterval(() => {
    if (stopped) return;
    let spent: number | null = null;
    try {
      spent = spentUsd();
    } catch {
      // A spend that cannot be read this tick is sent on a later one; the lease still renews.
    }
    void client
      .renew(lease.key, lease.token, spent)
      .then((renewed) => {
        if (!renewed.ok && renewed.reason === 'lease-fenced' && !stopped) {
          stopped = true;
          clearInterval(timer);
          onFenced();
        }
      })
      .catch(() => {
        // The next tick tries again while the lease is still held.
      });
  }, intervalMs);
  timer.unref?.();
  return () => {
    stopped = true;
    clearInterval(timer);
  };
}

/**
 * Poll once, claim at most one ready run, run it through the existing runner
 * and report its record under the claim's fence token.
 */
export async function runBridgeOnce(input: BridgeRunInput): Promise<Result<BridgeRunOutcome>> {
  const auth = await resolveBridgeAuth(input.stateRoot, input.identity, input.env);
  if (!auth.ok) return auth;
  const client = new BridgeClient({
    url: auth.value.url,
    host: auth.value.host,
    token: auth.value.token,
    ...(input.fetchImpl !== undefined ? { fetchImpl: input.fetchImpl } : {}),
  });
  // The service hands out the oldest run first. A standby host has to give each scheduled run back, so one at the front
  // would come back on every claim and keep the manual runs behind it from starting.
  const roleBefore = readHostResult(input.stateRoot);
  const manualOnly = roleBefore.ok && roleBefore.value.role === 'standby';
  const claimed = await client.claim(input.identity, input.waitMs ?? DEFAULT_LONG_POLL_MS, manualOnly);
  if (!claimed.ok) return claimed;
  if (claimed.value === null) return { ok: true, value: { kind: 'idle' } };
  const claim = claimed.value;

  // Only a valid marker naming any or this machine may run here; a missing, malformed or mismatched
  // marker refuses before any executor starts and releases the claim so the run is not left leased.
  const releaseClaim = async (): Promise<void> => {
    try {
      await client.release(claim.lease.key, claim.lease.token);
    } catch {
      // The lease term still frees the claim if the release call cannot reach the service.
    }
  };
  // The runner refuses a scheduled run on a standby host, and that refusal would be reported as the
  // result of the run. So the run goes back and waits for this host or another one. A manual run is
  // the operator's own act and runs on a standby host too.
  const releaseForRole = async (): Promise<Result<BridgeRunOutcome>> => {
    await releaseClaim();
    return { ok: true, value: { kind: 'idle', released: true } };
  };
  const role = readHostResult(input.stateRoot);
  if (claim.run.request.kind === 'scheduled' && role.ok && role.value.role === 'standby') return await releaseForRole();
  const placement = readRunOn(input.checkoutRoot, claim.run.botId);
  if (!placement.ok) {
    await releaseClaim();
    return placement;
  }
  if (placement.value === null) {
    await releaseClaim();
    return { ok: false, reason: 'run-on-missing', detail: `${claim.run.botId} carries no run-on.json marker` };
  }
  if (placement.value.runOn !== 'any' && placement.value.runOn !== auth.value.host) {
    await releaseClaim();
    return { ok: false, reason: 'run-on-mismatch', detail: `${claim.run.botId} is marked runOn ${placement.value.runOn}, not ${auth.value.host}` };
  }

  // A manual run through the runner records a fresh approval for whatever the checkout holds,
  // so a manual run arriving from the service must first match the approval this host recorded.
  if (claim.run.request.kind !== 'scheduled') {
    const definitionFile = definitionPath(input.checkoutRoot, claim.run.botId);
    let bytes: Buffer;
    try {
      bytes = readFileSync(definitionFile);
    } catch {
      await releaseClaim();
      return { ok: false, reason: 'definition-missing', detail: definitionFile };
    }
    const parsed = parseDefinition(bytes.toString('utf8'));
    const refused = checkApproval({
      stateRoot: input.stateRoot,
      identity: input.identity,
      checkoutRoot: input.checkoutRoot,
      skilledTree: input.skilledTree,
      botId: claim.run.botId,
      definitionDigest: digestOf(bytes),
      listedReferences: parsed.ok ? parsed.value.skillReferences : null,
    });
    if (refused !== null) {
      await releaseClaim();
      return { ok: false, reason: refused.cause, detail: refused.detail };
    }
  }

  // Every host that runs this ready run draws on one ledger key. A host that re-claims it after
  // another lost the lease starts from the spend the service recorded, not from zero, and each
  // renewal reports this host's spend so the next claimant inherits it.
  const ledgerKey = `ready-${claim.run.id}`;
  const gateway = await import('./gateway.js');
  if (claim.spentUsd > 0) gateway.raiseLedgerFloor(input.stateRoot, input.identity, ledgerKey, claim.spentUsd);
  const readSpent = (): number | null => {
    try {
      return gateway.readLedger(gateway.gatewayPaths(input.stateRoot, input.identity), ledgerKey).spentUsd;
    } catch {
      return null;
    }
  };
  const fenced = new AbortController();
  const stopRenewal = startClaimRenewal(client, claim.lease, input.leaseHeartbeatMs ?? DEFAULT_LEASE_HEARTBEAT_MS, () => fenced.abort(), readSpent);
  let outcome;
  try {
    const runner = await import('./runner.js');
    const request =
      claim.run.request.kind === 'scheduled'
        ? {
            kind: 'scheduled' as const,
            scheduleIndex: claim.run.request.scheduleIndex,
            ...(claim.run.request.firedAt !== undefined ? { firedAt: new Date(claim.run.request.firedAt) } : {}),
          }
        : { kind: 'manual' as const };
    let runEnv = input.env ?? process.env;
    try {
      const installer = await import('./installer.js');
      runEnv = installer.scheduledRunEnv({ checkoutRoot: input.checkoutRoot, botId: claim.run.botId, env: runEnv });
    } catch {
      // No installed schedule record leaves the bridge's own PATH unchanged.
    }
    outcome = await runner.runBot({
      checkoutRoot: input.checkoutRoot,
      skilledTree: input.skilledTree,
      botId: claim.run.botId,
      env: runEnv,
      request,
      fencedSignal: fenced.signal,
      ledgerKey,
      ...(input.leaseHeartbeatMs !== undefined ? { leaseHeartbeatMs: input.leaseHeartbeatMs } : {}),
    });
  } finally {
    stopRenewal();
  }

  // The role can go down between the look above and the look of the runner, which refuses before it starts anything.
  if (outcome.kind === 'refused' && outcome.cause === 'host-not-active') return await releaseForRole();
  if (outcome.runId === null) {
    return { ok: false, reason: 'bridge-run-unrecorded', detail: `the run ended ${outcome.kind} without a record` };
  }
  const records = await import('./run-record.js');
  const read = records.readRunRecord(input.stateRoot, input.identity, outcome.runId);
  if (!read.ok) {
    return { ok: false, reason: 'bridge-record-missing', detail: `${outcome.runId}: ${read.reason}` };
  }
  const reported = await client.report(claim.lease.key, claim.lease.token, outcome.runId, read.value.record);
  if (!reported.ok) return reported;
  return {
    ok: true,
    value: {
      kind: 'ran',
      readyId: claim.run.id,
      botId: claim.run.botId,
      runId: outcome.runId,
      runOutcome: outcome.kind,
      reportPath: reported.value.path,
    },
  };
}

function sleepAbortable(ms: number, signal?: AbortSignal): Promise<boolean> {
  return new Promise<boolean>((resolveSleep) => {
    if (signal?.aborted === true) {
      resolveSleep(true);
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolveSleep(false);
    }, ms);
    timer.unref?.();
    const onAbort = (): void => {
      clearTimeout(timer);
      resolveSleep(true);
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Long-poll the service until the signal stops the loop. An unreachable
 * service backs off and retries without claiming anything; any other refusal
 * ends the loop.
 */
export async function runBridge(input: BridgeLoopInput): Promise<Result<{ runs: number; stopped: boolean }>> {
  const base = input.backoffMs ?? 1_000;
  const max = input.maxBackoffMs ?? 30_000;
  let delay = base;
  let runs = 0;
  while (input.signal?.aborted !== true) {
    const once = input.once === true;
    const result = await runBridgeOnce({ ...input, waitMs: input.waitMs ?? (once ? 0 : DEFAULT_LONG_POLL_MS) });
    if (result.ok) {
      if (result.value.kind === 'ran') {
        runs += 1;
        input.onEvent?.({
          type: 'ran',
          readyId: result.value.readyId,
          botId: result.value.botId,
          runId: result.value.runId,
          reportPath: result.value.reportPath,
        });
      } else {
        input.onEvent?.({ type: 'idle' });
      }
      if (once) return { ok: true, value: { runs, stopped: false } };
      if (result.value.kind === 'idle' && result.value.released === true) {
        // The run is ready again at once, so without a pause this loop would claim it over and over.
        if (await sleepAbortable(delay, input.signal)) break;
        delay = Math.min(delay * 2, max);
        continue;
      }
      delay = base;
      continue;
    }
    input.onEvent?.({
      type: 'unavailable',
      reason: result.reason,
      ...(result.detail !== undefined ? { detail: result.detail } : {}),
    });
    if (result.reason !== 'state-service-unavailable') return result;
    if (once) return result;
    if (await sleepAbortable(delay, input.signal)) break;
    delay = Math.min(delay * 2, max);
  }
  return { ok: true, value: { runs, stopped: true } };
}

// ───────────────────────────────────────────────────────────────────
// 7. JOB RENDERER
// ───────────────────────────────────────────────────────────────────

type PlistValue = string | number | boolean | PlistValue[] | { [key: string]: PlistValue };

function escapeXml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function renderValue(value: PlistValue, indent: string): string {
  if (typeof value === 'string') return `${indent}<string>${escapeXml(value)}</string>`;
  if (typeof value === 'number') return `${indent}<integer>${String(value)}</integer>`;
  if (typeof value === 'boolean') return `${indent}<${value ? 'true' : 'false'}/>`;
  if (Array.isArray(value)) {
    return [`${indent}<array>`, ...value.map((item) => renderValue(item, `${indent}\t`)), `${indent}</array>`].join('\n');
  }
  const lines = [`${indent}<dict>`];
  for (const [key, item] of Object.entries(value)) {
    lines.push(`${indent}\t<key>${escapeXml(key)}</key>`, renderValue(item, `${indent}\t`));
  }
  lines.push(`${indent}</dict>`);
  return lines.join('\n');
}

function renderDocument(top: Record<string, PlistValue>): string {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">',
    '<plist version="1.0">',
    renderValue(top, ''),
    '</plist>',
    '',
  ].join('\n');
}

/**
 * Render the kept-alive bridge job's property list: it runs `bots bridge run`
 * with no schedule, restarts after any exit, and names no token because the
 * bridge reads its machine token from the vault.
 */
export function renderBridgePlist(input: BridgePlistInput): Result<string> {
  const paths: Record<string, string> = {
    interpreter: input.interpreter,
    runnerPath: input.runnerPath,
    checkoutRoot: input.checkoutRoot,
    skilledTree: input.skilledTree,
    logPath: input.logPath,
  };
  if (input.stateHome !== undefined && input.stateHome !== null) paths.stateHome = input.stateHome;
  if (input.pinned !== undefined && input.pinned !== null) paths.pinnedStateRoot = input.pinned.stateRoot;
  for (const [name, path] of Object.entries(paths)) {
    if (!isAbsolute(path) || path.startsWith('~') || /\$(?:\{|[A-Za-z_])/.test(path)) {
      return { ok: false, reason: 'path-not-absolute', detail: name };
    }
  }
  if (!Number.isSafeInteger(input.throttleSeconds) || input.throttleSeconds < 1) return { ok: false, reason: 'throttle-invalid' };
  const top: Record<string, PlistValue> = {
    Label: input.label,
    ProgramArguments: [
      input.interpreter,
      input.runnerPath,
      'bridge',
      'run',
      '--repo',
      input.checkoutRoot,
      '--skilled-tree',
      input.skilledTree,
    ],
    WorkingDirectory: input.checkoutRoot,
    RunAtLoad: true,
    KeepAlive: true,
  };
  const environment: Record<string, PlistValue> = {};
  if (input.stateHome !== undefined && input.stateHome !== null) environment.XDG_STATE_HOME = input.stateHome;
  if (input.pinned !== undefined && input.pinned !== null) {
    environment[PINNED_STATE_ROOT_ENV] = input.pinned.stateRoot;
    environment[PINNED_IDENTITY_ENV] = input.pinned.identity;
    if (typeof input.pinned.operator === 'string') environment[PINNED_OPERATOR_ENV] = input.pinned.operator;
  }
  if (Object.keys(environment).length > 0) top.EnvironmentVariables = environment;
  top.ThrottleInterval = input.throttleSeconds;
  top.StandardOutPath = input.logPath;
  top.StandardErrorPath = input.logPath;
  return { ok: true, value: renderDocument(top) };
}

// Re-exported so callers need not import fs for a presence check on a marker.
export function hasRunOnMarker(checkoutRoot: string, botId: string): boolean {
  return BOT_ID_PATTERN.test(botId) && existsSync(runOnFile(checkoutRoot, botId));
}
