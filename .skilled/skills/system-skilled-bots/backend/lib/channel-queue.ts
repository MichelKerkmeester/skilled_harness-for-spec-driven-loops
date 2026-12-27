// ───────────────────────────────────────────────────────────────────
// MODULE: Channel Send Queue
// ───────────────────────────────────────────────────────────────────
//
// Every outbound message is a file in channels/queue/ before it is sent, so
// a restart loses no send and a crash cannot repeat one. An entry is created
// exclusively under its idempotency key, so a second enqueue of one key
// enqueues nothing and the first entry stands. A state only moves forward:
// queued, then sending, then delivered or failed, and a send whose result is
// uncertain is unknown and never retried. A platform's later failure report
// moves an entry out of delivered, sending or unknown, and the sent records map
// a platform message id back to its key. A provider that can look a send up by
// its key settles an unknown entry, and an entry that may not have arrived
// stays a dead letter until the operator dismisses it or resends it under a
// new key. A long message is a list of parts, each recorded
// as it lands, so a send that stops part way resumes at the first part that did
// not land and posts no part twice. A rich part carries the fallback text its
// ladder ends on, the drain sends the best rung the channel shows, a rung the
// platform refuses outright goes out once more as the fallback, and each part
// records the form it went out in. This module is the only writer of the queue
// folder.

import { createHash, randomBytes } from 'node:crypto';
import { linkSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { CHANNEL_OFFLINE } from './channel-errors.js';
import { BUTTON_LABEL_MAX, CHANNEL_DESCRIPTORS, CHANNEL_NAMES, pruneSeenRecords } from './channel.js';
import { fileRung, markdownRung, PART_FORMS, promptFallbackRung, promptRung, RICH_KINDS, sendableFile, textCodeLine, UPLOAD_MAY_HAVE_LANDED_LINE } from './channel-format.js';
import { pruneConversationsReport } from './conversation.js';
import { needsYouState, readNeedsYouItem } from './needs-you.js';
import { readRepoConfig } from './repo-config.js';
import { readRunRecord, writeRunRecord } from './run-record.js';
import { channelFolder, ensureChannelState, isSafeSegment, STATE_DIR_MODE, STATE_FILE_MODE, trimAgentLogs, writeGenerationStamp, writeStateFile } from './state-root.js';

import type { ChannelAdapter, ChannelIntentKind, ChannelName, ChannelOutboundIntent, ChannelResult, ChannelSendError, ChannelSendResult, SendCursor } from './channel.js';
import type { PartForm, RichKind } from './channel-format.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES AND CONSTANTS
// ───────────────────────────────────────────────────────────────────

/**
 * The wait before each attempt, in milliseconds. The first row is zero, so a
 * new entry is due at once and a retry is the only thing that ever waits.
 */
export const BACKOFF_MS: readonly number[] = Object.freeze([0, 5000, 25000, 120000, 600000]);

/** How many attempts one entry gets before it is failed. The back-off table has one row per attempt. */
export const MAX_ATTEMPTS = 5;

/**
 * The longest wait a provider may ask for, in milliseconds. An asked wait above it ends the
 * send as a dead letter rather than holding this entry, and the chat behind it, for that long.
 *
 * The value is an operator default, not a provider figure: one hour sits above the longest
 * back-off row above and above every wait a transport takes on its own. An operator who knows
 * their providers may change it, and a test pins the value so the change is deliberate.
 */
export const RETRY_AFTER_CEILING_MS = 3_600_000;

/**
 * The button label cap lives with the channel contract, so the approval index
 * reads it without importing the queue. It is re-exported here for the callers
 * that already read it from the queue.
 */
export { BUTTON_LABEL_MAX };

/** Where one entry stands. A state only moves forward, so a later state is never overwritten by an earlier one. */
export type QueueState = 'queued' | 'sending' | 'delivered' | 'failed' | 'unknown';

/** Every state an entry can hold, in the order it moves through them. */
export const QUEUE_STATES: readonly QueueState[] = ['queued', 'sending', 'delivered', 'failed', 'unknown'];

/** Where one part of a message stands. A part only says whether it landed, and the entry's state carries the outcome. */
export type PartState = 'queued' | 'sending' | 'delivered' | 'unknown';

/** Every state a part can hold. */
export const PART_STATES: readonly PartState[] = ['queued', 'sending', 'delivered', 'unknown'];

/** The schema an entry is written in. An entry written before parts existed reads as one part and is written in this schema at its next move. */
export const QUEUE_SCHEMA_VERSION = 2;

/**
 * One part of a message: one post the transport makes. Until the transport
 * cuts the message, the entry holds one part with the whole text. The first
 * send replaces it with the transport's own cut, and a resumed send posts
 * those parts as they are.
 */
export interface QueuePart {
  text: string;
  state: PartState;
  /** The platform ids this part produced, written as it lands. One id, except for an entry read from the older schema, whose one part holds them all. */
  platformMessageIds: string[];
  /** The form this part went out in once it landed, or the form a send planned for it before then. Absent reads as plain. */
  form?: PartForm;
  /**
   * Where the send that posted this part aimed it: the chat and the thread, or
   * null for the chat itself. Written when the part goes sending, so a later
   * lookup searches the place the post went and never a thread worked out
   * again from a queue that has moved on. Absent on a part written before it
   * was kept, which a lookup then cannot settle.
   */
  postedIn?: PartTarget;
}

/**
 * What a rich part carries beside its text: its kind, the fallback text the
 * bottom rung of its ladder sends, and on a file part the file to upload.
 */
export interface QueueRich {
  kind: RichKind;
  /** The text the part goes out as when the channel cannot show the rich form, never empty. */
  fallback: string;
  /** Set on a file part: the resolved path of the file, checked against the allowed roots when it was queued. */
  path?: string;
}

/** The chat and the thread inside it one part was posted to. */
export interface PartTarget {
  conversationId: string;
  threadId: string | null;
}

/**
 * One outbound message, durable before it is sent. The idempotency key is the
 * file name, so the key and the entry can never disagree.
 */
export interface QueueEntry {
  schemaVersion: 2;
  idempotencyKey: string;
  channel: ChannelName;
  conversationId: string;
  text: string;
  /** Set on a prompt that answers one item, null otherwise. */
  itemId: string | null;
  /** Set on a message a run produced, null otherwise. */
  runId: string | null;
  /** Set on a reply that answers a run's prompt, so the reply joins that run's thread. Null otherwise. */
  threadRunId: string | null;
  /** The platform thread inside the chat this message goes to. Absent or null posts in the chat itself. */
  chatThreadId?: string | null;
  /** Set on an edit entry: the platform message id the edit rewrites. Null on every other entry. */
  editMessageId: string | null;
  /** Set on an edit entry: the line the rewrite ends with. Null on every other entry. */
  editSuffix: string | null;
  /** Set on an edit entry: the form the prompt went out in, buttons or text. Null on every other entry. */
  editForm: PromptForm | null;
  /** Set on a rich part: its kind and its fallback. Absent or null on a plain message. */
  rich?: QueueRich | null;
  /** The parts of the message, in posting order, never empty. */
  parts: QueuePart[];
  /** Every platform id the parts produced, in order: a view derived from the parts, kept for the readers that look an id up. */
  platformMessageIds: string[];
  state: QueueState;
  attempts: number;
  /** When the next attempt is due, null once the entry reached a final state. */
  nextAttemptAt: string | null;
  enqueuedAt: string;
  /**
   * The place among the entries one process queued in the same millisecond, from 1 for the second.
   * Absent on the first, so an entry queued alone keeps the shape it always had.
   */
  enqueuedTie?: number;
  updatedAt: string;
  /** Why the last attempt failed, null while no attempt has failed. */
  error: ChannelSendError | null;
  /** When the operator closed this entry, with a dismiss or a resend. Absent while the entry is open. */
  dismissedAt?: string;
  /** The key of the entry a resend made from this one. Absent unless it was resent. */
  resentAs?: string;
  /** The zero-based part a platform reported failed after it was posted. Absent unless one was reported. */
  failedPart?: number;
  /** The platform id a failure report named, kept so the part it belongs to is found even when the report came before the part's receipt was written. */
  failedMessageId?: string;
  /**
   * Set while the part the next send starts at had a try that may have landed,
   * on a transport that repeats that part under the same provider key. Such an
   * entry is tried again while attempts remain and ends unknown, never failed,
   * because failed would say the part did not go out. Absent on every other entry.
   */
  mayHaveLanded?: true;
}

/** The form a prompt goes out in, chosen per prompt. */
export type PromptForm = 'buttons' | 'text';

// ───────────────────────────────────────────────────────────────────
// 2. FORM AND KEYS
// ───────────────────────────────────────────────────────────────────

/**
 * Choose the form one prompt goes out in.
 *
 * The form is chosen per prompt so one entry holds exactly what its transport
 * sends, and a Slack prompt whose drawn label is longer goes out in the text
 * form with no refusal. The cap is measured against the drawn label, because
 * the number and its two spaces are part of what the transport sends. A prompt
 * with more choices than the channel draws buttons for goes out as text too.
 */
export function promptForm(channel: ChannelName, choices: readonly string[]): PromptForm {
  return promptRung(channel, choices) === 'buttons' ? 'buttons' : 'text';
}

/** The queue folder of one identity. Creates nothing. */
export function queueFolder(stateRoot: string, identity: string): string {
  return join(channelFolder(stateRoot, identity), 'queue');
}

/** The file of one queue entry. Creates nothing. */
export function queueEntryFile(stateRoot: string, identity: string, key: string): string {
  return join(queueFolder(stateRoot, identity), `${key}.json`);
}

/** The suffix of the claim file a drain holds on one entry. A claim file is never an entry file. */
const CLAIM_SUFFIX = '.claim';

/** The suffix of the tombstone a drain links a stale claim to, so only one drain takes that claim over. */
const STALE_SUFFIX = '.claim.stale-';

/** The claim file of one queue entry, beside the entry file. Creates nothing. */
function queueClaimFile(stateRoot: string, identity: string, key: string): string {
  return join(queueFolder(stateRoot, identity), `${key}${CLAIM_SUFFIX}`);
}

/**
 * The tombstone file one stale claim is linked to. The stale pid is part of the
 * name, so two drains over one claim collide on one link. A claim that names no
 * process is named 0, so those two drains collide too.
 */
function queueTombstoneFile(stateRoot: string, identity: string, key: string, pid: number): string {
  return join(queueFolder(stateRoot, identity), `${key}${STALE_SUFFIX}${pid}`);
}

/** The key of the notice one run sends one channel, so a run notifies a channel once. */
export function noticeKey(runId: string, channel: ChannelName): string {
  return `notice-${runId}-${channel}`;
}

/**
 * The key of a plain send. The UTC minute is part of the hash, so a repeat
 * inside one minute is the same key and a later minute is a new send.
 */
export function sendKey(channel: ChannelName, conversationId: string, text: string, now: Date): string {
  const minute = now.toISOString().slice(0, 16);
  const digest = createHash('sha256').update(`${channel}\n${conversationId}\n${text}\n${minute}`).digest('hex');
  return `send-${digest.slice(0, 32)}`;
}

/** The key of a reply to one inbound message, so a redelivered message is answered once. */
export function replyKey(channel: ChannelName, conversationId: string, inboundMessageId: string): string {
  const digest = createHash('sha256').update(`${channel}\n${conversationId}\n${inboundMessageId}`).digest('hex');
  return `reply-${digest.slice(0, 32)}`;
}

/** The key of the rewrite of one answered prompt in one chat, so a prompt is rewritten once. */
export function promptEditKey(channel: ChannelName, conversationId: string, itemId: string): string {
  const digest = createHash('sha256').update(`${channel}\n${conversationId}\n${itemId}`).digest('hex');
  return `edit-${digest.slice(0, 32)}`;
}

/** The channels whose chats hold threads a reply can be posted into: every channel whose descriptor declares a thread or a forum topic. */
const THREADED_CHANNELS: readonly string[] = CHANNEL_NAMES.filter((name) => {
  const model = CHANNEL_DESCRIPTORS[name].threadModel;
  return model === 'native-thread' || model === 'forum-topic';
});

/** The character a delivery target puts between a chat id and the thread inside that chat. */
export const THREAD_SEPARATOR = '#';

/**
 * The delivery target of one chat, or of one thread inside it:
 * `<channel>:<chat>` or `<channel>:<chat>#<thread>`. A chat-started run's
 * reply goes to the request's target, so a message sent in a thread is
 * answered in that thread.
 */
export function chatTarget(channel: string, chatId: string, threadId: string | null): string {
  return threadId !== null && threadId !== '' && THREADED_CHANNELS.includes(channel) ? `${channel}:${chatId}${THREAD_SEPARATOR}${threadId}` : `${channel}:${chatId}`;
}

/**
 * Split the address part of a delivery target into the chat and its thread.
 * Only a channel that has threads is split, so a chat id on another channel
 * is read whole whatever characters it holds.
 */
export function splitChatThread(channel: string, address: string): { chatId: string; threadId: string | null } {
  if (!THREADED_CHANNELS.includes(channel)) return { chatId: address, threadId: null };
  const at = address.lastIndexOf(THREAD_SEPARATOR);
  if (at <= 0 || at === address.length - 1) return { chatId: address, threadId: null };
  return { chatId: address.slice(0, at), threadId: address.slice(at + 1) };
}

// ───────────────────────────────────────────────────────────────────
// 3. READ
// ───────────────────────────────────────────────────────────────────

/** The refusal every malformed entry answers with, so a caller never reads a half entry. */
function invalidEntry(key: string): ChannelResult<QueueEntry> {
  return { ok: false, reason: 'queue-entry-invalid', detail: key };
}

/** Whether a field is a string or an explicit null. An absent field reads as null. */
function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string';
}

/** Whether a field holds a list of platform ids, so a partly written list is refused rather than read short. */
function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((element: unknown) => typeof element === 'string');
}

/** Whether a field holds a send error, every flag included, so a partial error is refused. */
function isSendError(value: unknown): value is ChannelSendError {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const fields = value as Record<string, unknown>;
  return typeof fields.kind === 'string'
    && typeof fields.message === 'string'
    && typeof fields.unsupported === 'boolean'
    && typeof fields.retryable === 'boolean'
    && typeof fields.sentBeforeError === 'boolean';
}

/** Every platform id one list of parts produced, in posting order. */
function partIds(parts: readonly QueuePart[]): string[] {
  return parts.flatMap((part) => part.platformMessageIds);
}

/** Read a part's recorded target: undefined when absent, false when it is not whole. */
function readTarget(value: unknown): PartTarget | undefined | false {
  if (value === undefined) return undefined;
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const fields = value as Record<string, unknown>;
  if (typeof fields.conversationId !== 'string' || !isNullableString(fields.threadId)) return false;
  return { conversationId: fields.conversationId, threadId: fields.threadId };
}

/**
 * Read the parts of an entry written in the current schema, or null when the
 * list is missing, empty or holds a part that is not whole, so a torn list is
 * refused rather than read short.
 */
function readParts(value: unknown): QueuePart[] | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  const parts: QueuePart[] = [];
  for (const element of value as unknown[]) {
    if (typeof element !== 'object' || element === null || Array.isArray(element)) return null;
    const fields = element as Record<string, unknown>;
    if (typeof fields.text !== 'string') return null;
    if (typeof fields.state !== 'string' || !(PART_STATES as readonly string[]).includes(fields.state)) return null;
    if (!isStringArray(fields.platformMessageIds)) return null;
    if (fields.form !== undefined && (typeof fields.form !== 'string' || !(PART_FORMS as readonly string[]).includes(fields.form))) return null;
    const target = readTarget(fields.postedIn);
    if (target === false) return null;
    const part: QueuePart = { text: fields.text, state: fields.state as PartState, platformMessageIds: [...fields.platformMessageIds], ...(target !== undefined ? { postedIn: target } : {}) };
    if (fields.form !== undefined) part.form = fields.form as PartForm;
    parts.push(part);
  }
  return parts;
}

/** Read the rich field of an entry: null when absent, the rich part when whole, or undefined when it is damaged. */
function readRich(value: unknown): QueueRich | null | undefined {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'object' || Array.isArray(value)) return undefined;
  const fields = value as Record<string, unknown>;
  if (typeof fields.kind !== 'string' || !(RICH_KINDS as readonly string[]).includes(fields.kind)) return undefined;
  if (typeof fields.fallback !== 'string' || fields.fallback.trim() === '') return undefined;
  if (fields.path !== undefined && typeof fields.path !== 'string') return undefined;
  if ((fields.kind === 'file') !== (typeof fields.path === 'string')) return undefined;
  return { kind: fields.kind as RichKind, fallback: fields.fallback, ...(typeof fields.path === 'string' ? { path: fields.path } : {}) };
}

/**
 * The one part an entry written before parts existed reads as. Such an entry
 * covered every chunk at once and wrote its ids only on delivery, so the part
 * carries the entry's state and every id. A failed entry's part reads as
 * delivered when the platform had answered with ids, else as never posted.
 */
function partOfOlderEntry(text: string, state: QueueState, platformMessageIds: string[]): QueuePart {
  const partState: PartState = state === 'failed' ? (platformMessageIds.length > 0 ? 'delivered' : 'queued') : state;
  return { text, state: partState, platformMessageIds: [...platformMessageIds] };
}

/**
 * Read one queue entry.
 *
 * A missing file is a named unknown, because a caller that cannot tell a
 * missing entry from a damaged one would resend. Every other failure is
 * invalid, so a damaged entry is never read as a fresh one. An entry written
 * before parts existed is read as one part and left on disk as it is, so only
 * its next move writes it in the current schema.
 */
export function readQueueEntry(stateRoot: string, identity: string, key: string): ChannelResult<QueueEntry> {
  let text: string;
  try {
    text = readFileSync(queueEntryFile(stateRoot, identity, key), 'utf8');
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException | null)?.code === 'ENOENT') {
      return { ok: false, reason: 'queue-entry-unknown', detail: key };
    }
    return invalidEntry(key);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return invalidEntry(key);
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return invalidEntry(key);

  const file = parsed as Record<string, unknown>;
  const older = file.schemaVersion === undefined || file.schemaVersion === 1;
  if (!older && file.schemaVersion !== QUEUE_SCHEMA_VERSION) return invalidEntry(key);

  const { idempotencyKey, conversationId, text: body, enqueuedAt, updatedAt } = file;
  if (typeof idempotencyKey !== 'string'
    || typeof conversationId !== 'string'
    || typeof body !== 'string'
    || typeof enqueuedAt !== 'string'
    || typeof updatedAt !== 'string') return invalidEntry(key);

  const channel = file.channel;
  if (typeof channel !== 'string' || !(CHANNEL_NAMES as readonly string[]).includes(channel)) return invalidEntry(key);

  const state = file.state;
  if (typeof state !== 'string' || !(QUEUE_STATES as readonly string[]).includes(state)) return invalidEntry(key);

  const attempts = file.attempts === undefined ? 0 : file.attempts;
  if (typeof attempts !== 'number' || !Number.isSafeInteger(attempts) || attempts < 0) return invalidEntry(key);

  const itemId = file.itemId === undefined ? null : file.itemId;
  const runId = file.runId === undefined ? null : file.runId;
  const threadRunId = file.threadRunId === undefined ? null : file.threadRunId;
  const chatThreadId = file.chatThreadId === undefined ? null : file.chatThreadId;
  const editMessageId = file.editMessageId === undefined ? null : file.editMessageId;
  const editSuffix = file.editSuffix === undefined ? null : file.editSuffix;
  const editForm = file.editForm === undefined ? null : file.editForm;
  const platformMessageIds = file.platformMessageIds === undefined ? [] : file.platformMessageIds;
  const nextAttemptAt = file.nextAttemptAt === undefined ? null : file.nextAttemptAt;
  if (!isNullableString(itemId)
    || !isNullableString(runId)
    || !isNullableString(threadRunId)
    || !isNullableString(chatThreadId)
    || !isNullableString(editMessageId)
    || !isNullableString(editSuffix)
    || !(editForm === null || editForm === 'buttons' || editForm === 'text')
    || !isStringArray(platformMessageIds)
    || !isNullableString(nextAttemptAt)) return invalidEntry(key);

  const error = file.error === undefined ? null : file.error;
  if (error !== null && !isSendError(error)) return invalidEntry(key);

  const rich = readRich(file.rich);
  if (rich === undefined) return invalidEntry(key);
  // The operator's marks are written only once set, so an entry without them keeps the shape it always had.
  const { dismissedAt, resentAs, failedPart, failedMessageId, enqueuedTie } = file;
  if (enqueuedTie !== undefined && (typeof enqueuedTie !== 'number' || !Number.isSafeInteger(enqueuedTie) || enqueuedTie < 1)) return invalidEntry(key);
  if (dismissedAt !== undefined && typeof dismissedAt !== 'string') return invalidEntry(key);
  if (failedMessageId !== undefined && typeof failedMessageId !== 'string') return invalidEntry(key);
  if (resentAs !== undefined && typeof resentAs !== 'string') return invalidEntry(key);
  if (failedPart !== undefined && (typeof failedPart !== 'number' || !Number.isSafeInteger(failedPart) || failedPart < 0)) return invalidEntry(key);

  // The ids an entry holds are derived from its parts, so a stored list in the current schema is never trusted over them.
  const parts = older ? [partOfOlderEntry(body, state as QueueState, platformMessageIds)] : readParts(file.parts);
  if (parts === null) return invalidEntry(key);

  return {
    ok: true,
    value: {
      schemaVersion: 2,
      idempotencyKey,
      channel: channel as ChannelName,
      conversationId,
      text: body,
      itemId,
      runId,
      threadRunId,
      ...(chatThreadId !== null ? { chatThreadId } : {}),
      editMessageId,
      editSuffix,
      editForm: editForm as PromptForm | null,
      ...(rich !== null ? { rich } : {}),
      parts,
      platformMessageIds: partIds(parts),
      state: state as QueueState,
      attempts,
      nextAttemptAt,
      enqueuedAt,
      ...(enqueuedTie !== undefined ? { enqueuedTie } : {}),
      updatedAt,
      error,
      ...(dismissedAt !== undefined ? { dismissedAt } : {}),
      ...(resentAs !== undefined ? { resentAs } : {}),
      ...(failedPart !== undefined ? { failedPart } : {}),
      ...(failedMessageId !== undefined ? { failedMessageId } : {}),
      ...(file.mayHaveLanded === true ? { mayHaveLanded: true as const } : {}),
    },
  };
}

/**
 * Read every entry in the queue folder.
 *
 * A missing folder is an empty queue, because a host that never sent anything
 * has no queue yet. A name that is not an entry file is skipped, and so is an
 * entry that does not read, so one damaged file never hides the rest. A claim
 * file a drain holds beside an entry is not an entry file, so it is skipped
 * too, and so is the tombstone a drain links a stale claim to.
 */
export function listQueueEntries(stateRoot: string, identity: string): QueueEntry[] {
  let names: string[];
  try {
    names = readdirSync(queueFolder(stateRoot, identity));
  } catch {
    return [];
  }

  const entries: QueueEntry[] = [];
  for (const name of names) {
    if (!name.endsWith('.json') || name.includes('.tmp') || name.includes(STALE_SUFFIX)) continue;
    const read = readQueueEntry(stateRoot, identity, name.slice(0, -'.json'.length));
    if (!read.ok) continue;
    entries.push(read.value);
  }

  // An enqueuedAt is an ISO-8601 UTC string, so its text order is its time order. A key can be a hash,
  // so two entries of one millisecond go by the place their process gave them before they go by key.
  entries.sort((a, b) => {
    if (a.enqueuedAt !== b.enqueuedAt) return a.enqueuedAt < b.enqueuedAt ? -1 : 1;
    const tie = (a.enqueuedTie ?? 0) - (b.enqueuedTie ?? 0);
    if (tie !== 0) return tie;
    if (a.idempotencyKey === b.idempotencyKey) return 0;
    return a.idempotencyKey < b.idempotencyKey ? -1 : 1;
  });
  return entries;
}

// ───────────────────────────────────────────────────────────────────
// 4. ENQUEUE
// ───────────────────────────────────────────────────────────────────

/** What one enqueue asks for. The key is the idempotency key and the file name. */
export interface EnqueueInput {
  stateRoot: string;
  identity: string;
  key: string;
  channel: ChannelName;
  conversationId: string;
  text: string;
  itemId?: string | null;
  runId?: string | null;
  threadRunId?: string | null;
  /** The platform thread inside the chat, for a message that answers a message sent in a thread. */
  chatThreadId?: string | null;
  editMessageId?: string | null;
  editSuffix?: string | null;
  editForm?: PromptForm | null;
  /** Set on a rich part: its kind, its fallback text and, on a file part, the file. The fallback is mandatory, so the part can always go out. */
  rich?: { kind: RichKind; fallback: string; path?: string } | null;
  /** Roots beside the identity's attachments folder a file part may name. None of them opens the rest of the state root. */
  fileRoots?: readonly string[];
  now?: Date;
}

/**
 * Check one rich part before it is queued, and resolve its file.
 *
 * A rich part with no fallback text is refused, because its ladder would end
 * on nothing. Buttons answer an item, so a buttons part names one. A file part
 * names a regular file inside the attachments folder or a root the caller
 * passed, never elsewhere in the state root, so the queue never holds a path
 * a send must not read, such as a secret in the vault.
 */
function checkRich(input: EnqueueInput, rich: NonNullable<EnqueueInput['rich']>): ChannelResult<QueueRich> {
  if (!(RICH_KINDS as readonly string[]).includes(rich.kind)) return { ok: false, reason: 'queue-rich-invalid', detail: String(rich.kind) };
  if (typeof rich.fallback !== 'string' || rich.fallback.trim() === '') return { ok: false, reason: 'queue-fallback-missing', detail: rich.kind };
  if (rich.kind === 'buttons' && (input.itemId === undefined || input.itemId === null)) {
    return { ok: false, reason: 'queue-rich-invalid', detail: 'a buttons part answers an item' };
  }
  if (rich.kind !== 'file') {
    if (rich.path !== undefined) return { ok: false, reason: 'queue-rich-invalid', detail: `a ${rich.kind} part names no file` };
    return { ok: true, value: { kind: rich.kind, fallback: rich.fallback } };
  }
  if (typeof rich.path !== 'string') return { ok: false, reason: 'queue-rich-invalid', detail: 'a file part names its file' };
  const file = sendableFile(rich.path, { stateRoot: input.stateRoot, identity: input.identity, extraRoots: input.fileRoots });
  if (!file.ok) return { ok: false, reason: 'queue-file-refused', detail: file.detail === undefined ? file.reason : `${file.reason}: ${file.detail}` };
  return { ok: true, value: { kind: 'file', fallback: rich.fallback, path: file.value.path } };
}

/** The stamp of the last entry this process made, and how many more it made in that millisecond. */
let lastStamp = { at: '', ties: 0 };

/** A key names its own file, so it carries a kind prefix and no path separator. */
const QUEUE_KEY = /^[a-z]+-[A-Za-z0-9._-]+$/;

/**
 * Put one message in the queue.
 *
 * The file exists before any I/O, a second enqueue of one key enqueues
 * nothing, and the link makes the create atomic so no reader sees a torn
 * entry.
 */
export function enqueueChannel(input: EnqueueInput): ChannelResult<{ created: boolean; entry: QueueEntry }> {
  if (!QUEUE_KEY.test(input.key) || !isSafeSegment(input.key)) {
    return { ok: false, reason: 'queue-key-invalid', detail: input.key };
  }

  let rich: QueueRich | null = null;
  if (input.rich !== undefined && input.rich !== null) {
    const checked = checkRich(input, input.rich);
    if (!checked.ok) return checked;
    rich = checked.value;
  }

  const stamp = (input.now ?? new Date()).toISOString();
  ensureChannelState(input.stateRoot, input.identity);
  mkdirSync(queueFolder(input.stateRoot, input.identity), { recursive: true, mode: STATE_DIR_MODE });

  const tie = lastStamp.at === stamp ? lastStamp.ties + 1 : 0;
  const entry: QueueEntry = {
    schemaVersion: 2,
    idempotencyKey: input.key,
    channel: input.channel,
    conversationId: input.conversationId,
    text: input.text,
    itemId: input.itemId ?? null,
    runId: input.runId ?? null,
    threadRunId: input.threadRunId ?? null,
    // The thread is written only when there is one, so an entry outside a thread keeps the shape it always had.
    ...(input.chatThreadId !== undefined && input.chatThreadId !== null && input.chatThreadId !== '' ? { chatThreadId: input.chatThreadId } : {}),
    editMessageId: input.editMessageId ?? null,
    editSuffix: input.editSuffix ?? null,
    editForm: input.editForm ?? null,
    // The rich field is written only on a rich part, so a plain entry keeps the shape it always had.
    ...(rich !== null ? { rich } : {}),
    // One part holds the whole text until the transport's first send cuts it.
    parts: [{ text: input.text, state: 'queued', platformMessageIds: [] }],
    platformMessageIds: [],
    state: 'queued',
    attempts: 0,
    nextAttemptAt: stamp,
    enqueuedAt: stamp,
    ...(tie > 0 ? { enqueuedTie: tie } : {}),
    updatedAt: stamp,
    error: null,
  };

  const file = queueEntryFile(input.stateRoot, input.identity, input.key);
  const temp = `${file}.${process.pid}.${randomBytes(6).toString('hex')}.tmp`;
  try {
    writeFileSync(temp, `${JSON.stringify(entry, null, 2)}\n`, { flag: 'wx', mode: STATE_FILE_MODE });
    linkSync(temp, file);
    lastStamp = { at: stamp, ties: tie };
    return { ok: true, value: { created: true, entry } };
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException | null)?.code !== 'EEXIST') throw error;
    const existing = readQueueEntry(input.stateRoot, input.identity, input.key);
    if (!existing.ok) return existing;
    return { ok: true, value: { created: false, entry: existing.value } };
  } finally {
    rmSync(temp, { force: true });
  }
}

// ───────────────────────────────────────────────────────────────────
// 5. DRAIN
// ───────────────────────────────────────────────────────────────────

/** A send error that may carry the provider's own wait, read when present and never stored. */
export interface SendErrorWithWait extends ChannelSendError {
  retryAfterMs?: number;
}

/** The transports one drain may send through, one per channel it can reach. */
export type ChannelTransports = Partial<Record<ChannelName, Pick<ChannelAdapter, 'send'>>>;

/** What a drain calls around an entry that answers one item. */
export interface DrainHooks {
  /** Runs before an entry that carries an item id goes sending. The caller writes the approval index entry here, and its choices pick the intent kind. */
  beforeSend?: (entry: QueueEntry) => ChannelResult<{ choices: string[] }>;
  /** Runs after an entry that carries an item id ends failed. The caller removes the approval index entry here, so a reply never resolves against a prompt that never arrived. */
  afterFailed?: (entry: QueueEntry) => void;
  /** Runs once at the start of each pass, before the queue is read. The caller queues the rewrite of every prompt answered on another surface here, so the same pass sends it. A throw is ignored, because a rewrite must never stop a send. It is handed the pass's own instant, so an entry it queues with that instant is due in the same pass. */
  beforePass?: (now: Date) => void;
}

/** What one drain asks for. */
export interface DrainInput {
  stateRoot: string;
  identity: string;
  transports: ChannelTransports;
  hooks?: DrainHooks;
  /** Drain this one key only. */
  only?: string;
  /** The pass's own instant, which decides what is due. */
  now?: Date;
  /** The wall clock a claim is stamped and aged by, read each time. Defaults to the system clock. Kept apart from `now`, because a pass can run long after its own instant. */
  wallClock?: () => Date;
}

/** One entry's outcome in a drain report. */
export interface DrainLine {
  key: string;
  channel: ChannelName;
  state: QueueState;
  note: string | null;
}

/** What one drain did, so a caller can print it and a test can read it. */
export interface DrainReport {
  lines: DrainLine[];
  unknown: QueueEntry[];
  failed: number;
  refusal: { reason: string; detail: string } | null;
}

/**
 * Send error kinds that mean the transport itself cannot be reached and
 * nothing left the host: a local daemon that refused the connection, or a
 * cloud provider the host could not reach before any chunk landed. The queue
 * keeps the entry with its attempt count unchanged and that channel sends no
 * more in this pass, so its later entries wait for the next pass.
 */
export const DRAIN_REFUSALS: readonly string[] = ['channel-daemon-unreachable', CHANNEL_OFFLINE];

/**
 * The states one state may move to. A terminal state has no row, so no send moves it again. Three
 * moves sit outside this table, each on an answer no send gives: the approval index ending a queued
 * escalated prompt as failed when its item was answered before it went out, which never races a send
 * because the holder write refuses it; a platform's later failure report; and a provider's definite
 * answer about an unknown send. None of them ever posts anything.
 */
const FORWARD_STATES: Readonly<Record<QueueState, readonly QueueState[]>> = {
  queued: ['sending'],
  sending: ['delivered', 'failed', 'unknown', 'queued'],
  delivered: [],
  failed: [],
  unknown: [],
};

/**
 * Move one entry to a later state, in place.
 *
 * A state only moves forward, so a late writer can never reopen a delivered
 * entry or resend a failed one. A backward move throws, because it means two
 * writers disagree about one entry and the file must not be written.
 */
function advance(entry: QueueEntry, to: QueueState): void {
  const from = entry.state;
  if (!FORWARD_STATES[from].includes(to)) throw new Error(`queue-state-backward: ${from} to ${to}`);
  entry.state = to;
}

/** The line a drain prints for an entry whose send may have landed, so an operator knows it is not retried. */
export function m21Line(entry: QueueEntry): string {
  return `bots: channel ${entry.channel}: ${entry.idempotencyKey} is unknown: the send may have landed, so it is not retried`;
}

/**
 * Write one entry's outcome to the run record it belongs to.
 *
 * The queue file stays the authority, so a record that cannot be read or
 * written leaves the entry as it is and the next reader still sees the truth.
 *
 * @returns True when the record was written.
 */
function recordOutcome(stateRoot: string, identity: string, entry: QueueEntry): boolean {
  try {
    // Only a terminal state has an outcome to record, and only these three are delivery states.
    const state = entry.state;
    if (state !== 'delivered' && state !== 'failed' && state !== 'unknown') return false;
    if (entry.runId === null) return false;
    const read = readRunRecord(stateRoot, identity, entry.runId);
    if (!read.ok) return false;
    const record = read.value.record;
    const target = chatTarget(entry.channel, entry.conversationId, entry.chatThreadId ?? null);
    let touched = false;
    for (const row of record.delivery) {
      if (row.channel !== entry.channel || row.target !== target) continue;
      row.state = state;
      row.evidence = state === 'delivered'
        ? entry.idempotencyKey
        : `${entry.idempotencyKey}: ${entry.error?.message ?? 'the send may have landed'}`;
      touched = true;
    }
    if (!touched) return false;
    return writeRunRecord(stateRoot, record).ok;
  } catch {
    return false;
  }
}

/**
 * Whether one entry is due at the drain's own time. A time that does not
 * parse reads as due, so a damaged file is tried rather than holding its chat
 * for good.
 */
function isDue(entry: QueueEntry, now: Date): boolean {
  if (entry.nextAttemptAt === null) return true;
  const at = Date.parse(entry.nextAttemptAt);
  return !Number.isFinite(at) || at <= now.getTime();
}

/**
 * How long a claim holds its entry without being refreshed, in milliseconds.
 * A claim is stamped on the wall clock when it is taken and stamped again
 * every CLAIM_REFRESH_MS while its send runs, so a live send of any length
 * stays fresh. A send ends within the transport's 30 s timeout per chunk plus
 * the chat's pacing wait of at most 3 s per chunk, so even with no refresh 15
 * minutes covers a message of more than 25 chunks. A claim older than this is
 * a drain that stopped, even when its process id now names another process,
 * so its chat is released.
 */
export const CLAIM_MAX_AGE_MS = 15 * 60 * 1000;

/** How often a drain stamps the claim of the send it is running, well inside the age limit. */
export const CLAIM_REFRESH_MS = 60 * 1000;

/** Whether a claim is older than the age limit on the wall clock. A time that does not parse reads as old. */
function claimExpired(claim: QueueClaim, clock: () => Date): boolean {
  const at = Date.parse(claim.at);
  return !Number.isFinite(at) || clock().getTime() - at > CLAIM_MAX_AGE_MS;
}

/** What one drain writes in a claim file: the process that holds the entry and when it took it. */
interface QueueClaim {
  pid: number;
  at: string;
}

/**
 * Whether a process still exists. A process this user may not signal still
 * exists, so only a missing one reads as gone.
 */
function pidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error: unknown) {
    return (error as NodeJS.ErrnoException | null)?.code === 'EPERM';
  }
}

/**
 * Read the claim held on one entry.
 *
 * @returns Null when no claim file exists, `torn` when it exists but names no
 *   process, else the claim.
 */
function readClaim(path: string): QueueClaim | null | 'torn' {
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return 'torn';
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return 'torn';

  const fields = parsed as Record<string, unknown>;
  if (typeof fields.pid !== 'number' || !Number.isSafeInteger(fields.pid) || fields.pid <= 0) return 'torn';
  if (typeof fields.at !== 'string') return 'torn';
  return { pid: fields.pid, at: fields.at };
}

/**
 * Whether another drain still holds one entry.
 *
 * A claim that names no live process, or that is older than the age limit, is
 * a send that stopped, so the entry is swept rather than left sending.
 */
function claimHeld(stateRoot: string, identity: string, key: string, clock: () => Date): boolean {
  const held = readClaim(queueClaimFile(stateRoot, identity, key));
  if (held === null || held === 'torn') return false;
  return pidAlive(held.pid) && !claimExpired(held, clock);
}

/**
 * Take the exclusive claim on one entry.
 *
 * The create is exclusive, so two drains over one queue cannot both hold the
 * entry and only the one that created the file sends it. A claim whose owner is
 * gone, or that is older than the age limit, is taken over once, so a drain
 * that stopped never blocks the entry.
 *
 * @returns True when this drain holds the claim.
 */
function takeClaim(stateRoot: string, identity: string, key: string, clock: () => Date): boolean {
  // The stamp is the wall-clock moment the claim is taken, never the pass's own instant, so a long pass never hands out a claim that already looks old.
  const claim: QueueClaim = { pid: process.pid, at: clock().toISOString() };
  const body = `${JSON.stringify(claim, null, 2)}\n`;
  const file = queueClaimFile(stateRoot, identity, key);
  try {
    writeFileSync(file, body, { flag: 'wx', mode: STATE_FILE_MODE });
    return true;
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException | null)?.code !== 'EEXIST') throw error;
  }

  // A claim whose owner is gone is a drain that stopped, so this drain takes it over rather than skipping the entry for good.
  const stale = readClaim(file);
  if (stale !== null && stale !== 'torn' && pidAlive(stale.pid) && !claimExpired(stale, clock)) return false;

  // The link is the exclusive step, so two drains over one stale claim cannot both take it over.
  const tombstone = queueTombstoneFile(stateRoot, identity, key, stale === null || stale === 'torn' ? 0 : stale.pid);
  try {
    linkSync(file, tombstone);
  } catch (error: unknown) {
    const code = (error as NodeJS.ErrnoException | null)?.code;
    // Another drain is taking over the same claim, or the claim is already gone.
    if (code === 'EEXIST' || code === 'ENOENT') return false;
    throw error;
  }

  // The link may have caught another drain's fresh claim, so what was linked is checked before anything is removed.
  const linked = readClaim(tombstone);
  const sameClaim = stale === null || stale === 'torn'
    ? linked === stale
    : linked !== null && linked !== 'torn' && linked.pid === stale.pid;
  if (!sameClaim || (linked !== null && linked !== 'torn' && pidAlive(linked.pid) && !claimExpired(linked, clock))) {
    rmSync(tombstone, { force: true });
    return false;
  }

  // Only the drain whose link succeeded removes the stale claim, so no drain removes a claim another one just took.
  rmSync(file, { force: true });
  rmSync(tombstone, { force: true });
  try {
    writeFileSync(file, body, { flag: 'wx', mode: STATE_FILE_MODE });
    return true;
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException | null)?.code === 'EEXIST') return false;
    throw error;
  }
}

/**
 * Stamp this drain's claim on one entry with the wall clock again, so a long
 * send never looks stopped to another drain. A claim this process no longer
 * holds is left alone, and the write replaces the file whole so no reader sees
 * it torn.
 */
function refreshClaim(stateRoot: string, identity: string, key: string, clock: () => Date): void {
  const file = queueClaimFile(stateRoot, identity, key);
  const held = readClaim(file);
  if (held === null || held === 'torn' || held.pid !== process.pid) return;
  writeStateFile(file, { pid: process.pid, at: clock().toISOString() } satisfies QueueClaim);
}

/** Remove the claim on one entry, so a later drain can take it. */
function releaseClaim(stateRoot: string, identity: string, key: string): void {
  rmSync(queueClaimFile(stateRoot, identity, key), { force: true });
}

/**
 * Whether one platform message id is a message this host posted in a chat
 * itself, outside any thread: a receipt, a reply or a run's first message. A
 * reply a person writes under such a message continues the chat, so its
 * conversation is the chat's own. A queue entry pruned since the send is no
 * longer known, and the reply then keeps the thread's own conversation.
 */
export function postedOutsideThread(stateRoot: string, identity: string, channel: ChannelName, conversationId: string, platformMessageId: string): boolean {
  return listQueueEntries(stateRoot, identity).some((entry) =>
    entry.channel === channel
    && entry.conversationId === conversationId
    && (entry.chatThreadId ?? null) === null
    && entry.platformMessageIds.includes(platformMessageId));
}

/**
 * The platform id of the first message one run posted in one chat, or null when it posted none.
 *
 * The queue lists entries in enqueue order, so the first delivered entry of the run in the same
 * chat is the message every later one threads under. An edit is never a thread start.
 */
function threadOf(entry: QueueEntry, listed: readonly QueueEntry[]): string | null {
  const run = entry.runId ?? entry.threadRunId;
  if (run === null) return null;
  for (const other of listed) {
    if (other.idempotencyKey === entry.idempotencyKey) continue;
    if (other.channel !== entry.channel || other.conversationId !== entry.conversationId) continue;
    if ((other.runId ?? other.threadRunId) !== run) continue;
    if (other.editMessageId !== null) continue;
    if (other.state !== 'delivered' || other.platformMessageIds.length === 0) continue;
    return other.platformMessageIds[0];
  }
  return null;
}

/** The chat one entry goes to. A platform thread inside the chat shares the chat's pace, so it is not part of the key. */
function chatKey(entry: QueueEntry): string {
  return `${entry.channel}\u0000${entry.conversationId}`;
}

/**
 * The key of the earlier entry one entry waits behind in its chat, or null when it may go.
 *
 * Any earlier entry of the same chat that is still queued or sending holds the
 * chat: a later entry would overtake it, and a run's first message could end
 * up under its own follow-up. The pass tries every earlier entry of the chat
 * first, so one that lands releases the chat in the same pass, and one in
 * back-off or in flight keeps it held. The one exception is an entry the
 * drain's hook held this pass: nothing it waits on is a send, and a prompt
 * whose item is gone must never stall the chat behind it.
 */
function headBefore(entry: QueueEntry, listed: readonly QueueEntry[], waived: ReadonlySet<string>): string | null {
  const chat = chatKey(entry);
  for (const other of listed) {
    if (other.idempotencyKey === entry.idempotencyKey) return null;
    if (chatKey(other) !== chat || waived.has(other.idempotencyKey)) continue;
    if (other.state === 'queued' || other.state === 'sending') return other.idempotencyKey;
  }
  return null;
}

/**
 * The entries one pass works on, in queue order.
 *
 * A drain of one key also takes every earlier entry of that key's chat that is
 * still queued or sending, so a manual send never overtakes an earlier message
 * whose back-off just ran out, and an earlier send that stopped is swept first.
 */
function passEntries(listed: readonly QueueEntry[], only: string | undefined): QueueEntry[] {
  if (only === undefined) return [...listed];
  const wanted = listed.find((entry) => entry.idempotencyKey === only);
  if (wanted === undefined) return [];
  const chat = chatKey(wanted);
  const index = listed.indexOf(wanted);
  return listed.filter((entry, at) =>
    entry === wanted || (at < index && chatKey(entry) === chat && (entry.state === 'queued' || entry.state === 'sending')));
}

/**
 * Spread one receipt over the parts a send posted, for a transport that
 * reports no part on its own. One id per part when the counts agree, else the
 * first part holds every id, as an entry did before parts existed.
 */
function receiptToParts(parts: readonly QueuePart[], ids: readonly string[], form: PartForm): void {
  if (parts.length === 0) return;
  for (const part of parts) part.form = form;
  if (parts.length === ids.length) {
    parts.forEach((part, at) => { part.platformMessageIds = [ids[at]]; });
    return;
  }
  parts[0].platformMessageIds = [...ids];
  for (const part of parts.slice(1)) part.platformMessageIds = [];
}

/** The rungs a platform can refuse, each with a lower rung to fall to. */
const RICH_FORMS: readonly PartForm[] = ['buttons', 'markdown', 'upload'];

/** What one send of an entry posts: the intent kind, the text, and the form its parts record. */
interface SendPlan {
  form: PartForm;
  kind: ChannelIntentKind;
  text: string;
  markdown: boolean;
  filePath: string | null;
}

/** The size of one file, or null when it cannot be read, so a file that went away falls to its link. */
function fileSize(path: string): number | null {
  try {
    const stat = statSync(path);
    return stat.isFile() ? stat.size : null;
  } catch {
    return null;
  }
}

/**
 * Walk one entry's ladder: the best form its channel shows.
 *
 * A prompt written before rich parts existed holds the text of the form it was
 * queued in, so it goes out as buttons or as that text and never falls further.
 */
function ladderForm(entry: QueueEntry, choices: readonly string[] | null): PartForm {
  if (entry.editMessageId !== null) return 'plain';
  const rich = entry.rich ?? null;
  if (rich === null) {
    if (entry.itemId === null || choices === null) return 'plain';
    return promptRung(entry.channel, choices) === 'buttons' ? 'buttons' : 'numbered';
  }
  switch (rich.kind) {
    case 'buttons':
      return choices === null ? promptFallbackRung(entry.channel) : promptRung(entry.channel, choices);
    case 'markdown':
      return markdownRung(entry.channel);
    case 'file':
      return fileRung(entry.channel, rich.path === undefined ? null : fileSize(rich.path));
  }
}

/** The rung a refused rich form falls to, or null when the entry carries no fallback. */
function fallbackFormOf(entry: QueueEntry): PartForm | null {
  const rich = entry.rich ?? null;
  if (rich === null) return null;
  switch (rich.kind) {
    case 'buttons':
      return promptFallbackRung(entry.channel);
    case 'markdown':
      return 'plain';
    case 'file':
      return 'link';
  }
}

/** What one entry posts on one rung. Every rung below the rich one sends the entry's fallback text. */
function planFor(entry: QueueEntry, form: PartForm): SendPlan {
  const fallback = entry.rich?.fallback ?? entry.text;
  const plain = { form, kind: 'text' as ChannelIntentKind, markdown: false, filePath: null };
  switch (form) {
    case 'buttons':
      return { ...plain, kind: 'buttons', text: entry.text };
    case 'numbered':
    case 'link':
      return { ...plain, text: fallback };
    case 'code':
      return { ...plain, text: entry.itemId === null ? fallback : `${fallback}\n\n${textCodeLine(entry.itemId)}` };
    case 'markdown':
      return { ...plain, text: entry.text, markdown: true };
    case 'upload':
      return { ...plain, kind: 'file', text: entry.text, filePath: entry.rich?.path ?? null };
    case 'plain':
      return { ...plain, kind: entry.editMessageId !== null ? 'edit' : 'text', text: entry.rich?.kind === 'markdown' ? entry.rich.fallback : entry.text };
  }
}

/**
 * The text and form one delivered prompt went out in, read from its last
 * landed part, so a rewrite rebuilds the message the chat holds. Null for a
 * prompt whose parts name no form, which was sent before forms were recorded.
 */
export function promptSent(entry: QueueEntry): { text: string; form: PromptForm } | null {
  const last = [...entry.parts].reverse().find((part) => part.state === 'delivered');
  if (last?.form === undefined) return null;
  if (last.form === 'buttons') return { text: entry.text, form: 'buttons' };
  return { text: planFor(entry, last.form).text, form: 'text' };
}

/** The key of the link that follows an upload which may have landed, one per entry. */
export function uploadLinkKey(key: string): string {
  return `uploadlink-${key}`;
}

/**
 * Queue the link of a file part whose upload may have landed. It is a new
 * message, never a second upload, so the at-most-once rule holds for the
 * file, and its text says the file may already be in the chat. It threads
 * where the upload would have, and its key makes a second call queue nothing.
 */
function queueUploadLink(stateRoot: string, identity: string, entry: QueueEntry, now: Date): void {
  const fallback = entry.rich?.fallback;
  if (fallback === undefined) return;
  enqueueChannel({
    stateRoot,
    identity,
    key: uploadLinkKey(entry.idempotencyKey),
    channel: entry.channel,
    conversationId: entry.conversationId,
    text: `${UPLOAD_MAY_HAVE_LANDED_LINE}\n${fallback}`,
    threadRunId: entry.runId ?? entry.threadRunId,
    chatThreadId: entry.chatThreadId ?? null,
    now,
  });
}

/**
 * Queue the upload link of an entry that ended unknown while its file was
 * uploading, whichever path ended it: the send's own outcome, the sweep of
 * an entry a stopped drain left posting, or a part found mid-send. A file
 * that landed needs no link, even when text after its caption did not.
 */
function followUncertainUpload(stateRoot: string, identity: string, entry: QueueEntry, now: Date): void {
  const upload = entry.parts[0];
  if (entry.state !== 'unknown' || entry.rich?.kind !== 'file' || upload?.form !== 'upload' || upload.state === 'delivered') return;
  queueUploadLink(stateRoot, identity, entry, now);
}

/**
 * Whether a send error lets the part fall to its fallback: the transport named
 * it a refusal of the form that proves nothing was posted, and nothing in the
 * error says it may have landed or should be tried again. An error a transport
 * did not mark that way never sends a second message, however final it looks.
 */
function refusedOutright(error: ChannelSendError): boolean {
  return error.formRefused === true && !error.sentBeforeError && !error.retryable && !DRAIN_REFUSALS.includes(error.kind);
}

/**
 * Send every due entry once, in queue order.
 *
 * An entry is written as sending before the transport is called and its
 * outcome after, so a process that stops mid-send leaves a sending entry the
 * next drain turns into unknown rather than resending. A transport that cannot
 * be reached holds its own later entries, and every other channel still sends.
 *
 * A drain claims an entry with an exclusive file before it writes it sending,
 * so two drains over one queue send it once. The claim is removed after the
 * outcome is written, and a sending entry whose claim owner is still alive is
 * left for that owner. A claim left by a drain that stopped is taken over once,
 * so a queued entry is never skipped for good.
 *
 * Each chat keeps its order: an entry waits while an earlier entry of the same
 * chat is in flight, in back-off or not yet tried, and goes in the same pass
 * once that head reached a final state. A drain of one key also tries the
 * earlier entries of its chat first.
 */
export async function drainQueue(input: DrainInput): Promise<DrainReport> {
  const now = input.now ?? new Date();
  const hooks = input.hooks ?? {};
  const only = input.only;
  const wallClock = input.wallClock ?? (() => new Date());
  const report: DrainReport = { lines: [], unknown: [], failed: 0, refusal: null };
  let recorded = false;

  // A rewrite must never stop a send, so a hook that throws is ignored.
  try {
    hooks.beforePass?.(now);
  } catch {
    // The pass goes on without the rewrite.
  }

  const write = (entry: QueueEntry): void => {
    entry.updatedAt = now.toISOString();
    entry.platformMessageIds = partIds(entry.parts);
    writeStateFile(queueEntryFile(input.stateRoot, input.identity, entry.idempotencyKey), entry);
  };

  // A part that lands is written at once onto the file as it stands, so a platform's own failure report written meanwhile is kept.
  const recordParts = (entry: QueueEntry): void => {
    const onDisk = readQueueEntry(input.stateRoot, input.identity, entry.idempotencyKey);
    const target = onDisk.ok ? onDisk.value : entry;
    target.parts = entry.parts.map((part) => ({ ...part, platformMessageIds: [...part.platformMessageIds] }));
    write(target);
  };

  // The whole queue is listed, so a drain of one key still finds the first message of its run.
  const listed = listQueueEntries(input.stateRoot, input.identity);
  const entries = passEntries(listed, only);

  // A sending entry at the start belongs to a process that stopped mid-send, so it is never resent.
  for (const entry of entries) {
    if (entry.state !== 'sending') continue;
    // A live claim owner is still sending, so its entry is left for that drain.
    if (claimHeld(input.stateRoot, input.identity, entry.idempotencyKey, wallClock)) continue;
    // The claim is taken before the entry is read again, so an owner that finished between the list and here is never overwritten.
    if (!takeClaim(input.stateRoot, input.identity, entry.idempotencyKey, wallClock)) continue;
    try {
      const swept = readQueueEntry(input.stateRoot, input.identity, entry.idempotencyKey);
      if (!swept.ok || swept.value.state !== 'sending') {
        // The listed copy follows the file, so a chat this entry no longer holds is not left waiting behind it.
        if (swept.ok) Object.assign(entry, swept.value);
        continue;
      }
      const stopped = swept.value;
      advance(stopped, 'unknown');
      stopped.nextAttemptAt = null;
      // The part that was posting may have landed, so it is unknown too, and every part recorded as landed stays on record.
      for (const part of stopped.parts) if (part.state === 'sending') part.state = 'unknown';
      write(stopped);
      followUncertainUpload(input.stateRoot, input.identity, stopped, now);
      // The listed copy follows the file, so the chat this entry headed is no longer held behind it.
      Object.assign(entry, stopped);
      if (recordOutcome(input.stateRoot, input.identity, stopped)) recorded = true;
      report.unknown.push(stopped);
      report.lines.push({
        key: stopped.idempotencyKey,
        channel: stopped.channel,
        state: stopped.state,
        note: 'found sending at the start of a drain',
      });
    } finally {
      releaseClaim(input.stateRoot, input.identity, entry.idempotencyKey);
    }
  }

  const due = entries.filter((entry) => entry.state === 'queued' && isDue(entry, now));
  // Entries the hook held this pass, which never hold their chat.
  const waived = new Set<string>();
  // Channels a send of this pass could not reach. Another try would fail the same way, so their later entries wait.
  const unreachable = new Set<string>();

  for (const entry of due) {
    if (unreachable.has(entry.channel)) {
      report.lines.push({ key: entry.idempotencyKey, channel: entry.channel, state: 'queued', note: 'channel unreachable in this pass' });
      continue;
    }
    const transport = input.transports[entry.channel];
    if (transport === undefined) {
      report.lines.push({ key: entry.idempotencyKey, channel: entry.channel, state: 'queued', note: 'no transport' });
      continue;
    }

    // The listed copies carry every outcome of this pass, so a head delivered a moment ago lets the next entry go.
    const head = headBefore(entry, listed, waived);
    if (head !== null) {
      report.lines.push({ key: entry.idempotencyKey, channel: entry.channel, state: 'queued', note: `waits for ${head} in its chat` });
      continue;
    }

    if (!takeClaim(input.stateRoot, input.identity, entry.idempotencyKey, wallClock)) {
      report.lines.push({ key: entry.idempotencyKey, channel: entry.channel, state: 'queued', note: 'held by another drain' });
      continue;
    }

    try {
      // Another drain may have moved the entry between the list and the claim, so the file is read again before it goes sending.
      const claimed = readQueueEntry(input.stateRoot, input.identity, entry.idempotencyKey);
      if (!claimed.ok || claimed.value.state !== 'queued' || !isDue(claimed.value, now)) {
        // The listed copy follows the file, so a later entry of the chat sees where this one now stands.
        if (claimed.ok) Object.assign(entry, claimed.value);
        report.lines.push({
          key: entry.idempotencyKey,
          channel: entry.channel,
          state: claimed.ok ? claimed.value.state : 'queued',
          note: 'moved before the claim was taken',
        });
        continue;
      }
      // Another drain may have landed parts of this entry since the list, so the send starts from the file, never from the listed copy.
      Object.assign(entry, claimed.value);

      let choices: string[] | null = null;
      if (entry.itemId !== null && hooks.beforeSend !== undefined) {
        let held: ChannelResult<{ choices: string[] }>;
        try {
          held = hooks.beforeSend(entry);
        } catch (error: unknown) {
          held = { ok: false, reason: error instanceof Error ? error.message : String(error) };
        }
        if (!held.ok) {
          waived.add(entry.idempotencyKey);
          report.lines.push({ key: entry.idempotencyKey, channel: entry.channel, state: 'queued', note: `held: ${held.reason}` });
          continue;
        }
        choices = held.value.choices;
      }

      // The send starts at the first part that has not landed. A part recorded as landed is never posted again.
      const from = entry.parts.findIndex((part) => part.state !== 'delivered');
      const opening = from === -1 ? null : entry.parts[from];
      if (opening !== null && opening.state !== 'queued') {
        // A part that may already have gone out is never posted again, so the entry ends unknown without a send.
        advance(entry, 'sending');
        advance(entry, 'unknown');
        opening.state = 'unknown';
        entry.nextAttemptAt = null;
        entry.error = {
          kind: 'part-uncertain',
          message: `part ${from + 1} of ${entry.parts.length} may have landed, so it is not posted again`,
          unsupported: false,
          retryable: false,
          sentBeforeError: true,
        };
        write(entry);
        followUncertainUpload(input.stateRoot, input.identity, entry, now);
        if (recordOutcome(input.stateRoot, input.identity, entry)) recorded = true;
        report.unknown.push(entry);
        report.lines.push({ key: entry.idempotencyKey, channel: entry.channel, state: entry.state, note: entry.error.message });
        continue;
      }
      const edit = entry.editMessageId !== null;
      // A message whose parts an earlier send planned keeps the rung it planned, so a resumed send finishes in the form it started in.
      let form: PartForm = (from === -1 ? undefined : entry.parts[from].form) ?? ladderForm(entry, choices);
      // Buttons need the choices the hook hands over, so a prompt the hook gave none falls to its text rung.
      if (form === 'buttons' && choices === null) form = fallbackFormOf(entry) ?? 'plain';

      // Where every part of this send goes, by the rule a transport applies: a chat thread first, then the run's thread.
      const chatThread = edit ? null : entry.chatThreadId ?? null;
      const runThread = edit ? null : threadOf(entry, listed);
      const target: PartTarget = {
        conversationId: entry.conversationId,
        threadId: chatThread !== null && chatThread !== '' ? chatThread : runThread ?? null,
      };

      const before = entry.attempts;
      advance(entry, 'sending');
      entry.attempts = before + 1;
      if (from !== -1) {
        entry.parts[from].state = 'sending';
        // The form is on record before the post, so a drain that stops mid-send leaves a receipt that names the rung it was posting.
        entry.parts[from].form ??= form;
        entry.parts[from].postedIn = { ...target };
      }
      write(entry);

      const intentFor = (plan: SendPlan): ChannelOutboundIntent => ({
        kind: plan.kind,
        idempotencyKey: entry.idempotencyKey,
        conversationId: entry.conversationId,
        text: plan.text,
        itemId: plan.kind === 'buttons' ? entry.itemId : null,
        choices: plan.kind === 'buttons' ? choices : null,
        editMessageId: edit ? entry.editMessageId : null,
        editSuffix: edit ? entry.editSuffix : null,
        editForm: edit ? entry.editForm : null,
        threadId: runThread,
        chatThreadId: chatThread,
        // The two rich fields are written only when set, so a plain intent keeps the shape it always had.
        ...(plan.markdown ? { markdown: true } : {}),
        ...(plan.filePath !== null ? { filePath: plan.filePath } : {}),
      });

      // Once a part landed the cut is fixed, so a resumed send posts the stored parts from the first open one. Before that the transport cuts the text itself.
      const fixed = entry.parts.some((part) => part.state === 'delivered');
      let landedInSend = 0;
      // The first part this send posts, the index a receipt with no part reports is spread from.
      let sendFrom = from;
      /**
       * The cursor one send reports through. A fallback send is never fixed: the
       * transport cuts the fallback text, and its parts follow the parts already
       * on record, so nothing that landed is posted again.
       */
      const cursorFor = (partForm: PartForm, base: number | null): SendCursor => {
        const fromRecord = base === null && fixed;
        const offset = base ?? 0;
        return {
          parts: fromRecord ? entry.parts.map((part) => part.text) : null,
          fromPart: fromRecord ? from : 0,
          plan: (texts) => {
            if (fromRecord || texts.length === 0) return;
            entry.parts = [
              ...entry.parts.slice(0, offset),
              ...texts.map((text, at): QueuePart => (at === 0
                ? { text, state: 'sending', platformMessageIds: [], form: partForm, postedIn: { ...target } }
                : { text, state: 'queued', platformMessageIds: [], form: partForm })),
            ];
            // A fallback's parts are written before its first post, so a drain that stops there leaves a receipt naming the fallback, not the refused form.
            if (base !== null) recordParts(entry);
          },
          landed: (part, platformMessageId, landedForm) => {
            const landedPart = entry.parts[offset + part];
            if (landedPart === undefined) return;
            landedPart.state = 'delivered';
            landedPart.platformMessageIds = [platformMessageId];
            landedPart.form = landedForm ?? partForm;
            landedInSend += 1;
            // Only the part a send starts at can carry an uncertain try, so once it lands the entry carries none.
            delete entry.mayHaveLanded;
            const next = entry.parts[offset + part + 1];
            // The last part's receipt is written with the outcome a moment later, so a one-part message costs no extra write.
            if (next === undefined) return;
            // The next part is marked posting in the same write, so a drain that stops before its outcome never posts it again.
            next.state = 'sending';
            next.postedIn = { ...target };
            recordParts(entry);
          },
        };
      };

      const runSend = async (intent: ChannelOutboundIntent, cursor: SendCursor): Promise<ChannelSendResult> => {
        // A long message keeps its claim fresh while it sends, so no other drain reads it as stopped.
        const keepAlive = setInterval(() => {
          try {
            refreshClaim(input.stateRoot, input.identity, entry.idempotencyKey, wallClock);
          } catch {
            // A refresh that fails leaves the stamp it had, which the age limit still covers for a send of normal length.
          }
        }, CLAIM_REFRESH_MS);
        keepAlive.unref();
        try {
          return await transport.send(intent, cursor);
        } catch (error: unknown) {
          // A send that threw may already have reached the platform.
          return {
            ok: false,
            error: {
              kind: 'send-threw',
              message: error instanceof Error ? error.message : String(error),
              unsupported: false,
              retryable: false,
              sentBeforeError: true,
            },
          };
        } finally {
          clearInterval(keepAlive);
        }
      };

      // Every part already landed, so there is nothing left to post.
      let result: ChannelSendResult = from === -1
        ? { ok: true, receipt: { platformMessageIds: [], primaryPlatformMessageId: '' } }
        : await runSend(intentFor(planFor(entry, form)), cursorFor(form, null));

      // A rich form the platform refused outright goes out once more as its fallback in the same pass, so a message is never lost to its form.
      // Only a message none of whose parts landed falls back: once one landed, the fallback would show the chat that content twice, so the refusal stands and the landed parts stay on record.
      const lower = fallbackFormOf(entry);
      const noneLanded = !entry.parts.some((part) => part.state === 'delivered');
      if (!result.ok && lower !== null && lower !== form && noneLanded && RICH_FORMS.includes(form) && refusedOutright(result.error)) {
        sendFrom = 0;
        landedInSend = 0;
        form = lower;
        const plan = planFor(entry, form);
        // The fallback is on record as posting before it posts, so a drain that stops here leaves a receipt that names the fallback, never the refused form.
        entry.parts = [{ text: plan.text, state: 'sending', platformMessageIds: [], form, postedIn: { ...target } }];
        recordParts(entry);
        result = await runSend(intentFor(plan), cursorFor(form, 0));
      }

      // A platform can report one chunk failed while a later chunk is still posting, so the entry on disk is read again before the send's own result is written.
      const settled = readQueueEntry(input.stateRoot, input.identity, entry.idempotencyKey);
      const onDisk = settled.ok ? settled.value : null;
      if (onDisk !== null && onDisk.state === 'failed' && onDisk.error?.kind === 'platform-failed') {
        // The platform's own report is the outcome, so the send's result never overwrites it, while the parts that landed stay on record.
        // The part the send stopped at is closed as the normal outcome would close it, so no part reads as still posting.
        if (result.ok) {
          if (landedInSend === 0 && from !== -1) receiptToParts(entry.parts.slice(sendFrom), result.receipt.platformMessageIds, form);
          for (const part of entry.parts) part.state = 'delivered';
        } else {
          const open = entry.parts.find((part) => part.state === 'sending');
          if (open !== undefined) open.state = result.error.sentBeforeError ? 'unknown' : 'queued';
        }
        onDisk.parts = entry.parts;
        // A report that came before its part's receipt names the part now that the receipt is written.
        resolveFailedPart(onDisk);
        write(onDisk);
        Object.assign(entry, onDisk);
        report.lines.push({ key: onDisk.idempotencyKey, channel: onDisk.channel, state: 'failed', note: onDisk.error?.message ?? null });
        report.failed += 1;
        continue;
      }

      // The part the send stopped at, the first that has not landed.
      const stoppedAt = entry.parts.find((part) => part.state !== 'delivered');
      if (result.ok) {
        advance(entry, 'delivered');
        entry.error = null;
        entry.nextAttemptAt = null;
        delete entry.mayHaveLanded;
        // The ids are kept so a later message of the run threads under them and an answer can rewrite the prompt in place.
        if (landedInSend === 0 && from !== -1) receiptToParts(entry.parts.slice(sendFrom), result.receipt.platformMessageIds, form);
        for (const part of entry.parts) part.state = 'delivered';
      } else {
        const error = result.error;
        // A part that may have landed on a transport that repeats it under the same provider key is tried again, and the entry keeps that it may have landed.
        const repeatable = error.sentBeforeError && error.idempotentRetry === true;
        if (repeatable) entry.mayHaveLanded = true;
        // The stored error is the five fields alone, so a provider wait is read and never written.
        entry.error = {
          kind: error.kind,
          message: error.message,
          unsupported: error.unsupported,
          retryable: error.retryable,
          sentBeforeError: error.sentBeforeError,
        };
        // A part that may have landed is unknown, unless the transport repeats it safely. Every other failure left the part unposted, so it waits for the next send.
        if (stoppedAt !== undefined) stoppedAt.state = error.sentBeforeError && !repeatable ? 'unknown' : 'queued';
        const wait = (error as SendErrorWithWait).retryAfterMs;
        const retryAfterMs = typeof wait === 'number' && Number.isFinite(wait) && wait >= 0 ? wait : 0;
        // A wait past the ceiling is never honoured, so the send ends a dead letter the operator sees rather than parking this entry, and the chat behind it, for as long as the provider asked.
        const tooLong = error.retryable && retryAfterMs > RETRY_AFTER_CEILING_MS;
        if (error.sentBeforeError && !repeatable) {
          // The part that failed may have landed, so a retry could post it twice. The parts before it stay on record as landed.
          advance(entry, 'unknown');
          entry.nextAttemptAt = null;
          report.unknown.push(entry);
        } else if (DRAIN_REFUSALS.includes(error.kind)) {
          // The transport is unreachable, so its channel sends no more in this pass and the next pass tries again.
          advance(entry, 'queued');
          entry.attempts = before;
          entry.nextAttemptAt = now.toISOString();
          // The caller prints one refusal, so the first one stays when a second channel is down too.
          report.refusal ??= { reason: error.kind, detail: error.message };
          unreachable.add(entry.channel);
          write(entry);
          report.lines.push({ key: entry.idempotencyKey, channel: entry.channel, state: entry.state, note: error.message });
          continue;
        } else if ((error.retryable || repeatable) && entry.attempts < MAX_ATTEMPTS && !tooLong) {
          advance(entry, 'queued');
          entry.nextAttemptAt = new Date(now.getTime() + Math.max(BACKOFF_MS[entry.attempts], retryAfterMs)).toISOString();
        } else if (entry.mayHaveLanded === true) {
          // An earlier try of this part may have landed, so neither running out of attempts nor a later refusal can say it did not go out.
          if (stoppedAt !== undefined) stoppedAt.state = 'unknown';
          // The stored error says so too, so no reader that keys on it takes the entry for one that is safe to send again.
          entry.error = { ...entry.error, message: `${entry.error.message}; an earlier try may have landed`, retryable: false, sentBeforeError: true };
          advance(entry, 'unknown');
          entry.nextAttemptAt = null;
          report.unknown.push(entry);
        } else {
          // The stored error names the asked wait in whole seconds and keeps no raw value, so nothing the provider sent is written down.
          if (tooLong) {
            entry.error = {
              kind: RETRY_AFTER_TOO_LONG_KIND,
              message: `${error.kind}: ${error.message} (the provider asked to wait ${Math.ceil(retryAfterMs / 1000)} s, above the ${Math.round(RETRY_AFTER_CEILING_MS / 1000)} s ceiling)`,
              unsupported: false,
              retryable: false,
              sentBeforeError: false,
            };
          }
          advance(entry, 'failed');
          entry.nextAttemptAt = null;
          report.failed += 1;
          if (entry.itemId !== null) {
            try {
              hooks.afterFailed?.(entry);
            } catch {
              // The entry is already failed, so a hook that throws must not stop the pass.
            }
          }
        }
      }

      write(entry);
      // An upload that may have landed is never sent again, so its link follows as a message of its own that says the file may already be there.
      followUncertainUpload(input.stateRoot, input.identity, entry, now);
      if (entry.state === 'delivered' || entry.state === 'failed' || entry.state === 'unknown') {
        if (recordOutcome(input.stateRoot, input.identity, entry)) recorded = true;
      }
      report.lines.push({
        key: entry.idempotencyKey,
        channel: entry.channel,
        state: entry.state,
        note: entry.error?.message ?? null,
      });
    } finally {
      releaseClaim(input.stateRoot, input.identity, entry.idempotencyKey);
    }
  }

  // One stamp per pass, so a status index sees the queue transitions.
  if (recorded) writeGenerationStamp(input.stateRoot, input.identity);
  return report;
}

// ───────────────────────────────────────────────────────────────────
// 6. SENT RECORDS AND A LATE PLATFORM FAILURE
// ───────────────────────────────────────────────────────────────────

/** One delivered send, kept so a platform message id names its queue key later. */
export interface SentRecord {
  schemaVersion: 1;
  channel: ChannelName;
  platformMessageId: string;
  idempotencyKey: string;
  sentAt: string;
}

/**
 * The sent record file of one platform message. The provider id is hashed, so
 * no provider id reaches a path.
 */
export function sentRecordFile(stateRoot: string, identity: string, channel: ChannelName, platformMessageId: string): string {
  return join(channelFolder(stateRoot, identity), 'sent', channel, `${createHash('sha256').update(platformMessageId).digest('hex')}.json`);
}

/**
 * Record that one platform message id belongs to one queue key.
 *
 * The same message id always names the same key, so an existing file is
 * overwritten rather than refused.
 */
export function writeSentRecord(input: {
  stateRoot: string;
  identity: string;
  channel: ChannelName;
  platformMessageId: string;
  key: string;
  now?: Date;
}): void {
  ensureChannelState(input.stateRoot, input.identity);
  const record: SentRecord = {
    schemaVersion: 1,
    channel: input.channel,
    platformMessageId: input.platformMessageId,
    idempotencyKey: input.key,
    sentAt: (input.now ?? new Date()).toISOString(),
  };
  writeStateFile(sentRecordFile(input.stateRoot, input.identity, input.channel, input.platformMessageId), record);
}

/** Name the part a failure report refused, once that part's receipt is on the entry. */
function resolveFailedPart(entry: QueueEntry): void {
  if (entry.failedMessageId === undefined || entry.failedPart !== undefined) return;
  const part = entry.parts.findIndex((candidate) => candidate.platformMessageIds.includes(entry.failedMessageId as string));
  if (part === -1) return;
  entry.failedPart = part;
  if (entry.error !== null && entry.parts.length > 1 && !entry.error.message.startsWith('part ')) {
    entry.error = { ...entry.error, message: `part ${part + 1} of ${entry.parts.length}: ${entry.error.message}` };
  }
}

/**
 * Move a delivered, sending or unknown entry to failed on the platform's own later report.
 *
 * A platform may accept a send and report it failed afterwards, so this is the
 * one move out of delivered. A sending entry moves too, because a platform can
 * report one chunk failed while a later chunk is still posting, and so does an
 * unknown one, because a report on a part that landed settles that the message
 * did not arrive whole. The part the id belongs to is recorded, so the operator
 * sees which one the platform refused. A second report for the same id moves
 * nothing, because the entry is already failed.
 *
 * @returns The key the message id named, whether the entry moved, the item the
 *   entry answered and the conversation the entry was sent to.
 */
export function failDeliveredEntry(input: {
  stateRoot: string;
  identity: string;
  channel: ChannelName;
  platformMessageId: string;
  detail: string;
  now?: Date;
}): ChannelResult<{ key: string | null; moved: boolean; itemId: string | null; conversationId: string | null }> {
  const now = input.now ?? new Date();
  const nothing: ChannelResult<{ key: string | null; moved: boolean; itemId: string | null; conversationId: string | null }> = {
    ok: true,
    value: { key: null, moved: false, itemId: null, conversationId: null },
  };

  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(sentRecordFile(input.stateRoot, input.identity, input.channel, input.platformMessageId), 'utf8'));
  } catch {
    return nothing;
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return nothing;
  const fields = parsed as Record<string, unknown>;
  if (typeof fields.idempotencyKey !== 'string' || fields.channel !== input.channel) return nothing;

  const key = fields.idempotencyKey;
  const read = readQueueEntry(input.stateRoot, input.identity, key);
  if (!read.ok) return read;
  const entry = read.value;
  if (entry.channel !== input.channel || (entry.state !== 'delivered' && entry.state !== 'sending' && entry.state !== 'unknown')) {
    return { ok: true, value: { key, moved: false, itemId: entry.itemId, conversationId: entry.conversationId } };
  }

  // The transport writes the sent record before it reports the part landed, so the id may name a part the entry has not recorded yet.
  const part = entry.parts.findIndex((candidate) => candidate.platformMessageIds.includes(input.platformMessageId));
  if (part !== -1) entry.failedPart = part;
  entry.failedMessageId = input.platformMessageId;
  const where = part !== -1 && entry.parts.length > 1 ? `part ${part + 1} of ${entry.parts.length}: ` : '';

  // Only the platform's own later report can say a message never arrived, so this moves an entry out of a state no send leaves.
  entry.state = 'failed';
  entry.nextAttemptAt = null;
  entry.error = {
    kind: 'platform-failed',
    message: `${where}${input.detail}`,
    unsupported: false,
    retryable: false,
    sentBeforeError: false,
  };
  entry.updatedAt = now.toISOString();
  writeStateFile(queueEntryFile(input.stateRoot, input.identity, key), entry);

  if (recordOutcome(input.stateRoot, input.identity, entry)) writeGenerationStamp(input.stateRoot, input.identity, now);

  return { ok: true, value: { key, moved: true, itemId: entry.itemId, conversationId: entry.conversationId } };
}

// ───────────────────────────────────────────────────────────────────
// 7. RETENTION
// ───────────────────────────────────────────────────────────────────

/** How long an entry in a final state is kept after its last move, so a recent outcome can still be read. */
export const TERMINAL_RETENTION_MS = 14 * 24 * 3_600_000;

/** The states an entry never leaves on its own, the only ones retention may delete. */
const FINAL_STATES: readonly QueueState[] = ['delivered', 'failed', 'unknown'];

/** What one sweep deleted. */
export interface SweepReport {
  entries: number;
  seen: number;
}

/**
 * Whether an entry's prompt may still be answered. A typed reply and the
 * in-place rewrite both find a prompt through its delivered entry, and an
 * item can stay open longer than the retention, so its entry stays until the
 * item is answered or expired. An item that cannot be read is kept too.
 */
function promptStillOpen(stateRoot: string, identity: string, entry: QueueEntry, now: Date): boolean {
  if (entry.itemId === null) return false;
  const item = readNeedsYouItem(stateRoot, identity, entry.itemId);
  if (!item.ok) return item.reason !== 'item-missing';
  return needsYouState(item.value, now) === 'open';
}

/**
 * Delete one channel's queue entries that reached a final state more than the
 * retention ago. An entry still queued or sending is never touched, whatever
 * its age, an entry whose prompt is still open is kept until it closes, a dead
 * letter is kept until the operator dismisses or resends it, and an entry
 * another channel owns waits for that channel's sweep.
 *
 * @returns How many entries were deleted.
 */
export function pruneTerminalEntries(stateRoot: string, identity: string, channel: ChannelName, now: Date = new Date()): number {
  const cutoff = now.getTime() - TERMINAL_RETENTION_MS;
  let deleted = 0;
  for (const entry of listQueueEntries(stateRoot, identity)) {
    if (entry.channel !== channel || !FINAL_STATES.includes(entry.state)) continue;
    // A send that may not have landed stays until the operator closes it, so no sweep hides it from the dead-letter view.
    if (isDeadLetter(entry)) continue;
    const moved = Date.parse(entry.updatedAt);
    if (!Number.isFinite(moved) || moved >= cutoff) continue;
    if (promptStillOpen(stateRoot, identity, entry, now)) continue;
    rmSync(queueEntryFile(stateRoot, identity, entry.idempotencyKey), { force: true });
    deleted += 1;
  }
  return deleted;
}

/**
 * The retention sweep one listener tick runs for its own channel: final queue
 * entries past the retention and seen records past the channel's redelivery
 * window plus the margin.
 */
export function sweepChannelState(input: { stateRoot: string; identity: string; channel: ChannelName; now?: Date }): SweepReport {
  const now = input.now ?? new Date();
  return {
    entries: pruneTerminalEntries(input.stateRoot, input.identity, input.channel, now),
    seen: pruneSeenRecords(input.stateRoot, input.identity, input.channel, now),
  };
}

/** The least time between two identity retention sweeps of one listener, so a 60 s tick does the work at most every few minutes. */
export const RETENTION_SWEEP_INTERVAL_MS = 5 * 60_000;

/** What one identity retention sweep removed. */
export interface RetentionSweepReport {
  /** Job logs cut down to their newest bytes. */
  agentLogsTrimmed: string[];
  /** Conversation ids removed for being older than the repository's conversation age. */
  conversationsDeleted: string[];
}

/**
 * The identity retention a running listener applies on its tick: each job log
 * over the cap is trimmed, and conversations past `channels.conversationDays`
 * in the checkout's config are removed. The status rebuild applies the same
 * two bounds; this runs them in normal use, where nobody rebuilds. It runs at
 * most once per interval, and a pass with nothing over a bound only lists
 * two folders. A config that does not read prunes no conversation, because
 * it may have set a longer age.
 *
 * @returns The sweep the tick calls, which answers null while the interval has not passed.
 */
export function createRetentionSweeper(intervalMs: number = RETENTION_SWEEP_INTERVAL_MS): {
  run(input: { stateRoot: string; identity: string; checkoutRoot: string; now?: Date }): RetentionSweepReport | null;
} {
  let lastAt: number | null = null;
  return {
    run(input) {
      const now = input.now ?? new Date();
      if (lastAt !== null && now.getTime() - lastAt < intervalMs) return null;
      lastAt = now.getTime();
      const report: RetentionSweepReport = { agentLogsTrimmed: trimAgentLogs(input.stateRoot, input.identity), conversationsDeleted: [] };
      const config = readRepoConfig(input.checkoutRoot);
      const days = config.ok ? config.value.channels.conversationDays : 0;
      if (days > 0) {
        const pruned = pruneConversationsReport(input.stateRoot, input.identity, null, days, now);
        if (pruned.ok) report.conversationsDeleted = pruned.value.removed;
      }
      return report;
    },
  };
}

// ───────────────────────────────────────────────────────────────────
// 8. DEAD LETTERS AND RECONCILE
// ───────────────────────────────────────────────────────────────────

/** The error kind a queued prompt ends with when its item was answered before it went out. Such an entry was cancelled on purpose, so it is no dead letter. */
export const ITEM_ANSWERED_KIND = 'item-answered';

/** The error kind of an entry the provider said it holds no trace of. */
export const RECONCILE_NOT_SENT_KIND = 'reconcile-not-sent';

/** The error kind of an entry whose uncertain part the provider holds, while the parts after it were never posted. */
export const RECONCILE_INCOMPLETE_KIND = 'reconcile-incomplete';

/** The error kind of a retryable send whose provider asked for a wait past the ceiling, so it ended a dead letter instead of waiting. */
export const RETRY_AFTER_TOO_LONG_KIND = 'retry-after-too-long';

/**
 * Whether one entry is a send that may not have arrived and waits for the
 * operator: unknown or failed, not yet dismissed or resent, and not a prompt
 * the approval index cancelled because its item was answered first.
 */
export function isDeadLetter(entry: QueueEntry): boolean {
  if (entry.state !== 'unknown' && entry.state !== 'failed') return false;
  if (entry.dismissedAt !== undefined) return false;
  return entry.error?.kind !== ITEM_ANSWERED_KIND;
}

/** One dead letter as the operator's view shows it. */
export interface DeadLetter {
  key: string;
  channel: ChannelName;
  conversationId: string;
  chatThreadId: string | null;
  state: QueueState;
  enqueuedAt: string;
  updatedAt: string;
  /** Time since the entry last moved, in whole seconds. */
  ageSeconds: number;
  partCount: number;
  /** The one-based parts on record as landed. A part the platform reported failed is not among them. */
  landedParts: number[];
  runId: string | null;
  itemId: string | null;
  error: ChannelSendError | null;
  /** True when a try that may have landed was made, read from the entry and never from its stored error. */
  mayHaveLanded: boolean;
}

/** The one-based parts of an entry on record as landed, leaving out a part the platform reported failed. */
function landedPartsOf(entry: QueueEntry): number[] {
  const landed: number[] = [];
  entry.parts.forEach((part, at) => {
    const refused = entry.failedPart === at || (entry.failedMessageId !== undefined && part.platformMessageIds.includes(entry.failedMessageId));
    if (part.state === 'delivered' && !refused) landed.push(at + 1);
  });
  return landed;
}

/** Every dead letter of one identity, oldest first, so the operator sees each send that may not have arrived in one list. */
export function listDeadLetters(stateRoot: string, identity: string, now: Date = new Date()): DeadLetter[] {
  return listQueueEntries(stateRoot, identity).filter(isDeadLetter).map((entry) => {
    const moved = Date.parse(entry.updatedAt);
    return {
      key: entry.idempotencyKey,
      channel: entry.channel,
      conversationId: entry.conversationId,
      chatThreadId: entry.chatThreadId ?? null,
      state: entry.state,
      enqueuedAt: entry.enqueuedAt,
      updatedAt: entry.updatedAt,
      ageSeconds: Number.isFinite(moved) ? Math.max(0, Math.floor((now.getTime() - moved) / 1000)) : 0,
      partCount: entry.parts.length,
      landedParts: landedPartsOf(entry),
      runId: entry.runId,
      itemId: entry.itemId,
      error: entry.error,
      mayHaveLanded: entry.mayHaveLanded === true,
    };
  });
}

/** What an operator action on one dead letter asks for. */
export interface DeadLetterInput {
  stateRoot: string;
  identity: string;
  key: string;
  now?: Date;
  /** The wall clock the claim is stamped and aged by. Defaults to the system clock. */
  wallClock?: () => Date;
  /**
   * The operator saw that the entry may have landed and confirmed the resend
   * anyway. A resend of an entry carrying mayHaveLanded is refused without it,
   * so no caller sends such a message again on the strength of its error.
   */
  confirmedMayHaveLanded?: boolean;
}

/**
 * Hold one dead letter under its drain claim while `act` runs, so a reconcile
 * on a listener's tick and the operator never write it at once.
 */
function withDeadLetter<T>(input: DeadLetterInput, act: (entry: QueueEntry) => ChannelResult<T>): ChannelResult<T> {
  const clock = input.wallClock ?? (() => new Date());
  const first = readQueueEntry(input.stateRoot, input.identity, input.key);
  if (!first.ok) return first;
  if (!takeClaim(input.stateRoot, input.identity, input.key, clock)) {
    return { ok: false, reason: 'queue-entry-busy', detail: input.key };
  }
  try {
    // The entry is read again under the claim, so a move made between the first read and the claim is seen.
    const read = readQueueEntry(input.stateRoot, input.identity, input.key);
    if (!read.ok) return read;
    if (!isDeadLetter(read.value)) {
      const why = read.value.dismissedAt !== undefined ? 'dismissed' : read.value.state;
      return { ok: false, reason: 'queue-not-dead-letter', detail: `${input.key} is ${why}` };
    }
    return act(read.value);
  } finally {
    releaseClaim(input.stateRoot, input.identity, input.key);
  }
}

/** Close one dead letter, so it leaves the view. The entry stays on disk until the retention sweep, counted from now. */
export function dismissDeadLetter(input: DeadLetterInput): ChannelResult<QueueEntry> {
  return withDeadLetter(input, (entry) => {
    const stamp = (input.now ?? new Date()).toISOString();
    const closed = closeOnDisk(input, entry, (fresh) => {
      fresh.dismissedAt = stamp;
      fresh.updatedAt = stamp;
    });
    return { ok: true, value: closed };
  });
}

/**
 * Write the operator's close onto the entry as it stands on disk now, not the
 * copy read earlier, so a platform failure report written meanwhile, which
 * takes no claim, is kept. The entry is read again just before the write.
 */
function closeOnDisk(input: DeadLetterInput, read: QueueEntry, close: (fresh: QueueEntry) => void): QueueEntry {
  const again = readQueueEntry(input.stateRoot, input.identity, read.idempotencyKey);
  const fresh = again.ok ? again.value : read;
  close(fresh);
  writeStateFile(queueEntryFile(input.stateRoot, input.identity, fresh.idempotencyKey), fresh);
  return fresh;
}

/** What one bulk dismiss closed. */
export interface BulkDismissReport {
  dismissed: string[];
  /** Keys a drain or a reconcile held at that moment, left open. */
  busy: string[];
}

/**
 * Close every dead letter that last moved more than `olderThanMs` ago, so a
 * pile left by a removed chat or a revoked credential is closed in one act.
 * Only the operator calls it, after a typed yes. An entry held by a drain or
 * a reconcile is left open and named.
 */
export function dismissDeadLettersOlderThan(input: {
  stateRoot: string;
  identity: string;
  olderThanMs: number;
  channel?: ChannelName;
  /** Close only these keys, the ones the operator was shown, so an entry that crossed the age while the prompt waited stays open. */
  keys?: readonly string[];
  now?: Date;
  wallClock?: () => Date;
}): BulkDismissReport {
  const now = input.now ?? new Date();
  const report: BulkDismissReport = { dismissed: [], busy: [] };
  for (const dead of listDeadLetters(input.stateRoot, input.identity, now)) {
    if (input.channel !== undefined && dead.channel !== input.channel) continue;
    if (dead.ageSeconds * 1000 < input.olderThanMs) continue;
    if (input.keys !== undefined && !input.keys.includes(dead.key)) continue;
    const closed = dismissDeadLetter({ stateRoot: input.stateRoot, identity: input.identity, key: dead.key, now, ...(input.wallClock !== undefined ? { wallClock: input.wallClock } : {}) });
    if (closed.ok) report.dismissed.push(dead.key);
    else if (closed.reason === 'queue-entry-busy') report.busy.push(dead.key);
  }
  return report;
}

/**
 * The key of the entry a resend of one entry makes. It is derived from the old
 * key, so it is never the old key, and a resend cut short and run again finds
 * the entry the first run made instead of queuing the message twice.
 */
export function resendKey(key: string): string {
  return `resend-${createHash('sha256').update(key).digest('hex').slice(0, 32)}`;
}

/**
 * Queue one dead letter again under a new key, and close the old one.
 *
 * This is only ever an operator's action: a part that may have landed is
 * never posted again on its own. The new entry carries the whole message, so a
 * part that landed arrives twice; the caller shows the landed parts before it
 * asks. A prompt whose item is no longer open is refused, because its answer
 * could resolve nothing.
 *
 * @returns The new entry and the old one, now closed.
 */
export function resendDeadLetter(input: DeadLetterInput): ChannelResult<{ entry: QueueEntry; previous: QueueEntry }> {
  return withDeadLetter(input, (old) => {
    const now = input.now ?? new Date();
    if (old.mayHaveLanded === true && input.confirmedMayHaveLanded !== true) {
      return { ok: false, reason: 'queue-may-have-landed', detail: `${input.key} may have landed, and its resend was not confirmed with that shown` };
    }
    if (old.itemId !== null) {
      const item = readNeedsYouItem(input.stateRoot, input.identity, old.itemId);
      if (!item.ok || needsYouState(item.value, now) !== 'open') {
        return { ok: false, reason: 'queue-item-closed', detail: `${input.key} asks item ${old.itemId}, which is no longer open` };
      }
    }
    const made = enqueueChannel({
      stateRoot: input.stateRoot,
      identity: input.identity,
      key: resendKey(old.idempotencyKey),
      channel: old.channel,
      conversationId: old.conversationId,
      // A file part is resent as its fallback, the text naming its link, and never as a second upload: the first may have landed, and its caption alone would lose the file.
      text: old.rich?.kind === 'file' ? old.rich.fallback : old.text,
      itemId: old.itemId,
      runId: old.runId,
      threadRunId: old.threadRunId,
      chatThreadId: old.chatThreadId ?? null,
      editMessageId: old.editMessageId,
      editSuffix: old.editSuffix,
      editForm: old.editForm,
      now,
    });
    if (!made.ok) return made;
    const stamp = now.toISOString();
    const previous = closeOnDisk(input, old, (fresh) => {
      fresh.dismissedAt = stamp;
      fresh.resentAs = made.value.entry.idempotencyKey;
      fresh.updatedAt = stamp;
    });
    return { ok: true, value: { entry: made.value.entry, previous } };
  });
}

/** How long an unknown entry stands still before its provider is asked, so a slow post has landed by then if it ever will. */
export const RECONCILE_SETTLE_MS = 2 * 60_000;

/** How long after its last move an unknown entry is still asked about. Past this it waits for the operator alone. */
export const RECONCILE_WINDOW_MS = 24 * 3_600_000;

/** The least time between two reconcile passes of one listener, so a 60 s tick asks a provider at most every few minutes. */
export const RECONCILE_INTERVAL_MS = 5 * 60_000;

/**
 * How far before an entry was queued a lookup still searches, the clock skew
 * allowed between this host and the provider. A host clock further ahead than
 * this would start the search after the post, so a provider must never read
 * an empty search as proof that nothing was sent.
 */
export const RECONCILE_SKEW_MS = 10 * 60_000;

/** How long one reconcile pass may spend before it asks about no further entry, so a slow provider never holds a listener for long. */
export const RECONCILE_BUDGET_MS = 60_000;

/** What one reconcile pass asks for. */
export interface ReconcileInput {
  stateRoot: string;
  identity: string;
  /** The channel whose unknown entries this pass asks about, the listener's own. */
  channel: ChannelName;
  transport: Pick<ChannelAdapter, 'reconcile'>;
  hooks?: Pick<DrainHooks, 'afterFailed'>;
  now?: Date;
  wallClock?: () => Date;
  /** How long the pass may spend on the wall clock before it starts no further lookup. Defaults to RECONCILE_BUDGET_MS. */
  budgetMs?: number;
}

/** One entry's outcome in a reconcile pass. */
export interface ReconcileLine {
  key: string;
  state: QueueState;
  note: string;
}

/**
 * Move one unknown entry to the state a definite answer gives it. This is the
 * one move out of unknown besides a platform's failure report: the provider
 * itself said whether the uncertain part landed.
 */
function settleUnknown(entry: QueueEntry, part: number, answer: { kind: 'sent'; platformMessageId: string } | { kind: 'not-sent' }): string {
  const count = entry.parts.length;
  const open = entry.parts[part];
  entry.nextAttemptAt = null;
  if (answer.kind === 'not-sent') {
    open.state = 'queued';
    entry.state = 'failed';
    entry.error = {
      kind: RECONCILE_NOT_SENT_KIND,
      message: `the provider holds no part ${part + 1} of ${count}, so it never arrived; resend it with bots channel resend ${entry.idempotencyKey}`,
      unsupported: false,
      retryable: false,
      sentBeforeError: false,
    };
    return entry.error.message;
  }
  open.state = 'delivered';
  open.platformMessageIds = [answer.platformMessageId];
  if (entry.parts.every((candidate) => candidate.state === 'delivered')) {
    entry.state = 'delivered';
    entry.error = null;
    return `the provider holds part ${part + 1} of ${count}, so the message arrived`;
  }
  // The parts after the uncertain one were never posted, so the message did not arrive whole and the operator decides on the rest.
  entry.state = 'failed';
  entry.error = {
    kind: RECONCILE_INCOMPLETE_KIND,
    message: `the provider holds part ${part + 1} of ${count}, but parts ${part + 2} to ${count} were never sent`,
    unsupported: false,
    retryable: false,
    sentBeforeError: false,
  };
  return entry.error.message;
}

/**
 * Ask a transport's provider about each unknown entry of its channel, and move
 * each one the provider answers definitely.
 *
 * An entry is asked about only once it stood still for the settle time and
 * while it is inside the window, and never once the operator closed it. Its
 * uncertain part is the one asked about. An answer of `sent` records the part
 * as landed, and the entry is delivered when no part is left; an answer of
 * `not-sent` fails the entry. An unresolved answer, a lookup that throws and a
 * transport with no lookup leave the entry as it was. Nothing is ever posted
 * here: a resend stays the operator's action.
 */
export async function reconcileUnknown(input: ReconcileInput): Promise<ReconcileLine[]> {
  const lookup = input.transport.reconcile;
  if (lookup === undefined) return [];
  const now = input.now ?? new Date();
  const clock = input.wallClock ?? (() => new Date());
  const lines: ReconcileLine[] = [];
  let recorded = false;
  const startedAt = clock().getTime();
  const budgetMs = input.budgetMs ?? RECONCILE_BUDGET_MS;

  const listed = listQueueEntries(input.stateRoot, input.identity);
  for (const listedEntry of listed) {
    // The pass starts no lookup once its budget is spent; the next pass picks up where this one stopped.
    if (clock().getTime() - startedAt > budgetMs) break;
    if (listedEntry.channel !== input.channel || listedEntry.state !== 'unknown' || listedEntry.dismissedAt !== undefined) continue;
    // An edit rewrites a message already on record, so it posts nothing a lookup could find.
    if (listedEntry.editMessageId !== null) continue;
    const moved = Date.parse(listedEntry.updatedAt);
    if (!Number.isFinite(moved) || now.getTime() - moved < RECONCILE_SETTLE_MS || now.getTime() - moved > RECONCILE_WINDOW_MS) continue;
    const key = listedEntry.idempotencyKey;
    if (!takeClaim(input.stateRoot, input.identity, key, clock)) continue;
    try {
      const read = readQueueEntry(input.stateRoot, input.identity, key);
      if (!read.ok || read.value.state !== 'unknown' || read.value.dismissedAt !== undefined) continue;
      const entry = read.value;
      const part = entry.parts.findIndex((candidate) => candidate.state === 'unknown');
      if (part === -1) continue;
      // Only the place the send aimed the part is searched. A part with no recorded target is never looked for somewhere worked out again.
      const target = entry.parts[part].postedIn;
      if (target === undefined) {
        lines.push({ key, state: 'unknown', note: 'unresolved: the part has no recorded target' });
        continue;
      }
      const queuedAt = Date.parse(entry.enqueuedAt);
      let answer: Awaited<ReturnType<NonNullable<ChannelAdapter['reconcile']>>>;
      try {
        answer = await lookup({
          idempotencyKey: key,
          part,
          conversationId: target.conversationId,
          threadId: target.threadId,
          notBefore: new Date((Number.isFinite(queuedAt) ? queuedAt : moved) - RECONCILE_SKEW_MS),
        });
      } catch (error: unknown) {
        answer = { kind: 'unresolved', detail: error instanceof Error ? error.message : String(error) };
      }
      if (answer.kind === 'unresolved') {
        lines.push({ key, state: 'unknown', note: `unresolved: ${answer.detail}` });
        continue;
      }
      // The lookup took time and a platform failure report takes no claim, so the entry is read again and settled only if it did not move.
      const again = readQueueEntry(input.stateRoot, input.identity, key);
      if (!again.ok || again.value.state !== 'unknown' || again.value.updatedAt !== entry.updatedAt || again.value.dismissedAt !== undefined) {
        lines.push({ key, state: again.ok ? again.value.state : 'unknown', note: 'unresolved: the entry moved during the lookup' });
        continue;
      }
      // An entry whose earlier try may have landed under a provider key the lookup does not search is never settled as not sent.
      if (answer.kind === 'not-sent' && entry.mayHaveLanded === true) {
        lines.push({ key, state: 'unknown', note: 'unresolved: an earlier try may have landed, so a lookup that finds nothing does not settle it' });
        continue;
      }
      const note = settleUnknown(entry, part, answer);
      if (entry.state === 'delivered') delete entry.mayHaveLanded;
      entry.updatedAt = now.toISOString();
      entry.platformMessageIds = partIds(entry.parts);
      writeStateFile(queueEntryFile(input.stateRoot, input.identity, key), entry);
      if (recordOutcome(input.stateRoot, input.identity, entry)) recorded = true;
      if (entry.state === 'failed' && entry.itemId !== null) {
        try {
          input.hooks?.afterFailed?.(entry);
        } catch {
          // The entry is already failed, so a hook that throws must not stop the pass.
        }
      }
      lines.push({ key, state: entry.state, note });
    } finally {
      releaseClaim(input.stateRoot, input.identity, key);
    }
  }

  if (recorded) writeGenerationStamp(input.stateRoot, input.identity, now);
  return lines;
}

/**
 * The reconcile a running listener applies on its tick, at most once per
 * interval, so an unknown entry is asked about every few minutes and not on
 * every tick.
 *
 * @returns The pass the tick calls, which answers null while the interval has not passed.
 */
export function createReconciler(intervalMs: number = RECONCILE_INTERVAL_MS): {
  run(input: ReconcileInput): Promise<ReconcileLine[] | null>;
} {
  let lastAt: number | null = null;
  return {
    async run(input) {
      const now = input.now ?? new Date();
      if (lastAt !== null && now.getTime() - lastAt < intervalMs) return null;
      lastAt = now.getTime();
      return reconcileUnknown(input);
    },
  };
}
