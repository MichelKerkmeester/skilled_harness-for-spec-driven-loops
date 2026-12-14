// ───────────────────────────────────────────────────────────────────
// MODULE: Telegram Channel Transport
// ───────────────────────────────────────────────────────────────────
//
// `bots channel listen telegram` runs this transport, and a long poll is the
// whole inbound path, so it needs no public URL and no local daemon. Every
// network call is injected, so a test replays a recorded exchange and no test
// reaches the network.
//
// The token is read from the vault inside each call that needs it and held in
// a local of that call only, so no field, no state file, no queue entry and no
// log line carries it. Every URL and every error message that leaves the
// module passes through the redaction helper, so a URL reads bot<redacted>
// where the token was.
//
// A press is answered on receipt so the person's client stops its spinner, and
// that answer confirms nothing because the offset alone confirms the update. A
// press that carries an action id then takes the same pipeline as a typed line,
// so the link check decides whether it reaches a handler.
//
// A typed line that starts a run is answered with the receipt line and
// Telegram's typing action, so the chat sees at once that it arrived.
//
// A typed line that starts a run is stored in its chat's conversation before
// it is queued, and the drain renders that conversation when the run starts,
// so the bot answers with the chat's own history in view. A forum topic is a
// conversation of its own, and its replies are posted into the topic.
//
// An answered prompt is rewritten in place with editMessageText, so the chat
// shows who answered and how and the keyboard is gone.
//
// A Markdown part goes out in the HTML parse mode, each chunk rendered on its
// own so no tag spans two messages, and a chunk the provider cannot parse goes
// out once more as plain text. A file part is uploaded with sendDocument after
// the file passes the attachments check.

import { answerItem } from './answer.js';
import { actionIdFor, answerFromChat, notApproverReply } from './channel-approval.js';
import { CHANNEL_OFFLINE, errorCodeOf, isPreConnectCode, SEND_TIMEOUT_MS } from './channel-errors.js';
import { FILE_SIZE_MAX, readSendableFile, renderMarkdown, stripMarkdown, uploadTimeoutMs } from './channel-format.js';
import { mayStartFromChat, pairChat, resolveLink } from './channel-link.js';
import { chatTarget, enqueueChannel, listQueueEntries, replyKey } from './channel-queue.js';
import { ATTACHMENTS_REPLY, CAPABILITY_MATRIX, CHANNEL_DESCRIPTORS, checkDeclared, claimAttachmentNotice, createChatPacer, createListenerHealthWriter, cursorParts, landedUnrecorded, readSeenRecord, redactToken, REPLIES, RUN_RECEIPT_REPLY, verbRefusedReply, writeSeenRecord } from './channel.js';
import { addressedBot, channelConversationId, CHAT_SOURCE, cleanMessageText, removeConversation, RESET_REPLY, resetCommand, storeChannelMessage } from './conversation.js';
import { createListenerBackoff } from './listener-backoff.js';
import { raiseListenerRejection } from './needs-you.js';
import { enqueueFromCheckout } from './request-queue.js';
import { resolveSecret } from './secrets.js';

import type { PartForm } from './channel-format.js';
import type { SendErrorWithWait } from './channel-queue.js';
import type { ListenerRejection } from './needs-you.js';
import type { SecretStoreOptions } from './secrets.js';
import type {
  ChannelAdapter,
  ChannelCapabilities,
  ChannelDescriptor,
  ChannelInbound,
  ChannelOutboundIntent,
  ChannelSendResult,
  ChannelSink,
  ChannelStatus,
  ConfiguredChannel,
  SendCursor,
} from './channel.js';

// ───────────────────────────────────────────────────────────────────
// 1. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The provider base every call is posted under. A trailing slash is trimmed, so a caller may pass either form. */
export const TELEGRAM_API_BASE = 'https://api.telegram.org';

/** The long-poll timeout in seconds, so the provider holds the call open instead of the loop spinning. */
export const TELEGRAM_POLL_TIMEOUT_S = 30;

/** The update kinds the poll asks for. A press is listed so the provider keeps it, because a press is an event once it carries an action id. */
export const TELEGRAM_ALLOWED_UPDATES: readonly string[] = Object.freeze(['message', 'callback_query']);

/** How long the loop waits after the first failed poll of a row, so a provider outage is not a busy loop. Each further failure doubles it up to the shared cap. */
export const TELEGRAM_POLL_RETRY_MS = 5_000;

/** How long the loop waits after a conflict, which a second listener causes and a short wait resolves. */
export const TELEGRAM_CONFLICT_RETRY_MS = 2_000;

/** The most UTF-8 bytes one message may carry, counted in bytes because the provider counts bytes. */
export const TELEGRAM_CHUNK_BYTES = 4096;

/** The most characters a document caption may carry. */
export const TELEGRAM_CAPTION_CHARS = 1024;

/** The descriptions of a 400 that refuse a message's markup, so its chunk may go out once more as plain text. */
const TELEGRAM_PARSE_REFUSAL = /can't parse entities|can't find end of the entity|unsupported start tag|unexpected end tag/i;

/** The descriptions of a 400 that refuse a message's rich form and post nothing: its markup, its keyboard or its length. */
const TELEGRAM_FORM_REFUSAL = /can't parse entities|can't find end of the entity|unsupported start tag|unexpected end tag|BUTTON_DATA_INVALID|BUTTON_URL_INVALID|reply markup|REPLY_MARKUP|message is too long|MESSAGE_TOO_LONG/i;

/**
 * The line a chat is sent when it names no bot this host runs. It names
 * neither the address tried nor the bots this host runs, so a stranger learns
 * nothing about the roster.
 */
export const BOT_UNKNOWN_REPLY = 'This message names no bot this host runs. Start it with @ and the bot id, for example @digest Which channel?';

// ───────────────────────────────────────────────────────────────────
// 2. INJECTED I/O
// ───────────────────────────────────────────────────────────────────

/** What one HTTP call returned, the part of a fetch Response a transport reads. */
export interface FetchResponseLike {
  status: number;
  headers: { get(name: string): string | null };
  text(): Promise<string>;
}

/** The one fetch call shape a transport makes. */
export type FetchLike = (
  url: string,
  init: { method: 'POST'; headers: Record<string, string>; body: string; signal?: AbortSignal },
) => Promise<FetchResponseLike>;

/** The one multipart call shape a file upload makes. The body is a form, so its content type and boundary are set by the call itself. */
export type UploadLike = (
  url: string,
  init: { method: 'POST'; headers: Record<string, string>; body: FormData; signal?: AbortSignal },
) => Promise<FetchResponseLike>;

/** What a start probe found, so the listen verb prints one line and picks one exit. */
export type ProbeResult =
  | { ok: true; name: string }
  | { ok: false; kind: 'secret'; reason: string; detail?: string }
  | { ok: false; kind: 'rejected'; detail: string }
  | { ok: false; kind: 'failed'; detail: string };

// ───────────────────────────────────────────────────────────────────
// 3. TYPES
// ───────────────────────────────────────────────────────────────────

/** Everything the transport reads from its caller, so it holds no path, no clock and no network of its own. */
export interface TelegramTransportOptions {
  stateRoot: string;
  identity: string;
  checkoutRoot: string;
  /** The vault name of the bot token, the channel config entry's secret. */
  secretName: string;
  env?: NodeJS.ProcessEnv;
  resolveEnv?: NodeJS.ProcessEnv;
  /** The Skilled tree a confirmed skill proposal installs into, the one bots skill propose read. Absent means the tree this runtime ships in. */
  skilledTree?: string;
  secretOptions?: SecretStoreOptions;
  fetch?: FetchLike;
  /** The multipart call a file upload makes. Defaults to the global fetch. */
  upload?: UploadLike;
  /** Roots beside the identity's attachments folder a file part may be read from. None opens the rest of the state root. */
  fileRoots?: readonly string[];
  sleep?: (ms: number) => Promise<void>;
  now?: () => Date;
  log?: (line: string) => void;
  /** Defaults to TELEGRAM_API_BASE. A test passes its own. */
  apiBase?: string;
  /** How long one send or edit waits for the provider. Defaults to SEND_TIMEOUT_MS. */
  sendTimeoutMs?: number;
}

/** What one poll did. */
export type PollResult =
  | { ok: true; updates: number; emitted: number }
  | { ok: false; reason: 'poll-conflict' | 'poll-failed' | 'poll-rejected'; detail: string };

/** The Telegram adapter, with the probe and the single poll a test drives without a loop. */
export interface TelegramTransport extends ChannelAdapter {
  /** Resolve the token, clear any webhook, then call getMe once. */
  probe(): Promise<ProbeResult>;
  /** One getUpdates call and every update it returned, in order. */
  pollOnce(): Promise<PollResult>;
  /** The offset the next getUpdates sends. */
  offset(): number;
  /** Why the loop stopped on a rejected token, or null while it has not. */
  rejection(): ListenerRejection | null;
}

/** The channel name every record this transport writes carries. */
const CHANNEL: ConfiguredChannel = 'telegram';

/** One inbound event the pipeline takes, normalised from the provider's own shape. */
interface InboundEvent {
  /** The seen-record id, `update:<update_id>` here. */
  messageId: string;
  /** The provider chat id, as a string. */
  chatId: string;
  /** The forum topic the message was sent in, as a string, or null outside a topic. */
  threadId: string | null;
  isGroup: boolean;
  /** The provider-asserted sender id, as a string. */
  senderId: string;
  /** The typed text, '' on a press. */
  text: string;
  /** The button's action id on a press, null on a typed line. */
  actionId: string | null;
  timestampUnixMs: number;
  raw: unknown;
}

/** The fields of one provider body this transport reads. */
interface TelegramBody {
  ok?: unknown;
  error_code?: unknown;
  description?: unknown;
  parameters?: { retry_after?: unknown };
  result?: unknown;
}

/** The fields of one update this transport reads. */
interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
  callback_query?: TelegramCallbackQuery;
}

/** The fields of one message this transport reads. */
interface TelegramMessage {
  chat?: { id?: unknown; type?: unknown };
  from?: { id?: unknown };
  text?: unknown;
  date?: unknown;
  message_thread_id?: unknown;
  is_topic_message?: unknown;
  photo?: unknown;
  document?: unknown;
  video?: unknown;
  voice?: unknown;
  audio?: unknown;
  animation?: unknown;
  video_note?: unknown;
  sticker?: unknown;
  location?: unknown;
  contact?: unknown;
}

/** The message fields that carry an attachment, so a message holding any of them is answered once per chat. */
const TELEGRAM_ATTACHMENT_FIELDS: readonly (keyof TelegramMessage)[] = ['photo', 'document', 'video', 'voice', 'audio', 'animation', 'video_note', 'sticker', 'location', 'contact'];

/** The fields of the message a press answers, the part of a callback query this transport reads. */
interface TelegramCallbackMessage {
  chat?: { id?: unknown; type?: unknown };
  date?: number;
}

/** The fields of one callback query this transport reads, the press a button sends back. */
interface TelegramCallbackQuery {
  id: string;
  from: { id?: unknown };
  message?: TelegramCallbackMessage;
  data?: unknown;
}

/**
 * What one call returned. A body that reads is either ok or refused, and a
 * body that does not read is told apart from a call that never arrived.
 */
type CallResult =
  | { kind: 'ok'; status: number; body: TelegramBody }
  | { kind: 'refused'; status: number; body: TelegramBody; retryAfterMs: number | null }
  | { kind: 'unreadable'; status: number; retryAfterMs: number | null }
  | { kind: 'transport'; message: string; code: string | null };

/** A call that did not succeed, the only result a probe line or a send error is built from. */
type CallFailure = Exclude<CallResult, { kind: 'ok' }>;

// ───────────────────────────────────────────────────────────────────
// 4. CHUNKS, LABELS AND BODY READING
// ───────────────────────────────────────────────────────────────────

/**
 * Cut one text into the chunks a message may carry, each at most `limit`
 * UTF-8 bytes.
 *
 * The walk counts one code point at a time, so a chunk never ends inside a
 * code point and a character outside the basic plane is never split. No
 * newline is looked for, because the provider counts bytes and a cut at a
 * newline would still have to respect the byte cap. An empty text is one empty
 * chunk, because a send of nothing still has to produce a receipt.
 */
export function splitUtf8Bytes(text: string, limit: number): string[] {
  const chunks: string[] = [];
  let chunk = '';
  let bytes = 0;
  for (const cp of text) {
    const size = Buffer.byteLength(cp, 'utf8');
    if (bytes + size > limit && chunk !== '') {
      chunks.push(chunk);
      chunk = '';
      bytes = 0;
    }
    chunk += cp;
    bytes += size;
  }
  chunks.push(chunk);
  return chunks;
}

/**
 * Join one message and the line that ends it within `limit` UTF-8 bytes.
 *
 * Code points are dropped from the start of the message and never from the line, so the line
 * always arrives whole and no character is split.
 */
export function fitUtf8Head(message: string, suffix: string, limit: number): string {
  const room = limit - Buffer.byteLength(suffix, 'utf8');
  if (room <= 0) return suffix;
  const points = [...message];
  let bytes = Buffer.byteLength(message, 'utf8');
  let start = 0;
  while (bytes > room && start < points.length) {
    bytes -= Buffer.byteLength(points[start], 'utf8');
    start += 1;
  }
  return `${points.slice(start).join('')}${suffix}`;
}

/**
 * The label of each button a prompt draws.
 *
 * A yes and no prompt keeps the two words, because the words are the answer.
 * Every other prompt numbers its choices with two spaces after the number, so
 * the number a person reads is the number a typed reply sends and the two
 * spaces keep the label clear of the number at a glance.
 */
export function buttonLabels(choices: readonly string[]): string[] {
  if (choices.length === 2 && choices[0] === 'YES' && choices[1] === 'NO') return [...choices];
  return choices.map((choice, index) => `${index + 1}  ${choice}`);
}

/** Read one JSON value as an object, or null when it is not one. */
function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

// ───────────────────────────────────────────────────────────────────
// 5. THE TRANSPORT
// ───────────────────────────────────────────────────────────────────

/** Whether a chat id names a group: Telegram gives every group and supergroup a negative id and every person a positive one. */
function isGroupChat(chatId: string): boolean {
  return chatId.trim().startsWith('-');
}

/**
 * Build the Telegram transport.
 *
 * Every effect is injected, so a test drives the whole poll, the whole inbound
 * pipeline and the whole send with no network and no clock. The transport
 * holds only what a running listener owns: the sink, the offset, whether it is
 * running and the controller of the poll in flight.
 */
export function createTelegramTransport(options: TelegramTransportOptions): TelegramTransport {
  const apiBase = (options.apiBase ?? TELEGRAM_API_BASE).replace(/\/+$/, '');
  const fetchImpl = options.fetch ?? (globalThis.fetch as unknown as FetchLike);
  const uploadImpl = options.upload ?? (globalThis.fetch as unknown as UploadLike);
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const now = options.now ?? (() => new Date());
  const log = options.log ?? ((line: string) => { process.stderr.write(`${line}\n`); });
  const secretOptions = options.secretOptions ?? {};
  const sendTimeoutMs = options.sendTimeoutMs ?? SEND_TIMEOUT_MS;
  // One pacer per transport, so the chunks of one message and the next message to the same chat share one spacing.
  const pacer = createChatPacer(CHANNEL_DESCRIPTORS.telegram, { sleep, now });

  let running = false;
  let startedAt: string | null = null;
  // A poll before start has nowhere to deliver, so the field starts as a sink that drops and start replaces it.
  let sink: ChannelSink = { push: () => {} };
  let nextOffset = 0;
  let controller: AbortController | null = null;
  let rejected: ListenerRejection | null = null;

  // ─── the call ───

  /** The URL of one call as any text that leaves the module shows it. */
  const shownUrl = (method: string, token: string): string => redactToken(`${apiBase}/bot${token}/${method}`, token);

  /** The wait the provider named on a refusal, in milliseconds, or null when it named none. */
  const retryAfterMsOf = (body: TelegramBody | null, header: string | null): number | null => {
    const seconds = body?.parameters?.retry_after;
    if (typeof seconds === 'number') return seconds * 1000;
    if (header !== null && header.trim() !== '') {
      const parsed = Number(header);
      if (Number.isFinite(parsed)) return parsed * 1000;
    }
    return null;
  };

  /** Whether a result carries one status, read from the HTTP status or from the body's own error code. */
  const isStatus = (result: CallResult, code: number): boolean =>
    result.kind !== 'transport' && (result.status === code || (result.kind === 'refused' && result.body.error_code === code));

  /**
   * One provider call.
   *
   * The body is always read as text and then parsed, so a body that cannot be
   * read is told apart from a body that reads and refuses. The token is a
   * parameter of this call and is never stored.
   */
  const call = async (
    method: string,
    token: string,
    payload: Record<string, unknown>,
    signal?: AbortSignal,
  ): Promise<CallResult> => {
    const init: { method: 'POST'; headers: Record<string, string>; body: string; signal?: AbortSignal } = {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    };
    if (signal !== undefined) init.signal = signal;

    let response: FetchResponseLike;
    try {
      response = await fetchImpl(`${apiBase}/bot${token}/${method}`, init);
    } catch (error: unknown) {
      return { kind: 'transport', message: error instanceof Error ? error.message : String(error), code: errorCodeOf(error) };
    }
    return settle(response);
  };

  /** One multipart provider call, read the same way as a JSON one. */
  const uploadCall = async (method: string, token: string, form: FormData, signal: AbortSignal): Promise<CallResult> => {
    let response: FetchResponseLike;
    try {
      response = await uploadImpl(`${apiBase}/bot${token}/${method}`, { method: 'POST', headers: {}, body: form, signal });
    } catch (error: unknown) {
      return { kind: 'transport', message: error instanceof Error ? error.message : String(error), code: errorCodeOf(error) };
    }
    return settle(response);
  };

  /** Read one provider answer: the body as text, then as JSON, so a body that cannot be read is told apart from one that refuses. */
  const settle = async (response: FetchResponseLike): Promise<CallResult> => {
    let text: string;
    try {
      text = await response.text();
    } catch {
      return { kind: 'unreadable', status: response.status, retryAfterMs: retryAfterMsOf(null, response.headers.get('retry-after')) };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return { kind: 'unreadable', status: response.status, retryAfterMs: retryAfterMsOf(null, response.headers.get('retry-after')) };
    }

    const body = (asRecord(parsed) ?? {}) as TelegramBody;
    if (response.status === 200 && body.ok === true) return { kind: 'ok', status: response.status, body };
    return {
      kind: 'refused',
      status: response.status,
      body,
      retryAfterMs: retryAfterMsOf(body, response.headers.get('retry-after')),
    };
  };

  // ─── the probe ───

  /** The probe line for a call that did not succeed, with the method, the status and the shown URL. */
  const probeFailure = (method: string, result: CallFailure, token: string): ProbeResult => {
    const url = shownUrl(method, token);
    if (result.kind === 'transport') {
      return { ok: false, kind: 'failed', detail: redactToken(`${method} failed at ${url}: ${result.message}`, token) };
    }
    if (isStatus(result, 401)) {
      return { ok: false, kind: 'rejected', detail: redactToken(`${method} rejected with HTTP ${result.status} at ${url}`, token) };
    }
    return { ok: false, kind: 'failed', detail: redactToken(`${method} failed: HTTP ${result.status} at ${url}`, token) };
  };

  // The bot account's own username, learned from the probe, so a `/reset@<name>` meant for another bot in a group is told apart.
  let ownName: string | null = null;

  const probe = async (): Promise<ProbeResult> => {
    const secret = resolveSecret(options.stateRoot, options.identity, options.secretName, secretOptions);
    if (!secret.ok) {
      return secret.detail === undefined
        ? { ok: false, kind: 'secret', reason: secret.reason }
        : { ok: false, kind: 'secret', reason: secret.reason, detail: secret.detail };
    }
    const token = secret.value;

    // This build polls and never registers a webhook, so a webhook another host left is cleared before the first poll.
    const cleared = await call('deleteWebhook', token, { drop_pending_updates: false });
    if (cleared.kind !== 'ok') return probeFailure('deleteWebhook', cleared, token);

    const me = await call('getMe', token, {});
    if (me.kind !== 'ok') return probeFailure('getMe', me, token);

    const result = asRecord(me.body.result);
    const username = typeof result?.username === 'string' ? result.username : '';
    ownName = username === '' ? null : username;
    return { ok: true, name: `@${username}` };
  };

  // ─── the seen record and the reply ───

  /** Write the seen record of one message, so a redelivery is recognised before the provider is told it was taken. */
  const markSeen = (messageId: string, requestId: string | null): void => {
    writeSeenRecord(options.stateRoot, options.identity, { channel: CHANNEL, messageId, requestId }, now());
  };

  /**
   * Queue one reply to one inbound message.
   *
   * A reply that cannot be queued is logged and never thrown, because the seen
   * record is already written and a throw would only lose the acknowledge.
   */
  const queueReply = (text: string | null, event: InboundEvent): void => {
    if (text === null) return;
    const queued = enqueueChannel({
      stateRoot: options.stateRoot,
      identity: options.identity,
      key: replyKey(CHANNEL, event.chatId, event.messageId),
      channel: CHANNEL,
      conversationId: event.chatId,
      text,
      chatThreadId: event.threadId,
      now: now(),
    });
    if (!queued.ok) log(`bots: ${CHANNEL} reply not queued: ${queued.reason}`);
  };

  /**
   * Take one message that is not text.
   *
   * A linked chat is told once that attachments are not supported yet, so the
   * message is not dropped in silence. Every other sender is dropped without a
   * reply, the way an unlinked press is, and a redelivery is dropped here.
   */
  const takeAttachment = (event: InboundEvent): void => {
    if (readSeenRecord(options.stateRoot, options.identity, CHANNEL, event.messageId) !== null) return;
    const link = resolveLink(options.stateRoot, options.identity, CHANNEL, event.chatId, event.senderId);
    // A damaged links file must not drop a message, so the event stays unacknowledged.
    if (!link.ok && link.reason !== 'channel-unlinked') throw new Error(`${link.reason}: ${link.detail ?? ''}`);
    const tell = link.ok && claimAttachmentNotice(options.stateRoot, options.identity, CHANNEL, event.chatId, now());
    markSeen(event.messageId, null);
    if (tell) queueReply(ATTACHMENTS_REPLY, event);
  };

  // ─── the inbound pipeline ───

  /**
   * Take one inbound event.
   *
   * Every call it makes is synchronous, so the provider is acknowledged only
   * after it returns and a throw leaves the event unacknowledged for a later
   * redelivery. The steps run in this order and no other. It also says whether
   * the event queued a run, so the caller can show a typing action.
   */
  const takeEvent = (event: InboundEvent, sink: ChannelSink): { emitted: boolean; runStarted: boolean } => {
    // P1. A redelivery is dropped here, and the caller still acknowledges it, so the provider stops resending.
    if (readSeenRecord(options.stateRoot, options.identity, CHANNEL, event.messageId) !== null) return { emitted: false, runStarted: false };

    // P2. One normalised event, so every transport reaches the same gate.
    const inbound: ChannelInbound = {
      channel: CHANNEL,
      messageId: event.messageId,
      replyToId: null,
      timestampUnixMs: event.timestampUnixMs,
      conversation: { id: event.chatId, isGroup: event.isGroup },
      sender: { id: event.senderId },
      text: event.text,
      actionId: event.actionId,
      raw: event.raw,
    };

    // P3. The link decides whether this chat may speak for an actor at all.
    const link = resolveLink(options.stateRoot, options.identity, CHANNEL, event.chatId, event.senderId);
    if (!link.ok) {
      // A damaged links file must not drop a message, so the event stays unacknowledged.
      if (link.reason !== 'channel-unlinked') throw new Error(`${link.reason}: ${link.detail ?? ''}`);

      // A sender who is not the person the chat linked, a press from an unlinked chat and a code sent from a group are all dropped in silence.
      if (link.detail === 'sender mismatch' || event.actionId !== null || event.isGroup) {
        markSeen(event.messageId, null);
        return { emitted: false, runStarted: false };
      }

      // A direct chat with no link pairs by the code it sends back.
      const pair = pairChat({
        stateRoot: options.stateRoot,
        identity: options.identity,
        channel: CHANNEL,
        chatId: event.chatId,
        senderId: event.senderId,
        text: event.text,
        isGroup: event.isGroup,
        now: now(),
      });
      if (!pair.ok) throw new Error(`${pair.reason}: ${pair.detail ?? ''}`);

      let pairReply: string | null = null;
      switch (pair.value.kind) {
        case 'linked':
          // A link completed from a group carries its warning line after the confirmation, in the one reply this message gets.
          pairReply = pair.value.warning === null ? REPLIES.M10({ actor: pair.value.link.actor }) : `${REPLIES.M10({ actor: pair.value.link.actor })}\n${pair.value.warning}`;
          break;
        case 'already-linked':
          pairReply = null;
          break;
        case 'not-a-code':
          pairReply = REPLIES.M11({ channel: CHANNEL });
          break;
        case 'wrong-code':
          pairReply = REPLIES.M12({ codesLeft: pair.value.codesLeft });
          break;
        case 'locked':
          pairReply = REPLIES.M13({ seconds: pair.value.secondsLeft });
          break;
      }

      markSeen(event.messageId, null);
      queueReply(pairReply, event);
      return { emitted: false, runStarted: false };
    }

    // P4. A linked chat reaches the answer path, which owns the reply grammar and the press.
    const actor = link.value.actor;
    const outcome = answerFromChat({
      stateRoot: options.stateRoot,
      identity: options.identity,
      channel: CHANNEL,
      conversation: inbound.conversation,
      actor,
      actionId: event.actionId,
      text: event.text,
      delivered: (itemId) =>
        listQueueEntries(options.stateRoot, options.identity).some(
          (entry) =>
            entry.itemId === itemId &&
            entry.channel === CHANNEL &&
            entry.conversationId === event.chatId &&
            entry.state === 'delivered',
        ),
      answer: ({ itemId, text }) => {
        const result = answerItem({
          checkoutRoot: options.checkoutRoot,
          skilledTree: options.skilledTree,
          itemId,
          text,
          env: options.env,
          resolveEnv: options.resolveEnv,
          actor,
          surface: `channel:${CHANNEL}`,
          now: now(),
        });
        return result.ok
          ? { ok: true, value: { status: result.value.status, itemId: result.value.itemId } }
          : { ok: false, reason: result.reason, ...(result.detail !== undefined ? { detail: result.detail } : {}) };
      },
      now: now(),
    });
    if (!outcome.ok) throw new Error(`${outcome.reason}: ${outcome.detail ?? ''}`);

    let requestId: string | null = null;
    let replyText: string | null = null;

    if (outcome.value.kind === 'reply') {
      replyText = outcome.value.text;
    } else {
      // P5. A chat message starts a run for the bot it addresses.
      const text = cleanMessageText(event.text);
      const lead = text.replace(/^\s+/, '');
      const addressed = lead.startsWith('@');
      const token = addressed ? lead.slice(1).split(/\s/)[0] : '';
      const rest = addressed ? lead.slice(1 + token.length).replace(/^\s+/, '') : '';
      const reset = resetCommand(text, ownName);

      // An empty message reaches no bot, so it leaves the request and the reply both null.
      if (text.trim() !== '') {
        const start = mayStartFromChat(options.stateRoot, options.identity, actor, CHANNEL_DESCRIPTORS[CHANNEL], 'start');
        if (start !== 'approver') {
          // A channel whose tier lacks the start verb is refused before the roster is asked.
          // An actor the roster no longer names starts no run, so nothing is queued and the chat is told why.
          // The gate runs before the address check, so the reply is the same for any address.
          replyText = start === 'roster-missing' ? REPLIES.M17() : start === 'not-approver' ? notApproverReply(options.stateRoot, options.identity, actor, REPLIES.M24({ actor }), now()) : verbRefusedReply({ channel: CHANNEL, verb: 'start' });
        } else if (reset === 'other') {
          // A reset sent to another bot account in a shared chat clears nothing here and is not answered.
        } else if (reset === 'reset') {
          // A reset removes this chat's conversation file and nothing else: memory and run records stay.
          const conversationId = channelConversationId(CHANNEL, event.chatId, event.threadId);
          if (!conversationId.ok) throw new Error(`${conversationId.reason}: ${conversationId.detail ?? ''}`);
          const removed = removeConversation(options.stateRoot, options.identity, conversationId.value);
          if (!removed.ok) throw new Error(`${removed.reason}: ${removed.detail ?? ''}`);
          replyText = RESET_REPLY;
        } else if (!addressed || token === '' || addressedBot(options.checkoutRoot, token) === null || rest.trim() === '') {
          // The reply names neither the address tried nor the bots this host runs.
          replyText = BOT_UNKNOWN_REPLY;
        } else {
          // The address names the bot by its id or its alias, and the run is queued under the id either way.
          const targetBot = addressedBot(options.checkoutRoot, token) ?? token;
          // The message is stored first, with its address kept, so the drain renders it as the last line of this chat's conversation.
          const stored = storeChannelMessage({
            checkoutRoot: options.checkoutRoot,
            stateRoot: options.stateRoot,
            identity: options.identity,
            env: options.env ?? process.env,
            channel: CHANNEL,
            chatId: event.chatId,
            threadId: event.threadId,
            platformMessageId: event.messageId,
            text,
            by: actor,
            now: now(),
          });
          if (!stored.ok) throw new Error(`${stored.reason}: ${stored.detail ?? ''}`);

          if (stored.value.kind === 'refused') {
            // A refused message leaves no line and starts no run, and the chat is told why.
            replyText = stored.value.reply;
          } else {
            const queued = enqueueFromCheckout(
              options.checkoutRoot,
              {
                kind: 'run',
                workflowId: targetBot,
                source: CHAT_SOURCE,
                eventId: stored.value.message.id,
                prompt: stored.value.block,
                origin: `channel ${CHANNEL} ${event.chatId}`,
                delivery: chatTarget(CHANNEL, event.chatId, event.threadId),
                conversationId: stored.value.conversationId,
              },
              options.resolveEnv ?? process.env,
            );
            if (!queued.ok) throw new Error(`${queued.reason}: ${queued.detail ?? ''}`);

            // A duplicate means a stop between the enqueue and the seen record, so the request already exists.
            requestId = queued.value.requestId;

            // The chat hears at once that its message started a run, ahead of the run's own reply.
            replyText = RUN_RECEIPT_REPLY;
          }
        }
      }
    }

    // P6. The seen record is written before the provider is told the event was taken.
    markSeen(event.messageId, requestId);

    // P7. A reply that cannot be queued is logged and never thrown, because the seen record is already written.
    queueReply(replyText, event);

    // P8. Only an event that reached the answer path is emitted.
    sink.push(inbound);
    return { emitted: true, runStarted: requestId !== null };
  };

  // ─── the update ───

  /**
   * Take one update.
   *
   * A typed message and a press that carries an action id are events. A
   * photo, a file, a voice note or a sticker is an attachment, answered once
   * per chat. An edited message, a bot's own message and a press that carries
   * no action id are neither, so each is acknowledged with a seen record and
   * the acknowledge never runs ahead of one.
   */
  const handleUpdate = (update: TelegramUpdate, token: string): { emitted: boolean } => {
    const messageId = `update:${update.update_id}`;
    const message = update.message;
    if (message !== undefined && typeof message.text === 'string') {
      const chat = message.chat;
      const event: InboundEvent = {
        messageId,
        chatId: String(chat?.id ?? ''),
        // Only a forum topic message is a thread: a plain reply in a group carries no topic of its own.
        threadId: message.is_topic_message === true && typeof message.message_thread_id === 'number' ? String(message.message_thread_id) : null,
        isGroup: chat?.type !== 'private',
        senderId: String(message.from?.id ?? chat?.id ?? ''),
        text: message.text,
        actionId: null,
        timestampUnixMs: (typeof message.date === 'number' ? message.date : 0) * 1000,
        raw: update,
      };
      const taken = takeEvent(event, sink);
      // A chat whose message started a run is shown the typing action once, for the few seconds Telegram keeps it. It is a courtesy, so a failed call is ignored.
      if (taken.runStarted) {
        const typing: Record<string, unknown> = { chat_id: event.chatId, action: 'typing' };
        if (event.threadId !== null) typing.message_thread_id = Number(event.threadId);
        void call('sendChatAction', token, typing).catch(() => {});
      }
      return { emitted: taken.emitted };
    }

    if (message !== undefined && TELEGRAM_ATTACHMENT_FIELDS.some((field) => message[field] !== undefined)) {
      const chat = message.chat;
      takeAttachment({
        messageId,
        chatId: String(chat?.id ?? ''),
        threadId: message.is_topic_message === true && typeof message.message_thread_id === 'number' ? String(message.message_thread_id) : null,
        isGroup: chat?.type !== 'private',
        senderId: String(message.from?.id ?? chat?.id ?? ''),
        text: '',
        actionId: null,
        timestampUnixMs: (typeof message.date === 'number' ? message.date : 0) * 1000,
        raw: update,
      });
      return { emitted: false };
    }

    /**
     * A press is answered on receipt, before the link check, so the person's
     * client stops its spinner even when the press is dropped. That answer
     * confirms nothing, because the offset alone confirms the update.
     */
    const cq = update.callback_query;
    if (cq !== undefined && cq.message !== undefined && cq.message.chat !== undefined) {
      void call('answerCallbackQuery', token, { callback_query_id: cq.id }).catch(() => {});

      const event: InboundEvent = {
        messageId,
        chatId: String(cq.message.chat.id),
        threadId: null,
        isGroup: cq.message.chat.type !== 'private',
        senderId: String(cq.from.id),
        text: '',
        actionId: typeof cq.data === 'string' ? cq.data : null,
        timestampUnixMs: (cq.message.date ?? 0) * 1000,
        raw: update,
      };

      // A press that carries no action id has nothing to answer, so it is acknowledged and dropped like any other non-event.
      if (event.actionId === null) {
        markSeen(messageId, null);
        return { emitted: false };
      }

      // The link check inside the pipeline is the press check, so a press from an unlinked chat or from a sender who is not the linked one reaches no handler.
      return takeEvent(event, sink);
    }

    markSeen(messageId, null);
    return { emitted: false };
  };

  // ─── the poll ───

  const pollOnce = async (): Promise<PollResult> => {
    const secret = resolveSecret(options.stateRoot, options.identity, options.secretName, secretOptions);
    if (!secret.ok) {
      return {
        ok: false,
        reason: 'poll-failed',
        detail: secret.detail === undefined ? secret.reason : `${secret.reason}: ${secret.detail}`,
      };
    }
    const token = secret.value;

    const poll = new AbortController();
    controller = poll;
    try {
      const result = await call(
        'getUpdates',
        token,
        { offset: nextOffset, timeout: TELEGRAM_POLL_TIMEOUT_S, allowed_updates: [...TELEGRAM_ALLOWED_UPDATES] },
        poll.signal,
      );

      if (result.kind === 'transport') {
        // A poll the stop aborted is the loop ending, not a failure.
        if (poll.signal.aborted) return { ok: true, updates: 0, emitted: 0 };
        return {
          ok: false,
          reason: 'poll-failed',
          detail: redactToken(`getUpdates failed at ${shownUrl('getUpdates', token)}: ${result.message}`, token),
        };
      }

      if (result.kind !== 'ok') {
        // The probe's own check, so a token revoked while the loop runs is told apart from an outage the same way.
        if (isStatus(result, 401)) {
          return {
            ok: false,
            reason: 'poll-rejected',
            detail: redactToken(`getUpdates rejected with HTTP ${result.status} at ${shownUrl('getUpdates', token)}`, token),
          };
        }
        if (isStatus(result, 409)) {
          return {
            ok: false,
            reason: 'poll-conflict',
            detail: redactToken(`getUpdates conflict at ${shownUrl('getUpdates', token)}`, token),
          };
        }
        return {
          ok: false,
          reason: 'poll-failed',
          detail: redactToken(`getUpdates failed: HTTP ${result.status} at ${shownUrl('getUpdates', token)}`, token),
        };
      }

      const updates = Array.isArray(result.body.result) ? result.body.result : [];
      let emitted = 0;
      for (const raw of updates) {
        const update = raw as TelegramUpdate;
        try {
          if (handleUpdate(update, token).emitted) emitted += 1;
        } catch (error: unknown) {
          const message = error instanceof Error ? error.message : String(error);
          return {
            ok: false,
            reason: 'poll-failed',
            detail: redactToken(`update ${update.update_id} not taken: ${message}`, token),
          };
        }
        // The offset moves past an update only after its handling returned, and past a duplicate the seen record dropped.
        nextOffset = Math.max(nextOffset, update.update_id + 1);
      }
      return { ok: true, updates: updates.length, emitted };
    } finally {
      if (controller === poll) controller = null;
    }
  };

  // ─── the send ───

  /**
   * The error one failed send reports.
   *
   * A transport error, a timeout, a server error and an unreadable body each
   * mean the provider may have taken the message, so each sets
   * sentBeforeError. The one exception is a pre-connect failure before any
   * chunk landed: nothing left the host, so the queue keeps the entry. A rate
   * limit is the one error worth retrying, and it carries the wait the
   * provider named. Every other refusal sets both flags false, and an earlier
   * chunk that landed makes sentBeforeError true whatever the later error is,
   * unless the caller's cursor recorded it, which `landed` then reads false.
   */
  const sendError = (result: CallFailure, token: string, landed: boolean, method = 'sendMessage'): SendErrorWithWait => {
    const url = shownUrl(method, token);
    const rejected = (kind: string, status: number, retryable: boolean, sentBeforeError: boolean): SendErrorWithWait => ({
      kind,
      message: redactToken(`Telegram ${method} rejected with HTTP ${status} at ${url}`, token),
      unsupported: false,
      retryable,
      sentBeforeError,
    });

    if (result.kind === 'transport') {
      if (!landed && isPreConnectCode(result.code)) {
        return {
          kind: CHANNEL_OFFLINE,
          message: redactToken(`Telegram ${method} could not reach ${url}: ${result.message} (${result.code})`, token),
          unsupported: false,
          retryable: false,
          sentBeforeError: false,
        };
      }
      return {
        kind: 'transport-error',
        message: redactToken(`Telegram ${method} failed at ${url}: ${result.message}`, token),
        unsupported: false,
        retryable: false,
        sentBeforeError: true,
      };
    }

    if (result.status >= 500) return rejected('server-error', result.status, false, true);

    if (isStatus(result, 429)) {
      const error = rejected('rate-limited', 429, true, landed);
      if (result.retryAfterMs !== null) error.retryAfterMs = result.retryAfterMs;
      return error;
    }

    if (result.kind === 'unreadable') {
      if (result.status !== 200) return rejected('rejected', result.status, false, landed);
      return {
        kind: 'unreadable-response',
        message: redactToken(`Telegram ${method} returned an unreadable body with HTTP ${result.status} at ${url}`, token),
        unsupported: false,
        retryable: false,
        sentBeforeError: true,
      };
    }

    const refusal = rejected('rejected', result.status, false, landed);
    // Only an answer on the list proves the form itself was refused and nothing posted, so only that one may send the part's fallback.
    if (!landed && formRefusal(result, method)) refusal.formRefused = true;
    return refusal;
  };

  /**
   * Whether a refusal proves the rich form was refused and nothing posted. A
   * message post is all or nothing, so a JSON 400 whose description names the
   * markup, the keyboard or the length is such a refusal. A document upload
   * refused with a JSON 400 or 413 sent no document. Every other answer is
   * off the list.
   */
  const formRefusal = (result: CallFailure, method: string): boolean => {
    if (result.kind !== 'refused') return false;
    if (method === 'sendDocument') return isStatus(result, 400) || isStatus(result, 413);
    if (method !== 'sendMessage' || !isStatus(result, 400)) return false;
    return typeof result.body.description === 'string' && TELEGRAM_FORM_REFUSAL.test(result.body.description);
  };

  const send = async (intent: ChannelOutboundIntent, cursor?: SendCursor): Promise<ChannelSendResult> => {
    const refused = checkDeclared('telegram', CAPABILITY_MATRIX.telegram, intent);
    if (refused !== null) return refused;

    // An edit names the message it rewrites, so one with no message id ends here before any secret is read.
    if (intent.kind === 'edit' && (typeof intent.editMessageId !== 'string' || intent.editMessageId === '')) {
      return {
        ok: false,
        error: { kind: 'edit-target-missing', message: 'Telegram editMessageText needs the id of the message it rewrites', unsupported: false, retryable: false, sentBeforeError: false },
      };
    }

    const secret = resolveSecret(options.stateRoot, options.identity, options.secretName, secretOptions);
    if (!secret.ok) {
      return {
        ok: false,
        error: {
          kind: secret.reason,
          message: secret.detail === undefined ? secret.reason : `${secret.reason}: ${secret.detail}`,
          unsupported: false,
          retryable: false,
          sentBeforeError: false,
        },
      };
    }
    const token = secret.value;

    // An answered prompt is rewritten in place: its last message ends with the answer line, and no keyboard goes with it.
    if (intent.kind === 'edit' && typeof intent.editMessageId === 'string') {
      const target = intent.editMessageId;
      // The prompt's last message is rebuilt with the cut its send used, then the answer line is added whole.
      const chunks = splitUtf8Bytes(intent.text, TELEGRAM_CHUNK_BYTES);
      const suffix = typeof intent.editSuffix === 'string' && intent.editSuffix !== '' ? `\n\n${intent.editSuffix}` : '';
      const text = fitUtf8Head(chunks[chunks.length - 1], suffix, TELEGRAM_CHUNK_BYTES);
      // The pacing wait comes first, so the send timeout starts only once the post is allowed.
      await pacer.wait(intent.conversationId, isGroupChat(intent.conversationId));
      const result = await call(
        'editMessageText',
        token,
        { chat_id: intent.conversationId, message_id: Number(target), text },
        AbortSignal.timeout(sendTimeoutMs),
      );
      if (result.kind !== 'ok') return { ok: false, error: sendError(result, token, false, 'editMessageText') };
      return { ok: true, receipt: { platformMessageIds: [target], primaryPlatformMessageId: target } };
    }

    if (intent.kind === 'file') return sendFile(intent, token, cursor);

    // The text is cut as it was queued. A plain part goes out with no parse mode, and a Markdown part has each chunk rendered on its own. A resumed send posts the parts the first send cut.
    const { parts: chunks, fromPart } = cursorParts(() => splitUtf8Bytes(intent.text, TELEGRAM_CHUNK_BYTES), cursor);
    const itemId = intent.kind === 'buttons' ? intent.itemId : null;
    const labels = itemId !== null && intent.choices !== null ? buttonLabels(intent.choices) : null;
    const markdown = intent.markdown === true;

    const platformMessageIds: string[] = [];
    for (let index = fromPart; index < chunks.length; index += 1) {
      const payload: Record<string, unknown> = { chat_id: intent.conversationId, text: markdown ? renderMarkdown(chunks[index], 'telegram-html') : chunks[index] };
      if (markdown) payload.parse_mode = 'HTML';
      // A reply to a message sent in a forum topic is posted into that topic.
      if (typeof intent.chatThreadId === 'string' && intent.chatThreadId !== '') payload.message_thread_id = Number(intent.chatThreadId);
      // The buttons ride the last chunk, so a press always answers the message that ends the prompt.
      if (index === chunks.length - 1 && itemId !== null && labels !== null) {
        payload.reply_markup = {
          inline_keyboard: labels.map((label, k) => [{ text: label, callback_data: actionIdFor(itemId, k + 1) }]),
        };
      }

      await pacer.wait(intent.conversationId, isGroupChat(intent.conversationId));
      let result = await call('sendMessage', token, payload, AbortSignal.timeout(sendTimeoutMs));
      let form: PartForm | undefined = markdown ? 'markdown' : undefined;
      // A chunk the provider cannot parse was refused whole and nothing of it landed, so it goes out once more as plain text and the message is never lost to its markup.
      if (markdown && result.kind === 'refused' && isStatus(result, 400) && typeof result.body.description === 'string' && TELEGRAM_PARSE_REFUSAL.test(result.body.description)) {
        delete payload.parse_mode;
        payload.text = stripMarkdown(chunks[index]);
        form = 'plain';
        await pacer.wait(intent.conversationId, isGroupChat(intent.conversationId));
        result = await call('sendMessage', token, payload, AbortSignal.timeout(sendTimeoutMs));
      }
      if (result.kind !== 'ok') return { ok: false, error: sendError(result, token, landedUnrecorded(cursor, platformMessageIds.length)) };

      const messageId = String(asRecord(result.body.result)?.message_id);
      platformMessageIds.push(messageId);
      cursor?.landed(index, messageId, form);
    }

    return { ok: true, receipt: { platformMessageIds, primaryPlatformMessageId: platformMessageIds[0] } };
  };

  /** A refusal of a file before any byte left the host, which the queue answers with the part's link. */
  const fileRefused = (kind: string, message: string): ChannelSendResult => ({
    ok: false,
    error: { kind, message, unsupported: false, retryable: false, sentBeforeError: false, formRefused: true },
  });

  /**
   * Upload one file as a document, with the start of the part's text as its
   * caption and any text past the caption cap as messages after it.
   *
   * The file must pass the attachments check and fit the provider's cap, and
   * it is read through one descriptor before the upload. The upload gets time
   * scaled to its size. A refusal that proves nothing was sent lets the part
   * fall to its link, and any answer that may mean the document arrived
   * reads as one that may have landed, so it is never uploaded twice.
   */
  const sendFile = async (intent: ChannelOutboundIntent, token: string, cursor: SendCursor | undefined): Promise<ChannelSendResult> => {
    const points = [...intent.text];
    const caption = points.slice(0, TELEGRAM_CAPTION_CHARS).join('');
    const rest = points.slice(TELEGRAM_CAPTION_CHARS).join('');
    // The first part is the caption the document carries, and the text past the cap follows as its own parts.
    const { parts, fromPart } = cursorParts(() => [caption, ...(rest === '' ? [] : splitUtf8Bytes(rest, TELEGRAM_CHUNK_BYTES))], cursor);

    const platformMessageIds: string[] = [];
    if (fromPart === 0) {
      const policy = { stateRoot: options.stateRoot, identity: options.identity, extraRoots: options.fileRoots };
      const file = readSendableFile(intent.filePath ?? '', policy, FILE_SIZE_MAX.telegram ?? 0);
      if (!file.ok) return fileRefused(file.reason, `Telegram sendDocument refused the file: ${file.detail ?? file.reason}`);

      const form = new FormData();
      form.set('chat_id', intent.conversationId);
      form.set('document', new Blob([file.value.bytes]), file.value.name);
      if (parts[0] !== '') form.set('caption', parts[0]);
      if (typeof intent.chatThreadId === 'string' && intent.chatThreadId !== '') form.set('message_thread_id', intent.chatThreadId);

      await pacer.wait(intent.conversationId, isGroupChat(intent.conversationId));
      const result = await uploadCall('sendDocument', token, form, AbortSignal.timeout(uploadTimeoutMs(file.value.bytes.byteLength, sendTimeoutMs)));
      if (result.kind !== 'ok') return { ok: false, error: sendError(result, token, false, 'sendDocument') };
      const messageId = String(asRecord(result.body.result)?.message_id);
      platformMessageIds.push(messageId);
      cursor?.landed(0, messageId);
    }

    for (let index = Math.max(1, fromPart); index < parts.length; index += 1) {
      const payload: Record<string, unknown> = { chat_id: intent.conversationId, text: parts[index] };
      if (typeof intent.chatThreadId === 'string' && intent.chatThreadId !== '') payload.message_thread_id = Number(intent.chatThreadId);
      await pacer.wait(intent.conversationId, isGroupChat(intent.conversationId));
      const result = await call('sendMessage', token, payload, AbortSignal.timeout(sendTimeoutMs));
      if (result.kind !== 'ok') return { ok: false, error: sendError(result, token, landedUnrecorded(cursor, platformMessageIds.length)) };
      const messageId = String(asRecord(result.body.result)?.message_id);
      platformMessageIds.push(messageId);
      cursor?.landed(index, messageId, 'plain');
    }

    return { ok: true, receipt: { platformMessageIds, primaryPlatformMessageId: platformMessageIds[0] ?? '' } };
  };

  // ─── the loop ───

  const start = async (next: ChannelSink): Promise<void> => {
    running = true;
    startedAt = now().toISOString();
    sink = next;
    const backoff = createListenerBackoff(TELEGRAM_POLL_RETRY_MS);
    const health = createListenerHealthWriter({ stateRoot: options.stateRoot, identity: options.identity, channel: CHANNEL, log, now });

    while (running) {
      const result = await pollOnce();
      if (result.ok) {
        health.ok();
        const failures = backoff.succeed();
        if (failures > 0) log(`bots: telegram recovered after ${failures} failed polls`);
        continue;
      }

      // A rejected token never heals on its own, so the loop ends with one notice instead of polling forever.
      if (result.reason === 'poll-rejected') {
        health.rejected();
        const raised = raiseListenerRejection({
          stateRoot: options.stateRoot,
          identity: options.identity,
          channel: CHANNEL,
          fix: `set a new one with bots secret set ${options.secretName}`,
          detail: result.detail,
          now: now(),
        });
        rejected = raised.ok
          ? { itemId: raised.value.itemId, detail: result.detail }
          : { itemId: null, detail: raised.detail === undefined ? raised.reason : `${raised.reason}: ${raised.detail}` };
        running = false;
        break;
      }

      if (!running) break;
      // Another poller holding the token is not an outage, so a conflict keeps its own short wait and no log line.
      if (result.reason === 'poll-conflict') {
        await sleep(TELEGRAM_CONFLICT_RETRY_MS);
        continue;
      }
      health.failed();
      const step = backoff.fail();
      if (step.first) log(`bots: telegram ${result.detail}`);
      await sleep(step.waitMs);
    }
  };

  const stop = async (): Promise<void> => {
    running = false;
    if (controller !== null) {
      controller.abort();
      controller = null;
    }
  };

  return {
    descriptor: (): ChannelDescriptor => CHANNEL_DESCRIPTORS.telegram,
    declaredCapabilities: (): ChannelCapabilities => CAPABILITY_MATRIX.telegram,
    status: (): ChannelStatus => ({ running, startedAt }),
    start,
    stop,
    send,
    probe,
    pollOnce,
    offset: () => nextOffset,
    rejection: () => rejected,
  };
}
