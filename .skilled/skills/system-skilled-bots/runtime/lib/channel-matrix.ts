// ───────────────────────────────────────────────────────────────────
// MODULE: Matrix Channel Transport
// ───────────────────────────────────────────────────────────────────
//
// `bots channel listen matrix` runs this transport over the Matrix
// client-server API with plain HTTP calls and no Matrix library. A `/sync`
// long poll is the whole inbound path, so it needs no public URL, and the
// `next_batch` token it returns is kept in the channel's state folder, so a
// restart resumes after the last batch it finished and never hands an earlier
// event to the pipeline again. The token is saved only once every event of a
// batch was taken, and each event writes a seen record first, so a batch that
// stops part way is fetched again and only its untaken events run.
//
// Matrix is the one provider whose send takes a client transaction id: a
// second PUT with the same id on the same access token returns the first
// event and posts nothing. Each part's id is derived from the queue entry's
// key and the part's index, so a send whose outcome is uncertain, a timeout,
// a dropped socket or a server error, is reported as safe to retry and the
// queue repeats it rather than leaving it unknown. How long a homeserver
// remembers an id is the homeserver's own choice, and the queue's back-off
// stays inside minutes.
//
// End-to-end encryption needs a crypto store this runtime does not have, so an
// encrypted room is refused. A room is known to be encrypted from its
// `m.room.encryption` state, from an encrypted event the sync delivers, or
// from the state the send reads before its first post, and once known it stays
// known, because Matrix never turns encryption off. Nothing but the one
// refusal line is ever posted into such a room, and that line once per room.
//
// The access token is read from the vault inside each call that needs it and
// travels in the Authorization header only, never in a URL, a state file, a
// queue entry or a log line, and every detail that leaves the module passes
// through the redaction helper all the same. No call follows a redirect, so
// the token never reaches an address the operator did not store. Every
// network call, clock and pause is injected, so a test runs the whole loop
// against a local fake homeserver and no test reaches a real one.

import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { answerItem } from './answer.js';
import { answerFromChat } from './channel-approval.js';
import { CHANNEL_OFFLINE, errorCodeOf, isPreConnectCode, SEND_TIMEOUT_MS } from './channel-errors.js';
import { mayStartFromChat, pairChat, resolveLink } from './channel-link.js';
import { chatTarget, enqueueChannel, listQueueEntries, replyKey } from './channel-queue.js';
import { fitUtf8Head, splitUtf8Bytes } from './channel-telegram.js';
import { ATTACHMENTS_REPLY, CAPABILITY_MATRIX, CHANNEL_DESCRIPTORS, checkDeclared, claimAttachmentNotice, createChatPacer, cursorParts, landedUnrecorded, readSeenRecord, redactToken, REPLIES, RUN_RECEIPT_REPLY, verbRefusedReply, writeSeenRecord } from './channel.js';
import { addressedBot, channelConversationId, CHAT_SOURCE, cleanMessageText, removeConversation, RESET_REPLY, resetCommand, storeChannelMessage } from './conversation.js';
import { createListenerBackoff } from './listener-backoff.js';
import { raiseListenerRejection } from './needs-you.js';
import { enqueueFromCheckout } from './request-queue.js';
import { resolveSecret } from './secrets.js';
import { channelFolder, ensureChannelState, STATE_DIR_MODE, STATE_FILE_MODE, writeStateFile } from './state-root.js';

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

/** The suffix the homeserver address is stored under, derived from the channel's base secret name. */
export const MATRIX_HOMESERVER_SUFFIX = '-homeserver';

/** The most UTF-8 bytes one message part carries, the channel descriptor's own limit. */
export const MATRIX_CHUNK_BYTES = CHANNEL_DESCRIPTORS.matrix.chunkLimit;

/** How long the homeserver may hold one sync open, in milliseconds, so the loop waits on the server instead of spinning. */
export const MATRIX_SYNC_TIMEOUT_MS = 30_000;

/** How long the loop waits after the first failed sync of a row. Each further failure doubles it up to the shared cap. */
export const MATRIX_SYNC_RETRY_MS = 5_000;

/** The most timeline events one room returns per sync, so a burst between two polls is not cut to the server's small default. */
export const MATRIX_TIMELINE_LIMIT = 100;

/**
 * The one line an encrypted room is sent, once. It says what happened and what
 * to do, and names neither the bot's roster nor anything the room said.
 */
export const MATRIX_ENCRYPTED_REPLY = 'This room is end-to-end encrypted, which this bot cannot read or write yet, so nothing here was taken or sent. Message the bot from a room without encryption.';

/**
 * The line a chat is sent when it names no bot this host runs. It names
 * neither the address tried nor the bots this host runs, so a stranger learns
 * nothing about the roster.
 */
export const BOT_UNKNOWN_REPLY = 'This message names no bot this host runs. Start it with @ and the bot id, for example @digest Which channel?';

/** The message types that carry a file rather than text, answered once per room. */
const MATRIX_ATTACHMENT_TYPES: readonly string[] = Object.freeze(['m.image', 'm.file', 'm.audio', 'm.video', 'm.location']);

/** The sync filter: room timelines and state only, with no presence, typing or account data the transport never reads. */
const SYNC_FILTER = JSON.stringify({
  presence: { types: [] },
  account_data: { types: [] },
  room: { timeline: { limit: MATRIX_TIMELINE_LIMIT }, ephemeral: { types: [] }, account_data: { types: [] } },
});

/**
 * The hosts a plain http homeserver address may use, because a token sent in
 * clear text must stay on this machine. Only loopback address literals count:
 * a name such as localhost goes through the resolver, which a hosts file can
 * point anywhere.
 */
const LOOPBACK_HOSTS: readonly string[] = Object.freeze(['127.0.0.1', '[::1]']);

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/** What one HTTP call returned, the part of a fetch Response this transport reads. */
export interface MatrixResponseLike {
  status: number;
  headers: { get(name: string): string | null };
  text(): Promise<string>;
}

/** The one fetch call shape this transport makes. */
export type MatrixFetchLike = (
  url: string,
  init: { method: 'GET' | 'POST' | 'PUT'; headers: Record<string, string>; body?: string; signal?: AbortSignal; redirect: 'manual' },
) => Promise<MatrixResponseLike>;

/** What a start probe found, so setup and the listen verb print one line and pick one exit. */
export type MatrixProbeResult =
  | { ok: true; name: string }
  | { ok: false; kind: 'secret'; reason: string; detail?: string }
  | { ok: false; kind: 'rejected'; detail: string }
  | { ok: false; kind: 'failed'; detail: string };

/** What one sync did, so the loop knows whether to reset its wait, grow it or stop. */
export type MatrixSyncResult =
  | { ok: true; events: number; emitted: number }
  | { ok: false; reason: 'sync-failed' | 'sync-rejected'; detail: string; retryAfterMs: number | null };

/** Everything the transport reads from its caller, so it holds no path, no clock and no network of its own. */
export interface MatrixTransportOptions {
  stateRoot: string;
  identity: string;
  checkoutRoot: string;
  /** The vault name of the access token, the channel config entry's secret. The homeserver address derives from it. */
  secretName: string;
  env?: NodeJS.ProcessEnv;
  resolveEnv?: NodeJS.ProcessEnv;
  /** The Skilled tree a confirmed skill proposal installs into, the one bots skill propose read. Absent means the tree this runtime ships in. */
  skilledTree?: string;
  secretOptions?: SecretStoreOptions;
  fetch?: MatrixFetchLike;
  sleep?: (ms: number) => Promise<void>;
  now?: () => Date;
  log?: (line: string) => void;
  /** How long one probe call, state read, send or edit waits for the homeserver. Defaults to SEND_TIMEOUT_MS. */
  sendTimeoutMs?: number;
  /** How long the homeserver may hold one sync open. Defaults to MATRIX_SYNC_TIMEOUT_MS. */
  syncTimeoutMs?: number;
}

/** The Matrix adapter, with the probe and the single sync a test drives without a loop. */
export interface MatrixTransport extends ChannelAdapter {
  /** Read the token and the homeserver address, then ask the homeserver whose token it is. */
  probe(): Promise<MatrixProbeResult>;
  /** One sync call and every event it returned, then the saved token. */
  syncOnce(): Promise<MatrixSyncResult>;
  /** Why the loop stopped on a rejected token, or null while it has not. */
  rejection(): ListenerRejection | null;
}

/** The channel name every record this transport writes carries. */
const CHANNEL: ConfiguredChannel = 'matrix';

/** One inbound event the pipeline takes, normalised from the homeserver's own shape. */
interface InboundEvent {
  /** The seen-record id, the event id here. */
  messageId: string;
  /** The room id. */
  chatId: string;
  /** Always false, because Matrix marks no room as a group. */
  isGroup: boolean;
  /** The sender's user id. */
  senderId: string;
  text: string;
  /** Always null, because Matrix declares no buttons. */
  actionId: string | null;
  timestampUnixMs: number;
  raw: unknown;
}

/** The token and the homeserver one call reads, or why it cannot. */
type MatrixSettings =
  | { ok: true; token: string; base: string }
  | { ok: false; kind: 'secret'; reason: string; detail?: string }
  | { ok: false; kind: 'invalid'; detail: string };

/** What one call returned. A body that is not a JSON object reads as null, so a caller tells it apart from one that refuses. */
type CallResult =
  | { kind: 'response'; status: number; body: Record<string, unknown> | null; retryAfterMs: number | null }
  | { kind: 'transport'; message: string; code: string | null };

/** The saved sync position of one identity's Matrix listener. */
interface SyncFile {
  schemaVersion: 1;
  nextBatch: string;
  savedAt: string;
}

// ───────────────────────────────────────────────────────────────────
// 3. HELPERS
// ───────────────────────────────────────────────────────────────────

/** Read one value as an object, or null when it is not one. */
function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

/** Read one value as an array, or an empty one when it is not one. */
function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

/** The message of a thrown value, so a log line never prints an object. */
function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** The short hash a room id is filed under, so no provider id reaches a path. */
function roomHash(roomId: string): string {
  return createHash('sha256').update(roomId).digest('hex');
}

/**
 * The homeserver address a call is made under, or the reason it is refused.
 *
 * Plain http is taken only for a loopback host, because the token travels in
 * a header and a server elsewhere would read it off the wire. An address that
 * carries a user, a query or a fragment is refused, so a URL a call builds is
 * the homeserver and the API path and nothing an error could echo.
 *
 * @param raw - The stored homeserver address.
 * @returns The address with no trailing slash, or the refusal detail.
 */
export function matrixHomeserverBase(raw: string): { ok: true; value: string } | { ok: false; detail: string } {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return { ok: false, detail: 'the stored homeserver address is not a URL' };
  }
  if (url.username !== '' || url.password !== '' || url.search !== '' || url.hash !== '') {
    return { ok: false, detail: 'the homeserver address must carry no user, query or fragment' };
  }
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && LOOPBACK_HOSTS.includes(url.hostname))) {
    return { ok: false, detail: 'the homeserver address must be https, or http on this machine only' };
  }
  return { ok: true, value: `${url.origin}${url.pathname}`.replace(/\/+$/, '') };
}

/**
 * The transaction id one part of one queue entry is sent under.
 *
 * It depends on nothing but the entry's key and the part's index, so a retry
 * of the same part, in this process or after a restart, carries the same id
 * and the homeserver answers it with the event the first try posted.
 *
 * @param idempotencyKey - The queue entry's key.
 * @param part - The part's index, from 0.
 */
export function matrixTxnId(idempotencyKey: string, part: number): string {
  const digest = createHash('sha256').update(idempotencyKey).digest('hex').slice(0, 32);
  return `skilled-${digest}-${part}`;
}

/**
 * The text a reply carries once the quote of the message it answers is taken
 * off. A client that keeps reply fallbacks starts the body with that quote,
 * every line led by `> `, then one blank line, so a typed `2` would otherwise
 * read as a quote and not as a choice.
 */
function stripReplyFallback(body: string): string {
  const lines = body.split('\n');
  if (lines.length === 0 || !lines[0].startsWith('> ')) return body;
  let at = 0;
  while (at < lines.length && lines[at].startsWith('>')) at += 1;
  if (at < lines.length && lines[at] === '') at += 1;
  return lines.slice(at).join('\n');
}

// ───────────────────────────────────────────────────────────────────
// 4. STATE
// ───────────────────────────────────────────────────────────────────

/** The folder this transport keeps its own state in, beside the channel's queue and seen records. Creates nothing. */
export function matrixStateFolder(stateRoot: string, identity: string): string {
  return join(channelFolder(stateRoot, identity), 'matrix');
}

/** The file the sync position is saved in. Creates nothing. */
export function matrixSyncFile(stateRoot: string, identity: string): string {
  return join(matrixStateFolder(stateRoot, identity), 'sync.json');
}

/**
 * Read the saved sync position.
 *
 * @returns The `next_batch` token, or null when none was saved or the file does not hold one.
 */
export function readSyncToken(stateRoot: string, identity: string): string | null {
  let text: string;
  try {
    text = readFileSync(matrixSyncFile(stateRoot, identity), 'utf8');
  } catch {
    return null;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  const file = asRecord(parsed);
  return typeof file?.nextBatch === 'string' && file.nextBatch !== '' ? file.nextBatch : null;
}

/** Save the sync position, so a restart resumes after it. Only the listener that holds the listen lease writes it. */
function writeSyncToken(stateRoot: string, identity: string, nextBatch: string, now: Date): void {
  ensureChannelState(stateRoot, identity);
  const file: SyncFile = { schemaVersion: 1, nextBatch, savedAt: now.toISOString() };
  writeStateFile(matrixSyncFile(stateRoot, identity), file);
}

/**
 * Create one marker file once.
 *
 * @returns True when this call created it, false when it already existed.
 */
function createMarker(file: string, body: unknown): boolean {
  mkdirSync(dirname(file), { recursive: true, mode: STATE_DIR_MODE });
  try {
    writeFileSync(file, `${JSON.stringify(body)}\n`, { mode: STATE_FILE_MODE, flag: 'wx' });
    return true;
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException | null)?.code === 'EEXIST') return false;
    throw error;
  }
}

/** The marker that says one room is encrypted. Creates nothing. */
function encryptedMarker(stateRoot: string, identity: string, roomId: string): string {
  return join(matrixStateFolder(stateRoot, identity), 'encrypted', `${roomHash(roomId)}.json`);
}

/** Whether one room is known to be end-to-end encrypted. Reads one path and writes nothing. */
export function roomEncrypted(stateRoot: string, identity: string, roomId: string): boolean {
  try {
    readFileSync(encryptedMarker(stateRoot, identity, roomId));
    return true;
  } catch {
    return false;
  }
}

/** Record that one room is end-to-end encrypted. Matrix never turns encryption off, so the marker is never removed. */
export function markRoomEncrypted(stateRoot: string, identity: string, roomId: string, now: Date = new Date()): void {
  ensureChannelState(stateRoot, identity);
  createMarker(encryptedMarker(stateRoot, identity, roomId), { schemaVersion: 1, channel: CHANNEL, since: now.toISOString() });
}

/**
 * Claim the one refusal an encrypted room is sent.
 *
 * The marker is created exclusively, so the listener, a drain and a
 * redelivery together tell one room once.
 *
 * @returns True when this call claimed it, false when the room was already told.
 */
function claimEncryptedNotice(stateRoot: string, identity: string, roomId: string, now: Date): boolean {
  ensureChannelState(stateRoot, identity);
  return createMarker(join(matrixStateFolder(stateRoot, identity), 'encrypted-told', `${roomHash(roomId)}.json`), {
    schemaVersion: 1,
    channel: CHANNEL,
    toldAt: now.toISOString(),
  });
}

// ───────────────────────────────────────────────────────────────────
// 5. THE TRANSPORT
// ───────────────────────────────────────────────────────────────────

/**
 * Build the Matrix transport.
 *
 * Every effect is injected, so a test drives the whole sync, the whole inbound
 * pipeline and the whole send against a local fake homeserver with no clock.
 * The transport holds only what a running listener owns: the sink, whether it
 * is running, the bot's own user id and the controller of the sync in flight.
 */
export function createMatrixTransport(options: MatrixTransportOptions): MatrixTransport {
  const fetchImpl = options.fetch ?? (globalThis.fetch as unknown as MatrixFetchLike);
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const now = options.now ?? (() => new Date());
  const log = options.log ?? ((line: string) => { process.stderr.write(`${line}\n`); });
  const secretOptions = options.secretOptions ?? {};
  const sendTimeoutMs = options.sendTimeoutMs ?? SEND_TIMEOUT_MS;
  const syncTimeoutMs = options.syncTimeoutMs ?? MATRIX_SYNC_TIMEOUT_MS;
  // One pacer per transport, so the parts of one message and the next message to the same room share one spacing.
  const pacer = createChatPacer(CHANNEL_DESCRIPTORS.matrix, { sleep, now });

  let running = false;
  let startedAt: string | null = null;
  // A sync before start has nowhere to deliver, so the field starts as a sink that drops and start replaces it.
  let sink: ChannelSink = { push: () => {} };
  let controller: AbortController | null = null;
  let rejected: ListenerRejection | null = null;
  // The bot's own user id, learned from the homeserver, so the bot never answers its own messages.
  let ownUserId: string | null = null;
  // Only a stop sets this, and it is never cleared, so a transport instance runs one loop and no second one.
  let stopped = false;
  // A stop that lands during a pause resolves this gate, so the loop wakes at once instead of waiting the delay out.
  let releaseStop: () => void = () => {};
  const stopGate = new Promise<void>((resolve) => { releaseStop = resolve; });

  // ─── the call ───

  /** Read the token, then the homeserver address, each from the vault. */
  const settings = (): MatrixSettings => {
    const token = resolveSecret(options.stateRoot, options.identity, options.secretName, secretOptions);
    if (!token.ok) {
      return token.detail === undefined ? { ok: false, kind: 'secret', reason: token.reason } : { ok: false, kind: 'secret', reason: token.reason, detail: token.detail };
    }
    const homeserver = resolveSecret(options.stateRoot, options.identity, `${options.secretName}${MATRIX_HOMESERVER_SUFFIX}`, secretOptions);
    if (!homeserver.ok) {
      return homeserver.detail === undefined
        ? { ok: false, kind: 'secret', reason: homeserver.reason }
        : { ok: false, kind: 'secret', reason: homeserver.reason, detail: homeserver.detail };
    }
    const base = matrixHomeserverBase(homeserver.value);
    if (!base.ok) return { ok: false, kind: 'invalid', detail: base.detail };
    return { ok: true, token: token.value, base: base.value };
  };

  /** The wait a refusal named, in milliseconds: the Retry-After header first, then the body's older field. */
  const retryAfterOf = (header: string | null, body: Record<string, unknown> | null): number | null => {
    if (header !== null && header.trim() !== '') {
      const seconds = Number(header);
      if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000;
    }
    const ms = body?.retry_after_ms;
    return typeof ms === 'number' && Number.isFinite(ms) && ms >= 0 ? ms : null;
  };

  /**
   * One homeserver call.
   *
   * The token rides the Authorization header and nowhere else. The body is
   * read as text once and then parsed, so a body that cannot be read is told
   * apart from one that reads and refuses.
   */
  const call = async (
    method: 'GET' | 'POST' | 'PUT',
    url: string,
    token: string,
    payload: unknown,
    signal: AbortSignal,
  ): Promise<CallResult> => {
    const headers: Record<string, string> = { authorization: `Bearer ${token}` };
    const init: Parameters<MatrixFetchLike>[1] = { method, headers, signal, redirect: 'manual' };
    if (payload !== undefined) {
      headers['content-type'] = 'application/json';
      init.body = JSON.stringify(payload);
    }
    let response: MatrixResponseLike;
    try {
      response = await fetchImpl(url, init);
    } catch (error: unknown) {
      return { kind: 'transport', message: messageOf(error), code: errorCodeOf(error) };
    }
    let text: string | null;
    try {
      text = await response.text();
    } catch {
      text = null;
    }
    let body: Record<string, unknown> | null = null;
    if (text !== null) {
      try {
        body = asRecord(JSON.parse(text));
      } catch {
        body = null;
      }
    }
    return { kind: 'response', status: response.status, body, retryAfterMs: retryAfterOf(response.headers.get('retry-after'), body) };
  };

  /** The Matrix error code a refusal carried, or null. */
  const errcodeOf = (result: Extract<CallResult, { kind: 'response' }>): string | null =>
    typeof result.body?.errcode === 'string' ? result.body.errcode : null;

  /** Whether a refusal says the token itself was refused. */
  const tokenRefused = (result: Extract<CallResult, { kind: 'response' }>): boolean =>
    result.status === 401 || errcodeOf(result) === 'M_UNKNOWN_TOKEN' || errcodeOf(result) === 'M_MISSING_TOKEN';

  /** The room path every room call is made under. */
  const roomPath = (base: string, roomId: string): string => `${base}/_matrix/client/v3/rooms/${encodeURIComponent(roomId)}`;

  // ─── the probe ───

  /** Ask the homeserver whose token this is, so the probe names the bot and the pipeline knows its own messages. */
  const whoami = async (base: string, token: string): Promise<MatrixProbeResult> => {
    const result = await call('GET', `${base}/_matrix/client/v3/account/whoami`, token, undefined, AbortSignal.timeout(sendTimeoutMs));
    if (result.kind === 'transport') {
      return { ok: false, kind: 'failed', detail: redactToken(`GET /account/whoami failed at ${base}: ${result.message}`, token) };
    }
    if (tokenRefused(result)) {
      return { ok: false, kind: 'rejected', detail: redactToken(`GET /account/whoami rejected the access token with HTTP ${result.status} at ${base}`, token) };
    }
    if (result.status !== 200) {
      return { ok: false, kind: 'failed', detail: redactToken(`GET /account/whoami answered HTTP ${result.status} at ${base}`, token) };
    }
    const userId = result.body?.user_id;
    if (typeof userId !== 'string' || userId === '') {
      return { ok: false, kind: 'failed', detail: redactToken(`GET /account/whoami returned no user id at ${base}`, token) };
    }
    ownUserId = userId;
    return { ok: true, name: userId };
  };

  const probe = async (): Promise<MatrixProbeResult> => {
    const read = settings();
    if (!read.ok) {
      if (read.kind === 'invalid') return { ok: false, kind: 'failed', detail: `matrix-homeserver-invalid: ${read.detail}` };
      return read.detail === undefined ? { ok: false, kind: 'secret', reason: read.reason } : { ok: false, kind: 'secret', reason: read.reason, detail: read.detail };
    }
    return whoami(read.base, read.token);
  };

  // ─── the seen record and the reply ───

  /** Write the seen record of one event, so a fetched-again batch is recognised before the event is pushed. */
  const markSeen = (messageId: string, requestId: string | null): void => {
    writeSeenRecord(options.stateRoot, options.identity, { channel: CHANNEL, messageId, requestId }, now());
  };

  /**
   * Queue one reply to one inbound event.
   *
   * A reply that cannot be queued is logged and never thrown, because the seen
   * record is already written and a throw would only lose the event.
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
      now: now(),
    });
    if (!queued.ok) log(`bots: ${CHANNEL} reply not queued: ${queued.reason}`);
  };

  /**
   * Queue the one refusal an encrypted room gets, once per room.
   *
   * The claim comes first, so a room that was told is never told again, and
   * the key names the room alone, so a second queue call for it adds nothing.
   */
  const queueEncryptedRefusal = (roomId: string): void => {
    if (!claimEncryptedNotice(options.stateRoot, options.identity, roomId, now())) return;
    const queued = enqueueChannel({
      stateRoot: options.stateRoot,
      identity: options.identity,
      key: replyKey(CHANNEL, roomId, 'encrypted-room'),
      channel: CHANNEL,
      conversationId: roomId,
      text: MATRIX_ENCRYPTED_REPLY,
      now: now(),
    });
    if (!queued.ok) log(`bots: ${CHANNEL} encrypted room refusal not queued: ${queued.reason}`);
  };

  /**
   * Take one message that carries a file.
   *
   * A linked room is told once that attachments are not supported yet, so the
   * message is not dropped in silence. Every other sender is dropped without
   * a reply, and a fetched-again event is dropped here.
   */
  const takeAttachment = (event: InboundEvent): void => {
    if (readSeenRecord(options.stateRoot, options.identity, CHANNEL, event.messageId) !== null) return;
    const link = resolveLink(options.stateRoot, options.identity, CHANNEL, event.chatId, event.senderId);
    // A damaged links file must not drop a message, so the event stays without a seen record.
    if (!link.ok && link.reason !== 'channel-unlinked') throw new Error(`${link.reason}: ${link.detail ?? ''}`);
    const tell = link.ok && claimAttachmentNotice(options.stateRoot, options.identity, CHANNEL, event.chatId, now());
    markSeen(event.messageId, null);
    if (tell) queueReply(ATTACHMENTS_REPLY, event);
  };

  // ─── the inbound pipeline ───

  /**
   * Take one inbound event.
   *
   * Every call it makes is synchronous, so a throw leaves the event without a
   * seen record and the sync position unsaved, and the next sync hands the
   * event over again. The steps run in this order and no other.
   */
  const takeEvent = (event: InboundEvent, sink: ChannelSink): { emitted: boolean; runStarted: boolean } => {
    // P1. An event a stopped batch already took is dropped here, because the batch is fetched again whole.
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

    // P3. The link decides whether this room may speak for an actor at all.
    const link = resolveLink(options.stateRoot, options.identity, CHANNEL, event.chatId, event.senderId);
    if (!link.ok) {
      // A damaged links file must not drop a message, so the event stays without a seen record.
      if (link.reason !== 'channel-unlinked') throw new Error(`${link.reason}: ${link.detail ?? ''}`);

      // A sender who is not the person the room linked is dropped in silence.
      if (link.detail === 'sender mismatch') {
        markSeen(event.messageId, null);
        return { emitted: false, runStarted: false };
      }

      // A room with no link pairs by the code it sends back.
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

    // P4. A linked room reaches the answer path, which owns the numbered reply grammar and the per-item lock.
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
      const reset = resetCommand(text, null);

      // An empty message reaches no bot, so it leaves the request and the reply both null.
      if (text.trim() !== '') {
        const start = mayStartFromChat(options.stateRoot, options.identity, actor, CHANNEL_DESCRIPTORS[CHANNEL], 'start');
        if (start !== 'approver') {
          // A channel whose tier lacks the start verb is refused before the roster is asked.
          // An actor the roster no longer names starts no run, so nothing is queued and the chat is told why.
          // The gate runs before the address check, so the reply is the same for any address.
          replyText = start === 'roster-missing' ? REPLIES.M17() : start === 'not-approver' ? REPLIES.M24({ actor }) : verbRefusedReply({ channel: CHANNEL, verb: 'start' });
        } else if (reset === 'other') {
          // A reset meant for another bot account in a shared room clears nothing here and is not answered.
        } else if (reset === 'reset') {
          // A reset removes this room's conversation file and nothing else: memory and run records stay.
          const conversationId = channelConversationId(CHANNEL, event.chatId, null);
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
          // The message is stored first, with its address kept, so the drain renders it as the last line of this room's conversation.
          const stored = storeChannelMessage({
            checkoutRoot: options.checkoutRoot,
            stateRoot: options.stateRoot,
            identity: options.identity,
            env: options.env ?? process.env,
            channel: CHANNEL,
            chatId: event.chatId,
            threadId: null,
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
                delivery: chatTarget(CHANNEL, event.chatId, null),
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

    // P6. The seen record is written before the sync position moves past the event.
    markSeen(event.messageId, requestId);

    // P7. A reply that cannot be queued is logged and never thrown, because the seen record is already written.
    queueReply(replyText, event);

    // P8. Only an event that reached the answer path is emitted.
    sink.push(inbound);
    return { emitted: true, runStarted: requestId !== null };
  };

  // ─── the event ───

  /**
   * Take one timeline event of one room.
   *
   * A text message is an event. A file is an attachment, answered once per
   * room. An encrypted event marks its room and queues the room's one refusal.
   * An edit, a notice another bot sent, the bot's own message and every event
   * that is not a message are passed over. An event whose shape this
   * transport does not expect is logged and skipped, so one bad event never
   * holds the rest.
   *
   * @returns Whether the event reached the answer path.
   */
  const handleEvent = (roomId: string, raw: unknown): boolean => {
    const event = asRecord(raw);
    const eventId = event?.event_id;
    const sender = event?.sender;
    const type = event?.type;
    if (event === null || typeof eventId !== 'string' || eventId === '' || typeof sender !== 'string' || sender === '' || typeof type !== 'string') {
      log(`bots: ${CHANNEL} event in a room skipped: unexpected shape`);
      return false;
    }
    if (sender === ownUserId) return false;

    const stamp = typeof event.origin_server_ts === 'number' ? event.origin_server_ts : 0;
    const shape = { messageId: eventId, chatId: roomId, isGroup: false, senderId: sender, actionId: null, timestampUnixMs: stamp, raw };

    if (type === 'm.room.encrypted') {
      markRoomEncrypted(options.stateRoot, options.identity, roomId, now());
      if (readSeenRecord(options.stateRoot, options.identity, CHANNEL, eventId) !== null) return false;
      markSeen(eventId, null);
      queueEncryptedRefusal(roomId);
      return false;
    }
    if (type === 'm.sticker') {
      takeAttachment({ ...shape, text: '' });
      return false;
    }
    if (type !== 'm.room.message') return false;

    const content = asRecord(event.content);
    const msgtype = content?.msgtype;
    if (content === null || typeof msgtype !== 'string') {
      log(`bots: ${CHANNEL} message ${eventId} skipped: unexpected shape`);
      markSeen(eventId, null);
      return false;
    }
    // An edit rewrites a message that was already taken, so it is never taken again.
    if (asRecord(content['m.relates_to'])?.rel_type === 'm.replace') {
      markSeen(eventId, null);
      return false;
    }
    if (MATRIX_ATTACHMENT_TYPES.includes(msgtype)) {
      takeAttachment({ ...shape, text: '' });
      return false;
    }
    // A notice is what bots send each other, so answering one could start two bots talking to each other forever.
    if (msgtype !== 'm.text') {
      markSeen(eventId, null);
      return false;
    }
    const body = content.body;
    if (typeof body !== 'string') {
      log(`bots: ${CHANNEL} message ${eventId} skipped: unexpected shape`);
      markSeen(eventId, null);
      return false;
    }
    const replying = asRecord(asRecord(content['m.relates_to'])?.['m.in_reply_to']) !== null;
    return takeEvent({ ...shape, text: replying ? stripReplyFallback(body) : body }, sink).emitted;
  };

  // ─── the sync ───

  const syncOnce = async (): Promise<MatrixSyncResult> => {
    const read = settings();
    if (!read.ok) {
      const detail = read.kind === 'invalid' ? `matrix-homeserver-invalid: ${read.detail}` : read.detail === undefined ? read.reason : `${read.reason}: ${read.detail}`;
      return { ok: false, reason: 'sync-failed', detail, retryAfterMs: null };
    }
    const { token, base } = read;

    if (ownUserId === null) {
      const me = await whoami(base, token);
      if (!me.ok) {
        const detail = me.kind === 'secret' ? me.reason : me.detail;
        return { ok: false, reason: me.kind === 'rejected' ? 'sync-rejected' : 'sync-failed', detail, retryAfterMs: null };
      }
    }

    const since = readSyncToken(options.stateRoot, options.identity);
    // The first sync of an identity carries history from before the listener existed, so it only learns the position and the rooms.
    const first = since === null;
    const query = new URLSearchParams({ timeout: String(first ? 0 : syncTimeoutMs), filter: SYNC_FILTER });
    if (since !== null) query.set('since', since);
    const url = `${base}/_matrix/client/v3/sync?${query.toString()}`;

    const sync = new AbortController();
    controller = sync;
    // A sync the homeserver never answers is ended past its own timeout plus the send limit, so a dead connection cannot hold the loop.
    const deadline = setTimeout(() => sync.abort(), syncTimeoutMs + sendTimeoutMs);
    try {
      const result = await call('GET', url, token, undefined, sync.signal);
      if (result.kind === 'transport') {
        // A sync the stop aborted is the loop ending, not a failure.
        if (stopped && sync.signal.aborted) return { ok: true, events: 0, emitted: 0 };
        return { ok: false, reason: 'sync-failed', detail: redactToken(`GET /sync failed at ${base}: ${result.message}`, token), retryAfterMs: null };
      }
      if (tokenRefused(result)) {
        return { ok: false, reason: 'sync-rejected', detail: redactToken(`GET /sync rejected the access token with HTTP ${result.status} at ${base}`, token), retryAfterMs: null };
      }
      if (result.status !== 200) {
        return { ok: false, reason: 'sync-failed', detail: redactToken(`GET /sync answered HTTP ${result.status} at ${base}`, token), retryAfterMs: result.status === 429 ? result.retryAfterMs : null };
      }
      const nextBatch = result.body?.next_batch;
      if (typeof nextBatch !== 'string' || nextBatch === '') {
        return { ok: false, reason: 'sync-failed', detail: redactToken(`GET /sync returned no next_batch at ${base}`, token), retryAfterMs: null };
      }

      const rooms = asRecord(result.body?.rooms);
      let events = 0;
      let emitted = 0;

      // An invite is joined, so the operator opens a direct chat and the bot is in it. A room that says it is encrypted is marked before the join.
      for (const [roomId, invite] of Object.entries(asRecord(rooms?.invite) ?? {})) {
        const state = asArray(asRecord(asRecord(invite)?.invite_state)?.events);
        if (state.some((entry) => asRecord(entry)?.type === 'm.room.encryption')) markRoomEncrypted(options.stateRoot, options.identity, roomId, now());
        const joined = await call('POST', `${roomPath(base, roomId)}/join`, token, {}, AbortSignal.timeout(sendTimeoutMs));
        if (joined.kind === 'transport' || joined.status !== 200) {
          const shown = joined.kind === 'transport' ? joined.message : `HTTP ${joined.status}`;
          log(redactToken(`bots: ${CHANNEL} could not join an invited room: ${shown}`, token));
        }
      }

      for (const [roomId, room] of Object.entries(asRecord(rooms?.join) ?? {})) {
        const joined = asRecord(room);
        const state = asArray(asRecord(joined?.state)?.events);
        const timelineRecord = asRecord(joined?.timeline);
        const timeline = asArray(timelineRecord?.events);
        // The encryption state is read before any message of the room, so a message is never answered into a room that turned encrypted in the same batch.
        for (const entry of [...state, ...timeline]) {
          if (asRecord(entry)?.type === 'm.room.encryption') markRoomEncrypted(options.stateRoot, options.identity, roomId, now());
        }
        if (first) continue;
        if (timelineRecord?.limited === true) log(`bots: ${CHANNEL} a room had more messages than one sync returns, so the earliest were skipped`);
        for (const entry of timeline) {
          events += 1;
          try {
            if (handleEvent(roomId, entry)) emitted += 1;
          } catch (error: unknown) {
            // The position is not saved, so the next sync hands this batch over again and the events it took are dropped by their seen records.
            const eventId = asRecord(entry)?.event_id;
            const shown = typeof eventId === 'string' ? eventId : 'an event';
            return { ok: false, reason: 'sync-failed', detail: redactToken(`${shown} not taken: ${messageOf(error)}`, token), retryAfterMs: null };
          }
        }
      }

      if (first) log(`bots: ${CHANNEL} first sync: earlier messages were skipped`);
      writeSyncToken(options.stateRoot, options.identity, nextBatch, now());
      return { ok: true, events, emitted };
    } finally {
      clearTimeout(deadline);
      if (controller === sync) controller = null;
    }
  };

  // ─── the send ───

  /**
   * The error one failed call reports.
   *
   * A pre-connect failure before any part landed means nothing left the host,
   * so the queue keeps the entry. A timeout, a dropped socket, a server error
   * or an unreadable success may follow a post the homeserver took, but the
   * same transaction id returns that post instead of making a second, so each
   * is reported as retryable and never as sent. A rate limit carries the wait
   * the homeserver named. Every other refusal is final, and an earlier part
   * that landed with no caller to record it makes it one that may have landed.
   */
  const sendError = (result: CallResult, token: string, base: string, what: string, landed: boolean, safe = 'the same transaction id makes the retry safe'): SendErrorWithWait => {
    const error = (kind: string, message: string, retryable: boolean, sentBeforeError: boolean): SendErrorWithWait => ({
      kind,
      message: redactToken(message, token),
      unsupported: false,
      retryable,
      sentBeforeError,
    });
    if (result.kind === 'transport') {
      if (!landed && isPreConnectCode(result.code)) return error(CHANNEL_OFFLINE, `Matrix ${what} could not reach ${base}: ${result.message} (${result.code})`, false, false);
      return error('transport-error', `Matrix ${what} failed at ${base}: ${result.message}; ${safe}`, true, false);
    }
    if (result.status === 429) {
      const limited = error('rate-limited', `Matrix ${what} was rate limited with HTTP 429 at ${base}`, true, landed);
      if (result.retryAfterMs !== null) limited.retryAfterMs = result.retryAfterMs;
      return limited;
    }
    if (result.status >= 500) return error('server-error', `Matrix ${what} answered HTTP ${result.status} at ${base}; ${safe}`, true, false);
    if (result.status === 200) return error('unreadable-response', `Matrix ${what} returned an unreadable body with HTTP 200 at ${base}; ${safe}`, true, false);
    const errcode = errcodeOf(result);
    return error('rejected', `Matrix ${what} rejected with HTTP ${result.status}${errcode === null ? '' : ` ${errcode}`} at ${base}`, false, landed);
  };

  /**
   * Whether one room is encrypted, read from the marker or else from the
   * room's own state. Reading state posts nothing, so a failed read is safe to
   * retry and never reads as a send that may have landed.
   */
  const encryptionOf = async (base: string, token: string, roomId: string): Promise<{ ok: true; encrypted: boolean } | { ok: false; error: SendErrorWithWait }> => {
    if (roomEncrypted(options.stateRoot, options.identity, roomId)) return { ok: true, encrypted: true };
    const result = await call('GET', `${roomPath(base, roomId)}/state/m.room.encryption`, token, undefined, AbortSignal.timeout(sendTimeoutMs));
    if (result.kind === 'response' && result.status === 200) {
      markRoomEncrypted(options.stateRoot, options.identity, roomId, now());
      return { ok: true, encrypted: true };
    }
    if (result.kind === 'response' && result.status === 404) return { ok: true, encrypted: false };
    // Nothing was posted, so a read that may have reached the homeserver is still not a send.
    return { ok: false, error: sendError(result, token, base, 'room state read', false, 'reading the room state posts nothing, so the retry is safe') };
  };

  /** One message event posted under one transaction id. */
  const put = (base: string, token: string, roomId: string, txnId: string, content: Record<string, unknown>): Promise<CallResult> =>
    call('PUT', `${roomPath(base, roomId)}/send/m.room.message/${encodeURIComponent(txnId)}`, token, content, AbortSignal.timeout(sendTimeoutMs));

  const send = async (intent: ChannelOutboundIntent, cursor?: SendCursor): Promise<ChannelSendResult> => {
    const refused = checkDeclared('matrix', CAPABILITY_MATRIX.matrix, intent);
    if (refused !== null) return refused;

    // An edit names the message it rewrites, so one with no message id ends here before any secret is read.
    if (intent.kind === 'edit' && (typeof intent.editMessageId !== 'string' || intent.editMessageId === '')) {
      return {
        ok: false,
        error: { kind: 'edit-target-missing', message: 'Matrix m.replace needs the id of the event it rewrites', unsupported: false, retryable: false, sentBeforeError: false },
      };
    }

    const read = settings();
    if (!read.ok) {
      const kind = read.kind === 'invalid' ? 'matrix-homeserver-invalid' : read.reason;
      const message = read.detail === undefined ? kind : `${kind}: ${read.detail}`;
      return { ok: false, error: { kind, message, unsupported: false, retryable: false, sentBeforeError: false } };
    }
    const { token, base } = read;
    const roomId = intent.conversationId;

    // An encrypted room takes its one refusal line and nothing else, so no prompt, notice or reply reaches it in plain text.
    const encryption = await encryptionOf(base, token, roomId);
    if (!encryption.ok) return { ok: false, error: encryption.error };
    if (encryption.encrypted && !(intent.kind === 'text' && intent.text === MATRIX_ENCRYPTED_REPLY)) {
      queueEncryptedRefusal(roomId);
      return {
        ok: false,
        error: {
          kind: 'room-encrypted',
          message: `Matrix room ${roomId} is end-to-end encrypted, which this transport does not support yet, so nothing was sent`,
          unsupported: false,
          retryable: false,
          sentBeforeError: false,
        },
      };
    }

    // An answered prompt is rewritten with m.replace: its last message ends with the answer line, and clients show the new text in place.
    if (intent.kind === 'edit' && typeof intent.editMessageId === 'string') {
      const target = intent.editMessageId;
      // The prompt's last message is rebuilt with the cut its send used, then the answer line is added whole.
      const chunks = splitUtf8Bytes(intent.text, MATRIX_CHUNK_BYTES);
      const suffix = typeof intent.editSuffix === 'string' && intent.editSuffix !== '' ? `\n\n${intent.editSuffix}` : '';
      const text = fitUtf8Head(chunks[chunks.length - 1], suffix, MATRIX_CHUNK_BYTES);
      const content = {
        msgtype: 'm.text',
        body: `* ${text}`,
        'm.new_content': { msgtype: 'm.text', body: text },
        'm.relates_to': { rel_type: 'm.replace', event_id: target },
      };
      // The pacing wait comes first, so the send timeout starts only once the post is allowed.
      await pacer.wait(roomId, false);
      const result = await put(base, token, roomId, matrixTxnId(intent.idempotencyKey, 0), content);
      const eventId = result.kind === 'response' && result.status === 200 ? result.body?.event_id : undefined;
      if (typeof eventId !== 'string') return { ok: false, error: sendError(result, token, base, 'edit', false) };
      return { ok: true, receipt: { platformMessageIds: [target], primaryPlatformMessageId: target } };
    }

    // The text is sent as it was queued, as plain text. A resumed send posts the parts the first send cut, each under its own transaction id.
    const { parts, fromPart } = cursorParts(() => splitUtf8Bytes(intent.text, MATRIX_CHUNK_BYTES), cursor);
    const platformMessageIds: string[] = [];
    for (let index = fromPart; index < parts.length; index += 1) {
      await pacer.wait(roomId, false);
      const result = await put(base, token, roomId, matrixTxnId(intent.idempotencyKey, index), { msgtype: 'm.text', body: parts[index] });
      const eventId = result.kind === 'response' && result.status === 200 ? result.body?.event_id : undefined;
      if (typeof eventId !== 'string' || eventId === '') {
        return { ok: false, error: sendError(result, token, base, 'send', landedUnrecorded(cursor, platformMessageIds.length)) };
      }
      platformMessageIds.push(eventId);
      cursor?.landed(index, eventId);
    }

    return { ok: true, receipt: { platformMessageIds, primaryPlatformMessageId: platformMessageIds[0] } };
  };

  // ─── the loop ───

  /** Wait one delay, or less when a stop lands first, so a stop never waits out a pause. */
  const pause = async (ms: number): Promise<void> => {
    await Promise.race([sleep(ms), stopGate]);
  };

  const start = async (next: ChannelSink): Promise<void> => {
    // A stop that landed before start leaves nothing to run, so the loop never begins.
    if (stopped) return;
    running = true;
    startedAt = now().toISOString();
    sink = next;
    const backoff = createListenerBackoff(MATRIX_SYNC_RETRY_MS);

    while (running) {
      const result = await syncOnce();
      if (result.ok) {
        const failures = backoff.succeed();
        if (failures > 0) log(`bots: ${CHANNEL} recovered after ${failures} failed syncs`);
        continue;
      }

      // A rejected token never heals on its own, so the loop ends with one notice instead of syncing forever.
      if (result.reason === 'sync-rejected') {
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
      // Only the fault that opens a row is logged, so a homeserver that stays down writes one line, not one a minute.
      const step = backoff.fail();
      if (step.first) log(`bots: ${CHANNEL} ${result.detail}`);
      // A rate limit names its own wait, and the loop never comes back before it.
      await pause(Math.max(step.waitMs, result.retryAfterMs ?? 0));
    }
  };

  const stop = async (): Promise<void> => {
    stopped = true;
    running = false;
    if (controller !== null) {
      controller.abort();
      controller = null;
    }
    releaseStop();
  };

  return {
    descriptor: (): ChannelDescriptor => CHANNEL_DESCRIPTORS.matrix,
    declaredCapabilities: (): ChannelCapabilities => CAPABILITY_MATRIX.matrix,
    status: (): ChannelStatus => ({ running, startedAt }),
    start,
    stop,
    send,
    probe,
    syncOnce,
    rejection: () => rejected,
  };
}
