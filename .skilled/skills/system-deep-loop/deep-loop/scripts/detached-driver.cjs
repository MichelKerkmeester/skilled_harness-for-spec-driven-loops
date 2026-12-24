// ───────────────────────────────────────────────────────────────────
// MODULE: Detached loop driver
// ───────────────────────────────────────────────────────────────────
//
// The driver is the process that leads a detached loop. detached.cjs start
// spawns it with its own session and process group, and it goes on when the
// chat that started it closes. It wakes a claude -p child for each round,
// reads the loop status after every wake and ends when the loop stops, when
// three wakes add no row, or when STOP appears.
//
// A worker that the lead started in a session of its own is not in this
// process group. It watches DEEP_LOOP_STOP_FILE instead.
//
// The waits can be shortened for tests by environment variables that start
// with DEEP_LOOP_DETACHED_TEST_.

'use strict';

const childProcess = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const {
  detachedDir,
  driverJsonPath,
  statusJsonPath,
  heartbeatPath,
  stopFilePath,
  wakesDir,
  findRepoRoot,
  processStartToken,
  writeJsonAtomic,
} = require('./detached-state.cjs');

const LOOP_CJS = path.join(__dirname, 'loop.cjs');

// ───────────────────────────────────────────────────────────────────
// 1. TEST-ADJUSTABLE WAITS
// ───────────────────────────────────────────────────────────────────

function testEnvMs(name, fallback) {
  const raw = process.env['DEEP_LOOP_DETACHED_TEST_' + name];
  if (raw === undefined) return fallback;
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

const HEARTBEAT_INTERVAL_MS = testEnvMs('HEARTBEAT_INTERVAL_MS', 20000);
const QUIET_TIMEOUT_MS = testEnvMs('QUIET_TIMEOUT_MS', 60 * 60 * 1000);
const LIMIT_WAIT_MS = testEnvMs('LIMIT_WAIT_MS', 20 * 60 * 1000);
const LIMIT_MAX_RETRIES = testEnvMs('LIMIT_MAX_RETRIES', 40);
const BETWEEN_WAKES_MS = testEnvMs('BETWEEN_WAKES_MS', 1000);
const STOP_POLL_MS = testEnvMs('STOP_POLL_MS', 500);

// ───────────────────────────────────────────────────────────────────
// 2. DRIVER STATE
// ───────────────────────────────────────────────────────────────────

const state = {
  packetDir: '',
  repoRoot: '',
  model: '',
  lead: 'one',
  effort: null,
  maxHours: 48,
  allowUnattended: '',
  sessionId: null,
  sessionConfirmed: false,
  modelChecked: false,
  wake: 0,
  attempt: 0,
  phase: 'starting',
  reason: null,
  loopStop: null,
  startedAt: null,
  startMs: 0,
  maxMs: 0,
  startToken: null,
  pgid: null,
  wakesWithoutRow: 0,
  limitRetries: 0,
  child: null,
  childGroupId: null,
  heartbeatTimer: null,
  driverRecord: null,
};

// ───────────────────────────────────────────────────────────────────
// 3. STATUS AND HEARTBEAT WRITES
// ───────────────────────────────────────────────────────────────────

function writeStatus() {
  const status = {
    phase: state.phase,
    wake: state.wake,
    loopStop: state.loopStop,
    reason: state.reason,
    updatedAt: new Date().toISOString(),
  };
  try {
    writeJsonAtomic(statusJsonPath(state.packetDir), status);
  } catch {
    // A status write that fails must not take the driver down.
  }
}

function writeHeartbeat() {
  try {
    fs.writeFileSync(heartbeatPath(state.packetDir), new Date().toISOString() + '\n', 'utf8');
  } catch {
    // A heartbeat write that fails must not take the driver down.
  }
}

function updateDriverRecord() {
  if (state.driverRecord === null) return;
  state.driverRecord.session = state.sessionId;
  state.driverRecord.wakes = state.wake;
  try {
    writeJsonAtomic(driverJsonPath(state.packetDir), state.driverRecord);
  } catch {
    // A driver.json update that fails must not take the driver down.
  }
}

function startHeartbeat() {
  writeHeartbeat();
  writeStatus();
  state.heartbeatTimer = setInterval(() => {
    // A driver whose packet folder is gone ends by itself. It writes nothing
    // and never makes the folder again.
    if (!fs.existsSync(state.packetDir)) {
      endRunGone();
      return;
    }
    writeHeartbeat();
    writeStatus();
  }, HEARTBEAT_INTERVAL_MS);
  state.heartbeatTimer.unref();
}

function stopHeartbeat() {
  if (state.heartbeatTimer !== null) {
    clearInterval(state.heartbeatTimer);
    state.heartbeatTimer = null;
  }
}

// ───────────────────────────────────────────────────────────────────
// 4. LOOP STATE READS
// ───────────────────────────────────────────────────────────────────

function countStateRows() {
  const statePath = path.join(state.packetDir, 'loop-state.jsonl');
  try {
    const contents = fs.readFileSync(statePath, 'utf8');
    return contents.split(/\r?\n/).filter((line) => line.trim().length > 0).length;
  } catch {
    return 0;
  }
}

function readLoopStatus() {
  const result = childProcess.spawnSync(process.execPath, [LOOP_CJS, 'status', '--packet', state.packetDir], {
    encoding: 'utf8',
    timeout: 30000,
    env: { ...process.env, DEEP_LOOP_RUN_INDEX: process.env.DEEP_LOOP_RUN_INDEX || '' },
  });
  if (result.error || result.status !== 0) {
    return null;
  }
  try {
    return JSON.parse(result.stdout.trim());
  } catch {
    return null;
  }
}

// ───────────────────────────────────────────────────────────────────
// 5. WAKE PROMPT
// ───────────────────────────────────────────────────────────────────

function buildWakePrompt() {
  return 'You are the lead of a detached deep loop run. No person answers. '
    + 'The packet is at ' + state.packetDir + '. '
    + 'Read the recorded loop there: goal.md, loop.md and loop-state.jsonl. '
    + 'Follow deep-loop/SKILL.md "Run the Loop": run next, dispatch the ready item, record through loop.cjs only. '
    + 'End your turn when loop.cjs status shows a stop other than continue. '
    + 'Do not start a second lead. Do not ask questions.';
}

// ───────────────────────────────────────────────────────────────────
// 6. CHILD SPAWN
// ───────────────────────────────────────────────────────────────────

function buildClaudeArgs() {
  const args = [
    '-p', buildWakePrompt(),
    '--model', state.model,
    '--permission-mode', 'bypassPermissions',
    '--permission-prompts', 'none',
    '--disallowedTools', 'AskUserQuestion',
    '--output-format', 'stream-json',
    '--verbose',
  ];
  if (state.effort) {
    args.push('--effort', state.effort);
  }
  if (state.lead === 'one') {
    if (state.sessionId === null || !state.sessionConfirmed) {
      // A first attempt can fail before the conversation exists. An id is
      // resumed only after an init record confirmed it, otherwise a new
      // conversation is started with a new id.
      state.sessionId = crypto.randomUUID();
      state.sessionConfirmed = false;
      args.push('--session-id', state.sessionId);
    } else {
      args.push('--resume', state.sessionId);
    }
  } else {
    // Lead "fresh" takes a new session each wake. All it knows stands in
    // the packet.
    state.sessionId = crypto.randomUUID();
    args.push('--session-id', state.sessionId);
  }
  return args;
}

function buildClaudeEnv() {
  return {
    ...process.env,
    AI_SESSION_CHILD: '1',
    CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS: '0',
    DEEP_LOOP_STOP_FILE: stopFilePath(state.packetDir),
  };
}

function spawnWake() {
  const wakeDir = wakesDir(state.packetDir);
  // Every attempt writes its own file, so a retry after a usage limit never
  // reads the error of the attempt before it. The driver never makes the
  // folder, so a missing folder fails the open instead of being recreated.
  state.attempt += 1;
  const attemptNum = String(state.attempt).padStart(3, '0');
  const outPath = path.join(wakeDir, attemptNum + '.jsonl');
  const errPath = path.join(wakeDir, attemptNum + '.err');
  const outFd = fs.openSync(outPath, 'w');
  const errFd = fs.openSync(errPath, 'w');

  const args = buildClaudeArgs();
  const child = childProcess.spawn('claude', args, {
    detached: true,
    stdio: ['ignore', outFd, errFd],
    env: buildClaudeEnv(),
    cwd: state.repoRoot,
  });
  fs.closeSync(outFd);
  fs.closeSync(errFd);

  state.child = child;
  state.childGroupId = child.pid;
  state.phase = 'working';
  updateDriverRecord();
  writeStatus();

  return { child, outPath, errPath };
}

// ───────────────────────────────────────────────────────────────────
// 7. OUTPUT SCANNING
// ───────────────────────────────────────────────────────────────────

// Reads only the lines appended to the output file since the last call, so
// the poll can see the init record while the wake still runs. A line without
// its newline yet stays in the buffer until the rest of it arrives.
function createLineReader(filePath) {
  let offset = 0;
  let buffer = '';
  return function readNewLines() {
    let stat;
    try {
      stat = fs.statSync(filePath);
    } catch {
      return [];
    }
    if (stat.size < offset) {
      // The file was replaced. Read it from the start.
      offset = 0;
      buffer = '';
    }
    if (stat.size === offset) {
      return [];
    }
    let fd = null;
    try {
      fd = fs.openSync(filePath, 'r');
      const length = stat.size - offset;
      const chunk = Buffer.alloc(length);
      fs.readSync(fd, chunk, 0, length, offset);
      offset = stat.size;
      buffer += chunk.toString('utf8');
    } catch {
      return [];
    } finally {
      if (fd !== null) {
        try {
          fs.closeSync(fd);
        } catch {
          // The descriptor is already closed.
        }
      }
    }
    const lines = [];
    let index = buffer.indexOf('\n');
    while (index !== -1) {
      lines.push(buffer.slice(0, index));
      buffer = buffer.slice(index + 1);
      index = buffer.indexOf('\n');
    }
    return lines;
  };
}

function parseInitRecord(line) {
  if (line.trim().length === 0) return null;
  try {
    const record = JSON.parse(line);
    if (record && record.type === 'system' && record.subtype === 'init') {
      return record;
    }
  } catch {
    // A line that is not JSON is not an init record.
  }
  return null;
}

// An alias matches when the real id contains it. A suffix in square brackets
// is ignored on both sides.
function modelMatches(asked, actual) {
  const strip = (id) => id.replace(/(\[[^\]]*\])+\s*$/, '').trim().toLowerCase();
  const wanted = strip(asked);
  if (wanted.length === 0) return true;
  return strip(actual).includes(wanted);
}

// The init record names the session and the model the child actually runs.
// The session id is confirmed only when the record carries the id this wake
// passed. The model is checked on the first init record that names one, as
// soon as the record is there. Returns the wrong model id, or null.
function handleInitRecord(record) {
  const seenSession = typeof record.session_id === 'string'
    ? record.session_id
    : (typeof record.sessionId === 'string' ? record.sessionId : null);
  if (seenSession !== null && state.sessionId !== null && seenSession === state.sessionId) {
    state.sessionConfirmed = true;
  }
  if (!state.modelChecked && typeof record.model === 'string') {
    state.modelChecked = true;
    if (!modelMatches(state.model, record.model)) {
      return record.model;
    }
  }
  return null;
}

// Error words in a transcript that merely talks about them must not end a
// run. Only the last result record decides, and only when it says it is an
// error. Standard error decides only when the child ended with a code other
// than 0.
function lastResultRecord(outPath) {
  let contents;
  try {
    contents = fs.readFileSync(outPath, 'utf8');
  } catch {
    return null;
  }
  let last = null;
  for (const line of contents.split(/\r?\n/)) {
    if (line.trim().length === 0) continue;
    try {
      const record = JSON.parse(line);
      if (record && record.type === 'result') {
        last = record;
      }
    } catch {
      continue;
    }
  }
  return last;
}

function resultSaysError(record) {
  if (record.is_error === true) return true;
  return typeof record.subtype === 'string' && record.subtype.toLowerCase().includes('error');
}

function classifyErrorText(text) {
  const lower = text.toLowerCase();
  if (lower.includes('sign in') || lower.includes('signin') || lower.includes('not logged in') || lower.includes('authentication')) {
    return 'needs-sign-in';
  }
  if (lower.includes('usage limit') || lower.includes('rate limit') || lower.includes('quota')) {
    return 'usage-limit';
  }
  return null;
}

function scanOutputForErrors(outPath, errPath, exitCode) {
  const result = lastResultRecord(outPath);
  if (result !== null && resultSaysError(result)) {
    const text = typeof result.result === 'string' ? result.result : JSON.stringify(result);
    const kind = classifyErrorText(text);
    if (kind !== null) {
      return kind;
    }
  }
  if (typeof exitCode === 'number' && exitCode !== 0) {
    let errText = '';
    try {
      errText = fs.readFileSync(errPath, 'utf8');
    } catch {
      // The error file may not exist.
    }
    const kind = classifyErrorText(errText);
    if (kind !== null) {
      return kind;
    }
  }
  return null;
}

// ───────────────────────────────────────────────────────────────────
// 8. CHILD GROUP CONTROL
// ───────────────────────────────────────────────────────────────────

function signalChildGroup(signal) {
  if (state.childGroupId === null) return;
  try {
    process.kill(-state.childGroupId, signal);
  } catch {
    // The group is already gone.
  }
}

function endChildGroup() {
  if (state.childGroupId === null) return;
  signalChildGroup('SIGTERM');
  const deadline = Date.now() + 3000;
  while (Date.now() < deadline) {
    try {
      process.kill(-state.childGroupId, 0);
    } catch {
      break;
    }
    const wait = new Int32Array(new SharedArrayBuffer(4));
    Atomics.wait(wait, 0, 0, 100);
  }
  signalChildGroup('SIGKILL');
  state.child = null;
  state.childGroupId = null;
}

// The child exited on its own. What it left running in its group still has
// to end, and the group id is forgotten at once, so a later signal never
// goes to an id the system has handed to another process.
function reapChildGroup() {
  if (state.childGroupId === null) return;
  signalChildGroup('SIGTERM');
  state.child = null;
  state.childGroupId = null;
}

// ───────────────────────────────────────────────────────────────────
// 9. WAIT FOR CHILD
// ───────────────────────────────────────────────────────────────────

// The checks that also run while a wake or a wait runs, so a long wake or a
// long wait cannot pass the hour cap or a STOP unseen. Returns 'gone',
// 'stopped', 'timeout' or null.
function checkInterrupt() {
  if (!fs.existsSync(state.packetDir)) return 'gone';
  if (fs.existsSync(stopFilePath(state.packetDir))) return 'stopped';
  if (Date.now() - state.startMs > state.maxMs) return 'timeout';
  return null;
}

// Sleeps in slices and runs the same checks between the slices, so STOP, the
// hour cap and a gone packet folder are seen during the wait itself.
// Returns 'gone', 'stopped', 'timeout' or 'elapsed'.
async function waitInterruptible(ms) {
  const deadline = Date.now() + ms;
  while (true) {
    const interrupt = checkInterrupt();
    if (interrupt !== null) return interrupt;
    const remaining = deadline - Date.now();
    if (remaining <= 0) return 'elapsed';
    const slice = Math.max(1, Math.min(STOP_POLL_MS, remaining));
    await new Promise((resolve) => setTimeout(resolve, slice));
  }
}

function waitForChild(child, outPath) {
  return new Promise((resolve) => {
    let lastSize = 0;
    let lastChangeAt = Date.now();
    const readNewLines = createLineReader(outPath);

    const pollTimer = setInterval(() => {
      const interrupt = checkInterrupt();
      if (interrupt !== null) {
        clearInterval(pollTimer);
        endChildGroup();
        resolve({ ended: interrupt });
        return;
      }
      // New output lines are read as they appear, so the init record is
      // seen while the wake runs and not after it ends.
      for (const line of readNewLines()) {
        const init = parseInitRecord(line);
        if (init === null) continue;
        const wrongModel = handleInitRecord(init);
        if (wrongModel !== null) {
          clearInterval(pollTimer);
          endChildGroup();
          resolve({ ended: 'wrong-model', model: wrongModel });
          return;
        }
      }
      try {
        const stat = fs.statSync(outPath);
        if (stat.size !== lastSize) {
          lastSize = stat.size;
          lastChangeAt = Date.now();
        } else if (Date.now() - lastChangeAt > QUIET_TIMEOUT_MS) {
          clearInterval(pollTimer);
          endChildGroup();
          resolve({ ended: 'quiet' });
          return;
        }
      } catch {
        // The output file may not exist yet.
      }
    }, STOP_POLL_MS);

    // Drains the lines the child wrote last, so an init record that arrived
    // just before the exit is still seen.
    const drainInit = () => {
      for (const line of readNewLines()) {
        const init = parseInitRecord(line);
        if (init === null) continue;
        const wrongModel = handleInitRecord(init);
        if (wrongModel !== null) return wrongModel;
      }
      return null;
    };

    child.on('exit', (code, signal) => {
      clearInterval(pollTimer);
      const wrongModel = drainInit();
      if (wrongModel !== null) {
        endChildGroup();
        resolve({ ended: 'wrong-model', model: wrongModel });
        return;
      }
      resolve({ ended: 'exit', code, signal });
    });
    child.on('error', (error) => {
      clearInterval(pollTimer);
      resolve({ ended: 'error', error });
    });
  });
}

// ───────────────────────────────────────────────────────────────────
// 10. END PHASES
// ───────────────────────────────────────────────────────────────────

function endRun(phase, reason) {
  // The group ends before the end phase is written, so a reader of
  // status.json never sees an end phase while the child group still runs.
  endChildGroup();
  state.phase = phase;
  state.reason = reason;
  stopHeartbeat();
  writeStatus();
  updateDriverRecord();
}

// The packet folder is gone. The driver ends by itself and writes nothing,
// because it must never make the folder again.
function endRunGone() {
  endChildGroup();
  stopHeartbeat();
  process.exit(0);
}

// ───────────────────────────────────────────────────────────────────
// 11. MAIN LOOP
// ───────────────────────────────────────────────────────────────────

async function runLoop() {
  while (true) {
    const interrupt = checkInterrupt();
    if (interrupt === 'gone') {
      endRunGone();
      return 0;
    }
    if (interrupt === 'stopped') {
      endRun('stopped', 'STOP file exists');
      return 0;
    }
    if (interrupt === 'timeout') {
      endRun('timeout', 'max hours reached');
      return 0;
    }

    state.wake += 1;
    state.phase = 'starting';
    writeStatus();

    const rowsBefore = countStateRows();

    // One wake can take several attempts, because a usage limit waits and
    // tries again. Every attempt writes its own file.
    while (true) {
      let wake;
      try {
        wake = spawnWake();
      } catch (error) {
        if (!fs.existsSync(state.packetDir)) {
          endRunGone();
          return 0;
        }
        throw error;
      }
      const result = await waitForChild(wake.child, wake.outPath);
      // The child ended. What is left in its group is ended and the group id
      // is forgotten before anything else reads or writes state.
      reapChildGroup();

      if (result.ended === 'gone') {
        endRunGone();
        return 0;
      }
      if (result.ended === 'stopped') {
        endRun('stopped', 'STOP file appeared during wake');
        return 0;
      }
      if (result.ended === 'timeout') {
        endRun('timeout', 'max hours reached during a wake');
        return 0;
      }
      if (result.ended === 'wrong-model') {
        endRun('wrong-model', 'the child runs model ' + result.model + ', not ' + state.model);
        return 0;
      }

      const errorKind = scanOutputForErrors(wake.outPath, wake.errPath, result.code);
      if (errorKind === 'needs-sign-in') {
        endRun('needs-sign-in', 'the child reported a sign-in error');
        return 0;
      }
      if (errorKind === 'usage-limit') {
        state.limitRetries += 1;
        if (state.limitRetries > LIMIT_MAX_RETRIES) {
          endRun('timeout', 'usage limit persisted past ' + LIMIT_MAX_RETRIES + ' retries');
          return 0;
        }
        state.phase = 'waiting-limit';
        writeStatus();
        const waitResult = await waitInterruptible(LIMIT_WAIT_MS);
        if (waitResult === 'gone') {
          endRunGone();
          return 0;
        }
        if (waitResult === 'stopped') {
          endRun('stopped', 'STOP file appeared during the limit wait');
          return 0;
        }
        if (waitResult === 'timeout') {
          endRun('timeout', 'max hours reached during the limit wait');
          return 0;
        }
        continue;
      }
      break;
    }

    // A wake that did not hit the limit resets the retry count.
    state.limitRetries = 0;

    state.phase = 'between';
    writeStatus();
    const loopStatus = readLoopStatus();
    if (loopStatus !== null) {
      state.loopStop = loopStatus.stop;
      if (loopStatus.stop === 'done') {
        endRun('done', loopStatus.reason || 'the loop is done');
        return 0;
      }
      if (loopStatus.stop === 'capped') {
        endRun('capped', loopStatus.reason || 'the loop reached its cap');
        return 0;
      }
      if (loopStatus.stop === 'no_progress') {
        endRun('no_progress', loopStatus.reason || 'the loop made no progress');
        return 0;
      }
    }

    const rowsAfter = countStateRows();
    if (rowsAfter > rowsBefore) {
      state.wakesWithoutRow = 0;
    } else {
      state.wakesWithoutRow += 1;
      if (state.wakesWithoutRow >= 3) {
        endRun('stuck', 'three wakes added no row to loop-state.jsonl');
        return 0;
      }
    }

    const betweenResult = await waitInterruptible(BETWEEN_WAKES_MS);
    if (betweenResult === 'gone') {
      endRunGone();
      return 0;
    }
    if (betweenResult === 'stopped') {
      endRun('stopped', 'STOP file appeared between wakes');
      return 0;
    }
    if (betweenResult === 'timeout') {
      endRun('timeout', 'max hours reached between wakes');
      return 0;
    }
  }
}

// ───────────────────────────────────────────────────────────────────
// 12. ENTRY
// ───────────────────────────────────────────────────────────────────

function parseDriverArgs(argv) {
  const values = {};
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index];
    if (!['--packet', '--model', '--lead', '--allow-unattended', '--max-hours', '--effort'].includes(flag)) {
      throw new Error('unknown flag ' + flag);
    }
    if (index + 1 >= argv.length) {
      throw new Error('missing value for ' + flag);
    }
    values[flag] = argv[index + 1];
    index += 1;
  }
  return values;
}

async function main() {
  const values = parseDriverArgs(process.argv.slice(2));

  state.packetDir = path.resolve(values['--packet']);
  state.model = values['--model'];
  state.lead = values['--lead'] || 'one';
  state.effort = values['--effort'] || null;
  state.allowUnattended = values['--allow-unattended'];
  state.maxHours = Number(values['--max-hours']) || 48;
  state.startedAt = new Date().toISOString();
  state.startMs = Date.now();
  state.maxMs = state.maxHours * 60 * 60 * 1000;
  state.pgid = process.pid;
  state.startToken = processStartToken(process.pid);

  // The child starts in the root of the repository that holds the packet, so
  // the hooks and rules of the project are found. The packet folder is the
  // fallback when there is no repository.
  state.repoRoot = findRepoRoot(state.packetDir) || state.packetDir;

  // The CLI makes the run folder before it spawns the driver. The driver
  // never makes it, so a folder that is gone ends the driver here.
  if (!fs.existsSync(detachedDir(state.packetDir))) {
    process.stderr.write('detached-driver: the packet folder is gone\n');
    process.exit(1);
  }

  state.driverRecord = {
    pid: process.pid,
    pgid: process.pid,
    startToken: state.startToken,
    lead: state.lead,
    model: state.model,
    effort: state.effort,
    session: null,
    startedAt: state.startedAt,
    maxHours: state.maxHours,
    allowUnattended: state.allowUnattended,
    wakes: 0,
  };
  writeJsonAtomic(driverJsonPath(state.packetDir), state.driverRecord);

  process.on('SIGTERM', () => {
    endRun('stopped', 'received SIGTERM');
    process.exit(0);
  });

  process.on('SIGINT', () => {
    endRun('stopped', 'received SIGINT');
    process.exit(0);
  });

  startHeartbeat();
  return runLoop();
}

module.exports = { main };

if (require.main === module) {
  main().then((code) => {
    process.exitCode = code;
  }).catch((error) => {
    process.stderr.write('detached-driver: ' + (error && error.message ? error.message : String(error)) + '\n');
    process.exitCode = 1;
  });
}
