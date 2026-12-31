// ───────────────────────────────────────────────────────────────────
// MODULE: Bot Runner
// ───────────────────────────────────────────────────────────────────
//
// Runs one bot once, in a fixed order: approval, disable and completed switches, needs-you
// hold, lease, pause switch, precheck, posture, secret check, skills, dispatch, result.
// An unattended run (scheduled, queued or a resume) runs only a definition and
// config whose hashes an operator approved, so a run that edited either file
// cannot change what the next unattended run does; a manual run approves them.
// Every stop before dispatch is a refusal with a named cause, never a run
// failure, so a scheduler or queue can tell "did not start" from "broke".
// The lease is the deep-loop loop lock, keyed by bot, repository and spec
// target and never by a checkout path, and it is released on every exit
// path the process survives. A run killed outright leaves a lease that the
// pid, start token, nonce and heartbeat rule reclaims, and only then, with the owner
// proved gone, is the killed run's record closed as unknown. A run whose
// child asks a question parks as a needs-you item and exits; no process
// waits for the answer. The run's one result event goes through the deep-loop
// append gateway, so a failed write is retried by re-sending the same event,
// never by dispatching the run again. A throw anywhere inside the run still
// ends in exactly one record, so no run can vanish without a trace. A bot
// that declares `isolation: worktree` gets its own tree just before dispatch,
// after every refusal but the executor's own; a refusal after the tree exists
// finishes it, or returns a resumed tree to waiting, before its record. The tree
// is removed or kept before the terminal record, so the record and the notice
// both say which. Delivery starts only once the terminal record is written,
// and a failed send never changes the run's outcome.
//
// Identity and the state root are resolved under `resolveEnv` when it is
// given, and the run itself (precheck, secret check, dispatch) uses `env`.
// A library caller that is not itself a launchd-started job passes the job's
// environment from the installer's `jobEnv` as `resolveEnv`, so the run
// lands where the scheduled job would, whatever the calling shell sets.

import { spawn, spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { appendFileSync, closeSync, existsSync, fstatSync, lstatSync, mkdirSync, openSync, readdirSync, readFileSync, readSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { join, relative } from 'node:path';

import { writeStateAtomic } from '../engine/atomic-state.js';
import { EXECUTOR_ADAPTER_CAPABILITIES } from '../engine/executor-config.js';
import {
  acquireLoopLock,
  ownerAlive,
  processStartToken,
  refreshLoopLockInPlace,
  releaseLoopLock,
} from '../engine/loop-lock.js';
import { classifyAction, clipAction, isUngatedActionKind } from './action-kind.js';
import { resolveActor } from './actor.js';
import { CanonicalArgumentsError, canonicalArguments, decideApproval } from './approval-ladder.js';
import { approvalKeyOf, approveDefinition, checkApproval, digestOf, driftedFiles, readApproval, unpinnedReferenceReads } from './approval.js';
import { resolveApps, restoreTreeUtcpConfig, UTCP_CONFIG_NAME, writeRunUtcpConfig } from './apps.js';
import { CHAT_SOURCE } from './conversation.js';
import { checkBrowser, definitionPath, delegateOf, parseDefinition, readAgentsFile } from './definition.js';
import { deliverRecord, releaseHeldNotices, resolveDeliveryEntries } from './delivery.js';
import { prepareWorktreeDisk } from './disk-space.js';
import { BROWSER_TOOL_UNSUPPORTED, browserProfileDir, browserToolRefusalForPosture, mintBrowserEgressToken, startRunBrowserForRun } from './browser-run.js';
import { buildEgressAllowlist, EGRESS_UNAVAILABLE, egressPaths, egressRefusalsFile, mintEgressToken, readEgressRefusalsChecked, revokeEgressToken, sweepEgressTokens, withEgressCredentials } from './egress.js';
import {
  buildBotPrompt,
  checkoutLine,
  checkGoalHook,
  checkPromptBudget,
  collectAllKnownSecrets,
  COMMIT_TRAILER_ENV,
  commitTrailer,
  commonEnv,
  DISPATCH_KILL_GRACE_MS,
  dispatchHeadless,
  FINAL_ANSWER_FILE,
  findSecretLiteral,
  MIN_SECRET_LENGTH,
  parseDecisionMarkers,
  harnessSessionArgs,
  harnessSessionHeld,
  METERED_KEY_IN_RUN,
  parseNoUpdateMarker,
  parseRememberMarker,
  PROMPT_BUDGET_CHARS,
  READ_ONLY_UNCONFINED,
  readGoalSlice,
  RUN_END_PREFIX,
  RUN_MARKER_ENV,
  runAnswerText,
  runEndLine,
  runsOutsideCheckout,
  sessionIdFor,
  VIBE_METERED_KEY,
  VIBE_RUN_UNFINISHED,
  withOwnerLoginToken,
  WORKING_PLACE_BRANCH_CLAUSE,
  WORKING_PLACE_FOLDER_MARKER,
  WORKING_PLACE_PREFIX,
  workingPlaceLine,
} from './dispatch.js';
import { gatewayProxyUrl } from './gateway.js';
import { isRunTokenListener, sweepRunTokens } from './github-app.js';
import { resolveIdentity } from './identity.js';
import { scanInboundText } from './injection-scan.js';
import { addGitConfig, checkoutBranch, clearSkipWorktreeForPresentFiles, createBotWorktree, finishBotWorktree, inspectWorktree, reopenBotWorktree } from './isolation.js';
import { MEMORY_PROPOSALS_BOT_ID } from './label.js';
import { botMemoryFile, checkMemoryAppend, collapseText, findHiddenCharacter, MEMORY_LIMITS, MEMORY_TYPES, readMemoryFile, renderMemoryBlock, sharedMemoryFile, swapMemoryBlocks } from './memory.js';
import { ANSWER_TEXT_MAX, OPTION_LABEL_MAX, QUESTION_TEXT_MAX, QUESTIONS_MAX, answerByGrant, answersOf, approvalKindOf, batchSecretTexts, buildParkedAnswerBlock, buildResumedPrompt, earlierOf, holdForBot, isDeclined, isSettledQuestion, itemAction, itemAsks, itemAwaitingResume, listNeedsYouItems, needsYouExpiry, needsYouState, prepareApprovalItem, questionsOf, readNeedsYouItem, recordProposalSighting, releaseApproval, useApproval, withdrawnCause, writeNeedsYouItem } from './needs-you.js';
import { SCHEDULED_FIRE_ENV } from './plist-render.js';
import { asksOf } from './question-kind.js';
import { validatePosture } from './posture.js';
import { CONFIG_CHANGED, CONFIG_CHANGED_NOTICE_SUFFIX, configBaseline, configKeyName, deliverPullRequest, readConfigBaseline, removeConfigBaseline, sharedConfigChanges, sweepConfigBaselines, writeConfigBaseline } from './pull-request.js';
import { markProcessStopping, processStopping } from './process-stop.js';
import { delegateEnabled, readRepoConfig } from './repo-config.js';
import { enqueueRequest } from './request-queue.js';
import { buildRequest } from './request-record.js';
import { openResultLedger, resultEventKey, sendResultEvent } from './result-ledger.js';
import { checkShellIdentity, EXIT_CODES, REFUSAL_CAUSES as BASE_REFUSAL_CAUSES, resolveBotContext } from './run-context.js';
import { disabledCause, evaluateFatigue, failureStreak, raiseFailureNotice, readRoutineState, recordLastRun, recordUntilOutcome, streakWasTold } from './routine-state.js';
import { cronExpressions } from './routine.js';
import { createLiveCounter, removeLiveLines } from './live-lines.js';
import { costSourceBasis, readRunCost, STDOUT_READ_BYTES } from './run-cost.js';
import { ANSWER_UNREADABLE, AWAITING_DECISION, COST_CAPPED, GATEWAY_UNAVAILABLE, HANDED_OFF, OUTPUT_CAPPED, POSTCHECK_FAILED, PROVIDER_UNAVAILABLE, readRunRecord, RESULT_EVENT_UNRECORDED, RUNNER_KILLED, STALLED, STARTED_UNKNOWN, STOPPED_BY_OPERATOR, streakExempt, STUCK_REPEATING_ERROR, writeRunRecord } from './run-record.js';
import { childGroupAlive, endChildGroup, readSteerAcks, readSteerLinesFrom, readStopRequest, settleRunChild, STEER_PENDING_CAP, stopFile, writeSteerAck } from './run-control.js';
import { endSteps, findPiSessionFile, startStepRecorder } from './run-steps-recorder.js';
import { SEATBELT_NESTED, SEATBELT_UNAVAILABLE } from './seatbelt.js';
import { createSecretRedactor, encodedSecretForms } from './secret-matcher.js';
import { resolveSecret, secretEnvKey } from './secrets.js';
import { SharedLeaseClient, startSharedLeaseRenewal } from './shared-lease.js';
import { loadSkillReferences, loadSkills, renderSkillsPrompt, resolveSkillPins } from './skills.js';
import { DEFAULT_WINDOW_HOURS, evaluateSpendWindow, nextSharedSpend, parseSharedSpend } from './spend-window.js';
import { HELD_SLOT_REASON, misfireDetail, recordScheduledFire } from './slot-accounting.js';
import { answeringGrantStands, decideStanding, installGrantsFullAccess, reopenTakenBack, standingPlace, standingQuestionOf } from './standing-permission.js';
import { createStuckJudge } from './stuck-judge.js';
import {
  ensureIdentityState,
  generationStampFile,
  identityStatePaths,
  isSafeSegment,
  lastCursorLine,
  readBotCursor,
  readHostResult,
  receiptFolder,
  recordFile,
  recordGrantUse,
  resolveRunFolder,
  sharedStatePaths,
  STATE_DIR_MODE,
  userStateRoot,
  writeBotCursor,
  writeGenerationStamp,
} from './state-root.js';
import { readSwitch, setSwitch } from './switches.js';
import { CLICKUP_SECRET_NAME, namesTicketsCommands, ticketProposalQuestion, withTicketState, type TicketState } from './ticket-proposals.js';
import { contentScanSkipReason, scanToolResults } from './tool-result-scan.js';

import type { ExecutorKind } from '../engine/executor-config.js';
import type { BrowserRun, StartRunBrowserInput } from './browser.js';
import type { BrowserHandover } from './browser-run.js';
import type { AgentsFile, BotDefinition, Delivery } from './definition.js';
import type { DeliverySenders } from './delivery.js';
import type { CommandBuilder, DecisionQuestion, DispatchEgress, DispatchOutcome, KnownSecrets, SessionPhase, WorkingPlace } from './dispatch.js';
import type { EgressPaths } from './egress.js';
import type { InjectionWarning } from './injection-scan.js';
import type { RunChild, SteerRequest } from './run-control.js';
import type { BotWorktree } from './isolation.js';
import type { MemoryType } from './memory.js';
import type { ChangedKey, NeedsYouItem, ParkedQuestion } from './needs-you.js';
import type { RepoConfig, Result } from './repo-config.js';
import type { BotContext, RefusalCause } from './run-context.js';
import type { RunCost } from './run-cost.js';
import type { ContentScan, EvidenceLocations, FailureClass, HarnessSession, HeldSlot, HonoredPosture, PostRunCause, PullRequestEvidence, RequestGrant, RunOutputFormat, RunRecord, SkippedSlotSummary, UntilObservation, WorktreeEvidence } from './run-record.js';
import type { SecretForm } from './secret-matcher.js';
import type { LoadedSkill, ResolvedSkillReference } from './skills.js';
import type { SharedSpendEntry } from './spend-window.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

const requireCjs = createRequire(import.meta.url);

const lifecycleTaxonomy = requireCjs('../engine/lifecycle-taxonomy.cjs') as {
  STOP_REASONS: Record<string, string>;
};
const observability = requireCjs('../engine/observability-events.cjs') as {
  appendObservabilityEvent: (path: string, payload: Record<string, unknown>, meta?: Record<string, unknown>) => unknown;
};

const STOP = lifecycleTaxonomy.STOP_REASONS;

// The exit codes, the refusal causes and the bot context are named in run-context, so a verb that
// only reads loads them without the runner. They stay exported here for the callers that already
// read them from the runner.
export { checkShellIdentity, EXIT_CODES, resolveBotContext };
export { POSTCHECK_FAILED };
export type { BotContext, RefusalCause };

/** Every cause a run can refuse on, including the shared state service's own. */
export type RunRefusalCause =
  | RefusalCause
  | 'state-service-unavailable'
  | 'browser-needs-egress'
  | 'browser-needs-linux'
  | 'browser-tool-unsupported'
  | 'browser-start-failed'
  | 'browser-folds-missing'
  | 'browser-bwrap-missing'
  | 'browser-proc-open'
  | 'browser-proxy-invalid'
  | 'browser-socket-path-too-long'
  | 'browser-initial-url-invalid';

/** The refusal taxonomy with the shared state service's refusal added. */
export const REFUSAL_CAUSES = Object.freeze({
  ...BASE_REFUSAL_CAUSES,
  'state-service-unavailable': { reason: 'state-service-unavailable', class: 'environment' as FailureClass },
  'browser-needs-egress': { reason: 'browser-needs-egress', class: 'operator' as FailureClass },
  'browser-needs-linux': { reason: 'browser-needs-linux', class: 'environment' as FailureClass },
  'browser-tool-unsupported': { reason: 'browser-tool-unsupported', class: 'author' as FailureClass },
  'browser-start-failed': { reason: 'browser-start-failed', class: 'environment' as FailureClass },
  'browser-folds-missing': { reason: 'browser-folds-missing', class: 'environment' as FailureClass },
  'browser-bwrap-missing': { reason: 'browser-bwrap-missing', class: 'environment' as FailureClass },
  'browser-proc-open': { reason: 'browser-proc-open', class: 'environment' as FailureClass },
  'browser-proxy-invalid': { reason: 'browser-proxy-invalid', class: 'environment' as FailureClass },
  'browser-socket-path-too-long': { reason: 'browser-socket-path-too-long', class: 'environment' as FailureClass },
  'browser-initial-url-invalid': { reason: 'browser-initial-url-invalid', class: 'environment' as FailureClass },
});

/** The text a precheck prints to signal a silent refusal. */
export const PRECHECK_SILENT_MARKER = '[SILENT]';

const PRECHECK_TIMEOUT_MS = 60_000;
/** How long a timed-out precheck's group has to exit on SIGTERM before SIGKILL. */
const PRECHECK_KILL_GRACE_MS = 2_000;
/**
 * The lease a run holds lives this long past its last heartbeat, and reads as
 * stale after twice that. The dispatch no longer blocks the event loop, so the
 * heartbeat keeps a live run's lease fresh, and the TTL only has to outlast the
 * longest synchronous step a run takes outside the dispatch: a worktree create
 * of up to 120 seconds plus its git calls.
 */
const LEASE_HEARTBEAT_TTL_MS = 10 * 60_000;
/** How often a run refreshes its lease. */
const LEASE_HEARTBEAT_INTERVAL_MS = 15_000;
const MINUTE_MS = 60_000;
const WORKFLOW = 'system-skilled-bots';
/** The exit of a run whose command the builder refused before any child started. */
const COMMAND_INVALID = 'executor-command-invalid';
/** Failed exits whose record keeps the dispatch's detail, because the reason alone does not say what happened. */
const DETAILED_EXITS: ReadonlySet<string> = new Set([PROVIDER_UNAVAILABLE, STOPPED_BY_OPERATOR, STALLED, RUNNER_KILLED, STUCK_REPEATING_ERROR, OUTPUT_CAPPED, COST_CAPPED, GATEWAY_UNAVAILABLE, COMMAND_INVALID]);
/** The longest builder error a record keeps: room for a refused model and the list of allowed ones. */
const COMMAND_INVALID_DETAIL_MAX = 1_000;
/** How often a run's control timer reads its stop request and its output log. */
const CONTROL_POLL_MS = 1_000;
/** How long a run whose child has ended waits for its step recorder to read the rest of the log. */
const RECORDER_STOP_MS = 2_000;
/**
 * The same for a run somebody ended. An operator who stops a run should not wait for its steps, and
 * the handler of a signalled run closes it from outside when it takes longer than SIGNAL_CLOSE_MS.
 */
const RECORDER_HURRIED_STOP_MS = 500;
/** The shared state path of the per-bot spend list hosts append to in shared mode. */
const SHARED_SPEND_PATH = 'spend-window.json';

/**
 * The signals a run ends on as killed. A schedule reinstall, a job bootout and a service stop
 * send SIGTERM, and a closed terminal or a logout sends SIGHUP.
 */
export const RUNNER_SIGNALS: readonly NodeJS.Signals[] = ['SIGTERM', 'SIGHUP'];
/**
 * How long a signalled run has, once its child's group is gone, to write its own record and free
 * its lease before its signal handler does both for it.
 */
const SIGNAL_CLOSE_MS = 2_000;

/**
 * A manual run, a run drained from the request queue, the run that resumes
 * a parked one after its answer, or a fire of an installed schedule. A queued
 * run carries its request's join fields so the runner writes them in the
 * run's one record. A scheduled fire names its schedule, and its slot is
 * accounted before anything else can refuse it. A manual run carries a prompt
 * only when the operator asked for one, as an acceptance check does.
 */
export type RunRequest =
  | {
      kind: 'manual';
      /** The request text this run carries, or absent for a run of the body alone. */
      prompt?: string;
    }
  | {
      kind: 'queued';
      requestId: string;
      source: string;
      firedSlot: string | null;
      prompt: string;
      /** The request's reply target, `<channel>:<chatId>`, so a chat-started run answers the chat that asked. */
      delivery?: string | null;
      /** The conversation a chat message belongs to, so a run that parks names it on its item. */
      conversationId?: string | null;
      /** The idempotency key of the queued request, written on the record so a run names the event that started it. */
      eventKey?: string | null;
      /** The full id of the commit the bot's own tree starts at. Absent for the checkout's HEAD. */
      workCommit?: string;
      /**
       * Present only when the request is run again as a recovery: the run a dead drain had started
       * for it, or null when the evidence named no run.
       */
      recoveryOf?: string | null;
      /** The injection rules the request text tripped at enqueue, written on the record. Absent when it tripped none. */
      injectionWarnings?: InjectionWarning[];
    }
  | {
      kind: 'resume';
      requestId: string;
      itemId: string;
      /** The conversation the parked run came from, stamped on the resume request by the answer. */
      conversationId?: string | null;
      /** The chat the parked run answers, carried from its item, so the resumed run tells that chat alone. */
      delivery?: string | null;
      /** The chat message the parked run answers, carried to the item a resumed run that parks again writes. */
      askedMessageId?: string | null;
    }
  | { kind: 'scheduled'; scheduleIndex: number; firedAt?: Date };

/** The dispatch source a scheduled fire records. */
export const SCHEDULE_SOURCE = 'schedule';

/** The source of a request a routine queues to continue an unmet until, keyed `continue:<first run>:<count>:<previous run>`. */
export const CONTINUE_SOURCE = 'continue';

/** The series a continuation request belongs to, read from its key, or null for any other key. */
function parseContinueKey(key: string | null | undefined): { root: string; count: number; previous: string } | null {
  if (typeof key !== 'string') return null;
  const parts = key.split(':');
  if (parts.length !== 4 || parts[0] !== CONTINUE_SOURCE) return null;
  const count = Number(parts[2]);
  if (!Number.isInteger(count) || count < 1 || !isSafeSegment(parts[1] as string) || !isSafeSegment(parts[3] as string)) return null;
  return { root: parts[1] as string, count, previous: parts[3] as string };
}

/** The variable a bot with `cursor: true` reads the cursor its last completed run printed from. Absent when no completed run printed one. */
export const CURSOR_ENV = 'SKILLED_BOT_CURSOR';

/** The line that sets a queued request's own prompt apart from the bot body it follows. */
export { REQUEST_PROMPT_HEADER } from './dispatch.js';

/** The input one bot run is given. */
export interface RunBotInput {
  /** The repository checkout that holds `bots/`. */
  checkoutRoot: string;
  /** The Skilled tree whose gitignored `.state` holds run folders. */
  skilledTree: string;
  botId: string;
  env?: NodeJS.ProcessEnv;
  /** The environment identity and the state root are resolved under; defaults to `env`. */
  resolveEnv?: NodeJS.ProcessEnv;
  /** The name a person passed with --as. Absent means the pinned operator on a scheduled run, else the OS user. */
  actor?: string | null;
  request?: RunRequest;
  /** Replaces the deep-loop lineage command builder. */
  buildCommand?: CommandBuilder;
  /** Replaces the recursion guard's process-ancestry and lockfile reads. */
  guard?: { ancestryCmdlines?: string[]; statePaths?: string[] };
  /** How long one budget minute lasts; only tests shorten it. */
  minuteMs?: number;
  /** How long the precheck may run; only tests shorten it. */
  precheckTimeoutMs?: number;
  /** How often the run refreshes its lease; only tests shorten it. */
  leaseHeartbeatMs?: number;
  /** How often the run reads its stop request and its output log; only tests shorten it. */
  controlPollMs?: number;
  /**
   * Fires when the caller no longer holds the right to this run, such as a bridge whose claim was
   * fenced. The run then ends lease-fenced, as it does when its own shared lease is lost, and opens
   * no pull request, because another machine may now be doing the same work.
   */
  fencedSignal?: AbortSignal;
  /**
   * The gateway ledger a routed run draws on. The bridge sets it to the ready run's key, so every
   * host that runs the same ready run counts its spend against one cap.
   */
  ledgerKey?: string;
  /** Replaces sk-git's worktree numbering script; only tests point it at a stub. */
  namingScript?: string;
  /** Replaces the free space read before a copy is made; only tests set it. */
  freeBytesAt?: (folder: string) => number | null;
  /** Replaces the real delivery channel senders; tests always pass stubs. */
  senders?: DeliverySenders;
  /** The host platform the delivery reads, which decides whether a desktop target can be shown. Defaults to this process's own. */
  deliveryPlatform?: NodeJS.Platform;
  /** Replaces the closed browser starter; only tests pass a stand-in. */
  startBrowser?: (input: StartRunBrowserInput) => Promise<Result<BrowserRun>>;
  /** The host platform the browser check reads. Defaults to this process's own. Only tests set it. */
  browserPlatform?: string;
  /** Replaces the pull request push URL built from the identity; only tests point it at a local bare repository. */
  pushUrl?: string;
  /** Awaited just before the result event is sent; only tests use it, to hold a run where a late signal lands. */
  beforeResultEvent?: () => Promise<void>;
  /** Called just before a bound resume re-reads its stop request and spends its approval; only tests use it, to write a stop request in that window. */
  beforeApprovalSpend?: () => void;
  /** Told the files a manual run approves anew because they changed since the last approval. Called only when some did. */
  onApprovalOverDrift?: (files: string[]) => void;
}

/** The failure of a run whose question shows an action too long to hand to the run after the answer. */
const ACTION_TOO_LONG = 'action-too-long';

/**
 * Every reason a failed run can end on: the ones dispatch and this runner name, and the dispatch
 * failure reasons the audited executor runner writes, which dispatch passes on as they are. A
 * parked question whose item could not be written fails as `needs-you-item-refused:<reason>`, a
 * prefix rather than one reason. The drain routes each one, and its routing test holds a row for
 * every entry, so a reason added without a route fails there instead of retrying unseen.
 */
export const FAILED_RUN_REASONS: readonly string[] = Object.freeze([
  PROVIDER_UNAVAILABLE,
  'executor-unavailable',
  COMMAND_INVALID,
  READ_ONLY_UNCONFINED,
  BROWSER_TOOL_UNSUPPORTED,
  SEATBELT_NESTED,
  SEATBELT_UNAVAILABLE,
  'recursion-guard',
  'recursion-guard-lineage',
  'recursion-guard-stack',
  'recursion-guard-ancestry',
  'recursion-guard-env',
  'recursion-guard-lockfile',
  VIBE_RUN_UNFINISHED,
  'maxDurationReached',
  'timeout',
  'crash',
  'missing_output',
  'invalid_output',
  'model_mismatch',
  'other',
  'dispatch_receipt_write_failed',
  STALLED,
  STOPPED_BY_OPERATOR,
  STUCK_REPEATING_ERROR,
  OUTPUT_CAPPED,
  'action-kind-invalid',
  'decision-marker-empty',
  'args-invalid',
  ACTION_TOO_LONG,
  POSTCHECK_FAILED,
  ANSWER_UNREADABLE,
  'error',
  RESULT_EVENT_UNRECORDED,
  'runner-error',
  RUNNER_KILLED,
  'lease-fenced',
  COST_CAPPED,
  GATEWAY_UNAVAILABLE,
  EGRESS_UNAVAILABLE,
]);

/** The outcome of one run, which is a refusal, a failure, a completed run or a parked run. */
export type RunOutcome =
  | { kind: 'refused'; cause: RunRefusalCause; detail: string | null; runId: string | null; recordPath: string | null; itemId: string | null }
  | {
      kind: 'failed';
      reason: string;
      class: FailureClass | null;
      runId: string;
      recordPath: string | null;
      recursionGuard: boolean;
      resetAt?: number;
      /** Present when a vendor may hold a task this run could not confirm, so a second start could open another one. */
      startedUnknown?: true;
    }
  | {
      kind: 'completed';
      runId: string;
      recordPath: string | null;
      /** The final answer text, read from the copy the post-run scan already redacted, or null when none was read. */
      answer: string | null;
      /** Present when the task ran at a vendor, so the run is done while its work is not in this checkout. */
      handedOff?: true;
    }
  | { kind: 'awaiting-decision'; runId: string; recordPath: string | null; itemId: string };

/** What the lease side file holds, so a reclaimer can close a killed run's record. */
export interface LeaseSideFile {
  ownerPid: number;
  acquireNonce: string | null;
  seed: RecordSeed;
  /** The executor child once it is spawned, so a later process can tell whether it still works after this run died. */
  child?: RunChild;
}

/** The fields a run's record is built from. */
export interface RecordSeed {
  identity: string;
  checkoutRoot: string;
  botId: string;
  runId: string;
  definitionDigest: string;
  /** The key of the approval in force when the run passed its approval step, null when none read. */
  approvalKey?: string | null;
  requestId: string | null;
  resumedItemId: string | null;
  /** Who the run is recorded as. Absent in a lease side file written before runs named anyone. */
  actor?: string | null;
  /** Who answered the item a resumed run continues. */
  answeredBy?: string | null;
  /** The standing grant that answered the question this run parked. Absent when none did. */
  answeredByGrant?: string;
  /** The grant the resumed item carried, written as one line on the resumed run's record. */
  grant?: RequestGrant | null;
  /** Absent in a lease side file written before queued runs carried a slot. */
  firedSlot?: string | null;
  /** The interrupted run of a recovery, null when unknown; absent on any other run. */
  recoveryOf?: string | null;
  /** The queued request's event key. Absent in a lease side file written before runs carried it. */
  eventKey?: string | null;
  /** The injection rules the queued request tripped. Absent when it tripped none. */
  injectionWarnings?: InjectionWarning[];
  /** How the scan of a dispatched run's tool results ended. Absent on a run that dispatched no child. */
  contentScan?: ContentScan;
  source: string;
  dispatchedAt: string;
  declared: BotDefinition['budget'];
  posture: HonoredPosture;
  evidence: EvidenceLocations;
  /** The definition's delivery fields; null when the definition did not parse. */
  delivery?: Delivery | null;
  /** The request's reply target, null for a run no chat started. */
  replyTarget?: string | null;
  /** The bot's failure streak counting this run if it fails; absent when it was not counted. */
  failureStreak?: number | null;
  /** What a scheduled fire stood for; absent for every other run. */
  slot?: SlotFields | null;
  /** True once a completed run's answer printed the no-update marker. */
  noUpdate?: boolean;
  /** The harness session the child runs in, for a kind that names one. */
  harnessSession?: HarnessSession | null;
}

/** The slot fields a scheduled fire writes into its record. */
interface SlotFields {
  scheduledAt: string | null;
  latenessSeconds: number | null;
  latenessClass: string | null;
  skippedSlots: SkippedSlotSummary | null;
  heldSlot: HeldSlot | null;
}

// ───────────────────────────────────────────────────────────────────
// 2. CONTEXT & PATHS
// ───────────────────────────────────────────────────────────────────

// The path is named beside the parser, so the queue can read a definition without importing the runner, and it
// stays exported here for the callers that already read it from the runner.
export { definitionPath };

/** The whole lines at the end of a log, as much of them as the dispatch hands back of a child's output. */
function readOutputEnd(path: string): string {
  const fd = openSync(path, 'r');
  try {
    const { size } = fstatSync(fd);
    const buffer = Buffer.alloc(Math.min(size, STDOUT_READ_BYTES));
    let bytes = 0;
    for (let read = -1; read !== 0 && bytes < buffer.length; bytes += read) read = readSync(fd, buffer, bytes, buffer.length - bytes, size - buffer.length + bytes);
    const start = buffer.length === size ? 0 : buffer.indexOf(0x0a) + 1;
    return buffer.toString('utf8', start, bytes);
  } finally {
    closeSync(fd);
  }
}

/** The size of a file, or null while there is none to ask. */
function fileSize(path: string | null): number | null {
  try {
    return path === null ? null : statSync(path).size;
  } catch {
    return null;
  }
}

/**
 * This process's start token, read at most once: it cannot change for a live
 * process, so one `ps` call serves every lease the process takes.
 */
let ownToken: string | null | undefined;

function ownStartToken(): string | null {
  if (ownToken === undefined) ownToken = processStartToken(process.pid);
  return ownToken;
}

/**
 * The lease key: the workflow, the repository identity and the spec target.
 * It never holds a checkout or worktree path, so two checkouts of one
 * repository share one lease and a retry can never start a second tree.
 */
export function leaseKey(identity: string, botId: string, specFolder: string | null): string {
  return [WORKFLOW, identity.toLowerCase(), botId, specFolder ?? '-'].join('|');
}

/**
 * Refresh a run's lease heartbeat for this process. The refresh rewrites the
 * lease in place, so a drain or a scheduled fire for the same bot never finds
 * the lease missing while this run lives and starts a second run beside it.
 *
 * @returns True when the lease was refreshed, false when this process no longer holds it.
 */
export function refreshRunLease(lease: string, nonce: string | null, now: Date = new Date()): boolean {
  return refreshLoopLockInPlace(lease, process.pid, now, { ...(nonce !== null ? { acquireNonce: nonce } : {}), phase: 'running' });
}

/** The lease file of one key, under the user-level state root. */
export function leaseFile(stateRoot: string, identity: string, key: string): string {
  const digest = createHash('sha256').update(key).digest('hex').slice(0, 32);
  return join(identityStatePaths(stateRoot, identity).leases, `${digest}.lock`);
}

/**
 * The generation stamp lives with the state paths so delivery, which the
 * runner imports, can advance it too; it is re-exported here for the verbs
 * that already read it from the runner.
 */
export { generationStampFile, writeGenerationStamp };

/** A sortable, filename-safe run id. */
export function newRunId(now: Date = new Date()): string {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  return `${stamp}-${randomBytes(4).toString('hex')}`;
}

/** The start-second stamp a run id begins with, which sorts by start across runs. */
function runIdSecond(runId: string): string {
  const dash = runId.indexOf('-');
  return dash === -1 ? runId : runId.slice(0, dash);
}

/** The exit code a CLI returns for an outcome. */
export function exitCodeFor(outcome: RunOutcome): number {
  switch (outcome.kind) {
    case 'completed':
      return EXIT_CODES.completed;
    case 'refused':
      return EXIT_CODES.refused;
    case 'awaiting-decision':
      return EXIT_CODES.awaitingDecision;
    case 'failed':
      return outcome.recursionGuard ? EXIT_CODES.recursionGuard : EXIT_CODES.runFailure;
  }
}

// ───────────────────────────────────────────────────────────────────
// 3. RECORDS
// ───────────────────────────────────────────────────────────────────

function evidenceFor(runFolder: string, receiptDir: string): EvidenceLocations {
  return {
    runFolder,
    ledgerDir: join(runFolder, 'ledger'),
    // Receipts record the command line, which holds the prompt for an argv
    // kind, so they live under the user-level state root, never in the run folder.
    receiptDir,
    observabilityStream: join(runFolder, 'observability.jsonl'),
    worktreePath: null,
    branch: null,
  };
}

function buildRecord(
  stateRoot: string,
  seed: RecordSeed,
  exit: RunRecord['exit'],
  extra: { leaseNonce: string | null; resultEventId: string | null; iterations: number | null; elapsedMs: number | null; until?: UntilObservation | null; postRunCauses?: PostRunCause[]; cost?: RunCost | null; outputFormat?: RunOutputFormat },
): RunRecord {
  const refusalRead = readEgressRefusalsChecked(
    egressRefusalsFile(egressPaths(identityStatePaths(stateRoot, seed.identity).base), seed.runId),
  );
  let evidence: EvidenceLocations = seed.evidence;
  if (refusalRead.refusals.length > 0 || refusalRead.tampered) {
    evidence = {
      ...seed.evidence,
      ...(refusalRead.refusals.length > 0 ? { egressRefusals: refusalRead.refusals } : {}),
      ...(refusalRead.tampered ? { egressRefusalsTampered: true } : {}),
    };
  }
  return {
    schemaVersion: 1,
    identity: {
      repository: seed.identity,
      repositoryPath: seed.checkoutRoot,
      botId: seed.botId,
      runId: seed.runId,
      definitionDigest: seed.definitionDigest,
      approvalKey: seed.approvalKey ?? null,
    },
    request: {
      requestId: seed.requestId,
      leaseNonce: extra.leaseNonce,
      resultEventId: extra.resultEventId,
      firedSlot: seed.firedSlot ?? null,
      resumedItemId: seed.resumedItemId,
      eventKey: seed.eventKey ?? null,
      ...(seed.recoveryOf !== undefined ? { recoveryOf: seed.recoveryOf } : {}),
      ...(seed.injectionWarnings !== undefined ? { injectionWarnings: seed.injectionWarnings } : {}),
      ...(seed.grant ? { grant: seed.grant } : {}),
    },
    dispatch: {
      source: seed.source,
      scheduledAt: seed.slot?.scheduledAt ?? null,
      dispatchedAt: seed.dispatchedAt,
      endedAt: new Date().toISOString(),
      latenessSeconds: seed.slot?.latenessSeconds ?? null,
      latenessClass: seed.slot?.latenessClass ?? null,
      skippedSlots: seed.slot?.skippedSlots ?? null,
      heldSlot: seed.slot?.heldSlot ?? null,
    },
    budget: {
      declared: seed.declared,
      measured: {
        iterations: extra.iterations,
        elapsedMinutes: extra.elapsedMs === null ? null : Math.round((extra.elapsedMs / MINUTE_MS) * 1000) / 1000,
        // A run that started no child spent nothing it could report, so both fields stay null;
        // a run that did names where its figure came from, and an unknown figure is null, never zero.
        costUsd: extra.cost?.costUsd ?? null,
        costSource: extra.cost?.costSource ?? null,
        // Only a token-priced figure names the rate row behind it, so other records carry no such key.
        ...(extra.cost?.pricingModel === undefined ? {} : { pricingModel: extra.cost.pricingModel }),
      },
    },
    posture: seed.posture,
    exit,
    evidence,
    delivery: resolveDeliveryEntries(seed.delivery ?? null, exit, seed.replyTarget ?? null, seed.failureStreak ?? null, seed.noUpdate === true, seed.requestId !== null && seed.requestId !== undefined),
    actor: seed.actor ?? null,
    answeredBy: seed.answeredBy ?? null,
    ...(seed.answeredByGrant !== undefined ? { answeredByGrant: seed.answeredByGrant } : {}),
    until: extra.until ?? null,
    postRunCauses: extra.postRunCauses ?? [],
    ...(seed.contentScan !== undefined ? { contentScan: seed.contentScan } : {}),
    // No workflow starts a run yet, so every record writes it as null.
    workflow: null,
    ...(seed.noUpdate === true ? { noUpdate: true } : {}),
    ...(extra.outputFormat !== undefined ? { outputFormat: extra.outputFormat } : {}),
    ...(seed.harnessSession !== undefined && seed.harnessSession !== null ? { harnessSession: seed.harnessSession } : {}),
  };
}

/**
 * Why a remembered fact raises no review item, or null when it may. Memory with no room for the
 * fact would make the operator review what confirm refuses, and a fact already stored, in the
 * shared file or the bot's own, or already waiting in an open proposal of the same bot, would ask
 * twice. A file that cannot be read blocks nothing, so the item is raised as before. A fact that
 * already waits names that item, so the repeat can be counted where the operator answers it.
 */
function memoryProposalBlock(
  stateRoot: string,
  identity: string,
  botId: string,
  runId: string,
  type: MemoryType,
  fact: string,
  actor: string | null,
): { reason: 'memory-full' | 'fact-stored' | 'fact-proposed'; detail: string | null; itemId: string | null } | null {
  const own = botMemoryFile(stateRoot, identity, botId);
  if (!own.ok) return null;
  const wanted = fact.toLowerCase();
  const same = (text: string | null | undefined): boolean => typeof text === 'string' && collapseText(text).toLowerCase() === wanted;
  try {
    for (const path of [sharedMemoryFile(stateRoot), own.value]) {
      if (readMemoryFile(path).entries.some((entry) => same(entry.text))) return { reason: 'fact-stored', detail: null, itemId: null };
    }
    const waiting = listNeedsYouItems(stateRoot, identity).items.find(
      ({ item, state }) => state === 'open' && item.kind === 'memory-proposal' && item.proposalBotId === botId && same(item.proposalFact),
    );
    if (waiting !== undefined) return { reason: 'fact-proposed', detail: null, itemId: waiting.item.id };
    // The entry is drafted the way confirm writes it, under the actor confirm resolves the same way
    // for this run's operator, so the room check here is the one confirm runs.
    const draft = { type, date: new Date().toISOString().slice(0, 10), actor: actor ?? 'unknown', source: `bot:${botId} (run ${runId})`, text: fact, runId };
    const room = checkMemoryAppend(own.value, draft, { botId });
    if (!room.ok && room.reason === 'memory-full') return { reason: 'memory-full', detail: room.detail ?? null, itemId: null };
  } catch {
    return null;
  }
  return null;
}

function observe(seed: RecordSeed, event: string, status: string, extra: Record<string, unknown> = {}): void {
  const stream = seed.evidence.observabilityStream;
  if (stream === null) return;
  try {
    observability.appendObservabilityEvent(
      stream,
      { event, status, label: seed.botId, ...extra },
      { producer: WORKFLOW, stream: 'bot-run', subject: seed.runId },
    );
  } catch {
    // Liveness rows are evidence; losing one never changes the run's outcome.
  }
}

// The runs whose signal handler wrote their record because the run could not close in time. The
// run's own flow may still be waiting on something when the process goes on, and it must not write
// a second record over the first.
const signalClosedRuns = new Set<string>();

/** The shared lease a run holds while its state writes must carry the current fence token. */
interface SharedLeaseFence {
  client: SharedLeaseClient;
  key: string;
  token: number;
  /** Serializes this run's fenced writes so an unawaited side write cannot race the terminal record. */
  tail: Promise<void>;
}

const activeSharedFences = new Map<string, SharedLeaseFence>();

function enqueueFenceWrite(fence: SharedLeaseFence, path: string, value: unknown): Promise<Result<{ path: string }>> {
  const write = fence.tail.then(() => fence.client.writeState(fence.key, fence.token, path, value));
  fence.tail = write.then(
    () => undefined,
    () => undefined,
  );
  return write;
}

/**
 * Write a lease side file, and in shared mode send the same snapshot through the fenced
 * service write first.
 *
 * @returns `'written'` once the snapshot is stored, `'fenced'` when the service refused the
 * fence so the run closes lease-fenced, or `{ failed, detail }` when the service could not take
 * the write, in which case the local file is left unwritten too.
 */
async function writeRunStateFile(
  fence: SharedLeaseFence | null,
  localPath: string,
  value: LeaseSideFile,
): Promise<'written' | 'fenced' | { failed: string; detail: string | null }> {
  if (fence === null) {
    writeStateAtomic(localPath, value);
    return 'written';
  }
  const fenced = await enqueueFenceWrite(fence, 'lease-side.json', value);
  if (!fenced.ok && fenced.reason === 'lease-fenced') return 'fenced';
  if (!fenced.ok) return { failed: fenced.reason, detail: fenced.detail ?? null };
  writeStateAtomic(localPath, value);
  return 'written';
}

interface TerminalWrite {
  recordPath: string | null;
  leaseFenced: boolean;
}

/** A run's exit in the words the last record of its steps uses. */
function stepsEnd(exit: RunRecord['exit']): { outcome: string; reason: string | null } {
  if (exit.refusal) return { outcome: 'refused', reason: exit.refusal.cause };
  if (exit.reason === STOP.converged) return { outcome: 'completed', reason: null };
  if (exit.reason === AWAITING_DECISION) return { outcome: AWAITING_DECISION, reason: null };
  return { outcome: 'failed', reason: exit.reason };
}

async function writeTerminal(stateRoot: string, record: RunRecord): Promise<TerminalWrite> {
  if (signalClosedRuns.has(record.identity.runId)) {
    return { recordPath: recordFile(stateRoot, record.identity.repository, record.identity.runId), leaseFenced: false };
  }
  let toWrite = record;
  let leaseFenced = false;
  const fence = activeSharedFences.get(record.identity.runId);
  if (fence !== undefined) {
    const fenced = await enqueueFenceWrite(fence, `records/${record.identity.runId}.json`, record);
    if (!fenced.ok && fenced.reason === 'lease-fenced') {
      leaseFenced = true;
      toWrite = {
        ...record,
        exit: {
          reason: 'lease-fenced',
          class: 'environment',
          needsYouItemId: record.exit.needsYouItemId,
          refusal: null,
          ...(fenced.detail !== undefined ? { detail: fenced.detail } : {}),
        },
      };
    }
  }
  // Every way a run closes comes through here, so its steps get their one end here too, and a reader of the record finds them closed.
  await endSteps({ runId: record.identity.runId, runFolder: record.evidence.runFolder, ...stepsEnd(toWrite.exit) });
  // The wait above lets the run's own flow and its signal handler both get here. The record that stands is the one that keeps.
  const standing = recordFile(stateRoot, toWrite.identity.repository, toWrite.identity.runId);
  if (existsSync(standing)) return { recordPath: standing, leaseFenced };
  const written = writeRunRecord(stateRoot, toWrite);
  writeGenerationStamp(stateRoot, toWrite.identity.repository);
  return { recordPath: written.ok ? written.value : null, leaseFenced };
}

/** Close a run whose shared lease was fenced before a state write, with one local record naming it. */
async function closeLeaseFenced(stateRoot: string, seed: RecordSeed, leaseNonce: string | null, detail = 'the shared lease was fenced'): Promise<RunOutcome> {
  observe(seed, 'terminal', 'stopped', { reason: 'lease-fenced' });
  const terminal = await writeTerminal(
    stateRoot,
    buildRecord(
      stateRoot,
      seed,
      { reason: 'lease-fenced', class: 'environment', needsYouItemId: null, refusal: null, detail },
      { leaseNonce, resultEventId: null, iterations: 0, elapsedMs: null },
    ),
  );
  return { kind: 'failed', reason: 'lease-fenced', class: 'environment', runId: seed.runId, recordPath: terminal.recordPath, recursionGuard: false };
}

/**
 * The refusal detail with any failed approval release appended. An approval spent
 * before dispatch is given back when no child started; if that rollback fails the
 * refusal must still name it, since the nonce stays spent.
 */
function withReleaseFailure(detail: string | null, releaseFailure: string | null): string | null {
  if (releaseFailure === null) return detail;
  return detail !== null ? `${detail}; ${releaseFailure}` : releaseFailure;
}

async function refusalRecord(
  stateRoot: string,
  seed: RecordSeed,
  cause: RunRefusalCause,
  detail: string | null,
  itemId: string | null,
  leaseNonce: string | null,
): Promise<RunOutcome> {
  const { reason, class: failureClass } = REFUSAL_CAUSES[cause];
  observe(seed, 'refused', 'stopped', { reason: cause });
  const terminal = await writeTerminal(
    stateRoot,
    buildRecord(
      stateRoot,
      seed,
      { reason, class: failureClass, needsYouItemId: null, refusal: { cause, itemId, detail } },
      { leaseNonce, resultEventId: null, iterations: 0, elapsedMs: null },
    ),
  );
  if (terminal.leaseFenced) {
    return { kind: 'failed', reason: 'lease-fenced', class: 'environment', runId: seed.runId, recordPath: terminal.recordPath, recursionGuard: false };
  }
  return { kind: 'refused', cause, detail, runId: seed.runId, recordPath: terminal.recordPath, itemId };
}

/**
 * Queue a fallback request for every steer line of one run that has no
 * acknowledgment, reading the steer and ack files from the start. Working
 * from the files alone lets every exit path reach the same result: the
 * lease release after its side file is gone and the closing of a killed run
 * both call this. The call after dispatch adds the delivered ids and
 * the observation before the record. A second call queues nothing new
 * because the queue seen marker answers a repeat with duplicate. A message
 * a killed run may have seen without an acknowledgment is queued again,
 * because losing a read-only run message is worse than running it twice.
 * Secrets that cannot be read fail closed: nothing is queued and each
 * waiting line gets a refused acknowledgment instead. Never throws.
 *
 * @returns The stored values this call had to read, so a second sweep need not
 *   read them again, or null when it read none.
 */
function sweepSteerFallback(input: {
  lease: string;
  runId: string;
  stateRoot: string;
  identity: string;
  checkoutRoot: string;
  botId: string;
  env: NodeJS.ProcessEnv;
  known?: KnownSecrets | null;
  delivered?: readonly string[];
  onFallback?: (messageId: string, queued: boolean, detail: string) => void;
}): KnownSecrets | null {
  const note = (messageId: string, queued: boolean, detail: string): void => {
    try {
      input.onFallback?.(messageId, queued, detail);
    } catch {
      // Observation never changes what the sweep already did.
    }
  };
  let read: KnownSecrets | null = null;
  try {
    const acked = new Set<string>(readSteerAcks(input.lease).map((ack) => ack.messageId));
    const seen = new Map<string, SteerRequest>();
    for (const { request } of readSteerLinesFrom(input.lease, input.runId, 0).lines) {
      if (!seen.has(request.messageId)) seen.set(request.messageId, request);
    }
    const delivered = new Set<string>(input.delivered ?? []);
    let known: KnownSecrets | null = input.known ?? null;
    if (known === null) {
      // Reading the stored values is owed only when a line actually waits.
      const waiting = [...seen.keys()].some((messageId) => !acked.has(messageId) && !delivered.has(messageId));
      if (!waiting) {
        known = new Map();
      } else {
        let collected: ReturnType<typeof collectAllKnownSecrets>;
        try {
          collected = collectAllKnownSecrets(input.env, input.checkoutRoot, input.stateRoot, input.identity);
        } catch {
          collected = { ok: false, reason: 'secret-store-unreadable' };
        }
        if (!collected.ok) {
          for (const messageId of seen.keys()) {
            if (acked.has(messageId) || delivered.has(messageId)) continue;
            writeSteerAck(input.lease, { messageId, state: 'refused', reason: 'steer-fallback-failed' });
            acked.add(messageId);
            note(messageId, false, collected.reason);
          }
        } else {
          known = collected.value;
          read = known;
        }
      }
    }
    if (known !== null) {
      for (const [messageId, request] of seen) {
        if (acked.has(messageId) || delivered.has(messageId)) continue;
        if (findSecretLiteral(request.text, known) !== null) {
          writeSteerAck(input.lease, { messageId, state: 'refused', reason: 'body-secret' });
          acked.add(messageId);
        }
      }
    }
    for (const messageId of delivered) {
      if (acked.has(messageId)) continue;
      writeSteerAck(input.lease, { messageId, state: 'delivered' });
      acked.add(messageId);
    }
    if (known === null) return null;
    for (const [messageId, request] of seen) {
      if (acked.has(messageId)) continue;
      let queued = false;
      let detail = 'steer-fallback-failed';
      try {
        const built = buildRequest({
          kind: 'run',
          workflowId: input.botId,
          source: CHAT_SOURCE,
          eventId: messageId,
          prompt: request.text,
          origin: `conversation ${request.conversationId}`,
          conversationId: request.conversationId,
          target: { identity: input.identity, path: input.checkoutRoot },
        });
        const sent = built.ok ? enqueueRequest(input.stateRoot, built.value) : built;
        queued = sent.ok;
        detail = sent.ok ? sent.value.requestId : sent.reason;
      } catch {
        queued = false;
      }
      if (!queued) {
        writeSteerAck(input.lease, { messageId, state: 'refused', reason: 'steer-fallback-failed' });
        acked.add(messageId);
      }
      note(messageId, queued, detail);
    }
  } catch {
    // A sweep that cannot read its files queues nothing more. A lease
    // release goes on without it.
  }
  return read;
}

/**
 * Close the record of a run whose lease was reclaimed, but only once its
 * owner process is proved gone and only if it left no record of its own.
 * Owner proved gone means its pid is gone or now belongs to a process that
 * started at another time.
 * A killed run's worktree is never removed here: it may hold half-made work,
 * so it is kept and its reason recorded.
 *
 * @returns The closed run's id, or null when nothing was closed.
 */
async function closeKilledRun(stateRoot: string, lease: string, reclaimedPid: number, reclaimedToken: string | undefined, env: NodeJS.ProcessEnv): Promise<string | null> {
  const sidePath = `${lease}.run.json`;
  let side: LeaseSideFile;
  try {
    side = JSON.parse(readFileSync(sidePath, 'utf8')) as LeaseSideFile;
  } catch {
    return null;
  }
  if (side.ownerPid !== reclaimedPid || ownerAlive(side.ownerPid, reclaimedToken)) return null;
  if (existsSync(recordFile(stateRoot, side.seed.identity, side.seed.runId))) {
    // The record stands, so only its unacknowledged steers still owe a fallback.
    sweepSteerFallback({ lease, runId: side.seed.runId, stateRoot, identity: side.seed.identity, checkoutRoot: side.seed.checkoutRoot, botId: side.seed.botId, env });
    return null;
  }
  const tree = side.seed.evidence.worktree;
  const treePath = side.seed.evidence.worktreePath;
  if (tree !== undefined && tree !== null && tree.disposition === 'active' && treePath !== null) {
    const verdict = inspectWorktree(
      side.seed.checkoutRoot,
      { ...tree, path: treePath, branch: side.seed.evidence.branch ?? '', baseCommit: tree.baseCommit ?? '' },
      env,
    );
    const failed = clearSkipWorktreeForPresentFiles(treePath, env);
    const detail = [tree.detail, verdict.detail, failed].filter((part): part is string => part !== null && part !== '').join('; ');
    side.seed.evidence.worktree = { ...tree, disposition: 'kept', keptReason: verdict.keptReason ?? 'killed', detail: detail === '' ? null : detail };
  }
  await writeTerminal(
    stateRoot,
    buildRecord(
      stateRoot,
      side.seed,
      { reason: 'unknown', class: 'environment', needsYouItemId: null, refusal: null },
      { leaseNonce: side.acquireNonce, resultEventId: null, iterations: null, elapsedMs: null },
    ),
  );
  // Swept while the side file still names the run, so a kill in between leaves the next reclaim the
  // record and the file it needs to sweep again. A later line needs no second sweep here: the lease
  // already names its new owner, so the verb that wrote it queues the message itself.
  sweepSteerFallback({ lease, runId: side.seed.runId, stateRoot, identity: side.seed.identity, checkoutRoot: side.seed.checkoutRoot, botId: side.seed.botId, env });
  rmSync(sidePath, { force: true });
  return side.seed.runId;
}

/** The record's view of a tree in use by its run. */
function activeTreeEvidence(tree: BotWorktree, postureSource: WorktreeEvidence['postureSource']): WorktreeEvidence {
  return {
    postureSource,
    baseCommit: tree.baseCommit,
    ...(tree.workCommit !== undefined ? { workCommit: tree.workCommit } : {}),
    links: tree.links,
    createdDirs: tree.createdDirs,
    setupMs: tree.setupMs,
    disposition: 'active',
    keptReason: null,
    detail: [
      `base from ${tree.baseSource ?? 'unknown'}`,
      ...(tree.skipped.length > 0 ? [`not linked: ${tree.skipped.map((entry) => `${entry.path} (${entry.why})`).join(', ')}`] : []),
    ].join('; '),
  };
}

/**
 * Send a terminal record's queued notices. A delivery failure is the
 * delivery's own outcome, recorded on its entry, and never the run's.
 * The delivery object carries quietHours and repeatWindow with its targets,
 * and the escalation time is read from it here.
 */
function deliverTerminal(
  input: RunBotInput,
  stateRoot: string,
  identity: string,
  runId: string | null,
  delivery: Delivery | null = null,
  replyTarget: string | null = null,
): void {
  if (runId === null || !existsSync(recordFile(stateRoot, identity, runId))) return;
  releaseHeldNotices({
    stateRoot,
    identity,
    checkoutRoot: input.checkoutRoot,
    env: input.env ?? process.env,
    ...(input.senders !== undefined ? { senders: input.senders } : {}),
    ...(input.deliveryPlatform !== undefined ? { platform: input.deliveryPlatform } : {}),
  });
  try {
    deliverRecord({
      stateRoot,
      identity,
      runId,
      env: input.env ?? process.env,
      checkoutRoot: input.checkoutRoot,
      escalateAfterMs: delivery?.mode === 'targets' ? delivery.escalateAfterMs ?? null : null,
      delivery,
      replyTarget,
      ...(input.senders !== undefined ? { senders: input.senders } : {}),
      ...(input.deliveryPlatform !== undefined ? { platform: input.deliveryPlatform } : {}),
    });
  } catch {
    // An entry left claimed by a throw reads as an uncertain send; it is never retried.
  }
}

// ───────────────────────────────────────────────────────────────────
// 4. PRECHECK
// ───────────────────────────────────────────────────────────────────

type PrecheckSkip = { cause: 'precheck-failed' | 'precheck-silent'; detail: string };

/** The close facts a watch reading needs, without its stderr or any error text. */
export interface PrecheckObservation {
  code: number | null;
  stdout: string;
  timedOut: boolean;
}

/** The two resolved state pins and the close observation a caller may add. */
export interface PrecheckRunOptions {
  pins?: { stateRoot: string; identity: string };
  onObservation?: (observation: PrecheckObservation) => void;
}

/** Signal a whole process group; one already gone is not an error. */
function signalGroup(pid: number, signal: NodeJS.Signals): void {
  try {
    process.kill(-pid, signal);
  } catch {
    // ESRCH: every member has exited.
  }
}

/**
 * End what a run's own processes left running before a push token exists: the child's group and
 * the postcheck's, each only when its start token was read, so a group number reused by another
 * process is never signalled. On Linux, also every process whose environment still carries this
 * run's marker, which finds one that left the group with setsid. Elsewhere no process's
 * environment can be read without a tool that prints it, so such a process is out of reach.
 */
function endRunLeftovers(runId: string, groups: Array<RunChild | null>): void {
  for (const group of groups) {
    if (group !== null && group.startToken !== null && childGroupAlive(group)) signalGroup(group.pgid, 'SIGKILL');
  }
  if (process.platform !== 'linux') return;
  const marker = Buffer.from(`\0${RUN_MARKER_ENV}=${runId}\0`);
  let names: string[] = [];
  try {
    names = readdirSync('/proc');
  } catch {
    return;
  }
  for (const name of names) {
    if (!/^\d+$/.test(name) || Number(name) === process.pid) continue;
    try {
      const environ = Buffer.concat([Buffer.from('\0'), readFileSync(`/proc/${name}/environ`), Buffer.from('\0')]);
      if (environ.includes(marker)) process.kill(Number(name), 'SIGKILL');
    } catch {
      // A process that ended meanwhile, or one of another user, is not this run's.
    }
  }
}

/**
 * Run the precheck in a process group of its own. A timeout signals only the
 * direct child when the group is shared, so anything the shell left in the
 * background would outlive the check and keep working in the checkout while
 * the run goes on. On timeout the whole group gets SIGTERM, then SIGKILL after
 * a short grace, and the check ends only once its output closes. `onGroup` is told
 * the group while the check runs and null once it ends, so a signal to the run ends it too.
 */
export function runPrecheck(
  command: string,
  cwd: string,
  env: NodeJS.ProcessEnv,
  timeoutMs: number,
  onGroup: (group: RunChild | null) => void = () => {},
  args: readonly string[] = [],
  options: PrecheckRunOptions = {},
): Promise<PrecheckSkip | null> {
  return new Promise((settle) => {
    // Values reach the script as positional parameters, so a path is never spliced into shell text.
    // A precheck reads the tree with git too, so it sees a changed left-out file.
    const precheckEnv = commonEnv(env);
    if (options.pins !== undefined) {
      precheckEnv.SKILLED_BOTS_STATE_ROOT = options.pins.stateRoot;
      precheckEnv.SKILLED_BOTS_IDENTITY = options.pins.identity;
    }
    addGitConfig(precheckEnv, 'core.sparseCheckout', 'true');
    const child = spawn('/bin/sh', ['-c', command, 'sh', ...args], { cwd, env: precheckEnv, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
    if (child.pid !== undefined) {
      onGroup({ pid: child.pid, pgid: child.pid, startToken: null, deadline: new Date(Date.now() + timeoutMs + PRECHECK_KILL_GRACE_MS).toISOString() });
    }
    let stdout = '';
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.resume();
    let timedOut = false;
    let killTimer: NodeJS.Timeout | undefined;
    const timer = setTimeout(() => {
      timedOut = true;
      if (child.pid === undefined) return;
      const pid = child.pid;
      signalGroup(pid, 'SIGTERM');
      killTimer = setTimeout(() => signalGroup(pid, 'SIGKILL'), PRECHECK_KILL_GRACE_MS);
    }, timeoutMs);
    let settled = false;
    const finish = (result: PrecheckSkip | null): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      clearTimeout(killTimer);
      onGroup(null);
      settle(result);
    };
    child.on('error', (error: Error) => finish({ cause: 'precheck-failed', detail: error.message }));
    child.on('close', (code: number | null, signal: NodeJS.Signals | null) => {
      options.onObservation?.({ code, stdout, timedOut });
      if (timedOut) {
        finish({ cause: 'precheck-failed', detail: `timed out after ${timeoutMs} ms; its process group was ended` });
      } else if (code !== 0) {
        finish({ cause: 'precheck-failed', detail: code === null ? `killed by ${String(signal)}` : `exit ${code}` });
      } else if (stdout.includes(PRECHECK_SILENT_MARKER)) {
        finish({ cause: 'precheck-silent', detail: `printed ${PRECHECK_SILENT_MARKER}` });
      } else {
        finish(null);
      }
    });
  });
}

/** Where the spec validator sits under the tree that holds `.skilled`. */
export function specValidatorPath(skilledTree: string): string {
  return join(skilledTree, '.skilled', 'skills', 'system-spec-kit', 'runtime', 'cli', 'spec', 'validate.sh');
}

/**
 * The script the spec postcheck runs: the validator on the bound folder in
 * strict mode. It passes only when all three hold: the validator exits 0, it
 * prints a `RESULT: PASSED` line, and it prints no other `RESULT:` line. A
 * phase parent is validated folder by folder, one RESULT line each and no
 * overall line, so one passed line among failed ones must not pass; and
 * neither the exit status nor the lines alone have always told the truth.
 * Nothing is printed on a pass, so no output can read as a silent skip.
 */
const SPEC_VALIDATE_SCRIPT = [
  'out=$(bash "$1" "$2" --strict 2>&1) || exit 1',
  'printf \'%s\\n\' "$out" | grep -q \'^RESULT: PASSED$\' || exit 1',
  'printf \'%s\\n\' "$out" | grep \'^RESULT: \' | grep -qv \'^RESULT: PASSED$\' && exit 1',
  'exit 0',
].join('; ');

/**
 * A fingerprint of every file under a folder: each relative path with its
 * content hash, in path order. A folder that does not read gives the empty
 * fingerprint, so a run that creates the folder reads as a change.
 */
export function folderFingerprint(folder: string): string {
  const hash = createHash('sha256');
  const walk = (dir: string, prefix: string): void => {
    let entries: string[];
    try {
      entries = readdirSync(dir).sort();
    } catch {
      return;
    }
    for (const name of entries) {
      const path = join(dir, name);
      const rel = prefix === '' ? name : `${prefix}/${name}`;
      let stat;
      try {
        stat = lstatSync(path);
      } catch {
        continue;
      }
      if (stat.isDirectory()) {
        walk(path, rel);
      } else if (stat.isFile()) {
        let digest: string;
        try {
          digest = createHash('sha256').update(readFileSync(path)).digest('hex');
        } catch {
          digest = 'unreadable';
        }
        hash.update(`${rel}\0${digest}\n`);
      }
    }
  };
  walk(folder, '');
  return hash.digest('hex');
}

// ───────────────────────────────────────────────────────────────────
// 5. POST-RUN SCAN
// ───────────────────────────────────────────────────────────────────

/** The prefix a vault row's key carries, so a scan names the secret rather than the row. */
const VAULT_KEY_PREFIX = 'vault:';

/**
 * Every text the scan looks for, built from the known-secret map.
 *
 * Every value also contributes the form a JSON event stream prints, escaped once
 * and twice. A vault row contributes three more encodings a child is likely to
 * print instead of the value itself: the lowercase hex, the unpadded base64 and
 * the URL-encoded form. The hex form is the one the keychain stores, so a bot
 * that reads its own keychain item back prints it.
 *
 * @param known - The values every text is checked against.
 * @returns The forms to scan for, each long enough to be a secret.
 */
function scanForms(known: KnownSecrets): SecretForm[] {
  const forms: SecretForm[] = [];
  const seen = new Set<string>();
  const push = (name: string, value: string): void => {
    if (value.length < MIN_SECRET_LENGTH || seen.has(value)) return;
    seen.add(value);
    forms.push({ name, value });
  };
  for (const [key, value] of known) {
    if (value.length < MIN_SECRET_LENGTH) continue;
    const vault = key.startsWith(VAULT_KEY_PREFIX);
    const name = vault ? key.slice(VAULT_KEY_PREFIX.length) : key;
    push(name, value);
    // The escaped form is how a JSON log stream carries a value that holds a quote or a backslash.
    const escaped = JSON.stringify(value).slice(1, -1);
    push(name, escaped);
    // An event that carries the JSON a tool printed holds the value escaped twice.
    push(name, JSON.stringify(escaped).slice(1, -1));
    if (!vault) continue;
    const bytes = Buffer.from(value, 'utf8');
    push(name, bytes.toString('hex'));
    // The unpadded text is the start of the padded one, so one form matches both.
    push(name, bytes.toString('base64').replace(/=+$/, ''));
    push(name, encodeURIComponent(value));
    // The forms the literal check also knows, uppercase hex and base64url among them, so the two checks agree.
    for (const form of encodedSecretForms(value)) push(name, form);
  }
  return forms;
}

/**
 * Redact one file in place, through a temporary file renamed over it, so a reader
 * never sees a half-written copy.
 *
 * @param path - The file to redact.
 * @param redact - The redaction over the values to look for.
 * @returns The names used, how many stretches were replaced and whether the file was rewritten.
 */
function redactFile(path: string, redact: ReturnType<typeof createSecretRedactor>): { names: string[]; stretches: number; rewritten: boolean } {
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch {
    return { names: [], stretches: 0, rewritten: false };
  }
  // The whole file is read at once, so an encoder's output wrapped over several lines is still one stretch.
  const redacted = redact(text);
  const { names, stretches } = redacted;
  if (stretches === 0) return { names, stretches, rewritten: false };
  const temp = `${path}.${process.pid}.${randomBytes(6).toString('hex')}.tmp`;
  try {
    writeFileSync(temp, redacted.text, { flag: 'wx', mode: statSync(path).mode & 0o777 });
    renameSync(temp, path);
    return { names, stretches, rewritten: true };
  } catch {
    rmSync(temp, { force: true });
    return { names, stretches, rewritten: false };
  }
}

/**
 * Redact every text a run produced: the child's two streams and every file in the
 * run folder and the receipt folder.
 *
 * @param known - The values every text is checked against.
 * @param outcome - The dispatch outcome whose streams are redacted.
 * @param folders - The folders to walk, in the order their places are reported.
 * @param runFolder - The run folder the reported places are relative to.
 * @returns The redacted streams and the cause to record, or null when nothing matched.
 */
function scanRunOutput(known: KnownSecrets, outcome: DispatchOutcome, folders: string[], runFolder: string): { stdout: string; stderr: string; cause: PostRunCause | null } {
  const forms = scanForms(known);
  if (forms.length === 0) return { stdout: outcome.stdout, stderr: outcome.stderr, cause: null };
  const redact = createSecretRedactor(forms);
  const names: string[] = [];
  const places: string[] = [];
  let stretches = 0;
  const stdout = redact(outcome.stdout);
  names.push(...stdout.names);
  stretches += stdout.stretches;
  if (stdout.stretches > 0) places.push('stdout');
  const stderr = redact(outcome.stderr);
  names.push(...stderr.names);
  stretches += stderr.stretches;
  if (stderr.stretches > 0) places.push('stderr');
  for (const folder of folders) {
    // A folder that does not exist is skipped, so a run that wrote no receipt costs nothing.
    const pending = [folder];
    for (let head = 0; head < pending.length; head += 1) {
      const current = pending[head] as string;
      let entries: string[];
      try {
        entries = readdirSync(current);
      } catch {
        continue;
      }
      for (const entry of entries) {
        const path = join(current, entry);
        const stats = lstatSync(path, { throwIfNoEntry: false });
        if (stats === undefined) continue;
        // A link is skipped rather than followed, so a scan never rewrites a file outside the run.
        if (stats.isSymbolicLink()) continue;
        if (stats.isDirectory()) {
          pending.push(path);
          continue;
        }
        if (!stats.isFile()) continue;
        const redacted = redactFile(path, redact);
        if (redacted.stretches === 0) continue;
        names.push(...redacted.names);
        stretches += redacted.stretches;
        places.push(`${relative(runFolder, path)}${redacted.rewritten ? '' : ' (not rewritten)'}`);
      }
    }
  }
  if (stretches === 0) return { stdout: stdout.text, stderr: stderr.text, cause: null };
  return {
    stdout: stdout.text,
    stderr: stderr.text,
    cause: { cause: 'secret-in-output', names: [...new Set(names)].sort(), detail: `${stretches} stretches in ${places.join(', ')}` },
  };
}

/**
 * Redact the final answer after it was decoded from the child's log stream.
 *
 * A JSON event stream carries a value in an escaped form the scan forms may not
 * predict, so the decoded text is checked again with the same forms before
 * anything reads it. Half a surrogate pair becomes U+FFFD, because a strict JSON
 * reader refuses every payload that carries one.
 *
 * @param known - The values every text is checked against.
 * @param answer - The decoded answer text.
 * @returns The redacted answer, the names used and how many stretches were replaced.
 */
function scanAnswer(known: KnownSecrets, answer: string): { text: string; names: string[]; stretches: number } {
  const forms = scanForms(known);
  const scanned = forms.length === 0 ? { text: answer, names: [], stretches: 0 } : createSecretRedactor(forms)(answer);
  return { ...scanned, text: scanned.text.replace(/\p{Surrogate}/gu, '\ufffd') };
}

/** The longest action a card shows, in UTF-8 bytes. */
const ACTION_BYTES_MAX = 16 * 1024;

/**
 * Why the run after the answer could not be told about the action, or null when it can. That run's prompt is built here
 * once with a yes and once with the longest no, because a question that cannot be handed on must not be asked.
 */
function actionTooLong(item: NeedsYouItem): string | null {
  const action = itemAction(item);
  if (action === null) return null;
  const bytes = Buffer.byteLength(action, 'utf8');
  if (bytes > ACTION_BYTES_MAX) return `the action holds ${bytes} of ${ACTION_BYTES_MAX} bytes`;
  const answers = [{ text: 'approve', scope: 'once' }, { text: 'x'.repeat(ANSWER_TEXT_MAX), scope: 'deny' }] as const;
  for (const { text, scope } of answers) {
    const grants = item.grants === undefined || item.grants === null ? null : { ...item.grants, scope };
    const next = buildResumedPrompt({ ...item, answer: { text, scope, answeredAt: item.createdAt }, grants });
    if (!next.ok) return next.reason;
    const fitted = checkPromptBudget(next.value, 'the prompt after the answer', (item.conversationId ?? '') !== '');
    if (!fitted.ok) return fitted.detail ?? fitted.reason;
  }
  return null;
}

/**
 * Build the stored questions of one batch from its parsed blocks. Each block
 * is classified on its own canonical arguments, so an empty argument set
 * counts as no action shown. A block that asks for approval refuses the
 * batch in this stage, because its binding needs per-question digests and
 * nonces that this stage does not spend. A fixed question refuses it too.
 * A block outside the stored bounds refuses it as well, so a bot author
 * error never reaches the item writer as a hub failure.
 *
 * @returns The stored questions in print order, or the refusal naming its block.
 */
function parkedBatchQuestions(blocks: readonly DecisionQuestion[]): Result<ParkedQuestion[]> {
  const questions: ParkedQuestion[] = [];
  for (let index = 0; index < blocks.length; index += 1) {
    const block = blocks[index] as DecisionQuestion;
    let canonical: string;
    try {
      canonical = canonicalArguments(block.args);
    } catch (error: unknown) {
      if (error instanceof CanonicalArgumentsError) return { ok: false, reason: 'args-invalid', detail: `block ${index + 1}: ${error.message}. Fix that block and run the bot again` };
      throw error;
    }
    if (block.question.length < 1 || block.question.length > QUESTION_TEXT_MAX) {
      return { ok: false, reason: 'args-invalid', detail: `block ${index + 1}: the question holds ${block.question.length} characters and the bound is ${QUESTION_TEXT_MAX}. Shorten that question to the bound. Run the bot again` };
    }
    if (block.options !== null) {
      if (block.options.length < 1 || block.options.length > QUESTIONS_MAX) {
        return { ok: false, reason: 'args-invalid', detail: `block ${index + 1}: the options hold ${block.options.length} entries and the bound is ${QUESTIONS_MAX}. Reduce the options to the bound. Run the bot again` };
      }
      const labels = block.options.map((option) => option.label);
      if (labels.some((label) => label.length < 1 || label.length > OPTION_LABEL_MAX)) {
        return { ok: false, reason: 'args-invalid', detail: `block ${index + 1}: an option label is outside the bound of ${OPTION_LABEL_MAX} characters. Fix that label to the bound. Run the bot again` };
      }
      if (new Set(labels).size !== labels.length) {
        return { ok: false, reason: 'args-invalid', detail: `block ${index + 1}: an option label repeats. Give each option a different label. Run the bot again` };
      }
    }
    const asks = asksOf({
      question: block.question,
      options: block.options === null ? null : block.options.map((option) => option.label),
      action: canonical === '{}' ? null : canonical,
    });
    if (blocks.length > 1 && asks === 'approval') {
      return { ok: false, reason: 'args-invalid', detail: `block ${index + 1} asks for approval, so it cannot park in a batch. Print one approval block alone until batch approvals land` };
    }
    if (blocks.length > 1 && isSettledQuestion(block.question)) {
      return { ok: false, reason: 'args-invalid', detail: `block ${index + 1} is a fixed question. Print that question alone` };
    }
    questions.push({ id: `q${index + 1}`, text: block.question, required: true, options: block.options, asks });
  }
  return { ok: true, value: questions };
}

/** The longest config value a notice shows. */
const CONFIG_VALUE_MAX = 500;

/** One entry of the repository's own config. `name` is what a notice shows, which leaves out a part a bot could choose. */
interface CheckoutConfigValue {
  name: string;
  key: string;
  value: string;
}

/** The repository's own config, or null when git cannot list it. Listing it runs nothing. */
function checkoutConfigValues(checkoutRoot: string, env: NodeJS.ProcessEnv): CheckoutConfigValue[] | null {
  const gitEnv: NodeJS.ProcessEnv = { ...env };
  for (const key of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_COMMON_DIR']) delete gitEnv[key];
  const listed = spawnSync('git', ['-C', checkoutRoot, 'config', '--local', '--includes', '--list', '-z'], { encoding: 'utf8', env: gitEnv, timeout: 30_000 });
  if (listed.status !== 0) return null;
  return listed.stdout.split('\0').filter((entry) => entry !== '').map((entry) => {
    const cut = entry.indexOf('\n');
    const key = cut === -1 ? entry : entry.slice(0, cut);
    return { name: configKeyName(key), key, value: cut === -1 ? '' : entry.slice(cut + 1) };
  });
}

/**
 * The old and the new value of each changed key, cleaned of stored secrets and of the logins git config may hold. Two
 * branches share one shown name, so only the entries that are not in both lists are named.
 */
function changedKeyValues(names: readonly string[], before: readonly CheckoutConfigValue[] | null, after: readonly CheckoutConfigValue[] | null, known: KnownSecrets): ChangedKey[] {
  const clean = (value: string): string => {
    const text = scanAnswer(known, value).text.replace(/:\/\/[^/@\s]+@/g, '://[redacted: login]@');
    if (findSecretLiteral(text, known) !== null) return '[redacted: secret]';
    // The cut can fall inside a surrogate pair, and half of one breaks the inbox for a strict JSON reader.
    return text.length > CONFIG_VALUE_MAX ? `${text.slice(0, CONFIG_VALUE_MAX).replace(/\p{Surrogate}/gu, '\ufffd')}…` : text;
  };
  const only = (name: string, list: readonly CheckoutConfigValue[], other: readonly CheckoutConfigValue[]): string[] =>
    list.filter((entry) => entry.name === name && !other.some(({ key, value }) => key === entry.key && value === entry.value)).map(({ value }) => (name.endsWith('.extraheader') ? '[redacted: header]' : clean(value)));
  return names.map((name) => {
    const old = before === null || after === null ? [] : only(name, before, after);
    const now = only(name, after ?? [], before ?? []);
    // Without the old list nobody can say which of several entries is the new one.
    const shown = before === null && now.length > 1 ? `one of ${now.join(', ')}` : now.join(', ');
    return { key: name, before: old.length === 0 ? null : old.join(', '), after: shown };
  });
}

/**
 * The builder's error text as a record may keep it: one bounded line with no known secret.
 *
 * The text quotes the bot's own definition and, for an inherited inline config that does not
 * parse, the characters around the fault. Those can be part of a provider key the scan cannot
 * know, so the parser's quote is dropped whole.
 *
 * @param known - The values the text is checked against.
 * @param detail - The builder's error text.
 * @returns The text to record.
 */
function commandInvalidDetail(known: KnownSecrets, detail: string): string {
  const unquoted = detail.replace(/not valid JSON \(.*$/s, 'not valid JSON');
  const line = scanAnswer(known, unquoted).text.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]+/g, ' ').trim();
  return line.slice(0, COMMAND_INVALID_DETAIL_MAX);
}

/**
 * The final answer of a recorded run, read back from its run folder for a reader such as
 * `bots runs show`. The stdout log is the copy the post-run scan already redacted, and the
 * decoded answer is checked again against every stored value, as the run itself checked it,
 * because decoding a JSON stream can turn an escaped value back into the stored one.
 *
 * @returns The answer text, or null when the run left no output or the secret store does not read.
 */
export function readRunAnswer(stateRoot: string, record: RunRecord, env: NodeJS.ProcessEnv): string | null {
  if (record.exit.reason !== (STOP.converged as string) && record.exit.reason !== AWAITING_DECISION) return null;
  let output: string;
  try {
    output = readFileSync(join(record.evidence.runFolder, 'stdout.log'), 'utf8');
  } catch {
    return null;
  }
  const kind = record.posture.executorKind as ExecutorKind;
  let decoded: string | null;
  try {
    decoded = runAnswerText(kind, record.outputFormat, output, join(record.evidence.runFolder, FINAL_ANSWER_FILE));
  } catch {
    decoded = output;
  }
  if (decoded === null) return null;
  const known = collectAllKnownSecrets(env, record.identity.repositoryPath, stateRoot, record.identity.repository);
  if (!known.ok) return null;
  return scanAnswer(known.value, decoded).text;
}

// ───────────────────────────────────────────────────────────────────
// 6. RUN
// ───────────────────────────────────────────────────────────────────

function declaredPosture(definition: BotDefinition | null, config: RepoConfig): HonoredPosture {
  return {
    isolation: (definition?.posture.isolation ?? config.defaultIsolation) as HonoredPosture['isolation'],
    sandbox: definition?.posture.sandbox ?? null,
    executorKind: definition?.runtime.kind ?? 'unknown',
    model: typeof definition?.runtime.model === 'string' ? definition.runtime.model : null,
    apps: [],
    secretsUsed: [],
    // A killed run is closed from the seed written before the posture is judged, so the opt-out stands in it from the start.
    ...(definition?.lockedStart === false ? { lockedStart: false as const } : {}),
  };
}

/** The kept reason of a tree its run left for the run that resumes it. */
const AWAITING_DECISION_KEPT_REASON = AWAITING_DECISION;

/** What a resume learns from the record of the run it continues. */
interface ParkedTree {
  tree: BotWorktree;
  postureSource: WorktreeEvidence['postureSource'];
}

/**
 * Decide which tree a resumed run works in, from the parked run's own
 * record and never from the definition alone: the parked work is wherever
 * that run left it. A worktree bot whose parked run kept no tree, or a
 * shared bot whose parked run kept one, is refused, because either way the
 * resume would work somewhere the parked work is not.
 *
 * @returns The parked tree, null for a resume that works in the checkout, or a refusal.
 */
function parkedTreeFor(
  context: BotContext,
  item: NeedsYouItem,
  wantsTree: boolean,
): { ok: true; value: ParkedTree | null } | { ok: false; cause: RefusalCause; detail: string } {
  const parked = readRunRecord(context.stateRoot, context.identity, item.runId);
  if (!parked.ok) {
    // Without the parked record nothing says where the parked work is, so only a shared resume may go on.
    if (!wantsTree) return { ok: true, value: null };
    return { ok: false, cause: 'parked-worktree-missing', detail: `the parked run's record does not read (${parked.reason})` };
  }
  const { evidence } = parked.value.record;
  const kept = evidence.worktree ?? null;
  if (kept === null) {
    if (!wantsTree) return { ok: true, value: null };
    return { ok: false, cause: 'resume-posture-changed', detail: 'the parked run used no worktree; the definition now declares one' };
  }
  if (!wantsTree) {
    return { ok: false, cause: 'resume-posture-changed', detail: `the parked run worked in ${evidence.worktreePath ?? 'a worktree'}; the definition no longer declares one` };
  }
  if (kept.disposition !== 'kept' || kept.keptReason !== AWAITING_DECISION_KEPT_REASON || evidence.worktreePath === null || evidence.branch === null) {
    return { ok: false, cause: 'parked-worktree-missing', detail: `the parked run's tree was ${kept.disposition}${kept.keptReason !== null ? ` (${kept.keptReason})` : ''}, not kept for its answer` };
  }
  return {
    ok: true,
    value: {
      postureSource: kept.postureSource,
      tree: {
        path: evidence.worktreePath,
        branch: evidence.branch,
        baseSource: null,
        baseCommit: kept.baseCommit ?? '',
        // Without it an unchanged tree would end by the merged check, which refuses a pull request head's branch.
        ...(kept.workCommit !== undefined ? { workCommit: kept.workCommit } : {}),
        links: kept.links,
        createdDirs: kept.createdDirs,
        skipped: [],
        setupMs: 0,
      },
    },
  };
}

/** Join a kept detail with a failed mark clearing. A failed clearing keeps the copy and says so. */
function keptDetail(detail: string | null, failed: string | null): string | null {
  const parts = [detail, failed].filter((part): part is string => part !== null && part !== '');
  return parts.length === 0 ? null : parts.join('; ');
}

/**
 * Settle a tree a refusal leaves before any child ran. A resumed tree goes back to waiting with
 * its item, and a fresh one is finished by the normal rules, so no refusal records a tree as active.
 */
function settleUnusedTree(
  seed: RecordSeed,
  tree: BotWorktree | null,
  resumed: boolean,
  checkoutRoot: string,
  env: NodeJS.ProcessEnv,
): void {
  if (tree === null || !seed.evidence.worktree) return;
  if (resumed) {
    const failed = clearSkipWorktreeForPresentFiles(tree.path, env);
    seed.evidence.worktree = { ...seed.evidence.worktree, disposition: 'kept', keptReason: AWAITING_DECISION_KEPT_REASON, detail: keptDetail(seed.evidence.worktree.detail, failed) };
  } else {
    const finished = finishBotWorktree(checkoutRoot, tree, env);
    const detail = [seed.evidence.worktree.detail, finished.detail].filter((part): part is string => part !== null && part !== '').join('; ');
    seed.evidence.worktree = { ...seed.evidence.worktree, disposition: finished.disposition, keptReason: finished.keptReason, detail: detail === '' ? null : detail };
  }
  observe(seed, 'worktree', seed.evidence.worktree.disposition, { reason: seed.evidence.worktree.keptReason });
}

/**
 * Restore a reopened tree's UTCP config when it differs from the checkout's, which is what a
 * run killed before its restore leaves behind. The tree's own git index says what the file
 * should hold, so no marker file is needed. A file the index does not track was left by a run,
 * so it is removed.
 */
function restoreOrphanedUtcpConfig(checkoutRoot: string, treePath: string, env: NodeJS.ProcessEnv): Result<null> {
  const read = (path: string): string | null => (existsSync(path) ? readFileSync(path, 'utf8') : null);
  const treeFile = join(treePath, UTCP_CONFIG_NAME);
  const entry = lstatSync(treeFile, { throwIfNoEntry: false });
  if (entry !== undefined && !entry.isFile()) rmSync(treeFile, { recursive: true, force: true });
  if (read(treeFile) === read(join(checkoutRoot, UTCP_CONFIG_NAME))) return { ok: true, value: null };
  const gitEnv: NodeJS.ProcessEnv = { ...env };
  for (const key of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_COMMON_DIR']) delete gitEnv[key];
  const git = (args: string[]) => spawnSync('git', ['-C', treePath, '-c', 'core.sparseCheckout=true', ...args], { encoding: 'utf8', env: gitEnv, timeout: 30_000 });
  const tracked = git(['ls-files', '--error-unmatch', '--', UTCP_CONFIG_NAME]);
  if (tracked.status === 1) {
    rmSync(treeFile, { force: true });
    return { ok: true, value: null };
  }
  const restored = tracked.status === 0 ? git(['checkout', '--', UTCP_CONFIG_NAME]) : tracked;
  if (restored.status !== 0) {
    return { ok: false, reason: 'utcp-config-unrestored', detail: (restored.stderr ?? '').trim() || 'git did not restore the file' };
  }
  return { ok: true, value: null };
}

/** The line every prompt this runtime composes names its spec folder on, which gives a parked prompt a fixed place for the working-place line. */
const SPEC_FOLDER_LINE_START = 'Bound spec folder: ';

/**
 * Whether the run after a grant's own answer could be told it. A plain question shows no action, so nothing measured
 * its prompt when it parked, and a grant that answers one too long would leave it answered with a run that is refused.
 */
function grantedPromptFits(item: NeedsYouItem): Result<string> {
  const text = itemAsks(item) === 'approval' ? 'approve' : 'yes';
  const next = buildResumedPrompt({ ...item, answer: { text, scope: 'once', answeredAt: item.createdAt } });
  if (!next.ok) return next;
  return checkPromptBudget(next.value, 'the prompt after the answer', (item.conversationId ?? '') !== '');
}

/**
 * Give a parked prompt the current working-place line. A prompt parked before
 * the line existed gains it after its spec-folder line. A parked line naming
 * the same directory is replaced, because a resume always has a new run folder
 * and a shared checkout's branch may have moved. A line naming another
 * directory is refused, because the child would be told to work where it does
 * not start. The line is placed by position and never by replacing body text.
 */
function placeWorkingLine(prompt: string, place: WorkingPlace): Result<string> {
  const current = workingPlaceLine(place);
  const lines = prompt.split('\n');
  const at = lines.findIndex((line) => line.startsWith(WORKING_PLACE_PREFIX));
  if (at === -1) {
    const specAt = lines.findIndex((line) => line.startsWith(SPEC_FOLDER_LINE_START));
    lines.splice(specAt === -1 ? 1 : specAt + 1, 0, current);
    return { ok: true, value: lines.join('\n') };
  }
  const parked = lines[at] as string;
  const cut = parked.indexOf(WORKING_PLACE_FOLDER_MARKER);
  const parkedPlace = cut === -1 ? parked : parked.slice(0, cut);
  const placeHead = `${WORKING_PLACE_PREFIX}${place.path}`;
  if (parkedPlace !== placeHead && !parkedPlace.startsWith(`${placeHead}${WORKING_PLACE_BRANCH_CLAUSE}`)) {
    return { ok: false, reason: 'the parked prompt names another working place' };
  }
  lines[at] = current;
  return { ok: true, value: lines.join('\n') };
}

/**
 * Give a parked prompt the end time this run was told. A parked line is replaced wherever it sits,
 * matched by its prefix, because the resumed run is killed on its own bound and the parked time is
 * now the wrong one to plan against. A prompt parked before the line existed gains it after the
 * working-place line, which the same resume has just settled. A prompt that never held one and has
 * no working-place line either gets it near the top, so no run is dispatched without a bound.
 */
function placeRunEndLine(prompt: string, endsAt: string, boundMinutes: number): string {
  const current = runEndLine(endsAt, boundMinutes);
  const lines = prompt.split('\n');
  const at = lines.findIndex((line) => line.startsWith(RUN_END_PREFIX));
  if (at !== -1) {
    lines[at] = current;
    return lines.join('\n');
  }
  const place = lines.findIndex((line) => line.startsWith(WORKING_PLACE_PREFIX));
  lines.splice(place === -1 ? 2 : place + 1, 0, current);
  return lines.join('\n');
}

/**
 * The harness session of an interrupted run a recovery reopens. A record that names its session
 * gives it when the kind and folder match. A run killed before its record was written has none,
 * and its session id is the one derived from its run id, the same id it was started under.
 */
function recoveredHarnessSession(context: BotContext, interruptedRunId: string, kind: string, workDir: string): { kind: string; id: string; folder: string } | null {
  if (!isSafeSegment(interruptedRunId)) return null;
  const read = readRunRecord(context.stateRoot, context.identity, interruptedRunId);
  if (!read.ok) return { kind, id: sessionIdFor(interruptedRunId), folder: workDir };
  const session = read.value.record.harnessSession;
  if (session === undefined) return null;
  return { kind: session.kind, id: session.id, folder: read.value.record.evidence.worktreePath ?? read.value.record.identity.repositoryPath };
}

/**
 * The continuation series a run belongs to: the key of the queued continuation it was, or, for
 * the resume of a parked run, the series that parked run belonged to, or a series rooted at the
 * parked run when it was the first of one. A resume therefore never starts a fresh count.
 */
function continuationSeries(context: BotContext, request: RunRequest, resumeItem: NeedsYouItem | null): { root: string; count: number } | null {
  if (request.kind === 'queued') return request.source === CONTINUE_SOURCE ? parseContinueKey(request.eventKey) : null;
  if (request.kind !== 'resume' || resumeItem === null) return null;
  const parked = readRunRecord(context.stateRoot, context.identity, resumeItem.runId);
  if (!parked.ok) return null;
  return parseContinueKey(parked.value.record.request.eventKey) ?? { root: resumeItem.runId, count: 0 };
}

/** The harness session a parked run's child ran in and the folder it worked in, or null when its record names none. */
function parkedHarnessSession(context: BotContext, parkedRunId: string): { kind: string; id: string; folder: string } | null {
  const parked = readRunRecord(context.stateRoot, context.identity, parkedRunId);
  if (!parked.ok) return null;
  const session = parked.value.record.harnessSession;
  if (session === undefined) return null;
  return { kind: session.kind, id: session.id, folder: parked.value.record.evidence.worktreePath ?? parked.value.record.identity.repositoryPath };
}

function loadResumeItem(context: BotContext, botId: string, itemId: string): Result<NeedsYouItem> {
  if (!isSafeSegment(itemId)) return { ok: false, reason: 'item-id-invalid' };
  const item = readNeedsYouItem(context.stateRoot, context.identity, itemId);
  if (!item.ok) return item;
  if (item.value.botId !== botId) return { ok: false, reason: 'item-bot-mismatch' };
  const state = needsYouState(item.value);
  if (state !== 'answered') return { ok: false, reason: `item-${state}` };
  return item;
}

/** The class of an error thrown inside a run: a system call failure is the environment's, anything else the runner's own. */
function thrownClass(error: unknown): FailureClass {
  const code = (error as NodeJS.ErrnoException | null)?.code;
  return typeof code === 'string' && /^E[A-Z]+$/.test(code) ? 'environment' : 'hub';
}

/**
 * Close a run that threw. A record already written for the run stands, so a
 * run keeps exactly one record whatever point the throw came from.
 */
async function closeThrownRun(stateRoot: string, seed: RecordSeed, leaseNonce: string | null, error: unknown): Promise<RunOutcome> {
  const failureClass = thrownClass(error);
  const path = recordFile(stateRoot, seed.identity, seed.runId);
  if (existsSync(path)) {
    return { kind: 'failed', reason: 'runner-error', class: failureClass, runId: seed.runId, recordPath: path, recursionGuard: false };
  }
  observe(seed, 'terminal', 'stopped', { reason: 'runner-error' });
  const terminal = await writeTerminal(
    stateRoot,
    buildRecord(
      stateRoot,
      seed,
      { reason: 'runner-error', class: failureClass, needsYouItemId: null, refusal: null },
      { leaseNonce, resultEventId: null, iterations: null, elapsedMs: null },
    ),
  );
  if (terminal.leaseFenced) {
    return { kind: 'failed', reason: 'lease-fenced', class: 'environment', runId: seed.runId, recordPath: terminal.recordPath, recursionGuard: false };
  }
  return { kind: 'failed', reason: 'runner-error', class: failureClass, runId: seed.runId, recordPath: terminal.recordPath, recursionGuard: false };
}

/** The exit of a run its own process was signalled out of: the environment's doing, never the bot's. */
function runnerKilledExit(signal: NodeJS.Signals): RunRecord['exit'] {
  return { reason: RUNNER_KILLED, class: 'environment', needsYouItemId: null, refusal: null, detail: signal };
}

/** Close a run that a signal ended before its child started, or before its flow could close it. */
async function closeSignalledRun(stateRoot: string, seed: RecordSeed, signal: NodeJS.Signals, leaseNonce: string | null): Promise<RunOutcome> {
  observe(seed, 'terminal', 'stopped', { reason: RUNNER_KILLED, detail: signal });
  const terminal = await writeTerminal(
    stateRoot,
    buildRecord(stateRoot, seed, runnerKilledExit(signal), { leaseNonce, resultEventId: null, iterations: 0, elapsedMs: null }),
  );
  if (terminal.leaseFenced) {
    return { kind: 'failed', reason: 'lease-fenced', class: 'environment', runId: seed.runId, recordPath: terminal.recordPath, recursionGuard: false };
  }
  return { kind: 'failed', reason: RUNNER_KILLED, class: 'environment', runId: seed.runId, recordPath: terminal.recordPath, recursionGuard: false };
}

/**
 * Close a run that threw. A run whose process was signalled threw because the signal was ending it,
 * so it is closed as killed and the drain does not run it again; any other throw is the runner's.
 * A record already written for the run stands either way.
 */
async function closeFailedRun(stateRoot: string, seed: RecordSeed, leaseNonce: string | null, error: unknown, signal: NodeJS.Signals | null): Promise<RunOutcome> {
  if (signal === null || existsSync(recordFile(stateRoot, seed.identity, seed.runId))) return closeThrownRun(stateRoot, seed, leaseNonce, error);
  return closeSignalledRun(stateRoot, seed, signal, leaseNonce);
}

/** The lease a run holds, with what freeing it takes. */
interface HeldLease {
  lease: string;
  sidePath: string;
  nonce: string | null;
  stopHeartbeat: () => void;
  /** Release a shared lease through the state service; absent for the local pid lease. */
  releaseShared?: () => Promise<void>;
  /** Queue fallbacks for unacknowledged steers, before and after the side file goes. */
  sweepSteers?: () => void;
}

/** Free a run's lease: its heartbeat, its own stop request, its side file and the lease itself. */
async function releaseRunLease(held: HeldLease, runId: string): Promise<void> {
  activeSharedFences.delete(runId);
  held.stopHeartbeat();
  try {
    // A stop request names one run, so this run's own is removed with it and no later run reads it.
    if (readStopRequest(held.lease, runId) !== null) rmSync(stopFile(held.lease), { force: true });
  } catch {
    // A stop file left behind names a run that has ended, so no later run reads it as its own.
  }
  // Without its side file a killed run can no longer be named, so what waits
  // now is queued while a next run could still sweep for this one.
  try {
    held.sweepSteers?.();
  } catch {
    // A failed sweep must not keep the lease from being freed below.
  }
  try {
    rmSync(held.sidePath, { force: true });
  } catch {
    // A side file that cannot be removed must not keep the lease held.
  }
  // After the side file is gone a late steer line is caught here. One
  // appended later reads as a gone run to the verb that sent it.
  try {
    held.sweepSteers?.();
  } catch {
    // A failed sweep must not keep the lease from being freed below.
  }
  if (held.releaseShared !== undefined) {
    try {
      await held.releaseShared();
    } catch {
      // An unreachable service leaves the lease to its 90 s term; the run itself has ended.
    }
    return;
  }
  releaseLoopLock(held.lease, process.pid, held.nonce ?? undefined);
}

/**
 * The SIGTERM and SIGHUP handler of one run, live from the run's seed until the run has closed.
 * Unwatched, such a signal ends the process at once: the run has no record until a later run
 * reclaims its lease and closes it as unknown, and on macOS its executor child, which leads a
 * process group of its own, works on until its deadline because launchd ends only the job's own
 * group. Watched, the signal ends the run's current child group, the run records itself as
 * `runner-killed` and frees its lease, and then the signal goes on and ends the process.
 */
interface RunSignalWatch {
  /** Aborted when a signal ends the run, so the run's dispatch stops its child at once. */
  readonly ending: AbortSignal;
  /** The signal that ended the run, or null while none has. */
  caught(): NodeJS.Signals | null;
  /** Name the process group the run's current child leads, or null once that child has exited. */
  child(group: RunChild | null): void;
  /** Hand over the lease the run now holds, so a run that cannot close in time still frees it. */
  hold(held: HeldLease): void;
  /** Free the held lease, once: by the run's own flow, or by the handler for a run that could not. */
  release(): Promise<void>;
  /** The run has written its record and freed its lease. Removes the handlers, or once a signal was caught, lets it go on. */
  close(): void;
}

// The listeners run handlers add, so a handler can tell them from a listener the process added for itself.
const runSignalListeners = new WeakSet<object>();

/**
 * Whether the process added a listener of its own for a signal. A command that runs a bot inside
 * a longer life, such as a chat send, decides itself what that signal does to its run, so a run
 * handler leaves the signal to it. A token hold's listener only removes its file, so it is not one.
 */
function signalOwnedElsewhere(signal: NodeJS.Signals): boolean {
  return process.listeners(signal).some((listener) => !runSignalListeners.has(listener) && !isRunTokenListener(listener));
}

/**
 * Watch one run for SIGTERM and SIGHUP. A caught signal ends the run's current child group, SIGTERM
 * and then SIGKILL after the dispatch's own grace, waits for the run to close itself, and closes it
 * when it has not within a short bound. A second signal while that goes on changes nothing. The
 * first catch marks the whole process as stopping, so no new run, drain claim or token hold starts
 * in it. Once the run is closed, the handlers come off and the signal is raised again whenever only
 * run handlers and token holds are left to hear it, so the last of them ends the process with the
 * signal's own status. A hold's listener removes its file and raises it only when nothing else
 * listens, so inside a run it leaves the ending to the run.
 */
function watchRunSignals(stateRoot: string, seed: RecordSeed, env: NodeJS.ProcessEnv): RunSignalWatch {
  const ending = new AbortController();
  const listeners = new Map<NodeJS.Signals, () => void>();
  let caught: NodeJS.Signals | null = null;
  let group: RunChild | null = null;
  let held: HeldLease | null = null;
  let closed = false;
  let handled = false;
  let passed = false;
  const detach = (): void => {
    for (const [signal, listener] of listeners) process.removeListener(signal, listener);
    listeners.clear();
  };
  // The signal goes on whenever only run handlers and token holds are left to hear it. Another
  // run's handler then ends that run and passes the signal on in turn, and a hold removes its file
  // and does the same, so the last of them ends the process. A listener the process added for
  // itself keeps the signal, as it did before the run began.
  const passOn = (): void => {
    if (passed) return;
    passed = true;
    detach();
    if (caught !== null && !signalOwnedElsewhere(caught)) process.kill(process.pid, caught);
  };
  const release = (): Promise<void> => {
    const lease = held;
    held = null;
    if (lease === null) return Promise.resolve();
    return releaseRunLease(lease, seed.runId);
  };
  // Wait for a shared lease's HTTP release, but never hold the re-raised signal past the close bound.
  const releaseWithinClose = async (): Promise<void> => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    try {
      await Promise.race([
        release(),
        new Promise<void>((resolve) => {
          timer = setTimeout(resolve, SIGNAL_CLOSE_MS);
          timer.unref?.();
        }),
      ]);
    } finally {
      if (timer !== null) clearTimeout(timer);
    }
  };
  // The run's flow is waiting on something that has not ended, so the handler closes the run in
  // its place: the record, unless the flow wrote one, then the lease. A record that cannot be
  // written still leaves the lease freed and says so in one line.
  const closeInPlace = async (signal: NodeJS.Signals): Promise<void> => {
    try {
      if (!existsSync(recordFile(stateRoot, seed.identity, seed.runId))) {
        const tree = seed.evidence.worktree;
        if (tree !== undefined && tree !== null && tree.disposition === 'active') {
          // The child may have stopped mid-edit, so the tree is kept for the operator, never removed.
          const failed = seed.evidence.worktreePath === null ? null : clearSkipWorktreeForPresentFiles(seed.evidence.worktreePath, env);
          seed.evidence.worktree = { ...tree, disposition: 'kept', keptReason: RUNNER_KILLED, detail: failed };
        }
        const closedRun = await closeSignalledRun(stateRoot, seed, signal, held?.nonce ?? null);
        if (closedRun.recordPath === null) process.stderr.write(`bots: ${seed.botId} run ${seed.runId} was killed by ${signal} and its record could not be written\n`);
      }
    } catch (error: unknown) {
      process.stderr.write(`bots: ${seed.botId} run ${seed.runId} was killed by ${signal} and its record could not be written: ${error instanceof Error ? error.message : String(error)}\n`);
    }
    signalClosedRuns.add(seed.runId);
    await releaseWithinClose();
  };
  const handle = async (signal: NodeJS.Signals): Promise<void> => {
    try {
      if (group !== null) await endChildGroup(group, DISPATCH_KILL_GRACE_MS);
      const until = Date.now() + SIGNAL_CLOSE_MS;
      while (!closed && Date.now() < until) await new Promise((resolve) => setTimeout(resolve, 50));
      if (!closed) await closeInPlace(signal);
    } finally {
      handled = true;
      passOn();
    }
  };
  for (const signal of RUNNER_SIGNALS) {
    const listener = (): void => {
      if (caught !== null || signalOwnedElsewhere(signal)) return;
      caught = signal;
      // The process is on its way out, so no run, drain pass or token hold starts in it from here.
      markProcessStopping(signal);
      ending.abort(signal);
      void handle(signal);
    };
    listeners.set(signal, listener);
    runSignalListeners.add(listener);
    process.on(signal, listener);
  }
  return {
    ending: ending.signal,
    caught: () => caught,
    child: (next) => {
      group = next;
    },
    hold: (next) => {
      held = next;
    },
    release,
    close: () => {
      closed = true;
      if (caught === null) detach();
      else if (handled) passOn();
    },
  };
}

/**
 * Run one bot once.
 *
 * @returns The outcome: a refusal before dispatch, a run failure, a
 *   completed run or a run parked as `awaiting-decision`.
 */
export async function runBot(input: RunBotInput): Promise<RunOutcome> {
  // A process already told to end starts no run, and leaves no record: the request that asked for it is untouched.
  const stopping = processStopping();
  if (stopping !== null) {
    return { kind: 'refused', cause: 'process-stopping', detail: `the process was told to end by ${stopping}`, runId: null, recordPath: null, itemId: null };
  }
  const env = input.env ?? process.env;
  const request: RunRequest = input.request ?? { kind: 'manual' };
  const minuteMs = input.minuteMs ?? MINUTE_MS;

  const resolved = resolveBotContext({ checkoutRoot: input.checkoutRoot, skilledTree: input.skilledTree, env: input.resolveEnv ?? env });
  // A job honours its installed pin rather than comparing it, so context resolution never reports a
  // mismatch here: that refusal belongs to the shell guard the CLI runs before it calls the runner.
  if (!resolved.ok) {
    return { kind: 'refused', cause: 'identity-unknown', detail: resolved.reason, runId: null, recordPath: null, itemId: null };
  }
  const context = resolved.value;
  // A push token left by a run that was killed or lost its host goes before any new run starts.
  sweepRunTokens(context.stateRoot, context.identity);
  sweepConfigBaselines(context.stateRoot, context.identity);
  if (!isSafeSegment(input.botId)) {
    return { kind: 'refused', cause: 'definition-missing', detail: 'bot-id-invalid', runId: null, recordPath: null, itemId: null };
  }

  // An unknown id has no definition digest to key a record by, so it writes none.
  const path = definitionPath(context.checkoutRoot, input.botId);
  let bytes: Buffer;
  try {
    bytes = readFileSync(path);
  } catch {
    return { kind: 'refused', cause: 'definition-missing', detail: path, runId: null, recordPath: null, itemId: null };
  }
  const definitionDigest = digestOf(bytes);
  // Parsed from the bytes just hashed, so the approval check and the run see one definition.
  const parsed = parseDefinition(bytes.toString('utf8'));
  const definition = parsed.ok ? parsed.value : null;

  const runId = newRunId();
  const runFolder = resolveRunFolder({ skilledTree: context.skilledTree, identity: context.identity, runId });
  if (!runFolder.ok) {
    return { kind: 'refused', cause: 'run-folder-refused', detail: runFolder.reason, runId: null, recordPath: null, itemId: null };
  }
  ensureIdentityState(context.stateRoot, context.identity);
  const evidence = evidenceFor(runFolder.value, receiptFolder(context.stateRoot, context.identity, runId));

  // A scheduled fire carries the job's marker, and a queued or resume run is only started by the drain, so both run under a job's environment where the pinned operator is the actor. A run a person types is the OS user or --as.
  const scheduled = env[SCHEDULED_FIRE_ENV] === '1' || request.kind === 'scheduled' || request.kind === 'queued' || request.kind === 'resume';
  const resolvedActor = resolveActor({ as: input.actor ?? null, env, scheduled });

  const seed: RecordSeed = {
    identity: context.identity,
    checkoutRoot: context.checkoutRoot,
    botId: input.botId,
    runId,
    definitionDigest,
    requestId: request.kind === 'queued' || request.kind === 'resume' ? request.requestId : null,
    resumedItemId: request.kind === 'resume' ? request.itemId : null,
    firedSlot: request.kind === 'queued' ? request.firedSlot : null,
    eventKey: request.kind === 'queued' ? request.eventKey ?? null : null,
    ...(request.kind === 'queued' && request.recoveryOf !== undefined ? { recoveryOf: request.recoveryOf } : {}),
    ...(request.kind === 'queued' && request.injectionWarnings !== undefined ? { injectionWarnings: request.injectionWarnings } : {}),
    source: request.kind === 'queued' ? request.source : request.kind === 'scheduled' ? SCHEDULE_SOURCE : request.kind,
    dispatchedAt: new Date().toISOString(),
    declared: definition?.budget ?? { maxIterations: 0, maxDurationMinutes: 0, timeoutSeconds: 0 },
    posture: declaredPosture(definition, context.config),
    evidence,
    delivery: definition?.delivery ?? null,
    replyTarget: request.kind === 'queued' || request.kind === 'resume' ? request.delivery ?? null : null,
    actor: resolvedActor.ok ? resolvedActor.value : null,
    answeredBy: null,
  };

  // From here on a run has a seed, so a throw anywhere still ends in one record, and so does a
  // SIGTERM or SIGHUP the process is sent.
  const watch = watchRunSignals(context.stateRoot, seed, env);
  let outcome: RunOutcome;
  // The handlers come off however this block ends, a throw from the closing record included, so a
  // long-lived process never keeps the handler of a run that is over.
  try {
    try {
      mkdirSync(evidence.ledgerDir as string, { recursive: true, mode: STATE_DIR_MODE });
      // The audited runner reads its state log before appending a failure row, so it must exist.
      appendFileSync(join(evidence.ledgerDir as string, 'state.jsonl'), '');
      observe(seed, 'started', 'running', { mode: request.kind });
      outcome = await runSeeded(input, context, request, minuteMs, seed, definition, parsed, watch);
    } catch (error: unknown) {
      outcome = await closeFailedRun(context.stateRoot, seed, null, error, watch.caught());
    }
    // The routine state names the newest run, so a routines view shows it without reading every record.
    if (outcome.runId !== null) {
      try {
        const terminal = readRunRecord(context.stateRoot, context.identity, outcome.runId);
        if (terminal.ok) recordLastRun(context.stateRoot, context.identity, input.botId, terminal.value.record);
      } catch {
        // The last-run line is a view aid, so losing it never changes the run's outcome.
      }
    }
  } finally {
    watch.close();
  }
  // A signalled process is on its way out, so it starts no send it may not finish. Nothing sends a
  // record's notices later, so a signalled run's notices are dropped; the record itself says why the run ended.
  if (watch.caught() !== null) return outcome;
  // The terminal record is on disk before the first send starts.
  deliverTerminal(
    input,
    context.stateRoot,
    context.identity,
    outcome.runId,
    definition?.delivery ?? null,
    seed.replyTarget ?? null,
  );
  return outcome;
}

/** What the working-place line may add to a resumed prompt when the folder or branch changed. */
const PLACEMENT_ROOM_CHARS = 1000;

/**
 * The part of a run that follows its seed: the checks before the lease, the
 * lease, and everything the lease guards. The caller closes a throw from here
 * with one record; a throw once the lease is held is closed here, with the
 * lease nonce, before the lease is released.
 */
async function runSeeded(
  input: RunBotInput,
  context: BotContext,
  request: RunRequest,
  minuteMs: number,
  seed: RecordSeed,
  definition: BotDefinition | null,
  parsed: ReturnType<typeof parseDefinition>,
  watch: RunSignalWatch,
): Promise<RunOutcome> {
  const env = input.env ?? process.env;
  const runId = seed.runId;
  const evidence = seed.evidence;
  const runFolderPath = evidence.runFolder;

  // A standby host fires no unattended run: a schedule or a queued request
  // stays for the active host, while a manual run is the operator's own act.
  // An invalid host file refuses unattended runs the same way rather than
  // silently counting as active. A manual run with an invalid file still runs
  // on the local lease, as it did before the state mode existed.
  const hostResult = readHostResult(context.stateRoot);
  if (request.kind !== 'manual') {
    if (!hostResult.ok) return await refusalRecord(context.stateRoot, seed, 'host-file-invalid', hostResult.detail ?? null, null, null);
    if (hostResult.value.role === 'standby') {
      return await refusalRecord(
        context.stateRoot,
        seed,
        'host-not-active',
        "this host's role is standby; set it active with bots host role active to fire schedules and drains",
        null,
        null,
      );
    }
  }
  const hostRecord = hostResult.ok ? hostResult.value : null;

  // An unattended run trusts nothing a drifted file says, its trigger included, so this comes first.
  // The references come from the same bytes as the digest, so a listed reference the approval never pinned is refused too.
  const approval = {
    stateRoot: context.stateRoot,
    identity: context.identity,
    checkoutRoot: context.checkoutRoot,
    skilledTree: context.skilledTree,
    botId: input.botId,
    definitionDigest: seed.definitionDigest,
    listedReferences: parsed.ok ? parsed.value.skillReferences : null,
  };
  if (request.kind !== 'manual') {
    const unapproved = checkApproval(approval);
    if (unapproved !== null) return await refusalRecord(context.stateRoot, seed, unapproved.cause, unapproved.detail, null, null);
  }

  if (definition === null || definition.id !== input.botId) {
    const detail = parsed.ok ? 'id-mismatch' : parsed.reason;
    return await refusalRecord(context.stateRoot, seed, 'definition-malformed', detail, null, null);
  }

  const delegateKind = delegateOf(definition);
  if (delegateKind !== null) {
    if (!delegateEnabled(context.config)) {
      return await refusalRecord(context.stateRoot, seed, 'delegate-disabled', `${delegateKind} needs delegate.enabled: true in bots/config.json`, null, null);
    }
    seed.evidence = { ...seed.evidence, vendorTaskId: null, vendorUrl: null, vendorBranch: null, vendorState: null };
  }

  // A bot that asked for the browser refuses here on a host or switch that
  // cannot run it, before a lease, a precheck or a child starts.
  const browserHost = checkBrowser(definition, context.config, input.browserPlatform);
  if (!browserHost.ok) {
    return await refusalRecord(context.stateRoot, seed, browserHost.reason as RunRefusalCause, browserHost.detail ?? null, null, null);
  }

  if (request.kind === 'manual') {
    // A manual run still approves a drifted definition, but never unseen: the operator is told
    // which files changed and the run's evidence keeps it, since an edited precheck or
    // personality would otherwise ride the approval silently. The drift is read on its own, so a
    // read that fails never stops the approval, as it did not before the notice existed.
    let drifted: string[] = [];
    try {
      drifted = driftedFiles(approval);
    } catch {
      drifted = [];
    }
    let approved = false;
    try {
      approveDefinition({ ...approval, by: 'manual-run', actor: seed.actor, skillReferences: definition.skillReferences });
      approved = true;
    } catch (error: unknown) {
      // The manual run itself needs no approval; an unattended run left unapproved refuses visibly.
      observe(seed, 'approval-unwritten', 'running', { detail: error instanceof Error ? error.message : String(error) });
    }
    // The notice says the approval was renewed, so it is given only once the approval is written.
    if (approved && drifted.length > 0) {
      observe(seed, 'approval-renewed-over-drift', 'running', { detail: drifted.join(', ') });
      input.onApprovalOverDrift?.(drifted);
    }
  }
  // Every record carries the key of the approval in force when the run passed its approval step.
  const currentApproval = readApproval(context.stateRoot, context.identity, input.botId);
  seed.approvalKey = currentApproval === null ? null : approvalKeyOf(currentApproval);

  // A fire is accounted before any later check can refuse it, so a held,
  // disabled or paused fire still counts its slot once and never again.
  let misfire: string | null = null;
  if (request.kind === 'scheduled') {
    const fired = recordScheduledFire({
      stateRoot: context.stateRoot,
      identity: context.identity,
      botId: input.botId,
      scheduleIndex: request.scheduleIndex,
      trigger: definition.trigger,
      // Every cron start of the bot shares one job, so the fire is read against the slots of all of them.
      expressions: cronExpressions(definition.routine, definition.trigger),
      firedAt: request.firedAt ?? new Date(),
      runId,
      summaryCap: context.config.retention.skippedSlotsPerSummary,
    });
    if (!fired.ok) {
      return await refusalRecord(context.stateRoot, seed, 'schedule-stale', `${fired.reason}${fired.detail !== undefined ? `: ${fired.detail}` : ''}`, null, null);
    }
    const { scheduledAt, latenessSeconds, latenessClass, skippedSlots } = fired.value;
    seed.slot = { scheduledAt, latenessSeconds, latenessClass, skippedSlots, heldSlot: null };
    seed.firedSlot = scheduledAt;
    misfire = misfireDetail(definition.catchUp, fired.value);
  }

  // A bot the fatigue threshold switched off reads as fatigued rather than disabled, decided here because
  // this check refuses before anything else could name it. Disabled is read first, so a bot that is
  // both fatigued and completed reports the state the operator has to act on.
  if (readSwitch(context.stateRoot, context.identity, input.botId, 'disabled') !== null) {
    const cause = disabledCause(readRoutineState(context.stateRoot, context.identity, input.botId).state);
    return await refusalRecord(context.stateRoot, seed, cause, null, null, null);
  }
  if (readSwitch(context.stateRoot, context.identity, input.botId, 'completed') !== null) {
    return await refusalRecord(context.stateRoot, seed, 'routine-completed', null, null, null);
  }
  // A bot that set a misfire policy refuses a fire too late for its slot, read after the switches so a bot that is off says so first.
  if (misfire !== null) return await refusalRecord(context.stateRoot, seed, 'misfire-skipped', misfire, null, null);

  let resumeItem: NeedsYouItem | null = null;
  let resumeUngated = false;
  let resumeApprovalArgs: unknown = undefined;
  let carriedToolResultReason: ReturnType<typeof contentScanSkipReason> = null;
  let carriedContentScan: ContentScan | undefined;
  if (request.kind === 'resume') {
    const item = loadResumeItem(context, input.botId, request.itemId);
    if (!item.ok) {
      // A stored approved argument that fails validation no longer matches the digest the approval was bound to.
      if (item.reason === 'item-field-invalid' && item.detail === 'approvedArgs') {
        return await refusalRecord(context.stateRoot, seed, 'approval-args-mismatch', 'the stored approved arguments do not match their digest', request.itemId, null);
      }
      return await refusalRecord(context.stateRoot, seed, 'resume-item-invalid', item.reason, request.itemId, null);
    }
    resumeItem = item.value;
    const cause = withdrawnCause({ stateRoot: context.stateRoot, identity: context.identity, item: resumeItem, checkoutRoot: context.checkoutRoot });
    if (cause !== null) {
      return refusalRecord(context.stateRoot, seed, 'item-withdrawn', cause, resumeItem.id, null);
    }
    // The grant may have been taken back while this answer still waited in the queue, or given again since for something
    // else. Either way it no longer approves this, so the question goes to the operator again.
    const answeringGrant = resumeItem.answer?.grantId;
    if (answeringGrant !== undefined && !answeringGrantStands(context.stateRoot, context.identity, resumeItem)) {
      const opened = reopenTakenBack(context.stateRoot, context.identity, resumeItem.id, answeringGrant);
      return refusalRecord(context.stateRoot, seed, 'permission-taken-back', opened.ok ? answeringGrant : `${answeringGrant}; the question was not opened again: ${opened.reason}`, resumeItem.id, null);
    }
    // Every ungated approval is checked at use, bound or not; a gated question resumes without a binding. A no and an
    // answer approve nothing, so they spend nothing and the run goes on with the operator's words.
    const isAnswer = itemAsks(resumeItem) === 'answer';
    if (isUngatedActionKind(approvalKindOf(resumeItem)) && !isAnswer && !isDeclined(resumeItem)) {
      resumeUngated = true;
      if (resumeItem.argsDigest === undefined || resumeItem.argsDigest === null) {
        return await refusalRecord(context.stateRoot, seed, 'approval-unreadable', 'the item carries no usable approval binding', resumeItem.id, null);
      }
      try {
        resumeApprovalArgs = JSON.parse(resumeItem.approvedArgs ?? '');
      } catch {
        return await refusalRecord(context.stateRoot, seed, 'approval-unreadable', 'the stored approved arguments do not parse', resumeItem.id, null);
      }
    }
    seed.answeredBy = resumeItem.answer?.by ?? null;
    // A grant can be read back from the run after its item is gone.
    const granted = isAnswer ? null : resumeItem.grants ?? null;
    // A standing grant that answered the item is named too, so the run shows no person decided it.
    const grantId = resumeItem.answer?.grantId;
    seed.grant = granted !== null && granted.scope !== null && granted.grantedBy !== null
      ? { itemId: resumeItem.id, kind: granted.kind, scope: granted.scope, by: granted.grantedBy, ...(grantId !== undefined ? { grantId } : {}) }
      : null;
    // A resumed run continues the parked run's request, so it carries the warnings that run recorded,
    // and a chain of resumes stays flagged. The parked prompt is not scanned again: it holds the bot's
    // own body, and its outside text was already scanned when the parked run was given it. A high
    // tool-result scan warning the parked run recorded also stops a standing grant on the resume.
    const parked = readRunRecord(context.stateRoot, context.identity, resumeItem.runId);
    if (seed.injectionWarnings === undefined) {
      const carried = parked.ok ? parked.value.record.request.injectionWarnings : undefined;
      if (carried !== undefined && carried.length > 0) seed.injectionWarnings = carried;
    }
    if (parked.ok) {
      carriedContentScan = parked.value.record.contentScan;
      carriedToolResultReason = contentScanSkipReason(parked.value.record.contentScan);
    }
  }
  // The warnings stored at enqueue cover the request's own text, but a queued run is given more: a chat
  // run gets every earlier message of its conversation. So the text a queued run is actually given is
  // scanned again, and what it trips joins the stored warnings on the run's record, where a resume reads them.
  if (request.kind === 'queued') {
    const known = seed.injectionWarnings ?? [];
    const added = scanInboundText(request.prompt).filter((found) => !known.some((warning) => warning.rule === found.rule));
    if (added.length > 0) seed.injectionWarnings = [...known, ...added];
  }
  const givenTextFlagged = (seed.injectionWarnings ?? []).some((warning) => warning.severity === 'high');
  const hold = holdForBot(context.stateRoot, context.identity, input.botId, new Date(), context.checkoutRoot);
  if (hold?.kind === 'open') {
    if (seed.slot) {
      // The fired slot is counted as skipped, once, and never backfilled once the item closes.
      seed.slot.heldSlot = { at: seed.slot.scheduledAt ?? seed.dispatchedAt, reason: HELD_SLOT_REASON };
    }
    return await refusalRecord(
      context.stateRoot,
      seed,
      'awaiting-decision-hold',
      `answer it first: bots inbox lists item ${hold.item.id}`,
      hold.item.id,
      null,
    );
  }
  if (hold?.kind === 'unlistable') {
    return await refusalRecord(
      context.stateRoot,
      seed,
      'needs-you-unlistable',
      `the needs-you folder could not be listed (${hold.code}); an open item of this bot may be in it`,
      null,
      null,
    );
  }
  if (hold?.kind === 'unreadable') {
    return await refusalRecord(
      context.stateRoot,
      seed,
      'needs-you-unreadable',
      `needs-you item ${hold.itemIds.join(', ')} does not read and may be this bot's; repair or remove it`,
      hold.itemIds[0] ?? null,
      null,
    );
  }
  // A continuation goes on from the run it names. A newer run of the bot since then has already
  // gone on from there, so the continuation is refused rather than repeat that work. A run id
  // starts with its start second, and only a run from that second or later counts: the run that
  // queued this continuation records itself after queueing it, so a drain may read an older last
  // run here. Two runs in one second share a stamp and their random suffixes sort by chance, so any
  // other run from the same second counts as newer; at worst that skips one continuation.
  const series = request.kind === 'queued' && request.source === CONTINUE_SOURCE ? parseContinueKey(request.eventKey) : null;
  if (series !== null) {
    const last = readRoutineState(context.stateRoot, context.identity, input.botId).state.lastRunId;
    if (last !== null && last !== series.previous && runIdSecond(last) >= runIdSecond(series.previous)) {
      return await refusalRecord(context.stateRoot, seed, 'continuation-superseded', `run ${last} is newer than run ${series.previous}`, null, null);
    }
  }
  // An answered question holds the bot's other unattended runs until its resume has run, so the
  // resume finds the lease free and no newer question in its way. A manual run is the operator's own.
  if (request.kind === 'scheduled' || request.kind === 'queued') {
    const waiting = itemAwaitingResume(context.stateRoot, context.identity, input.botId);
    if (waiting !== null) {
      if (seed.slot) seed.slot.heldSlot = { at: seed.slot.scheduledAt ?? seed.dispatchedAt, reason: HELD_SLOT_REASON };
      return await refusalRecord(
        context.stateRoot,
        seed,
        'awaiting-resume-hold',
        `item ${waiting.id} is answered and its resume has not run yet; it runs from the queue`,
        waiting.id,
        null,
      );
    }
  }

  const specFolder = resumeItem?.specFolder ?? definition.specFolder;
  const budgetSeconds = (definition.budget.maxDurationMinutes * minuteMs) / 1000;
  // A budget equal to the timeout is still the budget: a run stopped there used its whole budget and is never run again.
  const boundIsBudget = budgetSeconds <= definition.budget.timeoutSeconds;
  const boundSeconds = boundIsBudget ? budgetSeconds : definition.budget.timeoutSeconds;

  const key = leaseKey(context.identity, input.botId, specFolder);
  const lease = leaseFile(context.stateRoot, context.identity, key);
  const nowIso = new Date().toISOString();
  // The heartbeat keeps the lease fresh while the child works, so the lease is
  // short and a run that dies without releasing it frees its bot within minutes
  // even when its pid is reused.
  const ttlMs = LEASE_HEARTBEAT_TTL_MS;
  // A run that died can leave its executor child working in a group of its own, with nobody to end
  // it. Its bot stays busy until that child is gone, or until the deadline its run would have
  // enforced, when the child is ended the way a timeout ends it.
  const leftover = await settleRunChild(`${lease}.run.json`);
  if (leftover.state === 'working' && leftover.child !== null) {
    return await refusalRecord(context.stateRoot, seed, 'lease-held', `held by pid ${leftover.child.pid}, the child of a run that died`, null, null);
  }
  // A run signalled before its lease takes none: it has nothing started to end.
  const signalledEarly = watch.caught();
  if (signalledEarly !== null) return await closeSignalledRun(context.stateRoot, seed, signalledEarly, null);
  const sidePath = `${lease}.run.json`;
  const sharedState = hostRecord?.state?.mode === 'shared' ? hostRecord.state : null;
  let nonce: string | null = null;
  let reclaimedLocal: { ownerPid: number; ownerStartToken: string | undefined } | undefined;
  let sharedClient: SharedLeaseClient | null = null;
  let sharedToken: number | null = null;
  let sharedFence: SharedLeaseFence | null = null;
  if (sharedState !== null) {
    const stateUrl = sharedState.url;
    const stateToken = sharedState.token;
    if (stateUrl === undefined || stateToken === undefined) {
      return await refusalRecord(context.stateRoot, seed, 'state-service-unavailable', 'shared state mode needs state.url and state.token in host.json', null, null);
    }
    const client = new SharedLeaseClient({ url: stateUrl, host: hostRecord?.name ?? '', token: stateToken });
    const acquiredShared = await client.acquire(key);
    if (!acquiredShared.ok) {
      if (acquiredShared.reason === 'lease-held') {
        return await refusalRecord(context.stateRoot, seed, 'lease-held', `held by ${acquiredShared.detail ?? 'another host'}`, null, null);
      }
      const detail = acquiredShared.detail === undefined ? acquiredShared.reason : `${acquiredShared.reason}: ${acquiredShared.detail}`;
      return await refusalRecord(context.stateRoot, seed, 'state-service-unavailable', detail, null, null);
    }
    sharedClient = client;
    sharedToken = acquiredShared.value.token;
    sharedFence = { client, key, token: acquiredShared.value.token, tail: Promise.resolve() };
    nonce = String(acquiredShared.value.token);
  } else {
    const acquired = acquireLoopLock(lease, {
      ownerPid: process.pid,
      ...(ownStartToken() !== null ? { ownerStartToken: ownStartToken() as string } : {}),
      startedAtIso: nowIso,
      ttlMs,
      lastHeartbeatIso: nowIso,
      packetId: key,
      runtimeKind: 'main',
      ownerKind: 'process',
      phase: 'running',
    });
    if (!acquired.acquired) {
      return await refusalRecord(
        context.stateRoot,
        seed,
        'lease-held',
        acquired.holder === undefined ? null : `held by pid ${acquired.holder.ownerPid}`,
        null,
        null,
      );
    }
    nonce = acquired.lock.acquireNonce ?? null;
    if (acquired.reclaimed !== undefined) {
      reclaimedLocal = { ownerPid: acquired.reclaimed.ownerPid, ownerStartToken: acquired.reclaimed.ownerStartToken };
    }
  }

  // The lease is held from here, so every exit path below releases it, and so does the signal
  // handler for a signalled run that cannot close in time.
  let heartbeat: ReturnType<typeof setInterval> | null = null;
  let stopSharedRenew: (() => void) | null = null;
  // The stored values read for this run, kept for the release sweep. Null
  // until they are read, so an early exit passes none and the sweep reads them.
  let steerKnown: KnownSecrets | null = null;
  // Set once the run has lost the right to keep going: its shared lease was refused, or its caller's claim was.
  let fencedAway: string | null = null;
  const fencedSignal = input.fencedSignal;
  const noteCallerFenced = (): void => {
    fencedAway ??= 'the claim this run was started under was fenced';
  };
  if (fencedSignal !== undefined) {
    if (fencedSignal.aborted) noteCallerFenced();
    else fencedSignal.addEventListener('abort', noteCallerFenced, { once: true });
  }
  const heldClient = sharedClient;
  const heldToken = sharedToken;
  watch.hold({
    lease,
    sidePath,
    nonce,
    stopHeartbeat: () => {
      if (heartbeat !== null) clearInterval(heartbeat);
      stopSharedRenew?.();
    },
    sweepSteers: () => {
      steerKnown = sweepSteerFallback({ lease, runId, stateRoot: context.stateRoot, identity: context.identity, checkoutRoot: context.checkoutRoot, botId: input.botId, env, known: steerKnown }) ?? steerKnown;
    },
    ...(heldClient !== null && heldToken !== null
      ? {
          releaseShared: async () => {
            await heldClient.release(key, heldToken);
          },
        }
      : {}),
  });
  if (sharedFence !== null) activeSharedFences.set(seed.runId, sharedFence);
  try {
    if (reclaimedLocal !== undefined) {
      const closed = await closeKilledRun(context.stateRoot, lease, reclaimedLocal.ownerPid, reclaimedLocal.ownerStartToken, env);
      deliverTerminal(input, context.stateRoot, context.identity, closed);
    }
    const sideWrite = await writeRunStateFile(sharedFence, sidePath, { ownerPid: process.pid, acquireNonce: nonce, seed } satisfies LeaseSideFile);
    if (sideWrite === 'fenced') return await closeLeaseFenced(context.stateRoot, seed, nonce);
    // A service that cannot take the run's first write cannot record it either, so the run is
    // refused before anything starts rather than run with only a local record no other host sees.
    if (sideWrite !== 'written') return await refusalRecord(context.stateRoot, seed, 'state-service-unavailable', `${sideWrite.failed}${sideWrite.detail !== null ? `: ${sideWrite.detail}` : ''}`, null, nonce);
    // The heartbeat and the shared renewal start before the disk check below,
    // because the clean-up that check may run blocks this process while it
    // spawns the reaper. A refusal there ends like every other early end of
    // this run, through the release in the finally below that stops them.
    if (heldClient !== null && heldToken !== null) {
      // The shared lease renews through the service on the same interval. A refused token says so
      // once on stderr and ends the renewal, and the run is ended lease-fenced, because another
      // host may now hold the lease and run the bot beside it.
      const renewal = startSharedLeaseRenewal({
        client: heldClient,
        key,
        token: heldToken,
        intervalMs: input.leaseHeartbeatMs ?? LEASE_HEARTBEAT_INTERVAL_MS,
        onLost: () => {
          process.stderr.write(`bots: ${input.botId} run ${seed.runId} lost its lease; the run ends and opens no pull request\n`);
          fencedAway ??= 'the shared lease renewal was refused';
        },
      });
      stopSharedRenew = renewal.stop;
    } else {
      // A timer per run rather than the loop lock's one shared heartbeat, because two runs
      // can now be in flight in one process and the shared heartbeat serves only the latest.
      // A refresh that returns false means the lease is no longer this run's, so another run
      // of the bot may start. The run is not stopped, because ending it mid-dispatch would lose
      // its work; it says so once on stderr and stops refreshing a lease it no longer holds.
      heartbeat = setInterval(() => {
        let refreshed: boolean;
        try {
          refreshed = refreshRunLease(lease, nonce);
        } catch {
          // A refresh that throws leaves the lease to its TTL, and the next tick tries again.
          return;
        }
        if (!refreshed) {
          process.stderr.write(`bots: ${input.botId} run ${seed.runId} lost its lease; another run of the bot may start beside it\n`);
          if (heartbeat !== null) clearInterval(heartbeat);
        }
      }, input.leaseHeartbeatMs ?? LEASE_HEARTBEAT_INTERVAL_MS);
      heartbeat.unref();
    }

    // Every run cleans up finished copies first and is refused on a low disk
    // here, before any copy is made and before an answered question is spent
    // on the resumed run below. This run's own lease is named so the clean-up
    // leaves exactly that lease out of its holds, and the parked run of a
    // resume is named so the copy it reopens stays held.
    const disk = prepareWorktreeDisk({
      checkoutRoot: context.checkoutRoot,
      skilledTree: context.skilledTree,
      stateRoot: context.stateRoot,
      identity: context.identity,
      config: context.config,
      env,
      currentRunId: seed.runId,
      currentLeaseNonce: nonce,
      resumedRunId: resumeItem?.runId ?? null,
      ...(input.freeBytesAt !== undefined ? { freeBytesAt: input.freeBytesAt } : {}),
    });
    if (disk.low) return await refusalRecord(context.stateRoot, seed, 'disk-low', disk.detail, null, nonce);

    if (readSwitch(context.stateRoot, context.identity, input.botId, 'paused') !== null) {
      return await refusalRecord(context.stateRoot, seed, 'paused', null, null, nonce);
    }

    if (definition.precheck !== null) {
      const skipped = await runPrecheck(
        definition.precheck,
        context.checkoutRoot,
        env,
        input.precheckTimeoutMs ?? PRECHECK_TIMEOUT_MS,
        watch.child,
        [],
        { pins: { stateRoot: context.stateRoot, identity: context.identity } },
      );
      // A signal ends the precheck's group, so the check's failure is the signal's, not the bot's.
      const signalled = watch.caught();
      if (signalled !== null) return await closeSignalledRun(context.stateRoot, seed, signalled, nonce);
      if (skipped !== null) return await refusalRecord(context.stateRoot, seed, skipped.cause, skipped.detail, null, nonce);
    }

    const posture = validatePosture(definition, context.config, { fullAccess: installGrantsFullAccess(context.stateRoot, context.identity, input.botId) });
    if (!posture.ok) {
      return await refusalRecord(context.stateRoot, seed, 'posture-refused', `${posture.reason}: ${posture.detail ?? ''}`.trim(), null, nonce);
    }
    seed.posture = posture.value.posture;

    // A browser bot whose tool and mode cannot call the browser tools
    // refuses here, before its tree, its secrets or any child starts.
    if (definition.browser === true) {
      const unsupported = browserToolRefusalForPosture({
        kind: posture.value.executor.kind as string,
        sandbox: posture.value.posture.sandbox,
        lockedStart: definition.lockedStart,
        delegate: delegateKind !== null,
        hostSandboxed: context.config.sandbox !== undefined && context.config.sandbox.provider !== 'off',
      });
      if (unsupported !== null) {
        return await refusalRecord(context.stateRoot, seed, 'browser-tool-unsupported', unsupported.detail, null, nonce);
      }
    }

    // Only a tree of its own can start at another commit. A bot that opens its own pull request would open
    // a second one from there, and a cloud delegate works on a vendor branch and never in the tree.
    const workCommit = request.kind === 'queued' ? request.workCommit : undefined;
    if (workCommit !== undefined && (posture.value.posture.isolation !== 'worktree' || definition.pullRequest !== undefined || delegateKind !== null)) {
      return await refusalRecord(context.stateRoot, seed, 'worktree-refused', 'work-commit-unsupported', null, nonce);
    }

    // A filtered config narrows only a child that starts in its own tree, because the project
    // pin resolves against the child's working folder. A declaration anywhere else is refused
    // before any config is read, so the refusal names the isolation the author can change.
    const declaredApps = definition.posture.apps;
    if (declaredApps !== null && posture.value.posture.isolation !== 'worktree') {
      return await refusalRecord(
        context.stateRoot,
        seed,
        'apps-unenforceable',
        `apps is declared and isolation is ${posture.value.posture.isolation}, so a filtered config needs a worktree`,
        null,
        nonce,
      );
    }
    const apps = resolveApps(context.checkoutRoot, declaredApps);
    if (!apps.ok) return await refusalRecord(context.stateRoot, seed, 'apps-refused', `${apps.reason}: ${apps.detail ?? ''}`.trim(), null, nonce);
    // Every run writes its copy before any tree exists: it is the evidence the child's UTCP_CONFIG_FILE names.
    const utcp = writeRunUtcpConfig({ runFolder: runFolderPath, source: apps.value.source, honored: apps.value.honored });
    if (!utcp.ok) return await refusalRecord(context.stateRoot, seed, 'apps-refused', `${utcp.reason}: ${utcp.detail ?? ''}`.trim(), null, nonce);
    seed.posture = { ...seed.posture, apps: apps.value.honored, secretsUsed: [] };

    // The secret is resolved after the precheck, so no precheck ever sees its value, which lives
    // only in this function and the dispatch input.
    const secretEnv: Record<string, string> = {};
    const secretName = definition.posture.secrets;
    if (secretName !== null) {
      const resolved = resolveSecret(context.stateRoot, context.identity, secretName, { env });
      if (!resolved.ok) return await refusalRecord(context.stateRoot, seed, resolved.reason as RefusalCause, resolved.detail ?? null, null, nonce);
      secretEnv[secretEnvKey(secretName)] = resolved.value;
      seed.posture = { ...seed.posture, secretsUsed: [secretName] };
    }
    // On a multi-owner host the bot owner's vault namespace is the only executor credential source.
    const credentialEnv = withOwnerLoginToken(posture.value.executor.kind, env, {
      stateRoot: context.stateRoot,
      identity: context.identity,
      options: { env },
      botId: input.botId,
    });
    if (!credentialEnv.ok) return await refusalRecord(context.stateRoot, seed, credentialEnv.reason as RefusalCause, credentialEnv.detail ?? null, null, nonce);

    // Only the bot that asked for a cursor is handed one, and only a value a completed run stored.
    // A cursor file that does not read refuses the fire, so the file is never replaced.
    const cursorEnv: Record<string, string> = {};
    if (definition.cursor) {
      const stored = readBotCursor(context.stateRoot, context.identity, input.botId);
      if (!stored.ok) return await refusalRecord(context.stateRoot, seed, 'cursor-unreadable', stored.detail ?? null, null, nonce);
      if (stored.value !== null) cursorEnv[CURSOR_ENV] = stored.value;
    }

    // A resumed run keeps the skill blocks its parked prompt holds, so no body is read again
    // and the record carries the parked run's skills.
    let loadedSkills: LoadedSkill[] = [];
    if (resumeItem === null && definition.skills.length > 0) {
      const pins = resolveSkillPins({ stateRoot: context.stateRoot, identity: context.identity, botId: input.botId, manual: request.kind === 'manual' });
      const loaded = loadSkills({ skilledTree: context.skilledTree, names: definition.skills, pins });
      if (!loaded.ok) return await refusalRecord(context.stateRoot, seed, loaded.reason as RefusalCause, loaded.detail ?? null, null, nonce);
      loadedSkills = loaded.value;
      seed.posture = { ...seed.posture, skills: loadedSkills.map(({ name, digest }) => ({ name, digest })) };
    }
    // A reference reaches the prompt as a path for the child to read. The approval already pinned
    // its file for an unattended run, so here it only has to resolve.
    let skillReferences: ResolvedSkillReference[] = [];
    if (resumeItem === null && definition.skillReferences.length > 0) {
      const resolved = loadSkillReferences({ skilledTree: context.skilledTree, references: definition.skillReferences });
      if (!resolved.ok) return await refusalRecord(context.stateRoot, seed, resolved.reason as RefusalCause, resolved.detail ?? null, null, nonce);
      // The approval was checked when the run started; a file that changed since is caught here. The child
      // reads the file after this, by path, so the window between this read and its own stays open.
      if (request.kind !== 'manual') {
        const moved = unpinnedReferenceReads({ stateRoot: context.stateRoot, identity: context.identity, botId: input.botId }, resolved.value);
        if (moved.length > 0) {
          return await refusalRecord(context.stateRoot, seed, 'definition-drifted', `${moved.join(' and ')} changed after the run's approval check; review the change, then run bots enable ${input.botId} or run it by hand to approve it`, null, nonce);
        }
      }
      skillReferences = resolved.value;
      seed.posture = { ...seed.posture, skillReferences: skillReferences.map(({ ref, digest }) => ({ ref, digest })) };
    }
    if (resumeItem !== null) {
      const parked = readRunRecord(context.stateRoot, context.identity, resumeItem.runId);
      const parkedSkills = parked.ok ? parked.value.record.posture.skills ?? [] : [];
      if (parkedSkills.length > 0) seed.posture = { ...seed.posture, skills: parkedSkills };
    }

    // A bot that asked for the spec check needs its validator before its child starts, so a tree
    // without Spec Kit refuses here instead of failing after the work. A delegated run skips that
    // check, so it never needs the validator. The post-run check below stays as a guard for a
    // validator that vanishes while the child works.
    if (definition.specValidate && delegateKind === null) {
      const validator = specValidatorPath(context.skilledTree);
      if (!existsSync(validator)) {
        return await refusalRecord(context.stateRoot, seed, 'spec-kit-missing', `${validator} is missing. Install Skilled for spec checks or take spec_validate out of BOT.md`, null, nonce);
      }
    }

    // A bound packet goal reaches a fresh prompt only through its hook, so a goal file with no hook
    // refuses here instead of silently dropping the goal. A resumed run reads no goal, so it needs no hook.
    if (resumeItem === null && specFolder !== null) {
      const goalHook = checkGoalHook({ skilledTree: context.skilledTree, checkoutRoot: context.checkoutRoot, specFolder });
      if (!goalHook.ok) return await refusalRecord(context.stateRoot, seed, 'goal-hook-missing', goalHook.detail ?? null, null, nonce);
    }

    // Memory reaches a freshly composed prompt and a resumed one: a resumed run swaps the
    // blocks its parked prompt holds for the blocks the two files give now.
    const memory: Array<{ path: string; block: string }> = [];
    const memoryFiles: Array<{ path: string; block: string | null }> = [];
    if (definition.memory) {
      const own = botMemoryFile(context.stateRoot, context.identity, input.botId);
      if (!own.ok) throw new Error(own.reason);
      for (const path of [sharedMemoryFile(context.stateRoot), own.value]) {
        const block = renderMemoryBlock(path, readMemoryFile(path).entries);
        memoryFiles.push({ path, block });
        if (block !== null) memory.push({ path, block });
      }
    }
    // The bot's AGENTS.md reaches only a freshly composed prompt: a resumed run keeps the text its parked prompt holds.
    let agents: AgentsFile | null = null;
    if (resumeItem === null) {
      const read = readAgentsFile(context.checkoutRoot, input.botId);
      if (!read.ok) return await refusalRecord(context.stateRoot, seed, read.reason as RefusalCause, read.detail ?? null, null, nonce);
      agents = read.value;
    }
    // Every stored value guards every body, a bot that declares no secret included, because its body could still carry one.
    const allKnown = collectAllKnownSecrets(env, context.checkoutRoot, context.stateRoot, context.identity);
    if (!allKnown.ok) return await refusalRecord(context.stateRoot, seed, 'secret-store-unreadable', allKnown.detail ?? null, null, nonce);
    const known = allKnown.value;
    steerKnown = known;
    const texts: Array<[string, string]> = [['body', definition.body]];
    if (agents !== null) texts.push(['AGENTS.md', agents.text]);
    for (const { path, block } of memory) texts.push([`memory ${path}`, block]);
    if (resumeItem !== null) {
      texts.push(['question', resumeItem.question], ['answer', resumeItem.answer?.text ?? ''], ['action', itemAction(resumeItem) ?? '']);
      for (const older of resumeItem.earlier ?? []) texts.push(['earlier question', older.question], ['earlier answer', older.answer]);
      if (resumeItem.questions !== undefined) {
        for (const text of batchSecretTexts(questionsOf(resumeItem), answersOf(resumeItem))) texts.push(['batch', text]);
      }
    }
    // One seam for every prompt a request brings, so a manual run's prompt joins the same
    // secret scan and the same child prompt a queued request's does.
    const carried = request.kind === 'queued' || request.kind === 'manual' ? request.prompt ?? '' : '';
    const requestPrompt = carried.trim() !== '' ? carried : null;
    if (requestPrompt !== null) texts.push(['request prompt', requestPrompt]);
    for (const [label, text] of texts) {
      const match = findSecretLiteral(text, known);
      if (match !== null) {
        return await refusalRecord(context.stateRoot, seed, 'body-secret', `${label} holds a literal of ${match.kind} ${match.name}`, null, nonce);
      }
    }

    const kind = posture.value.executor.kind as ExecutorKind;
    let prompt: string | null = null;
    if (resumeItem !== null) {
      const resumed = buildResumedPrompt(resumeItem);
      if (!resumed.ok) return await refusalRecord(context.stateRoot, seed, 'resume-item-invalid', resumed.reason, resumeItem.id, nonce);
      prompt = resumed.value;
    }

    const resultLedger = openResultLedger({
      ledgerDir: evidence.ledgerDir as string,
      authorityRoot: sharedStatePaths(context.stateRoot).authority,
      checkoutRoot: context.checkoutRoot,
    });
    if (!resultLedger.ok) {
      return await refusalRecord(
        context.stateRoot,
        seed,
        'result-ledger-unbound',
        `${resultLedger.reason}${resultLedger.detail !== undefined ? `: ${resultLedger.detail}` : ''}`,
        null,
        nonce,
      );
    }

    // The tree is made after every refusal but the executor's own, which finishes it.
    let tree: BotWorktree | null = null;
    // The checkout config as it stood before an opted-in bot ran, which the pull request step leaves
    // to the operator and the run is compared with. A bot that does not opt in takes none.
    let prBaseline: string[] | null = null;
    // The values stay in this process, so a run that goes on after an answer no longer knows them.
    let configBefore: CheckoutConfigValue[] | null = null;
    const wantsTree = posture.value.posture.isolation === 'worktree';
    const parkedTree = resumeItem !== null ? parkedTreeFor(context, resumeItem, wantsTree) : null;
    if (parkedTree !== null && !parkedTree.ok) {
      return await refusalRecord(context.stateRoot, seed, parkedTree.cause, parkedTree.detail, resumeItem?.id ?? null, nonce);
    }
    if (parkedTree !== null && parkedTree.value !== null) {
      // A resume continues the parked work, so it works in the parked tree and never makes a fresh one.
      const parkedHandle = parkedTree.value.tree;
      const reopened = reopenBotWorktree(context.checkoutRoot, parkedHandle, env);
      if (!reopened.ok) {
        return await refusalRecord(context.stateRoot, seed, 'parked-worktree-missing', reopened.detail ?? reopened.reason, resumeItem?.id ?? null, nonce);
      }
      // A run killed between writing the filtered copy and putting the tree's own file back
      // leaves the copy behind, so the tree's file is restored before this run writes anything.
      const restored = restoreOrphanedUtcpConfig(context.checkoutRoot, parkedHandle.path, env);
      if (!restored.ok) {
        return await refusalRecord(context.stateRoot, seed, 'apps-refused', `${restored.reason}: ${restored.detail ?? ''}`.trim(), resumeItem?.id ?? null, nonce);
      }
      if (prompt !== null && runsOutsideCheckout(kind) && !prompt.includes(checkoutLine(parkedHandle.path))) {
        // A child that starts outside the checkout reads files only through the
        // path its prompt names. The parked prompt must name the tree this run
        // works in, built by the same line builder; one that names another folder,
        // or none, is refused rather than handed to a child with a stale path.
        // The check runs before the record takes the tree, so the tree stays kept.
        return await refusalRecord(context.stateRoot, seed, 'resume-item-invalid', 'the parked prompt does not name the parked tree as its checkout', resumeItem?.id ?? null, nonce);
      }
      tree = parkedHandle;
      // A resumed tree was in a bot's hands already, so only the baseline its first run kept counts.
      if (definition.pullRequest !== undefined) prBaseline = readConfigBaseline(context.stateRoot, context.identity, tree);
      seed.evidence = {
        ...seed.evidence,
        worktreePath: tree.path,
        branch: tree.branch,
        worktree: { ...activeTreeEvidence(tree, parkedTree.value.postureSource), detail: `resumed the tree kept by run ${resumeItem?.runId ?? 'unknown'}` },
      };
      const resumedSideWrite = await writeRunStateFile(sharedFence, sidePath, { ownerPid: process.pid, acquireNonce: nonce, seed } satisfies LeaseSideFile);
      if (resumedSideWrite === 'fenced') {
        settleUnusedTree(seed, tree, true, context.checkoutRoot, env);
        return await closeLeaseFenced(context.stateRoot, seed, nonce);
      }
      // Neither the service nor the local side file names the tree after a failed write, so a host
      // that reclaims the lease could not settle it: the run stops here as the first write does.
      if (resumedSideWrite !== 'written') {
        settleUnusedTree(seed, tree, true, context.checkoutRoot, env);
        return await refusalRecord(context.stateRoot, seed, 'state-service-unavailable', `${resumedSideWrite.failed}${resumedSideWrite.detail !== null ? `: ${resumedSideWrite.detail}` : ''}`, null, nonce);
      }
      observe(seed, 'worktree', 'running', { branch: tree.branch, resumed: true });
    } else if (wantsTree) {
      const postureSource = definition.posture.isolation !== null ? 'definition' : 'repository-default';
      const made = createBotWorktree({
        checkoutRoot: context.checkoutRoot,
        skilledTree: context.skilledTree,
        botId: input.botId,
        config: context.config,
        boundSpecFolder: specFolder,
        env,
        ...(workCommit !== undefined ? { workCommit } : {}),
        ...(input.namingScript !== undefined ? { namingScript: input.namingScript } : {}),
      });
      if (!made.ok) {
        const detail = `${made.reason}${made.detail !== undefined ? `: ${made.detail}` : ''}`;
        if (made.kept === null) return await refusalRecord(context.stateRoot, seed, 'worktree-refused', detail, null, nonce);
        seed.evidence = {
          ...seed.evidence,
          worktreePath: made.kept.path,
          branch: made.kept.branch,
          worktree: { ...activeTreeEvidence(made.kept, postureSource), disposition: 'kept', keptReason: 'half-provisioned', detail },
        };
        return await refusalRecord(context.stateRoot, seed, 'worktree-setup-failed', detail, null, nonce);
      }
      tree = made.value;
      if (definition.pullRequest !== undefined) {
        // Taken before the child starts, held in this process, and kept in state for a resumed run.
        const taken = configBaseline(tree.path, env);
        prBaseline = taken.ok ? taken.value : null;
        configBefore = checkoutConfigValues(context.checkoutRoot, env);
        try {
          if (prBaseline !== null) writeConfigBaseline(context.stateRoot, context.identity, tree, prBaseline);
        } catch (error: unknown) {
          observe(seed, 'pull-request-baseline', 'unwritten', { detail: error instanceof Error ? error.message : String(error) });
        }
      }
      seed.evidence = { ...seed.evidence, worktreePath: tree.path, branch: tree.branch, worktree: activeTreeEvidence(tree, postureSource) };
      // A run killed from here on is closed by whoever reclaims the lease, so the side file must name the tree.
      const treeSideWrite = await writeRunStateFile(sharedFence, sidePath, { ownerPid: process.pid, acquireNonce: nonce, seed } satisfies LeaseSideFile);
      if (treeSideWrite === 'fenced') {
        settleUnusedTree(seed, tree, false, context.checkoutRoot, env);
        return await closeLeaseFenced(context.stateRoot, seed, nonce);
      }
      if (treeSideWrite !== 'written') {
        settleUnusedTree(seed, tree, false, context.checkoutRoot, env);
        return await refusalRecord(context.stateRoot, seed, 'state-service-unavailable', `${treeSideWrite.failed}${treeSideWrite.detail !== null ? `: ${treeSideWrite.detail}` : ''}`, null, nonce);
      }
      observe(seed, 'worktree', 'running', { branch: tree.branch, setup_ms: tree.setupMs });
    }
    const workDir = tree?.path ?? context.checkoutRoot;

    // A tree keeps the branch it was made on, so only a shared run reads git. One value feeds the record and the prompt, so they cannot disagree.
    const branch = tree !== null ? tree.branch : checkoutBranch(context.checkoutRoot, env);
    seed.evidence = { ...seed.evidence, branch };
    const workingPlace: WorkingPlace = { path: workDir, branch, runFolder: runFolderPath };

    // The end time a run is told is the bound plus the moment its prompt is settled, so the stated
    // time is never later than the kill the control timer and the child's own deadline enforce. An
    // early time is safe, because the child finishes sooner than it was told; a late one is not.
    const endsAt = new Date(Date.now() + boundSeconds * 1000).toISOString();
    const boundMinutes = Math.round(boundSeconds / 60);

    // A kind that can name its harness session runs in one of its own, and a resumed run reopens the
    // session its parked run left, in the same folder, while the harness still holds it. The choice
    // stands before the prompt is settled, because only a cold resume carries the parked answer.
    let session: { id: string; phase: SessionPhase } | undefined;
    if (harnessSessionArgs(kind, runId, 'start') !== null) {
      const recovering = request.kind === 'queued' ? request.recoveryOf ?? null : null;
      // A recovery reopens the session of the run it recovers, so the child sees what that run had done.
      const parkedSession = resumeItem !== null
        ? parkedHarnessSession(context, resumeItem.runId)
        : recovering !== null ? recoveredHarnessSession(context, recovering, kind, workDir) : null;
      const reopen = parkedSession !== null
        && parkedSession.kind === kind
        && parkedSession.folder === workDir
        && harnessSessionHeld(kind, parkedSession.id, env);
      session = reopen ? { id: parkedSession.id, phase: 'resume' } : { id: sessionIdFor(runId), phase: 'start' };
    }

    // A resumed run that starts cold carries the last answer of the run that parked, so it does not
    // redo that run's work, and a run that reopens its session sees that work in the session itself.
    // The block is dropped whole when the prompt with it would come close to the budget, because the
    // working-place line placed below can grow, and an answered run is never refused for the block.
    // An answer that does not read gives no block and no failure.
    if (resumeItem !== null && prompt !== null && (session === undefined || session.phase === 'start')) {
      const parked = readRunRecord(context.stateRoot, context.identity, resumeItem.runId);
      const answer = parked.ok ? readRunAnswer(context.stateRoot, parked.value.record, env) : null;
      const block = answer === null ? null : buildParkedAnswerBlock(answer);
      if (block !== null) {
        const rebuilt = buildResumedPrompt(resumeItem, block);
        // The same item was built once above, so this fails only where that build already refused.
        if (rebuilt.ok && rebuilt.value.length <= PROMPT_BUDGET_CHARS - PLACEMENT_ROOM_CHARS) prompt = rebuilt.value;
      }
    }

    if (prompt !== null) {
      // Only a resumed run has a prompt here, and it is the parked one, so it is checked rather than recomposed.
      const placed = placeWorkingLine(prompt, workingPlace);
      if (!placed.ok) {
        // A resumed tree goes back to waiting with its item, so the refusal never records it as active.
        if (seed.evidence.worktree) {
          const failed = seed.evidence.worktreePath === null ? null : clearSkipWorktreeForPresentFiles(seed.evidence.worktreePath, env);
          seed.evidence.worktree = { ...seed.evidence.worktree, disposition: 'kept', keptReason: AWAITING_DECISION_KEPT_REASON, detail: keptDetail(seed.evidence.worktree.detail, failed) };
        }
        return await refusalRecord(context.stateRoot, seed, 'resume-item-invalid', placed.reason, resumeItem?.id ?? null, nonce);
      }
      prompt = placeRunEndLine(placed.value, endsAt, boundMinutes);
    }

    // A request that carries a conversation id is the only one whose prompt holds a conversation block, so only it may be cut.
    const conversationRequest = (request.kind === 'queued' || request.kind === 'resume') && (request.conversationId ?? '') !== '';

    // A resumed run swaps the memory blocks of its parked prompt for the blocks the files give
    // now, after the working-place and run-end lines are placed, which the swap never touches.
    // When the newer blocks would push the prompt past its budget, the run goes on with the
    // stored facts and its record says so.
    let memoryNote: string | null = null;
    if (prompt !== null && memoryFiles.length > 0) {
      const swapped = swapMemoryBlocks(prompt, memoryFiles);
      if (swapped.kept !== null) {
        memoryNote = swapped.kept;
      } else if (swapped.prompt !== prompt) {
        const fitted = checkPromptBudget(swapped.prompt, 'resume', conversationRequest);
        if (fitted.ok) prompt = fitted.value;
        else memoryNote = `kept the stored memory facts: the newer facts would push the prompt past ${PROMPT_BUDGET_CHARS} characters`;
      }
    }

    if (prompt === null) {
      // The goal hook is the one reader of a packet goal, and a folder without one adds nothing.
      const goal = specFolder !== null ? readGoalSlice({ skilledTree: context.skilledTree, checkoutRoot: context.checkoutRoot, specFolder, env }) : null;
      const built = buildBotPrompt({
        body: definition.body,
        specFolder,
        goal,
        commitTrailer: true,
        workingPlace,
        checkoutRoot: runsOutsideCheckout(kind) ? workDir : null,
        scheduled: request.kind === 'scheduled',
        memoryBlocks: memory.map(({ block }) => block),
        skillBlocks: renderSkillsPrompt(context.skilledTree, loadedSkills),
        skillReferences,
        requestPrompt,
        recovery: request.kind === 'queued' && request.recoveryOf !== undefined ? { runId: request.recoveryOf } : null,
        conversation: conversationRequest,
        agents,
        endsAt,
        boundMinutes,
      });
      if (!built.ok) {
        settleUnusedTree(seed, tree, false, context.checkoutRoot, env);
        return await refusalRecord(context.stateRoot, seed, 'prompt-over-budget', built.detail ?? null, null, nonce);
      }
      prompt = built.value;
    } else {
      // A resumed run joins its prompt from the parked record and never through the builder, so the bound is checked here.
      const fitted = checkPromptBudget(prompt, 'resume', conversationRequest);
      if (!fitted.ok) {
        settleUnusedTree(seed, tree, parkedTree !== null && parkedTree.value !== null, context.checkoutRoot, env);
        return await refusalRecord(context.stateRoot, seed, 'prompt-over-budget', fitted.detail ?? null, resumeItem?.id ?? null, nonce);
      }
      prompt = fitted.value;
    }

    // The tree's copy is written last before the child starts, so no earlier refusal leaves a
    // tree holding it, and the tree's own file is put back the moment the child is done.
    let treeOriginal: string | null | undefined;
    if (tree !== null) {
      const treeCopy = writeRunUtcpConfig({ runFolder: runFolderPath, worktree: tree.path });
      if (!treeCopy.ok) {
        settleUnusedTree(seed, tree, parkedTree !== null && parkedTree.value !== null, context.checkoutRoot, env);
        return await refusalRecord(context.stateRoot, seed, 'apps-refused', `${treeCopy.reason}: ${treeCopy.detail ?? ''}`.trim(), null, nonce);
      }
      treeOriginal = treeCopy.value.treeOriginal;
    }

    // Left after the refusal exits above, so a run refused before this point records no session.
    if (session !== undefined) seed.harnessSession = { kind, id: session.id, resumed: session.phase === 'resume' };

    // The bound folder is fingerprinted before the child starts, so the spec postcheck runs only after a run that changed it.
    const specValidateFolder = definition.specValidate && specFolder !== null ? join(workDir, specFolder) : null;
    const specBefore = specValidateFolder !== null ? folderFingerprint(specValidateFolder) : null;

    mkdirSync(evidence.receiptDir as string, { recursive: true, mode: STATE_DIR_MODE });
    seed.dispatchedAt = new Date().toISOString();
    observe(seed, 'dispatching', 'running', { model: posture.value.posture.model, sandbox: posture.value.posture.sandbox });
    // The control timer reads three things while the child works: a stop request an operator wrote
    // beside the lease for this run; for a bot that declares a stall bound, how long the child has
    // written nothing, neither to its output log nor to stderr; and, for a bot that sets an output
    // ceiling, how many bytes its stdout log holds. Each ends the child's group through the abort
    // signal, and the run is recorded under its own reason rather than as the crash the kill would read as.
    const control = new AbortController();
    let ended: { reason: string; class: FailureClass; detail: string } | null = null;
    const asked = readStopRequest(lease, runId);
    if (asked !== null) ended = { reason: STOPPED_BY_OPERATOR, class: 'operator', detail: `by ${asked.by}` };
    if (ended === null && fencedAway !== null) ended = { reason: 'lease-fenced', class: 'environment', detail: fencedAway };
    // A signal to the run's own process ends the child the same way, and the run is recorded as
    // killed. A stop already asked for keeps its own reason, because the child was ending for it.
    const onSignalled = (): void => {
      const signal = watch.caught();
      if (ended === null && signal !== null) ended = { reason: RUNNER_KILLED, class: 'environment', detail: signal };
      control.abort();
    };
    if (watch.ending.aborted) onSignalled();
    else watch.ending.addEventListener('abort', onSignalled, { once: true });
    const delegatedRun = delegateKind !== null;
    // A ceiling is a byte count, and only the log's size is ever read: the output's text stays out of every record.
    const outputCeilingBytes = delegatedRun || definition.maxOutputMib === null ? null : definition.maxOutputMib * 1024 * 1024;
    const stdoutLog = join(runFolderPath, 'stdout.log');
    const finalAnswerPath = join(runFolderPath, FINAL_ANSWER_FILE);
    // The recorder only watches: it is null when the run shows no steps, and whatever happens to it the run goes on.
    // A delegated run has no log here to read.
    const taskLabel = resumeItem === null ? null : resumeItem.questions === undefined ? `${resumeItem.question}\nAnswer: ${resumeItem.answer?.text ?? ''}` : `${questionsOf(resumeItem).map((question) => question.text).join('\n')}\nAnswer: ${resumeItem.answer?.text ?? ''}`;
    const recorder = delegatedRun || !definition.liveSteps || context.config.liveSteps === false ? null : startStepRecorder({
      runId,
      runFolder: runFolderPath,
      stdoutLog,
      kind,
      model: posture.value.posture.model,
      // What this run was asked, without the standing text every prompt of the runner opens with.
      task: taskLabel ?? requestPrompt ?? definition.body.trim(),
      known,
      ...(tree !== null ? { tree: { path: tree.path, baseCommit: tree.baseCommit, checkoutRoot: context.checkoutRoot } } : {}),
    });
    // Pi without its steps prints nothing until it ends, but it keeps a session file. The file of a reopened session holds
    // an earlier run too, so its size is read here, before the child can add to it. In a sandbox the file is out of reach.
    const isSandboxed = context.config.sandbox !== undefined && context.config.sandbox.provider !== 'off';
    const piHome = credentialEnv.value.HOME?.trim() || homedir();
    const piSession = kind !== 'cli-pi' || recorder !== null || session === undefined || isSandboxed ? null : { home: piHome, cwd: workDir, sessionId: session.id, startOffset: 0 };
    const findPiFile = (): string | null => (piSession === null ? null : findPiSessionFile(piSession.home, piSession.cwd, piSession.sessionId));
    if (piSession !== null && session?.phase === 'resume') piSession.startOffset = fileSize(findPiFile()) ?? 0;
    // A child that shows nothing until it ends cannot be told from a stalled one: Pi and Vibe when they do not print
    // their steps, except a Pi with a session file, and both in a sandbox, which hands their output over at the end.
    const isUnjudged = (kind === 'cli-mistral-vibe' || kind === 'cli-pi') && (isSandboxed || (recorder === null && piSession === null));
    const stallMs = delegatedRun || isUnjudged || definition.stallMinutes === null ? null : definition.stallMinutes * minuteMs;
    // A bot that sets stuck_repeats has its child's output read for the same tool error repeating.
    // A delegated run writes no stdout.log, so those stdout-based judges do not apply to it.
    const stuckJudge = delegatedRun || definition.stuckRepeats === null ? null : createStuckJudge(definition.stuckRepeats, { skipWarnings: kind === 'cli-codex' && recorder !== null });
    // The pieces a child prints of its answer are there only because its steps are shown, so they cost it no ceiling.
    const livePieces = recorder === null ? null : createLiveCounter(kind, stdoutLog);
    // A steer line beside the lease is read on every control tick. Only a Pi run with its steps showing and a
    // read-only sandbox, on the host path, is offered a live stdin to forward one through. Every other run
    // still reads its lines, so an undelivered one falls back to a queued request at the end of the run.
    // A holder that is not registered yet leaves its line pending for the next tick.
    const steerOffered = kind === 'cli-pi' && recorder !== null && posture.value.posture.sandbox === 'read-only' && !isSandboxed;
    let steerWrite: ((line: { messageId: string; text: string; mode: SteerRequest['mode'] }) => boolean) | null = null;
    let steerOffset = 0;
    const steersSeen = new Map<string, SteerRequest>();
    const steersRefused = new Set<string>();
    const steersForwarded = new Set<string>();
    const pollSteers = (): void => {
      const read = readSteerLinesFrom(lease, runId, steerOffset);
      let blocked = false;
      for (const { request, offset, nextOffset } of read.lines) {
        if (!steersSeen.has(request.messageId)) steersSeen.set(request.messageId, request);
        if (steersRefused.has(request.messageId) || steersForwarded.has(request.messageId)) {
          steerOffset = nextOffset;
          continue;
        }
        // The text reaches the program only here, so it passes the stored-secret check every prompt passes.
        if (findSecretLiteral(request.text, known) !== null) {
          steersRefused.add(request.messageId);
          writeSteerAck(lease, { messageId: request.messageId, state: 'refused', reason: 'body-secret' });
          steerOffset = nextOffset;
          continue;
        }
        // A leading slash reads as a command to the child and its start could
        // not be told apart, so it skips live forwarding and falls back at the
        // end instead of blocking every line behind it.
        if (request.text.startsWith('/')) {
          steerOffset = nextOffset;
          continue;
        }
        // At most the pending cap of distinct messages goes live in one run.
        // Further lines stay seen here and fall back when the run ends.
        if (steersForwarded.size >= STEER_PENDING_CAP) {
          steerOffset = nextOffset;
          continue;
        }
        if (steerWrite === null || !steerWrite({ messageId: request.messageId, text: request.text, mode: request.mode })) {
          steerOffset = offset;
          blocked = true;
          break;
        }
        steersForwarded.add(request.messageId);
        steerOffset = nextOffset;
      }
      // Lines for other runs and lines that do not parse are settled for this
      // run, so an unblocked pass moves past them instead of rescanning the
      // whole steer file on every tick.
      if (!blocked) steerOffset = read.endOffset;
    };
    let stuckByExecutor = false;
    let lastSize = -1;
    let piFile: string | null = null;
    const pollMs = input.controlPollMs ?? CONTROL_POLL_MS;
    // Counted in looks and not by a clock, which jumps when the computer wakes and would make a sleep the child's silence.
    let quietMs = 0;
    const controlTimer = setInterval(() => {
      if (ended !== null) return;
      if (fencedAway !== null) {
        ended = { reason: 'lease-fenced', class: 'environment', detail: fencedAway };
        control.abort();
        return;
      }
      const stop = readStopRequest(lease, runId);
      if (stop !== null) {
        ended = { reason: STOPPED_BY_OPERATOR, class: 'operator', detail: `by ${stop.by}` };
        control.abort();
        return;
      }
      pollSteers();
      const stuck = stuckJudge === null ? null : stuckJudge.readLog(stdoutLog);
      if (stuck !== null) {
        stuckByExecutor = stuck.executorError;
        ended = { reason: STUCK_REPEATING_ERROR, class: 'author', detail: stuck.detail };
        control.abort();
        return;
      }
      if (outputCeilingBytes === null && stallMs === null) return;
      // One size read serves the ceiling and the stall bound, so a bot that sets both pays for one.
      let size = 0;
      try {
        size = statSync(stdoutLog).size;
      } catch {
        // A log not yet written is an empty one, so it can never reach a ceiling before its child writes.
        size = 0;
      }
      // The pieces are counted only once the whole log is over the ceiling, which most never are.
      const written = outputCeilingBytes !== null && size >= outputCeilingBytes ? size - (livePieces?.upTo(size) ?? 0) : 0;
      if (outputCeilingBytes !== null && written >= outputCeilingBytes) {
        ended = { reason: OUTPUT_CAPPED, class: 'budget', detail: `${written} bytes written of a ${outputCeilingBytes} byte ceiling` };
        control.abort();
        return;
      }
      if (stallMs === null) return;
      if (piSession !== null) {
        piFile ??= findPiFile();
        const piSize = fileSize(piFile);
        // Until this run's own entries are seen, silence says nothing: Pi may still be starting, or keep its file
        // elsewhere while an old one stands here. The bound counts from the moment they are.
        if (piSize === null || piSize === piSession.startOffset) {
          piFile = null;
          quietMs = 0;
          return;
        }
        size += piSize;
      }
      if (size !== lastSize) {
        lastSize = size;
        quietMs = 0;
        return;
      }
      quietMs += pollMs;
      if (quietMs >= stallMs) {
        ended = { reason: STALLED, class: 'environment', detail: `no output for ${Math.round(quietMs / 1000)} s` };
        control.abort();
      }
    }, pollMs);
    controlTimer.unref();
    let outcome: DispatchOutcome;
    let runChild: RunChild | null = null;
    let postcheckChild: RunChild | null = null;
    let egress: DispatchEgress | undefined;
    let egressToken: { paths: EgressPaths; token: string } | null = null;
    let browserRun: BrowserRun | null = null;
    let browserToken: { paths: EgressPaths; token: string } | null = null;
    let browserHandover: BrowserHandover | undefined;
    let spentApproval: { itemId: string; spentAt: string } | null = null;
    let childSpawned = false;
    let releaseFailure: string | null = null;
    try {
      if (ended === null && resumeItem !== null && resumeUngated) {
        // A stop written after the first read ends the run here, before the approval is spent or a child starts.
        input.beforeApprovalSpend?.();
        const stop = readStopRequest(lease, runId);
        if (stop !== null) {
          ended = { reason: STOPPED_BY_OPERATOR, class: 'operator', detail: `by ${stop.by}` };
          control.abort();
        }
      }
      if (ended === null && resumeItem !== null && resumeUngated) {
        const used = useApproval({
          stateRoot: context.stateRoot,
          identity: context.identity,
          itemId: resumeItem.id,
          args: resumeApprovalArgs,
          nonce: resumeItem.nonce ?? '',
        });
        if (!used.ok) {
          settleUnusedTree(seed, tree, parkedTree !== null && parkedTree.value !== null, context.checkoutRoot, env);
          return await refusalRecord(context.stateRoot, seed, used.reason as RefusalCause, used.detail ?? null, resumeItem.id, nonce);
        }
        const spentAt = used.value.nonceSpentAt ?? null;
        resumeItem = used.value;
        if (spentAt !== null) spentApproval = { itemId: used.value.id, spentAt };
      }
      if (ended === null && context.config.egress?.enforce === true && delegateKind === null) {
        const proxyBase = gatewayProxyUrl(context.stateRoot, context.identity);
        if (proxyBase === null) {
          egress = { enforce: true };
        } else {
          const allow = buildEgressAllowlist({ config: context.config.egress, bot: definition.egress });
          const paths = egressPaths(identityStatePaths(context.stateRoot, context.identity).base);
          sweepEgressTokens(paths, new Date());
          const token = mintEgressToken(paths, {
            runId,
            allow: allow.entries,
            refusalsFile: egressRefusalsFile(paths, runId),
            expiresAt: new Date(Date.now() + boundSeconds * 1000 + DISPATCH_KILL_GRACE_MS).toISOString(),
          });
          egressToken = { paths, token };
          recorder?.addSecret('egress-run-token', token);
          egress = { enforce: true, proxyUrl: withEgressCredentials(proxyBase, runId, token) };
        }
      }
      // The browser of a run that asked for one starts before its child, on
      // a second token whose list is only the sites the bot itself listed.
      if (ended === null && definition.browser === true && delegateKind === null && context.config.egress?.enforce === true) {
        const proxyBase = gatewayProxyUrl(context.stateRoot, context.identity);
        if (proxyBase !== null) {
          const paths = egressPaths(identityStatePaths(context.stateRoot, context.identity).base);
          sweepEgressTokens(paths, new Date());
          const minted = mintBrowserEgressToken({
            paths,
            runId,
            allow: definition.egress?.allow ?? [],
            refusalsFile: egressRefusalsFile(paths, runId),
            expiresAt: new Date(Date.now() + boundSeconds * 1000 + DISPATCH_KILL_GRACE_MS).toISOString(),
            proxyBase,
          });
          browserToken = minted;
          recorder?.addSecret('browser-run-token', minted.token);
          const started = await startRunBrowserForRun({
            runId,
            profileDir: browserProfileDir(context.stateRoot, context.identity, input.botId),
            runDir: runFolderPath,
            proxyUrl: minted.proxyUrl,
            checkoutRoot: context.checkoutRoot,
            stateRoot: context.stateRoot,
            env,
            allow: definition.egress?.allow ?? [],
            ...(input.startBrowser !== undefined ? { starter: input.startBrowser } : {}),
          });
          if (!started.ok) {
            settleUnusedTree(seed, tree, parkedTree !== null && parkedTree.value !== null, context.checkoutRoot, env);
            return await refusalRecord(context.stateRoot, seed, started.reason as RunRefusalCause, started.detail ?? null, null, nonce);
          }
          browserRun = started.value.browser;
          browserHandover = started.value.handover;
        }
      }
      // The child reads the tree with plain git, so it carries the setting that shows a change to
      // a left-out file. The setting rides in a copy made for this run.
      const childEnv: Record<string, string> = { UTCP_CONFIG_FILE: utcp.value.path, [COMMIT_TRAILER_ENV]: commitTrailer(input.botId, runId), ...secretEnv, ...cursorEnv };
      addGitConfig(childEnv, 'core.sparseCheckout', 'true');
      // A stop that landed before the child started ends the run here, with no child.
      outcome = ended !== null ? { clean: false, reason: null, detail: null, class: null, runnerExit: 0, stdout: '', stderr: '', elapsedMs: 0, dispatched: false } : await dispatchHeadless({
        executor: posture.value.executor,
        prompt,
        cwd: workDir,
        runId,
        // The owner namespace or the shared vault already filled the executor credential into this environment.
        parentEnv: credentialEnv.value,
        metered: definition.metered,
        // A routed bot's child reaches its model only through the gateway. Its spend is counted against the
        // request it serves, and a resume counts against the run it continues, so no attempt gets a fresh cap.
        ...(definition.gateway
          ? {
              gateway: {
                stateRoot: context.stateRoot,
                identity: context.identity,
                requestId: request.kind === 'queued' || request.kind === 'resume' ? request.requestId : null,
                resumedRunId: resumeItem?.runId ?? null,
                ...(input.ledgerKey !== undefined ? { ledgerKey: input.ledgerKey } : {}),
                maxCostUsd: definition.budget.maxCostUsd ?? null,
                model: typeof definition.runtime.model === 'string' ? definition.runtime.model : null,
              },
            }
          : {}),
        // Enforced egress routes the child through the gateway service's loopback proxy.
        ...(egress !== undefined ? { egress } : {}),
        ...(browserHandover !== undefined ? { browser: browserHandover } : {}),
        // The posture already decided the boundary, so dispatch only wraps what it was handed.
        ...(posture.value.posture.confinement !== undefined ? { confinement: posture.value.posture.confinement } : {}),
        ...(posture.value.posture.lockedStart === false ? { lockedStart: false } : {}),
        ...(delegateKind !== null
          ? {
              delegate: delegateKind,
              delegateMaxMs: definition.budget.maxDurationMinutes * minuteMs,
              delegateBranch: branch,
            }
          : {}),
        boundSeconds,
        boundIsBudget,
        stateLogPath: join(evidence.ledgerDir as string, 'state.jsonl'),
        receiptDir: evidence.receiptDir as string,
        stdoutLogPath: stdoutLog,
        extraEnv: childEnv,
        ...(input.buildCommand !== undefined ? { buildCommand: input.buildCommand } : {}),
        ...(input.guard !== undefined ? { guard: input.guard } : {}),
        ...(session !== undefined ? { session } : {}),
        ...(recorder !== null ? { liveSteps: { finalAnswerPath, onRunSecret: recorder.addSecret } } : {}),
        ...(steerOffered
          ? {
              steerReady: (holder: { write: (line: { messageId: string; text: string; mode: SteerRequest['mode'] }) => boolean }) => {
                steerWrite = holder.write;
                pollSteers();
              },
              steerPoll: pollSteers,
            }
          : {}),
        // The sandbox choice comes from the config this run's approval checked, never the copy in its own tree.
        repoConfig: context.config,
        abortSignal: control.signal,
        // A child that reports on stderr is working even while its stdout log stands still.
        onActivity: () => {
          quietMs = 0;
        },
        // A remote sandbox reports no pid, so the command being sent is what keeps a spent approval spent.
        onCommitted: () => {
          childSpawned = true;
        },
        // The child outlives this process if it dies, so the side file names it for the drain that comes next.
        // The child is named before its start token is read, because that read runs `ps` and can
        // take seconds: a run that dies inside it has still left the child where a drain looks. A
        // child with no token is judged by its group alone, which only a live group passes.
        onSpawn: (pid) => {
          childSpawned = true;
          const deadline = new Date(Date.now() + boundSeconds * 1000 + DISPATCH_KILL_GRACE_MS).toISOString();
          // The handler signals only this group, the one the spawn just named, never one read from disk.
          watch.child({ pid, pgid: pid, startToken: null, deadline });
          const record = (startToken: string | null): void => {
            const child: RunChild = { pid, pgid: pid, startToken, deadline };
            runChild = child;
            const snapshot = { ownerPid: process.pid, acquireNonce: nonce, seed, child } satisfies LeaseSideFile;
            try {
              writeStateAtomic(sidePath, snapshot);
            } catch {
              // A side file that cannot be rewritten keeps its last form, and the run goes on.
            }
            const fence = sharedFence;
            if (fence !== null) {
              void enqueueFenceWrite(fence, 'lease-side.json', snapshot)
                .then((fenced) => {
                  if (!fenced.ok && fenced.reason === 'lease-fenced' && ended === null) {
                    ended = { reason: 'lease-fenced', class: 'environment', detail: 'the shared lease was fenced during dispatch' };
                    control.abort();
                  }
                })
                .catch(() => undefined);
            }
          };
          record(null);
          const startToken = processStartToken(pid);
          if (startToken !== null) record(startToken);
        },
      });
    } finally {
      clearInterval(controlTimer);
      watch.ending.removeEventListener('abort', onSignalled);
      watch.child(null);
      if (browserRun !== null) await browserRun.stop().catch(() => undefined);
      if (browserToken !== null) revokeEgressToken(browserToken.paths, browserToken.token);
      if (egressToken !== null) revokeEgressToken(egressToken.paths, egressToken.token);
      if (tree !== null && treeOriginal !== undefined) restoreTreeUtcpConfig(tree.path, treeOriginal);
      // A dispatch that started no child gives the approval back on both a returned and a thrown
      // dispatch outcome, before the run is recorded refused or failed, so the request's next
      // attempt can spend it. A crash of this process between the spend and the child still keeps
      // the approval spent, which fails closed.
      if (spentApproval !== null && !childSpawned) {
        const released = releaseApproval({
          stateRoot: context.stateRoot,
          identity: context.identity,
          itemId: spentApproval.itemId,
          spentAt: spentApproval.spentAt,
        });
        if (!released.ok) releaseFailure = `approval release failed: ${released.reason}`;
      }
    }
    // Lines that landed while the run ended are included because the sweep
    // reads the steer file from the start. This call stays here so the
    // delivered acknowledgments and the observation land before the record.
    // The release sweep runs the same queueing again for any line that lands
    // after it. A repeat enqueue answers duplicate.
    sweepSteerFallback({
      lease,
      runId,
      stateRoot: context.stateRoot,
      identity: context.identity,
      checkoutRoot: context.checkoutRoot,
      botId: input.botId,
      env,
      known,
      delivered: outcome.deliveredSteers ?? [],
      onFallback: (_messageId, queued, detail) => {
        observe(seed, 'steer-fallback', queued ? 'queued' : 'refused', queued ? { request: detail } : { reason: detail, detail: 'Send the message again with bots chat' });
      },
    });
    const why = ended as { reason: string; class: FailureClass; detail: string } | null;
    // A provider outage the executor itself kept reporting is still the provider's, so it keeps the wait and retry
    // the queue gives it. A repeated tool error stays stuck even when a provider word shows up elsewhere in the output.
    const providerKept = why?.reason === STUCK_REPEATING_ERROR && stuckByExecutor && outcome.reason === PROVIDER_UNAVAILABLE;
    if (why !== null && !providerKept) outcome = { ...outcome, clean: false, reason: why.reason, class: why.class, detail: why.detail };

    const delegated = outcome.delegate;
    if (delegated !== undefined) {
      seed.evidence = {
        ...seed.evidence,
        vendorTaskId: delegated.id,
        vendorUrl: delegated.url,
        vendorBranch: delegated.branch,
        vendorState: delegated.state,
      };
      if (delegated.state === 'unavailable') {
        settleUnusedTree(seed, tree, parkedTree !== null && parkedTree.value !== null, context.checkoutRoot, env);
        const detail = withReleaseFailure(delegated.reason ?? outcome.detail ?? 'vendor CLI unavailable', releaseFailure);
        return await refusalRecord(context.stateRoot, seed, 'delegate-unavailable', detail, null, nonce);
      }
    }

    // The builder resolved the agent a read-only OpenCode child would run and found a
    // write action left open, so no child was started: a refusal, not a failed run.
    if (outcome.reason === READ_ONLY_UNCONFINED) {
      // The tree was made before the builder could refuse, and no child touched it.
      settleUnusedTree(seed, tree, parkedTree !== null && parkedTree.value !== null, context.checkoutRoot, env);
      return await refusalRecord(context.stateRoot, seed, 'read-only-unconfined', withReleaseFailure(outcome.detail, releaseFailure), null, nonce);
    }
    // The builder shape cannot call the browser tools, so no child was started.
    if (outcome.reason === BROWSER_TOOL_UNSUPPORTED) {
      settleUnusedTree(seed, tree, parkedTree !== null && parkedTree.value !== null, context.checkoutRoot, env);
      const detail = withReleaseFailure(outcome.detail, releaseFailure);
      return await refusalRecord(context.stateRoot, seed, 'browser-tool-unsupported', detail, null, nonce);
    }
    // The child would have started with a metered provider key the bot did not choose, so no child was started.
    if (outcome.reason === VIBE_METERED_KEY || outcome.reason === METERED_KEY_IN_RUN) {
      settleUnusedTree(seed, tree, parkedTree !== null && parkedTree.value !== null, context.checkoutRoot, env);
      const detail = withReleaseFailure(outcome.detail, releaseFailure);
      return await refusalRecord(context.stateRoot, seed, outcome.reason as RefusalCause, detail, null, nonce);
    }

    const postRunCauses: PostRunCause[] = [];
    // The scan may put a cleaned copy of the steps file in its place, so nothing may still be writing to it.
    const wasSignalled = watch.caught() !== null;
    const isHurried = wasSignalled || outcome.reason === STOPPED_BY_OPERATOR;
    const hurryRecorder = (): void => void recorder?.stop(RECORDER_HURRIED_STOP_MS);
    watch.ending.addEventListener('abort', hurryRecorder, { once: true });
    await recorder?.stop(isHurried ? RECORDER_HURRIED_STOP_MS : RECORDER_STOP_MS);
    watch.ending.removeEventListener('abort', hurryRecorder);
    // Without its recorder this run would be closed by now, so a signal that came during the wait takes no outcome from it.
    const isSignalledInWait = !wasSignalled && watch.caught() !== null;
    if (recorder !== null) {
      try {
        if (removeLiveLines(kind, stdoutLog)) outcome = { ...outcome, stdout: readOutputEnd(stdoutLog) };
      } catch (error: unknown) {
        // The log then keeps the pieces, which the scan below cleans like every other line.
        process.stderr.write(`bots: the pieces of the answer stay in the log of run ${runId}: ${(error as NodeJS.ErrnoException).code ?? 'unknown error'}\n`);
      }
    }
    // The scan runs before anything reads the child's output, so the answer text, the decision
    // marker and the delivery message all come from the redacted copy.
    const scanned = scanRunOutput(known, outcome, [runFolderPath, evidence.receiptDir as string], runFolderPath);
    outcome = { ...outcome, stdout: scanned.stdout, stderr: scanned.stderr };
    if (scanned.stderr !== '') process.stderr.write(scanned.stderr);
    if (scanned.cause !== null) postRunCauses.push(scanned.cause);
    // The tool-result scan reads the redacted copy only, and a scan that cannot read its
    // kind's stream fails closed so the grant guard treats an unreadable stream like a hit.
    let toolResultReason = carriedToolResultReason;
    if (outcome.dispatched) {
      let contentScan: ContentScan;
      try {
        contentScan = scanToolResults(outcome.outputFormat ?? EXECUTOR_ADAPTER_CAPABILITIES[kind].logFormat, outcome.stdout);
      } catch {
        contentScan = { status: 'unavailable', reason: 'scan-error' };
      }
      // A resumed run carries the parked record's taint on its own record, so a chain of resumes
      // keeps skipping the standing grant rather than trusting only the fresh scan.
      if (contentScan.status === 'scanned' && carriedContentScan !== undefined) {
        const carriedReason = contentScanSkipReason(carriedContentScan);
        if (carriedReason === 'tool-result-scan-unavailable' && carriedContentScan.status === 'unavailable') {
          contentScan = { status: 'unavailable', reason: carriedContentScan.reason };
        } else if (carriedReason === 'tool-result-injection-high' && carriedContentScan.status === 'scanned') {
          const seen = new Set(contentScan.warnings.map((warning) => `${warning.rule}:${warning.severity}`));
          const carried = carriedContentScan.warnings.filter(
            (warning) => warning.severity === 'high' && !seen.has(`${warning.rule}:${warning.severity}`),
          );
          if (carried.length > 0) contentScan = { ...contentScan, warnings: [...contentScan.warnings, ...carried] };
        }
      }
      seed.contentScan = contentScan;
      const freshReason = contentScanSkipReason(contentScan);
      if (freshReason !== null) toolResultReason = freshReason;
    }

    // A timeout or budget stop keeps its class even when the child asked a question first,
    // and so does a Vibe run whose own record says it did not finish.
    const stopped = outcome.reason === 'timeout'
      || outcome.reason === 'maxDurationReached'
      || outcome.reason === STOPPED_BY_OPERATOR
      || outcome.reason === STALLED
      || outcome.reason === STUCK_REPEATING_ERROR
      || outcome.reason === OUTPUT_CAPPED
      || outcome.reason === RUNNER_KILLED
      || outcome.reason === VIBE_RUN_UNFINISHED
      || outcome.reason === COST_CAPPED
      || outcome.runnerExit !== 0;
    const decoded = outcome.dispatched && !stopped ? runAnswerText(kind, outcome.outputFormat, outcome.stdout, finalAnswerPath) : null;
    // The decoded answer is checked again, because decoding a JSON stream can turn an escaping
    // no scan form predicted back into the stored value.
    const answerScan = decoded === null ? null : scanAnswer(known, decoded);
    const answer = answerScan === null ? null : answerScan.text;
    if (answerScan !== null && answerScan.stretches > 0) {
      const names = [...new Set(answerScan.names)].sort();
      const at = postRunCauses.findIndex((row) => row.cause === 'secret-in-output');
      const prior = at === -1 ? null : (postRunCauses[at] as PostRunCause);
      if (prior === null) {
        postRunCauses.push({ cause: 'secret-in-output', names, detail: `${answerScan.stretches} stretches in answer` });
      } else {
        postRunCauses[at] = {
          ...prior,
          names: [...new Set([...prior.names, ...names])].sort(),
          detail: prior.detail === null ? 'answer' : `${prior.detail}, answer`,
        };
      }
    }
    const signal = answer !== null ? parseDecisionMarkers(answer) : { kind: 'none' as const };

    // A vendor works on its own branch, so this checkout never holds the work of a delegated run, not even
    // once the vendor reports the task finished. Every step that would judge that work, or start more of
    // it, is left out of this run.
    const handedOff = outcome.clean && outcome.delegate !== undefined;
    let exit: RunRecord['exit'];
    let result: RunOutcome;
    if (signal.kind === 'questions') {
      const blocks = signal.questions;
      const firstBlock = blocks[0] as DecisionQuestion;
      const classifiedResults = blocks.map((block) => classifyAction(block.question));
      const classified = classifiedResults.find((result) => !result.ok) ?? (classifiedResults[0] as ReturnType<typeof classifyAction>);
      if (!classified.ok) {
        // A declaration outside the seven kinds is the bot's own mistake, so the run fails rather than parks.
        exit = { reason: 'action-kind-invalid', class: 'author', needsYouItemId: null, refusal: null, detail: `${classified.detail ?? 'invalid action name'}. Fix the action name in that block. Run the bot again` };
        result = { kind: 'failed', reason: exit.reason, class: 'author', runId, recordPath: null, recursionGuard: false };
        observe(seed, 'action-kind', 'refused', { detail: classified.detail ?? null });
      } else {
        const created = new Date();
        // A chat-started run names its conversation on the item, so the resumed answer is appended where the person asked.
        const conversationId = request.kind === 'queued' || request.kind === 'resume' ? request.conversationId ?? null : null;
        // The chat and the message it answers travel on the item too, so its resume answers that chat and only while that message stands.
        const replyTarget = request.kind === 'queued' || request.kind === 'resume' ? request.delivery ?? null : null;
        const askedMessageId = request.kind === 'resume'
          ? request.askedMessageId ?? null
          : request.kind === 'queued' && request.source === CHAT_SOURCE && (request.eventKey ?? '').startsWith(`${CHAT_SOURCE}:`) ? (request.eventKey as string).slice(CHAT_SOURCE.length + 1) : null;
        // A batch is several blocks and nothing else. One block with a description keeps the stored list for its descriptions and otherwise takes the whole path of a plain single question.
        const batch = blocks.length > 1;
        const described = blocks.some((block) => block.options?.some((option) => option.description !== null) === true);
        const parkedBatch = batch || described ? parkedBatchQuestions(blocks) : null;
        const batchQuestions = parkedBatch !== null && parkedBatch.ok ? parkedBatch.value : undefined;
        const item: NeedsYouItem = {
          id: runId,
          runId,
          botId: input.botId,
          identity: context.identity,
          question: firstBlock.question,
          options: firstBlock.options === null ? null : firstBlock.options.map((option) => option.label),
          ...(batchQuestions !== undefined ? { questions: batchQuestions } : {}),
          // A batch holds answer questions only in this stage, so the verdict stands on the item and no later reader reads the words again.
          ...(batch ? { asks: 'answer' as const } : {}),
          createdAt: created.toISOString(),
          expiresAt: needsYouExpiry(created, context.config.needsYou.expiryDays),
          evidence: [evidence.runFolder, evidence.ledgerDir, evidence.receiptDir, evidence.observabilityStream].filter(
            (entry): entry is string => entry !== null,
          ),
          prompt,
          // The first prompt of the chain is kept once, so no later run is built from one that holds an older yes.
          basePrompt: resumeItem === null ? prompt : resumeItem.basePrompt ?? resumeItem.prompt,
          ...(resumeItem !== null ? { earlier: earlierOf(resumeItem) } : {}),
          specFolder,
          answer: null,
          resumeRequestId: null,
          grants: batch ? null : {
            kind: classified.value,
            action: clipAction(firstBlock.question),
            rung: decideApproval({ kind: classified.value }).rung,
            scope: null,
            grantedBy: null,
            grantedAt: null,
          },
          ...(conversationId !== null ? { conversationId } : {}),
          ...(replyTarget !== null ? { replyTarget } : {}),
          ...(askedMessageId !== null ? { askedMessageId } : {}),
        };
        const bound: Result<NeedsYouItem> = batch ? { ok: true, value: item } : prepareApprovalItem(item, firstBlock.args);
        const tooLong = bound.ok && !batch ? actionTooLong(bound.value) : null;
        const prepared: Result<NeedsYouItem> = parkedBatch !== null && !parkedBatch.ok
          ? { ok: false, reason: parkedBatch.reason, detail: parkedBatch.detail }
          : tooLong === null ? bound : { ok: false, reason: ACTION_TOO_LONG, detail: tooLong };
        if (!prepared.ok) {
          // Unbindable arguments or a refused binding fail the run rather than parking an unguarded item.
          exit = {
            reason: prepared.reason,
            class: 'author',
            needsYouItemId: null,
            refusal: null,
            ...(prepared.detail !== undefined ? { detail: prepared.detail } : {}),
          };
          result = { kind: 'failed', reason: prepared.reason, class: 'author', runId, recordPath: null, recursionGuard: false };
          observe(seed, 'approval-binding', 'refused', { reason: prepared.reason, ...(prepared.detail !== undefined ? { detail: prepared.detail } : {}) });
        } else {
          // A permission the operator gave answers for them. The item keeps why one the bot holds did not, so the next
          // card can say it. A batch holds answer questions only in this stage, so no permission answers it.
          const standing = batch ? { grant: null, passedOver: null } : decideStanding({
            asked: standingQuestionOf(prepared.value),
            place: standingPlace({ stateRoot: context.stateRoot, identity: context.identity, botId: input.botId, checkoutRoot: context.checkoutRoot, env }),
            flagged: givenTextFlagged || toolResultReason !== null,
            now: created,
          });
          const { passedOver } = standing;
          if (passedOver !== null) {
            const reason = passedOver.because === 'injection-warning'
              ? givenTextFlagged ? 'injection-warning-high' : toolResultReason ?? 'tool-result-injection-high'
              : passedOver.because === 'other-place' ? 'grant-target-not-covered' : passedOver.because;
            observe(seed, 'standing-grant', 'skipped', { reason, detail: passedOver.grantId });
          }
          const boundItem: NeedsYouItem = passedOver === null
            ? prepared.value
            : { ...prepared.value, askedAgain: passedOver.because, ...(passedOver.endedAt !== undefined ? { askedAgainAt: passedOver.endedAt } : {}) };
          const written = writeNeedsYouItem(context.stateRoot, boundItem);
          if (written.ok) {
            writeGenerationStamp(context.stateRoot, context.identity);
            if (standing.grant !== null) {
              const { grant } = standing;
              // The use is written before the answer, so a use that cannot be counted asks the operator.
              const fitted = grantedPromptFits(boundItem);
              const used = !fitted.ok ? fitted : recordGrantUse(context.stateRoot, context.identity, grant, { itemId: runId, now: created });
              const granted = !used.ok ? used : answerByGrant({
                stateRoot: context.stateRoot,
                item: boundItem,
                grant,
                checkoutRoot: context.checkoutRoot,
                enqueue: enqueueRequest,
                now: created,
              });
              if (granted.ok) {
                // The grant answered for the operator, so no notice asks them to decide, on a chat or anywhere else.
                seed.delivery = null;
                seed.replyTarget = null;
                // The record names who answered, as it does after an operator's answer: the operator who gave the grant.
                seed.answeredBy = grant.grantedBy;
                seed.answeredByGrant = grant.grantId;
              }
              observe(seed, 'standing-grant', granted.ok ? 'applied' : 'refused', { grantId: grant.grantId, ...(granted.ok ? {} : { reason: granted.reason }) });
            }
            exit = { reason: AWAITING_DECISION, class: 'operator', needsYouItemId: runId, refusal: null };
            result = { kind: 'awaiting-decision', runId, recordPath: null, itemId: runId };
          } else {
            // A parked run must point at an item that exists; without one it is the runner's failure.
            const reason = `needs-you-item-refused:${written.reason}`;
            exit = { reason, class: 'hub', needsYouItemId: null, refusal: null, detail: `${written.detail ?? written.reason}. Check the state folder and run the bot again` };
            result = { kind: 'failed', reason, class: 'hub', runId, recordPath: null, recursionGuard: false };
          }
        }
      }
    } else if (signal.kind === 'args-invalid') {
      exit = { reason: 'args-invalid', class: 'author', needsYouItemId: null, refusal: null, detail: signal.detail };
      result = { kind: 'failed', reason: 'args-invalid', class: 'author', runId, recordPath: null, recursionGuard: false };
      observe(seed, 'decision-marker', 'refused', { reason: 'args-invalid', detail: signal.detail });
    } else if (signal.kind === 'empty') {
      exit = { reason: 'decision-marker-empty', class: 'author', needsYouItemId: null, refusal: null, detail: 'print the question after the marker. Run the bot again' };
      result = { kind: 'failed', reason: exit.reason, class: 'author', runId, recordPath: null, recursionGuard: false };
    } else if (outcome.clean && outcome.outputFormat !== undefined && answer === null) {
      // The answer may have been a question for the operator, so a lost one never reads as a finished run.
      exit = { reason: ANSWER_UNREADABLE, class: 'environment', needsYouItemId: null, refusal: null };
      result = { kind: 'failed', reason: ANSWER_UNREADABLE, class: 'environment', runId, recordPath: null, recursionGuard: false };
    } else if (outcome.clean) {
      exit = { reason: STOP.converged as string, class: null, needsYouItemId: null, refusal: null };
      result = { kind: 'completed', runId, recordPath: null, answer, ...(handedOff ? { handedOff: true } : {}) };
      // A run that says it succeeded is checked by the bot's own postcheck, in the folder it worked in, with
      // the precheck's environment and bound. Only the exit code counts. A failed check is the bot's failure
      // and counts toward the streak; the work it did stays on disk, so its request is never run again.
      if (definition.postcheck !== null && handedOff) {
        observe(seed, 'postcheck', 'skipped', { reason: HANDED_OFF });
      } else if (definition.postcheck !== null) {
        // A postcheck that runs a bots verb of its own resolves the state root through the same
        // pins the precheck gets, so the collect reads the state file this run is bound to.
        const ticketsPostcheck = namesTicketsCommands(null, definition.postcheck);
        const checked = await runPrecheck(definition.postcheck, workDir, env, input.precheckTimeoutMs ?? PRECHECK_TIMEOUT_MS, (group) => {
          watch.child(group);
          if (group !== null) postcheckChild = { ...group, startToken: processStartToken(group.pid) };
        }, [], ticketsPostcheck ? { pins: { stateRoot: context.stateRoot, identity: context.identity } } : {});
        const passed = checked === null || checked.cause === 'precheck-silent';
        if (!passed) {
          exit = { reason: POSTCHECK_FAILED, class: 'author', needsYouItemId: null, refusal: null, detail: checked.detail };
          result = { kind: 'failed', reason: POSTCHECK_FAILED, class: 'author', runId, recordPath: null, recursionGuard: false };
        }
        observe(seed, 'postcheck', passed ? 'passed' : 'failed', passed ? {} : { detail: checked.detail });
      }
      // A bot that opted in has the spec folder it changed checked by the spec validator, under the
      // same bound. Only its RESULT: PASSED line passes; a validator missing from the tree fails too,
      // because the operator asked for the check.
      if (handedOff && specValidateFolder !== null) {
        observe(seed, 'spec-validate', 'skipped', { reason: HANDED_OFF });
      } else if (result.kind === 'completed' && specValidateFolder !== null && specBefore !== null && folderFingerprint(specValidateFolder) !== specBefore) {
        const validator = specValidatorPath(context.skilledTree);
        const checked = existsSync(validator)
          ? await runPrecheck(SPEC_VALIDATE_SCRIPT, workDir, env, input.precheckTimeoutMs ?? PRECHECK_TIMEOUT_MS, (group) => {
            watch.child(group);
            if (group !== null) postcheckChild = { ...group, startToken: processStartToken(group.pid) };
          }, [validator, specValidateFolder])
          : { cause: 'precheck-failed' as const, detail: `validate.sh is missing at ${validator}` };
        if (checked !== null) {
          const detail = `spec validate: ${specFolder} did not print RESULT: PASSED (${checked.detail})`;
          exit = { reason: POSTCHECK_FAILED, class: 'author', needsYouItemId: null, refusal: null, detail };
          result = { kind: 'failed', reason: POSTCHECK_FAILED, class: 'author', runId, recordPath: null, recursionGuard: false };
        }
        observe(seed, 'spec-validate', checked === null ? 'passed' : 'failed', checked === null ? {} : { detail: checked.detail });
      }
      // A completed run that found nothing worth telling keeps quiet to its targets, and its record says so.
      if (result.kind === 'completed' && answer !== null && parseNoUpdateMarker(answer)) seed.noUpdate = true;
    } else {
      const reason = outcome.reason ?? 'error';
      const kept = DETAILED_EXITS.has(reason) ? outcome.detail : null;
      const detail = withReleaseFailure(kept !== null && reason === COMMAND_INVALID ? commandInvalidDetail(known, kept) : kept, releaseFailure);
      exit = { reason, class: outcome.class, needsYouItemId: null, refusal: null, ...(detail !== null ? { detail } : {}) };
      result = {
        kind: 'failed',
        reason,
        class: outcome.class,
        runId,
        recordPath: null,
        recursionGuard: outcome.runnerExit === EXIT_CODES.recursionGuard,
        ...(reason === PROVIDER_UNAVAILABLE && outcome.resetAt !== undefined ? { resetAt: outcome.resetAt } : {}),
        ...(outcome.delegate?.state === STARTED_UNKNOWN ? { startedUnknown: true } : {}),
      };
    }

    // A signal that came after the child exited, while the postcheck ran, ended the check rather
    // than the bot, so the run is recorded as killed. A run the control timer already ended keeps
    // that reason, and a parked question keeps its item and its exit.
    const signalledLate = watch.caught();
    if (signalledLate !== null && !isSignalledInWait && why === null && exit.needsYouItemId === null) {
      exit = runnerKilledExit(signalledLate);
      result = { kind: 'failed', reason: RUNNER_KILLED, class: 'environment', runId, recordPath: null, recursionGuard: false };
    }

    // One result event per run, keyed by the run id. A failed write is
    // retried by re-sending this same event; the run is never dispatched twice.
    const event = resultLedger.value.prepare({
      runId,
      botId: input.botId,
      reason: exit.reason,
      class: exit.class,
      needsYouItemId: exit.needsYouItemId,
    });
    if (input.beforeResultEvent !== undefined) await input.beforeResultEvent();
    const sent = await sendResultEvent(resultLedger.value, event);
    let resultEventId: string | null = resultEventKey(runId);
    if (!sent.ok) {
      resultEventId = null;
      // A parked run's item still holds the bot, so the failed exit keeps naming it.
      exit = { reason: RESULT_EVENT_UNRECORDED, class: 'hub', needsYouItemId: exit.needsYouItemId, refusal: null };
      result = { kind: 'failed', reason: exit.reason, class: 'hub', runId, recordPath: null, recursionGuard: false };
      observe(seed, 'result-event-unrecorded', 'stopped', { detail: sent.reason, attempts: sent.attempts });
    }
    // A signal caught from here on, while the result event was sent, came after the run's work was
    // done and recorded, so the run keeps its outcome. It still starts nothing new: no memory
    // proposal, no until check and no continuation, because the process is on its way out. The
    // cursor still moves, because it records work the run finished.
    const stoppingAfterEvent = processStopping() !== null;
    // Only a completed run moves the cursor, so a failed or parked run leaves the next run where the last completed one stopped.
    if (definition.cursor && result.kind === 'completed' && answer !== null) {
      const cursor = lastCursorLine(answer);
      if (cursor !== null) {
        try {
          writeBotCursor(context.stateRoot, context.identity, input.botId, cursor, runId);
        } catch (error: unknown) {
          observe(seed, 'cursor-unwritten', 'stopped', { detail: error instanceof Error ? error.message : String(error) });
        }
      }
    }
    // Only a completed run may propose a fact. A run that parked a question or failed has not
    // finished its work, so a fact it names may be about work it did not do. A second line is ignored.
    const remember = result.kind === 'completed' && answer !== null && !stoppingAfterEvent ? parseRememberMarker(answer) : { kind: 'none' as const };
    if (remember.kind === 'remember') {
      const fact = collapseText(remember.fact);
      let skippedProposal: string | null = null;
      if (!(MEMORY_TYPES as readonly string[]).includes(remember.type) || fact === '') {
        // The type is never guessed, because a guessed type is a wrong fact about where the fact came from.
        postRunCauses.push({ cause: 'remember-type-invalid', names: [], detail: null });
      } else if (fact.length > MEMORY_LIMITS.text) {
        // A cut fact reads as a whole one, so an over-long fact is reported and never cut to fit.
        postRunCauses.push({ cause: 'remember-fact-too-long', names: [], detail: String(fact.length) });
      } else {
        const match = findSecretLiteral(fact, known);
        const hidden = findHiddenCharacter(fact);
        const blocked = match === null && hidden === null ? memoryProposalBlock(context.stateRoot, context.identity, input.botId, runId, remember.type as MemoryType, fact, seed.actor ?? null) : null;
        if (match !== null) {
          postRunCauses.push({ cause: 'memory-proposal-secret', names: [match.name], detail: null });
        } else if (hidden !== null) {
          // Nobody can judge a fact that holds a character they do not see, and confirm would refuse it.
          skippedProposal = 'memory-hidden-character';
          observe(seed, 'memory-proposal', 'refused', { reason: skippedProposal, detail: hidden.codePoint });
        } else if (blocked !== null) {
          // Confirm would refuse a fact memory has no room for, and a repeated fact is already known or
          // already waits, so no review item is raised and the reason is kept where status reads it.
          skippedProposal = blocked.reason;
          // A repeat counts on the item the operator already has, so a fact every run keeps naming is
          // visible as one question asked often rather than one question asked once. The result is
          // already complete and its event sent, so even an unexpected throw here stays a sighting refusal.
          let sighting: Result<number> | null = null;
          if (blocked.reason === 'fact-proposed' && blocked.itemId !== null) {
            try {
              sighting = recordProposalSighting(context.stateRoot, context.identity, blocked.itemId, runId, seed.source);
            } catch (error: unknown) {
              sighting = { ok: false, reason: 'item-unwritable', detail: error instanceof Error ? error.message : String(error) };
            }
          }
          // The sink keeps a fixed key set owned by the loop that writes it, so the repeat rides the
          // keys that sink already has: the count it reached, the word that stopped the count when
          // one did, and the item it belongs to. A count with no word beside it is the count that
          // landed, and the reason the run raised no item is the one this event's name carries.
          observe(seed, 'memory-proposal', 'skipped', {
            reason: sighting !== null && !sighting.ok ? sighting.reason : blocked.reason,
            ...(blocked.itemId === null ? {} : { detail: blocked.itemId }),
            ...(sighting !== null && sighting.ok ? { count: sighting.value } : {}),
          });
          if (blocked.reason === 'memory-full') postRunCauses.push({ cause: 'memory-proposal-full', names: [], detail: blocked.detail });
        } else {
          const created = new Date();
          const question = `Remember this fact for ${input.botId}: ${fact}`;
          const classified = classifyAction(question);
          if (!classified.ok) {
            observe(seed, 'memory-proposal', 'refused', { reason: classified.reason });
          } else {
            // The item carries the reserved memory-proposals sentinel as its bot, so it names a review queue and holds no bot.
            const proposal: NeedsYouItem = {
              id: runId,
              runId,
              botId: MEMORY_PROPOSALS_BOT_ID,
              identity: context.identity,
              question,
              options: ['confirm', 'reject'],
              createdAt: created.toISOString(),
              expiresAt: needsYouExpiry(created, context.config.needsYou.expiryDays),
              evidence: [evidence.runFolder].filter((entry): entry is string => entry !== null),
              prompt,
              specFolder,
              answer: null,
              resumeRequestId: null,
              grants: {
                kind: classified.value,
                action: clipAction(question),
                rung: decideApproval({ kind: classified.value }).rung,
                scope: null,
                grantedBy: null,
                grantedAt: null,
              },
              kind: 'memory-proposal',
              proposalType: remember.type as MemoryType,
              proposalFact: fact,
              proposalBotId: input.botId,
            };
            const written = writeNeedsYouItem(context.stateRoot, proposal);
            if (written.ok) writeGenerationStamp(context.stateRoot, context.identity);
            else observe(seed, 'memory-proposal', 'refused', { reason: written.reason });
          }
        }
      }
      if (skippedProposal !== null) observe(seed, 'remember', 'skipped', { reason: skippedProposal });
      else observe(seed, 'remember', postRunCauses.length > 0 ? 'refused' : 'proposed', postRunCauses.length > 0 ? { cause: postRunCauses[0]?.cause } : {});
    }
    // A completed run of a bot that collects ticket proposals raises one review item per new
    // proposal, through the same write path the memory proposal uses, and only when the list id
    // and the clickup-api secret both exist. Without either the proposals wait in the state file
    // and the Markdown list carries them. The item writes and the proposal item ids take the
    // state lock together, so a confirm that lands meanwhile is never overwritten. Each item
    // gets an id of its own beside the run id, so a proposal raised again after a resolve never
    // collides with the item that already holds an answer.
    if (result.kind === 'completed' && !stoppingAfterEvent && namesTicketsCommands(definition.precheck, definition.postcheck)) {
      const raised = withTicketState(context.stateRoot, context.identity, input.botId, (state): Result<{ next: TicketState | null; value: number }> => {
        if (state === null || state.listId === null || !known.has(`${VAULT_KEY_PREFIX}${CLICKUP_SECRET_NAME}`)) {
          return { ok: true, value: { next: null, value: 0 } };
        }
        const listId = state.listId;
        let count = 0;
        for (const proposal of state.proposals) {
          if (proposal.status !== 'pending' || proposal.itemId !== null) continue;
          const question = ticketProposalQuestion(proposal, listId, input.botId);
          if (question.length > QUESTION_TEXT_MAX) {
            observe(seed, 'ticket-proposal', 'refused', { reason: 'question-too-long', detail: proposal.id });
            continue;
          }
          const classified = classifyAction(question);
          if (!classified.ok) {
            observe(seed, 'ticket-proposal', 'refused', { reason: classified.reason, detail: proposal.id });
            continue;
          }
          const created = new Date();
          // An item's id is its run id, so a second item of one run needs an id of its own. The
          // suffix makes every raise distinct, so a proposal raised again after a resolve never
          // overwrites the item that already holds an answer.
          const itemId = `${proposal.id}-${randomBytes(3).toString('hex')}`;
          const item: NeedsYouItem = {
            id: itemId,
            runId: itemId,
            botId: input.botId,
            identity: context.identity,
            question,
            options: ['confirm', 'reject'],
            createdAt: created.toISOString(),
            expiresAt: needsYouExpiry(created, context.config.needsYou.expiryDays),
            evidence: [evidence.runFolder].filter((entry): entry is string => entry !== null),
            prompt,
            specFolder,
            answer: null,
            resumeRequestId: null,
            grants: {
              kind: classified.value,
              action: clipAction(question),
              rung: decideApproval({ kind: classified.value }).rung,
              scope: null,
              grantedBy: null,
              grantedAt: null,
            },
            kind: 'ticket-proposal',
            ticketProposalId: proposal.id,
          };
          const written = writeNeedsYouItem(context.stateRoot, item);
          if (written.ok) {
            proposal.itemId = itemId;
            count += 1;
          } else {
            observe(seed, 'ticket-proposal', 'refused', { reason: written.reason, detail: proposal.id });
          }
        }
        return { ok: true, value: { next: count > 0 ? state : null, value: count } };
      });
      if (!raised.ok) observe(seed, 'ticket-proposal', 'refused', { reason: raised.reason });
      else if (raised.value > 0) writeGenerationStamp(context.stateRoot, context.identity);
    }
    // The operator's own repository config is shared with the tree, so a key the run changed there
    // is told to the operator, never reverted. The upstream keys of the run's own branch steer
    // nothing the operator pushes or pulls, so they are not told. Only a baseline an opted-in bot
    // took is compared; what may still be pushed is the step's own check.
    const changed = tree !== null && prBaseline !== null ? sharedConfigChanges(tree.path, env, prBaseline, tree.branch) : null;
    const changedKeys = changed !== null && changed.ok ? changed.value : [];
    // An opted-in bot's completed work becomes a pull request before its tree is settled, because
    // the push reads the tree's refs. Whatever the step meets, the run keeps its own exit.
    const pullRequest = definition.pullRequest;
    if (delegateKind !== null) {
      const pending: PullRequestEvidence = {
        state: 'pending',
        reason: null,
        detail: null,
        branch: seed.evidence.vendorBranch ?? null,
        base: pullRequest?.base ?? '',
        pushed: false,
        number: null,
        url: null,
      };
      seed.evidence = { ...seed.evidence, pullRequest: pending };
      observe(seed, 'pull-request', 'pending', { reason: null, number: null });
    } else if (pullRequest !== undefined) {
      const base = pullRequest.base;
      let pull: PullRequestEvidence;
      if (result.kind !== 'completed') {
        pull = { state: 'none', reason: 'run-not-completed', detail: null, branch: tree?.branch ?? null, base, pushed: false, number: null, url: null };
      } else if (tree === null) {
        pull = { state: 'refused', reason: 'deliver-needs-worktree', detail: 'the run had no tree of its own to push from', branch: null, base, pushed: false, number: null, url: null };
      } else if (fencedAway !== null) {
        // Another host may now hold the run, so nothing is pushed.
        pull = { state: 'skipped', reason: 'lease-fenced', detail: fencedAway, branch: tree.branch, base, pushed: false, number: null, url: null };
      } else if (stoppingAfterEvent || processStopping() !== null) {
        // A process told to end starts no new work, and a push is new work that would hold the signal up.
        pull = { state: 'skipped', reason: 'stopping', detail: 'the process is ending, so no token was minted', branch: tree.branch, base, pushed: false, number: null, url: null };
      } else {
        // The token file exists only from here on, so nothing the run left running may outlive it.
        endRunLeftovers(runId, [runChild as RunChild | null, postcheckChild as RunChild | null]);
        const steppedTree = tree;
        pull = await deliverPullRequest({
          stateRoot: context.stateRoot,
          identity: context.identity,
          runId,
          botId: input.botId,
          workDir: steppedTree.path,
          branch: steppedTree.branch,
          baseCommit: steppedTree.baseCommit,
          base,
          github: context.config.github,
          env,
          configBaseline: prBaseline,
          stopping: () => processStopping() !== null,
          ...(input.pushUrl !== undefined ? { pushUrl: input.pushUrl } : {}),
        }).catch((error: unknown): PullRequestEvidence => ({
          // A throw inside the step, such as a token file that cannot be written, is the step's failure, never the run's.
          state: 'failed',
          reason: 'pr-step-threw',
          detail: (error instanceof Error ? error.message : String(error)).slice(0, 300),
          branch: steppedTree.branch,
          base,
          pushed: false,
          number: null,
          url: null,
        }));
      }
      seed.evidence = { ...seed.evidence, pullRequest: pull };
      observe(seed, 'pull-request', pull.state, { reason: pull.reason, number: pull.number });
    }
    // A parked run is told when its resume ends, which compares with the same kept baseline. The
    // notice has an id of its own, so the run's failure notice is still raised beside it.
    if (changedKeys.length > 0 && exit.needsYouItemId === null) {
      const shown = changedKeys.length > 5 ? `${changedKeys.slice(0, 5).join(', ')} and ${changedKeys.length - 5} more` : changedKeys.join(', ');
      const notice = raiseFailureNotice({
        stateRoot: context.stateRoot,
        identity: context.identity,
        botId: input.botId,
        runId,
        noticeId: `${runId}${CONFIG_CHANGED_NOTICE_SUFFIX}`,
        reason: CONFIG_CHANGED,
        notice: 'config-changed',
        changedKeys: changedKeyValues(changedKeys, configBefore, checkoutConfigValues(context.checkoutRoot, env), known),
        question: `This repository's git config changed during run ${runId} of bot ${input.botId}: ${shown}. Nothing was undone. Reply dismiss once you have looked.`,
        prompt,
        expiryDays: context.config.needsYou.expiryDays,
      });
      if (notice.ok && notice.value !== null) writeGenerationStamp(context.stateRoot, context.identity);
      observe(seed, 'config-changed', notice.ok ? 'raised' : 'refused', notice.ok ? { item: notice.value } : { reason: notice.reason });
    }
    // Only a tree that waits for an answer is worked in again, so only its baseline is kept.
    if (tree !== null && exit.needsYouItemId === null) removeConfigBaseline(context.stateRoot, context.identity, tree);
    if (tree !== null && seed.evidence.worktree && exit.needsYouItemId !== null) {
      // The answer resumes this run in this same tree, so the tree waits with the item.
      const failed = clearSkipWorktreeForPresentFiles(tree.path, env);
      seed.evidence.worktree = { ...seed.evidence.worktree, disposition: 'kept', keptReason: AWAITING_DECISION_KEPT_REASON, detail: keptDetail(seed.evidence.worktree.detail, failed) };
      observe(seed, 'worktree', 'kept', { reason: AWAITING_DECISION_KEPT_REASON });
    } else if (tree !== null && seed.evidence.worktree && parkedTree !== null && parkedTree.value !== null && !outcome.dispatched) {
      // A resumed run whose dispatch started no child keeps the tree its answer resumes in,
      // because the retry is refused without it.
      settleUnusedTree(seed, tree, true, context.checkoutRoot, env);
    } else if (tree !== null && seed.evidence.worktree) {
      const finished = finishBotWorktree(context.checkoutRoot, tree, env);
      const detail = [seed.evidence.worktree.detail, finished.detail].filter((part): part is string => part !== null && part !== '').join('; ');
      seed.evidence.worktree = { ...seed.evidence.worktree, disposition: finished.disposition, keptReason: finished.keptReason, detail: detail === '' ? null : detail };
      observe(seed, 'worktree', finished.disposition, { reason: finished.keptReason });
    }
    // The routine's until_check runs only after a completed run, in the bound checkout or the identity's
    // state folder when the checkout is gone, with the precheck's own environment and bound.
    let until: UntilObservation | null = null;
    const untilCheck = definition.routine?.untilCheck ?? null;
    if (result.kind === 'completed' && untilCheck !== null && handedOff) {
      // An unmet check would queue a continuation, and each one opens another vendor session for the same task.
      observe(seed, 'until-check', 'skipped', { reason: HANDED_OFF });
    } else if (result.kind === 'completed' && untilCheck !== null && !stoppingAfterEvent) {
      const cwd = existsSync(context.checkoutRoot) ? context.checkoutRoot : identityStatePaths(context.stateRoot, context.identity).base;
      const checked = await runPrecheck(untilCheck, cwd, env, input.precheckTimeoutMs ?? PRECHECK_TIMEOUT_MS, watch.child);
      // The helper reports a printed [SILENT] marker as precheck-silent, but for this check only the exit code counts.
      const met = checked === null || checked.cause === 'precheck-silent';
      until = { met };
      if (met) {
        recordUntilOutcome(context.stateRoot, context.identity, input.botId, true);
        setSwitch(context.stateRoot, context.identity, input.botId, 'completed');
      }
      observe(seed, 'until-check', met ? 'met' : 'not-met', checked !== null && !met ? { detail: checked.detail } : {});
      // An unmet until with a continue count queues the next run of its series now rather than at the next
      // slot. The key names the series and the count, so a series is queued at most once per count.
      const continues = definition.routine?.continues ?? null;
      if (!met && continues !== null) {
        const current = continuationSeries(context, request, resumeItem);
        const next = { root: current?.root ?? runId, count: (current?.count ?? 0) + 1 };
        if (next.count <= continues) {
          const built = buildRequest({
            workflowId: input.botId,
            source: CONTINUE_SOURCE,
            key: `${CONTINUE_SOURCE}:${next.root}:${next.count}:${runId}`,
            origin: `run:${runId}`,
            target: { identity: context.identity, path: context.checkoutRoot },
            // The next run goes on from this one, so it starts where this one's tree did and not at HEAD.
            ...(tree?.workCommit !== undefined ? { workCommit: tree.workCommit } : {}),
          });
          const sent = built.ok ? enqueueRequest(context.stateRoot, built.value) : built;
          observe(seed, 'until-continue', sent.ok ? 'queued' : 'refused', sent.ok ? { request: sent.value.requestId, count: next.count } : { reason: sent.reason });
        }
      }
    }
    // The streak is read only for a failed run, so a fire that completes or is refused never lists the records.
    let failureCount = 0;
    // An operator's stop, a stall, a signal to the runner and a queued run's provider outage are not the bot's failure, so none counts or tells anyone about a streak.
    const counted = result.kind === 'failed' && !streakExempt(result.reason, request.kind === 'queued' || request.kind === 'resume');
    if (counted) {
      failureCount = failureStreak(context.stateRoot, context.identity, input.botId, context.config.fatigueThreshold) + 1;
      // A first notice that never went out leaves the streak untold, so this failure tells its targets again.
      // The count that reaches the fatigue threshold is untold as well, so the failure that stops the bot
      // tells its targets instead of passing as one more quiet repeat.
      const told = failureCount > 1 && failureCount < context.config.fatigueThreshold && streakWasTold(context.stateRoot, context.identity, input.botId, context.config.fatigueThreshold);
      seed.failureStreak = told ? failureCount : 1;
    }
    // A run that kept its stored memory facts says so on its record, in the exit detail no other reason fills.
    if (memoryNote !== null && (exit.detail === undefined || exit.detail === null)) exit = { ...exit, detail: memoryNote };
    observe(seed, 'terminal', 'stopped', {
      reason: exit.reason,
      duration_ms: outcome.elapsedMs,
      ...(exit.detail !== undefined && exit.detail !== null ? { detail: exit.detail } : {}),
    });
    // A routed run's spend is the gateway's count, which saw every call; any other run's is read from its output.
    const runCost = outcome.gatewayCost ?? (outcome.dispatched
      ? readRunCost({ kind, stdout: outcome.stdout, stdoutBytes: statSync(stdoutLog, { throwIfNoEntry: false })?.size ?? null, model: outcome.model ?? posture.value.posture.model, receiptDir: evidence.receiptDir, env })
      : null);
    const terminal = await writeTerminal(
      context.stateRoot,
      buildRecord(context.stateRoot, seed, exit, {
        leaseNonce: nonce,
        resultEventId,
        iterations: outcome.dispatched ? 1 : 0,
        elapsedMs: outcome.elapsedMs,
        until,
        postRunCauses,
        cost: runCost,
        ...(outcome.outputFormat !== undefined ? { outputFormat: outcome.outputFormat } : {}),
      }),
    );
    const recordPath = terminal.recordPath;
    if (terminal.leaseFenced) {
      result = { kind: 'failed', reason: 'lease-fenced', class: 'environment', runId, recordPath: null, recursionGuard: false };
    }
    // A completed run spends too, so the rolling window is checked after the record lands, outside the failure-streak block.
    // In shared mode another host may run this bot too, so each run adds its spend to a list the
    // service keeps under the run's own fence, and the window counts the entries other hosts wrote.
    // A list that cannot be read pauses the bot closed rather than counting this host alone.
    let otherHosts: SharedSpendEntry[] | null | undefined;
    if (sharedFence !== null && !terminal.leaseFenced && definition.budget.maxWindowCostUsd !== undefined) {
      const hostName = hostRecord?.name ?? '';
      const stored = await sharedFence.client.getState(sharedFence.key, SHARED_SPEND_PATH);
      const entries = stored.ok ? parseSharedSpend(stored.value?.value ?? null) : null;
      if (entries === null) {
        otherHosts = null;
      } else {
        otherHosts = entries.filter((entry) => entry.host !== hostName);
        const basis = costSourceBasis(runCost?.costSource);
        const usd = runCost !== null && runCost !== undefined && runCost.costUsd !== null && (basis === 'metered' || basis === 'gateway') ? runCost.costUsd : null;
        const add = usd !== null ? { host: hostName, runId, at: seed.dispatchedAt, usd } : null;
        const next = nextSharedSpend(entries, add, definition.budget.windowHours ?? DEFAULT_WINDOW_HOURS, new Date());
        // A refused write leaves this run's spend out of the list the other hosts read, so they would
        // undercount it: the window pauses closed, as it does when the list cannot be read.
        const wrote = await enqueueFenceWrite(sharedFence, SHARED_SPEND_PATH, { schemaVersion: 1, entries: next });
        if (!wrote.ok) otherHosts = null;
      }
    }
    const spendWindow = evaluateSpendWindow({
      stateRoot: context.stateRoot,
      identity: context.identity,
      botId: input.botId,
      budget: definition.budget,
      expiryDays: context.config.needsYou.expiryDays,
      runId,
      dispatchedAt: new Date(seed.dispatchedAt),
      now: new Date(),
      ...(otherHosts !== undefined ? { otherHosts } : {}),
    });
    if (spendWindow.ok && spendWindow.value.paused) {
      writeGenerationStamp(context.stateRoot, context.identity);
    }
    // The streak counts this run, so the rule is read after its record is written. A refused
    // evaluation leaves the bot running, which is the side a later failed run repairs.
    if (counted) {
      const fatigue = evaluateFatigue({
        stateRoot: context.stateRoot,
        identity: context.identity,
        botId: input.botId,
        runId,
        prompt,
        expiryDays: context.config.needsYou.expiryDays,
        threshold: context.config.fatigueThreshold,
      });
      if (fatigue.ok && fatigue.value !== null) {
        writeGenerationStamp(context.stateRoot, context.identity);
        observe(seed, 'fatigue', 'disabled', { item: fatigue.value });
      }
      // A local-only bot has no channel, so its first failure in a row is told once in the inbox.
      if (failureCount === 1 && definition.delivery.mode === 'local-only') {
        const notice = raiseFailureNotice({
          stateRoot: context.stateRoot,
          identity: context.identity,
          botId: input.botId,
          runId,
          reason: exit.reason,
          prompt,
          expiryDays: context.config.needsYou.expiryDays,
        });
        if (notice.ok && notice.value !== null) {
          writeGenerationStamp(context.stateRoot, context.identity);
          observe(seed, 'failure-notice', 'raised', { item: notice.value });
        }
      }
    }
    return { ...result, recordPath };
  } catch (error: unknown) {
    const tree = seed.evidence.worktree;
    if (tree !== undefined && tree !== null && tree.disposition === 'active') {
      // A throw may land mid-edit, so the tree is kept for the operator, never removed.
      const failed = seed.evidence.worktreePath === null ? null : clearSkipWorktreeForPresentFiles(seed.evidence.worktreePath, env);
      seed.evidence.worktree = { ...tree, disposition: 'kept', keptReason: watch.caught() !== null ? RUNNER_KILLED : 'runner-error', detail: failed };
    }
    return await closeFailedRun(context.stateRoot, seed, nonce, error, watch.caught());
  } finally {
    // Once only: a signal handler that closed the run in its place has freed the lease already.
    await watch.release();
  }
}
