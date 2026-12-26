// ───────────────────────────────────────────────────────────────────
// MODULE: Channel Contract
// ───────────────────────────────────────────────────────────────────
//
// Every chat transport implements one adapter. An adapter declares a fixed
// set of capability keys and answers an operation it does not declare with
// an explicit unsupported result before any I/O, never a silent success and
// never a throw. The module imports only the state layout, so the contract
// has no cycle.

import { spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { closeSync, linkSync, mkdirSync, openSync, readdirSync, readFileSync, renameSync, rmSync, statSync, unlinkSync, writeFileSync, writeSync } from 'node:fs';
import { uptime } from 'node:os';
import { basename, dirname, join } from 'node:path';

import { channelFolder, ensureChannelState, STATE_DIR_MODE, STATE_FILE_MODE, writeStateFile } from './state-root.js';

import type { PartForm } from './channel-format.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES
// ───────────────────────────────────────────────────────────────────

/**
 * Every channel name, in the order the runtime reports them. This is the one
 * list a new channel is added to: the type, the network list and every list
 * the delivery, conversation and CLI code reads are derived from it.
 */
export const CHANNEL_NAMES = ['terminal', 'telegram', 'slack', 'signal', 'whatsapp', 'ntfy', 'discord', 'teams', 'webpush', 'imessage', 'sms', 'email', 'matrix'] as const;

/** The chat transports an adapter can serve. */
export type ChannelName = (typeof CHANNEL_NAMES)[number];

/** A transport that reaches a chat over the network, every channel but the local terminal. */
export type NetworkChannelName = Exclude<ChannelName, 'terminal'>;

/** The network transports, in the order the runtime reports them. */
export const NETWORK_CHANNEL_NAMES: readonly NetworkChannelName[] = Object.freeze(
  CHANNEL_NAMES.filter((name): name is NetworkChannelName => name !== 'terminal'),
);

/** The chat a message arrived in or is sent to. */
export interface ChannelConversation {
  /** The provider's chat id, the second half of a links.json key. */
  id: string;
  /** True only where groupKnown is yes and the provider says so. */
  isGroup: boolean;
}

/** Who the provider says sent the message. */
export interface ChannelSender {
  /** The provider-asserted sender id, compared with the link record's senderId. */
  id: string;
}

/** One inbound message, normalised so every transport reaches the same gate. */
export interface ChannelInbound {
  channel: ChannelName;
  /** The per-transport form the inbound sequence fixes. */
  messageId: string;
  replyToId: string | null;
  timestampUnixMs: number;
  conversation: ChannelConversation;
  sender: ChannelSender;
  text: string;
  /** approval-v1:<itemId>:<index> on a press, null on a typed line. */
  actionId: string | null;
  raw: unknown;
}

/** What a send asks the transport to do. */
export type ChannelIntentKind = 'text' | 'buttons' | 'edit' | 'react' | 'file';

/** One outbound operation, carrying the key that makes a retry safe. */
export interface ChannelOutboundIntent {
  kind: ChannelIntentKind;
  idempotencyKey: string;
  conversationId: string;
  text: string;
  /** Set on a buttons intent, null otherwise. */
  itemId: string | null;
  /** Set on a buttons intent: the replies of a question, `YES` and `NO`, or `NO` alone where the chat did not show the whole action. */
  choices: string[] | null;
  /** Set on an edit intent: the platform message id the edit rewrites. Absent or null on every other kind. */
  editMessageId?: string | null;
  /** Set on an edit intent: the line the rewrite ends with, kept apart from the prompt text so the transport rebuilds the prompt's last message before it adds the line. Absent or null on every other kind. */
  editSuffix?: string | null;
  /** Set on an edit intent: the form the prompt went out in, so the transport rebuilds its last message with the cuts its send used. Absent or null reads as buttons, the cut that always fits a section. */
  editForm?: 'buttons' | 'text' | null;
  /** The platform id of the first message the same run posted in this chat, so a transport that threads a run posts under it. Absent or null when the message starts the run or belongs to none. */
  threadId?: string | null;
  /** The platform thread the chat message that started the run came from, so every reply of that run lands in the same thread. Absent or null outside a thread. */
  chatThreadId?: string | null;
  /** True when the text is Markdown the transport renders in its own dialect. Absent, null or false sends the text as it is. */
  markdown?: boolean | null;
  /** Set on a file intent: the file to upload, which the transport checks against its allowed roots before it reads a byte. Absent or null on every other kind. */
  filePath?: string | null;
}

/** What a successful send produced, so a later edit can address the same messages. */
export interface ChannelReceipt {
  platformMessageIds: string[];
  primaryPlatformMessageId: string;
}

/** Why a send failed, in terms the caller can act on without parsing a provider string. */
export interface ChannelSendError {
  kind: string;
  message: string;
  unsupported: boolean;
  retryable: boolean;
  sentBeforeError: boolean;
  /**
   * Set only where the provider's answer proves nothing was posted, for a
   * reason the rich form can cause, so the part may go out once more as its
   * fallback. Each transport sets it from its own list of such answers, and
   * an answer off that list, however final it looks, never sets it. Read by
   * the drain and never stored.
   */
  formRefused?: boolean;
  /**
   * Set with sentBeforeError by a transport whose provider dedupes a repeated
   * send by a key the transport derives from the queue entry, so a send that
   * may have landed can be tried again and still lands once. Absent on every
   * other error.
   */
  idempotentRetry?: boolean;
}

/** A send either produced a receipt or a named error. */
export type ChannelSendResult =
  | { ok: true; receipt: ChannelReceipt }
  | { ok: false; error: ChannelSendError };

/**
 * Where one send of a long message starts and how it reports each part, so
 * the caller can record every part as it lands and a later send resumes at
 * the first part that did not land rather than posting a landed part again.
 *
 * With a cursor, the error a send reports describes the part that failed and
 * nothing before it: an earlier part that landed is already on the caller's
 * record, so it never turns a later failure into one that may have landed.
 * A send with no cursor keeps the whole-message rule.
 */
export interface SendCursor {
  /** The parts an earlier send fixed, posted as they are, or null when no part has landed yet, so the transport cuts the text itself. */
  parts: readonly string[] | null;
  /** The first part to post. Zero when parts is null. */
  fromPart: number;
  /** Told the cut once, before the first post, when parts is null. */
  plan(parts: readonly string[]): void;
  /** Told each part as it lands, with the platform id it produced, before the next part is posted. A transport that sent the part in a lower form than asked names that form, so the receipt says what went out. */
  landed(part: number, platformMessageId: string, form?: PartForm): void;
}

/**
 * The parts one send posts and the part it starts at.
 *
 * A send with no fixed parts cuts the text with the transport's own cut and
 * reports that cut, so a resumed send posts exactly the parts the first send
 * planned even when the cut has changed since.
 */
export function cursorParts(cut: () => string[], cursor: SendCursor | undefined): { parts: string[]; fromPart: number } {
  if (cursor === undefined || cursor.parts === null) {
    const parts = cut();
    cursor?.plan(parts);
    return { parts, fromPart: 0 };
  }
  return { parts: [...cursor.parts], fromPart: Math.max(0, Math.min(cursor.fromPart, cursor.parts.length)) };
}

/**
 * Whether a part landed earlier in this send that no caller recorded. Only
 * then does a later failure have to read as one that may have landed, because
 * a caller with no record of that part would post it again.
 */
export function landedUnrecorded(cursor: SendCursor | undefined, landedInThisSend: number): boolean {
  return cursor === undefined && landedInThisSend > 0;
}

/** Where a running adapter delivers what it receives. */
export interface ChannelSink {
  push(message: ChannelInbound): void;
}

/** The fixed facts about a transport that the runtime reads before it sends. */
export interface ChannelDescriptor {
  name: ChannelName;
  chunkLimit: number;
  chunkUnit: 'utf8-bytes' | 'code-points';
  ackPolicy: 'after-seen-record' | 'none';
  /**
   * How long the provider may deliver one message again, in milliseconds, so a
   * seen record outlives every redelivery. Null on a transport that keeps no
   * seen records, and on one whose seen records are never pruned.
   */
  redeliveryWindowMs: number | null;
  /** How well the transport proves who sent a message, which decides the verbs a chat on it may use. */
  tier: ChannelTier;
  /** The least time between two posts to one chat, in milliseconds. Zero means the provider names no figure, so nothing waits. */
  minIntervalMs: number;
  /** The same floor for a group chat, which a provider may cap lower. Equal to minIntervalMs where the provider names no group figure. */
  groupMinIntervalMs: number;
  /** How a reply to a run is kept together in the chat. */
  threadModel: ThreadModel;
}

/**
 * How a transport keeps a run's replies together: a native thread under the
 * run's first message, a forum topic the chat message came from, a reply that
 * quotes the message it answers, or none, where every message stands alone in
 * the chat.
 */
export type ThreadModel = 'native-thread' | 'forum-topic' | 'reply-quote' | 'none';

/** Every thread model, so a check can tell a declared one from a typo. */
export const THREAD_MODELS: readonly ThreadModel[] = ['native-thread', 'forum-topic', 'reply-quote', 'none'];

/**
 * How well a transport proves who sent a message, strongest first: (a) a
 * platform-authenticated socket or poll, (b) a signed webhook, (c) mail,
 * (d) a shared secret in a phone-originated request, (e) a spoofable or
 * recyclable handle such as a phone number.
 */
export type ChannelTier = 'a' | 'b' | 'c' | 'd' | 'e';

/** What a chat may do: answer a prompt, start a run, or chat in a conversation. */
export type ChannelVerb = 'answer' | 'start' | 'chat';

/** Whether a tier grants a verb: always, only once the chat is linked, or never. */
export type VerbGrant = 'yes' | 'after-link' | 'no';

/** What a transport can do, one boolean per capability. */
export type ChannelCapabilities = Readonly<Record<
  'sendText' | 'receiveText' | 'buttons' | 'numberedReply' | 'groupKnown' | 'edit' | 'react' | 'file',
  boolean
>>;

/** Whether an adapter is running and since when. */
export interface ChannelStatus {
  running: boolean;
  startedAt: string | null;
}

/**
 * One part of a send whose outcome is not known, put to the provider: the
 * client id the runtime sent with it and where it was posted.
 */
export interface ReconcileQuery {
  /** The queue key the part was sent under, the client id a provider may hold. */
  idempotencyKey: string;
  /** The zero-based index of the part in its message. */
  part: number;
  conversationId: string;
  /** The platform thread the part was posted in, or null when it was posted in the chat itself. */
  threadId: string | null;
  /** No post of the part is older than this instant, so a lookup searches no further back. */
  notBefore: Date;
}

/**
 * What a provider said about one part. Only `sent` and `not-sent` are
 * definite. `unresolved` covers every lookup that could not settle it, and
 * leaves the entry as it was.
 */
export type ReconcileAnswer =
  | { kind: 'sent'; platformMessageId: string }
  | { kind: 'not-sent' }
  | { kind: 'unresolved'; detail: string };

/** The one contract every chat transport implements. */
export interface ChannelAdapter {
  descriptor(): ChannelDescriptor;
  declaredCapabilities(): ChannelCapabilities;
  start(sink: ChannelSink): Promise<void>;
  stop(): Promise<void>;
  /** Post one intent. A cursor makes a long message resumable part by part. An edit is always one part and ignores it. */
  send(intent: ChannelOutboundIntent, cursor?: SendCursor): Promise<ChannelSendResult>;
  status(): ChannelStatus;
  /**
   * Ask the provider whether one part whose send may have landed did land.
   * Only a transport whose provider can look a message up by the client id the
   * runtime sent implements it; the queue leaves an entry on every other one
   * for the operator.
   */
  reconcile?(query: ReconcileQuery): Promise<ReconcileAnswer>;
}

/** The result shape every channel helper returns, the same shape the rest of the runtime uses. */
export type ChannelResult<T> =
  | { ok: true; value: T }
  | { ok: false; reason: string; detail?: string };

/** The capability a channel can declare, one boolean each. */
export type CapabilityKey = keyof ChannelCapabilities;

// ───────────────────────────────────────────────────────────────────
// 2. CAPABILITIES
// ───────────────────────────────────────────────────────────────────

/** Every capability key, in the order a matrix row lists them. */
export const CAPABILITY_KEYS: readonly CapabilityKey[] = ['sendText', 'receiveText', 'buttons', 'numberedReply', 'groupKnown', 'edit', 'react', 'file'];

/** What each transport declares. A false here is a refusal, not a fallback. */
export const CAPABILITY_MATRIX: Readonly<Record<ChannelName, ChannelCapabilities>> = Object.freeze({
  terminal: Object.freeze({
    sendText: true,
    receiveText: true,
    buttons: false,
    numberedReply: true,
    groupKnown: false,
    edit: false,
    react: false,
    file: false,
  }),
  telegram: Object.freeze({
    sendText: true,
    receiveText: true,
    buttons: true,
    numberedReply: false,
    groupKnown: true,
    edit: true,
    react: false,
    file: true,
  }),
  slack: Object.freeze({
    sendText: true,
    receiveText: true,
    buttons: true,
    numberedReply: false,
    groupKnown: true,
    edit: true,
    react: false,
    file: true,
  }),
  signal: Object.freeze({
    sendText: true,
    receiveText: true,
    buttons: false,
    numberedReply: true,
    groupKnown: true,
    edit: false,
    react: false,
    file: false,
  }),
  whatsapp: Object.freeze({
    sendText: true,
    receiveText: true,
    buttons: false,
    numberedReply: true,
    groupKnown: false,
    edit: false,
    react: false,
    file: false,
  }),
  // A notice takes no text back. A prompt notice draws up to three buttons that post to a reply topic the host linked,
  // so a chat on it may answer a prompt and never start a run or talk to a bot.
  ntfy: Object.freeze({
    sendText: true,
    receiveText: false,
    buttons: true,
    numberedReply: false,
    groupKnown: false,
    edit: false,
    react: false,
    file: false,
  }),
  discord: Object.freeze({
    sendText: true,
    receiveText: true,
    buttons: true,
    numberedReply: false,
    groupKnown: true,
    edit: true,
    react: false,
    file: false,
  }),
  // A prompt is an Adaptive Card whose buttons post back to the webhook, and an answered card is replaced in place.
  // A typed number answers the card too, for a client that shows only the card's numbered fallback text.
  teams: Object.freeze({
    sendText: true,
    receiveText: true,
    buttons: true,
    numberedReply: true,
    groupKnown: true,
    edit: true,
    react: false,
    file: false,
  }),
  // A push carries a title and a link only. Buttons are drawn on the page the link opens, so a prompt is held here and answered there.
  webpush: Object.freeze({
    sendText: true,
    receiveText: false,
    buttons: true,
    numberedReply: false,
    groupKnown: false,
    edit: false,
    react: false,
    file: false,
  }),
  // A typed number answers a prompt in a direct chat; a group is never read, so none is known.
  imessage: Object.freeze({
    sendText: true,
    receiveText: true,
    buttons: false,
    numberedReply: true,
    groupKnown: false,
    edit: false,
    react: false,
    file: false,
  }),
  // A text reaches any phone but carries no button, so a prompt goes out numbered and a reply answers by its number.
  sms: Object.freeze({
    sendText: true,
    receiveText: true,
    buttons: false,
    numberedReply: true,
    groupKnown: false,
    edit: false,
    react: false,
    file: false,
  }),
  // A prompt is a mail whose numbered choices and reply reference stand in for buttons, answered by a reply whose first line is the choice.
  // A sent mail cannot be rewritten, so an answered prompt is told by a note instead.
  email: Object.freeze({
    sendText: true,
    receiveText: true,
    buttons: true,
    numberedReply: true,
    groupKnown: false,
    edit: false,
    react: false,
    file: false,
  }),
  // Matrix has no buttons in the core spec, so a prompt is answered by a numbered reply, and every room reads as a direct chat because the provider marks none as a group.
  matrix: Object.freeze({
    sendText: true,
    receiveText: true,
    buttons: false,
    numberedReply: true,
    groupKnown: false,
    edit: true,
    react: false,
    file: false,
  }),
});

const HOUR_MS = 3_600_000;

/**
 * The redelivery window of a provider that documents none, so its seen records
 * are kept a week until a source settles the real window.
 */
const UNDOCUMENTED_REDELIVERY_MS = 7 * 24 * HOUR_MS;

/**
 * The fixed facts of each transport, so a sender never guesses a chunk limit.
 * Telegram keeps an update for at most 24 hours and Meta retries a webhook over
 * 36 hours, the two windows the providers document.
 */
export const CHANNEL_DESCRIPTORS: Readonly<Record<ChannelName, ChannelDescriptor>> = Object.freeze({
  terminal: Object.freeze({ name: 'terminal', chunkLimit: 4096, chunkUnit: 'code-points', ackPolicy: 'none', redeliveryWindowMs: null, minIntervalMs: 0, groupMinIntervalMs: 0, tier: 'a', threadModel: 'none' }),
  // Telegram asks for at most one message a second in a chat and 20 a minute in a group.
  telegram: Object.freeze({ name: 'telegram', chunkLimit: 4096, chunkUnit: 'utf8-bytes', ackPolicy: 'after-seen-record', redeliveryWindowMs: 24 * HOUR_MS, minIntervalMs: 1000, groupMinIntervalMs: 3000, tier: 'a', threadModel: 'forum-topic' }),
  // Slack allows about one message a second per channel, a DM or a channel alike.
  slack: Object.freeze({ name: 'slack', chunkLimit: 3900, chunkUnit: 'code-points', ackPolicy: 'after-seen-record', redeliveryWindowMs: UNDOCUMENTED_REDELIVERY_MS, minIntervalMs: 1000, groupMinIntervalMs: 1000, tier: 'a', threadModel: 'native-thread' }),
  // Signal and WhatsApp publish no per-chat figure, so they declare none until a source gives one.
  signal: Object.freeze({ name: 'signal', chunkLimit: 2000, chunkUnit: 'code-points', ackPolicy: 'none', redeliveryWindowMs: UNDOCUMENTED_REDELIVERY_MS, minIntervalMs: 0, groupMinIntervalMs: 0, tier: 'a', threadModel: 'none' }),
  whatsapp: Object.freeze({ name: 'whatsapp', chunkLimit: 4096, chunkUnit: 'code-points', ackPolicy: 'after-seen-record', redeliveryWindowMs: 36 * HOUR_MS, minIntervalMs: 0, groupMinIntervalMs: 0, tier: 'b', threadModel: 'none' }),
  // A notice is one post and ntfy publishes no per-topic figure, so it declares no interval.
  ntfy: Object.freeze({ name: 'ntfy', chunkLimit: 4096, chunkUnit: 'utf8-bytes', ackPolicy: 'none', redeliveryWindowMs: null, minIntervalMs: 0, groupMinIntervalMs: 0, tier: 'd', threadModel: 'none' }),
  // Discord paces each route by its rate-limit headers and names no per-chat figure, so it declares none. A resume replays
  // what a dropped socket missed and Discord documents no bound on that replay, so its seen records are kept a week.
  discord: Object.freeze({ name: 'discord', chunkLimit: 2000, chunkUnit: 'code-points', ackPolicy: 'none', redeliveryWindowMs: UNDOCUMENTED_REDELIVERY_MS, minIntervalMs: 0, groupMinIntervalMs: 0, tier: 'a', threadModel: 'none' }),
  // Teams allows a bot 7 posts a second and 60 in 30 seconds in one conversation, so half a second keeps the tighter window.
  // Every inbound call carries a token Microsoft signed, the signed-webhook tier.
  teams: Object.freeze({ name: 'teams', chunkLimit: 4000, chunkUnit: 'code-points', ackPolicy: 'after-seen-record', redeliveryWindowMs: UNDOCUMENTED_REDELIVERY_MS, minIntervalMs: 500, groupMinIntervalMs: 500, tier: 'b', threadModel: 'none' }),
  // A push service publishes no per-device figure and a prompt is one push, so web push declares no interval.
  webpush: Object.freeze({ name: 'webpush', chunkLimit: 4096, chunkUnit: 'utf8-bytes', ackPolicy: 'none', redeliveryWindowMs: null, minIntervalMs: 0, groupMinIntervalMs: 0, tier: 'd', threadModel: 'none' }),
  // A handle can be spoofed or recycled, so iMessage is tier e. Apple names no rate, and every post goes out as the operator's own Apple ID, so it keeps the chat apps' one a second. The database never redelivers: a seen record only covers a stop between taking a row and saving the cursor.
  imessage: Object.freeze({ name: 'imessage', chunkLimit: 4000, chunkUnit: 'code-points', ackPolicy: 'none', redeliveryWindowMs: HOUR_MS, minIntervalMs: 1000, groupMinIntervalMs: 1000, tier: 'e', threadModel: 'none' }),
  // Twilio joins a text of up to 1600 characters and a long code sends about one segment a second. A phone number can be spoofed or recycled, so SMS sits at tier e.
  // A Twilio signature carries no timestamp, so a replayed request is told apart only by its seen record, which is kept for good: a prompt can stay open longer than any window.
  sms: Object.freeze({ name: 'sms', chunkLimit: 1600, chunkUnit: 'code-points', ackPolicy: 'after-seen-record', redeliveryWindowMs: null, minIntervalMs: 1000, groupMinIntervalMs: 1000, tier: 'e', threadModel: 'none' }),
  // A mail server names no per-recipient figure, so email declares no interval. A mailbox keeps a message until it is deleted,
  // so its seen records are kept a week like any undocumented window. A From header proves nothing on its own: the mail tier.
  // Each mail stands alone, so an address is never split at a thread mark, which a mailbox local part may legally hold.
  email: Object.freeze({ name: 'email', chunkLimit: 64_000, chunkUnit: 'code-points', ackPolicy: 'none', redeliveryWindowMs: UNDOCUMENTED_REDELIVERY_MS, minIntervalMs: 0, groupMinIntervalMs: 0, tier: 'c', threadModel: 'none' }),
  // A homeserver caps one event at 65,536 bytes of JSON and an edit carries its text twice, so a part is held to a quarter of that.
  // Each homeserver sets its own rate limit and answers 429 with the wait, so Matrix declares no interval of its own.
  matrix: Object.freeze({ name: 'matrix', chunkLimit: 16_384, chunkUnit: 'utf8-bytes', ackPolicy: 'after-seen-record', redeliveryWindowMs: UNDOCUMENTED_REDELIVERY_MS, minIntervalMs: 0, groupMinIntervalMs: 0, tier: 'a', threadModel: 'none' }),
});

/**
 * The verbs each tier grants, the one place the policy is decided. A weakly
 * proven sender may answer a prompt it was sent, because the answer path still
 * checks the roster and the per-item lock, but it never starts a run or talks
 * to a bot, so a forged mail or a leaked topic cannot set work going.
 */
export const TIER_VERBS: Readonly<Record<ChannelTier, Readonly<Record<ChannelVerb, VerbGrant>>>> = Object.freeze({
  a: Object.freeze({ answer: 'yes', start: 'yes', chat: 'yes' }),
  b: Object.freeze({ answer: 'yes', start: 'yes', chat: 'yes' }),
  c: Object.freeze({ answer: 'yes', start: 'no', chat: 'no' }),
  d: Object.freeze({ answer: 'yes', start: 'no', chat: 'no' }),
  e: Object.freeze({ answer: 'after-link', start: 'no', chat: 'no' }),
});

/**
 * The tier a check uses when a caller passes one beside the channel's declared
 * tier: the weaker of the two, so a passed tier can narrow what a channel may
 * do and never widen it. Tiers run from a, the strongest, to e, the weakest.
 *
 * @param declared - The tier the channel's descriptor declares.
 * @param requested - A tier the caller passed, or undefined when it passed none.
 */
export function narrowTier(declared: ChannelTier, requested: ChannelTier | undefined): ChannelTier {
  if (requested === undefined) return declared;
  return requested > declared ? requested : declared;
}

/** What the tier table says about one verb on one chat. */
export type ChannelVerbCheck = 'allowed' | 'verb-refused' | 'link-required';

/**
 * Ask the tier table whether a chat on a channel may use a verb.
 *
 * This is only the channel's half of the decision. An allowed verb still goes
 * through the roster check and the per-item lock, and never instead of them.
 *
 * @param channel - The channel's descriptor, or any value that carries its tier.
 * @param verb - The verb the chat is about to use.
 * @param linked - Whether the chat holds a link record.
 * @returns `allowed`, `verb-refused` when the tier never grants the verb, or `link-required` when it grants it only to a linked chat.
 */
export function channelVerbCheck(channel: Pick<ChannelDescriptor, 'tier'>, verb: ChannelVerb, linked: boolean): ChannelVerbCheck {
  const grant = TIER_VERBS[channel.tier][verb];
  if (grant === 'no') return 'verb-refused';
  if (grant === 'after-link' && !linked) return 'link-required';
  return 'allowed';
}

/** The margin a seen record is kept past its channel's redelivery window, so a late redelivery near the edge is still recognised. */
export const SEEN_MARGIN_MS = 2 * HOUR_MS;

/** Spaces the posts one transport makes to each chat, so no chat receives messages faster than its provider allows. */
export interface ChatPacer {
  /** Wait until one more post to this chat keeps the descriptor's interval, then count that post as made now. */
  wait(chatId: string, group: boolean): Promise<void>;
}

/**
 * Build the pacer one transport sends through.
 *
 * The pacer remembers when it last let a post through to each chat, so the
 * chunks of one message and the next message to the same chat are spaced
 * alike, while another chat never waits. The slot a post takes is the later of
 * now and the previous slot plus the interval, so a clock a test holds still
 * still yields evenly spaced slots. It lives in memory, so two processes
 * sending to one chat are not spaced against each other.
 */
export function createChatPacer(
  descriptor: Pick<ChannelDescriptor, 'minIntervalMs' | 'groupMinIntervalMs'>,
  clock: { sleep: (ms: number) => Promise<void>; now: () => Date },
): ChatPacer {
  const lastSlot = new Map<string, number>();
  return {
    wait: async (chatId: string, group: boolean): Promise<void> => {
      const interval = group ? descriptor.groupMinIntervalMs : descriptor.minIntervalMs;
      if (!(interval > 0)) return;
      const previous = lastSlot.get(chatId);
      const at = clock.now().getTime();
      const slot = previous === undefined ? at : Math.max(at, previous + interval);
      // The slot is taken before the sleep, so a second wait that starts during this one queues behind it rather than sharing it.
      lastSlot.set(chatId, slot);
      if (slot > at) await clock.sleep(slot - at);
    },
  };
}

/** The capability each intent kind needs before send may do any I/O. */
export const INTENT_CAPABILITY: Readonly<Record<ChannelIntentKind, CapabilityKey>> = Object.freeze({
  text: 'sendText', buttons: 'buttons', edit: 'edit', react: 'react', file: 'file',
});

/**
 * The channels whose typed reply answers only by its number, so a yes or no
 * prompt names the numbers instead of asking for a word. An iMessage prompt
 * lands in a person's ordinary thread with the operator, where a casual yes
 * or no must never approve anything. A carrier acts on words such as STOP
 * itself, so SMS never takes a word as an answer. A channel with no row takes
 * a word too.
 */
export const NUMBERED_ANSWERS_ONLY: Readonly<Partial<Record<ChannelName, true>>> = Object.freeze({ imessage: true, sms: true });

/** The longest button label each channel draws, in code points. A channel with no row has no cap. Slack caps a button label at 75 and Discord at 80. */
export const BUTTON_LABEL_MAX: Readonly<Partial<Record<ChannelName, number>>> = Object.freeze({ slack: 75, discord: 80 });

/** The most buttons one prompt draws on each channel. A channel with no row has no cap. Discord takes five rows of five buttons on one message and refuses a sixth row. */
export const BUTTON_COUNT_MAX: Readonly<Partial<Record<ChannelName, number>>> = Object.freeze({ discord: 25 });

/** Whether a prompt offers YES and NO. */
export function offersYesNo(choices: readonly string[]): boolean {
  return choices.length === 2 && choices[0] === 'YES' && choices[1] === 'NO';
}

/** Whether a prompt offers NO alone, because its chat did not show all of what a yes would approve. */
export function offersNoAlone(choices: readonly string[]): boolean {
  return choices.length === 1 && choices[0] === 'NO';
}

/**
 * The label of each button a prompt draws.
 *
 * A yes and no prompt keeps the two words, because the words are the answer,
 * and so does one that offers NO alone. Every other prompt numbers its choices
 * with two spaces after the number, so the number a person reads is the number
 * a typed reply sends and the two spaces keep the label clear of the number at
 * a glance.
 */
export function drawnButtonLabels(choices: readonly string[]): string[] {
  if (offersYesNo(choices) || offersNoAlone(choices)) return [...choices];
  return choices.map((choice, index) => `${index + 1}  ${choice}`);
}

// ───────────────────────────────────────────────────────────────────
// 3. UNSUPPORTED RESULT
// ───────────────────────────────────────────────────────────────────

/**
 * The explicit result for an operation the channel does not declare. It is
 * never retried, because nothing was sent and the same send would be refused
 * again.
 */
export function unsupportedResult(channel: ChannelName, capability: CapabilityKey): ChannelSendResult {
  return {
    ok: false,
    error: {
      kind: 'unsupported',
      message: `${channel} does not declare ${capability}`,
      unsupported: true,
      retryable: false,
      sentBeforeError: false,
    },
  };
}

/**
 * A transport's send calls this first and returns its result when it is not
 * null, so an undeclared operation reaches no provider. It never throws.
 */
export function checkDeclared(
  channel: ChannelName,
  capabilities: ChannelCapabilities,
  intent: ChannelOutboundIntent,
): ChannelSendResult | null {
  const capability = INTENT_CAPABILITY[intent.kind];
  return capabilities[capability] !== true ? unsupportedResult(channel, capability) : null;
}

// ───────────────────────────────────────────────────────────────────
// 4. CHANNEL CONFIG
// ───────────────────────────────────────────────────────────────────

/** The channels a config entry can name. The terminal transport needs no entry. */
export const CONFIGURED_CHANNELS: readonly NetworkChannelName[] = NETWORK_CHANNEL_NAMES;

/** One transport a config entry can name. */
export type ConfiguredChannel = NetworkChannelName;

/** One channel's entry: the secret's name and whether the channel is on. */
export interface ChannelConfigEntry {
  secret: string;
  enabled: boolean;
  /** Set true only by the operator, after reading the provider's terms for a channel that automates their own account. Absent reads as not reviewed. */
  termsReviewed?: boolean;
}

/** Which channels are on, and the name of the secret each one reads. */
export interface ChannelConfig {
  schemaVersion: 1;
  channels: Partial<Record<ConfiguredChannel, ChannelConfigEntry>>;
}

/**
 * The channel config file of one identity. This module is the only reader and
 * the only writer, and the file holds secret names and never a value.
 */
export function channelConfigFile(stateRoot: string, identity: string): string {
  return join(channelFolder(stateRoot, identity), 'config.json');
}

/**
 * Read the channel config. This module is the only reader and the only writer,
 * and the file holds secret names and never a value.
 *
 * A missing file reads as an empty config, so a host that configured nothing
 * yet is not an error. Every other failure is named, because a config the
 * runtime cannot trust must never read as empty.
 */
export function readChannelConfig(stateRoot: string, identity: string): ChannelResult<ChannelConfig> {
  let text: string;
  try {
    text = readFileSync(channelConfigFile(stateRoot, identity), 'utf8');
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException | null)?.code === 'ENOENT') {
      return { ok: true, value: { schemaVersion: 1, channels: {} } };
    }
    return { ok: false, reason: 'channel-config-invalid', detail: 'unreadable' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'channel-config-invalid', detail: 'not json' };
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { ok: false, reason: 'channel-config-invalid', detail: 'not an object' };
  }

  const file = parsed as { schemaVersion?: unknown; channels?: unknown };
  if (file.schemaVersion !== undefined && file.schemaVersion !== 1) {
    const shown = typeof file.schemaVersion === 'number' ? String(file.schemaVersion) : 'not a number';
    return { ok: false, reason: 'channel-config-invalid', detail: `schemaVersion ${shown}` };
  }

  const raw = file.channels;
  if (raw !== undefined && (typeof raw !== 'object' || raw === null || Array.isArray(raw))) {
    return { ok: false, reason: 'channel-config-invalid', detail: 'channels not an object' };
  }

  const channels: Partial<Record<ConfiguredChannel, ChannelConfigEntry>> = {};
  for (const [key, entry] of Object.entries((raw ?? {}) as Record<string, unknown>)) {
    if (!(CONFIGURED_CHANNELS as readonly string[]).includes(key)) {
      return { ok: false, reason: 'channel-config-invalid', detail: `channel ${key}` };
    }
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
      return { ok: false, reason: 'channel-config-invalid', detail: `entry ${key}` };
    }
    const fields = entry as { secret?: unknown; enabled?: unknown; termsReviewed?: unknown };
    if (typeof fields.secret !== 'string' || fields.secret.length === 0) {
      return { ok: false, reason: 'channel-config-invalid', detail: `entry ${key}` };
    }
    if (typeof fields.enabled !== 'boolean') {
      return { ok: false, reason: 'channel-config-invalid', detail: `entry ${key}` };
    }
    if (fields.termsReviewed !== undefined && typeof fields.termsReviewed !== 'boolean') {
      return { ok: false, reason: 'channel-config-invalid', detail: `entry ${key}` };
    }
    channels[key as ConfiguredChannel] = fields.termsReviewed === undefined
      ? { secret: fields.secret, enabled: fields.enabled }
      : { secret: fields.secret, enabled: fields.enabled, termsReviewed: fields.termsReviewed };
  }

  return { ok: true, value: { schemaVersion: 1, channels } };
}

/**
 * Write the channel config. This module is the only reader and the only writer,
 * and the file holds secret names and never a value.
 */
export function writeChannelConfig(stateRoot: string, identity: string, config: ChannelConfig): void {
  ensureChannelState(stateRoot, identity);
  writeStateFile(channelConfigFile(stateRoot, identity), config);
}

// ───────────────────────────────────────────────────────────────────
// 5. STATE LOCK
// ───────────────────────────────────────────────────────────────────

/** The channel files a lock can guard. */
export type ChannelLockName = 'config' | 'links' | 'approvals';

const LOCK_WAIT_MS = 2_000;
const LOCK_POLL_MS = 25;
const LOCK_STALE_MS = 60_000;

/** What a held lock records, so a later reader can tell a live owner from a dead one. */
interface LockBody {
  pid: number;
  nonce: string;
  createdAt: string;
}

/** The lock file of one channel file. Creates nothing. */
export function channelLockFile(stateRoot: string, identity: string, name: ChannelLockName): string {
  return join(channelFolder(stateRoot, identity), `${name}.lock`);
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

/** The start token of this process once read because that start never changes. */
let ownProcessStartToken: string | null | undefined;

/**
 * The start token of one pid.
 *
 * A pid alone cannot tell the original holder apart from a later process that received the same number.
 * Linux records the raw start tick count with the boot id so a wall clock step cannot move a recorded start.
 * Other hosts record the start text the ps command prints under a fixed locale and time zone.
 *
 * @returns The token, or null when the host gives no start for this pid.
 */
export function processStartToken(pid: number): string | null {
  if (!Number.isInteger(pid) || pid <= 0) return null;
  if (pid === process.pid) {
    if (ownProcessStartToken === undefined) {
      const token = readProcessStartToken(pid);
      // A failed first read stays uncached so a later acquire can retry.
      if (token !== null) ownProcessStartToken = token;
      return token;
    }
    return ownProcessStartToken;
  }
  return readProcessStartToken(pid);
}

/** Read a start token without the own process cache. The cache exists because a ps spawn on each acquire or poll would only repeat a start that never changes. */
function readProcessStartToken(pid: number): string | null {
  if (process.platform === 'linux') {
    try {
      const bootId = readFileSync('/proc/sys/kernel/random/boot_id', 'utf8').trim();
      const stat = readFileSync(`/proc/${pid}/stat`, 'utf8');
      const close = stat.lastIndexOf(')');
      const ticks = close >= 0 ? stat.slice(close + 2).split(/\s+/)[19] : undefined;
      if (bootId.length === 0 || ticks === undefined || !/^\d+$/.test(ticks)) return null;
      return `${bootId}:${ticks}`;
    } catch {
      // A dead pid has no stat file so no second lookup follows.
      return null;
    }
  }
  // macOS pays a ps spawn for each live foreign pid check and that cost is accepted on macOS only.
  try {
    const out = spawnSync('ps', ['-o', 'lstart=', '-p', String(pid)], {
      encoding: 'utf8',
      timeout: 5_000,
      env: { PATH: '/bin:/usr/bin', LC_ALL: 'C', TZ: 'UTC' },
    });
    if (out.status !== 0 || typeof out.stdout !== 'string') return null;
    const token = out.stdout.replace(/\s+/g, ' ').trim();
    return token.length > 0 ? token : null;
  } catch {
    return null;
  }
}

/**
 * Read a lock file.
 *
 * @returns Null when the file is missing, `torn` when it exists but does not hold a lock, else its
 *   contents.
 */
function readLock(path: string): LockBody | null | 'torn' {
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
  const file = parsed as Partial<LockBody>;
  if (typeof file.pid !== 'number' || typeof file.nonce !== 'string' || typeof file.createdAt !== 'string') return 'torn';
  return { pid: file.pid, nonce: file.nonce, createdAt: file.createdAt };
}

/**
 * Wait without a busy loop. The wait blocks the thread, which keeps
 * withStateLock synchronous for every caller.
 */
function pause(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/**
 * Remove the lock, but only while it is still this holder's.
 *
 * A process whose lock was reclaimed must never delete the lock the next holder
 * now owns, so the file is read first and removed only when it still carries
 * this holder's nonce.
 */
function releaseLock(lockFile: string, nonce: string): void {
  const held = readLock(lockFile);
  if (held === null || held === 'torn' || held.nonce !== nonce) return;
  try {
    unlinkSync(lockFile);
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException | null)?.code !== 'ENOENT') throw error;
  }
}

/**
 * Run fn while holding the lock, so one writer at a time touches a channel file.
 *
 * A link verb and an inbound code can race on the same record, so every write
 * to one channel file takes its lock first. A lock a killed process left behind
 * is reclaimed, and a live one is waited on for a bounded time.
 */
export function withStateLock<T>(lockFile: string, fn: () => T): T {
  mkdirSync(dirname(lockFile), { recursive: true, mode: STATE_DIR_MODE });
  const nonce = randomBytes(8).toString('hex');
  const deadline = Date.now() + LOCK_WAIT_MS;
  for (;;) {
    let fd: number | null = null;
    try {
      fd = openSync(lockFile, 'wx', STATE_FILE_MODE);
    } catch (error: unknown) {
      if ((error as NodeJS.ErrnoException | null)?.code !== 'EEXIST') throw error;
    }
    if (fd !== null) {
      const body: LockBody = { pid: process.pid, nonce, createdAt: new Date().toISOString() };
      try {
        writeSync(fd, JSON.stringify(body));
      } finally {
        closeSync(fd);
      }
      try {
        return fn();
      } finally {
        releaseLock(lockFile, nonce);
      }
    }

    const held = readLock(lockFile);
    if (held === null) continue;
    let stale: boolean;
    if (held === 'torn') {
      let mtime: number;
      try {
        mtime = statSync(lockFile).mtimeMs;
      } catch (error: unknown) {
        if ((error as NodeJS.ErrnoException | null)?.code === 'ENOENT') continue;
        throw error;
      }
      stale = Date.now() - mtime > LOCK_STALE_MS;
    } else {
      const born = Date.parse(held.createdAt);
      // An unparsable createdAt cannot prove a live owner, so it counts as stale.
      stale = !pidAlive(held.pid) || Number.isNaN(born) || Date.now() - born > LOCK_STALE_MS;
    }

    if (stale) {
      const aside = `${lockFile}.${nonce}.stale`;
      try {
        renameSync(lockFile, aside);
      } catch (error: unknown) {
        // Another reclaimer moved it first, so the loop reads the path again.
        if ((error as NodeJS.ErrnoException | null)?.code === 'ENOENT') continue;
        throw error;
      }
      try {
        unlinkSync(aside);
      } catch (error: unknown) {
        if ((error as NodeJS.ErrnoException | null)?.code !== 'ENOENT') throw error;
      }
      continue;
    }

    if (Date.now() >= deadline) throw new Error(`channel-busy: ${basename(lockFile)} is held`);
    pause(LOCK_POLL_MS);
  }
}

// ───────────────────────────────────────────────────────────────────
// 6. TOKEN REDACTION
// ───────────────────────────────────────────────────────────────────

/** What a token becomes in any text that leaves the runtime. */
export const REDACTED = '<redacted>';

/**
 * Replace every occurrence of a token with the redaction marker.
 *
 * Every channel error, log line and queue entry passes through it, because a
 * provider URL carries the token in its own path:
 * https://api.telegram.org/bot<token>/getUpdates renders as https://api.telegram.org/bot<redacted>/getUpdates
 */
export function redactToken(text: string, token: string | null | undefined): string {
  if (token === null || token === undefined || token === '') return text;
  return text.split(token).join(REDACTED);
}

// ───────────────────────────────────────────────────────────────────
// 7. SEEN RECORDS AND THE LISTEN LEASE
// ───────────────────────────────────────────────────────────────────

/** One message the runtime has already taken, so a redelivery is recognised. */
export interface SeenRecord {
  schemaVersion: 1;
  channel: ChannelName;
  messageId: string;
  requestId: string | null;
  seenAt: string;
}

/**
 * The seen record file of one message. The provider id is hashed, so no
 * provider id reaches a path.
 */
export function seenRecordFile(stateRoot: string, identity: string, channel: ChannelName, messageId: string): string {
  return join(channelFolder(stateRoot, identity), 'seen', channel, `${createHash('sha256').update(messageId).digest('hex')}.json`);
}

/**
 * Read the seen record of one message.
 *
 * @returns The record, or null when the file is missing or does not hold one.
 */
export function readSeenRecord(stateRoot: string, identity: string, channel: ChannelName, messageId: string): SeenRecord | null {
  let text: string;
  try {
    text = readFileSync(seenRecordFile(stateRoot, identity, channel, messageId), 'utf8');
  } catch {
    return null;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof parsed !== 'object' || parsed === null) return null;
  const record = parsed as Partial<SeenRecord>;
  if (typeof record.messageId !== 'string') return null;
  return record as SeenRecord;
}

/**
 * Record that a message was taken.
 *
 * The record is written before the provider is told the message was taken, and
 * an existing record means the message was seen before, so a redelivery is
 * never answered twice.
 *
 * @returns True when this call wrote the record, false when one already existed.
 */
export function writeSeenRecord(
  stateRoot: string,
  identity: string,
  record: { channel: ChannelName; messageId: string; requestId: string | null },
  now: Date = new Date(),
): boolean {
  ensureChannelState(stateRoot, identity);
  const file = seenRecordFile(stateRoot, identity, record.channel, record.messageId);
  mkdirSync(dirname(file), { recursive: true, mode: STATE_DIR_MODE });
  const value: SeenRecord = {
    schemaVersion: 1,
    channel: record.channel,
    messageId: record.messageId,
    requestId: record.requestId,
    seenAt: now.toISOString(),
  };
  const temp = `${file}.${process.pid}.${randomBytes(6).toString('hex')}.tmp`;
  try {
    writeFileSync(temp, `${JSON.stringify(value, null, 2)}\n`, { mode: STATE_FILE_MODE });
    linkSync(temp, file);
    return true;
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException | null)?.code === 'EEXIST') return false;
    throw error;
  } finally {
    rmSync(temp, { force: true });
  }
}

/**
 * Claim the one attachment notice a chat gets.
 *
 * The marker is created exclusively, so two listeners or a redelivery never
 * tell one chat twice. The chat id is hashed, so no provider id reaches a path.
 *
 * @returns True when this call claimed the notice, false when the chat was already told.
 */
export function claimAttachmentNotice(stateRoot: string, identity: string, channel: ChannelName, chatId: string, now: Date = new Date()): boolean {
  ensureChannelState(stateRoot, identity);
  const file = join(channelFolder(stateRoot, identity), 'attachment-notices', channel, `${createHash('sha256').update(chatId).digest('hex')}.json`);
  mkdirSync(dirname(file), { recursive: true, mode: STATE_DIR_MODE });
  try {
    writeFileSync(file, `${JSON.stringify({ schemaVersion: 1, channel, toldAt: now.toISOString() })}\n`, { mode: STATE_FILE_MODE, flag: 'wx' });
    return true;
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException | null)?.code === 'EEXIST') return false;
    throw error;
  }
}

/**
 * Delete the seen records of one channel that are past its redelivery window
 * plus the margin.
 *
 * A record past that age can no longer meet a redelivery, so deleting it
 * never lets one message run twice. A record whose instant does not read is
 * aged by its file time instead, and a file that cannot be read or removed is
 * left for the next sweep.
 *
 * @returns How many records were deleted.
 */
export function pruneSeenRecords(stateRoot: string, identity: string, channel: ChannelName, now: Date = new Date()): number {
  const window = CHANNEL_DESCRIPTORS[channel].redeliveryWindowMs;
  if (window === null) return 0;
  const cutoff = now.getTime() - window - SEEN_MARGIN_MS;
  const folder = join(channelFolder(stateRoot, identity), 'seen', channel);
  let names: string[];
  try {
    names = readdirSync(folder);
  } catch {
    return 0;
  }

  let deleted = 0;
  for (const name of names) {
    if (!name.endsWith('.json')) continue;
    const file = join(folder, name);
    let seenAt = Number.NaN;
    try {
      const parsed = JSON.parse(readFileSync(file, 'utf8')) as Partial<SeenRecord> | null;
      if (typeof parsed?.seenAt === 'string') seenAt = Date.parse(parsed.seenAt);
      if (!Number.isFinite(seenAt)) seenAt = statSync(file).mtimeMs;
      if (seenAt >= cutoff) continue;
      unlinkSync(file);
      deleted += 1;
    } catch {
      // A file another sweep removed or one that does not read waits for the next sweep.
    }
  }
  return deleted;
}

/** The lease one running listener holds, so a second listener is refused. */
export interface ListenLease {
  schemaVersion: 1;
  pid: number;
  nonce: string;
  startedAt: string;
  /**
   * The start token of the pid process so a later process with the same number reads as a different holder.
   * Absent on a lease written before this field existed, where the pid rule alone applies as it always has.
   */
  processStartToken?: string;
}

/** The listen lease file of one channel. Creates nothing. */
export function listenLeaseFile(stateRoot: string, identity: string, channel: ChannelName): string {
  return join(channelFolder(stateRoot, identity), `listen-${channel}.lease`);
}

/**
 * Read a listen lease.
 *
 * @returns The lease, or null when the file is missing or does not hold one.
 */
function readLease(path: string): ListenLease | null {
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
    return null;
  }
  if (typeof parsed !== 'object' || parsed === null) return null;
  const lease = parsed as Partial<ListenLease>;
  if (typeof lease.pid !== 'number' || typeof lease.nonce !== 'string') return null;
  return lease as ListenLease;
}

/**
 * Whether a listen lease belongs to a listener running now. A lease left by
 * a hard stop names a pid the system may have handed to another process
 * since boot, so a lease started before boot, or one with no positive pid,
 * is never live whatever process now holds its pid. A lease that records
 * when its pid process started is also not live once that pid belongs to a
 * process that started at a different time.
 */
function leaseLive(lease: ListenLease): boolean {
  if (!Number.isInteger(lease.pid) || lease.pid <= 0) return false;
  // A dead pid needs no start lookup so no ps spawn follows it.
  if (!pidAlive(lease.pid)) return false;
  if (typeof lease.processStartToken === 'string' && lease.processStartToken.length > 0) {
    const current = processStartToken(lease.pid);
    // With both tokens present the comparison alone decides so no wall clock step can read a live holder down.
    if (current !== null) return current === lease.processStartToken;
  }
  if (typeof lease.startedAt !== 'string') return false;
  const started = Date.parse(lease.startedAt);
  if (Number.isNaN(started)) return false;
  const bootedAt = Date.now() - uptime() * 1000;
  if (started < bootedAt - 1000) return false;
  return true;
}

/**
 * Take the listen lease of one channel.
 *
 * One listener per channel. A second listener is refused while the first is
 * alive, and a lease whose process is gone is reclaimed.
 */
export function acquireListenLease(
  stateRoot: string,
  identity: string,
  channel: ChannelName,
  now: Date = new Date(),
): ChannelResult<ListenLease> {
  ensureChannelState(stateRoot, identity);
  const leaseFile = listenLeaseFile(stateRoot, identity, channel);
  const lease: ListenLease = {
    schemaVersion: 1,
    pid: process.pid,
    nonce: randomBytes(8).toString('hex'),
    startedAt: now.toISOString(),
  };
  const processStarted = processStartToken(process.pid);
  if (processStarted !== null) lease.processStartToken = processStarted;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const temp = `${leaseFile}.${process.pid}.${randomBytes(6).toString('hex')}.tmp`;
    try {
      writeFileSync(temp, `${JSON.stringify(lease, null, 2)}\n`, { mode: STATE_FILE_MODE });
      linkSync(temp, leaseFile);
      return { ok: true, value: lease };
    } catch (error: unknown) {
      if ((error as NodeJS.ErrnoException | null)?.code !== 'EEXIST') throw error;
    } finally {
      rmSync(temp, { force: true });
    }

    const held = readLease(leaseFile);
    if (held !== null && leaseLive(held)) {
      return { ok: false, reason: 'channel-listening', detail: `held by pid ${held.pid}` };
    }
    const aside = `${leaseFile}.${lease.nonce}.stale`;
    try {
      renameSync(leaseFile, aside);
    } catch (error: unknown) {
      // Another listener reclaimed it first, so the next attempt decides again.
      if ((error as NodeJS.ErrnoException | null)?.code === 'ENOENT') continue;
      throw error;
    }
    try {
      unlinkSync(aside);
    } catch (error: unknown) {
      if ((error as NodeJS.ErrnoException | null)?.code !== 'ENOENT') throw error;
    }
  }
  return { ok: false, reason: 'channel-listening', detail: 'lease contended' };
}

/**
 * Release the listen lease, but only while it is still this listener's.
 *
 * A listener whose lease was reclaimed must never remove the lease the next
 * listener now holds, so the file is read first and removed only when it still
 * carries this lease's nonce.
 */
export function releaseListenLease(stateRoot: string, identity: string, channel: ChannelName, lease: ListenLease): void {
  const leaseFile = listenLeaseFile(stateRoot, identity, channel);
  const held = readLease(leaseFile);
  if (held === null || held.nonce !== lease.nonce) return;
  try {
    unlinkSync(leaseFile);
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException | null)?.code !== 'ENOENT') throw error;
  }
}

/** Whether one channel's listener is up, read from its listen lease. */
export type ListenerHealth = { state: 'up'; since: string; pid: number } | { state: 'down' };

/**
 * Read one channel listener's health from its listen lease, which is up only while the lease is live.
 * A lease whose process is gone reads as down and is left in place, because the next
 * listener reclaims it. Reads one file and writes nothing.
 */
export function readListenerHealth(stateRoot: string, identity: string, channel: ChannelName): ListenerHealth {
  const held = readLease(listenLeaseFile(stateRoot, identity, channel));
  if (held === null || !leaseLive(held)) return { state: 'down' };
  return { state: 'up', since: held.startedAt, pid: held.pid };
}

/** How many failed polls or connects in a row mark a live listener degraded rather than up. */
export const LISTENER_DEGRADED_FAILURES = 3;

/** How long a run of successful polls goes without rewriting the health file, so a busy chat is not one write per message. */
export const LISTENER_HEALTH_HEARTBEAT_MS = 60_000;

/**
 * What the last poll or connect of a listener came to. `halted` is a stop the
 * provider forced for a reason other than the credential, such as a setting
 * of the bot's app the provider refuses; a relaunch cannot fix it.
 */
export type ListenerPollResult = 'ok' | 'failed' | 'credential-rejected' | 'halted';

/** The health file a running listener keeps beside its lease. It holds no provider text, only the outcome and its count. */
export interface ListenerHealthRecord {
  schemaVersion: 1;
  /** The listener process that wrote it, so a record left by an earlier process is never read as the live one's. */
  pid: number;
  lastResult: ListenerPollResult;
  lastAt: string;
  /** Failed polls or connects since the last success. */
  consecutiveFailures: number;
  /** For a halted listener, the provider's reason in a few words, such as a close code. */
  reason?: string;
  /** For a listener waiting out a provider limit, when it connects again. */
  resumesAt?: string;
}

/** The health file of one channel's listener. Creates nothing. */
export function listenHealthFile(stateRoot: string, identity: string, channel: ChannelName): string {
  return join(channelFolder(stateRoot, identity), `listen-${channel}.health.json`);
}

/**
 * Read one listener's health file.
 *
 * @returns The record, or null when the file is missing or does not hold one.
 */
export function readListenerHealthRecord(stateRoot: string, identity: string, channel: ChannelName): ListenerHealthRecord | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(listenHealthFile(stateRoot, identity, channel), 'utf8'));
  } catch {
    return null;
  }
  if (typeof parsed !== 'object' || parsed === null) return null;
  const record = parsed as Partial<ListenerHealthRecord>;
  if (typeof record.pid !== 'number' || typeof record.lastAt !== 'string') return null;
  if (record.lastResult !== 'ok' && record.lastResult !== 'failed' && record.lastResult !== 'credential-rejected' && record.lastResult !== 'halted') return null;
  if (typeof record.consecutiveFailures !== 'number' || !Number.isSafeInteger(record.consecutiveFailures) || record.consecutiveFailures < 0) return null;
  if (record.reason !== undefined && typeof record.reason !== 'string') return null;
  if (record.resumesAt !== undefined && typeof record.resumesAt !== 'string') return null;
  return record as ListenerHealthRecord;
}

/**
 * One listener's state as status shows it, joined from the lease and the health file.
 *
 * `credential-rejected` is a listener that stopped because the provider refused its credential; it
 * stays stopped until the operator sets a new one. `halted` is a listener the provider stopped
 * for another reason a relaunch cannot fix, named in `reason`. `degraded` is a live listener whose
 * polls or connects keep failing, or one waiting out a provider limit until `resumesAt`. A live listener whose health file is missing, unreadable or written by
 * another process reads `up` with `healthStale` true, so a missing heartbeat is never shown as a
 * healthy one.
 */
export type ListenerState =
  | { state: 'up' | 'degraded'; since: string; pid: number; failures: number | null; lastPollAt: string | null; healthStale: boolean; resumesAt: string | null }
  | { state: 'credential-rejected'; at: string }
  | { state: 'halted'; at: string; reason: string }
  | { state: 'down' };

/** Read one listener's state from its lease and its health file. Reads two files and writes nothing. */
export function readListenerState(stateRoot: string, identity: string, channel: ChannelName): ListenerState {
  const lease = readListenerHealth(stateRoot, identity, channel);
  const record = readListenerHealthRecord(stateRoot, identity, channel);
  const stopped = (found: ListenerHealthRecord): ListenerState | null => {
    if (found.lastResult === 'credential-rejected') return { state: 'credential-rejected', at: found.lastAt };
    if (found.lastResult === 'halted') return { state: 'halted', at: found.lastAt, reason: found.reason ?? 'stopped by the provider' };
    return null;
  };
  if (lease.state === 'down') return (record === null ? null : stopped(record)) ?? { state: 'down' };
  if (record === null || record.pid !== lease.pid) {
    return { state: 'up', since: lease.since, pid: lease.pid, failures: null, lastPollAt: null, healthStale: true, resumesAt: null };
  }
  // The listener ends its loop on a rejection or a halt, so a live lease beside one is a listener on its way out.
  const ended = stopped(record);
  if (ended !== null) return ended;
  const resumesAt = record.resumesAt ?? null;
  const degraded = record.consecutiveFailures >= LISTENER_DEGRADED_FAILURES || resumesAt !== null;
  return { state: degraded ? 'degraded' : 'up', since: lease.since, pid: lease.pid, failures: record.consecutiveFailures, lastPollAt: record.lastAt, healthStale: false, resumesAt };
}

/** What a listener loop reports after each poll or connect. */
export interface ListenerHealthWriter {
  /** A poll or connect that worked. */
  ok(): void;
  /** A poll or connect that failed and will be tried again. */
  failed(): void;
  /** The provider rejected the credential, so the loop is ending. */
  rejected(): void;
  /** The provider stopped the listener for another reason a relaunch cannot fix, so the loop is ending. */
  halted(reason: string): void;
  /** The listener is alive but holds off connecting until a provider limit clears at the given time. */
  waiting(resumesAt: string): void;
}

/**
 * The health writer of one listener loop. Every outcome change and every failure is written, and
 * a run of successes is written at most once a heartbeat. A write that fails never stops the
 * listener: it logs one line when writes start failing and one when they work again.
 */
export function createListenerHealthWriter(input: {
  stateRoot: string;
  identity: string;
  channel: ChannelName;
  log: (line: string) => void;
  now?: () => Date;
}): ListenerHealthWriter {
  const now = input.now ?? (() => new Date());
  const path = listenHealthFile(input.stateRoot, input.identity, input.channel);
  let failures = 0;
  let lastResult: ListenerPollResult | null = null;
  let lastWrittenAt = 0;
  let unwritable = false;

  const record = (result: ListenerPollResult, extra: { reason?: string; resumesAt?: string } = {}): void => {
    const at = now();
    if (result === 'ok' && lastResult === 'ok' && at.getTime() - lastWrittenAt < LISTENER_HEALTH_HEARTBEAT_MS) return;
    // A waiting record is not a success, so the next success always writes over it.
    lastResult = extra.resumesAt === undefined ? result : null;
    const health: ListenerHealthRecord = { schemaVersion: 1, pid: process.pid, lastResult: result, lastAt: at.toISOString(), consecutiveFailures: failures, ...extra };
    try {
      writeStateFile(path, health);
      lastWrittenAt = at.getTime();
      if (unwritable) input.log(`bots: ${input.channel} health file writes again at ${path}`);
      unwritable = false;
    } catch (error: unknown) {
      // Force the next success to try again rather than wait out a heartbeat it never wrote.
      lastResult = null;
      if (!unwritable) input.log(`bots: ${input.channel} health file did not write at ${path}: ${(error as NodeJS.ErrnoException | null)?.code ?? String(error)}`);
      unwritable = true;
    }
  };

  return {
    ok(): void {
      failures = 0;
      record('ok');
    },
    failed(): void {
      failures += 1;
      record('failed');
    },
    rejected(): void {
      record('credential-rejected');
    },
    halted(reason: string): void {
      record('halted', { reason });
    },
    waiting(resumesAt: string): void {
      record('failed', { resumesAt });
    },
  };
}

// ───────────────────────────────────────────────────────────────────
// 8. LAST INBOUND AND THE WHATSAPP WINDOW
// ───────────────────────────────────────────────────────────────────

/** How long a WhatsApp chat may be sent free text after its last inbound message: the provider's 24 hour customer service window. */
export const WHATSAPP_WINDOW_MS = 24 * 60 * 60 * 1000;

/** The instant one chat last wrote to this host, kept so a send knows whether the chat's window is open. */
export interface LastInboundRecord {
  schemaVersion: 1;
  channel: ChannelName;
  chatId: string;
  lastInboundAt: string;
}

/**
 * The last inbound file of one chat. The chat id is hashed, so no provider id
 * reaches a path. Creates nothing.
 */
export function lastInboundFile(stateRoot: string, identity: string, channel: ChannelName, chatId: string): string {
  return join(channelFolder(stateRoot, identity), 'inbound', channel, `${createHash('sha256').update(chatId).digest('hex')}.json`);
}

/**
 * Read the instant one chat last wrote to this host.
 *
 * @returns The instant, or null when the file is missing or does not hold one.
 */
export function readLastInbound(stateRoot: string, identity: string, channel: ChannelName, chatId: string): string | null {
  let text: string;
  try {
    text = readFileSync(lastInboundFile(stateRoot, identity, channel, chatId), 'utf8');
  } catch {
    return null;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof parsed !== 'object' || parsed === null) return null;
  const record = parsed as Partial<LastInboundRecord>;
  if (typeof record.lastInboundAt !== 'string') return null;
  if (Number.isNaN(Date.parse(record.lastInboundAt))) return null;
  return record.lastInboundAt;
}

/**
 * Record that a chat wrote to this host at one instant.
 *
 * The later instant is kept, so a redelivered or older message never moves the
 * instant back and never shortens the window a send reads.
 */
export function recordLastInbound(stateRoot: string, identity: string, channel: ChannelName, chatId: string, at: Date): void {
  const stored = readLastInbound(stateRoot, identity, channel, chatId);
  if (stored !== null && Date.parse(stored) >= at.getTime()) return;
  ensureChannelState(stateRoot, identity);
  const record: LastInboundRecord = { schemaVersion: 1, channel, chatId, lastInboundAt: at.toISOString() };
  writeStateFile(lastInboundFile(stateRoot, identity, channel, chatId), record);
}

/** Whether one WhatsApp chat may be sent free text now. A chat with no recorded inbound reads as unknown, so the provider decides. */
export type ChatWindow = { state: 'open'; until: string } | { state: 'closed'; since: string } | { state: 'unknown' };

/**
 * Read whether one WhatsApp chat may be sent free text now, from the instant
 * the chat last wrote. A chat with no recorded inbound reads as unknown, so the
 * provider decides rather than the runtime refusing a send it cannot judge.
 * Reads one file and writes nothing.
 */
export function whatsappWindow(stateRoot: string, identity: string, chatId: string, now: Date): ChatWindow {
  const last = readLastInbound(stateRoot, identity, 'whatsapp', chatId);
  if (last === null) return { state: 'unknown' };
  const until = Date.parse(last) + WHATSAPP_WINDOW_MS;
  if (now.getTime() < until) return { state: 'open', until: new Date(until).toISOString() };
  return { state: 'closed', since: new Date(until).toISOString() };
}

// ───────────────────────────────────────────────────────────────────
// 9. REPLY TABLE
// ───────────────────────────────────────────────────────────────────

/**
 * Every reply a channel sends of its own, plus the link code line the host
 * prints. None carries bot-authored text, so none needs the secret-literal
 * check. M07 takes the 1-based choice number or the word YES or NO, or null for
 * an answer in the person's own words, which it never repeats. M12 counts down
 * from 4 to 1. M13 rounds the seconds up and never prints 0. M14 names the
 * linked actor, never a display name. M24 names the linked actor the same way,
 * and it answers a run start where M14 answers an answer.
 */
export const REPLIES = Object.freeze({
  M07: (f: { choice: string | null; itemId: string; actor: string }) => `Answer ${f.choice === null ? '' : `${f.choice} `}recorded for item ${f.itemId} by ${f.actor}. The run resumes.`,
  M08: (f: { itemId: string }) => `Item ${f.itemId} already has this answer. Nothing changed.`,
  M09: (f: { channel: string; code: string }) => `bots: ${f.channel} link code ${f.code}, valid for 5 minutes`,
  M10: (f: { actor: string }) => `Linked. This chat now answers as ${f.actor}.`,
  M11: (f: { channel: string }) => `This chat is not linked. Ask the operator to run bots channel link ${f.channel} on the host, then send the code here.`,
  M12: (f: { codesLeft: number }) => `That code did not match. ${f.codesLeft} more wrong codes lock this chat for 300 seconds.`,
  M13: (f: { seconds: number }) => `This chat is locked for ${Math.max(1, Math.ceil(f.seconds))} more seconds after five wrong codes.`,
  M14: (f: { actor: string }) => `${f.actor} is not an owner or member of this host's roster, so the answer was not recorded.`,
  M15: (f: { itemId: string; instant: string }) => `Item ${f.itemId} expired at ${f.instant}, so the answer was not recorded.`,
  M16: () => 'Approvals are not taken in a group chat. Answer in a direct chat with the bot.',
  M17: () => 'The host has no roster, so answers from a chat are refused. The operator runs bots channel roster add <name> --role owner.',
  M18: (f: { itemId: string; instant: string }) => `Item ${f.itemId} was already answered at ${f.instant} from another surface. Your answer was not recorded.`,
  M19: (f: { itemId: string }) => `Item ${f.itemId} is being answered elsewhere right now. Send your answer again in a few seconds.`,
  M20: (f: { highest: number; numbersOnly?: boolean }) => (f.numbersOnly === true ? `Reply with a number from 1 to ${f.highest}, or answer on the host.` : `Reply with a number from 1 to ${f.highest}, or NO.`),
  M24: (f: { actor: string }) => `${f.actor} is not an owner or member of this host's roster, so no run was started.`,
});

/** The id of one reply in the table. */
export type ReplyId = keyof typeof REPLIES;

/**
 * The line a chat is sent once its message is queued as a run, so the
 * person knows it arrived before the run's own reply. It names neither the
 * bot nor the request.
 */
export const RUN_RECEIPT_REPLY = 'Received, run started.';

/** What did not happen when a chat used a verb its channel lacks, as the refusal line ends. */
const VERB_REFUSED_OUTCOME: Readonly<Record<ChannelVerb, string>> = Object.freeze({
  answer: 'the answer was not recorded',
  start: 'no run was started',
  chat: 'the message was not taken',
});

/**
 * The line a chat gets when it uses a verb its channel's tier lacks. It names
 * the channel and the verb, so the person knows the channel was refused and
 * not the actor, whom the roster never got to judge.
 */
export function verbRefusedReply(f: { channel: string; verb: ChannelVerb }): string {
  return `This ${f.channel} chat lacks the ${f.verb} verb, so ${VERB_REFUSED_OUTCOME[f.verb]}.`;
}

/**
 * The line a press gets from a chat that does not hold the prompt. One chat
 * holds each prompt, so the press answers nothing, and the line says where
 * the prompt is open instead of leaving the button silent. Once that chat's
 * entry is gone, a press here answers the item again.
 */
export function promptOpenElsewhereReply(f: { channel: ChannelName; sameChannel: boolean }): string {
  const where = f.sameChannel ? `another ${f.channel} chat` : f.channel;
  return `This prompt is open in ${where}, so this press was not recorded. Answer it there.`;
}

/** The line a chat gets when it says yes to an action its message did not show whole. The question stays open. */
export function yesNotTakenReply(f: { itemId: string; numbersOnly: boolean }): string {
  return `A yes to item ${f.itemId} is not taken in this chat, because it did not show everything. Nothing was approved. Open the app to say yes. Answer ${f.numbersOnly ? '1' : 'NO'} to refuse.`;
}

/** The line a chat gets when its own words could not be stored as an answer. The question stays open. */
export function wordsNotTakenReply(f: { itemId: string; why: 'too-long' | 'secret' }): string {
  const why = f.why === 'too-long' ? 'it is too long' : 'it holds a stored secret';
  return `Your answer to item ${f.itemId} was not recorded, because ${why}. Send another one.`;
}

/**
 * The line a chat is sent the first time it sends something that is not
 * text, a photo, a file or a voice note, so the message is not dropped in
 * silence. A chat is told once, never on every attachment.
 */
export const ATTACHMENTS_REPLY = 'Attachments are not supported yet. Send the message as text.';

/**
 * The line an answered prompt is rewritten to end with, so the chat shows who answered and how.
 * It is not in the reply table, because it is never sent as a message of its own.
 */
export function answeredPromptLine(f: { answer: string; actor: string | null; surface: string | null }): string {
  // The answer is free text, so it is flattened to one line and held to 120 code points, the bound a grant's action uses.
  const shown = [...f.answer.replace(/\s+/g, ' ').trim()];
  const answer = shown.length > 120 ? `${shown.slice(0, 119).join('')}…` : shown.join('');
  const where = f.surface === 'terminal'
    ? ' from the terminal'
    : f.surface !== null && f.surface.startsWith('channel:')
      ? ` from ${f.surface.slice('channel:'.length)}`
      : '';
  return `Answered ${answer} by ${f.actor ?? 'an unnamed operator'}${where}.`;
}
