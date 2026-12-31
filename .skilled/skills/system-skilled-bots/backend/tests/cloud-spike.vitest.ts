// ───────────────────────────────────────────────────────────────────
// MODULE: Cloud Spike Harness Tests
// ───────────────────────────────────────────────────────────────────
//
// The spike harness starts one task on a vendor cloud surface and prints one
// JSON line with the id, URL and completion it got back. Every case runs it
// against the fake `claude` and `codex` beside it, or against a loopback fake
// of a scheduled task's API trigger, so nothing here reaches a vendor. The
// harness must refuse a real vendor binary or a non-loopback trigger without
// `--live`, and must never print the trigger token.

import { spawn } from 'node:child_process';
import { chmodSync, existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { delimiter, join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { cleanupTemp, tempDir } from './support.js';

const SCRIPT = resolve(import.meta.dirname, '..', 'scripts', 'cloud-spike.cjs');
const FAKES = resolve(import.meta.dirname, '..', 'scripts', 'cloud-spike-fakes');
const SYSTEM_PATH = ['/usr/bin', '/bin'];
const FAST = ['--poll-seconds', '0.05', '--max-seconds', '20'];
const TOKEN = 'sk-ant-oat01-spike-test-token-0123456789';
const RESULT_KEYS = ['vendor', 'id', 'url', 'state', 'finished'];

const servers: Server[] = [];
afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise((done) => server.close(done))));
  cleanupTemp();
});

interface Run { code: number | null; stdout: string; stderr: string }

/** Runs the harness with only the given environment, so no real vendor binary on the caller's PATH is reachable. */
function harness(args: string[], env: Record<string, string>): Promise<Run> {
  return new Promise((done, fail) => {
    const child = spawn(process.execPath, [SCRIPT, ...args], { env, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => { stdout += chunk; });
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.on('error', fail);
    child.on('close', (code) => done({ code, stdout, stderr }));
  });
}

function fakesPath(): string {
  return [FAKES, ...SYSTEM_PATH].join(delimiter);
}

function result(run: Run): Record<string, unknown> {
  const lines = run.stdout.trim().split('\n');
  expect(lines, run.stderr).toHaveLength(1);
  return JSON.parse(lines[0]);
}

/** A loopback stand-in for the /fire endpoint, which answers with the documented session fields. */
async function fakeTrigger(handler: (request: IncomingMessage, body: string, response: ServerResponse) => void, host = '127.0.0.1'): Promise<number> {
  const server = createServer((request, response) => {
    let body = '';
    request.on('data', (chunk) => { body += chunk; });
    request.on('end', () => handler(request, body, response));
  });
  servers.push(server);
  await new Promise<void>((done) => server.listen(0, host, done));
  return (server.address() as AddressInfo).port;
}

function fireUrl(port: number, host = '127.0.0.1'): string {
  return `http://${host}:${port}/v1/claude_code/routines/trig_fake/fire`;
}

/** What a fake recorded about its call: the task text it got, whether the trigger token was in its environment, and the codex env id. */
function probe(file: string): Record<string, string> {
  return Object.fromEntries(readFileSync(file, 'utf8').trim().split('\n').map((line) => line.split(/=(.*)/s).slice(0, 2)));
}

/** A port nothing listens on: bound once, then released. */
async function closedPort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address() as AddressInfo;
  await new Promise((done) => server.close(done));
  return port;
}

describe('claude cloud sessions', () => {
  it('starts a session and finishes when its Stop-hook reply file appears', async () => {
    const replies = tempDir('spike-replies-');
    const run = await harness(['--vendor', 'claude', '--task', 'noop', ...FAST], { PATH: fakesPath(), BOTS_SPIKE_REPLY_DIR: replies });
    expect(run.code, run.stderr).toBe(0);
    const out = result(run);
    for (const key of RESULT_KEYS) expect(out).toHaveProperty(key);
    expect(out).toMatchObject({ vendor: 'claude', id: 'session_01FAKECLOUDSPIKE0001', url: 'https://claude.ai/code/session_01FAKECLOUDSPIKE0001', state: 'done', finished: true, completion: 'reply-file' });
    expect(out).toMatchObject({ binary: join(realpathSync(FAKES), 'claude'), fake: true, live: false });
  });

  it('hands a task that starts with a dash over as task text, and never hands over the trigger token', async () => {
    const file = join(tempDir('spike-probe-'), 'probe');
    const run = await harness(['--vendor', 'claude', '--task=--version', ...FAST], { PATH: fakesPath(), FAKE_PROBE_FILE: file, BOTS_SPIKE_ROUTINE_TOKEN: TOKEN });
    expect(run.code, run.stderr).toBe(4);
    expect(probe(file)).toEqual({ task: '--version', token: '' });
  });

  it('reports started-unknown with the printed session when the start call is killed at its bound', async () => {
    const run = await harness(['--vendor', 'claude', '--task', 'noop', '--call-seconds', '0.5', ...FAST], { PATH: fakesPath(), FAKE_CLOUD_HANG: '1' });
    expect(run.code, run.stderr).toBe(5);
    const out = result(run);
    expect(out).toMatchObject({ state: 'started-unknown', sent: true, finished: false, id: 'session_01FAKECLOUDSPIKE0001', url: 'https://claude.ai/code/session_01FAKECLOUDSPIKE0001' });
    expect(String(out.reason)).toContain('killed by SIGKILL after 0.5s');
  });

  it('keeps a printed session as started-unknown when the CLI then exits 1', async () => {
    const run = await harness(['--vendor', 'claude', '--task', 'noop', ...FAST], { PATH: fakesPath(), FAKE_CLOUD_EXIT: '1' });
    expect(run.code, run.stderr).toBe(5);
    expect(result(run)).toMatchObject({ state: 'started-unknown', sent: true, id: 'session_01FAKECLOUDSPIKE0001', url: 'https://claude.ai/code/session_01FAKECLOUDSPIKE0001' });
  });

  it('keeps a printed session as started-unknown when the CLI then crashes by a signal', async () => {
    const run = await harness(['--vendor', 'claude', '--task', 'noop', ...FAST], { PATH: fakesPath(), FAKE_CLOUD_CRASH: '1' });
    expect(run.code, run.stderr).toBe(5);
    const out = result(run);
    expect(out).toMatchObject({ state: 'started-unknown', sent: true, id: 'session_01FAKECLOUDSPIKE0001' });
    expect(String(out.reason)).toContain('SIGSEGV');
  });

  it('keeps an ok: false answer as unavailable, since it proves no session was created', async () => {
    const run = await harness(['--vendor', 'claude', '--task', 'noop', ...FAST], { PATH: fakesPath(), FAKE_CLOUD_REFUSE: '1' });
    expect(run.code, run.stderr).toBe(3);
    const out = result(run);
    expect(out).toMatchObject({ state: 'unavailable', sent: true, id: null });
    expect(String(out.reason)).toContain('Session creation failed');
  });

  it('reports started-unknown, not unavailable, when the CLI exits 0 without a usable session id', async () => {
    const run = await harness(['--vendor', 'claude', '--task', 'noop', ...FAST], { PATH: fakesPath(), FAKE_CLOUD_BAD_ID: '1' });
    expect(run.code).toBe(5);
    const out = result(run);
    expect(out).toMatchObject({ state: 'started-unknown', finished: false, id: null, url: 'https://claude.ai/code/session_01FAKEBADID' });
    expect(out.raw).toContain('../session 01FAKE');
  });

  it('reports a started, unfinished session when no completion signal is configured', async () => {
    const run = await harness(['--vendor', 'claude', '--task', 'noop', ...FAST], { PATH: fakesPath() });
    expect(run.code).toBe(4);
    expect(result(run)).toMatchObject({ id: 'session_01FAKECLOUDSPIKE0001', state: 'started', finished: false, completion: 'none' });
  });

  it('times out when the reply file never appears', async () => {
    const run = await harness(['--vendor', 'claude', '--task', 'noop', '--poll-seconds', '0.05', '--max-seconds', '0.3'], {
      PATH: fakesPath(), BOTS_SPIKE_REPLY_DIR: tempDir('spike-replies-'), FAKE_CLOUD_NO_REPLY: '1',
    });
    expect(run.code).toBe(4);
    expect(result(run)).toMatchObject({ state: 'timeout', finished: false });
  });
});

describe('codex cloud tasks', () => {
  it('starts with cloud exec and polls cloud status until READY', async () => {
    const state = tempDir('spike-codex-');
    const run = await harness(['--vendor', 'codex', '--task', 'noop', '--codex-env', 'env-fake', ...FAST], { PATH: fakesPath(), FAKE_CODEX_STATE_DIR: state });
    expect(run.code, run.stderr).toBe(0);
    const out = result(run);
    for (const key of RESULT_KEYS) expect(out).toHaveProperty(key);
    // The fake answers PENDING (exit 1) first, so a finished result proves the harness kept polling past a nonzero status.
    expect(out).toMatchObject({ vendor: 'codex', id: 'task_e_fakecloudspike0001', url: 'https://chatgpt.com/codex/tasks/task_e_fakecloudspike0001', state: 'done', finished: true, polls: 2 });
    expect(out.raw).toMatch(/^\[READY\] /);
  });

  it('keeps the task id as started-unknown when status prints an unreadable label', async () => {
    const run = await harness(['--vendor', 'codex', '--task', 'noop', '--codex-env', 'env-fake', ...FAST], { PATH: fakesPath(), FAKE_CODEX_FINAL: 'BOGUS' });
    expect(run.code).toBe(5);
    expect(result(run)).toMatchObject({
      state: 'started-unknown', finished: false, polls: 1, id: 'task_e_fakecloudspike0001', url: 'https://chatgpt.com/codex/tasks/task_e_fakecloudspike0001',
    });
  });

  it('keeps the printed URL as started-unknown when exec exits 0 with a URL that does not parse', async () => {
    const run = await harness(['--vendor', 'codex', '--task', 'noop', '--codex-env', 'env-fake', ...FAST], { PATH: fakesPath(), FAKE_CODEX_BAD_URL: '1' });
    expect(run.code).toBe(5);
    expect(result(run)).toMatchObject({ state: 'started-unknown', id: null, url: 'https://[fake-not-a-host/codex/tasks/task_e_fakecloudspike0001' });
  });

  it('passes a task that starts with a dash after --, without the trigger token', async () => {
    const file = join(tempDir('spike-probe-'), 'probe');
    const run = await harness(['--vendor', 'codex', '--task=-x leading dash', '--codex-env', 'env-fake', ...FAST], {
      PATH: fakesPath(), FAKE_PROBE_FILE: file, BOTS_SPIKE_ROUTINE_TOKEN: TOKEN,
    });
    expect(run.code, run.stderr).toBe(0);
    expect(probe(file)).toEqual({ task: '-x leading dash', token: '', env: 'env-fake' });
  });

  it('binds the environment id to --env, so one that starts with a dash is never read as a flag', async () => {
    const file = join(tempDir('spike-probe-'), 'probe');
    const run = await harness(['--vendor', 'codex', '--task', 'noop', '--codex-env=-env-fake', ...FAST], { PATH: fakesPath(), FAKE_PROBE_FILE: file });
    expect(run.code, run.stderr).toBe(0);
    expect(probe(file)['env']).toBe('-env-fake');
  });

  it('refuses an environment id with characters no id has', async () => {
    const run = await harness(['--vendor', 'codex', '--task', 'noop', '--codex-env', 'env fake;x', ...FAST], { PATH: fakesPath() });
    expect(run.code).toBe(2);
    expect(run.stdout).toBe('');
    expect(run.stderr).toContain('--codex-env');
  });

  it('keeps a printed task URL as started-unknown when exec then exits 1', async () => {
    const run = await harness(['--vendor', 'codex', '--task', 'noop', '--codex-env', 'env-fake', ...FAST], { PATH: fakesPath(), FAKE_CODEX_EXEC_EXIT: '1' });
    expect(run.code, run.stderr).toBe(5);
    expect(result(run)).toMatchObject({
      state: 'started-unknown', sent: true, id: 'task_e_fakecloudspike0001', url: 'https://chatgpt.com/codex/tasks/task_e_fakecloudspike0001',
    });
  });

  it('keeps an exec usage error (exit 2, no URL) as unavailable, since it fails before any network call', async () => {
    const run = await harness(['--vendor', 'codex', '--task', 'noop', '--codex-env', 'env-fake', ...FAST], { PATH: fakesPath(), FAKE_CODEX_USAGE: '1' });
    expect(run.code, run.stderr).toBe(3);
    expect(result(run)).toMatchObject({ state: 'unavailable', sent: true, id: null });
  });

  it('maps an ERROR task to a finished, failed result', async () => {
    const run = await harness(['--vendor', 'codex', '--task', 'noop', '--codex-env', 'env-fake', ...FAST], { PATH: fakesPath(), FAKE_CODEX_FINAL: 'ERROR' });
    expect(run.code).toBe(1);
    expect(result(run)).toMatchObject({ state: 'failed', finished: true });
  });
});

describe('scheduled task API trigger', () => {
  it('fires with the bearer and beta header and never prints the token', async () => {
    const replies = tempDir('spike-replies-');
    const seen: { auth?: string; beta?: string; body?: string } = {};
    const url = fireUrl(await fakeTrigger((request, body, response) => {
      Object.assign(seen, { auth: request.headers.authorization, beta: request.headers['anthropic-beta'], body });
      writeFileSync(join(replies, 'session_01FAKEROUTINE0001.txt'), 'done\n');
      response.writeHead(200, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify({ type: 'routine_fire', claude_code_session_id: 'session_01FAKEROUTINE0001', claude_code_session_url: 'https://claude.ai/code/session_01FAKEROUTINE0001' }));
    }));
    const run = await harness(['--vendor', 'routine', '--task', 'noop', ...FAST], {
      PATH: SYSTEM_PATH.join(delimiter), BOTS_SPIKE_ROUTINE_URL: url, BOTS_SPIKE_ROUTINE_TOKEN: TOKEN, BOTS_SPIKE_REPLY_DIR: replies,
    });
    expect(run.code, run.stderr).toBe(0);
    expect(seen).toEqual({ auth: `Bearer ${TOKEN}`, beta: 'experimental-cc-routine-2026-04-01', body: '{"text":"noop"}' });
    expect(result(run)).toMatchObject({ vendor: 'routine', id: 'session_01FAKEROUTINE0001', state: 'done', finished: true });
    expect(run.stdout + run.stderr).not.toContain(TOKEN);
  });

  it('keeps the token out of a refusal that echoes it back', async () => {
    const url = fireUrl(await fakeTrigger((request, _body, response) => {
      response.writeHead(401, { 'Content-Type': 'text/plain' });
      response.end(`invalid token ${request.headers.authorization}`);
    }));
    const run = await harness(['--vendor', 'routine', '--task', 'noop', ...FAST], {
      PATH: SYSTEM_PATH.join(delimiter), BOTS_SPIKE_ROUTINE_URL: url, BOTS_SPIKE_ROUTINE_TOKEN: TOKEN,
    });
    expect(run.code).toBe(3);
    const out = result(run);
    expect(out).toMatchObject({ state: 'unavailable', finished: false, sent: true });
    expect(out.reason).toContain('HTTP 401');
    expect(run.stdout + run.stderr).not.toContain(TOKEN);
  });

  it('scrubs the token in its JSON-escaped, URL-encoded and base64 forms too', async () => {
    const odd = 'ab"cd\\ef/+spike-secret';
    const url = fireUrl(await fakeTrigger((request, _body, response) => {
      const auth = String(request.headers.authorization).replace(/^Bearer /, '');
      response.writeHead(401, { 'Content-Type': 'application/json' });
      response.end(`${JSON.stringify({ error: auth, encoded: encodeURIComponent(auth), b64: Buffer.from(auth).toString('base64') })}`);
    }));
    const run = await harness(['--vendor', 'routine', '--task', 'noop', ...FAST], {
      PATH: SYSTEM_PATH.join(delimiter), BOTS_SPIKE_ROUTINE_URL: url, BOTS_SPIKE_ROUTINE_TOKEN: odd,
    });
    expect(run.code).toBe(3);
    const printed = run.stdout + run.stderr;
    expect(String(result(run).reason)).toContain('[redacted]');
    for (const form of [odd, JSON.stringify(odd).slice(1, -1), JSON.stringify(JSON.stringify(odd)).slice(1, -1), encodeURIComponent(odd), Buffer.from(odd).toString('base64')]) {
      expect(printed).not.toContain(form);
    }
  });

  it('reports started-unknown when the trigger accepts the fire but returns no usable session id', async () => {
    const url = fireUrl(await fakeTrigger((_request, _body, response) => {
      response.writeHead(200, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify({ type: 'routine_fire', claude_code_session_url: 'https://claude.ai/code/session_01FAKENOID' }));
    }));
    const run = await harness(['--vendor', 'routine', '--task', 'noop', ...FAST], {
      PATH: SYSTEM_PATH.join(delimiter), BOTS_SPIKE_ROUTINE_URL: url, BOTS_SPIKE_ROUTINE_TOKEN: TOKEN,
    });
    expect(run.code).toBe(5);
    expect(result(run)).toMatchObject({ state: 'started-unknown', id: null, url: 'https://claude.ai/code/session_01FAKENOID' });
  });

  it('keeps a session named in a 5xx answer as started-unknown', async () => {
    const url = fireUrl(await fakeTrigger((_request, _body, response) => {
      response.writeHead(502, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify({ claude_code_session_id: 'session_01FAKEGATEWAY', claude_code_session_url: 'https://claude.ai/code/session_01FAKEGATEWAY' }));
    }));
    const run = await harness(['--vendor', 'routine', '--task', 'noop', ...FAST], {
      PATH: SYSTEM_PATH.join(delimiter), BOTS_SPIKE_ROUTINE_URL: url, BOTS_SPIKE_ROUTINE_TOKEN: TOKEN,
    });
    expect(run.code, run.stdout).toBe(5);
    expect(result(run)).toMatchObject({ state: 'started-unknown', sent: true, id: 'session_01FAKEGATEWAY', url: 'https://claude.ai/code/session_01FAKEGATEWAY' });
  });

  it('reports a token a header cannot carry as unavailable with sent false, and sends nothing', async () => {
    let hits = 0;
    const port = await fakeTrigger((_request, _body, response) => { hits += 1; response.end(); });
    const run = await harness(['--vendor', 'routine', '--task', 'noop', ...FAST], {
      PATH: SYSTEM_PATH.join(delimiter), BOTS_SPIKE_ROUTINE_URL: fireUrl(port), BOTS_SPIKE_ROUTINE_TOKEN: 'sk-ant-oat01-ctrl\u0001char',
    });
    expect(run.code, run.stdout).toBe(3);
    expect(result(run)).toMatchObject({ state: 'unavailable', sent: false });
    expect(hits).toBe(0);
  });

  it('reports a TLS handshake failure as unavailable with sent false', async () => {
    let hits = 0;
    const port = await fakeTrigger((_request, _body, response) => { hits += 1; response.end(); });
    const run = await harness(['--vendor', 'routine', '--task', 'noop', ...FAST], {
      PATH: SYSTEM_PATH.join(delimiter), BOTS_SPIKE_ROUTINE_URL: `https://127.0.0.1:${port}/fire`, BOTS_SPIKE_ROUTINE_TOKEN: TOKEN,
    });
    expect(run.code, run.stdout).toBe(3);
    expect(result(run)).toMatchObject({ state: 'unavailable', sent: false });
    expect(hits).toBe(0);
  });

  it('reports a port fetch itself blocks as unavailable with sent false', async () => {
    const run = await harness(['--vendor', 'routine', '--task', 'noop', ...FAST], {
      PATH: SYSTEM_PATH.join(delimiter), BOTS_SPIKE_ROUTINE_URL: 'http://127.0.0.1:6000/fire', BOTS_SPIKE_ROUTINE_TOKEN: TOKEN,
    });
    expect(run.code, run.stdout).toBe(3);
    const out = result(run);
    expect(out).toMatchObject({ state: 'unavailable', sent: false });
    expect(String(out.reason)).toContain('bad port');
  });

  it('reports unavailable with sent false when the connection is refused before anything went out', async () => {
    const run = await harness(['--vendor', 'routine', '--task', 'noop', ...FAST], {
      PATH: SYSTEM_PATH.join(delimiter), BOTS_SPIKE_ROUTINE_URL: fireUrl(await closedPort()), BOTS_SPIKE_ROUTINE_TOKEN: TOKEN,
    });
    expect(run.code, run.stdout).toBe(3);
    expect(result(run)).toMatchObject({ state: 'unavailable', sent: false });
  });

  it('reports started-unknown when the trigger received the fire and never answered', async () => {
    let received = '';
    const url = fireUrl(await fakeTrigger((_request, body) => { received = body; }));
    // A busy machine can need more than half a second before the request arrives.
    const run = await harness(['--vendor', 'routine', '--task', 'noop', '--call-seconds', '2', ...FAST], {
      PATH: SYSTEM_PATH.join(delimiter), BOTS_SPIKE_ROUTINE_URL: url, BOTS_SPIKE_ROUTINE_TOKEN: TOKEN,
    });
    expect(run.code, run.stdout).toBe(5);
    expect(received).toBe('{"text":"noop"}');
    expect(result(run)).toMatchObject({ state: 'started-unknown', sent: true, id: null });
  });

  it('reports started-unknown when a 2xx answer breaks off mid-body', async () => {
    const url = fireUrl(await fakeTrigger((request, _body, response) => {
      response.writeHead(200, { 'Content-Type': 'application/json', 'Content-Length': '500' });
      response.write('{"claude_code_session_id":"session_01FAKE');
      setTimeout(() => request.socket.destroy(), 20);
    }));
    const run = await harness(['--vendor', 'routine', '--task', 'noop', ...FAST], {
      PATH: SYSTEM_PATH.join(delimiter), BOTS_SPIKE_ROUTINE_URL: url, BOTS_SPIKE_ROUTINE_TOKEN: TOKEN,
    });
    expect(run.code, run.stdout).toBe(5);
    const out = result(run);
    expect(out).toMatchObject({ state: 'started-unknown', sent: true });
    expect(String(out.reason)).toContain('HTTP 200, then its body broke off');
  });

  it('never follows a redirect from a loopback trigger to a host the guard refuses', async () => {
    let reached = false;
    const refusedPort = await fakeTrigger((_request, _body, response) => {
      reached = true;
      response.writeHead(200, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify({ claude_code_session_id: 'session_01FAKEREDIRECTED' }));
    }, '::');
    const url = fireUrl(await fakeTrigger((_request, _body, response) => {
      response.writeHead(307, { Location: fireUrl(refusedPort, '[::ffff:127.0.0.1]') });
      response.end();
    }));
    const run = await harness(['--vendor', 'routine', '--task', 'noop', ...FAST], {
      PATH: SYSTEM_PATH.join(delimiter), BOTS_SPIKE_ROUTINE_URL: url, BOTS_SPIKE_ROUTINE_TOKEN: TOKEN,
    });
    expect(run.code).toBe(2);
    expect(run.stdout).toBe('');
    expect(run.stderr).toContain('HTTP 307');
    expect(reached).toBe(false);
  });

  it('trusts a loopback address, not the name localhost', async () => {
    let reached = false;
    const port = await fakeTrigger((_request, _body, response) => {
      reached = true;
      response.writeHead(500);
      response.end();
    });
    const run = await harness(['--vendor', 'routine', '--task', 'noop', ...FAST], {
      PATH: SYSTEM_PATH.join(delimiter), BOTS_SPIKE_ROUTINE_URL: fireUrl(port, 'localhost'), BOTS_SPIKE_ROUTINE_TOKEN: TOKEN,
    });
    expect(run.code).toBe(2);
    expect(run.stderr).toContain('not a loopback address');
    expect(reached).toBe(false);
  });

  it('refuses a non-loopback trigger without --live', async () => {
    const run = await harness(['--vendor', 'routine', '--task', 'noop'], {
      PATH: SYSTEM_PATH.join(delimiter), BOTS_SPIKE_ROUTINE_URL: 'https://api.anthropic.com/v1/claude_code/routines/trig_x/fire', BOTS_SPIKE_ROUTINE_TOKEN: TOKEN,
    });
    expect(run.code).toBe(2);
    expect(run.stdout).toBe('');
    expect(run.stderr.trim().split('\n')).toHaveLength(1);
    expect(run.stderr).toContain('--live');
  });
});

describe('live switch', () => {
  it('refuses a vendor binary outside the fakes folder without --live, and never runs it', async () => {
    const bin = tempDir('spike-real-');
    const marker = join(bin, 'ran');
    writeFileSync(join(bin, 'claude'), `#!/bin/sh\ntouch '${marker}'\n`);
    chmodSync(join(bin, 'claude'), 0o755);
    const run = await harness(['--vendor', 'claude', '--task', 'noop', ...FAST], { PATH: [bin, FAKES, ...SYSTEM_PATH].join(delimiter) });
    expect(run.code).toBe(2);
    expect(run.stdout).toBe('');
    expect(run.stderr.trim().split('\n')).toEqual([expect.stringContaining('pass --live')]);
    expect(existsSync(marker)).toBe(false);
  });

  it('refuses a fake first on PATH under --live, so a fake answer cannot pass as live evidence', async () => {
    const replies = tempDir('spike-replies-');
    const run = await harness(['--vendor', 'claude', '--task', 'noop', '--live', ...FAST], { PATH: fakesPath(), BOTS_SPIKE_REPLY_DIR: replies });
    expect(run.code).toBe(2);
    expect(run.stdout).toBe('');
    expect(run.stderr).toContain('is a spike fake');
    expect(existsSync(join(replies, 'session_01FAKECLOUDSPIKE0001.txt'))).toBe(false);
  });
});

describe('unavailable vendors', () => {
  it('reports a missing binary as unavailable with exit 3', async () => {
    const run = await harness(['--vendor', 'codex', '--task', 'noop', '--codex-env', 'env-fake'], { PATH: tempDir('spike-empty-') });
    expect(run.code).toBe(3);
    expect(run.stderr).toBe('');
    expect(result(run)).toMatchObject({ vendor: 'codex', state: 'unavailable', finished: false, sent: false, reason: 'codex was not found on PATH' });
  });

  it('reports a binary that exits nonzero without proof of rejection as started-unknown with its reason', async () => {
    const run = await harness(['--vendor', 'claude', '--task', 'noop'], { PATH: fakesPath(), FAKE_CLOUD_FAIL: '1' });
    expect(run.code).toBe(5);
    // An error line is not proof the vendor created nothing, so the run stays open for 008 to resolve.
    expect(result(run)).toMatchObject({ state: 'started-unknown', finished: false, sent: true, id: null });
    expect(String(result(run).reason)).toContain("disabled by your organization's policy");
  });
});
