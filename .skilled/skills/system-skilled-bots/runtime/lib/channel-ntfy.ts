// ───────────────────────────────────────────────────────────────────
// MODULE: ntfy Channel Transport
// ───────────────────────────────────────────────────────────────────
//
// ntfy reaches the operator's phone with no chat-platform account, and its
// server is one the operator can host. A notice goes out and no text comes
// back, so the transport declares `sendText` and `buttons` and every other
// operation is refused before any I/O.
//
// A notice carries a short title and the operator's deep link, and never the
// prompt or the run's text. A topic is a name anyone who learns it can try,
// and a phone push passes through a gateway that can read what it carries,
// so the only text that leaves the host is the first line of the queued
// notice, cut to a title, and the link the operator chose. The probe refuses
// a server whose anonymous default lets anyone read a topic, because on such
// a server a guessed or leaked topic name shows every notice.
//
// A prompt notice can be answered from the phone. ntfy access tokens grant
// the whole account, so none may ride a notification. Instead each of up to
// three buttons posts `itemId:choice:token` to a reply topic the operator
// opens to anonymous writes and closes to anonymous reads, and the token is a
// single-use HMAC over that one item, that choice and the actor the reply
// topic is linked to, keyed by a value only the host holds. Whoever learns
// the reply topic can post to it but can answer nothing the host did not
// send, and a relink makes buttons already sent refuse rather than answer as
// someone else. The bot reads the reply topic over one outbound JSON stream
// with its own credential and passes each press through the same tier,
// roster and per-item lock check as a chat press, as the linked actor. A
// token burns only once the answer it carried is recorded, so a refused press
// costs nothing, and a recorded one never answers twice. The button clears
// itself from the phone on a press, so a verified press the bot refuses is
// answered with a short notice naming the item and the reason, at most once a
// minute per item, sent beside the reader so it never holds up a press. A
// press is checked against the linked actor held in memory, so one that does
// not verify reads and writes no file, not even the stream position, and
// posts from strangers cannot grow a file, cost any file I/O or lock anyone
// out. A notice asks the server never to hand it to a push gateway, because
// its buttons carry tokens.
//
// The access token, the server address and the link are read from the vault
// inside each call that needs them and held in a local of that call only.
// The token travels in the Authorization header and nowhere else, never in a
// URL, a body, an error or a log line, and every error that leaves the module
// passes through the redaction helper all the same. Every network call is
// injected, so a test runs against a local fake server and no test reaches
// the network.
//
// The server check belongs to the transport, not to setup alone: the first
// send of a process runs it before any post, and each topic is read once
// without a credential before its first notice, so a drain started by hand
// against a server that was opened since setup posts nothing. No call follows
// a redirect, because a redirected post would carry the notice to an address
// the operator never stored.

import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { answerItem } from './answer.js';
import { ANSWER_KEY_MIN, ANSWER_KEY_SUFFIX, actionIdFor, answerFromChat, issueAnswerToken, REPLY_TOPIC_SUFFIX, verifyAnswerToken } from './channel-approval.js';
import { CHANNEL_OFFLINE, errorCodeOf, isPreConnectCode, SEND_TIMEOUT_MS } from './channel-errors.js';
import { isApprover, linkKey, linksFile, readLinks } from './channel-link.js';
import { CAPABILITY_MATRIX, CHANNEL_DESCRIPTORS, channelLockFile, checkDeclared, createListenerHealthWriter, drawnButtonLabels, readChannelConfig, redactToken, withStateLock } from './channel.js';
import { readNeedsYouItem } from './needs-you.js';
import { resolveSecret, setSecret } from './secrets.js';
import { channelFolder, writeStateFile } from './state-root.js';

import type { SendErrorWithWait } from './channel-queue.js';
import type { ChannelResult } from './channel.js';
import type { SecretBackend, SecretStoreOptions } from './secrets.js';
import type {
  ChannelAdapter,
  ChannelCapabilities,
  ChannelDescriptor,
  ChannelOutboundIntent,
  ChannelSendError,
  ChannelSendResult,
  ChannelSink,
  ChannelStatus,
} from './channel.js';

// ───────────────────────────────────────────────────────────────────
// 1. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The suffix the server address is stored under, derived from the channel's base secret name. */
export const NTFY_SERVER_SUFFIX = '-server';

/** The suffix the deep link a notice carries is stored under, derived from the channel's base secret name. */
export const NTFY_LINK_SUFFIX = '-link';

/** The longest title a notice carries, in code points, so a phone shows it whole and a long first line is cut. */
export const NTFY_TITLE_MAX = 80;

/** The title a notice carries when the queued text has no first line to show. */
export const NTFY_FALLBACK_TITLE = 'Skilled bots';

/** The topic names ntfy accepts: letters, digits, hyphens and underscores, at most 64. */
export const NTFY_TOPIC_PATTERN = /^[-_A-Za-z0-9]{1,64}$/;

/** The suffix the reply topic a press posts to is stored under. */
export const NTFY_REPLY_SUFFIX = REPLY_TOPIC_SUFFIX;

/** The suffix the key that signs answer tokens is stored under. */
export const NTFY_ANSWER_KEY_SUFFIX = ANSWER_KEY_SUFFIX;

/** The fewest characters a stored answer key may hold, so a short typed value never signs a token. */
export const NTFY_ANSWER_KEY_MIN = ANSWER_KEY_MIN;

/** The most buttons ntfy draws on one notice. A prompt with more choices shows three and the deep link for the rest. */
export const NTFY_ACTION_MAX = 3;

/** The longest button label, in code points, so a long choice still fits a phone's button. */
export const NTFY_ACTION_LABEL_MAX = 40;

/** What a prompt notice's title ends with, because a prompt's first line names only the bot and the notice must say why it came. */
export const NTFY_PROMPT_SUFFIX = ': needs your decision';

/** How long an answer token is kept when its item cannot be read. An item's own expiry decides otherwise. */
export const NTFY_TOKEN_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

/** How long the reply stream may stay silent before it is dropped and opened again. ntfy sends a keepalive every 45 seconds. */
export const NTFY_STREAM_IDLE_MS = 120_000;

/** The first and the longest wait before the reply stream is opened again. */
export const NTFY_RECONNECT_MIN_MS = 1_000;
export const NTFY_RECONNECT_MAX_MS = 60_000;

/** How long a stream must stay open before the wait drops back to the first one, so a server that answers and hangs up at once is not called every second. */
export const NTFY_STREAM_HEALTHY_MS = 30_000;

/** How often an open stream reads the linked actor again, on a timer and never because a post arrived. */
export const NTFY_LINK_REFRESH_MS = 60_000;

/** At most one refusal notice per item in this window, and at most NTFY_REFUSAL_NOTICE_LIMIT notices in it across all items. */
export const NTFY_REFUSAL_NOTICE_WINDOW_MS = 60_000;
export const NTFY_REFUSAL_NOTICE_LIMIT = 5;

/** How many refused presses are logged in one minute before the rest are only counted, so a flood of posts cannot fill the log. */
export const NTFY_REFUSAL_LOG_LIMIT = 20;

/** The label every ntfy token's HMAC covers, so a token issued for another channel never answers here. */
const TOKEN_PURPOSE = 'ntfy-answer';

/**
 * A press body: the item id, the 1-based choice and the token, colon
 * separated. An item id is a safe path segment and holds no colon.
 */
const REPLY_BODY_PATTERN = /^([A-Za-z0-9][A-Za-z0-9._-]{0,127}):([1-9][0-9]?):([-_A-Za-z0-9]{22}\.[-_A-Za-z0-9]{43})$/;

/** An ntfy message id, the only value a stored cursor puts in a URL. */
const MESSAGE_ID_PATTERN = /^[A-Za-z0-9]{1,64}$/;

/** The longest stream line kept while it is read. ntfy caps a message at 4096 bytes, so a longer line is no message. */
const STREAM_LINE_MAX = 64 * 1024;

/**
 * The hosts a plain http server address may use, because a token sent in
 * clear text must stay on this machine. Only loopback address literals count:
 * a name such as localhost goes through the resolver, which a hosts file can
 * point anywhere.
 */
const LOOPBACK_HOSTS: readonly string[] = Object.freeze(['127.0.0.1', '[::1]']);

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/** What one HTTP call returned, the part of a fetch Response this transport reads. The reply stream reads the body as it arrives. */
export interface NtfyResponseLike {
  status: number;
  headers: { get(name: string): string | null };
  text(): Promise<string>;
  body?: ReadableStream<Uint8Array> | null;
}

/** The one fetch call shape this transport makes: a read for the probe, a post for a notice. */
export type NtfyFetchLike = (
  url: string,
  init: { method: 'GET' | 'POST'; headers: Record<string, string>; body?: string; signal?: AbortSignal; redirect: 'manual' },
) => Promise<NtfyResponseLike>;

/** What a probe found, so setup and the listen verb print one line and pick one exit. */
export type NtfyProbeResult =
  | { ok: true; name: string }
  | { ok: false; kind: 'secret'; reason: string; detail?: string }
  | { ok: false; kind: 'open'; detail: string }
  | { ok: false; kind: 'rejected'; detail: string }
  | { ok: false; kind: 'failed'; detail: string };

/** Everything the transport reads from its caller, so it holds no path, no clock and no network of its own. */
export interface NtfyTransportOptions {
  stateRoot: string;
  identity: string;
  /** The vault name of the access token, the channel config entry's secret. The server and the link derive from it. */
  secretName: string;
  secretOptions?: SecretStoreOptions;
  fetch?: NtfyFetchLike;
  now?: () => Date;
  /** How long one probe call or one notice waits for the server. Defaults to SEND_TIMEOUT_MS. */
  sendTimeoutMs?: number;
  /** The checkout a press is answered in. Absent means the listener reads no reply topic, as a drain's transport. */
  checkoutRoot?: string;
  /** The Skilled tree a confirmed skill proposal installs into. Absent means the tree this runtime ships in. */
  skilledTree?: string;
  env?: NodeJS.ProcessEnv;
  resolveEnv?: NodeJS.ProcessEnv;
  log?: (line: string) => void;
  /** How long the reply stream may stay silent before it is opened again. Defaults to NTFY_STREAM_IDLE_MS. */
  streamIdleMs?: number;
}

/** One answer token the host issued, kept until the answer it carried is recorded or its item expires. */
export interface NtfyAnswerToken {
  itemId: string;
  choice: number;
  /** The notice topic the prompt went to, the chat the answer is made in. */
  conversation: string;
  expiresAt: string;
}

/** Every open answer token, keyed by its nonce. */
export interface NtfyAnswerTokens {
  schemaVersion: 1;
  tokens: Record<string, NtfyAnswerToken>;
}

/** One `http` action on a prompt notice: a fixed post to the reply topic that carries no credential. */
interface NtfyAction {
  action: 'http';
  label: string;
  url: string;
  method: 'POST';
  headers: Record<string, string>;
  body: string;
  clear: true;
}

/** The reply topic and the token key, or why a press cannot be issued or read. */
type ReplySettings =
  | { ok: true; topic: string; key: string }
  | { ok: false; reason: string };

/** The ntfy adapter, with the probe setup and the listen verb run before anything is sent. */
export interface NtfyTransport extends ChannelAdapter {
  /** Read the three stored values, refuse a server anonymous callers can read or publish to, then check the token once. */
  probe(): Promise<NtfyProbeResult>;
}

/** The three stored values one call reads, or the refusal of the first that is missing or unusable. */
type NtfySettings =
  | { ok: true; token: string; server: string; link: string }
  | { ok: false; kind: 'secret'; reason: string; detail?: string }
  | { ok: false; kind: 'invalid'; reason: string; detail: string };

/** What the server check found: the probe's answer, or a server the host could not reach before any connection. */
type CheckResult = NtfyProbeResult | { ok: false; kind: 'offline'; detail: string };

/** What one call returned, read once so a body that cannot be read is told apart from one that refuses. */
type CallResult =
  | { kind: 'response'; status: number; text: string | null; retryAfter: string | null }
  | { kind: 'transport'; message: string; code: string | null };

// ───────────────────────────────────────────────────────────────────
// 3. HELPERS
// ───────────────────────────────────────────────────────────────────

/** Read one value as an object, or null when it is not one. */
function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

/**
 * The server address a call is made under, or the reason it is refused.
 *
 * Plain http is taken only for a loopback host, because the token travels in
 * a header and a server elsewhere would read it off the wire. An address that
 * carries a user, a query or a fragment is refused, so the URL a call builds
 * is the server and the topic and nothing an error could echo.
 *
 * @param raw - The stored server address.
 * @returns The address with no trailing slash, or the refusal detail.
 */
export function ntfyServerBase(raw: string): { ok: true; value: string } | { ok: false; detail: string } {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return { ok: false, detail: 'the stored server address is not a URL' };
  }
  if (url.username !== '' || url.password !== '' || url.search !== '' || url.hash !== '') {
    return { ok: false, detail: 'the server address must carry no user, query or fragment' };
  }
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && LOOPBACK_HOSTS.includes(url.hostname))) {
    return { ok: false, detail: 'the server address must be https, or http on this machine only' };
  }
  return { ok: true, value: `${url.origin}${url.pathname}`.replace(/\/+$/, '') };
}

/**
 * Whether a stored deep link may ride a notice. Only https is taken, because
 * the phone opens the link on a tap and a link that runs script or reads a
 * local file must never be one tap away.
 */
function linkUsable(raw: string): boolean {
  try {
    return new URL(raw).protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * The title one notice carries: the first line of the queued text, its
 * whitespace collapsed and cut to NTFY_TITLE_MAX code points.
 *
 * Only the first line is ever read, so whatever follows it in the queued
 * text, a question or a run's own words, never leaves the host.
 *
 * @param text - The queued notice text.
 * @returns The title, or NTFY_FALLBACK_TITLE when the first line is empty.
 */
export function ntfyNoticeTitle(text: string, prompt = false): string {
  let first = (text.split(/\r?\n/, 1)[0] ?? '').replace(/\s+/g, ' ').trim();
  if (first === '') first = NTFY_FALLBACK_TITLE;
  if (prompt && !first.endsWith(NTFY_PROMPT_SUFFIX)) first = `${first}${NTFY_PROMPT_SUFFIX}`;
  const points = [...first];
  return points.length > NTFY_TITLE_MAX ? `${points.slice(0, NTFY_TITLE_MAX - 1).join('')}…` : first;
}

/** Cut one button label to NTFY_ACTION_LABEL_MAX code points. */
function actionLabel(label: string): string {
  const points = [...label];
  return points.length > NTFY_ACTION_LABEL_MAX ? `${points.slice(0, NTFY_ACTION_LABEL_MAX - 1).join('')}…` : label;
}

/** The folder the channel keeps its answer tokens and its stream cursor in. */
export function ntfyFolder(stateRoot: string, identity: string): string {
  return join(channelFolder(stateRoot, identity), 'ntfy');
}

/** The answer token store. */
export function answerTokensFile(stateRoot: string, identity: string): string {
  return join(ntfyFolder(stateRoot, identity), 'answers.json');
}

/** The reply stream's cursor: the id of the last message it took. */
export function replyCursorFile(stateRoot: string, identity: string): string {
  return join(ntfyFolder(stateRoot, identity), 'reply-cursor.json');
}

/** The lock every write to the token store holds. */
function answerTokensLock(stateRoot: string, identity: string): string {
  return join(ntfyFolder(stateRoot, identity), 'answers.lock');
}

/** Read the token store, or the empty store when it does not exist yet. A file that does not parse throws, so it is never overwritten blind. */
export function readAnswerTokens(stateRoot: string, identity: string): NtfyAnswerTokens {
  let text: string;
  try {
    text = readFileSync(answerTokensFile(stateRoot, identity), 'utf8');
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException | null)?.code === 'ENOENT') return { schemaVersion: 1, tokens: {} };
    throw error;
  }
  const parsed = asRecord(JSON.parse(text));
  if (parsed === null || parsed.schemaVersion !== 1 || asRecord(parsed.tokens) === null) throw new Error('ntfy-store-invalid: answers.json');
  return parsed as unknown as NtfyAnswerTokens;
}

/** The message id the reply stream last took on one topic, or null when it took none there. */
function readReplyCursor(stateRoot: string, identity: string, topic: string): string | null {
  try {
    const parsed = asRecord(JSON.parse(readFileSync(replyCursorFile(stateRoot, identity), 'utf8')));
    const id = parsed?.id;
    return parsed?.topic === topic && typeof id === 'string' && MESSAGE_ID_PATTERN.test(id) ? id : null;
  } catch {
    return null;
  }
}

/** What linking the reply topic made, so the link verb can print what the server must allow. */
export interface NtfyReplyLink {
  replyTopic: string;
  actor: string;
  secretName: string;
}

/**
 * Link ntfy's reply topic to one roster actor, so a press on it answers as
 * that actor.
 *
 * The host operator runs this, so no code travels through the phone: the
 * roster check that a chat link makes on its code is made here on the actor
 * the host resolved. The reply topic and the answer key are made once, from
 * 128 and 256 random bits, and kept in the vault, so a later link keeps the
 * topic the server already allows. One reply topic serves the channel, so a
 * new link replaces any earlier ntfy link.
 *
 * The link never touches the channel config: the vault name the access token
 * is read from and whether the channel is on stay what setup made them. A
 * channel never set up is refused, and so is a `--secret` that names another
 * vault name than the one the channel reads, because a link with it would
 * make values no send ever reads.
 *
 * @param input - The identity, the actor the host resolved, and the vault options a made value is stored with.
 * @returns The reply topic the server must open to anonymous writes, or a named refusal.
 */
export function linkNtfyReplyTopic(input: {
  stateRoot: string;
  identity: string;
  actor: string | null;
  secret?: string | null;
  store?: SecretBackend;
  secretOptions?: SecretStoreOptions;
  now?: Date;
}): ChannelResult<NtfyReplyLink> {
  const check = isApprover(input.stateRoot, input.identity, input.actor);
  if (check === 'roster-missing') {
    return { ok: false, reason: 'channel-roster-missing', detail: 'add an owner first: run bots channel roster add <name> --role owner' };
  }
  if (check === 'roster-unreadable') return { ok: false, reason: 'roster-unreadable', detail: 'the roster file cannot be read' };
  if (check === 'not-approver' || check === 'not-approver-for-kind' || input.actor === null) return { ok: false, reason: 'answer-not-approver', detail: input.actor ?? 'unknown' };
  const actor = input.actor.trim();
  const now = input.now ?? new Date();

  const config = readChannelConfig(input.stateRoot, input.identity);
  if (!config.ok) return config;
  const entry = config.value.channels.ntfy;
  if (entry === undefined) return { ok: false, reason: 'ntfy-not-set-up', detail: 'set up the channel first with bots channel setup ntfy' };
  const secretName = entry.secret;
  const given = input.secret === undefined || input.secret === null ? null : input.secret.trim();
  if (given !== null && given !== secretName) {
    return { ok: false, reason: 'secret-name-mismatch', detail: `ntfy reads its access token from secret ${secretName}; link without --secret, or set the channel up again with bots channel setup ntfy --secret ${given}` };
  }

  // A value already stored is kept, so the topic the server allows and the tokens already issued stay good.
  const ensure = (name: string, make: () => string, usable: (value: string) => boolean): ChannelResult<string> => {
    const stored = resolveSecret(input.stateRoot, input.identity, name, input.secretOptions ?? {});
    if (stored.ok) {
      return usable(stored.value.trim()) ? { ok: true, value: stored.value.trim() } : { ok: false, reason: 'ntfy-reply-invalid', detail: `the stored ${name} is not usable; remove it with bots secret forget ${name} and link again` };
    }
    if (stored.reason !== 'secret-unknown') return stored;
    const value = make();
    const written = setSecret({ stateRoot: input.stateRoot, identity: input.identity, name, value, store: input.store, setBy: actor, now, ...(input.secretOptions ?? {}) });
    return written.ok ? { ok: true, value } : written;
  };
  const key = ensure(`${secretName}${NTFY_ANSWER_KEY_SUFFIX}`, () => randomBytes(32).toString('base64url'), (value) => value.length >= NTFY_ANSWER_KEY_MIN);
  if (!key.ok) return key;
  const topic = ensure(`${secretName}${NTFY_REPLY_SUFFIX}`, () => `skilled-reply-${randomBytes(16).toString('hex')}`, (value) => NTFY_TOPIC_PATTERN.test(value));
  if (!topic.ok) return topic;
  const replyTopic = topic.value;

  const linked = withStateLock<ChannelResult<null>>(channelLockFile(input.stateRoot, input.identity, 'links'), () => {
    const read = readLinks(input.stateRoot, input.identity);
    if (!read.ok) return read;
    const links = Object.fromEntries(Object.entries(read.value.links).filter(([, record]) => record.channel !== 'ntfy'));
    links[linkKey('ntfy', replyTopic)] = { channel: 'ntfy', chatId: replyTopic, senderId: replyTopic, actor, linkedAt: now.toISOString() };
    writeStateFile(linksFile(input.stateRoot, input.identity), { schemaVersion: 1, links, codes: read.value.codes, lockouts: read.value.lockouts });
    return { ok: true, value: null };
  });
  if (!linked.ok) return linked;
  return { ok: true, value: { replyTopic, actor, secretName } };
}

// ───────────────────────────────────────────────────────────────────
// 4. TRANSPORT
// ───────────────────────────────────────────────────────────────────

/**
 * Build the ntfy transport.
 *
 * @param options - The identity, the vault name and the injected fetch.
 * @returns The adapter, whose start only holds the listener open until stop, because nothing comes back on this channel.
 */
export function createNtfyTransport(options: NtfyTransportOptions): NtfyTransport {
  const fetchImpl = options.fetch ?? (globalThis.fetch as unknown as NtfyFetchLike);
  const now = options.now ?? (() => new Date());
  const secretOptions = options.secretOptions ?? {};
  const timeoutMs = options.sendTimeoutMs ?? SEND_TIMEOUT_MS;
  const log = options.log ?? ((line: string) => { process.stderr.write(`${line}\n`); });
  const idleMs = options.streamIdleMs ?? NTFY_STREAM_IDLE_MS;
  const health = createListenerHealthWriter({ stateRoot: options.stateRoot, identity: options.identity, channel: 'ntfy', log, now });

  let running = false;
  let startedAt: string | null = null;
  let release: (() => void) | null = null;
  // The open reply stream and the pending reconnect wait, so a stop ends either at once.
  let streamAbort: AbortController | null = null;
  let wake: (() => void) | null = null;
  // A stop can arrive before start, as it does when the listener's abort signal fired early, so start then returns at once.
  let stopRequested = false;
  // The server check passes once per process, and each topic's own anonymous read once, so a drain pays for them once.
  let serverChecked = false;
  const topicsChecked = new Set<string>();

  /** Read the token, the server and the link, each from the vault, in that order. */
  const settings = (): NtfySettings => {
    const read = (name: string): { ok: true; value: string } | { ok: false; kind: 'secret'; reason: string; detail?: string } => {
      const secret = resolveSecret(options.stateRoot, options.identity, name, secretOptions);
      if (secret.ok) return secret;
      return secret.detail === undefined
        ? { ok: false, kind: 'secret', reason: secret.reason }
        : { ok: false, kind: 'secret', reason: secret.reason, detail: secret.detail };
    };
    const token = read(options.secretName);
    if (!token.ok) return token;
    const server = read(`${options.secretName}${NTFY_SERVER_SUFFIX}`);
    if (!server.ok) return server;
    const link = read(`${options.secretName}${NTFY_LINK_SUFFIX}`);
    if (!link.ok) return link;
    const base = ntfyServerBase(server.value);
    if (!base.ok) return { ok: false, kind: 'invalid', reason: 'ntfy-server-invalid', detail: base.detail };
    if (!linkUsable(link.value.trim())) {
      return { ok: false, kind: 'invalid', reason: 'ntfy-link-invalid', detail: 'the stored deep link must be an https URL' };
    }
    return { ok: true, token: token.value, server: base.value, link: link.value.trim() };
  };

  /** Read the reply topic and the answer key from the vault. Either one missing or unusable means no press can be issued or read. */
  const replySettings = (): ReplySettings => {
    const topic = resolveSecret(options.stateRoot, options.identity, `${options.secretName}${NTFY_REPLY_SUFFIX}`, secretOptions);
    if (!topic.ok) return { ok: false, reason: 'ntfy-reply-unset' };
    const key = resolveSecret(options.stateRoot, options.identity, `${options.secretName}${NTFY_ANSWER_KEY_SUFFIX}`, secretOptions);
    if (!key.ok) return { ok: false, reason: 'ntfy-answer-key-unset' };
    if (!NTFY_TOPIC_PATTERN.test(topic.value.trim())) return { ok: false, reason: 'ntfy-reply-invalid' };
    if (key.value.trim().length < NTFY_ANSWER_KEY_MIN) return { ok: false, reason: 'ntfy-answer-key-invalid' };
    return { ok: true, topic: topic.value.trim(), key: key.value.trim() };
  };

  /** One call to the server. The body is read as text once, so an unreadable body is told apart from a refusal. */
  const call = async (url: string, init: { method: 'GET' | 'POST'; headers: Record<string, string>; body?: string }): Promise<CallResult> => {
    let response: NtfyResponseLike;
    try {
      response = await fetchImpl(url, { ...init, signal: AbortSignal.timeout(timeoutMs), redirect: 'manual' });
    } catch (error: unknown) {
      return { kind: 'transport', message: error instanceof Error ? error.message : String(error), code: errorCodeOf(error) };
    }
    let text: string | null;
    try {
      text = await response.text();
    } catch {
      text = null;
    }
    return { kind: 'response', status: response.status, text, retryAfter: response.headers.get('retry-after') };
  };

  // ─── the probe ───

  /** Whether an anonymous answer refused the caller, the only answer a deny-all server gives. */
  const refusedAnonymous = (status: number): boolean => status === 401 || status === 403;

  /**
   * The server check: the stored values, then an anonymous read and an
   * anonymous publish of an unused topic, each of which must be refused, then
   * the token on `/v1/account`.
   *
   * A topic no one has used tests the server's own default, so a topic with
   * its own rule cannot pass for a closed server. The anonymous publish asks
   * the server to keep nothing and forward nothing, and on a deny-all server
   * it is refused before anything is stored.
   */
  const check = async (): Promise<CheckResult> => {
    const read = settings();
    if (!read.ok) {
      if (read.kind === 'invalid') return { ok: false, kind: 'failed', detail: `${read.reason}: ${read.detail}` };
      return read.detail === undefined
        ? { ok: false, kind: 'secret', reason: read.reason }
        : { ok: false, kind: 'secret', reason: read.reason, detail: read.detail };
    }
    const { token, server } = read;
    const unreachable = (result: Extract<CallResult, { kind: 'transport' }>, what: string): CheckResult => {
      const detail = redactToken(`${what} failed at ${server}: ${result.message}`, token);
      return isPreConnectCode(result.code) ? { ok: false, kind: 'offline', detail: `${detail} (${result.code})` } : { ok: false, kind: 'failed', detail };
    };

    const unused = `${server}/skilled-probe-${randomBytes(8).toString('hex')}`;
    const anonymousRead = await call(`${unused}/json?poll=1`, { method: 'GET', headers: {} });
    if (anonymousRead.kind === 'transport') return unreachable(anonymousRead, 'ntfy anonymous read');
    if (anonymousRead.status >= 200 && anonymousRead.status < 300) {
      return { ok: false, kind: 'open', detail: `the ntfy server at ${server} lets anyone read a topic; set auth-default-access: deny-all on the server` };
    }
    if (!refusedAnonymous(anonymousRead.status)) {
      return { ok: false, kind: 'failed', detail: `ntfy server answered HTTP ${anonymousRead.status} to an anonymous read at ${server}` };
    }

    const anonymousWrite = await call(unused, { method: 'POST', headers: { cache: 'no', firebase: 'no' }, body: 'deny-all check' });
    if (anonymousWrite.kind === 'transport') return unreachable(anonymousWrite, 'ntfy anonymous publish');
    if (anonymousWrite.status >= 200 && anonymousWrite.status < 300) {
      return { ok: false, kind: 'open', detail: `the ntfy server at ${server} lets anyone publish to a topic; set auth-default-access: deny-all on the server` };
    }
    if (!refusedAnonymous(anonymousWrite.status)) {
      return { ok: false, kind: 'failed', detail: `ntfy server answered HTTP ${anonymousWrite.status} to an anonymous publish at ${server}` };
    }

    const account = await call(`${server}/v1/account`, { method: 'GET', headers: { authorization: `Bearer ${token}` } });
    if (account.kind === 'transport') return unreachable(account, 'ntfy account check');
    if (refusedAnonymous(account.status)) {
      return { ok: false, kind: 'rejected', detail: `ntfy rejected the access token with HTTP ${account.status} at ${server}` };
    }
    let username: unknown = null;
    try {
      username = asRecord(JSON.parse(account.text ?? ''))?.username;
    } catch {
      username = null;
    }
    // An anonymous visitor reads as `*`, so a token the server did not tie to a user proves nothing.
    if (account.status !== 200 || typeof username !== 'string' || username === '' || username === '*') {
      return { ok: false, kind: 'failed', detail: `ntfy account check answered HTTP ${account.status} with no user at ${server}` };
    }
    return { ok: true, name: `${username} at ${new URL(server).host}` };
  };

  const probe = async (): Promise<NtfyProbeResult> => {
    const result = await check();
    if (result.ok) serverChecked = true;
    return result.ok || result.kind !== 'offline' ? result : { ok: false, kind: 'failed', detail: result.detail };
  };

  // ─── the send ───

  /** One send error with the five fields the queue stores. */
  const sendError = (kind: string, message: string, retryable: boolean, sentBeforeError: boolean): SendErrorWithWait => ({
    kind,
    message,
    unsupported: false,
    retryable,
    sentBeforeError,
  });

  /**
   * The error one failed post reports.
   *
   * A pre-connect failure sent nothing, so the queue keeps the entry. Any
   * other transport error, a timeout, a server error and an unreadable success
   * may follow a notice the server already took, so each is uncertain. A rate
   * limit is the one refusal worth retrying.
   */
  const postError = (result: CallResult, server: string, token: string): SendErrorWithWait => {
    if (result.kind === 'transport') {
      if (isPreConnectCode(result.code)) {
        return sendError(CHANNEL_OFFLINE, redactToken(`ntfy publish could not reach ${server}: ${result.message} (${result.code})`, token), false, false);
      }
      return sendError('transport-error', redactToken(`ntfy publish failed at ${server}: ${result.message}`, token), false, true);
    }
    if (result.status >= 500) return sendError('server-error', `ntfy publish answered HTTP ${result.status} at ${server}`, false, true);
    if (result.status === 429) {
      const error = sendError('rate-limited', `ntfy publish rate limited with HTTP 429 at ${server}`, true, false);
      const seconds = result.retryAfter === null ? Number.NaN : Number(result.retryAfter);
      if (Number.isFinite(seconds) && seconds >= 0) error.retryAfterMs = seconds * 1000;
      return error;
    }
    const refusal = sendError('rejected', `ntfy publish rejected with HTTP ${result.status} at ${server}`, false, false);
    // A 400 refuses the notice as sent, its action buttons included, and publishes nothing, so only that one lets the part fall to its fallback.
    if (result.status === 400) refusal.formRefused = true;
    return refusal;
  };

  /**
   * The send error a failed server check reports. Nothing was posted, so none
   * of them is uncertain. A server the host could not reach keeps the entry
   * queued, a check that failed for another reason is retried with the
   * queue's back-off, and an open server or a refused token fails the entry.
   */
  const checkError = (result: Exclude<CheckResult, { ok: true }>): SendErrorWithWait => {
    if (result.kind === 'offline') return sendError(CHANNEL_OFFLINE, result.detail, false, false);
    if (result.kind === 'open') return sendError('ntfy-server-open', result.detail, false, false);
    if (result.kind === 'rejected') return sendError('rejected', result.detail, false, false);
    if (result.kind === 'secret') return sendError(result.reason, result.detail === undefined ? result.reason : `${result.reason}: ${result.detail}`, false, false);
    return sendError('ntfy-check-failed', result.detail, true, false);
  };

  /**
   * Issue one token for each of the first NTFY_ACTION_MAX choices and the
   * button that posts it. Each token expires with its item, and an expired
   * token is dropped on every write, so the store stays bounded. The button
   * posts the item, the choice and the token to the reply topic and nothing
   * else: no header carries a credential, and the server is asked not to
   * forward the post through a push gateway.
   */
  // The actor the reply topic is linked to, kept in memory so a post is checked against it without reading a file. It is
  // read when a stream opens, on a timer while it stays open, whenever a send here reads the link, and after a verified press.
  let linkedActor: { topic: string; actor: string | null } | null = null;

  /** Read the linked actor of one reply topic from the links file into memory. */
  const loadLinkedActor = (topic: string): string | null => {
    const links = readLinks(options.stateRoot, options.identity);
    const link = links.ok ? links.value.links[linkKey('ntfy', topic)] : undefined;
    const actor = link !== undefined && link.channel === 'ntfy' ? link.actor : null;
    linkedActor = { topic, actor };
    return actor;
  };

  const issueActions = (intent: ChannelOutboundIntent, reply: { topic: string; key: string }, server: string): NtfyAction[] | null => {
    const itemId = intent.itemId as string;
    const at = now();
    // Each token is bound to the actor the reply topic is linked to now, so a later relink makes these buttons refuse rather than answer as someone else.
    const links = readLinks(options.stateRoot, options.identity);
    const linked = links.ok ? links.value.links[linkKey('ntfy', reply.topic)] : undefined;
    // The reader checks presses against the actor in memory, so a send that just read the link brings it up to date.
    linkedActor = { topic: reply.topic, actor: linked !== undefined && linked.channel === 'ntfy' ? linked.actor : null };
    if (linked === undefined || linked.channel !== 'ntfy') return null;
    const item = readNeedsYouItem(options.stateRoot, options.identity, itemId);
    const expiresAt = item.ok ? item.value.expiresAt : new Date(at.getTime() + NTFY_TOKEN_LIFETIME_MS).toISOString();
    const labels = drawnButtonLabels(intent.choices ?? []).slice(0, NTFY_ACTION_MAX);
    const issued = labels.map((label, index) => ({ label, choice: index + 1, ...issueAnswerToken(reply.key, TOKEN_PURPOSE, itemId, index + 1, linked.actor) }));
    withStateLock(answerTokensLock(options.stateRoot, options.identity), () => {
      const tokens: Record<string, NtfyAnswerToken> = {};
      for (const [nonce, record] of Object.entries(readAnswerTokens(options.stateRoot, options.identity).tokens)) {
        if (Date.parse(record.expiresAt) > at.getTime()) tokens[nonce] = record;
      }
      for (const made of issued) tokens[made.nonce] = { itemId, choice: made.choice, conversation: intent.conversationId, expiresAt };
      writeStateFile(answerTokensFile(options.stateRoot, options.identity), { schemaVersion: 1, tokens });
    });
    return issued.map((made) => ({
      action: 'http',
      label: actionLabel(made.label),
      url: `${server}/${reply.topic}`,
      method: 'POST',
      headers: { firebase: 'no' },
      body: `${itemId}:${made.choice}:${made.token}`,
      clear: true,
    }));
  };

  const send = async (intent: ChannelOutboundIntent): Promise<ChannelSendResult> => {
    const refused = checkDeclared('ntfy', CAPABILITY_MATRIX.ntfy, intent);
    if (refused !== null) return refused;

    // The topic is the path a post names, so one the server would refuse or reread as a path ends here.
    if (!NTFY_TOPIC_PATTERN.test(intent.conversationId)) {
      const error: ChannelSendError = sendError('ntfy-topic-invalid', 'an ntfy topic holds 1 to 64 letters, digits, hyphens or underscores', false, false);
      return { ok: false, error };
    }

    const read = settings();
    if (!read.ok) {
      const message = read.detail === undefined ? read.reason : `${read.reason}: ${read.detail}`;
      return { ok: false, error: sendError(read.reason, message, false, false) };
    }
    const { token, server, link } = read;

    // A server that fails its check is never posted to, whatever setup or the listener found before.
    if (!serverChecked) {
      const checked = await check();
      if (!checked.ok) return { ok: false, error: checkError(checked) };
      serverChecked = true;
    }
    // A topic with a grant of its own can be readable on a closed server, so the notice topic is read once without a credential too.
    if (!topicsChecked.has(intent.conversationId)) {
      const topicRead = await call(`${server}/${intent.conversationId}/json?poll=1`, { method: 'GET', headers: {} });
      if (topicRead.kind === 'transport') {
        const detail = redactToken(`ntfy anonymous read failed at ${server}: ${topicRead.message}`, token);
        return { ok: false, error: checkError(isPreConnectCode(topicRead.code) ? { ok: false, kind: 'offline', detail } : { ok: false, kind: 'failed', detail }) };
      }
      if (topicRead.status >= 200 && topicRead.status < 300) {
        return { ok: false, error: checkError({ ok: false, kind: 'open', detail: `the ntfy topic ${intent.conversationId} at ${server} lets anyone read it; remove its anonymous grant` }) };
      }
      if (!refusedAnonymous(topicRead.status)) {
        return { ok: false, error: checkError({ ok: false, kind: 'failed', detail: `ntfy server answered HTTP ${topicRead.status} to an anonymous read of the topic at ${server}` }) };
      }
      topicsChecked.add(intent.conversationId);
    }

    // A prompt gets its buttons only where the reply path is set; without one the operator still gets the notice and the link.
    const prompt = intent.kind === 'buttons' && intent.itemId !== null;
    let actions: NtfyAction[] | null = null;
    if (prompt) {
      const reply = replySettings();
      if (reply.ok) {
        try {
          actions = issueActions(intent, reply, server);
        } catch (error: unknown) {
          // Nothing was posted yet, so a store that cannot be written fails the entry before the notice goes out.
          return { ok: false, error: sendError('ntfy-store-invalid', error instanceof Error ? error.message : String(error), false, false) };
        }
      }
    }

    // JSON publishing keeps the title out of a header, so a title in any script reaches the phone as written.
    const notice = {
      topic: intent.conversationId,
      title: ntfyNoticeTitle(intent.text, prompt),
      message: link,
      click: link,
      ...(actions === null ? {} : { actions }),
    };
    const result = await call(`${server}/`, {
      method: 'POST',
      // A notice may carry answer tokens, so the server is asked never to hand it to a push gateway.
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, firebase: 'no' },
      body: JSON.stringify(notice),
    });
    if (result.kind === 'transport' || result.status !== 200) return { ok: false, error: postError(result, server, token) };

    let id: unknown = null;
    try {
      id = asRecord(JSON.parse(result.text ?? ''))?.id;
    } catch {
      id = null;
    }
    if (typeof id !== 'string' || id === '') {
      return { ok: false, error: sendError('unreadable-response', `ntfy publish answered HTTP 200 with no message id at ${server}`, false, true) };
    }
    return { ok: true, receipt: { platformMessageIds: [id], primaryPlatformMessageId: id } };
  };

  // ─── the reply topic ───

  // Refused presses logged in the current minute, and how many more were only counted, kept in memory so posts grow no file.
  const refusalsLogged: number[] = [];
  let refusalsUnlogged = 0;

  /** Log one refused press by its reason alone, never its body, at most NTFY_REFUSAL_LOG_LIMIT a minute. */
  const refuse = (reason: string): void => {
    const at = now().getTime();
    while (refusalsLogged.length > 0 && refusalsLogged[0] <= at - 60_000) refusalsLogged.shift();
    if (refusalsLogged.length >= NTFY_REFUSAL_LOG_LIMIT) {
      refusalsUnlogged += 1;
      return;
    }
    if (refusalsUnlogged > 0) {
      log(`bots: ntfy answers refused and not logged in the last minute: ${refusalsUnlogged}`);
      refusalsUnlogged = 0;
    }
    refusalsLogged.push(at);
    log(`bots: ntfy answer refused: ${reason}`);
  };

  /** What one press came to: whether its token verified, and the refusal the operator is told about, if any. */
  type PressResult = { verified: boolean; notice: { conversation: string; itemId: string; reason: string } | null };

  /**
   * Take one press. The body must name an item, a choice and a token whose
   * HMAC verifies for that pair and for the linked actor held in memory, so
   * a guess, well shaped or not, is refused before any file is read or
   * written. A verified press reads the link again and is refused when it
   * names someone else by now. The token must then still be open in the store. The
   * press goes to the chat answer path, which applies the tier check, the
   * roster check and the per-item lock. Presses are taken one at a time and
   * the answer path runs to its end without yielding, so a second post of a
   * token is checked after the first burned it, and the per-item lock
   * settles the item once even across processes. Only a recorded answer
   * burns the token, with every other token of its item. A verified press
   * that is refused names the notice topic its prompt went to, so the
   * operator, whose button is already gone from the phone, is told why.
   */
  const takePress = (text: string, reply: { topic: string; key: string }): PressResult => {
    const refused = (reason: string, verified: boolean): PressResult => {
      refuse(reason);
      return { verified, notice: null };
    };
    const body = REPLY_BODY_PATTERN.exec(text.trim());
    if (body === null) return refused('ntfy-answer-malformed', false);
    const itemId = body[1];
    const choice = Number(body[2]);
    const actor = linkedActor !== null && linkedActor.topic === reply.topic ? linkedActor.actor : null;
    if (actor === null) return refused('channel-unlinked', false);
    // The actor is in the HMAC, so a token issued before a relink to someone else fails here too.
    const nonce = verifyAnswerToken(reply.key, TOKEN_PURPOSE, body[3], itemId, choice, actor);
    if (nonce === null) return refused('ntfy-token-forged', false);
    // Only a verified press reads the link, so a relink the timer has not seen yet still cannot answer as the old actor.
    if (loadLinkedActor(reply.topic) !== actor) return refused('channel-unlinked', true);

    let record: NtfyAnswerToken | undefined;
    try {
      record = readAnswerTokens(options.stateRoot, options.identity).tokens[nonce];
    } catch (error: unknown) {
      return refused(error instanceof Error ? error.message : String(error), true);
    }
    // A burned token is gone from the store, so a replay reads as no token at all.
    if (record === undefined) return refused('ntfy-token-unknown', true);
    if (record.itemId !== itemId || record.choice !== choice) return refused('ntfy-token-forged', true);
    const tell = (reason: string): PressResult => {
      refuse(reason);
      return { verified: true, notice: { conversation: (record as NtfyAnswerToken).conversation, itemId, reason } };
    };
    if (Date.parse(record.expiresAt) <= now().getTime()) return tell('ntfy-token-expired');
    const outcome = answerFromChat({
      stateRoot: options.stateRoot,
      identity: options.identity,
      channel: 'ntfy',
      conversation: { id: record.conversation, isGroup: false },
      actor,
      actionId: actionIdFor(itemId, choice),
      text: '',
      delivered: () => true,
      answer: ({ itemId: answeredId, text: answerText }) => {
        const result = answerItem({
          checkoutRoot: options.checkoutRoot as string,
          skilledTree: options.skilledTree,
          itemId: answeredId,
          text: answerText,
          env: options.env,
          resolveEnv: options.resolveEnv,
          actor,
          surface: 'channel:ntfy',
          now: now(),
        });
        return result.ok
          ? { ok: true, value: { status: result.value.status, itemId: result.value.itemId } }
          : { ok: false, reason: result.reason, ...(result.detail !== undefined ? { detail: result.detail } : {}) };
      },
      now: now(),
    });
    if (!outcome.ok) return tell(outcome.reason);
    if (outcome.value.kind !== 'reply' || outcome.value.reason !== null || outcome.value.text === null) {
      return tell(outcome.value.kind === 'reply' ? outcome.value.reason ?? 'ntfy-answer-not-taken' : 'ntfy-answer-not-taken');
    }
    // Only a recorded answer, new or the same one again, spends its token, and its item's other tokens with it.
    try {
      withStateLock(answerTokensLock(options.stateRoot, options.identity), () => {
        const store = readAnswerTokens(options.stateRoot, options.identity);
        const tokens = Object.fromEntries(Object.entries(store.tokens).filter(([, kept]) => kept.itemId !== itemId));
        writeStateFile(answerTokensFile(options.stateRoot, options.identity), { schemaVersion: 1, tokens });
      });
    } catch (error: unknown) {
      // The item already holds its answer, so a token left open answers nothing new: a second press reads the duplicate row.
      log(`bots: ntfy answer tokens of ${itemId} not burned: ${error instanceof Error ? error.message : String(error)}`);
    }
    log(`bots: ntfy answer recorded for ${itemId}`);
    return { verified: true, notice: null };
  };

  // Refusal notices sent in the current window, by item and in all, kept in memory.
  const noticedItems = new Map<string, number>();
  const noticesSent: number[] = [];

  /** Whether a refusal notice for one item may go out now: one per item per window, and a few per window in all. */
  const mayTell = (itemId: string): boolean => {
    const at = now().getTime();
    const since = at - NTFY_REFUSAL_NOTICE_WINDOW_MS;
    while (noticesSent.length > 0 && noticesSent[0] <= since) noticesSent.shift();
    for (const [noticed, sentAt] of noticedItems) if (sentAt <= since) noticedItems.delete(noticed);
    if (noticedItems.has(itemId) || noticesSent.length >= NTFY_REFUSAL_NOTICE_LIMIT) return false;
    noticedItems.set(itemId, at);
    noticesSent.push(at);
    return true;
  };

  /**
   * Tell the notice topic a verified press was refused, by its reason code
   * and its item alone. It goes out as any notice does, through the server
   * and topic checks, and carries no token and no prompt text. A notice that
   * fails is logged and dropped: the press is refused either way.
   */
  const tellRefused = async (notice: { conversation: string; itemId: string; reason: string }): Promise<void> => {
    const sent = await send({
      kind: 'text',
      idempotencyKey: `ntfy-refused-${randomBytes(8).toString('hex')}`,
      conversationId: notice.conversation,
      text: `Answer to ${notice.itemId} not taken: ${notice.reason}`,
      itemId: null,
      choices: null,
    });
    if (!sent.ok) log(`bots: ntfy refusal notice not sent: ${sent.error.kind}`);
  };

  // The id of the last stream message taken, in memory, so a reconnect asks only for what came after it. It reaches the
  // disk only when a press verified, so a stranger's posts move it without a write and are reread for free after a restart.
  let cursor: { topic: string; id: string } | null = null;

  /** Keep the cursor on disk, which happens only after a verified press. */
  const saveCursor = (): void => {
    if (cursor === null) return;
    try {
      writeStateFile(replyCursorFile(options.stateRoot, options.identity), { schemaVersion: 1, topic: cursor.topic, id: cursor.id });
    } catch (error: unknown) {
      // The token store, not the cursor, keeps a press from answering twice, so a cursor left behind only rereads it.
      log(`bots: ntfy reply cursor not written: ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  /** Take one stream line, then move the cursor past it, so a line taken before a drop is never taken again on purpose. */
  const takeLine = (line: string, reply: { topic: string; key: string }): void => {
    if (line.trim() === '') return;
    let event: Record<string, unknown> | null;
    try {
      event = asRecord(JSON.parse(line));
    } catch {
      event = null;
    }
    if (event === null) {
      refuse('ntfy-stream-malformed');
      return;
    }
    if (event.event !== 'message' || (event.topic !== undefined && event.topic !== reply.topic)) return;
    let result: PressResult = { verified: false, notice: null };
    try {
      result = takePress(typeof event.message === 'string' ? event.message : '', reply);
    } catch (error: unknown) {
      // A press that throws is refused like any other, and the cursor still moves past it so it is not taken again.
      refuse(`ntfy-answer-failed: ${error instanceof Error ? error.message : String(error)}`);
    }
    const id = event.id;
    if (typeof id === 'string' && MESSAGE_ID_PATTERN.test(id)) {
      cursor = { topic: reply.topic, id };
      if (result.verified) saveCursor();
    }
    // The notice is sent beside the reader, never awaited by it, so a slow server cannot hold up the next press.
    if (result.notice !== null && mayTell(result.notice.itemId)) {
      tellRefused(result.notice).catch((error: unknown) => log(`bots: ntfy refusal notice not sent: ${error instanceof Error ? error.message : String(error)}`));
    }
  };

  /** Wait, or return at once on a stop. */
  const pause = (ms: number): Promise<void> =>
    new Promise<void>((resolve) => {
      if (stopRequested) {
        resolve();
        return;
      }
      const timer = setTimeout(done, ms);
      function done(): void {
        clearTimeout(timer);
        wake = null;
        resolve();
      }
      wake = done;
    });

  // A line over the limit is logged once per process, so a server that keeps sending one cannot fill the log.
  let oversizeLogged = false;
  const noteOversize = (): void => {
    if (!oversizeLogged) log('bots: ntfy reply stream sent a line past its limit; skipping it');
    oversizeLogged = true;
  };

  /**
   * Hold one stream open on the reply topic from the cursor, every message
   * after the last one taken, or every message the server still keeps when
   * none was taken yet, so a press made while the stream was down is read on
   * the next one. A stream silent for longer than the idle time is dropped,
   * because a connection a network change left half open never ends on its
   * own. A line longer than any ntfy message is skipped up to its end and
   * the stream reads on, so it can never stall the reader.
   *
   * @returns How long the stream stayed open, or null when the server did not open it.
   */
  const streamOnce = async (server: string, token: string, reply: { topic: string; key: string }): Promise<number | null> => {
    const controller = new AbortController();
    streamAbort = controller;
    let idle: ReturnType<typeof setTimeout> | null = null;
    const arm = (): void => {
      if (idle !== null) clearTimeout(idle);
      idle = setTimeout(() => controller.abort(), idleMs);
    };
    loadLinkedActor(reply.topic);
    const refresh = setInterval(() => loadLinkedActor(reply.topic), NTFY_LINK_REFRESH_MS);
    refresh.unref?.();
    try {
      if (cursor === null || cursor.topic !== reply.topic) {
        const stored = readReplyCursor(options.stateRoot, options.identity, reply.topic);
        cursor = stored === null ? null : { topic: reply.topic, id: stored };
      }
      const since = cursor?.id ?? 'all';
      arm();
      let response: NtfyResponseLike;
      try {
        response = await fetchImpl(`${server}/${reply.topic}/json?since=${since}`, {
          method: 'GET',
          headers: { authorization: `Bearer ${token}` },
          signal: controller.signal,
          redirect: 'manual',
        });
      } catch (error: unknown) {
        if (!stopRequested) {
          health.failed();
          log(redactToken(`bots: ntfy reply stream failed at ${server}: ${error instanceof Error ? error.message : String(error)}`, token));
        }
        return null;
      }
      if (response.status !== 200 || response.body === undefined || response.body === null) {
        health.failed();
        log(`bots: ntfy reply stream answered HTTP ${response.status} at ${server}`);
        return null;
      }
      health.ok();
      const openedAt = Date.now();
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffered = '';
      let skipping = false;
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          arm();
          buffered += decoder.decode(value, { stream: true });
          for (let cut = buffered.indexOf('\n'); cut >= 0; cut = buffered.indexOf('\n')) {
            const line = buffered.slice(0, cut);
            buffered = buffered.slice(cut + 1);
            if (skipping) {
              skipping = false;
              continue;
            }
            if (line.length > STREAM_LINE_MAX) {
              noteOversize();
              continue;
            }
            takeLine(line, reply);
          }
          if (buffered.length > STREAM_LINE_MAX) {
            noteOversize();
            skipping = true;
            buffered = '';
          }
        }
      } catch (error: unknown) {
        if (!stopRequested) {
          health.failed();
          log(redactToken(`bots: ntfy reply stream dropped at ${server}: ${error instanceof Error ? error.message : String(error)}`, token));
        }
      }
      return Date.now() - openedAt;
    } finally {
      if (idle !== null) clearTimeout(idle);
      clearInterval(refresh);
      streamAbort = null;
      controller.abort();
    }
  };

  /**
   * Read the reply topic until stop. A reply path that is not set leaves the
   * listener draining only, and is looked for again once a minute so a link
   * made while it runs is picked up. The reply topic must refuse an anonymous
   * read before it is streamed, because presses on a readable topic would be
   * shown to anyone. A stream that fails or drops is opened again after a
   * wait that doubles up to a minute, and the wait starts over only after a
   * stream stayed open for NTFY_STREAM_HEALTHY_MS.
   */
  const readReplies = async (): Promise<void> => {
    let delay = NTFY_RECONNECT_MIN_MS;
    let offReason: string | null = null;
    let checkedTopic: string | null = null;
    while (!stopRequested) {
      const read = settings();
      const reply = read.ok ? replySettings() : null;
      if (!read.ok || reply === null || !reply.ok) {
        const why = !read.ok ? read.reason : reply !== null && !reply.ok ? reply.reason : 'ntfy-reply-unset';
        if (offReason !== why) log(`bots: ntfy answers off: ${why}`);
        offReason = why;
        await pause(NTFY_RECONNECT_MAX_MS);
        continue;
      }
      offReason = null;
      if (checkedTopic !== reply.topic) {
        const anonymous = await call(`${read.server}/${reply.topic}/json?poll=1`, { method: 'GET', headers: {} });
        if (anonymous.kind === 'response' && refusedAnonymous(anonymous.status)) {
          checkedTopic = reply.topic;
        } else {
          const detail = anonymous.kind === 'transport'
            ? redactToken(anonymous.message, read.token)
            : anonymous.status >= 200 && anonymous.status < 300
              ? 'anyone can read the reply topic; allow everyone write-only on it'
              : `HTTP ${anonymous.status} to an anonymous read`;
          health.failed();
          log(`bots: ntfy reply topic not read: ${detail}`);
          await pause(delay);
          delay = Math.min(delay * 2, NTFY_RECONNECT_MAX_MS);
          continue;
        }
      }
      const lasted = await streamOnce(read.server, read.token, reply);
      if (lasted !== null && lasted >= NTFY_STREAM_HEALTHY_MS) delay = NTFY_RECONNECT_MIN_MS;
      if (stopRequested) break;
      await pause(delay);
      delay = Math.min(delay * 2, NTFY_RECONNECT_MAX_MS);
    }
  };

  // ─── the listener ───

  // A running listener holds its lease and drains its queue on the tick, and reads the reply topic when it has a checkout to answer in.
  const start = async (_sink: ChannelSink): Promise<void> => {
    if (stopRequested) return;
    running = true;
    startedAt = now().toISOString();
    // A listener that holds the lease and drains its queue is up even before a reply topic is linked.
    health.ok();
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    const reading = options.checkoutRoot === undefined ? Promise.resolve() : readReplies();
    await held;
    await reading;
    running = false;
  };

  const stop = async (): Promise<void> => {
    stopRequested = true;
    running = false;
    streamAbort?.abort();
    wake?.();
    const held = release;
    release = null;
    held?.();
  };

  return {
    descriptor: (): ChannelDescriptor => CHANNEL_DESCRIPTORS.ntfy,
    declaredCapabilities: (): ChannelCapabilities => CAPABILITY_MATRIX.ntfy,
    status: (): ChannelStatus => ({ running, startedAt }),
    start,
    stop,
    send,
    probe,
  };
}
