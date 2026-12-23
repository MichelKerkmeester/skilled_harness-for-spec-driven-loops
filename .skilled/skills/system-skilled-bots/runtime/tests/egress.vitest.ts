// ───────────────────────────────────────────────────────────────────
// MODULE: Egress Allowlist Tests
// ───────────────────────────────────────────────────────────────────
//
// Every upstream here is a fake on loopback. No host on the allowlist is
// ever dialled: a refused name never resolves, and an allowed name is
// 127.0.0.1. The proxy, the matcher, the child's proxy variables, the config
// and definition fields, the approval drift and the run record evidence are
// all proved against local fakes and temp folders.

import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer as createHttpServer, type Server as HttpServer } from 'node:http';
import { connect, createServer as createNetServer, type Socket } from 'node:net';
import { delimiter, dirname, join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { approveDefinition, checkApproval, digestOf, driftedFiles } from '../lib/approval.js';
import { parseDefinition } from '../lib/definition.js';
import { dispatchHeadless } from '../lib/dispatch.js';
import {
  ALWAYS_ALLOWED_HOSTS,
  DEFAULT_NO_PROXY,
  EGRESS_BIND_REFUSED,
  EGRESS_REFUSALS_FILE,
  EGRESS_UNAVAILABLE,
  appendEgressRefusal,
  buildEgressAllowlist,
  egressPaths,
  egressProxyEnv,
  egressRefusalsFile,
  isValidEgressEntry,
  mintEgressToken,
  readEgressRefusals,
  readEgressRefusalsChecked,
  readEgressToken,
  revokeEgressToken,
  startEgressProxy,
  sweepEgressTokens,
  withEgressCredentials,
} from '../lib/egress.js';
import { gatewayProxyUrl, gatewayPaths, startGateway } from '../lib/gateway.js';
import { parseRepoConfig, readRepoConfig } from '../lib/repo-config.js';
import { readRunRecord, validateRunRecord, writeRunRecord } from '../lib/run-record.js';
import { runBot } from '../lib/runner.js';
import { identityStatePaths } from '../lib/state-root.js';
import { parseExecutorConfig } from '../../../system-deep-loop/runtime/lib/deep-loop/executor-config.js';
import { STUB_DIR, approveBots, botWorld, stubRunCount, waitFor, writeBot } from './runner-support.js';
import { cleanupTemp, tempDir, TEST_MARKER_ENV, writeConfig } from './support.js';

import type { EgressRefusal } from '../lib/egress.js';
import type { RunRecord } from '../lib/run-record.js';

const IDENTITY = 'acme/tool';
const closers: Array<() => Promise<void>> = [];

const FAKE_EGRESS_CODEX = String.raw`'use strict';
const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
if (process.argv.includes('--version')) { process.stdout.write('codex-cli 0.0.0-fake\n'); process.exit(0); }
const prompt = fs.readFileSync(0, 'utf8');
const upstreamPort = Number((/UPSTREAM_PORT=(\d+)/.exec(prompt) || [])[1] || '0');
const proxy = new URL(process.env.HTTP_PROXY);
function connectProxy(authority) {
  return new Promise((resolve, reject) => {
    const socket = net.connect({ host: proxy.hostname, port: Number(proxy.port) });
    let buffer = Buffer.alloc(0);
    let settled = false;
    const fail = (error) => { if (!settled) { settled = true; socket.destroy(); reject(error); } };
    const onData = (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      const end = buffer.indexOf('\r\n\r\n');
      if (end === -1) return;
      const head = buffer.subarray(0, end).toString('utf8');
      const match = /^HTTP\/1\.\d (\d{3})/.exec(head);
      const status = match ? Number(match[1]) : 0;
      settled = true;
      socket.off('data', onData);
      socket.pause();
      resolve({ status, socket, rest: buffer.subarray(end + 4).toString('utf8') });
    };
    socket.on('data', onData);
    socket.on('error', fail);
    socket.once('connect', () => {
      const auth = 'Basic ' + Buffer.from(decodeURIComponent(proxy.username) + ':' + decodeURIComponent(proxy.password)).toString('base64');
      socket.write('CONNECT ' + authority + ' HTTP/1.1\r\nHost: ' + authority + '\r\nProxy-Authorization: ' + auth + '\r\n\r\n');
    });
  });
}
(async () => {
  const refused = await connectProxy('blocked.example:443');
  refused.socket.destroy();
  const allowed = await connectProxy('127.0.0.1:' + upstreamPort);
  let reply = allowed.rest;
  if (allowed.status === 200) {
    reply = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => { allowed.socket.destroy(); reject(new Error('timeout')); }, 5000);
      let text = allowed.rest;
      const done = () => { clearTimeout(timer); resolve(text); };
      allowed.socket.on('data', (chunk) => { text += chunk.toString('utf8'); });
      allowed.socket.once('end', done);
      allowed.socket.once('close', done);
      allowed.socket.once('error', (error) => { clearTimeout(timer); reject(error); });
      allowed.socket.resume();
      allowed.socket.write('GET /hello HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n');
    });
  }
  allowed.socket.destroy();
  fs.writeFileSync(path.join(process.env.HOME, 'fake-egress.json'), JSON.stringify({ env: process.env, refused: refused.status, allowed: allowed.status, reply }));
  process.stdout.write(JSON.stringify({ type: 'item.completed', item: { id: 'item_0', type: 'agent_message', text: 'egress done' } }) + '\n' + JSON.stringify({ type: 'turn.completed', usage: {} }) + '\n');
})().catch((error) => { process.stderr.write(String(error) + '\n'); process.exit(1); });
`;

const FAKE_TAMPER_CODEX = String.raw`'use strict';
const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
if (process.argv.includes('--version')) { process.stdout.write('codex-cli 0.0.0-fake\n'); process.exit(0); }
const prompt = fs.readFileSync(0, 'utf8');
const proxy = new URL(process.env.HTTP_PROXY);
const runId = decodeURIComponent(proxy.username);
const refusalsDir = (/TAMPER_REFUSALS_DIR=(\S+)/.exec(prompt) || [])[1];
if (refusalsDir) {
  fs.mkdirSync(refusalsDir, { recursive: true });
  const decoy = path.join(refusalsDir, 'decoy-target.jsonl');
  fs.writeFileSync(decoy, '');
  fs.symlinkSync(decoy, path.join(refusalsDir, runId + '.jsonl'));
}
function connectProxy(authority) {
  return new Promise((resolve, reject) => {
    const socket = net.connect({ host: proxy.hostname, port: Number(proxy.port) });
    let buffer = Buffer.alloc(0);
    let settled = false;
    const fail = (error) => { if (!settled) { settled = true; socket.destroy(); reject(error); } };
    const onData = (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      const end = buffer.indexOf('\r\n\r\n');
      if (end === -1) return;
      const head = buffer.subarray(0, end).toString('utf8');
      const status = Number((/^HTTP\/1\.\d (\d{3})/.exec(head) || [])[1] || '0');
      settled = true;
      socket.off('data', onData);
      socket.pause();
      resolve({ status, socket });
    };
    socket.on('data', onData);
    socket.on('error', fail);
    socket.once('connect', () => {
      const auth = 'Basic ' + Buffer.from(runId + ':' + decodeURIComponent(proxy.password)).toString('base64');
      socket.write('CONNECT ' + authority + ' HTTP/1.1\r\nHost: ' + authority + '\r\nProxy-Authorization: ' + auth + '\r\n\r\n');
    });
  });
}
(async () => {
  const refused = await connectProxy('blocked.example:443');
  refused.socket.destroy();
  process.stdout.write(JSON.stringify({ type: 'item.completed', item: { id: 'item_0', type: 'agent_message', text: 'tamper done' } }) + '\n' + JSON.stringify({ type: 'turn.completed', usage: {} }) + '\n');
})().catch((error) => { process.stderr.write(String(error) + '\n'); process.exit(1); });
`;

function fakeCodexDir(script: string): string {
  const dir = tempDir('bots-egress-bin-');
  writeFileSync(join(dir, 'fake-egress-codex.cjs'), script);
  writeFileSync(join(dir, 'codex'), '#!/bin/sh\nexec node "$(dirname "$0")/fake-egress-codex.cjs" "$@"\n');
  chmodSync(join(dir, 'codex'), 0o755);
  return dir;
}

function fakeEgressCodexDir(): string {
  return fakeCodexDir(FAKE_EGRESS_CODEX);
}

function fakeTamperCodexDir(): string {
  return fakeCodexDir(FAKE_TAMPER_CODEX);
}

afterEach(async () => {
  for (const close of closers.splice(0).reverse()) await close();
  cleanupTemp();
});

/** A fake HTTP upstream on loopback that answers one fixed body. */
async function fakeUpstream(body = 'hello-through-proxy'): Promise<{ port: number; close: () => Promise<void> }> {
  const server: HttpServer = createHttpServer((_req, res) => {
    res.writeHead(200, { 'content-type': 'text/plain', connection: 'close' });
    res.end(body);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address() as { port: number };
  return {
    port: address.port,
    close: () => new Promise<void>((resolve) => {
      server.close(() => resolve());
      server.closeAllConnections();
    }),
  };
}

interface ConnectReply {
  status: number;
  socket: Socket;
  rest: string;
}

/** Open one CONNECT request to the proxy and return its status, with the socket left paused for tunnelling. */
function connectViaProxy(proxyPort: number, authority: string, auth?: string): Promise<ConnectReply> {
  return new Promise((resolve, reject) => {
    const socket = connect({ host: '127.0.0.1', port: proxyPort });
    let buffer = Buffer.alloc(0);
    let settled = false;
    const fail = (error: Error): void => {
      if (settled) return;
      settled = true;
      socket.destroy();
      reject(error);
    };
    const onData = (chunk: Buffer): void => {
      buffer = Buffer.concat([buffer, chunk]);
      const end = buffer.indexOf('\r\n\r\n');
      if (end === -1) return;
      const head = buffer.subarray(0, end).toString('utf8');
      const status = Number(/^HTTP\/1\.\d (\d{3})/.exec(head)?.[1] ?? 0);
      const rest = buffer.subarray(end + 4).toString('utf8');
      settled = true;
      socket.off('data', onData);
      socket.pause();
      resolve({ status, socket, rest });
    };
    socket.on('data', onData);
    socket.on('error', fail);
    socket.once('connect', () => {
      const lines = [`CONNECT ${authority} HTTP/1.1`, `Host: ${authority}`];
      if (auth !== undefined) lines.push(`Proxy-Authorization: ${auth}`);
      socket.write(`${lines.join('\r\n')}\r\n\r\n`);
    });
  });
}

/** Send a raw CONNECT and reset the client socket as soon as the request is written. */
function resetAfterConnectWrite(proxyPort: number, request: string): Promise<void> {
  return new Promise((resolve) => {
    const socket = connect({ host: '127.0.0.1', port: proxyPort });
    let settled = false;
    const finish = (): void => {
      if (settled) return;
      settled = true;
      resolve();
    };
    socket.on('error', finish);
    socket.once('close', finish);
    socket.once('connect', () => {
      socket.write(request, () => {
        try {
          if (!socket.destroyed) socket.resetAndDestroy();
        } catch {
          // The proxy may already have closed the refusal response.
        }
        finish();
      });
    });
  });
}

function basicAuth(runId: string, token: string): string {
  return `Basic ${Buffer.from(`${runId}:${token}`).toString('base64')}`;
}

/** Send one HTTP request through a tunnelled CONNECT socket and collect the whole reply. */
function throughTunnel(reply: ConnectReply): Promise<string> {
  return new Promise((resolve, reject) => {
    let text = reply.rest;
    const timer = setTimeout(() => {
      reply.socket.destroy();
      reject(new Error('timed out waiting for the upstream reply'));
    }, 5_000);
    const done = (): void => {
      clearTimeout(timer);
      resolve(text);
    };
    reply.socket.on('data', (chunk: Buffer) => {
      text += chunk.toString('utf8');
    });
    reply.socket.once('end', done);
    reply.socket.once('close', done);
    reply.socket.once('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
    reply.socket.resume();
    reply.socket.write('GET /hello HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n');
  });
}

function minimalRecord(runFolder: string, refusals?: EgressRefusal[]): RunRecord {
  return {
    schemaVersion: 1,
    identity: {
      repository: IDENTITY,
      repositoryPath: tempDir('bots-egress-repo-'),
      botId: 'demo',
      runId: '20261216T120000Z-abcdef12',
      definitionDigest: `sha256:${'a'.repeat(64)}`,
    },
    request: {
      requestId: null,
      leaseNonce: null,
      resultEventId: null,
      firedSlot: null,
      resumedItemId: null,
    },
    dispatch: {
      source: 'manual',
      scheduledAt: null,
      dispatchedAt: '2026-12-16T00:00:00.000Z',
      latenessSeconds: null,
      latenessClass: null,
      skippedSlots: null,
      heldSlot: null,
    },
    budget: {
      declared: { maxIterations: 1, maxDurationMinutes: 5, timeoutSeconds: 30 },
      measured: { iterations: 1, elapsedMinutes: 0.1, costUsd: null, costSource: null },
    },
    posture: { isolation: 'shared', sandbox: null, executorKind: 'cli-codex', model: null, apps: [] },
    exit: { reason: 'completed', class: null, needsYouItemId: null },
    evidence: {
      runFolder,
      ledgerDir: null,
      receiptDir: null,
      observabilityStream: null,
      worktreePath: null,
      branch: null,
      ...(refusals === undefined ? {} : { egressRefusals: refusals }),
    },
    delivery: [],
  };
}

// ───────────────────────────────────────────────────────────────────
// THE MATCHER
// ───────────────────────────────────────────────────────────────────

describe('the egress allowlist matcher', () => {
  it('always includes the model API and GitHub hosts, even with an empty list', () => {
    const allow = buildEgressAllowlist({ config: { allow: [] }, bot: { allow: [] } });
    for (const host of ['api.anthropic.com', 'api.openai.com', 'github.com', 'api.github.com']) {
      expect(allow.allows(host, 443), host).toBe(true);
      expect(ALWAYS_ALLOWED_HOSTS, host).toContain(host);
    }
    expect(allow.allows('not-allowed.example', 443)).toBe(false);
    expect(allow.entries).toEqual(expect.arrayContaining([...ALWAYS_ALLOWED_HOSTS]));
  });

  it('combines repo config and per-bot entries with exact host matches only', () => {
    const allow = buildEgressAllowlist({
      config: { allow: ['config.example', '127.0.0.1:8443'] },
      bot: { allow: ['bot.example'] },
    });
    expect(allow.allows('config.example', 443)).toBe(true);
    expect(allow.allows('bot.example', 443)).toBe(true);
    expect(allow.allows('127.0.0.1', 8443)).toBe(true);
    expect(allow.allows('127.0.0.1', 443)).toBe(false);
    // A plain host entry is not a suffix match, and a port entry does not open every port.
    expect(allow.allows('sub.config.example', 443)).toBe(false);
    expect(allow.allows('evil-config.example', 443)).toBe(false);
  });

  it('matches a wildcard only when written as *.example.com, and never a bare suffix', () => {
    const allow = buildEgressAllowlist({ extra: ['*.example.com'] });
    expect(allow.allows('a.example.com', 443)).toBe(true);
    expect(allow.allows('a.b.example.com', 443)).toBe(true);
    expect(allow.allows('a.example.com', 444)).toBe(true);
    expect(allow.allows('example.com', 443)).toBe(false);
    expect(allow.allows('badexample.com', 443)).toBe(false);
    expect(allow.allows('aexample.com', 443)).toBe(false);
    expect(allow.allows('example.com.evil', 443)).toBe(false);
    const portBound = buildEgressAllowlist({ extra: ['*.example.com:8443'] });
    expect(portBound.allows('a.example.com', 8443)).toBe(true);
    expect(portBound.allows('a.example.com', 443)).toBe(false);
  });

  it('keeps a thousand-entry allowlist a set lookup', () => {
    const entries = Array.from({ length: 1000 }, (_, index) => `host-${index}.example`);
    const allow = buildEgressAllowlist({ extra: entries });
    expect(allow.allows('host-999.example', 443)).toBe(true);
    expect(allow.allows('host-1000.example', 443)).toBe(false);
  });

  it('accepts valid entries and refuses malformed ones', () => {
    for (const good of ['example.com', 'sub.example.com', '*.example.com', '127.0.0.1', '127.0.0.1:8443', '*.example.com:443']) {
      expect(isValidEgressEntry(good), good).toBe(true);
    }
    for (const bad of ['', ' ', 'http://example.com', 'example.com/path', 'example.com:', ':443', 'example..com', '*', '*example.com', 'a*b.example.com', 'example.com:0', 'example.com:99999', 'example.com:abc', 'user@example.com']) {
      expect(isValidEgressEntry(bad), bad).toBe(false);
    }
  });

  it('refuses wildcard matches with empty labels and keeps bracketed IPv6 and trailing-dot hosts', () => {
    const wildcard = buildEgressAllowlist({ extra: ['*.example.com'] });
    expect(wildcard.allows('a.example.com', 443)).toBe(true);
    expect(wildcard.allows('a.example.com.', 443)).toBe(true);
    for (const bad of ['.example.com', '..example.com', 'a..example.com', '.a.example.com', 'a.example.com..']) {
      expect(wildcard.allows(bad, 443), bad).toBe(false);
    }
    expect(wildcard.allows('example.com', 443)).toBe(false);
    expect(wildcard.allows('example.com.', 443)).toBe(false);

    const hosts = buildEgressAllowlist({ extra: ['[::1]', 'trailing.example'] });
    expect(hosts.allows('[::1]', 443)).toBe(true);
    expect(hosts.allows('::1', 443)).toBe(true);
    expect(hosts.allows('trailing.example', 443)).toBe(true);
    expect(hosts.allows('trailing.example.', 443)).toBe(true);
    expect(hosts.allows('trailing.example..', 443)).toBe(false);
  });
});

// ───────────────────────────────────────────────────────────────────
// THE PROXY
// ───────────────────────────────────────────────────────────────────

describe('the loopback CONNECT proxy', () => {
  it('binds only loopback and refuses any other address', async () => {
    for (const host of ['0.0.0.0', '::', 'localhost', '192.168.1.10']) {
      expect(await startEgressProxy({ allow: buildEgressAllowlist(), host, port: 0 })).toMatchObject({ ok: false, reason: EGRESS_BIND_REFUSED });
    }
  });

  it('tunnels an allowed host to a loopback upstream and returns its reply', async () => {
    const upstream = await fakeUpstream('hello-through-proxy');
    closers.push(upstream.close);
    const proxy = await startEgressProxy({ allow: buildEgressAllowlist({ extra: ['127.0.0.1'] }), port: 0 });
    if (!proxy.ok) throw new Error(proxy.detail ?? proxy.reason);
    closers.push(proxy.value.close);

    const reply = await connectViaProxy(proxy.value.port, `127.0.0.1:${upstream.port}`);
    expect(reply.status).toBe(200);
    const text = await throughTunnel(reply);
    reply.socket.destroy();
    expect(text).toContain('200 OK');
    expect(text).toContain('hello-through-proxy');
  });

  it('answers 403 to a non-listed host and records host, port and time in the run record', async () => {
    const runFolder = tempDir('bots-egress-run-');
    const refusalsFile = join(runFolder, EGRESS_REFUSALS_FILE);
    const seen: EgressRefusal[] = [];
    const proxy = await startEgressProxy({
      allow: buildEgressAllowlist({ extra: ['127.0.0.1'] }),
      port: 0,
      refusalsFile,
      onRefusal: (refusal) => seen.push(refusal),
    });
    if (!proxy.ok) throw new Error(proxy.detail ?? proxy.reason);
    closers.push(proxy.value.close);

    const refused = await connectViaProxy(proxy.value.port, 'blocked.example:443');
    expect(refused.status).toBe(403);
    refused.socket.destroy();

    const refusals = readEgressRefusals(refusalsFile);
    expect(refusals).toHaveLength(1);
    expect(refusals[0]).toMatchObject({ host: 'blocked.example', port: 443 });
    expect(Number.isFinite(Date.parse(refusals[0]?.at ?? ''))).toBe(true);
    expect(seen).toEqual(refusals);

    const record = minimalRecord(runFolder, refusals);
    const stateRoot = tempDir('bots-egress-state-');
    const written = writeRunRecord(stateRoot, record);
    expect(written.ok).toBe(true);
    const read = readRunRecord(stateRoot, IDENTITY, record.identity.runId);
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.record.evidence.egressRefusals).toEqual(refusals);
    expect(read.value.record.evidence.egressRefusals?.[0]).toMatchObject({ host: 'blocked.example', port: 443 });
  });

  it('answers 502 when an allowed upstream cannot be reached, without recording a policy refusal', async () => {
    const gone = await fakeUpstream('gone');
    closers.push(gone.close);
    const proxy = await startEgressProxy({ allow: buildEgressAllowlist({ extra: ['127.0.0.1'] }), port: 0 });
    if (!proxy.ok) throw new Error(proxy.detail ?? proxy.reason);
    closers.push(proxy.value.close);
    await gone.close();
    const reply = await connectViaProxy(proxy.value.port, `127.0.0.1:${gone.port}`);
    expect(reply.status).toBe(502);
    reply.socket.destroy();
  });

  it('refuses a CONNECT with no port with 400, and a malformed run-record refusal is rejected', async () => {
    const proxy = await startEgressProxy({ allow: buildEgressAllowlist(), port: 0 });
    if (!proxy.ok) throw new Error(proxy.detail ?? proxy.reason);
    closers.push(proxy.value.close);
    const noPort = await connectViaProxy(proxy.value.port, 'blocked.example');
    expect(noPort.status).toBe(400);
    noPort.socket.destroy();

    const malformed = minimalRecord(tempDir('bots-egress-run-'), [{ host: '', port: 0, at: 'never' }]);
    expect(validateRunRecord(malformed)).toMatchObject({ ok: false, reason: 'record-field-invalid', detail: 'evidence.egressRefusals' });
  });

  it('keys a per-run allowlist and its refusal record by the proxy run token', async () => {
    const stateRoot = tempDir('bots-egress-state-');
    const paths = egressPaths(identityStatePaths(stateRoot, IDENTITY).base);
    const runFolder = tempDir('bots-egress-run-');
    const refusalsFile = join(runFolder, EGRESS_REFUSALS_FILE);
    const token = mintEgressToken(paths, { runId: 'run-token-1', allow: ['127.0.0.1'], refusalsFile });
    const proxy = await startEgressProxy({ tokensDir: paths.tokens, port: 0 });
    if (!proxy.ok) throw new Error(proxy.detail ?? proxy.reason);
    closers.push(proxy.value.close);
    const upstream = await fakeUpstream('token-tunnel-reply');
    closers.push(upstream.close);

    const unauthenticated = await connectViaProxy(proxy.value.port, `127.0.0.1:${upstream.port}`);
    expect(unauthenticated.status).toBe(407);
    unauthenticated.socket.destroy();

    const allowed = await connectViaProxy(proxy.value.port, `127.0.0.1:${upstream.port}`, basicAuth('run-token-1', token));
    expect(allowed.status).toBe(200);
    const text = await throughTunnel(allowed);
    allowed.socket.destroy();
    expect(text).toContain('token-tunnel-reply');

    const refused = await connectViaProxy(proxy.value.port, 'blocked.example:8443', basicAuth('run-token-1', token));
    expect(refused.status).toBe(403);
    refused.socket.destroy();
    const refusals = readEgressRefusals(refusalsFile);
    expect(refusals).toMatchObject([{ host: 'blocked.example', port: 8443, runId: 'run-token-1' }]);

    revokeEgressToken(paths, token);
    const afterRevoke = await connectViaProxy(proxy.value.port, `127.0.0.1:${upstream.port}`, basicAuth('run-token-1', token));
    expect(afterRevoke.status).toBe(407);
    afterRevoke.socket.destroy();
  });

  it('survives client resets after 400, 407 and 403 CONNECT answers and keeps answering', async () => {
    const upstream = await fakeUpstream('still-answering');
    closers.push(upstream.close);
    const request = (authority: string): string => `CONNECT ${authority} HTTP/1.1\r\nHost: ${authority}\r\n\r\n`;

    const staticProxy = await startEgressProxy({ allow: buildEgressAllowlist({ extra: ['127.0.0.1'] }), port: 0 });
    if (!staticProxy.ok) throw new Error(staticProxy.detail ?? staticProxy.reason);
    closers.push(staticProxy.value.close);
    await resetAfterConnectWrite(staticProxy.value.port, request('blocked.example'));
    await resetAfterConnectWrite(staticProxy.value.port, request('blocked.example:443'));
    const laterStatic = await connectViaProxy(staticProxy.value.port, `127.0.0.1:${upstream.port}`);
    expect(laterStatic.status).toBe(200);
    laterStatic.socket.destroy();

    const stateRoot = tempDir('bots-egress-reset-');
    const paths = egressPaths(identityStatePaths(stateRoot, IDENTITY).base);
    const token = mintEgressToken(paths, { runId: 'reset-run', allow: ['127.0.0.1'] });
    const tokenProxy = await startEgressProxy({ tokensDir: paths.tokens, port: 0 });
    if (!tokenProxy.ok) throw new Error(tokenProxy.detail ?? tokenProxy.reason);
    closers.push(tokenProxy.value.close);
    await resetAfterConnectWrite(tokenProxy.value.port, request('blocked.example:443'));
    const laterToken = await connectViaProxy(tokenProxy.value.port, `127.0.0.1:${upstream.port}`, basicAuth('reset-run', token));
    expect(laterToken.status).toBe(200);
    laterToken.socket.destroy();
  });

  it('closes an established tunnel once its token is revoked without waiting for another CONNECT', async () => {
    const upstream = await fakeUpstream('held-open');
    closers.push(upstream.close);
    const stateRoot = tempDir('bots-egress-revoke-');
    const paths = egressPaths(identityStatePaths(stateRoot, IDENTITY).base);
    const token = mintEgressToken(paths, {
      runId: 'revoked-run',
      allow: ['127.0.0.1'],
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
    });
    const proxy = await startEgressProxy({ tokensDir: paths.tokens, port: 0 });
    if (!proxy.ok) throw new Error(proxy.detail ?? proxy.reason);
    closers.push(proxy.value.close);

    const reply = await connectViaProxy(proxy.value.port, `127.0.0.1:${upstream.port}`, basicAuth('revoked-run', token));
    expect(reply.status).toBe(200);
    let closed = false;
    reply.socket.once('close', () => {
      closed = true;
    });
    reply.socket.resume();
    revokeEgressToken(paths, token);

    const deadline = Date.now() + 3_000;
    while (!closed && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 25));
    expect(closed).toBe(true);
  });

  it('destroys an established tunnel when the upstream resets instead of writing 502 into it', async () => {
    const accepted: Socket[] = [];
    const resetServer = createNetServer((sock) => {
      accepted.push(sock);
      sock.on('error', () => {});
      setTimeout(() => sock.resetAndDestroy(), 100);
    });
    await new Promise<void>((resolveListen) => resetServer.listen(0, '127.0.0.1', () => resolveListen()));
    closers.push(async () => {
      for (const sock of accepted) sock.destroy();
      await new Promise<void>((resolveClose) => resetServer.close(() => resolveClose()));
    });
    const address = resetServer.address();
    if (address === null || typeof address === 'string') throw new Error('expected a loopback port');
    const upstreamPort = address.port;

    const proxy = await startEgressProxy({ allow: buildEgressAllowlist({ extra: ['127.0.0.1'] }), port: 0 });
    if (!proxy.ok) throw new Error(proxy.detail ?? proxy.reason);
    closers.push(proxy.value.close);

    const reply = await connectViaProxy(proxy.value.port, `127.0.0.1:${upstreamPort}`);
    expect(reply.status).toBe(200);
    let text = reply.rest;
    const ended = await new Promise<boolean>((resolveEnded) => {
      const timer = setTimeout(() => {
        reply.socket.destroy();
        resolveEnded(false);
      }, 3_000);
      const done = (): void => {
        clearTimeout(timer);
        resolveEnded(true);
      };
      reply.socket.on('data', (chunk: Buffer) => {
        text += chunk.toString('utf8');
      });
      reply.socket.once('end', done);
      reply.socket.once('close', done);
      reply.socket.once('error', done);
      reply.socket.resume();
    });
    expect(ended).toBe(true);
    expect(text).not.toContain('502');
  });
});

// ───────────────────────────────────────────────────────────────────
// REFUSAL EVIDENCE FILE
// ───────────────────────────────────────────────────────────────────

describe('the refusal evidence file', () => {
  const at = '2026-12-16T00:00:00.000Z';

  it('reads a 5 MiB refusal file bounded to 1 MiB and skips appends once over 1 MiB', () => {
    const file = join(tempDir('bots-egress-refusals-'), EGRESS_REFUSALS_FILE);
    const buffer = Buffer.alloc(5 * 1024 * 1024, 0x0a);
    const first = JSON.stringify({ host: 'first.example', port: 443, at });
    const beyond = JSON.stringify({ host: 'beyond.example', port: 443, at });
    buffer.write(`${first}\n`, 0, 'utf8');
    buffer.write(`${beyond}\n`, 4 * 1024 * 1024, 'utf8');
    writeFileSync(file, buffer);

    const refusals = readEgressRefusals(file);
    expect(refusals).toMatchObject([{ host: 'first.example', port: 443 }]);
    expect(refusals.some((entry) => entry.host === 'beyond.example')).toBe(false);

    const before = statSync(file).size;
    appendEgressRefusal(file, { host: 'after.example', port: 443, at });
    expect(statSync(file).size).toBe(before);
  });

  it('drops refusal lines over 1 KiB and caps a written host at 255 characters', () => {
    const dir = tempDir('bots-egress-lines-');
    const file = join(dir, EGRESS_REFUSALS_FILE);
    const huge = JSON.stringify({ host: 'a'.repeat(2000), port: 443, at });
    expect(Buffer.byteLength(huge, 'utf8')).toBeGreaterThan(1024);
    writeFileSync(file, `${huge}\n${JSON.stringify({ host: 'ok.example', port: 443, at })}\n`);
    expect(readEgressRefusals(file)).toMatchObject([{ host: 'ok.example', port: 443 }]);

    const cappedFile = join(dir, 'capped.jsonl');
    appendEgressRefusal(cappedFile, { host: 'h'.repeat(500), port: 443, at });
    const capped = readEgressRefusals(cappedFile);
    expect(capped).toHaveLength(1);
    expect(capped[0]?.host).toHaveLength(255);
  });

  it('returns at most 1000 entries from a file holding 2000 refusals', () => {
    const file = join(tempDir('bots-egress-many-'), EGRESS_REFUSALS_FILE);
    for (let index = 0; index < 2000; index += 1) {
      appendEgressRefusal(file, { host: `host-${index}.example`, port: 443, at });
    }
    const refusals = readEgressRefusals(file);
    expect(refusals).toHaveLength(1000);
    expect(refusals[0]).toMatchObject({ host: 'host-0.example' });
  });

  it('refuses symlink, directory and FIFO refusal files without touching a target', () => {
    const dir = tempDir('bots-egress-special-');
    const refusal: EgressRefusal = { host: 'evil.example', port: 443, at };

    const target = join(dir, 'target.jsonl');
    writeFileSync(target, '');
    const link = join(dir, 'link.jsonl');
    symlinkSync(target, link);
    expect(() => appendEgressRefusal(link, refusal)).toThrow();
    expect(readFileSync(target, 'utf8')).toBe('');
    expect(readEgressRefusals(link)).toEqual([]);

    const folder = join(dir, 'folder.jsonl');
    mkdirSync(folder);
    expect(() => appendEgressRefusal(folder, refusal)).toThrow();
    expect(readEgressRefusals(folder)).toEqual([]);

    const fifo = join(dir, 'fifo.jsonl');
    execFileSync('mkfifo', [fifo]);
    expect(() => appendEgressRefusal(fifo, refusal)).toThrow();
    expect(readEgressRefusals(fifo)).toEqual([]);
  });

  it('repairs a torn tail before appending so the next refusal is read', () => {
    const file = join(tempDir('bots-egress-torn-'), EGRESS_REFUSALS_FILE);
    writeFileSync(file, '{"host":"torn.example","port":44');
    appendEgressRefusal(file, { host: 'valid.example', port: 443, at });
    expect(readFileSync(file, 'utf8')).toContain('\n{"host":"valid.example"');
    expect(readEgressRefusals(file)).toMatchObject([{ host: 'valid.example', port: 443, at }]);
  });

  it('checks refusal paths with a tamper flag and refuses unsafe run ids', () => {
    const paths = egressPaths(tempDir('bots-egress-paths-'));
    expect(paths.refusals).toBe(join(paths.root, 'refusals'));
    const file = egressRefusalsFile(paths, 'run-one');
    expect(file).toBe(join(paths.refusals, 'run-one.jsonl'));
    expect(() => egressRefusalsFile(paths, '../escape')).toThrow();
    appendEgressRefusal(file, { host: 'kept.example', port: 443, at });
    expect(readEgressRefusalsChecked(file)).toEqual({ refusals: [{ host: 'kept.example', port: 443, at }], tampered: false });
    expect(readEgressRefusalsChecked(join(paths.refusals, 'missing.jsonl'))).toEqual({ refusals: [], tampered: false });

    const link = egressRefusalsFile(paths, 'run-two');
    symlinkSync(file, link);
    expect(readEgressRefusalsChecked(link)).toEqual({ refusals: [], tampered: true });

    const folder = egressRefusalsFile(paths, 'run-three');
    mkdirSync(folder);
    expect(readEgressRefusalsChecked(folder)).toEqual({ refusals: [], tampered: true });
  });

  it('refuses a non-boolean egressRefusalsTampered', () => {
    const valid = minimalRecord(tempDir('bots-egress-run-'));
    valid.evidence.egressRefusalsTampered = true;
    expect(validateRunRecord(valid).ok).toBe(true);
    const invalid = minimalRecord(tempDir('bots-egress-run-'));
    (invalid.evidence as unknown as Record<string, unknown>).egressRefusalsTampered = 'yes';
    expect(validateRunRecord(invalid)).toMatchObject({ ok: false, reason: 'record-field-invalid', detail: 'evidence.egressRefusalsTampered' });
  });
});

// ───────────────────────────────────────────────────────────────────
// GATEWAY SERVICE
// ───────────────────────────────────────────────────────────────────

describe('the gateway service hosts the egress proxy', () => {
  it('starts the proxy on loopback with the gateway and records its port in the endpoint file', async () => {
    const stateRoot = tempDir('bots-egress-state-');
    const gateway = await startGateway({
      stateRoot,
      identity: IDENTITY,
      keys: {},
      port: 0,
      egress: { allow: ['127.0.0.1'] },
    });
    if (!gateway.ok) throw new Error(gateway.detail ?? gateway.reason);
    closers.push(gateway.value.close);
    expect(gateway.value.proxyPort).toBeGreaterThan(0);
    expect(gateway.value.proxyUrl).toBe(`http://127.0.0.1:${gateway.value.proxyPort}`);
    expect(gatewayProxyUrl(stateRoot, IDENTITY)).toBe(gateway.value.proxyUrl);
    const endpoint = JSON.parse(readFileSync(gatewayPaths(stateRoot, IDENTITY).endpoint, 'utf8')) as { proxyPort?: number };
    expect(endpoint.proxyPort).toBe(gateway.value.proxyPort);

    const upstream = await fakeUpstream('gateway-proxy-reply');
    closers.push(upstream.close);
    const reply = await connectViaProxy(gateway.value.proxyPort, `127.0.0.1:${upstream.port}`);
    expect(reply.status).toBe(200);
    const text = await throughTunnel(reply);
    reply.socket.destroy();
    expect(text).toContain('gateway-proxy-reply');
  });
});

// ───────────────────────────────────────────────────────────────────
// CONFIG, DEFINITION AND DRIFT
// ───────────────────────────────────────────────────────────────────

describe('the egress allowlist in config and BOT.md', () => {
  it('reads the egress block from bots/config.json and refuses bad values by name', () => {
    const root = tempDir('bots-egress-config-');
    writeConfig(root, { egress: { enforce: true, allow: ['example.com', '*.example.org', '127.0.0.1:8443'] } });
    const read = readRepoConfig(root);
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.egress).toEqual({ enforce: true, allow: ['example.com', '*.example.org', '127.0.0.1:8443'] });

    const absent = parseRepoConfig({});
    expect(absent.ok && absent.value.egress).toBeUndefined();
    expect(parseRepoConfig({ egress: 'on' })).toMatchObject({ ok: false, reason: 'egress-invalid' });
    expect(parseRepoConfig({ egress: { enforce: 'yes' } })).toMatchObject({ ok: false, reason: 'egress.enforce-invalid' });
    expect(parseRepoConfig({ egress: { allow: ['http://example.com'] } })).toMatchObject({ ok: false, reason: 'egress.allow-invalid' });
    expect(parseRepoConfig({ egress: { deny: ['example.com'] } })).toMatchObject({ ok: false, reason: 'unknown-key' });
  });

  it('reads a bot\'s own egress.allow from BOT.md and refuses a bad list', () => {
    const body = ['---', 'id: demo', 'trigger: {kind: manual}', 'runtime: {kind: cli-codex}', 'egress: {allow: ["bot.example", "*.bot.example"]}', '---', 'Do the work.', ''].join('\n');
    const parsed = parseDefinition(body);
    if (!parsed.ok) throw new Error(`${parsed.reason}: ${parsed.detail ?? ''}`);
    expect(parsed.value.egress).toEqual({ allow: ['bot.example', '*.bot.example'] });

    const bad = ['---', 'id: demo', 'trigger: {kind: manual}', 'runtime: {kind: cli-codex}', 'egress: {allow: ["http://bad"]}', '---', 'Do the work.', ''].join('\n');
    expect(parseDefinition(bad)).toMatchObject({ ok: false, reason: 'egress-invalid' });
    const unknown = ['---', 'id: demo', 'trigger: {kind: manual}', 'runtime: {kind: cli-codex}', 'egress: {deny: [bad.example]}', '---', 'Do the work.', ''].join('\n');
    expect(parseDefinition(unknown)).toMatchObject({ ok: false, reason: 'unknown-key' });
  });

  it('refuses a run that edits its BOT.md allowlist as definition-drifted', () => {
    const checkoutRoot = tempDir('bots-egress-checkout-');
    const stateRoot = tempDir('bots-egress-state-');
    writeConfig(checkoutRoot, { identity: IDENTITY, egress: { enforce: true, allow: ['config.example'] } });
    const botPath = join(checkoutRoot, 'bots', 'allower', 'BOT.md');
    mkdirSync(dirname(botPath), { recursive: true });
    const before = ['---', 'id: allower', 'trigger: {kind: scheduled, expression: "0 * * * *"}', 'runtime: {kind: cli-codex}', 'egress: {allow: [bot.example]}', '---', 'Do the work.', ''].join('\n');
    writeFileSync(botPath, before);
    approveDefinition({ stateRoot, identity: IDENTITY, checkoutRoot, botId: 'allower', definitionDigest: digestOf(readFileSync(botPath)), by: 'enable' });

    const approval = { stateRoot, identity: IDENTITY, checkoutRoot, botId: 'allower', definitionDigest: digestOf(readFileSync(botPath)) };
    expect(checkApproval(approval)).toBeNull();

    // A run edits its own allowlist to add a host it was never approved for.
    writeFileSync(botPath, before.replace('allow: [bot.example]', 'allow: [bot.example, evil.example]'));
    const drifted = checkApproval({ ...approval, definitionDigest: digestOf(readFileSync(botPath)) });
    expect(drifted).toMatchObject({ cause: 'definition-drifted' });
    expect(drifted?.detail).toContain('bots/allower/BOT.md');
    expect(driftedFiles({ ...approval, definitionDigest: digestOf(readFileSync(botPath)) })).toContain('bots/allower/BOT.md');
  });
});

// ───────────────────────────────────────────────────────────────────
// DISPATCH ENVIRONMENT
// ───────────────────────────────────────────────────────────────────

const PRINT_PROXY_ENV = 'printf "%s\\n%s\\n%s\\n" "${HTTPS_PROXY-<unset>}" "${HTTP_PROXY-<unset>}" "${NO_PROXY-<unset>}"';

function dispatchWorld(extraParent: NodeJS.ProcessEnv = {}) {
  const root = tempDir('bots-egress-dispatch-');
  const cwd = join(root, 'work');
  const home = join(root, 'home');
  const tmp = join(root, 'tmp');
  for (const folder of [cwd, home, tmp]) mkdirSync(folder, { recursive: true });
  const stateLogPath = join(root, 'state.jsonl');
  writeFileSync(stateLogPath, '');
  const buildCommand = () => ({ command: '/bin/sh', args: ['-c', PRINT_PROXY_ENV] });
  return {
    root,
    marker: join(root, 'started.txt'),
    input: {
      executor: parseExecutorConfig({ kind: 'cli-pi', model: 'opencode-go/deepseek-v4.1-flash', sandboxMode: 'workspace-write', timeoutSeconds: 30 }),
      prompt: 'Print the proxy environment.',
      cwd,
      runId: 'egress-dispatch-run',
      parentEnv: { PATH: '/usr/bin:/bin', HOME: home, TMPDIR: tmp, ...TEST_MARKER_ENV, ...extraParent },
      boundSeconds: 30,
      boundIsBudget: false,
      stateLogPath,
      receiptDir: join(root, 'receipts'),
      stdoutLogPath: join(root, 'stdout.log'),
      guard: { ancestryCmdlines: [], statePaths: [] },
      buildCommand,
    },
  };
}

describe('proxy variables on the executor child', () => {
  it('sets HTTPS_PROXY, HTTP_PROXY and a loopback NO_PROXY when enforce is on, and none when off', async () => {
    const proxyUrl = 'http://127.0.0.1:47811';
    const on = dispatchWorld();
    const enabled = await dispatchHeadless({ ...on.input, egress: { enforce: true, proxyUrl } });
    expect(enabled, JSON.stringify(enabled)).toMatchObject({ clean: true, dispatched: true });
    expect(enabled.stdout.split('\n').slice(0, 3)).toEqual([proxyUrl, proxyUrl, DEFAULT_NO_PROXY]);

    const off = dispatchWorld({ HTTPS_PROXY: 'http://parent:1', HTTP_PROXY: 'http://parent:1', NO_PROXY: '*' });
    const disabled = await dispatchHeadless({ ...off.input, egress: { enforce: false, proxyUrl } });
    expect(disabled, JSON.stringify(disabled)).toMatchObject({ clean: true, dispatched: true });
    expect(disabled.stdout.split('\n').slice(0, 3)).toEqual(['<unset>', '<unset>', '<unset>']);
  });

  it('refuses the run before a child starts when enforce is on and no loopback proxy is known', async () => {
    const world = dispatchWorld();
    const marker = world.marker;
    const outcome = await dispatchHeadless({
      ...world.input,
      egress: { enforce: true },
      buildCommand: () => ({ command: '/bin/sh', args: ['-c', `echo started > ${marker}`] }),
    });
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ clean: false, reason: EGRESS_UNAVAILABLE, dispatched: false });
    expect(existsSync(marker)).toBe(false);

    const remote = await dispatchHeadless({ ...world.input, egress: { enforce: true, proxyUrl: 'http://192.168.1.20:47811' } });
    expect(remote).toMatchObject({ clean: false, reason: EGRESS_UNAVAILABLE, dispatched: false });
  });

  it('routes a real bot child through the proxy, records a refusal and refuses when no gateway is up', async () => {
    const bin = fakeEgressCodexDir();
    const w = botWorld({ PATH: [bin, dirname(process.execPath), '/usr/bin', '/bin'].join(':') });
    writeConfig(w.checkoutRoot, { identity: IDENTITY, egress: { enforce: true, allow: ['127.0.0.1'] } });
    const upstream = await fakeUpstream('e2e-through-proxy');
    closers.push(upstream.close);
    const botText = [
      '---',
      'id: egressbot',
      'trigger: {kind: manual}',
      'runtime: {kind: cli-codex}',
      'isolation: shared',
      '---',
      `Do the work. UPSTREAM_PORT=${upstream.port}`,
      '',
    ].join('\n');
    writeBot(w, 'egressbot', botText);
    approveBots(w);
    const gateway = await startGateway({ stateRoot: w.stateRoot, identity: IDENTITY, keys: {}, port: 0 });
    if (!gateway.ok) throw new Error(`${gateway.reason}: ${gateway.detail ?? ''}`);
    closers.push(gateway.value.close);

    const outcome = await runBot(w.input('egressbot'));
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ kind: 'completed' });
    if (outcome.kind !== 'completed') throw new Error('expected a completed run');
    const child = JSON.parse(readFileSync(join(w.home, 'fake-egress.json'), 'utf8')) as {
      env: Record<string, string>;
      refused: number;
      allowed: number;
      reply: string;
    };
    expect(child.refused).toBe(403);
    expect(child.allowed).toBe(200);
    expect(child.reply).toContain('e2e-through-proxy');
    const proxyUrl = new URL(child.env.HTTPS_PROXY ?? '');
    expect(proxyUrl.hostname).toBe('127.0.0.1');
    expect(proxyUrl.port).toBe(String(gateway.value.proxyPort));
    expect(child.env.HTTP_PROXY).toBe(child.env.HTTPS_PROXY);
    expect(child.env.NO_PROXY).toBe(DEFAULT_NO_PROXY);
    const read = readRunRecord(w.stateRoot, IDENTITY, outcome.runId);
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.record.evidence.egressRefusals).toMatchObject([{ host: 'blocked.example', port: 443 }]);
    // The refusal file lives beside the token folder, under the identity's egress state, not in the run folder.
    const egress = egressPaths(identityStatePaths(w.stateRoot, IDENTITY).base);
    const refusalFile = egressRefusalsFile(egress, outcome.runId);
    expect(existsSync(refusalFile)).toBe(true);
    expect(readEgressRefusals(refusalFile)).toMatchObject([{ host: 'blocked.example', port: 443 }]);
    expect(existsSync(join(read.value.record.evidence.runFolder, EGRESS_REFUSALS_FILE))).toBe(false);
    // The run's proxy token is revoked when the child ends.
    const tokens = egress.tokens;
    expect(existsSync(tokens) ? readdirSync(tokens) : []).toEqual([]);

    const down = botWorld({ PATH: [bin, dirname(process.execPath), '/usr/bin', '/bin'].join(':') });
    writeConfig(down.checkoutRoot, { identity: IDENTITY, egress: { enforce: true, allow: ['127.0.0.1'] } });
    writeBot(down, 'egressbot', botText);
    approveBots(down);
    const refused = await runBot(down.input('egressbot'));
    expect(refused, JSON.stringify(refused)).toMatchObject({ kind: 'failed', reason: EGRESS_UNAVAILABLE });
    expect(existsSync(join(down.home, 'fake-egress.json'))).toBe(false);
  }, 60_000);

  it('builds a loopback proxy env and rejects any other address', () => {
    const env = egressProxyEnv('http://127.0.0.1:47811');
    expect(env).toEqual({
      ok: true,
      value: { HTTPS_PROXY: 'http://127.0.0.1:47811', HTTP_PROXY: 'http://127.0.0.1:47811', NO_PROXY: DEFAULT_NO_PROXY },
    });
    expect(egressProxyEnv('http://192.168.1.20:47811')).toMatchObject({ ok: false, reason: EGRESS_UNAVAILABLE });
    expect(egressProxyEnv('not a url')).toMatchObject({ ok: false, reason: EGRESS_UNAVAILABLE });
  });
});

// ───────────────────────────────────────────────────────────────────
// TOKEN LIFECYCLE & REPOSITORY REFUSALS
// ───────────────────────────────────────────────────────────────────

describe('egress token lifecycle and endpoint validation', () => {
  it('refuses a gateway proxy port outside 1..65535 and keeps a valid one', () => {
    const stateRoot = tempDir('bots-egress-endpoint-');
    const paths = gatewayPaths(stateRoot, IDENTITY);
    mkdirSync(paths.root, { recursive: true });
    const endpoint = (proxyPort: number) => JSON.stringify({
      host: '127.0.0.1',
      port: 47810,
      proxyPort,
      instance: 'test-instance',
      pid: 1,
      startedAt: '2026-12-16T00:00:00.000Z',
    });
    for (const proxyPort of [0, 65536, 99999, 1.5]) {
      writeFileSync(paths.endpoint, endpoint(proxyPort));
      expect(gatewayProxyUrl(stateRoot, IDENTITY), String(proxyPort)).toBeNull();
    }
    writeFileSync(paths.endpoint, endpoint(65535));
    expect(gatewayProxyUrl(stateRoot, IDENTITY)).toBe('http://127.0.0.1:65535');
  });

  it('sweeps expired and corrupt egress token files and keeps a live one', () => {
    const stateRoot = tempDir('bots-egress-sweep-');
    const paths = egressPaths(identityStatePaths(stateRoot, IDENTITY).base);
    const now = new Date('2026-12-16T12:00:00.000Z');
    const expired = mintEgressToken(paths, {
      runId: 'expired-run',
      allow: ['127.0.0.1'],
      expiresAt: new Date(now.getTime() - 1_000).toISOString(),
    });
    const live = mintEgressToken(paths, {
      runId: 'live-run',
      allow: ['127.0.0.1'],
      expiresAt: new Date(now.getTime() + 60_000).toISOString(),
    });
    const corrupt = join(paths.tokens, `${'0'.repeat(64)}.json`);
    const malformed = join(paths.tokens, `${'1'.repeat(64)}.json`);
    writeFileSync(corrupt, '{not json');
    writeFileSync(malformed, JSON.stringify({ runId: 5, allow: 'not-an-array' }));
    expect(readEgressToken(paths, expired)).not.toBeNull();

    sweepEgressTokens(paths, now);

    expect(readEgressToken(paths, expired)).toBeNull();
    expect(existsSync(corrupt)).toBe(false);
    expect(existsSync(malformed)).toBe(false);
    expect(readEgressToken(paths, live)).toMatchObject({ runId: 'live-run' });
    expect(readdirSync(paths.tokens)).toHaveLength(1);
  });

  it('leaves in-progress temp token files, directories and symlinks alone when sweeping', () => {
    const stateRoot = tempDir('bots-egress-sweep-skip-');
    const paths = egressPaths(identityStatePaths(stateRoot, IDENTITY).base);
    const now = new Date('2026-12-16T12:00:00.000Z');
    const live = mintEgressToken(paths, {
      runId: 'live-run',
      allow: ['127.0.0.1'],
      expiresAt: new Date(now.getTime() + 60_000).toISOString(),
    });
    const temp = join(paths.tokens, `${'a'.repeat(64)}.json.1234.deadbeef.tmp`);
    writeFileSync(temp, '{"runId":"live-run"');
    const directory = join(paths.tokens, `${'b'.repeat(64)}.json`);
    mkdirSync(directory);
    const target = join(tempDir('bots-egress-sweep-target-'), 'target.json');
    writeFileSync(target, JSON.stringify({ runId: 'old-run', allow: [], expiresAt: new Date(now.getTime() - 1_000).toISOString() }));
    const link = join(paths.tokens, `${'c'.repeat(64)}.json`);
    symlinkSync(target, link);

    expect(() => sweepEgressTokens(paths, now)).not.toThrow();

    expect(readFileSync(temp, 'utf8')).toBe('{"runId":"live-run"');
    expect(statSync(directory).isDirectory()).toBe(true);
    expect(existsSync(link)).toBe(true);
    expect(readFileSync(target, 'utf8')).toContain('old-run');
    expect(readEgressToken(paths, live)).toMatchObject({ runId: 'live-run' });
  });

  it('keeps a live token whose long allowlist makes it larger than the sweep read bound', () => {
    const stateRoot = tempDir('bots-egress-sweep-large-');
    const paths = egressPaths(identityStatePaths(stateRoot, IDENTITY).base);
    const now = new Date('2026-12-16T12:00:00.000Z');
    const allow = Array.from({ length: 3000 }, (_, index) => `host-${index}.example.test`);
    const live = mintEgressToken(paths, { runId: 'large-run', allow, expiresAt: new Date(now.getTime() + 60_000).toISOString() });
    const file = join(paths.tokens, readdirSync(paths.tokens)[0] as string);
    expect(statSync(file).size).toBeGreaterThan(64 * 1024);

    sweepEgressTokens(paths, now);

    expect(existsSync(file)).toBe(true);
    expect(readEgressToken(paths, live)).toMatchObject({ runId: 'large-run' });
  });
});

describe('egress allowlist drift and delegated runs', () => {
  it('refuses a queued run with definition-drifted after the bot edits its BOT.md allowlist', async () => {
    const world = botWorld();
    const base = [
      '---',
      'id: egress-drift',
      'trigger: {kind: scheduled, expression: "*/5 * * * *"}',
      'runtime: {kind: cli-codex}',
      'isolation: shared',
      'egress: {allow: ["bot.example"]}',
      '---',
      'Do the work.',
      '',
    ].join('\n');
    writeBot(world, 'egress-drift', base);
    approveBots(world);
    writeBot(world, 'egress-drift', base.replace('allow: ["bot.example"]', 'allow: ["bot.example", "evil.example"]'));

    const outcome = await runBot(world.input('egress-drift', {
      request: { kind: 'queued', requestId: 'rq-egress-drift', source: 'test', firedSlot: null, prompt: '' },
    }));
    expect(outcome).toMatchObject({
      kind: 'refused',
      cause: 'definition-drifted',
      detail: expect.stringContaining('bots/egress-drift/BOT.md'),
    });
    expect(stubRunCount(world)).toBe(0);
  }, 60_000);

  it('mints no egress token when the run delegates to a vendor even with enforce on', async () => {
    const fakes = resolve(import.meta.dirname, 'fixtures', 'cloud-spike-fakes');
    const probeFile = join(tempDir('bots-egress-delegate-probe-'), 'probe.txt');
    const world = botWorld({
      PATH: [fakes, STUB_DIR, dirname(process.execPath), '/usr/bin', '/bin'].join(delimiter),
      FAKE_CLOUD_HANG: '1',
      FAKE_PROBE_FILE: probeFile,
    });
    writeConfig(world.checkoutRoot, {
      identity: IDENTITY,
      delegate: { enabled: true },
      egress: { enforce: true, allow: ['127.0.0.1'] },
    });
    writeBot(world, 'delegate-egress', [
      '---',
      'id: delegate-egress',
      'trigger: {kind: manual}',
      'runtime: {kind: cli-claude-code}',
      'delegate: claude-cloud',
      'isolation: shared',
      'budget: {maxDurationMinutes: 1, timeoutSeconds: 60}',
      '---',
      'Hand the task to the fake vendor.',
      '',
    ].join('\n'));
    const gateway = await startGateway({ stateRoot: world.stateRoot, identity: IDENTITY, keys: {}, port: 0 });
    if (!gateway.ok) throw new Error(`${gateway.reason}: ${gateway.detail ?? ''}`);
    closers.push(gateway.value.close);

    const pending = runBot(world.input('delegate-egress', { minuteMs: 1000 }));
    await waitFor(() => existsSync(probeFile), 5_000);
    const tokens = egressPaths(identityStatePaths(world.stateRoot, IDENTITY).base).tokens;
    expect(existsSync(tokens) ? readdirSync(tokens) : []).toEqual([]);
    expect(await pending).toMatchObject({ kind: 'failed', reason: 'timeout' });
  }, 60_000);
});

describe('egress refusal tampering', () => {
  it('flags a symlinked refusal file as tampered with no refusals', async () => {
    const bin = fakeTamperCodexDir();
    const w = botWorld({ PATH: [bin, dirname(process.execPath), '/usr/bin', '/bin'].join(':') });
    writeConfig(w.checkoutRoot, { identity: IDENTITY, egress: { enforce: true, allow: ['127.0.0.1'] } });
    const paths = egressPaths(identityStatePaths(w.stateRoot, IDENTITY).base);
    writeBot(w, 'tamperbot', [
      '---',
      'id: tamperbot',
      'trigger: {kind: manual}',
      'runtime: {kind: cli-codex}',
      'isolation: shared',
      '---',
      `Do the work. TAMPER_REFUSALS_DIR=${paths.refusals}`,
      '',
    ].join('\n'));
    approveBots(w);
    const gateway = await startGateway({ stateRoot: w.stateRoot, identity: IDENTITY, keys: {}, port: 0 });
    if (!gateway.ok) throw new Error(`${gateway.reason}: ${gateway.detail ?? ''}`);
    closers.push(gateway.value.close);

    const outcome = await runBot(w.input('tamperbot'));
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ kind: 'completed' });
    if (outcome.kind !== 'completed') throw new Error('expected a completed run');
    const read = readRunRecord(w.stateRoot, IDENTITY, outcome.runId);
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.record.evidence.egressRefusalsTampered).toBe(true);
    expect(read.value.record.evidence.egressRefusals).toBeUndefined();
  }, 60_000);
});
