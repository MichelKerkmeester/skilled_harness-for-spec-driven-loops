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
// a dropped socket, a rate limit or a server error, is reported as one that
// may have landed and that the queue may repeat under the same id. How long a
// homeserver remembers an id is the homeserver's own choice, and the id is
// scoped to the access token, so the first uncertain try of each part is
// recorded with a hash of its token, and a part whose first try is older than
// a short window or was made under another token is never posted again: the
// queue ends it unknown instead.
//
// The bot joins a room only when a linked person invites it, or when a link
// code is waiting and the invite is a direct chat, and it neither reads nor
// sends in a room that holds anyone beyond the linked person and itself.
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
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { answerItem } from './answer.js';
import { answerFromChat, notApproverReply, parseReply } from './channel-approval.js';
import { CHANNEL_OFFLINE, errorCodeOf, isPreConnectCode, SEND_TIMEOUT_MS } from './channel-errors.js';
import { LINK_CODE_TTL_MS, linkKey, MAX_PAIR_ATTEMPTS, mayStartFromChat, PAIR_LOCKOUT_SECS, pairChat, readLinks, resolveLink, spendPendingCode } from './channel-link.js';
import { chatTarget, enqueueChannel, listQueueEntries, readQueueEntry, replyKey } from './channel-queue.js';
import { fitUtf8Head, splitUtf8Bytes } from './channel-telegram.js';
import { ATTACHMENTS_REPLY, CAPABILITY_MATRIX, CHANNEL_DESCRIPTORS, checkDeclared, claimAttachmentNotice, createChatPacer, createListenerHealthWriter, cursorParts, landedUnrecorded, readSeenRecord, redactToken, REPLIES, RUN_RECEIPT_REPLY, verbRefusedReply, writeSeenRecord } from './channel.js';
import { addressedBot, channelConversationId, CHAT_SOURCE, cleanMessageText, removeConversation, RESET_REPLY, resetCommand, storeChannelMessage } from './conversation.js';
import { createListenerBackoff } from './listener-backoff.js';
import { raiseListenerRejection } from './needs-you.js';
import { enqueueFromCheckout } from './request-queue.js';
import { resolveSecret } from './secrets.js';
import { channelFolder, ensureChannelState, STATE_DIR_MODE, STATE_FILE_MODE, writeStateFile } from './state-root.js';

import type { QueueEntry, SendErrorWithWait } from './channel-queue.js';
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

/**
 * The suffix the operator's own Matrix user id is stored under, an optional
 * value. Once it is set, a link code admits only a direct chat that user
 * opens, so no other invite can win the code's window or crowd it.
 */
export const MATRIX_OPERATOR_SUFFIX = '-operator';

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

/**
 * How long after the first uncertain try of a part a retry may still repeat it
 * under the same transaction id. Homeservers keep an id for a time of their
 * own choosing, so the window stays well inside the shortest one known.
 */
export const MATRIX_RETRY_WINDOW_MS = 10 * 60_000;

/** The most pages one read of a sync gap fetches before it stops and tells the room. */
export const MATRIX_BACKFILL_PAGES = 5;

/**
 * How long before a link code was issued an invite may have arrived and still
 * be joined under that code, so an operator who opens the direct chat first
 * and runs setup after is joined, while an old invite from anyone is not.
 */
export const MATRIX_INVITE_LEAD_MS = 15 * 60_000;

/**
 * The most unanswered invites kept for a later check, newest first, so a burst
 * of invites cannot grow the file. Each inviter holds one slot, so one sender
 * cannot fill the list and push anyone else's invite out.
 */
const MATRIX_INVITES_KEPT = 20;

/** The most people a room the bot reads and sends in may hold: the linked person and the bot. */
export const MATRIX_ROOM_MEMBERS_MAX = 2;

/** The line a linked room is sent when more messages arrived than the bot could read back. */
export const MATRIX_GAP_REPLY = 'More messages arrived here while the bot was away than it could read back, so some were not taken. Send again anything that still needs an answer.';

/** The line a numbered reply gets when it replies to a prompt that is no longer open, so it never answers a different one. */
export const MATRIX_REPLY_TARGET_REPLY = 'That reply points at a prompt that is no longer open, so it answered nothing. Reply to the prompt you mean, or answer on the host.';

/**
 * The Matrix error codes that prove the homeserver stored nothing, so a send
 * refused with one is final. Any other refusal, a 4xx from a proxy with no
 * Matrix code among them, is no proof and is retried under the same id.
 */
const DEFINITE_REFUSALS: readonly string[] = Object.freeze(['M_FORBIDDEN', 'M_UNKNOWN_TOKEN', 'M_MISSING_TOKEN', 'M_TOO_LARGE', 'M_BAD_JSON', 'M_NOT_JSON']);

/** The message types that carry a file rather than text, answered once per room. */
const MATRIX_ATTACHMENT_TYPES: readonly string[] = Object.freeze(['m.image', 'm.file', 'm.audio', 'm.video', 'm.location']);

/**
 * The sync filter: room timelines and state only, with no presence, typing or
 * account data the transport never reads. Lazy-loaded members make a
 * homeserver send the room summary, the member count the transport reads.
 */
const SYNC_FILTER = JSON.stringify({
  presence: { types: [] },
  account_data: { types: [] },
  room: { timeline: { limit: MATRIX_TIMELINE_LIMIT }, state: { lazy_load_members: true }, ephemeral: { types: [] }, account_data: { types: [] } },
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
  /** The event a reply answers, from its m.in_reply_to, or null. */
  replyToId: string | null;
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

/** One invite the bot has not answered, kept so a link code issued after it can still bring the bot in. */
interface PendingInvite {
  inviter: string;
  /** Whether the inviter marked the room a direct chat. */
  direct: boolean;
  /** Whether the invite already showed a third person in the room. */
  crowded: boolean;
  /** When the invite was first seen. */
  at: string;
}

/** The first uncertain try of one part, kept so a later retry knows whether the same transaction id still covers it. */
interface UncertainTry {
  schemaVersion: 1;
  firstAt: string;
  /** A hash of the access token the try was made under, never the token. */
  token: string;
  /** The queue entry the part belongs to, so the record is removed once that entry ends. */
  key: string | null;
}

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
 * The fingerprint of an access token: a hash, so a record can tell two tokens
 * apart and never holds either.
 */
export function matrixTokenFingerprint(token: string): string {
  return createHash('sha256').update(`matrix-access-token\0${token}`).digest('hex').slice(0, 16);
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

/** The record of the first uncertain try of one transaction id. Creates nothing. */
function uncertainFile(stateRoot: string, identity: string, txnId: string): string {
  return join(matrixStateFolder(stateRoot, identity), 'uncertain', `${roomHash(txnId)}.json`);
}

/** Read the first uncertain try of one transaction id, or null when none was recorded or the record does not read. */
function readUncertainTry(stateRoot: string, identity: string, txnId: string): UncertainTry | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(uncertainFile(stateRoot, identity, txnId), 'utf8'));
  } catch {
    return null;
  }
  const file = asRecord(parsed);
  if (file === null || typeof file.firstAt !== 'string' || typeof file.token !== 'string') return null;
  return { schemaVersion: 1, firstAt: file.firstAt, token: file.token, key: typeof file.key === 'string' ? file.key : null };
}

/** Record the first uncertain try of one transaction id. A later try keeps the first record, because the window runs from the first. */
function recordUncertainTry(stateRoot: string, identity: string, txnId: string, key: string, token: string, now: Date): void {
  ensureChannelState(stateRoot, identity);
  createMarker(uncertainFile(stateRoot, identity, txnId), { schemaVersion: 1, firstAt: now.toISOString(), token: matrixTokenFingerprint(token), key });
}

/** How long a record whose entry cannot be named is kept, well past any retry it could still guard. */
const UNCERTAIN_ORPHAN_MS = 24 * 3_600_000;

/**
 * Remove the records of uncertain tries whose queue entry has ended or is
 * gone. A record of an entry still queued is kept whatever its age, because a
 * retry after a long offline wait must still meet it and stop.
 *
 * @returns How many records were removed.
 */
export function sweepMatrixUncertainTries(stateRoot: string, identity: string, now: Date = new Date()): number {
  const folder = join(matrixStateFolder(stateRoot, identity), 'uncertain');
  let names: string[];
  try {
    names = readdirSync(folder);
  } catch {
    return 0;
  }
  let removed = 0;
  for (const name of names) {
    if (!name.endsWith('.json')) continue;
    const file = join(folder, name);
    let record: Record<string, unknown> | null = null;
    try {
      record = asRecord(JSON.parse(readFileSync(file, 'utf8')));
    } catch {
      record = null;
    }
    const key = typeof record?.key === 'string' ? record.key : null;
    let ended: boolean;
    if (key === null) {
      const firstAt = typeof record?.firstAt === 'string' ? Date.parse(record.firstAt) : Number.NaN;
      ended = !(now.getTime() - firstAt <= UNCERTAIN_ORPHAN_MS);
    } else {
      const entry = readQueueEntry(stateRoot, identity, key);
      ended = entry.ok ? entry.value.state === 'delivered' || entry.value.state === 'failed' || entry.value.state === 'unknown' : entry.reason === 'queue-entry-unknown';
    }
    if (!ended) continue;
    rmSync(file, { force: true });
    removed += 1;
  }
  return removed;
}

/** Remove the record of a part that landed, so the folder holds only parts still in doubt. */
function clearUncertainTry(stateRoot: string, identity: string, txnId: string): void {
  rmSync(uncertainFile(stateRoot, identity, txnId), { force: true });
}

/** The rooms joined under one link code's window, so those still unlinked are left when the window closes. */
interface CodeWindow {
  schemaVersion: 1;
  /** The expiry of the code the window belongs to, which names it. */
  expiresAt: string;
  rooms: string[];
  /** The inviters whose direct chats all qualified, so none was joined. Absent unless the window was crowded. */
  crowd?: string[];
}

/** The file the open code window is kept in. Creates nothing. */
function windowFile(stateRoot: string, identity: string): string {
  return join(matrixStateFolder(stateRoot, identity), 'code-window.json');
}

/** Read the open code window, or null when none was recorded or the file does not read. */
function readCodeWindow(stateRoot: string, identity: string): CodeWindow | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(windowFile(stateRoot, identity), 'utf8'));
  } catch {
    return null;
  }
  const file = asRecord(parsed);
  if (typeof file?.expiresAt !== 'string' || !Array.isArray(file.rooms)) return null;
  const crowd = Array.isArray(file.crowd) ? file.crowd.filter((inviter): inviter is string => typeof inviter === 'string') : [];
  return {
    schemaVersion: 1,
    expiresAt: file.expiresAt,
    rooms: file.rooms.filter((room): room is string => typeof room === 'string'),
    ...(crowd.length > 0 ? { crowd } : {}),
  };
}

/**
 * The inviters whose direct chats all qualified for one link code, so the
 * listener joined none of them. Setup reads it while it waits for the link,
 * so the operator learns why nothing was joined.
 *
 * @param expiresAt - The expiry of the code setup issued, which names its window.
 * @returns The inviters, or null when that code's window was not crowded.
 */
export function readMatrixWindowCrowd(stateRoot: string, identity: string, expiresAt: string): string[] | null {
  const window = readCodeWindow(stateRoot, identity);
  if (window === null || window.expiresAt !== expiresAt || window.rooms.length > 0 || window.crowd === undefined) return null;
  return window.crowd;
}

/** Save the code window, or remove it once it closed. */
function writeCodeWindow(stateRoot: string, identity: string, window: CodeWindow | null): void {
  if (window === null) {
    rmSync(windowFile(stateRoot, identity), { force: true });
    return;
  }
  ensureChannelState(stateRoot, identity);
  writeStateFile(windowFile(stateRoot, identity), window);
}

/** The lockout one window's wrong codes earned, kept across restarts because Matrix counts those codes across every room. */
interface LinkWindowLockout {
  schemaVersion: 1;
  /** The expiry of the code whose wrong guesses caused the lock. */
  expiresAt: string;
  lockedUntil: string;
}

/** The file the link-window lockout is kept in. Creates nothing. */
function windowLockoutFile(stateRoot: string, identity: string): string {
  return join(matrixStateFolder(stateRoot, identity), 'code-lockout.json');
}

/** Read the link-window lockout, or null when none was recorded or the file does not read. */
function readWindowLockout(stateRoot: string, identity: string): LinkWindowLockout | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(windowLockoutFile(stateRoot, identity), 'utf8'));
  } catch {
    return null;
  }
  const file = asRecord(parsed);
  if (typeof file?.expiresAt !== 'string' || typeof file.lockedUntil !== 'string') return null;
  return { schemaVersion: 1, expiresAt: file.expiresAt, lockedUntil: file.lockedUntil };
}

/** Save the link-window lockout. */
function writeWindowLockout(stateRoot: string, identity: string, lockout: LinkWindowLockout): void {
  ensureChannelState(stateRoot, identity);
  writeStateFile(windowLockoutFile(stateRoot, identity), lockout);
}

/** The file the unanswered invites are kept in. Creates nothing. */
function invitesFile(stateRoot: string, identity: string): string {
  return join(matrixStateFolder(stateRoot, identity), 'invites.json');
}

/** Read the unanswered invites, keyed by room id. A missing or damaged file reads as none. */
function readPendingInvites(stateRoot: string, identity: string): Record<string, PendingInvite> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(invitesFile(stateRoot, identity), 'utf8'));
  } catch {
    return {};
  }
  const invites: Record<string, PendingInvite> = {};
  for (const [roomId, value] of Object.entries(asRecord(asRecord(parsed)?.invites) ?? {})) {
    const invite = asRecord(value);
    if (typeof invite?.inviter !== 'string' || typeof invite.at !== 'string') continue;
    invites[roomId] = { inviter: invite.inviter, direct: invite.direct === true, crowded: invite.crowded === true, at: invite.at };
  }
  return invites;
}

/** Save the unanswered invites: the newest one of each inviter, and the newest few of those. */
function writePendingInvites(stateRoot: string, identity: string, invites: Record<string, PendingInvite>): void {
  const inviters = new Set<string>();
  const kept = Object.entries(invites)
    .sort(([, left], [, right]) => (left.at < right.at ? 1 : left.at > right.at ? -1 : 0))
    .filter(([, invite]) => {
      if (inviters.has(invite.inviter)) return false;
      inviters.add(invite.inviter);
      return true;
    })
    .slice(0, MATRIX_INVITES_KEPT);
  ensureChannelState(stateRoot, identity);
  writeStateFile(invitesFile(stateRoot, identity), { schemaVersion: 1, invites: Object.fromEntries(kept) });
}

/** The record of how many people one room holds. Creates nothing. */
function membersFile(stateRoot: string, identity: string, roomId: string): string {
  return join(matrixStateFolder(stateRoot, identity), 'members', `${roomHash(roomId)}.json`);
}

/**
 * How many people one room holds, joined and invited, as last recorded.
 *
 * @returns The count, or null when none is recorded, which a send reads from the homeserver.
 */
export function readRoomMembers(stateRoot: string, identity: string, roomId: string): number | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(membersFile(stateRoot, identity, roomId), 'utf8'));
  } catch {
    return null;
  }
  const count = asRecord(parsed)?.count;
  return typeof count === 'number' && Number.isSafeInteger(count) && count >= 0 ? count : null;
}

/** Record how many people one room holds. */
function writeRoomMembers(stateRoot: string, identity: string, roomId: string, count: number, now: Date): void {
  ensureChannelState(stateRoot, identity);
  writeStateFile(membersFile(stateRoot, identity, roomId), { schemaVersion: 1, count, at: now.toISOString() });
}

/** Forget one room's count, so the next send reads it again from the homeserver. */
function forgetRoomMembers(stateRoot: string, identity: string, roomId: string): void {
  rmSync(membersFile(stateRoot, identity, roomId), { force: true });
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
  const health = createListenerHealthWriter({ stateRoot: options.stateRoot, identity: options.identity, channel: CHANNEL, log, now });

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
  // When the records of uncertain tries were last swept, so a sync sweeps them at most every few minutes.
  let sweptAt: number | null = null;
  // The rooms this process already logged as shared, so a busy shared room writes one line and not one per message.
  const sharedLogged = new Set<string>();
  // The window rooms a per-chat lockout closed, so a stranger who keeps sending codes gets one lockout reply and no more.
  const lockedWindowRooms = new Set<string>();
  // The lockout id each room was last told about, so the hundreds of guesses after it starts raise one reply per room and no more.
  const windowLockoutTold = new Map<string, string>();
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
   * Queue the one line a linked room gets when a sync gap could not be read
   * back, keyed by the gap's own token so a fetched-again batch queues nothing new.
   */
  const queueGapNotice = (roomId: string, gapToken: string): void => {
    const queued = enqueueChannel({
      stateRoot: options.stateRoot,
      identity: options.identity,
      key: replyKey(CHANNEL, roomId, `gap-${roomHash(gapToken).slice(0, 32)}`),
      channel: CHANNEL,
      conversationId: roomId,
      text: MATRIX_GAP_REPLY,
      now: now(),
    });
    if (!queued.ok) log(`bots: ${CHANNEL} gap notice not queued: ${queued.reason}`);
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
      replyToId: event.replyToId,
      timestampUnixMs: event.timestampUnixMs,
      conversation: { id: event.chatId, isGroup: event.isGroup },
      sender: { id: event.senderId },
      text: event.text,
      actionId: event.actionId,
      raw: event.raw,
    };

    // P3. The link decides whether this room may speak for an actor at all.
    const link = resolveLink(options.stateRoot, options.identity, CHANNEL, event.chatId, event.senderId);
    // A damaged links file must not drop a message, so the event stays without a seen record.
    if (!link.ok && link.reason !== 'channel-unlinked') throw new Error(`${link.reason}: ${link.detail ?? ''}`);

    // Matrix can open several rooms around one code, so the code's attempts and its lockout belong to the window and not to any one room.
    if (/^[0-9]{6}$/.test(event.text.trim())) {
      // A sender the room never linked gets no reply on any of these paths, which is this transport's rule everywhere, though their guess still counts against the window.
      const senderMismatch = !link.ok && link.detail === 'sender mismatch';
      const windowLockout = activeWindowLockout();
      if (windowLockout !== null) {
        // A room is told once while the lock holds, so a flood of guesses never queues a flood of replies.
        const told = windowLockoutTold.get(event.chatId) === windowLockout.lockedUntil;
        windowLockoutTold.set(event.chatId, windowLockout.lockedUntil);
        markSeen(event.messageId, null);
        queueReply(told || senderMismatch ? null : REPLIES.M13({ seconds: windowLockout.secondsLeft }), event);
        return { emitted: false, runStarted: false };
      }

      const linksForCode = readLinks(options.stateRoot, options.identity);
      if (!linksForCode.ok) throw new Error(`${linksForCode.reason}: ${linksForCode.detail ?? ''}`);
      const pendingCode = linksForCode.value.codes[CHANNEL];
      if (pendingCode !== undefined && Date.parse(pendingCode.expiresAt) > now().getTime()) {
        const attempt = spendPendingCode(options.stateRoot, options.identity, CHANNEL, event.text, now());
        if (!attempt.ok) throw new Error(`${attempt.reason}: ${attempt.detail ?? ''}`);
        if (attempt.value === 'wrong') {
          // The count lives on the code itself, so the fifth guess spends it whichever room sent it, and the window closes with it.
          const failures = pendingCode.failures + 1;
          let pairReply: string;
          if (failures >= MAX_PAIR_ATTEMPTS) {
            const lockedUntil = new Date(now().getTime() + PAIR_LOCKOUT_SECS * 1000).toISOString();
            writeWindowLockout(options.stateRoot, options.identity, { schemaVersion: 1, expiresAt: pendingCode.expiresAt, lockedUntil });
            windowLockoutTold.set(event.chatId, lockedUntil);
            pairReply = REPLIES.M13({ seconds: PAIR_LOCKOUT_SECS });
          } else {
            pairReply = REPLIES.M12({ codesLeft: MAX_PAIR_ATTEMPTS - failures });
          }
          markSeen(event.messageId, null);
          queueReply(senderMismatch ? null : pairReply, event);
          return { emitted: false, runStarted: false };
        }
      }
    }

    if (!link.ok) {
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
          // Every wrong code counted against the code, so a window room is locked out with the rest; it is told once and left when the window closes.
          if (windowRoom(event.chatId)) {
            if (lockedWindowRooms.has(event.chatId)) pairReply = null;
            lockedWindowRooms.add(event.chatId);
          }
          break;
      }

      markSeen(event.messageId, null);
      queueReply(pairReply, event);
      return { emitted: false, runStarted: false };
    }

    // P4. A linked room reaches the answer path, which owns the numbered reply grammar and the per-item lock.
    const actor = link.value.actor;
    // The queue is listed only when a prompt or a reply target needs it, so a plain message costs no read that grows with the queue.
    let listedEntries: QueueEntry[] | null = null;
    const roomEntries = (): QueueEntry[] => {
      listedEntries ??= listQueueEntries(options.stateRoot, options.identity).filter((entry) => entry.channel === CHANNEL && entry.conversationId === event.chatId);
      return listedEntries;
    };
    // A reply names the message it answers, so a typed choice that replies to one prompt never answers another.
    const replyTarget = event.replyToId;
    const outcome = answerFromChat({
      stateRoot: options.stateRoot,
      identity: options.identity,
      channel: CHANNEL,
      conversation: inbound.conversation,
      actor,
      actionId: event.actionId,
      text: event.text,
      delivered: (itemId) =>
        roomEntries().some(
          (entry) =>
            entry.itemId === itemId &&
            entry.state === 'delivered' &&
            (replyTarget === null || entry.platformMessageIds.includes(replyTarget)),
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
    } else if (
      replyTarget !== null &&
      parseReply(event.text).kind !== 'chat' &&
      roomEntries().some((entry) => entry.itemId !== null && entry.platformMessageIds.includes(replyTarget))
    ) {
      // A choice that replies to a prompt no longer open answers nothing, and the room is told so instead of hearing that no bot was named.
      replyText = MATRIX_REPLY_TARGET_REPLY;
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
          replyText = start === 'roster-missing' ? REPLIES.M17() : start === 'not-approver' ? notApproverReply(options.stateRoot, options.identity, actor, REPLIES.M24({ actor }), now()) : verbRefusedReply({ channel: CHANNEL, verb: 'start' });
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

    // A room that holds anyone beyond the linked person and the bot is read by people nobody linked, so nothing in it is taken.
    const members = readRoomMembers(options.stateRoot, options.identity, roomId);
    if (members !== null && members > MATRIX_ROOM_MEMBERS_MAX) {
      if (!sharedLogged.has(roomId)) {
        sharedLogged.add(roomId);
        log(`bots: ${CHANNEL} a room holds ${members} people, so its messages are passed over: the bot only talks in a room with the linked person alone`);
      }
      if (readSeenRecord(options.stateRoot, options.identity, CHANNEL, eventId) === null) markSeen(eventId, null);
      return false;
    }

    const stamp = typeof event.origin_server_ts === 'number' ? event.origin_server_ts : 0;
    const shape = { messageId: eventId, chatId: roomId, isGroup: false, senderId: sender, replyToId: null, actionId: null, timestampUnixMs: stamp, raw };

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
    const inReplyTo = asRecord(asRecord(content['m.relates_to'])?.['m.in_reply_to']);
    const replyToId = typeof inReplyTo?.event_id === 'string' && inReplyTo.event_id !== '' ? inReplyTo.event_id : null;
    return takeEvent({ ...shape, replyToId, text: inReplyTo !== null ? stripReplyFallback(body) : body }, sink).emitted;
  };

  // ─── the sync ───

  /** The invite one sync shows, read from the room's stripped state, or null when it holds no invite of the bot. */
  const inviteOf = (state: unknown[], at: Date): PendingInvite | null => {
    if (ownUserId === null) return null;
    const members = state.map(asRecord).filter((entry) => entry?.type === 'm.room.member' && typeof entry.state_key === 'string');
    const own = members.find((entry) => entry?.state_key === ownUserId && asRecord(entry.content)?.membership === 'invite');
    const inviter = own?.sender;
    if (typeof inviter !== 'string' || inviter === '') return null;
    const crowded = members.some((entry) => {
      const membership = asRecord(entry?.content)?.membership;
      return entry?.state_key !== ownUserId && entry?.state_key !== inviter && (membership === 'join' || membership === 'invite');
    });
    return { inviter, direct: asRecord(own?.content)?.is_direct === true, crowded, at: at.toISOString() };
  };

  /** Whether a person a Matrix room is already linked to sent one invite, which the bot always takes. */
  const fromLinked = (invite: PendingInvite, links: ReturnType<typeof readLinks>): boolean =>
    links.ok && !invite.crowded && Object.values(links.value.links).some((link) => link.channel === CHANNEL && link.senderId === invite.inviter);

  /**
   * Whether one invite qualifies under the waiting link code: a direct chat
   * that shows no third person, sent close to the code. The caller joins one
   * such invite per code, and only when it is the only one, so a stranger's
   * invites cannot win the window over the operator's or pull the bot into
   * many rooms whose wrong codes would cancel the one pending code.
   */
  const fromWindow = (invite: PendingInvite, links: ReturnType<typeof readLinks>): boolean => {
    if (!links.ok || invite.crowded || !invite.direct) return false;
    const pending = links.value.codes[CHANNEL];
    if (pending === undefined) return false;
    const expiresAt = Date.parse(pending.expiresAt);
    if (!(expiresAt > now().getTime())) return false;
    return Date.parse(invite.at) >= expiresAt - LINK_CODE_TTL_MS - MATRIX_INVITE_LEAD_MS;
  };

  /**
   * Close a code window that ended: once its code was used or ran out, every
   * room joined under it that no link names is left, so a stranger who won
   * the window keeps no room with the bot in it.
   */
  const closeCodeWindow = async (base: string, token: string, links: ReturnType<typeof readLinks>): Promise<void> => {
    const window = readCodeWindow(options.stateRoot, options.identity);
    if (window === null || !links.ok) return;
    const pending = links.value.codes[CHANNEL];
    const open = pending !== undefined && pending.expiresAt === window.expiresAt && Date.parse(pending.expiresAt) > now().getTime();
    if (open) return;
    for (const roomId of window.rooms) {
      if (links.value.links[linkKey(CHANNEL, roomId)] !== undefined) continue;
      const left = await call('POST', `${roomPath(base, roomId)}/leave`, token, {}, AbortSignal.timeout(sendTimeoutMs));
      const shown = left.kind === 'transport' ? left.message : `HTTP ${left.status}`;
      log(redactToken(`bots: ${CHANNEL} left a room joined for a link code that closed with no link (leave answered ${shown})`, token));
    }
    writeCodeWindow(options.stateRoot, options.identity, null);
  };

  /**
   * The operator's own Matrix user id, when it is stored. A value that is not
   * a user id is logged and read as unset, so a typo never admits anyone.
   */
  const operatorId = (): string | null => {
    const read = resolveSecret(options.stateRoot, options.identity, `${options.secretName}${MATRIX_OPERATOR_SUFFIX}`, secretOptions);
    if (!read.ok) return null;
    const value = read.value.trim();
    if (/^@[^\s:]+:\S+$/.test(value)) return value;
    log(`bots: ${CHANNEL} secret ${options.secretName}${MATRIX_OPERATOR_SUFFIX} is not a Matrix user id such as @you:example.org, so it is ignored`);
    return null;
  };

  /** The active window-wide pairing lock, or null when none is recorded or its time has passed. */
  const activeWindowLockout = (): { lockedUntil: string; secondsLeft: number } | null => {
    const lockout = readWindowLockout(options.stateRoot, options.identity);
    if (lockout === null) return null;
    const leftMs = Date.parse(lockout.lockedUntil) - now().getTime();
    if (leftMs > 0) return { lockedUntil: lockout.lockedUntil, secondsLeft: Math.ceil(leftMs / 1000) };
    // A lock whose time has passed is dropped, so the folder holds no record that reads as a lock.
    rmSync(windowLockoutFile(options.stateRoot, options.identity), { force: true });
    return null;
  };

  /** Whether one room was joined under the open code window and is not linked yet. */
  const windowRoom = (roomId: string): boolean => readCodeWindow(options.stateRoot, options.identity)?.rooms.includes(roomId) === true;

  /** Join one invited room, then read who it holds and leave at once when it holds a third person. */
  const joinInvited = async (base: string, token: string, roomId: string): Promise<boolean> => {
    const joined = await call('POST', `${roomPath(base, roomId)}/join`, token, {}, AbortSignal.timeout(sendTimeoutMs));
    if (joined.kind === 'transport' || joined.status !== 200) {
      const shown = joined.kind === 'transport' ? joined.message : `HTTP ${joined.status}`;
      log(redactToken(`bots: ${CHANNEL} could not join an invited room: ${shown}`, token));
      return false;
    }
    // The invite shows only part of the room, so the member list is read once joined.
    forgetRoomMembers(options.stateRoot, options.identity, roomId);
    const members = await membersOf(base, token, roomId);
    if (members.ok && members.count > MATRIX_ROOM_MEMBERS_MAX) {
      const left = await call('POST', `${roomPath(base, roomId)}/leave`, token, {}, AbortSignal.timeout(sendTimeoutMs));
      const shown = left.kind === 'transport' ? left.message : `HTTP ${left.status}`;
      log(redactToken(`bots: ${CHANNEL} left a room it was invited to, because it holds ${members.count} people (leave answered ${shown})`, token));
    }
    return true;
  };

  /**
   * How many people one room holds, from the record or else from the
   * homeserver. Reading the member list posts nothing, so a failed read is
   * safe to retry and never reads as a send that may have landed.
   */
  const membersOf = async (base: string, token: string, roomId: string): Promise<{ ok: true; count: number } | { ok: false; error: SendErrorWithWait }> => {
    const recorded = readRoomMembers(options.stateRoot, options.identity, roomId);
    if (recorded !== null) return { ok: true, count: recorded };
    const result = await call('GET', `${roomPath(base, roomId)}/joined_members`, token, undefined, AbortSignal.timeout(sendTimeoutMs));
    const joined = result.kind === 'response' && result.status === 200 ? asRecord(result.body?.joined) : null;
    if (joined === null) return { ok: false, error: sendError(result, token, base, 'room member read', false, true) };
    const count = Object.keys(joined).length;
    writeRoomMembers(options.stateRoot, options.identity, roomId, count, now());
    return { ok: true, count };
  };

  /**
   * Read back the events a limited sync left out of one room, oldest first.
   *
   * The read runs backwards from the timeline's prev_batch to the position
   * the sync started from, so it covers the gap and nothing before it, and
   * stops after a bounded number of pages. A gap the read cannot close is
   * reported, so the room is told rather than left to think it was heard.
   */
  const backfill = async (
    base: string,
    token: string,
    roomId: string,
    from: string,
    to: string,
  ): Promise<{ ok: true; events: unknown[]; closed: boolean } | { ok: false; detail: string; retryAfterMs: number | null }> => {
    const pages: unknown[][] = [];
    const oldestFirst = (): unknown[] => pages.flat().reverse();
    let cursor = from;
    for (let page = 0; page < MATRIX_BACKFILL_PAGES; page += 1) {
      const query = new URLSearchParams({ dir: 'b', from: cursor, to, limit: String(MATRIX_TIMELINE_LIMIT) });
      const result = await call('GET', `${roomPath(base, roomId)}/messages?${query.toString()}`, token, undefined, AbortSignal.timeout(sendTimeoutMs));
      // A read that may heal is tried again with the whole sync, so the position does not move past the gap.
      if (result.kind === 'transport' || result.status === 429 || result.status >= 500) {
        const shown = result.kind === 'transport' ? result.message : `HTTP ${result.status}`;
        return { ok: false, detail: redactToken(`GET /messages failed at ${base}: ${shown}`, token), retryAfterMs: result.kind === 'response' && result.status === 429 ? result.retryAfterMs : null };
      }
      if (result.status !== 200) return { ok: true, events: oldestFirst(), closed: false };
      const chunk = asArray(result.body?.chunk);
      pages.push(chunk);
      const end = result.body?.end;
      if (chunk.length === 0 || typeof end !== 'string' || end === '' || end === cursor) return { ok: true, events: oldestFirst(), closed: true };
      cursor = end;
    }
    return { ok: true, events: oldestFirst(), closed: false };
  };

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
      const links = readLinks(options.stateRoot, options.identity);
      let events = 0;
      let emitted = 0;

      // The record of an uncertain try outlives its use once the entry ended, so it is removed then.
      if (sweptAt === null || now().getTime() - sweptAt >= 5 * 60_000) {
        sweptAt = now().getTime();
        sweepMatrixUncertainTries(options.stateRoot, options.identity, now());
      }

      // A window whose code was used or ran out leaves the rooms it joined that never linked.
      await closeCodeWindow(base, token, links);

      // A sync shows an invite once, so every invite the bot has not answered is kept and checked again on each sync, because a link code issued later may admit it.
      const waiting = readPendingInvites(options.stateRoot, options.identity);
      const before = JSON.stringify(waiting);
      for (const [roomId, invite] of Object.entries(asRecord(rooms?.invite) ?? {})) {
        const state = asArray(asRecord(asRecord(invite)?.invite_state)?.events);
        // A room that says it is encrypted is marked before any join.
        if (state.some((entry) => asRecord(entry)?.type === 'm.room.encryption')) markRoomEncrypted(options.stateRoot, options.identity, roomId, now());
        const seen = inviteOf(state, now());
        if (seen === null || waiting[roomId] !== undefined) continue;
        // One slot per inviter: a newer invite from the same person replaces the older one.
        for (const [other, held] of Object.entries(waiting)) if (held.inviter === seen.inviter) delete waiting[other];
        waiting[roomId] = seen;
      }
      // A room the bot is in or has left is no longer an invite.
      for (const roomId of [...Object.keys(asRecord(rooms?.join) ?? {}), ...Object.keys(asRecord(rooms?.leave) ?? {})]) delete waiting[roomId];
      for (const [roomId, invite] of Object.entries(waiting)) {
        if (!fromLinked(invite, links)) continue;
        delete waiting[roomId];
        await joinInvited(base, token, roomId);
      }
      // The code window admits one direct chat, and only when one alone qualifies, so a flood of invites wins nothing.
      // With the operator's own id stored, only that person's invite can qualify, so no stranger can win or crowd the window.
      const operator = operatorId();
      const qualifying = Object.entries(waiting).filter(([, invite]) => fromWindow(invite, links) && (operator === null || invite.inviter === operator));
      const pendingCode = links.ok ? links.value.codes[CHANNEL] : undefined;
      const window = readCodeWindow(options.stateRoot, options.identity);
      const windowUsed = window !== null && pendingCode !== undefined && window.expiresAt === pendingCode.expiresAt && window.rooms.length > 0;
      if (qualifying.length > 1 && !windowUsed && pendingCode !== undefined) {
        const crowd = qualifying.map(([, invite]) => invite.inviter);
        log(`bots: ${CHANNEL} joined no invite for the link code, because ${qualifying.length} direct chats qualify, from ${crowd.join(', ')}`);
        // The crowd is recorded under the code, so setup can tell the operator while it waits.
        if (JSON.stringify(window?.crowd ?? null) !== JSON.stringify(crowd) || window?.expiresAt !== pendingCode.expiresAt) {
          writeCodeWindow(options.stateRoot, options.identity, { schemaVersion: 1, expiresAt: pendingCode.expiresAt, rooms: [], crowd });
        }
      } else if (qualifying.length === 1 && !windowUsed && pendingCode !== undefined) {
        const [roomId] = qualifying[0];
        delete waiting[roomId];
        if (await joinInvited(base, token, roomId)) {
          writeCodeWindow(options.stateRoot, options.identity, { schemaVersion: 1, expiresAt: pendingCode.expiresAt, rooms: [roomId] });
        }
      }
      if (JSON.stringify(waiting) !== before) {
        writePendingInvites(options.stateRoot, options.identity, waiting);
        if (Object.keys(waiting).length > 0) log(`bots: ${CHANNEL} left an invite unanswered: the bot joins only a direct chat from a linked person, or the one direct chat opened close to a waiting link code`);
      }

      // Every read the batch needs is made before any message is taken, so a read that fails stops the sync before it took a message, never partway between two rooms.
      const prepared: Array<{ roomId: string; state: unknown[]; gap: unknown[]; timeline: unknown[] }> = [];
      for (const [roomId, room] of Object.entries(asRecord(rooms?.join) ?? {})) {
        const joined = asRecord(room);
        const state = asArray(asRecord(joined?.state)?.events);
        const timelineRecord = asRecord(joined?.timeline);
        const timeline = asArray(timelineRecord?.events);

        // The room's count comes from the summary the sync carries. A membership change without one makes the next send read it again.
        const summary = asRecord(joined?.summary);
        const joinedCount = summary?.['m.joined_member_count'];
        const invitedCount = summary?.['m.invited_member_count'];
        if (typeof joinedCount === 'number' && Number.isSafeInteger(joinedCount)) {
          const invited = typeof invitedCount === 'number' && Number.isSafeInteger(invitedCount) ? invitedCount : 0;
          writeRoomMembers(options.stateRoot, options.identity, roomId, joinedCount + invited, now());
        } else if ([...state, ...timeline].some((entry) => asRecord(entry)?.type === 'm.room.member')) {
          forgetRoomMembers(options.stateRoot, options.identity, roomId);
        }

        // A limited timeline left a gap, which a linked room reads back so no answer in it is lost without a word.
        let gap: unknown[] = [];
        const prevBatch = timelineRecord?.prev_batch;
        if (!first && timelineRecord?.limited === true && since !== null) {
          const linked = links.ok && links.value.links[linkKey(CHANNEL, roomId)] !== undefined;
          if (!linked) {
            log(`bots: ${CHANNEL} a room had more messages than one sync returns, so the earliest were skipped`);
          } else if (typeof prevBatch !== 'string' || prevBatch === '') {
            log(`bots: ${CHANNEL} a linked room had more messages than one sync returns and no way to read them back`);
            queueGapNotice(roomId, nextBatch);
          } else {
            const filled = await backfill(base, token, roomId, prevBatch, since);
            if (!filled.ok) return { ok: false, reason: 'sync-failed', detail: filled.detail, retryAfterMs: filled.retryAfterMs };
            gap = filled.events;
            if (!filled.closed) {
              log(`bots: ${CHANNEL} a linked room had more messages than the bot could read back, so the room was told to send again`);
              queueGapNotice(roomId, prevBatch);
            }
          }
        }

        // A room whose count is unknown, after a membership change with no summary, is counted before any of its messages is read, so a third person who just joined never reads a reply.
        if (!first && gap.length + timeline.length > 0 && readRoomMembers(options.stateRoot, options.identity, roomId) === null) {
          const members = await membersOf(base, token, roomId);
          if (!members.ok) return { ok: false, reason: 'sync-failed', detail: members.error.message, retryAfterMs: members.error.retryAfterMs ?? null };
        }
        prepared.push({ roomId, state, gap, timeline });
      }

      for (const { roomId, state, gap, timeline } of prepared) {
        // The encryption state is read before any message of the room, so a message is never answered into a room that turned encrypted in the same batch.
        for (const entry of [...state, ...gap, ...timeline]) {
          if (asRecord(entry)?.type === 'm.room.encryption') markRoomEncrypted(options.stateRoot, options.identity, roomId, now());
        }
        if (first) continue;
        for (const entry of [...gap, ...timeline]) {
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
   * so the queue keeps the entry. A timeout, a dropped socket, a rate limit, a
   * server error, an unreadable success or a refusal with no Matrix code that
   * proves nothing was stored may follow a post the homeserver took. Each is
   * reported as one that may have landed and that the queue may repeat, because
   * the same transaction id returns that post instead of making a second. A
   * read posts nothing, so the same outcomes of a read are plainly retryable. A
   * refusal with a Matrix code that proves nothing was stored is final, and an
   * earlier part that landed with no caller to record it makes it one that may
   * have landed.
   */
  const sendError = (result: CallResult, token: string, base: string, what: string, landed: boolean, reading = false): SendErrorWithWait => {
    const error = (kind: string, message: string, retryable: boolean, sentBeforeError: boolean, idempotentRetry = false): SendErrorWithWait => ({
      kind,
      message: redactToken(message, token),
      unsupported: false,
      retryable,
      sentBeforeError,
      ...(idempotentRetry ? { idempotentRetry: true } : {}),
    });
    const uncertain = (kind: string, message: string): SendErrorWithWait => reading
      ? error(kind, `${message}; a read posts nothing, so the retry is safe`, true, false)
      : error(kind, `${message}; it may have landed, and a retry under the same transaction id posts it once`, true, true, true);
    if (result.kind === 'transport') {
      if (!landed && isPreConnectCode(result.code)) return error(CHANNEL_OFFLINE, `Matrix ${what} could not reach ${base}: ${result.message} (${result.code})`, false, false);
      return uncertain('transport-error', `Matrix ${what} failed at ${base}: ${result.message}`);
    }
    if (result.status === 429) {
      const limited = uncertain('rate-limited', `Matrix ${what} was rate limited with HTTP 429 at ${base}`);
      if (result.retryAfterMs !== null) limited.retryAfterMs = result.retryAfterMs;
      return limited;
    }
    if (result.status >= 500) return uncertain('server-error', `Matrix ${what} answered HTTP ${result.status} at ${base}`);
    if (result.status === 200) return uncertain('unreadable-response', `Matrix ${what} returned an unreadable body with HTTP 200 at ${base}`);
    const errcode = errcodeOf(result);
    if (errcode !== null && DEFINITE_REFUSALS.includes(errcode)) {
      return error('rejected', `Matrix ${what} rejected with HTTP ${result.status} ${errcode} at ${base}`, false, landed);
    }
    return uncertain('unconfirmed-refusal', `Matrix ${what} answered HTTP ${result.status}${errcode === null ? ' with no Matrix error code' : ` ${errcode}`} at ${base}, which does not prove nothing was stored`);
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
    return { ok: false, error: sendError(result, token, base, 'room state read', false, true) };
  };

  /**
   * Post one message event under one transaction id.
   *
   * A part whose first try may have landed is posted again only while the same
   * id still covers it: under the same token, and inside the retry window. Past
   * either, a second post could make a second message, so the part is not posted
   * and the queue ends the entry unknown. The pacing wait comes first, so the
   * send timeout starts only once the post is allowed.
   */
  const put = async (
    base: string,
    token: string,
    roomId: string,
    key: string,
    part: number,
    content: Record<string, unknown>,
    what: string,
    landed: boolean,
  ): Promise<{ ok: true; eventId: string } | { ok: false; error: SendErrorWithWait }> => {
    const txnId = matrixTxnId(key, part);
    const earlier = readUncertainTry(options.stateRoot, options.identity, txnId);
    if (earlier !== null) {
      const age = now().getTime() - Date.parse(earlier.firstAt);
      const stale = !(age <= MATRIX_RETRY_WINDOW_MS);
      if (stale || earlier.token !== matrixTokenFingerprint(token)) {
        const why = stale
          ? `its first try ${Number.isFinite(age) ? `${Math.round(age / 60_000)} minutes ago` : 'at an unknown time'} is older than the homeserver is trusted to remember its transaction id`
          : 'its first try was made under another access token, whose transaction ids this token does not share';
        return {
          ok: false,
          error: {
            kind: stale ? 'retry-window-passed' : 'token-changed',
            message: `Matrix ${what} may have landed and is not posted again: ${why}. Check the room by hand`,
            unsupported: false,
            retryable: false,
            sentBeforeError: true,
          },
        };
      }
    }
    await pacer.wait(roomId, false);
    const result = await call('PUT', `${roomPath(base, roomId)}/send/m.room.message/${encodeURIComponent(txnId)}`, token, content, AbortSignal.timeout(sendTimeoutMs));
    const eventId = result.kind === 'response' && result.status === 200 ? result.body?.event_id : undefined;
    if (typeof eventId === 'string' && eventId !== '') {
      clearUncertainTry(options.stateRoot, options.identity, txnId);
      return { ok: true, eventId };
    }
    const error = sendError(result, token, base, what, landed);
    if (error.idempotentRetry === true) recordUncertainTry(options.stateRoot, options.identity, txnId, key, token, now());
    return { ok: false, error };
  };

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

    // A room that holds anyone beyond the linked person and the bot would show them prompts and replies nobody meant for them.
    if (!(intent.kind === 'text' && intent.text === MATRIX_ENCRYPTED_REPLY)) {
      const members = await membersOf(base, token, roomId);
      if (!members.ok) return { ok: false, error: members.error };
      if (members.count > MATRIX_ROOM_MEMBERS_MAX) {
        return {
          ok: false,
          error: {
            kind: 'room-shared',
            message: `Matrix room ${roomId} holds ${members.count} people, and the bot sends only into a room with the linked person alone, so nothing was sent`,
            unsupported: false,
            retryable: false,
            sentBeforeError: false,
          },
        };
      }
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
      const posted = await put(base, token, roomId, intent.idempotencyKey, 0, content, 'edit', false);
      if (!posted.ok) return { ok: false, error: posted.error };
      return { ok: true, receipt: { platformMessageIds: [target], primaryPlatformMessageId: target } };
    }

    // The text is sent as it was queued, as plain text. A resumed send posts the parts the first send cut, each under its own transaction id.
    const { parts, fromPart } = cursorParts(() => splitUtf8Bytes(intent.text, MATRIX_CHUNK_BYTES), cursor);
    const platformMessageIds: string[] = [];
    for (let index = fromPart; index < parts.length; index += 1) {
      const posted = await put(base, token, roomId, intent.idempotencyKey, index, { msgtype: 'm.text', body: parts[index] }, 'send', landedUnrecorded(cursor, platformMessageIds.length));
      if (!posted.ok) return { ok: false, error: posted.error };
      platformMessageIds.push(posted.eventId);
      cursor?.landed(index, posted.eventId);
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
        health.ok();
        const failures = backoff.succeed();
        if (failures > 0) log(`bots: ${CHANNEL} recovered after ${failures} failed syncs`);
        continue;
      }

      // A rejected token never heals on its own, so the loop ends with one notice instead of syncing forever.
      if (result.reason === 'sync-rejected') {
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
      health.failed();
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
