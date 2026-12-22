// ───────────────────────────────────────────────────────────────────
// MODULE: GitHub App Token Tests
// ───────────────────────────────────────────────────────────────────
//
// Minting, the granted scope, the per-run cache and its sweep, the named
// refusals, the credential helper and the github config block, all against a
// loopback fake of the GitHub API and a key pair generated for this file. No
// real App, key or token is used, and git runs with a temp HOME, no system
// config and its helper list reset, so no credential the host keeps is ever
// consulted.

import { spawn, spawnSync } from 'node:child_process';
import { createPrivateKey, sign } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { dirname, join, resolve } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { answerCredentialRequest, parseCredentialRequest, pinnedHelperContext } from '../lib/git-credential.js';
import {
  ensureRunToken,
  isRunTokenListener,
  mintInstallationToken,
  REMINT_MARGIN_MS,
  runTokenFile,
  signAppJwt,
  withRunToken,
} from '../lib/github-app.js';
import { DEFAULT_GITHUB_API_BASE, DEFAULT_GITHUB_KEY_SECRET_NAME, parseRepoConfig } from '../lib/repo-config.js';
import { runBot } from '../lib/runner.js';
import { setSecret } from '../lib/secrets.js';
import { BOTS_CLI, botWorld, deadPid, IDENTITY as WORLD_IDENTITY } from './runner-support.js';
import { cleanupTemp, isolatedEnv, tempDir, tempRepo, writeConfig } from './support.js';
import { generateTestKeyPair, startFakeGithub } from './support/fake-github.js';

import type { GithubConfig } from '../lib/repo-config.js';
import type { FakeGithub, FakeGithubOptions, TestKeyPair } from './support/fake-github.js';

// ───────────────────────────────────────────────────────────────────
// 1. FIXTURES
// ───────────────────────────────────────────────────────────────────

const IDENTITY = 'acme/widgets';
const APP_ID = 4242;
const INSTALLATION_ID = 77;
const RUN_ID = 'run-20261212-a';
const START = new Date('2026-12-12T10:00:00.000Z');
const RUNTIME = resolve(import.meta.dirname, '..');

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

async function fake(options: Partial<FakeGithubOptions> = {}): Promise<FakeGithub> {
  const started = await startFakeGithub({
    appId: APP_ID,
    installationId: INSTALLATION_ID,
    ...options,
    publicKey: options.publicKey ?? KEYS.publicKey,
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

const TOKEN_RECORD = {
  schemaVersion: 1,
  runId: RUN_ID,
  repository: IDENTITY,
  host: 'github.com',
  token: 'ghs_fixture',
  expiresAt: '2026-12-12T11:00:00.000Z',
  pid: process.pid,
};

/** Write a run token file by hand, for the cases that need a shape or a holder no mint produces. */
function writeTokenFile(stateRoot: string, record: Record<string, unknown>, mode = 0o600, identity = IDENTITY): string {
  const file = runTokenFile(stateRoot, identity, String(record.runId));
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  writeFileSync(file, JSON.stringify(record), { mode });
  chmodSync(file, mode);
  return file;
}

/** A process's start time as ps prints it, the second half of its identity beside the pid. */
function startOf(pid: number): string {
  return spawnSync('ps', ['-o', 'lstart=', '-p', String(pid)], { encoding: 'utf8' }).stdout.trim();
}

/**
 * Start a child that holds the run token inside withRunToken until it is signalled. The prelude
 * runs first, so a test can register a listener of its own ahead of the hold's.
 */
async function holdInChild(stateRoot: string, apiBase: string, prelude = ''): Promise<ReturnType<typeof spawn>> {
  const script = join(tempDir('bots-gh-script-'), 'hold.mjs');
  writeFileSync(script, [
    `import { withRunToken } from ${JSON.stringify(join(RUNTIME, 'lib', 'github-app.ts'))};`,
    prelude,
    'const [stateRoot, apiBase] = process.argv.slice(2);',
    `const github = { appId: ${APP_ID}, installationId: ${INSTALLATION_ID}, keySecret: ${JSON.stringify(DEFAULT_GITHUB_KEY_SECRET_NAME)}, apiBase };`,
    `await withRunToken({ stateRoot, identity: ${JSON.stringify(IDENTITY)}, runId: ${JSON.stringify(RUN_ID)}, repository: ${JSON.stringify(IDENTITY)}, github, env: {}, platform: 'linux' }, async () => {`,
    "  process.stdout.write('ready\\n');",
    '  await new Promise(() => setInterval(() => {}, 1000));',
    '});',
    '',
  ].join('\n'));
  const child = spawn(process.execPath, ['--import', 'tsx', script, stateRoot, apiBase], { cwd: RUNTIME });
  let err = '';
  child.stderr?.on('data', (chunk) => { err += String(chunk); });
  await new Promise<void>((settle, fail) => {
    child.stdout?.on('data', (chunk) => { if (String(chunk).includes('ready')) settle(); });
    child.on('close', () => fail(new Error(`holder ended early: ${err}`)));
  });
  return child;
}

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

  it('refuses a JWT whose header is not RS256 or whose issue time lies ahead', async () => {
    const api = await fake();
    const key = createPrivateKey(KEYS.privateKey);
    const nowSeconds = Math.floor(Date.now() / 1000);
    const part = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
    const header = part({ alg: 'HS256', typ: 'JWT' });
    const payload = part({ iat: nowSeconds - 60, exp: nowSeconds + 300, iss: APP_ID });
    const forged = `${header}.${payload}.${sign('sha256', Buffer.from(`${header}.${payload}`), key).toString('base64url')}`;
    const ahead = signAppJwt(APP_ID, key, new Date(Date.now() + 5 * 60_000));
    for (const jwt of [forged, ahead]) {
      const answer = await fetch(`${api.apiBase}/app/installations/${INSTALLATION_ID}/access_tokens`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${jwt}` },
        body: JSON.stringify({ repositories: ['widgets'] }),
      });
      expect(answer.status).toBe(401);
    }
    expect(api.requests.map((entry) => entry.refusal)).toEqual(['algorithm', 'issued-in-future']);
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
    expect(sent.header).toEqual({ alg: 'RS256', typ: 'JWT' });
    expect(sent.claims?.iss).toBe(APP_ID);
    const nowSeconds = Math.floor(Date.now() / 1000);
    expect(Number(sent.claims?.exp) - nowSeconds).toBeLessThanOrEqual(600);
    expect(sent.body).toEqual({ repositories: ['widgets'], permissions: { contents: 'write', pull_requests: 'write' } });
    expect(api.tokens[0].repositories).toEqual(['widgets']);
  });

  it.each(['pkcs1', 'pkcs8'] as const)('mints with a key stored as base64 of its %s DER form', async (type) => {
    const api = await fake();
    const der = createPrivateKey(KEYS.privateKey).export({ type, format: 'der' });
    const minted = await mintInstallationToken({ github: github(api.apiBase), privateKey: der.toString('base64'), repository: IDENTITY });
    expect(minted).toMatchObject({ ok: true });
    expect(api.requests.map((request) => request.refusal)).toEqual([null]);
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

  it('refuses a token whose granted repository or permissions differ from the request, and keeps no file', async () => {
    const cases: Array<Partial<FakeGithubOptions>> = [
      { account: 'other' },
      { grant: { fullNames: ['acme/widgets', 'acme/other'] } },
      { grant: { permissions: { contents: 'write', pull_requests: 'write', administration: 'write' } } },
      { grant: { permissions: { contents: 'read', pull_requests: 'write' } } },
      { grant: { permissions: { contents: 'write', pull_requests: 'write', metadata: 'write' } } },
    ];
    for (const options of cases) {
      const api = await fake(options);
      const stateRoot = stateWithKey();
      const held = await ensureRunToken({ stateRoot, identity: IDENTITY, runId: RUN_ID, repository: IDENTITY, github: github(api.apiBase), ...FILE_VAULT });
      expect(held, JSON.stringify(options)).toMatchObject({ ok: false, reason: 'github-auth-failed' });
      expect(held.ok ? '' : held.detail).toMatch(/scope/);
      expect(api.tokens).toHaveLength(1);
      expect(existsSync(runTokenFile(stateRoot, IDENTITY, RUN_ID))).toBe(false);
    }
  });

  it('refuses a redirect on the token request and never follows it', async () => {
    const target = await fake();
    const api = await fake({ redirectTokenTo: target.apiBase });
    const minted = await mintInstallationToken({ github: github(api.apiBase), privateKey: KEYS.privateKey, repository: IDENTITY });
    expect(minted).toMatchObject({ ok: false, reason: 'github-auth-failed' });
    expect(api.requests).toHaveLength(1);
    expect(target.requests).toHaveLength(0);
  });
});

describe('token sweep', () => {
  it('removes expired, dead-holder and leftover temp token files at a mint, and keeps a live run', async () => {
    const api = await fake({ now: () => START });
    const stateRoot = stateWithKey();
    const dead = deadPid();
    const expired = writeTokenFile(stateRoot, { ...TOKEN_RECORD, runId: 'run-expired', expiresAt: '2026-12-12T09:59:00.000Z', pid: process.ppid });
    const orphan = writeTokenFile(stateRoot, { ...TOKEN_RECORD, runId: 'run-dead', pid: dead });
    const temp = `${orphan}.${dead}.a1b2c3d4e5f6.tmp`;
    writeFileSync(temp, JSON.stringify(TOKEN_RECORD), { mode: 0o600 });
    const live = writeTokenFile(stateRoot, { ...TOKEN_RECORD, runId: 'run-live', pid: process.ppid, pidStart: startOf(process.ppid) });
    // A live pid whose start time differs is a reused pid, so its run is gone.
    const reused = writeTokenFile(stateRoot, { ...TOKEN_RECORD, runId: 'run-reused', pid: process.ppid, pidStart: 'Thu Jan  1 00:00:00 1970' });

    const held = await ensureRunToken({ stateRoot, identity: IDENTITY, runId: RUN_ID, repository: IDENTITY, github: github(api.apiBase), ...FILE_VAULT, now: START });
    expect(held.ok).toBe(true);
    expect([expired, orphan, temp, reused].filter((file) => existsSync(file))).toEqual([]);
    expect(existsSync(live)).toBe(true);
    const minted = JSON.parse(readFileSync(runTokenFile(stateRoot, IDENTITY, RUN_ID), 'utf8')) as { pid: number; pidStart: string };
    expect(minted).toMatchObject({ pid: process.pid, pidStart: startOf(process.pid) });
  });

  it('removes a dead run token file when a run starts, even one refused before dispatch', async () => {
    const world = botWorld();
    const orphan = writeTokenFile(world.stateRoot, { ...TOKEN_RECORD, runId: 'run-dead', repository: WORLD_IDENTITY, pid: deadPid() }, 0o600, WORLD_IDENTITY);
    const outcome = await runBot(world.input('no-such-bot'));
    expect(outcome.kind).toBe('refused');
    expect(existsSync(orphan)).toBe(false);
  });

  it('removes the token file when the process holding it is sent SIGTERM, then dies by that signal', async () => {
    const api = await fake();
    const stateRoot = stateWithKey();
    const child = await holdInChild(stateRoot, api.apiBase);
    const file = runTokenFile(stateRoot, IDENTITY, RUN_ID);
    expect(existsSync(file)).toBe(true);
    const ended = new Promise<NodeJS.Signals | null>((settle) => child.on('close', (_code, signal) => settle(signal)));
    child.kill('SIGTERM');
    expect(await ended).toBe('SIGTERM');
    expect(existsSync(file)).toBe(false);
  }, 60_000);

  it('removes the token file when an earlier SIGTERM listener calls process.exit first', async () => {
    const api = await fake();
    const stateRoot = stateWithKey();
    const child = await holdInChild(stateRoot, api.apiBase, "process.on('SIGTERM', () => process.exit(0));");
    const file = runTokenFile(stateRoot, IDENTITY, RUN_ID);
    expect(existsSync(file)).toBe(true);
    const ended = new Promise<number | null>((settle) => child.on('close', (code) => settle(code)));
    child.kill('SIGTERM');
    expect(await ended).toBe(0);
    expect(existsSync(file)).toBe(false);
  }, 60_000);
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
    expect(answer(stateRoot, request('acme/widgets.git', 'GitHub.COM'))).toEqual(expected);
    expect(answer(stateRoot, request('acme/other.git'))).toMatchObject({ ok: false, reason: 'credential-repository-refused' });
    expect(answer(stateRoot, request('acme/widgets/../other'))).toMatchObject({ ok: false, reason: 'credential-repository-refused' });
    for (const host of ['gitlab.com', 'github.com.evil.com', 'evilgithub.com', 'github.com:443']) {
      expect(answer(stateRoot, request('acme/widgets.git', host)), host).toMatchObject({ ok: false, reason: 'credential-host-refused' });
    }
    expect(answer(stateRoot, request('acme/widgets.git', 'github.com', 'http'))).toMatchObject({ ok: false, reason: 'credential-host-refused' });
    expect(answer(stateRoot, request(undefined))).toMatchObject({ ok: false, reason: 'credential-path-missing' });
  });

  it('serves no token that is expiring, expired, missing, readable by others or malformed', () => {
    const stateRoot = tempDir('bots-gh-state-');
    expect(answer(stateRoot, request('acme/widgets'))).toMatchObject({ ok: false, reason: 'run-token-missing' });
    writeTokenFile(stateRoot, TOKEN_RECORD);
    const expiry = Date.parse(TOKEN_RECORD.expiresAt);
    expect(answer(stateRoot, request('acme/widgets'), new Date(expiry - REMINT_MARGIN_MS - 1000)).ok).toBe(true);
    expect(answer(stateRoot, request('acme/widgets'), new Date(expiry - REMINT_MARGIN_MS + 1000))).toMatchObject({ ok: false, reason: 'run-token-expiring' });
    expect(answer(stateRoot, request('acme/widgets'), new Date(expiry))).toMatchObject({ ok: false, reason: 'run-token-expired' });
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

    const session = spawnSync(process.execPath, [BOTS_CLI, 'git-credential', 'get', '--run-id', RUN_ID], {
      cwd: clone, env: { ...env, AI_SESSION_CHILD: '1' }, input: 'protocol=https\nhost=github.com\npath=acme/widgets.git\n\n', encoding: 'utf8', timeout: 60_000,
    });
    expect(session.status).toBe(2);
    expect(session.stdout).toBe('');
  }, 120_000);

  it('takes its state root and identity only from the pinned environment, never from the checkout config', async () => {
    const api = await fake();
    const stateRoot = stateWithKey();
    const held = await ensureRunToken({ stateRoot, identity: IDENTITY, runId: RUN_ID, repository: IDENTITY, github: github(api.apiBase), ...FILE_VAULT });
    expect(held.ok).toBe(true);
    // A child can edit the config in its worktree. A key the parser refuses must not stop the helper,
    // and a stateRoot written there must not move it.
    const clone = tempRepo('https://github.com/acme/widgets.git');
    writeConfig(clone, { stateRoot: tempDir('bots-gh-other-'), identity: 'acme/other', bogus: true });
    const ask = (env: NodeJS.ProcessEnv) => spawnSync(process.execPath, [BOTS_CLI, 'git-credential', 'get', '--run-id', RUN_ID], {
      cwd: clone, env, input: 'protocol=https\nhost=github.com\npath=acme/widgets.git\n\n', encoding: 'utf8', timeout: 60_000,
    });
    const pinned = ask(helperEnv(stateRoot));
    expect(pinned.status).toBe(0);
    expect(pinned.stdout).toBe(`username=x-access-token\npassword=${api.tokens[0].token}\n`);

    const { SKILLED_BOTS_STATE_ROOT: _root, ...unpinned } = helperEnv(stateRoot);
    const refused = ask(unpinned);
    expect(refused.status).toBe(0);
    expect(refused.stdout).toBe('');
    expect(refused.stderr).toContain('git-credential-unpinned');

    expect(pinnedHelperContext({ SKILLED_BOTS_STATE_ROOT: stateRoot, SKILLED_BOTS_IDENTITY: IDENTITY })).toEqual({ ok: true, value: { stateRoot, identity: IDENTITY } });
    expect(pinnedHelperContext({ SKILLED_BOTS_STATE_ROOT: 'relative', SKILLED_BOTS_IDENTITY: IDENTITY })).toMatchObject({ ok: false, reason: 'git-credential-unpinned' });
    expect(pinnedHelperContext({ SKILLED_BOTS_STATE_ROOT: stateRoot, SKILLED_BOTS_IDENTITY: 'not-an-identity' })).toMatchObject({ ok: false, reason: 'git-credential-unpinned' });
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

  it('keeps the file while an overlapping holder of the same run still works', async () => {
    const api = await fake();
    const stateRoot = stateWithKey();
    const input = { stateRoot, identity: IDENTITY, runId: RUN_ID, repository: IDENTITY, github: github(api.apiBase), ...FILE_VAULT };
    const file = runTokenFile(stateRoot, IDENTITY, RUN_ID);
    const gate = () => {
      let open = () => {};
      const shut = new Promise<void>((settle) => { open = settle; });
      return { shut, open: () => open() };
    };
    const firstGate = gate();
    const secondGate = gate();
    let working = 0;
    const first = withRunToken(input, async () => { working += 1; await firstGate.shut; });
    const second = withRunToken(input, async () => { working += 1; await secondGate.shut; return existsSync(file); });
    await vi.waitFor(() => expect(working).toBe(2));

    firstGate.open();
    expect(await first).toEqual({ ok: true, value: undefined });
    expect(existsSync(file)).toBe(true);
    secondGate.open();
    expect(await second).toEqual({ ok: true, value: true });
    expect(existsSync(file)).toBe(false);
    expect(api.tokens).toHaveLength(1);
  });

  it('marks the signal listeners a hold adds, so a run handler can tell them from a listener of the process', async () => {
    const api = await fake();
    const stateRoot = stateWithKey();
    const input = { stateRoot, identity: IDENTITY, runId: RUN_ID, repository: IDENTITY, github: github(api.apiBase), ...FILE_VAULT };
    const before = new Set(process.listeners('SIGTERM'));
    const marked = await withRunToken(input, async () => process.listeners('SIGTERM').filter((listener) => !before.has(listener)).map((listener) => isRunTokenListener(listener)));
    expect(marked).toEqual({ ok: true, value: [true] });
    expect(isRunTokenListener(() => {})).toBe(false);
  });

  it('refuses a hold asked for after the process was told to end, mints nothing, and leaves the signal to end the process', async () => {
    const api = await fake();
    const stateRoot = stateWithKey();
    // The child's own SIGTERM listener stands in for a run's handler: it marks the process as
    // stopping, then a push step asks for a hold, and then the signal goes on.
    const script = join(tempDir('bots-gh-script-'), 'late-hold.mjs');
    writeFileSync(script, [
      `import { withRunToken } from ${JSON.stringify(join(RUNTIME, 'lib', 'github-app.ts'))};`,
      `import { markProcessStopping } from ${JSON.stringify(join(RUNTIME, 'lib', 'process-stop.ts'))};`,
      'const [stateRoot, apiBase] = process.argv.slice(2);',
      `const github = { appId: ${APP_ID}, installationId: ${INSTALLATION_ID}, keySecret: ${JSON.stringify(DEFAULT_GITHUB_KEY_SECRET_NAME)}, apiBase };`,
      'const onTerm = async () => {',
      "  markProcessStopping('SIGTERM');",
      "  const before = process.listenerCount('SIGTERM');",
      `  const held = await withRunToken({ stateRoot, identity: ${JSON.stringify(IDENTITY)}, runId: ${JSON.stringify(RUN_ID)}, repository: ${JSON.stringify(IDENTITY)}, github, env: {}, platform: 'linux' }, async () => 'pushed');`,
      "  process.stdout.write(JSON.stringify({ held, added: process.listenerCount('SIGTERM') - before }) + '\\n');",
      "  process.removeListener('SIGTERM', onTerm);",
      "  process.kill(process.pid, 'SIGTERM');",
      '};',
      "process.on('SIGTERM', onTerm);",
      "process.stdout.write('ready\\n');",
      'setInterval(() => {}, 1000);',
      '',
    ].join('\n'));
    const child = spawn(process.execPath, ['--import', 'tsx', script, stateRoot, api.apiBase], { cwd: RUNTIME });
    let out = '';
    child.stdout?.on('data', (chunk) => { out += String(chunk); });
    const exited = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((done) => child.once('exit', (code, signal) => done({ code, signal })));
    await vi.waitFor(() => expect(out).toContain('ready'), { timeout: 20_000 });
    child.kill('SIGTERM');
    expect(await exited).toEqual({ code: null, signal: 'SIGTERM' });

    const report = JSON.parse(out.split('\n').find((line) => line.startsWith('{')) ?? 'null') as { held: { ok: boolean; reason?: string }; added: number };
    expect(report.held).toMatchObject({ ok: false, reason: 'process-stopping' });
    expect(report.added).toBe(0);
    expect(api.tokens).toHaveLength(0);
    expect(existsSync(runTokenFile(stateRoot, IDENTITY, RUN_ID))).toBe(false);
  }, 60_000);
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
    for (const apiBase of ['http://api.example.com', 'http://localhost:8080', 'http://127.0.0.1.nip.io']) {
      expect(parseRepoConfig({ github: { appId: APP_ID, installationId: INSTALLATION_ID, apiBase } }), apiBase)
        .toMatchObject({ ok: false, reason: 'github.apiBase-invalid' });
    }
    expect(parseRepoConfig({ github: { appId: APP_ID, installationId: INSTALLATION_ID, apiBase: 'http://[::1]:8080' } }).ok).toBe(true);
    expect(parseRepoConfig({ github: { appId: APP_ID, installationId: INSTALLATION_ID, apiBase: 'http://127.0.0.1:8080/' } }))
      .toMatchObject({ ok: true, value: { github: { apiBase: 'http://127.0.0.1:8080' } } });
    expect(parseRepoConfig({ github: { appId: APP_ID, installationId: INSTALLATION_ID, token: 'x' } }))
      .toEqual({ ok: false, reason: 'unknown-key', detail: 'github.token' });
  });
});
