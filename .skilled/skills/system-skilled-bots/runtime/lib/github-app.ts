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

import { createPrivateKey, sign } from 'node:crypto';
import { lstatSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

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
}

/** The slice of a fetch response a mint reads. */
export interface FetchResponseLike {
  status: number;
  json(): Promise<unknown>;
}

/** The slice of fetch a mint calls, so a test can count or fail requests. */
export type FetchLike = (
  url: string,
  init: { method: string; headers: Record<string, string>; body: string; signal: AbortSignal },
) => Promise<FetchResponseLike>;

/** Everything one mint needs. */
export interface MintInput {
  github: GithubConfig;
  /** The private key, as PEM text or as one line of base64 of that PEM. */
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

/** The folder under an identity's state that holds the run token files. */
export const RUN_TOKEN_FOLDER = 'git-tokens';

// A token is written into the credential protocol's key=value lines, so a value with a space,
// a line break or a control character could forge another line.
const TOKEN_PATTERN = /^[\x21-\x7e]+$/;

// ───────────────────────────────────────────────────────────────────
// 2. HELPERS
// ───────────────────────────────────────────────────────────────────

function refuse(reason: GithubRefusal, detail: string): { ok: false; reason: string; detail: string } {
  return { ok: false, reason, detail };
}

function base64url(value: Buffer | string): string {
  return Buffer.from(value).toString('base64url');
}

// The vault takes one line from a pipe, so a key stored by hand arrives as base64 of its PEM.
// One set through the API may keep its PEM lines.
function parsePrivateKey(value: string): Result<KeyObject> {
  const trimmed = value.trim();
  const pem = trimmed.startsWith('-----BEGIN') ? trimmed : Buffer.from(trimmed, 'base64').toString('utf8');
  try {
    const key = createPrivateKey(pem);
    if (key.asymmetricKeyType !== 'rsa') return refuse('github-app-key-missing', 'the stored key is not an RSA private key');
    return { ok: true, value: key };
  } catch {
    return refuse('github-app-key-missing', 'the stored value is not a PEM private key, or base64 of one');
  }
}

function errorCode(error: unknown): string {
  const cause = (error as { cause?: { code?: unknown } } | null)?.cause;
  if (typeof cause?.code === 'string') return cause.code;
  if (error instanceof Error && error.name === 'TimeoutError') return 'timeout';
  return error instanceof Error ? error.message : String(error);
}

function isTimeIso(value: unknown): value is string {
  return typeof value === 'string' && Number.isFinite(Date.parse(value));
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
  const { token, expires_at: expiresAt } = (body ?? {}) as { token?: unknown; expires_at?: unknown };
  if (typeof token !== 'string' || !TOKEN_PATTERN.test(token) || !isTimeIso(expiresAt)) {
    return refuse('github-auth-failed', 'the token response carries no usable token and expiry');
  }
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
    && isTimeIso(record.expiresAt);
  if (!shaped) return { ok: false, reason: 'run-token-unreadable', detail: 'the token file does not have the run token shape' };
  return { ok: true, value: record as RunToken };
}

/** Remove one run's token file. A file already gone is not an error. */
export function removeRunToken(stateRoot: string, identity: string, runId: string): void {
  if (!isSafeSegment(runId)) return;
  rmSync(runTokenFile(stateRoot, identity, runId), { force: true });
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
  const cached = readRunToken(input.stateRoot, input.identity, input.runId);
  if (cached.ok && cached.value.repository === input.repository && Date.parse(cached.value.expiresAt) - now.getTime() > REMINT_MARGIN_MS) {
    return cached;
  }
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
 * Hold a token for the length of one piece of run work, and remove its file when the work ends,
 * whether it returned or threw.
 *
 * @returns The work's value, or the mint refusal when no token could be had and the work never ran.
 */
export async function withRunToken<T>(input: RunTokenInput, work: (token: RunToken) => Promise<T>): Promise<Result<T>> {
  const held = await ensureRunToken(input);
  if (!held.ok) return held;
  try {
    return { ok: true, value: await work(held.value) };
  } finally {
    removeRunToken(input.stateRoot, input.identity, input.runId);
  }
}
