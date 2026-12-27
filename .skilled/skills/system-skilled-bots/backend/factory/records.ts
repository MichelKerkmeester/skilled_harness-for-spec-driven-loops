// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Records
// ───────────────────────────────────────────────────────────────────
//
// The records the factory's programs hand each other: the work item, the
// job file one bot reads, the publish job, the review record of one head and
// the result line that ends a bot's answer. Each parser refuses a value that would be unsafe to act on:
// an id that could leave its folder, a path that leaves the tree or a job
// that does not say which head it was made for. A parsed record keeps the
// fields the parser does not know, so writing it back loses nothing. The
// plan digest lives here too, because two programs must compute it the same.

import { createHash } from 'node:crypto';
import { isAbsolute } from 'node:path';

import { isSafeSegment } from '../lib/state-root.js';

import type { Result } from '../lib/repo-config.js';
import type { Finding, Verdict } from './rules/review.js';
import type { StandardsFinding } from './rules/standards.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The words a bot may end its answer with. */
export const RESULT_WORDS = ['done', 'no-change', 'blocked', 'flaky', 'red-base', 'gave-up', 'rejected'] as const;

export type ResultWord = (typeof RESULT_WORDS)[number];

/** A result line as read: `failed` stands for a line that is missing or names no known word. */
export interface ResultLine {
  word: ResultWord | 'failed';
  reason: string;
}

const ITEM_STATES = ['queued', 'working', 'waiting', 'review', 'failed', 'done'] as const;
const MODES = ['open', 'update', 'comment'] as const;
const STEPS = ['checked', 'committed', 'pushed', 'opened', 'linked', 'finished'] as const;
const PLAIN_RESULTS = ['published', 'commented', 'head-moved', 'nothing-to-publish', 'not-approved'] as const;

export type ItemState = (typeof ITEM_STATES)[number];
export type PublishMode = (typeof MODES)[number];
export type PublishStep = (typeof STEPS)[number];
export type PublishResult = (typeof PLAIN_RESULTS)[number] | `refused:${string}`;

/** How an item last ended, and whether its tracker has been told. */
export interface LastEnding {
  word: string;
  reason: string;
  runId: string | null;
  at: string;
  tracker: 'pending' | 'written';
}

/** What a design check keeps between its rounds. */
export interface ParityBlock {
  /** The number of the present check, 0 before the first one. */
  check: number;
  entries: string[];
  /** The version of each design file, by file key. */
  designVersions: Record<string, string>;
  branch: string | null;
  startCommit: string | null;
  rounds: number;
  /** The kept round with the fewest failures. */
  best: { round: number; commit: string; failing: number } | null;
  seenAway: boolean;
  notBefore: string | null;
}

/** One issue to file for a mismatch between a rule and the code, found at `commit`. */
export interface StandardsReport {
  finding: StandardsFinding;
  commit: string;
}

export interface WorkItem {
  version: 1;
  id: string;
  kind: string;
  source: string;
  title: string;
  url: string | null;
  state: ItemState;
  attempt: number;
  packetNumber: string | number | null;
  packetPath: string | null;
  requestId: string | null;
  runId: string | null;
  questionId: string | null;
  parkedDigest: string | null;
  planDigest: string | null;
  claim: { botId: string; workCommit: string | null } | null;
  pullRequest: number | null;
  branch: string | null;
  headCommit: string | null;
  fixAttempts: number;
  lastEnding: LastEnding | null;
  history: Array<{ time: string; from: string | null; to: string; reason: string }>;
  /** Only on an item of a design check. */
  parity?: ParityBlock;
  /** Issues that are filed before the item leaves `working`. */
  reports?: StandardsReport[];
}

export interface BotJob {
  version: 1;
  itemId: string;
  kind: string;
  attempt: number;
  requestKey: string;
  packetNumber: string | number | null;
  packetPath: string | null;
  base: string;
  baseCommit: string;
  workCommit: string | null;
  commands: { setup?: string; test: string; lint?: string; build?: string };
  inputs: string[];
  limits: Record<string, number>;
  /** The profile's list, for the bot to plan by. The publisher reads the profile itself and never this copy. */
  allowedPaths?: string[];
  /** The whole protected list, as `protectedPathsOf` of the diff guard gives it. */
  protectedPaths?: string[];
}

export interface PublishJob {
  version: 1;
  id: string;
  itemId: string;
  botId: string;
  runId: string | null;
  questionId: string | null;
  mode: PublishMode;
  workFolder: string;
  baseCommit: string;
  expectedHead: string | null;
  pullRequest: number | null;
  text: string;
  step: PublishStep | null;
  result: PublishResult | null;
  /** The branch the pull request goes to, when it is not the profile's base. */
  baseBranch?: string;
  /** A commit that is already built, pushed instead of the content of the work folder. */
  sourceCommit?: string | null;
  /** What the result is about, such as the refused path. A bot can have chosen the text, so it is shown as quoted code. */
  detail?: string;
  /** The files that a finding about a copied component names. Only there may a measuring attribute change. */
  oneOffFiles?: string[];
  /** The files the checked branch changed. A design repair may edit only these, plus files it creates itself. */
  branchFiles?: string[];
}

/** The review of one head of a pull request. */
export interface ReviewRecord {
  version: 1;
  itemId: string;
  head: string;
  /** Null when no run gave the record, as after a run that failed before it had an id. */
  runId: string | null;
  /** Null until one review gave a usable answer. */
  verdict: Verdict | null;
  findings: Finding[];
  notChecked: string[];
  failures: Array<{ runId: string | null; word: string }>;
}

const COMMIT_ID = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const REFUSED_RESULT = /^refused:[a-z][a-z-]*$/;
// The first such row is the packet's own status, which the build flips to Complete.
// It ends at a lone carriage return too, or text behind one would leave the digest unseen.
const STATUS_ROW = /^\| \*\*Status\*\* \|[^\r\n]*(?:\r\n|\r|\n)?/m;
const RESULT_LINE = /^FACTORY-RESULT:\s*([^\s:]+)\s*(?::\s*(.*))?$/;

// ───────────────────────────────────────────────────────────────────
// 2. FIELD CHECKS
// ───────────────────────────────────────────────────────────────────

type Check = (value: unknown) => boolean;

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isText: Check = (value) => typeof value === 'string';
const isWord: Check = (value) => typeof value === 'string' && value.trim() !== '';
const isId: Check = (value) => typeof value === 'string' && isSafeSegment(value);
const isCount: Check = (value) => Number.isSafeInteger(value) && (value as number) >= 0;
const isPositive: Check = (value) => Number.isSafeInteger(value) && (value as number) > 0;
const isCommit: Check = (value) => typeof value === 'string' && COMMIT_ID.test(value);
const isPacketNumber: Check = (value) => isWord(value) || isCount(value);
const oneOf = (words: readonly unknown[]): Check => (value) => words.includes(value);
const orNull = (check: Check): Check => (value) => value === null || check(value);
// A record written before the field existed has to stay readable.
const orAbsent = (check: Check): Check => (value) => value === undefined || check(value);
const listOf = (check: Check): Check => (value) => Array.isArray(value) && value.every(check);
const hasFields = (checks: Record<string, Check>): Check => (value) =>
  isObject(value) && Object.entries(checks).every(([key, check]) => check(value[key]));

// The guard reads this path out of a tree, so it has to stay inside it.
const isTreePath: Check = (value) =>
  typeof value === 'string' && value !== '' && !isAbsolute(value) && !value.split('/').includes('..');

const isClaim: Check = (value) => isObject(value) && isId(value.botId) && orNull(isCommit)(value.workCommit);

const isLastEnding: Check = (value) =>
  isObject(value) && isWord(value.word) && isText(value.reason) && orNull(isId)(value.runId) && isWord(value.at)
  && oneOf(['pending', 'written'])(value.tracker);

const isHistory: Check = (value) => Array.isArray(value) && value.every(isObject);

const isCommands: Check = (value) =>
  isObject(value) && isWord(value.test) && ['setup', 'lint', 'build'].every((key) => value[key] === undefined || isText(value[key]));

const isInputs: Check = (value) => Array.isArray(value) && value.every(isId);

const isLimits: Check = (value) => isObject(value) && Object.values(value).every(isCount);

// A leading dash would be read by git as an option, and a colon would make the name a refspec. A person
// chose this branch, so it may hold every character git allows, unlike the branches of a profile.
const isBranchName: Check = (value) => typeof value === 'string' && /^(?!-)(?!.*\.\.)[^\s\p{Cc}~^:?*[\\]+$/u.test(value);

const isTime: Check = (value) => typeof value === 'string' && !Number.isNaN(Date.parse(value));

const isBest = hasFields({ round: isCount, commit: isCommit, failing: isCount });

const isParity = hasFields({
  check: isCount,
  entries: listOf(isText),
  designVersions: (value) => isObject(value) && Object.values(value).every(isText),
  branch: orNull(isBranchName),
  startCommit: orNull(isCommit),
  rounds: isCount,
  best: orNull(isBest),
  seenAway: (value) => typeof value === 'boolean',
  notBefore: orNull(isTime),
});

// The issue is built from these, so an empty one would file an issue nobody can act on.
const isStandardsFinding = hasFields({
  verdict: oneOf(['code-drift', 'rule-outdated', 'unclear']),
  title: isWord,
  ruleFile: isWord,
  ruleText: isWord,
  why: isWord,
  evidence: listOf(hasFields({ path: isWord, line: isPositive, shows: isWord })),
  fixed: orAbsent((value) => typeof value === 'boolean'),
  basis: orAbsent(oneOf(['broken', 'contradiction', 'practice'])),
  proposedText: orAbsent(isWord),
  missing: orAbsent(hasFields({ kind: oneOf(['path', 'script', 'flag']), value: isWord, in: orAbsent(isWord) })),
  otherRule: orAbsent(hasFields({ file: isWord, text: isWord })),
});

const isReports = listOf(hasFields({ finding: isStandardsFinding, commit: isCommit }));

// Path, rule and title are how a later review knows a finding again, so none may be empty.
const isFinding = hasFields({
  severity: oneOf(['P0', 'P1', 'P2']),
  path: isWord,
  line: isPositive,
  rule: isWord,
  title: isWord,
  case: isText,
  evidence: isText,
  fix: isText,
});

const isFailure = hasFields({ runId: orNull(isId), word: isWord });

const isResult: Check = (value) => oneOf(PLAIN_RESULTS)(value) || (typeof value === 'string' && REFUSED_RESULT.test(value));

function parse<T>(raw: unknown, reason: string, checks: Record<string, Check>): Result<T> {
  if (!isObject(raw)) return { ok: false, reason, detail: 'record' };
  for (const [key, check] of Object.entries(checks)) {
    if (!check(raw[key])) return { ok: false, reason, detail: key };
  }
  return { ok: true, value: raw as T };
}

// ───────────────────────────────────────────────────────────────────
// 3. PARSERS
// ───────────────────────────────────────────────────────────────────

/** Read one work item, or refuse it as `item-invalid` with the field's name. */
export function parseWorkItem(raw: unknown): Result<WorkItem> {
  return parse<WorkItem>(raw, 'item-invalid', {
    version: oneOf([1]),
    id: isId,
    kind: isWord,
    source: isWord,
    title: isText,
    url: orNull(isText),
    state: oneOf(ITEM_STATES),
    attempt: isCount,
    packetNumber: orNull(isPacketNumber),
    packetPath: orNull(isTreePath),
    requestId: orNull(isWord),
    runId: orNull(isId),
    questionId: orNull(isId),
    parkedDigest: orNull(isWord),
    planDigest: orNull(isWord),
    claim: orNull(isClaim),
    pullRequest: orNull(isPositive),
    branch: orNull(isWord),
    headCommit: orNull(isCommit),
    fixAttempts: isCount,
    lastEnding: orNull(isLastEnding),
    history: isHistory,
    parity: orAbsent(isParity),
    reports: orAbsent(isReports),
  });
}

/** Read one bot job file, or refuse it as `bot-job-invalid` with the field's name. */
export function parseBotJob(raw: unknown): Result<BotJob> {
  return parse<BotJob>(raw, 'bot-job-invalid', {
    version: oneOf([1]),
    itemId: isId,
    kind: isWord,
    attempt: isCount,
    requestKey: isWord,
    packetNumber: orNull(isPacketNumber),
    packetPath: orNull(isTreePath),
    base: isWord,
    baseCommit: isCommit,
    workCommit: orNull(isCommit),
    commands: isCommands,
    inputs: isInputs,
    limits: isLimits,
    allowedPaths: orAbsent(listOf(isWord)),
    protectedPaths: orAbsent(listOf(isWord)),
  });
}

/**
 * Read one publish job, or refuse it as `job-invalid` with the field's name.
 * A job that writes to an existing pull request must say which one and at which
 * head, or a push by a person in between would go unseen.
 */
export function parsePublishJob(raw: unknown): Result<PublishJob> {
  const mode = isObject(raw) ? raw.mode : undefined;
  const onPullRequest = mode === 'update' || mode === 'comment';
  return parse<PublishJob>(raw, 'job-invalid', {
    version: oneOf([1]),
    id: isId,
    itemId: isId,
    botId: isId,
    runId: orNull(isId),
    questionId: orNull(isId),
    mode: oneOf(MODES),
    workFolder: (value) => typeof value === 'string' && isAbsolute(value),
    baseCommit: isCommit,
    expectedHead: onPullRequest ? isCommit : orNull(isCommit),
    pullRequest: onPullRequest ? isPositive : orNull(isPositive),
    text: mode === 'comment' ? isWord : isText,
    step: orNull(oneOf(STEPS)),
    result: orNull(isResult),
    baseBranch: orAbsent(isBranchName),
    sourceCommit: orAbsent(orNull(isCommit)),
    detail: orAbsent(isText),
    oneOffFiles: orAbsent(listOf(isTreePath)),
    branchFiles: orAbsent(listOf(isTreePath)),
  });
}

/** Read the review record of one head, or refuse it as `review-invalid` with the field's name. */
export function parseReviewRecord(raw: unknown): Result<ReviewRecord> {
  return parse<ReviewRecord>(raw, 'review-invalid', {
    version: oneOf([1]),
    itemId: isId,
    head: isCommit,
    runId: orNull(isId),
    verdict: orNull(oneOf(['clear', 'changes-requested'])),
    findings: listOf(isFinding),
    notChecked: listOf(isText),
    failures: listOf(isFailure),
  });
}

/**
 * Read the result line a bot ends its answer with. Only the last line that
 * holds text counts, so a line quoted earlier in the answer decides nothing.
 */
export function parseResultLine(answer: string): ResultLine {
  const last = answer.trimEnd().split('\n').at(-1)?.trim() ?? '';
  const match = RESULT_LINE.exec(last);
  if (match === null) return { word: 'failed', reason: 'no-result-line' };
  const word = RESULT_WORDS.find((known) => known === match[1]);
  if (word === undefined) return { word: 'failed', reason: 'unknown-result-word' };
  return { word, reason: match[2] ?? '' };
}

// ───────────────────────────────────────────────────────────────────
// 4. PLAN DIGEST
// ───────────────────────────────────────────────────────────────────

/**
 * The digest of what a person approved: the packet's spec without its status
 * row, and its plan. The two go in as a list, so text cannot move from one
 * file to the other and keep the digest.
 */
export function planDigest(spec: string, plan: string): string {
  return createHash('sha256').update(JSON.stringify([spec.replace(STATUS_ROW, ''), plan])).digest('hex');
}
