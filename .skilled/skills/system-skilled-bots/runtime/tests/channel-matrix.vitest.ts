// ───────────────────────────────────────────────────────────────────
// MODULE: Matrix Channel Tests
// ───────────────────────────────────────────────────────────────────
//
// The Matrix transport against a fake homeserver on a loopback port, so no
// test reaches a real homeserver or the network. The fake keeps what a real
// homeserver would: the events it posted, keyed by transaction id so a send
// repeated under one id posts nothing new, the rooms that are encrypted and
// the sync bodies a case queues. It records every request, so a case can
// prove what left the host and what did not.

import { createServer } from 'node:http';

import { afterEach, describe, expect, it } from 'vitest';

import { pairChat, rosterAdd, startLink } from '../lib/channel-link.js';
import { createMatrixTransport, MATRIX_CHUNK_BYTES, MATRIX_ENCRYPTED_REPLY, MATRIX_HOMESERVER_SUFFIX, matrixHomeserverBase, matrixTxnId, readSyncToken, roomEncrypted } from '../lib/channel-matrix.js';
import { drainQueue, enqueueChannel, listQueueEntries, noticeKey, readQueueEntry } from '../lib/channel-queue.js';
import { writePromptEntry } from '../lib/channel-approval.js';
import { readSeenRecord, REPLIES } from '../lib/channel.js';
import { needsYouExpiry, readNeedsYouItem, writeNeedsYouItem } from '../lib/needs-you.js';
import { newRunId } from '../lib/runner.js';
import { setSecret } from '../lib/secrets.js';
import { temporaryStateRoot } from './channel-support.js';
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
type SendBehaviour = 'answer' | 'store-then-hang' | 'store-then-500' | 'refuse-500' | 'forbid-403';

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
  /** The status and body every sync answers instead of the queue, once each. */
  syncFailures: Array<{ status: number; body: unknown; headers?: Record<string, string> }>;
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
    syncFailures: [],
  };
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
      if (request.headers.authorization !== `Bearer ${TOKEN}`) return reply(401, { errcode: 'M_UNKNOWN_TOKEN', error: 'Invalid access token' });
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
      if (rest === 'join' && request.method === 'POST') return reply(200, { room_id: roomId });
      if (rest === 'state/m.room.encryption' && request.method === 'GET') {
        return fake.encrypted.has(roomId) ? reply(200, { algorithm: 'm.megolm.v1.aes-sha2' }) : reply(404, { errcode: 'M_NOT_FOUND' });
      }
      const send = /^send\/m\.room\.message\/(.+)$/.exec(rest);
      if (send !== null && request.method === 'PUT') {
        const txn = decodeURIComponent(send[1] ?? '');
        const behaviour = fake.behaviour.get(txn) ?? 'answer';
        fake.behaviour.delete(txn);
        if (behaviour === 'refuse-500') return reply(500, { errcode: 'M_UNKNOWN', error: 'down' });
        if (behaviour === 'forbid-403') return reply(403, { errcode: 'M_FORBIDDEN', error: 'not in the room' });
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
function transportFor(world: TemporaryStateRoot, logs: string[] = [], extra: { sleep?: (ms: number) => Promise<void> } = {}): MatrixTransport {
  return createMatrixTransport({
    stateRoot: world.stateRoot,
    identity: world.identity,
    checkoutRoot: world.checkoutRoot,
    secretName: 'matrix',
    env: world.env,
    resolveEnv: world.env,
    sendTimeoutMs: 300,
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

/** An open needs-you item with two named options, so a reply picks one by its number. */
function openItem(world: TemporaryStateRoot): NeedsYouItem {
  const now = new Date();
  const id = newRunId(now);
  const item: NeedsYouItem = {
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
  };
  const written = writeNeedsYouItem(world.stateRoot, item);
  if (!written.ok) throw new Error(written.reason);
  return item;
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
    // The send timed out with the event already stored, and the queue keeps it to retry instead of leaving it unknown.
    expect(first.unknown).toEqual([]);
    const waiting = readQueueEntry(world.stateRoot, world.identity, key);
    expect(waiting).toMatchObject({ ok: true, value: { state: 'queued', attempts: 1, error: { kind: 'transport-error', retryable: true, sentBeforeError: false } } });
    expect(fake.posted).toHaveLength(1);

    const second = await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { matrix: transport }, now: new Date(start.getTime() + 60_000) });
    expect(second.unknown).toEqual([]);
    const delivered = readQueueEntry(world.stateRoot, world.identity, key);
    expect(delivered).toMatchObject({ ok: true, value: { state: 'delivered', platformMessageIds: ['$event1'] } });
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

  it('reads a server error as safe to retry, and a refusal such as a room the bot is not in as final', async () => {
    const fake = await fakeHomeserver();
    const world = matrixWorld(fake.url);
    const transport = transportFor(world);
    fake.behaviour.set(matrixTxnId('send-error-1', 0), 'refuse-500');
    const retried = await transport.send({ kind: 'text', idempotencyKey: 'send-error-1', conversationId: ROOM, text: 'hi', itemId: null, choices: null });
    expect(retried).toMatchObject({ ok: false, error: { kind: 'server-error', retryable: true, sentBeforeError: false } });
    fake.behaviour.set(matrixTxnId('send-error-2', 0), 'forbid-403');
    const refused = await transport.send({ kind: 'text', idempotencyKey: 'send-error-2', conversationId: ROOM, text: 'hi', itemId: null, choices: null });
    expect(refused).toMatchObject({ ok: false, error: { kind: 'rejected', retryable: false, sentBeforeError: false } });
    if (refused.ok) throw new Error('a refused send returned a receipt');
    expect(refused.error.message).toContain('M_FORBIDDEN');
    expect(refused.error.message).not.toContain(TOKEN);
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

  it('passes over its own messages, notices, edits and other event types, answers one attachment per room, and joins an invite', async () => {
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
        invite: { '!invited:fake.test': { invite_state: { events: [] } } },
      },
    });
    expect(await transport.syncOnce()).toMatchObject({ ok: true, events: 6, emitted: 0 });
    expect(roomLines(world)).toEqual(['Attachments are not supported yet. Send the message as text.']);
    expect(fake.requests.some((request) => request.method === 'POST' && request.path === `/_matrix/client/v3/rooms/${encodeURIComponent('!invited:fake.test')}/join`)).toBe(true);
  });

  it('takes 500 events across five rooms in order per room, and 100 events in one sync without a slowdown that grows with the batch', async () => {
    const fake = await fakeHomeserver();
    const world = matrixWorld(fake.url);
    const rooms = ['!r1:fake.test', '!r2:fake.test', '!r3:fake.test', '!r4:fake.test', '!r5:fake.test'];
    for (const room of rooms) linkAda(world, room);
    const transport = transportFor(world);
    await learnPosition(transport, fake);

    const hundred = Array.from({ length: 100 }, (_, at) => textEvent(`$t${at}`, `note ${at}`));
    fake.syncs.push(batch('s-100', { [rooms[0] as string]: hundred }));
    const timed = transportFor(world);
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
