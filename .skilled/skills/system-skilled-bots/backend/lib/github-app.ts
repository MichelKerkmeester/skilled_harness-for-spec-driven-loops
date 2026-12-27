// ───────────────────────────────────────────────────────────────────
// MODULE: GitHub App Tokens
// ───────────────────────────────────────────────────────────────────
//
// A run pushes as a GitHub App, never with a personal token: a personal
// token outlives the run, reaches every repository its owner can, and a
// fine-grained one cannot read check runs. This module signs the App's JWT
// with the private key from the vault, trades it for an installation token
// that reaches one repository and lasts an hour, and keeps that token in one
// owner-only file named by the run id. Git reads the file only through the
// credential helper, so the token never sits in a clone's config, a remote
// URL, the environment, a run record or run output.
//
// The file is also the cache: a second ask inside one run reuses the token
// until five minutes before it expires, then mints a fresh one. Every
// failure removes the file, so a refused mint leaves nothing behind.
//
// A token file must not outlive its run, and a `finally` cannot promise that:
// a signal, a kill, an out-of-memory stop or a reboot all skip it. So each
// file records the pid that holds it, a hold removes its file on SIGTERM,
// SIGINT and SIGHUP before the signal is raised again (and on any exit), and every mint and
// every run start sweeps the folder for files that are past expiry or whose
// holder is gone, together with any temp file a crashed write left behind.

import { spawnSync } from 'node:child_process';
import { createPrivateKey, sign } from 'node:crypto';
import { lstatSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { PROCESS_STOPPING, processStopping } from './process-stop.js';
import { IDENTITY_PATTERN } from './repo-config.js';
import { resolveSecret } from './secrets.js';
import { identityStatePaths, isSafeSegment, writeStateFile } from './state-root.js';

import type { KeyObject } from 'node:crypto';

import type { GithubConfig, Result } from './repo-config.js';
import type { SecretStoreOptions } from './secrets.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The causes a mint is refused for. Each one leaves no token file behind. */
export type GithubRefusal = 'github-app-key-missing' | 'github-installation-not-found' | 'github-auth-failed';

/** The causes a run token file cannot be read for. */
export type RunTokenRefusal = 'run-token-missing' | 'run-token-unsafe' | 'run-token-unreadable';

/** One installation token as the API returned it. */
export interface InstallationToken {
  token: string;
  /** ISO time the token stops working, as the API reported it. */
  expiresAt: string;
}

/** The owner-only file that holds one run's token and the one repository it reaches. */
export interface RunToken extends InstallationToken {
  schemaVersion: 1;
  runId: string;
  /** The `owner/name` the token is scoped to, the only repository the helper answers for. */
  repository: string;
  host: typeof GITHUB_HOST;
  /** The process that holds the token, so a sweep can tell a live holder from a dead one. */
  pid: number;
  /** That process's start time as ps prints it, so a reused pid reads as dead. Null where ps cannot say. */
  pidStart: string | null;
}

/** The slice of a fetch response a mint reads. */
export interface FetchResponseLike {
  status: number;
  json(): Promise<unknown>;
}

/** The slice of fetch a mint calls, so a test can count or fail requests. */
export type FetchLike = (
  url: string,
  init: { method: string; headers: Record<string, string>; body: string; signal: AbortSignal; redirect: 'error' },
) => Promise<FetchResponseLike>;

/** Everything one mint needs. */
export interface MintInput {
  github: GithubConfig;
  /** The private key, as PEM text, or as one line of base64 of that PEM or of its DER bytes. */
  privateKey: string;
  /** The `owner/name` the token must reach, and nothing else. */
  repository: string;
  fetchImpl?: FetchLike;
  now?: Date;
}

/** Everything a run needs to hold a token: where its state lives, which run, and the App. */
export interface RunTokenInput extends SecretStoreOptions {
  stateRoot: string;
  identity: string;
  runId: string;
  repository: string;
  github: GithubConfig;
  fetchImpl?: FetchLike;
  now?: Date;
}

/** The only host a run token is ever served for. */
export const GITHUB_HOST = 'github.com';

/** The user name git sends with an installation token. */
export const TOKEN_USERNAME = 'x-access-token';

/** How long the App JWT lives. GitHub refuses one that lives longer than ten minutes. */
export const JWT_LIFETIME_SECONDS = 9 * 60;

/** How far the JWT's issue time is set back, so a host clock a little ahead is not refused. */
export const JWT_BACKDATE_SECONDS = 60;

/** How long before expiry a cached token is replaced, so no git command starts on a dying one. */
export const REMINT_MARGIN_MS = 5 * 60_000;

/** How long one mint may wait for the API before it is refused. */
export const MINT_TIMEOUT_MS = 10_000;

/** The least a push and a pull request need, and nothing more. */
export const TOKEN_PERMISSIONS = Object.freeze({ contents: 'write', pull_requests: 'write' });

/**
 * The permissions GitHub grants every App token whatever it asked for. A granted set may carry
 * these beside the requested ones and nothing else.
 */
export const IMPLICIT_PERMISSIONS: Readonly<Record<string, string>> = Object.freeze({ metadata: 'read' });

/** The folder under an identity's state that holds the run token files. */
export const RUN_TOKEN_FOLDER = 'git-tokens';

/** The signals a hold removes its token file on before letting the signal end the process. */
export const TOKEN_SIGNALS: readonly NodeJS.Signals[] = ['SIGTERM', 'SIGINT', 'SIGHUP'];

// A token is written into the credential protocol's key=value lines, so a value with a space,
// a line break or a control character could forge another line.
const TOKEN_PATTERN = /^[\x21-\x7e]+$/;

// The temp name writeStateFile gives a token file while it writes it: `<run-id>.json.<pid>.<hex>.tmp`.
const TEMP_FILE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*\.json\.(\d+)\.[0-9a-f]+\.tmp$/;

// How many withRunToken calls of this process hold each token file, so one that ends early never
// removes a file another still works with.
const holders = new Map<string, number>();

// The signal listeners token holds add. A run's own signal handler leaves the signal to a listener
// the process added for itself, and a hold's listener is not one: it removes its file and lets
// the signal go on to whoever ends the process.
const tokenListeners = new WeakSet<object>();

// This process's own start time, read once.
let ownStart: string | null | undefined;

// The mint in flight for each token file, so a second ask of one run waits for it.
const mints = new Map<string, Promise<Result<RunToken>>>();

// ───────────────────────────────────────────────────────────────────
// 2. HELPERS
// ───────────────────────────────────────────────────────────────────

function refuse(reason: GithubRefusal, detail: string): { ok: false; reason: string; detail: string } {
  return { ok: false, reason, detail };
}

function base64url(value: Buffer | string): string {
  return Buffer.from(value).toString('base64url');
}

// A DER key is one ASN.1 sequence, and no PEM text starts with that byte.
const DER_SEQUENCE_TAG = 0x30;

// The key tool writes DER as PKCS#1 or PKCS#8, depending on its version.
function derPrivateKey(der: Buffer): KeyObject {
  try {
    return createPrivateKey({ key: der, format: 'der', type: 'pkcs1' });
  } catch {
    return createPrivateKey({ key: der, format: 'der', type: 'pkcs8' });
  }
}

/**
 * Read an App private key from its stored form. The vault takes one line from a pipe, so a key
 * stored by hand arrives as base64 of its PEM, or of its DER bytes where the PEM is too long for
 * the keychain. One set through the API may keep its PEM lines.
 *
 * @returns The RSA key, or `github-app-key-missing`.
 */
export function parsePrivateKey(value: string): Result<KeyObject> {
  const trimmed = value.trim();
  const decoded = trimmed.startsWith('-----BEGIN') ? Buffer.from(trimmed, 'utf8') : Buffer.from(trimmed, 'base64');
  try {
    const key = decoded[0] === DER_SEQUENCE_TAG ? derPrivateKey(decoded) : createPrivateKey(decoded.toString('utf8'));
    if (key.asymmetricKeyType !== 'rsa') return refuse('github-app-key-missing', 'the stored key is not an RSA private key');
    return { ok: true, value: key };
  } catch {
    return refuse('github-app-key-missing', 'the stored value is not a PEM private key, base64 of one, or base64 of a DER key in PKCS#1 or PKCS#8');
  }
}

function errorCode(error: unknown): string {
  const cause = (error as { cause?: { code?: unknown; message?: unknown } } | null)?.cause;
  if (typeof cause?.code === 'string') return cause.code;
  if (typeof cause?.message === 'string') return cause.message;
  if (error instanceof Error && error.name === 'TimeoutError') return 'timeout';
  return error instanceof Error ? error.message : String(error);
}

function isTimeIso(value: unknown): value is string {
  return typeof value === 'string' && Number.isFinite(Date.parse(value));
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// A pid that answers signal 0 is alive. EPERM means it lives under another user, which is alive too.
function pidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error: unknown) {
    return (error as NodeJS.ErrnoException | null)?.code === 'EPERM';
  }
}

/**
 * A process's start time as `ps -o lstart=` prints it, on macOS and Linux alike. Null when ps is
 * missing or names no such process, and then the pid alone decides.
 */
export function processStartTime(pid: number): string | null {
  const read = spawnSync('ps', ['-o', 'lstart=', '-p', String(pid)], { encoding: 'utf8', timeout: 5_000 });
  const start = read.status === 0 && typeof read.stdout === 'string' ? read.stdout.trim() : '';
  return start === '' ? null : start;
}

// A holder is gone when its pid is dead, or alive under a start time other than the one recorded,
// which means the pid was reused after the holder ended.
function holderGone(pid: number, pidStart: string | null): boolean {
  if (!pidAlive(pid)) return true;
  if (pidStart === null) return false;
  const now = processStartTime(pid);
  return now !== null && now !== pidStart;
}

// GitHub honours the request body, but a token is only used once the response itself shows it
// reaches the one repository and no permission beyond the asked ones.
function scopeProblem(body: Record<string, unknown>, repository: string): string | null {
  if (body.repository_selection !== 'selected') return 'token scope: not limited to selected repositories';
  const repositories = body.repositories;
  const only = Array.isArray(repositories) && repositories.length === 1 ? (repositories[0] as { full_name?: unknown } | null) : null;
  if (typeof only?.full_name !== 'string' || only.full_name.toLowerCase() !== repository.toLowerCase()) {
    return `token scope: not exactly ${repository}`;
  }
  const granted = body.permissions;
  if (!isPlainObject(granted)) return 'token scope: no permissions reported';
  const requested: Record<string, string> = TOKEN_PERMISSIONS;
  for (const [name, level] of Object.entries(requested)) {
    if (granted[name] !== level) return `token scope: ${name} is not ${level}`;
  }
  for (const [name, level] of Object.entries(granted)) {
    if (Object.hasOwn(requested, name)) continue;
    if (IMPLICIT_PERMISSIONS[name] !== level) return `token scope: ${name} was granted beyond the request`;
  }
  return null;
}

// ───────────────────────────────────────────────────────────────────
// 3. JWT & MINT
// ───────────────────────────────────────────────────────────────────

/**
 * Sign the App JWT: RS256, issued by the App, alive for under ten minutes.
 *
 * @param appId - The App id or client id, the JWT issuer.
 * @param key - The App's private key.
 * @param now - The clock the issue and expiry times are read from.
 * @returns The compact JWT.
 */
export function signAppJwt(appId: number | string, key: KeyObject, now: Date = new Date()): string {
  const seconds = Math.floor(now.getTime() / 1000);
  const header = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = base64url(
    JSON.stringify({ iat: seconds - JWT_BACKDATE_SECONDS, exp: seconds + JWT_LIFETIME_SECONDS, iss: appId }),
  );
  const signature = sign('sha256', Buffer.from(`${header}.${payload}`), key);
  return `${header}.${payload}.${base64url(signature)}`;
}

/**
 * Trade a signed App JWT for an installation token that reaches one repository.
 *
 * @returns The token and its expiry, or `github-app-key-missing`, `github-installation-not-found`
 *   or `github-auth-failed`. A refusal's detail never carries the key, the JWT or a token.
 */
export async function mintInstallationToken(input: MintInput): Promise<Result<InstallationToken>> {
  if (!IDENTITY_PATTERN.test(input.repository)) return refuse('github-auth-failed', `${input.repository} is not owner/name`);
  const key = parsePrivateKey(input.privateKey);
  if (!key.ok) return key;
  const jwt = signAppJwt(input.github.appId, key.value, input.now);
  const fetchImpl: FetchLike = input.fetchImpl ?? (fetch as unknown as FetchLike);
  // The API takes repository names inside the installation's own account, without the owner.
  const name = input.repository.split('/')[1];
  let response: FetchResponseLike;
  try {
    response = await fetchImpl(`${input.github.apiBase}/app/installations/${input.github.installationId}/access_tokens`, {
      method: 'POST',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${jwt}`,
        'Content-Type': 'application/json',
        'User-Agent': 'skilled-bots',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      body: JSON.stringify({ repositories: [name], permissions: TOKEN_PERMISSIONS }),
      signal: AbortSignal.timeout(MINT_TIMEOUT_MS),
      // The token endpoint never redirects, so a redirect is refused rather than followed with the JWT.
      redirect: 'error',
    });
  } catch (error: unknown) {
    return refuse('github-auth-failed', `network: ${errorCode(error)}`);
  }
  if (response.status === 404) {
    return refuse('github-installation-not-found', `installation ${input.github.installationId} is not one this App can reach`);
  }
  if (response.status !== 201 && response.status !== 200) return refuse('github-auth-failed', `HTTP ${response.status}`);
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return refuse('github-auth-failed', 'the token response is not JSON');
  }
  if (!isPlainObject(body)) return refuse('github-auth-failed', 'the token response is not an object');
  const { token, expires_at: expiresAt } = body;
  if (typeof token !== 'string' || !TOKEN_PATTERN.test(token) || !isTimeIso(expiresAt)) {
    return refuse('github-auth-failed', 'the token response carries no usable token and expiry');
  }
  const problem = scopeProblem(body, input.repository);
  if (problem !== null) return refuse('github-auth-failed', problem);
  return { ok: true, value: { token, expiresAt } };
}

// ───────────────────────────────────────────────────────────────────
// 4. RUN TOKEN FILE
// ───────────────────────────────────────────────────────────────────

/** The token file of one run. Creates nothing. Throws `run-id-invalid` on an unsafe id. */
export function runTokenFile(stateRoot: string, identity: string, runId: string): string {
  if (!isSafeSegment(runId)) throw new Error('run-id-invalid');
  return join(identityStatePaths(stateRoot, identity).base, RUN_TOKEN_FOLDER, `${runId}.json`);
}

/**
 * Read one run's token file. A file any other user could read is refused, never served.
 *
 * @returns The run token, or `run-token-missing`, `run-token-unsafe` or `run-token-unreadable`.
 */
export function readRunToken(stateRoot: string, identity: string, runId: string): Result<RunToken> {
  if (!isSafeSegment(runId)) return { ok: false, reason: 'run-token-missing', detail: 'the run id is not a safe name' };
  const file = runTokenFile(stateRoot, identity, runId);
  let mode: number;
  try {
    const stat = lstatSync(file);
    if (!stat.isFile()) return { ok: false, reason: 'run-token-unsafe', detail: 'the token path is not a plain file' };
    mode = stat.mode;
  } catch (error: unknown) {
    const code = (error as NodeJS.ErrnoException | null)?.code;
    if (code === 'ENOENT') return { ok: false, reason: 'run-token-missing', detail: `no token for run ${runId}` };
    return { ok: false, reason: 'run-token-unreadable', detail: code ?? 'unknown error' };
  }
  if ((mode & 0o077) !== 0) return { ok: false, reason: 'run-token-unsafe', detail: 'the token file is readable by other users' };
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return { ok: false, reason: 'run-token-unreadable', detail: 'the token file is not valid JSON' };
  }
  const record = (parsed ?? {}) as Partial<RunToken>;
  const shaped = record.schemaVersion === 1
    && record.runId === runId
    && typeof record.repository === 'string'
    && IDENTITY_PATTERN.test(record.repository)
    && record.host === GITHUB_HOST
    && typeof record.token === 'string'
    && TOKEN_PATTERN.test(record.token)
    && isTimeIso(record.expiresAt)
    && Number.isInteger(record.pid)
    && Number(record.pid) > 0
    && (record.pidStart === undefined || record.pidStart === null || typeof record.pidStart === 'string');
  if (!shaped) return { ok: false, reason: 'run-token-unreadable', detail: 'the token file does not have the run token shape' };
  return { ok: true, value: { ...record, pidStart: record.pidStart ?? null } as RunToken };
}

/** Remove one run's token file. A file already gone is not an error. */
export function removeRunToken(stateRoot: string, identity: string, runId: string): void {
  if (!isSafeSegment(runId)) return;
  rmSync(runTokenFile(stateRoot, identity, runId), { force: true });
}

/**
 * Remove every token file of one identity that no live run can still use: one past its expiry,
 * one that does not read as a run token, one whose holder process is gone, one this process
 * wrote but no longer holds, and every temp file a crashed write left. A file another live
 * process holds stays. Never throws, so a sweep can never stop a mint or a run.
 *
 * @param options.keep - A run id whose file stays, the run a mint is about to reuse or replace.
 * @returns The names removed.
 */
export function sweepRunTokens(
  stateRoot: string,
  identity: string,
  options: { now?: Date; keep?: string } = {},
): string[] {
  const now = (options.now ?? new Date()).getTime();
  const folder = join(identityStatePaths(stateRoot, identity).base, RUN_TOKEN_FOLDER);
  let names: string[];
  try {
    names = readdirSync(folder);
  } catch {
    return [];
  }
  const removed: string[] = [];
  const drop = (name: string): void => {
    try {
      rmSync(join(folder, name), { force: true });
      removed.push(name);
    } catch {
      // A file that cannot be removed now is tried again by the next sweep.
    }
  };
  for (const name of names) {
    const temp = TEMP_FILE_PATTERN.exec(name);
    if (temp !== null) {
      // writeStateFile is synchronous, so this process has no write in flight while it sweeps.
      const pid = Number(temp[1]);
      if (pid === process.pid || !pidAlive(pid)) drop(name);
      continue;
    }
    if (!name.endsWith('.json')) continue;
    const runId = name.slice(0, -'.json'.length);
    if (runId === options.keep || holders.has(join(folder, name))) continue;
    const record = readRunToken(stateRoot, identity, runId);
    if (!record.ok || Date.parse(record.value.expiresAt) <= now) {
      drop(name);
      continue;
    }
    const { pid, pidStart } = record.value;
    if (pid === process.pid || holderGone(pid, pidStart)) drop(name);
  }
  return removed;
}

/**
 * Give a run a token for its one repository: the cached one while it has more than five minutes
 * left, else a fresh mint written to the run's owner-only file.
 *
 * @returns The run token, or a mint refusal, after which no token file exists for the run.
 * @throws Error `run-id-invalid` when the run id could escape its folder.
 */
export async function ensureRunToken(input: RunTokenInput): Promise<Result<RunToken>> {
  const now = input.now ?? new Date();
  // Named first, so an unsafe run id throws before any request is made.
  const file = runTokenFile(input.stateRoot, input.identity, input.runId);
  sweepRunTokens(input.stateRoot, input.identity, { now, keep: input.runId });
  const cached = readRunToken(input.stateRoot, input.identity, input.runId);
  if (cached.ok && cached.value.repository === input.repository && Date.parse(cached.value.expiresAt) - now.getTime() > REMINT_MARGIN_MS) {
    return cached;
  }
  // Two holds of one run that start together share one mint rather than racing two tokens.
  const pending = mints.get(file);
  if (pending !== undefined) return pending;
  const minting = mintRunToken(input, file, now);
  mints.set(file, minting);
  try {
    return await minting;
  } finally {
    mints.delete(file);
  }
}

async function mintRunToken(input: RunTokenInput, file: string, now: Date): Promise<Result<RunToken>> {
  const minted = await mintFromVault(input, now);
  if (!minted.ok) {
    removeRunToken(input.stateRoot, input.identity, input.runId);
    return minted;
  }
  const record: RunToken = {
    schemaVersion: 1,
    runId: input.runId,
    repository: input.repository,
    host: GITHUB_HOST,
    token: minted.value.token,
    expiresAt: minted.value.expiresAt,
    pid: process.pid,
    pidStart: ownStart === undefined ? (ownStart = processStartTime(process.pid)) : ownStart,
  };
  writeStateFile(file, record);
  return { ok: true, value: record };
}

async function mintFromVault(input: RunTokenInput, now: Date): Promise<Result<InstallationToken>> {
  const { env, platform, keychainPath } = input;
  const key = resolveSecret(input.stateRoot, input.identity, input.github.keySecret, { env, platform, keychainPath });
  if (!key.ok) {
    return refuse('github-app-key-missing', `the vault secret ${input.github.keySecret} could not be read: ${key.reason}`);
  }
  return mintInstallationToken({
    github: input.github,
    privateKey: key.value,
    repository: input.repository,
    fetchImpl: input.fetchImpl,
    now,
  });
}

/**
 * Whether a process signal listener is one a token hold added, so a reader of the process's
 * listeners can tell a hold's cleanup from a listener that ends the process its own way.
 */
export function isRunTokenListener(listener: object): boolean {
  return tokenListeners.has(listener);
}

/**
 * Hold a token for the length of one piece of run work, and remove its file when the work ends,
 * whether it returned or threw. Holds of one run in this process are counted, so the file goes
 * when the last of them ends. While a hold lasts, SIGTERM, SIGINT and SIGHUP remove the file
 * first, and the signal is raised again once no other listener of the process is left to act on it.
 * Any exit during the hold, a process.exit called by another listener included, removes the file too.
 *
 * The token is minted once per hold. Work that may outlive the five-minute margin before expiry
 * calls ensureRunToken again before each git command, because the credential helper serves no
 * token inside that margin.
 *
 * A process already told to end starts no hold: it mints nothing, adds no listener and runs no
 * work, so a push cannot begin after the stop and the signal is not held up by a hold's listener.
 *
 * @returns The work's value, the mint refusal when no token could be had and the work never ran,
 *   or `process-stopping` when the process was told to end before the hold began.
 * @throws Error `run-id-invalid` when the run id could escape its folder, and whatever the work throws.
 */
export async function withRunToken<T>(input: RunTokenInput, work: (token: RunToken) => Promise<T>): Promise<Result<T>> {
  const stopping = processStopping();
  if (stopping !== null) return { ok: false, reason: PROCESS_STOPPING, detail: `the process was told to end by ${stopping}` };
  const file = runTokenFile(input.stateRoot, input.identity, input.runId);
  holders.set(file, (holders.get(file) ?? 0) + 1);
  const listeners = new Map<NodeJS.Signals, () => void>();
  // process.exit skips every finally, and another listener may call it before this hold's own
  // signal listener runs, so an exit listener removes the file too. It must stay synchronous.
  const onExit = (): void => {
    rmSync(file, { force: true });
  };
  process.on('exit', onExit);
  const detach = (): void => {
    for (const [signal, listener] of listeners) process.removeListener(signal, listener);
    listeners.clear();
    process.removeListener('exit', onExit);
  };
  for (const signal of TOKEN_SIGNALS) {
    const listener = (): void => {
      detach();
      rmSync(file, { force: true });
      if (process.listenerCount(signal) === 0) process.kill(process.pid, signal);
    };
    listeners.set(signal, listener);
    tokenListeners.add(listener);
    process.on(signal, listener);
  }
  const release = (): void => {
    detach();
    const left = (holders.get(file) ?? 1) - 1;
    if (left > 0) {
      holders.set(file, left);
      return;
    }
    holders.delete(file);
    rmSync(file, { force: true });
  };
  let held: Result<RunToken>;
  try {
    held = await ensureRunToken(input);
  } catch (error: unknown) {
    release();
    throw error;
  }
  if (!held.ok) {
    release();
    return held;
  }
  try {
    return { ok: true, value: await work(held.value) };
  } finally {
    release();
  }
}
