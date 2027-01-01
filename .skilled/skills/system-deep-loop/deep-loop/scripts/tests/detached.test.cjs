// ───────────────────────────────────────────────────────────────────
// MODULE: Detached loop run tests
// ───────────────────────────────────────────────────────────────────
'use strict';

const assert = require('node:assert/strict');
const childProcess = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const SCRIPT_PATH = path.join(__dirname, '..', 'detached.cjs');
const DRIVER_PATH = path.join(__dirname, '..', 'detached-driver.cjs');
const LOOP_PATH = path.join(__dirname, '..', 'loop.cjs');
const STATE_MODULE = path.join(__dirname, '..', 'detached-state.cjs');
const { processAlive, processStartToken, groupExists, shouldSkipGroupKill } = require(STATE_MODULE);

// Directories a test made are removed when the test process exits, not in
// after hooks. After hooks run in registration order, so a directory removed
// by an early hook would be gone before a later hook read the pid lists a
// run wrote inside it, and the processes those pids name would leak.
const cleanupDirs = [];

process.on('exit', () => {
  for (const dir of cleanupDirs) {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      // The directory is already gone.
    }
  }
});

function registerCleanupDir(dir) {
  cleanupDirs.push(dir);
}

// ───────────────────────────────────────────────────────────────────
// 1. FIXTURES
// ───────────────────────────────────────────────────────────────────

function makeGoal() {
  return [
    '### Decisions',
    '',
    '| ID | Decision |',
    '|---|---|',
    '| D1 | Loop: list. Cap: 3 rounds. No-progress exit: stop and report if no fix is produced. |',
    '',
  ].join('\n');
}

function makeLoop() {
  return [
    '| id | after | executor | mutates | evidence bar | verify |',
    '|---|---|---|---|---|---|',
    '| inspect |  | local agent | no | finding is recorded | test -e .git |',
    '',
  ].join('\n');
}

// A packet that loop.cjs status reads as continue with a rebind row, which
// is what start requires before it spawns a driver. The rebind row is
// written by loop.cjs itself, so its contract digests match the files.
function createReadyPacket(t) {
  const packetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'detached-packet-'));
  registerCleanupDir(packetDir);
  fs.writeFileSync(path.join(packetDir, 'goal.md'), makeGoal(), 'utf8');
  fs.writeFileSync(path.join(packetDir, 'loop.md'), makeLoop(), 'utf8');
  childProcess.execFileSync('git', ['init', '-q'], { cwd: packetDir, stdio: 'ignore' });
  const rebind = childProcess.spawnSync(process.execPath, [LOOP_PATH, 'rebind', '--packet', packetDir], {
    encoding: 'utf8',
    env: { ...process.env, DEEP_LOOP_RUN_INDEX: '' },
  });
  assert.equal(rebind.status, 0, 'rebind failed: ' + rebind.stderr + rebind.stdout);
  return packetDir;
}

// A packet whose loop status is not continue, because the one item is
// already verified. The verified row is written through loop.cjs record so
// its binding and digests match.
function createDonePacket(t) {
  const packetDir = createReadyPacket(t);
  const record = childProcess.spawnSync(process.execPath, [
    LOOP_PATH, 'record', '--packet', packetDir, '--item', 'inspect', '--status', 'failed',
  ], {
    encoding: 'utf8',
    env: { ...process.env, DEEP_LOOP_RUN_INDEX: '' },
  });
  assert.equal(record.status, 0, 'record failed: ' + record.stderr + record.stdout);
  return packetDir;
}

// A ready packet that lives in a subdirectory of a repository, so the
// repository root differs from the packet folder.
function createPacketInRepo(t) {
  const repoDir = fs.mkdtempSync(path.join(os.tmpdir(), 'detached-repo-'));
  registerCleanupDir(repoDir);
  childProcess.execFileSync('git', ['init', '-q'], { cwd: repoDir, stdio: 'ignore' });
  const packetDir = path.join(repoDir, 'packet');
  fs.mkdirSync(packetDir);
  fs.writeFileSync(path.join(packetDir, 'goal.md'), makeGoal(), 'utf8');
  fs.writeFileSync(path.join(packetDir, 'loop.md'), makeLoop(), 'utf8');
  const rebind = childProcess.spawnSync(process.execPath, [LOOP_PATH, 'rebind', '--packet', packetDir], {
    encoding: 'utf8',
    env: { ...process.env, DEEP_LOOP_RUN_INDEX: '' },
  });
  assert.equal(rebind.status, 0, 'rebind failed: ' + rebind.stderr + rebind.stdout);
  return { repoDir, packetDir };
}

// ───────────────────────────────────────────────────────────────────
// 2. FAKE CLAUDE
// ───────────────────────────────────────────────────────────────────

// The fake claude records its args, env, pid, cwd, invocation count and the
// wake files it sees beside the STOP file, because DEEP_LOOP_STOP_FILE is the
// one variable the driver passes to the child that names a writable location.
// It then behaves by the mode baked in at creation time. It is a node script
// so the records it writes need no shell escaping. No test calls a model.
function makeFakeClaude(t, options = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fake-claude-'));
  registerCleanupDir(dir);
  const claudePath = path.join(dir, 'claude');
  const mode = options.mode || 'ok';
  const script = `#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const MODE = ${JSON.stringify(mode)};
const stopFile = process.env.DEEP_LOOP_STOP_FILE || '';
let recordDir = null;
let count = 0;
if (stopFile) {
  recordDir = path.dirname(stopFile);
  const args = process.argv.slice(2);
  fs.appendFileSync(path.join(recordDir, 'claude-args.txt'), args.join(' ') + '\\n');
  const envText = Object.keys(process.env).sort().map((k) => k + '=' + process.env[k]).join('\\n') + '\\n';
  fs.writeFileSync(path.join(recordDir, 'claude-env.txt'), envText);
  fs.appendFileSync(path.join(recordDir, 'claude-pids.txt'), String(process.pid) + '\\n');
  fs.appendFileSync(path.join(recordDir, 'claude-cwd.txt'), process.cwd() + '\\n');
  try {
    count = Number(fs.readFileSync(path.join(recordDir, 'claude-count.txt'), 'utf8').trim()) || 0;
  } catch {
    count = 0;
  }
  count += 1;
  fs.writeFileSync(path.join(recordDir, 'claude-count.txt'), String(count) + '\\n');
  let listing = '';
  try {
    listing = fs.readdirSync(path.join(recordDir, 'wakes')).sort().join(' ');
  } catch {
    listing = '';
  }
  fs.writeFileSync(path.join(recordDir, 'claude-wakes-' + count + '.txt'), listing + '\\n');
}

function sessionIdFromArgs() {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length - 1; i += 1) {
    if (args[i] === '--session-id' || args[i] === '--resume') return args[i + 1];
  }
  return '';
}

function emitInit(model) {
  const record = { type: 'system', subtype: 'init', session_id: sessionIdFromArgs(), model };
  process.stdout.write(JSON.stringify(record) + '\\n');
}

function emitLine(record) {
  process.stdout.write(JSON.stringify(record) + '\\n');
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  if (MODE === 'signin') {
    process.stderr.write('Error: Please sign in to continue\\n');
    process.exit(1);
  }
  if (MODE === 'limit') {
    process.stderr.write('Error: Usage limit reached. Try again later.\\n');
    process.exit(1);
  }
  if (MODE === 'wrong-model') {
    emitInit('wrong-model-xyz');
    process.exit(0);
  }
  if (MODE === 'wrong-model-slow') {
    emitInit('wrong-model-xyz');
    await sleep(300000);
    process.exit(0);
  }
  if (MODE === 'alias-model') {
    emitInit('claude-opus-4[fast]');
    process.exit(0);
  }
  if (MODE === 'silent') {
    await sleep(300000);
    process.exit(0);
  }
  if (MODE === 'fail-first') {
    if (count <= 1) process.exit(1);
    emitInit('test-model');
    process.exit(0);
  }
  if (MODE === 'talks') {
    emitLine({ type: 'assistant', message: { content: [{ type: 'text', text: 'I will check the sign in state and the quota now' }] } });
    emitLine({ type: 'result', subtype: 'success', is_error: false, result: 'The wake talked about sign in and quota and authentication but succeeded' });
    process.exit(0);
  }
  if (MODE === 'result-signin') {
    emitLine({ type: 'result', subtype: 'error_during_execution', is_error: true, result: 'Error: Please sign in to continue' });
    process.exit(0);
  }
  if (MODE === 'stderr-quota-ok') {
    process.stderr.write('warning: quota and rate limit discussed in passing\\n');
    emitInit('test-model');
    process.exit(0);
  }
  if (MODE === 'limit-once') {
    if (count <= 1) {
      process.stderr.write('Error: Usage limit reached. Try again later.\\n');
      process.exit(1);
    }
    emitInit('test-model');
    process.exit(0);
  }
  if (MODE === 'limit-every-other') {
    if (count % 2 === 1) {
      process.stderr.write('Error: Usage limit reached. Try again later.\\n');
      process.exit(1);
    }
    emitInit('test-model');
    process.exit(0);
  }
  if (MODE === 'grandchild') {
    const child = require('node:child_process').spawn('sleep', ['300'], { stdio: 'ignore' });
    child.unref();
    if (recordDir) {
      fs.appendFileSync(path.join(recordDir, 'claude-grandchildren.txt'), String(child.pid) + '\\n');
    }
    emitInit('test-model');
    process.exit(0);
  }
  if (MODE === 'grandchild-stubborn') {
    // A group member that ignores TERM, so only an escalation ends it.
    const stubborn = require('node:child_process').spawn(process.execPath, ['-e', 'process.on("SIGTERM", function () {}); setInterval(function () {}, 1000);'], { stdio: 'ignore' });
    stubborn.unref();
    if (recordDir) {
      fs.appendFileSync(path.join(recordDir, 'claude-grandchildren.txt'), String(stubborn.pid) + '\\n');
    }
    emitInit('test-model');
    process.exit(0);
  }
  if (MODE === 'early-result-huge-tail') {
    // A result record at the start of a wake file far larger than any tail
    // window, then filler, so only a whole-file read finds the result.
    emitInit('test-model');
    emitLine({ type: 'result', subtype: 'error_during_execution', is_error: true, result: 'Error: Please sign in to continue' });
    const filler = 'x'.repeat(900);
    for (let index = 0; index < 2500; index += 1) {
      emitLine({ type: 'assistant', message: { content: [{ type: 'text', text: filler + index }] } });
    }
    process.exit(0);
  }
  if (MODE === 'big-result-signin') {
    // A result record whose own line is larger than the tail window, so
    // only a read of that one line finds it.
    emitInit('test-model');
    emitLine({ type: 'result', subtype: 'error_during_execution', is_error: true, result: 'Error: Please sign in to continue ' + 'x'.repeat(2 * 1024 * 1024) });
    process.exit(0);
  }
  if (MODE === 'huge-result') {
    // A result record whose own line is beyond the result line cap, on the
    // first wake only, so the log names it and the run goes on.
    emitInit('test-model');
    if (count <= 1) {
      emitLine({ type: 'result', subtype: 'error_during_execution', is_error: true, result: 'Error: Please sign in to continue ' + 'x'.repeat(33 * 1024 * 1024) });
    }
    process.exit(0);
  }
  emitInit('test-model');
  process.exit(0);
}

main();
`;
  fs.writeFileSync(claudePath, script, { mode: 0o755 });
  return dir;
}

// ───────────────────────────────────────────────────────────────────
// 3. HELPERS
// ───────────────────────────────────────────────────────────────────

// The environment every CLI call runs with. DEEP_LOOP_STOP_FILE is removed,
// because a start refuses when the variable is set and the suite itself may
// run inside a wake. A test that means to set it asks for that explicitly.
function baseEnv(extra = {}) {
  const env = { ...process.env, ...extra };
  delete env.DEEP_LOOP_STOP_FILE;
  return env;
}

function runCli(args, options = {}) {
  const { keepStopFileEnv, ...rest } = options;
  const env = { ...process.env, ...(options.env || {}) };
  if (keepStopFileEnv !== true) {
    delete env.DEEP_LOOP_STOP_FILE;
  }
  return childProcess.spawnSync(process.execPath, [SCRIPT_PATH, ...args], {
    encoding: 'utf8',
    timeout: 30000,
    ...rest,
    env,
  });
}

function readJsonResult(result) {
  assert.notEqual(result.stdout.trim(), '', 'expected JSON on stdout, got stderr: ' + result.stderr);
  return JSON.parse(result.stdout.trim());
}

// All the env the driver needs shortened for tests, so no test waits on a
// production timeout.
function testDriverEnv(extra = {}) {
  return {
    DEEP_LOOP_DETACHED_TEST_HEARTBEAT_INTERVAL_MS: '200',
    DEEP_LOOP_DETACHED_TEST_QUIET_TIMEOUT_MS: '3000',
    DEEP_LOOP_DETACHED_TEST_LIMIT_WAIT_MS: '200',
    DEEP_LOOP_DETACHED_TEST_LIMIT_MAX_RETRIES: '3',
    DEEP_LOOP_DETACHED_TEST_BETWEEN_WAKES_MS: '100',
    DEEP_LOOP_DETACHED_TEST_STOP_POLL_MS: '100',
    ...extra,
  };
}

// Wait until the predicate holds or the deadline passes.
async function waitFor(predicate, timeoutMs, label) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error('timed out waiting for ' + label);
}

// Read the driver.json a start wrote.
function readDriverJson(packetDir) {
  const driverPath = path.join(packetDir, '.detached', 'driver.json');
  return JSON.parse(fs.readFileSync(driverPath, 'utf8'));
}

// Read the status.json the driver writes.
function readStatusJson(packetDir) {
  const statusPath = path.join(packetDir, '.detached', 'status.json');
  try {
    return JSON.parse(fs.readFileSync(statusPath, 'utf8'));
  } catch {
    return null;
  }
}

// Every process a test starts is recorded here, so the suite can prove at
// the end that none of them is still alive.
const startedProcesses = [];

function recordProcess(pid) {
  if (Number.isInteger(pid) && pid > 0) {
    startedProcesses.push(pid);
  }
}

// Read the pids a fake claude recorded into one of its list files.
function readRecordedPids(packetDir, filename) {
  try {
    return fs.readFileSync(path.join(packetDir, '.detached', filename), 'utf8')
      .split('\n')
      .filter((line) => line.trim().length > 0)
      .map((line) => Number(line.trim()))
      .filter((pid) => Number.isInteger(pid) && pid > 0);
  } catch {
    return [];
  }
}

// End a driver the test started and every child the fake claude recorded,
// also when the test fails. The driver is killed first, so it cannot spawn
// another child after the child lists are read. The lists are then read
// until no new pid appears for a while, because a child that booted slowly
// writes its pid late and that pid must still be killed. The packet
// directory still exists here, because directories are removed when the
// test process exits, not in after hooks.
function killRunProcesses(t, packetDir, driverPid, driverPgid) {
  recordProcess(driverPid);
  t.after(async () => {
    try {
      process.kill(-driverPgid, 'SIGKILL');
    } catch {
      // The group already exited.
    }
    try {
      process.kill(driverPid, 'SIGKILL');
    } catch {
      // The process already exited.
    }
    const seen = new Set();
    const deadline = Date.now() + 3000;
    let lastNewAt = Date.now();
    while (Date.now() < deadline) {
      let found = false;
      for (const filename of ['claude-pids.txt', 'claude-grandchildren.txt']) {
        for (const pid of readRecordedPids(packetDir, filename)) {
          if (seen.has(pid)) continue;
          seen.add(pid);
          found = true;
          recordProcess(pid);
          try {
            process.kill(-pid, 'SIGKILL');
          } catch {
            // The group already exited.
          }
          try {
            process.kill(pid, 'SIGKILL');
          } catch {
            // The process already exited.
          }
        }
      }
      if (found) {
        lastNewAt = Date.now();
      } else if (Date.now() - lastNewAt > 400) {
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  });
}

// The phases that name an end of the run.
const END_PHASES = new Set([
  'done', 'capped', 'no_progress', 'stuck', 'needs-sign-in', 'wrong-model', 'stopped', 'timeout',
]);

// Wait until the driver names an end phase, and return that phase.
async function waitForEndPhase(packetDir, timeoutMs) {
  let phase = null;
  await waitFor(() => {
    const status = readStatusJson(packetDir);
    if (status !== null && END_PHASES.has(status.phase)) {
      phase = status.phase;
      return true;
    }
    return false;
  }, timeoutMs, 'an end phase');
  return phase;
}

// Start a detached run and return the parsed result. The fake claude
// directory is put first in PATH. The fake claude writes its records inside
// the packet's .detached directory. Registers cleanup for the driver process
// and its children before the packet directory cleanup runs.
function startDetached(t, packetDir, fakeClaudeDir, extraArgs = [], extraEnv = {}, model = 'test-model') {
  const argsFile = path.join(packetDir, '.detached', 'claude-args.txt');
  const envFile = path.join(packetDir, '.detached', 'claude-env.txt');
  const result = runCli([
    'start',
    '--packet', packetDir,
    '--model', model,
    '--allow-unattended', 'yes run without prompts',
    ...extraArgs,
  ], {
    env: baseEnv({
      PATH: fakeClaudeDir + ':' + process.env.PATH,
      ...testDriverEnv(),
      ...extraEnv,
    }),
  });
  if (result.status === 0) {
    try {
      const body = JSON.parse(result.stdout.trim());
      if (body.ok && Number.isInteger(body.pid)) {
        const driver = readDriverJson(packetDir);
        killRunProcesses(t, packetDir, body.pid, driver.pgid || body.pid);
      }
    } catch {
      // The start did not produce a readable result.
    }
  }
  return { result, argsFile, envFile };
}

// A fake git that sleeps before it answers, but only for callers whose
// parent command matches the pattern, and optionally writes a marker file
// when the sleep starts. The driver looks up the repository root with git
// and loop.cjs resolves the binding with git, so a delay holds the caller
// at a known point. Every other caller gets the real git at once.
function makeSlowGitDir(t, options = {}) {
  const pattern = options.pattern || 'detached-driver';
  const sleepSeconds = options.sleepSeconds === undefined ? 6 : options.sleepSeconds;
  const markerFile = options.markerFile || null;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'slow-git-'));
  registerCleanupDir(dir);
  const gitPath = path.join(dir, 'git');
  const script = '#!/bin/sh\n'
    + 'case "$(ps -o command= -p "$PPID")" in\n'
    + '  *' + pattern + '*) '
    + (markerFile !== null ? ': > "' + markerFile + '"; ' : '')
    + 'sleep ' + sleepSeconds + ' ;;\n'
    + 'esac\n'
    + 'exec /usr/bin/git "$@"\n';
  fs.writeFileSync(gitPath, script, { mode: 0o755 });
  return dir;
}

// Start in the background, for tests that must act while the start runs.
// The cleanup waits for the start to exit, gives a booting driver a moment
// to write its record, then ends the driver and every child the fake claude
// recorded. The start is sent SIGCONT first, because a test may have stopped
// it.
function startDetachedAsync(t, packetDir, pathDirs, extraArgs = [], extraEnv = {}) {
  const env = baseEnv({
    PATH: pathDirs.join(':') + ':' + process.env.PATH,
    ...testDriverEnv(),
    ...extraEnv,
  });
  const child = childProcess.spawn(process.execPath, [
    SCRIPT_PATH, 'start', '--packet', packetDir, '--model', 'test-model',
    '--allow-unattended', 'yes run without prompts', ...extraArgs,
  ], { env });
  recordProcess(child.pid);
  let out = '';
  let err = '';
  child.stdout.on('data', (d) => { out += d; });
  child.stderr.on('data', (d) => { err += d; });
  const exit = new Promise((resolve) => child.on('exit', (code) => resolve(code)));
  t.after(async () => {
    try {
      process.kill(child.pid, 'SIGCONT');
    } catch {
      // The start already exited.
    }
    try {
      process.kill(child.pid, 'SIGKILL');
    } catch {
      // The start already exited.
    }
    await Promise.race([exit, new Promise((resolve) => setTimeout(resolve, 3000))]);
    const driverJson = path.join(packetDir, '.detached', 'driver.json');
    const deadline = Date.now() + 8000;
    while (!fs.existsSync(driverJson) && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    let driver = null;
    try {
      driver = readDriverJson(packetDir);
    } catch {
      // No record was written.
    }
    if (driver !== null && Number.isInteger(driver.pid)) {
      recordProcess(driver.pid);
      try {
        process.kill(-(driver.pgid || driver.pid), 'SIGKILL');
      } catch {
        // The group already exited.
      }
      try {
        process.kill(driver.pid, 'SIGKILL');
      } catch {
        // The process already exited.
      }
    }
    const seen = new Set();
    const pidDeadline = Date.now() + 3000;
    let lastNewAt = Date.now();
    while (Date.now() < pidDeadline) {
      let found = false;
      for (const filename of ['claude-pids.txt', 'claude-grandchildren.txt']) {
        for (const pid of readRecordedPids(packetDir, filename)) {
          if (seen.has(pid)) continue;
          seen.add(pid);
          found = true;
          recordProcess(pid);
          try {
            process.kill(-pid, 'SIGKILL');
          } catch {
            // The group already exited.
          }
          try {
            process.kill(pid, 'SIGKILL');
          } catch {
            // The process already exited.
          }
        }
      }
      if (found) {
        lastNewAt = Date.now();
      } else if (Date.now() - lastNewAt > 400) {
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  });
  return { child, exit, out: () => out, err: () => err };
}

// Register cleanup for whatever run a packet directory holds, for tests that
// call the CLI directly instead of through startDetached. The record is read
// late, because a start that was refused may still have left one behind on
// the code under test.
function cleanupRecordedRun(t, packetDir) {
  t.after(async () => {
    let driver = null;
    try {
      driver = readDriverJson(packetDir);
    } catch {
      // No record was written.
    }
    if (driver !== null && Number.isInteger(driver.pid)) {
      recordProcess(driver.pid);
      try {
        process.kill(-(driver.pgid || driver.pid), 'SIGKILL');
      } catch {
        // The group already exited.
      }
      try {
        process.kill(driver.pid, 'SIGKILL');
      } catch {
        // The process already exited.
      }
    }
    for (const filename of ['claude-pids.txt', 'claude-grandchildren.txt']) {
      for (const pid of readRecordedPids(packetDir, filename)) {
        recordProcess(pid);
        try {
          process.kill(-pid, 'SIGKILL');
        } catch {
          // The group already exited.
        }
        try {
          process.kill(pid, 'SIGKILL');
        } catch {
          // The process already exited.
        }
      }
    }
  });
}

// ───────────────────────────────────────────────────────────────────
// 4. START AND REFUSALS
// ───────────────────────────────────────────────────────────────────

test('start refuses when loop.cjs status does not exit 0', (t) => {
  const packetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'detached-packet-'));
  registerCleanupDir(packetDir);
  // No goal.md or loop.md, so loop.cjs status fails.
  const fakeDir = makeFakeClaude(t);
  const { result } = startDetached(t, packetDir, fakeDir);
  assert.equal(result.status, 1, result.stderr);
  const body = readJsonResult(result);
  assert.equal(body.ok, false);
  assert.match(body.errors[0], /status/);
});

test('start refuses when the loop stop is not continue', (t) => {
  const packetDir = createDonePacket(t);
  const fakeDir = makeFakeClaude(t);
  const { result } = startDetached(t, packetDir, fakeDir);
  assert.equal(result.status, 1, result.stderr);
  const body = readJsonResult(result);
  assert.equal(body.ok, false);
  assert.match(body.errors[0], /stop is \w+, not continue/);
});

test('start refuses when the state log has no rebind row', (t) => {
  const packetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'detached-packet-'));
  registerCleanupDir(packetDir);
  fs.writeFileSync(path.join(packetDir, 'goal.md'), makeGoal(), 'utf8');
  fs.writeFileSync(path.join(packetDir, 'loop.md'), makeLoop(), 'utf8');
  childProcess.execFileSync('git', ['init', '-q'], { cwd: packetDir, stdio: 'ignore' });
  // No loop-state.jsonl at all, so no rebind row.
  const fakeDir = makeFakeClaude(t);
  const { result } = startDetached(t, packetDir, fakeDir);
  assert.equal(result.status, 1, result.stderr);
  const body = readJsonResult(result);
  assert.equal(body.ok, false);
  assert.match(body.errors[0], /rebind/);
});

test('start refuses when STOP exists', (t) => {
  const packetDir = createReadyPacket(t);
  const detachedDir = path.join(packetDir, '.detached');
  fs.mkdirSync(detachedDir, { recursive: true });
  fs.writeFileSync(path.join(detachedDir, 'STOP'), 'now\n', 'utf8');
  const fakeDir = makeFakeClaude(t);
  const { result } = startDetached(t, packetDir, fakeDir);
  assert.equal(result.status, 1, result.stderr);
  const body = readJsonResult(result);
  assert.equal(body.ok, false);
  assert.match(body.errors[0], /STOP exists/);
});

test('start refuses when a detached run is already alive', async (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t);

  const first = startDetached(t, packetDir, fakeDir);
  assert.equal(first.result.status, 0, first.result.stderr);

  // A second start refuses because the first run is alive.
  const second = startDetached(t, packetDir, fakeDir);
  assert.equal(second.result.status, 1, second.result.stderr);
  const body = readJsonResult(second.result);
  assert.equal(body.ok, false);
  assert.match(body.errors[0], /already alive/);
});

test('start exits 2 when --allow-unattended is missing', (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t);
  const result = runCli([
    'start',
    '--packet', packetDir,
    '--model', 'test-model',
  ], {
    env: { ...process.env, PATH: fakeDir + ':' + process.env.PATH },
  });
  assert.equal(result.status, 2, result.stderr);
  const body = readJsonResult(result);
  assert.equal(body.ok, false);
  assert.match(body.errors[0], /allow-unattended/);
});

test('start exits 2 when --model is missing', (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t);
  const result = runCli([
    'start',
    '--packet', packetDir,
    '--allow-unattended', 'yes',
  ], {
    env: { ...process.env, PATH: fakeDir + ':' + process.env.PATH },
  });
  assert.equal(result.status, 2, result.stderr);
});

test('start exits 2 for an unknown lead', (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t);
  const { result } = startDetached(t, packetDir, fakeDir, ['--lead', 'bogus']);
  assert.equal(result.status, 2, result.stderr);
});

// ───────────────────────────────────────────────────────────────────
// 5. START SUCCEEDS AND THE DRIVER WRITES ITS RECORD
// ───────────────────────────────────────────────────────────────────

test('start writes the driver record before returning', async (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t);

  const { result } = startDetached(t, packetDir, fakeDir);
  assert.equal(result.status, 0, result.stderr);
  const body = readJsonResult(result);
  assert.equal(body.ok, true);
  assert.ok(Number.isInteger(body.pid));
  assert.equal(typeof body.startToken, 'string');
  assert.equal(body.lead, 'one');
  assert.equal(body.model, 'test-model');
  assert.ok(body.statusFile.endsWith('status.json'));
  assert.ok(body.noteLine.includes('pid ' + body.pid));

  // The driver wrote its own record.
  const driver = readDriverJson(packetDir);
  assert.equal(driver.pid, body.pid);
  assert.equal(driver.startToken, body.startToken);
  assert.equal(driver.lead, 'one');
  assert.equal(driver.model, 'test-model');
  assert.equal(driver.allowUnattended, 'yes run without prompts');
  assert.equal(driver.maxHours, 48);

  // The .gitignore keeps run records out of the index.
  const gitignore = fs.readFileSync(path.join(packetDir, '.detached', '.gitignore'), 'utf8');
  assert.equal(gitignore.trim(), '*');
});

test('start with --lead fresh records the lead', async (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t);

  const { result } = startDetached(t, packetDir, fakeDir, ['--lead', 'fresh']);
  assert.equal(result.status, 0, result.stderr);
  const body = readJsonResult(result);
  assert.equal(body.lead, 'fresh');
  const driver = readDriverJson(packetDir);
  assert.equal(driver.lead, 'fresh');
});

test('start with --max-hours records the cap', async (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t);

  const { result } = startDetached(t, packetDir, fakeDir, ['--max-hours', '1']);
  assert.equal(result.status, 0, result.stderr);
  const driver = readDriverJson(packetDir);
  assert.equal(driver.maxHours, 1);
});

// ───────────────────────────────────────────────────────────────────
// 6. THE RUN SURVIVES THE EXIT OF THE PARENT
// ───────────────────────────────────────────────────────────────────

test('the driver survives the exit of the process that started it', async (t) => {
  const packetDir = createReadyPacket(t);
  // Silent mode keeps the claude child alive, so the driver stays in its
  // wake instead of ending as stuck within the check window.
  const fakeDir = makeFakeClaude(t, { mode: 'silent' });

  // Start through an intermediate parent that exits right after.
  const wrapper = `
    const { spawnSync } = require('node:child_process');
    const env = { ...process.env, PATH: ${JSON.stringify(fakeDir + ':' + process.env.PATH)} };
    delete env.DEEP_LOOP_STOP_FILE;
    const result = spawnSync(process.execPath, ${JSON.stringify([SCRIPT_PATH, 'start', '--packet', packetDir, '--model', 'test-model', '--allow-unattended', 'yes'])}, {
      encoding: 'utf8',
      env,
    });
    process.stdout.write(result.stdout);
    process.exit(0);
  `;
  const wrapperResult = childProcess.spawnSync(process.execPath, ['-e', wrapper], {
    encoding: 'utf8',
    timeout: 15000,
    env: baseEnv({ ...testDriverEnv() }),
  });
  assert.equal(wrapperResult.status, 0, wrapperResult.stderr);
  const body = JSON.parse(wrapperResult.stdout.trim());
  assert.equal(body.ok, true);

  // Register cleanup now that the driver pid is known.
  const driver = readDriverJson(packetDir);
  killRunProcesses(t, packetDir, driver.pid, driver.pgid || driver.pid);

  // The wrapper has exited. The driver must still be alive.
  await new Promise((resolve) => setTimeout(resolve, 500));
  try {
    process.kill(driver.pid, 0);
  } catch {
    assert.fail('driver pid ' + driver.pid + ' is not alive after the parent exited');
  }
});

// ───────────────────────────────────────────────────────────────────
// 7. BOTH LEADS
// ───────────────────────────────────────────────────────────────────

test('lead one resumes the same session id across wakes', async (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t);

  const { result, argsFile } = startDetached(t, packetDir, fakeDir, ['--lead', 'one']);
  assert.equal(result.status, 0, result.stderr);

  // Wait for at least two wakes to appear in the args file.
  await waitFor(() => {
    try {
      const lines = fs.readFileSync(argsFile, 'utf8').trim().split('\n').filter(Boolean);
      return lines.length >= 2;
    } catch {
      return false;
    }
  }, 10000, 'two wakes');

  const lines = fs.readFileSync(argsFile, 'utf8').trim().split('\n').filter(Boolean);
  const firstLine = lines[0];
  const secondLine = lines[1];

  // The first wake carries --session-id, the second carries --resume with
  // the same id.
  assert.match(firstLine, /--session-id [0-9a-f-]{36}/);
  assert.match(secondLine, /--resume [0-9a-f-]{36}/);

  const sessionId = /--session-id ([0-9a-f-]{36})/.exec(firstLine)[1];
  const resumeId = /--resume ([0-9a-f-]{36})/.exec(secondLine)[1];
  assert.equal(resumeId, sessionId);
});

test('lead fresh takes a new session id each wake', async (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t);

  const { result, argsFile } = startDetached(t, packetDir, fakeDir, ['--lead', 'fresh']);
  assert.equal(result.status, 0, result.stderr);

  await waitFor(() => {
    try {
      const lines = fs.readFileSync(argsFile, 'utf8').trim().split('\n').filter(Boolean);
      return lines.length >= 2;
    } catch {
      return false;
    }
  }, 10000, 'two wakes');

  const lines = fs.readFileSync(argsFile, 'utf8').trim().split('\n').filter(Boolean);
  const firstId = /--session-id ([0-9a-f-]{36})/.exec(lines[0])[1];
  const secondId = /--session-id ([0-9a-f-]{36})/.exec(lines[1])[1];
  assert.notEqual(firstId, secondId);
  // Fresh never uses --resume.
  assert.ok(!lines[1].includes('--resume'));
});

// ───────────────────────────────────────────────────────────────────
// 8. ALLOW LIST OF VARIABLES
// ───────────────────────────────────────────────────────────────────

test('the driver starts with an allow list of variables', async (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t);

  // Set variables the driver must not inherit.
  const { result, envFile } = startDetached(t, packetDir, fakeDir, [], {
    SKILLED_LOOP_SECRET: 'should-not-pass',
    CLAUDE_PID: '99999',
    CLAUDE_CODE_SESSION_ID: 'should-not-pass',
    CLAUDECODE: '1',
    MESSAGING_SOCKET: '/tmp/sock',
    MESSAGING_TOKEN: 'secret',
  });
  assert.equal(result.status, 0, result.stderr);

  // Wait for the fake claude to record its env.
  await waitFor(() => fs.existsSync(envFile), 5000, 'claude env file');

  const envText = fs.readFileSync(envFile, 'utf8');
  // The allow list variables are present.
  assert.match(envText, /^PATH=/m);
  assert.match(envText, /^HOME=/m);
  // The inherited secrets are absent.
  assert.ok(!envText.includes('SKILLED_LOOP_SECRET'), 'SKILLED_LOOP_SECRET leaked');
  assert.ok(!envText.includes('CLAUDE_PID=99999'), 'CLAUDE_PID leaked');
  assert.ok(!envText.includes('CLAUDE_CODE_SESSION_ID=should-not-pass'), 'CLAUDE_CODE_SESSION_ID leaked');
  assert.ok(!envText.includes('MESSAGING_TOKEN=secret'), 'MESSAGING_TOKEN leaked');
  // The driver-set variables are present.
  assert.match(envText, /^AI_SESSION_CHILD=1$/m);
  assert.match(envText, /^CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS=0$/m);
  assert.match(envText, /^DEEP_LOOP_STOP_FILE=/m);
});

// ───────────────────────────────────────────────────────────────────
// 9. STATUS: ALIVE, DEAD, REUSED, NONE
// ───────────────────────────────────────────────────────────────────

test('status reports none when no run is recorded', (t) => {
  const packetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'detached-packet-'));
  registerCleanupDir(packetDir);
  const result = runCli(['status', '--packet', packetDir]);
  assert.equal(result.status, 0, result.stderr);
  const body = readJsonResult(result);
  assert.equal(body.state, 'none');
});

test('status reports alive for a live driver', async (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t);

  const { result: startResult } = startDetached(t, packetDir, fakeDir);
  assert.equal(startResult.status, 0, startResult.stderr);

  const result = runCli(['status', '--packet', packetDir]);
  assert.equal(result.status, 0, result.stderr);
  const body = readJsonResult(result);
  assert.equal(body.state, 'alive');
  assert.ok(Number.isInteger(body.pid));
  assert.equal(body.lead, 'one');
  assert.equal(body.model, 'test-model');
});

test('status reports dead for a driver that has exited', async (t) => {
  const packetDir = createReadyPacket(t);
  const detachedDir = path.join(packetDir, '.detached');
  fs.mkdirSync(detachedDir, { recursive: true });

  // Write a driver.json for a pid that does not exist.
  const fakePid = 999999;
  fs.writeFileSync(path.join(detachedDir, 'driver.json'), JSON.stringify({
    pid: fakePid,
    pgid: fakePid,
    startToken: 'Mon Jan  1 00:00:00 2024',
    lead: 'one',
    model: 'test-model',
    startedAt: new Date().toISOString(),
    maxHours: 48,
    allowUnattended: 'yes',
    wakes: 0,
  }), 'utf8');

  const result = runCli(['status', '--packet', packetDir]);
  assert.equal(result.status, 0, result.stderr);
  const body = readJsonResult(result);
  assert.equal(body.state, 'dead');
  assert.equal(body.pid, fakePid);
});

test('status reports reused when the pid belongs to another process', async (t) => {
  const packetDir = createReadyPacket(t);
  const detachedDir = path.join(packetDir, '.detached');
  fs.mkdirSync(detachedDir, { recursive: true });

  // Start a sleeper process and record its pid with a wrong start token.
  const sleeper = childProcess.spawn('sleep', ['30'], { detached: true });
  sleeper.unref();
  recordProcess(sleeper.pid);
  t.after(() => {
    try {
      process.kill(-sleeper.pid, 'SIGKILL');
    } catch {
      // Already gone.
    }
  });

  // Give it a moment to start, then read its real token.
  await new Promise((resolve) => setTimeout(resolve, 200));
  const realToken = processStartToken(sleeper.pid);
  assert.ok(realToken !== null, 'could not read sleeper start token');

  // Write a driver.json with a deliberately wrong token.
  fs.writeFileSync(path.join(detachedDir, 'driver.json'), JSON.stringify({
    pid: sleeper.pid,
    pgid: sleeper.pid,
    startToken: 'Mon Jan  1 00:00:00 2024',
    lead: 'one',
    model: 'test-model',
    startedAt: new Date().toISOString(),
    maxHours: 48,
    allowUnattended: 'yes',
    wakes: 0,
  }), 'utf8');

  const result = runCli(['status', '--packet', packetDir]);
  assert.equal(result.status, 0, result.stderr);
  const body = readJsonResult(result);
  assert.equal(body.state, 'reused');
  assert.equal(body.pid, sleeper.pid);
});

// ───────────────────────────────────────────────────────────────────
// 10. STOP BY FILE
// ───────────────────────────────────────────────────────────────────

test('stop by file lets the driver end its own child group', async (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t, { mode: 'silent' });

  const { result: startResult } = startDetached(t, packetDir, fakeDir);
  assert.equal(startResult.status, 0, startResult.stderr);

  // The driver is alive and working.
  const statusBefore = runCli(['status', '--packet', packetDir]);
  assert.equal(readJsonResult(statusBefore).state, 'alive');

  // Stop by file with a grace the driver can meet.
  const stopResult = runCli(['stop', '--packet', packetDir, '--grace-seconds', '5'], {
    env: { ...process.env, ...testDriverEnv() },
  });
  assert.equal(stopResult.status, 0, stopResult.stderr);
  const body = readJsonResult(stopResult);
  assert.equal(body.ok, true);

  // The driver has exited.
  await waitFor(() => {
    const status = runCli(['status', '--packet', packetDir]);
    return readJsonResult(status).state !== 'alive';
  }, 5000, 'driver exit');

  const statusAfter = runCli(['status', '--packet', packetDir]);
  const afterBody = readJsonResult(statusAfter);
  assert.notEqual(afterBody.state, 'alive');
});

// ───────────────────────────────────────────────────────────────────
// 11. STOP BY GROUP
// ───────────────────────────────────────────────────────────────────

test('stop by group sends TERM when the driver does not see STOP in time', async (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t, { mode: 'silent' });

  // Make the driver poll for STOP very slowly, so it cannot see the file
  // within the grace period.
  const { result: startResult } = startDetached(t, packetDir, fakeDir, [], {
    DEEP_LOOP_DETACHED_TEST_STOP_POLL_MS: '30000',
  });
  assert.equal(startResult.status, 0, startResult.stderr);

  const driver = readDriverJson(packetDir);

  // Stop with no grace. The driver cannot have seen STOP yet, so the CLI
  // sends TERM to the process group.
  const stopResult = runCli(['stop', '--packet', packetDir, '--grace-seconds', '0'], {
    env: { ...process.env, ...testDriverEnv() },
  });

  // The stop either reports the group was signalled or the driver ended.
  assert.equal(stopResult.status, 0, stopResult.stderr);

  // The driver process group received TERM and is gone.
  await waitFor(() => {
    try {
      process.kill(driver.pid, 0);
      return false;
    } catch {
      return true;
    }
  }, 5000, 'driver exit after TERM');
});

// ───────────────────────────────────────────────────────────────────
// 12. A REUSED PID IS NEVER SIGNALLED
// ───────────────────────────────────────────────────────────────────

test('stop never signals a reused pid', async (t) => {
  const packetDir = createReadyPacket(t);
  const detachedDir = path.join(packetDir, '.detached');
  fs.mkdirSync(detachedDir, { recursive: true });

  // Start a sleeper and record its pid with a wrong start token.
  const sleeper = childProcess.spawn('sleep', ['30'], { detached: true });
  sleeper.unref();
  recordProcess(sleeper.pid);
  t.after(() => {
    try {
      process.kill(-sleeper.pid, 'SIGKILL');
    } catch {
      // Already gone.
    }
  });
  await new Promise((resolve) => setTimeout(resolve, 200));

  fs.writeFileSync(path.join(detachedDir, 'driver.json'), JSON.stringify({
    pid: sleeper.pid,
    pgid: sleeper.pid,
    startToken: 'Mon Jan  1 00:00:00 2024',
    lead: 'one',
    model: 'test-model',
    startedAt: new Date().toISOString(),
    maxHours: 48,
    allowUnattended: 'yes',
    wakes: 0,
  }), 'utf8');

  const stopResult = runCli(['stop', '--packet', packetDir, '--grace-seconds', '0']);
  assert.equal(stopResult.status, 0, stopResult.stderr);
  const body = readJsonResult(stopResult);
  assert.equal(body.state, 'reused');

  // The sleeper is still alive. It was never signalled.
  try {
    process.kill(sleeper.pid, 0);
  } catch {
    assert.fail('the reused pid was signalled');
  }
});

// ───────────────────────────────────────────────────────────────────
// 13. STUCK AFTER THREE WAKES WITHOUT A ROW
// ───────────────────────────────────────────────────────────────────

test('the driver ends as stuck after three wakes that add no row', async (t) => {
  const packetDir = createReadyPacket(t);
  // The fake claude exits 0 but adds no row to loop-state.jsonl.
  const fakeDir = makeFakeClaude(t, { mode: 'ok' });

  const { result } = startDetached(t, packetDir, fakeDir);
  assert.equal(result.status, 0, result.stderr);

  // Wait for the driver to end as stuck.
  await waitFor(() => {
    const status = readStatusJson(packetDir);
    return status !== null && status.phase === 'stuck';
  }, 15000, 'stuck phase');

  const status = readStatusJson(packetDir);
  assert.equal(status.phase, 'stuck');
  assert.match(status.reason, /three wakes/);
});

// ───────────────────────────────────────────────────────────────────
// 14. SIGN-IN
// ───────────────────────────────────────────────────────────────────

test('the driver ends as needs-sign-in on a sign-in error', async (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t, { mode: 'signin' });

  const { result } = startDetached(t, packetDir, fakeDir);
  assert.equal(result.status, 0, result.stderr);

  await waitFor(() => {
    const status = readStatusJson(packetDir);
    return status !== null && status.phase === 'needs-sign-in';
  }, 10000, 'needs-sign-in phase');

  const status = readStatusJson(packetDir);
  assert.equal(status.phase, 'needs-sign-in');
});

// ───────────────────────────────────────────────────────────────────
// 15. USAGE LIMIT
// ───────────────────────────────────────────────────────────────────

test('the driver waits and retries on a usage limit', async (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t, { mode: 'limit' });

  const { result } = startDetached(t, packetDir, fakeDir, [], {
    DEEP_LOOP_DETACHED_TEST_LIMIT_WAIT_MS: '200',
    DEEP_LOOP_DETACHED_TEST_LIMIT_MAX_RETRIES: '2',
  });
  assert.equal(result.status, 0, result.stderr);

  // The driver retries the limit and eventually ends as timeout.
  await waitFor(() => {
    const status = readStatusJson(packetDir);
    return status !== null && (status.phase === 'waiting-limit' || status.phase === 'timeout');
  }, 10000, 'waiting-limit or timeout phase');

  // With LIMIT_MAX_RETRIES=2 the driver ends as timeout after the retries.
  await waitFor(() => {
    const status = readStatusJson(packetDir);
    return status !== null && status.phase === 'timeout';
  }, 10000, 'timeout phase');

  const status = readStatusJson(packetDir);
  assert.equal(status.phase, 'timeout');
  assert.match(status.reason, /usage limit/);
});

// ───────────────────────────────────────────────────────────────────
// 16. WRONG MODEL
// ───────────────────────────────────────────────────────────────────

test('the driver ends as wrong-model when the child runs another model', async (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t, { mode: 'wrong-model' });

  const { result } = startDetached(t, packetDir, fakeDir);
  assert.equal(result.status, 0, result.stderr);

  await waitFor(() => {
    const status = readStatusJson(packetDir);
    return status !== null && status.phase === 'wrong-model';
  }, 10000, 'wrong-model phase');

  const status = readStatusJson(packetDir);
  assert.equal(status.phase, 'wrong-model');
  assert.match(status.reason, /wrong-model-xyz/);
});

// ───────────────────────────────────────────────────────────────────
// 17. NOTE LINE
// ───────────────────────────────────────────────────────────────────

test('note-line prints the handoff entry for a recorded run', async (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t);

  const { result: startResult } = startDetached(t, packetDir, fakeDir);
  assert.equal(startResult.status, 0, startResult.stderr);
  const startBody = readJsonResult(startResult);

  const result = runCli(['note-line', '--packet', packetDir]);
  assert.equal(result.status, 0, result.stderr);
  const line = result.stdout.trim();

  // The line names the pid, the log, the collect command and the token.
  assert.match(line, /^pid \d+ log /);
  assert.ok(line.includes('driver.log'));
  assert.ok(line.includes('detached.cjs status --packet'));
  assert.ok(line.includes('(start '));
  // No pipe inside, because a pipe separates entries.
  assert.ok(!line.includes(' | '));
  // It matches the noteLine the start printed.
  assert.equal(line, startBody.noteLine);
});

test('note-line exits 1 when no run is recorded', (t) => {
  const packetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'detached-packet-'));
  registerCleanupDir(packetDir);
  const result = runCli(['note-line', '--packet', packetDir]);
  assert.equal(result.status, 1, result.stderr);
});

// ───────────────────────────────────────────────────────────────────
// 18. LOOP.CJS STATUS UNCHANGED WITHOUT A RUN
// ───────────────────────────────────────────────────────────────────

test('loop.cjs status is unchanged when no detached run exists', (t) => {
  const packetDir = createReadyPacket(t);
  const result = childProcess.spawnSync(process.execPath, [LOOP_PATH, 'status', '--packet', packetDir], {
    encoding: 'utf8',
    env: { ...process.env, DEEP_LOOP_RUN_INDEX: '' },
  });
  assert.equal(result.status, 0, result.stderr);
  const body = JSON.parse(result.stdout.trim());
  assert.ok(!('detached' in body), 'status carries a detached key without a run');
});

test('loop.cjs status carries the detached block when a run is recorded', async (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t);

  const { result: startResult } = startDetached(t, packetDir, fakeDir);
  assert.equal(startResult.status, 0, startResult.stderr);

  const result = childProcess.spawnSync(process.execPath, [LOOP_PATH, 'status', '--packet', packetDir], {
    encoding: 'utf8',
    env: { ...process.env, DEEP_LOOP_RUN_INDEX: '' },
  });
  assert.equal(result.status, 0, result.stderr);
  const body = JSON.parse(result.stdout.trim());
  assert.ok('detached' in body, 'status carries no detached key with a run');
  assert.equal(body.detached.state, 'alive');
  assert.ok(Number.isInteger(body.detached.pid));
});

// ───────────────────────────────────────────────────────────────────
// 19. STOP WITH NO RUN RECORDED
// ───────────────────────────────────────────────────────────────────

test('stop exits 0 when no run is recorded', (t) => {
  const packetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'detached-packet-'));
  registerCleanupDir(packetDir);
  const result = runCli(['stop', '--packet', packetDir]);
  assert.equal(result.status, 0, result.stderr);
  const body = readJsonResult(result);
  assert.equal(body.ok, true);
  assert.equal(body.state, 'none');
});

// ───────────────────────────────────────────────────────────────────
// 20. UNKNOWN SUBCOMMAND AND FLAGS
// ───────────────────────────────────────────────────────────────────

test('unknown subcommand exits 2', () => {
  const result = runCli(['bogus']);
  assert.equal(result.status, 2);
});

test('unknown flag exits 2', (t) => {
  const packetDir = createReadyPacket(t);
  const result = runCli(['status', '--packet', packetDir, '--bogus', 'x']);
  assert.equal(result.status, 2);
});

// ───────────────────────────────────────────────────────────────────
// 21. ERROR SCANNING DECIDES FROM THE RESULT RECORD AND STANDARD ERROR
// ───────────────────────────────────────────────────────────────────

test('a wake that only talks about sign-in or quota goes on', async (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t, { mode: 'talks' });
  const { result } = startDetached(t, packetDir, fakeDir);
  assert.equal(result.status, 0, result.stderr);
  const phase = await waitForEndPhase(packetDir, 15000);
  assert.equal(phase, 'stuck');
});

test('standard error is read only when the child exits non-zero', async (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t, { mode: 'stderr-quota-ok' });
  const { result } = startDetached(t, packetDir, fakeDir);
  assert.equal(result.status, 0, result.stderr);
  const phase = await waitForEndPhase(packetDir, 15000);
  assert.equal(phase, 'stuck');
});

test('a result record that says it is an error still ends the run', async (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t, { mode: 'result-signin' });
  const { result } = startDetached(t, packetDir, fakeDir);
  assert.equal(result.status, 0, result.stderr);
  const phase = await waitForEndPhase(packetDir, 10000);
  assert.equal(phase, 'needs-sign-in');
});

// ───────────────────────────────────────────────────────────────────
// 22. EVERY ATTEMPT WRITES ITS OWN FILE
// ───────────────────────────────────────────────────────────────────

test('a retry after a usage limit writes its own file', async (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t, { mode: 'limit-once' });
  const { result } = startDetached(t, packetDir, fakeDir);
  assert.equal(result.status, 0, result.stderr);

  // The second attempt sees two wake files, because every attempt gets its
  // own file instead of appending to the file of the attempt before it.
  const listingFile = path.join(packetDir, '.detached', 'claude-wakes-2.txt');
  await waitFor(() => fs.existsSync(listingFile), 10000, 'second attempt');
  const listing = fs.readFileSync(listingFile, 'utf8');
  assert.ok(listing.includes('001.jsonl'), 'first attempt file missing: ' + listing);
  assert.ok(listing.includes('002.jsonl'), 'the retry appended to the old file instead of writing its own: ' + listing);

  // The run goes on past the limit instead of reading the old error for ever.
  const phase = await waitForEndPhase(packetDir, 15000);
  assert.equal(phase, 'stuck');
});

// ───────────────────────────────────────────────────────────────────
// 23. THE LIMIT RETRY COUNT RESETS
// ───────────────────────────────────────────────────────────────────

test('the usage limit retry count resets after a wake without a limit', async (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t, { mode: 'limit-every-other' });
  const { result } = startDetached(t, packetDir, fakeDir, [], {
    DEEP_LOOP_DETACHED_TEST_LIMIT_MAX_RETRIES: '2',
  });
  assert.equal(result.status, 0, result.stderr);
  const phase = await waitForEndPhase(packetDir, 20000);
  assert.equal(phase, 'stuck');
  const status = readStatusJson(packetDir);
  assert.match(status.reason, /three wakes/);
});

// ───────────────────────────────────────────────────────────────────
// 24. AN UNCONFIRMED SESSION IS NOT RESUMED
// ───────────────────────────────────────────────────────────────────

test('a wake that failed before its conversation existed is not resumed', async (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t, { mode: 'fail-first' });
  const { result, argsFile } = startDetached(t, packetDir, fakeDir, ['--lead', 'one']);
  assert.equal(result.status, 0, result.stderr);

  await waitFor(() => {
    try {
      return fs.readFileSync(argsFile, 'utf8').trim().split('\n').filter(Boolean).length >= 3;
    } catch {
      return false;
    }
  }, 10000, 'three wakes');

  const lines = fs.readFileSync(argsFile, 'utf8').trim().split('\n').filter(Boolean);
  const firstMatch = /--session-id ([0-9a-f-]{36})/.exec(lines[0]);
  assert.ok(firstMatch !== null, 'first wake carried no session id: ' + lines[0]);
  // The second wake starts a new conversation, because no init record
  // confirmed the first id.
  const secondMatch = /--session-id ([0-9a-f-]{36})/.exec(lines[1]);
  assert.ok(secondMatch !== null, 'second wake resumed an unconfirmed id: ' + lines[1]);
  assert.notEqual(secondMatch[1], firstMatch[1]);
  // The third wake resumes the id the second wake confirmed.
  const thirdMatch = /--resume ([0-9a-f-]{36})/.exec(lines[2]);
  assert.ok(thirdMatch !== null, 'third wake did not resume the confirmed id: ' + lines[2]);
  assert.equal(thirdMatch[1], secondMatch[1]);
});

// ───────────────────────────────────────────────────────────────────
// 25. THE HOUR CAP AND STOP ARE SEEN DURING WAKES AND WAITS
// ───────────────────────────────────────────────────────────────────

test('the hour cap is checked while a wake runs', async (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t, { mode: 'silent' });
  const { result } = startDetached(t, packetDir, fakeDir, ['--max-hours', '0.0005'], {
    DEEP_LOOP_DETACHED_TEST_QUIET_TIMEOUT_MS: '60000',
  });
  assert.equal(result.status, 0, result.stderr);
  const phase = await waitForEndPhase(packetDir, 10000);
  assert.equal(phase, 'timeout');
});

test('STOP is seen during the wait for a usage limit', async (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t, { mode: 'limit' });
  const { result } = startDetached(t, packetDir, fakeDir, [], {
    DEEP_LOOP_DETACHED_TEST_LIMIT_WAIT_MS: '60000',
  });
  assert.equal(result.status, 0, result.stderr);
  await waitFor(() => {
    const status = readStatusJson(packetDir);
    return status !== null && status.phase === 'waiting-limit';
  }, 5000, 'waiting-limit phase');
  fs.writeFileSync(path.join(packetDir, '.detached', 'STOP'), new Date().toISOString() + '\n', 'utf8');
  const phase = await waitForEndPhase(packetDir, 5000);
  assert.equal(phase, 'stopped');
});

test('STOP is seen between wakes', async (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t, { mode: 'ok' });
  const { result } = startDetached(t, packetDir, fakeDir, [], {
    DEEP_LOOP_DETACHED_TEST_BETWEEN_WAKES_MS: '60000',
  });
  assert.equal(result.status, 0, result.stderr);
  await waitFor(() => {
    const status = readStatusJson(packetDir);
    return status !== null && status.phase === 'between';
  }, 5000, 'between phase');
  fs.writeFileSync(path.join(packetDir, '.detached', 'STOP'), new Date().toISOString() + '\n', 'utf8');
  const phase = await waitForEndPhase(packetDir, 5000);
  assert.equal(phase, 'stopped');
});

test('the hour cap is checked during the wait for a limit', async (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t, { mode: 'limit' });
  const { result } = startDetached(t, packetDir, fakeDir, ['--max-hours', '0.0005'], {
    DEEP_LOOP_DETACHED_TEST_LIMIT_WAIT_MS: '60000',
  });
  assert.equal(result.status, 0, result.stderr);
  const phase = await waitForEndPhase(packetDir, 10000);
  assert.equal(phase, 'timeout');
});

// ───────────────────────────────────────────────────────────────────
// 26. THE MODEL IS CHECKED WHEN THE INIT RECORD APPEARS
// ───────────────────────────────────────────────────────────────────

test('the model is checked as soon as the init record appears', async (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t, { mode: 'wrong-model-slow' });
  const { result } = startDetached(t, packetDir, fakeDir, [], {
    DEEP_LOOP_DETACHED_TEST_QUIET_TIMEOUT_MS: '60000',
  });
  assert.equal(result.status, 0, result.stderr);
  const phase = await waitForEndPhase(packetDir, 5000);
  assert.equal(phase, 'wrong-model');
  const status = readStatusJson(packetDir);
  assert.match(status.reason, /wrong-model-xyz/);
});

test('a model alias matches when the real id contains it', async (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t, { mode: 'alias-model' });
  const { result } = startDetached(t, packetDir, fakeDir, [], {}, 'opus[high]');
  assert.equal(result.status, 0, 'start refused: ' + result.stdout + result.stderr);
  const phase = await waitForEndPhase(packetDir, 15000);
  assert.equal(phase, 'stuck');
});

// ───────────────────────────────────────────────────────────────────
// 27. THE CHILD STARTS IN THE REPOSITORY ROOT
// ───────────────────────────────────────────────────────────────────

test('the child starts in the root of the repository that holds the packet', async (t) => {
  const { repoDir, packetDir } = createPacketInRepo(t);
  const fakeDir = makeFakeClaude(t, { mode: 'ok' });
  const { result } = startDetached(t, packetDir, fakeDir);
  assert.equal(result.status, 0, result.stderr);

  const cwdFile = path.join(packetDir, '.detached', 'claude-cwd.txt');
  await waitFor(() => fs.existsSync(cwdFile), 5000, 'child cwd record');
  const recordedCwd = fs.readFileSync(cwdFile, 'utf8').trim().split('\n')[0];
  assert.equal(fs.realpathSync(recordedCwd), fs.realpathSync(repoDir));
});

// ───────────────────────────────────────────────────────────────────
// 28. THE CHILD GROUP ENDS BEFORE THE END PHASE IS WRITTEN
// ───────────────────────────────────────────────────────────────────

test('the child group ends before the end phase is written', async (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t, { mode: 'grandchild' });
  const { result } = startDetached(t, packetDir, fakeDir);
  assert.equal(result.status, 0, result.stderr);

  const grandchildrenFile = path.join(packetDir, '.detached', 'claude-grandchildren.txt');
  await waitFor(() => fs.existsSync(grandchildrenFile), 5000, 'grandchild record');
  const phase = await waitForEndPhase(packetDir, 15000);
  assert.equal(phase, 'stuck');

  // Every child the wakes left in their groups is ended by the time the end
  // phase stands in status.json.
  const grandchildren = readRecordedPids(packetDir, 'claude-grandchildren.txt');
  assert.ok(grandchildren.length >= 1, 'no grandchild was recorded');
  await waitFor(() => grandchildren.every((pid) => !processAlive(pid)), 3000, 'grandchildren reaped');
  assert.ok(
    grandchildren.every((pid) => !processAlive(pid)),
    'a child group was still running when the end phase was written',
  );
});

// ───────────────────────────────────────────────────────────────────
// 29. A GONE PACKET FOLDER ENDS THE DRIVER
// ───────────────────────────────────────────────────────────────────

test('a driver whose packet folder is gone ends by itself and never makes it again', async (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t, { mode: 'ok' });
  const { result, argsFile } = startDetached(t, packetDir, fakeDir);
  assert.equal(result.status, 0, result.stderr);
  const driver = readDriverJson(packetDir);

  await waitFor(() => fs.existsSync(argsFile), 5000, 'first wake');
  // The driver may still be writing when the folder goes. Retry the
  // removal until it lands, because the driver ends once it notices.
  const rmDeadline = Date.now() + 8000;
  let removed = false;
  while (!removed && Date.now() < rmDeadline) {
    try {
      fs.rmSync(packetDir, { recursive: true, force: true });
      removed = true;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }
  assert.ok(removed, 'the packet folder could not be removed');

  await waitFor(() => !processAlive(driver.pid), 8000, 'driver exit after the packet folder went');
  assert.ok(!fs.existsSync(packetDir), 'the driver made the packet folder again');
});

// ───────────────────────────────────────────────────────────────────
// 30. THE NOTE LINE NAMES THE SCRIPT BY ITS ABSOLUTE PATH
// ───────────────────────────────────────────────────────────────────

function writeDriverFixture(packetDir) {
  const detachedDir = path.join(packetDir, '.detached');
  fs.mkdirSync(detachedDir, { recursive: true });
  fs.writeFileSync(path.join(detachedDir, 'driver.json'), JSON.stringify({
    pid: 424242,
    pgid: 424242,
    startToken: 'Mon Jan  1 00:00:00 2024',
    lead: 'one',
    model: 'test-model',
    startedAt: new Date().toISOString(),
    maxHours: 48,
    allowUnattended: 'yes',
    wakes: 0,
  }), 'utf8');
}

test('note-line names the script by its absolute path inside the repository', (t) => {
  const repoDir = fs.mkdtempSync(path.join(os.tmpdir(), 'detached-noteline-'));
  registerCleanupDir(repoDir);
  childProcess.execFileSync('git', ['init', '-q'], { cwd: repoDir, stdio: 'ignore' });
  const toolsDir = path.join(repoDir, 'tools');
  fs.mkdirSync(toolsDir);
  const scriptCopy = path.join(toolsDir, 'detached.cjs');
  fs.copyFileSync(SCRIPT_PATH, scriptCopy);
  fs.copyFileSync(STATE_MODULE, path.join(toolsDir, 'detached-state.cjs'));
  const packetDir = path.join(repoDir, 'packet');
  fs.mkdirSync(packetDir);
  writeDriverFixture(packetDir);

  const result = childProcess.spawnSync(
    process.execPath,
    [scriptCopy, 'note-line', '--packet', packetDir],
    { encoding: 'utf8', cwd: packetDir },
  );
  assert.equal(result.status, 0, result.stderr);
  const line = result.stdout.trim();
  // The absolute path works from any folder, where a repo-relative one
  // would work only from the repository root.
  assert.ok(
    line.includes('collect node ' + fs.realpathSync(scriptCopy) + ' status --packet'),
    'script not named by its absolute path: ' + line,
  );

  // The collect command the line prints runs from an unrelated folder.
  const collect = /collect (node .*?) \(start /.exec(line);
  assert.ok(collect !== null, 'no collect command in the line: ' + line);
  const unrelated = fs.mkdtempSync(path.join(os.tmpdir(), 'detached-unrelated-'));
  registerCleanupDir(unrelated);
  const collected = childProcess.spawnSync('/bin/sh', ['-c', collect[1]], {
    encoding: 'utf8',
    cwd: unrelated,
  });
  assert.equal(
    collected.status,
    0,
    'collect command failed from an unrelated folder: ' + collected.stderr + collected.stdout,
  );
});

test('note-line names the script by its absolute path outside the repository', (t) => {
  const packetDir = createReadyPacket(t);
  writeDriverFixture(packetDir);

  const result = childProcess.spawnSync(
    process.execPath,
    [SCRIPT_PATH, 'note-line', '--packet', packetDir],
    { encoding: 'utf8', cwd: packetDir },
  );
  assert.equal(result.status, 0, result.stderr);
  assert.ok(
    result.stdout.includes('collect node ' + fs.realpathSync(SCRIPT_PATH) + ' status --packet'),
    'script not named by its absolute path: ' + result.stdout,
  );
});

// ───────────────────────────────────────────────────────────────────
// 31. THE START LOCK
// ───────────────────────────────────────────────────────────────────

test('start refuses while a live owner holds the start lock', (t) => {
  const packetDir = createReadyPacket(t);
  const detachedDir = path.join(packetDir, '.detached');
  fs.mkdirSync(detachedDir, { recursive: true });
  fs.writeFileSync(path.join(detachedDir, 'start.lock'), JSON.stringify({
    pid: process.pid,
    startToken: processStartToken(process.pid),
  }) + '\n', 'utf8');
  const fakeDir = makeFakeClaude(t);
  const { result } = startDetached(t, packetDir, fakeDir);
  assert.equal(result.status, 1, result.stderr);
  const body = readJsonResult(result);
  assert.equal(body.ok, false);
  assert.match(body.errors[0], /start lock/);
});

test('start takes the start lock over when its owner is gone', (t) => {
  const packetDir = createReadyPacket(t);
  const detachedDir = path.join(packetDir, '.detached');
  fs.mkdirSync(detachedDir, { recursive: true });
  fs.writeFileSync(path.join(detachedDir, 'start.lock'), JSON.stringify({
    pid: 999999,
    startToken: 'Mon Jan  1 00:00:00 2024',
  }) + '\n', 'utf8');
  const fakeDir = makeFakeClaude(t);
  const { result } = startDetached(t, packetDir, fakeDir);
  assert.equal(result.status, 0, result.stderr);
});

test('two starts at the same moment leave exactly one run', async (t) => {
  const packetDir = createReadyPacket(t);
  // Silent mode keeps the winning driver alive, so a late second start
  // refuses on the alive check even after the lock was released.
  const fakeDir = makeFakeClaude(t, { mode: 'silent' });
  const env = baseEnv({
    PATH: fakeDir + ':' + process.env.PATH,
    ...testDriverEnv(),
  });
  const args = [SCRIPT_PATH, 'start', '--packet', packetDir, '--model', 'test-model', '--allow-unattended', 'yes'];
  const runOne = () => new Promise((resolve) => {
    const child = childProcess.spawn(process.execPath, args, { env });
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    child.on('exit', (code) => resolve({ code, out, err }));
  });
  const results = await Promise.all([runOne(), runOne()]);
  const codes = results.map((r) => r.code).sort((a, b) => a - b);
  assert.deepEqual(codes, [0, 1], 'two starts did not leave exactly one run: ' + JSON.stringify(results));

  // Cleanup for the driver the winning start spawned.
  try {
    const driver = readDriverJson(packetDir);
    killRunProcesses(t, packetDir, driver.pid, driver.pgid || driver.pid);
  } catch {
    // No driver record was written.
  }
});

// ───────────────────────────────────────────────────────────────────
// 32. IDENTITY READS FAIL CLOSED
// ───────────────────────────────────────────────────────────────────

// A sleeper the test starts and records, killed in cleanup whatever happens.
function startSleeper(t) {
  const sleeper = childProcess.spawn('sleep', ['30'], { detached: true });
  sleeper.unref();
  recordProcess(sleeper.pid);
  t.after(() => {
    try {
      process.kill(-sleeper.pid, 'SIGKILL');
    } catch {
      // The group already exited.
    }
    try {
      process.kill(sleeper.pid, 'SIGKILL');
    } catch {
      // The process already exited.
    }
  });
  return sleeper;
}

test('status and stop fail closed for a record without a start token', async (t) => {
  const packetDir = createReadyPacket(t);
  const detachedDir = path.join(packetDir, '.detached');
  fs.mkdirSync(detachedDir, { recursive: true });
  const sleeper = startSleeper(t);
  await waitFor(() => processStartToken(sleeper.pid) !== null, 5000, 'sleeper start token');

  // The record names a live process but carries no start token, so the
  // identity cannot be proven.
  fs.writeFileSync(path.join(detachedDir, 'driver.json'), JSON.stringify({
    pid: sleeper.pid,
    pgid: sleeper.pid,
    lead: 'one',
    model: 'test-model',
    startedAt: new Date().toISOString(),
    maxHours: 48,
    allowUnattended: 'yes',
    wakes: 0,
  }), 'utf8');

  const status = runCli(['status', '--packet', packetDir]);
  assert.equal(readJsonResult(status).state, 'unverified');

  const stop = runCli(['stop', '--packet', packetDir, '--grace-seconds', '0']);
  assert.equal(stop.status, 1, stop.stderr);
  const stopBody = readJsonResult(stop);
  assert.equal(stopBody.ok, false);
  assert.match(stopBody.message, /cannot verify/);
  assert.ok(processAlive(sleeper.pid), 'the unverified process was signalled');

  // A start refuses while the unverified pid lives.
  const fakeDir = makeFakeClaude(t);
  const start = startDetached(t, packetDir, fakeDir);
  assert.equal(start.result.status, 1, start.result.stderr);
  assert.match(readJsonResult(start.result).errors[0], /cannot be verified/);
});

test('status reads unverified when the recorded pgid is not the pid', async (t) => {
  const packetDir = createReadyPacket(t);
  const detachedDir = path.join(packetDir, '.detached');
  fs.mkdirSync(detachedDir, { recursive: true });
  const sleeper = startSleeper(t);
  await waitFor(() => processStartToken(sleeper.pid) !== null, 5000, 'sleeper start token');

  // The token is right but the pgid is not the pid. The value cannot exist
  // as a process group, so no old code path can signal a stranger here.
  fs.writeFileSync(path.join(detachedDir, 'driver.json'), JSON.stringify({
    pid: sleeper.pid,
    pgid: 1073741824,
    startToken: processStartToken(sleeper.pid),
    lead: 'one',
    model: 'test-model',
    startedAt: new Date().toISOString(),
    maxHours: 48,
    allowUnattended: 'yes',
    wakes: 0,
  }), 'utf8');

  const status = runCli(['status', '--packet', packetDir]);
  assert.equal(readJsonResult(status).state, 'unverified');

  const stop = runCli(['stop', '--packet', packetDir, '--grace-seconds', '0']);
  assert.equal(stop.status, 1, stop.stderr);
  assert.match(readJsonResult(stop).message, /cannot verify/);
  assert.ok(processAlive(sleeper.pid), 'the unverified process was signalled');
});

// ───────────────────────────────────────────────────────────────────
// 33. THE PROVISIONAL RECORD AND THE DRIVER FIRST CHECK
// ───────────────────────────────────────────────────────────────────

test('a driver leaves without a wake when another live driver stands in the record', async (t) => {
  const packetDir = createReadyPacket(t);
  const detachedDir = path.join(packetDir, '.detached');
  fs.mkdirSync(path.join(detachedDir, 'wakes'), { recursive: true });
  const sleeper = startSleeper(t);
  await waitFor(() => processStartToken(sleeper.pid) !== null, 5000, 'sleeper start token');
  fs.writeFileSync(path.join(detachedDir, 'driver.json'), JSON.stringify({
    pid: sleeper.pid,
    pgid: sleeper.pid,
    startToken: processStartToken(sleeper.pid),
    lead: 'one',
    model: 'test-model',
    startedAt: new Date().toISOString(),
    maxHours: 48,
    allowUnattended: 'yes',
    wakes: 0,
    wakeGroup: null,
  }), 'utf8');

  // Spawn a driver directly, the way start would.
  const fakeDir = makeFakeClaude(t);
  const driver = childProcess.spawn(process.execPath, [
    DRIVER_PATH, '--packet', packetDir, '--model', 'test-model',
    '--lead', 'one', '--allow-unattended', 'yes', '--max-hours', '48',
  ], {
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: baseEnv({ PATH: fakeDir + ':' + process.env.PATH, ...testDriverEnv() }),
  });
  recordProcess(driver.pid);
  let err = '';
  driver.stderr.on('data', (d) => { err += d; });
  driver.stdout.on('data', () => {});
  const code = await new Promise((resolve) => driver.on('exit', resolve));
  t.after(() => {
    try {
      process.kill(-driver.pid, 'SIGKILL');
    } catch {
      // The group already exited.
    }
    try {
      process.kill(driver.pid, 'SIGKILL');
    } catch {
      // The process already exited.
    }
  });

  assert.equal(code, 0, 'driver exit code, stderr: ' + err);
  assert.match(err, /another live driver/);
  assert.ok(!fs.existsSync(path.join(detachedDir, 'claude-args.txt')), 'a wake was spawned');
  assert.deepEqual(fs.readdirSync(path.join(detachedDir, 'wakes')), [], 'wake files were written');
  assert.equal(readDriverJson(packetDir).pid, sleeper.pid, 'the record was overwritten');
});

test('start writes a provisional record before the driver boots', async (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t, { mode: 'silent' });
  const slowGitDir = makeSlowGitDir(t);
  const start = startDetachedAsync(t, packetDir, [slowGitDir, fakeDir]);

  // The record appears at once, while the slow git still holds the driver
  // before its own first write.
  const driverJson = path.join(packetDir, '.detached', 'driver.json');
  await waitFor(() => fs.existsSync(driverJson), 5000, 'provisional driver record');
  const provisional = readDriverJson(packetDir);
  assert.ok(Number.isInteger(provisional.pid) && provisional.pid > 0);
  assert.equal(typeof provisional.startToken, 'string');
  assert.equal(provisional.wakeGroup, null);

  // The record already names a live driver.
  const status = runCli(['status', '--packet', packetDir]);
  assert.equal(readJsonResult(status).state, 'alive');

  // A second start refuses on the record.
  const second = startDetached(t, packetDir, fakeDir);
  assert.equal(second.result.status, 1, second.result.stderr);
  assert.match(readJsonResult(second.result).errors[0], /already alive/);

  // The first start itself succeeds.
  const code = await start.exit;
  assert.equal(code, 0, 'start failed: ' + start.out() + start.err());
});

// ───────────────────────────────────────────────────────────────────
// 34. THE RECORDED WAKE GROUP
// ───────────────────────────────────────────────────────────────────

test('stop ends a recorded wake group when the driver is gone', async (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t, { mode: 'silent' });
  const { result } = startDetached(t, packetDir, fakeDir);
  assert.equal(result.status, 0, result.stderr);

  // Wait until the running wake is recorded with its group.
  await waitFor(() => {
    const driver = readDriverJson(packetDir);
    return driver.wakeGroup !== null && Number.isInteger(driver.wakeGroup.pgid);
  }, 5000, 'recorded wake group');
  const driver = readDriverJson(packetDir);
  const wakePgid = driver.wakeGroup.pgid;

  // The driver is killed hard, so it runs no cleanup of its own.
  process.kill(driver.pid, 'SIGKILL');
  await waitFor(() => !processAlive(driver.pid), 5000, 'driver exit');

  // Status shows the dead driver and the wake group that still runs.
  const statusBody = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.equal(statusBody.state, 'dead');
  assert.equal(statusBody.wakeGroup.state, 'running');
  assert.equal(statusBody.wakeGroup.pgid, wakePgid);

  // Stop ends the recorded group after the identity check.
  const stop = runCli(['stop', '--packet', packetDir, '--grace-seconds', '0']);
  assert.equal(stop.status, 0, stop.stderr);
  assert.equal(readJsonResult(stop).ok, true);
  await waitFor(() => !groupExists(wakePgid), 5000, 'wake group exit');
  assert.ok(!groupExists(wakePgid), 'the wake group still runs after stop');
});

test('the reap path escalates until a stubborn group member is gone', async (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t, { mode: 'grandchild-stubborn' });
  const { result } = startDetached(t, packetDir, fakeDir, [], {
    DEEP_LOOP_DETACHED_TEST_GROUP_GRACE_MS: '300',
  });
  assert.equal(result.status, 0, result.stderr);

  const phase = await waitForEndPhase(packetDir, 20000);
  assert.equal(phase, 'stuck');

  // Every stubborn grandchild is dead by the time the end phase stands.
  const grandchildren = readRecordedPids(packetDir, 'claude-grandchildren.txt');
  assert.ok(grandchildren.length >= 1, 'no grandchild was recorded');
  await waitFor(() => grandchildren.every((pid) => !processAlive(pid)), 5000, 'grandchildren reaped');
  assert.ok(
    grandchildren.every((pid) => !processAlive(pid)),
    'a stubborn grandchild survived the reap',
  );

  // The wake group record is cleared once the group is confirmed empty.
  assert.equal(readDriverJson(packetDir).wakeGroup, null);
});

// ───────────────────────────────────────────────────────────────────
// 35. START AND STOP SERIALIZE ON THE LOCK
// ───────────────────────────────────────────────────────────────────

test('stop writes STOP and exits 1 when a live start holds the lock past the wait', async (t) => {
  const packetDir = createReadyPacket(t);
  const detachedDir = path.join(packetDir, '.detached');
  fs.mkdirSync(detachedDir, { recursive: true });
  const owner = startSleeper(t);
  await waitFor(() => processStartToken(owner.pid) !== null, 5000, 'owner start token');
  fs.writeFileSync(path.join(detachedDir, 'start.lock'), JSON.stringify({
    pid: owner.pid,
    startToken: processStartToken(owner.pid),
  }) + '\n', 'utf8');

  const stop = runCli(['stop', '--packet', packetDir, '--grace-seconds', '0'], {
    env: baseEnv({ DEEP_LOOP_DETACHED_TEST_LOCK_WAIT_MS: '400' }),
  });
  assert.equal(stop.status, 1, stop.stderr);
  const body = readJsonResult(stop);
  assert.equal(body.ok, false);
  assert.match(body.message, /STOP was written/);
  assert.ok(fs.existsSync(path.join(detachedDir, 'STOP')), 'STOP was not written');
  assert.ok(processAlive(owner.pid), 'the lock owner was signalled');
});

test('stop waits for the start lock and then stops the run it finds', async (t) => {
  const packetDir = createReadyPacket(t);
  const detachedDir = path.join(packetDir, '.detached');
  fs.mkdirSync(detachedDir, { recursive: true });

  // A live owner holds the lock, and a recorded run is alive beside it.
  const owner = startSleeper(t);
  const recorded = startSleeper(t);
  await waitFor(
    () => processStartToken(owner.pid) !== null && processStartToken(recorded.pid) !== null,
    5000,
    'start tokens',
  );
  fs.writeFileSync(path.join(detachedDir, 'start.lock'), JSON.stringify({
    pid: owner.pid,
    startToken: processStartToken(owner.pid),
  }) + '\n', 'utf8');
  fs.writeFileSync(path.join(detachedDir, 'driver.json'), JSON.stringify({
    pid: recorded.pid,
    pgid: recorded.pid,
    startToken: processStartToken(recorded.pid),
    lead: 'one',
    model: 'test-model',
    startedAt: new Date().toISOString(),
    maxHours: 48,
    allowUnattended: 'yes',
    wakes: 0,
    wakeGroup: null,
  }), 'utf8');

  // Stop runs while the owner still holds the lock.
  const stopChild = childProcess.spawn(process.execPath, [
    SCRIPT_PATH, 'stop', '--packet', packetDir, '--grace-seconds', '0',
  ], { env: baseEnv({ DEEP_LOOP_DETACHED_TEST_LOCK_WAIT_MS: '5000' }) });
  recordProcess(stopChild.pid);
  let out = '';
  let err = '';
  stopChild.stdout.on('data', (d) => { out += d; });
  stopChild.stderr.on('data', (d) => { err += d; });
  const stopExit = new Promise((resolve) => stopChild.on('exit', (code) => resolve(code)));
  t.after(async () => {
    try {
      process.kill(stopChild.pid, 'SIGKILL');
    } catch {
      // The stop already exited.
    }
    await Promise.race([stopExit, new Promise((resolve) => setTimeout(resolve, 2000))]);
  });

  // The owner is alive, so stop waits instead of reporting no run.
  await new Promise((resolve) => setTimeout(resolve, 600));
  assert.equal(stopChild.exitCode, null, 'stop did not wait for the lock: ' + out + err);

  // The owner goes away. Stop takes the lock over and stops the run.
  process.kill(owner.pid, 'SIGKILL');
  const code = await stopExit;
  assert.equal(code, 0, 'stop failed: ' + out + err);
  const body = JSON.parse(out.trim());
  assert.equal(body.ok, true);
  assert.notEqual(body.state, 'none', 'stop lost the request: ' + out);
  await waitFor(() => !processAlive(recorded.pid), 5000, 'the recorded run to end');
});

test('a start that finds STOP written after it began ends the run and keeps STOP', async (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t, { mode: 'silent' });
  const start = startDetachedAsync(t, packetDir, [fakeDir]);
  const driverLog = path.join(packetDir, '.detached', 'driver.log');
  const stopFile = path.join(packetDir, '.detached', 'STOP');

  // Wait for the log file without yielding, so the stop signal lands inside
  // the short window between the spawn and the check for STOP. The log file
  // is created after the refusals were checked and just before the spawn.
  const deadline = Date.now() + 15000;
  while (!fs.existsSync(driverLog) && Date.now() < deadline) {
    // Busy wait on purpose.
  }
  assert.ok(fs.existsSync(driverLog), 'the start never created the driver log: ' + start.out() + start.err());
  try {
    process.kill(start.child.pid, 'SIGSTOP');
  } catch {
    assert.fail('the start exited before it could be stopped: ' + start.out() + start.err());
  }
  fs.writeFileSync(stopFile, new Date().toISOString() + '\n', 'utf8');
  process.kill(start.child.pid, 'SIGCONT');

  const code = await start.exit;
  assert.equal(code, 1, 'start did not refuse: ' + start.out() + start.err());
  const body = JSON.parse(start.out().trim());
  assert.equal(body.ok, false);
  assert.match(body.errors[0], /stop was requested while this start ran/);

  // STOP stays, so a later start refuses until it is removed.
  assert.ok(fs.existsSync(stopFile), 'the start removed STOP');

  // The run the start spawned is ended.
  const driver = readDriverJson(packetDir);
  recordProcess(driver.pid);
  await waitFor(() => !processAlive(driver.pid), 8000, 'the started run to end');
});

// ───────────────────────────────────────────────────────────────────
// 36. RUNNING TIME AND THE TAIL READ
// ───────────────────────────────────────────────────────────────────

test('the running clock counts running time and clamps clock steps', (t) => {
  // The probe runs in a child, so loading the driver can never start a run
  // inside the test process.
  const probeScript = `
    const m = require(${JSON.stringify(DRIVER_PATH)});
    if (typeof m.createRunningClock !== 'function') {
      process.stdout.write('not-exported');
      process.exit(0);
    }
    const realNow = Date.now;
    let now = 1000000;
    Date.now = () => now;
    const clock = m.createRunningClock(100);
    const steps = [];
    now += 50;
    steps.push(clock.tick());
    now += 3600000;
    steps.push(clock.tick());
    now -= 5000;
    steps.push(clock.tick());
    now += 500;
    steps.push(clock.tick());
    Date.now = realNow;
    process.stdout.write(JSON.stringify(steps));
  `;
  const probe = childProcess.spawnSync(process.execPath, ['-e', probeScript], {
    encoding: 'utf8',
    timeout: 15000,
  });
  assert.equal(probe.status, 0, 'probe failed: ' + probe.stderr);
  assert.notEqual(probe.stdout, 'not-exported', 'the driver exports no running clock');
  assert.deepEqual(
    JSON.parse(probe.stdout),
    [50, 1050, 1050, 1550],
    'clock steps came out wrong: ' + probe.stdout,
  );
});

test('only the tail of a huge wake file is read for the result record', async (t) => {
  const packetDir = createReadyPacket(t);
  // The result record stands at the start of a wake file far larger than
  // the tail window. A whole-file read finds it and ends the run as
  // needs-sign-in. A tail read does not find it and the run ends as stuck.
  const fakeDir = makeFakeClaude(t, { mode: 'early-result-huge-tail' });
  const { result } = startDetached(t, packetDir, fakeDir);
  assert.equal(result.status, 0, result.stderr);
  const phase = await waitForEndPhase(packetDir, 20000);
  assert.equal(phase, 'stuck');
});

// ───────────────────────────────────────────────────────────────────
// 37. THE NOTE LINE QUOTES PATHS
// ───────────────────────────────────────────────────────────────────

test('the note line quotes paths that hold spaces', (t) => {
  const baseDir = fs.mkdtempSync(path.join(os.tmpdir(), 'my packets '));
  registerCleanupDir(baseDir);
  const packetDir = path.join(baseDir, 'packet one');
  writeDriverFixture(packetDir);

  const result = runCli(['note-line', '--packet', packetDir]);
  assert.equal(result.status, 0, result.stderr);
  const line = result.stdout.trim();
  assert.ok(line.includes("status --packet '"), 'packet path not quoted: ' + line);

  // The collect command the line prints runs as it stands.
  const collect = /collect (node .*?) \(start /.exec(line);
  assert.ok(collect !== null, 'no collect command in the line: ' + line);
  const unrelated = fs.mkdtempSync(path.join(os.tmpdir(), 'detached-unrelated-'));
  registerCleanupDir(unrelated);
  const collected = childProcess.spawnSync('/bin/sh', ['-c', collect[1]], {
    encoding: 'utf8',
    cwd: unrelated,
  });
  assert.equal(collected.status, 0, 'collect command failed: ' + collected.stderr + collected.stdout);
});

// ───────────────────────────────────────────────────────────────────
// 38. WAKE NUMBERING CONTINUES
// ───────────────────────────────────────────────────────────────────

test('wake numbering continues from the highest existing wake file', async (t) => {
  const packetDir = createReadyPacket(t);
  const wakesDir = path.join(packetDir, '.detached', 'wakes');
  fs.mkdirSync(wakesDir, { recursive: true });
  fs.writeFileSync(path.join(wakesDir, '001.jsonl'), 'sentinel one\n', 'utf8');
  fs.writeFileSync(path.join(wakesDir, '005.jsonl'), 'sentinel five\n', 'utf8');
  fs.writeFileSync(path.join(wakesDir, '005.err'), 'sentinel err\n', 'utf8');
  const fakeDir = makeFakeClaude(t);
  const { result } = startDetached(t, packetDir, fakeDir);
  assert.equal(result.status, 0, result.stderr);

  // The first wake of the new run continues the numbering.
  await waitFor(() => fs.existsSync(path.join(wakesDir, '006.jsonl')), 6000, 'wake 006');
  assert.equal(fs.readFileSync(path.join(wakesDir, '001.jsonl'), 'utf8'), 'sentinel one\n');
  assert.equal(fs.readFileSync(path.join(wakesDir, '005.jsonl'), 'utf8'), 'sentinel five\n');
  assert.equal(fs.readFileSync(path.join(wakesDir, '005.err'), 'utf8'), 'sentinel err\n');
});

// ───────────────────────────────────────────────────────────────────
// 39. THE LOCK NAMES ITS PATH
// ───────────────────────────────────────────────────────────────────

test('start names the lock path and the way out when the lock cannot be read', (t) => {
  const packetDir = createReadyPacket(t);
  const detachedDir = path.join(packetDir, '.detached');
  fs.mkdirSync(detachedDir, { recursive: true });
  const lockPath = path.join(detachedDir, 'start.lock');
  fs.writeFileSync(lockPath, 'not json{\n', 'utf8');
  const fakeDir = makeFakeClaude(t);
  const { result } = startDetached(t, packetDir, fakeDir);
  assert.equal(result.status, 1, result.stderr);
  const body = readJsonResult(result);
  assert.equal(body.ok, false);
  assert.ok(body.errors[0].includes(lockPath), 'lock path not named: ' + body.errors[0]);
  assert.match(body.errors[0], /remove/);
});

test('stop names the lock path and writes STOP when the lock cannot be read', (t) => {
  const packetDir = createReadyPacket(t);
  const detachedDir = path.join(packetDir, '.detached');
  fs.mkdirSync(detachedDir, { recursive: true });
  const lockPath = path.join(detachedDir, 'start.lock');
  fs.writeFileSync(lockPath, 'not json{\n', 'utf8');

  const stop = runCli(['stop', '--packet', packetDir, '--grace-seconds', '0']);
  assert.equal(stop.status, 1, stop.stderr);
  const body = readJsonResult(stop);
  assert.equal(body.ok, false);
  assert.ok(body.message.includes(lockPath), 'lock path not named: ' + body.message);
  assert.ok(fs.existsSync(path.join(detachedDir, 'STOP')), 'STOP was not written');
});

// ───────────────────────────────────────────────────────────────────
// 40. THE KILL RECHECKS THE GROUP
// ───────────────────────────────────────────────────────────────────

test('the kill of a group is skipped only when the identity check says so', (t) => {
  assert.equal(typeof shouldSkipGroupKill, 'function', 'shouldSkipGroupKill is not exported');
  // The group read empty during the wait, so no KILL.
  assert.equal(shouldSkipGroupKill({
    emptiedDuringWait: true, groupExistsNow: true, leaderTokenNow: 'a', recordedToken: 'a',
  }), true);
  // The group is gone now, so no KILL.
  assert.equal(shouldSkipGroupKill({
    emptiedDuringWait: false, groupExistsNow: false, leaderTokenNow: null, recordedToken: 'a',
  }), true);
  // The leader reads as another process, so no KILL.
  assert.equal(shouldSkipGroupKill({
    emptiedDuringWait: false, groupExistsNow: true, leaderTokenNow: 'b', recordedToken: 'a',
  }), true);
  // The leader still matches, so the KILL proceeds.
  assert.equal(shouldSkipGroupKill({
    emptiedDuringWait: false, groupExistsNow: true, leaderTokenNow: 'a', recordedToken: 'a',
  }), false);
  // The leader token cannot be read but the group was never seen empty.
  // A group id cannot be reused while the group exists, so the KILL proceeds.
  assert.equal(shouldSkipGroupKill({
    emptiedDuringWait: false, groupExistsNow: true, leaderTokenNow: null, recordedToken: 'a',
  }), false);
});

// ───────────────────────────────────────────────────────────────────
// 41. A START FROM INSIDE A WAKE
// ───────────────────────────────────────────────────────────────────

test('start refuses when DEEP_LOOP_STOP_FILE is set in the caller', (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t, { mode: 'silent' });
  cleanupRecordedRun(t, packetDir);
  const result = runCli([
    'start', '--packet', packetDir, '--model', 'test-model', '--allow-unattended', 'yes',
  ], {
    keepStopFileEnv: true,
    env: {
      ...process.env,
      PATH: fakeDir + ':' + process.env.PATH,
      ...testDriverEnv(),
      DEEP_LOOP_STOP_FILE: path.join(packetDir, '.detached', 'STOP'),
    },
  });
  assert.equal(result.status, 1, 'start did not refuse: ' + result.stdout + result.stderr);
  const body = readJsonResult(result);
  assert.equal(body.ok, false);
  assert.match(body.errors[0], /DEEP_LOOP_STOP_FILE/);
});

test('start does not refuse on AI_SESSION_CHILD alone', (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t, { mode: 'silent' });
  cleanupRecordedRun(t, packetDir);
  // Tests and other children may start a run on purpose, so the child
  // marker alone is not a reason to refuse.
  const result = runCli([
    'start', '--packet', packetDir, '--model', 'test-model', '--allow-unattended', 'yes',
  ], {
    env: baseEnv({
      PATH: fakeDir + ':' + process.env.PATH,
      ...testDriverEnv(),
      AI_SESSION_CHILD: '1',
    }),
  });
  assert.equal(result.status, 0, 'start refused: ' + result.stdout + result.stderr);
  assert.equal(readJsonResult(result).ok, true);
});

// ───────────────────────────────────────────────────────────────────
// 42. A START THAT CANNOT NAME ITS SCRIPT
// ───────────────────────────────────────────────────────────────────

test('a start that cannot name its script refuses before spawning a driver', (t) => {
  // The CLI invoked under another filename cannot resolve the script next
  // to itself. The refusal must come before the spawn, so no run is left
  // alive behind a failed start.
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'detached-copy-'));
  registerCleanupDir(tempRoot);
  const pkgScripts = path.join(tempRoot, 'pkg', 'scripts');
  fs.mkdirSync(pkgScripts, { recursive: true });
  const realScripts = path.join(__dirname, '..');
  for (const name of fs.readdirSync(realScripts)) {
    const from = path.join(realScripts, name);
    if (fs.statSync(from).isFile() && name.endsWith('.cjs')) {
      fs.copyFileSync(from, path.join(pkgScripts, name));
    }
  }
  const realRuntime = path.join(__dirname, '..', '..', '..', 'runtime', 'scripts');
  const runtimeScripts = path.join(tempRoot, 'runtime', 'scripts');
  fs.mkdirSync(path.join(runtimeScripts, 'lib'), { recursive: true });
  for (const name of ['run-index.cjs', 'fanout-pool.cjs']) {
    fs.copyFileSync(path.join(realRuntime, name), path.join(runtimeScripts, name));
  }
  for (const name of ['cli-guards.cjs', 'quota-recovery.cjs']) {
    fs.copyFileSync(path.join(realRuntime, 'lib', name), path.join(runtimeScripts, 'lib', name));
  }
  // Rename the CLI, so the script it looks for next to itself is gone.
  fs.renameSync(path.join(pkgScripts, 'detached.cjs'), path.join(pkgScripts, 'cli-copy.cjs'));

  // A ready packet, rebound through the copied loop so the copy tree is
  // proven complete.
  const packetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'detached-packet-'));
  registerCleanupDir(packetDir);
  fs.writeFileSync(path.join(packetDir, 'goal.md'), makeGoal(), 'utf8');
  fs.writeFileSync(path.join(packetDir, 'loop.md'), makeLoop(), 'utf8');
  childProcess.execFileSync('git', ['init', '-q'], { cwd: packetDir, stdio: 'ignore' });
  const rebind = childProcess.spawnSync(process.execPath, [
    path.join(pkgScripts, 'loop.cjs'), 'rebind', '--packet', packetDir,
  ], {
    encoding: 'utf8',
    env: { ...process.env, DEEP_LOOP_RUN_INDEX: '' },
  });
  assert.equal(rebind.status, 0, 'rebind with the copied loop failed: ' + rebind.stderr + rebind.stdout);

  const fakeDir = makeFakeClaude(t, { mode: 'silent' });
  cleanupRecordedRun(t, packetDir);
  const result = childProcess.spawnSync(process.execPath, [
    path.join(pkgScripts, 'cli-copy.cjs'), 'start', '--packet', packetDir,
    '--model', 'test-model', '--allow-unattended', 'yes',
  ], {
    encoding: 'utf8',
    timeout: 30000,
    env: baseEnv({ PATH: fakeDir + ':' + process.env.PATH, ...testDriverEnv() }),
  });
  assert.equal(result.status, 1, 'start did not refuse: ' + result.stdout + result.stderr);
  const body = JSON.parse(result.stdout.trim());
  assert.equal(body.ok, false);
  assert.match(body.errors[0], /cannot name the script/);
  assert.ok(
    !fs.existsSync(path.join(packetDir, '.detached')),
    'a run folder was created for a refused start',
  );
});

// ───────────────────────────────────────────────────────────────────
// 43. THE FOLDER AND THE LOCK COME BEFORE THE LOOP STATUS READ
// ───────────────────────────────────────────────────────────────────

test('a start creates the run folder and takes the lock before its loop status read', async (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t, { mode: 'silent' });
  const markerDir = fs.mkdtempSync(path.join(os.tmpdir(), 'detached-marker-'));
  registerCleanupDir(markerDir);
  const markerFile = path.join(markerDir, 'git-slept');
  // The slow git holds the start inside its loop status read, because
  // loop.cjs resolves the binding with git.
  const slowGitDir = makeSlowGitDir(t, { pattern: 'loop.cjs', sleepSeconds: 2, markerFile });
  const start = startDetachedAsync(t, packetDir, [slowGitDir, fakeDir]);

  // While the start is inside the loop status read, the folder and the
  // lock already exist, so a stop always meets the lock.
  await waitFor(() => fs.existsSync(markerFile), 10000, 'the slow git inside the status read');
  assert.ok(fs.existsSync(path.join(packetDir, '.detached')), 'the run folder does not exist during the status read');
  assert.ok(fs.existsSync(path.join(packetDir, '.detached', 'start.lock')), 'the start lock does not exist during the status read');

  // A stop that lands now waits for the lock and stops the run, instead of
  // reading none and losing the request.
  const stop = runCli(['stop', '--packet', packetDir, '--grace-seconds', '5'], {
    env: baseEnv({ ...testDriverEnv(), DEEP_LOOP_DETACHED_TEST_LOCK_WAIT_MS: '15000' }),
  });
  const body = readJsonResult(stop);
  assert.notEqual(body.state, 'none', 'stop lost the request while a start was in flight: ' + stop.stdout);

  const code = await start.exit;
  assert.equal(code, 0, 'start failed: ' + start.out() + start.err());
});

// ───────────────────────────────────────────────────────────────────
// 44. THE DRIVER CLAIM
// ───────────────────────────────────────────────────────────────────

// A claim file that names a live process, with no driver.json: the window
// in which a starter died between the spawn and its record write.
function writeLiveClaim(packetDir, pid) {
  const detachedDir = path.join(packetDir, '.detached');
  fs.mkdirSync(detachedDir, { recursive: true });
  fs.writeFileSync(path.join(detachedDir, 'driver.claim'), JSON.stringify({
    pid,
    startToken: processStartToken(pid),
  }) + '\n', 'utf8');
}

test('start refuses when a live claim exists without a driver record', async (t) => {
  const packetDir = createReadyPacket(t);
  const sleeper = startSleeper(t);
  await waitFor(() => processStartToken(sleeper.pid) !== null, 5000, 'sleeper start token');
  writeLiveClaim(packetDir, sleeper.pid);

  // The status read knows the claim, so the run reads alive.
  const status = runCli(['status', '--packet', packetDir]);
  assert.equal(readJsonResult(status).state, 'alive');

  const fakeDir = makeFakeClaude(t);
  cleanupRecordedRun(t, packetDir);
  const start = startDetached(t, packetDir, fakeDir);
  assert.equal(start.result.status, 1, start.result.stderr);
  assert.match(readJsonResult(start.result).errors[0], /already alive/);
});

test('a process that cannot read its own start time takes no lock', (t) => {
  const packetDir = createReadyPacket(t);
  const detachedDir = path.join(packetDir, '.detached');
  fs.mkdirSync(detachedDir, { recursive: true });
  const preload = path.join(packetDir, 'no-ps.cjs');
  fs.writeFileSync(preload, [
    "const childProcess = require('node:child_process');",
    'const original = childProcess.spawnSync;',
    'childProcess.spawnSync = function (command) {',
    "  if (command === 'ps') return { error: new Error('no ps'), status: null, stdout: '', stderr: '' };",
    '  return original.apply(this, arguments);',
    '};',
  ].join('\n'), 'utf8');

  // A lock without a start time could never be told apart from a leftover.
  const claimPath = path.join(detachedDir, 'driver.claim');
  const claim = childProcess.spawnSync(process.execPath, ['-r', preload, '-e',
    `require(${JSON.stringify(path.join(path.dirname(DRIVER_PATH), 'detached-state.cjs'))}).claimLock(${JSON.stringify(claimPath)})`,
  ], { encoding: 'utf8' });
  assert.notEqual(claim.status, 0);
  assert.match(claim.stderr, /no lock was taken/);
  assert.deepEqual(fs.readdirSync(detachedDir), []);

  // A stop that cannot take the lock still asks the driver by file.
  const stop = childProcess.spawnSync(process.execPath, ['-r', preload, path.join(path.dirname(DRIVER_PATH), 'detached.cjs'),
    'stop', '--packet', packetDir, '--grace-seconds', '0'], { encoding: 'utf8', env: baseEnv(testDriverEnv()) });
  assert.equal(stop.status, 1, stop.stderr);
  assert.match(readJsonResult(stop).message, /no lock was taken/);
  assert.ok(fs.existsSync(path.join(detachedDir, 'STOP')), 'STOP was not written');
});

test('a claim that cannot be verified names the file to remove', async (t) => {
  const packetDir = createReadyPacket(t);
  const sleeper = startSleeper(t);
  await waitFor(() => processStartToken(sleeper.pid) !== null, 5000, 'sleeper start token');
  const detachedDir = path.join(packetDir, '.detached');
  fs.mkdirSync(detachedDir, { recursive: true });
  fs.writeFileSync(path.join(detachedDir, 'driver.claim'), JSON.stringify({ pid: sleeper.pid, startToken: null }) + '\n', 'utf8');

  const start = startDetached(t, packetDir, makeFakeClaude(t));
  assert.equal(start.result.status, 1, start.result.stderr);
  assert.match(readJsonResult(start.result).errors[0], /cannot be verified.*remove .*driver\.claim/);

  const stop = runCli(['stop', '--packet', packetDir, '--grace-seconds', '0']);
  assert.equal(stop.status, 1, stop.stderr);
  assert.match(readJsonResult(stop).message, /cannot verify.*remove .*driver\.claim/);
  assert.ok(processAlive(sleeper.pid), 'the unverified process was signalled');
});

test('a driver leaves without a wake when a live claim holds', async (t) => {
  const packetDir = createReadyPacket(t);
  const detachedDir = path.join(packetDir, '.detached');
  fs.mkdirSync(path.join(detachedDir, 'wakes'), { recursive: true });
  const sleeper = startSleeper(t);
  await waitFor(() => processStartToken(sleeper.pid) !== null, 5000, 'sleeper start token');
  writeLiveClaim(packetDir, sleeper.pid);

  // Spawn a driver directly, the way start would.
  const fakeDir = makeFakeClaude(t);
  const driver = childProcess.spawn(process.execPath, [
    DRIVER_PATH, '--packet', packetDir, '--model', 'test-model',
    '--lead', 'one', '--allow-unattended', 'yes', '--max-hours', '48',
  ], {
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: baseEnv({ PATH: fakeDir + ':' + process.env.PATH, ...testDriverEnv() }),
  });
  recordProcess(driver.pid);
  let err = '';
  driver.stderr.on('data', (d) => { err += d; });
  driver.stdout.on('data', () => {});
  const code = await new Promise((resolve) => driver.on('exit', resolve));
  t.after(() => {
    try {
      process.kill(-driver.pid, 'SIGKILL');
    } catch {
      // The group already exited.
    }
    try {
      process.kill(driver.pid, 'SIGKILL');
    } catch {
      // The process already exited.
    }
  });

  assert.equal(code, 0, 'driver exit code, stderr: ' + err);
  assert.match(err, /holds the claim/);
  assert.ok(!fs.existsSync(path.join(detachedDir, 'claude-args.txt')), 'a wake was spawned');
  assert.deepEqual(fs.readdirSync(path.join(detachedDir, 'wakes')), [], 'wake files were written');
  assert.ok(!fs.existsSync(path.join(detachedDir, 'driver.json')), 'the record was written');
  // The claim still names the sleeper: the leaving driver did not take it.
  assert.equal(JSON.parse(fs.readFileSync(path.join(detachedDir, 'driver.claim'), 'utf8')).pid, sleeper.pid);
});

test('two drivers at the same moment leave exactly one lead', async (t) => {
  const packetDir = createReadyPacket(t);
  // The driver never makes the run folder, so the test makes it the way the
  // CLI would before it spawns a driver.
  fs.mkdirSync(path.join(packetDir, '.detached', 'wakes'), { recursive: true });
  const fakeDir = makeFakeClaude(t, { mode: 'silent' });
  // The slow git holds both drivers before their own record write, so on
  // code without the claim both would pass their first check and lead.
  const slowGitDir = makeSlowGitDir(t, { pattern: 'detached-driver', sleepSeconds: 6 });
  const env = baseEnv({
    PATH: slowGitDir + ':' + fakeDir + ':' + process.env.PATH,
    ...testDriverEnv(),
  });
  cleanupRecordedRun(t, packetDir);
  const spawnDriver = () => {
    const child = childProcess.spawn(process.execPath, [
      DRIVER_PATH, '--packet', packetDir, '--model', 'test-model',
      '--lead', 'one', '--allow-unattended', 'yes', '--max-hours', '48',
    ], { detached: true, stdio: ['ignore', 'pipe', 'pipe'], env });
    recordProcess(child.pid);
    let err = '';
    child.stderr.on('data', (d) => { err += d; });
    child.stdout.on('data', () => {});
    const exited = new Promise((resolve) => child.on('exit', (code) => resolve({ code, err })));
    return { child, exited };
  };
  const first = spawnDriver();
  const second = spawnDriver();
  t.after(async () => {
    for (const d of [first, second]) {
      try {
        process.kill(-d.child.pid, 'SIGKILL');
      } catch {
        // The group already exited.
      }
      try {
        process.kill(d.child.pid, 'SIGKILL');
      } catch {
        // The process already exited.
      }
    }
    await Promise.race([
      Promise.all([first.exited, second.exited]),
      new Promise((resolve) => setTimeout(resolve, 3000)),
    ]);
  });

  // Both drivers have booted and claimed by now; the slow git still holds
  // the survivor before its own record write.
  await new Promise((resolve) => setTimeout(resolve, 2500));
  const alive = [first, second].filter((d) => processAlive(d.child.pid));
  assert.equal(alive.length, 1, 'two leads stand for one packet');
  const gone = [first, second].find((d) => !processAlive(d.child.pid));
  const goneResult = await gone.exited;
  assert.equal(goneResult.code, 0, 'the leaving driver exit code, stderr: ' + goneResult.err);
  assert.match(goneResult.err, /holds the claim/);
});

test('stop ends a driver that only the claim names', async (t) => {
  const packetDir = createReadyPacket(t);
  const sleeper = startSleeper(t);
  await waitFor(() => processStartToken(sleeper.pid) !== null, 5000, 'sleeper start token');
  writeLiveClaim(packetDir, sleeper.pid);

  // The stop runs beside the test, not inside a spawnSync: the sleeper is a
  // child of the test process, and only a free event loop reaps it once the
  // stop ends it. A blocked loop would leave it a zombie the stop still
  // reads as alive.
  const stopChild = childProcess.spawn(process.execPath, [
    SCRIPT_PATH, 'stop', '--packet', packetDir, '--grace-seconds', '0',
  ], { env: baseEnv({}) });
  recordProcess(stopChild.pid);
  let out = '';
  let err = '';
  stopChild.stdout.on('data', (d) => { out += d; });
  stopChild.stderr.on('data', (d) => { err += d; });
  const stopExit = new Promise((resolve) => stopChild.on('exit', (code) => resolve(code)));
  t.after(async () => {
    try {
      process.kill(stopChild.pid, 'SIGKILL');
    } catch {
      // The stop already exited.
    }
    await Promise.race([stopExit, new Promise((resolve) => setTimeout(resolve, 2000))]);
  });

  const code = await stopExit;
  assert.equal(code, 0, 'stop failed: ' + out + err);
  const body = JSON.parse(out.trim());
  assert.equal(body.ok, true);
  assert.notEqual(body.state, 'none', 'stop did not see the claimed driver: ' + out);
  await waitFor(() => !processAlive(sleeper.pid), 5000, 'the claimed process to end');
});

// ───────────────────────────────────────────────────────────────────
// 45. THE LAST LINE UNDER THE LARGER CAP
// ───────────────────────────────────────────────────────────────────

test('a result line larger than the tail window is still read', async (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t, { mode: 'big-result-signin' });
  const { result } = startDetached(t, packetDir, fakeDir);
  assert.equal(result.status, 0, result.stderr);
  const phase = await waitForEndPhase(packetDir, 15000);
  assert.equal(phase, 'needs-sign-in');
});

test('a result line beyond the cap is named in the log', async (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t, { mode: 'huge-result' });
  const { result } = startDetached(t, packetDir, fakeDir);
  assert.equal(result.status, 0, result.stderr);
  const phase = await waitForEndPhase(packetDir, 20000);
  assert.equal(phase, 'stuck');
  const log = fs.readFileSync(path.join(packetDir, '.detached', 'driver.log'), 'utf8');
  assert.match(log, /beyond the 33554432 byte result line cap/);
});

// ───────────────────────────────────────────────────────────────────
// 46. A SIGNAL SPAWNS NO NEW WAKE
// ───────────────────────────────────────────────────────────────────

test('a bare SIGTERM spawns no new wake and leaves no child running', async (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t, { mode: 'silent' });
  const { result } = startDetached(t, packetDir, fakeDir);
  assert.equal(result.status, 0, result.stderr);
  const driver = readDriverJson(packetDir);

  // Wait until the first wake is recorded, then signal the driver bare,
  // with no STOP file, the way an operator running kill would.
  await waitFor(() => readRecordedPids(packetDir, 'claude-pids.txt').length >= 1, 5000, 'first wake');
  const wakesAtSignal = readRecordedPids(packetDir, 'claude-pids.txt');
  assert.ok(!fs.existsSync(path.join(packetDir, '.detached', 'STOP')), 'STOP exists before the signal');
  process.kill(driver.pid, 'SIGTERM');

  // The driver ends. No new wake may spawn after the signal, and no child
  // may outlive the driver.
  await waitFor(() => !processAlive(driver.pid), 10000, 'driver exit after SIGTERM');
  await new Promise((resolve) => setTimeout(resolve, 500));
  const wakesAfter = readRecordedPids(packetDir, 'claude-pids.txt');
  assert.deepEqual(wakesAfter, wakesAtSignal, 'a new wake spawned after the signal');
  for (const pid of wakesAfter) {
    assert.ok(!processAlive(pid), 'wake child ' + pid + ' outlived the driver');
  }
});

// The prompt case sits ahead of the final no-process check, so the run it
// starts is still covered by that check.
test('the wake prompt carries the board note rule', async (t) => {
  const packetDir = createReadyPacket(t);
  const fakeDir = makeFakeClaude(t, { mode: 'ok' });
  const { result, argsFile } = startDetached(t, packetDir, fakeDir);
  assert.equal(result.status, 0, result.stderr);

  await waitFor(() => fs.existsSync(argsFile), 5000, 'claude args file');
  const line = fs.readFileSync(argsFile, 'utf8').split('\n')[0];
  assert.ok(
    line.includes('board.cjs note --packet <dir> --ask <question> --text <facts>'),
    'the prompt names the one note a run may owe',
  );
  assert.ok(/write no note per item/.test(line), 'the prompt asks for no note per item');
  assert.ok(/names no private data/.test(line), 'the prompt forbids private data');
  assert.ok(/build nothing by hand, because the runner builds it/.test(line), 'the prompt leaves the build to the runner');
  assert.ok(/The id is the one the board shows/.test(line), 'the prompt names the board item id');
  assert.ok(/<id>\/<area>/.test(line), 'the prompt gives the area form for an item that repeats over areas');
  assert.ok(/when the board refuses an id it suggests the ones that look alike/.test(line), 'the prompt says a refused id brings the ones that look alike');
});

// ───────────────────────────────────────────────────────────────────
// 47. NO PROCESS OF THE SUITE IS LEFT ALIVE
// ───────────────────────────────────────────────────────────────────

test('the suite ends with no process of its own alive', async () => {
  // Cleanups run in after hooks. Killed processes are given a moment to be
  // reaped, then every pid the tests recorded must be gone.
  assert.ok(startedProcesses.length > 0, 'no process was recorded, so the check would prove nothing');
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    if (startedProcesses.every((pid) => !processAlive(pid))) return;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  const alive = startedProcesses.filter((pid) => processAlive(pid));
  assert.deepEqual(alive, [], 'processes still alive: ' + alive.join(', '));
});
