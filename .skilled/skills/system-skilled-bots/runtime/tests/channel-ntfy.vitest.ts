// ───────────────────────────────────────────────────────────────────
// MODULE: ntfy Channel Tests
// ───────────────────────────────────────────────────────────────────
//
// The ntfy transport against a fake ntfy server on a loopback port, so no
// test reaches the network or a real ntfy server. The fake records every
// request it receives, method, path, headers and body, so a case can prove
// what left the host and what did not. A press is made the way the phone
// makes it: the case reads the action off the posted notice and posts its
// body to the fake's reply topic with no credential.

import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { createServer } from 'node:http';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { writePromptEntry } from '../lib/channel-approval.js';
import { readRoster, rosterAdd } from '../lib/channel-link.js';
import { operatorsFile } from '../lib/state-root.js';
import { drainQueue, enqueueChannel, listQueueEntries, readQueueEntry } from '../lib/channel-queue.js';
import {
  answerTokensFile,
  createNtfyTransport,
  linkNtfyReplyTopic,
  NTFY_ACTION_MAX,
  NTFY_ANSWER_KEY_SUFFIX,
  NTFY_LINK_SUFFIX,
  NTFY_REPLY_SUFFIX,
  NTFY_SERVER_SUFFIX,
  NTFY_TITLE_MAX,
  readAnswerTokens,
  replyCursorFile,
} from '../lib/channel-ntfy.js';
import { writeChannelConfig } from '../lib/channel.js';
import { readNeedsYouItem } from '../lib/needs-you.js';
import { runBot } from '../lib/runner.js';
import { setSecret } from '../lib/secrets.js';
import { botWorld, IDENTITY, writeBot } from './runner-support.js';
import { cleanupTemp } from './support.js';

import type { IncomingHttpHeaders, Server, ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { DrainHooks } from '../lib/channel-queue.js';
import type { ChannelOutboundIntent } from '../lib/channel.js';
import type { NtfyFetchLike, NtfyTransport } from '../lib/channel-ntfy.js';
import type { BotWorld } from './runner-support.js';

// Every synchronous file call whose path starts with the watched prefix is counted, so a case can prove a flood of posts
// touched no file at all. The calls still go through to the real module.
const fileCalls = vi.hoisted(() => ({ prefix: null as string | null, calls: [] as string[] }));
vi.mock('node:fs', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs')>();
  const wrapped: Record<string, unknown> = { ...actual };
  for (const [name, value] of Object.entries(actual)) {
    if (typeof value !== 'function' || !name.endsWith('Sync')) continue;
    wrapped[name] = (...args: unknown[]): unknown => {
      const [path] = args;
      if (fileCalls.prefix !== null && typeof path === 'string' && path.startsWith(fileCalls.prefix)) fileCalls.calls.push(`${name} ${path}`);
      return (value as (...given: unknown[]) => unknown)(...args);
    };
  }
  return { ...wrapped, default: wrapped };
});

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
  /** How many reply streams are open now. */
  streams(): number;
  /** Drop every open reply stream, as a network change does. */
  dropStreams(): void;
  /** Write raw bytes to every open reply stream, as a broken proxy might. */
  writeStreams(text: string): void;
  close(): Promise<void>;
}

/** One message the fake's reply topic keeps, in the shape ntfy streams it. */
interface ReplyMessage {
  id: string;
  time: number;
  event: 'message';
  topic: string;
  message: string;
}

const servers: Server[] = [];

afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve) => {
    server.closeAllConnections();
    server.close(() => resolve());
  })));
  cleanupTemp();
});

/**
 * Start a fake ntfy server on a loopback port.
 *
 * A deny-all server refuses an anonymous read and an anonymous publish with
 * 403. `open` answers the read, `anonymousWrite` takes the publish and
 * `readableTopic` names one topic with an anonymous read grant of its own.
 * The account check names the user only for the stored token, and a post to
 * the root is taken only with that token. `redirectTo` answers every post to
 * the root with a 307 to another address.
 */
async function fakeNtfy(
  options: { open?: boolean; anonymousWrite?: boolean; readableTopic?: string; publishStatus?: number; redirectTo?: string; reply?: string } = {},
): Promise<FakeNtfy> {
  const requests: SeenRequest[] = [];
  let published = 0;
  // The reply topic takes anonymous posts and refuses anonymous reads, and streams every kept message to the token's holder.
  const kept: ReplyMessage[] = [];
  const open = new Set<ServerResponse>();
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
      if (options.reply !== undefined && path === `/${options.reply}/json` && request.method === 'GET') {
        if (!authorised) return options.readableTopic === options.reply ? reply(200, {}) : reply(403, { code: 40301, http: 403, error: 'forbidden' });
        const query = new URL(request.url ?? '/', 'http://fake.invalid').searchParams;
        const since = query.get('since');
        const from = since === null || since === 'all' ? 0 : kept.findIndex((message) => message.id === since) + 1;
        response.writeHead(200, { 'content-type': 'application/x-ndjson' });
        response.write(`${JSON.stringify({ id: 'open00000001', time: 1764104700, event: 'open', topic: options.reply })}\n`);
        for (const message of kept.slice(from)) response.write(`${JSON.stringify(message)}\n`);
        open.add(response);
        response.on('close', () => open.delete(response));
        return undefined;
      }
      if (options.reply !== undefined && path === `/${options.reply}` && request.method === 'POST') {
        const message: ReplyMessage = { id: `reply${String(kept.length + 1).padStart(7, '0')}`, time: 1764104700 + kept.length, event: 'message', topic: options.reply, message: body };
        kept.push(message);
        for (const stream of open) stream.write(`${JSON.stringify(message)}\n`);
        return reply(200, message);
      }
      if (request.method === 'GET' && path === '/v1/account') {
        if (!authorised) return reply(401, { code: 40101, http: 401, error: 'unauthorized' });
        return reply(200, { username: 'ada', role: 'user' });
      }
      if (request.method === 'GET' && path.endsWith('/json')) {
        if (options.open === true || authorised || path === `/${options.readableTopic ?? ''}/json`) return reply(200, {});
        return reply(403, { code: 40301, http: 403, error: 'forbidden' });
      }
      if (request.method === 'POST' && path !== '/') {
        if (options.anonymousWrite === true || authorised) return reply(200, { id: 'probe1', event: 'message' });
        return reply(403, { code: 40301, http: 403, error: 'forbidden' });
      }
      if (request.method === 'POST' && path === '/') {
        if (options.redirectTo !== undefined) {
          response.writeHead(307, { location: `${options.redirectTo}/` });
          response.end();
          return;
        }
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
    streams: () => open.size,
    dropStreams: () => {
      for (const stream of open) stream.destroy();
      open.clear();
    },
    writeStreams: (text) => {
      for (const stream of open) stream.write(text);
    },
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

/** The notice posts a server received: posts to the root with a credential, never the anonymous check. */
function noticePosts(server: FakeNtfy): SeenRequest[] {
  return server.requests.filter((request) => request.method === 'POST' && request.url === '/' && request.headers.authorization !== undefined);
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


/**
 * Take a member off the roster file by hand and keep its links, the state a
 * host left before removing a member also removed its links. A press from such
 * a stale link must still be refused.
 */
function dropFromRosterKeepingLinks(stateRoot: string, identity: string, name: string): void {
  const roster = readRoster(stateRoot, identity);
  if (roster === null) throw new Error('no roster');
  writeFileSync(operatorsFile(stateRoot, identity), `${JSON.stringify({ ...roster, members: roster.members.filter((member) => member !== name) })}\n`);
}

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
    const posts = noticePosts(server);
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
    const [post] = noticePosts(server);
    const notice = JSON.parse(post?.body ?? '') as { title: string };
    expect([...notice.title]).toHaveLength(NTFY_TITLE_MAX);
    expect(notice.title.startsWith('Skilled bot xxx')).toBe(true);
    expect(notice.title.endsWith('…')).toBe(true);
    for (const request of server.requests) expect(wire(request)).not.toContain('Rotate the production');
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

    // The probe reads and publishes anonymously, checks the token, and the send reads its topic anonymously before the one post.
    const [anonymousRead, anonymousWrite, account, topicRead, post] = server.requests;
    expect(server.requests).toHaveLength(5);
    for (const anonymous of [anonymousRead, anonymousWrite, topicRead]) expect(anonymous?.headers.authorization).toBeUndefined();
    expect(topicRead?.url).toBe(`/${TOPIC}/json?poll=1`);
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

  it('refuses a plain http server away from this machine, or one named rather than a loopback address, before any call', async () => {
    const world = botWorld();
    const server = await fakeNtfy();
    for (const address of ['http://ntfy.example.com', `http://localhost:${new URL(server.url).port}`]) {
      storeNtfySecrets(world, address);

      const probed = await transportFor(world).probe();
      const sent = await transportFor(world).send(textIntent('Skilled bot ask: completed'));

      expect(probed, address).toMatchObject({ ok: false, kind: 'failed', detail: expect.stringContaining('ntfy-server-invalid') });
      expect(sent, address).toMatchObject({ ok: false, error: { kind: 'ntfy-server-invalid', sentBeforeError: false } });
    }
    expect(server.requests).toEqual([]);
  }, 120_000);

  it('refuses a deep link that is not https before any call', async () => {
    const world = botWorld();
    const server = await fakeNtfy();
    for (const link of ['http://bots.example.com/open', 'javascript:alert(1)']) {
      storeNtfySecrets(world, server.url, link);

      const probed = await transportFor(world).probe();
      const sent = await transportFor(world).send(textIntent('Skilled bot ask: completed'));

      expect(probed, link).toMatchObject({ ok: false, kind: 'failed', detail: expect.stringContaining('ntfy-link-invalid') });
      expect(sent, link).toMatchObject({ ok: false, error: { kind: 'ntfy-link-invalid', sentBeforeError: false } });
    }
    expect(server.requests).toEqual([]);
  }, 120_000);

  it('refuses a server that takes an anonymous publish though it refuses an anonymous read', async () => {
    const world = botWorld();
    const server = await fakeNtfy({ anonymousWrite: true });
    storeNtfySecrets(world, server.url);

    const probed = await transportFor(world).probe();
    const sent = await transportFor(world).send(textIntent('Skilled bot ask: completed'));

    expect(probed).toMatchObject({ ok: false, kind: 'open', detail: expect.stringContaining('lets anyone publish') });
    expect(sent).toMatchObject({ ok: false, error: { kind: 'ntfy-server-open', sentBeforeError: false } });
    // The publish that tests the default goes to an unused topic with no credential, and no notice is ever posted.
    const anonymous = server.requests.filter((request) => request.method === 'POST');
    expect(anonymous.length).toBeGreaterThan(0);
    for (const request of anonymous) {
      expect(request.url).toMatch(/^\/skilled-probe-[0-9a-f]{16}$/);
      expect(request.headers.authorization).toBeUndefined();
      expect(request.headers.cache).toBe('no');
      expect(request.headers.firebase).toBe('no');
    }
    expect(noticePosts(server)).toEqual([]);
  }, 120_000);

  it('refuses a notice topic anonymous callers can read on an otherwise closed server', async () => {
    const world = botWorld();
    const server = await fakeNtfy({ readableTopic: TOPIC });
    storeNtfySecrets(world, server.url);
    const transport = transportFor(world);

    expect((await transport.probe()).ok).toBe(true);
    const sent = await transport.send(textIntent('Skilled bot ask: completed'));

    expect(sent).toMatchObject({ ok: false, error: { kind: 'ntfy-server-open', sentBeforeError: false } });
    expect(sent.ok ? '' : sent.error.message).toContain(`the ntfy topic ${TOPIC}`);
    expect(noticePosts(server)).toEqual([]);
  }, 120_000);

  it('follows no redirect, so a notice never reaches an address the operator did not store', async () => {
    const world = botWorld();
    const elsewhere = await fakeNtfy();
    const server = await fakeNtfy({ redirectTo: elsewhere.url });
    storeNtfySecrets(world, server.url);

    const sent = await transportFor(world).send(textIntent('Skilled bot ask: completed'));

    expect(sent).toMatchObject({ ok: false, error: { kind: 'rejected', sentBeforeError: false } });
    expect(sent.ok ? null : sent.error.formRefused).toBeUndefined();
    expect(elsewhere.requests).toEqual([]);
  }, 120_000);

  it('names only a 400 a refusal of the form, so only that one may send the fallback', async () => {
    for (const [status, formRefused] of [[400, true], [403, undefined]] as const) {
      const world = botWorld();
      const server = await fakeNtfy({ publishStatus: status });
      storeNtfySecrets(world, server.url);
      const sent = await transportFor(world).send(textIntent('Skilled bot ask: completed'));
      expect(sent.ok, String(status)).toBe(false);
      if (!sent.ok) expect(sent.error.formRefused, String(status)).toBe(formRefused);
    }
  }, 120_000);
});

describe('a drain the listener did not start', () => {
  it('posts nothing to a server that fails its check, whatever setup found before', async () => {
    const world = botWorld();
    // Anonymous reads are refused here, so only the server check, not the topic read, can stop the post.
    const server = await fakeNtfy({ anonymousWrite: true });
    storeNtfySecrets(world, server.url);
    const queued = enqueueChannel({ stateRoot: world.stateRoot, identity: IDENTITY, key: 'ntfy-open-1', channel: 'ntfy', conversationId: TOPIC, text: 'Skilled bot ask: completed' });
    if (!queued.ok) throw new Error(queued.reason);

    // A fresh transport, as bots channel drain builds one, with no probe run beforehand.
    const report = await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { ntfy: transportFor(world) } });

    expect(report.lines.map((line) => line.state)).toEqual(['failed']);
    expect(noticePosts(server)).toEqual([]);
    expect(readQueueEntry(world.stateRoot, IDENTITY, 'ntfy-open-1')).toMatchObject({ ok: true, value: { state: 'failed', error: { kind: 'ntfy-server-open' } } });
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

// ───────────────────────────────────────────────────────────────────
// 7. ANSWERS FROM THE PHONE
// ───────────────────────────────────────────────────────────────────

/** The reply topic every answering world stores, so the fake server knows it before the link reads it. */
const REPLY = 'skilled-reply-0123456789abcdef0123456789abcdef';

/** The answer key every answering world stores, distinct so a leak anywhere is found by a plain search. */
const ANSWER_KEY = 'test-ntfy-answer-key-0123456789abcdefABCDEF';

/** The question the answering worlds park. No byte of it may leave the host. */
const QUESTION = 'Rotate the production database password tonight?';

/** One `http` action a prompt notice carries. */
interface PostedAction {
  action: string;
  label: string;
  url: string;
  method: string;
  headers?: Record<string, string>;
  body: string;
  clear?: boolean;
}

/** Store the reply topic and the answer key in the file store, then link the reply topic to an actor on the roster. */
function linkReply(world: BotWorld, actor = 'ada'): void {
  for (const [name, value] of [[`ntfy${NTFY_REPLY_SUFFIX}`, REPLY], [`ntfy${NTFY_ANSWER_KEY_SUFFIX}`, ANSWER_KEY]] as const) {
    const stored = setSecret({ stateRoot: world.stateRoot, identity: IDENTITY, name, value, store: 'file', setBy: null });
    if (!stored.ok) throw new Error(`${name}: ${stored.reason}`);
  }
  writeChannelConfig(world.stateRoot, IDENTITY, { schemaVersion: 1, channels: { ntfy: { secret: 'ntfy', enabled: true } } });
  relink(world, actor);
}

/** Link the reply topic, already set up, to one actor on the roster. */
function relink(world: BotWorld, actor: string): void {
  const linked = linkNtfyReplyTopic({ stateRoot: world.stateRoot, identity: IDENTITY, actor, store: 'file', secretOptions: { env: { PATH: '' } } });
  if (!linked.ok) throw new Error(linked.reason);
  expect(linked.value.replyTopic).toBe(REPLY);
}

/** The bytes of the saved reply cursor, or null when none is saved, so a case can prove a post wrote nothing. */
function savedCursor(world: BotWorld): string | null {
  const path = replyCursorFile(world.stateRoot, IDENTITY);
  return existsSync(path) ? readFileSync(path, 'utf8') : null;
}

/** The hooks the CLI's drain runs, so a prompt's holder is written before it is sent. */
function hooksFor(world: BotWorld): DrainHooks {
  return {
    beforeSend: (entry) => {
      const written = writePromptEntry({ stateRoot: world.stateRoot, identity: IDENTITY, itemId: entry.itemId as string, channel: entry.channel, conversation: entry.conversationId });
      return written.ok ? { ok: true, value: { choices: written.value.choices } } : written;
    },
  };
}

/** A world whose roster names ada and bob, whose ntfy reply topic is linked, and whose fake server takes presses. */
async function answeringWorld(actor = 'ada', serverOptions: { readableTopic?: string } = {}): Promise<{ world: BotWorld; server: FakeNtfy }> {
  const world = botWorld();
  expect(rosterAdd(world.stateRoot, IDENTITY, 'ada', 'owner').ok).toBe(true);
  expect(rosterAdd(world.stateRoot, IDENTITY, 'bob', 'member').ok).toBe(true);
  const server = await fakeNtfy({ reply: REPLY, ...serverOptions });
  storeNtfySecrets(world, server.url);
  linkReply(world, actor);
  return { world, server };
}

/** Park a run whose prompt goes to the ntfy topic, drain it, and return the item id and the notice the server took. */
async function parkAndNotify(world: BotWorld, server: FakeNtfy, options: string[] = ['rotate', 'postpone']): Promise<{ itemId: string; notice: Record<string, unknown>; actions: PostedAction[]; post: SeenRequest }> {
  const park = `STUB:decide=${QUESTION}\n${options.map((option) => `STUB:option=${option}\n`).join('')}`;
  writeBot(world, 'ask-phone', `---\nid: ask-phone\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: {targets: [ntfy:${TOPIC}]}\n---\nReport on the notes folder.\n${park}`);
  const outcome = await runBot(world.input('ask-phone'));
  if (outcome.kind !== 'awaiting-decision') throw new Error(`expected a parked run, got ${outcome.kind}`);
  const report = await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { ntfy: transportFor(world) }, hooks: hooksFor(world) });
  expect(report.lines.map((line) => line.state)).toEqual(['delivered']);
  const posts = noticePosts(server);
  const post = posts[posts.length - 1] as SeenRequest;
  const notice = JSON.parse(post.body) as Record<string, unknown>;
  return { itemId: outcome.itemId, notice, actions: (notice.actions ?? []) as PostedAction[], post };
}

/** Start the listener with a checkout to answer in, and wait until its reply stream is open. */
async function listen(world: BotWorld, server: FakeNtfy, logs: string[], fetchImpl?: NtfyFetchLike): Promise<{ transport: NtfyTransport; running: Promise<void> }> {
  const transport = createNtfyTransport({
    ...(fetchImpl !== undefined ? { fetch: fetchImpl } : {}),
    stateRoot: world.stateRoot,
    identity: IDENTITY,
    secretName: 'ntfy',
    sendTimeoutMs: 5_000,
    checkoutRoot: world.checkoutRoot,
    env: world.env,
    resolveEnv: world.env,
    log: (line) => logs.push(line),
  });
  const running = transport.start({ push: () => {} });
  await until(() => server.streams() > 0, 5_000, 'the reply stream to open');
  return { transport, running };
}

/** Poll a condition every 10 ms until it holds or the wait runs out. */
async function until(condition: () => boolean, ms: number, what: string): Promise<void> {
  const deadline = Date.now() + ms;
  while (!condition()) {
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}`);
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

/** Press one action the way the phone does: post its body to its URL with its headers and no credential. */
async function press(action: Pick<PostedAction, 'url' | 'body' | 'headers'>): Promise<number> {
  const response = await fetch(action.url, { method: 'POST', headers: action.headers ?? {}, body: action.body });
  await response.text();
  return response.status;
}

/** The answer an item holds now, or null. */
function answerOf(world: BotWorld, itemId: string): { text: string; surface?: string | null; by?: string | null } | null {
  const item = readNeedsYouItem(world.stateRoot, IDENTITY, itemId);
  if (!item.ok) throw new Error(item.reason);
  return item.value.answer;
}

/** How many presses the reader took, refused or recorded, read off its log. */
function taken(logs: string[]): number {
  return logs.filter((line) => line.startsWith('bots: ntfy answer refused') || line.startsWith('bots: ntfy answer recorded')).length;
}

describe('an ntfy prompt notice', () => {
  it('no credential: carries the title, the link and one button per choice, and no access token, answer key or question anywhere', async () => {
    const { world, server } = await answeringWorld();

    const { itemId, notice, actions, post } = await parkAndNotify(world, server);

    expect(Object.keys(notice).sort()).toEqual(['actions', 'click', 'message', 'title', 'topic']);
    expect(notice).toMatchObject({ topic: TOPIC, title: 'Skilled bot ask-phone: needs your decision', message: LINK, click: LINK });
    expect(actions.map((action) => action.label)).toEqual(['1  rotate', '2  postpone']);
    for (const [index, action] of actions.entries()) {
      expect(Object.keys(action).sort()).toEqual(['action', 'body', 'clear', 'headers', 'label', 'method', 'url']);
      expect(action).toMatchObject({ action: 'http', method: 'POST', url: `${server.url}/${REPLY}`, headers: { firebase: 'no' }, clear: true });
      expect(action.body).toMatch(new RegExp(`^${itemId}:${index + 1}:[-_A-Za-z0-9]{22}\\.[-_A-Za-z0-9]{43}$`));
    }
    // The access token rides only the post's own header; the notice body, its actions and their headers carry no credential at all.
    const actionWire = JSON.stringify(actions);
    for (const secret of [TOKEN, ANSWER_KEY, 'authorization', 'Bearer']) expect(actionWire.toLowerCase()).not.toContain(secret.toLowerCase());
    expect(post.body).not.toContain(TOKEN);
    expect(post.body).not.toContain(ANSWER_KEY);
    // The notice itself asks the server never to hand it, buttons and tokens included, to a push gateway.
    expect(post.headers.firebase).toBe('no');
    for (const request of server.requests) {
      expect(request.url).not.toContain(TOKEN);
      expect(wire(request)).not.toContain(ANSWER_KEY);
      expect(wire(request)).not.toContain(QUESTION);
    }
    // The tokens are kept by nonce on the host, each bound to its item, its choice and the notice topic.
    const tokens = Object.values(readAnswerTokens(world.stateRoot, IDENTITY).tokens);
    expect(tokens.map((token) => [token.itemId, token.choice, token.conversation])).toEqual([[itemId, 1, TOPIC], [itemId, 2, TOPIC]]);
  }, 120_000);

  it('fails a prompt before any post when the token store cannot be read, so no button is sent without its token kept', async () => {
    const { world, server } = await answeringWorld();
    mkdirSync(dirname(answerTokensFile(world.stateRoot, IDENTITY)), { recursive: true });
    writeFileSync(answerTokensFile(world.stateRoot, IDENTITY), 'not json');

    const sent = await transportFor(world).send({ kind: 'buttons', idempotencyKey: 'ntfy-store-1', conversationId: TOPIC, text: 'Skilled bot ask-phone', itemId: 'ny-store-1', choices: ['rotate', 'postpone'] });

    expect(sent).toMatchObject({ ok: false, error: { kind: 'ntfy-store-invalid', retryable: false, sentBeforeError: false } });
    expect(noticePosts(server)).toEqual([]);
  }, 120_000);

  it('draws three buttons and leaves the deep link for the rest when a prompt has more than three choices', async () => {
    const { world, server } = await answeringWorld();

    const { actions, notice } = await parkAndNotify(world, server, ['one', 'two', 'three', 'four', 'five']);

    expect(actions).toHaveLength(NTFY_ACTION_MAX);
    expect(actions.map((action) => action.label)).toEqual(['1  one', '2  two', '3  three']);
    expect(notice.click).toBe(LINK);
  }, 120_000);
});

describe('the reply-topic reader', () => {
  it('answer: a press posts the item, the choice and a token, and the reader resolves the prompt once with that choice', async () => {
    const { world, server } = await answeringWorld();
    const { itemId, actions } = await parkAndNotify(world, server);
    const logs: string[] = [];
    const { transport, running } = await listen(world, server, logs);

    const pressedAt = Date.now();
    expect(await press(actions[1] as PostedAction)).toBe(200);
    await until(() => answerOf(world, itemId) !== null, 2_000, 'the press to be answered');

    expect(Date.now() - pressedAt).toBeLessThan(2_000);
    expect(answerOf(world, itemId)).toMatchObject({ text: 'postpone', surface: 'channel:ntfy', by: 'ada' });
    expect(logs).toContain(`bots: ntfy answer recorded for ${itemId}`);
    // The answer burned every token of the item, so the store holds none of them.
    expect(Object.values(readAnswerTokens(world.stateRoot, IDENTITY).tokens).filter((token) => token.itemId === itemId)).toEqual([]);
    // The reader read the reply topic with the bot's own token, after one anonymous read the server refused.
    const reads = server.requests.filter((request) => request.method === 'GET' && request.url.startsWith(`/${REPLY}/json`));
    expect(reads[0]).toMatchObject({ url: `/${REPLY}/json?poll=1` });
    expect(reads[0]?.headers.authorization).toBeUndefined();
    expect(reads[1]?.url).toBe(`/${REPLY}/json?since=all`);
    expect(reads[1]?.headers.authorization).toBe(`Bearer ${TOKEN}`);
    for (const line of logs) expect(line).not.toContain(TOKEN);

    await transport.stop();
    await running;
  }, 120_000);

  it('replay: a token posted again after its answer is refused, and no other token of the item answers either', async () => {
    const { world, server } = await answeringWorld();
    const { itemId, actions } = await parkAndNotify(world, server);
    const logs: string[] = [];
    const { transport, running } = await listen(world, server, logs);

    await press(actions[0] as PostedAction);
    await until(() => answerOf(world, itemId) !== null, 2_000, 'the first press to be answered');
    const first = answerOf(world, itemId);
    await press(actions[0] as PostedAction);
    await press(actions[1] as PostedAction);
    await until(() => taken(logs) === 3, 2_000, 'both later presses to be taken');

    expect(logs.filter((line) => line === 'bots: ntfy answer refused: ntfy-token-unknown')).toHaveLength(2);
    expect(answerOf(world, itemId)).toEqual(first);
    expect(answerOf(world, itemId)).toMatchObject({ text: 'rotate' });
    for (const line of logs) expect(line).not.toMatch(/[-_A-Za-z0-9]{22}\.[-_A-Za-z0-9]{43}/);

    await transport.stop();
    await running;
  }, 120_000);

  it('forged: a token for another item, another choice, a forged HMAC or a lapsed item is refused, and nothing is written', async () => {
    const { world, server } = await answeringWorld();
    const { itemId, actions } = await parkAndNotify(world, server);
    const logs: string[] = [];
    const { transport, running } = await listen(world, server, logs);
    const storeBefore = readFileSync(answerTokensFile(world.stateRoot, IDENTITY), 'utf8');
    const cursorBefore = savedCursor(world);
    const [, , token] = (actions[0] as PostedAction).body.split(':') as [string, string, string];
    const [nonce, mac] = token.split('.') as [string, string];

    // A flood of well-shaped guesses: another choice, another item, a flipped HMAC and random MACs, counted file call by file call.
    const flood = [`${itemId}:2:${token}`, `ny-someone-else:1:${token}`, `${itemId}:1:${nonce}.${mac.startsWith('A') ? 'B' : 'A'}${mac.slice(1)}`];
    // Fifteen random MACs keep the flood and the lapsed press below the refusal log's 20 lines a minute, so each one is seen.
    for (let index = 0; index < 15; index += 1) flood.push(`${itemId}:1:${nonce}.${randomBytes(32).toString('base64url')}`);
    fileCalls.calls = [];
    fileCalls.prefix = world.stateRoot;
    try {
      for (const body of flood) await press({ url: `${server.url}/${REPLY}`, body });
      await until(() => taken(logs) === flood.length, 5_000, 'the forged presses to be taken');
    } finally {
      fileCalls.prefix = null;
    }

    expect(logs.filter((line) => line === 'bots: ntfy answer refused: ntfy-token-forged')).toHaveLength(flood.length);
    // The HMAC is checked against the actor in memory, so not one guess read or wrote a file under the state root.
    expect(fileCalls.calls).toEqual([]);
    expect(answerOf(world, itemId)).toBeNull();
    // A guess writes nothing: the token store is byte for byte what the send left, and the saved cursor did not move.
    expect(readFileSync(answerTokensFile(world.stateRoot, IDENTITY), 'utf8')).toBe(storeBefore);
    expect(savedCursor(world)).toBe(cursorBefore);

    // A token past its expiry, as the store reads once its item's time is up, is refused as expired and answers nothing.
    const store = readAnswerTokens(world.stateRoot, IDENTITY);
    const lapsed = Object.fromEntries(Object.entries(store.tokens).map(([key, record]) => [key, { ...record, expiresAt: '2020-01-01T00:00:00.000Z' }]));
    writeFileSync(answerTokensFile(world.stateRoot, IDENTITY), `${JSON.stringify({ schemaVersion: 1, tokens: lapsed }, null, 2)}\n`);
    await press(actions[0] as PostedAction);
    await until(() => taken(logs) === flood.length + 1, 2_000, 'the lapsed press to be taken');
    expect(logs[logs.length - 1]).toBe('bots: ntfy answer refused: ntfy-token-expired');
    expect(answerOf(world, itemId)).toBeNull();

    await transport.stop();
    await running;
  }, 120_000);

  it('roster: a press made as an actor the roster no longer names is refused, and its token stays open for a press that may answer', async () => {
    const { world, server } = await answeringWorld('bob');
    const { itemId, actions } = await parkAndNotify(world, server);
    dropFromRosterKeepingLinks(world.stateRoot, IDENTITY, 'bob');
    const logs: string[] = [];
    const { transport, running } = await listen(world, server, logs);

    await press(actions[0] as PostedAction);
    await until(() => taken(logs) === 1, 2_000, 'the refused press to be taken');

    expect(logs).toContain('bots: ntfy answer refused: answer-not-approver');
    expect(answerOf(world, itemId)).toBeNull();
    // The button is gone from the phone, so the notice topic is told why, by reason and item alone.
    await until(() => noticePosts(server).length === 2, 5_000, 'the refusal notice');
    const told = noticePosts(server)[1] as SeenRequest;
    expect(JSON.parse(told.body)).toEqual({ topic: TOPIC, title: `Answer to ${itemId} not taken: answer-not-approver`, message: LINK, click: LINK });
    expect(told.body).not.toContain(QUESTION);
    expect(told.body).not.toMatch(/[-_A-Za-z0-9]{22}\.[-_A-Za-z0-9]{43}/);
    expect(told.headers.firebase).toBe('no');
    expect(Object.values(readAnswerTokens(world.stateRoot, IDENTITY).tokens).filter((token) => token.itemId === itemId)).toHaveLength(2);

    // A second refused press of the same item within the minute is logged but tells the notice topic nothing more.
    await press(actions[1] as PostedAction);
    await until(() => taken(logs) === 2, 2_000, 'the second refused press to be taken');
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(noticePosts(server)).toHaveLength(2);

    // Back on the roster, the same token answers: a refusal spent nothing.
    expect(rosterAdd(world.stateRoot, IDENTITY, 'bob', 'member').ok).toBe(true);
    await press(actions[0] as PostedAction);
    await until(() => answerOf(world, itemId) !== null, 2_000, 'the press to be answered');
    expect(answerOf(world, itemId)).toMatchObject({ text: 'rotate', by: 'bob', surface: 'channel:ntfy' });

    await transport.stop();
    await running;
  }, 120_000);

  it('malformed: a reply-topic post that is not a press is dropped and logged by its reason alone', async () => {
    const { world, server } = await answeringWorld();
    const { itemId } = await parkAndNotify(world, server);
    const logs: string[] = [];
    const { transport, running } = await listen(world, server, logs);

    const cursorBefore = savedCursor(world);
    const junk = ['hello from a stranger', `${itemId}:1`, `${itemId}:x:secretlooking-value`, `../../etc:1:${'A'.repeat(22)}.${'B'.repeat(43)}`];
    for (const body of junk) await press({ url: `${server.url}/${REPLY}`, body });
    await until(() => taken(logs) === junk.length, 2_000, 'every junk post to be taken');

    expect(logs.filter((line) => line === 'bots: ntfy answer refused: ntfy-answer-malformed')).toHaveLength(junk.length);
    expect(savedCursor(world)).toBe(cursorBefore);
    for (const line of logs) {
      expect(line).not.toContain('stranger');
      expect(line).not.toContain('secretlooking');
    }
    expect(answerOf(world, itemId)).toBeNull();

    await transport.stop();
    await running;
  }, 120_000);

  it('streams no reply topic that anyone can read, and a listener with no reply path only drains', async () => {
    const { world, server } = await answeringWorld('ada', { readableTopic: REPLY });
    const logs: string[] = [];
    const transport = createNtfyTransport({ stateRoot: world.stateRoot, identity: IDENTITY, secretName: 'ntfy', sendTimeoutMs: 5_000, checkoutRoot: world.checkoutRoot, env: world.env, resolveEnv: world.env, log: (line) => logs.push(line) });
    const running = transport.start({ push: () => {} });
    await until(() => logs.some((line) => line.startsWith('bots: ntfy reply topic not read')), 5_000, 'the readable reply topic to be refused');
    expect(logs).toContain('bots: ntfy reply topic not read: anyone can read the reply topic; allow everyone write-only on it');
    expect(server.requests.filter((request) => request.url.startsWith(`/${REPLY}/json?since=`))).toEqual([]);
    await transport.stop();
    await running;

    const bare = botWorld();
    const plain = await fakeNtfy();
    storeNtfySecrets(bare, plain.url);
    const quiet: string[] = [];
    const idle = createNtfyTransport({ stateRoot: bare.stateRoot, identity: IDENTITY, secretName: 'ntfy', sendTimeoutMs: 5_000, checkoutRoot: bare.checkoutRoot, env: bare.env, resolveEnv: bare.env, log: (line) => quiet.push(line) });
    const idling = idle.start({ push: () => {} });
    await until(() => quiet.length > 0, 5_000, 'the listener to say answers are off');
    expect(quiet).toEqual(['bots: ntfy answers off: ntfy-reply-unset']);
    expect(idle.status().running).toBe(true);
    await idle.stop();
    await idling;
    expect(plain.requests).toEqual([]);
  }, 120_000);

  it('a refusal notice the server never answers does not hold up the next press', async () => {
    const { world, server } = await answeringWorld('bob');
    const { itemId, actions } = await parkAndNotify(world, server);
    dropFromRosterKeepingLinks(world.stateRoot, IDENTITY, 'bob');
    const logs: string[] = [];
    // Every notice post from the listener hangs until its own timeout, as a stalled server would leave it.
    const stalled: NtfyFetchLike = (url, init) =>
      init.method === 'POST' && url === `${server.url}/`
        ? new Promise((_resolve, reject) => init.signal?.addEventListener('abort', () => reject(new Error('aborted'))))
        : (globalThis.fetch as unknown as NtfyFetchLike)(url, init);
    const { transport, running } = await listen(world, server, logs, stalled);

    await press(actions[0] as PostedAction);
    await until(() => taken(logs) === 1, 2_000, 'the refused press to be taken');
    expect(rosterAdd(world.stateRoot, IDENTITY, 'bob', 'member').ok).toBe(true);
    await press(actions[0] as PostedAction);
    // The notice post is still hanging, yet the press after it is answered well inside its five-second timeout.
    await until(() => answerOf(world, itemId) !== null, 2_000, 'the press after the stalled notice');
    expect(answerOf(world, itemId)).toMatchObject({ text: 'rotate', by: 'bob' });

    await transport.stop();
    await running;
  }, 120_000);

  it('relink: a button issued before the reply topic was linked to someone else refuses instead of answering as them', async () => {
    const { world, server } = await answeringWorld();
    const { itemId, actions } = await parkAndNotify(world, server);
    relink(world, 'bob');
    const logs: string[] = [];
    const { transport, running } = await listen(world, server, logs);

    await press(actions[0] as PostedAction);
    await until(() => taken(logs) === 1, 2_000, 'the press to be taken');

    expect(logs).toContain('bots: ntfy answer refused: ntfy-token-forged');
    expect(answerOf(world, itemId)).toBeNull();

    await transport.stop();
    await running;
  }, 120_000);

  it('skips a stream line past its limit, logs it once, and still takes the press after it', async () => {
    const { world, server } = await answeringWorld();
    const { itemId, actions } = await parkAndNotify(world, server);
    const logs: string[] = [];
    const { transport, running } = await listen(world, server, logs);

    server.writeStreams(`${'x'.repeat(70 * 1024)}`);
    server.writeStreams(`${'y'.repeat(10)}\n`);
    await press(actions[0] as PostedAction);
    await until(() => answerOf(world, itemId) !== null, 2_000, 'the press after the long line');

    expect(logs.filter((line) => line === 'bots: ntfy reply stream sent a line past its limit; skipping it')).toHaveLength(1);
    expect(answerOf(world, itemId)).toMatchObject({ text: 'rotate' });

    await transport.stop();
    await running;
  }, 120_000);

  it('drop: a press posted while the stream is down is read on the reconnect and resolves once', async () => {
    const { world, server } = await answeringWorld();
    const { itemId, actions } = await parkAndNotify(world, server);
    const logs: string[] = [];
    const { transport, running } = await listen(world, server, logs);

    // A first message moves the cursor, so the reconnect asks only for what came after it.
    await press({ url: `${server.url}/${REPLY}`, body: 'before the drop' });
    await until(() => taken(logs) === 1, 2_000, 'the first post to be taken');
    server.dropStreams();
    expect(await press(actions[1] as PostedAction)).toBe(200);
    await until(() => answerOf(world, itemId) !== null, 10_000, 'the reconnect to read the press');

    expect(answerOf(world, itemId)).toMatchObject({ text: 'postpone' });
    const reads = server.requests.filter((request) => request.method === 'GET' && request.url.startsWith(`/${REPLY}/json?since=`));
    expect(reads.map((request) => request.url)).toEqual([`/${REPLY}/json?since=all`, `/${REPLY}/json?since=reply0000001`]);
    // Only the verified press reached the disk: the saved cursor names it, not the stranger's post before it.
    expect(JSON.parse(savedCursor(world) ?? '{}')).toEqual({ schemaVersion: 1, topic: REPLY, id: 'reply0000002' });
    expect(logs.filter((line) => line === `bots: ntfy answer recorded for ${itemId}`)).toHaveLength(1);

    await transport.stop();
    await running;
  }, 120_000);
});
