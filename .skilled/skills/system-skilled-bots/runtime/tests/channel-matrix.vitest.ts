// ───────────────────────────────────────────────────────────────────
// MODULE: Matrix Channel Tests
// ───────────────────────────────────────────────────────────────────
//
// The Matrix transport against a fake homeserver on a loopback port, so no
// test reaches a real homeserver or the network. The fake keeps what a real
// homeserver would: the events it posted, keyed by transaction id so a send
// repeated under one id posts nothing new, the rooms that are encrypted and
// the sync bodies a case queues, the people each room holds and the pages a
// gap read returns. It records every request, so a case can prove what left
// the host and what did not.

import { readdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { LINK_CODE_TTL_MS, PAIR_LOCKOUT_SECS, pairChat, readLinks, rosterAdd, startLink } from '../lib/channel-link.js';
import {
  BOT_UNKNOWN_REPLY,
  createMatrixTransport,
  MATRIX_CHUNK_BYTES,
  MATRIX_ENCRYPTED_REPLY,
  MATRIX_GAP_REPLY,
  MATRIX_HOMESERVER_SUFFIX,
  MATRIX_OPERATOR_SUFFIX,
  MATRIX_REPLY_TARGET_REPLY,
  MATRIX_RETRY_WINDOW_MS,
  matrixHomeserverBase,
  matrixStateFolder,
  matrixTxnId,
  readMatrixWindowCrowd,
  readRoomMembers,
  readSyncToken,
  roomEncrypted,
  sweepMatrixUncertainTries,
} from '../lib/channel-matrix.js';
import { drainQueue, enqueueChannel, listQueueEntries, noticeKey, readQueueEntry } from '../lib/channel-queue.js';
import { readApprovalIndex, writePromptEntry } from '../lib/channel-approval.js';
import { readSeenRecord, REPLIES } from '../lib/channel.js';
import { needsYouExpiry, prepareApprovalItem, readNeedsYouItem, writeNeedsYouItem } from '../lib/needs-you.js';
import { newRunId } from '../lib/runner.js';
import { setSecret } from '../lib/secrets.js';
import { approveChannelBot, temporaryStateRoot } from './channel-support.js';
import { cleanupTemp } from './support.js';

import type { IncomingHttpHeaders, Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { ChannelInbound } from '../lib/channel.js';
import type { MatrixTransport } from '../lib/channel-matrix.js';
import type { DrainHooks, QueueEntry } from '../lib/channel-queue.js';
import type { NeedsYouItem } from '../lib/needs-you.js';
import type { TemporaryStateRoot } from './channel-support.js';

// ───────────────────────────────────────────────────────────────────
// 1. THE FAKE HOMESERVER
// ───────────────────────────────────────────────────────────────────

/** The access token every world stores, long and distinct so a leak anywhere is found by a plain search. */
const TOKEN = 'syt_matrixtesttoken0123456789abcdef';

/** The bot's own user id. */
const BOT = '@skilled:fake.test';

/** The operator's user id and their direct room with the bot. */
const ADA = '@ada:fake.test';
const ROOM = '!direct:fake.test';

/** One request the fake received. */
interface SeenRequest {
  method: string;
  path: string;
  query: URLSearchParams;
  headers: IncomingHttpHeaders;
  body: string;
}

/** One message event the fake holds. */
interface PostedEvent {
  room: string;
  txn: string;
  eventId: string;
  content: Record<string, unknown>;
}

/** What one PUT to a transaction id should meet, so a case can make a send uncertain. */
type SendBehaviour = 'answer' | 'store-then-hang' | 'store-then-500' | 'refuse-500' | 'forbid-403' | 'proxy-404';

/** A fake homeserver and the handles a case drives it with. */
interface FakeHomeserver {
  url: string;
  requests: SeenRequest[];
  /** Every event the homeserver holds, one per transaction id. */
  posted: PostedEvent[];
  /** The bodies later syncs answer, one per call, then an empty batch. */
  syncs: unknown[];
  /** Rooms whose state holds m.room.encryption. */
  encrypted: Set<string>;
  /** What the next PUT of each transaction id meets. A behaviour is used once, then the PUT is answered. */
  behaviour: Map<string, SendBehaviour>;
  /** What every PUT of a transaction id meets while no one-time behaviour is set. */
  always: Map<string, SendBehaviour>;
  /** The status and body every sync answers instead of the queue, once each. */
  syncFailures: Array<{ status: number; body: unknown; headers?: Record<string, string> }>;
  /** The access tokens the homeserver accepts. */
  tokens: Set<string>;
  /** The people each room holds. A room not listed holds the bot and ada. */
  members: Map<string, string[]>;
  /** The pages a backwards read of each room returns, one per call, then an empty page. */
  messages: Map<string, Array<{ chunk: unknown[]; end?: string }>>;
  /** Rooms whose backwards read never runs out of pages. */
  endless: Set<string>;
}

const servers: Server[] = [];

afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve) => {
    server.closeAllConnections();
    server.close(() => resolve());
  })));
  cleanupTemp();
});

/** Start a fake homeserver on a loopback port. Only the stored token is accepted. */
async function fakeHomeserver(): Promise<FakeHomeserver> {
  const fake: Omit<FakeHomeserver, 'url'> = {
    requests: [],
    posted: [],
    syncs: [],
    encrypted: new Set(),
    behaviour: new Map(),
    always: new Map(),
    syncFailures: [],
    tokens: new Set([TOKEN]),
    members: new Map(),
    messages: new Map(),
    endless: new Set(),
  };
  let page = 0;
  let batch = 0;
  const server = createServer((request, response) => {
    let body = '';
    request.on('data', (chunk: Buffer) => {
      body += chunk.toString('utf8');
    });
    request.on('end', () => {
      const parsed = new URL(request.url ?? '/', 'http://fake.test');
      fake.requests.push({ method: request.method ?? '', path: parsed.pathname, query: parsed.searchParams, headers: request.headers, body });
      const reply = (status: number, value: unknown, headers: Record<string, string> = {}): void => {
        response.writeHead(status, { 'content-type': 'application/json', ...headers });
        response.end(JSON.stringify(value));
      };
      const bearer = (request.headers.authorization ?? '').replace(/^Bearer /, '');
      if (!fake.tokens.has(bearer)) return reply(401, { errcode: 'M_UNKNOWN_TOKEN', error: 'Invalid access token' });
      const path = parsed.pathname;
      if (path === '/_matrix/client/v3/account/whoami') return reply(200, { user_id: BOT });
      if (path === '/_matrix/client/v3/sync') {
        const failure = fake.syncFailures.shift();
        if (failure !== undefined) return reply(failure.status, failure.body, failure.headers);
        batch += 1;
        return reply(200, fake.syncs.shift() ?? { next_batch: `s-empty-${batch}` });
      }
      const room = /^\/_matrix\/client\/v3\/rooms\/([^/]+)\/(.*)$/.exec(path);
      if (room === null) return reply(404, { errcode: 'M_UNRECOGNIZED' });
      const roomId = decodeURIComponent(room[1] ?? '');
      const rest = room[2] ?? '';
      if ((rest === 'join' || rest === 'leave') && request.method === 'POST') return reply(200, rest === 'join' ? { room_id: roomId } : {});
      if (rest === 'joined_members' && request.method === 'GET') {
        const joined: Record<string, unknown> = {};
        for (const user of fake.members.get(roomId) ?? [BOT, ADA]) joined[user] = { display_name: null };
        return reply(200, { joined });
      }
      if (rest === 'messages' && request.method === 'GET') {
        if (fake.endless.has(roomId)) {
          page += 1;
          return reply(200, { chunk: [textEvent(`$far${page}`, `far ${page}`)], end: `p-far-${page}` });
        }
        const next = fake.messages.get(roomId)?.shift();
        return reply(200, next ?? { chunk: [] });
      }
      if (rest === 'state/m.room.encryption' && request.method === 'GET') {
        return fake.encrypted.has(roomId) ? reply(200, { algorithm: 'm.megolm.v1.aes-sha2' }) : reply(404, { errcode: 'M_NOT_FOUND' });
      }
      const send = /^send\/m\.room\.message\/(.+)$/.exec(rest);
      if (send !== null && request.method === 'PUT') {
        const txn = decodeURIComponent(send[1] ?? '');
        const behaviour = fake.behaviour.get(txn) ?? fake.always.get(txn) ?? 'answer';
        fake.behaviour.delete(txn);
        if (behaviour === 'refuse-500') return reply(500, { errcode: 'M_UNKNOWN', error: 'down' });
        if (behaviour === 'forbid-403') return reply(403, { errcode: 'M_FORBIDDEN', error: 'not in the room' });
        if (behaviour === 'proxy-404') {
          response.writeHead(404, { 'content-type': 'text/html' });
          response.end('<html>not found</html>');
          return;
        }
        let held = fake.posted.find((event) => event.txn === txn);
        if (held === undefined) {
          held = { room: roomId, txn, eventId: `$event${fake.posted.length + 1}`, content: JSON.parse(body) as Record<string, unknown> };
          fake.posted.push(held);
        }
        // The homeserver took the event either way: a hang leaves the caller with no answer, a 500 with a wrong one.
        if (behaviour === 'store-then-hang') return;
        if (behaviour === 'store-then-500') return reply(500, { errcode: 'M_UNKNOWN', error: 'lost the answer' });
        return reply(200, { event_id: held.eventId });
      }
      return reply(404, { errcode: 'M_UNRECOGNIZED' });
    });
  });
  servers.push(server);
  // A homeserver keeps a client's connection open across a long pause, so the fake does too and a sync after thousands of events never meets a socket it closed.
  server.keepAliveTimeout = 120_000;
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const { port } = server.address() as AddressInfo;
  return { ...fake, url: `http://127.0.0.1:${port}` };
}

// ───────────────────────────────────────────────────────────────────
// 2. WORLDS
// ───────────────────────────────────────────────────────────────────

/** A temp world with the token and the homeserver address stored under the default names. */
function matrixWorld(homeserver: string): TemporaryStateRoot {
  const world = temporaryStateRoot();
  for (const [name, value] of [['matrix', TOKEN], [`matrix${MATRIX_HOMESERVER_SUFFIX}`, homeserver]] as const) {
    const stored = setSecret({ stateRoot: world.stateRoot, identity: world.identity, name, value, store: 'file', setBy: null, env: { PATH: '' } });
    if (!stored.ok) throw new Error(`${name}: ${stored.reason}`);
  }
  return world;
}

/** The transport over one world, with a short send timeout so an uncertain send ends quickly, and every log line kept. */
function transportFor(world: TemporaryStateRoot, logs: string[] = [], extra: { sleep?: (ms: number) => Promise<void>; now?: () => Date; sendTimeoutMs?: number } = {}): MatrixTransport {
  return createMatrixTransport({
    ...(extra.now !== undefined ? { now: extra.now } : {}),
    stateRoot: world.stateRoot,
    identity: world.identity,
    checkoutRoot: world.checkoutRoot,
    secretName: 'matrix',
    env: world.env,
    resolveEnv: world.env,
    sendTimeoutMs: extra.sendTimeoutMs ?? 300,
    syncTimeoutMs: 0,
    sleep: extra.sleep ?? (async () => {}),
    log: (line) => { logs.push(line); },
  });
}

/** One text message event from one sender in one room. */
function textEvent(eventId: string, text: string, sender = ADA): Record<string, unknown> {
  return { type: 'm.room.message', event_id: eventId, sender, origin_server_ts: 1764104700000, content: { msgtype: 'm.text', body: text } };
}

/** A sync body that hands each room its events, in order. */
function batch(nextBatch: string, rooms: Record<string, unknown[]>, state: Record<string, unknown[]> = {}): Record<string, unknown> {
  const join: Record<string, unknown> = {};
  for (const room of new Set([...Object.keys(rooms), ...Object.keys(state)])) {
    join[room] = { timeline: { events: rooms[room] ?? [] }, state: { events: state[room] ?? [] } };
  }
  return { next_batch: nextBatch, rooms: { join } };
}

/** Run the first sync, which only learns the position, so the next sync's events reach the pipeline. */
async function learnPosition(transport: MatrixTransport, fake: FakeHomeserver): Promise<void> {
  fake.syncs.push({ next_batch: 's-first' });
  const first = await transport.syncOnce();
  if (!first.ok) throw new Error(`the first sync failed: ${first.detail}`);
}

/** Link the operator's direct room to ada, the roster owner. */
function linkAda(world: TemporaryStateRoot, room = ROOM): void {
  rosterAdd(world.stateRoot, world.identity, 'ada', 'owner');
  const started = startLink({ stateRoot: world.stateRoot, identity: world.identity, channel: 'matrix', actor: 'ada' });
  if (!started.ok) throw new Error(started.reason);
  const paired = pairChat({ stateRoot: world.stateRoot, identity: world.identity, channel: 'matrix', chatId: room, senderId: ADA, text: started.value.code });
  if (!paired.ok || paired.value.kind !== 'linked') throw new Error('expected a linked matrix room');
}

/** Every line queued to one room, in the order the queue lists them. */
function roomLines(world: TemporaryStateRoot, room = ROOM): string[] {
  return listQueueEntries(world.stateRoot, world.identity)
    .filter((entry) => entry.channel === 'matrix' && entry.conversationId === room)
    .map((entry) => entry.text);
}

/** An open needs-you item with two named options, prepared as a run prepares it, so a reply picks one by its number. */
function openItem(world: TemporaryStateRoot): NeedsYouItem {
  approveChannelBot(world, 'digest');
  const now = new Date();
  const id = newRunId(now);
  const prepared = prepareApprovalItem({
    id,
    runId: id,
    botId: 'digest',
    identity: world.identity,
    question: 'Which way?',
    options: ['merge', 'open a PR'],
    createdAt: now.toISOString(),
    expiresAt: needsYouExpiry(now, 7),
    evidence: [],
    prompt: 'The parked prompt.',
    specFolder: null,
    answer: null,
    resumeRequestId: null,
  });
  if (!prepared.ok) throw new Error(prepared.reason);
  const written = writeNeedsYouItem(world.stateRoot, prepared.value);
  if (!written.ok) throw new Error(written.reason);
  return prepared.value;
}

/** The drain hooks the CLI passes, so a prompt entry writes its approval index entry before it is sent. */
function promptHooks(world: TemporaryStateRoot): DrainHooks {
  return {
    beforeSend: (entry: QueueEntry) => {
      const written = writePromptEntry({ stateRoot: world.stateRoot, identity: world.identity, itemId: entry.itemId as string, channel: entry.channel, conversation: entry.conversationId });
      return written.ok ? { ok: true, value: { choices: written.value.choices } } : written;
    },
  };
}

/** A drain instant a little ahead of the wall clock, so an entry queued a moment ago is due. */
function soon(offsetMs = 0): Date {
  return new Date(Date.now() + 1_000 + offsetMs);
}

/** Every PUT the homeserver received, by the transaction id it named. */
function putTxns(fake: FakeHomeserver): string[] {
  return fake.requests.filter((request) => request.method === 'PUT').map((request) => decodeURIComponent(request.path.slice(request.path.lastIndexOf('/') + 1)));
}

/** Queue one prompt for an open item to the operator's room. */
function queuePrompt(world: TemporaryStateRoot, item: NeedsYouItem, room = ROOM, now?: Date): string {
  const key = noticeKey(item.runId, 'matrix');
  const prompt = `Skilled bot digest: needs your decision\n${item.question}\n\n1  merge\n2  open a PR`;
  const queued = enqueueChannel({ stateRoot: world.stateRoot, identity: world.identity, key, channel: 'matrix', conversationId: room, text: prompt, itemId: item.id, runId: null, now });
  if (!queued.ok) throw new Error(queued.reason);
  return key;
}

/** The text bodies the homeserver holds for one room, in posting order. */
function bodiesIn(fake: FakeHomeserver, room = ROOM): unknown[] {
  return fake.posted.filter((event) => event.room === room).map((event) => event.content.body);
}

// ───────────────────────────────────────────────────────────────────
// 3. THE FAKE AND THE PROBE
// ───────────────────────────────────────────────────────────────────

describe('the fake homeserver and the probe', () => {
  it('answers the probe with the bot user id over the bearer header, and keeps the token out of every URL', async () => {
    const fake = await fakeHomeserver();
    const world = matrixWorld(fake.url);
    const probe = await transportFor(world).probe();
    expect(probe).toEqual({ ok: true, name: BOT });
    expect(fake.requests.map((request) => request.path)).toEqual(['/_matrix/client/v3/account/whoami']);
    expect(fake.requests[0]?.headers.authorization).toBe(`Bearer ${TOKEN}`);
    for (const request of fake.requests) expect(`${request.path}?${request.query.toString()}`).not.toContain(TOKEN);
  });

  it('reads a refused token as rejected, and refuses a plain http homeserver that is not on this machine before any call', async () => {
    const fake = await fakeHomeserver();
    const world = matrixWorld(fake.url);
    const stored = setSecret({ stateRoot: world.stateRoot, identity: world.identity, name: 'matrix', value: 'syt_revokedtoken0000000000', store: 'file', setBy: null, env: { PATH: '' } });
    expect(stored.ok).toBe(true);
    const rejected = await transportFor(world).probe();
    expect(rejected).toMatchObject({ ok: false, kind: 'rejected' });
    expect(JSON.stringify(rejected)).not.toContain('syt_revokedtoken0000000000');

    expect(matrixHomeserverBase('http://matrix.example.org')).toMatchObject({ ok: false });
    expect(matrixHomeserverBase('https://matrix.example.org/')).toEqual({ ok: true, value: 'https://matrix.example.org' });
    expect(matrixHomeserverBase('http://127.0.0.1:8008')).toEqual({ ok: true, value: 'http://127.0.0.1:8008' });
    const remote = matrixWorld('http://matrix.example.org');
    const refused = await transportFor(remote).probe();
    expect(refused).toMatchObject({ ok: false, kind: 'failed' });
    if (refused.ok) throw new Error('a plain http remote homeserver passed the probe');
    expect(refused.detail).toContain('matrix-homeserver-invalid');
  });
});

// ───────────────────────────────────────────────────────────────────
// 4. THE TRANSACTION ID
// ───────────────────────────────────────────────────────────────────

describe('txnId: a repeated uncertain send posts one message', () => {
  it('derives one id per entry key and part, the same on every call', () => {
    expect(matrixTxnId('notice-run-1-matrix', 0)).toBe(matrixTxnId('notice-run-1-matrix', 0));
    expect(matrixTxnId('notice-run-1-matrix', 0)).not.toBe(matrixTxnId('notice-run-1-matrix', 1));
    expect(matrixTxnId('notice-run-1-matrix', 0)).not.toBe(matrixTxnId('notice-run-2-matrix', 0));
    expect(matrixTxnId('notice-run-1-matrix', 3)).toMatch(/^[A-Za-z0-9-]+$/);
  });

  it('retries a send that timed out after the homeserver took it, and the room holds the message once', async () => {
    const fake = await fakeHomeserver();
    const world = matrixWorld(fake.url);
    const key = noticeKey('run-txn-1', 'matrix');
    const queued = enqueueChannel({ stateRoot: world.stateRoot, identity: world.identity, key, channel: 'matrix', conversationId: ROOM, text: 'The digest is ready.', runId: null });
    expect(queued.ok).toBe(true);
    fake.behaviour.set(matrixTxnId(key, 0), 'store-then-hang');

    const transport = transportFor(world);
    const start = soon();
    const first = await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { matrix: transport }, now: start });
    // The send timed out with the event already stored. It may have landed, and the queue keeps it to retry under the same id instead of leaving it unknown.
    expect(first.unknown).toEqual([]);
    const waiting = readQueueEntry(world.stateRoot, world.identity, key);
    expect(waiting).toMatchObject({ ok: true, value: { state: 'queued', attempts: 1, mayHaveLanded: true, error: { kind: 'transport-error', retryable: true, sentBeforeError: true } } });
    expect(fake.posted).toHaveLength(1);

    const second = await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { matrix: transport }, now: new Date(start.getTime() + 60_000) });
    expect(second.unknown).toEqual([]);
    const delivered = readQueueEntry(world.stateRoot, world.identity, key);
    expect(delivered).toMatchObject({ ok: true, value: { state: 'delivered', platformMessageIds: ['$event1'] } });
    expect(delivered.ok && delivered.value.mayHaveLanded).toBeUndefined();
    // Two PUTs under one transaction id, one event in the room.
    const puts = fake.requests.filter((request) => request.method === 'PUT');
    expect(puts.map((request) => request.path)).toEqual([puts[0]?.path, puts[0]?.path]);
    expect(bodiesIn(fake)).toEqual(['The digest is ready.']);
  });

  it('resumes a long message at the part whose answer was lost, under the id of that part, and posts no part twice', async () => {
    const fake = await fakeHomeserver();
    const world = matrixWorld(fake.url);
    const key = noticeKey('run-txn-2', 'matrix');
    const text = `${'a'.repeat(MATRIX_CHUNK_BYTES)}${'b'.repeat(10)}`;
    expect(enqueueChannel({ stateRoot: world.stateRoot, identity: world.identity, key, channel: 'matrix', conversationId: ROOM, text, runId: null }).ok).toBe(true);
    fake.behaviour.set(matrixTxnId(key, 1), 'store-then-500');

    const transport = transportFor(world);
    const start = soon();
    await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { matrix: transport }, now: start });
    const stopped = readQueueEntry(world.stateRoot, world.identity, key);
    if (!stopped.ok) throw new Error(stopped.reason);
    expect(stopped.value.state).toBe('queued');
    expect(stopped.value.parts.map((part) => part.state)).toEqual(['delivered', 'queued']);

    await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { matrix: transport }, now: new Date(start.getTime() + 60_000) });
    const done = readQueueEntry(world.stateRoot, world.identity, key);
    expect(done).toMatchObject({ ok: true, value: { state: 'delivered', platformMessageIds: ['$event1', '$event2'] } });
    expect(bodiesIn(fake)).toEqual(['a'.repeat(MATRIX_CHUNK_BYTES), 'b'.repeat(10)]);
    // Part 1 was posted once; part 2 twice under its own id, which the homeserver answered with the event it held.
    const paths = fake.requests.filter((request) => request.method === 'PUT').map((request) => request.path.slice(request.path.lastIndexOf('/') + 1));
    expect(paths).toEqual([matrixTxnId(key, 0), matrixTxnId(key, 1), matrixTxnId(key, 1)]);
  });

  it('keeps an entry queued with its attempts unchanged when the homeserver cannot be reached, and posts nothing', async () => {
    // A port that was bound and closed again refuses the connection, the cause code that proves nothing left the host.
    const closed = createServer();
    await new Promise<void>((resolve) => closed.listen(0, '127.0.0.1', () => resolve()));
    const { port } = closed.address() as AddressInfo;
    await new Promise<void>((resolve) => closed.close(() => resolve()));
    const world = matrixWorld(`http://127.0.0.1:${port}`);
    const key = noticeKey('run-txn-3', 'matrix');
    expect(enqueueChannel({ stateRoot: world.stateRoot, identity: world.identity, key, channel: 'matrix', conversationId: ROOM, text: 'hello', runId: null }).ok).toBe(true);
    const report = await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { matrix: transportFor(world) } });
    expect(report.refusal?.reason).toBe('channel-offline');
    expect(readQueueEntry(world.stateRoot, world.identity, key)).toMatchObject({ ok: true, value: { state: 'queued', attempts: 0 } });
    expect(report.refusal?.detail).not.toContain(TOKEN);
  });

  it('reads a server error or a 4xx with no Matrix code as may-have-landed and safe to repeat, and a refusal such as a room the bot is not in as final', async () => {
    const fake = await fakeHomeserver();
    const world = matrixWorld(fake.url);
    const transport = transportFor(world);
    fake.behaviour.set(matrixTxnId('send-error-1', 0), 'refuse-500');
    const retried = await transport.send({ kind: 'text', idempotencyKey: 'send-error-1', conversationId: ROOM, text: 'hi', itemId: null, choices: null });
    expect(retried).toMatchObject({ ok: false, error: { kind: 'server-error', retryable: true, sentBeforeError: true, idempotentRetry: true } });
    // A proxy page with no Matrix error code proves nothing about what the homeserver stored.
    fake.behaviour.set(matrixTxnId('send-error-3', 0), 'proxy-404');
    const proxied = await transport.send({ kind: 'text', idempotencyKey: 'send-error-3', conversationId: ROOM, text: 'hi', itemId: null, choices: null });
    expect(proxied).toMatchObject({ ok: false, error: { kind: 'unconfirmed-refusal', retryable: true, sentBeforeError: true, idempotentRetry: true } });
    fake.behaviour.set(matrixTxnId('send-error-2', 0), 'forbid-403');
    const refused = await transport.send({ kind: 'text', idempotencyKey: 'send-error-2', conversationId: ROOM, text: 'hi', itemId: null, choices: null });
    expect(refused).toMatchObject({ ok: false, error: { kind: 'rejected', retryable: false, sentBeforeError: false } });
    if (refused.ok) throw new Error('a refused send returned a receipt');
    expect(refused.error.message).toContain('M_FORBIDDEN');
    expect(refused.error.message).not.toContain(TOKEN);
  });

  it('ends a prompt unknown, never failed, after five uncertain tries, and keeps it in the answer index', async () => {
    const fake = await fakeHomeserver();
    const world = matrixWorld(fake.url);
    const item = openItem(world);
    const key = queuePrompt(world, item);
    fake.always.set(matrixTxnId(key, 0), 'store-then-500');
    const failedHook: string[] = [];
    const hooks: DrainHooks = { ...promptHooks(world), afterFailed: (entry) => { failedHook.push(entry.idempotencyKey); } };

    const transport = transportFor(world);
    const start = soon();
    for (let pass = 0; pass < 5; pass += 1) {
      await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { matrix: transport }, hooks, now: new Date(start.getTime() + pass * 3_600_000) });
    }
    const ended = readQueueEntry(world.stateRoot, world.identity, key);
    expect(ended).toMatchObject({ ok: true, value: { state: 'unknown', attempts: 5, error: { kind: 'server-error', sentBeforeError: true } } });
    expect(ended.ok && ended.value.parts.map((part) => part.state)).toEqual(['unknown']);
    // Five tries under one id, one message in the room, and the prompt can still be answered on the host.
    expect(putTxns(fake)).toEqual(Array.from({ length: 5 }, () => matrixTxnId(key, 0)));
    expect(fake.posted).toHaveLength(1);
    expect(failedHook).toEqual([]);
    const index = readApprovalIndex(world.stateRoot, world.identity);
    expect(index.ok && index.value.index.prompts[item.id]).toBeTruthy();
  });

  it('ends a prompt unknown, never failed, when a retry after an uncertain try meets a definite refusal', async () => {
    const fake = await fakeHomeserver();
    const world = matrixWorld(fake.url);
    const item = openItem(world);
    const key = queuePrompt(world, item);
    fake.behaviour.set(matrixTxnId(key, 0), 'store-then-500');
    const failedHook: string[] = [];
    const hooks: DrainHooks = { ...promptHooks(world), afterFailed: (entry) => { failedHook.push(entry.idempotencyKey); } };

    const transport = transportFor(world);
    const start = soon();
    await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { matrix: transport }, hooks, now: start });
    fake.behaviour.set(matrixTxnId(key, 0), 'forbid-403');
    const second = await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { matrix: transport }, hooks, now: new Date(start.getTime() + 60_000) });
    expect(second.failed).toBe(0);
    // The stored error keeps the refusal's kind but never says nothing landed.
    expect(readQueueEntry(world.stateRoot, world.identity, key)).toMatchObject({ ok: true, value: { state: 'unknown', mayHaveLanded: true, error: { kind: 'rejected', sentBeforeError: true } } });
    expect(failedHook).toEqual([]);
    expect(fake.posted).toHaveLength(1);
    const index = readApprovalIndex(world.stateRoot, world.identity);
    expect(index.ok && index.value.index.prompts[item.id]).toBeTruthy();
  });
});

describe('window: a part in doubt is repeated only while its transaction id still covers it', () => {
  it('does not repeat a part whose first uncertain try is older than the window, and ends the entry unknown', async () => {
    const fake = await fakeHomeserver();
    const world = matrixWorld(fake.url);
    const key = noticeKey('run-window-1', 'matrix');
    expect(enqueueChannel({ stateRoot: world.stateRoot, identity: world.identity, key, channel: 'matrix', conversationId: ROOM, text: 'The digest is ready.', runId: null }).ok).toBe(true);
    fake.behaviour.set(matrixTxnId(key, 0), 'store-then-500');
    let clock = Date.now();
    const transport = transportFor(world, [], { now: () => new Date(clock) });

    const start = soon();
    await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { matrix: transport }, now: start });
    expect(readQueueEntry(world.stateRoot, world.identity, key)).toMatchObject({ ok: true, value: { state: 'queued' } });

    // The host slept past the window, so the homeserver may have forgotten the id and a second PUT could post a second message.
    clock += MATRIX_RETRY_WINDOW_MS + 60_000;
    const late = await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { matrix: transport }, now: new Date(start.getTime() + 3_600_000) });
    expect(late.unknown.map((entry) => entry.idempotencyKey)).toEqual([key]);
    expect(readQueueEntry(world.stateRoot, world.identity, key)).toMatchObject({ ok: true, value: { state: 'unknown', error: { kind: 'retry-window-passed', sentBeforeError: true } } });
    expect(putTxns(fake)).toHaveLength(1);
    // The entry ended, so the record of its uncertain try is swept.
    expect(sweepMatrixUncertainTries(world.stateRoot, world.identity)).toBe(1);
    expect(readdirSync(join(matrixStateFolder(world.stateRoot, world.identity), 'uncertain'))).toEqual([]);
  });

  it('does not repeat a part under a new access token, and keeps only a hash of the token', async () => {
    const fake = await fakeHomeserver();
    const world = matrixWorld(fake.url);
    const key = noticeKey('run-window-2', 'matrix');
    expect(enqueueChannel({ stateRoot: world.stateRoot, identity: world.identity, key, channel: 'matrix', conversationId: ROOM, text: 'The digest is ready.', runId: null }).ok).toBe(true);
    fake.behaviour.set(matrixTxnId(key, 0), 'store-then-500');
    const transport = transportFor(world);
    const start = soon();
    await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { matrix: transport }, now: start });

    const folder = join(matrixStateFolder(world.stateRoot, world.identity), 'uncertain');
    for (const name of readdirSync(folder)) expect(readFileSync(join(folder, name), 'utf8')).not.toContain(TOKEN);
    // The entry is still queued, so the sweep keeps its record, whatever its age, for the retry to meet.
    expect(sweepMatrixUncertainTries(world.stateRoot, world.identity, new Date(Date.now() + 7 * 24 * 3_600_000))).toBe(0);
    expect(readdirSync(folder)).toHaveLength(1);

    // The operator replaced the token, whose transaction ids the new one does not share.
    const rotated = 'syt_rotatedtoken9876543210fedcba';
    fake.tokens.add(rotated);
    expect(setSecret({ stateRoot: world.stateRoot, identity: world.identity, name: 'matrix', value: rotated, store: 'file', setBy: null, env: { PATH: '' } }).ok).toBe(true);
    await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { matrix: transport }, now: new Date(start.getTime() + 60_000) });
    expect(readQueueEntry(world.stateRoot, world.identity, key)).toMatchObject({ ok: true, value: { state: 'unknown', error: { kind: 'token-changed' } } });
    expect(putTxns(fake)).toHaveLength(1);
    expect(fake.posted).toHaveLength(1);
  });
});

// ───────────────────────────────────────────────────────────────────
// 5. THE SYNC POSITION
// ───────────────────────────────────────────────────────────────────

describe('resume: the sync loop resumes from its saved next_batch', () => {
  it('skips history on the first sync, saves each position and resumes from it after a restart, taking no earlier event again', async () => {
    const fake = await fakeHomeserver();
    const world = matrixWorld(fake.url);
    const logs: string[] = [];
    const before = transportFor(world, logs);

    // The first sync carries a message from before the listener existed, which is never answered.
    fake.syncs.push(batch('s-1', { [ROOM]: [textEvent('$old', 'from last week')] }));
    expect(await before.syncOnce()).toMatchObject({ ok: true, events: 0 });
    expect(readSyncToken(world.stateRoot, world.identity)).toBe('s-1');
    expect(readSeenRecord(world.stateRoot, world.identity, 'matrix', '$old')).toBeNull();
    expect(logs).toContain('bots: matrix first sync: earlier messages were skipped');

    fake.syncs.push(batch('s-2', { [ROOM]: [textEvent('$a', 'hello')] }));
    expect(await before.syncOnce()).toMatchObject({ ok: true, events: 1 });
    expect(readSyncToken(world.stateRoot, world.identity)).toBe('s-2');
    expect(roomLines(world)).toEqual([REPLIES.M11({ channel: 'matrix' })]);

    // A new transport is a restart. Its first sync names the saved position, and an event handed over again is dropped by its seen record.
    const after = transportFor(world, logs);
    fake.syncs.push(batch('s-3', { [ROOM]: [textEvent('$a', 'hello'), textEvent('$b', 'still there?')] }));
    expect(await after.syncOnce()).toMatchObject({ ok: true, events: 2 });
    const syncs = fake.requests.filter((request) => request.path === '/_matrix/client/v3/sync');
    expect(syncs.map((request) => request.query.get('since'))).toEqual([null, 's-1', 's-2']);
    expect(readSyncToken(world.stateRoot, world.identity)).toBe('s-3');
    // One reply for each event, so $a was taken once.
    expect(listQueueEntries(world.stateRoot, world.identity).filter((entry) => entry.channel === 'matrix')).toHaveLength(2);
  });

  it('keeps the position when a sync body carries no next_batch, and an empty sync moves it on with nothing taken', async () => {
    const fake = await fakeHomeserver();
    const world = matrixWorld(fake.url);
    const transport = transportFor(world);
    await learnPosition(transport, fake);

    fake.syncs.push({ rooms: { join: { [ROOM]: { timeline: { events: [textEvent('$lost', 'hello')] } } } } });
    expect(await transport.syncOnce()).toMatchObject({ ok: false, reason: 'sync-failed' });
    expect(readSyncToken(world.stateRoot, world.identity)).toBe('s-first');
    expect(readSeenRecord(world.stateRoot, world.identity, 'matrix', '$lost')).toBeNull();

    expect(await transport.syncOnce()).toMatchObject({ ok: true, events: 0, emitted: 0 });
    expect(readSyncToken(world.stateRoot, world.identity)).toMatch(/^s-empty-/);
  });

  it('waits out the retry_after_ms a 429 names before it syncs again', async () => {
    const fake = await fakeHomeserver();
    const world = matrixWorld(fake.url);
    const sleeps: number[] = [];
    let transport: MatrixTransport | null = null;
    transport = transportFor(world, [], {
      sleep: async (ms) => {
        sleeps.push(ms);
        await transport?.stop();
      },
    });
    fake.syncFailures.push({ status: 429, body: { errcode: 'M_LIMIT_EXCEEDED', retry_after_ms: 12_345 } });
    await transport.start({ push: () => {} });
    expect(sleeps).toEqual([12_345]);
  });

  it('stops the loop on a token the homeserver no longer accepts, with one needs-you notice', async () => {
    const fake = await fakeHomeserver();
    const world = matrixWorld(fake.url);
    const transport = transportFor(world);
    await learnPosition(transport, fake);
    fake.syncFailures.push({ status: 401, body: { errcode: 'M_UNKNOWN_TOKEN', error: 'Token revoked' } });
    await transport.start({ push: () => {} });
    const rejection = transport.rejection();
    expect(rejection?.itemId).toMatch(/^listen-matrix-/);
    const item = readNeedsYouItem(world.stateRoot, world.identity, rejection?.itemId ?? '');
    expect(item.ok && item.value.question).toContain('bots secret set matrix');
    expect(JSON.stringify(rejection)).not.toContain(TOKEN);
  });
});

// ───────────────────────────────────────────────────────────────────
// 6. ENCRYPTED ROOMS
// ───────────────────────────────────────────────────────────────────

describe('encrypted: an encrypted room is refused with one reply and no plaintext', () => {
  it('refuses a prompt to an encrypted room, sends the one refusal instead, and never the prompt', async () => {
    const fake = await fakeHomeserver();
    const world = matrixWorld(fake.url);
    fake.encrypted.add(ROOM);
    const transport = transportFor(world);

    const item = openItem(world);
    const prompt = 'Skilled bot digest: needs your decision\nWhich way?\n\n1  merge\n2  open a PR';
    const key = noticeKey(item.runId, 'matrix');
    expect(enqueueChannel({ stateRoot: world.stateRoot, identity: world.identity, key, channel: 'matrix', conversationId: ROOM, text: prompt, itemId: item.id, runId: null }).ok).toBe(true);
    const hooks = promptHooks(world);

    const start = soon();
    await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { matrix: transport }, hooks, now: start });
    expect(readQueueEntry(world.stateRoot, world.identity, key)).toMatchObject({ ok: true, value: { state: 'failed', error: { kind: 'room-encrypted', sentBeforeError: false } } });
    expect(roomEncrypted(world.stateRoot, world.identity, ROOM)).toBe(true);
    expect(fake.posted).toEqual([]);

    // The refusal waits behind the failed prompt and goes in the next pass, once. A second prompt queues no second refusal.
    const second = noticeKey('run-encrypted-2', 'matrix');
    expect(enqueueChannel({ stateRoot: world.stateRoot, identity: world.identity, key: second, channel: 'matrix', conversationId: ROOM, text: 'Another notice', runId: null }).ok).toBe(true);
    await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { matrix: transport }, now: new Date(start.getTime() + 1_000) });
    await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { matrix: transport }, now: new Date(start.getTime() + 2_000) });
    expect(bodiesIn(fake)).toEqual([MATRIX_ENCRYPTED_REPLY]);
    expect(readQueueEntry(world.stateRoot, world.identity, second)).toMatchObject({ ok: true, value: { state: 'failed', error: { kind: 'room-encrypted' } } });
    for (const event of fake.posted) expect(JSON.stringify(event.content)).not.toContain('Which way?');
    // The marker answers every later send, so the room state is read once.
    expect(fake.requests.filter((request) => request.path.endsWith('/state/m.room.encryption'))).toHaveLength(1);
  });

  it('answers encrypted messages in a room with one refusal, and learns the room from its state before any message', async () => {
    const fake = await fakeHomeserver();
    const world = matrixWorld(fake.url);
    linkAda(world);
    const transport = transportFor(world);
    await learnPosition(transport, fake);

    const encrypted = (eventId: string): Record<string, unknown> => ({ type: 'm.room.encrypted', event_id: eventId, sender: ADA, origin_server_ts: 1764104700000, content: { algorithm: 'm.megolm.v1.aes-sha2', ciphertext: 'AwgAEo...' } });
    fake.syncs.push(batch('s-2', { [ROOM]: [encrypted('$e1'), encrypted('$e2')] }));
    expect(await transport.syncOnce()).toMatchObject({ ok: true, events: 2, emitted: 0 });
    fake.syncs.push(batch('s-3', { [ROOM]: [encrypted('$e3')] }));
    await transport.syncOnce();
    expect(roomLines(world)).toEqual([MATRIX_ENCRYPTED_REPLY]);

    // A room whose state turned encryption on in this batch never has a message answered into it.
    const other = '!turned:fake.test';
    fake.syncs.push(batch('s-4', { [other]: [textEvent('$plain', 'hello')] }, { [other]: [{ type: 'm.room.encryption', event_id: '$state', sender: ADA, state_key: '', content: { algorithm: 'm.megolm.v1.aes-sha2' } }] }));
    await transport.syncOnce();
    expect(roomEncrypted(world.stateRoot, world.identity, other)).toBe(true);
    // The link reply the plain message drew is refused at the send, and the refusal it queued goes in the next pass.
    await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { matrix: transport }, now: soon() });
    await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { matrix: transport }, now: soon(1_000) });
    expect(bodiesIn(fake, other)).toEqual([MATRIX_ENCRYPTED_REPLY]);
    expect(bodiesIn(fake)).toEqual([MATRIX_ENCRYPTED_REPLY]);
  });
});

// ───────────────────────────────────────────────────────────────────
// 7. ANSWERS AND THE LINK
// ───────────────────────────────────────────────────────────────────

describe('answer: a numbered reply from a linked sender resolves the prompt', () => {
  it('sends the prompt with its numbers, records the reply 2 through the answer path and rewrites the prompt with m.replace', async () => {
    const fake = await fakeHomeserver();
    const world = matrixWorld(fake.url);
    linkAda(world);
    const transport = transportFor(world);
    await learnPosition(transport, fake);

    const item = openItem(world);
    const key = noticeKey(item.runId, 'matrix');
    const prompt = 'Skilled bot digest: needs your decision\nWhich way?\n\n1  merge\n2  open a PR';
    expect(enqueueChannel({ stateRoot: world.stateRoot, identity: world.identity, key, channel: 'matrix', conversationId: ROOM, text: prompt, itemId: item.id, runId: null }).ok).toBe(true);
    const hooks = promptHooks(world);
    await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { matrix: transport }, hooks, now: soon() });
    expect(readQueueEntry(world.stateRoot, world.identity, key)).toMatchObject({ ok: true, value: { state: 'delivered', platformMessageIds: ['$event1'] } });
    expect(bodiesIn(fake)).toEqual([prompt]);

    // The reply quotes the prompt the way a client's reply feature does, and the quote is not read as the answer.
    const reply = { type: 'm.room.message', event_id: '$answer', sender: ADA, origin_server_ts: 1764104760000, content: { msgtype: 'm.text', body: '> <@skilled:fake.test> Which way?\n\n2', 'm.relates_to': { 'm.in_reply_to': { event_id: '$event1' } } } };
    fake.syncs.push(batch('s-answer', { [ROOM]: [reply] }));
    expect(await transport.syncOnce()).toMatchObject({ ok: true, events: 1, emitted: 1 });

    const answered = readNeedsYouItem(world.stateRoot, world.identity, item.id);
    expect(answered.ok && answered.value.answer).toMatchObject({ text: 'open a PR', by: 'ada', surface: 'channel:matrix' });
    expect(roomLines(world)).toContain(REPLIES.M07({ choice: '2', itemId: item.id, actor: 'ada' }));

    // The drain sends the M07 line and the rewrite of the prompt, an m.replace of its last event.
    await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { matrix: transport }, hooks, now: soon(1_000) });
    const edit = fake.posted.find((event) => (event.content['m.relates_to'] as { rel_type?: string } | undefined)?.rel_type === 'm.replace');
    expect(edit?.content['m.relates_to']).toEqual({ rel_type: 'm.replace', event_id: '$event1' });
    expect((edit?.content['m.new_content'] as { body?: string } | undefined)?.body).toMatch(/^Skilled bot digest: needs your decision[\s\S]*\n\nAnswered open a PR by ada from matrix\.$/);
  });

  it('refuses a numbered reply from a sender who is not linked: the room is asked for a link code and nothing is answered', async () => {
    const fake = await fakeHomeserver();
    const world = matrixWorld(fake.url);
    expect(rosterAdd(world.stateRoot, world.identity, 'ada', 'owner').ok).toBe(true);
    const item = openItem(world);
    const transport = transportFor(world);
    await learnPosition(transport, fake);

    fake.syncs.push(batch('s-2', { [ROOM]: [textEvent('$stranger', '2', '@mallory:fake.test')] }));
    expect(await transport.syncOnce()).toMatchObject({ ok: true, emitted: 0 });
    expect(roomLines(world)).toEqual([REPLIES.M11({ channel: 'matrix' })]);
    const untouched = readNeedsYouItem(world.stateRoot, world.identity, item.id);
    expect(untouched.ok && untouched.value.answer).toBeNull();
  });

  it('drops a second person in a linked room without a reply, because that person is not linked to it', async () => {
    const fake = await fakeHomeserver();
    const world = matrixWorld(fake.url);
    linkAda(world);
    const transport = transportFor(world);
    await learnPosition(transport, fake);
    fake.syncs.push(batch('s-2', { [ROOM]: [textEvent('$other', '2', '@grace:fake.test')] }));
    expect(await transport.syncOnce()).toMatchObject({ ok: true, emitted: 0 });
    expect(roomLines(world)).toEqual([]);
    expect(readSeenRecord(world.stateRoot, world.identity, 'matrix', '$other')).not.toBeNull();
  });
});

// ───────────────────────────────────────────────────────────────────
// 8. EVENT SHAPES, INVITES AND VOLUME
// ───────────────────────────────────────────────────────────────────

describe('events the pipeline passes over', () => {
  it('skips and logs a malformed event, and still takes the valid event after it', async () => {
    const fake = await fakeHomeserver();
    const world = matrixWorld(fake.url);
    linkAda(world);
    const logs: string[] = [];
    const transport = transportFor(world, logs);
    await learnPosition(transport, fake);

    fake.syncs.push(batch('s-2', { [ROOM]: [
      { type: 'm.room.message', sender: ADA, content: { msgtype: 'm.text', body: 'no id' } },
      'not an event',
      { type: 'm.room.message', event_id: '$nobody', sender: ADA, content: { msgtype: 'm.text', body: 42 } },
      textEvent('$good', 'hello'),
    ] }));
    expect(await transport.syncOnce()).toMatchObject({ ok: true, events: 4, emitted: 1 });
    expect(logs.filter((line) => line.includes('unexpected shape'))).toHaveLength(3);
    expect(readSeenRecord(world.stateRoot, world.identity, 'matrix', '$good')).not.toBeNull();
  });

  it('passes over its own messages, notices, edits and other event types, and answers one attachment per room', async () => {
    const fake = await fakeHomeserver();
    const world = matrixWorld(fake.url);
    linkAda(world);
    const transport = transportFor(world);
    await learnPosition(transport, fake);

    const image = (eventId: string): Record<string, unknown> => ({ type: 'm.room.message', event_id: eventId, sender: ADA, origin_server_ts: 1, content: { msgtype: 'm.image', body: 'photo.png', url: 'mxc://fake.test/abc' } });
    fake.syncs.push({
      next_batch: 's-2',
      rooms: {
        join: { [ROOM]: { timeline: { events: [
          textEvent('$mine', 'a reply the bot sent', BOT),
          { type: 'm.room.message', event_id: '$notice', sender: ADA, origin_server_ts: 1, content: { msgtype: 'm.notice', body: 'from another bot' } },
          { type: 'm.room.message', event_id: '$edit', sender: ADA, origin_server_ts: 1, content: { msgtype: 'm.text', body: '* hello', 'm.relates_to': { rel_type: 'm.replace', event_id: '$x' } } },
          { type: 'm.reaction', event_id: '$react', sender: ADA, origin_server_ts: 1, content: {} },
          image('$img1'),
          image('$img2'),
        ] } } },
      },
    });
    expect(await transport.syncOnce()).toMatchObject({ ok: true, events: 6, emitted: 0 });
    expect(roomLines(world)).toEqual(['Attachments are not supported yet. Send the message as text.']);
  });

  it('takes 500 events across five rooms in order per room, and 100 events in one sync without a slowdown that grows with the batch', async () => {
    const fake = await fakeHomeserver();
    const world = matrixWorld(fake.url);
    const rooms = ['!r1:fake.test', '!r2:fake.test', '!r3:fake.test', '!r4:fake.test', '!r5:fake.test'];
    for (const room of rooms) linkAda(world, room);
    // The loop's fake hands each batch out once, so a call that times out under a loaded machine would lose it; the volume case uses the real send limit.
    const transport = transportFor(world, [], { sendTimeoutMs: 30_000 });
    await learnPosition(transport, fake);

    const hundred = Array.from({ length: 100 }, (_, at) => textEvent(`$t${at}`, `note ${at}`));
    fake.syncs.push(batch('s-100', { [rooms[0] as string]: hundred }));
    const timed = transportFor(world, [], { sendTimeoutMs: 30_000 });
    const began = performance.now();
    expect(await timed.syncOnce()).toMatchObject({ ok: true, events: 100, emitted: 100 });
    // About a third of a second on an idle machine. The bound is wide, because parallel suites slow every file write, and it still catches a pass that grows with the queue.
    expect(performance.now() - began).toBeLessThan(10_000);

    const spread: Record<string, unknown[]> = {};
    for (const room of rooms) spread[room] = Array.from({ length: 100 }, (_, at) => textEvent(`$${room}-${at}`, `line ${at}`));
    fake.syncs.push(batch('s-500', spread));
    // The loop hands every taken event to its sink, and the sink stops the loop once all 500 arrived.
    const pushed: ChannelInbound[] = [];
    await transport.start({
      push: (inbound) => {
        pushed.push(inbound);
        if (pushed.length === 500) void transport.stop();
      },
    });
    expect(pushed).toHaveLength(500);
    for (const room of rooms) {
      expect(pushed.filter((inbound) => inbound.conversation.id === room).map((inbound) => inbound.text)).toEqual(Array.from({ length: 100 }, (_, at) => `line ${at}`));
    }
  }, 120_000);
});

// ───────────────────────────────────────────────────────────────────
// 9. INVITES, SHARED ROOMS, GAPS AND REPLY TARGETS
// ───────────────────────────────────────────────────────────────────

/** An invite as a sync carries it: the bot's own invite from the inviter, the inviter's membership and anyone else already in the room. */
function inviteFrom(inviter: string, extra: { direct?: boolean; others?: string[] } = {}): Record<string, unknown> {
  const events = [
    { type: 'm.room.member', state_key: BOT, sender: inviter, content: { membership: 'invite', ...(extra.direct === true ? { is_direct: true } : {}) } },
    { type: 'm.room.member', state_key: inviter, sender: inviter, content: { membership: 'join' } },
    ...(extra.others ?? []).map((user) => ({ type: 'm.room.member', state_key: user, sender: user, content: { membership: 'join' } })),
  ];
  return { invite_state: { events } };
}

/** Whether the bot asked to join one room. */
function joinedRoom(fake: FakeHomeserver, room: string): boolean {
  return fake.requests.some((request) => request.method === 'POST' && request.path === `/_matrix/client/v3/rooms/${encodeURIComponent(room)}/join`);
}

describe('invite: the bot joins only a room a linked person or a waiting link code opens', () => {
  it('leaves a stranger invite unanswered and joins the direct chat a linked person opens', async () => {
    const fake = await fakeHomeserver();
    const world = matrixWorld(fake.url);
    linkAda(world);
    const logs: string[] = [];
    const transport = transportFor(world, logs);
    await learnPosition(transport, fake);

    const strangers = '!strangers:fake.test';
    const adas = '!second:fake.test';
    fake.syncs.push({ next_batch: 's-2', rooms: { invite: { [strangers]: inviteFrom('@mallory:fake.test', { direct: true }), [adas]: inviteFrom(ADA, { direct: true }) } } });
    expect(await transport.syncOnce()).toMatchObject({ ok: true });
    expect(joinedRoom(fake, strangers)).toBe(false);
    expect(joinedRoom(fake, adas)).toBe(true);
    expect(logs.some((line) => line.includes('left an invite unanswered'))).toBe(true);
    // Nothing is sent to the stranger's room, and the stranger never reaches the link code.
    expect(roomLines(world, strangers)).toEqual([]);
    expect(fake.requests.some((request) => request.path.includes(encodeURIComponent(strangers)) && request.method !== 'GET' && !request.path.endsWith('/join'))).toBe(false);
  });

  it('joins the one direct chat close to a waiting code, kept from before it, never an old one, a crowded one or a second one, and keeps it once linked', async () => {
    const fake = await fakeHomeserver();
    const world = matrixWorld(fake.url);
    rosterAdd(world.stateRoot, world.identity, 'ada', 'owner');
    let clock = Date.now();
    const transport = transportFor(world, [], { now: () => new Date(clock) });
    await learnPosition(transport, fake);

    const old = '!old:fake.test';
    const direct = '!direct-new:fake.test';
    const crowded = '!crowded:fake.test';
    const late = '!late:fake.test';
    fake.syncs.push({ next_batch: 's-2', rooms: { invite: { [old]: inviteFrom('@mallory:fake.test', { direct: true }) } } });
    await transport.syncOnce();
    clock += 30 * 60_000;
    // The operator opens the direct chat before setup issues the code, so no code waits yet and nothing is joined.
    fake.syncs.push({ next_batch: 's-3', rooms: { invite: { [direct]: inviteFrom(ADA, { direct: true }), [crowded]: inviteFrom('@eve:fake.test', { direct: true, others: ['@grace:fake.test'] }) } } });
    await transport.syncOnce();
    expect(joinedRoom(fake, old)).toBe(false);
    expect(joinedRoom(fake, direct)).toBe(false);

    const code = startLink({ stateRoot: world.stateRoot, identity: world.identity, channel: 'matrix', actor: 'ada', now: new Date(clock) });
    if (!code.ok) throw new Error(code.reason);
    // The kept invite is checked again though this sync does not show it, and it is the only one that qualifies.
    await transport.syncOnce();
    expect(joinedRoom(fake, direct)).toBe(true);
    expect(joinedRoom(fake, old)).toBe(false);
    expect(joinedRoom(fake, crowded)).toBe(false);

    // The window admits one room per code, so a later direct invite is not joined.
    fake.syncs.push({ next_batch: 's-5', rooms: { invite: { [late]: inviteFrom('@grace:fake.test', { direct: true }) } } });
    await transport.syncOnce();
    expect(joinedRoom(fake, late)).toBe(false);

    // The operator sends the code from the joined room, which links it and closes the window with the room kept.
    fake.syncs.push(batch('s-6', { [direct]: [textEvent('$code', code.value.code)] }));
    await transport.syncOnce();
    const links = readLinks(world.stateRoot, world.identity);
    expect(links.ok && links.value.links[`matrix:${direct}`]?.senderId).toBe(ADA);
    await transport.syncOnce();
    expect(fake.requests.some((request) => request.path.endsWith('/leave'))).toBe(false);
  });

  it('joins a lone invite whose member list shows a third person and leaves it at once', async () => {
    const fake = await fakeHomeserver();
    const world = matrixWorld(fake.url);
    rosterAdd(world.stateRoot, world.identity, 'ada', 'owner');
    const transport = transportFor(world);
    await learnPosition(transport, fake);
    expect(startLink({ stateRoot: world.stateRoot, identity: world.identity, channel: 'matrix', actor: 'ada' }).ok).toBe(true);
    const hidden = '!hidden-crowd:fake.test';
    fake.members.set(hidden, [BOT, ADA, '@grace:fake.test']);
    fake.syncs.push({ next_batch: 's-2', rooms: { invite: { [hidden]: inviteFrom(ADA, { direct: true }) } } });
    await transport.syncOnce();
    expect(joinedRoom(fake, hidden)).toBe(true);
    expect(fake.requests.some((request) => request.method === 'POST' && request.path.endsWith(`${encodeURIComponent(hidden)}/leave`))).toBe(true);
    expect(readRoomMembers(world.stateRoot, world.identity, hidden)).toBe(3);
  });

  it('joins nothing when a flood of one stranger\'s invites meets the operator\'s, and keeps one slot per inviter', async () => {
    const fake = await fakeHomeserver();
    const world = matrixWorld(fake.url);
    rosterAdd(world.stateRoot, world.identity, 'ada', 'owner');
    const logs: string[] = [];
    const transport = transportFor(world, logs);
    await learnPosition(transport, fake);

    const operators = '!operator:fake.test';
    fake.syncs.push({ next_batch: 's-2', rooms: { invite: { [operators]: inviteFrom(ADA, { direct: true }) } } });
    await transport.syncOnce();
    const flood: Record<string, unknown> = {};
    for (let at = 0; at < 25; at += 1) flood[`!flood${at}:fake.test`] = inviteFrom('@mallory:fake.test', { direct: true });
    fake.syncs.push({ next_batch: 's-3', rooms: { invite: flood } });
    await transport.syncOnce();
    const code = startLink({ stateRoot: world.stateRoot, identity: world.identity, channel: 'matrix', actor: 'ada' });
    if (!code.ok) throw new Error(code.reason);
    await transport.syncOnce();

    expect(fake.requests.filter((request) => request.path.endsWith('/join'))).toEqual([]);
    // The crowd is recorded under the code, so setup can tell the operator who opened the chats.
    expect(readMatrixWindowCrowd(world.stateRoot, world.identity, code.value.expiresAt)?.slice().sort()).toEqual([ADA, '@mallory:fake.test']);
    const kept = JSON.parse(readFileSync(join(matrixStateFolder(world.stateRoot, world.identity), 'invites.json'), 'utf8')) as { invites: Record<string, { inviter: string }> };
    expect(Object.values(kept.invites).map((invite) => invite.inviter).sort()).toEqual([ADA, '@mallory:fake.test']);
    expect(Object.keys(kept.invites)).toContain(operators);
    expect(logs.some((line) => line.includes('joined no invite for the link code') && line.includes(ADA) && line.includes('@mallory:fake.test'))).toBe(true);
  });

  it('counts a wrong code from any window room toward one limit, so 2000 guesses spend the code and the right one never links', async () => {
    const fake = await fakeHomeserver();
    const world = matrixWorld(fake.url);
    linkAda(world);
    const transport = transportFor(world, [], { sendTimeoutMs: 30_000 });
    await learnPosition(transport, fake);
    const strangers = '!won-window:fake.test';
    const mallory = '@mallory:fake.test';
    fake.members.set(strangers, [BOT, mallory]);
    const code = startLink({ stateRoot: world.stateRoot, identity: world.identity, channel: 'matrix', actor: 'ada' });
    if (!code.ok) throw new Error(code.reason);
    // The stranger's direct chat is the only one near the code, so it wins the window and is joined.
    fake.syncs.push({ next_batch: 's-2', rooms: { invite: { [strangers]: inviteFrom(mallory, { direct: true }) } } });
    await transport.syncOnce();
    expect(joinedRoom(fake, strangers)).toBe(true);

    const wrong = (at: number): string => String((Number(code.value.code) + 1 + at) % 1_000_000).padStart(6, '0');
    // Four guesses come from the room that won the window and the rest from a room already linked, so the fifth guess only spends the code if both rooms share one count.
    const guesses = [
      ...Array.from({ length: 4 }, (_, at) => textEvent(`$guess${at}`, wrong(at), mallory)),
      ...Array.from({ length: 1996 }, (_, at) => textEvent(`$guess${at + 4}`, wrong(at + 4), ADA)),
    ];
    fake.syncs.push(batch('s-3', { [strangers]: guesses.slice(0, 4), [ROOM]: guesses.slice(4) }));
    expect(await transport.syncOnce()).toMatchObject({ ok: true, events: 2000 });
    const spent = readLinks(world.stateRoot, world.identity);
    if (!spent.ok) throw new Error(spent.reason);
    expect(spent.value.codes.matrix).toBeUndefined();
    expect(spent.value.lockouts).toEqual({});
    expect(roomLines(world, strangers)).toEqual([
      REPLIES.M12({ codesLeft: 4 }),
      REPLIES.M12({ codesLeft: 3 }),
      REPLIES.M12({ codesLeft: 2 }),
      REPLIES.M12({ codesLeft: 1 }),
    ]);
    const locked = roomLines(world, ROOM);
    expect(locked).toHaveLength(1);
    expect(locked[0]).toMatch(/^This chat is locked for [0-9]+ more seconds after five wrong codes\.$/);

    // The right code afterwards meets the window's lock rather than pairing, and the closed window leaves the room.
    fake.syncs.push(batch('s-4', { [strangers]: [textEvent('$late', code.value.code, mallory)] }));
    expect(await transport.syncOnce()).toMatchObject({ ok: true });
    const after = readLinks(world.stateRoot, world.identity);
    if (!after.ok) throw new Error(after.reason);
    expect(after.value.links[`matrix:${strangers}`]).toBeUndefined();
    expect(roomLines(world, strangers)).toHaveLength(5);
    expect(roomLines(world, strangers)[4]).toMatch(/^This chat is locked for [0-9]+ more seconds after five wrong codes\.$/);
    expect(fake.requests.some((request) => request.method === 'POST' && request.path.endsWith(`${encodeURIComponent(strangers)}/leave`))).toBe(true);
  }, 120_000);

  it('lifts the window lock once its five minutes pass, so a new code counts from zero', async () => {
    const fake = await fakeHomeserver();
    const world = matrixWorld(fake.url);
    linkAda(world);
    let clock = Date.now();
    const transport = transportFor(world, [], { now: () => new Date(clock) });
    await learnPosition(transport, fake);
    const wrong = (code: string, at: number): string => String((Number(code) + 1 + at) % 1_000_000).padStart(6, '0');
    const first = startLink({ stateRoot: world.stateRoot, identity: world.identity, channel: 'matrix', actor: 'ada', now: new Date(clock) });
    if (!first.ok) throw new Error(first.reason);

    // Five guesses from the room already linked spend the code and lock the window, though no room was joined for it.
    fake.syncs.push(batch('s-2', { [ROOM]: Array.from({ length: 5 }, (_, at) => textEvent(`$spent${at}`, wrong(first.value.code, at), ADA)) }));
    await transport.syncOnce();
    expect(roomLines(world, ROOM).at(-1)).toMatch(/^This chat is locked for [0-9]+ more seconds after five wrong codes\.$/);

    // Past the lock a guess counts again, so a fresh code is guessed against normally instead of being refused as locked.
    clock += PAIR_LOCKOUT_SECS * 1000 + 60_000;
    const second = startLink({ stateRoot: world.stateRoot, identity: world.identity, channel: 'matrix', actor: 'ada', now: new Date(clock) });
    if (!second.ok) throw new Error(second.reason);
    fake.syncs.push(batch('s-3', { [ROOM]: [textEvent('$fresh', wrong(second.value.code, 0), ADA)] }));
    await transport.syncOnce();
    expect(roomLines(world, ROOM).at(-1)).toBe(REPLIES.M12({ codesLeft: 4 }));
  });

  it('leaves a room joined for a code that ran out unused', async () => {
    const fake = await fakeHomeserver();
    const world = matrixWorld(fake.url);
    rosterAdd(world.stateRoot, world.identity, 'ada', 'owner');
    let clock = Date.now();
    const transport = transportFor(world, [], { now: () => new Date(clock) });
    await learnPosition(transport, fake);
    const room = '!ran-out:fake.test';
    fake.members.set(room, [BOT, ADA]);
    const code = startLink({ stateRoot: world.stateRoot, identity: world.identity, channel: 'matrix', actor: 'ada', now: new Date(clock) });
    if (!code.ok) throw new Error(code.reason);
    fake.syncs.push({ next_batch: 's-2', rooms: { invite: { [room]: inviteFrom(ADA, { direct: true }) } } });
    await transport.syncOnce();
    expect(joinedRoom(fake, room)).toBe(true);

    // Nobody sent the code, so the next sync past its expiry closes the window and leaves the room it had joined.
    clock += LINK_CODE_TTL_MS + 60_000;
    fake.syncs.push({ next_batch: 's-3' });
    await transport.syncOnce();
    expect(fake.requests.some((request) => request.method === 'POST' && request.path.endsWith(`${encodeURIComponent(room)}/leave`))).toBe(true);
  });

  it('admits only the operator\'s own invite to the window once their Matrix id is stored, so a stranger\'s fresh invite neither wins nor crowds it', async () => {
    const fake = await fakeHomeserver();
    const world = matrixWorld(fake.url);
    rosterAdd(world.stateRoot, world.identity, 'ada', 'owner');
    const stored = setSecret({ stateRoot: world.stateRoot, identity: world.identity, name: `matrix${MATRIX_OPERATOR_SUFFIX}`, value: ADA, store: 'file', setBy: null, env: { PATH: '' } });
    if (!stored.ok) throw new Error(stored.reason);
    const transport = transportFor(world);
    await learnPosition(transport, fake);
    const operators = '!operator:fake.test';
    const strangers = '!stranger:fake.test';
    const code = startLink({ stateRoot: world.stateRoot, identity: world.identity, channel: 'matrix', actor: 'ada' });
    if (!code.ok) throw new Error(code.reason);
    fake.syncs.push({ next_batch: 's-2', rooms: { invite: { [strangers]: inviteFrom('@mallory:fake.test', { direct: true }), [operators]: inviteFrom(ADA, { direct: true }) } } });
    await transport.syncOnce();

    expect(joinedRoom(fake, operators)).toBe(true);
    expect(joinedRoom(fake, strangers)).toBe(false);
    expect(readMatrixWindowCrowd(world.stateRoot, world.identity, code.value.expiresAt)).toBeNull();
  });
});

describe('shared: a room with anyone beyond the linked person and the bot is neither read nor sent to', () => {
  it('refuses a send into a room of three and passes over its messages until it is two again', async () => {
    const fake = await fakeHomeserver();
    const world = matrixWorld(fake.url);
    linkAda(world);
    const logs: string[] = [];
    const transport = transportFor(world, logs);
    await learnPosition(transport, fake);

    fake.members.set(ROOM, [BOT, ADA, '@grace:fake.test']);
    const refused = await transport.send({ kind: 'text', idempotencyKey: 'shared-1', conversationId: ROOM, text: 'Which way?', itemId: null, choices: null });
    expect(refused).toMatchObject({ ok: false, error: { kind: 'room-shared', retryable: false, sentBeforeError: false } });
    expect(fake.posted).toEqual([]);

    const room = (count: number, events: unknown[]): Record<string, unknown> => ({ summary: { 'm.joined_member_count': count }, timeline: { events } });
    fake.syncs.push({ next_batch: 's-2', rooms: { join: { [ROOM]: room(3, [textEvent('$crowd1', 'hello'), textEvent('$crowd2', 'again')]) } } });
    expect(await transport.syncOnce()).toMatchObject({ ok: true, emitted: 0 });
    expect(roomLines(world)).toEqual([]);
    expect(logs.filter((line) => line.includes('passed over'))).toHaveLength(1);

    fake.syncs.push({ next_batch: 's-3', rooms: { join: { [ROOM]: room(2, [textEvent('$alone', 'hello')]) } } });
    expect(await transport.syncOnce()).toMatchObject({ ok: true, emitted: 1 });
  });

  it('counts the members before reading when a third person joins in a batch with no summary', async () => {
    const fake = await fakeHomeserver();
    const world = matrixWorld(fake.url);
    linkAda(world);
    const transport = transportFor(world);
    await learnPosition(transport, fake);
    fake.syncs.push(batch('s-2', { [ROOM]: [textEvent('$before', 'hello')] }));
    expect(await transport.syncOnce()).toMatchObject({ ok: true, emitted: 1 });

    fake.members.set(ROOM, [BOT, ADA, '@grace:fake.test']);
    const joins = { type: 'm.room.member', event_id: '$grace-join', sender: '@grace:fake.test', state_key: '@grace:fake.test', origin_server_ts: 1, content: { membership: 'join' } };
    fake.syncs.push(batch('s-3', { [ROOM]: [joins, textEvent('$after', 'answer this')] }));
    expect(await transport.syncOnce()).toMatchObject({ ok: true, emitted: 0 });
    expect(readRoomMembers(world.stateRoot, world.identity, ROOM)).toBe(3);
    expect(roomLines(world)).toEqual([BOT_UNKNOWN_REPLY]);
  });
});

describe('gap: a limited sync in a linked room is read back, or the room is told', () => {
  it('reads the gap back oldest first between the saved position and the timeline, and tells a room whose gap does not close', async () => {
    const fake = await fakeHomeserver();
    const world = matrixWorld(fake.url);
    const far = '!far:fake.test';
    linkAda(world);
    linkAda(world, far);
    const logs: string[] = [];
    const transport = transportFor(world, logs, { sendTimeoutMs: 30_000 });
    await learnPosition(transport, fake);

    fake.messages.set(ROOM, [{ chunk: [textEvent('$g2', 'two'), textEvent('$g1', 'one')], end: 'p-0' }]);
    fake.endless.add(far);
    fake.syncs.push({
      next_batch: 's-2',
      rooms: {
        join: {
          [ROOM]: { timeline: { limited: true, prev_batch: 'p-1', events: [textEvent('$late', 'three')] } },
          [far]: { timeline: { limited: true, prev_batch: 'p-far', events: [] } },
        },
      },
    });
    const pushed: ChannelInbound[] = [];
    await transport.start({
      push: (inbound) => {
        pushed.push(inbound);
        if (pushed.filter((entry) => entry.conversation.id === ROOM).length === 3) void transport.stop();
      },
    });
    expect(pushed.filter((inbound) => inbound.conversation.id === ROOM).map((inbound) => inbound.text)).toEqual(['one', 'two', 'three']);
    const reads = fake.requests.filter((request) => request.path.endsWith(`${encodeURIComponent(ROOM)}/messages`));
    expect(reads[0]?.query.get('dir')).toBe('b');
    expect(reads[0]?.query.get('from')).toBe('p-1');
    expect(reads[0]?.query.get('to')).toBe('s-first');
    // The endless room stops at the page bound and is told to send again.
    expect(fake.requests.filter((request) => request.path.endsWith(`${encodeURIComponent(far)}/messages`))).toHaveLength(5);
    expect(roomLines(world, far)).toContain(MATRIX_GAP_REPLY);
    expect(roomLines(world)).not.toContain(MATRIX_GAP_REPLY);
  });
});

describe('reply target: a reply answers the prompt it replies to and no other', () => {
  it('answers the prompt a reply names among two open ones, and answers nothing when the named prompt is closed', async () => {
    const fake = await fakeHomeserver();
    const world = matrixWorld(fake.url);
    linkAda(world);
    const transport = transportFor(world);
    await learnPosition(transport, fake);

    const first = openItem(world);
    const second = openItem(world);
    // Two entries queued in the same millisecond drain in their random key order, so the
    // second is queued a millisecond later to keep the posting order the test names.
    const queuedAt = Date.now();
    queuePrompt(world, first, ROOM, new Date(queuedAt));
    queuePrompt(world, second, ROOM, new Date(queuedAt + 1));
    const hooks = promptHooks(world);
    await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { matrix: transport }, hooks, now: soon() });
    expect(fake.posted.map((event) => event.eventId)).toEqual(['$event1', '$event2']);

    const replyTo = (eventId: string, target: string, choice: string): Record<string, unknown> => ({
      type: 'm.room.message',
      event_id: eventId,
      sender: ADA,
      origin_server_ts: 1764104760000,
      content: { msgtype: 'm.text', body: `> <@skilled:fake.test> Which way?\n\n${choice}`, 'm.relates_to': { 'm.in_reply_to': { event_id: target } } },
    });
    // Two prompts are open, and the reply names the first, so it answers the first.
    fake.syncs.push(batch('s-2', { [ROOM]: [replyTo('$r1', '$event1', '1')] }));
    await transport.syncOnce();
    const one = readNeedsYouItem(world.stateRoot, world.identity, first.id);
    expect(one.ok && one.value.answer).toMatchObject({ text: 'merge', by: 'ada' });

    // A second reply to the answered prompt answers nothing, though the second prompt is still open.
    fake.syncs.push(batch('s-3', { [ROOM]: [replyTo('$r2', '$event1', '2')] }));
    await transport.syncOnce();
    const two = readNeedsYouItem(world.stateRoot, world.identity, second.id);
    expect(two.ok && two.value.answer).toBeNull();
    expect(roomLines(world)).toContain(MATRIX_REPLY_TARGET_REPLY);
  });
});
