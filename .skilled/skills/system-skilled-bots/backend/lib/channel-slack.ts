// ───────────────────────────────────────────────────────────────────
// MODULE: Slack Channel Transport
// ───────────────────────────────────────────────────────────────────
//
// `bots channel listen slack` runs this transport, and Socket Mode is the
// whole inbound path, so it needs no public URL and no local daemon: the
// transport opens one outbound WebSocket and never opens a port. Every
// network call and every socket is injected, so a test replays a recorded
// exchange and no test reaches the network.
//
// Two tokens are read from the vault. The app-level token opens the socket
// and the bot token carries every Web API call. Each is read inside the call
// that needs it and held in a local of that call only, so no field, no state
// file, no queue entry and no log line carries one. Every URL and every error
// message that leaves the module passes through the redaction helper.
//
// The acknowledge follows the seen record, so an envelope is acknowledged
// only after the pipeline took it and a throw leaves it for a redelivery.
//
// A message of a run that already posted here carries the first message's
// ts as thread_ts, so one thread holds the run.
//
// A typed line that starts a run is stored in its chat's conversation before
// it is queued, and the drain renders that conversation when the run starts.
// A thread is a conversation of its own, and a run started from a thread
// answers in that thread.
//
// An answered prompt is rewritten in place with chat.update, so the chat
// shows who answered and how and the buttons are gone.
//
// A Markdown part is rendered to mrkdwn before the cut. A file part is
// uploaded in Slack's three steps: ask for an upload address, post the bytes
// there, then share the file in the chat. Only the last step makes anything
// visible, so a failure before it leaves nothing that could have landed.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { answerItem } from './answer.js';
import { actionIdFor, answerFromChat, notApproverReply } from './channel-approval.js';
import { CHANNEL_OFFLINE, errorCodeOf, isPreConnectCode, SEND_TIMEOUT_MS } from './channel-errors.js';
import { FILE_SIZE_MAX, readSendableFile, renderMarkdown, uploadTimeoutMs } from './channel-format.js';
import { mayStartFromChat, pairChat, resolveLink } from './channel-link.js';
import { chatTarget, enqueueChannel, listQueueEntries, postedOutsideThread, replyKey } from './channel-queue.js';
import { ATTACHMENTS_REPLY, CAPABILITY_MATRIX, CHANNEL_DESCRIPTORS, checkDeclared, claimAttachmentNotice, createChatPacer, createListenerHealthWriter, cursorParts, drawnButtonLabels, landedUnrecorded, readSeenRecord, redactToken, REPLIES, RUN_RECEIPT_REPLY, verbRefusedReply, writeSeenRecord } from './channel.js';
import { addressedBot, channelConversationId, CHAT_SOURCE, cleanMessageText, removeConversation, RESET_REPLY, resetCommand, storeChannelMessage } from './conversation.js';
import { createListenerBackoff } from './listener-backoff.js';
import { raiseListenerRejection, readNeedsYouItem } from './needs-you.js';
import { enqueueFromCheckout } from './request-queue.js';
import { resolveSecret } from './secrets.js';
import { channelFolder, writeStateFile } from './state-root.js';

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
  ReconcileAnswer,
  ReconcileQuery,
  SendCursor,
} from './channel.js';

// ───────────────────────────────────────────────────────────────────
// 1. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The Web API base every call is posted under. A trailing slash is trimmed, so a caller may pass either form. */
export const SLACK_API_BASE = 'https://slack.com/api';

/** The most code points one message may carry, counted after the escape so a sent chunk never passes the cap. */
export const SLACK_CHUNK_CHARS = 3900;

/** The most code points a section block may carry, so the chunk that draws the buttons is cut again. */
export const SLACK_SECTION_CHARS = 3000;

/** How many buttons share one actions block, because the provider refuses a longer row. */
export const SLACK_BUTTONS_PER_BLOCK = 5;

/** How long the loop waits before it opens a fresh socket, so a provider outage is not a busy loop. After a failed connect each further failure doubles it up to the shared cap. */
export const SLACK_RECONNECT_MS = 2_000;

/**
 * The event type of the metadata every posted part carries. Its payload names
 * the queue key and the part, the client id a later lookup finds the part by.
 */
export const SLACK_SEND_EVENT = 'skilled_bots_send';

/**
 * The file that records a workspace refused message metadata, one per bot
 * token name, so every later post in that workspace goes without it and a
 * lookup never reads its absence as proof. Creates nothing.
 */
export function slackNoMetadataFile(stateRoot: string, identity: string, secretName: string): string {
  return join(channelFolder(stateRoot, identity), `slack-no-metadata-${secretName}.json`);
}

/** One workspace recorded as refusing message metadata, as `bots channel list` and the doctor show it. */
export interface SlackNoMetadata {
  secret: string;
  since: string | null;
  error: string | null;
  file: string;
}

/**
 * Every workspace this identity recorded as refusing message metadata. Posts
 * there go without it and no lookup can settle an unknown send, so the
 * operator is told, and told that deleting the file once the Slack app
 * accepts metadata turns lookups back on. Reads only.
 */
export function readSlackNoMetadata(stateRoot: string, identity: string): SlackNoMetadata[] {
  const folder = channelFolder(stateRoot, identity);
  let names: string[];
  try {
    names = readdirSync(folder);
  } catch {
    return [];
  }
  const found: SlackNoMetadata[] = [];
  for (const name of names.sort()) {
    const match = /^slack-no-metadata-(.+)\.json$/.exec(name);
    if (match === null) continue;
    const file = join(folder, name);
    let since: string | null = null;
    let error: string | null = null;
    try {
      const parsed = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
      since = typeof parsed.at === 'string' ? parsed.at : null;
      error = typeof parsed.error === 'string' ? parsed.error : null;
    } catch {
      // A torn flag still turns metadata off, so it is shown with what could be read.
    }
    found.push({ secret: match[1], since, error, file });
  }
  return found;
}

/** Whether a Slack refusal names message metadata: nothing was posted, and the same post without metadata may go. */
export function isMetadataRefusal(error: unknown): boolean {
  return typeof error === 'string' && error.includes('metadata');
}

/** How many history pages one lookup reads before it gives up unresolved, at 200 messages a page. */
export const SLACK_RECONCILE_PAGES = 5;

/** The Web API error codes that mean the provider rejected the token. */
export const SLACK_REJECTED_ERRORS: readonly string[] = Object.freeze(['invalid_auth', 'not_authed', 'account_inactive', 'token_revoked', 'token_expired']);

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

/** The one call shape that posts a file's bytes to the upload address Slack hands out. */
export type UploadLike = (
  url: string,
  init: { method: 'POST'; headers: Record<string, string>; body: Uint8Array<ArrayBuffer>; signal?: AbortSignal },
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

/** The part of a WebSocket this transport uses. */
export interface SocketLike {
  send(data: string): void;
  close(): void;
  addEventListener(type: 'open' | 'message' | 'close' | 'error', listener: (event: { data?: unknown }) => void): void;
}

/** Opens one socket. A test passes a fake. */
export type SocketFactory = (url: string) => SocketLike;

/** Everything the transport reads from its caller, so it holds no path, no clock and no network of its own. */
export interface SlackTransportOptions {
  stateRoot: string;
  identity: string;
  checkoutRoot: string;
  /** The vault name of the app-level token. The bot token is `${secretName}-bot`. */
  secretName: string;
  env?: NodeJS.ProcessEnv;
  resolveEnv?: NodeJS.ProcessEnv;
  /** The Skilled tree a confirmed skill proposal installs into, the one bots skill propose read. Absent means the tree this runtime ships in. */
  skilledTree?: string;
  secretOptions?: SecretStoreOptions;
  fetch?: FetchLike;
  /** The call that posts a file's bytes to its upload address. Defaults to the global fetch. */
  upload?: UploadLike;
  /** Roots beside the identity's attachments folder a file part may be read from. None opens the rest of the state root. */
  fileRoots?: readonly string[];
  socket?: SocketFactory;
  sleep?: (ms: number) => Promise<void>;
  now?: () => Date;
  log?: (line: string) => void;
  /** Defaults to SLACK_API_BASE. */
  apiBase?: string;
  /** How long one send or edit waits for the provider. Defaults to SEND_TIMEOUT_MS. */
  sendTimeoutMs?: number;
}

/** The Slack adapter, with the probe and the single frame a test drives without a socket. */
export interface SlackTransport extends ChannelAdapter {
  /** Resolve both tokens, call auth.test on the bot token, then apps.connections.open on the app token. */
  probe(): Promise<ProbeResult>;
  /** Handle one socket frame as the socket loop does, and return the acknowledge it sent or null. Exported so a test drives it. */
  receive(frame: string): string | null;
  /** Why the loop stopped on a rejected token, or null while it has not. */
  rejection(): ListenerRejection | null;
}

/** The channel name every record this transport writes carries. */
const CHANNEL: ConfiguredChannel = 'slack';

/** One inbound event the pipeline takes, normalised from the provider's own shape. */
interface InboundEvent {
  /** The seen-record id, `envelope:<envelope_id>` here. */
  messageId: string;
  /** The provider chat id, as a string. */
  chatId: string;
  /** The thread the message was sent in, its parent's ts, or null outside a thread. */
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
interface SlackBody {
  ok?: unknown;
  error?: unknown;
  url?: unknown;
  ts?: unknown;
  user_id?: unknown;
  upload_url?: unknown;
  file_id?: unknown;
  files?: unknown;
  messages?: unknown;
  has_more?: unknown;
  response_metadata?: unknown;
}

/**
 * The ok-false codes that refuse a post's form and post nothing, so the part
 * may go out once more as its fallback: bad blocks or arguments, a message too
 * long, too many attachments, and a token without the scope a file needs.
 */
const SLACK_FORM_REFUSALS: ReadonlySet<string> = new Set([
  'invalid_blocks',
  'invalid_blocks_format',
  'invalid_arguments',
  'invalid_attachments',
  'too_many_attachments',
  'msg_too_long',
  'no_text',
  'missing_scope',
  'file_not_found',
]);

/**
 * The ok-false codes that refuse a post for a reason its fallback would meet
 * too, and post nothing: the chat, the token or the account is not usable.
 */
const SLACK_NOT_POSTED: ReadonlySet<string> = new Set([
  'channel_not_found',
  'not_in_channel',
  'is_archived',
  'invalid_auth',
  'not_authed',
  'account_inactive',
  'token_revoked',
  'token_expired',
  'no_permission',
  'restricted_action',
  'team_access_not_granted',
  'ekm_access_denied',
  'not_allowed_token_type',
  'message_not_found',
  'cant_update_message',
  'edit_window_closed',
]);

/**
 * What one call returned. A body that reads is either ok or refused, and a
 * body that does not read is told apart from a call that never arrived.
 */
type CallResult =
  | { kind: 'ok'; status: number; body: SlackBody }
  | { kind: 'refused'; status: number; body: SlackBody; retryAfterMs: number | null }
  | { kind: 'unreadable'; status: number }
  | { kind: 'transport'; message: string; code: string | null };

// ───────────────────────────────────────────────────────────────────
// 4. ESCAPE, CHUNKS AND LABELS
// ───────────────────────────────────────────────────────────────────

/**
 * Escape the three characters the provider reads as markup.
 *
 * The ampersand is replaced first, so the ampersand an entity introduces is
 * never escaped a second time. Nothing else is changed, because the text is
 * sent as it was queued and never re-rendered.
 */
export function escapeSlackText(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** The index of the semicolon that closes the entity an ampersand starts, or -1 when it starts none. */
function entityEnd(points: readonly string[], amp: number): number {
  for (let index = amp + 1; index < points.length && index <= amp + 5; index += 1) {
    if (points[index] === ';') return index;
  }
  return -1;
}

/**
 * Cut one already escaped text into the chunks a message may carry, each at
 * most `limit` code points.
 *
 * The count is code points, so a cut never splits a character outside the
 * basic plane. A cut that would land inside an entity moves back to the
 * ampersand that starts it, because half an entity renders as literal text.
 * An empty text is one empty chunk, because a send of nothing still has to
 * produce a receipt.
 */
export function splitSlackText(escaped: string, limit: number): string[] {
  const points = [...escaped];
  if (points.length === 0) return [''];

  // A limit below one entity cannot honour the rule, so it is raised to one code point and the walk still ends.
  const cap = Math.max(1, limit);
  const chunks: string[] = [];
  let start = 0;
  while (start < points.length) {
    let end = Math.min(start + cap, points.length);

    // Only the last ampersand in the chunk can be cut, because two entities never overlap.
    for (let index = end - 1; index > start; index -= 1) {
      if (points[index] !== '&') continue;
      if (entityEnd(points, index) >= end) end = index;
      break;
    }

    chunks.push(points.slice(start, end).join(''));
    start = end;
  }
  return chunks;
}

/**
 * Join one escaped message and the escaped line that ends it within `limit` code points.
 *
 * Code points are dropped from the start of the message and never from the line, so the line
 * always arrives whole. A cut that would land inside an entity moves past the entity's
 * semicolon, because half an entity renders as literal text.
 */
export function fitSlackHead(message: string, suffix: string, limit: number): string {
  const tail = [...suffix];
  const room = limit - tail.length;
  if (room <= 0) return tail.slice(0, Math.max(0, limit)).join('');
  const head = [...message];
  if (head.length <= room) return `${message}${suffix}`;
  let start = head.length - room;
  for (let index = start - 1; index >= 0 && index >= start - 5; index -= 1) {
    if (head[index] === ';') break;
    if (head[index] !== '&') continue;
    const end = entityEnd(head, index);
    if (end >= start) start = end + 1;
    break;
  }
  return `${head.slice(start).join('')}${suffix}`;
}

/** The label of each button a prompt draws, by the one rule the queue measures the cap against. */
export function buttonLabels(choices: readonly string[]): string[] {
  return drawnButtonLabels(choices);
}

/** Read one JSON value as an object, or null when it is not one. */
function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

// ───────────────────────────────────────────────────────────────────
// 5. THE TRANSPORT
// ───────────────────────────────────────────────────────────────────

/**
 * Build the Slack transport.
 *
 * Every effect is injected, so a test drives the whole socket loop, the whole
 * inbound pipeline and the whole send with no network and no clock. The
 * transport holds only what a running listener owns: the sink, the socket, the
 * one-use socket URL a probe left behind, whether it is running and since when.
 */
export function createSlackTransport(options: SlackTransportOptions): SlackTransport {
  const apiBase = (options.apiBase ?? SLACK_API_BASE).replace(/\/+$/, '');
  const fetchImpl = options.fetch ?? (globalThis.fetch as unknown as FetchLike);
  const uploadImpl = options.upload ?? (globalThis.fetch as unknown as UploadLike);
  const socketFactory =
    options.socket ?? ((url: string) => new (globalThis as unknown as { WebSocket: new (url: string) => SocketLike }).WebSocket(url));
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const now = options.now ?? (() => new Date());
  // One pacer per transport, so the chunks of one message and the next message to the same channel share one spacing.
  const pacer = createChatPacer(CHANNEL_DESCRIPTORS.slack, { sleep, now });
  const log = options.log ?? ((line: string) => { process.stderr.write(`${line}\n`); });
  const secretOptions = options.secretOptions ?? {};
  const sendTimeoutMs = options.sendTimeoutMs ?? SEND_TIMEOUT_MS;

  let running = false;
  let startedAt: string | null = null;
  // A frame before start has nowhere to deliver, so the field starts as a sink that drops and start replaces it.
  let sink: ChannelSink = { push: () => {} };
  let socket: SocketLike | null = null;
  // A one-use socket URL, not a credential, so it may outlive the probe that read it.
  let pendingUrl: string | null = null;
  let rejected: ListenerRejection | null = null;

  // ─── the call ───

  /** The wait the provider named on a refusal, in milliseconds, or null when it named none. */
  const retryAfterMsOf = (header: string | null): number | null => {
    if (header === null || header.trim() === '') return null;
    const seconds = Number(header);
    return Number.isFinite(seconds) ? seconds * 1000 : null;
  };

  /** Whether a result means the provider rejected the token rather than the request. */
  const isRejectedToken = (result: CallResult): boolean => {
    if (result.kind === 'transport' || result.kind === 'unreadable') return false;
    if (result.status === 401 || result.status === 403) return true;
    const error = result.body.error;
    return result.body.ok === false && typeof error === 'string' && SLACK_REJECTED_ERRORS.includes(error);
  };

  /** One line naming what a call did, before any token is redacted out of it. */
  const describe = (method: string, result: CallResult): string => {
    if (result.kind === 'transport') return `${method} failed: ${result.message}`;
    if (result.kind === 'unreadable') return `${method} returned an unreadable body with HTTP ${result.status}`;
    const error = result.body.error;
    if (typeof error === 'string' && error !== '') return `${method} failed: HTTP ${result.status} ${error}`;
    return `${method} failed: HTTP ${result.status}`;
  };

  /** Redact one line against every token the call resolved, so no token reaches a log or an error. */
  const redactAll = (text: string, tokens: readonly string[]): string =>
    tokens.reduce((line, token) => redactToken(line, token), text);

  /**
   * One provider call.
   *
   * The body is always read as text and then parsed, so a body that cannot be
   * read is told apart from a body that reads and refuses. The token is a
   * parameter of this call and is never stored.
   */
  const call = async (method: string, token: string, payload: Record<string, unknown>, signal?: AbortSignal, form = false): Promise<CallResult> => {
    // A method that takes no JSON body, a history read or the upload ticket, posts its arguments as a form.
    const encoded = form
      ? new URLSearchParams(Object.entries(payload).map(([name, value]) => [name, String(value)])).toString()
      : JSON.stringify(payload);
    const init: { method: 'POST'; headers: Record<string, string>; body: string; signal?: AbortSignal } = {
      method: 'POST',
      headers: { 'content-type': form ? 'application/x-www-form-urlencoded' : 'application/json; charset=utf-8', authorization: `Bearer ${token}` },
      body: encoded,
    };
    if (signal !== undefined) init.signal = signal;

    let response: FetchResponseLike;
    try {
      response = await fetchImpl(`${apiBase}/${method}`, init);
    } catch (error: unknown) {
      return { kind: 'transport', message: error instanceof Error ? error.message : String(error), code: errorCodeOf(error) };
    }

    let text: string;
    try {
      text = await response.text();
    } catch {
      return { kind: 'unreadable', status: response.status };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return { kind: 'unreadable', status: response.status };
    }

    const body = (asRecord(parsed) ?? {}) as SlackBody;
    if (response.status === 200 && body.ok === true) return { kind: 'ok', status: response.status, body };
    return {
      kind: 'refused',
      status: response.status,
      body,
      retryAfterMs: retryAfterMsOf(response.headers.get('retry-after')),
    };
  };

  // ─── the probe ───

  /** The probe line for a token that could not be read, before any network call. */
  const secretFailure = (secret: { reason: string; detail?: string }): ProbeResult =>
    secret.detail === undefined
      ? { ok: false, kind: 'secret', reason: secret.reason }
      : { ok: false, kind: 'secret', reason: secret.reason, detail: secret.detail };

  /** The probe line for a call that did not succeed, told apart by whether the token was refused. */
  const probeFailure = (method: string, result: CallResult, tokens: readonly string[]): ProbeResult => {
    const detail = redactAll(describe(method, result), tokens);
    return isRejectedToken(result) ? { ok: false, kind: 'rejected', detail } : { ok: false, kind: 'failed', detail };
  };

  const probe = async (): Promise<ProbeResult> => {
    const botSecret = resolveSecret(options.stateRoot, options.identity, `${options.secretName}-bot`, secretOptions);
    if (!botSecret.ok) return secretFailure(botSecret);
    const appSecret = resolveSecret(options.stateRoot, options.identity, options.secretName, secretOptions);
    if (!appSecret.ok) return secretFailure(appSecret);

    const bot = botSecret.value;
    const app = appSecret.value;

    const auth = await call('auth.test', bot, {});
    if (auth.kind !== 'ok') return probeFailure('auth.test', auth, [bot, app]);

    const opened = await call('apps.connections.open', app, {});
    if (opened.kind !== 'ok') return probeFailure('apps.connections.open', opened, [bot, app]);

    // The URL is spent by the first connect, so it is kept for the loop that starts next and never written down.
    const url = opened.body.url;
    pendingUrl = typeof url === 'string' ? url : null;

    return { ok: true, name: String(auth.body.user_id) };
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
   *
   * A reply that answers a run's prompt names that run, so it joins the run's thread.
   */
  const queueReply = (text: string | null, event: InboundEvent, threadRunId: string | null = null): void => {
    if (text === null) return;
    const queued = enqueueChannel({
      stateRoot: options.stateRoot,
      identity: options.identity,
      key: replyKey(CHANNEL, event.chatId, event.messageId),
      channel: CHANNEL,
      conversationId: event.chatId,
      text,
      threadRunId,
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
   * redelivery. The steps run in this order and no other.
   */
  const takeEvent = (event: InboundEvent, sink: ChannelSink): { emitted: boolean } => {
    // P1. A redelivery is dropped here, and the caller still acknowledges it, so the provider stops resending.
    if (readSeenRecord(options.stateRoot, options.identity, CHANNEL, event.messageId) !== null) return { emitted: false };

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
        return { emitted: false };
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
      return { emitted: false };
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
    let threadRunId: string | null = null;

    if (outcome.value.kind === 'reply') {
      replyText = outcome.value.text;
      // The reply names the run whose prompt it answers, so it joins that run's thread.
      const itemId = outcome.value.itemId;
      if (itemId !== null) {
        const item = readNeedsYouItem(options.stateRoot, options.identity, itemId);
        if (item.ok) threadRunId = item.value.runId;
      }
    } else {
      // P5. A chat message starts a run for the bot it addresses.
      const text = cleanMessageText(event.text);
      const lead = text.replace(/^\s+/, '');
      const addressed = lead.startsWith('@');
      const token = addressed ? lead.slice(1).split(/\s/)[0] : '';
      const rest = addressed ? lead.slice(1 + token.length).replace(/^\s+/, '') : '';
      const reset = resetCommand(text, null);
      // A reply under a message this host posted in the chat itself continues the chat, so it keeps the chat's history;
      // any other thread is a conversation of its own. The reply still goes back into the thread it was typed in.
      const historyThread = event.threadId !== null && postedOutsideThread(options.stateRoot, options.identity, CHANNEL, event.chatId, event.threadId) ? null : event.threadId;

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
          const conversationId = channelConversationId(CHANNEL, event.chatId, historyThread);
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
            threadId: historyThread,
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
    queueReply(replyText, event, threadRunId);

    // P8. Only an event that reached the answer path is emitted.
    sink.push(inbound);
    return { emitted: true };
  };

  // ─── the frame ───

  /**
   * The event one envelope carries, or null when it carries none.
   *
   * A typed message and a press are the only two shapes that reach a handler.
   * An edited message, a bot's own message, a sticker and every other frame
   * are not events, so each is recorded and acknowledged and reaches nothing.
   */
  const eventOf = (envelope: Record<string, unknown>, messageId: string): InboundEvent | null => {
    const payload = asRecord(envelope.payload);
    if (payload === null) return null;

    if (envelope.type === 'events_api') {
      const event = asRecord(payload.event);
      if (event === null) return null;
      if (event.type !== 'message') return null;
      // A message that shares a file is an attachment even when it carries text, so attachmentOf takes it.
      if (Array.isArray(event.files) && event.files.length > 0) return null;
      if (typeof event.text !== 'string') return null;
      if (event.bot_id !== undefined) return null;
      if (event.subtype !== undefined) return null;

      const seconds = Number(event.ts);
      return {
        messageId,
        chatId: String(event.channel ?? ''),
        // A reply inside a thread names its parent's ts, so a thread is a conversation of its own.
        threadId: typeof event.thread_ts === 'string' && event.thread_ts !== '' ? event.thread_ts : null,
        isGroup: event.channel_type !== 'im',
        senderId: String(event.user ?? ''),
        text: event.text,
        actionId: null,
        timestampUnixMs: Number.isFinite(seconds) ? Math.round(seconds * 1000) : now().getTime(),
        raw: envelope,
      };
    }

    if (envelope.type === 'interactive') {
      if (payload.type !== 'block_actions') return null;
      const actions = Array.isArray(payload.actions) ? payload.actions : [];
      if (actions.length === 0) return null;

      const action = asRecord(actions[0]) ?? {};
      const channel = asRecord(payload.channel);
      const container = asRecord(payload.container);
      const user = asRecord(payload.user);
      const chatId = String(channel?.id ?? container?.channel_id ?? '');

      return {
        messageId,
        chatId,
        threadId: null,
        isGroup: !chatId.startsWith('D'),
        senderId: String(user?.id ?? ''),
        text: '',
        actionId: String(action.value ?? action.action_id ?? ''),
        timestampUnixMs: now().getTime(),
        raw: envelope,
      };
    }

    return null;
  };

  /**
   * The attachment one envelope carries, or null when it carries none.
   *
   * A person's message that shares a file is the one shape, whether or not it
   * also carries text, because the file is what this transport cannot take.
   */
  const attachmentOf = (envelope: Record<string, unknown>, messageId: string): InboundEvent | null => {
    if (envelope.type !== 'events_api') return null;
    const event = asRecord(asRecord(envelope.payload)?.event);
    if (event === null || event.type !== 'message' || event.bot_id !== undefined) return null;
    const files = Array.isArray(event.files) ? event.files : [];
    if (event.subtype !== 'file_share' && !(event.subtype === undefined && files.length > 0)) return null;

    const seconds = Number(event.ts);
    return {
      messageId,
      chatId: String(event.channel ?? ''),
      threadId: typeof event.thread_ts === 'string' && event.thread_ts !== '' ? event.thread_ts : null,
      isGroup: event.channel_type !== 'im',
      senderId: String(event.user ?? ''),
      text: '',
      actionId: null,
      timestampUnixMs: Number.isFinite(seconds) ? Math.round(seconds * 1000) : now().getTime(),
      raw: envelope,
    };
  };

  /** Send one acknowledge when a socket is open. A frame before start has no socket, so the acknowledge is only returned. */
  const sendAck = (ack: string): void => {
    if (socket !== null) socket.send(ack);
  };

  const receive = (frame: string): string | null => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(frame);
    } catch {
      return null;
    }

    const envelope = asRecord(parsed);
    if (envelope === null) return null;

    if (envelope.type === 'hello') return null;

    if (envelope.type === 'disconnect') {
      // A disconnect spends the socket URL, so the loop opens a fresh one after this close.
      if (socket !== null) {
        socket.close();
        socket = null;
      }
      return null;
    }

    const envelopeId = envelope.envelope_id;
    if (typeof envelopeId !== 'string') return null;

    const messageId = `envelope:${envelopeId}`;
    const ack = JSON.stringify({ envelope_id: envelopeId });

    const event = eventOf(envelope, messageId);
    const attachment = event === null ? attachmentOf(envelope, messageId) : null;
    if (event === null && attachment === null) {
      // Not an event, so the seen record is written before the acknowledge and the frame reaches no handler.
      markSeen(messageId, null);
      sendAck(ack);
      return ack;
    }

    try {
      if (event !== null) takeEvent(event, sink);
      else if (attachment !== null) takeAttachment(attachment);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      // A provider string can reach this line, so it is redacted against the bot token, read here and dropped with the call.
      const secret = resolveSecret(options.stateRoot, options.identity, `${options.secretName}-bot`, secretOptions);
      log(redactToken(`bots: slack envelope not taken: ${message}`, secret.ok ? secret.value : null));
      return null;
    }

    // The seen record is written inside takeEvent before this line runs, so the acknowledge never runs ahead of one.
    sendAck(ack);
    return ack;
  };

  // ─── the socket loop ───

  const start = async (next: ChannelSink): Promise<void> => {
    running = true;
    startedAt = now().toISOString();
    sink = next;
    const backoff = createListenerBackoff(SLACK_RECONNECT_MS);
    const health = createListenerHealthWriter({ stateRoot: options.stateRoot, identity: options.identity, channel: CHANNEL, log, now });

    /** Wait out one failed connect, logging only the failure that opens a row. */
    const failed = async (line: string): Promise<void> => {
      health.failed();
      const step = backoff.fail();
      if (step.first) log(line);
      await sleep(step.waitMs);
    };

    while (running) {
      let url = pendingUrl;
      pendingUrl = null;

      if (url === null) {
        const secret = resolveSecret(options.stateRoot, options.identity, options.secretName, secretOptions);
        if (!secret.ok) {
          const detail = secret.detail === undefined ? secret.reason : `${secret.reason}: ${secret.detail}`;
          await failed(`bots: slack connect failed: ${detail}`);
          continue;
        }

        const app = secret.value;
        const opened = await call('apps.connections.open', app, {});
        if (opened.kind !== 'ok') {
          const detail = redactToken(describe('apps.connections.open', opened), app);
          // The probe's own check: a rejected token never heals on its own, so the loop ends with one notice instead of reconnecting forever.
          if (isRejectedToken(opened)) {
            health.rejected();
            const raised = raiseListenerRejection({
              stateRoot: options.stateRoot,
              identity: options.identity,
              channel: CHANNEL,
              fix: `check secrets ${options.secretName} (xapp-) and ${options.secretName}-bot (xoxb-)`,
              detail,
              now: now(),
            });
            rejected = raised.ok
              ? { itemId: raised.value.itemId, detail }
              : { itemId: null, detail: raised.detail === undefined ? raised.reason : `${raised.reason}: ${raised.detail}` };
            running = false;
            break;
          }
          await failed(`bots: slack connect failed: ${detail}`);
          continue;
        }

        const openedUrl = opened.body.url;
        url = typeof openedUrl === 'string' ? openedUrl : null;
        if (url === null) {
          await failed('bots: slack connect failed: apps.connections.open returned no url');
          continue;
        }
      }

      const failures = backoff.succeed();
      if (failures > 0) log(`bots: slack recovered after ${failures} failed connects`);

      // A stop that landed during the connect await leaves no socket to close, so the loop ends before it opens one.
      if (!running) break;

      // An opened URL is not yet a working listener: the socket counts as healthy once Slack sends
      // its first frame, and one that closes before any frame counts as a failed connect, so a
      // socket that keeps dropping reads degraded rather than up.
      const opened = socketFactory(url);
      socket = opened;
      let heard = false;
      await new Promise<void>((resolve) => {
        let settled = false;
        const settle = (): void => {
          if (settled) return;
          settled = true;
          resolve();
        };
        opened.addEventListener('message', (event) => {
          if (!heard) {
            heard = true;
            health.ok();
          }
          receive(String(event.data));
        });
        opened.addEventListener('close', settle);
        opened.addEventListener('error', settle);
      });
      socket = null;
      if (!heard && running) health.failed();

      if (!running) break;
      await sleep(SLACK_RECONNECT_MS);
    }
  };

  const stop = async (): Promise<void> => {
    running = false;
    if (socket !== null) {
      socket.close();
      socket = null;
    }
  };

  // ─── the metadata flag ───

  const noMetadataFile = slackNoMetadataFile(options.stateRoot, options.identity, options.secretName);
  let metadataOff = false;

  /** Whether this workspace refused message metadata, read from the state file so every process of the host agrees. */
  const metadataRefused = (): boolean => {
    if (!metadataOff && existsSync(noMetadataFile)) metadataOff = true;
    return metadataOff;
  };

  /** Record that this workspace refuses message metadata. A write that fails throws, so the send ends before any post goes without it. */
  const refuseMetadata = (error: string): void => {
    writeStateFile(noMetadataFile, { schemaVersion: 1, error, at: now().toISOString() });
    metadataOff = true;
    log(`bots: slack refused message metadata (${error}); posts go without it, and an uncertain post can no longer be looked up`);
  };

  // ─── the send ───

  /** The blocks one button message carries: the section that holds the text, then one actions block per row of buttons. */
  const blocksFor = (chunk: string, itemId: string, labels: readonly string[]): unknown[] => {
    const blocks: unknown[] = [{ type: 'section', text: { type: 'mrkdwn', text: chunk } }];
    for (let start = 0; start < labels.length; start += SLACK_BUTTONS_PER_BLOCK) {
      const elements = labels.slice(start, start + SLACK_BUTTONS_PER_BLOCK).map((label, offset) => {
        const actionId = actionIdFor(itemId, start + offset + 1);
        return { type: 'button', text: { type: 'plain_text', text: label }, action_id: actionId, value: actionId };
      });
      blocks.push({ type: 'actions', elements });
    }
    return blocks;
  };

  /** One line naming what a failed send did, in the two forms a caller reads. */
  const sendFailure = (result: CallResult, method = 'chat.postMessage'): string => {
    if (result.kind === 'transport') return `Slack ${method} failed: ${result.message}`;
    if (result.kind === 'unreadable') return `Slack ${method} returned an unreadable body with HTTP ${result.status}`;
    const error = result.body.error;
    if (result.status === 200 && typeof error === 'string' && error !== '') {
      return `Slack ${method} answered ok false: ${error}`;
    }
    return `Slack ${method} rejected with HTTP ${result.status}`;
  };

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
  const sendError = (result: CallResult, token: string, landed: boolean, method = 'chat.postMessage'): SendErrorWithWait => {
    const message = redactToken(sendFailure(result, method), token);

    if (result.kind === 'transport') {
      if (!landed && isPreConnectCode(result.code)) {
        return { kind: CHANNEL_OFFLINE, message: `${message} (${result.code})`, unsupported: false, retryable: false, sentBeforeError: false };
      }
      return { kind: 'transport-error', message, unsupported: false, retryable: false, sentBeforeError: true };
    }

    if (result.status >= 500) {
      return { kind: 'server-error', message, unsupported: false, retryable: false, sentBeforeError: true };
    }

    const limited = result.status === 429 || (result.kind === 'refused' && result.body.error === 'ratelimited');
    if (limited) {
      const error: SendErrorWithWait = { kind: 'rate-limited', message, unsupported: false, retryable: true, sentBeforeError: landed };
      if (result.kind === 'refused' && result.retryAfterMs !== null) error.retryAfterMs = result.retryAfterMs;
      return error;
    }

    if (result.kind === 'unreadable' && result.status === 200) {
      return { kind: 'unreadable-response', message, unsupported: false, retryable: false, sentBeforeError: true };
    }

    // A 200 that answers ok false names its error. Only a code on one of the two lists proves nothing was posted. Slack says an internal or fatal error may have done part of the work, and a code this module does not know may too, so every other code reads as one that may have landed.
    const code = result.kind === 'refused' && typeof result.body.error === 'string' ? result.body.error : null;
    if (result.status === 200 && (code === null || (!SLACK_FORM_REFUSALS.has(code) && !SLACK_NOT_POSTED.has(code)))) {
      return { kind: 'provider-error', message, unsupported: false, retryable: false, sentBeforeError: true };
    }
    const refusal: SendErrorWithWait = { kind: 'rejected', message, unsupported: false, retryable: false, sentBeforeError: landed };
    if (!landed && code !== null && SLACK_FORM_REFUSALS.has(code)) refusal.formRefused = true;
    return refusal;
  };

  const send = async (intent: ChannelOutboundIntent, cursor?: SendCursor): Promise<ChannelSendResult> => {
    const refused = checkDeclared('slack', CAPABILITY_MATRIX.slack, intent);
    if (refused !== null) return refused;

    // An edit names the message it rewrites, so one with no message id ends here before any secret is read.
    if (intent.kind === 'edit' && (typeof intent.editMessageId !== 'string' || intent.editMessageId === '')) {
      return {
        ok: false,
        error: { kind: 'edit-target-missing', message: 'Slack chat.update needs the ts of the message it rewrites', unsupported: false, retryable: false, sentBeforeError: false },
      };
    }

    const secret = resolveSecret(options.stateRoot, options.identity, `${options.secretName}-bot`, secretOptions);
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
    const bot = secret.value;

    // An answered prompt is rewritten in place: its last message ends with the answer line, and the one section block replaces the buttons.
    if (intent.kind === 'edit' && typeof intent.editMessageId === 'string') {
      const target = intent.editMessageId;
      const chunks = splitSlackText(escapeSlackText(intent.text), SLACK_CHUNK_CHARS);
      let last = chunks[chunks.length - 1];
      const suffix = typeof intent.editSuffix === 'string' && intent.editSuffix !== '' ? `\n\n${escapeSlackText(intent.editSuffix)}` : '';
      let payload: Record<string, unknown>;
      if (intent.editForm === 'text') {
        // A text-form prompt went out whole up to the chunk cap with no block, so it is rebuilt to that cap, and a section block goes with it only when the text fits one.
        const cut = fitSlackHead(last, suffix, SLACK_CHUNK_CHARS);
        payload = { channel: intent.conversationId, ts: target, text: cut };
        if ([...cut].length <= SLACK_SECTION_CHARS) payload.blocks = [{ type: 'section', text: { type: 'mrkdwn', text: cut } }];
      } else {
        // A buttons prompt was cut again to the section cap its block allows, so its last message is rebuilt with both cuts.
        if ([...last].length > SLACK_SECTION_CHARS) {
          const pieces = splitSlackText(last, SLACK_SECTION_CHARS);
          last = pieces[pieces.length - 1];
        }
        const cut = fitSlackHead(last, suffix, SLACK_SECTION_CHARS);
        payload = { channel: intent.conversationId, ts: target, text: cut, blocks: [{ type: 'section', text: { type: 'mrkdwn', text: cut } }] };
      }
      // Slack's limit is per channel whatever its kind, so the group floor equals the chat floor and the flag is not read.
      // The pacing wait comes first, so the send timeout starts only once the post is allowed.
      await pacer.wait(intent.conversationId, false);
      const result = await call('chat.update', bot, payload, AbortSignal.timeout(sendTimeoutMs));
      if (result.kind !== 'ok') return { ok: false, error: sendError(result, bot, false, 'chat.update') };
      return { ok: true, receipt: { platformMessageIds: [target], primaryPlatformMessageId: target } };
    }

    if (intent.kind === 'file') return sendFile(intent, bot, cursor);

    const itemId = intent.kind === 'buttons' ? intent.itemId : null;
    const choices = intent.kind === 'buttons' ? intent.choices : null;
    const labels = itemId !== null && choices !== null ? buttonLabels(choices) : null;

    /** A plain text is escaped as it was queued and a Markdown text is rendered to mrkdwn, both before the cut, so no chunk passes the cap. */
    const cut = (): string[] => {
      const source = intent.markdown === true ? renderMarkdown(intent.text, 'slack-mrkdwn') : escapeSlackText(intent.text);
      const pieces = splitSlackText(source, SLACK_CHUNK_CHARS);
      // The buttons ride the last chunk, so that chunk is cut again to the section cap the provider allows.
      if (labels !== null && itemId !== null) {
        const last = pieces[pieces.length - 1];
        if ([...last].length > SLACK_SECTION_CHARS) {
          pieces.splice(pieces.length - 1, 1, ...splitSlackText(last, SLACK_SECTION_CHARS));
        }
      }
      return pieces;
    };
    // A resumed send posts the parts the first send cut, escaped already.
    const { parts: chunks, fromPart } = cursorParts(cut, cursor);

    const platformMessageIds: string[] = [];
    for (let index = fromPart; index < chunks.length; index += 1) {
      const chunk = chunks[index];
      // The metadata names the key and the part, so a lookup can later tell whether a post whose answer was lost landed.
      const payload: Record<string, unknown> = { channel: intent.conversationId, text: chunk };
      if (!metadataRefused()) payload.metadata = { event_type: SLACK_SEND_EVENT, event_payload: { key: intent.idempotencyKey, part: index } };
      // A run started from a thread answers in that thread. Otherwise a later message of a run is posted under the run's first message, so one thread holds the run.
      const thread = typeof intent.chatThreadId === 'string' && intent.chatThreadId !== '' ? intent.chatThreadId : intent.threadId;
      if (typeof thread === 'string' && thread !== '') payload.thread_ts = thread;
      if (labels !== null && itemId !== null && index === chunks.length - 1) {
        payload.blocks = blocksFor(chunk, itemId, labels);
      }

      await pacer.wait(intent.conversationId, false);
      let result = await call('chat.postMessage', bot, payload, AbortSignal.timeout(sendTimeoutMs));
      if (result.kind === 'refused' && result.status === 200 && payload.metadata !== undefined && isMetadataRefusal(result.body.error)) {
        // A refusal of the metadata is a definite answer that nothing was posted. The workspace is recorded first,
        // so no post ever goes without metadata while a lookup could still read its absence as proof, then the
        // same post goes once more without it. A record that cannot be written stops here: this post was refused,
        // so it is reported as not posted rather than as one that may have landed.
        try {
          refuseMetadata(String(result.body.error));
        } catch (error: unknown) {
          const why = error instanceof Error ? error.message : String(error);
          return {
            ok: false,
            error: {
              kind: 'slack-metadata-flag-unwritable',
              message: `Slack refused message metadata (${String(result.body.error)}) and the record of that could not be written: ${why}`,
              unsupported: false,
              retryable: false,
              sentBeforeError: landedUnrecorded(cursor, platformMessageIds.length),
            },
          };
        }
        delete payload.metadata;
        await pacer.wait(intent.conversationId, false);
        result = await call('chat.postMessage', bot, payload, AbortSignal.timeout(sendTimeoutMs));
      }
      if (result.kind !== 'ok') return { ok: false, error: sendError(result, bot, landedUnrecorded(cursor, platformMessageIds.length)) };

      const ts = String(result.body.ts);
      platformMessageIds.push(ts);
      cursor?.landed(index, ts);
    }

    return { ok: true, receipt: { platformMessageIds, primaryPlatformMessageId: platformMessageIds[0] } };
  };

  /** A failure before the share step, when nothing is visible in the chat yet, so the part may fall to its link. */
  const notShared = (kind: string, message: string): ChannelSendResult => ({
    ok: false,
    error: { kind, message, unsupported: false, retryable: false, sentBeforeError: false, formRefused: true },
  });

  /**
   * The error of a call before the share step. Nothing is shared yet, so a
   * timeout, a dropped connection, a server error or any refusal sends the
   * part's link rather than spending its attempts on an upload. A host that is
   * offline keeps the entry queued, and a rate limit waits its turn.
   */
  const beforeShare = (result: CallResult, token: string, method: string): ChannelSendResult => {
    const error = sendError(result, token, false, method);
    if (error.kind === CHANNEL_OFFLINE || error.retryable) return { ok: false, error: { ...error, sentBeforeError: false } };
    return notShared(error.kind, error.message);
  };

  /** The message ts the share made in this chat, read from the files the share answers with, or null when it names none. */
  const shareTs = (body: SlackBody, channel: string): string | null => {
    const files = Array.isArray(body.files) ? body.files : [];
    const shares = asRecord(asRecord(files[0])?.shares);
    for (const scope of ['public', 'private']) {
      const posts = asRecord(shares?.[scope])?.[channel];
      const ts = Array.isArray(posts) ? asRecord(posts[0])?.ts : undefined;
      if (typeof ts === 'string' && ts !== '') return ts;
    }
    return null;
  };

  /**
   * Upload one file and share it in the chat, with the part's text as its comment.
   *
   * The file must pass the attachments check and fit the provider's cap, and
   * it is read through one descriptor before the first call. The bytes get
   * time scaled to their size. The share step is the one that makes the file
   * visible, so only its failure may read as one that landed. The receipt is
   * the share's message ts where Slack names one, so a later reply can thread
   * under it, and the file id otherwise.
   */
  const sendFile = async (intent: ChannelOutboundIntent, bot: string, cursor: SendCursor | undefined): Promise<ChannelSendResult> => {
    const policy = { stateRoot: options.stateRoot, identity: options.identity, extraRoots: options.fileRoots };
    const file = readSendableFile(intent.filePath ?? '', policy, FILE_SIZE_MAX.slack ?? 0);
    if (!file.ok) return notShared(file.reason, `Slack refused the file: ${file.detail ?? file.reason}`);
    const bytes = file.value.bytes;

    // A file is one part, so the cut is the comment alone.
    cursorParts(() => [intent.text], cursor);
    await pacer.wait(intent.conversationId, false);

    const ticket = await call('files.getUploadURLExternal', bot, { filename: file.value.name, length: bytes.byteLength }, AbortSignal.timeout(sendTimeoutMs), true);
    if (ticket.kind !== 'ok') return beforeShare(ticket, bot, 'files.getUploadURLExternal');
    const uploadUrl = ticket.body.upload_url;
    const fileId = ticket.body.file_id;
    if (typeof uploadUrl !== 'string' || uploadUrl === '' || typeof fileId !== 'string' || fileId === '') {
      return notShared('unreadable-response', 'Slack files.getUploadURLExternal named no upload address');
    }

    let posted: FetchResponseLike;
    try {
      posted = await uploadImpl(uploadUrl, { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: bytes, signal: AbortSignal.timeout(uploadTimeoutMs(bytes.byteLength, sendTimeoutMs)) });
    } catch (error: unknown) {
      const transport: CallResult = { kind: 'transport', message: error instanceof Error ? error.message : String(error), code: errorCodeOf(error) };
      return beforeShare(transport, bot, 'file upload');
    }
    if (posted.status !== 200) return notShared('rejected', `Slack file upload rejected with HTTP ${posted.status}`);

    const share: Record<string, unknown> = { files: [{ id: fileId, title: file.value.name }], channel_id: intent.conversationId };
    const thread = typeof intent.chatThreadId === 'string' && intent.chatThreadId !== '' ? intent.chatThreadId : intent.threadId;
    if (typeof thread === 'string' && thread !== '') share.thread_ts = thread;
    if (intent.text !== '') share.initial_comment = escapeSlackText(intent.text);
    const done = await call('files.completeUploadExternal', bot, share, AbortSignal.timeout(sendTimeoutMs));
    if (done.kind !== 'ok') return { ok: false, error: sendError(done, bot, false, 'files.completeUploadExternal') };
    const id = shareTs(done.body, intent.conversationId) ?? fileId;
    cursor?.landed(0, id);
    return { ok: true, receipt: { platformMessageIds: [id], primaryPlatformMessageId: id } };
  };

  // ─── the lookup ───

  /** The ts of the message in one history page that carries the part's metadata, or null when none does. */
  const findPart = (messages: unknown, query: ReconcileQuery): string | null => {
    if (!Array.isArray(messages)) return null;
    for (const message of messages as unknown[]) {
      const fields = asRecord(message);
      const metadata = asRecord(fields?.metadata);
      const payload = asRecord(metadata?.event_payload);
      if (metadata?.event_type !== SLACK_SEND_EVENT || payload === null) continue;
      if (payload.key === query.idempotencyKey && payload.part === query.part && typeof fields?.ts === 'string') return fields.ts;
    }
    return null;
  };

  /**
   * Look one part up by the metadata its post carried: the chat's history, or
   * the thread's replies when it was posted in a thread, from just before the
   * entry was queued, less the allowed clock skew. A match is a definite sent.
   * Nothing else is definite: no match proves nothing, because a person may
   * have deleted the post and a skewed clock may have started the read after
   * it, so Slack never answers not sent. A refused call, a body with no
   * message list, a history longer than the page cap and a workspace that
   * refuses metadata are unresolved too.
   */
  const reconcile = async (query: ReconcileQuery): Promise<ReconcileAnswer> => {
    // A post made without metadata carries nothing to match, so no read could find it.
    if (metadataRefused()) return { kind: 'unresolved', detail: 'this workspace refuses message metadata, so a post cannot be looked up' };
    const secret = resolveSecret(options.stateRoot, options.identity, `${options.secretName}-bot`, secretOptions);
    if (!secret.ok) return { kind: 'unresolved', detail: secret.reason };
    const bot = secret.value;
    const method = query.threadId !== null && query.threadId !== '' ? 'conversations.replies' : 'conversations.history';
    const payload: Record<string, unknown> = {
      channel: query.conversationId,
      oldest: (query.notBefore.getTime() / 1000).toFixed(6),
      inclusive: true,
      limit: 200,
      include_all_metadata: true,
    };
    if (method === 'conversations.replies') payload.ts = query.threadId;
    for (let page = 0; page < SLACK_RECONCILE_PAGES; page += 1) {
      const result = await call(method, bot, payload, AbortSignal.timeout(sendTimeoutMs), true);
      if (result.kind !== 'ok') return { kind: 'unresolved', detail: redactToken(describe(method, result), bot) };
      if (!Array.isArray(result.body.messages)) return { kind: 'unresolved', detail: `${method} answered with no message list` };
      const ts = findPart(result.body.messages, query);
      if (ts !== null) return { kind: 'sent', platformMessageId: ts };
      const next = asRecord(result.body.response_metadata)?.next_cursor;
      // A whole read with no match is still no proof: a person may have deleted the post, and a host clock ahead of Slack's may have started the read after it.
      if (result.body.has_more !== true) return { kind: 'unresolved', detail: `${method} holds no post with this key; a deleted post or a skewed clock looks the same, so this proves nothing` };
      // More messages wait, but no cursor leads to them, so the read is not whole.
      if (typeof next !== 'string' || next === '') return { kind: 'unresolved', detail: `${method} said more messages wait but gave no cursor` };
      payload.cursor = next;
    }
    return { kind: 'unresolved', detail: `${method} holds more than ${SLACK_RECONCILE_PAGES} pages since the send` };
  };

  return {
    descriptor: (): ChannelDescriptor => CHANNEL_DESCRIPTORS.slack,
    declaredCapabilities: (): ChannelCapabilities => CAPABILITY_MATRIX.slack,
    status: (): ChannelStatus => ({ running, startedAt }),
    start,
    stop,
    send,
    reconcile,
    probe,
    receive,
    rejection: () => rejected,
  };
}
