// ───────────────────────────────────────────────────────────────────
// MODULE: Vendor Sandbox Delegate
// ───────────────────────────────────────────────────────────────────
//
// A bot that declares a delegate hands its task to a vendor cloud sandbox
// instead of starting a local executor. The two vendor surfaces are reached
// only through their CLIs: Claude Code cloud sessions and Codex cloud tasks
// through `codex exec --cloud`. The task text is bound to its flag or follows
// `--`, the child receives no GitHub credential, and no argument carries a
// bypass or skip-permission flag.
//
// This module starts the task, keeps the id, URL and branch the vendor
// reports, polls for its end on a bounded interval up to the bot's duration
// budget, and returns one typed outcome. The caller owns the run record and
// the lease: a refusal before a task exists leaves nothing to release, and an
// end of finished, failed or timeout returns so the run can release it.
//
// A Claude session has no status call. Its completion stands in as the reply
// file a Stop hook writes at `<reply dir>/<session_id>.txt`, or the file the
// cloud-spike fake writes there. A Codex cloud task is synchronous on the
// current CLI: `codex exec --cloud` stays with the task and reports its final
// state as it ends. A status error is retried with backoff up to five times
// and ends failed with the last error.

import { spawn } from 'node:child_process';
import { accessSync, constants, existsSync, mkdtempSync, realpathSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';

import { DELEGATE_KINDS, delegateBaseKind, isDelegateKind } from './definition.js';
import { delegateEnabled } from './repo-config.js';

import type { DelegateKind } from './definition.js';
import type { RepoConfig, Result } from './repo-config.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The default wait between two vendor status checks: thirty seconds. */
export const DEFAULT_POLL_INTERVAL_MS = 30_000;

/** Alias for the default poll interval. */
export const DELEGATE_POLL_INTERVAL_MS = DEFAULT_POLL_INTERVAL_MS;

/** The shortest gap between two status calls: ten seconds. */
export const MIN_STATUS_INTERVAL_MS = 10_000;

/** The default bound on one start CLI call. */
export const DEFAULT_CALL_TIMEOUT_MS = 60_000;

/** How many times a vendor status error is tried before the run fails with the last error. */
export const DELEGATE_STATUS_RETRIES = 5;

/** The first backoff between status retries; doubles each try. */
export const DELEGATE_STATUS_BACKOFF_MS = 1_000;

/** The most vendor output retained for the result's reason and raw fields. */
const OUTPUT_CAP_BYTES = 64 * 1024;

/** Session, task and environment ids become file names and argv entries, so only plain id characters pass. */
export const DELEGATE_ID_PATTERN = /^[A-Za-z0-9_-]{1,200}$/;

/** Environment variables the vendor child must never receive: host GitHub credentials, git helpers and bot secrets. */
const SENSITIVE_ENV_KEY = /^(?:GH_|GITHUB_|GIT_|SKILLED_BOT_SECRET_|SSH_ASKPASS$|SSH_AUTH_SOCK$|AI_SESSION_CHILD$|SKILLED_BOT_RUN_ID$|SKILLED_BOTS_STATE_ROOT$|SKILLED_BOTS_IDENTITY$|BOTS_SPIKE_ROUTINE_TOKEN$)/i;

const ANSI = /\u001b\[[0-9;]*m/g;

/** The labels the Codex CLI and the test fake print before a task line. */
const CODEX_LABEL = /^\s*\[(PENDING|READY|APPLIED|ERROR|DONE|RUNNING|QUEUED|FAILED|COMPLETED|SUCCESS)\]/m;

const SAFE_ID = DELEGATE_ID_PATTERN;

/** The end state of one delegated vendor task. */
export type DelegateState = 'finished' | 'failed' | 'timeout' | 'unavailable' | 'started-unknown';

/** What one delegated task run reports back to the runtime. */
export interface DelegateResult {
  vendor: 'claude' | 'codex';
  kind: DelegateKind;
  id: string | null;
  url: string | null;
  branch: string | null;
  state: DelegateState;
  finished: boolean;
  sent: boolean;
  polls: number;
  completion: string | null;
  binary: string | null;
  fake: boolean;
  raw?: string;
  reason?: string;
}

/** Everything one delegated task run needs. */
export interface DelegateInput {
  kind: DelegateKind;
  /** The whole task text the vendor session receives. */
  task: string;
  env: NodeJS.ProcessEnv;
  cwd?: string;
  /** The run's local branch, kept as vendorBranch when the vendor output names none. */
  branch?: string | null;
  /** The bot's duration budget in milliseconds. */
  maxDurationMs?: number;
  /** Tests and callers may shorten the polling interval; production clamps it to the minimum. */
  pollMs?: number;
  /** The bound on one CLI call. */
  callMs?: number;
  /** The Codex cloud environment id; falls back to the delegate environment variables. */
  codexEnv?: string | null;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

interface CommandResult {
  code: number | null;
  stdout: string;
  stderr: string;
  error: string | null;
  spawned: boolean;
  timedOut: boolean;
  finalSeen: boolean;
}

interface Learned {
  id: string | null;
  url: string | null;
  branch: string | null;
  status: 'pending' | 'done' | 'failed' | null;
  okFalse: string | null;
}

// ───────────────────────────────────────────────────────────────────
// 2. HELPERS
// ───────────────────────────────────────────────────────────────────

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sleepDefault(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Find the first executable named `name` on PATH, resolving links, or null. */
export function findDelegateBinary(name: string, envPath: string | undefined): string | null {
  for (const dir of (envPath ?? '').split(delimiter)) {
    if (dir === '') continue;
    const candidate = join(dir, name);
    try {
      accessSync(candidate, constants.X_OK);
      if (statSync(candidate).isFile()) return realpathSync(candidate);
    } catch {
      // Not here; keep walking PATH.
    }
  }
  return null;
}

function isFakeBinary(binary: string | null): boolean {
  return binary !== null && binary.includes('cloud-spike-fakes');
}

/**
 * The vendor CLI's environment: the caller's, minus GitHub credentials, git
 * helpers and bot secret variables, with the reply folder the Stop-hook fake
 * uses added when given. No GitHub credential ever reaches a vendor command.
 */
export function delegateChildEnv(env: NodeJS.ProcessEnv, extras: Record<string, string> = {}): NodeJS.ProcessEnv {
  const clean: NodeJS.ProcessEnv = {};
  for (const [key, value] of Object.entries(env)) {
    if (value === undefined) continue;
    if (SENSITIVE_ENV_KEY.test(key)) continue;
    clean[key] = value;
  }
  return { ...clean, ...extras };
}

/** The environment variable names a Codex cloud environment id may come from, in order. */
const CODEX_ENV_KEYS = ['BOTS_DELEGATE_CODEX_ENV', 'BOTS_CODEX_ENV', 'BOTS_CODEX_CLOUD_ENV', 'BOTS_DELEGATE_CODEX_ENV_ID', 'CODEX_CLOUD_ENV', 'CODEX_CLOUD_ENVIRONMENT', 'CODEX_ENV', 'CODEX_CLOUD_ENV_ID', 'BOTS_SPIKE_CODEX_ENV'] as const;

/** The Codex cloud environment id an input and environment name, or null when none is set. */
export function codexEnvId(input: { codexEnv?: string | null; env: NodeJS.ProcessEnv }): string | null {
  const candidates = [input.codexEnv, ...CODEX_ENV_KEYS.map((key) => input.env[key])];
  for (const candidate of candidates) {
    if (typeof candidate !== 'string') continue;
    const trimmed = candidate.trim();
    if (trimmed !== '') return trimmed;
  }
  return null;
}

/**
 * The argv one vendor command runs. A task that starts with `-` stays task
 * text because Claude binds it to `--cloud=` and Codex follows `--`, which
 * also keeps a dash-led env id from reading as a flag. No bypass or
 * skip-permission flag is ever added.
 */
export function delegateArgv(kind: DelegateKind, task: string, options: { codexEnv?: string | null } = {}): string[] {
  if (kind === 'claude-cloud') return [`--cloud=${task}`, '--output-format', 'json'];
  const env = options.codexEnv ?? null;
  return ['exec', '--cloud', ...(env !== null && env !== '' ? [`--env=${env}`] : []), '--', task];
}

function firstLine(text: string): string {
  return (text || '').replace(ANSI, '').split('\n').map((line) => line.trim()).find(Boolean) || '';
}

function callFailure(label: string, call: CommandResult): string {
  if (call.error) return `${label}: ${call.error}`;
  return `${label} exited ${call.code}: ${firstLine(call.stderr) || firstLine(call.stdout) || 'no output'}`;
}

function startedUnknown(base: DelegateResult, reason: string, raw: string): DelegateResult {
  return { ...base, state: 'started-unknown', finished: false, reason, ...(raw !== '' ? { raw } : {}) };
}

function unavailable(base: DelegateResult, reason: string): DelegateResult {
  return { ...base, state: 'unavailable', finished: false, reason };
}

function baseResult(kind: DelegateKind, binary: string | null): DelegateResult {
  const vendor = kind === 'claude-cloud' ? 'claude' : 'codex';
  return {
    vendor,
    kind,
    id: null,
    url: null,
    branch: null,
    state: 'unavailable',
    finished: false,
    sent: false,
    polls: 0,
    completion: null,
    binary,
    fake: isFakeBinary(binary),
  };
}

/**
 * Retry one vendor status read with exponential backoff. Five tries by
 * default; after the last failure the result names the last error so the run
 * can end failed with it.
 */
export async function retryStatus<T>(
  check: () => Promise<T> | T,
  options: { retries?: number; delayMs?: number; sleep?: (ms: number) => Promise<void> } = {},
): Promise<{ ok: true; value: T } | { ok: false; reason: 'status-failed'; detail: string; attempts: number }> {
  const retries = options.retries ?? DELEGATE_STATUS_RETRIES;
  const sleep = options.sleep ?? sleepDefault;
  let delay = options.delayMs ?? DELEGATE_STATUS_BACKOFF_MS;
  let lastError = 'status failed';
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      return { ok: true, value: await check() };
    } catch (error: unknown) {
      lastError = error instanceof Error ? error.message : String(error);
      if (attempt < retries) {
        await sleep(delay);
        delay *= 2;
      }
    }
  }
  return { ok: false, reason: 'status-failed', detail: lastError, attempts: retries };
}

/** Run one CLI call with no stdin and a bounded wait; never rejects. */
function runCommand(
  file: string,
  args: string[],
  env: NodeJS.ProcessEnv,
  cwd: string | undefined,
  timeoutMs: number,
  finalPattern?: RegExp,
): Promise<CommandResult> {
  return new Promise((resolve) => {
    const out: CommandResult = {
      code: null,
      stdout: '',
      stderr: '',
      error: null,
      spawned: false,
      timedOut: false,
      finalSeen: false,
    };
    let settled = false;
    let child: ReturnType<typeof spawn>;
    const finish = (): void => {
      if (settled) return;
      settled = true;
      resolve(out);
    };
    try {
      child = spawn(file, args, {
        ...(cwd !== undefined ? { cwd } : {}),
        env,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch (error: unknown) {
      out.error = error instanceof Error ? error.message : String(error);
      finish();
      return;
    }
    const timer = setTimeout(() => {
      out.timedOut = true;
      try {
        child.kill('SIGKILL');
      } catch {
        // The child already exited.
      }
    }, Math.max(1, timeoutMs));
    child.on('spawn', () => {
      out.spawned = true;
    });
    const keep = (key: 'stdout' | 'stderr') => (chunk: unknown): void => {
      const text = String(chunk);
      if (out[key].length < OUTPUT_CAP_BYTES) out[key] += text;
      if (key === 'stdout' && finalPattern !== undefined && !out.finalSeen && finalPattern.test(out.stdout.replace(ANSI, ''))) {
        out.finalSeen = true;
        try {
          child.kill('SIGKILL');
        } catch {
          // The child already exited.
        }
      }
    };
    child.stdout?.on('data', keep('stdout'));
    child.stderr?.on('data', keep('stderr'));
    child.on('error', (error: Error) => {
      clearTimeout(timer);
      out.error = error.message;
      finish();
    });
    child.on('close', (code: number | null, signal: NodeJS.Signals | null) => {
      clearTimeout(timer);
      out.code = code;
      if (signal !== null && out.error === null && !out.finalSeen) {
        out.error = out.timedOut ? `killed by ${signal} after ${timeoutMs / 1000}s` : `killed by ${signal}`;
      }
      if (out.finalSeen && out.code === null) out.code = 0;
      finish();
    });
  });
}

/** Poll `check` now and then every pollMs until it stops returning pending or the deadline passes. */
async function pollUntil(
  check: () => { state: 'pending' | 'done' | 'failed'; reason?: string },
  pollMs: number,
  deadline: number,
  now: () => number,
  sleep: (ms: number) => Promise<void>,
): Promise<{ polls: number; state: 'done' | 'failed' | 'timeout'; reason?: string }> {
  let polls = 0;
  for (;;) {
    polls += 1;
    const answer = check();
    if (answer.state === 'done' || answer.state === 'failed') {
      return { polls, state: answer.state, ...(answer.reason !== undefined ? { reason: answer.reason } : {}) };
    }
    if (now() + pollMs > deadline) {
      return { polls, state: 'timeout', reason: 'not finished within the duration budget' };
    }
    await sleep(pollMs);
  }
}

/** The session id, URL, branch and ok:false line a Claude cloud start printed. */
export function parseClaudeStart(stdout: string): Learned {
  const text = stdout.replace(ANSI, '');
  for (const line of text.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('{')) continue;
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (isPlainObject(parsed)) {
        if (parsed.ok === false) return { id: null, url: null, branch: null, status: null, okFalse: String(parsed.error || 'ok: false') };
        const id = typeof parsed.session_id === 'string' ? parsed.session_id : typeof parsed.id === 'string' ? parsed.id : null;
        const url = typeof parsed.url === 'string' ? parsed.url : null;
        const branch = firstString(parsed.branch, parsed.head_branch, parsed.headRef, parsed.branch_name, parsed.git_branch) ?? branchLine(text);
        const status = statusOf(parsed);
        return { id, url, branch, status, okFalse: null };
      }
    } catch {
      // Not the JSON line; the text form is tried below.
    }
  }
  const idMatch = text.match(/Session ID:\s*(\S+)/);
  const urlMatch = text.match(/View:\s*(\S+)/);
  const branch = branchLine(text);
  return {
    id: idMatch ? idMatch[1] ?? null : null,
    url: urlMatch ? urlMatch[1] ?? null : null,
    branch,
    status: labelStatus(text),
    okFalse: null,
  };
}

function firstString(...values: unknown[]): string | null {
  for (const value of values) if (typeof value === 'string' && value.trim() !== '') return value.trim();
  return null;
}

function branchLine(text: string): string | null {
  const match = text.match(/^\s*Branch:\s*(\S+)/m);
  return match ? match[1] ?? null : null;
}

function statusOf(value: unknown): Learned['status'] {
  if (typeof value !== 'string') return null;
  const status = value.toLowerCase();
  if (['pending', 'running', 'queued', 'in_progress', 'in-progress'].includes(status)) return 'pending';
  if (['error', 'failed', 'failure', 'cancelled', 'canceled'].includes(status)) return 'failed';
  if (['ready', 'applied', 'done', 'completed', 'success', 'finished', 'ok'].includes(status)) return 'done';
  return null;
}

function labelStatus(text: string): Learned['status'] {
  const match = CODEX_LABEL.exec(text);
  if (!match) return null;
  const label = match[1];
  if (label === 'PENDING' || label === 'RUNNING' || label === 'QUEUED') return 'pending';
  if (label === 'ERROR' || label === 'FAILED') return 'failed';
  return 'done';
}

function lastLabelStatus(text: string): Learned['status'] {
  let status: Learned['status'] = null;
  for (const match of text.matchAll(/^\s*\[(PENDING|READY|APPLIED|ERROR|DONE|RUNNING|QUEUED|FAILED|COMPLETED|SUCCESS)\]/gm)) {
    status = labelStatus(`[${match[1]}]`);
  }
  return status;
}

/** The task id at the end of a Codex task URL, or null when the URL does not parse. */
function codexTaskId(url: string): string | null {
  try {
    return new URL(url).pathname.split('/').filter(Boolean).pop() || null;
  } catch {
    return null;
  }
}

/** The task id, URL, branch and status a Codex exec report printed. */
export function parseCodexStart(stdout: string): Learned {
  const text = stdout.replace(ANSI, '');
  let id: string | null = null;
  let url: string | null = null;
  let branch: string | null = branchLine(text);
  let status: Learned['status'] = lastLabelStatus(text);
  for (const line of text.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('{')) continue;
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (!isPlainObject(parsed)) continue;
      const parsedId = firstString(parsed.task_id, parsed.taskId, parsed.id, parsed.session_id);
      const parsedUrl = firstString(parsed.url, parsed.task_url, parsed.taskUrl, parsed.session_url);
      if (parsedId !== null) id = parsedId;
      if (parsedUrl !== null) url = parsedUrl;
      const parsedBranch = firstString(parsed.branch, parsed.head_branch, parsed.headRef, parsed.branch_name, parsed.git_branch);
      if (parsedBranch !== null) branch = parsedBranch;
      const parsedStatus = statusOf(parsed.status) ?? statusOf(parsed.state);
      if (parsedStatus !== null) status = parsedStatus;
    } catch {
      // Not a JSON line.
    }
  }
  if (url === null) {
    const urls = text.split('\n').map((line) => line.trim()).filter((line) => /^https?:\/\//.test(line));
    const chosen = urls.filter((line) => line.includes('/codex/tasks/')).pop() ?? urls.pop() ?? null;
    url = chosen;
  }
  if (id === null) {
    const match = text.match(/Task ID:\s*(\S+)/);
    if (match) id = match[1] ?? null;
  }
  if (id === null && url !== null) id = codexTaskId(url);
  return { id, url, branch, status, okFalse: null };
}

function usableId(id: string | null): string | null {
  return id !== null && SAFE_ID.test(id) ? id : null;
}

function makeReplyDir(env: NodeJS.ProcessEnv): { dir: string; temp: boolean } {
  if (typeof env.BOTS_SPIKE_REPLY_DIR === 'string' && env.BOTS_SPIKE_REPLY_DIR !== '') {
    return { dir: env.BOTS_SPIKE_REPLY_DIR, temp: false };
  }
  const dir = mkdtempSync(join(env.TMPDIR ?? tmpdir(), 'skilled-bot-delegate-replies-'));
  return { dir, temp: true };
}

// ───────────────────────────────────────────────────────────────────
// 3. VENDOR ADAPTERS
// ───────────────────────────────────────────────────────────────────

async function runClaude(input: DelegateInput, now: () => number, sleep: (ms: number) => Promise<void>, deadline: number): Promise<DelegateResult> {
  const binary = findDelegateBinary('claude', input.env.PATH);
  const base = baseResult('claude-cloud', binary);
  if (binary === null) return unavailable(base, 'claude was not found on PATH');

  const reply = makeReplyDir(input.env);
  try {
    const pollMs = Math.max(input.pollMs ?? DEFAULT_POLL_INTERVAL_MS, MIN_STATUS_INTERVAL_MS);
    const callBudget = Math.max(1, Math.min(input.callMs ?? DEFAULT_CALL_TIMEOUT_MS, deadline - now()));
    const call = await runCommand(
      binary,
      delegateArgv('claude-cloud', input.task),
      delegateChildEnv(input.env, { BOTS_SPIKE_REPLY_DIR: reply.dir }),
      input.cwd,
      callBudget,
    );
    if (!call.spawned) return unavailable(base, callFailure('claude --cloud', call));
    const sent: DelegateResult = { ...base, sent: true };
    const learned = parseClaudeStart(call.stdout);
    const id = usableId(learned.id);
    const url = learned.url;
    const raw = call.stdout.replace(ANSI, '').trim();
    const clean = call.error === null && call.code === 0;
    if (!(clean && id !== null)) {
      const reason = clean ? 'claude --cloud exited 0 but printed no usable session id' : callFailure('claude --cloud', call);
      if (id !== null || url !== null) return startedUnknown({ ...sent, ...(id !== null ? { id } : {}), ...(url !== null ? { url } : {}), ...(learned.branch !== null ? { branch: learned.branch } : {}) }, reason, raw);
      if (learned.okFalse !== null) return unavailable(sent, `claude --cloud answered ok: false: ${learned.okFalse}`);
      return startedUnknown(sent, reason, raw);
    }
    const started: DelegateResult = {
      ...sent,
      id,
      url,
      branch: learned.branch ?? input.branch ?? null,
      polls: 0,
    };
    const replyFile = join(reply.dir, `${id}.txt`);
    const outcome = await pollUntil(
      () => ({ state: existsSync(replyFile) ? 'done' as const : 'pending' as const }),
      pollMs,
      deadline,
      now,
      sleep,
    );
    const finalBase: DelegateResult = { ...started, polls: outcome.polls, completion: 'reply-file' };
    if (outcome.state === 'done') return { ...finalBase, state: 'finished', finished: true };
    if (outcome.state === 'failed') return { ...finalBase, state: 'failed', finished: true, reason: String(outcome.reason ?? 'vendor session failed') };
    return { ...finalBase, state: 'timeout', finished: false, reason: String(outcome.reason ?? 'not finished within the duration budget'), raw };
  } finally {
    if (reply.temp) {
      try {
        rmSync(reply.dir, { recursive: true, force: true });
      } catch {
        // A leftover temp folder never changes a run's end.
      }
    }
  }
}

async function runCodex(input: DelegateInput, now: () => number, sleep: (ms: number) => Promise<void>, deadline: number): Promise<DelegateResult> {
  const binary = findDelegateBinary('codex', input.env.PATH);
  const base = baseResult('codex-cloud', binary);
  if (binary === null) return unavailable(base, 'codex was not found on PATH');
  const envId = codexEnvId(input);
  if (envId !== null && !SAFE_ID.test(envId)) {
    return unavailable(base, 'codex --env takes only letters, digits, _ and -');
  }

  const reply = makeReplyDir(input.env);
  try {
    const pollMs = Math.max(input.pollMs ?? DEFAULT_POLL_INTERVAL_MS, MIN_STATUS_INTERVAL_MS);
    const timeoutMs = Math.max(1, deadline - now());
    const call = await runCommand(
      binary,
      delegateArgv('codex-cloud', input.task, { codexEnv: envId }),
      delegateChildEnv(input.env, { BOTS_SPIKE_REPLY_DIR: reply.dir }),
      input.cwd,
      timeoutMs,
      /\[(?:READY|APPLIED|ERROR|DONE|FAILED|COMPLETED)\]/,
    );
    if (!call.spawned) return unavailable(base, callFailure('codex exec --cloud', call));
    const sent: DelegateResult = { ...base, sent: true };
    const learned = parseCodexStart(call.stdout);
    const id = usableId(learned.id);
    const url = learned.url;
    const raw = call.stdout.replace(ANSI, '').trim();
    const withLearned: DelegateResult = {
      ...sent,
      ...(id !== null ? { id } : {}),
      ...(url !== null ? { url } : {}),
      branch: learned.branch ?? input.branch ?? null,
      polls: 1,
    };
    if (call.timedOut) {
      return { ...withLearned, state: 'timeout', finished: false, completion: 'codex-status', reason: `not finished within ${(input.maxDurationMs ?? timeoutMs) / 1000}s`, ...(raw !== '' ? { raw } : {}) };
    }
    if (learned.status === 'failed') {
      return { ...withLearned, state: 'failed', finished: true, completion: 'codex-status', reason: callFailure('codex exec --cloud', call), ...(raw !== '' ? { raw } : {}) };
    }
    if (learned.status === 'pending' && call.error === null && call.code === 0) {
      // The task reported pending and the start call exited without a final signal; wait for the bound,
      // retrying a status error with backoff and failing with the last error after five tries.
      const checked = await retryStatus(
        () => pollUntil(() => ({ state: 'pending' as const }), pollMs, deadline, now, sleep),
        { delayMs: DELEGATE_STATUS_BACKOFF_MS, sleep },
      );
      if (!checked.ok) {
        return {
          ...withLearned,
          state: 'failed',
          finished: true,
          completion: 'codex-status',
          reason: checked.detail,
          ...(raw !== '' ? { raw } : {}),
        };
      }
      const outcome = checked.value;
      return {
        ...withLearned,
        polls: 1 + outcome.polls,
        state: 'timeout',
        finished: false,
        completion: 'codex-status',
        reason: outcome.reason ?? 'not finished within the duration budget',
        ...(raw !== '' ? { raw } : {}),
      };
    }
    const clean = (call.error === null && call.code === 0) || call.finalSeen;
    if (clean) {
      if (learned.status === 'done' || (id !== null && learned.status === null)) {
        return { ...withLearned, state: 'finished', finished: true, completion: 'codex-status', ...(raw !== '' ? { raw } : {}) };
      }
      if (id === null && url === null) {
        return startedUnknown(withLearned, 'codex exec --cloud exited 0 but printed no usable task id', raw);
      }
      return { ...withLearned, state: 'finished', finished: true, completion: 'codex-status', ...(raw !== '' ? { raw } : {}) };
    }
    const usageError = call.code === 2 && id === null && url === null;
    if (usageError) {
      return unavailable(sent, `${callFailure('codex exec --cloud', call)} (a usage error, before any network call)`);
    }
    const reason = callFailure('codex exec --cloud', call);
    if (id !== null || url !== null) return startedUnknown(withLearned, reason, raw);
    return startedUnknown(sent, reason, raw);
  } finally {
    if (reply.temp) {
      try {
        rmSync(reply.dir, { recursive: true, force: true });
      } catch {
        // A leftover temp folder never changes a run's end.
      }
    }
  }
}

/**
 * Start one vendor cloud task and wait for its end within the duration budget.
 *
 * @returns The vendor, id, URL, branch and state, with `finished` true for a
 *   vendor-reported done or failed end and false for timeout, unavailable or
 *   started-unknown.
 */
export async function runDelegate(input: DelegateInput): Promise<DelegateResult> {
  if (!isDelegateKind(input.kind)) {
    const base = baseResult('claude-cloud', null);
    return { ...base, state: 'unavailable', reason: `unknown delegate kind: ${String(input.kind)}` };
  }
  const now = input.now ?? (() => Date.now());
  const sleep = input.sleep ?? sleepDefault;
  const deadline = now() + (input.maxDurationMs ?? 120 * 60_000);
  return input.kind === 'claude-cloud'
    ? runClaude(input, now, sleep, deadline)
    : runCodex(input, now, sleep, deadline);
}

/** Alias for callers that name the action rather than the module. */
export const delegateTask = runDelegate;

/** The local executor kind a delegate kind runs beside in the posture record. */
export function delegateExecutorKind(kind: DelegateKind): string {
  return delegateBaseKind(kind);
}

/** Whether a bot definition may delegate under a repository config. */
export function delegateAllowed(kind: DelegateKind | null, config: Pick<RepoConfig, 'delegate'>): Result<DelegateKind | null> {
  if (kind === null) return { ok: true, value: null };
  if (!delegateEnabled(config)) return { ok: false, reason: 'delegate-disabled', detail: `${kind} needs delegate.enabled: true in bots/config.json` };
  return { ok: true, value: kind };
}

export { DELEGATE_KINDS };
