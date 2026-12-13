// ───────────────────────────────────────────────────────────────────
// MODULE: ntfy Channel Tests
// ───────────────────────────────────────────────────────────────────
//
// The ntfy transport against a fake ntfy server on a loopback port, so no
// test reaches the network or a real ntfy server. The fake records every
// request it receives, method, path, headers and body, so a case can prove
// what left the host and what did not.

import { createServer } from 'node:http';

import { afterEach, describe, expect, it } from 'vitest';

import { drainQueue, enqueueChannel, listQueueEntries, readQueueEntry } from '../lib/channel-queue.js';
import { createNtfyTransport, NTFY_LINK_SUFFIX, NTFY_SERVER_SUFFIX, NTFY_TITLE_MAX } from '../lib/channel-ntfy.js';
import { readNeedsYouItem } from '../lib/needs-you.js';
import { runBot } from '../lib/runner.js';
import { setSecret } from '../lib/secrets.js';
import { botWorld, IDENTITY, writeBot } from './runner-support.js';
import { cleanupTemp } from './support.js';

import type { IncomingHttpHeaders, Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { ChannelOutboundIntent } from '../lib/channel.js';
import type { NtfyTransport } from '../lib/channel-ntfy.js';
import type { BotWorld } from './runner-support.js';

// ───────────────────────────────────────────────────────────────────
// 1. THE FAKE SERVER
// ───────────────────────────────────────────────────────────────────

/** The access token every world stores, long and distinct so a leak anywhere is found by a plain search. */
const TOKEN = 'tk_ntfytesttoken0123456789abcdef';

/** The deep link every world stores. */
const LINK = 'https://bots.example.com/open';

/** The topic every notice goes to. */
const TOPIC = 'skilled-alerts';

/** One request the fake server received. */
interface SeenRequest {
  method: string;
  url: string;
  headers: IncomingHttpHeaders;
  body: string;
}

/** A fake ntfy server: deny-all or open, recording every request. */
interface FakeNtfy {
  url: string;
  requests: SeenRequest[];
  close(): Promise<void>;
}

const servers: Server[] = [];

afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve) => server.close(() => resolve()))));
  cleanupTemp();
});

/**
 * Start a fake ntfy server on a loopback port.
 *
 * A deny-all server refuses an anonymous read with 403, an open one answers
 * it. The account check names the user only for the stored token, and a post
 * is taken only with that token, the way a deny-all ntfy server behaves.
 */
async function fakeNtfy(options: { open?: boolean; publishStatus?: number } = {}): Promise<FakeNtfy> {
  const requests: SeenRequest[] = [];
  let published = 0;
  const server = createServer((request, response) => {
    let body = '';
    request.on('data', (chunk: Buffer) => {
      body += chunk.toString('utf8');
    });
    request.on('end', () => {
      requests.push({ method: request.method ?? '', url: request.url ?? '', headers: request.headers, body });
      const authorised = request.headers.authorization === `Bearer ${TOKEN}`;
      const reply = (status: number, value: unknown): void => {
        response.writeHead(status, { 'content-type': 'application/json' });
        response.end(JSON.stringify(value));
      };
      const path = (request.url ?? '').split('?')[0] ?? '';
      if (request.method === 'GET' && path === '/v1/account') {
        if (!authorised) return reply(401, { code: 40101, http: 401, error: 'unauthorized' });
        return reply(200, { username: 'ada', role: 'user' });
      }
      if (request.method === 'GET' && path.endsWith('/json')) {
        if (options.open === true || authorised) return reply(200, {});
        return reply(403, { code: 40301, http: 403, error: 'forbidden' });
      }
      if (request.method === 'POST' && path === '/') {
        if (!authorised) return reply(403, { code: 40301, http: 403, error: 'forbidden' });
        if (options.publishStatus !== undefined) return reply(options.publishStatus, { code: options.publishStatus, error: 'refused' });
        published += 1;
        return reply(200, { id: `msg${published}`, time: 1764104700, event: 'message', topic: TOPIC });
      }
      return reply(404, { code: 40401, http: 404, error: 'not found' });
    });
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    requests,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

// ───────────────────────────────────────────────────────────────────
// 2. WORLDS
// ───────────────────────────────────────────────────────────────────

/** Store the token, the server address and the link under the channel's base name `ntfy`. */
function storeNtfySecrets(world: BotWorld, server: string, link = LINK): void {
  for (const [name, value] of [['ntfy', TOKEN], [`ntfy${NTFY_SERVER_SUFFIX}`, server], [`ntfy${NTFY_LINK_SUFFIX}`, link]] as const) {
    const stored = setSecret({ stateRoot: world.stateRoot, identity: IDENTITY, name, value, store: 'file', setBy: null });
    if (!stored.ok) throw new Error(`${name}: ${stored.reason}`);
  }
}

/** The real transport over the world's vault, pointed at whatever the stored server address names. */
function transportFor(world: BotWorld): NtfyTransport {
  return createNtfyTransport({ stateRoot: world.stateRoot, identity: IDENTITY, secretName: 'ntfy', sendTimeoutMs: 5_000 });
}

/** One text intent to the shared topic. */
function textIntent(text: string): ChannelOutboundIntent {
  return { kind: 'text', idempotencyKey: 'ntfy-case-1', conversationId: TOPIC, text, itemId: null, choices: null };
}

/** Everything one request carried, so a single search covers the URL, every header and the body. */
function wire(request: SeenRequest): string {
  return [request.url, ...Object.values(request.headers).flat(), request.body].join('\n');
}

/** The question a parked run asks, with two options, so a prompt carries text worth leaking. */
const PARK = 'STUB:decide=Rotate the production database password tonight?\nSTUB:option=rotate\nSTUB:option=postpone\n';

// ───────────────────────────────────────────────────────────────────
// 3. THE NOTICE
// ───────────────────────────────────────────────────────────────────

describe('an ntfy notice carries a title and the deep link and no prompt text', () => {
  it('posts a parked prompt as a title and the link, with no prompt text anywhere on the wire', async () => {
    const world = botWorld();
    const server = await fakeNtfy();
    storeNtfySecrets(world, server.url);
    writeBot(
      world,
      'ask-phone',
      `---\nid: ask-phone\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: {targets: [ntfy:${TOPIC}]}\n---\nReport on the notes folder.\n${PARK}`,
    );
    const outcome = await runBot(world.input('ask-phone'));
    if (outcome.kind !== 'awaiting-decision') throw new Error(`expected a parked run, got ${outcome.kind}`);
    const item = readNeedsYouItem(world.stateRoot, IDENTITY, outcome.itemId);
    if (!item.ok) throw new Error(item.reason);

    const report = await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { ntfy: transportFor(world) } });

    expect(report.lines.map((line) => line.state)).toEqual(['delivered']);
    const posts = server.requests.filter((request) => request.method === 'POST');
    expect(posts).toHaveLength(1);
    const post = posts[0] as SeenRequest;
    const notice = JSON.parse(post.body) as Record<string, unknown>;
    expect(Object.keys(notice).sort()).toEqual(['click', 'message', 'title', 'topic']);
    expect(notice).toEqual({ topic: TOPIC, title: 'Skilled bot ask-phone: needs your decision', message: LINK, click: LINK });
    // The prompt's own words, its options and its item id never reach the server, in the URL, a header or the body.
    for (const leak of [item.value.question, 'Rotate the production', 'rotate', 'postpone', outcome.itemId, outcome.runId as string]) {
      expect(wire(post)).not.toContain(leak);
    }
    // The queued entry holds the title line alone and answers no item, so ntfy never holds the prompt.
    const [entry] = listQueueEntries(world.stateRoot, IDENTITY);
    expect(entry?.text).toBe('Skilled bot ask-phone: needs your decision');
    expect(entry?.itemId).toBeNull();
  }, 120_000);

  it('sends only the first line of a queued text, cut to the title length, so no prompt text follows it', async () => {
    const world = botWorld();
    const server = await fakeNtfy();
    storeNtfySecrets(world, server.url);
    const transport = transportFor(world);

    const long = `Skilled bot ${'x'.repeat(120)}`;
    const sent = await transport.send(textIntent(`${long}\nNeeds-you item ny-1: Rotate the production database password tonight?\n\nReply YES or NO.`));

    expect(sent).toEqual({ ok: true, receipt: { platformMessageIds: ['msg1'], primaryPlatformMessageId: 'msg1' } });
    const notice = JSON.parse(server.requests[0]?.body ?? '') as { title: string };
    expect([...notice.title]).toHaveLength(NTFY_TITLE_MAX);
    expect(notice.title.startsWith('Skilled bot xxx')).toBe(true);
    expect(notice.title.endsWith('…')).toBe(true);
    expect(wire(server.requests[0] as SeenRequest)).not.toContain('Rotate the production');
  }, 120_000);
});

// ───────────────────────────────────────────────────────────────────
// 4. THE ACCESS TOKEN
// ───────────────────────────────────────────────────────────────────

describe('the access token rides the Authorization header only', () => {
  it('puts the token in the header and never in a URL, a body or a probe line', async () => {
    const world = botWorld();
    const server = await fakeNtfy();
    storeNtfySecrets(world, server.url);
    const transport = transportFor(world);

    expect(await transport.probe()).toEqual({ ok: true, name: `ada at ${new URL(server.url).host}` });
    expect((await transport.send(textIntent('Skilled bot ask: completed'))).ok).toBe(true);

    const [anonymous, account, post] = server.requests;
    // The read that tests the server's default goes without any credential.
    expect(anonymous?.headers.authorization).toBeUndefined();
    expect(account?.headers.authorization).toBe(`Bearer ${TOKEN}`);
    expect(post?.headers.authorization).toBe(`Bearer ${TOKEN}`);
    for (const request of server.requests) {
      expect(request.url).not.toContain(TOKEN);
      expect(request.body).not.toContain(TOKEN);
    }
  }, 120_000);

  it('fails a refused token for good and names no token in the probe line or the send error', async () => {
    const world = botWorld();
    const server = await fakeNtfy();
    storeNtfySecrets(world, server.url);
    // A different token is stored, so the server refuses every authenticated call.
    const swapped = setSecret({ stateRoot: world.stateRoot, identity: IDENTITY, name: 'ntfy', value: `${TOKEN}-revoked`, store: 'file', setBy: null });
    if (!swapped.ok) throw new Error(swapped.reason);
    const transport = transportFor(world);

    const probed = await transport.probe();
    expect(probed).toMatchObject({ ok: false, kind: 'rejected' });
    expect(JSON.stringify(probed)).not.toContain(TOKEN);

    const sent = await transport.send(textIntent('Skilled bot ask: completed'));
    expect(sent).toMatchObject({ ok: false, error: { kind: 'rejected', retryable: false, sentBeforeError: false } });
    expect(JSON.stringify(sent)).not.toContain(TOKEN);
  }, 120_000);
});

// ───────────────────────────────────────────────────────────────────
// 5. THE SERVER CHECK
// ───────────────────────────────────────────────────────────────────

describe('the probe refuses a server anonymous callers can read', () => {
  it('names an open server and checks no token on it', async () => {
    const world = botWorld();
    const server = await fakeNtfy({ open: true });
    storeNtfySecrets(world, server.url);

    const probed = await transportFor(world).probe();

    expect(probed).toMatchObject({ ok: false, kind: 'open' });
    expect(server.requests).toHaveLength(1);
    expect(server.requests[0]?.headers.authorization).toBeUndefined();
  }, 120_000);

  it('refuses a plain http server away from this machine before any call', async () => {
    const world = botWorld();
    const server = await fakeNtfy();
    storeNtfySecrets(world, 'http://ntfy.example.com');

    const probed = await transportFor(world).probe();
    const sent = await transportFor(world).send(textIntent('Skilled bot ask: completed'));

    expect(probed).toMatchObject({ ok: false, kind: 'failed', detail: expect.stringContaining('ntfy-server-invalid') });
    expect(sent).toMatchObject({ ok: false, error: { kind: 'ntfy-server-invalid', sentBeforeError: false } });
    expect(server.requests).toEqual([]);
  }, 120_000);
});

// ───────────────────────────────────────────────────────────────────
// 6. OFFLINE
// ───────────────────────────────────────────────────────────────────

describe('an offline server', () => {
  it('leaves the notice queued with its attempt count and stops the pass', async () => {
    const world = botWorld();
    const server = await fakeNtfy();
    const url = server.url;
    // The port is closed again, so the connection is refused before anything leaves the host.
    await server.close();
    servers.length = 0;
    storeNtfySecrets(world, url);
    const queued = enqueueChannel({ stateRoot: world.stateRoot, identity: IDENTITY, key: 'ntfy-offline-1', channel: 'ntfy', conversationId: TOPIC, text: 'Skilled bot ask: completed' });
    if (!queued.ok) throw new Error(queued.reason);

    const report = await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { ntfy: transportFor(world) } });

    expect(report.refusal?.reason).toBe('channel-offline');
    expect(report.refusal?.detail).not.toContain(TOKEN);
    const entry = readQueueEntry(world.stateRoot, IDENTITY, 'ntfy-offline-1');
    expect(entry).toMatchObject({ ok: true, value: { state: 'queued', attempts: 0 } });
  }, 120_000);
});
