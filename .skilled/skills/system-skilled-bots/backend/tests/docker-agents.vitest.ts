// ───────────────────────────────────────────────────────────────────
// MODULE: Docker Agents Start and Compose Tests
// ───────────────────────────────────────────────────────────────────
//
// The start script under test is docker/start-agents.sh in the docker
// folder of this skill. Every case runs it through /bin/sh with a fake
// claude first on PATH and a temp work folder and home. Holds real
// children only for the switch off and TERM cases and stops them by
// their own pid. The compose cases read the shipped files and skip when
// docker is missing.

import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';

import { afterEach, describe, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';

import { cleanupTemp, tempDir } from './support.js';

const TESTS_DIR = dirname(new URL(import.meta.url).pathname);
const SCRIPT = join(TESTS_DIR, '..', '..', 'docker', 'start-agents.sh');
const DOCKER_DIR = join(TESTS_DIR, '..', '..', 'docker');
const HAS_DOCKER = spawnSync('docker', ['--version'], { stdio: 'ignore' }).status === 0;

/** Writes one small executable stand-in file. */
function stub(dir: string, name: string, body: string): string {
  const path = join(dir, name);
  writeFileSync(path, `#!/bin/sh\n${body}\n`);
  chmodSync(path, 0o755);
  return path;
}

interface Fixture {
  dir: string;
  agentsRoot: string;
  homeDir: string;
  jobsApp: string;
  claudeLog: string;
  claudePid: string;
  appLog: string;
  env: NodeJS.ProcessEnv;
}

/** Makes a temp work folder, home and fake claude for one case. */
function prepareAgents(options: { claudeBody?: string; restartDelay?: string; appOn?: boolean } = {}): Fixture {
  const dir = tempDir('docker-agents-');
  const binDir = join(dir, 'bin');
  mkdirSync(binDir, { recursive: true });
  const agentsRoot = join(dir, 'agents');
  const jobsApp = join(agentsRoot, 'jobs', 'app');
  const homeDir = join(dir, 'home');
  mkdirSync(jobsApp, { recursive: true });
  mkdirSync(homeDir, { recursive: true });
  const appLog = join(agentsRoot, 'app.log');
  const claudeLog = join(dir, 'claude-calls.txt');
  const claudePid = join(dir, 'claude.pid');
  if (options.appOn !== false) writeFileSync(join(agentsRoot, 'app-on'), 'on\n');
  const body =
    options.claudeBody ??
    [
      `printf '%s\\n' "$$" > "$FAKE_CLAUDE_PID"`,
      `printf 'started\\n' >> "$FAKE_CLAUDE_LOG"`,
      `trap 'exit 0' TERM INT`,
      `while :; do sleep 0.1; done`,
    ].join('\n');
  stub(binDir, 'claude', body);
  const env: NodeJS.ProcessEnv = {
    PATH: `${binDir}:${process.env.PATH ?? '/usr/local/bin:/usr/bin:/bin'}`,
    HOME: homeDir,
    AGENTS_ROOT: agentsRoot,
    AGENTS_RESTART_DELAY: options.restartDelay ?? '1',
    FAKE_CLAUDE_LOG: claudeLog,
    FAKE_CLAUDE_PID: claudePid,
  };
  return { dir, agentsRoot, homeDir, jobsApp, claudeLog, claudePid, appLog, env };
}

interface Running {
  child: ChildProcess;
  exited: Promise<{ code: number | null; signal: NodeJS.Signals | null }>;
}

const spawned: ChildProcess[] = [];

/** Starts the script with open pipes so a case can write input and send TERM. */
function startScript(fixture: Fixture, stdin: 'ignore' | 'pipe' = 'ignore'): Running {
  const child = spawn('/bin/sh', [SCRIPT], { env: fixture.env, stdio: [stdin, 'pipe', 'pipe'] });
  spawned.push(child);
  child.stdout?.resume();
  child.stderr?.resume();
  const exited = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolve) => {
    child.once('close', (code, signal) => resolve({ code, signal }));
  });
  return { child, exited };
}

/** Waits until a check holds or the time runs out. */
async function waitFor(check: () => boolean, timeoutMs = 10_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!check() && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  if (!check()) throw new Error('the waited event did not happen in time');
}

/** Waits for the script to close within the given time. */
async function waitExit(running: Running, timeoutMs = 5_000): Promise<{ code: number | null; signal: NodeJS.Signals | null }> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('the script did not exit in time')), timeoutMs);
  });
  try {
    return await Promise.race([running.exited, timeout]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

/** True while a process with the pid is alive. */
function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/** Reads the pid a fake claude wrote. */
function readPid(path: string): number {
  const text = existsSync(path) ? readFileSync(path, 'utf8').trim() : '';
  const pid = Number(text);
  return Number.isInteger(pid) && pid > 0 ? pid : 0;
}

/** Counts the occurrences of one line in a text. */
function lineCount(path: string, line: string): number {
  if (!existsSync(path)) return 0;
  return readFileSync(path, 'utf8').split('\n').filter((entry) => entry === line).length;
}

afterEach(async () => {
  for (const child of spawned.splice(0)) {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill('SIGTERM');
      await new Promise<void>((resolve) => {
        const timer = setTimeout(() => {
          try {
            child.kill('SIGKILL');
          } catch {
            // The child is gone already.
          }
          resolve();
        }, 2_000);
        child.once('close', () => {
          clearTimeout(timer);
          resolve();
        });
      });
    }
  }
  cleanupTemp();
});

describe('docker/start-agents.sh', () => {
  it('starts claude in the app folder with no terminal input and waits before it starts again', async () => {
    const body = [
      `printf 'cwd=%s\\n' "$PWD" >> "$FAKE_CLAUDE_LOG"`,
      `printf 'args=%s\\n' "$*" >> "$FAKE_CLAUDE_LOG"`,
      `if [ -t 0 ]; then printf 'stdin=tty\\n' >> "$FAKE_CLAUDE_LOG"; else printf 'stdin=notty\\n' >> "$FAKE_CLAUDE_LOG"; fi`,
      `if IFS= read -r line; then printf 'line=%s\\n' "$line" >> "$FAKE_CLAUDE_LOG"; else printf 'line=eof\\n' >> "$FAKE_CLAUDE_LOG"; fi`,
      `printf 'hello from fake\\n'`,
      `exit 0`,
    ].join('\n');
    const fixture = prepareAgents({ claudeBody: body, restartDelay: '1' });
    const running = startScript(fixture, 'pipe');
    running.child.stdin?.write('typed\n');
    running.child.stdin?.end();
    let firstAt = 0;
    let secondAt = 0;
    const deadline = Date.now() + 8_000;
    while (Date.now() < deadline) {
      const count = lineCount(fixture.claudeLog, 'args=remote-control --name server --spawn session --permission-mode auto');
      if (count >= 1 && firstAt === 0) firstAt = Date.now();
      if (count >= 2) {
        secondAt = Date.now();
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    expect(firstAt).toBeGreaterThan(0);
    expect(secondAt).toBeGreaterThan(0);
    expect(secondAt - firstAt).toBeGreaterThanOrEqual(700);

    const calls = readFileSync(fixture.claudeLog, 'utf8');
    expect(calls).toContain(`cwd=${fixture.jobsApp}\n`);
    expect(calls).toContain('stdin=notty\n');
    expect(calls).toContain('line=eof\n');
    expect(calls).not.toContain('line=typed');

    expect(readFileSync(fixture.appLog, 'utf8')).toContain('hello from fake');
    expect(statSync(fixture.appLog).mode & 0o777).toBe(0o600);
    for (const name of ['repos', 'jobs', 'records']) {
      expect(statSync(join(fixture.agentsRoot, name)).mode & 0o777).toBe(0o700);
    }

    const stopped = Date.now();
    running.child.kill('SIGTERM');
    const done = await waitExit(running, 3_000);
    expect(done.code).toBe(0);
    expect(Date.now() - stopped).toBeLessThan(3_000);
  });

  it('stops claude when the switch file goes away and stays up for a later switch', async () => {
    const fixture = prepareAgents({ restartDelay: '0.3' });
    const running = startScript(fixture);
    await waitFor(() => readPid(fixture.claudePid) > 0 && lineCount(fixture.claudeLog, 'started') >= 1);
    const pid = readPid(fixture.claudePid);
    expect(alive(pid)).toBe(true);

    rmSync(join(fixture.agentsRoot, 'app-on'));
    const removedAt = Date.now();
    await waitFor(() => !alive(pid), 6_000);
    expect(Date.now() - removedAt).toBeLessThan(5_500);
    await new Promise((resolve) => setTimeout(resolve, 700));
    expect(lineCount(fixture.claudeLog, 'started')).toBe(1);
    expect(running.child.exitCode).toBeNull();

    running.child.kill('SIGTERM');
    const done = await waitExit(running, 3_000);
    expect(done.code).toBe(0);
  });

  it('ends the script and its child with exit 0 on TERM', async () => {
    const fixture = prepareAgents({ restartDelay: '1' });
    const running = startScript(fixture);
    await waitFor(() => readPid(fixture.claudePid) > 0 && lineCount(fixture.claudeLog, 'started') >= 1);
    const pid = readPid(fixture.claudePid);
    expect(alive(pid)).toBe(true);

    const stopped = Date.now();
    running.child.kill('SIGTERM');
    const done = await waitExit(running, 3_000);
    expect(done.code).toBe(0);
    expect(Date.now() - stopped).toBeLessThan(3_000);
    await waitFor(() => !alive(pid), 2_000);
  });

  it('rotates the app log past 10 MiB and keeps the new file private', async () => {
    const body = [`printf 'started\\n'`, `trap 'exit 0' TERM INT`, `while :; do sleep 0.1; done`].join('\n');
    const fixture = prepareAgents({ claudeBody: body, restartDelay: '1' });
    writeFileSync(fixture.appLog, Buffer.alloc(10_485_761, 'x'));
    const running = startScript(fixture);
    await waitFor(() => existsSync(`${fixture.appLog}.1`) && readFileSync(fixture.appLog, 'utf8').includes('started'));
    expect(statSync(`${fixture.appLog}.1`).size).toBeGreaterThan(10_485_760);
    expect(statSync(fixture.appLog).mode & 0o777).toBe(0o600);
    running.child.kill('SIGTERM');
    expect((await waitExit(running, 3_000)).code).toBe(0);
  });

  it.each(['root', 'home'] as const)('refuses a missing %s folder with the next step', (which) => {
    const fixture = prepareAgents({ appOn: false });
    const target = which === 'root' ? fixture.agentsRoot : fixture.homeDir;
    rmSync(target, { recursive: true, force: true });
    const run = spawnSync('/bin/sh', [SCRIPT], { env: fixture.env, encoding: 'utf8', timeout: 10_000 });
    expect(run.status).toBe(1);
    expect(run.stderr).toContain(`the folder ${target} does not exist`);
    expect(run.stderr).toContain('next step: recreate the container with docker compose up -d so the named volumes exist');
  });

  const runsAsRoot = process.geteuid !== undefined && process.geteuid() === 0;
  it.skipIf(runsAsRoot).each(['root', 'home'] as const)('refuses an unwritable %s folder with the next step', (which) => {
    const fixture = prepareAgents({ appOn: false });
    const target = which === 'root' ? fixture.agentsRoot : fixture.homeDir;
    chmodSync(target, 0o500);
    let run: ReturnType<typeof spawnSync>;
    try {
      run = spawnSync('/bin/sh', [SCRIPT], { env: fixture.env, encoding: 'utf8', timeout: 10_000 });
    } finally {
      chmodSync(target, 0o755);
    }
    expect(run.status).toBe(1);
    expect(run.stderr).toContain(`the folder ${target} cannot be written by the bots user`);
    expect(run.stderr).toContain(
      'next step: make it writable by user 10001, then restart with docker compose restart agents',
    );
  });
});

interface ComposeService {
  image?: string;
  ports?: unknown;
  expose?: unknown;
  cap_add?: unknown;
  environment?: Record<string, string>;
  volumes?: Array<{ type?: string; source?: string; target?: string }>;
  security_opt?: string[];
  entrypoint?: string[];
  healthcheck?: { test?: unknown };
}

interface ComposeConfig {
  services?: Record<string, ComposeService>;
  volumes?: Record<string, { driver_opts?: { device?: string } }>;
}

/** Reads one merged compose config from the shipped files. */
function composeConfig(files: string[]): ComposeConfig {
  const args = ['compose', '--env-file', 'versions.env'];
  for (const file of files) args.push('-f', file);
  args.push('config');
  const result = spawnSync('docker', args, { cwd: DOCKER_DIR, encoding: 'utf8' });
  expect(result.status, result.stderr).toBe(0);
  return parseYaml(result.stdout) as ComposeConfig;
}

describe.skipIf(!HAS_DOCKER)('docker compose agents service', () => {
  it.each([
    ['plain', ['compose.yaml']],
    ['vault', ['compose.yaml', 'compose.vault.yaml']],
  ] as const)('has no port, no added capability and no bots mount in the %s form', (_label, files) => {
    const config = composeConfig([...files]);
    const agents = config.services?.agents;
    expect(agents).toBeDefined();
    if (agents === undefined) return;
    expect(agents.ports ?? []).toEqual([]);
    expect(agents.expose ?? []).toEqual([]);
    expect(agents.cap_add ?? []).toEqual([]);
    expect(agents.image).toBe(config.services?.bots?.image);
    expect(Object.keys(agents.environment ?? {}).sort()).toEqual(['HOME', 'TZ']);
    expect(agents.environment?.HOME).toBe('/home/bots');
    expect(JSON.stringify(agents.healthcheck ?? {})).not.toContain('/srv/bots');

    const volumes = agents.volumes ?? [];
    const targets = volumes.map((volume) => volume.target ?? '').sort();
    if (files.length === 1) {
      expect(targets).toEqual(['/home/bots', '/srv/agents']);
    } else {
      expect(targets).toEqual(['/home/bots', '/srv/agents', '/tmp', '/var/log/bots', '/var/tmp']);
    }
    const banned = new Set(['checkout', 'state', 'home', 'checkout-vault', 'state-vault', 'home-vault']);
    for (const volume of volumes) {
      expect(volume.target?.startsWith('/srv/bots') ?? false).toBe(false);
      expect(banned.has(volume.source ?? '')).toBe(false);
      expect(volume.source ?? '').toContain('agents');
    }
    if (files.length === 2) {
      const byTarget = new Map(
        volumes.map((volume) => [volume.target ?? '', config.volumes?.[volume.source ?? '']?.driver_opts?.device]),
      );
      expect(byTarget.get('/home/bots')).toBe('/srv/bots-vault/agents-home');
      expect(byTarget.get('/srv/agents')).toBe('/srv/bots-vault/agents-work');
      expect(byTarget.get('/tmp')).toBe('/srv/bots-vault/agents-tmp');
      expect(byTarget.get('/var/tmp')).toBe('/srv/bots-vault/agents-var-tmp');
      expect(byTarget.get('/var/log/bots')).toBe('/srv/bots-vault/agents-logs');
    }
  });
});
