// ───────────────────────────────────────────────────────────────────
// MODULE: Executor Bridge Tests
// ───────────────────────────────────────────────────────────────────
//
// One machine fires a bot into the shared state service, a second simulated
// machine registers with a one-time pairing token, claims the ready run over
// an outbound connection, runs it with the stub executor and reports the
// record under its fence token. Every service runs in-process on loopback
// over temp SQLite files and the clock is injectable, so no real host or
// network is reached.

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer as createHttpServer } from 'node:http';
import { createServer } from 'node:net';
import { dirname, join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { installSchedule, enableSchedule, readInstallRecord, uninstallSchedule } from '../lib/installer.js';
import { resolveSecret, setSecret } from '../lib/secrets.js';
import { approveDefinition, digestOf } from '../lib/approval.js';
import { BRIDGE_TOKEN_SECRET, BridgeClient, bridgeRegistrationPath, readBridgeRegistration, readRunOn, registerBridge, renderBridgePlist, runBridge, runBridgeOnce, runOnFile } from '../lib/bridge.js';
import { capRefusal, gatewayPaths, raiseLedgerFloor, readLedger } from '../lib/gateway.js';
import { readRunRecord } from '../lib/run-record.js';
import { SharedLeaseClient } from '../lib/shared-lease.js';
import { approvalFile, writeHost } from '../lib/state-root.js';
import { parsePlistXml, renderSystemdUnits } from '../lib/systemd-render.js';
import { systemdSeams } from '../lib/systemd-seams.js';
import { createStateService, SHARED_LEASE_TERM_MS } from '../state-service/server.js';
import { BOTS_CLI, approveBots, botWorld, IDENTITY, stubRunCount, waitFor } from './runner-support.js';
import { cleanupTemp, isolatedEnv, tempDir, tempRepo, tempSkilledTree, writeConfig } from './support.js';

import type { CommandResult, InstallerSeams, InstallInput } from '../lib/installer.js';
import type { StateService, StateServiceOptions } from '../state-service/server.js';

const HOSTS: Record<string, string> = { 'host-vm': 'tok-vm', 'host-a': 'tok-a', 'host-b': 'tok-b' };
const GOLDEN = resolve(import.meta.dirname, 'fixtures', 'systemd');

const services: StateService[] = [];

afterEach(async () => {
  for (const service of services.splice(0)) {
    try {
      await service.close();
    } catch {
      // Already closed by the test that restarted it.
    }
  }
  cleanupTemp();
});

async function startService(options: StateServiceOptions): Promise<StateService> {
  const service = createStateService(options);
  await service.start();
  services.push(service);
  return service;
}

function fakeClock(start = 1_700_000_000_000): { now: () => number; advance: (ms: number) => void } {
  let now = start;
  return {
    now: () => now,
    advance: (ms: number) => {
      now += ms;
    },
  };
}

async function closedLoopbackUrl(): Promise<string> {
  const server = createServer();
  await new Promise<void>((resolveListen, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolveListen());
  });
  const address = server.address();
  const port = typeof address === 'object' && address !== null ? address.port : 0;
  await new Promise<void>((resolveClose, reject) => server.close((error) => (error ? reject(error) : resolveClose())));
  return `http://127.0.0.1:${port}`;
}

function cli(world: ReturnType<typeof botWorld>, args: string[], input = ''): Promise<{ status: number | null; stdout: string; stderr: string }> {
  return new Promise((resolveRun) => {
    const child = spawn(process.execPath, [BOTS_CLI, ...args, '--repo', world.checkoutRoot, '--skilled-tree', world.skilledTree], {
      cwd: world.checkoutRoot,
      env: world.env,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      stdout += chunk;
    });
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
    });
    child.stdin.end(input);
    child.on('close', (status) => resolveRun({ status, stdout, stderr }));
  });
}

function must<T>(result: { ok: true; value: T } | { ok: false; reason: string; detail?: string }): T {
  if (!result.ok) throw new Error(`${result.reason}: ${result.detail ?? ''}`);
  return result.value;
}

function golden(name: string): string {
  return readFileSync(join(GOLDEN, name), 'utf8');
}

/** A second simulated machine, registered by pairing, with its own state root and vault. */
async function registerMac(world: ReturnType<typeof botWorld>, service: StateService, host = 'host-mac'): Promise<BridgeClient> {
  writeHost(world.stateRoot, { name: host, role: 'active' });
  const pairing = service.issuePairingToken();
  const registered = must(await registerBridge({
    url: service.url,
    pairingToken: pairing,
    stateRoot: world.stateRoot,
    identity: IDENTITY,
    env: world.env,
    host,
  }));
  expect(registered.host).toBe(host);
  const token = must(resolveSecret(world.stateRoot, IDENTITY, BRIDGE_TOKEN_SECRET, { env: world.env }));
  return new BridgeClient({ url: service.url, host, token });
}

/** A fetch that drops `manualOnly` from a claim, so the service answers as one from before that field did. */
const olderServiceFetch: typeof fetch = async (url, init) => {
  if (!String(url).endsWith('/v1/ready/claim')) return await fetch(url, init);
  const { manualOnly: _dropped, ...body } = JSON.parse(String(init?.body)) as Record<string, unknown>;
  return await fetch(url, { ...init, body: JSON.stringify(body) });
};

describe('executor bridge pairing', () => {
  it('registers a simulated second machine once and refuses a reused pairing token', async () => {
    const service = await startService({ databasePath: join(tempDir('bots-pair-'), 'state.sqlite'), hosts: HOSTS });
    const world = botWorld();
    writeHost(world.stateRoot, { name: 'host-mac', role: 'active' });
    const pairing = service.issuePairingToken();

    const first = await cli(world, ['bridge', 'register', service.url], `${pairing}\n`);
    expect(first.status, first.stderr).toBe(0);
    expect(first.stdout).toContain('host-mac');

    const stored = resolveSecret(world.stateRoot, IDENTITY, BRIDGE_TOKEN_SECRET, { env: world.env });
    expect(stored.ok).toBe(true);
    if (!stored.ok) return;
    expect(stored.value).not.toBe(pairing);

    const registration = readBridgeRegistration(world.stateRoot, IDENTITY);
    expect(registration).toEqual({ ok: true, value: { url: service.url, host: 'host-mac' } });
    expect(readFileSync(bridgeRegistrationPath(world.stateRoot, IDENTITY), 'utf8')).not.toContain(stored.value);

    const client = new BridgeClient({ url: service.url, host: 'host-mac', token: stored.value });
    expect(await client.claim(IDENTITY, 0)).toEqual({ ok: true, value: null });

    const reused = await registerBridge({
      url: service.url,
      pairingToken: pairing,
      stateRoot: world.stateRoot,
      identity: IDENTITY,
      env: world.env,
      host: 'host-mac',
    });
    expect(reused).toMatchObject({ ok: false, reason: 'pairing-token-used' });
    expect(must(resolveSecret(world.stateRoot, IDENTITY, BRIDGE_TOKEN_SECRET, { env: world.env }))).toBe(stored.value);
  });

  it('names each bridge refusal cause', async () => {
    const service = await startService({ databasePath: join(tempDir('bots-refusals-'), 'state.sqlite'), hosts: HOSTS });
    const world = botWorld();
    const base = { stateRoot: world.stateRoot, identity: IDENTITY, env: world.env };

    expect(await registerBridge({ ...base, url: 'ftp://example.invalid', pairingToken: 'token', host: 'host-z' })).toMatchObject({ ok: false, reason: 'bridge-url-invalid' });
    expect(await registerBridge({ ...base, url: service.url, pairingToken: '   ', host: 'host-z' })).toMatchObject({ ok: false, reason: 'pairing-token-missing' });
    expect(await registerBridge({ ...base, url: service.url, pairingToken: 'no-such-token', host: 'host-z' })).toMatchObject({ ok: false, reason: 'pairing-token-invalid' });
    const taken = service.issuePairingToken();
    expect(await registerBridge({ ...base, url: service.url, pairingToken: taken, host: 'host-a' })).toMatchObject({ ok: false, reason: 'host-taken' });

    const runInput = { checkoutRoot: world.checkoutRoot, skilledTree: world.skilledTree, stateRoot: world.stateRoot, identity: IDENTITY, env: world.env, waitMs: 0 };
    expect(await runBridgeOnce(runInput)).toMatchObject({ ok: false, reason: 'bridge-not-registered' });
    mkdirSync(dirname(bridgeRegistrationPath(world.stateRoot, IDENTITY)), { recursive: true });
    writeFileSync(bridgeRegistrationPath(world.stateRoot, IDENTITY), '{bad');
    expect(await runBridgeOnce(runInput)).toMatchObject({ ok: false, reason: 'bridge-registration-invalid' });
    writeFileSync(bridgeRegistrationPath(world.stateRoot, IDENTITY), JSON.stringify({ schemaVersion: 1, url: service.url, host: 'host-mac' }));
    expect(await runBridgeOnce(runInput)).toMatchObject({ ok: false, reason: 'bridge-token-missing' });

    const mac = botWorld();
    approveBots(mac);
    await registerMac(mac, service);
    writeFileSync(runOnFile(mac.checkoutRoot, 'manual-ok'), JSON.stringify({ runOn: 'host-other' }));
    const vm = new BridgeClient({ url: service.url, host: 'host-vm', token: 'tok-vm' });
    expect((await vm.enqueue({ identity: IDENTITY, botId: 'manual-ok', specFolder: null, request: { kind: 'manual' }, runOn: 'any' })).ok).toBe(true);
    expect(await runBridgeOnce({ checkoutRoot: mac.checkoutRoot, skilledTree: mac.skilledTree, stateRoot: mac.stateRoot, identity: IDENTITY, env: mac.env, waitMs: 0 })).toMatchObject({ ok: false, reason: 'run-on-mismatch' });
  });

  it('refuses a paired bridge token on pairing-token issuance so it cannot enroll another host', async () => {
    const service = await startService({ databasePath: join(tempDir('bots-pairing-auth-'), 'state.sqlite'), hosts: HOSTS });
    const pairedResponse = await fetch(`${service.url}/v1/pair`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ pairingToken: service.issuePairingToken(), host: 'host-mac' }),
    });
    expect(pairedResponse.status).toBe(200);
    const paired = (await pairedResponse.json()) as { token: string };

    const refused = await fetch(`${service.url}/v1/pairing-token`, {
      method: 'POST',
      headers: { authorization: `Bearer ${paired.token}` },
    });
    expect(refused.status).toBe(403);
    const refusedBody = (await refused.json()) as Record<string, unknown>;
    expect(refusedBody).toMatchObject({ ok: false, error: 'forbidden' });
    expect(typeof refusedBody.pairingToken).toBe('undefined');

    const enroll = await fetch(`${service.url}/v1/pair`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ pairingToken: refusedBody.pairingToken, host: 'host-other' }),
    });
    expect(enroll.status).toBe(400);
    expect(((await enroll.json()) as { ok?: boolean }).ok).toBe(false);

    const operatorMint = await fetch(`${service.url}/v1/pairing-token`, {
      method: 'POST',
      headers: { authorization: 'Bearer tok-vm' },
    });
    expect(operatorMint.status).toBe(200);
    const operatorBody = (await operatorMint.json()) as { pairingToken?: string };
    expect(typeof operatorBody.pairingToken).toBe('string');
  });

  it('opens a connection of its own for each request, so an idle one is never reset', async () => {
    const seen: (string | undefined)[] = [];
    const server = createHttpServer((request, response) => {
      seen.push(request.headers.connection);
      response.end('{}');
    });
    await new Promise<void>((up) => { server.listen(0, '127.0.0.1', up); });
    const address = server.address();
    const port = typeof address === 'object' && address !== null ? address.port : 0;
    try {
      const client = new BridgeClient({ url: `http://127.0.0.1:${port}`, host: 'host-mac', token: 'tok-mac' });
      await client.claim(IDENTITY, 0);
      await client.claim(IDENTITY, 0);
      expect(seen.length).toBeGreaterThanOrEqual(2);
      expect(new Set(seen)).toEqual(new Set(['close']));
    } finally {
      server.close();
    }
  });

  it('names an unrecorded run and a missing local record', async () => {
    const service = await startService({ databasePath: join(tempDir('bots-unrecorded-'), 'state.sqlite'), hosts: HOSTS });
    const vm = new BridgeClient({ url: service.url, host: 'host-vm', token: 'tok-vm' });

    const mac = botWorld();
    await registerMac(mac, service, 'host-mac');
    mkdirSync(dirname(runOnFile(mac.checkoutRoot, 'nosuch')), { recursive: true });
    writeFileSync(runOnFile(mac.checkoutRoot, 'nosuch'), JSON.stringify({ runOn: 'any' }));
    expect((await vm.enqueue({ identity: IDENTITY, botId: 'nosuch', specFolder: null, request: { kind: 'scheduled', scheduleIndex: 0 }, runOn: 'any' })).ok).toBe(true);
    expect(await runBridgeOnce({ checkoutRoot: mac.checkoutRoot, skilledTree: mac.skilledTree, stateRoot: mac.stateRoot, identity: IDENTITY, env: mac.env, waitMs: 0 })).toMatchObject({
      ok: false,
      reason: 'bridge-run-unrecorded',
    });

    const mac2 = botWorld();
    const authRoot = tempDir('bots-auth-root-');
    writeHost(mac2.stateRoot, { name: 'host-mac-2', role: 'active' });
    must(await registerBridge({
      url: service.url,
      pairingToken: service.issuePairingToken(),
      stateRoot: authRoot,
      identity: IDENTITY,
      env: mac2.env,
      host: 'host-mac-2',
    }));
    writeFileSync(runOnFile(mac2.checkoutRoot, 'manual-ok'), JSON.stringify({ runOn: 'any' }));
    // The bridge checks the approval recorded in the state root it was given, so that root needs the approval even though the runner records elsewhere.
    approveDefinition({
      stateRoot: authRoot,
      identity: IDENTITY,
      checkoutRoot: mac2.checkoutRoot,
      botId: 'manual-ok',
      definitionDigest: digestOf(readFileSync(join(mac2.checkoutRoot, 'bots', 'manual-ok', 'BOT.md'))),
      by: 'enable',
    });
    expect((await vm.enqueue({ identity: IDENTITY, botId: 'manual-ok', specFolder: null, request: { kind: 'manual' }, runOn: 'any' })).ok).toBe(true);
    expect(await runBridgeOnce({ checkoutRoot: mac2.checkoutRoot, skilledTree: mac2.skilledTree, stateRoot: authRoot, identity: IDENTITY, env: mac2.env, waitMs: 0 })).toMatchObject({
      ok: false,
      reason: 'bridge-record-missing',
    });

    // A manual claim is checked against the recorded approval before the runner starts, so it stops earlier than a scheduled one.
    expect((await vm.enqueue({ identity: IDENTITY, botId: 'nosuch', specFolder: null, request: { kind: 'manual' }, runOn: 'any' })).ok).toBe(true);
    expect(await runBridgeOnce({ checkoutRoot: mac.checkoutRoot, skilledTree: mac.skilledTree, stateRoot: mac.stateRoot, identity: IDENTITY, env: mac.env, waitMs: 0 })).toMatchObject({
      ok: false,
      reason: 'definition-missing',
    });
  });
});

describe('runOn placement and ordinary bots', () => {
  it('reads any or a machine name from the bot runOn marker and refuses a malformed one', () => {
    const world = botWorld();
    expect(readRunOn(world.checkoutRoot, 'manual-ok')).toEqual({ ok: true, value: null });
    writeFileSync(runOnFile(world.checkoutRoot, 'manual-ok'), '{bad');
    expect(readRunOn(world.checkoutRoot, 'manual-ok')).toMatchObject({ ok: false, reason: 'run-on-invalid' });
    writeFileSync(runOnFile(world.checkoutRoot, 'manual-ok'), JSON.stringify({ runOn: '' }));
    expect(readRunOn(world.checkoutRoot, 'manual-ok')).toMatchObject({ ok: false, reason: 'run-on-invalid' });
    writeFileSync(runOnFile(world.checkoutRoot, 'manual-ok'), JSON.stringify({ runOn: 'host-mac' }));
    expect(readRunOn(world.checkoutRoot, 'manual-ok')).toEqual({ ok: true, value: { runOn: 'host-mac' } });
  });

  it('runs a bot with runOn: any locally in local mode exactly as before', async () => {
    const world = botWorld();
    approveBots(world);
    writeFileSync(runOnFile(world.checkoutRoot, 'manual-ok'), JSON.stringify({ runOn: 'any' }));
    const run = await cli(world, ['run', 'manual-ok']);
    expect(run.status, run.stderr).toBe(0);
    expect(stubRunCount(world)).toBe(1);
  });

  it('routes a shared-mode fire for a bot without runOn locally', async () => {
    const service = await startService({ databasePath: join(tempDir('bots-ordinary-'), 'state.sqlite'), hosts: HOSTS });
    const world = botWorld();
    approveBots(world);
    writeHost(world.stateRoot, { name: 'host-vm', role: 'active', state: { mode: 'shared', url: service.url, token: 'tok-vm' } });
    const run = await cli(world, ['run', 'manual-ok']);
    expect(run.status, run.stderr).toBe(0);
    expect(stubRunCount(world)).toBe(1);
    const vm = new BridgeClient({ url: service.url, host: 'host-vm', token: 'tok-vm' });
    expect(await vm.claim(IDENTITY, 0)).toEqual({ ok: true, value: null });
  });
});

describe('ready queue and bridge claim loop', () => {
  it('turns a shared-mode fire for runOn: any into a ready run, then claims, runs with the fake executor and reports the record', async () => {
    const service = await startService({ databasePath: join(tempDir('bots-claim-run-'), 'state.sqlite'), hosts: HOSTS });
    const vm = botWorld();
    approveBots(vm);
    writeFileSync(runOnFile(vm.checkoutRoot, 'manual-ok'), JSON.stringify({ runOn: 'any' }));
    writeHost(vm.stateRoot, { name: 'host-vm', role: 'active', state: { mode: 'shared', url: service.url, token: 'tok-vm' } });
    const fire = await cli(vm, ['run', 'manual-ok']);
    expect(fire.status, fire.stderr).toBe(0);
    expect(fire.stdout).toContain('queued');
    expect(stubRunCount(vm)).toBe(0);

    const mac = botWorld();
    approveBots(mac);
    writeFileSync(runOnFile(mac.checkoutRoot, 'manual-ok'), JSON.stringify({ runOn: 'any' }));
    const client = await registerMac(mac, service);
    const ran = await runBridgeOnce({ checkoutRoot: mac.checkoutRoot, skilledTree: mac.skilledTree, stateRoot: mac.stateRoot, identity: IDENTITY, env: mac.env, waitMs: 0 });
    expect(ran.ok, ran.ok ? '' : `${ran.reason}: ${ran.detail ?? ''}`).toBe(true);
    if (!ran.ok || ran.value.kind !== 'ran') throw new Error('bridge did not run the ready run');
    expect(ran.value.botId).toBe('manual-ok');
    expect(stubRunCount(mac)).toBe(1);
    expect(stubRunCount(vm)).toBe(0);

    const token = must(resolveSecret(mac.stateRoot, IDENTITY, BRIDGE_TOKEN_SECRET, { env: mac.env }));
    const shared = new SharedLeaseClient({ url: service.url, host: 'host-mac', token });
    const stored = await shared.getState(`ready:${ran.value.readyId}`, `records/${ran.value.runId}.json`);
    expect(stored.ok).toBe(true);
    if (stored.ok) {
      expect(stored.value?.value).toMatchObject({ identity: { runId: ran.value.runId, botId: 'manual-ok' } });
    }
    expect(await client.claim(IDENTITY, 0)).toEqual({ ok: true, value: null });

    const idle = await runBridgeOnce({ checkoutRoot: mac.checkoutRoot, skilledTree: mac.skilledTree, stateRoot: mac.stateRoot, identity: IDENTITY, env: mac.env, waitMs: 0 });
    expect(idle).toEqual({ ok: true, value: { kind: 'idle' } });
  });

  it('refuses a claimed run whose bot has no runOn marker or a malformed marker and leaves the claim free', async () => {
    const service = await startService({ databasePath: join(tempDir('bots-placement-refuse-'), 'state.sqlite'), hosts: HOSTS });
    const mac = botWorld();
    approveBots(mac);
    const client = await registerMac(mac, service);
    const vm = new BridgeClient({ url: service.url, host: 'host-vm', token: 'tok-vm' });
    const sent = await vm.enqueue({ identity: IDENTITY, botId: 'manual-ok', specFolder: null, request: { kind: 'manual' }, runOn: 'any' });
    expect(sent.ok).toBe(true);
    const input = { checkoutRoot: mac.checkoutRoot, skilledTree: mac.skilledTree, stateRoot: mac.stateRoot, identity: IDENTITY, env: mac.env, waitMs: 0 };

    expect(await runBridgeOnce(input)).toMatchObject({ ok: false, reason: 'run-on-missing' });
    expect(stubRunCount(mac)).toBe(0);

    writeFileSync(runOnFile(mac.checkoutRoot, 'manual-ok'), '{bad');
    expect(await runBridgeOnce(input)).toMatchObject({ ok: false, reason: 'run-on-invalid' });
    expect(stubRunCount(mac)).toBe(0);

    // Each placement refusal released its claim, so the same ready run is claimable again at once.
    expect(await runBridgeOnce(input)).toMatchObject({ ok: false, reason: 'run-on-invalid' });

    writeFileSync(runOnFile(mac.checkoutRoot, 'manual-ok'), JSON.stringify({ runOn: 'any' }));
    const ran = await runBridgeOnce(input);
    expect(ran.ok).toBe(true);
    if (ran.ok && ran.value.kind === 'ran') expect(ran.value.botId).toBe('manual-ok');
    expect(stubRunCount(mac)).toBe(1);
    expect(await client.claim(IDENTITY, 0)).toEqual({ ok: true, value: null });
  });

  it('releases a scheduled run on a standby host, also when the role goes down right after the claim', async () => {
    const service = await startService({ databasePath: join(tempDir('bots-bridge-standby-'), 'state.sqlite'), hosts: HOSTS });
    const vm = new BridgeClient({ url: service.url, host: 'host-vm', token: 'tok-vm' });
    const mac = botWorld();
    approveBots(mac);
    writeFileSync(runOnFile(mac.checkoutRoot, 'manual-ok'), JSON.stringify({ runOn: 'any' }));
    await registerMac(mac, service);
    const sent = must(await vm.enqueue({ identity: IDENTITY, botId: 'manual-ok', specFolder: null, request: { kind: 'scheduled', scheduleIndex: 0 }, runOn: 'any' }));
    const input = { checkoutRoot: mac.checkoutRoot, skilledTree: mac.skilledTree, stateRoot: mac.stateRoot, identity: IDENTITY, env: mac.env, waitMs: 0 };

    writeHost(mac.stateRoot, { name: 'host-mac', role: 'standby' });
    expect(await runBridgeOnce({ ...input, fetchImpl: olderServiceFetch })).toEqual({ ok: true, value: { kind: 'idle', released: true } });

    // Here the bridge still sees an active host. The first read of the environment after the claim lowers the role, which is just before the run starts.
    writeHost(mac.stateRoot, { name: 'host-mac', role: 'active' });
    let isClaimed = false;
    let lowered = 0;
    const env = new Proxy({ ...mac.env }, {
      get: (target, name) => {
        if (isClaimed && lowered === 0) {
          lowered += 1;
          writeHost(mac.stateRoot, { name: 'host-mac', role: 'standby' });
        }
        return Reflect.get(target, name) as string | undefined;
      },
    });
    const fetchImpl: typeof fetch = async (...args) => {
      const reply = await fetch(...args);
      if (String(args[0]).endsWith('/v1/ready/claim')) isClaimed = true;
      return reply;
    };
    expect(await runBridgeOnce({ ...input, env, fetchImpl })).toEqual({ ok: true, value: { kind: 'idle', released: true } });
    expect(lowered).toBe(1);
    expect(stubRunCount(mac)).toBe(0);

    // The run is still ready, so another host takes it at once.
    const taken = must(await vm.claim(IDENTITY, 0));
    expect(taken?.run.id).toBe(sent.readyId);
  });

  it('runs a manual run on a standby host and waits between the claims it has to release', async () => {
    const service = await startService({ databasePath: join(tempDir('bots-bridge-standby-loop-'), 'state.sqlite'), hosts: HOSTS });
    const vm = new BridgeClient({ url: service.url, host: 'host-vm', token: 'tok-vm' });
    const mac = botWorld();
    approveBots(mac);
    writeFileSync(runOnFile(mac.checkoutRoot, 'manual-ok'), JSON.stringify({ runOn: 'any' }));
    await registerMac(mac, service);
    writeHost(mac.stateRoot, { name: 'host-mac', role: 'standby' });
    const input = { checkoutRoot: mac.checkoutRoot, skilledTree: mac.skilledTree, stateRoot: mac.stateRoot, identity: IDENTITY, env: mac.env, waitMs: 0 };
    must(await vm.enqueue({ identity: IDENTITY, botId: 'manual-ok', specFolder: null, request: { kind: 'manual' }, runOn: 'any' }));
    expect(must(await runBridgeOnce(input))).toMatchObject({ kind: 'ran', runOutcome: 'completed' });

    must(await vm.enqueue({ identity: IDENTITY, botId: 'manual-ok', specFolder: null, request: { kind: 'scheduled', scheduleIndex: 0 }, runOn: 'any' }));
    let claims = 0;
    const stop = new AbortController();
    const fetchImpl: typeof fetch = async (...args) => {
      if (String(args[0]).endsWith('/v1/ready/claim')) claims += 1;
      return await olderServiceFetch(...args);
    };
    setTimeout(() => stop.abort(), 1_000);
    expect(must(await runBridge({ ...input, fetchImpl, signal: stop.signal, backoffMs: 200 }))).toEqual({ runs: 0, stopped: true });
    expect(claims).toBeGreaterThanOrEqual(2);
    expect(claims).toBeLessThanOrEqual(4);
  }, 30_000);

  it('passes over a scheduled run at the front of the queue on a standby host and runs the manual run behind it', async () => {
    const service = await startService({ databasePath: join(tempDir('bots-bridge-standby-front-'), 'state.sqlite'), hosts: HOSTS });
    const vm = new BridgeClient({ url: service.url, host: 'host-vm', token: 'tok-vm' });
    const mac = botWorld();
    approveBots(mac);
    writeFileSync(runOnFile(mac.checkoutRoot, 'manual-ok'), JSON.stringify({ runOn: 'any' }));
    await registerMac(mac, service);
    writeHost(mac.stateRoot, { name: 'host-mac', role: 'standby' });
    const input = { checkoutRoot: mac.checkoutRoot, skilledTree: mac.skilledTree, stateRoot: mac.stateRoot, identity: IDENTITY, env: mac.env, waitMs: 0 };
    const front = must(await vm.enqueue({ identity: IDENTITY, botId: 'manual-ok', specFolder: null, request: { kind: 'scheduled', scheduleIndex: 0 }, runOn: 'any' }));
    // Runs queued in one millisecond are ordered by their random id, so the second one waits for a later time stamp.
    await new Promise((resolveWait) => setTimeout(resolveWait, 5));
    const behind = must(await vm.enqueue({ identity: IDENTITY, botId: 'manual-ok', specFolder: null, request: { kind: 'manual' }, runOn: 'any' }));

    expect(must(await runBridgeOnce(input))).toMatchObject({ kind: 'ran', readyId: behind.readyId, runOutcome: 'completed' });
    expect(must(await runBridgeOnce(input))).toEqual({ kind: 'idle' });
    // The scheduled run was never claimed, so an active host takes it at once.
    expect(must(await vm.claim(IDENTITY, 0))?.run.id).toBe(front.readyId);
  });

  it('refuses a bridged manual run on a drifted checkout before the runner starts and writes no approval', async () => {
    const service = await startService({ databasePath: join(tempDir('bots-bridge-drifted-'), 'state.sqlite'), hosts: HOSTS });
    const vm = new BridgeClient({ url: service.url, host: 'host-vm', token: 'tok-vm' });
    const mac = botWorld();
    approveBots(mac);
    writeFileSync(runOnFile(mac.checkoutRoot, 'manual-ok'), JSON.stringify({ runOn: 'any' }));
    await registerMac(mac, service);

    const definition = join(mac.checkoutRoot, 'bots', 'manual-ok', 'BOT.md');
    const approvedDefinition = readFileSync(definition, 'utf8');
    const approval = approvalFile(mac.stateRoot, IDENTITY, 'manual-ok');
    const approvalBefore = readFileSync(approval);

    writeFileSync(definition, `${approvedDefinition}Changed after approval.\n`);
    expect((await vm.enqueue({ identity: IDENTITY, botId: 'manual-ok', specFolder: null, request: { kind: 'manual' }, runOn: 'any' })).ok).toBe(true);
    const input = { checkoutRoot: mac.checkoutRoot, skilledTree: mac.skilledTree, stateRoot: mac.stateRoot, identity: IDENTITY, env: mac.env, waitMs: 0 };
    expect(await runBridgeOnce(input)).toMatchObject({ ok: false, reason: 'definition-drifted' });
    expect(stubRunCount(mac)).toBe(0);
    // A manual runner run would approve the changed bytes anew, so the bridged refusal must leave the recorded approval untouched.
    expect(readFileSync(approval).equals(approvalBefore)).toBe(true);

    // The refusal released its claim, so restoring the approved bytes makes the same ready run claimable at once.
    writeFileSync(definition, approvedDefinition);
    const ran = await runBridgeOnce(input);
    expect(ran.ok, ran.ok ? '' : `${ran.reason}: ${ran.detail ?? ''}`).toBe(true);
    if (ran.ok && ran.value.kind === 'ran') expect(ran.value.botId).toBe('manual-ok');
    expect(stubRunCount(mac)).toBe(1);
  });

  it('polls once through the CLI and names that no ready run is waiting', async () => {
    const service = await startService({ databasePath: join(tempDir('bots-cli-run-'), 'state.sqlite'), hosts: HOSTS });
    const mac = botWorld();
    await registerMac(mac, service);
    const polled = await cli(mac, ['bridge', 'run', '--once']);
    expect(polled.status, polled.stderr).toBe(0);
    expect(polled.stdout).toContain('no ready runs');
  });

  it('claims only a run whose runOn names any or the claiming machine', async () => {
    const service = await startService({ databasePath: join(tempDir('bots-runon-filter-'), 'state.sqlite'), hosts: HOSTS });
    const vm = new BridgeClient({ url: service.url, host: 'host-vm', token: 'tok-vm' });
    const mac = new BridgeClient({ url: service.url, host: 'host-a', token: 'tok-a' });
    const enqueued = await vm.enqueue({
      identity: IDENTITY,
      botId: 'manual-ok',
      specFolder: null,
      request: { kind: 'manual' },
      runOn: 'host-a',
    });
    expect(enqueued.ok).toBe(true);

    expect(await vm.claim(IDENTITY, 0)).toEqual({ ok: true, value: null });
    const claimed = await mac.claim(IDENTITY, 0);
    expect(claimed.ok).toBe(true);
    if (claimed.ok) expect(claimed.value?.run.runOn).toBe('host-a');

    const any = await vm.enqueue({
      identity: IDENTITY,
      botId: 'manual-ok',
      specFolder: null,
      request: { kind: 'manual' },
      runOn: 'any',
    });
    expect(any.ok).toBe(true);
    const anyClaim = await vm.claim(IDENTITY, 0);
    expect(anyClaim.ok).toBe(true);
    if (anyClaim.ok && any.ok) expect(anyClaim.value?.run.id).toBe(any.value.readyId);
  });

  it('claims one ready run at a time and hands two waiting bridges distinct ready runs', async () => {
    const service = await startService({ databasePath: join(tempDir('bots-many-ready-'), 'state.sqlite'), hosts: HOSTS });
    const vm = new BridgeClient({ url: service.url, host: 'host-vm', token: 'tok-vm' });
    const mac = new BridgeClient({ url: service.url, host: 'host-a', token: 'tok-a' });
    const other = new BridgeClient({ url: service.url, host: 'host-b', token: 'tok-b' });
    const ids: string[] = [];
    for (let i = 0; i < 3; i += 1) {
      const sent = await vm.enqueue({ identity: IDENTITY, botId: 'manual-ok', specFolder: null, request: { kind: 'manual' }, runOn: 'any' });
      expect(sent.ok).toBe(true);
      if (sent.ok) ids.push(sent.value.readyId);
    }
    const [first, second] = await Promise.all([mac.claim(IDENTITY, 0), other.claim(IDENTITY, 0)]);
    expect(first.ok && second.ok).toBe(true);
    if (!first.ok || !second.ok) return;
    const claimedIds = [first.value?.run.id, second.value?.run.id];
    expect(new Set(claimedIds).size).toBe(2);
    expect(claimedIds.every((id) => typeof id === 'string' && ids.includes(id))).toBe(true);
    const third = await mac.claim(IDENTITY, 0);
    expect(third.ok).toBe(true);
    if (third.ok) expect(claimedIds).not.toContain(third.value?.run.id);
  });

  it('returns empty after the wait when no ready run exists and wakes when one arrives', async () => {
    const service = await startService({ databasePath: join(tempDir('bots-empty-ready-'), 'state.sqlite'), hosts: HOSTS });
    const vm = new BridgeClient({ url: service.url, host: 'host-vm', token: 'tok-vm' });
    const mac = new BridgeClient({ url: service.url, host: 'host-a', token: 'tok-a' });
    expect(await mac.claim(IDENTITY, 20)).toEqual({ ok: true, value: null });

    const started = Date.now();
    const waiting = mac.claim(IDENTITY, 2_000);
    await new Promise((done) => setTimeout(done, 30));
    const sent = await vm.enqueue({ identity: IDENTITY, botId: 'manual-ok', specFolder: null, request: { kind: 'manual' }, runOn: 'any' });
    expect(sent.ok).toBe(true);
    const claimed = await waiting;
    expect(claimed.ok).toBe(true);
    if (claimed.ok) expect(claimed.value?.run.botId).toBe('manual-ok');
    // A ready run is claimed well inside the 5 s default poll target once it is enqueued.
    expect(Date.now() - started).toBeLessThan(5_000);
  });

  it('refuses an unreachable service, backs off and retries, claiming nothing', async () => {
    const url = await closedLoopbackUrl();
    const client = new BridgeClient({ url, host: 'host-mac', token: 'tok-mac', requestTimeoutMs: 200 });
    const claim = await client.claim(IDENTITY, 0);
    expect(claim).toMatchObject({ ok: false, reason: 'state-service-unavailable' });

    const world = botWorld();
    approveBots(world);
    const stateRoot = world.stateRoot;
    mkdirSync(join(stateRoot, encodeURIComponent(IDENTITY.toLowerCase())), { recursive: true });
    writeFileSync(bridgeRegistrationPath(stateRoot, IDENTITY), `${JSON.stringify({ schemaVersion: 1, url, host: 'host-mac' })}\n`, { mode: 0o600 });
    must(setSecret({ stateRoot, identity: IDENTITY, name: BRIDGE_TOKEN_SECRET, value: 'vault-token-value', setBy: 'test', env: world.env }));
    const controller = new AbortController();
    let unavailable = 0;
    const outcome = await runBridge({
      checkoutRoot: world.checkoutRoot,
      skilledTree: world.skilledTree,
      stateRoot,
      identity: IDENTITY,
      env: world.env,
      waitMs: 0,
      backoffMs: 5,
      maxBackoffMs: 10,
      signal: controller.signal,
      onEvent: (event) => {
        if (event.type !== 'unavailable') return;
        unavailable += 1;
        if (unavailable === 2) controller.abort();
      },
    });
    expect(outcome.ok).toBe(true);
    if (outcome.ok) expect(outcome.value.stopped).toBe(true);
    expect(unavailable).toBeGreaterThanOrEqual(2);
    expect(stubRunCount(world)).toBe(0);
  });
});

describe('lost bridge fencing', () => {
  it('reoffers a claim after the lease term and refuses a lost bridge late report lease-fenced', async () => {
    const clock = fakeClock();
    const service = await startService({ databasePath: join(tempDir('bots-lost-bridge-'), 'state.sqlite'), hosts: HOSTS, now: clock.now });
    const vm = new BridgeClient({ url: service.url, host: 'host-vm', token: 'tok-vm' });
    const bridgeA = new BridgeClient({ url: service.url, host: 'host-a', token: 'tok-a' });
    const bridgeB = new BridgeClient({ url: service.url, host: 'host-b', token: 'tok-b' });
    const sent = await vm.enqueue({ identity: IDENTITY, botId: 'manual-ok', specFolder: null, request: { kind: 'manual' }, runOn: 'any' });
    expect(sent.ok).toBe(true);
    if (!sent.ok) return;

    const first = await bridgeA.claim(IDENTITY, 0);
    expect(first.ok).toBe(true);
    if (!first.ok || first.value === null) return;
    expect(await bridgeB.claim(IDENTITY, 0)).toEqual({ ok: true, value: null });

    clock.advance(SHARED_LEASE_TERM_MS + 1);
    const taken = await bridgeB.claim(IDENTITY, 0);
    expect(taken.ok).toBe(true);
    if (!taken.ok || taken.value === null) return;
    expect(taken.value.run.id).toBe(first.value.run.id);
    expect(taken.value.lease.token).toBeGreaterThan(first.value.lease.token);

    const late = await bridgeA.report(first.value.lease.key, first.value.lease.token, 'run-late', { late: true });
    expect(late).toMatchObject({ ok: false, reason: 'lease-fenced' });
    const staleRenew = await bridgeA.renew(first.value.lease.key, first.value.lease.token);
    expect(staleRenew).toMatchObject({ ok: false, reason: 'lease-fenced' });

    const shared = new SharedLeaseClient({ url: service.url, host: 'host-a', token: 'tok-a' });
    const refusedWrite = await shared.getState(first.value.lease.key, 'records/run-late.json');
    expect(refusedWrite.ok && refusedWrite.value).toBeNull();

    const reported = await bridgeB.report(taken.value.lease.key, taken.value.lease.token, 'run-ok', { identity: { runId: 'run-ok', botId: 'manual-ok' } });
    expect(reported.ok).toBe(true);
    const stored = await shared.getState(taken.value.lease.key, 'records/run-ok.json');
    expect(stored.ok && stored.value?.value).toMatchObject({ identity: { runId: 'run-ok', botId: 'manual-ok' } });
    expect(await bridgeA.claim(IDENTITY, 0)).toEqual({ ok: true, value: null });
  });

  it('aborts a bridged run lease-fenced when its claim renewal is fenced', async () => {
    const clock = fakeClock();
    const service = await startService({ databasePath: join(tempDir('bots-bridge-fenced-'), 'state.sqlite'), hosts: HOSTS, now: clock.now });
    const vm = new BridgeClient({ url: service.url, host: 'host-vm', token: 'tok-vm' });
    const bridgeB = new BridgeClient({ url: service.url, host: 'host-b', token: 'tok-b' });
    const mac = botWorld();
    approveBots(mac);
    writeFileSync(runOnFile(mac.checkoutRoot, 'slow'), JSON.stringify({ runOn: 'any' }));
    await registerMac(mac, service);
    const sent = await vm.enqueue({ identity: IDENTITY, botId: 'slow', specFolder: null, request: { kind: 'manual' }, runOn: 'any' });
    expect(sent.ok).toBe(true);
    if (!sent.ok) return;

    // The fixture child sleeps until it is told to hurry, so only the lost claim can end this run soon.
    const running = runBridgeOnce({
      checkoutRoot: mac.checkoutRoot,
      skilledTree: mac.skilledTree,
      stateRoot: mac.stateRoot,
      identity: IDENTITY,
      env: mac.env,
      waitMs: 0,
      leaseHeartbeatMs: 50,
    });
    await waitFor(() => stubRunCount(mac) >= 1, 20_000);

    clock.advance(SHARED_LEASE_TERM_MS + 1);
    const taken = await bridgeB.claim(IDENTITY, 0);
    expect(taken.ok).toBe(true);
    // An empty claim would skip every fencing assertion below, so the competing bridge must hold the run.
    expect(taken.ok && taken.value).not.toBeNull();
    if (!taken.ok || taken.value === null) throw new Error('the competing bridge claimed nothing');
    expect(taken.value.run.id).toBe(sent.value.readyId);

    const fencedAt = Date.now();
    const bridged = await running;
    expect(Date.now() - fencedAt).toBeLessThan(15_000);
    expect(bridged).toMatchObject({ ok: false, reason: 'lease-fenced' });

    // The runner records its own end locally before the bridge tries to report under the lost claim.
    const receipts = readdirSync(join(mac.home, 'stub-receipts'));
    expect(receipts).toHaveLength(1);
    const local = readRunRecord(mac.stateRoot, IDENTITY, receipts[0].replace(/\.json$/, ''));
    expect(local.ok && local.value.record.exit.reason).toBe('lease-fenced');
  });
});

describe('bridged spend across hosts', () => {
  it('reports the ready run ledger spend on each renewal so the next claimant inherits it', async () => {
    const clock = fakeClock();
    const service = await startService({ databasePath: join(tempDir('bots-bridge-spend-'), 'state.sqlite'), hosts: HOSTS, now: clock.now });
    const vm = new BridgeClient({ url: service.url, host: 'host-vm', token: 'tok-vm' });
    const bridgeB = new BridgeClient({ url: service.url, host: 'host-b', token: 'tok-b' });
    const mac = botWorld();
    approveBots(mac);
    writeFileSync(runOnFile(mac.checkoutRoot, 'slow'), JSON.stringify({ runOn: 'any' }));
    await registerMac(mac, service);
    const sent = await vm.enqueue({ identity: IDENTITY, botId: 'slow', specFolder: null, request: { kind: 'manual' }, runOn: 'any' });
    if (!sent.ok) throw new Error('enqueue refused');
    // Spend this host already made on the ready run, as its gateway would have settled it.
    raiseLedgerFloor(mac.stateRoot, IDENTITY, `ready-${sent.value.readyId}`, 0.008);

    const running = runBridgeOnce({
      checkoutRoot: mac.checkoutRoot,
      skilledTree: mac.skilledTree,
      stateRoot: mac.stateRoot,
      identity: IDENTITY,
      env: mac.env,
      waitMs: 0,
      leaseHeartbeatMs: 50,
    });
    await waitFor(() => stubRunCount(mac) >= 1, 20_000);
    // Several heartbeats pass on the real clock, each one renewing with the ledger's spend.
    await new Promise((settle) => setTimeout(settle, 400));

    clock.advance(SHARED_LEASE_TERM_MS + 1);
    const taken = await bridgeB.claim(IDENTITY, 0);
    if (!taken.ok || taken.value === null) throw new Error('the second bridge claimed nothing');
    expect(taken.value.run.id).toBe(sent.value.readyId);
    expect(taken.value.spentUsd).toBeGreaterThanOrEqual(0.008);
    await running;
  });

  it('raises a re-claiming host ledger to the spend another host renewed, so the cap holds across hosts', async () => {
    const clock = fakeClock();
    const service = await startService({ databasePath: join(tempDir('bots-bridge-reclaim-'), 'state.sqlite'), hosts: HOSTS, now: clock.now });
    const vm = new BridgeClient({ url: service.url, host: 'host-vm', token: 'tok-vm' });
    const bridgeA = new BridgeClient({ url: service.url, host: 'host-a', token: 'tok-a' });
    const sent = await vm.enqueue({ identity: IDENTITY, botId: 'manual-ok', specFolder: null, request: { kind: 'manual' }, runOn: 'any' });
    if (!sent.ok) throw new Error('enqueue refused');
    const first = await bridgeA.claim(IDENTITY, 0);
    if (!first.ok || first.value === null) throw new Error('the first bridge claimed nothing');
    expect(first.value.spentUsd).toBe(0);
    expect((await bridgeA.renew(first.value.lease.key, first.value.lease.token, 0.008)).ok).toBe(true);
    clock.advance(SHARED_LEASE_TERM_MS + 1);

    const mac = botWorld();
    approveBots(mac);
    writeFileSync(runOnFile(mac.checkoutRoot, 'manual-ok'), JSON.stringify({ runOn: 'any' }));
    await registerMac(mac, service);
    const ran = await runBridgeOnce({ checkoutRoot: mac.checkoutRoot, skilledTree: mac.skilledTree, stateRoot: mac.stateRoot, identity: IDENTITY, env: mac.env, waitMs: 0 });
    expect(ran.ok, ran.ok ? '' : `${ran.reason}: ${ran.detail ?? ''}`).toBe(true);

    const ledger = readLedger(gatewayPaths(mac.stateRoot, IDENTITY), `ready-${sent.value.readyId}`);
    expect(ledger.spentUsd).toBeGreaterThanOrEqual(0.008);
    expect(ledger.carriedUsd).toBe(0.008);
    expect(capRefusal({ maxCostUsd: 0.008, model: 'gpt-6-sol', ledger })).toMatch(/^cap-reached:/);
  });
});

describe('bridge job golden units', () => {
  const FIXED = {
    interpreter: '/usr/bin/node',
    runnerPath: '/home/ada/skilled/.skilled/bin/bots.cjs',
    checkoutRoot: '/home/ada/repo',
    skilledTree: '/home/ada/skilled',
    logPath: '/home/ada/.local/state/skilled-bots/acme-tool/logs/job.log',
    stateHome: '/home/ada/.local/state',
    pinned: { stateRoot: '/home/ada/.local/state/skilled-bots', identity: IDENTITY, operator: 'ada', fullAccess: false },
  };

  it('renders the kept-alive bridge job as golden launchd and systemd units', () => {
    const plist = must(renderBridgePlist({
      ...FIXED,
      label: 'com.skilled.bots.acme-tool.bridge',
      throttleSeconds: 60,
    }));
    expect(plist).toBe(golden('bridge.plist'));
    const units = must(renderSystemdUnits(must(parsePlistXml(plist))));
    expect(units.service).toBe(golden('bridge.service'));
    expect(units.service).toContain('ExecStart="/usr/bin/node" "/home/ada/skilled/.skilled/bin/bots.cjs" "bridge" "run"');
    expect(units.service).toContain('Restart=always\n');
    expect(units.timer).toBeNull();
    expect(units.path).toBeNull();
    expect(units.trigger).toBe('com.skilled.bots.acme-tool.bridge.service');
  });

  it('installs and uninstalls the kept-alive bridge job through the installer seams', () => {
    const checkoutRoot = tempRepo();
    writeConfig(checkoutRoot, { identity: IDENTITY });
    mkdirSync(join(checkoutRoot, '.skilled', 'bin'), { recursive: true });
    writeFileSync(join(checkoutRoot, '.skilled', 'bin', 'bots.cjs'), '// stand-in runner\n');
    const tsx = join(checkoutRoot, '.skilled', 'skills', 'system-skilled-bots', 'backend', 'node_modules', 'tsx');
    mkdirSync(tsx, { recursive: true });
    writeFileSync(join(tsx, 'package.json'), '{}');
    const home = tempDir('bots-bridge-home-');
    const configHome = join(home, '.config');
    const unitDir = join(configHome, 'systemd', 'user');
    let environment: string | null = 'HOME=/home/bots\nPATH=/usr/bin:/bin\n';
    const enabled = new Set<string>();
    const run = (args: string[]): CommandResult => {
      const [verb = '', ...rest] = args;
      const unit = rest.filter((arg) => !arg.startsWith('-')).at(-1) ?? '';
      switch (verb) {
        case 'daemon-reload':
          return { status: 0, stdout: '', stderr: '' };
        case 'enable':
          enabled.add(unit);
          return { status: 0, stdout: '', stderr: '' };
        case 'disable':
          enabled.delete(unit);
          return { status: 0, stdout: '', stderr: '' };
        case 'is-enabled':
          return enabled.has(unit) ? { status: 0, stdout: 'enabled\n', stderr: '' } : { status: 1, stdout: 'disabled\n', stderr: '' };
        case 'show':
          return { status: 0, stdout: 'ActiveState=inactive\nExecMainStartTimestampMonotonic=0\nExecMainStatus=0\n', stderr: '' };
        case 'show-environment':
          return environment === null ? { status: 1, stdout: '', stderr: 'Failed to connect to bus' } : { status: 0, stdout: environment, stderr: '' };
        default:
          return { status: 64, stdout: '', stderr: `unknown verb ${verb}` };
      }
    };
    const seams: InstallerSeams = {
      ...systemdSeams({ accountHome: home, configHome, systemctl: run }),
      checker: () => ({ exitCode: 0, lines: ['PASS: stub: checker stubbed'] }),
    };
    const env = isolatedEnv(tempDir('bots-bridge-state-'));
    const input = (extra: Partial<InstallInput> = {}): InstallInput => ({
      checkoutRoot,
      skilledTree: tempSkilledTree(true),
      botId: 'bridge',
      env,
      seams,
      ...extra,
    });
    const installed = must(installSchedule(input()));
    expect(installed.hold).toBe('first-install');
    expect(installed.labels).toEqual(['com.skilled.bots.acme_2ftool.bridge']);
    const enabledReport = must(enableSchedule(input()));
    expect(enabledReport.installed).toBe(true);
    expect(readdirSync(unitDir)).toEqual(['com.skilled.bots.acme_2ftool.bridge.service']);
    const unit = readFileSync(join(unitDir, 'com.skilled.bots.acme_2ftool.bridge.service'), 'utf8');
    expect(unit).toContain('"bridge" "run"');
    expect(unit).toContain('Restart=always\n');
    const stateRoot = join(env.XDG_STATE_HOME as string, 'system-skilled-bots');
    const record = readInstallRecord(stateRoot, IDENTITY, 'bridge');
    expect(record?.agent).toBe('bridge');
    expect(record?.labels).toEqual(['com.skilled.bots.acme_2ftool.bridge']);
    must(uninstallSchedule(input()));
    expect(existsSync(join(unitDir, 'com.skilled.bots.acme_2ftool.bridge.service'))).toBe(false);
    expect(readInstallRecord(stateRoot, IDENTITY, 'bridge')).toBeNull();
    environment = null;
  });
});
