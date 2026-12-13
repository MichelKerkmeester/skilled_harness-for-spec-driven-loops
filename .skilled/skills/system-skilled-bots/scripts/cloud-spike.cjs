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
// start went out at all: an `unavailable` with `sent: true` is a definite
// refusal from the vendor (a nonzero CLI exit, `ok: false`, an HTTP 4xx or 5xx).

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
const PRE_SEND_CODES = new Set(['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'EHOSTUNREACH', 'ENETUNREACH', 'UND_ERR_CONNECT_TIMEOUT']);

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
 * How a start call that went out but did not finish cleanly ends. A call
 * killed at the bound may have reached the vendor, so it is started-unknown;
 * a call that exited nonzero on its own is the vendor's definite refusal.
 */
function failedStart(base, label, call, parse) {
  if (!call.spawned) return unavailable(base, callFailure(label, call));
  const sent = { ...base, sent: true };
  if (call.timedOut) {
    const learned = parse(call.stdout);
    return startedUnknown({ ...sent, ...learned }, callFailure(label, call), call.stdout.replace(ANSI, '').trim());
  }
  return unavailable(sent, callFailure(label, call));
}

/** True when a fetch failed while connecting, so no part of the request went out. */
function failedBeforeSending(error) {
  const cause = error && error.cause;
  const code = cause && (cause.code || (Array.isArray(cause.errors) && cause.errors[0] && cause.errors[0].code));
  return PRE_SEND_CODES.has(code);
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

/** The task id at the end of a Codex task URL, or null when the URL does not parse. */
function codexTaskId(url) {
  try {
    return new URL(url).pathname.split('/').filter(Boolean).pop() || null;
  } catch {
    return null;
  }
}

async function runClaude(options, env) {
  const binary = findBinary('claude', env.PATH);
  const base = binaryBase('claude', binary);
  if (!binary) return unavailable(base, 'claude was not found on PATH');
  guardBinary(binary, options.live);

  const call = await runCommand(binary, [`--cloud=${options.task}`, '--output-format', 'json'], env, options.callMs);
  if (call.error || call.code !== 0) return failedStart(base, 'claude --cloud', call, claudeLearned);
  const sent = { ...base, sent: true };
  const started = parseClaudeStart(call.stdout);
  if (started.error) return unavailable(sent, `claude --cloud answered ok: false: ${started.error}`);
  if (!started.id || !SAFE_ID.test(started.id)) {
    return startedUnknown({ ...sent, url: started.url }, 'claude --cloud exited 0 but printed no usable session id', call.stdout.replace(ANSI, '').trim());
  }
  return awaitReply({ ...sent, id: started.id, url: started.url }, options, env);
}

async function runCodex(options, env) {
  const binary = findBinary('codex', env.PATH);
  const base = binaryBase('codex', binary);
  if (!binary) return unavailable(base, 'codex was not found on PATH');
  guardBinary(binary, options.live);

  const call = await runCommand(binary, ['cloud', 'exec', `--env=${options.codexEnv}`, '--', options.task], env, options.callMs);
  if (call.error || call.code !== 0) return failedStart(base, 'codex cloud exec', call, codexLearned);
  const sent = { ...base, sent: true };
  const printed = call.stdout.replace(ANSI, '').trim();
  const { id, url } = codexLearned(call.stdout);
  if (!id) {
    return startedUnknown({ ...sent, url }, 'codex cloud exec exited 0 but printed no usable task URL', printed);
  }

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

async function runRoutine(options, env) {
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

  let response;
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
  if (!response.ok) return unavailable(sent, `the trigger answered HTTP ${response.status}: ${firstLine(body) || (bodyError ? 'body broke off' : 'no body')}`);
  // A 2xx means the fire was accepted, so from here a missing id is an unknown session, not an absent one.
  if (bodyError) return startedUnknown(sent, `the trigger answered HTTP ${response.status}, then its body broke off: ${bodyError.message}`, body.trim());
  let fired;
  try {
    fired = JSON.parse(body);
  } catch {
    return startedUnknown(sent, 'the trigger answered 2xx with a body that is not JSON', body.trim());
  }
  const id = fired && typeof fired === 'object' ? fired.claude_code_session_id : undefined;
  const url = fired && typeof fired === 'object' && typeof fired.claude_code_session_url === 'string' ? fired.claude_code_session_url : null;
  if (typeof id !== 'string' || !SAFE_ID.test(id)) {
    return startedUnknown({ ...sent, url }, 'the trigger answered 2xx without a usable claude_code_session_id', body.trim());
  }
  return awaitReply({ ...sent, id, url }, options, env);
}

// ───────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

const ADAPTERS = { claude: runClaude, codex: runCodex, routine: runRoutine };

/** Runs one spike and returns the exit code with the text for each stream. */
async function main(argv, env) {
  let options;
  try {
    options = readOptions(argv);
    const outcome = await ADAPTERS[options.vendor](options, env);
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
    const result = { vendor, id: null, url: null, state: 'unavailable', finished: false, polls: 0, completion: null, sent: false, reason: `internal error: ${error.message}` };
    return { code: EXIT_BY_STATE.unavailable, stdout: `${JSON.stringify(scrubFields(result, env))}\n`, stderr: '' };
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
