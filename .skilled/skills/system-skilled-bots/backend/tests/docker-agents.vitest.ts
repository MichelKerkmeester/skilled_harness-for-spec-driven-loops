// ───────────────────────────────────────────────────────────────────
// MODULE: Docker Agents Start and Compose Tests
// ───────────────────────────────────────────────────────────────────
//
// The start script under test is docker/start-agents.sh in the docker
// folder of this skill. Every case runs it through dash, the shell of
// the image, with a fake claude first on PATH and a temp work folder and
// home. A host without dash skips the start script cases and says so.
// Holds real children only for the switch off and TERM cases and stops
// them by their own pid. The compose cases read the shipped files and
// skip when docker is missing.

import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';

import { afterEach, describe, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';

import { cleanupTemp, tempDir } from './support.js';

const TESTS_DIR = dirname(new URL(import.meta.url).pathname);
const SCRIPT = join(TESTS_DIR, '..', '..', 'docker', 'start-agents.sh');
const DOCKER_DIR = join(TESTS_DIR, '..', '..', 'docker');
const HAS_DOCKER = spawnSync('docker', ['--version'], { stdio: 'ignore' }).status === 0;
const DASH = ['/bin/dash', '/usr/bin/dash'].find((candidate) => existsSync(candidate)) ?? 'dash';

/** Writes one small executable stand-in file. */
function stub(dir: string, name: string, body: string): string {
  const path = join(dir, name);
  writeFileSync(path, `#!/bin/sh\n${body}\n`);
  chmodSync(path, 0o755);
  return path;
}

interface Fixture {
  dir: string;
  binDir: string;
  agentsRoot: string;
  homeDir: string;
  jobsApp: string;
  claudeLog: string;
  claudePid: string;
  appLog: string;
  env: NodeJS.ProcessEnv;
}

/** Makes a temp work folder, home and fake claude for one case. */
function prepareAgents(
  options: { claudeBody?: string; restartDelay?: string; appOn?: boolean; containerLog?: string } = {},
): Fixture {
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
  if (options.containerLog !== undefined) env.AGENTS_CONTAINER_LOG = options.containerLog;
  return { dir, binDir, agentsRoot, homeDir, jobsApp, claudeLog, claudePid, appLog, env };
}

/** Adds another executable stand-in to the PATH of one case. */
function addStub(fixture: Fixture, name: string, body: string): void {
  stub(fixture.binDir, name, body);
}

/** Makes the script's own sleeps finish at once for its first rounds. */
function addFastSleep(fixture: Fixture): void {
  const marker = JSON.stringify(join(fixture.dir, 'sleep-rounds.txt'));
  addStub(
    fixture,
    'sleep',
    [
      `n=0`,
      `[ -f ${marker} ] && n=$(wc -l < ${marker})`,
      `if [ "$n" -lt 140 ]; then`,
      `  printf 'x\\n' >> ${marker}`,
      `  exit 0`,
      `fi`,
      `exec /bin/sleep "$@"`,
    ].join('\n'),
  );
}

interface Running {
  child: ChildProcess;
  exited: Promise<{ code: number | null; signal: NodeJS.Signals | null }>;
}

const spawned: ChildProcess[] = [];
const extraPids: number[] = [];

/** Remembers a pid started by a stand-in so the cleanup can always end it. */
function keepPid(pid: number): number {
  if (pid > 0) extraPids.push(pid);
  return pid;
}

/** Starts the script with open pipes so a case can write input and send TERM. */
function startScript(fixture: Fixture, stdin: 'ignore' | 'pipe' = 'ignore'): Running {
  const child = spawn(DASH, [SCRIPT], { env: fixture.env, stdio: [stdin, 'pipe', 'pipe'] });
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
  for (const pid of extraPids.splice(0)) {
    try {
      process.kill(pid, 'SIGKILL');
    } catch {
      // The process is gone already.
    }
  }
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
  it('has dash, the shell of the image, to run the cases below', () => {
    expect(existsSync(DASH)).toBe(true);
  });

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

  it('updates the tools once at the start, stays up beside it and ends a running update on TERM', async () => {
    const fixture = prepareAgents({ appOn: false });
    const updater = join(fixture.dir, 'updater.cjs');
    const calls = join(fixture.dir, 'updates.txt');
    writeFileSync(updater, `require('node:fs').appendFileSync(${JSON.stringify(calls)}, process.pid + '\\n'); setTimeout(() => {}, process.env.UPDATE_MS);`);
    fixture.env.AGENTS_TOOLS_UPDATER = updater;
    fixture.env.UPDATE_MS = '100';
    startScript(fixture, 'ignore');
    await new Promise((resolve) => setTimeout(resolve, 4_000));
    expect(readFileSync(calls, 'utf8').trim().split('\n')).toHaveLength(1);

    fixture.env.UPDATE_MS = '60000';
    const busy = startScript(fixture, 'ignore');
    await new Promise((resolve) => setTimeout(resolve, 2_000));
    const pid = Number(readFileSync(calls, 'utf8').trim().split('\n')[1]);
    expect(alive(pid)).toBe(true);
    const closed = new Promise((resolve) => busy.child.once('close', resolve));
    busy.child.kill('SIGTERM');
    expect(await closed).toBe(0);
    expect(alive(pid)).toBe(false);
  }, 20_000);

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

  it('truncates the app log when the copy beside it fails', async () => {
    const body = [`printf 'started\\n'`, `trap 'exit 0' TERM INT`, `while :; do sleep 0.1; done`].join('\n');
    const fixture = prepareAgents({ claudeBody: body, restartDelay: '1' });
    writeFileSync(fixture.appLog, Buffer.alloc(10_485_761, 'x'));
    addStub(fixture, 'cp', 'printf partial > "$2"; exit 1');
    const running = startScript(fixture);
    let said = '';
    running.child.stderr?.on('data', (chunk) => { said += String(chunk); });
    try {
      await waitFor(
        () => statSync(fixture.appLog).size < 10_485_760 && readFileSync(fixture.appLog, 'utf8').includes('started'),
        5_000,
      );
      expect(existsSync(`${fixture.appLog}.1`)).toBe(false);
      await waitFor(() => said.includes('could not be copied'), 2_000);
    } finally {
      running.child.kill('SIGTERM');
      await waitExit(running, 3_000).catch(() => undefined);
    }
  });

  it('empties no file behind a link that appears during the copy', async () => {
    const body = [`trap 'exit 0' TERM INT`, `while :; do sleep 0.1; done`].join('\n');
    const fixture = prepareAgents({ claudeBody: body, restartDelay: '1' });
    const victim = join(dirname(fixture.appLog), 'victim');
    writeFileSync(victim, 'keep');
    writeFileSync(fixture.appLog, Buffer.alloc(10_485_761, 'x'));
    addStub(fixture, 'cp', `/bin/cp "$1" "$2"; rm -f "$1"; ln -s '${victim}' "$1"`);
    const running = startScript(fixture);
    try {
      await waitFor(() => existsSync(`${fixture.appLog}.1`) && (statSync(fixture.appLog, { throwIfNoEntry: false })?.mode ?? 0) % 0o1000 === 0o600);
      expect(readFileSync(victim, 'utf8')).toBe('keep');
    } finally {
      running.child.kill('SIGTERM');
      await waitExit(running, 3_000).catch(() => undefined);
    }
  });

  it('leaves a live symlink at the app log alone while claude runs', async () => {
    const body = [
      `printf '%s\\n' "$$" > "$FAKE_CLAUDE_PID"`,
      `printf 'started\\n'`,
      `trap 'exit 0' TERM INT`,
      `while :; do sleep 0.1; done`,
    ].join('\n');
    const fixture = prepareAgents({ claudeBody: body, restartDelay: '1' });
    addFastSleep(fixture);
    const victim = join(fixture.homeDir, 'victim.txt');
    writeFileSync(victim, 'precious-original\n');
    const running = startScript(fixture);
    try {
      await waitFor(() => readPid(fixture.claudePid) > 0);
      rmSync(fixture.appLog, { force: true });
      symlinkSync(victim, fixture.appLog);
      await new Promise((resolve) => setTimeout(resolve, 500));
      expect(lstatSync(fixture.appLog).isSymbolicLink()).toBe(true);
      expect(readFileSync(victim, 'utf8')).toBe('precious-original\n');
    } finally {
      running.child.kill('SIGTERM');
      await waitExit(running, 3_000).catch(() => undefined);
    }
  });

  it('ends the grandchild of a TERM-ignoring claude when the switch goes away', async () => {
    const body = [
      `printf '%s\\n' "$$" > "$FAKE_CLAUDE_PID"`,
      `/bin/sleep 30 &`,
      `printf '%s\\n' "$!" > "$FAKE_CLAUDE_PID.gc"`,
      `printf 'started\\n' >> "$FAKE_CLAUDE_LOG"`,
      `trap '' TERM INT`,
      `while :; do /bin/sleep 0.1; done`,
    ].join('\n');
    const fixture = prepareAgents({ claudeBody: body, restartDelay: '1' });
    const running = startScript(fixture);
    await waitFor(() => readPid(fixture.claudePid) > 0 && readPid(`${fixture.claudePid}.gc`) > 0);
    const pid = keepPid(readPid(fixture.claudePid));
    const grandchild = keepPid(readPid(`${fixture.claudePid}.gc`));
    expect(alive(pid)).toBe(true);
    expect(alive(grandchild)).toBe(true);
    rmSync(join(fixture.agentsRoot, 'app-on'));
    const stopped = Date.now();
    // The grace is fifty short sleeps, and a busy machine stretches each of them.
    await waitFor(() => !alive(pid) && !alive(grandchild), 20_000);
    expect(Date.now() - stopped).toBeGreaterThanOrEqual(4_000);
    expect(running.child.exitCode).toBeNull();
    running.child.kill('SIGTERM');
    expect((await waitExit(running, 3_000)).code).toBe(0);
  });

  it('ends a grandchild after its claude leader has already ended', async () => {
    const body = [
      `printf '%s\\n' "$$" > "$FAKE_CLAUDE_PID"`,
      `/bin/sleep 30 &`,
      `printf '%s\\n' "$!" > "$FAKE_CLAUDE_PID.gc"`,
      `printf 'started\\n' >> "$FAKE_CLAUDE_LOG"`,
      `exit 0`,
    ].join('\n');
    const fixture = prepareAgents({ claudeBody: body, restartDelay: '30' });
    const running = startScript(fixture);
    await waitFor(() => readPid(fixture.claudePid) > 0 && readPid(`${fixture.claudePid}.gc`) > 0);
    const grandchild = keepPid(readPid(`${fixture.claudePid}.gc`));
    expect(alive(grandchild)).toBe(true);
    await waitFor(() => !alive(grandchild), 4_000);
    expect(running.child.exitCode).toBeNull();
    running.child.kill('SIGTERM');
    expect((await waitExit(running, 3_000)).code).toBe(0);
  });

  it('rotates the app log in place when it grows past the limit while claude runs', async () => {
    const body = [
      `printf '%s\\n' "$$" > "$FAKE_CLAUDE_PID"`,
      `printf 'started\\n' >> "$FAKE_CLAUDE_LOG"`,
      `trap 'exit 0' TERM INT`,
      `python3 -c 'import sys, time; sys.stdout.buffer.write(b"x" * 11500000); sys.stdout.buffer.flush(); time.sleep(30)'`,
    ].join('\n');
    const fixture = prepareAgents({ claudeBody: body, restartDelay: '1' });
    addFastSleep(fixture);
    const running = startScript(fixture);
    await waitFor(() => readPid(fixture.claudePid) > 0);
    const pid = keepPid(readPid(fixture.claudePid));
    try {
      await waitFor(
        () => existsSync(`${fixture.appLog}.1`) && statSync(fixture.appLog).size < 10_485_760,
        6_000,
      );
      expect(statSync(`${fixture.appLog}.1`).size).toBeGreaterThan(10_485_760);
      expect(alive(pid)).toBe(true);
      expect(statSync(fixture.appLog).mode & 0o777).toBe(0o600);
      running.child.kill('SIGTERM');
      expect((await waitExit(running, 4_000)).code).toBe(0);
    } finally {
      running.child.kill('SIGTERM');
      await waitExit(running, 4_000).catch(() => undefined);
    }
  });

  it('rotates the container log in place when it grows past the limit', async () => {
    const containerLog = join(tempDir('docker-agents-container-'), 'container.log');
    writeFileSync(containerLog, Buffer.alloc(10_485_761, 'y'));
    const fixture = prepareAgents({ appOn: false, restartDelay: '1', containerLog });
    addFastSleep(fixture);
    const running = startScript(fixture);
    try {
      await waitFor(
        () => existsSync(`${containerLog}.1`) && statSync(containerLog).size < 10_485_760,
        6_000,
      );
      expect(statSync(`${containerLog}.1`).size).toBeGreaterThan(10_485_760);
      expect(running.child.exitCode).toBeNull();
      running.child.kill('SIGTERM');
      expect((await waitExit(running, 3_000)).code).toBe(0);
    } finally {
      running.child.kill('SIGTERM');
      await waitExit(running, 3_000).catch(() => undefined);
    }
  });

  it('sleeps about once a second on the idle round', async () => {
    const fixture = prepareAgents({ appOn: false, restartDelay: '30' });
    const sleepLog = join(fixture.dir, 'sleep-calls.txt');
    addStub(
      fixture,
      'sleep',
      [`printf 'x\\n' >> ${JSON.stringify(sleepLog)}`, `exec /bin/sleep "$@"`].join('\n'),
    );
    const running = startScript(fixture);
    await new Promise((resolve) => setTimeout(resolve, 3_000));
    running.child.kill('SIGTERM');
    const done = await waitExit(running, 3_000);
    expect(done.code).toBe(0);
    const calls = lineCount(sleepLog, 'x');
    expect(calls).toBeGreaterThanOrEqual(2);
    expect(calls).toBeLessThanOrEqual(5);
  });

  it('falls back to 30 seconds when the restart delay is not a number', async () => {
    const body = [`printf 'started\\n' >> "$FAKE_CLAUDE_LOG"`, `exit 0`].join('\n');
    const fixture = prepareAgents({ claudeBody: body, restartDelay: 'not-a-number' });
    const running = startScript(fixture);
    try {
      await waitFor(() => lineCount(fixture.claudeLog, 'started') >= 1, 3_000);
      await new Promise((resolve) => setTimeout(resolve, 1_500));
      expect(lineCount(fixture.claudeLog, 'started')).toBe(1);
    } finally {
      running.child.kill('SIGTERM');
      await waitExit(running, 3_000).catch(() => undefined);
    }
  });

  it('keeps a delay below one second valid for the tests', async () => {
    const body = [`printf 'started\\n' >> "$FAKE_CLAUDE_LOG"`, `exit 0`].join('\n');
    const fixture = prepareAgents({ claudeBody: body, restartDelay: '0.5' });
    const running = startScript(fixture);
    try {
      await waitFor(() => lineCount(fixture.claudeLog, 'started') >= 2, 4_000);
    } finally {
      running.child.kill('SIGTERM');
      await waitExit(running, 3_000).catch(() => undefined);
    }
  });

  it('does not follow a symlink at the app log', async () => {
    const body = [
      `printf 'remote-control-output-line\\n'`,
      `trap 'exit 0' TERM INT`,
      `while :; do /bin/sleep 0.1; done`,
    ].join('\n');
    const fixture = prepareAgents({ claudeBody: body, restartDelay: '1' });
    const victim = join(fixture.homeDir, 'victim.txt');
    writeFileSync(victim, 'precious-original\n');
    chmodSync(victim, 0o644);
    symlinkSync(victim, fixture.appLog);
    const running = startScript(fixture);
    try {
      await waitFor(
        () =>
          lstatSync(fixture.appLog).isFile() &&
          readFileSync(fixture.appLog, 'utf8').includes('remote-control-output-line'),
        5_000,
      );
      expect(readFileSync(victim, 'utf8')).toBe('precious-original\n');
      expect(statSync(victim).mode & 0o777).toBe(0o644);
      expect(statSync(fixture.appLog).mode & 0o777).toBe(0o600);
    } finally {
      running.child.kill('SIGTERM');
      await waitExit(running, 3_000).catch(() => undefined);
    }
  });

  it('does not start claude for a symlink at the switch file', async () => {
    const fixture = prepareAgents({ restartDelay: '1', appOn: false });
    const target = join(fixture.homeDir, 'switch-target');
    writeFileSync(target, 'on\n');
    symlinkSync(target, join(fixture.agentsRoot, 'app-on'));
    const running = startScript(fixture);
    try {
      await new Promise((resolve) => setTimeout(resolve, 1_200));
      expect(lineCount(fixture.claudeLog, 'started')).toBe(0);
      expect(readPid(fixture.claudePid)).toBe(0);
      expect(running.child.exitCode).toBeNull();
    } finally {
      running.child.kill('SIGTERM');
      await waitExit(running, 3_000).catch(() => undefined);
    }
  });

  it.each(['root', 'home'] as const)('refuses a missing %s folder with the next step', (which) => {
    const fixture = prepareAgents({ appOn: false });
    const target = which === 'root' ? fixture.agentsRoot : fixture.homeDir;
    rmSync(target, { recursive: true, force: true });
    const run = spawnSync(DASH, [SCRIPT], { env: fixture.env, encoding: 'utf8', timeout: 10_000 });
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
      run = spawnSync(DASH, [SCRIPT], { env: fixture.env, encoding: 'utf8', timeout: 10_000 });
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
  volumes?: Array<{ type?: string; source?: string; target?: string; read_only?: boolean }>;
  security_opt?: string[];
  entrypoint?: string[];
  healthcheck?: { test?: unknown };
  networks?: Record<string, unknown>;
  read_only?: boolean;
  logging?: { driver?: string };
  ulimits?: { core?: number | { soft?: number; hard?: number } };
  tmpfs?: string[];
}

interface ComposeConfig {
  services?: Record<string, ComposeService>;
  volumes?: Record<string, { driver_opts?: { device?: string } }>;
  networks?: Record<string, { driver?: string; name?: string }>;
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

describe.skipIf(!HAS_DOCKER)('docker compose tools service', () => {
  it.each([
    ['plain', ['compose.yaml']],
    ['vault', ['compose.yaml', 'compose.vault.yaml']],
  ] as const)('writes the tools that bots can only read in the %s form', (_label, files) => {
    const config = composeConfig([...files]);
    const tools = config.services?.tools;
    const mount = config.services?.bots?.volumes?.find((volume) => volume.target === '/srv/bots-tools');
    expect(mount).toMatchObject({ source: 'tools', read_only: true });
    expect(tools?.volumes?.map((volume) => [volume.source, volume.target])).toEqual([['tools', '/srv/bots-tools']]);
    expect(tools?.image).toBe(config.services?.bots?.image);
    expect([tools?.ports ?? [], tools?.cap_add ?? []]).toEqual([[], []]);
    expect(Object.keys(tools?.networks ?? {})).toEqual(['tools-net']);
    expect((tools?.entrypoint ?? []).join('\n')).toContain('update-agent-tools.cjs claude codex opencode pi');
    expect(JSON.stringify(config.services?.agents)).not.toContain('bots-tools');
  });
});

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
    expect(agents.image).toBe('skilled-bots:1.1.0');
    const expectedEnv = ['BOTS_UI_BINARY', 'HOME', 'PATH', 'SKILLED_BOTS_SCHEDULER', 'SKILLED_BOTS_STATE_ROOT', 'TZ'];
    if (files.length === 2) expectedEnv.push('AGENTS_CONTAINER_LOG');
    expect(Object.keys(agents.environment ?? {}).sort()).toEqual(expectedEnv.sort());
    expect(agents.environment?.HOME).toBe('/home/bots');
    expect(agents.environment?.PATH?.split(':')[0]).toBe('/home/bots/.local/bin');
    expect(config.services?.bots?.environment?.PATH).toBeUndefined();
    expect(agents.environment?.SKILLED_BOTS_STATE_ROOT).toBe('');
    expect(agents.environment?.SKILLED_BOTS_SCHEDULER).toBe('');
    expect(agents.environment?.BOTS_UI_BINARY).toBe('');
    if (files.length === 2) expect(agents.environment?.AGENTS_CONTAINER_LOG).toBe('/var/log/bots/container.log');
    expect(JSON.stringify(agents.healthcheck ?? {})).not.toContain('/srv/bots');

    const agentsNetworks = Object.keys(agents.networks ?? {});
    const botsNetworks = Object.keys(config.services?.bots?.networks ?? {});
    expect(agentsNetworks).toEqual(['agents-net']);
    expect(botsNetworks).toEqual(['default']);
    expect(config.networks?.['agents-net']?.driver).toBe('bridge');
    expect(JSON.stringify(agents)).not.toContain('/srv/bots/checkout');
    expect(JSON.stringify(agents)).not.toContain('/srv/bots/state');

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
      expect(agents.read_only).toBe(true);
      expect(agents.logging?.driver).toBe('none');
      const core = agents.ulimits?.core;
      const coreValues = typeof core === 'number' ? [core] : [core?.soft, core?.hard];
      expect(coreValues).toEqual([0, 0]);
      expect(agents.tmpfs ?? []).toContain('/run:size=16m,mode=0755');
      const entry = (agents.entrypoint ?? []).join('\n');
      expect(entry).toContain('/usr/bin/tini');
      expect(entry).toContain('container.log');
      expect(entry).toMatch(/exec \/opt\/bots\/start-agents\.sh >>/);
    } else {
      expect(agents.read_only ?? false).toBe(false);
      expect((agents.entrypoint ?? []).join(' ')).toContain('/opt/bots/start-agents.sh');
    }
  });
});

const PLAIN_MOUNTS = [
  '/home/bots project_agents-home /var/lib/docker/volumes/project_agents-home/_data',
  '/srv/agents project_agents-work /var/lib/docker/volumes/project_agents-work/_data',
].join('\n');

const VAULT_MOUNTS = [
  '/home/bots  /srv/bots-vault/agents-home',
  '/srv/agents  /srv/bots-vault/agents-work',
  '/tmp  /srv/bots-vault/agents-tmp',
  '/var/tmp  /srv/bots-vault/agents-var-tmp',
  '/var/log/bots  /srv/bots-vault/agents-logs',
].join('\n');

/** Reads the wall check function alone from the shipped script. */
function wallFunction(): string {
  const text = readFileSync(join(DOCKER_DIR, 'check-image.sh'), 'utf8');
  const start = text.indexOf('check_agents_wall() {');
  expect(start).toBeGreaterThanOrEqual(0);
  const end = text.indexOf('\n}\n', start);
  expect(end).toBeGreaterThan(start);
  return text.slice(start, end + 3);
}

/** Runs the extracted wall check against stand-in docker answers. */
function runWall(options: { form?: string; env?: Record<string, string>; botsCid?: string } = {}): {
  status: number | null;
  stdout: string;
  stderr: string;
} {
  const script = join(tempDir('docker-agents-wall-'), 'wall.sh');
  const body = `set -u
docker() {
  if [ "$1" = "exec" ]; then
    case "$5" in
      *SKILLED_BOTS_STATE_ROOT*)
        [ "\${WALL_ENV_BAD:-0}" = "1" ] && return 1
        return 0
        ;;
      *check-marker*)
        if [ "\${WALL_MARKER:-0}" = "state" ]; then
          case "$5" in
            *state/check-marker.txt*) return 0 ;;
            *) return 1 ;;
          esac
        fi
        if [ "\${WALL_MARKER:-0}" = "home" ]; then return 0; fi
        return 1
        ;;
      *"ls -A"*) return 0 ;;
      *) return 1 ;;
    esac
  fi
  if [ "$1" = "inspect" ]; then
    case "$3" in
      *Privileged*) printf '%s\\n' "\${WALL_PRIVILEGED:-false}" ;;
      *Config.User*) printf '%s\\n' "\${WALL_USER:-bots}" ;;
      *PortBindings*) printf '%s\\n' null ;;
      *NetworkSettings.Ports*) printf '%s\\n' null ;;
      *CapAdd*) printf '%s\\n' '[]' ;;
      *Memory*) printf '%s\\n' 12884901888 ;;
      *SecurityOpt*) printf '%s\\n' '["no-new-privileges:true","seccomp=default"]' ;;
      *NetworkMode*) printf '%s\\n' "\${WALL_NETMODE:-project_agents-net}" ;;
      *NetworkSettings.Networks*)
        if [ "$4" = "bots-1" ]; then
          printf '%s\\n' "\${WALL_BOTS_NETS:-project_default}"
        else
          printf '%s\\n' "\${WALL_NETS:-project_agents-net}"
        fi
        ;;
      *ReadonlyRootfs*) printf '%s\\n' "\${WALL_READONLY:-false}" ;;
      *Mounts*) printf '%s\\n' "\${WALL_MOUNTS:-}" ;;
      *) printf '\\n' ;;
    esac
  fi
}
${wallFunction()}
check_agents_wall agents-1 "${options.form ?? 'plain'}" "${options.botsCid ?? 'bots-1'}"
`;
  writeFileSync(script, body);
  const result = spawnSync('bash', [script], {
    env: { ...process.env, WALL_MOUNTS: PLAIN_MOUNTS, ...options.env },
    encoding: 'utf8',
    timeout: 10_000,
  });
  return { status: result.status, stdout: result.stdout ?? '', stderr: result.stderr ?? '' };
}

describe('docker/check-image.sh agents wall', () => {
  it('passes a plain agents container that keeps the wall', () => {
    const run = runWall();
    expect(run.status, run.stderr).toBe(0);
  });

  it('refuses an agents wall check without a bots container id', () => {
    const run = runWall({ botsCid: '' });
    expect(run.status).not.toBe(0);
    expect(run.stderr).toContain('no bots container id was given');
  });

  it('refuses agents that are privileged or run as root', () => {
    const privileged = runWall({ env: { WALL_PRIVILEGED: 'true' } });
    expect(privileged.status).not.toBe(0);
    expect(privileged.stderr).toContain('privileged');
    const root = runWall({ env: { WALL_USER: 'root' } });
    expect(root.status).not.toBe(0);
    expect(root.stderr).toContain('runs as user root');
  });

  it('refuses agents on the bots network and agents on the default network', () => {
    const shared = runWall({ env: { WALL_NETS: 'project_default', WALL_NETMODE: 'project_agents-net', WALL_BOTS_NETS: 'project_default' } });
    expect(shared.status).not.toBe(0);
    expect(shared.stderr).toContain('shares the network');
    const defaultNet = runWall({ env: { WALL_NETS: 'project_default', WALL_NETMODE: 'project_default' } });
    expect(defaultNet.status).not.toBe(0);
    expect(defaultNet.stderr).toContain('default network');
  });

  it('refuses agents that can read a bots marker through a locked folder', () => {
    const run = runWall({ env: { WALL_MARKER: 'state' } });
    expect(run.status).not.toBe(0);
    expect(run.stderr).toContain('bots marker');
  });

  it('refuses an agents environment that still names the bots layout', () => {
    const run = runWall({ env: { WALL_ENV_BAD: '1' } });
    expect(run.status).not.toBe(0);
    expect(run.stderr).toContain('environment still names the bots layout');
  });

  it('accepts the five vault mounts of an encrypted agents container', () => {
    const run = runWall({
      form: 'vault',
      env: { WALL_MOUNTS: VAULT_MOUNTS, WALL_READONLY: 'true' },
    });
    expect(run.status, run.stderr).toBe(0);
    const wrong = runWall({ form: 'vault', env: { WALL_MOUNTS: VAULT_MOUNTS, WALL_READONLY: 'false' } });
    expect(wrong.status).not.toBe(0);
    expect(wrong.stderr).toContain('read only');
  });

  it('checks agents health and the wall again after the rebuild and checks the agents stop code', () => {
    const text = readFileSync(join(DOCKER_DIR, 'check-image.sh'), 'utf8');
    const rebuildAt = text.indexOf('compose_new up -d');
    expect(rebuildAt).toBeGreaterThanOrEqual(0);
    const rebuild = text.slice(rebuildAt, text.indexOf('# Stop the container', rebuildAt));
    expect(rebuild).toContain('wait_healthy agents');
    expect(rebuild).toMatch(/check_agents_wall "\$agents_cid" plain "\$bots_cid"/);
    expect(text).toContain('agents_state=');
    expect(text).toContain('agents_exit_code=');
  });
});
