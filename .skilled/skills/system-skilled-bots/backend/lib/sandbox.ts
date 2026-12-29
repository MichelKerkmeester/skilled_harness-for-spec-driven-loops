// ───────────────────────────────────────────────────────────────────
// MODULE: Per-Run Sandboxes
// ───────────────────────────────────────────────────────────────────
//
// A sandboxed run starts one fresh provider sandbox, clones the run's base
// commit inside it from a git bundle, injects only run-scoped tokens and
// the git credential helper, runs the executor, downloads new commits for
// the push step and destroys the sandbox on every path. The host state
// root and vault never enter the sandbox: the environment is built from a
// small allowlist and the workload arrives as a bundle and a prompt.
//
// The provider interface has one implementation for local tests and two
// thin vendor adapters. Destroy is tried three times and a sandbox that
// still survives is recorded as sandbox-leaked with its id, so an operator
// can find it before it bills.

import { spawnSync } from 'node:child_process';
import { appendFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, sep } from 'node:path';

import { resolveClaudePermissionMode } from '../engine/executor-config.js';
import { prepareGatewayRun } from './gateway.js';
import { withRunToken } from './github-app.js';
import { resolveIdentity } from './identity.js';
import { defaultRepoConfig, readRepoConfig } from './repo-config.js';
import { createDaytonaProvider } from './sandbox-daytona.js';
import { createE2BProvider } from './sandbox-e2b.js';
import { createFakeSandboxProvider, SANDBOX_VIRTUAL_ROOT } from './sandbox-fake.js';
import { FINAL_ANSWER_FILE, PI_ANSWER_FAILED, readPiFinal, withLiveStepArgs } from './run-steps.js';
import { userStateRoot } from './state-root.js';
import { COST_CAPPED, GATEWAY_UNAVAILABLE, STOPPED_BY_OPERATOR } from './run-record.js';

import type { ExecutorConfig } from '../engine/executor-config.js';
import type { LiveStepsInput } from './dispatch.js';
import type { GatewayPrepared, GatewayRoute } from './gateway.js';
import type { RepoConfig, Result, SandboxConfig } from './repo-config.js';
import type { RunCost } from './run-cost.js';
import type { FailureClass, RunOutputFormat } from './run-record.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The reason a provider could not start a sandbox, so no run began. */
export const SANDBOX_UNAVAILABLE = 'sandbox-unavailable';

/** The event recorded when a sandbox outlives three destroy tries. */
export const SANDBOX_LEAKED = 'sandbox-leaked';

/** How many times destroy is tried before a leak is recorded. */
export const SANDBOX_DESTROY_TRIES = 3;

/** The virtual root every path a sandboxed run touches lives under. */
export const SANDBOX_ROOT = SANDBOX_VIRTUAL_ROOT;

/** The clone inside a sandbox. */
const SANDBOX_REPO_DIR = `${SANDBOX_VIRTUAL_ROOT}/work/repo`;
const SANDBOX_WORK_DIR = `${SANDBOX_VIRTUAL_ROOT}/work`;
const SANDBOX_LINEAGE_DIR = `${SANDBOX_WORK_DIR}/lineage`;
const SANDBOX_HOME_DIR = `${SANDBOX_VIRTUAL_ROOT}/home`;
const SANDBOX_TMP_DIR = `${SANDBOX_VIRTUAL_ROOT}/tmp`;
const SANDBOX_BIN_DIR = `${SANDBOX_VIRTUAL_ROOT}/bin`;
const SANDBOX_BUNDLE_IN = `${SANDBOX_WORK_DIR}/repo.bundle`;
const SANDBOX_BUNDLE_OUT = `${SANDBOX_WORK_DIR}/out.bundle`;
const SANDBOX_HELPER_PATH = `${SANDBOX_BIN_DIR}/git-credential-skilled-bot`;
const SANDBOX_GIT_TOKEN_ENV = 'SKILLED_BOT_GIT_TOKEN';

/** The environment variables a sandbox child may inherit from the host, never a credential or a state path. */
const SANDBOX_ENV_PASSTHROUGH = ['PATH', 'LANG', 'LC_ALL', 'LC_CTYPE', 'TZ', 'TERM', 'USER', 'LOGNAME'] as const;

/** The shapes a provider create request carries. */
export interface SandboxCreateRequest {
  runId: string;
  timeoutMs?: number;
  image?: string;
  signal?: AbortSignal;
}

/** The created sandbox identity. */
export interface SandboxCreated {
  id: string;
}

/** One command run inside a sandbox. */
export interface SandboxExecOptions {
  cwd?: string;
  env?: Record<string, string>;
  input?: string;
  timeoutMs?: number;
  signal?: AbortSignal;
  onSpawn?: (pid: number) => void;
  onStdout?: (chunk: string) => void;
  onStderr?: (chunk: string) => void;
}

/** What one command inside a sandbox returned. */
export interface SandboxExecResult {
  exitCode: number | null;
  stdout: string;
  stderr: string;
  timedOut?: boolean;
  aborted?: boolean;
}

/** The one provider surface every adapter implements. */
export interface SandboxProvider {
  readonly name: string;
  create(request: SandboxCreateRequest): Promise<SandboxCreated>;
  upload(id: string, path: string, content: string | Uint8Array): Promise<void>;
  exec(id: string, command: string, args?: readonly string[], options?: SandboxExecOptions): Promise<SandboxExecResult>;
  download(id: string, path: string): Promise<Uint8Array>;
  destroy(id: string): Promise<void>;
}

/** What one sandboxed dispatch reports back to the runtime. */
export interface SandboxDispatchOutcome {
  clean: boolean;
  reason: string | null;
  detail: string | null;
  class: FailureClass | null;
  runnerExit: number;
  stdout: string;
  stderr: string;
  elapsedMs: number;
  dispatched: boolean;
  model?: string | null;
  gatewayCost?: RunCost | null;
  /** The format stdout is in when it is not the kind's own; absent means the kind's own. */
  outputFormat?: RunOutputFormat;
}

/** Everything one sandboxed dispatch needs. */
export interface SandboxDispatchInput {
  config: SandboxConfig;
  repoConfig?: RepoConfig;
  stateRoot?: string;
  identity?: string | null;
  provider?: SandboxProvider;
  executor: ExecutorConfig;
  prompt: string;
  runId: string;
  cwd: string;
  parentEnv: NodeJS.ProcessEnv;
  /** False only for a bot that opted out of the locked start, so an absent value starts it locked. */
  lockedStart?: boolean;
  boundSeconds: number;
  boundIsBudget?: boolean;
  gateway?: GatewayRoute;
  extraEnv?: Record<string, string>;
  abortSignal?: AbortSignal;
  stateLogPath?: string;
  receiptDir?: string;
  stdoutLogPath?: string;
  onSpawn?: (pid: number) => void;
  /**
   * Called once, just before the executor command is sent to the sandbox. A remote provider
   * has no local pid to report through onSpawn, so this is the only sign the command may have run.
   */
  onCommitted?: () => void;
  onActivity?: () => void;
  /** Present when the run shows its steps. The answer path is the host's; the child writes to one inside its sandbox. */
  liveSteps?: LiveStepsInput;
}

/** What the sandbox provider factory needs to resolve a provider and its key. */
export interface SandboxProviderInput {
  config: SandboxConfig;
  stateRoot: string;
  identity: string | null;
  env: NodeJS.ProcessEnv;
}

interface SandboxBuiltCommand {
  command: string;
  args: string[];
  input?: string;
  cwd?: string;
  env?: Record<string, string>;
  effectiveConfig?: { model?: string | null };
}

interface DestroyLeakInfo {
  provider: string;
  sandboxId: string;
  attempts: number;
  error: string;
}

// ───────────────────────────────────────────────────────────────────
// 2. HELPERS
// ───────────────────────────────────────────────────────────────────

const requireCjs = createRequire(import.meta.url);

interface OpencodeResolverRequest {
  command: string;
  cwd: string;
  env: Record<string, string | undefined>;
}

interface FanoutModule {
  buildLineageCommand: (
    lineage: Record<string, unknown>,
    prompt: string,
    sandbox: string,
    permission: string,
    options: {
      env: Record<string, string | undefined>;
      cwd: string;
      directoryRoot: string;
      lineageDir?: string;
      lockedStart?: boolean;
      hostSignIn?: boolean;
      resolveOpencodeAgents?: (input: OpencodeResolverRequest) => unknown;
    },
  ) => SandboxBuiltCommand;
  opencodeReadOnlyGap: (agents: unknown, agentId: string) => string | null;
}

function fanoutModule(): FanoutModule {
  return requireCjs('../engine/fanout-run.cjs') as FanoutModule;
}

const SANDBOX_OPENCODE_AGENT = 'build';

function sandboxLineageCommand(input: {
  executor: ExecutorConfig;
  prompt: string;
  env: Record<string, string>;
  cwd: string;
  lineageDir?: string | null;
  lockedStart?: boolean;
  onOpencodeResolver?: (request: OpencodeResolverRequest) => void;
}): SandboxBuiltCommand {
  const fanout = fanoutModule();
  const sandbox = input.executor.sandboxMode ?? 'workspace-write';
  const lockedStart = input.lockedStart ?? true;
  // The sandbox resolves OpenCode's agents inside itself after the clone, so the
  // host-side builder gets a placeholder that satisfies its local gap check.
  const placeholderAgents = [
    { id: SANDBOX_OPENCODE_AGENT, permissions: [{ action: '*', resource: '*', effect: 'deny' }] },
  ];
  const resolveOpencodeAgents = input.executor.kind === 'cli-opencode'
    ? (request: OpencodeResolverRequest): unknown => {
        input.onOpencodeResolver?.(request);
        return placeholderAgents;
      }
    : undefined;
  const built = fanout.buildLineageCommand(
    {
      kind: input.executor.kind,
      model: input.executor.model,
      sandboxMode: sandbox,
      reasoningEffort: input.executor.reasoningEffort,
      serviceTier: input.executor.serviceTier,
      ...(input.executor.kind === 'cli-codex' && lockedStart ? { liveTools: { webSearch: 'disabled' } } : {}),
    },
    input.prompt,
    sandbox,
    resolveClaudePermissionMode(sandbox),
    {
      env: input.env,
      cwd: input.cwd,
      directoryRoot: input.cwd,
      lockedStart,
      // The child runs on another machine, which has no sign-in file of this host.
      hostSignIn: false,
      ...(input.lineageDir !== undefined && input.lineageDir !== null ? { lineageDir: input.lineageDir } : {}),
      ...(resolveOpencodeAgents !== undefined ? { resolveOpencodeAgents } : {}),
    },
  );
  const hostLineageDir = input.lineageDir ?? null;
  const mapPath = (value: string): string => {
    if (hostLineageDir === null) return value;
    if (value === hostLineageDir) return SANDBOX_LINEAGE_DIR;
    if (value.startsWith(`${hostLineageDir}${sep}`) || value.startsWith(`${hostLineageDir}/`)) {
      return `${SANDBOX_LINEAGE_DIR}${value.slice(hostLineageDir.length).replace(/\\/g, '/')}`;
    }
    return value;
  };
  const mappedEnv = built.env === undefined
    ? undefined
    : Object.fromEntries(Object.entries(built.env).map(([key, value]) => [key, mapPath(value)]));
  return {
    command: built.command,
    args: built.args.map(mapPath),
    ...(built.input !== undefined ? { input: built.input } : {}),
    ...(built.cwd !== undefined ? { cwd: mapPath(built.cwd) } : {}),
    ...(mappedEnv !== undefined ? { env: mappedEnv } : {}),
    ...(built.effectiveConfig !== undefined ? { effectiveConfig: { model: built.effectiveConfig.model ?? null } } : {}),
  };
}

function listFilesRecursive(root: string, prefix = ''): Array<{ relative: string; full: string }> {
  const out: Array<{ relative: string; full: string }> = [];
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const relative = prefix === '' ? entry.name : `${prefix}/${entry.name}`;
    const full = join(root, entry.name);
    if (entry.isDirectory()) out.push(...listFilesRecursive(full, relative));
    else if (entry.isFile()) out.push({ relative, full });
  }
  return out;
}

/**
 * Point the hooks of a Vibe run at the clone. The renderer anchors each guard
 * script to the checkout on this host, a folder the sandbox does not have.
 */
function hooksForSandbox(text: string): string {
  const hostRoot = /\\"(\/[^"\\]+?)\/\.vibe\/plugins\//.exec(text)?.[1];
  return hostRoot === undefined ? text : text.split(`${hostRoot}/`).join(`${SANDBOX_REPO_DIR}/`);
}

async function uploadLineageTree(provider: SandboxProvider, id: string, hostDir: string): Promise<void> {
  for (const file of listFilesRecursive(hostDir)) {
    let content: string | Uint8Array = readFileSync(file.full);
    if (file.relative === 'vibe-home/trusted_folders.toml') {
      content = Buffer.from(content).toString('utf8').split(hostDir).join(SANDBOX_LINEAGE_DIR);
    } else if (file.relative === 'vibe-home/hooks.toml') {
      content = hooksForSandbox(Buffer.from(content).toString('utf8'));
    }
    await provider.upload(id, `${SANDBOX_LINEAGE_DIR}/${file.relative}`, content);
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function clip(text: string, max = 300): string {
  const line = text.replace(/\s+/g, ' ').trim();
  return line.length > max ? `${line.slice(0, max - 1)}…` : line;
}

function shellQuote(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

function sanitizeSandboxEnv(env: NodeJS.ProcessEnv): Record<string, string> {
  const clean: Record<string, string> = {};
  for (const key of SANDBOX_ENV_PASSTHROUGH) {
    const value = env[key];
    if (typeof value === 'string' && value !== '') clean[key] = value;
  }
  return clean;
}

/**
 * The environment a sandboxed child starts with: only a small allowlist, its
 * own home and temp folders and run-scoped markers. No host state path, model
 * key, App private key or vault value is copied in.
 */
export function buildSandboxEnv(input: {
  runId: string;
  parentEnv: NodeJS.ProcessEnv;
  extraEnv?: Record<string, string>;
}): Record<string, string> {
  const env = sanitizeSandboxEnv(input.parentEnv);
  env.HOME = SANDBOX_HOME_DIR;
  env.TMPDIR = SANDBOX_TMP_DIR;
  env.SKILLED_BOT_RUN_ID = input.runId;
  env.AI_SESSION_CHILD = '1';
  env.GIT_CONFIG_NOSYSTEM = '1';
  env.GIT_TERMINAL_PROMPT = '0';
  const trailer = input.extraEnv?.SKILLED_BOT_COMMIT_TRAILER;
  if (typeof trailer === 'string' && trailer !== '') env.SKILLED_BOT_COMMIT_TRAILER = trailer;
  return env;
}

function helperScript(identity: string | null): string {
  const allowed = (identity ?? '').toLowerCase();
  return [
    '#!/bin/sh',
    'protocol=""; host=""; path=""',
    'while IFS= read -r line; do',
    '  [ -z "$line" ] && break',
    '  case "$line" in',
    '    protocol=*) protocol=${line#protocol=} ;;',
    '    host=*) host=${line#host=} ;;',
    '    path=*) path=${line#path=} ;;',
    '  esac',
    'done',
    'if [ "$protocol" != "https" ] || [ "$host" != "github.com" ]; then exit 0; fi',
    `repo=$(printf '%s' "$path" | sed 's#^/##; s#\\.git$##' | tr '[:upper:]' '[:lower:]')`,
    `if [ "$repo" != ${shellQuote(allowed)} ]; then exit 0; fi`,
    `if [ -z "$${SANDBOX_GIT_TOKEN_ENV}" ]; then exit 0; fi`,
    `printf 'username=x-access-token\\npassword=%s\\n' "$${SANDBOX_GIT_TOKEN_ENV}"`,
  ].join('\n') + '\n';
}

function sandboxGitEnv(env: Record<string, string>): Record<string, string> {
  const gitEnv: Record<string, string> = { GIT_CONFIG_NOSYSTEM: '1', GIT_TERMINAL_PROMPT: '0' };
  for (const key of ['PATH', 'HOME', 'TMPDIR', 'LANG', 'LC_ALL', 'LC_CTYPE'] as const) {
    const value = env[key];
    if (typeof value === 'string' && value !== '') gitEnv[key] = value;
  }
  return gitEnv;
}

function hostGitEnv(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const out: NodeJS.ProcessEnv = { GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null', GIT_TERMINAL_PROMPT: '0' };
  for (const key of ['PATH', 'HOME', 'LANG', 'LC_ALL', 'LC_CTYPE', 'TMPDIR'] as const) {
    const value = env[key];
    if (typeof value === 'string' && value !== '') out[key] = value;
  }
  return out;
}

function hostGit(cwd: string, args: string[], env: NodeJS.ProcessEnv): { status: number | null; stdout: string; stderr: string } {
  const run = spawnSync('git', ['-C', cwd, '-c', 'core.sparseCheckout=true', ...args], {
    env: hostGitEnv(env),
    encoding: 'utf8',
    timeout: 30_000,
  });
  return {
    status: run.error !== undefined ? null : run.status,
    stdout: typeof run.stdout === 'string' ? run.stdout : '',
    stderr: typeof run.stderr === 'string' ? run.stderr : run.error?.message ?? '',
  };
}

function hostHead(cwd: string, env: NodeJS.ProcessEnv): { ok: true; baseCommit: string; branch: string | null } | { ok: false; detail: string } {
  const head = hostGit(cwd, ['rev-parse', '--verify', 'HEAD^{commit}'], env);
  const baseCommit = head.stdout.trim();
  if (head.status !== 0 || !/^[0-9a-f]{40,64}$/.test(baseCommit)) {
    return { ok: false, detail: `sandbox clone source has no usable HEAD: ${clip(head.stderr || 'no output')}` };
  }
  const named = hostGit(cwd, ['rev-parse', '--abbrev-ref', 'HEAD'], env);
  const raw = named.status === 0 ? named.stdout.trim() : '';
  return { ok: true, baseCommit, branch: raw !== '' && raw !== 'HEAD' ? raw : null };
}

/**
 * Bring a sandbox's commits onto the host, only as a fast-forward of the commit the run started
 * from. The sandbox is untrusted, so a returned history that rewrote or replaced that commit, a
 * ref that is not the tip the sandbox reported, or a host that moved or switched branch while the
 * run worked leaves the host untouched, and a merge that would overwrite local edits is refused by
 * git itself.
 */
function applyHostBundle(
  cwd: string,
  bundlePath: string,
  expected: { branch: string | null; baseCommit: string; tip: string },
  env: NodeJS.ProcessEnv,
): { ok: true } | { ok: false; detail: string } {
  const current = hostGit(cwd, ['rev-parse', '--verify', 'HEAD^{commit}'], env);
  if (current.status !== 0 || current.stdout.trim() !== expected.baseCommit) {
    return { ok: false, detail: `sandbox commit apply refused: the host moved from ${expected.baseCommit} while the run worked` };
  }
  const named = hostGit(cwd, ['symbolic-ref', '--quiet', '--short', 'HEAD'], env);
  const currentBranch = named.status === 0 ? named.stdout.trim() : null;
  const branchMatches =
    named.status === 0
      ? currentBranch === expected.branch
      : named.status === 1
        ? expected.branch === null
        : false;
  if (!branchMatches) {
    const currentLabel = named.status === 0 ? (currentBranch as string) : 'a detached HEAD';
    const expectedLabel = expected.branch ?? 'a detached HEAD';
    return { ok: false, detail: `sandbox commit apply refused: the host is on ${currentLabel} but the run started on ${expectedLabel}` };
  }
  const ref = expected.branch !== null ? `refs/heads/${expected.branch}` : 'HEAD';
  const fetched = hostGit(cwd, ['fetch', '--quiet', bundlePath, ref], env);
  if (fetched.status !== 0) return { ok: false, detail: `sandbox commit fetch failed: ${clip(fetched.stderr || fetched.stdout)}` };
  const fetchedTip = hostGit(cwd, ['rev-parse', '--verify', 'FETCH_HEAD^{commit}'], env);
  if (fetchedTip.status !== 0 || fetchedTip.stdout.trim() !== expected.tip) {
    return { ok: false, detail: `sandbox commit apply refused: the bundle's ${ref} is not the tip ${expected.tip} the sandbox reported` };
  }
  const descends = hostGit(cwd, ['merge-base', '--is-ancestor', expected.baseCommit, 'FETCH_HEAD'], env);
  if (descends.status !== 0) {
    return { ok: false, detail: `sandbox commit apply refused: ${expected.tip} does not descend from ${expected.baseCommit}` };
  }
  const merged = hostGit(cwd, ['merge', '--ff-only', '--quiet', 'FETCH_HEAD'], env);
  if (merged.status !== 0) return { ok: false, detail: `sandbox commit apply failed: ${clip(merged.stderr || merged.stdout)}` };
  return { ok: true };
}

// ───────────────────────────────────────────────────────────────────
// 3. PROVIDERS & DESTROY
// ───────────────────────────────────────────────────────────────────

/**
 * Build the provider named by the repository config.
 *
 * @returns The local fake provider or one vendor adapter.
 */
export function createSandboxProvider(input: SandboxProviderInput): SandboxProvider {
  switch (input.config.provider) {
    case 'fake': {
      const root = input.env.SKILLED_BOTS_FAKE_SANDBOX_ROOT;
      return createFakeSandboxProvider(root === undefined || root === '' ? {} : { root });
    }
    case 'e2b':
      return createE2BProvider({
        stateRoot: input.stateRoot,
        identity: input.identity,
        config: input.config,
        env: input.env,
      });
    case 'daytona':
      return createDaytonaProvider({
        stateRoot: input.stateRoot,
        identity: input.identity,
        config: input.config,
        env: input.env,
      });
    default:
      throw new Error(`sandbox provider ${String(input.config.provider)} is off`);
  }
}

/**
 * Try to destroy one sandbox, retrying a provider error and reporting a
 * sandbox that still survives after the last try.
 *
 * @returns Whether destroy succeeded, the tries it took, and the last error.
 */
export async function destroyWithRetry(
  provider: SandboxProvider,
  id: string,
  options: { attempts?: number; onLeak?: (info: DestroyLeakInfo) => void } = {},
): Promise<{ destroyed: boolean; attempts: number; error: string | null }> {
  const attempts = options.attempts ?? SANDBOX_DESTROY_TRIES;
  let lastError = 'destroy failed';
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      await provider.destroy(id);
      return { destroyed: true, attempts: attempt, error: null };
    } catch (error: unknown) {
      lastError = errorMessage(error);
    }
  }
  options.onLeak?.({ provider: provider.name, sandboxId: id, attempts, error: lastError });
  return { destroyed: false, attempts, error: lastError };
}

function recordSandboxLeak(info: DestroyLeakInfo, paths: { receiptDir?: string; stateLogPath?: string }): void {
  const row = {
    event: SANDBOX_LEAKED,
    sandboxId: info.sandboxId,
    provider: info.provider,
    attempts: info.attempts,
    detail: info.error,
    at: new Date().toISOString(),
  };
  if (paths.receiptDir !== undefined) {
    try {
      mkdirSync(paths.receiptDir, { recursive: true, mode: 0o700 });
      writeFileSync(join(paths.receiptDir, 'sandbox-leaked.json'), `${JSON.stringify(row, null, 2)}\n`);
    } catch {
      // The state log or stderr below still carries the leak.
    }
  }
  if (paths.stateLogPath !== undefined) {
    try {
      appendFileSync(paths.stateLogPath, `${JSON.stringify(row)}\n`);
    } catch {
      // A state log that cannot be appended never hides the run's own outcome.
    }
  }
  try {
    process.stderr.write(`bots: sandbox-leaked ${info.provider} ${info.sandboxId} after ${info.attempts} destroy tries: ${info.error}\n`);
  } catch {
    // stderr being closed changes nothing about the leak record already written.
  }
}

// ───────────────────────────────────────────────────────────────────
// 4. SANDBOXED DISPATCH
// ───────────────────────────────────────────────────────────────────

/**
 * Run one bot run inside a fresh sandbox, download its commits into the
 * host worktree for the pull request step and destroy the sandbox on every
 * path.
 */
export async function runSandboxedDispatch(input: SandboxDispatchInput): Promise<SandboxDispatchOutcome> {
  const started = Date.now();
  const elapsed = (): number => Math.max(0, Date.now() - started);
  const makeFailure = (
    reason: string,
    detail: string | null,
    failureClass: FailureClass | null,
    dispatched: boolean,
    extra: { stdout?: string; stderr?: string; model?: string | null } = {},
  ): SandboxDispatchOutcome => ({
    clean: false,
    reason,
    detail,
    class: failureClass,
    runnerExit: 0,
    stdout: extra.stdout ?? '',
    stderr: extra.stderr ?? '',
    elapsedMs: elapsed(),
    dispatched,
    ...(extra.model !== undefined ? { model: extra.model } : {}),
  });

  if (input.abortSignal?.aborted === true) {
    return makeFailure(STOPPED_BY_OPERATOR, 'the run was stopped before a sandbox started', 'operator', false);
  }

  const fallback = readRepoConfig(input.cwd);
  const repoConfig = input.repoConfig ?? (fallback.ok ? fallback.value : defaultRepoConfig());
  let identity: string | null = input.identity ?? null;
  if (identity === null) {
    const resolved = resolveIdentity({ checkoutRoot: input.cwd, config: repoConfig, env: input.parentEnv });
    if (resolved.ok) identity = resolved.value.identity;
  }
  const stateRoot = input.stateRoot ?? userStateRoot(repoConfig, input.parentEnv);

  let provider: SandboxProvider;
  try {
    provider =
      input.provider ??
      createSandboxProvider({
        config: input.config,
        stateRoot,
        identity,
        env: input.parentEnv,
      });
  } catch (error: unknown) {
    return makeFailure(SANDBOX_UNAVAILABLE, errorMessage(error), 'environment', false);
  }

  const baseEnv = buildSandboxEnv({
    runId: input.runId,
    parentEnv: input.parentEnv,
    ...(input.extraEnv !== undefined ? { extraEnv: input.extraEnv } : {}),
  });

  let gatewayPrepared: GatewayPrepared | null = null;
  let sandboxEnv: Record<string, string> = { ...baseEnv };
  if (input.gateway !== undefined) {
    const prepared = await prepareGatewayRun({
      route: input.gateway,
      kind: input.executor.kind,
      runId: input.runId,
      boundSeconds: input.boundSeconds,
      env: baseEnv,
    });
    if (prepared.kind === 'refused') {
      return prepared.reason === COST_CAPPED
        ? makeFailure(COST_CAPPED, prepared.detail, 'budget', false)
        : makeFailure(GATEWAY_UNAVAILABLE, prepared.detail, 'environment', false);
    }
    gatewayPrepared = prepared;
    input.liveSteps?.onRunSecret?.('gateway-run-token', prepared.token);
    const routed: Record<string, string> = {};
    for (const [key, value] of Object.entries(prepared.env)) {
      if (typeof value === 'string') routed[key] = value;
    }
    sandboxEnv = routed;
  }

  const boundMs = Math.max(1, Math.round(input.boundSeconds * 1000));
  const controller = new AbortController();
  let timedOut = false;
  let stopped = false;
  const onExternalAbort = (): void => {
    stopped = true;
    controller.abort();
  };
  if (input.abortSignal !== undefined) input.abortSignal.addEventListener('abort', onExternalAbort, { once: true });
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, boundMs);
  timer.unref?.();

  let scratchDir: string | null = null;
  let outputFormat: RunOutputFormat | undefined;
  const remainingMs = (): number => Math.max(1, boundMs - (Date.now() - started));

  const timeoutOutcome = (dispatched: boolean, extra: { stdout?: string; stderr?: string } = {}): SandboxDispatchOutcome =>
    input.boundIsBudget === true
      ? makeFailure('maxDurationReached', `sandbox exceeded its ${input.boundSeconds}s budget`, 'budget', dispatched, extra)
      : makeFailure('timeout', `sandbox exceeded its ${input.boundSeconds}s bound`, 'environment', dispatched, extra);
  const stoppedOutcome = (dispatched: boolean, extra: { stdout?: string; stderr?: string } = {}): SandboxDispatchOutcome =>
    makeFailure(STOPPED_BY_OPERATOR, 'the run was stopped', 'operator', dispatched, extra);

  let result: SandboxDispatchOutcome;
  try {
    const runWork = async (): Promise<SandboxDispatchOutcome> => {
      if (stopped) return stoppedOutcome(false);
      if (timedOut) return timeoutOutcome(false);

      const head = hostHead(input.cwd, input.parentEnv);
      if (!head.ok) return makeFailure('error', head.detail, 'environment', false);

      scratchDir = mkdtempSync(join(tmpdir(), 'skilled-bot-sandbox-'));
      const hostBundlePath = join(scratchDir, 'in.bundle');
      const bundleRef = head.branch !== null ? `refs/heads/${head.branch}` : 'HEAD';
      const bundled = hostGit(input.cwd, ['bundle', 'create', hostBundlePath, bundleRef], input.parentEnv);
      if (bundled.status !== 0) {
        return makeFailure('error', `sandbox clone bundle failed: ${clip(bundled.stderr || bundled.stdout)}`, 'environment', false);
      }
      const bundleBytes = readFileSync(hostBundlePath);
      const script = helperScript(identity);

      const runWithToken = async (gitToken: string | null): Promise<SandboxDispatchOutcome> => {
        const env: Record<string, string> = { ...sandboxEnv };
        if (gitToken !== null) {
          env[SANDBOX_GIT_TOKEN_ENV] = gitToken;
          input.liveSteps?.onRunSecret?.('github-run-token', gitToken);
        }

        // Not under the clone, so the answer never shows up as a change of the run.
        const sandboxAnswerPath = `${SANDBOX_LINEAGE_DIR}/${FINAL_ANSWER_FILE}`;
        let built: SandboxBuiltCommand;
        let lineageHostDir: string | null = null;
        let opencodeProbe: OpencodeResolverRequest | null = null;
        try {
          if (input.executor.kind === 'cli-mistral-vibe') {
            lineageHostDir = join(scratchDir as string, 'lineage');
            mkdirSync(lineageHostDir, { recursive: true });
            lineageHostDir = realpathSync(lineageHostDir);
          }
          built = sandboxLineageCommand({
            executor: input.executor,
            prompt: input.prompt,
            env,
            cwd: SANDBOX_REPO_DIR,
            ...(input.lockedStart !== undefined ? { lockedStart: input.lockedStart } : {}),
            ...(lineageHostDir !== null ? { lineageDir: lineageHostDir } : {}),
            onOpencodeResolver: (request) => {
              opencodeProbe = request;
            },
          });
          if (input.liveSteps !== undefined) ({ built, outputFormat } = withLiveStepArgs(input.executor.kind, built, sandboxAnswerPath));
        } catch (error: unknown) {
          const name = error instanceof Error ? error.name : '';
          const reason = name === 'ExecutorUnavailableError' ? 'executor-unavailable' : 'executor-command-invalid';
          return makeFailure(reason, errorMessage(error), name === 'ExecutorUnavailableError' ? 'environment' : 'author', false);
        }
        const model = built.effectiveConfig?.model ?? null;

        let createdId: string | null = null;
        try {
          if (stopped) return stoppedOutcome(false);
          if (timedOut) return timeoutOutcome(false);
          let created: SandboxCreated;
          try {
            created = await provider.create({
              runId: input.runId,
              timeoutMs: boundMs,
              ...(input.config.template !== undefined ? { image: input.config.template } : {}),
              signal: controller.signal,
            });
          } catch (error: unknown) {
            if (stopped) return stoppedOutcome(false);
            if (timedOut) return timeoutOutcome(false);
            return makeFailure(SANDBOX_UNAVAILABLE, errorMessage(error), 'environment', false);
          }
          createdId = created.id;
          if (stopped) return stoppedOutcome(false);
          if (timedOut || controller.signal.aborted) return timeoutOutcome(false);

          let dispatched = false;
          const gitEnv = sandboxGitEnv(env);
          const execGit = async (args: string[], cwd?: string): Promise<SandboxExecResult> =>
            provider.exec(createdId as string, 'git', args, {
              ...(cwd !== undefined ? { cwd } : {}),
              env: gitEnv,
              timeoutMs: remainingMs(),
              signal: controller.signal,
            });

          try {
            const made = await provider.exec(
              createdId,
              'mkdir',
              ['-p', SANDBOX_HOME_DIR, SANDBOX_TMP_DIR, SANDBOX_WORK_DIR, SANDBOX_BIN_DIR, SANDBOX_LINEAGE_DIR],
              { env: gitEnv, timeoutMs: remainingMs(), signal: controller.signal },
            );
            if (stopped) return stoppedOutcome(false);
            if (timedOut) return timeoutOutcome(false);
            if (made.exitCode !== 0) {
              return makeFailure('error', `sandbox setup failed: ${clip(made.stderr || made.stdout)}`, 'environment', false);
            }
            await provider.upload(createdId, SANDBOX_BUNDLE_IN, bundleBytes);
            await provider.upload(createdId, SANDBOX_HELPER_PATH, script);
            if (lineageHostDir !== null) await uploadLineageTree(provider, createdId, lineageHostDir);
            if (stopped) return stoppedOutcome(false);
            if (timedOut) return timeoutOutcome(false);

            const cloned = await execGit(
              ['clone', '--quiet', ...(head.branch !== null ? ['--branch', head.branch] : []), SANDBOX_BUNDLE_IN, SANDBOX_REPO_DIR],
              SANDBOX_VIRTUAL_ROOT,
            );
            if (stopped) return stoppedOutcome(false);
            if (timedOut || cloned.aborted === true) return timeoutOutcome(false);
            if (cloned.exitCode !== 0) {
              return makeFailure('error', `sandbox clone failed: ${clip(cloned.stderr || cloned.stdout)}`, 'environment', false);
            }

            if (opencodeProbe !== null) {
              const probe = opencodeProbe as OpencodeResolverRequest;
              const probeEnv: Record<string, string> = { ...env, ...(built.env ?? {}) };
              for (const [key, value] of Object.entries(probe.env)) {
                if (typeof value === 'string') probeEnv[key] = value;
              }
              let probed: SandboxExecResult;
              try {
                probed = await provider.exec(createdId, probe.command, ['debug', 'agents', '--standalone'], {
                  cwd: SANDBOX_REPO_DIR,
                  env: probeEnv,
                  timeoutMs: remainingMs(),
                  signal: controller.signal,
                });
              } catch (error: unknown) {
                if (stopped) return stoppedOutcome(false);
                if (timedOut) return timeoutOutcome(false);
                return makeFailure(
                  'read-only-unconfined',
                  `cli-opencode read-only refused: the agent it would run could not be resolved: ${errorMessage(error)}`,
                  'environment',
                  false,
                );
              }
              if (stopped) return stoppedOutcome(false);
              if (timedOut || probed.timedOut === true) return timeoutOutcome(false);
              if (probed.aborted === true) return stoppedOutcome(false);
              if (probed.exitCode !== 0) {
                return makeFailure(
                  'read-only-unconfined',
                  `cli-opencode read-only refused: the agent it would run could not be resolved: opencode debug agents failed (exit ${probed.exitCode === null ? 'signal' : String(probed.exitCode)}: ${clip(probed.stderr)})`,
                  'environment',
                  false,
                );
              }
              let agents: unknown;
              try {
                agents = JSON.parse(probed.stdout);
              } catch (error: unknown) {
                return makeFailure(
                  'read-only-unconfined',
                  `cli-opencode read-only refused: the agent it would run could not be resolved: ${errorMessage(error)}`,
                  'environment',
                  false,
                );
              }
              const gap = fanoutModule().opencodeReadOnlyGap(agents, SANDBOX_OPENCODE_AGENT);
              if (gap !== null) {
                return makeFailure('read-only-unconfined', `cli-opencode read-only refused: ${gap}`, 'environment', false);
              }
            }

            const helper = await execGit(['-C', SANDBOX_REPO_DIR, 'config', 'credential.helper', '!sh ../../bin/git-credential-skilled-bot']);
            const httpPath = await execGit(['-C', SANDBOX_REPO_DIR, 'config', 'credential.useHttpPath', 'true']);
            if (stopped) return stoppedOutcome(false);
            if (timedOut) return timeoutOutcome(false);
            if (helper.exitCode !== 0 || httpPath.exitCode !== 0) {
              return makeFailure(
                'error',
                `sandbox git helper setup failed: ${clip(helper.stderr || httpPath.stderr || helper.stdout)}`,
                'environment',
                false,
              );
            }
            if (stopped) return stoppedOutcome(false);
            if (timedOut) return timeoutOutcome(false);

            dispatched = true;
            input.onCommitted?.();
            if (input.stdoutLogPath !== undefined) {
              mkdirSync(dirname(input.stdoutLogPath), { recursive: true });
              writeFileSync(input.stdoutLogPath, '');
            }
            let streamedStdout = false;
            const writeStdoutChunk = (chunk: string): void => {
              if (chunk === '') return;
              streamedStdout = true;
              if (input.stdoutLogPath !== undefined) appendFileSync(input.stdoutLogPath, chunk);
              input.onActivity?.();
            };
            const noteStderrChunk = (chunk: string): void => {
              if (chunk === '') return;
              input.onActivity?.();
            };
            let ran: SandboxExecResult;
            try {
              ran = await provider.exec(createdId, built.command, built.args, {
                cwd: built.cwd ?? SANDBOX_REPO_DIR,
                env: { ...env, ...(built.env ?? {}) },
                ...(built.input !== undefined ? { input: built.input } : {}),
                timeoutMs: remainingMs(),
                signal: controller.signal,
                onSpawn: (pid) => {
                  input.onSpawn?.(pid);
                },
                onStdout: writeStdoutChunk,
                onStderr: noteStderrChunk,
              });
            } catch (error: unknown) {
              if (stopped) return stoppedOutcome(true);
              if (timedOut) return timeoutOutcome(true);
              return makeFailure('error', errorMessage(error), 'environment', true, model !== null ? { model } : {});
            }
            if (!streamedStdout && ran.stdout !== '') writeStdoutChunk(ran.stdout);
            if (timedOut || ran.timedOut === true) return timeoutOutcome(true, { stdout: ran.stdout, stderr: ran.stderr });
            if (stopped || ran.aborted === true) return stoppedOutcome(true, { stdout: ran.stdout, stderr: ran.stderr });
            if (ran.exitCode !== 0) {
              const detail = `executor exited with code ${ran.exitCode === null ? 'signal' : String(ran.exitCode)}`;
              return makeFailure('crash', ran.stderr.trim() === '' ? detail : `${detail}: ${clip(ran.stderr)}`, 'environment', true, {
                stdout: ran.stdout,
                stderr: ran.stderr,
                ...(model !== null ? { model } : {}),
              });
            }
            // Pi exits with 0 also when its last answer failed.
            if (outputFormat === 'pi-json' && readPiFinal(ran.stdout).failure !== null) {
              return makeFailure('crash', PI_ANSWER_FAILED, 'environment', true, { stdout: ran.stdout, stderr: ran.stderr, ...(model !== null ? { model } : {}) });
            }

            if (stopped) return stoppedOutcome(true, { stdout: ran.stdout, stderr: ran.stderr });
            if (timedOut) return timeoutOutcome(true, { stdout: ran.stdout, stderr: ran.stderr });

            const tipRun = await execGit(['-C', SANDBOX_REPO_DIR, 'rev-parse', 'HEAD']);
            if (tipRun.exitCode !== 0) {
              return makeFailure('error', `sandbox commit read failed: ${clip(tipRun.stderr || tipRun.stdout)}`, 'environment', true, {
                stdout: ran.stdout,
                stderr: ran.stderr,
                ...(model !== null ? { model } : {}),
              });
            }
            const tip = tipRun.stdout.trim();
            if (tip !== head.baseCommit) {
              const outRef = head.branch !== null ? `refs/heads/${head.branch}` : 'HEAD';
              const exported = await execGit(['-C', SANDBOX_REPO_DIR, 'bundle', 'create', SANDBOX_BUNDLE_OUT, outRef]);
              if (exported.exitCode !== 0) {
                return makeFailure('error', `sandbox commit export failed: ${clip(exported.stderr || exported.stdout)}`, 'environment', true, {
                  stdout: ran.stdout,
                  stderr: ran.stderr,
                  ...(model !== null ? { model } : {}),
                });
              }
              const outBytes = await provider.download(createdId, SANDBOX_BUNDLE_OUT);
              const outBundlePath = join(scratchDir as string, 'out.bundle');
              writeFileSync(outBundlePath, outBytes);
              const applied = applyHostBundle(input.cwd, outBundlePath, { branch: head.branch, baseCommit: head.baseCommit, tip }, input.parentEnv);
              if (!applied.ok) {
                return makeFailure('error', applied.detail, 'environment', true, {
                  stdout: ran.stdout,
                  stderr: ran.stderr,
                  ...(model !== null ? { model } : {}),
                });
              }
            }

            if (input.liveSteps !== undefined && outputFormat === 'codex-json') {
              try {
                const answer = await provider.download(createdId, sandboxAnswerPath);
                writeFileSync(input.liveSteps.finalAnswerPath, answer, { mode: 0o600 });
              } catch {
                // The last message in the output is the second source of the answer.
              }
            }

            return {
              clean: true,
              reason: null,
              detail: null,
              class: null,
              runnerExit: 0,
              stdout: ran.stdout,
              stderr: ran.stderr,
              elapsedMs: elapsed(),
              dispatched: true,
              ...(model !== null ? { model } : {}),
            };
          } catch (error: unknown) {
            if (stopped) return stoppedOutcome(dispatched);
            if (timedOut) return timeoutOutcome(dispatched);
            return makeFailure('error', errorMessage(error), 'environment', dispatched, model !== null ? { model } : {});
          }
        } finally {
          if (createdId !== null) {
            await destroyWithRetry(provider, createdId, {
              attempts: SANDBOX_DESTROY_TRIES,
              onLeak: (info) => recordSandboxLeak(info, {
                ...(input.receiptDir !== undefined ? { receiptDir: input.receiptDir } : {}),
                ...(input.stateLogPath !== undefined ? { stateLogPath: input.stateLogPath } : {}),
              }),
            });
          }
        }
      };

      if (repoConfig.github !== undefined && identity !== null) {
        const held = await withRunToken(
          {
            stateRoot,
            identity,
            runId: input.runId,
            repository: identity,
            github: repoConfig.github,
            env: input.parentEnv,
          },
          async (heldToken) => runWithToken(heldToken.token),
        );
        if (!held.ok) {
          if (held.reason === 'process-stopping') {
            return makeFailure(STOPPED_BY_OPERATOR, `github run token unavailable: ${held.reason}`, 'operator', false);
          }
          return makeFailure(SANDBOX_UNAVAILABLE, `github run token unavailable: ${held.reason}${held.detail !== undefined ? `: ${held.detail}` : ''}`, 'environment', false);
        }
        return held.value;
      }
      return runWithToken(null);
    };

    try {
      result = await runWork();
    } catch (error: unknown) {
      result = stopped
        ? stoppedOutcome(false)
        : timedOut
          ? timeoutOutcome(false)
          : makeFailure('error', errorMessage(error), 'environment', false);
    }
  } finally {
    clearTimeout(timer);
    input.abortSignal?.removeEventListener('abort', onExternalAbort);
    if (scratchDir !== null) {
      try {
        rmSync(scratchDir, { recursive: true, force: true });
      } catch {
        // A leftover bundle scratch folder is not a sandbox and cannot bill.
      }
    }
  }

  if (outputFormat !== undefined && result.dispatched) result = { ...result, outputFormat };
  if (gatewayPrepared !== null && gatewayPrepared.kind === 'routed') {
    const settled = gatewayPrepared.settle();
    const counted: SandboxDispatchOutcome = result.dispatched ? { ...result, gatewayCost: settled.cost } : result;
    if (settled.capped !== null) {
      return {
        ...counted,
        clean: false,
        reason: COST_CAPPED,
        detail: settled.capped,
        class: 'budget',
      };
    }
    return counted;
  }
  return result;
}
