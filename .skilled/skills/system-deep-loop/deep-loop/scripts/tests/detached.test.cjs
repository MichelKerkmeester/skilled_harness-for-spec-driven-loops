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
const { processAlive, processStartToken } = require(STATE_MODULE);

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

function runCli(args, options = {}) {
  return childProcess.spawnSync(process.execPath, [SCRIPT_PATH, ...args], {
    encoding: 'utf8',
    timeout: 30000,
    ...options,
    env: { ...process.env, ...(options.env || {}) },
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
    env: {
      ...process.env,
      PATH: fakeClaudeDir + ':' + process.env.PATH,
      ...testDriverEnv(),
      ...extraEnv,
    },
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

test('start spawns a driver that writes driver.json before returning', async (t) => {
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
    const result = spawnSync(process.execPath, ${JSON.stringify([SCRIPT_PATH, 'start', '--packet', packetDir, '--model', 'test-model', '--allow-unattended', 'yes'])}, {
      encoding: 'utf8',
      env: { ...process.env, PATH: ${JSON.stringify(fakeDir + ':' + process.env.PATH)} },
    });
    process.stdout.write(result.stdout);
    process.exit(0);
  `;
  const wrapperResult = childProcess.spawnSync(process.execPath, ['-e', wrapper], {
    encoding: 'utf8',
    timeout: 15000,
    env: { ...process.env, ...testDriverEnv() },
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
  assert.equal(result.status, 0, result.stderr);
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
  fs.rmSync(packetDir, { recursive: true, force: true });

  await waitFor(() => !processAlive(driver.pid), 8000, 'driver exit after the packet folder went');
  assert.ok(!fs.existsSync(packetDir), 'the driver made the packet folder again');
});

// ───────────────────────────────────────────────────────────────────
// 30. THE NOTE LINE NAMES THE SCRIPT FROM THE REPOSITORY ROOT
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

test('note-line names the script relative to the repository root', (t) => {
  const repoDir = fs.mkdtempSync(path.join(os.tmpdir(), 'detached-noteline-'));
  registerCleanupDir(repoDir);
  childProcess.execFileSync('git', ['init', '-q'], { cwd: repoDir, stdio: 'ignore' });
  const toolsDir = path.join(repoDir, 'tools');
  fs.mkdirSync(toolsDir);
  fs.copyFileSync(SCRIPT_PATH, path.join(toolsDir, 'detached.cjs'));
  fs.copyFileSync(STATE_MODULE, path.join(toolsDir, 'detached-state.cjs'));
  const packetDir = path.join(repoDir, 'packet');
  fs.mkdirSync(packetDir);
  writeDriverFixture(packetDir);

  const result = childProcess.spawnSync(
    process.execPath,
    [path.join(toolsDir, 'detached.cjs'), 'note-line', '--packet', packetDir],
    { encoding: 'utf8', cwd: packetDir },
  );
  assert.equal(result.status, 0, result.stderr);
  assert.ok(
    result.stdout.includes('collect node tools/detached.cjs status --packet'),
    'script not named from the repository root: ' + result.stdout,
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
  const env = {
    ...process.env,
    PATH: fakeDir + ':' + process.env.PATH,
    ...testDriverEnv(),
  };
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
// 32. NO PROCESS OF THE SUITE IS LEFT ALIVE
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
