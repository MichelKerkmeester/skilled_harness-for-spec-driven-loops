// ───────────────────────────────────────────────────────────────────
// MODULE: Posture Matrix
// ───────────────────────────────────────────────────────────────────
//
// A bot declares how it is isolated and which sandbox class it needs, and
// the runner refuses before dispatch any posture the chosen executor kind
// cannot honor. The matrix reads the deep-loop executor tables at run time
// instead of copying them, so a kind's capability can change in one place.
// A kind whose sandbox is only an approval or tool gate is admitted for a
// read-only posture alone; only a kind with an OS-level boundary may write.
// The native kind is never admitted, because its child inherits the full
// parent environment and the environment allowlist would not hold.

import {
  EXECUTOR_ADAPTER_CAPABILITIES,
  EXECUTOR_KINDS,
  EXECUTOR_PREVENTIVE_SANDBOX_CAPABILITY,
  parseExecutorConfig,
  resolveSandboxMode,
} from '../../../system-deep-loop/runtime/lib/deep-loop/executor-config.js';
import { RUNTIME_KEYS, delegateBaseKind, delegateOf, resolveIsolation } from './definition.js';
import { READABLE_LOG_FORMATS } from './dispatch.js';
import { SEATBELT_UNAVAILABLE, kindMayBeConfined } from './seatbelt.js';

import type { ExecutorConfig, ExecutorKind, SandboxMode } from '../../../system-deep-loop/runtime/lib/deep-loop/executor-config.js';
import type { BotDefinition } from './definition.js';
import type { RepoConfig, Result, SeatbeltMode } from './repo-config.js';
import type { HonoredPosture } from './run-record.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The posture the runner will honor, and the executor config it dispatches with. */
export interface PostureVerdict {
  posture: HonoredPosture;
  executor: ExecutorConfig;
}

const SANDBOX_VALUES: readonly SandboxMode[] = ['read-only', 'workspace-write', 'danger-full-access'];

/** Sandbox surfaces that enforce a read-only posture without an OS boundary: a tool or approval gate. */
const READ_ONLY_GATE_SURFACES = new Set(['permission-mode', 'tool-allowlist', 'permission-config']);

/** Runtime keys the runner forwards to the executor config: every key the parser allows past `kind`, so the two never drift. */
const FORWARDED_RUNTIME_KEYS = RUNTIME_KEYS.filter((key) => key !== 'kind' && key !== 'delegate');

// A body that hands a deep-loop command an executor names the kind the workflow
// then treats as itself. A kind that differs from the bot's own would start that
// other CLI from inside the run, on whatever login the host holds for it.
const DEEP_LOOP_COMMAND = /\.skilled\/commands\/deep\/|\/deep:(?:review|research|loop)\b/;
const EXECUTOR_FLAG = /--executor=([a-z][a-z0-9-]*)/g;

/**
 * The executor kinds a body passes to a deep-loop command that differ from the
 * bot's own kind. A body that names no deep-loop command returns none.
 */
export function mismatchedExecutorFlags(body: string, kind: string): string[] {
  if (!DEEP_LOOP_COMMAND.test(body)) return [];
  const named = [...body.matchAll(EXECUTOR_FLAG)].map((match) => match[1] as string);
  return [...new Set(named.filter((flag) => flag !== kind))];
}

// ───────────────────────────────────────────────────────────────────
// 2. MATRIX
// ───────────────────────────────────────────────────────────────────

function isExecutorKind(value: string): value is ExecutorKind {
  return (EXECUTOR_KINDS as readonly string[]).includes(value);
}

/**
 * Whether a kind can honor a sandbox class. A preventive kind honors every
 * class; a gate-only kind honors read-only; every other kind honors none.
 */
export function kindHonorsSandbox(kind: ExecutorKind, sandbox: SandboxMode): boolean {
  if (kind === 'native') return false;
  if (EXECUTOR_PREVENTIVE_SANDBOX_CAPABILITY[kind]) return true;
  const surface = EXECUTOR_ADAPTER_CAPABILITIES[kind].sandboxSurface;
  return sandbox === 'read-only' && READ_ONLY_GATE_SURFACES.has(surface);
}

/** Every kind that can honor a sandbox class, for the refusal message. */
export function kindsHonoring(sandbox: SandboxMode): ExecutorKind[] {
  return EXECUTOR_KINDS.filter((kind) => kindHonorsSandbox(kind, sandbox));
}

/**
 * Whether a seatbelt wrapper can turn this refusal into an admission: the run
 * may write, the kind is gate-only, and the wrapper is the only boundary.
 *
 * @param kind - The executor kind the bot dispatches.
 * @param sandbox - The sandbox class the run asks for.
 */
export function kindConfinable(kind: ExecutorKind, sandbox: SandboxMode): boolean {
  if (!kindMayBeConfined(kind)) return false;
  // A kind with an OS sandbox of its own would apply a second seatbelt inside the first.
  if (EXECUTOR_PREVENTIVE_SANDBOX_CAPABILITY[kind]) return false;
  return sandbox === 'workspace-write' && READ_ONLY_GATE_SURFACES.has(EXECUTOR_ADAPTER_CAPABILITIES[kind].sandboxSurface);
}

// ───────────────────────────────────────────────────────────────────
// 3. VALIDATION
// ───────────────────────────────────────────────────────────────────

/**
 * Check a definition's declared posture against its executor kind.
 *
 * @param access - The install record's full-access grant, false for a bot
 *   installed without it or not installed at all.
 * @param platform - The host the wrapper would run on, defaulting to the running one.
 * @returns The honored posture and executor config, or a refusal such as
 *   `isolation-undeclared`, `runtime-undeclared`, `executor-kind-native`,
 *   `executor-runtime-mismatch`, `posture-unhonorable` or `seatbelt-unavailable`.
 */
export function validatePosture(
  definition: Pick<BotDefinition, 'posture' | 'runtime' | 'budget' | 'runtimeUndeclared'> & { readonly body?: string; readonly delegate?: unknown; readonly lockedStart?: boolean },
  config: Pick<RepoConfig, 'defaultIsolation' | 'allowedExecutorKinds'> & { readonly seatbelt?: SeatbeltMode },
  access: { fullAccess: boolean } = { fullAccess: false },
  platform: NodeJS.Platform = process.platform,
): Result<PostureVerdict> {
  // Both isolation values are honored; the runner turns `worktree` into a
  // real tree after this check. Only an undeclared answer is refused here.
  const isolation = resolveIsolation(definition, config);
  if (!isolation.ok) return isolation;

  const delegate = delegateOf(definition);
  let kind = definition.runtime.kind;
  if (delegate !== null) {
    const baseKind = delegateBaseKind(delegate);
    const declared = typeof definition.runtime.kind === 'string' ? definition.runtime.kind.trim() : '';
    if (declared !== '' && declared !== 'native' && declared !== baseKind) {
      return {
        ok: false,
        reason: 'delegate-runtime-mismatch',
        detail: `${delegate} runs through ${baseKind}, but runtime.kind is ${declared}`,
      };
    }
    kind = baseKind;
  }
  if (!isExecutorKind(kind)) return { ok: false, reason: 'executor-kind-unknown', detail: kind };
  if (kind === 'native') {
    // The parse fills native for a file with no runtime block, and a refusal naming a kind the author never wrote would send them looking for it.
    if (definition.runtimeUndeclared === true) {
      return { ok: false, reason: 'runtime-undeclared', detail: 'declare a runtime block, such as runtime: {kind: cli-codex}' };
    }
    return { ok: false, reason: 'executor-kind-native', detail: 'a native child inherits the full environment' };
  }
  if (config.allowedExecutorKinds !== null && !config.allowedExecutorKinds.includes(kind)) {
    return { ok: false, reason: 'executor-kind-not-allowed', detail: kind };
  }
  const mismatched = mismatchedExecutorFlags(definition.body ?? '', kind);
  if (mismatched.length > 0) {
    return {
      ok: false,
      reason: 'executor-runtime-mismatch',
      detail: `the body passes --executor=${mismatched.join(', --executor=')} to a deep-loop command, but runtime.kind is ${kind}`,
    };
  }

  const declared = definition.posture.sandbox;
  if (declared !== null && !SANDBOX_VALUES.includes(declared as SandboxMode)) {
    return { ok: false, reason: 'sandbox-invalid', detail: `expected one of ${SANDBOX_VALUES.join(', ')}` };
  }
  const requested = resolveSandboxMode(declared as SandboxMode | null);
  // A definition cannot grant itself full access: only the operator's install-time flag can.
  const sandbox: SandboxMode = requested === 'danger-full-access' && !access.fullAccess ? 'workspace-write' : requested;
  // A delegated run starts in the vendor's sandbox, so the host sandbox gate does not apply to it.
  let confine = false;
  if (delegate === null) {
    // A gate-only kind's write run is admitted only because the wrapper confines it, and
    // only where a seatbelt exists: a host without one refuses rather than run unconfined.
    confine = config.seatbelt === 'required' && kindConfinable(kind, sandbox);
    if (!confine && !kindHonorsSandbox(kind, sandbox)) {
      const honoring = kindsHonoring(sandbox);
      return {
        ok: false,
        reason: 'posture-unhonorable',
        detail: `${kind} cannot honor sandbox ${sandbox}; kinds that can: ${honoring.length > 0 ? honoring.join(', ') : 'none'}`,
      };
    }
    if (confine && platform !== 'darwin') {
      return {
        ok: false,
        reason: SEATBELT_UNAVAILABLE,
        detail: `${kind} needs the macOS seatbelt wrapper to honor sandbox ${sandbox}, and this host is ${platform}`,
      };
    }
  }

  // A child that asks a question and exits 0 must park, so a kind whose
  // output the runner cannot read for the decision marker never dispatches.
  const format = EXECUTOR_ADAPTER_CAPABILITIES[kind].logFormat;
  if (format === null || !READABLE_LOG_FORMATS.has(format)) {
    return { ok: false, reason: 'decision-marker-unreadable', detail: `${kind} prints ${format ?? 'no'} output the runner cannot read for a decision` };
  }

  const raw: Record<string, unknown> = { kind, sandboxMode: sandbox, timeoutSeconds: definition.budget.timeoutSeconds };
  for (const key of FORWARDED_RUNTIME_KEYS) {
    if (definition.runtime[key] !== undefined) raw[key] = definition.runtime[key];
  }
  let executor: ExecutorConfig;
  try {
    executor = parseExecutorConfig(raw);
  } catch (error: unknown) {
    return { ok: false, reason: 'executor-config-invalid', detail: error instanceof Error ? error.message : String(error) };
  }

  return {
    ok: true,
    value: {
      posture: {
        isolation: isolation.value,
        sandbox,
        executorKind: kind,
        model: executor.model,
        apps: [],
        ...(confine ? { confinement: 'seatbelt' as const } : {}),
        ...(definition.lockedStart === false ? { lockedStart: false as const } : {}),
      },
      executor,
    },
  };
}
