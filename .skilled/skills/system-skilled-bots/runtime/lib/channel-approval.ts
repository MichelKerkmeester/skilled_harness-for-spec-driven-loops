// ───────────────────────────────────────────────────────────────────
// MODULE: Channel Approval Index
// ───────────────────────────────────────────────────────────────────
//
// Every prompt a chat receives has an entry here, so a restart cannot lose
// the question a chat is holding. A press or a numbered reply resolves from
// this file alone and never from memory, because the process that sent the
// prompt may be gone by the time the answer arrives. This module is the only
// writer of the file, and every read-modify-write holds
// channels/approvals.lock, so two answer paths can never interleave.
//
// A prompt is held by the chat it reached first. A bot that opts into
// escalation adds one more chat at a time, in the order its targets name,
// each only after the prompt went unanswered for the bot's escalation time,
// so the holders grow without a broadcast. Who may approve is never decided
// here: the roster check and the per-item lock inside the answer call are the
// gate, so a holder only decides which buttons are live and who is told how
// the prompt was answered.
//
// A channel whose presses come back on a reply path of its own, rather than in
// the chat the prompt went to, answers only once the host linked that path to
// a roster actor. Until then a chat on it is sent a notice and never a prompt.
// A press on such a path carries a single-use answer token, an HMAC over one
// item and one choice, so whoever learns the path can post to it but cannot
// answer anything the host did not send.

import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { ACTION_KIND_FALLBACK, declaredKinds, matchedKinds, mentionedKinds } from './action-kind.js';
import { approvalText } from './approval-text.js';
import { readLinks } from './channel-link.js';
import { chatTarget, enqueueChannel, ITEM_ANSWERED_KIND, listQueueEntries, noticeKey, promptEditKey, promptForm, promptSent, queueEntryFile, readQueueEntry } from './channel-queue.js';
import { CAPABILITY_MATRIX, CHANNEL_DESCRIPTORS, CHANNEL_NAMES, REPLIES, TIER_VERBS, answeredPromptLine, channelLockFile, channelVerbCheck, narrowTier, NUMBERED_ANSWERS_ONLY, offersNoAlone, offersYesNo, promptOpenElsewhereReply, readChannelConfig, verbRefusedReply, withStateLock, wordsNotTakenReply, yesNotTakenReply } from './channel.js';
import { commandKinds } from './command-kinds.js';
import { cleanMessageText, resetCommand } from './conversation.js';
import { approvalKindOf, askedQuestion, itemAction, itemKind, questionsOf, readNeedsYouItem } from './needs-you.js';
import { takesYes } from './question-kind.js';
import { readRunRecord, writeRunRecord } from './run-record.js';
import { resolveSecret } from './secrets.js';
import { channelFolder, ensureChannelState, isSafeSegment, writeStateFile } from './state-root.js';

import type { ActionKind } from './action-kind.js';
import type { ApprovalChange, ApprovalClash, ApprovalQuestion } from './approval-text.js';
import type { QueueEntry } from './channel-queue.js';
import type { ChannelConversation, ChannelName, ChannelResult, ChannelTier } from './channel.js';
import type { NeedsYouItem } from './needs-you.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES AND CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The index's one schema version. */
export const APPROVALS_SCHEMA_VERSION = 1;

/** The prefix every action id carries, so a press is told apart from a typed line. */
export const ACTION_ID_PREFIX = 'approval-v1';

/** The evidence a run record row carries while its chat target waits for escalation to reach it. */
export const ESCALATION_WAITING = 'escalation-waiting';

/** The evidence a waiting row carries once its queued prompt was ended because the item was answered first. */
export const ESCALATION_CANCELLED = 'escalation-cancelled: item-answered';

/** The two choices of a question a plain yes settles, and of an approval its chat showed whole. */
export const YES_NO_CHOICES: readonly string[] = Object.freeze(['YES', 'NO']);

/** The one choice of an approval its chat could not show whole. */
export const NO_ALONE_CHOICES: readonly string[] = Object.freeze(['NO']);

/** The one choice of a proposal whose text no chat shows, in the word its review reads as a no. */
export const REJECT_ALONE_CHOICES: readonly string[] = Object.freeze(['reject']);

/** The reply a chat gets for a batch item, because one line there answers one question only and the set needs the app review. */
export const BATCH_CHAT_REPLY = 'Open the app to answer these questions.';

/** Whether an item asks several questions at once, so no single reply from a chat may settle it. */
export function isBatchItem(item: NeedsYouItem): boolean {
  return questionsOf(item).length > 1;
}

/**
 * The channels whose listener hands over a line as it was typed, so an answer
 * in words can come back. A mail, an SMS and an iMessage answer with a choice
 * alone, and a push shows buttons only.
 */
const WORDS_CHANNELS: Readonly<Partial<Record<ChannelName, true>>> = Object.freeze({
  terminal: true, telegram: true, slack: true, signal: true, whatsapp: true, discord: true, teams: true, matrix: true,
});

/**
 * The channels whose presses come back on a reply path the host links, not in
 * the chat the prompt went to. A chat on one holds a prompt, and is sent one,
 * only while that link exists.
 */
export const REPLY_PATH_CHANNELS: readonly ChannelName[] = Object.freeze(['ntfy']);

/** The suffix a reply-path channel's reply topic is stored under, after the channel's base secret name. */
export const REPLY_TOPIC_SUFFIX = '-reply';

/** The suffix the key that signs a reply-path channel's answer tokens is stored under. */
export const ANSWER_KEY_SUFFIX = '-answer-key';

/** The fewest characters a stored answer key may hold, so a short typed value never signs a token. */
export const ANSWER_KEY_MIN = 32;

/** An answer token: a 16-byte nonce and a 32-byte HMAC, both base64url. */
export const ANSWER_TOKEN_PATTERN = /^([-_A-Za-z0-9]{22})\.([-_A-Za-z0-9]{43})$/;

/** One chat that holds a prompt, and the instant the prompt was written for it. */
export interface PromptHolder {
  channel: ChannelName;
  conversation: string;
  sentAt: string;
  /** What this chat's own message offered, set only when it differs from the prompt's, because one chat can show an action whole and another cannot. */
  choices?: string[];
}

/**
 * One prompt the chats are holding, keyed in the index by the item it asks about.
 *
 * channel, conversation and sentAt repeat the first holder, so a reader that
 * knows only one chat per prompt still reads the chat that holds it first.
 */
export interface ApprovalPrompt {
  channel: ChannelName;
  conversation: string;
  /** What the first message offered. Empty when the question wants the person's own words. */
  choices: string[];
  expiresAt: string;
  sentAt: string;
  /** Every chat that holds the prompt, in the order each was reached. Never empty. */
  holders: PromptHolder[];
}

/** One chat escalation may still reach, with the text its message carries. */
export interface EscalationTarget {
  channel: ChannelName;
  conversation: string;
  /** The platform thread inside the chat the target names, or null. */
  chatThreadId: string | null;
  /** The message as delivery built and checked it, so a later send carries exactly what was checked. */
  text: string;
  /** Whether the channel only notifies, so the target is sent a notice and never holds the prompt. */
  notifyOnly: boolean;
  /** The prompt in its text form, set when the text above asks for a button press, so a chat whose buttons are refused still gets a prompt it can answer. Absent or null otherwise. */
  fallback?: string | null;
}

/** A chat named by its channel and conversation. */
export interface PromptChat {
  channel: ChannelName;
  conversation: string;
}

/** The targets one prompt has not reached yet, and when the next one is due. */
export interface PromptEscalation {
  /** The run that parked the item, whose notice key each escalated send takes. */
  runId: string;
  /** How long a prompt goes unanswered before the next target is reached. */
  afterMs: number;
  /** The item's own expiry, after which nothing escalates. */
  expiresAt: string;
  /** Whether the clock runs from a real step: the first chat's send, or a step taken on the deadline. */
  started: boolean;
  /** When the next target is due. Before the start it is the deadline, delivery plus afterMs, so a first chat that is never sent cannot hold the rest back. */
  nextAt: string;
  /** Whether the chats were told how the item was answered, so they are told once however long the entry stays. */
  told: boolean;
  /** The targets still to reach, in the order the bot names them. */
  waiting: EscalationTarget[];
  /** The chats escalation sent the prompt to, which join the holders when their send goes out. */
  reached: PromptChat[];
}

/** How often one actor answered a prompt it may not answer, and when it was last told so. */
export interface NotApproverCount {
  failures: number;
  lastAt: string;
  /** When the actor was last sent the refusal reply. A row written before replies were rate-limited has none. */
  lastReplyAt?: string;
}

/**
 * How long one actor the roster does not name waits between two refusal replies.
 * Every refusal is still counted, so a stranger pressing or typing in a linked
 * group makes the bot reply once per burst rather than once per message.
 */
export const NOT_APPROVER_REPLY_COOLDOWN_MS = 10 * 60_000;

/** The approvals.json file: every prompt a chat holds, every escalation still running and every refusal count. */
export interface ApprovalIndex {
  schemaVersion: 1;
  prompts: Record<string, ApprovalPrompt>;
  notApprover: Record<string, NotApproverCount>;
  escalations: Record<string, PromptEscalation>;
}

/** The index as one read sees it, with the entries that read expired beside it. */
export interface IndexRead {
  index: ApprovalIndex;
  expired: Record<string, ApprovalPrompt>;
}

// ───────────────────────────────────────────────────────────────────
// 2. THE FILE
// ───────────────────────────────────────────────────────────────────

/**
 * The approvals.json file of one identity. Creates nothing.
 *
 * @param stateRoot - The resolved user-level state root.
 * @param identity - An `owner/name` identity.
 */
export function approvalsFile(stateRoot: string, identity: string): string {
  return join(channelFolder(stateRoot, identity), 'approvals.json');
}

/** Whether a parsed value is a plain object, the only shape an index section may take. */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Whether a value is a non-empty string. */
function nonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value !== '';
}

/** Whether a value is an array of strings, the only shape a choice list may take. An empty one belongs to a question that wants words. */
function isChoiceList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === 'string');
}

/** Whether a value names a channel this build knows. */
function isChannelName(value: unknown): value is ChannelName {
  return typeof value === 'string' && (CHANNEL_NAMES as readonly string[]).includes(value);
}

/** Whether two chats are the same chat. */
function sameChat(left: PromptChat, right: PromptChat): boolean {
  return left.channel === right.channel && left.conversation === right.conversation;
}

/** Whether a prompt names a chat among its holders. */
export function isHolder(prompt: Pick<ApprovalPrompt, 'holders'>, chat: PromptChat): boolean {
  return prompt.holders.some((holder) => sameChat(holder, chat));
}

/** What one chat's message offered. A chat the prompt names no holder for reads as the first message did. */
function choicesIn(prompt: ApprovalPrompt, chat: PromptChat): string[] {
  return prompt.holders.find((holder) => sameChat(holder, chat))?.choices ?? prompt.choices;
}

/** Make the first-holder fields repeat the first holder again after the list changed. */
function mirrorFirstHolder(prompt: ApprovalPrompt): void {
  const first = prompt.holders[0];
  prompt.channel = first.channel;
  prompt.conversation = first.conversation;
  prompt.sentAt = first.sentAt;
}

/** Read one holder, or null when it is damaged. */
function readHolder(value: unknown): PromptHolder | null {
  if (!isPlainObject(value)) return null;
  const fields = value as { channel?: unknown; conversation?: unknown; sentAt?: unknown; choices?: unknown };
  if (!isChannelName(fields.channel) || !nonEmptyString(fields.conversation) || typeof fields.sentAt !== 'string') return null;
  // Without its own choices a holder reads the prompt's, which may offer a yes its message did not.
  if (fields.choices !== undefined && !isChoiceList(fields.choices)) return null;
  return { channel: fields.channel, conversation: fields.conversation, sentAt: fields.sentAt, ...(fields.choices === undefined ? {} : { choices: fields.choices }) };
}

/** Read one escalation target, or null when it is damaged. */
function readEscalationTarget(value: unknown): EscalationTarget | null {
  if (!isPlainObject(value)) return null;
  const fields = value as { channel?: unknown; conversation?: unknown; chatThreadId?: unknown; text?: unknown; notifyOnly?: unknown; fallback?: unknown };
  if (!isChannelName(fields.channel) || !nonEmptyString(fields.conversation) || !nonEmptyString(fields.text)) return null;
  if (fields.chatThreadId !== null && fields.chatThreadId !== undefined && !nonEmptyString(fields.chatThreadId)) return null;
  if (typeof fields.notifyOnly !== 'boolean') return null;
  if (fields.fallback !== null && fields.fallback !== undefined && !nonEmptyString(fields.fallback)) return null;
  const target: EscalationTarget = { channel: fields.channel, conversation: fields.conversation, chatThreadId: fields.chatThreadId ?? null, text: fields.text, notifyOnly: fields.notifyOnly };
  if (typeof fields.fallback === 'string') target.fallback = fields.fallback;
  return target;
}

/**
 * Read one escalation, or null when it is damaged.
 *
 * A damaged escalation is dropped whole, so the prompt stays with the chats
 * that hold it and never reaches a target the file no longer names clearly.
 */
function readEscalation(value: unknown): PromptEscalation | null {
  if (!isPlainObject(value)) return null;
  const fields = value as { runId?: unknown; afterMs?: unknown; expiresAt?: unknown; started?: unknown; nextAt?: unknown; told?: unknown; waiting?: unknown; reached?: unknown };
  if (!nonEmptyString(fields.runId) || !isSafeSegment(fields.runId)) return null;
  if (typeof fields.afterMs !== 'number' || !Number.isInteger(fields.afterMs) || fields.afterMs <= 0) return null;
  if (typeof fields.expiresAt !== 'string' || typeof fields.nextAt !== 'string') return null;
  if (!Array.isArray(fields.waiting) || !Array.isArray(fields.reached)) return null;
  const waiting: EscalationTarget[] = [];
  for (const raw of fields.waiting) {
    const target = readEscalationTarget(raw);
    if (target === null) return null;
    waiting.push(target);
  }
  const reached: PromptChat[] = [];
  for (const raw of fields.reached) {
    if (!isPlainObject(raw)) return null;
    const chat = raw as { channel?: unknown; conversation?: unknown };
    if (!isChannelName(chat.channel) || !nonEmptyString(chat.conversation)) return null;
    reached.push({ channel: chat.channel, conversation: chat.conversation });
  }
  return {
    runId: fields.runId,
    afterMs: fields.afterMs,
    expiresAt: fields.expiresAt,
    started: fields.started === true,
    nextAt: fields.nextAt,
    told: fields.told === true,
    waiting,
    reached,
  };
}

/**
 * Read the approvals.json file of one identity.
 *
 * A missing file reads as an empty index, so a host that prompted nothing yet
 * is not an error. A file the runtime cannot trust is refused by name rather
 * than read as empty, because an empty read would drop every prompt a chat is
 * still holding. A single damaged entry is dropped instead, so one bad entry
 * never costs the rest.
 *
 * An entry written before prompts had several holders names one chat and no
 * holder list, and reads as that one chat. The file keeps that shape until a
 * write changes it, because a read never writes on its own.
 *
 * @param stateRoot - The resolved user-level state root.
 * @param identity - An `owner/name` identity.
 * @returns Every prompt, escalation and refusal count, or a named refusal.
 */
function readApprovalsFile(stateRoot: string, identity: string): ChannelResult<ApprovalIndex> {
  let text: string;
  try {
    text = readFileSync(approvalsFile(stateRoot, identity), 'utf8');
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException | null)?.code === 'ENOENT') {
      return { ok: true, value: { schemaVersion: APPROVALS_SCHEMA_VERSION, prompts: {}, notApprover: {}, escalations: {} } };
    }
    return { ok: false, reason: 'channel-approvals-invalid', detail: 'unreadable' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'channel-approvals-invalid', detail: 'not json' };
  }
  if (!isPlainObject(parsed)) {
    return { ok: false, reason: 'channel-approvals-invalid', detail: 'not an object' };
  }

  const file = parsed as { schemaVersion?: unknown; prompts?: unknown; notApprover?: unknown; escalations?: unknown };
  if (file.schemaVersion !== undefined && file.schemaVersion !== 1) {
    const shown = typeof file.schemaVersion === 'number' ? String(file.schemaVersion) : 'not a number';
    return { ok: false, reason: 'channel-approvals-invalid', detail: `schemaVersion ${shown}` };
  }
  if (file.prompts !== undefined && !isPlainObject(file.prompts)) {
    return { ok: false, reason: 'channel-approvals-invalid', detail: 'prompts not an object' };
  }
  if (file.notApprover !== undefined && !isPlainObject(file.notApprover)) {
    return { ok: false, reason: 'channel-approvals-invalid', detail: 'notApprover not an object' };
  }
  if (file.escalations !== undefined && !isPlainObject(file.escalations)) {
    return { ok: false, reason: 'channel-approvals-invalid', detail: 'escalations not an object' };
  }

  const prompts: Record<string, ApprovalPrompt> = {};
  for (const [itemId, entry] of Object.entries((file.prompts ?? {}) as Record<string, unknown>)) {
    if (!isPlainObject(entry)) continue;
    const fields = entry as {
      channel?: unknown;
      conversation?: unknown;
      choices?: unknown;
      expiresAt?: unknown;
      sentAt?: unknown;
      holders?: unknown;
    };
    if (!isChannelName(fields.channel)) continue;
    if (!nonEmptyString(fields.conversation)) continue;
    if (!isChoiceList(fields.choices)) continue;
    if (typeof fields.expiresAt !== 'string' || typeof fields.sentAt !== 'string') continue;
    const first: PromptHolder = { channel: fields.channel, conversation: fields.conversation, sentAt: fields.sentAt };
    // A damaged holder is dropped and a repeated chat is read once, so one bad holder never costs the chats beside it.
    const holders: PromptHolder[] = [];
    for (const raw of Array.isArray(fields.holders) ? fields.holders : []) {
      const holder = readHolder(raw);
      if (holder !== null && !holders.some((kept) => sameChat(kept, holder))) holders.push(holder);
    }
    const prompt: ApprovalPrompt = {
      channel: first.channel,
      conversation: first.conversation,
      choices: fields.choices,
      expiresAt: fields.expiresAt,
      sentAt: first.sentAt,
      holders: holders.length > 0 ? holders : [first],
    };
    mirrorFirstHolder(prompt);
    prompts[itemId] = prompt;
  }

  const escalations: Record<string, PromptEscalation> = {};
  for (const [itemId, entry] of Object.entries((file.escalations ?? {}) as Record<string, unknown>)) {
    const escalation = readEscalation(entry);
    if (escalation !== null) escalations[itemId] = escalation;
  }

  const notApprover: Record<string, NotApproverCount> = {};
  for (const [actor, entry] of Object.entries((file.notApprover ?? {}) as Record<string, unknown>)) {
    if (!isPlainObject(entry)) continue;
    const fields = entry as { failures?: unknown; lastAt?: unknown; lastReplyAt?: unknown };
    if (typeof fields.failures !== 'number' || !Number.isInteger(fields.failures) || fields.failures < 0) continue;
    if (typeof fields.lastAt !== 'string') continue;
    // A damaged reply time is dropped rather than the row, so the count survives and the next refusal replies.
    const lastReplyAt = typeof fields.lastReplyAt === 'string' && Number.isFinite(Date.parse(fields.lastReplyAt)) ? fields.lastReplyAt : undefined;
    notApprover[actor] = { failures: fields.failures, lastAt: fields.lastAt, ...(lastReplyAt !== undefined ? { lastReplyAt } : {}) };
  }

  return { ok: true, value: { schemaVersion: APPROVALS_SCHEMA_VERSION, prompts, notApprover, escalations } };
}

/** The index as the file holds it. An index with no escalation writes no escalations key, so a bot that never escalates keeps the file it always had. */
function fileShape(index: ApprovalIndex): Omit<ApprovalIndex, 'escalations'> & { escalations?: Record<string, PromptEscalation> } {
  const { escalations, ...rest } = index;
  return Object.keys(escalations).length > 0 ? index : rest;
}

/**
 * Run one read-modify-write of the index under the approvals lock.
 *
 * Every prompt past its expiry is moved out of the index before fn sees it, so
 * an expired prompt is removed by the same read that notices it and no caller
 * has to sweep the file. The file is written only when something changed.
 *
 * A lock still held past the bound refuses the write rather than forcing it, so
 * the channel-busy throw is left to reach the caller.
 *
 * @param stateRoot - The resolved user-level state root.
 * @param identity - An `owner/name` identity.
 * @param now - The instant an entry is judged expired at.
 * @param fn - What to do with the index, and whether it changed.
 * @returns The value fn produced, or a named refusal.
 */
function withIndex<T>(
  stateRoot: string,
  identity: string,
  now: Date,
  fn: (read: IndexRead) => { value: T; changed: boolean },
): ChannelResult<T> {
  ensureChannelState(stateRoot, identity);
  return withStateLock(channelLockFile(stateRoot, identity, 'approvals'), () => {
    const read = readApprovalsFile(stateRoot, identity);
    if (!read.ok) return read;

    const index = read.value;
    const expired: Record<string, ApprovalPrompt> = {};
    for (const [itemId, prompt] of Object.entries(index.prompts)) {
      const at = Date.parse(prompt.expiresAt);
      if (Number.isNaN(at) || at <= now.getTime()) {
        expired[itemId] = prompt;
        delete index.prompts[itemId];
      }
    }
    // An escalation ends with its item, so an expired prompt never reaches another chat.
    let ended = false;
    for (const [itemId, escalation] of Object.entries(index.escalations)) {
      const at = Date.parse(escalation.expiresAt);
      if (Number.isNaN(at) || at <= now.getTime()) {
        delete index.escalations[itemId];
        ended = true;
      }
    }

    const outcome = fn({ index, expired });
    if (Object.keys(expired).length > 0 || ended || outcome.changed) {
      writeStateFile(approvalsFile(stateRoot, identity), fileShape(index));
    }
    return { ok: true, value: outcome.value };
  });
}

/**
 * Read the index of one identity.
 *
 * An entry past its expiresAt is removed in the same read, so a caller that
 * only reads still leaves the file smaller than it found it.
 *
 * @param stateRoot - The resolved user-level state root.
 * @param identity - An `owner/name` identity.
 * @param now - The instant an entry is judged expired at.
 * @returns The index and the entries this read expired, or a named refusal.
 */
export function readApprovalIndex(
  stateRoot: string,
  identity: string,
  now: Date = new Date(),
): ChannelResult<IndexRead> {
  return withIndex(stateRoot, identity, now, (read) => ({ value: read, changed: false }));
}

/**
 * Read the index of one identity without changing anything: no state folder,
 * no lock and no rewrite. An entry past its expiresAt is left out of the
 * result and kept on disk, so the next locked read still sees it as expired
 * and can answer a press on it with the expired reply. A report that must
 * write nothing, the doctor's among them, reads through this.
 *
 * @param stateRoot - The resolved user-level state root.
 * @param identity - An `owner/name` identity.
 * @param now - The instant an entry is judged expired at.
 * @returns The live index and the entries past expiry, or a named refusal.
 */
export function peekApprovalIndex(stateRoot: string, identity: string, now: Date = new Date()): ChannelResult<IndexRead> {
  const read = readApprovalsFile(stateRoot, identity);
  if (!read.ok) return read;
  const index = read.value;
  const expired: Record<string, ApprovalPrompt> = {};
  for (const [itemId, prompt] of Object.entries(index.prompts)) {
    const at = Date.parse(prompt.expiresAt);
    if (Number.isNaN(at) || at <= now.getTime()) {
      expired[itemId] = prompt;
      delete index.prompts[itemId];
    }
  }
  return { ok: true, value: { index, expired } };
}

// ───────────────────────────────────────────────────────────────────
// 3. THE ACTION ID
// ───────────────────────────────────────────────────────────────────

/**
 * The action id of one choice on one item.
 *
 * The index is 1-based and is the same number a numbered reply sends, so a
 * press and a typed number name the same choice. It is derived here and never
 * stored, so an id can never disagree with the item it points at.
 *
 * @param itemId - The needs-you item the prompt asks about.
 * @param index - The 1-based choice number.
 */
export function actionIdFor(itemId: string, index: number): string {
  return `${ACTION_ID_PREFIX}:${itemId}:${index}`;
}

/**
 * Read an action id back.
 *
 * The item id is split at the last colon, because an item id may itself hold
 * one. Anything that is not an id this module minted reads as null, so a
 * provider string never reaches a lookup.
 *
 * @param actionId - The id a press carried.
 * @returns The item and the 1-based choice number, or null.
 */
export function parseActionId(actionId: string): { itemId: string; index: number } | null {
  const prefix = `${ACTION_ID_PREFIX}:`;
  if (!actionId.startsWith(prefix)) return null;
  const rest = actionId.slice(prefix.length);
  const cut = rest.lastIndexOf(':');
  if (cut < 0) return null;
  const itemId = rest.slice(0, cut);
  const digits = rest.slice(cut + 1);
  if (!nonEmptyString(itemId) || !isSafeSegment(itemId)) return null;
  if (!/^[1-9][0-9]*$/.test(digits)) return null;
  return { itemId, index: Number(digits) };
}

// ───────────────────────────────────────────────────────────────────
// 4. WHAT A CHAT MAY ANSWER
// ───────────────────────────────────────────────────────────────────

/** What an item asks of a chat: approval of an action, or an answer that approves nothing. */
export type ChatAsk =
  | { kind: 'approval' }
  | {
      kind: 'answer';
      /** The choices to press or number. Empty when only words answer the question. */
      choices: string[];
      /** Whether a typed line of the person's own is an answer too. */
      words: boolean;
    };

/**
 * What an item asks of a chat, read from the item alone.
 *
 * A bot's own replies are offered only on a question that approves nothing. An
 * approval offers YES and NO or NO alone, which `approvalText` decides from
 * what one message holds. A skill and a test reach a chat without their text,
 * so nobody there may confirm one. A question stored without saying what it
 * asks for went out from an older runtime, so it is read as an approval and
 * its message offers NO alone. An item that asks several questions at once
 * offers nothing, because one chat line cannot carry the whole set.
 *
 * @param item - The item the prompt asks about.
 * @param channel - The channel of the chat, which decides whether words can come back.
 */
export function chatAsk(item: NeedsYouItem, channel: ChannelName): ChatAsk {
  // A batch is read and answered whole on the review screen, so a chat offers it no choice and takes no words for it.
  if (isBatchItem(item)) return { kind: 'answer', choices: [], words: false };
  const kind = itemKind(item);
  if (kind === 'skill-proposal' || kind === 'fixture-candidate') return { kind: 'answer', choices: [...REJECT_ALONE_CHOICES], words: false };
  const replies = item.options ?? [];
  if (kind !== 'decision') return { kind: 'answer', choices: replies.length > 0 ? [...replies] : [...YES_NO_CHOICES], words: false };
  if (item.asks !== 'answer') return { kind: 'approval' };
  if (replies.length > 0) return { kind: 'answer', choices: [...replies], words: false };
  const isYesNo = takesYes({ question: askedQuestion(item), options: item.options, action: itemAction(item) });
  return { kind: 'answer', choices: isYesNo ? [...YES_NO_CHOICES] : [], words: WORDS_CHANNELS[channel] === true };
}

/** The shown action as a chat reads it: its command when it is one text, and whether it is a plan. */
function readAction(item: NeedsYouItem): { shown: boolean; command: string | null; plan: boolean } {
  const none = { shown: false, command: null, plan: false };
  const action = itemAction(item);
  if (action === null) return none;
  let args: unknown;
  try {
    args = JSON.parse(action);
  } catch {
    return none;
  }
  const { command, plan } = isPlainObject(args) ? (args as { command?: unknown; plan?: unknown }) : {};
  if (typeof command === 'string') return { shown: true, command, plan: false };
  return { shown: true, command: null, plan: Array.isArray(plan) && Object.keys(args as object).length === 1 };
}

/**
 * The kinds a question names, the one it is judged by first. The strict word
 * lists are read before the wide ones, so `Delete the deployment folder?`
 * names a delete alone and a deploy behind it is still drawn as a clash.
 */
function namedKinds(item: NeedsYouItem): ActionKind[] {
  const question = askedQuestion(item);
  const strict = [approvalKindOf(item), ...matchedKinds(question), ...(declaredKinds(question) as ActionKind[])].filter((kind) => kind !== ACTION_KIND_FALLBACK);
  return [...new Set(strict.length > 0 ? strict : mentionedKinds(question))];
}

/**
 * The kind for `hello wants to ...`, null for `hello asks`. A command must hold
 * the kind its question names. Details name a place and no deed, so there the
 * question alone gives the kind.
 */
export function kindShownOf(item: NeedsYouItem): ActionKind | null {
  const { shown, command, plan } = readAction(item);
  if (!shown || plan) return null;
  const named = namedKinds(item);
  if (command === null) return named[0] ?? null;
  const held = commandKinds(command);
  return named.find((kind) => held.includes(kind)) ?? null;
}

/** How the shown command and the question differ, null when they agree or no command was shown. */
export function clashOf(item: NeedsYouItem): ApprovalClash | null {
  const { command } = readAction(item);
  if (command === null) return null;
  const named = namedKinds(item);
  const held = commandKinds(command);
  if (held.length === 0) return named.length === 0 ? null : { row: 'not-shown', command: null, question: named[0] };
  if (named.length === 0) return { row: 'unsaid', command: held[0], question: null };
  const both = named.find((kind) => held.includes(kind));
  if (both === undefined) return { row: 'other', command: held[0], question: named[0] };
  const more = held.find((kind) => !named.includes(kind));
  return more === undefined ? null : { row: 'also', command: more, question: both };
}

/**
 * An item as `approvalText` reads it. The sender and the check of a returning
 * yes both build it here, so they judge the same question.
 *
 * @param item - The stored approval.
 * @param change - The measured change of the run that asked, null when it could change nothing.
 */
export function approvalQuestionOf(item: NeedsYouItem, change: ApprovalChange | null): ApprovalQuestion {
  return {
    botId: item.botId,
    asks: item.asks === 'approval' ? 'approval' : null,
    asked: askedQuestion(item),
    action: itemAction(item),
    masked: item.masked === true,
    kindShown: kindShownOf(item),
    clash: clashOf(item),
    change,
  };
}

/**
 * The choices the message of one item offered on one channel, or null for an
 * approval whose message is gone.
 *
 * An approval offers YES only when the queued message is, letter for letter,
 * the one that holds everything. The queue keeps what was really sent, so a
 * typed yes can never approve where the chat read that only NO is taken. The
 * change is not measured again: a message sent beside a change has another
 * text, and the answer itself measures it.
 */
function sentChoices(stateRoot: string, identity: string, item: NeedsYouItem, channel: ChannelName): string[] | null {
  const ask = chatAsk(item, channel);
  if (ask.kind === 'answer') return ask.choices;
  const sent = readQueueEntry(stateRoot, identity, noticeKey(item.runId, channel));
  if (!sent.ok) return null;
  const whole = approvalText(approvalQuestionOf(item, null), channel);
  return whole.noYes === null && sent.value.text === whole.text ? [...whole.choices] : [...NO_ALONE_CHOICES];
}

/**
 * What the choice with a 1-based number answers, and how the reply names it. YES
 * and NO are answered by the word, every other choice by its own text.
 */
export function choiceAnswer(choices: readonly string[], number: number): { text: string; label: string } {
  const choice = choices[number - 1];
  return offersYesNo(choices) || offersNoAlone(choices) ? { text: choice.toLowerCase(), label: choice } : { text: choice, label: String(number) };
}

// ───────────────────────────────────────────────────────────────────
// 5. WRITES
// ───────────────────────────────────────────────────────────────────

/**
 * Whether a chat on a channel may hold a prompt.
 *
 * A holder's buttons are live, so only a chat that can send an answer back and
 * whose channel's tier grants the answer verb may hold one. A channel that only
 * notifies is never a holder, and a tier that grants the verb only after a link
 * admits only a linked chat.
 *
 * @param channel - The channel the chat is on.
 * @param linked - Whether the chat holds a link record.
 * @param tier - A tier to narrow the channel's declared tier to. It can only make the channel weaker.
 */
export function mayHoldPrompt(channel: ChannelName, linked: boolean, tier?: ChannelTier): boolean {
  // A press on a reply path is the only way back from such a channel, so it holds a prompt only once that path is linked.
  if (CAPABILITY_MATRIX[channel].receiveText !== true && !(REPLY_PATH_CHANNELS.includes(channel) && linked)) return false;
  return channelVerbCheck({ tier: narrowTier(CHANNEL_DESCRIPTORS[channel].tier, tier) }, 'answer', linked) === 'allowed';
}

/** Whether one chat may hold a prompt, reading the links only when the channel's tier or its reply path asks for one. */
export function chatMayHoldPrompt(stateRoot: string, identity: string, chat: PromptChat): boolean {
  if (REPLY_PATH_CHANNELS.includes(chat.channel)) return mayHoldPrompt(chat.channel, replyPathLinked(stateRoot, identity, chat.channel));
  if (TIER_VERBS[CHANNEL_DESCRIPTORS[chat.channel].tier].answer !== 'after-link') return mayHoldPrompt(chat.channel, false);
  const links = readLinks(stateRoot, identity);
  // A links file that cannot be read proves no link, so the chat is not admitted.
  const linked = links.ok && Object.values(links.value.links).some((record) => record.channel === chat.channel && record.chatId === chat.conversation);
  return mayHoldPrompt(chat.channel, linked);
}

/** What the host knows about one channel's reply path: whether a link exists, and whether a press on it could be answered now. */
export interface ReplyPathState {
  linked: boolean;
  ready: boolean;
  /** Why a linked path cannot answer, or null when it can or when nothing is linked. */
  reason: string | null;
}

/**
 * The state of one channel's reply path. It is ready only when a link names
 * the reply topic the vault holds and the vault holds a usable answer key,
 * so a chat whose buttons could not be drawn or verified is never offered a
 * prompt. A links file, a config or a vault value that cannot be read proves
 * nothing, so the path is not ready.
 */
export function replyPathState(stateRoot: string, identity: string, channel: ChannelName): ReplyPathState {
  const links = readLinks(stateRoot, identity);
  const linked = links.ok && Object.values(links.value.links).some((record) => record.channel === channel);
  if (!links.ok || !linked) return { linked: false, ready: false, reason: null };
  const notReady = (reason: string): ReplyPathState => ({ linked: true, ready: false, reason });
  const config = readChannelConfig(stateRoot, identity);
  const entry = config.ok ? config.value.channels[channel as keyof typeof config.value.channels] : undefined;
  if (entry === undefined) return notReady(`${channel}-not-set-up`);
  const topic = resolveSecret(stateRoot, identity, `${entry.secret}${REPLY_TOPIC_SUFFIX}`);
  if (!topic.ok) return notReady(`${channel}-reply-unset`);
  if (links.value.links[`${channel}:${topic.value.trim()}`] === undefined) return notReady(`${channel}-reply-unlinked`);
  const key = resolveSecret(stateRoot, identity, `${entry.secret}${ANSWER_KEY_SUFFIX}`);
  if (!key.ok) return notReady(`${channel}-answer-key-unset`);
  if (key.value.trim().length < ANSWER_KEY_MIN) return notReady(`${channel}-answer-key-invalid`);
  return { linked: true, ready: true, reason: null };
}

/** Whether a channel whose presses come back on a reply path can answer one now. */
export function replyPathLinked(stateRoot: string, identity: string, channel: ChannelName): boolean {
  return replyPathState(stateRoot, identity, channel).ready;
}

/**
 * Whether one chat is sent a notice rather than a prompt: its channel neither
 * takes text nor draws buttons, or its presses come back on a reply path the
 * host has not linked, so nothing it showed could be answered.
 */
export function chatOnlyNotifies(stateRoot: string, identity: string, chat: PromptChat): boolean {
  const capabilities = CAPABILITY_MATRIX[chat.channel];
  if (!capabilities.receiveText && !capabilities.buttons) return true;
  return REPLY_PATH_CHANNELS.includes(chat.channel) && !replyPathLinked(stateRoot, identity, chat.channel);
}

/**
 * Write the index entry of one prompt.
 *
 * The drain calls this before the queue entry goes sending, so a prompt a chat
 * may already hold is on disk before the send can happen. Writing it again for
 * the same chat replaces that chat's holder, so a drain that stopped after this
 * step writes the same entry on its next pass.
 *
 * The first chat a prompt reached holds it, and an escalation's clock starts
 * when that first chat is written. Another chat joins the holders only when
 * escalation sent the prompt there, so without escalation a second target's
 * send never takes or shares the buttons the first chat holds. A chat that may
 * not hold a prompt is never written, and the write still returns the item's
 * choices so its send goes out as it would have.
 *
 * A chat escalation reached whose item was answered before its prompt went out
 * is refused `item-answered`, so the drain does not send it: the chat is told
 * how the item was answered instead.
 *
 * The entry holds what this chat's own message offers. Another chat of the same
 * prompt may offer less, because its channel shows less, and keeps its own list.
 *
 * @param input - The identity, the item, the chat and the instant the prompt was sent.
 * @returns The entry the index holds after this write, with the choices of this chat, or a named refusal.
 */
export function writePromptEntry(input: {
  stateRoot: string;
  identity: string;
  itemId: string;
  channel: ChannelName;
  conversation: string;
  now?: Date;
}): ChannelResult<ApprovalPrompt> {
  const item = readNeedsYouItem(input.stateRoot, input.identity, input.itemId);
  if (!item.ok) return { ok: false, reason: item.reason, detail: item.detail };

  const now = input.now ?? new Date();
  const chat: PromptChat = { channel: input.channel, conversation: input.conversation };
  const holder: PromptHolder = { ...chat, sentAt: now.toISOString() };
  const choices = sentChoices(input.stateRoot, input.identity, item.value, input.channel) ?? [...NO_ALONE_CHOICES];
  const prompt: ApprovalPrompt = {
    ...chat,
    choices,
    expiresAt: item.value.expiresAt,
    sentAt: holder.sentAt,
    holders: [holder],
  };
  const admitted = chatMayHoldPrompt(input.stateRoot, input.identity, chat);

  const written = withIndex<ApprovalPrompt | null>(input.stateRoot, input.identity, now, ({ index }) => {
    const held = index.prompts[input.itemId];
    if (!admitted) return { value: held ?? prompt, changed: false };
    const escalation = index.escalations[input.itemId];
    const reached = escalation !== undefined && escalation.reached.some((chatReached) => sameChat(chatReached, chat));
    if (reached && (held === undefined || !isHolder(held, chat))) {
      // The item is read again under the lock, so an answer recorded before this write is always seen here or by the answer's own fan-out.
      const fresh = readNeedsYouItem(input.stateRoot, input.identity, input.itemId);
      if (escalation.told || !fresh.ok || fresh.value.answer !== null) return { value: null, changed: false };
    }
    if (held === undefined) {
      index.prompts[input.itemId] = prompt;
      if (escalation !== undefined && !escalation.started) {
        escalation.started = true;
        escalation.nextAt = new Date(now.getTime() + escalation.afterMs).toISOString();
      }
      return { value: prompt, changed: true };
    }
    const at = held.holders.findIndex((kept) => sameChat(kept, chat));
    if (at === 0 && held.holders.length === 1) held.choices = prompt.choices;
    if (choices.join('\n') !== held.choices.join('\n')) holder.choices = choices;
    if (at >= 0) {
      held.holders[at] = holder;
      held.expiresAt = prompt.expiresAt;
      mirrorFirstHolder(held);
      return { value: held, changed: true };
    }
    if (reached) {
      held.holders.push(holder);
      return { value: held, changed: true };
    }
    return { value: held, changed: false };
  });
  if (!written.ok) return written;
  if (written.value === null) return { ok: false, reason: 'item-answered', detail: `${input.itemId} was answered before its prompt reached ${input.channel}` };
  return { ok: true, value: { ...written.value, choices } };
}

/**
 * Remove one item's entry, or one chat's hold on it.
 *
 * With a chat named, only that chat stops holding the prompt, so one target's
 * failed send never takes the buttons another chat already has. The entry goes
 * once no chat holds it, and an escalation still waiting is then due at once,
 * because no chat is left to wait on. With no chat named the whole entry goes
 * and its escalation reaches no one else, because the item is settled. The
 * escalation itself stays until the item expires, so a chat it already reached
 * is still refused the prompt it was queued.
 *
 * @param stateRoot - The resolved user-level state root.
 * @param identity - An `owner/name` identity.
 * @param itemId - The needs-you item whose entry goes.
 * @param chat - The chat whose hold goes, or undefined to remove the whole entry.
 * @param now - The instant an entry is judged expired at.
 * @returns True when a hold was removed, false when the item held none or not that chat.
 */
export function removePromptEntry(
  stateRoot: string,
  identity: string,
  itemId: string,
  chat?: PromptChat,
  now: Date = new Date(),
): ChannelResult<boolean> {
  return withIndex(stateRoot, identity, now, ({ index }) => {
    const held = index.prompts[itemId];
    if (chat === undefined) {
      const escalation = index.escalations[itemId];
      const stopped = escalation !== undefined && escalation.waiting.length > 0;
      if (stopped) escalation.waiting = [];
      if (held === undefined) return { value: false, changed: stopped };
      delete index.prompts[itemId];
      return { value: true, changed: true };
    }
    if (held === undefined) return { value: false, changed: false };
    const at = held.holders.findIndex((kept) => sameChat(kept, chat));
    if (at < 0) return { value: false, changed: false };
    held.holders.splice(at, 1);
    if (held.holders.length > 0) {
      mirrorFirstHolder(held);
      return { value: true, changed: true };
    }
    delete index.prompts[itemId];
    const escalation = index.escalations[itemId];
    if (escalation !== undefined && escalation.waiting.length > 0) escalation.nextAt = now.toISOString();
    return { value: true, changed: true };
  });
}

// ───────────────────────────────────────────────────────────────────
// 6. ESCALATION
// ───────────────────────────────────────────────────────────────────

/**
 * Record the targets one prompt reaches only if it goes unanswered.
 *
 * Delivery calls this for a bot that opts into escalation, after it queued the
 * prompt to the first chat that may hold it. The first target is due afterMs
 * after that chat is sent the prompt, or afterMs after delivery when it never
 * is, so a first chat that is never attempted holds no one back. A second call
 * for the same item keeps the escalation already recorded, so a delivery pass
 * run twice never restarts the clock. The first chat is recorded as reached, so
 * it still joins the holders when its prompt goes out after a later target.
 *
 * @returns Whether this call recorded the escalation, or a named refusal.
 */
export function writeEscalation(input: {
  stateRoot: string;
  identity: string;
  itemId: string;
  runId: string;
  afterMs: number;
  targets: readonly EscalationTarget[];
  /** The chat delivery sent the prompt to first, or null when none can hold it. */
  first?: PromptChat | null;
  now?: Date;
}): ChannelResult<boolean> {
  if (!Number.isInteger(input.afterMs) || input.afterMs <= 0) return { ok: false, reason: 'escalation-invalid', detail: 'afterMs' };
  if (!isSafeSegment(input.runId)) return { ok: false, reason: 'escalation-invalid', detail: 'runId' };
  if (input.targets.length === 0) return { ok: true, value: false };
  const item = readNeedsYouItem(input.stateRoot, input.identity, input.itemId);
  if (!item.ok) return { ok: false, reason: item.reason, detail: item.detail };
  const now = input.now ?? new Date();
  return withIndex(input.stateRoot, input.identity, now, ({ index }) => {
    if (index.escalations[input.itemId] !== undefined) return { value: false, changed: false };
    // A drain that already sent the first chat its prompt started the clock then.
    const first = index.prompts[input.itemId]?.holders[0];
    const startedAt = first === undefined ? null : Date.parse(first.sentAt);
    const started = startedAt !== null && Number.isFinite(startedAt);
    index.escalations[input.itemId] = {
      runId: input.runId,
      afterMs: input.afterMs,
      expiresAt: item.value.expiresAt,
      started,
      nextAt: new Date((started ? (startedAt as number) : now.getTime()) + input.afterMs).toISOString(),
      told: false,
      waiting: input.targets.map((target) => ({ ...target })),
      reached: input.first === undefined || input.first === null ? [] : [{ channel: input.first.channel, conversation: input.first.conversation }],
    };
    return { value: true, changed: true };
  });
}

/** What sending one escalation target came to. */
type EscalationStep = 'sent' | 'skipped' | { refused: string };

/**
 * Queue the message of one escalation target.
 *
 * A notify-only target is sent its notice and never holds the prompt. A chat
 * that may not hold a prompt is skipped, so the next target is tried in the
 * same step. The send takes the run's notice key for its channel, so a channel
 * already told about this run in another chat is skipped rather than told twice.
 */
function sendEscalationTarget(stateRoot: string, identity: string, itemId: string, escalation: PromptEscalation, target: EscalationTarget, now: Date): EscalationStep {
  const chat: PromptChat = { channel: target.channel, conversation: target.conversation };
  if (!target.notifyOnly && !chatMayHoldPrompt(stateRoot, identity, chat)) return 'skipped';
  const queued = enqueueChannel({
    stateRoot,
    identity,
    key: noticeKey(escalation.runId, target.channel),
    channel: target.channel,
    conversationId: target.conversation,
    text: target.text,
    itemId: target.notifyOnly ? null : itemId,
    runId: escalation.runId,
    chatThreadId: target.chatThreadId,
    rich: !target.notifyOnly && typeof target.fallback === 'string' ? { kind: 'buttons', fallback: target.fallback } : null,
    now,
  });
  if (!queued.ok) return { refused: queued.detail === undefined ? queued.reason : `${queued.reason} (${queued.detail})` };
  if (queued.value.entry.conversationId !== target.conversation) return 'skipped';
  if (!target.notifyOnly && !escalation.reached.some((reached) => sameChat(reached, chat))) escalation.reached.push(chat);
  return 'sent';
}

/**
 * Reach the next target of every escalation that is due.
 *
 * The listener's drain calls this before each pass, so a target reached here
 * is sent in that pass through the normal queue, with its chat's pacing and
 * order. One target is reached per escalation per call, and the next is due
 * afterMs later, so a prompt never reaches two new chats at once. Before the
 * first chat is sent the prompt, the delivery-time deadline decides, and a step
 * taken on it starts the clock so a late first send does not reset it. An answered item reaches
 * no one else, and an item that is gone or unreadable ends its escalation. A
 * queue write that is refused leaves the target waiting for the next call.
 *
 * @returns How many targets this call sent to, or the index read refusal.
 */
export function escalatePrompts(input: { stateRoot: string; identity: string; now?: Date }): ChannelResult<number> {
  const now = input.now ?? new Date();
  return withIndex(input.stateRoot, input.identity, now, ({ index }) => {
    let sent = 0;
    let changed = false;
    for (const itemId of Object.keys(index.escalations).sort()) {
      const escalation = index.escalations[itemId];
      const item = readNeedsYouItem(input.stateRoot, input.identity, itemId);
      if (!item.ok) {
        delete index.escalations[itemId];
        changed = true;
        continue;
      }
      // An answered item keeps its escalation until it expires, so the chats it reached are told once and refused the prompt they were queued.
      if (item.value.answer !== null || escalation.told) continue;
      const due = Date.parse(escalation.nextAt);
      if (escalation.waiting.length === 0 || (Number.isFinite(due) && due > now.getTime())) continue;
      let stepped = false;
      while (escalation.waiting.length > 0) {
        const step = sendEscalationTarget(input.stateRoot, input.identity, itemId, escalation, escalation.waiting[0], now);
        if (typeof step === 'object') break;
        escalation.waiting.shift();
        changed = true;
        if (step === 'sent') {
          sent += 1;
          stepped = true;
          break;
        }
      }
      // An escalation with nothing left to reach stays until its item expires, because a chat it reached joins the holders only when its own send goes out.
      if (stepped) {
        escalation.started = true;
        escalation.nextAt = new Date(now.getTime() + escalation.afterMs).toISOString();
      }
    }
    return { value: sent, changed };
  });
}

/** The error a queued escalated prompt ends with when its item was answered first. */
const ANSWERED_FIRST: Readonly<{ kind: string; message: string; unsupported: boolean; retryable: boolean; sentBeforeError: boolean }> = Object.freeze({
  kind: ITEM_ANSWERED_KIND,
  message: 'the item was answered before this prompt went out',
  unsupported: false,
  retryable: false,
  sentBeforeError: false,
});

/**
 * End the queued prompt escalation sent one chat, when its item was answered
 * first. Only an entry still queued is ended: one already sending passed the
 * holder write while the item was open, so its chat holds the prompt and is
 * told like any holder. The run record row that waited for this send says it
 * was cancelled, because no send will ever record an outcome on it.
 */
function cancelEscalatedPrompt(stateRoot: string, identity: string, itemId: string, runId: string, chat: PromptChat, now: Date): void {
  const key = noticeKey(runId, chat.channel);
  const read = readQueueEntry(stateRoot, identity, key);
  if (!read.ok) return;
  const entry = read.value;
  if (entry.state !== 'queued' || entry.itemId !== itemId || entry.conversationId !== chat.conversation) return;
  // A queued prompt whose earlier try may have landed is not one that never went out, so it ends unknown and keeps the cancel's kind.
  const landed = entry.mayHaveLanded === true;
  entry.state = landed ? 'unknown' : 'failed';
  entry.nextAttemptAt = null;
  entry.error = landed ? { ...ANSWERED_FIRST, message: `${ANSWERED_FIRST.message}, though an earlier try may have landed`, sentBeforeError: true } : { ...ANSWERED_FIRST };
  entry.updatedAt = now.toISOString();
  writeStateFile(queueEntryFile(stateRoot, identity, key), entry);
  markRowCancelled(stateRoot, identity, runId, chatTarget(chat.channel, chat.conversation, entry.chatThreadId ?? null), chat.channel, key, landed ? `${key}: ${entry.error.message}` : null);
}

/**
 * Set the cancelled evidence on the run record row of one cancelled target. A later target's row
 * waits with `escalation-waiting`, and the first chat's row reads `queued` with its notice key, so
 * both are matched and both end `not-attempted`. The queue entry stays the authority, so a record
 * that cannot be read or written is left as it is.
 */
function markRowCancelled(stateRoot: string, identity: string, runId: string, target: string, channel: ChannelName, key: string, mayHaveLanded: string | null = null): void {
  const read = readRunRecord(stateRoot, identity, runId);
  if (!read.ok) return;
  const record = read.value.record;
  let touched = false;
  for (const row of record.delivery) {
    if (row.channel !== channel || row.target !== target) continue;
    const waiting = row.evidence === ESCALATION_WAITING;
    const queuedFirst = row.state === 'queued' && row.evidence === key;
    if (!waiting && !queuedFirst) continue;
    // A prompt that may have landed was attempted, so its row says so instead of not-attempted.
    row.state = mayHaveLanded === null ? 'not-attempted' : 'unknown';
    row.evidence = mayHaveLanded ?? ESCALATION_CANCELLED;
    touched = true;
  }
  if (touched) writeRunRecord(stateRoot, record);
}

/**
 * Take the chats to tell how one answered item was answered, once.
 *
 * Under the index lock this reads every holder and every chat escalation
 * reached that does not hold the prompt yet, marks the escalation told and
 * stops it, and ends the queued prompt of each such chat. With removeEntry it
 * also removes the item's entry in the same step, so whichever answer removes
 * the entry is the one that tells the others, whatever order two answers
 * settle in. A prompt with no escalation has no one else to tell.
 *
 * @returns The chats to tell, or the index refusal.
 */
export function takeAnswerRecipients(input: { stateRoot: string; identity: string; itemId: string; removeEntry: boolean; now?: Date }): ChannelResult<PromptChat[]> {
  const now = input.now ?? new Date();
  return withIndex(input.stateRoot, input.identity, now, ({ index }) => {
    const held = index.prompts[input.itemId];
    const escalation = index.escalations[input.itemId];
    const recipients: PromptChat[] = [];
    let changed = false;
    if (escalation !== undefined && !escalation.told) {
      const holders = held?.holders ?? [];
      for (const holder of holders) recipients.push({ channel: holder.channel, conversation: holder.conversation });
      for (const chat of escalation.reached) {
        if (holders.some((holder) => sameChat(holder, chat))) continue;
        recipients.push({ ...chat });
        cancelEscalatedPrompt(input.stateRoot, input.identity, input.itemId, escalation.runId, chat, now);
      }
      escalation.told = true;
      escalation.waiting = [];
      changed = true;
    }
    if (input.removeEntry && held !== undefined) {
      delete index.prompts[input.itemId];
      changed = true;
    }
    return { value: recipients, changed };
  });
}

/**
 * Count one answer from an actor the roster does not name, and decide in the
 * same locked write whether this refusal is the one that gets a reply.
 *
 * It counts and locks no chat, because the lockout belongs to a chat that has
 * no link yet. `bots channel list` reads the count. A reply is due when the
 * actor was never replied to, or not within NOT_APPROVER_REPLY_COOLDOWN_MS, and
 * a due reply stamps `lastReplyAt` with now.
 *
 * @param stateRoot - The resolved user-level state root.
 * @param identity - An `owner/name` identity.
 * @param actor - The actor the answer was attributed to.
 * @param now - The instant the refusal was seen at.
 * @returns The actor's count after this refusal and whether this refusal is to be replied to,
 *   or a named refusal. The two times never say that, since two refusals can share one millisecond.
 */
export function countNotApprover(
  stateRoot: string,
  identity: string,
  actor: string,
  now: Date = new Date(),
): ChannelResult<NotApproverCount & { isReplyDue: boolean }> {
  return withIndex(stateRoot, identity, now, ({ index }) => {
    const prior = index.notApprover[actor];
    const repliedAt = prior?.lastReplyAt === undefined ? Number.NaN : Date.parse(prior.lastReplyAt);
    // A reply time ahead of now came from a clock that ran ahead, so it never holds the next reply back.
    const due = !Number.isFinite(repliedAt) || repliedAt > now.getTime() || now.getTime() - repliedAt >= NOT_APPROVER_REPLY_COOLDOWN_MS;
    const lastReplyAt = due ? now.toISOString() : prior?.lastReplyAt;
    const count: NotApproverCount = {
      failures: (prior?.failures ?? 0) + 1,
      lastAt: now.toISOString(),
      ...(lastReplyAt !== undefined ? { lastReplyAt } : {}),
    };
    index.notApprover[actor] = count;
    return { value: { ...count, isReplyDue: due }, changed: true };
  });
}

// ───────────────────────────────────────────────────────────────────
// 7. PROMPT REWRITES
// ───────────────────────────────────────────────────────────────────

/**
 * Queue the rewrite of every delivered prompt of one answered item.
 *
 * Each chat that declares an edit and holds a delivered prompt of the item gets one edit entry.
 * It rewrites the message that carries the buttons, the prompt's last message, so it ends with the
 * line that says who answered and how, which travels apart from the prompt text. The key names the
 * item and the chat, so a second call queues nothing. A caller may pass `list` so several calls share one listing.
 *
 * @returns How many edit entries this call created, or a named refusal.
 */
export function queuePromptEdit(input: { stateRoot: string; identity: string; itemId: string; now?: Date; list?: () => readonly QueueEntry[] }): ChannelResult<number> {
  const item = readNeedsYouItem(input.stateRoot, input.identity, input.itemId);
  if (!item.ok) return { ok: false, reason: item.reason, detail: item.detail };
  const answer = item.value.answer;
  if (answer === null) return { ok: true, value: 0 };
  const line = answeredPromptLine({ answer: answer.text, actor: answer.by ?? null, surface: answer.surface ?? null });

  let created = 0;
  // A caller rewriting many prompts in one pass hands in one listing, because each listing reads every queue file.
  const entries = input.list === undefined ? listQueueEntries(input.stateRoot, input.identity) : input.list();
  for (const entry of entries) {
    if (entry.itemId !== input.itemId || entry.state !== 'delivered') continue;
    if (CAPABILITY_MATRIX[entry.channel].edit !== true || entry.platformMessageIds.length === 0) continue;
    // The rewrite rebuilds the message the chat holds, so a prompt that fell to its text form is rebuilt from that text.
    const sent = promptSent(entry);
    const queued = enqueueChannel({
      stateRoot: input.stateRoot,
      identity: input.identity,
      key: promptEditKey(entry.channel, entry.conversationId, input.itemId),
      channel: entry.channel,
      conversationId: entry.conversationId,
      text: sent?.text ?? entry.text,
      editMessageId: entry.platformMessageIds[entry.platformMessageIds.length - 1],
      editSuffix: line,
      editForm: sent?.form ?? promptForm(entry.channel, sentChoices(input.stateRoot, input.identity, item.value, entry.channel) ?? NO_ALONE_CHOICES),
      now: input.now,
    });
    if (!queued.ok) return { ok: false, reason: queued.reason, detail: queued.detail };
    if (queued.value.created) created += 1;
  }
  return { ok: true, value: created };
}

/** The key of the answered note one chat is sent about one item, so a chat is told once. */
function answeredNoteKey(channel: ChannelName, conversation: string, itemId: string): string {
  const digest = createHash('sha256').update(`${channel}\n${conversation}\n${itemId}`).digest('hex');
  return `answered-${digest.slice(0, 32)}`;
}

/**
 * The note a holder is sent when another surface answered its prompt and the
 * prompt cannot be rewritten in place. It names where the answer came from, so
 * the chat knows its buttons are spent and why.
 */
export function answeredViaNote(f: { itemId: string; answer: string; actor: string | null; surface: string | null }): string {
  const where = f.surface === 'terminal' || f.surface === 'channel:terminal'
    ? 'the terminal'
    : f.surface !== null && f.surface.startsWith('channel:')
      ? f.surface.slice('channel:'.length)
      : 'another surface';
  return `Prompt ${f.itemId} was answered via ${where}: ${answeredPromptLine({ answer: f.answer, actor: f.actor, surface: null })}`;
}

/**
 * Tell the chats of one answered prompt how it was answered.
 *
 * The recipients come from takeAnswerRecipients: the holders and the chats
 * escalation reached, of a bot that opted into escalation. A prompt without
 * escalation is told by its own rewrite, as it always was. The chat the answer
 * came from, and any chat on the channel it names, is told by its own reply. A
 * holder whose delivered prompt the edit pass rewrites already reads the answer
 * in place, so it gets no second message. Every other recipient gets one
 * follow-up note, threaded under the run's message where the chat keeps
 * threads. Each note is a queue entry, so the whole fan-out is queued at once
 * and sent in one drain pass under each chat's own pacing. The key names the
 * chat and the item, so a second call queues nothing.
 *
 * @param input - The item, the chats to tell and the chat the answer came from, or null for the host.
 * @returns How many notes this call created, or a named refusal.
 */
export function queueAnsweredNotes(input: {
  stateRoot: string;
  identity: string;
  itemId: string;
  recipients: readonly PromptChat[];
  answeredIn: PromptChat | null;
  now?: Date;
  list?: () => readonly QueueEntry[];
}): ChannelResult<number> {
  if (input.recipients.length === 0) return { ok: true, value: 0 };
  const item = readNeedsYouItem(input.stateRoot, input.identity, input.itemId);
  if (!item.ok) return { ok: false, reason: item.reason, detail: item.detail };
  const answer = item.value.answer;
  if (answer === null) return { ok: true, value: 0 };
  const text = answeredViaNote({ itemId: input.itemId, answer: answer.text, actor: answer.by ?? null, surface: answer.surface ?? null });
  const answeringChannel = answer.surface !== undefined && answer.surface !== null && answer.surface.startsWith('channel:') ? answer.surface.slice('channel:'.length) : null;

  const entries = input.list === undefined ? listQueueEntries(input.stateRoot, input.identity) : input.list();
  let created = 0;
  for (const holder of input.recipients) {
    if (input.answeredIn !== null && sameChat(holder, input.answeredIn)) continue;
    if (holder.channel === answeringChannel) continue;
    const prompt = entries.find((entry) =>
      entry.itemId === input.itemId && entry.editMessageId === null && entry.channel === holder.channel && entry.conversationId === holder.conversation);
    const rewritten = prompt !== undefined && prompt.state === 'delivered' && prompt.platformMessageIds.length > 0 && CAPABILITY_MATRIX[holder.channel].edit === true;
    if (rewritten) continue;
    const queued = enqueueChannel({
      stateRoot: input.stateRoot,
      identity: input.identity,
      key: answeredNoteKey(holder.channel, holder.conversation, input.itemId),
      channel: holder.channel,
      conversationId: holder.conversation,
      text,
      // The note carries no item and no run, so the drain never treats it as a prompt and the run's record keeps the prompt's own outcome.
      threadRunId: prompt?.runId ?? null,
      chatThreadId: prompt?.chatThreadId ?? null,
      now: input.now,
    });
    if (!queued.ok) return { ok: false, reason: queued.reason, detail: queued.detail };
    if (queued.value.created) created += 1;
  }
  return { ok: true, value: created };
}

/**
 * Queue the rewrite of every prompt the index holds whose item is already answered.
 *
 * An answer given on the host leaves the prompt in the index, so the drain calls this before
 * each pass and the rewrite goes out in that pass. A prompt settled from its chat queued its own
 * rewrite. An item that cannot be read is skipped, so one bad item never stops the rest. An
 * answered item whose bot escalates also tells each of its chats the rewrite cannot reach, once.
 *
 * @returns How many edit entries this call created, or the index read refusal.
 */
export function queueAnsweredPromptEdits(input: { stateRoot: string; identity: string; now?: Date }): ChannelResult<number> {
  const now = input.now ?? new Date();
  const read = readApprovalIndex(input.stateRoot, input.identity, now);
  if (!read.ok) return { ok: false, reason: read.reason, detail: read.detail };
  const prompts = read.value.index.prompts;
  // The queue is listed at most once a pass, and only when the index holds an answered prompt.
  let listed: readonly QueueEntry[] | null = null;
  const list = (): readonly QueueEntry[] => {
    if (listed === null) listed = listQueueEntries(input.stateRoot, input.identity);
    return listed;
  };
  let created = 0;
  for (const itemId of Object.keys(prompts).sort()) {
    // A chat a target's send reached may hold no index entry, so every delivered chat is checked each pass and the edit key stops a second queue.
    const queued = queuePromptEdit({ stateRoot: input.stateRoot, identity: input.identity, itemId, now, list });
    if (queued.ok) created += queued.value;
  }
  // An escalation is told once and then marked, so a note is never sent again after retention clears the queue entry that keyed it.
  for (const itemId of Object.keys(read.value.index.escalations).sort()) {
    if (read.value.index.escalations[itemId].told) continue;
    const item = readNeedsYouItem(input.stateRoot, input.identity, itemId);
    if (!item.ok || item.value.answer === null) continue;
    const taken = takeAnswerRecipients({ stateRoot: input.stateRoot, identity: input.identity, itemId, removeEntry: false, now });
    if (taken.ok) queueAnsweredNotes({ stateRoot: input.stateRoot, identity: input.identity, itemId, recipients: taken.value, answeredIn: null, now, list });
  }
  return { ok: true, value: created };
}

// ───────────────────────────────────────────────────────────────────
// 8. CHAT ANSWERS
// ───────────────────────────────────────────────────────────────────

/** The result of the caller's answer call, the shape answerItem returns. Declared here because this module may not import the answer module. */
export type ChannelAnswerResult =
  | { ok: true; value: { status: string; itemId: string } }
  | { ok: false; reason: string; detail?: string };

/** Calls answerItem with the linked actor and the surface channel. The caller binds the checkout, the actor and the environment. */
export type ChannelAnswerFn = (input: { itemId: string; text: string }) => ChannelAnswerResult;

/** One press or typed line a chat delivered, with everything the answer path reads. */
export interface ChatAnswerInput {
  stateRoot: string;
  identity: string;
  channel: ChannelName;
  conversation: ChannelConversation;
  /** The actor the chat linked, never a display name. */
  actor: string;
  /** approval-v1:<itemId>:<index> on a press, null on a typed line. */
  actionId: string | null;
  /** The typed line. Ignored on a press. */
  text: string;
  /** Whether the queue entry of an item's prompt on this channel is delivered. Only the reply grammar reads it. */
  delivered: (itemId: string) => boolean;
  answer: ChannelAnswerFn;
  /** A tier to narrow the channel's declared tier to. It can only make the channel weaker, never stronger. */
  tier?: ChannelTier;
  now?: Date;
}

/** What the chat is told, or that the line is a chat message the reply grammar owns. */
export type ChatAnswerOutcome =
  | { kind: 'chat' }
  | { kind: 'reply'; text: string | null; itemId: string | null; reason: string | null };

/**
 * An instant without its milliseconds.
 *
 * A reply prints the second a human reads, and the stored instant keeps its
 * milliseconds, so the shortening happens here and never in the file.
 *
 * @param iso - The stored instant.
 */
function shortInstant(iso: string): string {
  return iso.replace(/\.\d{3}Z$/, 'Z');
}

/** One reply outcome, so every refusal in this section returns the same shape. */
function replyOutcome(
  text: string | null,
  itemId: string | null,
  reason: string | null,
): ChannelResult<ChatAnswerOutcome> {
  return { ok: true, value: { kind: 'reply', text, itemId, reason } };
}

/**
 * Remove the index entry of one settled item and tell its other chats how it was answered, in that
 * order and from one locked read, ignoring a failure or a throw because the answer is already
 * recorded. Whichever answer removes the entry tells the others, so two answers settling in either
 * order tell every chat once.
 */
function removeEntry(input: ChatAnswerInput, itemId: string, now: Date): void {
  try {
    const taken = takeAnswerRecipients({ stateRoot: input.stateRoot, identity: input.identity, itemId, removeEntry: true, now });
    if (!taken.ok || taken.value.length === 0) return;
    queueAnsweredNotes({
      stateRoot: input.stateRoot,
      identity: input.identity,
      itemId,
      recipients: taken.value,
      answeredIn: { channel: input.channel, conversation: input.conversation.id },
      now,
    });
  } catch {
    // The answer is already recorded, and a stale entry resolves to the duplicate row on the next press.
  }
}

/**
 * The refusal reply one actor the roster does not name gets, or null while that
 * actor is inside the reply cooldown. Every call counts the refusal, so a press
 * and a message are both seen in `bots channel list`, and only the first refusal
 * of a burst is told. A failure or a throw while counting is ignored and the
 * reply goes out, so a broken index costs the cooldown and never the reply.
 *
 * @param stateRoot - The resolved user-level state root.
 * @param identity - An `owner/name` identity.
 * @param actor - The actor the press or message was attributed to.
 * @param reply - The refusal text the chat gets when a reply is due.
 * @param now - The instant the refusal was seen at.
 * @returns The reply, or null when the actor was told within the cooldown.
 */
export function notApproverReply(stateRoot: string, identity: string, actor: string, reply: string, now: Date = new Date()): string | null {
  try {
    const counted = countNotApprover(stateRoot, identity, actor, now);
    return !counted.ok || counted.value.isReplyDue ? reply : null;
  } catch {
    // Nothing was recorded, so the reply goes out as it did before replies were rate-limited.
    return reply;
  }
}

/** Queue the rewrite of one answered prompt, ignoring a failure or a throw, because the answer is already recorded. */
function queueEdit(input: ChatAnswerInput, itemId: string, now: Date): void {
  try {
    queuePromptEdit({ stateRoot: input.stateRoot, identity: input.identity, itemId, now });
  } catch {
    // The answer is already recorded, and a prompt left as it was still resolves to the duplicate row.
  }
}

/**
 * Turn the caller's answer result into the reply the chat sees.
 *
 * A settled answer drops the index entry, because the item now holds the truth
 * and a stale entry would only be read again. A failed removal is ignored,
 * because the answer is already recorded and a stale entry resolves to the
 * duplicate row on the next press.
 *
 * A settled answer, or one given on another surface, also queues the rewrite of the prompt in place.
 * Whichever answer removes the entry also tells the item's other chats how it was answered, in
 * the same locked step, so a losing answer that removes it first tells them in the winner's place.
 *
 * @param input - The chat, the actor and the caller's answer call.
 * @param itemId - The item the press named.
 * @param label - The choice number, the word YES or NO, or null for the person's own words, as M07 prints it.
 * @param expiresAt - The instant the prompt expired at, as M15 prints it.
 * @param result - What the caller's answer call returned.
 */
function settle(
  input: ChatAnswerInput,
  itemId: string,
  label: string | null,
  expiresAt: string,
  result: ChannelAnswerResult,
): ChannelResult<ChatAnswerOutcome> {
  const now = input.now ?? new Date();

  if (result.ok) {
    queueEdit(input, itemId, now);
    removeEntry(input, itemId, now);
    if (result.value.status === 'duplicate') return replyOutcome(REPLIES.M08({ itemId }), itemId, null);
    return replyOutcome(REPLIES.M07({ choice: label, itemId, actor: input.actor }), itemId, null);
  }

  switch (result.reason) {
    case 'answer-not-approver':
      // Every refusal is counted, and only the first inside the cooldown is told, so a stranger cannot make the bot chatty.
      return replyOutcome(notApproverReply(input.stateRoot, input.identity, input.actor, REPLIES.M14({ actor: input.actor }), now), itemId, 'answer-not-approver');
    case 'channel-roster-missing':
      return replyOutcome(REPLIES.M17(), itemId, result.reason);
    case 'item-expired':
      removeEntry(input, itemId, now);
      return replyOutcome(REPLIES.M15({ itemId, instant: shortInstant(expiresAt) }), itemId, result.reason);
    case 'item-answered-differently': {
      queueEdit(input, itemId, now);
      removeEntry(input, itemId, now);
      const item = readNeedsYouItem(input.stateRoot, input.identity, itemId);
      const answeredAt = item.ok && item.value.answer !== null ? item.value.answer.answeredAt : null;
      const text = answeredAt === null ? null : REPLIES.M18({ itemId, instant: shortInstant(answeredAt) });
      return replyOutcome(text, itemId, result.reason);
    }
    case 'item-busy':
      return replyOutcome(REPLIES.M19({ itemId }), itemId, result.reason);
    case 'approval-not-shown':
    case 'approval-masked':
      return replyOutcome(yesNotTakenReply({ itemId, numbersOnly: NUMBERED_ANSWERS_ONLY[input.channel] === true }), itemId, result.reason);
    case 'answer-too-long':
      return replyOutcome(wordsNotTakenReply({ itemId, why: 'too-long' }), itemId, result.reason);
    case 'answer-secret':
      return replyOutcome(wordsNotTakenReply({ itemId, why: 'secret' }), itemId, result.reason);
    default:
      return replyOutcome(null, itemId, result.reason);
  }
}

/**
 * The refusal a chat gets when its channel's tier lacks the answer verb, or
 * null when the tier grants it. The actor is the one the chat's link names, so
 * the chat counts as linked. This runs before the answer call, and the roster
 * check and the per-item lock inside that call still decide who may answer.
 */
function answerRefusal(input: ChatAnswerInput, itemId: string | null): ChannelResult<ChatAnswerOutcome> | null {
  const tier = narrowTier(CHANNEL_DESCRIPTORS[input.channel].tier, input.tier);
  if (channelVerbCheck({ tier }, 'answer', true) === 'allowed') return null;
  return replyOutcome(verbRefusedReply({ channel: input.channel, verb: 'answer' }), itemId, 'channel-verb-refused');
}

/**
 * Whether a typed reply may answer a prompt on this channel. A prompt the
 * buttons ladder sends below its buttons rung always takes one. A channel that
 * declares numbered replies takes a typed number for a buttons prompt too,
 * because its prompt shows the numbers beside the buttons. YES, NO and words
 * are taken everywhere, because the message itself asks for them.
 */
function takesTypedReply(channel: ChannelName, choices: readonly string[]): boolean {
  return choices.length === 0 || offersYesNo(choices) || offersNoAlone(choices) || promptForm(channel, choices) === 'text' || CAPABILITY_MATRIX[channel].numberedReply === true;
}

/**
 * Whether a typed line of a person's own may answer an item in a chat. It is
 * read from the item, because a question stored as an answer approves nothing
 * whatever the words say.
 */
function takesWords(input: ChatAnswerInput, itemId: string): boolean {
  const item = readNeedsYouItem(input.stateRoot, input.identity, itemId);
  if (!item.ok) return false;
  const ask = chatAsk(item.value, input.channel);
  return ask.kind === 'answer' && ask.words;
}

/** Whether the item a chat holds asks several questions at once. An item that cannot be read reads as a single question here, so the paths below keep their own reading of that failure. */
function holdsBatch(input: ChatAnswerInput, itemId: string): boolean {
  const item = readNeedsYouItem(input.stateRoot, input.identity, itemId);
  return item.ok && isBatchItem(item.value);
}

/**
 * The delivered prompts one chat holds, the oldest first. Only a prompt whose
 * queue entry is delivered is one the person received, and each is ordered by
 * when this chat got it.
 */
function promptsHeldHere(input: ChatAnswerInput, index: ApprovalIndex): [string, ApprovalPrompt][] {
  const chat: PromptChat = { channel: input.channel, conversation: input.conversation.id };
  const sentHere = (prompt: ApprovalPrompt): string => prompt.holders.find((holder) => sameChat(holder, chat))?.sentAt ?? prompt.sentAt;
  return Object.entries(index.prompts)
    .filter(([itemId, prompt]) => isHolder(prompt, chat) && input.delivered(itemId))
    .sort(([leftId, left], [rightId, right]) => {
      const leftAt = sentHere(left);
      const rightAt = sentHere(right);
      if (leftAt !== rightAt) return leftAt < rightAt ? -1 : 1;
      return leftId < rightId ? -1 : leftId > rightId ? 1 : 0;
    });
}

/**
 * Answer the one open question of a chat that takes words with a typed line.
 *
 * A line that addresses a bot, clears the chat or comes from a group stays a
 * chat message, so a person can still talk past an open question. With two such
 * questions open the line names neither, so it answers neither. An approval in
 * the same chat never takes the line.
 */
function answerInWords(input: ChatAnswerInput, now: Date): ChannelResult<ChatAnswerOutcome> {
  const chat: ChannelResult<ChatAnswerOutcome> = { ok: true, value: { kind: 'chat' } };
  const text = cleanMessageText(input.text).trim();
  if (input.conversation.isGroup || text === '' || text.startsWith('@') || resetCommand(text, null) !== null) return chat;
  // Every plain message passes here, so the look takes no lock and writes nothing.
  const read = peekApprovalIndex(input.stateRoot, input.identity, now);
  if (!read.ok) return chat;
  const open = promptsHeldHere(input, read.value.index).filter(([itemId]) => takesWords(input, itemId));
  if (open.length === 0) return chat;
  const refused = answerRefusal(input, null);
  if (refused !== null) return refused;
  if (open.length > 1) return replyOutcome(replyAmbiguous(open.map(([itemId]) => itemId)), null, 'reply-ambiguous');
  const [itemId, prompt] = open[0];
  return settle(input, itemId, null, prompt.expiresAt, input.answer({ itemId, text }));
}

/**
 * Answer one item from a chat press.
 *
 * The index is the only source of the choices, so a press resolves against the
 * prompt the chat actually received and never against the item as it reads now.
 * A typed line is not a press, so the reply grammar resolves it against the
 * prompts this chat is holding. A line the grammar does not know answers the
 * open question that takes words, and is a chat message when there is none.
 *
 * @param input - The chat, the actor, the press and the caller's answer call.
 * @returns The reply to send, or a named refusal when the index cannot be read.
 */
export function answerFromChat(input: ChatAnswerInput): ChannelResult<ChatAnswerOutcome> {
  const now = input.now ?? new Date();

  // A typed line carries no action id, so the reply grammar owns it.
  if (input.actionId === null) {
    const line = parseReply(input.text);
    if (line.kind === 'chat') return answerInWords(input, now);

    const refusedTyped = answerRefusal(input, null);
    if (refusedTyped !== null) return refusedTyped;

    if (input.conversation.isGroup) return replyOutcome(REPLIES.M16(), null, 'channel-group-approval');

    const read = readApprovalIndex(input.stateRoot, input.identity, now);
    if (!read.ok) return read;

    const chat: PromptChat = { channel: input.channel, conversation: input.conversation.id };
    // A prompt that shows its choices as buttons takes a typed line only when it said that words answer it too.
    // A batch prompt is never a candidate, so a bare number or yes stays a chat line instead of answering its first question.
    const candidates = promptsHeldHere(input, read.value.index).filter(
      ([itemId, prompt]) => !holdsBatch(input, itemId) && (takesTypedReply(input.channel, choicesIn(prompt, chat)) || takesWords(input, itemId)),
    );

    if (candidates.length === 0) return { ok: true, value: { kind: 'chat' } };

    // None of the three says which prompt it means.
    if (candidates.length > 1 && (line.kind === 'number' || line.kind === 'yes' || line.kind === 'no')) {
      return replyOutcome(replyAmbiguous(candidates.map(([itemId]) => itemId)), null, 'reply-ambiguous');
    }

    const [itemId, prompt] = candidates[candidates.length - 1];
    const choices = choicesIn(prompt, chat);
    // Every line answers a question without choices, so a number or a yes goes to the bot as it was typed.
    if (choices.length === 0) return settle(input, itemId, null, prompt.expiresAt, input.answer({ itemId, text: input.text.trim() }));

    const numbersOnly = NUMBERED_ANSWERS_ONLY[input.channel] === true;
    const outOfRange = (): ChannelResult<ChatAnswerOutcome> => replyOutcome(REPLIES.M20({ highest: choices.length, numbersOnly }), itemId, null);
    if (line.kind === 'not-a-choice' || (line.kind === 'number' && line.value > choices.length)) return outOfRange();
    if (line.kind === 'yes' && offersNoAlone(choices)) return replyOutcome(yesNotTakenReply({ itemId, numbersOnly }), itemId, 'approval-not-shown');
    if (line.kind === 'yes' && !offersYesNo(choices)) return outOfRange();

    // N maps to no before the answer call, so the answer seam records deny and the channel passes no scope of its own.
    const { text, label } = line.kind === 'number' ? choiceAnswer(choices, line.value) : line.kind === 'yes' ? { text: 'yes', label: 'YES' } : { text: 'no', label: 'NO' };
    return settle(input, itemId, label, prompt.expiresAt, input.answer({ itemId, text }));
  }

  const parsed = parseActionId(input.actionId);
  if (parsed === null) return replyOutcome(null, null, 'action-invalid');
  const { itemId, index } = parsed;

  const refusedPress = answerRefusal(input, itemId);
  if (refusedPress !== null) return refusedPress;

  if (input.conversation.isGroup) return replyOutcome(REPLIES.M16(), itemId, 'channel-group-approval');

  const read = readApprovalIndex(input.stateRoot, input.identity, now);
  if (!read.ok) return read;

  const entry = read.value.index.prompts[itemId];
  const gone = read.value.expired[itemId];
  const chat: PromptChat = { channel: input.channel, conversation: input.conversation.id };

  if (gone !== undefined && isHolder(gone, chat)) {
    return replyOutcome(REPLIES.M15({ itemId, instant: shortInstant(gone.expiresAt) }), itemId, 'item-expired');
  }

  if (entry !== undefined && !isHolder(entry, chat)) {
    // Only a holder's press answers, so another chat's press answers nothing and is told where the prompt was first open.
    const text = promptOpenElsewhereReply({ channel: entry.channel, sameChannel: entry.channel === input.channel });
    return replyOutcome(text, itemId, 'item-open-elsewhere');
  }

  // A press can only name one choice of one question, so it never settles a batch.
  if (holdsBatch(input, itemId)) return replyOutcome(BATCH_CHAT_REPLY, itemId, 'batch-needs-answers');

  let choices: string[];
  let expiresAt: string;
  if (entry !== undefined) {
    choices = choicesIn(entry, chat);
    expiresAt = entry.expiresAt;
  } else {
    // A second press, a redelivery after a crash and the second chat of a two-target bot reach this path, so the reply is the item's existing answered or expired row and never a new refusal.
    const item = readNeedsYouItem(input.stateRoot, input.identity, itemId);
    if (!item.ok) return replyOutcome(null, itemId, item.reason);
    const sent = sentChoices(input.stateRoot, input.identity, item.value, input.channel);
    if (sent === null) {
      // Without its message nobody knows which button this was, so the press approves nothing and refuses nothing.
      const { answer } = item.value;
      if (answer === null) return replyOutcome(yesNotTakenReply({ itemId, numbersOnly: false }), itemId, 'approval-not-shown');
      return replyOutcome(REPLIES.M18({ itemId, instant: shortInstant(answer.answeredAt) }), itemId, 'item-answered-differently');
    }
    choices = sent;
    expiresAt = item.value.expiresAt;
  }

  if (index > choices.length) return replyOutcome(REPLIES.M20({ highest: choices.length, numbersOnly: NUMBERED_ANSWERS_ONLY[input.channel] === true }), itemId, null);

  const { text, label } = choiceAnswer(choices, index);
  const result = input.answer({ itemId, text });
  return settle(input, itemId, label, expiresAt, result);
}

// ───────────────────────────────────────────────────────────────────
// 9. ANSWER TOKENS
// ───────────────────────────────────────────────────────────────────

/**
 * The HMAC one answer token carries, over its purpose, its nonce, the item and
 * the choice, so a token answers only the pair it was issued for and a token
 * one channel issued never verifies on another.
 */
function answerTokenMac(key: string, purpose: string, nonce: string, itemId: string, choice: number, actor?: string): Buffer {
  // A token issued with no actor keeps the input it always had, so tokens already issued without one still verify.
  const bound = actor === undefined ? '' : `\n${actor}`;
  return createHmac('sha256', key).update(`${purpose}\n${nonce}\n${itemId}\n${choice}${bound}`).digest();
}

/**
 * Issue one single-use answer token for one item and one choice.
 *
 * The token proves only that the host issued it for that pair. The caller
 * stores the nonce and spends it once the answer the token carried is
 * recorded, so a token can never answer twice.
 *
 * @param key - The stored token key of the channel.
 * @param purpose - The channel's own label, so tokens never cross channels.
 * @param itemId - The needs-you item the token answers.
 * @param choice - The 1-based choice it answers.
 * @param actor - The actor the answer is made as, bound into the HMAC when given, so a token issued for one actor never answers as another.
 * @returns The nonce the caller stores and the token text a press posts.
 */
export function issueAnswerToken(key: string, purpose: string, itemId: string, choice: number, actor?: string): { nonce: string; token: string } {
  const nonce = randomBytes(16).toString('base64url');
  return { nonce, token: `${nonce}.${answerTokenMac(key, purpose, nonce, itemId, choice, actor).toString('base64url')}` };
}

/**
 * Whether a token's HMAC matches the item and the choice it is posted with,
 * and the nonce it names when it does. The compare is constant-time and runs
 * only on equal lengths, which the pattern already fixes. Nothing is read or
 * written here, so a wrong guess costs no file and spends no token.
 *
 * @returns The nonce, or null for a token that does not verify.
 */
export function verifyAnswerToken(key: string, purpose: string, token: string, itemId: string, choice: number, actor?: string): string | null {
  const match = ANSWER_TOKEN_PATTERN.exec(token);
  if (match === null) return null;
  const given = Buffer.from(match[2], 'base64url');
  const expected = answerTokenMac(key, purpose, match[1], itemId, choice, actor);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  return match[1];
}

// ───────────────────────────────────────────────────────────────────
// 10. REPLY GRAMMAR
// ───────────────────────────────────────────────────────────────────

/** What one typed line means to the reply grammar. */
export type ReplyLine =
  | { kind: 'number'; value: number }
  | { kind: 'yes' }
  | { kind: 'no' }
  | { kind: 'not-a-choice' }
  | { kind: 'chat' };

/**
 * Read one typed line as a reply.
 *
 * Only a bare number or a bare yes or no is a reply, so a line that carries
 * punctuation stays a chat message and never answers a prompt by accident.
 * A caller that holds a batch prompt must refuse the reply kinds this
 * grammar returns, because one bare line cannot carry a whole set of answers.
 *
 * @param text - The line the chat delivered.
 */
export function parseReply(text: string): ReplyLine {
  const t = text.trim().toLowerCase();
  if (/^[0-9]+$/.test(t)) {
    if (t === '0' || t.startsWith('0')) return { kind: 'not-a-choice' };
    return { kind: 'number', value: Number(t) };
  }
  if (t === 'yes' || t === 'y') return { kind: 'yes' };
  if (t === 'no' || t === 'n') return { kind: 'no' };
  return { kind: 'chat' };
}

/**
 * The reply a chat gets when a bare answer could mean more than one prompt.
 *
 * The line names every open prompt, so the person answers on the host instead
 * of the bot taking the answer for a question they did not mean.
 *
 * @param itemIds - The open prompts, oldest first, two or more.
 */
export function replyAmbiguous(itemIds: readonly string[]): string {
  const n = itemIds.length;
  const count = ['Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'][n - 2] ?? String(n);
  const list = `${itemIds.slice(0, -1).join(', ')} and ${itemIds[n - 1]}`;
  const tail = n === 2 ? 'answers neither' : 'answers none of them';
  return `${count} prompts are open in this chat, ${list}, so a bare reply ${tail}. Answer on the host.`;
}
