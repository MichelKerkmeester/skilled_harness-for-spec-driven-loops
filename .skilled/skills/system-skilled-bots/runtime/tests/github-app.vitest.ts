// ───────────────────────────────────────────────────────────────────
// MODULE: GitHub App Token Tests
// ───────────────────────────────────────────────────────────────────
//
// Minting, the per-run cache, the named refusals, the credential helper and
// the github config block, all against a loopback fake of the GitHub API and
// a key pair generated for this file. No real App, key or token is used, and
// git runs with a temp HOME, no system config and its helper list reset, so
// no credential the host keeps is ever consulted.

import { spawnSync } from 'node:child_process';
import { createPrivateKey } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { answerCredentialRequest, parseCredentialRequest } from '../lib/git-credential.js';
import {
  ensureRunToken,
  mintInstallationToken,
  REMINT_MARGIN_MS,
  runTokenFile,
  signAppJwt,
  withRunToken,
} from '../lib/github-app.js';
import { DEFAULT_GITHUB_API_BASE, DEFAULT_GITHUB_KEY_SECRET_NAME, parseRepoConfig } from '../lib/repo-config.js';
import { setSecret } from '../lib/secrets.js';
import { BOTS_CLI } from './runner-support.js';
import { cleanupTemp, isolatedEnv, tempDir, tempRepo } from './support.js';
import { generateTestKeyPair, startFakeGithub } from './support/fake-github.js';

import type { GithubConfig } from '../lib/repo-config.js';
import type { FakeGithub, TestKeyPair } from './support/fake-github.js';

// ───────────────────────────────────────────────────────────────────
// 1. FIXTURES
// ───────────────────────────────────────────────────────────────────

const IDENTITY = 'acme/widgets';
const APP_ID = 4242;
const INSTALLATION_ID = 77;
const RUN_ID = 'run-20261212-a';
const START = new Date('2026-12-12T10:00:00.000Z');

/** The vault options that keep every read and write on the file store. */
const FILE_VAULT = { env: {}, platform: 'linux' as const };

const KEYS: TestKeyPair = generateTestKeyPair();
const OTHER_KEYS: TestKeyPair = generateTestKeyPair();

const fakes: FakeGithub[] = [];

afterEach(async () => {
  for (const fake of fakes.splice(0)) await fake.close();
  cleanupTemp();
});

/** A clock a test moves by hand. */
function clock(start: Date = START): { now: () => Date; advance: (ms: number) => void } {
  let at = start.getTime();
  return { now: () => new Date(at), advance: (ms) => { at += ms; } };
}

async function fake(options: { publicKey?: string; now?: () => Date } = {}): Promise<FakeGithub> {
  const started = await startFakeGithub({
    appId: APP_ID,
    installationId: INSTALLATION_ID,
    publicKey: options.publicKey ?? KEYS.publicKey,
    now: options.now,
  });
  fakes.push(started);
  return started;
}

function github(apiBase: string, overrides: Partial<GithubConfig> = {}): GithubConfig {
  return { appId: APP_ID, installationId: INSTALLATION_ID, keySecret: DEFAULT_GITHUB_KEY_SECRET_NAME, apiBase, ...overrides };
}

/** A state root whose vault holds the test key, as PEM or as the one line an operator pipes in. */
function stateWithKey(form: 'pem' | 'base64' = 'pem'): string {
  const stateRoot = tempDir('bots-gh-state-');
  const value = form === 'pem' ? KEYS.privateKey : Buffer.from(KEYS.privateKey).toString('base64');
  const set = setSecret({ stateRoot, identity: IDENTITY, name: DEFAULT_GITHUB_KEY_SECRET_NAME, value, store: 'file', setBy: null, ...FILE_VAULT });
  expect(set.ok).toBe(true);
  return stateRoot;
}

/** A loopback port nothing listens on. */
async function closedPort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((settle) => server.listen(0, '127.0.0.1', settle));
  const address = server.address();
  const port = typeof address === 'object' && address !== null ? address.port : 0;
  await new Promise<void>((settle) => server.close(() => settle()));
  return port;
}

/** Write a run token file by hand, for the helper cases that need a shape no mint produces. */
function writeTokenFile(stateRoot: string, record: Record<string, unknown>, mode = 0o600): string {
  const file = runTokenFile(stateRoot, IDENTITY, RUN_ID);
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  writeFileSync(file, JSON.stringify(record), { mode });
  chmodSync(file, mode);
  return file;
}

const TOKEN_RECORD = {
  schemaVersion: 1,
  runId: RUN_ID,
  repository: IDENTITY,
  host: 'github.com',
  token: 'ghs_fixture',
  expiresAt: '2026-12-12T11:00:00.000Z',
};

/** Every file under a folder, recursively. */
function filesUnder(root: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const path = join(root, entry.name);
    if (entry.isDirectory()) out.push(...filesUnder(path));
    else if (entry.isFile()) out.push(path);
  }
  return out;
}

/** The environment the CLI helper runs under: a temp HOME, the run's state root and identity pinned. */
function helperEnv(stateRoot: string): NodeJS.ProcessEnv {
  return { ...isolatedEnv(), SKILLED_BOTS_STATE_ROOT: stateRoot, SKILLED_BOTS_IDENTITY: IDENTITY, GIT_TERMINAL_PROMPT: '0' };
}

/** Ask git itself for a credential, with only the bots helper configured. */
function gitCredentialFill(clone: string, env: NodeJS.ProcessEnv, path: string): ReturnType<typeof spawnSync> {
  const helper = `!"${process.execPath}" "${BOTS_CLI}" git-credential --run-id ${RUN_ID}`;
  return spawnSync(
    'git',
    ['-c', 'credential.helper=', '-c', `credential.helper=${helper}`, '-c', 'credential.useHttpPath=true', 'credential', 'fill'],
    { cwd: clone, env, input: `protocol=https\nhost=github.com\npath=${path}\n\n`, encoding: 'utf8', timeout: 60_000 },
  );
}

// ───────────────────────────────────────────────────────────────────
// 2. TESTS
// ───────────────────────────────────────────────────────────────────

describe('fake GitHub API', () => {
  it('issues a token at the token endpoint and serves pulls and refs only to it', async () => {
    const api = await fake();
    const jwt = signAppJwt(APP_ID, createPrivateKey(KEYS.privateKey));
    const minted = await fetch(`${api.apiBase}/app/installations/${INSTALLATION_ID}/access_tokens`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${jwt}` },
      body: JSON.stringify({ repositories: ['widgets'] }),
    });
    expect(minted.status).toBe(201);
    const { token } = (await minted.json()) as { token: string };
    const auth = { Authorization: `token ${token}` };
    const pull = await fetch(`${api.apiBase}/repos/acme/widgets/pulls`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ head: 'bots/fix', base: 'main', title: 'Fix' }),
    });
    expect(pull.status).toBe(201);
    expect(api.pulls).toEqual([{ repository: 'acme/widgets', head: 'bots/fix', base: 'main', title: 'Fix', number: 1 }]);
    expect((await fetch(`${api.apiBase}/repos/acme/widgets/git/ref/heads/main`, { headers: auth })).status).toBe(200);
    expect((await fetch(`${api.apiBase}/repos/acme/other/git/ref/heads/main`, { headers: auth })).status).toBe(404);
  });
});

describe('minting', () => {
  it('signs the App JWT and scopes the token to the one repository', async () => {
    const api = await fake();
    const started = Date.now();
    const minted = await mintInstallationToken({ github: github(api.apiBase), privateKey: KEYS.privateKey, repository: IDENTITY });
    expect(Date.now() - started).toBeLessThan(2000);

    expect(minted).toEqual({ ok: true, value: { token: api.tokens[0].token, expiresAt: api.tokens[0].expiresAt } });
    expect(api.requests).toHaveLength(1);
    const [sent] = api.requests;
    expect(sent.path).toBe(`/app/installations/${INSTALLATION_ID}/access_tokens`);
    expect(sent.claims?.iss).toBe(APP_ID);
    const nowSeconds = Math.floor(Date.now() / 1000);
    expect(Number(sent.claims?.exp) - nowSeconds).toBeLessThanOrEqual(600);
    expect(sent.body).toEqual({ repositories: ['widgets'], permissions: { contents: 'write', pull_requests: 'write' } });
    expect(api.tokens[0].repositories).toEqual(['widgets']);
  });

  it('reuses the run token until five minutes before expiry, then mints again', async () => {
    const time = clock();
    const api = await fake({ now: time.now });
    const stateRoot = stateWithKey('base64');
    const input = { stateRoot, identity: IDENTITY, runId: RUN_ID, repository: IDENTITY, github: github(api.apiBase), ...FILE_VAULT };

    const first = await ensureRunToken({ ...input, now: time.now() });
    expect(first.ok).toBe(true);
    time.advance(30 * 60_000);
    const cached = await ensureRunToken({ ...input, now: time.now() });
    expect(cached).toEqual(first);
    expect(api.tokens).toHaveLength(1);

    // A run past the hour: inside the margin the cached token is replaced, never served.
    time.advance(30 * 60_000 - REMINT_MARGIN_MS + 1000);
    const fresh = await ensureRunToken({ ...input, now: time.now() });
    expect(api.tokens).toHaveLength(2);
    expect(fresh.ok && first.ok && fresh.value.token !== first.value.token).toBe(true);
    expect(fresh.ok && fresh.value.token).toBe(api.tokens[1].token);
    expect(JSON.parse(readFileSync(runTokenFile(stateRoot, IDENTITY, RUN_ID), 'utf8')).token).toBe(api.tokens[1].token);
  });

  it('refuses github-app-key-missing when the vault holds no key, and sends nothing', async () => {
    const api = await fake();
    const stateRoot = tempDir('bots-gh-state-');
    const held = await ensureRunToken({ stateRoot, identity: IDENTITY, runId: RUN_ID, repository: IDENTITY, github: github(api.apiBase), ...FILE_VAULT });
    expect(held).toMatchObject({ ok: false, reason: 'github-app-key-missing' });
    expect(api.requests).toHaveLength(0);
    expect(existsSync(runTokenFile(stateRoot, IDENTITY, RUN_ID))).toBe(false);
  });

  it('refuses github-installation-not-found for an installation the App cannot reach', async () => {
    const api = await fake();
    const stateRoot = stateWithKey();
    const held = await ensureRunToken({
      stateRoot, identity: IDENTITY, runId: RUN_ID, repository: IDENTITY, github: github(api.apiBase, { installationId: 78 }), ...FILE_VAULT,
    });
    expect(held).toMatchObject({ ok: false, reason: 'github-installation-not-found' });
    expect(api.tokens).toHaveLength(0);
    expect(existsSync(runTokenFile(stateRoot, IDENTITY, RUN_ID))).toBe(false);
  });

  it('refuses github-auth-failed on a 401, and removes a token file left from earlier', async () => {
    const api = await fake({ publicKey: OTHER_KEYS.publicKey });
    const stateRoot = stateWithKey();
    const stale = writeTokenFile(stateRoot, { ...TOKEN_RECORD, expiresAt: START.toISOString() });
    const held = await ensureRunToken({ stateRoot, identity: IDENTITY, runId: RUN_ID, repository: IDENTITY, github: github(api.apiBase), ...FILE_VAULT, now: START });
    expect(held).toEqual({ ok: false, reason: 'github-auth-failed', detail: 'HTTP 401' });
    expect(api.tokens).toHaveLength(0);
    expect(existsSync(stale)).toBe(false);
  });

  it('refuses github-auth-failed with the network error when the API is unreachable', async () => {
    const stateRoot = stateWithKey();
    const apiBase = `http://127.0.0.1:${await closedPort()}`;
    const held = await ensureRunToken({ stateRoot, identity: IDENTITY, runId: RUN_ID, repository: IDENTITY, github: github(apiBase), ...FILE_VAULT });
    expect(held).toMatchObject({ ok: false, reason: 'github-auth-failed' });
    expect(held.ok ? '' : held.detail).toMatch(/^network: /);
    expect(existsSync(runTokenFile(stateRoot, IDENTITY, RUN_ID))).toBe(false);
  });
});

describe('credential helper', () => {
  const request = (path: string | undefined, host = 'github.com', protocol = 'https') => parseCredentialRequest(
    [`protocol=${protocol}`, `host=${host}`, ...(path === undefined ? [] : [`path=${path}`]), '', 'ignored=after-blank'].join('\n'),
  );
  const answer = (stateRoot: string, req: Record<string, string>, now = START) => answerCredentialRequest({ request: req, stateRoot, identity: IDENTITY, runId: RUN_ID, now });

  it('answers only the run repository on https://github.com', () => {
    const stateRoot = tempDir('bots-gh-state-');
    writeTokenFile(stateRoot, TOKEN_RECORD);
    const expected = { ok: true, value: `username=x-access-token\npassword=${TOKEN_RECORD.token}\n` };
    expect(answer(stateRoot, request('acme/widgets.git'))).toEqual(expected);
    expect(answer(stateRoot, request('/Acme/Widgets'))).toEqual(expected);
    expect(answer(stateRoot, request('acme/other.git'))).toMatchObject({ ok: false, reason: 'credential-repository-refused' });
    expect(answer(stateRoot, request('acme/widgets.git', 'gitlab.com'))).toMatchObject({ ok: false, reason: 'credential-host-refused' });
    expect(answer(stateRoot, request('acme/widgets.git', 'github.com', 'http'))).toMatchObject({ ok: false, reason: 'credential-host-refused' });
    expect(answer(stateRoot, request(undefined))).toMatchObject({ ok: false, reason: 'credential-path-missing' });
  });

  it('serves no token that is expired, missing, readable by others or malformed', () => {
    const stateRoot = tempDir('bots-gh-state-');
    expect(answer(stateRoot, request('acme/widgets'))).toMatchObject({ ok: false, reason: 'run-token-missing' });
    writeTokenFile(stateRoot, TOKEN_RECORD);
    expect(answer(stateRoot, request('acme/widgets'), new Date(TOKEN_RECORD.expiresAt))).toMatchObject({ ok: false, reason: 'run-token-expired' });
    writeTokenFile(stateRoot, TOKEN_RECORD, 0o644);
    expect(answer(stateRoot, request('acme/widgets'))).toMatchObject({ ok: false, reason: 'run-token-unsafe' });
    writeTokenFile(stateRoot, { ...TOKEN_RECORD, token: 'two words' });
    expect(answer(stateRoot, request('acme/widgets'))).toMatchObject({ ok: false, reason: 'run-token-unreadable' });
  });

  it('hands git the token through bots git-credential, and nothing for another repository', async () => {
    const api = await fake();
    const stateRoot = stateWithKey();
    const held = await ensureRunToken({ stateRoot, identity: IDENTITY, runId: RUN_ID, repository: IDENTITY, github: github(api.apiBase), ...FILE_VAULT });
    expect(held.ok).toBe(true);
    const clone = tempRepo('https://github.com/acme/widgets.git');
    const env = helperEnv(stateRoot);

    const filled = gitCredentialFill(clone, env, 'acme/widgets.git');
    expect(filled.status, String(filled.stderr)).toBe(0);
    expect(String(filled.stdout)).toContain('username=x-access-token\n');
    expect(String(filled.stdout)).toContain(`password=${api.tokens[0].token}\n`);

    const other = spawnSync(process.execPath, [BOTS_CLI, 'git-credential', 'get', '--run-id', RUN_ID], {
      cwd: clone, env, input: 'protocol=https\nhost=github.com\npath=acme/other.git\n\n', encoding: 'utf8', timeout: 60_000,
    });
    expect(other.status).toBe(0);
    expect(other.stdout).toBe('');
    expect(other.stderr).toContain('credential-repository-refused');

    const child = spawnSync(process.execPath, [BOTS_CLI, 'git-credential', 'get', '--run-id', RUN_ID], {
      cwd: clone, env: { ...env, SKILLED_BOT_RUN_ID: 'x' }, input: 'protocol=https\nhost=github.com\npath=acme/widgets.git\n\n', encoding: 'utf8', timeout: 60_000,
    });
    expect(child.status).toBe(2);
    expect(child.stdout).toBe('');
  }, 120_000);
});

describe('where the token lives', () => {
  it('finds the token only in the 0600 run token file after a mint and a git fill', async () => {
    const api = await fake();
    const stateRoot = stateWithKey();
    const clone = tempRepo('https://github.com/acme/widgets.git');
    const env = helperEnv(stateRoot);
    const held = await ensureRunToken({ stateRoot, identity: IDENTITY, runId: RUN_ID, repository: IDENTITY, github: github(api.apiBase), ...FILE_VAULT });
    if (!held.ok) throw new Error(held.reason);
    const { token } = held.value;
    const filled = gitCredentialFill(clone, env, 'acme/widgets.git');
    expect(filled.status).toBe(0);

    // The helper's stderr and git's own are what a run's output would carry.
    expect(String(filled.stderr)).not.toContain(token);
    const remote = spawnSync('git', ['-C', clone, 'config', '--list'], { env, encoding: 'utf8' });
    expect(remote.stdout).toContain('remote.origin.url=https://github.com/acme/widgets.git');
    expect(remote.stdout).not.toContain(token);

    const holders = [stateRoot, clone, String(env.HOME)]
      .flatMap((root) => filesUnder(root))
      .filter((file) => readFileSync(file).includes(token));
    const tokenFile = runTokenFile(stateRoot, IDENTITY, RUN_ID);
    expect(holders).toEqual([tokenFile]);
    expect(statSync(tokenFile).mode & 0o777).toBe(0o600);
  }, 120_000);
});

describe('run end', () => {
  it('removes the run token file when the work fails, and when it succeeds', async () => {
    const api = await fake();
    const stateRoot = stateWithKey();
    const input = { stateRoot, identity: IDENTITY, runId: RUN_ID, repository: IDENTITY, github: github(api.apiBase), ...FILE_VAULT };
    const file = runTokenFile(stateRoot, IDENTITY, RUN_ID);

    await expect(withRunToken(input, async () => {
      expect(existsSync(file)).toBe(true);
      throw new Error('push failed');
    })).rejects.toThrow('push failed');
    expect(existsSync(file)).toBe(false);

    const done = await withRunToken(input, async (token) => token.repository);
    expect(done).toEqual({ ok: true, value: IDENTITY });
    expect(existsSync(file)).toBe(false);
  });
});

describe('github config block', () => {
  it('fills the key secret and API defaults, and leaves a config without the block untouched', () => {
    const parsed = parseRepoConfig({ github: { appId: APP_ID, installationId: INSTALLATION_ID } });
    expect(parsed).toEqual(expect.objectContaining({ ok: true }));
    expect(parsed.ok && parsed.value.github).toEqual({
      appId: APP_ID, installationId: INSTALLATION_ID, keySecret: DEFAULT_GITHUB_KEY_SECRET_NAME, apiBase: DEFAULT_GITHUB_API_BASE,
    });
    const plain = parseRepoConfig({});
    expect(plain.ok && 'github' in plain.value).toBe(false);
  });

  it('refuses a block missing appId or installationId, a plain-http remote API and an unknown key', () => {
    expect(parseRepoConfig({ github: { installationId: INSTALLATION_ID } })).toEqual({ ok: false, reason: 'github.appId-invalid', detail: 'required' });
    expect(parseRepoConfig({ github: { appId: APP_ID } })).toEqual({ ok: false, reason: 'github.installationId-invalid', detail: 'required' });
    expect(parseRepoConfig({ github: { appId: APP_ID, installationId: INSTALLATION_ID, apiBase: 'http://api.example.com' } }))
      .toMatchObject({ ok: false, reason: 'github.apiBase-invalid' });
    expect(parseRepoConfig({ github: { appId: APP_ID, installationId: INSTALLATION_ID, apiBase: 'http://127.0.0.1:8080/' } }))
      .toMatchObject({ ok: true, value: { github: { apiBase: 'http://127.0.0.1:8080' } } });
    expect(parseRepoConfig({ github: { appId: APP_ID, installationId: INSTALLATION_ID, token: 'x' } }))
      .toEqual({ ok: false, reason: 'unknown-key', detail: 'github.token' });
  });
});
