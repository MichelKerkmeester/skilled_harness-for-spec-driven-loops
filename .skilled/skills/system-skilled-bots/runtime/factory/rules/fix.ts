// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Fix Rule
// ───────────────────────────────────────────────────────────────────
//
// When a failed check or a blocking finding starts a repair of an open pull
// request, and what each end of that repair means. Failed checks and findings
// share one count per pull request, so the two cannot take turns without end.
// Whatever a further repair could not settle goes to a person, and the item
// then leaves the state this rule looks at.

import { isProtectedPath } from '../diff-guard.js';
import { parseResultLine } from '../records.js';
import { CLIP_LIMITS, clipText } from '../tracker.js';
import { findingKey, isWaitingForChecks, verdictOf } from './review.js';
import { ticketRule } from './ticket.js';

import type { Result } from '../../lib/repo-config.js';
import type { CommitChecks, PullRequest } from '../github-client.js';
import type { ItemState, ReviewRecord, WorkItem } from '../records.js';
import type { Finding, ReviewContext } from './review.js';
import type { Ending, FactoryRule, Proposal, RuleContext, RuleResult } from './ticket.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** What CI said about one failed check. `log` is the end of its log, cut by the reader. */
export interface CheckDetails {
  summary: string;
  log: Result<string>;
}

/** What this rule reads beside the context of the review rule. */
export interface FixContext extends ReviewContext {
  /** The check suites of a commit. A workflow that never started shows only here and has no check run. */
  checkSuites(commit: string): Promise<Result<ReadonlyArray<{ conclusion: string | null }>>>;
  /** The names of the checks a branch requires, empty when it requires none. */
  requiredChecks(branch: string): Promise<Result<readonly string[]>>;
  /** The details of the failed check of this name on a commit. */
  checkDetails(commit: string, name: string): Promise<Result<CheckDetails>>;
}

const PULL_REQUEST_ITEM = 'pr-';
const FAILED_CONCLUSIONS: readonly string[] = ['failure', 'timed_out'];
/** GitHub gives a status `error` when the service behind it broke, and a merge on that would rest on nothing. */
const FAILED_STATES: readonly string[] = ['failure', 'error'];
const WORK_COMMIT_REFUSED = 'work-commit-';
const NUMSTAT_ENTRY = /^(?:\d+|-)\t(?:\d+|-)\t([^]+)$/;
const SHORT_COMMIT = 7;

// ───────────────────────────────────────────────────────────────────
// 2. REVIEWS OF A HEAD
// ───────────────────────────────────────────────────────────────────

/** The review of one head, or undefined while no run gave it a verdict. */
const reviewOf = (context: RuleContext, itemId: string, head: string | null): ReviewRecord | undefined =>
  context.reviews.find((review) => review.itemId === itemId && review.head === head && review.verdict !== null);

/** The findings of a head that have to be repaired before a merge. */
const blockersOf = (review: ReviewRecord | undefined): Finding[] =>
  (review?.findings ?? []).filter((finding) => verdictOf([finding]) === 'changes-requested');

/**
 * A blocking finding that the last published fix was asked to repair and that
 * is still there. A missing record leaves the question open, and the count
 * then ends the loop.
 */
function survivor(context: RuleContext, itemId: string, blockers: readonly Finding[]): Finding | undefined {
  // A run id starts with its time, so the highest one is the last.
  const lastFix = context.jobs
    .filter((job) => job.itemId === itemId && job.mode === 'update' && job.result === 'published')
    .sort((a, b) => (a.id < b.id ? -1 : 1))
    .at(-1);
  if (lastFix === undefined) return undefined;
  const before = new Set(blockersOf(reviewOf(context, itemId, lastFix.baseCommit)).map(findingKey));
  return blockers.find((finding) => before.has(findingKey(finding)));
}

/** An ending that goes to a person. It says when nobody reviewed the last head, or the person would take it for reviewed. */
function handedOver(context: RuleContext, item: WorkItem, word: string, reason = ''): Ending {
  const isReviewed = item.headCommit === null || reviewOf(context, item.id, item.headCommit) !== undefined;
  const note = isReviewed ? '' : `The last head ${item.headCommit?.slice(0, SHORT_COMMIT)} has no review.`;
  return { state: 'failed', word, reason: [reason, note].filter((line) => line !== '').join('\n') };
}

// ───────────────────────────────────────────────────────────────────
// 3. PROPOSALS
// ───────────────────────────────────────────────────────────────────

const skip = (itemId: string, reason: string): Proposal => ({ kind: 'skip', itemId, reason });

/** The failed checks that count, by name: the required ones when the base branch has any, else all. */
async function failedChecks(context: FixContext, { runs, statuses }: CommitChecks, base: string): Promise<Result<string[]>> {
  const failed = new Set([
    ...runs.filter(({ conclusion }) => conclusion !== null && FAILED_CONCLUSIONS.includes(conclusion)).map(({ name }) => name),
    ...statuses.filter(({ state }) => FAILED_STATES.includes(state)).map(({ context: name }) => name),
  ]);
  if (failed.size === 0) return { ok: true, value: [] };
  const required = await context.requiredChecks(base);
  // A token without that right never gets the list, and waiting for it would leave every failed check alone.
  if (!required.ok && required.reason !== 'github-permission-missing') return required;
  const names = required.ok ? required.value : [];
  return { ok: true, value: [...failed].filter((name) => names.length === 0 || names.includes(name)) };
}

/** The first path the pull request changes that no bot may touch, or null. */
function protectedChange(context: FixContext, head: string): Result<string | null> {
  const base = context.mergeBase(head);
  if (!base.ok) return base;
  const counts = context.numstat(base.value.trim(), head);
  if (!counts.ok) return counts;
  for (const entry of counts.value.split('\0').filter((text) => text !== '')) {
    const path = NUMSTAT_ENTRY.exec(entry)?.[1];
    if (path === undefined) return { ok: false, reason: 'diff-read-failed' };
    if (isProtectedPath(path, context.profile.protectedPaths)) return { ok: true, value: path };
  }
  return { ok: true, value: null };
}

/** One failed check as the bot reads it. A part that could not be read is left out, because the name alone is worth a try. */
async function describeCheck(context: FixContext, head: string, name: string): Promise<string> {
  const details = await context.checkDetails(head, name);
  const lines = [`Check: ${name}`];
  if (details.ok) {
    const { summary, log } = details.value;
    lines.push('Summary:', clipText(summary, CLIP_LIMITS.body));
    if (log.ok) lines.push('End of the log:', log.value);
  }
  return `${lines.join('\n')}\n`;
}

async function proposalFor(context: FixContext, item: WorkItem, pull: PullRequest, botId: string): Promise<Proposal | null> {
  const { repository, limits } = context.profile;
  const end = (word: string, reason = ''): Proposal => ({ kind: 'end', itemId: item.id, ending: handedOver(context, item, word, reason) });
  const head = item.headCommit;
  if (pull.headRepository?.toLowerCase() !== `${repository.owner}/${repository.name}`.toLowerCase()) return end('fork-head');
  if (head === null || pull.headSha !== head) return end('person-pushed');

  const checks = context.checks.get(head);
  const waiting = isWaitingForChecks(context, head);
  const suites = await context.checkSuites(head);
  if (checks === undefined || !checks.ok || !waiting.ok || !suites.ok) return skip(item.id, 'checks-read-failed');
  // Before the wait, because such a workflow may leave no check that could ever end.
  if (suites.value.some(({ conclusion }) => conclusion === 'startup_failure')) return end('blocked', 'workflow-file');
  if (waiting.value) return skip(item.id, 'checks-pending');

  const failed = await failedChecks(context, checks.value, pull.baseRef);
  if (!failed.ok) return skip(item.id, 'checks-read-failed');
  const review = reviewOf(context, item.id, head);
  const blockers = blockersOf(review);
  if (failed.value.length === 0) {
    if (blockers.length === 0) return null;
    const survived = survivor(context, item.id, blockers);
    if (survived !== undefined) return end('finding-survived', survived.title);
  }
  if (item.fixAttempts >= limits.fixAttempts) return end('fix-attempts-spent');
  const isProtected = protectedChange(context, head);
  if (!isProtected.ok) return skip(item.id, 'diff-read-failed');
  if (isProtected.value !== null) return end('protected-path-in-branch', isProtected.value);

  const inputs: Record<string, string> = {};
  // Numbered, because the name of a check is no safe file name.
  for (const [index, name] of failed.value.entries()) inputs[`failed-check-${index + 1}.txt`] = await describeCheck(context, head, name);
  if (blockers.length > 0) inputs['findings.json'] = `${JSON.stringify(review?.findings, null, 2)}\n`;
  return {
    kind: 'start',
    itemId: item.id,
    botId,
    requestKey: `${item.id}:${head}:${item.attempt + 1}`,
    prompt: `Repair pull request ${pull.number}: ${clipText(item.title, CLIP_LIMITS.title)}`,
    inputs,
    workCommit: head,
    item: { kind: item.kind, source: item.source, title: item.title, url: item.url },
  };
}

async function propose(context: FixContext): Promise<Proposal[]> {
  const botId = Object.entries(context.profile.bots).find(([, bot]) => bot.rule === 'fix')?.[0];
  if (botId === undefined) return [];
  const items = context.items.filter(({ id, state }) => id.startsWith(PULL_REQUEST_ITEM) && state === 'review');
  const open = context.openPullRequests;
  // A list that could not be read never counts as empty.
  if (!open.ok) return items.map(({ id }) => skip(id, 'pull-query-failed'));

  const proposals: Proposal[] = [];
  for (const item of items) {
    const pull = open.value.find(({ number }) => number === item.pullRequest);
    // The feeder reads a pull request that is not open any more and ends its item as merged or closed.
    const proposal = pull === undefined ? null : await proposalFor(context, item, pull, botId);
    if (proposal !== null) proposals.push(proposal);
  }
  return proposals;
}

// ───────────────────────────────────────────────────────────────────
// 4. ENDINGS
// ───────────────────────────────────────────────────────────────────

/** An ending no person is told about. In `review` the item stays in this rule's reach, so the next cycle may use the next attempt. */
const ended = (state: ItemState, word: string, reason = ''): Ending => ({ state, word, reason });

/** The ending of a completed run, by the last line of its answer. */
function answered(context: RuleContext, result: Extract<RuleResult, { kind: 'answer' }>): Ending {
  const { item, runId, workFolder } = result;
  const line = parseResultLine(result.answer ?? '');
  // Here the reason of the line names what was wrong with it.
  if (line.word === 'failed') return ended('review', line.reason);
  if (line.word !== 'done') return handedOver(context, item, line.word, line.reason);

  // A working item keeps its claim, and this rule claims none without a commit.
  const { botId, workCommit } = item.claim!;
  return {
    ...ended('working', line.word, line.reason),
    job: {
      version: 1,
      // One finished run can then never make two jobs.
      id: runId,
      itemId: item.id,
      botId,
      runId,
      questionId: item.questionId,
      mode: 'update',
      workFolder,
      // The tree was made at the head, so the edits are judged against it and not against the base branch.
      baseCommit: workCommit!,
      expectedHead: workCommit,
      pullRequest: item.pullRequest,
      text: line.reason,
      step: null,
      result: null,
    },
  };
}

/** What a decided job is called when a repair brought it. Every other result keeps its word. */
const JOB_WORDS: Readonly<Record<string, string>> = Object.freeze({ 'nothing-to-publish': 'no-change', 'head-moved': 'person-pushed' });

function onResult(context: RuleContext, result: RuleResult): Ending {
  const { item } = result;
  switch (result.kind) {
    case 'answer':
      return answered(context, result);
    case 'run-failed':
      // Another attempt would meet the same commit.
      return result.reason.startsWith(WORK_COMMIT_REFUSED) ? handedOver(context, item, result.reason) : ended('review', result.reason);
    case 'job':
      if (result.jobResult === 'published') return ended('review', result.jobResult);
      return handedOver(context, item, JOB_WORDS[result.jobResult] ?? result.jobResult);
    // Nobody is told about a closed pull request, so it needs no word on its review.
    case 'pull-request-closed':
      return ticketRule.onResult(context, result);
    // A question and a merge mean the same for every item.
    default: {
      const ending = ticketRule.onResult(context, result);
      return ending.state === 'failed' ? handedOver(context, item, ending.word, ending.reason) : ending;
    }
  }
}

/** A failed check or a blocking finding on a pull request of the factory gives one repair, up to the limit. */
export const fixRule: FactoryRule = { kind: 'fix', propose, onResult };
