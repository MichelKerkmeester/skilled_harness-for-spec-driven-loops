// ───────────────────────────────────────────────────────────────────
// MODULE: Cloud Jobs Tests
// ───────────────────────────────────────────────────────────────────
//
// Every case runs the real server program as a local child process in
// temp folders, with a stand-in `claude` first on PATH inside the
// server folders. No case uses the network, a real container or a real
// session. The transport seam is the only thing that differs from the
// field, and the ssh argument lists are pinned as data beside it.

import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import {
  buildAttachCommand,
  buildHostCheckCommand,
  buildRemoteCommand,
  buildSshArgs,
  cloudDangerousPath,
  cloudProjectName,
  cloudSettingsPath,
  mapSessionState,
  runCloud,
} from '../lib/cloud.js';
import { cleanupTemp, isolatedEnv, tempDir, tempRepo } from './support.js';

import type { CloudCommand, CloudIo, CloudTransport, CloudTransportRequest, CloudTransportResult } from '../lib/cloud.js';

afterEach(cleanupTemp);

const SERVER_SCRIPT = resolve(import.meta.dirname, '..', 'scripts', 'cloud-server.cjs');
const BOTS_CLI = resolve(import.meta.dirname, '..', '..', '..', '..', '..', '.skilled', 'bin', 'bots.cjs');

/**
 * A stand-in `claude` with the documented background session shapes.
 * Sessions are an append log, so two starts at once cannot lose one to
 * a read and write race. Test switches ride the environment.
 */
const FAKE_CLAUDE = String.raw`#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const home = process.env.HOME || '';
const dir = path.join(home, '.fake-claude');
fs.mkdirSync(dir, { recursive: true });
const eventsFile = path.join(dir, 'events.jsonl');
const logFile = path.join(dir, 'log.jsonl');
function append(file, obj) { fs.appendFileSync(file, JSON.stringify(obj) + '\n'); }
append(logFile, { args: process.argv.slice(2), cwd: process.cwd() });
function readEvents() {
  try { return fs.readFileSync(eventsFile, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)); } catch { return []; }
}
function sessions() {
  const map = new Map();
  for (const e of readEvents()) {
    if (e.event === 'start') {
      map.set(e.sessionId, { id: e.id, state: 'working', status: 'working', waitingFor: e.waitingFor || null, sessionId: e.sessionId, name: e.name, cwd: e.cwd, startedAt: e.startedAt, pid: 4242 });
    } else if (e.event === 'state') {
      const s = map.get(e.sessionId);
      if (s) { s.state = e.state; if (e.waitingFor !== undefined) s.waitingFor = e.waitingFor; }
    } else if (e.event === 'stop') {
      const s = [...map.values()].find((x) => x.id === e.ref || x.sessionId === e.ref);
      if (s) s.state = 'stopped';
    } else if (e.event === 'resume') {
      const s = map.get(e.sessionId);
      if (s) { s.state = 'working'; s.waitingFor = null; }
    }
  }
  return [...map.values()];
}
function nextStart() {
  const n = readEvents().filter((e) => e.event === 'start').length + 1;
  return { id: 'agent-' + n, sessionId: 'sess-' + String(n).padStart(4, '0') + '-aaaa-bbbb' };
}
const args = process.argv.slice(2);
if (args[0] === '--bg') {
  if (process.env.FAKE_CLAUDE_FAIL_START) { process.stderr.write('Error: start failed\n'); process.exit(1); }
  const dashAt = args.indexOf('--');
  const resumeAt = args.indexOf('--resume');
  if (resumeAt >= 0) {
    const resumeId = args[resumeAt + 1];
    const found = sessions().find((s) => s.sessionId === resumeId || s.id === resumeId);
    if (process.env.FAKE_CLAUDE_RESUME_COPY) {
      const next = nextStart();
      append(eventsFile, { event: 'start', id: next.id, sessionId: next.sessionId, name: found ? found.name : 'job', cwd: process.cwd(), startedAt: new Date().toISOString() });
      process.stdout.write(JSON.stringify({ id: next.id, sessionId: next.sessionId, state: 'working' }) + '\n');
    } else {
      append(eventsFile, { event: 'resume', sessionId: resumeId });
      process.stdout.write(JSON.stringify({ id: found ? found.id : 'agent-x', sessionId: resumeId, state: 'working' }) + '\n');
    }
    process.exit(0);
  }
  const nameAt = args.indexOf('--name');
  const created = nextStart();
  append(eventsFile, { event: 'start', id: created.id, sessionId: created.sessionId, name: nameAt >= 0 ? args[nameAt + 1] : 'job', cwd: process.cwd(), startedAt: new Date().toISOString() });
  process.stdout.write(JSON.stringify({ id: created.id, sessionId: created.sessionId, state: 'working' }) + '\n');
  process.exit(0);
}
if (args[0] === 'agents') { process.stdout.write(JSON.stringify(sessions()) + '\n'); process.exit(0); }
if (args[0] === 'auth') {
  let word = '';
  try { word = fs.readFileSync(path.join(home, '.claude-login'), 'utf8').trim(); } catch { word = ''; }
  if (word === 'full') { process.stdout.write(JSON.stringify({ loggedIn: true, authMethod: 'claude.ai' }) + '\n'); process.exit(0); }
  if (word === 'token') { process.stdout.write(JSON.stringify({ loggedIn: true, authMethod: 'setup-token' }) + '\n'); process.exit(0); }
  process.stderr.write('not logged in\n');
  process.exit(1);
}
if (args[0] === 'logs') {
  process.stdout.write('line one\n\x1b[31mred line\x1b[0m\nline three\n');
  process.exit(0);
}
if (args[0] === 'stop') {
  append(eventsFile, { event: 'stop', ref: args[1] });
  process.stdout.write('stopped\n');
  process.exit(0);
}
if (args[0] === 'attach') {
  if (process.env.FAKE_CLAUDE_ATTACH_FAIL) { process.stderr.write('attach failed\n'); process.exit(1); }
  process.stdout.write('attached ' + args[1] + '\n');
  process.exit(0);
}
process.stderr.write('this fake answers only the calls the cloud verbs make\n');
process.exit(1);
`;

interface CloudWorld {
  base: string;
  macRepo: string;
  macHome: string;
  serverHome: string;
  agentsRoot: string;
  vaultRoot: string;
  fakeBin: string;
  gitEnv: NodeJS.ProcessEnv;
  fakeEnv: Record<string, string>;
  calls: string[];
  transport: CloudTransport;
}

function gitOut(cwd: string, args: string[], env: NodeJS.ProcessEnv): string {
  const run = spawnSync('git', ['-C', cwd, ...args], { env, encoding: 'utf8', timeout: 60_000 });
  if (run.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${run.stderr}`);
  return String(run.stdout);
}

function gitIn(cwd: string, args: string[], env: NodeJS.ProcessEnv): void {
  execFileSync('git', ['-C', cwd, ...args], { env, stdio: 'ignore', timeout: 60_000 });
}

function localRun(world: CloudWorld, request: CloudTransportRequest): CloudTransportResult {
  const run = spawnSync(process.execPath, [SERVER_SCRIPT, request.verb, ...request.args], {
    input: request.input ?? undefined,
    env: {
      PATH: `${world.fakeBin}:${process.env.PATH ?? ''}`,
      HOME: world.serverHome,
      GIT_CONFIG_NOSYSTEM: '1',
      SKILLED_BOTS_CLOUD_AGENTS_ROOT: world.agentsRoot,
      SKILLED_BOTS_CLOUD_HOME: world.serverHome,
      SKILLED_BOTS_CLOUD_VAULT_ROOT: world.vaultRoot,
      ...world.fakeEnv,
    },
    timeout: 120_000,
    maxBuffer: 64 * 1024 * 1024,
  });
  return {
    status: run.error ? null : run.status,
    stdout: Buffer.isBuffer(run.stdout) ? run.stdout : Buffer.alloc(0),
    stderr: run.stderr ? run.stderr.toString('utf8') : '',
  };
}

function cloudWorld(stub: { login?: string; opencode?: boolean } = {}): CloudWorld {
  const base = tempDir('bots-cloud-world-');
  const macRepo = tempRepo();
  const macHome = tempDir('bots-cloud-mac-home-');
  const serverHome = join(base, 'home');
  const agentsRoot = join(base, 'srv', 'agents');
  const vaultRoot = join(base, 'srv', 'bots-vault');
  const fakeBin = join(base, 'bin');
  mkdirSync(serverHome, { recursive: true });
  mkdirSync(agentsRoot, { recursive: true });
  mkdirSync(vaultRoot, { recursive: true });
  mkdirSync(fakeBin, { recursive: true });
  writeFileSync(join(agentsRoot, '.container-running'), 'running\n');
  const fakePath = join(fakeBin, 'claude');
  writeFileSync(fakePath, FAKE_CLAUDE);
  chmodSync(fakePath, 0o755);
  const login = stub.login ?? 'full';
  if (login !== 'off') writeFileSync(join(serverHome, '.claude-login'), `${login}\n`);
  if (stub.opencode === true) {
    mkdirSync(join(serverHome, '.local', 'share', 'opencode'), { recursive: true });
    writeFileSync(join(serverHome, '.local', 'share', 'opencode', 'auth.json'), '{}\n');
  }
  const gitEnv = isolatedEnv();
  gitIn(macRepo, ['config', 'user.name', 'Test Op'], gitEnv);
  gitIn(macRepo, ['config', 'user.email', 'test@example.com'], gitEnv);
  writeFileSync(join(macRepo, 'README.md'), 'one\n');
  gitIn(macRepo, ['add', '.'], gitEnv);
  gitIn(macRepo, ['commit', '-q', '-m', 'one'], gitEnv);
  const world: CloudWorld = {
    base,
    macRepo,
    macHome,
    serverHome,
    agentsRoot,
    vaultRoot,
    fakeBin,
    gitEnv,
    fakeEnv: {},
    calls: [],
    transport: async () => ({ status: 9, stdout: Buffer.alloc(0), stderr: 'unset transport' }),
  };
  world.transport = async (request) => {
    world.calls.push(request.verb);
    return localRun(world, request);
  };
  return world;
}

interface RunResult {
  code: number;
  stdout: string;
  stderr: string;
  out: string[];
  err: string[];
}

async function run(
  world: CloudWorld,
  command: Partial<CloudCommand> & { action: string },
  extra: { options?: Record<string, string | true>; io?: Partial<CloudIo>; runOptions?: Parameters<typeof runCloud>[2] } = {},
): Promise<RunResult> {
  const out: string[] = [];
  const err: string[] = [];
  const io: CloudIo = {
    out: (line) => out.push(line),
    err: (line) => err.push(line),
    stdinTty: extra.io?.stdinTty ?? false,
    stdoutTty: extra.io?.stdoutTty ?? false,
  };
  const code = await runCloud(
    { target: undefined, ...command, options: extra.options ?? command.options ?? {} },
    io,
    {
      env: world.gitEnv,
      homeDir: world.macHome,
      transport: world.transport,
      agentsRoot: world.agentsRoot,
      serverHome: world.serverHome,
      checkoutRoot: world.macRepo,
      ...extra.runOptions,
    },
  );
  return { code, stdout: out.join('\n'), stderr: err.join('\n'), out, err };
}

function jobFolderOf(world: CloudWorld, job: string): string {
  return join(world.agentsRoot, 'jobs', job);
}

function recordOf(world: CloudWorld, job: string): Record<string, unknown> {
  return JSON.parse(readFileSync(join(world.agentsRoot, 'records', `${job}.json`), 'utf8')) as Record<string, unknown>;
}

function fakeLog(world: CloudWorld): Array<{ args: string[]; cwd: string }> {
  const file = join(world.serverHome, '.fake-claude', 'log.jsonl');
  if (!existsSync(file)) return [];
  return readFileSync(file, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line) as { args: string[]; cwd: string });
}

function fakeEvents(world: CloudWorld): Array<Record<string, unknown>> {
  const file = join(world.serverHome, '.fake-claude', 'events.jsonl');
  if (!existsSync(file)) return [];
  return readFileSync(file, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line) as Record<string, unknown>);
}

function appendFakeEvent(world: CloudWorld, event: Record<string, unknown>): void {
  const dir = join(world.serverHome, '.fake-claude');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'events.jsonl'), `${JSON.stringify(event)}\n`, { flag: 'a' });
}

function setFakeState(world: CloudWorld, job: string, state: string, waitingFor?: string): void {
  const start = fakeEvents(world).find((event) => event.event === 'start' && event.name === job);
  if (start === undefined) throw new Error(`no fake session for ${job}`);
  appendFakeEvent(world, { event: 'state', sessionId: start.sessionId, state, ...(waitingFor !== undefined ? { waitingFor } : {}) });
}

function serverGitEnv(world: CloudWorld): NodeJS.ProcessEnv {
  return { ...world.gitEnv, HOME: world.serverHome };
}

/** Commits files inside the server copy of one job and returns the new tip. */
function commitInCopy(world: CloudWorld, job: string, files: Record<string, string>, message: string): string {
  const folder = jobFolderOf(world, job);
  for (const [name, content] of Object.entries(files)) {
    const file = join(folder, name);
    mkdirSync(join(file, '..'), { recursive: true });
    writeFileSync(file, content);
  }
  gitIn(folder, ['add', '.'], serverGitEnv(world));
  gitIn(folder, ['commit', '-q', '-m', message], serverGitEnv(world));
  return gitOut(folder, ['rev-parse', 'HEAD'], serverGitEnv(world)).trim();
}

async function storedWorld(stub: { login?: string; opencode?: boolean } = {}): Promise<{ world: CloudWorld; keyFile: string }> {
  const world = cloudWorld(stub);
  const keyFile = join(world.base, 'id_test');
  writeFileSync(keyFile, 'fake key\n');
  const setup = await run(world, { action: 'setup', options: { server: 'operator@server.example', key: keyFile } });
  expect(setup.code, setup.stdout + setup.stderr).toBe(stub.login === 'off' ? 1 : 0);
  return { world, keyFile };
}

describe('the ssh line as data', () => {
  it('pins the connection options with and without a key', () => {
    expect(buildSshArgs({ target: 'user@host.example', keyPath: null }, 'remote cmd')).toEqual([
      '-F', '/dev/null',
      '-o', 'BatchMode=yes',
      '-o', 'StrictHostKeyChecking=yes',
      '-o', 'ForwardAgent=no',
      '-o', 'ForwardX11=no',
      '-o', 'ConnectTimeout=10',
      '-o', 'ServerAliveInterval=5',
      '-o', 'ServerAliveCountMax=3',
      'user@host.example',
      'remote cmd',
    ]);
    expect(buildSshArgs({ target: 'user@host.example', keyPath: '/tmp/key' }, 'remote cmd')).toEqual([
      '-F', '/dev/null',
      '-i', '/tmp/key',
      '-o', 'IdentitiesOnly=yes',
      '-o', 'BatchMode=yes',
      '-o', 'StrictHostKeyChecking=yes',
      '-o', 'ForwardAgent=no',
      '-o', 'ForwardX11=no',
      '-o', 'ConnectTimeout=10',
      '-o', 'ServerAliveInterval=5',
      '-o', 'ServerAliveCountMax=3',
      'user@host.example',
      'remote cmd',
    ]);
  });

  it('quotes the program text and puts commands on a terminal only for attach', () => {
    const source = "a'b\nc $(rm -rf x)";
    const remote = buildRemoteCommand(source, 'start', ['job-1', '42']);
    expect(remote).toBe(`docker exec -i -w /srv/agents skilled-bots-agents-1 node -e 'a'\\''b\nc $(rm -rf x)' start job-1 42`);
    const attachArgs = buildSshArgs({ target: 'user@host.example', keyPath: null }, buildAttachCommand('sess-0001'), { tty: true });
    expect(attachArgs).toContain('-t');
    expect(attachArgs[attachArgs.length - 1]).toBe('docker exec -it -w /srv/agents skilled-bots-agents-1 claude attach sess-0001');
    expect(buildHostCheckCommand('skilled-bots-agents-1')).toContain('/srv/bots-vault');
    expect(() => buildRemoteCommand('x', 'start', ['has space'])).toThrow();
    expect(() => buildRemoteCommand('x', 'start', ['semi;colon'])).toThrow();
  });
});

describe('pure cloud rules', () => {
  it('names the project from the main checkout path alone', () => {
    const a = cloudProjectName('/tmp/checkout/app');
    const b = cloudProjectName('/tmp/other/app');
    expect(a).toMatch(/^app-[0-9a-f]{8}$/);
    expect(b).toMatch(/^app-[0-9a-f]{8}$/);
    expect(a).not.toBe(b);
    expect(cloudProjectName('/tmp/checkout/app')).toBe(a);
  });

  it('names each file that can act on the Mac and spares plain code', () => {
    for (const bad of ['AGENTS.md', 'docs/CLAUDE.md', '.claude/settings.json', 'x/.codex/y', '.opencode/a', '.pi/b', '.vibe/c', '.githooks/pre-commit', '.github/workflows/ci.yml', '.mcp.json', 'sub/package.json', 'src/hooks/run.ts']) {
      expect(cloudDangerousPath(bad), bad).toBe(true);
    }
    for (const ok of ['src/index.ts', 'README.md', 'docs/guide.md']) {
      expect(cloudDangerousPath(ok), ok).toBe(false);
    }
  });

  it('reads a finished session before the container start as stopped', () => {
    expect(mapSessionState('failed', '2026-01-01T00:00:00.000Z', '2026-01-02T00:00:00.000Z')).toBe('stopped');
    expect(mapSessionState('failed', '2026-01-03T00:00:00.000Z', '2026-01-02T00:00:00.000Z')).toBe('failed');
    expect(mapSessionState('blocked', '2026-01-01T00:00:00.000Z', '2026-01-02T00:00:00.000Z')).toBe('asks');
    expect(mapSessionState('done', null, null)).toBe('finished');
  });
});

describe('cloud setup', () => {
  it('refuses a check with no stored server and changes nothing', async () => {
    const world = cloudWorld();
    const result = await run(world, { action: 'setup', options: { check: true } });
    expect(result.code).toBe(1);
    expect(result.stdout).toContain('missing settings');
    expect(result.stdout).toContain('--server');
    expect(existsSync(cloudSettingsPath(world.macHome))).toBe(false);
  });

  it('stores owner-only settings and warns only about the missing OpenCode login', async () => {
    const { world } = await storedWorld();
    const settings = cloudSettingsPath(world.macHome);
    expect(statSync(settings).mode & 0o777).toBe(0o600);
    expect(statSync(join(world.macHome, '.local', 'share', 'bots-cloud')).mode & 0o777).toBe(0o700);
    const parsed = JSON.parse(readFileSync(settings, 'utf8')) as Record<string, unknown>;
    expect(parsed.target).toBe('operator@server.example');
    const check = await run(world, { action: 'setup', options: { check: true } });
    expect(check.code).toBe(0);
    expect(check.stdout).toContain('ok connection');
    expect(check.stdout).toContain('ok vault');
    expect(check.stdout).toContain('ok container');
    expect(check.stdout).toContain('ok Claude login');
    expect(check.stdout).toContain('warning OpenCode Go login');
  });

  it('names the missing Claude login with its next step', async () => {
    const world = cloudWorld({ login: 'off' });
    const keyFile = join(world.base, 'id_test');
    writeFileSync(keyFile, 'fake key\n');
    const result = await run(world, { action: 'setup', options: { server: 'operator@server.example', key: keyFile } });
    expect(result.code).toBe(1);
    expect(result.stdout).toContain('missing Claude login');
    expect(result.stdout).toContain('setup --check');
  });

  it('names the unlock step for a locked vault in setup and in a job verb', async () => {
    const { world } = await storedWorld();
    renameSync(join(world.agentsRoot, '.container-running'), join(world.agentsRoot, '.container-running.off'));
    const lockedTransport: CloudTransport = async (request) => {
      if (request.verb === 'hostcheck') return localRun(world, request);
      return { status: 1, stdout: Buffer.alloc(0), stderr: 'container is not running' };
    };
    const setup = await run(world, { action: 'setup', options: { check: true } }, { runOptions: { transport: lockedTransport } });
    expect(setup.code).toBe(1);
    expect(setup.stdout).toContain('vault');
    expect(setup.stdout).toContain('mac-unlock.sh unlock');
    const list = await run(world, { action: 'list' }, { runOptions: { transport: lockedTransport } });
    expect(list.code).toBe(1);
    expect(list.stderr).toContain('mac-unlock.sh unlock');
    renameSync(join(world.agentsRoot, '.container-running.off'), join(world.agentsRoot, '.container-running'));
  });

  it('names the address it tried when the server cannot be reached', async () => {
    const { world } = await storedWorld();
    const downTransport: CloudTransport = async (request) => {
      if (request.verb === 'hostcheck') {
        return { status: 0, stdout: Buffer.from('{"vaultPresent":false,"containerRunning":false}\n'), stderr: '' };
      }
      return { status: null, stdout: Buffer.alloc(0), stderr: 'ssh: connect to host: Connection timed out' };
    };
    const result = await run(world, { action: 'setup', options: { check: true } }, { runOptions: { transport: downTransport } });
    expect(result.code).toBe(1);
    expect(result.stdout).toContain('missing connection');
    expect(result.stdout).toContain('operator@server.example');
  });
});

describe('cloud start', () => {
  it('starts a job with quotes, line breaks and a command lookalike as plain text', async () => {
    const { world } = await storedWorld();
    const marker = join(world.serverHome, 'pwned');
    const task = `Fix the "parser" now.\nSecond line $(touch ${marker}) and 'single' quotes.`;
    const result = await run(world, { action: 'start', target: undefined, options: { name: 'demo-1' } }, { runOptions: { input: task } });
    expect(result.code, result.stdout + result.stderr).toBe(0);
    expect(result.stdout).toContain('started demo-1');
    expect(existsSync(marker)).toBe(false);
    const folder = jobFolderOf(world, 'demo-1');
    expect(existsSync(folder)).toBe(true);
    const starts = fakeLog(world).filter((entry) => entry.args[0] === '--bg');
    expect(starts).toHaveLength(1);
    const promptAt = (starts[0]?.args ?? []).indexOf('--');
    expect(starts[0]?.args.slice(promptAt + 1)).toEqual([task]);
    expect(starts[0]?.cwd).toBe(folder);
    const trust = JSON.parse(readFileSync(join(world.serverHome, '.claude.json'), 'utf8')) as { projects: Record<string, { hasTrustDialogAccepted?: boolean }> };
    expect(trust.projects[folder]?.hasTrustDialogAccepted).toBe(true);
    expect(recordOf(world, 'demo-1').sessionId).toBeTruthy();
    const project = cloudProjectName(realpathSync(world.macRepo));
    expect(existsSync(join(world.agentsRoot, 'repos', `${project}.git`))).toBe(true);
  });

  it('protects a task that starts with a dash', async () => {
    const { world } = await storedWorld();
    const result = await run(world, { action: 'start', options: { name: 'dash-job' } }, { runOptions: { input: '- fix the lint warnings' } });
    expect(result.code, result.stdout + result.stderr).toBe(0);
    const start = fakeLog(world).find((entry) => entry.args[0] === '--bg');
    const dashAt = (start?.args ?? []).indexOf('--');
    expect(start?.args.slice(dashAt + 1)).toEqual(['- fix the lint warnings']);
  });

  it('refuses an empty task, the reserved name and a bad name before sending', async () => {
    const { world } = await storedWorld();
    world.calls.length = 0;
    const empty = await run(world, { action: 'start', options: { name: 'empty-job' } }, { runOptions: { input: '' } });
    expect(empty.code).toBe(2);
    expect(empty.stderr).toContain('needs a task');
    expect(world.calls).not.toContain('start');
    const reserved = await run(world, { action: 'start', options: { name: 'app' } }, { runOptions: { input: 'work' } });
    expect(reserved.code).toBe(2);
    expect(reserved.stderr).toContain('bots cloud app on');
    const bad = await run(world, { action: 'start', options: { name: '../evil' } }, { runOptions: { input: 'work' } });
    expect(bad.code).toBe(2);
    expect(bad.stderr).toContain('not valid');
  });

  it('reads the task from a file and makes a readable unique name without one', async () => {
    const { world } = await storedWorld();
    const taskFile = join(world.base, 'task.txt');
    writeFileSync(taskFile, 'work from a file\n');
    const fromFile = await run(world, { action: 'start', options: { file: taskFile } });
    expect(fromFile.code, fromFile.stdout + fromFile.stderr).toBe(0);
    expect(fromFile.stdout).toMatch(/started [a-z0-9][a-z0-9-]*-[0-9a-f]{6}/);
    const start = fakeLog(world).find((entry) => entry.args[0] === '--bg');
    expect(start?.args[start.args.length - 1]).toBe('work from a file\n');
  });

  it('says uncommitted changes do not go along', async () => {
    const { world } = await storedWorld();
    writeFileSync(join(world.macRepo, 'README.md'), 'changed but not committed\n');
    const result = await run(world, { action: 'start', options: { name: 'dirty-start' } }, { runOptions: { input: 'work' } });
    expect(result.code, result.stdout + result.stderr).toBe(0);
    expect(result.stdout).toContain('do not go along');
  });

  it('refuses a second start with the same name and starts two at once', async () => {
    const { world } = await storedWorld();
    const first = await run(world, { action: 'start', options: { name: 'same-job' } }, { runOptions: { input: 'one' } });
    expect(first.code).toBe(0);
    const second = await run(world, { action: 'start', options: { name: 'same-job' } }, { runOptions: { input: 'two' } });
    expect(second.code).toBe(2);
    expect(second.stderr).toContain('already exists');
    const [a, b] = await Promise.all([
      run(world, { action: 'start', options: { name: 'pair-a' } }, { runOptions: { input: 'alpha' } }),
      run(world, { action: 'start', options: { name: 'pair-b' } }, { runOptions: { input: 'beta' } }),
    ]);
    expect([a.code, b.code]).toEqual([0, 0]);
    expect(existsSync(jobFolderOf(world, 'pair-a'))).toBe(true);
    expect(existsSync(jobFolderOf(world, 'pair-b'))).toBe(true);
  });

  it('delivers a task over 200 KB whole through a file argument', async () => {
    const { world } = await storedWorld();
    const task = 'x'.repeat(201 * 1024);
    const result = await run(world, { action: 'start', options: { name: 'big-task' } }, { runOptions: { input: Buffer.from(task) } });
    expect(result.code, result.stdout + result.stderr).toBe(0);
    const start = fakeLog(world).find((entry) => entry.args[0] === '--bg');
    const prompt = start?.args[start.args.length - 1] ?? '';
    expect(prompt.startsWith('@')).toBe(true);
    expect(readFileSync(prompt.slice(1), 'utf8')).toBe(task);
  });

  it('uses one project from a linked worktree and the main checkout', async () => {
    const { world } = await storedWorld();
    const worktree = join(world.base, 'linked');
    gitIn(world.macRepo, ['worktree', 'add', '-q', '-b', 'linked-branch', worktree], world.gitEnv);
    const fromWorktree = await run(world, { action: 'start', options: { name: 'wt-job' } }, { runOptions: { input: 'work', checkoutRoot: worktree } });
    expect(fromWorktree.code, fromWorktree.stdout + fromWorktree.stderr).toBe(0);
    const fromMain = await run(world, { action: 'start', options: { name: 'main-job' } }, { runOptions: { input: 'work' } });
    expect(fromMain.code, fromMain.stdout + fromMain.stderr).toBe(0);
    const repos = (await import('node:fs')).readdirSync(join(world.agentsRoot, 'repos')).filter((name) => name.endsWith('.git'));
    expect(repos).toHaveLength(1);
  });

  it('refuses below the free space floor and starts no job', async () => {
    const { world } = await storedWorld();
    world.calls.length = 0;
    const result = await run(world, { action: 'start', options: { name: 'no-space' } }, { runOptions: { input: 'work', freeBytesAt: () => 0 } });
    expect(result.code).toBe(1);
    expect(result.stderr).toContain('free space');
    expect(world.calls).not.toContain('push');
    expect(existsSync(jobFolderOf(world, 'no-space'))).toBe(false);
  });

  it('the server refuses a task whose byte count does not match the announcement', async () => {
    const { world } = await storedWorld();
    const started = await run(world, { action: 'start', options: { name: 'frame-job' } }, { runOptions: { input: 'work' } });
    expect(started.code).toBe(0);
    const project = cloudProjectName(realpathSync(world.macRepo));
    const head = gitOut(world.macRepo, ['rev-parse', 'HEAD'], world.gitEnv).trim();
    const framed = Buffer.concat([Buffer.from('{"gitName":"T","gitMail":"t@example.com"}\n'), Buffer.from('short')]);
    const direct = spawnSync(process.execPath, [SERVER_SCRIPT, 'start', project, 'direct-job', head, '999', '1'], {
      input: framed,
      env: {
        PATH: `${world.fakeBin}:${process.env.PATH ?? ''}`,
        HOME: world.serverHome,
        SKILLED_BOTS_CLOUD_AGENTS_ROOT: world.agentsRoot,
        SKILLED_BOTS_CLOUD_HOME: world.serverHome,
      },
      encoding: 'utf8',
    });
    expect(direct.status).not.toBe(0);
    expect(existsSync(jobFolderOf(world, 'direct-job'))).toBe(false);
  });
});

describe('cloud list and show', () => {
  it('lists working rows, marks unfetched work and answers in json', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    commitInCopy(world, 'demo-1', { 'new.txt': 'new\n' }, 'server work');
    const text = await run(world, { action: 'list' });
    expect(text.code).toBe(0);
    expect(text.stdout).toContain('demo-1 working');
    expect(text.stdout).toContain('unfetched');
    const jsonRun = await run(world, { action: 'list', options: { json: true } });
    expect(jsonRun.code).toBe(0);
    const parsed = JSON.parse(jsonRun.stdout) as { jobs: Array<{ job: string; state: string; hasUnfetchedWork: boolean }> };
    expect(parsed.jobs[0]).toMatchObject({ job: 'demo-1', state: 'working', hasUnfetchedWork: true });
  });

  it('shows the waiting question, commits, dirty files and clean log lines', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    commitInCopy(world, 'demo-1', { 'a.txt': 'a\n' }, 'add a');
    writeFileSync(join(jobFolderOf(world, 'demo-1'), 'a.txt'), 'dirty\n');
    setFakeState(world, 'demo-1', 'blocked', 'permission to run a command');
    const listed = await run(world, { action: 'list' });
    expect(listed.stdout).toContain('demo-1 asks');
    const shown = await run(world, { action: 'show', target: 'demo-1' });
    expect(shown.code, shown.stdout + shown.stderr).toBe(0);
    expect(shown.stdout).toContain('waiting permission to run a command');
    expect(shown.stdout).toContain('add a');
    expect(shown.stdout).toContain('a.txt');
    expect(shown.stdout).toContain('red line');
    expect(shown.stdout).not.toContain('\u001b');
  });

  it('reads a job touched before a container restart as stopped', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    setFakeState(world, 'demo-1', 'failed');
    writeFileSync(join(world.agentsRoot, '.container-started-at'), `${new Date(Date.now() + 3600_000).toISOString()}\n`);
    const listed = await run(world, { action: 'list' });
    expect(listed.stdout).toContain('demo-1 stopped');
  });

  it('does not crash on a session without a record', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    appendFakeEvent(world, { event: 'start', id: 'agent-ghost', sessionId: 'sess-ghost', name: 'ghost-job', cwd: '/srv/agents/jobs/ghost-job', startedAt: new Date().toISOString() });
    const listed = await run(world, { action: 'list' });
    expect(listed.code).toBe(0);
    expect(listed.stdout).toContain('ghost-job');
    expect(listed.stdout).toContain('demo-1');
  });

  it('ignores a path trick in a server answer and refuses one on the command line', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    const tricky: CloudTransport = async (request) => {
      const result = localRun(world, request);
      if (request.verb !== 'listdata' || result.status !== 0) return result;
      const data = JSON.parse(result.stdout.toString('utf8')) as Record<string, unknown>;
      const records = data.records as Array<Record<string, unknown>>;
      records.push({ job: '../../evil', project: 'x-12345678', baseCommit: null, sessionId: null, startedAt: null,lastActivityAt: null, taskTitle: '', tipCommit: null, dirtyFiles: [], branches: [] });
      const sessions = data.sessions as Array<Record<string, unknown>>;
      sessions.push({ id: 'a1', state: 'working', sessionId: 'sess-evil', name: '../../evil2', startedAt: null });
      return { ...result, stdout: Buffer.from(JSON.stringify(data)) };
    };
    const listed = await run(world, { action: 'list' }, { runOptions: { transport: tricky } });
    expect(listed.code).toBe(0);
    expect(listed.stdout).not.toContain('evil');
    world.calls.length = 0;
    const shown = await run(world, { action: 'show', target: '../../etc/passwd' });
    expect(shown.code).toBe(2);
    expect(world.calls).not.toContain('showdata');
  });
});

describe('cloud tell, open and stop', () => {
  it('refuses tell while working and names open', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    const told = await run(world, { action: 'tell', target: 'demo-1' }, { runOptions: { input: 'more' } });
    expect(told.code).toBe(2);
    expect(told.stderr).toContain('bots cloud open demo-1');
  });

  it('continues a finished session and stays on its full id', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    setFakeState(world, 'demo-1', 'done');
    const before = String(recordOf(world, 'demo-1').sessionId);
    const told = await run(world, { action: 'tell', target: 'demo-1' }, { runOptions: { input: 'follow up please' } });
    expect(told.code, told.stdout + told.stderr).toBe(0);
    expect(String(recordOf(world, 'demo-1').sessionId)).toBe(before);
    const resumes = fakeLog(world).filter((entry) => entry.args.includes('--resume'));
    expect(resumes).toHaveLength(1);
    expect(resumes[0]?.args).toContain(before);
    expect(resumes[0]?.args[resumes[0].args.length - 1]).toBe('follow up please');
  });

  it('stores the new id when a resume starts a copy', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    setFakeState(world, 'demo-1', 'done');
    const before = String(recordOf(world, 'demo-1').sessionId);
    world.fakeEnv.FAKE_CLAUDE_RESUME_COPY = '1';
    const told = await run(world, { action: 'tell', target: 'demo-1' }, { runOptions: { input: 'again' } });
    expect(told.code, told.stdout + told.stderr).toBe(0);
    expect(String(recordOf(world, 'demo-1').sessionId)).not.toBe(before);
  });

  it('opens only on a terminal and attaches there', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    const noTty = await run(world, { action: 'open', target: 'demo-1' });
    expect(noTty.code).toBe(2);
    expect(noTty.stderr).toContain('needs a terminal');
    const tty = await run(world, { action: 'open', target: 'demo-1' }, { io: { stdinTty: true, stdoutTty: true } });
    expect(tty.code, tty.stdout + tty.stderr).toBe(0);
    expect(tty.stdout).toContain('attached sess-');
  });

  it('stops the session and the list then reads stopped', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    const stopped = await run(world, { action: 'stop', target: 'demo-1' });
    expect(stopped.code).toBe(0);
    expect(stopped.stdout).toContain('stopped demo-1');
    const listed = await run(world, { action: 'list' });
    expect(listed.stdout).toContain('demo-1 stopped');
  });
});

describe('cloud fetch', () => {
  it('fetches only a ref, names acting files and other branches', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    const folder = jobFolderOf(world, 'demo-1');
    gitIn(folder, ['checkout', '-q', '-b', 'side-work'], serverGitEnv(world));
    commitInCopy(world, 'demo-1', { 'side.txt': 'side\n' }, 'side work');
    gitIn(folder, ['checkout', '-q', 'cloud/demo-1'], serverGitEnv(world));
    const tip = commitInCopy(world, 'demo-1', {
      'normal.txt': 'plain\n',
      'AGENTS.md': '# rules\n',
      '.claude/settings.json': '{}\n',
      'package.json': '{"scripts":{}}\n',
    }, 'server work');
    const headBefore = gitOut(world.macRepo, ['rev-parse', 'HEAD'], world.gitEnv).trim();
    const fetched = await run(world, { action: 'fetch', target: 'demo-1' });
    expect(fetched.code, fetched.stdout + fetched.stderr).toBe(0);
    expect(fetched.stdout).toContain('refs/cloud/demo-1');
    expect(fetched.stdout).toContain('AGENTS.md');
    expect(fetched.stdout).toContain('.claude/settings.json');
    expect(fetched.stdout).toContain('package.json');
    expect(fetched.stdout).not.toContain('warning: normal.txt');
    expect(fetched.stdout).toContain('side-work');
    expect(gitOut(world.macRepo, ['rev-parse', 'refs/cloud/demo-1'], world.gitEnv).trim()).toBe(tip);
    expect(gitOut(world.macRepo, ['rev-parse', 'HEAD'], world.gitEnv).trim()).toBe(headBefore);
    expect(gitOut(world.macRepo, ['branch', '--format=%(refname:short)'], world.gitEnv)).not.toContain('demo-1');
    expect(existsSync(join(world.macRepo, 'AGENTS.md'))).toBe(false);
  });

  it('says nothing to fetch and names uncommitted server files', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    writeFileSync(join(jobFolderOf(world, 'demo-1'), 'README.md'), 'uncommitted on server\n');
    const fetched = await run(world, { action: 'fetch', target: 'demo-1' });
    expect(fetched.code).toBe(0);
    expect(fetched.stdout).toContain('nothing to fetch');
    expect(fetched.stdout).toContain('README.md');
  });

  it('writes no ref for a cut package and a second try works', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    const tip = commitInCopy(world, 'demo-1', { 'new.txt': 'new\n' }, 'server work');
    const cutting: CloudTransport = async (request) => {
      const result = localRun(world, request);
      if (request.verb !== 'fetchpack' || result.status !== 0) return result;
      return { ...result, stdout: result.stdout.subarray(0, Math.floor(result.stdout.length / 2)) };
    };
    const cut = await run(world, { action: 'fetch', target: 'demo-1' }, { runOptions: { transport: cutting } });
    expect(cut.code).toBe(1);
    expect(cut.stderr).toContain('did not check out');
    const probe = spawnSync('git', ['-C', world.macRepo, 'rev-parse', '--verify', 'refs/cloud/demo-1'], { env: world.gitEnv, encoding: 'utf8' });
    expect(probe.status).not.toBe(0);
    const again = await run(world, { action: 'fetch', target: 'demo-1' });
    expect(again.code, again.stdout + again.stderr).toBe(0);
    expect(gitOut(world.macRepo, ['rev-parse', 'refs/cloud/demo-1'], world.gitEnv).trim()).toBe(tip);
  });
});

describe('cloud remove', () => {
  it('removes a fetched job with its branch, record and trust entry', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    commitInCopy(world, 'demo-1', { 'new.txt': 'new\n' }, 'server work');
    await run(world, { action: 'fetch', target: 'demo-1' });
    const removed = await run(world, { action: 'remove', target: 'demo-1' });
    expect(removed.code, removed.stdout + removed.stderr).toBe(0);
    expect(existsSync(jobFolderOf(world, 'demo-1'))).toBe(false);
    expect(existsSync(join(world.agentsRoot, 'records', 'demo-1.json'))).toBe(false);
    const project = cloudProjectName(realpathSync(world.macRepo));
    const bare = join(world.agentsRoot, 'repos', `${project}.git`);
    const probe = spawnSync('git', ['-C', bare, 'rev-parse', '--verify', 'refs/heads/cloud/demo-1'], { env: world.gitEnv, encoding: 'utf8' });
    expect(probe.status).not.toBe(0);
    const trust = JSON.parse(readFileSync(join(world.serverHome, '.claude.json'), 'utf8')) as { projects: Record<string, unknown> };
    expect(trust.projects[jobFolderOf(world, 'demo-1')]).toBeUndefined();
  });

  it('keeps a job with unfetched commits until the operator says yes', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    commitInCopy(world, 'demo-1', { 'new.txt': 'new\n' }, 'server work');
    const refused = await run(world, { action: 'remove', target: 'demo-1' });
    expect(refused.code).toBe(2);
    expect(refused.stderr).toContain('would lose');
    expect(refused.stderr).toContain('cloud/demo-1');
    expect(existsSync(jobFolderOf(world, 'demo-1'))).toBe(true);
    const typed = await run(world, { action: 'remove', target: 'demo-1' }, { runOptions: { confirm: async () => true } });
    expect(typed.code, typed.stdout + typed.stderr).toBe(0);
    expect(existsSync(jobFolderOf(world, 'demo-1'))).toBe(false);
  });

  it('names uncommitted server files as lost work', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    writeFileSync(join(jobFolderOf(world, 'demo-1'), 'README.md'), 'dirty on server\n');
    const refused = await run(world, { action: 'remove', target: 'demo-1' });
    expect(refused.code).toBe(2);
    expect(refused.stderr).toContain('uncommitted file README.md');
    expect(existsSync(jobFolderOf(world, 'demo-1'))).toBe(true);
  });

  it('removes nothing when the job moves between the question and the removal', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    const racing: CloudTransport = async (request) => {
      if (request.verb === 'remove') commitInCopy(world, 'demo-1', { 'race.txt': 'race\n' }, 'moved on');
      return localRun(world, request);
    };
    const removed = await run(world, { action: 'remove', target: 'demo-1', options: { yes: true } }, { runOptions: { transport: racing } });
    expect(removed.code).toBe(2);
    expect(removed.stderr).toContain('changed on the server');
    expect(existsSync(jobFolderOf(world, 'demo-1'))).toBe(true);
  });

  it('never deletes through a linked job folder', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    const outside = join(world.base, 'outside');
    mkdirSync(outside, { recursive: true });
    writeFileSync(join(outside, 'keep.txt'), 'keep\n');
    renameSync(jobFolderOf(world, 'demo-1'), join(world.base, 'moved-folder'));
    symlinkSync(outside, jobFolderOf(world, 'demo-1'), 'dir');
    expect(lstatSync(jobFolderOf(world, 'demo-1')).isSymbolicLink()).toBe(true);
    const removed = await run(world, { action: 'remove', target: 'demo-1', options: { yes: true } });
    expect(removed.code).not.toBe(0);
    expect(readFileSync(join(outside, 'keep.txt'), 'utf8')).toBe('keep\n');
  });
});

describe('cloud app', () => {
  it('refuses on without a full login', async () => {
    const { world } = await storedWorld({ login: 'token' });
    const on = await run(world, { action: 'app', target: 'on' });
    expect(on.code).toBe(1);
    expect(on.stderr).toContain('not a full login');
    expect(existsSync(join(world.agentsRoot, 'app-on'))).toBe(false);
  });

  it('turns on once with the warning, reports status and turns off', async () => {
    const { world } = await storedWorld();
    const before = await run(world, { action: 'app', target: 'status' });
    expect(before.stdout).toContain('app off');
    const on = await run(world, { action: 'app', target: 'on' });
    expect(on.code, on.stdout + on.stderr).toBe(0);
    expect(on.stdout).toContain('servers of Anthropic');
    expect(on.stdout).toContain('whoever holds the Claude account can start work on this server');
    expect(existsSync(join(world.agentsRoot, 'app-on'))).toBe(true);
    expect(existsSync(jobFolderOf(world, 'app'))).toBe(true);
    expect(recordOf(world, 'app').sessionId).toBeNull();
    writeFileSync(join(world.agentsRoot, '.app-process-running'), 'running\n');
    writeFileSync(join(world.agentsRoot, 'app.log'), 'remote-control ready\nsecond line\n');
    const status = await run(world, { action: 'app', target: 'status' });
    expect(status.stdout).toContain('app on');
    expect(status.stdout).toContain('process running');
    expect(status.stdout).toContain('remote-control ready');
    const off = await run(world, { action: 'app', target: 'off' });
    expect(off.code).toBe(0);
    expect(off.stdout).toContain('app off');
    expect(existsSync(join(world.agentsRoot, 'app-on'))).toBe(false);
    expect(existsSync(jobFolderOf(world, 'app'))).toBe(true);
  });
});

describe('the cloud verb in the CLI', () => {
  const cli = createRequire(import.meta.url)(BOTS_CLI) as {
    parseArgs: (argv: string[]) => Record<string, unknown> & { error?: string };
    cloudBarRefusal: (argv: string[], env: NodeJS.ProcessEnv) => string | null;
  };

  it('checks options per sub verb', () => {
    expect(cli.parseArgs(['cloud', 'start', '--name', 'x', '--file', 'f'])).toMatchObject({ verb: 'cloud', args: ['start'], options: { name: 'x', file: 'f' } });
    expect(cli.parseArgs(['cloud', 'start', '--server', 'u@h'])).toEqual({ error: 'cloud start takes no --server' });
    expect(cli.parseArgs(['cloud', 'list', '--name', 'x'])).toEqual({ error: 'cloud list takes no --name' });
    expect(cli.parseArgs(['cloud', 'show', 'a', 'b'])).toEqual({ error: 'unexpected argument: b' });
    expect(cli.parseArgs(['cloud', 'app', 'bogus'])).toEqual({ error: 'cloud app takes on, off, status' });
    expect(cli.parseArgs(['cloud', 'bogus'])).toEqual({ error: 'cloud needs setup, start, list, show, tell, open, stop, fetch, remove, app' });
    expect(cli.parseArgs(['cloud'])).toEqual({ error: 'cloud needs setup, start, list, show, tell, open, stop, fetch, remove, app' });
    expect(cli.parseArgs(['cloud', 'remove', 'job-1', '--yes'])).toMatchObject({ verb: 'cloud', id: 'job-1', args: ['remove'] });
    expect(cli.parseArgs(['cloud', 'list', '--bogus'])).toEqual({ error: 'unknown option: --bogus' });
  });

  it('refuses every form inside a bot run before the parser', () => {
    const inside = { SKILLED_BOT_RUN_ID: 'run-1' };
    expect(cli.cloudBarRefusal(['cloud', 'list'], inside)).toContain('child-write-refused');
    expect(cli.cloudBarRefusal(['cloud', 'bogus', '--weird'], inside)).toContain('child-write-refused');
    expect(cli.cloudBarRefusal(['cloud', 'setup', '--server', 'u@h'], { AI_SESSION_CHILD: '1' })).toContain('child-write-refused');
    expect(cli.cloudBarRefusal(['cloud', 'list'], {})).toBeNull();
    expect(cli.cloudBarRefusal(['list'], inside)).toBeNull();
  });

  it('runs through the real CLI outside a bot run and refuses inside one', () => {
    const home = tempDir('bots-cloud-cli-home-');
    const cleanEnv: NodeJS.ProcessEnv = { PATH: process.env.PATH, HOME: home, GIT_CONFIG_NOSYSTEM: '1' };
    const setup = spawnSync(process.execPath, [BOTS_CLI, 'cloud', 'setup', '--check'], { env: cleanEnv, encoding: 'utf8', timeout: 60_000 });
    expect(setup.status).toBe(1);
    expect(String(setup.stdout)).toContain('missing settings');
    const childEnv: NodeJS.ProcessEnv = { ...cleanEnv, AI_SESSION_CHILD: '1' };
    const barred = spawnSync(process.execPath, [BOTS_CLI, 'cloud', 'list'], { env: childEnv, encoding: 'utf8', timeout: 60_000 });
    expect(barred.status).toBe(2);
    expect(String(barred.stderr)).toContain('child-write-refused');
  });
});
