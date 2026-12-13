// ───────────────────────────────────────────────────────────────────
// MODULE: Teams Channel Transport Tests
// ───────────────────────────────────────────────────────────────────
//
// The Teams transport against local fakes only: an RSA key pair made here
// signs every token, a loopback key server publishes its public half, and a
// loopback Bot Connector stands where Microsoft's service and login endpoint
// stand. No test reaches a network beyond 127.0.0.1, registers an app or uses
// a real credential. A parked run on the stub executor gives a card a prompt
// to answer.

import { createHmac, createSign, generateKeyPairSync } from 'node:crypto';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { writePromptEntry } from '../lib/channel-approval.js';
import { CHANNEL_OFFLINE } from '../lib/channel-errors.js';
import { pairChat, rosterAdd, startLink } from '../lib/channel-link.js';
import { drainQueue, listQueueEntries, replyKey } from '../lib/channel-queue.js';
import { listInbox, queueFolders } from '../lib/request-queue.js';
import {
  BOT_FRAMEWORK_ISSUER,
  BOT_UNKNOWN_REPLY,
  checkBotToken,
  createTeamsTransport,
  serviceUrlAllowed,
  readTeamsConversation,
  recordTeamsConversation,
  TEAMS_CARD_ACTION_FIELD,
  TEAMS_LISTEN_HOST,
  TEAMS_MAX_BODY_BYTES,
} from '../lib/channel-teams.js';
import { readListenerHealthRecord, readSeenRecord, REPLIES, RUN_RECEIPT_REPLY } from '../lib/channel.js';
import { readNeedsYouItem } from '../lib/needs-you.js';
import { runBot } from '../lib/runner.js';
import { setSecret } from '../lib/secrets.js';
import { channelFolder, writeStateFile } from '../lib/state-root.js';
import { temporaryStateRoot } from './channel-support.js';
import { botWorld, IDENTITY, waitFor, writeBot } from './runner-support.js';
import { cleanupTemp } from './support.js';

import type { KeyObject } from 'node:crypto';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import type { DrainHooks } from '../lib/channel-queue.js';
import type { FetchLike, FetchResponseLike, TeamsSigningKey, TeamsTransport, TeamsTransportOptions } from '../lib/channel-teams.js';
import type { ChannelSendError, ChannelSendResult, SendCursor } from '../lib/channel.js';
import type { BotWorld } from './runner-support.js';

const openServers: Server[] = [];

/** Every vault name the transport resolves, so a test counts the reads a flood of strangers' calls makes. */
const { resolvedNames } = vi.hoisted(() => ({ resolvedNames: [] as string[] }));

vi.mock('../lib/secrets.js', async (importOriginal) => {
  const real = await importOriginal<typeof import('../lib/secrets.js')>();
  return {
    ...real,
    resolveSecret: (...args: Parameters<typeof real.resolveSecret>) => {
      resolvedNames.push(args[2]);
      return real.resolveSecret(...args);
    },
  };
});

afterEach(async () => {
  await Promise.all(openServers.splice(0).map((server) => new Promise<void>((resolve) => {
    server.closeAllConnections();
    server.close(() => resolve());
  })));
  cleanupTemp();
});

// ───────────────────────────────────────────────────────────────────
// 1. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The app id every token's audience names, a made-up value. */
const APP_ID = '00000000-0000-4000-8000-0000000a7701';

/** The tenant the bot is registered in, a made-up value. */
const TENANT_ID = '00000000-0000-4000-8000-0000000a7702';

/** The app password the vault holds, distinct so a leak into any message is found by a plain search. */
const APP_CREDENTIAL = 'test-teams-app-credential-7f3c';

/** The app token the fake login endpoint hands out, a made-up value. */
const APP_BEARER = 'test-teams-app-bearer-1';

/** The one-to-one conversation the linked person writes from. */
const CHAT = 'a:1teams-ada-personal';

/** The Teams user id of the linked person. */
const SENDER = '29:1teams-ada';

/** The question a parked run asks, with two options, so a prompt carries a choice block. */
const PARK = 'STUB:decide=Which channel?\nSTUB:option=email\nSTUB:option=chat\n';

/** The signing key the key server publishes, and a second one it never publishes. */
const PUBLISHED = generateKeyPairSync('rsa', { modulusLength: 2048 });
const UNPUBLISHED = generateKeyPairSync('rsa', { modulusLength: 2048 });

// ───────────────────────────────────────────────────────────────────
// 2. THE LOCAL SIGNER AND KEY SERVER
// ───────────────────────────────────────────────────────────────────

/** One base64url segment of a JSON value. */
function segment(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

/** A token signed RS256 by one private key under one key id, the shape the Bot Connector sends. */
function signToken(claims: Record<string, unknown>, options: { kid?: string; key?: KeyObject; alg?: string } = {}): string {
  const head = segment({ alg: options.alg ?? 'RS256', typ: 'JWT', kid: options.kid ?? 'kid-published' });
  const body = segment(claims);
  const signer = createSign('RSA-SHA256');
  signer.update(`${head}.${body}`);
  return `${head}.${body}.${signer.sign(options.key ?? PUBLISHED.privateKey).toString('base64url')}`;
}

/** The claims a genuine token for this bot carries, valid for an hour around the instant given. */
function claimsFor(serviceUrl: string, at = Date.now()): Record<string, unknown> {
  const seconds = Math.floor(at / 1000);
  return { iss: BOT_FRAMEWORK_ISSUER, aud: APP_ID, nbf: seconds - 60, exp: seconds + 3600, serviceUrl };
}

/** One published key as the key set lists it. */
function jwkOf(kid: string, pair: { publicKey: KeyObject }, endorsements: readonly string[] = ['msteams']): Record<string, unknown> {
  const jwk = pair.publicKey.export({ format: 'jwk' });
  return { kty: 'RSA', use: 'sig', kid, n: jwk.n, e: jwk.e, endorsements: [...endorsements] };
}

/** Start one loopback server and hand back its base URL. */
async function serve(handler: (request: IncomingMessage, body: string, response: ServerResponse) => void): Promise<string> {
  const server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on('data', (chunk: Buffer) => chunks.push(chunk));
    request.on('end', () => handler(request, Buffer.concat(chunks).toString('utf8'), response));
  });
  openServers.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const bound = server.address();
  if (bound === null || typeof bound === 'string') throw new Error('the server bound no port');
  return `http://127.0.0.1:${bound.port}`;
}

/** A key server that publishes a set the test can change, can take down, and counts every key set read. */
interface KeyServer {
  metadataUrl: string;
  keys: Array<Record<string, unknown>>;
  down: boolean;
  keyReads: number;
}

async function keyServer(jwksUri?: string): Promise<KeyServer> {
  const state: KeyServer = { metadataUrl: '', keys: [jwkOf('kid-published', PUBLISHED)], down: false, keyReads: 0 };
  const base = await serve((request, _body, response) => {
    if (state.down) {
      response.writeHead(503);
      response.end();
      return;
    }
    response.writeHead(200, { 'content-type': 'application/json' });
    if (request.url === '/openid') {
      response.end(JSON.stringify({ issuer: BOT_FRAMEWORK_ISSUER, jwks_uri: jwksUri ?? `${base}/keys` }));
      return;
    }
    state.keyReads += 1;
    response.end(JSON.stringify({ keys: state.keys }));
  });
  state.metadataUrl = `${base}/openid`;
  return state;
}

/** One request the fake Bot Connector received. */
interface ConnectorCall {
  method: string;
  path: string;
  authorization: string | null;
  body: Record<string, unknown>;
}

/** A Bot Connector and login endpoint on one loopback port, recording every call. */
async function connector(): Promise<{ base: string; calls: ConnectorCall[] }> {
  const calls: ConnectorCall[] = [];
  let posted = 0;
  const base = await serve((request, body, response) => {
    const path = new URL(request.url ?? '/', 'http://127.0.0.1').pathname;
    let parsed: Record<string, unknown> = {};
    try {
      parsed = JSON.parse(body) as Record<string, unknown>;
    } catch {
      parsed = Object.fromEntries(new URLSearchParams(body));
    }
    calls.push({ method: request.method ?? '', path, authorization: request.headers.authorization ?? null, body: parsed });
    response.writeHead(request.method === 'POST' && path.endsWith('/activities') ? 201 : 200, { 'content-type': 'application/json' });
    if (path.endsWith('/oauth2/v2.0/token')) {
      response.end(JSON.stringify({ token_type: 'Bearer', expires_in: 3600, access_token: APP_BEARER }));
      return;
    }
    posted += 1;
    response.end(JSON.stringify({ id: request.method === 'PUT' ? decodeURIComponent(path.slice(path.lastIndexOf('/') + 1)) : `activity-${posted}` }));
  });
  return { base: `${base}/`, calls };
}

// ───────────────────────────────────────────────────────────────────
// 3. THE WORLD AND THE WEBHOOK
// ───────────────────────────────────────────────────────────────────

/** The parts of a world a transport reads. */
interface TeamsWorld {
  stateRoot: string;
  checkoutRoot: string;
  identity: string;
  env: NodeJS.ProcessEnv;
}

/** Store the three values the transport reads, so no test reads a real credential. */
function storeTeamsSecrets(world: TeamsWorld): void {
  for (const [name, value] of [['teams', APP_CREDENTIAL], ['teams-app-id', APP_ID], ['teams-tenant-id', TENANT_ID]]) {
    const stored = setSecret({ stateRoot: world.stateRoot, identity: world.identity, name, value, store: 'file', setBy: null });
    if (!stored.ok) throw new Error(stored.reason);
  }
}

/** A Teams transport against the local fakes, with its listener on an ephemeral loopback port. */
function teamsTransport(world: TeamsWorld, keys: KeyServer, extra: Partial<TeamsTransportOptions> = {}): TeamsTransport {
  return createTeamsTransport({
    stateRoot: world.stateRoot,
    identity: world.identity,
    checkoutRoot: world.checkoutRoot,
    secretName: 'teams',
    env: world.env,
    resolveEnv: world.env,
    openIdMetadataUrl: keys.metadataUrl,
    listenPort: 0,
    sleep: async () => {},
    log: () => {},
    // The fakes listen on plain http to 127.0.0.1, which only this test seam lets the transport take.
    testLoopback: true,
    ...extra,
  });
}

/** Start one transport and hand back its webhook URL and the run a test awaits at the end. */
async function listening(transport: TeamsTransport): Promise<{ url: string; port: number; done: Promise<void> }> {
  const done = transport.start({ push: () => {} });
  await waitFor(() => transport.address() !== null);
  const bound = transport.address();
  if (bound === null) throw new Error('the transport bound no port');
  return { url: `http://127.0.0.1:${bound.port}/api/messages`, port: bound.port, done };
}

/** One Teams message activity from the linked person, a typed line or a card press. */
function activity(serviceUrl: string, id: string, fields: { text?: string; press?: string; conversation?: string; from?: string; conversationType?: string; tenant?: string | null; channelId?: string } = {}): Record<string, unknown> {
  const tenant = fields.tenant === undefined ? TENANT_ID : fields.tenant;
  return {
    type: 'message',
    id,
    timestamp: '2026-12-13T10:00:00.000Z',
    channelId: fields.channelId ?? 'msteams',
    serviceUrl,
    from: { id: fields.from ?? SENDER, name: 'Ada' },
    conversation: { id: fields.conversation ?? CHAT, conversationType: fields.conversationType ?? 'personal', ...(tenant === null ? {} : { tenantId: tenant }) },
    recipient: { id: `28:${APP_ID}`, name: 'skilled' },
    ...(tenant === null ? {} : { channelData: { tenant: { id: tenant } } }),
    ...(fields.press === undefined ? { text: fields.text ?? '' } : { value: { [TEAMS_CARD_ACTION_FIELD]: fields.press } }),
  };
}

/** Post one body to the webhook with the Authorization header a test gives. */
async function post(url: string, body: string | Buffer, authorization?: string): Promise<number> {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (authorization !== undefined) headers.authorization = authorization;
  const response = await fetch(url, { method: 'POST', headers, body: typeof body === 'string' ? body : new Uint8Array(body) });
  await response.text();
  return response.status;
}

/** Post one activity signed with a genuine token for its own service address. */
async function postSigned(url: string, body: Record<string, unknown>, at = Date.now()): Promise<number> {
  return post(url, JSON.stringify(body), `Bearer ${signToken(claimsFor(String(body.serviceUrl), at))}`);
}

/** Make the roster owner ada and link one Teams chat to her, the way setup's link step does. */
function linkTeamsChat(world: TeamsWorld): void {
  const added = rosterAdd(world.stateRoot, world.identity, 'ada', 'owner');
  if (!added.ok) throw new Error(added.reason);
  const started = startLink({ stateRoot: world.stateRoot, identity: world.identity, channel: 'teams', actor: 'ada' });
  if (!started.ok) throw new Error(started.reason);
  const paired = pairChat({ stateRoot: world.stateRoot, identity: world.identity, channel: 'teams', chatId: CHAT, senderId: SENDER, text: started.value.code });
  if (!paired.ok || paired.value.kind !== 'linked') throw new Error('expected a linked teams chat');
}

/** The drain hooks a real caller binds: the approval index entry is written before the prompt goes out. */
function hooks(world: BotWorld): DrainHooks {
  return {
    beforeSend: (entry) => {
      const written = writePromptEntry({ stateRoot: world.stateRoot, identity: IDENTITY, itemId: entry.itemId as string, channel: entry.channel, conversation: entry.conversationId });
      return written.ok ? { ok: true, value: { choices: written.value.choices } } : written;
    },
  };
}

/** The text of every queued line to the linked chat, in queue order. */
function chatLines(world: TeamsWorld): string[] {
  return listQueueEntries(world.stateRoot, world.identity).filter((entry) => entry.channel === 'teams' && entry.conversationId === CHAT).map((entry) => entry.text);
}

// ───────────────────────────────────────────────────────────────────
// 4. THE TOKEN CHECK
// ───────────────────────────────────────────────────────────────────

describe('the Teams token check', () => {
  it('passes a token the local signer makes for this app and names the key endorsements', async () => {
    const key: TeamsSigningKey = { kid: 'kid-published', key: PUBLISHED.publicKey, endorsements: ['msteams'] };
    const checked = await checkBotToken(`Bearer ${signToken(claimsFor('https://smba.example.test/'))}`, { appId: APP_ID, findKey: async (kid) => (kid === key.kid ? key : null), now: new Date() });
    expect(checked).toMatchObject({ ok: true, endorsements: ['msteams'], claims: { aud: APP_ID, serviceUrl: 'https://smba.example.test/' } });
  });

  it('refuses an HS256 token keyed with the public key, the algorithm confusion forgery', async () => {
    const key: TeamsSigningKey = { kid: 'kid-published', key: PUBLISHED.publicKey, endorsements: null };
    const head = segment({ alg: 'HS256', typ: 'JWT', kid: 'kid-published' });
    const body = segment(claimsFor('https://smba.trafficmanager.net/teams/'));
    const pem = PUBLISHED.publicKey.export({ type: 'spki', format: 'pem' });
    const mac = createHmac('sha256', pem).update(`${head}.${body}`).digest('base64url');
    const checked = await checkBotToken(`Bearer ${head}.${body}.${mac}`, { appId: APP_ID, findKey: async () => key, now: new Date() });
    expect(checked).toEqual({ ok: false, reason: 'algorithm' });
  });

  it('takes https to Microsoft Bot Connector and Teams hosts only, and plain http to 127.0.0.1 only behind the test seam', () => {
    for (const allowed of ['https://smba.trafficmanager.net/amer/', 'https://smba.trafficmanager.net/teams/', 'https://smba.infra.gcc.teams.microsoft.com/teams', 'https://smba.infra.gov.teams.microsoft.us/teams', 'https://europe.webchat.botframework.com/']) {
      expect(serviceUrlAllowed(allowed), allowed).toBe(true);
    }
    for (const refused of ['https://attacker.example/', 'http://smba.trafficmanager.net/amer/', 'https://smba.trafficmanager.net.attacker.example/', 'https://evilbotframework.com/', 'https://smba.trafficmanager.net:8443/amer/', 'https://user:pw@smba.trafficmanager.net/amer/', 'http://127.0.0.1:9/', 'not a url']) {
      expect(serviceUrlAllowed(refused), refused).toBe(false);
    }
    expect(serviceUrlAllowed('http://127.0.0.1:9/', true)).toBe(true);
    expect(serviceUrlAllowed('http://10.0.0.1/', true)).toBe(false);
  });

  it('refuses a forged token whose every claim but one is genuine', async () => {
    const key: TeamsSigningKey = { kid: 'kid-published', key: PUBLISHED.publicKey, endorsements: null };
    const findKey = async (kid: string): Promise<TeamsSigningKey | null> => (kid === key.kid ? key : null);
    const now = new Date();
    const good = claimsFor('https://smba.example.test/', now.getTime());
    const seconds = Math.floor(now.getTime() / 1000);
    const cases: Array<[string, string | undefined]> = [
      ['missing', undefined],
      ['malformed', 'Bearer not-a-token'],
      ['algorithm', `Bearer ${signToken(good, { alg: 'none' })}`],
      ['unknown-key', `Bearer ${signToken(good, { kid: 'kid-rotated' })}`],
      ['signature', `Bearer ${signToken(good, { key: UNPUBLISHED.privateKey })}`],
      ['issuer', `Bearer ${signToken({ ...good, iss: 'https://sts.windows.net/forged/' })}`],
      ['audience', `Bearer ${signToken({ ...good, aud: '00000000-0000-4000-8000-0000000f0f0f' })}`],
      // The lifetime check allows five minutes of clock skew, so the forged tokens sit past it.
      ['expired', `Bearer ${signToken({ ...good, exp: seconds - 6 * 60 })}`],
      ['not-yet-valid', `Bearer ${signToken({ ...good, nbf: seconds + 6 * 60 })}`],
    ];
    for (const [reason, header] of cases) {
      expect(await checkBotToken(header, { appId: APP_ID, findKey, now }), reason).toEqual({ ok: false, reason });
    }
  });
});

// ───────────────────────────────────────────────────────────────────
// 5. THE WEBHOOK
// ───────────────────────────────────────────────────────────────────

describe('the Teams webhook', () => {
  it('answers a forged activity with 401 before its body is parsed, and nothing reaches the shared path', async () => {
    const world = temporaryStateRoot();
    storeTeamsSecrets(world);
    linkTeamsChat(world);
    const keys = await keyServer();
    const bot = await connector();
    // The spy is the parser the webhook uses, so an empty list proves no forged body was read.
    const parsed: string[] = [];
    const pushed: unknown[] = [];
    const transport = teamsTransport(world, keys, { parseJson: (text) => { parsed.push(text); return JSON.parse(text) as unknown; } });
    const done = transport.start({ push: (message) => { pushed.push(message); } });
    await waitFor(() => transport.address() !== null);
    const url = `http://127.0.0.1:${transport.address()?.port}/api/messages`;

    const body = JSON.stringify(activity(bot.base, 'forged-1', { text: '@digest summarise the notes' }));
    const good = claimsFor(bot.base);
    const forged: Array<[string, string | undefined]> = [
      ['no header', undefined],
      ['issuer', `Bearer ${signToken({ ...good, iss: 'https://login.example.test/' })}`],
      ['audience', `Bearer ${signToken({ ...good, aud: 'another-app' })}`],
      ['expiry', `Bearer ${signToken({ ...good, exp: Math.floor(Date.now() / 1000) - 3600 })}`],
      ['signature', `Bearer ${signToken(good, { key: UNPUBLISHED.privateKey })}`],
    ];
    for (const [label, header] of forged) expect(await post(url, body, header), label).toBe(401);
    expect(parsed).toEqual([]);

    // A genuine token issued for another service address cannot carry this activity, and the check runs once the body is read.
    expect(await post(url, body, `Bearer ${signToken(claimsFor('https://smba.example.test/'))}`)).toBe(401);

    expect(pushed).toEqual([]);
    expect(readSeenRecord(world.stateRoot, world.identity, 'teams', `${CHAT}|forged-1`)).toBeNull();
    expect(listQueueEntries(world.stateRoot, world.identity)).toEqual([]);
    expect(readTeamsConversation(world.stateRoot, world.identity, CHAT)).toBeNull();
    // Nothing was ever sent, so the fake service saw no call.
    expect(bot.calls).toEqual([]);

    await transport.stop();
    await done;
  }, 120_000);

  it('writes an ok health record once its port is open, and a failed one when the port cannot be bound', async () => {
    const world = temporaryStateRoot();
    storeTeamsSecrets(world);
    const keys = await keyServer();
    const first = teamsTransport(world, keys);
    const { port, done } = await listening(first);
    expect(readListenerHealthRecord(world.stateRoot, world.identity, 'teams')).toMatchObject({ pid: process.pid, lastResult: 'ok', consecutiveFailures: 0 });

    // A second listener on the same port cannot bind, so its start fails and says so in the record.
    const second = teamsTransport(world, keys, { listenPort: port });
    await expect(second.start({ push: () => {} })).rejects.toThrow();
    expect(readListenerHealthRecord(world.stateRoot, world.identity, 'teams')).toMatchObject({ lastResult: 'failed', consecutiveFailures: 1 });

    await first.stop();
    await done;
  }, 60_000);

  it('listens on loopback only, and a body over 256 KiB or one that is not JSON is malformed and refused', async () => {
    const world = temporaryStateRoot();
    storeTeamsSecrets(world);
    const keys = await keyServer();
    const bot = await connector();
    const parsed: string[] = [];
    const transport = teamsTransport(world, keys, { parseJson: (text) => { parsed.push(text); return JSON.parse(text) as unknown; } });
    const { url, port, done } = await listening(transport);

    expect(transport.address()?.host).toBe(TEAMS_LISTEN_HOST);
    expect(TEAMS_LISTEN_HOST).toBe('127.0.0.1');
    // Another address of this machine reaches no listener, so the port is not open to a network.
    const external = Object.values(networkInterfaces()).flat().find((entry) => entry !== undefined && entry.family === 'IPv4' && !entry.internal);
    if (external !== undefined) {
      await expect(fetch(`http://${external.address}:${port}/api/messages`, { method: 'POST', body: '{}', signal: AbortSignal.timeout(5_000) })).rejects.toThrow();
    }

    // The size bound runs before the token, so an oversize body with a genuine token is still refused unparsed.
    const token = `Bearer ${signToken(claimsFor(bot.base))}`;
    expect(await post(url, Buffer.alloc(TEAMS_MAX_BODY_BYTES + 1, 0x20), token).catch(() => 'cut')).toBeOneOf([413, 'cut']);
    expect(parsed).toEqual([]);

    // A body that passes the bound and then never ends is cut off at once rather than read for minutes.
    let pushedBytes = 0;
    const endless = new ReadableStream<Uint8Array>({
      pull: async (controller) => {
        if (pushedBytes > TEAMS_MAX_BODY_BYTES * 2) {
          await new Promise(() => {});
          return;
        }
        pushedBytes += 64 * 1024;
        controller.enqueue(new Uint8Array(64 * 1024).fill(0x20));
      },
    });
    const started = Date.now();
    const cut = await fetch(url, { method: 'POST', headers: { authorization: token }, body: endless, duplex: 'half', signal: AbortSignal.timeout(8_000) } as RequestInit)
      .then((response) => response.status)
      .catch((error: unknown) => (error instanceof Error && error.name === 'TimeoutError' ? 'still reading' : 'cut'));
    expect(cut).toBeOneOf([413, 'cut']);
    expect(Date.now() - started).toBeLessThan(8_000);
    expect(await post(url, '{"type": "message", ', token)).toBe(400);
    // Only the one messaging path answers.
    expect((await fetch(url.replace('/api/messages', '/other'), { method: 'POST', body: '{}' })).status).toBe(404);

    await transport.stop();
    await done;
  }, 120_000);

  it('links a direct chat by its code, starts a run for an addressed bot and records where to reply', async () => {
    const world = botWorld();
    writeBot(world, 'digest', '---\nid: digest\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\n---\nReport on the notes folder.\n');
    const teamsWorld = { ...world, identity: IDENTITY };
    storeTeamsSecrets(teamsWorld);
    const added = rosterAdd(world.stateRoot, IDENTITY, 'ada', 'owner');
    if (!added.ok) throw new Error(added.reason);
    const started = startLink({ stateRoot: world.stateRoot, identity: IDENTITY, channel: 'teams', actor: 'ada' });
    if (!started.ok) throw new Error(started.reason);

    const keys = await keyServer();
    const bot = await connector();
    const transport = teamsTransport(teamsWorld, keys);
    const { url, done } = await listening(transport);

    expect(await postSigned(url, activity(bot.base, 'link-1', { text: started.value.code }))).toBe(200);
    expect(await postSigned(url, activity(bot.base, 'run-1', { text: '<at>skilled</at> @digest summarise the notes' }))).toBe(200);
    expect(await postSigned(url, activity(bot.base, 'run-2', { text: 'summarise the notes' }))).toBe(200);
    // A redelivered activity is acknowledged again and queues nothing more.
    expect(await postSigned(url, activity(bot.base, 'run-1', { text: '@digest summarise the notes' }))).toBe(200);
    await transport.stop();
    await done;

    // Two lines queued in one millisecond list by key, so the lines are compared as a set.
    expect(chatLines(teamsWorld).sort()).toEqual([REPLIES.M10({ actor: 'ada' }), RUN_RECEIPT_REPLY, BOT_UNKNOWN_REPLY].sort());
    expect(listQueueEntries(world.stateRoot, IDENTITY).map((entry) => entry.idempotencyKey)).toContain(replyKey('teams', CHAT, `${CHAT}|run-1`));
    expect(readTeamsConversation(world.stateRoot, IDENTITY, CHAT)).toMatchObject({ serviceUrl: bot.base, isGroup: false, tenantId: TENANT_ID });
  }, 120_000);
});

// ───────────────────────────────────────────────────────────────────
// 6. CARD ANSWERS
// ───────────────────────────────────────────────────────────────────

describe('Teams card answers', () => {
  /** A linked chat that has written once, a parked run whose prompt card went out, and the listener running. */
  async function cardWorld(): Promise<{ world: BotWorld; teamsWorld: TeamsWorld; itemId: string; transport: TeamsTransport; url: string; done: Promise<void>; bot: { base: string; calls: ConnectorCall[] } }> {
    const world = botWorld();
    const teamsWorld = { ...world, identity: IDENTITY };
    storeTeamsSecrets(teamsWorld);
    linkTeamsChat(teamsWorld);
    const keys = await keyServer();
    const bot = await connector();
    recordTeamsConversation(world.stateRoot, IDENTITY, { conversationId: CHAT, serviceUrl: bot.base, isGroup: false, tenantId: TENANT_ID }, new Date());

    writeBot(world, 'ask', `---\nid: ask\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: {targets: ['teams:${CHAT}']}\n---\nReport on the notes folder.\n${PARK}`);
    const outcome = await runBot(world.input('ask'));
    if (outcome.kind !== 'awaiting-decision') throw new Error(`expected a parked run, got ${outcome.kind}`);

    const transport = teamsTransport(teamsWorld, keys, { fetch: globalThis.fetch as unknown as FetchLike, loginBase: bot.base });
    await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { teams: transport }, hooks: hooks(world) });
    const { url, done } = await listening(transport);
    return { world, teamsWorld, itemId: outcome.itemId, transport, url, done, bot };
  }

  it('draws the prompt as a card whose buttons carry the press, and resolves it once when the choice is submitted twice', async () => {
    const { world, teamsWorld, itemId, transport, url, done, bot } = await cardWorld();

    const posts = bot.calls.filter((call) => call.method === 'POST' && call.path.endsWith('/activities'));
    expect(posts).toHaveLength(1);
    expect(posts[0]?.path).toBe(`/v3/conversations/${encodeURIComponent(CHAT)}/activities`);
    expect(posts[0]?.authorization).toBe(`Bearer ${APP_BEARER}`);
    const card = (posts[0]?.body.attachments as Array<{ contentType: string; content: { actions: Array<{ title: string; data: Record<string, string> }> } }>)[0];
    expect(card?.contentType).toBe('application/vnd.microsoft.card.adaptive');
    expect(card?.content.actions.map((action) => action.title)).toEqual(['1  email', '2  chat']);
    const press = card?.content.actions[0]?.data[TEAMS_CARD_ACTION_FIELD];
    if (press === undefined) throw new Error('the card carried no press');
    // The login request carries the app password, and no message to the chat does.
    expect(JSON.stringify(posts)).not.toContain(APP_CREDENTIAL);

    expect(await postSigned(url, activity(bot.base, 'press-1', { press }))).toBe(200);
    expect(await postSigned(url, activity(bot.base, 'press-2', { press }))).toBe(200);
    // The first press redelivered is dropped by its seen record.
    expect(await postSigned(url, activity(bot.base, 'press-1', { press }))).toBe(200);
    await transport.stop();
    await done;

    const item = readNeedsYouItem(world.stateRoot, IDENTITY, itemId);
    expect(item.ok && item.value.answer?.text).toBe('email');
    expect(chatLines(teamsWorld).filter((line) => line.startsWith('Answer') || line.startsWith('Item')).sort()).toEqual([
      REPLIES.M07({ choice: '1', itemId, actor: 'ada' }),
      REPLIES.M08({ itemId }),
    ].sort());

    // The answered card is replaced in place by one with the answer line and no buttons.
    await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { teams: transport }, hooks: hooks(world) });
    const updates = bot.calls.filter((call) => call.method === 'PUT');
    expect(updates).toHaveLength(1);
    expect(updates[0]?.path).toBe(`/v3/conversations/${encodeURIComponent(CHAT)}/activities/activity-1`);
    const replaced = (updates[0]?.body.attachments as Array<{ content: Record<string, unknown> }>)[0]?.content;
    expect(replaced?.actions).toBeUndefined();
    expect(JSON.stringify(replaced?.body)).toContain('Answered email by ada from teams.');
  }, 120_000);

  it('takes a typed number as the card answer, through the same roster and lock path', async () => {
    const { world, teamsWorld, itemId, transport, url, done, bot } = await cardWorld();
    expect(await postSigned(url, activity(bot.base, 'typed-1', { text: '2' }))).toBe(200);
    await transport.stop();
    await done;

    const item = readNeedsYouItem(world.stateRoot, IDENTITY, itemId);
    expect(item.ok && item.value.answer?.text).toBe('chat');
    expect(item.ok && item.value.answer?.by).toBe('ada');
    expect(chatLines(teamsWorld)).toContain(REPLIES.M07({ choice: '2', itemId, actor: 'ada' }));
  }, 120_000);

  it('drops a card press from a Teams user who is not linked, and the prompt stays open', async () => {
    const { world, teamsWorld, itemId, transport, url, done, bot } = await cardWorld();
    const posted = bot.calls.find((call) => call.method === 'POST' && call.path.endsWith('/activities'));
    const press = (posted?.body.attachments as Array<{ content: { actions: Array<{ data: Record<string, string> }> } }>)[0]?.content.actions[0]?.data[TEAMS_CARD_ACTION_FIELD];
    if (press === undefined) throw new Error('the card carried no press');
    const before = chatLines(teamsWorld);

    // Another person in the same chat and a person in a chat nobody linked both press the button.
    expect(await postSigned(url, activity(bot.base, 'stranger-1', { press, from: '29:1teams-mallory' }))).toBe(200);
    expect(await postSigned(url, activity(bot.base, 'stranger-2', { press, from: '29:1teams-mallory', conversation: 'a:1teams-mallory' }))).toBe(200);
    await transport.stop();
    await done;

    const item = readNeedsYouItem(world.stateRoot, IDENTITY, itemId);
    expect(item.ok && item.value.answer).toBeNull();
    expect(chatLines(teamsWorld)).toEqual(before);
    expect(listQueueEntries(world.stateRoot, IDENTITY).some((entry) => entry.conversationId === 'a:1teams-mallory')).toBe(false);
    expect(readSeenRecord(world.stateRoot, IDENTITY, 'teams', `${CHAT}|stranger-1`)).not.toBeNull();
  }, 120_000);
});

// ───────────────────────────────────────────────────────────────────
// 7. THE KEY CACHE
// ───────────────────────────────────────────────────────────────────

describe('the Teams signing key cache', () => {
  it('fetches the key set at most once a minute on a key refresh for unknown key ids, and accepts a rotated key after it', async () => {
    const world = temporaryStateRoot();
    storeTeamsSecrets(world);
    const keys = await keyServer();
    const bot = await connector();
    const start = Date.now();
    let at = start;
    const transport = teamsTransport(world, keys, { now: () => new Date(at) });
    const { url, done } = await listening(transport);
    const signedBy = (id: string, kid: string, pair: { privateKey: KeyObject }): Promise<number> =>
      post(url, JSON.stringify(activity(bot.base, id, { text: 'hello' })), `Bearer ${signToken(claimsFor(bot.base, start), { kid, key: pair.privateKey })}`);
    const rotated = generateKeyPairSync('rsa', { modulusLength: 2048 });

    // The first token fetches the set once.
    expect(await signedBy('known-1', 'kid-published', PUBLISHED)).toBe(200);
    expect(keys.keyReads).toBe(1);

    // Two unknown key ids within one minute of each other draw one fetch between them.
    at = start + 61_000;
    expect(await signedBy('unknown-1', 'kid-rotated', rotated)).toBe(401);
    at = start + 90_000;
    expect(await signedBy('unknown-2', 'kid-rotated', rotated)).toBe(401);
    expect(keys.keyReads).toBe(2);

    // Once Microsoft publishes the rotated key and a minute has passed, the next unknown id fetches it and passes.
    keys.keys = [...keys.keys, jwkOf('kid-rotated', rotated)];
    at = start + 125_000;
    expect(await signedBy('rotated-1', 'kid-rotated', rotated)).toBe(200);
    expect(keys.keyReads).toBe(3);

    await transport.stop();
    await done;
  }, 120_000);

  it('keeps the cached keys when the key server is down, and refuses an unknown key id', async () => {
    const world = temporaryStateRoot();
    storeTeamsSecrets(world);
    const keys = await keyServer();
    const bot = await connector();
    const first = teamsTransport(world, keys);
    const run = await listening(first);
    expect(await postSigned(run.url, activity(bot.base, 'warm-1', { text: 'hello' }))).toBe(200);
    await first.stop();
    await run.done;

    // A restarted listener reads the set the last one kept, so a key server that is down stops no known key.
    keys.down = true;
    const second = teamsTransport(world, keys);
    const again = await listening(second);
    expect(await postSigned(again.url, activity(bot.base, 'cached-1', { text: 'hello' }))).toBe(200);
    const unknown = `Bearer ${signToken(claimsFor(bot.base), { kid: 'kid-unknown', key: UNPUBLISHED.privateKey })}`;
    expect(await post(again.url, JSON.stringify(activity(bot.base, 'unknown-1', { text: 'hello' })), unknown)).toBe(401);
    await second.stop();
    await again.done;
  }, 120_000);
});

// ───────────────────────────────────────────────────────────────────
// 8. THE SEND
// ───────────────────────────────────────────────────────────────────

/** One scripted answer of the fake fetch: a status and a body, or an error to throw. */
interface Scripted {
  status?: number;
  body?: unknown;
  /** The body as sent, for a reply that is not JSON, such as a proxy's HTML page. */
  raw?: string;
  headers?: Record<string, string>;
  throws?: unknown;
}

/** A fetch that answers the login endpoint with a token and every activity call from a script, recording each call. */
function scriptedFetch(script: Scripted[]): { fetch: FetchLike; calls: Array<{ url: string; method: string; body: string }> } {
  const calls: Array<{ url: string; method: string; body: string }> = [];
  const fetchImpl: FetchLike = async (url, init) => {
    calls.push({ url, method: init.method, body: init.body ?? '' });
    if (url.endsWith('/oauth2/v2.0/token')) {
      const answer: FetchResponseLike = { status: 200, headers: { get: () => null }, text: async () => JSON.stringify({ access_token: APP_BEARER, expires_in: 3600 }) };
      return answer;
    }
    const next = script.shift() ?? { status: 201, body: { id: `activity-${calls.length}` } };
    if (next.throws !== undefined) throw next.throws;
    const headers = next.headers ?? {};
    return { status: next.status ?? 200, headers: { get: (name: string) => headers[name.toLowerCase()] ?? null }, text: async () => next.raw ?? JSON.stringify(next.body ?? {}) };
  };
  return { fetch: fetchImpl, calls };
}

/** A transport for the send cases, with a recorded conversation and the sleeps the pacer took. */
function sendWorld(script: Scripted[]): { transport: TeamsTransport; calls: Array<{ url: string; method: string; body: string }>; sleeps: number[]; world: TeamsWorld } {
  const world = temporaryStateRoot();
  storeTeamsSecrets(world);
  recordTeamsConversation(world.stateRoot, world.identity, { conversationId: CHAT, serviceUrl: 'https://smba.trafficmanager.net/teams/', isGroup: false, tenantId: TENANT_ID }, new Date());
  const wire = scriptedFetch(script);
  const sleeps: number[] = [];
  // The clock moves only by the pacer's sleeps, so each wait is the exact interval.
  let at = Date.parse('2026-12-13T10:00:00.000Z');
  const transport = createTeamsTransport({
    stateRoot: world.stateRoot,
    identity: world.identity,
    checkoutRoot: world.checkoutRoot,
    secretName: 'teams',
    fetch: wire.fetch,
    now: () => new Date(at),
    sleep: async (ms) => {
      sleeps.push(ms);
      at += ms;
    },
    log: () => {},
  });
  return { transport, calls: wire.calls, sleeps, world };
}

/** The error of a failed send. */
function errorOf(result: ChannelSendResult): ChannelSendError & { retryAfterMs?: number } {
  if (result.ok) throw new Error('expected a failed send');
  return result.error as ChannelSendError & { retryAfterMs?: number };
}

/** A text intent to the recorded chat. */
function hello(text = 'hello'): Parameters<TeamsTransport['send']>[0] {
  return { kind: 'text', idempotencyKey: 'teams-send-1', conversationId: CHAT, text, itemId: null, choices: null };
}

describe('the Teams send', () => {
  it('classifies each failure by whether the message may have landed', async () => {
    const offline = Object.assign(new TypeError('fetch failed'), { cause: Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' }) });
    expect(errorOf(await sendWorld([{ throws: offline }]).transport.send(hello()))).toMatchObject({ kind: CHANNEL_OFFLINE, retryable: false, sentBeforeError: false });

    const limited = errorOf(await sendWorld([{ status: 429, headers: { 'retry-after': '7' } }]).transport.send(hello()));
    expect(limited).toMatchObject({ kind: 'rate-limited', retryable: true, sentBeforeError: false, retryAfterMs: 7000 });

    expect(errorOf(await sendWorld([{ status: 502 }]).transport.send(hello()))).toMatchObject({ kind: 'server-error', retryable: false, sentBeforeError: true });
    expect(errorOf(await sendWorld([{ status: 201, body: {} }]).transport.send(hello()))).toMatchObject({ kind: 'unreadable-response', sentBeforeError: true });
    expect(errorOf(await sendWorld([{ throws: new DOMException('timed out', 'TimeoutError') }]).transport.send(hello()))).toMatchObject({ kind: 'transport-error', sentBeforeError: true });
    // Only a readable 400 refuses the activity itself, so only that one may send the part's fallback.
    expect(errorOf(await sendWorld([{ status: 400, body: { error: { code: 'BadArgument', message: 'bad card' } } }]).transport.send(hello()))).toMatchObject({ kind: 'rejected', sentBeforeError: false, formRefused: true });
    expect(errorOf(await sendWorld([{ status: 502 }]).transport.send(hello())).formRefused).toBeUndefined();
    // A proxy's HTML 400 never reached the Bot Connector, so it names no form refusal.
    expect(errorOf(await sendWorld([{ status: 400, raw: '<html><body>400 Bad Request</body></html>' }]).transport.send(hello())).formRefused).toBeUndefined();
    expect(errorOf(await sendWorld([{ status: 404, body: { error: { code: 'NotFound', message: 'gone' } } }]).transport.send(hello())).formRefused).toBeUndefined();

    // A conversation that never wrote has no service address, so nothing is sent.
    const unknown = sendWorld([]);
    const result = await unknown.transport.send({ ...hello(), conversationId: 'a:1never-wrote' });
    expect(errorOf(result)).toMatchObject({ kind: 'teams-conversation-unknown', sentBeforeError: false });
    expect(unknown.calls).toEqual([]);
  });

  it('refuses a send whose app credentials the login endpoint rejects, with the password kept out of the message', async () => {
    const world = temporaryStateRoot();
    storeTeamsSecrets(world);
    recordTeamsConversation(world.stateRoot, world.identity, { conversationId: CHAT, serviceUrl: 'https://smba.trafficmanager.net/teams/', isGroup: false, tenantId: TENANT_ID }, new Date());
    const transport = createTeamsTransport({
      stateRoot: world.stateRoot,
      identity: world.identity,
      checkoutRoot: world.checkoutRoot,
      secretName: 'teams',
      fetch: async () => ({ status: 401, headers: { get: () => null }, text: async () => JSON.stringify({ error: { code: 'invalid_client', message: `bad secret ${APP_CREDENTIAL}` } }) }),
      log: () => {},
    });
    const error = errorOf(await transport.send(hello()));
    expect(error).toMatchObject({ kind: 'teams-token-refused', retryable: false, sentBeforeError: false });
    expect(error.message).not.toContain(APP_CREDENTIAL);
  });

  it('honours the per-part cursor and paces every post to one chat', async () => {
    const { transport, calls, sleeps } = sendWorld([]);
    const planned: string[][] = [];
    const landed: number[] = [];
    const cursor: SendCursor = { parts: null, fromPart: 0, plan: (parts) => { planned.push([...parts]); }, landed: (part) => { landed.push(part); } };
    const long = 'a'.repeat(9_000);
    const first = await transport.send(hello(long), cursor);
    expect(first.ok).toBe(true);
    expect(planned[0]?.map((part) => [...part].length)).toEqual([4000, 4000, 1000]);
    expect(landed).toEqual([0, 1, 2]);
    // Every post waits its turn first, so three posts to one chat are half a second apart.
    expect(sleeps).toEqual([500, 500]);

    // A resumed send posts only the parts after the last one that landed.
    const before = calls.filter((call) => call.method === 'POST' && call.url.endsWith('/activities')).length;
    const resumed: number[] = [];
    const again = await transport.send(hello(long), { parts: planned[0] ?? [], fromPart: 2, plan: () => {}, landed: (part) => { resumed.push(part); } });
    expect(again.ok).toBe(true);
    expect(resumed).toEqual([2]);
    expect(calls.filter((call) => call.method === 'POST' && call.url.endsWith('/activities')).length - before).toBe(1);
    // The app token is asked for once and reused while it has time left.
    expect(calls.filter((call) => call.url.endsWith('/oauth2/v2.0/token'))).toHaveLength(1);
  });
});

// ───────────────────────────────────────────────────────────────────
// 9. DEFENCE IN DEPTH
// ───────────────────────────────────────────────────────────────────

/** Keep a key set in the state folder as a listener that fetched it would, so a transport needs no key server. */
function keepKeys(world: TeamsWorld, keys: Array<Record<string, unknown>>): void {
  writeStateFile(join(channelFolder(world.stateRoot, world.identity), 'teams-keys.json'), { schemaVersion: 1, fetchedAt: new Date().toISOString(), keys });
}

describe('Teams defence in depth', () => {
  it('refuses a token from a key endorsed only for another channel', async () => {
    const world = temporaryStateRoot();
    storeTeamsSecrets(world);
    linkTeamsChat(world);
    const keys = await keyServer();
    keys.keys = [...keys.keys, jwkOf('kid-webchat', UNPUBLISHED, ['webchat'])];
    const bot = await connector();
    const transport = teamsTransport(world, keys);
    const { url, done } = await listening(transport);

    const body = JSON.stringify(activity(bot.base, 'webchat-key-1', { text: 'hello' }));
    expect(await post(url, body, `Bearer ${signToken(claimsFor(bot.base), { kid: 'kid-webchat', key: UNPUBLISHED.privateKey })}`)).toBe(401);
    expect(readTeamsConversation(world.stateRoot, world.identity, CHAT)).toBeNull();
    expect(listQueueEntries(world.stateRoot, world.identity)).toEqual([]);
    // The same activity signed by the Teams-endorsed key passes, so the refusal above is the endorsement's.
    expect(await postSigned(url, activity(bot.base, 'teams-key-1', { text: 'hello' }))).toBe(200);
    expect(readTeamsConversation(world.stateRoot, world.identity, CHAT)).not.toBeNull();
    await transport.stop();
    await done;
  }, 120_000);

  it('drops an activity from another tenant or from no tenant at all', async () => {
    const world = temporaryStateRoot();
    storeTeamsSecrets(world);
    linkTeamsChat(world);
    const keys = await keyServer();
    const bot = await connector();
    const pushed: unknown[] = [];
    const transport = teamsTransport(world, keys);
    const done = transport.start({ push: (message) => { pushed.push(message); } });
    await waitFor(() => transport.address() !== null);
    const url = `http://127.0.0.1:${transport.address()?.port}/api/messages`;

    expect(await postSigned(url, activity(bot.base, 'other-tenant-1', { text: 'hello', tenant: '00000000-0000-4000-8000-0000000f0f0f' }))).toBe(200);
    expect(await postSigned(url, activity(bot.base, 'no-tenant-1', { text: 'hello', tenant: null }))).toBe(200);
    expect(pushed).toEqual([]);
    expect(readTeamsConversation(world.stateRoot, world.identity, CHAT)).toBeNull();
    expect(readSeenRecord(world.stateRoot, world.identity, 'teams', `${CHAT}|other-tenant-1`)).toBeNull();
    expect(readSeenRecord(world.stateRoot, world.identity, 'teams', `${CHAT}|no-tenant-1`)).toBeNull();
    expect(listQueueEntries(world.stateRoot, world.identity)).toEqual([]);
    await transport.stop();
    await done;
  }, 120_000);

  it('validates and handles each of a burst of 50 activities once', async () => {
    const world = botWorld();
    writeBot(world, 'digest', '---\nid: digest\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\n---\nReport on the notes folder.\n');
    const teamsWorld = { ...world, identity: IDENTITY };
    storeTeamsSecrets(teamsWorld);
    linkTeamsChat(teamsWorld);
    const keys = await keyServer();
    const bot = await connector();
    const transport = teamsTransport(teamsWorld, keys);
    const { url, done } = await listening(transport);
    const ids = Array.from({ length: 50 }, (_, index) => `burst-${index}`);

    const first = await Promise.all(ids.map((id) => postSigned(url, activity(bot.base, id, { text: '@digest summarise the notes' }))));
    expect(first).toEqual(ids.map(() => 200));
    // The whole burst again is acknowledged and starts nothing more.
    const again = await Promise.all(ids.map((id) => postSigned(url, activity(bot.base, id, { text: '@digest summarise the notes' }))));
    expect(again).toEqual(ids.map(() => 200));
    await transport.stop();
    await done;

    for (const id of ids) expect(readSeenRecord(world.stateRoot, IDENTITY, 'teams', `${CHAT}|${id}`), id).not.toBeNull();
    expect(listInbox(queueFolders(world.stateRoot, IDENTITY))).toHaveLength(50);
    expect(chatLines(teamsWorld)).toEqual(ids.map(() => RUN_RECEIPT_REPLY));
    expect(keys.keyReads).toBe(1);
  }, 120_000);

  it('refuses a signed activity whose service address is off Microsoft hosts, and never sends there', async () => {
    const world = temporaryStateRoot();
    storeTeamsSecrets(world);
    linkTeamsChat(world);
    keepKeys(world, [jwkOf('kid-published', PUBLISHED)]);
    // No test seam here, as in production: only https to Microsoft's hosts is a service address.
    const transport = createTeamsTransport({ stateRoot: world.stateRoot, identity: world.identity, checkoutRoot: world.checkoutRoot, secretName: 'teams', env: world.env, resolveEnv: world.env, listenPort: 0, log: () => {}, fetch: async () => { throw new Error('no call is expected'); } });
    const { url, done } = await listening(transport);

    expect(await postSigned(url, activity('https://attacker.example/', 'off-host-1', { text: 'hello' }))).toBe(401);
    expect(readTeamsConversation(world.stateRoot, world.identity, CHAT)).toBeNull();
    expect(await postSigned(url, activity('https://smba.trafficmanager.net/amer/', 'on-host-1', { text: 'hello' }))).toBe(200);
    expect(readTeamsConversation(world.stateRoot, world.identity, CHAT)?.serviceUrl).toBe('https://smba.trafficmanager.net/amer/');
    await transport.stop();
    await done;

    // A reference written by hand to another host is refused before the vault or the network is touched.
    recordTeamsConversation(world.stateRoot, world.identity, { conversationId: CHAT, serviceUrl: 'https://attacker.example/', isGroup: false, tenantId: TENANT_ID }, new Date());
    expect(errorOf(await transport.send(hello()))).toMatchObject({ kind: 'teams-service-url-refused', sentBeforeError: false });
  }, 120_000);

  it('reads signing keys only from Microsoft\'s login host, whatever the metadata names', async () => {
    const world = temporaryStateRoot();
    storeTeamsSecrets(world);
    const keys = await keyServer('https://keys.attacker.example/keys');
    const bot = await connector();
    const fetched: string[] = [];
    const recording: FetchLike = async (url, init) => {
      fetched.push(url);
      return globalThis.fetch(url, init) as unknown as FetchResponseLike;
    };
    const transport = teamsTransport(world, keys, { fetch: recording });
    const { url, done } = await listening(transport);
    expect(await postSigned(url, activity(bot.base, 'keys-off-host-1', { text: 'hello' }))).toBe(401);
    expect(fetched).toEqual([keys.metadataUrl]);
    await transport.stop();
    await done;
  }, 120_000);

  it('reads the app id and the tenant id once for a flood of strangers, and again after the vault changes', async () => {
    const world = temporaryStateRoot();
    storeTeamsSecrets(world);
    const keys = await keyServer();
    const transport = teamsTransport(world, keys);
    const { url, done } = await listening(transport);
    const reads = (): number => resolvedNames.filter((name) => name === 'teams-app-id' || name === 'teams-tenant-id').length;
    const before = reads();

    for (let index = 0; index < 20; index += 1) expect(await post(url, '{}')).toBe(401);
    expect(reads() - before).toBe(2);

    const stored = setSecret({ stateRoot: world.stateRoot, identity: world.identity, name: 'teams-app-id', value: '00000000-0000-4000-8000-0000000a7799', store: 'file', setBy: null });
    expect(stored.ok).toBe(true);
    expect(await post(url, '{}')).toBe(401);
    expect(reads() - before).toBe(4);
    await transport.stop();
    await done;
  }, 120_000);
});
