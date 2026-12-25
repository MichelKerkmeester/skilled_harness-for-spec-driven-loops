// ───────────────────────────────────────────────────────────────────
// MODULE: Detached run state shared by the CLI, the driver and loop.cjs
// ───────────────────────────────────────────────────────────────────
//
// A detached run keeps its records under <packet>/.detached/. A pid alone
// does not prove identity, because the operating system hands a dead
// process's pid to a later one. Every liveness read therefore compares the
// start time of the process under the recorded pid with the start time the
// run recorded, by the same rule the loop lock uses. The reads live here so
// the CLI, the driver and the loop status block never carry a second copy.

'use strict';

const childProcess = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

// ───────────────────────────────────────────────────────────────────
// 1. PATHS
// ───────────────────────────────────────────────────────────────────

const DETACHED_DIRNAME = '.detached';

function detachedDir(packetDir) {
  return path.join(path.resolve(packetDir), DETACHED_DIRNAME);
}

function driverJsonPath(packetDir) {
  return path.join(detachedDir(packetDir), 'driver.json');
}

function statusJsonPath(packetDir) {
  return path.join(detachedDir(packetDir), 'status.json');
}

function heartbeatPath(packetDir) {
  return path.join(detachedDir(packetDir), 'heartbeat');
}

function stopFilePath(packetDir) {
  return path.join(detachedDir(packetDir), 'STOP');
}

function driverLogPath(packetDir) {
  return path.join(detachedDir(packetDir), 'driver.log');
}

function wakesDir(packetDir) {
  return path.join(detachedDir(packetDir), 'wakes');
}

function startLockPath(packetDir) {
  return path.join(detachedDir(packetDir), 'start.lock');
}

function driverClaimPath(packetDir) {
  return path.join(detachedDir(packetDir), 'driver.claim');
}

// The root of the repository that holds the packet. A child starts there so
// the hooks and rules of the project are found. Null when the packet is not
// inside a repository.
function findRepoRoot(packetDir) {
  try {
    const result = childProcess.spawnSync('git', ['rev-parse', '--show-toplevel'], {
      cwd: path.resolve(packetDir),
      encoding: 'utf8',
      timeout: 10000,
    });
    if (result.error || result.status !== 0) {
      return null;
    }
    const root = result.stdout.trim();
    return root.length > 0 ? root : null;
  } catch {
    return null;
  }
}

// ───────────────────────────────────────────────────────────────────
// 2. PROCESS IDENTITY
// ───────────────────────────────────────────────────────────────────

// The fixed locale and time zone make the same process give the same token
// whatever environment the caller runs in, because a token that differed for
// a live owner would let a second run start.
function processStartToken(pid) {
  if (!Number.isInteger(pid) || pid <= 0) {
    return null;
  }
  const result = childProcess.spawnSync('ps', ['-o', 'lstart=', '-p', String(pid)], {
    encoding: 'utf8',
    timeout: 5000,
    env: { PATH: '/bin:/usr/bin', LC_ALL: 'C', TZ: 'UTC' },
  });
  if (result.error || result.status !== 0) {
    return null;
  }
  const token = result.stdout.replace(/\s+/g, ' ').trim();
  return token.length > 0 ? token : null;
}

function processAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) {
    return false;
  }
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error) {
      if (error.code === 'ESRCH') return false;
      if (error.code === 'EPERM') return true;
    }
    return true;
  }
}

// A group id names a process group. This read is existence only. A group
// that exists cannot have been handed to another process, because the
// operating system reuses a group id only once the group is empty.
function groupExists(pgid) {
  if (!Number.isInteger(pgid) || pgid <= 0) {
    return false;
  }
  try {
    process.kill(-pgid, 0);
    return true;
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error) {
      if (error.code === 'ESRCH') return false;
      if (error.code === 'EPERM') return true;
    }
    return true;
  }
}

// The start token of a process that was just spawned, retried for a short
// while, because the process table can lag the spawn by a few milliseconds.
function processStartTokenRetry(pid, attempts = 5, delayMs = 20) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const token = processStartToken(pid);
    if (token !== null) {
      return token;
    }
    if (attempt + 1 < attempts) {
      const wait = new Int32Array(new SharedArrayBuffer(4));
      Atomics.wait(wait, 0, 0, delayMs);
    }
  }
  return null;
}

// The state of the process a record names. "alive" only when the recorded
// token is present, the current token is readable, they match and the pgid
// is a positive integer equal to the pid. "reused" when both tokens are
// readable and differ. "unverified" when the pid lives but the identity
// cannot be proven, so nothing may be signalled. "dead" when the pid is gone.
function classifyRecordedProcess(record) {
  const pid = record.pid;
  if (!processAlive(pid)) {
    return { state: 'dead', pid };
  }
  const recordedToken = typeof record.startToken === 'string' ? record.startToken : null;
  const currentToken = processStartToken(pid);
  if (recordedToken !== null && currentToken !== null && currentToken !== recordedToken) {
    return { state: 'reused', pid };
  }
  const pgidOk = Number.isInteger(record.pgid) && record.pgid > 0 && record.pgid === pid;
  if (recordedToken === null || currentToken === null || !pgidOk) {
    return { state: 'unverified', pid };
  }
  return { state: 'alive', pid };
}

// The state of a recorded wake group. "running" when the group exists and
// the leader's token matches the recorded one. "gone" when no group with
// that id exists. "reused" when the leader lives with another start time.
// "unverified" when the group exists but the leader's token cannot be read
// or no token was recorded, which is the case when the leader is gone and
// members still run.
function classifyRecordedGroup(group) {
  if (group === null || typeof group !== 'object') {
    return null;
  }
  const pgid = group.pgid;
  if (!Number.isInteger(pgid) || pgid <= 0) {
    return null;
  }
  if (!groupExists(pgid)) {
    return { pgid, state: 'gone' };
  }
  const recordedToken = typeof group.startToken === 'string' ? group.startToken : null;
  const leaderToken = processStartToken(pgid);
  if (recordedToken !== null && leaderToken !== null && leaderToken !== recordedToken) {
    return { pgid, state: 'reused' };
  }
  if (recordedToken === null || leaderToken === null) {
    return { pgid, state: 'unverified' };
  }
  return { pgid, state: 'running' };
}

// The KILL that ends a group escalation is skipped when the group read empty
// during the grace wait, when it is gone now, or when the leader's start
// token reads differently from the recorded one, because the id was reused.
// A leader token that cannot be read does not skip the KILL: a group id
// cannot be reused while the group exists, so a group that was never seen
// empty still holds the processes this run started.
function shouldSkipGroupKill(options) {
  if (options.emptiedDuringWait) {
    return true;
  }
  if (!options.groupExistsNow) {
    return true;
  }
  if (options.leaderTokenNow !== null && options.recordedToken !== null
    && options.leaderTokenNow !== options.recordedToken) {
    return true;
  }
  return false;
}

// ───────────────────────────────────────────────────────────────────
// 3. LOCKS AND THE DRIVER CLAIM
// ───────────────────────────────────────────────────────────────────

// A lock file names its owner by pid and start token. One shape and one
// claim code serve the start lock and the driver claim, so the CLI, the
// driver and a second start all serialize on the same kind of file.
function readLockFile(lockPath) {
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

// An owner is confirmed gone only when the pid is dead or its start time
// reads differently. An owner that cannot be read is never confirmed gone,
// so a claim refuses rather than taking the packet over.
function lockOwnerGone(owner) {
  if (!processAlive(owner.pid)) {
    return true;
  }
  if (typeof owner.startToken !== 'string' || owner.startToken.length === 0) {
    return false;
  }
  const current = processStartToken(owner.pid);
  if (current === null) {
    return false;
  }
  return current !== owner.startToken;
}

// The start token of this process, read once. A lock file without a token
// could never be confirmed as a leftover once its pid went to another
// process, and would then block every later claim. So a process that cannot
// read its own start time claims nothing.
let ownStartToken = null;
function readOwnStartToken() {
  if (ownStartToken === null) {
    ownStartToken = processStartTokenRetry(process.pid);
  }
  if (ownStartToken === null) {
    throw new Error('the start time of this process cannot be read with ps, so no lock was taken; try again');
  }
  return ownStartToken;
}

// One claim attempt. The content is written to a temp file and linked into
// place, so the file is complete the moment it exists and the create is
// exclusive. Returns 'acquired', 'live', 'unreadable' or 'retry'.
function tryClaimLock(lockPath, attempt) {
  const tempPath = lockPath + '.tmp.' + process.pid + '.' + Date.now() + '.' + attempt;
  let linked = false;
  try {
    const token = readOwnStartToken();
    fs.writeFileSync(tempPath, JSON.stringify({ pid: process.pid, startToken: token }) + '\n', { encoding: 'utf8', flag: 'wx' });
    try {
      fs.linkSync(tempPath, lockPath);
      linked = true;
    } catch (error) {
      if (!error || error.code !== 'EEXIST') {
        throw error;
      }
      const owner = readLockFile(lockPath);
      if (owner === null) {
        // The file went away between the create and the read: retry. A file
        // that is still there but unreadable is never confirmed gone.
        return fs.existsSync(lockPath) ? 'unreadable' : 'retry';
      }
      if (!lockOwnerGone(owner)) {
        return 'live';
      }
      try {
        fs.unlinkSync(lockPath);
      } catch {
        // Another taker took the file over first.
      }
      return 'retry';
    }
  } finally {
    try {
      fs.unlinkSync(tempPath);
    } catch {
      // The temp file is already gone.
    }
  }
  return linked ? 'acquired' : 'retry';
}

// Claims a lock file, taking over a dead or reused owner in a way that lets
// only one of two takers win. Returns the lock path when this process holds
// it, null when a live or unverifiable owner holds it, or 'unreadable' when
// the file exists but its owner cannot be read.
function claimLock(lockPath) {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const result = tryClaimLock(lockPath, attempt);
    if (result === 'acquired') {
      return lockPath;
    }
    if (result === 'live') {
      return null;
    }
    if (result === 'unreadable') {
      return 'unreadable';
    }
  }
  return null;
}

// The wait variant of the claim: wait up to timeoutMs for a live owner to
// release the lock, then take it. Returns the lock path, null when the wait
// ran out, or 'unreadable' when the owner cannot be read.
async function claimLockWait(lockPath, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  const attempts = Math.ceil(timeoutMs / 50) + 20;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const result = tryClaimLock(lockPath, attempt);
    if (result === 'acquired') {
      return lockPath;
    }
    if (result === 'unreadable') {
      return 'unreadable';
    }
    if (Date.now() >= deadline) {
      return null;
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  return null;
}

// The file a person removes by hand when a record names a process that
// cannot be verified. The claim is named when it holds that pid.
function unverifiedRecordHint(packetDir, pid) {
  const claim = readClaim(packetDir);
  const driver = readDriver(packetDir);
  const files = [];
  if (driver !== null && driver.pid === pid) files.push(driverJsonPath(packetDir));
  if (claim !== null && claim.pid === pid) files.push(driverClaimPath(packetDir));
  if (files.length === 0) return '';
  return 'If you are sure no run is alive, remove ' + files.join(' and ');
}

function readClaim(packetDir) {
  return readLockFile(driverClaimPath(packetDir));
}

// The claim as a record shaped like driver.json, when it names a process
// that may live. The driver leads its own process group, so the pgid is the
// pid. A claim whose owner is dead or reused is a leftover and names
// nothing. An unverifiable owner counts as alive, so nothing is signalled
// blindly and a start refuses while it lives.
function claimRecord(packetDir) {
  const claim = readClaim(packetDir);
  if (claim === null) {
    return null;
  }
  const record = { pid: claim.pid, pgid: claim.pid, startToken: claim.startToken };
  const verdict = classifyRecordedProcess(record);
  if (verdict.state === 'alive' || verdict.state === 'unverified') {
    return record;
  }
  return null;
}

// The record that names the driver a caller may act on: driver.json when it
// names a process that may live, otherwise the claim, which names the driver
// from its first action even while no record exists yet. A driver.json that
// names a dead or reused process is returned last, so a caller can still
// report the state it names. Null when nothing is recorded.
function readActiveRecord(packetDir) {
  const driver = readDriver(packetDir);
  if (driver !== null) {
    const identity = classifyRecordedProcess(driver);
    if (identity.state === 'alive' || identity.state === 'unverified') {
      return driver;
    }
  }
  const claim = claimRecord(packetDir);
  if (claim !== null) {
    return claim;
  }
  return driver;
}

// ───────────────────────────────────────────────────────────────────
// 4. RECORD READS
// ───────────────────────────────────────────────────────────────────

function readJsonFile(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

function readDriver(packetDir) {
  const raw = readJsonFile(driverJsonPath(packetDir));
  if (raw === null || typeof raw !== 'object') return null;
  if (!Number.isInteger(raw.pid) || raw.pid <= 0) return null;
  return raw;
}

function readStatus(packetDir) {
  const raw = readJsonFile(statusJsonPath(packetDir));
  if (raw === null || typeof raw !== 'object') return null;
  return raw;
}

function readHeartbeat(packetDir) {
  try {
    const text = fs.readFileSync(heartbeatPath(packetDir), 'utf8').trim();
    const ms = Date.parse(text);
    return Number.isFinite(ms) ? ms : null;
  } catch {
    return null;
  }
}

// ───────────────────────────────────────────────────────────────────
// 5. STATUS COMPUTATION
// ───────────────────────────────────────────────────────────────────

// The state names what a caller may do. "alive" means the recorded process
// still leads the run and its identity is proven. "dead" means it is gone.
// "reused" means the pid now belongs to a process that started at another
// time, so signalling it would hit an unrelated process. "unverified" means
// the pid lives but the identity cannot be proven, so nothing may be
// signalled and a start refuses while it lives. "none" means no run was ever
// recorded. The wake group names a recorded wake that may still run after
// the driver is gone.
function computeDetachedStatus(packetDir) {
  const driver = readDriver(packetDir);
  const claim = claimRecord(packetDir);
  if (driver === null && claim === null) {
    return { state: 'none' };
  }

  // The identity comes from driver.json when it names a process that may
  // live, and otherwise from the claim, which names the driver from its
  // first action even while no record exists yet. The run fields are
  // reported only when driver.json names the same process, so a stale
  // record never describes the driver the claim names. The wake group is
  // recorded in driver.json only.
  let identity = null;
  let pid = null;
  if (driver !== null) {
    identity = classifyRecordedProcess(driver);
    pid = driver.pid;
  }
  if (claim !== null && (identity === null || (identity.state !== 'alive' && identity.state !== 'unverified'))) {
    identity = classifyRecordedProcess(claim);
    pid = claim.pid;
  }
  const recordMatches = driver !== null && driver.pid === pid;
  const wakeGroup = driver !== null ? classifyRecordedGroup(driver.wakeGroup) : null;

  const status = readStatus(packetDir) || {};
  const heartbeatMs = readHeartbeat(packetDir);
  const heartbeatAgeSeconds = heartbeatMs === null
    ? null
    : Math.max(0, Math.round((Date.now() - heartbeatMs) / 1000));

  return {
    state: identity.state,
    pid,
    phase: recordMatches && typeof status.phase === 'string' ? status.phase : null,
    wake: recordMatches && Number.isInteger(status.wake) ? status.wake : null,
    heartbeatAgeSeconds: recordMatches ? heartbeatAgeSeconds : null,
    loopStop: recordMatches && typeof status.loopStop === 'string' ? status.loopStop : null,
    reason: recordMatches && typeof status.reason === 'string' ? status.reason : null,
    startedAt: recordMatches && typeof driver.startedAt === 'string' ? driver.startedAt : null,
    lead: recordMatches && typeof driver.lead === 'string' ? driver.lead : null,
    model: recordMatches && typeof driver.model === 'string' ? driver.model : null,
    session: recordMatches && typeof driver.session === 'string' ? driver.session : null,
    wakeGroup,
  };
}

// ───────────────────────────────────────────────────────────────────
// 6. ATOMIC WRITE
// ───────────────────────────────────────────────────────────────────

// A status reader must never see a half-written file, because a torn read
// would report a phase no writer ever named. The write goes to a temp file
// and renames over the target.
function writeJsonAtomic(filePath, data) {
  const tempPath = `${filePath}.tmp.${process.pid}.${Date.now()}`;
  try {
    fs.writeFileSync(tempPath, JSON.stringify(data, null, 2) + '\n', { encoding: 'utf8', flag: 'wx' });
    fs.renameSync(tempPath, filePath);
  } catch (error) {
    try {
      fs.rmSync(tempPath, { force: true });
    } catch {
      // The temp file is already gone.
    }
    throw error;
  }
}

// ───────────────────────────────────────────────────────────────────
// 7. EXPORTS
// ───────────────────────────────────────────────────────────────────

module.exports = {
  DETACHED_DIRNAME,
  detachedDir,
  driverJsonPath,
  statusJsonPath,
  heartbeatPath,
  stopFilePath,
  driverLogPath,
  wakesDir,
  startLockPath,
  driverClaimPath,
  findRepoRoot,
  processStartToken,
  processStartTokenRetry,
  processAlive,
  groupExists,
  classifyRecordedProcess,
  classifyRecordedGroup,
  shouldSkipGroupKill,
  readLockFile,
  lockOwnerGone,
  tryClaimLock,
  claimLock,
  claimLockWait,
  readClaim,
  unverifiedRecordHint,
  claimRecord,
  readActiveRecord,
  readDriver,
  readStatus,
  readHeartbeat,
  computeDetachedStatus,
  writeJsonAtomic,
};
