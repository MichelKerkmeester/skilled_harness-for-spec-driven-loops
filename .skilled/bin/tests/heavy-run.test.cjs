// ───────────────────────────────────────────────────────────────────
// MODULE: Heavy Run Lock Tests
// ───────────────────────────────────────────────────────────────────
'use strict';

// Run: node --test <this file>. Every command here is a short sleep or echo, and each test has
// its own state folder, so the machine's real slot is never touched.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const HEAVY_RUN = path.resolve(__dirname, '..', 'heavy-run');

// ─────────────────────────────────────────────────────────────────────────────
// 1. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

function sandbox(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'heavy-run-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const env = { ...process.env, HEAVY_RUN_STATE: path.join(dir, 'state') };
  delete env.GITHUB_ACTIONS;
  delete env.HEAVY_RUN_ACTIVE;
  return { dir, env };
}

function run(args, env) {
  return spawnSync(HEAVY_RUN, args, { env, encoding: 'utf8', timeout: 60000 });
}

function start(args, env, stdio = 'ignore') {
  const child = spawn(HEAVY_RUN, args, { env, stdio });
  child.done = new Promise((resolve) => child.on('exit', (code, signal) => resolve({ code, signal })));
  return child;
}

async function until(check, label) {
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    if (check()) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  assert.fail(`timed out waiting for ${label}`);
}

function isAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function readPid(file) {
  try {
    return Number(fs.readFileSync(file, 'utf8')) || 0;
  } catch {
    return 0;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. TESTS
// ─────────────────────────────────────────────────────────────────────────────

test('passes the output, exit code and arguments of the command through', (t) => {
  const { env } = sandbox(t);
  const result = run(['run', '--', 'sh', '-c', 'echo "$1"; exit 7', 'sh', 'a b'], env);
  assert.equal(result.stdout, 'a b\n');
  assert.equal(result.status, 7);
  assert.equal(run(['run', 'no-such-program-here'], env).status, 127);
  assert.equal(run(['run'], env).status, 2);
});

test('runs one command at a time and in order of arrival', async (t) => {
  const { dir, env } = sandbox(t);
  const log = path.join(dir, 'log');
  const step = (name) => ['run', 'sh', '-c', `echo start-${name} >> "${log}"; sleep 0.4; echo end-${name} >> "${log}"`];
  const children = [];
  for (const name of ['a', 'b', 'c']) {
    children.push(start(step(name), env));
    await until(() => run(['status'], env).stdout.includes(`start-${name}`), `${name} to join`);
  }
  for (const child of children) assert.equal((await child.done).code, 0);
  assert.equal(
    fs.readFileSync(log, 'utf8'),
    ['a', 'b', 'c'].map((name) => `start-${name}\nend-${name}\n`).join(''),
  );
});

test('a heavy-run inside a held slot starts directly, and a stale marker does not', (t) => {
  const { env } = sandbox(t);
  assert.equal(run(['run', HEAVY_RUN, 'run', 'echo', 'inner'], env).stdout, 'inner\n');
  assert.equal(run(['pause', '0.03'], env).status, 0);
  const startedAt = Date.now();
  assert.equal(run(['run', 'true'], { ...env, HEAVY_RUN_ACTIVE: '1' }).status, 0);
  assert.ok(Date.now() - startedAt > 1000, 'a stale marker must not skip the pause');
});

test('stops the whole process group at the time limit and frees the slot', async (t) => {
  const { dir, env } = sandbox(t);
  const pidFile = path.join(dir, 'pid');
  const result = run(['run', '--limit', '0.02', 'sh', '-c', `sleep 60 & echo $! > "${pidFile}"; wait`], env);
  assert.equal(result.status, 124);
  assert.match(result.stderr, /minute limit/);
  await until(() => !isAlive(readPid(pidFile)), 'the background child to stop');
  assert.equal(run(['run', 'true'], env).status, 0);
});

test('stops a background process the command left behind', async (t) => {
  const { dir, env } = sandbox(t);
  const pidFile = path.join(dir, 'pid');
  assert.equal(run(['run', 'sh', '-c', `sleep 60 & echo $! > "${pidFile}"`], env).status, 0);
  await until(() => !isAlive(readPid(pidFile)), 'the leftover to stop');
});

test('a stop signal reaches the command, and a waiting run leaves the queue', async (t) => {
  const { dir, env } = sandbox(t);
  const pidFile = path.join(dir, 'pid');
  const holder = start(['run', 'sh', '-c', `echo $$ > "${pidFile}"; exec sleep 60`], env);
  await until(() => readPid(pidFile), 'the holder to start');
  const waiter = start(['run', 'echo', 'waiter'], env);
  await until(() => /waiting: echo waiter/.test(run(['status'], env).stdout), 'the waiter to queue');
  waiter.kill('SIGTERM');
  assert.equal((await waiter.done).code, 143);
  assert.doesNotMatch(run(['status'], env).stdout, /waiting/);
  holder.kill('SIGINT');
  assert.equal((await holder.done).code, 130);
  assert.equal(isAlive(readPid(pidFile)), false);
});

async function startAndKillWrapper(dir, env, options, script) {
  const pidFile = path.join(dir, 'pid');
  const holder = start(['run', ...options, 'sh', '-c', `echo $$ > "${pidFile}"; ${script}`], env);
  await until(() => readPid(pidFile), 'the holder to start');
  await until(() => fs.readFileSync(path.join(env.HEAVY_RUN_STATE, 'holder.json'), 'utf8').includes('group_started'), 'the record');
  holder.kill('SIGKILL');
  await holder.done;
  assert.equal(isAlive(readPid(pidFile)), true);
  return pidFile;
}

test('the next run waits for the command of a killed wrapper, and a nested call in it does not', async (t) => {
  const { dir, env } = sandbox(t);
  const log = path.join(dir, 'log');
  const nested = `sleep 1; "${HEAVY_RUN}" run sh -c 'echo nested >> "$0"' "${log}"; sleep 1; echo end >> "${log}"`;
  await startAndKillWrapper(dir, env, [], nested);
  const next = run(['run', 'sh', '-c', `echo next >> "${log}"`], env);
  assert.equal(next.status, 0);
  assert.match(next.stderr, /still runs/);
  assert.equal(fs.readFileSync(log, 'utf8'), 'nested\nend\nnext\n');
});

test('the next run stops the command of a killed wrapper once its limit has passed', async (t) => {
  const { dir, env } = sandbox(t);
  const pidFile = await startAndKillWrapper(dir, env, ['--limit', '0.05'], 'exec sleep 60');
  assert.equal(run(['run', 'true'], env).status, 0);
  await until(() => !isAlive(readPid(pidFile)), 'the orphan to stop');
});

/** Put a `ps` first on the PATH that runs one shell line before it answers. */
function withPs(dir, env, line) {
  const bin = path.join(dir, 'bin');
  fs.mkdirSync(bin);
  fs.writeFileSync(path.join(bin, 'ps'), `#!/bin/sh\n${line}\n`, { mode: 0o755 });
  return { ...env, PATH: `${bin}:${env.PATH}` };
}

test('a wrapper killed while its command starts still leaves a record the next run waits for', async (t) => {
  const { dir, env } = sandbox(t);
  const log = path.join(dir, 'log');
  const marker = path.join(dir, 'marker');
  const slow = withPs(dir, env, `echo > "${marker}"; sleep 1; exec /bin/ps "$@"`);
  const holder = start(['run', 'sh', '-c', `sleep 1; echo end >> "${log}"`], slow);
  await until(() => fs.existsSync(marker), 'the command to start');
  holder.kill('SIGKILL');
  await holder.done;
  assert.equal(run(['run', 'sh', '-c', `echo next >> "${log}"`], env).status, 0);
  assert.equal(fs.readFileSync(log, 'utf8'), 'end\nnext\n');
});

test('the next run keeps waiting for the command of a killed wrapper when ps fails', async (t) => {
  const { dir, env } = sandbox(t);
  const log = path.join(dir, 'log');
  await startAndKillWrapper(dir, env, [], `sleep 2; echo end >> "${log}"`);
  const next = run(['run', 'sh', '-c', `echo next >> "${log}"`], withPs(dir, env, 'exit 1'));
  assert.equal(next.status, 0);
  assert.equal(fs.readFileSync(log, 'utf8'), 'end\nnext\n');
});

test('a never-stop command of a killed wrapper is never signalled, also past its limit', async (t) => {
  const { dir, env } = sandbox(t);
  const log = path.join(dir, 'log');
  await startAndKillWrapper(dir, env, ['--never-stop', '--limit', '0.02'], `sleep 4; echo end >> "${log}"`);
  const next = run(['run', 'sh', '-c', `echo next >> "${log}"`], env);
  assert.match(next.stderr, /must not be stopped.*command pid \d+/);
  assert.equal(fs.readFileSync(log, 'utf8'), 'end\nnext\n');
});

test('a never-stop command outlasts its limit, a stop signal and a closed terminal, and its exit code comes through', async (t) => {
  const { dir, env } = sandbox(t);
  const pidFile = path.join(dir, 'pid');
  const args = ['run', '--never-stop', '--limit', '0.01', 'sh', '-c', `echo $$ > "${pidFile}"; sleep 2; exit 5`];
  const holder = start(args, env, ['ignore', 'ignore', 'pipe']);
  // Closing the reader stands in for a terminal that went away.
  holder.stderr.destroy();
  await until(() => readPid(pidFile), 'the holder to start');
  holder.kill('SIGHUP');
  assert.deepEqual(await holder.done, { code: 5, signal: null });
});

test('a pause holds back new runs until resume', async (t) => {
  const { env } = sandbox(t);
  run(['pause', '10'], env);
  const child = start(['run', 'true'], env);
  await until(() => /waiting: true/.test(run(['status'], env).stdout), 'the run to queue');
  assert.match(run(['status'], env).stdout, /running: nothing[\s\S]*paused: 10 min left/);
  run(['resume'], env);
  assert.equal((await child.done).code, 0);
});

test('starts directly in a GitHub job, even while paused', (t) => {
  const { env } = sandbox(t);
  run(['pause', '10'], env);
  assert.equal(run(['run', 'true'], { ...env, GITHUB_ACTIONS: 'true' }).status, 0);
});
