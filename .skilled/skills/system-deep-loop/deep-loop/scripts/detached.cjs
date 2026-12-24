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
const crypto = require('node:crypto');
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
  findRepoRoot,
  processStartToken,
  ownerAlive,
  readDriver,
  computeDetachedStatus,
} = require('./detached-state.cjs');

const LOOP_CJS = path.join(__dirname, 'loop.cjs');
const DRIVER_CJS = path.join(__dirname, 'detached-driver.cjs');

const DEFAULT_MAX_HOURS = 48;
const DEFAULT_GRACE_SECONDS = 60;
const DRIVER_READY_TIMEOUT_MS = 10000;
const DRIVER_READY_POLL_MS = 50;

// The driver gets only these variables from the parent. A child inherits
// SKILLED_LOOP_*, CLAUDE_PID, the messaging socket and token and CLAUDECODE
// from the parent, so it starts with an allow list instead. Variables that
// start with DEEP_LOOP_DETACHED_TEST_ also pass, because they shorten the
// driver's waits for tests and carry no secret.
const PASS_THROUGH_ENV = ['HOME', 'USER', 'LOGNAME', 'PATH', 'SHELL', 'TMPDIR', 'LANG'];
const TEST_ENV_PREFIX = 'DEEP_LOOP_DETACHED_TEST_';

const VALID_LEADS = ['one', 'fresh'];
const VALID_LEAD_KINDS = ['claude-code'];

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

// ───────────────────────────────────────────────────────────────────
// 3a. START LOCK
// ───────────────────────────────────────────────────────────────────

function readStartLock(lockPath) {
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
  } catch {
    return null;
  }
  if (raw === null || typeof raw !== 'object') return null;
  if (!Number.isInteger(raw.pid) || raw.pid <= 0) return null;
  return {
    pid: raw.pid,
    startToken: typeof raw.startToken === 'string' ? raw.startToken : null,
  };
}

// Two starts at the same moment could both pass the alive check, so a start
// claims the packet with a file made with the exclusive flag. A later start
// takes the file over only when its owner is gone by the start-time rule. An
// owner that cannot be read is never confirmed gone, so the start refuses.
// Returns the lock path when this process holds it, or null when another
// start holds it.
function claimStartLock(packetDir) {
  const lockPath = startLockPath(packetDir);
  for (let attempt = 0; attempt < 10; attempt += 1) {
    let fd = null;
    try {
      fd = fs.openSync(lockPath, 'wx');
    } catch (error) {
      if (!error || error.code !== 'EEXIST') throw error;
      const owner = readStartLock(lockPath);
      if (owner === null || ownerAlive(owner.pid, owner.startToken)) {
        return null;
      }
      try {
        fs.unlinkSync(lockPath);
      } catch {
        // Another start took the file over first. Try the exclusive create again.
      }
      continue;
    }
    try {
      const token = processStartToken(process.pid);
      fs.writeSync(fd, JSON.stringify({ pid: process.pid, startToken: token }) + '\n');
    } finally {
      fs.closeSync(fd);
    }
    return lockPath;
  }
  return null;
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

  // Version one supports the lead claude-code only, because "one" needs a
  // conversation that can be resumed by id.
  const leadKind = 'claude-code';
  if (!VALID_LEAD_KINDS.includes(leadKind)) {
    throw new RefusalError('lead kind ' + leadKind + ' is not supported in this version');
  }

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

  // Refuse when a detached run for this packet is already alive or a stop
  // file already exists.
  const existing = computeDetachedStatus(packetDir);
  if (existing.state === 'alive') {
    throw new RefusalError('a detached run for this packet is already alive (pid ' + existing.pid + ')');
  }
  if (fs.existsSync(stopFilePath(packetDir))) {
    throw new RefusalError('STOP exists; remove it before starting again');
  }

  ensureDetachedDir(packetDir);

  // The lock serializes starts, because the checks above can both pass for
  // two starts at the same moment.
  const lockPath = claimStartLock(packetDir);
  if (lockPath === null) {
    throw new RefusalError('another start for this packet holds the start lock');
  }

  try {
    // Re-check under the lock, because another start may have finished a run
    // while this one waited for the lock.
    const claimed = computeDetachedStatus(packetDir);
    if (claimed.state === 'alive') {
      throw new RefusalError('a detached run for this packet is already alive (pid ' + claimed.pid + ')');
    }
    if (fs.existsSync(stopFilePath(packetDir))) {
      throw new RefusalError('STOP exists; remove it before starting again');
    }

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

    // The driver writes driver.json before start returns, so a caller that
    // reads the state right after a start never sees a gap.
    const driverPath = driverJsonPath(packetDir);
    const deadline = Date.now() + DRIVER_READY_TIMEOUT_MS;
    let driver = null;
    while (Date.now() < deadline) {
      driver = readDriver(packetDir);
      if (driver !== null && driver.pid === child.pid) break;
      await new Promise((resolve) => setTimeout(resolve, DRIVER_READY_POLL_MS));
    }
    if (driver === null || driver.pid !== child.pid) {
      try {
        process.kill(-child.pid, 'SIGTERM');
      } catch {
        // The driver already exited.
      }
      throw new RefusalError('driver did not write driver.json within ' + DRIVER_READY_TIMEOUT_MS + 'ms');
    }

    const statusFile = statusJsonPath(packetDir);
    const noteLine = buildNoteLine(packetDir, driver);

    printResult({
      ok: true,
      pid: driver.pid,
      startToken: driver.startToken,
      packet: packetDir,
      lead: driver.lead,
      model: driver.model,
      statusFile,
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
// CLI signal the process group, and only when the start time still matches,
// so a reused pid is never signalled.
async function commandStop(values) {
  const packetDir = path.resolve(values['--packet']);
  const graceSeconds = values['--grace-seconds'] === undefined
    ? DEFAULT_GRACE_SECONDS
    : Number(values['--grace-seconds']);

  if (!Number.isFinite(graceSeconds) || graceSeconds < 0) {
    throw new UsageError('--grace-seconds must be a non-negative number');
  }

  const driver = readDriver(packetDir);
  if (driver === null) {
    printResult({ ok: true, state: 'none', message: 'no detached run is recorded' });
    return 0;
  }

  const status = computeDetachedStatus(packetDir);
  if (status.state === 'dead' || status.state === 'reused' || status.state === 'none') {
    printResult({ ok: true, state: status.state, message: 'the run is not alive' });
    return 0;
  }

  // Ask by file first.
  const stopPath = stopFilePath(packetDir);
  fs.writeFileSync(stopPath, new Date().toISOString() + '\n', 'utf8');

  const deadline = Date.now() + graceSeconds * 1000;
  while (Date.now() < deadline) {
    if (!ownerAlive(driver.pid, driver.startToken)) {
      printResult({ ok: true, state: 'stopped', message: 'the driver saw STOP and ended' });
      return 0;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  // The grace passed. Signal the group only when the start time still
  // matches, so a pid the system handed to another process is never hit.
  const currentToken = processStartToken(driver.pid);
  const recordedToken = typeof driver.startToken === 'string' ? driver.startToken : null;
  if (recordedToken !== null && currentToken !== null && currentToken !== recordedToken) {
    printResult({ ok: true, state: 'reused', message: 'the pid was reused; nothing was signalled' });
    return 0;
  }

  try {
    process.kill(-driver.pgid, 'SIGTERM');
  } catch {
    // The group is already gone.
  }

  // Wait a short while for the group to exit after TERM.
  const termDeadline = Date.now() + 5000;
  while (Date.now() < termDeadline) {
    if (!ownerAlive(driver.pid, driver.startToken)) {
      printResult({ ok: true, state: 'stopped', message: 'TERM ended the process group' });
      return 0;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  printResult({ ok: false, state: 'alive', message: 'the process group did not end after TERM' });
  return 1;
}

// ───────────────────────────────────────────────────────────────────
// 6. NOTE LINE
// ───────────────────────────────────────────────────────────────────

// The note line is the way a next session finds the run. It carries no
// pipe, because a pipe separates entries in the handoff note. The script is
// named relative to the root of the repository that holds the packet, so the
// line works from any folder. A script outside that repository is named by
// its absolute path.
function buildNoteLine(packetDir, driver) {
  const logPath = driverLogPath(packetDir);
  const scriptPath = fs.realpathSync(path.join(__dirname, 'detached.cjs'));
  let scriptRef = scriptPath;
  const repoRoot = findRepoRoot(packetDir);
  if (repoRoot !== null) {
    let resolvedRoot = repoRoot;
    try {
      resolvedRoot = fs.realpathSync(repoRoot);
    } catch {
      // The root is named as git reported it.
    }
    const relative = path.relative(resolvedRoot, scriptPath);
    const outside = relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative);
    if (relative.length > 0 && !outside) {
      scriptRef = relative;
    }
  }
  const token = typeof driver.startToken === 'string' ? driver.startToken : 'unknown';
  return 'pid ' + driver.pid
    + ' log ' + logPath
    + ' collect node ' + scriptRef + ' status --packet ' + path.resolve(packetDir)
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
  process.stdout.write(buildNoteLine(packetDir, driver) + '\n');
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
