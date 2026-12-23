// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Ticket Rule
// ───────────────────────────────────────────────────────────────────
//
// When a ticket starts a run, what the bot is told about it and what each end
// of that run means for the item. The shapes every rule shares live here too.
// A rule only reads and proposes: the feeder claims, runs and writes, so the
// order of those steps has one owner. Trackers are read through their shared
// interface alone, so nothing here knows ClickUp from GitHub.

import { isSafeSegment } from '../../lib/state-root.js';
import { parseResultLine } from '../records.js';
import { CLIP_LIMITS, clipText } from '../tracker.js';

import type { Result } from '../../lib/repo-config.js';
import type { PullRequest } from '../github-client.js';
import type { BOT_RULES, FactoryProfile, TrackerProfile } from '../profile.js';
import type { ItemState, LastEnding, PublishJob, PublishResult, ReviewRecord, WorkItem } from '../records.js';
import type { Ticket, TicketComment, TrackerAdapter } from '../tracker.js';

// ───────────────────────────────────────────────────────────────────
// 1. SHARED RULE TYPES
// ───────────────────────────────────────────────────────────────────

/** What the feeder makes a new work item from. */
export interface ProposedItem {
  kind: string;
  source: string;
  title: string;
  url: string | null;
}

/** What one end of a run does to its item. */
export interface Ending {
  state: ItemState;
  word: string;
  reason: string;
  review?: ReviewRecord;
  /** While there is a job the state is `working`, and the job result brings the real ending. */
  job?: PublishJob;
}

/** One thing a rule wants done. */
export type Proposal =
  | {
      kind: 'start';
      itemId: string;
      botId: string;
      requestKey: string;
      prompt: string;
      /** Files for the job's input folder, by bare file name. */
      inputs: Record<string, string>;
      workCommit?: string;
      item: ProposedItem;
    }
  /** Nothing starts, and `status` shows why. */
  | { kind: 'skip'; itemId: string | null; reason: string }
  /** An item that ends without a run. */
  | { kind: 'end'; itemId: string; ending: Ending };

/** What a rule may read. Git reads are synchronous, so `onResult` can use them. */
export interface RuleContext {
  profile: FactoryProfile;
  /** One adapter for each tracker of the profile. */
  trackers: readonly TrackerAdapter[];
  /** For an item claimed again after a kill, as it was before that claim. */
  items: readonly WorkItem[];
  jobs: readonly PublishJob[];
  reviews: readonly ReviewRecord[];
  today: string;
  clock: () => Date;
  openPullRequests: Result<PullRequest[]>;
  diff(from: string, to: string): Result<string>;
  readFile(commit: string, path: string): Result<string>;
  readTicket(kind: TrackerProfile['kind'], id: string): Promise<Result<Ticket | null>>;
}

/** What happened to an item. `item` is the record as the feeder holds it. */
export type RuleResult = { item: WorkItem } & (
  | { kind: 'question' }
  /** A run that completed in `workFolder`. `answer` is null when none could be read. */
  | { kind: 'answer'; runId: string; workFolder: string; baseCommit: string; answer: string | null }
  /** `runId` is null when the run ended before it had one. The item may still name an older run. */
  | { kind: 'run-failed'; runId: string | null; reason: string }
  | { kind: 'job'; jobResult: PublishResult }
  | { kind: 'question-expired' }
  | { kind: 'question-withdrawn'; cause: string }
  | { kind: 'parked-changed' }
  | { kind: 'pull-request-merged' }
  | { kind: 'pull-request-closed' }
);

/** When work of one kind starts and how it ends. */
export interface FactoryRule {
  kind: (typeof BOT_RULES)[number];
  propose(context: RuleContext): Promise<Proposal[]>;
  onResult(context: RuleContext, result: RuleResult): Ending;
}

// ───────────────────────────────────────────────────────────────────
// 2. PROPOSALS
// ───────────────────────────────────────────────────────────────────

/** Endings of an attempt whose work reached a pull request, so there is nothing to tell the next one. */
const PUBLISHED_WORDS: readonly string[] = ['published', 'merged', 'pull-request-closed'];

const skip = (itemId: string | null, reason: string): Proposal => ({ kind: 'skip', itemId, reason });

/** Why an item may not be claimed again, or null when it may. */
function holdOn(item: WorkItem, openPullRequests: RuleContext['openPullRequests']): string | null {
  if (item.state === 'working') return 'item-working';
  // A waiting item keeps its claim only while a question is open.
  if (item.state === 'waiting' && item.claim !== null) return 'question-open';
  if (item.pullRequest !== null) {
    if (!openPullRequests.ok) return 'pull-requests-unknown';
    if (openPullRequests.value.some((pull) => pull.number === item.pullRequest)) return 'pull-request-open';
  }
  // A tracker that refuses the new state leaves the ticket triggered, which would start it forever.
  return item.lastEnding?.tracker === 'pending' ? 'tracker-pending' : null;
}

/** The ticket as the bot reads it. The runtime puts this inside its untrusted block. */
function promptOf(ticket: Ticket, comments: readonly TicketComment[], last: LastEnding | null): string {
  const allowed = comments
    .filter((comment) => comment.authorAllowed && !comment.fromSelf)
    .slice(0, CLIP_LIMITS.comments)
    .map((comment) => clipText(comment.body, CLIP_LIMITS.comment));
  const lines = [
    `Title: ${clipText(ticket.title, CLIP_LIMITS.title)}`,
    'Description:',
    clipText(ticket.body, CLIP_LIMITS.body),
    'Comments by allowed people:',
    allowed.join('\n---\n'),
  ];
  if (last !== null && !PUBLISHED_WORDS.includes(last.word)) {
    lines.push(`Last attempt: ${last.word}: ${clipText(last.reason, CLIP_LIMITS.reason)}`);
  }
  return lines.join('\n');
}

async function proposalFor(context: RuleContext, tracker: TrackerAdapter, ticket: Ticket, botId: string): Promise<Proposal> {
  const itemId = `${tracker.kind}-${ticket.id}`;
  // The id names a file, and the tracker chose it.
  if (!isSafeSegment(ticket.id) || !isSafeSegment(itemId)) return skip(null, 'item-id-unsafe');

  const item = context.items.find((known) => known.id === itemId);
  const hold = item === undefined ? null : holdOn(item, context.openPullRequests);
  if (hold !== null) return skip(itemId, hold);

  const allowed = await tracker.startAllowed(ticket);
  if (!allowed.ok) return skip(itemId, 'tracker-unknown');
  if (!allowed.value) return skip(itemId, 'author-not-allowed');
  const comments = await tracker.listComments(ticket.id);
  if (!comments.ok) return skip(itemId, 'tracker-unknown');

  return {
    kind: 'start',
    itemId,
    botId,
    requestKey: `${itemId}:${(item?.attempt ?? 0) + 1}`,
    prompt: promptOf(ticket, comments.value, item?.lastEnding ?? null),
    inputs: {},
    item: { kind: 'ticket', source: tracker.kind, title: ticket.title, url: ticket.url },
  };
}

async function propose(context: RuleContext): Promise<Proposal[]> {
  const botId = Object.entries(context.profile.bots).find(([, bot]) => bot.rule === 'ticket')?.[0];
  if (botId === undefined) return [];

  const proposals: Proposal[] = [];
  for (const tracker of context.trackers) {
    const tickets = await tracker.listTriggered();
    if (!tickets.ok) {
      // Every other failure may be gone in the next cycle. This one waits for a person.
      proposals.push(skip(null, tickets.reason === 'tracker-token-is-author' ? tickets.reason : 'tracker-unknown'));
      continue;
    }
    for (const ticket of tickets.value) proposals.push(await proposalFor(context, tracker, ticket, botId));
  }
  return proposals;
}

// ───────────────────────────────────────────────────────────────────
// 3. ENDINGS
// ───────────────────────────────────────────────────────────────────

const ended = (state: ItemState, word: string, reason = ''): Ending => ({ state, word, reason });

/** The ending of a completed run, by the last line of its answer. */
function answered(result: Extract<RuleResult, { kind: 'answer' }>): Ending {
  const { item, runId, workFolder, baseCommit } = result;
  const line = parseResultLine(result.answer ?? '');
  switch (line.word) {
    case 'done':
      return {
        ...ended('working', 'done', line.reason),
        job: {
          version: 1,
          // One finished run can then never make two jobs.
          id: runId,
          itemId: item.id,
          // A working item keeps its claim.
          botId: item.claim!.botId,
          runId,
          questionId: item.questionId,
          mode: 'open',
          workFolder,
          baseCommit,
          expectedHead: null,
          pullRequest: null,
          text: line.reason,
          step: null,
          result: null,
        },
      };
    case 'no-change':
      return ended('review', line.word, line.reason);
    case 'blocked':
    case 'red-base':
      return ended('waiting', line.word, line.reason);
    case 'rejected':
    case 'gave-up':
      return ended('failed', line.word, line.reason);
    // Only the fixer may call a failure flaky.
    case 'flaky':
      return ended('failed', 'result-word-not-allowed', line.reason);
    // Here the reason of the line names what was wrong with it.
    case 'failed':
      return ended('failed', line.reason);
  }
}

function onResult(_context: RuleContext, result: RuleResult): Ending {
  switch (result.kind) {
    case 'question':
      return ended('waiting', 'question');
    case 'answer':
      return answered(result);
    case 'run-failed':
      return ended('failed', result.reason);
    case 'job':
      return ended(result.jobResult === 'published' ? 'review' : 'failed', result.jobResult);
    case 'question-expired':
    case 'parked-changed':
      return ended('failed', result.kind);
    // A switched-off bot can be switched on again, so its question only holds.
    case 'question-withdrawn':
      return ended(result.cause === 'bot-disabled' ? 'waiting' : 'failed', result.kind, result.cause);
    case 'pull-request-merged':
      return ended('done', 'merged');
    case 'pull-request-closed':
      return ended('failed', result.kind);
  }
}

/** A ticket in its trigger state, written by people who may start work, gives one run. */
export const ticketRule: FactoryRule = { kind: 'ticket', propose, onResult };
