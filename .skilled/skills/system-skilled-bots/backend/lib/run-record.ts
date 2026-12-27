// ───────────────────────────────────────────────────────────────────
// MODULE: Run Record
// ───────────────────────────────────────────────────────────────────
//
// One record per run is the join every later surface reads: the queue
// links a request to its run through it, delivery appends to it, and the
// status index is built from it. The record lives under the user-level
// state root, never inside the run folder, so losing a run folder to a
// re-pin or a reinstall never loses the record. Its strings reuse the
// existing stop, failure and delivery vocabularies; the one value it adds
// is `awaiting-decision`, a terminal exit for a run that parked a question.

import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

import { writeStateAtomic } from '../../../system-deep-loop/runtime/lib/deep-loop/atomic-state.js';
import { ALL_ACTION_KINDS } from './action-kind.js';
import { isInjectionWarningList } from './injection-scan.js';
import { IDENTITY_PATTERN } from './repo-config.js';
import { WORK_COMMIT_PATTERN } from './request-record.js';
import { ensureIdentityState, isSafeSegment, recordFile, writeGenerationStamp } from './state-root.js';

import type { ActionKind } from './action-kind.js';
import type { Budget } from './definition.js';
import type { EgressRefusal } from './egress.js';
import type { InjectionWarning } from './injection-scan.js';
import type { Isolation, Result } from './repo-config.js';

// ───────────────────────────────────────────────────────────────────
// 1. VOCABULARIES
// ───────────────────────────────────────────────────────────────────

const requireCjs = createRequire(import.meta.url);

const lifecycleTaxonomy = requireCjs('../../../system-deep-loop/runtime/lib/deep-loop/lifecycle-taxonomy.cjs') as {
  STOP_REASONS: Record<string, string>;
};

/** The exit of a run that parked a question for the operator. Terminal. */
export const AWAITING_DECISION = 'awaiting-decision';

/**
 * The exit of a run whose one result event could not be recorded. A run that
 * parked before that failure leaves its item open, and the item still holds
 * the bot, so this failed exit may keep naming the item.
 */
export const RESULT_EVENT_UNRECORDED = 'result-event-unrecorded';

/**
 * The exit of a run whose executor reported a provider outage, a rate limit, an
 * empty quota or a lost login. The audited runner names the marker it matched,
 * and the run keeps it as its detail. Such a run is the provider's, not the
 * bot's, so it waits in the queue and stays out of the failure streak.
 */
export const PROVIDER_UNAVAILABLE = 'provider-unavailable';

/** The exit of a run that claimed success and whose bot's own postcheck exited non-zero. */
export const POSTCHECK_FAILED = 'postcheck-failed';

/**
 * The exit of a run that finished cleanly but whose final answer could not be read: Codex printed
 * events, and neither the answer file it writes nor its last message held one. The answer may have
 * been a question, so such a run never reads as completed.
 */
export const ANSWER_UNREADABLE = 'answer-unreadable';

/** The format of a stdout log whose child printed its steps instead of its kind's own output. */
export type RunOutputFormat = 'codex-json' | 'vibe-stream' | 'pi-json';
const OUTPUT_FORMATS: ReadonlySet<unknown> = new Set<RunOutputFormat>(['codex-json', 'vibe-stream', 'pi-json']);

/** The exit of a run an operator ended with `bots stop`. */
export const STOPPED_BY_OPERATOR = 'stopped-by-operator';

/** The exit of a run whose child wrote nothing for the bot's stall bound. */
export const STALLED = 'stalled';

/** The exit of a run whose child reported the same tool error as many times in a row as its bot's `stuck_repeats` allows. */
export const STUCK_REPEATING_ERROR = 'stuck-repeating-error';

/**
 * The exit of a run whose stdout log reached the ceiling its bot set with `max_output_mib`. The
 * bot chose that limit, so the run counts in the failure streak as a spent budget does: a bot that
 * keeps hitting it is its author's to fix. No answer is decoded from a stream cut at the ceiling.
 */
export const OUTPUT_CAPPED = 'output-capped';

/**
 * The exit of a run whose own process was told to end, by SIGTERM or SIGHUP, while it worked:
 * a schedule reinstall, a job bootout, a logout or a service stop. The run ends its child's
 * process group, writes this record and frees its lease before the process goes. A SIGKILL
 * cannot be caught, so a run ended that way is still closed as `unknown` by the next run.
 */
export const RUNNER_KILLED = 'runner-killed';

/**
 * The exit of a run stopped by its spend cap: the credential gateway refused a call once the
 * run's request had spent its declared `maxCostUsd`, or refused the run before it started because
 * its request was already at the cap or its model has no price to count against one. The detail
 * names which. A capped run is final, because another attempt would draw on the same spent cap.
 */
export const COST_CAPPED = 'cost-capped';

/**
 * The exit of a run routed through the credential gateway when no gateway answered. No child
 * started: a routed run never falls back to a direct provider key.
 */
export const GATEWAY_UNAVAILABLE = 'gateway-unavailable';

/**
 * Failed exits that say nothing about the bot itself: an operator ended the run,
 * its child went silent, or its own process was told to end. The failure streak
 * passes over them, so none can switch a routine off.
 */
export const STREAK_EXEMPT_REASONS: ReadonlySet<string> = new Set([STOPPED_BY_OPERATOR, STALLED, RUNNER_KILLED]);

/**
 * Whether a failed run stays out of the failure streak. A provider outage does
 * only for a queued run, because the queue waits and retries it; a scheduled or
 * manual run has nothing behind it, so a provider that keeps refusing it counts
 * and tells its targets like any other failure.
 */
export function streakExempt(reason: string, queued: boolean): boolean {
  return STREAK_EXEMPT_REASONS.has(reason) || (reason === PROVIDER_UNAVAILABLE && queued);
}

/**
 * Readers that speak the loop stop-reason vocabulary see a parked run as
 * blocked, taken from the deep-loop taxonomy rather than spelled here.
 */
export const AWAITING_DECISION_STOP_REASON = lifecycleTaxonomy.STOP_REASONS.blockedStop as string;

/** Who can fix a failed run. Reaching the budget is its own class, apart from a timeout. */
export const FAILURE_CLASSES = ['author', 'operator', 'environment', 'hub', 'budget'] as const;

/** One of the failure classes a failed run can carry. */
export type FailureClass = (typeof FAILURE_CLASSES)[number];

/** At-most-once delivery states, plus the two a sender with no acknowledgement can claim. */
export const DELIVERY_STATES = ['queued', 'claimed', 'delivered', 'failed', 'unknown', 'not-attempted', 'attempted'] as const;

/** One of the delivery states a delivery entry can hold. */
export type DeliveryState = (typeof DELIVERY_STATES)[number];

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/** The repository, checkout path, bot, run and definition digest a record names. */
export interface RecordIdentity {
  repository: string;
  /** Last known checkout path. */
  repositoryPath: string;
  botId: string;
  runId: string;
  definitionDigest: string;
  /** The key of the approval in force when the run passed its approval step, or null when none read. Absent on older records. */
  approvalKey?: string | null;
}

/** The grant a resumed run continues under: the item it answered, the kind of action, the scope granted and who granted it. */
export interface RequestGrant {
  /** The needs-you item the grant answered. */
  itemId: string;
  /** The kind of action the answered question asked for. */
  kind: ActionKind;
  /** What the answer allowed: this one run, or nothing at all. */
  scope: 'once' | 'deny';
  /** Who granted it. */
  by: string;
  /** The standing grant that answered the item. Absent, never null, when a person answered it. */
  grantId?: string;
}

/** Links a queued request to the run it produced. */
export interface RequestJoin {
  requestId: string | null;
  leaseNonce: string | null;
  resultEventId: string | null;
  firedSlot: string | null;
  /** The needs-you item a resumed run continues; absent or null for every other run. */
  resumedItemId?: string | null;
  /** The grant the resumed item carried. Absent or null for every run that resumes no granted item. */
  grant?: RequestGrant | null;
  /** The idempotency key of the queued request that started the run. Null for a manual, scheduled or resumed run, and absent on a record written before the field. */
  eventKey?: string | null;
  /** The interrupted run a recovery run re-ran its request for, null when the evidence named none; absent on every other run. */
  recoveryOf?: string | null;
  /** The injection rules the queued request's text tripped at enqueue, audit only. Absent when it tripped none and on every unqueued run. */
  injectionWarnings?: InjectionWarning[];
}

/** When a run was scheduled and dispatched, how late it was and which slots it skipped or held. */
export interface DispatchSnapshot {
  source: string;
  scheduledAt: string | null;
  dispatchedAt: string;
  /** When the record was written at the run's end. Older records lack it, so their duration stays unknown. */
  endedAt?: string | null;
  latenessSeconds: number | null;
  latenessClass: string | null;
  skippedSlots: SkippedSlotSummary | null;
  /** A fired slot the runner held instead of dispatching; absent or null for every other run. */
  heldSlot?: HeldSlot | null;
}

/**
 * The slots one fire stood for besides its own. A sleeping host can miss
 * thousands, so the record keeps the count and the first and last instant,
 * and `slots` lists at most the configured number of the most recent ones.
 */
export interface SkippedSlotSummary {
  count: number;
  slots: string[];
  /** Absent on a record written before the summary carried its bounds. */
  first?: string | null;
  last?: string | null;
}

/** A fired slot counted as skipped, with why it was not dispatched. */
export interface HeldSlot {
  at: string;
  reason: string;
}

/** The budget a run declared and the values it measured against it. */
export interface BudgetRecord {
  declared: Budget;
  /** Measured values; an unknown cost is null, never zero, so it never reads as a free run. */
  measured: {
    iterations: number | null;
    elapsedMinutes: number | null;
    costUsd: number | null;
    costSource: string | null;
    /** The model whose table rate priced a token-counted cost; absent on every other cost. */
    pricingModel?: string;
  };
}

/** The isolation, sandbox, executor, model, connectors, secrets and skills a run actually ran under. */
export interface HonoredPosture {
  isolation: Isolation;
  sandbox: string | null;
  executorKind: string;
  model: string | null;
  /** The honored connector server names in the source config's order, empty when none was declared. A record written before the field reads as empty. */
  apps: string[];
  /** The names of the secrets the run's child received, never a value. A record written before the field reads as none. */
  secretsUsed?: string[];
  /** Each skill body the run loaded, by name and the SHA-256 hex of its bytes, in list order and never the text. A record written before the field, or a run that loaded none, reads as none. */
  skills?: Array<{ name: string; digest: string }>;
  /** Each skill reference the run's prompt named, by reference and the SHA-256 hex of the bytes the run read, in list order. A record written before the field, or a run that named none, reads as none. */
  skillReferences?: Array<{ ref: string; digest: string }>;
  /**
   * The OS boundary a gate-only kind's write run was wrapped in. Absent on a
   * record written before the field, and on every run the wrapper did not face.
   */
  confinement?: 'seatbelt';
  /** Present only for a bot that opted out of the locked start. A record without the field reads as locked. */
  lockedStart?: false;
}

/** How a run ended: its raw reason, its failure class, the item it parked and any refusal. */
export interface RunExit {
  /** The raw stop or failure reason, kept verbatim so old rows keep their meaning. */
  reason: string;
  /** Derived at write time; null for a run that did not fail. */
  class: FailureClass | null;
  /** Set when the reason is awaiting-decision, and kept when a parked run then failed to record its result. */
  needsYouItemId: string | null;
  /** Present when the run was refused before dispatch, so a refusal never reads as a failure. */
  refusal?: RefusalDetail | null;
  /** What the reason alone does not say, such as the provider marker a wait matched. Absent or null when nothing more is known. */
  detail?: string | null;
}

/** Why a run was refused before dispatch, apart from the stop reason the exit carries. */
export interface RefusalDetail {
  cause: string;
  /** The open item that holds the bot, for a hold refusal. */
  itemId: string | null;
  detail: string | null;
}

/** Where a run's evidence lives: its run folder, ledger, receipts, stream, worktree and branch. */
export interface EvidenceLocations {
  /** Absolute path of the run folder in the Skilled tree. */
  runFolder: string;
  ledgerDir: string | null;
  receiptDir: string | null;
  observabilityStream: string | null;
  worktreePath: string | null;
  branch: string | null;
  /** What became of the bot worktree; present only for a run that made one. */
  worktree?: WorktreeEvidence | null;
  /** What the pull request step did; present only for a bot that declares `deliver: pull-request`, or a delegated run awaiting its vendor pull request. */
  pullRequest?: PullRequestEvidence;
  /** The vendor cloud task the delegated run started; absent on a local run. */
  vendorTaskId?: string | null;
  /** The vendor cloud task page; absent on a local run. */
  vendorUrl?: string | null;
  /** The branch the vendor reported for the task, which intake matches a pull_request event against. */
  vendorBranch?: string | null;
  /** The delegated vendor's last state (`finished`, `handed-off`, `failed`, `timeout`, `started-unknown` or `unavailable`). */
  vendorState?: string | null;
  /** Every CONNECT the egress proxy refused for this run, each with its host, port and time. Absent when none was refused. */
  egressRefusals?: EgressRefusal[];
  /** True when the run's refusal evidence path was a symlink or non-regular file instead of a readable file. */
  egressRefusalsTampered?: boolean;
}

/** The ends a pull request step can reach. */
export const PULL_REQUEST_STATES = ['pending', 'opened', 'updated', 'none', 'skipped', 'refused', 'failed'] as const;

/** One of the ends a pull request step can reach. */
export type PullRequestState = (typeof PULL_REQUEST_STATES)[number];

/**
 * What the pull request step did for one run: opened one, found the open one its push updated,
 * had nothing to push, was skipped by a process that is ending, refused to push, or failed. A
 * failure never changes the run's own exit, and the commits stay on the local branch.
 */
export interface PullRequestEvidence {
  state: PullRequestState;
  /** The named cause of a none, skipped, refused or failed end; null when a pull request was opened or updated. */
  reason: string | null;
  detail: string | null;
  branch: string | null;
  base: string;
  /** Whether the branch reached the remote, so a failed API call still says the push landed. */
  pushed: boolean;
  number: number | null;
  url: string | null;
}

/**
 * The one line a record's pull request step reads as, in the record's own words, such as
 * `pr: opened #3 <url>`, `pr: none (no commits)` or `pr-failed: push-failed: <git's line>`.
 * A skipped, refused or failed end whose push already landed says so, as in
 * `pr-failed (branch pushed): <reason>`, because the branch is then on the remote and
 * opening the pull request by hand is the whole fix. The marker follows `pushed`, so a
 * rejected push never claims the branch landed.
 */
export function pullRequestLine(pull: PullRequestEvidence): string {
  const cause = `${pull.reason ?? 'unknown'}${pull.detail !== null && pull.detail !== '' ? `: ${pull.detail}` : ''}`;
  if (pull.state === 'pending') return 'pr: pending';
  if (pull.state === 'opened' || pull.state === 'updated') return `pr: ${pull.state} #${pull.number ?? '?'} ${pull.url ?? ''}`.trimEnd();
  if (pull.state === 'none') return `pr: none (${(pull.reason ?? 'nothing to push').replace(/-/g, ' ')})`;
  return `pr-${pull.state}${pull.pushed ? ' (branch pushed)' : ''}: ${cause}`;
}

/** The vendor state of a delegated run whose vendor took the task over and works on without the run. */
export const HANDED_OFF = 'handed-off';

/** The vendor state of a delegated run whose start may have opened a task the run could not confirm. */
export const STARTED_UNKNOWN = 'started-unknown';

/** What a reader is told about the vendor task of a delegated run. */
export interface VendorFacts {
  state: string;
  /** The vendor's page of the task, or null when it printed no usable https address. */
  url: string | null;
  /** The pull request step as its one line, or null when the record holds none. */
  pullRequest: string | null;
  /** True while the vendor holds the work: the run handed it off and no pull request has reported back. */
  working: boolean;
}

/** The vendor task of a delegated run, or null for a local run and for one whose vendor started nothing. */
export function vendorFacts(evidence: Pick<EvidenceLocations, 'vendorState' | 'vendorUrl' | 'pullRequest'>): VendorFacts | null {
  const state = evidence.vendorState ?? null;
  if (state === null || state === 'unavailable') return null;
  const pull = evidence.pullRequest ?? null;
  return {
    state,
    url: httpsAddress(evidence.vendorUrl ?? null),
    pullRequest: pull === null ? null : pullRequestLine(pull),
    working: state === HANDED_OFF && (pull === null || pull.state === 'pending'),
  };
}

/** The address as the URL parser writes it, so no control character of its sender reaches a terminal, or null when it is not https. */
export function httpsAddress(value: string | null): string | null {
  if (value === null) return null;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' ? parsed.href : null;
  } catch {
    return null;
  }
}

/** The facts as one line: the vendor state, the pull request line and the vendor's page. */
export function vendorLine(facts: VendorFacts): string {
  return [`vendor ${facts.state}`, facts.pullRequest, facts.url].filter((part) => part !== null).join(', ');
}

/** Where a bot worktree stands: still in use by its run, removed, or kept for the operator. */
export const WORKTREE_DISPOSITIONS = ['active', 'removed', 'kept'] as const;

/** One of the states a bot worktree can stand in. */
export type WorktreeDisposition = (typeof WORKTREE_DISPOSITIONS)[number];

/**
 * The bot worktree a run used. The path and branch stay in the evidence
 * locations; this adds what a later reader needs to trust a removal or to
 * find a kept tree's reason.
 */
export interface WorktreeEvidence {
  /** Where the isolation answer came from, so a repository default never turns a bot into a worktree bot unseen. */
  postureSource: 'definition' | 'repository-default';
  /** The commit the tree was branched from; "unchanged" means its tip still equals it. */
  baseCommit: string | null;
  /** The commit the request asked the tree to start at. Absent for a tree made at the checkout's HEAD. */
  workCommit?: string;
  /** Absolute paths of every link made in the tree, unlinked before any removal. */
  links: string[];
  /** Absolute paths of folders made in the tree to hold links, in creation order. */
  createdDirs: string[];
  setupMs: number | null;
  disposition: WorktreeDisposition;
  /** Why a tree was kept: dirty, unmerged, stashed, half-provisioned, killed, or a refused removal step. */
  keptReason: string | null;
  detail: string | null;
}

/** One delivery attempt: its channel, target, state, evidence and the item it announces. */
export interface DeliveryEntry {
  channel: string;
  target: string;
  state: DeliveryState;
  evidence: string | null;
  /** The needs-you item a notice announces; absent for a run's own delivery. */
  itemId?: string;
}

/** What one completed run measured with its routine's until check. The durable outcome lives in the routine state file, so this holds nothing else. */
export interface UntilObservation {
  met: boolean;
}

/** The post-run causes this runtime records. Each names a finding after the child ran, so the run keeps its own exit. */
export const POST_RUN_CAUSES = ['memory-proposal-full', 'memory-proposal-secret', 'remember-type-invalid', 'remember-fact-too-long', 'secret-in-output'] as const;

/** One finding after the child ran. names lists secret names or known-secret keys, never a value. */
export interface PostRunCause {
  cause: string;
  names: string[];
  detail: string | null;
}

/** Why a dispatched run's tool results were not scanned. */
export const CONTENT_SCAN_REASONS = ['no-tool-results-in-stream', 'stream-unreadable', 'scan-error'] as const;

/** One reason a run's contentScan is unavailable. */
export type ContentScanUnavailableReason = (typeof CONTENT_SCAN_REASONS)[number];

/** The scan read the kind's stream and holds only rule ids, severities and a count, never result text. */
export interface ContentScanScanned {
  status: 'scanned';
  scope: 'web';
  results: number;
  warnings: InjectionWarning[];
}

/** The scan could not read this run's tool results. */
export interface ContentScanUnavailable {
  status: 'unavailable';
  reason: ContentScanUnavailableReason;
}

/** Whether a dispatched run's tool results could be scanned, and the rules a scan tripped. */
export type ContentScan = ContentScanScanned | ContentScanUnavailable;

/** The harness session a run's child ran in. */
export interface HarnessSession {
  kind: string;
  id: string;
  /** True when the run reopened the session a parked run left rather than starting its own. */
  resumed: boolean;
}

/** The declared workflow and the step of it that produced a run. */
export interface RunWorkflow {
  workflowId: string;
  step: string;
}

/** The whole record one run writes, from its identity through its delivery entries. */
export interface RunRecord {
  schemaVersion: 1;
  identity: RecordIdentity;
  request: RequestJoin;
  dispatch: DispatchSnapshot;
  budget: BudgetRecord;
  posture: HonoredPosture;
  exit: RunExit;
  evidence: EvidenceLocations;
  delivery: DeliveryEntry[];
  /** Who the run was recorded as: the operator at a terminal, or the operator pinned at install for a scheduled run. Absent on a record written before records named anyone. */
  actor?: string | null;
  /** Who answered the needs-you item this run continues, or the parked run's own item once answered. Absent or null when no answer is involved. */
  answeredBy?: string | null;
  /** The standing grant that answered this run's own question, so no reader takes its giver for the one who answered. Absent when a person did. */
  answeredByGrant?: string;
  /** The until check of a completed run whose routine carries one. Absent or null for every other run. */
  until?: UntilObservation | null;
  /** Findings after the child ran. Absent on a record written before the field, which reads as none. */
  postRunCauses?: PostRunCause[];
  /** Whether the run's tool results could be scanned and the rules they tripped. Absent on a record written before the field and on a run that dispatched no child. */
  contentScan?: ContentScan;
  /** The workflow step that produced the run. Null for a run no workflow started, and absent on a record written before the field. */
  workflow?: RunWorkflow | null;
  /** True for a completed run whose answer said it found nothing worth telling. Absent on any other run. */
  noUpdate?: boolean;
  /** The format of the run's stdout log when it is not the kind's own. Absent for the kind's own, as on every record written before the field. */
  outputFormat?: RunOutputFormat;
  /** The harness session the child ran in, for a kind that names one, and whether the run reopened a parked run's session. Absent otherwise. */
  harnessSession?: HarnessSession;
}

/** A record read back, with whether its run folder still exists. */
export interface RecordRead {
  record: RunRecord;
  runFolder: { path: string; present: boolean };
}

// ───────────────────────────────────────────────────────────────────
// 3. VALIDATION
// ───────────────────────────────────────────────────────────────────

const FIELD_GROUPS = ['identity', 'request', 'dispatch', 'budget', 'posture', 'exit', 'evidence', 'delivery'] as const;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNullableString(value: unknown): boolean {
  return value === null || typeof value === 'string';
}

function isNullableNumber(value: unknown): boolean {
  return value === null || (typeof value === 'number' && Number.isFinite(value));
}

/** True for an absent list or an array of strings. */
function isOptionalNameList(value: unknown): boolean {
  return value === undefined || (Array.isArray(value) && value.every((name) => typeof name === 'string'));
}

/** True for an absent list or an array of reference and digest pairs, each digest a lower-case SHA-256 hex. */
function isOptionalReferenceList(value: unknown): boolean {
  return value === undefined || (Array.isArray(value) && value.every((entry) => isPlainObject(entry)
    && typeof entry.ref === 'string'
    && typeof entry.digest === 'string'
    && /^[0-9a-f]{64}$/.test(entry.digest)));
}

/** True for a scanned or unavailable contentScan read back from disk. */
function isContentScan(value: unknown): value is ContentScan {
  if (!isPlainObject(value)) return false;
  if (value.status === 'scanned') {
    return Object.keys(value).length === 4
      && value.scope === 'web'
      && typeof value.results === 'number'
      && Number.isSafeInteger(value.results)
      && value.results >= 0
      && Array.isArray(value.warnings)
      && isInjectionWarningList(value.warnings);
  }
  if (value.status === 'unavailable') {
    return Object.keys(value).length === 2
      && typeof value.reason === 'string'
      && (CONTENT_SCAN_REASONS as readonly string[]).includes(value.reason);
  }
  return false;
}

/** True for an absent list or an array of name and digest pairs, each digest a lower-case SHA-256 hex. */
function isOptionalSkillList(value: unknown): boolean {
  return value === undefined || (Array.isArray(value) && value.every((entry) => isPlainObject(entry)
    && typeof entry.name === 'string'
    && typeof entry.digest === 'string'
    && /^[0-9a-f]{64}$/.test(entry.digest)));
}

/**
 * Check a record's shape and its exit rules.
 *
 * @returns The record, or a refusal naming the first broken rule.
 */
export function validateRunRecord(raw: unknown): Result<RunRecord> {
  if (!isPlainObject(raw)) return { ok: false, reason: 'record-invalid', detail: 'expected an object' };
  if (raw.schemaVersion !== 1) return { ok: false, reason: 'record-schema-unsupported' };
  for (const group of FIELD_GROUPS) {
    const value = raw[group];
    const valid = group === 'delivery' ? Array.isArray(value) : isPlainObject(value);
    if (!valid) return { ok: false, reason: 'record-field-missing', detail: group };
  }
  const record = raw as unknown as RunRecord;
  if (!isOptionalNameList((record.posture as unknown as Record<string, unknown>).secretsUsed)) return { ok: false, reason: 'record-field-invalid', detail: 'posture.secretsUsed' };
  if (!isOptionalSkillList((record.posture as unknown as Record<string, unknown>).skills)) return { ok: false, reason: 'record-field-invalid', detail: 'posture.skills' };
  if (!isOptionalReferenceList((record.posture as unknown as Record<string, unknown>).skillReferences)) return { ok: false, reason: 'record-field-invalid', detail: 'posture.skillReferences' };
  const confinement = (record.posture as unknown as Record<string, unknown>).confinement;
  if (confinement !== undefined && confinement !== 'seatbelt') {
    return { ok: false, reason: 'record-field-invalid', detail: 'posture.confinement' };
  }
  const lockedStart = (record.posture as unknown as Record<string, unknown>).lockedStart;
  if (lockedStart !== undefined && lockedStart !== false) return { ok: false, reason: 'record-field-invalid', detail: 'posture.lockedStart' };
  if (!isInjectionWarningList((record.request as unknown as Record<string, unknown>).injectionWarnings)) return { ok: false, reason: 'record-field-invalid', detail: 'request.injectionWarnings' };

  if (typeof record.identity.runId !== 'string' || record.identity.runId === '') {
    return { ok: false, reason: 'record-field-missing', detail: 'identity.runId' };
  }
  if (!isSafeSegment(record.identity.runId)) return { ok: false, reason: 'run-id-invalid' };
  if (typeof record.identity.repository !== 'string' || !IDENTITY_PATTERN.test(record.identity.repository)) {
    return { ok: false, reason: 'identity-invalid' };
  }
  const approvalKey = (record.identity as unknown as Record<string, unknown>).approvalKey;
  if (approvalKey !== undefined && approvalKey !== null && (typeof approvalKey !== 'string' || !/^sha256:[0-9a-f]{64}$/.test(approvalKey))) {
    return { ok: false, reason: 'record-field-invalid', detail: 'identity.approvalKey' };
  }
  if (typeof record.evidence.runFolder !== 'string' || record.evidence.runFolder === '') {
    return { ok: false, reason: 'record-field-missing', detail: 'evidence.runFolder' };
  }

  const measured = record.budget.measured;
  if (!isPlainObject(measured) || !('costUsd' in measured)) {
    return { ok: false, reason: 'record-field-missing', detail: 'budget.measured.costUsd' };
  }
  for (const key of ['iterations', 'elapsedMinutes', 'costUsd'] as const) {
    if (!isNullableNumber(measured[key])) return { ok: false, reason: 'record-field-invalid', detail: `budget.measured.${key}` };
  }

  const exit = record.exit;
  if (typeof exit.reason !== 'string' || exit.reason === '') {
    return { ok: false, reason: 'record-field-missing', detail: 'exit.reason' };
  }
  if (exit.class !== null && !FAILURE_CLASSES.includes(exit.class)) {
    return { ok: false, reason: 'record-field-invalid', detail: 'exit.class' };
  }
  if (exit.reason === AWAITING_DECISION) {
    if (typeof exit.needsYouItemId !== 'string' || exit.needsYouItemId === '') {
      return { ok: false, reason: 'awaiting-decision-without-item' };
    }
    if (exit.class !== 'operator') return { ok: false, reason: 'awaiting-decision-class-invalid' };
  } else if (exit.needsYouItemId !== null) {
    if (exit.reason !== RESULT_EVENT_UNRECORDED) return { ok: false, reason: 'needs-you-item-without-awaiting-decision' };
    if (typeof exit.needsYouItemId !== 'string' || exit.needsYouItemId === '') {
      return { ok: false, reason: 'record-field-invalid', detail: 'exit.needsYouItemId' };
    }
  }
  if (record.harnessSession !== undefined) {
    const session = record.harnessSession as unknown;
    if (!isPlainObject(session) || typeof session.kind !== 'string' || typeof session.id !== 'string' || session.id === '' || typeof session.resumed !== 'boolean') {
      return { ok: false, reason: 'record-field-invalid', detail: 'harnessSession' };
    }
  }
  if (record.noUpdate !== undefined && typeof record.noUpdate !== 'boolean') {
    return { ok: false, reason: 'record-field-invalid', detail: 'noUpdate' };
  }
  if (record.outputFormat !== undefined && !OUTPUT_FORMATS.has(record.outputFormat)) {
    return { ok: false, reason: 'record-field-invalid', detail: 'outputFormat' };
  }
  if (exit.detail !== undefined && !isNullableString(exit.detail)) {
    return { ok: false, reason: 'record-field-invalid', detail: 'exit.detail' };
  }
  if (exit.refusal !== undefined && exit.refusal !== null) {
    const refusal = exit.refusal as unknown;
    if (
      !isPlainObject(refusal)
      || typeof refusal.cause !== 'string'
      || refusal.cause === ''
      || !isNullableString(refusal.itemId)
      || !isNullableString(refusal.detail)
    ) {
      return { ok: false, reason: 'record-field-invalid', detail: 'exit.refusal' };
    }
  }
  const skipped = record.dispatch.skippedSlots as unknown;
  if (skipped !== null && skipped !== undefined) {
    if (
      !isPlainObject(skipped)
      || typeof skipped.count !== 'number'
      || !Number.isSafeInteger(skipped.count)
      || skipped.count < 0
      || !Array.isArray(skipped.slots)
      || !skipped.slots.every((slot) => typeof slot === 'string')
      || !isNullableString(skipped.first ?? null)
      || !isNullableString(skipped.last ?? null)
    ) {
      return { ok: false, reason: 'record-field-invalid', detail: 'dispatch.skippedSlots' };
    }
  }
  const held = record.dispatch.heldSlot as unknown;
  if (held !== null && held !== undefined) {
    if (!isPlainObject(held) || typeof held.at !== 'string' || held.at === '' || typeof held.reason !== 'string' || held.reason === '') {
      return { ok: false, reason: 'record-field-invalid', detail: 'dispatch.heldSlot' };
    }
  }
  if (!isNullableString(record.request.resumedItemId ?? null)) {
    return { ok: false, reason: 'record-field-invalid', detail: 'request.resumedItemId' };
  }
  const recoveryOf = record.request.recoveryOf as unknown;
  if (recoveryOf !== undefined && recoveryOf !== null && (typeof recoveryOf !== 'string' || !isSafeSegment(recoveryOf))) {
    return { ok: false, reason: 'record-field-invalid', detail: 'request.recoveryOf' };
  }
  const eventKey = record.request.eventKey as unknown;
  if (eventKey !== undefined && eventKey !== null && (typeof eventKey !== 'string' || eventKey === '')) {
    return { ok: false, reason: 'record-field-invalid', detail: 'request.eventKey' };
  }
  const grant = record.request.grant as unknown;
  if (grant !== undefined && grant !== null) {
    if (
      !isPlainObject(grant)
      || Object.keys(grant).length !== (grant.grantId === undefined ? 4 : 5)
      || (grant.grantId !== undefined && !(typeof grant.grantId === 'string' && isSafeSegment(grant.grantId)))
      || typeof grant.itemId !== 'string'
      || grant.itemId === ''
      || typeof grant.kind !== 'string'
      || !(ALL_ACTION_KINDS as readonly string[]).includes(grant.kind)
      || (grant.scope !== 'once' && grant.scope !== 'deny')
      || typeof grant.by !== 'string'
      || grant.by === ''
    ) {
      return { ok: false, reason: 'record-field-invalid', detail: 'request.grant' };
    }
  }
  for (const key of ['actor', 'answeredBy'] as const) {
    if (!isNullableString(raw[key] ?? null)) return { ok: false, reason: 'record-field-invalid', detail: key };
  }
  if (raw.answeredByGrant !== undefined && !(typeof raw.answeredByGrant === 'string' && isSafeSegment(raw.answeredByGrant))) {
    return { ok: false, reason: 'record-field-invalid', detail: 'answeredByGrant' };
  }
  const until = raw.until as unknown;
  if (until !== undefined && until !== null) {
    if (!isPlainObject(until) || Object.keys(until).length !== 1 || typeof until.met !== 'boolean') {
      return { ok: false, reason: 'record-field-invalid', detail: 'until' };
    }
  }
  const workflow = raw.workflow as unknown;
  if (workflow !== undefined && workflow !== null) {
    if (
      !isPlainObject(workflow)
      || Object.keys(workflow).length !== 2
      || typeof workflow.workflowId !== 'string'
      || workflow.workflowId === ''
      || typeof workflow.step !== 'string'
      || workflow.step === ''
    ) {
      return { ok: false, reason: 'record-field-invalid', detail: 'workflow' };
    }
  }
  const postRunCauses = raw.postRunCauses as unknown;
  if (postRunCauses !== undefined) {
    if (
      !Array.isArray(postRunCauses)
      || !postRunCauses.every((entry) => isPlainObject(entry)
        && Object.keys(entry).length === 3
        && typeof entry.cause === 'string'
        && entry.cause !== ''
        && Array.isArray(entry.names)
        && entry.names.every((name) => typeof name === 'string')
        && isNullableString(entry.detail))
    ) {
      return { ok: false, reason: 'record-field-invalid', detail: 'postRunCauses' };
    }
  }
  const contentScan = raw.contentScan as unknown;
  if (contentScan !== undefined && !isContentScan(contentScan)) {
    return { ok: false, reason: 'record-field-invalid', detail: 'contentScan' };
  }

  const worktree = record.evidence.worktree as unknown;
  if (worktree !== undefined && worktree !== null) {
    if (
      !isPlainObject(worktree)
      || !WORKTREE_DISPOSITIONS.includes(worktree.disposition as WorktreeDisposition)
      || !Array.isArray(worktree.links)
      || !Array.isArray(worktree.createdDirs)
      || !isNullableString(worktree.keptReason)
    ) {
      return { ok: false, reason: 'record-field-invalid', detail: 'evidence.worktree' };
    }
    if (worktree.workCommit !== undefined && (typeof worktree.workCommit !== 'string' || !WORK_COMMIT_PATTERN.test(worktree.workCommit))) {
      return { ok: false, reason: 'record-field-invalid', detail: 'evidence.worktree.workCommit' };
    }
    if (worktree.disposition === 'kept' && (typeof worktree.keptReason !== 'string' || worktree.keptReason === '')) {
      return { ok: false, reason: 'worktree-kept-without-reason' };
    }
    if (typeof record.evidence.worktreePath !== 'string' || typeof record.evidence.branch !== 'string') {
      return { ok: false, reason: 'record-field-missing', detail: 'evidence.worktreePath' };
    }
  }

  const pull = record.evidence.pullRequest as unknown;
  if (pull !== undefined) {
    if (
      !isPlainObject(pull)
      || !PULL_REQUEST_STATES.includes(pull.state as PullRequestState)
      || !isNullableString(pull.reason)
      || !isNullableString(pull.detail)
      || !isNullableString(pull.branch)
      || typeof pull.base !== 'string'
      || typeof pull.pushed !== 'boolean'
      || !(pull.number === null || (Number.isInteger(pull.number) && (pull.number as number) > 0))
      || !isNullableString(pull.url)
    ) {
      return { ok: false, reason: 'record-field-invalid', detail: 'evidence.pullRequest' };
    }
  }

  for (const key of ['vendorTaskId', 'vendorUrl', 'vendorBranch', 'vendorState'] as const) {
    const value = (record.evidence as unknown as Record<string, unknown>)[key];
    if (value !== undefined && !isNullableString(value)) {
      return { ok: false, reason: 'record-field-invalid', detail: `evidence.${key}` };
    }
  }

  const egressRefusals = record.evidence.egressRefusals as unknown;
  if (egressRefusals !== undefined) {
    if (
      !Array.isArray(egressRefusals)
      || !egressRefusals.every((entry) => isPlainObject(entry)
        && typeof entry.host === 'string'
        && entry.host !== ''
        && typeof entry.port === 'number'
        && Number.isInteger(entry.port)
        && entry.port >= 1
        && entry.port <= 65535
        && typeof entry.at === 'string'
        && entry.at !== ''
        && (entry.runId === undefined || typeof entry.runId === 'string'))
    ) {
      return { ok: false, reason: 'record-field-invalid', detail: 'evidence.egressRefusals' };
    }
  }
  const egressRefusalsTampered = (record.evidence as unknown as Record<string, unknown>).egressRefusalsTampered;
  if (egressRefusalsTampered !== undefined && typeof egressRefusalsTampered !== 'boolean') {
    return { ok: false, reason: 'record-field-invalid', detail: 'evidence.egressRefusalsTampered' };
  }

  for (const [index, entry] of record.delivery.entries()) {
    if (!isPlainObject(entry) || !DELIVERY_STATES.includes(entry.state as DeliveryState)) {
      return { ok: false, reason: 'record-field-invalid', detail: `delivery[${index}].state` };
    }
    if (entry.itemId !== undefined && (typeof entry.itemId !== 'string' || !isSafeSegment(entry.itemId))) {
      return { ok: false, reason: 'record-field-invalid', detail: `delivery[${index}].itemId` };
    }
  }

  return { ok: true, value: record };
}

// ───────────────────────────────────────────────────────────────────
// 4. WRITE & READ
// ───────────────────────────────────────────────────────────────────

/**
 * Validate and write a record by temp file and rename to
 * `<state root>/<identity key>/records/<run id>.json`.
 *
 * @returns The record file path, or the validation refusal; nothing is written on a refusal.
 */
export function writeRunRecord(stateRoot: string, record: RunRecord): Result<string> {
  const valid = validateRunRecord(record);
  if (!valid.ok) return valid;
  ensureIdentityState(stateRoot, record.identity.repository);
  const path = recordFile(stateRoot, record.identity.repository, record.identity.runId);
  writeStateAtomic(path, record);
  return { ok: true, value: path };
}

/**
 * Read a record back and report whether its run folder still exists.
 * A vanished run folder is reported, never thrown.
 *
 * @returns The record and its run folder state, or a refusal (`record-missing`, `record-unreadable`, a validation reason).
 */
export function readRunRecord(stateRoot: string, identity: string, runId: string): Result<RecordRead> {
  const path = recordFile(stateRoot, identity, runId);
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch (error: unknown) {
    const code = (error as NodeJS.ErrnoException | null)?.code;
    if (code === 'ENOENT') return { ok: false, reason: 'record-missing' };
    return { ok: false, reason: 'record-unreadable', detail: code ?? 'unknown error' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'record-invalid', detail: 'not valid JSON' };
  }
  const valid = validateRunRecord(parsed);
  if (!valid.ok) return valid;

  // A record written before these fields reads them as null.
  const record = {
    ...valid.value,
    actor: valid.value.actor ?? null,
    answeredBy: valid.value.answeredBy ?? null,
    until: valid.value.until ?? null,
    workflow: valid.value.workflow ?? null,
    request: { ...valid.value.request, eventKey: valid.value.request.eventKey ?? null },
  };
  const folder = record.evidence.runFolder;
  return { ok: true, value: { record, runFolder: { path: folder, present: existsSync(folder) } } };
}

/**
 * Set the workflow group of one run's record: the declared workflow and the
 * step of it that produced the run. The drain calls it on the runs it queued
 * for a chain, because the runner writes the group as null. The record is read
 * as written, so no other field changes, and the generation stamp advances so a
 * status index sees the new group.
 *
 * @returns The record file path, or a refusal (`run-id-invalid`, `record-missing`, `record-unreadable`, a validation reason); nothing is written on a refusal.
 */
export function setRunWorkflow(stateRoot: string, identity: string, runId: string, workflow: RunWorkflow): Result<string> {
  let path: string;
  try {
    path = recordFile(stateRoot, identity, runId);
  } catch {
    return { ok: false, reason: 'run-id-invalid' };
  }
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(path, 'utf8'));
  } catch (error: unknown) {
    const code = (error as NodeJS.ErrnoException | null)?.code;
    if (code === 'ENOENT') return { ok: false, reason: 'record-missing' };
    return { ok: false, reason: 'record-unreadable', detail: code ?? 'not valid JSON' };
  }
  const valid = validateRunRecord(raw);
  if (!valid.ok) return valid;
  const written = writeRunRecord(stateRoot, { ...valid.value, workflow: { workflowId: workflow.workflowId, step: workflow.step } });
  if (!written.ok) return written;
  writeGenerationStamp(stateRoot, identity);
  return written;
}

/** A record's post-run causes, an empty list for a record written before the field. */
export function postRunCausesOf(record: Pick<RunRecord, 'postRunCauses'>): PostRunCause[] {
  return record.postRunCauses ?? [];
}
