// ───────────────────────────────────────────────────────────────────
// MODULE: Mac Unlock Script Tests
// ───────────────────────────────────────────────────────────────────
//
// Every case runs the script with stand-ins for ssh, ssh-keygen,
// ssh-keyscan, tailscale, osascript, launchctl and plutil on PATH. The
// stand-ins record arguments and environment, and the ssh stand-in also
// records the standard input of an unlock call, so no real program of
// those names ever runs and no window or notification can appear. Both
// HOME and BOTS_UNLOCK_HOME point into a fresh test folder in each case.

import { spawn, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { cleanupTemp, tempDir } from './support.js';

const SCRIPT = join(dirname(new URL(import.meta.url).pathname), '..', 'scripts', 'mac-unlock.sh');

const SECRET = '0123456789abcdef'.repeat(4);
const TS_ADDR = '100.64.0.5';
const PUBLIC_ADDR = '203.0.113.10';
const OTHER_PUBLIC_ADDR = '198.51.100.9';
const STUB_TOOLS = ['ssh', 'ssh-keygen', 'ssh-keyscan', 'tailscale', 'osascript', 'launchctl', 'plutil'];

// One stand-in program for every tool name. The tool is the basename it
// was called by, scenario files in its own folder steer the answers and
// each call is one JSON line in calls.jsonl beside it. Only an unlock
// call reads standard input, and writes it to its own capture file.
const STUB_SOURCE = String.raw`#!/usr/bin/env node
'use strict';
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const tool = path.basename(process.argv[1]);
const dir = path.dirname(process.argv[1]);
const argv = process.argv.slice(2);
function scenario(name) {
  try { return fs.readFileSync(path.join(dir, name), 'utf8'); } catch { return null; }
}
function scenarioText(name, fallback) {
  const value = scenario(name);
  return value === null ? fallback : value;
}
function scenarioValue(name, fallback) {
  const value = scenario(name);
  return value === null ? fallback : value.trim();
}
function scenarioNumber(name, fallback) {
  const value = scenarioValue(name, '');
  const number = Number(value);
  return value === '' || !Number.isFinite(number) ? fallback : number;
}
function argValue(flag) {
  const at = argv.indexOf(flag);
  return at === -1 ? null : (argv[at + 1] ?? null);
}
function controlPathOf() {
  const short = argValue('-S');
  if (short !== null) return short;
  const long = argv.find((entry) => entry.startsWith('ControlPath='));
  return long === undefined ? null : long.slice('ControlPath='.length);
}
const controlPath = controlPathOf();
const effectiveControlPath = controlPath ?? (tool === 'tailscale' && process.env.BOTS_UNLOCK_HOME
  ? path.join(process.env.BOTS_UNLOCK_HOME, 'control')
  : null);
let stdinText = '';
let stdinBytes = 0;
if (tool === 'ssh' && argv[argv.length - 1] === 'unlock') {
  stdinText = fs.readFileSync(0, 'utf8');
  stdinBytes = Buffer.byteLength(stdinText);
  let count = 0;
  try { count = Number(fs.readFileSync(path.join(dir, 'unlock-count'), 'utf8').trim()) || 0; } catch {}
  count += 1;
  fs.writeFileSync(path.join(dir, 'unlock-count'), String(count));
  fs.writeFileSync(path.join(dir, 'ssh-unlock-stdin-' + count), stdinText);
}
const record = {
  tool,
  argv,
  env: process.env,
  controlPath: effectiveControlPath,
  controlOpen: effectiveControlPath !== null && fs.existsSync(effectiveControlPath),
  stdinBytes,
  stdinSha256: crypto.createHash('sha256').update(stdinText).digest('hex'),
};
fs.appendFileSync(path.join(dir, 'calls.jsonl'), JSON.stringify(record) + '\n');
function fail(code) { process.exit(code); }
if (tool === 'ssh') {
  if (argv.includes('-O')) {
    if (controlPath !== null) { try { fs.unlinkSync(controlPath); } catch {} }
    fail(0);
  }
  const isMaster = argv.includes('-M') || argv.some((entry) => entry === 'ControlMaster=yes');
  if (isMaster) {
    const err = scenario('master-stderr');
    if (err !== null) process.stderr.write(err);
    const code = scenarioNumber('master-exit', 0);
    if (code === 0 && controlPath !== null) fs.writeFileSync(controlPath, '');
    fail(code);
  }
  if (controlPath !== null && !fs.existsSync(controlPath)) {
    process.stderr.write('stub ssh: no control socket\n');
    fail(255);
  }
  const command = argv[argv.length - 1];
  if (command === 'status') {
    let count = 0;
    try { count = Number(fs.readFileSync(path.join(dir, 'status-count'), 'utf8').trim()) || 0; } catch {}
    count += 1;
    fs.writeFileSync(path.join(dir, 'status-count'), String(count));
    let value = scenarioValue('server-state', 'locked');
    if (count === 2) {
      const second = scenario('status2');
      if (second !== null) value = second.trim();
    }
    if (value === 'unlocked') fs.writeFileSync(path.join(dir, 'server-state'), 'unlocked\n');
    process.stdout.write(value + '\n');
    fail(scenarioNumber('status-exit', 0));
  }
  if (command === 'unlock') {
    const delay = scenarioNumber('unlock-delay', 0);
    if (delay > 0) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, Math.round(delay * 1000));
    const err = scenario('unlock-stderr');
    if (err !== null) process.stderr.write(err);
    const code = scenarioNumber('unlock-exit', 0);
    const out = scenario('unlock-stdout');
    if (code !== 0) {
      if (out !== null) process.stdout.write(out);
      // The real server ends with 3 when its vault is open and the bots are not up.
      if (code === 3) fs.writeFileSync(path.join(dir, 'server-state'), 'unlocked\n');
      fail(code);
    }
    const response = out === null ? 'unlocked' : out.trim();
    if (response === 'unlocked') fs.writeFileSync(path.join(dir, 'server-state'), 'unlocked\n');
    if (response !== '') process.stdout.write(response + '\n');
    fail(0);
  }
  if (command === 'space') {
    const delay = scenarioNumber('space-delay', 0);
    if (delay > 0) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, Math.round(delay * 1000));
    const out = scenario('space-stdout');
    const code = scenarioNumber('space-exit', 0);
    if (out === null) {
      if (code === 0) process.stdout.write('ok server 99 1\n');
    } else {
      process.stdout.write(out);
    }
    fail(code);
  }
  fail(0);
}
if (tool === 'tailscale') {
  if (argv[0] === 'ip') {
    const value = scenarioValue('tailscale-ip', '100.64.0.5');
    process.stdout.write(value + '\n');
    fail(scenarioNumber('tailscale-ip-exit', 0));
  }
  if (argv[0] === 'ping') {
    const custom = scenario('ping-stdout');
    if (custom !== null) {
      process.stdout.write(custom);
    } else {
      const ip = scenarioValue('tailscale-ip', '100.64.0.5');
      const pub = scenarioValue('ping-public', '203.0.113.10');
      const name = scenarioValue('ping-name', 'bots');
      process.stdout.write('pong from ' + name + ' (' + ip + ') via ' + pub + ':49052 in 0s\n');
    }
    fail(scenarioNumber('ping-exit', 0));
  }
  fail(0);
}
if (tool === 'ssh-keygen') {
  const file = argValue('-lf') ?? argValue('-f');
  if (argv.includes('-lf')) {
    let first = '';
    try { first = fs.readFileSync(file, 'utf8').split('\n')[0] ?? ''; } catch { fail(1); }
    const addr = first.split(/\s+/)[0] || 'unknown';
    process.stdout.write('256 SHA256:StubFingerprint ' + addr + ' (Ed25519)\n');
    fail(0);
  }
  if (argv.includes('-y')) {
    process.stdout.write('ssh-ed25519 AAAASTUBPUBLICFROMY\n');
    fail(0);
  }
  if (file !== null && fs.existsSync(file)) {
    process.stderr.write('stub ssh-keygen: file exists\n');
    fail(1);
  }
  let count = 0;
  try { count = Number(fs.readFileSync(path.join(dir, 'keygen-count'), 'utf8').trim()) || 0; } catch {}
  count += 1;
  fs.writeFileSync(path.join(dir, 'keygen-count'), String(count));
  if (file !== null) {
    fs.writeFileSync(file, 'stub-private-key-' + count + '\n');
    fs.writeFileSync(file + '.pub', 'ssh-ed25519 AAAASTUBPUBLIC' + count + ' stub@example\n');
  }
  fail(0);
}
if (tool === 'ssh-keyscan') {
  const custom = scenario('keyscan-stdout');
  if (custom !== null) process.stdout.write(custom);
  else process.stdout.write(argv[argv.length - 1] + ' ssh-ed25519 AAAASTUBHOSTKEY\n');
  fail(scenarioNumber('keyscan-exit', 0));
}
if (tool === 'osascript') fail(scenarioNumber('osascript-exit', 0));
if (tool === 'launchctl') fail(scenarioNumber('launchctl-' + (argv[0] ?? '') + '-exit', 0));
if (tool === 'plutil') {
  if (argv.includes('-lint')) process.stdout.write('stub plist: OK\n');
  fail(scenarioNumber('plutil-exit', 0));
}
fail(0);
`;

interface Scenario {
  root: string;
  home: string;
  state: string;
  stubDir: string;
}

type CallRecord = {
  tool: string;
  argv: string[];
  env: Record<string, string>;
  controlPath: string | null;
  controlOpen: boolean;
  stdinBytes: number;
  stdinSha256: string;
};

type RunResult = { status: number | null; stdout: string; stderr: string };

function put(scn: Scenario, name: string, content: string): void {
  writeFileSync(join(scn.stubDir, name), content);
}

function makeScenario(): Scenario {
  const root = tempDir('mac-unlock-');
  const home = join(root, 'home');
  const state = join(home, '.local', 'share', 'bots-unlock');
  const stubDir = join(root, 'stubs');
  mkdirSync(home, { recursive: true });
  mkdirSync(stubDir, { recursive: true });
  for (const name of STUB_TOOLS) {
    const path = join(stubDir, name);
    writeFileSync(path, STUB_SOURCE);
    chmodSync(path, 0o755);
  }
  const scn: Scenario = { root, home, state, stubDir };
  put(scn, 'server-state', 'locked\n');
  return scn;
}

function seedPaired(
  scn: Scenario,
  options: { publicAddr?: string; pingPublic?: string; serverName?: string; tsAddr?: string; secret?: string } = {},
): void {
  const tsAddr = options.tsAddr ?? TS_ADDR;
  const publicAddr = options.publicAddr ?? PUBLIC_ADDR;
  const serverName = options.serverName ?? 'bots';
  mkdirSync(scn.state, { recursive: true });
  chmodSync(scn.state, 0o700);
  writeFileSync(join(scn.state, 'vault.key'), options.secret ?? SECRET);
  chmodSync(join(scn.state, 'vault.key'), 0o600);
  writeFileSync(join(scn.state, 'ssh_key'), 'stub-private-key-seed\n');
  chmodSync(join(scn.state, 'ssh_key'), 0o600);
  writeFileSync(join(scn.state, 'ssh_key.pub'), 'ssh-ed25519 AAAASEEDPUBLIC stub@example\n');
  writeFileSync(join(scn.state, 'known_hosts'), `${tsAddr} ssh-ed25519 AAAASTUBHOSTKEY\n`);
  writeFileSync(
    join(scn.state, 'server.conf'),
    `SERVER_ADDR=${tsAddr}\nSERVER_NAME=${serverName}\nPUBLIC_ADDR=${publicAddr}\n`,
  );
  put(scn, 'ping-public', `${options.pingPublic ?? publicAddr}\n`);
}

function envFor(scn: Scenario, extra: Record<string, string> = {}): NodeJS.ProcessEnv {
  return {
    PATH: `${scn.stubDir}:${process.env.PATH ?? ''}`,
    HOME: scn.home,
    BOTS_UNLOCK_HOME: scn.state,
    ...extra,
  };
}

function run(scn: Scenario, args: string[], options: { input?: string; timeoutMs?: number } = {}): RunResult {
  const result = spawnSync('/bin/bash', [SCRIPT, ...args], {
    env: envFor(scn),
    input: options.input ?? '',
    encoding: 'utf8',
    timeout: options.timeoutMs ?? 30_000,
  });
  return { status: result.status, stdout: result.stdout ?? '', stderr: result.stderr ?? '' };
}

function runAsync(scn: Scenario, args: string[]): Promise<RunResult> {
  return new Promise((settle) => {
    const child = spawn('/bin/bash', [SCRIPT, ...args], {
      env: envFor(scn),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => { stdout += chunk; });
    child.stderr.on('data', (chunk: string) => { stderr += chunk; });
    child.once('error', () => settle({ status: null, stdout, stderr }));
    child.once('close', (code) => settle({ status: code, stdout, stderr }));
  });
}

function calls(scn: Scenario): CallRecord[] {
  const path = join(scn.stubDir, 'calls.jsonl');
  if (!existsSync(path)) return [];
  return readFileSync(path, 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => JSON.parse(line) as CallRecord);
}

function callsFor(scn: Scenario, tool: string): CallRecord[] {
  return calls(scn).filter((call) => call.tool === tool);
}

function unlockCalls(scn: Scenario): CallRecord[] {
  return callsFor(scn, 'ssh').filter((call) => call.argv[call.argv.length - 1] === 'unlock');
}

function spaceCalls(scn: Scenario): CallRecord[] {
  return callsFor(scn, 'ssh').filter((call) => call.argv[call.argv.length - 1] === 'space');
}

function notifyCalls(scn: Scenario): CallRecord[] {
  return callsFor(scn, 'osascript');
}

function sequence(scn: Scenario): string[] {
  const kinds: string[] = [];
  for (const call of calls(scn)) {
    if (call.tool === 'ssh' && call.argv.includes('-O')) kinds.push('ssh-control-exit');
    else if (call.tool === 'ssh' && (call.argv.includes('-M') || call.argv.some((entry) => entry === 'ControlMaster=yes'))) {
      kinds.push('ssh-master');
    } else if (call.tool === 'ssh' && call.argv[call.argv.length - 1] === 'status') kinds.push('ssh-status');
    else if (call.tool === 'ssh' && call.argv[call.argv.length - 1] === 'unlock') kinds.push('ssh-unlock');
    else if (call.tool === 'ssh' && call.argv[call.argv.length - 1] === 'space') kinds.push('ssh-space');
    else if (call.tool === 'tailscale' && call.argv[0] === 'ping') kinds.push('tailscale-ping');
    else if (call.tool === 'tailscale' && call.argv[0] === 'ip') kinds.push('tailscale-ip');
    else if (call.tool === 'ssh-keyscan') kinds.push('ssh-keyscan');
    else if (call.tool === 'osascript') kinds.push('osascript');
    else if (call.tool === 'launchctl') kinds.push(`launchctl-${call.argv[0] ?? ''}`);
    else if (call.tool === 'plutil') kinds.push('plutil');
    else if (call.tool === 'ssh-keygen') kinds.push('ssh-keygen');
  }
  return kinds;
}

function logText(scn: Scenario): string {
  const path = join(scn.state, 'unlock.log');
  return existsSync(path) ? readFileSync(path, 'utf8') : '';
}

function stateText(scn: Scenario): string {
  const path = join(scn.state, 'unlock.state');
  return existsSync(path) ? readFileSync(path, 'utf8') : '';
}

function lastSpaceAt(scn: Scenario): string {
  const match = /^LAST_SPACE_AT=([0-9]+)$/m.exec(stateText(scn));
  return match?.[1] ?? '';
}

function setStateValue(scn: Scenario, key: string, value: string): void {
  const lines = stateText(scn)
    .split('\n')
    .filter((line) => line !== '' && !line.startsWith(`${key}=`));
  lines.push(`${key}=${value}`);
  writeFileSync(join(scn.state, 'unlock.state'), `${lines.join('\n')}\n`);
  chmodSync(join(scn.state, 'unlock.state'), 0o600);
}

function fileText(path: string): string {
  return existsSync(path) ? readFileSync(path, 'utf8') : '';
}

function stateFilesExceptVault(scn: Scenario): string[] {
  const found: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile()) found.push(path);
    }
  };
  if (existsSync(scn.state)) walk(scn.state);
  return found.filter((path) => path !== join(scn.state, 'vault.key'));
}

afterEach(() => {
  cleanupTemp();
});

describe('mac-unlock.sh init', () => {
  it('init never overwrites a key', () => {
    const scn = makeScenario();
    const first = run(scn, ['init']);
    expect(first.status, first.stderr).toBe(0);
    const vaultPath = join(scn.state, 'vault.key');
    const sshPath = join(scn.state, 'ssh_key');
    const pubPath = join(scn.state, 'ssh_key.pub');
    const vault = readFileSync(vaultPath, 'utf8');
    const sshKey = readFileSync(sshPath, 'utf8');
    const pub = readFileSync(pubPath, 'utf8');
    expect(vault).toMatch(/^[0-9a-f]{64}$/);
    expect(statSync(scn.state).mode & 0o777).toBe(0o700);
    expect(statSync(vaultPath).mode & 0o777).toBe(0o600);
    expect(statSync(sshPath).mode & 0o777).toBe(0o600);
    expect(first.stdout).toContain('server-vault.sh setup');
    expect(first.stdout).toContain(`--ssh-key '${pub.trim()}'`);
    const generations = (): number =>
      callsFor(scn, 'ssh-keygen').filter((call) => call.argv.includes('-t')).length;
    expect(generations()).toBe(1);

    const second = run(scn, ['init']);
    expect(second.status, second.stderr).toBe(0);
    expect(readFileSync(vaultPath, 'utf8')).toBe(vault);
    expect(readFileSync(sshPath, 'utf8')).toBe(sshKey);
    expect(readFileSync(pubPath, 'utf8')).toBe(pub);
    expect(generations()).toBe(1);
    expect(second.stdout).toContain(`--ssh-key '${pub.trim()}'`);
    expect(second.stdout + second.stderr).not.toContain(vault);
  });

  it('two inits at once leave one key', async () => {
    const scn = makeScenario();
    const results = await Promise.all([runAsync(scn, ['init']), runAsync(scn, ['init'])]);
    for (const result of results) expect(result.status, result.stderr).toBe(0);
    expect(readFileSync(join(scn.state, 'vault.key'), 'utf8')).toMatch(/^[0-9a-f]{64}$/);
    expect(callsFor(scn, 'ssh-keygen').filter((call) => call.argv.includes('-t'))).toHaveLength(1);
  });

  it('init keeps a vault key that already stands there and only makes the missing ssh key', () => {
    const scn = makeScenario();
    mkdirSync(scn.state, { recursive: true });
    writeFileSync(join(scn.state, 'vault.key'), SECRET);
    const result = run(scn, ['init']);
    expect(result.status, result.stderr).toBe(0);
    expect(readFileSync(join(scn.state, 'vault.key'), 'utf8')).toBe(SECRET);
    expect(existsSync(join(scn.state, 'ssh_key'))).toBe(true);
    expect(existsSync(join(scn.state, 'ssh_key.pub'))).toBe(true);
  });
});

describe('mac-unlock.sh pair', () => {
  it('pair needs the typed yes before it stores anything or sends the key', () => {
    const scn = makeScenario();
    expect(run(scn, ['init']).status).toBe(0);
    put(scn, 'server-state', 'pairing\n');
    put(scn, 'unlock-stdout', 'paired\n');

    const refused = run(scn, ['pair', 'bots'], { input: 'no\n' });
    expect(refused.status).toBe(2);
    expect(refused.stdout).toContain('SHA256:StubFingerprint');
    expect(refused.stdout).toContain(PUBLIC_ADDR);
    expect(sequence(scn)).toContain('ssh-keyscan');
    expect(sequence(scn)).toContain('tailscale-ping');
    expect(unlockCalls(scn)).toEqual([]);
    expect(existsSync(join(scn.state, 'server.conf'))).toBe(false);
    expect(existsSync(join(scn.state, 'known_hosts'))).toBe(false);

    const accepted = run(scn, ['pair', 'bots'], { input: 'yes\n' });
    expect(accepted.status, accepted.stderr).toBe(0);
    expect(accepted.stdout).toContain('Paired');
    const conf = fileText(join(scn.state, 'server.conf'));
    expect(conf).toContain(`SERVER_ADDR=${TS_ADDR}`);
    expect(conf).toContain(`SERVER_NAME=bots`);
    expect(conf).toContain(`PUBLIC_ADDR=${PUBLIC_ADDR}`);
    expect(fileText(join(scn.state, 'known_hosts'))).toContain(TS_ADDR);
    expect(fileText(join(scn.state, 'known_hosts'))).toContain('AAASTUBHOSTKEY');
    expect(unlockCalls(scn)).toHaveLength(1);
    const stdin = readFileSync(join(scn.stubDir, 'ssh-unlock-stdin-1'), 'utf8');
    expect(stdin).toBe(readFileSync(join(scn.state, 'vault.key'), 'utf8'));
    const kinds = sequence(scn);
    expect(kinds.indexOf('tailscale-ping')).toBeGreaterThan(kinds.indexOf('ssh-keyscan'));
    expect(kinds.lastIndexOf('ssh-unlock')).toBeGreaterThan(kinds.lastIndexOf('tailscale-ping'));
  });

  it('pair sends no key to a server that does not wait for one', () => {
    const scn = makeScenario();
    expect(run(scn, ['init']).status).toBe(0);
    const result = run(scn, ['pair', 'bots'], { input: 'yes\n' });
    expect(result.status).toBe(2);
    expect(result.stderr).toContain('does not wait');
    expect(unlockCalls(scn)).toEqual([]);
  });

  it('pair stores only the ed25519 host key and drops comment lines', () => {
    const scn = makeScenario();
    expect(run(scn, ['init']).status).toBe(0);
    put(scn, 'server-state', 'pairing\n');
    put(scn, 'unlock-stdout', 'paired\n');
    put(scn, 'keyscan-stdout', `# ${TS_ADDR}:22 SSH-2.0-OpenSSH_9.6\n${TS_ADDR} ssh-ed25519 AAAASTUBHOSTKEY\n`);
    const result = run(scn, ['pair', 'bots'], { input: 'yes\n' });
    expect(result.status, result.stderr).toBe(0);
    expect(fileText(join(scn.state, 'known_hosts'))).toBe(`${TS_ADDR} ssh-ed25519 AAAASTUBHOSTKEY\n`);
    expect(callsFor(scn, 'ssh-keyscan')[0]?.argv.join(' ')).toContain('-t ed25519');
  });

  it('pair stores a public IPv6 address without square brackets', () => {
    const scn = makeScenario();
    expect(run(scn, ['init']).status).toBe(0);
    put(scn, 'server-state', 'pairing\n');
    put(scn, 'unlock-stdout', 'paired\n');
    put(scn, 'ping-stdout', 'pong from bots (100.64.0.5) via [2600:db8::10]:49152 in 0s\n');
    const result = run(scn, ['pair', 'bots'], { input: 'yes\n' });
    expect(result.status, result.stderr).toBe(0);
    expect(fileText(join(scn.state, 'server.conf'))).toContain('PUBLIC_ADDR=2600:db8::10');
  });

  it('an address outside Tailscale is refused at pair before any scan or send', () => {
    const scn = makeScenario();
    expect(run(scn, ['init']).status).toBe(0);
    put(scn, 'tailscale-ip', '192.0.2.9\n');
    const result = run(scn, ['pair', 'bots'], { input: 'yes\n' });
    expect(result.status).toBe(2);
    expect(result.stdout + result.stderr).toContain('Tailscale');
    expect(callsFor(scn, 'ssh-keyscan')).toEqual([]);
    expect(callsFor(scn, 'tailscale').filter((call) => call.argv[0] === 'ping')).toEqual([]);
    expect(callsFor(scn, 'ssh')).toEqual([]);
    expect(existsSync(join(scn.state, 'server.conf'))).toBe(false);
    expect(existsSync(join(scn.state, 'known_hosts'))).toBe(false);
  });
});

describe('mac-unlock.sh unlock pass', () => {
  it('another host key sends no key', () => {
    const scn = makeScenario();
    seedPaired(scn);
    put(scn, 'master-exit', '255\n');
    put(scn, 'master-stderr', 'REMOTE HOST IDENTIFICATION HAS CHANGED!\n');
    const result = run(scn, ['unlock']);
    expect(result.status).toBe(2);
    expect(result.stdout).toBe('');
    expect(result.stderr).toBe('');
    expect(unlockCalls(scn)).toEqual([]);
    expect(callsFor(scn, 'ssh').filter((call) => call.argv[call.argv.length - 1] === 'status')).toEqual([]);
    expect(notifyCalls(scn)).toHaveLength(1);
    expect(logText(scn)).toContain('host key');
    expect(logText(scn)).toContain('no key sent');
  });

  it('another public address sends no key and notifies once', () => {
    const scn = makeScenario();
    seedPaired(scn, { pingPublic: OTHER_PUBLIC_ADDR });
    const first = run(scn, ['unlock']);
    expect(first.status).toBe(2);
    expect(first.stdout).toBe('');
    expect(first.stderr).toBe('');
    expect(unlockCalls(scn)).toEqual([]);
    expect(notifyCalls(scn)).toHaveLength(1);
    expect(logText(scn)).toContain('public address');
    expect(logText(scn)).toContain(OTHER_PUBLIC_ADDR);
    expect(sequence(scn)).toEqual(['ssh-master', 'ssh-status', 'tailscale-ping', 'ssh-control-exit', 'osascript']);
    const logAfterFirst = logText(scn);

    const second = run(scn, ['unlock']);
    expect(second.status).toBe(2);
    expect(second.stdout).toBe('');
    expect(second.stderr).toBe('');
    expect(unlockCalls(scn)).toEqual([]);
    expect(notifyCalls(scn)).toHaveLength(1);
    expect(logText(scn)).toBe(logAfterFirst);
  });

  it.each([
    ['a DERP relay', 'pong from bots (100.64.0.5) via DERP(ams) in 12ms\n'],
    ['a timeout', 'ping "100.64.0.5" timed out\nno reply\n'],
  ])('no direct way sends no key (%s)', (_name, pingText) => {
    const scn = makeScenario();
    seedPaired(scn);
    put(scn, 'ping-stdout', pingText);
    const result = run(scn, ['unlock']);
    expect(result.status).toBe(2);
    expect(result.stdout).toBe('');
    expect(result.stderr).toBe('');
    expect(unlockCalls(scn)).toEqual([]);
    expect(notifyCalls(scn)).toHaveLength(1);
    expect(logText(scn)).toContain('no direct');
    expect(logText(scn)).toContain('no key sent');
  });

  it('an address outside Tailscale is refused again at each pass', () => {
    const scn = makeScenario();
    seedPaired(scn);
    writeFileSync(
      join(scn.state, 'server.conf'),
      'SERVER_ADDR=192.0.2.9\nSERVER_NAME=bots\nPUBLIC_ADDR=203.0.113.10\n',
    );
    const result = run(scn, ['unlock']);
    expect(result.status).toBe(2);
    expect(calls(scn)).toEqual([]);
    expect(logText(scn)).toContain('Tailscale');
    expect(logText(scn)).toContain('no key sent');
  });

  it('the address is read while the connection is open and the state is asked again before the key goes out', () => {
    const scn = makeScenario();
    seedPaired(scn);
    const result = run(scn, ['unlock']);
    expect(result.status, result.stderr).toBe(0);
    expect(sequence(scn).filter((kind) => kind !== 'osascript')).toEqual([
      'ssh-master',
      'ssh-status',
      'tailscale-ping',
      'ssh-status',
      'ssh-unlock',
      'ssh-control-exit',
    ]);
    const ping = callsFor(scn, 'tailscale').find((call) => call.argv[0] === 'ping');
    expect(ping?.controlOpen).toBe(true);
    expect(ping?.controlPath).toBe(join(scn.state, 'control'));
    const statuses = callsFor(scn, 'ssh').filter((call) => call.argv[call.argv.length - 1] === 'status');
    expect(statuses).toHaveLength(2);
    for (const status of statuses) {
      expect(status.controlOpen).toBe(true);
      expect(status.argv).toContain('-S');
      expect(status.argv).toContain(join(scn.state, 'control'));
      expect(status.argv).toContain('ProxyCommand=/usr/bin/false');
    }
    expect(unlockCalls(scn)[0]?.argv).toContain('ProxyCommand=/usr/bin/false');
    expect(unlockCalls(scn)).toHaveLength(1);
    expect(unlockCalls(scn)[0]?.controlOpen).toBe(true);
    expect(fileText(join(scn.stubDir, 'ssh-unlock-stdin-1'))).toBe(SECRET);

    const master = callsFor(scn, 'ssh').find((call) => call.argv.includes('ControlMaster=yes'));
    expect(master?.argv).not.toContain('-M');
    expect(master).toBeDefined();
    const joined = ` ${master?.argv.join(' ')} `;
    for (const required of [
      '-F /dev/null',
      `-o UserKnownHostsFile=${join(scn.state, 'known_hosts')}`,
      '-o GlobalKnownHostsFile=/dev/null',
      '-o StrictHostKeyChecking=yes',
      '-o UpdateHostKeys=no',
      '-o BatchMode=yes',
      '-o IdentitiesOnly=yes',
      '-o IdentityAgent=none',
      '-o ConnectTimeout=10',
      '-o ServerAliveInterval=5',
      '-o ServerAliveCountMax=3',
      '-o ForwardAgent=no',
      '-o ForwardX11=no',
      '-o PermitLocalCommand=no',
      '-o ControlMaster=yes',
    ]) {
      expect(joined).toContain(required);
    }
  });

  it('a waiting pairing gets no key from a normal pass', () => {
    const scn = makeScenario();
    seedPaired(scn);
    put(scn, 'server-state', 'pairing\n');
    expect(run(scn, ['unlock']).status).toBe(2);
    expect(unlockCalls(scn)).toEqual([]);
    expect(logText(scn)).toContain('server reports pairing, no key sent');
  });

  it.each([
    ['3', 'the bots did not start'],
    ['4', 'the key is not the cause'],
    ['255', 'the unlock was not confirmed'],
  ])('exit %s of the server is named and notified once', (code, words) => {
    const scn = makeScenario();
    seedPaired(scn);
    put(scn, 'unlock-exit', `${code}\n`);
    for (let pass = 0; pass < 2; pass += 1) expect(run(scn, ['unlock']).status).toBe(2);
    expect(unlockCalls(scn)).toHaveLength(2);
    expect(notifyCalls(scn)).toHaveLength(1);
    expect(notifyCalls(scn)[0]?.argv.join(' ')).toContain(words);
    expect(logText(scn).split(words)).toHaveLength(2);
    expect(logText(scn)).not.toContain('wrong key');
  });

  it('bots that did not start are started again by a later pass', () => {
    const scn = makeScenario();
    seedPaired(scn);
    put(scn, 'unlock-exit', '3\n');
    expect(run(scn, ['unlock']).status).toBe(2);
    expect(fileText(join(scn.stubDir, 'server-state')).trim()).toBe('unlocked');
    // A relay in between must not make the Mac forget the bots.
    put(scn, 'ping-stdout', 'pong from bots (100.64.0.5) via DERP(ams) in 12ms\n');
    expect(run(scn, ['unlock']).status).toBe(2);
    expect(unlockCalls(scn)).toHaveLength(1);
    rmSync(join(scn.stubDir, 'ping-stdout'));
    put(scn, 'unlock-exit', '0\n');
    expect(run(scn, ['unlock']).status).toBe(0);
    expect(unlockCalls(scn)).toHaveLength(2);
    expect(logText(scn)).toContain('unlocked bots\n');
    expect(run(scn, ['unlock']).status).toBe(0);
    expect(unlockCalls(scn)).toHaveLength(2);
  });

  it('a state that changes between the two questions stops the key', () => {
    const scn = makeScenario();
    seedPaired(scn);
    put(scn, 'status2', 'pairing\n');
    expect(run(scn, ['unlock']).status).toBe(2);
    expect(callsFor(scn, 'ssh').filter((call) => call.argv[call.argv.length - 1] === 'status')).toHaveLength(2);
    expect(unlockCalls(scn)).toEqual([]);
  });

  it('a relay after a direct answer counts as no direct way', () => {
    const scn = makeScenario();
    seedPaired(scn);
    put(scn, 'ping-stdout', `pong from bots (100.64.0.5) via ${PUBLIC_ADDR}:49152 in 0s\npong from bots (100.64.0.5) via DERP(ams) in 12ms\n`);
    expect(run(scn, ['unlock']).status).toBe(2);
    expect(unlockCalls(scn)).toEqual([]);
  });

  it('the verb behind the lock is no way in for a person', () => {
    const scn = makeScenario();
    seedPaired(scn);
    expect(run(scn, ['locked', 'unlock']).status).toBe(1);
    expect(calls(scn)).toEqual([]);
  });

  it('what a crashed pass leaves behind does not stop the next one', () => {
    const scn = makeScenario();
    seedPaired(scn);
    writeFileSync(join(scn.state, 'unlock.lock'), String(process.pid));
    writeFileSync(join(scn.state, 'control'), '');
    expect(run(scn, ['status']).status).toBe(0);
    expect(existsSync(join(scn.state, 'control'))).toBe(true);
    expect(run(scn, ['unlock']).status).toBe(0);
    expect(unlockCalls(scn)).toHaveLength(1);
  });

  it('an address added by hand is accepted beside the first one', () => {
    const scn = makeScenario();
    seedPaired(scn);
    put(scn, 'ping-stdout', 'pong from bots (100.64.0.5) via [2600:db8::10]:49152 in 0s\n');
    expect(run(scn, ['unlock']).status).toBe(2);
    expect(unlockCalls(scn)).toEqual([]);
    for (const bad of ['2600:db8::10; rm', '999.1.1.1', '::', '1:2:3', '1::2::3', '12345::1', '1:2:3:4:5:6:7:8:9', ':1::2', '1.2.3']) {
      expect(run(scn, ['add-address', bad]).status, bad).toBe(1);
    }
    expect(run(scn, ['add-address', '2600:DB8::10']).stdout).toContain(`${PUBLIC_ADDR},2600:db8::10`);
    expect(run(scn, ['unlock']).status).toBe(0);
    expect(unlockCalls(scn)).toHaveLength(1);
  });

  it('a sleeping server stays quiet after one line', () => {
    const scn = makeScenario();
    seedPaired(scn);
    put(scn, 'master-exit', '255\n');
    put(scn, 'master-stderr', 'ssh: connect to host 100.64.0.5 port 22: Connection timed out\n');
    for (let pass = 0; pass < 3; pass += 1) {
      const result = run(scn, ['unlock']);
      expect(result.status).toBe(2);
      expect(result.stdout).toBe('');
      expect(result.stderr).toBe('');
    }
    expect(unlockCalls(scn)).toEqual([]);
    expect(notifyCalls(scn)).toEqual([]);
    const lines = logText(scn).split('\n').filter((line) => line.includes('out of reach'));
    expect(lines).toHaveLength(1);
  });

  it('unlocked is silent', () => {
    const scn = makeScenario();
    seedPaired(scn);
    put(scn, 'server-state', 'unlocked\n');
    const result = run(scn, ['unlock']);
    expect(result.status).toBe(0);
    expect(result.stdout).toBe('');
    expect(result.stderr).toBe('');
    expect(unlockCalls(scn)).toEqual([]);
    expect(notifyCalls(scn)).toEqual([]);
    expect(logText(scn)).toBe('');
    expect(sequence(scn)).toEqual(['ssh-master', 'ssh-status', 'ssh-space', 'ssh-control-exit']);
  });

  it('wrong key waits 10 minutes before the next try', () => {
    const scn = makeScenario();
    seedPaired(scn);
    put(scn, 'unlock-exit', '2\n');
    const first = run(scn, ['unlock']);
    expect(first.status).toBe(2);
    expect(first.stdout).toBe('');
    expect(first.stderr).toBe('');
    expect(unlockCalls(scn)).toHaveLength(1);
    expect(notifyCalls(scn)).toHaveLength(1);
    expect(logText(scn)).toContain('wrong key');
    expect(stateText(scn)).toContain('LAST_WRONG_KEY_AT=');
    const callsAfterFirst = calls(scn).length;

    const second = run(scn, ['unlock']);
    expect(second.status).toBe(0);
    expect(second.stdout).toBe('');
    expect(second.stderr).toBe('');
    expect(calls(scn)).toHaveLength(callsAfterFirst);
    expect(unlockCalls(scn)).toHaveLength(1);
    expect(notifyCalls(scn)).toHaveLength(1);

    setStateValue(scn, 'LAST_WRONG_KEY_AT', String(Math.floor(Date.now() / 1000) - 601));
    const third = run(scn, ['unlock']);
    expect(third.status).toBe(2);
    expect(unlockCalls(scn)).toHaveLength(2);
    expect(notifyCalls(scn)).toHaveLength(2);
    expect(logText(scn).split('\n').filter((line) => line.includes('wrong key'))).toHaveLength(2);
  });

  it('unlock notifies once', () => {
    const scn = makeScenario();
    seedPaired(scn);
    const first = run(scn, ['unlock']);
    expect(first.status, first.stderr).toBe(0);
    expect(first.stdout).toBe('');
    expect(first.stderr).toBe('');
    expect(notifyCalls(scn)).toHaveLength(1);
    expect(notifyCalls(scn)[0]?.argv.join('\n')).toContain('Unlocked bots');
    expect(logText(scn).split('\n').filter((line) => line.includes('unlocked bots'))).toHaveLength(1);

    const second = run(scn, ['unlock']);
    expect(second.status).toBe(0);
    expect(second.stdout).toBe('');
    expect(second.stderr).toBe('');
    expect(notifyCalls(scn)).toHaveLength(1);
    expect(unlockCalls(scn)).toHaveLength(1);
    expect(logText(scn).split('\n').filter((line) => line.includes('unlocked bots'))).toHaveLength(1);
  });

  it('unlock accepts a public IPv6 address in square brackets', () => {
    const scn = makeScenario();
    seedPaired(scn, { publicAddr: '2600:db8::10' });
    put(scn, 'ping-stdout', 'pong from bots (100.64.0.5) via [2600:db8::10]:49152 in 0s\n');
    const result = run(scn, ['unlock']);
    expect(result.status, result.stderr).toBe(0);
    expect(unlockCalls(scn)).toHaveLength(1);
    expect(notifyCalls(scn)).toHaveLength(1);
  });

  it('two passes at once make one unlock', async () => {
    const scn = makeScenario();
    seedPaired(scn);
    put(scn, 'unlock-delay', '2\n');
    const results = await Promise.all([runAsync(scn, ['unlock']), runAsync(scn, ['unlock'])]);
    for (const result of results) {
      expect(result.status, result.stderr).toBe(0);
      expect(result.stdout).toBe('');
      expect(result.stderr).toBe('');
    }
    expect(unlockCalls(scn)).toHaveLength(1);
    expect(notifyCalls(scn)).toHaveLength(1);
    expect(logText(scn).split('\n').filter((line) => line.includes('unlocked bots'))).toHaveLength(1);
  }, 30_000);
});

describe('mac-unlock.sh job and status', () => {
  it('a removed job is gone', () => {
    const scn = makeScenario();
    seedPaired(scn);
    const installed = run(scn, ['install-job']);
    expect(installed.status, installed.stderr).toBe(0);
    const plist = join(scn.home, 'Library', 'LaunchAgents', 'com.skilled.bots-unlock.plist');
    expect(existsSync(plist)).toBe(true);
    const plistText = readFileSync(plist, 'utf8');
    expect(plistText).toContain('com.skilled.bots-unlock');
    expect(plistText).toContain('<integer>60</integer>');
    expect(plistText).toContain('<string>unlock</string>');
    expect(plistText).toContain('BOTS_UNLOCK_HOME');
    expect(plistText).toContain(scn.state);
    const copied = join(scn.state, 'mac-unlock.sh');
    expect(existsSync(copied)).toBe(true);
    expect(statSync(copied).mode & 0o777).toBe(0o755);
    expect(readFileSync(copied, 'utf8')).toBe(readFileSync(SCRIPT, 'utf8'));
    expect(sequence(scn)).toContain('plutil');
    expect(sequence(scn)).toContain('launchctl-bootstrap');

    const removed = run(scn, ['remove-job']);
    expect(removed.status, removed.stderr).toBe(0);
    expect(existsSync(plist)).toBe(false);
    const kinds = sequence(scn);
    expect(kinds[kinds.length - 1]).toBe('launchctl-bootout');
  });

  it('a removed job waits for the pass that is still at work', async () => {
    const scn = makeScenario();
    seedPaired(scn);
    put(scn, 'unlock-delay', '3\n');
    let passEnded = false;
    const pass = runAsync(scn, ['unlock']).then((result) => { passEnded = true; return result; });
    while (unlockCalls(scn).length === 0) await new Promise((settle) => setTimeout(settle, 50));
    expect(passEnded).toBe(false);
    expect((await runAsync(scn, ['remove-job'])).status).toBe(0);
    expect(logText(scn)).toContain('unlocked bots');
    expect((await pass).status).toBe(0);
  }, 30_000);

  it('status shows the job, the stored server and the last log lines', () => {
    const scn = makeScenario();
    seedPaired(scn);
    writeFileSync(join(scn.state, 'unlock.log'), 'first log line\nsecond log line\n');
    const before = run(scn, ['status']);
    expect(before.status).toBe(0);
    expect(before.stdout).toContain('job: none');
    expect(before.stdout).toContain(TS_ADDR);
    expect(before.stdout).toContain('second log line');

    expect(run(scn, ['install-job']).status).toBe(0);
    const after = run(scn, ['status']);
    expect(after.status).toBe(0);
    expect(after.stdout).toContain('com.skilled.bots-unlock.plist');
    expect(run(scn, ['remove-job']).status).toBe(0);
  });
});

describe('mac-unlock.sh secrecy', () => {
  it('no key in any argument, environment, output, log or notification', () => {
    const scn = makeScenario();
    seedPaired(scn, { secret: SECRET });
    const result = run(scn, ['unlock']);
    expect(result.status, result.stderr).toBe(0);
    // The one allowed channel is the standard input of the unlock call
    // itself, captured by the stand-in in its own file. Everything else
    // is searched for the planted key.
    expect(fileText(join(scn.stubDir, 'ssh-unlock-stdin-1'))).toBe(SECRET);
    expect(JSON.stringify(calls(scn))).not.toContain(SECRET);
    for (const call of calls(scn)) {
      expect(call.argv.join('\n')).not.toContain(SECRET);
      expect(Object.values(call.env).join('\n')).not.toContain(SECRET);
    }
    expect(result.stdout).not.toContain(SECRET);
    expect(result.stderr).not.toContain(SECRET);
    expect(logText(scn)).not.toContain(SECRET);
    expect(JSON.stringify(notifyCalls(scn))).not.toContain(SECRET);
    for (const path of stateFilesExceptVault(scn)) {
      expect(readFileSync(path, 'utf8'), path).not.toContain(SECRET);
    }
    for (const name of readdirSync(scn.stubDir)) {
      if (name.startsWith('ssh-unlock-stdin-')) continue;
      expect(readFileSync(join(scn.stubDir, name), 'utf8'), name).not.toContain(SECRET);
    }
  });

  it('a text with quotes in the server name cannot change the notification script', () => {
    const scn = makeScenario();
    const hostile = 'bots"; do shell script "touch pwned"; --';
    seedPaired(scn, { serverName: hostile, pingPublic: OTHER_PUBLIC_ADDR });
    const result = run(scn, ['unlock']);
    expect(result.status).toBe(2);
    const notices = notifyCalls(scn);
    expect(notices).toHaveLength(1);
    const argv = notices[0]?.argv ?? [];
    const scriptParts = argv.filter((entry) => entry.startsWith('on run') || entry.startsWith('display notification') || entry.startsWith('end run'));
    expect(scriptParts.join('\n')).not.toContain('do shell script');
    expect(scriptParts.join('\n')).not.toContain('pwned');
    expect(scriptParts.join('\n')).not.toContain(hostile);
    const marker = argv.indexOf('--');
    expect(marker).toBeGreaterThan(-1);
    expect(argv.slice(marker + 1)).toEqual([
      'Bots unlock refused',
      `Public address changed for ${hostile}, no key sent`,
    ]);
    expect(existsSync(join(scn.root, 'pwned'))).toBe(false);
    expect(existsSync(join(scn.home, 'pwned'))).toBe(false);
  });
});

describe('mac-unlock.sh log', () => {
  it('the log stays under its limit', () => {
    const scn = makeScenario();
    seedPaired(scn);
    put(scn, 'master-exit', '255\n');
    put(scn, 'master-stderr', 'ssh: connect to host 100.64.0.5 port 22: Connection timed out\n');
    const filler = `${'x'.repeat(90)}\n`;
    writeFileSync(join(scn.state, 'unlock.log'), `FIRST-MARKER old line\n${filler.repeat(12_000)}`);
    expect(statSync(join(scn.state, 'unlock.log')).size).toBeGreaterThan(1_048_576);
    const result = run(scn, ['unlock']);
    expect(result.status).toBe(2);
    const path = join(scn.state, 'unlock.log');
    const text = readFileSync(path, 'utf8');
    expect(statSync(path).size).toBeLessThanOrEqual(1_048_576);
    expect(text).not.toContain('FIRST-MARKER');
    expect(text.trimEnd().split('\n').pop() ?? '').toContain('out of reach');
  });
});

describe('mac-unlock.sh use', () => {
  it('wrong use exits 1 and calls nothing', () => {
    const scn = makeScenario();
    for (const args of [[], ['bogus'], ['pair'], ['unlock', 'extra']]) {
      const result = run(scn, args);
      expect(result.status).toBe(1);
      expect(result.stderr).toContain('Usage:');
    }
    expect(calls(scn)).toEqual([]);
  });
});

describe('mac-unlock.sh server disk question', () => {
  it('a low disk notifies and logs once in two passes and the time stands', () => {
    const scn = makeScenario();
    seedPaired(scn);
    put(scn, 'server-state', 'unlocked\n');
    put(scn, 'space-stdout', 'low server 3 10 bots 2 9\n');
    // The server ends with 3 on a low disk.
    put(scn, 'space-exit', '3\n');
    const first = run(scn, ['unlock']);
    expect(first.status, first.stderr).toBe(0);
    expect(first.stdout).toBe('');
    expect(spaceCalls(scn)).toHaveLength(1);
    expect(unlockCalls(scn)).toEqual([]);
    expect(notifyCalls(scn)).toHaveLength(1);
    const notice = notifyCalls(scn)[0]?.argv.join('\n') ?? '';
    expect(notice).toContain('Bots server disk low');
    expect(notice).toContain('bots: server 3 GB free, limit 10, bots 2 GB free, limit 9');
    expect(logText(scn).split('\n').filter((line) => line.includes('server disk low'))).toHaveLength(1);
    expect(logText(scn)).toContain('bots: server 3 GB free, limit 10, bots 2 GB free, limit 9');
    const stamp = lastSpaceAt(scn);
    expect(stamp).toMatch(/^[0-9]+$/);
    expect(Math.abs(Math.floor(Date.now() / 1000) - Number(stamp))).toBeLessThan(120);

    const second = run(scn, ['unlock']);
    expect(second.status, second.stderr).toBe(0);
    expect(spaceCalls(scn)).toHaveLength(1);
    expect(notifyCalls(scn)).toHaveLength(1);
    expect(logText(scn).split('\n').filter((line) => line.includes('server disk low'))).toHaveLength(1);
    expect(lastSpaceAt(scn)).toBe(stamp);
  });

  it('ends a question that hangs, so the next unlock gets its turn', { timeout: 60_000 }, () => {
    const scn = makeScenario();
    seedPaired(scn);
    put(scn, 'server-state', 'unlocked\n');
    put(scn, 'space-delay', '50\n');
    put(scn, 'space-stdout', 'low server 1 99\n');
    const startedAt = Date.now();
    const result = run(scn, ['unlock'], { timeoutMs: 50_000 });
    expect(result.status, result.stderr).toBe(0);
    expect(Date.now() - startedAt).toBeLessThan(45_000);
    expect(notifyCalls(scn)).toEqual([]);
    expect(existsSync(join(scn.state, 'space-answer'))).toBe(false);
  });

  it('enough space is silent', () => {
    const scn = makeScenario();
    seedPaired(scn);
    put(scn, 'server-state', 'unlocked\n');
    put(scn, 'space-stdout', 'ok server 50 10\n');
    const result = run(scn, ['unlock']);
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toBe('');
    expect(spaceCalls(scn)).toHaveLength(1);
    expect(notifyCalls(scn)).toEqual([]);
    expect(logText(scn)).toBe('');
    expect(lastSpaceAt(scn)).toMatch(/^[0-9]+$/);
  });

  it('an old server that refuses the word stays silent and exits 0', () => {
    const scn = makeScenario();
    seedPaired(scn);
    put(scn, 'server-state', 'unlocked\n');
    put(scn, 'space-stdout', '');
    put(scn, 'space-exit', '1\n');
    const result = run(scn, ['unlock']);
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toBe('');
    expect(spaceCalls(scn)).toHaveLength(1);
    expect(notifyCalls(scn)).toEqual([]);
    expect(logText(scn)).toBe('');
  });

  it('an unreadable answer stays silent and exits 0', () => {
    const scn = makeScenario();
    seedPaired(scn);
    put(scn, 'server-state', 'unlocked\n');
    put(scn, 'space-stdout', 'low server lots 10\n');
    const result = run(scn, ['unlock']);
    expect(result.status, result.stderr).toBe(0);
    expect(spaceCalls(scn)).toHaveLength(1);
    expect(notifyCalls(scn)).toEqual([]);
    expect(logText(scn)).toBe('');
    put(scn, 'space-stdout', 'low server 1234567 10\n');
    setStateValue(scn, 'LAST_SPACE_AT', '0');
    expect(run(scn, ['unlock']).status).toBe(0);
    expect(spaceCalls(scn)).toHaveLength(2);
    expect(notifyCalls(scn)).toEqual([]);
    expect(logText(scn)).toBe('');
  });

  it('asks again after 24 hours', () => {
    const scn = makeScenario();
    seedPaired(scn);
    put(scn, 'server-state', 'unlocked\n');
    put(scn, 'space-stdout', 'ok server 50 10\n');
    expect(run(scn, ['unlock']).status).toBe(0);
    expect(spaceCalls(scn)).toHaveLength(1);
    expect(run(scn, ['unlock']).status).toBe(0);
    expect(spaceCalls(scn)).toHaveLength(1);
    const old = String(Math.floor(Date.now() / 1000) - 86400);
    setStateValue(scn, 'LAST_SPACE_AT', old);
    expect(run(scn, ['unlock']).status).toBe(0);
    expect(spaceCalls(scn)).toHaveLength(2);
    expect(Number(lastSpaceAt(scn))).toBeGreaterThan(Number(old));
    expect(run(scn, ['unlock']).status).toBe(0);
    expect(spaceCalls(scn)).toHaveLength(2);
  });

  it('asks in the second quiet pass that sees the vault unlocked', () => {
    const scn = makeScenario();
    seedPaired(scn);
    put(scn, 'status2', 'unlocked\n');
    put(scn, 'space-stdout', 'low server 4 9\n');
    const result = run(scn, ['unlock']);
    expect(result.status, result.stderr).toBe(0);
    expect(spaceCalls(scn)).toHaveLength(1);
    expect(unlockCalls(scn)).toEqual([]);
    expect(notifyCalls(scn)).toHaveLength(1);
    expect(notifyCalls(scn)[0]?.argv.join('\n')).toContain('bots: server 4 GB free, limit 9');
    expect(logText(scn).split('\n').filter((line) => line.includes('server disk low'))).toHaveLength(1);
  });

  it('never asks in a pass that sends a key', () => {
    const scn = makeScenario();
    seedPaired(scn);
    put(scn, 'space-stdout', 'low server 1 99\n');
    const result = run(scn, ['unlock']);
    expect(result.status, result.stderr).toBe(0);
    expect(unlockCalls(scn)).toHaveLength(1);
    expect(spaceCalls(scn)).toEqual([]);
    expect(notifyCalls(scn)).toHaveLength(1);
    expect(notifyCalls(scn)[0]?.argv.join('\n')).toContain('Unlocked bots');
    expect(notifyCalls(scn)[0]?.argv.join('\n')).not.toContain('server disk low');
    expect(logText(scn)).toContain('unlocked bots');
    expect(logText(scn)).not.toContain('server disk low');
  });
});
