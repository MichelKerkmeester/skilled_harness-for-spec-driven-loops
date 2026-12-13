// ───────────────────────────────────────────────────────────────────
// MODULE: iMessage Channel Transport
// ───────────────────────────────────────────────────────────────────
//
// iMessage has no bot API. A Mac signed in to Messages keeps every message in
// its own SQLite database and sends through the Messages app, so this
// transport reads that database read-only for new rows and posts through
// `osascript`. Every post goes out as the operator's own Apple ID, a handle
// can be spoofed or recycled, and whether Apple's terms allow the automation
// is the operator's call, so the transport is gated twice: it runs only on
// macOS, and only once the operator has set `termsReviewed: true` in the
// channel's config entry. Every listen, every poll and every send asks the
// gate again, so clearing the flag stops the channel at once.
//
// The channel is answer-only. A linked handle may answer a prompt with a
// number, and nothing it sends ever starts a run or reaches a bot: the module
// has no path that queues a run at all. A message from a handle with no link
// is read and dropped in silence, so the people who text the operator never
// hear from the bot. The one exception is a six-digit code sent while a link
// code is pending, the only way a handle is linked.
//
// No message text is logged, and every error the module reports names a
// handle, a path or a status, never the text. The text of a post reaches
// `osascript` only as an argument to a fixed script, so quotes or AppleScript
// in a message are data and never code. The database, the sender, the clock
// and the platform are all injected, so a test runs against a fixture
// database it built and a fake sender, and never reaches Messages.

import { execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { join } from 'node:path';

import { answerItem } from './answer.js';
import { answerFromChat } from './channel-approval.js';
import { errorCodeOf, SEND_TIMEOUT_MS } from './channel-errors.js';
import { mayStartFromChat, pairChat, readLinks, resolveLink } from './channel-link.js';
import { enqueueChannel, listQueueEntries, replyKey } from './channel-queue.js';
import {
  CAPABILITY_MATRIX,
  CHANNEL_DESCRIPTORS,
  checkDeclared,
  createChatPacer,
  cursorParts,
  landedUnrecorded,
  readChannelConfig,
  readSeenRecord,
  REPLIES,
  verbRefusedReply,
  writeSeenRecord,
} from './channel.js';
import { cleanMessageText, resetCommand } from './conversation.js';
import { channelFolder, writeStateFile } from './state-root.js';

import type { ChannelAnswerFn } from './channel-approval.js';
import type { SendErrorWithWait } from './channel-queue.js';
import type {
  ChannelAdapter,
  ChannelCapabilities,
  ChannelConfigEntry,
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

/** The channel name every record this transport writes carries. */
const CHANNEL: ConfiguredChannel = 'imessage';

/** The only platform the transport runs on, because Messages exists only on Apple hardware. */
export const IMESSAGE_PLATFORM = 'darwin';

/** The refusal reason the gate gives, so the listen verb and a send name it the same way. */
export const IMESSAGE_GATE_REFUSED = 'imessage-gate-refused';

/** The refusal reason a database the process cannot open gives. Full Disk Access is the usual cause. */
export const IMESSAGE_DATABASE_UNREADABLE = 'imessage-database-unreadable';

/** The most code points one post carries. Apple publishes no limit, so a long text is cut well below any a client draws. */
export const IMESSAGE_CHUNK_CHARS = 4000;

/** How long the listener waits between two polls of the database. */
export const IMESSAGE_POLL_MS = 2_000;

/** The most rows one query reads, so a long absence is taken page by page and never held in memory at once. */
export const IMESSAGE_PAGE_ROWS = 500;

/** How long an open waits for a lock Messages holds before the poll gives up and tries again on the next one. */
export const IMESSAGE_BUSY_TIMEOUT_MS = 1_000;

/** The absolute path of the AppleScript runner, so a PATH entry can never stand in for it. */
export const OSASCRIPT_PATH = '/usr/bin/osascript';

/**
 * The handles a post may go to: a phone number in international form or an
 * email address. Neither may start with a hyphen, so osascript never reads
 * the handle, its first argument, as an option of its own.
 */
export const IMESSAGE_HANDLE_PATTERN = /^(?:\+[0-9]{6,15}|[^\s@-][^\s@]*@[^\s@]+\.[^\s@]+)$/;

/**
 * The one script every post runs. The handle and the text arrive as the
 * script's two arguments and are read as values inside it, so nothing a
 * message holds is ever parsed as AppleScript.
 */
export const IMESSAGE_SEND_SCRIPT: readonly string[] = Object.freeze([
  'on run argv',
  'set targetHandle to item 1 of argv',
  'set messageText to item 2 of argv',
  'tell application "Messages"',
  'set targetAccount to 1st account whose service type = iMessage',
  'send messageText to participant targetHandle of targetAccount',
  'end tell',
  'end run',
]);

/** Milliseconds from the Unix epoch to 2001-01-01, the epoch Messages stamps its rows from. */
const APPLE_EPOCH_MS = 978_307_200_000;

/** Above this a row's date counts nanoseconds since the Apple epoch; below it, seconds as older systems wrote. */
const NANOSECOND_DATE_FLOOR = 1e14;

/** The chat style Messages gives a group chat. */
const GROUP_CHAT_STYLE = 43;

/** The rows one poll reads: every message after the cursor, the sender's handle and whether its chat is a group. */
const ROWS_SQL = `
SELECT m.ROWID AS rowId, m.guid AS guid, m.text AS text, m.attributedBody AS body, m.date AS date,
       m.is_from_me AS fromMe, m.cache_roomnames AS roomNames, h.id AS handle,
       (SELECT c.style FROM chat_message_join j JOIN chat c ON c.ROWID = j.chat_id WHERE j.message_id = m.ROWID LIMIT 1) AS chatStyle
FROM message m
LEFT JOIN handle h ON h.ROWID = m.handle_id
WHERE m.ROWID > ?
ORDER BY m.ROWID
LIMIT ?`;

/** The newest row, which a first poll starts after, so nothing already in the database is ever answered. */
const NEWEST_SQL = 'SELECT MAX(ROWID) AS rowId FROM message';

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/** What one run of the send script came to. */
export type IMessageSendOutcome =
  | { kind: 'exit'; status: number }
  | { kind: 'spawn-failed'; code: string | null }
  | { kind: 'timeout' };

/** Runs osascript with the given arguments and no shell. A test passes a fake and never runs the real one. */
export type IMessageSender = (args: readonly string[], timeoutMs: number) => Promise<IMessageSendOutcome>;

/** The part of a prepared statement the poll calls. */
export interface IMessageStatement {
  all(...params: readonly unknown[]): unknown[];
  get(...params: readonly unknown[]): unknown;
}

/** The part of a read-only database connection the poll calls. */
export interface IMessageDatabase {
  prepare(source: string): IMessageStatement;
  close(): unknown;
}

/** Opens the database read-only. A test passes one over a fixture file. */
export type IMessageDatabaseOpener = (path: string, busyTimeoutMs: number) => IMessageDatabase;

/** The node execFile shape the default sender calls, so a test can prove the call without running osascript. */
export type ExecFileLike = (
  file: string,
  args: readonly string[],
  options: { timeout: number; killSignal: NodeJS.Signals; shell: false; windowsHide: true },
  callback: (error: (Error & { code?: unknown; killed?: boolean; signal?: unknown }) | null) => void,
) => unknown;

/** What the gate found: the transport may run, or the condition that is missing. */
export type IMessageGate = { ok: true } | { ok: false; detail: string };

/** What a start probe found, so the listen verb prints one line and picks one exit. */
export type IMessageProbeResult =
  | { ok: true; name: string }
  | { ok: false; kind: 'refused'; reason: string; detail: string };

/** Why the database could not be read: a lock the next poll outlasts, or a refusal that stops the listener. */
export type IMessageDatabaseFailure =
  | { ok: false; kind: 'locked'; detail: string }
  | { ok: false; kind: 'refused'; reason: string; detail: string };

/** What one poll did. A locked database or a row not taken is tried again on the next poll; a refusal stops the listener. */
export type IMessagePollResult =
  | { ok: true; rows: number; taken: number }
  | IMessageDatabaseFailure
  | { ok: false; kind: 'retry'; detail: string };

/** Why the listener stopped on its own, or null while it runs or after a stop it was asked for. */
export type IMessageHealth = { state: 'ok' } | { state: 'stopped'; reason: string; detail: string };

/** Everything the transport reads from its caller, so it holds no path, no clock and no process of its own. */
export interface IMessageTransportOptions {
  stateRoot: string;
  identity: string;
  checkoutRoot: string;
  /** The config entry's secret name. iMessage stores no credential, so it is accepted and never read. */
  secretName?: string;
  env?: NodeJS.ProcessEnv;
  resolveEnv?: NodeJS.ProcessEnv;
  /** The Skilled tree a confirmed skill proposal installs into. Absent means the tree this runtime ships in. */
  skilledTree?: string;
  /** Defaults to process.platform. A test passes another to prove the gate. */
  platform?: NodeJS.Platform;
  /** Defaults to the Messages database in the account's home. A test passes a fixture it built. */
  databasePath?: string;
  openDatabase?: IMessageDatabaseOpener;
  busyTimeoutMs?: number;
  sender?: IMessageSender;
  /** How long one post may run before it is ended. Defaults to SEND_TIMEOUT_MS. */
  sendTimeoutMs?: number;
  pollMs?: number;
  sleep?: (ms: number) => Promise<void>;
  now?: () => Date;
  log?: (line: string) => void;
}

/** The iMessage adapter, with the probe, one poll and the health a test drives without a loop. */
export interface IMessageTransport extends ChannelAdapter {
  /** Ask the gate, then read the newest row once, so a missing grant is named before the loop starts. */
  probe(): Promise<IMessageProbeResult>;
  /** Read every row after the cursor once and take each in row order. */
  pollOnce(): IMessagePollResult;
  /** Why the loop stopped on its own, if it did. */
  health(): IMessageHealth;
}

/** One message row as the poll reads it. */
interface MessageRow {
  rowId: number;
  guid: string;
  text: string;
  timestampUnixMs: number;
  handle: string;
}

// ───────────────────────────────────────────────────────────────────
// 3. HELPERS
// ───────────────────────────────────────────────────────────────────

/** Read one value as an object, or null when it is not one. */
function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

/** A row's whole-number column as a number, or null. */
function wholeNumber(value: unknown): number | null {
  if (typeof value === 'bigint') return Number(value);
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/**
 * Whether the gate lets the transport run.
 *
 * Both conditions are named in every refusal, so an operator who meets one
 * learns the other as well.
 *
 * @param platform - The platform the process runs on.
 * @param entry - The channel's config entry, or undefined when it has none.
 * @returns ok, or the detail naming the condition that is missing.
 */
export function imessageGate(platform: NodeJS.Platform, entry: ChannelConfigEntry | undefined): IMessageGate {
  const rule = `iMessage runs only on macOS (${IMESSAGE_PLATFORM}) with termsReviewed: true in its channel config`;
  if (platform !== IMESSAGE_PLATFORM) return { ok: false, detail: `${rule}; this host is ${platform}, so the transport stays off` };
  if (entry?.termsReviewed !== true) {
    return { ok: false, detail: `${rule}; the imessage entry has no termsReviewed: true, so the transport stays off until the operator has read Apple's terms and run bots channel setup imessage` };
  }
  return { ok: true };
}

/**
 * The text a message row carries.
 *
 * Newer systems may leave the plain column empty and keep the text only in
 * the archived attributed string, so that archive is read for its first
 * string when the column is empty. The archive layout is not documented by
 * Apple: the string follows the class name, a `+` byte and its length.
 *
 * @param text - The row's text column.
 * @param body - The row's attributedBody column.
 * @returns The text, or null when the row carries none.
 */
export function messageText(text: unknown, body: unknown): string | null {
  if (typeof text === 'string' && text !== '') return text;
  if (!(body instanceof Uint8Array)) return null;
  const bytes = Buffer.from(body);
  const marker = bytes.indexOf('NSString');
  if (marker < 0) return null;
  const plus = bytes.indexOf(0x2b, marker + 'NSString'.length);
  if (plus < 0 || plus > marker + 'NSString'.length + 8) return null;
  let at = plus + 1;
  if (at >= bytes.length) return null;
  let length = bytes[at] as number;
  at += 1;
  if (length === 0x81) {
    if (at + 2 > bytes.length) return null;
    length = bytes.readUInt16LE(at);
    at += 2;
  } else if (length === 0x82) {
    if (at + 4 > bytes.length) return null;
    length = bytes.readUInt32LE(at);
    at += 4;
  }
  if (length === 0 || at + length > bytes.length) return null;
  return bytes.subarray(at, at + length).toString('utf8');
}

/** A row's date as Unix milliseconds: nanoseconds since 2001 on current systems, seconds on older ones. */
function rowTimestamp(value: unknown): number {
  const raw = wholeNumber(value);
  if (raw === null) return APPLE_EPOCH_MS;
  return raw >= NANOSECOND_DATE_FLOOR ? APPLE_EPOCH_MS + Math.floor(raw / 1e6) : APPLE_EPOCH_MS + raw * 1000;
}

/**
 * Cut one text into the posts a message may carry, each at most `limit` code
 * points, so a character outside the basic plane is never split.
 */
function splitCodePoints(text: string, limit: number): string[] {
  const points = [...text];
  if (points.length === 0) return [''];
  const chunks: string[] = [];
  for (let start = 0; start < points.length; start += limit) chunks.push(points.slice(start, start + limit).join(''));
  return chunks;
}

/**
 * The arguments one post hands osascript: the fixed script, one line per
 * `-e`, then the handle and the text as the script's two arguments.
 *
 * @param handle - The recipient, already checked against IMESSAGE_HANDLE_PATTERN.
 * @param text - The post's text, passed as it is.
 */
export function osascriptArgs(handle: string, text: string): string[] {
  return [...IMESSAGE_SEND_SCRIPT.flatMap((line) => ['-e', line]), handle, text];
}

/**
 * The sender that runs the real osascript, through execFile and never a
 * shell, so no argument is ever split or expanded.
 *
 * @param execFileImpl - Defaults to node's execFile. A test passes a recorder.
 */
export function createOsascriptSender(execFileImpl: ExecFileLike = execFile as unknown as ExecFileLike): IMessageSender {
  return (args, timeoutMs) =>
    new Promise<IMessageSendOutcome>((resolve) => {
      execFileImpl(OSASCRIPT_PATH, args, { timeout: timeoutMs, killSignal: 'SIGKILL', shell: false, windowsHide: true }, (error) => {
        if (error === null) {
          resolve({ kind: 'exit', status: 0 });
          return;
        }
        if (error.killed === true || (typeof error.signal === 'string' && error.signal !== '')) {
          resolve({ kind: 'timeout' });
          return;
        }
        if (typeof error.code === 'number') {
          resolve({ kind: 'exit', status: error.code });
          return;
        }
        // A string code names a spawn that never ran the script, such as a missing or unrunnable binary.
        resolve({ kind: 'spawn-failed', code: errorCodeOf(error) });
      });
    });
}

/** The opener that loads the SQLite binding only when a poll first needs it, so a host that never polls never loads it. */
function defaultOpener(): IMessageDatabaseOpener {
  const requireCjs = createRequire(import.meta.url);
  return (path, busyTimeoutMs) => {
    const Database = requireCjs('better-sqlite3') as new (file: string, options: { readonly: boolean; fileMustExist: boolean; timeout: number }) => IMessageDatabase;
    return new Database(path, { readonly: true, fileMustExist: true, timeout: busyTimeoutMs });
  };
}

/** Whether a database error is a lock Messages holds for a moment, which the next poll outlasts. */
function isLockError(error: unknown): boolean {
  const code = errorCodeOf(error);
  return code !== null && (code.startsWith('SQLITE_BUSY') || code.startsWith('SQLITE_LOCKED'));
}

/** The message of a thrown value, so a log line never prints an object. */
function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

// ───────────────────────────────────────────────────────────────────
// 4. THE TRANSPORT
// ───────────────────────────────────────────────────────────────────

/**
 * Build the iMessage transport.
 *
 * @param options - The identity, the checkout and every injected effect.
 * @returns The adapter. Its start polls until stop, or until the gate or the database refuses.
 */
export function createIMessageTransport(options: IMessageTransportOptions): IMessageTransport {
  const platform = options.platform ?? process.platform;
  const databasePath = options.databasePath ?? join(homedir(), 'Library', 'Messages', 'chat.db');
  const openDatabase = options.openDatabase ?? defaultOpener();
  const busyTimeoutMs = options.busyTimeoutMs ?? IMESSAGE_BUSY_TIMEOUT_MS;
  const sender = options.sender ?? createOsascriptSender();
  const sendTimeoutMs = options.sendTimeoutMs ?? SEND_TIMEOUT_MS;
  const pollMs = options.pollMs ?? IMESSAGE_POLL_MS;
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const now = options.now ?? (() => new Date());
  const log = options.log ?? ((line: string) => { process.stderr.write(`${line}\n`); });
  // One pacer per transport, so the parts of one message and the next message to the same handle share one spacing.
  const pacer = createChatPacer(CHANNEL_DESCRIPTORS.imessage, { sleep, now });
  const cursorFile = join(channelFolder(options.stateRoot, options.identity), CHANNEL, 'cursor.json');

  let running = false;
  let startedAt: string | null = null;
  let health: IMessageHealth = { state: 'ok' };
  let sink: ChannelSink = { push: () => {} };
  // Only a stop sets this, and it is never cleared, so a transport instance runs one loop and no second one.
  let stopped = false;
  let releaseStop: () => void = () => {};
  const stopGate = new Promise<void>((resolve) => { releaseStop = resolve; });

  // ─── the gate ───

  /** Ask the gate with the config as it reads now, so a flag cleared since the last call stops the next one. */
  const gate = (): IMessageGate => {
    const config = readChannelConfig(options.stateRoot, options.identity);
    if (!config.ok) return { ok: false, detail: `the channel config did not read (${config.reason}), so the transport stays off` };
    return imessageGate(platform, config.value.channels.imessage);
  };

  // ─── the cursor ───

  /** The last row id taken, or null when no poll has run yet. A damaged file reads as none, which restarts at the newest row. */
  const readCursor = (): number | null => {
    try {
      const value = wholeNumber(asRecord(JSON.parse(readFileSync(cursorFile, 'utf8')))?.lastRowId);
      return value !== null && value >= 0 ? value : null;
    } catch {
      return null;
    }
  };

  const writeCursor = (rowId: number): void => {
    writeStateFile(cursorFile, { schemaVersion: 1, lastRowId: rowId });
  };

  // ─── the reply and the answer path ───

  const markSeen = (messageId: string): void => {
    writeSeenRecord(options.stateRoot, options.identity, { channel: CHANNEL, messageId, requestId: null }, now());
  };

  /** Queue one reply to one row. A reply that cannot be queued is logged and never thrown, because the seen record is already written. */
  const queueReply = (text: string | null, row: MessageRow): void => {
    if (text === null) return;
    const queued = enqueueChannel({
      stateRoot: options.stateRoot,
      identity: options.identity,
      key: replyKey(CHANNEL, row.handle, row.guid),
      channel: CHANNEL,
      conversationId: row.handle,
      text,
      now: now(),
    });
    if (!queued.ok) log(`bots: ${CHANNEL} reply not queued: ${queued.reason}`);
  };

  /** Whether the prompt of one item went out to one handle, the only prompt a typed reply answers. */
  const deliveredOn = (handle: string): ((itemId: string) => boolean) => (itemId) =>
    listQueueEntries(options.stateRoot, options.identity).some(
      (entry) => entry.itemId === itemId && entry.channel === CHANNEL && entry.conversationId === handle && entry.state === 'delivered',
    );

  /** The answer call one handle makes, bound to the actor its link names and to the channel:imessage surface. */
  const answerAs = (actor: string): ChannelAnswerFn => (input) => {
    const result = answerItem({
      checkoutRoot: options.checkoutRoot,
      skilledTree: options.skilledTree,
      itemId: input.itemId,
      text: input.text,
      env: options.env,
      resolveEnv: options.resolveEnv,
      actor,
      surface: `channel:${CHANNEL}`,
      now: now(),
    });
    return result.ok
      ? { ok: true, value: { status: result.value.status, itemId: result.value.itemId } }
      : { ok: false, reason: result.reason, ...(result.detail !== undefined ? { detail: result.detail } : {}) };
  };

  /** Whether a link code for this channel is waiting, the only time an unlinked handle is answered at all. */
  const codePending = (): boolean => {
    const links = readLinks(options.stateRoot, options.identity);
    if (!links.ok) throw new Error(`${links.reason}: ${links.detail ?? ''}`);
    const pending = links.value.codes.imessage;
    return pending !== undefined && Date.parse(pending.expiresAt) > now().getTime();
  };

  /**
   * Take one row from another handle in a direct chat.
   *
   * Every call is synchronous, and a throw leaves the cursor before this row,
   * so the next poll takes it again.
   */
  const takeRow = (row: MessageRow): void => {
    if (readSeenRecord(options.stateRoot, options.identity, CHANNEL, row.guid) !== null) return;

    const link = resolveLink(options.stateRoot, options.identity, CHANNEL, row.handle, row.handle);
    if (!link.ok) {
      // A damaged links file must not drop a message, so the row is taken again on the next poll.
      if (link.reason !== 'channel-unlinked') throw new Error(`${link.reason}: ${link.detail ?? ''}`);

      // Anyone may text the operator, so a handle with no link hears nothing unless it sends the code a pending link waits for.
      if (!/^[0-9]{6}$/.test(row.text.trim()) || !codePending()) return;
      const pair = pairChat({
        stateRoot: options.stateRoot,
        identity: options.identity,
        channel: CHANNEL,
        chatId: row.handle,
        senderId: row.handle,
        text: row.text,
        isGroup: false,
        now: now(),
      });
      if (!pair.ok) throw new Error(`${pair.reason}: ${pair.detail ?? ''}`);
      let pairReply: string | null = null;
      if (pair.value.kind === 'linked') pairReply = REPLIES.M10({ actor: pair.value.link.actor });
      else if (pair.value.kind === 'wrong-code') pairReply = REPLIES.M12({ codesLeft: pair.value.codesLeft });
      else if (pair.value.kind === 'locked') pairReply = REPLIES.M13({ seconds: pair.value.secondsLeft });
      markSeen(row.guid);
      queueReply(pairReply, row);
      return;
    }

    const actor = link.value.actor;
    const conversation = { id: row.handle, isGroup: false };
    const outcome = answerFromChat({
      stateRoot: options.stateRoot,
      identity: options.identity,
      channel: CHANNEL,
      conversation,
      actor,
      actionId: null,
      text: row.text,
      delivered: deliveredOn(row.handle),
      answer: answerAs(actor),
      now: now(),
    });
    if (!outcome.ok) throw new Error(`${outcome.reason}: ${outcome.detail ?? ''}`);

    let replyText: string | null = null;
    if (outcome.value.kind === 'reply') {
      replyText = outcome.value.text;
    } else {
      // A line meant for a bot is refused with the reason; any other line is a person's own chat and gets no answer.
      const text = cleanMessageText(row.text).trim();
      if (text.startsWith('@') || resetCommand(text, null) !== null) {
        // The tier refuses the start before the roster is asked, and this module has no path that queues a run either way.
        const start = mayStartFromChat(options.stateRoot, options.identity, actor, CHANNEL_DESCRIPTORS[CHANNEL], 'start');
        replyText = start === 'roster-missing' ? REPLIES.M17() : start === 'not-approver' ? REPLIES.M24({ actor }) : verbRefusedReply({ channel: CHANNEL, verb: 'start' });
      }
    }

    markSeen(row.guid);
    queueReply(replyText, row);
    const inbound: ChannelInbound = {
      channel: CHANNEL,
      messageId: row.guid,
      replyToId: null,
      timestampUnixMs: row.timestampUnixMs,
      conversation,
      sender: { id: row.handle },
      text: row.text,
      actionId: null,
      raw: { rowId: row.rowId },
    };
    sink.push(inbound);
  };

  // ─── the poll ───

  /** The refusal one open or read error is, by whether the next poll can outlast it. */
  const databaseFailure = (error: unknown): IMessageDatabaseFailure => {
    if (isLockError(error)) return { ok: false, kind: 'locked', detail: `${databasePath} is locked; the next poll tries again` };
    return {
      ok: false,
      kind: 'refused',
      reason: IMESSAGE_DATABASE_UNREADABLE,
      detail: `cannot read ${databasePath} (${errorCodeOf(error) ?? messageOf(error)}); grant Full Disk Access to ${process.execPath} in System Settings, Privacy & Security`,
    };
  };

  const pollOnce = (): IMessagePollResult => {
    const allowed = gate();
    if (!allowed.ok) return { ok: false, kind: 'refused', reason: IMESSAGE_GATE_REFUSED, detail: allowed.detail };

    let db: IMessageDatabase;
    try {
      db = openDatabase(databasePath, busyTimeoutMs);
    } catch (error: unknown) {
      return databaseFailure(error);
    }

    let last = readCursor();
    const startedFrom = last;
    let rows = 0;
    let taken = 0;
    try {
      if (last === null) {
        // A first poll starts after the newest row, so a message already in the database never answers a prompt.
        last = wholeNumber(asRecord(db.prepare(NEWEST_SQL).get())?.rowId) ?? 0;
        return { ok: true, rows: 0, taken: 0 };
      }
      const statement = db.prepare(ROWS_SQL);
      for (;;) {
        const page = statement.all(last, IMESSAGE_PAGE_ROWS);
        for (const raw of page) {
          const fields = asRecord(raw);
          const rowId = wholeNumber(fields?.rowId);
          if (fields === null || rowId === null) continue;
          rows += 1;
          const handle = fields.handle;
          const text = messageText(fields.text, fields.body);
          const group = (typeof fields.roomNames === 'string' && fields.roomNames !== '') || wholeNumber(fields.chatStyle) === GROUP_CHAT_STYLE;
          // The operator's own posts, the bot's among them, a row with no text or no handle, and every group are never read further.
          if (wholeNumber(fields.fromMe) !== 1 && !group && text !== null && typeof handle === 'string' && handle !== '' && typeof fields.guid === 'string') {
            takeRow({ rowId, guid: fields.guid, text, timestampUnixMs: rowTimestamp(fields.date), handle });
            taken += 1;
          }
          last = rowId;
        }
        if (page.length < IMESSAGE_PAGE_ROWS) break;
      }
      return { ok: true, rows, taken };
    } catch (error: unknown) {
      if (error instanceof Error && errorCodeOf(error)?.startsWith('SQLITE_') !== true) {
        // A row the pipeline could not take stays after the cursor, so the next poll takes it again.
        log(`bots: imessage row not taken: ${messageOf(error)}`);
        return { ok: false, kind: 'retry', detail: 'a row was not taken; the next poll tries again' };
      }
      return databaseFailure(error);
    } finally {
      try {
        db.close();
      } catch {
        // A close that fails leaves nothing to undo, because the connection was read-only.
      }
      if (last !== null && last !== startedFrom) writeCursor(last);
    }
  };

  const probe = async (): Promise<IMessageProbeResult> => {
    const allowed = gate();
    if (!allowed.ok) return { ok: false, kind: 'refused', reason: IMESSAGE_GATE_REFUSED, detail: allowed.detail };
    let db: IMessageDatabase;
    try {
      db = openDatabase(databasePath, busyTimeoutMs);
    } catch (error: unknown) {
      const failure = databaseFailure(error);
      return failure.kind === 'locked' ? { ok: true, name: 'this Mac' } : failure;
    }
    try {
      db.prepare(NEWEST_SQL).get();
      return { ok: true, name: 'this Mac' };
    } catch (error: unknown) {
      const failure = databaseFailure(error);
      return failure.kind === 'locked' ? { ok: true, name: 'this Mac' } : failure;
    } finally {
      try {
        db.close();
      } catch {
        // Read-only, so a failed close leaves nothing behind.
      }
    }
  };

  // ─── the send ───

  const sendError = (kind: string, message: string, retryable: boolean, sentBeforeError: boolean): SendErrorWithWait => ({
    kind,
    message,
    unsupported: false,
    retryable,
    sentBeforeError,
  });

  const send = async (intent: ChannelOutboundIntent, cursor?: SendCursor): Promise<ChannelSendResult> => {
    const refused = checkDeclared(CHANNEL, CAPABILITY_MATRIX.imessage, intent);
    if (refused !== null) return refused;

    // The gate is asked before every send, so a drain on a host the gate refuses posts nothing.
    const allowed = gate();
    if (!allowed.ok) return { ok: false, error: sendError(IMESSAGE_GATE_REFUSED, allowed.detail, false, false) };

    const handle = intent.conversationId;
    if (!IMESSAGE_HANDLE_PATTERN.test(handle)) {
      return { ok: false, error: sendError('imessage-handle-invalid', 'an iMessage handle is a +number or an email address', false, false) };
    }

    const { parts, fromPart } = cursorParts(() => splitCodePoints(intent.text, IMESSAGE_CHUNK_CHARS), cursor);
    const ids: string[] = [];
    for (let index = fromPart; index < parts.length; index += 1) {
      // The pacing wait comes first, so the send timeout starts only once the post is allowed.
      await pacer.wait(handle, false);
      const outcome = await sender(osascriptArgs(handle, parts[index] as string), sendTimeoutMs);
      const landed = landedUnrecorded(cursor, ids.length);
      if (outcome.kind === 'spawn-failed') {
        // The script never ran, so this part was not posted.
        return { ok: false, error: sendError('imessage-sender-missing', `${OSASCRIPT_PATH} could not run (${outcome.code ?? 'unknown'})`, false, landed) };
      }
      if (outcome.kind === 'timeout') {
        // Messages may have taken the post before the script was ended, so the part may have landed.
        return { ok: false, error: sendError('timeout', `${OSASCRIPT_PATH} ran past ${sendTimeoutMs} ms sending to ${handle}`, false, true) };
      }
      if (outcome.status !== 0) {
        return { ok: false, error: sendError('rejected', `Messages refused the post to ${handle}: osascript exited ${outcome.status}`, false, landed) };
      }
      // Messages returns no id for a post, so the receipt carries one of the transport's own.
      const id = `imessage-${randomBytes(8).toString('hex')}`;
      ids.push(id);
      cursor?.landed(index, id);
    }
    if (ids.length === 0) {
      return { ok: false, error: sendError('imessage-nothing-sent', 'the cursor named no part to post', false, false) };
    }
    return { ok: true, receipt: { platformMessageIds: ids, primaryPlatformMessageId: ids[0] as string } };
  };

  // ─── the loop ───

  const pause = async (ms: number): Promise<void> => {
    await Promise.race([sleep(ms), stopGate]);
  };

  const start = async (next: ChannelSink): Promise<void> => {
    if (stopped) return;
    running = true;
    startedAt = now().toISOString();
    sink = next;
    let lockedLogged = false;
    while (!stopped) {
      const result = pollOnce();
      if (!result.ok && result.kind === 'refused') {
        // A refusal the next poll cannot outlast stops the listener, and its reason is kept for the health check.
        health = { state: 'stopped', reason: result.reason, detail: result.detail };
        log(`bots: ${result.reason}: ${result.detail}`);
        break;
      }
      if (!result.ok) {
        if (!lockedLogged) log(`bots: imessage ${result.detail}`);
        lockedLogged = true;
      } else {
        lockedLogged = false;
      }
      await pause(pollMs);
    }
    running = false;
  };

  const stop = async (): Promise<void> => {
    stopped = true;
    running = false;
    releaseStop();
  };

  return {
    descriptor: (): ChannelDescriptor => CHANNEL_DESCRIPTORS.imessage,
    declaredCapabilities: (): ChannelCapabilities => CAPABILITY_MATRIX.imessage,
    status: (): ChannelStatus => ({ running, startedAt }),
    start,
    stop,
    send,
    probe,
    pollOnce,
    health: (): IMessageHealth => health,
  };
}
