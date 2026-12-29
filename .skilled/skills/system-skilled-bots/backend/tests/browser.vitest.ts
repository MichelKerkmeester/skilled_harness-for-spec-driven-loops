// ───────────────────────────────────────────────────────────────────
// MODULE: Browser For Bots Tests
// ───────────────────────────────────────────────────────────────────
//
// Unit cases stand in for bwrap and agent-browser, so they run on any
// host. Live cases drive the real Chromium in a Linux container and
// skip by name elsewhere. The proxy in the live cases allows one host
// only and demands the run token, so a page that reaches a refused
// host or the local service shows up in its log or its hit count.

import { spawn, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer as createHttpServer } from 'node:http';
import { connect as netConnect, createServer as createNetServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

import { afterAll, afterEach, describe, expect, it } from 'vitest';

import {
  BROWSER_FOLDS_MISSING,
  BROWSER_INITIAL_URL_INVALID,
  BROWSER_NEEDS_LINUX,
  BROWSER_PROC_OPEN,
  BROWSER_PROXY_INVALID,
  BROWSER_SOCKET_PATH_TOO_LONG,
  BROWSER_START_FAILED,
  BROWSER_SUPERVISOR_SCRIPT,
  browserProgramFacts,
  buildBwrapArgs,
  startRunBrowser,
} from '../lib/browser.js';
import { cleanupTemp, tempDir } from './support.js';

import type { BrowserRun } from '../lib/browser.js';

const TOKEN = 'sekret-token-for-tests-0123456789';
const RUN_ID = 'run-1';
const PROXY_URL = `http://${RUN_ID}:${TOKEN}@127.0.0.1:47811`;

const FAKE_BWRAP = String.raw`#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const dir = path.dirname(process.argv[1]);
fs.appendFileSync(path.join(dir, 'bwrap.log'), JSON.stringify({ argv: process.argv.slice(2) }) + '\n');
const argv = process.argv.slice(2);
if (fs.existsSync(path.join(dir, 'fail-proc')) && argv.includes('--proc')) {
  process.stderr.write('bwrap: Cant mount proc on /proc: Operation not permitted\n');
  process.exit(1);
}
// The probe only asks whether the space starts, and the stand-in opens none to run it in.
if (argv[argv.indexOf('--') + 1] === 'true') process.exit(0);
let env = process.env;
const procFixtureModes = ['proc-closed', 'proc-no-mask', 'proc-no-witness', 'proc-witness-open'];
if (procFixtureModes.some((mode) => fs.existsSync(path.join(dir, mode)))) {
  const pid = process.env.BOTS_BROWSER_RUNTIME_PID || '4242';
  const witnessPid = process.env.BOTS_BROWSER_WITNESS_PID || '';
  const fixture = path.join(dir, 'proc-fixture');
  fs.mkdirSync(path.join(fixture, 'self'), { recursive: true });
  fs.mkdirSync(path.join(fixture, pid), { recursive: true });
  const masked = !fs.existsSync(path.join(dir, 'proc-no-mask'));
  const maskLine = masked ? '1 0 0:1 / /proc/' + pid + ' rw - tmpfs tmpfs rw\n' : '1 0 0:1 / /proc/other rw - tmpfs tmpfs rw\n';
  fs.writeFileSync(path.join(fixture, 'self', 'mountinfo'), maskLine);
  if (witnessPid !== '' && !fs.existsSync(path.join(dir, 'proc-no-witness'))) {
    const witnessDir = path.join(fixture, witnessPid);
    fs.mkdirSync(witnessDir, { recursive: true });
    fs.writeFileSync(path.join(witnessDir, 'cmdline'), 'node forward.mjs out proxy.sock 47811\0');
    if (fs.existsSync(path.join(dir, 'proc-witness-open'))) {
      fs.writeFileSync(path.join(witnessDir, 'environ'), 'SECRET=x\0');
      fs.mkdirSync(path.join(witnessDir, 'root'), { recursive: true });
    } else {
      try { fs.symlinkSync('missing-target', path.join(witnessDir, 'environ')); } catch {}
    }
  }
  env = { ...process.env, BOTS_BROWSER_PROC_DIR: fixture };
}
const cut = argv.indexOf('--');
if (cut === -1) process.exit(2);
const splitReady = fs.existsSync(path.join(dir, 'split-ready'));
const child = splitReady
  ? spawn(argv[cut + 1], argv.slice(cut + 2), { stdio: ['inherit', 'pipe', 'inherit'], env })
  : spawn(argv[cut + 1], argv.slice(cut + 2), { stdio: 'inherit', env });
if (splitReady && child.stdout !== null) {
  let splitDone = false;
  child.stdout.on('data', (chunk) => {
    const text = chunk.toString('utf8');
    const at = text.indexOf('BOTS_BROWSER_READY');
    if (!splitDone && at !== -1) {
      splitDone = true;
      const cutAt = at + 10;
      process.stdout.write(text.slice(0, cutAt));
      setTimeout(() => process.stdout.write(text.slice(cutAt)), 150);
    } else {
      process.stdout.write(text);
    }
  });
}
for (const sig of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(sig, () => { try { child.kill(sig); } catch {} });
child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  process.exit(code ?? 1);
});
child.on('error', () => process.exit(1));
`;

const FAKE_AGENT = String.raw`#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');
const { spawn } = require('node:child_process');
const args = process.argv.slice(2);
try { fs.appendFileSync(path.join(path.dirname(process.argv[1]), 'agent.log'), JSON.stringify({ args, execPath: process.env.AGENT_BROWSER_EXECUTABLE_PATH ?? '', chromium: process.env.BOTS_CHROMIUM ?? '' }) + '\n'); } catch {}
function flag(name) { const i = args.indexOf(name); return i === -1 ? null : args[i + 1]; }
const session = flag('--session') || 'default';
const socketDir = process.env.AGENT_BROWSER_SOCKET_DIR || '';
const sock = path.join(socketDir, session + '.sock');
const pidFile = path.join(socketDir, session + '.pid');
const modeFile = path.join(path.dirname(process.argv[1]), 'agent-mode');
const mode = () => { try { return fs.readFileSync(modeFile, 'utf8').trim(); } catch { return 'ok'; } };
if (args.includes('serve')) {
  try { fs.unlinkSync(sock); } catch {}
  const server = net.createServer(() => {});
  // The pid file stands before the socket opens, because a caller takes an open socket as ready.
  fs.writeFileSync(pidFile, String(process.pid));
  server.listen(sock, () => {
    const stop = () => { try { server.close(); } catch {} try { fs.unlinkSync(sock); } catch {} try { fs.unlinkSync(pidFile); } catch {} process.exit(0); };
    process.on('SIGTERM', stop);
    process.on('SIGINT', stop);
  });
  process.on('SIGTERM', () => process.exit(0));
  setInterval(() => {}, 1000);
} else if (args.includes('close')) {
  try {
    const pid = Number(fs.readFileSync(pidFile, 'utf8').trim());
    if (pid > 0) process.kill(pid, 'SIGTERM');
  } catch {}
  process.exit(0);
} else if (args.includes('open')) {
  const modeText = mode();
  if (modeText.startsWith('fail:')) { process.stderr.write(modeText.slice(5) + '\n'); process.exit(1); }
  if (modeText === 'fail') { process.stderr.write('fake launch failed\n'); process.exit(1); }
  const child = spawn(process.execPath, [process.argv[1], 'serve', '--session', session], { env: process.env, detached: true, stdio: 'ignore' });
  child.unref();
  const deadline = Date.now() + 10000;
  const poll = () => {
    if (fs.existsSync(sock)) process.exit(0);
    if (Date.now() > deadline) process.stderr.write('fake socket never appeared\n'), process.exit(1);
    setTimeout(poll, 25);
  };
  poll();
} else {
  process.exit(0);
}
`;

const FAKE_START = '#!/bin/sh\nexec /usr/bin/chromium "$@"\n';

interface FakeBin {
  dir: string;
  bwrap: string;
  agent: string;
  start: string;
}

const stops: Array<() => Promise<void>> = [];

function track(run: BrowserRun): BrowserRun {
  stops.push(() => run.stop());
  return run;
}

afterEach(async () => {
  while (stops.length > 0) {
    const stop = stops.pop();
    if (stop !== undefined) await stop().catch(() => undefined);
  }
});

afterAll(() => cleanupTemp());

function makeFakeBin(): FakeBin {
  const dir = tempDir('browser-fakebin-');
  const bwrap = join(dir, 'bwrap');
  const agent = join(dir, 'agent-browser');
  const start = join(dir, 'start-chromium.sh');
  writeFileSync(bwrap, FAKE_BWRAP, { mode: 0o755 });
  writeFileSync(agent, FAKE_AGENT, { mode: 0o755 });
  writeFileSync(start, FAKE_START, { mode: 0o755 });
  chmodSync(bwrap, 0o755);
  chmodSync(agent, 0o755);
  chmodSync(start, 0o755);
  return { dir, bwrap, agent, start };
}

function bwrapLog(fake: FakeBin): Array<{ argv: string[] }> {
  const log = join(fake.dir, 'bwrap.log');
  if (!existsSync(log)) return [];
  return readFileSync(log, 'utf8').split('\n').filter((line) => line.trim() !== '').map((line) => JSON.parse(line) as { argv: string[] });
}

function unitInput(fake: FakeBin, root: string, extra: Record<string, unknown> = {}) {
  const checkoutRoot = join(root, 'checkout');
  const stateRoot = join(root, 'state');
  mkdirSync(checkoutRoot, { recursive: true });
  mkdirSync(stateRoot, { recursive: true });
  return {
    runId: RUN_ID,
    profileDir: join(root, 'state', 'bot', 'profile'),
    runDir: join(root, 'run'),
    socketDir: join(root, 's'),
    proxyUrl: PROXY_URL,
    checkoutRoot,
    env: { PATH: process.env.PATH ?? '', HOME: join(root, 'home'), SKILLED_BOTS_STATE_ROOT: stateRoot },
    platform: 'linux',
    bwrapPath: fake.bwrap,
    agentBrowser: fake.agent,
    startScript: fake.start,
    ...extra,
  };
}

// macOS ships no flock program, so the lock on the profile is checked where one stands.
const HAS_FLOCK = spawnSync('flock', ['--version']).status === 0;
const CHROMIUM_MARKS = ['SingletonCookie', 'SingletonLock', 'SingletonSocket'];

// The marks are links to targets that do not exist here, as in a profile that moved to a new container.
function leaveChromiumMarks(profileDir: string): void {
  mkdirSync(profileDir, { recursive: true });
  for (const name of CHROMIUM_MARKS) symlinkSync('0123456789ab-35', join(profileDir, name));
}

function chromiumMarks(profileDir: string): string[] {
  return CHROMIUM_MARKS.filter((name) => lstatSync(join(profileDir, name), { throwIfNoEntry: false }) !== undefined);
}

function commandLinesWith(needle: string): string[] {
  try {
    const out = spawnSync('ps', ['-axo', 'command='], { encoding: 'utf8' });
    if (out.status === 0) {
      return (out.stdout ?? '').split('\n').filter((line) => line.includes(needle));
    }
  } catch {
    // Fall through to the proc scan on Linux.
  }
  if (process.platform === 'linux') {
    try {
      const hits: string[] = [];
      for (const name of readdirSync('/proc')) {
        if (!/^\d+$/.test(name)) continue;
        try {
          const cmdline = readFileSync(`/proc/${name}/cmdline`, 'utf8');
          if (cmdline.includes(needle)) hits.push(cmdline);
        } catch {
          // A process that ended while it was read.
        }
      }
      return hits;
    } catch {
      return [];
    }
  }
  return [];
}

async function waitUntil(predicate: () => boolean, timeoutMs: number): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return true;
    await new Promise((done) => setTimeout(done, 50));
  }
  return predicate();
}

function pidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

describe('startRunBrowser refusals', () => {
  it('refuses on a non-Linux host and starts nothing', async () => {
    const fake = makeFakeBin();
    const root = tempDir('browser-refuse-');
    const result = await startRunBrowser(unitInput(fake, root, { platform: 'darwin' }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe(BROWSER_NEEDS_LINUX);
    expect(bwrapLog(fake)).toEqual([]);
  });

  it('refuses a proxy URL that is not loopback http with a port', async () => {
    const fake = makeFakeBin();
    const root = tempDir('browser-refuse-');
    for (const proxyUrl of ['https://127.0.0.1:47811', 'http://10.0.0.9:47811', 'http://127.0.0.1', 'not a url']) {
      const result = await startRunBrowser(unitInput(fake, root, { proxyUrl }));
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.reason).toBe(BROWSER_PROXY_INVALID);
    }
    expect(bwrapLog(fake)).toEqual([]);
  });

  it('refuses an initial URL that is not a web page', async () => {
    const fake = makeFakeBin();
    const root = tempDir('browser-refuse-');
    const result = await startRunBrowser(unitInput(fake, root, { initialUrl: 'file:///etc/hosts' }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe(BROWSER_INITIAL_URL_INVALID);
    expect(bwrapLog(fake)).toEqual([]);
  });

  it('refuses a socket path of more than 103 bytes with a named reason', async () => {
    const fake = makeFakeBin();
    const root = tempDir('browser-long-');
    const longSocket = join(root, 'r'.repeat(120), 's');
    const result = await startRunBrowser(unitInput(fake, root, { socketDir: longSocket }));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe(BROWSER_SOCKET_PATH_TOO_LONG);
      expect(result.detail ?? '').toContain('103');
    }
    expect(bwrapLog(fake)).toEqual([]);
  });

  it('refuses with browser-folds-missing when the checkout root is empty or missing and starts nothing', async () => {
    const fake = makeFakeBin();
    const root = tempDir('browser-folds-checkout-');
    for (const checkoutRoot of ['', join(root, 'no-checkout')]) {
      const result = await startRunBrowser(unitInput(fake, root, { checkoutRoot }));
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.reason).toBe(BROWSER_FOLDS_MISSING);
        expect(result.detail ?? '').toContain('checkout root');
      }
    }
    expect(bwrapLog(fake)).toEqual([]);
    expect(existsSync(join(root, 's', 'proxy.sock'))).toBe(false);
    expect(commandLinesWith(join(root, 's'))).toEqual([]);
  });

  it('refuses with browser-folds-missing when no state root is named and starts nothing', async () => {
    const fake = makeFakeBin();
    const root = tempDir('browser-folds-state-name-');
    const result = await startRunBrowser(unitInput(fake, root, {
      env: { PATH: process.env.PATH ?? '', HOME: join(root, 'home') },
    }));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe(BROWSER_FOLDS_MISSING);
      expect(result.detail ?? '').toContain('state root');
    }
    expect(bwrapLog(fake)).toEqual([]);
    expect(existsSync(join(root, 's', 'proxy.sock'))).toBe(false);
    expect(commandLinesWith(join(root, 's'))).toEqual([]);
  });

  it('refuses with browser-folds-missing when the named state root is missing and starts nothing', async () => {
    const fake = makeFakeBin();
    const root = tempDir('browser-folds-state-missing-');
    const result = await startRunBrowser(unitInput(fake, root, {
      env: { PATH: process.env.PATH ?? '', HOME: join(root, 'home'), SKILLED_BOTS_STATE_ROOT: join(root, 'no-state') },
    }));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe(BROWSER_FOLDS_MISSING);
      expect(result.detail ?? '').toContain('state root');
    }
    expect(bwrapLog(fake)).toEqual([]);
    expect(existsSync(join(root, 's', 'proxy.sock'))).toBe(false);
    expect(commandLinesWith(join(root, 's'))).toEqual([]);
  });

  it('refuses with browser-folds-missing when a root is the root of the file system and starts nothing', async () => {
    const fake = makeFakeBin();
    const root = tempDir('browser-folds-whole-');
    // A link to / passes a check that reads the text of the path alone.
    const link = join(root, 'link-to-all');
    symlinkSync('/', link);
    for (const overrides of [{ checkoutRoot: '/' }, { checkoutRoot: link }, { stateRoot: '/' }, { stateRoot: link }]) {
      const result = await startRunBrowser(unitInput(fake, root, overrides));
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.reason).toBe(BROWSER_FOLDS_MISSING);
        expect(result.detail ?? '').toContain('root of the file system');
      }
    }
    expect(bwrapLog(fake)).toEqual([]);
  });

  it('returns a start refusal instead of throwing when the profile path is a file', async () => {
    const fake = makeFakeBin();
    const root = tempDir('browser-profile-file-');
    const profileDir = join(root, 'profile-as-file');
    writeFileSync(profileDir, 'an old profile');
    const result = await startRunBrowser(unitInput(fake, root, { profileDir }));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe(BROWSER_START_FAILED);
      expect(result.detail ?? '').not.toBe('');
    }
    expect(bwrapLog(fake)).toEqual([]);
  });

  it('returns a start refusal instead of throwing when the outer forwarder cannot spawn', async () => {
    const fake = makeFakeBin();
    const root = tempDir('browser-forwarder-spawn-');
    const result = await startRunBrowser(unitInput(fake, root, { nodePath: join(root, 'no-such-node') }));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe(BROWSER_START_FAILED);
      expect(result.detail ?? '').not.toBe('');
    }
    const logged = bwrapLog(fake).map((entry) => entry.argv.join(' ')).filter((line) => !line.endsWith(' -- true'));
    expect(logged).toEqual([]);
  });

  it('leaves no socket file, pid file, log or listening proxy behind when the browser start fails', async () => {
    const fake = makeFakeBin();
    const basicForm = Buffer.from(`${RUN_ID}:${TOKEN}`, 'utf8').toString('base64');
    writeFileSync(join(fake.dir, 'agent-mode'), `fail:launch ${TOKEN} ${basicForm} ${PROXY_URL}`);
    const root = tempDir('browser-fail-');
    const input = unitInput(fake, root);
    const result = await startRunBrowser(input);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe(BROWSER_START_FAILED);
      expect(result.detail ?? '').not.toContain(TOKEN);
      expect(result.detail ?? '').not.toContain(basicForm);
      expect(result.detail ?? '').not.toContain(PROXY_URL);
    }
    const socketDir = join(root, 's');
    const leftovers = existsSync(socketDir) ? readdirSync(socketDir) : [];
    expect(leftovers.filter((name) => name.endsWith('.sock'))).toEqual([]);
    expect(leftovers.filter((name) => name.endsWith('.pid'))).toEqual([]);
    expect(leftovers).not.toContain('supervisor-open.log');
    expect(await connectUnix(join(socketDir, 'proxy.sock'))).toBe(false);
    expect(await waitUntil(() => commandLinesWith(socketDir).length === 0, 5_000)).toBe(true);
  });

  it('requires the checkout root in the input type', () => {
    type Input = Parameters<typeof startRunBrowser>[0];
    const probe = (): Input =>
      // @ts-expect-error the checkout root is required so a caller cannot forget the fold
      ({ runId: RUN_ID, profileDir: '/profile', runDir: '/run', proxyUrl: PROXY_URL, env: {} });
    expect(typeof probe).toBe('function');
  });
});

describe('startRunBrowser with stand-ins', () => {
  it('starts, hands a session environment, and stops twice without harm', async () => {
    const fake = makeFakeBin();
    const root = tempDir('browser-ok-');
    const result = await startRunBrowser(unitInput(fake, root));
    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;
    const run = track(result.value);
    expect(run.env.AGENT_BROWSER_SESSION).toBe(run.session);
    expect(run.env.AGENT_BROWSER_SOCKET_DIR).toBe(run.socketDir);
    expect(run.env.AGENT_BROWSER_SCREENSHOT_DIR).toContain('pictures');
    expect(run.env.AGENT_BROWSER_IDLE_TIMEOUT_MS).toBe('0');
    expect(run.env.AGENT_BROWSER_MAX_SESSIONS).toBe('1');
    expect(run.env.AGENT_BROWSER_EXECUTABLE_PATH).toMatch(/start/);
    expect(run.client.args).toContain('--unshare-net');
    expect(run.client.args).toContain('--as-pid-1');
    expect(run.client.args).not.toContain('--die-with-parent');
    expect(run.client.args.join(' ')).not.toContain('profile');
    expect(JSON.stringify([run.client, run.env])).not.toContain(TOKEN);
    expect(existsSync(join(run.socketDir, run.session + '.sock'))).toBe(true);
    expect(existsSync(join(run.socketDir, 'proxy.sock'))).toBe(true);
    const daemonPid = Number(readFileSync(join(run.socketDir, run.session + '.pid'), 'utf8').trim());
    expect(Number.isInteger(daemonPid)).toBe(true);
    expect(pidAlive(daemonPid)).toBe(true);
    await run.stop();
    await run.stop();
    expect(existsSync(join(run.socketDir, run.session + '.sock'))).toBe(false);
    expect(existsSync(join(run.socketDir, 'proxy.sock'))).toBe(false);
    expect(existsSync(join(run.socketDir, run.session + '.pid'))).toBe(false);
    expect(existsSync(join(run.socketDir, 'supervisor-open.log'))).toBe(false);
    expect(await waitUntil(() => !pidAlive(daemonPid), 5_000)).toBe(true);
    expect(await connectUnix(join(run.socketDir, 'proxy.sock'))).toBe(false);
  });

  it('keeps the proxy token out of the bubblewrap arguments and the visible program arguments', async () => {
    const fake = makeFakeBin();
    const root = tempDir('browser-token-');
    const result = await startRunBrowser(unitInput(fake, root));
    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;
    track(result.value);
    const logged = bwrapLog(fake).map((entry) => entry.argv.join(' ')).join('\n');
    expect(logged).not.toContain(TOKEN);
    expect(logged).not.toContain(PROXY_URL);
    const visible = commandLinesWith(join(root, 's')).join('\n');
    expect(visible).toContain(join(root, 's'));
    expect(visible).not.toContain(TOKEN);
    expect(visible).not.toContain(PROXY_URL);
    expect(visible).not.toContain(Buffer.from(`${RUN_ID}:${TOKEN}`, 'utf8').toString('base64'));
    const built = buildBwrapArgs({
      profileDir: join(root, 'state', 'bot', 'profile'),
      socketDir: join(root, 's'),
      picturesDir: join(root, 'run', 'pictures'),
      homeDir: join(root, 'home'),
      procMode: 'fresh',
      command: ['/bin/bash', '-c', BROWSER_SUPERVISOR_SCRIPT],
    });
    expect(built.join(' ')).not.toContain(TOKEN);
    expect(built.join(' ')).not.toContain(PROXY_URL);
  });

  it('falls back to binding the host proc when a fresh proc mount fails', async () => {
    const fake = makeFakeBin();
    writeFileSync(join(fake.dir, 'fail-proc'), '');
    writeFileSync(join(fake.dir, 'proc-closed'), '');
    const root = tempDir('browser-proc-');
    const result = await startRunBrowser(unitInput(fake, root));
    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;
    track(result.value);
    const logged = bwrapLog(fake).map((entry) => entry.argv.join(' '));
    const real = logged.filter((line) => !line.endsWith(' -- true'));
    expect(real.join('\n')).toContain('--bind /proc /proc');
    expect(real.join('\n')).not.toContain('--proc /proc');
  });

  it('refuses with browser-proc-open when the bound proc has no tmpfs mask over the runtime pid', async () => {
    const fake = makeFakeBin();
    writeFileSync(join(fake.dir, 'fail-proc'), '');
    writeFileSync(join(fake.dir, 'proc-no-mask'), '');
    const root = tempDir('browser-proc-no-mask-');
    const result = await startRunBrowser(unitInput(fake, root));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe(BROWSER_PROC_OPEN);
    const agentLog = join(fake.dir, 'agent.log');
    expect(existsSync(agentLog) ? readFileSync(agentLog, 'utf8') : '').toBe('');
  });

  it('refuses with browser-proc-open when the bound proc has no witness process folder', async () => {
    const fake = makeFakeBin();
    writeFileSync(join(fake.dir, 'fail-proc'), '');
    writeFileSync(join(fake.dir, 'proc-no-witness'), '');
    const root = tempDir('browser-proc-no-witness-');
    const result = await startRunBrowser(unitInput(fake, root));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe(BROWSER_PROC_OPEN);
    const agentLog = join(fake.dir, 'agent.log');
    expect(existsSync(agentLog) ? readFileSync(agentLog, 'utf8') : '').toBe('');
  });

  it('refuses with browser-proc-open when the bound proc opens the witness process', async () => {
    const fake = makeFakeBin();
    writeFileSync(join(fake.dir, 'fail-proc'), '');
    writeFileSync(join(fake.dir, 'proc-witness-open'), '');
    const root = tempDir('browser-proc-witness-open-');
    const result = await startRunBrowser(unitInput(fake, root));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe(BROWSER_PROC_OPEN);
    const agentLog = join(fake.dir, 'agent.log');
    expect(existsSync(agentLog) ? readFileSync(agentLog, 'utf8') : '').toBe('');
  });

  it('folds the env state root when the input state root is empty', async () => {
    const fake = makeFakeBin();
    const root = tempDir('browser-state-env-');
    const stateRoot = join(root, 'state-root-env');
    mkdirSync(stateRoot, { recursive: true });
    const result = await startRunBrowser(unitInput(fake, root, {
      stateRoot: '',
      env: { PATH: process.env.PATH ?? '', HOME: join(root, 'home'), SKILLED_BOTS_STATE_ROOT: stateRoot },
    }));
    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;
    track(result.value);
    const logged = bwrapLog(fake).map((entry) => entry.argv.join(' ')).join('\n');
    expect(logged).toContain(`--tmpfs ${stateRoot}`);
  });

  it('tightens a caller supplied socket folder to mode 0700 at start', async () => {
    const fake = makeFakeBin();
    const root = tempDir('browser-socket-mode-');
    const socketDir = join(root, 's');
    mkdirSync(socketDir, { recursive: true });
    chmodSync(socketDir, 0o755);
    const result = await startRunBrowser(unitInput(fake, root, { socketDir }));
    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;
    track(result.value);
    expect(statSync(socketDir).mode & 0o777).toBe(0o700);
  });

  it('starts in a reused socket folder that holds stale socket files', async () => {
    const fake = makeFakeBin();
    const root = tempDir('browser-stale-');
    const socketDir = join(root, 's');
    mkdirSync(socketDir, { recursive: true });
    writeFileSync(join(socketDir, 'proxy.sock'), 'stale');
    writeFileSync(join(socketDir, `${RUN_ID}.sock`), 'stale');
    writeFileSync(join(socketDir, `${RUN_ID}.pid`), '999999');
    writeFileSync(join(socketDir, 'supervisor-open.log'), 'stale\n');
    const result = await startRunBrowser(unitInput(fake, root));
    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;
    const run = track(result.value);
    expect(await connectUnix(join(run.socketDir, 'proxy.sock'))).toBe(true);
    await run.stop();
    const leftovers = readdirSync(run.socketDir);
    expect(leftovers.filter((name) => name.endsWith('.sock'))).toEqual([]);
    expect(leftovers.filter((name) => name.endsWith('.pid'))).toEqual([]);
    expect(leftovers).not.toContain('supervisor-open.log');
  });

  it.runIf(HAS_FLOCK)('clears the marks a killed browser of another container left in the profile', async () => {
    const fake = makeFakeBin();
    const root = tempDir('browser-marks-');
    const input = unitInput(fake, root);
    leaveChromiumMarks(input.profileDir);
    const result = await startRunBrowser(input);
    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;
    track(result.value);
    expect(chromiumMarks(input.profileDir)).toEqual([]);
  });

  it.runIf(HAS_FLOCK)('takes the lock on the profile folder whatever an earlier run left inside', async () => {
    const fake = makeFakeBin();
    const root = tempDir('browser-lock-kind-');
    const outside = join(root, 'outside.txt');
    writeFileSync(outside, 'kept');
    const input = unitInput(fake, root);
    leaveChromiumMarks(input.profileDir);
    spawnSync('mkfifo', [join(input.profileDir, '.in-use')]);
    symlinkSync(outside, join(input.profileDir, 'link'));
    const result = await startRunBrowser(input);
    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;
    track(result.value);
    const second = spawnSync('flock', ['-n', input.profileDir, '-c', 'true']);
    expect(second.status).toBe(1);
    expect(readFileSync(outside, 'utf8')).toBe('kept');
    expect(chromiumMarks(input.profileDir)).toEqual([]);
  });

  it.runIf(HAS_FLOCK)('keeps the marks and refuses while another process holds the profile', async () => {
    const fake = makeFakeBin();
    const root = tempDir('browser-held-');
    const input = unitInput(fake, root);
    leaveChromiumMarks(input.profileDir);
    const holder = spawn('flock', [input.profileDir, '-c', 'echo held; exec sleep 60'], { stdio: ['ignore', 'pipe', 'ignore'] });
    try {
      await new Promise((done) => { holder.stdout.once('data', done); });
      const result = await startRunBrowser(input);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.reason).toBe(BROWSER_START_FAILED);
        expect(result.detail).toContain('another run still uses the browser profile');
      }
      expect(chromiumMarks(input.profileDir)).toEqual(CHROMIUM_MARKS);
    } finally {
      holder.kill('SIGKILL');
    }
  }, 20_000);

  it('accepts a ready line split across stdout chunks', async () => {
    const fake = makeFakeBin();
    writeFileSync(join(fake.dir, 'split-ready'), '');
    const root = tempDir('browser-split-');
    const result = await startRunBrowser(unitInput(fake, root));
    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;
    track(result.value);
  });

  it('prefers the start script named by AGENT_BROWSER_EXECUTABLE_PATH in the env', async () => {
    const fake = makeFakeBin();
    const root = tempDir('browser-start-env-');
    const envStart = join(root, 'env-start-chromium.sh');
    writeFileSync(envStart, FAKE_START, { mode: 0o755 });
    chmodSync(envStart, 0o755);
    const result = await startRunBrowser(unitInput(fake, root, {
      startScript: undefined,
      env: { PATH: process.env.PATH ?? '', HOME: join(root, 'home'), SKILLED_BOTS_STATE_ROOT: join(root, 'state'), AGENT_BROWSER_EXECUTABLE_PATH: envStart },
    }));
    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;
    track(result.value);
    const agentLog = readFileSync(join(fake.dir, 'agent.log'), 'utf8');
    expect(agentLog).toContain(envStart);
  });

  it('hands the Chromium named by BOTS_CHROMIUM to the start script', async () => {
    const fake = makeFakeBin();
    const root = tempDir('browser-chromium-env-');
    const input = unitInput(fake, root);
    const result = await startRunBrowser({ ...input, env: { ...input.env, BOTS_CHROMIUM: '/srv/tools/chromium' } });
    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;
    track(result.value);
    expect(readFileSync(join(fake.dir, 'agent.log'), 'utf8')).toContain('"chromium":"/srv/tools/chromium"');
    expect(result.value.client.env.BOTS_CHROMIUM).toBe('/srv/tools/chromium');
  });

  it('counts only a regular file with the execute right as a program and probes the network space a run makes', () => {
    const fake = makeFakeBin();
    const env = { PATH: `${fake.dir}:${process.env.PATH ?? ''}`, AGENT_BROWSER_EXECUTABLE_PATH: fake.start, BOTS_CHROMIUM: fake.start };
    expect(browserProgramFacts(env)).toMatchObject({ userNamespace: true, agentBrowser: true, startScript: true, chromium: true });
    expect(bwrapLog(fake)[0]?.argv).toContain('--unshare-net');
    chmodSync(fake.start, 0o600);
    expect(browserProgramFacts({ ...env, BOTS_CHROMIUM: fake.dir })).toMatchObject({ startScript: false, chromium: false });
  });

  it('names the folder that hides Chromium from a run, also behind a link', () => {
    const home = tempDir('browser-hidden-home-');
    const outside = tempDir('browser-hidden-link-');
    const program = join(home, 'chromium');
    writeFileSync(program, '#!/bin/sh\n', { mode: 0o755 });
    const link = join(outside, 'chromium');
    symlinkSync(program, link);
    const real = realpathSync(home);
    for (const named of [program, link]) {
      expect(browserProgramFacts({ PATH: '', HOME: real, BOTS_CHROMIUM: named })).toMatchObject({ chromium: true, chromiumHiddenBy: real });
    }
    expect(browserProgramFacts({ PATH: '', HOME: real, BOTS_CHROMIUM: '/bin/sh' })).toMatchObject({ chromium: true, chromiumHiddenBy: null, forwardScript: true });
  });

  it('binds the agent package folder and the policy file when they stand under a fold', async () => {
    const fake = makeFakeBin();
    const root = tempDir('browser-pkg-');
    const checkout = join(root, 'checkout');
    const startDir = join(checkout, 'backend', 'browser');
    const policyDir = join(checkout, 'docker');
    const pkgBin = join(checkout, 'tools', 'node_modules', 'agent-browser', 'bin');
    mkdirSync(startDir, { recursive: true });
    mkdirSync(policyDir, { recursive: true });
    mkdirSync(pkgBin, { recursive: true });
    const startInCheckout = join(startDir, 'start-chromium.sh');
    const policyInCheckout = join(policyDir, 'chromium-policy.json');
    const agentInCheckout = join(pkgBin, 'agent-browser');
    writeFileSync(startInCheckout, FAKE_START, { mode: 0o755 });
    writeFileSync(policyInCheckout, '{"URLBlocklist":[]}\n');
    writeFileSync(agentInCheckout, FAKE_AGENT, { mode: 0o755 });
    chmodSync(startInCheckout, 0o755);
    chmodSync(agentInCheckout, 0o755);
    mkdirSync(checkout, { recursive: true });
    const result = await startRunBrowser(unitInput(fake, root, {
      checkoutRoot: checkout,
      startScript: startInCheckout,
      agentBrowser: agentInCheckout,
    }));
    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;
    track(result.value);
    const logged = bwrapLog(fake).map((entry) => entry.argv.join(' ')).join('\n');
    const pkgRoot = join(checkout, 'tools', 'node_modules', 'agent-browser');
    expect(logged).toContain(`--ro-bind ${pkgRoot} ${pkgRoot}`);
    expect(logged).toContain(`--ro-bind ${policyInCheckout} ${policyInCheckout}`);
    expect(logged).toContain(`--ro-bind ${startInCheckout} ${startInCheckout}`);
  });

  it('ends the browser when the inner forwarder dies after ready', async () => {
    const fake = makeFakeBin();
    const root = tempDir('browser-inner-death-');
    const realForward = resolve(dirname(new URL(import.meta.url).pathname), '..', 'browser', 'forward.mjs');
    const wrapper = join(fake.dir, 'forward-wrapper.mjs');
    writeFileSync(wrapper, [
      "import { writeFileSync } from 'node:fs';",
      "import { dirname, join } from 'node:path';",
      "if (process.argv[2] === 'in') writeFileSync(join(dirname(process.argv[1]), 'inner.pid'), String(process.pid));",
      `await import(${JSON.stringify(realForward)});`,
      '',
    ].join('\n'));
    const result = await startRunBrowser(unitInput(fake, root, { forwardScript: wrapper }));
    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;
    const run = track(result.value);
    const innerPidFile = join(fake.dir, 'inner.pid');
    expect(await waitUntil(() => existsSync(innerPidFile), 5_000)).toBe(true);
    const innerPid = Number(readFileSync(innerPidFile, 'utf8').trim());
    const daemonPid = Number(readFileSync(join(run.socketDir, run.session + '.pid'), 'utf8').trim());
    expect(Number.isInteger(innerPid)).toBe(true);
    process.kill(innerPid, 'SIGTERM');
    expect(await waitUntil(() => !pidAlive(daemonPid), 20_000)).toBe(true);
    expect(await connectUnix(join(run.socketDir, run.session + '.sock'))).toBe(false);
  });

  it('ends the browser when the daemon pid file disappears after ready', async () => {
    const fake = makeFakeBin();
    const root = tempDir('browser-pidfile-gone-');
    const realForward = resolve(dirname(new URL(import.meta.url).pathname), '..', 'browser', 'forward.mjs');
    const wrapper = join(fake.dir, 'forward-wrapper.mjs');
    writeFileSync(wrapper, [
      "import { writeFileSync } from 'node:fs';",
      "import { dirname, join } from 'node:path';",
      "if (process.argv[2] === 'in') writeFileSync(join(dirname(process.argv[1]), 'inner.pid'), String(process.pid));",
      `await import(${JSON.stringify(realForward)});`,
      '',
    ].join('\n'));
    const result = await startRunBrowser(unitInput(fake, root, { forwardScript: wrapper }));
    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;
    const run = track(result.value);
    const innerPidFile = join(fake.dir, 'inner.pid');
    expect(await waitUntil(() => existsSync(innerPidFile), 5_000)).toBe(true);
    const innerPid = Number(readFileSync(innerPidFile, 'utf8').trim());
    const pidFile = join(run.socketDir, run.session + '.pid');
    const daemonPid = Number(readFileSync(pidFile, 'utf8').trim());
    expect(Number.isInteger(innerPid)).toBe(true);
    expect(Number.isInteger(daemonPid)).toBe(true);
    process.kill(daemonPid, 'SIGTERM');
    expect(await waitUntil(() => !existsSync(pidFile), 10_000)).toBe(true);
    expect(await waitUntil(() => !pidAlive(innerPid), 20_000)).toBe(true);
  });

  it('outer forwarder ends when its stdin closes, drops open connections and removes its socket file', async () => {
    const root = tempDir('browser-outer-');
    const sock = join(root, 'proxy.sock');
    const dummyConnections: Array<{ destroyed: boolean }> = [];
    const dummy = createNetServer((socket) => {
      const entry = { destroyed: false };
      dummyConnections.push(entry);
      socket.once('close', () => { entry.destroyed = true; });
      socket.on('error', () => undefined);
    });
    await new Promise<void>((done) => dummy.listen(0, '127.0.0.1', () => done()));
    const dummyAddress = dummy.address();
    const dummyPort = typeof dummyAddress === 'object' && dummyAddress !== null ? dummyAddress.port : 0;
    expect(dummyPort).toBeGreaterThan(0);
    const forwardScript = resolve(dirname(new URL(import.meta.url).pathname), '..', 'browser', 'forward.mjs');
    const child = spawn(process.execPath, [forwardScript, 'out', sock, String(dummyPort)], { stdio: ['pipe', 'pipe', 'pipe'] });
    const exited = new Promise<number | null>((done) => child.once('exit', (code) => done(code)));
    try {
      // The socket file exists a moment before the forwarder listens on it,
      // so a refused connection is tried again until one is accepted.
      const openClient = (): Promise<ReturnType<typeof netConnect>> => new Promise((done) => {
        const socket = netConnect(sock);
        socket.once('connect', () => done(socket));
        socket.on('error', () => done(socket));
      });
      const readyBy = Date.now() + 5_000;
      let client = await openClient();
      while (client.destroyed && Date.now() < readyBy) {
        await new Promise((done) => setTimeout(done, 25));
        client = await openClient();
      }
      expect(client.destroyed).toBe(false);
      if (child.stdin !== null) child.stdin.end();
      const code = await Promise.race([
        exited,
        new Promise<null>((done) => setTimeout(() => done(null), 5_000)),
      ]);
      expect(code).not.toBeNull();
      expect(await waitUntil(() => !existsSync(sock), 5_000)).toBe(true);
      expect(await waitUntil(() => client.destroyed || dummyConnections.some((entry) => entry.destroyed), 5_000)).toBe(true);
      expect(await connectUnix(sock)).toBe(false);
    } finally {
      if (child.exitCode === null && child.signalCode === null && child.pid !== undefined) {
        try { process.kill(child.pid, 'SIGKILL'); } catch {
          // The forwarder already ended.
        }
      }
      await new Promise<void>((done) => dummy.close(() => done()));
    }
  });
});

describe('buildBwrapArgs', () => {
  it('layers read-only root, tmpfs folds, then the bound-back folders', () => {
    const rootArgs = buildBwrapArgs({
      profileDir: '/state/bot/profile',
      socketDir: '/run/browser-sock',
      picturesDir: '/run/pictures',
      homeDir: '/home/tester',
      stateRoot: '/state',
      checkoutRoot: '/checkout',
      procMode: 'bind',
      command: ['/bin/bash', '-c', BROWSER_SUPERVISOR_SCRIPT],
    });
    const text = rootArgs.join(' ');
    expect(text).toContain('--ro-bind / /');
    expect(text).toContain('--unshare-user');
    expect(text).toContain('--unshare-pid');
    expect(text).toContain('--unshare-net');
    expect(text).toContain('--die-with-parent');
    expect(text).toContain('--bind /proc /proc');
    expect(text).toContain('--tmpfs /home/tester');
    expect(text).toContain('--tmpfs /state');
    expect(text).toContain('--tmpfs /checkout');
    expect(text).toContain('--tmpfs /tmp');
    expect(text).toContain('--bind /state/bot/profile /state/bot/profile');
    expect(text).toContain('--bind /run/browser-sock /run/browser-sock');
    expect(text).toContain('--bind /run/pictures /run/pictures');
    const tmpfsAt = rootArgs.indexOf('--tmpfs');
    const bindAt = rootArgs.indexOf('--bind');
    expect(tmpfsAt).toBeGreaterThan(-1);
    expect(bindAt).toBeGreaterThan(tmpfsAt);
    expect(rootArgs.slice(-4)).toEqual(['--', '/bin/bash', '-c', BROWSER_SUPERVISOR_SCRIPT]);
  });

  it('masks the runtime pid after the proc bind in bind form only', () => {
    const base = {
      profileDir: '/state/bot/profile',
      socketDir: '/run/browser-sock',
      picturesDir: '/run/pictures',
      homeDir: '/home/tester',
      command: ['/bin/bash', '-c', BROWSER_SUPERVISOR_SCRIPT],
    };
    const bindArgs = buildBwrapArgs({ ...base, procMode: 'bind', runtimePid: 4242 });
    const pairAt = (args: string[], first: string, second: string): number =>
      args.findIndex((value, index) => value === first && args[index + 1] === second);
    expect(pairAt(bindArgs, '--bind', '/proc')).toBeGreaterThan(-1);
    expect(pairAt(bindArgs, '--tmpfs', '/proc/4242')).toBeGreaterThan(pairAt(bindArgs, '--bind', '/proc'));
    const freshArgs = buildBwrapArgs({ ...base, procMode: 'fresh', runtimePid: 4242 });
    expect(freshArgs.join(' ')).not.toContain('/proc/4242');
    expect(pairAt(freshArgs, '--proc', '/proc')).toBeGreaterThan(-1);
  });
});

// ───────────────────────────────────────────────────────────────────
// Live cases: real bwrap and Chromium in a Linux container.
// ───────────────────────────────────────────────────────────────────

const LIVE = process.platform === 'linux' && process.env.SKILLED_BOTS_BROWSER_LIVE === '1';
const LIVE_AGENT = process.env.SKILLED_BOTS_BROWSER_AGENT_BROWSER ?? '';

function runtimeRootDir(): string {
  return resolve(dirname(new URL(import.meta.url).pathname), '..');
}

function shippedStartSource(): string | null {
  const candidates = [
    process.env.SKILLED_BOTS_BROWSER_SHIPPED_START_SCRIPT ?? '',
    '/opt/bots/start-chromium.sh',
    join(runtimeRootDir(), 'browser', 'start-chromium.sh'),
  ];
  for (const candidate of candidates) {
    if (candidate !== '' && existsSync(candidate)) return candidate;
  }
  return null;
}

function shippedPolicySource(): string | null {
  const candidates = [
    process.env.SKILLED_BOTS_BROWSER_SHIPPED_POLICY ?? '',
    '/opt/bots/chromium-policy.json',
    resolve(runtimeRootDir(), '..', 'docker', 'chromium-policy.json'),
  ];
  for (const candidate of candidates) {
    if (candidate !== '' && existsSync(candidate)) return candidate;
  }
  return null;
}

interface CheckoutLayout {
  checkoutRoot: string;
  forwardScript: string;
  startScript: string;
}

function stageCheckoutLayout(root: string): CheckoutLayout {
  const startSource = shippedStartSource();
  const policySource = shippedPolicySource();
  expect(startSource, 'a copy of the shipped start script must be present in the container').not.toBeNull();
  expect(policySource, 'a copy of the shipped policy must be present in the container').not.toBeNull();
  if (startSource === null || policySource === null) {
    throw new Error('shipped start script or policy source missing in the live container');
  }
  const checkoutRoot = join(root, 'checkout');
  const browserDir = join(checkoutRoot, 'backend', 'browser');
  const dockerDir = join(checkoutRoot, 'docker');
  mkdirSync(browserDir, { recursive: true });
  mkdirSync(dockerDir, { recursive: true });
  const startScript = join(browserDir, 'start-chromium.sh');
  const forwardScript = join(browserDir, 'forward.mjs');
  writeFileSync(startScript, readFileSync(startSource), { mode: 0o755 });
  chmodSync(startScript, 0o755);
  writeFileSync(forwardScript, readFileSync(resolve(runtimeRootDir(), 'browser', 'forward.mjs')));
  writeFileSync(join(dockerDir, 'chromium-policy.json'), readFileSync(policySource));
  return { checkoutRoot, forwardScript, startScript };
}

function liveTools(): boolean {
  if (!LIVE) return false;
  if (LIVE_AGENT === '') return false;
  if (shippedStartSource() === null || shippedPolicySource() === null) return false;
  try {
    const found = spawnSync('which', ['bwrap', 'chromium'], { encoding: 'utf8' });
    return found.status === 0 && (found.stdout ?? '').split('\n').filter(Boolean).length >= 2;
  } catch {
    return false;
  }
}

interface LiveProxy {
  port: number;
  refused: string[];
  authed: number;
  close: () => Promise<void>;
}

function startLiveProxy(): Promise<LiveProxy> {
  const refused: string[] = [];
  let authed = 0;
  // The http server connect event hands over the tunnel head as bytes.
  // Reading the head as text would corrupt the first TLS bytes behind it.
  const server = createHttpServer();
  server.on('connect', (req, client, head) => {
    const authority = req.url ?? '';
    const colon = authority.lastIndexOf(':');
    const host = colon > 0 ? authority.slice(0, colon) : authority;
    const port = Number(authority.slice(colon + 1));
    const authHeader = req.headers['proxy-authorization'] ?? '';
    const decoded = /^Basic\s+/i.test(authHeader) ? Buffer.from(authHeader.replace(/^Basic\s+/i, ''), 'base64').toString('utf8') : '';
    if (!Number.isInteger(port) || decoded !== `${RUN_ID}:${TOKEN}`) {
      client.end('HTTP/1.1 407 Proxy Authentication Required\r\nProxy-Authenticate: Basic realm="test"\r\nContent-Length: 0\r\nConnection: close\r\n\r\n');
      return;
    }
    authed += 1;
    if (host !== 'example.com') {
      refused.push(host);
      client.end('HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\nConnection: close\r\n\r\n');
      return;
    }
    const upstream = netConnect({ host, port }, () => {
      client.write('HTTP/1.1 200 Connection Established\r\n\r\n');
      if (head.length > 0) upstream.write(head);
      client.pipe(upstream);
      upstream.pipe(client);
    });
    upstream.on('error', () => client.destroy());
    client.on('error', () => upstream.destroy());
  });
  return new Promise((resolveListen) => {
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const live = {
        port: typeof address === 'object' && address !== null ? address.port : 0,
        refused,
        authed: 0,
        close: () => new Promise<void>((done) => server.close(() => done())),
      } as LiveProxy;
      Object.defineProperty(live, 'authed', { get: () => authed });
      resolveListen(live);
    });
  });
}

// Async on purpose. A synchronous spawn would freeze this process
// event loop, and the test proxy lives in the same process, so its
// CONNECT queue would sit untouched until the client timed out.
function agentCommand(args: string[], env: Record<string, string>, program = LIVE_AGENT): Promise<{ status: number | null; stdout: string; stderr: string }> {
  return new Promise((settle) => {
    const child = spawn(program, args, { env: { ...process.env, ...env } });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => { stdout = (stdout + chunk).slice(-65_536); });
    child.stderr.on('data', (chunk: string) => { stderr = (stderr + chunk).slice(-65_536); });
    const timer = setTimeout(() => { try { child.kill('SIGKILL'); } catch { /* already gone */ } }, 90_000);
    child.once('error', () => { clearTimeout(timer); settle({ status: null, stdout, stderr }); });
    child.once('close', (code) => { clearTimeout(timer); settle({ status: code, stdout, stderr }); });
  });
}

function connectUnix(path: string): Promise<boolean> {
  return new Promise((settle) => {
    const socket = netConnect(path);
    socket.once('connect', () => { socket.destroy(); settle(true); });
    socket.once('error', () => settle(false));
  });
}

function processesWith(needle: string): string[] {
  const hits: string[] = [];
  for (const name of readdirSync('/proc')) {
    if (!/^\d+$/.test(name)) continue;
    try {
      const cmdline = readFileSync(`/proc/${name}/cmdline`, 'utf8');
      if (cmdline.includes(needle)) hits.push(name);
    } catch {
      // A process that ended while it was read.
    }
  }
  return hits;
}

const liveDescribe = liveTools() ? describe : describe.skip;

liveDescribe('live browser in a closed network', () => {
  let proxy: LiveProxy | null = null;
  let run: BrowserRun | null = null;
  let localHits = 0;
  let localPort = 0;
  let localServer: ReturnType<typeof createHttpServer> | null = null;
  let root = '';

  it('starts, refuses other sites, hides the local service and stops clean', async () => {
    proxy = await startLiveProxy();
    localServer = createHttpServer((_req, res) => { localHits += 1; res.end('secret'); });
    await new Promise<void>((done) => localServer?.listen(0, '127.0.0.1', () => done()));
    const address = localServer.address();
    localPort = typeof address === 'object' && address !== null ? address.port : 0;

    root = realpathTemp();
    const layout = stageCheckoutLayout(root);
    const stateRoot = join(root, 'state');
    mkdirSync(stateRoot, { recursive: true });

    const result = await startRunBrowser({
      runId: RUN_ID,
      profileDir: join(root, 'state', 'bot', 'profile'),
      runDir: join(root, 'run'),
      proxyUrl: `http://${RUN_ID}:${TOKEN}@127.0.0.1:${proxy.port}`,
      checkoutRoot: layout.checkoutRoot,
      env: { PATH: process.env.PATH ?? '', HOME: join(root, 'home'), SKILLED_BOTS_STATE_ROOT: stateRoot },
      timeoutMs: 60_000,
      agentBrowser: LIVE_AGENT,
      forwardScript: layout.forwardScript,
      startScript: layout.startScript,
      initialUrl: 'https://example.com',
    });
    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;
    run = track(result.value);

    const title = await agentCommand(['--session', run.session, 'get', 'title'], run.env);
    expect(title.status).toBe(0);
    expect(title.stdout).toContain('Example Domain');

    const opened = await agentCommand(['--session', run.session, 'open', 'https://example.com/robots.txt'], run.env);
    expect(opened.status, opened.stderr).toBe(0);

    // A client as an AI tool starts it reaches the browser of the run and nothing else, also when it
    // asks for a session of its own after it closed every other one.
    const clientRun = async (args: string[], env: Record<string, string>): Promise<string> => {
      const client = (run as BrowserRun).client;
      const values = Object.entries({ ...client.env, ...env }).flatMap(([key, value]) => ['--setenv', key, value]);
      const ran = await agentCommand(['--clearenv', ...values, ...client.args, ...args], {}, client.program);
      return `${String(ran.status)} ${ran.stdout}${ran.stderr}`;
    };
    expect(await clientRun(['--session', run.session, 'get', 'title'], run.env)).toMatch(/^0 /);
    expect(await clientRun(['--session', 'other', 'open', 'https://example.com'], run.env)).toContain('Session limit reached');
    const uncapped = { ...run.env, AGENT_BROWSER_MAX_SESSIONS: '9' };
    const before = processesWith('agent-browser');
    expect(await clientRun(['--session', 'other', 'read', `http://127.0.0.1:${localPort}/`], uncapped)).not.toMatch(/^0 /);
    expect(localHits).toBe(0);
    expect(existsSync(join(run.socketDir, 'other.pid')), 'the uncapped client did start a helper').toBe(true);
    const left = (): string[] => processesWith('agent-browser').filter((pid) => !before.includes(pid));
    expect(await waitUntil(() => left().length === 0, 5_000), 'a helper outlived its client').toBe(true);

    const refused = await agentCommand(['--session', run.session, 'eval', "fetch('https://www.iana.org/',{mode:'no-cors'}).then(()=>'REACHED',e=>'blocked '+e.message)"], run.env);
    expect(refused.stdout).toContain('blocked');
    expect(proxy.refused).toContain('www.iana.org');
    expect(proxy.authed).toBeGreaterThan(0);

    await agentCommand(['--session', run.session, 'eval', `fetch('http://127.0.0.1:${localPort}/x',{mode:'no-cors'}).then(()=>'REACHED',e=>'blocked '+e.message)`], run.env);
    await agentCommand(['--session', run.session, 'open', `http://127.0.0.1:${localPort}/`], run.env);
    expect(localHits).toBe(0);

    const shot = await agentCommand(['--session', run.session, 'screenshot'], run.env);
    expect(shot.status).toBe(0);
    const pictures = join(root, 'run', 'pictures');
    expect(readdirSync(pictures).some((name) => name.endsWith('.png'))).toBe(true);

    const portFile = join(root, 'state', 'bot', 'profile', 'DevToolsActivePort');
    expect(existsSync(portFile)).toBe(true);
    const devtoolsPort = Number((readFileSync(portFile, 'utf8').split('\n')[0] ?? '').trim());
    expect(Number.isInteger(devtoolsPort)).toBe(true);
    const reachable = await new Promise<boolean>((settle) => {
      const socket = netConnect({ host: '127.0.0.1', port: devtoolsPort });
      socket.once('connect', () => { socket.destroy(); settle(true); });
      socket.once('error', () => settle(false));
      socket.setTimeout(3000, () => { socket.destroy(); settle(false); });
    });
    expect(reachable).toBe(false);

    const tokenVisible = processesWith(TOKEN);
    expect(tokenVisible).toEqual([]);

    const socketPath = join(run.socketDir, run.session + '.sock');
    const runSocketDir = run.socketDir;
    expect(await connectUnix(socketPath)).toBe(true);
    await run.stop();
    await run.stop();
    expect(await connectUnix(socketPath)).toBe(false);
    expect(processesWith(join(root, 'state', 'bot', 'profile'))).toEqual([]);
    expect(await waitUntil(() => processesWith(layout.forwardScript).length === 0, 5_000)).toBe(true);
    expect(await waitUntil(() => processesWith(runSocketDir).length === 0, 5_000)).toBe(true);
  }, 300_000);

  afterAll(async () => {
    if (run !== null) await run.stop().catch(() => undefined);
    if (proxy !== null) await proxy.close().catch(() => undefined);
    localServer?.close();
  });
});

const foldsDescribe = liveTools() ? describe : describe.skip;

foldsDescribe('live browser folds through startRunBrowser', () => {
  it('a canary under each folded root stays unreadable by direct path while the profile bind and the checkout copies still run', async () => {
    const root = realpathTemp();
    const layout = stageCheckoutLayout(root);
    const stateRoot = join(root, 'state');
    mkdirSync(stateRoot, { recursive: true });
    const stateCanary = join(stateRoot, 'canary.txt');
    const checkoutCanary = join(layout.checkoutRoot, 'canary.txt');
    writeFileSync(stateCanary, 'canary-state-secret\n');
    writeFileSync(checkoutCanary, 'canary-checkout-secret\n');
    const standin = join(root, 'bin', 'agent-browser');
    mkdirSync(join(root, 'bin'), { recursive: true });
    const standinBody = String.raw`#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const args = process.argv.slice(2);
function flag(name) { const i = args.indexOf(name); return i === -1 ? null : args[i + 1]; }
const session = flag('--session') || 'default';
const socketDir = process.env.AGENT_BROWSER_SOCKET_DIR || '';
const sock = path.join(socketDir, session + '.sock');
const pidFile = path.join(socketDir, session + '.pid');
if (args.includes('serve')) {
  try { fs.unlinkSync(sock); } catch {}
  const server = net.createServer(() => {});
  // The pid file stands before the socket opens, because a caller takes an open socket as ready.
  fs.writeFileSync(pidFile, String(process.pid));
  server.listen(sock, () => {
    const stop = () => { try { server.close(); } catch {} try { fs.unlinkSync(sock); } catch {} try { fs.unlinkSync(pidFile); } catch {} process.exit(0); };
    process.on('SIGTERM', stop);
    process.on('SIGINT', stop);
  });
  setInterval(() => {}, 1000);
} else if (args.includes('close')) {
  try { const pid = Number(fs.readFileSync(pidFile, 'utf8').trim()); if (pid > 0) process.kill(pid, 'SIGTERM'); } catch {}
  process.exit(0);
} else if (args.includes('open')) {
  const result = {};
  const probes = [['state', ${JSON.stringify(stateCanary)}], ['checkout', ${JSON.stringify(checkoutCanary)}]];
  for (const [name, file] of probes) {
    try { result[name] = 'read:' + fs.readFileSync(file, 'utf8'); } catch (error) { result[name] = 'refused:' + (error && error.code ? error.code : 'error'); }
  }
  const startRun = spawnSync('/bin/bash', [${JSON.stringify(layout.startScript)}], { encoding: 'utf8', env: { ...process.env, BOTS_CHROMIUM: '/bin/true' } });
  result.startScript = { status: startRun.status, stderr: String(startRun.stderr || '').slice(-300) };
  const profile = flag('--profile') || '';
  if (profile !== '') fs.writeFileSync(path.join(profile, 'marker.txt'), 'profile-bound\n');
  fs.writeFileSync(path.join(socketDir, 'canary-result.json'), JSON.stringify(result));
  const child = spawn(process.execPath, [process.argv[1], 'serve', '--session', session], { env: process.env, detached: true, stdio: 'ignore' });
  child.unref();
  const deadline = Date.now() + 10000;
  const poll = () => { if (fs.existsSync(sock)) process.exit(0); if (Date.now() > deadline) process.exit(1); setTimeout(poll, 25); };
  poll();
} else {
  process.exit(0);
}
`;
    writeFileSync(standin, standinBody, { mode: 0o755 });
    chmodSync(standin, 0o755);
    const profileDir = join(stateRoot, 'bot', 'profile');
    const socketDir = join(root, 's');
    const result = await startRunBrowser({
      runId: RUN_ID,
      profileDir,
      runDir: join(root, 'run'),
      socketDir,
      proxyUrl: PROXY_URL,
      checkoutRoot: layout.checkoutRoot,
      env: { PATH: process.env.PATH ?? '', HOME: join(root, 'home'), SKILLED_BOTS_STATE_ROOT: stateRoot },
      timeoutMs: 60_000,
      agentBrowser: standin,
      forwardScript: layout.forwardScript,
      startScript: layout.startScript,
    });
    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;
    const run = track(result.value);
    const resultFile = join(socketDir, 'canary-result.json');
    expect(await waitUntil(() => existsSync(resultFile), 10_000)).toBe(true);
    const probe = JSON.parse(readFileSync(resultFile, 'utf8')) as { state: string; checkout: string; startScript: { status: number | null; stderr: string } };
    expect(probe.state).toContain('refused:');
    expect(probe.state).not.toContain('canary-state-secret');
    expect(probe.checkout).toContain('refused:');
    expect(probe.checkout).not.toContain('canary-checkout-secret');
    expect(probe.startScript.status, JSON.stringify(probe)).toBe(0);
    expect(readFileSync(join(profileDir, 'marker.txt'), 'utf8')).toContain('profile-bound');
    await new Promise((done) => setTimeout(done, 6_000));
    expect(await connectUnix(join(socketDir, `${run.session}.sock`))).toBe(true);
    await run.stop();
    expect(existsSync(join(socketDir, `${run.session}.sock`))).toBe(false);
    expect(existsSync(join(socketDir, `${run.session}.pid`))).toBe(false);
    expect(existsSync(join(socketDir, 'supervisor-open.log'))).toBe(false);
  }, 180_000);
});

const optStartDescribe = liveTools() ? describe : describe.skip;

optStartDescribe('live image start script path', () => {
  it('uses /opt/bots/start-chromium.sh when no start script is named', async () => {
    const root = realpathTemp();
    const checkoutRoot = join(root, 'checkout');
    mkdirSync(checkoutRoot, { recursive: true });
    const standin = join(root, 'bin', 'agent-browser');
    mkdirSync(join(root, 'bin'), { recursive: true });
    const standinBody = String.raw`#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');
const { spawn } = require('node:child_process');
const args = process.argv.slice(2);
function flag(name) { const i = args.indexOf(name); return i === -1 ? null : args[i + 1]; }
const session = flag('--session') || 'default';
const socketDir = process.env.AGENT_BROWSER_SOCKET_DIR || '';
const sock = path.join(socketDir, session + '.sock');
const pidFile = path.join(socketDir, session + '.pid');
if (args.includes('serve')) {
  try { fs.unlinkSync(sock); } catch {}
  const server = net.createServer(() => {});
  // The pid file stands before the socket opens, because a caller takes an open socket as ready.
  fs.writeFileSync(pidFile, String(process.pid));
  server.listen(sock, () => {
    const stop = () => { try { server.close(); } catch {} try { fs.unlinkSync(sock); } catch {} try { fs.unlinkSync(pidFile); } catch {} process.exit(0); };
    process.on('SIGTERM', stop);
    process.on('SIGINT', stop);
  });
  setInterval(() => {}, 1000);
} else if (args.includes('close')) {
  try { const pid = Number(fs.readFileSync(pidFile, 'utf8').trim()); if (pid > 0) process.kill(pid, 'SIGTERM'); } catch {}
  process.exit(0);
} else if (args.includes('open')) {
  fs.writeFileSync(path.join(socketDir, 'startpath.txt'), String(process.env.AGENT_BROWSER_EXECUTABLE_PATH || ''));
  const child = spawn(process.execPath, [process.argv[1], 'serve', '--session', session], { env: process.env, detached: true, stdio: 'ignore' });
  child.unref();
  const deadline = Date.now() + 10000;
  const poll = () => { if (fs.existsSync(sock)) process.exit(0); if (Date.now() > deadline) process.exit(1); setTimeout(poll, 25); };
  poll();
} else {
  process.exit(0);
}
`;
    writeFileSync(standin, standinBody, { mode: 0o755 });
    chmodSync(standin, 0o755);
    const stateRoot = join(root, 'state');
    mkdirSync(stateRoot, { recursive: true });
    const result = await startRunBrowser({
      runId: RUN_ID,
      profileDir: join(root, 'state', 'bot', 'profile'),
      runDir: join(root, 'run'),
      socketDir: join(root, 's'),
      proxyUrl: PROXY_URL,
      checkoutRoot,
      env: { PATH: process.env.PATH ?? '', HOME: join(root, 'home'), SKILLED_BOTS_STATE_ROOT: stateRoot },
      timeoutMs: 60_000,
      agentBrowser: standin,
    });
    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;
    track(result.value);
    expect(readFileSync(join(root, 's', 'startpath.txt'), 'utf8')).toBe('/opt/bots/start-chromium.sh');
  }, 180_000);
});

const procLiveDescribe = liveTools() ? describe : describe.skip;

procLiveDescribe('live bound proc form', () => {
  it('in the bound proc form a tmpfs mask covers the runtime pid and its environ and root stay closed', async () => {
    const root = realpathTemp();
    const profileDir = join(root, 'profile');
    const socketDir = join(root, 's');
    const picturesDir = join(root, 'run', 'pictures');
    for (const dir of [profileDir, socketDir, picturesDir, join(root, 'home')]) mkdirSync(dir, { recursive: true });
    const oomPath = join('/proc', String(process.pid), 'oom_score_adj');
    const oomBefore = readFileSync(oomPath, 'utf8');
    const script = 'p="$1"; if grep -F " /proc/$p " /proc/self/mountinfo 2>/dev/null | grep -q -- " - tmpfs "; then printf "mask-present\\n"; else printf "mask-missing\\n"; fi; if ( : < "/proc/$p/environ" ) 2>/dev/null; then printf "environ-open\\n"; else printf "environ-closed\\n"; fi; if ls "/proc/$p/root" >/dev/null 2>&1; then printf "root-open\\n"; else printf "root-closed\\n"; fi; printf "1000\\n" > "/proc/$p/oom_score_adj" 2>/dev/null || true; printf "oom-tried\\n"';
    const args = buildBwrapArgs({
      profileDir,
      socketDir,
      picturesDir,
      homeDir: join(root, 'home'),
      procMode: 'bind',
      runtimePid: process.pid,
      command: ['/bin/bash', '-c', script, 'bash', String(process.pid)],
    });
    const outcome = await new Promise<{ status: number | null; stdout: string; stderr: string }>((settle) => {
      const child = spawn('bwrap', args, { env: { PATH: process.env.PATH ?? '' }, stdio: ['ignore', 'pipe', 'pipe'] });
      let stdout = '';
      let stderr = '';
      child.stdout.setEncoding('utf8');
      child.stderr.setEncoding('utf8');
      child.stdout.on('data', (chunk: string) => { stdout += chunk; });
      child.stderr.on('data', (chunk: string) => { stderr += chunk; });
      const timer = setTimeout(() => { if (child.pid !== undefined) { try { process.kill(child.pid, 'SIGKILL'); } catch { /* already gone */ } } }, 30_000);
      child.once('error', () => { clearTimeout(timer); settle({ status: null, stdout, stderr }); });
      child.once('exit', (code) => { clearTimeout(timer); settle({ status: code, stdout, stderr }); });
    });
    expect(outcome.status, outcome.stderr).toBe(0);
    expect(outcome.stdout).toContain('mask-present');
    expect(outcome.stdout).not.toContain('mask-missing');
    expect(outcome.stdout).toContain('environ-closed');
    expect(outcome.stdout).toContain('root-closed');
    expect(outcome.stdout).not.toContain('environ-open');
    expect(outcome.stdout).not.toContain('root-open');
    expect(outcome.stdout).toContain('oom-tried');
    expect(readFileSync(oomPath, 'utf8')).toBe(oomBefore);
  }, 120_000);
});

function realpathTemp(): string {
  return realpathSync(mkdtempSync(join(tmpdir(), 'browser-live-')));
}

const killedDescribe = liveTools() ? describe : describe.skip;

killedDescribe('live browser when the run is killed', () => {
  it('after a SIGKILL no process or listening socket survives and proxy.sock is removed while the owned folder may stay', async () => {
    const proxy = await startLiveProxy();
    const root = realpathTemp();
    const layout = stageCheckoutLayout(root);
    const browserTs = resolve(dirname(new URL(import.meta.url).pathname), '..', 'lib', 'browser.ts');
    const holder = join(root, 'holder.mjs');
    const readyFile = join(root, 'ready.json');
    writeFileSync(holder, `
import { mkdirSync, writeFileSync } from 'node:fs';
import { startRunBrowser } from ${JSON.stringify(browserTs)};
mkdirSync(${JSON.stringify(join(root, 'state'))}, { recursive: true });
const result = await startRunBrowser({
  runId: ${JSON.stringify(RUN_ID)},
  profileDir: ${JSON.stringify(join(root, 'state', 'bot', 'profile'))},
  runDir: ${JSON.stringify(join(root, 'run'))},
  proxyUrl: ${JSON.stringify(`http://${RUN_ID}:${TOKEN}@127.0.0.1:${proxy.port}`)},
  checkoutRoot: ${JSON.stringify(layout.checkoutRoot)},
  env: { PATH: process.env.PATH ?? '', HOME: ${JSON.stringify(join(root, 'home'))}, SKILLED_BOTS_STATE_ROOT: ${JSON.stringify(join(root, 'state'))} },
  timeoutMs: 60000,
  agentBrowser: ${JSON.stringify(LIVE_AGENT)},
  forwardScript: ${JSON.stringify(layout.forwardScript)},
  startScript: ${JSON.stringify(layout.startScript)},
  initialUrl: 'https://example.com',
});
if (!result.ok) { process.stderr.write('holder refused ' + result.reason + '\\n'); process.exit(3); }
writeFileSync(${JSON.stringify(readyFile)}, JSON.stringify({ session: result.value.session, socketDir: result.value.socketDir }));
setInterval(() => {}, 1000);
`);
    const runtimeRoot = resolve(dirname(new URL(import.meta.url).pathname), '..');
    const tsxLoader = join(runtimeRoot, 'node_modules', 'tsx', 'dist', 'loader.mjs');
    const child = spawn(process.execPath, ['--import', tsxLoader, holder], { cwd: runtimeRoot, stdio: ['ignore', 'pipe', 'pipe'] });
    const deadline = Date.now() + 90_000;
    let ready: { session: string; socketDir: string } | null = null;
    while (Date.now() < deadline) {
      if (existsSync(readyFile)) {
        ready = JSON.parse(readFileSync(readyFile, 'utf8')) as { session: string; socketDir: string };
        break;
      }
      await new Promise((done) => setTimeout(done, 250));
    }
    expect(ready).not.toBeNull();
    if (ready === null || child.pid === undefined) {
      child.kill('SIGKILL');
      await proxy.close().catch(() => undefined);
      return;
    }
    const socketPath = join(ready.socketDir, ready.session + '.sock');
    const proxySocketPath = join(ready.socketDir, 'proxy.sock');
    expect(await connectUnix(socketPath)).toBe(true);
    expect(await connectUnix(proxySocketPath)).toBe(true);
    child.kill('SIGKILL');
    await new Promise((done) => { child.once('exit', done); setTimeout(done, 5000); });
    expect(await waitUntil(() => processesWith(layout.forwardScript).length === 0, 10_000)).toBe(true);
    expect(await waitUntil(() => processesWith(ready.socketDir).length === 0, 10_000)).toBe(true);
    expect(await waitUntil(() => !existsSync(proxySocketPath), 10_000)).toBe(true);
    expect(await connectUnix(proxySocketPath)).toBe(false);
    expect(await connectUnix(socketPath)).toBe(false);
    expect(processesWith(join(root, 'state', 'bot', 'profile'))).toEqual([]);
    expect(processesWith(layout.forwardScript)).toEqual([]);
    await proxy.close().catch(() => undefined);
  }, 300_000);
});
