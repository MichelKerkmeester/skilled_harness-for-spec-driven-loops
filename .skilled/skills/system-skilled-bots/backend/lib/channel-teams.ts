// ───────────────────────────────────────────────────────────────────
// MODULE: Microsoft Teams Channel Transport
// ───────────────────────────────────────────────────────────────────
//
// `bots channel listen teams` runs this transport. Teams delivers a chat only
// to a hosted HTTPS endpoint registered with an Azure bot, so the listener
// binds loopback and the host's own ingress, a named tunnel or a TLS proxy,
// is the public side. This module never opens a port a network can reach.
//
// Every inbound call carries a Bot Framework token. Its signature is checked
// against Microsoft's published signing keys, then its issuer, audience and
// lifetime, before any byte of the body is parsed, so anyone who finds the
// endpoint can post nothing that reaches the answer path. A missing, malformed
// and forged token all answer the same 401 with an empty body. The keys are
// cached and fetched again only for an unknown key id, at most once a minute,
// so a flood of forged tokens cannot turn the listener into a key fetcher.
//
// A reply goes out proactively: the service address and the conversation each
// inbound activity names are kept, and a send posts to that address with an
// app token from the tenant's login endpoint. A prompt is an Adaptive Card
// whose buttons post back as a message carrying the press, and an answered
// prompt's card is replaced in place by one with the answer line and no
// buttons.
//
// A typed line that starts a run is stored in its chat's conversation before
// it is queued, and the drain renders that conversation when the run starts,
// so a follow-up is answered with the earlier lines in view.

import { createHash, createPublicKey, verify } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';

import { answerItem } from './answer.js';
import { actionIdFor, answerFromChat, notApproverReply } from './channel-approval.js';
import { CHANNEL_OFFLINE, errorCodeOf, isPreConnectCode, SEND_TIMEOUT_MS } from './channel-errors.js';
import { mayStartFromChat, pairChat, resolveLink } from './channel-link.js';
import { chatTarget, enqueueChannel, listQueueEntries, replyKey } from './channel-queue.js';
import { CAPABILITY_MATRIX, CHANNEL_DESCRIPTORS, checkDeclared, createChatPacer, createListenerHealthWriter, cursorParts, drawnButtonLabels, landedUnrecorded, readSeenRecord, redactToken, REPLIES, RUN_RECEIPT_REPLY, verbRefusedReply, writeSeenRecord } from './channel.js';
import { addressedBot, channelConversationId, CHAT_SOURCE, cleanMessageText, removeConversation, RESET_REPLY, resetCommand, storeChannelMessage } from './conversation.js';
import { TEAMS_LISTEN_PORT } from './plist-render.js';
import { enqueueFromCheckout } from './request-queue.js';
import { resolveSecret } from './secrets.js';
import { channelFolder, ensureChannelState, identityStatePaths, writeStateFile } from './state-root.js';

import type { KeyObject } from 'node:crypto';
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

/** The host the listener binds. Loopback only, because the host's ingress is the public side. */
export const TEAMS_LISTEN_HOST = '127.0.0.1';

// The port is named beside the WhatsApp one, so the installer can reserve it without loading this transport.
export { TEAMS_LISTEN_PORT };

/** The one path the listener answers, the messaging endpoint path the Azure bot registration names. */
export const TEAMS_WEBHOOK_PATH = '/api/messages';

/** The most bytes one activity may carry, counted as they arrive because a declared length is not trusted. */
export const TEAMS_MAX_BODY_BYTES = 256 * 1024;

/** The issuer every token the Bot Connector signs carries. */
export const BOT_FRAMEWORK_ISSUER = 'https://api.botframework.com';

/** The document that names where the Bot Connector's signing keys are published. */
export const BOT_FRAMEWORK_OPENID_URL = 'https://login.botframework.com/v1/.well-known/openidconfiguration';

/**
 * The hosts a reply may be posted to, exactly. Teams names its service
 * address per region and cloud: `smba.trafficmanager.net` with a region path
 * in the public cloud, and one `smba.infra` host each for GCC, GCC High and
 * DoD. The signed claim already binds the address, and this list is the
 * second guard, so a broken claim check still sends the app token to no
 * other host.
 */
export const TEAMS_SERVICE_HOSTS: readonly string[] = Object.freeze([
  'smba.trafficmanager.net',
  'smba.infra.gcc.teams.microsoft.com',
  'smba.infra.gov.teams.microsoft.us',
  'smba.infra.dod.teams.microsoft.us',
]);

/** The domains whose subdomains a reply may be posted to: the Bot Connector's own and Teams' public and government domains. */
export const TEAMS_SERVICE_DOMAINS: readonly string[] = Object.freeze(['.botframework.com', '.teams.microsoft.com', '.teams.microsoft.us']);

/** The hosts a signing key set may be read from, so a metadata document can point the keys nowhere else. */
export const TEAMS_KEY_HOSTS: readonly string[] = Object.freeze(['login.botframework.com']);

/** The login host an app token for a send is asked from. */
export const TEAMS_LOGIN_BASE = 'https://login.microsoftonline.com';

/** The scope an app token for the Bot Connector carries. */
export const BOT_FRAMEWORK_SCOPE = 'https://api.botframework.com/.default';

/** The channel id Teams stamps on every activity, and the endorsement its signing keys carry. */
export const TEAMS_CHANNEL_ID = 'msteams';

/** How far a token's lifetime may be off this host's clock, the allowance Microsoft names for the Bot Connector. */
export const TEAMS_CLOCK_SKEW_MS = 5 * 60_000;

/** The least time between two key fetches, so unknown key ids cannot make the listener fetch on every call. */
export const TEAMS_KEY_REFRESH_MS = 60_000;

/** How long a fetched key set is trusted before the next unknown or stale read fetches it again. */
export const TEAMS_KEY_MAX_AGE_MS = 24 * 60 * 60 * 1000;

/** How long before its stated expiry an app token is fetched again, so a send never carries one that lapses in flight. */
export const TEAMS_TOKEN_MARGIN_MS = 5 * 60_000;

/** The suffix of the app id, the audience every inbound token must name and the client a send logs in as. */
export const TEAMS_APP_ID_SUFFIX = '-app-id';

/** The suffix of the tenant id, the single tenant the bot is registered in. */
export const TEAMS_TENANT_ID_SUFFIX = '-tenant-id';

/** The field of a card button's data that carries the press, so a submit is told apart from any other card value. */
export const TEAMS_CARD_ACTION_FIELD = 'skilledAction';

/** The content type an Adaptive Card attachment carries. */
export const ADAPTIVE_CARD_CONTENT_TYPE = 'application/vnd.microsoft.card.adaptive';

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

/** The fetch call shapes this transport makes: a key read, a token request, a post and an update. */
export type FetchLike = (
  url: string,
  init: { method: 'GET' | 'POST' | 'PUT'; headers: Record<string, string>; body?: string; signal?: AbortSignal; redirect?: 'error' },
) => Promise<FetchResponseLike>;

/** What a start probe found, so the listen verb prints one line and picks one exit. */
export type ProbeResult = { ok: true; name: string } | { ok: false; kind: 'secret'; reason: string; detail?: string };

// ───────────────────────────────────────────────────────────────────
// 3. TYPES
// ───────────────────────────────────────────────────────────────────

/** Everything the transport reads from its caller, so it holds no path, no clock and no network of its own. */
export interface TeamsTransportOptions {
  stateRoot: string;
  identity: string;
  checkoutRoot: string;
  /** The vault name of the app password, and the base of the two derived names. */
  secretName: string;
  env?: NodeJS.ProcessEnv;
  resolveEnv?: NodeJS.ProcessEnv;
  /** The Skilled tree a confirmed skill proposal installs into. Absent means the tree this runtime ships in. */
  skilledTree?: string;
  secretOptions?: SecretStoreOptions;
  /** The fetch every key read, token request and send uses. It defaults to the global fetch. */
  fetch?: FetchLike;
  now?: () => Date;
  /** The wait the pacer sleeps through. A test passes one that returns at once. */
  sleep?: (ms: number) => Promise<void>;
  log?: (line: string) => void;
  /** Defaults to TEAMS_LISTEN_PORT. A test passes 0, so it binds an ephemeral port and never the fixed one. */
  listenPort?: number;
  /** Defaults to BOT_FRAMEWORK_OPENID_URL. A test points it at a local key server. */
  openIdMetadataUrl?: string;
  /** Defaults to TEAMS_LOGIN_BASE with trailing slashes trimmed. */
  loginBase?: string;
  /** How long one call waits for the provider. Defaults to SEND_TIMEOUT_MS. */
  sendTimeoutMs?: number;
  /** Defaults to the platform parser. A test passes a spy, so a refused body proves it was never read. */
  parseJson?: (text: string) => unknown;
  /**
   * Tests only: also take plain http to 127.0.0.1 as a service address and a
   * key set address, so a loopback fake can stand where Microsoft stands. The
   * CLI never passes it, so a running listener takes https to Microsoft's
   * hosts alone.
   */
  testLoopback?: boolean;
}

/** The Teams adapter, with the probe and the bound address a caller reads while it listens. */
export interface TeamsTransport extends ChannelAdapter {
  /** Resolve the three secrets in order. It makes no network call and binds nothing. */
  probe(): Promise<ProbeResult>;
  /** The bound host and port while listening, else null. */
  address(): { host: string; port: number } | null;
}

/** Where a send to one conversation goes, kept from the last activity that conversation sent. */
export interface TeamsConversationRef {
  schemaVersion: 1;
  conversationId: string;
  /** The Bot Connector address the activity came through, the one a reply is posted to. */
  serviceUrl: string;
  isGroup: boolean;
  tenantId: string | null;
  updatedAt: string;
}

/** One signing key the Bot Connector published, with the channels it may sign for. */
export interface TeamsSigningKey {
  kid: string;
  key: KeyObject;
  /** The channel ids the key is endorsed for, or null when it names none. */
  endorsements: readonly string[] | null;
}

/** Why a token was refused. Logged on this host only, never told to the caller. */
export type TokenRefusal = 'missing' | 'malformed' | 'algorithm' | 'unknown-key' | 'signature' | 'issuer' | 'audience' | 'expired' | 'not-yet-valid';

/** What one token check found. */
export type TokenCheck =
  | { ok: true; claims: Record<string, unknown>; endorsements: readonly string[] | null }
  | { ok: false; reason: TokenRefusal };

/** The channel name every record this transport writes carries. */
const CHANNEL: ConfiguredChannel = 'teams';

/** One inbound event the pipeline takes, normalised from the provider's own shape. */
interface InboundEvent {
  /** The seen-record id: the conversation and the activity id, because an activity id is unique only inside its conversation. */
  messageId: string;
  chatId: string;
  isGroup: boolean;
  senderId: string;
  text: string;
  /** The card button's action id on a press, null on a typed line. */
  actionId: string | null;
  timestampUnixMs: number;
  raw: unknown;
}

/** What one body read produced, and whether it passed the size bound. */
interface BodyRead {
  over: boolean;
  body: Buffer;
}

/** What one Bot Connector or login call produced, before it is turned into a send error. */
type CallResult =
  | { kind: 'ok'; status: number; body: Record<string, unknown> }
  | { kind: 'transport'; message: string; code: string | null }
  | { kind: 'unreadable'; status: number; retryAfterMs: number | null }
  | { kind: 'refused'; status: number; retryAfterMs: number | null; detail: string | null; code: string | null };

/** What one Bot Connector call produced when it did not succeed. */
type CallFailure = Exclude<CallResult, { kind: 'ok' }>;

// ───────────────────────────────────────────────────────────────────
// 4. TOKEN CHECK
// ───────────────────────────────────────────────────────────────────

/** Read one JSON value as an object, or null when it is not one. */
function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

/** Read one base64url segment as a JSON object, or null when it is not one. */
function segmentJson(segment: string): Record<string, unknown> | null {
  try {
    return asRecord(JSON.parse(Buffer.from(segment, 'base64url').toString('utf8')));
  } catch {
    return null;
  }
}

/**
 * Check one Authorization header against the Bot Connector's rules.
 *
 * The signature is checked before any claim is read, so a claim in a token
 * no published key signed is never trusted. Only RS256 is accepted, so a
 * token that names another algorithm, `none` included, is refused before a
 * key is looked up.
 *
 * @param header - The Authorization header as received.
 * @param input - The app id the audience must name, the key lookup and the instant to judge the lifetime at.
 * @returns The claims and the key's endorsements, or the reason the token was refused.
 */
export async function checkBotToken(
  header: string | string[] | undefined,
  input: { appId: string; findKey: (kid: string) => Promise<TeamsSigningKey | null>; now: Date },
): Promise<TokenCheck> {
  if (typeof header !== 'string' || header.trim() === '') return { ok: false, reason: 'missing' };
  const match = /^Bearer ([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/.exec(header.trim());
  if (match === null) return { ok: false, reason: 'malformed' };
  const [, head, body, signature] = match;

  const joseHeader = segmentJson(head);
  if (joseHeader === null || typeof joseHeader.kid !== 'string' || joseHeader.kid === '') return { ok: false, reason: 'malformed' };
  if (joseHeader.alg !== 'RS256') return { ok: false, reason: 'algorithm' };

  const key = await input.findKey(joseHeader.kid);
  if (key === null) return { ok: false, reason: 'unknown-key' };

  let signed: boolean;
  try {
    signed = verify('sha256', Buffer.from(`${head}.${body}`), key.key, Buffer.from(signature, 'base64url'));
  } catch {
    signed = false;
  }
  if (!signed) return { ok: false, reason: 'signature' };

  const claims = segmentJson(body);
  if (claims === null) return { ok: false, reason: 'malformed' };
  if (claims.iss !== BOT_FRAMEWORK_ISSUER) return { ok: false, reason: 'issuer' };
  const audience = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (input.appId === '' || !audience.includes(input.appId)) return { ok: false, reason: 'audience' };

  const at = input.now.getTime();
  if (typeof claims.exp !== 'number' || at > claims.exp * 1000 + TEAMS_CLOCK_SKEW_MS) return { ok: false, reason: 'expired' };
  if (claims.nbf !== undefined && (typeof claims.nbf !== 'number' || at < claims.nbf * 1000 - TEAMS_CLOCK_SKEW_MS)) {
    return { ok: false, reason: 'not-yet-valid' };
  }
  return { ok: true, claims, endorsements: key.endorsements };
}

/**
 * Read the signing keys one published key set holds. A key that is not an RSA
 * key with a key id, or that does not import, is skipped rather than failing
 * the whole set.
 */
function keysOf(document: unknown): Map<string, TeamsSigningKey> {
  const keys = new Map<string, TeamsSigningKey>();
  const list = asRecord(document)?.keys;
  if (!Array.isArray(list)) return keys;
  for (const raw of list) {
    const jwk = asRecord(raw);
    if (jwk === null || jwk.kty !== 'RSA' || typeof jwk.kid !== 'string' || typeof jwk.n !== 'string' || typeof jwk.e !== 'string') continue;
    try {
      const key = createPublicKey({ key: { kty: 'RSA', n: jwk.n, e: jwk.e }, format: 'jwk' });
      const endorsements = Array.isArray(jwk.endorsements) ? jwk.endorsements.filter((entry): entry is string => typeof entry === 'string') : null;
      keys.set(jwk.kid, { kid: jwk.kid, key, endorsements });
    } catch {
      // A key that does not import signs nothing this host accepts.
    }
  }
  return keys;
}

// ───────────────────────────────────────────────────────────────────
// 5. CONVERSATION REFERENCES
// ───────────────────────────────────────────────────────────────────

/** The file of one conversation's reference. The conversation id is hashed, so no provider id reaches a path. Creates nothing. */
export function teamsConversationFile(stateRoot: string, identity: string, conversationId: string): string {
  return join(channelFolder(stateRoot, identity), 'teams-conversations', `${createHash('sha256').update(conversationId).digest('hex')}.json`);
}

/**
 * Read where a send to one conversation goes.
 *
 * @returns The reference, or null when none is kept or the file does not hold one.
 */
export function readTeamsConversation(stateRoot: string, identity: string, conversationId: string): TeamsConversationRef | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(teamsConversationFile(stateRoot, identity, conversationId), 'utf8'));
  } catch {
    return null;
  }
  const record = asRecord(parsed);
  if (record === null || record.conversationId !== conversationId || typeof record.serviceUrl !== 'string') return null;
  return {
    schemaVersion: 1,
    conversationId,
    serviceUrl: record.serviceUrl,
    isGroup: record.isGroup === true,
    tenantId: typeof record.tenantId === 'string' ? record.tenantId : null,
    updatedAt: typeof record.updatedAt === 'string' ? record.updatedAt : '',
  };
}

/**
 * Keep where a send to one conversation goes. The latest activity wins,
 * because the Bot Connector may move a conversation to another service
 * address and the newest one is the address that answers.
 */
export function recordTeamsConversation(
  stateRoot: string,
  identity: string,
  ref: { conversationId: string; serviceUrl: string; isGroup: boolean; tenantId: string | null },
  now: Date,
): void {
  const stored = readTeamsConversation(stateRoot, identity, ref.conversationId);
  if (stored !== null && stored.serviceUrl === ref.serviceUrl && stored.isGroup === ref.isGroup && stored.tenantId === ref.tenantId) return;
  ensureChannelState(stateRoot, identity);
  const record: TeamsConversationRef = { schemaVersion: 1, ...ref, updatedAt: now.toISOString() };
  writeStateFile(teamsConversationFile(stateRoot, identity, ref.conversationId), record);
}

/**
 * Whether an address is https on the default port to one of the allowed
 * hosts or a subdomain of one of the allowed domains, with no credentials in
 * it. Plain http to 127.0.0.1 passes only when the caller says it is a test.
 */
function hostAllowed(value: string, hosts: readonly string[], domains: readonly string[], loopback: boolean): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.username !== '' || url.password !== '') return false;
  if (url.protocol === 'https:') {
    const host = url.hostname.toLowerCase();
    return url.port === '' && (hosts.includes(host) || domains.some((domain) => host.endsWith(domain)));
  }
  return loopback && url.protocol === 'http:' && url.hostname === '127.0.0.1';
}

/**
 * Whether a service address is one a reply may be posted to: https to a
 * Microsoft Bot Connector or Teams host.
 *
 * @param value - The address an activity or a kept reference names.
 * @param loopback - Tests only: also take plain http to 127.0.0.1.
 */
export function serviceUrlAllowed(value: string, loopback = false): boolean {
  return hostAllowed(value, TEAMS_SERVICE_HOSTS, TEAMS_SERVICE_DOMAINS, loopback);
}

/**
 * Whether a key set address is one signing keys may be read from: https to
 * Microsoft's Bot Framework login host.
 *
 * @param value - The `jwks_uri` the metadata document names.
 * @param loopback - Tests only: also take plain http to 127.0.0.1.
 */
export function keySetUrlAllowed(value: string, loopback = false): boolean {
  return hostAllowed(value, TEAMS_KEY_HOSTS, [], loopback);
}

// ───────────────────────────────────────────────────────────────────
// 6. CARDS
// ───────────────────────────────────────────────────────────────────

/**
 * The Adaptive Card one prompt is drawn as: its text, then one submit button
 * per choice whose data carries the press. The fallback text numbers the
 * choices, so a client that cannot draw the card still shows what each
 * number means.
 */
export function promptCard(text: string, itemId: string, labels: readonly string[]): Record<string, unknown> {
  return {
    type: 'AdaptiveCard',
    $schema: 'http://adaptivecards.io/schemas/adaptive-card.json',
    version: '1.4',
    body: [{ type: 'TextBlock', text, wrap: true }],
    actions: labels.map((title, index) => ({
      type: 'Action.Submit',
      title,
      data: { [TEAMS_CARD_ACTION_FIELD]: actionIdFor(itemId, index + 1) },
    })),
    fallbackText: [text, '', ...labels].join('\n'),
  };
}

/** The card an answered prompt is replaced by: the same text and the answer line, with no button left to press. */
export function answeredCard(text: string): Record<string, unknown> {
  return {
    type: 'AdaptiveCard',
    $schema: 'http://adaptivecards.io/schemas/adaptive-card.json',
    version: '1.4',
    body: [{ type: 'TextBlock', text, wrap: true }],
    fallbackText: text,
  };
}

/** One message activity that carries one card. */
function cardActivity(card: Record<string, unknown>): Record<string, unknown> {
  return { type: 'message', attachments: [{ contentType: ADAPTIVE_CARD_CONTENT_TYPE, content: card }] };
}

/** One plain text message activity. */
function textActivity(text: string): Record<string, unknown> {
  return { type: 'message', text, textFormat: 'plain' };
}

/**
 * Cut one text into the parts a message may carry, each at most the
 * descriptor's limit in code points, so a character outside the basic plane
 * is never split. An empty text is one empty part, because a send of nothing
 * still has to produce a receipt.
 */
function chunkText(text: string): string[] {
  const limit = CHANNEL_DESCRIPTORS.teams.chunkLimit;
  const points = [...text];
  if (points.length === 0) return [''];
  const chunks: string[] = [];
  for (let start = 0; start < points.length; start += limit) chunks.push(points.slice(start, start + limit).join(''));
  return chunks;
}

/** A typed line with the bot's own mention taken out, because a group message names the bot before the text. */
function withoutMentions(text: string): string {
  return text.replace(/<at>[^<]*<\/at>/g, '').trim();
}

// ───────────────────────────────────────────────────────────────────
// 7. THE TRANSPORT
// ───────────────────────────────────────────────────────────────────

/**
 * Read one request body as bytes, counting them as they arrive.
 *
 * A declared length is not trusted, because a caller controls it. Once the
 * count passes the bound the read stops at once and the rest is never taken,
 * so the caller can cut the connection rather than let a stranger stream
 * into it.
 */
function readBody(request: IncomingMessage): Promise<BodyRead> {
  return new Promise<BodyRead>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let bytes = 0;
    const onData = (chunk: Buffer): void => {
      bytes += chunk.length;
      if (bytes > TEAMS_MAX_BODY_BYTES) {
        request.removeListener('data', onData);
        request.pause();
        resolve({ over: true, body: Buffer.alloc(0) });
        return;
      }
      chunks.push(chunk);
    };
    request.on('data', onData);
    request.on('end', () => resolve({ over: false, body: Buffer.concat(chunks) }));
    request.on('error', reject);
  });
}

/**
 * Build the Teams transport.
 *
 * Every effect is injected, so a test drives the whole webhook, the key set,
 * the inbound pipeline and the whole send with no network and no clock. The
 * transport holds only what a running listener owns: the sink, the server, the
 * key cache, the app token and whether it is running.
 */
export function createTeamsTransport(options: TeamsTransportOptions): TeamsTransport {
  const listenPort = options.listenPort ?? TEAMS_LISTEN_PORT;
  const metadataUrl = options.openIdMetadataUrl ?? BOT_FRAMEWORK_OPENID_URL;
  const loginBase = (options.loginBase ?? TEAMS_LOGIN_BASE).replace(/\/+$/, '');
  const fetchImpl = options.fetch ?? (globalThis.fetch as unknown as FetchLike);
  const now = options.now ?? (() => new Date());
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const log = options.log ?? ((line: string) => { process.stderr.write(`${line}\n`); });
  const health = createListenerHealthWriter({ stateRoot: options.stateRoot, identity: options.identity, channel: CHANNEL, log, now });
  const secretOptions = options.secretOptions ?? {};
  const parseJson = options.parseJson ?? ((text: string) => JSON.parse(text));
  const loopback = options.testLoopback === true;
  const sendTimeoutMs = options.sendTimeoutMs ?? SEND_TIMEOUT_MS;
  // One pacer per transport, so the parts of one message and the next message to the same conversation share one spacing.
  const pacer = createChatPacer(CHANNEL_DESCRIPTORS.teams, { sleep, now });
  const keyFile = join(channelFolder(options.stateRoot, options.identity), 'teams-keys.json');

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

  // ─── the key set ───

  let keys: Map<string, TeamsSigningKey> | null = null;
  let keysFetchedAt = 0;
  let keysLoaded = false;
  let lastKeyFetch = Number.NEGATIVE_INFINITY;
  let keyFetch: Promise<void> | null = null;

  /** Read the key set a previous listener kept, once, so a restart with the key server down still checks tokens. */
  const loadKeys = (): void => {
    if (keysLoaded) return;
    keysLoaded = true;
    try {
      const kept = asRecord(JSON.parse(readFileSync(keyFile, 'utf8')));
      const at = typeof kept?.fetchedAt === 'string' ? Date.parse(kept.fetchedAt) : Number.NaN;
      const found = keysOf(kept);
      if (found.size > 0 && Number.isFinite(at)) {
        keys = found;
        keysFetchedAt = at;
      }
    } catch {
      // No kept set is the first start, and the first token fetches one.
    }
  };

  /** One GET read as JSON, or null when the call failed in any way. The platform parser reads it, because the injected one stands for the webhook's alone. */
  const getJson = async (url: string): Promise<unknown> => {
    try {
      // A redirect is refused, so the pinned addresses are the only ones read.
      const response = await fetchImpl(url, { method: 'GET', headers: { accept: 'application/json' }, signal: AbortSignal.timeout(sendTimeoutMs), redirect: 'error' });
      if (response.status < 200 || response.status >= 300) return null;
      return JSON.parse(await response.text()) as unknown;
    } catch {
      return null;
    }
  };

  /**
   * Fetch the published key set again, at most once a minute.
   *
   * A fetch that fails, or that names no usable key, keeps the cached set, so
   * a key server that is down never stops tokens signed with a known key.
   * Concurrent callers share one fetch.
   */
  const refreshKeys = async (): Promise<void> => {
    if (keyFetch !== null) return keyFetch;
    const at = now().getTime();
    if (at - lastKeyFetch < TEAMS_KEY_REFRESH_MS) return;
    lastKeyFetch = at;
    keyFetch = (async () => {
      const metadata = asRecord(await getJson(metadataUrl));
      const jwksUri = metadata?.jwks_uri;
      if (typeof jwksUri !== 'string' || jwksUri === '') {
        log('bots: teams signing keys not fetched: the metadata named no key set');
        return;
      }
      // The keys come only from Microsoft's login host, whatever the metadata names.
      if (!keySetUrlAllowed(jwksUri, loopback)) {
        log('bots: teams signing keys not fetched: the metadata named a key set off the allowed hosts');
        return;
      }
      const document = await getJson(jwksUri);
      const found = keysOf(document);
      if (found.size === 0) {
        log('bots: teams signing keys not fetched: the key set held no usable key');
        return;
      }
      keys = found;
      keysFetchedAt = at;
      try {
        ensureChannelState(options.stateRoot, options.identity);
        writeStateFile(keyFile, { schemaVersion: 1, fetchedAt: new Date(at).toISOString(), keys: asRecord(document)?.keys ?? [] });
      } catch {
        // The set is still held in memory, and the next fetch writes it again.
      }
    })().finally(() => {
      keyFetch = null;
    });
    return keyFetch;
  };

  /** The key one token names, fetching the set again when the id is unknown or the set is old. */
  const findKey = async (kid: string): Promise<TeamsSigningKey | null> => {
    loadKeys();
    const stale = keys === null || now().getTime() - keysFetchedAt > TEAMS_KEY_MAX_AGE_MS;
    if (stale || keys?.has(kid) !== true) await refreshKeys();
    return keys?.get(kid) ?? null;
  };

  // ─── the probe ───

  const probe = async (): Promise<ProbeResult> => {
    let appId = '';
    for (const name of [options.secretName, `${options.secretName}${TEAMS_APP_ID_SUFFIX}`, `${options.secretName}${TEAMS_TENANT_ID_SUFFIX}`]) {
      const secret = resolveSecret(options.stateRoot, options.identity, name, secretOptions);
      if (!secret.ok) {
        return secret.detail === undefined
          ? { ok: false, kind: 'secret', reason: secret.reason }
          : { ok: false, kind: 'secret', reason: secret.reason, detail: secret.detail };
      }
      if (name.endsWith(TEAMS_APP_ID_SUFFIX)) appId = secret.value;
    }
    return { ok: true, name: appId };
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

  // ─── the inbound pipeline ───

  /**
   * Take one inbound event.
   *
   * Every call it makes is synchronous, so the provider is acknowledged only
   * after it returns and a throw leaves the event unacknowledged for a later
   * redelivery. The steps run in this order and no other.
   */
  const takeEvent = (event: InboundEvent, target: ChannelSink): { emitted: boolean } => {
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

    // P4. A linked chat reaches the answer path, which owns the reply grammar, the press, the roster and the per-item lock.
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

    // P6. The seen record is written before the provider is told the event was taken.
    markSeen(event.messageId, requestId);

    // P7. A reply that cannot be queued is logged and never thrown, because the seen record is already written.
    queueReply(replyText, event);

    // P8. Only an event that reached the answer path is emitted.
    target.push(inbound);
    return { emitted: true };
  };

  // ─── the activity ───

  /**
   * Take one activity whose token already passed.
   *
   * Only a Teams message from the tenant the bot is registered in reaches the
   * pipeline. Every other activity, a member added or a typing notice, is
   * acknowledged and dropped. A throw propagates, so the activity answers 500
   * and the Bot Connector may post it again.
   */
  const takeActivity = (activity: Record<string, unknown>, tenantId: string): void => {
    if (activity.channelId !== TEAMS_CHANNEL_ID || activity.type !== 'message') return;
    const conversation = asRecord(activity.conversation);
    const from = asRecord(activity.from);
    const conversationId = conversation?.id;
    const senderId = from?.id;
    if (typeof conversationId !== 'string' || conversationId === '' || typeof senderId !== 'string' || senderId === '') return;
    if (typeof activity.id !== 'string' || activity.id === '') return;

    // A single-tenant bot serves one tenant, so an activity from another one is not this host's business.
    const activityTenant = asRecord(asRecord(activity.channelData)?.tenant)?.id ?? conversation?.tenantId;
    // An activity that names no tenant cannot be shown to come from this one, so it is dropped too.
    if (typeof activityTenant !== 'string' || activityTenant !== tenantId) {
      log('bots: teams activity dropped: not from the registered tenant');
      return;
    }

    const isGroup = typeof conversation?.conversationType === 'string' ? conversation.conversationType !== 'personal' : conversation?.isGroup === true;
    recordTeamsConversation(
      options.stateRoot,
      options.identity,
      { conversationId, serviceUrl: String(activity.serviceUrl), isGroup, tenantId: activityTenant },
      now(),
    );

    // A card button posts a message whose value carries the press and whose text is empty.
    const pressed = asRecord(activity.value)?.[TEAMS_CARD_ACTION_FIELD];
    const actionId = typeof pressed === 'string' && pressed !== '' ? pressed : null;
    const text = actionId === null && typeof activity.text === 'string' ? withoutMentions(activity.text) : '';
    // A message with neither text nor a press, an attachment alone, carries nothing this transport takes.
    if (actionId === null && text === '') return;

    const stamp = typeof activity.timestamp === 'string' ? Date.parse(activity.timestamp) : Number.NaN;
    takeEvent(
      {
        messageId: `${conversationId}|${activity.id}`,
        chatId: conversationId,
        isGroup,
        senderId,
        text,
        actionId,
        timestampUnixMs: Number.isFinite(stamp) ? stamp : now().getTime(),
        raw: activity,
      },
      sink,
    );
  };

  // ─── the handler ───

  /** Answer one request with one status and an empty body. */
  const answer = (response: ServerResponse, status: number): void => {
    response.writeHead(status);
    response.end();
  };

  /** Resolve one secret this listener needs, logging the reason when it cannot. */
  const listenerSecret = (suffix: string): string | null => {
    const secret = resolveSecret(options.stateRoot, options.identity, `${options.secretName}${suffix}`, secretOptions);
    if (secret.ok) return secret.value;
    log(`bots: teams ${secret.reason}`);
    return null;
  };

  // The app id and the tenant are read once and kept, so a flood of strangers' calls never reaches the vault, which on a Mac spawns a keychain program per read.
  const secretsIndex = join(identityStatePaths(options.stateRoot, options.identity).secrets, 'index.json');
  let keptIds: { stamp: string; value: { appId: string; tenantId: string } | null } | null = null;

  /**
   * The app id and the tenant id, from memory while the vault's index is
   * unchanged. Every store and every removal rewrites the index, so a setup
   * rerun or a rotated value is read again on the next call, and a value that
   * could not be read is not asked for again until the index changes.
   */
  const listenerIds = (): { appId: string; tenantId: string } | null => {
    let stamp: string;
    try {
      const stat = statSync(secretsIndex);
      stamp = `${stat.mtimeMs}:${stat.size}`;
    } catch {
      stamp = 'absent';
    }
    if (keptIds !== null && keptIds.stamp === stamp) return keptIds.value;
    const appId = listenerSecret(TEAMS_APP_ID_SUFFIX);
    const tenantId = listenerSecret(TEAMS_TENANT_ID_SUFFIX);
    keptIds = { stamp, value: appId === null || tenantId === null ? null : { appId, tenantId } };
    return keptIds.value;
  };

  /**
   * Serve one request.
   *
   * The order is the whole point. The size bound runs before any secret is
   * read, the token runs before the body is parsed, and the activity's own
   * service address must be the one the token was issued for before it
   * reaches the pipeline.
   */
  const handle = async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    const path = new URL(request.url ?? '/', `http://${TEAMS_LISTEN_HOST}`).pathname;
    if (path !== TEAMS_WEBHOOK_PATH) {
      answer(response, 404);
      return;
    }
    if ((request.method ?? '') !== 'POST') {
      answer(response, 405);
      return;
    }

    const read = await readBody(request);
    if (read.over) {
      // The rest of the body is never read, so the connection is closed once the 413 is written.
      log('bots: teams body over 256 KiB refused');
      response.writeHead(413, { connection: 'close' });
      response.end(() => request.destroy());
      return;
    }

    const ids = listenerIds();
    if (ids === null) {
      answer(response, 500);
      return;
    }
    const { appId, tenantId } = ids;

    // No byte of the body reaches the parser before this check passed.
    const token = await checkBotToken(request.headers.authorization, { appId, findKey, now: now() });
    if (!token.ok) {
      log(`bots: teams channel-token refused: ${token.reason}`);
      answer(response, 401);
      return;
    }

    let parsed: unknown;
    try {
      parsed = parseJson(read.body.toString('utf8'));
    } catch {
      log('bots: teams body not read');
      answer(response, 400);
      return;
    }
    const activity = asRecord(parsed);
    if (activity === null) {
      log('bots: teams body not read');
      answer(response, 400);
      return;
    }

    // A token is issued for one service address, so an activity that names another was not sent by the service the token names.
    const serviceUrl = activity.serviceUrl;
    if (typeof serviceUrl !== 'string' || serviceUrl !== token.claims.serviceUrl || !serviceUrlAllowed(serviceUrl, loopback)) {
      log('bots: teams channel-token refused: service address');
      answer(response, 401);
      return;
    }
    // A key endorsed for named channels signs only for those, so a key for another channel cannot vouch for a Teams activity.
    if (token.endorsements !== null && (typeof activity.channelId !== 'string' || !token.endorsements.includes(activity.channelId))) {
      log('bots: teams channel-token refused: endorsement');
      answer(response, 401);
      return;
    }

    takeActivity(activity, tenantId);

    // The 200 follows the seen record, so an activity the service posts again is cheap and one already taken is dropped.
    answer(response, 200);
  };

  /**
   * The server's request listener.
   *
   * A throw answers 500 and is logged, so an activity that could not be taken
   * is posted again rather than silently lost. A response whose headers
   * already went out is only ended, because its status can no longer change.
   */
  const handler = (request: IncomingMessage, response: ServerResponse): void => {
    handle(request, response).catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      log(`bots: teams activity not taken: ${message}`);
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
    // A caller that sends its headers or its body slowly is cut off, so one stranger cannot hold a socket for minutes.
    created.headersTimeout = 10_000;
    created.requestTimeout = 30_000;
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
        created.listen(listenPort, TEAMS_LISTEN_HOST);
      });
    } catch (error: unknown) {
      health.failed();
      running = false;
      server = null;
      throw error;
    }

    const bound = created.address();
    const port = typeof bound === 'object' && bound !== null ? bound.port : listenPort;
    log(`bots: teams listening on ${TEAMS_LISTEN_HOST}:${port}${TEAMS_WEBHOOK_PATH}`);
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

  let appToken: { value: string; expiresAt: number } | null = null;

  /** One call read as JSON, with the wait a refusal named. The body is always read as text first, so an unreadable body is told apart from a refusal. */
  const call = async (url: string, method: 'POST' | 'PUT', headers: Record<string, string>, body: string): Promise<CallResult> => {
    let response: FetchResponseLike;
    try {
      response = await fetchImpl(url, { method, headers, body, signal: AbortSignal.timeout(sendTimeoutMs), redirect: 'error' });
    } catch (error: unknown) {
      return { kind: 'transport', message: error instanceof Error ? error.message : String(error), code: errorCodeOf(error) };
    }

    const header = response.headers.get('retry-after');
    const seconds = header === null || header.trim() === '' ? Number.NaN : Number(header);
    const retryAfterMs = Number.isFinite(seconds) ? seconds * 1000 : null;

    let text: string;
    try {
      text = await response.text();
    } catch {
      return { kind: 'unreadable', status: response.status, retryAfterMs };
    }

    if (response.status >= 200 && response.status < 300) {
      if (text.trim() === '') return { kind: 'ok', status: response.status, body: {} };
      let parsed: unknown;
      try {
        parsed = parseJson(text);
      } catch {
        return { kind: 'unreadable', status: response.status, retryAfterMs };
      }
      const record = asRecord(parsed);
      return record === null ? { kind: 'unreadable', status: response.status, retryAfterMs } : { kind: 'ok', status: response.status, body: record };
    }

    let detail: string | null = null;
    let code: string | null = null;
    try {
      const error = asRecord(asRecord(parseJson(text))?.error);
      const parts = [error?.code, error?.message].filter((part) => typeof part === 'string' && part !== '');
      if (parts.length > 0) detail = parts.join(' ');
      if (typeof error?.code === 'string' && error.code !== '') code = error.code;
    } catch {
      detail = null;
    }
    return { kind: 'refused', status: response.status, retryAfterMs, detail, code };
  };

  /** The error a send reports before any post was made: nothing reached Teams, so the queue may keep the entry. */
  const unsent = (kind: string, message: string, retryable: boolean): SendErrorWithWait => ({
    kind,
    message,
    unsupported: false,
    retryable,
    sentBeforeError: false,
  });

  /**
   * An app token for the Bot Connector, from the cache while it has more than
   * the margin left, else from the tenant's login endpoint.
   *
   * A failure here happens before any post, so it never reads as one that may
   * have landed. A host that cannot reach the login endpoint at all is
   * offline. A refused credential is not retried, because it fails the same
   * way until the operator replaces it.
   */
  const accessToken = async (appId: string, password: string, tenantId: string): Promise<{ ok: true; value: string } | { ok: false; error: SendErrorWithWait }> => {
    const at = now().getTime();
    if (appToken !== null && appToken.expiresAt - TEAMS_TOKEN_MARGIN_MS > at) return { ok: true, value: appToken.value };

    const form = new URLSearchParams({ grant_type: 'client_credentials', client_id: appId, client_secret: password, scope: BOT_FRAMEWORK_SCOPE });
    const result = await call(`${loginBase}/${encodeURIComponent(tenantId)}/oauth2/v2.0/token`, 'POST', { 'content-type': 'application/x-www-form-urlencoded' }, form.toString());
    if (result.kind === 'transport') {
      const message = redactToken(`Teams app token request failed: ${result.message}`, password);
      if (isPreConnectCode(result.code)) return { ok: false, error: unsent(CHANNEL_OFFLINE, `${message} (${result.code})`, false) };
      return { ok: false, error: unsent('teams-token-unavailable', message, true) };
    }
    if (result.kind === 'ok') {
      const value = result.body.access_token;
      const lifetime = Number(result.body.expires_in);
      if (typeof value === 'string' && value !== '' && Number.isFinite(lifetime) && lifetime > 0) {
        appToken = { value, expiresAt: at + lifetime * 1000 };
        return { ok: true, value };
      }
      return { ok: false, error: unsent('teams-token-unavailable', 'Teams app token response named no token', true) };
    }
    if (result.status === 429 || result.status >= 500 || result.kind === 'unreadable') {
      const error = unsent('teams-token-unavailable', `Teams app token request answered HTTP ${result.status}`, true);
      if (result.retryAfterMs !== null) error.retryAfterMs = result.retryAfterMs;
      return { ok: false, error };
    }
    const detail = result.detail === null ? '' : `: ${redactToken(result.detail, password)}`;
    return { ok: false, error: unsent('teams-token-refused', `Teams refused the app credentials with HTTP ${result.status}${detail}: check secrets ${options.secretName}, ${options.secretName}${TEAMS_APP_ID_SUFFIX} and ${options.secretName}${TEAMS_TENANT_ID_SUFFIX}`, false) };
  };

  /**
   * The error one failed post reports.
   *
   * A transport error, a timeout, a server error and an unreadable body each
   * mean Teams may have taken the message, so each sets sentBeforeError and is
   * never repeated, even where Microsoft suggests a retry, because a repeat
   * could post a prompt twice. The one exception is a pre-connect failure
   * before any part landed: nothing left the host, so the queue keeps the
   * entry. A 429 and a 412 are the refusals Microsoft names as transient, and
   * both mean the message was not taken, so both are retried. Every other
   * refusal sets sentBeforeError to whether an earlier part of the same text
   * already landed that no cursor recorded.
   */
  const postError = (result: CallFailure, bearer: string, landed: boolean, what: string): SendErrorWithWait => {
    const failed = (kind: string, message: string, retryable: boolean, sentBeforeError: boolean): SendErrorWithWait => ({
      kind,
      message: redactToken(message, bearer),
      unsupported: false,
      retryable,
      sentBeforeError,
    });

    if (result.kind === 'transport') {
      if (!landed && isPreConnectCode(result.code)) return failed(CHANNEL_OFFLINE, `Teams ${what} could not reach the Bot Connector: ${result.message} (${result.code})`, false, false);
      return failed('transport-error', `Teams ${what} failed: ${result.message}`, false, true);
    }

    const rejected = `Teams ${what} rejected with HTTP ${result.status}`;
    if (result.status === 429 || result.status === 412) {
      const error = failed('rate-limited', rejected, true, landed);
      if (result.retryAfterMs !== null) error.retryAfterMs = result.retryAfterMs;
      return error;
    }
    if (result.status === 408 || result.status >= 500) return failed('server-error', rejected, false, true);
    if (result.kind === 'unreadable') {
      if (result.status >= 200 && result.status < 300) return failed('unreadable-response', rejected, false, true);
      return failed('rejected', rejected, false, landed);
    }
    // A refused app token is dropped, so the next send asks for a fresh one.
    if (result.status === 401 || result.status === 403) appToken = null;
    const refusal = failed('rejected', result.detail === null ? rejected : `${rejected}: ${result.detail}`, false, landed);
    // Only a 400 the Bot Connector explains in its JSON error refuses the activity itself, its card or its text, and posts nothing, so only that one lets the part fall to its fallback. A proxy's page in front of it does not.
    if (!landed && result.status === 400 && result.code !== null) refusal.formRefused = true;
    return refusal;
  };

  const send = async (intent: ChannelOutboundIntent, cursor?: SendCursor): Promise<ChannelSendResult> => {
    const refused = checkDeclared('teams', CAPABILITY_MATRIX.teams, intent);
    if (refused !== null) return refused;

    // An edit names the activity it replaces, so one with no id ends here before any secret is read.
    if (intent.kind === 'edit' && (typeof intent.editMessageId !== 'string' || intent.editMessageId === '')) {
      return { ok: false, error: unsent('edit-target-missing', 'Teams activity update needs the id of the activity it replaces', false) };
    }

    // A reply goes to the service address the conversation last wrote through, so a conversation that never wrote has none.
    const ref = readTeamsConversation(options.stateRoot, options.identity, intent.conversationId);
    if (ref === null) {
      return { ok: false, error: unsent('teams-conversation-unknown', 'Teams has no service address for this conversation: it must send the bot a message first', false) };
    }
    // The kept address is checked again, so a reference written by hand or by an older build never receives the app token.
    if (!serviceUrlAllowed(ref.serviceUrl, loopback)) {
      return { ok: false, error: unsent('teams-service-url-refused', 'Teams service address for this conversation is not a Microsoft host', false) };
    }

    const secrets: string[] = [];
    for (const name of [options.secretName, `${options.secretName}${TEAMS_APP_ID_SUFFIX}`, `${options.secretName}${TEAMS_TENANT_ID_SUFFIX}`]) {
      const secret = resolveSecret(options.stateRoot, options.identity, name, secretOptions);
      if (!secret.ok) return { ok: false, error: unsent(secret.reason, secret.detail === undefined ? secret.reason : `${secret.reason}: ${secret.detail}`, false) };
      secrets.push(secret.value);
    }
    const [password, appId, tenantId] = secrets;

    const bearer = await accessToken(appId, password, tenantId);
    if (!bearer.ok) return { ok: false, error: bearer.error };
    const headers = { authorization: `Bearer ${bearer.value}`, 'content-type': 'application/json' };
    const activities = `${ref.serviceUrl.replace(/\/+$/, '')}/v3/conversations/${encodeURIComponent(intent.conversationId)}/activities`;

    // An answered prompt is replaced in place: its last part ends with the answer line, and a card loses its buttons.
    if (intent.kind === 'edit' && typeof intent.editMessageId === 'string') {
      const target = intent.editMessageId;
      const parts = chunkText(intent.text);
      const last = parts[parts.length - 1];
      const suffix = typeof intent.editSuffix === 'string' && intent.editSuffix !== '' ? `\n\n${intent.editSuffix}` : '';
      const activity = intent.editForm === 'text' ? textActivity(`${last}${suffix}`) : cardActivity(answeredCard(`${last}${suffix}`));
      // The pacing wait comes first, so the send timeout starts only once the post is allowed.
      await pacer.wait(intent.conversationId, ref.isGroup);
      const result = await call(`${activities}/${encodeURIComponent(target)}`, 'PUT', headers, JSON.stringify({ ...activity, id: target }));
      if (result.kind !== 'ok') return { ok: false, error: postError(result, bearer.value, false, 'activity update') };
      return { ok: true, receipt: { platformMessageIds: [target], primaryPlatformMessageId: target } };
    }

    const itemId = intent.kind === 'buttons' ? intent.itemId : null;
    const labels = itemId !== null && intent.choices !== null ? drawnButtonLabels(intent.choices) : null;
    // A resumed send posts the parts the first send cut.
    const { parts, fromPart } = cursorParts(() => chunkText(intent.text), cursor);

    const platformMessageIds: string[] = [];
    for (let index = fromPart; index < parts.length; index += 1) {
      // The buttons ride the last part, so every earlier part is plain text.
      const activity = labels !== null && itemId !== null && index === parts.length - 1 ? cardActivity(promptCard(parts[index], itemId, labels)) : textActivity(parts[index]);
      await pacer.wait(intent.conversationId, ref.isGroup);
      const result = await call(activities, 'POST', headers, JSON.stringify(activity));
      if (result.kind !== 'ok') return { ok: false, error: postError(result, bearer.value, landedUnrecorded(cursor, platformMessageIds.length), 'activity post') };

      const id = result.body.id;
      if (typeof id !== 'string' || id === '') {
        return { ok: false, error: postError({ kind: 'unreadable', status: result.status, retryAfterMs: null }, bearer.value, true, 'activity post') };
      }
      platformMessageIds.push(id);
      cursor?.landed(index, id);
    }

    return { ok: true, receipt: { platformMessageIds, primaryPlatformMessageId: platformMessageIds[0] } };
  };

  return {
    descriptor: (): ChannelDescriptor => CHANNEL_DESCRIPTORS.teams,
    declaredCapabilities: (): ChannelCapabilities => CAPABILITY_MATRIX.teams,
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
