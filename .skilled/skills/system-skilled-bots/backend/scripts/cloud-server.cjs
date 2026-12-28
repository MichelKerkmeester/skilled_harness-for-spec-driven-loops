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
const GIT_TIMEOUT_MS = 60_000;
const CLAUDE_TIMEOUT_MS = 30_000;
const AUTH_TIMEOUT_MS = 15_000;
const OUTPUT_CAP_BYTES = 1024 * 1024;
const APPEND_PROMPT = 'Commit your finished work on the current branch. Do not push. There is no remote. End with a report.';
const SETTINGS_JSON = '{"worktree":{"bgIsolation":"none"}}';
// The app switch process is started by the container start script. This
// program only reads the switch file and the log it writes.
const APP_ON_FILE = 'app-on';
const APP_LOG_FILE = 'app.log';
const APP_PID_FILE = 'app.pid';

const VERBS = new Set([
  'app', 'attach', 'base', 'check', 'fetchinfo', 'fetchpack',
  'hostcheck', 'listdata', 'ping', 'push', 'remove', 'removeinfo', 'session',
  'showdata', 'start', 'stop', 'tell',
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

function isSafeSegment(value) {
  return typeof value === 'string' && SAFE_SEGMENT.test(value) && !value.includes('..');
}

function requireJob(value) {
  if (typeof value !== 'string' || !JOB_PATTERN.test(value) || value.length > 64 || value.includes('..')) {
    fail('that job name is not valid. Use lowercase letters, digits and hyphens.');
  }
  return value;
}

function requireProject(value) {
  if (typeof value !== 'string' || !PROJECT_PATTERN.test(value) || value.includes('..')) {
    fail('that project name is not valid.');
  }
  return value;
}

function requireSha(value, label) {
  if (typeof value !== 'string' || !SHA_PATTERN.test(value)) fail(`${label} is not a commit id.`);
  return value;
}

function requireCount(value, label) {
  if (typeof value !== 'string' || !NUMBER_PATTERN.test(value)) fail(`${label} is not a plain number.`);
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < 0) fail(`${label} is not a plain number.`);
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
  return run('git', ['-C', cwd, '-c', 'core.fsmonitor=false', '-c', 'core.sparseCheckout=true', ...args], {
    ...options,
    env: { ...process.env, GIT_CONFIG_NOSYSTEM: '1' },
  });
}

function gitOk(cwd, args, label) {
  const result = git(cwd, args);
  if (result.status !== 0) fail(`${label} failed. ${oneLine(result.stderr) || oneLine(result.stdout)}`);
  return result;
}

function runClaude(args, timeout = CLAUDE_TIMEOUT_MS, cwd) {
  return run('claude', args, { timeout, cwd, maxBuffer: OUTPUT_CAP_BYTES });
}

/** The session id a start or resume printed, or null when it printed none that is safe to use. */
function sessionIdFromOutput(text) {
  const clean = stripControls(text);
  for (const line of clean.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('{')) continue;
    try {
      const parsed = JSON.parse(trimmed);
      for (const key of ['sessionId', 'session_id', 'id']) {
        const value = parsed && typeof parsed === 'object' ? parsed[key] : null;
        if (typeof value === 'string' && isSafeSegment(value)) return value;
      }
    } catch {
      // Not the JSON line; the text forms below still apply.
    }
  }
  const labeled = clean.match(/session[_ ]id[:=]\s*([A-Za-z0-9][A-Za-z0-9._-]*)/i);
  if (labeled && !labeled[1].includes('..')) return labeled[1];
  const uuid = clean.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
  if (uuid) return uuid[0];
  const named = clean.match(/\b(session_[A-Za-z0-9]+|cse_[A-Za-z0-9]+)\b/);
  if (named) return named[1];
  return null;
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

/** When the container started, from a local marker file or the kernel process table. */
function containerStartedAt() {
  const marker = path.join(AGENTS_ROOT, '.container-started-at');
  try {
    const text = fs.readFileSync(marker, 'utf8').trim();
    if (text && !Number.isNaN(Date.parse(text))) return new Date(text).toISOString();
  } catch {
    // No marker; the process table below answers on a Linux host.
  }
  try {
    const uptime = Number(fs.readFileSync('/proc/uptime', 'utf8').trim().split(/\s+/)[0]);
    if (Number.isFinite(uptime) && uptime >= 0) return new Date(Date.now() - uptime * 1000).toISOString();
  } catch {
    // A local run outside a container has no process table to read.
  }
  return null;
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
    fail('the Claude settings file on the server cannot be read. Nothing was started.');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) fail('the Claude settings file on the server cannot be read. Nothing was started.');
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

function trustJobFolder(folder) {
  const parsed = readTrust();
  const current = parsed.projects[folder] && typeof parsed.projects[folder] === 'object' ? parsed.projects[folder] : {};
  parsed.projects[folder] = { ...current, hasTrustDialogAccepted: true };
  writeTrust(parsed);
}

function removeTrust(folder) {
  if (!fs.existsSync(claudeTrustFile())) return;
  const parsed = readTrust();
  if (Object.prototype.hasOwnProperty.call(parsed.projects, folder)) {
    delete parsed.projects[folder];
    writeTrust(parsed);
  }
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
  return {
    job,
    project: typeof value.project === 'string' && isSafeSegment(value.project) ? value.project : null,
    baseCommit,
    sessionId,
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
    return { records, broken };
  }
  for (const name of names.sort()) {
    if (!name.endsWith('.json')) continue;
    const job = name.slice(0, -'.json'.length);
    if (!JOB_PATTERN.test(job)) continue;
    const record = loadRecord(job);
    if (record === null) broken.push(job);
    else records.push(record);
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
    sessions.push({
      id,
      state: text('state'),
      status: text('status'),
      waitingFor: text('waitingFor'),
      sessionId,
      name: text('name'),
      cwd: text('cwd'),
      startedAt: text('startedAt'),
      pid: typeof entry.pid === 'number' ? entry.pid : null,
    });
  }
  return { sessions, error: null };
}

function sessionForRecord(record, sessions) {
  return sessions.find((session) => session.name === record.job)
    || (record.sessionId !== null ? sessions.find((session) => session.sessionId === record.sessionId) : undefined)
    || null;
}

function dirtyFiles(folder) {
  const result = git(folder, ['status', '--porcelain=v1', '-z']);
  if (result.status !== 0) return [];
  const files = [];
  for (const entry of String(result.stdout).split('\0')) {
    if (entry.length < 4) continue;
    const name = stripControls(entry.slice(3)).trim();
    if (name !== '') files.push(name);
    if (files.length >= 200) break;
  }
  return files;
}

function headCommit(folder) {
  const result = git(folder, ['rev-parse', 'HEAD']);
  if (result.status !== 0) return null;
  const sha = result.stdout.trim();
  return SHA_PATTERN.test(sha) ? sha : null;
}

function currentBranch(folder) {
  const result = git(folder, ['branch', '--show-current']);
  if (result.status !== 0) return null;
  const branch = stripControls(result.stdout).trim();
  return /^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(branch) && !branch.includes('..') ? branch : null;
}

/** Every branch of the copy, with the commits it holds that the current branch does not. */
function branchInfos(folder) {
  const result = git(folder, ['for-each-ref', 'refs/heads', '--format=%(refname:short)%09%(objectname)']);
  if (result.status !== 0) return [];
  const current = currentBranch(folder);
  const infos = [];
  for (const line of String(result.stdout).split('\n')) {
    const [name, sha] = line.split('\t');
    if (!SHA_PATTERN.test(sha || '') || !/^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(name || '') || String(name).includes('..')) continue;
    let ahead = 0;
    if (name !== current) {
      const count = git(folder, ['rev-list', '--count', name, '--not', 'HEAD']);
      const value = Number(String(count.stdout).trim());
      ahead = count.status === 0 && Number.isInteger(value) && value >= 0 ? value : 0;
    }
    infos.push({ name, sha, current: name === current, commitsNotInHead: ahead });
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
  return record.sessionId;
}

function removeJobArtifacts(job) {
  try {
    const folder = checkedJobFolder(job);
    if (fs.existsSync(folder)) fs.rmSync(folder, { recursive: true, force: true });
  } catch {
    // Removal of a folder this call made is best effort after a failure.
  }
  try { removeTrust(jobFolder(job)); } catch { /* The record and folder are the job. */ }
  try { fs.rmSync(recordPath(job), { force: true }); } catch { /* Nothing else names this job. */ }
}

function verbPing() {
  return { ok: true, agentsRoot: fs.existsSync(AGENTS_ROOT) };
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

function verbHostcheck() {
  const vaultRoot = process.env.SKILLED_BOTS_CLOUD_VAULT_ROOT || path.join(path.dirname(AGENTS_ROOT), 'bots-vault');
  // A local run marks a running container with a file, because no daemon
  // answers for it. The real check runs on the host over the connection.
  const running = fs.existsSync(path.join(AGENTS_ROOT, '.container-running'));
  return { vaultPresent: fs.existsSync(vaultRoot), containerRunning: running };
}

function verbBase(args) {
  const project = requireProject(args[0]);
  const bare = barePath(project);
  if (!fs.existsSync(bare)) return { project, baseCommit: null };
  const result = git(bare, ['rev-parse', '--verify', 'refs/heads/cloud-base']);
  const sha = result.status === 0 ? result.stdout.trim() : '';
  return { project, baseCommit: SHA_PATTERN.test(sha) ? sha : null };
}

function verbPush(args) {
  const project = requireProject(args[0]);
  const commit = requireSha(args[1], 'the announced commit');
  if (args[2] !== 'none') requireSha(args[2], 'the announced parent');
  const bundle = readStdinAll();
  if (bundle.length === 0) fail('the package that arrived is empty. Nothing was stored.');
  fs.mkdirSync(reposDir(), { recursive: true });
  const bare = barePath(project);
  if (!fs.existsSync(bare)) {
    const init = run('git', ['init', '--bare', '-q', bare]);
    if (init.status !== 0) fail(`the bare repository could not be made. ${oneLine(init.stderr)}`);
  }
  const temp = path.join(reposDir(), `.push-${randomBytes(8).toString('hex')}.bundle`);
  try {
    fs.writeFileSync(temp, bundle, { mode: 0o600 });
    const verified = git(bare, ['bundle', 'verify', temp]);
    if (verified.status !== 0) fail(`the package did not check out in the bare repository. ${oneLine(verified.stderr)}`);
    gitOk(bare, ['fetch', '-q', temp, 'HEAD:refs/heads/cloud-base'], 'storing the package');
    const stored = git(bare, ['rev-parse', 'refs/heads/cloud-base']);
    if (stored.status !== 0 || stored.stdout.trim() !== commit) fail('the stored package does not name the announced commit. Nothing was started.');
  } finally {
    try { fs.rmSync(temp, { force: true }); } catch { /* A leftover temp file names no job. */ }
  }
  return { project, commit };
}

function parseStartHeader(stdin, announced) {
  const at = stdin.indexOf(0x0a);
  if (at < 0) fail('the task frame that arrived is broken. Nothing was started.');
  let header;
  try {
    header = JSON.parse(stdin.subarray(0, at).toString('utf8'));
  } catch {
    fail('the task frame that arrived is broken. Nothing was started.');
  }
  const gitName = typeof header.gitName === 'string' ? stripControls(header.gitName).trim() : '';
  const gitMail = typeof header.gitMail === 'string' ? stripControls(header.gitMail).trim() : '';
  if (gitName === '' || gitName.length > 200 || gitMail === '' || gitMail.length > 320 || /[\s<>]/.test(gitMail)) {
    fail('the git name or mail that arrived is not valid. Nothing was started.');
  }
  const task = stdin.subarray(at + 1);
  if (task.length !== announced) fail('the task that arrived does not match the announced byte count. Nothing was started.');
  return { gitName, gitMail, task };
}

function verbStart(args) {
  const project = requireProject(args[0]);
  const job = requireJob(args[1]);
  const baseCommit = requireSha(args[2], 'the base commit');
  const announced = requireCount(args[3], 'the task byte count');
  const startSession = args[4] === '1';
  if (args[4] !== '0' && args[4] !== '1') fail('the start flag that arrived is not valid.');
  const { gitName, gitMail, task } = parseStartHeader(readStdinAll(), announced);
  if (startSession && task.length === 0) fail('the task that arrived is empty. Nothing was started.');
  const bare = barePath(project);
  const stored = git(bare, ['rev-parse', '--verify', 'refs/heads/cloud-base']);
  if (stored.status !== 0 || stored.stdout.trim() !== baseCommit) {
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
  let sessionId = null;
  try {
    gitOk(path.dirname(folder), ['clone', '-q', bare, folder], 'cloning the job copy');
    gitOk(folder, ['checkout', '-q', '-b', `cloud/${job}`, baseCommit], 'checking out the job branch');
    gitOk(folder, ['remote', 'remove', 'origin'], 'dropping the remote');
    gitOk(folder, ['config', 'user.name', gitName], 'setting the git name');
    gitOk(folder, ['config', 'user.email', gitMail], 'setting the git mail');
    gitOk(bare, ['update-ref', `refs/heads/cloud/${job}`, baseCommit], 'recording the job branch');
    trustJobFolder(folder);
    if (startSession) {
      let promptArgument = task.toString('utf8');
      if (task.length > LARGE_TASK_BYTES) {
        // One argument ends well below this size on Linux, so a large task
        // rides in a file the argument names instead.
        const taskFile = path.join(folder, '.cloud-task.txt');
        fs.writeFileSync(taskFile, task, { mode: 0o600 });
        promptArgument = `@${taskFile}`;
      }
      const started = runClaude([
        '--bg', '--name', job, '--permission-mode', 'auto',
        '--settings', SETTINGS_JSON,
        '--append-system-prompt', APPEND_PROMPT,
        '--', promptArgument,
      ], CLAUDE_TIMEOUT_MS, folder);
      sessionId = started.status === 0 ? sessionIdFromOutput(started.stdout) : null;
      if (started.status !== 0 || sessionId === null) {
        fail(`the session could not be started. ${oneLine(started.stderr) || oneLine(started.stdout)}`);
      }
    }
    const firstLine = task.toString('utf8').split('\n').map((line) => line.trim()).find(Boolean) || '';
    const now = new Date().toISOString();
    saveRecord({
      job,
      project,
      baseCommit,
      sessionId: startSession ? sessionId : null,
      startedAt: now,
      lastActivityAt: now,
      taskTitle: stripControls(firstLine).slice(0, 80),
    });
  } catch (error) {
    if (sessionId !== null) stopSessionQuiet(sessionId);
    removeJobArtifacts(job);
    try { git(bare, ['update-ref', '-d', `refs/heads/cloud/${job}`]); } catch { /* The branch may never have been made. */ }
    throw error;
  }
  return { job, sessionId: startSession ? sessionId : null, baseCommit };
}

function jobData(record, sessions) {
  const folder = jobFolder(record.job);
  const exists = fs.existsSync(folder);
  return {
    ...record,
    tipCommit: exists ? headCommit(folder) : null,
    dirtyFiles: exists ? dirtyFiles(folder) : [],
    branches: exists ? branchInfos(folder) : [],
  };
}

function verbListdata() {
  const { records, broken } = loadRecords();
  const { sessions } = agentsSessions();
  return {
    containerStartedAt: containerStartedAt(),
    records: records.map((record) => jobData(record, sessions)),
    broken,
    sessions,
  };
}

function verbShowdata(args) {
  const job = requireJob(args[0]);
  const record = loadRecord(job);
  if (record === null) fail(`no such job ${job}. Run bots cloud list to see the jobs.`);
  const folder = checkedJobFolder(job);
  const exists = fs.existsSync(folder);
  const { sessions } = agentsSessions();
  const session = sessionForRecord(record, sessions);
  let logs = [];
  let logsError = null;
  if (session !== null && (session.id !== null || session.sessionId !== null)) {
    const ref = session.id || session.sessionId;
    const result = runClaude(['logs', ref], 20_000);
    if (result.status === 0) logs = cleanLines(result.stdout, 40);
    else logsError = oneLine(result.stderr) || oneLine(result.stdout);
  }
  return {
    containerStartedAt: containerStartedAt(),
    record: jobData(record, sessions),
    session,
    commits: exists ? commitsSince(folder, record.baseCommit) : [],
    logs,
    logsError,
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

function verbTell(args) {
  const job = requireJob(args[0]);
  const announced = requireCount(args[1], 'the message byte count');
  const message = readStdinAll();
  if (message.length !== announced) fail('the message that arrived does not match the announced byte count. Nothing was sent.');
  if (message.length === 0) fail('the message that arrived is empty. Nothing was sent.');
  const record = loadRecord(job);
  if (record === null) fail(`no such job ${job}. Run bots cloud list to see the jobs.`);
  if (record.sessionId === null) fail(`job ${job} has no session to continue. Start a new job with the follow-up as its task.`);
  const { sessions } = agentsSessions();
  const session = sessionForRecord(record, sessions);
  if (session !== null && (session.state === 'working' || session.state === 'blocked')) {
    throw new Refusal(`job ${job} is still ${session.state === 'blocked' ? 'asking' : 'working'}. Run bots cloud open ${job} to answer it there.`);
  }
  if (session !== null && (session.id !== null || session.sessionId !== null)) stopSessionQuiet(session.id || session.sessionId);
  const folder = jobFolder(job);
  const text = message.toString('utf8');
  const resumed = runClaude([
    '--bg', '--resume', record.sessionId,
    '--settings', SETTINGS_JSON,
    '--', text,
  ], CLAUDE_TIMEOUT_MS, folder);
  if (resumed.status !== 0) fail(`the session could not be continued. ${oneLine(resumed.stderr) || oneLine(resumed.stdout)}`);
  const nextId = sessionIdFromOutput(resumed.stdout) || record.sessionId;
  record.sessionId = nextId;
  record.lastActivityAt = new Date().toISOString();
  saveRecord(record);
  return { job, sessionId: nextId };
}

function verbAttach(args) {
  const sessionId = args[0];
  if (typeof sessionId !== 'string' || !isSafeSegment(sessionId)) fail('that session id is not valid.');
  const result = runClaude(['attach', sessionId], 60_000);
  process.stdout.write(result.stdout);
  if (result.status !== 0) fail(`attach failed. ${oneLine(result.stderr)}`);
  return null;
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
    gitOk(folder, ['bundle', 'create', temp, `${baseCommit}..HEAD`], 'packing the fetched commits');
    const bytes = fs.readFileSync(temp);
    process.stdout.write(bytes);
  } finally {
    try { fs.rmSync(temp, { force: true }); } catch { /* A leftover temp file names no job. */ }
  }
  return null;
}

/** The removal facts in the fixed order the Mac hashes, so both sides agree on what changed. */
function removeFacts(job) {
  const record = loadRecord(job);
  if (record === null) fail(`no such job ${job}. Run bots cloud list to see the jobs.`);
  const folder = checkedJobFolder(job);
  const exists = fs.existsSync(folder);
  let stash = null;
  if (exists) {
    const result = git(folder, ['rev-parse', '--verify', 'refs/stash']);
    const sha = result.status === 0 ? result.stdout.trim() : '';
    stash = SHA_PATTERN.test(sha) ? sha : null;
  }
  return {
    branches: exists ? branchInfos(folder).map((branch) => [branch.name, branch.sha]) : [],
    dirtyFiles: exists ? dirtyFiles(folder).slice().sort() : [],
    head: exists ? headCommit(folder) : null,
    stash,
  };
}

function removeFingerprint(facts) {
  const { createHash } = require('node:crypto');
  const canonical = JSON.stringify({
    branches: facts.branches.slice().sort((a, b) => (a[0] < b[0] ? -1 : 1)),
    dirtyFiles: facts.dirtyFiles.slice().sort(),
    head: facts.head,
    stash: facts.stash,
  });
  return createHash('sha256').update(canonical).digest('hex');
}

function verbRemoveinfo(args) {
  const job = requireJob(args[0]);
  const record = loadRecord(job);
  if (record === null) fail(`no such job ${job}. Run bots cloud list to see the jobs.`);
  const folder = checkedJobFolder(job);
  const exists = fs.existsSync(folder);
  const facts = removeFacts(job);
  return {
    job,
    baseCommit: record.baseCommit,
    head: facts.head,
    stash: facts.stash,
    branches: facts.branches.map(([name, sha]) => ({ name, sha })),
    dirtyFiles: exists ? dirtyFiles(folder) : [],
    fingerprint: removeFingerprint(facts),
  };
}

function verbRemove(args) {
  const job = requireJob(args[0]);
  const expected = args[1];
  if (typeof expected !== 'string' || !/^[0-9a-f]{64}$/.test(expected)) fail('the removal check that arrived is not valid. Nothing was removed.');
  const record = loadRecord(job);
  if (record === null) fail(`no such job ${job}. Run bots cloud list to see the jobs.`);
  const current = removeFingerprint(removeFacts(job));
  if (current !== expected) {
    throw new Refusal('the job changed on the server. Nothing was removed. Run bots cloud list and try again.');
  }
  const folder = checkedJobFolder(job);
  const { sessions } = agentsSessions();
  const ref = sessionRefFor(record, sessions);
  if (ref !== null) stopSessionQuiet(ref);
  if (fs.existsSync(folder)) fs.rmSync(folder, { recursive: true, force: true });
  removeTrust(folder);
  fs.rmSync(recordPath(job), { force: true });
  if (record.project !== null) {
    const bare = barePath(record.project);
    if (fs.existsSync(bare)) git(bare, ['update-ref', '-d', `refs/heads/cloud/${job}`]);
  }
  if (job === 'app') {
    try { fs.rmSync(path.join(AGENTS_ROOT, APP_ON_FILE), { force: true }); } catch { /* The switch file is gone either way. */ }
  }
  return { job, removed: true };
}

function appProcessRunning() {
  const pidFile = path.join(AGENTS_ROOT, APP_PID_FILE);
  try {
    const pid = Number(fs.readFileSync(pidFile, 'utf8').trim());
    if (Number.isInteger(pid) && pid > 0) {
      process.kill(pid, 0);
      return true;
    }
  } catch {
    // No readable pid file; the process table and the local marker still answer.
  }
  if (fs.existsSync(path.join(AGENTS_ROOT, '.app-process-running'))) return true;
  try {
    for (const name of fs.readdirSync('/proc')) {
      if (!/^[0-9]+$/.test(name)) continue;
      try {
        const cmdline = fs.readFileSync(path.join('/proc', name, 'cmdline'), 'utf8');
        if (cmdline.includes('remote-control')) return true;
      } catch {
        // The process ended while it was read.
      }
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
  ping: verbPing,
  check: verbCheck,
  hostcheck: verbHostcheck,
  base: verbBase,
  push: verbPush,
  start: verbStart,
  listdata: verbListdata,
  showdata: verbShowdata,
  session: verbSession,
  stop: verbStop,
  tell: verbTell,
  attach: verbAttach,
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

if (require.main === module) main();
