// ───────────────────────────────────────────────────────────────────
// MODULE: Deep-Loop Executor Config
// ───────────────────────────────────────────────────────────────────

import { z } from 'zod';

// ───────────────────────────────────────────────────────────────────
// 1. TYPE DEFINITIONS
// ───────────────────────────────────────────────────────────────────

export const EXECUTOR_KINDS = [
  'native',
  'cli-codex',
  'cli-claude-code',
  'cli-opencode',
  'cli-pi',
  'cli-mistral-vibe',
] as const;
export type ExecutorKind = typeof EXECUTOR_KINDS[number];

// Ordered low→high. `ultra` is codex gpt-6-sol's top reasoning tier, above `max`.
export const REASONING_EFFORTS = ['none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max', 'ultra'] as const;
export type ReasoningEffort = typeof REASONING_EFFORTS[number];

// Codex models whose top reasoning tier sits below `ultra`. A model absent from this map is
// unconstrained here, because Codex itself decides for an id this file has never heard of.
// An unpinned lineage runs gpt-6-luna, so that ceiling also covers a config with no model.
const CODEX_EFFORT_CEILINGS: Readonly<Record<string, ReasoningEffort>> = {
  'gpt-5.5': 'xhigh',
  'gpt-6-luna': 'max',
};
const CODEX_UNPINNED_MODEL = 'gpt-6-luna';

export const SERVICE_TIERS = ['priority', 'standard', 'fast'] as const;
export type ServiceTier = typeof SERVICE_TIERS[number];

export const WEB_SEARCH_POLICIES = ['inherit', 'disabled', 'cached', 'live'] as const;
export type WebSearchPolicy = typeof WEB_SEARCH_POLICIES[number];

/** Live-tool policies resolved for one executor invocation. */
export interface LiveToolsConfig {
  readonly webSearch: WebSearchPolicy;
  /** MCP server names the leaf may reach, appended to its toolset list. */
  readonly mcpServers: readonly string[];
}

/** Fan-out assignment models accepted by the schema. */
export const FANOUT_ASSIGNMENT_MODELS = ['flat_pool', 'wave'] as const;

/** Fan-out assignment model selected for a lineage or fan-out block. */
export type FanoutAssignmentModel = typeof FANOUT_ASSIGNMENT_MODELS[number];

const SANDBOX_MODES = ['read-only', 'workspace-write', 'danger-full-access'] as const;
export type SandboxMode = typeof SANDBOX_MODES[number];
export type ClaudePermissionMode = 'plan' | 'acceptEdits' | 'bypassPermissions';

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/**
 * An MCP server is addressed by the toolset name its executor assigns it, which is the
 * server's configured name; the pattern is that identifier shape, so a name that cannot be
 * a toolset fails at parse time instead of surfacing as a silent dispatch miss.
 */
export const MCP_SERVER_NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;

export const liveToolsSchema = z.object({
  webSearch: z.enum(WEB_SEARCH_POLICIES).default('inherit'),
  mcpServers: z.array(z.string().regex(MCP_SERVER_NAME_PATTERN)).default([]),
}).default({ webSearch: 'inherit', mcpServers: [] });

/**
 * Optional per-executor context budget. Each field names one control; a kind
 * translates it to its own surface where the executor exposes one, and reports
 * the control as not supported where it does not, rather than guessing a value.
 * All fields null means no budget: the executor runs with its own defaults.
 */
export const contextBudgetSchema = z.object({
  // Token count at which the executor compacts its context. null keeps the executor's own threshold.
  compactAtTokens: z.number().int().positive().nullable().default(null),
  // Byte cap on one tool result the executor returns to the model. null keeps its own cap.
  toolOutputBytes: z.number().int().positive().nullable().default(null),
  // True skips the project context files the executor would otherwise load. null keeps the default.
  skipProjectContext: z.boolean().nullable().default(null),
}).nullable().default(null);

export type ContextBudget = z.infer<typeof contextBudgetSchema>;

export const executorConfigSchema = z.object({
  kind: z.enum(EXECUTOR_KINDS).default('native'),
  model: z.string().min(1).nullable().default(null),
  configDir: z.string().trim().min(1).nullable().default(null),
  reasoningEffort: z.enum(REASONING_EFFORTS).nullable().default(null),
  serviceTier: z.enum(SERVICE_TIERS).nullable().default(null),
  sandboxMode: z.enum(SANDBOX_MODES).nullable().default(null),
  // Hard ceiling of 1 hour per iteration: bounds a single executor invocation so a
  // runaway per-iteration call cannot by itself consume the whole autonomous lifetime budget.
  timeoutSeconds: z.number().int().positive().max(3600).default(900),
  // Optional fable-5 governor capsule for this executor's prompts. Universal and
  // kind-agnostic on purpose: intentionally absent from EXECUTOR_KIND_FLAG_SUPPORT
  // and the unsupported-field scan, so any executor kind may carry it. null = none.
  governor: z.string().min(1).nullable().default(null),
  // Optional context budget for this executor. Universal and kind-agnostic like
  // governor: intentionally absent from EXECUTOR_KIND_FLAG_SUPPORT and the
  // unsupported-field scan, so any executor kind may carry it, and each kind's
  // command builder translates the controls its executor exposes. null = none.
  contextBudget: contextBudgetSchema,
  // Names the agent persona a lineage runs as. Only a kind that declares it
  // in EXECUTOR_KIND_FLAG_SUPPORT may carry it, so the unsupported-field scan below
  // rejects it on every other kind. The name grammar is deliberately not restated
  // here: the dispatcher validates it against the persona naming rule it also uses to
  // build the skill argument, and two copies of that rule would drift apart.
  agentPersona: z.string().trim().min(1).nullable().default(null),
  liveTools: liveToolsSchema,
});

export type ExecutorConfig = z.infer<typeof executorConfigSchema>;

export const EXECUTOR_KIND_FLAG_SUPPORT: Record<ExecutorKind, readonly (keyof ExecutorConfig)[]> = {
  native: ['liveTools'],
  'cli-codex': ['model', 'reasoningEffort', 'serviceTier', 'sandboxMode', 'timeoutSeconds', 'liveTools'],
  'cli-claude-code': ['model', 'configDir', 'reasoningEffort', 'sandboxMode', 'timeoutSeconds', 'liveTools'],
  'cli-opencode': ['model', 'reasoningEffort', 'sandboxMode', 'timeoutSeconds', 'liveTools'],
  // Pi exposes reasoning as a first-class `--thinking` flag (off..max), independent
  // of the model id, so reasoningEffort is forwarded. It has no OS sandbox, but read-only
  // narrows its tools to a read allowlist, so sandboxMode is accepted. No service-tier surface.
  'cli-pi': ['model', 'reasoningEffort', 'sandboxMode', 'timeoutSeconds', 'liveTools'],
  // Vibe 3.2.1 has `--thinking LEVEL`, but a dispatch omits it and the closed-roster rule
  // refuses any level except max; parseExecutorConfig rejects reasoningEffort so a lineage
  // cannot pass another level. It has no OS sandbox or persona surface. Read-only narrows
  // its tools to a read allowlist, so sandboxMode is accepted, and parseExecutorConfig
  // accepts no other sandbox value.
  'cli-mistral-vibe': ['model', 'sandboxMode', 'timeoutSeconds', 'liveTools'],
};

/** How a kind's command receives the iteration prompt. */
export type ExecutorPromptChannel = 'argv' | 'stdin' | 'file';

/** The shape of the stdout a fan-out lineage log captures for a kind. */
export type ExecutorLogFormat = 'text' | 'opencode-json' | 'claude-stream-json';

/**
 * How a requested reasoning effort reaches the executor: a CLI flag, a suffix on the model
 * argument, a tier baked into the model id, a pinned config or patch, or not at all.
 */
export type ExecutorEffortSurface = 'flag' | 'model-suffix' | 'model-id' | 'config' | 'none';

/**
 * What a requested sandbox mode changes in the command: a sandbox flag, a permission or
 * approval mode, a restricted tool allowlist, a permission config that denies tools by
 * name, or nothing.
 */
export type ExecutorSandboxSurface =
  | 'sandbox-flag'
  | 'permission-mode'
  | 'tool-allowlist'
  | 'permission-config'
  | 'none';

/**
 * What switches a kind's question tool off: a deny flag on the command (`deny-flag`), a
 * permission key in its inline config (`permission-config`), a native headless mode that
 * never mounts the tool (`native-headless`), a deny hook, a tool the kind does not ship
 * (`absent`), or no question surface at all (`none`).
 */
export type ExecutorQuestionSurface =
  | 'deny-flag'
  | 'permission-config'
  | 'native-headless'
  | 'deny-hook'
  | 'absent'
  | 'none';

/**
 * What a rerun resumes. `artifact` means the loop continues from the state, delta and
 * iteration files on disk; no command carries a provider session to resume a model session.
 */
export type ExecutorResumeMode = 'artifact';

/**
 * Where a context budget's controls land for a kind: argv flags, environment
 * variables, the executor's own config file, keys merged into an inline JSON config
 * carried in the environment, or no subprocess at all (`inherited`, the native kind,
 * which runs inside the parent session and takes no flags). A kind lists every surface
 * its controls use.
 */
export type ExecutorContextBudgetSurface = 'flag' | 'env' | 'config-file' | 'inline-config' | 'inherited';

/** One executor kind's command surface, as its command builders emit it. */
export interface ExecutorAdapterCapability {
  /** Executable the command runs, or null for a kind that spawns no subprocess. */
  readonly binary: string | null;
  readonly promptChannel: ExecutorPromptChannel | null;
  /** Format of the fan-out lineage log; null for a kind with no lineage command. */
  readonly logFormat: ExecutorLogFormat | null;
  readonly effortSurface: ExecutorEffortSurface;
  readonly sandboxSurface: ExecutorSandboxSurface;
  /** Where a question tool can be switched off for this kind, or `none` when it has none. */
  readonly questionSurface: ExecutorQuestionSurface;
  readonly resume: ExecutorResumeMode;
  /** Where this kind's context budget controls land, or `inherited` when it spawns no subprocess. */
  readonly contextBudgetSurfaces: readonly ExecutorContextBudgetSurface[];
}

/**
 * The per-kind command surface, kept beside the field-support table so a reader can see
 * what each kind does with a prompt, an effort and a sandbox without reading its builder.
 * The builders do not read this record; a conformance test checks it against them, so a
 * builder change that drifts from it fails that test.
 */
export const EXECUTOR_ADAPTER_CAPABILITIES = Object.freeze({
  native: Object.freeze({
    binary: null,
    promptChannel: null,
    logFormat: null,
    effortSurface: 'none',
    sandboxSurface: 'none',
    questionSurface: 'none',
    resume: 'artifact',
    // Native spawns no subprocess: it runs inside the parent session and inherits
    // that session's context handling, so it takes no budget flags of its own.
    contextBudgetSurfaces: ['inherited'] as const,
  }),
  'cli-codex': Object.freeze({
    binary: 'codex',
    promptChannel: 'stdin',
    logFormat: 'text',
    effortSurface: 'flag',
    sandboxSurface: 'sandbox-flag',
    questionSurface: 'none',
    resume: 'artifact',
    contextBudgetSurfaces: ['flag'] as const,
  }),
  'cli-claude-code': Object.freeze({
    binary: 'claude',
    promptChannel: 'argv',
    logFormat: 'claude-stream-json',
    effortSurface: 'flag',
    sandboxSurface: 'permission-mode',
    questionSurface: 'deny-flag',
    resume: 'artifact',
    contextBudgetSurfaces: ['env', 'flag'] as const,
  }),
  'cli-opencode': Object.freeze({
    binary: 'opencode',
    promptChannel: 'argv',
    logFormat: 'opencode-json',
    effortSurface: 'model-suffix',
    sandboxSurface: 'permission-config',
    questionSurface: 'permission-config',
    resume: 'artifact',
    contextBudgetSurfaces: ['env', 'inline-config'] as const,
  }),
  'cli-pi': Object.freeze({
    binary: 'pi',
    promptChannel: 'argv',
    logFormat: 'text',
    effortSurface: 'flag',
    sandboxSurface: 'tool-allowlist',
    questionSurface: 'absent',
    resume: 'artifact',
    contextBudgetSurfaces: ['flag'] as const,
  }),
  'cli-mistral-vibe': Object.freeze({
    binary: 'vibe',
    promptChannel: 'file',
    logFormat: 'text',
    effortSurface: 'config',
    sandboxSurface: 'tool-allowlist',
    questionSurface: 'native-headless',
    resume: 'artifact',
    contextBudgetSurfaces: ['config-file'] as const,
  }),
} as const satisfies Record<ExecutorKind, ExecutorAdapterCapability>);

/**
 * Whether an executor kind's `sandboxMode` maps to a real PREVENTIVE OS-level
 * boundary -- a confinement flag the executor's own CLI enforces before a
 * forbidden read/write/exec runs -- as opposed to an approval mode, a
 * post-hoc containment guard, or no enforcement at all. `sandboxMode` being
 * present in `EXECUTOR_KIND_FLAG_SUPPORT` above only means the field is
 * accepted; it does NOT mean the kind can actually confine the process. A
 * `false` entry here does not mean the kind is unconfined in practice --
 * fanout-run.cjs applies its own control per kind (Claude Code's
 * --permission-mode approval gate, an external_directory deny for cli-opencode's
 * file tools under workspace-write and a deny of its edit, shell and subagent tools under
 * read-only, a read-tool allowlist for a read-only cli-mistral-vibe and cli-pi,
 * and the fan-out's post-hoc write-containment guard, which reports an
 * out-of-scope write rather than preventing it) -- it means none of those controls
 * is an OS-level boundary the way `--sandbox` is for codex. Callers must
 * not infer preventive OS confinement from `sandboxMode` alone on a `false` entry.
 */
export const EXECUTOR_PREVENTIVE_SANDBOX_CAPABILITY: Record<ExecutorKind, boolean> = {
  // sandboxMode is not in EXECUTOR_KIND_FLAG_SUPPORT for this kind
  native: false,
  // --sandbox is forwarded straight to codex's own OS-level confinement
  'cli-codex': true,
  // --permission-mode is an approval mode: Claude Code's tool gate decides which calls run,
  // and no OS boundary confines the process once a call is approved
  'cli-claude-code': false,
  // No confinement flag exists; workspace-write denies external_directory to the file tools only
  // (Bash can still write outside the working directory), and read-only denies the edit, shell
  // and subagent tools through the inline permission config, a tool gate rather than a boundary
  'cli-opencode': false,
  // Read-only is a tool-allowlist restriction only, not an OS boundary
  'cli-pi': false,
  // Read-only is a tool-allowlist restriction only, not an OS boundary; every other mode
  // passes no confinement
  'cli-mistral-vibe': false,
};

/** Proven web-search policies for every shipped executor kind. */
export const EXECUTOR_WEB_SEARCH_CAPABILITY_MATRIX = {
  native: {
    inherit: true,
    disabled: false,
    cached: false,
    live: false,
  },
  'cli-codex': {
    inherit: true,
    disabled: true,
    cached: false,
    live: true,
  },
  'cli-claude-code': {
    inherit: true,
    disabled: false,
    cached: false,
    live: false,
  },
  'cli-opencode': {
    inherit: true,
    disabled: false,
    cached: false,
    live: true,
  },
  'cli-pi': {
    inherit: true,
    disabled: false,
    cached: false,
    live: false,
  },
  // No Vibe web-search switch is confirmed; it inherits the host policy.
  'cli-mistral-vibe': {
    inherit: true,
    disabled: false,
    cached: false,
    live: false,
  },
} as const satisfies Record<ExecutorKind, Record<WebSearchPolicy, boolean>>;

/**
 * Pi is a provider pass-through with no house model. Keep dispatch scoped to
 * the operator-confirmed picker roster so generic provider routing cannot broaden it.
 */
export const PI_SUPPORTED_MODELS = [
  // DeepSeek V4.1 Flash through opencode-go, the rotation default. opencode-go serves this one
  // model and names it bare, so the literal carries its provider and maps to exactly one route.
  'opencode-go/deepseek-v4.1-flash',
  // Muse Ember 1.1 through opencode-go. Pi's shipped catalog lists only a deprecated free id
  // for it, so .pi/models.json declares this one under the opencode-go block.
  'opencode-go/muse-ember-1.1',
  'minimax-m3',
  'gpt-6-luna',
  'gpt-6-sol',
  'gpt-6.1-terra',
  'gpt-6.2-sol',
  'gpt-6.3-astra',
  // OpenRouter carries exactly one model here, keeping its upstream provider path so
  // `${provider}/${model}` composes the full three-segment OpenRouter selector. OpenRouter
  // fronts hundreds of other ids; a live catalog is not a roster.
  'deepseek/deepseek-v4-flash-vision-exp',
] as const;
export type PiSupportedModel = typeof PI_SUPPORTED_MODELS[number];

/** True when `model` is in the enforced cli-pi allowlist. */
export function isPiModelAllowed(model: string): model is PiSupportedModel {
  return (PI_SUPPORTED_MODELS as readonly string[]).includes(model);
}

/**
 * Vibe selects a model by the alias on its roster row, not by the provider's own model
 * name: the roster maps `deepseek-flash` onto the `deepseek-v4-1-flash-1017` row, and
 * `mistral-5-flash` onto the row of the same name. A row
 * without a max thinking pin is off-roster. Vibe 3.2.1 has `--thinking LEVEL`, but
 * dispatches omit it and the closed-roster rule refuses any level except max, so
 * parseExecutorConfig rejects reasoningEffort and a lineage cannot pass another level.
 */
export const VIBE_SUPPORTED_MODELS = ['deepseek-flash', 'mistral-5-flash'] as const;
export type VibeSupportedModel = typeof VIBE_SUPPORTED_MODELS[number];

/** True when `model` is in the enforced cli-mistral-vibe allowlist. */
export function isVibeSupportedModel(model: string): model is VibeSupportedModel {
  return (VIBE_SUPPORTED_MODELS as readonly string[]).includes(model);
}

/**
 * DeepSeek V4 Flash is a reasoning model that runs at its top tier, `max`, unless the lineage
 * names an effort. A named effort is the operator's choice, so it is never raised.
 *
 * The id is provider-prefixed on both cli-pi and cli-opencode (`opencode-go/deepseek-v4.1-flash`,
 * `deepseek/deepseek-v4-flash`), so the match runs on the trailing segment. The OpenRouter
 * `-latest` and `-vision-exp` variants are the same reasoning family and share the default.
 */
export function isFlashMaxDefaultModel(model: string): boolean {
  return /(^|\/)(deepseek-v4-flash(-latest|-vision-exp)?|deepseek-v4\.1-flash)$/.test(model);
}

/** The effort a lineage runs at: the one it names, or `max` for a Flash model that names none. */
export function resolveReasoningEffortForModel(
  model: string,
  reasoningEffort: string | null | undefined,
): string | null | undefined {
  return reasoningEffort || !isFlashMaxDefaultModel(model) ? reasoningEffort : 'max';
}

// ───────────────────────────────────────────────────────────────────
// 3. DOMAIN ERRORS
// ───────────────────────────────────────────────────────────────────

type ExecutorConfigIssue = {
  path: PropertyKey[];
  message: string;
};

/** Error thrown when a reserved executor kind is selected before wiring exists. */
export class ExecutorNotWiredError extends Error {
  kind: Extract<ExecutorKind, 'cli-claude-code'>;

  constructor(kind: Extract<ExecutorKind, 'cli-claude-code'>) {
    super(`Executor kind '${kind}' is reserved in the schema but not yet wired. Awaiting future spec for ${kind} integration.`);
    this.name = 'ExecutorNotWiredError';
    this.kind = kind;
  }
}

/** Error thrown when executor configuration validation fails. */
export class ExecutorConfigError extends Error {
  issues: ExecutorConfigIssue[];

  constructor(input: { issues: ExecutorConfigIssue[] }) {
    super(input.issues.map((issue) => `${issue.path.map(String).join('.') || '<root>'}: ${issue.message}`).join('; '));
    this.name = 'ExecutorConfigError';
    this.code = 'INPUT_VALIDATION';
    this.issues = input.issues;
  }

  readonly code: 'INPUT_VALIDATION';
}

// ───────────────────────────────────────────────────────────────────
// 4. HELPERS
// ───────────────────────────────────────────────────────────────────

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && !Array.isArray(value) && typeof value === 'object';
}

function normalizeSandboxMode(mode: SandboxMode | null | undefined): SandboxMode {
  return mode ?? 'workspace-write';
}

function normalizeExecutorConfigInput(raw: unknown): unknown {
  if (!isRecord(raw) || !Object.prototype.hasOwnProperty.call(raw, 'type')) {
    return raw;
  }

  const legacyKind = raw.type;
  if (typeof legacyKind !== 'string') {
    return raw;
  }

  if (typeof raw.kind === 'string' && raw.kind !== legacyKind) {
    throw new ExecutorConfigError({
      issues: [{
        path: ['type'],
        message: `deprecated executor field 'type' conflicts with canonical kind '${raw.kind}'`,
      }],
    });
  }

  console.warn("[executor-config] Deprecated executor field 'type' was provided; use 'kind' instead.");
  const { type: _legacyType, ...rest } = raw;
  return {
    ...rest,
    kind: typeof raw.kind === 'string' ? raw.kind : legacyKind,
  };
}

function normalizeIssues(error: z.ZodError<ExecutorConfig>): ExecutorConfigIssue[] {
  return error.issues.map((issue) => ({
    path: issue.path,
    message: issue.message,
  }));
}

// ───────────────────────────────────────────────────────────────────
// 5. EXPORTS
// ───────────────────────────────────────────────────────────────────

/**
 * Map a generic sandbox mode to the executor-agnostic CLI sandbox mode.
 *
 * @param mode - Generic sandbox mode or undefined.
 * @returns CLI-compatible sandbox mode.
 */
export function resolveSandboxMode(mode: SandboxMode | null | undefined): SandboxMode {
  return normalizeSandboxMode(mode);
}

/**
 * Map a generic sandbox mode to the Claude Code permission mode.
 *
 * @param mode - Generic sandbox mode or undefined.
 * @returns Claude-compatible permission mode.
 */
export function resolveClaudePermissionMode(mode: SandboxMode | null | undefined): ClaudePermissionMode {
  switch (normalizeSandboxMode(mode)) {
    case 'read-only':
      return 'plan';
    case 'danger-full-access':
      return 'bypassPermissions';
    default:
      return 'acceptEdits';
  }
}

/**
 * Parse and validate a raw executor configuration.
 *
 * Normalizes legacy `type` fields, validates against the Zod schema,
 * and enforces executor-kind-specific field support.
 *
 * @param raw - Raw input to parse (JSON-parsed object).
 * @returns Validated ExecutorConfig.
 * @throws {@link ExecutorConfigError} If validation fails.
 */
export function parseExecutorConfig(raw: unknown): ExecutorConfig {
  const parsed = executorConfigSchema.safeParse(normalizeExecutorConfigInput(raw));
  if (!parsed.success) {
    throw new ExecutorConfigError({
      issues: normalizeIssues(parsed.error),
    });
  }

  const config = parsed.data;
  const supportedFlags = EXECUTOR_KIND_FLAG_SUPPORT[config.kind];
  const unsupportedFields: string[] = [];
  const allOptionalFields: (keyof ExecutorConfig)[] = [
    'model',
    'configDir',
    'reasoningEffort',
    'serviceTier',
    'sandboxMode',
    'timeoutSeconds',
    'liveTools',
    'agentPersona',
  ];

  for (const field of allOptionalFields) {
    if (!supportedFlags.includes(field) && config[field] !== null && !(field === 'timeoutSeconds' && config[field] === 900)) {
      unsupportedFields.push(field);
    }
  }

  if (unsupportedFields.length > 0) {
    throw new ExecutorConfigError({
      issues: unsupportedFields.map((field) => ({
        path: [field],
        message: `field '${field}' is not supported by executor kind '${config.kind}'. Supported fields for ${config.kind}: ${
          supportedFlags.length ? supportedFlags.join(', ') : 'none'
        }.`,
      })),
    });
  }

  // Vibe narrows its tools for read-only and has no control for a write-capable mode, so a
  // config that names one would claim a boundary the command never applies.
  if (config.kind === 'cli-mistral-vibe' && config.sandboxMode !== null && config.sandboxMode !== 'read-only') {
    throw new ExecutorConfigError({
      issues: [{
        path: ['sandboxMode'],
        message: `cli-mistral-vibe accepts sandboxMode 'read-only' only; it has no control for '${config.sandboxMode}'.`,
      }],
    });
  }

  if (config.kind === 'cli-mistral-vibe' && config.model !== null && !isVibeSupportedModel(config.model)) {
    throw new ExecutorConfigError({
      issues: [{
        path: ['model'],
        message: `cli-mistral-vibe model '${config.model}' is not in the enforced allowlist: ${VIBE_SUPPORTED_MODELS.join(', ')}`,
      }],
    });
  }

  // These two front many providers, so a default would pick the account that pays.
  if ((config.kind === 'cli-opencode' || config.kind === 'cli-pi') && config.model === null) {
    throw new ExecutorConfigError({
      issues: [{
        path: ['model'],
        message: `${config.kind} needs a model: it has no default, so name one with --model=<id> or the config's model field`,
      }],
    });
  }

  if (config.kind === 'cli-codex' && config.reasoningEffort) {
    const model = config.model ?? CODEX_UNPINNED_MODEL;
    const ceiling = CODEX_EFFORT_CEILINGS[model];
    if (ceiling && REASONING_EFFORTS.indexOf(config.reasoningEffort) > REASONING_EFFORTS.indexOf(ceiling)) {
      throw new ExecutorConfigError({
        issues: [{
          path: ['reasoningEffort'],
          message: `reasoning effort '${config.reasoningEffort}' is above the '${ceiling}' ceiling of cli-codex model '${model}'.`,
        }],
      });
    }
  }

  return config;
}

/**
 * Read the optional second-executor block that names a review's verifier.
 *
 * A review that checks its own findings gains an independent opinion only when this
 * block names another executor; an absent block keeps the same-model self-check, so
 * a missing verifier is a normal configuration rather than an error.
 *
 * @param raw - The parsed config's `selfCheck` block.
 * @returns The verifier executor config, or null when none is configured.
 * @throws {@link ExecutorConfigError} If a present verifierExecutor is invalid.
 */
export function parseSelfCheckConfig(raw: unknown): ExecutorConfig | null {
  if (!isRecord(raw)) {
    return null;
  }

  const verifierExecutor = raw.verifierExecutor;
  if (verifierExecutor === undefined || verifierExecutor === null) {
    return null;
  }

  return parseExecutorConfig(verifierExecutor);
}

/**
 * Reject an executor policy unless its adapter has a proven implementation.
 *
 * @param config - Validated executor configuration.
 * @param path - Error path prefix for nested fan-out entries.
 * @throws {@link ExecutorConfigError} If the requested policy is unsupported.
 */
/** Which executor kinds can name MCP servers per lineage. */
export const EXECUTOR_MCP_SERVER_CAPABILITY: Record<ExecutorKind, boolean> = {
  native: false,
  'cli-codex': false,
  'cli-claude-code': false,
  'cli-opencode': false,
  'cli-pi': false,
  'cli-mistral-vibe': false,
};

/**
 * Reject a lineage that names MCP servers on an executor kind without a per-run MCP switch.
 *
 * @param config - Validated executor configuration.
 * @param path - Error path prefix for nested fan-out entries.
 * @throws {@link ExecutorConfigError} If the request cannot be honored.
 */
export function assertExecutorMcpServerCapability(
  config: ExecutorConfig,
  path: PropertyKey[] = [],
): void {
  const servers = config.liveTools.mcpServers;
  if (servers.length === 0) {
    return;
  }
  throw new ExecutorConfigError({
    issues: [{
      path: [...path, 'liveTools', 'mcpServers'],
      message: `liveTools.mcpServers is not supported by executor kind '${config.kind}'`,
    }],
  });
}

/**
 * Reject a lineage whose web-search policy its executor kind cannot honor.
 *
 * @param config - Validated executor configuration.
 * @param path - Error path prefix for nested fan-out entries.
 * @throws {@link ExecutorConfigError} If the policy is unsupported for the kind.
 */
export function assertExecutorWebSearchCapability(
  config: ExecutorConfig,
  path: PropertyKey[] = [],
): void {
  const policy = config.liveTools.webSearch;
  if (EXECUTOR_WEB_SEARCH_CAPABILITY_MATRIX[config.kind][policy]) {
    return;
  }

  throw new ExecutorConfigError({
    issues: [{
      path: [...path, 'liveTools', 'webSearch'],
      message: `web-search policy '${policy}' is not supported by executor kind '${config.kind}'`,
    }],
  });
}

interface ExecutorConfigSources {
  cli?: Partial<ExecutorConfig>;
  file?: Partial<ExecutorConfig>;
  /**
   * The run config's optional self-check block. It belongs to the same load as the
   * executor it sits beside, so a verifier the executor rules reject fails the run here
   * rather than at the first self-check dispatch.
   */
  selfCheck?: unknown;
}

/**
 * Resolve an executor configuration by merging CLI and file sources.
 *
 * An optional `selfCheck` block is validated with the resolved executor, so a malformed
 * verifier cannot survive load and strand the self-check midway through a run.
 *
 * @param sources - CLI and file partial configs (CLI takes precedence) and the optional self-check block.
 * @returns Validated ExecutorConfig.
 * @throws {@link ExecutorConfigError} If the executor or a present verifier block is invalid.
 */
export function resolveExecutorConfig(sources: ExecutorConfigSources): ExecutorConfig {
  const merged = {
    ...(sources.file ?? {}),
    ...(sources.cli ?? {}),
  };
  const config = parseExecutorConfig(merged);
  parseSelfCheckConfig(sources.selfCheck);
  return config;
}

// ───────────────────────────────────────────────────────────────────
// 6. FAN-OUT CONFIG
// ───────────────────────────────────────────────────────────────────
//
// Opt-in layer ABOVE the single-executor path. When a fan-out config is present,
// the loop runs N executor "lineages" concurrently (capped), each running the
// existing sequential loop in its own isolated sub-packet. The single-executor
// path (executorConfigSchema / parseExecutorConfig) is untouched and remains the
// default; callers use EITHER a single `executor` OR a `fanout` block, never both.

const LINEAGE_LABEL_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
const MAX_FANOUT_MODELS = 16;
const MAX_FANOUT_BRANCHES = 16;
const MAX_FANOUT_REPLICAS = 16;
const MAX_EXPANDED_LINEAGES = 256;

const lineageMetadataShape = {
  iterations: z.number().int().positive().nullable().default(null),
  // 0 is the most urgent rank and null sets none, so a run that names no priority keeps
  // index order. The band is narrow because it is read at a glance, not computed on.
  priority: z.number().int().min(0).max(9).nullable().default(null),
  promptFramework: z.string().min(1).nullable().default(null),
  assignment_model: z.enum(FANOUT_ASSIGNMENT_MODELS).default('flat_pool'),
  depends_on: z.array(z.string().trim().min(1)).default([]),
  touches: z.array(z.string().trim().min(1)).default([]),
};

// Both guards apply to any kind, so they sit outside `executorConfigSchema`, whose kind-flag
// scan would read them as a flag one kind supports and another does not. Parsing drops an
// unknown key silently, so a guard declared nowhere would leave the caller believing a
// lineage was held to it while the run honored nothing.
const lineageGuardShape = {
  allowSandboxWidening: z.boolean().default(false),
  envGrant: z.array(z.string().regex(/^[A-Z][A-Z0-9_]*$/)).min(1).nullable().default(null),
};

/**
 * One fan-out lineage: a single executor config plus fan-out metadata.
 *
 * - `label`: directory-safe id for the lineage's isolated sub-packet.
 * - `count`: number of replicas of THIS config to run (e.g. 5x the same model).
 * - `iterations`: per-lineage max-iterations override; null = packet default.
 * - `priority`: scheduling rank from 0 (most urgent) to 9; null = none, which keeps the
 *   pool's plain index order unless another queued lineage sets one.
 * - `promptFramework`: optional per-model prompt framing key (e.g. "costar",
 *   "tidd-ec") resolved against sk-prompt when a consumer renders the
 *   lineage prompt. null = consumer default. Loop-type-agnostic and optional, so
 *   research/review lineages that omit it are unaffected.
 * - `assignment_model`: defaults to the existing flat pool; `wave` is accepted
 *   only so the runtime guard can reject activation attempts explicitly.
 * - `depends_on` / `touches`: reserved dependency and path-domain metadata for
 *   a future guarded planner; flat-pool execution ignores them after logging.
 * - `allowSandboxWidening`: this lineage may run with a sandbox it asked to widen; a run
 *   in strict mode refuses it otherwise. false keeps the guarded reading of an omission.
 * - `envGrant`: credential key names this lineage may receive; null keeps the whole kind
 *   filter, and a list narrows the child's environment to those keys.
 */
export const lineageExecutorSchema = executorConfigSchema.extend({
  label: z.string().min(1).regex(LINEAGE_LABEL_PATTERN, {
    message: "label must match /^[a-z0-9][a-z0-9-]*$/ (lowercase, digits, hyphens; dir-safe)",
  }),
  count: z.number().int().positive().max(MAX_FANOUT_REPLICAS).default(1),
  ...lineageMetadataShape,
  ...lineageGuardShape,
});

export type LineageExecutor = z.infer<typeof lineageExecutorSchema>;

/** The model entry names the kind, so it also carries that kind's sandbox and grant guards. */
export const fanoutModelSchema = executorConfigSchema.extend({
  id: z.string().min(1).regex(LINEAGE_LABEL_PATTERN, {
    message: "id must match /^[a-z0-9][a-z0-9-]*$/ (lowercase, digits, hyphens; dir-safe)",
  }),
  ...lineageGuardShape,
});

export const fanoutBranchSchema = z.object({
  id: z.string().min(1).regex(LINEAGE_LABEL_PATTERN, {
    message: "id must match /^[a-z0-9][a-z0-9-]*$/ (lowercase, digits, hyphens; dir-safe)",
  }),
  ...lineageMetadataShape,
});

const fanoutControlShape = {
  assignment_model: z.enum(FANOUT_ASSIGNMENT_MODELS).default('flat_pool'),
  concurrency: z.number().int().positive().max(8).default(2),
  maxRetries: z.number().int().nonnegative().max(5).default(5),
  // Stall detection defaults ON and is non-disableable while running autonomously: a
  // lineage that stops emitting progress is aborted and requeued within the ceiling and
  // fails loud, instead of hanging silently at 0% CPU until the hours-scale subprocess
  // timeout. Capped at 5 minutes; zero (the old opt-out) is now rejected, not accepted.
  lagCeilingMs: z.number().int().positive().max(300000).default(300000),
  progressHeartbeatSeconds: z.number().nonnegative().default(60),
  // Aging bounds a starvation: one rank step per full window waited, so a low-priority
  // lineage still reaches the front in a bounded time. Ten minutes makes the worst case
  // (rank 9) ninety minutes, long enough that priority wins the opening of a run.
  priorityAgeUpMs: z.number().int().positive().default(600000),
  // A preempt request asks a lineage to stop at its next safe point; it is never killed.
  // This bounds how long the operator's request stands unanswered, after which the
  // runner withdraws it rather than leaving a pause sentinel nobody is acting on.
  preemptGraceMs: z.number().int().positive().default(1800000),
  // Preserve is the default because attribution on a shared checkout is a guess, and a
  // restore acts on that guess by overwriting the bytes found on disk; restore is opt-in.
  // Strict: an unknown key in this block is usually a removed option the caller still
  // believes in, and a silently stripped key would run with none of the guard they named.
  containment: z.strictObject({
    mode: z.enum(['preserve', 'restore']).default('preserve'),
    // How many newly dirty paths outside the lineage, per progress heartbeat, mean a
    // second writer shares this checkout. A couple of them is ordinary life on a
    // working tree (a build, an editor save, a formatter); a burst is somebody else.
    // Three ignores the former and still catches the latter. Zero disables this arm.
    churnThreshold: z.number().int().nonnegative().default(3),
    // The same question asked of the whole run instead of one window: a neighbour that
    // dirties a path every few heartbeats never exceeds the per-window threshold above,
    // and a running total is the only count that sees it. Twelve sits above the slow
    // trickle a working tree produces on its own, and zero disables this arm.
    churnCumulativeThreshold: z.number().int().nonnegative().default(12),
  // `prefault` rather than `default`: Zod returns a default unparsed, so a literal that names
  // only some fields would leave the rest undefined at runtime while the type claims them all.
  }).prefault({ mode: 'preserve', churnThreshold: 3, churnCumulativeThreshold: 12 }),
  // The stop policy is a dispatch-level directive carried by the CLI flag, not
  // config data. Object parsing drops unknown keys silently, so a caller who put
  // it here would believe forced depth was pinned while the run stopped on
  // convergence instead -- and the artifacts would read as a legitimate
  // convergence, making the mistake invisible after the fact. Reject it loudly.
  stopPolicy: z.never().optional(),
  // One context budget for the whole matrix. Every lineage entry (or manifest model)
  // that does not name its own budget takes this one, and an entry opts out with its
  // own explicit null. null here leaves every entry with the budget it names.
  contextBudget: contextBudgetSchema,
};

export const legacyFanoutConfigSchema = z.object({
  executors: z.array(lineageExecutorSchema).min(1).max(MAX_FANOUT_BRANCHES),
  models: z.never().optional(),
  branches: z.never().optional(),
  replicas: z.never().optional(),
  ...fanoutControlShape,
});

export const fanoutManifestSchema = z.object({
  executors: z.never().optional(),
  models: z.array(fanoutModelSchema).min(1).max(MAX_FANOUT_MODELS),
  branches: z.array(fanoutBranchSchema).min(1).max(MAX_FANOUT_BRANCHES),
  replicas: z.number().int().positive().max(MAX_FANOUT_REPLICAS),
  ...fanoutControlShape,
});

/** Legacy executor lists and Cartesian manifests are intentionally exclusive. */
export const fanoutConfigSchema = z.union([
  legacyFanoutConfigSchema,
  fanoutManifestSchema,
]);

export type FanoutManifest = z.infer<typeof fanoutManifestSchema>;
type ParsedFanoutConfig = z.infer<typeof fanoutConfigSchema>;

/** Normalized fan-out config consumed by the existing scheduler. */
export interface FanoutConfig {
  readonly executors: LineageExecutor[];
  readonly assignment_model: FanoutAssignmentModel;
  readonly concurrency: number;
  readonly maxRetries: number;
  readonly lagCeilingMs: number;
  readonly progressHeartbeatSeconds: number;
  readonly priorityAgeUpMs: number;
  readonly preemptGraceMs: number;
  readonly containment: {
    readonly mode: 'preserve' | 'restore';
    readonly churnThreshold: number;
    readonly churnCumulativeThreshold: number;
  };
}

function isFanoutManifest(config: ParsedFanoutConfig): config is FanoutManifest {
  return Array.isArray(config.models);
}

/**
 * Give every lineage entry, or manifest model, that names no budget of its own the
 * root context budget. The parsed entry cannot tell an absent key from an explicit
 * null, because the schema defaults both to null, so the raw entry decides.
 */
function inheritRootContextBudget(raw: unknown, parsedConfig: ParsedFanoutConfig, hasManifest: boolean): void {
  const rootBudget = parsedConfig.contextBudget;
  if (rootBudget === null) return;
  const listKey = hasManifest ? 'models' : 'executors';
  const rawList = isRecord(raw) && Array.isArray(raw[listKey]) ? raw[listKey] as unknown[] : [];
  const entries: { contextBudget: ContextBudget }[] = hasManifest
    ? (parsedConfig as FanoutManifest).models
    : (parsedConfig as Exclude<ParsedFanoutConfig, FanoutManifest>).executors;
  entries.forEach((entry, index) => {
    const rawEntry = rawList[index];
    const namesOwn = isRecord(rawEntry) && Object.prototype.hasOwnProperty.call(rawEntry, 'contextBudget');
    if (!namesOwn) entry.contextBudget = { ...rootBudget };
  });
}

function assertUniqueManifestIds(
  values: readonly { id: string }[],
  field: 'models' | 'branches',
): void {
  const seen = new Set<string>();
  values.forEach((value, index) => {
    if (seen.has(value.id)) {
      throw new ExecutorConfigError({
        issues: [{ path: [field, index, 'id'], message: `duplicate ${field.slice(0, -1)} id '${value.id}'` }],
      });
    }
    seen.add(value.id);
  });
}

/**
 * Compile a Cartesian manifest into the scheduler's existing lineage shape.
 *
 * @param manifest - Validated models-by-branches manifest.
 * @returns Deterministically ordered single-replica lineages.
 * @throws {@link ExecutorConfigError} If identifiers collide or exceed the legacy ceiling.
 */
export function compileFanoutManifest(manifest: FanoutManifest): LineageExecutor[] {
  assertUniqueManifestIds(manifest.models, 'models');
  assertUniqueManifestIds(manifest.branches, 'branches');

  const expandedCount = manifest.models.length * manifest.branches.length * manifest.replicas;
  if (expandedCount > MAX_EXPANDED_LINEAGES) {
    throw new ExecutorConfigError({
      issues: [{
        path: ['replicas'],
        message: `manifest expands to ${expandedCount} lineages; maximum is ${MAX_EXPANDED_LINEAGES}`,
      }],
    });
  }

  const lineages: LineageExecutor[] = [];
  const seenLabels = new Set<string>();
  for (const modelEntry of manifest.models) {
    const { id: modelId, ...executor } = modelEntry;
    for (const branchEntry of manifest.branches) {
      const { id: branchId, ...branch } = branchEntry;
      for (let replica = 1; replica <= manifest.replicas; replica += 1) {
        const label = `${branchId}-${modelId}-r${replica}`;
        if (seenLabels.has(label)) {
          throw new ExecutorConfigError({
            issues: [{
              path: ['branches'],
              message: `compiled lineage label '${label}' collides; choose unambiguous model and branch ids`,
            }],
          });
        }
        seenLabels.add(label);
        lineages.push({
          ...executor,
          ...branch,
          label,
          count: 1,
        });
      }
    }
  }
  return lineages;
}

/**
 * Surface the fan-out union branch that matched the input most closely.
 *
 * Zod reports a failed union as one issue whose message is only "Invalid input", while
 * the per-branch issues that name the offending field live in `issue.errors`. The branch
 * with the fewest issues recognized the most of the input, so reporting it keeps a single
 * unknown or mistyped key visible instead of hiding it behind the union wrapper.
 */
function normalizeFanoutUnionIssue(issue: z.ZodIssue): ExecutorConfigIssue[] {
  if (issue.code !== 'invalid_union' || issue.errors.length === 0) {
    return [{ path: issue.path, message: issue.message }];
  }
  const closest = issue.errors.reduce((best, candidate) =>
    (candidate.length < best.length ? candidate : best));
  return closest.flatMap(normalizeFanoutUnionIssue);
}

/**
 * Parse and validate a raw fan-out configuration.
 *
 * Each entry's executor subset is routed through {@link parseExecutorConfig} so
 * ALL existing kind/model/flag rules apply per lineage with zero duplication.
 * Labels must be unique and base-label (count>1) expansion must not collide.
 *
 * @param raw - Raw input to parse (JSON-parsed object).
 * @returns Validated FanoutConfig.
 * @throws {@link ExecutorConfigError} If validation fails.
 */
export function parseFanoutConfig(raw: unknown): FanoutConfig {
  const parsed = fanoutConfigSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ExecutorConfigError({ issues: parsed.error.issues.flatMap(normalizeFanoutUnionIssue) });
  }

  const parsedConfig = parsed.data;
  const hasManifest = isFanoutManifest(parsedConfig);
  inheritRootContextBudget(raw, parsedConfig, hasManifest);

  if (hasManifest) {
    parsedConfig.models.forEach((entry, index) => {
      const { id: _id, ...executorSubset } = entry;
      try {
        parseExecutorConfig(executorSubset);
      } catch (err: unknown) {
        if (err instanceof ExecutorConfigError) {
          throw new ExecutorConfigError({
            issues: err.issues.map((issue) => ({ path: ['models', index, ...issue.path], message: issue.message })),
          });
        }
        throw err;
      }
    });
  }

  const executors = hasManifest
    ? compileFanoutManifest(parsedConfig)
    : parsedConfig.executors;
  const config: FanoutConfig = {
    executors,
    assignment_model: parsedConfig.assignment_model,
    concurrency: parsedConfig.concurrency,
    maxRetries: parsedConfig.maxRetries,
    lagCeilingMs: parsedConfig.lagCeilingMs,
    progressHeartbeatSeconds: parsedConfig.progressHeartbeatSeconds,
    priorityAgeUpMs: parsedConfig.priorityAgeUpMs,
    preemptGraceMs: parsedConfig.preemptGraceMs,
    containment: parsedConfig.containment,
  };

  // Reuse the canonical single-executor validator per entry (kind/model/flags).
  if (!hasManifest) {
    config.executors.forEach((entry, index) => {
      const {
        label: _label,
        count: _count,
        iterations: _iterations,
        priority: _priority,
        promptFramework: _promptFramework,
        assignment_model: _assignmentModel,
        depends_on: _dependsOn,
        touches: _touches,
        allowSandboxWidening: _allowSandboxWidening,
        envGrant: _envGrant,
        ...executorSubset
      } = entry;
      try {
        parseExecutorConfig(executorSubset);
      } catch (err: unknown) {
        if (err instanceof ExecutorConfigError) {
          throw new ExecutorConfigError({
            issues: err.issues.map((issue) => ({ path: ['executors', index, ...issue.path], message: issue.message })),
          });
        }
        throw err;
      }
    });
  }

  // Labels must be unique among the declared lineages.
  const seenLabels = new Set<string>();
  config.executors.forEach((entry, index) => {
    if (seenLabels.has(entry.label)) {
      throw new ExecutorConfigError({
        issues: [{ path: ['executors', index, 'label'], message: `duplicate lineage label '${entry.label}'` }],
      });
    }
    seenLabels.add(entry.label);
  });

  // Expanded labels (count>1 → label-1, label-2, …) must not collide either.
  const expandedLabels = new Set<string>();
  for (const lineage of expandLineages(config)) {
    if (expandedLabels.has(lineage.label)) {
      throw new ExecutorConfigError({
        issues: [{ path: ['executors'], message: `expanded lineage label '${lineage.label}' collides; rename base labels` }],
      });
    }
    expandedLabels.add(lineage.label);
  }

  return config;
}

/**
 * Validate every expanded lineage before the scheduler or a subprocess can run.
 *
 * @param lineages - Concrete scheduler inputs after replica expansion.
 * @throws {@link ExecutorConfigError} If any kind-policy combination is unsupported.
 */
export function preflightFanoutCapabilities(lineages: readonly LineageExecutor[]): void {
  lineages.forEach((lineage, index) => {
    assertExecutorWebSearchCapability(lineage, ['lineages', index]);
    assertExecutorMcpServerCapability(lineage, ['lineages', index]);
  });
}

/**
 * Expand a fan-out config into concrete per-replica lineages.
 *
 * A `count` of 1 keeps the base label; `count > 1` yields `${label}-1` …
 * `${label}-N`. Each expanded lineage carries `count: 1` so downstream
 * consumers see one runnable unit per element.
 *
 * @param config - Validated FanoutConfig.
 * @returns Flat list of single-replica lineages (one runnable unit each).
 */
export function expandLineages(config: FanoutConfig): LineageExecutor[] {
  const lineages: LineageExecutor[] = [];
  for (const entry of config.executors) {
    if (entry.count === 1) {
      lineages.push({ ...entry, count: 1 });
      continue;
    }
    for (let replica = 1; replica <= entry.count; replica += 1) {
      lineages.push({ ...entry, label: `${entry.label}-${replica}`, count: 1 });
    }
  }
  return lineages;
}
