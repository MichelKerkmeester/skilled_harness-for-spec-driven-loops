// ───────────────────────────────────────────────────────────────────
// MODULE: BOT.md Definition
// ───────────────────────────────────────────────────────────────────
//
// A bot is one authored BOT.md: YAML frontmatter for the machine fields and
// a body for the standing instructions. The checker and the runner both
// import these predicates, so the field rules exist once. A defect comes
// back as a refusal with a named reason, never a throw, so a checker can
// report every bad file instead of stopping at the first.

import { lstatSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { isAbsolute, join, posix, resolve, sep, win32 } from 'node:path';

import { parse as parseYaml } from 'yaml';

import { botsFolder } from './bots-folder.cjs';
import { EXECUTOR_KINDS, executorConfigSchema } from '../engine/executor-config.js';

import { isValidEgressEntry } from './egress.js';
import { GATEWAY_KEY_SECRETS, GATEWAY_KINDS } from './gateway.js';
import { ISOLATION_VALUES } from './repo-config.js';
import { EVENT_FIELD_PATH_PATTERN } from './request-record.js';
import { parseRoutine, renderTrigger, routineDelivery, cronExpressions } from './routine.js';
import { unpricedSource } from './run-cost.js';
import { COST_CAPPED } from './run-record.js';
import { parseSkillEntries } from './skills.js';

import type { Isolation, RepoConfig, Result } from './repo-config.js';
import type { EventField } from './request-record.js';
import type { Routine } from './routine.js';
import type { SkillEntries } from './skills.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The trigger kinds a definition may declare. */
export const TRIGGER_KINDS = ['cron', 'queue', 'git-hook', 'manual', 'event'] as const;

/** One of the trigger kinds a definition may declare. */
export type TriggerKind = (typeof TRIGGER_KINDS)[number];

/** The sources an event start may name. A source outside this list is refused by name. */
export const EVENT_SOURCES = ['clickup'] as const;

/** One of the sources an event start may name. */
export type EventSource = (typeof EVENT_SOURCES)[number];

/** The most event types one event start may list. */
export const EVENT_TYPES_MAX = 20;

/** A trigger block, narrowed to the fields its kind carries. */
export type Trigger =
  | { kind: 'cron'; expression: string }
  | { kind: 'queue'; name: string }
  | { kind: 'git-hook' }
  | { kind: 'manual' }
  | { kind: 'event'; source: EventSource; events: string[]; field: EventField | null };

/** The deep-loop executor block: `kind` plus the keys in RUNTIME_KEYS that posture forwards to the executor. */
export interface RuntimeBlock {
  kind: string;
  [key: string]: unknown;
}

/** Declared limits, in the deep-loop budget vocabulary. */
export interface Budget {
  maxIterations: number;
  maxDurationMinutes: number;
  timeoutSeconds: number;
  /**
   * The most one request may spend, in US dollars, across every run of it. Present only when
   * declared, and only on a bot that routes through the credential gateway, which counts it.
   */
  maxCostUsd?: number;
  /** The most metered and gateway spend, in US dollars, one bot may reach across runs in its window. */
  maxWindowCostUsd?: number;
  /** Length of the rolling spend window in whole hours, 1 to 720; defaults to 24 when a window cap is set. */
  windowHours?: number;
}

/** One daily quiet window, read on the wall clock of its optional IANA zone. */
export interface QuietHours {
  from: string;
  to: string;
  timeZone?: string;
}

/**
 * Where a run's outcome is announced. escalateAfterMs is present only when the
 * bot opts into escalation: a parked question then goes to its first chat that
 * can answer, and to each later target in turn after it has gone unanswered
 * that long.
 */
export type Delivery =
  | { mode: 'local-only' }
  | {
      mode: 'targets';
      targets: string[];
      onFailure: string[] | null;
      escalateAfterMs?: number;
      quietHours?: QuietHours;
      repeatWindowMs?: number;
    };

/** The shortest and the longest escalation time a bot may declare, in minutes. A listener checks once a minute, and a day outlasts any prompt worth escalating. */
export const ESCALATE_AFTER_MINUTES_MIN = 1;
export const ESCALATE_AFTER_MINUTES_MAX = 24 * 60;

/** An escalation time: a whole number of minutes or hours, such as `10m` or `2h`. */
const ESCALATE_AFTER_PATTERN = /^([1-9][0-9]*)(m|h)$/;

/** A bot's own egress additions, approved with the definition: hosts it may reach beside the repo list. */
export interface BotEgress {
  allow: string[];
}

/** What the author declares the run may do; null means not declared. */
export interface Posture {
  isolation: Isolation | null;
  sandbox: string | null;
  secrets: string | null;
  /** The declared connector server names, null when the key is absent or null. */
  apps: string[] | null;
}

/** A parsed BOT.md, with every machine field resolved and the body kept as text. */
export interface BotDefinition {
  id: string;
  /** The name the bot is shown and addressed by beside its id, null when the key is absent. Uniqueness is the checker's. */
  alias: string | null;
  trigger: Trigger;
  /** The authored routine block, whose first start is `trigger`. Null for a bot that declares `trigger` itself. */
  routine: Routine | null;
  runtime: RuntimeBlock;
  budget: Budget;
  enabled: boolean;
  /** Whether the shared memory file and the bot's own reach its prompt. Absent reads as true. */
  memory: boolean;
  /** Whether a cron bot is handed the value of the last `[CURSOR] <value>` line its last completed run printed. Absent reads as false. */
  cursor: boolean;
  /** Whether a request whose drain died after its run had started is run again as a recovery, at most twice a day. Absent reads as false. */
  recovery: boolean;
  /** Whether the operator chose metered billing for this bot, so a plain provider key may stand in for a plan sign-in. Absent reads as false. */
  metered: boolean;
  /** Whether its Codex and read-only Claude runs start without the operator's own CLI config, servers and web search. Absent reads as true. */
  lockedStart: boolean;
  /** Whether the bot's runs reach their model only through the loopback credential gateway, holding a run token and no key. Absent reads as false. */
  gateway: boolean;
  /** Whether a queued run that timed out is dispatched again within the attempt bound. Absent reads as false, so a timeout is quarantined. */
  retryTimeout: boolean;
  /** Whether the bot's runs record their steps for the live view. Absent reads as true; false keeps the plain command line. */
  liveSteps: boolean;
  /** Whether a run starts the closed browser for this bot. Set only when the bot asks for it with `browser: true` so a bot that never asks parses as it always did. */
  browser?: true;
  /** The skill folders whose SKILL.md this bot's prompt carries, in list order. Absent reads as none. */
  skills: string[];
  /** The `{ref: ...}` entries of the skills list: skills or hub modes the child reads by path, digest-pinned by the approval and never inlined. */
  skillReferences: string[];
  delivery: Delivery;
  posture: Posture;
  /** The age limit in days for the bot's stored secret, null when the check is off. Absent, null and false read as off, true as 365 days. */
  secretMaxAgeDays: number | null;
  /** Command whose non-zero exit or `[SILENT]` output skips the run. */
  precheck: string | null;
  /** Command run in the working folder after a completed run, whose non-zero exit turns the run into a failure. */
  postcheck: string | null;
  /** Minutes a run's child may write nothing to its output before the run is ended as stalled. Null means no watchdog. */
  stallMinutes: number | null;
  /** What a schedule fire past its slot does: run anyway, skip past the grace window, or skip past this many minutes. Absent reads as run. */
  catchUp: CatchUp;
  /** The age and count limits one poll pass keeps for this bot, null when the bot did not opt into the catch-up. */
  pollCatchUp: PollCatchUp | null;
  /** How many times in a row the child may report the same tool error before the run is ended as stuck. Null means no judge. */
  stuckRepeats: number | null;
  /** MiB the run's stdout log may reach before the run is ended as output-capped. Null means no ceiling. */
  maxOutputMib: number | null;
  /** Spec folder bound before dispatch. */
  specFolder: string | null;
  /** Whether a completed run that changed the bound spec folder is checked with validate.sh --strict. Absent reads as false. */
  specValidate: boolean;
  /** The pull request a completed run's commits are delivered as. Absent for a bot that does not opt in. */
  pullRequest?: PullRequestDelivery;
  /** The vendor cloud sandbox that runs this bot's task instead of a local executor. Absent when off. */
  delegate?: DelegateKind;
  /** The normalized executor block when a definition declared one. Present only with a delegate. */
  executor?: { delegate: DelegateKind };
  /** The bot's own egress allowlist additions. Absent when the file declares no egress block. */
  egress?: BotEgress;
  /**
   * Present only when the file declares no runtime block. The parse still fills the default kind so a
   * reader can show the bot, and posture names the omission instead of the kind the author never wrote.
   */
  runtimeUndeclared?: true;
  body: string;
}

/** A cron bot's misfire policy: `run` (the default), `skip` past the grace window, or a lateness limit in minutes. */
export type CatchUp = 'run' | 'skip' | number;

/** The longest lateness limit `catch_up` takes, in minutes: a week. */
export const CATCH_UP_MINUTES_MAX = 7 * 24 * 60;

/** The age and count limits one poll pass keeps for a bot that opts into the ClickUp catch-up. */
export interface PollCatchUp {
  /** Entries older than this many days are skipped. */
  maxAgeDays: number;
  /** The most entries one pass keeps for the bot. */
  maxTasks: number;
}

/** The fewest and the most days `poll_catch_up.max_age_days` takes. */
export const POLL_CATCH_UP_AGE_MIN = 1;
export const POLL_CATCH_UP_AGE_MAX = 365;

/** The fewest and the most tasks `poll_catch_up.max_tasks` takes. */
export const POLL_CATCH_UP_TASKS_MIN = 1;
export const POLL_CATCH_UP_TASKS_MAX = 5000;

/** The fewest and the most repeats `stuck_repeats` takes. Fewer would end a run on a tool that failed twice and then worked. */
export const STUCK_REPEATS_MIN = 3;
export const STUCK_REPEATS_MAX = 50;

/** The fewest and the most days `secret_max_age` takes, and the limit `true` means: one year. */
export const SECRET_MAX_AGE_MIN = 1;
export const SECRET_MAX_AGE_MAX = 3650;
export const SECRET_MAX_AGE_DEFAULT_DAYS = 365;

/**
 * The range `max_output_mib` takes, in MiB. A floor of one keeps a mistyped key from ending every
 * run at once, and the top is the same unit as the 20 MiB read of a finished run's output.
 */
export const MAX_OUTPUT_MIB_MIN = 1;
export const MAX_OUTPUT_MIB_MAX = 1024;

/** Where an opted-in bot's pull request points: the branch a person merges it into. */
export interface PullRequestDelivery {
  base: string;
}

/** The one value the `deliver` key takes. */
export const DELIVER_PULL_REQUEST = 'pull-request';

/** The vendor cloud sandbox executors a bot may delegate its task to. */
export const DELEGATE_KINDS = ['claude-cloud', 'codex-cloud'] as const;

/** One of the vendor delegate kinds. */
export type DelegateKind = (typeof DELEGATE_KINDS)[number];

/** Whether a value names a vendor delegate kind. */
export function isDelegateKind(value: unknown): value is DelegateKind {
  return typeof value === 'string' && (DELEGATE_KINDS as readonly string[]).includes(value);
}

/** The local executor kind a delegated run reports when its definition declares none. */
export function delegateBaseKind(delegate: DelegateKind): string {
  return delegate === 'claude-cloud' ? 'cli-claude-code' : 'cli-codex';
}

/** The delegate kind a definition or runtime block carries, or null when it delegates nothing. */
export function delegateOf(definition: { delegate?: unknown; runtime?: unknown }): DelegateKind | null {
  if (isDelegateKind(definition.delegate)) return definition.delegate;
  const runtime = definition.runtime;
  return isPlainObject(runtime) && isDelegateKind(runtime.delegate) ? runtime.delegate : null;
}

/** The literal that sends nothing anywhere. */
export const LOCAL_ONLY = 'local-only';

/** The deep-loop runtime's own defaults: the research config, and the executor timeout. */
export const DEFAULT_BUDGET: Readonly<Budget> = Object.freeze({
  maxIterations: 10,
  maxDurationMinutes: 120,
  timeoutSeconds: 900,
});

/** The runtime block a definition gets when it declares none. */
/** Executor kinds that show nothing until they end, so `stall_minutes` cannot judge them. Pi and Vibe are judged by the steps they show, or by Pi's session file. */
export const STALL_UNJUDGED_KINDS: ReadonlySet<string> = new Set(['native']);

/** Kinds whose stdout log stays empty until they end, so `max_output_mib` would come too late. Pi prints its steps only while they are shown, and a repository can switch that off. */
const OUTPUT_UNCAPPED_KINDS: ReadonlySet<string> = new Set(['native', 'cli-pi']);

/** Kinds whose failed tools the stuck judge cannot read on stdout: two print none there, and Vibe reports them in a form it does not take for an error. */
const STUCK_UNJUDGED_KINDS: ReadonlySet<string> = new Set(['native', 'cli-pi', 'cli-mistral-vibe']);

export const DEFAULT_RUNTIME: Readonly<RuntimeBlock> = Object.freeze({ kind: 'native' });

/** Bot ids are label-safe: lowercase letters, digits and hyphens, no dots. */
export const BOT_ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/;

/** An alias takes the id grammar, so `@<alias>` parses under the same address rule as `@<id>`. */
export const ALIAS_PATTERN = BOT_ID_PATTERN;

/** The longest alias a definition may declare, so it fits a sidebar cell. */
export const ALIAS_MAX = 32;

/** The longest secret name a definition may declare, the bound the vault's index keys keep. */
export const SECRET_NAME_MAX = 64;

/**
 * The keys a runtime block may hold. Posture forwards exactly the three past `kind` to the
 * executor, so any other key would be dropped without a word and is refused instead.
 */
export const RUNTIME_KEYS = ['kind', 'model', 'reasoningEffort', 'serviceTier', 'delegate'] as const;

/** The folder under the checkout a bound spec folder must sit in. */
export const SPECS_DIR = 'specs';

/** The farthest a misspelt key may be from an allowed one and still be named as the likely meaning. */
const NEAR_KEY_DISTANCE = 2;

/** The unknown top-level keys of one file that get a near-key hint; the rest are named bare, so a file of many unknown keys parses as fast as before. */
const NEAR_KEY_HINTS_MAX = 3;

const QUEUE_NAME_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
const DOC_VERSION_PATTERN = /^\d+\.\d+\.\d+\.\d+$/;
const EVENT_TYPE_MAX_LENGTH = 128;
const EVENT_TYPE_PATTERN = /^[A-Za-z][A-Za-z0-9_.:-]*$/;
const EVENT_EQUALS_MAX_LENGTH = 256;
/**
 * A branch name git accepts and no command line can read as an option: no leading dash or slash,
 * no `..`, no trailing slash, dot or `.lock`.
 */
export const BRANCH_NAME_PATTERN = /^(?![-/.])(?!.*\.\.)(?!.*\/\/)(?!.*(?:\/|\.|\.lock)$)[A-Za-z0-9._/-]{1,200}$/;

const FRONTMATTER_KEYS = new Set([
  'id',
  'alias',
  'trigger',
  'routine',
  'runtime',
  'budget',
  'enabled',
  'memory',
  'cursor',
  'recovery',
  'metered',
  'locked_start',
  'gateway',
  'retry_timeout',
  'live_steps',
  'browser',
  'delivery',
  'isolation',
  'sandbox',
  'secrets',
  'secret_max_age',
  'apps',
  'skills',
  'precheck',
  'postcheck',
  'stall_minutes',
  'catch_up',
  'poll_catch_up',
  'stuck_repeats',
  'max_output_mib',
  'spec_folder',
  'spec_validate',
  'deliver',
  'base',
  'delegate',
  'executor',
  'egress',
  // The document edition sk-doc stamps on every authored asset, the template
  // included. It describes the file, not the bot, so it is checked and dropped.
  'version',
]);

const FRONTMATTER_KEY_LIST: readonly string[] = [...FRONTMATTER_KEYS];

const TRIGGER_KEYS: Record<TriggerKind, readonly string[]> = {
  cron: ['kind', 'expression'],
  queue: ['kind', 'name'],
  'git-hook': ['kind'],
  manual: ['kind'],
  event: ['kind', 'source', 'events', 'field'],
};

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)([\s\S]*)$/;

// ───────────────────────────────────────────────────────────────────
// 2. FIELD PREDICATES
// ───────────────────────────────────────────────────────────────────

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

function isTargetList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(nonEmptyString);
}

/** Whether a value names a trigger kind this hub knows. */
export function isTriggerKind(value: unknown): value is TriggerKind {
  return TRIGGER_KINDS.includes(value as TriggerKind);
}

/**
 * Validate an event start: a listed source, the event types it takes and at
 * most one field that must equal a value. An event start renders no schedule,
 * because the queue feeds it.
 */
function parseEventStart(raw: Record<string, unknown>): Result<Trigger> {
  if (typeof raw.source !== 'string' || !(EVENT_SOURCES as readonly string[]).includes(raw.source)) {
    return { ok: false, reason: 'routine-event-source-unknown', detail: `${String(raw.source)} is not one of ${EVENT_SOURCES.join(', ')}` };
  }
  const events = raw.events;
  if (
    !Array.isArray(events) ||
    events.length === 0 ||
    events.length > EVENT_TYPES_MAX ||
    !events.every((type: unknown) => typeof type === 'string' && type.length <= EVENT_TYPE_MAX_LENGTH && EVENT_TYPE_PATTERN.test(type))
  ) {
    return { ok: false, reason: 'trigger-events-invalid', detail: `expected 1 to ${EVENT_TYPES_MAX} event type names` };
  }
  let field: EventField | null = null;
  if (raw.field !== undefined && raw.field !== null) {
    if (!isPlainObject(raw.field)) return { ok: false, reason: 'trigger-field-invalid', detail: 'expected {path, equals}' };
    const unknown = Object.keys(raw.field).find((key) => key !== 'path' && key !== 'equals');
    if (unknown !== undefined) return { ok: false, reason: 'unknown-key', detail: `trigger.field.${unknown}` };
    const { path, equals } = raw.field;
    if (typeof path !== 'string' || !EVENT_FIELD_PATH_PATTERN.test(path)) {
      return { ok: false, reason: 'trigger-field-invalid', detail: 'path: expected one to eight dotted segments of letters, digits, underscores or hyphens' };
    }
    if (!nonEmptyString(equals) || equals.length > EVENT_EQUALS_MAX_LENGTH) {
      return { ok: false, reason: 'trigger-field-invalid', detail: `equals: expected a non-empty string of at most ${EVENT_EQUALS_MAX_LENGTH} characters` };
    }
    field = { path, equals };
  }
  return { ok: true, value: { kind: 'event', source: raw.source as EventSource, events: [...(events as string[])], field } };
}

/** Validate a trigger block against its kind's fields. */
export function parseTrigger(raw: unknown): Result<Trigger> {
  if (raw === undefined || raw === null) return { ok: false, reason: 'missing-trigger' };
  if (!isPlainObject(raw)) return { ok: false, reason: 'trigger-invalid', detail: 'expected an object' };
  if (!isTriggerKind(raw.kind)) {
    return { ok: false, reason: 'trigger-kind-invalid', detail: `expected one of ${TRIGGER_KINDS.join(', ')}` };
  }
  const allowed = TRIGGER_KEYS[raw.kind];
  const unknown = Object.keys(raw).find((key) => !allowed.includes(key));
  if (unknown !== undefined) return { ok: false, reason: 'unknown-key', detail: `trigger.${unknown}` };

  switch (raw.kind) {
    case 'cron':
      if (!nonEmptyString(raw.expression)) return { ok: false, reason: 'trigger-expression-missing' };
      return { ok: true, value: { kind: 'cron', expression: raw.expression.trim() } };
    case 'queue':
      if (typeof raw.name !== 'string' || !QUEUE_NAME_PATTERN.test(raw.name)) {
        return { ok: false, reason: 'trigger-name-invalid' };
      }
      return { ok: true, value: { kind: 'queue', name: raw.name } };
    case 'git-hook':
      return { ok: true, value: { kind: 'git-hook' } };
    case 'manual':
      return { ok: true, value: { kind: 'manual' } };
    case 'event':
      return parseEventStart(raw);
  }
}

/** The edit distance between two keys: insertions, deletions and substitutions. */
function editDistance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current.push(Math.min((previous[j] ?? 0) + 1, (current[j - 1] ?? 0) + 1, (previous[j - 1] ?? 0) + cost));
    }
    previous = current;
  }
  return previous[b.length] ?? 0;
}

/** The one allowed key nearest a misspelt one within the hint distance, or null when none is or two tie. */
function nearestKey(key: string, allowed: readonly string[]): string | null {
  // A length gap past the hint distance cannot close, so those candidates skip the quadratic distance.
  const ranked = allowed
    .filter((candidate) => Math.abs(candidate.length - key.length) <= NEAR_KEY_DISTANCE)
    .map((candidate) => ({ candidate, distance: editDistance(key, candidate) }))
    .filter((entry) => entry.distance <= NEAR_KEY_DISTANCE)
    .sort((a, b) => a.distance - b.distance);
  const [first, second] = ranked;
  if (first === undefined || (second !== undefined && second.distance === first.distance)) return null;
  return first.candidate;
}

function parseRuntime(raw: unknown): Result<RuntimeBlock> {
  if (raw === undefined) return { ok: true, value: { ...DEFAULT_RUNTIME } };
  if (!isPlainObject(raw) || (!nonEmptyString(raw.kind) && !('delegate' in raw))) {
    return { ok: false, reason: 'runtime-invalid', detail: 'expected an object with a kind' };
  }
  const unknown = Object.keys(raw).find((key) => !(RUNTIME_KEYS as readonly string[]).includes(key));
  if (unknown !== undefined) {
    const near = nearestKey(unknown, RUNTIME_KEYS);
    return { ok: false, reason: 'unknown-key', detail: near === null ? `runtime.${unknown}` : `runtime.${unknown}; did you mean ${near}?` };
  }
  const kind = nonEmptyString(raw.kind) ? raw.kind : isDelegateKind(raw.delegate) ? delegateBaseKind(raw.delegate) : 'native';
  return { ok: true, value: { ...raw, kind } };
}

function parseBudget(raw: unknown): Result<Budget> {
  if (raw === undefined) return { ok: true, value: { ...DEFAULT_BUDGET } };
  if (!isPlainObject(raw)) return { ok: false, reason: 'budget-invalid', detail: 'expected an object' };
  const budget = { ...DEFAULT_BUDGET } as Record<string, number>;
  for (const [key, value] of Object.entries(raw)) {
    // A spend cap is dollars, so it takes a fraction where the other limits are whole counts.
    if (key === 'maxCostUsd' || key === 'maxWindowCostUsd') {
      if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
        return { ok: false, reason: `budget.${key}-invalid`, detail: 'expected a positive number of US dollars' };
      }
      budget[key] = value;
      continue;
    }
    if (key === 'windowHours') {
      if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 720) {
        return { ok: false, reason: 'budget.windowHours-invalid', detail: 'expected a whole number of hours from 1 to 720' };
      }
      budget[key] = value;
      continue;
    }
    if (!(key in DEFAULT_BUDGET)) return { ok: false, reason: 'unknown-key', detail: `budget.${key}` };
    if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
      return { ok: false, reason: `budget.${key}-invalid`, detail: 'expected a positive integer' };
    }
    budget[key] = value;
  }
  if (budget.windowHours !== undefined && budget.maxWindowCostUsd === undefined) {
    return { ok: false, reason: 'budget.windowHours-without-window', detail: 'windowHours needs maxWindowCostUsd beside it' };
  }
  if (budget.maxWindowCostUsd !== undefined && budget.windowHours === undefined) budget.windowHours = 24;
  return { ok: true, value: budget as unknown as Budget };
}

function parseDelivery(raw: unknown): Result<Delivery> {
  if (raw === undefined) return { ok: true, value: { mode: 'targets', targets: [], onFailure: null } };
  if (raw === LOCAL_ONLY) return { ok: true, value: { mode: 'local-only' } };
  if (!isPlainObject(raw)) {
    return { ok: false, reason: 'delivery-invalid', detail: `expected ${LOCAL_ONLY} or an object` };
  }
  const unknown = Object.keys(raw).find(
    (key) => key !== 'targets' && key !== 'onFailure' && key !== 'escalateAfter' && key !== 'quietHours' && key !== 'repeatWindow',
  );
  if (unknown !== undefined) return { ok: false, reason: 'unknown-key', detail: `delivery.${unknown}` };
  const targets = raw.targets ?? [];
  if (!isTargetList(targets)) return { ok: false, reason: 'delivery.targets-invalid' };
  const onFailure = raw.onFailure ?? null;
  if (onFailure !== null && !isTargetList(onFailure)) return { ok: false, reason: 'delivery.onFailure-invalid' };
  const escalate = parseDeliveryDuration(raw.escalateAfter, 'delivery.escalateAfter-invalid');
  if (!escalate.ok) return escalate;
  const quiet = parseQuietHours(raw.quietHours);
  if (!quiet.ok) return quiet;
  if (raw.repeatWindow === null) return { ok: false, reason: 'delivery.repeatWindow-invalid' };
  const repeat = parseDeliveryDuration(raw.repeatWindow, 'delivery.repeatWindow-invalid');
  if (!repeat.ok) return repeat;
  return {
    ok: true,
    value: {
      mode: 'targets',
      targets: [...targets],
      onFailure: onFailure === null ? null : [...onFailure],
      // The keys are left out when the bot declares none, so an unchanged delivery parses as it always did.
      ...(escalate.value === null ? {} : { escalateAfterMs: escalate.value }),
      ...(quiet.value === null ? {} : { quietHours: quiet.value }),
      ...(repeat.value === null ? {} : { repeatWindowMs: repeat.value }),
    },
  };
}

/** Parse a delivery duration into milliseconds, with absent and null meaning off. */
function parseDeliveryDuration(raw: unknown, reason: string): Result<number | null> {
  if (raw === undefined || raw === null) return { ok: true, value: null };
  const match = typeof raw === 'string' ? ESCALATE_AFTER_PATTERN.exec(raw.trim()) : null;
  const minutes = match === null ? null : Number(match[1]) * (match[2] === 'h' ? 60 : 1);
  if (minutes === null || minutes < ESCALATE_AFTER_MINUTES_MIN || minutes > ESCALATE_AFTER_MINUTES_MAX) {
    return {
      ok: false,
      reason,
      detail: `expected minutes or hours such as 10m or 2h, from ${ESCALATE_AFTER_MINUTES_MIN}m to ${ESCALATE_AFTER_MINUTES_MAX / 60}h`,
    };
  }
  return { ok: true, value: minutes * 60_000 };
}

const CLOCK_MINUTES_PATTERN = /^([01][0-9]|2[0-3]):([0-5][0-9])$/;

/** Parse one daily quiet window and refuse a zone the host cannot resolve. */
function parseQuietHours(raw: unknown): Result<QuietHours | null> {
  if (raw === undefined) return { ok: true, value: null };
  if (!isPlainObject(raw)) return { ok: false, reason: 'delivery.quietHours-invalid', detail: 'expected an object with from and to' };
  const unknown = Object.keys(raw).find((key) => key !== 'from' && key !== 'to' && key !== 'timeZone');
  if (unknown !== undefined) return { ok: false, reason: 'delivery.quietHours-invalid', detail: `delivery.quietHours.${unknown}` };
  const from = typeof raw.from === 'string' ? raw.from.trim() : '';
  const to = typeof raw.to === 'string' ? raw.to.trim() : '';
  if (!CLOCK_MINUTES_PATTERN.test(from) || !CLOCK_MINUTES_PATTERN.test(to) || from === to) {
    return { ok: false, reason: 'delivery.quietHours-invalid', detail: 'expected different HH:MM values for from and to' };
  }
  let timeZone: string | undefined;
  if (raw.timeZone !== undefined) {
    if (!nonEmptyString(raw.timeZone)) return { ok: false, reason: 'delivery.timeZone-invalid', detail: 'expected an IANA time zone' };
    timeZone = raw.timeZone.trim();
    try {
      new Intl.DateTimeFormat('en-US', { timeZone }).format(new Date(0));
    } catch {
      return { ok: false, reason: 'delivery.timeZone-invalid', detail: `unknown IANA time zone ${timeZone}` };
    }
  }
  return { ok: true, value: { from, to, ...(timeZone === undefined ? {} : { timeZone }) } };
}

function optionalString(raw: Record<string, unknown>, key: string): Result<string | null> {
  if (!(key in raw) || raw[key] === null) return { ok: true, value: null };
  if (!nonEmptyString(raw[key])) return { ok: false, reason: `${key}-invalid`, detail: 'expected a non-empty string' };
  return { ok: true, value: (raw[key] as string).trim() };
}

/**
 * Parse a bot's own egress additions. Shape only here; the matcher compiles the entries the
 * same way the proxy does, so a malformed host is refused when the file is read.
 */
function parseBotEgress(raw: unknown): Result<BotEgress | null> {
  if (raw === undefined || raw === null) return { ok: true, value: null };
  if (!isPlainObject(raw)) return { ok: false, reason: 'egress-invalid', detail: 'expected an object with allow' };
  const unknown = Object.keys(raw).find((key) => key !== 'allow');
  if (unknown !== undefined) return { ok: false, reason: 'unknown-key', detail: `egress.${unknown}` };
  const allow = raw.allow ?? [];
  if (!Array.isArray(allow) || allow.some((entry) => !isValidEgressEntry(entry))) {
    return { ok: false, reason: 'egress-invalid', detail: 'egress.allow: expected a list of host names, optional :port and *. wildcard' };
  }
  return { ok: true, value: { allow: [...(allow as string[])] } };
}

/** The skill reference a bot that asks for the browser also receives. */
export const BROWSER_SKILL_REF = 'mcp-browser-use/mcp-agent-browser';

/**
 * Add the browser skill to the references of a bot that asks for the browser. It happens where the
 * definition is read, so every approval and every check of one pins the same files the run reads.
 */
function withBrowserSkill(references: string[], browser: boolean): string[] {
  return browser && !references.includes(BROWSER_SKILL_REF) ? [...references, BROWSER_SKILL_REF] : references;
}

/**
 * Parse the optional browser switch. Only an absent key reads as off. A null is refused like
 * every other boolean key refuses it, because a half-filled switch would otherwise go unnoticed.
 */
function parseBrowser(raw: unknown): Result<boolean> {
  if (raw === undefined) return { ok: true, value: false };
  if (typeof raw !== 'boolean') return { ok: false, reason: 'browser-invalid', detail: 'expected true or false' };
  return { ok: true, value: raw };
}

/**
 * Parse the declared server list. A name is matched exactly later, so an entry is never
 * trimmed: a blank name passes here and fails the name check instead.
 */
function parseApps(raw: unknown): Result<string[] | null> {
  if (raw === undefined || raw === null) return { ok: true, value: null };
  let detail: string | null = null;
  if (!Array.isArray(raw)) {
    detail = 'apps: expected a list of server names';
  } else {
    const bad = raw.findIndex((entry: unknown) => typeof entry !== 'string' || entry === '');
    if (bad !== -1) detail = `apps: entry ${bad} is not a non-empty string`;
  }
  if (detail !== null) return { ok: false, reason: 'apps-invalid', detail };
  return { ok: true, value: [...(raw as string[])] };
}

// ───────────────────────────────────────────────────────────────────
// 3. PARSE
// ───────────────────────────────────────────────────────────────────

/** One defect a definition carries, named by its reason. */
export type Refusal = { ok: false; reason: string; detail?: string };

/** What the collecting parse finds: every refusal in file order, and the definition when there is none. */
export interface DefinitionCheck {
  definition: BotDefinition | null;
  refusals: Refusal[];
}

/**
 * Parse BOT.md text into a definition with its defaults filled.
 *
 * The runtime takes the first refusal of the same check list the collecting
 * parse runs, so the two can never name a different first defect.
 *
 * @param text - The whole file.
 * @returns The definition, or a refusal such as `missing-id`, `missing-trigger`, `routine-trigger-conflict`, `skills-name-invalid`, `skills-ref-invalid`, `skills-ref-outside`, `skills-duplicate`, `cursor-invalid`, `cursor-needs-cron`, `browser-invalid`, `browser-needs-sites` or `empty-body`, or one the routine block names itself.
 */
export function parseDefinition(text: string): Result<BotDefinition> {
  const checked = collectDefinition(text);
  const [first] = checked.refusals;
  if (first !== undefined) return first;
  return { ok: true, value: checked.definition as BotDefinition };
}

/**
 * Run every check on BOT.md text and keep going past a defect, so an author sees
 * every refusal of one file in one run. Only a file whose frontmatter does not
 * read as a mapping stops at once, because no key can be checked then. A check
 * that needs an earlier field skips when that field was refused, so one defect
 * is never reported twice under two names.
 *
 * @param text - The whole file.
 * @returns Every refusal in the order the runtime meets them, and the definition when the list is empty.
 */
export function collectDefinition(text: string): DefinitionCheck {
  const match = FRONTMATTER.exec(text);
  if (!match) return { definition: null, refusals: [{ ok: false, reason: 'missing-frontmatter' }] };

  let raw: unknown;
  try {
    raw = parseYaml(match[1] ?? '');
  } catch {
    return { definition: null, refusals: [{ ok: false, reason: 'frontmatter-invalid', detail: 'not valid YAML' }] };
  }
  if (!isPlainObject(raw)) return { definition: null, refusals: [{ ok: false, reason: 'frontmatter-invalid', detail: 'expected a mapping' }] };

  const refusals: Refusal[] = [];
  const refuse = (reason: string, detail?: string): void => {
    refusals.push(detail === undefined ? { ok: false, reason } : { ok: false, reason, detail });
  };
  // A refused result is kept and its value read as absent, so the checks after it still run.
  const take = <T>(result: Result<T>): T | null => {
    if (result.ok) return result.value;
    refusals.push(result);
    return null;
  };

  let hinted = 0;
  for (const key of Object.keys(raw)) {
    if (FRONTMATTER_KEYS.has(key)) continue;
    const near = hinted < NEAR_KEY_HINTS_MAX ? nearestKey(key, FRONTMATTER_KEY_LIST) : null;
    hinted += 1;
    refuse('unknown-key', near === null ? key : `${key}; did you mean ${near}?`);
  }

  if (raw.id === undefined || raw.id === null || raw.id === '') refuse('missing-id');
  else if (typeof raw.id !== 'string' || !BOT_ID_PATTERN.test(raw.id)) refuse('id-invalid');

  let alias: string | null = null;
  if (raw.alias !== undefined && raw.alias !== null) {
    if (typeof raw.alias !== 'string' || raw.alias.length > ALIAS_MAX || !ALIAS_PATTERN.test(raw.alias)) {
      refuse('alias-invalid', `expected lowercase letters, digits and hyphens, starting with a letter or digit, at most ${ALIAS_MAX} characters`);
    } else {
      alias = raw.alias;
    }
  }

  // One source decides when a bot runs: a routine renders its own trigger, so the two keys never meet.
  let routine: Routine | null = null;
  let trigger: Trigger | null = null;
  if (raw.routine !== undefined && raw.trigger !== undefined) {
    refuse('routine-trigger-conflict', 'a routine renders its own trigger, so remove the trigger key');
  } else if (raw.routine !== undefined) {
    routine = take(parseRoutine(raw.routine, parseTrigger));
    if (routine !== null) trigger = renderTrigger(routine);
  } else {
    trigger = take(parseTrigger(raw.trigger));
  }

  const body = (match[2] ?? '').trim();
  if (body === '') refuse('empty-body');

  let runtime = take(parseRuntime(raw.runtime));
  let executorDelegate: unknown = undefined;
  if (raw.executor !== undefined) {
    if (!isPlainObject(raw.executor)) {
      refuse('executor-invalid', 'expected an object with delegate');
    } else {
      for (const key of Object.keys(raw.executor)) {
        if (key !== 'delegate') refuse('unknown-key', `executor.${key}`);
      }
      if (raw.executor.delegate === undefined || raw.executor.delegate === null) {
        refuse('executor-invalid', 'expected a delegate');
      } else {
        executorDelegate = raw.executor.delegate;
      }
    }
  }
  let delegate: DelegateKind | null = null;
  let delegateInvalid = false;
  for (const value of [raw.delegate, executorDelegate, isPlainObject(raw.runtime) ? raw.runtime.delegate : undefined]) {
    if (value === undefined || value === null) continue;
    if (!isDelegateKind(value)) {
      if (!delegateInvalid) refuse('delegate-invalid', `expected one of ${DELEGATE_KINDS.join(', ')}`);
      delegateInvalid = true;
      continue;
    }
    if (delegate === null) delegate = value;
    else if (delegate !== value && !delegateInvalid) {
      refuse('delegate-invalid', `delegate declarations disagree: ${delegate} and ${value}`);
      delegateInvalid = true;
    }
  }
  if (delegate !== null) {
    if (raw.gateway === true) {
      refuse('delegate-gateway-conflict', 'a delegated run uses the vendor sandbox instead of the credential gateway');
    }
    if (raw.metered === true) {
      refuse('delegate-metered-conflict', 'a delegated run uses the vendor login, so metered billing cannot be declared');
    }
  }
  if (delegate !== null && runtime !== null) {
    if (raw.runtime === undefined) runtime = { kind: delegateBaseKind(delegate) };
    runtime = { ...runtime, kind: raw.runtime === undefined ? delegateBaseKind(delegate) : runtime.kind, delegate };
  }
  const budget = take(parseBudget(raw.budget));
  const delivery = take(parseDelivery(raw.delivery));
  // does: tell sends nothing, and a delivery key beside it would name a second policy.
  const resolvedDelivery = routine !== null && delivery !== null ? take(routineDelivery(routine, delivery, raw.delivery !== undefined)) : delivery;

  if (raw.version !== undefined && !(typeof raw.version === 'string' && DOC_VERSION_PATTERN.test(raw.version))) {
    refuse('version-invalid', 'expected X.Y.Z.W');
  }
  for (const key of ['enabled', 'memory', 'recovery', 'metered', 'gateway', 'retry_timeout', 'live_steps', 'cursor', 'spec_validate', 'locked_start']) {
    if (raw[key] !== undefined && typeof raw[key] !== 'boolean') refuse(`${key}-invalid`, 'expected true or false');
  }
  // The gateway fronts the API-key path of two executors, so routing is a metered choice for one of them.
  if (raw.gateway === true && raw.metered !== true) refuse('gateway-needs-metered', 'a gateway run bills an API key, so set metered: true beside gateway: true');
  if (raw.gateway === true && runtime !== null && !GATEWAY_KINDS.includes(runtime.kind)) {
    refuse('gateway-kind-unsupported', `the gateway fronts ${GATEWAY_KINDS.join(' and ')} only, not ${runtime.kind}`);
  }
  // Only the gateway counts spend while a run works, so a cap on a bot that bypasses it would never stop anything.
  if (budget?.maxCostUsd !== undefined && raw.gateway !== true) {
    refuse('max-cost-needs-gateway', 'budget.maxCostUsd is counted by the credential gateway, so set gateway: true to declare it');
  }
  // A cursor marks where the last poll stopped, and only a cron fire comes back to read it.
  if (raw.cursor === true && trigger !== null && trigger.kind !== 'cron') {
    refuse('cursor-needs-cron', 'a cursor is handed only to a bot whose trigger is a cron start');
  }
  if (raw.isolation !== undefined && !ISOLATION_VALUES.includes(raw.isolation as Isolation)) {
    refuse('isolation-invalid', `expected one of ${ISOLATION_VALUES.join(', ')}`);
  }

  const strings: Record<string, string | null> = {};
  for (const key of ['sandbox', 'secrets', 'precheck', 'postcheck', 'spec_folder']) {
    strings[key] = take(optionalString(raw, key));
  }

  // The child is told to treat this path as its spec folder answer, so it must stay a plain path inside the checkout.
  if (typeof strings.spec_folder === 'string') {
    const unsafe = specFolderDefect(strings.spec_folder);
    if (unsafe !== null) refuse('spec_folder-invalid', unsafe);
  }
  // The validator checks the bound folder, so a bot that binds none has nothing to validate.
  if (raw.spec_validate === true && typeof strings.spec_folder !== 'string') {
    refuse('spec_validate-needs-spec_folder', 'spec_validate checks the bound spec folder, so it needs spec_folder');
  }

  // The name becomes a file name, a keychain account and an environment key, so only the bot id grammar is safe for all three.
  if (typeof strings.secrets === 'string' && (!BOT_ID_PATTERN.test(strings.secrets) || strings.secrets.length > SECRET_NAME_MAX)) {
    refuse('secret-name-invalid', 'expected lowercase letters, digits and hyphens, starting with a letter or digit, at most 64 characters');
  }
  // A routed child holds a run token in place of every provider key, so handing it the very key the
  // gateway fronts, under a secret name, would let it call the provider past the cap.
  if (raw.gateway === true && typeof strings.secrets === 'string' && Object.values(GATEWAY_KEY_SECRETS).includes(strings.secrets)) {
    refuse('gateway-secret-conflict', `${strings.secrets} is the key the gateway fronts, so a gateway bot cannot also hold it as its secret`);
  }

  const apps = take(parseApps(raw.apps));
  const refusalsBeforeEgress = refusals.length;
  const egress = take(parseBotEgress(raw.egress));
  const egressParsed = refusals.length === refusalsBeforeEgress;
  const browser = take(parseBrowser(raw.browser));
  // The browser reaches only the sites the bot lists so asking for it with no sites would open nothing.
  // A refused egress list already names that defect so the sites check skips it instead of naming it twice.
  if (browser === true && egressParsed && (egress === null || egress.allow.length === 0)) {
    refuse('browser-needs-sites', 'browser: true needs egress.allow with at least one site');
  }

  const stall = raw.stall_minutes;
  if (stall !== undefined && stall !== null && (typeof stall !== 'number' || !Number.isInteger(stall) || stall <= 0)) {
    refuse('stall_minutes-invalid', 'expected a positive integer');
  } else if (typeof stall === 'number' && runtime !== null && STALL_UNJUDGED_KINDS.has(runtime.kind)) {
    // The watchdog judges a child by what it writes while it works, so a working run of such a kind would read as stalled.
    refuse('stall_minutes-unsupported', `${runtime.kind} writes nothing until it ends, so a stall cannot be told from work`);
  }

  const catchUp = take(parseCatchUp(raw.catch_up));
  // Only a cron fire has a slot to be late for.
  if (catchUp !== null && catchUp !== 'run' && trigger !== null && trigger.kind !== 'cron') {
    refuse('catch_up-needs-cron', 'a fire is late only against a cron slot, so the key is read only for a bot whose trigger is a cron start');
  }

  const pollCatchUp = take(parsePollCatchUp(raw.poll_catch_up));
  // Only a bot whose cron start beside its clickup event start polls, so the key is read only for one.
  if (
    pollCatchUp !== null &&
    (trigger === null || trigger.kind !== 'event' || trigger.source !== 'clickup' || cronExpressions(routine, trigger).length === 0)
  ) {
    refuse('poll_catch_up-needs-poll', 'poll_catch_up belongs to a bot whose cron start beside its clickup event start polls the intake');
  }

  const stuck = raw.stuck_repeats;
  if (stuck !== undefined && stuck !== null && (typeof stuck !== 'number' || !Number.isInteger(stuck) || stuck < STUCK_REPEATS_MIN || stuck > STUCK_REPEATS_MAX)) {
    refuse('stuck_repeats-invalid', `expected a whole number from ${STUCK_REPEATS_MIN} to ${STUCK_REPEATS_MAX}`);
  } else if (typeof stuck === 'number' && runtime !== null && STUCK_UNJUDGED_KINDS.has(runtime.kind)) {
    refuse('stuck_repeats-unsupported', `${runtime.kind} does not report a failed tool on stdout in a form the runner reads as an error, so a repeated error cannot be seen`);
  }

  const ceiling = raw.max_output_mib;
  if (ceiling !== undefined && ceiling !== null && (typeof ceiling !== 'number' || !Number.isInteger(ceiling) || ceiling < MAX_OUTPUT_MIB_MIN || ceiling > MAX_OUTPUT_MIB_MAX)) {
    refuse('max_output_mib-invalid', `expected a whole number of MiB from ${MAX_OUTPUT_MIB_MIN} to ${MAX_OUTPUT_MIB_MAX}`);
  } else if (typeof ceiling === 'number' && runtime !== null && OUTPUT_UNCAPPED_KINDS.has(runtime.kind)) {
    refuse('max_output_mib-unsupported', `${runtime.kind} writes nothing to stdout until it ends, so its output cannot be capped while it runs`);
  }

  const secretMaxAge = take(parseSecretMaxAge(raw.secret_max_age));

  // The list is shape only here: whether a name resolves is the runner's and the checker's to say.
  const skills = take(parseSkillEntries(raw.skills));

  const pullRequest = take(parsePullRequestDelivery(raw));

  if (refusals.length > 0) return { definition: null, refusals };
  // Every field above parsed, so none of these is null; the casts only tell the compiler so.
  return {
    refusals,
    definition: {
      id: raw.id as string,
      alias,
      trigger: trigger as Trigger,
      routine,
      runtime: runtime as RuntimeBlock,
      budget: budget as Budget,
      enabled: raw.enabled === undefined ? true : (raw.enabled as boolean),
      memory: (raw.memory as boolean | undefined) ?? true,
      cursor: raw.cursor === true,
      recovery: raw.recovery === true,
      metered: raw.metered === true,
      lockedStart: raw.locked_start !== false,
      gateway: raw.gateway === true,
      retryTimeout: raw.retry_timeout === true,
      liveSteps: raw.live_steps !== false,
      skills: (skills as SkillEntries).names,
      skillReferences: withBrowserSkill((skills as SkillEntries).references, browser === true),
      delivery: resolvedDelivery as Delivery,
      posture: {
        isolation: (raw.isolation as Isolation | undefined) ?? null,
        sandbox: strings.sandbox ?? null,
        secrets: strings.secrets ?? null,
        apps,
      },
      precheck: strings.precheck ?? null,
      postcheck: strings.postcheck ?? null,
      stallMinutes: typeof stall === 'number' ? stall : null,
      catchUp: catchUp ?? 'run',
      pollCatchUp,
      stuckRepeats: typeof stuck === 'number' ? stuck : null,
      maxOutputMib: typeof ceiling === 'number' ? ceiling : null,
      secretMaxAgeDays: secretMaxAge,
      specFolder: strings.spec_folder ?? null,
      specValidate: raw.spec_validate === true,
      ...(pullRequest !== null ? { pullRequest } : {}),
      ...(delegate !== null ? { delegate } : {}),
      ...(delegate !== null && raw.executor !== undefined ? { executor: { delegate } } : {}),
      ...(browser === true ? { browser: true as const } : {}),
      ...(egress !== null ? { egress } : {}),
      ...(raw.runtime === undefined && delegate === null ? { runtimeUndeclared: true as const } : {}),
      body,
    },
  };
}

// The age check is opt-in, so the key is off unless it is set: absent, null and false all mean no note.
function parseSecretMaxAge(value: unknown): Result<number | null> {
  if (value === undefined || value === null || value === false) return { ok: true, value: null };
  if (value === true) return { ok: true, value: SECRET_MAX_AGE_DEFAULT_DAYS };
  if (typeof value === 'number' && Number.isInteger(value) && value >= SECRET_MAX_AGE_MIN && value <= SECRET_MAX_AGE_MAX) {
    return { ok: true, value };
  }
  return {
    ok: false,
    reason: 'secret_max_age-invalid',
    detail: `expected true, false or a whole number of days from ${SECRET_MAX_AGE_MIN} to ${SECRET_MAX_AGE_MAX}`,
  };
}

// A stale fire is a choice of the bot's, so the key is off unless it is set: absent and `run` both run every fire.
function parseCatchUp(value: unknown): Result<CatchUp> {
  if (value === undefined || value === null || value === 'run') return { ok: true, value: 'run' };
  if (value === 'skip') return { ok: true, value: 'skip' };
  if (typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= CATCH_UP_MINUTES_MAX) return { ok: true, value };
  return { ok: false, reason: 'catch_up-invalid', detail: `expected run, skip or a whole number of minutes from 1 to ${CATCH_UP_MINUTES_MAX}` };
}

// The catch-up limits are a choice of the bot's, so the key is off unless it is set: absent and null both mean no limits.
function parsePollCatchUp(value: unknown): Result<PollCatchUp | null> {
  if (value === undefined || value === null) return { ok: true, value: null };
  if (!isPlainObject(value)) {
    return { ok: false, reason: 'poll_catch_up-invalid', detail: 'expected an object with max_age_days and max_tasks' };
  }
  const unknown = Object.keys(value).find((key) => key !== 'max_age_days' && key !== 'max_tasks');
  if (unknown !== undefined) return { ok: false, reason: 'poll_catch_up-invalid', detail: `poll_catch_up.${unknown}` };
  const age = value.max_age_days;
  if (typeof age !== 'number' || !Number.isInteger(age) || age < POLL_CATCH_UP_AGE_MIN || age > POLL_CATCH_UP_AGE_MAX) {
    return {
      ok: false,
      reason: 'poll_catch_up-invalid',
      detail: `max_age_days: expected a whole number of days from ${POLL_CATCH_UP_AGE_MIN} to ${POLL_CATCH_UP_AGE_MAX}`,
    };
  }
  const tasks = value.max_tasks;
  if (typeof tasks !== 'number' || !Number.isInteger(tasks) || tasks < POLL_CATCH_UP_TASKS_MIN || tasks > POLL_CATCH_UP_TASKS_MAX) {
    return {
      ok: false,
      reason: 'poll_catch_up-invalid',
      detail: `max_tasks: expected a whole number from ${POLL_CATCH_UP_TASKS_MIN} to ${POLL_CATCH_UP_TASKS_MAX}`,
    };
  }
  return { ok: true, value: { maxAgeDays: age, maxTasks: tasks } };
}

// A pull request is pushed from the run's own branch, which only a worktree run has: a shared run's
// branch is whatever the operator's checkout is on. The base is named, never guessed, because it
// is the branch a person merges the work into.
function parsePullRequestDelivery(raw: Record<string, unknown>): Result<PullRequestDelivery | null> {
  if (raw.deliver === undefined || raw.deliver === null) {
    if (raw.base !== undefined && raw.base !== null) {
      return { ok: false, reason: 'base-needs-deliver', detail: `base names the branch a pull request targets, so it needs deliver: ${DELIVER_PULL_REQUEST}` };
    }
    return { ok: true, value: null };
  }
  if (raw.deliver !== DELIVER_PULL_REQUEST) return { ok: false, reason: 'deliver-invalid', detail: `expected ${DELIVER_PULL_REQUEST}` };
  if (raw.base === undefined || raw.base === null) {
    return { ok: false, reason: 'base-missing', detail: 'name the branch the pull request targets, such as base: main' };
  }
  if (typeof raw.base !== 'string' || !BRANCH_NAME_PATTERN.test(raw.base)) {
    return { ok: false, reason: 'base-invalid', detail: 'expected a branch name: letters, digits, dot, slash, dash and underscore' };
  }
  if (raw.isolation === 'shared') {
    return { ok: false, reason: 'deliver-needs-worktree', detail: 'a pull request is pushed from the run\'s own branch, so declare isolation: worktree' };
  }
  return { ok: true, value: { base: raw.base } };
}

/** Why a spec_folder value is not a plain checkout-relative path, or null when it is one. */
function specFolderDefect(value: string): string | null {
  // Bidi overrides and isolates can hide what the path says, and the line and paragraph separators can end the prompt line it sits on.
  if (/[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]/.test(value)) return 'holds a control character';
  if (isAbsolute(value) || posix.isAbsolute(value) || win32.isAbsolute(value)) return 'expected a path relative to the checkout, not an absolute one';
  if (value.split(/[\\/]/).includes('..')) return 'holds a .. segment';
  return null;
}

/**
 * Check that a bound spec folder is a folder under the checkout's specs/ holding a spec.md, the
 * way the child reads it: relative to the checkout. Parsing already refused an unsafe path. The
 * path is checked twice, as written and with links resolved, so a link inside specs/ that leads
 * out of the checkout is refused. The comparison is case-sensitive even on a case-insensitive disk.
 *
 * @returns Nothing on success, or `spec-folder-missing` naming the value and what is wrong.
 */
export function checkSpecFolder(checkoutRoot: string, specFolder: string): Result<null> {
  const specsRoot = resolve(checkoutRoot, SPECS_DIR);
  const folder = resolve(checkoutRoot, specFolder);
  if (!folder.startsWith(specsRoot + sep)) {
    return { ok: false, reason: 'spec-folder-missing', detail: `${specFolder} is not under ${SPECS_DIR}/` };
  }
  try {
    const real = realpathSync(folder);
    if (!real.startsWith(realpathSync(specsRoot) + sep)) {
      return { ok: false, reason: 'spec-folder-missing', detail: `${specFolder} leads outside ${SPECS_DIR}/ through a link` };
    }
    if (statSync(join(real, 'spec.md')).isFile()) return { ok: true, value: null };
  } catch {
    // A missing or unreadable spec.md is the same defect for the run: the folder answers nothing.
  }
  return { ok: false, reason: 'spec-folder-missing', detail: `${specFolder} holds no spec.md` };
}

/** Where a bot's definition lives: one `BOT.md` per bot in the bots folder of the checkout. */
export function definitionPath(checkoutRoot: string, botId: string): string {
  return join(checkoutRoot, botsFolder(checkoutRoot), botId, 'BOT.md');
}

/**
 * Read and parse one BOT.md file.
 *
 * @returns The definition, or a refusal; a missing file is definition-missing and other read failures are definition-unreadable.
 */
export function readDefinition(path: string): Result<BotDefinition> {
  const text = readDefinitionText(path);
  return text.ok ? parseDefinition(text.value) : text;
}

/**
 * Read one BOT.md file and collect every refusal it carries, for an author's check.
 *
 * @returns The collecting parse of the file, or the one read refusal `readDefinition` names.
 */
export function readDefinitionCollecting(path: string): DefinitionCheck {
  const text = readDefinitionText(path);
  return text.ok ? collectDefinition(text.value) : { definition: null, refusals: [text] };
}

function readDefinitionText(path: string): Result<string> {
  try {
    return { ok: true, value: readFileSync(path, 'utf8') };
  } catch (error: unknown) {
    const code = (error as NodeJS.ErrnoException | null)?.code;
    return {
      ok: false,
      reason: code === 'ENOENT' ? 'definition-missing' : 'definition-unreadable',
      detail: code ?? 'unknown error',
    } satisfies Refusal;
  }
}

// ───────────────────────────────────────────────────────────────────
// 4. AGENTS.MD
// ───────────────────────────────────────────────────────────────────

/** The most bytes a bot's AGENTS.md may hold, so the personality never crowds out a chat's history. */
export const AGENTS_MD_MAX_BYTES = 8_192;

/** The file name of a bot's personality and standing rules, beside its BOT.md. */
export const AGENTS_FILE = 'AGENTS.md';

/** A bot's AGENTS.md as read for a prompt: its path relative to the checkout and its trimmed text. */
export interface AgentsFile {
  path: string;
  text: string;
}

/**
 * Read a bot's optional AGENTS.md. Only a regular file counts, so the text
 * never comes from a link to somewhere outside the bot's folder. A missing
 * file and a file of only white space both read as none, so a bot without one
 * gets the prompt it always did. Nothing here writes the file.
 *
 * @returns The file, null when there is none, or `agents-md-too-large` or `agents-md-unreadable`.
 */
export function readAgentsFile(checkoutRoot: string, botId: string): Result<AgentsFile | null> {
  const relative = `${botsFolder(checkoutRoot)}/${botId}/${AGENTS_FILE}`;
  const path = join(checkoutRoot, relative);
  let bytes: Buffer;
  try {
    if (!lstatSync(path).isFile()) return { ok: false, reason: 'agents-md-unreadable', detail: `${relative} is not a regular file` };
    bytes = readFileSync(path);
  } catch (error: unknown) {
    const code = (error as NodeJS.ErrnoException | null)?.code;
    if (code === 'ENOENT') return { ok: true, value: null };
    return { ok: false, reason: 'agents-md-unreadable', detail: `${relative}: ${code ?? 'unknown error'}` };
  }
  if (bytes.length > AGENTS_MD_MAX_BYTES) {
    return { ok: false, reason: 'agents-md-too-large', detail: `${relative} holds ${bytes.length} bytes, over ${AGENTS_MD_MAX_BYTES}` };
  }
  const text = bytes.toString('utf8').trim();
  return { ok: true, value: text === '' ? null : { path: relative, text } };
}

// ───────────────────────────────────────────────────────────────────
// 5. ISOLATION
// ───────────────────────────────────────────────────────────────────

/**
 * Resolve the isolation a run uses: the definition's field, then the
 * repository default, else a refusal. Nothing picks a posture by itself,
 * because an unattended run has nobody to ask.
 *
 * @returns `worktree` or `shared`, or the refusal `isolation-undeclared`.
 */
export function resolveIsolation(
  definition: Pick<BotDefinition, 'posture'>,
  config: Pick<RepoConfig, 'defaultIsolation'>,
): Result<Isolation> {
  const isolation = definition.posture.isolation ?? config.defaultIsolation;
  if (isolation === null) return { ok: false, reason: 'isolation-undeclared' };
  return { ok: true, value: isolation };
}

// ───────────────────────────────────────────────────────────────────
// 6. EXECUTOR BOUNDS
// ───────────────────────────────────────────────────────────────────

/**
 * Check a parsed definition against the deep-loop executor's own bounds: a
 * known executor kind and a timeout the executor accepts. Parsing stays
 * shape-only so a runner can still read a file the executor would refuse.
 * The bounds are read from the deep-loop schema, never restated, so the
 * checker and the dispatcher cannot disagree.
 *
 * @returns Nothing on success, or `runtime-kind-unknown` or `budget.timeoutSeconds-out-of-bounds`.
 */
export function checkExecutorBounds(definition: Pick<BotDefinition, 'runtime' | 'budget'>): Result<null> {
  if (!(EXECUTOR_KINDS as readonly string[]).includes(definition.runtime.kind)) {
    return {
      ok: false,
      reason: 'runtime-kind-unknown',
      detail: `${definition.runtime.kind} is not one of ${EXECUTOR_KINDS.join(', ')}`,
    };
  }
  const timeout = executorConfigSchema.shape.timeoutSeconds.safeParse(definition.budget.timeoutSeconds);
  if (!timeout.success) {
    return {
      ok: false,
      reason: 'budget.timeoutSeconds-out-of-bounds',
      detail: timeout.error.issues.map((issue) => issue.message).join('; '),
    };
  }
  return { ok: true, value: null };
}

/**
 * Whether a capped bot's model can be counted against its cap. A spend cap needs a priced
 * model, so a capped bot whose pinned model has no price, or that pins none, is refused here in
 * the same words the run is refused in, `cost-capped` with `unpriced:<model>`. A bot with no
 * cap passes whatever its model.
 *
 * @returns Nothing when the cap can be counted, or `cost-capped` naming the unpriced model.
 */
export function checkCostCap(definition: Pick<BotDefinition, 'runtime' | 'budget'>): Result<null> {
  if (definition.budget.maxCostUsd === undefined) return { ok: true, value: null };
  const model = typeof definition.runtime.model === 'string' ? definition.runtime.model : null;
  const unpriced = unpricedSource(model);
  return unpriced === null ? { ok: true, value: null } : { ok: false, reason: COST_CAPPED, detail: unpriced };
}

// ───────────────────────────────────────────────────────────────────
// 7. BROWSER HOST CHECK
// ───────────────────────────────────────────────────────────────────

/**
 * Check a definition that asks for the browser against the repository switch and the host
 * platform. The check is pure so a run and the host setup row refuse in the same words.
 * A bot that asks for no browser passes on any host under any config.
 *
 * @param definition - The parsed definition, of which only the browser field is read.
 * @param config - The repository config, of which only the egress switch is read.
 * @param platform - The host platform value, defaulting to the running one.
 * @returns Nothing when the bot asks for no browser or both hold, else `browser-needs-egress` or `browser-needs-linux`.
 */
export function checkBrowser(
  definition: Pick<BotDefinition, 'browser'>,
  config: Pick<RepoConfig, 'egress'>,
  platform: string = process.platform,
): Result<null> {
  if (definition.browser !== true) return { ok: true, value: null };
  // Egress comes first because the proxy is the only way out and no closed browser exists without it on any platform.
  if (config.egress?.enforce !== true) {
    return { ok: false, reason: 'browser-needs-egress', detail: 'egress.enforce is off in bots/config.json' };
  }
  if (platform !== 'linux') {
    return { ok: false, reason: 'browser-needs-linux', detail: `the host is ${platform} and the browser runs only on Linux` };
  }
  return { ok: true, value: null };
}
