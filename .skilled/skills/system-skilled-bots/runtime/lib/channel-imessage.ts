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
// `osascript` only as an argument to a fixed script, after `--`, so quotes,
// AppleScript or a leading hyphen in a message are data and never code.
//
// The transport has no default database and no default sender: its caller
// names both. Only the CLI passes the account's own database and the real
// osascript sender, through the two `real...` calls below, and each of those
// throws when a test runner's marker is in the environment. Under a marker
// the opener also refuses, before any open, every database path that does
// not resolve inside the system temp folder or that lands in the account's
// home folder or its Library. It opens the path it resolved, then checks the
// file SQLite actually opened is that same file before anything is read, so
// a test can only ever read a fixture it built in the temp folder.

import { execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { lstatSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir, tmpdir, userInfo } from 'node:os';
import { basename, dirname, join, resolve, sep } from 'node:path';

import { answerItem } from './answer.js';
import { answerFromChat, notApproverReply, readApprovalIndex } from './channel-approval.js';
import { errorCodeOf, SEND_TIMEOUT_MS } from './channel-errors.js';
import { linkKey, mayStartFromChat, pairChat, readLinks, resolveLink, spendPendingCode } from './channel-link.js';
import { enqueueChannel, listQueueEntries, replyKey } from './channel-queue.js';
import {
  CAPABILITY_MATRIX,
  CHANNEL_DESCRIPTORS,
  checkDeclared,
  createChatPacer,
  createListenerHealthWriter,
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

/** The refusal reason a database that opens but lacks a column the poll reads gives, as a macOS update could cause. */
export const IMESSAGE_DATABASE_SCHEMA = 'imessage-database-schema';

/** The error a real database path or the real sender raises under a test runner, so a test never reaches Messages. */
export const IMESSAGE_REAL_IO_REFUSED = 'imessage-real-io-refused-under-test';

/** The environment markers that say a test runner owns this process. Any one of them refuses real Messages I/O. */
export const TEST_RUNNER_MARKERS: readonly string[] = Object.freeze(['VITEST', 'SKILLED_BOTS_TEST']);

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
 * script's last two arguments and are read as values inside it, so nothing a
 * message holds is ever parsed as AppleScript. They are read from the end, so
 * the `--` before them is harmless whether osascript consumes it or passes it on.
 */
export const IMESSAGE_SEND_SCRIPT: readonly string[] = Object.freeze([
  'on run argv',
  'set targetHandle to item -2 of argv',
  'set messageText to item -1 of argv',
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

/**
 * A typed line that answers: one bare choice number of one to three digits and
 * nothing else. A word, `1st`, `1.5` or `1 sec` is the person's own chat, because
 * the prompt arrives in their ordinary thread with the operator.
 */
const BARE_CHOICE = /^\s*[1-9][0-9]{0,2}\s*$/;

/**
 * How far a row's own stamp may sit before the moment its prompt was sent
 * and still answer it, so a sender's clock running a little behind does not
 * turn a real reply into silence. A late iCloud backfill is older than this.
 */
const IMESSAGE_CLOCK_SKEW_MS = 60_000;

/** The service Messages names on an iMessage row. A forwarded SMS row carries another, and its sender is cheap to spoof. */
const IMESSAGE_SERVICE = 'iMessage';

/** The rows one poll reads: every message after the cursor, the sender's handle and whether its chat is a group. */
const ROWS_SQL = `
SELECT m.ROWID AS rowId, m.guid AS guid, m.text AS text, m.attributedBody AS body, m.date AS date,
       m.is_from_me AS fromMe, m.cache_roomnames AS roomNames, h.id AS handle
FROM message m
LEFT JOIN handle h ON h.ROWID = m.handle_id
WHERE m.ROWID > ? AND m.service = '${IMESSAGE_SERVICE}'
ORDER BY m.ROWID
LIMIT ?`;

/**
 * The chat styles of one page of rows, read in one query per page. A lookup
 * per row would scan the whole join table for every row wherever it has no
 * index on message_id alone, which makes a catch-up after a long absence
 * quadratic; a ranged query scans it at most once per page.
 */
const STYLES_SQL = `
SELECT j.message_id AS messageId, c.style AS style
FROM chat_message_join j
JOIN chat c ON c.ROWID = j.chat_id
WHERE j.message_id BETWEEN ? AND ?`;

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
  /** The Messages database to read. The CLI passes realIMessageDatabasePath(); a test passes a fixture it built. */
  databasePath: string;
  openDatabase?: IMessageDatabaseOpener;
  busyTimeoutMs?: number;
  /** Runs one post. The CLI passes realOsascriptSender(); a test passes a recorder. */
  sender: IMessageSender;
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
 * `-e`, then `--`, then the handle and the text as the script's last two arguments.
 *
 * @param handle - The recipient, already checked against IMESSAGE_HANDLE_PATTERN.
 * @param text - The post's text, passed as it is.
 */
export function osascriptArgs(handle: string, text: string): string[] {
  // `--` ends osascript's options, so a part that begins with a hyphen is never read as `-e` or any other flag.
  return [...IMESSAGE_SEND_SCRIPT.flatMap((line) => ['-e', line]), '--', handle, text];
}

/**
 * The sender that runs osascript through the given execFile and never a
 * shell, so no argument is ever split or expanded.
 *
 * @param execFileImpl - node's execFile from realOsascriptSender, or a recorder in a test.
 */
export function createOsascriptSender(execFileImpl: ExecFileLike): IMessageSender {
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

/**
 * Refuse real Messages I/O under a test runner.
 *
 * @param what - What the caller was about to reach, named in the error.
 * @param env - The environment to read the markers from. Defaults to the process's own.
 * @throws When any test runner marker is set, or NODE_ENV is `test`.
 */
export function assertRealMessagesIoAllowed(what: string, env: NodeJS.ProcessEnv = process.env): void {
  const marker = testRunnerMarker(env);
  if (marker !== null) throw new Error(`${IMESSAGE_REAL_IO_REFUSED}: ${what} is never reached under a test runner (${marker} is set); inject a fixture`);
}

/** The test runner marker set in an environment, or null when none is. */
function testRunnerMarker(env: NodeJS.ProcessEnv): string | null {
  return TEST_RUNNER_MARKERS.find((name) => (env[name] ?? '') !== '') ?? (env.NODE_ENV === 'test' ? 'NODE_ENV=test' : null);
}

/** The files SQLite reads beside a database by name, which a symlink could point anywhere. */
const SQLITE_SIDECARS: readonly string[] = Object.freeze(['-wal', '-shm', '-journal']);

/** A database path the test runner check resolved, and the file it found there, if any. */
export interface TestDatabaseTarget {
  /** The path with every symlink in it resolved: the path the opener opens. */
  resolved: string;
  /** The device and inode of the file at that path when it was checked, or null when there was none. */
  identity: { dev: bigint; ino: bigint } | null;
}

/** Whether a path is a folder or sits inside it, ignoring letter case, as a case-insensitive volume would. */
function within(path: string, folder: string): boolean {
  const left = path.toLowerCase();
  const right = folder.toLowerCase();
  return left === right || left.startsWith(`${right}${sep}`);
}

/** A folder with every symlink resolved, or the folder made absolute when it does not resolve. */
function realFolder(folder: string): string {
  try {
    return realpathSync.native(folder);
  } catch {
    return resolve(folder);
  }
}

/**
 * Why a resolved path may not be opened under a test runner, or null when it
 * may. The temp folder is read from TMPDIR, so the account's home folder is
 * named twice, from the account record and from HOME, and its Library is
 * refused whatever the temp folder says.
 */
function testLocationProblem(resolved: string): string | null {
  const root = realpathSync.native(tmpdir());
  const homes = [...new Set([userInfo().homedir, homedir()].map(realFolder))];
  for (const home of homes) {
    const library = join(home, 'Library');
    if (within(root, library)) return `the temp folder ${root} is itself inside ${library}`;
    if (within(resolved, library)) return 'this path is inside the home folder\'s Library';
    if (within(resolved, home) && !within(home, root)) return 'this path is inside the home folder';
  }
  return within(resolved, root) ? null : 'this path resolves outside it';
}

/** The refusal a test runner check throws. */
function testRunnerRefusal(marker: string, why: string): Error {
  return new Error(`${IMESSAGE_REAL_IO_REFUSED}: under a test runner (${marker} is set) a database must be a fixture inside the system temp folder, and ${why}; inject a fixture`);
}

/** Refuse a sidecar beside a database that is a symlink, because SQLite opens it by name. */
function refuseSidecarLinks(marker: string, resolved: string): void {
  for (const suffix of SQLITE_SIDECARS) {
    let linked = false;
    try {
      linked = lstatSync(`${resolved}${suffix}`).isSymbolicLink();
    } catch {
      // No sidecar is there, which is the usual case.
    }
    if (linked) throw testRunnerRefusal(marker, `its ${suffix} file is a symlink`);
  }
}

/**
 * Check, under a test runner, a database path before it is opened. Nothing
 * is opened: the path is made absolute, its parent folder is resolved through
 * every symlink, and a file that already exists at the name is resolved too,
 * so a symlink, a relative path, `/./`, `//` or a different letter case
 * cannot point the open anywhere else. The resolved path must sit inside the
 * system temp folder and outside the account's home folder and its Library,
 * a temp folder inside that Library is refused, and so is a `-wal`, `-shm`
 * or `-journal` file beside it that is a symlink.
 *
 * @param path - The database path the opener was handed.
 * @param env - The environment to read the markers from. Defaults to the process's own.
 * @returns The path to open and the file found there, or null when no marker is set and the path is used as given.
 * @throws When a marker is set and the path may not be opened.
 */
export function assertTestDatabasePath(path: string, env: NodeJS.ProcessEnv = process.env): TestDatabaseTarget | null {
  const marker = testRunnerMarker(env);
  if (marker === null) return null;
  let resolved: string;
  try {
    const absolute = resolve(path);
    const inParent = join(realpathSync.native(dirname(absolute)), basename(absolute));
    let exists = true;
    try {
      lstatSync(inParent);
    } catch {
      exists = false;
    }
    resolved = exists ? realpathSync.native(inParent) : inParent;
  } catch {
    throw testRunnerRefusal(marker, 'this path does not resolve to a real folder or file');
  }
  const problem = testLocationProblem(resolved);
  if (problem !== null) throw testRunnerRefusal(marker, problem);
  refuseSidecarLinks(marker, resolved);
  let identity: TestDatabaseTarget['identity'] = null;
  try {
    const found = statSync(resolved, { bigint: true });
    identity = { dev: found.dev, ino: found.ino };
  } catch {
    // No file yet: the open fails as a missing database, and a file that appears before it fails the check after it.
  }
  return { resolved, identity };
}

/**
 * Check, under a test runner, that the file SQLite opened is the one the
 * check before the open resolved, before anything is read from it. SQLite
 * reports the file it opened with every symlink resolved, so a symlink
 * swapped in between the check and the open is caught here.
 *
 * @param db - The database just opened.
 * @param target - What the check before the open found.
 * @param env - The environment to read the markers from. Defaults to the process's own.
 * @throws When the opened file is not the checked file, sits where a test may not read, or has a sidecar that is a symlink.
 */
export function assertOpenedTestDatabase(db: IMessageDatabase, target: TestDatabaseTarget, env: NodeJS.ProcessEnv = process.env): void {
  const marker = testRunnerMarker(env) ?? 'a test marker';
  const main = (db.prepare('PRAGMA database_list').all() as Array<{ name?: unknown; file?: unknown }>).find((row) => row.name === 'main');
  const file = typeof main?.file === 'string' ? main.file : '';
  if (file === '') throw testRunnerRefusal(marker, 'SQLite names no file for the database it opened');
  const problem = testLocationProblem(realpathSync.native(file));
  if (problem !== null) throw testRunnerRefusal(marker, `the file SQLite opened is not the checked one: ${problem}`);
  const opened = statSync(file, { bigint: true });
  if (target.identity === null || opened.dev !== target.identity.dev || opened.ino !== target.identity.ino) {
    throw testRunnerRefusal(marker, 'the file SQLite opened is not the file the check found');
  }
  refuseSidecarLinks(marker, target.resolved);
}

/** The account's own Messages database path, the one the CLI hands the transport. Refused under a test runner. */
export function realIMessageDatabasePath(env: NodeJS.ProcessEnv = process.env): string {
  assertRealMessagesIoAllowed('the Messages database', env);
  return accountMessagesDatabase();
}

/** The real osascript sender, the one the CLI hands the transport. Refused under a test runner. */
export function realOsascriptSender(env: NodeJS.ProcessEnv = process.env): IMessageSender {
  assertRealMessagesIoAllowed(OSASCRIPT_PATH, env);
  return createOsascriptSender(execFile as unknown as ExecFileLike);
}

/** Where Messages keeps its database in the account's home. Naming the path reads nothing. */
function accountMessagesDatabase(): string {
  return join(homedir(), 'Library', 'Messages', 'chat.db');
}

/** The opener that loads the SQLite binding only when a poll first needs it, so a host that never polls never loads it. */
function defaultOpener(): IMessageDatabaseOpener {
  const requireCjs = createRequire(import.meta.url);
  return (path, busyTimeoutMs) => {
    // Under a test runner only a fixture inside the system temp folder opens, by its resolved path, and the opened file is checked before any read.
    const target = assertTestDatabasePath(path);
    const Database = requireCjs('better-sqlite3') as new (file: string, options: { readonly: boolean; fileMustExist: boolean; timeout: number }) => IMessageDatabase;
    const db = new Database(target?.resolved ?? path, { readonly: true, fileMustExist: true, timeout: busyTimeoutMs });
    if (target !== null) {
      try {
        assertOpenedTestDatabase(db, target);
      } catch (error: unknown) {
        db.close();
        throw error;
      }
    }
    return db;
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
  const databasePath = options.databasePath;
  const openDatabase = options.openDatabase ?? defaultOpener();
  const busyTimeoutMs = options.busyTimeoutMs ?? IMESSAGE_BUSY_TIMEOUT_MS;
  const sender = options.sender;
  const sendTimeoutMs = options.sendTimeoutMs ?? SEND_TIMEOUT_MS;
  const pollMs = options.pollMs ?? IMESSAGE_POLL_MS;
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const now = options.now ?? (() => new Date());
  const log = options.log ?? ((line: string) => { process.stderr.write(`${line}\n`); });
  // One pacer per transport, so the parts of one message and the next message to the same handle share one spacing.
  const pacer = createChatPacer(CHANNEL_DESCRIPTORS.imessage, { sleep, now });
  const listenerHealth = createListenerHealthWriter({ stateRoot: options.stateRoot, identity: options.identity, channel: CHANNEL, log, now });
  const cursorFile = join(channelFolder(options.stateRoot, options.identity), CHANNEL, 'cursor.json');

  let running = false;
  let startedAt: string | null = null;
  let health: IMessageHealth = { state: 'ok' };
  // The row a failing pipeline last stopped on, so a wedged row is logged once and not every poll.
  let lastFailedRow: number | null = null;

  /**
   * The handles this channel has linked and whether a link code is waiting,
   * read once per page. On iMessage every one of the operator's ordinary
   * conversations is a stranger's row, so a catch-up after a long absence
   * must drop those rows without touching a file. The snapshot only ever lets
   * a row through to the full path, which reads the current state again, so a
   * snapshot that is out of date costs time and never drops a linked handle's
   * row or a code.
   */
  let knownLinks: { keys: ReadonlySet<string>; codeWaiting: boolean } | null = null;

  const readKnownLinks = (): void => {
    const links = readLinks(options.stateRoot, options.identity);
    if (!links.ok) throw new Error(`${links.reason}: ${links.detail ?? ''}`);
    // The keys are the ones resolveLink looks a row up by, so the snapshot and the full path can never disagree about a link.
    const keys = new Set(Object.keys(links.value.links));
    const pending = links.value.codes[CHANNEL];
    knownLinks = { keys, codeWaiting: pending !== undefined && Date.parse(pending.expiresAt) > now().getTime() };
  };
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

  /**
   * The delivered predicate for one row: a prompt counts only when its queue
   * entry to this handle is delivered and this handle was sent it no later
   * than the row was written, give or take a minute of clock skew. So a reply
   * written earlier, such as one Messages in iCloud backfills late with a new
   * row id, never answers a prompt sent after it, and the reply grammar picks
   * among the prompts this row could have meant.
   */
  const deliveredBefore = (row: MessageRow): ((itemId: string) => boolean) => {
    const index = readApprovalIndex(options.stateRoot, options.identity, now());
    if (!index.ok) throw new Error(`${index.reason}: ${index.detail ?? ''}`);
    const delivered = deliveredOn(row.handle);
    return (itemId) => {
      const holder = index.value.index.prompts[itemId]?.holders.find((entry) => entry.channel === CHANNEL && entry.conversation === row.handle);
      return holder !== undefined && Date.parse(holder.sentAt) - IMESSAGE_CLOCK_SKEW_MS <= row.timestampUnixMs && delivered(itemId);
    };
  };

  /**
   * Take one row from another handle in a direct chat.
   *
   * Every call is synchronous, and a throw leaves the cursor before this row,
   * so the next poll takes it again.
   */
  const takeRow = (row: MessageRow): void => {
    // A stranger's row that cannot be a link code is dropped here, before any file is read.
    const known = knownLinks;
    if (known !== null && !known.keys.has(linkKey(CHANNEL, row.handle)) && !(known.codeWaiting && /^[0-9]{6}$/.test(row.text.trim()))) return;

    if (readSeenRecord(options.stateRoot, options.identity, CHANNEL, row.guid) !== null) return;

    const link = resolveLink(options.stateRoot, options.identity, CHANNEL, row.handle, row.handle);
    if (!link.ok) {
      // A damaged links file must not drop a message, so the row is taken again on the next poll.
      if (link.reason !== 'channel-unlinked') throw new Error(`${link.reason}: ${link.detail ?? ''}`);

      // Anyone may text the operator, so a handle with no link hears nothing and leaves no record unless it sends the exact code a pending link waits for.
      // A wrong six-digit guess spends one of the pending code's own attempts, silently. A handle a reply could never be sent to is never linked either.
      if (!IMESSAGE_HANDLE_PATTERN.test(row.handle)) return;
      const attempt = spendPendingCode(options.stateRoot, options.identity, CHANNEL, row.text, now());
      if (!attempt.ok) throw new Error(`${attempt.reason}: ${attempt.detail ?? ''}`);
      if (attempt.value !== 'match') return;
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
      // A new link must reach the rest of this page, so the snapshot is read again.
      readKnownLinks();
      return;
    }

    const actor = link.value.actor;
    const conversation = { id: row.handle, isGroup: false };
    // Only a bare choice number reaches the answer path, and it only answers a prompt sent before it; every other line is the person's own chat.
    const outcome = BARE_CHOICE.test(row.text)
      ? answerFromChat({
          stateRoot: options.stateRoot,
          identity: options.identity,
          channel: CHANNEL,
          conversation,
          actor,
          actionId: null,
          text: row.text,
          delivered: deliveredBefore(row),
          answer: answerAs(actor),
          now: now(),
        })
      : ({ ok: true, value: { kind: 'chat' } } as const);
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
        replyText = start === 'roster-missing' ? REPLIES.M17() : start === 'not-approver' ? notApproverReply(options.stateRoot, options.identity, actor, REPLIES.M24({ actor }), now()) : verbRefusedReply({ channel: CHANNEL, verb: 'start' });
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
    // The test runner guard is never folded into a refusal, so a test that reached for a real path fails at once.
    if (error instanceof Error && error.message.startsWith(IMESSAGE_REAL_IO_REFUSED)) throw error;
    if (isLockError(error)) return { ok: false, kind: 'locked', detail: `${databasePath} is locked; the next poll tries again` };
    if (errorCodeOf(error) === 'SQLITE_ERROR') {
      return {
        ok: false,
        kind: 'refused',
        reason: IMESSAGE_DATABASE_SCHEMA,
        detail: `${databasePath} opened but lacks a column this transport reads (SQLITE_ERROR), so macOS may have changed its schema; access is not the problem`,
      };
    }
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
    let textless = 0;
    let current: number | null = null;
    try {
      if (last === null) {
        // A first poll starts after the newest row, so a message already in the database never answers a prompt.
        last = wholeNumber(asRecord(db.prepare(NEWEST_SQL).get())?.rowId) ?? 0;
        return { ok: true, rows: 0, taken: 0 };
      }
      const statement = db.prepare(ROWS_SQL);
      const styles = db.prepare(STYLES_SQL);
      for (;;) {
        const page = statement.all(last, IMESSAGE_PAGE_ROWS);
        readKnownLinks();
        // The rows in a joined group chat on this page. A row in any group chat counts as a group row, so it is never read further.
        const inGroup = new Set<number>();
        const firstRow = wholeNumber(asRecord(page[0])?.rowId);
        const lastRow = wholeNumber(asRecord(page[page.length - 1])?.rowId);
        if (firstRow !== null && lastRow !== null) {
          for (const joined of styles.all(firstRow, lastRow)) {
            const entry = asRecord(joined);
            const messageId = wholeNumber(entry?.messageId);
            if (messageId !== null && wholeNumber(entry?.style) === GROUP_CHAT_STYLE) inGroup.add(messageId);
          }
        }
        for (const raw of page) {
          const fields = asRecord(raw);
          const rowId = wholeNumber(fields?.rowId);
          if (fields === null || rowId === null) continue;
          rows += 1;
          const handle = fields.handle;
          const text = messageText(fields.text, fields.body);
          const group = (typeof fields.roomNames === 'string' && fields.roomNames !== '') || inGroup.has(rowId);
          // The operator's own posts, the bot's among them, a row with no handle, and every group are never read further.
          const fromOther = wholeNumber(fields.fromMe) !== 1 && !group && typeof handle === 'string' && handle !== '' && typeof fields.guid === 'string';
          // A row from another handle whose text cannot be read is counted, so a wrong archive layout shows in the log instead of passing in silence.
          if (fromOther && text === null) textless += 1;
          if (fromOther && text !== null) {
            current = rowId;
            takeRow({ rowId, guid: fields.guid as string, text, timestampUnixMs: rowTimestamp(fields.date), handle: handle as string });
            current = null;
            taken += 1;
          }
          last = rowId;
        }
        if (page.length < IMESSAGE_PAGE_ROWS) break;
      }
      lastFailedRow = null;
      return { ok: true, rows, taken };
    } catch (error: unknown) {
      if (error instanceof Error && errorCodeOf(error)?.startsWith('SQLITE_') !== true) {
        // A row the pipeline could not take stays after the cursor, so the next poll takes it again. It is logged once, not every poll.
        if (current !== lastFailedRow) log(`bots: imessage row ${current ?? 'unknown'} not taken: ${messageOf(error)}`);
        lastFailedRow = current;
        return { ok: false, kind: 'retry', detail: 'a row was not taken; the next poll tries again' };
      }
      return databaseFailure(error);
    } finally {
      if (textless > 0) log(`bots: imessage skipped ${textless} row(s) whose text could not be read`);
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
      // Preparing the two poll queries proves every column the poll reads is there, so a changed schema is named before the loop starts.
      db.prepare(ROWS_SQL);
      db.prepare(STYLES_SQL);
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
        listenerHealth.halted(`${result.reason}: ${result.detail}`);
        log(`bots: ${result.reason}: ${result.detail}`);
        break;
      }
      if (!result.ok) {
        listenerHealth.failed();
        if (!lockedLogged) log(`bots: imessage ${result.detail}`);
        lockedLogged = true;
      } else {
        listenerHealth.ok();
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
