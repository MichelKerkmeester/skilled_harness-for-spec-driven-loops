// ───────────────────────────────────────────────────────────────────
// MODULE: Answer a Needs-You Item
// ───────────────────────────────────────────────────────────────────
//
// `bots answer` is how a parked run continues: it records the operator's
// answer on the item, then enqueues one `resume` request keyed by the item
// id, then advances the generation stamp. The answer is written before the
// enqueue, so by the time any drain claims the request the item no longer
// holds the bot and the resumed run is not refused. A crash between the two
// leaves an answered item with no request, and running the same answer again
// sends the request; because the key is the item id, sending it twice stores
// it once. The answer is checked for secret literals before it is stored,
// because it reaches the resumed run's prompt. An answer given with the
// no-resume option records the answer, writes the request id the resume would
// have had and queues nothing. A review item asks about a fact or a proposed
// skill rather than the bot's work, so its answer settles it in place and
// queues no run. A confirmed skill proposal also installs its reviewed draft
// into the bots-owned skill folder, and a draft over the budget or still
// holding its placeholder description refuses before the answer is written,
// so such a draft leaves the item open and writes nothing.
//
// The answer carries the name of whoever gave it and a scope of once or deny,
// and the parked run's record is stamped with that same name so a reader of
// the run learns who answered it. The name is resolved here from the argument
// the caller passes, never from a terminal, so a channel daemon or a test
// answers with no tty in sight. The answer writes its scope, its actor and its
// instant on the item's grant in the same write, and the no-resume option
// drops a resume still queued for the item. The scope always approves the item
// once and also writes a standing grant for the item's bot and action kind,
// which ends after the hours the caller names. It is refused on any item the
// question gate did not raise, so a review item, a fatigue question or a
// choice question never gains a grant, and the grant is written before the
// answer, so a refused grant leaves the item open. When the answer or its
// request cannot be written after it, both are taken away again, so a refusal
// never leaves a permission behind.
//
// A yes to an approval is the word approve or yes and nothing else, so
// `No, push it to a branch instead` is never stored as one. Nobody may say yes
// to an action with a hidden part, and a chat may only say yes to what its own
// message held whole. A question that asked for an answer takes any words and
// approves nothing.
//
// A run that asked several questions takes one answer entry per question in a
// single submit. The entries are stored whole in the same write that stores the
// joined answer text with the one resume request queued once for the set.
// A reader then never sees half a set answered. A single text for a set of
// questions is refused because it would leave later questions without an answer
// while looking complete.
//
// `takeBackAnswer` is the way back until the new run has started. It takes the
// waiting request by the rename a drain claims it with, so either the question
// is open again or the run goes on, never both.
//
// The item and the queue are found under `resolveEnv` when it is given; the
// secret check reads `env`. A library caller passes the job's environment
// from the installer's `jobEnv` as `resolveEnv`, so the answer and its
// request land where the scheduled jobs read them.

import { unlinkSync } from 'node:fs';
import { join } from 'node:path';

import { classifyAction, clipAction } from './action-kind.js';
import { resolveActor } from './actor.js';
import { decideApproval, grantScopeFor, isNoAnswer } from './approval-ladder.js';
import { approvalText } from './approval-text.js';
import { approvalQuestionOf } from './channel-approval.js';
import { isApprover } from './channel-link.js';
import { checkPromptBudget, collectAllKnownSecrets, findSecretLiteral } from './dispatch.js';
import { checkCandidateAnswer, settleCandidateAnswer } from './fixture-candidate.js';
import { appendMemoryEntry, botMemoryFile, checkMemoryAppend, readMemoryFile } from './memory.js';
import { acquireItemLock, ANSWER_SCOPES, ANSWER_TEXT_MAX, answersOf, approvalKindOf, asksSeveral, batchAnswerFault, batchAnswerText, batchSecretTexts, buildResumedPrompt, isAnswerOrigin, isFatigueItem, itemAction, itemAsks, itemKind, needsYouState, normalizeAnswer, readNeedsYouItem, releaseItemLock, withdrawnCause, writeNeedsYouItem } from './needs-you.js';
import { isMaskedAction } from './question-kind.js';
import { ANSWER_SOURCE, buildRequest, requestIdFor } from './request-record.js';
import { dropClaim, enqueueRequest, forgetSeenMarker, listInbox, queueContext, queueFolders, releaseClaim, requestAwaitingRequeue, takeWaitingRequest } from './request-queue.js';
import { runChange } from './run-changes.js';
import { insideBotRun } from './run-control.js';
import { readRunRecord, writeRunRecord } from './run-record.js';
import { checkProposalDraft, claimProposalAnswer, DEFAULT_SKILLED_TREE, installProposalDraft, settleProposalAnswer } from './skill-proposal.js';
import { readTicketState, refuseTicketProposal } from './ticket-proposals.js';
import { checkPermissionAsk, clearAnsweredBy, endPermissionsOf, reopenAnswered, standingPlace } from './standing-permission.js';
import { BYPASS_MAX_HOURS, GRANT_MAX_HOURS, identityStatePaths, isSafeSegment, parseGrantTarget, revokeStandingGrant, writeBypassGrant, writeGenerationStamp, writeStandingGrant } from './state-root.js';

import type { ActionKind } from './action-kind.js';
import type { ApprovalChange } from './approval-text.js';
import type { ChannelName } from './channel.js';
import type { KnownSecrets } from './dispatch.js';
import type { MemoryEntryInput } from './memory.js';
import type { AnswerOrigin, AnswerScope, NeedsYouGrant, NeedsYouItem, NormalizedAnswer, ParkedAnswer } from './needs-you.js';
import type { Result } from './repo-config.js';
import type { EnqueueResult } from './request-queue.js';
import type { InstalledSkill } from './skill-proposal.js';
import type { BypassGrant, GrantBinding, GrantTarget, StandingGrant } from './state-root.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES
// ───────────────────────────────────────────────────────────────────

/** Where an answer came from. A chat answer is checked against the roster, and the host's terminal is its own authority. */
export type AnswerSurface = 'terminal' | 'channel';

/** Every surface an answer may name. */
export const ANSWER_SURFACES: readonly AnswerSurface[] = ['terminal', 'channel'];

/** The scope that approves the item once and gives its bot a standing grant for the item's action kind. */
export const STANDING_SCOPE = 'always';

/**
 * The scope that approves the item once and gives its bot a bypass: every later option-free question it asks is
 * approved until the bypass ends, except a payment and one about an ungated kind, which still ask each time.
 */
export const BYPASS_SCOPE = 'bypass';

/** The longest an answer may hold its run back, in seconds. */
export const HOLD_MAX_SECONDS = 60;

/** The words that approve an action. Any other text could be a no in disguise. */
export const YES_WORDS: readonly string[] = ['approve', 'yes'];

/** The arguments one answer takes. */
export interface AnswerInput {
  checkoutRoot: string;
  /** The Skilled tree whose `.skilled/bot-skills` holds a skill proposal's target, the root the loader reads. Absent means the tree this runtime ships in. */
  skilledTree?: string;
  itemId: string;
  /** The words of one answer. Left out when `answers` is given. */
  text?: string;
  /** The whole set of answers to a batch, one per question. */
  answers?: ParkedAnswer[];
  env?: NodeJS.ProcessEnv;
  /** The environment identity and the state root are resolved under; defaults to `env`. */
  resolveEnv?: NodeJS.ProcessEnv;
  now?: Date;
  /** The name to record as the answer's by, as --as or a channel gives it. Absent means the OS user. */
  actor?: string | null;
  /** True when the call runs under a scheduled fire, so the pinned operator may be the actor. */
  scheduled?: boolean;
  /**
   * The surface the answer came from, required with no default. terminal and channel:<name> are also stored on the
   * answer. Bare channel is checked as a chat answer and stores no surface. On channel an absent, unreadable or empty
   * roster refuses the answer, and on terminal it refuses nothing. A present roster must name the actor on both.
   */
  surface: AnswerSurface | AnswerOrigin;
  /**
   * Once, deny, always or bypass. The scope given always stands, whatever the text says. Absent records once, never an
   * allow beyond this run, and deny for the word deny or a chat's own NO. Always records once and writes a standing grant for the
   * item's kind; bypass records once and writes a bypass for the item's bot. Both come from the terminal only.
   */
  scope?: AnswerScope | typeof STANDING_SCOPE | typeof BYPASS_SCOPE;
  /** How many hours a standing grant or a bypass lasts, a whole number from 1 to `GRANT_MAX_HOURS`, or to `BYPASS_MAX_HOURS` for a bypass. Read only with the scope always or bypass. */
  expires?: number | null;
  /**
   * The one place the standing grant is narrowed to, as `recipient:<email or @handle>`,
   * `channel:#<name>` or `domain:<host>`. Read only with the scope always, and
   * required there for a send, a share or a post; absent on another kind gives a grant that covers every action of it.
   */
  target?: string | null;
  /** How many seconds the new run waits before it may start, 0 to `HOLD_MAX_SECONDS`, so the answer can be taken back in time. Absent means it starts at once. */
  hold?: number | null;
  /** SHA-256 of the skill draft or the test file the person read. A confirm is refused when the file holds other bytes now. */
  shown?: string | null;
  /**
   * When the stored answer was given, for a caller that queues the resume of an answer it did not give itself. The call
   * is refused as `item-answer-changed` when another answer or none is stored by then, so a copy read earlier can never
   * bring back an answer a person took back.
   */
  storedAt?: string;
  /** False records the answer and queues nothing. Absent or true queues the resume. */
  resume?: boolean;
  /** Replaces the queue write; only tests use it. */
  enqueue?: typeof enqueueRequest;
}

/** The arguments one take back takes. They mean what they mean on an answer. */
export type TakeBackInput = Pick<AnswerInput, 'checkoutRoot' | 'itemId' | 'env' | 'resolveEnv' | 'now' | 'actor' | 'scheduled' | 'surface'>;

/**
 * What a take back came to: the question is open again, the new run was started before it could be stopped, or the
 * question ran out of time while its answer waited, so nothing starts.
 */
export type TakeBackResult = 'reopened' | 'already-started' | 'expired';

/** What an answer returns. */
export interface AnswerResult {
  /** `reviewed` means the answer was recorded and no resume was queued. */
  status: EnqueueResult['status'] | 'reviewed';
  requestId: string;
  itemId: string;
  /** The review kind that settled the item, such as memory-proposal. Null when no review kind did. */
  kind: string | null;
  /** The skill a confirmed proposal installed, absent for every other answer. */
  installedSkill?: InstalledSkill;
  /** The ticket proposal a confirmed ticket-proposal answer still has to post, absent for every other answer. */
  ticketConfirm?: { botId: string; proposalId: string };
  /** The standing grant an answer with the scope always wrote, or the bypass one with the scope bypass wrote, absent for every other answer. */
  grant?: StandingGrant | BypassGrant;
}

// ───────────────────────────────────────────────────────────────────
// 2. REVIEW KINDS
// ───────────────────────────────────────────────────────────────────

/** The answers a NO reads as. On a review item each one records the scope deny. */
const REVIEW_NO = new Set(['reject', 'deny', 'no', 'n']);

/** What one answer settles a review item to. */
type ReviewVerdict = 'confirm' | 'reject';

interface ReviewContext {
  stateRoot: string;
  identity: string;
  known: KnownSecrets;
  skilledTree: string;
  /** The digest of the draft or the test file the person read, null when the caller named none. */
  shown: string | null;
}

/**
 * One kind of review item. The claim reads the answer before anything is written, so a text the
 * kind does not take leaves the item open. The precheck and the settle run around the answer's
 * write: the precheck refuses before the write so a refusal leaves the item open, and the settle
 * applies the effect after it, checking first whether the effect already landed.
 */
interface ReviewKind {
  kind: string;
  /** True when no chat message holds the text a confirm puts in place, so no chat may confirm it. */
  isTextUnseenInChat: boolean;
  claim(item: NeedsYouItem, text: string): Result<{ verdict: ReviewVerdict; scope: AnswerScope }>;
  precheck(context: ReviewContext, item: NeedsYouItem, verdict: ReviewVerdict, by: string | null, now: Date): Result<null>;
  settle(context: ReviewContext, item: NeedsYouItem, verdict: ReviewVerdict, by: string | null, now: Date): Result<InstalledSkill | null>;
}

/**
 * The entry a confirmed proposal appends. The validator guarantees the three
 * proposal fields on this kind, so they are asserted rather than defaulted.
 * The entry also names the proposing run by id, so a reader of the memory file
 * learns which run raised the fact.
 */
function proposalEntry(item: NeedsYouItem, by: string | null, now: Date): MemoryEntryInput {
  return {
    type: item.proposalType as MemoryEntryInput['type'],
    date: now.toISOString().slice(0, 10),
    actor: by ?? 'unknown',
    source: `bot:${item.proposalBotId} (run ${item.runId})`,
    text: item.proposalFact as string,
    runId: item.runId,
  };
}

/**
 * Whether a confirm already landed. The source names the proposing run, so one
 * entry per run tells whether the append happened.
 */
function landed(path: string, source: string): boolean {
  return readMemoryFile(path).entries.some((entry) => entry.source === source);
}

/** What a caller passed, ready to stand before a full stop in a refusal. */
function shownInput(value: unknown, none: string): string {
  const text = value === undefined || value === null ? '' : String(value).trim().replace(/[.\s]+$/, '');
  return text === '' ? none : text;
}

/** A memory proposal: confirm appends the fact to the proposing bot's file, reject appends nothing. */
const MEMORY_PROPOSAL_REVIEW: ReviewKind = {
  kind: 'memory-proposal',
  isTextUnseenInChat: false,
  claim(item, text) {
    const t = text.trim().toLowerCase();
    if (t === 'confirm') return { ok: true, value: { verdict: 'confirm', scope: 'once' } };
    if (REVIEW_NO.has(t)) return { ok: true, value: { verdict: 'reject', scope: 'deny' } };
    return { ok: false, reason: 'review-answer-invalid', detail: `${shownInput(text, 'no answer given')}. Answer confirm or reject and try again` };
  },
  precheck(context, item, verdict, by, now) {
    if (verdict === 'reject') return { ok: true, value: null };
    const path = botMemoryFile(context.stateRoot, context.identity, item.proposalBotId as string);
    if (!path.ok) return path;
    const entry = proposalEntry(item, by, now);
    if (landed(path.value, entry.source)) return { ok: true, value: null };
    const secret = findSecretLiteral(item.proposalFact as string, context.known);
    if (secret !== null) return { ok: false, reason: 'memory-secret', detail: `${secret.name}. Reject this proposal, because the bot has to propose the fact again without the secret value` };
    const checked = checkMemoryAppend(path.value, entry, { botId: item.proposalBotId });
    if (!checked.ok) return checked;
    return { ok: true, value: null };
  },
  settle(context, item, verdict, by, now) {
    if (verdict === 'reject') return { ok: true, value: null };
    const path = botMemoryFile(context.stateRoot, context.identity, item.proposalBotId as string);
    if (!path.ok) return path;
    const entry = proposalEntry(item, by, now);
    // The settle repeats the precheck because the file can fill between the two.
    if (landed(path.value, entry.source)) return { ok: true, value: null };
    const secret = findSecretLiteral(item.proposalFact as string, context.known);
    if (secret !== null) return { ok: false, reason: 'memory-secret', detail: `${secret.name}. Reject this proposal, because the bot has to propose the fact again without the secret value` };
    const appended = appendMemoryEntry(path.value, entry, { botId: item.proposalBotId });
    if (!appended.ok) return appended;
    return { ok: true, value: null };
  },
};

/**
 * A skill proposal: the answer records the decision beside the proposal and queues no run. The pin
 * is checked before the answer is written, so a target that changed since the proposal read it
 * refuses with the item still open. A proposal that does not read is no proposal, so the answer
 * still lands and settles nothing rather than refusing every answer on the item. A confirmed
 * proposal installs its reviewed draft into the bots-owned skill folder, and a draft over the
 * budget or still holding its placeholder description refuses before the answer is written, so
 * the item stays open and nothing is written. A reject needs no rewrite, so it is never refused.
 */
const SKILL_PROPOSAL_REVIEW: ReviewKind = {
  kind: 'skill-proposal',
  isTextUnseenInChat: true,
  claim(item, text) {
    const t = text.trim().toLowerCase();
    if (t === 'confirm') return { ok: true, value: { verdict: 'confirm', scope: 'once' } };
    if (REVIEW_NO.has(t)) return { ok: true, value: { verdict: 'reject', scope: 'deny' } };
    return { ok: false, reason: 'review-answer-invalid', detail: `${shownInput(text, 'no answer given')}. Answer confirm or reject and try again` };
  },
  precheck(context, item, verdict) {
    const claimed = claimProposalAnswer({ stateRoot: context.stateRoot, identity: context.identity, skilledTree: context.skilledTree, item });
    if (!claimed.ok) return claimed;
    // A confirmed draft is checked before the answer is written, its size and its description among the rest, so a refusal leaves the item open.
    if (verdict === 'confirm') {
      const checked = checkProposalDraft({ stateRoot: context.stateRoot, identity: context.identity, known: context.known, skilledTree: context.skilledTree, item, shown: context.shown });
      if (!checked.ok) return checked;
    }
    return { ok: true, value: null };
  },
  settle(context, item, verdict) {
    const settled = settleProposalAnswer({ stateRoot: context.stateRoot, identity: context.identity, item, decision: verdict });
    if (!settled.ok) return settled;
    if (verdict === 'reject') return { ok: true, value: null };
    const installed = installProposalDraft({ stateRoot: context.stateRoot, identity: context.identity, known: context.known, skilledTree: context.skilledTree, item, shown: context.shown });
    if (!installed.ok) return installed;
    return { ok: true, value: installed.value };
  },
};

/**
 * A fixture candidate: the answer promotes or retires the candidate and queues no run. A damaged
 * candidate refuses before the answer is written so the item stays open and the file is reported.
 */
const FIXTURE_CANDIDATE_REVIEW: ReviewKind = {
  kind: 'fixture-candidate',
  isTextUnseenInChat: true,
  claim(item, text) {
    const t = text.trim().toLowerCase();
    if (t === 'confirm') return { ok: true, value: { verdict: 'confirm', scope: 'once' } };
    if (REVIEW_NO.has(t)) return { ok: true, value: { verdict: 'reject', scope: 'deny' } };
    return { ok: false, reason: 'review-answer-invalid', detail: `${shownInput(text, 'no answer given')}. Answer confirm or reject and try again` };
  },
  precheck(context, item, verdict) {
    // Only a yes is for the text that was read, so a no still lands on a test that changed.
    const shown = verdict === 'confirm' ? context.shown : null;
    const checked = checkCandidateAnswer({ stateRoot: context.stateRoot, identity: context.identity, item, shown });
    if (!checked.ok) return checked;
    return { ok: true, value: null };
  },
  settle(context, item, verdict) {
    const shown = verdict === 'confirm' ? context.shown : null;
    const settled = settleCandidateAnswer({ stateRoot: context.stateRoot, identity: context.identity, item, decision: verdict, shown });
    if (!settled.ok) return settled;
    return { ok: true, value: null };
  },
};

/**
 * A ticket proposal: the answer records the decision beside the proposal and queues no run. A
 * confirm is checked against the proposal's state before the answer is written, so a proposal
 * already attempted refuses with the item still open. The ClickUp call itself runs after the
 * answer, in the operator process, through the ticketConfirm the result carries. A reject
 * stores the refused title, and a proposal that no longer reads settles nothing.
 */
const TICKET_PROPOSAL_REVIEW: ReviewKind = {
  kind: 'ticket-proposal',
  isTextUnseenInChat: true,
  claim(item, text) {
    const t = text.trim().toLowerCase();
    if (t === 'confirm') return { ok: true, value: { verdict: 'confirm', scope: 'once' } };
    if (REVIEW_NO.has(t)) return { ok: true, value: { verdict: 'reject', scope: 'deny' } };
    return { ok: false, reason: 'review-answer-invalid', detail: `${shownInput(text, 'no answer given')}. Answer confirm or reject and try again` };
  },
  precheck(context, item, verdict) {
    if (verdict === 'reject') return { ok: true, value: null };
    const proposalId = item.ticketProposalId;
    if (typeof proposalId !== 'string') return { ok: false, reason: 'ticket-proposal-unknown', detail: 'the item names no proposal' };
    const read = readTicketState(context.stateRoot, context.identity, item.botId);
    if (!read.ok) return read;
    const proposal = read.value === null ? undefined : read.value.proposals.find((entry) => entry.id === proposalId);
    if (proposal === undefined) return { ok: false, reason: 'ticket-proposal-unknown', detail: proposalId };
    if (proposal.status === 'sending' || proposal.status === 'unconfirmed') {
      return {
        ok: false,
        reason: 'ticket-already-attempted',
        detail: `${proposalId} is ${proposal.status}. Run bots tickets resolve ${item.botId} ${proposalId} --created <task-id> or --not-created`,
      };
    }
    if (proposal.status === 'refused') return { ok: false, reason: 'ticket-proposal-refused', detail: `${proposalId} was refused` };
    return { ok: true, value: null };
  },
  settle(context, item, verdict) {
    if (verdict === 'confirm') return { ok: true, value: null };
    const proposalId = item.ticketProposalId;
    if (typeof proposalId !== 'string') return { ok: true, value: null };
    const refused = refuseTicketProposal(context.stateRoot, context.identity, item.botId, proposalId);
    if (!refused.ok) return refused;
    return { ok: true, value: null };
  },
};

/**
 * A failure notice: dismiss records that the operator has seen it, and settles nothing. It names a
 * failed run that is already closed, so no answer resumes anything.
 */
const FAILURE_NOTICE_REVIEW: ReviewKind = {
  kind: 'failure-notice',
  isTextUnseenInChat: false,
  claim(_item, text) {
    if (text.trim().toLowerCase() === 'dismiss') return { ok: true, value: { verdict: 'confirm', scope: 'once' } };
    return { ok: false, reason: 'review-answer-invalid', detail: `${shownInput(text, 'no answer given')}. Answer dismiss and try again` };
  },
  precheck() { return { ok: true, value: null }; },
  settle() { return { ok: true, value: null }; },
};

const REVIEW_KINDS: readonly ReviewKind[] = [MEMORY_PROPOSAL_REVIEW, SKILL_PROPOSAL_REVIEW, FIXTURE_CANDIDATE_REVIEW, TICKET_PROPOSAL_REVIEW, FAILURE_NOTICE_REVIEW];

/** The review kind that claims an item by its kind, asked in order, or null for a plain decision. */
function reviewFor(item: NeedsYouItem): ReviewKind | null {
  const kind = itemKind(item);
  return REVIEW_KINDS.find((r) => r.kind === kind) ?? null;
}

// ───────────────────────────────────────────────────────────────────
// 3. ANSWER
// ───────────────────────────────────────────────────────────────────

/**
 * The roster class one surface argument names and the origin it stores, or null for a surface no caller may name.
 *
 * @param value - The surface argument as the caller gave it.
 * @returns The roster class and the origin to store, or null when the value names no surface.
 */
function resolveSurface(value: unknown): { kind: AnswerSurface; origin: AnswerOrigin | null } | null {
  if (value === 'terminal') return { kind: 'terminal', origin: 'terminal' };
  if (value === 'channel') return { kind: 'channel', origin: null };
  if (isAnswerOrigin(value) && value.startsWith('channel:')) return { kind: 'channel', origin: value };
  return null;
}

/**
 * The item's grant with the answer's scope, actor and instant written on it, so the grant and the
 * answer land in one write and cannot disagree. An item written before items carried a grant gets one
 * built from its question, and a question the classifier refuses keeps no grant. An answer that approves nothing gets
 * none either, or a later reader would take it for an approval of what the question happens to name.
 */
function answeredGrant(item: NeedsYouItem, scope: AnswerScope, by: string, at: string): NeedsYouGrant | null {
  if (itemKind(item) === 'decision' && itemAsks(item) === 'answer') return null;
  const approvalKind = item.approvalKind ?? null;
  let born = item.grants ?? null;
  if (born === null) {
    let kind: ActionKind;
    if (approvalKind !== null) {
      kind = approvalKind;
    } else {
      const classified = classifyAction(item.question);
      if (!classified.ok) return null;
      kind = classified.value;
    }
    born = { kind, action: clipAction(item.question), rung: decideApproval({ kind }).rung, scope: null, grantedBy: null, grantedAt: null };
  } else if (approvalKind !== null) {
    born = { ...born, kind: approvalKind };
  }
  return { ...born, scope, grantedBy: by, grantedAt: at };
}

/** Whether a decision approves an action. The fatigue question is the runtime's own and names its reasons in words such as merge, so it never does. */
function isApproval(item: NeedsYouItem): boolean {
  return itemKind(item) === 'decision' && !isFatigueItem(item) && itemAsks(item) === 'approval';
}

/** Whether a text is a plain yes. */
function isYes(text: string): boolean {
  return YES_WORDS.includes(text.trim().toLowerCase());
}

/** Whether a value is a plain record an answer entry may stand in. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * What is wrong with the shape of a submitted answer set before any item is read, or null.
 * This pass checks only the entries themselves because it runs before the stored
 * questions are known. The pass under the lock holds the set against those
 * questions, which is where order and membership can be judged.
 */
function rawAnswersFault(answers: unknown): string | null {
  if (!Array.isArray(answers)) return 'answers must be a list';
  const allowed = new Set(['questionId', 'text', 'selected', 'note', 'scope']);
  for (const entry of answers) {
    if (!isRecord(entry)) return 'each answer must be an object';
    const unknownKey = Object.keys(entry).find((key) => !allowed.has(key));
    if (unknownKey !== undefined) return `an answer holds the unknown key ${unknownKey}`;
    if (typeof entry.questionId !== 'string' || entry.questionId === '') return 'an answer needs a question id';
    if (typeof entry.text !== 'string') return 'an answer needs its text';
    if (!Array.isArray(entry.selected) || !entry.selected.every((label) => typeof label === 'string')) return 'an answer needs its chosen labels as a list';
    if (entry.note !== null && typeof entry.note !== 'string') return 'an answer note must be text or null';
    if (entry.scope !== undefined && entry.scope !== null && !(ANSWER_SCOPES as readonly unknown[]).includes(entry.scope)) return 'an answer scope must be once or deny';
  }
  return null;
}

/** A copy of a submitted set with its fields in one order, so stored copies and comparisons agree. */
function copyAnswers(answers: readonly ParkedAnswer[]): ParkedAnswer[] {
  return answers.map((entry) => ({
    questionId: entry.questionId,
    text: entry.text,
    selected: [...entry.selected],
    note: entry.note,
    ...(entry.scope ? { scope: entry.scope } : {}),
  }));
}

/** Whether two answer sets are the same set, entry by entry in order. */
function sameAnswers(left: readonly ParkedAnswer[], right: readonly ParkedAnswer[]): boolean {
  return JSON.stringify(copyAnswers(left)) === JSON.stringify(copyAnswers(right));
}

/** The one entry a text answer to a single stored question derives, for the secret scan of that text. */
function derivedAnswer(questionId: string, text: string, labels: readonly string[] | null): ParkedAnswer {
  const picked = labels !== null && labels.includes(text) ? [text] : [];
  return { questionId, text, selected: picked, note: null };
}

/**
 * Why a yes to a decision cannot be stored, or null when it can. A no is never refused here.
 *
 * @param chat - The chat the yes came from, null for the terminal. Its message is built again, because a tree can have
 *   changed since it went out.
 */
function yesRefusal(item: NeedsYouItem, text: string, isPermission: boolean, chat: ChatYes | null): Result<never> | null {
  if (itemKind(item) !== 'decision') return null;
  // An item from an older runtime went out in a message that showed no action, whatever it asks for.
  if (chat !== null && item.asks === undefined) return { ok: false, reason: 'approval-not-shown', detail: 'older. Answer at a terminal instead' };
  const approval = isApproval(item);
  if ((approval || isPermission) && !isYes(text)) return { ok: false, reason: 'approval-needs-yes', detail: `answer ${YES_WORDS.join(' or ')}, or say no with --scope deny` };
  if (!approval) return null;
  const action = itemAction(item);
  if (item.masked === true || (action !== null && isMaskedAction(action))) return { ok: false, reason: 'approval-masked', detail: 'part of the action is hidden. Ask the bot to print the action again without a hidden part' };
  if (chat === null) return null;
  if (chat.channel === null) return { ok: false, reason: 'approval-not-shown', detail: 'the chat is not named. Answer at a terminal instead' };
  const { noYes } = approvalText(approvalQuestionOf(item, chat.change), chat.channel);
  return noYes === null ? null : { ok: false, reason: 'approval-not-shown', detail: `${noYes}. Answer at a terminal instead` };
}

/** The chat an answer came from, and the change of the run that asked as it was measured for this answer. */
interface ChatYes {
  /** Null for a caller that named a bare channel, whose message nobody can build again. */
  channel: ChannelName | null;
  change: ApprovalChange | null;
}

/** Who may act on an item and where it is kept. */
interface Answerer {
  actor: string | null;
  identity: string;
  stateRoot: string;
}

/** Find the state folder and the person, and check the roster. It reads before any lock and any write, so a refused person never holds the lock a second one waits on. */
function resolveAnswerer(input: TakeBackInput, surface: AnswerSurface): Result<Answerer> {
  const env = input.env ?? process.env;
  const actor = resolveActor({ as: input.actor ?? null, env, scheduled: input.scheduled === true });
  if (!actor.ok) return actor;

  const context = queueContext(input.checkoutRoot, input.resolveEnv ?? env);
  if (!context.ok) return context;
  const { identity, stateRoot } = context.value;

  const approver = isApprover(stateRoot, identity, actor.value);
  if (approver === 'roster-missing' && surface === 'channel') return { ok: false, reason: 'channel-roster-missing', detail: 'a chat answer needs a roster that names an owner. Add an owner to the roster and try again' };
  if (approver === 'roster-unreadable') return { ok: false, reason: 'roster-unreadable', detail: 'the roster file cannot be read. Fix the roster file and try again' };
  if (approver === 'not-approver' || approver === 'not-approver-for-kind') return { ok: false, reason: 'answer-not-approver', detail: actor.value ?? 'unknown' };

  if (!isSafeSegment(input.itemId)) return { ok: false, reason: 'item-unknown', detail: input.itemId };
  return { ok: true, value: { actor: actor.value, identity, stateRoot } };
}

/** Why the person may not act on this item, or null. A schema 2 roster narrows it to the bot's approvers for the item's action kind, and schema 1 stays permissive. */
function itemRosterRefusal(answerer: Answerer, item: NeedsYouItem): Result<never> | null {
  const { actor, identity, stateRoot } = answerer;
  const kind = approvalKindOf(item);
  const check = isApprover(stateRoot, identity, actor, { botId: item.botId, kind });
  if (check === 'roster-unreadable') return { ok: false, reason: 'roster-unreadable', detail: 'the roster file cannot be read. Fix the roster file and try again' };
  if (check === 'not-approver-for-kind') return { ok: false, reason: 'not-approver-for-kind', detail: `${actor ?? 'unknown'} is not listed as an approver for ${kind} on ${item.botId}. Ask a listed approver to answer` };
  if (check === 'not-approver') return { ok: false, reason: 'answer-not-approver', detail: actor ?? 'unknown' };
  return null;
}

/**
 * Answer one needs-you item and enqueue the run that continues it.
 *
 * The answer records the resolved actor as its by and the scope it was given,
 * and the parked run's record is stamped with that same name. A repeat answer
 * is judged on its text and its scope, so the same words under a different
 * scope are a different answer.
 *
 * A review item, such as a memory proposal, takes confirm or reject instead of
 * free text. Its answer settles the item through the item's review kind and
 * returns `reviewed` with that kind, and it queues no run.
 *
 * The roster check comes before the lock: a present roster must name the actor on either surface, and on the channel surface a missing roster refuses too.
 *
 * @returns `enqueued`, or `duplicate` when the same answer was sent before,
 *   with the request id the item names. The no-resume option returns
 *   `reviewed` instead, with the request id the resume would have carried. A
 *   refusal is `answer-empty`, `answer-too-long`, `hold-invalid`,
 *   `shown-unsupported`, `prompt-over-budget`, `approval-needs-yes`, `approval-masked`,
 *   `approval-not-shown`, `proposal-changed`, `answer-unwritten`,
 *   `scope-invalid`, `actor-invalid`,
 *   `surface-invalid`, `answer-not-approver`, `not-approver-for-kind`,
 *   `roster-unreadable`, `channel-roster-missing`,
 *   `item-unknown`, `item-busy`, `item-expired`,
 *   `item-answered-differently`, `answer-secret` (named by key, never by
 *   value), `review-answer-invalid`, `memory-full`, `memory-secret`,
 *   `proposal-stale`, `proposal-draft-missing`, `proposal-hidden-character`,
 *   `proposal-secret`, `proposal-placeholder`, `skill-target-unsafe`, `skill-exists`,
 *   `skill-too-large`, `skill-unwritten` or a queue refusal. A batch answer
 *   adds `answers-with-text`, `batch-needs-answers`, `answers-need-batch` and
 *   `answers-invalid`. The scope
 *   always adds `grant-expiry-required`, `grant-expiry-over-cap`,
 *   `grant-answer-is-no`, `grant-terminal-only`, `grant-item-unsupported`,
 *   `grant-kind-too-wide`, `grant-kind-always-asks`, `grant-target-required`,
 *   `grant-question-unclear`, `grant-unwritten` and `grants-busy`. A bare no
 *   to an approval with no scope from the terminal is `answer-scope-required`.
 */
export function answerItem(input: AnswerInput): Result<AnswerResult> {
  const env = input.env ?? process.env;
  const now = input.now ?? new Date();
  const enqueue = input.enqueue ?? enqueueRequest;
  const noResume = input.resume === false;
  // The two forms stay apart because one text cannot hold one answer per question and a set cannot stand for one question.
  if (input.answers !== undefined && input.text !== undefined) return { ok: false, reason: 'answers-with-text', detail: 'pass either the text or the answers' };
  let effectiveText = input.text ?? '';
  let batchAnswers: ParkedAnswer[] | null = null;
  if (input.answers !== undefined) {
    // A batch of answer questions takes no scope beyond once because no entry in it approves an action by itself.
    if (input.scope !== undefined && input.scope !== 'once') return { ok: false, reason: 'scope-invalid', detail: `${shownInput(input.scope, 'no scope given')}. A batch answer takes no scope but once. Pass once or pass no scope` };
    if (input.target !== undefined && input.target !== null) return { ok: false, reason: 'scope-invalid', detail: 'a batch answer takes no target. Remove the target and try again' };
    if (input.expires !== undefined && input.expires !== null) return { ok: false, reason: 'scope-invalid', detail: 'a batch answer takes no expiry. Remove the expiry and try again' };
    const fault = rawAnswersFault(input.answers);
    if (fault !== null) return { ok: false, reason: 'answers-invalid', detail: `${fault}. Fix the answers and try again` };
    batchAnswers = copyAnswers(input.answers);
    if (batchAnswers.length === 0) return { ok: false, reason: 'answer-empty', detail: 'give one entry for each question. Try again' };
    // Each part is bounded on its own because the joined text is a rendering of bounded parts and grows past the bound by design.
    for (const part of batchAnswers) {
      if (part.text.length > ANSWER_TEXT_MAX) return { ok: false, reason: 'answer-too-long', detail: `${part.text.length - ANSWER_TEXT_MAX} characters over ${ANSWER_TEXT_MAX}. Shorten the answer and try again` };
      if (part.note !== null && part.note.length > ANSWER_TEXT_MAX) return { ok: false, reason: 'answer-too-long', detail: `${part.note.length - ANSWER_TEXT_MAX} characters over ${ANSWER_TEXT_MAX}. Shorten the note and try again` };
    }
    if (batchAnswers.every((part) => part.text.trim() === '' && part.selected.length === 0)) return { ok: false, reason: 'answer-empty', detail: 'give text or a selected label in at least one entry. Try again' };
    effectiveText = batchAnswerText(batchAnswers);
  } else {
    if (effectiveText.trim() === '') return { ok: false, reason: 'answer-empty', detail: 'give an answer text. Try again' };
    // The next prompt was measured with words of this length before the question was asked.
    if (effectiveText.length > ANSWER_TEXT_MAX) return { ok: false, reason: 'answer-too-long', detail: `${effectiveText.length - ANSWER_TEXT_MAX} characters over ${ANSWER_TEXT_MAX}. Shorten the answer and try again` };
  }
  const hold = input.hold ?? 0;
  if (!Number.isInteger(hold) || hold < 0 || hold > HOLD_MAX_SECONDS) return { ok: false, reason: 'hold-invalid', detail: `--hold takes a whole number of seconds from 0 to ${HOLD_MAX_SECONDS}` };

  const bypassAsked = input.scope === BYPASS_SCOPE;
  const standingAsked = input.scope === STANDING_SCOPE || bypassAsked;
  const scopeWord = bypassAsked ? BYPASS_SCOPE : STANDING_SCOPE;
  if (input.scope !== undefined && !standingAsked && !ANSWER_SCOPES.includes(input.scope as AnswerScope)) return { ok: false, reason: 'scope-invalid', detail: `${shownInput(input.scope, 'no scope given')}. Pass once or deny` };
  // A standing grant always ends, so its hours are checked before anything is read or written.
  let standing: StandingAsk | null = null;
  if (standingAsked) {
    const hours = input.expires;
    if (hours === null || hours === undefined || !Number.isInteger(hours) || hours < 1) {
      return { ok: false, reason: 'grant-expiry-required', detail: bypassAsked ? `--scope bypass lasts one hour, pass --expires ${BYPASS_MAX_HOURS}` : `--scope always needs --expires <hours>, a whole number from 1 to ${GRANT_MAX_HOURS}` };
    }
    if (bypassAsked && hours > BYPASS_MAX_HOURS) return { ok: false, reason: 'grant-expiry-over-cap', detail: `${hours} hours is too long, --scope bypass lasts one hour, pass --expires ${BYPASS_MAX_HOURS}` };
    if (hours > GRANT_MAX_HOURS) return { ok: false, reason: 'grant-expiry-over-cap', detail: `${hours} hours passes the ${GRANT_MAX_HOURS}-hour cap, pass --expires 1 to ${GRANT_MAX_HOURS}` };
    // A grant approves, so a bare NO beside it contradicts it and the call is refused rather than read either way.
    if (isNoAnswer(effectiveText)) return { ok: false, reason: 'grant-answer-is-no', detail: `${effectiveText.trim()}. Answer yes with the standing scope or send the no without it` };
    let target: GrantTarget | null = null;
    if (input.target !== undefined && input.target !== null) {
      // A bypass covers the whole bot, so a place to narrow it to means the operator wanted a kind grant.
      if (bypassAsked) return { ok: false, reason: 'grant-target-needs-always', detail: '--target needs --scope always' };
      const parsed = parseGrantTarget(input.target);
      if (!parsed.ok) return parsed;
      target = parsed.value;
    }
    standing = { hours, target, bypass: bypassAsked };
  } else if (input.target !== undefined && input.target !== null) {
    // Only a standing grant has a target, so a target beside any other scope means the scope was left out.
    return { ok: false, reason: 'grant-target-needs-always', detail: '--target needs --scope always' };
  }
  // A caller that names no surface is refused rather than read as terminal, so a chat transport cannot skip the roster by omission.
  const resolved = resolveSurface(input.surface);
  if (resolved === null) return { ok: false, reason: 'surface-invalid', detail: `${shownInput(input.surface, 'no surface given')}. Pass surface terminal or channel` };
  const { kind: surface, origin } = resolved;
  // A permission answers for hours, so only the person at the host's terminal may give one and a taken over chat cannot.
  if (standingAsked && surface === 'channel') return { ok: false, reason: 'grant-terminal-only', detail: scopeWord };
  // The scope given stands and is never read out of the words. Always records once.
  const scope = grantScopeFor(effectiveText, standingAsked ? 'once' : ((input.scope as AnswerScope | undefined) ?? null));
  const answerer = resolveAnswerer(input, surface);
  if (!answerer.ok) return answerer;
  const { identity, stateRoot } = answerer.value;
  // Measuring a tree takes up to half a minute, far longer than a second answer waits for the lock.
  const chat = surface === 'channel' ? { channel: origin === null ? null : (origin.slice('channel:'.length) as ChannelName), change: chatChange(answerer.value, input, scope, env, effectiveText) } : null;

  const lock = acquireItemLock(stateRoot, identity, input.itemId);
  if (!lock.ok) return lock;
  try {
    return answerLocked(input, { ...answerer.value, env, now, enqueue, noResume, scope, hold, chat, effectiveText, batchAnswers, bareNo: surface === 'terminal' && input.scope === undefined && isNoAnswer(effectiveText) && effectiveText.trim().toLowerCase() !== 'deny', origin, standing });
  } finally {
    releaseItemLock(lock.value);
  }
}

/**
 * Measure the change a yes from a chat has to stand beside. An answer that needs no measurement gets `failed`, which
 * takes no yes, so one that turns out to need it after all is refused and never let through.
 */
function chatChange(answerer: Answerer, input: AnswerInput, scope: AnswerScope, env: NodeJS.ProcessEnv, effectiveText: string): ApprovalChange | null {
  const unknown: ApprovalChange = { state: 'failed', files: [] };
  if (scope !== 'once' || !isYes(effectiveText)) return unknown;
  const read = readNeedsYouItem(answerer.stateRoot, answerer.identity, input.itemId);
  if (!read.ok || read.value.asks !== 'approval' || needsYouState(read.value, input.now) !== 'open') return unknown;
  // A run whose record does not read may have changed anything.
  const asking = readRunRecord(answerer.stateRoot, answerer.identity, read.value.runId);
  return asking.ok ? runChange(answerer.stateRoot, asking.value.record, { env }) : unknown;
}

/** A standing grant the answer asked for, with the hours it lasts and the one place it is narrowed to, if any. */
interface StandingAsk {
  hours: number;
  target: GrantTarget | null;
  /** True when the answer asked for a bypass for the whole bot rather than a grant for the item's kind. */
  bypass: boolean;
}

/**
 * Why an item cannot take a standing grant whatever its words say, or null when it can. A review item settles a fact
 * and the fatigue question is the runtime's own. The question itself is `checkPermissionAsk`'s to judge.
 */
function standingRefusal(item: NeedsYouItem): string | null {
  if (itemKind(item) !== 'decision') return `kind ${itemKind(item)}`;
  if (isFatigueItem(item)) return 'fatigue';
  return null;
}

/** The refused half of a result. */
type Refusal = Extract<Result<never>, { ok: false }>;

/** What answerItem resolved before it took the lock, so the locked half reads it from one place. */
interface LockedContext extends Answerer {
  env: NodeJS.ProcessEnv;
  now: Date;
  enqueue: typeof enqueueRequest;
  noResume: boolean;
  scope: AnswerScope;
  /** True for a bare no typed at the terminal with no scope, which may be the answer or a refusal. */
  bareNo: boolean;
  /** How many seconds the new run waits. */
  hold: number;
  /** The one text the checks and the stored answer read. For a batch it is the joined rendering of the set. */
  effectiveText: string;
  /** The submitted set in its submitted order, or null for a single text answer. */
  batchAnswers: ParkedAnswer[] | null;
  /** The chat the answer came from, null for the terminal. */
  chat: ChatYes | null;
  /** The surface the answer came from, or null when the caller named a bare channel that stores none. */
  origin: AnswerOrigin | null;
  /** The standing grant the answer asked for, or null for every answer but the scope always. */
  standing: StandingAsk | null;
}

/**
 * Everything after the lock, so the read, the judgement and the write all happen while the lock is
 * held and two answers that both found the item open cannot both land.
 */
function answerLocked(input: AnswerInput, ctx: LockedContext): Result<AnswerResult> {
  const { env, now, enqueue, noResume, scope, identity, stateRoot, origin, standing } = ctx;
  const shown = input.shown ?? null;
  const read = readNeedsYouItem(stateRoot, identity, input.itemId);
  if (!read.ok) {
    return read.reason === 'item-missing' ? { ok: false, reason: 'item-unknown', detail: input.itemId } : read;
  }
  const rosterRefusal = itemRosterRefusal(ctx, read.value);
  if (rosterRefusal !== null) return rosterRefusal;
  let item: NeedsYouItem = read.value;
  if (input.storedAt !== undefined && item.answer?.answeredAt !== input.storedAt) return { ok: false, reason: 'item-answer-changed', detail: `${input.itemId}. Read the item again and try again` };
  // The stored list decides the form because a derived list would hide whether the run asked several questions at once.
  const storedQuestions = item.questions;
  const isSeveral = asksSeveral(item);
  if (ctx.batchAnswers !== null && !isSeveral) return { ok: false, reason: 'answers-need-batch', detail: 'the item asks one question. Send a single text answer instead' };
  if (ctx.batchAnswers === null && isSeveral) return { ok: false, reason: 'batch-needs-answers', detail: 'the item asks several questions. Send one answer entry for each question' };
  if (ctx.batchAnswers !== null && storedQuestions !== undefined) {
    const fault = batchAnswerFault(storedQuestions, ctx.batchAnswers);
    if (fault !== null) return { ok: false, reason: 'answers-invalid', detail: `${fault}. Fix the answers and try again` };
  }
  if (standing !== null) {
    const unsupported = standingRefusal(item);
    if (unsupported !== null) return { ok: false, reason: 'grant-item-unsupported', detail: `${unsupported}. Send the answer without a standing scope` };
  }
  const review = reviewFor(item);
  // A chat says no by the NO of its own YES or NO prompt, which refuses. A word typed at the terminal may be either,
  // so the person says which of the two it is.
  // On a question that asked for an answer the word is that answer and nothing is refused by it.
  if (ctx.bareNo && review === null && isApproval(item)) return { ok: false, reason: 'answer-scope-required', detail: `"${ctx.effectiveText.trim()}" may be the answer or a refusal, pass --scope once or --scope deny` };
  const claimed = review !== null ? review.claim(item, ctx.effectiveText) : null;
  // A review item's answer decides its own scope, so the duplicate check below compares the scope it will record.
  // Words that answer a question refuse nothing, unless the person said so with a scope or a chat holds an older
  // question, whose message offered NO as a refusal.
  const isPlainAnswer = review === null && !isApproval(item) && input.scope === undefined && (ctx.chat === null || item.asks !== undefined);
  const answerScope: AnswerScope = claimed !== null && claimed.ok ? claimed.value.scope : isPlainAnswer ? 'once' : scope;
  if (shown !== null && review?.kind !== 'skill-proposal' && review?.kind !== 'fixture-candidate') return { ok: false, reason: 'shown-unsupported', detail: `kind ${itemKind(item)}. Send the answer without the shown digest` };
  if (ctx.chat !== null && review?.isTextUnseenInChat === true && claimed !== null && claimed.ok && claimed.value.verdict === 'confirm') {
    return { ok: false, reason: 'approval-not-shown', detail: `${review.kind}. Answer at a terminal instead` };
  }

  const state = needsYouState(item, now);
  if (state === 'expired') return { ok: false, reason: 'item-expired', detail: `expired at ${item.expiresAt}. Ask the bot to run again for a new question` };
  if (state === 'open') {
    const cause = withdrawnCause({ stateRoot, identity, item, checkoutRoot: input.checkoutRoot });
    if (cause !== null) {
      const step = cause === 'bot-disabled' ? 'Enable the bot and try again' : cause === 'bot-removed' ? 'Restore the bot definition and try again' : 'Approve the bot definition again and try again';
      return { ok: false, reason: 'item-withdrawn', detail: `${cause}. ${step}` };
    }
  }
  // A grant is written only beside the answer that settles an open item, so asking for one on an answered item would
  // report success and write nothing.
  if (standing !== null && state !== 'open') return { ok: false, reason: 'grant-item-unsupported', detail: 'answered. Send the answer without a standing scope' };
  // A standing grant answered this item and its resume was never queued, so the run has not read the grant's words yet
  // and new words from a person replace them.
  const isReplaced = ((): boolean => {
    if (state !== 'answered' || item.answer === null || noResume || item.resumeRequestId !== null || item.answer.grantId === undefined) return false;
    const stored = normalizeAnswer(item.answer);
    // A note stands outside the joined text, so a set is replaced when any entry differs and not only when its rendering does.
    if (ctx.batchAnswers !== null) return stored.scope !== answerScope || !sameAnswers(answersOf(item), ctx.batchAnswers);
    return stored.text !== ctx.effectiveText || stored.scope !== answerScope;
  })();
  // An answer already stored is compared with this one below, so only one about to be written is judged.
  if ((state === 'open' || isReplaced) && answerScope === 'once') {
    const refused = yesRefusal(item, ctx.effectiveText, standing !== null, ctx.chat);
    if (refused !== null) return refused;
  }
  let permission: { binding: GrantBinding; target: GrantTarget | null; action: string | null } | null = null;
  if (standing !== null) {
    const place = standingPlace({ stateRoot, identity, botId: item.botId, checkoutRoot: input.checkoutRoot, env });
    const checked = checkPermissionAsk(item, place, standing);
    if (!checked.ok) return checked;
    permission = checked.value;
  }
  if (
    state === 'answered' &&
    item.answer !== null &&
    !noResume &&
    !(item.resumeRequestId === null && item.answer.grantId !== undefined)
  ) {
    const stored = normalizeAnswer(item.answer);
    // The answer identity is its text and its scope together, so the same words under another scope are another answer.
    // A batch identity is the whole stored set beside that scope because a note-only change is still a changed answer.
    if (ctx.batchAnswers !== null) {
      if (stored.scope !== answerScope || !sameAnswers(answersOf(item), ctx.batchAnswers)) {
        return { ok: false, reason: 'item-answered-differently', detail: `answered at ${stored.answeredAt}. Read the stored answer in the inbox` };
      }
    } else if (stored.text !== ctx.effectiveText || stored.scope !== answerScope) {
      return { ok: false, reason: 'item-answered-differently', detail: `answered at ${stored.answeredAt}. Read the stored answer in the inbox` };
    }
  }

  // The answer and the memory settle it feeds check every stored value, and a vault that cannot be read refuses the answer rather than checking the environment alone.
  const allKnown = collectAllKnownSecrets(env, input.checkoutRoot, stateRoot, identity);
  if (!allKnown.ok) return { ok: false, reason: 'secret-store-unreadable', detail: `${allKnown.detail ?? 'the vault could not be read'}. Restore the secret store and try again` };
  const known = allKnown.value;
  const secret = findSecretLiteral(ctx.effectiveText, known);
  if (secret !== null) return { ok: false, reason: 'answer-secret', detail: `the answer holds a literal of ${secret.kind} ${secret.name}. Remove the secret value and try again` };
  // The joined texts read beside the parts because a value split over two entries stands whole only in a join with no prefix between the parts.
  if (storedQuestions !== undefined) {
    const scanned = ctx.batchAnswers ?? [derivedAnswer(storedQuestions[0]?.id ?? 'q1', ctx.effectiveText, storedQuestions[0]?.options?.map((option) => option.label) ?? null)];
    for (const text of batchSecretTexts(storedQuestions, scanned)) {
      const hit = findSecretLiteral(text, known);
      if (hit !== null) return { ok: false, reason: 'answer-secret', detail: `the answer holds a literal of ${hit.kind} ${hit.name}. Remove the secret value and try again` };
    }
  }

  if (claimed !== null && !claimed.ok) return claimed;
  const reviewContext: ReviewContext = { stateRoot, identity, known, skilledTree: input.skilledTree ?? DEFAULT_SKILLED_TREE, shown };
  if (review !== null && claimed !== null && claimed.ok && state === 'open') {
    const checked = review.precheck(reviewContext, item, claimed.value.verdict, ctx.actor, now);
    if (!checked.ok) return checked;
  }

  // The fit is checked with the real answers before anything is written, so an over-budget prompt leaves the item open for shorter answers.
  if ((state === 'open' || isReplaced) && !noResume && review === null) {
    const answeredAt = now.toISOString();
    const candidate: NeedsYouItem = {
      ...item,
      answer: { text: ctx.effectiveText, ...(ctx.batchAnswers !== null ? { answers: copyAnswers(ctx.batchAnswers) } : {}), answeredAt, by: ctx.actor, scope: answerScope, ...(origin !== null ? { surface: origin } : {}) },
      grants: answeredGrant(item, answerScope, ctx.actor ?? 'unknown', answeredAt),
    };
    const resumed = buildResumedPrompt(candidate);
    if (!resumed.ok) return resumed;
    const fitted = checkPromptBudget(resumed.value, 'the prompt after the answer', (item.conversationId ?? '') !== '');
    if (!fitted.ok) return { ok: false, reason: 'prompt-over-budget', detail: `${fitted.detail ?? fitted.reason}. Shorten the answers and try again` };
  }

  let changed = false;
  let granted: StandingGrant | BypassGrant | null = null;
  // The resume queued below carries what the person sent and not the grant's words.
  if (isReplaced) {
    const answeredAt = now.toISOString();
    item = {
      ...item,
      answer: { text: ctx.effectiveText, ...(ctx.batchAnswers !== null ? { answers: copyAnswers(ctx.batchAnswers) } : {}), answeredAt, by: ctx.actor, scope: answerScope, ...(origin !== null ? { surface: origin } : {}) },
      grants: answeredGrant(item, answerScope, ctx.actor ?? 'unknown', answeredAt),
    };
    const written = writeAnswer(stateRoot, item);
    if (!written.ok) return written;
    changed = true;
  }
  if (state === 'open') {
    if (standing !== null && permission !== null) {
      const { binding, target, action } = permission;
      // The grant is written before the answer, so a refused grant leaves the item open and the answer can be sent again.
      if (standing.bypass) {
        const written = writeBypassGrant(stateRoot, identity, { botId: item.botId, grantedBy: ctx.actor ?? 'unknown', hours: standing.hours, now, ...binding });
        if (!written.ok) return written;
        granted = written.value;
      } else {
        const written = writeStandingGrant(stateRoot, identity, { botId: item.botId, kind: approvalKindOf(item), grantedBy: ctx.actor ?? 'unknown', hours: standing.hours, target, action, now, ...binding });
        if (!written.ok) return written;
        granted = written.value;
      }
    }
    const answeredAt = now.toISOString();
    item = {
      ...item,
      answer: { text: ctx.effectiveText, ...(ctx.batchAnswers !== null ? { answers: copyAnswers(ctx.batchAnswers) } : {}), answeredAt, by: ctx.actor, scope: answerScope, ...(origin !== null ? { surface: origin } : {}) },
      grants: answeredGrant(item, answerScope, ctx.actor ?? 'unknown', answeredAt),
    };
    const written = writeAnswer(stateRoot, item);
    if (!written.ok) return undoAnswer(ctx, read.value, granted, written);
    changed = true;
  }

  if (item.answer !== null && stampAnsweredBy(stateRoot, identity, item.runId, normalizeAnswer(item.answer))) changed = true;

  if (review !== null && claimed !== null && claimed.ok) {
    const by = item.answer === null ? ctx.actor : normalizeAnswer(item.answer).by;
    const settled = review.settle(reviewContext, item, claimed.value.verdict, by, now);
    if (!settled.ok) return settled;
    // A review item queues no run, so the id names the request it would have carried and nothing waits on it.
    const requestId = item.resumeRequestId ?? requestIdFor(item.botId, item.id);
    if (item.resumeRequestId === null) {
      const written = writeNeedsYouItem(stateRoot, { ...item, resumeRequestId: requestId });
      if (!written.ok) return written;
      changed = true;
    }
    if (changed) writeGenerationStamp(stateRoot, identity, now);
    return {
      ok: true,
      value: {
        status: 'reviewed',
        requestId,
        itemId: item.id,
        kind: review.kind,
        ...(settled.value !== null ? { installedSkill: settled.value } : {}),
        ...(review.kind === 'ticket-proposal' && claimed.value.verdict === 'confirm' && typeof item.ticketProposalId === 'string'
          ? { ticketConfirm: { botId: item.botId, proposalId: item.ticketProposalId } }
          : {}),
      },
    };
  }

  // The queue folder is read once here, so the drop below, the duplicate guard and the enqueue all read the same one.
  const folders = queueFolders(stateRoot, identity);

  if (noResume) {
    // The id the resume would have carried, so nothing waits on a request that was never queued.
    const requestId = item.resumeRequestId ?? requestIdFor(item.botId, item.id);
    // A resume an earlier answer queued would dispatch the run this option exists to stop, so it is dropped before the request id is recorded.
    const queued = `${requestId}.json`;
    if (listInbox(folders).includes(queued)) {
      try {
        unlinkSync(join(folders.inbox, queued));
        changed = true;
      } catch (error: unknown) {
        if ((error as NodeJS.ErrnoException | null)?.code !== 'ENOENT') throw error;
      }
    }
    if (item.resumeRequestId === null) {
      const written = writeNeedsYouItem(stateRoot, { ...item, resumeRequestId: requestId });
      if (!written.ok) return written;
      changed = true;
    }
    if (changed) writeGenerationStamp(stateRoot, identity, now);
    return { ok: true, value: { status: 'reviewed', requestId, itemId: item.id, kind: null, ...(granted !== null ? { grant: granted } : {}) } };
  }

  // An item that already names a resume request has had it queued, so a re-sent answer names that request instead of
  // queueing a second one. A resume that never ran is queued again rather than lost, and it is queued again only while
  // nothing of that id waits or has finished, so a later answer cannot run the same resume twice.
  if (item.resumeRequestId !== null && !requestAwaitingRequeue(folders, item.resumeRequestId)) {
    if (changed) writeGenerationStamp(stateRoot, identity, now);
    return { ok: true, value: { status: 'duplicate', requestId: item.resumeRequestId, itemId: item.id, kind: null, ...(granted !== null ? { grant: granted } : {}) } };
  }

  const request = buildRequest({
    kind: 'resume',
    workflowId: item.botId,
    source: ANSWER_SOURCE,
    eventId: item.id,
    origin: `needs-you item ${item.id}`,
    // The parked run's conversation and chat travel on the resume, so the drain appends the resumed answer where the person
    // asked and the resumed run tells that chat alone.
    conversationId: item.conversationId ?? null,
    delivery: item.replyTarget ?? null,
    target: { identity, path: input.checkoutRoot },
    now,
  });
  // A new answer whose run cannot be queued is taken away whole, so the person can send it again or choose another.
  const refuse = (refusal: Refusal): Result<never> => (state === 'open' ? undoAnswer(ctx, read.value, granted, refusal) : refusal);
  if (!request.ok) return refuse(request);
  // The first enqueue wrote a seen marker under the item id, so a request queued again under the same key is cleared to land.
  if (item.resumeRequestId !== null) forgetSeenMarker(folders, item.botId, item.id);
  const held = ctx.hold === 0 ? request.value : { ...request.value, notBefore: new Date(now.getTime() + ctx.hold * 1000).toISOString() };
  let sent: Result<EnqueueResult>;
  try {
    sent = enqueue(stateRoot, held);
  } catch (error: unknown) {
    sent = { ok: false, reason: 'enqueue-write-failed', detail: `${(error as NodeJS.ErrnoException | null)?.code ?? 'unknown error'}. Check the queue folder and try again` };
  }
  if (!sent.ok) return refuse(sent);

  // The request id is derived from the item id, so a re-sent answer names the request already queued.
  if (item.resumeRequestId !== sent.value.requestId) {
    const written = writeNeedsYouItem(stateRoot, { ...item, resumeRequestId: sent.value.requestId });
    if (!written.ok) return written;
    changed = true;
  }
  if (changed) writeGenerationStamp(stateRoot, identity, now);
  return { ok: true, value: { status: sent.value.status, requestId: sent.value.requestId, itemId: item.id, kind: null, ...(granted !== null ? { grant: granted } : {}) } };
}

/** Write an answered item. A disk that refuses the write is a refusal like any other, so what stands beside the answer can be taken away. */
function writeAnswer(stateRoot: string, item: NeedsYouItem): Result<string> {
  try {
    return writeNeedsYouItem(stateRoot, item);
  } catch (error: unknown) {
    return { ok: false, reason: 'answer-unwritten', detail: `${(error as NodeJS.ErrnoException | null)?.code ?? 'unknown error'}. Check the state folder and try again` };
  }
}

/**
 * Take a refused answer away again: the permission given with it first, because it would answer later questions for
 * hours, and then the answer itself.
 *
 * @param before - The open question as it was read.
 * @returns The refusal, which names the permission when that could not be ended.
 */
function undoAnswer(ctx: LockedContext, before: NeedsYouItem, granted: StandingGrant | BypassGrant | null, refusal: Refusal): Result<never> {
  const { stateRoot, identity } = ctx;
  const kept = granted === null ? null : revokeStandingGrant(stateRoot, identity, granted.grantId, { by: ctx.actor, now: ctx.now });
  const opened = writeAnswer(stateRoot, before);
  if (opened.ok) {
    forgetSeenMarker(queueFolders(stateRoot, identity), before.botId, before.id);
    clearAnsweredBy(stateRoot, identity, before.runId);
    writeGenerationStamp(stateRoot, identity, ctx.now);
  }
  if (granted === null || kept === null || kept.ok) return refusal;
  return { ...refusal, detail: `${refusal.detail ?? refusal.reason}, and the permission ${granted.grantId} still stands (${kept.reason})` };
}

// ───────────────────────────────────────────────────────────────────
// 4. TAKING AN ANSWER BACK
// ───────────────────────────────────────────────────────────────────

/**
 * Take an answer and a permission given with it back while its run has not started. The question opens again, unless
 * its time ran out while the answer waited. A question that is open already reports the same as one just opened, so a
 * call whose reply was lost can be sent again.
 *
 * Only a person at the host's terminal may do it, and never from inside a bot run, because it undoes what a person
 * said. A review takes effect with its answer, so there is nothing to take back.
 *
 * @returns What it came to. A refusal is `child-write-refused`, `surface-invalid`, `take-back-terminal-only`,
 *   `take-back-unsupported`, a roster or item refusal of `answerItem`, or that of the grants or the queue.
 */
export function takeBackAnswer(input: TakeBackInput): Result<{ itemId: string; result: TakeBackResult }> {
  if (insideBotRun(input.env ?? process.env)) return { ok: false, reason: 'child-write-refused', detail: 'answer --take-back is refused inside a bot run. Run it outside a bot run' };
  const resolved = resolveSurface(input.surface);
  if (resolved === null) return { ok: false, reason: 'surface-invalid', detail: `${shownInput(input.surface, 'no surface given')}. Pass surface terminal or channel` };
  if (resolved.kind !== 'terminal') return { ok: false, reason: 'take-back-terminal-only', detail: `${String(input.surface)}. Run the take back from a terminal` };
  const answerer = resolveAnswerer(input, resolved.kind);
  if (!answerer.ok) return answerer;
  const lock = acquireItemLock(answerer.value.stateRoot, answerer.value.identity, input.itemId);
  if (!lock.ok) return lock;
  try {
    const taken = takeBackLocked(answerer.value, input.itemId, input.now ?? new Date());
    return taken.ok ? { ok: true, value: { itemId: input.itemId, result: taken.value } } : taken;
  } finally {
    releaseItemLock(lock.value);
  }
}

/** Everything after the lock. An answer takes the same lock, so none can land on the question while it is opened. */
function takeBackLocked(answerer: Answerer, itemId: string, now: Date): Result<TakeBackResult> {
  const { stateRoot, identity } = answerer;
  const read = readNeedsYouItem(stateRoot, identity, itemId);
  if (!read.ok) return read.reason === 'item-missing' ? { ok: false, reason: 'item-unknown', detail: itemId } : read;
  const item = read.value;
  const refused = itemRosterRefusal(answerer, item);
  if (refused !== null) return refused;
  const unsupported = standingRefusal(item);
  if (unsupported !== null) return { ok: false, reason: 'take-back-unsupported', detail: `${unsupported}. Leave the item as it is` };

  const outcome = (): TakeBackResult => (needsYouState({ ...item, answer: null }, now) === 'expired' ? 'expired' : 'reopened');
  const endPermissions = (): Result<string[]> => endPermissionsOf(stateRoot, identity, item.id, { by: answerer.actor, now });
  if (item.answer === null) {
    // A take back that was cut off can have left the permission of its answer behind.
    const ended = endPermissions();
    return ended.ok ? { ok: true, value: outcome() } : ended;
  }

  const folders = queueFolders(stateRoot, identity);
  const name = `${item.resumeRequestId ?? requestIdFor(item.botId, item.id)}.json`;
  // A spent approval was used by a run, whatever the queue says.
  if ((item.nonceSpentAt ?? null) !== null) return { ok: true, value: 'already-started' };
  const request = takeWaitingRequest(folders, name);
  if (!request.ok) return request;
  // An answer that names its request had it queued, so one that is nowhere has run and was cleared away since.
  if (request.value === 'started' || (request.value === 'absent' && item.resumeRequestId !== null)) return { ok: true, value: 'already-started' };

  let isOpen = false;
  try {
    // The permission goes first. When the question cannot be opened after it, the answer still stands for this once.
    const ended = endPermissions();
    if (!ended.ok) return ended;
    const opened = reopenAnswered(stateRoot, identity, item);
    if (!opened.ok) return opened;
    isOpen = true;
  } finally {
    if (request.value === 'taken') {
      if (isOpen) dropClaim(folders, name);
      else releaseClaim(folders, name);
    }
  }
  writeGenerationStamp(stateRoot, identity, now);
  return { ok: true, value: outcome() };
}

// ───────────────────────────────────────────────────────────────────
// 5. RECORD STAMP
// ───────────────────────────────────────────────────────────────────

/**
 * Stamp the parked run's record with the name on its item's answer, and with the standing grant when one gave it, so a
 * person's answer over a grant's takes the grant off the record.
 *
 * The name is read from the item's stored answer, so a repeat answer stamps
 * the first answerer rather than the repeater. A record that is missing or
 * unreadable is skipped in silence, because the answer can land before the
 * parked run writes its record and the answer must still succeed. A refused
 * write is ignored for the same reason.
 *
 * @returns True when a record was written, so the caller moves the generation stamp.
 */
function stampAnsweredBy(stateRoot: string, identity: string, runId: string, answer: Pick<NormalizedAnswer, 'by' | 'grantId'>): boolean {
  if (answer.by === null) return false;
  const read = readRunRecord(stateRoot, identity, runId);
  if (!read.ok) return false;
  const { answeredByGrant, ...record } = read.value.record;
  if (record.answeredBy === answer.by && answeredByGrant === answer.grantId) return false;
  const written = writeRunRecord(stateRoot, { ...record, answeredBy: answer.by, ...(answer.grantId === undefined ? {} : { answeredByGrant: answer.grantId }) });
  return written.ok;
}
