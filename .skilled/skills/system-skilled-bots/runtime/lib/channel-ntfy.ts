// ───────────────────────────────────────────────────────────────────
// MODULE: ntfy Channel Transport
// ───────────────────────────────────────────────────────────────────
//
// ntfy reaches the operator's phone with no chat-platform account, and its
// server is one the operator can host. It is send-only: a notice goes out and
// nothing comes back, so the transport declares `sendText` alone and every
// other operation is refused before any I/O.
//
// A notice carries a short title and the operator's deep link, and never the
// prompt or the run's text. A topic is a name anyone who learns it can try,
// and a phone push passes through a gateway that can read what it carries,
// so the only text that leaves the host is the first line of the queued
// notice, cut to a title, and the link the operator chose. The probe refuses
// a server whose anonymous default lets anyone read a topic, because on such
// a server a guessed or leaked topic name shows every notice.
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

import { CHANNEL_OFFLINE, errorCodeOf, isPreConnectCode, SEND_TIMEOUT_MS } from './channel-errors.js';
import { CAPABILITY_MATRIX, CHANNEL_DESCRIPTORS, checkDeclared, redactToken } from './channel.js';
import { resolveSecret } from './secrets.js';

import type { SendErrorWithWait } from './channel-queue.js';
import type { SecretStoreOptions } from './secrets.js';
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

/** What one HTTP call returned, the part of a fetch Response this transport reads. */
export interface NtfyResponseLike {
  status: number;
  headers: { get(name: string): string | null };
  text(): Promise<string>;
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
}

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
export function ntfyNoticeTitle(text: string): string {
  const first = (text.split(/\r?\n/, 1)[0] ?? '').replace(/\s+/g, ' ').trim();
  if (first === '') return NTFY_FALLBACK_TITLE;
  const points = [...first];
  return points.length > NTFY_TITLE_MAX ? `${points.slice(0, NTFY_TITLE_MAX - 1).join('')}…` : first;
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

  let running = false;
  let startedAt: string | null = null;
  let release: (() => void) | null = null;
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
    return sendError('rejected', `ntfy publish rejected with HTTP ${result.status} at ${server}`, false, false);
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

    // JSON publishing keeps the title out of a header, so a title in any script reaches the phone as written.
    const notice = { topic: intent.conversationId, title: ntfyNoticeTitle(intent.text), message: link, click: link };
    const result = await call(`${server}/`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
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

  // ─── the listener ───

  // Nothing arrives on this channel, so a running listener only holds its lease and drains its queue on the tick.
  const start = async (_sink: ChannelSink): Promise<void> => {
    if (stopRequested) return;
    running = true;
    startedAt = now().toISOString();
    await new Promise<void>((resolve) => {
      release = resolve;
    });
    running = false;
  };

  const stop = async (): Promise<void> => {
    stopRequested = true;
    running = false;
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
