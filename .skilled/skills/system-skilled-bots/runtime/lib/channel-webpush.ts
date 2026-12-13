// ───────────────────────────────────────────────────────────────────
// MODULE: Web Push Channel Transport
// ───────────────────────────────────────────────────────────────────
//
// Web push reaches the operator's phone through a small page the host serves
// and the phone keeps on its home screen, with no chat account and no store
// app. The transport owns three things: the push sender, the subscription
// store and the page server with its answer endpoint.
//
// A push carries a title and a link and nothing else. The push service
// relays an encrypted body it cannot read, but a notice still shows on a lock
// screen, so the prompt's question never rides it: the first line of the
// queued text is the title, and the link opens the page. A prompt's link
// names a random reference, and the page reads the question, the choices and
// their answer tokens through it. Each token is bound by an HMAC to one item
// and one choice and burns only once the answer it carried is recorded, so a
// refused or failed answer costs no other press its token, and a recorded one
// can never be posted twice. The store lock is held only to check a token
// and to burn it, never across the answer call itself, so a slow answer
// cannot hold up a prompt push.
//
// The page server binds loopback only. The operator exposes it through the
// existing HTTPS ingress, so this module never terminates TLS and never
// listens on a public address. An answer passes the same path a chat press
// does: the tier check, the roster check inside the answer call and the
// per-item lock. A device subscribes only with a link code minted on the
// host, which records the roster actor its answers are made as. The code is
// 128 random bits carried in the fragment of the link the host prints, so it
// is never typed and cannot be guessed. A browser sends no fragment, so the
// code is in no request line and no Referer, and the tunnel and the page
// server see it only in the subscribe body. A pasted link does sit in the
// clipboard, and a browser may keep the link in its history, so the code
// works once and lapses after five minutes. A matching
// code always links. A wrong code writes nothing: it counts against one
// in-memory budget for the whole page that bounds load only, so callers on
// the internet cannot grow the shared links file, spend the operator's
// pending code or stop the operator linking.
//
// A push endpoint is chosen by the subscriber, so the host posts only to a
// public https push service: the URL must name a public host, every address
// the name resolves to must be public, and the request goes to the address
// that was checked.
//
// The token key, the VAPID key and the page origin are read from the vault
// inside each call that needs them. Every network call is injected, so a
// test runs against a local fake push service and no test reaches the
// network.

import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { lookup as dnsLookup } from 'node:dns/promises';
import { createServer } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { BlockList, isIP } from 'node:net';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { answerItem } from './answer.js';
import { actionIdFor, answerFromChat } from './channel-approval.js';
import { CHANNEL_OFFLINE, errorCodeOf, isPreConnectCode, SEND_TIMEOUT_MS } from './channel-errors.js';
import { linkKey, linksFile, readLinks } from './channel-link.js';
import { CAPABILITY_MATRIX, CHANNEL_DESCRIPTORS, channelLockFile, checkDeclared, REPLIES, withStateLock } from './channel.js';
import { readNeedsYouItem } from './needs-you.js';
import { WEBPUSH_LISTEN_PORT } from './plist-render.js';
import { resolveSecret } from './secrets.js';
import { channelFolder, writeStateFile } from './state-root.js';
import { encryptPushPayload, fromBase64Url, isPublicKey, toBase64Url, vapidAuthorization, vapidPublicKey } from './webpush-crypto.js';

import type { IncomingMessage, Server, ServerResponse } from 'node:http';

import type { SendErrorWithWait } from './channel-queue.js';
import type {
  ChannelAdapter,
  ChannelCapabilities,
  ChannelDescriptor,
  ChannelOutboundIntent,
  ChannelSendResult,
  ChannelSink,
  ChannelStatus,
} from './channel.js';
import type { SecretStoreOptions } from './secrets.js';

// ───────────────────────────────────────────────────────────────────
// 1. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The only address the page server binds. The operator's HTTPS ingress forwards to it. */
export const WEBPUSH_LISTEN_HOST = '127.0.0.1';


/** The suffix the VAPID private key is stored under, derived from the channel's base secret name. */
export const WEBPUSH_VAPID_SUFFIX = '-vapid';

/** The suffix the page's public https origin is stored under. */
export const WEBPUSH_ORIGIN_SUFFIX = '-origin';

/** The largest answer or prompt body the page server reads. An answer is three short fields. */
export const WEBPUSH_MAX_BODY_BYTES = 1024;

/** The largest subscribe body, which carries a push endpoint URL as well. */
export const WEBPUSH_MAX_SUBSCRIBE_BYTES = 4096;

/**
 * How many wrong link codes the page checks in one window, from every caller
 * together, before it answers the rest with 429 until the window passes. A
 * 128-bit code cannot be guessed at any rate, so this bounds load only, and a
 * matching code links whatever the count.
 */
export const WEBPUSH_SUBSCRIBE_FAILURE_LIMIT = 120;

/** The shape of a web push link code: 128 random bits in base64url, as the host mints it. */
export const WEBPUSH_LINK_CODE_PATTERN = /^[A-Za-z0-9_-]{22}$/;

/** The window the wrong-code budget counts over. */
export const WEBPUSH_SUBSCRIBE_WINDOW_MS = 60_000;

/** How long the page server waits for a request's headers and for its whole body. */
export const WEBPUSH_HEADERS_TIMEOUT_MS = 10_000;
export const WEBPUSH_REQUEST_TIMEOUT_MS = 15_000;

/** The longest title a push carries, in code points. */
export const WEBPUSH_TITLE_MAX = 80;

/** What a prompt's title ends with, because a chat prompt's first line names only the bot and the notice must say why it came. */
export const WEBPUSH_PROMPT_SUFFIX = ': needs your decision';

/** The title a push carries when the queued text has no first line. */
export const WEBPUSH_FALLBACK_TITLE = 'Skilled bots';

/** How long a push service keeps an undelivered notice, in seconds. */
export const WEBPUSH_TTL_SECONDS = 24 * 60 * 60;

/** How long an answer token is kept. The item's own expiry still decides whether an answer counts. */
export const WEBPUSH_TOKEN_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

/** The names a delivery target may give a group of devices: letters, digits, hyphens and underscores, at most 64. */
export const WEBPUSH_CONVERSATION_PATTERN = /^[-_A-Za-z0-9]{1,64}$/;

/** A token: a 16-byte nonce and a 32-byte HMAC, both base64url. */
const TOKEN_PATTERN = /^([-_A-Za-z0-9]{22})\.([-_A-Za-z0-9]{43})$/;

/** A page reference: 16 random bytes, base64url. */
const REF_PATTERN = /^[-_A-Za-z0-9]{22}$/;

/** The hosts a test's fake push service may use over plain http, and only when the test seam allows it. */
const LOOPBACK_HOSTS: readonly string[] = Object.freeze(['127.0.0.1', '[::1]']);

/** Host names that name this machine or a private network rather than a push service. */
const PRIVATE_NAME_SUFFIXES: readonly string[] = Object.freeze(['.localhost', '.local', '.internal', '.home.arpa', '.lan', '.intranet']);

/**
 * The addresses a push may never reach: this host, private and shared
 * networks, link-local, documentation, multicast and reserved ranges, and the
 * IPv6 forms that carry an IPv4 address inside them, because a subscriber
 * chooses the endpoint and a push is a POST from the host.
 */
const BLOCKED_IPV4: BlockList = new BlockList();
const BLOCKED_IPV6: BlockList = new BlockList();
for (const [net, prefix] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24],
  ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const) BLOCKED_IPV4.addSubnet(net, prefix, 'ipv4');
// Kept in a list of its own, because a list holding both families also matches an IPv4 address against the IPv4-mapped IPv6 rules.
for (const [net, prefix] of [
  ['::', 128], ['::1', 128], ['::ffff:0:0', 96], ['::', 96], ['64:ff9b::', 96], ['64:ff9b:1::', 48], ['100::', 64],
  ['2001::', 32], ['2001:db8::', 32], ['2002::', 16], ['fc00::', 7], ['fe80::', 10], ['fec0::', 10], ['ff00::', 8],
] as const) BLOCKED_IPV6.addSubnet(net, prefix, 'ipv6');

/** The page, its script, its style, its manifest and its service worker, each with the type it is served as. */
const ASSETS: Readonly<Record<string, { file: string; type: string }>> = Object.freeze({
  '/': { file: 'index.html', type: 'text/html; charset=utf-8' },
  '/app.js': { file: 'app.js', type: 'text/javascript; charset=utf-8' },
  '/sw.js': { file: 'sw.js', type: 'text/javascript; charset=utf-8' },
  '/style.css': { file: 'style.css', type: 'text/css; charset=utf-8' },
  '/manifest.webmanifest': { file: 'manifest.webmanifest', type: 'application/manifest+json' },
});

/** The policy every response carries: only this origin's own script, style and requests, no frames, no inline code. */
export const WEBPUSH_CONTENT_SECURITY_POLICY =
  "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

/** The folder the page assets ship in. */
const ASSET_FOLDER = fileURLToPath(new URL('../assets/webpush/', import.meta.url));

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/** What one HTTP call to a push service returned, the part of a fetch Response this transport reads. */
export interface WebPushResponseLike {
  status: number;
  headers: { get(name: string): string | null };
}

/** The one fetch call shape this transport makes: a push to one subscription's endpoint. */
export type WebPushFetchLike = (
  url: string,
  init: { method: 'POST'; headers: Record<string, string>; body: Uint8Array; signal?: AbortSignal; redirect: 'manual' },
) => Promise<WebPushResponseLike>;

/** What a probe found. It reads the vault only and makes no network call. */
export type WebPushProbeResult =
  | { ok: true; name: string }
  | { ok: false; kind: 'secret'; reason: string; detail?: string }
  | { ok: false; kind: 'failed'; detail: string };

/** Everything the transport reads from its caller, so it holds no path, no clock and no network of its own. */
export interface WebPushTransportOptions {
  stateRoot: string;
  identity: string;
  checkoutRoot: string;
  /** The vault name of the token key, the channel config entry's secret. The VAPID key and the origin derive from it. */
  secretName: string;
  env?: NodeJS.ProcessEnv;
  resolveEnv?: NodeJS.ProcessEnv;
  /** The Skilled tree a confirmed skill proposal installs into. Absent means the tree this runtime ships in. */
  skilledTree?: string;
  secretOptions?: SecretStoreOptions;
  /** Test seam: the call a push is made with. Absent means a pinned https request to the checked address. */
  fetch?: WebPushFetchLike;
  /** Test seam: how a push host resolves. Defaults to the system resolver, every address. */
  lookup?: (host: string) => Promise<{ address: string; family: number }[]>;
  /** Test seam only: let a fake push service on a loopback literal stand in over plain http. Setup and the CLI never set it. */
  allowLoopbackEndpoints?: boolean;
  now?: () => Date;
  log?: (line: string) => void;
  /** Defaults to WEBPUSH_LISTEN_PORT, the port the ingress points at. A test passes 0. */
  listenPort?: number;
  /** How long one push waits for the push service. Defaults to SEND_TIMEOUT_MS. */
  sendTimeoutMs?: number;
}

/** The web push adapter, with the probe and the bound address a caller reads while it listens. */
export interface WebPushTransport extends ChannelAdapter {
  probe(): Promise<WebPushProbeResult>;
  /** The bound host and port while listening, else null. */
  address(): { host: string; port: number } | null;
}

/** One subscribed device. */
export interface WebPushDevice {
  conversation: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  subscribedAt: string;
}

/** Every subscribed device, keyed by its device id. */
export interface WebPushSubscriptions {
  schemaVersion: 1;
  devices: Record<string, WebPushDevice>;
}

/** The answer tokens one push to one device carries, reached through the page reference its link names. */
export interface WebPushPromptRef {
  itemId: string;
  conversation: string;
  deviceId: string;
  title: string;
  /** The prompt's own text after its title line: the question and the item's context, shown on the page and never pushed. */
  detail: string;
  choices: string[];
  /** Token nonce to the 1-based choice it answers. */
  tokens: Record<string, number>;
  /** The token text of each choice, in choice order, so the page can show it. */
  issued: string[];
  createdAt: string;
  expiresAt: string;
  /** The nonces whose answer was recorded. A recorded token never answers again. */
  used: string[];
}

/** Every open page reference, keyed by the reference. */
export interface WebPushRefs {
  schemaVersion: 1;
  refs: Record<string, WebPushPromptRef>;
}

/** The three stored values one call reads, or the refusal of the first that is missing or unusable. */
type WebPushSettings =
  | { ok: true; tokenKey: string; vapid: string; origin: string }
  | { ok: false; kind: 'secret'; reason: string; detail?: string }
  | { ok: false; kind: 'invalid'; reason: string; detail: string };

/** What one push to one device produced. */
type PushOutcome =
  | { kind: 'sent'; id: string }
  | { kind: 'gone' }
  | { kind: 'error'; error: SendErrorWithWait };

/** The answer the page server writes: a status and a JSON body. */
interface Reply {
  status: number;
  body: Record<string, unknown>;
}

// ───────────────────────────────────────────────────────────────────
// 3. HELPERS
// ───────────────────────────────────────────────────────────────────

/** Read one value as an object, or null when it is not one. */
function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

/** The folder the channel keeps its subscriptions and references in. */
export function webpushFolder(stateRoot: string, identity: string): string {
  return join(channelFolder(stateRoot, identity), 'webpush');
}

/** The subscription store. */
export function subscriptionsFile(stateRoot: string, identity: string): string {
  return join(webpushFolder(stateRoot, identity), 'subscriptions.json');
}

/** The reference store, which holds the issued answer tokens. */
export function refsFile(stateRoot: string, identity: string): string {
  return join(webpushFolder(stateRoot, identity), 'refs.json');
}

/** The lock every write to either store holds. */
function storeLock(stateRoot: string, identity: string): string {
  return join(webpushFolder(stateRoot, identity), 'webpush.lock');
}

/** Read one store file, or the empty store when it does not exist yet. A file that does not parse throws, so it is never overwritten blind. */
function readStore<T>(path: string, empty: T, key: string): T {
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException | null)?.code === 'ENOENT') return empty;
    throw error;
  }
  const parsed = asRecord(JSON.parse(text));
  if (parsed === null || parsed.schemaVersion !== 1 || asRecord(parsed[key]) === null) throw new Error(`webpush-store-invalid: ${path}`);
  return parsed as T;
}

/** Read the subscription store. */
export function readSubscriptions(stateRoot: string, identity: string): WebPushSubscriptions {
  return readStore<WebPushSubscriptions>(subscriptionsFile(stateRoot, identity), { schemaVersion: 1, devices: {} }, 'devices');
}

/** Read the reference store. */
export function readRefs(stateRoot: string, identity: string): WebPushRefs {
  return readStore<WebPushRefs>(refsFile(stateRoot, identity), { schemaVersion: 1, refs: {} }, 'refs');
}

/** The id a device is stored and linked under: a digest of its endpoint, so the endpoint never names a file or a link. */
export function deviceIdFor(endpoint: string): string {
  return createHash('sha256').update(endpoint).digest('hex').slice(0, 32);
}

/**
 * The title one push carries: the first line of the queued text, its
 * whitespace collapsed and cut to WEBPUSH_TITLE_MAX code points. Nothing after
 * the first line is read. A prompt's title says it needs a decision, the one
 * fact about it a lock screen may show.
 */
export function webpushTitle(text: string, prompt = false): string {
  let first = (text.split(/\r?\n/, 1)[0] ?? '').replace(/\s+/g, ' ').trim();
  if (first === '') first = WEBPUSH_FALLBACK_TITLE;
  if (prompt && !first.endsWith(WEBPUSH_PROMPT_SUFFIX)) first = `${first}${WEBPUSH_PROMPT_SUFFIX}`;
  const points = [...first];
  return points.length > WEBPUSH_TITLE_MAX ? `${points.slice(0, WEBPUSH_TITLE_MAX - 1).join('')}…` : first;
}

/**
 * The page origin a stored value names, or the reason it is refused. Only an
 * https origin with no path, user, query or fragment is taken, because the
 * phone opens it on a tap and the service worker only runs on https.
 */
export function webpushOrigin(raw: string): { ok: true; value: string } | { ok: false; detail: string } {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return { ok: false, detail: 'the stored page origin is not a URL' };
  }
  if (url.protocol !== 'https:') return { ok: false, detail: 'the page origin must be https' };
  if (url.username !== '' || url.password !== '' || url.search !== '' || url.hash !== '' || url.pathname !== '/') {
    return { ok: false, detail: 'the page origin must carry no path, user, query or fragment' };
  }
  return { ok: true, value: url.origin };
}

/**
 * The link the host prints for one web push link code. The code rides in the
 * fragment, which a browser never sends in a request line or a Referer, so
 * it reaches the page server only in the subscribe body.
 */
export function webpushLinkUrl(origin: string, code: string): string {
  return `${origin}/#link=${code}`;
}

/**
 * The stored page origin of one web push channel, read from the vault, or the
 * reason it cannot be used.
 */
export function readWebPushOrigin(
  stateRoot: string,
  identity: string,
  secretName: string,
  secretOptions: SecretStoreOptions = {},
): { ok: true; value: string } | { ok: false; reason: string; detail?: string } {
  const secret = resolveSecret(stateRoot, identity, `${secretName}${WEBPUSH_ORIGIN_SUFFIX}`, secretOptions);
  if (!secret.ok) return secret.detail === undefined ? { ok: false, reason: secret.reason } : { ok: false, reason: secret.reason, detail: secret.detail };
  const origin = webpushOrigin(secret.value);
  return origin.ok ? origin : { ok: false, reason: 'webpush-origin-invalid', detail: origin.detail };
}

/**
 * Whether a push endpoint names a public push service by its URL alone: https,
 * no user, and a host that is a DNS name with a dot, never an address literal,
 * localhost or a private-network name. The address it resolves to is checked
 * again at send time, because a name can point anywhere.
 *
 * @param raw - The endpoint a browser handed over.
 * @param allowLoopback - Test seam only: also take plain http to a loopback literal.
 */
export function endpointUsable(raw: string, allowLoopback = false): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.username !== '' || url.password !== '') return false;
  if (allowLoopback && url.protocol === 'http:' && LOOPBACK_HOSTS.includes(url.hostname)) return true;
  if (url.protocol !== 'https:') return false;
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  if (isIP(host.replace(/^\[|\]$/g, '')) !== 0) return false;
  if (host === 'localhost' || !host.includes('.') || PRIVATE_NAME_SUFFIXES.some((suffix) => host.endsWith(suffix))) return false;
  return true;
}

/** Whether one resolved address is a public unicast address a push may reach. */
export function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 0) return false;
  return family === 6 ? !BLOCKED_IPV6.check(address, 'ipv6') : !BLOCKED_IPV4.check(address, 'ipv4');
}

/**
 * Post one push over https to an address already checked, so a name that
 * resolves differently on a second lookup cannot swap in a private address.
 * The certificate is still checked against the endpoint's own host name.
 */
function pinnedPost(
  endpoint: string,
  target: { address: string; family: number },
  init: { headers: Record<string, string>; body: Uint8Array; timeoutMs: number },
): Promise<WebPushResponseLike> {
  const url = new URL(endpoint);
  return new Promise((resolve, reject) => {
    const outgoing = httpsRequest({
      host: url.hostname,
      servername: url.hostname,
      port: url.port === '' ? 443 : Number(url.port),
      path: `${url.pathname}${url.search}`,
      method: 'POST',
      headers: { ...init.headers, 'content-length': String(init.body.length) },
      timeout: init.timeoutMs,
      lookup: (_host, lookupOptions, done) => {
        if ((lookupOptions as { all?: boolean }).all === true) {
          (done as unknown as (error: null, addresses: { address: string; family: number }[]) => void)(null, [target]);
        } else {
          done(null, target.address, target.family);
        }
      },
    }, (incoming) => {
      incoming.resume();
      incoming.on('end', () => resolve({
        status: incoming.statusCode ?? 0,
        headers: { get: (name: string) => {
          const value = incoming.headers[name.toLowerCase()];
          return typeof value === 'string' ? value : null;
        } },
      }));
      incoming.on('error', reject);
    });
    outgoing.on('timeout', () => outgoing.destroy(Object.assign(new Error('push timed out'), { code: 'ETIMEDOUT' })));
    outgoing.on('error', reject);
    outgoing.end(Buffer.from(init.body));
  });
}

/** The HMAC one token carries, over the nonce, the item and the choice, so a token answers only the pair it was issued for. */
function tokenMac(tokenKey: string, nonce: string, itemId: string, choice: number): Buffer {
  return createHmac('sha256', tokenKey).update(`webpush-answer\n${nonce}\n${itemId}\n${choice}`).digest();
}

/**
 * Issue one single-use answer token for one item and one choice.
 *
 * @param tokenKey - The stored token key.
 * @param itemId - The needs-you item the token answers.
 * @param choice - The 1-based choice it answers.
 * @returns The nonce the store keeps and the token text the page posts.
 */
export function issueAnswerToken(tokenKey: string, itemId: string, choice: number): { nonce: string; token: string } {
  const nonce = toBase64Url(randomBytes(16));
  return { nonce, token: `${nonce}.${toBase64Url(tokenMac(tokenKey, nonce, itemId, choice))}` };
}

/**
 * Whether a token's HMAC matches the item and the choice it is posted with,
 * and the nonce it names when it does. The compare is constant-time and runs
 * only on equal lengths, which the pattern already fixes.
 */
export function verifyAnswerToken(tokenKey: string, token: string, itemId: string, choice: number): string | null {
  const match = TOKEN_PATTERN.exec(token);
  if (match === null) return null;
  const given = fromBase64Url(match[2]);
  const expected = tokenMac(tokenKey, match[1], itemId, choice);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  return match[1];
}

// ───────────────────────────────────────────────────────────────────
// 4. TRANSPORT
// ───────────────────────────────────────────────────────────────────

/**
 * Build the web push transport.
 *
 * @param options - The identity, the vault name, the injected fetch and the port.
 * @returns The adapter, whose start serves the page on loopback until stop.
 */
export function createWebPushTransport(options: WebPushTransportOptions): WebPushTransport {
  const allowLoopback = options.allowLoopbackEndpoints === true;
  const resolveHost = options.lookup ?? ((host: string) => dnsLookup(host, { all: true, verbatim: true }));
  const now = options.now ?? (() => new Date());
  const log = options.log ?? ((line: string) => { process.stderr.write(`${line}\n`); });
  const secretOptions = options.secretOptions ?? {};
  const timeoutMs = options.sendTimeoutMs ?? SEND_TIMEOUT_MS;
  const listenPort = options.listenPort ?? WEBPUSH_LISTEN_PORT;

  let running = false;
  let startedAt: string | null = null;
  let server: Server | null = null;
  let bound: { host: string; port: number } | null = null;
  let stopped = false;
  let resolveStop: () => void = () => {};
  const stoppedPromise = new Promise<void>((resolve) => {
    resolveStop = resolve;
  });

  /** Read the token key, the VAPID key and the origin from the vault, in that order. */
  const settings = (): WebPushSettings => {
    const read = (name: string): { ok: true; value: string } | { ok: false; kind: 'secret'; reason: string; detail?: string } => {
      const secret = resolveSecret(options.stateRoot, options.identity, name, secretOptions);
      if (secret.ok) return secret;
      return secret.detail === undefined
        ? { ok: false, kind: 'secret', reason: secret.reason }
        : { ok: false, kind: 'secret', reason: secret.reason, detail: secret.detail };
    };
    const tokenKey = read(options.secretName);
    if (!tokenKey.ok) return tokenKey;
    const vapid = read(`${options.secretName}${WEBPUSH_VAPID_SUFFIX}`);
    if (!vapid.ok) return vapid;
    const origin = read(`${options.secretName}${WEBPUSH_ORIGIN_SUFFIX}`);
    if (!origin.ok) return origin;
    if (tokenKey.value.length < 32) {
      return { ok: false, kind: 'invalid', reason: 'webpush-token-key-invalid', detail: 'the stored token key is shorter than 32 characters' };
    }
    if (vapidPublicKey(vapid.value) === null) {
      return { ok: false, kind: 'invalid', reason: 'webpush-vapid-invalid', detail: 'the stored VAPID key is not a P-256 private key' };
    }
    const base = webpushOrigin(origin.value);
    if (!base.ok) return { ok: false, kind: 'invalid', reason: 'webpush-origin-invalid', detail: base.detail };
    return { ok: true, tokenKey: tokenKey.value, vapid: vapid.value.trim(), origin: base.value };
  };

  const probe = async (): Promise<WebPushProbeResult> => {
    const read = settings();
    if (read.ok) return { ok: true, name: new URL(read.origin).host };
    if (read.kind === 'invalid') return { ok: false, kind: 'failed', detail: `${read.reason}: ${read.detail}` };
    return read.detail === undefined ? { ok: false, kind: 'secret', reason: read.reason } : { ok: false, kind: 'secret', reason: read.reason, detail: read.detail };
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

  /** The devices a push to one group reaches: subscribed to it and still linked, so an unlinked device gets nothing. */
  const devicesFor = (conversation: string): [string, WebPushDevice][] => {
    const links = readLinks(options.stateRoot, options.identity);
    if (!links.ok) return [];
    return Object.entries(readSubscriptions(options.stateRoot, options.identity).devices)
      .filter(([deviceId, device]) => device.conversation === conversation && links.value.links[linkKey('webpush', deviceId)] !== undefined)
      .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0));
  };

  /** Drop one device whose push service said it is gone, so the next send does not try it again. */
  const removeDevice = (deviceId: string): void => {
    try {
      withStateLock(storeLock(options.stateRoot, options.identity), () => {
        const store = readSubscriptions(options.stateRoot, options.identity);
        if (store.devices[deviceId] === undefined) return;
        const devices = { ...store.devices };
        delete devices[deviceId];
        writeStateFile(subscriptionsFile(options.stateRoot, options.identity), { schemaVersion: 1, devices });
      });
      log(`bots: webpush subscription ${deviceId} expired at its push service and was removed`);
    } catch (error: unknown) {
      // The push already failed for this device, so a removal that could not be written is reported and tried again on the next send.
      log(`bots: webpush subscription ${deviceId} expired but was not removed: ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  /** Encrypt and post one notice to one device. */
  const pushOne = async (deviceId: string, device: WebPushDevice, payload: string, vapid: string, origin: string): Promise<PushOutcome> => {
    if (!endpointUsable(device.endpoint, allowLoopback)) {
      return { kind: 'error', error: sendError('webpush-endpoint-refused', `webpush device ${deviceId} has an endpoint that is not a public https push service`, false, false) };
    }
    let body: Buffer;
    try {
      body = encryptPushPayload({ plaintext: Buffer.from(payload, 'utf8'), userAgentPublicKey: fromBase64Url(device.p256dh), authSecret: fromBase64Url(device.auth) });
    } catch (error: unknown) {
      return { kind: 'error', error: sendError('webpush-key-invalid', `webpush device ${deviceId}: ${error instanceof Error ? error.message : String(error)}`, false, false) };
    }
    const authorization = vapidAuthorization({ endpoint: device.endpoint, subject: origin, privateKey: vapid, now: now() });
    if (authorization === null) return { kind: 'error', error: sendError('webpush-vapid-invalid', 'the stored VAPID key is not usable', false, false) };
    const host = new URL(device.endpoint).host;

    const headers = {
      authorization,
      'content-encoding': 'aes128gcm',
      'content-type': 'application/octet-stream',
      ttl: String(WEBPUSH_TTL_SECONDS),
      urgency: 'high',
    };
    const loopbackFake = allowLoopback && new URL(device.endpoint).protocol === 'http:';

    let response: WebPushResponseLike;
    try {
      let target: { address: string; family: number } | null = null;
      if (!loopbackFake) {
        // Every address the name resolves to must be public, and the push then goes to the one checked, so a rebinding name cannot swap it.
        const addresses = await resolveHost(new URL(device.endpoint).hostname);
        const refused = addresses.length === 0 ? '(none)' : addresses.find((entry) => !isPublicAddress(entry.address))?.address;
        if (refused !== undefined) {
          return { kind: 'error', error: sendError('webpush-endpoint-refused', `webpush device ${deviceId} resolves to ${refused}, which is not a public address`, false, false) };
        }
        target = addresses[0];
      }
      const init = { method: 'POST' as const, headers, body, signal: AbortSignal.timeout(timeoutMs), redirect: 'manual' as const };
      if (options.fetch !== undefined) response = await options.fetch(device.endpoint, init);
      else if (target === null) response = await (globalThis.fetch as unknown as WebPushFetchLike)(device.endpoint, init);
      else response = await pinnedPost(device.endpoint, target, { headers, body, timeoutMs });
    } catch (error: unknown) {
      const code = errorCodeOf(error);
      const message = error instanceof Error ? error.message : String(error);
      if (isPreConnectCode(code)) return { kind: 'error', error: sendError(CHANNEL_OFFLINE, `webpush push could not reach ${host}: ${message} (${code})`, false, false) };
      return { kind: 'error', error: sendError('transport-error', `webpush push failed at ${host}: ${message}`, false, true) };
    }
    if (response.status >= 200 && response.status < 300) return { kind: 'sent', id: response.headers.get('location') ?? `webpush-${deviceId}` };
    if (response.status === 404 || response.status === 410) return { kind: 'gone' };
    if (response.status === 429) {
      const error = sendError('rate-limited', `webpush push rate limited with HTTP 429 at ${host}`, true, false);
      const seconds = Number(response.headers.get('retry-after') ?? Number.NaN);
      if (Number.isFinite(seconds) && seconds >= 0) error.retryAfterMs = seconds * 1000;
      return { kind: 'error', error };
    }
    if (response.status >= 500) return { kind: 'error', error: sendError('server-error', `webpush push answered HTTP ${response.status} at ${host}`, false, true) };
    return { kind: 'error', error: sendError('rejected', `webpush push rejected with HTTP ${response.status} at ${host}`, false, false) };
  };

  /**
   * Store one page reference per device for a prompt, each with its own
   * tokens, so an answer is made as the actor of the device that got it.
   */
  const issueRefs = (
    devices: readonly [string, WebPushDevice][],
    intent: ChannelOutboundIntent,
    tokenKey: string,
    title: string,
  ): Map<string, string> => {
    const at = now();
    const byDevice = new Map<string, string>();
    withStateLock(storeLock(options.stateRoot, options.identity), () => {
      const store = readRefs(options.stateRoot, options.identity);
      const refs: Record<string, WebPushPromptRef> = {};
      // An expired reference is dropped on every write, so the store stays bounded.
      for (const [ref, record] of Object.entries(store.refs)) {
        if (Date.parse(record.expiresAt) > at.getTime()) refs[ref] = record;
      }
      const choices = intent.choices ?? [];
      for (const [deviceId] of devices) {
        const ref = toBase64Url(randomBytes(16));
        const tokens: Record<string, number> = {};
        const issued: string[] = [];
        choices.forEach((_choice, index) => {
          const made = issueAnswerToken(tokenKey, intent.itemId as string, index + 1);
          tokens[made.nonce] = index + 1;
          issued.push(made.token);
        });
        refs[ref] = {
          itemId: intent.itemId as string,
          conversation: intent.conversationId,
          deviceId,
          title,
          detail: intent.text.split(/\r?\n/).slice(1).join('\n').trim(),
          choices: [...choices],
          tokens,
          issued,
          createdAt: at.toISOString(),
          expiresAt: new Date(at.getTime() + WEBPUSH_TOKEN_LIFETIME_MS).toISOString(),
          used: [],
        };
        byDevice.set(deviceId, ref);
      }
      writeStateFile(refsFile(options.stateRoot, options.identity), { schemaVersion: 1, refs });
    });
    return byDevice;
  };

  const send = async (intent: ChannelOutboundIntent): Promise<ChannelSendResult> => {
    const refused = checkDeclared('webpush', CAPABILITY_MATRIX.webpush, intent);
    if (refused !== null) return refused;

    if (!WEBPUSH_CONVERSATION_PATTERN.test(intent.conversationId)) {
      return { ok: false, error: sendError('webpush-conversation-invalid', 'a web push group name holds 1 to 64 letters, digits, hyphens or underscores', false, false) };
    }
    const read = settings();
    if (!read.ok) {
      const message = read.detail === undefined ? read.reason : `${read.reason}: ${read.detail}`;
      return { ok: false, error: sendError(read.reason, message, false, false) };
    }

    let devices: [string, WebPushDevice][];
    try {
      devices = devicesFor(intent.conversationId);
    } catch (error: unknown) {
      return { ok: false, error: sendError('webpush-store-invalid', error instanceof Error ? error.message : String(error), false, false) };
    }
    if (devices.length === 0) {
      return { ok: false, error: sendError('webpush-no-subscription', `no linked device is subscribed to web push group ${intent.conversationId}; subscribe one on the page`, false, false) };
    }

    const title = webpushTitle(intent.text, intent.kind === 'buttons');
    let refs = new Map<string, string>();
    if (intent.kind === 'buttons' && intent.itemId !== null) {
      try {
        refs = issueRefs(devices, intent, read.tokenKey, title);
      } catch (error: unknown) {
        // Nothing was pushed yet, so a store that cannot be written fails the entry before any device is reached.
        return { ok: false, error: sendError('webpush-store-invalid', error instanceof Error ? error.message : String(error), false, false) };
      }
    }

    const sent: string[] = [];
    let gone = 0;
    let failure: SendErrorWithWait | null = null;
    for (const [deviceId, device] of devices) {
      const ref = refs.get(deviceId);
      // The notice is a title and a link and nothing else, so the push service and a lock screen see no question and no token.
      const payload = JSON.stringify({ title, url: ref === undefined ? `${read.origin}/` : `${read.origin}/#${ref}` });
      const outcome = await pushOne(deviceId, device, payload, read.vapid, read.origin);
      if (outcome.kind === 'sent') sent.push(outcome.id);
      else if (outcome.kind === 'gone') {
        gone += 1;
        removeDevice(deviceId);
      } else if (failure === null || outcome.error.sentBeforeError) failure = outcome.error;
    }

    if (sent.length > 0) return { ok: true, receipt: { platformMessageIds: sent, primaryPlatformMessageId: sent[0] } };
    if (failure !== null) return { ok: false, error: failure };
    return { ok: false, error: sendError('webpush-subscription-gone', `every device of web push group ${intent.conversationId} expired (${gone}); subscribe again on the page`, false, false) };
  };

  // ─── the page server ───

  /** Whether the item a reference names already holds an answer, so its page has nothing left to ask. */
  const answered = (itemId: string): boolean => {
    const item = readNeedsYouItem(options.stateRoot, options.identity, itemId);
    return item.ok && item.value.answer !== null;
  };

  /** The answer a prompt reference reads: the title, the question, the choices and their tokens, or that it is gone. */
  const promptView = (ref: unknown): Reply => {
    if (typeof ref !== 'string' || !REF_PATTERN.test(ref)) return { status: 400, body: { error: 'webpush-ref-invalid' } };
    const record = readRefs(options.stateRoot, options.identity).refs[ref];
    if (record === undefined || Date.parse(record.expiresAt) <= now().getTime() || answered(record.itemId)) return { status: 410, body: { error: 'webpush-ref-gone' } };
    return {
      status: 200,
      body: {
        title: record.title,
        detail: record.detail,
        itemId: record.itemId,
        choices: record.choices.map((label, index) => ({ choice: index + 1, label, token: record.issued[index] })),
      },
    };
  };

  /**
   * Take one answer: check the HMAC, then, holding the store lock only for
   * the check, refuse a used or expired token and find the device's linked
   * actor. The press goes to the chat answer path outside the store lock, so
   * a slow answer never holds up a prompt push. Two posts of one token cannot
   * both record an answer: the answer path runs to its end without yielding
   * and only the single listen process serves the page, so a second post is
   * checked after the first burned its token, and the per-item lock inside
   * the answer path settles the item once even across processes. The token
   * burns, under the lock again, only when the path recorded the answer, so a
   * refusal or a failure leaves every token as it was.
   */
  const takeAnswer = (body: Record<string, unknown>): Reply => {
    const { itemId, choice, token } = body;
    if (typeof itemId !== 'string' || itemId === '' || itemId.length > 128 || typeof choice !== 'number' || !Number.isInteger(choice) || choice < 1 || typeof token !== 'string') {
      return { status: 400, body: { error: 'webpush-answer-malformed' } };
    }
    const read = settings();
    if (!read.ok) {
      log(`bots: webpush answer not taken: ${read.reason}`);
      return { status: 503, body: { error: 'webpush-unavailable' } };
    }
    const nonce = verifyAnswerToken(read.tokenKey, token, itemId, choice);
    if (nonce === null) {
      log('bots: webpush answer refused: webpush-token-forged');
      return { status: 403, body: { error: 'webpush-token-forged' } };
    }

    const checked = withStateLock(storeLock(options.stateRoot, options.identity), (): { ok: true; conversation: string; actor: string } | { ok: false; reply: Reply } => {
      const store = readRefs(options.stateRoot, options.identity);
      const found = Object.values(store.refs).find((record) => record.tokens[nonce] !== undefined);
      if (found === undefined) return { ok: false, reply: { status: 410, body: { error: 'webpush-token-expired' } } };
      if (found.itemId !== itemId || found.tokens[nonce] !== choice) return { ok: false, reply: { status: 403, body: { error: 'webpush-token-forged' } } };
      if (found.used.includes(nonce)) return { ok: false, reply: { status: 409, body: { error: 'webpush-token-replayed' } } };
      if (Date.parse(found.expiresAt) <= now().getTime()) return { ok: false, reply: { status: 410, body: { error: 'webpush-token-expired' } } };
      const links = readLinks(options.stateRoot, options.identity);
      const link = links.ok ? links.value.links[linkKey('webpush', found.deviceId)] : undefined;
      if (link === undefined) return { ok: false, reply: { status: 403, body: { error: 'channel-unlinked' } } };
      return { ok: true, conversation: found.conversation, actor: link.actor };
    });

    let reply: Reply;
    if (!checked.ok) {
      reply = checked.reply;
    } else {
      const { conversation, actor } = checked;
      const outcome = answerFromChat({
        stateRoot: options.stateRoot,
        identity: options.identity,
        channel: 'webpush',
        conversation: { id: conversation, isGroup: false },
        actor,
        actionId: actionIdFor(itemId, choice),
        text: '',
        delivered: () => true,
        answer: ({ itemId: answeredId, text }) => {
          const result = answerItem({
            checkoutRoot: options.checkoutRoot,
            skilledTree: options.skilledTree,
            itemId: answeredId,
            text,
            env: options.env,
            resolveEnv: options.resolveEnv,
            actor,
            surface: 'channel:webpush',
            now: now(),
          });
          return result.ok
            ? { ok: true, value: { status: result.value.status, itemId: result.value.itemId } }
            : { ok: false, reason: result.reason, ...(result.detail !== undefined ? { detail: result.detail } : {}) };
        },
        now: now(),
      });
      if (!outcome.ok) {
        reply = { status: 500, body: { error: outcome.reason } };
      } else if (outcome.value.kind !== 'reply') {
        reply = { status: 400, body: { error: 'webpush-answer-malformed' } };
      } else {
        // Only a recorded answer, new or the same one again, spends the token that carried it.
        if (outcome.value.reason === null && outcome.value.text !== null) {
          withStateLock(storeLock(options.stateRoot, options.identity), () => {
            const store = readRefs(options.stateRoot, options.identity);
            const entry = Object.entries(store.refs).find(([, record]) => record.tokens[nonce] !== undefined);
            if (entry === undefined || entry[1].used.includes(nonce)) return;
            const [ref, found] = entry;
            writeStateFile(refsFile(options.stateRoot, options.identity), { schemaVersion: 1, refs: { ...store.refs, [ref]: { ...found, used: [...found.used, nonce] } } });
          });
        }
        reply = { status: 200, body: { reply: outcome.value.text, reason: outcome.value.reason } };
      }
    }
    if (reply.status !== 200) log(`bots: webpush answer refused: ${String(reply.body.error)}`);
    return reply;
  };

  // Wrong link codes in the current window, for every caller together, kept in memory so nothing a caller sends grows a file.
  const subscribeFailures: number[] = [];

  /** Count one wrong link code against the page's window. */
  const subscribeFailed = (): void => {
    subscribeFailures.push(now().getTime());
  };

  /** Whether the page has spent its wrong-code budget for this window. */
  const subscribeThrottled = (): boolean => {
    const since = now().getTime() - WEBPUSH_SUBSCRIBE_WINDOW_MS;
    while (subscribeFailures.length > 0 && subscribeFailures[0] <= since) subscribeFailures.shift();
    return subscribeFailures.length >= WEBPUSH_SUBSCRIBE_FAILURE_LIMIT;
  };

  /**
   * Subscribe one device with the link code minted on the host. The code
   * links the device to the actor who minted it and is spent only by a match.
   * The code is compared first, in constant time, so a matching code always
   * links, however many wrong ones came before it. Only a wrong code meets the
   * in-memory budget, which bounds load and nothing else, and it writes
   * nothing, so a stream of guesses cannot grow the shared links file or use
   * up the operator's code. A code of any other shape, such as a six-digit
   * chat code, is refused before the links file is read. The subscription is
   * written before the link and removed again if the link write fails, so a
   * device is never linked with nothing to push to.
   */
  const subscribe = (body: Record<string, unknown>): Reply => {
    const { conversation, code, subscription } = body;
    const sub = asRecord(subscription);
    const keys = asRecord(sub?.keys);
    if (typeof conversation !== 'string' || !WEBPUSH_CONVERSATION_PATTERN.test(conversation) || typeof code !== 'string' || sub === null || keys === null) {
      return { status: 400, body: { error: 'webpush-subscribe-malformed' } };
    }
    if (!WEBPUSH_LINK_CODE_PATTERN.test(code)) {
      return { status: 400, body: { error: 'webpush-code-invalid', reply: 'Open the link bots channel link webpush prints on the host, or paste it here.' } };
    }
    const { endpoint } = sub;
    const { p256dh, auth } = keys;
    if (typeof endpoint !== 'string' || endpoint.length > 2048 || !endpointUsable(endpoint, allowLoopback) || typeof p256dh !== 'string' || typeof auth !== 'string') {
      return { status: 400, body: { error: 'webpush-subscribe-malformed' } };
    }
    if (!isPublicKey(fromBase64Url(p256dh)) || fromBase64Url(auth).length !== 16) return { status: 400, body: { error: 'webpush-subscribe-malformed' } };

    const deviceId = deviceIdFor(endpoint);
    const linked = withStateLock(channelLockFile(options.stateRoot, options.identity, 'links'), (): Reply => {
      const read = readLinks(options.stateRoot, options.identity);
      if (!read.ok) return { status: 500, body: { error: read.reason } };
      const pending = read.value.codes.webpush;
      const given = Buffer.from(code);
      const match = pending !== undefined
        && Date.parse(pending.expiresAt) > now().getTime()
        && given.length === pending.code.length
        && timingSafeEqual(given, Buffer.from(pending.code));
      if (!match || pending === undefined) {
        if (subscribeThrottled()) return { status: 429, body: { error: 'webpush-subscribe-throttled', reply: 'Too many wrong codes on this page. Wait a minute and try again.' } };
        subscribeFailed();
        return { status: 403, body: { error: 'channel-wrong-code', reply: 'That code did not match a current link code. Run bots channel link webpush on the host for a new link.' } };
      }

      const before = readSubscriptions(options.stateRoot, options.identity).devices[deviceId];
      const writeDevices = (change: (devices: Record<string, WebPushDevice>) => void): void => {
        withStateLock(storeLock(options.stateRoot, options.identity), () => {
          const devices = { ...readSubscriptions(options.stateRoot, options.identity).devices };
          change(devices);
          writeStateFile(subscriptionsFile(options.stateRoot, options.identity), { schemaVersion: 1, devices });
        });
      };
      writeDevices((devices) => {
        devices[deviceId] = { conversation, endpoint, p256dh, auth, subscribedAt: now().toISOString() };
      });
      try {
        const codes = { ...read.value.codes };
        delete codes.webpush;
        const links = { ...read.value.links, [linkKey('webpush', deviceId)]: { channel: 'webpush' as const, chatId: deviceId, senderId: deviceId, actor: pending.actor, linkedAt: now().toISOString() } };
        writeStateFile(linksFile(options.stateRoot, options.identity), { schemaVersion: 1, links, codes, lockouts: read.value.lockouts });
      } catch (error: unknown) {
        writeDevices((devices) => {
          if (before === undefined) delete devices[deviceId];
          else devices[deviceId] = before;
        });
        throw error;
      }
      return { status: 200, body: { reply: REPLIES.M10({ actor: pending.actor }) } };
    });
    if (linked.status === 200) log(`bots: webpush device ${deviceId} subscribed to ${conversation}`);
    return linked;
  };

  /** Write one response with the headers every answer carries. */
  const respond = (response: ServerResponse, status: number, type: string, body: string | Buffer, extra: Record<string, string> = {}): void => {
    response.writeHead(status, {
      ...extra,
      'content-type': type,
      'content-security-policy': WEBPUSH_CONTENT_SECURITY_POLICY,
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'no-referrer',
      'cache-control': 'no-store',
    });
    response.end(body);
  };

  /** Read one body up to a bound. The read stops as soon as the bound is passed, so the caller can close the connection instead of draining it. */
  const readBody = (request: IncomingMessage, limit: number): Promise<{ over: boolean; body: Buffer }> =>
    new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];
      let bytes = 0;
      const onData = (chunk: Buffer): void => {
        bytes += chunk.length;
        if (bytes > limit) {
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

  /**
   * The Host values the page answers: the stored origin's host and the
   * loopback address it is bound to. Any other name reached this socket by a
   * DNS rebinding trick or a misrouted proxy, so it is refused.
   */
  const allowedHosts = (): Set<string> => {
    const hosts = new Set<string>();
    if (bound !== null) hosts.add(`${bound.host}:${bound.port}`);
    const read = settings();
    if (read.ok) hosts.add(new URL(read.origin).host.toLowerCase());
    return hosts;
  };

  const handle = async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    const method = request.method ?? '';
    const path = new URL(request.url ?? '/', 'http://page.invalid').pathname;
    if (!allowedHosts().has((request.headers.host ?? '').toLowerCase())) {
      respond(response, 421, 'application/json', JSON.stringify({ error: 'webpush-host-refused' }));
      return;
    }

    if (method === 'GET') {
      if (path === '/api/key') {
        const read = settings();
        if (!read.ok) {
          respond(response, 503, 'application/json', JSON.stringify({ error: 'webpush-unavailable' }));
          return;
        }
        respond(response, 200, 'application/json', JSON.stringify({ publicKey: toBase64Url(vapidPublicKey(read.vapid) as Buffer) }));
        return;
      }
      const asset = ASSETS[path];
      if (asset === undefined) {
        respond(response, 404, 'text/plain; charset=utf-8', 'not found');
        return;
      }
      respond(response, 200, asset.type, readFileSync(join(ASSET_FOLDER, asset.file)));
      return;
    }
    if (method !== 'POST') {
      respond(response, 405, 'text/plain; charset=utf-8', 'method not allowed');
      return;
    }
    const routes: Record<string, { limit: number; take: (body: Record<string, unknown>) => Reply }> = {
      '/api/answer': { limit: WEBPUSH_MAX_BODY_BYTES, take: takeAnswer },
      '/api/prompt': { limit: WEBPUSH_MAX_BODY_BYTES, take: (body) => promptView(body.ref) },
      '/api/subscribe': { limit: WEBPUSH_MAX_SUBSCRIBE_BYTES, take: subscribe },
    };
    const route = routes[path];
    if (route === undefined) {
      respond(response, 404, 'application/json', JSON.stringify({ error: 'not-found' }));
      return;
    }
    // A JSON content type cannot come from a plain cross-site form, so a page elsewhere cannot post here without a preflight.
    if (!(request.headers['content-type'] ?? '').toLowerCase().startsWith('application/json')) {
      respond(response, 415, 'application/json', JSON.stringify({ error: 'webpush-body-malformed' }));
      return;
    }
    const read = await readBody(request, route.limit);
    if (read.over) {
      log(`bots: webpush body over ${route.limit} bytes refused`);
      // The connection closes once the answer is out, so a slow endless body cannot hold it open.
      response.once('finish', () => request.destroy());
      respond(response, 413, 'application/json', JSON.stringify({ error: 'webpush-body-too-large' }), { connection: 'close' });
      return;
    }
    let parsed: Record<string, unknown> | null;
    try {
      parsed = asRecord(JSON.parse(read.body.toString('utf8')));
    } catch {
      parsed = null;
    }
    if (parsed === null) {
      respond(response, 400, 'application/json', JSON.stringify({ error: 'webpush-body-malformed' }));
      return;
    }
    const reply = route.take(parsed);
    respond(response, reply.status, 'application/json', JSON.stringify(reply.body));
  };

  /** A throw answers 500 and is logged without the body, so a token never reaches a log. */
  const handler = (request: IncomingMessage, response: ServerResponse): void => {
    handle(request, response).catch((error: unknown) => {
      log(`bots: webpush request not taken: ${error instanceof Error ? error.message : String(error)}`);
      if (!response.headersSent) response.writeHead(500);
      response.end();
    });
  };

  // ─── the listener ───

  const start = async (_sink: ChannelSink): Promise<void> => {
    if (stopped) return;
    running = true;
    startedAt = now().toISOString();
    const created = createServer(handler);
    created.headersTimeout = WEBPUSH_HEADERS_TIMEOUT_MS;
    created.requestTimeout = WEBPUSH_REQUEST_TIMEOUT_MS;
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
        created.listen(listenPort, WEBPUSH_LISTEN_HOST);
      });
    } catch (error: unknown) {
      running = false;
      server = null;
      throw error;
    }
    const address = created.address();
    bound = typeof address === 'object' && address !== null ? { host: address.address, port: address.port } : { host: WEBPUSH_LISTEN_HOST, port: listenPort };
    log(`bots: webpush page listening on ${bound.host}:${bound.port}`);

    await stoppedPromise;

    created.closeAllConnections();
    await new Promise<void>((resolve) => {
      created.close(() => resolve());
    });
    server = null;
    bound = null;
    running = false;
  };

  const stop = async (): Promise<void> => {
    stopped = true;
    resolveStop();
  };

  return {
    descriptor: (): ChannelDescriptor => CHANNEL_DESCRIPTORS.webpush,
    declaredCapabilities: (): ChannelCapabilities => CAPABILITY_MATRIX.webpush,
    status: (): ChannelStatus => ({ running: running && server !== null, startedAt }),
    start,
    stop,
    send,
    probe,
    address: () => bound,
  };
}
