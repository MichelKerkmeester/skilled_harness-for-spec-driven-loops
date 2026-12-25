// ───────────────────────────────────────────────────────────────────
// MODULE: Detached loop run CLI
// ───────────────────────────────────────────────────────────────────
//
// A detached run is a loop led by a process of its own, beside the chat
// that started it. This CLI starts that process, reads its state, stops it
// and prints the handoff note line that lets a later session find it again.
// The driver it spawns lives in detached-driver.cjs. The state reads it
// shares with loop.cjs live in detached-state.cjs.
//
// JSON goes to standard output like loop.cjs. Messages for people go to
// standard error. Exit codes: 0 done, 1 refused, 2 wrong use.

'use strict';

const childProcess = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const {
  detachedDir,
  driverJsonPath,
  statusJsonPath,
  stopFilePath,
  driverLogPath,
  wakesDir,
  startLockPath,
  processStartToken,
  processStartTokenRetry,
  processAlive,
  groupExists,
  classifyRecordedProcess,
  classifyRecordedGroup,
  shouldSkipGroupKill,
  claimLock,
  claimLockWait,
  unverifiedRecordHint,
  readDriver,
  readActiveRecord,
  computeDetachedStatus,
  writeJsonAtomic,
} = require('./detached-state.cjs');

const LOOP_CJS = path.join(__dirname, 'loop.cjs');
const DRIVER_CJS = path.join(__dirname, 'detached-driver.cjs');

const DEFAULT_MAX_HOURS = 48;
const DEFAULT_GRACE_SECONDS = 60;
const DRIVER_READY_TIMEOUT_MS = 10000;
const WAKE_GROUP_GRACE_MS = 3000;

// The driver gets only these variables from the parent. A child inherits
// SKILLED_LOOP_*, CLAUDE_PID, the messaging socket and token and CLAUDECODE
// from the parent, so it starts with an allow list instead. Variables that
// start with DEEP_LOOP_DETACHED_TEST_ also pass, because they shorten the
// driver's waits for tests and carry no secret.
const PASS_THROUGH_ENV = ['HOME', 'USER', 'LOGNAME', 'PATH', 'SHELL', 'TMPDIR', 'LANG'];
const TEST_ENV_PREFIX = 'DEEP_LOOP_DETACHED_TEST_';

// Version one supports the lead claude-code only, because "one" needs a
// conversation that can be resumed by id.
const VALID_LEADS = ['one', 'fresh'];

class UsageError extends Error {
  constructor(message) {
    super(message);
    this.name = 'UsageError';
  }
}

class RefusalError extends Error {
  constructor(message) {
    super(message);
    this.name = 'RefusalError';
  }
}

function printResult(result) {
  process.stdout.write(JSON.stringify(result) + '\n');
}

function printError(message) {
  process.stderr.write('detached: ' + message + '\n');
}

// A wait that tests can shorten with a DEEP_LOOP_DETACHED_TEST_ variable.
function testEnvMs(name, fallback) {
  const raw = process.env[TEST_ENV_PREFIX + name];
  if (raw === undefined) return fallback;
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

// ───────────────────────────────────────────────────────────────────
// 1. ARGUMENT PARSING
// ───────────────────────────────────────────────────────────────────

function parseArgs(command, argv) {
  const allowed = new Set(['--packet']);
  const required = ['packet'];

  if (command === 'start') {
    for (const flag of ['--model', '--allow-unattended', '--lead', '--effort', '--max-hours']) {
      allowed.add(flag);
    }
    required.push('model', 'allow-unattended');
  }
  if (command === 'stop') {
    allowed.add('--grace-seconds');
  }

  const values = {};
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index];
    if (!allowed.has(flag)) {
      throw new UsageError('unknown flag ' + flag + ' for ' + command);
    }
    if (Object.prototype.hasOwnProperty.call(values, flag)) {
      throw new UsageError('flag ' + flag + ' given more than once');
    }
    if (index + 1 >= argv.length || argv[index + 1].startsWith('--')) {
      throw new UsageError('missing value for ' + flag);
    }
    values[flag] = argv[index + 1];
    index += 1;
  }

  for (const name of required) {
    if (values['--' + name] === undefined) {
      throw new UsageError('missing --' + name);
    }
  }

  return values;
}

// ───────────────────────────────────────────────────────────────────
// 2. LOOP STATUS READ
// ───────────────────────────────────────────────────────────────────

// The start refusals lean on the loop's own status, so this runs loop.cjs
// rather than reading loop-state.jsonl a second way.
function readLoopStatus(packetDir) {
  const result = childProcess.spawnSync(process.execPath, [LOOP_CJS, 'status', '--packet', packetDir], {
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

function loopStateHasRebind(packetDir) {
  const statePath = path.join(path.resolve(packetDir), 'loop-state.jsonl');
  let contents;
  try {
    contents = fs.readFileSync(statePath, 'utf8');
  } catch {
    return false;
  }
  for (const line of contents.split(/\r?\n/)) {
    if (line.trim().length === 0) continue;
    try {
      const row = JSON.parse(line);
      if (row && row.kind === 'rebind') return true;
    } catch {
      continue;
    }
  }
  return false;
}

// ───────────────────────────────────────────────────────────────────
// 3. START
// ───────────────────────────────────────────────────────────────────

function ensureDetachedDir(packetDir) {
  const dir = detachedDir(packetDir);
  fs.mkdirSync(dir, { recursive: true });
  const gitignorePath = path.join(dir, '.gitignore');
  if (!fs.existsSync(gitignorePath)) {
    fs.writeFileSync(gitignorePath, '*\n', 'utf8');
  }
  // The driver never makes a folder again, so the wake folder is made here.
  fs.mkdirSync(wakesDir(packetDir), { recursive: true });
  return dir;
}

// The refusals that lean on the detached records. They run under the start
// lock, because another start may have finished a run while this one waited
// for the lock. The status read knows the driver claim, so a live driver
// refuses a start even while no record names it yet.
function assertStartRefusals(packetDir) {
  const existing = computeDetachedStatus(packetDir);
  if (existing.state === 'alive') {
    throw new RefusalError('a detached run for this packet is already alive (pid ' + existing.pid + ')');
  }
  if (existing.state === 'unverified') {
    throw new RefusalError('the recorded run for this packet cannot be verified (pid ' + existing.pid
      + ' is alive but its start token or pgid does not verify); nothing was started. '
      + unverifiedRecordHint(packetDir, existing.pid));
  }
  const wakeGroup = existing.wakeGroup || null;
  if (wakeGroup !== null && wakeGroup.state === 'running') {
    throw new RefusalError('a recorded wake group (pgid ' + wakeGroup.pgid
      + ') still runs for this packet; stop it before starting again');
  }
  if (wakeGroup !== null && wakeGroup.state === 'unverified') {
    throw new RefusalError('a recorded wake group (pgid ' + wakeGroup.pgid
      + ') cannot be verified; nothing was started');
  }
  if (fs.existsSync(stopFilePath(packetDir))) {
    throw new RefusalError('STOP exists; remove it before starting again');
  }
}

// ───────────────────────────────────────────────────────────────────
// 3a. START LOCK
// ───────────────────────────────────────────────────────────────────

// The claim code lives in detached-state.cjs, because the driver claims its
// own file with the same code. These wrappers name the start lock and turn
// an unreadable owner into a refusal that names the way out. Two starts at
// the same moment could both pass the alive check, so a start claims the
// packet with a file made exclusively, and a later start takes the file over
// only when its owner is gone by the start-time rule.
function claimStartLock(packetDir) {
  const result = claimLock(startLockPath(packetDir));
  if (result === 'unreadable') {
    throw new RefusalError('the start lock at ' + startLockPath(packetDir)
      + ' cannot be read; check that no start is running and remove it');
  }
  return result;
}

// The stop variant of the claim: wait up to timeoutMs for a live owner to
// release the lock, then take it. Returns the lock path, null when the wait
// ran out, or 'unreadable' when the owner cannot be read.
async function claimStartLockWait(packetDir, timeoutMs) {
  return claimLockWait(startLockPath(packetDir), timeoutMs);
}

function unverifiedStopMessage(packetDir, pid) {
  return 'cannot verify the driver process (pid ' + pid
    + '); nothing was signalled. STOP was written so a real driver ends by itself. '
    + unverifiedRecordHint(packetDir, pid);
}

function buildDriverEnv(packetDir) {
  const env = {};
  for (const name of PASS_THROUGH_ENV) {
    if (process.env[name] !== undefined) {
      env[name] = process.env[name];
    }
  }
  for (const [name, value] of Object.entries(process.env)) {
    if (name.startsWith(TEST_ENV_PREFIX) && value !== undefined) {
      env[name] = value;
    }
  }
  // The driver needs to find its own records and the loop script.
  env.DEEP_LOOP_DETACHED_PACKET = path.resolve(packetDir);
  return env;
}

// Ends a run this start just spawned, when a STOP appeared during the
// flight. The group is signalled only when the start time still matches, so
// a reused pid is never hit. The STOP file also ends a real driver by itself.
function endStartedRun(pid, startToken) {
  const current = processStartToken(pid);
  if (current === null || current !== startToken) {
    return;
  }
  try {
    process.kill(-pid, 'SIGTERM');
  } catch {
    // The process already exited.
  }
}

async function commandStart(values) {
  const packetDir = path.resolve(values['--packet']);
  const model = values['--model'];
  const allowUnattended = values['--allow-unattended'];
  const lead = values['--lead'] || 'one';
  const effort = values['--effort'];
  const maxHours = values['--max-hours'] === undefined
    ? DEFAULT_MAX_HOURS
    : Number(values['--max-hours']);

  if (!VALID_LEADS.includes(lead)) {
    throw new UsageError('--lead must be one or fresh');
  }
  if (!Number.isFinite(maxHours) || maxHours <= 0) {
    throw new UsageError('--max-hours must be a positive number');
  }
  if (allowUnattended.trim().length === 0) {
    throw new UsageError('--allow-unattended must not be empty');
  }

  // A start requested from inside a wake is refused. AI_SESSION_CHILD alone
  // does not refuse, because tests and other children may start a run on
  // purpose.
  if (process.env.DEEP_LOOP_STOP_FILE) {
    throw new RefusalError('start was requested from inside a wake (DEEP_LOOP_STOP_FILE is set); a lead must not start a detached run');
  }

  // The script path is resolved before anything is created, so a note line
  // that cannot be built refuses the start before a run exists. It never
  // turns a live start into a failure.
  let scriptPath;
  try {
    scriptPath = fs.realpathSync(path.join(__dirname, 'detached.cjs'));
  } catch (error) {
    throw new RefusalError('cannot name the script for the note line: '
      + (error && error.message ? error.message : String(error)));
  }

  // The run folder is created inside the packet, so the packet itself must
  // exist. A missing packet is refused before anything is created.
  if (!fs.existsSync(packetDir)) {
    throw new RefusalError('the packet folder does not exist: ' + packetDir);
  }

  // The folder and the lock come before the loop status read, so a stop
  // always meets the lock while a start is in flight. A start that refuses
  // below leaves no lock behind, and a folder that holds only leftovers
  // still reads none.
  ensureDetachedDir(packetDir);

  // The lock serializes starts, because the checks below can both pass for
  // two starts at the same moment.
  const lockPath = claimStartLock(packetDir);
  if (lockPath === null) {
    throw new RefusalError('another start for this packet holds the start lock');
  }

  try {
    // Refuse when the loop itself is not in a state a detached run may lead.
    const loopStatus = readLoopStatus(packetDir);
    if (loopStatus === null) {
      throw new RefusalError('loop.cjs status does not exit 0 for this packet');
    }
    if (loopStatus.stop !== 'continue') {
      throw new RefusalError('loop stop is ' + loopStatus.stop + ', not continue: ' + (loopStatus.reason || ''));
    }
    if (!loopStateHasRebind(packetDir)) {
      throw new RefusalError('loop-state.jsonl has no rebind row; run rebind first');
    }

    assertStartRefusals(packetDir);

    const logPath = driverLogPath(packetDir);
    const logFd = fs.openSync(logPath, 'a');

    let child;
    try {
      child = childProcess.spawn(process.execPath, [
        DRIVER_CJS,
        '--packet', packetDir,
        '--model', model,
        '--lead', lead,
        '--allow-unattended', allowUnattended,
        '--max-hours', String(maxHours),
        ...(effort ? ['--effort', effort] : []),
      ], {
        detached: true,
        stdio: ['ignore', logFd, logFd],
        env: buildDriverEnv(packetDir),
      });
      child.unref();
    } finally {
      fs.closeSync(logFd);
    }

    // A provisional record is written at once, so a second start never sees
    // a gap between the spawn and the driver's own write. The driver
    // completes this record and checks that no other live driver stands in
    // it before it wakes anything.
    const startToken = processStartTokenRetry(child.pid);
    if (startToken === null) {
      try {
        process.kill(-child.pid, 'SIGTERM');
      } catch {
        // The driver already exited.
      }
      throw new RefusalError('cannot read the start time of the driver process (pid ' + child.pid + '); the run was ended');
    }
    const record = {
      pid: child.pid,
      pgid: child.pid,
      startToken,
      lead,
      model,
      effort: effort || null,
      session: null,
      startedAt: new Date().toISOString(),
      maxHours,
      allowUnattended,
      wakes: 0,
      wakeGroup: null,
    };
    writeJsonAtomic(driverJsonPath(packetDir), record);

    if (!processAlive(child.pid)) {
      throw new RefusalError('the driver exited at once (pid ' + child.pid + '); read the log and status.json');
    }

    // A STOP written after this start began is honored: the run is ended and
    // the file stays, so a later start refuses until it is removed.
    if (fs.existsSync(stopFilePath(packetDir))) {
      endStartedRun(child.pid, startToken);
      throw new RefusalError('a stop was requested while this start ran; the run was ended. Remove STOP before starting again');
    }

    let noteLine = null;
    try {
      noteLine = buildNoteLine(packetDir, record, scriptPath);
    } catch {
      // The run is live. The note line is secondary and never turns a live
      // start into a failure.
    }

    printResult({
      ok: true,
      pid: child.pid,
      startToken,
      packet: packetDir,
      lead,
      model,
      statusFile: statusJsonPath(packetDir),
      noteLine,
    });
    return 0;
  } finally {
    // The lock is released on every path. A started run is guarded by its
    // driver.json from here on.
    try {
      fs.unlinkSync(lockPath);
    } catch {
      // The lock file is already gone.
    }
  }
}

// ───────────────────────────────────────────────────────────────────
// 4. STATUS
// ───────────────────────────────────────────────────────────────────

function commandStatus(values) {
  const packetDir = path.resolve(values['--packet']);
  const status = computeDetachedStatus(packetDir);
  printResult(status);
  return 0;
}

// ───────────────────────────────────────────────────────────────────
// 5. STOP
// ───────────────────────────────────────────────────────────────────

// The stop asks the driver to end by a file first, because the driver ends
// its own child group on the way out. Only when the grace passes does the
// CLI signal the process group, and only when the identity still verifies,
// so a reused pid is never signalled. A recorded wake group that still runs
// after the driver is gone is ended after the same identity check.
async function commandStop(values) {
  const packetDir = path.resolve(values['--packet']);
  const graceSeconds = values['--grace-seconds'] === undefined
    ? DEFAULT_GRACE_SECONDS
    : Number(values['--grace-seconds']);

  if (!Number.isFinite(graceSeconds) || graceSeconds < 0) {
    throw new UsageError('--grace-seconds must be a non-negative number');
  }

  // A start creates the run folder and takes the lock before its first
  // read, so a folder that is missing means no start is in flight and no
  // run is recorded.
  if (!fs.existsSync(detachedDir(packetDir))) {
    printResult({ ok: true, state: 'none', message: 'no detached run is recorded' });
    return 0;
  }

  // Stop takes the start lock, so it serializes with a start in flight. It
  // waits up to the ready timeout for a live owner and then stops the run it
  // finds. When it cannot get the lock it writes STOP and exits 1 with the
  // reason, so a real driver ends by itself.
  let lock = null;
  let lockError = null;
  try {
    lock = await claimStartLockWait(packetDir, testEnvMs('LOCK_WAIT_MS', DRIVER_READY_TIMEOUT_MS));
  } catch (error) {
    lockError = error && error.message ? error.message : String(error);
  }
  if (lock === null || lock === 'unreadable') {
    try {
      fs.writeFileSync(stopFilePath(packetDir), new Date().toISOString() + '\n', 'utf8');
    } catch {
      // The folder went away.
    }
    let reason = lock === 'unreadable'
      ? 'the start lock at ' + startLockPath(packetDir) + ' cannot be read; STOP was written. Check that no start is running and remove the lock'
      : 'a live start holds the start lock; STOP was written so a real driver ends by itself. Remove STOP before starting again';
    if (lockError !== null) {
      reason = 'the start lock could not be taken (' + lockError
        + '); STOP was written so a real driver ends by itself. Remove STOP before starting again';
    }
    printResult({ ok: false, state: 'unknown', message: reason });
    return 1;
  }

  try {
    // The record that names the driver to act on: driver.json when it names
    // a process that may live, otherwise the claim, which names the driver
    // even while no record exists yet. A dead or reused record still names
    // the state to report when no claim lives.
    const driver = readActiveRecord(packetDir);
    if (driver === null) {
      printResult({ ok: true, state: 'none', message: 'no detached run is recorded' });
      return 0;
    }

    const identity = classifyRecordedProcess(driver);
    // The wake group is recorded in driver.json only, so it is read from
    // there even when the claim named the driver.
    const recordedRun = readDriver(packetDir);
    let wakeGroup = recordedRun !== null ? classifyRecordedGroup(recordedRun.wakeGroup) : null;

    // Nothing of the run may live: say so without writing STOP.
    if ((identity.state === 'dead' || identity.state === 'reused')
      && (wakeGroup === null || wakeGroup.state === 'gone' || wakeGroup.state === 'reused')) {
      printResult({ ok: true, state: identity.state, message: 'the run is not alive' });
      return 0;
    }

    // A driver that may live is asked by file first.
    fs.writeFileSync(stopFilePath(packetDir), new Date().toISOString() + '\n', 'utf8');

    let outcome = null;
    let message = null;

    if (identity.state === 'unverified') {
      // Fail closed: without a recorded token or a readable current one, or
      // with a pgid that is not the pid, stop signals nothing. STOP was
      // written above, so a real driver ends by itself.
      outcome = {
        ok: false,
        state: 'unverified',
        message: unverifiedStopMessage(packetDir, driver.pid),
      };
    }

    if (outcome === null && identity.state === 'alive') {
      const deadline = Date.now() + graceSeconds * 1000;
      while (Date.now() < deadline && processAlive(driver.pid)) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      if (processAlive(driver.pid)) {
        // The grace passed. Signal the group only when the identity still
        // verifies, so a pid the system handed to another process is never
        // hit. The record is read the same way as above, so a driver that
        // only the claim names is still verified before it is signalled.
        const freshDriver = readActiveRecord(packetDir) || driver;
        const fresh = classifyRecordedProcess(freshDriver);
        if (fresh.state === 'reused') {
          outcome = { ok: true, state: 'reused', message: 'the pid was reused; nothing was signalled' };
        } else if (fresh.state !== 'alive') {
          outcome = {
            ok: false,
            state: 'unverified',
            message: unverifiedStopMessage(packetDir, driver.pid),
          };
        } else {
          try {
            process.kill(-freshDriver.pgid, 'SIGTERM');
          } catch {
            // The group is already gone.
          }
          const termDeadline = Date.now() + 5000;
          while (Date.now() < termDeadline && processAlive(driver.pid)) {
            await new Promise((resolve) => setTimeout(resolve, 100));
          }
          if (processAlive(driver.pid)) {
            outcome = { ok: false, state: 'alive', message: 'the process group did not end after TERM' };
          } else {
            message = 'TERM ended the process group';
          }
        }
      } else {
        message = 'the driver saw STOP and ended';
      }
      if (outcome === null) {
        // The driver ended. It clears the wake group when the group is
        // confirmed empty, so the record is read again.
        const afterDriver = readDriver(packetDir);
        wakeGroup = afterDriver === null ? null : classifyRecordedGroup(afterDriver.wakeGroup);
      }
    }

    // A recorded wake group that still runs is ended after the same identity
    // check, when the driver is gone or has ended.
    if (outcome === null && wakeGroup !== null && wakeGroup.state === 'unverified') {
      outcome = {
        ok: false,
        state: 'unverified',
        message: 'the recorded wake group ' + wakeGroup.pgid
          + ' still runs but its leader cannot be verified; nothing was signalled',
      };
    }

    if (outcome === null && wakeGroup !== null && wakeGroup.state === 'running') {
      const recorded = readDriver(packetDir) || driver;
      const recordedGroup = recorded.wakeGroup || {};
      const recordedToken = typeof recordedGroup.startToken === 'string' ? recordedGroup.startToken : null;
      try {
        process.kill(-wakeGroup.pgid, 'SIGTERM');
      } catch {
        // The group is already gone.
      }
      const graceDeadline = Date.now() + WAKE_GROUP_GRACE_MS;
      let emptiedDuringWait = false;
      while (Date.now() < graceDeadline) {
        if (!groupExists(wakeGroup.pgid)) {
          emptiedDuringWait = true;
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      const existsNow = groupExists(wakeGroup.pgid);
      const leaderNow = existsNow ? processStartToken(wakeGroup.pgid) : null;
      if (!shouldSkipGroupKill({ emptiedDuringWait, groupExistsNow: existsNow, leaderTokenNow: leaderNow, recordedToken })) {
        try {
          process.kill(-wakeGroup.pgid, 'SIGKILL');
        } catch {
          // The group is already gone.
        }
        const killDeadline = Date.now() + 2000;
        while (Date.now() < killDeadline && groupExists(wakeGroup.pgid)) {
          await new Promise((resolve) => setTimeout(resolve, 100));
        }
      }
      if (groupExists(wakeGroup.pgid)) {
        outcome = { ok: false, state: 'alive', message: 'the wake group ' + wakeGroup.pgid + ' did not end after TERM and KILL' };
      } else {
        outcome = {
          ok: true,
          state: 'stopped',
          message: (message !== null ? message + '; ' : '') + 'the recorded wake group ended',
        };
      }
    }

    if (outcome === null) {
      outcome = {
        ok: true,
        state: message !== null ? 'stopped' : identity.state,
        message: message !== null ? message : 'the run is not alive',
      };
    }

    printResult(outcome);
    return outcome.ok ? 0 : 1;
  } finally {
    try {
      fs.unlinkSync(startLockPath(packetDir));
    } catch {
      // The lock file is already gone.
    }
  }
}

// ───────────────────────────────────────────────────────────────────
// 6. NOTE LINE
// ───────────────────────────────────────────────────────────────────

// Quote a path for the shell when it holds anything beyond letters, digits
// and ._/-, so the collect command can be pasted as it stands.
function shellQuote(value) {
  if (/^[A-Za-z0-9._\/-]+$/.test(value)) {
    return value;
  }
  return "'" + value.replace(/'/g, "'\\''") + "'";
}

// The note line is the way a next session finds the run. It carries no
// pipe, because a pipe separates entries in the handoff note. The script is
// named by its absolute path, so the collect command works from any folder.
function buildNoteLine(packetDir, driver, scriptPath) {
  const logPath = driverLogPath(packetDir);
  const token = typeof driver.startToken === 'string' ? driver.startToken : 'unknown';
  return 'pid ' + driver.pid
    + ' log ' + shellQuote(logPath)
    + ' collect node ' + shellQuote(scriptPath) + ' status --packet ' + shellQuote(path.resolve(packetDir))
    + ' (start ' + token + ').'
    + ' Alive: go on and read it at each check.'
    + ' Reused or dead: read status.json and the end of the log, start it again only when phase names no end';
}

function commandNoteLine(values) {
  const packetDir = path.resolve(values['--packet']);
  const driver = readDriver(packetDir);
  if (driver === null) {
    printError('no detached run is recorded for this packet');
    return 1;
  }
  let scriptPath;
  try {
    scriptPath = fs.realpathSync(path.join(__dirname, 'detached.cjs'));
  } catch (error) {
    printError('cannot name the script for the note line: ' + (error && error.message ? error.message : String(error)));
    return 1;
  }
  process.stdout.write(buildNoteLine(packetDir, driver, scriptPath) + '\n');
  return 0;
}

// ───────────────────────────────────────────────────────────────────
// 7. ENTRY
// ───────────────────────────────────────────────────────────────────

async function main(argv) {
  const command = argv[0];
  if (!['start', 'status', 'stop', 'note-line'].includes(command)) {
    printResult({ ok: false, errors: ['unknown subcommand. usage: start, status, stop or note-line --packet <dir>'] });
    return 2;
  }

  try {
    const values = parseArgs(command, argv.slice(1));
    if (command === 'start') return await commandStart(values);
    if (command === 'status') return commandStatus(values);
    if (command === 'stop') return await commandStop(values);
    return commandNoteLine(values);
  } catch (error) {
    if (error instanceof UsageError) {
      printResult({ ok: false, errors: [error.message] });
      return 2;
    }
    if (error instanceof RefusalError) {
      printResult({ ok: false, errors: [error.message] });
      return 1;
    }
    printResult({ ok: false, errors: ['unable to run detached ' + command + ': ' + (error && error.message ? error.message : String(error))] });
    return 1;
  }
}

module.exports = { main };

if (require.main === module) {
  main(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  }).catch((error) => {
    printError(error && error.message ? error.message : String(error));
    process.exitCode = 1;
  });
}
