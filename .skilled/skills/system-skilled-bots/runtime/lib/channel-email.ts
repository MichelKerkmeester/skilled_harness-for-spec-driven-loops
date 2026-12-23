// ───────────────────────────────────────────────────────────────────
// MODULE: Email Channel Transport
// ───────────────────────────────────────────────────────────────────
//
// Email reaches every operator, but its sender is the easiest of any channel
// to forge: a From header proves nothing, and an Authentication-Results header
// "contains no integrity or validation mechanism of its own" (RFC 8601). So a
// mail is trusted only by the verdict the operator's own mail server wrote:
// the topmost Authentication-Results header must carry the authserv-id the
// operator named, and it must hold a `dkim=pass` whose signing domain is the
// From domain. A conforming server deletes any instance carrying its own id
// that arrived with the mail, so the topmost one is the server's. Any other
// instance, above or below, is never read.
//
// Passing that check makes a mail authentic, not an answer. Email sits on the
// mail tier, which may answer a prompt and never start a run or chat. An
// answer must also carry the prompt's reference: 128 bits keyed by a random
// key of its own for one prompt sent to one address, kept on disk only as a digest
// and only ever written out in the mail itself, found by a
// constant-time compare and burnt only once the answer it carried is recorded
// through the roster, the tier and the per-item lock. And only a strict bare
// answer counts: the first non-empty line of the plain-text body must be a
// bare number, or YES or NO, so a quoted prompt, a signature or "1st" never
// answers.
//
// A mail that fails a check gets no reply. A forged or unlinked sender is
// never written to, so the bot can never be used to send mail to an address
// someone else chose, and an automatic reply is never answered, so two robots
// cannot loop. Only an authenticated, linked address is ever told why its
// mail was refused. No log line names an address, a subject, a body or a
// reference.
//
// The mail client is an interface. No mail library is bound until the
// operator approves one, so this build talks to a test fake only, and the
// probe says so on a real host instead of pretending.

import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { answerItem } from './answer.js';
import { actionIdFor, answerFromChat, parseReply } from './channel-approval.js';
import { CHANNEL_OFFLINE, errorCodeOf, isPreConnectCode, SEND_TIMEOUT_MS } from './channel-errors.js';
import { linkKey, mayStartFromChat, pairChat, readLinks, resolveLink } from './channel-link.js';
import { enqueueChannel, replyKey } from './channel-queue.js';
import {
  CAPABILITY_MATRIX,
  CHANNEL_DESCRIPTORS,
  checkDeclared,
  createChatPacer,
  createListenerHealthWriter,
  cursorParts,
  drawnButtonLabels,
  landedUnrecorded,
  offersNoAlone,
  offersYesNo,
  readSeenRecord,
  REPLIES,
  verbRefusedReply,
  withStateLock,
  writeSeenRecord,
} from './channel.js';
import { createListenerBackoff } from './listener-backoff.js';
import { resolveSecret } from './secrets.js';
import { channelFolder, writeStateFile } from './state-root.js';

import type { SendErrorWithWait } from './channel-queue.js';
import type {
  ChannelAdapter,
  ChannelCapabilities,
  ChannelDescriptor,
  ChannelInbound,
  ChannelOutboundIntent,
  ChannelSendResult,
  ChannelSink,
  ChannelStatus,
  SendCursor,
} from './channel.js';
import type { SecretStoreOptions } from './secrets.js';

// ───────────────────────────────────────────────────────────────────
// 1. CONSTANTS
// ───────────────────────────────────────────────────────────────────

const CHANNEL = 'email' as const;

/** The suffix the mailbox address is stored under, derived from the channel's base secret name, which holds the app password. */
export const EMAIL_ADDRESS_SUFFIX = '-address';

/** The suffix the operator's mail server authserv-id is stored under. */
export const EMAIL_AUTHSERV_SUFFIX = '-authserv-id';

/** The suffix the IMAP server, `host` or `host:port`, is stored under. */
export const EMAIL_IMAP_SUFFIX = '-imap';

/** The suffix the SMTP submission server, `host` or `host:port`, is stored under. */
export const EMAIL_SMTP_SUFFIX = '-smtp';

/**
 * The suffix the reference key is stored under: 256 random bits as 64 hex
 * digits, which setup makes and nobody types, used for nothing but prompt
 * references. Rotating it leaves every open prompt's reference unanswerable.
 */
export const EMAIL_REFERENCE_KEY_SUFFIX = '-reference-key';

/** A stored reference key: 32 bytes as hex. */
const REFERENCE_KEY_PATTERN = /^[0-9a-fA-F]{64}$/;

/** The ports a server value that names none takes: IMAP over TLS and SMTP submission over TLS. */
export const EMAIL_IMAP_DEFAULT_PORT = 993;
export const EMAIL_SMTP_DEFAULT_PORT = 465;

/**
 * How long one IDLE runs before it is ended and issued again. A server may
 * drop an IDLE that runs 30 minutes, so a client re-issues it within 29
 * (RFC 2177).
 */
export const EMAIL_IDLE_REISSUE_MS = 29 * 60 * 1000;

/** The wait after the first failed connect of a row, doubled per further failure up to the listener cap. */
export const EMAIL_RECONNECT_MS = 5_000;

/** The largest mail the listener reads. An answer is a line; a bigger mail is refused unread. */
export const EMAIL_MAX_MESSAGE_BYTES = 256 * 1024;

/** How long a prompt reference is kept. The item's own expiry still decides whether an answer counts. */
export const EMAIL_TOKEN_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

/** The longest subject a notice carries before its reference, in code points. */
export const EMAIL_SUBJECT_MAX = 78;

/** The subject a notice carries when the queued text has no first line. */
export const EMAIL_FALLBACK_SUBJECT = 'Skilled bots';

/**
 * The line a buttons prompt's text ends with on a channel that draws
 * buttons. A mail draws none, so the line is replaced by the reply
 * instructions. A test pins it to the line delivery writes.
 */
export const BUTTONS_PROMPT_LINE = 'Press a button to answer.';

/** The prefix a prompt reference carries in a subject and a body, so a reply that quotes either carries it back. */
export const EMAIL_TOKEN_PREFIX = 'bots-';

/** One prompt reference anywhere in a subject or a body: the prefix and 32 hex digits, both read without case because a mail client may change it. */
const TOKEN_IN_TEXT = /(?:^|[^a-z0-9])bots-([0-9a-f]{32})(?![0-9a-z])/gi;

/** One address the channel sends to or links: a plain lowercase dot-atom local part and a dotted domain, at most 254 characters. */
export const EMAIL_ADDRESS_PATTERN = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

/** An authserv-id: one token, a host name in practice. */
const AUTHSERV_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,252}$/;

/** A server value: a host name and an optional port. */
const SERVER_PATTERN = /^([A-Za-z0-9](?:[A-Za-z0-9.-]{0,252}[A-Za-z0-9])?)(?::([0-9]{1,5}))?$/;

/** The header a notice carries so a well-behaved autoresponder never answers it (RFC 3834). */
const AUTO_SUBMITTED = 'auto-generated';

/** The reply an authenticated, linked address gets for an answer that named no prompt reference. */
export const EMAIL_TOKEN_MISSING_REPLY = 'This reply carried no prompt reference, so it answered nothing. Reply to the prompt email itself and keep its subject.';

/** The reply an authenticated, linked address gets for a mail with no plain-text line, such as an HTML-only reply. */
export const EMAIL_PLAIN_TEXT_REPLY = 'This reply had no plain-text answer, so it answered nothing. Reply in plain text with the number of your choice, or YES or NO, alone on the first line.';

/** The reply an authenticated, linked address gets for an answer whose reference does not open a prompt here. */
export const EMAIL_TOKEN_REFUSED_REPLY = 'This reply did not match an open prompt sent to this address, so it answered nothing. Answer on the host if the prompt is still open.';

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/** One server the client connects to. */
export interface EmailServer {
  host: string;
  port: number;
}

/** Everything a mail client needs, read from the vault inside each call. */
export interface EmailSettings {
  /** The mailbox address, the From of every notice and the IMAP login. */
  address: string;
  /** The app password. Handed to the client only. */
  password: string;
  /** The reference key, 32 bytes. Keys prompt references and nothing else. */
  referenceKey: Buffer;
  /** The authserv-id the operator's own mail server writes into Authentication-Results. */
  authservId: string;
  imap: EmailServer;
  smtp: EmailServer;
}

/** One mail the transport submits. The client writes these as the headers they name and adds nothing that changes them. */
export interface EmailOutbound {
  from: string;
  to: string;
  subject: string;
  text: string;
  messageId: string;
  /** Extra headers, `Auto-Submitted` among them. */
  headers: Readonly<Record<string, string>>;
}

/** One mail the IMAP side fetched: its UID and its raw RFC 5322 bytes. */
export interface EmailFetched {
  uid: number;
  raw: Buffer;
}

/**
 * The one mail client the transport talks to. The real binding waits for the
 * operator's approval of a mail library; a test passes a fake.
 *
 * A failure throws. A thrown error may carry `code`, a network cause code, or
 * `responseCode`, the SMTP reply code, which the send classifier reads.
 */
export interface EmailMailClient {
  /** Open the IMAP session and select the inbox. */
  connect(): Promise<{ uidValidity: number; uidNext: number }>;
  /** Every mail whose UID is above the given one, oldest first. */
  fetchSince(afterUid: number): Promise<EmailFetched[]>;
  /** IDLE until new mail arrives (`exists`) or the signal ends it (`aborted`). A dropped connection throws. */
  idle(signal: AbortSignal): Promise<'exists' | 'aborted'>;
  /** Submit one mail over SMTP. The signal ends a submission that takes too long. */
  send(message: EmailOutbound, signal: AbortSignal): Promise<void>;
  /** Close every session this client opened. Never throws on purpose; a throw is ignored. */
  close(): Promise<void>;
}

/** Builds one client from the settings. A listener builds one per connection, a send one per call. */
export type EmailClientFactory = (settings: EmailSettings) => EmailMailClient;

/** What a probe found. It reads the vault only and opens no connection. */
export type EmailProbeResult =
  | { ok: true; name: string }
  | { ok: false; kind: 'secret'; reason: string; detail?: string }
  | { ok: false; kind: 'failed'; detail: string };

/** Everything the transport reads from its caller, so it holds no path, no clock and no network of its own. */
export interface EmailTransportOptions {
  stateRoot: string;
  identity: string;
  checkoutRoot: string;
  /** The vault name of the app password, the channel config entry's secret. The other values derive from it. */
  secretName: string;
  env?: NodeJS.ProcessEnv;
  resolveEnv?: NodeJS.ProcessEnv;
  /** The Skilled tree a confirmed skill proposal installs into. Absent means the tree this runtime ships in. */
  skilledTree?: string;
  secretOptions?: SecretStoreOptions;
  /** The mail client. Absent means none is bound, so the probe fails and a send is refused. */
  client?: EmailClientFactory;
  now?: () => Date;
  /** A wait that ends early when its signal aborts. Tests pass one they control. */
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
  log?: (line: string) => void;
  /** How long one submission waits for the server. Defaults to SEND_TIMEOUT_MS. */
  sendTimeoutMs?: number;
}

/** The email adapter, with the probe the listener and setup run. */
export interface EmailTransport extends ChannelAdapter {
  probe(): Promise<EmailProbeResult>;
  /** Take one fetched mail as the listener does. Exposed so a test drives the inbound pipeline alone. */
  takeMail(mail: EmailFetched, uidValidity: number): EmailTaken;
}

/** One issued prompt reference. Only its digest is kept, so the store never holds a usable reference. */
export interface EmailTokenRecord {
  /** sha256 of the reference, hex. */
  digest: string;
  itemId: string;
  /** The address the prompt was sent to, the only one whose reply it answers. */
  conversation: string;
  choices: string[];
  /** The Message-ID of the notice that carried it, so a reply to that notice must carry this reference. */
  messageId: string;
  createdAt: string;
  expiresAt: string;
  /** Set once an answer it carried was recorded. A burnt reference never answers again. */
  used: boolean;
}

/** Every issued reference, keyed by a random id that is not the reference. */
export interface EmailTokens {
  schemaVersion: 1;
  tokens: Record<string, EmailTokenRecord>;
}

/** Where the listener has read the inbox up to. */
export interface EmailMailbox {
  schemaVersion: 1;
  uidValidity: number;
  lastUid: number;
}

/** One parsed mail: the headers in order, the decoded subject and the plain-text body. */
export interface ParsedEmail {
  /** Every header, its name lowercased, in the order the mail carries them. */
  headers: Array<[string, string]>;
  subject: string;
  /** The Message-IDs In-Reply-To and References name, angle brackets kept. */
  replyTo: string[];
  /** Whether the mail says it was sent by a program, which no reply ever answers. */
  automatic: boolean;
  /** The decoded text/plain body, or null when the mail has none. */
  text: string | null;
}

/** What one fetched mail did: whether it reached a linked address's reply, and which address. */
export interface EmailTaken {
  pushed: boolean;
  address: string | null;
}

/** Why a mail is or is not trusted. */
export type EmailTrust =
  | { ok: true; address: string }
  | { ok: false; reason: string };

// ───────────────────────────────────────────────────────────────────
// 3. PARSING
// ───────────────────────────────────────────────────────────────────

/** Read one value as an object, or null when it is not one. */
function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

/**
 * Split a header block into its headers, unfolding continuation lines. A line
 * that is neither a header nor a continuation makes the block malformed.
 */
function readHeaderBlock(block: string): Array<[string, string]> | null {
  const headers: Array<[string, string]> = [];
  for (const line of block.split(/\r?\n/)) {
    if (line === '') continue;
    if (line.startsWith(' ') || line.startsWith('\t')) {
      const last = headers[headers.length - 1];
      if (last === undefined) return null;
      last[1] = `${last[1]} ${line.trim()}`;
      continue;
    }
    const colon = line.indexOf(':');
    if (colon <= 0) return null;
    const name = line.slice(0, colon);
    if (!/^[\x21-\x39\x3b-\x7e]+$/.test(name)) return null;
    headers.push([name.toLowerCase(), line.slice(colon + 1).trim()]);
  }
  return headers;
}

/** Split one raw entity at its first blank line into a header block and a body. */
function splitEntity(text: string): { head: string; body: string } | null {
  const match = /\r?\n\r?\n/.exec(text);
  if (match === null) return text.trim() === '' ? null : { head: text, body: '' };
  return { head: text.slice(0, match.index), body: text.slice(match.index + match[0].length) };
}

/** The first value of one header, or null. */
function headerValue(headers: ReadonlyArray<[string, string]>, name: string): string | null {
  return headers.find(([key]) => key === name)?.[1] ?? null;
}

/**
 * Remove RFC 5322 comments from a header value, keeping quoted strings intact,
 * so a comment can never hide or fake a property.
 *
 * @returns The value without comments, or null when a comment or a quote does not close.
 */
export function stripComments(value: string): string | null {
  let out = '';
  let depth = 0;
  let quoted = false;
  for (let at = 0; at < value.length; at += 1) {
    const char = value[at];
    if (char === '\\') {
      if (depth === 0) out += value.slice(at, at + 2);
      at += 1;
      continue;
    }
    if (quoted) {
      out += char;
      if (char === '"') quoted = false;
      continue;
    }
    if (char === '(') {
      depth += 1;
      continue;
    }
    if (char === ')') {
      if (depth === 0) return null;
      depth -= 1;
      if (depth === 0) out += ' ';
      continue;
    }
    if (depth > 0) continue;
    if (char === '"') quoted = true;
    out += char;
  }
  return depth === 0 && !quoted ? out : null;
}

/** Split a value on one separator, skipping separators inside a quoted string. */
function splitOutsideQuotes(value: string, separator: string): string[] {
  const parts: string[] = [];
  let current = '';
  let quoted = false;
  for (let at = 0; at < value.length; at += 1) {
    const char = value[at];
    if (char === '\\' && quoted) {
      current += value.slice(at, at + 2);
      at += 1;
      continue;
    }
    if (char === '"') quoted = !quoted;
    if (char === separator && !quoted) {
      parts.push(current);
      current = '';
      continue;
    }
    current += char;
  }
  parts.push(current);
  return parts;
}

/** Split a value into its whitespace-separated words, keeping a quoted string with spaces in one word. */
function wordsOutsideQuotes(value: string): string[] {
  const words: string[] = [];
  let current = '';
  let quoted = false;
  for (let at = 0; at < value.length; at += 1) {
    const char = value[at];
    if (char === '\\' && quoted) {
      current += value.slice(at, at + 2);
      at += 1;
      continue;
    }
    if (char === '"') quoted = !quoted;
    if (!quoted && /\s/.test(char)) {
      if (current !== '') words.push(current);
      current = '';
      continue;
    }
    current += char;
  }
  if (current !== '') words.push(current);
  return words;
}

/** A property value without the quotes a quoted string carries. */
function unquote(value: string): string {
  const trimmed = value.trim();
  return trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"') ? trimmed.slice(1, -1).replace(/\\(.)/g, '$1') : trimmed;
}

/** One method result an Authentication-Results header carries. */
interface AuthResult {
  method: string;
  result: string;
  properties: Record<string, string>;
}

/** The head of one method result: the method, an optional version and the result. */
const RESULT_HEAD = /^([A-Za-z0-9_-]+)(?:\/[0-9]+)?=([A-Za-z0-9_-]+)$/;

/** Read one method result from its words, or null when a word is not a property. */
function readResult(words: readonly string[]): AuthResult | null {
  const head = RESULT_HEAD.exec(words[0] ?? '');
  if (head === null) return null;
  const properties: Record<string, string> = {};
  for (const word of words.slice(1)) {
    const equals = word.indexOf('=');
    if (equals <= 0) return null;
    properties[word.slice(0, equals).toLowerCase()] = unquote(word.slice(equals + 1));
  }
  return { method: head[1].toLowerCase(), result: head[2].toLowerCase(), properties };
}

/**
 * Read one Authentication-Results value: its authserv-id and each method's
 * result with its properties.
 *
 * Comments are removed first, a result may follow a semicolon with no space,
 * and a quoted value may hold spaces. A value whose first part is already a
 * method result, the shape Microsoft 365 writes, names no server, so its
 * authserv-id is null and the part is read as a result.
 *
 * @returns The parsed value, or null when it does not parse.
 */
export function parseAuthenticationResults(value: string): { authservId: string | null; results: AuthResult[] } | null {
  const bare = stripComments(value);
  if (bare === null) return null;
  const [first, ...rest] = splitOutsideQuotes(bare, ';');
  const idWords = wordsOutsideQuotes(first);
  const results: AuthResult[] = [];
  let authservId: string | null = null;
  // An authserv-id is a token or a quoted string, and neither holds an unquoted `=`, so a first part that does is a result.
  if (idWords[0] !== undefined && idWords[0].includes('=') && !idWords[0].startsWith('"')) {
    const result = readResult(idWords);
    if (result === null) return null;
    results.push(result);
  } else {
    authservId = unquote(idWords[0] ?? '');
    // The id may be followed by a version number and nothing else.
    if (authservId === '' || idWords.length > 2 || (idWords.length === 2 && !/^[0-9]+$/.test(idWords[1]))) return null;
  }
  for (const segment of rest) {
    const words = wordsOutsideQuotes(segment);
    if (words.length === 0) continue;
    if (words.length === 1 && words[0].toLowerCase() === 'none') continue;
    const result = readResult(words);
    if (result === null) return null;
    results.push(result);
  }
  return { authservId, results };
}

/** The domain a passing DKIM result names as its signer: `header.d`, or the domain part of `header.i` when no `header.d` is given. */
function dkimSigner(properties: Readonly<Record<string, string>>): string | null {
  const domain = properties['header.d'];
  if (domain !== undefined) return domain.toLowerCase();
  const identity = properties['header.i'];
  if (identity === undefined) return null;
  const at = identity.lastIndexOf('@');
  return at < 0 ? null : identity.slice(at + 1).toLowerCase();
}

/**
 * The one mailbox a From value names, lowercased, or null when it names none,
 * several or a group.
 */
export function fromAddress(value: string): string | null {
  const bare = stripComments(value);
  if (bare === null) return null;
  const outside = bare.replace(/"(?:[^"\\]|\\.)*"/g, '""');
  if (outside.includes(',') || outside.includes(';') || outside.includes(':')) return null;
  let address: string;
  const opens = (outside.match(/</g) ?? []).length;
  if (opens === 0) {
    address = outside.trim();
  } else {
    const angle = /<([^<>]*)>\s*$/.exec(outside);
    if (opens !== 1 || angle === null) return null;
    address = angle[1].trim();
  }
  const lower = address.toLowerCase();
  return EMAIL_ADDRESS_PATTERN.test(lower) ? lower : null;
}

/** Decode the RFC 2047 encoded words of one header value, so a subject a client re-encoded still shows its reference. */
export function decodeEncodedWords(value: string): string {
  return value.replace(/=\?([^?\s]+)\?([BbQq])\?([^?\s]*)\?=(\s+(?==\?))?/g, (_match, charset: string, encoding: string, text: string) => {
    try {
      const bytes = encoding.toUpperCase() === 'B'
        ? Buffer.from(text, 'base64')
        : Buffer.from(text.replace(/_/g, ' ').replace(/=([0-9A-Fa-f]{2})/g, (_hex, code: string) => String.fromCharCode(parseInt(code, 16))), 'latin1');
      return new TextDecoder(charset.toLowerCase(), { fatal: true }).decode(bytes);
    } catch {
      return '';
    }
  });
}

/** Decode a quoted-printable body into its bytes. */
function decodeQuotedPrintable(body: string): Buffer {
  const joined = body.replace(/=\r?\n/g, '');
  const bytes: number[] = [];
  for (let at = 0; at < joined.length; at += 1) {
    const char = joined[at];
    if (char === '=' && /^[0-9A-Fa-f]{2}$/.test(joined.slice(at + 1, at + 3))) {
      bytes.push(parseInt(joined.slice(at + 1, at + 3), 16));
      at += 2;
      continue;
    }
    bytes.push(joined.charCodeAt(at) & 0xff);
  }
  return Buffer.from(bytes);
}

/** A Content-Type value read as its type and its parameters. */
function contentType(value: string | null): { type: string; params: Record<string, string> } | null {
  if (value === null) return { type: 'text/plain', params: {} };
  const bare = stripComments(value);
  if (bare === null) return null;
  const [type, ...rest] = splitOutsideQuotes(bare, ';');
  const params: Record<string, string> = {};
  for (const param of rest) {
    const equals = param.indexOf('=');
    if (equals <= 0) continue;
    params[param.slice(0, equals).trim().toLowerCase()] = unquote(param.slice(equals + 1));
  }
  return { type: type.trim().toLowerCase(), params };
}

/**
 * The decoded text/plain body of one entity, searching a multipart one for
 * its first plain part.
 *
 * @returns The text, null when the entity holds no plain part, or `malformed` when it cannot be read.
 */
function plainText(headers: ReadonlyArray<[string, string]>, body: string, depth: number): string | null | 'malformed' {
  const type = contentType(headerValue(headers, 'content-type'));
  if (type === null) return 'malformed';
  if (type.type.startsWith('multipart/')) {
    const boundary = type.params.boundary;
    if (boundary === undefined || boundary === '' || boundary.length > 70 || depth >= 3) return 'malformed';
    const delimiter = `--${boundary}`;
    const lines = body.split(/\r?\n/);
    const parts: string[][] = [];
    let current: string[] | null = null;
    let closed = false;
    for (const line of lines) {
      const trimmed = line.trimEnd();
      if (trimmed === `${delimiter}--`) {
        if (current !== null) parts.push(current);
        current = null;
        closed = true;
        break;
      }
      if (trimmed === delimiter) {
        if (current !== null) parts.push(current);
        current = [];
        continue;
      }
      if (current !== null) current.push(line);
    }
    if (!closed || parts.length === 0) return 'malformed';
    for (const part of parts) {
      // A part that opens with a blank line has no headers and is plain text by default.
      const entity = part[0] === '' ? { head: '', body: part.slice(1).join('\n') } : splitEntity(part.join('\n'));
      if (entity === null) continue;
      const partHeaders = readHeaderBlock(entity.head);
      if (partHeaders === null) return 'malformed';
      const found = plainText(partHeaders, entity.body, depth + 1);
      if (found !== null) return found;
    }
    return null;
  }
  if (type.type !== 'text/plain') return null;
  const encoding = (headerValue(headers, 'content-transfer-encoding') ?? '7bit').trim().toLowerCase();
  let bytes: Buffer;
  if (encoding === 'base64') {
    const clean = body.replace(/\s+/g, '');
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(clean) || clean.length % 4 !== 0) return 'malformed';
    bytes = Buffer.from(clean, 'base64');
  } else if (encoding === 'quoted-printable') {
    bytes = decodeQuotedPrintable(body);
  } else if (encoding === '7bit' || encoding === '8bit' || encoding === 'binary') {
    bytes = Buffer.from(body, 'latin1');
  } else {
    return 'malformed';
  }
  const charset = (type.params.charset ?? 'us-ascii').toLowerCase();
  try {
    return new TextDecoder(charset === 'us-ascii' ? 'utf-8' : charset, { fatal: true }).decode(bytes);
  } catch {
    return 'malformed';
  }
}

/** The Message-IDs one header names. */
function messageIds(value: string | null): string[] {
  return value === null ? [] : value.match(/<[^<>\s]+>/g) ?? [];
}

/**
 * Parse one raw mail into the parts the channel reads.
 *
 * @param raw - The mail's bytes as the server holds them.
 * @returns The parsed mail, or null when it is malformed in any way the channel cares about.
 */
export function parseEmail(raw: Buffer): ParsedEmail | null {
  if (raw.length === 0 || raw.length > EMAIL_MAX_MESSAGE_BYTES) return null;
  const entity = splitEntity(raw.toString('latin1'));
  if (entity === null) return null;
  const headers = readHeaderBlock(entity.head);
  if (headers === null || headers.length === 0) return null;
  const text = plainText(headers, entity.body, 0);
  if (text === 'malformed') return null;
  return {
    headers,
    subject: decodeEncodedWords(headerValue(headers, 'subject') ?? ''),
    replyTo: [...messageIds(headerValue(headers, 'in-reply-to')), ...messageIds(headerValue(headers, 'references'))],
    automatic: isAutomatic(headers),
    text,
  };
}

/** The local parts a bounce or a mail system's own notice is sent from. */
const SYSTEM_SENDERS = new Set(['mailer-daemon', 'postmaster']);

/**
 * Whether a mail says, by any of the marks programs leave, that no person
 * wrote it: an Auto-Submitted value other than `no` (RFC 3834), a bulk, list,
 * junk or auto_reply Precedence, an X-Autoreply header, a mailing-list header,
 * an empty Return-Path, or a MAILER-DAEMON or postmaster sender.
 */
function isAutomatic(headers: ReadonlyArray<[string, string]>): boolean {
  const auto = headerValue(headers, 'auto-submitted');
  if (auto !== null && (stripComments(auto) ?? '').trim().split(/[\s;]+/)[0]?.toLowerCase() !== 'no') return true;
  const precedence = (headerValue(headers, 'precedence') ?? '').trim().toLowerCase();
  if (precedence === 'bulk' || precedence === 'junk' || precedence === 'list' || precedence === 'auto_reply') return true;
  if (headerValue(headers, 'x-autoreply') !== null) return true;
  if (headerValue(headers, 'list-id') !== null || headerValue(headers, 'list-unsubscribe') !== null) return true;
  const returnPath = headerValue(headers, 'return-path');
  if (returnPath !== null && /^(?:<\s*>)?$/.test(returnPath.trim())) return true;
  const from = headerValue(headers, 'from');
  const address = from === null ? null : fromAddress(from);
  return address !== null && SYSTEM_SENDERS.has(address.slice(0, address.lastIndexOf('@')));
}

/**
 * The authserv-id an operator stores when the topmost Authentication-Results
 * header their server writes names no server, as Microsoft 365's does. It
 * pins the trusted header to that shape: only a topmost header with no
 * authserv-id is read, and one that names any server is refused.
 */
export const EMAIL_AUTHSERV_NONE = 'none';

/**
 * The warning a stored `none` authserv-id earns. The probe prints it, and
 * both setup and the listener start run the probe, so it shows however the
 * value was stored, by setup or by `bots secret set`.
 */
export const EMAIL_AUTHSERV_NONE_WARNING = 'bots: warning: an authserv-id of none trusts a topmost Authentication-Results header that names no server. Use it only for a cloud-only Exchange Online mailbox that receives mail straight from the internet, with no inbound connectors or hybrid routing: on any path that leaves a mail unstamped, only the prompt reference protects an answer.';

/**
 * Whether a mail is trusted, and from which address.
 *
 * Only the topmost Authentication-Results header is read. It must carry the
 * operator's authserv-id, or carry none when the operator pinned that shape,
 * and it must hold a `dkim=pass` whose signer, `header.d` or else the domain
 * of `header.i`, equals the domain of the one From address. A
 * header lower down is never read, so an instance a sender forged into the
 * mail counts for nothing.
 *
 * @param mail - The parsed mail.
 * @param authservId - The authserv-id the operator's own server writes, or EMAIL_AUTHSERV_NONE.
 */
export function trustEmail(mail: ParsedEmail, authservId: string): EmailTrust {
  const fromHeaders = mail.headers.filter(([name]) => name === 'from');
  if (fromHeaders.length !== 1) return { ok: false, reason: 'email-from-invalid' };
  const address = fromAddress(fromHeaders[0][1]);
  if (address === null) return { ok: false, reason: 'email-from-invalid' };

  const topmost = mail.headers.find(([name]) => name === 'authentication-results');
  if (topmost === undefined) return { ok: false, reason: 'email-auth-missing' };
  const parsed = parseAuthenticationResults(topmost[1]);
  if (parsed === null) return { ok: false, reason: 'email-auth-malformed' };
  const pinnedNone = authservId.toLowerCase() === EMAIL_AUTHSERV_NONE;
  const serverMatches = pinnedNone ? parsed.authservId === null : parsed.authservId !== null && parsed.authservId.toLowerCase() === authservId.toLowerCase();
  if (!serverMatches) return { ok: false, reason: 'email-authserv-mismatch' };
  const domain = address.slice(address.lastIndexOf('@') + 1);
  // A DMARC pass is not read: it may rest on SPF alone or on a relaxed match with a sibling domain.
  const aligned = parsed.results.some((result) => result.method === 'dkim' && result.result === 'pass' && dkimSigner(result.properties) === domain);
  return aligned ? { ok: true, address } : { ok: false, reason: 'email-dkim-unaligned' };
}

/** The first non-empty line of a body, trimmed and without a byte order mark, or null when the body holds none. */
export function firstLine(text: string | null): string | null {
  if (text === null) return null;
  for (const line of text.split(/\r?\n/)) {
    const bare = line.replace(/^\uFEFF/, '').trim();
    if (bare !== '') return bare;
  }
  return null;
}

/** Every distinct prompt reference a subject and a body carry, lowercased. */
export function findTokens(subject: string, text: string | null): Set<string> {
  const found = new Set<string>();
  for (const source of [subject, text ?? '']) {
    for (const match of source.matchAll(TOKEN_IN_TEXT)) found.add(match[1].toLowerCase());
  }
  return found;
}

/** The digest a reference is stored and found under. */
function tokenDigest(token: string): Buffer {
  return createHash('sha256').update(`email-prompt-reference\n${token.toLowerCase()}`).digest();
}

/** A server value as host and port, or null when it is not one. */
export function emailServer(raw: string, defaultPort: number): EmailServer | null {
  const match = SERVER_PATTERN.exec(raw.trim());
  if (match === null) return null;
  const port = match[2] === undefined ? defaultPort : Number(match[2]);
  if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
  return { host: match[1].toLowerCase(), port };
}

/** The subject one notice carries: the first line of the text, whitespace collapsed, cut to EMAIL_SUBJECT_MAX code points. */
export function emailSubject(text: string): string {
  let first = (text.split(/\r?\n/, 1)[0] ?? '').replace(/\s+/g, ' ').trim();
  if (first === '') first = EMAIL_FALLBACK_SUBJECT;
  const points = [...first];
  return points.length > EMAIL_SUBJECT_MAX ? `${points.slice(0, EMAIL_SUBJECT_MAX - 1).join('')}…` : first;
}

/**
 * The text that stands for a prompt reference in the parts the queue keeps.
 * It names the reference's record, never the reference, so the queue entry
 * on disk holds nothing that answers a prompt.
 */
export function referencePlaceholder(recordId: string): string {
  return `{prompt reference ${recordId}}`;
}

/** Every placeholder in a stored part, with the record id it names. */
const PLACEHOLDER_IN_TEXT = /\{prompt reference ([0-9a-f]{24})\}/g;

/**
 * The reference one record stands for: an HMAC of the record id keyed by the
 * reference key, cut to 128 bits. Nothing on disk but the digest of it is
 * kept, and the key is 256 random bits in the vault, so the store gives no
 * way to rebuild a reference or to test a guess at any password. A resumed
 * send rebuilds the same one.
 */
function referenceFor(key: Buffer, recordId: string): string {
  return createHmac('sha256', key).update(`email-prompt-reference\n${recordId}`).digest('hex').slice(0, 32);
}

/**
 * The body of one prompt: the prompt text, then the reply instructions with
 * every numbered choice, then the reference line the reply keeps.
 *
 * @param reference - What the reference line carries: a placeholder in the parts the queue keeps.
 */
export function promptBody(text: string, choices: readonly string[], reference: string): string {
  const lines = text.replace(/\s+$/, '').split('\n');
  if (lines[lines.length - 1]?.trim() === BUTTONS_PROMPT_LINE) lines.pop();
  const prompt = lines.join('\n').replace(/\s+$/, '');
  const how = offersYesNo(choices)
    ? ['Reply to this email with YES or NO alone on the first line.']
    : offersNoAlone(choices)
    ? ['Reply to this email with NO alone on the first line.']
    : ['Reply to this email with the number of your choice alone on the first line:', ...drawnButtonLabels(choices)];
  return `${prompt}\n\n${how.join('\n')}\n\nPrompt reference, keep it in the reply: ${reference}\n`;
}

// ───────────────────────────────────────────────────────────────────
// 4. STORES
// ───────────────────────────────────────────────────────────────────

/** The folder the channel keeps its references and its inbox position in. */
export function emailFolder(stateRoot: string, identity: string): string {
  return join(channelFolder(stateRoot, identity), 'email');
}

/** The reference store. */
export function emailTokensFile(stateRoot: string, identity: string): string {
  return join(emailFolder(stateRoot, identity), 'tokens.json');
}

/** The inbox position. */
export function emailMailboxFile(stateRoot: string, identity: string): string {
  return join(emailFolder(stateRoot, identity), 'mailbox.json');
}

/** The lock every write to the reference store holds. */
function tokensLock(stateRoot: string, identity: string): string {
  return join(emailFolder(stateRoot, identity), 'email.lock');
}

/** Read the reference store, or the empty store. A file that does not parse throws, so it is never overwritten blind. */
export function readEmailTokens(stateRoot: string, identity: string): EmailTokens {
  let text: string;
  try {
    text = readFileSync(emailTokensFile(stateRoot, identity), 'utf8');
  } catch (error: unknown) {
    const code = (error as NodeJS.ErrnoException | null)?.code;
    if (code === 'ENOENT') return { schemaVersion: 1, tokens: {} };
    throw new Error(`email-store-invalid: tokens.json cannot be read${typeof code === 'string' ? ` (${code})` : ''}`);
  }
  let parsed: Record<string, unknown> | null;
  try {
    parsed = asRecord(JSON.parse(text));
  } catch {
    // The parser's own message quotes a piece of the file, which holds addresses, so a fixed message stands in for it.
    throw new Error('email-store-invalid: tokens.json does not parse');
  }
  if (parsed === null || parsed.schemaVersion !== 1 || asRecord(parsed.tokens) === null) throw new Error('email-store-invalid: tokens.json');
  return parsed as unknown as EmailTokens;
}

/** Read the inbox position, or null when none is kept or it does not parse. */
export function readEmailMailbox(stateRoot: string, identity: string): EmailMailbox | null {
  try {
    const parsed = asRecord(JSON.parse(readFileSync(emailMailboxFile(stateRoot, identity), 'utf8')));
    if (parsed === null || parsed.schemaVersion !== 1 || !Number.isInteger(parsed.uidValidity) || !Number.isInteger(parsed.lastUid)) return null;
    return { schemaVersion: 1, uidValidity: parsed.uidValidity as number, lastUid: parsed.lastUid as number };
  } catch {
    return null;
  }
}

// ───────────────────────────────────────────────────────────────────
// 5. TRANSPORT
// ───────────────────────────────────────────────────────────────────

/** A wait that a signal can end early, the default sleep. */
function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal?.aborted === true) {
      resolve();
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = (): void => {
      clearTimeout(timer);
      resolve();
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Build the email transport.
 *
 * @param options - The identity, the vault name, the injected client and clock.
 * @returns The adapter, whose start reads the inbox over IDLE until stop.
 */
export function createEmailTransport(options: EmailTransportOptions): EmailTransport {
  const now = options.now ?? (() => new Date());
  const sleep = options.sleep ?? delay;
  const log = options.log ?? ((line: string) => { process.stderr.write(`${line}\n`); });
  const secretOptions = options.secretOptions ?? {};
  const timeoutMs = options.sendTimeoutMs ?? SEND_TIMEOUT_MS;
  // One pacer per transport, so the parts of one message and the next message to the same address share one spacing.
  const pacer = createChatPacer(CHANNEL_DESCRIPTORS.email, { sleep: (ms) => sleep(ms), now });

  let running = false;
  let startedAt: string | null = null;
  let stopped = false;
  let idling: AbortController | null = null;
  let releaseStop: () => void = () => {};
  const stopGate = new Promise<void>((resolve) => {
    releaseStop = resolve;
  });

  /** Read the six stored values, in vault order, or the refusal of the first that is missing or unusable. */
  const settings = (): { ok: true; value: EmailSettings } | { ok: false; kind: 'secret'; reason: string; detail?: string } | { ok: false; kind: 'invalid'; reason: string; detail: string } => {
    const values: string[] = [];
    for (const suffix of ['', EMAIL_ADDRESS_SUFFIX, EMAIL_AUTHSERV_SUFFIX, EMAIL_IMAP_SUFFIX, EMAIL_SMTP_SUFFIX, EMAIL_REFERENCE_KEY_SUFFIX]) {
      const secret = resolveSecret(options.stateRoot, options.identity, `${options.secretName}${suffix}`, secretOptions);
      if (!secret.ok) {
        return secret.detail === undefined ? { ok: false, kind: 'secret', reason: secret.reason } : { ok: false, kind: 'secret', reason: secret.reason, detail: secret.detail };
      }
      values.push(secret.value);
    }
    const [password, rawAddress, rawAuthserv, rawImap, rawSmtp, rawKey] = values;
    const address = rawAddress.trim().toLowerCase();
    if (!EMAIL_ADDRESS_PATTERN.test(address)) return { ok: false, kind: 'invalid', reason: 'email-address-invalid', detail: 'the stored mailbox address is not a plain address' };
    const authservId = rawAuthserv.trim();
    if (!AUTHSERV_PATTERN.test(authservId)) return { ok: false, kind: 'invalid', reason: 'email-authserv-invalid', detail: 'the stored authserv-id is not one host-name token' };
    const imap = emailServer(rawImap, EMAIL_IMAP_DEFAULT_PORT);
    if (imap === null) return { ok: false, kind: 'invalid', reason: 'email-server-invalid', detail: 'the stored IMAP server is not host or host:port' };
    const smtp = emailServer(rawSmtp, EMAIL_SMTP_DEFAULT_PORT);
    if (smtp === null) return { ok: false, kind: 'invalid', reason: 'email-server-invalid', detail: 'the stored SMTP server is not host or host:port' };
    const key = rawKey.trim();
    if (!REFERENCE_KEY_PATTERN.test(key)) return { ok: false, kind: 'invalid', reason: 'email-reference-key-invalid', detail: 'the stored reference key is not 64 hex digits' };
    return { ok: true, value: { address, password, referenceKey: Buffer.from(key, 'hex'), authservId, imap, smtp } };
  };

  const probe = async (): Promise<EmailProbeResult> => {
    const read = settings();
    if (!read.ok) {
      if (read.kind === 'invalid') return { ok: false, kind: 'failed', detail: `${read.reason}: ${read.detail}` };
      return read.detail === undefined ? { ok: false, kind: 'secret', reason: read.reason } : { ok: false, kind: 'secret', reason: read.reason, detail: read.detail };
    }
    if (read.value.authservId.toLowerCase() === EMAIL_AUTHSERV_NONE) log(EMAIL_AUTHSERV_NONE_WARNING);
    if (options.client === undefined) {
      return { ok: false, kind: 'failed', detail: 'email-client-missing: no mail library is approved for this runtime yet, so the email channel cannot reach a mail server' };
    }
    return { ok: true, name: read.value.address };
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

  /** A new Message-ID under the mailbox's own domain. */
  const newMessageId = (address: string): string => `<${randomBytes(16).toString('hex')}@${address.slice(address.lastIndexOf('@') + 1)}>`;

  /**
   * Store one new reference for a prompt sent to one address, dropping every
   * expired one in the same write so the store stays bounded.
   */
  const issueToken = (intent: ChannelOutboundIntent, messageId: string, key: Buffer): { recordId: string; token: string } => {
    const recordId = randomBytes(12).toString('hex');
    const token = referenceFor(key, recordId);
    const at = now();
    withStateLock(tokensLock(options.stateRoot, options.identity), () => {
      const store = readEmailTokens(options.stateRoot, options.identity);
      const tokens: Record<string, EmailTokenRecord> = {};
      for (const [id, record] of Object.entries(store.tokens)) {
        if (Date.parse(record.expiresAt) > at.getTime()) tokens[id] = record;
      }
      tokens[recordId] = {
        digest: tokenDigest(token).toString('hex'),
        itemId: intent.itemId as string,
        conversation: intent.conversationId,
        choices: [...(intent.choices ?? [])],
        messageId,
        createdAt: at.toISOString(),
        expiresAt: new Date(at.getTime() + EMAIL_TOKEN_LIFETIME_MS).toISOString(),
        used: false,
      };
      writeStateFile(emailTokensFile(options.stateRoot, options.identity), { schemaVersion: 1, tokens });
    });
    return { recordId, token };
  };

  /**
   * The reference and notice id a resumed prompt carries on: the record its
   * stored parts name, when that record is still open for this prompt and
   * this address and the reference key still rebuilds its reference. Else null,
   * and the send issues a new one.
   */
  const recoverToken = (intent: ChannelOutboundIntent, parts: readonly string[], key: Buffer): { token: string; messageId: string } | null => {
    const named = [...parts.join('\n').matchAll(PLACEHOLDER_IN_TEXT)][0]?.[1];
    if (named === undefined) return null;
    const record = readEmailTokens(options.stateRoot, options.identity).tokens[named];
    if (record === undefined || record.used || record.itemId !== intent.itemId || record.conversation !== intent.conversationId) return null;
    if (Date.parse(record.expiresAt) <= now().getTime()) return null;
    const token = referenceFor(key, named);
    const stored = Buffer.from(record.digest, 'hex');
    const digest = tokenDigest(token);
    if (stored.length !== digest.length || !timingSafeEqual(stored, digest)) return null;
    return { token, messageId: record.messageId };
  };

  /** A stored part with its placeholders filled, done in the send call only, so the reference reaches the mail and nothing else. */
  const fill = (part: string, token: string | null): string => (token === null ? part : part.replace(PLACEHOLDER_IN_TEXT, `${EMAIL_TOKEN_PREFIX}${token}`));

  /** A store failure as the queue keeps it: a fixed message, so no piece of the store reaches a log. */
  const storeFailure = (error: unknown): ChannelSendResult => {
    const message = error instanceof Error && error.message.startsWith('email-store-invalid:') ? error.message : 'email-store-invalid: the reference store could not be written';
    return { ok: false, error: sendError('email-store-invalid', message, false, false) };
  };

  /** Cut one body into parts of at most the descriptor's limit, at a line end where one falls inside the limit. */
  const cut = (body: string): string[] => {
    const limit = CHANNEL_DESCRIPTORS.email.chunkLimit;
    const parts: string[] = [];
    let rest = [...body];
    while (rest.length > limit) {
      const window = rest.slice(0, limit).join('');
      const at = window.lastIndexOf('\n');
      const take = at > 0 ? at + 1 : limit;
      parts.push(rest.slice(0, take).join(''));
      rest = rest.slice(take);
    }
    parts.push(rest.join(''));
    return parts;
  };

  /** Run one submission under the send timeout, so a server that never answers no longer holds the drain. */
  const submit = (client: EmailMailClient, message: EmailOutbound): Promise<void> => {
    const signal = AbortSignal.timeout(timeoutMs);
    return Promise.race([
      client.send(message, signal),
      new Promise<never>((_resolve, reject) => {
        signal.addEventListener('abort', () => reject(Object.assign(new Error('the submission timed out'), { name: 'TimeoutError' })), { once: true });
      }),
    ]);
  };

  /**
   * Classify one failed submission. Nothing about the address or the text is
   * in the message, because a queue entry's error reaches the job's log.
   */
  const classify = (error: unknown, host: string, unrecorded: boolean): SendErrorWithWait => {
    if (error instanceof Error && error.name === 'TimeoutError') {
      return sendError('timeout', `email submission to ${host} timed out, so it may have been accepted`, false, true);
    }
    const code = errorCodeOf(error);
    if (isPreConnectCode(code)) {
      // An earlier part no caller recorded already landed, so a resend would post it twice.
      return unrecorded
        ? sendError('transport-error', `email submission could not reach ${host} (${code}) after an earlier part landed`, false, true)
        : sendError(CHANNEL_OFFLINE, `email submission could not reach ${host} (${code})`, false, false);
    }
    const status = asRecord(error)?.responseCode;
    if (typeof status === 'number' && status >= 500 && status < 600) {
      return sendError('rejected', `email submission refused by ${host} with SMTP ${status}`, false, unrecorded);
    }
    if (typeof status === 'number' && status >= 400 && status < 500) {
      return sendError('server-busy', `email submission deferred by ${host} with SMTP ${status}`, true, unrecorded);
    }
    return sendError('transport-error', `email submission to ${host} failed${code === null ? '' : ` (${code})`}`, false, true);
  };

  const send = async (intent: ChannelOutboundIntent, cursor?: SendCursor): Promise<ChannelSendResult> => {
    const refused = checkDeclared(CHANNEL, CAPABILITY_MATRIX.email, intent);
    if (refused !== null) return refused;

    const to = intent.conversationId;
    if (!EMAIL_ADDRESS_PATTERN.test(to)) {
      return { ok: false, error: sendError('email-address-invalid', 'an email target is one plain address written in lowercase', false, false) };
    }
    const read = settings();
    if (!read.ok) {
      const message = read.detail === undefined ? read.reason : `${read.reason}: ${read.detail}`;
      return { ok: false, error: sendError(read.reason, message, false, false) };
    }
    if (options.client === undefined) {
      return { ok: false, error: sendError('email-client-missing', 'no mail library is approved for this runtime yet, so nothing was sent', false, false) };
    }
    // Only a linked address is ever written to, so a bot definition can never make the host mail an address nobody linked.
    const links = readLinks(options.stateRoot, options.identity);
    if (!links.ok || links.value.links[linkKey(CHANNEL, to)] === undefined) {
      return { ok: false, error: sendError('channel-unlinked', 'the email target is not a linked address; link it with bots channel link email', false, false) };
    }

    let noticeId = newMessageId(read.value.address);
    let token: string | null = null;
    let recordId: string | null = null;
    if (intent.kind === 'buttons' && intent.itemId !== null) {
      try {
        // A resumed prompt carries on with the reference and the notice id its first send fixed, so a reply to either part still binds.
        const recovered = cursor === undefined || cursor.parts === null ? null : recoverToken(intent, cursor.parts, read.value.referenceKey);
        if (recovered !== null) {
          token = recovered.token;
          noticeId = recovered.messageId;
        } else {
          ({ recordId, token } = issueToken(intent, noticeId, read.value.referenceKey));
        }
      } catch (error: unknown) {
        // A store that cannot be read or written fails the entry before any further mail goes out.
        return storeFailure(error);
      }
    }
    // The parts the queue keeps carry a placeholder, and the reference is filled in only for the mail itself.
    const body = recordId !== null && intent.kind === 'buttons' ? promptBody(intent.text, intent.choices ?? [], referencePlaceholder(recordId)) : intent.text;
    const { parts, fromPart } = cursorParts(() => cut(body), cursor);
    const baseSubject = emailSubject(intent.text);

    const client = options.client(read.value);
    const ids: string[] = [];
    try {
      for (let index = fromPart; index < parts.length; index += 1) {
        const numbered = parts.length > 1 ? `${baseSubject} (${index + 1}/${parts.length})` : baseSubject;
        const subject = token === null ? numbered : `${numbered} [${EMAIL_TOKEN_PREFIX}${token}]`;
        const messageId = index === parts.length - 1 ? noticeId : newMessageId(read.value.address);
        await pacer.wait(to, false);
        try {
          await submit(client, {
            from: read.value.address,
            to,
            subject: subject.replace(/[\r\n]+/g, ' '),
            text: fill(parts[index], token),
            messageId,
            headers: { 'Auto-Submitted': AUTO_SUBMITTED },
          });
        } catch (error: unknown) {
          return { ok: false, error: classify(error, read.value.smtp.host, landedUnrecorded(cursor, ids.length)) };
        }
        ids.push(messageId);
        cursor?.landed(index, messageId);
      }
    } finally {
      await client.close().catch(() => {});
    }
    if (ids.length === 0) return { ok: true, receipt: { platformMessageIds: [noticeId], primaryPlatformMessageId: noticeId } };
    return { ok: true, receipt: { platformMessageIds: ids, primaryPlatformMessageId: ids[0] } };
  };

  // ─── the inbound pipeline ───

  /** Queue one reply to one authenticated, linked address. A reply that cannot be queued is logged and never thrown. */
  const queueReply = (text: string | null, address: string, messageId: string): void => {
    if (text === null) return;
    const queued = enqueueChannel({
      stateRoot: options.stateRoot,
      identity: options.identity,
      key: replyKey(CHANNEL, address, messageId),
      channel: CHANNEL,
      conversationId: address,
      text,
      now: now(),
    });
    if (!queued.ok) log(`bots: email reply not queued: ${queued.reason}`);
  };

  /** Mark one reference burnt, once the answer it carried is recorded. */
  const burn = (id: string): void => {
    withStateLock(tokensLock(options.stateRoot, options.identity), () => {
      const store = readEmailTokens(options.stateRoot, options.identity);
      const record = store.tokens[id];
      if (record === undefined || record.used) return;
      writeStateFile(emailTokensFile(options.stateRoot, options.identity), { schemaVersion: 1, tokens: { ...store.tokens, [id]: { ...record, used: true } } });
    });
  };

  /**
   * Find the one open reference a reply carries for its own address.
   *
   * Every stored digest is compared in constant time and the loop never stops
   * early, so the time a lookup takes says nothing about which digest is
   * close. A reply to one of the channel's notices must carry that notice's
   * reference, so a reference copied into a reply to another prompt answers
   * nothing. The record must still be one the current reference key makes, so
   * a rotated key leaves every open prompt unanswerable by mail.
   */
  const checkToken = (token: string, address: string, replyTo: readonly string[], key: Buffer): { ok: true; id: string; record: EmailTokenRecord } | { ok: false; reason: string } => {
    const digest = tokenDigest(token);
    const store = readEmailTokens(options.stateRoot, options.identity);
    let found: [string, EmailTokenRecord] | null = null;
    for (const [id, record] of Object.entries(store.tokens)) {
      const stored = Buffer.from(record.digest, 'hex');
      const same = stored.length === digest.length && timingSafeEqual(stored, digest);
      if (same) found = [id, record];
    }
    if (found === null) return { ok: false, reason: 'email-token-unknown' };
    const [id, record] = found;
    const rebuilt = tokenDigest(referenceFor(key, id));
    const stored = Buffer.from(record.digest, 'hex');
    if (stored.length !== rebuilt.length || !timingSafeEqual(stored, rebuilt)) return { ok: false, reason: 'email-token-key-rotated' };
    if (record.conversation !== address) return { ok: false, reason: 'email-token-other-address' };
    const answering = Object.values(store.tokens).filter((other) => replyTo.includes(other.messageId));
    if (answering.some((other) => other.digest !== record.digest)) return { ok: false, reason: 'email-token-other-prompt' };
    if (record.used) return { ok: false, reason: 'email-token-replayed' };
    if (Date.parse(record.expiresAt) <= now().getTime()) return { ok: false, reason: 'email-token-expired' };
    return { ok: true, id, record };
  };

  /**
   * Answer one prompt from an authenticated, linked address, through the same
   * press path a chat button takes: the tier, the roster and the per-item lock.
   */
  const answerMail = (mail: ParsedEmail, address: string, actor: string, line: string, key: Buffer): string | null => {
    const tokens = findTokens(mail.subject, mail.text);
    if (tokens.size === 0) {
      log('bots: email answer refused: email-token-missing');
      return EMAIL_TOKEN_MISSING_REPLY;
    }
    if (tokens.size > 1) {
      log('bots: email answer refused: email-token-ambiguous');
      return EMAIL_TOKEN_REFUSED_REPLY;
    }
    const checked = checkToken([...tokens][0], address, mail.replyTo, key);
    if (!checked.ok) {
      log(`bots: email answer refused: ${checked.reason}`);
      return EMAIL_TOKEN_REFUSED_REPLY;
    }
    const { id, record } = checked;
    const yesNo = offersYesNo(record.choices);
    const reply = parseReply(line);
    let index: number | null = null;
    if (reply.kind === 'number') index = reply.value;
    else if (reply.kind === 'yes' && yesNo) index = 1;
    else if (reply.kind === 'no' && (yesNo || offersNoAlone(record.choices))) index = record.choices.length;
    // A number past the last choice is told the range here, so the only replies the answer path can return with no reason are recorded answers.
    if (index === null || index > record.choices.length) return REPLIES.M20({ highest: record.choices.length });

    const outcome = answerFromChat({
      stateRoot: options.stateRoot,
      identity: options.identity,
      channel: CHANNEL,
      conversation: { id: address, isGroup: false },
      actor,
      actionId: actionIdFor(record.itemId, index),
      text: '',
      delivered: () => true,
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
    if (outcome.value.kind !== 'reply') return null;
    // Only a recorded answer, new or the same one again, spends the reference that carried it.
    if (outcome.value.reason === null && outcome.value.text !== null) burn(id);
    else log(`bots: email answer not recorded: ${outcome.value.reason ?? 'no reason'}`);
    return outcome.value.text;
  };

  /**
   * Take one fetched mail.
   *
   * Every call it makes is synchronous, and the seen record is written before
   * any reply is queued, so a mail read again after a restart is dropped. A
   * throw leaves the mail unseen, and the inbox position is not moved past it,
   * so the next read takes it again.
   */
  const takeMail = (mail: EmailFetched, uidValidity: number): EmailTaken => {
    const messageId = `${uidValidity}:${mail.uid}`;
    if (readSeenRecord(options.stateRoot, options.identity, CHANNEL, messageId) !== null) return { pushed: false, address: null };
    const markSeen = (): void => {
      writeSeenRecord(options.stateRoot, options.identity, { channel: CHANNEL, messageId, requestId: null }, now());
    };
    /** Drop the mail with no reply, logging only the reason. */
    const drop = (reason: string): EmailTaken => {
      log(`bots: email message refused: ${reason}`);
      markSeen();
      return { pushed: false, address: null };
    };

    const read = settings();
    if (!read.ok) throw new Error(`${read.reason}: ${read.detail ?? ''}`);

    if (mail.raw.length > EMAIL_MAX_MESSAGE_BYTES) return drop('email-message-too-large');
    const parsed = parseEmail(mail.raw);
    if (parsed === null) return drop('email-message-malformed');
    const trust = trustEmail(parsed, read.value.authservId);
    // A mail that fails the trust rule is never answered, so a forged sender cannot make the host write to anyone.
    if (!trust.ok) return drop(trust.reason);
    // An automatic reply is never answered, so the host and an autoresponder cannot write to each other forever.
    if (parsed.automatic) return drop('email-auto-submitted');
    const address = trust.address;
    // The channel's own mailbox never answers itself.
    if (address === read.value.address) return drop('email-own-address');
    const line = firstLine(parsed.text);

    const link = resolveLink(options.stateRoot, options.identity, CHANNEL, address, address);
    if (!link.ok) {
      // A damaged links file must not drop a mail, so the mail stays unseen.
      if (link.reason !== 'channel-unlinked') throw new Error(`${link.reason}: ${link.detail ?? ''}`);
      // An unlinked address is told nothing, except the confirmation of a link its own code just made.
      if (line === null || !/^[0-9]{6}$/.test(line)) return drop('channel-unlinked');
      // Six digits with no code waiting guess at nothing, so they are dropped before pairing writes a lockout for
      // the address. A stranger can then add entries to the links file only while the operator holds a code open,
      // and at most as many as that code takes wrong guesses before it is void.
      const links = readLinks(options.stateRoot, options.identity);
      if (!links.ok) throw new Error(`${links.reason}: ${links.detail ?? ''}`);
      const pending = links.value.codes[CHANNEL];
      if (pending === undefined || Date.parse(pending.expiresAt) <= now().getTime()) return drop('channel-unlinked');
      const pair = pairChat({ stateRoot: options.stateRoot, identity: options.identity, channel: CHANNEL, chatId: address, senderId: address, text: line, isGroup: false, now: now() });
      if (!pair.ok) throw new Error(`${pair.reason}: ${pair.detail ?? ''}`);
      markSeen();
      if (pair.value.kind !== 'linked') {
        log(`bots: email link code refused: ${pair.value.kind}`);
        return { pushed: false, address: null };
      }
      log('bots: email address linked');
      queueReply(REPLIES.M10({ actor: pair.value.link.actor }), address, messageId);
      return { pushed: true, address };
    }

    const actor = link.value.actor;
    let replyText: string | null;
    if (line === null) {
      // The address is authenticated and linked, so it is safe to say why a mail with no plain-text answer did nothing.
      log('bots: email message refused: email-body-empty');
      replyText = EMAIL_PLAIN_TEXT_REPLY;
    } else if (parseReply(line).kind === 'chat') {
      // A mail that is not a bare answer asks to start or chat, which the mail tier never grants. The tier
      // check runs before the roster, so the reply is the verb refusal whoever the link names, and nothing
      // is ever queued as a run from here.
      const verdict = mayStartFromChat(options.stateRoot, options.identity, actor, CHANNEL_DESCRIPTORS.email, 'start');
      replyText = verdict === 'roster-missing' ? REPLIES.M17() : verdict === 'not-approver' ? REPLIES.M24({ actor }) : verbRefusedReply({ channel: CHANNEL, verb: 'start' });
    } else {
      replyText = answerMail(parsed, address, actor, line, read.value.referenceKey);
    }

    markSeen();
    queueReply(replyText, address, messageId);
    return { pushed: true, address };
  };

  // ─── the listener ───

  /** Wait, or less when a stop lands first, so a stop never waits out a pause. */
  const pause = async (ms: number): Promise<void> => {
    const ended = new AbortController();
    await Promise.race([sleep(ms, ended.signal), stopGate]);
    ended.abort();
  };

  /** The inbound event the sink is told of, so the listener drains the reply the mail queued. */
  const pushed = (sink: ChannelSink, uid: number, address: string): void => {
    const inbound: ChannelInbound = {
      channel: CHANNEL,
      messageId: String(uid),
      replyToId: null,
      timestampUnixMs: now().getTime(),
      conversation: { id: address, isGroup: false },
      sender: { id: address },
      text: '',
      actionId: null,
      raw: null,
    };
    sink.push(inbound);
  };

  /**
   * Read every mail above the kept position, take each and move the position
   * past it. A first connect, or a mailbox whose UIDVALIDITY changed, starts at
   * the server's next UID, so mail that was there before the channel never
   * answers anything.
   */
  const readInbox = async (client: EmailMailClient, opened: { uidValidity: number; uidNext: number }, sink: ChannelSink): Promise<void> => {
    let position = readEmailMailbox(options.stateRoot, options.identity);
    if (position === null || position.uidValidity !== opened.uidValidity) {
      position = { schemaVersion: 1, uidValidity: opened.uidValidity, lastUid: Math.max(0, opened.uidNext - 1) };
      writeStateFile(emailMailboxFile(options.stateRoot, options.identity), position);
    }
    const fetched = (await client.fetchSince(position.lastUid)).filter((mail) => mail.uid > (position?.lastUid ?? 0)).sort((left, right) => left.uid - right.uid);
    for (const mail of fetched) {
      if (stopped) return;
      const taken = takeMail(mail, opened.uidValidity);
      position = { schemaVersion: 1, uidValidity: opened.uidValidity, lastUid: mail.uid };
      writeStateFile(emailMailboxFile(options.stateRoot, options.identity), position);
      if (taken.pushed && taken.address !== null) pushed(sink, mail.uid, taken.address);
    }
  };

  const start = async (sink: ChannelSink): Promise<void> => {
    // A stop that landed before start leaves nothing to run, so the loop never begins.
    if (stopped) return;
    const factory = options.client;
    if (factory === undefined) {
      log('bots: email listener not started: email-client-missing');
      createListenerHealthWriter({ stateRoot: options.stateRoot, identity: options.identity, channel: CHANNEL, log, now }).halted('email-client-missing');
      return;
    }
    running = true;
    startedAt = now().toISOString();
    const backoff = createListenerBackoff(EMAIL_RECONNECT_MS);
    const health = createListenerHealthWriter({ stateRoot: options.stateRoot, identity: options.identity, channel: CHANNEL, log, now });

    while (!stopped) {
      const read = settings();
      if (!read.ok) {
        health.failed();
        const step = backoff.fail();
        if (step.first) log(`bots: email settings unusable: ${read.reason}`);
        await pause(step.waitMs);
        continue;
      }
      const client = factory(read.value);
      try {
        const opened = await client.connect();
        await readInbox(client, opened, sink);
        health.ok();
        const failures = backoff.succeed();
        if (failures > 0) log(`bots: email recovered after ${failures} failed connects`);

        while (!stopped) {
          const controller = new AbortController();
          const timer = new AbortController();
          idling = controller;
          let woke: 'exists' | 'aborted' | 'reissue';
          try {
            const idle = client.idle(controller.signal);
            // The re-issue timer and a stop both end this IDLE; new mail ends it from the server's side.
            const reissue = Promise.race([sleep(EMAIL_IDLE_REISSUE_MS, timer.signal), stopGate]).then(() => 'reissue' as const);
            woke = await Promise.race([idle, reissue]);
            if (woke === 'reissue') {
              controller.abort();
              await idle;
            }
          } finally {
            // The timer is cleared on every way out, so a wake on new mail leaves no 29-minute wait behind.
            timer.abort();
            controller.abort();
            idling = null;
          }
          if (stopped) break;
          // Every wake reads the inbox, a re-issue too, so a mail the server never announced waits at most one IDLE.
          await readInbox(client, opened, sink);
          health.ok();
        }
      } catch (error: unknown) {
        idling = null;
        if (stopped) break;
        // Only the fault that opens a row is logged, and never with the server's text, which may quote the mailbox.
        health.failed();
        const step = backoff.fail();
        if (step.first) log(`bots: email connection lost${errorCodeOf(error) === null ? '' : ` (${errorCodeOf(error)})`}; reconnecting`);
        await pause(step.waitMs);
      } finally {
        await client.close().catch(() => {});
      }
    }
    running = false;
  };

  const stop = async (): Promise<void> => {
    stopped = true;
    running = false;
    idling?.abort();
    releaseStop();
  };

  return {
    descriptor: (): ChannelDescriptor => CHANNEL_DESCRIPTORS.email,
    declaredCapabilities: (): ChannelCapabilities => CAPABILITY_MATRIX.email,
    status: (): ChannelStatus => ({ running, startedAt }),
    start,
    stop,
    send,
    probe,
    takeMail,
  };
}
