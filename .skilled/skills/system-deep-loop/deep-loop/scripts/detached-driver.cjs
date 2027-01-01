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
  driverClaimPath,
  findRepoRoot,
  processStartToken,
  processStartTokenRetry,
  groupExists,
  classifyRecordedProcess,
  shouldSkipGroupKill,
  claimLock,
  readClaim,
  readDriver,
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
const GROUP_GRACE_MS = testEnvMs('GROUP_GRACE_MS', 3000);

// ───────────────────────────────────────────────────────────────────
// 2. RUNNING CLOCK
// ───────────────────────────────────────────────────────────────────

// Running time, not clock time. Each tick adds the time since the previous
// tick, never below zero and never more than a small multiple of the poll
// interval, with a one second floor so a slow status read still counts. A
// clock step or a machine sleep therefore counts almost nothing, for the
// quiet timeout and for the hour cap alike.
function createRunningClock(pollIntervalMs) {
  const maxDeltaMs = Math.max(1000, pollIntervalMs * 4);
  let lastNow = Date.now();
  let accumulatedMs = 0;
  return {
    tick() {
      const now = Date.now();
      let delta = now - lastNow;
      lastNow = now;
      if (delta < 0) {
        delta = 0;
      }
      if (delta > maxDeltaMs) {
        delta = maxDeltaMs;
      }
      accumulatedMs += delta;
      return accumulatedMs;
    },
    read() {
      return accumulatedMs;
    },
  };
}

function sleepMs(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ───────────────────────────────────────────────────────────────────
// 3. DRIVER STATE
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
  clock: null,
  maxMs: 0,
  startToken: null,
  pgid: null,
  wakesWithoutRow: 0,
  limitRetries: 0,
  child: null,
  childGroupId: null,
  childStartToken: null,
  wakeGroup: null,
  heartbeatTimer: null,
  driverRecord: null,
  stopping: false,
};

// ───────────────────────────────────────────────────────────────────
// 4. STATUS AND HEARTBEAT WRITES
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
  state.driverRecord.wakeGroup = state.wakeGroup;
  try {
    writeJsonAtomic(driverJsonPath(state.packetDir), state.driverRecord);
  } catch {
    // A driver.json update that fails must not take the driver down.
  }
}

function startHeartbeat() {
  writeHeartbeat();
  writeStatus();
  updateDriverRecord();
  state.heartbeatTimer = setInterval(() => {
    // A driver whose packet folder is gone ends by itself. It writes nothing
    // and never makes the folder again.
    if (!fs.existsSync(state.packetDir)) {
      endRunGone();
      return;
    }
    writeHeartbeat();
    writeStatus();
    updateDriverRecord();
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
// 5. LOOP STATE READS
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
// 6. WAKE PROMPT
// ───────────────────────────────────────────────────────────────────

function buildWakePrompt() {
  return 'You are the lead of a detached deep loop run. No person answers. '
    + 'The packet is at ' + state.packetDir + '. '
    + 'Read the recorded loop there: goal.md, loop.md and loop-state.jsonl. '
    + 'Follow deep-loop/SKILL.md "Run the Loop": run next, dispatch the ready item, record through loop.cjs only. '
    + 'End your turn when loop.cjs status shows a stop other than continue. '
    + 'When the packet has a board, write no note per item and build nothing by hand, because the runner builds it from the records. Only a question for the operator goes in, with board.cjs note --packet <dir> --ask <question> --text <facts>, and it names no private data. '
    + 'The id is the one the board shows, <id>/<area> for an item that repeats over areas, and when the board refuses an id it suggests the ones that look alike. '
    + 'Do not start a second lead. Do not ask questions.';
}

// ───────────────────────────────────────────────────────────────────
// 7. CHILD SPAWN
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
  // reads the error of the attempt before it. The numbering continues from
  // the highest existing file, so a restarted run never truncates the files
  // of the run before it. The driver never makes the folder, so a missing
  // folder fails the open instead of being recreated.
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
  state.childStartToken = processStartTokenRetry(child.pid);
  // The running wake is recorded with its group id and start token, so stop
  // can reach it when the driver itself is gone. The record is cleared when
  // the group is confirmed empty.
  state.wakeGroup = { pgid: child.pid, startToken: state.childStartToken };
  state.phase = 'working';
  updateDriverRecord();
  writeStatus();

  return { child, outPath, errPath };
}

// ───────────────────────────────────────────────────────────────────
// 8. OUTPUT SCANNING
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

// Only the last result record matters, so only the tail of the wake file is
// read. The window grows when no complete result line stands in it, up to a
// fixed bound, so a wake file of any size costs a bounded read. When the
// window holds no complete result line, the last line itself may be larger
// than the window, so that one line is read whole under a larger fixed cap.
const RESULT_TAIL_START_BYTES = 64 * 1024;
const RESULT_TAIL_MAX_BYTES = 1024 * 1024;
const RESULT_LINE_MAX_BYTES = 32 * 1024 * 1024;
const LINE_SCAN_SLICE_BYTES = 64 * 1024;

function readSlice(fd, start, length) {
  const chunk = Buffer.alloc(length);
  fs.readSync(fd, chunk, 0, length, start);
  return chunk;
}

// The last line with content, as {start, end} byte offsets. Trailing
// newlines are skipped, so the line that ends the file is the last line
// that carries a record. Returns {beyondCap: true} when that line starts
// further back than the scan bound, and null when the file holds no line
// with content. The scan runs backwards in fixed slices, so it stays
// bounded on a file of any size.
function findLastLine(fd, size) {
  const maxScanBack = RESULT_LINE_MAX_BYTES + LINE_SCAN_SLICE_BYTES;
  let end = size;
  let pos = size;
  while (pos > 0) {
    if (size - pos > maxScanBack) {
      return { beyondCap: true };
    }
    const sliceStart = Math.max(0, pos - LINE_SCAN_SLICE_BYTES);
    const slice = readSlice(fd, sliceStart, pos - sliceStart);
    for (let index = slice.length - 1; index >= 0; index -= 1) {
      if (slice[index] !== 0x0a) {
        continue;
      }
      const absolute = sliceStart + index;
      if (absolute + 1 === end) {
        // A trailing newline: the last line ends before it.
        end = absolute;
      } else {
        // The newline that starts the last line.
        return { start: absolute + 1, end };
      }
    }
    pos = sliceStart;
  }
  return end > 0 ? { start: 0, end } : null;
}

// Reads the last line whole under the fixed cap and returns it when it
// parses as a result record. A line beyond the cap is named in the log and
// skipped, so one huge line never costs an unbounded read.
function lastLineResultRecord(outPath, size) {
  let fd = null;
  try {
    fd = fs.openSync(outPath, 'r');
    const line = findLastLine(fd, size);
    if (line === null) {
      return null;
    }
    if (line.beyondCap === true) {
      process.stderr.write('detached-driver: the last line of ' + outPath + ' starts beyond the '
        + RESULT_LINE_MAX_BYTES + ' byte result line cap; it was not read\n');
      return null;
    }
    const lineBytes = line.end - line.start;
    if (lineBytes > RESULT_LINE_MAX_BYTES) {
      process.stderr.write('detached-driver: the last line of ' + outPath + ' is ' + lineBytes
        + ' bytes, beyond the ' + RESULT_LINE_MAX_BYTES + ' byte result line cap; it was not read\n');
      return null;
    }
    const text = readSlice(fd, line.start, lineBytes).toString('utf8').trim();
    if (text.length === 0) {
      return null;
    }
    let record = null;
    try {
      record = JSON.parse(text);
    } catch {
      return null;
    }
    return record && record.type === 'result' ? record : null;
  } catch {
    return null;
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {
        // The descriptor is already closed.
      }
    }
  }
}

function lastResultRecord(outPath) {
  let size = 0;
  try {
    size = fs.statSync(outPath).size;
  } catch {
    return null;
  }
  if (size === 0) {
    return null;
  }
  let windowBytes = Math.min(size, RESULT_TAIL_START_BYTES);
  while (true) {
    const start = Math.max(0, size - windowBytes);
    let text = '';
    let fd = null;
    try {
      fd = fs.openSync(outPath, 'r');
      const length = size - start;
      const chunk = Buffer.alloc(length);
      fs.readSync(fd, chunk, 0, length, start);
      text = chunk.toString('utf8');
    } catch {
      return null;
    } finally {
      if (fd !== null) {
        try {
          fs.closeSync(fd);
        } catch {
          // The descriptor is already closed.
        }
      }
    }
    // The first line is partial when the window starts in the middle of the
    // file, so it is dropped. The last line may be partial too. A line that
    // does not parse is skipped either way.
    const lines = text.split('\n');
    if (start > 0) {
      lines.shift();
    }
    for (let index = lines.length - 1; index >= 0; index -= 1) {
      const line = lines[index].trim();
      if (line.length === 0) continue;
      let record = null;
      try {
        record = JSON.parse(line);
      } catch {
        continue;
      }
      if (record && record.type === 'result') {
        return record;
      }
    }
    if (windowBytes >= size || windowBytes >= RESULT_TAIL_MAX_BYTES) {
      break;
    }
    windowBytes = Math.min(size, windowBytes * 4, RESULT_TAIL_MAX_BYTES);
  }
  // The tail window held no complete result line. The last line itself may
  // be larger than the window, so read that one line under the larger cap.
  return lastLineResultRecord(outPath, size);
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
// 9. CHILD GROUP CONTROL
// ───────────────────────────────────────────────────────────────────

function signalGroup(pgid, signal) {
  try {
    process.kill(-pgid, signal);
  } catch {
    // The group is already gone.
  }
}

// Ends a process group by escalation: TERM, a short grace, then KILL. The
// waits yield to the event loop, so an exited child is reaped while the
// grace runs and the group reads empty once only zombies are left. The KILL
// is skipped when the group read empty during the wait or the leader's
// start token reads differently, so a group id the system handed to another
// process is never hit.
async function endGroupEscalated(pgid, recordedToken) {
  signalGroup(pgid, 'SIGTERM');
  const deadline = Date.now() + GROUP_GRACE_MS;
  let emptiedDuringWait = false;
  while (Date.now() < deadline) {
    if (!groupExists(pgid)) {
      emptiedDuringWait = true;
      break;
    }
    await sleepMs(100);
  }
  const existsNow = groupExists(pgid);
  const leaderNow = existsNow ? processStartToken(pgid) : null;
  if (shouldSkipGroupKill({ emptiedDuringWait, groupExistsNow: existsNow, leaderTokenNow: leaderNow, recordedToken })) {
    return;
  }
  signalGroup(pgid, 'SIGKILL');
  const killDeadline = Date.now() + 2000;
  while (Date.now() < killDeadline && groupExists(pgid)) {
    await sleepMs(100);
  }
}

// The child group is ended before anything else reads or writes state, on
// every path: when the child is interrupted, when it exited on its own and
// left members running, and when the run ends. The group id and the wake
// record are forgotten only when the group is confirmed empty, so stop can
// still reach a survivor and status can still show it.
async function endChildGroup() {
  if (state.childGroupId === null) return;
  const pgid = state.childGroupId;
  const token = state.childStartToken;
  await endGroupEscalated(pgid, token);
  state.child = null;
  if (!groupExists(pgid)) {
    if (state.childGroupId === pgid) {
      state.childGroupId = null;
      state.childStartToken = null;
      state.wakeGroup = null;
      updateDriverRecord();
    }
  }
}

// ───────────────────────────────────────────────────────────────────
// 10. WAIT FOR CHILD
// ───────────────────────────────────────────────────────────────────

// The checks that also run while a wake or a wait runs, so a long wake or a
// long wait cannot pass the hour cap or a STOP unseen. The hour cap counts
// running time from the running clock, so a machine sleep does not end the
// run. Returns 'gone', 'stopped', 'timeout' or null.
function checkInterrupt() {
  if (!fs.existsSync(state.packetDir)) return 'gone';
  if (fs.existsSync(stopFilePath(state.packetDir))) return 'stopped';
  if (state.clock !== null && state.clock.tick() > state.maxMs) return 'timeout';
  return null;
}

// Sleeps in slices and runs the same checks between the slices, so STOP, the
// hour cap and a gone packet folder are seen during the wait itself. The
// wait counts running time. Returns 'gone', 'stopped', 'timeout' or
// 'elapsed'.
async function waitInterruptible(ms) {
  const startRunning = state.clock.read();
  while (true) {
    const interrupt = checkInterrupt();
    if (interrupt !== null) return interrupt;
    const remaining = ms - (state.clock.read() - startRunning);
    if (remaining <= 0) return 'elapsed';
    const slice = Math.max(1, Math.min(STOP_POLL_MS, remaining));
    await sleepMs(slice);
  }
}

// The group is ended by the caller once this promise resolves, in one place,
// so no path signals the group twice.
function waitForChild(child, outPath) {
  return new Promise((resolve) => {
    let lastSize = 0;
    let lastChangeRunning = state.clock.read();
    const readNewLines = createLineReader(outPath);

    const pollTimer = setInterval(() => {
      const interrupt = checkInterrupt();
      if (interrupt !== null) {
        clearInterval(pollTimer);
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
          resolve({ ended: 'wrong-model', model: wrongModel });
          return;
        }
      }
      try {
        const stat = fs.statSync(outPath);
        if (stat.size !== lastSize) {
          lastSize = stat.size;
          lastChangeRunning = state.clock.read();
        } else if (state.clock.read() - lastChangeRunning > QUIET_TIMEOUT_MS) {
          clearInterval(pollTimer);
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
// 11. END PHASES
// ───────────────────────────────────────────────────────────────────

async function endRun(phase, reason) {
  // The group ends before the end phase is written. A group that survives
  // the escalation keeps its record, so status still shows it next to the
  // end phase.
  await endChildGroup();
  state.phase = phase;
  state.reason = reason;
  stopHeartbeat();
  writeStatus();
  updateDriverRecord();
}

// The packet folder is gone. The driver ends by itself and writes nothing,
// because it must never make the folder again.
async function endRunGone() {
  await endChildGroup();
  stopHeartbeat();
  process.exit(0);
}

// ───────────────────────────────────────────────────────────────────
// 12. MAIN LOOP
// ───────────────────────────────────────────────────────────────────

async function runLoop() {
  while (true) {
    // A signal ends the run through its handler, which is already ending
    // the child group. Once the flag is set no new wake may start, so the
    // loop returns and lets the handler finish and exit.
    if (state.stopping) {
      return 0;
    }
    const interrupt = checkInterrupt();
    if (interrupt === 'gone') {
      await endRunGone();
      return 0;
    }
    if (interrupt === 'stopped') {
      await endRun('stopped', 'STOP file exists');
      return 0;
    }
    if (interrupt === 'timeout') {
      await endRun('timeout', 'max hours reached');
      return 0;
    }

    state.wake += 1;
    state.phase = 'starting';
    writeStatus();

    const rowsBefore = countStateRows();

    // One wake can take several attempts, because a usage limit waits and
    // tries again. Every attempt writes its own file.
    while (true) {
      // Checked directly before the spawn, so a signal that landed during
      // the wait before it still prevents the wake.
      if (state.stopping) {
        return 0;
      }
      let wake;
      try {
        wake = spawnWake();
      } catch (error) {
        if (!fs.existsSync(state.packetDir)) {
          await endRunGone();
          return 0;
        }
        throw error;
      }
      const result = await waitForChild(wake.child, wake.outPath);
      // After the wait: a signal that landed as the child ended.
      if (state.stopping) {
        return 0;
      }
      // The child ended. What is left in its group is ended by escalation
      // and the record is cleared when the group is confirmed empty.
      await endChildGroup();
      if (state.stopping) {
        return 0;
      }

      if (result.ended === 'gone') {
        await endRunGone();
        return 0;
      }
      if (result.ended === 'stopped') {
        await endRun('stopped', 'STOP file appeared during wake');
        return 0;
      }
      if (result.ended === 'timeout') {
        await endRun('timeout', 'max hours reached during a wake');
        return 0;
      }
      if (result.ended === 'wrong-model') {
        await endRun('wrong-model', 'the child runs model ' + result.model + ', not ' + state.model);
        return 0;
      }

      const errorKind = scanOutputForErrors(wake.outPath, wake.errPath, result.code);
      if (errorKind === 'needs-sign-in') {
        await endRun('needs-sign-in', 'the child reported a sign-in error');
        return 0;
      }
      if (errorKind === 'usage-limit') {
        state.limitRetries += 1;
        if (state.limitRetries > LIMIT_MAX_RETRIES) {
          await endRun('timeout', 'usage limit persisted past ' + LIMIT_MAX_RETRIES + ' retries');
          return 0;
        }
        state.phase = 'waiting-limit';
        writeStatus();
        const waitResult = await waitInterruptible(LIMIT_WAIT_MS);
        if (state.stopping) {
          return 0;
        }
        if (waitResult === 'gone') {
          await endRunGone();
          return 0;
        }
        if (waitResult === 'stopped') {
          await endRun('stopped', 'STOP file appeared during the limit wait');
          return 0;
        }
        if (waitResult === 'timeout') {
          await endRun('timeout', 'max hours reached during the limit wait');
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
        await endRun('done', loopStatus.reason || 'the loop is done');
        return 0;
      }
      if (loopStatus.stop === 'capped') {
        await endRun('capped', loopStatus.reason || 'the loop reached its cap');
        return 0;
      }
      if (loopStatus.stop === 'no_progress') {
        await endRun('no_progress', loopStatus.reason || 'the loop made no progress');
        return 0;
      }
    }

    const rowsAfter = countStateRows();
    if (rowsAfter > rowsBefore) {
      state.wakesWithoutRow = 0;
    } else {
      state.wakesWithoutRow += 1;
      if (state.wakesWithoutRow >= 3) {
        await endRun('stuck', 'three wakes added no row to loop-state.jsonl');
        return 0;
      }
    }

    const betweenResult = await waitInterruptible(BETWEEN_WAKES_MS);
    if (state.stopping) {
      return 0;
    }
    if (betweenResult === 'gone') {
      await endRunGone();
      return 0;
    }
    if (betweenResult === 'stopped') {
      await endRun('stopped', 'STOP file appeared between wakes');
      return 0;
    }
    if (betweenResult === 'timeout') {
      await endRun('timeout', 'max hours reached between wakes');
      return 0;
    }
  }
}

// ───────────────────────────────────────────────────────────────────
// 13. ENTRY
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

// Wake numbering continues from the highest existing wake file, so a
// restarted run never truncates the files of the run before it.
function highestWakeNumber(dir) {
  let names = [];
  try {
    names = fs.readdirSync(dir);
  } catch {
    return 0;
  }
  let highest = 0;
  for (const name of names) {
    const match = /^(\d+)\.(jsonl|err)$/.exec(name);
    if (match === null) continue;
    const number = Number(match[1]);
    if (Number.isInteger(number) && number > highest) {
      highest = number;
    }
  }
  return highest;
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
  state.clock = createRunningClock(STOP_POLL_MS);
  state.maxMs = state.maxHours * 60 * 60 * 1000;
  state.pgid = process.pid;
  state.startToken = processStartTokenRetry(process.pid);

  // The CLI makes the run folder before it spawns the driver. The driver
  // never makes it, so a folder that is gone ends the driver here.
  if (!fs.existsSync(detachedDir(state.packetDir))) {
    process.stderr.write('detached-driver: the packet folder is gone\n');
    process.exit(1);
  }

  // The first action on the packet is an exclusive claim of its own, held
  // for the whole life of the driver and removed at its end. It serializes
  // the drivers, so two leads cannot stand even when the starter dies
  // between the spawn and the record write. A live or unverifiable owner
  // means another driver stands: leave without a wake and without touching
  // driver.json. A dead or reused owner is taken over, and only one of two
  // takers wins.
  const claimPath = driverClaimPath(state.packetDir);
  let claimResult = null;
  try {
    claimResult = claimLock(claimPath);
  } catch (error) {
    process.stderr.write('detached-driver: cannot claim ' + claimPath + ': '
      + (error && error.message ? error.message : String(error)) + '\n');
    process.exit(1);
  }
  if (claimResult === 'unreadable') {
    process.stderr.write('detached-driver: the claim at ' + claimPath
      + ' cannot be read; leaving without a wake\n');
    process.exit(1);
  }
  if (claimResult === null) {
    const owner = readClaim(state.packetDir);
    process.stderr.write('detached-driver: another live driver (pid '
      + (owner === null ? 'unknown' : owner.pid) + ') holds the claim; leaving without a wake\n');
    process.exit(0);
  }
  // The claim is removed on every exit path, and only by the driver that
  // holds it. A driver that never acquired the claim never registered this
  // handler, so it cannot remove another driver's claim.
  process.on('exit', () => {
    try {
      fs.unlinkSync(claimPath);
    } catch {
      // The claim is already gone.
    }
  });

  // The record check stays beside the claim: a record that names this
  // process is the provisional record the start wrote, and a dead or reused
  // record is taken over. With the claim held no second driver can stand,
  // so this now only catches a live record no claim names.
  const existing = readDriver(state.packetDir);
  if (existing !== null && existing.pid !== process.pid) {
    const verdict = classifyRecordedProcess(existing);
    if (verdict.state === 'alive' || verdict.state === 'unverified') {
      process.stderr.write('detached-driver: another live driver (pid ' + existing.pid
        + ') stands in driver.json; leaving without a wake\n');
      process.exit(0);
    }
  }

  // The child starts in the root of the repository that holds the packet, so
  // the hooks and rules of the project are found. The packet folder is the
  // fallback when there is no repository.
  state.repoRoot = findRepoRoot(state.packetDir) || state.packetDir;

  state.attempt = highestWakeNumber(wakesDir(state.packetDir));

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
    wakeGroup: null,
  };
  writeJsonAtomic(driverJsonPath(state.packetDir), state.driverRecord);

  process.on('SIGTERM', () => {
    // The flag is set first, so the loop cannot spawn another wake while
    // this handler ends the run. A wake that was spawned in the same moment
    // is ended by the endRun below, before the process exits.
    state.stopping = true;
    endRun('stopped', 'received SIGTERM').then(() => process.exit(0));
  });

  process.on('SIGINT', () => {
    state.stopping = true;
    endRun('stopped', 'received SIGINT').then(() => process.exit(0));
  });

  startHeartbeat();
  return runLoop();
}

module.exports = { main, createRunningClock };

if (require.main === module) {
  main().then((code) => {
    process.exitCode = code;
  }).catch((error) => {
    process.stderr.write('detached-driver: ' + (error && error.message ? error.message : String(error)) + '\n');
    process.exitCode = 1;
  });
}
