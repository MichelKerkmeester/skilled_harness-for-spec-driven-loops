// ───────────────────────────────────────────────────────────────────
// MODULE: Credential Gateway
// ───────────────────────────────────────────────────────────────────
//
// On the API-key path the real model keys stay in one loopback process. A
// routed run's child gets a base URL on 127.0.0.1 and a bearer token scoped
// to that run and to one provider, never a real key. The gateway checks the
// token, puts the real key on the call and forwards it to the provider. It
// prices the usage each answer reports with the same table run cost capture
// reads, and once the request behind a run has spent its declared cap it
// refuses the next call, and the run ends cost-capped.
//
// The token table and the spend ledger are owner-only files under the state
// root, so dispatch mints a token without asking the gateway anything, and a
// gateway restart loses no spend. The ledger is keyed by request, so a retry,
// a resume and a recovery run of one request all draw on one cap. A routed
// run with no gateway listening is refused: it never falls back to a key.
//
// A call takes a hold on the ledger before it is forwarded and settles that
// hold with its real cost, so calls that arrive together cannot all read the
// same figure and all pass: the second one sees the first one's hold. A hold
// expires with its run's token, so a call that died with its gateway leaves
// nothing that blocks the request for good.
//
// Nothing here writes a header, a body or a key to any file or log line. A
// subscription login is never loaded, minted against or forwarded: only the
// two API-key names below are read from the vault.

import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { join } from 'node:path';

import { buildEgressAllowlist, egressPaths, startEgressProxy } from './egress.js';
import { COST_CAPPED, GATEWAY_UNAVAILABLE, readRunRecord } from './run-record.js';
import { priceUsage, unpricedSource } from './run-cost.js';
import { identityStatePaths, isSafeSegment, STATE_DIR_MODE, STATE_FILE_MODE } from './state-root.js';

import type { IncomingHttpHeaders, IncomingMessage, OutgoingHttpHeaders, Server, ServerResponse } from 'node:http';
import type { RunningEgressProxy } from './egress.js';
import type { Result } from './repo-config.js';
import type { RunCost, TokenUsage } from './run-cost.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The providers the gateway fronts: the Anthropic Messages API and the OpenAI Responses API. */
export type GatewayProvider = 'anthropic' | 'openai';

/** The real keys the gateway holds, by provider. A provider with no key refuses every call. */
export type GatewayKeys = Partial<Record<GatewayProvider, string>>;

/** The only address the gateway binds. Anything else could be reached from another host. */
export const GATEWAY_HOST = '127.0.0.1';

/** The port the installed gateway job binds, so a run in flight finds it again after a restart. */
export const GATEWAY_PORT = 47810;

/** The refusal of a bind address other than loopback. */
export const GATEWAY_BIND_REFUSED = 'gateway-bind-refused';

/**
 * The executor kinds a gateway can front, each with the provider it calls. Any other kind
 * reads its credentials in a way this proxy does not cover, so a bot of that kind cannot route.
 */
const PROVIDER_BY_KIND: Readonly<Record<string, GatewayProvider>> = Object.freeze({
  'cli-claude-code': 'anthropic',
  'cli-codex': 'openai',
});

/**
 * The vault names of the real keys, one per provider. These two names are the only ones the
 * gateway reads, so a subscription login stored under its own name is never loaded.
 */
export const GATEWAY_KEY_SECRETS: Readonly<Record<GatewayProvider, string>> = Object.freeze({
  anthropic: 'anthropic-api-key',
  openai: 'openai-api-key',
});

/** The Claude subscription token's prefix. A value that carries it is a login, not an API key, whatever name it was stored under. */
const SUBSCRIPTION_TOKEN_PREFIX = 'sk-ant-oat';

/** The public endpoints the gateway forwards to when its caller names none. */
const DEFAULT_UPSTREAMS: Readonly<Record<GatewayProvider, string>> = Object.freeze({
  anthropic: 'https://api.anthropic.com',
  openai: 'https://api.openai.com',
});

/** How long a run token outlives the run's own bound, so a call still in flight at the bound is not cut off. */
export const TOKEN_GRACE_MS = 5 * 60_000;

/** How long dispatch waits for the gateway's health answer before it refuses the run. */
const PROBE_TIMEOUT_MS = 2_000;

/** The largest request body the gateway forwards. A model call carries its whole context, so the bound is generous. */
const MAX_REQUEST_BYTES = 64 * 1024 * 1024;

/** The most of a JSON answer kept to read its usage from; a larger answer is forwarded whole and its usage reads as unreported. */
const MAX_SCAN_BYTES = 16 * 1024 * 1024;

/**
 * What a call that declares no answer budget is assumed to produce, and how many bytes of a
 * request body are assumed to be one input token. A hold is an estimate of what a call will
 * cost, never a promise: it prices what the call itself says it will send and produce.
 */
const DEFAULT_OUTPUT_TOKENS = 4_096;
const BYTES_PER_TOKEN = 4;

/** Hop-by-hop headers and the ones the gateway sets itself, never copied between the two legs. */
const DROPPED_HEADERS = new Set([
  'host',
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'authorization',
  'x-api-key',
  'content-length',
  // An encoded answer could not be read for its usage, so the upstream is asked for plain bytes.
  'accept-encoding',
]);

/**
 * The child variables a routed run never keeps: every provider key, base URL and cloud switch of
 * the two fronted providers, the other metered keys, and the subscription login. A routed child
 * reaches a model only through the gateway, so it holds nothing it could reach one with directly.
 */
const STRIPPED_PREFIXES = ['ANTHROPIC_', 'OPENAI_', 'AZURE_OPENAI_', 'CLAUDE_CODE_USE_'] as const;
const STRIPPED_KEYS = new Set(['CODEX_API_KEY', 'MISTRAL_API_KEY', 'CLAUDE_CODE_OAUTH_TOKEN']);

/** Where one identity's gateway keeps its endpoint, its token table, its spend ledger and its run index. */
export interface GatewayPaths {
  root: string;
  endpoint: string;
  tokens: string;
  spend: string;
  runs: string;
}

/** What the running gateway writes so dispatch can find it, its egress proxy and tell it from another process on the port. */
interface EndpointFile {
  host: string;
  port: number;
  proxyPort: number;
  instance: string;
  pid: number;
  startedAt: string;
}

/** One minted run token, stored under the digest of its value; the value itself is never written. */
interface TokenRecord {
  runId: string;
  provider: GatewayProvider;
  ledgerKey: string;
  maxCostUsd: number | null;
  expiresAt: string;
}

/** What one run spent through the gateway. */
export interface RunSpend {
  spentUsd: number;
  calls: number;
  /** `unpriced:<model>` once a call of this run used a model the table does not price. */
  unpriced: string | null;
  /** Answered calls whose usage could not be read, so the run's figure is not known whole. */
  unreported: number;
  upstreamErrors: number;
  /** Calls refused at the cap; one is enough to end the run cost-capped. */
  refused: number;
}

/** The spend of one request, or of one run that came from no request, across every run of it. */
export interface SpendLedger {
  key: string;
  spentUsd: number;
  /** Spend another host made on the same ready run, raised into this ledger before the run started; counted against the cap but not reported as this host's spend. */
  carriedUsd?: number;
  runs: Record<string, RunSpend>;
  /** The holds the calls in flight have on the cap, keyed by one random id per call. */
  inflight: Record<string, InflightCall>;
  /** Set once a call or a run was refused at the cap; every later run of the request is refused too. */
  capped: { reason: string; runId: string; at: string } | null;
  updatedAt: string | null;
}

/** A hold one call has on its request's cap while its answer is outstanding. */
export interface InflightCall {
  runId: string;
  usd: number;
  /** When the hold lapses: its run's token expiry, so a call that died never blocks the request for good. */
  expiresAt: string;
}

/** How a routed run reaches the gateway, read from its bot and its request. */
export interface GatewayRoute {
  stateRoot: string;
  identity: string;
  /** The request the run serves; null for a direct run or a scheduled fire. */
  requestId: string | null;
  /** The parked run a resume continues, so the resume draws on that run's ledger; null for any other run. */
  resumedRunId: string | null;
  /** Names the ledger a run draws on directly; a bridged run passes `ready-<readyId>` so every host that runs the same ready run shares one key. */
  ledgerKey?: string | null;
  /** The declared spend cap in US dollars; null when the bot declares none. */
  maxCostUsd: number | null;
  /** The model the bot pins; null when it pins none. */
  model: string | null;
  now?: () => Date;
}

/** What a routed run spent and whether the cap stopped it, read once the child has ended. */
export interface GatewaySettlement {
  cost: RunCost;
  /** The cap detail when a call of this run was refused at the cap; null otherwise. */
  capped: string | null;
}

/** A routed run made ready for dispatch, or refused before any child starts. */
export type GatewayPrepared =
  | { kind: 'refused'; reason: typeof COST_CAPPED | typeof GATEWAY_UNAVAILABLE; detail: string }
  | {
      kind: 'routed';
      env: NodeJS.ProcessEnv;
      /** The minted run token the env carries, so a caller can keep it out of what it records. */
      token: string;
      settle: () => GatewaySettlement;
    };

/** The fields a gateway starts from. */
export interface GatewayOptions {
  stateRoot: string;
  identity: string;
  keys: GatewayKeys;
  /** Defaults to 127.0.0.1; any other address is refused. */
  host?: string;
  /** Defaults to the installed job's port; 0 picks a free one. */
  port?: number;
  /** Replaces the public endpoints; tests point them at a fake upstream on loopback. */
  upstreams?: Partial<Record<GatewayProvider, string>>;
  /** Replaces the clock the token expiry is read against; only tests use it. */
  now?: () => Date;
  /** A fixed egress allowlist for tests; absent reads per-run proxy tokens from the state root. */
  egress?: { allow?: readonly string[] };
  /** The port the egress proxy binds; defaults to a free loopback port. */
  proxyPort?: number;
}

/** A listening gateway, with the egress proxy it hosts. */
export interface RunningGateway {
  host: string;
  port: number;
  baseUrl: string;
  proxyPort: number;
  proxyUrl: string;
  close: () => Promise<void>;
}

// ───────────────────────────────────────────────────────────────────
// 2. FILES
// ───────────────────────────────────────────────────────────────────

/** The gateway's files for one identity, beside the identity's other state. Creates nothing. */
export function gatewayPaths(stateRoot: string, identity: string): GatewayPaths {
  const root = join(identityStatePaths(stateRoot, identity).base, 'gateway');
  return { root, endpoint: join(root, 'endpoint.json'), tokens: join(root, 'tokens'), spend: join(root, 'spend'), runs: join(root, 'runs') };
}

/**
 * The loopback base URL of the egress proxy the running gateway service hosts,
 * or null when no service endpoint names one. Dispatch reads this to build its
 * per-run proxy URL; a missing endpoint refuses an enforced run rather than
 * opening a direct path.
 */
export function gatewayProxyUrl(stateRoot: string, identity: string): string | null {
  const raw = readJson(gatewayPaths(stateRoot, identity).endpoint);
  if (!isObject(raw) || raw.host !== GATEWAY_HOST || typeof raw.proxyPort !== 'number' || !Number.isInteger(raw.proxyPort) || raw.proxyPort <= 0 || raw.proxyPort > 65535) {
    return null;
  }
  return `http://${GATEWAY_HOST}:${raw.proxyPort}`;
}

function ensureFolders(paths: GatewayPaths): void {
  for (const folder of [paths.root, paths.tokens, paths.spend, paths.runs]) mkdirSync(folder, { recursive: true, mode: STATE_DIR_MODE });
}

/** Write a JSON file owner-only, through a rename, so a reader never sees half of it. */
function writePrivate(path: string, data: unknown): void {
  const temp = `${path}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
  writeFileSync(temp, `${JSON.stringify(data, null, 2)}\n`, { mode: STATE_FILE_MODE });
  renameSync(temp, path);
}

/** A JSON file's value, null when it is absent, and 'broken' when it is there and does not parse. */
function readJson(path: string): unknown {
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as unknown;
  } catch {
    return 'broken';
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function digest(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

function roundUsd(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

// ───────────────────────────────────────────────────────────────────
// 3. PROVIDERS, KEYS & CHILD ENVIRONMENT
// ───────────────────────────────────────────────────────────────────

/** The provider a gateway fronts for one executor kind, or null when that kind cannot route. */
export function gatewayProvider(kind: string): GatewayProvider | null {
  return Object.hasOwn(PROVIDER_BY_KIND, kind) ? (PROVIDER_BY_KIND[kind] as GatewayProvider) : null;
}

/** The executor kinds a bot may route through the gateway. */
export const GATEWAY_KINDS: readonly string[] = Object.freeze(Object.keys(PROVIDER_BY_KIND));

/**
 * Load the real keys through a secret reader, asking for the two API-key names alone.
 *
 * A value that is a Claude subscription token is dropped even under an API-key name, because
 * a gateway must never make an account available to a run.
 *
 * @param read - Reads one secret by vault name.
 * @returns The keys found; a provider whose key is missing or refused is absent.
 */
export function loadGatewayKeys(read: (name: string) => Result<string>): GatewayKeys {
  const keys: GatewayKeys = {};
  for (const provider of Object.keys(GATEWAY_KEY_SECRETS) as GatewayProvider[]) {
    const found = read(GATEWAY_KEY_SECRETS[provider]);
    if (!found.ok) continue;
    const value = found.value.trim();
    if (value === '' || value.startsWith(SUBSCRIPTION_TOKEN_PREFIX)) continue;
    keys[provider] = value;
  }
  return keys;
}

/**
 * The environment a routed child starts from: every provider key, base URL and login removed,
 * then the run's own base URL and token set for its one provider.
 *
 * @param env - The environment the run would otherwise start from.
 * @param provider - The provider the run's executor calls.
 * @param baseUrl - The gateway's loopback origin.
 * @param runId - The run the token is scoped to, which the base URL names too.
 * @param token - The run token, the only credential the child holds.
 * @returns A copy of the environment, never the caller's own object.
 */
export function routedChildEnv(env: NodeJS.ProcessEnv, provider: GatewayProvider, baseUrl: string, runId: string, token: string): NodeJS.ProcessEnv {
  const routed: NodeJS.ProcessEnv = {};
  for (const [key, value] of Object.entries(env)) {
    if (STRIPPED_KEYS.has(key) || STRIPPED_PREFIXES.some((prefix) => key.startsWith(prefix))) continue;
    routed[key] = value;
  }
  const runBase = `${baseUrl}/r/${runId}/${provider}`;
  if (provider === 'anthropic') {
    routed.ANTHROPIC_BASE_URL = runBase;
    routed.ANTHROPIC_AUTH_TOKEN = token;
  } else {
    routed.OPENAI_BASE_URL = `${runBase}/v1`;
    routed.OPENAI_API_KEY = token;
  }
  return routed;
}

// ───────────────────────────────────────────────────────────────────
// 4. SPEND LEDGER
// ───────────────────────────────────────────────────────────────────

function emptyLedger(key: string): SpendLedger {
  return { key, spentUsd: 0, runs: {}, inflight: {}, capped: null, updatedAt: null };
}

function emptySpend(): RunSpend {
  return { spentUsd: 0, calls: 0, unpriced: null, unreported: 0, upstreamErrors: 0, refused: 0 };
}

/**
 * The ledger a run draws on. An explicit safe ledger key wins over every other source, so a
 * bridged run can draw directly on the ledger its ready run shares across hosts. Otherwise a
 * resume draws on the ledger of the run it continues, found through the run index, so a resumed
 * request keeps its spend. Any other run of a request draws on the request's ledger, which a
 * retry and a recovery share because they keep the request id. A run with no request draws on a
 * ledger of its own, keyed by its run id.
 */
export function ledgerKeyFor(
  paths: GatewayPaths,
  input: { requestId: string | null; resumedRunId: string | null; runId: string; ledgerKey?: string | null },
): string {
  if (typeof input.ledgerKey === 'string' && input.ledgerKey !== '' && isSafeSegment(input.ledgerKey)) return input.ledgerKey;
  if (input.resumedRunId !== null && isSafeSegment(input.resumedRunId)) {
    const parked = readJson(join(paths.runs, `${input.resumedRunId}.json`));
    if (isObject(parked) && typeof parked.ledgerKey === 'string' && isSafeSegment(parked.ledgerKey)) return parked.ledgerKey;
  }
  if (input.requestId !== null) return `request-${isSafeSegment(input.requestId) ? input.requestId : digest(input.requestId).slice(0, 40)}`;
  return `run-${input.runId}`;
}

/**
 * Read one ledger. An absent ledger has spent nothing. A ledger that does not read is treated
 * as capped, so a damaged file can never let a request spend past its cap.
 */
export function readLedger(paths: GatewayPaths, key: string): SpendLedger {
  const raw = readJson(join(paths.spend, `${key}.json`));
  if (raw === null) return emptyLedger(key);
  if (!isObject(raw) || typeof raw.spentUsd !== 'number' || !isObject(raw.runs)) {
    return { ...emptyLedger(key), capped: { reason: 'ledger-unreadable', runId: '-', at: new Date(0).toISOString() } };
  }
  // A ledger written before holds existed has none, and a hold table that does not read holds nothing.
  return { ...(raw as unknown as SpendLedger), inflight: isObject(raw.inflight) ? (raw.inflight as Record<string, InflightCall>) : {} };
}

/** The bot and dispatch instant a ledger entry belongs to, found from the run records that used it. */
export interface GatewaySpendOwner {
  botId: string;
  at: string;
}

/** What one ledger key names, passed to a caller that resolves the ledger's bot and dispatch instant. */
export interface GatewaySpendKey {
  requestId: string | null;
  runId: string | null;
  /** The ready run a bridged run's ledger is keyed by; null otherwise. */
  readyId: string | null;
  runIds: readonly string[];
}

/** One request's, direct run's or ready run's settled spend from the gateway ledger. */
export interface GatewaySpendEntry {
  /** The bot that dispatched the request or direct run; null when no run record names one. */
  botId: string | null;
  /** The queued request the ledger is keyed by; null for a direct or scheduled run. */
  requestId: string | null;
  /** The run the ledger is keyed by for a direct or scheduled run; null for a request ledger. */
  runId: string | null;
  /** The ready run a bridged run's ledger is keyed by; null otherwise. */
  readyId: string | null;
  /** The ledger's total settled spend in US dollars. */
  usd: number;
  /** The owning run's dispatch instant, or the ledger's last update instant when no run record names one. */
  at: string;
}

/** The owner lookup readGatewaySpend builds from the identity's run records when no lookup is passed. */
function defaultSpendOwnerLookup(stateRoot: string, identity: string): (key: GatewaySpendKey) => GatewaySpendOwner | null {
  let byRun: Map<string, GatewaySpendOwner> | null = null;
  let byRequest: Map<string, GatewaySpendOwner> | null = null;
  const load = (): void => {
    byRun = new Map();
    byRequest = new Map();
    const folder = identityStatePaths(stateRoot, identity).records;
    let names: string[] = [];
    try {
      names = readdirSync(folder).filter((name) => name.endsWith('.json'));
    } catch {
      names = [];
    }
    for (const name of names) {
      const runId = name.slice(0, -'.json'.length);
      if (!isSafeSegment(runId)) continue;
      const read = readRunRecord(stateRoot, identity, runId);
      if (!read.ok) continue;
      const { record } = read.value;
      const owner: GatewaySpendOwner = { botId: record.identity.botId, at: record.dispatch.dispatchedAt };
      byRun.set(record.identity.runId, owner);
      const requestId = record.request.requestId;
      if (requestId !== null) {
        const previous = byRequest.get(requestId);
        if (previous === undefined || Date.parse(owner.at) >= Date.parse(previous.at)) byRequest.set(requestId, owner);
      }
    }
  };
  return (key) => {
    if (byRun === null || byRequest === null) load();
    if (key.requestId !== null) {
      const found = byRequest?.get(key.requestId);
      if (found !== undefined) return found;
      for (const runId of key.runIds) {
        const byRunFound = byRun?.get(runId);
        if (byRunFound !== undefined) return byRunFound;
      }
    }
    if (key.runId !== null) return byRun?.get(key.runId) ?? null;
    if (key.readyId !== null) return latestSpendOwner(key.runIds, (runId) => byRun?.get(runId));
    return null;
  };
}

/**
 * The owner of a ready-run ledger is its latest local attempt, so a ready run that ran more than
 * once on this host is placed in the window at its most recent dispatch. Placing it at the
 * earliest attempt would drop the whole ledger once that attempt aged out of the window.
 */
export function latestSpendOwner(
  runIds: readonly string[],
  lookup: (runId: string) => GatewaySpendOwner | undefined,
): GatewaySpendOwner | null {
  let latest: GatewaySpendOwner | null = null;
  for (const runId of runIds) {
    const found = lookup(runId);
    if (found === undefined) continue;
    if (latest === null || Date.parse(found.at) >= Date.parse(latest.at)) latest = found;
  }
  return latest;
}

/**
 * Read every settled ledger file of one identity's gateway, one entry per request or direct run.
 * A missing spend folder is empty; a folder, file or ledger that cannot be read fails with
 * `gateway-ledger-unreadable` rather than reading as zero. Writes nothing.
 *
 * @param stateRoot - The resolved user-level state root.
 * @param identity - An `owner/name` identity.
 * @param ownerOf - Resolves the bot and dispatch time of one ledger key; absent reads the identity's run records.
 * @returns The entries sorted by ledger key, or `gateway-ledger-unreadable`.
 */
export function readGatewaySpend(
  stateRoot: string,
  identity: string,
  ownerOf?: (key: GatewaySpendKey) => GatewaySpendOwner | null,
): Result<GatewaySpendEntry[]> {
  const paths = gatewayPaths(stateRoot, identity);
  let names: string[];
  try {
    names = readdirSync(paths.spend).filter((name) => name.endsWith('.json')).sort();
  } catch (error: unknown) {
    const code = (error as NodeJS.ErrnoException | null)?.code;
    if (code === 'ENOENT') return { ok: true, value: [] };
    return { ok: false, reason: 'gateway-ledger-unreadable', detail: `spend folder: ${code ?? 'unknown error'}` };
  }
  const owners = ownerOf ?? defaultSpendOwnerLookup(stateRoot, identity);
  const entries: GatewaySpendEntry[] = [];
  for (const name of names) {
    const key = name.slice(0, -'.json'.length);
    let raw: unknown;
    try {
      raw = JSON.parse(readFileSync(join(paths.spend, name), 'utf8')) as unknown;
    } catch (error: unknown) {
      const code = (error as NodeJS.ErrnoException | null)?.code;
      return { ok: false, reason: 'gateway-ledger-unreadable', detail: `${name}: ${code ?? 'not valid JSON'}` };
    }
    if (
      !isObject(raw)
      || typeof raw.spentUsd !== 'number'
      || !Number.isFinite(raw.spentUsd)
      || raw.spentUsd < 0
      || typeof raw.updatedAt !== 'string'
      || Number.isNaN(Date.parse(raw.updatedAt))
    ) {
      return { ok: false, reason: 'gateway-ledger-unreadable', detail: `${name}: damaged ledger` };
    }
    if (raw.key !== undefined && raw.key !== key) {
      return { ok: false, reason: 'gateway-ledger-unreadable', detail: `${name}: ledger key mismatch` };
    }
    let requestId: string | null = null;
    let runId: string | null = null;
    let readyId: string | null = null;
    if (key.startsWith('request-')) requestId = key.slice('request-'.length);
    else if (key.startsWith('run-')) runId = key.slice('run-'.length);
    else if (key.startsWith('ready-')) readyId = key.slice('ready-'.length);
    else return { ok: false, reason: 'gateway-ledger-unreadable', detail: `${name}: unknown ledger key` };
    if (requestId === '' || runId === '' || readyId === '') return { ok: false, reason: 'gateway-ledger-unreadable', detail: `${name}: empty ledger key` };
    const carriedUsd = typeof raw.carriedUsd === 'number' && Number.isFinite(raw.carriedUsd) && raw.carriedUsd >= 0 ? raw.carriedUsd : null;
    const usd = carriedUsd === null ? raw.spentUsd : Math.max(0, roundUsd(raw.spentUsd - carriedUsd));
    const runIds = isObject(raw.runs) ? Object.keys(raw.runs) : [];
    const owner = owners({ requestId, runId, readyId, runIds });
    entries.push({
      botId: owner?.botId ?? null,
      requestId,
      runId,
      readyId,
      usd,
      at: owner?.at ?? raw.updatedAt,
    });
  }
  return { ok: true, value: entries };
}

function writeLedger(paths: GatewayPaths, ledger: SpendLedger, now: Date): void {
  ensureFolders(paths);
  writePrivate(join(paths.spend, `${ledger.key}.json`), { ...ledger, updatedAt: now.toISOString() });
}

/**
 * Raise one ledger to a spend floor another host already reached on the same ready run, so a
 * re-claiming host counts that spend against its cap while reporting only its own. The raised
 * amount is recorded as carried spend, never as this host's spend. An absent or lower ledger is
 * written; one already at or above the floor is left untouched.
 */
export function raiseLedgerFloor(stateRoot: string, identity: string, key: string, floorUsd: number, now: Date = new Date()): void {
  if (!isSafeSegment(key) || !Number.isFinite(floorUsd) || floorUsd <= 0) return;
  const paths = gatewayPaths(stateRoot, identity);
  const ledger = readLedger(paths, key);
  if (ledger.spentUsd >= floorUsd) return;
  const carriedUsd = typeof ledger.carriedUsd === 'number' && Number.isFinite(ledger.carriedUsd) && ledger.carriedUsd >= 0 ? ledger.carriedUsd : 0;
  writeLedger(paths, {
    ...ledger,
    spentUsd: roundUsd(floorUsd),
    carriedUsd: roundUsd(carriedUsd + (floorUsd - ledger.spentUsd)),
  }, now);
}

function capReachedDetail(spent: number, cap: number): string {
  return `cap-reached: spent $${roundUsd(spent)} of $${cap}`;
}

/**
 * Why a capped run may not start, or null when it may. A run with no cap is never refused. A
 * cap needs a priced model, since spend on an unpriced one could not be counted against it.
 *
 * @returns `unpriced:<model>`, the ledger's own cap reason, `cap-reached: ...`, or null.
 */
export function capRefusal(input: { maxCostUsd: number | null; model: string | null; ledger: SpendLedger }): string | null {
  if (input.maxCostUsd === null) return null;
  const unpriced = unpricedSource(input.model);
  if (unpriced !== null) return unpriced;
  if (input.ledger.capped !== null) return input.ledger.capped.reason;
  if (input.ledger.spentUsd >= input.maxCostUsd) return capReachedDetail(input.ledger.spentUsd, input.maxCostUsd);
  return null;
}

/** Mark a ledger capped by one run, keeping the first reason a later refusal would repeat. */
function markCapped(paths: GatewayPaths, key: string, runId: string, reason: string, now: Date): void {
  const ledger = readLedger(paths, key);
  if (ledger.capped !== null) return;
  writeLedger(paths, { ...ledger, capped: { reason, runId, at: now.toISOString() } }, now);
}

/** Refuse one call at the cap: the ledger keeps its first cap reason, and the run counts the refusal so it ends cost-capped. */
function refuseAtCap(paths: GatewayPaths, token: TokenRecord, reason: string, now: Date): void {
  const ledger = readLedger(paths, token.ledgerKey);
  const run = { ...emptySpend(), ...(ledger.runs[token.runId] ?? {}) };
  run.refused += 1;
  const capped = ledger.capped ?? { reason, runId: token.runId, at: now.toISOString() };
  writeLedger(paths, { ...ledger, capped, runs: { ...ledger.runs, [token.runId]: run } }, now);
}

/**
 * The holds still in force. A hold whose record is broken or whose expiry has passed protects
 * nothing, so it is dropped rather than counted: only a live call can still spend.
 */
function liveHolds(ledger: SpendLedger, now: Date): Record<string, InflightCall> {
  const live: Record<string, InflightCall> = {};
  for (const [id, value] of Object.entries(ledger.inflight)) {
    if (!isObject(value)) continue;
    const { usd, expiresAt } = value;
    if (typeof usd !== 'number' || !Number.isFinite(usd) || usd < 0 || typeof expiresAt !== 'string') continue;
    const at = Date.parse(expiresAt);
    if (!Number.isFinite(at) || at <= now.getTime()) continue;
    live[id] = { runId: typeof value.runId === 'string' ? value.runId : '-', usd, expiresAt };
  }
  return live;
}

function heldUsd(holds: Record<string, InflightCall>): number {
  return roundUsd(Object.values(holds).reduce((sum, hold) => sum + hold.usd, 0));
}

/**
 * What one call may cost, read from the call itself: its prompt as sent, priced at four bytes a
 * token, plus the answer budget it declares, or a default when it declares none.
 *
 * @returns US dollars, or null when the model the call names has no price.
 */
export function callEstimateUsd(body: Buffer, model: string | null): number | null {
  let output = DEFAULT_OUTPUT_TOKENS;
  try {
    const parsed = JSON.parse(body.toString('utf8')) as unknown;
    const declared = isObject(parsed) ? [parsed.max_tokens, parsed.max_output_tokens].find((value) => typeof value === 'number' && Number.isFinite(value) && value >= 0) : undefined;
    if (typeof declared === 'number') output = declared;
  } catch {
    // A body that is not JSON declares no answer budget, so the default bounds it.
  }
  return priceUsage(model, { input: Math.ceil(body.length / BYTES_PER_TOKEN), cachedInput: 0, output });
}

/** Why a call was refused for the room its siblings hold, in the words the run record repeats. */
function inFlightDetail(held: number, holds: number, cap: number): string {
  return `cap-in-flight: ${holds === 1 ? '1 call' : `${holds} calls`} in flight reserve $${roundUsd(held)} of $${cap}`;
}

/** One call's hold, or why it could not take one. */
type Reserved = { ok: true; id: string; usd: number } | { ok: false; held: number; holds: number };

/**
 * Take one call's hold on its request's cap, in a single read, decide and write.
 *
 * Everything here is synchronous, so two calls that arrive together cannot both read the same
 * figure and both pass: the second one already sees the first one's hold. The room is what the
 * cap leaves after the spend already settled, so settled spend and every hold together never
 * pass the cap. A hold never exceeds that room, so a call that could cost more than the room
 * still runs alone instead of being refused before its run has spent anything.
 *
 * @returns The hold's id, or the room the calls in flight had already taken.
 */
function reserveCall(paths: GatewayPaths, token: TokenRecord, cap: number, estimateUsd: number, now: Date): Reserved {
  const ledger = readLedger(paths, token.ledgerKey);
  const holds = liveHolds(ledger, now);
  const room = roundUsd(cap - ledger.spentUsd);
  const usd = roundUsd(Math.min(estimateUsd, room));
  const held = heldUsd(holds);
  if (room <= 0 || roundUsd(held + usd) > room) {
    // The pruned table is written back, which is what drops the hold of a call that died.
    writeLedger(paths, { ...ledger, inflight: holds }, now);
    return { ok: false, held, holds: Object.keys(holds).length };
  }
  const id = randomBytes(8).toString('hex');
  writeLedger(paths, { ...ledger, inflight: { ...holds, [id]: { runId: token.runId, usd, expiresAt: token.expiresAt } } }, now);
  return { ok: true, id, usd };
}

/** Drop every hold one run still has: its token is revoked at that point, so no later call of it can be authorised. */
function releaseRunHolds(paths: GatewayPaths, ledgerKey: string, runId: string, now: Date): void {
  const ledger = readLedger(paths, ledgerKey);
  const held = liveHolds(ledger, now);
  const kept: Record<string, InflightCall> = {};
  for (const [id, hold] of Object.entries(held)) if (hold.runId !== runId) kept[id] = hold;
  if (Object.keys(kept).length !== Object.keys(held).length) writeLedger(paths, { ...ledger, inflight: kept }, now);
}

/**
 * Add one settled call to its run and request, and release the room it held, in one read and one
 * write, so two calls never lose a figure.
 *
 * A capped call that reached the provider and ended with no usage figure, because it was cut off,
 * closed early or answered without one, is charged the room it held. The provider may have billed
 * it, and charging nothing would let a child that abandons every answer run past the cap.
 */
function recordCall(paths: GatewayPaths, token: TokenRecord, call: { usd: number | null; unpriced: string | null; unreported: boolean; upstreamError: boolean; reservation: string | null; heldUsd: number | null }, now: Date): void {
  const ledger = readLedger(paths, token.ledgerKey);
  const inflight = liveHolds(ledger, now);
  if (call.reservation !== null) delete inflight[call.reservation];
  const charged = call.usd ?? (call.unreported && call.heldUsd !== null ? call.heldUsd : null);
  const run = { ...emptySpend(), ...(ledger.runs[token.runId] ?? {}) };
  run.calls += 1;
  if (charged !== null) run.spentUsd = roundUsd(run.spentUsd + charged);
  if (call.unpriced !== null) run.unpriced = call.unpriced;
  if (call.unreported) run.unreported += 1;
  if (call.upstreamError) run.upstreamErrors += 1;
  const spentUsd = charged === null ? ledger.spentUsd : roundUsd(ledger.spentUsd + charged);
  writeLedger(paths, { ...ledger, inflight, spentUsd, runs: { ...ledger.runs, [token.runId]: run } }, now);
}

// ───────────────────────────────────────────────────────────────────
// 5. RUN TOKENS
// ───────────────────────────────────────────────────────────────────

function tokenFile(paths: GatewayPaths, token: string): string {
  return join(paths.tokens, `${digest(token)}.json`);
}

/**
 * Mint a 256-bit token for one run and one provider, and index the run under its ledger so a
 * later resume of it finds the same ledger. Only the token's digest names its file.
 *
 * @returns The token value, which goes to the child's environment and to the caller's list of values to remove from output.
 */
export function mintRunToken(paths: GatewayPaths, record: TokenRecord): string {
  ensureFolders(paths);
  const token = randomBytes(32).toString('hex');
  writePrivate(tokenFile(paths, token), record);
  writePrivate(join(paths.runs, `${record.runId}.json`), { ledgerKey: record.ledgerKey });
  return token;
}

/** Remove a run token once its run has ended, so it opens nothing afterwards. */
export function revokeRunToken(paths: GatewayPaths, token: string): void {
  rmSync(tokenFile(paths, token), { force: true });
}

function readToken(paths: GatewayPaths, token: string): TokenRecord | null {
  const raw = readJson(tokenFile(paths, token));
  if (!isObject(raw) || typeof raw.runId !== 'string' || typeof raw.ledgerKey !== 'string' || typeof raw.expiresAt !== 'string') return null;
  if (raw.provider !== 'anthropic' && raw.provider !== 'openai') return null;
  // A cap the record does not spell out as a number or as none is not a cap this gateway can honour.
  const cap = raw.maxCostUsd ?? null;
  if (cap !== null && (typeof cap !== 'number' || !Number.isFinite(cap) || cap < 0)) return null;
  return { ...(raw as unknown as TokenRecord), maxCostUsd: cap };
}

// ───────────────────────────────────────────────────────────────────
// 6. DISPATCH SIDE
// ───────────────────────────────────────────────────────────────────

/**
 * Whether this identity's gateway answers, checked against the instance its endpoint file
 * names, so another process that took the port is never handed a run token.
 *
 * @returns The gateway's base URL, or `gateway-unavailable` naming what failed.
 */
export async function probeGateway(paths: GatewayPaths, timeoutMs = PROBE_TIMEOUT_MS): Promise<Result<string>> {
  const raw = readJson(paths.endpoint);
  if (!isObject(raw) || typeof raw.port !== 'number' || raw.host !== GATEWAY_HOST || typeof raw.instance !== 'string') {
    return { ok: false, reason: GATEWAY_UNAVAILABLE, detail: 'no gateway endpoint is recorded for this repository; install and enable the gateway job' };
  }
  const endpoint = raw as unknown as EndpointFile;
  const baseUrl = `http://${GATEWAY_HOST}:${endpoint.port}`;
  try {
    const answer = await fetch(`${baseUrl}/health`, { signal: AbortSignal.timeout(timeoutMs) });
    const body = (await answer.json()) as unknown;
    if (answer.status === 200 && isObject(body) && body.instance === endpoint.instance) return { ok: true, value: baseUrl };
    return { ok: false, reason: GATEWAY_UNAVAILABLE, detail: `the process on ${GATEWAY_HOST}:${endpoint.port} is not this repository's gateway` };
  } catch (error: unknown) {
    const cause = (error as { cause?: { code?: string } } | null)?.cause?.code ?? (error instanceof Error ? error.name : 'error');
    return { ok: false, reason: GATEWAY_UNAVAILABLE, detail: `no gateway answered on ${GATEWAY_HOST}:${endpoint.port} (${cause})` };
  }
}

/**
 * Make one routed run ready for dispatch, or refuse it before any child starts.
 *
 * The cap is checked first, so a request already at its cap, or a capped bot whose model has
 * no price, is refused even while the gateway is down. Then the gateway must answer; a routed
 * run never goes direct. The settle step revokes the token and reads what the run spent.
 *
 * @returns The child's environment and the settle step, or the refusal and its detail.
 */
export async function prepareGatewayRun(input: { route: GatewayRoute; kind: string; runId: string; boundSeconds: number; env: NodeJS.ProcessEnv }): Promise<GatewayPrepared> {
  const now = input.route.now ?? (() => new Date());
  const provider = gatewayProvider(input.kind);
  if (provider === null) return { kind: 'refused', reason: GATEWAY_UNAVAILABLE, detail: `the gateway does not front ${input.kind}` };
  const paths = gatewayPaths(input.route.stateRoot, input.route.identity);
  const ledgerKey = ledgerKeyFor(paths, {
    requestId: input.route.requestId,
    resumedRunId: input.route.resumedRunId,
    runId: input.runId,
    ledgerKey: input.route.ledgerKey ?? null,
  });
  const refusal = capRefusal({ maxCostUsd: input.route.maxCostUsd, model: input.route.model, ledger: readLedger(paths, ledgerKey) });
  if (refusal !== null) {
    if (input.route.maxCostUsd !== null && unpricedSource(input.route.model) === null) markCapped(paths, ledgerKey, input.runId, refusal, now());
    return { kind: 'refused', reason: COST_CAPPED, detail: refusal };
  }
  const probed = await probeGateway(paths);
  if (!probed.ok) return { kind: 'refused', reason: GATEWAY_UNAVAILABLE, detail: probed.detail ?? 'no gateway answered' };
  const expiresAt = new Date(now().getTime() + input.boundSeconds * 1000 + TOKEN_GRACE_MS).toISOString();
  const token = mintRunToken(paths, { runId: input.runId, provider, ledgerKey, maxCostUsd: input.route.maxCostUsd, expiresAt });
  const env = routedChildEnv(input.env, provider, probed.value, input.runId, token);
  const settle = (): GatewaySettlement => {
    const at = now();
    revokeRunToken(paths, token);
    const before = readLedger(paths, ledgerKey);
    const heldByRun = Object.values(liveHolds(before, at)).some((hold) => hold.runId === input.runId);
    // The run is over, so the room its calls held is not its to keep: a hold left by a call that
    // died with its gateway would otherwise refuse the request's next run a cap it has not spent.
    releaseRunHolds(paths, ledgerKey, input.runId, at);
    const ledger = readLedger(paths, ledgerKey);
    const spend = ledger.runs[input.runId];
    const capped = spend !== undefined && spend.refused > 0 ? ledger.capped?.reason ?? 'cap-reached' : null;
    // A call still holding room when the child ends may have been billed, so its figure is unknown.
    if (heldByRun) return { cost: { costUsd: null, costSource: 'unreported' }, capped };
    // Every call a routed child makes passes here, so a run that made none spent nothing.
    if (spend === undefined) return { cost: { costUsd: 0, costSource: 'gateway' }, capped };
    if (spend.unpriced !== null) return { cost: { costUsd: null, costSource: spend.unpriced }, capped };
    if (spend.unreported > 0) return { cost: { costUsd: null, costSource: 'unreported' }, capped };
    return { cost: { costUsd: spend.spentUsd, costSource: 'gateway' }, capped };
  };
  return { kind: 'routed', env, token, settle };
}

// ───────────────────────────────────────────────────────────────────
// 7. USAGE READING
// ───────────────────────────────────────────────────────────────────

/** A count: finite and not negative. Anything else reads as zero. */
function count(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0;
}

/** Anthropic usage: fresh input and cache writes bill as input, cache reads as cached input. */
function anthropicTokens(usage: Record<string, unknown>): TokenUsage {
  return {
    input: count(usage.input_tokens) + count(usage.cache_creation_input_tokens),
    cachedInput: count(usage.cache_read_input_tokens),
    output: count(usage.output_tokens),
  };
}

/** OpenAI Responses usage: its `input_tokens` already holds the cached share. */
function openaiTokens(usage: Record<string, unknown>): TokenUsage {
  const input = count(usage.input_tokens);
  const cached = isObject(usage.input_tokens_details) ? Math.min(count(usage.input_tokens_details.cached_tokens), input) : 0;
  return { input: input - cached, cachedInput: cached, output: count(usage.output_tokens) };
}

/**
 * Reads the usage of one answer as its bytes pass through. A streamed answer is read event by
 * event, keeping only the unfinished line; a plain JSON answer is kept up to a bound and read at
 * its end. Only usage counts and the model name are read, never any text.
 */
class UsageReader {
  private pending = '';
  private body: Buffer[] = [];
  private bodyBytes = 0;
  private tokens: TokenUsage | null = null;
  private model: string | null = null;

  constructor(private readonly provider: GatewayProvider, private readonly streamed: boolean) {}

  push(chunk: Buffer): void {
    if (!this.streamed) {
      this.bodyBytes += chunk.length;
      if (this.bodyBytes <= MAX_SCAN_BYTES) this.body.push(chunk);
      return;
    }
    const lines = (this.pending + chunk.toString('utf8')).split('\n');
    this.pending = lines.pop() ?? '';
    for (const line of lines) this.readEvent(line);
  }

  finish(): { tokens: TokenUsage; model: string | null } | null {
    if (this.streamed) {
      this.readEvent(this.pending);
    } else if (this.bodyBytes <= MAX_SCAN_BYTES) {
      try {
        this.readObject(JSON.parse(Buffer.concat(this.body).toString('utf8')) as unknown);
      } catch {
        // An answer that is not JSON carries no usage to read.
      }
    }
    return this.tokens === null ? null : { tokens: this.tokens, model: this.model };
  }

  private readEvent(line: string): void {
    const trimmed = line.trim();
    if (!trimmed.startsWith('data:')) return;
    let event: unknown;
    try {
      event = JSON.parse(trimmed.slice('data:'.length).trim());
    } catch {
      return;
    }
    if (!isObject(event)) return;
    if (this.provider === 'anthropic') {
      // The start carries the input counts and the model; each delta carries the output count so far.
      if (event.type === 'message_start' && isObject(event.message)) this.readObject(event.message);
      if (event.type === 'message_delta' && isObject(event.usage) && this.tokens !== null) this.tokens = { ...this.tokens, output: count(event.usage.output_tokens) };
    } else if (event.type === 'response.completed' && isObject(event.response)) {
      this.readObject(event.response);
    }
  }

  private readObject(value: unknown): void {
    if (!isObject(value)) return;
    if (typeof value.model === 'string' && value.model.trim() !== '') this.model = value.model;
    if (!isObject(value.usage)) return;
    this.tokens = this.provider === 'anthropic' ? anthropicTokens(value.usage) : openaiTokens(value.usage);
  }
}

// ───────────────────────────────────────────────────────────────────
// 8. SERVER
// ───────────────────────────────────────────────────────────────────

/** One refusal in the error shape the calling executor reads, so it reports the cause rather than a parse failure. */
function refuse(res: ServerResponse, provider: GatewayProvider | null, status: number, code: string, message: string): void {
  const body = provider === 'openai'
    ? { error: { type: code, code, message } }
    : { type: 'error', error: { type: code, message } };
  const text = JSON.stringify(body);
  res.writeHead(status, { 'content-type': 'application/json', 'content-length': Buffer.byteLength(text) });
  res.end(text);
}

/** The bearer a child sent: Claude Code sends its auth token as a bearer, and a key-style header is read too. */
function bearerOf(headers: IncomingHttpHeaders): string | null {
  const authorization = headers.authorization;
  if (typeof authorization === 'string' && authorization.startsWith('Bearer ')) return authorization.slice('Bearer '.length).trim() || null;
  const key = headers['x-api-key'];
  return typeof key === 'string' && key.trim() !== '' ? key.trim() : null;
}

function forwardedHeaders(headers: IncomingHttpHeaders): OutgoingHttpHeaders {
  const out: OutgoingHttpHeaders = {};
  for (const [name, value] of Object.entries(headers)) {
    if (value === undefined || DROPPED_HEADERS.has(name.toLowerCase())) continue;
    out[name] = value;
  }
  return out;
}

async function readBody(req: IncomingMessage): Promise<Buffer | null> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = chunk as Buffer;
    size += buffer.length;
    if (size > MAX_REQUEST_BYTES) return null;
    chunks.push(buffer);
  }
  return Buffer.concat(chunks);
}

/** The model a call names, read from its JSON body; null when the body names none. */
function requestModel(body: Buffer): string | null {
  try {
    const parsed = JSON.parse(body.toString('utf8')) as unknown;
    return isObject(parsed) && typeof parsed.model === 'string' ? parsed.model : null;
  } catch {
    return null;
  }
}

const ROUTE_PATTERN = /^\/r\/([^/]+)\/(anthropic|openai)(\/[^?]*)?(\?.*)?$/;

/**
 * Start the gateway on loopback.
 *
 * It writes its endpoint file once it listens and removes it when it closes, so dispatch finds
 * the port and can tell this instance from any other process that later takes it.
 *
 * @returns The listening gateway, or `gateway-bind-refused` for a non-loopback address, or
 *   `gateway-listen-failed` naming the socket error.
 */
export async function startGateway(options: GatewayOptions): Promise<Result<RunningGateway>> {
  const host = options.host ?? GATEWAY_HOST;
  if (host !== GATEWAY_HOST) {
    return { ok: false, reason: GATEWAY_BIND_REFUSED, detail: `the gateway binds ${GATEWAY_HOST} only, never ${host}` };
  }
  const now = options.now ?? (() => new Date());
  const paths = gatewayPaths(options.stateRoot, options.identity);
  const upstreams: Record<GatewayProvider, string> = { ...DEFAULT_UPSTREAMS, ...(options.upstreams ?? {}) };
  const instance = randomBytes(16).toString('hex');

  const handle = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const url = req.url ?? '/';
    if (req.method === 'GET' && url === '/health') {
      const text = JSON.stringify({ instance });
      res.writeHead(200, { 'content-type': 'application/json', 'content-length': Buffer.byteLength(text) });
      res.end(text);
      return;
    }
    const route = ROUTE_PATTERN.exec(url);
    if (route === null) {
      refuse(res, null, 404, 'route-unknown', 'route-unknown: a call goes to /r/<run>/<provider>/...');
      return;
    }
    const [, runId = '', provider = 'anthropic', rest = '', query = ''] = route;
    const providerName = provider as GatewayProvider;
    const bearer = bearerOf(req.headers);
    const token = bearer === null ? null : readToken(paths, bearer);
    // A token that is unknown, expired, another run's or another provider's opens nothing, and nothing is forwarded.
    if (token === null) {
      refuse(res, providerName, 401, 'token-unknown', 'token-unknown: this call carries no run token the gateway holds');
      return;
    }
    // An expiry this process cannot read is no expiry it can honour, so the token is refused rather than trusted.
    const expiresAt = Date.parse(token.expiresAt);
    if (!Number.isFinite(expiresAt) || expiresAt <= now().getTime()) {
      refuse(res, providerName, 401, 'token-expired', 'token-expired: the run this token was minted for is past its bound');
      return;
    }
    if (token.runId !== runId || token.provider !== providerName) {
      refuse(res, providerName, 401, 'token-scope', 'token-scope: this token belongs to another run or provider');
      return;
    }
    const key = options.keys[providerName];
    if (key === undefined || key === '') {
      refuse(res, providerName, 503, 'gateway-key-missing', `gateway-key-missing: no ${GATEWAY_KEY_SECRETS[providerName]} is stored in the vault`);
      return;
    }
    const body = await readBody(req);
    if (body === null) {
      refuse(res, providerName, 413, 'request-too-large', 'request-too-large: the call is larger than the gateway forwards');
      return;
    }
    const model = requestModel(body);
    let reservation: string | null = null;
    let heldUsd: number | null = null;
    if (token.maxCostUsd !== null) {
      const ledger = readLedger(paths, token.ledgerKey);
      // The run's pinned model was priced at dispatch, but a call may name another, which is checked on its own.
      const refusal = ledger.capped?.reason
        ?? unpricedSource(model)
        ?? (ledger.spentUsd >= token.maxCostUsd ? capReachedDetail(ledger.spentUsd, token.maxCostUsd) : null);
      if (refusal !== null) {
        refuseAtCap(paths, token, refusal, now());
        refuse(res, providerName, 402, 'cost_capped', `${COST_CAPPED}: ${refusal}`);
        return;
      }
      // The figure above is what the request has settled; the hold is what counts the calls still running.
      const reserved = reserveCall(paths, token, token.maxCostUsd, callEstimateUsd(body, model) ?? token.maxCostUsd, now());
      if (!reserved.ok) {
        const detail = inFlightDetail(reserved.held, reserved.holds, token.maxCostUsd);
        refuseAtCap(paths, token, detail, now());
        refuse(res, providerName, 402, 'cost_capped', `${COST_CAPPED}: ${detail}`);
        return;
      }
      reservation = reserved.id;
      heldUsd = reserved.usd;
    }
    forward({ req, res, body, provider: providerName, key, target: `${upstreams[providerName].replace(/\/$/, '')}${rest}${query}`, token, model, paths, now, reservation, heldUsd });
  };

  const server: Server = createServer((req, res) => {
    handle(req, res).catch((error: unknown) => {
      // The cause is named by its class alone: a message could quote a header or a body.
      const name = error instanceof Error ? error.name : 'error';
      if (!res.headersSent) refuse(res, null, 500, 'gateway-error', `gateway-error: ${name}`);
      else res.destroy();
    });
  });

  const listening = await new Promise<Result<number>>((resolveListen) => {
    server.once('error', (error: NodeJS.ErrnoException) => resolveListen({ ok: false, reason: 'gateway-listen-failed', detail: `${host}:${options.port ?? GATEWAY_PORT}: ${error.code ?? error.message}` }));
    server.listen(options.port ?? GATEWAY_PORT, host, () => {
      const address = server.address();
      resolveListen({ ok: true, value: typeof address === 'object' && address !== null ? address.port : 0 });
    });
  });
  if (!listening.ok) return listening;
  const port = listening.value;

  const identityBase = identityStatePaths(options.stateRoot, options.identity).base;
  const proxy = await startEgressProxy({
    ...(options.egress?.allow !== undefined
      ? { allow: buildEgressAllowlist({ extra: options.egress.allow }) }
      : { tokensDir: egressPaths(identityBase).tokens }),
    port: options.proxyPort ?? 0,
    now,
  });
  if (!proxy.ok) {
    await new Promise<void>((resolveClose) => {
      server.close(() => resolveClose());
      server.closeAllConnections();
    });
    return { ok: false, reason: proxy.reason, detail: proxy.detail };
  }
  const runningProxy: RunningEgressProxy = proxy.value;

  ensureFolders(paths);
  writePrivate(paths.endpoint, { host, port, proxyPort: runningProxy.port, instance, pid: process.pid, startedAt: now().toISOString() } satisfies EndpointFile);

  const close = async (): Promise<void> => {
    await runningProxy.close();
    await new Promise<void>((resolveClose) => {
      server.close(() => resolveClose());
      server.closeAllConnections();
    });
    // Only this instance's own record is removed, so a newer gateway's is left in place.
    const current = readJson(paths.endpoint);
    if (isObject(current) && current.instance === instance) rmSync(paths.endpoint, { force: true });
  };
  return { ok: true, value: { host, port, baseUrl: `http://${host}:${port}`, proxyPort: runningProxy.port, proxyUrl: runningProxy.url, close } };
}

/** Send one checked call upstream with the real key, pass the answer back as it arrives, and record what it cost. */
function forward(input: {
  req: IncomingMessage;
  res: ServerResponse;
  body: Buffer;
  provider: GatewayProvider;
  key: string;
  target: string;
  token: TokenRecord;
  model: string | null;
  paths: GatewayPaths;
  now: () => Date;
  /** The hold this call took on its cap, released by whichever of its endings arrives first. */
  reservation: string | null;
  /** What that hold reserved, charged when the call ends without a usage figure; null when uncapped. */
  heldUsd: number | null;
}): void {
  const { res, provider, token, paths, now, reservation, heldUsd } = input;
  const headers = forwardedHeaders(input.req.headers);
  if (provider === 'anthropic') headers['x-api-key'] = input.key;
  else headers.authorization = `Bearer ${input.key}`;
  headers['content-length'] = input.body.length;
  let settled = false;
  /**
   * Record the call once, whichever ending comes first, and release the room it held.
   *
   * @returns False when the call was already recorded, so the caller writes nothing more.
   */
  const settle = (call: { usd: number | null; unpriced: string | null; unreported: boolean; upstreamError: boolean }): boolean => {
    if (settled) return false;
    settled = true;
    recordCall(paths, token, { ...call, reservation, heldUsd }, now());
    return true;
  };
  const target = new URL(input.target);
  const send = target.protocol === 'https:' ? httpsRequest : httpRequest;
  const upstream = send(target, { method: input.req.method ?? 'POST', headers }, (answer) => {
    const status = answer.statusCode ?? 502;
    const streamed = String(answer.headers['content-type'] ?? '').includes('text/event-stream');
    const reader = new UsageReader(provider, streamed);
    const back: OutgoingHttpHeaders = {};
    for (const [name, value] of Object.entries(answer.headers)) {
      if (value !== undefined && !['connection', 'keep-alive', 'transfer-encoding'].includes(name.toLowerCase())) back[name] = value;
    }
    res.writeHead(status, back);
    answer.on('data', (chunk: Buffer) => {
      reader.push(chunk);
      // A child that went away mid-answer takes nothing more, and writing to its dead response would raise.
      if (!res.destroyed) res.write(chunk);
    });
    answer.on('end', () => {
      // The spend is written before the answer closes, so the child's next call already meets the new total.
      const usage = status >= 200 && status < 300 ? reader.finish() : null;
      const name = usage?.model ?? input.model;
      const usd = usage === null ? null : priceUsage(name, usage.tokens);
      settle({
        usd,
        unpriced: usage !== null && usd === null ? unpricedSource(name) : null,
        unreported: status >= 200 && status < 300 && usage === null,
        upstreamError: false,
      });
      res.end();
    });
    answer.on('error', () => {
      // An answer cut mid-stream may still be billed for what it produced, so its figure is not known.
      settle({ usd: null, unpriced: null, unreported: true, upstreamError: false });
      res.destroy();
    });
  });
  upstream.on('error', (error: NodeJS.ErrnoException) => {
    if (!settle({ usd: null, unpriced: null, unreported: false, upstreamError: true })) return;
    if (res.headersSent) {
      res.destroy();
      return;
    }
    refuse(res, provider, 502, 'upstream_unreachable', `upstream-unreachable: ${error.code ?? error.name}`);
  });
  // A child that gives up on the answer stops a call nobody reads, and frees the room it held at once.
  res.on('close', () => {
    if (!settle({ usd: null, unpriced: null, unreported: true, upstreamError: false })) return;
    upstream.destroy();
  });
  upstream.end(input.body);
}
