#!/usr/bin/env node
'use strict';
// ───────────────────────────────────────────────────────────────────
// MODULE: Cloud Spike
// ───────────────────────────────────────────────────────────────────
//
// Bots has no code that hands work to a vendor's cloud sandbox, and nobody had
// checked whether a run can start one, get its id back and learn when it
// finished. This harness starts one task on one vendor surface and prints one
// JSON line saying what came back, so the delegated executor is built against
// a known contract instead of a guess.
//
// Three surfaces:
//   claude   `claude --cloud=<task> --output-format json` starts a cloud session.
//   codex    `codex cloud exec --env=<id> -- <task>` prints the task URL, and
//            `codex cloud status <id>` prints `[PENDING|READY|APPLIED|ERROR] ...`.
//   routine  POST to a Claude Code scheduled task's /fire endpoint, which
//            returns the new session id and URL.
//
// The task text is bound to its flag (`--cloud=`) or follows `--`, so a task
// that starts with `-` is never read as a vendor flag.
//
// The Claude CLI has no status call for a cloud session. The completion signal
// its docs describe, documented for self-hosted runners, is a Stop hook that
// writes `<session_id>.txt` when a turn ends, so claude and routine runs finish
// when that file appears in BOTS_SPIKE_REPLY_DIR. Without that folder the
// harness reports the session as started and unfinished rather than inventing
// a signal.
//
// A real vendor call spends the operator's plan usage. Without `--live` the
// harness refuses any vendor binary outside the fakes folder and any trigger
// URL whose host is not a loopback address, and it never follows a redirect,
// so a test or a stray run can never spend it. With `--live` it refuses a fake
// first on PATH, so a fake answer can never pass as a live one. The trigger
// token comes from the environment only, is never handed to a vendor CLI, and
// is scrubbed, raw and encoded, from every line the harness prints.
//
// Usage:
//   node cloud-spike.cjs --vendor claude|codex|routine --task <text>
//     [--codex-env <id>] [--poll-seconds <n>] [--max-seconds <n>]
//     [--call-seconds <n>] [--live]
//
// Exit 0 done, 1 the vendor reported the task failed, 2 refused or bad usage,
// 3 unavailable (no vendor task exists), 4 not finished (timeout or no signal),
// 5 started-unknown: the start went out and then something failed, so the
// vendor may hold the task, and the result carries whatever id, URL or raw text
// came back for finding and stopping it. The `sent` field says whether the
// start went out at all. An `unavailable` with `sent: true` is a definite
// refusal that proves no task was created: an HTTP 4xx, a Claude `ok: false`
// line, or a Codex usage error (exit 2) before any network call. Any printed
// session id or task URL makes the run started-unknown whatever the exit.

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');
const { parseArgs } = require('node:util');

// ───────────────────────────────────────────────────────────────────
// 1. CONSTANTS
// ───────────────────────────────────────────────────────────────────

const FAKES_DIR = path.join(__dirname, 'cloud-spike-fakes');
const VENDORS = ['claude', 'codex', 'routine'];
const EXIT_BY_STATE = { done: 0, failed: 1, unavailable: 3, timeout: 4, started: 4, 'started-unknown': 5 };
const EXIT_REFUSED = 2;
const DEFAULT_POLL_SECONDS = 30;
const DEFAULT_MAX_SECONDS = 1800;
const DEFAULT_CALL_SECONDS = 60;
const OUTPUT_CAP_BYTES = 64 * 1024;
const ROUTINE_BETA = 'experimental-cc-routine-2026-04-01';
const ANTHROPIC_VERSION = '2023-06-01';
const TOKEN_ENV = 'BOTS_SPIKE_ROUTINE_TOKEN';
// Session and task ids become file names and argv entries, so only plain id characters pass.
const SAFE_ID = /^[A-Za-z0-9_-]{1,200}$/;
const CODEX_STATUS = /^\[(PENDING|READY|APPLIED|ERROR)\]/;
const ANSI = /\u001b\[[0-9;]*m/g;
// Fetch failures that happen while connecting, before any byte of the request went out.
const PRE_SEND_CODES = new Set(['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'EHOSTUNREACH', 'ENETUNREACH', 'UND_ERR_CONNECT_TIMEOUT', 'UND_ERR_INVALID_ARG']);
// TLS fails during the handshake, before any byte of the HTTP request is written.
const TLS_CODE = /^ERR_(SSL|TLS)_|CERT/;
// Characters a bearer header value can carry; anything else fails before sending.
const HEADER_SAFE = /^[\x21-\x7e]+$/;
// The exit code clap gives a usage error, which it raises before any network call.
const CODEX_USAGE_EXIT = 2;

class Refusal extends Error {}

// ───────────────────────────────────────────────────────────────────
// 2. HELPERS
// ───────────────────────────────────────────────────────────────────

/** The run options, or a Refusal naming the bad argument. */
function readOptions(argv) {
  let values;
  try {
    ({ values } = parseArgs({
      args: argv,
      options: {
        vendor: { type: 'string' },
        task: { type: 'string' },
        'codex-env': { type: 'string' },
        'poll-seconds': { type: 'string' },
        'max-seconds': { type: 'string' },
        'call-seconds': { type: 'string' },
        live: { type: 'boolean', default: false },
      },
      strict: true,
      allowPositionals: false,
    }));
  } catch (error) {
    throw new Refusal(`bad usage: ${error.message}`);
  }
  if (!VENDORS.includes(values.vendor)) throw new Refusal(`bad usage: --vendor must be one of ${VENDORS.join(', ')}`);
  if (!values.task || !values.task.trim()) throw new Refusal('bad usage: --task needs a non-empty value');
  if (values.vendor === 'codex' && !values['codex-env']) throw new Refusal('bad usage: --vendor codex needs --codex-env <environment id>');
  if (values['codex-env'] !== undefined && !SAFE_ID.test(values['codex-env'])) throw new Refusal('bad usage: --codex-env takes only letters, digits, _ and -');
  return {
    vendor: values.vendor,
    task: values.task,
    codexEnv: values['codex-env'],
    live: values.live,
    pollMs: seconds(values['poll-seconds'], DEFAULT_POLL_SECONDS, '--poll-seconds'),
    maxMs: seconds(values['max-seconds'], DEFAULT_MAX_SECONDS, '--max-seconds'),
    callMs: seconds(values['call-seconds'], DEFAULT_CALL_SECONDS, '--call-seconds'),
  };
}

function seconds(raw, fallback, flag) {
  if (raw === undefined) return fallback * 1000;
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) throw new Refusal(`bad usage: ${flag} needs a positive number`);
  return value * 1000;
}

/** The first executable named `name` on PATH, resolved through symlinks, or null. */
function findBinary(name, envPath) {
  for (const dir of (envPath || '').split(path.delimiter)) {
    if (!dir) continue;
    const candidate = path.join(dir, name);
    try {
      fs.accessSync(candidate, fs.constants.X_OK);
      if (fs.statSync(candidate).isFile()) return fs.realpathSync(candidate);
    } catch {
      // Not here; keep walking PATH.
    }
  }
  return null;
}

function isFake(binary) {
  return path.dirname(binary) === fs.realpathSync(FAKES_DIR);
}

/**
 * Without --live only a fake may run; with --live a fake may not, so a fake
 * answer can never be recorded as a live one.
 */
function guardBinary(binary, live) {
  if (!live && !isFake(binary)) {
    throw new Refusal(`refused: ${binary} is not a spike fake; pass --live to call a real vendor CLI`);
  }
  if (live && isFake(binary)) {
    throw new Refusal(`refused: ${binary} is a spike fake; --live needs the real vendor CLI first on PATH`);
  }
}

/**
 * True for a loopback address only. A host name is never trusted, because
 * /etc/hosts or a resolver decides where it points; the URL parser has already
 * normalized IPv4 shorthand such as `127.1` to dotted form.
 */
function isLoopbackHost(hostname) {
  const host = hostname.replace(/^\[|\]$/g, '');
  if (net.isIPv4(host)) return host.split('.')[0] === '127';
  if (net.isIPv6(host)) return host === '::1';
  return false;
}

/** The environment a vendor CLI gets: the caller's, minus the trigger token it never needs. */
function vendorEnv(env) {
  const copy = { ...env };
  delete copy[TOKEN_ENV];
  return copy;
}

/**
 * Runs one CLI call with no stdin and a bounded wait. Never rejects.
 * `spawned` says the process started, so the call may have reached the vendor;
 * `timedOut` says it was killed at the bound rather than finishing.
 */
function runCommand(file, args, env, callMs) {
  return new Promise((resolve) => {
    const out = { code: null, stdout: '', stderr: '', error: null, spawned: false, timedOut: false };
    let child;
    try {
      child = spawn(file, args, { env: vendorEnv(env), stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (error) {
      resolve({ ...out, error: error.message });
      return;
    }
    const timer = setTimeout(() => {
      out.timedOut = true;
      child.kill('SIGKILL');
    }, callMs);
    child.on('spawn', () => { out.spawned = true; });
    const keep = (key) => (chunk) => {
      if (out[key].length < OUTPUT_CAP_BYTES) out[key] += chunk.toString('utf8');
    };
    child.stdout.on('data', keep('stdout'));
    child.stderr.on('data', keep('stderr'));
    // A spawn failure may never emit 'close', so it settles the call itself.
    child.on('error', (error) => {
      clearTimeout(timer);
      out.error = error.message;
      resolve(out);
    });
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      out.code = code;
      if (signal && !out.error) out.error = out.timedOut ? `killed by ${signal} after ${callMs / 1000}s` : `killed by ${signal}`;
      resolve(out);
    });
  });
}

function firstLine(text) {
  return (text || '').replace(ANSI, '').split('\n').map((line) => line.trim()).find(Boolean) || '';
}

/** Why a CLI call failed, in one line. */
function callFailure(label, call) {
  if (call.error) return `${label}: ${call.error}`;
  return `${label} exited ${call.code}: ${firstLine(call.stderr) || firstLine(call.stdout) || 'no output'}`;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Calls `check` now and then every pollMs until it reports a final state or
 * maxMs passes. `check` returns { state, raw? }, where state `pending` means ask again.
 */
async function pollUntil(check, pollMs, maxMs) {
  const deadline = Date.now() + maxMs;
  let polls = 0;
  for (;;) {
    polls += 1;
    const answer = await check();
    if (answer.state !== 'pending') return { ...answer, polls };
    if (Date.now() + pollMs > deadline) return { ...answer, state: 'timeout', polls, reason: `not finished within ${maxMs / 1000}s` };
    await sleep(pollMs);
  }
}

/** Waits for the Stop-hook reply file of a Claude cloud session. */
async function awaitReply(base, options, env) {
  const replyDir = env.BOTS_SPIKE_REPLY_DIR;
  if (!replyDir) {
    return {
      ...base,
      state: 'started',
      completion: 'none',
      reason: 'the Claude CLI has no status call for a cloud session; set BOTS_SPIKE_REPLY_DIR to the folder a Stop hook writes <session_id>.txt into',
    };
  }
  const file = path.join(replyDir, `${base.id}.txt`);
  const outcome = await pollUntil(async () => ({ state: fs.existsSync(file) ? 'done' : 'pending' }), options.pollMs, options.maxMs);
  return { ...base, ...outcome, completion: 'reply-file' };
}

/** No vendor task exists: nothing went out, or the vendor answered with a definite refusal. */
function unavailable(base, reason) {
  return { ...base, state: 'unavailable', reason };
}

/**
 * Reads a start call. A call that never spawned sent nothing. Once it spawned,
 * a printed id or URL always means the vendor may hold that task, whatever the
 * exit, a crash or a kill. Without one, only `rejected` (proof the vendor
 * created nothing) keeps the run unavailable. Returns `{ started }` for a clean
 * start with a usable id, otherwise `{ outcome }`.
 */
function settleStart(base, label, call, learned, rejected) {
  if (!call.spawned) return { outcome: unavailable(base, callFailure(label, call)) };
  const sent = { ...base, sent: true };
  const raw = call.stdout.replace(ANSI, '').trim();
  const clean = !call.error && call.code === 0;
  if (clean && learned.id) return { started: { ...sent, ...learned } };
  const reason = clean ? `${label} exited 0 but printed no usable id` : callFailure(label, call);
  if (learned.id || learned.url) return { outcome: startedUnknown({ ...sent, ...learned }, reason, raw) };
  if (rejected) return { outcome: unavailable(sent, rejected) };
  return { outcome: startedUnknown(sent, reason, raw) };
}

/**
 * True when a fetch failed before any byte of the request went out: while
 * building the request, refusing the port, resolving or connecting, or during
 * the TLS handshake. A timeout or a reset after that may follow a fire the
 * server accepted, so it is not.
 */
function failedBeforeSending(error) {
  if (!error || error.name === 'TimeoutError' || error.name === 'AbortError') return false;
  const cause = error.cause;
  // A TypeError with no network cause is fetch refusing to build the request.
  if (!cause) return error instanceof TypeError;
  const code = cause.code || (Array.isArray(cause.errors) && cause.errors[0] && cause.errors[0].code) || '';
  if (PRE_SEND_CODES.has(code) || TLS_CODE.test(code)) return true;
  // The fetch standard's blocked ports fail with a bare message and no code.
  return !code && cause.message === 'bad port';
}

/**
 * The vendor accepted the task, but the harness could not read it back or
 * follow it. Whatever id, URL and raw text came back stay in the result, so a
 * caller can find the task and stop it instead of treating it as never started.
 */
function startedUnknown(base, reason, raw) {
  return { ...base, state: 'started-unknown', reason, ...(raw !== undefined ? { raw } : {}) };
}

// ───────────────────────────────────────────────────────────────────
// 3. VENDOR ADAPTERS
// ───────────────────────────────────────────────────────────────────

/** The session id and URL from the JSON form, or from the text form the CLI prints without it. */
function parseClaudeStart(stdout) {
  const text = stdout.replace(ANSI, '');
  for (const line of text.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('{')) continue;
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed.ok === false) return { error: String(parsed.error || 'ok: false') };
      return { id: parsed.session_id ?? null, url: parsed.url ?? null };
    } catch {
      // Not the JSON line; the text form is tried below.
    }
  }
  const id = text.match(/Session ID:\s*(\S+)/);
  const url = text.match(/View:\s*(\S+)/);
  return { id: id ? id[1] : null, url: url ? url[1] : null };
}

/** The resolved binary and whether it is a spike fake, kept in the result so a fake run can never read as a live one. */
function binaryBase(vendor, binary) {
  return { vendor, id: null, url: null, sent: false, binary, fake: binary ? isFake(binary) : false };
}

/** The id and URL a Claude start printed, kept only when the id is usable. */
function claudeLearned(stdout) {
  const started = parseClaudeStart(stdout);
  return { id: started.id && SAFE_ID.test(started.id) ? started.id : null, url: started.url || null };
}

/** The task id and URL a Codex exec printed, kept only when the id is usable. */
function codexLearned(stdout) {
  const url = stdout.replace(ANSI, '').split('\n').map((line) => line.trim()).filter((line) => /^https?:\/\//.test(line)).pop() || null;
  const id = url ? codexTaskId(url) : null;
  return { id: id && SAFE_ID.test(id) ? id : null, url };
}

/** The session id and URL a trigger answer names, kept only when the id is usable. */
function routineLearned(body) {
  let fired;
  try {
    fired = JSON.parse(body);
  } catch {
    return { id: null, url: null, json: false };
  }
  const object = fired && typeof fired === 'object' ? fired : {};
  const id = typeof object.claude_code_session_id === 'string' && SAFE_ID.test(object.claude_code_session_id) ? object.claude_code_session_id : null;
  const url = typeof object.claude_code_session_url === 'string' ? object.claude_code_session_url : null;
  return { id, url, json: true };
}

/** The task id at the end of a Codex task URL, or null when the URL does not parse. */
function codexTaskId(url) {
  try {
    return new URL(url).pathname.split('/').filter(Boolean).pop() || null;
  } catch {
    return null;
  }
}

async function runClaude(options, env, progress) {
  const binary = findBinary('claude', env.PATH);
  const base = binaryBase('claude', binary);
  if (!binary) return unavailable(base, 'claude was not found on PATH');
  guardBinary(binary, options.live);

  progress.sent = true;
  const call = await runCommand(binary, [`--cloud=${options.task}`, '--output-format', 'json'], env, options.callMs);
  // The docs name an `ok: false` line as "Session creation failed", so it proves no session exists.
  const refused = parseClaudeStart(call.stdout).error;
  const settled = settleStart(base, 'claude --cloud', call, claudeLearned(call.stdout), refused ? `claude --cloud answered ok: false: ${refused}` : null);
  if (settled.outcome) return settled.outcome;
  return awaitReply(settled.started, options, env);
}

async function runCodex(options, env, progress) {
  const binary = findBinary('codex', env.PATH);
  const base = binaryBase('codex', binary);
  if (!binary) return unavailable(base, 'codex was not found on PATH');
  guardBinary(binary, options.live);

  progress.sent = true;
  const call = await runCommand(binary, ['cloud', 'exec', `--env=${options.codexEnv}`, '--', options.task], env, options.callMs);
  // exec creates the task before it prints the URL, so an exit 1 may follow a created task; only a usage error proves none.
  const usageError = !call.error && call.code === CODEX_USAGE_EXIT;
  const settled = settleStart(base, 'codex cloud exec', call, codexLearned(call.stdout), usageError ? `${callFailure('codex cloud exec', call)} (a usage error, before any network call)` : null);
  if (settled.outcome) return settled.outcome;
  const sent = settled.started;
  const { id, url } = sent;

  // Status exits 1 for every state except READY, so the exit code alone says nothing; the label line decides.
  const outcome = await pollUntil(async () => {
    const status = await runCommand(binary, ['cloud', 'status', '--', id], env, options.callMs);
    const raw = status.stdout.replace(ANSI, '').trim();
    const label = firstLine(raw).match(CODEX_STATUS);
    if (status.error || !label) return { state: 'started-unknown', raw, reason: callFailure('codex cloud status', status) };
    if (label[1] === 'PENDING') return { state: 'pending', raw };
    return { state: label[1] === 'ERROR' ? 'failed' : 'done', raw };
  }, options.pollMs, options.maxMs);
  return { ...sent, id, url, ...outcome, completion: 'codex-status' };
}

async function runRoutine(options, env, progress) {
  const base = { vendor: 'routine', id: null, url: null, sent: false, binary: null, fake: false };
  const target = env.BOTS_SPIKE_ROUTINE_URL;
  const token = env[TOKEN_ENV];
  if (!target || !token) return unavailable(base, 'set BOTS_SPIKE_ROUTINE_URL and BOTS_SPIKE_ROUTINE_TOKEN to the scheduled task\'s API trigger');
  let parsed;
  try {
    parsed = new URL(target);
  } catch {
    return unavailable(base, 'BOTS_SPIKE_ROUTINE_URL is not a URL');
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) return unavailable(base, 'BOTS_SPIKE_ROUTINE_URL must be http or https');
  if (!options.live && !isLoopbackHost(parsed.hostname)) {
    throw new Refusal(`refused: ${parsed.hostname} is not a loopback address; pass --live to fire a real scheduled task`);
  }

  if (!HEADER_SAFE.test(token)) return unavailable(base, 'BOTS_SPIKE_ROUTINE_TOKEN holds a space or control character a header cannot carry');

  let response;
  progress.sent = true;
  try {
    response = await fetch(parsed, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'anthropic-beta': ROUTINE_BETA,
        'anthropic-version': ANTHROPIC_VERSION,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text: options.task }),
      signal: AbortSignal.timeout(options.callMs),
      // A redirect would carry the POST past the loopback check to a host nobody vetted.
      redirect: 'manual',
    });
  } catch (error) {
    const reason = `the trigger did not answer: ${error.cause && error.cause.message ? `${error.message}: ${error.cause.message}` : error.message}`;
    // Only a failure while connecting proves nothing went out; a timeout or reset after that may follow a fire the server accepted.
    if (failedBeforeSending(error)) return unavailable(base, reason);
    return startedUnknown({ ...base, sent: true }, reason);
  }
  const sent = { ...base, sent: true };
  if (response.status >= 300 && response.status < 400) {
    throw new Refusal(`refused: the trigger answered HTTP ${response.status} to ${response.headers.get('location') || 'no location'}; redirects are never followed`);
  }
  let body = '';
  let bodyError = null;
  try {
    body = (await response.text()).slice(0, OUTPUT_CAP_BYTES);
  } catch (error) {
    bodyError = error;
  }
  const learned = routineLearned(body);
  const { id, url } = learned;
  if (!response.ok) {
    const answer = `the trigger answered HTTP ${response.status}: ${firstLine(body) || (bodyError ? 'body broke off' : 'no body')}`;
    if (id) return startedUnknown({ ...sent, id, url }, answer, body.trim());
    // A 4xx (auth, validation, rate limit) rejects before anything is created; a 5xx can come after the backend accepted the fire.
    if (response.status < 500) return unavailable(sent, answer);
    return startedUnknown({ ...sent, url }, answer, body.trim());
  }
  // A 2xx means the fire was accepted, so from here a missing id is an unknown session, not an absent one.
  if (bodyError) return startedUnknown({ ...sent, id, url }, `the trigger answered HTTP ${response.status}, then its body broke off: ${bodyError.message}`, body.trim());
  if (!learned.json) return startedUnknown(sent, 'the trigger answered 2xx with a body that is not JSON', body.trim());
  if (!id) return startedUnknown({ ...sent, url }, 'the trigger answered 2xx without a usable claude_code_session_id', body.trim());
  return awaitReply({ ...sent, id, url }, options, env);
}

// ───────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

const ADAPTERS = { claude: runClaude, codex: runCodex, routine: runRoutine };

/** Runs one spike and returns the exit code with the text for each stream. */
async function main(argv, env) {
  let options;
  // Set just before a start command spawns or the trigger request goes out, so the catch below never reports sent: false after that.
  const progress = { sent: false };
  try {
    options = readOptions(argv);
    const outcome = await ADAPTERS[options.vendor](options, env, progress);
    const result = {
      vendor: outcome.vendor,
      id: outcome.id,
      url: outcome.url,
      state: outcome.state,
      finished: outcome.state === 'done' || outcome.state === 'failed',
      polls: outcome.polls ?? 0,
      completion: outcome.completion ?? null,
      sent: outcome.sent ?? false,
      binary: outcome.binary ?? null,
      fake: outcome.fake ?? false,
      live: options.live,
      ...(outcome.raw !== undefined ? { raw: outcome.raw } : {}),
      ...(outcome.reason ? { reason: outcome.reason } : {}),
    };
    return { code: EXIT_BY_STATE[result.state], stdout: `${JSON.stringify(scrubFields(result, env))}\n`, stderr: '' };
  } catch (error) {
    if (error instanceof Refusal) return { code: EXIT_REFUSED, stdout: '', stderr: `cloud-spike: ${error.message}\n` };
    const vendor = options ? options.vendor : null;
    const state = progress.sent ? 'started-unknown' : 'unavailable';
    const result = { vendor, id: null, url: null, state, finished: false, polls: 0, completion: null, sent: progress.sent, reason: `internal error: ${error.message}` };
    return { code: EXIT_BY_STATE[state], stdout: `${JSON.stringify(scrubFields(result, env))}\n`, stderr: '' };
  }
}

/**
 * The trigger token as a server or a serializer might print it: raw, JSON
 * string-escaped, URL-encoded and base64. Longest first, so a shorter form
 * never splits a longer one before it is replaced.
 */
function tokenForms(token) {
  const forms = [token, JSON.stringify(token).slice(1, -1), encodeURIComponent(token), Buffer.from(token, 'utf8').toString('base64')];
  return [...new Set(forms)].filter(Boolean).sort((a, b) => b.length - a.length);
}

/** Replaces every form of the trigger token, so no printed line can carry it. */
function scrub(text, env) {
  const token = env[TOKEN_ENV];
  if (!token) return text;
  let out = text;
  for (const form of tokenForms(token)) out = out.split(form).join('[redacted]');
  return out;
}

/** Scrubs each string field before serializing, since JSON escaping would hide a token from a scrub of the finished line. */
function scrubFields(result, env) {
  return Object.fromEntries(Object.entries(result).map(([key, value]) => [key, typeof value === 'string' ? scrub(value, env) : value]));
}

if (require.main === module) {
  main(process.argv.slice(2), process.env).then(({ code, stdout, stderr }) => {
    if (stdout) process.stdout.write(scrub(stdout, process.env));
    if (stderr) process.stderr.write(scrub(stderr, process.env));
    process.exitCode = code;
  });
}
