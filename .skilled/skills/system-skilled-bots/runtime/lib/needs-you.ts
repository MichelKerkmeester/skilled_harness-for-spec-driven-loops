// ───────────────────────────────────────────────────────────────────
// MODULE: Needs-You Items
// ───────────────────────────────────────────────────────────────────
//
// An unattended run that needs a human decision ends instead of waiting,
// and leaves one item the operator answers later. The item lives under the
// user-level state root so a run can neither forge nor clear one. Its state
// (open, answered, expired) is derived from its fields every time it is
// read and never stored, so it can never disagree with them.

import { randomBytes } from 'node:crypto';
import { chmodSync, closeSync, existsSync, linkSync, openSync, readdirSync, readFileSync, renameSync, statSync, unlinkSync, writeSync } from 'node:fs';
import { join } from 'node:path';

import { writeStateAtomic } from '../../../system-deep-loop/runtime/lib/deep-loop/atomic-state.js';
import { ACTION_KIND_FALLBACK, ACTION_MAX, ALL_ACTION_KINDS, classifyAction, clipAction, isUngatedActionKind } from './action-kind.js';
import { ACTOR_PATTERN } from './actor.js';
import { approvalKeyOf, readApproval } from './approval.js';
import {
  argsDigestOfCanonicalText,
  CanonicalArgumentsError,
  canonicalArguments,
  checkApprovalUse,
  decideApproval,
  GRANT_RUNGS,
  isNoAnswer,
  newApprovalNonce,
} from './approval-ladder.js';
import { CHANNEL_NAMES } from './channel.js';
import { commandKinds } from './command-kinds.js';
import { asksOf, isMaskedAction, QUESTION_ASKS } from './question-kind.js';
import { DEFAULT_NEEDS_YOU, IDENTITY_PATTERN } from './repo-config.js';
import { ANSWER_SOURCE, buildRequest } from './request-record.js';
import { readRunRecord } from './run-record.js';
import { actionDigestOf, ensureIdentityState, identityStatePaths, isSafeSegment, needsYouFile, writeGenerationStamp } from './state-root.js';
import { readSwitch } from './switches.js';

import type { ActionKind } from './action-kind.js';
import type { DefinitionApproval } from './approval.js';
import type { ApprovalDecision, GrantRung } from './approval-ladder.js';
import type { ChannelName } from './channel.js';
import type { QuestionAsks } from './question-kind.js';
import type { Result } from './repo-config.js';
import type { QueuedRequest } from './request-record.js';
import type { EnqueueResult } from './request-queue.js';
import type { RunRecord } from './run-record.js';
import type { AskedAgain } from './standing-permission.js';
import type { AnyGrant } from './state-root.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES
// ───────────────────────────────────────────────────────────────────

/** The scopes an answer may carry. A missing scope reads as once, never as an allow beyond this run. */
export const ANSWER_SCOPES = ['once', 'deny'] as const;
/** One of the scopes an answer may carry. */
export type AnswerScope = (typeof ANSWER_SCOPES)[number];

/** Where a stored answer came from: the host's terminal, or a chat transport by name. */
export type AnswerOrigin = 'terminal' | `channel:${ChannelName}`;

/**
 * Whether a value names a surface an answer may record.
 *
 * @param value - The value to check.
 * @returns True for the terminal and for a chat transport by name, false for everything else, a bare channel included.
 */
export function isAnswerOrigin(value: unknown): value is AnswerOrigin {
  if (value === 'terminal') return true;
  if (typeof value !== 'string' || !value.startsWith('channel:')) return false;
  return (CHANNEL_NAMES as readonly string[]).includes(value.slice('channel:'.length));
}

/**
 * The review kinds an item may carry. An absent or null kind reads as decision.
 * A failure notice tells the operator a bot's run failed, holds no bot and is answered only by dismissing it.
 */
export const ITEM_KINDS = ['decision', 'memory-proposal', 'skill-proposal', 'failure-notice', 'fixture-candidate'] as const;
/** One of the review kinds an item may carry. */
export type ItemKind = (typeof ITEM_KINDS)[number];
/** The four types a memory proposal may name, the same four a memory entry carries. */
export const PROPOSAL_TYPES = ['user', 'general', 'feedback', 'reference'] as const;
/** The longest fact a memory proposal may carry, the memory entry's own text bound. */
export const PROPOSAL_FACT_MAX = 400;
/** The longest source a sighting may record, so request text cannot reach the item through it. */
const SIGHTING_SOURCE_MAX = 64;
/** A lower-case word, the shape a queued request's source is held to. */
const SIGHTING_SOURCE_PATTERN = /^[a-z][a-z0-9-]*$/;

/** An operator's answer to an item, with who gave it and the scope it carries. */
export interface NeedsYouAnswer {
  text: string;
  answeredAt: string;
  /** Who answered, by name. Null on an answer stored before answers named anyone. */
  by?: string | null;
  /** once or deny. An answer stored without one reads as once. */
  scope?: AnswerScope;
  /** Where the answer came from. Absent on an answer stored before answers named their surface, or given by a caller that named no channel. */
  surface?: AnswerOrigin;
  /** The standing grant that answered for the operator. Absent, never null, on an answer a person gave. */
  grantId?: string;
  /** When that grant was given and when it ends, so a reader can name it after its file is gone. Absent with it. */
  grantFrom?: string;
  grantUntil?: string;
}

/**
 * What an item asks approval for and what its answer granted. The first three
 * keys are set when the item is written, the last three stay null until it is
 * answered.
 */
export interface NeedsYouGrant {
  /** The kind of action the question asks about, a different vocabulary from the item's own kind. */
  kind: ActionKind;
  /** The question clipped to 120 characters, never the answer. */
  action: string;
  /** The ladder rung that made the bot ask. */
  rung: GrantRung;
  /** Equal to answer.scope, written in the same write. */
  scope: AnswerScope | null;
  /** Equal to answer.by. */
  grantedBy: string | null;
  /** Equal to answer.answeredAt. */
  grantedAt: string | null;
}

/** Which runtime notice an item is. A question a bot asked carries none. */
export const ITEM_NOTICES = ['fatigue', 'config-changed', 'spend', 'failure'] as const;
/** One of the runtime's own notices. */
export type ItemNotice = (typeof ITEM_NOTICES)[number];

/** One config key a run changed, its values cleaned of stored secrets. */
export interface ChangedKey {
  key: string;
  /** The value before the run, null when it is not known or the key was not there. */
  before: string | null;
  after: string;
}

/** An older question of the same chain with its answer. It approves nothing any more. */
export interface EarlierQuestion {
  question: string;
  answer: string;
}

/** A parked question an operator answers later, with the run it came from and the answer it holds. */
export interface NeedsYouItem {
  /** The parked run's id, so one run writes at most one item. */
  id: string;
  runId: string;
  botId: string;
  identity: string;
  question: string;
  options: string[] | null;
  createdAt: string;
  expiresAt: string;
  evidence: string[];
  /** The exact prompt the parked run was dispatched with, so a resumed run continues it. */
  prompt: string;
  /** The spec folder the parked run was bound to; the resumed run binds the same one. */
  specFolder: string | null;
  answer: NeedsYouAnswer | null;
  /** Set once an answer has enqueued its resume request. */
  resumeRequestId: string | null;
  /** The review kind. Absent or null reads as decision. */
  kind?: ItemKind | null;
  /** The entry type a memory proposal names. Null or absent on every other kind. */
  proposalType?: (typeof PROPOSAL_TYPES)[number] | null;
  /** The fact a memory proposal asks to store, at most 400 characters. Null or absent on every other kind. */
  proposalFact?: string | null;
  /** The bot whose memory file a confirmed proposal appends to. Null or absent on every other kind. */
  proposalBotId?: string | null;
  /** How many runs have named this fact, the run that raised the item included. Absent until the first repeat, then 2 or more, so an absent count reads as one. */
  sightings?: number | null;
  /** The last run whose repeat raised the count. Null or absent while no repeat has counted. */
  lastSightingRunId?: string | null;
  /** The last counting run's requesting source, so a reader learns what kind of run keeps asking. Null or absent while no repeat has counted. */
  lastSightingSource?: string | null;
  /** What the item asks approval for. Absent or null on an item written before items carried one. */
  grants?: NeedsYouGrant | null;
  /** The sha256 digest of the canonical arguments an ungated-kind approval covers. Absent on gated kinds and older items. */
  argsDigest?: string | null;
  /** The ungated action kind captured before the question was rendered with its arguments. Absent on gated kinds and older items. */
  approvalKind?: ActionKind | null;
  /** The full canonical argument JSON text the digest covers. Absent on gated kinds and older items. */
  approvedArgs?: string | null;
  /** Whether the bot asked for approval of an action or for an answer. Absent on an item written before items said so, see `itemAsks`. */
  asks?: QuestionAsks;
  /** The sha256 of the action the bot showed, as 64 hex characters. Absent when it showed none. */
  actionDigest?: string;
  /** True when the action holds a stretch the scan took out, so nobody may say yes to it. Absent when no action was shown. */
  masked?: boolean;
  /** The kinds of action the shown command holds, empty for a script. Absent when no command was shown. */
  commandKinds?: ActionKind[];
  /** The prompt of the first run of the chain, which each resume is built from. Absent on older items and on notices. */
  basePrompt?: string;
  /** The older questions of the chain, the oldest first. Absent on the first one. */
  earlier?: EarlierQuestion[];
  /** Which of the runtime's own notices this is. Absent on a question a bot asked. */
  notice?: ItemNotice;
  /** The config keys the run changed, on a `config-changed` notice alone. */
  changedKeys?: ChangedKey[];
  /** The canonical arguments a gated question named, kept so a person can read them. They bind nothing. Absent when it named none. */
  shownArgs?: string | null;
  /** Why the bot asked although it held a standing grant. Absent or null when it held none that applied. */
  askedAgain?: AskedAgain | null;
  /** When the grant that no longer answered ran out. Stands beside `expired` alone. */
  askedAgainAt?: string;
  /** The 128-bit one-time nonce binding an ungated-kind approval to one use. Absent on gated kinds and older items. */
  nonce?: string | null;
  /** When the nonce was spent by its one use. Absent or null until then. */
  nonceSpentAt?: string | null;
  /** The conversation the parked run came from, so its resumed answer is appended there. Absent or null on a run from no conversation. */
  conversationId?: string | null;
  /** The chat the parked run answers, `<channel>:<chat>[#<thread>]`, so the resumed run tells that chat alone. Absent or null on a run no chat started. */
  replyTarget?: string | null;
  /** The chat message the parked run answers, checked before the resumed reply is appended. Absent or null on a run from no chat message. */
  askedMessageId?: string | null;
}

/** The state an item derives from its fields and its bot: open, answered, expired or withdrawn. */
export type NeedsYouState = 'open' | 'answered' | 'expired' | 'withdrawn';

/** Why a decision item can no longer be answered. */
export type WithdrawnCause = 'bot-removed' | 'bot-disabled' | 'approval-changed';

const ITEM_KEYS = [
  'id',
  'runId',
  'botId',
  'identity',
  'question',
  'options',
  'createdAt',
  'expiresAt',
  'evidence',
  'prompt',
  'specFolder',
  'answer',
  'resumeRequestId',
  'kind',
  'proposalType',
  'proposalFact',
  'proposalBotId',
  'sightings',
  'lastSightingRunId',
  'lastSightingSource',
  'grants',
  'argsDigest',
  'approvalKind',
  'approvedArgs',
  'shownArgs',
  'askedAgain',
  'askedAgainAt',
  'asks',
  'actionDigest',
  'masked',
  'commandKinds',
  'basePrompt',
  'earlier',
  'notice',
  'changedKeys',
  'nonce',
  'nonceSpentAt',
  'conversationId',
  'replyTarget',
  'askedMessageId',
] as const;

const GRANT_KEYS = ['kind', 'action', 'rung', 'scope', 'grantedBy', 'grantedAt'] as const;

const DAY_MS = 24 * 60 * 60 * 1000;

// ───────────────────────────────────────────────────────────────────
// 2. VALIDATION & STATE
// ───────────────────────────────────────────────────────────────────

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value !== '';
}

function isInstant(value: unknown): value is string {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value));
}

function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === 'string');
}

/**
 * Check a grant. The first three keys are set when the item is written and the
 * last three stay null until it is answered, so a grant that names a scope
 * with no actor is a torn record and is refused. When the item is answered the
 * grant's scope must equal the answer's, because the two are written in one
 * write. A grant still born open on an answered item is refused too, since a
 * writer that bypassed that write would leave it unstamped.
 *
 * @param grants - The grant as stored, or null on an item written before items carried one.
 * @param answer - The item's answer, so a stored grant can be checked against it.
 * @returns True when the grant is absent or every check passes.
 */
function validGrant(grants: unknown, answer: unknown): boolean {
  if (grants === null) return true;
  if (!isPlainObject(grants)) return false;
  if (Object.keys(grants).some((key) => !(GRANT_KEYS as readonly string[]).includes(key))) return false;
  if (!(ALL_ACTION_KINDS as readonly unknown[]).includes(grants.kind)) return false;
  if (typeof grants.action !== 'string' || grants.action.length < 1 || grants.action.length > ACTION_MAX) return false;
  if (!(GRANT_RUNGS as readonly unknown[]).includes(grants.rung)) return false;
  if (grants.scope !== null && !(ANSWER_SCOPES as readonly unknown[]).includes(grants.scope)) return false;
  if (grants.grantedBy !== null && !nonEmptyString(grants.grantedBy)) return false;
  if (grants.grantedAt !== null && !isInstant(grants.grantedAt)) return false;
  const written = [grants.scope, grants.grantedBy, grants.grantedAt];
  if (written.some((value) => value === null) && written.some((value) => value !== null)) return false;
  if (isPlainObject(answer) && grants.scope !== (answer.scope ?? 'once')) return false;
  return true;
}

/** Whether a value is a list of objects that hold exactly the given keys, each value passing its check. */
function isRowList(value: unknown, checks: Readonly<Record<string, (field: unknown) => boolean>>): boolean {
  const keys = Object.keys(checks);
  return Array.isArray(value) && value.every((row) => isPlainObject(row) && Object.keys(row).length === keys.length && keys.every((key) => (checks[key] as (field: unknown) => boolean)(row[key])));
}

const isText = (value: unknown): boolean => typeof value === 'string';

/** The first field about what the question asks and shows that does not hold, or null when all do. */
function invalidQuestionField(raw: Record<string, unknown>): string | null {
  const action = itemAction(raw as Pick<NeedsYouItem, 'approvedArgs' | 'shownArgs'>);
  const checks: Readonly<Record<string, (value: unknown) => boolean>> = {
    askedAgainAt: (value) => raw.askedAgain === 'expired' && isInstant(value),
    asks: (value) => (QUESTION_ASKS as readonly unknown[]).includes(value),
    // The digest is what a yes is bound to, so one that does not fit the stored action is a damaged item.
    actionDigest: (value) => action !== null && value === actionDigestOf(action),
    masked: (value) => typeof value === 'boolean',
    commandKinds: (value) => Array.isArray(value) && value.every((kind) => (ALL_ACTION_KINDS as readonly unknown[]).includes(kind)),
    basePrompt: nonEmptyString,
    earlier: (value) => isRowList(value, { question: isText, answer: isText }),
    notice: (value) => (ITEM_NOTICES as readonly unknown[]).includes(value),
    changedKeys: (value) => raw.notice === 'config-changed' && isRowList(value, { key: isText, before: (field) => field === null || isText(field), after: isText }),
  };
  return Object.keys(checks).find((key) => raw[key] !== undefined && !(checks[key] as (value: unknown) => boolean)(raw[key])) ?? null;
}

/**
 * Check an item's fields. An item that carries a stored state field is
 * rejected, because state is only ever derived.
 *
 * @returns The item, or a refusal naming the first bad field.
 */
export function validateNeedsYouItem(raw: unknown): Result<NeedsYouItem> {
  if (!isPlainObject(raw)) return { ok: false, reason: 'item-invalid', detail: 'expected an object' };
  const unknown = Object.keys(raw).find((key) => !(ITEM_KEYS as readonly string[]).includes(key));
  if (unknown !== undefined) return { ok: false, reason: 'unknown-key', detail: unknown };

  for (const key of ['id', 'runId', 'botId', 'identity', 'question', 'prompt'] as const) {
    if (!nonEmptyString(raw[key])) return { ok: false, reason: 'item-field-invalid', detail: key };
  }
  if (raw.id !== raw.runId) return { ok: false, reason: 'item-id-not-run-id' };
  if (!isSafeSegment(raw.id as string)) return { ok: false, reason: 'item-id-invalid' };
  if (!IDENTITY_PATTERN.test(raw.identity as string)) return { ok: false, reason: 'identity-invalid' };
  for (const key of ['createdAt', 'expiresAt'] as const) {
    if (!isInstant(raw[key])) return { ok: false, reason: 'item-field-invalid', detail: key };
  }
  if (raw.options !== null && !isStringList(raw.options)) {
    return { ok: false, reason: 'item-field-invalid', detail: 'options' };
  }
  if (!isStringList(raw.evidence)) return { ok: false, reason: 'item-field-invalid', detail: 'evidence' };
  if (raw.specFolder !== null && !nonEmptyString(raw.specFolder)) {
    return { ok: false, reason: 'item-field-invalid', detail: 'specFolder' };
  }
  if (raw.answer !== null) {
    const answer = raw.answer;
    if (!isPlainObject(answer) || typeof answer.text !== 'string' || !isInstant(answer.answeredAt)) {
      return { ok: false, reason: 'item-field-invalid', detail: 'answer' };
    }
    if (answer.by !== undefined && answer.by !== null && !(typeof answer.by === 'string' && ACTOR_PATTERN.test(answer.by))) {
      return { ok: false, reason: 'item-field-invalid', detail: 'answer.by' };
    }
    if (answer.scope !== undefined && !(ANSWER_SCOPES as readonly unknown[]).includes(answer.scope)) {
      return { ok: false, reason: 'item-field-invalid', detail: 'answer.scope' };
    }
    if (answer.surface !== undefined && !isAnswerOrigin(answer.surface)) {
      return { ok: false, reason: 'item-field-invalid', detail: 'answer.surface' };
    }
    if (answer.grantId !== undefined && !(typeof answer.grantId === 'string' && isSafeSegment(answer.grantId))) {
      return { ok: false, reason: 'item-field-invalid', detail: 'answer.grantId' };
    }
    for (const key of ['grantFrom', 'grantUntil'] as const) {
      if (answer[key] !== undefined && !isInstant(answer[key])) return { ok: false, reason: 'item-field-invalid', detail: `answer.${key}` };
    }
  }
  if (raw.resumeRequestId !== null && !nonEmptyString(raw.resumeRequestId)) {
    return { ok: false, reason: 'item-field-invalid', detail: 'resumeRequestId' };
  }
  if (raw.kind !== undefined && raw.kind !== null && !(ITEM_KINDS as readonly unknown[]).includes(raw.kind)) {
    return { ok: false, reason: 'item-field-invalid', detail: 'kind' };
  }
  if (raw.proposalType !== undefined && raw.proposalType !== null && !(PROPOSAL_TYPES as readonly unknown[]).includes(raw.proposalType)) {
    return { ok: false, reason: 'item-field-invalid', detail: 'proposalType' };
  }
  if (raw.proposalFact !== undefined && raw.proposalFact !== null) {
    const fact = raw.proposalFact;
    if (!nonEmptyString(fact) || fact.length > PROPOSAL_FACT_MAX) {
      return { ok: false, reason: 'item-field-invalid', detail: 'proposalFact' };
    }
  }
  if (raw.proposalBotId !== undefined && raw.proposalBotId !== null) {
    const botId = raw.proposalBotId;
    if (typeof botId !== 'string' || !isSafeSegment(botId)) {
      return { ok: false, reason: 'item-field-invalid', detail: 'proposalBotId' };
    }
  }
  if (raw.kind === 'memory-proposal') {
    for (const key of ['proposalType', 'proposalFact', 'proposalBotId'] as const) {
      if (raw[key] === undefined || raw[key] === null) {
        return { ok: false, reason: 'item-field-invalid', detail: key };
      }
    }
  }
  const sightings = raw.sightings ?? null;
  const lastSightingRunId = raw.lastSightingRunId ?? null;
  const lastSightingSource = raw.lastSightingSource ?? null;
  if (sightings !== null || lastSightingRunId !== null || lastSightingSource !== null) {
    // A count is a fact of what may be counted, so no other kind carries one at all.
    if (raw.kind !== 'memory-proposal') {
      const named = sightings !== null ? 'sightings' : lastSightingRunId !== null ? 'lastSightingRunId' : 'lastSightingSource';
      return { ok: false, reason: 'item-field-invalid', detail: named };
    }
    // The three travel together: a count with no run, or a run with no source, reads as half a sighting.
    for (const [key, value] of [['sightings', sightings], ['lastSightingRunId', lastSightingRunId], ['lastSightingSource', lastSightingSource]] as const) {
      if (value === null) return { ok: false, reason: 'item-field-invalid', detail: key };
    }
    // The first proposal is the item itself, so a stored count is always the second sighting or later.
    if (typeof sightings !== 'number' || !Number.isSafeInteger(sightings) || sightings < 2) {
      return { ok: false, reason: 'item-field-invalid', detail: 'sightings' };
    }
    if (typeof lastSightingRunId !== 'string' || !isSafeSegment(lastSightingRunId)) {
      return { ok: false, reason: 'item-field-invalid', detail: 'lastSightingRunId' };
    }
    if (typeof lastSightingSource !== 'string' || lastSightingSource.length > SIGHTING_SOURCE_MAX || !SIGHTING_SOURCE_PATTERN.test(lastSightingSource)) {
      return { ok: false, reason: 'item-field-invalid', detail: 'lastSightingSource' };
    }
  }
  if (raw.conversationId !== undefined && raw.conversationId !== null && !(typeof raw.conversationId === 'string' && isSafeSegment(raw.conversationId))) {
    return { ok: false, reason: 'item-field-invalid', detail: 'conversationId' };
  }
  for (const key of ['replyTarget', 'askedMessageId'] as const) {
    if (raw[key] !== undefined && raw[key] !== null && !(typeof raw[key] === 'string' && raw[key] !== '')) {
      return { ok: false, reason: 'item-field-invalid', detail: key };
    }
  }
  if (raw.grants !== undefined && !validGrant(raw.grants, raw.answer)) {
    return { ok: false, reason: 'item-field-invalid', detail: 'grants' };
  }
  if (raw.argsDigest !== undefined && raw.argsDigest !== null) {
    if (typeof raw.argsDigest !== 'string' || !/^sha256:[0-9a-f]{64}$/.test(raw.argsDigest)) {
      return { ok: false, reason: 'item-field-invalid', detail: 'argsDigest' };
    }
  }
  if (raw.nonce !== undefined && raw.nonce !== null) {
    if (typeof raw.nonce !== 'string' || !/^[0-9a-f]{32}$/.test(raw.nonce)) {
      return { ok: false, reason: 'item-field-invalid', detail: 'nonce' };
    }
  }
  if (raw.nonceSpentAt !== undefined && raw.nonceSpentAt !== null && !isInstant(raw.nonceSpentAt)) {
    return { ok: false, reason: 'item-field-invalid', detail: 'nonceSpentAt' };
  }
  const boundDigest = raw.argsDigest !== undefined && raw.argsDigest !== null;
  const boundNonce = raw.nonce !== undefined && raw.nonce !== null;
  if (boundDigest !== boundNonce) {
    return { ok: false, reason: 'item-field-invalid', detail: boundDigest ? 'nonce' : 'argsDigest' };
  }
  if ((raw.nonceSpentAt !== undefined && raw.nonceSpentAt !== null) && !boundNonce) {
    return { ok: false, reason: 'item-field-invalid', detail: 'nonceSpentAt' };
  }
  if (raw.approvalKind !== undefined && raw.approvalKind !== null) {
    if (!boundDigest || typeof raw.approvalKind !== 'string' || !isUngatedActionKind(raw.approvalKind)) {
      return { ok: false, reason: 'item-field-invalid', detail: 'approvalKind' };
    }
  }
  if (raw.approvedArgs !== undefined && raw.approvedArgs !== null) {
    const approvedArgs = raw.approvedArgs;
    if (!boundDigest || typeof approvedArgs !== 'string') {
      return { ok: false, reason: 'item-field-invalid', detail: 'approvedArgs' };
    }
    let canonical: string | null = null;
    try {
      canonical = canonicalArguments(JSON.parse(approvedArgs));
    } catch {
      canonical = null;
    }
    if (canonical === null || canonical !== approvedArgs || argsDigestOfCanonicalText(approvedArgs) !== raw.argsDigest) {
      return { ok: false, reason: 'item-field-invalid', detail: 'approvedArgs' };
    }
  }
  if (raw.shownArgs !== undefined && raw.shownArgs !== null) {
    let canonical: string | null = null;
    try {
      canonical = typeof raw.shownArgs === 'string' ? canonicalArguments(JSON.parse(raw.shownArgs)) : null;
    } catch {
      canonical = null;
    }
    if (canonical === null || canonical !== raw.shownArgs) return { ok: false, reason: 'item-field-invalid', detail: 'shownArgs' };
  }
  if (raw.askedAgain !== undefined && raw.askedAgain !== null && !nonEmptyString(raw.askedAgain)) {
    return { ok: false, reason: 'item-field-invalid', detail: 'askedAgain' };
  }
  const badField = invalidQuestionField(raw);
  if (badField !== null) return { ok: false, reason: 'item-field-invalid', detail: badField };
  return { ok: true, value: raw as unknown as NeedsYouItem };
}

/**
 * An item's review kind. A stored item keeps whatever it holds, and absent or
 * null reads as kind: 'decision'.
 */
export function itemKind(item: Pick<NeedsYouItem, 'kind'>): ItemKind {
  return item.kind ?? 'decision';
}

/**
 * The sentence a fatigue notice asks at a threshold, naming the reason the
 * bot failed most often when one is known.
 */
export function fatigueQuestion(threshold: number, reason: string | null): string {
  if (reason === null) return `This bot failed ${threshold} runs in a row. Enable it again?`;
  return `This bot failed ${threshold} runs in a row, most often ${reason}. Enable it again?`;
}

/** True for a question fatigueQuestion writes, at any threshold and with or without a reason. */
export function isFatigueQuestion(question: string): boolean {
  return /^This bot failed \d+ runs in a row(, most often .+)?\. Enable it again\?$/.test(question);
}

/**
 * Whether an item is the runtime's own question after repeated failures. The item says so itself, because a bot can
 * write the same sentence over an action and would get a yes past every check of an approval. The words count only on
 * an item from before items said what they ask.
 */
export function isFatigueItem(item: Pick<NeedsYouItem, 'asks' | 'notice' | 'question'>): boolean {
  if (item.notice !== undefined) return item.notice === 'fatigue';
  return item.asks === undefined && isFatigueQuestion(item.question);
}

/**
 * Derive an item's state. An answer wins; an unanswered item past its
 * expiry is expired and is never answered automatically.
 *
 * @param item - The item.
 * @param now - The instant to judge at; defaults to now.
 */
export function needsYouState(item: Pick<NeedsYouItem, 'answer' | 'expiresAt'>, now: Date = new Date()): NeedsYouState {
  if (item.answer !== null) return 'answered';
  return now.getTime() >= Date.parse(item.expiresAt) ? 'expired' : 'open';
}

/**
 * The expiry instant for an item created at `createdAt`.
 *
 * @param expiryDays - The repository's `needsYou.expiryDays`.
 */
export function needsYouExpiry(createdAt: Date, expiryDays: number): string {
  return new Date(createdAt.getTime() + expiryDays * DAY_MS).toISOString();
}

/** The action an item shows, bound or only shown, null when it shows none. An empty set of arguments shows nothing. */
export function itemAction(item: Pick<NeedsYouItem, 'approvedArgs' | 'shownArgs'>): string | null {
  const text = item.approvedArgs ?? item.shownArgs ?? null;
  return text === null || text === '{}' ? null : text;
}

/** What an item asks for: the stored word, or the same rule read from an item written before items stored one. */
export function itemAsks(item: Pick<NeedsYouItem, 'asks' | 'question' | 'options' | 'approvedArgs' | 'shownArgs'>): QuestionAsks {
  return item.asks ?? asksOf({ question: askedQuestion(item), options: item.options, action: itemAction(item) });
}

/**
 * The kind an item's approval covers. An item stored as an answer approves nothing, so it has no kind whatever its
 * words say. Else it is the kind captured before the question
 * was rendered with arguments, else the grant written beside its answer, else
 * the kind the question classifies to.
 */
export function approvalKindOf(item: Pick<NeedsYouItem, 'asks' | 'approvalKind' | 'grants' | 'question'>): ActionKind {
  if (item.asks === 'answer') return ACTION_KIND_FALLBACK;
  if (item.approvalKind !== undefined && item.approvalKind !== null) return item.approvalKind;
  if (item.grants !== null && item.grants !== undefined) return item.grants.kind;
  const classified = classifyAction(item.question);
  return classified.ok ? classified.value : 'other';
}

/** The most argument text a question shows for chat, in UTF-8 bytes. */
export const APPROVAL_ARGS_PREVIEW_BYTES = 2048;

/** The first whole characters of a string that fit in a byte bound. */
function previewOf(text: string, maxBytes: number): string {
  let out = '';
  let used = 0;
  for (const character of text) {
    const size = Buffer.byteLength(character, 'utf8');
    if (used + size > maxBytes) break;
    out += character;
    used += size;
  }
  return out;
}

/**
 * Render a question with canonical arguments that were already serialized, so
 * the shown text and the digest cover one canonical text.
 */
function renderQuestionWithCanonical(question: string, text: string): string {
  const bytes = Buffer.byteLength(text, 'utf8');
  if (bytes <= APPROVAL_ARGS_PREVIEW_BYTES) return `${question}\nArguments: ${text}`;
  return `${question}\nArguments (first 2 KB of ${bytes} bytes, truncated): ${previewOf(text, APPROVAL_ARGS_PREVIEW_BYTES)}…`;
}

/** An item's question as the bot asked it, without the arguments an ungated approval wrote behind it. */
export function askedQuestion(item: Pick<NeedsYouItem, 'question' | 'approvedArgs'>): string {
  if (typeof item.approvedArgs !== 'string') return item.question;
  const shown = renderQuestionWithCanonical('', item.approvedArgs);
  return item.question.endsWith(shown) ? item.question.slice(0, -shown.length) : item.question;
}

/**
 * Render a question with the canonical arguments an ungated approval covers,
 * so the operator reads exactly what the digest binds. Arguments larger than
 * 2 KB show their first 2 KB with a count and a truncation note; the digest
 * still covers every byte.
 *
 * @param question - The question as the bot asked it.
 * @param args - The action's arguments.
 * @returns The chat text showing both.
 */
export function renderApprovalQuestion(question: string, ...given: [args?: unknown]): string {
  const text = given.length === 0 ? canonicalArguments() : canonicalArguments(given[0]);
  return renderQuestionWithCanonical(question, text);
}

/** What an item stores about the action it shows, nothing when it shows none. */
function actionFacts(action: string | null): Pick<NeedsYouItem, 'actionDigest' | 'masked' | 'commandKinds'> {
  if (action === null) return {};
  const parsed = JSON.parse(action) as unknown;
  const command = isPlainObject(parsed) ? parsed.command : undefined;
  return {
    actionDigest: actionDigestOf(action),
    masked: isMaskedAction(action),
    ...(typeof command === 'string' ? { commandKinds: commandKinds(command) } : {}),
  };
}

/**
 * Store on an item at ask time what it asks for and which action it shows.
 * An ungated-kind approval is also bound to a digest of its arguments and a
 * fresh one-time nonce, and its question shows the arguments. A gated kind
 * is bound to nothing and keeps the arguments it named beside the question,
 * and only an open, unbound, unspent item is bound. A question that asks for
 * an answer is bound to nothing and carries no grant, so no answer to it can
 * be read as an approval.
 *
 * @param item - The item a parked run raised.
 * @param args - The arguments the action will run with.
 * @returns The bound item, or a refusal naming why the item or arguments were refused.
 */
export function prepareApprovalItem(item: NeedsYouItem, ...given: [args?: unknown]): Result<NeedsYouItem> {
  const kind = approvalKindOf(item);
  const isBound = isUngatedActionKind(kind);
  if (isBound && item.answer !== null) return { ok: false, reason: 'item-answered' };
  if (item.nonceSpentAt !== undefined && item.nonceSpentAt !== null) return { ok: false, reason: 'approval-reused' };
  if ((item.argsDigest ?? null) !== null || (item.nonce ?? null) !== null) return { ok: false, reason: 'approval-already-bound' };
  if (needsYouState(item) !== 'open') return { ok: false, reason: 'item-expired' };
  let canonical: string;
  try {
    canonical = given.length === 0 ? canonicalArguments() : canonicalArguments(given[0]);
  } catch (error: unknown) {
    if (error instanceof CanonicalArgumentsError) return { ok: false, reason: 'args-invalid', detail: error.message };
    throw error;
  }
  const action = canonical === '{}' ? null : canonical;
  const asks = asksOf({ question: item.question, options: item.options, action });
  if (asks === 'answer') return { ok: true, value: { ...item, asks, grants: null } };
  const facts = { asks, ...actionFacts(action) };
  if (!isBound) return { ok: true, value: { ...item, ...facts, ...(action === null ? {} : { shownArgs: action }) } };
  return {
    ok: true,
    value: {
      ...item,
      ...facts,
      question: renderQuestionWithCanonical(item.question, canonical),
      approvalKind: kind,
      approvedArgs: canonical,
      argsDigest: argsDigestOfCanonicalText(canonical),
      nonce: newApprovalNonce(),
      nonceSpentAt: null,
    },
  };
}

// ───────────────────────────────────────────────────────────────────
// 3. WRITE & READ
// ───────────────────────────────────────────────────────────────────

/**
 * Validate and write an item by temp file and rename to
 * `<state root>/<identity key>/needs-you/<item id>.json`.
 *
 * @returns The item file path, or the validation refusal; nothing is written on a refusal.
 */
export function writeNeedsYouItem(stateRoot: string, item: NeedsYouItem): Result<string> {
  const valid = validateNeedsYouItem(item);
  if (!valid.ok) return valid;
  ensureIdentityState(stateRoot, item.identity);
  const path = needsYouFile(stateRoot, item.identity, item.id);
  writeStateAtomic(path, item);
  return { ok: true, value: path };
}

/** A stored answer with its optional fields filled in. The surface stays absent when none was stored. */
export type NormalizedAnswer = Required<Pick<NeedsYouAnswer, 'text' | 'answeredAt' | 'by' | 'scope'>> & Pick<NeedsYouAnswer, 'surface' | 'grantId' | 'grantFrom' | 'grantUntil'>;

/**
 * Fill in an answer's optional fields. A read never rewrites the file on disk,
 * so an answer stored before answers named anyone, or before a scope existed,
 * keeps its stored shape and reads here as `by: null` and `scope: 'once'`. The
 * surface is added only when one was stored, so an answer that named none
 * reads with no surface key at all.
 */
export function normalizeAnswer(answer: NeedsYouAnswer): NormalizedAnswer {
  return {
    text: answer.text,
    answeredAt: answer.answeredAt,
    by: answer.by ?? null,
    scope: answer.scope ?? 'once',
    ...(typeof answer.surface === 'string' ? { surface: answer.surface } : {}),
    ...(typeof answer.grantId === 'string' ? { grantId: answer.grantId } : {}),
    ...(typeof answer.grantFrom === 'string' ? { grantFrom: answer.grantFrom } : {}),
    ...(typeof answer.grantUntil === 'string' ? { grantUntil: answer.grantUntil } : {}),
  };
}

/**
 * Read one item back. A missing grant reads as null, so an item written before
 * items carried one reads the same shape as a fresh one.
 *
 * @returns The item, or a refusal (`item-missing`, `item-unreadable`, a validation reason).
 */
export function readNeedsYouItem(stateRoot: string, identity: string, itemId: string): Result<NeedsYouItem> {
  const path = needsYouFile(stateRoot, identity, itemId);
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch (error: unknown) {
    const code = (error as NodeJS.ErrnoException | null)?.code;
    if (code === 'ENOENT') return { ok: false, reason: 'item-missing' };
    return { ok: false, reason: 'item-unreadable', detail: code ?? 'unknown error' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'item-invalid', detail: 'not valid JSON' };
  }
  const valid = validateNeedsYouItem(parsed);
  if (!valid.ok) return valid;
  return {
    ok: true,
    value: {
      ...valid.value,
      answer: valid.value.answer === null ? null : normalizeAnswer(valid.value.answer),
      grants: valid.value.grants ?? null,
    },
  };
}

// ───────────────────────────────────────────────────────────────────
// 4. LISTING, HOLD & RESUME
// ───────────────────────────────────────────────────────────────────

/** An item read back with its state derived at one instant. */
export interface NeedsYouListing {
  item: NeedsYouItem;
  state: NeedsYouState;
  /** Why a withdrawn item can no longer be answered, else null. */
  withdrawnCause: WithdrawnCause | null;
}

/** Per-listing caches, so one read touches each bot's approval and switch and each parked record once. */
interface WithdrawnCache {
  disabled: Map<string, boolean>;
  approvals: Map<string, DefinitionApproval | null>;
  records: Map<string, RunRecord | null>;
}

function emptyCache(): WithdrawnCache {
  return { disabled: new Map(), approvals: new Map(), records: new Map() };
}

/**
 * Why a decision item can no longer be answered, in a fixed order: the bot's
 * BOT.md is gone from an existing checkout, its disabled switch is set, or the
 * approval now in force differs from the one its parked run ran under. A
 * missing checkout root judges no removal, an unreadable parked record falls
 * back to whether an approval reads, and a keyless record compares the
 * definition digest alone.
 */
export function withdrawnCause(
  input: { stateRoot: string; identity: string; item: Pick<NeedsYouItem, 'kind' | 'botId' | 'runId' | 'question'>; checkoutRoot?: string | null },
  cache: WithdrawnCache = emptyCache(),
): WithdrawnCause | null {
  const { stateRoot, identity, item } = input;
  if (itemKind(item) !== 'decision') return null;
  if (!isSafeSegment(item.botId)) return null;
  if (typeof input.checkoutRoot === 'string' && input.checkoutRoot !== '' && existsSync(input.checkoutRoot) && !existsSync(join(input.checkoutRoot, 'bots', item.botId, 'BOT.md'))) {
    return 'bot-removed';
  }
  let disabled = cache.disabled.get(item.botId);
  if (disabled === undefined) {
    disabled = readSwitch(stateRoot, identity, item.botId, 'disabled') !== null;
    cache.disabled.set(item.botId, disabled);
  }
  // The fatigue question is the runtime's own stop notice, which the enable verb and the operator answer
  // while the bot is still disabled; its switch must not withdraw the one question that asks to lift it.
  if (disabled && !isFatigueItem(item)) return 'bot-disabled';
  let approval = cache.approvals.get(item.botId);
  if (approval === undefined) {
    approval = readApproval(stateRoot, identity, item.botId);
    cache.approvals.set(item.botId, approval);
  }
  if (approval === null) return 'approval-changed';
  const recordKey = `${identity}\u0000${item.runId}`;
  let record = cache.records.get(recordKey);
  if (record === undefined) {
    const read = readRunRecord(stateRoot, identity, item.runId);
    record = read.ok ? read.value.record : null;
    cache.records.set(recordKey, record);
  }
  // A parked record that does not read falls back to the approval's existence alone.
  if (record === null) return null;
  if (typeof record.identity.approvalKey === 'string') {
    return record.identity.approvalKey === approvalKeyOf(approval) ? null : 'approval-changed';
  }
  return approval.definitionDigest === record.identity.definitionDigest ? null : 'approval-changed';
}

/**
 * List every readable item of one identity with its derived state, oldest
 * first. A damaged item file is skipped and named, never fatal, so one bad
 * file cannot hide the rest of the inbox. Only a missing folder means no
 * items; a folder that exists but cannot be listed is reported, because an
 * empty answer there would hide every open item.
 *
 * @returns The listings, the ids of files that did not read, and the error
 *   code when the folder could not be listed (null otherwise).
 */
export function listNeedsYouItems(
  stateRoot: string,
  identity: string,
  now: Date = new Date(),
  checkoutRoot?: string | null,
): { items: NeedsYouListing[]; unreadable: string[]; listError: string | null } {
  const folder = identityStatePaths(stateRoot, identity).needsYou;
  let names: string[];
  try {
    names = readdirSync(folder);
  } catch (error: unknown) {
    const code = (error as NodeJS.ErrnoException | null)?.code;
    if (code === 'ENOENT') return { items: [], unreadable: [], listError: null };
    return { items: [], unreadable: [], listError: typeof code === 'string' ? code : 'unknown error' };
  }
  const cache = emptyCache();
  const items: NeedsYouListing[] = [];
  const unreadable: string[] = [];
  for (const name of names) {
    if (!name.endsWith('.json')) continue;
    const id = name.slice(0, -'.json'.length);
    if (!isSafeSegment(id)) continue;
    const read = readNeedsYouItem(stateRoot, identity, id);
    if (!read.ok) {
      unreadable.push(id);
      continue;
    }
    const base = needsYouState(read.value, now);
    let state: NeedsYouState = base;
    let cause: WithdrawnCause | null = null;
    if (base === 'open' && itemKind(read.value) === 'decision') {
      cause = withdrawnCause({ stateRoot, identity, item: read.value, checkoutRoot }, cache);
      if (cause !== null) state = 'withdrawn';
    }
    items.push({ item: read.value, state, withdrawnCause: cause });
  }
  items.sort((a, b) => Date.parse(a.item.createdAt) - Date.parse(b.item.createdAt));
  return { items, unreadable, listError: null };
}

/**
 * The item that holds a bot: unanswered and not past its expiry. An answered
 * or expired item holds nothing, so no item can hold a bot past its expiry.
 *
 * @returns The oldest open item of the bot, or null.
 */
export function openItemForBot(
  stateRoot: string,
  identity: string,
  botId: string,
  now: Date = new Date(),
  checkoutRoot?: string | null,
): NeedsYouItem | null {
  const open = listNeedsYouItems(stateRoot, identity, now, checkoutRoot).items.find(
    (listing) => listing.item.botId === botId && listing.state === 'open',
  );
  return open?.item ?? null;
}

/** What holds a bot: an open item, item files that do not read and may be its own, or a folder that cannot be listed. */
export type BotHold =
  | { kind: 'open'; item: NeedsYouItem }
  | { kind: 'unreadable'; itemIds: string[] }
  | { kind: 'unlistable'; code: string };

/** The bot id a damaged item file still names, when its JSON parses that far. */
function peekBotId(stateRoot: string, identity: string, itemId: string): string | null {
  try {
    const parsed = JSON.parse(readFileSync(needsYouFile(stateRoot, identity, itemId), 'utf8')) as { botId?: unknown };
    return typeof parsed.botId === 'string' ? parsed.botId : null;
  } catch {
    return null;
  }
}

/**
 * Decide whether a bot is held. An open item of the bot holds it. An item
 * file that does not read holds it too, unless the file still names another
 * bot: an item's file name is its run id and never names the bot, so a damaged
 * item that might be this bot's must hold, the same way a damaged stop switch
 * still stops. A folder that cannot be listed holds every bot for the same
 * reason. A hold that fails open would let a bot run past a question.
 *
 * @returns The hold, or null when nothing holds the bot.
 */
export function holdForBot(stateRoot: string, identity: string, botId: string, now: Date = new Date(), checkoutRoot?: string | null): BotHold | null {
  const { items, unreadable, listError } = listNeedsYouItems(stateRoot, identity, now, checkoutRoot);
  // Any item in a folder that cannot be listed may be this bot's open question.
  if (listError !== null) return { kind: 'unlistable', code: listError };
  const open = items.find((listing) => {
    // A review item asks about a fact or a draft and never about the bot's own work, so it holds no bot and needs no resume.
    const kind = itemKind(listing.item);
    return kind === 'decision' && listing.item.botId === botId && listing.state === 'open';
  });
  if (open !== undefined) return { kind: 'open', item: open.item };
  const mine = unreadable.filter((itemId) => {
    const named = peekBotId(stateRoot, identity, itemId);
    return named === null || named === botId;
  });
  return mine.length > 0 ? { kind: 'unreadable', itemIds: mine } : null;
}

/**
 * Whether a resume request has still to run: it sits in the watched folder or
 * is claimed. A request id that is not a safe name cannot be looked up, so it
 * counts as still to run, the side that keeps the answered work.
 */
export function resumeRequestPending(stateRoot: string, identity: string, requestId: string): boolean {
  if (!isSafeSegment(requestId)) return true;
  const folders = identityStatePaths(stateRoot, identity).requests;
  return existsSync(join(folders.inbox, `${requestId}.json`)) || existsSync(join(folders.claimed, `${requestId}.json`));
}

/**
 * An answered item of the bot whose resume has not run: no resume request
 * recorded yet, or its request still queued or claimed. While one exists the
 * bot's other unattended runs wait, because a run started in between could
 * take the lease the resume needs, or park a new question that then refuses
 * the resume, and either way the answered work would never continue.
 *
 * @returns The oldest such item, or null.
 */
export function itemAwaitingResume(stateRoot: string, identity: string, botId: string, now: Date = new Date()): NeedsYouItem | null {
  const waiting = listNeedsYouItems(stateRoot, identity, now).items.find(({ item, state }) => {
    // A review item asks about a fact or a draft and never about the bot's own work, so it holds no bot and needs no resume.
    const kind = itemKind(item);
    return (
      kind === 'decision' &&
      item.botId === botId &&
      state === 'answered' &&
      (item.resumeRequestId === null || resumeRequestPending(stateRoot, identity, item.resumeRequestId))
    );
  });
  return waiting?.item ?? null;
}

/** The most characters the words of an answer may hold, so the next prompt can be measured before the question is asked. */
export const ANSWER_TEXT_MAX = 2000;

/** What a plain no tells the resumed run, so a refusal is never read as a go-ahead. */
const DECLINED_INSTRUCTION = 'The operator declined this action. Do not do it and do not reach the same result another way. Say in your output that it was not done, and carry on only with work that does not need it.';

/** What a no with words tells it. The words may ask for the same result another way, so they decide that. */
const DECLINED_WITH_WORDS_INSTRUCTION = "The operator declined this action. Do not do it. Follow the operator's words instead. Do not reach the same result another way unless those words say so.";

/** What an answer tells it, because a run that reads `yes` could take it for the go-ahead of an action. */
const ANSWER_INSTRUCTION = 'This is an answer and not an approval. Ask again before an action that needs one.';

/** What one of the offered options tells it. Told to ask again, a run would ask a person the same question twice. */
const OPTION_INSTRUCTION = 'This settles the question above and nothing else. Ask again before any action the question does not name.';

/** One file in backticks. A colon or a backslash would let an address or another kind of place stand there. */
const FILE_IN_QUESTION = '`[^`\\s:\\\\]+`';

/**
 * The questions an offered option settles: the two the factory bots print word for word. An option passes none of the
 * checks an approval does, so any other question stays an answer. Judging the words instead cannot work, since a
 * payment or a delete can be asked for in words no list holds.
 */
const SETTLED_BY_OPTION = [
  /^Plan [\w/-]+ is ready\. Do you approve it\?$/,
  new RegExp(`^May I change ${FILE_IN_QUESTION}(?:(?:, | and |, and )${FILE_IN_QUESTION})*\\?$`),
];

/** Whether an answer settles its question: one of the fixed questions, answered with an option it offered. */
function settlesQuestion(item: NeedsYouItem, question: string, text: string): boolean {
  return (item.options ?? []).some((option) => picksOption(option.trim(), text)) && SETTLED_BY_OPTION.some((fixed) => fixed.test(question));
}

/**
 * Whether an answer picks this option, alone or with words after it, such as `change: keep the name`. The publisher
 * reads an approve with it too, so on the fixed questions a bot
 * and the check of its edits read one text the same way.
 */
export function picksOption(option: string, text: string): boolean {
  const said = text.trim();
  // The option has to end there, or `approved? no` and `approve nothing yet` would count as `approve`.
  return option !== '' && said.startsWith(option) && /^(?:\s*[\n:,.!]|$)/.test(said.slice(option.length));
}

/**
 * Whether an answered approval says no. The scope given stands. Only an answer stored before a scope was written
 * beside it is read by its words, so an old no never approves.
 */
export function isDeclined(item: NeedsYouItem): boolean {
  if (item.answer === null || itemAsks(item) === 'answer') return false;
  const granted = item.grants?.scope ?? null;
  return item.answer.scope === 'deny' || granted === 'deny' || (granted === null && isNoAnswer(item.answer.text));
}

/**
 * The questions of a chain that are over once an item is answered, for the next item to carry: those the item already
 * carries and then its own.
 */
export function earlierOf(item: NeedsYouItem): EarlierQuestion[] {
  const own = item.answer === null ? [] : [{ question: askedQuestion(item), answer: item.answer.text }];
  return [...(item.earlier ?? []), ...own];
}

/**
 * The prompt of a run resumed after an answer: the prompt of the first run of
 * the chain, then the older questions, then the newest question and answer. It
 * is never built from the prompt of the run that asked, because that one holds
 * the action an older yes approved, and a third run would read it as approved
 * twice. The first prompt already names the bound spec folder, so the resumed
 * run binds the same one.
 *
 * Only the newest answer writes an action line. A yes names the approved
 * action, a no names the declined one, and an answer to a question that asked
 * for no approval names none. It says that it settles only that question when
 * it is an offered option of a fixed factory question, that it was
 * declined when the person said so with the scope, and else that it approves
 * nothing.
 *
 * @returns The prompt, or `item-not-answered` for an item with no answer.
 */
export function buildResumedPrompt(item: NeedsYouItem): Result<string> {
  if (item.answer === null) return { ok: false, reason: 'item-not-answered' };
  const isApproval = itemAsks(item) === 'approval';
  const question = askedQuestion(item);
  const lines = [item.basePrompt ?? item.prompt, ''];
  for (const older of item.earlier ?? []) {
    // On one line, so an older answer of several lines cannot stand there as a line of its own.
    lines.push(`Earlier question: ${older.question} Answer: ${older.answer.replace(/\s+/g, ' ').trim()}. This is over and approves nothing now.`);
  }
  lines.push('An earlier run of this bot stopped to ask the operator a question. The operator has answered it.', `Question: ${question}`);
  if (!isApproval && item.options !== null && item.options.length > 0) lines.push(`Options offered: ${item.options.join(' | ')}`);
  lines.push(`Answer: ${item.answer.text}`);
  if (!isApproval) {
    if (item.answer.scope === 'deny') {
      lines.push(isNoAnswer(item.answer.text) ? DECLINED_INSTRUCTION : DECLINED_WITH_WORDS_INSTRUCTION);
      return { ok: true, value: lines.join('\n') };
    }
    lines.push(settlesQuestion(item, question, item.answer.text) ? OPTION_INSTRUCTION : ANSWER_INSTRUCTION, 'Continue the work from where that run stopped, following the answer.');
    return { ok: true, value: lines.join('\n') };
  }
  const action = itemAction(item);
  const scope = item.grants?.scope ?? null;
  if (scope !== null) lines.push(`Granted scope: ${scope}`);
  if (isDeclined(item)) {
    lines.push(`Declined action: ${action ?? question}`, isNoAnswer(item.answer.text) ? DECLINED_INSTRUCTION : DECLINED_WITH_WORDS_INSTRUCTION);
  } else {
    if (action !== null) lines.push(`Approved action (use exactly this, ask again for anything else): ${action}`);
    lines.push('Continue the work from where that run stopped, following the answer.');
  }
  return { ok: true, value: lines.join('\n') };
}

/**
 * Settle a question a live standing grant answers. The item is written
 * answered `approve`, or `yes` where it asked for no approval, by the operator who gave the grant, with scope once and
 * the grant's id, and its resume is queued the way an operator's answer queues
 * it, so the bot never waits on a question the operator already approved and a
 * reader can tell the grant answered it.
 *
 * The answer holds the item's lock, the one an operator's answer takes, and
 * reads the item again under it, so an operator who answered first keeps their
 * answer. A request or queue refusal after the answer is written puts the open
 * item back, so the operator still sees the question and any answer settles it.
 *
 * @returns The answered item naming its resume request, or the lock, read,
 *   write, request or queue refusal.
 */
export function answerByGrant(input: {
  stateRoot: string;
  item: NeedsYouItem;
  grant: Pick<AnyGrant, 'grantId' | 'grantedBy' | 'grantedAt' | 'expiresAt'>;
  checkoutRoot: string;
  enqueue: (stateRoot: string, request: QueuedRequest) => Result<EnqueueResult>;
  now?: Date;
}): Result<NeedsYouItem> {
  const lock = acquireItemLock(input.stateRoot, input.item.identity, input.item.id);
  if (!lock.ok) return lock;
  try {
    return answerByGrantLocked(input);
  } finally {
    releaseItemLock(lock.value);
  }
}

/** Everything after the lock, so the read, the answer and its resume all happen while the lock is held. */
function answerByGrantLocked(input: {
  stateRoot: string;
  item: NeedsYouItem;
  grant: Pick<AnyGrant, 'grantId' | 'grantedBy' | 'grantedAt' | 'expiresAt'>;
  checkoutRoot: string;
  enqueue: (stateRoot: string, request: QueuedRequest) => Result<EnqueueResult>;
  now?: Date;
}): Result<NeedsYouItem> {
  const now = input.now ?? new Date();
  const answeredAt = now.toISOString();
  const { grant } = input;
  const read = readNeedsYouItem(input.stateRoot, input.item.identity, input.item.id);
  if (!read.ok) return read;
  const item = read.value;
  if (item.answer !== null) return { ok: false, reason: 'item-answered-differently', detail: `answered at ${normalizeAnswer(item.answer).answeredAt}` };
  const cause = withdrawnCause({ stateRoot: input.stateRoot, identity: item.identity, item, checkoutRoot: input.checkoutRoot });
  if (cause !== null) return { ok: false, reason: 'item-withdrawn', detail: cause };
  const answered: NeedsYouItem = { ...item, answer: { text: itemAsks(item) === 'approval' ? 'approve' : 'yes', answeredAt, by: grant.grantedBy, scope: 'once', grantId: grant.grantId, grantFrom: grant.grantedAt, grantUntil: grant.expiresAt }, grants: item.grants === undefined || item.grants === null ? null : { ...item.grants, scope: 'once', grantedBy: grant.grantedBy, grantedAt: answeredAt } };
  const written = writeNeedsYouItem(input.stateRoot, answered);
  if (!written.ok) return written;
  const request = buildRequest({ kind: 'resume', workflowId: item.botId, source: ANSWER_SOURCE, eventId: item.id, origin: `standing grant ${grant.grantId} for needs-you item ${item.id}`, conversationId: item.conversationId ?? null, delivery: item.replyTarget ?? null, target: { identity: item.identity, path: input.checkoutRoot }, now });
  // An answered item with no resume would hold the bot with no question left to answer, so a refusal here puts the open item back.
  if (!request.ok) return reopened(input.stateRoot, item, request);
  const sent = input.enqueue(input.stateRoot, request.value);
  if (!sent.ok) return reopened(input.stateRoot, item, sent);
  const resumed: NeedsYouItem = { ...answered, resumeRequestId: sent.value.requestId };
  const again = writeNeedsYouItem(input.stateRoot, resumed);
  if (!again.ok) return again;
  writeGenerationStamp(input.stateRoot, item.identity, now);
  return { ok: true, value: resumed };
}

/** The arguments one use of an approval presents at the point of use. */
export interface ApprovalUseInput {
  stateRoot: string;
  identity: string;
  itemId: string;
  /** The action's current arguments; their digest must equal the approved one. */
  args: unknown;
  /** The one-time nonce issued with the item. Ignored for a gated kind. */
  nonce?: string;
  now?: Date;
}

/**
 * Use an approval at the point of use. A gated kind passes unchanged. For an
 * ungated kind the item is read under its lock, checked against the presented
 * nonce and the digest of the current arguments, and marked spent in one
 * atomic write before the action may run. A second use or any refusal writes
 * nothing, so the nonce stays unspent until a matching use claims it.
 *
 * @returns The item with its nonce marked spent, or the refusal.
 */
export function useApproval(input: ApprovalUseInput): Result<NeedsYouItem> {
  if (!isSafeSegment(input.itemId)) return { ok: false, reason: 'approval-unreadable', detail: 'item id' };
  const lock = acquireItemLock(input.stateRoot, input.identity, input.itemId);
  if (!lock.ok) {
    return lock.reason === 'item-unknown' ? { ok: false, reason: 'approval-unreadable', detail: lock.detail ?? input.itemId } : lock;
  }
  try {
    const read = readNeedsYouItem(input.stateRoot, input.identity, input.itemId);
    if (!read.ok) return { ok: false, reason: 'approval-unreadable', detail: read.reason };
    const item = read.value;
    const check = checkApprovalUse({
      item,
      kind: approvalKindOf(item),
      args: input.args,
      ...(input.nonce !== undefined ? { nonce: input.nonce } : {}),
    });
    if (!check.ok) return check;
    if (!check.value.checked) return { ok: true, value: item };
    const now = input.now ?? new Date();
    const spent: NeedsYouItem = { ...item, nonceSpentAt: now.toISOString() };
    const written = writeNeedsYouItem(input.stateRoot, spent);
    if (!written.ok) return { ok: false, reason: 'approval-unreadable', detail: written.reason };
    return { ok: true, value: spent };
  } finally {
    releaseItemLock(lock.value);
  }
}

/** The arguments one release presents to clear a spend that started no child. */
export interface ApprovalReleaseInput {
  stateRoot: string;
  identity: string;
  itemId: string;
  /** The exact instant the calling run wrote into nonceSpentAt when it spent the approval. */
  spentAt: string;
}

/**
 * Release one approval spend whose dispatch started no child. Runs under the
 * same item lock useApproval takes, reads the item, and clears nonceSpentAt
 * only when the stored instant is still the exact one the calling run wrote;
 * any other stored instant belongs to another use and is left unchanged, and
 * a mismatch writes nothing.
 *
 * @returns The item after the release, or the lock, read or write refusal.
 */
export function releaseApproval(input: ApprovalReleaseInput): Result<NeedsYouItem> {
  // A release is a best-effort rollback after a dispatch that started no child, so a filesystem
  // error at the lock, read, write or unlock is a refusal the caller keeps with its own outcome.
  try {
    if (!isSafeSegment(input.itemId)) return { ok: false, reason: 'approval-unreadable', detail: 'item id' };
    const lock = acquireItemLock(input.stateRoot, input.identity, input.itemId);
    if (!lock.ok) {
      return lock.reason === 'item-unknown' ? { ok: false, reason: 'approval-unreadable', detail: lock.detail ?? input.itemId } : lock;
    }
    try {
      const read = readNeedsYouItem(input.stateRoot, input.identity, input.itemId);
      if (!read.ok) return { ok: false, reason: 'approval-unreadable', detail: read.reason };
      const item = read.value;
      if (item.nonceSpentAt !== input.spentAt) return { ok: true, value: item };
      const released: NeedsYouItem = { ...item, nonceSpentAt: null };
      const written = writeNeedsYouItem(input.stateRoot, released);
      if (!written.ok) return { ok: false, reason: 'approval-unreadable', detail: written.reason };
      return { ok: true, value: released };
    } finally {
      releaseItemLock(lock.value);
    }
  } catch (error: unknown) {
    return { ok: false, reason: 'approval-unreadable', detail: error instanceof Error ? error.message : String(error) };
  }
}

/** Write the open item back after a refused resume and return that refusal, whatever the write-back did. */
function reopened(stateRoot: string, open: NeedsYouItem, refusal: { ok: false; reason: string; detail?: string }): Result<NeedsYouItem> {
  writeNeedsYouItem(stateRoot, open);
  return refusal;
}

// ───────────────────────────────────────────────────────────────────
// 5. ITEM LOCK
// ───────────────────────────────────────────────────────────────────

/** An answer holds the lock for milliseconds, so a lock older than this has no live owner. */
const LOCK_STALE_MS = 60_000;

/** How long an answer waits for a lock another answer holds before it is refused. */
const LOCK_WAIT_MS = 2_000;

/** How long a waiting answer pauses between attempts. */
const LOCK_POLL_MS = 50;

/** The lock one answer holds on one item. */
export interface ItemLock {
  path: string;
  nonce: string;
}

/** What a lock file holds, so a reclaimer can tell a live owner from a killed one. */
interface LockFile {
  pid: number;
  nonce: string;
  createdAt: string;
}

/** The lock file beside one item. */
function lockPath(stateRoot: string, identity: string, itemId: string): string {
  return join(identityStatePaths(stateRoot, identity).needsYou, `${itemId}.lock`);
}

/**
 * Whether a process is still running. The probe sends no signal, so it never touches the process.
 *
 * @returns True when the pid exists, including one this user may not signal.
 */
function pidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error: unknown) {
    // A process this user may not signal still exists, so only a missing one reads as gone.
    return (error as NodeJS.ErrnoException | null)?.code === 'EPERM';
  }
}

/**
 * Read a lock file.
 *
 * @returns Null when the file is missing, `torn` when it exists but does not hold a lock, else its
 *   contents.
 */
function readLock(path: string): LockFile | null | 'torn' {
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException | null)?.code === 'ENOENT') return null;
    throw error;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return 'torn';
  }
  if (typeof parsed !== 'object' || parsed === null) return 'torn';
  const file = parsed as Partial<LockFile>;
  if (typeof file.pid !== 'number' || typeof file.nonce !== 'string' || typeof file.createdAt !== 'string') return 'torn';
  return { pid: file.pid, nonce: file.nonce, createdAt: file.createdAt };
}

/**
 * Wait without a busy loop. The wait blocks the thread and keeps answerItem synchronous, because
 * every caller depends on that.
 */
function pause(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/**
 * Take the item's lock, waiting a bounded time for another answer to release it.
 *
 * The lock is created exclusively, so one answer creates it and every other answer sees it held.
 * A lock whose owner is gone or whose age is past the stale bound is reclaimed by renaming it
 * aside, so a lock a killed process left behind never blocks the next answer.
 *
 * @returns The held lock, `item-unknown` when the item's folder is gone, or `item-busy` when a live
 *   answer still holds it after the wait.
 */
export function acquireItemLock(stateRoot: string, identity: string, itemId: string): Result<ItemLock> {
  const path = lockPath(stateRoot, identity, itemId);
  const nonce = randomBytes(16).toString('hex');
  const deadline = Date.now() + LOCK_WAIT_MS;
  for (;;) {
    let fd: number | null = null;
    try {
      fd = openSync(path, 'wx', 0o600);
    } catch (error: unknown) {
      const code = (error as NodeJS.ErrnoException | null)?.code;
      // No needs-you folder means no item to answer.
      if (code === 'ENOENT') return { ok: false, reason: 'item-unknown', detail: itemId };
      if (code !== 'EEXIST') throw error;
    }
    if (fd !== null) {
      const body: LockFile = { pid: process.pid, nonce, createdAt: new Date().toISOString() };
      try {
        writeSync(fd, JSON.stringify(body));
      } finally {
        closeSync(fd);
      }
      chmodSync(path, 0o600);
      const mine = readLock(path);
      if (mine !== null && mine !== 'torn' && mine.nonce === nonce) return { ok: true, value: { path, nonce } };
      // Another process won the race, so the loop decides again from the top.
      continue;
    }

    const held = readLock(path);
    if (held === null) continue;
    let stale = false;
    let staleNonce: string | null = null;
    let busyPid = 'unknown';
    let busySince = 'unknown';
    if (held === 'torn') {
      let mtime: number;
      try {
        mtime = statSync(path).mtimeMs;
      } catch (error: unknown) {
        if ((error as NodeJS.ErrnoException | null)?.code === 'ENOENT') continue;
        throw error;
      }
      busySince = new Date(mtime).toISOString();
      stale = Date.now() - mtime > LOCK_STALE_MS;
    } else {
      busyPid = String(held.pid);
      busySince = held.createdAt;
      const born = Date.parse(held.createdAt);
      // An unparsable createdAt cannot prove a live owner, so it counts as stale.
      stale = !pidAlive(held.pid) || Number.isNaN(born) || Date.now() - born > LOCK_STALE_MS;
      staleNonce = held.nonce;
    }

    if (stale) {
      const aside = `${path}.${nonce}.stale`;
      try {
        renameSync(path, aside);
      } catch (error: unknown) {
        // Another reclaimer moved it first, so the loop reads the path again.
        if ((error as NodeJS.ErrnoException | null)?.code === 'ENOENT') continue;
        throw error;
      }
      // Only the process whose rename succeeded retries the create, and the re-read after the create decides who holds it.
      const moved = readLock(aside);
      if (moved !== null && moved !== 'torn' && moved.nonce !== staleNonce) {
        // A fresh lock was created between the read and the rename, so it goes back where its owner expects it.
        try {
          linkSync(aside, path);
        } catch (error: unknown) {
          if ((error as NodeJS.ErrnoException | null)?.code !== 'EEXIST') throw error;
        }
      }
      try {
        unlinkSync(aside);
      } catch (error: unknown) {
        if ((error as NodeJS.ErrnoException | null)?.code !== 'ENOENT') throw error;
      }
      continue;
    }

    if (Date.now() >= deadline) return { ok: false, reason: 'item-busy', detail: `held by pid ${busyPid} since ${busySince}` };
    pause(LOCK_POLL_MS);
  }
}

/**
 * Release the lock, but only while it is still this answer's.
 *
 * A process whose lock was reclaimed must never delete the lock the next answer now holds, so the
 * file is read first and removed only when it still carries this lock's nonce.
 */
export function releaseItemLock(lock: ItemLock): void {
  const held = readLock(lock.path);
  if (held === null || held === 'torn' || held.nonce !== lock.nonce) return;
  try {
    unlinkSync(lock.path);
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException | null)?.code !== 'ENOENT') throw error;
  }
}

// ───────────────────────────────────────────────────────────────────
// 6. MEMORY PROPOSAL SIGHTINGS
// ───────────────────────────────────────────────────────────────────

/**
 * Count one repeat of a memory proposal on its open item.
 *
 * A repeat is a sighting, never an answer: the count, the run that raised it and that run's
 * requesting source are the only fields written, so the question, the options, the grant and the
 * expiry stay exactly as they were and nothing is ever promoted. The item is re-read under the
 * item lock every answer takes, because an operator may have answered it between the caller's
 * check and this write, and a count must never overwrite their answer.
 *
 * @returns The new count, or the source, lock (`item-busy`), read, state or write refusal that stopped it.
 */
export function recordProposalSighting(
  stateRoot: string,
  identity: string,
  itemId: string,
  runId: string,
  source: string,
): Result<number> {
  // The item validator bounds the source, but refusing it here keeps an out-of-shape source from
  // taking the lock only to fail the write as a field error the caller cannot tell from the item.
  if (source.length > SIGHTING_SOURCE_MAX || !SIGHTING_SOURCE_PATTERN.test(source)) {
    return { ok: false, reason: 'source-invalid', detail: 'expected a lower-case word of at most 64 characters' };
  }
  let lock: Result<ItemLock>;
  try {
    lock = acquireItemLock(stateRoot, identity, itemId);
  } catch (error: unknown) {
    return { ok: false, reason: 'item-unwritable', detail: error instanceof Error ? error.message : String(error) };
  }
  if (!lock.ok) return lock;
  try {
    const read = readNeedsYouItem(stateRoot, identity, itemId);
    if (!read.ok) return read;
    const item = read.value;
    if (needsYouState(item) !== 'open') return { ok: false, reason: 'item-closed' };
    if (itemKind(item) !== 'memory-proposal') return { ok: false, reason: 'not-a-proposal' };
    // The same run counted twice would inflate the count on a re-entry that proposed nothing new.
    if (item.lastSightingRunId === runId) return { ok: false, reason: 'already-counted' };
    const sightings = (item.sightings ?? 1) + 1;
    const written = writeNeedsYouItem(stateRoot, { ...item, sightings, lastSightingRunId: runId, lastSightingSource: source });
    if (!written.ok) return written;
    return { ok: true, value: sightings };
  } catch (error: unknown) {
    // A sighting is evidence on an item, not the item itself, so a failed write is a refusal and never a throw.
    return { ok: false, reason: 'item-unwritable', detail: error instanceof Error ? error.message : String(error) };
  } finally {
    try {
      releaseItemLock(lock.value);
    } catch {
      // A lock that cannot be read or removed is reclaimed by the stale rule, so it never escapes a finished write.
    }
  }
}

// ───────────────────────────────────────────────────────────────────
// 7. LISTENER CREDENTIAL NOTICE
// ───────────────────────────────────────────────────────────────────

/**
 * The bot id a listener's credential notice carries: the listener's job id,
 * never a bot's, so the notice holds no bot and a reader sees which listener
 * stopped.
 *
 * @param channel - The channel whose listener stopped.
 */
export function listenerNoticeBotId(channel: ChannelName): string {
  return `listen:${channel}`;
}

/** Why a listener stopped on a rejected credential, read by the listen verb after the loop returns. */
export interface ListenerRejection {
  /** The open credential notice, or null when it could not be written. */
  itemId: string | null;
  /** The redacted line naming the refused call, or the write refusal when no notice was written. */
  detail: string;
}

/** The inputs raiseListenerRejection reads to write the notice. */
export interface ListenerRejectionInput {
  stateRoot: string;
  identity: string;
  channel: ChannelName;
  /** What the operator does next, one clause naming the secret to replace. */
  fix: string;
  /** The redacted line that names the call the provider refused, kept as the notice's evidence. */
  detail: string;
  /** The repository's needs-you expiry, in days. Defaults to the repository default. */
  expiryDays?: number;
  now?: Date;
}

/**
 * The open credential notice of one listener, or null when it has none. An
 * answered or expired notice is not open, so a listener restarted after the
 * operator dismissed one raises a fresh one.
 */
export function openListenerRejection(stateRoot: string, identity: string, channel: ChannelName, now: Date = new Date()): NeedsYouItem | null {
  const botId = listenerNoticeBotId(channel);
  const open = listNeedsYouItems(stateRoot, identity, now).items.find(
    (listing) => listing.state === 'open' && itemKind(listing.item) === 'failure-notice' && listing.item.botId === botId,
  );
  return open?.item ?? null;
}

/**
 * Tell the operator once, in the inbox, that a listener stopped because the
 * provider rejected its credential. The item is a failure notice, which holds
 * no bot, queues no resume and is answered only by dismissing it. A notice
 * still open for the same listener is reused, so a kept-alive job restarted
 * with the same token adds none.
 *
 * The provider's own words go into the evidence and never into the question,
 * because the question is classified and a provider body is not text this
 * host chose.
 *
 * @returns The notice's id and whether this call wrote it, or the write refusal.
 */
export function raiseListenerRejection(input: ListenerRejectionInput): Result<{ itemId: string; raised: boolean }> {
  const { stateRoot, identity, channel } = input;
  const now = input.now ?? new Date();

  const open = openListenerRejection(stateRoot, identity, channel, now);
  if (open !== null) return { ok: true, value: { itemId: open.id, raised: false } };

  const id = `listen-${channel}-${now.getTime()}`;
  const question = `The ${channel} listener stopped because the provider rejected its credential: ${input.fix}, then start the listener again. Reply dismiss once you have looked.`;
  const classified = classifyAction(question);
  if (!classified.ok) return classified;
  const item = {
    id,
    runId: id,
    botId: listenerNoticeBotId(channel),
    identity,
    question,
    options: null,
    createdAt: now.toISOString(),
    expiresAt: needsYouExpiry(now, input.expiryDays ?? DEFAULT_NEEDS_YOU.expiryDays),
    evidence: [input.detail],
    prompt: `bots channel listen ${channel}`,
    specFolder: null,
    answer: null,
    resumeRequestId: null,
    kind: 'failure-notice',
    notice: 'failure',
    grants: {
      kind: classified.value,
      action: clipAction(question),
      rung: decideApproval({ kind: classified.value }).rung,
      scope: null,
      grantedBy: null,
      grantedAt: null,
    },
  } satisfies NeedsYouItem;
  // A folder that cannot be written throws, and the listener still has to stop and say so, so the throw becomes a refusal.
  let written: Result<string>;
  try {
    written = writeNeedsYouItem(stateRoot, item);
  } catch (error: unknown) {
    return { ok: false, reason: 'notice-write-failed', detail: error instanceof Error ? error.message : String(error) };
  }
  if (!written.ok) return written;
  // The status index refreshes an identity only when its stamp moves, so the notice is stamped or status never shows it.
  writeGenerationStamp(stateRoot, identity, now);
  return { ok: true, value: { itemId: id, raised: true } };
}
