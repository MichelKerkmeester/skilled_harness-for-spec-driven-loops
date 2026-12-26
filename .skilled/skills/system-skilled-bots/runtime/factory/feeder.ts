// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Feeder
// ───────────────────────────────────────────────────────────────────
//
// One cycle of the factory. It first finishes old work, then starts at most
// one new run. A process can die between any two steps, so what a step is
// about to do is on disk before it does it, and the next cycle goes on from
// there. While anything may still own the edits in the clone, nothing resets
// it and no new run starts. Which work starts and what an end means is up to
// the rules. The feeder claims, runs and writes, so the order has one owner.

import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

import { detectFromAncestry, detectFromRuntimeEnv, readAncestorCmdlines } from '../../../system-deep-loop/runtime/lib/deep-loop/executor-audit.js';
import { EXECUTOR_KINDS } from '../../../system-deep-loop/runtime/lib/deep-loop/executor-config.js';
import { answerItem } from '../lib/answer.js';
import { checkApproval, digestOf } from '../lib/approval.js';
import { definitionPath, parseDefinition } from '../lib/definition.js';
import { collectAllKnownSecrets, findSecretLiteral } from '../lib/dispatch.js';
import { RUN_TOKEN_FOLDER, sweepRunTokens } from '../lib/github-app.js';
import { identityKey } from '../lib/identity.js';
import { answersOf, asksSeveral, batchSecretTexts, isFatigueQuestion, itemKind, listNeedsYouItems, questionsOf, resumeRequestPending } from '../lib/needs-you.js';
import { WORKTREE_BASE_ENV } from '../lib/isolation.js';
import { gitPins } from '../lib/pull-request.js';
import { drainQueue } from '../lib/request-drain.js';
import {
  claimRequest, enqueueRequest, forgetSeenMarker, listClaimed, listInbox, notDueYet, orphanedClaimDetail, quarantineRequest, queueFolders, reasonFile, WAIT_BOUND_REASON,
} from '../lib/request-queue.js';
import { ANSWER_SOURCE, buildRequest, requestIdFor } from '../lib/request-record.js';
import { liveRunFiles } from '../lib/run-control.js';
import { AWAITING_DECISION, GATEWAY_UNAVAILABLE, PROVIDER_UNAVAILABLE, readRunRecord } from '../lib/run-record.js';
import { readRunAnswer } from '../lib/runner.js';
import { listSecrets, resolveSecret } from '../lib/secrets.js';
import { DEFAULT_SKILLED_TREE } from '../lib/skill-proposal.js';
import { identityStatePaths, isSafeSegment, STATE_DIR_MODE, STATE_FILE_MODE, writeStateFile } from '../lib/state-root.js';
import { readRecords } from '../lib/status-index.js';
import { readSwitch } from '../lib/switches.js';
import { dropPullRequestHead, fetchPullRequestHead, installPackages, parkedDigest, prepareClone, readBranch, releaseTrees } from './clone-prep.js';
import { buildTree, checkCloneState, gitEnv } from './commit-build.js';
import { rootWriters } from './component-use.js';
import { freezeDesign, variantNames } from './design-figma.js';
import { componentChanges, DESIGN_MAP_FILE, designMapChanges, designNode, parseDesignMap, parseFigmaLink, uncheckedVariants } from './design-map.js';
import { protectedPathsOf } from './diff-guard.js';
import { acquireFactoryLock, itemFile, jobFile, readFactoryJson, reviewFile } from './factory-state.js';
import { createGithubClient } from './github-client.js';
import { checkHost, factoryRunEnv } from './host-check.js';
import { buildRuleIssue, buildTicketComment, ruleIssueKey, ruleKeyIn } from './outgoing-text.js';
import { readDesignFrame } from './parity-compare.js';
import { measureDesign } from './person-verbs.js';
import { loadProfile, TRACKER_KINDS } from './profile.js';
import { parseBotJob, parsePublishJob, parseResultLine, parseReviewRecord, parseWorkItem, planDigest } from './records.js';
import { fixRule } from './rules/fix.js';
import {
  checkFolder, endingBeforeRun, onParityResult, parityRef, proposeParity, sweepRoundTrees, tellParityCi, tellParityEnding, writeEvidence,
} from './rules/parity.js';
import { reviewRule } from './rules/review.js';
import {
  chooseHeldBack, chooseReports, chooseStandardsCheck, hasOwnRules, needsIssue, parseStandardsAnswer, parseStandardsState, recordStandardsCheck, withoutHeldBack,
} from './rules/standards.js';
import { ticketRule } from './rules/ticket.js';
import { upkeepPacket, upkeepRule } from './rules/upkeep.js';
import { createClickupTracker } from './tracker-clickup.js';
import { createGithubTracker } from './tracker-github.js';

import type { KnownSecrets } from '../lib/dispatch.js';
import type { InstallerSeams } from '../lib/installer.js';
import type { NeedsYouListing } from '../lib/needs-you.js';
import type { Result } from '../lib/repo-config.js';
import type { DrainInput } from '../lib/request-drain.js';
import type { QueuedRequest } from '../lib/request-record.js';
import type { RunRecord, WorktreeEvidence } from '../lib/run-record.js';
import type { RunOutcome } from '../lib/runner.js';
import type { captureCommit } from './capture.js';
import type { BranchState } from './clone-prep.js';
import type { WorkPlace } from './commit-build.js';
import type { DesignSnapshot } from './design-figma.js';
import type { DesignMap, FigmaNode } from './design-map.js';
import type { FactoryPaths } from './factory-state.js';
import type { CommitChecks, GithubClient, PullRequest } from './github-client.js';
import type { PacketText } from './outgoing-text.js';
import type { LoadedProfile } from './profile.js';
import type { PublishVault } from './publisher.js';
import type { BotJob, ParityBlock, PublishJob, PublishResult, ReviewRecord, StandardsReport, WorkItem } from './records.js';
import type { FixContext } from './rules/fix.js';
import type { CheckFacts, Measurement, ParityContext, ParityProposal } from './rules/parity.js';
import type { StandardsCheck, StandardsEntry, StandardsState } from './rules/standards.js';
import type { Ending, FactoryRule, RuleContext, RuleResult } from './rules/ticket.js';
import type { Ticket, TrackerAdapter } from './tracker.js';
import type { ClickupTrackerAdapter } from './tracker-clickup.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The points between two steps where a test ends the process, as a power loss would. */
export type Checkpoint =
  | 'after-claim' | 'after-prepare' | 'after-handover' | 'after-enqueue' | 'after-run' | 'after-job' | 'after-publish'
  /** The steps of a design check. A capture is met once for the start commit and once for each round. */
  | 'after-arrival' | 'after-snapshot' | 'after-capture' | 'after-round-commit' | 'after-upload' | 'after-comment'
  /** The steps of a check of the coding rules. */
  | 'after-reports' | 'after-issue';

/** One cycle. The fields after `env` are for tests, and the factory program sets none of them. */
export interface FeederInput {
  /** Any checkout of the repository. */
  checkout: string;
  env: NodeJS.ProcessEnv;
  clock?: () => Date;
  /** The command lines of the processes above this one. */
  ancestors?: string[];
  vault?: PublishVault;
  clickupApiBase?: string;
  githubApiBase?: string;
  figmaApiBase?: string;
  /** Pictures a commit in the place of the browser. */
  capture?: typeof captureCommit;
  /** Points the fetch at a local bare repository. */
  fetchUrl?: string;
  /** The Skilled tree the host runs its programs from. */
  skilledTree?: string;
  installer?: Partial<InstallerSeams>;
  rules?: readonly FactoryRule[];
  runBot?: DrainInput['runBot'];
  /** Runs one publish job to its end and gives the word the publisher said. */
  publish?: (jobId: string) => Promise<string>;
  checkpoint?: (name: Checkpoint) => void;
}

/** How a cycle ended when nothing is wrong. Every other word comes back as a refusal. */
export interface CycleEnd {
  word: string;
  detail?: string;
}

/** What owns the edits in the clone, or why that cannot be told. */
export interface Hold {
  word: string;
  detail: string;
}

/** Why a rule or the feeder left something alone. */
export interface Skip {
  itemId: string | null;
  reason: string;
}

/** What `heartbeat.json` holds. */
export interface Heartbeat {
  version: 1;
  time: string;
  cycle: number;
  step: string;
  skips: Skip[];
}

/** One publish job file. `job` is null when it does not parse. */
interface JobFile {
  id: string;
  job: PublishJob | null;
  isOpen: boolean;
}

/** One cycle at work, with all that its steps read. */
interface Cycle {
  input: FeederInput;
  loaded: LoadedProfile;
  clock: () => Date;
  /** The environment of every queue call and of the drain. */
  runEnv: NodeJS.ProcessEnv;
  skilledTree: string;
  vault: PublishVault;
  github: GithubClient;
  trackers: TrackerAdapter[];
  rules: readonly CycleRule[];
  openPullRequests: Result<PullRequest[]>;
  /** What CI says about the head of each pull request item, read together with the list. */
  checks: FixContext['checks'];
  /** The items whose job was published before the rules are asked. GitHub may still list their old head. */
  published: Set<string>;
  skips: Skip[];
  /** What the publisher last said about a job it left open. */
  publishWords: Map<string, string>;
  step: (name: string) => void;
  checkpoint: (name: Checkpoint) => void;
}

type StartProposal = Extract<ParityProposal, { kind: 'start' }>;

/** An ending with what the feeder stores or does before the item leaves `working`. */
interface CycleEnding extends Ending {
  /** The block of a design check, stored in the same write as the state. */
  parity?: ParityBlock;
  /** The issues of a check of the coding rules. */
  reports?: StandardsReport[];
}

/** A rule as the feeder asks it. A design check hands pictures over and needs time to measure what a run left. */
interface CycleRule extends Pick<FactoryRule, 'kind'> {
  propose(context: FixContext): Promise<ParityProposal[]>;
  onResult(context: FixContext, result: RuleResult): CycleEnding | Promise<CycleEnding>;
}

/** A Figma link of a task. */
interface DesignLink {
  link: string;
  node: FigmaNode;
}

/** What the feeder keeps of a check of the coding rules until it ended. */
interface StoredCheck {
  check: StandardsCheck;
  /** The entry of the rule file as it was before, or null when it had none. */
  before: StandardsEntry | null;
}

/** What a rule is told about an item, without the item itself. */
type RuleEvent = RuleResult extends infer Event ? (Event extends RuleResult ? Omit<Event, 'item'> : never) : never;

/** How the run of a request ended, as the drain said it or as its record does. */
type RunEnd =
  | { kind: 'question'; runId: string; questionId: string }
  | { kind: 'answer'; runId: string; answer: string | null }
  /** `detail` can hold a path that a bot or a person chose, so it never goes into the word of an ending. */
  | { kind: 'run-failed'; runId: string | null; reason: string; detail?: string };

/** The rules that work on a pull request that is already open, so its count does not grow. */
const PULL_REQUEST_RULES: ReadonlySet<string> = new Set(['fix', 'review']);

const HOST_VAULT: PublishVault = { list: listSecrets, read: resolveSecret, known: collectAllKnownSecrets };

/** The ends of a cycle that found all in order. */
const GOOD_WORDS: ReadonlySet<string> = new Set([
  'question-open', 'resume-pending', 'request-pending', 'run-outside-feeder', 'day-cap', 'pull-request-cap', 'nothing-to-do',
]);

/** Skips that decide how a cycle ends in which nothing started, the first one found first. */
const SPEAKING_SKIPS = ['tracker-token-is-author', 'tracker-unknown', 'pull-requests-unknown', 'bot-disabled', 'bot-paused'];

/** Skips over a read that failed. They say nothing about the work, so a claim that met one is kept. */
const FAILED_READS = [
  'pull-query-failed', 'checks-read-failed', 'diff-read-failed', 'spec-read-failed', 'ticket-read-failed', 'review-rules-read-failed',
];

/** Endings that leave an item in `review` with nobody but a person to go on. */
const GIVEN_UP_WORDS: ReadonlySet<string> = new Set(['review-failed-twice', 'diff-too-large']);

/** What the host check refuses over files of the base branch. Only a reset brings the clone a repaired base. */
const BASE_REFUSALS: ReadonlySet<string> = new Set([
  'launch-unlocked', 'run-limit-too-high', 'question-days-mismatch', 'clone-state-root-set', 'identity-mismatch',
  'codex-network-open', 'codex-web-search-live', 'connector-configured',
]);

/** Failures of the host or the provider. The request waits for them and its item is not to blame. */
const OUTAGES: ReadonlySet<string> = new Set([PROVIDER_UNAVAILABLE, GATEWAY_UNAVAILABLE, 'executor-unavailable']);

/** The history line of a claim. The clone preparation also adds a line to a working item. */
const CLAIMED_REASON = 'claimed';
const SETTLED_REASON = 'factory-settled';
const PULL_REQUEST_CLOSED = 'refused:pull-request-closed';
/** Endings after which nothing of a pull request is needed any more. */
const CLOSED_WORDS: ReadonlySet<string> = new Set(['merged', 'pull-request-closed']);
/** Why the commit of a run was refused, and the path that caused it. */
const WORK_COMMIT_REFUSAL = /^(work-commit-[a-z-]+)(?:: ([^]*))?$/;
/** Failures of an issue that no later try can mend. */
const UNFILABLE: ReadonlySet<string> = new Set(['secret', 'rule-text-changed']);
const PULL_REQUEST_ITEM = 'pr-';
const PARITY_ITEM = 'parity-';
const STANDARDS_ITEM = 'rules-';
/** The history lines of a design check. They tell a restart which comments of the present check are written. */
const ARRIVED = 'arrived';
const NOT_ALLOWED = 'author-not-allowed';
const ARRIVAL_TOLD = 'arrival-told';
const CI_TOLD = 'ci-told';
/** Why the code of a task cannot be checked until a person changes something. Every other failure is one of the host. */
const BRANCH_PROBLEMS: ReadonlySet<string> = new Set(['branch-missing', 'branch-unclear', 'fork-head', 'branch-instructions', 'dependencies-changed']);
/** Why the committed settings may run no command yet. A person has to look, however long it takes, so no check ends over it. */
const APPROVAL_PROBLEMS: ReadonlySet<string> = new Set(['profile-unapproved', 'profile-unreadable', 'git-pointer', 'baseline-missing']);
/** An install that fails for the base of one branch says nothing about other work, so it ends that check alone. */
const PACKAGE_PROBLEMS: ReadonlySet<string> = new Set(['export-failed', 'setup-failed', 'setup-timeout']);
const FAILED_CHECKS: ReadonlySet<string> = new Set(['failure', 'timed_out', 'startup_failure', 'error']);
/** How long a design is left alone when Figma names no time. */
const DESIGN_RETRY_MS = 10 * 60_000;
/** The default of the profile. */
const PARITY_ENTRIES = 20;
const WEB_LINK = /https:\/\/[^\s<>()[\]"'`]+/g;
const RULE_INPUT = 'rule.json';
/** The words of an answer whose findings count. After every other one the check of the rule file is still due. */
const USABLE_WORDS: ReadonlySet<string> = new Set(['done', 'no-change']);
const REQUEST_SOURCE = 'factory';
const FACTORY_CLI = resolve(import.meta.dirname, '..', '..', 'scripts', 'factory.cjs');
const BEAT_MS = 30_000;
const CI_COMMITS = 5;
const GIT_TIMEOUT_MS = 120_000;
const GIT_OUTPUT_MAX = 64 * 1024 * 1024;

// Unwinds the steps to `runCycle`, which decides from the word whether the cycle went well.
class CycleStop extends Error {
  constructor(readonly word: string, readonly detail?: string) {
    super(`${word}: ${detail ?? ''}`);
    this.name = 'CycleStop';
  }
}

// ───────────────────────────────────────────────────────────────────
// 2. RECORDS
// ───────────────────────────────────────────────────────────────────

function take<T>(result: Result<T>): T {
  if (!result.ok) throw new CycleStop(result.reason, result.detail);
  return result.value;
}

/** The names of the JSON files in a folder without their ending. A folder nobody made yet has none. */
function recordNames(folder: string): string[] {
  if (!existsSync(folder)) return [];
  return readdirSync(folder).filter((name) => name.endsWith('.json')).map((name) => name.slice(0, -'.json'.length)).sort();
}

/**
 * Read every work item.
 *
 * @returns The items by id, or `item-unreadable` with the first file that does
 *   not read, because that item may own the edits in the clone.
 */
export function readItems(paths: FactoryPaths): Result<WorkItem[]> {
  const items: WorkItem[] = [];
  for (const name of recordNames(paths.items)) {
    const file = join(paths.items, `${name}.json`);
    const read = readFactoryJson(file);
    const item = read.ok ? parseWorkItem(read.value) : read;
    // An item is saved under its own id, so another name would leave this file behind for good.
    if (!item.ok || item.value.id !== name) return { ok: false, reason: 'item-unreadable', detail: file };
    items.push(item.value);
  }
  return { ok: true, value: items };
}

function readItem(cycle: Cycle, itemId: string): WorkItem {
  const file = itemFile(cycle.loaded.paths, itemId);
  const read = readFactoryJson(file);
  const item = read.ok ? parseWorkItem(read.value) : read;
  if (!item.ok) throw new CycleStop('item-unreadable', file);
  return item.value;
}

/** A job that does not read or parse counts as open until the publisher has judged it. */
function readJobs(paths: FactoryPaths): JobFile[] {
  return recordNames(paths.jobs).map((id) => {
    const read = readFactoryJson(join(paths.jobs, `${id}.json`));
    const parsed = read.ok ? parsePublishJob(read.value) : read;
    const result = read.ok ? (read.value as { result?: unknown } | null)?.result : null;
    return { id, job: parsed.ok ? parsed.value : null, isOpen: typeof result !== 'string' };
  });
}

function readReviews(paths: FactoryPaths): ReviewRecord[] {
  return recordNames(paths.reviews).map((name) => {
    const file = join(paths.reviews, `${name}.json`);
    const read = readFactoryJson(file);
    const review = read.ok ? parseReviewRecord(read.value) : read;
    if (!review.ok) throw new CycleStop('review-unreadable', file);
    return review.value;
  });
}

/** Save an item with new fields. A new state always goes with a line in its history. */
function saveItem(cycle: Cycle, item: WorkItem, fields: Partial<WorkItem>, reason: string | null = null): WorkItem {
  const entry = { time: cycle.clock().toISOString(), from: item.state, to: fields.state ?? item.state, reason: reason ?? '' };
  const saved: WorkItem = { ...item, ...fields, history: reason === null ? item.history : [...item.history, entry] };
  writeStateFile(itemFile(cycle.loaded.paths, item.id), saved);
  return saved;
}

interface DayStart {
  itemId: string;
  requestId: string;
  at: string;
}

const dayOf = (cycle: Cycle): string => cycle.clock().toISOString().slice(0, 10);

/** The runs started today. A file that does not read stops the cycle, because it may never count as none. */
function readStarts(cycle: Cycle): DayStart[] {
  const file = join(cycle.loaded.paths.days, `${dayOf(cycle)}.json`);
  const read = readFactoryJson(file);
  if (!read.ok && read.reason === 'missing') return [];
  const starts = read.ok ? (read.value as { starts?: unknown } | null)?.starts : null;
  const isStart = (start: unknown): boolean => typeof (start as Partial<DayStart> | null)?.requestId === 'string';
  if (!Array.isArray(starts) || !starts.every(isStart)) throw new CycleStop('day-unreadable', file);
  return starts as DayStart[];
}

/** Count one request once, however often it is handed over. */
function countStart(cycle: Cycle, itemId: string, requestId: string): void {
  const starts = readStarts(cycle);
  if (starts.some((start) => start.requestId === requestId)) return;
  const date = dayOf(cycle);
  writeStateFile(join(cycle.loaded.paths.days, `${date}.json`), {
    version: 1, date, starts: [...starts, { itemId, requestId, at: cycle.clock().toISOString() }],
  });
}

// ───────────────────────────────────────────────────────────────────
// 3. CLONE AND QUEUE READS
// ───────────────────────────────────────────────────────────────────

/** What a git query on the clone printed. */
function askGit(cycle: Cycle, args: readonly string[]): Result<string> {
  const { loaded, input } = cycle;
  const run = spawnSync('git', ['-C', loaded.profile.clone, ...gitPins(), ...args], {
    env: gitEnv({ loaded, env: input.env }), encoding: 'utf8', timeout: GIT_TIMEOUT_MS, maxBuffer: GIT_OUTPUT_MAX,
  });
  return run.status === 0 ? { ok: true, value: run.stdout } : { ok: false, reason: 'git-failed', detail: (run.stderr ?? '').trim().split('\n').at(-1) };
}

/** Whether any folder of the queue holds the request. */
function isQueued(cycle: Cycle, requestId: string): boolean {
  const { inbox, claimed, done, quarantine } = queueFolders(cycle.loaded.paths.botsState, cycle.loaded.identity);
  return [inbox, claimed, done, quarantine].some((folder) => existsSync(join(folder, `${requestId}.json`)));
}

/** Take a request out of the queue for good. One that waits nowhere needs nothing. */
function settleRequest(cycle: Cycle, requestId: string, reason: string, detail: string): void {
  const { paths, identity } = cycle.loaded;
  const folders = queueFolders(paths.botsState, identity);
  const name = `${requestId}.json`;
  if (listInbox(folders).includes(name)) {
    take(claimRequest(folders, name));
  } else {
    // A process that died between the claim and the move left it here, where it would hold the clone for good.
    const isLeft = listClaimed(folders).includes(name) && orphanedClaimDetail(folders, name) !== null;
    if (!isLeft || liveRunFiles(paths.botsState, identity).length > 0) return;
  }
  take(quarantineRequest(folders, name, requestId, reason, detail, cycle.clock()));
}

/** Every run record of a request, the oldest first. */
function recordsOf(cycle: Cycle, requestId: string): RunRecord[] {
  const { paths, identity } = cycle.loaded;
  return readRecords(paths.botsState, identityKey(identity)).records.filter(({ request }) => request.requestId === requestId);
}

/** The spec and the plan of an item's packet as they lie in the clone, or null when one is not a plain file there. */
function readPacket(cycle: Cycle, item: WorkItem): PacketText | null {
  if (item.packetPath === null) return null;
  try {
    const folder = join(realpathSync(cycle.loaded.profile.clone), item.packetPath);
    // A bot made these files, and a link could show a ticket any file of the host.
    if (realpathSync(folder) !== folder) return null;
    const [spec, plan] = ['spec.md', 'plan.md'].map((name) => {
      const file = join(folder, name);
      return lstatSync(file).isFile() ? readFileSync(file, 'utf8') : null;
    });
    return typeof spec === 'string' && typeof plan === 'string' ? { spec, plan } : null;
  } catch {
    return null;
  }
}

/** The kept tree a run worked in, or null when it worked in the clone or left no tree. */
function keptTree(cycle: Cycle, runId: string | null): Pick<WorkPlace, 'workFolder'> & Pick<WorktreeEvidence, 'links' | 'createdDirs'> | null {
  const { paths, identity } = cycle.loaded;
  const read = runId === null ? null : readRunRecord(paths.botsState, identity, runId);
  if (!read?.ok) return null;
  const { worktree, worktreePath } = read.value.record.evidence;
  return worktree?.disposition === 'kept' && worktreePath !== null ? { workFolder: worktreePath, links: worktree.links, createdDirs: worktree.createdDirs } : null;
}

/** Whether the runtime removed the tree of a run at its end, which it only does when the run changed nothing. */
function isTreeRemoved(cycle: Cycle, runId: string): boolean {
  const { paths, identity } = cycle.loaded;
  const read = readRunRecord(paths.botsState, identity, runId);
  return read.ok && read.value.record.evidence.worktree?.disposition === 'removed';
}

/** One digest over the files a parked run left, in the clone or in the tree at the commit of its claim. */
function digestOfParked(cycle: Cycle, item: WorkItem, runId: string | null): Result<string> {
  const { loaded, input: { env } } = cycle;
  const workCommit = item.claim?.workCommit ?? null;
  if (workCommit === null) return parkedDigest({ loaded, env });
  const tree = keptTree(cycle, runId);
  if (tree === null) return { ok: false, reason: 'git-pointer', detail: `run ${runId ?? 'null'} left no tree` };
  const place: WorkPlace = { loaded, env, workFolder: tree.workFolder };
  // First, because building the tree makes git run a filter that a changed config names.
  const state = checkCloneState(place, workCommit);
  if (!state.ok) return state;
  const built = buildTree(place, workCommit, tree);
  // Git's own id of the content, which is all that a publish would send.
  return built.ok ? { ok: true, value: built.value.tree } : built;
}

/** The questions that own edits in the clone. The runtime's own notices about a bot own none. */
const isParkedWork = ({ item }: NeedsYouListing): boolean => itemKind(item) === 'decision' && !isFatigueQuestion(item.question);

function readQuestions(loaded: LoadedProfile, now: Date): Result<NeedsYouListing[]> {
  const listed = listNeedsYouItems(loaded.paths.botsState, loaded.identity, now, loaded.profile.clone);
  if (listed.listError !== null || listed.unreadable.length > 0) {
    return { ok: false, reason: 'questions-unreadable', detail: listed.listError ?? listed.unreadable.join(', ') };
  }
  return { ok: true, value: listed.items.filter(isParkedWork) };
}

/**
 * Say what holds the clone, so that nothing may reset it.
 *
 * @param now - The instant a question is judged at.
 * @param recovering - The id of a claimed item whose run has to be prepared again. Its own first
 *   request holds nothing then. A resume does hold, because its edits are the ones a person approved.
 * @returns The first hold found, or null when the clone is free.
 */
export function holdReason(loaded: LoadedProfile, now: Date, recovering: string | null = null): Hold | null {
  const { paths, identity } = loaded;
  const items = readItems(paths);
  if (!items.ok) return { word: items.reason, detail: items.detail ?? '' };
  const live = liveRunFiles(paths.botsState, identity);
  if (live.length > 0) return { word: 'run-outside-feeder', detail: live.map(({ botId, runId }) => `${botId} ${runId}`).join(', ') };

  const questions = readQuestions(loaded, now);
  if (!questions.ok) return { word: questions.reason, detail: questions.detail ?? '' };
  for (const { item, state, withdrawnCause } of questions.value) {
    // A switched-off bot can be switched on again, and its question is then open as before.
    if (state === 'open' || (state === 'withdrawn' && withdrawnCause === 'bot-disabled')) return { word: 'question-open', detail: item.id };
    const isPending = item.resumeRequestId === null || resumeRequestPending(paths.botsState, identity, item.resumeRequestId);
    if (state === 'answered' && isPending) return { word: 'resume-pending', detail: item.id };
  }
  const parked = items.value.find((item) => item.state === 'waiting' && item.claim !== null);
  if (parked !== undefined) return { word: 'question-open', detail: parked.id };

  const own = items.value.find((item) => item.id === recovering);
  const folders = queueFolders(paths.botsState, identity);
  const request = [...listInbox(folders), ...listClaimed(folders)].find((name) => name !== `${own?.requestId}.json`);
  if (request !== undefined) return { word: 'request-pending', detail: request };
  const open = readJobs(paths).find((job) => job.isOpen);
  if (open !== undefined) return { word: 'unpublished-work', detail: open.id };
  const working = items.value.find((item) => item.state === 'working' && item !== own);
  return working === undefined ? null : { word: 'request-pending', detail: working.id };
}

/** The switch that keeps a bot from running, with the command that lifts it. */
function botStop(cycle: Cycle, botId: string): Hold | null {
  const { paths, identity, profile } = cycle.loaded;
  for (const [kind, verb] of [['disabled', 'enable'], ['paused', 'resume']] as const) {
    if (readSwitch(paths.botsState, identity, botId, kind) === null) continue;
    const cli = join(cycle.skilledTree, '.skilled', 'bin', 'bots.cjs');
    return { word: `bot-${kind}`, detail: `SKILLED_BOTS_STATE_ROOT="${paths.botsState}" node "${cli}" ${verb} ${botId} --repo "${profile.clone}"` };
  }
  return null;
}

// ───────────────────────────────────────────────────────────────────
// 4. ENDINGS
// ───────────────────────────────────────────────────────────────────

/** The rule an item runs under: that of the bot that claimed it, else the one its kind names. */
function ruleOf(cycle: Cycle, item: WorkItem): CycleRule {
  const kind = item.claim === null ? item.kind : cycle.loaded.profile.bots[item.claim.botId]?.rule;
  // Without a claim only a merge or a close can end the item, and that reads the same under every rule.
  return cycle.rules.find((rule) => rule.kind === kind) ?? ticketRule;
}

/** All that the rules read. The return type is the widest context a rule asks for, so the compiler names a field that is missing. */
function ruleContext(cycle: Cycle, items: readonly WorkItem[]): FixContext {
  const { loaded, trackers, github, openPullRequests, checks, skilledTree, clock } = cycle;
  return {
    profile: loaded.profile,
    trackers,
    items,
    jobs: readJobs(loaded.paths).flatMap(({ job }) => (job === null ? [] : [job])),
    reviews: readReviews(loaded.paths),
    today: dayOf(cycle),
    clock,
    openPullRequests,
    checks,
    checkSuites: (commit) => github.checkSuites(commit),
    requiredChecks: (branch) => github.requiredChecks(branch),
    checkDetails: (commit, name) => github.checkDetails(commit, name),
    skilledTree,
    diff: (from, to) => askGit(cycle, ['diff', '--no-ext-diff', '--no-textconv', '--end-of-options', from, to, '--']),
    numstat: (from, to) => askGit(cycle, [
      'diff', '--numstat', '-z', '--no-renames', '--no-ext-diff', '--no-textconv', '--end-of-options', from, to, '--',
    ]),
    mergeBase: (commit) => askGit(cycle, ['merge-base', `refs/remotes/origin/${loaded.profile.base}`, commit]),
    commitTime: (commit) => askGit(cycle, ['show', '-s', '--format=%cI', '--end-of-options', commit]),
    readFile: (commit, path) => askGit(cycle, ['cat-file', 'blob', `${commit}:${path}`]),
    readTicket: async (kind, id) => {
      const tracker = trackers.find((entry) => entry.kind === kind);
      return tracker === undefined ? { ok: false, reason: 'tracker-unknown', detail: kind } : tracker.getTicket(id);
    },
  };
}

/** Every secret the host knows, which no text that leaves it may hold. */
function knownSecrets(cycle: Cycle): KnownSecrets {
  const { paths, profile, identity } = cycle.loaded;
  return take(cycle.vault.known(cycle.input.env, profile.clone, paths.botsState, identity));
}

/** What the rule of the design checks reads beside the shared context. Only an item that has a start commit is measured. */
function parityPlace(cycle: Cycle, item: WorkItem | null): Omit<ParityContext, keyof RuleContext | 'numstat'> {
  return {
    place: { loaded: cycle.loaded, env: cycle.input.env },
    known: knownSecrets(cycle),
    measure: (commit, round) => (item === null ? Promise.resolve({ ok: false, reason: 'check-not-started' }) : measureRound(cycle, item, commit, round)),
  };
}

const parityContext = (cycle: Cycle, item: WorkItem): ParityContext =>
  ({ ...ruleContext(cycle, take(readItems(cycle.loaded.paths))), ...parityPlace(cycle, item) });

/** The ticket an item stands for, or null for a pull request, a check or a chore. */
function ticketOf(cycle: Cycle, item: WorkItem): { tracker: TrackerAdapter; id: string } | null {
  const tracker = cycle.trackers.find(({ kind }) => item.id.startsWith(`${kind}-`));
  return tracker === undefined ? null : { tracker, id: item.id.slice(tracker.kind.length + 1) };
}

/** The factory's own lines of a comment, and what a bot or a tool said, which goes out quoted. */
function commentParts(cycle: Cycle, item: WorkItem, ending: NonNullable<WorkItem['lastEnding']>): { lines: string[]; botText: string; asked?: NeedsYouListing['item'] } {
  const { identity, profile } = cycle.loaded;
  if (ending.word !== 'question') {
    const link = item.pullRequest === null ? [] : [`Pull request: https://github.com/${identity}/pull/${item.pullRequest}`];
    return { lines: [`Attempt ${item.attempt} ended: ${ending.word}`, ...link], botText: ending.reason };
  }
  const asked = take(readQuestions(cycle.loaded, cycle.clock())).find((listing) => listing.item.id === item.questionId)?.item;
  if (asked === undefined) throw new CycleStop('questions-unreadable', item.questionId ?? item.id);
  // A batch is answered as one set, so the tracker shows every question and the command carries one empty entry per question.
  const command = asksSeveral(asked)
    ? `node "${FACTORY_CLI}" answer ${item.id} --answers '${JSON.stringify(questionsOf(asked).map((question) => ({ questionId: question.id, text: '', selected: [], note: null })))}' --repo "${profile.clone}"`
    : `node "${FACTORY_CLI}" answer ${item.id} "approve" --repo "${profile.clone}"`;
  const shown = asked.questions !== undefined
    ? questionsOf(asked).flatMap((question) => [
      `${question.id}: ${question.text}`,
      ...(question.options ?? []).flatMap((option) => option.description === null ? [`- ${option.label}`] : [`- ${option.label}`, `  ${option.description}`]),
      '',
    ])
    : [asked.question, ...(asked.options ?? []).map((option) => `- ${option}`), ''];
  return {
    lines: [`A person has to answer before ${asked.expiresAt}. Answer on the factory host:`, '', '```', command, '```'],
    // The plan goes last, because a long text is cut at its end.
    botText: [...shown, readPacket(cycle, item)?.plan ?? ''].join('\n'),
    asked,
  };
}

/** The last line of a comment tells it from the others, so each ending needs a reference of its own. */
function commentRef(item: WorkItem, ending: NonNullable<WorkItem['lastEnding']>): string {
  if (ending.word === 'question' && item.questionId !== null) return item.questionId;
  // A question has the id of its run, and a later end without a run would find the comment of the question.
  return ending.runId ?? `${item.headCommit ?? item.runId ?? `attempt-${item.attempt}`}-${ending.word}`;
}

/** The comment on how an item ended or what it asks. Text that holds a secret is left out and the comment says so. */
function endingComment(cycle: Cycle, item: WorkItem, ending: NonNullable<WorkItem['lastEnding']>): Result<string> {
  const { paths, profile, identity } = cycle.loaded;
  const known = cycle.vault.known(cycle.input.env, profile.clone, paths.botsState, identity);
  if (!known.ok) return known;
  const { lines, botText, asked } = commentParts(cycle, item, ending);
  const at = { itemId: item.id, refId: commentRef(item, ending) };
  const withheld = `The ${ending.word === 'question' ? 'plan' : 'reason'} was withheld, because it holds a secret.`;
  // Option lines stand between two questions in the comment, so a value split over both would pass a check of the comment alone.
  if (asked !== undefined && batchSecretTexts(questionsOf(asked), answersOf(asked)).some((part) => findSecretLiteral(part, known.value) !== null)) {
    return buildTicketComment({ ...at, lines: [...lines, '', withheld], botText: '' }, known.value);
  }
  const text = buildTicketComment({ ...at, lines, botText }, known.value);
  if (text.ok || text.reason !== 'secret') return text;
  return buildTicketComment({ ...at, lines: [...lines, '', withheld], botText: '' }, known.value);
}

/** Whether a pull request is told: only when a person has to look at it while it is open. */
function isToldOnPullRequest(item: WorkItem, word: string): boolean {
  return GIVEN_UP_WORDS.has(word) || ((item.state === 'failed' || item.state === 'waiting') && word !== 'pull-request-closed');
}

/** Write state and comment of the last ending to where the work came from. Safe to repeat. */
async function writeEnding(cycle: Cycle, item: WorkItem, ending: NonNullable<WorkItem['lastEnding']>): Promise<Result<unknown>> {
  if (item.id.startsWith(PARITY_ITEM)) return tellCheck(cycle, item);
  if (item.id.startsWith(PULL_REQUEST_ITEM)) {
    if (item.pullRequest === null || !isToldOnPullRequest(item, ending.word)) return { ok: true, value: null };
    const text = endingComment(cycle, item, ending);
    if (!text.ok) return text;
    const posted = await cycle.github.findOwnComment(item.pullRequest, `Factory ref: ${item.id}/${commentRef(item, ending)}`);
    if (!posted.ok || posted.value !== null) return posted;
    return cycle.github.createComment(item.pullRequest, text.value);
  }
  const ticket = ticketOf(cycle, item);
  // A chore has no tracker. A ticket whose tracker left the profile keeps its write open.
  if (ticket === null) return (TRACKER_KINDS as readonly string[]).includes(item.source) ? { ok: false, reason: 'tracker-unknown' } : { ok: true, value: null };
  if (item.state === 'queued') return { ok: true, value: null };
  const moved = await ticket.tracker.setState(ticket.id, item.state);
  if (!moved.ok) return moved;
  const text = endingComment(cycle, item, ending);
  return text.ok ? ticket.tracker.postComment(ticket.id, text.value) : text;
}

/** Tell the tracker how an item ended. A write that fails stays pending and comes again in the next cycle. */
async function tellEnding(cycle: Cycle, item: WorkItem): Promise<void> {
  const ending = item.lastEnding;
  if (ending === null || ending.tracker === 'written') return;
  const told = await writeEnding(cycle, item, ending);
  if (told.ok) saveItem(cycle, item, { lastEnding: { ...ending, tracker: 'written' } }, told.value === CI_TOLD ? CI_TOLD : null);
  else cycle.skips.push({ itemId: item.id, reason: told.reason });
}

/**
 * End an item: its file first, then its tracker.
 *
 * @param runId - The run that ended this way, or null when no run did.
 */
async function endItem(cycle: Cycle, item: WorkItem, ending: CycleEnding, runId: string | null): Promise<void> {
  const { state, word, reason, review, parity } = ending;
  if (review !== undefined) writeStateFile(reviewFile(cycle.loaded.paths, review.itemId, review.head), review);
  const saved = saveItem(cycle, item, {
    state,
    // A question keeps the claim, because the edits in the clone still belong to it.
    claim: word === 'question' ? item.claim : null,
    ...(parity === undefined ? {} : { parity }),
    lastEnding: { word, reason, runId, at: cycle.clock().toISOString(), tracker: 'pending' },
  }, word);
  await tellEnding(cycle, saved);
  if (item.pullRequest === null || !item.id.startsWith(PULL_REQUEST_ITEM) || !CLOSED_WORDS.has(word)) return;
  const dropped = dropPullRequestHead({ loaded: cycle.loaded, env: cycle.input.env }, item.pullRequest);
  if (!dropped.ok) cycle.skips.push({ itemId: item.id, reason: dropped.reason });
}

/** What the rule of an item says about an event. */
async function askRule(cycle: Cycle, item: WorkItem, event: RuleEvent): Promise<CycleEnding> {
  return ruleOf(cycle, item).onResult(ruleContext(cycle, take(readItems(cycle.loaded.paths))), { ...event, item });
}

/**
 * End an item by what its rule says about an event.
 *
 * @param runId - The run that brought it, or null when none did.
 * @param detail - What the event is about, such as a refused path. A bot can have chosen it, so it
 *   joins the reason, which a comment shows as quoted code.
 */
async function endByEvent(cycle: Cycle, item: WorkItem, event: RuleEvent, runId: string | null = null, detail = ''): Promise<CycleEnd> {
  const ending = await askRule(cycle, item, event);
  await endItem(cycle, item, { ...ending, reason: [detail, ending.reason].filter((line) => line !== '').join('\n') }, runId);
  return { word: ending.word, detail: item.id };
}

// ───────────────────────────────────────────────────────────────────
// 5. OLD WORK
// ───────────────────────────────────────────────────────────────────

/** Run the publisher as a child, so it joins the lock and outlives a feeder that dies. */
function publishProcess(input: FeederInput): (jobId: string) => Promise<string> {
  return (jobId) => new Promise((settle) => {
    const args = [FACTORY_CLI, 'publish', jobId, '--repo', input.checkout, '--json'];
    const child = spawn(process.execPath, args, { env: input.env, stdio: ['ignore', 'pipe', 'ignore'] });
    let output = '';
    child.stdout.setEncoding('utf8').on('data', (text: string) => { output += text; });
    child.on('error', (error) => settle(error.message));
    child.on('close', () => {
      try {
        const answer = JSON.parse(output) as { result?: string; reason?: string; detail?: string };
        settle(answer.result ?? [answer.reason, answer.detail].filter((part) => part !== undefined).join(': '));
      } catch {
        settle('the publisher gave no answer');
      }
    });
  });
}

/**
 * Publish one job and read its file again. The file decides, because the
 * publisher ends the same way for a decided job and for one it could not begin.
 */
async function publishOne(cycle: Cycle, jobId: string): Promise<JobFile> {
  const word = await (cycle.input.publish ?? publishProcess(cycle.input))(jobId);
  const job = readJobs(cycle.loaded.paths).find(({ id }) => id === jobId);
  if (job === undefined) throw new CycleStop('unpublished-work', `${jobFile(cycle.loaded.paths, jobId)} is gone`);
  if (job.isOpen) cycle.publishWords.set(jobId, word);
  if (job.job?.result === 'published') cycle.published.add(job.job.itemId);
  return job;
}

/** Make the item of a published pull request, which the review and the fix rule work on. */
function makePullRequestItem(cycle: Cycle, job: PublishJob): void {
  // The repair of a design check goes into the branch of a person, and its item holds the pull request itself.
  if (job.mode !== 'open' || job.result !== 'published' || job.itemId.startsWith(PARITY_ITEM)) return;
  const first = take(readItems(cycle.loaded.paths)).find(({ id }) => id === job.itemId);
  // A later attempt of the ticket starts without one, and the item of this job was made before that.
  if (first === undefined || first.pullRequest === null) return;
  const id = `${PULL_REQUEST_ITEM}${first.pullRequest}`;
  const file = itemFile(cycle.loaded.paths, id);
  if (existsSync(file)) return;
  const { title, packetNumber, packetPath, pullRequest, branch, headCommit } = first;
  const item: WorkItem = {
    ...newItem(id, { kind: 'pull-request', source: first.id, title, url: `https://github.com/${cycle.loaded.identity}/pull/${pullRequest}` }),
    state: 'review', packetNumber, packetPath, pullRequest, branch, headCommit,
    history: [{ time: cycle.clock().toISOString(), from: null, to: 'review', reason: 'published' }],
  };
  writeStateFile(file, item);
}

async function finishJobs(cycle: Cycle): Promise<void> {
  for (const found of readJobs(cycle.loaded.paths)) {
    const { job } = found.isOpen ? await publishOne(cycle, found.id) : found;
    if (job !== null) makePullRequestItem(cycle, job);
  }
}

/** Remove the trees that nobody needs any more. One that stays holds nothing up, so the heartbeat only names it. */
function sweepTrees(cycle: Cycle): void {
  const { loaded, input: { env }, openPullRequests: open } = cycle;
  const freed = releaseTrees({
    loaded,
    env,
    items: take(readItems(loaded.paths)),
    jobs: readJobs(loaded.paths).flatMap(({ job }) => (job === null ? [] : [job])),
    openPullRequests: open.ok ? open.value.map(({ number }) => number) : null,
  });
  const problems = freed.ok ? freed.value : [`${freed.reason}: ${freed.detail ?? ''}`];
  cycle.skips.push(...problems.map((problem) => ({ itemId: null, reason: `tree-not-removed: ${problem}` })));
}

/** The request that an answer to the question of an item queues, or null when the item asks nothing. */
function resumeIdOf({ claim, questionId }: WorkItem): string | null {
  return claim === null || questionId === null ? null : requestIdFor(claim.botId, questionId);
}

/** The resumes of questions that a working item does not name yet, because its process died before it could record them. */
function unnamedResumes(cycle: Cycle, items: readonly WorkItem[]): string[] {
  const { loaded, clock } = cycle;
  const working = items.filter(({ state }) => state === 'working');
  return take(readQuestions(loaded, clock())).flatMap(({ item: { id, botId, runId } }) => {
    const read = readRunRecord(loaded.paths.botsState, loaded.identity, runId);
    // An approval may not be lost over a record that does not read, so the bot decides then.
    const isOwned = working.some(({ requestId, claim }) => (read.ok ? requestId !== null && read.value.record.request.requestId === requestId : claim?.botId === botId));
    return isOwned ? [requestIdFor(botId, id)] : [];
  });
}

/** Put away the requests that no item names. A late answer on an ended item would otherwise block its bot for good. */
function dropUnknownRequests(cycle: Cycle, items: readonly WorkItem[]): void {
  // An answer queues its resume before any item can name it.
  const named = new Set(items.flatMap((item) => [item.requestId, resumeIdOf(item)]));
  const folders = queueFolders(cycle.loaded.paths.botsState, cycle.loaded.identity);
  const unnamed = [...listInbox(folders), ...listClaimed(folders)]
    .filter((name) => name.endsWith('.json'))
    .map((name) => name.slice(0, -'.json'.length))
    .filter((requestId) => !named.has(requestId));
  if (unnamed.length === 0) return;
  const resumes = unnamedResumes(cycle, items);
  for (const requestId of unnamed.filter((id) => !resumes.includes(id))) {
    settleRequest(cycle, requestId, 'factory-unknown-request', 'no work item names this request');
  }
}

/** How many repairs a claim by this bot counts for. */
const repairsOf = (cycle: Cycle, botId: string | undefined): number =>
  (botId !== undefined && cycle.loaded.profile.bots[botId]?.rule === 'fix' ? 1 : 0);

/** The item as its rule saw it when it proposed the claim that a kill cut short. */
function beforeClaim(cycle: Cycle, item: WorkItem): WorkItem {
  const from = item.history.filter((entry) => entry.reason === CLAIMED_REASON).at(-1)?.from as WorkItem['state'] | null | undefined;
  const fixAttempts = item.fixAttempts - repairsOf(cycle, item.claim?.botId);
  return { ...item, state: from ?? 'queued', attempt: item.attempt - 1, fixAttempts, claim: null };
}

/** Take up an item again whose request never reached the queue, under the same attempt. */
async function repeatClaim(cycle: Cycle, item: WorkItem, items: readonly WorkItem[]): Promise<CycleEnd> {
  const context = ruleContext(cycle, items.map((entry) => (entry === item ? beforeClaim(cycle, item) : entry)));
  const proposals = await ruleOf(cycle, item).propose(context);
  const start = proposals.find((entry): entry is StartProposal => entry.kind === 'start' && entry.itemId === item.id);
  // The claim names the bot whose stops the publisher asks for, so another bot needs a claim of its own.
  if (start !== undefined && start.botId === item.claim?.botId && (start.workCommit ?? null) === item.claim.workCommit) {
    // Switched off since the claim. The queue would put its request away and the item would fail.
    checkSwitches(cycle, start.botId);
    return handOver(cycle, item, start);
  }

  const skipped = proposals.flatMap((entry) => (entry.kind === 'skip' && (entry.itemId === null || entry.itemId === item.id) ? [entry.reason] : []));
  const failed = [...SPEAKING_SKIPS, ...FAILED_READS].find((reason) => skipped.includes(reason));
  // A read that failed says nothing about the ticket or the pull request, so the claim stays.
  if (failed !== undefined) throw new CycleStop(failed);
  const end = proposals.find((entry) => entry.kind === 'end' && entry.itemId === item.id);
  if (end?.kind === 'end') {
    await endItem(cycle, item, end.ending, null);
    return { word: end.ending.word, detail: item.id };
  }
  const own = proposals.find((entry) => entry.kind === 'skip' && entry.itemId === item.id);
  return giveBack(cycle, item, own?.kind === 'skip' ? own.reason : 'ticket-moved');
}

/**
 * Whether a claimed item has no request anywhere and no run, so its claim is made again. A lost
 * resume is queued again instead, because a claim resets the files a person approved.
 */
function isLostClaim(cycle: Cycle, item: WorkItem): boolean {
  const { requestId } = item;
  return requestId === null || (requestId !== resumeIdOf(item) && !isQueued(cycle, requestId) && recordsOf(cycle, requestId).length === 0);
}

/** Read which pull requests are open, and the checks on the head of each pull request item that a rule can still look at. */
async function readPullRequests(cycle: Cycle): Promise<void> {
  cycle.openPullRequests = await cycle.github.openPulls();
  const checks = new Map<string, Result<CommitChecks>>();
  for (const { id, state, headCommit } of take(readItems(cycle.loaded.paths))) {
    if (!id.startsWith(PULL_REQUEST_ITEM) || headCommit === null || (state !== 'review' && state !== 'working')) continue;
    // A failed read is kept as it is, because it may never count as a head without a check.
    checks.set(headCommit, await cycle.github.commitChecks(headCommit));
  }
  cycle.checks = checks;
}

/** Finish what a cycle before this one claimed. */
async function finishWorking(cycle: Cycle): Promise<CycleEnd | null> {
  const items = take(readItems(cycle.loaded.paths));
  dropUnknownRequests(cycle, items);
  const jobs = readJobs(cycle.loaded.paths);
  for (const item of items.filter(({ state }) => state === 'working')) {
    // Its run is over and only the publish waits, which holds the clone by itself.
    if (jobs.some(({ job, isOpen }) => isOpen && job?.itemId === item.id)) continue;
    const checkJob = item.parity === undefined ? null : `${item.id}-${item.parity.check}`;
    const decided = jobs.find(({ job }) => job !== null && (job.id === item.runId || job.id === checkJob))?.job;
    if (decided) {
      await endByJob(cycle, decided);
      continue;
    }
    const { requestId } = item;
    const end = requestId === null || isLostClaim(cycle, item) ? await repeatClaim(cycle, item, items) : await recoverRequest(cycle, item, requestId);
    if (end !== null) return end;
    // It can have published, and the cap has to count that pull request before this cycle starts a ticket.
    await readPullRequests(cycle);
  }
  return null;
}

/** The question an item asked as it is stored now, or undefined when there is none any more. */
function questionOf(cycle: Cycle, { questionId }: WorkItem): NeedsYouListing['item'] | undefined {
  return take(readQuestions(cycle.loaded, cycle.clock())).find(({ item }) => item.id === questionId)?.item;
}

/** Whether the question of an item is without an answer again. A person can take one back until its run has started. */
const isAnswerTakenBack = (cycle: Cycle, item: WorkItem): boolean => questionOf(cycle, item)?.answer === null;

/** Put a working item back to its question, which is then judged like any other. Its ticket is told again, because it says `working`. */
function waitAgain(cycle: Cycle, item: WorkItem, reason: string): void {
  const { lastEnding } = item;
  // The comment on the question is found by its reference, so only the state is written a second time.
  saveItem(cycle, item, { state: 'waiting', requestId: null, lastEnding: lastEnding === null ? null : { ...lastEnding, tracker: 'pending' } }, reason);
}

/** Queue the resume of an answered question with the words that are stored, and name its request. */
function queueResume(cycle: Cycle, question: NeedsYouListing['item']): string {
  const { loaded, skilledTree, runEnv, clock } = cycle;
  const { answer } = question;
  if (answer === null) throw new CycleStop('questions-unreadable', question.id);
  // A batch decision is sent again as the stored set, so the repeat reads as the same answer and not as a new one.
  const { requestId } = take(answerItem({
    checkoutRoot: loaded.profile.clone, skilledTree, itemId: question.id,
    ...(answer.answers === undefined ? { text: answer.text } : { answers: answer.answers.map((entry) => ({ ...entry, selected: [...entry.selected] })) }),
    scope: answer.scope, actor: answer.by, surface: 'terminal', env: runEnv, now: clock(), storedAt: answer.answeredAt,
  }));
  if (requestId === null) throw new CycleStop('questions-unreadable', question.id);
  if (isQueued(cycle, requestId)) return requestId;

  // A kill inside the enqueue leaves the mark of a request that never landed, and an answer
  // that is stored already sends none for it.
  const { botId, id } = question;
  const request = take(buildRequest({
    kind: 'resume', workflowId: botId, source: ANSWER_SOURCE, eventId: id, origin: `needs-you item ${id}`,
    target: { identity: loaded.identity, path: loaded.profile.clone }, now: clock(),
  }));
  forgetSeenMarker(queueFolders(loaded.paths.botsState, loaded.identity), botId, id);
  take(enqueueRequest(loaded.paths.botsState, request));
  return request.id;
}

function checkSwitches(cycle: Cycle, botId: string): void {
  const stopped = botStop(cycle, botId);
  if (stopped !== null) throw new CycleStop(stopped.word, stopped.detail);
}

/** Fetch the head that the run of a pull request item starts from. Says false when a person pushed another one. */
async function fetchHead(cycle: Cycle, { id, pullRequest, headCommit }: WorkItem): Promise<boolean> {
  if (!id.startsWith(PULL_REQUEST_ITEM) || pullRequest === null || headCommit === null) return true;
  const { loaded, input, github } = cycle;
  const head = await fetchPullRequestHead({ loaded, env: input.env, github, fetchUrl: input.fetchUrl, number: pullRequest, headCommit });
  if (!head.ok && head.reason !== 'person-pushed') throw new CycleStop(head.reason, head.detail);
  return head.ok;
}

/** Look at the parked files and their pull request right before the resume. When either changed, the approval is void and the item ends. */
async function isStillParked(cycle: Cycle, item: WorkItem, requestId: string): Promise<boolean> {
  const { loaded, input, skilledTree, vault } = cycle;
  const live = liveRunFiles(loaded.paths.botsState, loaded.identity);
  if (live.length > 0) throw new CycleStop('run-outside-feeder', live.map(({ botId, runId }) => `${botId} ${runId}`).join(', '));
  take(checkHost({ loaded, env: input.env, skilledTree, isCloneReady: true, vault, installer: input.installer }));

  const isHeadKept = await fetchHead(cycle, item);
  const digest = digestOfParked(cycle, item, item.runId);
  // These checks take a while. A question that is open again may neither end its item nor let it run.
  if (isAnswerTakenBack(cycle, item)) return false;
  if (!isHeadKept) {
    settleRequest(cycle, requestId, SETTLED_REASON, 'head-moved');
    await endByEvent(cycle, item, { kind: 'job', jobResult: 'head-moved' });
    return false;
  }
  // Slow is not changed, and a person's approval may not be lost over it.
  if (!digest.ok && digest.reason === 'tree-build-timeout') throw new CycleStop(digest.reason, digest.detail);
  if (digest.ok && digest.value === item.parkedDigest) return true;
  settleRequest(cycle, requestId, SETTLED_REASON, 'parked-changed');
  await endByEvent(cycle, item, { kind: 'parked-changed' });
  return false;
}

/** Take up an answered question: the resume goes on in the same files, so nothing is reset and no attempt is added. */
async function resumeItem(cycle: Cycle, item: WorkItem, question: NeedsYouListing['item']): Promise<CycleEnd | null> {
  checkSwitches(cycle, question.botId);
  // Read again, because the item before this one took a while, and queueing would store an answer that is taken back.
  if (isAnswerTakenBack(cycle, item)) return null;
  const named = question.resumeRequestId;
  // The process that stored the answer can have died before the resume lay in the queue.
  const requestId = named !== null && isQueued(cycle, named) ? named : queueResume(cycle, question);
  // The person can still take the answer back, so the item goes on waiting.
  if (notDueYet(queueFolders(cycle.loaded.paths.botsState, cycle.loaded.identity), `${requestId}.json`, cycle.clock())) return null;
  if (!await isStillParked(cycle, item, requestId)) return null;
  // Counted and never held by the day's cap, because it finishes work a person approved.
  countStart(cycle, item.id, requestId);
  return runRequest(cycle, saveItem(cycle, item, { state: 'working', requestId }, 'answered'), requestId);
}

/** Judge each item that waits for an answer. */
async function judgeQuestions(cycle: Cycle): Promise<CycleEnd | null> {
  const waiting = take(readItems(cycle.loaded.paths)).filter(({ state, claim }) => state === 'waiting' && claim !== null);
  if (waiting.length === 0) return null;
  const questions = take(readQuestions(cycle.loaded, cycle.clock()));
  for (const item of waiting) {
    const listing = questions.find(({ item: question }) => question.id === item.questionId);
    if (listing === undefined) {
      // Nobody can answer it any more, and every other question file did read.
      await endByEvent(cycle, item, { kind: 'question-withdrawn', cause: 'question-missing' });
      continue;
    }
    const { state, withdrawnCause } = listing;
    if (state === 'expired') await endByEvent(cycle, item, { kind: 'question-expired' });
    // A switched-off bot can be switched on again, so its question only holds.
    if (state === 'withdrawn' && withdrawnCause !== null && withdrawnCause !== 'bot-disabled') {
      await endByEvent(cycle, item, { kind: 'question-withdrawn', cause: withdrawnCause });
    }
    const end = state === 'answered' ? await resumeItem(cycle, item, listing.item) : null;
    if (end !== null) return end;
  }
  return null;
}

/** Follow the pull requests of finished work. One that cannot be read is looked at again in the next cycle. */
async function followPullRequests(cycle: Cycle): Promise<void> {
  const open = cycle.openPullRequests;
  if (!open.ok) return;
  for (const item of take(readItems(cycle.loaded.paths))) {
    // The page of a design check has to go out before the end of its pull request takes its place.
    if (item.parity !== undefined && item.lastEnding?.tracker === 'pending') continue;
    if (item.state !== 'review' || item.pullRequest === null || open.value.some(({ number }) => number === item.pullRequest)) continue;
    const pull = await cycle.github.pull(item.pullRequest);
    if (!pull.ok || pull.value === null) cycle.skips.push({ itemId: item.id, reason: 'pull-requests-unknown' });
    else if (pull.value.merged) await endByEvent(cycle, item, { kind: 'pull-request-merged' });
    else if (pull.value.state === 'closed') await endByEvent(cycle, item, { kind: 'pull-request-closed' });
  }
}

// ───────────────────────────────────────────────────────────────────
// 6. NEW WORK
// ───────────────────────────────────────────────────────────────────

function newItem(id: string, from: StartProposal['item']): WorkItem {
  const { kind, source, title, url } = from;
  return {
    version: 1, id, kind, source, title, url, state: 'queued', attempt: 0, packetNumber: null, packetPath: null,
    requestId: null, runId: null, questionId: null, parkedDigest: null, planDigest: null, claim: null,
    pullRequest: null, branch: null, headCommit: null, fixAttempts: 0, lastEnding: null, history: [],
  };
}

/** Refuse a base branch whose newest commits no check ever looked at. */
async function checkCi(cycle: Cycle): Promise<void> {
  const ref = `refs/remotes/origin/${cycle.loaded.profile.base}`;
  const listed = askGit(cycle, ['rev-list', '--first-parent', `--max-count=${CI_COMMITS}`, '--end-of-options', ref, '--']);
  if (!listed.ok) throw new CycleStop('ci-unknown', listed.detail);
  for (const commit of listed.value.split('\n').filter((line) => line !== '')) {
    const checks = await cycle.github.commitChecks(commit);
    if (!checks.ok) throw new CycleStop('ci-unknown', checks.detail ?? checks.reason);
    if (checks.value.runs.length + checks.value.statuses.length > 0) return;
  }
  throw new CycleStop('no-ci', `no check run and no status on the newest ${CI_COMMITS} commits of ${cycle.loaded.profile.base}`);
}

/** Whether as many pull requests of the factory are open as the profile allows. */
function isAtPullRequestCap(cycle: Cycle): boolean {
  if (!cycle.openPullRequests.ok) throw new CycleStop('pull-requests-unknown', cycle.openPullRequests.detail ?? cycle.openPullRequests.reason);
  const own = new Set(take(readItems(cycle.loaded.paths)).map((item) => item.pullRequest));
  return cycle.openPullRequests.value.filter(({ number }) => own.has(number)).length >= cycle.loaded.profile.limits.openPullRequests;
}

/** Ask the rules in order for the one run of this cycle. */
async function pickStart(cycle: Cycle, isCapped: boolean): Promise<StartProposal> {
  const stops = new Map<string, string>();
  const skips: Skip[] = [];
  for (const rule of cycle.rules.filter(({ kind }) => !isCapped || PULL_REQUEST_RULES.has(kind))) {
    const items = take(readItems(cycle.loaded.paths));
    let chosen: StartProposal | null = null;
    for (const proposal of await rule.propose(ruleContext(cycle, items))) {
      if (proposal.itemId !== null && cycle.published.has(proposal.itemId)) continue;
      if (proposal.kind === 'end') {
        const item = items.find(({ id }) => id === proposal.itemId);
        if (item !== undefined) await endItem(cycle, item, proposal.ending, null);
      } else if (proposal.kind === 'skip') {
        skips.push({ itemId: proposal.itemId, reason: proposal.reason });
      } else if (chosen === null) {
        const stopped = botStop(cycle, proposal.botId);
        if (stopped === null) {
          chosen = proposal;
        } else {
          stops.set(stopped.word, stopped.detail);
          skips.push({ itemId: proposal.itemId, reason: stopped.word });
        }
      }
    }
    if (chosen !== null) {
      cycle.skips.push(...skips);
      return chosen;
    }
  }
  cycle.skips.push(...skips);
  const word = SPEAKING_SKIPS.find((reason) => skips.some((skip) => skip.reason === reason));
  throw new CycleStop(word ?? (isCapped ? 'pull-request-cap' : 'nothing-to-do'), word === undefined ? undefined : stops.get(word));
}

/** Claim an item for one attempt. */
function claimItem(cycle: Cycle, start: StartProposal): WorkItem {
  const known = take(readItems(cycle.loaded.paths)).find(({ id }) => id === start.itemId);
  const item = known ?? newItem(start.itemId, start.item);
  const { title, url } = start.item;
  return saveItem(cycle, item, {
    title,
    url,
    state: 'working',
    attempt: item.attempt + 1,
    // In the same write as the claim, so a kill can neither lose a repair nor count it twice.
    fixAttempts: item.fixAttempts + repairsOf(cycle, start.botId),
    claim: { botId: start.botId, workCommit: start.workCommit ?? null },
    // What the attempt before left. An old question would let this one publish by an approval of the other plan.
    requestId: null, runId: null, questionId: null, parkedDigest: null, planDigest: null,
    // The item of a pull request is about that one for good.
    ...(item.id.startsWith(PULL_REQUEST_ITEM) ? {} : { pullRequest: null, branch: null, headCommit: null }),
    // The attempt before decided these from another answer.
    ...(item.reports === undefined ? {} : { reports: undefined }),
  }, CLAIMED_REASON);
}

/** Let go of an item whose reason to run is gone. Its attempt number stays used, but without a run no repair was spent. */
function giveBack(cycle: Cycle, item: WorkItem, reason: string): CycleEnd {
  // The rules look at the item of a pull request only in `review`.
  const state = item.id.startsWith(PULL_REQUEST_ITEM) ? 'review' : 'queued';
  const fixAttempts = item.fixAttempts - repairsOf(cycle, item.claim?.botId);
  saveItem(cycle, item, { state, fixAttempts, claim: null, requestId: null }, reason);
  cycle.skips.push({ itemId: item.id, reason });
  return { word: 'nothing-to-do', detail: `${item.id}: ${reason}` };
}

/** Why the ticket of a claimed item may not start any more, or null when it may or there is no ticket. */
async function ticketRefusal(cycle: Cycle, item: WorkItem): Promise<string | null> {
  const place = ticketOf(cycle, item);
  if (place === null) return null;
  const ticket = take(await place.tracker.getTicket(place.id));
  if (ticket === null || !ticket.isTriggered) return 'ticket-moved';
  return take(await place.tracker.startAllowed(ticket)) ? null : 'author-not-allowed';
}

/** Stop when a person has not approved the definition that the new base brought. */
function checkBotApproval(cycle: Cycle, botId: string): void {
  const { loaded, skilledTree } = cycle;
  const { paths, identity, profile } = loaded;
  const bytes = readFileSync(definitionPath(profile.clone, botId));
  const parsed = parseDefinition(bytes.toString('utf8'));
  const refused = checkApproval({
    stateRoot: paths.botsState, identity, checkoutRoot: profile.clone, skilledTree, botId,
    definitionDigest: digestOf(bytes), listedReferences: parsed.ok ? parsed.value.skillReferences : null,
  });
  if (refused === null) return;
  throw new CycleStop('approval-needed', `${refused.cause}: node "${FACTORY_CLI}" approve ${botId} --repo "${profile.clone}"`);
}

/**
 * The packet of an item: the one it has while the base does not hold it yet,
 * else the next free number. Two pull requests from one base would pick the
 * same number by themselves, so the numbers of all items count as taken.
 */
function packetOf(cycle: Cycle, item: WorkItem, baseCommit: string): Pick<WorkItem, 'packetNumber' | 'packetPath'> {
  const { packetNumber, packetPath } = item;
  // The repair of a design check belongs to the change of a person and gets no packet.
  if (item.id.startsWith(PULL_REQUEST_ITEM) || item.id.startsWith(PARITY_ITEM)) return { packetNumber, packetPath };
  const { specTrack } = cycle.loaded.profile;
  const listed = askGit(cycle, ['ls-tree', '-z', '--name-only', '--full-tree', baseCommit, '--', `${specTrack}/`]);
  if (!listed.ok) throw new CycleStop('packets-unreadable', listed.detail);
  const atBase = listed.value.split('\0');
  if (packetPath !== null && !atBase.includes(packetPath)) return { packetNumber, packetPath };

  const items = take(readItems(cycle.loaded.paths));
  const names = [...atBase.map((path) => path.slice(specTrack.length + 1)), ...items.map((other) => String(other.packetNumber ?? ''))];
  const highest = names.reduce((most, name) => Math.max(most, Number(/^\d+/.exec(name)?.[0] ?? 0)), 0);
  const number = String(highest + 1).padStart(3, '0');
  const chore = upkeepPacket(items, item.id, specTrack, number);
  if (chore !== null) return chore;
  if (item.id.startsWith(STANDARDS_ITEM)) {
    const earlier = items.filter((other) => other.id.startsWith(STANDARDS_ITEM) && other.packetPath !== null).at(-1);
    return earlier === undefined ? { packetNumber: number, packetPath: `${specTrack}/${number}-standards` }
      : { packetNumber: earlier.packetNumber, packetPath: earlier.packetPath };
  }
  // Named after the item, because the job file may hold no word of the ticket.
  return { packetNumber: number, packetPath: `${specTrack}/${number}-${item.id.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` };
}

/** Write the files a bot may read. All that a run before left there goes first. */
function writeBotJob(cycle: Cycle, item: WorkItem, start: StartProposal, baseCommit: string): void {
  const { paths, profile } = cycle.loaded;
  const { commands, limits, base, allowedPaths, protectedPaths } = profile;
  const job: BotJob = {
    version: 1,
    itemId: item.id,
    kind: item.kind,
    attempt: item.attempt,
    requestKey: start.requestKey,
    packetNumber: item.packetNumber,
    packetPath: item.packetPath,
    base,
    baseCommit,
    workCommit: start.workCommit ?? null,
    // The profile holds null for a command it does not have, and the job leaves it out.
    commands: Object.fromEntries(Object.entries(commands).filter(([, command]) => command !== null)) as BotJob['commands'],
    inputs: Object.keys(start.inputs),
    limits,
    allowedPaths,
    protectedPaths: protectedPathsOf(protectedPaths),
  };
  // Before any file is made, because it also refuses an input name that is a path.
  take(parseBotJob(job));
  rmSync(paths.jobInput, { recursive: true, force: true });
  mkdirSync(paths.jobInput, { recursive: true, mode: STATE_DIR_MODE });
  for (const [name, text] of Object.entries(start.inputs)) writeFileSync(join(paths.jobInput, name), text, { mode: STATE_FILE_MODE });
  writeStateFile(paths.currentJob, job);
}

/** Reset the clone to the newest base or to `commit`, and judge what now lies there. The caller makes sure that nothing holds it. */
async function resetClone(cycle: Cycle, commit?: string): Promise<string> {
  const { loaded, input, skilledTree, github, vault } = cycle;
  const ready = take(await prepareClone({
    loaded, env: input.env, hold: null, skilledTree, github, fetchUrl: input.fetchUrl, ...(commit === undefined ? {} : { commit }),
  }));
  // The lost work can lie outside of any item, so this is where a person learns of it.
  if (ready.notKept !== null) cycle.skips.push({ itemId: null, reason: `work-not-kept: ${ready.notKept}` });
  cycle.checkpoint('after-prepare');
  // The reset can bring another definition or another Codex config than the ones judged before.
  take(checkHost({ loaded, env: input.env, skilledTree, isCloneReady: true, vault, installer: input.installer }));
  return ready.commit;
}

/** Reset the clone for a run of a claimed item, once nothing else holds it and a person approved what the reset brought. */
async function readyClone(cycle: Cycle, item: WorkItem, botId: string, commit?: string): Promise<string> {
  const hold = holdReason(cycle.loaded, cycle.clock(), item.id);
  if (hold !== null) throw new CycleStop(hold.word, hold.detail);
  const head = await resetClone(cycle, commit);
  checkBotApproval(cycle, botId);
  return head;
}

/**
 * Leave a base commit that the host check refuses. The reset that brought it was the last one, so
 * without another the clone would never see the repaired base and each cycle would stop here.
 */
async function leaveRefusedBase(cycle: Cycle, refused: Hold): Promise<void> {
  const items = readItems(cycle.loaded.paths);
  const claimed = items.ok ? items.value.find((item) => item.state === 'working' && isLostClaim(cycle, item)) : undefined;
  if (holdReason(cycle.loaded, cycle.clock(), claimed?.id ?? null) !== null) throw new CycleStop(refused.word, refused.detail);
  cycle.step('prepare');
  await resetClone(cycle);
}

/** Bring a claimed item from its claim to a queued request, then run that. Repeated from the start after a kill. */
async function handOver(cycle: Cycle, claimed: WorkItem, proposed: StartProposal): Promise<CycleEnd> {
  const { loaded, clock } = cycle;
  const { paths, profile, identity } = loaded;
  cycle.step('prepare');
  const refusal = await ticketRefusal(cycle, claimed);
  if (refusal !== null) return giveBack(cycle, claimed, refusal);
  if (!await fetchHead(cycle, claimed)) return giveBack(cycle, claimed, 'person-pushed');

  const head = await readyClone(cycle, claimed, proposed.botId);
  const settled = await settleStart(cycle, claimed, proposed, head);
  if (settled.kind === 'end') return settled.end;
  const { start, commit } = settled;

  cycle.step('hand-over');
  const request = take(buildRequest({
    workflowId: start.botId, source: REQUEST_SOURCE, key: start.requestKey, prompt: start.prompt,
    target: { identity, path: profile.clone }, now: clock(),
    ...(start.workCommit === undefined ? {} : { workCommit: start.workCommit }),
  }));
  // Read again, because the preparation can add a line to the history of this item.
  const found = readItem(cycle, claimed.id);
  const packet = packetOf(cycle, found, commit);
  writeBotJob(cycle, { ...found, ...packet }, start, commit);
  const item = saveItem(cycle, found, { ...packet, requestId: request.id });
  countStart(cycle, item.id, request.id);
  cycle.checkpoint('after-handover');

  const sent = take(enqueueRequest(paths.botsState, request));
  // A kill inside the enqueue leaves the mark of a request that never landed.
  if (sent.status === 'duplicate' && !isQueued(cycle, request.id)) {
    forgetSeenMarker(queueFolders(paths.botsState, identity), request.workflowId, request.idempotencyKey);
    take(enqueueRequest(paths.botsState, request));
  }
  cycle.checkpoint('after-enqueue');
  return runRequest(cycle, item, request.id);
}

// ───────────────────────────────────────────────────────────────────
// 7. RUN AND OUTCOME
// ───────────────────────────────────────────────────────────────────

/** Remove the token files that no process holds, and stop while one is left, because the run could read it. */
function sweepTokens(cycle: Cycle): void {
  const { paths, identity } = cycle.loaded;
  sweepRunTokens(paths.botsState, identity, { now: cycle.clock() });
  const folder = join(identityStatePaths(paths.botsState, identity).base, RUN_TOKEN_FOLDER);
  const left = existsSync(folder) ? readdirSync(folder) : [];
  if (left.length > 0) throw new CycleStop('push-token-left', join(folder, left[0]));
}

/** Show on the ticket that its run starts. The run does not wait for it, because the ending writes the state again. */
async function tellWorking(cycle: Cycle, item: WorkItem): Promise<void> {
  const ticket = ticketOf(cycle, item);
  if (ticket === null) return;
  const moved = await ticket.tracker.setState(ticket.id, 'working');
  if (!moved.ok) cycle.skips.push({ itemId: item.id, reason: moved.reason });
}

/** The end of a refused run. One that was refused for its commit is named by that, because each later try meets the same commit. */
function refusedRun(runId: string | null, cause: string, detail: string | null): RunEnd {
  const [, word, about] = WORK_COMMIT_REFUSAL.exec(detail ?? '') ?? [];
  return { kind: 'run-failed', runId, reason: word ?? cause, ...(about === undefined ? {} : { detail: about }) };
}

function endOfOutcome(outcome: RunOutcome | null): RunEnd {
  switch (outcome?.kind) {
    case 'completed':
      return { kind: 'answer', runId: outcome.runId, answer: outcome.answer };
    case 'awaiting-decision':
      return { kind: 'question', runId: outcome.runId, questionId: outcome.itemId };
    case 'failed':
      return { kind: 'run-failed', runId: outcome.runId, reason: outcome.reason };
    case 'refused':
      return refusedRun(outcome.runId, outcome.cause, outcome.detail);
    case undefined:
      return { kind: 'run-failed', runId: null, reason: 'runner-threw' };
  }
}

/** The same end, read back from the record of a run whose drain can say nothing any more. */
function endOfRecord(cycle: Cycle, record: RunRecord): RunEnd {
  const { runId } = record.identity;
  const { reason, needsYouItemId, refusal } = record.exit;
  if (reason === AWAITING_DECISION && needsYouItemId !== null) return { kind: 'question', runId, questionId: needsYouItemId };
  if (refusal) return refusedRun(runId, refusal.cause, refusal.detail);
  if (record.exit.class !== null) return { kind: 'run-failed', runId, reason };
  return { kind: 'answer', runId, answer: readRunAnswer(cycle.loaded.paths.botsState, record, cycle.runEnv) };
}

/**
 * What a request in quarantine means.
 *
 * @returns The end of its run, or null when the provider was away for so long
 *   that the queue gave up, which says nothing about the work.
 */
function endInQuarantine(cycle: Cycle, requestId: string): RunEnd | null {
  const { paths, identity } = cycle.loaded;
  const last = recordsOf(cycle, requestId).at(-1);
  const end = last === undefined ? null : endOfRecord(cycle, last);
  if (end !== null && end.kind !== 'run-failed') return end;

  const read = readFactoryJson(reasonFile(queueFolders(paths.botsState, identity), `${requestId}.json`));
  const { reason, detail } = (read.ok ? read.value : {}) as { reason?: string; detail?: string | null };
  if (reason === WAIT_BOUND_REASON && detail?.startsWith(PROVIDER_UNAVAILABLE)) return null;
  // A request the feeder put away itself has the word of the run in its detail.
  if (reason === SETTLED_REASON) return { kind: 'run-failed', runId: end?.runId ?? null, reason: detail || 'quarantined' };
  return refusedRun(end?.runId ?? null, reason || 'quarantined', detail ?? null);
}

/**
 * Drain one request.
 *
 * @returns How its run ended, or null when the request still waits.
 */
async function drainRequest(cycle: Cycle, item: WorkItem, requestId: string): Promise<RunEnd | null> {
  const { loaded, input, skilledTree, runEnv, clock } = cycle;
  const { paths, identity, profile } = loaded;
  // A person can switch the bot off while the setup runs, and the queue would then put the request away.
  if (item.claim !== null) checkSwitches(cycle, item.claim.botId);
  sweepTokens(cycle);
  await tellWorking(cycle, item);
  cycle.step('run');
  const drained = await whileListing(cycle, drainQueue({
    checkoutRoot: profile.clone, skilledTree, env: runEnv, requestIds: [requestId], lanes: 1, clock,
    ...(input.runBot === undefined ? {} : { runBot: input.runBot }),
  }));
  const isClaimed = listClaimed(queueFolders(paths.botsState, identity)).includes(`${requestId}.json`);
  if (!drained.ok) throw new CycleStop(isClaimed ? 'claim-stuck' : drained.reason, isClaimed ? `${requestId}: ${drained.reason}` : drained.detail);

  const line = drained.value.lines.filter((entry) => entry.requestId === requestId && entry.outcome !== 'chain-step-lost').at(-1);
  switch (line?.outcome) {
    case 'ran':
      return endOfOutcome(line.run);
    case 'retry': {
      // This one never ran.
      if (line.reason === 'claim-orphaned') return null;
      const end: RunEnd = line.reason === null ? endOfOutcome(line.run) : { kind: 'run-failed', runId: line.runId, reason: line.reason };
      // The queue would start it again on the edits of the first try.
      settleRequest(cycle, requestId, SETTLED_REASON, end.kind === 'run-failed' ? end.reason : end.kind);
      return end;
    }
    case 'quarantined':
      return endInQuarantine(cycle, requestId);
    default:
      // The queue takes a claim back only from a process that is gone, so this one has to end first.
      if (line === undefined && isClaimed) throw new CycleStop('claim-stuck', requestId);
      return null;
  }
}

/** The job file of a working item. Every request is queued after it was written. */
function readBotJob(cycle: Cycle, item: WorkItem): BotJob {
  const { currentJob } = cycle.loaded.paths;
  const read = readFactoryJson(currentJob);
  const job = read.ok ? parseBotJob(read.value) : read;
  if (!job.ok) throw new CycleStop('bot-job-invalid', `${currentJob}: ${job.detail ?? job.reason}`);
  const { itemId, attempt } = job.value;
  if (itemId !== item.id || attempt !== item.attempt) throw new CycleStop('bot-job-invalid', `${currentJob} is of ${itemId} attempt ${attempt}`);
  return job.value;
}

/** Record a finished run: its question, its publish job or its ending, each on disk before the item leaves `working`. */
async function recordRun(cycle: Cycle, item: WorkItem, end: RunEnd): Promise<CycleEnd> {
  const { paths, profile } = cycle.loaded;
  cycle.step('record');
  let ran: WorkItem = { ...item, runId: end.runId ?? item.runId };
  if (end.kind === 'run-failed') return endRun(cycle, ran, { kind: end.kind, runId: end.runId, reason: end.reason }, end.detail);
  if (end.kind === 'question') {
    const digest = digestOfParked(cycle, item, end.runId);
    if (!digest.ok && digest.reason === 'tree-build-timeout') throw new CycleStop(digest.reason, digest.detail);
    const packet = readPacket(cycle, item);
    return endByEvent(cycle, {
      ...ran,
      questionId: end.questionId,
      // Without one the resume reads as changed, so files that cannot be told apart are never built on.
      parkedDigest: digest.ok ? digest.value : null,
      planDigest: packet === null ? null : planDigest(packet.spec, packet.plan),
    }, { kind: 'question' }, end.runId);
  }

  const { baseCommit } = readBotJob(cycle, item);
  // There is no tree left to make a commit from, and the clone in its place holds none of the work.
  if (item.parity !== undefined && parseResultLine(end.answer ?? '').word === 'done' && isTreeRemoved(cycle, end.runId)) {
    return endRun(cycle, ran, { kind: 'run-failed', runId: end.runId, reason: 'nothing-to-publish' });
  }
  const ending = await askRule(cycle, ran, { ...end, workFolder: keptTree(cycle, end.runId)?.workFolder ?? profile.clone, baseCommit });
  const { job, review } = ending;
  if (ending.reports !== undefined) {
    ran = saveItem(cycle, ran, { reports: ending.reports });
    cycle.checkpoint('after-reports');
    await fileReports(cycle, ending.reports);
  }
  if (job === undefined) {
    await endItem(cycle, ran, ending, end.runId);
    await sweepRounds(cycle, item.id);
    return { word: ending.word, detail: item.id };
  }
  // Without its tree the publisher would hold the clone against the head of the pull request and refuse it.
  if (job.mode === 'update' && !job.sourceCommit && isTreeRemoved(cycle, end.runId)) {
    return endByEvent(cycle, ran, { kind: 'job', jobResult: 'nothing-to-publish' }, end.runId);
  }
  take(parsePublishJob(job));
  if (review !== undefined) writeStateFile(reviewFile(paths, review.itemId, review.head), review);
  // The item names the run first, so a restart can tell the job of this attempt from an older one.
  saveItem(cycle, ran, ending.parity === undefined ? {} : { parity: ending.parity });
  return publishRun(cycle, job);
}

/** End the item of a run that left nothing, unless its rule publishes what an earlier run of the same check made. */
async function endRun(cycle: Cycle, item: WorkItem, event: Extract<RuleEvent, { kind: 'run-failed' }>, detail = ''): Promise<CycleEnd> {
  const ending = await askRule(cycle, item, event);
  if (ending.job !== undefined) {
    take(parsePublishJob(ending.job));
    saveItem(cycle, item, ending.parity === undefined ? {} : { parity: ending.parity });
    return publishRun(cycle, ending.job);
  }
  await endItem(cycle, item, { ...ending, reason: [detail, ending.reason].filter((line) => line !== '').join('\n') }, event.runId);
  await sweepRounds(cycle, item.id);
  return { word: ending.word, detail: item.id };
}

/** Publish the job of a run, whose item is stored already, and end that item. */
async function publishRun(cycle: Cycle, job: PublishJob): Promise<CycleEnd> {
  const file = jobFile(cycle.loaded.paths, job.id);
  // A job that is there already can hold what the publisher did.
  if (!existsSync(file)) writeStateFile(file, job);
  cycle.checkpoint('after-job');

  cycle.step('publish');
  const published = await publishOne(cycle, job.id);
  cycle.checkpoint('after-publish');
  if (published.isOpen || published.job === null) throw new CycleStop('unpublished-work', `${job.id}: ${cycle.publishWords.get(job.id) ?? 'job-invalid'}`);
  return endByJob(cycle, published.job);
}

/** An unknown state of a pull request may not end its item, so the next cycle asks again. */
function readPull<T>(result: Result<T>): T {
  if (!result.ok) throw new CycleStop('pull-requests-unknown', result.detail ?? result.reason);
  return result.value;
}

/** What became of the pull request that a job found closed, or null when there is none or it is open again. */
async function closedPullRequest(cycle: Cycle, item: WorkItem, job: PublishJob): Promise<'pull-request-merged' | 'pull-request-closed' | null> {
  const { github, loaded } = cycle;
  const number = job.pullRequest ?? item.pullRequest;
  let pull: PullRequest | null = null;
  if (number !== null) {
    pull = readPull(await github.pull(number));
  } else if (item.branch !== null) {
    const own = readPull(await github.pullsOfBranch(item.branch)).filter(({ headRepository }) => headRepository?.toLowerCase() === loaded.identity.toLowerCase());
    pull = own.sort((a, b) => b.number - a.number)[0] ?? null;
  }
  if (pull === null) return null;
  if (pull.merged) return 'pull-request-merged';
  return pull.state === 'closed' ? 'pull-request-closed' : null;
}

/** End the item of a decided job. Safe to repeat until the item left `working`. */
async function endByJob(cycle: Cycle, job: PublishJob): Promise<CycleEnd> {
  cycle.step('end');
  // First, so that a restart finds the item still working and makes it then.
  makePullRequestItem(cycle, job);
  // Read again, because the publisher wrote the branch, the head and the pull request.
  const item = readItem(cycle, job.itemId);
  const closed = job.result === PULL_REQUEST_CLOSED ? await closedPullRequest(cycle, item, job) : null;
  const event: RuleEvent = closed === null ? { kind: 'job', jobResult: job.result as PublishResult } : { kind: closed };
  const end = await endByEvent(cycle, item, event, job.runId, closed === null ? job.detail : undefined);
  if (job.mode === 'update') sweepTrees(cycle);
  await sweepRounds(cycle, item.id);
  return end;
}

/** Drain the request of a working item, record how it ended, publish and end the item. */
async function runRequest(cycle: Cycle, item: WorkItem, requestId: string): Promise<CycleEnd> {
  const end = await drainRequest(cycle, item, requestId);
  if (end === null) return { word: 'request-pending', detail: requestId };
  cycle.checkpoint('after-run');
  // Read again, because a listing during the run can have marked the item of a design check.
  return recordRun(cycle, readItem(cycle, item.id), end);
}

/** Queue a request again: one that waited for its provider for too long, with a new age, or a resume that got lost. */
function queueAgain(cycle: Cycle, item: WorkItem, requestId: string, isResume: boolean): void {
  const { loaded, clock } = cycle;
  if (isResume) {
    const question = questionOf(cycle, item);
    if (question === undefined) throw new CycleStop('questions-unreadable', item.questionId ?? item.id);
    queueResume(cycle, question);
    return;
  }
  const folders = queueFolders(loaded.paths.botsState, loaded.identity);
  const { deferrals: _deferrals, notBefore: _notBefore, waitCause: _waitCause, ...request } = take(readFactoryJson(join(folders.quarantine, `${requestId}.json`))) as QueuedRequest;
  forgetSeenMarker(folders, request.workflowId, request.idempotencyKey);
  take(enqueueRequest(loaded.paths.botsState, { ...request, attempts: 0, enqueuedAt: clock().toISOString() }));
}

/**
 * Go on with a working item by where its request lies. A copy in quarantine
 * counts last, because it stays there beside the one that was queued again.
 *
 * @returns How the cycle ends, or null when the item ended without a new run.
 */
async function recoverRequest(cycle: Cycle, item: WorkItem, requestId: string): Promise<CycleEnd | null> {
  const { loaded, clock } = cycle;
  const folders = queueFolders(loaded.paths.botsState, loaded.identity);
  const name = `${requestId}.json`;
  const botId = item.claim!.botId;
  const isResume = requestId === resumeIdOf(item);
  const last = recordsOf(cycle, requestId).at(-1);
  if (listClaimed(folders).includes(name)) {
    checkSwitches(cycle, botId);
    return runRequest(cycle, item, requestId);
  }
  // Before any record is read, because an earlier try of the resume can have left one that would end the item.
  if (isResume && isAnswerTakenBack(cycle, item)) {
    waitAgain(cycle, item, 'answer-taken-back');
    return null;
  }

  if (!listInbox(folders).includes(name)) {
    let end: RunEnd | null;
    if (!existsSync(join(folders.done, name)) && existsSync(join(folders.quarantine, name))) end = endInQuarantine(cycle, requestId);
    else if (last !== undefined) end = endOfRecord(cycle, last);
    // One that is in no folder never ran. Only a resume gets here like that.
    else end = isQueued(cycle, requestId) ? { kind: 'run-failed', runId: null, reason: 'run-record-missing' } : null;
    if (end !== null) {
      await recordRun(cycle, item, end);
      return null;
    }
    if (isResume && questionOf(cycle, item) === undefined) {
      waitAgain(cycle, item, 'question-missing');
      return null;
    }
    checkSwitches(cycle, botId);
    queueAgain(cycle, item, requestId, isResume);
  } else {
    const waiting = readFactoryJson(join(folders.inbox, name));
    const isRecovery = waiting.ok && (waiting.value as Partial<QueuedRequest> | null)?.recovery != null;
    const failed = last === undefined || last.exit.refusal ? null : last.exit.reason;
    // The process died between the drain and the settling, and a second start would build on the edits of the first.
    if (isRecovery || (failed !== null && !OUTAGES.has(failed))) {
      const reason = isRecovery ? 'claim-recovered' : failed as string;
      settleRequest(cycle, requestId, SETTLED_REASON, reason);
      await recordRun(cycle, item, { kind: 'run-failed', runId: last?.identity.runId ?? null, reason });
      return null;
    }
    checkSwitches(cycle, botId);
    if (notDueYet(folders, name, clock())) return { word: 'request-pending', detail: requestId };
  }

  if (isResume) return await isStillParked(cycle, item, requestId) ? runRequest(cycle, item, requestId) : null;
  // The request can have waited for hours, and a person can have pushed meanwhile.
  if (!await fetchHead(cycle, item)) {
    settleRequest(cycle, requestId, SETTLED_REASON, 'head-moved');
    return giveBack(cycle, item, 'person-pushed');
  }
  // At the commit of the job file, so that file, the packet number and the queued prompt still agree.
  const { baseCommit } = readBotJob(cycle, item);
  // The job of a design check names the branch of a person, whose files never become the clone's own.
  await readyClone(cycle, item, botId, item.parity === undefined ? baseCommit : undefined);
  // Read again, because the preparation can add a line to the history of this item.
  return runRequest(cycle, readItem(cycle, item.id), requestId);
}

// ───────────────────────────────────────────────────────────────────
// 8. DESIGN CHECKS
// ───────────────────────────────────────────────────────────────────

/** The trackers whose tasks can ask for a design check. None while the profile has no bot or no design for one. */
function designTrackers({ loaded: { profile }, trackers }: Cycle): ClickupTrackerAdapter[] {
  if (profile.design === undefined || !Object.values(profile.bots).some(({ rule }) => rule === 'parity')) return [];
  return trackers.filter((tracker, index): tracker is ClickupTrackerAdapter => profile.trackers[index]?.parity !== undefined && 'listTagged' in tracker);
}

const taskOf = (item: WorkItem): string => item.id.slice(PARITY_ITEM.length);

/** Where a person's requests for a design check wait, one file named after each task. It needs no lock, so it can be written during a run. */
export const checkRequestFolder = ({ root }: FactoryPaths): string => join(root, 'check-requests');

/** Name a problem in the heartbeat once, also when it comes back at every poll of a long run. */
function skipOnce(cycle: Cycle, itemId: string | null, reason: string): void {
  if (!cycle.skips.some((skip) => skip.itemId === itemId && skip.reason === reason)) cycle.skips.push({ itemId, reason });
}

/** Whether a check is between its first claim and its ending. */
const isUnderWay = ({ state, claim, parity }: WorkItem): boolean =>
  state === 'working' || (state === 'waiting' && claim !== null) || (state === 'queued' && parity?.startCommit != null);

/** Queue the next check of a task that arrived, or only note it when its creator may not start one. */
function queueCheck(cycle: Cycle, ticket: Ticket, known: WorkItem | undefined, isAllowed: boolean): void {
  const { title, url } = ticket;
  const item = known ?? newItem(`${PARITY_ITEM}${ticket.id}`, { kind: 'parity', source: 'clickup', title, url });
  // The pull request stays, because an earlier repair that is still open ends this check.
  const parity: ParityBlock = {
    check: (item.parity?.check ?? 0) + 1, entries: [], designVersions: {}, branch: null, startCommit: null, rounds: 0, best: null, seenAway: false, notBefore: null,
  };
  saveItem(cycle, item, { title, url, state: isAllowed ? 'queued' : 'failed', claim: null, parity }, isAllowed ? ARRIVED : NOT_ALLOWED);
  cycle.checkpoint('after-arrival');
}

/**
 * Make the next check of a task that asks for one.
 *
 * @returns Whether the task was heard. One that has to wait for its present check is due at a later list.
 */
async function arriveTask(cycle: Cycle, ticket: Ticket, tracker: ClickupTrackerAdapter, item: WorkItem | undefined): Promise<boolean> {
  if (item?.parity !== undefined) {
    if (isUnderWay(item) || item.lastEnding?.tracker === 'pending') return false;
    if (item.state === 'queued') {
      // Its check did not begin yet, so it looks at the newest code anyway.
      saveItem(cycle, item, { parity: { ...item.parity, seenAway: false } });
      return true;
    }
  }
  const allowed = await tracker.startAllowed(ticket);
  if (!allowed.ok) {
    skipOnce(cycle, `${PARITY_ITEM}${ticket.id}`, allowed.reason);
    return false;
  }
  // The next check forgets the runs of this one, so their trees go first.
  if (item !== undefined) await sweepRounds(cycle, item.id);
  queueCheck(cycle, ticket, item, allowed.value);
  return true;
}

/** Take up the checks that a person asked for. A request goes only after its check is stored, so a kill between the two loses none. */
async function takeCheckRequests(cycle: Cycle, tracker: ClickupTrackerAdapter): Promise<void> {
  const { paths } = cycle.loaded;
  const folder = checkRequestFolder(paths);
  for (const taskId of recordNames(folder)) {
    const id = `${PARITY_ITEM}${taskId}`;
    const ticket = await tracker.getTicket(taskId);
    if (!ticket.ok) {
      skipOnce(cycle, id, ticket.reason);
      continue;
    }
    if (ticket.value === null) skipOnce(cycle, id, 'task-gone');
    else if (!await arriveTask(cycle, ticket.value, tracker, take(readItems(paths)).find((known) => known.id === id))) continue;
    rmSync(join(folder, `${taskId}.json`), { force: true });
  }
}

/**
 * Store which tasks ask for a design check now. A task starts one when it is new or when a whole
 * list without it came before this one. A list that failed says nothing about any task.
 */
async function listArrivals(cycle: Cycle): Promise<void> {
  const found: Array<{ ticket: Ticket; tracker: ClickupTrackerAdapter }> = [];
  const trackers = designTrackers(cycle);
  if (trackers.length === 0) return;
  await takeCheckRequests(cycle, trackers[0]);
  for (const tracker of trackers) {
    const listed = await tracker.listTagged();
    if (!listed.ok) return skipOnce(cycle, null, listed.reason);
    found.push(...listed.value.map((ticket) => ({ ticket, tracker })));
  }

  const items = take(readItems(cycle.loaded.paths));
  const here = new Set(found.map(({ ticket }) => `${PARITY_ITEM}${ticket.id}`));
  for (const item of items) {
    if (item.parity !== undefined && !item.parity.seenAway && !here.has(item.id)) saveItem(cycle, item, { parity: { ...item.parity, seenAway: true } });
  }
  for (const { ticket, tracker } of found) {
    const id = `${PARITY_ITEM}${ticket.id}`;
    // The id names a file, and the tracker chose it.
    if (!isSafeSegment(id)) {
      skipOnce(cycle, null, 'item-id-unsafe');
      continue;
    }
    const item = items.find((known) => known.id === id);
    // One that has to wait keeps its mark.
    if (item?.parity === undefined || item.parity.seenAway) await arriveTask(cycle, ticket, tracker, item);
  }
}

/** Whether the present check of an item has a line in its history. */
function isNoted({ history }: WorkItem, reason: string): boolean {
  const reasons = history.map((entry) => entry.reason);
  const start = Math.max(reasons.lastIndexOf(ARRIVED), reasons.lastIndexOf(NOT_ALLOWED));
  return start !== -1 && reasons.includes(reason, start);
}

/** Why a check that is due now would still have to wait, or null when it can start. */
function waitWord(cycle: Cycle): string | null {
  const { loaded, clock, openPullRequests } = cycle;
  const hold = holdReason(loaded, clock());
  if (hold !== null) return hold.word;
  if (readStarts(cycle).length >= loaded.profile.limits.runsPerDay) return 'day-cap';
  return openPullRequests.ok && isAtPullRequestCap(cycle) ? 'pull-request-cap' : null;
}

/** Tell each task that arrived what becomes of it. One that could not be told is told at the next list. */
async function tellArrivals(cycle: Cycle, wait: () => string | null): Promise<void> {
  const [tracker] = designTrackers(cycle);
  if (tracker === undefined) return;
  for (const item of take(readItems(cycle.loaded.paths))) {
    const isAllowed = isNoted(item, ARRIVED);
    if (item.parity === undefined || (!isAllowed && !isNoted(item, NOT_ALLOWED)) || isNoted(item, ARRIVAL_TOLD)) continue;
    const word = isAllowed ? wait() : null;
    const line = isAllowed ? `Design parity: queued${word === null ? '' : `: ${word}`}` : 'Design parity: not started: creator not allowed';
    const text = buildTicketComment({ itemId: item.id, refId: parityRef(item.parity.check, 'arrival'), lines: [line], botText: '' }, knownSecrets(cycle));
    const told = text.ok ? await tracker.postComment(taskOf(item), text.value) : text;
    if (told.ok) saveItem(cycle, item, {}, ARRIVAL_TOLD);
    else skipOnce(cycle, item.id, told.reason);
  }
}

/** Go on listing the tagged tasks while a run is at work, because one can leave and come back within its hour. */
async function whileListing<T>(cycle: Cycle, work: Promise<T>): Promise<T> {
  if (designTrackers(cycle).length === 0) return work;
  const end = new AbortController();
  const listing = (async () => {
    for (;;) {
      try {
        await sleep(Math.max(1, cycle.loaded.profile.pollSeconds) * 1_000, undefined, { signal: end.signal });
      } catch {
        return;
      }
      try {
        await listArrivals(cycle);
        await tellArrivals(cycle, () => 'request-pending');
      } catch (error: unknown) {
        // The result of the run may not be lost over a list, and the next cycle meets the same fault.
        return skipOnce(cycle, null, error instanceof CycleStop ? error.word : 'arrivals-failed');
      }
    }
  })();
  try {
    return await work;
  } finally {
    end.abort();
    // A list on its way writes items, which the step after the run reads.
    await listing;
  }
}

/** The links to a Figma node in the text of a task, each node once. */
function designLinks(body: string): DesignLink[] {
  const links = new Map<string, DesignLink>();
  for (const [found] of body.matchAll(WEB_LINK)) {
    const link = found.replace(/[.,;:!?]+$/, '');
    const node = parseFigmaLink(link);
    if (node !== null) links.set(`${node.fileKey} ${node.nodeId}`, { link, node });
  }
  return [...links.values()];
}

function mapAt(cycle: Cycle, commit: string): Result<DesignMap> {
  const text = askGit(cycle, ['cat-file', 'blob', `${commit}:${DESIGN_MAP_FILE}`]);
  return text.ok ? parseDesignMap(text.value) : { ok: false, reason: 'unmapped', detail: `${DESIGN_MAP_FILE} is not on the branch` };
}

/** What the branch changed in the map, one line per field. */
function mapChangeLines(before: Result<DesignMap>, after: DesignMap): string[] {
  if (!before.ok && before.reason !== 'unmapped') return [`the map this branch started from does not read (${before.reason})`];
  return designMapChanges(before.ok ? before.value : null, after).flatMap(({ entry, change, fields }) => (change !== 'changed' ? [`${entry}: ${change}`]
    : fields.map(({ field, before: old, after: now }) => `${entry}: ${field} was ${old ?? 'not set'} and is ${now ?? 'not set'}`)));
}

/** The files of a commit that hold an attribute by which an approved component is found, or null when git cannot read them. */
function componentSources(cycle: Cycle, commit: string, map: DesignMap): Array<{ path: string; text: string }> | null {
  const names = new Set(map.entries.flatMap(({ root, code }) => (root === null || code === null ? [] : [...root.matchAll(/\[\s*([\w-]+)/g)].map(([, name]) => name))));
  if (names.size === 0) return [];
  const found = askGit(cycle, ['grep', '-l', '-z', '-I', '-F', ...[...names].flatMap((name) => ['-e', name]), commit]);
  // Git says nothing at all when no file holds one.
  if (!found.ok) return found.detail ? null : [];
  const sources = found.value.split('\0').filter((line) => line !== '').map((line) => {
    const path = line.slice(commit.length + 1);
    return { path, text: askGit(cycle, ['cat-file', 'blob', `${commit}:${path}`]) };
  });
  return sources.every(({ text }) => text.ok) ? sources.map(({ path, text }) => ({ path, text: text.ok ? text.value : '' })) : null;
}

/** Freeze the design of a check, or read it back. A time to wait for is stored, so no cycle before it asks Figma. */
async function freezeCheck(cycle: Cycle, item: WorkItem, name: string, targets: Parameters<typeof freezeDesign>[0]['targets']): Promise<Result<DesignSnapshot>> {
  const { input, loaded, vault, clock } = cycle;
  const [design, parity] = [loaded.profile.design!, item.parity!];
  // A person can change the map or the link while the pictures are awaited, and a frozen design holds only what it was asked for.
  const asked = JSON.stringify(targets.map((target) => [target.name, target.design, target.states.map(({ variant }) => variant)]));
  const key = createHash('sha256').update(asked).digest('hex').slice(0, 12);
  const frozen = await freezeDesign({
    folder: join(checkFolder(loaded.paths, item.id, parity.check), `${name}-${key}`), targets, fileKeys: design.fileKeys,
    token: secretOf(input, loaded, vault, design.tokenSecret), apiBase: input.figmaApiBase, now: clock,
  });
  if (frozen.ok) return frozen;
  if (frozen.reason === 'design-unavailable') {
    const notBefore = frozen.notBefore ?? new Date(clock().getTime() + DESIGN_RETRY_MS).toISOString();
    saveItem(cycle, item, { parity: { ...parity, notBefore } });
  }
  return { ok: false, reason: frozen.reason, detail: frozen.detail };
}

/** Keep what a person needs to add the missing line of the map. */
async function keepUnmapped(cycle: Cycle, item: WorkItem, { link, node }: DesignLink): Promise<Result<never>> {
  const frozen = await freezeCheck(cycle, item, 'unmapped-design', [{ name: link, design: node, states: [{ variant: null }] }]);
  if (!frozen.ok) return frozen;
  const [picture] = frozen.value.pictures;
  if (picture !== undefined) {
    const { name, type } = picture.node;
    writeEvidence(checkFolder(cycle.loaded.paths, item.id, item.parity!.check), 'unmapped', {
      name, link, variants: type === 'COMPONENT_SET' ? variantNames(picture.node) : null, picture: picture.path,
    });
  }
  return { ok: false, reason: 'unmapped', detail: link };
}

/** Pass a result on, or stop the cycle over settings that nobody approved, which says nothing about the check. */
function approvedOrStop<T>(result: Result<T>): Result<T> {
  if (!result.ok && APPROVAL_PROBLEMS.has(result.reason)) throw new CycleStop(result.reason, result.detail);
  return result;
}

/** Picture and compare one commit of a check in the folder of its round. */
async function measureCheck(cycle: Cycle, item: WorkItem, round: number, more: Pick<Parameters<typeof measureDesign>[0], 'commit' | 'packages' | 'map' | 'files' | 'names' | 'reportOnlyNames'>) {
  const { loaded, input } = cycle;
  const folder = join(checkFolder(loaded.paths, item.id, item.parity!.check), `capture-${round}`);
  return approvedOrStop(await measureDesign({ place: { loaded, env: input.env }, folder, capture: input.capture, ...more }));
}

/** Say what a check holds against its measurements, before any of it is judged. */
function factsOf(cycle: Cycle, branch: BranchState, design: DesignSnapshot, more: { map: DesignMap; asked: string[]; own: string[]; unmapped: string[]; changes: ReturnType<typeof componentChanges> }): CheckFacts {
  const { map, own, unmapped, changes } = more;
  const { files, pictures } = design;
  const entries = map.entries.filter(({ name }) => own.includes(name));
  const sources = componentSources(cycle, branch.commit, map);
  return {
    title: more.asked.join(', '),
    designVersion: [...new Set(files.map(({ lastModified }) => lastModified.slice(0, 10)))].join(', '),
    entriesTotal: map.entries.length,
    notChecked: [
      ...unmapped.map((link) => `${link}: no line in the map`),
      ...entries.flatMap((entry) => uncheckedVariants(entry, variantNames(designNode(files, entry, null))).map((variant) => `${entry.name} (${variant}): no line in the map`)),
      ...(sources === null ? ['files that can pass as a component: git could not search the branch'] : []),
    ],
    mapChanges: mapChangeLines(mapAt(cycle, branch.mergeBase), map),
    accepted: entries.flatMap(({ accepted }) => accepted),
    branchFiles: branch.changes,
    designs: pictures.filter(({ entry }) => own.includes(entry)).map(({ entry, variant, path, node }) => {
      const frame = readDesignFrame(node, {});
      const box = frame.ok ? frame.value.layers[0]?.box : undefined;
      return { entry, state: variant, picture: path, origin: { x: box?.x ?? 0, y: box?.y ?? 0 } };
    }),
    components: { ...changes, rootWriters: rootWriters(map, sources ?? []) },
  };
}

/**
 * Find the code of a claimed check, freeze its design and measure the commit it starts from.
 *
 * @returns The item with its start commit, or the word its check ends with. A failure of the
 *   host stops the cycle instead, and the next one prepares the check again.
 */
async function prepareCheck(cycle: Cycle, item: WorkItem): Promise<Result<WorkItem>> {
  const { loaded, input, github } = cycle;
  const { profile, paths } = loaded;
  const [tracker] = designTrackers(cycle);
  if (tracker === undefined || item.parity === undefined) throw new CycleStop('tracker-unknown', item.id);
  const refuseOrStop = (failure: { reason: string; detail?: string }, endings: ReadonlySet<string>): Result<never> => {
    if (!endings.has(failure.reason)) throw new CycleStop(failure.reason, failure.detail);
    return { ok: false, ...failure };
  };

  const ticket = take(await tracker.getTicket(taskOf(item)));
  if (ticket === null) return { ok: false, reason: 'task-gone' };
  const links = designLinks(ticket.body);
  if (links.length === 0) return { ok: false, reason: 'no-design-link' };
  const pull = await github.pullOfTask({ taskId: ticket.id, customId: null });
  if (!pull.ok) return refuseOrStop(pull, BRANCH_PROBLEMS);
  const at = { loaded, env: input.env };
  const branch = await readBranch({ ...at, github, fetchUrl: input.fetchUrl, number: pull.value.number });
  if (!branch.ok) return refuseOrStop(branch, BRANCH_PROBLEMS);
  const { commit, mergeBase, changes } = branch.value;

  const map = mapAt(cycle, commit);
  if (!map.ok) return map.reason === 'unmapped' ? keepUnmapped(cycle, item, links[0]) : map;
  const { entries } = map.value;
  const namesOf = ({ node }: DesignLink): string[] =>
    entries.filter(({ design }) => design.fileKey === node.fileKey && design.nodeId === node.nodeId).map(({ name }) => name);
  const asked = [...new Set(links.flatMap(namesOf))];
  if (asked.length === 0) return keepUnmapped(cycle, item, links[0]);
  const packages = await installPackages(at, mergeBase);
  if (!packages.ok) return refuseOrStop(packages, PACKAGE_PROBLEMS);

  // Every entry, because only then it is known which ones show a component the branch changes.
  const design = await freezeCheck(cycle, item, 'design', entries);
  if (!design.ok) return design;
  cycle.checkpoint('after-snapshot');
  const { files } = design.value;
  const components = componentChanges(map.value, files, changes);
  const own = [...new Set([...asked, ...components.changed.flatMap((change) => [...change.entries, ...change.shownOn])])];
  const others = entries.map(({ name }) => name).filter((name) => !own.includes(name)).slice(0, profile.limits.parityEntries ?? PARITY_ENTRIES);
  const measured = await measureCheck(cycle, item, 0, {
    // The page tells of the others only whether they changed, so what takes long is left out for them.
    commit, packages: packages.value, map: map.value, files, names: [...own, ...others], reportOnlyNames: own,
  });
  if (!measured.ok) return measured;
  cycle.checkpoint('after-capture');

  const folder = checkFolder(paths, item.id, item.parity.check);
  const unmapped = links.filter((link) => namesOf(link).length === 0).map(({ link }) => link);
  writeEvidence(folder, 'facts', factsOf(cycle, branch.value, design.value, { map: map.value, asked, own, unmapped, changes: components }));
  // Last, because it is the sign that the preparation is complete.
  writeEvidence(folder, 'measured-0', measured.value);
  return {
    ok: true,
    value: saveItem(cycle, item, {
      // In one write, so a restart asks the rule for a check that has its code.
      claim: { botId: item.claim!.botId, workCommit: commit },
      parity: {
        ...item.parity, entries: own, designVersions: Object.fromEntries(files.map(({ fileKey, version }) => [fileKey, version])),
        branch: pull.value.headRef, startCommit: commit, notBefore: null,
      },
    }),
  };
}

/**
 * Measure the commit of a round as the start commit was measured: the same design, map, packages and entries.
 *
 * @returns The measurement, or a refusal that the rule counts, also of a step before the capture, because
 *   one that never goes well would else hold the clone for good.
 */
async function measureRound(cycle: Cycle, item: WorkItem, commit: string, round: number): Promise<Result<Measurement>> {
  cycle.checkpoint('after-round-commit');
  const { loaded, input } = cycle;
  const { check, startCommit, entries } = item.parity!;
  const start = take(readFactoryJson(join(checkFolder(loaded.paths, item.id, check), 'measured-0.json'))) as Measurement;
  const map = mapAt(cycle, startCommit!);
  if (!map.ok) return map;
  const mergeBase = askGit(cycle, ['merge-base', `refs/remotes/origin/${loaded.profile.base}`, startCommit!]);
  if (!mergeBase.ok) return mergeBase;
  const packages = approvedOrStop(await installPackages({ loaded, env: input.env }, mergeBase.value.trim()));
  if (!packages.ok) return packages;
  const design = await freezeCheck(cycle, item, 'design', map.value.entries);
  if (!design.ok) return design;
  const names = [...new Set(start.entries.map(({ entry }) => entry))];
  const measured = await measureCheck(cycle, item, round, { commit, packages: packages.value, map: map.value, files: design.value.files, names, reportOnlyNames: entries });
  cycle.checkpoint('after-capture');
  return measured;
}

/** Prepare a check that has not found its code yet, and ask its rule again. Gives the end of the cycle when no bot has to run. */
async function startCheck(cycle: Cycle, claimed: WorkItem): Promise<StartProposal | CycleEnd> {
  cycle.step('measure');
  const prepared = await prepareCheck(cycle, claimed);
  if (!prepared.ok) {
    const { reason, detail = '' } = prepared;
    // Read again, because a wait for the design is stored with the item.
    await endItem(cycle, readItem(cycle, claimed.id), endingBeforeRun(reason, detail), null);
    return { word: reason, detail: claimed.id };
  }
  const item = prepared.value;
  const items = take(readItems(cycle.loaded.paths)).map((entry) => (entry.id === item.id ? beforeClaim(cycle, item) : entry));
  const [proposal] = (await parityRule(cycle).propose(ruleContext(cycle, items))).filter(({ itemId }) => itemId === item.id);
  if (proposal?.kind === 'end') {
    await endItem(cycle, item, proposal.ending, null);
    return { word: proposal.ending.word, detail: item.id };
  }
  if (proposal?.kind !== 'start' || proposal.workCommit === undefined) {
    throw new CycleStop(proposal?.kind === 'skip' ? proposal.reason : 'evidence-missing', item.id);
  }
  return proposal;
}

/** The rule of the design checks. A refusal of it says nothing about the work, so the same step is asked for again in the next cycle. */
function parityRule(cycle: Cycle): CycleRule {
  return {
    kind: 'parity',
    propose: (context) => proposeParity({ ...context, ...parityPlace(cycle, null) }),
    onResult: async (context, result) => take(await onParityResult({ ...context, ...parityPlace(cycle, result.item) }, result)),
  };
}

/** Remove the trees of the ended rounds of a design check. One that stays holds nothing up, so the heartbeat only names it. */
async function sweepRounds(cycle: Cycle, itemId: string): Promise<void> {
  const item = readItem(cycle, itemId);
  if (item.parity?.startCommit == null) return;
  const freed = await sweepRoundTrees(parityContext(cycle, item), item);
  const problems = freed.ok ? freed.value : [`${freed.reason}: ${freed.detail ?? ''}`];
  for (const problem of problems) skipOnce(cycle, item.id, `tree-not-removed: ${problem}`);
}

/** Remove the trees that a cycle left when it died between the end of a round and its sweep. */
async function sweepEndedRounds(cycle: Cycle): Promise<void> {
  const { paths } = cycle.loaded;
  if (!existsSync(paths.trees) || readdirSync(paths.trees).length === 0) return;
  for (const { id, state, parity } of take(readItems(paths))) {
    if (parity !== undefined && state !== 'working') await sweepRounds(cycle, id);
  }
}

/** What CI says about the pull request of a repair. A state nobody can read yet is `pending`. */
async function ciOf(cycle: Cycle, { state, headCommit }: WorkItem): Promise<'pending' | 'passed' | 'failed'> {
  if (state !== 'review' || headCommit === null) return 'pending';
  const checks = await cycle.github.commitChecks(headCommit);
  if (!checks.ok) return 'pending';
  const ends = [...checks.value.runs.map(({ conclusion }) => conclusion), ...checks.value.statuses.map((status) => (status.state === 'pending' ? null : status.state))];
  if (ends.some((end) => end !== null && FAILED_CHECKS.has(end))) return 'failed';
  return ends.length === 0 || ends.includes(null) ? 'pending' : 'passed';
}

/** Send the page of a check and its closing comment. Gives `CI_TOLD` when they say that CI failed. */
async function tellCheck(cycle: Cycle, item: WorkItem): Promise<Result<string | null>> {
  const [tracker] = designTrackers(cycle);
  if (tracker === undefined) return { ok: false, reason: 'tracker-unknown' };
  const ci = await ciOf(cycle, item);
  const pass = (result: Result<null>, point: Checkpoint): Result<null> => {
    if (result.ok) cycle.checkpoint(point);
    return result;
  };
  const told = await tellParityEnding(parityContext(cycle, item), item, {
    attachFile: async (id, file) => pass(await tracker.attachFile(id, file), 'after-upload'),
    postComment: async (id, text) => pass(await tracker.postComment(id, text), 'after-comment'),
  }, ci);
  return told.ok ? { ok: true, value: ci === 'failed' ? CI_TOLD : null } : told;
}

/** Tell a task once that CI failed on its open repair, after its page went out with another word. */
async function followCheckCi(cycle: Cycle): Promise<void> {
  const [tracker] = designTrackers(cycle);
  if (tracker === undefined) return;
  for (const item of take(readItems(cycle.loaded.paths))) {
    if (item.parity === undefined || item.state !== 'review' || item.lastEnding?.tracker !== 'written' || isNoted(item, CI_TOLD)) continue;
    if (await ciOf(cycle, item) !== 'failed') continue;
    const told = await tellParityCi(parityContext(cycle, item), item, tracker);
    if (told.ok) saveItem(cycle, item, {}, CI_TOLD);
    else skipOnce(cycle, item.id, told.reason);
  }
}

// ───────────────────────────────────────────────────────────────────
// 9. CHECKS OF THE CODING RULES
// ───────────────────────────────────────────────────────────────────

/** Whether a person can approve a change to the coding rules in this repository. */
const areRulesOwn = ({ profile: { bots, clone } }: LoadedProfile): boolean =>
  Object.values(bots).some(({ ruleChanges }) => hasOwnRules({ repository: clone, ruleChanges: ruleChanges === true }));

const commitPlace = ({ loaded, input: { env } }: Cycle, commit: string) => ({ repository: loaded.profile.clone, env: gitEnv({ loaded, env }), commit });

function readStandards({ loaded: { paths } }: Cycle): Result<StandardsState> {
  const read = readFactoryJson(paths.standards);
  if (!read.ok && read.reason === 'missing') return { ok: true, value: { version: 1, rules: {} } };
  return read.ok ? parseStandardsState(read.value) : { ok: false, reason: 'standards-invalid', detail: paths.standards };
}

const storedCheckFile = ({ loaded: { paths } }: Cycle, itemId: string): string => join(paths.evidence, itemId, 'check.json');

/** Choose the rule file of the day at a commit. The item itself never counts as the check that was made today. */
function chooseCheck(cycle: Cycle, items: readonly WorkItem[], commit: string, today: string): ReturnType<typeof chooseStandardsCheck> {
  const { loaded: { profile, paths }, openPullRequests: open } = cycle;
  return chooseStandardsCheck({
    ...commitPlace(cycle, commit), scratchRoot: paths.root, ruleChanges: Object.values(profile.bots).some(({ ruleChanges }) => ruleChanges === true),
    today, items, openPullRequests: open.ok ? { ok: true, value: open.value.map(({ number }) => number) } : open, state: take(readStandards(cycle)),
  });
}

function startOfStandards(botId: string, check: StandardsCheck, items: readonly WorkItem[]): StartProposal {
  const { itemId, input } = check;
  return {
    kind: 'start', itemId, botId,
    requestKey: `${itemId}:${(items.find(({ id }) => id === itemId)?.attempt ?? 0) + 1}`,
    // The bot reads its rule file from the input, and a request needs a text.
    prompt: `Rule file: ${input.ruleFile}`,
    inputs: { [RULE_INPUT]: `${JSON.stringify(input, null, 2)}\n` },
    item: { kind: 'standards', source: 'standards', title: `Coding rules: ${input.mode}`, url: null },
  };
}

/** The newest commit of the base branch that the clone knows. */
function baseHead(cycle: Cycle): string | null {
  const head = askGit(cycle, ['rev-parse', '--verify', '--end-of-options', `refs/remotes/origin/${cycle.loaded.profile.base}^{commit}`]);
  return head.ok ? head.value.trim() : null;
}

/** Choose again at the commit the run starts from, because the reset can have brought a newer one, and keep that choice for the end. */
function settleStandards(cycle: Cycle, claimed: WorkItem, commit: string): StartProposal | string {
  const items = take(readItems(cycle.loaded.paths)).map((entry) => (entry.id === claimed.id ? beforeClaim(cycle, claimed) : entry));
  const choice = chooseCheck(cycle, items, commit, dayOf(cycle));
  if (choice.kind === 'skip') return choice.reason;
  const { check } = choice;
  const before = take(readStandards(cycle)).rules[check.input.ruleFile] ?? null;
  writeStateFile(storedCheckFile(cycle, claimed.id), { check, before } satisfies StoredCheck);
  return startOfStandards(claimed.claim!.botId, check, items);
}

/** Record how the check of a rule file ended. A repeated call writes the same, because it goes from the entry before the check. */
function recordCheck(cycle: Cycle, itemId: string, outcome: Parameters<typeof recordStandardsCheck>[2] | { word: string }): void {
  const read = readFactoryJson(storedCheckFile(cycle, itemId));
  // A run that was refused before its check was chosen changed nothing.
  if (!read.ok && read.reason === 'missing') return;
  const { check, before } = take(read) as StoredCheck;
  const { ruleFile } = check.input;
  const { [ruleFile]: present, ...others } = take(readStandards(cycle)).rules;
  const start: StandardsState = { version: 1, rules: before === null ? others : { ...others, [ruleFile]: before } };
  const next = recordStandardsCheck(start, check, 'isUsable' in outcome ? outcome : { ...outcome, isUsable: false, pending: [] });
  // What a refused repair left behind stays on the list, beside the issues that wait for a place.
  if (!('isUsable' in outcome) && present !== undefined) next.rules[ruleFile] = { ...next.rules[ruleFile], pending: present.pending };
  writeStateFile(cycle.loaded.paths.standards, next);
}

/** What a run on a rule file means. Its findings are recorded and divided into issues once, also when this step is repeated. */
async function endStandards(cycle: Cycle, context: RuleContext, result: RuleResult): Promise<CycleEnding> {
  const { item } = result;
  const ending = upkeepRule.onResult(context, result);
  if (result.kind === 'run-failed' || (result.kind === 'job' && result.jobResult !== 'published')) recordCheck(cycle, item.id, { word: ending.word });
  if (result.kind !== 'answer') return ending;
  const answer = result.answer ?? '';
  if (!USABLE_WORDS.has(parseResultLine(answer).word)) {
    recordCheck(cycle, item.id, { word: ending.word });
    return ending;
  }

  const { check } = take(readFactoryJson(storedCheckFile(cycle, item.id))) as StoredCheck;
  const place = commitPlace(cycle, check.commit);
  const parsed = parseStandardsAnswer(answer, { ...place, ruleFile: check.input.ruleFile, governed: check.governed });
  if (!parsed.ok) {
    if (parsed.reason !== 'finding-invalid') throw new CycleStop(parsed.reason, parsed.detail);
    // The repair rests on the same judgement, so none of it is published.
    recordCheck(cycle, item.id, { word: parsed.reason });
    return { state: 'failed', word: parsed.reason, reason: parsed.detail ?? '' };
  }
  const { findings } = parsed.value;
  const left = findings.filter(({ verdict, fixed }) => verdict === 'code-drift' && fixed !== true).map(({ title }) => `- ${title}`);
  const decided: CycleEnding = ending.job === undefined || left.length === 0 ? ending
    : { ...ending, job: { ...ending.job, text: [ending.job.text, '', 'Not fixed:', ...left].join('\n') } };
  if (item.reports !== undefined) return { ...decided, reports: item.reports };

  const { reports, pending } = take(chooseReports({
    ...place, issues: await cycle.github.listOwnIssues(), protectedPaths: cycle.loaded.profile.protectedPaths, findings, earlier: check.input.pending,
  }));
  recordCheck(cycle, item.id, { word: ending.word, isUsable: true, pending });
  return { ...decided, reports };
}

/** The rule of the coding rules. It comes last, and it starts at most one check a day. */
function standardsRule(cycle: Cycle): CycleRule {
  return {
    kind: 'standards',
    propose: async ({ profile, items, today }) => {
      const botId = Object.entries(profile.bots).find(([, { rule }]) => rule === 'standards')?.[0];
      if (botId === undefined) return [];
      const skip = (reason: string): ParityProposal => ({ kind: 'skip', itemId: null, reason });
      const state = readStandards(cycle);
      if (!state.ok) return [skip(state.reason)];
      const commit = baseHead(cycle);
      if (commit === null) return [skip('registry-unreadable')];
      const choice = chooseCheck(cycle, items, commit, today);
      const passed = choice.skipped.map(({ ruleFile, reason }) => skip(`${reason}: ${ruleFile}`));
      return [...passed, choice.kind === 'skip' ? skip(choice.reason) : startOfStandards(botId, choice.check, items)];
    },
    onResult: (context, result) => endStandards(cycle, context, result),
  };
}

/** File one issue on a rule, unless the App filed that rule before. Without the list nothing is filed. */
async function fileReport(cycle: Cycle, report: StandardsReport): Promise<Result<null>> {
  const { loaded, github } = cycle;
  const { profile } = loaded;
  const triggerLabel = profile.trackers.find(({ kind }) => kind === 'github')?.triggerState ?? null;
  const issue = buildRuleIssue({ report, repository: profile.repository, isOwnRules: areRulesOwn(loaded), triggerLabel }, knownSecrets(cycle));
  if (!issue.ok) return issue;
  const { title, body, key } = issue.value;
  const own = await github.listOwnIssues();
  if (!own.ok) return own;
  if (own.value.some((one) => ruleKeyIn(one.body) === key)) return { ok: true, value: null };
  const made = await github.createIssue({ title, body });
  if (!made.ok) return made;
  cycle.checkpoint('after-issue');
  return { ok: true, value: null };
}

/** File the issues of an item before it leaves `working`. One that fails keeps it there, so the next cycle files the rest. */
async function fileReports(cycle: Cycle, reports: readonly StandardsReport[]): Promise<void> {
  cycle.step('issues');
  for (const report of reports) {
    const filed = await fileReport(cycle, report);
    if (filed.ok) continue;
    if (!UNFILABLE.has(filed.reason)) throw new CycleStop(filed.reason, filed.detail);
    cycle.skips.push({ itemId: null, reason: `issue-not-filed: ${filed.reason}: ${report.finding.ruleFile}` });
  }
}

/** File the issues that found no place before, as soon as an open one was closed. No bot runs for it. */
async function fileHeldBack(cycle: Cycle): Promise<void> {
  const { loaded: { profile, paths }, github } = cycle;
  if (!Object.values(profile.bots).some(({ rule }) => rule === 'standards')) return;
  // A check that is not over yet files its own first.
  if (take(readItems(paths)).some(({ id, claim }) => id.startsWith(STANDARDS_ITEM) && claim !== null)) return;
  const { protectedPaths } = profile;
  const read = readStandards(cycle);
  if (!read.ok) return skipOnce(cycle, null, read.reason);
  const isWaiting = Object.values(read.value.rules).some(({ commit, pending }) => commit !== null && pending.some((finding) => needsIssue(finding, protectedPaths)));
  const commit = isWaiting ? baseHead(cycle) : null;
  if (commit === null) return;

  const chosen = chooseHeldBack({ ...commitPlace(cycle, commit), issues: await github.listOwnIssues(), protectedPaths, state: read.value });
  if (!chosen.ok) return skipOnce(cycle, null, chosen.reason);
  let { state } = chosen.value;
  for (const report of chosen.value.reports) {
    const filed = await fileReport(cycle, report);
    if (filed.ok) continue;
    cycle.skips.push({ itemId: null, reason: `issue-not-filed: ${filed.reason}: ${report.finding.ruleFile}` });
    if (!UNFILABLE.has(filed.reason)) break;
    // It would take a place forever.
    state = withoutHeldBack(state, new Set([ruleIssueKey(report.finding.ruleFile, report.finding.ruleText)]), protectedPaths);
  }
  if (JSON.stringify(state) !== JSON.stringify(read.value)) writeStateFile(paths.standards, state);
}

/** Complete a start once its item is claimed and the clone is reset, or say how the cycle ends without a run. */
async function settleStart(
  cycle: Cycle, claimed: WorkItem, start: StartProposal, head: string,
): Promise<{ kind: 'start'; start: StartProposal; commit: string } | { kind: 'end'; end: CycleEnd }> {
  if (claimed.parity !== undefined) {
    const next = start.workCommit === undefined ? await startCheck(cycle, readItem(cycle, claimed.id)) : start;
    if ('word' in next) return { kind: 'end', end: next };
    // What a round changes counts from the commit of the person, whichever commit it starts at.
    return { kind: 'start', start: next, commit: readItem(cycle, claimed.id).parity!.startCommit! };
  }
  if (claimed.id.startsWith(STANDARDS_ITEM)) {
    const next = settleStandards(cycle, claimed, head);
    return typeof next === 'string' ? { kind: 'end', end: giveBack(cycle, claimed, next) } : { kind: 'start', start: next, commit: head };
  }
  return { kind: 'start', start, commit: head };
}

// ───────────────────────────────────────────────────────────────────
// 10. THE CYCLE
// ───────────────────────────────────────────────────────────────────

function isInsideAiSession(input: FeederInput): boolean {
  const ancestors = input.ancestors ?? readAncestorCmdlines();
  return EXECUTOR_KINDS.some((kind) => detectFromRuntimeEnv(kind, input.env) || detectFromAncestry(kind, ancestors));
}

function secretOf(input: FeederInput, loaded: LoadedProfile, vault: PublishVault, name: string): string {
  const secret = vault.read(loaded.paths.botsState, loaded.identity, name, { env: input.env });
  if (!secret.ok) throw new CycleStop(secret.reason, secret.detail ?? name);
  return secret.value;
}

function makeTrackers(input: FeederInput, loaded: LoadedProfile, vault: PublishVault, client: GithubClient): TrackerAdapter[] {
  return loaded.profile.trackers.map((tracker, index) => {
    const at = `trackers[${index}]`;
    if (tracker.kind === 'github') return take(createGithubTracker({ tracker, at, repository: loaded.identity, client, isOwnRules: areRulesOwn(loaded) }));
    if (tracker.tokenSecret === null) throw new CycleStop('field-invalid', `${at}.tokenSecret`);
    return createClickupTracker({ tracker, token: secretOf(input, loaded, vault, tracker.tokenSecret), apiBase: input.clickupApiBase });
  });
}

/** Finish old work in the order that frees the clone, then start at most one run. */
async function walk(cycle: Cycle): Promise<CycleEnd> {
  const { loaded, clock, step } = cycle;
  // Before anything can hold the cycle, or a task that left and came back meanwhile would never be seen.
  step('arrivals');
  await listArrivals(cycle);
  step('publish');
  await finishJobs(cycle);
  // One read for the rules, the cap and the follow-up. Only a recovery that ends an item reads it again.
  await readPullRequests(cycle);
  sweepTrees(cycle);
  await tellArrivals(cycle, () => waitWord(cycle));
  step('finish');
  const finished = await finishWorking(cycle);
  if (finished !== null) return finished;
  step('questions');
  const resumed = await judgeQuestions(cycle);
  if (resumed !== null) return resumed;
  step('tracker');
  for (const item of take(readItems(loaded.paths))) await tellEnding(cycle, item);
  await sweepEndedRounds(cycle);
  step('pull-requests');
  await followPullRequests(cycle);
  await followCheckCi(cycle);
  step('issues');
  await fileHeldBack(cycle);

  step('hold');
  const hold = holdReason(loaded, clock());
  if (hold !== null) {
    const said = hold.word === 'unpublished-work' ? cycle.publishWords.get(hold.detail) : undefined;
    throw new CycleStop(hold.word, said === undefined ? hold.detail : `${hold.detail}: ${said}`);
  }
  step('caps');
  if (readStarts(cycle).length >= loaded.profile.limits.runsPerDay) return { word: 'day-cap', detail: `${loaded.profile.limits.runsPerDay} runs on ${dayOf(cycle)}` };
  const isCapped = isAtPullRequestCap(cycle);
  await checkCi(cycle);
  step('propose');
  const start = await pickStart(cycle, isCapped);
  step('claim');
  const item = claimItem(cycle, start);
  cycle.checkpoint('after-claim');
  return handOver(cycle, item, start);
}

/** Write the heartbeat now and every half minute. */
function startBeat(paths: FactoryPaths, clock: () => Date): { step: (name: string) => void; skips: (skips: Skip[]) => void; stop: () => void } {
  const before = readFactoryJson(paths.heartbeat);
  const last = before.ok ? (before.value as Partial<Heartbeat> | null) : null;
  const beat: Heartbeat = { version: 1, time: '', cycle: (Number.isSafeInteger(last?.cycle) ? (last?.cycle as number) : 0) + 1, step: 'start', skips: last?.skips ?? [] };
  const write = (): void => writeStateFile(paths.heartbeat, { ...beat, time: clock().toISOString() });
  write();
  const timer = setInterval(write, BEAT_MS);
  return {
    step: (name) => {
      beat.step = name;
      write();
    },
    skips: (skips) => { beat.skips = skips; },
    stop: () => clearInterval(timer),
  };
}

async function runLocked(input: FeederInput, loaded: LoadedProfile): Promise<CycleEnd> {
  const { paths, profile, identity } = loaded;
  const clock = input.clock ?? (() => new Date());
  const beat = startBeat(paths, clock);
  const skips: Skip[] = [];
  try {
    beat.step('host');
    const vault = input.vault ?? HOST_VAULT;
    // Its own tree and not the one the clone's config names, because a bot can write that file.
    const skilledTree = input.skilledTree ?? DEFAULT_SKILLED_TREE;
    // The start command of a read-only Claude bot names this folder, so it is there before that is judged.
    mkdirSync(paths.job, { recursive: true, mode: STATE_DIR_MODE });
    const host = checkHost({ loaded, env: input.env, skilledTree, vault, installer: input.installer });
    if (!host.ok && !BASE_REFUSALS.has(host.reason)) throw new CycleStop(host.reason, host.detail);

    const { appId, installationId, keySecret } = profile.identity;
    const github = createGithubClient({
      appId, installationId, repository: identity, privateKey: secretOf(input, loaded, vault, keySecret), apiBase: input.githubApiBase,
    });
    const cycle: Cycle = {
      input, loaded, clock, skilledTree, vault, github, skips,
      // Beside the clone, because a tree inside of it would be gone after each reset.
      runEnv: { ...factoryRunEnv(loaded, input.env), [WORKTREE_BASE_ENV]: paths.trees },
      trackers: makeTrackers(input, loaded, vault, github),
      rules: [],
      openPullRequests: { ok: false, reason: 'pull-requests-unknown' },
      checks: new Map(),
      published: new Set(),
      publishWords: new Map(),
      step: beat.step,
      checkpoint: input.checkpoint ?? (() => {}),
    };
    // In the order they are asked.
    cycle.rules = input.rules ?? [fixRule, reviewRule, parityRule(cycle), ticketRule, upkeepRule, standardsRule(cycle)];
    if (!host.ok) {
      // Before the hold can end the cycle here, or a task that left and came back meanwhile would never be seen.
      await listArrivals(cycle);
      await leaveRefusedBase(cycle, { word: host.reason, detail: host.detail ?? '' });
    }
    return await walk(cycle);
  } finally {
    beat.stop();
    beat.skips(skips);
    beat.step('idle');
  }
}

/**
 * Run one cycle: finish old work, then start at most one new run. Safe to
 * repeat after a kill at any point.
 *
 * @returns How the cycle ended when all is in order, a hold or a full day
 *   included. Else a refusal with the word of what a person or a later cycle
 *   has to settle.
 */
export async function runCycle(input: FeederInput): Promise<Result<CycleEnd>> {
  if (input.env.SKILLED_BOT_RUN_ID || input.env.AI_SESSION_CHILD === '1') return { ok: false, reason: 'inside-bot-run' };
  // The runner refuses a nested run, and that refusal would fail the ticket.
  if (isInsideAiSession(input)) return { ok: false, reason: 'inside-ai-session' };
  const loaded = loadProfile(input.checkout, input.env);
  if (!loaded.ok) return loaded;
  const lock = acquireFactoryLock(loaded.value.paths.lock);
  if (!lock.ok) return lock;
  try {
    return { ok: true, value: await runLocked(input, loaded.value) };
  } catch (error: unknown) {
    if (!(error instanceof CycleStop)) throw error;
    const { word, detail } = error;
    const rest = detail === undefined ? {} : { detail };
    return GOOD_WORDS.has(word) ? { ok: true, value: { word, ...rest } } : { ok: false, reason: word, ...rest };
  } finally {
    lock.value.release();
  }
}
