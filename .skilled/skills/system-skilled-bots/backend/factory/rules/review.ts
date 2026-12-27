// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Review Rule
// ───────────────────────────────────────────────────────────────────
//
// When a pull request is reviewed and what the reviewer's answer means. One
// head gets one review, and only after its checks have ended, because a
// failed check brings a new head. The answer is read whole or refused by
// name, because a review that is right in part cannot be told from one that
// is not. The verdict comes from the severities alone. The comment text is
// made safe here, since the publisher sends a comment job's text as it is.

import { createHash } from 'node:crypto';
import { readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';

import { TEXT_MAX } from '../outgoing-text.js';
import { parseResultLine } from '../records.js';
import { CLIP_LIMITS, clipText } from '../tracker.js';
import { ticketRule } from './ticket.js';

import type { Result } from '../../lib/repo-config.js';
import type { CommitChecks, PullRequest } from '../github-client.js';
import type { ItemState, ReviewRecord, WorkItem } from '../records.js';
import type { Ending, FactoryRule, Proposal, RuleContext, RuleResult } from './ticket.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** In the order the comment shows them. */
const SEVERITIES = ['P0', 'P1', 'P2'] as const;

export type Severity = (typeof SEVERITIES)[number];
export type Verdict = 'clear' | 'changes-requested';

/** One defect as the reviewer reports it. `case` is the input or caller that hits it. */
export interface Finding {
  severity: Severity;
  path: string;
  line: number;
  rule: string;
  title: string;
  case: string;
  evidence: string;
  fix: string;
}

/** A reviewer's answer. `notChecked` names what could not be judged. */
export interface ReviewAnswer {
  findings: Finding[];
  notChecked: string[];
}

/** What this rule reads beside the shared context. The three git reads give the output as git prints it. */
export interface ReviewContext extends RuleContext {
  /** The tree the factory's own programs run from. No bot can write it, so the review rules come from there. */
  skilledTree: string;
  /**
   * What CI said about the head of each pull request item, by commit. A head
   * that is not in it counts as one whose checks could not be read.
   */
  checks: ReadonlyMap<string, Result<CommitChecks>>;
  /** The commit where the change left the base branch: `git merge-base <base> <commit>`. */
  mergeBase(commit: string): Result<string>;
  /** The commit time: `git show -s --format=%cI <commit>`. */
  commitTime(commit: string): Result<string>;
  /** The changed files with their line counts: `git diff --numstat -z --no-renames <from> <to>`. */
  numstat(from: string, to: string): Result<string>;
}

const PULL_REQUEST_ITEM = 'pr-';
const FAILURES_MAX = 2;
const REVIEW_SKILL = 'skills/sk-code/sk-code-review';

/** The rules every review follows, by the name the reviewer reads them under. */
const RULE_FILES = Object.freeze({
  'review-core.md': 'references/review-core.md',
  'security-checklist.md': 'assets/security-checklist.md',
  'code-quality-checklist.md': 'assets/code-quality-checklist.md',
  'test-quality-checklist.md': 'assets/test-quality-checklist.md',
});

const NUMSTAT_ENTRY = /^(\d+|-)\t(\d+|-)\t([^]+)$/;
/** Git's two ways to say that a commit does not hold a path. Any other message is a failed read. */
const PATH_NOT_IN_COMMIT = /does not exist in|exists on disk, but not in/;

const BLOCK_START = '```json';
const BLOCK_END = '```';
const FINDINGS_MAX = 50;
const TITLE_MAX = 120;
const FIELD_MAX = 1000;
const RULE_ID = /^[a-z][a-z0-9-]*\.[a-z0-9][a-z0-9-]*$/;

/** What the list of unchecked things may take, so it neither crowds out the findings nor is crowded out. */
const NOT_CHECKED_MAX = 15_000;
/** Room for the "left out" line of a list. */
const LEFT_OUT_ROOM = 100;
const SHORT_COMMIT = 7;

// ───────────────────────────────────────────────────────────────────
// 2. PARSER
// ───────────────────────────────────────────────────────────────────

type Check = (value: unknown) => boolean;

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isWord: Check = (value) => typeof value === 'string' && value.trim() !== '';
const isWordUpTo = (max: number): Check => (value) => isWord(value) && (value as string).length <= max;

const FINDING_CHECKS: Record<keyof Finding, Check> = {
  severity: (value) => (SEVERITIES as readonly unknown[]).includes(value),
  path: isWord,
  line: (value) => Number.isSafeInteger(value) && (value as number) >= 1,
  rule: (value) => typeof value === 'string' && RULE_ID.test(value),
  title: isWordUpTo(TITLE_MAX),
  case: isWordUpTo(FIELD_MAX),
  evidence: isWordUpTo(FIELD_MAX),
  fix: isWordUpTo(FIELD_MAX),
};

const ANSWER_CHECKS: Record<keyof ReviewAnswer, Check> = {
  findings: (value) => Array.isArray(value) && value.length <= FINDINGS_MAX,
  notChecked: (value) => Array.isArray(value) && value.every(isWord),
};

/** The first thing wrong with a record, or null. An unknown key is not repeated, because the reviewer chose its text. */
function faultIn(value: unknown, checks: Record<string, Check>, place: string, prefix: string): string | null {
  if (!isObject(value)) return place;
  for (const [key, check] of Object.entries(checks)) {
    if (!check(value[key])) return `${prefix}${key}`;
  }
  return Object.keys(value).every((key) => Object.hasOwn(checks, key)) ? null : `${place}: unknown key`;
}

function readBlock(answer: string): Result<string> {
  const lines = answer.split(/\r?\n/).map((line) => line.trim());
  const start = lines.indexOf(BLOCK_START);
  if (start === -1) return { ok: false, reason: 'review-block-missing' };
  if (lines.lastIndexOf(BLOCK_START) !== start) return { ok: false, reason: 'review-block-repeated' };
  const end = lines.indexOf(BLOCK_END, start);
  if (end === -1) return { ok: false, reason: 'review-block-missing', detail: 'the block does not close' };
  return { ok: true, value: lines.slice(start + 1, end).join('\n') };
}

/**
 * Read the one JSON block of a reviewer's answer.
 *
 * @param answer - The whole answer.
 * @param changedFiles - The paths of the reviewed change. A finding on any other path refuses the answer.
 * @returns The findings and what was not checked, or `review-block-missing`,
 *   `review-block-repeated`, `review-json-invalid`, `finding-invalid` or
 *   `finding-outside-diff`. The last two name the place that is wrong.
 */
export function parseReviewAnswer(answer: string, changedFiles: readonly string[]): Result<ReviewAnswer> {
  const block = readBlock(answer);
  if (!block.ok) return block;
  let parsed: unknown;
  try {
    parsed = JSON.parse(block.value);
  } catch {
    return { ok: false, reason: 'review-json-invalid' };
  }
  const fault = faultIn(parsed, ANSWER_CHECKS, 'block', '');
  if (fault !== null) return { ok: false, reason: 'finding-invalid', detail: fault };

  const review = parsed as ReviewAnswer;
  for (const [index, finding] of review.findings.entries()) {
    const place = `findings[${index}]`;
    const wrong = faultIn(finding, FINDING_CHECKS, place, `${place}.`);
    if (wrong !== null) return { ok: false, reason: 'finding-invalid', detail: wrong };
    if (!changedFiles.includes(finding.path)) return { ok: false, reason: 'finding-outside-diff', detail: `${place}.path` };
  }
  return { ok: true, value: review };
}

// ───────────────────────────────────────────────────────────────────
// 3. VERDICT
// ───────────────────────────────────────────────────────────────────

/** Whether a finding has to be repaired before a merge. */
const isBlocking = ({ severity }: Pick<Finding, 'severity'>): boolean => severity !== 'P2';

/** A P0 or P1 asks for changes. A P2 never does. */
export function verdictOf(findings: ReadonlyArray<Pick<Finding, 'severity'>>): Verdict {
  return findings.some(isBlocking) ? 'changes-requested' : 'clear';
}

/**
 * What makes a finding the same one in a later review: its path, its rule and
 * its title without case, numbers and punctuation. Line and severity stay out,
 * because a fix moves lines and a reviewer may rate again.
 *
 * @returns A SHA-256 in hex.
 */
export function findingKey({ path, rule, title }: Pick<Finding, 'path' | 'rule' | 'title'>): string {
  const plain = title.normalize('NFKC').toLowerCase()
    .replace(/\p{Nd}+|[^\p{L}\p{Nd}]+/gu, (part) => (/^\p{Nd}/u.test(part) ? '#' : ' '))
    .trim();
  return createHash('sha256').update([path, rule, plain].join('\0')).digest('hex');
}

// ───────────────────────────────────────────────────────────────────
// 4. COMMENT
// ───────────────────────────────────────────────────────────────────

/**
 * Text from outside as one code span. In a span no mention, link, image or tag
 * acts, and on one line no heading or fence can start. A backslash would not do,
 * because GitHub looks for mentions after it has taken the escapes away.
 */
function asCode(text: string): string {
  const cut = text.length > FIELD_MAX ? `${text.slice(0, FIELD_MAX - 1)}…` : text;
  const line = cut.replace(/\s+/g, ' ').replace(/[\p{Cc}\p{Cs}\p{Bidi_Control}]/gu, '').trim() || '(blank)';
  // Only a run of the same length closes a span, so the fence is longer than any run in the text.
  const longest = Math.max(0, ...(line.match(/`+/g) ?? []).map((run) => run.length));
  const fence = '`'.repeat(longest + 1);
  const pad = line.startsWith('`') || line.endsWith('`') ? ' ' : '';
  return `${fence}${pad}${line}${pad}${fence}`;
}

function showFinding(finding: Finding): string {
  return [
    `- **${finding.severity}** ${asCode(finding.title)}`,
    `  - Where: ${asCode(finding.path)} line ${finding.line}`,
    `  - Rule: ${asCode(finding.rule)}`,
    `  - Case: ${asCode(finding.case)}`,
    `  - Evidence: ${asCode(finding.evidence)}`,
    `  - Fix: ${asCode(finding.fix)}`,
  ].join('\n');
}

/** The entries that fit in `room` from the first on, and a line with the number of the rest. */
function fitList(entries: readonly string[], room: number, noun: string): string {
  let used = LEFT_OUT_ROOM;
  const firstOut = entries.findIndex((entry) => (used += entry.length + 1) > room);
  if (firstOut === -1) return entries.join('\n');
  return [...entries.slice(0, firstOut), '', `${entries.length - firstOut} more ${noun} were left out because the comment is full.`].join('\n');
}

/**
 * The comment for one reviewed head. The least severe findings are the first
 * to go when it would be too long, and the text then says how many went.
 *
 * @param review - The head commit, the findings and what was not checked. Put
 *   the entries of `notChecked` that must be seen first, because its end is cut.
 * @returns Markdown that a comment job can carry as it is.
 */
export function renderReview(review: { head: string; findings: readonly Finding[]; notChecked: readonly string[] }): string {
  const { findings, notChecked } = review;
  const sorted = SEVERITIES.flatMap((severity) => findings.filter((finding) => finding.severity === severity));
  const top = [
    `## Factory review of \`${review.head.slice(0, SHORT_COMMIT)}\``,
    '',
    `**Verdict:** ${verdictOf(findings)}`,
    '',
    '### Findings',
    '',
    '',
  ].join('\n');
  const unchecked = fitList(notChecked.map((entry) => `- ${asCode(entry)}`), NOT_CHECKED_MAX, 'entries');
  const bottom = [
    '',
    '',
    ...(notChecked.length === 0 ? [] : ['### Not checked', '', unchecked, '']),
    'A person decides on the merge. This review approves nothing.',
  ].join('\n');
  // The publisher clips a longer comment, and a clip there could open a code span.
  const shown = findings.length === 0
    ? 'No findings.'
    : fitList(sorted.map(showFinding), TEXT_MAX - top.length - bottom.length, 'findings');
  return `${top}${shown}${bottom}`;
}

// ───────────────────────────────────────────────────────────────────
// 5. CHECKS
// ───────────────────────────────────────────────────────────────────

/** The checks of a commit that have not ended, by name. */
function unfinishedChecks({ runs, statuses }: CommitChecks): string[] {
  return [
    ...runs.filter(({ status }) => status !== 'completed').map(({ name }) => name),
    ...statuses.filter(({ state }) => state === 'pending').map(({ context }) => context),
  ];
}

const hasNoCheck = ({ runs, statuses }: CommitChecks): boolean => runs.length + statuses.length === 0;

/**
 * Whether work on a head still waits for its checks. A head without a check
 * waits too, because one can appear some time after the push. The wait ends
 * `limits.runSeconds` after the commit time of the head.
 *
 * @returns `checks-read-failed` when the checks or that time could not be read.
 */
export function isWaitingForChecks(context: ReviewContext, head: string): Result<boolean> {
  const checks = context.checks.get(head);
  if (checks === undefined || !checks.ok) return { ok: false, reason: 'checks-read-failed' };
  if (!hasNoCheck(checks.value) && unfinishedChecks(checks.value).length === 0) return { ok: true, value: false };
  const time = context.commitTime(head);
  if (!time.ok) return { ok: false, reason: 'checks-read-failed' };
  const waited = context.clock().getTime() - Date.parse(time.value.trim());
  // Without a time no comparison holds, and the wait would count as over.
  if (Number.isNaN(waited)) return { ok: false, reason: 'checks-read-failed' };
  return { ok: true, value: waited < context.profile.limits.runSeconds * 1000 };
}

/** What the comment says about checks that had not ended, so nobody reads the review as if they had passed. */
function checkNotes(context: ReviewContext, head: string): string[] {
  const checks = context.checks.get(head);
  if (checks === undefined || !checks.ok) return ['The checks of this head could not be read.'];
  if (hasNoCheck(checks.value)) return ['This head has no check.'];
  return unfinishedChecks(checks.value).map((name) => `The check ${name} had not ended.`);
}

// ───────────────────────────────────────────────────────────────────
// 6. PROPOSALS
// ───────────────────────────────────────────────────────────────────

const skip = (itemId: string, reason: string): Proposal => ({ kind: 'skip', itemId, reason });

/**
 * An item the rule gives up on ends once per head with the word, which tells a
 * person, and is skipped from then on. A fix that published nothing leaves a
 * later ending on the same head, so the history decides: only `published`
 * brings a new head.
 */
function giveUp(item: WorkItem, word: string): Proposal {
  const reasons = item.history.map(({ reason }) => reason);
  const isTold = item.lastEnding?.word === word || reasons.lastIndexOf(word) > reasons.lastIndexOf('published');
  if (isTold) return skip(item.id, word);
  return { kind: 'end', itemId: item.id, ending: { state: 'review', word, reason: '' } };
}

/** The review record of one head, or an empty one when no run looked at it yet. */
function recordOf(context: RuleContext, itemId: string, head: string): ReviewRecord {
  return context.reviews.find((review) => review.itemId === itemId && review.head === head)
    ?? { version: 1, itemId, head, runId: null, verdict: null, findings: [], notChecked: [], failures: [] };
}

interface Changes {
  /** The commit the change started from. */
  from: string;
  files: string[];
  lines: number;
}

function readChanges(context: ReviewContext, head: string): Result<Changes> {
  const base = context.mergeBase(head);
  if (!base.ok) return base;
  const from = base.value.trim();
  const counts = context.numstat(from, head);
  if (!counts.ok) return counts;
  const files: string[] = [];
  let lines = 0;
  for (const entry of counts.value.split('\0').filter((text) => text !== '')) {
    const [, added, removed, path] = NUMSTAT_ENTRY.exec(entry) ?? [];
    if (path === undefined) return { ok: false, reason: 'diff-read-failed' };
    files.push(path);
    // A binary file has a dash for its counts.
    lines += (Number(added) || 0) + (Number(removed) || 0);
  }
  return { ok: true, value: { from, files, lines } };
}

/** The review rules of the runtime tree. A link on the way to one is refused, because its target may be a file a bot can write. */
function readRules(skilledTree: string): Result<Record<string, string>> {
  try {
    const folder = join(realpathSync(join(skilledTree, '.skilled')), REVIEW_SKILL);
    const texts: Array<[string, string]> = [];
    for (const [name, path] of Object.entries(RULE_FILES)) {
      const file = join(folder, path);
      if (realpathSync(file) !== file) return { ok: false, reason: 'review-rules-read-failed' };
      texts.push([name, readFileSync(file, 'utf8')]);
    }
    return { ok: true, value: Object.fromEntries(texts) };
  } catch {
    return { ok: false, reason: 'review-rules-read-failed' };
  }
}

/** The packet's spec as the pull request has it, or no file when that commit holds none. */
function readSpec(context: ReviewContext, item: WorkItem, head: string): Result<Record<string, string>> {
  if (item.packetPath === null) return { ok: true, value: {} };
  const spec = context.readFile(head, `${item.packetPath}/spec.md`);
  if (spec.ok) return { ok: true, value: { 'spec.md': spec.value } };
  return PATH_NOT_IN_COMMIT.test(spec.detail ?? '') ? { ok: true, value: {} } : { ok: false, reason: 'spec-read-failed' };
}

/** What earlier reviews of this pull request asked to repair, each finding once, so a reviewer can tell what is still there. */
function earlierFindings(context: ReviewContext, itemId: string, head: string): Record<string, string> {
  const earlier = context.reviews.filter((review) => review.itemId === itemId && review.head !== head);
  const byKey = new Map(earlier.flatMap(({ findings }) => findings.filter(isBlocking)).map((finding) => [findingKey(finding), finding]));
  return byKey.size === 0 ? {} : { 'earlier-findings.json': `${JSON.stringify([...byKey.values()], null, 2)}\n` };
}

/** The ticket behind the change. The runtime puts this inside its untrusted block. */
async function promptOf(context: ReviewContext, item: WorkItem): Promise<Result<string>> {
  const kind = context.trackers.find((tracker) => item.source.startsWith(`${tracker.kind}-`))?.kind;
  const ticket = kind === undefined ? { ok: true as const, value: null } : await context.readTicket(kind, item.source.slice(kind.length + 1));
  if (!ticket.ok) return { ok: false, reason: 'ticket-read-failed' };
  const title = `Title: ${clipText(ticket.value?.title ?? item.title, CLIP_LIMITS.title)}`;
  const value = ticket.value === null ? title : [title, 'Description:', clipText(ticket.value.body, CLIP_LIMITS.body)].join('\n');
  return { ok: true, value };
}

async function proposalFor(context: ReviewContext, item: WorkItem, pull: PullRequest, botId: string): Promise<Proposal> {
  const { repository, limits } = context.profile;
  const head = item.headCommit;
  if (pull.headRepository?.toLowerCase() !== `${repository.owner}/${repository.name}`.toLowerCase()) return skip(item.id, 'fork-head');
  if (head === null || pull.headSha !== head) return skip(item.id, 'person-pushed');
  // An unfinished comment is the publisher's to finish.
  if (context.jobs.some((job) => job.mode === 'comment' && job.itemId === item.id && job.expectedHead === head)) return skip(item.id, 'head-reviewed');
  if (recordOf(context, item.id, head).failures.length >= FAILURES_MAX) return giveUp(item, 'review-failed-twice');

  const waiting = isWaitingForChecks(context, head);
  if (!waiting.ok) return skip(item.id, waiting.reason);
  if (waiting.value) return skip(item.id, 'checks-pending');

  const changes = readChanges(context, head);
  if (!changes.ok) return skip(item.id, 'diff-read-failed');
  const { from, files, lines } = changes.value;
  if (files.length > limits.maxDiffFiles || lines > limits.maxDiffLines) return giveUp(item, 'diff-too-large');
  const diff = context.diff(from, head);
  if (!diff.ok) return skip(item.id, 'diff-read-failed');
  const rules = readRules(context.skilledTree);
  if (!rules.ok) return skip(item.id, rules.reason);
  const spec = readSpec(context, item, head);
  if (!spec.ok) return skip(item.id, spec.reason);
  const prompt = await promptOf(context, item);
  if (!prompt.ok) return skip(item.id, prompt.reason);

  return {
    kind: 'start',
    itemId: item.id,
    botId,
    requestKey: `${item.id}:${head}:${item.attempt + 1}`,
    prompt: prompt.value,
    inputs: {
      'diff.patch': diff.value,
      'changed-files.txt': files.map((path) => `${path}\n`).join(''),
      ...rules.value,
      ...spec.value,
      ...earlierFindings(context, item.id, head),
    },
    workCommit: head,
    item: { kind: item.kind, source: item.source, title: item.title, url: item.url },
  };
}

async function propose(context: ReviewContext): Promise<Proposal[]> {
  const botId = Object.entries(context.profile.bots).find(([, bot]) => bot.rule === 'review')?.[0];
  if (botId === undefined) return [];
  const items = context.items.filter(({ id, state }) => id.startsWith(PULL_REQUEST_ITEM) && state === 'review');
  const open = context.openPullRequests;
  // A list that could not be read never counts as empty.
  if (!open.ok) return items.map(({ id }) => skip(id, 'pull-query-failed'));

  const proposals: Proposal[] = [];
  for (const item of items) {
    const pull = open.value.find(({ number }) => number === item.pullRequest);
    // The feeder ends the item of a pull request that is not open any more.
    if (pull !== undefined) proposals.push(await proposalFor(context, item, pull, botId));
  }
  return proposals;
}

// ───────────────────────────────────────────────────────────────────
// 7. ENDINGS
// ───────────────────────────────────────────────────────────────────

const ended = (state: ItemState, word: string, reason = ''): Ending => ({ state, word, reason });

/**
 * The head a run reviewed. Only an item with a head gets a review, and nobody
 * but the publisher changes it.
 */
const reviewedHead = (item: WorkItem): string => item.headCommit!;

/** A review without a usable answer. The item stays in `review`, because a failed check can still be repaired. */
function failedReview(context: RuleContext, item: WorkItem, runId: string | null, word: string, reason = ''): Ending {
  const known = recordOf(context, item.id, reviewedHead(item));
  // After a kill the same run is judged again. Runs without an id cannot be told apart, so each one counts.
  const isCounted = runId !== null && known.failures.some((failure) => failure.runId === runId);
  const failures = isCounted ? known.failures : [...known.failures, { runId, word }];
  return { ...ended('review', word, reason), review: { ...known, runId: runId ?? known.runId, failures } };
}

/** The ending of a completed run: a comment job for a usable review, else one failure more. */
function answered(context: ReviewContext, result: Extract<RuleResult, { kind: 'answer' }>): Ending {
  const { item, runId, workFolder, baseCommit } = result;
  const answer = result.answer ?? '';
  const line = parseResultLine(answer);
  // Here the reason of the line names what was wrong with it.
  if (line.word === 'failed') return failedReview(context, item, runId, line.reason);
  if (line.word === 'blocked') return failedReview(context, item, runId, line.word, line.reason);
  if (line.word !== 'done') return failedReview(context, item, runId, 'result-word-not-allowed', line.reason);

  const head = reviewedHead(item);
  const changes = readChanges(context, head);
  if (!changes.ok) return failedReview(context, item, runId, 'diff-read-failed', changes.detail);
  const parsed = parseReviewAnswer(answer, changes.value.files);
  if (!parsed.ok) return failedReview(context, item, runId, parsed.reason, parsed.detail);

  const { findings } = parsed.value;
  // The checks go first, because a long list is cut at its end.
  const notChecked = [...checkNotes(context, head), ...parsed.value.notChecked];
  return {
    ...ended('working', line.word, line.reason),
    review: { ...recordOf(context, item.id, head), runId, verdict: verdictOf(findings), findings, notChecked },
    job: {
      version: 1,
      // One finished run can then never make two jobs.
      id: runId,
      itemId: item.id,
      // A working item keeps its claim.
      botId: item.claim!.botId,
      runId,
      questionId: item.questionId,
      mode: 'comment',
      workFolder,
      baseCommit,
      expectedHead: head,
      pullRequest: item.pullRequest,
      text: renderReview({ head, findings, notChecked }),
      step: null,
      result: null,
    },
  };
}

function onResult(context: ReviewContext, result: RuleResult): Ending {
  const { item } = result;
  switch (result.kind) {
    case 'answer':
      return answered(context, result);
    case 'run-failed':
      return failedReview(context, item, result.runId, result.reason);
    case 'job':
      if (result.jobResult === 'commented') {
        // The record is stored before its job, so it holds the verdict by now.
        return ended('review', recordOf(context, item.id, reviewedHead(item)).verdict ?? result.jobResult);
      }
      // The old head stays unreviewed, and the next cycle looks at the new one.
      return ended(result.jobResult === 'head-moved' ? 'review' : 'failed', result.jobResult);
    // A question, a merge and a close mean the same for every item.
    default:
      return ticketRule.onResult(context, result);
  }
}

/** A head of an open pull request of the factory gives one review once its checks have ended. */
export const reviewRule: FactoryRule = { kind: 'review', propose, onResult };
