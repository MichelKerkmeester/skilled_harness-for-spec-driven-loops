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

// A record with no start token keeps the pid rule. A token that cannot be
// read never reads a live owner as gone.
function ownerAlive(pid, startToken) {
  if (!processAlive(pid)) {
    return false;
  }
  if (!startToken) {
    return true;
  }
  const current = processStartToken(pid);
  if (current === null) {
    return true;
  }
  return current === startToken;
}

// ───────────────────────────────────────────────────────────────────
// 3. RECORD READS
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
// 4. STATUS COMPUTATION
// ───────────────────────────────────────────────────────────────────

// The state names what a caller may do. "alive" means the recorded process
// still leads the run. "dead" means it is gone. "reused" means the pid now
// belongs to a process that started at another time, so signalling it would
// hit an unrelated process. "none" means no run was ever recorded.
function computeDetachedStatus(packetDir) {
  const driver = readDriver(packetDir);
  if (driver === null) {
    return { state: 'none' };
  }

  const status = readStatus(packetDir) || {};
  const pid = driver.pid;
  const startToken = typeof driver.startToken === 'string' ? driver.startToken : null;
  const alive = processAlive(pid);
  const currentToken = alive ? processStartToken(pid) : null;
  const identityMatches = alive && (startToken === null || currentToken === null || currentToken === startToken);

  let state;
  if (!alive) {
    state = 'dead';
  } else if (!identityMatches) {
    state = 'reused';
  } else {
    state = 'alive';
  }

  const heartbeatMs = readHeartbeat(packetDir);
  const heartbeatAgeSeconds = heartbeatMs === null
    ? null
    : Math.max(0, Math.round((Date.now() - heartbeatMs) / 1000));

  return {
    state,
    pid,
    phase: typeof status.phase === 'string' ? status.phase : null,
    wake: Number.isInteger(status.wake) ? status.wake : null,
    heartbeatAgeSeconds,
    loopStop: typeof status.loopStop === 'string' ? status.loopStop : null,
    reason: typeof status.reason === 'string' ? status.reason : null,
    startedAt: typeof driver.startedAt === 'string' ? driver.startedAt : null,
    lead: typeof driver.lead === 'string' ? driver.lead : null,
    model: typeof driver.model === 'string' ? driver.model : null,
    session: typeof driver.session === 'string' ? driver.session : null,
  };
}

// ───────────────────────────────────────────────────────────────────
// 5. ATOMIC WRITE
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
// 6. EXPORTS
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
  findRepoRoot,
  processStartToken,
  processAlive,
  ownerAlive,
  readDriver,
  readStatus,
  readHeartbeat,
  computeDetachedStatus,
  writeJsonAtomic,
};
