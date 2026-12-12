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
import { chmodSync, existsSync, writeFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { delimiter, join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { cleanupTemp, tempDir } from './support.js';

const SCRIPT = resolve(import.meta.dirname, '..', '..', 'scripts', 'cloud-spike.cjs');
const FAKES = resolve(import.meta.dirname, '..', '..', 'scripts', 'cloud-spike-fakes');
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
async function fakeTrigger(handler: (request: IncomingMessage, body: string, response: ServerResponse) => void): Promise<string> {
  const server = createServer((request, response) => {
    let body = '';
    request.on('data', (chunk) => { body += chunk; });
    request.on('end', () => handler(request, body, response));
  });
  servers.push(server);
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/claude_code/routines/trig_fake/fire`;
}

describe('claude cloud sessions', () => {
  it('starts a session and finishes when its Stop-hook reply file appears', async () => {
    const replies = tempDir('spike-replies-');
    const run = await harness(['--vendor', 'claude', '--task', 'noop', ...FAST], { PATH: fakesPath(), BOTS_SPIKE_REPLY_DIR: replies });
    expect(run.code, run.stderr).toBe(0);
    const out = result(run);
    for (const key of RESULT_KEYS) expect(out).toHaveProperty(key);
    expect(out).toMatchObject({ vendor: 'claude', id: 'session_01FAKECLOUDSPIKE0001', url: 'https://claude.ai/code/session_01FAKECLOUDSPIKE0001', state: 'done', finished: true, completion: 'reply-file' });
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
    const url = await fakeTrigger((request, body, response) => {
      Object.assign(seen, { auth: request.headers.authorization, beta: request.headers['anthropic-beta'], body });
      writeFileSync(join(replies, 'session_01FAKEROUTINE0001.txt'), 'done\n');
      response.writeHead(200, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify({ type: 'routine_fire', claude_code_session_id: 'session_01FAKEROUTINE0001', claude_code_session_url: 'https://claude.ai/code/session_01FAKEROUTINE0001' }));
    });
    const run = await harness(['--vendor', 'routine', '--task', 'noop', ...FAST], {
      PATH: SYSTEM_PATH.join(delimiter), BOTS_SPIKE_ROUTINE_URL: url, BOTS_SPIKE_ROUTINE_TOKEN: TOKEN, BOTS_SPIKE_REPLY_DIR: replies,
    });
    expect(run.code, run.stderr).toBe(0);
    expect(seen).toEqual({ auth: `Bearer ${TOKEN}`, beta: 'experimental-cc-routine-2026-04-01', body: '{"text":"noop"}' });
    expect(result(run)).toMatchObject({ vendor: 'routine', id: 'session_01FAKEROUTINE0001', state: 'done', finished: true });
    expect(run.stdout + run.stderr).not.toContain(TOKEN);
  });

  it('keeps the token out of a refusal that echoes it back', async () => {
    const url = await fakeTrigger((request, _body, response) => {
      response.writeHead(401, { 'Content-Type': 'text/plain' });
      response.end(`invalid token ${request.headers.authorization}`);
    });
    const run = await harness(['--vendor', 'routine', '--task', 'noop', ...FAST], {
      PATH: SYSTEM_PATH.join(delimiter), BOTS_SPIKE_ROUTINE_URL: url, BOTS_SPIKE_ROUTINE_TOKEN: TOKEN,
    });
    expect(run.code).toBe(3);
    const out = result(run);
    expect(out).toMatchObject({ state: 'unavailable', finished: false });
    expect(out.reason).toContain('HTTP 401');
    expect(run.stdout + run.stderr).not.toContain(TOKEN);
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
});

describe('unavailable vendors', () => {
  it('reports a missing binary as unavailable with exit 3', async () => {
    const run = await harness(['--vendor', 'codex', '--task', 'noop', '--codex-env', 'env-fake'], { PATH: tempDir('spike-empty-') });
    expect(run.code).toBe(3);
    expect(run.stderr).toBe('');
    expect(result(run)).toMatchObject({ vendor: 'codex', state: 'unavailable', finished: false, reason: 'codex was not found on PATH' });
  });

  it('reports a binary that exits nonzero as unavailable with its reason', async () => {
    const run = await harness(['--vendor', 'claude', '--task', 'noop'], { PATH: fakesPath(), FAKE_CLOUD_FAIL: '1' });
    expect(run.code).toBe(3);
    expect(result(run)).toMatchObject({ state: 'unavailable', finished: false });
    expect(String(result(run).reason)).toContain("disabled by your organization's policy");
  });
});
