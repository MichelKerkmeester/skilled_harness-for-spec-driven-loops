// ───────────────────────────────────────────────────────────────────
// MODULE: SMS Channel Transport
// ───────────────────────────────────────────────────────────────────
//
// `bots channel listen sms` runs this transport. Twilio carries the texts:
// a send posts to its REST API and an inbound text arrives on a webhook the
// listener serves on loopback only, so the VM's ingress is the public side and
// this module never opens a port a network can reach.
//
// A phone number is a handle anyone can spoof or inherit, so SMS sits at the
// weakest trust tier: a linked number may answer a prompt it was sent and
// nothing more. It never starts a run and never talks to a bot, before or
// after a link. The signature proves Twilio sent the request; the link, the
// roster and the per-item lock still decide whether the answer counts.
//
// Only a text that is one bare choice number answers. Carriers act on words such as STOP,
// START and HELP themselves, so an answer vocabulary of words could opt the
// operator out by accident, and a word never reaches the answer path here.
//
// A reply costs a fee and goes to whatever number the request names, so the
// listener texts back only a linked number, plus the one link confirmation a
// number earns by sending the code the host printed. A wrong code, a stray
// word or a stranger's text gets no reply, so a forged request cannot make the
// host text a number of its choosing.
//
// The auth token signs every request and authorises every send. It is read
// from the vault inside each call that needs it and travels in the
// Authorization header only, never in a URL, an error or a log line. No line
// this module logs carries a message body.

import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';

import { answerItem } from './answer.js';
import { answerFromChat, notApproverReply } from './channel-approval.js';
import { CHANNEL_OFFLINE, errorCodeOf, isPreConnectCode, SEND_TIMEOUT_MS } from './channel-errors.js';
import { mayStartFromChat, pairChat, resolveLink } from './channel-link.js';
import { enqueueChannel, listQueueEntries, replyKey } from './channel-queue.js';
import { CAPABILITY_MATRIX, CHANNEL_DESCRIPTORS, checkDeclared, createChatPacer, createListenerHealthWriter, cursorParts, landedUnrecorded, readSeenRecord, redactToken, REPLIES, verbRefusedReply, writeSeenRecord } from './channel.js';
import { SMS_LISTEN_PORT } from './plist-render.js';
import { resolveSecret } from './secrets.js';
import { channelFolder, ensureChannelState, writeStateFile } from './state-root.js';

import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import type { SendErrorWithWait } from './channel-queue.js';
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

/** The host the listener binds. Loopback only, because the VM's ingress is the public side. */
export const SMS_LISTEN_HOST = '127.0.0.1';

// The port is named beside the other listener ports, so the installer can reserve it without loading this transport.
export { SMS_LISTEN_PORT };

/** The most bytes one webhook body may carry, counted as they arrive because a declared length is not trusted. A Twilio form body is a few kilobytes. */
export const SMS_MAX_BODY_BYTES = 64 * 1024;

/** The header Twilio signs each request into. */
export const SMS_SIGNATURE_HEADER = 'X-Twilio-Signature';

/** The REST base every send is posted under. */
export const TWILIO_API_BASE = 'https://api.twilio.com';

/** The most code points one message may carry. Twilio joins the segments of a longer text up to this length. */
export const SMS_CHUNK_CHARS = 1600;

/** The suffix of the account SID, the account the REST path and the Basic credential name. */
export const SMS_ACCOUNT_SID_SUFFIX = '-account-sid';

/** The suffix of the Twilio number every text is sent from. */
export const SMS_FROM_SUFFIX = '-from';

/** The suffix of the public webhook URL, the exact address Twilio signs. */
export const SMS_WEBHOOK_URL_SUFFIX = '-webhook-url';

/** The Twilio error code for too many requests, read from the body because a throttle can ride another status. */
export const TWILIO_RATE_LIMIT_CODE = 20429;

/** The Twilio error code for a recipient who texted STOP. The carrier holds the opt-out, so a resend only fails again. */
export const TWILIO_OPTED_OUT_CODE = 21610;

/** The send error kind for a number no link names. Nothing was sent, and nothing will be until the phone links itself. */
export const SMS_NOT_LINKED = 'sms-not-linked';

/** The empty TwiML document every taken request is answered with, so Twilio itself texts nothing back. */
export const EMPTY_TWIML = '<?xml version="1.0" encoding="UTF-8"?><Response></Response>';

/** The most refusal replies one phone gets in SMS_REPLY_WINDOW_MS. A sender spoofing the linked phone cannot turn its texts into paid texts beyond this. */
export const SMS_REFUSAL_REPLIES_MAX = 3;

/** The answer outcomes that refuse the sender and leave the prompt open, so they would repeat on every text and count against the cap. */
const SENDER_REFUSALS: ReadonlySet<string> = new Set(['answer-not-approver', 'channel-roster-missing']);

/** The window SMS_REFUSAL_REPLIES_MAX counts over. */
export const SMS_REPLY_WINDOW_MS = 60 * 60 * 1000;

/** The highest choice a text can name. A longer run of digits, a link code among them, is no choice. */
const MAX_CHOICE_DIGITS = 3;

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/** What one HTTP call returned, the part of a fetch Response this transport reads. */
export interface SmsResponseLike {
  status: number;
  headers: { get(name: string): string | null };
  text(): Promise<string>;
}

/** The one fetch call shape this transport makes. */
export type SmsFetchLike = (
  url: string,
  init: { method: 'POST'; headers: Record<string, string>; body: string; signal?: AbortSignal; redirect: 'manual' },
) => Promise<SmsResponseLike>;

/** What a start probe found, so setup and the listen verb print one line and pick one exit. */
export type SmsProbeResult =
  | { ok: true; name: string }
  | { ok: false; kind: 'secret'; reason: string; detail?: string }
  | { ok: false; kind: 'failed'; detail: string };

/** Everything the transport reads from its caller, so it holds no path, no clock and no network of its own. */
export interface SmsTransportOptions {
  stateRoot: string;
  identity: string;
  checkoutRoot: string;
  /** The vault name of the auth token, and the base of the three derived names. */
  secretName: string;
  env?: NodeJS.ProcessEnv;
  resolveEnv?: NodeJS.ProcessEnv;
  /** The Skilled tree the answer path reads, the one this runtime ships in when absent. */
  skilledTree?: string;
  secretOptions?: SecretStoreOptions;
  /** The fetch every send uses. It defaults to the global fetch. */
  fetch?: SmsFetchLike;
  now?: () => Date;
  /** The wait the pacer sleeps through, so a test never sleeps for real. */
  sleep?: (ms: number) => Promise<void>;
  log?: (line: string) => void;
  /** Defaults to SMS_LISTEN_PORT. A test passes 0, so it binds an ephemeral port and never the fixed one. */
  listenPort?: number;
  /** Defaults to TWILIO_API_BASE with trailing slashes trimmed. A test points it at a local fake. */
  apiBase?: string;
  /** How long one send waits for the provider. Defaults to SEND_TIMEOUT_MS. */
  sendTimeoutMs?: number;
}

/** The SMS adapter, with the probe and the bound address a caller reads while it listens. */
export interface SmsTransport extends ChannelAdapter {
  /** Resolve the four stored values in order and check the webhook URL. It makes no network call and binds nothing. */
  probe(): Promise<SmsProbeResult>;
  /** The bound host and port while listening, else null. */
  address(): { host: string; port: number } | null;
}

/** The channel name every record this transport writes carries. */
const CHANNEL: ConfiguredChannel = 'sms';

/** One inbound text, read from the signed form. */
interface InboundText {
  messageId: string;
  /** The sending number, both the chat id and the sender id, because a text has no other. */
  from: string;
  body: string;
}

/** What one body read produced, and whether it passed the size bound. */
interface BodyRead {
  over: boolean;
  body: Buffer;
}

/** What one REST send call produced, before it is turned into a send error. */
type PostResult =
  | { kind: 'ok'; id: string }
  | { kind: 'transport'; message: string; code: string | null }
  | { kind: 'unreadable'; status: number; retryAfterMs: number | null }
  | { kind: 'refused'; status: number; retryAfterMs: number | null; detail: string | null; code: number | null };

/** What one REST send call produced when it did not succeed. */
type PostFailure = Exclude<PostResult, { kind: 'ok' }>;

// ───────────────────────────────────────────────────────────────────
// 3. THE SIGNATURE AND THE FORM
// ───────────────────────────────────────────────────────────────────

/** Read one JSON value as an object, or null when it is not one. */
function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

/**
 * Decode one form body into its name and value pairs, in the order sent.
 *
 * The decode is strict: a broken percent escape or bytes that are not UTF-8
 * make the whole body malformed, because a lenient decode would sign one
 * string and act on another.
 *
 * @param body - The raw bytes of an `application/x-www-form-urlencoded` body.
 * @returns The pairs, or null when the body does not decode.
 */
export function parseTwilioForm(body: Buffer): Array<[string, string]> | null {
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(body);
  } catch {
    return null;
  }
  if (text === '') return [];
  const pairs: Array<[string, string]> = [];
  for (const part of text.split('&')) {
    if (part === '') continue;
    const at = part.indexOf('=');
    const rawName = at < 0 ? part : part.slice(0, at);
    const rawValue = at < 0 ? '' : part.slice(at + 1);
    try {
      pairs.push([decodeURIComponent(rawName.replace(/\+/g, ' ')), decodeURIComponent(rawValue.replace(/\+/g, ' '))]);
    } catch {
      return null;
    }
  }
  return pairs;
}

/**
 * The signature Twilio sends for one request: HMAC-SHA1 under the auth token
 * over the full URL Twilio called, followed by every form parameter's name
 * and value with no separator, the names sorted and a repeated name's values
 * sorted too, encoded as base64.
 *
 * @param authToken - The account's auth token.
 * @param url - The exact public URL Twilio was configured to call, query string included.
 * @param params - The decoded form parameters.
 */
export function twilioSignature(authToken: string, url: string, params: ReadonlyArray<readonly [string, string]>): string {
  const sorted = [...params].sort(([leftName, leftValue], [rightName, rightValue]) => {
    if (leftName !== rightName) return leftName < rightName ? -1 : 1;
    return leftValue < rightValue ? -1 : leftValue > rightValue ? 1 : 0;
  });
  const data = url + sorted.map(([name, value]) => `${name}${value}`).join('');
  return createHmac('sha1', authToken).update(data, 'utf8').digest('base64');
}

/**
 * Whether one signature header signs this URL and these parameters.
 *
 * Both sides are decoded to bytes and compared only after their lengths match,
 * because the constant-time compare throws on a length difference and a throw
 * would tell a caller which of the failures it caused.
 */
export function twilioSignatureOk(
  header: string | string[] | undefined,
  authToken: string,
  url: string,
  params: ReadonlyArray<readonly [string, string]>,
): boolean {
  if (typeof header !== 'string' || !/^[A-Za-z0-9+/]{27}=$/.test(header.trim())) return false;
  const given = Buffer.from(header.trim(), 'base64');
  const expected = Buffer.from(twilioSignature(authToken, url, params), 'base64');
  if (given.length !== 20 || expected.length !== 20) return false;
  return timingSafeEqual(given, expected);
}

/**
 * The choice one text names: a number from 1 to 999 that is the whole text,
 * with nothing but whitespace around it.
 *
 * A word never counts, so STOP, START, HELP, YES and every other keyword a
 * carrier or a person might send is no answer. A number with anything beside
 * it counts neither, because `1st let me check`, `1.5` or `1, wait no` would
 * otherwise approve a yes or no prompt the person meant to put off.
 *
 * @param body - The text as Twilio delivered it.
 * @returns The choice number, or null when the text is not one bare number.
 */
export function smsChoiceNumber(body: string): number | null {
  const match = new RegExp(`^\\s*([1-9][0-9]{0,${MAX_CHOICE_DIGITS - 1}})\\s*$`).exec(body);
  return match === null ? null : Number(match[1]);
}

/**
 * The addresses a signature may be made over: the stored one and, for an https
 * address with no port, the same address with the default port written out,
 * and the other way round. Twilio does not always sign the form it was given,
 * and its own libraries accept either. Both name the operator's own host, so
 * the check is as strong as before.
 *
 * @param stored - The public address the vault holds.
 */
export function signedUrlForms(stored: string): string[] {
  const match = /^(https:\/\/[^/?#:@]+)(:443)?([/?#].*)?$/i.exec(stored);
  if (match === null) return [stored];
  const rest = match[3] ?? '';
  const forms = [stored, `${match[1]}${rest}`, `${match[1]}:443${rest}`];
  return forms.filter((form, index) => forms.indexOf(form) === index);
}

/**
 * Read one request body as bytes, counting them as they arrive.
 *
 * Once the count passes the bound the kept chunks are dropped and the rest is
 * still read, so the socket drains and the caller gets an answer instead of a
 * reset.
 */
function readBody(request: IncomingMessage): Promise<BodyRead> {
  return new Promise<BodyRead>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let bytes = 0;
    let over = false;
    request.on('data', (chunk: Buffer) => {
      bytes += chunk.length;
      if (bytes > SMS_MAX_BODY_BYTES) {
        over = true;
        chunks.length = 0;
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => resolve({ over, body: Buffer.concat(chunks) }));
    request.on('error', reject);
  });
}

/** The one value a form names, or null when it names none or names it twice. */
function formValue(params: ReadonlyArray<readonly [string, string]>, name: string): string | null {
  const found = params.filter(([key]) => key === name);
  return found.length === 1 ? found[0][1] : null;
}

// ───────────────────────────────────────────────────────────────────
// 4. THE TRANSPORT
// ───────────────────────────────────────────────────────────────────

/**
 * Build the SMS transport.
 *
 * Every effect is injected, so a test drives the whole webhook, the whole
 * inbound path and the whole send against a local fake with no network and no
 * clock. The transport holds only what a running listener owns: the sink, the
 * server and whether it is running.
 */
export function createSmsTransport(options: SmsTransportOptions): SmsTransport {
  const listenPort = options.listenPort ?? SMS_LISTEN_PORT;
  const apiBase = (options.apiBase ?? TWILIO_API_BASE).replace(/\/+$/, '');
  const fetchImpl = options.fetch ?? (globalThis.fetch as unknown as SmsFetchLike);
  const now = options.now ?? (() => new Date());
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const log = options.log ?? ((line: string) => { process.stderr.write(`${line}\n`); });
  const secretOptions = options.secretOptions ?? {};
  const sendTimeoutMs = options.sendTimeoutMs ?? SEND_TIMEOUT_MS;
  // One pacer per transport, so the parts of one text and the next text to the same number share one spacing.
  const pacer = createChatPacer(CHANNEL_DESCRIPTORS.sms, { sleep, now });
  const health = createListenerHealthWriter({ stateRoot: options.stateRoot, identity: options.identity, channel: CHANNEL, log, now });

  let running = false;
  let startedAt: string | null = null;
  // A request before start has nowhere to deliver, so the field starts as a sink that drops and start replaces it.
  let sink: ChannelSink = { push: () => {} };
  let server: Server | null = null;
  let stopped = false;
  let resolveStop: () => void = () => {};
  // The promise is made once, so a stop before start and a stop during the bind both end the same start.
  const stoppedPromise = new Promise<void>((resolve) => {
    resolveStop = resolve;
  });

  const secret = (suffix: string): ReturnType<typeof resolveSecret> =>
    resolveSecret(options.stateRoot, options.identity, `${options.secretName}${suffix}`, secretOptions);

  // ─── the probe ───

  const probe = async (): Promise<SmsProbeResult> => {
    for (const suffix of ['', SMS_ACCOUNT_SID_SUFFIX, SMS_FROM_SUFFIX, SMS_WEBHOOK_URL_SUFFIX]) {
      const read = secret(suffix);
      if (!read.ok) {
        return read.detail === undefined
          ? { ok: false, kind: 'secret', reason: read.reason }
          : { ok: false, kind: 'secret', reason: read.reason, detail: read.detail };
      }
      if (suffix === SMS_WEBHOOK_URL_SUFFIX) {
        let url: URL | null = null;
        try {
          url = new URL(read.value.trim());
        } catch {
          url = null;
        }
        // Twilio signs the address it calls, so the stored one must be the public https address the ingress answers on.
        if (url === null || url.protocol !== 'https:') {
          return { ok: false, kind: 'failed', detail: `the stored webhook URL in ${options.secretName}${SMS_WEBHOOK_URL_SUFFIX} must be the public https address Twilio calls` };
        }
      }
    }
    // The number is a phone number, so the ready line names the provider and never the number.
    return { ok: true, name: 'twilio' };
  };

  // ─── the inbound path ───

  /** Write the seen record of one text, so a redelivery is recognised before Twilio is answered. */
  const markSeen = (messageId: string): void => {
    writeSeenRecord(options.stateRoot, options.identity, { channel: CHANNEL, messageId, requestId: null }, now());
  };

  /**
   * Queue one reply to one inbound text.
   *
   * A reply that cannot be queued is logged and never thrown, because the seen
   * record is already written and a throw would only make Twilio post again.
   */
  const queueReply = (text: string | null, inbound: InboundText): void => {
    if (text === null) return;
    const queued = enqueueChannel({
      stateRoot: options.stateRoot,
      identity: options.identity,
      key: replyKey(CHANNEL, inbound.from, inbound.messageId),
      channel: CHANNEL,
      conversationId: inbound.from,
      text,
      now: now(),
    });
    if (!queued.ok) log(`bots: ${CHANNEL} reply not queued: ${queued.reason}`);
  };

  /**
   * Claim one refusal reply to one phone, so a phone is told at most
   * SMS_REFUSAL_REPLIES_MAX times an hour and silent after. A reply counts when
   * no answer attempt produced it (the start refusal, the out-of-range hint and
   * the two-prompts-open reply) or when it refuses the sender (not an approver,
   * no roster), since neither settles the item. Every reply costs a
   * fee and a spoofed sender could otherwise make the host text the operator
   * once per message it sends. The phone is hashed, so no number reaches a path.
   *
   * @returns True when this reply may be queued.
   */
  const claimRefusalReply = (phone: string): boolean => {
    ensureChannelState(options.stateRoot, options.identity);
    const file = join(channelFolder(options.stateRoot, options.identity), 'sms-replies', `${createHash('sha256').update(phone).digest('hex')}.json`);
    const at = now().getTime();
    let windowStart = at;
    let count = 0;
    try {
      const held = JSON.parse(readFileSync(file, 'utf8')) as { windowStartedAt?: unknown; count?: unknown };
      const started = typeof held.windowStartedAt === 'string' ? Date.parse(held.windowStartedAt) : Number.NaN;
      if (Number.isFinite(started) && at - started < SMS_REPLY_WINDOW_MS && typeof held.count === 'number') {
        windowStart = started;
        count = held.count;
      }
    } catch {
      // No record, or one that does not read, starts a new window.
    }
    if (count >= SMS_REFUSAL_REPLIES_MAX) return false;
    writeStateFile(file, { schemaVersion: 1, windowStartedAt: new Date(windowStart).toISOString(), count: count + 1 });
    return true;
  };

  /**
   * Take one inbound text.
   *
   * Every call it makes is synchronous, so Twilio is answered only after it
   * returns and a throw leaves the text unanswered for a later retry. The
   * steps run in this order and no other.
   */
  const takeText = (inbound: InboundText): void => {
    // S1. A redelivery is dropped here, and the caller still answers it, so Twilio stops resending.
    if (readSeenRecord(options.stateRoot, options.identity, CHANNEL, inbound.messageId) !== null) return;

    // S2. An empty text says nothing, so it is remembered and dropped with no reply.
    if (inbound.body.trim() === '') {
      markSeen(inbound.messageId);
      return;
    }

    // S3. The link decides whether this number may speak for an actor at all.
    const link = resolveLink(options.stateRoot, options.identity, CHANNEL, inbound.from, inbound.from);
    if (!link.ok) {
      // A damaged links file must not drop a text, so the request stays unanswered.
      if (link.reason !== 'channel-unlinked') throw new Error(`${link.reason}: ${link.detail ?? ''}`);
      const pair = pairChat({
        stateRoot: options.stateRoot,
        identity: options.identity,
        channel: CHANNEL,
        chatId: inbound.from,
        senderId: inbound.from,
        text: inbound.body,
        now: now(),
      });
      if (!pair.ok) throw new Error(`${pair.reason}: ${pair.detail ?? ''}`);
      markSeen(inbound.messageId);
      // Only the number that sent the host's own code is told anything, so a forged sender cannot make the host text a stranger.
      if (pair.value.kind === 'linked') queueReply(REPLIES.M10({ actor: pair.value.link.actor }), inbound);
      return;
    }

    const actor = link.value.actor;
    const choice = smsChoiceNumber(inbound.body);
    let replyText: string | null = null;
    // A reply that follows a real answer attempt is never capped: it confirms the answer, or it is the one line that says the
    // answer was not recorded or must be sent again, and a sender who can reach the answer call answers the prompt anyway.
    // A refusal of the sender itself is the exception: it changes nothing, so it would repeat on every text.
    let answerAttempted = false;
    let senderRefused = false;

    if (choice === null) {
      // A text addressed to a bot asks to start a run, which this channel's tier never grants, so the number is told why.
      // Every other word, a carrier keyword included, is no answer and gets no reply, because the carrier answers its own keywords.
      if (inbound.body.trimStart().startsWith('@')) {
        const start = mayStartFromChat(options.stateRoot, options.identity, actor, CHANNEL_DESCRIPTORS[CHANNEL], 'start');
        if (start === 'roster-missing') replyText = REPLIES.M17();
        else if (start === 'not-approver') replyText = notApproverReply(options.stateRoot, options.identity, actor, REPLIES.M24({ actor }), now());
        else replyText = verbRefusedReply({ channel: CHANNEL, verb: 'start' });
      }
    } else {
      // S4. Only the choice number reaches the answer path, so the rest of the text never becomes the answer.
      const outcome = answerFromChat({
        stateRoot: options.stateRoot,
        identity: options.identity,
        channel: CHANNEL,
        conversation: { id: inbound.from, isGroup: false },
        actor,
        actionId: null,
        text: String(choice),
        delivered: (itemId) =>
          listQueueEntries(options.stateRoot, options.identity).some(
            (entry) =>
              entry.itemId === itemId &&
              entry.channel === CHANNEL &&
              entry.conversationId === inbound.from &&
              entry.state === 'delivered',
          ),
        answer: ({ itemId, text }) => {
          answerAttempted = true;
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
      // A number with no prompt open answers nothing, and the chat path it would take is one this channel lacks, so it gets no reply.
      if (outcome.value.kind === 'reply') {
        replyText = outcome.value.text;
        senderRefused = outcome.value.reason !== null && SENDER_REFUSALS.has(outcome.value.reason);
      }
    }

    // S5. The seen record is written before Twilio is told the text was taken.
    markSeen(inbound.messageId);
    if (replyText !== null && ((answerAttempted && !senderRefused) || claimRefusalReply(inbound.from))) queueReply(replyText, inbound);

    const event: ChannelInbound = {
      channel: CHANNEL,
      messageId: inbound.messageId,
      replyToId: null,
      timestampUnixMs: now().getTime(),
      conversation: { id: inbound.from, isGroup: false },
      sender: { id: inbound.from },
      text: inbound.body,
      actionId: null,
      raw: null,
    };
    sink.push(event);
  };

  // ─── the handler ───

  /** Answer one request with one status and an empty body. */
  const answer = (response: ServerResponse, status: number): void => {
    response.writeHead(status);
    response.end();
  };

  /**
   * Serve one request.
   *
   * The order is the whole point. The size bound runs before the token is
   * read, a missing signature is refused before the form is decoded, the
   * signature is checked before any field is read, and the 200 follows the
   * seen record.
   */
  const handle = async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    if ((request.method ?? '') !== 'POST') {
      answer(response, 405);
      return;
    }

    const read = await readBody(request);
    if (read.over) {
      log('bots: sms body over 64 KiB refused');
      answer(response, 413);
      return;
    }

    const header = request.headers['x-twilio-signature'];
    if (typeof header !== 'string' || header.trim() === '') {
      log('bots: sms channel-signature');
      answer(response, 403);
      return;
    }

    const contentType = String(request.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
    const params = contentType === 'application/x-www-form-urlencoded' ? parseTwilioForm(read.body) : null;
    if (params === null) {
      log('bots: sms body not a form');
      answer(response, 400);
      return;
    }

    const authToken = secret('');
    const webhookUrl = secret(SMS_WEBHOOK_URL_SUFFIX);
    if (!authToken.ok || !webhookUrl.ok) {
      log(`bots: sms ${!authToken.ok ? authToken.reason : (webhookUrl as { reason: string }).reason}`);
      answer(response, 500);
      return;
    }

    // No field of the form is read before this check passed.
    const signedOk = signedUrlForms(webhookUrl.value.trim()).some((url) => twilioSignatureOk(header, authToken.value, url, params));
    if (!signedOk) {
      log('bots: sms channel-signature');
      answer(response, 403);
      return;
    }

    const messageId = formValue(params, 'MessageSid') ?? formValue(params, 'SmsSid');
    const from = formValue(params, 'From');
    const body = formValue(params, 'Body') ?? '';
    // A signed request that is not one inbound text, a status report for instance, is taken and ignored.
    if (messageId !== null && messageId !== '' && from !== null && from !== '') takeText({ messageId, from, body });

    response.writeHead(200, { 'content-type': 'text/xml' });
    response.end(EMPTY_TWIML);
  };

  /**
   * The server's request listener.
   *
   * A throw answers 500 and is logged, so a text that could not be taken is
   * posted again rather than silently lost.
   */
  const handler = (request: IncomingMessage, response: ServerResponse): void => {
    handle(request, response).catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      log(`bots: sms text not taken: ${message}`);
      if (!response.headersSent) response.writeHead(500);
      response.end();
    });
  };

  // ─── the listener ───

  const start = async (next: ChannelSink): Promise<void> => {
    // A stop before start leaves nothing to run, so start returns at once.
    if (stopped) return;

    running = true;
    startedAt = now().toISOString();
    sink = next;

    const created = createServer(handler);
    server = created;

    try {
      await new Promise<void>((resolve, reject) => {
        function onListening(): void {
          created.removeListener('error', onError);
          resolve();
        }
        function onError(error: Error): void {
          created.removeListener('listening', onListening);
          reject(error);
        }
        created.once('error', onError);
        created.once('listening', onListening);
        created.listen(listenPort, SMS_LISTEN_HOST);
      });
    } catch (error: unknown) {
      health.failed();
      running = false;
      server = null;
      throw error;
    }

    const bound = created.address();
    const port = typeof bound === 'object' && bound !== null ? bound.port : listenPort;
    log(`bots: sms listening on ${SMS_LISTEN_HOST}:${port}`);
    // A webhook listener has no poll to fail: an open port is its one success, so status reads it up rather than without a health file.
    health.ok();

    // A stop during the bind already resolved this, so the wait ends as soon as the port is open.
    await stoppedPromise;

    created.closeAllConnections();
    await new Promise<void>((resolve) => {
      created.close(() => resolve());
    });
    server = null;
    running = false;
  };

  const stop = async (): Promise<void> => {
    stopped = true;
    resolveStop();
  };

  // ─── the send ───

  /** Cut one text into parts of at most SMS_CHUNK_CHARS code points, so a part never ends inside a code point. */
  const chunkText = (text: string): string[] => {
    const points = [...text];
    if (points.length === 0) return [''];
    const parts: string[] = [];
    for (let at = 0; at < points.length; at += SMS_CHUNK_CHARS) parts.push(points.slice(at, at + SMS_CHUNK_CHARS).join(''));
    return parts;
  };

  /** One send error with the five fields the queue stores, its message cleared of the token. */
  const sendError = (kind: string, message: string, retryable: boolean, sentBeforeError: boolean, token: string | null): SendErrorWithWait => ({
    kind,
    message: redactToken(message, token),
    unsupported: false,
    retryable,
    sentBeforeError,
  });

  /**
   * Post one part to the Messages endpoint.
   *
   * The body is read as text and then parsed, so a body that cannot be read is
   * told apart from one that reads and refuses. No redirect is followed,
   * because a redirected post would carry the credential to an address the
   * operator never stored.
   */
  const postPart = async (credential: string, accountSid: string, from: string, to: string, part: string): Promise<PostResult> => {
    let response: SmsResponseLike;
    try {
      response = await fetchImpl(`${apiBase}/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`, {
        method: 'POST',
        headers: { authorization: `Basic ${credential}`, 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ To: to, From: from, Body: part }).toString(),
        signal: AbortSignal.timeout(sendTimeoutMs),
        redirect: 'manual',
      });
    } catch (error: unknown) {
      return { kind: 'transport', message: error instanceof Error ? error.message : String(error), code: errorCodeOf(error) };
    }

    const header = response.headers.get('retry-after');
    const seconds = header === null ? Number.NaN : Number(header);
    const retryAfterMs = Number.isFinite(seconds) && seconds >= 0 ? seconds * 1000 : null;

    let parsed: Record<string, unknown> | null;
    try {
      parsed = asRecord(JSON.parse(await response.text()));
    } catch {
      return { kind: 'unreadable', status: response.status, retryAfterMs };
    }

    if (response.status >= 200 && response.status < 300) {
      const sid = parsed?.sid;
      if (typeof sid === 'string' && sid.trim() !== '') return { kind: 'ok', id: sid.trim() };
      return { kind: 'unreadable', status: response.status, retryAfterMs };
    }

    const rawCode = parsed?.code;
    const code = typeof rawCode === 'number' && Number.isInteger(rawCode) ? rawCode : typeof rawCode === 'string' && /^\d+$/.test(rawCode) ? Number(rawCode) : null;
    const parts = [parsed?.code, parsed?.message].filter((part) => typeof part === 'string' || typeof part === 'number').map((part) => String(part));
    return { kind: 'refused', status: response.status, retryAfterMs, detail: parts.length > 0 ? parts.join(' ') : null, code };
  };

  /**
   * The error one failed part reports.
   *
   * A pre-connect failure before any part landed sent nothing, so the queue
   * keeps the entry. Any other transport error, a timeout, a server error and
   * an unreadable success may follow a text Twilio already took, so each is
   * uncertain. A throttle is the one refusal worth retrying, and a recipient
   * who opted out is named, because only a START from that phone undoes it.
   */
  const postError = (result: PostFailure, token: string, landed: boolean): SendErrorWithWait => {
    if (result.kind === 'transport') {
      if (!landed && isPreConnectCode(result.code)) {
        return sendError(CHANNEL_OFFLINE, `SMS send could not reach Twilio: ${result.message} (${result.code})`, false, false, token);
      }
      return sendError('transport-error', `SMS send failed: ${result.message}`, false, true, token);
    }

    const rejected = `SMS send rejected with HTTP ${result.status}`;
    if (result.status === 429 || (result.kind === 'refused' && result.code === TWILIO_RATE_LIMIT_CODE)) {
      const error = sendError('rate-limited', rejected, true, landed, token);
      if (result.retryAfterMs !== null) error.retryAfterMs = result.retryAfterMs;
      return error;
    }
    // A timeout and a server error may have landed, so neither is ever repeated.
    if (result.status === 408 || result.status >= 500) return sendError('server-error', rejected, false, true, token);
    if (result.kind === 'unreadable') {
      if (result.status >= 200 && result.status < 300) return sendError('unreadable-response', rejected, false, true, token);
      return sendError('rejected', rejected, false, landed, token);
    }
    const message = result.detail === null ? rejected : `${rejected}: ${result.detail}`;
    if (result.code === TWILIO_OPTED_OUT_CODE) return sendError('sms-opted-out', message, false, landed, token);
    return sendError('rejected', message, false, landed, token);
  };

  const send = async (intent: ChannelOutboundIntent, cursor?: SendCursor): Promise<ChannelSendResult> => {
    const refused = checkDeclared(CHANNEL, CAPABILITY_MATRIX.sms, intent);
    if (refused !== null) return refused;

    // Every text costs a fee and a number can be anyone's, so only a phone that linked itself with the host's code is ever texted.
    const link = resolveLink(options.stateRoot, options.identity, CHANNEL, intent.conversationId, intent.conversationId);
    if (!link.ok) {
      const kind = link.reason === 'channel-unlinked' ? SMS_NOT_LINKED : link.reason;
      return { ok: false, error: sendError(kind, `SMS sends only to a linked phone: ${link.reason}`, false, false, null) };
    }

    const reads = [secret(''), secret(SMS_ACCOUNT_SID_SUFFIX), secret(SMS_FROM_SUFFIX)];
    for (const read of reads) {
      if (!read.ok) {
        const message = read.detail === undefined ? read.reason : `${read.reason}: ${read.detail}`;
        return { ok: false, error: sendError(read.reason, message, false, false, null) };
      }
    }
    const [token, accountSid, from] = reads.map((read) => (read.ok ? read.value.trim() : ''));
    const credential = Buffer.from(`${accountSid}:${token}`, 'utf8').toString('base64');

    const platformMessageIds: string[] = [];
    // A resumed send posts the parts the first send cut.
    const { parts, fromPart } = cursorParts(() => chunkText(intent.text), cursor);

    for (let index = fromPart; index < parts.length; index += 1) {
      // The wait comes before the call and is keyed by the sending number, because Twilio's long-code limit is the sending number's.
      await pacer.wait(from, false);
      const result = await postPart(credential, accountSid, from, intent.conversationId, parts[index]);
      if (result.kind !== 'ok') {
        const error = postError(result, token, landedUnrecorded(cursor, platformMessageIds.length));
        // The Basic credential is the token in another encoding, so it is cleared from the message too.
        error.message = redactToken(error.message, credential);
        return { ok: false, error };
      }
      platformMessageIds.push(result.id);
      cursor?.landed(index, result.id);
    }

    return { ok: true, receipt: { platformMessageIds, primaryPlatformMessageId: platformMessageIds[0] } };
  };

  return {
    descriptor: (): ChannelDescriptor => CHANNEL_DESCRIPTORS.sms,
    declaredCapabilities: (): ChannelCapabilities => CAPABILITY_MATRIX.sms,
    status: (): ChannelStatus => ({ running, startedAt }),
    start,
    stop,
    send,
    probe,
    address: () => {
      const bound = server?.address() ?? null;
      if (bound === null || typeof bound === 'string') return null;
      return { host: bound.address, port: bound.port };
    },
  };
}
