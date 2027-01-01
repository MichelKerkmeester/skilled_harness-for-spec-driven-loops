// ───────────────────────────────────────────────────────────────────
// MODULE: Discord Channel Transport
// ───────────────────────────────────────────────────────────────────
//
// `bots channel listen discord` runs this transport. The Gateway socket is
// the whole inbound path, so it needs no public URL: the transport opens one
// outbound WebSocket and never opens a port. It asks for the direct-message
// and guild-message intents only and never the message content intent,
// because Discord still delivers content in a direct message and in a message
// that mentions the bot, the only two a person uses to reach it. Sends and
// edits go over REST. Every network call and every socket is injected, so a
// test drives a fake Gateway and a fake REST server and no test reaches
// Discord.
//
// The bot token is read from the vault inside the call that needs it and held
// in a local of that call only, so no field, no state file, no queue entry
// and no log line carries it. Every error that leaves the module passes
// through the redaction helper.
//
// Discord resets a bot token after 1,000 identifies in 24 hours, and a kept-
// alive listener may be relaunched once a minute, 1,440 times a day. So the
// session id, the last sequence and the resume address are kept in a session
// file and a start resumes whenever they exist, which Discord does not count.
// Each identify is written down before it is sent, and a connect that would
// identify past the stop line holds off, writes a health flag and waits,
// alive, until the oldest counted identify leaves the window. A
// rejected token is fatal: the listener stops with one notice and never
// relaunches into a loop of refused calls. Every 401, 403 and 429 is counted,
// and the transport stops calling well before the count that gets the host's
// address restricted.
//
// A button press is acknowledged with a deferred update before anything is
// written for it, inside the three seconds Discord allows, then it takes the
// same link check, roster check and item lock as every other chat transport.
// The answered prompt is rewritten through the press's own interaction token
// while that token is fresh, and through a plain edit of the bot's message
// after.

import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { answerItem } from './answer.js';
import { actionIdFor, answerFromChat, notApproverReply } from './channel-approval.js';
import { CHANNEL_OFFLINE, errorCodeOf, isPreConnectCode, SEND_TIMEOUT_MS } from './channel-errors.js';
import { mayStartFromChat, pairChat, resolveLink } from './channel-link.js';
import { chatTarget, enqueueChannel, listQueueEntries, replyKey } from './channel-queue.js';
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
  SendCursor,
} from './channel.js';

// ───────────────────────────────────────────────────────────────────
// 1. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The REST base every call is made under. A trailing slash is trimmed, so a caller may pass either form. */
export const DISCORD_API_BASE = 'https://discord.com/api/v10';

/** The Gateway address a session that has nothing to resume connects to. */
export const DISCORD_GATEWAY_URL = 'wss://gateway.discord.gg';

/** The version and encoding every Gateway connect asks for. No compression is asked for, so every frame is text. */
export const DISCORD_GATEWAY_QUERY = '?v=10&encoding=json';

/** The guild-message and direct-message intents. The message content intent is never asked for. */
export const DISCORD_INTENTS = (1 << 9) | (1 << 12);

/** The most code points one message may carry. */
export const DISCORD_CHUNK_CHARS = 2000;

/** How many buttons share one action row, because the provider refuses a longer row. */
export const DISCORD_BUTTONS_PER_ROW = 5;

/** The identifies Discord allows in 24 hours before it resets the bot token. */
export const DISCORD_IDENTIFY_LIMIT = 1000;

/** The identify count at which a start refuses, a tenth below the limit, so a counter that missed a few never reaches it. */
export const DISCORD_IDENTIFY_STOP = 900;

/** The window the identify count is taken over. */
export const DISCORD_IDENTIFY_WINDOW_MS = 24 * 60 * 60 * 1000;

/** The longest single sleep while the identify count waits to clear, so a stop is heard within it. */
export const DISCORD_IDENTIFY_WAIT_STEP_MS = 60_000;

/** How long an interaction token may edit the message it was pressed on, as Discord documents it. */
export const DISCORD_INTERACTION_TOKEN_MS = 15 * 60 * 1000;

/** How long this transport edits through the interaction token, a minute inside its life, so an edit never races the expiry. */
export const DISCORD_INTERACTION_EDIT_MS = DISCORD_INTERACTION_TOKEN_MS - 60_000;

/** How long the press acknowledgement may wait for the provider, inside the three seconds Discord allows. */
export const DISCORD_ACK_TIMEOUT_MS = 2_500;

/** The window Discord counts invalid requests over. */
export const DISCORD_INVALID_WINDOW_MS = 10 * 60 * 1000;

/** The invalid requests in one window at which the transport stops calling, a tenth of the 10,000 that restrict the address. */
export const DISCORD_INVALID_GUARD = 1_000;

/** How long a socket this transport closed may take to report its close before the loop gives up on it and connects again. */
export const DISCORD_CLOSE_WAIT_MS = 5_000;

/** The longest wait between two heartbeats. A timer runs at once when its wait is too large, so an extreme value from the server would beat without a pause. */
export const DISCORD_HEARTBEAT_MAX_MS = 300_000;

/** How long the loop waits before it connects again, inside the one to five seconds Discord asks for after an invalid session. */
export const DISCORD_RECONNECT_MS = 2_000;

/** The close code Discord sends for a rejected token. */
export const DISCORD_CLOSE_AUTH_FAILED = 4004;

/** The close codes after which a reconnect can never succeed, so the listener stops: bad shard, sharding required, bad version, bad or disallowed intents. */
export const DISCORD_FATAL_CLOSE_CODES: readonly number[] = Object.freeze([4010, 4011, 4012, 4013, 4014]);

/** The close codes that end the session, so the next connect identifies: an invalid sequence and a timed out session. */
export const DISCORD_FRESH_CLOSE_CODES: readonly number[] = Object.freeze([4007, 4009]);

/** The code this transport closes with. Any code but 1000 and 1001 keeps the session resumable. */
const RESUMABLE_CLOSE_CODE = 4000;

/** What a connect resolves with when the socket could not even be built, told apart from every close code. */
const SOCKET_UNOPENED = -1;

/** The interaction response that acknowledges a press and edits the message later, with no loading state. */
const DEFERRED_UPDATE_MESSAGE = 6;

/** The interaction type of a button press. */
const MESSAGE_COMPONENT = 3;

/** The message types a person types: a plain message and a reply. */
const TYPED_MESSAGE_TYPES: readonly number[] = Object.freeze([0, 19]);

/** A Discord id: a snowflake, digits only. Every id that reaches a URL path is checked against it. */
const SNOWFLAKE = /^[0-9]{1,25}$/;

/** An interaction token, which reaches a URL path, so it is checked before use. */
const INTERACTION_TOKEN = /^[A-Za-z0-9._-]{1,512}$/;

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

/** The one fetch call shape this transport makes. */
export type FetchLike = (
  url: string,
  init: { method: 'GET' | 'POST' | 'PATCH'; headers: Record<string, string>; body?: string; signal?: AbortSignal },
) => Promise<FetchResponseLike>;

/** The part of a WebSocket this transport uses. Node's built-in WebSocket has this shape. */
export interface DiscordSocketLike {
  send(data: string): void;
  close(code?: number, reason?: string): void;
  addEventListener(type: 'open' | 'message' | 'close' | 'error', listener: (event: { data?: unknown; code?: number }) => void): void;
}

/** Opens one socket. A test passes a fake or points the real one at a loopback server. */
export type DiscordSocketFactory = (url: string) => DiscordSocketLike;

/** What a start probe found, so the listen verb prints one line and picks one exit. */
export type ProbeResult =
  | { ok: true; name: string }
  | { ok: false; kind: 'secret'; reason: string; detail?: string }
  | { ok: false; kind: 'rejected'; detail: string }
  | { ok: false; kind: 'failed'; detail: string };

// ───────────────────────────────────────────────────────────────────
// 3. TYPES
// ───────────────────────────────────────────────────────────────────

/** What a relaunch needs to resume, and the identifies of the last 24 hours. It holds no credential. */
export interface DiscordSession {
  schemaVersion: 1;
  sessionId: string | null;
  sequence: number | null;
  resumeUrl: string | null;
  /** The bot's own user id, so a guild message that mentions it is recognised after a resume, which carries no ready event. */
  userId: string | null;
  /** The instant of every identify in the window, oldest first. */
  identifies: string[];
}

/** The flag a listener raises when it stopped short of the identify limit. */
export type DiscordHealth =
  | {
      schemaVersion: 1;
      state: 'identify-cap';
      /** The identifies counted in the window when the start refused. */
      identifies: number;
      stopAt: number;
      /** When the oldest counted identify leaves the window, so a start after it may identify again. */
      clearsAt: string;
      flaggedAt: string;
    }
  | {
      schemaVersion: 1;
      /** The Gateway closed with a code no reconnect can fix. It stands until a setup run's probe clears it. */
      state: 'gateway-closed';
      code: number;
      flaggedAt: string;
    };

/** Everything the transport reads from its caller, so it holds no path, no clock and no network of its own. */
export interface DiscordTransportOptions {
  stateRoot: string;
  identity: string;
  checkoutRoot: string;
  /** The vault name of the bot token. */
  secretName: string;
  env?: NodeJS.ProcessEnv;
  resolveEnv?: NodeJS.ProcessEnv;
  /** The Skilled tree a confirmed skill proposal installs into, the one bots skill propose read. Absent means the tree this runtime ships in. */
  skilledTree?: string;
  secretOptions?: SecretStoreOptions;
  fetch?: FetchLike;
  socket?: DiscordSocketFactory;
  sleep?: (ms: number) => Promise<void>;
  now?: () => Date;
  log?: (line: string) => void;
  /** Defaults to DISCORD_API_BASE. */
  apiBase?: string;
  /** Defaults to DISCORD_GATEWAY_URL. */
  gatewayUrl?: string;
  /** How long one send or edit waits for the provider. Defaults to SEND_TIMEOUT_MS. */
  sendTimeoutMs?: number;
  /** The invalid requests in one window at which calls stop. Defaults to DISCORD_INVALID_GUARD. */
  invalidRequestLimit?: number;
}

/** The Discord adapter, with the probe and the single dispatch a test drives without a socket. */
export interface DiscordTransport extends ChannelAdapter {
  /** Resolve the token and read the bot's own user. Opens no socket. */
  probe(): Promise<ProbeResult>;
  /** Handle one Gateway dispatch frame as the socket loop does. Exported so a test drives it. */
  receive(frame: string): Promise<void>;
  /** Why the loop stopped on a rejected token, or null while it has not. */
  rejection(): ListenerRejection | null;
  /** Why the loop stopped on its own for any other reason, such as a Gateway closed for good, or null while it has not. */
  halted(): string | null;
}

/** The channel name every record this transport writes carries. */
const CHANNEL: ConfiguredChannel = 'discord';

/** One inbound event the pipeline takes, normalised from the provider's own shape. */
interface InboundEvent {
  /** The seen-record id, `message:<id>` or `interaction:<id>`. */
  messageId: string;
  chatId: string;
  isGroup: boolean;
  senderId: string;
  /** The typed text, '' on a press. */
  text: string;
  /** The button's custom id on a press, null on a typed line. */
  actionId: string | null;
  timestampUnixMs: number;
  raw: unknown;
}

/** The JSON error code of a 400 that refuses a message's form body, its components or content, and posts nothing. */
const DISCORD_INVALID_FORM_BODY = 50035;

/** What one REST call returned. A body that reads is either ok or refused, and a body that does not read is told apart from a call that never arrived. */
type CallResult =
  | { kind: 'ok'; status: number; body: Record<string, unknown> }
  | { kind: 'refused'; status: number; body: Record<string, unknown>; retryAfterMs: number | null }
  | { kind: 'unreadable'; status: number }
  | { kind: 'transport'; message: string; code: string | null };

/** A local refusal made before any call, because the invalid-request count reached its guard. */
interface GuardHold {
  retryAfterMs: number;
}

/** The interaction token a press left on one message, so the rewrite of that message can use it while it is fresh. */
interface HeldInteraction {
  applicationId: string;
  token: string;
  at: number;
}

// ───────────────────────────────────────────────────────────────────
// 4. SESSION FILE AND HEALTH FLAG
// ───────────────────────────────────────────────────────────────────

/** The session file of one identity's Discord listener. Creates nothing. */
export function discordSessionFile(stateRoot: string, identity: string): string {
  return join(channelFolder(stateRoot, identity), 'discord-session.json');
}

/** The health flag file of one identity's Discord listener. Creates nothing. */
export function discordHealthFile(stateRoot: string, identity: string): string {
  return join(channelFolder(stateRoot, identity), 'discord-health.json');
}

/** A session with nothing to resume and no identify on record. */
function emptySession(): DiscordSession {
  return { schemaVersion: 1, sessionId: null, sequence: null, resumeUrl: null, userId: null, identifies: [] };
}

/** Read one JSON value as an object, or null when it is not one. */
function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

/** A field as a string, or null when it is anything else. */
function stringOrNull(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null;
}

/**
 * Read the session file.
 *
 * A missing file is an empty session. A field that does not read is dropped
 * on its own, so a damaged resume address costs the resume and never the
 * identify count.
 */
export function readDiscordSession(stateRoot: string, identity: string): DiscordSession {
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(discordSessionFile(stateRoot, identity), 'utf8'));
  } catch {
    return emptySession();
  }
  const file = asRecord(parsed);
  if (file === null) return emptySession();
  const sequence = typeof file.sequence === 'number' && Number.isSafeInteger(file.sequence) && file.sequence >= 0 ? file.sequence : null;
  const identifies = Array.isArray(file.identifies)
    ? file.identifies.filter((stamp): stamp is string => typeof stamp === 'string' && !Number.isNaN(Date.parse(stamp)))
    : [];
  return {
    schemaVersion: 1,
    sessionId: stringOrNull(file.sessionId),
    sequence,
    resumeUrl: stringOrNull(file.resumeUrl),
    userId: stringOrNull(file.userId),
    identifies,
  };
}

/** Write the session file. It holds no credential, so it may be read by any later start. */
function writeDiscordSession(stateRoot: string, identity: string, session: DiscordSession): void {
  writeStateFile(discordSessionFile(stateRoot, identity), session);
}

/** The identifies of a session that are still inside the window at one instant. */
export function identifiesInWindow(session: Pick<DiscordSession, 'identifies'>, now: Date): string[] {
  const floor = now.getTime() - DISCORD_IDENTIFY_WINDOW_MS;
  return session.identifies.filter((stamp) => Date.parse(stamp) > floor);
}

/**
 * Read the health flag.
 *
 * @returns The flag, or null when the listener raised none or the file does not read.
 */
export function readDiscordHealth(stateRoot: string, identity: string): DiscordHealth | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(discordHealthFile(stateRoot, identity), 'utf8'));
  } catch {
    return null;
  }
  const file = asRecord(parsed);
  if (file === null) return null;
  if (file.state === 'identify-cap' && typeof file.identifies === 'number' && typeof file.clearsAt === 'string') return file as unknown as DiscordHealth;
  if (file.state === 'gateway-closed' && typeof file.code === 'number' && typeof file.flaggedAt === 'string') return file as unknown as DiscordHealth;
  return null;
}

/** Remove the health flag, so the next start connects again. A setup run calls it once its probe passes. */
export function clearDiscordHealth(stateRoot: string, identity: string): void {
  rmSync(discordHealthFile(stateRoot, identity), { force: true });
}

// ───────────────────────────────────────────────────────────────────
// 5. CHUNKS AND COMPONENTS
// ───────────────────────────────────────────────────────────────────

/**
 * Cut one text into the chunks a message may carry, each at most `limit`
 * code points, so a cut never splits a character outside the basic plane. An
 * empty text is one empty chunk, because a send of nothing still has to
 * produce a receipt.
 */
export function splitDiscordText(text: string, limit: number): string[] {
  const points = [...text];
  if (points.length === 0) return [''];
  const cap = Math.max(1, limit);
  const chunks: string[] = [];
  for (let start = 0; start < points.length; start += cap) chunks.push(points.slice(start, start + cap).join(''));
  return chunks;
}

/** Join one message and the line that ends it within `limit` code points, dropping code points from the start of the message and never from the line. */
export function fitDiscordHead(message: string, suffix: string, limit: number): string {
  const tail = [...suffix];
  const room = limit - tail.length;
  if (room <= 0) return tail.slice(0, Math.max(0, limit)).join('');
  const head = [...message];
  return head.length <= room ? `${message}${suffix}` : `${head.slice(head.length - room).join('')}${suffix}`;
}

/** The action rows one prompt draws, five buttons to a row, each carrying the action id the answer path parses. */
export function buttonRows(itemId: string, choices: readonly string[]): unknown[] {
  const labels = drawnButtonLabels(choices);
  const rows: unknown[] = [];
  for (let start = 0; start < labels.length; start += DISCORD_BUTTONS_PER_ROW) {
    const components = labels.slice(start, start + DISCORD_BUTTONS_PER_ROW).map((label, offset) => ({
      type: 2,
      style: 2,
      label,
      custom_id: actionIdFor(itemId, start + offset + 1),
    }));
    rows.push({ type: 1, components });
  }
  return rows;
}

// ───────────────────────────────────────────────────────────────────
// 6. THE TRANSPORT
// ───────────────────────────────────────────────────────────────────

/**
 * Build the Discord transport.
 *
 * Every effect is injected, so a test drives the whole socket loop, the whole
 * inbound pipeline and the whole send with no network. The transport holds
 * only what a running listener owns: the sink, the socket, the press tokens
 * still fresh, the invalid-request count, whether it is running and since
 * when.
 */
export function createDiscordTransport(options: DiscordTransportOptions): DiscordTransport {
  const apiBase = (options.apiBase ?? DISCORD_API_BASE).replace(/\/+$/, '');
  const gatewayUrl = options.gatewayUrl ?? DISCORD_GATEWAY_URL;
  const fetchImpl = options.fetch ?? (globalThis.fetch as unknown as FetchLike);
  const socketFactory =
    options.socket ?? ((url: string) => new (globalThis as unknown as { WebSocket: new (url: string) => DiscordSocketLike }).WebSocket(url));
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const now = options.now ?? (() => new Date());
  // One pacer per transport, so the chunks of one message and the next message to the same chat share one spacing.
  const pacer = createChatPacer(CHANNEL_DESCRIPTORS.discord, { sleep, now });
  const log = options.log ?? ((line: string) => { process.stderr.write(`${line}\n`); });
  // The health file beside the listen lease: a session that goes live is ok, a connect that fails counts, a rejected token ends it.
  const health = createListenerHealthWriter({ stateRoot: options.stateRoot, identity: options.identity, channel: CHANNEL, log, now });
  const secretOptions = options.secretOptions ?? {};
  const sendTimeoutMs = options.sendTimeoutMs ?? SEND_TIMEOUT_MS;
  const invalidLimit = options.invalidRequestLimit ?? DISCORD_INVALID_GUARD;

  let running = false;
  let startedAt: string | null = null;
  // A frame before start has nowhere to deliver, so the field starts as a sink that drops and start replaces it.
  let sink: ChannelSink = { push: () => {} };
  // Closes the open socket and settles its connect, or null while no socket is open.
  let closeSocket: (() => void) | null = null;
  let rejected: ListenerRejection | null = null;
  let halt: string | null = null;
  // The bot's own user id, learned from the probe, the session file or the ready event.
  let botUserId: string | null = null;
  const interactions = new Map<string, HeldInteraction>();
  const invalidAt: number[] = [];
  // The instant each route may be called again, read from the provider's rate-limit headers.
  const routeOpensAt = new Map<string, number>();

  // ─── the call ───

  /** The token secret, read for one call and dropped with it. */
  const readToken = () => resolveSecret(options.stateRoot, options.identity, options.secretName, secretOptions);

  /** Redact one line against every token a call touched, so no token reaches a log or an error. */
  const redactAll = (text: string, tokens: ReadonlyArray<string | null>): string =>
    tokens.reduce<string>((line, token) => redactToken(line, token), text);

  /** The wait the provider named on a refusal, in milliseconds, from the body first and the header second. */
  const retryAfterMsOf = (body: Record<string, unknown>, header: string | null): number | null => {
    if (typeof body.retry_after === 'number' && Number.isFinite(body.retry_after)) return Math.ceil(body.retry_after * 1000);
    if (header === null || header.trim() === '') return null;
    const seconds = Number(header);
    return Number.isFinite(seconds) ? Math.ceil(seconds * 1000) : null;
  };

  /** Drop the invalid requests that left the window, then hold every call while the rest reach the guard. */
  const guardHold = (): GuardHold | null => {
    const floor = now().getTime() - DISCORD_INVALID_WINDOW_MS;
    while (invalidAt.length > 0 && (invalidAt[0] as number) <= floor) invalidAt.shift();
    if (invalidAt.length < invalidLimit) return null;
    return { retryAfterMs: Math.max(1, (invalidAt[0] as number) - floor) };
  };

  /**
   * One REST call.
   *
   * The body is always read as text and then parsed, so a body that cannot be
   * read is told apart from a body that reads and refuses, and an empty body
   * on a success reads as an empty object. A 401, a 403 and a 429 are counted
   * against the guard, except a 429 the provider marks shared, which Discord
   * does not count. A route whose headers say it has no calls left is
   * remembered, so the next call to it waits instead of drawing a 429.
   */
  const call = async (
    method: 'GET' | 'POST' | 'PATCH',
    path: string,
    route: string,
    token: string | null,
    payload: Record<string, unknown> | null,
    signal?: AbortSignal,
  ): Promise<CallResult> => {
    const headers: Record<string, string> = { 'user-agent': 'DiscordBot (https://github.com, 1)' };
    if (token !== null) headers.authorization = `Bot ${token}`;
    const init: { method: 'GET' | 'POST' | 'PATCH'; headers: Record<string, string>; body?: string; signal?: AbortSignal } = { method, headers };
    if (payload !== null) {
      headers['content-type'] = 'application/json';
      init.body = JSON.stringify(payload);
    }
    if (signal !== undefined) init.signal = signal;

    let response: FetchResponseLike;
    try {
      response = await fetchImpl(`${apiBase}${path}`, init);
    } catch (error: unknown) {
      return { kind: 'transport', message: error instanceof Error ? error.message : String(error), code: errorCodeOf(error) };
    }

    const status = response.status;
    if ((status === 401 || status === 403 || status === 429) && response.headers.get('x-ratelimit-scope') !== 'shared') invalidAt.push(now().getTime());
    const remaining = response.headers.get('x-ratelimit-remaining');
    const resetAfter = Number(response.headers.get('x-ratelimit-reset-after'));
    if (remaining === '0' && Number.isFinite(resetAfter) && resetAfter > 0) routeOpensAt.set(route, now().getTime() + Math.ceil(resetAfter * 1000));

    let text: string;
    try {
      text = await response.text();
    } catch {
      return { kind: 'unreadable', status };
    }
    let body: Record<string, unknown> = {};
    if (text.trim() !== '') {
      try {
        body = asRecord(JSON.parse(text)) ?? {};
      } catch {
        return { kind: 'unreadable', status };
      }
    }
    if (status >= 200 && status < 300) return { kind: 'ok', status, body };
    return { kind: 'refused', status, body, retryAfterMs: retryAfterMsOf(body, response.headers.get('retry-after')) };
  };

  /** Wait until a route the provider closed opens again, so the send timeout starts only once the call is allowed. */
  const waitForRoute = async (route: string): Promise<void> => {
    const opensAt = routeOpensAt.get(route);
    if (opensAt === undefined) return;
    const wait = opensAt - now().getTime();
    if (wait > 0) await sleep(wait);
    routeOpensAt.delete(route);
  };

  /** One line naming what a call did, before any token is redacted out of it. */
  const describe = (what: string, result: CallResult): string => {
    if (result.kind === 'transport') return `Discord ${what} failed: ${result.message}`;
    if (result.kind === 'unreadable') return `Discord ${what} returned an unreadable body with HTTP ${result.status}`;
    const message = result.kind === 'refused' ? stringOrNull(result.body.message) : null;
    return message === null ? `Discord ${what} rejected with HTTP ${result.status}` : `Discord ${what} rejected with HTTP ${result.status}: ${message}`;
  };

  /**
   * Stop the listener on a rejected token. A rejected token never heals on its
   * own, so the loop ends with one notice instead of relaunching into calls
   * the provider refuses. Only a running listener stops, so a drain outside
   * the listener reports the refusal and raises nothing.
   */
  const stopOnRejection = (detail: string): void => {
    if (!running || rejected !== null) return;
    health.rejected();
    const raised = raiseListenerRejection({
      stateRoot: options.stateRoot,
      identity: options.identity,
      channel: CHANNEL,
      fix: `set a new one with bots secret set ${options.secretName}`,
      detail,
      now: now(),
    });
    rejected = raised.ok
      ? { itemId: raised.value.itemId, detail }
      : { itemId: null, detail: raised.detail === undefined ? raised.reason : `${raised.reason}: ${raised.detail}` };
    running = false;
    closeSocket?.();
  };

  // ─── the probe ───

  const probe = async (): Promise<ProbeResult> => {
    const secret = readToken();
    if (!secret.ok) {
      return secret.detail === undefined
        ? { ok: false, kind: 'secret', reason: secret.reason }
        : { ok: false, kind: 'secret', reason: secret.reason, detail: secret.detail };
    }
    const token = secret.value;
    const held = guardHold();
    if (held !== null) return { ok: false, kind: 'failed', detail: `Discord calls are held for ${Math.ceil(held.retryAfterMs / 1000)} seconds after too many refused requests` };
    const result = await call('GET', '/users/@me', 'GET /users/@me', token, null, AbortSignal.timeout(sendTimeoutMs));
    if (result.kind !== 'ok') {
      const detail = redactToken(describe('users/@me', result), token);
      return result.kind !== 'transport' && result.kind !== 'unreadable' && result.status === 401
        ? { ok: false, kind: 'rejected', detail }
        : { ok: false, kind: 'failed', detail };
    }
    const id = stringOrNull(result.body.id);
    if (id !== null && SNOWFLAKE.test(id)) botUserId = id;
    return { ok: true, name: String(result.body.username ?? id ?? 'unknown') };
  };

  // ─── the seen record and the reply ───

  /** Write the seen record of one message, so a replay after a resume is recognised. */
  const markSeen = (messageId: string, requestId: string | null): void => {
    writeSeenRecord(options.stateRoot, options.identity, { channel: CHANNEL, messageId, requestId }, now());
  };

  /**
   * Queue one reply to one inbound message.
   *
   * A reply that cannot be queued is logged and never thrown, because the seen
   * record is already written and a throw would only replay the event.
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
      now: now(),
    });
    if (!queued.ok) log(`bots: ${CHANNEL} reply not queued: ${queued.reason}`);
  };

  /**
   * Take one message that carries an attachment.
   *
   * A linked chat is told once that attachments are not supported yet, so the
   * message is not dropped in silence. Every other sender is dropped without a
   * reply, the way an unlinked press is, and a replay is dropped here.
   */
  const takeAttachment = (event: InboundEvent): void => {
    if (readSeenRecord(options.stateRoot, options.identity, CHANNEL, event.messageId) !== null) return;
    const link = resolveLink(options.stateRoot, options.identity, CHANNEL, event.chatId, event.senderId);
    // A damaged links file must not drop a message, so the event is left for a replay.
    if (!link.ok && link.reason !== 'channel-unlinked') throw new Error(`${link.reason}: ${link.detail ?? ''}`);
    const tell = link.ok && claimAttachmentNotice(options.stateRoot, options.identity, CHANNEL, event.chatId, now());
    markSeen(event.messageId, null);
    if (tell) queueReply(ATTACHMENTS_REPLY, event);
  };

  // ─── the inbound pipeline ───

  /**
   * Take one inbound event.
   *
   * Every call it makes is synchronous, and the steps run in this order and no
   * other. A throw leaves no seen record, so a replay after a resume takes the
   * event again.
   */
  const takeEvent = (event: InboundEvent, sink: ChannelSink): { emitted: boolean } => {
    // P1. A replay after a resume is dropped here.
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
      // A damaged links file must not drop a message, so the event is left for a replay.
      if (link.reason !== 'channel-unlinked') throw new Error(`${link.reason}: ${link.detail ?? ''}`);

      // A sender who is not the person the chat linked, a press from an unlinked chat and a code sent from a guild are all dropped in silence.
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

    // P4. A linked chat reaches the answer path, which owns the reply grammar, the roster check and the item lock.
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

      // An empty message reaches no bot, so it leaves the request and the reply both null.
      if (text.trim() !== '') {
        const start = mayStartFromChat(options.stateRoot, options.identity, actor, CHANNEL_DESCRIPTORS[CHANNEL], 'start');
        if (start !== 'approver') {
          // A channel whose tier lacks the start verb is refused before the roster is asked.
          // An actor the roster no longer names starts no run, so nothing is queued and the chat is told why.
          replyText = start === 'roster-missing' ? REPLIES.M17() : start === 'not-approver' ? notApproverReply(options.stateRoot, options.identity, actor, REPLIES.M24({ actor }), now()) : verbRefusedReply({ channel: CHANNEL, verb: 'start' });
        } else if (reset === 'other') {
          // A reset sent to another bot account in a shared chat clears nothing here and is not answered.
        } else if (reset === 'reset') {
          // A reset removes this chat's conversation file and nothing else: memory and run records stay.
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
          // The message is stored first, with its address kept, so the drain renders it as the last line of this chat's conversation.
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

    // P6. The seen record is written once the event is taken, so a replay is dropped.
    markSeen(event.messageId, requestId);

    // P7. A reply that cannot be queued is logged and never thrown, because the seen record is already written.
    queueReply(replyText, event, threadRunId);

    // P8. Only an event that reached the answer path is emitted.
    sink.push(inbound);
    return { emitted: true };
  };

  // ─── the dispatch ───

  /** The sender of a message or a press: the user in a direct chat, the member's user in a guild. */
  const senderOf = (data: Record<string, unknown>): string | null => {
    const user = asRecord(data.user) ?? asRecord(asRecord(data.member)?.user) ?? asRecord(data.author);
    const id = stringOrNull(user?.id);
    return id !== null && SNOWFLAKE.test(id) ? id : null;
  };

  /** Strip the bot's own mention from a guild message, so the text reads as a direct message does. */
  const withoutMention = (text: string): string =>
    botUserId === null ? text : text.split(`<@${botUserId}>`).join('').split(`<@!${botUserId}>`).join('').replace(/^\s+/, '');

  /**
   * Take one created message.
   *
   * Only a person's typed message in a direct chat, or in a guild when it
   * mentions the bot, is an event. Every other message, a bot's own included,
   * is left without a write, because the guild intent delivers every message
   * of every channel the bot can see.
   */
  const takeMessage = (data: Record<string, unknown>): void => {
    const id = stringOrNull(data.id);
    const chatId = stringOrNull(data.channel_id);
    const senderId = senderOf(data);
    if (id === null || !SNOWFLAKE.test(id) || chatId === null || !SNOWFLAKE.test(chatId) || senderId === null) return;
    if (asRecord(data.author)?.bot === true) return;
    if (typeof data.type === 'number' && !TYPED_MESSAGE_TYPES.includes(data.type)) return;
    const isGroup = stringOrNull(data.guild_id) !== null;
    if (isGroup) {
      const mentions = Array.isArray(data.mentions) ? data.mentions : [];
      if (botUserId === null || !mentions.some((mention) => asRecord(mention)?.id === botUserId)) return;
    }
    const content = typeof data.content === 'string' ? data.content : '';
    const sentAt = typeof data.timestamp === 'string' ? Date.parse(data.timestamp) : Number.NaN;
    const event: InboundEvent = {
      messageId: `message:${id}`,
      chatId,
      isGroup,
      senderId,
      text: isGroup ? withoutMention(content) : content,
      actionId: null,
      timestampUnixMs: Number.isFinite(sentAt) ? sentAt : now().getTime(),
      raw: data,
    };
    const attachments = Array.isArray(data.attachments) ? data.attachments : [];
    if (attachments.length > 0) takeAttachment({ ...event, text: '' });
    else takeEvent(event, sink);
  };

  /**
   * Acknowledge one press with a deferred update.
   *
   * It is the first thing a press does, before any file is read for a lock or
   * written, so the acknowledgement leaves inside the three seconds Discord
   * allows. A failed acknowledgement is logged and the press still goes on,
   * because the answer it carries is still the person's.
   */
  const acknowledge = async (interactionId: string, token: string): Promise<void> => {
    const result = await call(
      'POST',
      `/interactions/${interactionId}/${token}/callback`,
      'POST /interactions/callback',
      null,
      { type: DEFERRED_UPDATE_MESSAGE },
      AbortSignal.timeout(DISCORD_ACK_TIMEOUT_MS),
    );
    if (result.kind !== 'ok') log(redactToken(`bots: discord press not acknowledged: ${describe('interaction callback', result)}`, token));
  };

  /**
   * Acknowledge a press the moment its dispatch arrives, ahead of every
   * dispatch still being taken, because Discord allows three seconds and the
   * queue of earlier events may take longer. A press already taken, or a
   * dispatch that is not a press, gets none.
   *
   * @returns The acknowledgement under way, or null when none was sent.
   */
  const acknowledgeEarly = (data: Record<string, unknown> | null): Promise<void> | null => {
    if (data === null || data.type !== MESSAGE_COMPONENT) return null;
    const id = stringOrNull(data.id);
    const token = stringOrNull(data.token);
    if (id === null || !SNOWFLAKE.test(id) || token === null || !INTERACTION_TOKEN.test(token)) return null;
    if (readSeenRecord(options.stateRoot, options.identity, CHANNEL, `interaction:${id}`) !== null) return null;
    return acknowledge(id, token);
  };

  /**
   * Take one interaction.
   *
   * Only a button press is an event. A press already taken is dropped before
   * the acknowledgement, because a replay after a resume carries a press
   * Discord already saw answered. The press's token is held in memory only,
   * so the rewrite of the pressed message can use it while it is fresh.
   */
  const takeInteraction = async (data: Record<string, unknown>, early?: Promise<void> | null): Promise<void> => {
    const id = stringOrNull(data.id);
    const token = stringOrNull(data.token);
    if (id === null || !SNOWFLAKE.test(id) || token === null || !INTERACTION_TOKEN.test(token)) return;
    if (data.type !== MESSAGE_COMPONENT) return;
    const chatId = stringOrNull(data.channel_id);
    const senderId = senderOf(data);
    const customId = stringOrNull(asRecord(data.data)?.custom_id);
    if (chatId === null || !SNOWFLAKE.test(chatId) || senderId === null || customId === null) return;
    const messageId = `interaction:${id}`;
    if (readSeenRecord(options.stateRoot, options.identity, CHANNEL, messageId) !== null) return;

    // The socket loop may have sent the acknowledgement already, ahead of the dispatches queued before this one.
    await (early ?? acknowledge(id, token));

    const pressed = stringOrNull(asRecord(data.message)?.id);
    const applicationId = stringOrNull(data.application_id);
    if (pressed !== null && SNOWFLAKE.test(pressed) && applicationId !== null && SNOWFLAKE.test(applicationId)) {
      const at = now().getTime();
      for (const [message, held] of interactions) if (at - held.at >= DISCORD_INTERACTION_TOKEN_MS) interactions.delete(message);
      interactions.set(pressed, { applicationId, token, at });
    }

    takeEvent(
      {
        messageId,
        chatId,
        isGroup: stringOrNull(data.guild_id) !== null,
        senderId,
        text: '',
        actionId: customId,
        timestampUnixMs: now().getTime(),
        raw: data,
      },
      sink,
    );
  };

  // Set once an event fails to be taken, so no later sequence is kept and the next resume replays from the failed event.
  // Only a new session or a new resume clears it, never the resumed event: Discord replays the missed events before it,
  // so an event that fails again in the replay keeps the hold past the resumed event, and the resume after that replays it once more.
  let holdSequence = false;

  /** Record the sequence a dispatch carried once it is taken, so a relaunch resumes after it and a replay before it meets a seen record. */
  const keepSequence = (sequence: number): void => {
    if (holdSequence) return;
    const session = readDiscordSession(options.stateRoot, options.identity);
    if (session.sequence !== null && session.sequence >= sequence) return;
    writeDiscordSession(options.stateRoot, options.identity, { ...session, sequence });
  };

  /** Clear the health flag once a session is live again. */
  const clearHealth = (): void => clearDiscordHealth(options.stateRoot, options.identity);

  /** Whether a session is live: set by a ready or a resumed event, so the loop can tell a working socket from one that fails at once. */
  let live = false;

  const receive = async (frame: string, early?: Promise<void> | null): Promise<void> => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(frame);
    } catch {
      return;
    }
    const payload = asRecord(parsed);
    if (payload === null || payload.op !== 0) return;
    const data = asRecord(payload.d) ?? {};
    const sequence = typeof payload.s === 'number' && Number.isSafeInteger(payload.s) ? payload.s : null;

    try {
      if (payload.t === 'READY') {
        const user = stringOrNull(asRecord(data.user)?.id);
        if (user !== null && SNOWFLAKE.test(user)) botUserId = user;
        const session = readDiscordSession(options.stateRoot, options.identity);
        writeDiscordSession(options.stateRoot, options.identity, {
          ...session,
          sessionId: stringOrNull(data.session_id),
          resumeUrl: stringOrNull(data.resume_gateway_url),
          sequence,
          userId: botUserId,
        });
        holdSequence = false;
        clearHealth();
        live = true;
        health.ok();
        return;
      }
      if (payload.t === 'RESUMED') {
        clearHealth();
        live = true;
        health.ok();
      } else if (payload.t === 'MESSAGE_CREATE') {
        takeMessage(data);
      } else if (payload.t === 'INTERACTION_CREATE') {
        await takeInteraction(data, early);
      }
    } catch (error: unknown) {
      // No later sequence is kept either, so the next resume replays this event and the seen records drop what was taken after it.
      holdSequence = true;
      const message = error instanceof Error ? error.message : String(error);
      const secret = readToken();
      log(redactToken(`bots: discord event not taken, kept for a replay on the next resume: ${message}`, secret.ok ? secret.value : null));
      return;
    }
    if (sequence !== null) keepSequence(sequence);
  };

  // ─── the socket loop ───

  /** Count one identify before it is sent, so a crash right after it still counts. */
  const countIdentify = (): void => {
    const session = readDiscordSession(options.stateRoot, options.identity);
    const kept = identifiesInWindow(session, now());
    writeDiscordSession(options.stateRoot, options.identity, { ...session, identifies: [...kept, now().toISOString()] });
  };

  /**
   * Hold off an identify the stop line forbids: raise the health flag, mark
   * the listener degraded with the time it resumes, and wait, alive, until
   * the oldest counted identify leaves the window or the listener is stopped.
   * Exiting instead would leave the job down for good, because a job that
   * exits cleanly is not relaunched.
   *
   * @returns True when an identify was held off, so the caller checks again before it connects.
   */
  const waitedOutIdentifyCap = async (): Promise<boolean> => {
    const session = readDiscordSession(options.stateRoot, options.identity);
    const counted = identifiesInWindow(session, now());
    if (counted.length < DISCORD_IDENTIFY_STOP) return false;
    const clearsAt = new Date(Date.parse(counted[0] as string) + DISCORD_IDENTIFY_WINDOW_MS).toISOString();
    const flag: DiscordHealth = { schemaVersion: 1, state: 'identify-cap', identifies: counted.length, stopAt: DISCORD_IDENTIFY_STOP, clearsAt, flaggedAt: now().toISOString() };
    writeStateFile(discordHealthFile(options.stateRoot, options.identity), flag);
    health.waiting(clearsAt);
    log(`bots: discord identify-cap: ${counted.length} identifies in 24 hours reached the stop line of ${DISCORD_IDENTIFY_STOP} below Discord's ${DISCORD_IDENTIFY_LIMIT}; the listener waits and identifies again after ${clearsAt}`);
    const until = Date.parse(clearsAt);
    while (running) {
      const left = until - now().getTime();
      if (left <= 0) break;
      await sleep(Math.min(left, DISCORD_IDENTIFY_WAIT_STEP_MS));
    }
    return true;
  };

  /** Forget the session, keeping the identify count, so the next connect identifies. */
  const forgetSession = (): void => {
    const session = readDiscordSession(options.stateRoot, options.identity);
    writeDiscordSession(options.stateRoot, options.identity, { ...session, sessionId: null, sequence: null, resumeUrl: null });
  };

  /** The address one connect opens, with the version and encoding every connect asks for. */
  const connectUrl = (base: string): string => `${base.replace(/\/+$/, '').replace(/\/\?.*$/, '')}/${DISCORD_GATEWAY_QUERY}`;

  /**
   * Whether a resume address read back from the session file may be sent the
   * token. A resume carries the token, so only a secure Discord Gateway host,
   * or the host of the Gateway this transport was given, is taken; any other
   * address costs the resume and never the token.
   */
  const trustedResumeUrl = (url: string): boolean => {
    let parsed: URL;
    let gateway: URL;
    try {
      parsed = new URL(url);
      gateway = new URL(gatewayUrl);
    } catch {
      return false;
    }
    if (parsed.protocol === 'wss:' && (parsed.hostname === 'discord.gg' || parsed.hostname.endsWith('.discord.gg'))) return true;
    return parsed.protocol === gateway.protocol && parsed.hostname === gateway.hostname;
  };

  /**
   * Run one socket until it closes, and resolve with the close code.
   *
   * The hello starts the heartbeat and the handshake: a resume when a session
   * is on file, an identify otherwise. A missed heartbeat acknowledgement
   * closes the socket so the loop resumes on a fresh one, and a reconnect or
   * an invalid session closes it the same way.
   */
  const runSocket = (url: string, token: string, resume: DiscordSession | null): Promise<number | null> =>
    new Promise<number | null>((resolve) => {
      let opened: DiscordSocketLike;
      try {
        opened = socketFactory(url);
      } catch (error: unknown) {
        log(`bots: discord connect failed: ${error instanceof Error ? error.message : String(error)}`);
        resolve(SOCKET_UNOPENED);
        return;
      }
      let lastSequence: number | null = resume?.sequence ?? null;
      let acked = true;
      let timer: ReturnType<typeof setTimeout> | null = null;
      let closeTimer: ReturnType<typeof setTimeout> | null = null;
      let settled = false;
      let chain = Promise.resolve();

      const send = (value: unknown): void => {
        try {
          opened.send(JSON.stringify(value));
        } catch {
          // A socket that already closed is handled by its close event.
        }
      };
      const beat = (): void => send({ op: 1, d: lastSequence });
      const finish = (code: number | null): void => {
        if (settled) return;
        settled = true;
        if (timer !== null) clearTimeout(timer);
        if (closeTimer !== null) clearTimeout(closeTimer);
        if (closeSocket === abandon) closeSocket = null;
        // The dispatches already received finish first, so their sequence is kept before the loop decides.
        void chain.then(() => resolve(code));
      };
      /**
       * Close the socket and settle within a bounded wait, whether or not its
       * close event comes. Node's WebSocket fires none when the peer stays
       * connected and never answers the close frame, which is the zombie case
       * the heartbeat check catches, so waiting on the event alone would hold
       * the listener and its lease forever.
       */
      const abandon = (): void => {
        if (settled || closeTimer !== null) return;
        if (timer !== null) clearTimeout(timer);
        try {
          opened.close(RESUMABLE_CLOSE_CODE);
        } catch {
          // A socket that refuses to close is settled by the deadline all the same.
        }
        closeTimer = setTimeout(() => finish(RESUMABLE_CLOSE_CODE), DISCORD_CLOSE_WAIT_MS);
      };
      closeSocket = abandon;
      const schedule = (interval: number, first: boolean): void => {
        timer = setTimeout(() => {
          if (!acked) {
            // A zombie connection: close it, and the loop resumes on a fresh one.
            abandon();
            return;
          }
          acked = false;
          beat();
          schedule(interval, false);
        }, first ? Math.floor(interval * Math.random()) : interval);
        (timer as { unref?: () => void }).unref?.();
      };

      opened.addEventListener('message', (event) => {
        // A socket the loop has given up on delivers nothing more.
        if (settled) return;
        let payload: Record<string, unknown> | null;
        try {
          payload = asRecord(JSON.parse(String(event.data)));
        } catch {
          return;
        }
        if (payload === null) return;
        if (typeof payload.s === 'number') lastSequence = payload.s;
        switch (payload.op) {
          case 10: {
            const asked = Number(asRecord(payload.d)?.heartbeat_interval);
            const interval = asked <= DISCORD_HEARTBEAT_MAX_MS ? asked : DISCORD_HEARTBEAT_MAX_MS;
            if (Number.isFinite(asked) && asked > 0) schedule(interval, true);
            if (resume !== null) {
              // The replay starts after the kept sequence, so it begins with any event that failed, and each event it applies may be kept again.
              holdSequence = false;
              send({ op: 6, d: { token, session_id: resume.sessionId, seq: resume.sequence } });
            } else {
              countIdentify();
              send({ op: 2, d: { token, intents: DISCORD_INTENTS, properties: { os: process.platform, browser: 'skilled-bots', device: 'skilled-bots' } } });
            }
            return;
          }
          case 11:
            acked = true;
            return;
          case 1:
            beat();
            return;
          case 7:
            abandon();
            return;
          case 9:
            // A session Discord will not resume is forgotten, so the next connect identifies and that identify is counted.
            if (payload.d !== true) forgetSession();
            abandon();
            return;
          case 0: {
            const frame = String(event.data);
            const early = payload.t === 'INTERACTION_CREATE' ? acknowledgeEarly(asRecord(payload.d)) : null;
            chain = chain.then(() => receive(frame, early));
            return;
          }
          default:
            return;
        }
      });
      opened.addEventListener('close', (event) => finish(typeof event.code === 'number' ? event.code : null));
      opened.addEventListener('error', () => finish(null));
    });

  /** The stopped line for a Gateway that closed for good, naming the one step that lets the listener connect again. */
  const gatewayClosedHalt = (code: number): string =>
    `gateway-closed: the Discord Gateway closed with ${code}, which no reconnect can fix; fix the bot's settings in the Discord developer portal, then run bots setup channel discord to clear the flag`;

  const start = async (next: ChannelSink): Promise<void> => {
    running = true;
    startedAt = now().toISOString();
    sink = next;
    const backoff = createListenerBackoff(DISCORD_RECONNECT_MS);
    const kept = readDiscordSession(options.stateRoot, options.identity).userId;
    if (botUserId === null && kept !== null && SNOWFLAKE.test(kept)) botUserId = kept;

    // A Gateway that closed for good stays closed for every relaunch, so the kept-alive job spends no identify on it until a setup run clears the flag.
    const flagged = readDiscordHealth(options.stateRoot, options.identity);
    if (flagged !== null && flagged.state === 'gateway-closed') {
      halt = gatewayClosedHalt(flagged.code);
      health.halted(`gateway-closed ${flagged.code}`);
      log(`bots: discord ${halt}`);
      running = false;
      return;
    }

    /** Wait out one failed connect, logging only the failure that opens a row. */
    const failed = async (line: string): Promise<void> => {
      health.failed();
      const step = backoff.fail();
      if (step.first) log(line);
      await sleep(step.waitMs);
    };

    while (running) {
      const secret = readToken();
      if (!secret.ok) {
        const detail = secret.detail === undefined ? secret.reason : `${secret.reason}: ${secret.detail}`;
        await failed(`bots: discord connect failed: ${detail}`);
        continue;
      }
      const token = secret.value;

      let session = readDiscordSession(options.stateRoot, options.identity);
      if (session.resumeUrl !== null && !trustedResumeUrl(session.resumeUrl)) {
        log('bots: discord resume address is not a Discord Gateway host, so the session is dropped and the next connect identifies');
        forgetSession();
        session = readDiscordSession(options.stateRoot, options.identity);
      }
      const resumable = session.sessionId !== null && session.resumeUrl !== null && session.sequence !== null;
      // A connect that would identify past the stop line waits, because Discord resets the token at the limit.
      if (!resumable && (await waitedOutIdentifyCap())) continue;

      // A stop that landed while the secret was read leaves no socket to close, so the loop ends before it opens one.
      if (!running) break;

      live = false;
      const code = await runSocket(connectUrl(resumable ? (session.resumeUrl as string) : gatewayUrl), token, resumable ? session : null);

      if (code === DISCORD_CLOSE_AUTH_FAILED) {
        stopOnRejection(`the Discord Gateway closed with ${DISCORD_CLOSE_AUTH_FAILED}, authentication failed`);
        running = false;
        break;
      }
      if (code !== null && DISCORD_FATAL_CLOSE_CODES.includes(code)) {
        const flag: DiscordHealth = { schemaVersion: 1, state: 'gateway-closed', code, flaggedAt: now().toISOString() };
        writeStateFile(discordHealthFile(options.stateRoot, options.identity), flag);
        halt = gatewayClosedHalt(code);
        // The listener's own health record names the halt too, so no earlier rejection outlives it in status.
        health.halted(`gateway-closed ${code}`);
        log(`bots: discord ${halt}`);
        running = false;
        break;
      }
      // A session whose address cannot even be opened is dropped too, so the loop does not retry it forever.
      if ((code !== null && DISCORD_FRESH_CLOSE_CODES.includes(code)) || (code === SOCKET_UNOPENED && resumable)) forgetSession();
      if (!running) break;

      if (live) {
        const failures = backoff.succeed();
        if (failures > 0) log(`bots: discord recovered after ${failures} failed connects`);
        await sleep(DISCORD_RECONNECT_MS);
      } else {
        await failed(`bots: discord connect failed: the Gateway closed with ${code ?? 'no code'} before the session was live`);
      }
    }
  };

  const stop = async (): Promise<void> => {
    running = false;
    // Any close code but 1000 and 1001 keeps the session resumable, so the next start resumes.
    closeSocket?.();
  };

  // ─── the send ───

  /**
   * The error one failed send reports.
   *
   * A transport error, a timeout, a server error and an unreadable success
   * body each mean the provider may have taken the message, so each sets
   * sentBeforeError. The one exception is a pre-connect failure before any
   * chunk landed: nothing left the host, so the queue keeps the entry. A rate
   * limit is retried after the wait the provider named. A 401 is a rejected
   * token and stops the listener. Every other refusal sets both flags false,
   * and an earlier chunk that landed makes sentBeforeError true whatever the
   * later error is, unless the caller's cursor recorded it, which `landed`
   * then reads false.
   */
  const sendError = (result: CallResult, tokens: ReadonlyArray<string | null>, landed: boolean, what: string): SendErrorWithWait => {
    const message = redactAll(describe(what, result), tokens);

    if (result.kind === 'transport') {
      if (!landed && isPreConnectCode(result.code)) {
        return { kind: CHANNEL_OFFLINE, message: `${message} (${result.code})`, unsupported: false, retryable: false, sentBeforeError: false };
      }
      return { kind: 'transport-error', message, unsupported: false, retryable: false, sentBeforeError: true };
    }

    if (result.status >= 500) {
      return { kind: 'server-error', message, unsupported: false, retryable: false, sentBeforeError: true };
    }

    if (result.status === 429) {
      const error: SendErrorWithWait = { kind: 'rate-limited', message, unsupported: false, retryable: true, sentBeforeError: landed };
      if (result.kind === 'refused' && result.retryAfterMs !== null) error.retryAfterMs = result.retryAfterMs;
      return error;
    }

    if (result.kind === 'unreadable' && result.status >= 200 && result.status < 300) {
      return { kind: 'unreadable-response', message, unsupported: false, retryable: false, sentBeforeError: true };
    }

    const refusal: SendErrorWithWait = { kind: 'rejected', message, unsupported: false, retryable: false, sentBeforeError: landed };
    // Only Discord's invalid form body, which refuses the components or content and posts nothing, lets the part fall to its fallback.
    if (!landed && result.kind === 'refused' && result.status === 400 && result.body.code === DISCORD_INVALID_FORM_BODY) refusal.formRefused = true;
    return refusal;
  };

  /** A send error with no wire call behind it. */
  const localError = (kind: string, message: string, retryable = false): ChannelSendResult => ({
    ok: false,
    error: { kind, message, unsupported: false, retryable, sentBeforeError: false },
  });

  /** The send error for a call held by the invalid-request guard, retried once the window lets calls through. */
  const heldError = (held: GuardHold): ChannelSendResult => {
    const error: SendErrorWithWait = {
      kind: 'invalid-request-guard',
      message: `Discord calls are held after ${invalidLimit} refused requests in 10 minutes, well below the count that restricts this address`,
      unsupported: false,
      retryable: true,
      sentBeforeError: false,
      retryAfterMs: held.retryAfterMs,
    };
    return { ok: false, error };
  };

  /** One bot-token call with its pacing waits ahead of the timeout, so the timeout starts only once the call is allowed. */
  const paced = async (
    method: 'POST' | 'PATCH',
    path: string,
    route: string,
    token: string | null,
    payload: Record<string, unknown>,
    chatId: string,
  ): Promise<CallResult> => {
    await pacer.wait(chatId, false);
    await waitForRoute(route);
    return call(method, path, route, token, payload, AbortSignal.timeout(sendTimeoutMs));
  };

  /** Mentions in a sent message never notify anyone, so a bot's text cannot ping a guild. */
  const NO_MENTIONS = Object.freeze({ parse: [] as string[] });

  const send = async (intent: ChannelOutboundIntent, cursor?: SendCursor): Promise<ChannelSendResult> => {
    const refused = checkDeclared('discord', CAPABILITY_MATRIX.discord, intent);
    if (refused !== null) return refused;

    // Every id reaches a URL path, so one that is not a snowflake ends here before any secret is read.
    if (!SNOWFLAKE.test(intent.conversationId)) {
      return localError('discord-target-invalid', 'a Discord chat id is a snowflake of digits only');
    }
    if (intent.kind === 'edit' && (typeof intent.editMessageId !== 'string' || !SNOWFLAKE.test(intent.editMessageId))) {
      return localError('edit-target-missing', 'Discord edit needs the snowflake id of the message it rewrites');
    }

    const held = guardHold();
    if (held !== null) return heldError(held);

    const secret = readToken();
    if (!secret.ok) return localError(secret.reason, secret.detail === undefined ? secret.reason : `${secret.reason}: ${secret.detail}`);
    const token = secret.value;

    // An answered prompt is rewritten in place: its last message ends with the answer line and its buttons are removed.
    if (intent.kind === 'edit' && typeof intent.editMessageId === 'string') {
      const target = intent.editMessageId;
      const chunks = splitDiscordText(intent.text, DISCORD_CHUNK_CHARS);
      const suffix = typeof intent.editSuffix === 'string' && intent.editSuffix !== '' ? `\n\n${intent.editSuffix}` : '';
      const content = fitDiscordHead(chunks[chunks.length - 1] as string, suffix, DISCORD_CHUNK_CHARS);
      const body = { content, components: [], allowed_mentions: NO_MENTIONS };
      const receipt: ChannelSendResult = { ok: true, receipt: { platformMessageIds: [target], primaryPlatformMessageId: target } };

      // A press's own token edits the message while it is fresh. It is not the bot token, so a refusal on it falls back to the bot's edit.
      const pressed = interactions.get(target);
      if (pressed !== undefined && now().getTime() - pressed.at < DISCORD_INTERACTION_EDIT_MS) {
        const viaToken = await paced('PATCH', `/webhooks/${pressed.applicationId}/${pressed.token}/messages/@original`, 'PATCH /webhooks/original', null, body, intent.conversationId);
        if (viaToken.kind === 'ok') return receipt;
        if (viaToken.kind !== 'refused' || viaToken.status >= 500 || viaToken.status === 429) {
          return { ok: false, error: sendError(viaToken, [token, pressed.token], false, 'interaction edit') };
        }
        interactions.delete(target);
      }

      const result = await paced('PATCH', `/channels/${intent.conversationId}/messages/${target}`, `PATCH /channels/${intent.conversationId}/messages`, token, body, intent.conversationId);
      if (result.kind !== 'ok') {
        if (result.kind === 'refused' && result.status === 401) stopOnRejection(redactToken(describe('message edit', result), token));
        return { ok: false, error: sendError(result, [token], false, 'message edit') };
      }
      return receipt;
    }

    // The text is sent as it was queued, never re-rendered, and the buttons ride the last chunk.
    // A resumed send posts the parts the first send cut, from the first part that did not land.
    const { parts: chunks, fromPart } = cursorParts(() => splitDiscordText(intent.text, DISCORD_CHUNK_CHARS), cursor);
    const rows = intent.kind === 'buttons' && intent.itemId !== null && intent.choices !== null ? buttonRows(intent.itemId, intent.choices) : null;

    const platformMessageIds: string[] = [];
    for (let index = fromPart; index < chunks.length; index += 1) {
      const payload: Record<string, unknown> = { content: chunks[index], allowed_mentions: NO_MENTIONS };
      if (rows !== null && index === chunks.length - 1) payload.components = rows;

      const result = await paced('POST', `/channels/${intent.conversationId}/messages`, `POST /channels/${intent.conversationId}/messages`, token, payload, intent.conversationId);
      if (result.kind !== 'ok') {
        if (result.kind === 'refused' && result.status === 401) stopOnRejection(redactToken(describe('message send', result), token));
        return { ok: false, error: sendError(result, [token], landedUnrecorded(cursor, platformMessageIds.length), 'message send') };
      }
      const id = stringOrNull(result.body.id);
      if (id === null) {
        return { ok: false, error: { kind: 'unreadable-response', message: 'Discord message send returned no message id', unsupported: false, retryable: false, sentBeforeError: true } };
      }
      platformMessageIds.push(id);
      cursor?.landed(index, id);
    }

    return { ok: true, receipt: { platformMessageIds, primaryPlatformMessageId: platformMessageIds[0] as string } };
  };

  return {
    descriptor: (): ChannelDescriptor => CHANNEL_DESCRIPTORS.discord,
    declaredCapabilities: (): ChannelCapabilities => CAPABILITY_MATRIX.discord,
    status: (): ChannelStatus => ({ running, startedAt }),
    start,
    stop,
    send,
    probe,
    receive,
    rejection: () => rejected,
    halted: () => halt,
  };
}
