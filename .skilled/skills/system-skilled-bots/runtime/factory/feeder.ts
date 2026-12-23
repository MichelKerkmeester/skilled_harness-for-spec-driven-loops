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
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { detectFromAncestry, detectFromRuntimeEnv, readAncestorCmdlines } from '../../../system-deep-loop/runtime/lib/deep-loop/executor-audit.js';
import { EXECUTOR_KINDS } from '../../../system-deep-loop/runtime/lib/deep-loop/executor-config.js';
import { answerItem } from '../lib/answer.js';
import { checkApproval, digestOf } from '../lib/approval.js';
import { definitionPath, parseDefinition } from '../lib/definition.js';
import { collectAllKnownSecrets } from '../lib/dispatch.js';
import { RUN_TOKEN_FOLDER, sweepRunTokens } from '../lib/github-app.js';
import { identityKey } from '../lib/identity.js';
import { isFatigueQuestion, itemKind, listNeedsYouItems, resumeRequestPending } from '../lib/needs-you.js';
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
import { identityStatePaths, STATE_DIR_MODE, STATE_FILE_MODE, writeStateFile } from '../lib/state-root.js';
import { readRecords } from '../lib/status-index.js';
import { readSwitch } from '../lib/switches.js';
import { parkedDigest, prepareClone } from './clone-prep.js';
import { gitEnv } from './commit-build.js';
import { acquireFactoryLock, itemFile, jobFile, readFactoryJson, reviewFile } from './factory-state.js';
import { createGithubClient } from './github-client.js';
import { checkHost, factoryRunEnv } from './host-check.js';
import { buildTicketComment } from './outgoing-text.js';
import { loadProfile } from './profile.js';
import { parseBotJob, parsePublishJob, parseReviewRecord, parseWorkItem, planDigest } from './records.js';
import { ticketRule } from './rules/ticket.js';
import { createClickupTracker } from './tracker-clickup.js';
import { createGithubTracker } from './tracker-github.js';

import type { InstallerSeams } from '../lib/installer.js';
import type { NeedsYouListing } from '../lib/needs-you.js';
import type { Result } from '../lib/repo-config.js';
import type { DrainInput } from '../lib/request-drain.js';
import type { QueuedRequest } from '../lib/request-record.js';
import type { RunRecord } from '../lib/run-record.js';
import type { RunOutcome } from '../lib/runner.js';
import type { FactoryPaths } from './factory-state.js';
import type { GithubClient, PullRequest } from './github-client.js';
import type { PacketText } from './outgoing-text.js';
import type { LoadedProfile } from './profile.js';
import type { PublishVault } from './publisher.js';
import type { BotJob, PublishJob, PublishResult, ReviewRecord, WorkItem } from './records.js';
import type { Ending, FactoryRule, Proposal, RuleContext, RuleResult } from './rules/ticket.js';
import type { TrackerAdapter } from './tracker.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The points between two steps where a test ends the process, as a power loss would. */
export type Checkpoint = 'after-claim' | 'after-prepare' | 'after-handover' | 'after-enqueue' | 'after-run' | 'after-job' | 'after-publish';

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
  rules: readonly FactoryRule[];
  openPullRequests: Result<PullRequest[]>;
  skips: Skip[];
  /** What the publisher last said about a job it left open. */
  publishWords: Map<string, string>;
  step: (name: string) => void;
  checkpoint: (name: Checkpoint) => void;
}

type StartProposal = Extract<Proposal, { kind: 'start' }>;

/** What a rule is told about an item, without the item itself. */
type RuleEvent = RuleResult extends infer Event ? (Event extends RuleResult ? Omit<Event, 'item'> : never) : never;

/** How the run of a request ended, as the drain said it or as its record does. */
type RunEnd =
  | { kind: 'question'; runId: string; questionId: string }
  | { kind: 'answer'; runId: string; answer: string | null }
  | { kind: 'run-failed'; runId: string | null; reason: string };

/** In the order they are asked. */
const RULES: readonly FactoryRule[] = [ticketRule];

/** The rules that work on a pull request that is already open, so its count does not grow. */
const PULL_REQUEST_RULES: ReadonlySet<string> = new Set(['fix', 'review']);

const HOST_VAULT: PublishVault = { list: listSecrets, read: resolveSecret, known: collectAllKnownSecrets };

/** The ends of a cycle that found all in order. */
const GOOD_WORDS: ReadonlySet<string> = new Set([
  'question-open', 'resume-pending', 'request-pending', 'run-outside-feeder', 'day-cap', 'pull-request-cap', 'nothing-to-do',
]);

/** Skips that decide how a cycle ends in which nothing started, the first one found first. */
const SPEAKING_SKIPS = ['tracker-token-is-author', 'tracker-unknown', 'pull-requests-unknown', 'bot-disabled', 'bot-paused'];

/** Failures of the host or the provider. The request waits for them and its item is not to blame. */
const OUTAGES: ReadonlySet<string> = new Set([PROVIDER_UNAVAILABLE, GATEWAY_UNAVAILABLE, 'executor-unavailable']);

/** The history line of a claim. The clone preparation also adds a line to a working item. */
const CLAIMED_REASON = 'claimed';
const SETTLED_REASON = 'factory-settled';
const PULL_REQUEST_CLOSED = 'refused:pull-request-closed';
const PULL_REQUEST_ITEM = 'pr-';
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
  if (!Array.isArray(starts)) throw new CycleStop('day-unreadable', file);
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
function ruleOf(cycle: Cycle, item: WorkItem): FactoryRule {
  const kind = item.claim === null ? item.kind : cycle.loaded.profile.bots[item.claim.botId]?.rule;
  // Without a claim only a merge or a close can end the item, and that reads the same under every rule.
  return cycle.rules.find((rule) => rule.kind === kind) ?? ticketRule;
}

function ruleContext(cycle: Cycle, items: readonly WorkItem[]): RuleContext {
  const { loaded, trackers, openPullRequests, clock } = cycle;
  return {
    profile: loaded.profile,
    trackers,
    items,
    jobs: readJobs(loaded.paths).flatMap(({ job }) => (job === null ? [] : [job])),
    reviews: readReviews(loaded.paths),
    today: dayOf(cycle),
    clock,
    openPullRequests,
    diff: (from, to) => askGit(cycle, ['diff', '--no-ext-diff', '--no-textconv', '--end-of-options', from, to, '--']),
    readFile: (commit, path) => askGit(cycle, ['cat-file', 'blob', `${commit}:${path}`]),
    readTicket: async (kind, id) => {
      const tracker = trackers.find((entry) => entry.kind === kind);
      return tracker === undefined ? { ok: false, reason: 'tracker-unknown', detail: kind } : tracker.getTicket(id);
    },
  };
}

/** The ticket an item stands for, or null for a pull request or a chore. */
function ticketOf(cycle: Cycle, item: WorkItem): { tracker: TrackerAdapter; id: string } | null {
  const tracker = cycle.trackers.find(({ kind }) => item.id.startsWith(`${kind}-`));
  return tracker === undefined ? null : { tracker, id: item.id.slice(tracker.kind.length + 1) };
}

/** The factory's own lines of a comment, and what a bot or a tool said, which goes out quoted. */
function commentParts(cycle: Cycle, item: WorkItem, ending: NonNullable<WorkItem['lastEnding']>): { lines: string[]; botText: string } {
  const { identity, profile } = cycle.loaded;
  if (ending.word !== 'question') {
    const link = item.pullRequest === null ? [] : [`Pull request: https://github.com/${identity}/pull/${item.pullRequest}`];
    return { lines: [`Attempt ${item.attempt} ended: ${ending.word}`, ...link], botText: ending.reason };
  }
  const asked = take(readQuestions(cycle.loaded, cycle.clock())).find((listing) => listing.item.id === item.questionId)?.item;
  if (asked === undefined) throw new CycleStop('questions-unreadable', item.questionId ?? item.id);
  const command = `node "${FACTORY_CLI}" answer ${item.id} "approve" --repo "${profile.clone}"`;
  return {
    lines: [`A person has to answer before ${asked.expiresAt}. Answer on the factory host:`, '', '```', command, '```'],
    // The plan goes last, because a long text is cut at its end.
    botText: [asked.question, ...(asked.options ?? []).map((option) => `- ${option}`), '', readPacket(cycle, item)?.plan ?? ''].join('\n'),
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
  const { lines, botText } = commentParts(cycle, item, ending);
  const at = { itemId: item.id, refId: commentRef(item, ending) };
  const text = buildTicketComment({ ...at, lines, botText }, known.value);
  if (text.ok || text.reason !== 'secret') return text;
  const withheld = `The ${ending.word === 'question' ? 'plan' : 'reason'} was withheld, because it holds a secret.`;
  return buildTicketComment({ ...at, lines: [...lines, '', withheld], botText: '' }, known.value);
}

/** Whether a pull request is told: only when a person has to look at it while it is open. */
function isToldOnPullRequest(item: WorkItem, word: string): boolean {
  return (item.state === 'failed' || item.state === 'waiting') && word !== 'pull-request-closed';
}

/** Write state and comment of the last ending to where the work came from. Safe to repeat. */
async function writeEnding(cycle: Cycle, item: WorkItem, ending: NonNullable<WorkItem['lastEnding']>): Promise<Result<unknown>> {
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
  if (ticket === null) return item.source === 'clickup' || item.source === 'github' ? { ok: false, reason: 'tracker-unknown' } : { ok: true, value: null };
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
  if (told.ok) saveItem(cycle, item, { lastEnding: { ...ending, tracker: 'written' } });
  else cycle.skips.push({ itemId: item.id, reason: told.reason });
}

/**
 * End an item: its file first, then its tracker.
 *
 * @param runId - The run that ended this way, or null when no run did.
 */
async function endItem(cycle: Cycle, item: WorkItem, ending: Ending, runId: string | null): Promise<void> {
  const { state, word, reason, review } = ending;
  if (review !== undefined) writeStateFile(reviewFile(cycle.loaded.paths, review.itemId, review.head), review);
  const saved = saveItem(cycle, item, {
    state,
    // A question keeps the claim, because the edits in the clone still belong to it.
    claim: word === 'question' ? item.claim : null,
    lastEnding: { word, reason, runId, at: cycle.clock().toISOString(), tracker: 'pending' },
  }, word);
  await tellEnding(cycle, saved);
}

/** What the rule of an item says about an event. */
function askRule(cycle: Cycle, item: WorkItem, event: RuleEvent): Ending {
  return ruleOf(cycle, item).onResult(ruleContext(cycle, take(readItems(cycle.loaded.paths))), { ...event, item });
}

/** End an item by what its rule says about an event. `runId` is null when no run brought it. */
async function endByEvent(cycle: Cycle, item: WorkItem, event: RuleEvent, runId: string | null = null): Promise<CycleEnd> {
  const ending = askRule(cycle, item, event);
  await endItem(cycle, item, ending, runId);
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
  return job;
}

/** Make the item of a published pull request, which the review and the fix rule work on. */
function makePullRequestItem(cycle: Cycle, job: PublishJob): void {
  if (job.mode !== 'open' || job.result !== 'published') return;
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

/** The item as its rule saw it when it proposed the claim that a kill cut short. */
function beforeClaim(item: WorkItem): WorkItem {
  const from = item.history.filter((entry) => entry.reason === CLAIMED_REASON).at(-1)?.from as WorkItem['state'] | null | undefined;
  return { ...item, state: from ?? 'queued', attempt: item.attempt - 1, claim: null };
}

/** Take up an item again whose request never reached the queue, under the same attempt. */
async function repeatClaim(cycle: Cycle, item: WorkItem, items: readonly WorkItem[]): Promise<CycleEnd> {
  const context = ruleContext(cycle, items.map((entry) => (entry === item ? beforeClaim(item) : entry)));
  const proposals = await ruleOf(cycle, item).propose(context);
  const start = proposals.find((entry): entry is StartProposal => entry.kind === 'start' && entry.itemId === item.id);
  // The claim names the bot whose stops the publisher asks for, so another bot needs a claim of its own.
  if (start !== undefined && start.botId === item.claim?.botId && (start.workCommit ?? null) === item.claim.workCommit) {
    // Switched off since the claim. The queue would put its request away and the item would fail.
    checkSwitches(cycle, start.botId);
    return handOver(cycle, item, start);
  }

  const skipped = proposals.flatMap((entry) => (entry.kind === 'skip' && (entry.itemId === null || entry.itemId === item.id) ? [entry.reason] : []));
  const failed = SPEAKING_SKIPS.find((reason) => skipped.includes(reason));
  // A tracker that did not answer says nothing about the ticket, so the claim stays.
  if (failed !== undefined) throw new CycleStop(failed);
  return giveBack(cycle, item, skipped.includes('author-not-allowed') ? 'author-not-allowed' : 'ticket-moved');
}

/** Finish what a cycle before this one claimed. */
async function finishWorking(cycle: Cycle): Promise<CycleEnd | null> {
  const items = take(readItems(cycle.loaded.paths));
  dropUnknownRequests(cycle, items);
  const jobs = readJobs(cycle.loaded.paths);
  for (const item of items.filter(({ state }) => state === 'working')) {
    // Its run is over and only the publish waits, which holds the clone by itself.
    if (jobs.some(({ job, isOpen }) => isOpen && job?.itemId === item.id)) continue;
    const decided = jobs.find(({ job }) => job !== null && job.id === item.runId)?.job;
    if (decided) {
      await endByJob(cycle, decided);
      continue;
    }
    const { requestId } = item;
    // A lost resume is queued again and never claimed anew, because a claim resets the files a person approved.
    const isLost = requestId === null
      || (requestId !== resumeIdOf(item) && !isQueued(cycle, requestId) && recordsOf(cycle, requestId).length === 0);
    const end = isLost ? await repeatClaim(cycle, item, items) : await recoverRequest(cycle, item, requestId);
    if (end !== null) return end;
    // It can have published, and the cap has to count that pull request before this cycle starts a ticket.
    cycle.openPullRequests = await cycle.github.openPulls();
  }
  return null;
}

/** Queue the resume of an answered question with the words that are stored, and name its request. */
function queueResume(cycle: Cycle, question: NeedsYouListing['item']): string {
  const { loaded, skilledTree, runEnv, clock } = cycle;
  const { answer } = question;
  if (answer === null) throw new CycleStop('questions-unreadable', question.id);
  const { requestId } = take(answerItem({
    checkoutRoot: loaded.profile.clone, skilledTree, itemId: question.id, text: answer.text, scope: answer.scope,
    actor: answer.by, surface: 'terminal', env: runEnv, now: clock(),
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

/** Look at the parked files right before their resume. When they changed, the approval is void and the item ends. */
async function isStillParked(cycle: Cycle, item: WorkItem, requestId: string): Promise<boolean> {
  const { loaded, input, skilledTree, vault } = cycle;
  const live = liveRunFiles(loaded.paths.botsState, loaded.identity);
  if (live.length > 0) throw new CycleStop('run-outside-feeder', live.map(({ botId, runId }) => `${botId} ${runId}`).join(', '));
  take(checkHost({ loaded, env: input.env, skilledTree, isCloneReady: true, vault, installer: input.installer }));

  const digest = parkedDigest({ loaded, env: input.env });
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
  const named = question.resumeRequestId;
  // The process that stored the answer can have died before the resume lay in the queue.
  const requestId = named !== null && isQueued(cycle, named) ? named : queueResume(cycle, question);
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
    if (listing === undefined) throw new CycleStop('questions-unreadable', `${item.id} names the question ${item.questionId ?? 'null'}`);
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
    claim: { botId: start.botId, workCommit: start.workCommit ?? null },
    // What the attempt before left. An old question would let this one publish by an approval of the other plan.
    requestId: null, runId: null, questionId: null, parkedDigest: null, planDigest: null,
    // The item of a pull request is about that one for good.
    ...(item.id.startsWith(PULL_REQUEST_ITEM) ? {} : { pullRequest: null, branch: null, headCommit: null }),
  }, CLAIMED_REASON);
}

/** Let go of an item whose reason to run is gone. Its attempt number stays used. */
function giveBack(cycle: Cycle, item: WorkItem, reason: string): CycleEnd {
  saveItem(cycle, item, { state: 'queued', claim: null, requestId: null }, reason);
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
  if (item.id.startsWith(PULL_REQUEST_ITEM)) return { packetNumber, packetPath };
  const { specTrack } = cycle.loaded.profile;
  const listed = askGit(cycle, ['ls-tree', '-z', '--name-only', '--full-tree', baseCommit, '--', `${specTrack}/`]);
  if (!listed.ok) throw new CycleStop('packets-unreadable', listed.detail);
  const atBase = listed.value.split('\0');
  if (packetPath !== null && !atBase.includes(packetPath)) return { packetNumber, packetPath };

  const names = [...atBase.map((path) => path.slice(specTrack.length + 1)), ...take(readItems(cycle.loaded.paths)).map((other) => String(other.packetNumber ?? ''))];
  const highest = names.reduce((most, name) => Math.max(most, Number(/^\d+/.exec(name)?.[0] ?? 0)), 0);
  const number = String(highest + 1).padStart(3, '0');
  // Named after the item, because the job file may hold no word of the ticket.
  return { packetNumber: number, packetPath: `${specTrack}/${number}-${item.id.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` };
}

/** Write the files a bot may read. All that a run before left there goes first. */
function writeBotJob(cycle: Cycle, item: WorkItem, start: StartProposal, baseCommit: string): void {
  const { paths, profile } = cycle.loaded;
  const { commands, limits, base } = profile;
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
  };
  // Before any file is made, because it also refuses an input name that is a path.
  take(parseBotJob(job));
  rmSync(paths.jobInput, { recursive: true, force: true });
  mkdirSync(paths.jobInput, { recursive: true, mode: STATE_DIR_MODE });
  for (const [name, text] of Object.entries(start.inputs)) writeFileSync(join(paths.jobInput, name), text, { mode: STATE_FILE_MODE });
  writeStateFile(paths.currentJob, job);
}

/** Reset the clone for a run of a claimed item, on the newest base or on `commit`, and judge what now lies there. */
async function readyClone(cycle: Cycle, item: WorkItem, botId: string, commit?: string): Promise<string> {
  const { loaded, input, skilledTree, github, vault, clock } = cycle;
  const hold = holdReason(loaded, clock(), item.id);
  if (hold !== null) throw new CycleStop(hold.word, hold.detail);
  const ready = take(await prepareClone({
    loaded, env: input.env, hold: null, skilledTree, github, fetchUrl: input.fetchUrl, ...(commit === undefined ? {} : { commit }),
  }));
  // The lost work can lie outside of any item, so this is where a person learns of it.
  if (ready.notKept !== null) cycle.skips.push({ itemId: null, reason: `work-not-kept: ${ready.notKept}` });
  cycle.checkpoint('after-prepare');
  // The reset can bring another definition or another Codex config than the ones judged before.
  take(checkHost({ loaded, env: input.env, skilledTree, isCloneReady: true, vault, installer: input.installer }));
  checkBotApproval(cycle, botId);
  return ready.commit;
}

/** Bring a claimed item from its claim to a queued request, then run that. Repeated from the start after a kill. */
async function handOver(cycle: Cycle, claimed: WorkItem, start: StartProposal): Promise<CycleEnd> {
  const { loaded, clock } = cycle;
  const { paths, profile, identity } = loaded;
  cycle.step('prepare');
  const refusal = await ticketRefusal(cycle, claimed);
  if (refusal !== null) return giveBack(cycle, claimed, refusal);

  const commit = await readyClone(cycle, claimed, start.botId);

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

function endOfOutcome(outcome: RunOutcome | null): RunEnd {
  switch (outcome?.kind) {
    case 'completed':
      return { kind: 'answer', runId: outcome.runId, answer: outcome.answer };
    case 'awaiting-decision':
      return { kind: 'question', runId: outcome.runId, questionId: outcome.itemId };
    case 'failed':
      return { kind: 'run-failed', runId: outcome.runId, reason: outcome.reason };
    case 'refused':
      return { kind: 'run-failed', runId: outcome.runId, reason: outcome.cause };
    case undefined:
      return { kind: 'run-failed', runId: null, reason: 'runner-threw' };
  }
}

/** The same end, read back from the record of a run whose drain can say nothing any more. */
function endOfRecord(cycle: Cycle, record: RunRecord): RunEnd {
  const { runId } = record.identity;
  const { reason, needsYouItemId, refusal } = record.exit;
  if (reason === AWAITING_DECISION && needsYouItemId !== null) return { kind: 'question', runId, questionId: needsYouItemId };
  if (record.exit.class !== null || refusal) return { kind: 'run-failed', runId, reason: refusal?.cause ?? reason };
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
  const word = reason === SETTLED_REASON ? detail : reason;
  return { kind: 'run-failed', runId: end?.runId ?? null, reason: word || 'quarantined' };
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
  const drained = await drainQueue({
    checkoutRoot: profile.clone, skilledTree, env: runEnv, requestIds: [requestId], lanes: 1, clock,
    ...(input.runBot === undefined ? {} : { runBot: input.runBot }),
  });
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
  const { loaded, input } = cycle;
  const { paths, profile } = loaded;
  cycle.step('record');
  const ran: WorkItem = { ...item, runId: end.runId ?? item.runId };
  if (end.kind === 'run-failed') return endByEvent(cycle, ran, end, end.runId);
  if (end.kind === 'question') {
    const digest = parkedDigest({ loaded, env: input.env });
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
  const ending = askRule(cycle, ran, { ...end, workFolder: profile.clone, baseCommit });
  const { job, review } = ending;
  if (job === undefined) {
    await endItem(cycle, ran, ending, end.runId);
    return { word: ending.word, detail: item.id };
  }
  take(parsePublishJob(job));
  if (review !== undefined) writeStateFile(reviewFile(paths, review.itemId, review.head), review);
  // The item names the run first, so a restart can tell the job of this attempt from an older one.
  saveItem(cycle, ran, {});
  // A job that is there already can hold what the publisher did.
  if (!existsSync(jobFile(paths, job.id))) writeStateFile(jobFile(paths, job.id), job);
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
  return endByEvent(cycle, item, event, job.runId);
}

/** Drain the request of a working item, record how it ended, publish and end the item. */
async function runRequest(cycle: Cycle, item: WorkItem, requestId: string): Promise<CycleEnd> {
  const end = await drainRequest(cycle, item, requestId);
  if (end === null) return { word: 'request-pending', detail: requestId };
  cycle.checkpoint('after-run');
  return recordRun(cycle, item, end);
}

/** Queue a request again: one that waited for its provider for too long, with a new age, or a resume that got lost. */
function queueAgain(cycle: Cycle, item: WorkItem, requestId: string, isResume: boolean): void {
  const { loaded, clock } = cycle;
  if (isResume) {
    const question = take(readQuestions(loaded, clock())).find((listing) => listing.item.id === item.questionId)?.item;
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
  // At the commit of the job file, so that file, the packet number and the queued prompt still agree.
  await readyClone(cycle, item, botId, readBotJob(cycle, item).baseCommit);
  // Read again, because the preparation can add a line to the history of this item.
  return runRequest(cycle, readItem(cycle, item.id), requestId);
}

// ───────────────────────────────────────────────────────────────────
// 8. THE CYCLE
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
    if (tracker.kind === 'github') return take(createGithubTracker({ tracker, at, repository: loaded.identity, client }));
    if (tracker.tokenSecret === null) throw new CycleStop('field-invalid', `${at}.tokenSecret`);
    return createClickupTracker({ tracker, token: secretOf(input, loaded, vault, tracker.tokenSecret), apiBase: input.clickupApiBase });
  });
}

/** Finish old work in the order that frees the clone, then start at most one run. */
async function walk(cycle: Cycle): Promise<CycleEnd> {
  const { loaded, clock, step } = cycle;
  step('publish');
  await finishJobs(cycle);
  // One list for the rules, the cap and the follow-up. Only a recovery that ends an item reads it again.
  cycle.openPullRequests = await cycle.github.openPulls();
  step('finish');
  const finished = await finishWorking(cycle);
  if (finished !== null) return finished;
  step('questions');
  const resumed = await judgeQuestions(cycle);
  if (resumed !== null) return resumed;
  step('tracker');
  for (const item of take(readItems(loaded.paths))) await tellEnding(cycle, item);
  step('pull-requests');
  await followPullRequests(cycle);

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
    take(checkHost({ loaded, env: input.env, skilledTree, vault, installer: input.installer }));

    const { appId, installationId, keySecret } = profile.identity;
    const github = createGithubClient({
      appId, installationId, repository: identity, privateKey: secretOf(input, loaded, vault, keySecret), apiBase: input.githubApiBase,
    });
    return await walk({
      input, loaded, clock, skilledTree, vault, github, skips,
      runEnv: factoryRunEnv(loaded, input.env),
      trackers: makeTrackers(input, loaded, vault, github),
      rules: input.rules ?? RULES,
      openPullRequests: { ok: false, reason: 'pull-requests-unknown' },
      publishWords: new Map(),
      step: beat.step,
      checkpoint: input.checkpoint ?? (() => {}),
    });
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
