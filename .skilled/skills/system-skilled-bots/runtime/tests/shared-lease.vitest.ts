// ───────────────────────────────────────────────────────────────────
// MODULE: Shared State Lease Tests
// ───────────────────────────────────────────────────────────────────
//
// Two hosts cooperate through one SQLite-backed lease service: acquire is a
// compare-and-swap, a lapsed lease is taken over with a higher fence token,
// a stale holder's write is refused, and the local pid lease stays the default.
// Every service runs in-process on loopback over temp SQLite files.

import { spawn } from 'node:child_process';
import { readFileSync, existsSync, readdirSync, writeFileSync } from 'node:fs';
import { createServer as createHttpServer, type Server as HttpServer } from 'node:http';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { hostname } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { SharedLeaseClient, startSharedLeaseRenewal } from '../lib/shared-lease.js';
import { readRunRecord } from '../lib/run-record.js';
import { leaseKey, runBot } from '../lib/runner.js';
import { hostFile, identityStatePaths, readHost, readHostResult, setHostRole, writeHost } from '../lib/state-root.js';
import { createStateService, SHARED_LEASE_TERM_MS } from '../state-service/server.js';
import { approveBots, botWorld, IDENTITY, stubRunCount } from './runner-support.js';
import { repetitions, stressIt } from './stress-support.js';
import { cleanupTemp, tempDir } from './support.js';

import type { HostStateConfig, HostRecord } from '../lib/state-root.js';
import type { StateService, StateServiceOptions } from '../state-service/server.js';

const requireCjs = createRequire(import.meta.url);
const Database = requireCjs('better-sqlite3') as new (file: string) => {
  exec(source: string): unknown;
  prepare(source: string): { all(): unknown[] };
  close(): unknown;
};

const HOSTS: Record<string, string> = { 'host-a': 'tok-a', 'host-b': 'tok-b' };

// A few keys and races prove independent keys and a single winner. The stress
// run keeps the thousand keys and the hundred races as load.
const DISTINCT_BOTS = repetitions(5, 1000);
const HOST_RACES = repetitions(5, 100);
const FIXTURE_SPEC_FOLDER = 'specs/demo/001-tidy';

const services: StateService[] = [];
const proxies: HttpServer[] = [];

afterEach(async () => {
  for (const proxy of proxies.splice(0)) {
    proxy.closeAllConnections();
    await new Promise<void>((resolve) => {
      try {
        proxy.close(() => resolve());
      } catch {
        resolve();
      }
    });
  }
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

function clientsFor(url: string): { a: SharedLeaseClient; b: SharedLeaseClient } {
  return {
    a: new SharedLeaseClient({ url, host: 'host-a', token: 'tok-a' }),
    b: new SharedLeaseClient({ url, host: 'host-b', token: 'tok-b' }),
  };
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

async function waitFor(check: () => Promise<boolean>, timeoutMs = 3000): Promise<void> {
  const until = Date.now() + timeoutMs;
  for (;;) {
    if (await check()) return;
    if (Date.now() >= until) throw new Error('condition not met in time');
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

async function closedLoopbackUrl(): Promise<string> {
  const server = createServer();
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const address = server.address();
  const port = typeof address === 'object' && address !== null ? address.port : 0;
  await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  return `http://127.0.0.1:${port}`;
}

describe('shared lease schema and service', () => {
  it('opens a temp database with schema.sql and finds the lease and fence counter tables', () => {
    const db = new Database(join(tempDir('bots-schema-'), 'schema.sqlite'));
    try {
      db.exec(readFileSync(new URL('../state-service/schema.sql', import.meta.url), 'utf8'));
      const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as Array<{ name: string }>;
      expect(tables.map((row) => row.name)).toEqual(expect.arrayContaining(['leases', 'fence_counters']));
    } finally {
      db.close();
    }
  });

  it('starts with empty tables and serves the first acquire at token 1 (empty input)', async () => {
    const service = await startService({ databasePath: join(tempDir('bots-empty-'), 'state.sqlite'), hosts: HOSTS });
    const { a } = clientsFor(service.url);
    const empty = await a.getLease('acme/tool|no-runs');
    expect(empty).toEqual({ ok: true, value: null });

    const first = await a.acquire('acme/tool|first-run');
    expect(first.ok).toBe(true);
    if (first.ok) {
      expect(first.value.host).toBe('host-a');
      expect(first.value.token).toBe(1);
    }
  });

  it(`acquires a lease for each of ${DISTINCT_BOTS} distinct bots (maximum input in the stress run)`, async () => {
    const service = await startService({ databasePath: join(tempDir('bots-thousand-'), 'state.sqlite'), hosts: HOSTS });
    const { a } = clientsFor(service.url);
    for (let i = 0; i < DISTINCT_BOTS; i += 1) {
      const acquired = await a.acquire(`acme/tool|bot-${i}`);
      expect(acquired.ok, `bot ${i}`).toBe(true);
      if (acquired.ok) expect(acquired.value.token).toBe(1);
    }
    const last = await a.getLease(`acme/tool|bot-${DISTINCT_BOTS - 1}`);
    expect(last.ok && last.value !== null && last.value.host).toBe('host-a');
  }, 60_000);

  it('counts the lease term on the service clock only (clock skew)', async () => {
    const start = 1_700_000_000_000;
    const clock = fakeClock(start);
    const service = await startService({ databasePath: join(tempDir('bots-skew-'), 'state.sqlite'), hosts: HOSTS, now: clock.now });
    const response = await fetch(`${service.url}/v1/acquire`, {
      method: 'POST',
      headers: { authorization: 'Bearer tok-a', 'content-type': 'application/json' },
      body: JSON.stringify({ key: 'skew', acquiredAt: 0, expiresAt: 0, now: 0 }),
    });
    expect(response.status).toBe(200);
    const payload = (await response.json()) as { lease: { acquiredAt: string; expiresAt: string } };
    expect(Date.parse(payload.lease.acquiredAt)).toBe(start);
    expect(Date.parse(payload.lease.expiresAt)).toBe(start + SHARED_LEASE_TERM_MS);
  });
});

describe('lease compare-and-swap and fencing', () => {
  it(`lets exactly one of two hosts win each of ${HOST_RACES} races and names the holder on lease-held`, async () => {
    const service = await startService({ databasePath: join(tempDir('bots-race-'), 'state.sqlite'), hosts: HOSTS });
    const { a, b } = clientsFor(service.url);
    for (let i = 0; i < HOST_RACES; i += 1) {
      const key = `acme/tool|race-${i}`;
      const [ra, rb] = await Promise.all([a.acquire(key), b.acquire(key)]);
      expect([ra, rb].filter((result) => result.ok), `race ${i}`).toHaveLength(1);
      if (ra.ok) {
        expect(ra.value.token, `race ${i}`).toBe(1);
        expect(rb.ok, `race ${i}`).toBe(false);
        if (!rb.ok) {
          expect(rb.reason).toBe('lease-held');
          expect(rb.detail).toBe('host-a');
        }
      } else {
        expect(rb.ok, `race ${i}`).toBe(true);
        expect(ra.reason).toBe('lease-held');
        expect(ra.detail).toBe('host-b');
      }
    }
  });

  it('after a 90 s lapse gives host B a higher token and refuses host A lease-fenced', async () => {
    const clock = fakeClock();
    const service = await startService({ databasePath: join(tempDir('bots-lapse-'), 'state.sqlite'), hosts: HOSTS, now: clock.now });
    const { a, b } = clientsFor(service.url);
    expect(SHARED_LEASE_TERM_MS).toBe(90_000);
    const first = await a.acquire('acme/tool|lease');
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.value.token).toBe(1);

    clock.advance(SHARED_LEASE_TERM_MS - 1);
    const tooSoon = await b.acquire('acme/tool|lease');
    expect(tooSoon.ok).toBe(false);
    if (!tooSoon.ok) {
      expect(tooSoon.reason).toBe('lease-held');
      expect(tooSoon.detail).toBe('host-a');
    }

    clock.advance(1);
    const taken = await b.acquire('acme/tool|lease');
    expect(taken.ok).toBe(true);
    if (!taken.ok) return;
    expect(taken.value.host).toBe('host-b');
    expect(taken.value.token).toBeGreaterThan(first.value.token);

    const staleWrite = await a.writeState('acme/tool|lease', first.value.token, 'run.json', { run: 'a' });
    expect(staleWrite.ok).toBe(false);
    if (!staleWrite.ok) expect(staleWrite.reason).toBe('lease-fenced');

    const staleRenew = await a.renew('acme/tool|lease', first.value.token);
    expect(staleRenew.ok).toBe(false);
    if (!staleRenew.ok) expect(staleRenew.reason).toBe('lease-fenced');

    const freshWrite = await b.writeState('acme/tool|lease', taken.value.token, 'run.json', { run: 'b' });
    expect(freshWrite.ok).toBe(true);
    const read = await b.getState('acme/tool|lease', 'run.json');
    expect(read.ok).toBe(true);
    if (read.ok) expect(read.value?.value).toEqual({ run: 'b' });
  });

  it('refuses a request without a valid host bearer token with 401', async () => {
    const service = await startService({ databasePath: join(tempDir('bots-auth-'), 'state.sqlite'), hosts: HOSTS });
    const body = JSON.stringify({ key: 'auth-key' });
    const noToken = await fetch(`${service.url}/v1/acquire`, { method: 'POST', headers: { 'content-type': 'application/json' }, body });
    expect(noToken.status).toBe(401);
    expect(((await noToken.json()) as { error?: string }).error).toBe('unauthorized');

    const wrongToken = await fetch(`${service.url}/v1/acquire`, {
      method: 'POST',
      headers: { authorization: 'Bearer wrong', 'content-type': 'application/json' },
      body,
    });
    expect(wrongToken.status).toBe(401);

    const unauthenticated = new SharedLeaseClient({ url: service.url, host: 'host-a', token: 'wrong' });
    const refused = await unauthenticated.acquire('auth-key');
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.reason).toBe('unauthorized');

    const { a } = clientsFor(service.url);
    const allowed = await a.acquire('auth-key');
    expect(allowed.ok).toBe(true);
  });
});

describe('service restart and client renewal', () => {
  it('keeps every held lease and fence counter across a service restart', async () => {
    const clock = fakeClock();
    const dbPath = join(tempDir('bots-restart-'), 'state.sqlite');
    const first = createStateService({ databasePath: dbPath, hosts: HOSTS, now: clock.now });
    await first.start();
    services.push(first);
    const { a, b } = clientsFor(first.url);
    const grant = await a.acquire('acme/tool|restart');
    expect(grant.ok).toBe(true);
    if (!grant.ok) return;
    const written = await a.writeState('acme/tool|restart', grant.value.token, 'state.json', { step: 1 });
    expect(written.ok).toBe(true);
    await first.close();

    const second = createStateService({ databasePath: dbPath, hosts: HOSTS, now: clock.now });
    await second.start();
    services.push(second);
    const after = clientsFor(second.url);

    const stillHeld = await after.b.acquire('acme/tool|restart');
    expect(stillHeld.ok).toBe(false);
    if (!stillHeld.ok) {
      expect(stillHeld.reason).toBe('lease-held');
      expect(stillHeld.detail).toBe('host-a');
    }
    const renewed = await after.a.renew('acme/tool|restart', grant.value.token);
    expect(renewed.ok).toBe(true);
    if (renewed.ok) expect(renewed.value.token).toBe(grant.value.token);
    const persisted = await after.a.getState('acme/tool|restart', 'state.json');
    expect(persisted.ok && persisted.value?.value).toEqual({ step: 1 });

    const released = await after.a.release('acme/tool|restart', grant.value.token);
    expect(released.ok).toBe(true);
    const reacquired = await after.b.acquire('acme/tool|restart');
    expect(reacquired.ok).toBe(true);
    if (reacquired.ok) expect(reacquired.value.token).toBeGreaterThan(grant.value.token);
  });

  it('renews on its timer while held and stops renewing when stopped', async () => {
    const clock = fakeClock();
    const start = 1_700_000_000_000;
    const service = await startService({ databasePath: join(tempDir('bots-renew-'), 'state.sqlite'), hosts: HOSTS, now: clock.now });
    const { a, b } = clientsFor(service.url);
    const acquired = await a.acquire('acme/tool|timer');
    expect(acquired.ok).toBe(true);
    if (!acquired.ok) return;
    const initialExpiry = Date.parse(acquired.value.expiresAt);
    expect(initialExpiry).toBe(start + SHARED_LEASE_TERM_MS);

    clock.advance(60_000);
    const renewal = startSharedLeaseRenewal({ client: a, key: 'acme/tool|timer', token: acquired.value.token, intervalMs: 20 });
    try {
      await waitFor(async () => {
        const view = await a.getLease('acme/tool|timer');
        return view.ok && view.value !== null && Date.parse(view.value.expiresAt) > initialExpiry;
      });
    } finally {
      renewal.stop();
    }

    clock.advance(60_000);
    const heldByA = await b.acquire('acme/tool|timer');
    expect(heldByA.ok).toBe(false);
    if (!heldByA.ok) {
      expect(heldByA.reason).toBe('lease-held');
      expect(heldByA.detail).toBe('host-a');
    }

    clock.advance(30_000);
    const taken = await b.acquire('acme/tool|timer');
    expect(taken.ok).toBe(true);
    if (taken.ok) expect(taken.value.token).toBeGreaterThan(acquired.value.token);
  });

  stressIt('answers acquire and renew in under 50 ms at the 99th percentile over 1,000 loopback calls', async () => {
    const service = await startService({ databasePath: join(tempDir('bots-timing-'), 'state.sqlite'), hosts: HOSTS });
    const { a } = clientsFor(service.url);
    const durations: number[] = [];
    for (let i = 0; i < 500; i += 1) {
      const started = performance.now();
      const result = await a.acquire(`acme/tool|timed-${i}`);
      durations.push(performance.now() - started);
      expect(result.ok, `acquire ${i}`).toBe(true);
    }
    for (let i = 0; i < 500; i += 1) {
      const started = performance.now();
      const result = await a.renew(`acme/tool|timed-${i}`, 1);
      durations.push(performance.now() - started);
      expect(result.ok, `renew ${i}`).toBe(true);
    }
    expect(durations).toHaveLength(1000);
    // The bound is read at the 99th percentile: one pause from parallel test files or the
    // garbage collector can stretch a single loopback call, while a slow service shifts them all.
    const sorted = [...durations].sort((left, right) => left - right);
    expect(sorted[Math.ceil(sorted.length * 0.99) - 1]).toBeLessThan(50);
  }, 120_000);
});

describe('runner state mode', () => {
  it('reads state.mode from the host file and defaults absent or local to the pid lease', () => {
    const root = tempDir('bots-host-mode-');
    expect(readHost(root)).toEqual({ name: hostname(), role: 'active' });

    writeHost(root, { name: 'host-a', role: 'active', state: { mode: 'local' } });
    expect(readHost(root)).toEqual({ name: 'host-a', role: 'active', state: { mode: 'local' } });

    const shared: HostRecord = {
      name: 'host-a',
      role: 'active',
      state: { mode: 'shared', url: 'http://127.0.0.1:47810', token: 'tok-a' },
    };
    writeHost(root, shared);
    expect(readHost(root).state).toEqual(shared.state);

    writeFileSync(hostFile(root), JSON.stringify({ name: 'host-a', role: 'active', state: { mode: 'shared' } }));
    const invalid = readHostResult(root);
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) expect(invalid.reason).toBe('host-file-invalid');
  });

  it('refuses a role write instead of erasing a malformed state section', () => {
    const root = tempDir('bots-host-malformed-state-');
    const raw = JSON.stringify({ name: 'host-a', role: 'active', state: { mode: 'shared', url: 'http://127.0.0.1:47810' } });
    writeFileSync(hostFile(root), raw);
    expect(() => setHostRole(root, 'standby')).toThrow(/host-state-invalid.*state\.token/);
    expect(readFileSync(hostFile(root), 'utf8')).toBe(raw);
  });

  it('refuses a fire state-service-unavailable when the shared service is unreachable and runs nothing', async () => {
    const world = botWorld();
    approveBots(world);
    const url = await closedLoopbackUrl();
    const state: HostStateConfig = { mode: 'shared', url, token: 'tok-a' };
    writeHost(world.stateRoot, { name: 'host-a', role: 'active', state });

    const outcome = await runBot(world.input('manual-ok'));
    expect(outcome).toMatchObject({ kind: 'refused', cause: 'state-service-unavailable' });
    expect(stubRunCount(world)).toBe(0);
    const leases = identityStatePaths(world.stateRoot, IDENTITY).leases;
    expect(existsSync(leases) ? readdirSync(leases) : []).toEqual([]);
    expect(outcome.recordPath).not.toBeNull();
  }, 60_000);

  it('picks the shared lease in shared mode, refuses a held lease, and releases it on exit', async () => {
    const service = await startService({ databasePath: join(tempDir('bots-runner-'), 'state.sqlite'), hosts: HOSTS });
    const world = botWorld();
    approveBots(world);
    writeHost(world.stateRoot, {
      name: 'host-a',
      role: 'active',
      state: { mode: 'shared', url: service.url, token: 'tok-a' },
    });
    const key = leaseKey(IDENTITY, 'manual-ok', FIXTURE_SPEC_FOLDER);
    const { b } = clientsFor(service.url);
    const holder = await b.acquire(key);
    expect(holder.ok).toBe(true);
    if (!holder.ok) return;

    const refused = await runBot(world.input('manual-ok'));
    expect(refused).toMatchObject({ kind: 'refused', cause: 'lease-held' });
    if (refused.kind === 'refused') expect(refused.detail).toContain('host-b');
    expect(stubRunCount(world)).toBe(0);

    const released = await b.release(key, holder.value.token);
    expect(released.ok).toBe(true);
    const completed = await runBot(world.input('manual-ok'));
    expect(completed.kind).toBe('completed');
    expect(stubRunCount(world)).toBe(1);

    const next = await b.acquire(key);
    expect(next.ok).toBe(true);
    if (next.ok) expect(next.value.token).toBe(3);
  }, 60_000);

  it('routes a shared-mode run lease side file and terminal record through the fenced service write', async () => {
    const service = await startService({ databasePath: join(tempDir('bots-runner-fence-'), 'state.sqlite'), hosts: HOSTS });
    const world = botWorld();
    approveBots(world);
    writeHost(world.stateRoot, {
      name: 'host-a',
      role: 'active',
      state: { mode: 'shared', url: service.url, token: 'tok-a' },
    });
    const outcome = await runBot(world.input('manual-ok'));
    expect(outcome.kind).toBe('completed');
    if (outcome.runId === null) throw new Error('no run id');
    const key = leaseKey(IDENTITY, 'manual-ok', FIXTURE_SPEC_FOLDER);
    const { a } = clientsFor(service.url);
    const record = await a.getState(key, `records/${outcome.runId}.json`);
    expect(record.ok).toBe(true);
    if (record.ok) {
      expect(record.value?.value).toMatchObject({ identity: { runId: outcome.runId, botId: 'manual-ok' } });
    }
    const side = await a.getState(key, 'lease-side.json');
    expect(side.ok && side.value !== null).toBe(true);
  }, 60_000);

  it('closes a shared-mode run lease-fenced when its lease lapses mid-run', async () => {
    const clock = fakeClock();
    const service = await startService({
      databasePath: join(tempDir('bots-runner-stale-'), 'state.sqlite'),
      hosts: HOSTS,
      now: clock.now,
    });
    const world = botWorld();
    approveBots(world);
    writeHost(world.stateRoot, {
      name: 'host-a',
      role: 'active',
      state: { mode: 'shared', url: service.url, token: 'tok-a' },
    });
    const key = leaseKey(IDENTITY, 'manual-ok', FIXTURE_SPEC_FOLDER);
    const { a, b } = clientsFor(service.url);
    const running = runBot(
      world.input('manual-ok', {
        buildCommand: () => ({ command: '/bin/sh', args: ['-c', 'sleep 2'] }),
      }),
    );
    await waitFor(async () => {
      const view = await a.getLease(key);
      return view.ok && view.value !== null;
    });
    clock.advance(SHARED_LEASE_TERM_MS + 1);
    const taken = await b.acquire(key);
    expect(taken.ok).toBe(true);
    const outcome = await running;
    expect(outcome).toMatchObject({ kind: 'failed', reason: 'lease-fenced', class: 'environment' });
    if (outcome.runId !== null) {
      const local = readRunRecord(world.stateRoot, IDENTITY, outcome.runId);
      expect(local.ok && local.value.record.exit.reason).toBe('lease-fenced');
      const stale = await a.getState(key, `records/${outcome.runId}.json`);
      expect(stale.ok && stale.value).toBeNull();
    }
  }, 60_000);

  it('ends a shared-mode run lease-fenced as soon as its lease is lost, without waiting for the child', async () => {
    // The control poll must end the child as soon as renewal discovers the fence, because a host
    // that no longer holds the lease must not keep running beside its successor.
    const clock = fakeClock();
    const service = await startService({
      databasePath: join(tempDir('bots-runner-lost-'), 'state.sqlite'),
      hosts: HOSTS,
      now: clock.now,
    });
    const world = botWorld();
    approveBots(world);
    writeHost(world.stateRoot, {
      name: 'host-a',
      role: 'active',
      state: { mode: 'shared', url: service.url, token: 'tok-a' },
    });
    const key = leaseKey(IDENTITY, 'manual-ok', FIXTURE_SPEC_FOLDER);
    const { a, b } = clientsFor(service.url);
    const running = runBot(
      world.input('manual-ok', {
        buildCommand: () => ({ command: '/bin/sh', args: ['-c', 'sleep 30'] }),
        leaseHeartbeatMs: 50,
        controlPollMs: 50,
      }),
    );
    // The lease is taken only after the run's last fenced write, the side file naming the child with
    // its start token, so nothing but the renewal can discover the fence from here on.
    await waitFor(async () => {
      const side = await a.getState(key, 'lease-side.json');
      const value = side.ok ? (side.value?.value as { child?: { startToken?: string | null } } | undefined) : undefined;
      return typeof value?.child?.startToken === 'string';
    }, 20_000);
    clock.advance(SHARED_LEASE_TERM_MS + 1);
    const taken = await b.acquire(key);
    expect(taken.ok).toBe(true);
    const startedAt = performance.now();
    const outcome = await running;
    const elapsedMs = performance.now() - startedAt;
    expect(outcome).toMatchObject({ kind: 'failed', reason: 'lease-fenced', class: 'environment' });
    expect(elapsedMs).toBeLessThan(15_000);
  }, 45_000);

  it('refuses a shared-mode run state-service-unavailable when its first fenced write cannot reach the service', async () => {
    // A service that cannot take the first fenced write cannot record the run either, so the run
    // is refused before anything starts rather than left with only a local record no other host sees.
    const service = await startService({ databasePath: join(tempDir('bots-runner-unavailable-'), 'state.sqlite'), hosts: HOSTS });
    // Counted so the refusal is proven to come from the refused write after a granted lease, not an earlier failure.
    let acquiredOk = 0;
    let writesRefused = 0;
    const proxy = createHttpServer((req, res) => {
      void (async () => {
        const body = await new Promise<Buffer>((resolve, reject) => {
          const chunks: Buffer[] = [];
          req.on('data', (chunk: Buffer) => chunks.push(chunk));
          req.on('end', () => resolve(Buffer.concat(chunks)));
          req.on('error', reject);
        });
        const url = req.url ?? '/';
        if (req.method === 'POST' && url === '/v1/write') {
          writesRefused += 1;
          res.writeHead(503, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ error: 'service-unavailable', detail: 'the proxy refuses writes' }));
          return;
        }
        const headers: Record<string, string> = {};
        for (const name of ['authorization', 'content-type', 'accept'] as const) {
          const value = req.headers[name];
          if (typeof value === 'string') headers[name] = value;
        }
        const upstream = await fetch(`${service.url}${url}`, {
          method: req.method ?? 'GET',
          headers,
          ...(body.length > 0 ? { body: body.toString('utf8') } : {}),
        });
        if (req.method === 'POST' && url === '/v1/acquire' && upstream.ok) acquiredOk += 1;
        res.writeHead(upstream.status, { 'content-type': upstream.headers.get('content-type') ?? 'application/json' });
        res.end(await upstream.text());
      })().catch(() => {
        if (!res.headersSent) res.writeHead(502, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: 'proxy-upstream-failed' }));
      });
    });
    await new Promise<void>((resolve, reject) => {
      proxy.once('error', reject);
      proxy.listen(0, '127.0.0.1', () => resolve());
    });
    proxies.push(proxy);
    const address = proxy.address();
    if (address === null || typeof address === 'string') throw new Error('proxy has no port');
    const world = botWorld();
    approveBots(world);
    writeHost(world.stateRoot, {
      name: 'host-a',
      role: 'active',
      state: { mode: 'shared', url: `http://127.0.0.1:${address.port}`, token: 'tok-a' },
    });

    const outcome = await runBot(world.input('manual-ok'));
    expect(outcome).toMatchObject({ kind: 'refused', cause: 'state-service-unavailable' });
    expect(acquiredOk).toBeGreaterThanOrEqual(1);
    expect(writesRefused).toBeGreaterThanOrEqual(1);
    expect(stubRunCount(world)).toBe(0);
  }, 60_000);

  it('releases the shared lease before a signalled process exits when its run cannot close itself', async () => {
    const service = await startService({ databasePath: join(tempDir('bots-signal-'), 'state.sqlite'), hosts: HOSTS });
    const world = botWorld();
    approveBots(world);
    writeHost(world.stateRoot, {
      name: 'host-a',
      role: 'active',
      state: { mode: 'shared', url: service.url, token: 'tok-a' },
    });
    const runtimeDir = join(import.meta.dirname, '..');
    const readyFile = join(tempDir('bots-signal-ready-'), 'ready');
    const script = join(tempDir('bots-signal-driver-'), 'driver.cjs');
    writeFileSync(
      script,
      [
        "'use strict';",
        "const fs = require('node:fs');",
        "const path = require('node:path');",
        "const { pathToFileURL } = require('node:url');",
        'const runtimeDir = process.argv[2];',
        'const args = JSON.parse(process.argv[3]);',
        "const { register } = require(require.resolve('tsx/esm/api', { paths: [runtimeDir] }));",
        'register();',
        'async function main() {',
        '  const { runBot } = await import(pathToFileURL(path.join(runtimeDir, "lib", "runner.ts")).href);',
        '  await runBot({',
        '    checkoutRoot: args.checkoutRoot,',
        '    skilledTree: args.skilledTree,',
        '    botId: args.botId,',
        '    env: process.env,',
        '    guard: { ancestryCmdlines: [], statePaths: [] },',
        '    senders: {},',
        '    beforeResultEvent: async () => {',
        "      fs.writeFileSync(args.readyFile, '');",
        '      await new Promise((resolve) => setTimeout(resolve, 60000));',
        '    },',
        '  });',
        '}',
        'main().catch((error) => {',
        '  process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\\n`);',
        '  process.exitCode = 1;',
        '});',
        '',
      ].join('\n'),
    );
    const cli = spawn(
      process.execPath,
      [
        script,
        runtimeDir,
        JSON.stringify({
          checkoutRoot: world.checkoutRoot,
          skilledTree: world.skilledTree,
          botId: 'manual-ok',
          readyFile,
        }),
      ],
      { cwd: runtimeDir, env: world.env, stdio: 'ignore' },
    );
    const exited = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolve) => {
      cli.once('exit', (code, signal) => resolve({ code, signal }));
    });
    try {
      await waitFor(async () => existsSync(readyFile), 20_000);
      const key = leaseKey(IDENTITY, 'manual-ok', FIXTURE_SPEC_FOLDER);
      const { a, b } = clientsFor(service.url);
      const held = await a.getLease(key);
      expect(held.ok && held.value !== null).toBe(true);
      cli.kill('SIGTERM');
      const ended = await exited;
      expect(ended).toEqual({ code: null, signal: 'SIGTERM' });
      const next = await b.acquire(key);
      expect(next.ok).toBe(true);
      if (next.ok) expect(next.value.token).toBe(2);
    } finally {
      if (cli.exitCode === null && cli.signalCode === null) cli.kill('SIGKILL');
    }
  }, 60_000);
});
