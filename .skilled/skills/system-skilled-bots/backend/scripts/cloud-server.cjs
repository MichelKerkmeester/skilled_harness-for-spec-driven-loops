#!/usr/bin/env node
'use strict';
// ───────────────────────────────────────────────────────────────────
// MODULE: Cloud Server
// ───────────────────────────────────────────────────────────────────
//
// The program that runs inside the agents container and holds every call
// of `claude` and git there. The Mac sends this text with each call, so
// the image needs no rebuild when it changes, and standard input stays
// free for the task, the message or a package. Words on the command line
// are only ever safe segments or plain numbers, because a task or a name
// with a space or a quote could otherwise become a shell instruction.
// Text that arrives here is checked before use, and every line that
// leaves carries no control signs, because a session can print anything.
//
// One verb runs per call and answers with one JSON line, except the
// fetch package verb, whose standard output is the bundle itself. A
// refused call exits 2 and a failed call exits 1. A start writes a
// starting record before it makes the job folder, and a failed start
// removes what it made unless the session it started cannot be proven
// stopped, in which case the folder and record stay as a failed job.
//
// The agents root and the home folder are fixed in the container. A
// test sets them through environment variables, because a local run has
// neither folder and must still prove the same paths.
//
// Usage: node -e '<this text>' <verb> [args], or node cloud-server.cjs
// <verb> [args] for a local run. Exit 0 done, 1 failed, 2 refused.

const { execFile, spawn, spawnSync } = require('node:child_process');
const { createHash, randomBytes } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const AGENTS_ROOT = process.env.SKILLED_BOTS_CLOUD_AGENTS_ROOT || '/srv/agents';
const SERVER_HOME = process.env.SKILLED_BOTS_CLOUD_HOME || process.env.HOME || '/home/bots';
const SAFE_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const JOB_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
const PROJECT_PATTERN = /^[a-z0-9][a-z0-9._-]*$/;
const SHA_PATTERN = /^([0-9a-f]{40}|[0-9a-f]{64})$/;
const NUMBER_PATTERN = /^[0-9]+$/;
const LARGE_TASK_BYTES = 100 * 1024;
const GIT_TIMEOUT_MS = 600_000;
const CHECKOUT_TIMEOUT_MS = 600_000;
const TRANSFER_TIMEOUT_MS = 3_600_000;
const STATUS_READERS = 4;
const SESSION_LOOKUP_MS = 10_000;
const SESSION_POLL_MS = 200;
const CLAUDE_TIMEOUT_MS = 30_000;
const AUTH_TIMEOUT_MS = 15_000;
const OUTPUT_CAP_BYTES = 1024 * 1024;
// A project that tracks one of these files gets it run in each new copy, before the session.
// The first one found counts, so a file in the root wins over one in a copied Skilled tree.
const SETUP_FILES = ['.bots-cloud-setup.sh', '.skilled/.bots/cloud-setup.sh'];
// Names the ignored files of a project that a removal need not mention, in the form of a .gitignore.
const THROWAWAY_FILES = ['.bots-cloud-throwaway', '.skilled/.bots/cloud-throwaway'];
const SETUP_LIMIT_MS = 600_000;
const askedSetupMs = Number(process.env.SKILLED_BOTS_CLOUD_SETUP_TIMEOUT_MS);
const SETUP_TIMEOUT_MS = askedSetupMs > 0 ? Math.min(askedSetupMs, SETUP_LIMIT_MS) : SETUP_LIMIT_MS;
const SETUP_TAIL_LINES = 12;
const APPEND_PROMPT = 'Commit your finished work on the current branch. Do not push. There is no remote. End with a report.';
// Content hashing stops at this many files in one ignored folder. Past
// it the fingerprint uses path, size and change time, because hashing a
// whole rebuilt tree file by file would hold the removal open too long.
const IGNORED_WALK_LIMIT = 1000;
const TRUST_LOCK_WAIT_MS = 30_000;
const JOB_LOCK_WAIT_MS = 15_000;
// The check of a stored package holds this lock for as long as a checkout
// may take, and a start of another commit has to outwait it.
const PROJECT_LOCK_WAIT_MS = CHECKOUT_TIMEOUT_MS + 60_000;
const LOCK_POLL_MS = 50;
// Well below the idle limit of the Mac, which ends a silent connection.
const WAIT_BEAT_MS = 30_000;
const CONVERSATION_TAIL_BYTES = 256 * 1024;
const SETTINGS_JSON = '{"worktree":{"bgIsolation":"none"}}';
// The app switch process is started by the container start script. This
// program only reads the switch file and the log it writes.
const APP_ON_FILE = 'app-on';
const APP_LOG_FILE = 'app.log';
const APP_PID_FILE = 'app.pid';

const VERBS = new Set([
  'app', 'check', 'fetchinfo', 'fetchpack', 'listdata', 'pack', 'packbase',
  'remove', 'removeinfo', 'session', 'showdata', 'start', 'stop', 'tell',
]);

class Refusal extends Error {
  constructor(message, code = 2) {
    super(message);
    this.code = code;
  }
}

function fail(message) {
  throw new Refusal(message, 1);
}

/** A refusal for words that arrived wrong, as distinct from a failed operation. */
function refuse(message) {
  throw new Refusal(message, 2);
}

function isSafeSegment(value) {
  return typeof value === 'string' && SAFE_SEGMENT.test(value) && !value.includes('..');
}

function requireJob(value) {
  if (typeof value !== 'string' || !JOB_PATTERN.test(value) || value.length > 64 || value.includes('..')) {
    refuse('that job name is not valid. Use lowercase letters, digits and hyphens.');
  }
  return value;
}

function requireProject(value) {
  if (typeof value !== 'string' || !PROJECT_PATTERN.test(value) || value.includes('..')) {
    refuse('that project name is not valid.');
  }
  return value;
}

function requireSha(value, label) {
  if (typeof value !== 'string' || !SHA_PATTERN.test(value)) refuse(`${label} is not a commit id.`);
  return value;
}

function requireCount(value, label) {
  if (typeof value !== 'string' || !NUMBER_PATTERN.test(value)) refuse(`${label} is not a plain number.`);
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < 0) refuse(`${label} is not a plain number.`);
  return number;
}

/** Removes escape sequences and control signs, because printed text must never steer a terminal. */
function stripControls(text) {
  return String(text ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '')
    .replace(/[\x00-\x08\x0b-\x1f\x7f]/g, '');
}

function oneLine(text) {
  const line = stripControls(text).split('\n').map((part) => part.trim()).find(Boolean);
  return line || '';
}

/** The last lines of a text, with control signs removed and empty lines dropped. */
function cleanLines(text, limit) {
  return stripControls(text).split('\n').map((line) => line.trim()).filter(Boolean).slice(-limit);
}

function jobsDir() { return path.join(AGENTS_ROOT, 'jobs'); }
function recordsDir() { return path.join(AGENTS_ROOT, 'records'); }
function reposDir() { return path.join(AGENTS_ROOT, 'repos'); }
function jobFolder(job) { return path.join(jobsDir(), job); }
function recordPath(job) { return path.join(recordsDir(), `${job}.json`); }
function barePath(project) { return path.join(reposDir(), `${project}.git`); }
function jobTaskPath(job) { return path.join(recordsDir(), `${job}.task.txt`); }
function jobMessagePath(job) { return path.join(recordsDir(), `${job}.message.txt`); }
function jobSetupLogPath(job) { return path.join(recordsDir(), `${job}.setup.txt`); }
function jobSetupMadePath(job) { return path.join(recordsDir(), `${job}.setup-made.txt`); }

/** Removes the files that stand beside a job record. */
function removeJobFiles(job) {
  for (const file of [jobTaskPath(job), jobMessagePath(job), jobSetupLogPath(job), jobSetupMadePath(job)]) {
    try { fs.rmSync(file, { force: true }); } catch { /* A leftover file names no copy. */ }
  }
}

/**
 * The one job folder a name may mean. The folder must sit directly under
 * the jobs folder and must not be a link, because a link could point the
 * removal at a folder outside the jobs.
 */
function checkedJobFolder(job) {
  requireJob(job);
  const folder = jobFolder(job);
  let info;
  try {
    info = fs.lstatSync(folder);
  } catch {
    return folder;
  }
  if (info.isSymbolicLink() || !info.isDirectory()) fail('that job folder is not a plain folder. Nothing was removed.');
  let jobsReal;
  let folderReal;
  try {
    jobsReal = fs.realpathSync(jobsDir());
    folderReal = fs.realpathSync(folder);
  } catch {
    fail('that job folder cannot be checked. Nothing was removed.');
  }
  if (path.dirname(folderReal) !== jobsReal || path.basename(folderReal) !== job) {
    fail('that job folder is not exactly one job folder. Nothing was removed.');
  }
  return folder;
}

function run(file, args, options = {}) {
  const out = { status: null, stdout: '', stderr: '', error: null };
  let child;
  try {
    child = spawnSync(file, args, {
      cwd: options.cwd,
      env: options.env || process.env,
      input: options.input,
      encoding: options.buffer ? null : 'utf8',
      timeout: options.timeout || GIT_TIMEOUT_MS,
      killSignal: 'SIGKILL',
      maxBuffer: options.maxBuffer || OUTPUT_CAP_BYTES * 4,
    });
  } catch (error) {
    return { ...out, error: error.message };
  }
  out.status = child.error ? null : child.status;
  out.error = child.error ? child.error.message : null;
  out.stdout = options.buffer ? (Buffer.isBuffer(child.stdout) ? child.stdout : Buffer.alloc(0)) : (typeof child.stdout === 'string' ? child.stdout : '');
  out.stderr = child.stderr ? child.stderr.toString('utf8') : '';
  return out;
}

function git(cwd, args, options = {}) {
  return run('git', ['-C', cwd, '-c', 'core.fsmonitor=false', ...args], {
    ...options,
    env: { ...process.env, GIT_CONFIG_NOSYSTEM: '1' },
  });
}

function gitOk(cwd, args, label, options = {}) {
  const result = git(cwd, args, options);
  if (result.status !== 0) fail(`${label} failed. ${oneLine(result.stderr) || oneLine(result.stdout)}`);
  return result;
}

function sleepSync(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function runClaude(args, timeout = CLAUDE_TIMEOUT_MS, cwd) {
  return run('claude', args, { timeout, cwd, maxBuffer: OUTPUT_CAP_BYTES });
}

/**
 * Stops or removes one session by its id. Claude Code ends its
 * background service when no session runs. After a container restart
 * both calls were then seen to be refused on every try until the
 * service ran again, so it runs here for this one call. Ending
 * it leaves live sessions alone, and one that runs already makes ours
 * exit by itself. A session the list no longer knows is reported as
 * gone, because a cut removal can leave a job without its entry.
 */
function changeSession(verb, ref) {
  let service = null;
  const deadline = Date.now() + SESSION_LOOKUP_MS;
  try {
    for (;;) {
      const result = runClaude([verb, ref], AUTH_TIMEOUT_MS);
      const text = oneLine(result.stderr) || oneLine(result.stdout);
      if (result.status === 0) return { ok: true, gone: false, text };
      if (/No session matching/i.test(text)) return { ok: false, gone: true, text };
      if (!/background service/i.test(text) || Date.now() >= deadline) return { ok: false, gone: false, text };
      if (service === null) {
        service = spawn('claude', ['daemon', 'run'], { stdio: 'ignore' });
        service.on('error', () => { /* The next try reports the failure. */ });
      }
      sleepSync(SESSION_POLL_MS);
    }
  } finally {
    if (service !== null) {
      service.kill('SIGTERM');
      service.unref();
    }
  }
}

function readStdinAll() {
  return fs.readFileSync(0);
}

function freeBytesAt(folder) {
  let dir = folder;
  for (;;) {
    try {
      const info = fs.statfsSync(dir);
      return info.bavail * info.bsize;
    } catch {
      const parent = path.dirname(dir);
      if (parent === dir) return null;
      dir = parent;
    }
  }
}

/**
 * When the container started, from the start time of its first process.
 * The host uptime would miss a container restart on a long running host.
 */
function containerStartedAt() {
  try {
    const stat = fs.readFileSync('/proc/1/stat', 'utf8');
    const close = stat.lastIndexOf(')');
    if (close < 0) return null;
    const fields = stat.slice(close + 2).split(/\s+/).filter(Boolean);
    // Field 3 sits at index 0 here, so field 22 starts at index 19. The
    // unit is clock ticks at 100 per second on Linux.
    const ticks = Number(fields[19]);
    if (!Number.isFinite(ticks) || ticks < 0) return null;
    let bootSeconds = null;
    for (const line of fs.readFileSync('/proc/stat', 'utf8').split('\n')) {
      if (line.startsWith('btime ')) {
        const value = Number(line.slice(6).trim());
        if (Number.isFinite(value) && value >= 0) bootSeconds = value;
      }
    }
    if (bootSeconds === null) return null;
    return new Date((bootSeconds + ticks / 100) * 1000).toISOString();
  } catch {
    // A local run outside a container has no process table to read.
    return null;
  }
}

function claudeTrustFile() {
  return path.join(SERVER_HOME, '.claude.json');
}

function readTrust() {
  const file = claudeTrustFile();
  if (!fs.existsSync(file)) return { projects: {} };
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    fail('the Claude settings file on the server cannot be read.');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) fail('the Claude settings file on the server cannot be read.');
  if (!parsed.projects || typeof parsed.projects !== 'object' || Array.isArray(parsed.projects)) parsed.projects = {};
  return parsed;
}

function writeTrust(parsed) {
  const file = claudeTrustFile();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temp = `${file}.tmp-${process.pid}-${randomBytes(6).toString('hex')}`;
  fs.writeFileSync(temp, `${JSON.stringify(parsed)}\n`, { mode: 0o600 });
  fs.renameSync(temp, file);
}

/**
 * Runs one trust change under the lock folder Claude Code itself
 * takes beside its settings file, so our write and its write never
 * cross. Claude Code writes no holder in this folder, so only its age
 * can retire it. Ten seconds is the stale bound used here when no
 * shorter documented bound is available, and the wait matches it.
 * Our own calls queue on a lock of their own first, so two of them
 * never judge the same old folder and move a fresh one away.
 */
function withTrustLock(action) {
  return withLock(path.join(AGENTS_ROOT, 'trust.lock'), {
    deadlineMs: TRUST_LOCK_WAIT_MS,
    makeError: () => new Refusal('the Claude settings file stayed locked. Nothing was changed.', 1),
  }, () => withClaudeSettingsLock(action));
}

function withClaudeSettingsLock(action) {
  const lock = path.join(SERVER_HOME, '.claude.json.lock');
  fs.mkdirSync(SERVER_HOME, { recursive: true });
  const deadline = Date.now() + 10_000;
  for (;;) {
    try {
      fs.mkdirSync(lock);
      break;
    } catch (error) {
      if (!error || error.code !== 'EEXIST') throw error;
      try {
        if (Date.now() - fs.statSync(lock).mtimeMs > 10_000) {
          const stale = `${lock}.stale-${process.pid}-${randomBytes(6).toString('hex')}`;
          try {
            fs.renameSync(lock, stale);
            fs.rmSync(stale, { recursive: true, force: true });
          } catch { /* A rival took it first. The retry below answers. */ }
          continue;
        }
      } catch {
        // The holder just released it. Try again.
      }
      if (Date.now() >= deadline) fail('the Claude settings file stayed locked. Nothing was changed.');
      sleepSync(50);
    }
  }
  try {
    return action();
  } finally {
    try { fs.rmSync(lock, { recursive: true, force: true }); } catch { /* Nothing else names this lock. */ }
  }
}

function trustJobFolder(folder) {
  withTrustLock(() => {
    const parsed = readTrust();
    const current = parsed.projects[folder] && typeof parsed.projects[folder] === 'object' ? parsed.projects[folder] : {};
    parsed.projects[folder] = { ...current, hasTrustDialogAccepted: true };
    writeTrust(parsed);
    const check = readTrust();
    const entry = check.projects[folder];
    if (!entry || typeof entry !== 'object' || entry.hasTrustDialogAccepted !== true) {
      fail('the trust entry for this job could not be confirmed. Nothing was started.');
    }
  });
}

function removeTrust(folder) {
  if (!fs.existsSync(claudeTrustFile())) return;
  withTrustLock(() => {
    const parsed = readTrust();
    if (Object.prototype.hasOwnProperty.call(parsed.projects, folder)) {
      delete parsed.projects[folder];
      writeTrust(parsed);
    }
  });
}

function saveRecord(record) {
  fs.mkdirSync(recordsDir(), { recursive: true });
  const temp = `${recordPath(record.job)}.tmp-${process.pid}-${randomBytes(6).toString('hex')}`;
  fs.writeFileSync(temp, `${JSON.stringify(record)}\n`, { mode: 0o600 });
  fs.renameSync(temp, recordPath(record.job));
}

function validRecord(value, job) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  if (value.job !== job) return null;
  const shaOrNull = (field) => (field === null || field === undefined ? null : (typeof field === 'string' && SHA_PATTERN.test(field) ? field : undefined));
  const baseCommit = shaOrNull(value.baseCommit);
  if (baseCommit === undefined) return null;
  const sessionId = value.sessionId === null || value.sessionId === undefined ? null : value.sessionId;
  if (sessionId !== null && (typeof sessionId !== 'string' || !isSafeSegment(sessionId))) return null;
  const agentId = value.agentId === null || value.agentId === undefined ? null : value.agentId;
  if (agentId !== null && (typeof agentId !== 'string' || !isSafeSegment(agentId))) return null;
  return {
    job,
    project: typeof value.project === 'string' && isSafeSegment(value.project) ? value.project : null,
    baseCommit,
    sessionId,
    agentId,
    startedAt: typeof value.startedAt === 'string' && !Number.isNaN(Date.parse(value.startedAt)) ? value.startedAt : null,
    lastActivityAt: typeof value.lastActivityAt === 'string' && !Number.isNaN(Date.parse(value.lastActivityAt)) ? value.lastActivityAt : null,
    taskTitle: typeof value.taskTitle === 'string' ? stripControls(value.taskTitle).slice(0, 120) : '',
    phase: typeof value.phase === 'string' && /^[a-z][a-z-]*$/.test(value.phase) ? value.phase : null,
    reason: typeof value.reason === 'string' ? oneLine(value.reason).slice(0, 200) || null : null,
    setup: value.setup === 'ok' || value.setup === 'failed' ? value.setup : null,
  };
}

function loadRecord(job) {
  requireJob(job);
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(recordPath(job), 'utf8'));
  } catch {
    return null;
  }
  return validRecord(parsed, job);
}

/** Every record that reads, plus the names of records that do not, so a bad file never stops a list. */
function loadRecords() {
  const records = [];
  const broken = [];
  let names = [];
  try {
    names = fs.readdirSync(recordsDir());
  } catch {
    names = [];
  }
  for (const name of names.sort()) {
    if (!name.endsWith('.json')) continue;
    const job = name.slice(0, -'.json'.length);
    if (!JOB_PATTERN.test(job)) continue;
    const record = loadRecord(job);
    if (record === null) broken.push(job);
    else records.push(record);
  }
  // A job folder with no record still blocks its name, so the list shows
  // it as broken instead of hiding a folder the operator cannot reuse.
  let folders = [];
  try {
    folders = fs.readdirSync(jobsDir());
  } catch {
    folders = [];
  }
  for (const name of folders.sort()) {
    if (!JOB_PATTERN.test(name) || broken.includes(name)) continue;
    if (records.some((record) => record.job === name)) continue;
    broken.push(name);
  }
  return { records, broken };
}

/** The background sessions the CLI reports, narrowed to fields a caller may use. */
function agentsSessions() {
  const result = runClaude(['agents', '--json', '--all'], 20_000);
  if (result.status !== 0) return { sessions: [], error: oneLine(result.stderr) || oneLine(result.stdout) };
  let parsed;
  try {
    parsed = JSON.parse(result.stdout);
  } catch {
    return { sessions: [], error: 'the session list was not JSON' };
  }
  if (!Array.isArray(parsed)) return { sessions: [], error: 'the session list was not a list' };
  const sessions = [];
  for (const entry of parsed) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const text = (field) => (typeof entry[field] === 'string' ? stripControls(entry[field]) : null);
    const sessionId = typeof entry.sessionId === 'string' && isSafeSegment(entry.sessionId) ? entry.sessionId : null;
    const id = typeof entry.id === 'string' && isSafeSegment(entry.id) ? entry.id : null;
    // A row start time is a number of milliseconds since the epoch, so
    // it turns into the same text shape the job records carry.
    let startedAt = text('startedAt');
    if (typeof entry.startedAt === 'number' && Number.isFinite(entry.startedAt) && entry.startedAt >= 0) {
      startedAt = new Date(entry.startedAt).toISOString();
    } else if (startedAt !== null && /^[0-9]+$/.test(startedAt)) {
      startedAt = new Date(Number(startedAt)).toISOString();
    }
    sessions.push({
      id,
      kind: text('kind'),
      state: text('state'),
      status: text('status'),
      waitingFor: text('waitingFor'),
      sessionId,
      name: text('name'),
      cwd: text('cwd'),
      startedAt,
      pid: typeof entry.pid === 'number' ? entry.pid : null,
    });
  }
  return { sessions, error: null };
}

function sessionForRecord(record, sessions) {
  return sessions.find((session) => session.name === record.job)
    || (record.agentId !== null && record.agentId !== undefined ? sessions.find((session) => session.id === record.agentId) : undefined)
    || (record.sessionId !== null ? sessions.find((session) => session.sessionId === record.sessionId) : undefined)
    || null;
}

function sameFolder(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a === '' || b === '') return false;
  const clean = (value) => value.replace(/\/+$/, '') || '/';
  try {
    return clean(fs.realpathSync(a)) === clean(fs.realpathSync(b));
  } catch {
    return clean(a) === clean(b);
  }
}

function sessionKey(session) {
  return `${session.id || ''}|${session.sessionId || ''}`;
}

function newestSession(candidates) {
  let best = null;
  for (const session of candidates) {
    if (session.id === null || session.sessionId === null) continue;
    if (best === null) {
      best = session;
      continue;
    }
    const time = Date.parse(session.startedAt || '');
    const bestTime = Date.parse(best.startedAt || '');
    if ((Number.isNaN(bestTime) ? -1 : bestTime) <= (Number.isNaN(time) ? -1 : time)) best = session;
  }
  return best;
}

/** The short id a documented start line names, or null when it names none. */
function backgroundedShortId(text) {
  const match = stripControls(text).match(/backgrounded\s*·\s*([A-Za-z0-9][A-Za-z0-9._-]*)/);
  if (match && isSafeSegment(match[1])) return match[1];
  return null;
}

/**
 * What a session says it needs, from its state file beside the short
 * id. The list row alone does not carry this, so a login wait would
 * read as a bare blocked state with no reason a person can act on.
 * The text is cut to one clean line because a session can print
 * anything into that file.
 */
function sessionNeeds(shortId) {
  if (!shortId || !isSafeSegment(shortId)) return null;
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(path.join(SERVER_HOME, '.claude', 'jobs', shortId, 'state.json'), 'utf8'));
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || typeof parsed.needs !== 'string') return null;
  const clean = oneLine(parsed.needs).replace(/[\x00-\x1f\x7f]/g, ' ').trim();
  return clean === '' ? null : clean.slice(0, 200);
}

function withNeeds(session) {
  if (session === null) return null;
  return { ...session, needs: sessionNeeds(session.id) };
}

/**
 * Finds the background session of one job folder after a start. The
 * start line names the short id, and the session list is the one
 * place that ties that id to the full session id for the same
 * folder. Rows can take a moment to show, so the list is asked again
 * for a while.
 */
function lookupSessionByFolder(folder, shortId) {
  if (shortId === null) return { session: null, error: 'the start line named no short id' };
  const deadline = Date.now() + SESSION_LOOKUP_MS;
  let lastError = null;
  for (;;) {
    const { sessions, error } = agentsSessions();
    if (error !== null) lastError = error;
    const found = sessions.find((session) => session.id === shortId && session.sessionId !== null && sameFolder(session.cwd, folder));
    if (found !== undefined) return { session: found, error: lastError };
    if (Date.now() >= deadline) return { session: null, error: lastError };
    sleepSync(SESSION_POLL_MS);
  }
}

/**
 * Stops every session of one job folder and says whether none can
 * still run there. When a start may have made a session, a list that
 * fails proves nothing, and an empty list proves it only at the end
 * of the lookup window, because a row can show late.
 */
function stopSessionsInFolder(folder, mayRun) {
  const deadline = Date.now() + SESSION_LOOKUP_MS;
  let stoppedAny = false;
  for (;;) {
    const { sessions, error } = agentsSessions();
    const live = sessions.filter((session) => sameFolder(session.cwd, folder) && session.pid !== null);
    for (const session of live) {
      stopSessionQuiet(session.id || session.sessionId);
      stoppedAny = true;
    }
    const clear = error === null && live.length === 0;
    if (clear && (stoppedAny || !mayRun)) return true;
    if (error !== null && !mayRun) return true;
    if (Date.now() >= deadline) return clear;
    sleepSync(SESSION_POLL_MS);
  }
}

/**
 * Stops one session by the short id its start printed and proves the
 * stop from the session list. The list can fail right after a start,
 * so the direct stop never depends on it. A missing row after a
 * stop the CLI accepted counts as stopped, and a row that keeps a
 * process past the lookup window does not.
 */
function stopByIdAndProve(ref) {
  if (!ref || !isSafeSegment(ref)) return false;
  if (!changeSession('stop', ref).ok) return false;
  const deadline = Date.now() + SESSION_LOOKUP_MS;
  for (;;) {
    const { sessions, error } = agentsSessions();
    if (error === null) {
      const row = sessions.find((session) => session.id === ref || session.sessionId === ref);
      if (row === undefined || row.pid === null) return true;
    }
    if (Date.now() >= deadline) return false;
    sleepSync(SESSION_POLL_MS);
  }
}

/** When a process started, in the shape this platform reads it. Linux reads its process table, macOS asks ps. */
function processStartTime(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return null;
  try {
    const stat = fs.readFileSync(`/proc/${pid}/stat`, 'utf8');
    const close = stat.lastIndexOf(')');
    if (close >= 0) {
      const fields = stat.slice(close + 2).split(/\s+/).filter(Boolean);
      // Field 3 sits at index 0 here, so field 22 starts at index 19.
      return fields[19] ? `proc:${fields[19]}` : null;
    }
  } catch { /* No process table here. Ask ps below. */ }
  try {
    const out = spawnSync('ps', ['-o', 'lstart=', '-p', String(pid)], { encoding: 'utf8', timeout: 5_000 });
    const text = typeof out.stdout === 'string' ? out.stdout.trim() : '';
    return text === '' ? null : `ps:${text}`;
  } catch {
    return null;
  }
}

const HOLDER_PATTERN = /^holder-([1-9][0-9]*)-([0-9a-f]*)-[0-9a-f]{12}$/;

/** One holder name, used once. It carries the pid and the start time of this process. */
function newHolderName() {
  const startedAt = processStartTime(process.pid) || '';
  return `holder-${process.pid}-${Buffer.from(startedAt, 'utf8').toString('hex')}-${randomBytes(6).toString('hex')}`;
}

/** The holder a lock folder names, or null when it is free or just changed hands. */
function readLockHolder(lockPath) {
  let names = [];
  try {
    names = fs.readdirSync(lockPath);
  } catch {
    return null;
  }
  for (const name of names) {
    const match = name.match(HOLDER_PATTERN);
    if (match) return { name, pid: Number(match[1]), startedAt: Buffer.from(match[2], 'hex').toString('utf8') || null };
  }
  return null;
}

/** Whether the holder is gone. A pid that now belongs to a process with another start time counts as gone. */
function lockHolderIsDead(holder) {
  try {
    process.kill(holder.pid, 0);
  } catch (error) {
    if (!error || error.code !== 'EPERM') return true;
  }
  if (holder.startedAt === null) return false;
  const current = processStartTime(holder.pid);
  return current !== null && current !== holder.startedAt;
}

const heldLocks = new Set();

/**
 * Takes one lock for this process and returns its release. A lock is
 * a folder with one entry whose name is its holder. The folder is
 * filled before one rename puts it in place, so no lock ever stands
 * without its holder. A dead holder is replaced by renaming exactly
 * its entry to ours. That name is never used twice, so of several
 * waiters only one can do it, and a late one cannot touch the lock of
 * the winner. A living holder is waited for and never robbed.
 */
function acquireLock(lockPath, options) {
  const key = path.resolve(lockPath);
  if (heldLocks.has(key)) return () => { /* The outer hold releases it. */ };
  fs.mkdirSync(path.dirname(lockPath), { recursive: true });
  const deadline = Date.now() + options.deadlineMs;
  let nextBeat = Date.now() + WAIT_BEAT_MS;
  const mine = newHolderName();
  const fresh = `${lockPath}.new-${process.pid}-${randomBytes(6).toString('hex')}`;
  fs.mkdirSync(fresh);
  try {
    fs.writeFileSync(path.join(fresh, mine), '', { mode: 0o600 });
    for (;;) {
      try {
        fs.renameSync(fresh, lockPath);
        break;
      } catch (error) {
        if (!error || !['ENOTEMPTY', 'EEXIST', 'ENOTDIR'].includes(error.code)) throw error;
      }
      const holder = readLockHolder(lockPath);
      if (holder !== null && lockHolderIsDead(holder)) {
        try {
          fs.renameSync(path.join(lockPath, holder.name), path.join(lockPath, mine));
          break;
        } catch (error) {
          if (!error || error.code !== 'ENOENT') throw error;
          // A rival replaced that holder first. The next round reads the new one.
        }
      }
      if (Date.now() >= deadline) throw options.makeError();
      if (options.beat === true && Date.now() >= nextBeat) {
        // An empty line keeps the connection alive and never reads as an
        // error. When nobody listens any more, the write ends this wait.
        fs.writeSync(2, '\n');
        nextBeat = Date.now() + WAIT_BEAT_MS;
      }
      sleepSync(LOCK_POLL_MS);
    }
  } finally {
    // After the first rename nothing is left under this name.
    fs.rmSync(fresh, { recursive: true, force: true });
  }
  heldLocks.add(key);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    heldLocks.delete(key);
    try {
      fs.unlinkSync(path.join(lockPath, mine));
      fs.rmdirSync(lockPath);
    } catch { /* A waiter may already have put its own lock over the empty folder. */ }
  };
}

function withLock(lockPath, options, action) {
  const release = acquireLock(lockPath, options);
  try {
    return action();
  } finally {
    release();
  }
}

function jobLockPath(job) {
  return path.join(recordsDir(), `${job}.lock`);
}

function projectLockPath(project) {
  return path.join(reposDir(), `${project}.lock`);
}

/** Apart from the project lock, because an upload takes minutes and a start of a held commit must not wait for it. */
function uploadLockPath(project) {
  return path.join(reposDir(), `${project}.upload.lock`);
}

/** Whether a living process holds the lock of this job right now. */
function jobLockIsHeld(job) {
  const holder = readLockHolder(jobLockPath(job));
  return holder !== null && !lockHolderIsDead(holder);
}

/**
 * Tells a start that still runs from one that was cut, by the lock it
 * holds. A free lock can also mean the start ended after this record
 * was read, so the record is read once more.
 */
function withStartState(record) {
  if (record === null || record.phase !== 'starting') return record;
  return jobLockIsHeld(record.job) ? { ...record, starting: true } : loadRecord(record.job);
}

/** The one lock per job that start, tell, stop and remove hold for their whole change. */
function withJobLock(job, action, busyText = 'being told') {
  return withLock(jobLockPath(job), {
    deadlineMs: JOB_LOCK_WAIT_MS,
    makeError: () => new Refusal(`job ${job} is already ${busyText} on the server. Wait for that to finish, then run the command again.`, 2),
  }, action);
}

/** The one lock per project that guards its bare repository, its pack, its shallow line and its refs. */
function withProjectLock(project, action, makeError) {
  return withLock(projectLockPath(project), {
    deadlineMs: PROJECT_LOCK_WAIT_MS,
    makeError: makeError || (() => fail('the bare repository stayed locked. Nothing was started.')),
  }, action);
}

/**
 * Hashes what sits in one ignored folder, file by file, so a change
 * inside it moves the removal fingerprint. Links read as links and
 * linked folders are not walked through, because their targets can
 * sit outside the copy. Past the walk limit the rest contributes
 * path, size and change time instead of content.
 */
function ignoredDirSummary(folder, relDir) {
  const hash = createHash('sha256');
  let count = 0;
  let partial = false;
  // An entry that vanished while a session works is a change like any
  // other. Any other failure hides work, so it must not read as empty.
  const unreadable = (rel, error) => {
    if (!error || error.code !== 'ENOENT') fail(`${oneLine(rel)} in this copy could not be read. ${oneLine(error.message)}`);
    hash.update(`${rel}\x00missing\n`);
  };
  const visit = (rel) => {
    let names = [];
    try {
      names = fs.readdirSync(path.join(folder, rel));
    } catch (error) {
      unreadable(rel, error);
      return;
    }
    for (const name of names.sort()) {
      const child = rel === '' ? name : `${rel}/${name}`;
      let info;
      try {
        info = fs.lstatSync(path.join(folder, child));
      } catch (error) {
        unreadable(child, error);
        continue;
      }
      if (info.isDirectory()) {
        hash.update(`${child}/\x00directory\n`);
        visit(child);
        continue;
      }
      count += 1;
      let part;
      if (count <= IGNORED_WALK_LIMIT) {
        part = hashChangedFile(folder, child);
      } else {
        partial = true;
        part = `${info.size}:${info.mtimeMs}`;
      }
      hash.update(`${child}\x00${part}\n`);
    }
  };
  visit(relDir);
  return { hash: hash.digest('hex'), count, partial };
}

function hashChangedFile(folder, name) {
  const full = path.join(folder, name);
  let info;
  try {
    info = fs.lstatSync(full);
  } catch {
    return 'missing';
  }
  const hash = require('node:crypto').createHash('sha256');
  if (info.isSymbolicLink()) {
    let target = '';
    try { target = fs.readlinkSync(full); } catch { target = ''; }
    hash.update(`link:${target}`);
    return hash.digest('hex');
  }
  if (info.isDirectory()) return ignoredDirSummary(folder, name).hash;
  if (!info.isFile()) return `other-${info.mode}`;
  const handle = fs.openSync(full, 'r');
  try {
    const buffer = Buffer.alloc(64 * 1024);
    for (;;) {
      const read = fs.readSync(handle, buffer, 0, buffer.length, null);
      if (read === 0) break;
      hash.update(buffer.subarray(0, read));
    }
  } finally {
    fs.closeSync(handle);
  }
  return hash.digest('hex');
}

const STATUS_ARGS = ['status', '--porcelain=v1', '-z', '--untracked-files=all'];

/**
 * Every changed file with a hash of its content. A failed git call is a
 * refusal here, because a caller that removes or fetches a job must
 * never read a broken copy as a clean one. No count is capped. What the
 * setup of the copy made is no work, so it is left out. A file that came
 * into one of its folders later is named.
 */
function dirtyEntries(folder, includeIgnored = false, status = null, setupMade = null) {
  const args = includeIgnored ? [...STATUS_ARGS, '--ignored=matching'] : STATUS_ARGS;
  const result = status || git(folder, args);
  if (result.status !== 0) {
    fail(`the changed files of this copy could not be read. ${oneLine(result.stderr) || oneLine(result.stdout)}`);
  }
  const tokens = String(result.stdout).split('\0');
  const entries = [];
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (token.length < 4) continue;
    const xy = token.slice(0, 2);
    const name = stripControls(token.slice(3));
    if (name === '') continue;
    if (xy.includes('R') || xy.includes('C')) index += 1;
    if (xy.startsWith('!!')) {
      if (setupMade !== null && setupMade.paths.has(name)) {
        let later = null;
        try { later = name.endsWith('/') ? filesBelow(folder, name).filter((file) => !setupMade.files.has(file)) : []; } catch { /* Named whole below. */ }
        if (later !== null) {
          for (const file of later) entries.push({ path: file, status: '!!', hash: hashChangedFile(folder, file) });
          continue;
        }
      }
      let isDir = name.endsWith('/');
      if (!isDir) {
        try { isDir = fs.lstatSync(path.join(folder, name)).isDirectory(); } catch { isDir = false; }
      }
      if (isDir) {
        const relDir = name.replace(/\/+$/, '');
        const summary = ignoredDirSummary(folder, relDir);
        entries.push({
          path: `${relDir}/`,
          status: '!!',
          hash: summary.hash,
          count: summary.count,
          partial: summary.partial,
          limit: IGNORED_WALK_LIMIT,
        });
        continue;
      }
    }
    entries.push({ path: name, status: xy.trim(), hash: hashChangedFile(folder, name) });
  }
  return entries;
}

function dirtyFiles(folder) {
  return dirtyEntries(folder).map((entry) => entry.path);
}

function headCommit(folder) {
  const result = git(folder, ['rev-parse', 'HEAD']);
  if (result.status !== 0) return null;
  const sha = result.stdout.trim();
  return SHA_PATTERN.test(sha) ? sha : null;
}

function strictHeadCommit(folder) {
  const result = git(folder, ['rev-parse', 'HEAD']);
  const sha = result.status === 0 ? result.stdout.trim() : '';
  if (result.status !== 0 || !SHA_PATTERN.test(sha)) {
    fail(`the current commit of this copy could not be read. ${oneLine(result.stderr) || oneLine(result.stdout)}`);
  }
  return sha;
}

function currentBranch(folder) {
  const result = git(folder, ['branch', '--show-current']);
  if (result.status !== 0) return null;
  const branch = stripControls(result.stdout).trim();
  return branch !== '' ? branch : null;
}

/** Every ref of the copy, with no name filtering. A failed read is a refusal. */
function refList(folder) {
  const result = git(folder, ['for-each-ref', '--format=%(refname)%09%(objectname)']);
  if (result.status !== 0) {
    fail(`the refs of this copy could not be read. ${oneLine(result.stderr) || oneLine(result.stdout)}`);
  }
  const refs = [];
  for (const line of String(result.stdout).split('\n')) {
    if (line === '') continue;
    const at = line.indexOf('\t');
    if (at < 0) fail('the refs of this copy could not be read.');
    const ref = stripControls(line.slice(0, at));
    const sha = line.slice(at + 1).trim();
    if (ref === '' || !SHA_PATTERN.test(sha)) fail('the refs of this copy could not be read.');
    refs.push({ ref, sha });
  }
  return refs;
}

/** Every branch of the copy, with the commits it holds that the current branch does not. */
function branchInfos(folder) {
  const refs = refList(folder).filter((entry) => entry.ref.startsWith('refs/heads/'));
  const current = currentBranch(folder);
  const infos = [];
  for (const entry of refs) {
    const name = entry.ref.slice('refs/heads/'.length);
    let ahead = 0;
    if (name !== current) {
      // The full ref name stands here, never the bare branch name. A
      // branch name can begin with a dash, and git would read that as
      // one of its own options instead of as a revision. Options end
      // before the range, so no server name can become an option.
      const count = git(folder, ['rev-list', '--count', '--end-of-options', `HEAD..${entry.ref}`]);
      const value = Number(String(count.stdout).trim());
      ahead = count.status === 0 && Number.isInteger(value) && value >= 0 ? value : 0;
    }
    infos.push({ name, sha: entry.sha, current: name === current, commitsNotInHead: ahead });
  }
  return infos;
}

/** Every stash commit, newest first. No stash reads as an empty list. */
function stashShas(folder) {
  const probe = git(folder, ['show-ref', '--verify', 'refs/stash']);
  if (probe.status !== 0) return [];
  const result = git(folder, ['log', '-g', '--format=%H', 'refs/stash']);
  if (result.status !== 0) {
    fail(`the stashes of this copy could not be read. ${oneLine(result.stderr) || oneLine(result.stdout)}`);
  }
  const seen = new Set();
  const shas = [];
  for (const line of String(result.stdout).split('\n')) {
    const sha = line.trim();
    if (SHA_PATTERN.test(sha) && !seen.has(sha)) {
      seen.add(sha);
      shas.push(sha);
    }
  }
  return shas;
}

/** Every linked worktree with its head and its changed files. A failed read is a refusal. */
function worktreeInfos(folder) {
  const result = git(folder, ['worktree', 'list', '--porcelain', '-z']);
  if (result.status !== 0) {
    fail(`the linked worktrees of this copy could not be read. ${oneLine(result.stderr) || oneLine(result.stdout)}`);
  }
  const trees = [];
  let current = null;
  const flush = () => {
    if (current !== null && current.path !== '') trees.push(current);
    current = null;
  };
  for (const token of String(result.stdout).split('\0')) {
    const line = stripControls(token);
    if (line === '') {
      flush();
      continue;
    }
    if (current === null) current = { path: '', head: null, dirty: [] };
    if (line.startsWith('worktree ')) current.path = stripControls(line.slice('worktree '.length));
    else if (line.startsWith('HEAD ')) {
      const sha = line.slice('HEAD '.length).trim();
      current.head = SHA_PATTERN.test(sha) ? sha : null;
    }
  }
  flush();
  const infos = [];
  for (const tree of trees) {
    if (sameFolder(tree.path, folder)) continue;
    infos.push({ path: tree.path, head: tree.head, dirty: dirtyEntries(tree.path) });
  }
  return infos;
}

function commitsSince(folder, baseCommit) {
  if (!baseCommit) return [];
  const result = git(folder, ['log', '--format=%h %s', `${baseCommit}..HEAD`]);
  if (result.status !== 0) return [];
  // Newest first, so the cap keeps the head of the list.
  return stripControls(result.stdout).split('\n').map((line) => line.trim()).filter(Boolean).slice(0, 50);
}

function claudeAuth() {
  const result = runClaude(['auth', 'status'], AUTH_TIMEOUT_MS);
  let parsed = null;
  try {
    parsed = JSON.parse(result.stdout);
  } catch {
    parsed = null;
  }
  const credentials = [
    path.join(SERVER_HOME, '.claude', '.credentials.json'),
    path.join(SERVER_HOME, '.claude.json'),
  ].some((file) => {
    try { return fs.existsSync(file) && fs.statSync(file).size > 0; } catch { return false; }
  });
  let loggedIn = result.status === 0;
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && typeof parsed.loggedIn === 'boolean') loggedIn = parsed.loggedIn === true;
  if (!loggedIn && credentials && result.status === 0) loggedIn = true;
  let fullLogin = false;
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    const words = ['authMethod', 'authType', 'loginType', 'method', 'type']
      .map((key) => (typeof parsed[key] === 'string' ? parsed[key].toLowerCase() : ''))
      .filter(Boolean);
    const tokenish = words.some((word) => word.includes('token') || word.includes('api'));
    const fullish = words.some((word) => word.includes('claude.ai') || word.includes('subscription') || word.includes('oauth'));
    fullLogin = (fullish || parsed.subscriptionType !== undefined && parsed.subscriptionType !== null || parsed.fullLogin === true) && !tokenish;
  }
  return { loggedIn, fullLogin };
}

function opencodeLoggedIn() {
  const files = [
    path.join(SERVER_HOME, '.local', 'share', 'opencode', 'auth.json'),
    path.join(SERVER_HOME, '.config', 'opencode', 'auth.json'),
  ];
  const inFile = files.some((file) => {
    try { return fs.existsSync(file) && fs.statSync(file).size > 0; } catch { return false; }
  });
  return inFile || opencodeLoginInDatabase();
}

/** OpenCode 2 keeps its logins in a database. Only the provider name is read, never the login itself. */
function opencodeLoginInDatabase() {
  const file = path.join(SERVER_HOME, '.local', 'share', 'opencode', 'opencode.db');
  if (!fs.existsSync(file)) return false;
  let database;
  try {
    const { DatabaseSync } = require('node:sqlite');
    database = new DatabaseSync(file, { readOnly: true });
    return database.prepare("SELECT 1 FROM credential WHERE integration_id IN ('opencode', 'opencode-go') LIMIT 1").get() !== undefined;
  } catch {
    return false;
  } finally {
    if (database !== undefined) database.close();
  }
}

function stopSessionQuiet(ref) {
  if (!ref || !isSafeSegment(ref)) return;
  changeSession('stop', ref);
}

function sessionRefFor(record, sessions) {
  const session = sessionForRecord(record, sessions);
  if (session !== null && (session.id !== null || session.sessionId !== null)) return session.id || session.sessionId;
  return record.agentId || record.sessionId;
}

function shortRefFor(record, sessions) {
  const session = sessionForRecord(record, sessions);
  if (session !== null && session.id !== null) return session.id;
  return record.agentId || null;
}

function removeJobArtifacts(job) {
  try {
    const folder = checkedJobFolder(job);
    if (fs.existsSync(folder)) fs.rmSync(folder, { recursive: true, force: true });
  } catch {
    // Removal of a folder this call made is best effort after a failure.
  }
  try { removeTrust(jobFolder(job)); } catch { /* The record and folder are the job. */ }
  removeJobFiles(job);
  try { fs.rmSync(recordPath(job), { force: true }); } catch { /* Nothing else names this job. */ }
}

function verbCheck() {
  const auth = claudeAuth();
  return {
    container: true,
    claudeLogin: auth.loggedIn,
    claudeFullLogin: auth.fullLogin,
    opencodeLogin: opencodeLoggedIn(),
    appOn: fs.existsSync(path.join(AGENTS_ROOT, APP_ON_FILE)),
    freeBytes: freeBytesAt(AGENTS_ROOT),
    containerStartedAt: containerStartedAt(),
  };
}

/** Makes the bare repository. The caller holds the project lock, so two first starts cannot race the init or its config. */
function ensureBare(bare) {
  fs.mkdirSync(reposDir(), { recursive: true });
  if (!fs.existsSync(bare)) {
    const init = run('git', ['init', '--bare', '-q', bare]);
    if (init.status !== 0) fail(`the bare repository could not be made. ${oneLine(init.stderr)}`);
  }
  // A cleanup must never drop objects a running job still needs, so
  // automatic garbage collection stays off in the bare repository.
  gitOk(bare, ['config', 'gc.auto', '0'], 'turning off automatic cleanup in the bare repository');
  gitOk(bare, ['config', 'maintenance.auto', 'false'], 'turning off automatic maintenance in the bare repository');
}

function bareCommitExists(bare, sha) {
  return git(bare, ['cat-file', '-e', `${sha}^{commit}`]).status === 0;
}

/**
 * Whether the object and its shallow line both stand here. A pack cut
 * between the two would otherwise skip the resend and make a copy
 * whose history cannot be read.
 */
function bareHoldsCommit(bare, sha) {
  return bareCommitExists(bare, sha) && readShallow(bare).includes(sha);
}

function shallowPath(bare) {
  return path.join(bare, 'shallow');
}

function readShallow(bare) {
  try {
    return fs.readFileSync(shallowPath(bare), 'utf8').split('\n').map((line) => line.trim()).filter((line) => SHA_PATTERN.test(line));
  } catch {
    return [];
  }
}

function writeShallow(bare, lines) {
  const temp = `${shallowPath(bare)}.tmp-${process.pid}-${randomBytes(6).toString('hex')}`;
  fs.writeFileSync(temp, `${lines.join('\n')}\n`, { mode: 0o600 });
  fs.renameSync(temp, shallowPath(bare));
}

/** Adds one shallow line. The caller holds the project lock, which also guards the file beside it. */
function addToShallowLocked(bare, sha) {
  const lines = readShallow(bare);
  if (!lines.includes(sha)) lines.push(sha);
  writeShallow(bare, lines);
}

function removeFromShallowLocked(bare, sha) {
  writeShallow(bare, readShallow(bare).filter((line) => line !== sha));
}

/**
 * Whether the bare repository already holds the announced commit, and
 * the commits it holds complete, newest first. A held commit is one a
 * job base ref names and the object store still has, so a thin pack
 * can build on it.
 */
function verbPackbase(args) {
  const project = requireProject(args[0]);
  const announced = requireSha(args[1], 'the announced commit');
  const bare = barePath(project);
  if (!fs.existsSync(bare)) return { project, present: false, candidates: [] };
  const present = bareHoldsCommit(bare, announced);
  const listed = git(bare, ['for-each-ref', 'refs/cloud-base', '--sort=-committerdate', '--format=%(objectname)']);
  const candidates = [];
  if (listed.status === 0) {
    for (const line of String(listed.stdout).split('\n')) {
      const sha = line.trim();
      if (SHA_PATTERN.test(sha) && !candidates.includes(sha) && bareCommitExists(bare, sha)) candidates.push(sha);
    }
  }
  return { project, present, candidates };
}

/**
 * Stores one streamed pack in the bare repository. Standard input is
 * the pack itself, handed straight to git index-pack, so the pack
 * never stands in memory here either. The shallow line and the job
 * base ref land only after the pack checks out. One upload per project
 * runs at a time. A second one waits for as long as a transfer may
 * take, and when the first brought the same commit it answers at once
 * and leaves its own pack unread.
 */
function verbPack(args) {
  const project = requireProject(args[0]);
  const job = requireJob(args[1]);
  const commit = requireSha(args[2], 'the announced commit');
  if (args[3] !== 'none') requireSha(args[3], 'the announced base');
  const bare = barePath(project);
  const locked = () => new Refusal('the bare repository stayed locked. Nothing was started.', 1);
  const releaseUploadLock = acquireLock(uploadLockPath(project), {
    deadlineMs: TRANSFER_TIMEOUT_MS,
    makeError: () => new Refusal('another upload of this project did not end. Nothing was started.', 1),
    beat: true,
  });
  try {
    if (bareHoldsCommit(bare, commit)) return { project, job, commit };
    withProjectLock(project, () => ensureBare(bare), locked);
    let packed;
    try {
      packed = spawnSync('git', ['-C', bare, 'index-pack', '--stdin', '--fix-thin'], {
        stdio: ['inherit', 'pipe', 'pipe'],
        encoding: 'utf8',
        timeout: TRANSFER_TIMEOUT_MS,
        killSignal: 'SIGKILL',
        maxBuffer: OUTPUT_CAP_BYTES * 4,
      });
    } catch (error) {
      fail(`the package did not check out in the bare repository. ${oneLine(error && error.message ? error.message : String(error))}`);
    }
    if (packed.error || packed.status !== 0) {
      fail(`the package did not check out in the bare repository. ${oneLine(packed.stderr || '') || oneLine(packed.stdout || '')}`);
    }
    if (!bareCommitExists(bare, commit)) {
      fail('the stored package does not name the announced commit. Nothing was started.');
    }
    withProjectLock(project, () => {
      addToShallowLocked(bare, commit);
      gitOk(bare, ['update-ref', `refs/cloud-base/${job}`, commit], 'recording the job base');
      const checked = git(bare, ['fsck', '--connectivity-only'], { timeout: CHECKOUT_TIMEOUT_MS });
      if (checked.status !== 0) {
        try { git(bare, ['update-ref', '-d', `refs/cloud-base/${job}`]); } catch { /* The ref may already be gone. */ }
        try { removeFromShallowLocked(bare, commit); } catch { /* The failed ref is what candidates read. */ }
        fail(`the stored package does not check out in the bare repository. ${oneLine(checked.stderr || '') || oneLine(checked.stdout || '')}`);
      }
    }, locked);
    return { project, job, commit };
  } finally {
    releaseUploadLock();
  }
}

function parseStartHeader(stdin, announced) {
  const at = stdin.indexOf(0x0a);
  if (at < 0) refuse('the task frame that arrived is broken. Nothing was started.');
  let header;
  try {
    header = JSON.parse(stdin.subarray(0, at).toString('utf8'));
  } catch {
    refuse('the task frame that arrived is broken. Nothing was started.');
  }
  const gitName = typeof header.gitName === 'string' ? stripControls(header.gitName).trim() : '';
  const gitMail = typeof header.gitMail === 'string' ? stripControls(header.gitMail).trim() : '';
  if (gitName === '' || gitName.length > 200 || gitName.startsWith('-') || gitMail === '' || gitMail.length > 320 || gitMail.startsWith('-') || /[\s<>]/.test(gitMail)) {
    refuse('the git name or mail that arrived is not valid. Nothing was started.');
  }
  const task = stdin.subarray(at + 1);
  if (task.length !== announced) refuse('the task that arrived does not match the announced byte count. Nothing was started.');
  return { gitName, gitMail, task };
}

/**
 * Runs the setup script of the project in a new copy and answers 'ok',
 * 'failed' or null when the project has none. It leads its own process
 * group, so the time limit ends what it started too. The ignored paths
 * that exist afterwards are written down for the removal.
 */
async function runSetup(job, folder) {
  // git does not follow a linked folder, so the setup of a linked Skilled tree never runs here.
  const setupFile = SETUP_FILES.find((name) => git(folder, ['ls-files', '--error-unmatch', '--', name]).status === 0);
  if (!setupFile) return null;
  let log;
  try { log = fs.openSync(jobSetupLogPath(job), 'w', 0o600); } catch { return 'failed'; }
  const say = (line) => { try { fs.writeSync(log, `${line}\n`); } catch { /* A full disk must not stop the job. */ } };
  try {
    if (!fs.lstatSync(path.join(folder, setupFile)).isFile()) {
      say(`${setupFile} is not a regular file, so it was not run.`);
      return 'failed';
    }
    const passed = await new Promise((resolve) => {
      const child = spawn('bash', [setupFile], { cwd: folder, detached: true, stdio: ['ignore', log, log] });
      const endGroup = () => { try { process.kill(-child.pid, 'SIGKILL'); } catch { /* Nothing of it runs. */ } };
      const timer = setTimeout(() => {
        endGroup();
        say(`The setup was stopped after ${Math.round(SETUP_TIMEOUT_MS / 1000)} seconds.`);
      }, SETUP_TIMEOUT_MS);
      child.on('error', (error) => { clearTimeout(timer); say(oneLine(error.message)); resolve(false); });
      // What it left behind would still write after the look below.
      child.on('exit', (code) => { clearTimeout(timer); endGroup(); resolve(code === 0); });
    });
    try {
      const tokens = gitOk(folder, [...STATUS_ARGS, '--ignored=matching'], 'reading what the setup made').stdout.split('\0');
      const paths = tokens.filter((token) => token.startsWith('!! ')).map((token) => stripControls(token.slice(3)));
      const files = paths.filter((name) => name.endsWith('/')).flatMap((name) => filesBelow(folder, name));
      fs.writeFileSync(jobSetupMadePath(job), JSON.stringify({ paths, files }), { mode: 0o600 });
    } catch (error) {
      say(`A removal names all of this setup as work. ${oneLine(error.message)}`);
    }
    return passed ? 'ok' : 'failed';
  } finally {
    fs.closeSync(log);
  }
}

/**
 * Leaves out the ignored entries the project calls throwaway. The list is
 * read from the commit the job started at, so a session cannot widen it.
 * A folder goes only when each file in it is listed. Tracked and
 * untracked work is never left out.
 */
function withoutThrowaway(folder, baseCommit, entries) {
  if (!entries.some((entry) => entry.status === '!!')) return entries;
  const list = THROWAWAY_FILES.map((name) => git(folder, ['show', `${baseCommit}:${name}`])).find((shown) => shown.status === 0);
  if (!list) return entries;
  const patterns = list.stdout.split(/\r?\n/).filter((line) => line.trim() !== '' && !line.startsWith('#'));
  if (patterns.length === 0) return entries;
  const found = git(folder, ['ls-files', '-z', '--others', '--ignored', ...patterns.map((pattern) => `--exclude=${pattern}`)]);
  if (found.status !== 0) return entries;
  const listed = new Set(found.stdout.split('\0'));
  // Entry names lost their control characters, so two files can share one name here. Both stay named then.
  const seen = new Map();
  for (const entry of entries) seen.set(entry.path, (seen.get(entry.path) || 0) + 1);
  // Read after the list, so a file that came in between is not in the list and keeps its folder named.
  const allListed = (dir) => {
    const inside = fs.readdirSync(path.join(folder, dir), { withFileTypes: true });
    return inside.length > 0 && inside.every((item) => (item.isDirectory() ? allListed(`${dir}${item.name}/`) : listed.has(`${dir}${item.name}`)));
  };
  return entries.filter((entry) => {
    if (entry.status !== '!!' || seen.get(entry.path) > 1) return true;
    if (!entry.path.endsWith('/')) return !listed.has(entry.path);
    try { return !allListed(entry.path); } catch { return true; }
  });
}

/** Every file below an ignored folder. Installed packages are no work, so they are left out. */
function filesBelow(folder, relDir) {
  if (path.basename(relDir) === 'node_modules') return [];
  return fs.readdirSync(path.join(folder, relDir), { withFileTypes: true }).flatMap((entry) => {
    const name = path.join(relDir, entry.name);
    return entry.isDirectory() ? filesBelow(folder, name) : [stripControls(name)];
  });
}

function readSetupMade(job) {
  try {
    const made = JSON.parse(fs.readFileSync(jobSetupMadePath(job), 'utf8'));
    return { paths: new Set(made.paths), files: new Set(made.files) };
  } catch {
    return null;
  }
}

/** The last lines a failed setup printed. */
function setupTail(record) {
  if (record.setup !== 'failed') return [];
  const tail = spawnSync('tail', ['-c', '65536', jobSetupLogPath(record.job)], { encoding: 'utf8' });
  return cleanLines(tail.stdout || '', SETUP_TAIL_LINES);
}

async function verbStart(args) {
  const project = requireProject(args[0]);
  const job = requireJob(args[1]);
  const baseCommit = requireSha(args[2], 'the base commit');
  const announced = requireCount(args[3], 'the task byte count');
  const startSession = args[4] === '1';
  if (args[4] !== '0' && args[4] !== '1') refuse('the start flag that arrived is not valid.');
  const { gitName, gitMail, task } = parseStartHeader(readStdinAll(), announced);
  if (startSession && task.length === 0) refuse('the task that arrived is empty. Nothing was started.');
  const bare = barePath(project);
  const releaseJobLock = acquireLock(jobLockPath(job), {
    deadlineMs: JOB_LOCK_WAIT_MS,
    makeError: () => new Refusal(`job ${job} is already starting on the server. Wait for that to finish, then run the command again.`, 2),
  });
  try {
    if (!fs.existsSync(bare) || !bareCommitExists(bare, baseCommit)) {
      fail('the bare repository does not hold the announced commit. Send the package first.');
    }
    fs.mkdirSync(jobsDir(), { recursive: true });
    fs.mkdirSync(recordsDir(), { recursive: true });
    const folder = jobFolder(job);
    let folderPresent = false;
    try { fs.lstatSync(folder); folderPresent = true; } catch { folderPresent = false; }
    if (folderPresent || fs.existsSync(recordPath(job))) {
      throw new Refusal(`job ${job} already exists on the server. Run bots cloud list to see it.`);
    }
    // The starting record lands before the folder, so a start cut midway
    // still names the job, blocks its name, and can be removed whole.
    const firstLine = task.toString('utf8').split('\n').map((line) => line.trim()).find(Boolean) || '';
    const taskTitle = stripControls(firstLine).slice(0, 80);
    const provisionalAt = new Date().toISOString();
    saveRecord({
      job,
      project,
      baseCommit,
      sessionId: null,
      agentId: null,
      startedAt: provisionalAt,
      lastActivityAt: provisionalAt,
      taskTitle,
      phase: 'starting',
      reason: null,
    });
    fs.mkdirSync(folder);
    let session = null;
    let shortId = null;
    let started = null;
    let setup = null;
    try {
      // Git will not copy a shallow source with a local clone, so the copy
      // is made by hand. Hard links share the pack files with the bare
      // repository, and the shallow file comes along, so the copy holds
      // the one commit complete and no history below it.
      gitOk(path.dirname(folder), ['init', '-q', folder], 'making the job copy');
      const barePacks = path.join(bare, 'objects', 'pack');
      const copyPacks = path.join(folder, '.git', 'objects', 'pack');
      fs.mkdirSync(copyPacks, { recursive: true });
      let packNames = [];
      try {
        packNames = fs.readdirSync(barePacks);
      } catch {
        packNames = [];
      }
      for (const name of packNames) {
        const source = path.join(barePacks, name);
        try {
          if (!fs.lstatSync(source).isFile()) continue;
        } catch {
          continue;
        }
        try {
          fs.linkSync(source, path.join(copyPacks, name));
        } catch (error) {
          if (!error || error.code !== 'EEXIST') throw error;
        }
      }
      // The shallow line lands before the shallow file is copied, so the
      // copy never stands without the boundary its one commit needs.
      withProjectLock(project, () => {
        addToShallowLocked(bare, baseCommit);
        gitOk(bare, ['update-ref', `refs/cloud-base/${job}`, baseCommit], 'recording the job base');
      }, () => new Refusal('the shallow file stayed locked. Nothing was started.', 1));
      if (fs.existsSync(shallowPath(bare))) {
        fs.copyFileSync(shallowPath(bare), path.join(folder, '.git', 'shallow'));
      }
      gitOk(folder, ['checkout', '-q', '-b', `cloud/${job}`, baseCommit], 'checking out the job branch', { timeout: CHECKOUT_TIMEOUT_MS });
      gitOk(folder, ['config', 'user.name', gitName], 'setting the git name');
      gitOk(folder, ['config', 'user.email', gitMail], 'setting the git mail');
      gitOk(folder, ['config', 'gc.auto', '0'], 'turning off automatic cleanup in the job copy');
      gitOk(folder, ['config', 'maintenance.auto', 'false'], 'turning off automatic maintenance in the job copy');
      trustJobFolder(folder);
      setup = await runSetup(job, folder);
      if (startSession) {
        let promptArgument = task.toString('utf8');
        if (task.length > LARGE_TASK_BYTES) {
          // One argument ends well below this size on Linux, so a large
          // task rides in a file beside the record, outside the copy, and
          // the prompt tells the session to read that file completely.
          const taskFile = jobTaskPath(job);
          fs.writeFileSync(taskFile, task, { mode: 0o600 });
          promptArgument = `@${taskFile}\nRead that file completely and do the task in it.`;
        }
        // Strict config leaves project MCP servers out. Without it the
        // session stops at once to ask for their approval and never runs.
        // Servers named here need no approval, and a setup that passed is
        // how the project says that they can run in this copy. The file
        // can be a link to the settings of one tool, so it is followed.
        const mcpFile = path.join(folder, '.mcp.json');
        let mcpArgs = [];
        try {
          if (setup === 'ok' && fs.statSync(mcpFile).isFile()) mcpArgs = ['--mcp-config', mcpFile];
        } catch { /* Missing, or a link that leads nowhere. The job then has no project servers. */ }
        const setupNote = setup === 'failed'
          ? ` The setup of this copy failed, so packages or extensions can be missing. Its output is in ${jobSetupLogPath(job)}.`
          : '';
        const startArgs = [
          '--bg', '--name', job, ...mcpArgs, '--strict-mcp-config', '--permission-mode', 'auto',
          '--settings', SETTINGS_JSON,
          '--append-system-prompt', `${APPEND_PROMPT}${setupNote}`,
          '--', promptArgument,
        ];
        started = runClaude(startArgs, CLAUDE_TIMEOUT_MS, folder);
        if (started.status !== 0 && `${started.stderr}\n${started.stdout}`.includes('Workspace not trusted')) {
          // A concurrent write can lose the trust entry between the check
          // above and the start. Trust the folder again and try once more.
          trustJobFolder(folder);
          started = runClaude(startArgs, CLAUDE_TIMEOUT_MS, folder);
        }
        if (started.status !== 0) {
          fail(`the session could not be started. ${oneLine(started.stderr) || oneLine(started.stdout)}`);
        }
        shortId = backgroundedShortId(started.stdout);
        const found = lookupSessionByFolder(folder, shortId);
        if (found.session === null) {
          fail(`the started session could not be found in the session list. ${found.error || 'Nothing was started that this call can name.'}`);
        }
        session = found.session;
      }
      saveRecord({
        job,
        project,
        baseCommit,
        sessionId: startSession && session !== null ? session.sessionId : null,
        agentId: startSession && session !== null ? session.id : null,
        startedAt: provisionalAt,
        lastActivityAt: new Date().toISOString(),
        taskTitle,
        phase: startSession ? 'running' : 'ready',
        reason: null,
        setup,
      });
    } catch (error) {
      const knownRef = shortId || (session !== null ? session.id : null);
      // The short id the start printed names the session directly, so
      // the stop never depends on the session list answering. Without
      // one the folder names it. A start that was cut off or read as
      // done may have left a session, so then the stop is proven too.
      // When it cannot be, the folder and record stay as a failed job
      // the operator can remove whole.
      let keepFailed = false;
      if (knownRef !== null) keepFailed = !stopByIdAndProve(knownRef);
      else if (started !== null) keepFailed = !stopSessionsInFolder(folder, started.status === 0 || started.status === null);
      if (keepFailed) {
        try {
          saveRecord({
            job,
            project,
            baseCommit,
            sessionId: session !== null ? session.sessionId : null,
            agentId: knownRef,
            startedAt: provisionalAt,
            lastActivityAt: new Date().toISOString(),
            taskTitle,
            phase: 'failed',
            reason: oneLine(error && error.message ? error.message : String(error)).slice(0, 200) || null,
            setup,
          });
        } catch { /* The starting record still names the job. */ }
      }
      if (!keepFailed) {
        removeJobArtifacts(job);
        try {
          withProjectLock(project, () => {
            git(bare, ['update-ref', '-d', `refs/cloud-base/${job}`]);
            git(bare, ['update-ref', '-d', `refs/heads/cloud/${job}`]);
          }, () => new Refusal('the shallow file stayed locked. Nothing was started.', 1));
        } catch { /* The refs may never have been made. */ }
      }
      if (keepFailed) {
        throw new Refusal(
          `${oneLine(error && error.message ? error.message : String(error))} The job was kept as failed on the server. Run bots cloud remove ${job} to remove it.`,
          error instanceof Refusal ? error.code : 1,
        );
      }
      throw error;
    }
    return {
      job,
      sessionId: startSession && session !== null ? session.sessionId : null,
      agentId: startSession && session !== null ? session.id : null,
      baseCommit,
      setup,
    };
  } finally {
    releaseJobLock();
  }
}

function jobData(record, status = null) {
  // Its copy is being checked out, so a git read there would only see half of it.
  if (record.starting === true) return { ...record, tipCommit: null, dirtyFiles: [], dirtyError: null, branches: [] };
  let folder;
  try {
    folder = checkedJobFolder(record.job);
  } catch (error) {
    return {
      ...record,
      tipCommit: null,
      dirtyFiles: [],
      dirtyError: oneLine(error && error.message ? error.message : String(error)),
      branches: [],
    };
  }
  const exists = fs.existsSync(folder);
  let dirty = [];
  let branches = [];
  let dirtyError = null;
  if (exists) {
    try {
      dirty = dirtyEntries(folder, false, status);
    } catch (error) {
      dirtyError = oneLine(error && error.message ? error.message : String(error));
    }
    try {
      branches = branchInfos(folder);
    } catch (error) {
      if (dirtyError === null) dirtyError = oneLine(error && error.message ? error.message : String(error));
    }
  }
  return {
    ...record,
    tipCommit: exists ? headCommit(folder) : null,
    dirtyFiles: dirty.map((entry) => entry.path),
    dirtyError,
    branches,
  };
}

/** The git status of one copy without blocking. Optional locks are off, so a list never blocks the commit of a working session. */
function readStatus(folder) {
  return new Promise((resolve) => {
    execFile('git', ['--no-optional-locks', '-C', folder, '-c', 'core.fsmonitor=false', ...STATUS_ARGS], {
      env: { ...process.env, GIT_CONFIG_NOSYSTEM: '1' },
      timeout: GIT_TIMEOUT_MS,
      killSignal: 'SIGKILL',
      maxBuffer: OUTPUT_CAP_BYTES * 4,
    }, (error, stdout, stderr) => resolve({ status: error ? 1 : 0, stdout, stderr }));
  });
}

/**
 * The rows of all jobs, read side by side. After a quiet night the disk
 * cache is empty and one large copy can take most of a minute, so one
 * after the other would add up. Each row is finished right after its own
 * status, so a copy that is made again meanwhile never gets an old answer.
 */
async function readJobRows(records) {
  const rows = new Array(records.length);
  let next = 0;
  const readNext = async () => {
    while (next < records.length) {
      const index = next;
      next += 1;
      const record = records[index];
      const folder = jobFolder(record.job);
      let isPlain = false;
      try { isPlain = record.starting !== true && fs.lstatSync(folder).isDirectory(); } catch { /* jobData names the reason. */ }
      rows[index] = jobData(record, isPlain ? await readStatus(folder) : null);
    }
  };
  await Promise.all(Array.from({ length: STATUS_READERS }, readNext));
  return rows;
}

async function verbListdata() {
  const loaded = loadRecords();
  const { broken } = loaded;
  // Before the sessions are read, so a start that ends now has its session in that answer.
  const records = loaded.records.map(withStartState).filter((record) => record !== null);
  const { sessions, error } = agentsSessions();
  return {
    containerStartedAt: containerStartedAt(),
    records: await readJobRows(records),
    broken,
    sessions: sessions.map((session) => withNeeds(session)),
    sessionsError: error,
  };
}

/**
 * The last answers of a session from its conversation file. The raw
 * log output is screen control text and carries no readable answer,
 * so only the text parts of assistant rows are read, the last three,
 * from a bounded tail of the file.
 */
function conversationAnswers(folder, sessionId) {
  if (sessionId === null) return { answers: [], error: null };
  const encoded = folder.replace(/[^A-Za-z0-9]/g, '-');
  const file = path.join(SERVER_HOME, '.claude', 'projects', encoded, `${sessionId}.jsonl`);
  if (!fs.existsSync(file)) return { answers: [], error: null };
  let handle;
  try {
    const size = fs.statSync(file).size;
    handle = fs.openSync(file, 'r');
    const start = Math.max(0, size - CONVERSATION_TAIL_BYTES);
    const length = size - start;
    const buffer = Buffer.alloc(length);
    fs.readSync(handle, buffer, 0, length, start);
    const lines = buffer.toString('utf8').split('\n');
    if (start > 0) lines.shift();
    const answers = [];
    for (const line of lines) {
      if (line.trim() === '') continue;
      let row;
      try {
        row = JSON.parse(line);
      } catch {
        continue;
      }
      if (!row || typeof row !== 'object' || Array.isArray(row)) continue;
      const message = row.message && typeof row.message === 'object' && !Array.isArray(row.message) ? row.message : null;
      const isAssistant = row.type === 'assistant' || (message !== null && message.role === 'assistant');
      if (!isAssistant) continue;
      let text = '';
      const content = message !== null ? message.content : row.content;
      if (typeof content === 'string') text = content;
      else if (Array.isArray(content)) {
        const parts = [];
        for (const part of content) {
          if (part && typeof part === 'object' && part.type === 'text' && typeof part.text === 'string') parts.push(part.text);
        }
        text = parts.join('\n');
      } else if (typeof row.text === 'string') text = row.text;
      const clean = stripControls(text).trim();
      if (clean !== '') answers.push(clean.slice(0, 4000));
    }
    return { answers: answers.slice(-3), error: null };
  } catch {
    return { answers: [], error: 'the last answers could not be read' };
  } finally {
    if (handle !== undefined) {
      try { fs.closeSync(handle); } catch { /* The read already answered. */ }
    }
  }
}

function verbShowdata(args) {
  const job = requireJob(args[0]);
  const record = withStartState(loadRecord(job));
  if (record === null) fail(`no such job ${job}. Run bots cloud list to see the jobs.`);
  const folder = checkedJobFolder(job);
  const exists = fs.existsSync(folder);
  const { sessions, error: sessionsError } = agentsSessions();
  const foundSession = sessionForRecord(record, sessions);
  const session = withNeeds(foundSession);
  const fullId = foundSession !== null && foundSession.sessionId !== null ? foundSession.sessionId : record.sessionId;
  const conversation = conversationAnswers(folder, fullId);
  return {
    containerStartedAt: containerStartedAt(),
    record: jobData(record),
    session,
    needs: session !== null ? session.needs : sessionNeeds(record.agentId),
    sessionsError,
    commits: exists && record.starting !== true ? commitsSince(folder, record.baseCommit) : [],
    answers: conversation.answers,
    answersError: conversation.error,
    setupTail: setupTail(record),
  };
}

function verbSession(args) {
  const job = requireJob(args[0]);
  const record = loadRecord(job);
  if (record === null) fail(`no such job ${job}. Run bots cloud list to see the jobs.`);
  const { sessions } = agentsSessions();
  const session = sessionForRecord(record, sessions);
  return {
    sessionId: session !== null && session.sessionId !== null ? session.sessionId : record.sessionId,
    agentId: session !== null && session.id !== null ? session.id : record.agentId,
    state: session !== null ? session.state : null,
  };
}

function verbStop(args) {
  const job = requireJob(args[0]);
  return withJobLock(job, () => {
    const record = loadRecord(job);
    if (record === null) fail(`no such job ${job}. Run bots cloud list to see the jobs.`);
    const { sessions } = agentsSessions();
    const session = sessionForRecord(record, sessions);
    const ref = sessionRefFor(record, sessions);
    // A row without a process has nothing left to stop.
    if (ref === null || (session !== null && session.pid === null)) return { job, stopped: false };
    const result = changeSession('stop', ref);
    if (!result.ok && !result.gone) fail(`the session could not be stopped. ${result.text}`);
    return { job, stopped: result.ok };
  }, 'being stopped or changed');
}

function waitRowWithoutPid(record, folder) {
  const deadline = Date.now() + SESSION_LOOKUP_MS;
  let lastError = null;
  for (;;) {
    const { sessions, error } = agentsSessions();
    if (error !== null) lastError = error;
    if (error === null) {
      const row = sessionForRecord(record, sessions);
      if (row === null || row.pid === null) return { ok: true, sessions, error: null };
    }
    if (Date.now() >= deadline) return { ok: false, sessions: [], error: lastError };
    sleepSync(SESSION_POLL_MS);
  }
}

/**
 * Reads the list after a resume until the same session id has a
 * process again. A new id in the folder means a copy started instead,
 * which is stopped and removed here and named to the caller.
 */
function lookupResumedSession(record, folder, beforeKeys) {
  const deadline = Date.now() + SESSION_LOOKUP_MS;
  let lastError = null;
  for (;;) {
    const { sessions, error } = agentsSessions();
    if (error !== null) lastError = error;
    if (error === null) {
      const inFolder = sessions.filter((entry) => sameFolder(entry.cwd, folder));
      const copies = inFolder.filter((entry) => entry.sessionId !== record.sessionId && !beforeKeys.has(sessionKey(entry)));
      const copy = newestSession(copies);
      if (copy !== null) {
        stopSessionQuiet(copy.id);
        changeSession('rm', copy.id);
        return { session: null, copy, error: lastError };
      }
      const same = inFolder.find((entry) => entry.sessionId === record.sessionId && entry.pid !== null && entry.sessionId !== null);
      if (same !== undefined) return { session: same, copy: null, error: lastError };
    }
    if (Date.now() >= deadline) return { session: null, copy: null, error: lastError };
    sleepSync(SESSION_POLL_MS);
  }
}

function verbTell(args) {
  const job = requireJob(args[0]);
  const announced = requireCount(args[1], 'the message byte count');
  const message = readStdinAll();
  if (message.length !== announced) refuse('the message that arrived does not match the announced byte count. Nothing was sent.');
  if (message.length === 0) refuse('the message that arrived is empty. Nothing was sent.');
  return withJobLock(job, () => {
    const record = loadRecord(job);
    if (record === null) fail(`no such job ${job}. Run bots cloud list to see the jobs.`);
    if (record.sessionId === null) fail(`job ${job} has no session to continue. Start a new job with the follow-up as its task.`);
    const folder = checkedJobFolder(job);
    if (!fs.existsSync(folder)) fail(`job ${job} has no copy on the server.`);
    const firstRead = agentsSessions();
    if (firstRead.error !== null) {
      fail(`the session list could not be read. Nothing was sent. ${firstRead.error}`);
    }
    const session = sessionForRecord(record, firstRead.sessions);
    // A row with a process that works or asks must be answered in its
    // terminal. A row without a process has no process whatever its
    // state says, so it may be continued.
    if (session !== null && session.pid !== null && (session.state === 'working' || session.state === 'blocked')) {
      throw new Refusal(`job ${job} is still ${session.state === 'blocked' ? 'asking' : 'working'}. Run bots cloud open ${job} to answer it there.`, 2);
    }
    const shortRef = session !== null && session.id !== null ? session.id : record.agentId;
    if (shortRef !== null) stopSessionQuiet(shortRef);
    const stoppedWait = waitRowWithoutPid(record, folder);
    if (!stoppedWait.ok) {
      if (stoppedWait.error !== null) fail(`the session list could not be read. Nothing was sent. ${stoppedWait.error}`);
      const waitingNeeds = sessionNeeds(shortRef || record.agentId);
      fail(`job ${job} still has a session process.${waitingNeeds !== null ? ` It needs ${waitingNeeds}.` : ''} Run bots cloud open ${job} to answer it there.`);
    }
    let promptArgument = message.toString('utf8');
    if (message.length > LARGE_TASK_BYTES) {
      // A large message does not fit in one argument, so it rides in a
      // file beside the record and the prompt names that file.
      const messageFile = jobMessagePath(job);
      fs.writeFileSync(messageFile, message, { mode: 0o600 });
      promptArgument = `@${messageFile}\nRead that file completely and act on it.`;
    }
    const beforeKeys = new Set(stoppedWait.sessions.map((entry) => sessionKey(entry)));
    // No flags on a resume. Flags start a copy under a new id, and a
    // copy loses the saved options, the permission mode among them.
    const resumed = runClaude([
      '--bg', '--resume', record.sessionId,
      '--', promptArgument,
    ], CLAUDE_TIMEOUT_MS, folder);
    if (resumed.status !== 0) {
      const resumeNeeds = sessionNeeds(shortRef || record.agentId);
      fail(`the session could not be continued.${resumeNeeds !== null ? ` It needs ${resumeNeeds}.` : ''} ${oneLine(resumed.stderr) || oneLine(resumed.stdout)}`);
    }
    const found = lookupResumedSession(record, folder, beforeKeys);
    if (found.copy !== null) {
      fail(`a copy of the session started instead of the session itself. The copy was stopped and removed. Nothing was recorded. Run bots cloud list to see the job.`);
    }
    if (found.session === null) {
      // A session that wakes only to wait again, for a login among
      // other things, never gains a process. Its needs line names
      // the wait, so the failure says that instead of only timing out.
      const waitingNeeds = sessionNeeds(shortRef || record.agentId);
      fail(`the continued session could not be found with a process in the session list.${waitingNeeds !== null ? ` It needs ${waitingNeeds}.` : ''} ${found.error || 'Run bots cloud list to see the job.'}`);
    }
    record.sessionId = found.session.sessionId;
    record.agentId = found.session.id;
    record.lastActivityAt = new Date().toISOString();
    saveRecord(record);
    return { job, sessionId: record.sessionId, agentId: record.agentId };
  });
}

function verbFetchinfo(args) {
  const job = requireJob(args[0]);
  const record = loadRecord(job);
  if (record === null) fail(`no such job ${job}. Run bots cloud list to see the jobs.`);
  const folder = checkedJobFolder(job);
  if (!fs.existsSync(folder)) fail(`job ${job} has no copy on the server.`);
  return {
    job,
    baseCommit: record.baseCommit,
    tipCommit: headCommit(folder),
    dirtyFiles: dirtyFiles(folder),
    otherBranches: branchInfos(folder).filter((branch) => !branch.current && branch.commitsNotInHead > 0).map((branch) => branch.name),
  };
}

function verbFetchpack(args) {
  const job = requireJob(args[0]);
  const baseCommit = requireSha(args[1], 'the base commit');
  const announced = requireSha(args[2], 'the announced tip');
  const record = loadRecord(job);
  if (record === null) fail(`no such job ${job}. Run bots cloud list to see the jobs.`);
  if (record.baseCommit !== baseCommit) fail('the base commit changed on the server. Run bots cloud fetch again.');
  const folder = checkedJobFolder(job);
  const tip = headCommit(folder);
  if (tip !== announced) fail('the job moved on the server. Run bots cloud fetch again.');
  if (tip === baseCommit) fail('there is nothing to fetch for this job.');
  fs.mkdirSync(AGENTS_ROOT, { recursive: true });
  const temp = path.join(AGENTS_ROOT, `.fetch-${randomBytes(8).toString('hex')}.bundle`);
  try {
    gitOk(folder, ['bundle', 'create', temp, `${baseCommit}..HEAD`], 'packing the fetched commits', { timeout: TRANSFER_TIMEOUT_MS });
    // The bundle goes out in chunks, so a large fetch never stands
    // whole in memory on either side of the connection.
    const handle = fs.openSync(temp, 'r');
    try {
      const buffer = Buffer.alloc(64 * 1024);
      for (;;) {
        const read = fs.readSync(handle, buffer, 0, buffer.length, null);
        if (read === 0) break;
        process.stdout.write(buffer.subarray(0, read));
      }
    } finally {
      fs.closeSync(handle);
    }
  } finally {
    try { fs.rmSync(temp, { force: true }); } catch { /* A leftover temp file names no job. */ }
  }
  return null;
}

/** The identity a removal was asked about, so a swapped record cannot pass under a fingerprint taken from another one. */
function recordIdentity(record) {
  if (record === null) return 'none';
  return JSON.stringify([
    record.job, record.project, record.baseCommit, record.sessionId, record.agentId,
    record.startedAt, record.lastActivityAt, record.phase, record.reason,
  ]);
}

/** The files of a plain folder with no git read, for a job folder without a record or a start cut before its checkout. */
function plainFolderEntries(folder) {
  const entries = [];
  const visit = (rel) => {
    let names = [];
    try {
      names = fs.readdirSync(rel === '' ? folder : path.join(folder, rel));
    } catch (error) {
      fail(`${oneLine(rel) || 'the job folder'} could not be read. Nothing was removed. ${oneLine(error.message)}`);
    }
    for (const name of names.sort()) {
      if (rel === '' && name === '.git') continue;
      const child = rel === '' ? name : `${rel}/${name}`;
      let info;
      try {
        info = fs.lstatSync(path.join(folder, child));
      } catch (error) {
        fail(`${oneLine(child)} could not be read. Nothing was removed. ${oneLine(error.message)}`);
      }
      if (info.isDirectory()) visit(child);
      else entries.push({ path: child, status: '??', hash: hashChangedFile(folder, child) });
    }
  };
  visit('');
  return entries;
}

/**
 * The removal facts in the fixed order the Mac hashes, so both sides
 * agree on what changed. Every ref, every stash, every linked
 * worktree and the content hash of every changed file take part, and
 * any failed git read refuses instead of reading as empty. A folder
 * with no record still has facts, read plainly when git cannot read
 * it, so removal can name its work and clean it up. The same holds
 * for a start that was cut before its checkout, whose copy has no
 * commit yet.
 */
function removeFacts(job) {
  const record = loadRecord(job);
  const folder = checkedJobFolder(job);
  const exists = fs.existsSync(folder);
  if (record === null && !exists) fail(`no such job ${job}. Run bots cloud list to see the jobs.`);
  let identity = recordIdentity(record);
  if (record === null && exists) {
    try {
      const info = fs.statSync(folder);
      identity = `folder:${info.ino}:${info.ctimeMs}`;
    } catch {
      identity = 'folder:unknown';
    }
  }
  let refs = [];
  let changed = [];
  let head = null;
  let stashes = [];
  let worktrees = [];
  let readWithGit = false;
  const loose = record === null || record.phase === 'starting';
  if (exists && fs.existsSync(path.join(folder, '.git'))) {
    const probe = git(folder, ['rev-parse', '--git-dir']);
    if (probe.status === 0) {
      readWithGit = true;
      refs = refList(folder);
      changed = dirtyEntries(folder, true, null, readSetupMade(job));
      if (record !== null) changed = withoutThrowaway(folder, record.baseCommit, changed);
      head = loose ? headCommit(folder) : strictHeadCommit(folder);
      stashes = stashShas(folder);
      worktrees = worktreeInfos(folder);
    } else if (!loose) {
      // A recorded copy whose git read fails must never read as clean.
      refList(folder);
    }
  }
  if (exists && !readWithGit && loose) {
    changed = plainFolderEntries(folder);
  }
  return {
    identity,
    refs,
    branches: refs.filter((entry) => entry.ref.startsWith('refs/heads/')).map((entry) => [entry.ref.slice('refs/heads/'.length), entry.sha]),
    dirty: changed.filter((entry) => entry.status !== '!!'),
    ignored: changed.filter((entry) => entry.status === '!!'),
    head,
    stashes,
    worktrees,
  };
}

function removeFingerprint(facts) {
  const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  const canonical = JSON.stringify({
    identity: facts.identity || 'none',
    refs: facts.refs.map((entry) => [entry.ref, entry.sha]).sort((a, b) => byText(a[0], b[0]) || byText(a[1], b[1])),
    head: facts.head,
    stashes: facts.stashes.slice().sort(),
    dirty: facts.dirty.map((entry) => [entry.path, entry.hash]).sort((a, b) => byText(a[0], b[0])),
    ignored: facts.ignored.map((entry) => [entry.path, entry.hash]).sort((a, b) => byText(a[0], b[0])),
    worktrees: facts.worktrees.map((tree) => ({
      path: tree.path,
      head: tree.head,
      dirty: tree.dirty.map((entry) => [entry.path, entry.hash]).sort((a, b) => byText(a[0], b[0])),
    })).sort((a, b) => byText(a.path, b.path)),
  });
  return createHash('sha256').update(canonical).digest('hex');
}

function verbRemoveinfo(args) {
  const job = requireJob(args[0]);
  const record = loadRecord(job);
  const folder = checkedJobFolder(job);
  if (record === null && !fs.existsSync(folder)) fail(`no such job ${job}. Run bots cloud list to see the jobs.`);
  const facts = removeFacts(job);
  return {
    job,
    baseCommit: record !== null ? record.baseCommit : null,
    phase: record !== null ? record.phase : null,
    recordIdentity: facts.identity,
    head: facts.head,
    stash: facts.stashes.length > 0 ? facts.stashes[0] : null,
    stashes: facts.stashes,
    refs: facts.refs,
    branches: facts.branches.map(([name, sha]) => ({ name, sha })),
    dirtyFiles: facts.dirty.map((entry) => entry.path),
    dirty: facts.dirty,
    ignoredFiles: facts.ignored.map((entry) => entry.path),
    ignored: facts.ignored,
    worktrees: facts.worktrees.map((tree) => ({
      path: tree.path,
      head: tree.head,
      dirtyFiles: tree.dirty.map((entry) => entry.path),
      dirty: tree.dirty,
    })),
    fingerprint: removeFingerprint(facts),
  };
}

/**
 * Stops the job session and proves that it ended. A session that keeps
 * working can still write commits, so nothing is compared or removed
 * while it runs.
 */
function stopAndProve(record, folder) {
  const initial = agentsSessions();
  const targets = new Set();
  const addTarget = (session) => {
    if (session === null) return;
    const ref = session.id || session.sessionId;
    if (ref !== null) targets.add(ref);
  };
  if (record !== null) {
    const matched = sessionForRecord(record, initial.sessions);
    if (matched !== null && matched.pid !== null) addTarget(matched);
    else if (matched === null) {
      const ref = record.agentId || record.sessionId;
      if (ref !== null) targets.add(ref);
    }
  }
  for (const session of initial.sessions) {
    if (sameFolder(session.cwd, folder) && session.pid !== null) addTarget(session);
  }
  if (initial.error !== null && record !== null) {
    const ref = record.agentId || record.sessionId;
    if (ref !== null) targets.add(ref);
  }
  // A row without a pid has no process, whatever its state says. Only
  // rows with a process are stopped here, and the proof below waits
  // for no row in the folder to hold one.
  for (const ref of targets) {
    const stopped = changeSession('stop', ref);
    if (!stopped.ok && !stopped.gone) {
      fail(`the session could not be stopped. Nothing was removed. ${stopped.text}`);
    }
  }
  const deadline = Date.now() + SESSION_LOOKUP_MS;
  let lastError = null;
  for (;;) {
    const current = agentsSessions();
    if (current.error !== null) lastError = current.error;
    if (current.error === null) {
      const inFolder = current.sessions.filter((entry) => sameFolder(entry.cwd, folder) && entry.pid !== null);
      if (inFolder.length === 0) return;
    }
    if (Date.now() >= deadline) {
      if (lastError !== null) fail(`the session list could not be read, so the stop could not be proved. Nothing was removed. ${lastError}`);
      fail('the session did not stop. Nothing was removed. Run bots cloud stop, then run the remove again.');
    }
    sleepSync(SESSION_POLL_MS);
  }
}

/**
 * Ends what still runs inside a job folder. A helper of the session can
 * outlive it, write its last state after the removal and so bring the
 * folder back as a job that does not exist. The service that serves all
 * jobs is started from one of them, so it is left alone wherever it runs.
 */
function endProcessesIn(folder) {
  const inside = () => {
    let names = [];
    try { names = fs.readdirSync('/proc'); } catch { return []; }
    return names.filter((name) => /^[0-9]+$/.test(name) && Number(name) !== process.pid).map(Number).filter((pid) => {
      try { if (!`${fs.readlinkSync(`/proc/${pid}/cwd`)}/`.startsWith(`${folder}/`)) return false; } catch { return false; }
      const words = commandArgs(pid) ?? [];
      return !words.some((word, index) => word === 'daemon' && words[index + 1] === 'run');
    });
  };
  for (const signal of ['SIGTERM', 'SIGKILL']) {
    const deadline = Date.now() + 5_000;
    for (const pid of inside()) {
      try { process.kill(pid, signal); } catch { /* It ended by itself. */ }
    }
    while (inside().length > 0 && Date.now() < deadline) sleepSync(100);
  }
}

function verbRemove(args) {
  const job = requireJob(args[0]);
  const expected = args[1];
  if (typeof expected !== 'string' || !/^[0-9a-f]{64}$/.test(expected)) refuse('the removal check that arrived is not valid. Nothing was removed.');
  return withJobLock(job, () => {
    const record = loadRecord(job);
    const folder = checkedJobFolder(job);
    if (record === null && !fs.existsSync(folder)) fail(`no such job ${job}. Run bots cloud list to see the jobs.`);
    stopAndProve(record, folder);
    const current = removeFingerprint(removeFacts(job));
    if (current !== expected) {
      throw new Refusal('the job changed on the server. Nothing was removed. Run bots cloud list and try again.');
    }
    const { sessions } = agentsSessions();
    const shortRefs = new Set();
    if (record !== null) {
      const shortRef = shortRefFor(record, sessions);
      if (shortRef !== null) shortRefs.add(shortRef);
    }
    for (const session of sessions) {
      if (sameFolder(session.cwd, folder) && session.id !== null) shortRefs.add(session.id);
    }
    for (const shortRef of shortRefs) {
      const removedEntry = changeSession('rm', shortRef);
      if (!removedEntry.ok && !removedEntry.gone) {
        fail(`the session entry could not be removed. Nothing was removed. ${removedEntry.text}`);
      }
    }
    if (fs.existsSync(folder)) {
      endProcessesIn(fs.realpathSync(folder));
      fs.rmSync(folder, { recursive: true, force: true });
    }
    try { removeTrust(folder); } catch { /* A broken settings file must not half remove a job. */ }
    removeJobFiles(job);
    fs.rmSync(recordPath(job), { force: true });
    if (record !== null && record.project !== null) {
      const bare = barePath(record.project);
      if (fs.existsSync(bare)) {
        withProjectLock(record.project, () => {
          git(bare, ['update-ref', '-d', `refs/cloud-base/${job}`]);
          git(bare, ['update-ref', '-d', `refs/heads/cloud/${job}`]);
        });
      }
    }
    if (job === 'app') {
      try { fs.rmSync(path.join(AGENTS_ROOT, APP_ON_FILE), { force: true }); } catch { /* The switch file is gone either way. */ }
    }
    return { job, removed: true };
  }, 'being removed or changed');
}

function commandArgs(pid) {
  try {
    return fs.readFileSync(path.join('/proc', String(pid), 'cmdline'), 'utf8').split('\0').filter(Boolean);
  } catch {
    return null;
  }
}

function appProcessRunning() {
  // One argument must be remote-control itself. A plain text search
  // would also match this program, whose own text names the command.
  const pidFile = path.join(AGENTS_ROOT, APP_PID_FILE);
  try {
    const pid = Number(fs.readFileSync(pidFile, 'utf8').trim());
    if (Number.isInteger(pid) && pid > 0 && pid !== process.pid) {
      const args = commandArgs(pid);
      if (args !== null) {
        if (args.includes('remote-control')) return true;
      } else {
        try {
          process.kill(pid, 0);
          return true;
        } catch {
          // That pid is gone, so the table scan below answers.
        }
      }
    }
  } catch {
    // No readable pid file; the process table below answers.
  }
  try {
    for (const name of fs.readdirSync('/proc')) {
      if (!/^[0-9]+$/.test(name) || Number(name) === process.pid) continue;
      const args = commandArgs(Number(name));
      if (args !== null && args.includes('remote-control')) return true;
    }
  } catch {
    // A local run has no process table to read.
  }
  return false;
}

/**
 * Names the project MCP servers of the app copy as disabled in its
 * trust entry. The app server command takes no strict config option,
 * so this list is the only way its sessions start without stopping
 * to ask for approval of those servers.
 */
function disableAppMcpServers() {
  const folder = jobFolder('app');
  const file = path.join(folder, '.mcp.json');
  if (!fs.existsSync(file)) return;
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    fail('the MCP list in the app copy could not be read. Nothing was switched on.');
  }
  const servers = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed.mcpServers : null;
  if (!servers || typeof servers !== 'object' || Array.isArray(servers)) {
    fail('the MCP list in the app copy could not be read. Nothing was switched on.');
  }
  const names = Object.keys(servers);
  withTrustLock(() => {
    const trust = readTrust();
    const current = trust.projects[folder] && typeof trust.projects[folder] === 'object' ? trust.projects[folder] : {};
    trust.projects[folder] = { ...current, hasTrustDialogAccepted: true, disabledMcpjsonServers: names };
    writeTrust(trust);
  });
}

function verbApp(args) {
  const action = args[0];
  const onFile = path.join(AGENTS_ROOT, APP_ON_FILE);
  if (action === 'off') {
    fs.rmSync(onFile, { force: true });
    return { appOn: false, processRunning: appProcessRunning(), logTail: [] };
  }
  if (action === 'status') {
    let logTail = [];
    try {
      logTail = cleanLines(fs.readFileSync(path.join(AGENTS_ROOT, APP_LOG_FILE), 'utf8'), 10);
    } catch {
      logTail = [];
    }
    return { appOn: fs.existsSync(onFile), processRunning: appProcessRunning(), logTail };
  }
  if (action !== 'on') fail('the app switch takes on, off or status.');
  const auth = claudeAuth();
  if (!auth.loggedIn || !auth.fullLogin) {
    fail('the Claude login on the server is not a full login. Log in on the server with a full login, then run the switch again.');
  }
  disableAppMcpServers();
  fs.mkdirSync(AGENTS_ROOT, { recursive: true });
  fs.writeFileSync(onFile, `${new Date().toISOString()}\n`, { mode: 0o600 });
  return { appOn: true, processRunning: appProcessRunning(), logTail: [] };
}

const HANDLERS = {
  check: verbCheck,
  pack: verbPack,
  packbase: verbPackbase,
  start: verbStart,
  listdata: verbListdata,
  showdata: verbShowdata,
  session: verbSession,
  stop: verbStop,
  tell: verbTell,
  fetchinfo: verbFetchinfo,
  fetchpack: verbFetchpack,
  removeinfo: verbRemoveinfo,
  remove: verbRemove,
  app: verbApp,
};

/** The words after the program name in both run shapes, file and text. */
function verbArgs() {
  const argv = process.argv;
  const fromFile = typeof argv[1] === 'string' && argv[1].endsWith('.cjs');
  return fromFile ? argv.slice(2) : argv.slice(1);
}

async function main() {
  const [verb, ...args] = verbArgs();
  if (!VERBS.has(verb) || HANDLERS[verb] === undefined) {
    process.stderr.write('cloud-server: that verb is not known.\n');
    process.exitCode = 2;
    return;
  }
  try {
    const result = await HANDLERS[verb](args);
    if (result !== null) process.stdout.write(`${JSON.stringify(result)}\n`);
  } catch (error) {
    if (error instanceof Refusal) {
      process.stderr.write(`cloud-server: ${stripControls(error.message)}\n`);
      process.exitCode = error.code;
      return;
    }
    process.stderr.write(`cloud-server: ${oneLine(error && error.message ? error.message : String(error))}\n`);
    process.exitCode = 1;
  }
}

// The Mac sends this text to node -e, where no main module exists, so it always runs.
main();
