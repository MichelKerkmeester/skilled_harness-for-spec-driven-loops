// ───────────────────────────────────────────────────────────────────
// MODULE: Cloud Jobs Tests
// ───────────────────────────────────────────────────────────────────
//
// Every case runs the real server program as a local child process in
// temp folders, with a stand-in `claude` first on PATH inside the
// server folders. No case uses the network, a real container or a real
// session. The transport seam is the only thing that differs from the
// field, and the ssh argument lists are pinned as data beside it.

import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { chmodSync, closeSync, existsSync, lstatSync, mkdirSync, openSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, statSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import { dirname, join, resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';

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

const FAKE_CLAUDE_PATH = resolve(import.meta.dirname, 'fixtures', 'cloud-fake-claude.cjs');
const FAKE_SSH_PATH = resolve(import.meta.dirname, 'fixtures', 'cloud-fake-ssh.cjs');
const FAKE_DOCKER_PATH = resolve(import.meta.dirname, 'fixtures', 'cloud-fake-docker.cjs');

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
  containerRunning: boolean;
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

function serverEnv(world: CloudWorld): NodeJS.ProcessEnv {
  return {
    PATH: `${world.fakeBin}:${process.env.PATH ?? ''}`,
    HOME: world.serverHome,
    GIT_CONFIG_NOSYSTEM: '1',
    SKILLED_BOTS_CLOUD_AGENTS_ROOT: world.agentsRoot,
    SKILLED_BOTS_CLOUD_HOME: world.serverHome,
    SKILLED_BOTS_CLOUD_VAULT_ROOT: world.vaultRoot,
    ...world.fakeEnv,
  };
}

/**
 * The local transport seam. The host check and the attach verb live
 * here in tests only, because the shipped program holds neither. The
 * pack producer streams into the server program standard input, and a
 * fetch answer streams into the named output file.
 */
function localRun(world: CloudWorld, request: CloudTransportRequest): CloudTransportResult {
  if (request.verb === 'hostcheck') {
    return {
      status: 0,
      stdout: Buffer.from(`${JSON.stringify({ vaultLocked: existsSync(world.vaultRoot), containerRunning: world.containerRunning })}\n`),
      stderr: '',
    };
  }
  if (request.verb === 'attach') {
    const run = spawnSync(join(world.fakeBin, 'claude'), ['attach', request.args[0] ?? ''], {
      env: serverEnv(world),
      encoding: 'utf8',
      timeout: 60_000,
    });
    return {
      status: run.error ? null : run.status,
      stdout: Buffer.from(typeof run.stdout === 'string' ? run.stdout : ''),
      stderr: run.stderr ? String(run.stderr) : '',
    };
  }
  if (request.outputFile !== undefined) {
    const fd = openSync(request.outputFile, 'w');
    let run;
    try {
      run = spawnSync(process.execPath, [SERVER_SCRIPT, request.verb, ...request.args], {
        input: request.input ?? undefined,
        env: serverEnv(world),
        stdio: ['pipe', fd, 'pipe'],
        timeout: 120_000,
        maxBuffer: 64 * 1024 * 1024,
      });
    } finally {
      closeSync(fd);
    }
    return {
      status: run.error ? null : run.status,
      stdout: Buffer.alloc(0),
      stderr: run.stderr ? run.stderr.toString('utf8') : '',
    };
  }
  const run = spawnSync(process.execPath, [SERVER_SCRIPT, request.verb, ...request.args], {
    input: request.input ?? undefined,
    env: serverEnv(world),
    timeout: 120_000,
    maxBuffer: 64 * 1024 * 1024,
  });
  return {
    status: run.error ? null : run.status,
    stdout: Buffer.isBuffer(run.stdout) ? run.stdout : Buffer.alloc(0),
    stderr: run.stderr ? run.stderr.toString('utf8') : '',
  };
}

function localRunProducer(world: CloudWorld, request: CloudTransportRequest): Promise<CloudTransportResult> {
  const producer = request.producer;
  if (producer === undefined) return Promise.resolve(localRun(world, request));
  return new Promise((resolvePromise) => {
    const server = spawn(process.execPath, [SERVER_SCRIPT, request.verb, ...request.args], {
      env: serverEnv(world),
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    const maker = spawn(producer.file, [...producer.args], {
      cwd: producer.cwd,
      env: producer.env ?? serverEnv(world),
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    const stdout: Buffer[] = [];
    const stderr: Buffer[] = [];
    let settled = false;
    const done = (result: CloudTransportResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { maker.kill('SIGKILL'); } catch { /* It already ended. */ }
      resolvePromise(result);
    };
    const timer = setTimeout(() => {
      try { server.kill('SIGKILL'); } catch { /* The close event still answers. */ }
      try { maker.kill('SIGKILL'); } catch { /* The close event still answers. */ }
    }, 120_000);
    server.stdout.on('data', (chunk: Buffer) => stdout.push(chunk));
    server.stderr.on('data', (chunk: Buffer) => stderr.push(chunk));
    maker.stderr.on('data', (chunk: Buffer) => stderr.push(chunk));
    server.on('error', (error) => done({ status: null, stdout: Buffer.concat(stdout), stderr: error.message }));
    server.on('close', (code) => done({ status: code, stdout: Buffer.concat(stdout), stderr: Buffer.concat(stderr).toString('utf8') }));
    server.stdin.on('error', () => { /* The close event answers. */ });
    maker.stdout.pipe(server.stdin);
    if (producer.stdin !== undefined) maker.stdin.write(producer.stdin);
    maker.stdin.end();
  });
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
  const fakePath = join(fakeBin, 'claude');
  writeFileSync(fakePath, readFileSync(FAKE_CLAUDE_PATH));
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
    containerRunning: true,
    calls: [],
    transport: async () => ({ status: 9, stdout: Buffer.alloc(0), stderr: 'unset transport' }),
  };
  world.transport = async (request) => {
    world.calls.push(request.verb);
    if (request.producer !== undefined) return localRunProducer(world, request);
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

interface SpawnedServer {
  child: ReturnType<typeof spawn>;
  done: Promise<{ code: number | null; stdout: string; stderr: string }>;
  finished: () => boolean;
}

/** Runs one server verb as a child the test can watch, pause by its locks, and kill by pid. */
function spawnServer(world: CloudWorld, verb: string, args: string[], input?: Buffer | string): SpawnedServer {
  let finished = false;
  const child = spawn(process.execPath, [SERVER_SCRIPT, verb, ...args], {
    env: serverEnv(world),
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  const done = new Promise<{ code: number | null; stdout: string; stderr: string }>((resolvePromise) => {
    const out: Buffer[] = [];
    const err: Buffer[] = [];
    child.stdout?.on('data', (chunk: Buffer) => out.push(Buffer.from(chunk)));
    child.stderr?.on('data', (chunk: Buffer) => err.push(Buffer.from(chunk)));
    child.on('error', (error) => {
      finished = true;
      resolvePromise({ code: null, stdout: Buffer.concat(out).toString('utf8'), stderr: error.message });
    });
    child.on('close', (code) => {
      finished = true;
      resolvePromise({ code, stdout: Buffer.concat(out).toString('utf8'), stderr: Buffer.concat(err).toString('utf8') });
    });
  });
  if (input !== undefined) child.stdin?.write(input);
  child.stdin?.end();
  return { child, done, finished: () => finished };
}

async function waitFor(predicate: () => boolean, timeoutMs = 10_000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    if (predicate()) return true;
    if (Date.now() >= deadline) return false;
    await new Promise((resolvePromise) => { setTimeout(resolvePromise, 25); });
  }
}

function processStartForTest(pid: number): string | null {
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, 'utf8');
    const close = stat.lastIndexOf(')');
    if (close >= 0) {
      const fields = stat.slice(close + 2).split(/\s+/).filter(Boolean);
      if (fields[19]) return `proc:${fields[19]}`;
    }
  } catch { /* Ask ps below. */ }
  const out = spawnSync('ps', ['-o', 'lstart=', '-p', String(pid)], { encoding: 'utf8' });
  const text = typeof out.stdout === 'string' ? out.stdout.trim() : '';
  return text === '' ? null : `ps:${text}`;
}

/** One lock folder in the shape the server makes, held by the given process. */
function writeLock(lockDir: string, pid: number, startedAt: string): string {
  const holder = join(lockDir, `holder-${pid}-${Buffer.from(startedAt, 'utf8').toString('hex')}-0123456789ab`);
  mkdirSync(lockDir, { recursive: true });
  writeFileSync(holder, '');
  return holder;
}

function writeNeeds(world: CloudWorld, shortId: string, needs: string): void {
  const dir = join(world.serverHome, '.claude', 'jobs', shortId);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'state.json'), `${JSON.stringify({ needs })}\n`);
}

function framedTask(task: string): Buffer {
  return Buffer.concat([Buffer.from('{"gitName":"Test Op","gitMail":"test@example.com"}\n', 'utf8'), Buffer.from(task, 'utf8')]);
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
    const source = "// a'b $(rm -rf x)\nconsole.log(typeof require('node:fs').readFileSync, process.argv.slice(1).join(' '));\nprocess.exitCode = 3;";
    const remote = buildRemoteCommand(source, 'start', ['job-1', '42']);
    const sent = /^docker exec -i -w \/srv\/agents skilled-bots-agents-1 node -e '([^']*)' start job-1 42$/.exec(remote)?.[1] ?? '';
    const packed = /Buffer\.from\("([A-Za-z0-9+/=]+)", "base64"\)/.exec(sent)?.[1] ?? '';
    expect(gunzipSync(Buffer.from(packed, 'base64')).toString('utf8')).toBe(source);
    const ran = spawnSync(process.execPath, ['-e', sent, 'start', 'job-1', '42'], { encoding: 'utf8' });
    expect([ran.status, ran.stdout, ran.stderr]).toEqual([3, 'function start job-1 42\n', '']);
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
    for (const bad of ['agents.md', 'docs/claude.md', '.Claude/settings.json', '.husky/pre-commit', '.cursor/rules.mdc', '.vscode/tasks.json', '.devcontainer/devcontainer.json', 'CLAUDE.local.md', 'AGENTS.override.md', 'BOT.md']) {
      expect(cloudDangerousPath(bad), bad).toBe(true);
    }
  });

  it('reads a finished session before the container start as stopped', () => {
    expect(mapSessionState('failed', '2026-01-01T00:00:00.000Z', '2026-01-02T00:00:00.000Z')).toBe('stopped');
    expect(mapSessionState('failed', '2026-01-03T00:00:00.000Z', '2026-01-02T00:00:00.000Z')).toBe('failed');
    expect(mapSessionState('blocked', '2026-01-01T00:00:00.000Z', '2026-01-02T00:00:00.000Z')).toBe('stopped');
    expect(mapSessionState('blocked', '2026-01-03T00:00:00.000Z', '2026-01-02T00:00:00.000Z')).toBe('asks');
    expect(mapSessionState('done', '2026-01-01T00:00:00.000Z', '2026-01-02T00:00:00.000Z')).toBe('finished');
    expect(mapSessionState('done', null, null)).toBe('finished');
  });

  it('keeps test markers and test only verbs out of the shipped program', () => {
    const server = readFileSync(SERVER_SCRIPT, 'utf8');
    for (const text of ['.container-running', '.app-process-running', '.container-started-at', 'core.sparseCheckout', 'sessionIdFromOutput', 'function verbAttach', 'function verbHostcheck', 'function verbPush']) {
      expect(server, text).not.toContain(text);
    }
    const mac = readFileSync(resolve(import.meta.dirname, '..', 'lib', 'cloud.ts'), 'utf8');
    expect(mac).not.toContain("'rev-list', '--all'");
    expect(mac).not.toContain('localCommitSet');
    expect(mac).toContain("child.stdin.on('error'");
  });

  it('keeps the whole server line under 100 KB', () => {
    const source = readFileSync(SERVER_SCRIPT, 'utf8').replace(/^#!.*\n/, '');
    const remote = buildRemoteCommand(source, 'listdata', []);
    expect(Buffer.byteLength(remote, 'utf8')).toBeLessThan(100_000);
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

  it.each([
    { provider: 'opencode', line: 'ok OpenCode Go login' },
    { provider: 'opencode-go', line: 'ok OpenCode Go login' },
    { provider: 'mistral', line: 'warning OpenCode Go login' },
  ])('reads a login of $provider from the database of OpenCode 2', async ({ provider, line }) => {
    const { world } = await storedWorld();
    const dir = join(world.serverHome, '.local', 'share', 'opencode');
    mkdirSync(dir, { recursive: true });
    const database = new DatabaseSync(join(dir, 'opencode.db'));
    database.exec('CREATE TABLE credential (id TEXT, integration_id TEXT, value TEXT)');
    database.prepare('INSERT INTO credential VALUES (?, ?, ?)').run('one', provider, 'stand-in');
    database.close();
    const check = await run(world, { action: 'setup', options: { check: true } });
    expect(check.code).toBe(0);
    expect(check.stdout).toContain(line);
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

  it.each([
    { vault: 'locked', mounted: false, locked: true },
    { vault: 'open', mounted: true, locked: false },
  ])('asks the host whether the vault is mounted and reads it as $vault', ({ mounted, locked }) => {
    const world = cloudWorld();
    const bin = join(world.base, 'host-bin');
    mkdirSync(bin);
    writeFileSync(join(bin, 'mountpoint'), `#!/bin/sh\nexit ${mounted ? 0 : 32}\n`, { mode: 0o755 });
    writeFileSync(join(bin, 'docker'), '#!/bin/sh\nexit 1\n', { mode: 0o755 });
    const command = buildHostCheckCommand('skilled-bots-agents-1').split('/srv/bots-vault').join(world.vaultRoot);
    const answer = spawnSync('/bin/sh', ['-c', command], { env: { PATH: `${bin}:${process.env.PATH ?? ''}` }, encoding: 'utf8' });
    expect(answer.status).toBe(0);
    expect(JSON.parse(answer.stdout)).toEqual({ vaultLocked: locked, containerRunning: false });
  });

  it('names the unlock step for a locked vault in setup and in a job verb', async () => {
    const { world } = await storedWorld();
    world.containerRunning = false;
    const lockedTransport: CloudTransport = async (request) => {
      if (request.verb === 'hostcheck') return localRun(world, request);
      return { status: 1, stdout: Buffer.alloc(0), stderr: 'container is not running' };
    };
    const setup = await run(world, { action: 'setup', options: { check: true } }, { runOptions: { transport: lockedTransport } });
    expect(setup.code).toBe(1);
    expect(setup.stdout).toContain('ok connection');
    expect(setup.stdout).toContain('missing container');
    expect(setup.stdout).toContain('encrypted folder on the server is locked');
    expect(setup.stdout).toContain('mac-unlock.sh unlock');
    const list = await run(world, { action: 'list' }, { runOptions: { transport: lockedTransport } });
    expect(list.code).toBe(1);
    expect(list.stderr).toContain('mac-unlock.sh unlock');
    world.containerRunning = true;
  });

  it('names the address it tried when the server cannot be reached', async () => {
    const { world } = await storedWorld();
    const downTransport: CloudTransport = async (request) => {
      if (request.verb === 'hostcheck') {
        return { status: 0, stdout: Buffer.from('{"vaultLocked":false,"containerRunning":false}\n'), stderr: '' };
      }
      return { status: null, stdout: Buffer.alloc(0), stderr: 'ssh: connect to host: Connection timed out' };
    };
    const result = await run(world, { action: 'setup', options: { check: true } }, { runOptions: { transport: downTransport } });
    expect(result.code).toBe(1);
    expect(result.stdout).toContain('missing connection');
    expect(result.stdout).toContain('operator@server.example');
  });

  it('says ok connection and missing container when the server answers with the container down, and could not reach on ssh 255', async () => {
    const { world } = await storedWorld();
    const containerDown: CloudTransport = async (request) => {
      if (request.verb === 'hostcheck') {
        return { status: 0, stdout: Buffer.from('{"vaultLocked":false,"containerRunning":false}\n'), stderr: '' };
      }
      return { status: 1, stdout: Buffer.alloc(0), stderr: 'Error response from daemon: No such container' };
    };
    const setup = await run(world, { action: 'setup', options: { check: true } }, { runOptions: { transport: containerDown } });
    expect(setup.code).toBe(1);
    expect(setup.stdout).toContain('ok connection');
    expect(setup.stdout).toContain('missing container');
    expect(setup.stdout).toContain('does not run');
    expect(setup.stdout).toContain('Start the agents container');
    const listed = await run(world, { action: 'list' }, { runOptions: { transport: containerDown } });
    expect(listed.code).toBe(1);
    expect(listed.stderr).toContain('container does not run');
    expect(listed.stderr).not.toContain('could not reach');
    const seen: string[] = [];
    const sshDown: CloudTransport = async (request) => {
      seen.push(request.verb);
      return { status: 255, stdout: Buffer.alloc(0), stderr: 'ssh: connect to host server.example port 22: Connection refused' };
    };
    const unreachable = await run(world, { action: 'list' }, { runOptions: { transport: sshDown } });
    expect(unreachable.code).toBe(1);
    expect(unreachable.stderr).toContain('could not reach operator@server.example');
    expect(seen).toEqual(['listdata']);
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

  it('P1-6 refuses a second start with the same name and starts four first jobs at once on a fresh bare repository', async () => {
    const { world } = await storedWorld();
    const project = cloudProjectName(realpathSync(world.macRepo));
    expect(existsSync(join(world.agentsRoot, 'repos', `${project}.git`))).toBe(false);
    // The server's git notes and slows each call that makes or sets up the
    // bare repository, so calls without a lock around them always overlap.
    const realGit = spawnSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).stdout.trim();
    const gitLog = join(world.base, 'bare-git.log');
    writeFileSync(join(world.fakeBin, 'git'), `#!/bin/sh
case " $* " in
  *"/repos/"*" config "*|*" init --bare "*)
    echo "in $$" >> '${gitLog}'; sleep 0.2
    '${realGit}' "$@"; code=$?
    echo "out $$" >> '${gitLog}'; exit $code ;;
esac
exec '${realGit}' "$@"
`);
    chmodSync(join(world.fakeBin, 'git'), 0o755);
    const started = await Promise.all([
      run(world, { action: 'start', options: { name: 'pair-a' } }, { runOptions: { input: 'alpha' } }),
      run(world, { action: 'start', options: { name: 'pair-b' } }, { runOptions: { input: 'beta' } }),
      run(world, { action: 'start', options: { name: 'pair-c' } }, { runOptions: { input: 'gamma' } }),
      run(world, { action: 'start', options: { name: 'pair-d' } }, { runOptions: { input: 'delta' } }),
    ]);
    expect(started.map((entry) => entry.code), started.map((entry) => entry.stderr).join('\n')).toEqual([0, 0, 0, 0]);
    const steps = readFileSync(gitLog, 'utf8').trim().split('\n');
    // The first upload sets the repository up with three calls. The others find their commit there.
    expect(steps).toHaveLength(6);
    for (let index = 0; index < steps.length; index += 2) {
      expect(steps[index + 1], steps.join(', ')).toBe(steps[index]?.replace('in ', 'out '));
    }
    for (const name of ['pair-a', 'pair-b', 'pair-c', 'pair-d']) {
      expect(existsSync(jobFolderOf(world, name)), name).toBe(true);
      expect(recordOf(world, name).phase, name).toBe('running');
    }
    const first = await run(world, { action: 'start', options: { name: 'same-job' } }, { runOptions: { input: 'one' } });
    expect(first.code).toBe(0);
    const second = await run(world, { action: 'start', options: { name: 'same-job' } }, { runOptions: { input: 'two' } });
    expect(second.code).toBe(2);
    expect(second.stderr).toContain('already exists');
  }, 60_000);

  it('P0 strict config: starts with strict config so project MCP servers stay out', async () => {
    const { world } = await storedWorld();
    const started = await run(world, { action: 'start', options: { name: 'strict-job' } }, { runOptions: { input: 'work' } });
    expect(started.code, started.stdout + started.stderr).toBe(0);
    const start = fakeLog(world).find((entry) => entry.args[0] === '--bg');
    expect(start?.args).toContain('--strict-mcp-config');
    const listed = await run(world, { action: 'list', options: { json: true } });
    const parsed = JSON.parse(listed.stdout) as { jobs: Array<{ job: string; state: string }> };
    expect(parsed.jobs).toMatchObject([{ job: 'strict-job', state: 'working' }]);
  });

  it('delivers a task over 200 KB whole through a file argument', async () => {
    const { world } = await storedWorld();
    const task = 'x'.repeat(201 * 1024);
    const result = await run(world, { action: 'start', options: { name: 'big-task' } }, { runOptions: { input: Buffer.from(task) } });
    expect(result.code, result.stdout + result.stderr).toBe(0);
    const start = fakeLog(world).find((entry) => entry.args[0] === '--bg');
    const prompt = start?.args[start.args.length - 1] ?? '';
    expect(prompt.startsWith('@')).toBe(true);
    expect(prompt).toContain('Read that file completely');
    const taskFile = prompt.slice(1).split('\n')[0] ?? '';
    expect(taskFile).toBe(join(world.agentsRoot, 'records', 'big-task.task.txt'));
    expect(readFileSync(taskFile, 'utf8')).toBe(task);
    expect(existsSync(join(jobFolderOf(world, 'big-task'), '.cloud-task.txt'))).toBe(false);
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
    expect(world.calls).not.toContain('pack');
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
    expect(direct.status).toBe(2);
    expect(existsSync(jobFolderOf(world, 'direct-job'))).toBe(false);
  });

  it('finds the session by its folder when the row shows only after two seconds', async () => {
    const { world } = await storedWorld();
    world.fakeEnv.FAKE_CLAUDE_ROW_DELAY_MS = '2000';
    const result = await run(world, { action: 'start', options: { name: 'delay-job' } }, { runOptions: { input: 'work' } });
    expect(result.code, result.stdout + result.stderr).toBe(0);
    const record = recordOf(world, 'delay-job');
    expect(record.agentId).toBe('00000001');
    expect(String(record.sessionId)).toMatch(/^[0-9a-f-]{36}$/);
  }, 30_000);

  it('leaves no job when the session start itself fails', async () => {
    const { world } = await storedWorld();
    world.fakeEnv.FAKE_CLAUDE_FAIL_START = '1';
    const result = await run(world, { action: 'start', options: { name: 'fail-job' } }, { runOptions: { input: 'work' } });
    expect(result.code).toBe(1);
    expect(result.stderr).toContain('session could not be started');
    expect(existsSync(jobFolderOf(world, 'fail-job'))).toBe(false);
    expect(existsSync(join(world.agentsRoot, 'records', 'fail-job.json'))).toBe(false);
  });

  it('P1-2 leaves no job when the session row never shows and stops the started session by its short id', async () => {
    const { world } = await storedWorld();
    world.fakeEnv.FAKE_CLAUDE_ROW_NEVER = '1';
    const result = await run(world, { action: 'start', options: { name: 'never-job' } }, { runOptions: { input: 'work' } });
    expect(result.code).toBe(1);
    expect(result.stderr).toContain('could not be found');
    expect(existsSync(jobFolderOf(world, 'never-job'))).toBe(false);
    expect(existsSync(join(world.agentsRoot, 'records', 'never-job.json'))).toBe(false);
    expect(fakeEvents(world).filter((event) => event.event === 'stop')).toMatchObject([{ event: 'stop', ref: '00000001' }]);
  }, 30_000);

  it('P1-2 keeps a failed job when the session list fails so the started session stop cannot be proven', async () => {
    const { world } = await storedWorld();
    const seed = await run(world, { action: 'start', options: { name: 'seed-job' } }, { runOptions: { input: 'seed' } });
    expect(seed.code).toBe(0);
    world.fakeEnv.FAKE_CLAUDE_AGENTS_FAIL = '1';
    const result = await run(world, { action: 'start', options: { name: 'agents-fail-job' } }, { runOptions: { input: 'work' } });
    expect(result.code).toBe(1);
    expect(result.stderr).toContain('could not be found');
    expect(result.stderr).toContain('bots cloud remove agents-fail-job');
    expect(existsSync(jobFolderOf(world, 'agents-fail-job'))).toBe(true);
    const record = recordOf(world, 'agents-fail-job');
    expect(record.phase).toBe('failed');
    expect(record.agentId).toBe('00000002');
    expect(fakeEvents(world).filter((event) => event.event === 'stop')).toMatchObject([{ event: 'stop', ref: '00000002' }]);
  }, 60_000);

  it('keeps a failed job when a start names no id and the session list fails', async () => {
    const { world } = await storedWorld();
    world.fakeEnv.FAKE_CLAUDE_START_NO_ID = '1';
    world.fakeEnv.FAKE_CLAUDE_AGENTS_FAIL = '1';
    const result = await run(world, { action: 'start', options: { name: 'no-id-job' } }, { runOptions: { input: 'work' } });
    expect(result.code).toBe(1);
    expect(result.stderr).toContain('bots cloud remove no-id-job');
    expect(existsSync(jobFolderOf(world, 'no-id-job'))).toBe(true);
    expect(recordOf(world, 'no-id-job').phase).toBe('failed');
    world.fakeEnv = {};
    const removed = await run(world, { action: 'remove', target: 'no-id-job', options: { yes: true } });
    expect(removed.code, removed.stdout + removed.stderr).toBe(0);
    expect(fakeEvents(world).some((event) => event.event === 'stop' && event.ref === '00000001')).toBe(true);
    expect(existsSync(jobFolderOf(world, 'no-id-job'))).toBe(false);
  }, 60_000);

  it('stops the session by its folder when a start names no id', async () => {
    const { world } = await storedWorld();
    world.fakeEnv.FAKE_CLAUDE_START_NO_ID = '1';
    world.fakeEnv.FAKE_CLAUDE_ROW_DELAY_MS = '2000';
    const result = await run(world, { action: 'start', options: { name: 'no-id-job' } }, { runOptions: { input: 'work' } });
    expect(result.code).toBe(1);
    expect(fakeEvents(world).some((event) => event.event === 'stop' && event.ref === '00000001')).toBe(true);
    expect(existsSync(jobFolderOf(world, 'no-id-job'))).toBe(false);
    expect(existsSync(join(world.agentsRoot, 'records', 'no-id-job.json'))).toBe(false);
  }, 60_000);

  it('removes a start that was cut before its checkout, with and without a readable repository', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'seed-job' } }, { runOptions: { input: 'seed' } });
    const seed = recordOf(world, 'seed-job');
    for (const name of ['cut-init', 'cut-early']) {
      const folder = jobFolderOf(world, name);
      mkdirSync(folder);
      if (name === 'cut-init') gitIn(folder, ['init', '-q'], serverGitEnv(world));
      else mkdirSync(join(folder, '.git'));
      writeFileSync(join(world.agentsRoot, 'records', `${name}.json`), `${JSON.stringify({ ...seed, job: name, sessionId: null, agentId: null, phase: 'starting' })}\n`);
      const removed = await run(world, { action: 'remove', target: name, options: { yes: true } });
      expect(removed.code, removed.stdout + removed.stderr).toBe(0);
      expect(existsSync(folder), name).toBe(false);
      expect(existsSync(join(world.agentsRoot, 'records', `${name}.json`)), name).toBe(false);
    }
  }, 60_000);

  it('trusts the folder again and retries once on a workspace not trusted answer', async () => {
    const { world } = await storedWorld();
    world.fakeEnv.FAKE_CLAUDE_UNTRUSTED_ONCE = '1';
    const result = await run(world, { action: 'start', options: { name: 'trust-job' } }, { runOptions: { input: 'work' } });
    expect(result.code, result.stdout + result.stderr).toBe(0);
    expect(fakeLog(world).filter((entry) => entry.args[0] === '--bg')).toHaveLength(2);
    const trust = JSON.parse(readFileSync(join(world.serverHome, '.claude.json'), 'utf8')) as { projects: Record<string, { hasTrustDialogAccepted?: boolean }> };
    expect(trust.projects[jobFolderOf(world, 'trust-job')]?.hasTrustDialogAccepted).toBe(true);
  }, 30_000);

  it('P1-5 shows a start cut after the session began as one failed job and removes it whole', async () => {
    const { world } = await storedWorld();
    const seed = await run(world, { action: 'start', options: { name: 'seed-job' } }, { runOptions: { input: 'seed' } });
    expect(seed.code).toBe(0);
    const project = cloudProjectName(realpathSync(world.macRepo));
    const head = gitOut(world.macRepo, ['rev-parse', 'HEAD'], world.gitEnv).trim();
    world.fakeEnv.FAKE_CLAUDE_START_DELAY_MS = '10000';
    const task = 'cut work';
    const spawned = spawnServer(world, 'start', [project, 'cutstart', head, String(Buffer.byteLength(task)), '1'], framedTask(task));
    const recordFile = join(world.agentsRoot, 'records', 'cutstart.json');
    const sawStarting = await waitFor(() => existsSync(recordFile)
      && existsSync(jobFolderOf(world, 'cutstart'))
      && fakeEvents(world).some((event) => event.event === 'start' && event.name === 'cutstart'));
    expect(sawStarting).toBe(true);
    expect(recordOf(world, 'cutstart').phase).toBe('starting');
    const during = await run(world, { action: 'list', options: { json: true } });
    expect((JSON.parse(during.stdout) as { jobs: Array<{ job: string; state: string; reason: string | null }> }).jobs.filter((row) => row.job === 'cutstart'))
      .toMatchObject([{ job: 'cutstart', state: 'starting', reason: null }]);
    spawned.child.kill('SIGKILL');
    const killed = await spawned.done;
    expect(killed.code).not.toBe(0);
    world.fakeEnv.FAKE_CLAUDE_START_DELAY_MS = '0';
    const listed = await run(world, { action: 'list' });
    expect(listed.code, listed.stdout + listed.stderr).toBe(0);
    const rows = listed.out.filter((line) => line.startsWith('cutstart'));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toContain('failed');
    expect(rows[0]).toContain('start did not finish');
    const jsonRun = await run(world, { action: 'list', options: { json: true } });
    const parsed = JSON.parse(jsonRun.stdout) as { jobs: Array<{ job: string; state: string; reason: string | null }> };
    expect(parsed.jobs.filter((row) => row.job === 'cutstart')).toMatchObject([{ job: 'cutstart', state: 'failed', reason: 'start did not finish' }]);
    const retry = await run(world, { action: 'start', options: { name: 'cutstart' } }, { runOptions: { input: 'again' } });
    expect(retry.code).toBe(2);
    expect(retry.stderr).toContain('already exists');
    const removed = await run(world, { action: 'remove', target: 'cutstart', options: { yes: true } });
    expect(removed.code, removed.stdout + removed.stderr).toBe(0);
    expect(existsSync(jobFolderOf(world, 'cutstart'))).toBe(false);
    expect(existsSync(recordFile)).toBe(false);
    expect(fakeEvents(world).some((event) => event.event === 'stop' && event.ref === '00000002')).toBe(true);
    expect(fakeEvents(world).some((event) => event.event === 'rm' && event.ref === '00000002')).toBe(true);
  }, 60_000);

  it('sends one shallow commit first and nothing for a commit already held', async () => {
    const { world } = await storedWorld();
    const first = await run(world, { action: 'start', options: { name: 'job-a' } }, { runOptions: { input: 'one' } });
    expect(first.code, first.stdout + first.stderr).toBe(0);
    const project = cloudProjectName(realpathSync(world.macRepo));
    const bare = join(world.agentsRoot, 'repos', `${project}.git`);
    const packDir = join(bare, 'objects', 'pack');
    const packsBefore = (await import('node:fs')).readdirSync(packDir).filter((name) => name.endsWith('.pack'));
    const sameHead = await run(world, { action: 'start', options: { name: 'job-b' } }, { runOptions: { input: 'two' } });
    expect(sameHead.code, sameHead.stdout + sameHead.stderr).toBe(0);
    expect((await import('node:fs')).readdirSync(packDir).filter((name) => name.endsWith('.pack'))).toHaveLength(packsBefore.length);
    const firstHead = gitOut(world.macRepo, ['rev-parse', 'HEAD'], world.gitEnv).trim();
    expect(gitOut(bare, ['rev-parse', 'refs/cloud-base/job-b'], world.gitEnv).trim()).toBe(firstHead);
    writeFileSync(join(world.macRepo, 'second.txt'), 'second\n');
    gitIn(world.macRepo, ['add', '.'], world.gitEnv);
    gitIn(world.macRepo, ['commit', '-q', '-m', 'two'], world.gitEnv);
    writeFileSync(join(world.macRepo, 'third.txt'), 'third\n');
    gitIn(world.macRepo, ['add', '.'], world.gitEnv);
    gitIn(world.macRepo, ['commit', '-q', '-m', 'three'], world.gitEnv);
    const thirdHead = gitOut(world.macRepo, ['rev-parse', 'HEAD'], world.gitEnv).trim();
    const shallowJob = await run(world, { action: 'start', options: { name: 'job-c' } }, { runOptions: { input: 'three' } });
    expect(shallowJob.code, shallowJob.stdout + shallowJob.stderr).toBe(0);
    expect(gitOut(jobFolderOf(world, 'job-c'), ['rev-list', '--count', 'HEAD'], serverGitEnv(world)).trim()).toBe('1');
    expect(readFileSync(join(bare, 'shallow'), 'utf8')).toContain(thirdHead);
    expect(existsSync(join(jobFolderOf(world, 'job-c'), 'third.txt'))).toBe(true);
  }, 60_000);

  it('P1-4 resends a pack cut before its shallow line and makes a readable copy', async () => {
    const { world } = await storedWorld();
    const project = cloudProjectName(realpathSync(world.macRepo));
    const bare = join(world.agentsRoot, 'repos', `${project}.git`);
    mkdirSync(join(world.agentsRoot, 'repos'), { recursive: true });
    gitIn(world.agentsRoot, ['init', '--bare', '-q', bare], world.gitEnv);
    const head = gitOut(world.macRepo, ['rev-parse', 'HEAD'], world.gitEnv).trim();
    const packed = spawnSync('git', ['-C', world.macRepo, 'pack-objects', '--revs', '--shallow', '--stdout', '--thin', '--delta-base-offset', '-q'], {
      env: world.gitEnv,
      input: `--shallow ${head}\n${head}\n`,
      maxBuffer: 64 * 1024 * 1024,
    });
    expect(packed.status, String(packed.stderr)).toBe(0);
    const indexed = spawnSync('git', ['-C', bare, 'index-pack', '--stdin', '--fix-thin'], {
      env: world.gitEnv,
      input: packed.stdout,
      maxBuffer: 64 * 1024 * 1024,
    });
    expect(indexed.status, String(indexed.stderr)).toBe(0);
    expect(existsSync(join(bare, 'shallow'))).toBe(false);
    const started = await run(world, { action: 'start', options: { name: 'cut-pack-job' } }, { runOptions: { input: 'work' } });
    expect(started.code, started.stdout + started.stderr).toBe(0);
    const folder = jobFolderOf(world, 'cut-pack-job');
    expect(readFileSync(join(folder, '.git', 'shallow'), 'utf8')).toContain(head);
    expect(gitOut(folder, ['rev-list', '--count', 'HEAD'], serverGitEnv(world)).trim()).toBe('1');
    expect(gitOut(folder, ['log', '--format=%s', '-1'], serverGitEnv(world)).trim()).toBe('one');
  }, 60_000);

  it('waits for a running first upload and then stores and sends nothing twice', async () => {
    const { world } = await storedWorld();
    const project = cloudProjectName(realpathSync(world.macRepo));
    const head = gitOut(world.macRepo, ['rev-parse', 'HEAD'], world.gitEnv).trim();
    const realGit = spawnSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).stdout.trim();
    const packLog = join(world.base, 'index-pack.log');
    writeFileSync(join(world.fakeBin, 'git'), `#!/bin/sh
case " $* " in *" index-pack "*) echo "$$" >> '${packLog}' ;; esac
exec '${realGit}' "$@"
`);
    chmodSync(join(world.fakeBin, 'git'), 0o755);
    const pack = spawnSync('git', ['-C', world.macRepo, 'pack-objects', '--revs', '--shallow', '--stdout', '-q'], {
      env: world.gitEnv,
      input: `--shallow ${head}\n${head}\n`,
    }).stdout;
    const first = spawn(process.execPath, [SERVER_SCRIPT, 'pack', project, 'first-job', head, 'none'], { env: serverEnv(world), stdio: ['pipe', 'ignore', 'inherit'] });
    try {
      const firstDone = new Promise<number | null>((resolvePromise) => { first.on('close', resolvePromise); });
      first.stdin.write(pack.subarray(0, 20));
      expect(await waitFor(() => existsSync(packLog))).toBe(true);
      let ended = false;
      const second = run(world, { action: 'start', options: { name: 'second-job' } }, { runOptions: { input: 'work' } }).finally(() => { ended = true; });
      expect(await waitFor(() => world.calls.includes('pack'))).toBe(true);
      expect(await waitFor(() => ended, 1500)).toBe(false);
      first.stdin.end(pack.subarray(20));
      expect(await firstDone).toBe(0);
      const result = await second;
      expect(result.code, result.stderr).toBe(0);
      expect(recordOf(world, 'second-job').phase).toBe('running');
      expect(readFileSync(packLog, 'utf8').trim().split('\n')).toHaveLength(1);
    } finally {
      first.kill('SIGKILL');
    }
  }, 60_000);

  it('starts a job from a held commit while another upload runs', async () => {
    const { world } = await storedWorld();
    expect((await run(world, { action: 'start', options: { name: 'seed-job' } }, { runOptions: { input: 'seed' } })).code).toBe(0);
    const project = cloudProjectName(realpathSync(world.macRepo));
    writeLock(join(world.agentsRoot, 'repos', `${project}.upload.lock`), process.pid, processStartForTest(process.pid) ?? '');
    const result = await run(world, { action: 'start', options: { name: 'next-job' } }, { runOptions: { input: 'work' } });
    expect(result.code, result.stderr).toBe(0);
  }, 30_000);

  it('ends at once when the server answers before it read the package', async () => {
    const { world } = await storedWorld();
    writeFileSync(join(world.macRepo, 'large.bin'), randomBytes(8 * 1024 * 1024));
    gitIn(world.macRepo, ['add', '.'], world.gitEnv);
    gitIn(world.macRepo, ['commit', '-q', '-m', 'large'], world.gitEnv);
    const bin = join(world.base, 'early-bin');
    mkdirSync(bin);
    writeFileSync(join(bin, 'ssh'), `#!/bin/sh
for last; do :; done
case "$last" in
  *" pack "*) echo 'cloud-server: refused early' >&2; exit 1 ;;
  *" packbase "*) echo '{"present":false,"candidates":[]}' ;;
  *) echo '{"container":true,"claudeLogin":true,"claudeFullLogin":true,"opencodeLogin":true,"appOn":false,"freeBytes":1000000000000}' ;;
esac
`, { mode: 0o755 });
    const started = spawnSync(process.execPath, [BOTS_CLI, 'cloud', 'start', '--name', 'early-job'], {
      cwd: world.macRepo,
      env: { PATH: `${bin}:${process.env.PATH ?? ''}`, HOME: world.macHome, GIT_CONFIG_NOSYSTEM: '1', SKILLED_BOTS_TEST: '1' },
      input: 'work\n',
      encoding: 'utf8',
      timeout: 60_000,
    });
    expect(started.error).toBeUndefined();
    expect(started.status, started.stdout).toBe(1);
    expect(started.stderr).toContain('refused early');
  }, 90_000);

  it('starts two jobs from divergent commits with one base ref each', async () => {
    const { world } = await storedWorld();
    const baseHead = gitOut(world.macRepo, ['rev-parse', 'HEAD'], world.gitEnv).trim();
    const first = await run(world, { action: 'start', options: { name: 'main-job' } }, { runOptions: { input: 'one' } });
    expect(first.code, first.stdout + first.stderr).toBe(0);
    writeFileSync(join(world.macRepo, 'main.txt'), 'main\n');
    gitIn(world.macRepo, ['add', '.'], world.gitEnv);
    gitIn(world.macRepo, ['commit', '-q', '-m', 'main work'], world.gitEnv);
    gitIn(world.macRepo, ['checkout', '-q', '-b', 'divergent', baseHead], world.gitEnv);
    writeFileSync(join(world.macRepo, 'div.txt'), 'divergent\n');
    gitIn(world.macRepo, ['add', '.'], world.gitEnv);
    gitIn(world.macRepo, ['commit', '-q', '-m', 'divergent work'], world.gitEnv);
    const divergentHead = gitOut(world.macRepo, ['rev-parse', 'HEAD'], world.gitEnv).trim();
    const second = await run(world, { action: 'start', options: { name: 'side-job' } }, { runOptions: { input: 'two' } });
    expect(second.code, second.stdout + second.stderr).toBe(0);
    const project = cloudProjectName(realpathSync(world.macRepo));
    const bare = join(world.agentsRoot, 'repos', `${project}.git`);
    expect(gitOut(bare, ['rev-parse', 'refs/cloud-base/main-job'], world.gitEnv).trim()).toBe(baseHead);
    expect(gitOut(bare, ['rev-parse', 'refs/cloud-base/side-job'], world.gitEnv).trim()).toBe(divergentHead);
    expect(readFileSync(join(jobFolderOf(world, 'side-job'), 'div.txt'), 'utf8')).toBe('divergent\n');
    expect(existsSync(join(jobFolderOf(world, 'main-job'), 'div.txt'))).toBe(false);
  }, 60_000);
});

describe('the setup of a job copy', () => {
  /** Commits a setup script, so a start sends it along. */
  function commitSetup(world: CloudWorld, body: string, files: Record<string, string> = {}, setupFile = '.bots-cloud-setup.sh'): void {
    for (const [name, text] of Object.entries({ [setupFile]: body, '.gitignore': 'made/\ncache.db\nlater.log\n', ...files })) {
      mkdirSync(dirname(join(world.macRepo, name)), { recursive: true });
      writeFileSync(join(world.macRepo, name), text);
    }
    gitIn(world.macRepo, ['add', '.'], world.gitEnv);
    gitIn(world.macRepo, ['commit', '-q', '-m', 'setup'], world.gitEnv);
  }
  const startArgs = (world: CloudWorld): string[] => fakeLog(world).find((entry) => entry.args[0] === '--bg')?.args ?? [];

  it('runs the script in the copy before the session and lets the project servers in', async () => {
    const { world } = await storedWorld();
    symlinkSync('servers.json', join(world.macRepo, '.mcp.json'));
    commitSetup(world, 'mkdir made && echo pkg > made/pkg.js && echo db > cache.db && ls -a "$HOME/.fake-claude" > made/seen 2>/dev/null; pwd > made/where\n', { 'servers.json': '{"mcpServers":{}}\n' });
    const result = await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    expect(result.code, result.stdout + result.stderr).toBe(0);
    expect(result.stdout).not.toContain('setup');
    const folder = jobFolderOf(world, 'demo-1');
    expect(realpathSync(readFileSync(join(folder, 'made', 'where'), 'utf8').trim())).toBe(realpathSync(folder));
    expect(readFileSync(join(folder, 'made', 'seen'), 'utf8')).not.toContain('events.jsonl');
    const args = startArgs(world);
    expect(args[args.indexOf('--mcp-config') + 1]).toBe(join(folder, '.mcp.json'));
    expect(args).toContain('--strict-mcp-config');
    expect(recordOf(world, 'demo-1').setup).toBe('ok');

    // What the setup made is no lost work, what came later is.
    writeFileSync(join(folder, 'made', 'pkg.js'), 'changed\n');
    writeFileSync(join(folder, 'later.log'), 'later\n');
    writeFileSync(join(folder, 'made', 'notes.md'), 'work\n');
    const refused = await run(world, { action: 'remove', target: 'demo-1' });
    expect(refused.code).toBe(2);
    expect(refused.stderr).toContain('ignored file later.log');
    expect(refused.stderr).toContain('ignored file made/notes.md');
    expect(refused.stderr).not.toContain('made/pkg.js');
    expect(refused.stderr).not.toContain('cache.db');
    unlinkSync(join(folder, 'later.log'));
    unlinkSync(join(folder, 'made', 'notes.md'));
    const removed = await run(world, { action: 'remove', target: 'demo-1' });
    expect(removed.code, removed.stderr).toBe(0);
    expect(readdirSync(join(world.agentsRoot, 'records')).filter((name) => name.startsWith('demo-1.'))).toEqual([]);
  });

  it('leaves the throwaway files of the project out of a removal and still names all other work', async () => {
    const { world } = await storedWorld();
    commitSetup(world, 'true\n', { '.gitignore': 'state/\nmixed/\n*.log\n', '.skilled/.bots/cloud-throwaway': '# hooks write these\nstate/\nmixed/*.tmp\nhook.log\ntwin.log\nfree.txt\n' });
    const result = await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    expect(result.code, result.stdout + result.stderr).toBe(0);
    const folder = jobFolderOf(world, 'demo-1');
    for (const dir of ['state', 'mixed']) mkdirSync(join(folder, dir));
    for (const name of ['state/a.json', 'mixed/a.tmp', 'mixed/notes.md', 'hook.log', 'twin.log', 'tw\u0001in.log', 'free.txt', 'other.log']) writeFileSync(join(folder, name), 'x\n');
    // A session cannot widen the list, because the commit it started at decides.
    writeFileSync(join(folder, '.skilled/.bots/cloud-throwaway'), '*\n');
    const refused = await run(world, { action: 'remove', target: 'demo-1' });
    expect(refused.code).toBe(2);
    expect(refused.stderr).not.toContain('state/');
    expect(refused.stderr).not.toContain('hook.log');
    for (const kept of ['ignored folder mixed/', 'ignored file twin.log', 'uncommitted file free.txt', 'ignored file other.log', 'uncommitted file .skilled/.bots/cloud-throwaway']) expect(refused.stderr).toContain(kept);
    gitIn(folder, ['checkout', '-q', '--', '.skilled/.bots/cloud-throwaway'], world.gitEnv);
    for (const name of ['mixed/notes.md', 'tw\u0001in.log', 'free.txt', 'other.log']) unlinkSync(join(folder, name));
    const removed = await run(world, { action: 'remove', target: 'demo-1' });
    expect(removed.code, removed.stderr).toBe(0);
  });

  it('starts the session without project servers when their file is a link loop', async () => {
    const { world } = await storedWorld();
    symlinkSync('.mcp.json', join(world.macRepo, '.mcp.json'));
    commitSetup(world, 'true\n');
    const result = await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    expect(result.code, result.stdout + result.stderr).toBe(0);
    expect(startArgs(world)).not.toContain('--mcp-config');
  });

  it('starts the session after a failed setup and names the failure everywhere', async () => {
    const { world } = await storedWorld();
    commitSetup(world, 'echo first; echo "npm broke" >&2; exit 3\n', { '.mcp.json': '{"mcpServers":{}}\n' });
    const result = await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    expect(result.code, result.stdout + result.stderr).toBe(0);
    expect(result.stdout).toContain('note: the setup of the copy failed');
    expect(result.stdout).toContain('started demo-1');
    const args = startArgs(world);
    expect(args).not.toContain('--mcp-config');
    expect(args[args.indexOf('--append-system-prompt') + 1]).toContain(join('records', 'demo-1.setup.txt'));
    const list = await run(world, { action: 'list' });
    expect(list.stdout).toMatch(/demo-1 working .*\(setup failed\)/);
    const shown = await run(world, { action: 'show', target: 'demo-1' });
    expect(shown.stdout).toContain('reason setup failed\nlast lines of the setup:\nfirst\nnpm broke');
  });

  it('runs a setup from the Skilled folder and ends what it left running before the session starts', async () => {
    const { world } = await storedWorld();
    commitSetup(world, 'mkdir made; (sleep 2; echo late > made/late) &\n', {}, '.skilled/.bots/cloud-setup.sh');
    const result = await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    expect(result.code, result.stdout + result.stderr).toBe(0);
    expect(recordOf(world, 'demo-1').setup).toBe('ok');
    await new Promise((done) => setTimeout(done, 2500));
    expect(existsSync(join(jobFolderOf(world, 'demo-1'), 'made', 'late'))).toBe(false);
  });

  it('names a setup file that is a link instead of skipping it', async () => {
    const { world } = await storedWorld();
    commitSetup(world, 'true\n');
    unlinkSync(join(world.macRepo, '.bots-cloud-setup.sh'));
    symlinkSync('real.sh', join(world.macRepo, '.bots-cloud-setup.sh'));
    gitIn(world.macRepo, ['commit', '-q', '-am', 'link'], world.gitEnv);
    const result = await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    expect(result.code, result.stdout + result.stderr).toBe(0);
    const shown = await run(world, { action: 'show', target: 'demo-1' });
    expect(shown.stdout).toContain('.bots-cloud-setup.sh is not a regular file');
  });

  it('stops a setup that runs past its limit with all it started', async () => {
    const { world } = await storedWorld();
    world.fakeEnv.SKILLED_BOTS_CLOUD_SETUP_TIMEOUT_MS = '1500';
    commitSetup(world, 'mkdir made; (sleep 4; echo late > made/late) & wait\n');
    const result = await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    expect(result.code, result.stdout + result.stderr).toBe(0);
    expect(result.stdout).toContain('the setup of the copy failed');
    const shown = await run(world, { action: 'show', target: 'demo-1' });
    expect(shown.stdout).toContain('The setup was stopped after 2 seconds.');
    await new Promise((done) => setTimeout(done, 3000));
    expect(existsSync(join(jobFolderOf(world, 'demo-1'), 'made', 'late'))).toBe(false);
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
    expect(text.stdout).toMatch(/demo-1 working \d{4}-\d{2}-\d{2} \d{2}:\d{2}/);
    expect(text.stdout).not.toMatch(/demo-1 working \d{10,}/);
    expect(text.stdout).toContain('unfetched');
    const jsonRun = await run(world, { action: 'list', options: { json: true } });
    expect(jsonRun.code).toBe(0);
    const parsed = JSON.parse(jsonRun.stdout) as { jobs: Array<{ job: string; state: string; hasUnfetchedWork: boolean; startedAt: string }> };
    expect(parsed.jobs[0]).toMatchObject({ job: 'demo-1', state: 'working', hasUnfetchedWork: true });
    expect(parsed.jobs[0]?.startedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(Number.isNaN(Date.parse(parsed.jobs[0]?.startedAt ?? ''))).toBe(false);
  });

  it('gives each job its own state when all states stand side by side', async () => {
    const { world } = await storedWorld();
    const jobs = ['job-works', 'job-asks', 'job-finished', 'job-stopped', 'job-failed'];
    for (const name of jobs) {
      const started = await run(world, { action: 'start', options: { name } }, { runOptions: { input: 'work' } });
      expect(started.code, started.stdout + started.stderr).toBe(0);
    }
    setFakeState(world, 'job-asks', 'blocked', 'permission to run a command');
    setFakeState(world, 'job-finished', 'done');
    setFakeState(world, 'job-failed', 'failed');
    const stopped = await run(world, { action: 'stop', target: 'job-stopped' });
    expect(stopped.code, stopped.stdout + stopped.stderr).toBe(0);
    const expected = {
      'job-works': 'working',
      'job-asks': 'asks',
      'job-finished': 'finished',
      'job-stopped': 'stopped',
      'job-failed': 'failed',
    };
    const jsonRun = await run(world, { action: 'list', options: { json: true } });
    expect(jsonRun.code, jsonRun.stdout + jsonRun.stderr).toBe(0);
    const parsed = JSON.parse(jsonRun.stdout) as { jobs: Array<{ job: string; state: string }> };
    expect(parsed.jobs).toHaveLength(jobs.length);
    expect(Object.fromEntries(parsed.jobs.map((row) => [row.job, row.state]))).toEqual(expected);
    const text = await run(world, { action: 'list' });
    for (const [job, state] of Object.entries(expected)) expect(text.stdout).toContain(`${job} ${state}`);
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
    expect(shown.stdout).toContain('last answers:');
    expect(shown.stdout).toContain('first answer');
    expect(shown.stdout).toContain('red line');
    expect(shown.stdout).toContain('third answer');
    expect(shown.stdout).not.toContain('line one');
    expect(shown.stdout).not.toContain('\u001b');
  });

  it('gives needs cleaned to one line in list json and show', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    setFakeState(world, 'demo-1', 'blocked');
    const shortId = String(recordOf(world, 'demo-1').agentId);
    writeNeeds(world, shortId, '\u001b[31mlogin\u001b[0m required\tnow\napprove something else');
    const jsonRun = await run(world, { action: 'list', options: { json: true } });
    expect(jsonRun.code, jsonRun.stdout + jsonRun.stderr).toBe(0);
    const parsed = JSON.parse(jsonRun.stdout) as { jobs: Array<{ job: string; needs: string | null }> };
    expect(parsed.jobs[0]?.needs).toBe('login required now');
    const shown = await run(world, { action: 'show', target: 'demo-1' });
    expect(shown.code, shown.stdout + shown.stderr).toBe(0);
    expect(shown.stdout).toContain('waiting login required now');
    expect(shown.stdout).not.toContain('\u001b');
    expect(shown.stdout).not.toContain('\t');
    expect(shown.stdout).not.toContain('approve something else');
  });

  it('reads a waiting job without a process as stopped', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    setFakeState(world, 'demo-1', 'blocked');
    expect((await run(world, { action: 'list' })).stdout).toContain('demo-1 asks');
    appendFakeEvent(world, { event: 'stop', ref: String(recordOf(world, 'demo-1').agentId) });
    setFakeState(world, 'demo-1', 'blocked');
    expect((await run(world, { action: 'list' })).stdout).toContain('demo-1 stopped');
  });

  it('reads a job touched before a container restart as stopped', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    setFakeState(world, 'demo-1', 'failed');
    const restarted: CloudTransport = async (request) => {
      const result = request.producer !== undefined ? await localRunProducer(world, request) : localRun(world, request);
      if (request.verb !== 'listdata' || result.status !== 0) return result;
      const data = JSON.parse(result.stdout.toString('utf8')) as Record<string, unknown>;
      data.containerStartedAt = new Date(Date.now() + 3600_000).toISOString();
      return { ...result, stdout: Buffer.from(JSON.stringify(data)) };
    };
    const listed = await run(world, { action: 'list' }, { runOptions: { transport: restarted } });
    expect(listed.stdout).toContain('demo-1 stopped');
  });

  it('does not crash on a session without a record', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    appendFakeEvent(world, { event: 'start', id: 'agent-ghost', sessionId: '00000000-0000-4000-8000-0000000000aa', name: 'ghost-job', cwd: '/srv/agents/jobs/ghost-job', startedAt: Date.now(), kind: 'background', at: 0 });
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

  it('shows a folder without a record and keeps its name blocked', async () => {
    const { world } = await storedWorld();
    mkdirSync(join(world.agentsRoot, 'jobs', 'orphan-job'), { recursive: true });
    const listed = await run(world, { action: 'list' });
    expect(listed.code, listed.stdout + listed.stderr).toBe(0);
    expect(listed.stdout).toContain('orphan-job failed');
    const started = await run(world, { action: 'start', options: { name: 'orphan-job' } }, { runOptions: { input: 'work' } });
    expect(started.code).toBe(2);
    expect(started.stderr).toContain('already exists');
    expect(existsSync(join(world.agentsRoot, 'jobs', 'orphan-job'))).toBe(true);
    const removed = await run(world, { action: 'remove', target: 'orphan-job', options: { yes: true } });
    expect(removed.code, removed.stdout + removed.stderr).toBe(0);
    expect(existsSync(join(world.agentsRoot, 'jobs', 'orphan-job'))).toBe(false);
  });

  it('marks a job with an unreadable copy as unfetched in the list', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    writeFileSync(join(jobFolderOf(world, 'demo-1'), '.git', 'HEAD'), 'garbage\n');
    const listed = await run(world, { action: 'list', options: { json: true } });
    expect(listed.code, listed.stdout + listed.stderr).toBe(0);
    const parsed = JSON.parse(listed.stdout) as { jobs: Array<{ job: string; hasUnfetchedWork: boolean }> };
    expect(parsed.jobs[0]).toMatchObject({ job: 'demo-1', hasUnfetchedWork: true });
  });

  it('reads several copies at once, keeps each answer with its job and gives a cold disk time', async () => {
    const { world } = await storedWorld();
    const names = ['demo-1', 'demo-2', 'demo-3', 'demo-4', 'demo-5', 'demo-6'];
    for (const name of names) await run(world, { action: 'start', options: { name } }, { runOptions: { input: 'work' } });
    writeFileSync(join(jobFolderOf(world, 'demo-2'), 'only-two.txt'), 'two\n');
    writeFileSync(join(jobFolderOf(world, 'demo-6'), 'only-six.txt'), 'six\n');
    writeFileSync(join(jobFolderOf(world, 'demo-4'), '.git', 'HEAD'), 'garbage\n');
    let limit = 0;
    let records: Array<{ job: string; dirtyFiles: string[]; dirtyError: string | null }> = [];
    const watched: CloudTransport = async (request) => {
      const result = localRun(world, request);
      if (request.verb === 'listdata') {
        limit = request.timeoutMs;
        records = (JSON.parse(result.stdout.toString('utf8')) as { records: typeof records }).records;
      }
      return result;
    };
    const listed = await run(world, { action: 'list' }, { runOptions: { transport: watched } });
    expect(listed.code, listed.stdout + listed.stderr).toBe(0);
    const dirty = Object.fromEntries(records.map((record) => [record.job, record.dirtyFiles]));
    expect(dirty).toEqual({ 'demo-1': [], 'demo-2': ['only-two.txt'], 'demo-3': [], 'demo-4': [], 'demo-5': [], 'demo-6': ['only-six.txt'] });
    expect(records.filter((record) => record.dirtyError !== null).map((record) => record.job)).toEqual(['demo-4']);
    expect(limit).toBeGreaterThanOrEqual(300_000);
  });

  it('marks a side branch with unfetched commits in the list', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    const folder = jobFolderOf(world, 'demo-1');
    gitIn(folder, ['checkout', '-q', '-b', 'side-work'], serverGitEnv(world));
    commitInCopy(world, 'demo-1', { 'side.txt': 'side\n' }, 'side work');
    gitIn(folder, ['checkout', '-q', 'cloud/demo-1'], serverGitEnv(world));
    const listed = await run(world, { action: 'list', options: { json: true } });
    expect(listed.code, listed.stdout + listed.stderr).toBe(0);
    const parsed = JSON.parse(listed.stdout) as { jobs: Array<{ job: string; hasUnfetchedWork: boolean }> };
    expect(parsed.jobs[0]).toMatchObject({ job: 'demo-1', hasUnfetchedWork: true });
  });

  it('fails the list instead of reading stopped when the session list fails', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    world.fakeEnv.FAKE_CLAUDE_AGENTS_FAIL = '1';
    const listed = await run(world, { action: 'list' });
    expect(listed.code).toBe(1);
    expect(listed.stderr).toContain('session list could not be read');
    expect(listed.stdout).not.toContain('stopped');
  });

  it('names the target at once when the server cannot be reached', async () => {
    const { world } = await storedWorld();
    const seen: string[] = [];
    const downTransport: CloudTransport = async (request) => {
      seen.push(request.verb);
      return { status: null, stdout: Buffer.alloc(0), stderr: 'ssh: connect to host: Connection timed out' };
    };
    const listed = await run(world, { action: 'list' }, { runOptions: { transport: downTransport } });
    expect(listed.code).toBe(1);
    expect(listed.stderr).toContain('could not reach operator@server.example');
    expect(seen).toEqual(['listdata']);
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

  it('stops and removes a copy when a resume starts one instead', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    setFakeState(world, 'demo-1', 'done');
    const before = String(recordOf(world, 'demo-1').sessionId);
    world.fakeEnv.FAKE_CLAUDE_RESUME_COPY = '1';
    const told = await run(world, { action: 'tell', target: 'demo-1' }, { runOptions: { input: 'again' } });
    expect(told.code).toBe(1);
    expect(told.stderr).toContain('a copy of the session started instead');
    expect(String(recordOf(world, 'demo-1').sessionId)).toBe(before);
    expect(fakeEvents(world).filter((event) => event.event === 'rm')).toMatchObject([{ event: 'rm', ref: '00000002' }]);
  });

  it('tells with no flags and the full session id only', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    setFakeState(world, 'demo-1', 'done');
    const before = String(recordOf(world, 'demo-1').sessionId);
    const told = await run(world, { action: 'tell', target: 'demo-1' }, { runOptions: { input: 'follow up please' } });
    expect(told.code, told.stdout + told.stderr).toBe(0);
    const resume = fakeLog(world).find((entry) => entry.args.includes('--resume'));
    expect(resume?.args).toEqual(['--bg', '--resume', before, '--', 'follow up please']);
  });

  it('continues a blocked row that has no process', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    const before = String(recordOf(world, 'demo-1').sessionId);
    appendFakeEvent(world, { event: 'stop', ref: String(recordOf(world, 'demo-1').agentId) });
    setFakeState(world, 'demo-1', 'blocked');
    const told = await run(world, { action: 'tell', target: 'demo-1' }, { runOptions: { input: 'go on without a process' } });
    expect(told.code, told.stdout + told.stderr).toBe(0);
    expect(String(recordOf(world, 'demo-1').sessionId)).toBe(before);
  });

  it('names what a session needs when a tell wakes it only to wait again', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    appendFakeEvent(world, { event: 'stop', ref: String(recordOf(world, 'demo-1').agentId) });
    setFakeState(world, 'demo-1', 'blocked');
    writeNeeds(world, String(recordOf(world, 'demo-1').agentId), 'login required');
    world.fakeEnv.FAKE_CLAUDE_RESUME_BLOCKED_NO_PID = '1';
    const told = await run(world, { action: 'tell', target: 'demo-1' }, { runOptions: { input: 'go on' } });
    expect(told.code).toBe(1);
    expect(told.stderr).toContain('could not be found with a process');
    expect(told.stderr).toContain('login required');
  }, 30_000);

  it('P1-3 takes over a job lock whose holder is dead at once', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    setFakeState(world, 'demo-1', 'done');
    const dead = spawnSync(process.execPath, ['-e', '']);
    const deadPid = dead.pid;
    expect(deadPid).toBeGreaterThan(0);
    const newLock = join(world.agentsRoot, 'records', 'demo-1.lock');
    writeLock(newLock, deadPid as number, 'ps:Mon Jan  1 00:00:00 2000');
    const told = await run(world, { action: 'tell', target: 'demo-1' }, { runOptions: { input: 'more' } });
    expect(told.code, told.stdout + told.stderr).toBe(0);
    expect(fakeLog(world).filter((entry) => entry.args.includes('--resume'))).toHaveLength(1);
  });

  it('lets one waiter at a time in when several take over the same dead lock', async () => {
    const dir = tempDir('bots-cloud-lock-');
    const source = readFileSync(SERVER_SCRIPT, 'utf8');
    const helperOnly = source.replace(/\nmain\(\);\n?$/, '\nmodule.exports = { acquireLock };\n');
    expect(helperOnly).not.toBe(source);
    writeFileSync(join(dir, 'lock.cjs'), helperOnly);
    // Each waiter pauses before its renames, so all of them have judged the
    // same dead holder before the first one replaces it.
    writeFileSync(join(dir, 'waiter.cjs'), [
      "const fs = require('node:fs');",
      "const { acquireLock } = require('./lock.cjs');",
      'const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);',
      'const rename = fs.renameSync;',
      'fs.renameSync = (from, to) => { sleep(Number(process.argv[2])); return rename.call(fs, from, to); };',
      "const release = acquireLock('race.lock', { deadlineMs: 20000, makeError: () => new Error('timed out') });",
      "fs.appendFileSync('log', `in ${process.pid}\\n`);",
      'sleep(500);',
      "fs.appendFileSync('log', `out ${process.pid}\\n`);",
      'release();',
    ].join('\n'));
    const deadPid = spawnSync(process.execPath, ['-e', '']).pid as number;
    writeLock(join(dir, 'race.lock'), deadPid, 'ps:Mon Jan  1 00:00:00 2000');
    const codes = await Promise.all([20, 150, 300, 450].map((delay) => new Promise<number | null>((resolvePromise) => {
      spawn(process.execPath, ['waiter.cjs', String(delay)], { cwd: dir, stdio: 'ignore' }).on('close', resolvePromise);
    })));
    expect(codes).toEqual([0, 0, 0, 0]);
    const lines = readFileSync(join(dir, 'log'), 'utf8').trim().split('\n');
    expect(lines).toHaveLength(8);
    for (let index = 0; index < lines.length; index += 2) {
      expect(lines[index + 1], lines.join(', ')).toBe(lines[index]?.replace('in ', 'out '));
    }
    expect(existsSync(join(dir, 'race.lock'))).toBe(false);
  }, 30_000);

  it('P1-3 waits for a living job lock holder and never robs it', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    setFakeState(world, 'demo-1', 'done');
    const holder = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 30000)'], { stdio: 'ignore' });
    try {
      expect(holder.pid).toBeGreaterThan(0);
      const lockedPid = holder.pid as number;
      const startedAt = processStartForTest(lockedPid);
      const lockDir = join(world.agentsRoot, 'records', 'demo-1.lock');
      const holderEntry = writeLock(lockDir, lockedPid, startedAt ?? '');
      const spawned = spawnServer(world, 'tell', ['demo-1', '4'], Buffer.from('more'));
      const stillWaiting = await waitFor(() => false, 1500).then(() => !spawned.finished());
      expect(stillWaiting).toBe(true);
      expect(existsSync(lockDir)).toBe(true);
      expect(existsSync(holderEntry)).toBe(true);
      holder.kill('SIGKILL');
      const done = await spawned.done;
      expect(done.code, done.stdout + done.stderr).toBe(0);
      expect(fakeLog(world).filter((entry) => entry.args.includes('--resume'))).toHaveLength(1);
    } finally {
      try { holder.kill('SIGKILL'); } catch { /* Already gone. */ }
    }
  }, 60_000);

  it('fails a tell instead of guessing when the session list fails', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    world.fakeEnv.FAKE_CLAUDE_AGENTS_FAIL = '1';
    const told = await run(world, { action: 'tell', target: 'demo-1' }, { runOptions: { input: 'more' } });
    expect(told.code).toBe(1);
    expect(told.stderr).toContain('session list could not be read');
    expect(fakeLog(world).filter((entry) => entry.args.includes('--resume'))).toHaveLength(0);
  });

  it('adds a next step to a server refusal without one and leaves one that has it alone', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    rmSync(jobFolderOf(world, 'demo-1'), { recursive: true, force: true });
    const gone = await run(world, { action: 'fetch', target: 'demo-1' });
    expect(gone.code).toBe(1);
    expect(gone.stderr).toContain('job demo-1 has no copy on the server. Run bots cloud list');
    const unknown = await run(world, { action: 'fetch', target: 'no-such-job' });
    expect(unknown.code).toBe(1);
    expect(unknown.stderr.match(/Run bots cloud/g)).toHaveLength(1);
  });

  it('refuses a tell through a linked job folder', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'job-a' } }, { runOptions: { input: 'one' } });
    await run(world, { action: 'start', options: { name: 'job-b' } }, { runOptions: { input: 'two' } });
    renameSync(jobFolderOf(world, 'job-a'), join(world.base, 'moved-a'));
    symlinkSync(jobFolderOf(world, 'job-b'), jobFolderOf(world, 'job-a'), 'dir');
    const told = await run(world, { action: 'tell', target: 'job-a' }, { runOptions: { input: 'more' } });
    expect(told.code).not.toBe(0);
    expect(told.stderr).toContain('not a plain folder');
    expect(fakeLog(world).filter((entry) => entry.args.includes('--resume'))).toHaveLength(0);
  });

  it('delivers a large tell through a file beside the record', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    setFakeState(world, 'demo-1', 'done');
    const message = 'y'.repeat(150 * 1024);
    const told = await run(world, { action: 'tell', target: 'demo-1' }, { runOptions: { input: Buffer.from(message) } });
    expect(told.code, told.stdout + told.stderr).toBe(0);
    const resume = fakeLog(world).find((entry) => entry.args.includes('--resume'));
    const prompt = resume?.args[resume.args.length - 1] ?? '';
    expect(prompt).toContain('Read that file completely');
    const messageFile = prompt.slice(1).split('\n')[0] ?? '';
    expect(messageFile).toBe(join(world.agentsRoot, 'records', 'demo-1.message.txt'));
    expect(readFileSync(messageFile, 'utf8')).toBe(message);
    expect(gitOut(jobFolderOf(world, 'demo-1'), ['status', '--porcelain'], serverGitEnv(world)).trim()).toBe('');
  });

  it('removes a resumed copy whose row shows only after two seconds and fails', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    setFakeState(world, 'demo-1', 'done');
    const before = String(recordOf(world, 'demo-1').sessionId);
    await new Promise((resolvePromise) => { setTimeout(resolvePromise, 2100); });
    world.fakeEnv.FAKE_CLAUDE_RESUME_COPY = '1';
    world.fakeEnv.FAKE_CLAUDE_ROW_DELAY_MS = '2000';
    const told = await run(world, { action: 'tell', target: 'demo-1' }, { runOptions: { input: 'again' } });
    expect(told.code).toBe(1);
    expect(told.stderr).toContain('a copy of the session started instead');
    expect(String(recordOf(world, 'demo-1').sessionId)).toBe(before);
    expect(fakeEvents(world).filter((event) => event.event === 'rm')).toMatchObject([{ event: 'rm', ref: '00000002' }]);
  }, 30_000);

  it('opens only on a terminal and attaches there', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    const noTty = await run(world, { action: 'open', target: 'demo-1' });
    expect(noTty.code).toBe(2);
    expect(noTty.stderr).toContain('needs a terminal');
    const tty = await run(world, { action: 'open', target: 'demo-1' }, { io: { stdinTty: true, stdoutTty: true } });
    expect(tty.code, tty.stdout + tty.stderr).toBe(0);
    expect(tty.stdout).toContain('attached 00000001');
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
    expect(fetched.stdout).toContain(`git diff --name-only ${headBefore}..refs/cloud/demo-1`);
    expect(fetched.stdout).toContain('4 changed files in all');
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
      if (request.verb !== 'fetchpack' || result.status !== 0 || request.outputFile === undefined) return result;
      const bytes = readFileSync(request.outputFile);
      writeFileSync(request.outputFile, bytes.subarray(0, Math.floor(bytes.length / 2)));
      return result;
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

  it('streams the fetch package into a temp file', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    commitInCopy(world, 'demo-1', { 'new.txt': 'new\n' }, 'server work');
    let seenFile = '';
    let seenBytes = 0;
    const watching: CloudTransport = async (request) => {
      const result = request.producer !== undefined ? await localRunProducer(world, request) : localRun(world, request);
      if (request.verb === 'fetchpack' && request.outputFile !== undefined) {
        seenFile = request.outputFile;
        seenBytes = statSync(request.outputFile).size;
      }
      return result;
    };
    const fetched = await run(world, { action: 'fetch', target: 'demo-1' }, { runOptions: { transport: watching } });
    expect(fetched.code, fetched.stdout + fetched.stderr).toBe(0);
    expect(seenBytes).toBeGreaterThan(0);
    expect(seenFile).toContain('bots-cloud-');
    expect(existsSync(seenFile)).toBe(false);
  });
});

describe('cloud remove', () => {
  it.skipIf(!existsSync('/proc/self/cwd'))('ends a helper that outlived the session, and never the service of all jobs', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    const folder = jobFolderOf(world, 'demo-1');
    const helper = spawn(process.execPath, ['-e', `
      const fs = require('node:fs');
      process.on('SIGTERM', () => setTimeout(() => {
        fs.mkdirSync('${folder}/state', { recursive: true });
        fs.writeFileSync('${folder}/state/last.json', '{}');
        process.exit(0);
      }, 300));
      setInterval(() => {}, 1000);
      console.log('up');
    `], { cwd: folder, stdio: ['ignore', 'pipe', 'inherit'] });
    const service = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)', 'daemon', 'run'], { cwd: folder, stdio: 'ignore' });
    try {
      const ended = new Promise((done) => { helper.once('exit', done); });
      await new Promise((up) => { helper.stdout.once('data', up); });
      const removed = await run(world, { action: 'remove', target: 'demo-1', options: { yes: true } });
      expect(removed.code, removed.stdout + removed.stderr).toBe(0);
      expect(await ended).toBe(0);
      expect(existsSync(folder)).toBe(false);
      expect([service.exitCode, service.signalCode]).toEqual([null, null]);
    } finally {
      service.kill('SIGKILL');
      helper.kill('SIGKILL');
    }
  });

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
    const probe = spawnSync('git', ['-C', bare, 'rev-parse', '--verify', 'refs/cloud-base/demo-1'], { env: world.gitEnv, encoding: 'utf8' });
    expect(probe.status).not.toBe(0);
    expect(fakeEvents(world).find((event) => event.event === 'rm')).toMatchObject({ event: 'rm', ref: '00000001' });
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

  it('keeps a job when a git read fails during removal', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    writeFileSync(join(jobFolderOf(world, 'demo-1'), '.git', 'HEAD'), 'garbage\n');
    const removed = await run(world, { action: 'remove', target: 'demo-1', options: { yes: true } });
    expect(removed.code).not.toBe(0);
    expect(removed.stderr).toContain('could not be read');
    expect(existsSync(jobFolderOf(world, 'demo-1'))).toBe(true);
  });

  it('keeps a job with more than 200 changed files and says so', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    for (let index = 0; index < 205; index += 1) writeFileSync(join(jobFolderOf(world, 'demo-1'), `file-${index}.txt`), 'x\n');
    const removed = await run(world, { action: 'remove', target: 'demo-1' });
    expect(removed.code).toBe(2);
    expect(removed.stderr).toContain('would lose');
    expect(removed.stderr).toContain('more');
    expect(existsSync(jobFolderOf(world, 'demo-1'))).toBe(true);
  });

  it('P0-1 names a branch whose name sits outside the plain pattern', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    gitIn(jobFolderOf(world, 'demo-1'), ['checkout', '-q', '-b', 'feat+plus.test'], serverGitEnv(world));
    commitInCopy(world, 'demo-1', { 'odd.txt': 'odd\n' }, 'odd work');
    gitIn(jobFolderOf(world, 'demo-1'), ['checkout', '-q', 'cloud/demo-1'], serverGitEnv(world));
    const removed = await run(world, { action: 'remove', target: 'demo-1' });
    expect(removed.code).toBe(2);
    expect(removed.stderr).toContain('branch feat+plus.test');
    expect(existsSync(jobFolderOf(world, 'demo-1'))).toBe(true);
    const other = await run(world, { action: 'start', options: { name: 'other-job' } }, { runOptions: { input: 'other' } });
    expect(other.code).toBe(0);
    const otherRecord = join(world.agentsRoot, 'records', 'other-job.json');
    const recordBefore = readFileSync(otherRecord, 'utf8');
    const dashBranch = `--output=${realpathSync(otherRecord)}`;
    gitIn(jobFolderOf(world, 'demo-1'), ['checkout', '-q', '-b', 'dash-work'], serverGitEnv(world));
    const dashTip = commitInCopy(world, 'demo-1', { 'dash.txt': 'dash\n' }, 'dash work');
    gitIn(jobFolderOf(world, 'demo-1'), ['update-ref', `refs/heads/${dashBranch}`, dashTip], serverGitEnv(world));
    gitIn(jobFolderOf(world, 'demo-1'), ['checkout', '-q', 'cloud/demo-1'], serverGitEnv(world));
    gitIn(jobFolderOf(world, 'demo-1'), ['branch', '-D', '-q', 'dash-work'], serverGitEnv(world));
    const listed = await run(world, { action: 'list', options: { json: true } });
    expect(listed.code, listed.stdout + listed.stderr).toBe(0);
    expect(readFileSync(otherRecord, 'utf8')).toBe(recordBefore);
    const parsed = JSON.parse(listed.stdout) as { jobs: Array<{ job: string }> };
    expect(parsed.jobs.map((row) => row.job)).toContain('other-job');
    const refused = await run(world, { action: 'remove', target: 'demo-1' });
    expect(refused.code).toBe(2);
    expect(refused.stderr).toContain('branch --output=');
    expect(readFileSync(otherRecord, 'utf8')).toBe(recordBefore);
  }, 60_000);

  it('names two stashes as lost work', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    const folder = jobFolderOf(world, 'demo-1');
    writeFileSync(join(folder, 'README.md'), 'first stash\n');
    gitIn(folder, ['stash', 'push', '-q', '-m', 'one'], serverGitEnv(world));
    writeFileSync(join(folder, 'README.md'), 'second stash\n');
    gitIn(folder, ['stash', 'push', '-q', '-m', 'two'], serverGitEnv(world));
    const removed = await run(world, { action: 'remove', target: 'demo-1' });
    expect(removed.code).toBe(2);
    expect(removed.err.filter((line) => line.startsWith('lost stash'))).toHaveLength(2);
    expect(existsSync(folder)).toBe(true);
  });

  it('names a tag as lost work', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    commitInCopy(world, 'demo-1', { 'tagged.txt': 'tagged\n' }, 'tagged work');
    gitIn(jobFolderOf(world, 'demo-1'), ['tag', 'v-test'], serverGitEnv(world));
    const removed = await run(world, { action: 'remove', target: 'demo-1' });
    expect(removed.code).toBe(2);
    expect(removed.stderr).toContain('tag v-test');
    expect(existsSync(jobFolderOf(world, 'demo-1'))).toBe(true);
  });

  it('names a detached commit as lost work', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    commitInCopy(world, 'demo-1', { 'base.txt': 'base\n' }, 'base work');
    gitIn(jobFolderOf(world, 'demo-1'), ['checkout', '-q', '--detach', 'HEAD'], serverGitEnv(world));
    commitInCopy(world, 'demo-1', { 'detached.txt': 'detached\n' }, 'detached work');
    const removed = await run(world, { action: 'remove', target: 'demo-1' });
    expect(removed.code).toBe(2);
    expect(removed.stderr).toContain('detached commit');
    expect(existsSync(jobFolderOf(world, 'demo-1'))).toBe(true);
  });

  it('names work in a linked worktree as lost work', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    const linked = join(world.base, 'linked-out');
    gitIn(jobFolderOf(world, 'demo-1'), ['worktree', 'add', '-q', linked], serverGitEnv(world));
    writeFileSync(join(linked, 'linked-dirty.txt'), 'dirty in linked\n');
    const removed = await run(world, { action: 'remove', target: 'demo-1' });
    expect(removed.code).toBe(2);
    expect(removed.stderr).toContain('linked-dirty.txt');
    expect(removed.stderr).toContain('linked worktree');
    expect(existsSync(jobFolderOf(world, 'demo-1'))).toBe(true);
  });

  it('removes nothing when file content changes between the question and the removal', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    writeFileSync(join(jobFolderOf(world, 'demo-1'), 'README.md'), 'before\n');
    const racing: CloudTransport = async (request) => {
      if (request.verb === 'remove') writeFileSync(join(jobFolderOf(world, 'demo-1'), 'README.md'), 'after\n');
      return localRun(world, request);
    };
    const removed = await run(world, { action: 'remove', target: 'demo-1', options: { yes: true } }, { runOptions: { transport: racing } });
    expect(removed.code).toBe(2);
    expect(removed.stderr).toContain('changed on the server');
    expect(existsSync(jobFolderOf(world, 'demo-1'))).toBe(true);
  });

  it('keeps a job whose session does not stop', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    world.fakeEnv.FAKE_CLAUDE_STOP_NOOP = '1';
    const removed = await run(world, { action: 'remove', target: 'demo-1', options: { yes: true } });
    expect(removed.code).toBe(1);
    expect(removed.stderr).toContain('did not stop');
    expect(existsSync(jobFolderOf(world, 'demo-1'))).toBe(true);
    expect(existsSync(join(world.agentsRoot, 'records', 'demo-1.json'))).toBe(true);
  }, 30_000);

  it('names an ignored file and counts rebuilt folders as lost work', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    const folder = jobFolderOf(world, 'demo-1');
    writeFileSync(join(folder, '.gitignore'), 'secret.log\nnode_modules/\n');
    gitIn(folder, ['add', '.gitignore'], serverGitEnv(world));
    gitIn(folder, ['commit', '-q', '-m', 'ignore rules'], serverGitEnv(world));
    writeFileSync(join(folder, 'secret.log'), 'secret\n');
    mkdirSync(join(folder, 'node_modules'), { recursive: true });
    writeFileSync(join(folder, 'node_modules', 'pkg.js'), 'pkg\n');
    const removed = await run(world, { action: 'remove', target: 'demo-1' });
    expect(removed.code).toBe(2);
    expect(removed.stderr).toContain('ignored file secret.log');
    expect(removed.stderr).toContain('ignored folder node_modules/');
    expect(removed.stderr).toContain('1 file');
    expect(removed.stderr).not.toContain('node_modules/pkg.js');
    expect(existsSync(folder)).toBe(true);
  });

  it('P1-7 counts ignored folder files by name and refuses when their contents change before removal', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    const folder = jobFolderOf(world, 'demo-1');
    writeFileSync(join(folder, '.gitignore'), 'build/\n');
    gitIn(folder, ['add', '.gitignore'], serverGitEnv(world));
    gitIn(folder, ['commit', '-q', '-m', 'ignore build'], serverGitEnv(world));
    mkdirSync(join(folder, 'build', 'sub'), { recursive: true });
    writeFileSync(join(folder, 'build', 'a.txt'), 'one\n');
    writeFileSync(join(folder, 'build', 'sub', 'b.txt'), 'two\n');
    const refused = await run(world, { action: 'remove', target: 'demo-1' });
    expect(refused.code).toBe(2);
    expect(refused.stderr).toContain('ignored folder build/');
    expect(refused.stderr).toContain('2 files');
    expect(refused.stderr).not.toContain('build/a.txt');
    expect(refused.stderr).not.toContain('build/sub/b.txt');
    const racing: CloudTransport = async (request) => {
      if (request.verb === 'remove') {
        writeFileSync(join(folder, 'build', 'a.txt'), 'changed\n');
        writeFileSync(join(folder, 'build', 'new.txt'), 'new\n');
      }
      return localRun(world, request);
    };
    const removed = await run(world, { action: 'remove', target: 'demo-1', options: { yes: true } }, { runOptions: { transport: racing } });
    expect(removed.code).toBe(2);
    expect(removed.stderr).toContain('changed on the server');
    expect(readFileSync(join(folder, 'build', 'new.txt'), 'utf8')).toBe('new\n');
  });

  it.skipIf(process.getuid?.() === 0)('keeps a job whose ignored folder holds a folder it cannot read', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    const folder = jobFolderOf(world, 'demo-1');
    writeFileSync(join(folder, '.git', 'info', 'exclude'), 'build/\n');
    const locked = join(folder, 'build', 'locked');
    mkdirSync(locked, { recursive: true });
    writeFileSync(join(locked, 'secret.txt'), 'work\n');
    chmodSync(locked, 0o000);
    try {
      const removed = await run(world, { action: 'remove', target: 'demo-1', options: { yes: true } });
      expect(removed.code).toBe(1);
      expect(removed.stderr).toContain('build/locked in this copy could not be read');
    } finally {
      chmodSync(locked, 0o755);
    }
    expect(readFileSync(join(locked, 'secret.txt'), 'utf8')).toBe('work\n');
  });

  it('P1-1 removes a job whose last row has no pid after a restart', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    appendFakeEvent(world, { event: 'stop', ref: String(recordOf(world, 'demo-1').agentId) });
    setFakeState(world, 'demo-1', 'working');
    const removed = await run(world, { action: 'remove', target: 'demo-1', options: { yes: true } });
    expect(removed.code, removed.stdout + removed.stderr).toBe(0);
    expect(existsSync(jobFolderOf(world, 'demo-1'))).toBe(false);
    expect(existsSync(join(world.agentsRoot, 'records', 'demo-1.json'))).toBe(false);
  });

  it('removes and stops a job after the background service ended, and ends the service it started', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    world.fakeEnv.FAKE_CLAUDE_SERVICE_IDLE = '1';
    const stopped = await run(world, { action: 'stop', target: 'demo-1' });
    expect(stopped.code, stopped.stderr).toBe(0);
    expect(stopped.stdout).toContain('stopped demo-1.');
    const again = await run(world, { action: 'stop', target: 'demo-1' });
    expect(again.code, again.stderr).toBe(0);
    expect(again.stdout).toContain('is not running');
    const removed = await run(world, { action: 'remove', target: 'demo-1', options: { yes: true } });
    expect(removed.code, removed.stderr).toBe(0);
    expect(existsSync(jobFolderOf(world, 'demo-1'))).toBe(false);
    await expect.poll(() => existsSync(join(world.serverHome, '.fake-claude', 'service.pid')), { timeout: 5_000 }).toBe(false);
  });

  it('removes a job whose session entry is already gone', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    appendFakeEvent(world, { event: 'rm', ref: String(recordOf(world, 'demo-1').agentId) });
    const removed = await run(world, { action: 'remove', target: 'demo-1', options: { yes: true } });
    expect(removed.code, removed.stderr).toBe(0);
    expect(existsSync(jobFolderOf(world, 'demo-1'))).toBe(false);
  });

  it('P0-2 removes nothing when the record changes between the question and the removal', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    const racing: CloudTransport = async (request) => {
      if (request.verb === 'remove') {
        const record = recordOf(world, 'demo-1');
        record.startedAt = '2000-01-01T00:00:00.000Z';
        record.lastActivityAt = '2000-01-01T00:00:00.000Z';
        writeFileSync(join(world.agentsRoot, 'records', 'demo-1.json'), `${JSON.stringify(record)}\n`);
      }
      return localRun(world, request);
    };
    const removed = await run(world, { action: 'remove', target: 'demo-1', options: { yes: true } }, { runOptions: { transport: racing } });
    expect(removed.code).toBe(2);
    expect(removed.stderr).toContain('changed on the server');
    expect(existsSync(jobFolderOf(world, 'demo-1'))).toBe(true);
    expect(existsSync(join(world.agentsRoot, 'records', 'demo-1.json'))).toBe(true);
  });

  it('P0-2 holds the job lock through removal so a start between folder and record deletion stays consistent', async () => {
    const { world } = await storedWorld();
    const started = await run(world, { action: 'start', options: { name: 'racejob' } }, { runOptions: { input: 'first' } });
    expect(started.code).toBe(0);
    const project = cloudProjectName(realpathSync(world.macRepo));
    const head = gitOut(world.macRepo, ['rev-parse', 'HEAD'], world.gitEnv).trim();
    const info = spawnSync(process.execPath, [SERVER_SCRIPT, 'removeinfo', 'racejob'], { env: serverEnv(world), encoding: 'utf8', timeout: 60_000 });
    expect(info.status, String(info.stderr)).toBe(0);
    const fingerprint = (JSON.parse(String(info.stdout)) as { fingerprint: string }).fingerprint;
    const trustLock = join(world.serverHome, '.claude.json.lock');
    mkdirSync(trustLock, { recursive: true });
    const removing = spawnServer(world, 'remove', ['racejob', fingerprint]);
    const folderGone = await waitFor(() => !existsSync(jobFolderOf(world, 'racejob')));
    expect(folderGone).toBe(true);
    expect(existsSync(join(world.agentsRoot, 'records', 'racejob.json'))).toBe(true);
    const task = 'fresh work';
    const starting = spawnServer(world, 'start', [project, 'racejob', head, String(Buffer.byteLength(task)), '1'], framedTask(task));
    await new Promise((resolvePromise) => { setTimeout(resolvePromise, 1000); });
    expect(starting.finished()).toBe(false);
    rmSync(trustLock, { recursive: true, force: true });
    const removeDone = await removing.done;
    expect(removeDone.code, removeDone.stdout + removeDone.stderr).toBe(0);
    const startDone = await starting.done;
    expect(startDone.code, startDone.stdout + startDone.stderr).toBe(0);
    const record = recordOf(world, 'racejob');
    expect(record.phase).toBe('running');
    expect(record.agentId).toBe('00000002');
    expect(existsSync(jobFolderOf(world, 'racejob'))).toBe(true);
    expect(gitOut(jobFolderOf(world, 'racejob'), ['rev-parse', 'HEAD'], serverGitEnv(world)).trim()).toBe(head);
  }, 60_000);

  it('removes a job even when the Claude settings file is broken', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    writeFileSync(join(world.serverHome, '.claude.json'), 'not json\n');
    const removed = await run(world, { action: 'remove', target: 'demo-1', options: { yes: true } });
    expect(removed.code, removed.stdout + removed.stderr).toBe(0);
    expect(existsSync(jobFolderOf(world, 'demo-1'))).toBe(false);
    expect(existsSync(join(world.agentsRoot, 'records', 'demo-1.json'))).toBe(false);
  });

  it('keeps a job when stopping its session fails', async () => {
    const { world } = await storedWorld();
    await run(world, { action: 'start', options: { name: 'demo-1' } }, { runOptions: { input: 'work' } });
    world.fakeEnv.FAKE_CLAUDE_STOP_FAIL = '1';
    const removed = await run(world, { action: 'remove', target: 'demo-1', options: { yes: true } });
    expect(removed.code).toBe(1);
    expect(removed.stderr).toContain('could not be stopped');
    expect(existsSync(jobFolderOf(world, 'demo-1'))).toBe(true);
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
    writeFileSync(join(world.macRepo, '.mcp.json'), `${JSON.stringify({ mcpServers: { alpha: {}, beta: {} } })}\n`);
    gitIn(world.macRepo, ['add', '.mcp.json'], world.gitEnv);
    gitIn(world.macRepo, ['commit', '-q', '-m', 'mcp servers'], world.gitEnv);
    const before = await run(world, { action: 'app', target: 'status' });
    expect(before.stdout).toContain('app off');
    const runningTransport: CloudTransport = async (request) => {
      const result = request.producer !== undefined ? await localRunProducer(world, request) : localRun(world, request);
      if (request.verb !== 'app' || result.status !== 0) return result;
      const data = JSON.parse(result.stdout.toString('utf8')) as Record<string, unknown>;
      return { ...result, stdout: Buffer.from(`${JSON.stringify({ ...data, processRunning: true })}\n`) };
    };
    const on = await run(world, { action: 'app', target: 'on' }, { runOptions: { transport: runningTransport, sleep: async () => undefined } });
    expect(on.code, on.stdout + on.stderr).toBe(0);
    expect(on.stdout).toContain('servers of Anthropic');
    expect(on.stdout).toContain('whoever holds the Claude account can start work on this server');
    expect(existsSync(join(world.agentsRoot, 'app-on'))).toBe(true);
    expect(existsSync(jobFolderOf(world, 'app'))).toBe(true);
    expect(recordOf(world, 'app').sessionId).toBeNull();
    const trust = JSON.parse(readFileSync(join(world.serverHome, '.claude.json'), 'utf8')) as { projects: Record<string, { hasTrustDialogAccepted?: boolean; disabledMcpjsonServers?: string[] }> };
    expect(trust.projects[jobFolderOf(world, 'app')]?.disabledMcpjsonServers).toEqual(['alpha', 'beta']);
    expect(trust.projects[jobFolderOf(world, 'app')]?.hasTrustDialogAccepted).toBe(true);
    writeFileSync(join(world.agentsRoot, 'app.log'), 'remote-control ready\nsecond line\n');
    const status = await run(world, { action: 'app', target: 'status' }, { runOptions: { transport: runningTransport } });
    expect(status.stdout).toContain('app on');
    expect(status.stdout).toContain('process running');
    expect(status.stdout).toContain('remote-control ready');
    const off = await run(world, { action: 'app', target: 'off' });
    expect(off.code).toBe(0);
    expect(off.stdout).toContain('app off');
    expect(existsSync(join(world.agentsRoot, 'app-on'))).toBe(false);
    expect(existsSync(jobFolderOf(world, 'app'))).toBe(true);
  });

  it.each([
    ['ends after a few seconds', 3],
    ['never starts', 0],
  ])('turns itself off and names the next step when the app process %s', async (_name, liveLooks) => {
    const { world } = await storedWorld();
    writeFileSync(join(world.agentsRoot, 'app.log'), 'Remote Control did not start: got no answer.\n');
    let looks = 0;
    const transport: CloudTransport = async (request) => {
      const result = request.producer !== undefined ? await localRunProducer(world, request) : localRun(world, request);
      if (request.verb !== 'app' || request.args[0] !== 'status') return result;
      looks += 1;
      const data = JSON.parse(result.stdout.toString('utf8')) as Record<string, unknown>;
      return { ...result, stdout: Buffer.from(`${JSON.stringify({ ...data, processRunning: looks <= liveLooks })}\n`) };
    };
    const on = await run(world, { action: 'app', target: 'on' }, { runOptions: { transport, sleep: async () => undefined } });
    expect(on.code).toBe(1);
    expect(on.stdout).not.toContain('app on.');
    expect(on.stderr).toContain('got no answer');
    expect(on.stderr).toContain('claude remote-control, answer y');
    expect(existsSync(join(world.agentsRoot, 'app-on'))).toBe(false);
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

  it('runs the shipped CLI through node -e with ssh and docker stand-ins and no test seam', async () => {
    const { world } = await storedWorld();
    const e2eBin = join(world.base, 'e2e-bin');
    mkdirSync(e2eBin, { recursive: true });
    for (const [name, source] of [['ssh', FAKE_SSH_PATH], ['docker', FAKE_DOCKER_PATH]] as const) {
      const dest = join(e2eBin, name);
      writeFileSync(dest, readFileSync(source));
      chmodSync(dest, 0o755);
    }
    const env: NodeJS.ProcessEnv = {
      PATH: `${e2eBin}:${world.fakeBin}:${process.env.PATH ?? ''}`,
      HOME: world.macHome,
      GIT_CONFIG_NOSYSTEM: '1',
      SKILLED_BOTS_TEST: '1',
      SKILLED_BOTS_CLOUD_AGENTS_ROOT: world.agentsRoot,
      SKILLED_BOTS_CLOUD_HOME: world.serverHome,
    };
    const started = spawnSync(process.execPath, [BOTS_CLI, 'cloud', 'start', '--name', 'e2e-job'], {
      cwd: world.macRepo,
      env,
      input: 'do the end to end work\n',
      encoding: 'utf8',
      timeout: 120_000,
      maxBuffer: 64 * 1024 * 1024,
    });
    expect(started.status, `${String(started.stdout)}\n${String(started.stderr)}`).toBe(0);
    expect(String(started.stdout)).toContain('started e2e-job');
    expect(existsSync(jobFolderOf(world, 'e2e-job'))).toBe(true);
    expect(recordOf(world, 'e2e-job').phase).toBe('running');
    const starts = fakeLog(world).filter((entry) => entry.args[0] === '--bg');
    expect(starts.some((entry) => entry.args.includes('--strict-mcp-config'))).toBe(true);
    const listed = spawnSync(process.execPath, [BOTS_CLI, 'cloud', 'list'], {
      cwd: world.macRepo,
      env,
      encoding: 'utf8',
      timeout: 120_000,
      maxBuffer: 64 * 1024 * 1024,
    });
    expect(listed.status, `${String(listed.stdout)}\n${String(listed.stderr)}`).toBe(0);
    expect(String(listed.stdout)).toMatch(/e2e-job working \d{4}-\d{2}-\d{2} \d{2}:\d{2}/);
    // Started from a folder that is no checkout, so only the named repository can make it work.
    const startFrom = (name: string, repo: string) => spawnSync(process.execPath, [BOTS_CLI, 'cloud', 'start', '--name', name, '--repo', repo], {
      cwd: world.base,
      env,
      input: 'do the named repository work\n',
      encoding: 'utf8',
      timeout: 120_000,
      maxBuffer: 64 * 1024 * 1024,
    });
    const named = startFrom('repo-job', world.macRepo);
    expect(named.status, `${String(named.stdout)}\n${String(named.stderr)}`).toBe(0);
    expect(existsSync(jobFolderOf(world, 'repo-job'))).toBe(true);
    const wrong = startFrom('wrong-job', world.base);
    expect(wrong.status).toBe(1);
    expect(String(wrong.stderr)).toContain('not a git checkout');
  }, 120_000);
});
