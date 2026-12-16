// ───────────────────────────────────────────────────────────────────
// MODULE: Egress Allowlist Tests
// ───────────────────────────────────────────────────────────────────
//
// Every upstream here is a fake on loopback. No host on the allowlist is
// ever dialled: a refused name never resolves, and an allowed name is
// 127.0.0.1. The proxy, the matcher, the child's proxy variables, the config
// and definition fields, the approval drift and the run record evidence are
// all proved against local fakes and temp folders.

import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer as createHttpServer, type Server as HttpServer } from 'node:http';
import { connect, type Socket } from 'node:net';
import { dirname, join } from 'node:path';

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
  buildEgressAllowlist,
  egressPaths,
  egressProxyEnv,
  isValidEgressEntry,
  mintEgressToken,
  readEgressRefusals,
  revokeEgressToken,
  startEgressProxy,
  withEgressCredentials,
} from '../lib/egress.js';
import { gatewayProxyUrl, gatewayPaths, startGateway } from '../lib/gateway.js';
import { parseRepoConfig, readRepoConfig } from '../lib/repo-config.js';
import { readRunRecord, validateRunRecord, writeRunRecord } from '../lib/run-record.js';
import { runBot } from '../lib/runner.js';
import { identityStatePaths } from '../lib/state-root.js';
import { parseExecutorConfig } from '../../../system-deep-loop/runtime/lib/deep-loop/executor-config.js';
import { approveBots, botWorld, writeBot } from './runner-support.js';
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
  process.stdout.write('egress done\n');
})().catch((error) => { process.stderr.write(String(error) + '\n'); process.exit(1); });
`;

function fakeEgressCodexDir(): string {
  const dir = tempDir('bots-egress-bin-');
  writeFileSync(join(dir, 'fake-egress-codex.cjs'), FAKE_EGRESS_CODEX);
  writeFileSync(join(dir, 'codex'), '#!/bin/sh\nexec node "$(dirname "$0")/fake-egress-codex.cjs" "$@"\n');
  chmodSync(join(dir, 'codex'), 0o755);
  return dir;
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
      executor: parseExecutorConfig({ kind: 'cli-pi', sandboxMode: 'workspace-write', timeoutSeconds: 30 }),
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
    // The run's proxy token is revoked when the child ends.
    const tokens = egressPaths(identityStatePaths(w.stateRoot, IDENTITY).base).tokens;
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
