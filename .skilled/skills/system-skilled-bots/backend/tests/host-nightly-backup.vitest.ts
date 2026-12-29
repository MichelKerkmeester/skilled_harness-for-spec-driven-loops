// ───────────────────────────────────────────────────────────────────
// MODULE: Nightly Host Backup Tests
// ───────────────────────────────────────────────────────────────────
//
// A nightly backup stands a running host down, packs it and gives the role
// back. The cases kill it for real at each step and then start the serve
// process on the same state root. A stand-in takes the place of age, and the
// jobs of the serve process are recorded children that start no program.

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Writable } from 'node:stream';

import { afterEach, describe, expect, it } from 'vitest';

import { createNightlyBackup, restoreBackup } from '../lib/host-backup.js';
import { BACKUP_SPOOL_PREFIX, endHostHold, lowerForHostHold, readHostHolds, startHostHold } from '../lib/host-hold.js';
import { drainQueue } from '../lib/request-drain.js';
import { enqueueRequest, listClaimed, listInbox, queueFolders } from '../lib/request-queue.js';
import { buildRequest } from '../lib/request-record.js';
import { createServe } from '../lib/serve.js';
import { serveStateFile } from '../lib/serve-seams.js';
import { ensureIdentityState, hostFile, identityStatePaths, readHost, setHostRole, writeHost } from '../lib/state-root.js';
import { cleanupTemp, isolatedEnv, REAL_CHECKOUT, tempDir, tempRepo, tempSkilledTree, writeConfig } from './support.js';

import type { NightlyBackupInput, NightlyStep } from '../lib/host-backup.js';
import type { ServeChild } from '../lib/serve.js';
import type { RunOutcome } from '../lib/runner.js';

afterEach(cleanupTemp);

const IDENTITY = 'acme/tool';
const PUB = `age1${'q'.repeat(58)}`;
const BACKEND = join(import.meta.dirname, '..');
const DRIVER = join(import.meta.dirname, 'support', 'nightly-backup-driver.ts');
const BOTS_CLI = join(REAL_CHECKOUT, '.skilled', 'bin', 'bots.cjs');

interface World {
  root: string;
  stateRoot: string;
  configHome: string;
  age: string;
  keyFile: string;
}

/** A state root with one open question, a host role and an age stand-in that obeys two control files. */
function makeWorld(role: 'active' | 'standby' = 'active'): World {
  const root = tempDir('bots-nightly-');
  const stateRoot = join(root, 'state');
  ensureIdentityState(stateRoot, IDENTITY);
  writeHost(stateRoot, { name: 'night-host', role });
  writeFileSync(join(identityStatePaths(stateRoot, IDENTITY).needsYou, 'item-1.json'), '{"id":"item-1"}\n', { mode: 0o600 });
  const bin = join(root, 'bin');
  mkdirSync(bin);
  const age = join(bin, 'age');
  writeFileSync(age, `#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const args = process.argv.slice(2);
const arg = (name) => args[args.indexOf(name) + 1];
const input = fs.readFileSync(0);
const control = (name) => { try { return fs.readFileSync(${JSON.stringify(root)} + '/' + name, 'utf8'); } catch { return ''; } };
if (args.includes('-d')) {
  fs.writeSync(1, Buffer.from(input.toString('utf8').split('\\n')[1], 'base64'));
  process.exit(0);
}
if (control('kill-parent') !== '') { process.kill(process.ppid, 'SIGKILL'); process.exit(1); }
const pause = Number(control('pack-ms'));
if (pause > 0) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, pause);
const late = control('write-late');
if (late !== '') fs.writeFileSync(late, 'late');
fs.writeFileSync(arg('-o'), 'FAKEAGE ' + arg('-r') + '\\n' + input.toString('base64') + '\\n', { mode: 0o600 });
`, { mode: 0o755 });
  const keyFile = join(root, 'key.txt');
  writeFileSync(keyFile, 'made-up\n', { mode: 0o600 });
  return { root, stateRoot, configHome: join(root, 'config'), age, keyFile };
}

function nightly(world: World, extra: Partial<NightlyBackupInput> = {}) {
  return createNightlyBackup({ stateRoot: world.stateRoot, configHome: world.configHome, ageCommand: world.age, publicKey: PUB, file: join(world.root, 'night.age'), pollMs: 20, jobStartMs: 0, ...extra });
}

/** The folders a streamed backup leaves in the temp folder of this test. */
function spools(temp: string): string[] {
  return readdirSync(temp).filter((name) => name.startsWith('bots-backup-spool-'));
}

class FakeChild extends EventEmitter {
  constructor(readonly pid: number, readonly label: string, private readonly signals: string[]) {
    super();
  }

  kill(signal = 'SIGTERM'): boolean {
    this.signals.push(`${this.label} ${signal}`);
    queueMicrotask(() => this.emit('exit', 0, null));
    return true;
  }
}

/** A serve process of this test process on the real clock, with recorded children. Interval jobs end at once. */
function startServe(world: World, options: { stateRoot?: string; pidOf?: (label: string) => number } = {}) {
  const starts: string[] = [];
  const signals: string[] = [];
  let pid = 2_000_000_000;
  const handle = createServe({
    configHome: world.configHome,
    stateRoot: options.stateRoot ?? world.stateRoot,
    timeZone: 'UTC',
    pollIntervalMs: 20,
    signal: new EventEmitter(),
    out: () => undefined,
    err: () => undefined,
    spawnJob: ({ label }) => {
      starts.push(label);
      pid += 1;
      const child = new FakeChild(options.pidOf?.(label) ?? pid, label, signals);
      if (label.endsWith('.0')) setTimeout(() => child.emit('exit', 0, null), 5);
      return child as unknown as ServeChild;
    },
  });
  const done = handle.run();
  return { starts, signals, stop: async () => { await handle.stop(); await done; } };
}

function writeJob(world: World, part: string, body: string): string {
  const label = `com.skilled.bots.acme_2ftool.${part}`;
  const jobs = join(world.configHome, 'skilled-bots', 'jobs');
  mkdirSync(join(jobs, 'loaded'), { recursive: true });
  writeFileSync(join(jobs, `${label}.plist`), `<?xml version="1.0" encoding="UTF-8"?>\n<plist version="1.0">\n<dict>\n<key>Label</key>\n<string>${label}</string>\n<key>ProgramArguments</key>\n<array>\n<string>/bin/true</string>\n</array>\n${body}\n</dict>\n</plist>\n`);
  writeFileSync(join(jobs, 'loaded', `${label}.json`), '{}\n');
  return label;
}

const KEPT_ALIVE = '<key>RunAtLoad</key>\n<true/>\n<key>KeepAlive</key>\n<dict>\n<key>SuccessfulExit</key>\n<false/>\n</dict>';

async function until(check: () => boolean): Promise<void> {
  const end = Date.now() + 10_000;
  while (!check()) {
    if (Date.now() > end) throw new Error('waited too long');
    await new Promise((done) => setTimeout(done, 10));
  }
}

describe('a killed nightly backup', () => {
  const kill = (world: World, step: string) => {
    const temp = join(world.root, 'tmp');
    mkdirSync(temp, { recursive: true });
    const run = spawnSync(process.execPath, ['--import', 'tsx', DRIVER, world.stateRoot, world.configHome, world.age, PUB, step], {
      cwd: BACKEND, encoding: 'utf8', timeout: 60_000, env: { PATH: process.env.PATH, HOME: world.root, TMPDIR: temp },
    });
    return { run, temp };
  };
  const startOnce = async (world: World, temp: string): Promise<void> => {
    const before = process.env.TMPDIR;
    process.env.TMPDIR = temp;
    try {
      const serve = createServe({ configHome: world.configHome, stateRoot: world.stateRoot, timeZone: 'UTC', out: () => undefined });
      expect(await serve.start()).toMatchObject({ ok: true });
      await serve.stop();
    } finally {
      process.env.TMPDIR = before;
    }
  };

  const steps: Array<NightlyStep | 'packing'> = ['marked', 'held', 'lowered', 'quiet', 'packing', 'packed', 'given-back'];
  it.each(steps)('leaves an active host after the next start when it dies at: %s', async (step) => {
    const world = makeWorld();
    if (step === 'packing') writeFileSync(join(world.root, 'kill-parent'), 'yes');
    const { run, temp } = kill(world, step);
    expect(run.signal, run.stderr).toBe('SIGKILL');
    const isDown = ['lowered', 'quiet', 'packing', 'packed'].includes(step);
    expect(readHost(world.stateRoot).role).toBe(isDown ? 'standby' : 'active');
    await startOnce(world, temp);
    expect(readHost(world.stateRoot)).toEqual({ name: 'night-host', role: 'active' });
    expect(readHostHolds(world.stateRoot)).toEqual([]);
    expect(spools(temp)).toEqual([]);
  });

  it('leaves a standby host on standby after the next start', async () => {
    const world = makeWorld('standby');
    const { run, temp } = kill(world, 'quiet');
    expect(run.signal).toBe('SIGKILL');
    expect(readHostHolds(world.stateRoot)).toHaveLength(1);
    await startOnce(world, temp);
    expect(readHost(world.stateRoot).role).toBe('standby');
    expect(readHostHolds(world.stateRoot)).toEqual([]);
  });

  it('does not raise a role that was lowered by hand after it, by the verb or in the file', async () => {
    const byVerb = makeWorld();
    const first = kill(byVerb, 'quiet');
    setHostRole(byVerb.stateRoot, 'standby');
    await startOnce(byVerb, first.temp);
    expect(readHost(byVerb.stateRoot).role).toBe('standby');

    const inFile = makeWorld();
    const second = kill(inFile, 'quiet');
    writeFileSync(hostFile(inFile.stateRoot), '{"name":"night-host","role":"standby"}\n');
    await startOnce(inFile, second.temp);
    expect(readHost(inFile.stateRoot).role).toBe('standby');
  });
});

describe('a nightly backup beside the serve process', () => {
  it('starts no due job while it packs, stops the listener and starts both again', async () => {
    const world = makeWorld();
    const due = writeJob(world, 'morning.0', '<key>StartInterval</key>\n<integer>1</integer>');
    const listener = writeJob(world, 'listen-telegram', KEPT_ALIVE);
    const gateway = writeJob(world, 'gateway', '<key>RunAtLoad</key>\n<true/>\n<key>KeepAlive</key>\n<true/>');
    writeFileSync(join(world.root, 'pack-ms'), '2500');
    const serve = startServe(world);
    try {
      await until(() => serve.starts.includes(due) && serve.starts.includes(listener) && serve.starts.includes(gateway));
      let atQuiet: string[] = [];
      let atPacked: string[] = [];
      const made = await nightly(world, {
        onStep: (step) => {
          if (step === 'quiet') atQuiet = [...serve.starts];
          if (step === 'packed') atPacked = [...serve.starts];
        },
      });
      expect(made).toMatchObject({ ok: true, value: { role: 'active' } });
      // The job was due twice in these 2.5 seconds.
      expect(atPacked).toEqual(atQuiet);
      expect(serve.signals).toEqual([`${listener} SIGTERM`]);
      await until(() => serve.starts.length > atPacked.length + 1);
      expect(serve.starts.filter((label) => label === listener)).toHaveLength(2);
      expect(serve.starts.slice(atPacked.length)).toContain(due);
      expect(serve.starts.filter((label) => label === gateway)).toHaveLength(1);
    } finally {
      await serve.stop();
    }
  });

  it('lets a kept-alive job finish the bot run it holds and gives up as busy', async () => {
    const world = makeWorld();
    const bridge = writeJob(world, 'bridge', KEPT_ALIVE);
    const listener = writeJob(world, 'listen-telegram', KEPT_ALIVE);
    // The lease of a run inside the bridge names the process of the bridge, for which this living test process stands.
    const serve = startServe(world, { pidOf: (label) => (label === bridge ? process.pid : 2_000_000_000) });
    try {
      await until(() => serve.starts.includes(bridge) && serve.starts.includes(listener));
      const lease = join(identityStatePaths(world.stateRoot, IDENTITY).leases, 'long.lock');
      writeFileSync(lease, JSON.stringify({ owner_pid: process.pid }));
      const made = await nightly(world, { busyWaitMs: 300 });
      expect(made).toMatchObject({ ok: false, reason: 'backup-busy' });
      // The listener holds no run and was asked to end, so the bridge was passed over and not merely missed.
      expect(serve.signals).toEqual([`${listener} SIGTERM`]);
      expect(readHost(world.stateRoot).role).toBe('active');
      expect(existsSync(join(world.root, 'night.age'))).toBe(false);
    } finally {
      await serve.stop();
    }
  });

  it('refuses when the serve process does not hold its jobs, and leaves the role alone', async () => {
    const world = makeWorld();
    const serve = startServe(world, { stateRoot: join(world.root, 'another-state') });
    try {
      await until(() => existsSync(serveStateFile(world.configHome)));
      expect(await nightly(world, { holdWaitMs: 200 })).toMatchObject({ ok: false, reason: 'backup-jobs-not-held' });
      expect(readHost(world.stateRoot).role).toBe('active');
    } finally {
      await serve.stop();
    }
  });

  it('gives the role back while it runs when only the backup dies', async () => {
    const world = makeWorld();
    const started = startHostHold(world.stateRoot, null);
    if (!started.ok) throw new Error(started.reason);
    const mark = JSON.parse(readFileSync(started.value.file, 'utf8')) as { hold: { pid: number } };
    mark.hold.pid = 2_000_000_000;
    writeFileSync(started.value.file, JSON.stringify(mark));
    writeFileSync(hostFile(world.stateRoot), JSON.stringify({ name: 'night-host', role: 'standby', loweredBy: started.value.id }));
    const serve = startServe(world);
    try {
      await until(() => readHost(world.stateRoot).role === 'active');
      expect(readHostHolds(world.stateRoot)).toEqual([]);
    } finally {
      await serve.stop();
    }
  });
});

describe('what a nightly backup leaves', () => {
  it('writes a file that restores and holds no mark', async () => {
    const world = makeWorld();
    const file = join(world.root, 'night.age');
    expect(await nightly(world)).toMatchObject({ ok: true, value: { file, role: 'active' } });
    const target = join(world.root, 'restored');
    expect(await restoreBackup({ stateRoot: target, file, privateKeyFile: world.keyFile, ageCommand: world.age })).toMatchObject({ ok: true, value: { role: 'standby' } });
    expect(readFileSync(join(identityStatePaths(target, IDENTITY).needsYou, 'item-1.json'), 'utf8')).toBe('{"id":"item-1"}\n');
    expect(readdirSync(target).filter((name) => name.startsWith('host-backup'))).toEqual([]);
  });

  it('keeps a standby host on standby', async () => {
    const world = makeWorld('standby');
    const before = readFileSync(hostFile(world.stateRoot), 'utf8');
    expect(await nightly(world)).toMatchObject({ ok: true, value: { role: 'standby' } });
    expect(readFileSync(hostFile(world.stateRoot), 'utf8')).toBe(before);
  });

  it('stops when the role is set by hand while it waits', async () => {
    const world = makeWorld();
    const made = await nightly(world, { onStep: (step) => { if (step === 'lowered') setHostRole(world.stateRoot, 'standby'); } });
    expect(made).toMatchObject({ ok: false, reason: 'backup-role-changed' });
    expect(readHost(world.stateRoot).role).toBe('standby');
  });

  it('never lowers a host whose role was set active while it waited for the jobs', async () => {
    const world = makeWorld();
    const made = await nightly(world, { onStep: (step) => { if (step === 'held') setHostRole(world.stateRoot, 'active'); } });
    expect(made).toMatchObject({ ok: false, reason: 'backup-role-changed' });
    expect(JSON.parse(readFileSync(hostFile(world.stateRoot), 'utf8'))).toEqual({ name: 'night-host', role: 'active' });
    expect(readdirSync(world.stateRoot).filter((name) => name.startsWith('host-backup'))).toEqual([]);
  });

  it('never lowers a host when its mark is gone', async () => {
    const world = makeWorld();
    const before = readFileSync(hostFile(world.stateRoot), 'utf8');
    const made = await nightly(world, { onStep: (step) => { if (step === 'held') for (const hold of readHostHolds(world.stateRoot)) rmSync(hold.file); } });
    expect(made).toMatchObject({ ok: false, reason: 'backup-role-changed' });
    expect(readFileSync(hostFile(world.stateRoot), 'utf8')).toBe(before);
    expect(readdirSync(world.stateRoot).filter((name) => name.startsWith('host-backup'))).toEqual([]);
  });

  it('raises the standby it made when only the mark is gone, with the name and the state section', async () => {
    const world = makeWorld();
    const host = { name: 'night-host', role: 'active' as const, state: { mode: 'shared' as const, url: 'http://127.0.0.1:9', token: 'made-up' } };
    writeHost(world.stateRoot, host);
    const made = await nightly(world, { onStep: (step) => { if (step === 'lowered') for (const hold of readHostHolds(world.stateRoot)) rmSync(hold.file); } });
    expect(made).toMatchObject({ ok: false, reason: 'backup-role-changed' });
    expect(JSON.parse(readFileSync(hostFile(world.stateRoot), 'utf8'))).toEqual(host);
  });

  it('leaves a host file alone that was edited by hand while it waited', async () => {
    const world = makeWorld();
    const edited = '{"name":"another-name","role":"active"}\n';
    const made = await nightly(world, { onStep: (step) => { if (step === 'held') writeFileSync(hostFile(world.stateRoot), edited); } });
    expect(made).toMatchObject({ ok: false, reason: 'backup-role-changed' });
    expect(readFileSync(hostFile(world.stateRoot), 'utf8')).toBe(edited);
  });

  it('gives the role back when the folder of the stream cannot be removed', () => {
    const world = makeWorld();
    const spool = mkdtempSync(join(tmpdir(), BACKUP_SPOOL_PREFIX));
    const locked = join(spool, 'locked');
    mkdirSync(locked);
    writeFileSync(join(locked, 'file'), 'x');
    chmodSync(locked, 0o500);
    try {
      const started = startHostHold(world.stateRoot, spool);
      if (!started.ok) throw new Error(started.reason);
      expect(lowerForHostHold(world.stateRoot, started.value).ok).toBe(true);
      expect(readHost(world.stateRoot).role).toBe('standby');
      expect(endHostHold(world.stateRoot, started.value)).toBe('active');
      expect(readHostHolds(world.stateRoot)).toEqual([]);
    } finally {
      chmodSync(locked, 0o700);
      rmSync(spool, { recursive: true, force: true });
    }
  });

  it('drops a backup when bot data changed during the packing', async () => {
    const world = makeWorld();
    writeFileSync(join(world.root, 'write-late'), join(identityStatePaths(world.stateRoot, IDENTITY).needsYou, 'item-2.json'));
    expect(await nightly(world)).toMatchObject({ ok: false, reason: 'backup-state-changed' });
    expect(existsSync(join(world.root, 'night.age'))).toBe(false);
    expect(readHost(world.stateRoot).role).toBe('active');
  });

  it('refuses a second backup while one runs', async () => {
    const world = makeWorld();
    let second: unknown = null;
    const first = await nightly(world, { onStep: async (step) => { if (step === 'quiet') second = await nightly(world, { file: join(world.root, 'second.age') }); } });
    expect(second).toMatchObject({ ok: false, reason: 'backup-already-running' });
    expect(first).toMatchObject({ ok: true, value: { role: 'active' } });
  });

  it('ends when the reader of the stream takes nothing, with the role already back', async () => {
    const world = makeWorld();
    const stuck = new Writable({ highWaterMark: 1, write: () => undefined });
    let role = '';
    const made = await nightly(world, { file: null, stream: stuck, streamStallMs: 100, onStep: (step) => { if (step === 'given-back') role = readHost(world.stateRoot).role; } });
    expect(made).toMatchObject({ ok: false, reason: 'backup-stream-broken' });
    expect(role).toBe('active');
  });
});

describe('bots host backup --give-role-back', () => {
  const cli = (world: World, args: string[], extra: Record<string, string> = {}) => {
    const checkout = tempDir('bots-checkout-');
    return spawnSync(process.execPath, [BOTS_CLI, 'host', 'backup', ...args, '--repo', checkout], {
      encoding: 'buffer', timeout: 60_000,
      env: { PATH: `${join(world.root, 'bin')}:${process.env.PATH ?? ''}`, HOME: world.root, TMPDIR: world.root, SKILLED_BOTS_TEST: '1', SKILLED_BOTS_SCHEDULER: 'serve', SKILLED_BOTS_STATE_ROOT: world.stateRoot, SKILLED_BOTS_SERVE_CONFIG_HOME: world.configHome, ...extra },
    });
  };

  it('sends only the encrypted bytes to stdout and their length and checksum to stderr', () => {
    const world = makeWorld();
    const run = cli(world, ['-', '--give-role-back', '--recipient', PUB]);
    expect(run.status, run.stderr.toString()).toBe(0);
    expect(run.stdout.toString().startsWith(`FAKEAGE ${PUB}\n`)).toBe(true);
    const sha256 = createHash('sha256').update(run.stdout).digest('hex');
    expect(run.stderr.toString()).toBe(`bots: backup streamed, ${run.stdout.length} bytes, sha256 ${sha256}\n`);
    expect(readHost(world.stateRoot).role).toBe('active');
    expect(spools(world.root)).toEqual([]);
  });

  it('exits 7 and gives the role back when a run stays busy for ten minutes', () => {
    const world = makeWorld();
    writeFileSync(join(identityStatePaths(world.stateRoot, IDENTITY).leases, 'long.lock'), JSON.stringify({ owner_pid: process.pid }));
    // The clock of the child runs a thousand times faster, so its ten minutes pass in a second.
    const fast = join(world.root, 'fast-clock.cjs');
    writeFileSync(fast, 'const real = Date.now; const start = real(); Date.now = () => start + (real() - start) * 1000;\n');
    const run = cli(world, ['-', '--give-role-back', '--recipient', PUB], { NODE_OPTIONS: `--require ${fast}` });
    expect(run.status, run.stderr.toString()).toBe(7);
    expect(run.stdout).toHaveLength(0);
    expect(run.stderr.toString()).toContain('backup-busy');
    expect(readHost(world.stateRoot).role).toBe('active');
  });

  it('refuses without the serve process, and a dash without the option', () => {
    const world = makeWorld();
    const other = cli(world, ['-', '--give-role-back', '--recipient', PUB], { SKILLED_BOTS_SCHEDULER: '' });
    expect(other.status).toBe(4);
    expect(other.stderr.toString()).toContain('backup-needs-serve');
    expect(cli(world, ['-', '--recipient', PUB]).status).toBe(2);
  });
});

describe('a drain pass that meets a backup', () => {
  /** Queue chat requests in a checkout and drain them with the given run. */
  async function drainChat(world: World, keys: string[], runBot: () => RunOutcome, only?: number) {
    const checkoutRoot = tempRepo('https://github.com/acme/tool.git');
    writeConfig(checkoutRoot, {});
    const env = { ...isolatedEnv(), SKILLED_BOTS_STATE_ROOT: world.stateRoot };
    const ids = keys.map((key) => {
      const built = buildRequest({ workflowId: 'helper', source: 'chat', key, origin: 'chat', target: { identity: IDENTITY, path: checkoutRoot }, prompt: key });
      if (!built.ok) throw new Error(`${built.reason}: ${built.detail ?? ''}`);
      expect(enqueueRequest(world.stateRoot, built.value).ok).toBe(true);
      return built.value.id;
    });
    const drained = await drainQueue({
      checkoutRoot, skilledTree: tempSkilledTree(true), env,
      ...(only !== undefined ? { requestIds: [ids[only] as string] } : {}),
      runBot: async () => runBot(),
    });
    return { drained, ids, folders: queueFolders(world.stateRoot, IDENTITY) };
  }

  it('puts a chat message back that was claimed just before the role went down', async () => {
    const world = makeWorld();
    const { drained, ids, folders } = await drainChat(world, ['one'], () => {
      setHostRole(world.stateRoot, 'standby');
      return { kind: 'refused', cause: 'host-not-active', detail: 'made up', runId: 'run-refused', recordPath: null, itemId: null };
    });
    expect(drained).toMatchObject({ ok: false, reason: 'drain-stopped', detail: 'host-not-active: made up' });
    expect(listInbox(folders)).toEqual([`${ids[0]}.json`]);
    expect(listClaimed(folders)).toEqual([]);
    expect(existsSync(folders.quarantine) ? readdirSync(folders.quarantine) : []).toEqual([]);
  });

  it.each([0, 1])('reports the run of the one message it was asked for when the role goes down after it, place %i', async (only) => {
    const world = makeWorld();
    const { drained, folders } = await drainChat(world, ['one', 'two'], () => {
      setHostRole(world.stateRoot, 'standby');
      return { kind: 'completed', runId: 'run-done', recordPath: null, answer: null } as unknown as RunOutcome;
    }, only);
    expect(drained).toMatchObject({ ok: true, value: { lines: [{ outcome: 'ran' }] } });
    expect(listInbox(folders)).toHaveLength(1);
  });

  it('claims nothing more once the role is down, so a waiting chat message stays queued', async () => {
    const world = makeWorld();
    const checkoutRoot = tempRepo('https://github.com/acme/tool.git');
    writeConfig(checkoutRoot, {});
    const env = { ...isolatedEnv(), SKILLED_BOTS_STATE_ROOT: world.stateRoot };
    for (const key of ['one', 'two']) {
      const built = buildRequest({ workflowId: 'helper', source: 'chat', key, origin: 'chat', target: { identity: IDENTITY, path: checkoutRoot }, prompt: key });
      if (!built.ok) throw new Error(`${built.reason}: ${built.detail ?? ''}`);
      expect(enqueueRequest(world.stateRoot, built.value).ok).toBe(true);
    }
    let runs = 0;
    const drained = await drainQueue({
      checkoutRoot, skilledTree: tempSkilledTree(true), env,
      runBot: async () => {
        runs += 1;
        setHostRole(world.stateRoot, 'standby');
        return { kind: 'failed', reason: 'made-up', runId: null } as unknown as RunOutcome;
      },
    });
    expect(drained).toMatchObject({ ok: false, reason: 'host-not-active' });
    expect(runs).toBe(1);
    const folders = queueFolders(world.stateRoot, IDENTITY);
    expect(listInbox(folders)).toHaveLength(1);
    expect(listClaimed(folders)).toHaveLength(0);
  });
});
