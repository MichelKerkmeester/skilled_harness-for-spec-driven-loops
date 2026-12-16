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
import { accessSync, constants, existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync } from 'node:fs';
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

/** Environment variables the vendor child may inherit: only what the CLI needs to start, never host credentials or provider overrides. */
const ALLOWED_ENV_KEYS: ReadonlySet<string> = new Set([
  'PATH',
  'HOME',
  'USER',
  'LOGNAME',
  'SHELL',
  'TMPDIR',
  'LANG',
  'TERM',
  'TZ',
]);

/** Whether an environment key may pass to a vendor child; the login token is the one vendor-specific extra. */
function allowedEnvKey(key: string, kind: DelegateKind | null): boolean {
  if (ALLOWED_ENV_KEYS.has(key)) return true;
  if (key.startsWith('LC_')) return true;
  if (key.startsWith('FAKE_')) return true;
  if (kind === 'claude-cloud' && key === 'CLAUDE_CODE_OAUTH_TOKEN') return true;
  return false;
}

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
  /** The bot's duration budget in milliseconds. */
  maxDurationMs?: number;
  /** Tests and callers may shorten the polling interval; production clamps it to the minimum. */
  pollMs?: number;
  /** The bound on one CLI call. */
  callMs?: number;
  /** The Codex cloud environment id; falls back to the delegate environment variables. */
  codexEnv?: string | null;
  /** Ends the vendor child and returns promptly; the caller names the reason. */
  abortSignal?: AbortSignal;
  /** Called with the vendor child's pid once it is spawned. */
  onSpawn?: (pid: number) => void;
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
  aborted: boolean;
  finalSeen: boolean;
}

interface CommandControl {
  abortSignal?: AbortSignal;
  onSpawn?: (pid: number) => void;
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
 * The vendor CLI's environment: only the allowlisted keys the CLI needs to
 * start, the vendor's own login token, and test fake keys, with the reply
 * folder the Stop-hook fake uses added when given. No provider credential,
 * base URL, Codex home or arbitrary host secret ever reaches a vendor command.
 */
export function delegateChildEnv(env: NodeJS.ProcessEnv, extras: Record<string, string> = {}, kind: DelegateKind | null = null): NodeJS.ProcessEnv {
  const clean: NodeJS.ProcessEnv = {};
  for (const [key, value] of Object.entries(env)) {
    if (value === undefined) continue;
    if (!allowedEnvKey(key, kind)) continue;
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

/** Signal a vendor child's own process group, falling back to the child itself when the group is gone. */
function killProcessGroup(child: ReturnType<typeof spawn> | undefined): void {
  if (child === undefined) return;
  const pid = child.pid;
  if (pid !== undefined && process.platform !== 'win32') {
    try {
      process.kill(-pid, 'SIGKILL');
      return;
    } catch {
      // The group is already gone; fall back to the direct child.
    }
  }
  try {
    child.kill('SIGKILL');
  } catch {
    // The child already exited.
  }
}

/** Run one CLI call with no stdin and a bounded wait; never rejects. The child leads its own process group. */
function runCommand(
  file: string,
  args: string[],
  env: NodeJS.ProcessEnv,
  cwd: string | undefined,
  timeoutMs: number,
  finalPattern?: RegExp,
  control: CommandControl = {},
): Promise<CommandResult> {
  return new Promise((resolve) => {
    const out: CommandResult = {
      code: null,
      stdout: '',
      stderr: '',
      error: null,
      spawned: false,
      timedOut: false,
      aborted: false,
      finalSeen: false,
    };
    const signal = control.abortSignal;
    const isAborted = (): boolean => signal?.aborted === true;
    if (isAborted()) {
      out.aborted = true;
      out.error = 'aborted before start';
      resolve(out);
      return;
    }
    let settled = false;
    let child: ReturnType<typeof spawn> | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const cleanup = (): void => {
      if (timer !== undefined) clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      child?.stdout?.destroy();
      child?.stderr?.destroy();
    };
    const finish = (): void => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(out);
    };
    const onAbort = (): void => {
      out.aborted = true;
      out.error = 'aborted by signal';
      killProcessGroup(child);
      finish();
    };
    try {
      child = spawn(file, args, {
        ...(cwd !== undefined ? { cwd } : {}),
        env,
        stdio: ['ignore', 'pipe', 'pipe'],
        detached: true,
      });
    } catch (error: unknown) {
      out.error = error instanceof Error ? error.message : String(error);
      finish();
      return;
    }
    out.spawned = child.pid !== undefined;
    child.on('spawn', () => {
      out.spawned = true;
    });
    child.stdout?.on('error', () => {});
    child.stderr?.on('error', () => {});
    const keep = (key: 'stdout' | 'stderr') => (chunk: unknown): void => {
      const text = String(chunk);
      if (out[key].length < OUTPUT_CAP_BYTES) out[key] += text;
      if (key === 'stdout' && finalPattern !== undefined && !out.finalSeen && finalPattern.test(out.stdout.replace(ANSI, ''))) {
        out.finalSeen = true;
        killProcessGroup(child);
      }
    };
    child.stdout?.on('data', keep('stdout'));
    child.stderr?.on('data', keep('stderr'));
    child.on('error', (error: Error) => {
      if (out.error === null) out.error = error.message;
      finish();
    });
    child.on('close', (code: number | null, signal: NodeJS.Signals | null) => {
      if (settled) return;
      out.code = code;
      if (signal !== null && out.error === null && !out.finalSeen) {
        out.error = out.timedOut ? `killed by ${signal} after ${timeoutMs / 1000}s` : `killed by ${signal}`;
      }
      if (out.finalSeen && out.code === null) out.code = 0;
      finish();
    });
    if (signal !== undefined) signal.addEventListener('abort', onAbort, { once: true });
    timer = setTimeout(() => {
      out.timedOut = true;
      out.error = `killed by SIGKILL after ${timeoutMs / 1000}s`;
      killProcessGroup(child);
      finish();
    }, Math.max(1, timeoutMs));
    if (child.pid !== undefined) {
      try {
        control.onSpawn?.(child.pid);
      } catch {
        // A spawn observer never changes what the child does.
      }
    }
    if (!settled && isAborted()) onAbort();
  });
}

/** Wait one poll interval, waking early when the run's abort signal fires. */
async function waitForPoll(ms: number, sleep: (ms: number) => Promise<void>, signal: AbortSignal | undefined): Promise<boolean> {
  if (signal === undefined) {
    await sleep(ms);
    return false;
  }
  if (signal.aborted) return true;
  let waiting: Promise<void>;
  try {
    waiting = Promise.resolve(sleep(ms));
  } catch {
    waiting = Promise.resolve();
  }
  return new Promise<boolean>((resolve) => {
    let settled = false;
    const onAbort = (): void => {
      if (settled) return;
      settled = true;
      signal.removeEventListener('abort', onAbort);
      resolve(true);
    };
    signal.addEventListener('abort', onAbort, { once: true });
    waiting.then(() => {
      if (settled) return;
      settled = true;
      signal.removeEventListener('abort', onAbort);
      resolve(false);
    });
  });
}

/** Poll `check` now and then every pollMs until it stops returning pending, the deadline passes or the run aborts. */
async function pollUntil(
  check: () => { state: 'pending' | 'done' | 'failed'; reason?: string },
  pollMs: number,
  deadline: number,
  now: () => number,
  sleep: (ms: number) => Promise<void>,
  abortSignal?: AbortSignal,
): Promise<{ polls: number; state: 'done' | 'failed' | 'timeout'; reason?: string }> {
  let polls = 0;
  for (;;) {
    if (abortSignal?.aborted === true) return { polls, state: 'timeout', reason: 'aborted' };
    polls += 1;
    const answer = check();
    if (answer.state === 'done' || answer.state === 'failed') {
      return { polls, state: answer.state, ...(answer.reason !== undefined ? { reason: answer.reason } : {}) };
    }
    if (now() + pollMs > deadline) {
      return { polls, state: 'timeout', reason: 'not finished within the duration budget' };
    }
    if (await waitForPoll(pollMs, sleep, abortSignal)) return { polls, state: 'timeout', reason: 'aborted' };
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

/** Whether a Codex task URL parses, is https and names a task under /codex/tasks/. */
function validCodexTaskUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.pathname.includes('/codex/tasks/');
  } catch {
    return false;
  }
}

/** The task id at the end of a valid Codex task URL, or null when the URL is not one. */
function codexTaskId(url: string): string | null {
  if (!validCodexTaskUrl(url)) return null;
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
      if (parsedUrl !== null && validCodexTaskUrl(parsedUrl)) url = parsedUrl;
      const parsedBranch = firstString(parsed.branch, parsed.head_branch, parsed.headRef, parsed.branch_name, parsed.git_branch);
      if (parsedBranch !== null) branch = parsedBranch;
      const parsedStatus = statusOf(parsed.status) ?? statusOf(parsed.state);
      if (parsedStatus !== null) status = parsedStatus;
    } catch {
      // Not a JSON line.
    }
  }
  if (url === null) {
    const urls = text.split('\n').map((line) => line.trim()).filter((line) => /^https?:\/\//.test(line) && validCodexTaskUrl(line));
    url = urls.filter((line) => line.includes('/codex/tasks/')).pop() ?? null;
  }
  if (id === null) {
    const match = text.match(/Task ID:\s*(\S+)/);
    if (match) id = match[1] ?? null;
  }
  if (url !== null && (id === null || !SAFE_ID.test(id))) id = codexTaskId(url) ?? (id !== null && SAFE_ID.test(id) ? id : null);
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

/**
 * Why the host's Codex config cannot run an OpenAI-only cloud task, or null
 * when no other provider is configured. Only a top-level model_provider counts;
 * a provider set inside a profile or provider table is not the active default.
 * The child never receives CODEX_HOME, so it reads the HOME config: both that
 * file and the CODEX_HOME one are checked, and either one refuses.
 */
function codexProviderRefusal(env: NodeJS.ProcessEnv): string | null {
  const paths: string[] = [];
  const codexHome = env.CODEX_HOME?.trim();
  const home = env.HOME?.trim();
  if (home !== undefined && home !== '') paths.push(join(home, '.codex', 'config.toml'));
  if (codexHome !== undefined && codexHome !== '') paths.push(join(codexHome, 'config.toml'));
  for (const configPath of paths) {
    const provider = topLevelCodexProvider(configPath);
    if (provider !== null && provider !== 'openai') {
      return `codex-cloud needs the openai model provider, but ${configPath} sets model_provider = ${provider === '' ? '""' : provider}`;
    }
  }
  return null;
}

/** The top-level model_provider one Codex config file sets, or null when it sets none or cannot be read. */
function topLevelCodexProvider(configPath: string): string | null {
  let text: string;
  try {
    text = readFileSync(configPath, 'utf8');
  } catch {
    return null;
  }
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line === '' || line.startsWith('#')) continue;
    if (line.startsWith('[')) return null;
    const match = /^model_provider\s*=\s*(?:"([^"]*)"|'([^']*)'|([A-Za-z0-9_.-]+))/.exec(line);
    if (match !== null) return (match[1] ?? match[2] ?? match[3] ?? '').trim();
  }
  return null;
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
      delegateChildEnv(input.env, { BOTS_SPIKE_REPLY_DIR: reply.dir }, 'claude-cloud'),
      input.cwd,
      callBudget,
      undefined,
      {
        ...(input.abortSignal !== undefined ? { abortSignal: input.abortSignal } : {}),
        ...(input.onSpawn !== undefined ? { onSpawn: input.onSpawn } : {}),
      },
    );
    const learned = parseClaudeStart(call.stdout);
    const id = usableId(learned.id);
    const url = learned.url;
    const branch = learned.branch;
    const raw = call.stdout.replace(ANSI, '').trim();
    if (!call.spawned) {
      if (call.aborted || input.abortSignal?.aborted === true) {
        return { ...base, state: 'timeout', finished: false, reason: 'aborted', ...(raw !== '' ? { raw } : {}) };
      }
      return unavailable(base, callFailure('claude --cloud', call));
    }
    const sent: DelegateResult = { ...base, sent: true };
    const learnedFields: Partial<DelegateResult> = {
      ...(id !== null ? { id } : {}),
      ...(url !== null ? { url } : {}),
      ...(branch !== null ? { branch } : {}),
    };
    if (call.aborted || input.abortSignal?.aborted === true) {
      return { ...sent, ...learnedFields, state: 'timeout', finished: false, reason: 'aborted', ...(raw !== '' ? { raw } : {}) };
    }
    if (call.timedOut) {
      return {
        ...sent,
        ...learnedFields,
        state: 'timeout',
        finished: false,
        reason: `claude --cloud did not finish its start within ${callBudget / 1000}s`,
        ...(raw !== '' ? { raw } : {}),
      };
    }
    const clean = call.error === null && call.code === 0;
    if (!(clean && id !== null)) {
      const reason = clean ? 'claude --cloud exited 0 but printed no usable session id' : callFailure('claude --cloud', call);
      if (id !== null || url !== null) return startedUnknown({ ...sent, ...learnedFields }, reason, raw);
      if (learned.okFalse !== null) return unavailable(sent, `claude --cloud answered ok: false: ${learned.okFalse}`);
      return startedUnknown(sent, reason, raw);
    }
    const started: DelegateResult = {
      ...sent,
      id,
      url,
      branch,
      polls: 0,
    };
    const replyFile = join(reply.dir, `${id}.txt`);
    const outcome = await pollUntil(
      () => ({ state: existsSync(replyFile) ? 'done' as const : 'pending' as const }),
      pollMs,
      deadline,
      now,
      sleep,
      input.abortSignal,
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
  const providerRefusal = codexProviderRefusal(input.env);
  if (providerRefusal !== null) return unavailable(base, providerRefusal);

  const reply = makeReplyDir(input.env);
  try {
    const pollMs = Math.max(input.pollMs ?? DEFAULT_POLL_INTERVAL_MS, MIN_STATUS_INTERVAL_MS);
    const timeoutMs = Math.max(1, deadline - now());
    const call = await runCommand(
      binary,
      delegateArgv('codex-cloud', input.task, { codexEnv: envId }),
      delegateChildEnv(input.env, { BOTS_SPIKE_REPLY_DIR: reply.dir }, 'codex-cloud'),
      input.cwd,
      timeoutMs,
      /\[(?:READY|APPLIED|ERROR|DONE|FAILED|COMPLETED)\]/,
      {
        ...(input.abortSignal !== undefined ? { abortSignal: input.abortSignal } : {}),
        ...(input.onSpawn !== undefined ? { onSpawn: input.onSpawn } : {}),
      },
    );
    const learned = parseCodexStart(call.stdout);
    const url = learned.url;
    const id = usableId(learned.id) ?? (url !== null ? usableId(codexTaskId(url)) : null);
    const branch = learned.branch;
    const raw = call.stdout.replace(ANSI, '').trim();
    if (!call.spawned) {
      if (call.aborted || input.abortSignal?.aborted === true) {
        return { ...base, state: 'timeout', finished: false, reason: 'aborted', ...(raw !== '' ? { raw } : {}) };
      }
      return unavailable(base, callFailure('codex exec --cloud', call));
    }
    const sent: DelegateResult = { ...base, sent: true };
    const withLearned: DelegateResult = {
      ...sent,
      ...(id !== null ? { id } : {}),
      ...(url !== null ? { url } : {}),
      ...(branch !== null ? { branch } : {}),
      polls: 1,
    };
    if (call.aborted || input.abortSignal?.aborted === true) {
      return { ...withLearned, state: 'timeout', finished: false, completion: 'codex-status', reason: 'aborted', ...(raw !== '' ? { raw } : {}) };
    }
    if (call.timedOut) {
      return { ...withLearned, state: 'timeout', finished: false, completion: 'codex-status', reason: `not finished within ${(input.maxDurationMs ?? timeoutMs) / 1000}s`, ...(raw !== '' ? { raw } : {}) };
    }
    if (learned.status === 'failed') {
      return { ...withLearned, state: 'failed', finished: true, completion: 'codex-status', reason: callFailure('codex exec --cloud', call), ...(raw !== '' ? { raw } : {}) };
    }
    if (learned.status === 'pending' && call.error === null && call.code === 0) {
      // The Codex CLI has no status read: wait for the bound without a vendor status retry.
      const outcome = await pollUntil(() => ({ state: 'pending' as const }), pollMs, deadline, now, sleep, input.abortSignal);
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
      if (id !== null) {
        return { ...withLearned, state: 'finished', finished: true, completion: 'codex-status', ...(raw !== '' ? { raw } : {}) };
      }
      return startedUnknown(withLearned, 'codex exec --cloud exited 0 but printed no usable task id', raw);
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
