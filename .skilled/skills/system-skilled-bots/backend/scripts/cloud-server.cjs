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
// refused call exits 2 and a failed call exits 1, and a failed start
// removes the job folder and record it made, so a broken connection
// leaves one job or none.
//
// The agents root and the home folder are fixed in the container. A
// test sets them through environment variables, because a local run has
// neither folder and must still prove the same paths.
//
// Usage: node -e '<this text>' <verb> [args], or node cloud-server.cjs
// <verb> [args] for a local run. Exit 0 done, 1 failed, 2 refused.

const { spawnSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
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
const SESSION_LOOKUP_MS = 10_000;
const SESSION_POLL_MS = 200;
const CLAUDE_TIMEOUT_MS = 30_000;
const AUTH_TIMEOUT_MS = 15_000;
const OUTPUT_CAP_BYTES = 1024 * 1024;
const APPEND_PROMPT = 'Commit your finished work on the current branch. Do not push. There is no remote. End with a report.';
const IGNORED_LOSS_EXCLUDED_DIRS = new Set(['node_modules', 'dist', '__pycache__', '.venv']);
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

/** The first lines of a text, with control signs removed and empty lines dropped. */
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
 * cross. The wait is bounded, and a folder older than the bound is
 * treated as left over from a dead holder.
 */
function withTrustLock(action) {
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
          fs.rmSync(lock, { recursive: true, force: true });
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

function stopSessionsInFolder(folder) {
  const { sessions } = agentsSessions();
  for (const session of sessions) {
    if (!sameFolder(session.cwd, folder)) continue;
    const ref = session.id || session.sessionId;
    if (ref !== null) stopSessionQuiet(ref);
  }
}

/**
 * Takes the per job tell lock beside the records. Two tells at once
 * would both pass the state check and resume the same session, so
 * the second one refuses while the first runs. A lock left by a dead
 * holder is taken over after two minutes.
 */
function withJobLock(job, action) {
  fs.mkdirSync(recordsDir(), { recursive: true });
  const lock = path.join(recordsDir(), `${job}.tell.lock`);
  let taken = false;
  for (let attempt = 0; attempt < 2 && !taken; attempt += 1) {
    try {
      fs.mkdirSync(lock);
      taken = true;
    } catch (error) {
      if (!error || error.code !== 'EEXIST') throw error;
      let stale = false;
      try {
        stale = Date.now() - fs.statSync(lock).mtimeMs > 120_000;
      } catch {
        stale = false;
      }
      if (stale) {
        try { fs.rmSync(lock, { recursive: true, force: true }); } catch { /* The retry below answers. */ }
        continue;
      }
      throw new Refusal(`job ${job} is already being told on the server. Wait for that follow-up, then run the tell again.`, 2);
    }
  }
  if (!taken) throw new Refusal(`job ${job} is already being told on the server. Wait for that follow-up, then run the tell again.`, 2);
  try {
    fs.writeFileSync(path.join(lock, 'pid'), `${process.pid}\n`, { mode: 0o600 });
    return action();
  } finally {
    try {
      const holder = fs.readFileSync(path.join(lock, 'pid'), 'utf8').trim();
      if (holder === String(process.pid)) fs.rmSync(lock, { recursive: true, force: true });
    } catch { /* A lock without our pid is not ours to release. */ }
  }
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
  if (info.isDirectory()) return 'directory';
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

/**
 * Every changed file with a hash of its content. A failed git call is a
 * refusal here, because a caller that removes or fetches a job must
 * never read a broken copy as a clean one. No count is capped.
 */
function dirtyEntries(folder, includeIgnored = false) {
  const args = ['status', '--porcelain=v1', '-z', '--untracked-files=all'];
  if (includeIgnored) args.push('--ignored=matching');
  const result = git(folder, args);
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
    if (xy.startsWith('!!') && name.split('/').some((segment) => IGNORED_LOSS_EXCLUDED_DIRS.has(segment))) continue;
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
      const count = git(folder, ['rev-list', '--count', name, '--not', 'HEAD']);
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
  return files.some((file) => {
    try { return fs.existsSync(file) && fs.statSync(file).size > 0; } catch { return false; }
  });
}

function stopSessionQuiet(ref) {
  if (!ref || !isSafeSegment(ref)) return;
  runClaude(['stop', ref], AUTH_TIMEOUT_MS);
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
  try { fs.rmSync(jobTaskPath(job), { force: true }); } catch { /* Nothing else names this job. */ }
  try { fs.rmSync(jobMessagePath(job), { force: true }); } catch { /* Nothing else names this job. */ }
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

/**
 * Changes the shallow file under a lock beside it, written to a temp
 * file and renamed, because two starts at once must not lose a line.
 */
function withShallowLock(bare, action) {
  const lock = path.join(bare, 'shallow.lock');
  const deadline = Date.now() + 30_000;
  let handle = null;
  while (handle === null) {
    try {
      handle = fs.openSync(lock, 'wx');
      fs.writeFileSync(handle, `${process.pid}\n`);
    } catch (error) {
      if (!error || error.code !== 'EEXIST') throw error;
      try {
        if (Date.now() - fs.statSync(lock).mtimeMs > 60_000) {
          fs.rmSync(lock, { force: true });
          continue;
        }
      } catch {
        // The holder just released it. Try again.
      }
      if (Date.now() >= deadline) fail('the shallow file stayed locked. Nothing was started.');
      sleepSync(50);
    }
  }
  try {
    return action();
  } finally {
    try { fs.closeSync(handle); } catch { /* The lock name goes below either way. */ }
    try { fs.rmSync(lock, { force: true }); } catch { /* Nothing else names this lock. */ }
  }
}

function writeShallow(bare, lines) {
  const temp = `${shallowPath(bare)}.tmp-${process.pid}-${randomBytes(6).toString('hex')}`;
  fs.writeFileSync(temp, `${lines.join('\n')}\n`, { mode: 0o600 });
  fs.renameSync(temp, shallowPath(bare));
}

function addToShallow(bare, sha) {
  withShallowLock(bare, () => {
    const lines = readShallow(bare);
    if (!lines.includes(sha)) lines.push(sha);
    writeShallow(bare, lines);
  });
}

function removeFromShallow(bare, sha) {
  withShallowLock(bare, () => {
    writeShallow(bare, readShallow(bare).filter((line) => line !== sha));
  });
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
  const present = bareCommitExists(bare, announced);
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
 * base ref land only after the pack checks out.
 */
function verbPack(args) {
  const project = requireProject(args[0]);
  const job = requireJob(args[1]);
  const commit = requireSha(args[2], 'the announced commit');
  if (args[3] !== 'none') requireSha(args[3], 'the announced base');
  const bare = barePath(project);
  ensureBare(bare);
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
  addToShallow(bare, commit);
  gitOk(bare, ['update-ref', `refs/cloud-base/${job}`, commit], 'recording the job base');
  const checked = git(bare, ['fsck', '--connectivity-only'], { timeout: CHECKOUT_TIMEOUT_MS });
  if (checked.status !== 0) {
    try { git(bare, ['update-ref', '-d', `refs/cloud-base/${job}`]); } catch { /* The ref may already be gone. */ }
    try { removeFromShallow(bare, commit); } catch { /* The failed ref is what candidates read. */ }
    fail(`the stored package does not check out in the bare repository. ${oneLine(checked.stderr || '') || oneLine(checked.stdout || '')}`);
  }
  return { project, job, commit };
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
  if (gitName === '' || gitName.length > 200 || gitMail === '' || gitMail.length > 320 || /[\s<>]/.test(gitMail)) {
    refuse('the git name or mail that arrived is not valid. Nothing was started.');
  }
  const task = stdin.subarray(at + 1);
  if (task.length !== announced) refuse('the task that arrived does not match the announced byte count. Nothing was started.');
  return { gitName, gitMail, task };
}

function verbStart(args) {
  const project = requireProject(args[0]);
  const job = requireJob(args[1]);
  const baseCommit = requireSha(args[2], 'the base commit');
  const announced = requireCount(args[3], 'the task byte count');
  const startSession = args[4] === '1';
  if (args[4] !== '0' && args[4] !== '1') refuse('the start flag that arrived is not valid.');
  const { gitName, gitMail, task } = parseStartHeader(readStdinAll(), announced);
  if (startSession && task.length === 0) refuse('the task that arrived is empty. Nothing was started.');
  const bare = barePath(project);
  if (!fs.existsSync(bare) || !bareCommitExists(bare, baseCommit)) {
    fail('the bare repository does not hold the announced commit. Send the package first.');
  }
  fs.mkdirSync(jobsDir(), { recursive: true });
  fs.mkdirSync(recordsDir(), { recursive: true });
  const folder = jobFolder(job);
  try {
    fs.mkdirSync(folder);
  } catch (error) {
    if (error && error.code === 'EEXIST') throw new Refusal(`job ${job} already exists on the server. Run bots cloud list to see it.`);
    throw error;
  }
  let session = null;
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
    if (fs.existsSync(shallowPath(bare))) {
      fs.copyFileSync(shallowPath(bare), path.join(folder, '.git', 'shallow'));
    }
    gitOk(folder, ['checkout', '-q', '-b', `cloud/${job}`, baseCommit], 'checking out the job branch', { timeout: CHECKOUT_TIMEOUT_MS });
    gitOk(folder, ['config', 'user.name', gitName], 'setting the git name');
    gitOk(folder, ['config', 'user.email', gitMail], 'setting the git mail');
    gitOk(folder, ['config', 'gc.auto', '0'], 'turning off automatic cleanup in the job copy');
    gitOk(folder, ['config', 'maintenance.auto', 'false'], 'turning off automatic maintenance in the job copy');
    addToShallow(bare, baseCommit);
    gitOk(bare, ['update-ref', `refs/cloud-base/${job}`, baseCommit], 'recording the job base');
    trustJobFolder(folder);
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
      const startArgs = [
        '--bg', '--name', job, '--permission-mode', 'auto',
        '--settings', SETTINGS_JSON,
        '--append-system-prompt', APPEND_PROMPT,
        '--', promptArgument,
      ];
      let started = runClaude(startArgs, CLAUDE_TIMEOUT_MS, folder);
      if (started.status !== 0 && `${started.stderr}\n${started.stdout}`.includes('Workspace not trusted')) {
        // A concurrent write can lose the trust entry between the check
        // above and the start. Trust the folder again and try once more.
        trustJobFolder(folder);
        started = runClaude(startArgs, CLAUDE_TIMEOUT_MS, folder);
      }
      if (started.status !== 0) {
        fail(`the session could not be started. ${oneLine(started.stderr) || oneLine(started.stdout)}`);
      }
      const found = lookupSessionByFolder(folder, backgroundedShortId(started.stdout));
      if (found.session === null) {
        stopSessionsInFolder(folder);
        fail(`the started session could not be found in the session list. ${found.error || 'Nothing was started that this call can name.'}`);
      }
      session = found.session;
    }
    const firstLine = task.toString('utf8').split('\n').map((line) => line.trim()).find(Boolean) || '';
    const now = new Date().toISOString();
    saveRecord({
      job,
      project,
      baseCommit,
      sessionId: startSession && session !== null ? session.sessionId : null,
      agentId: startSession && session !== null ? session.id : null,
      startedAt: now,
      lastActivityAt: now,
      taskTitle: stripControls(firstLine).slice(0, 80),
    });
  } catch (error) {
    stopSessionsInFolder(folder);
    if (session !== null && session.id !== null) stopSessionQuiet(session.id);
    removeJobArtifacts(job);
    try { git(bare, ['update-ref', '-d', `refs/cloud-base/${job}`]); } catch { /* The ref may never have been made. */ }
    try { git(bare, ['update-ref', '-d', `refs/heads/cloud/${job}`]); } catch { /* The branch may never have been made. */ }
    throw error;
  }
  return {
    job,
    sessionId: startSession && session !== null ? session.sessionId : null,
    agentId: startSession && session !== null ? session.id : null,
    baseCommit,
  };
}

function jobData(record, sessions) {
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
      dirty = dirtyEntries(folder);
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

function verbListdata() {
  const { records, broken } = loadRecords();
  const { sessions, error } = agentsSessions();
  return {
    containerStartedAt: containerStartedAt(),
    records: records.map((record) => jobData(record, sessions)),
    broken,
    sessions,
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
  const record = loadRecord(job);
  if (record === null) fail(`no such job ${job}. Run bots cloud list to see the jobs.`);
  const folder = checkedJobFolder(job);
  const exists = fs.existsSync(folder);
  const { sessions, error: sessionsError } = agentsSessions();
  const session = sessionForRecord(record, sessions);
  const fullId = session !== null && session.sessionId !== null ? session.sessionId : record.sessionId;
  const conversation = conversationAnswers(folder, fullId);
  return {
    containerStartedAt: containerStartedAt(),
    record: jobData(record, sessions),
    session,
    sessionsError,
    commits: exists ? commitsSince(folder, record.baseCommit) : [],
    answers: conversation.answers,
    answersError: conversation.error,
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
  const record = loadRecord(job);
  if (record === null) fail(`no such job ${job}. Run bots cloud list to see the jobs.`);
  const { sessions } = agentsSessions();
  const ref = sessionRefFor(record, sessions);
  if (ref === null) return { job, stopped: false };
  const result = runClaude(['stop', ref], AUTH_TIMEOUT_MS);
  if (result.status !== 0) fail(`the session could not be stopped. ${oneLine(result.stderr) || oneLine(result.stdout)}`);
  return { job, stopped: true };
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
        runClaude(['rm', copy.id], AUTH_TIMEOUT_MS);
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
      fail(`job ${job} still has a session process. Run bots cloud open ${job} to answer it there.`);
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
    if (resumed.status !== 0) fail(`the session could not be continued. ${oneLine(resumed.stderr) || oneLine(resumed.stdout)}`);
    const found = lookupResumedSession(record, folder, beforeKeys);
    if (found.copy !== null) {
      fail(`a copy of the session started instead of the session itself. The copy was stopped and removed. Nothing was recorded. Run bots cloud list to see the job.`);
    }
    if (found.session === null) {
      fail(`the continued session could not be found with a process in the session list. ${found.error || 'Run bots cloud list to see the job.'}`);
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

/**
 * The removal facts in the fixed order the Mac hashes, so both sides
 * agree on what changed. Every ref, every stash, every linked
 * worktree and the content hash of every changed file take part, and
 * any failed git read refuses instead of reading as empty.
 */
function removeFacts(job) {
  const record = loadRecord(job);
  if (record === null) fail(`no such job ${job}. Run bots cloud list to see the jobs.`);
  const folder = checkedJobFolder(job);
  const exists = fs.existsSync(folder);
  const refs = exists ? refList(folder) : [];
  const changed = exists ? dirtyEntries(folder, true) : [];
  return {
    refs,
    branches: refs.filter((entry) => entry.ref.startsWith('refs/heads/')).map((entry) => [entry.ref.slice('refs/heads/'.length), entry.sha]),
    dirty: changed.filter((entry) => entry.status !== '!!'),
    ignored: changed.filter((entry) => entry.status === '!!'),
    head: exists ? strictHeadCommit(folder) : null,
    stashes: exists ? stashShas(folder) : [],
    worktrees: exists ? worktreeInfos(folder) : [],
  };
}

function removeFingerprint(facts) {
  const { createHash } = require('node:crypto');
  const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  const canonical = JSON.stringify({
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
  if (record === null) fail(`no such job ${job}. Run bots cloud list to see the jobs.`);
  const facts = removeFacts(job);
  return {
    job,
    baseCommit: record.baseCommit,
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
  const hasSession = record.sessionId !== null || (record.agentId !== null && record.agentId !== undefined);
  if (!hasSession) return;
  const { sessions } = agentsSessions();
  const session = sessionForRecord(record, sessions);
  const ref = session !== null && session.id !== null ? session.id : (record.agentId || (session !== null ? session.sessionId : null) || record.sessionId);
  if (ref !== null) {
    const stopped = runClaude(['stop', ref], AUTH_TIMEOUT_MS);
    if (stopped.status !== 0) {
      fail(`the session could not be stopped. Nothing was removed. ${oneLine(stopped.stderr) || oneLine(stopped.stdout)}`);
    }
  }
  const deadline = Date.now() + SESSION_LOOKUP_MS;
  let lastError = null;
  for (;;) {
    const current = agentsSessions();
    if (current.error !== null) lastError = current.error;
    if (current.error === null) {
      const live = sessionForRecord(record, current.sessions);
      const inFolder = current.sessions.filter((entry) => sameFolder(entry.cwd, folder) && (entry.state === 'working' || entry.state === 'blocked'));
      if (live === null || (live.state !== 'working' && live.state !== 'blocked')) {
        if (inFolder.length === 0) return;
      }
    }
    if (Date.now() >= deadline) {
      if (lastError !== null) fail(`the session list could not be read, so the stop could not be proved. Nothing was removed. ${lastError}`);
      fail('the session did not stop. Nothing was removed. Run bots cloud stop, then run the remove again.');
    }
    sleepSync(SESSION_POLL_MS);
  }
}

function verbRemove(args) {
  const job = requireJob(args[0]);
  const expected = args[1];
  if (typeof expected !== 'string' || !/^[0-9a-f]{64}$/.test(expected)) refuse('the removal check that arrived is not valid. Nothing was removed.');
  const record = loadRecord(job);
  if (record === null) fail(`no such job ${job}. Run bots cloud list to see the jobs.`);
  const folder = checkedJobFolder(job);
  stopAndProve(record, folder);
  const current = removeFingerprint(removeFacts(job));
  if (current !== expected) {
    throw new Refusal('the job changed on the server. Nothing was removed. Run bots cloud list and try again.');
  }
  const { sessions } = agentsSessions();
  const shortRef = shortRefFor(record, sessions);
  if (shortRef !== null) {
    const removedEntry = runClaude(['rm', shortRef], AUTH_TIMEOUT_MS);
    if (removedEntry.status !== 0) {
      fail(`the session entry could not be removed. Nothing was removed. ${oneLine(removedEntry.stderr) || oneLine(removedEntry.stdout)}`);
    }
  }
  if (fs.existsSync(folder)) fs.rmSync(folder, { recursive: true, force: true });
  try { removeTrust(folder); } catch { /* A broken settings file must not half remove a job. */ }
  try { fs.rmSync(jobTaskPath(job), { force: true }); } catch { /* A leftover task file names no copy. */ }
  try { fs.rmSync(jobMessagePath(job), { force: true }); } catch { /* A leftover message file names no copy. */ }
  fs.rmSync(recordPath(job), { force: true });
  if (record.project !== null) {
    const bare = barePath(record.project);
    if (fs.existsSync(bare)) {
      git(bare, ['update-ref', '-d', `refs/cloud-base/${job}`]);
      git(bare, ['update-ref', '-d', `refs/heads/cloud/${job}`]);
    }
  }
  if (job === 'app') {
    try { fs.rmSync(path.join(AGENTS_ROOT, APP_ON_FILE), { force: true }); } catch { /* The switch file is gone either way. */ }
  }
  return { job, removed: true };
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

function main() {
  const [verb, ...args] = verbArgs();
  if (!VERBS.has(verb) || HANDLERS[verb] === undefined) {
    process.stderr.write('cloud-server: that verb is not known.\n');
    process.exitCode = 2;
    return;
  }
  try {
    const result = HANDLERS[verb](args);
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
