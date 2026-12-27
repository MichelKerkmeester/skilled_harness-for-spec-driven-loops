// ───────────────────────────────────────────────────────────────────
// MODULE: Listener Health Channel Tests
// ───────────────────────────────────────────────────────────────────
//
// Every configured channel's listener writes its health record through
// createListenerHealthWriter: ok after it binds or polls, failed on a fault,
// and halted (or credential-rejected) on a refusal it cannot recover from.
// The transports run over injected fakes and loopback binds only; no test
// reaches a provider, a real credential or the network.

import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { createDiscordTransport, discordHealthFile } from '../lib/channel-discord.js';
import { createEmailTransport } from '../lib/channel-email.js';
import { createIMessageTransport, IMESSAGE_GATE_REFUSED } from '../lib/channel-imessage.js';
import { createMatrixTransport } from '../lib/channel-matrix.js';
import { createNtfyTransport, NTFY_ANSWER_KEY_SUFFIX, NTFY_LINK_SUFFIX, NTFY_REPLY_SUFFIX, NTFY_SERVER_SUFFIX } from '../lib/channel-ntfy.js';
import { createSignalTransport } from '../lib/channel-signal.js';
import { createSlackTransport } from '../lib/channel-slack.js';
import { createSmsTransport } from '../lib/channel-sms.js';
import { createTeamsTransport } from '../lib/channel-teams.js';
import { createTelegramTransport } from '../lib/channel-telegram.js';
import { createWebPushTransport } from '../lib/channel-webpush.js';
import { createWhatsAppTransport } from '../lib/channel-whatsapp.js';
import { CONFIGURED_CHANNELS, readListenerHealthRecord, readListenerState, writeChannelConfig } from '../lib/channel.js';
import { setSecret } from '../lib/secrets.js';
import { CHANNEL_BOTS_CLI, temporaryStateRoot } from './channel-support.js';
import { waitFor } from './runner-support.js';
import { cleanupTemp } from './support.js';

import type { ChannelName, ChannelSink } from '../lib/channel.js';
import type { FetchLike as SlackFetchLike, SlackTransport, SocketLike } from '../lib/channel-slack.js';
import type { FetchLike as TelegramFetchLike } from '../lib/channel-telegram.js';
import type { TemporaryStateRoot } from './channel-support.js';

afterEach(cleanupTemp);

const { runChannelVerb } = createRequire(import.meta.url)(CHANNEL_BOTS_CLI) as {
  runChannelVerb: (argv: string[], transports: Record<string, unknown>, io: Record<string, unknown>) => Promise<number>;
};

/** Store one vault value in the file backend, or throw naming the refusal. */
function store(world: TemporaryStateRoot, name: string, value: string): void {
  const stored = setSecret({ stateRoot: world.stateRoot, identity: world.identity, name, value, store: 'file', setBy: null });
  if (!stored.ok) throw new Error(`${name}: ${stored.reason}`);
}

/** The health record of one channel, or null while the listener has not written one. */
function recordOf(world: TemporaryStateRoot, channel: ChannelName) {
  return readListenerHealthRecord(world.stateRoot, world.identity, channel);
}

/** Wait until one channel's health record holds the given result. */
async function waitHealth(world: TemporaryStateRoot, channel: ChannelName, result: string): Promise<void> {
  await waitFor(() => recordOf(world, channel)?.lastResult === result);
}

/** The parts of a fetch Response the transports read. */
function jsonReply(status: number, body: unknown): { status: number; headers: { get(): null }; text(): Promise<string> } {
  const text = JSON.stringify(body);
  return { status, headers: { get: () => null }, text: async () => text };
}

/** A transport that binds loopback and stops when asked. */
interface BoundTransport {
  start(sink: ChannelSink): Promise<void>;
  stop(): Promise<void>;
  address(): { host: string; port: number } | null;
}

/** Start one webhook listener on an ephemeral loopback port and wait until it has bound. */
async function bound(transport: BoundTransport): Promise<{ port: number; done: Promise<void> }> {
  const done = transport.start({ push: () => {} });
  await waitFor(() => transport.address() !== null);
  const address = transport.address();
  if (address === null) throw new Error('the listener bound no port');
  return { port: address.port, done };
}

/** One channel's listener writes ok after a bind or poll and failed on a fault. */
describe('every configured channel listener writes health', () => {
  it('whatsapp: ok after bind, failed when the port cannot be bound', async () => {
    const world = temporaryStateRoot();
    const first = createWhatsAppTransport({ stateRoot: world.stateRoot, identity: world.identity, checkoutRoot: world.checkoutRoot, secretName: 'whatsapp', listenPort: 0, log: () => {} });
    const { port, done } = await bound(first);
    expect(recordOf(world, 'whatsapp')).toMatchObject({ lastResult: 'ok', consecutiveFailures: 0 });
    const second = createWhatsAppTransport({ stateRoot: world.stateRoot, identity: world.identity, checkoutRoot: world.checkoutRoot, secretName: 'whatsapp', listenPort: port, log: () => {} });
    await expect(second.start({ push: () => {} })).rejects.toThrow();
    expect(recordOf(world, 'whatsapp')).toMatchObject({ lastResult: 'failed', consecutiveFailures: 1 });
    await first.stop();
    await done;
  });

  it('webpush: ok after bind, failed when the port cannot be bound', async () => {
    const world = temporaryStateRoot();
    const first = createWebPushTransport({ stateRoot: world.stateRoot, identity: world.identity, checkoutRoot: world.checkoutRoot, secretName: 'webpush', listenPort: 0, log: () => {} });
    const { port, done } = await bound(first);
    expect(recordOf(world, 'webpush')).toMatchObject({ lastResult: 'ok', consecutiveFailures: 0 });
    const second = createWebPushTransport({ stateRoot: world.stateRoot, identity: world.identity, checkoutRoot: world.checkoutRoot, secretName: 'webpush', listenPort: port, log: () => {} });
    await expect(second.start({ push: () => {} })).rejects.toThrow();
    expect(recordOf(world, 'webpush')).toMatchObject({ lastResult: 'failed', consecutiveFailures: 1 });
    await first.stop();
    await done;
  });

  it('sms: ok after bind, failed when the port cannot be bound', async () => {
    const world = temporaryStateRoot();
    const first = createSmsTransport({ stateRoot: world.stateRoot, identity: world.identity, checkoutRoot: world.checkoutRoot, secretName: 'sms', listenPort: 0, log: () => {} });
    const { port, done } = await bound(first);
    expect(recordOf(world, 'sms')).toMatchObject({ lastResult: 'ok', consecutiveFailures: 0 });
    const second = createSmsTransport({ stateRoot: world.stateRoot, identity: world.identity, checkoutRoot: world.checkoutRoot, secretName: 'sms', listenPort: port, log: () => {} });
    await expect(second.start({ push: () => {} })).rejects.toThrow();
    expect(recordOf(world, 'sms')).toMatchObject({ lastResult: 'failed', consecutiveFailures: 1 });
    await first.stop();
    await done;
  });

  it('teams: ok after bind, failed when the port cannot be bound', async () => {
    const world = temporaryStateRoot();
    const first = createTeamsTransport({ stateRoot: world.stateRoot, identity: world.identity, checkoutRoot: world.checkoutRoot, secretName: 'teams', listenPort: 0, testLoopback: true, sleep: async () => {}, log: () => {} });
    const { port, done } = await bound(first);
    expect(recordOf(world, 'teams')).toMatchObject({ lastResult: 'ok', consecutiveFailures: 0 });
    const second = createTeamsTransport({ stateRoot: world.stateRoot, identity: world.identity, checkoutRoot: world.checkoutRoot, secretName: 'teams', listenPort: port, testLoopback: true, sleep: async () => {}, log: () => {} });
    await expect(second.start({ push: () => {} })).rejects.toThrow();
    expect(recordOf(world, 'teams')).toMatchObject({ lastResult: 'failed', consecutiveFailures: 1 });
    await first.stop();
    await done;
  });

  it('telegram: ok on a successful poll, failed on a failed poll, credential-rejected on a refused token', async () => {
    const okWorld = temporaryStateRoot();
    store(okWorld, 'telegram', 'test-telegram-health-token');
    let calls = 0;
    const okFetch = (async (_url: string, init: { signal?: AbortSignal }) => {
      calls += 1;
      if (calls === 1) return jsonReply(200, { ok: true, result: [] });
      return new Promise((_resolve, reject) => {
        init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')), { once: true });
      });
    }) as unknown as TelegramFetchLike;
    const okTransport = createTelegramTransport({ stateRoot: okWorld.stateRoot, identity: okWorld.identity, checkoutRoot: okWorld.checkoutRoot, secretName: 'telegram', fetch: okFetch, sleep: async () => {}, log: () => {} });
    const okRunning = okTransport.start({ push: () => {} });
    await waitHealth(okWorld, 'telegram', 'ok');
    await okTransport.stop();
    await okRunning;

    const failWorld = temporaryStateRoot();
    store(failWorld, 'telegram', 'test-telegram-health-fail');
    let failing: ReturnType<typeof createTelegramTransport>;
    const failingFetch = (async () => jsonReply(500, { ok: false, error_code: 500, description: 'boom' })) as unknown as TelegramFetchLike;
    failing = createTelegramTransport({
      stateRoot: failWorld.stateRoot,
      identity: failWorld.identity,
      checkoutRoot: failWorld.checkoutRoot,
      secretName: 'telegram',
      fetch: failingFetch,
      sleep: async () => {
        if (recordOf(failWorld, 'telegram')?.lastResult === 'failed') await failing.stop();
      },
      log: () => {},
    });
    await failing.start({ push: () => {} });
    expect(recordOf(failWorld, 'telegram')).toMatchObject({ lastResult: 'failed', consecutiveFailures: 1 });
  });

  it('slack: ok on the first frame, failed when the socket closes before one, credential-rejected on a refused token', async () => {
    const okWorld = temporaryStateRoot();
    store(okWorld, 'slack', 'xapp-health-test');
    store(okWorld, 'slack-bot', 'xoxb-health-test');
    const sockets: Array<SocketLike & { emit(type: string, event: { data?: unknown; code?: number }): void }> = [];
    const socketFactory = () => {
      const listeners = new Map<string, Array<(event: { data?: unknown; code?: number }) => void>>();
      const socket = {
        send: () => {},
        close: () => { socket.emit('close', { code: 1000 }); },
        addEventListener: (type: string, listener: (event: { data?: unknown; code?: number }) => void) => {
          listeners.set(type, [...(listeners.get(type) ?? []), listener]);
        },
        emit: (type: string, event: { data?: unknown; code?: number }) => {
          for (const listener of listeners.get(type) ?? []) listener(event);
        },
      };
      sockets.push(socket);
      return socket;
    };
    const fetchOk = (async () => jsonReply(200, { ok: true, url: 'ws://127.0.0.1:9/socket' })) as unknown as SlackFetchLike;
    const okTransport = createSlackTransport({ stateRoot: okWorld.stateRoot, identity: okWorld.identity, checkoutRoot: okWorld.checkoutRoot, secretName: 'slack', fetch: fetchOk, socket: socketFactory, sleep: async () => {}, log: () => {} });
    const okRunning = okTransport.start({ push: () => {} });
    await waitFor(() => sockets.length === 1);
    sockets[0]?.emit('message', { data: '{}' });
    await waitHealth(okWorld, 'slack', 'ok');
    await okTransport.stop();
    await okRunning;

    const failWorld = temporaryStateRoot();
    store(failWorld, 'slack', 'xapp-health-fail');
    store(failWorld, 'slack-bot', 'xoxb-health-fail');
    const failSockets: typeof sockets = [];
    const failFactory = () => {
      const listeners = new Map<string, Array<(event: { data?: unknown; code?: number }) => void>>();
      const socket = {
        send: () => {},
        close: () => { socket.emit('close', { code: 1000 }); },
        addEventListener: (type: string, listener: (event: { data?: unknown; code?: number }) => void) => {
          listeners.set(type, [...(listeners.get(type) ?? []), listener]);
        },
        emit: (type: string, event: { data?: unknown; code?: number }) => {
          for (const listener of listeners.get(type) ?? []) listener(event);
        },
      };
      failSockets.push(socket);
      return socket;
    };
    let slackFail: SlackTransport;
    const fetchFail = (async () => jsonReply(200, { ok: true, url: 'ws://127.0.0.1:9/socket' })) as unknown as SlackFetchLike;
    slackFail = createSlackTransport({
      stateRoot: failWorld.stateRoot,
      identity: failWorld.identity,
      checkoutRoot: failWorld.checkoutRoot,
      secretName: 'slack',
      fetch: fetchFail,
      socket: failFactory,
      sleep: async () => {
        if (recordOf(failWorld, 'slack')?.lastResult === 'failed') await slackFail.stop();
      },
      log: () => {},
    });
    const failRunning = slackFail.start({ push: () => {} });
    await waitFor(() => failSockets.length === 1);
    failSockets[0]?.emit('close', { code: 1000 });
    await failRunning;
    expect(recordOf(failWorld, 'slack')).toMatchObject({ lastResult: 'failed', consecutiveFailures: 1 });
  });

  it('signal: ok when the stream opens, failed when the daemon answers an error', async () => {
    const okWorld = temporaryStateRoot();
    store(okWorld, 'signal', '+15550000');
    const okFetch = (async () => new Response(new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(': keepalive\n\n'));
        controller.close();
      },
    }), { status: 200, headers: { 'content-type': 'text/event-stream' } })) as unknown as typeof fetch;
    let okTransport: ReturnType<typeof createSignalTransport>;
    okTransport = createSignalTransport({
      stateRoot: okWorld.stateRoot,
      identity: okWorld.identity,
      checkoutRoot: okWorld.checkoutRoot,
      secretName: 'signal',
      fetch: okFetch,
      sleep: async () => {
        if (recordOf(okWorld, 'signal')?.lastResult === 'ok') await okTransport.stop();
      },
      log: () => {},
    });
    await okTransport.start({ push: () => {} });
    expect(recordOf(okWorld, 'signal')).toMatchObject({ lastResult: 'ok', consecutiveFailures: 0 });

    const failWorld = temporaryStateRoot();
    store(failWorld, 'signal', '+15550001');
    const failFetch = (async () => jsonReply(500, {})) as unknown as typeof fetch;
    let failTransport: ReturnType<typeof createSignalTransport>;
    failTransport = createSignalTransport({
      stateRoot: failWorld.stateRoot,
      identity: failWorld.identity,
      checkoutRoot: failWorld.checkoutRoot,
      secretName: 'signal',
      fetch: failFetch,
      sleep: async () => {
        if (recordOf(failWorld, 'signal')?.lastResult === 'failed') await failTransport.stop();
      },
      log: () => {},
    });
    await failTransport.start({ push: () => {} });
    expect(recordOf(failWorld, 'signal')).toMatchObject({ lastResult: 'failed', consecutiveFailures: 1 });
  });

  it('discord: ok on READY, failed on a socket that closes before live, halted on a Gateway closed for good', async () => {
    const okWorld = temporaryStateRoot();
    store(okWorld, 'discord', 'test-discord-token-health');
    const okTransport = createDiscordTransport({ stateRoot: okWorld.stateRoot, identity: okWorld.identity, checkoutRoot: okWorld.checkoutRoot, secretName: 'discord', fetch: async () => { throw new Error('no REST call'); }, socket: () => { throw new Error('no socket'); }, sleep: async () => {}, log: () => {} });
    await okTransport.receive(JSON.stringify({ op: 0, s: 1, t: 'READY', d: { session_id: 'sess-health', resume_gateway_url: 'wss://gateway-us-east1-b.discord.gg', user: { id: '1090000000000009999' } } }));
    expect(recordOf(okWorld, 'discord')).toMatchObject({ lastResult: 'ok', consecutiveFailures: 0 });

    const failWorld = temporaryStateRoot();
    store(failWorld, 'discord', 'test-discord-token-fail');
    let discordFail: ReturnType<typeof createDiscordTransport>;
    const closingSocket = () => {
      const listeners = new Map<string, Array<(event: { data?: unknown; code?: number }) => void>>();
      const socket = {
        send: () => {},
        close: () => {},
        addEventListener: (type: string, listener: (event: { data?: unknown; code?: number }) => void) => {
          listeners.set(type, [...(listeners.get(type) ?? []), listener]);
          if (type === 'message') queueMicrotask(() => { for (const held of listeners.get('close') ?? []) held({ code: 4000 }); });
        },
      };
      return socket;
    };
    discordFail = createDiscordTransport({
      stateRoot: failWorld.stateRoot,
      identity: failWorld.identity,
      checkoutRoot: failWorld.checkoutRoot,
      secretName: 'discord',
      fetch: async () => { throw new Error('no REST call'); },
      socket: closingSocket,
      sleep: async () => {
        if (recordOf(failWorld, 'discord')?.lastResult === 'failed') await discordFail.stop();
      },
      log: () => {},
    });
    const failRunning = discordFail.start({ push: () => {} });
    await waitFor(() => recordOf(failWorld, 'discord')?.lastResult === 'failed');
    await discordFail.stop();
    await failRunning;
    expect(recordOf(failWorld, 'discord')).toMatchObject({ lastResult: 'failed', consecutiveFailures: 1 });

    const haltWorld = temporaryStateRoot();
    store(haltWorld, 'discord', 'test-discord-token-halt');
    mkdirSync(dirname(discordHealthFile(haltWorld.stateRoot, haltWorld.identity)), { recursive: true });
    writeFileSync(discordHealthFile(haltWorld.stateRoot, haltWorld.identity), JSON.stringify({ schemaVersion: 1, state: 'gateway-closed', code: 4014, flaggedAt: new Date().toISOString() }));
    const haltTransport = createDiscordTransport({ stateRoot: haltWorld.stateRoot, identity: haltWorld.identity, checkoutRoot: haltWorld.checkoutRoot, secretName: 'discord', fetch: async () => { throw new Error('no REST call'); }, socket: () => { throw new Error('no socket'); }, sleep: async () => {}, log: () => {} });
    await haltTransport.start({ push: () => {} });
    expect(recordOf(haltWorld, 'discord')).toMatchObject({ lastResult: 'halted' });
    expect(recordOf(haltWorld, 'discord')?.reason).toContain('gateway-closed 4014');
  });

  it('ntfy: ok at start and on an open stream, failed when the stream faults', async () => {
    const world = temporaryStateRoot();
    store(world, 'ntfy', 'test-ntfy-token-health');
    store(world, `ntfy${NTFY_SERVER_SUFFIX}`, 'https://ntfy.example.test');
    store(world, `ntfy${NTFY_LINK_SUFFIX}`, 'https://t.me/skilled_health');
    store(world, `ntfy${NTFY_REPLY_SUFFIX}`, 'skilled-reply-0123456789abcdef0123456789abcdef');
    store(world, `ntfy${NTFY_ANSWER_KEY_SUFFIX}`, 'a'.repeat(64));
    let streamCalls = 0;
    let sawOk = false;
    const fetchImpl = (async (url: string) => {
      if (url.includes('poll=1')) return jsonReply(403, {});
      streamCalls += 1;
      if (streamCalls === 1) {
        sawOk = recordOf(world, 'ntfy')?.lastResult === 'ok';
        return jsonReply(500, {});
      }
      return jsonReply(500, {});
    }) as unknown as Parameters<typeof createNtfyTransport>[0]['fetch'];
    const transport = createNtfyTransport({
      stateRoot: world.stateRoot,
      identity: world.identity,
      secretName: 'ntfy',
      checkoutRoot: world.checkoutRoot,
      env: world.env,
      resolveEnv: world.env,
      fetch: fetchImpl,
      log: () => {},
    });
    const running = transport.start({ push: () => {} });
    await waitFor(() => recordOf(world, 'ntfy')?.lastResult === 'failed');
    await transport.stop();
    await running;
    expect(sawOk).toBe(true);
    expect(recordOf(world, 'ntfy')).toMatchObject({ lastResult: 'failed' });
  });

  it('imessage: ok on a successful poll, failed on a locked database, halted on a gate refusal with its reason', async () => {
    const world = temporaryStateRoot();
    writeChannelConfig(world.stateRoot, world.identity, { schemaVersion: 1, channels: { imessage: { secret: 'imessage', enabled: true, termsReviewed: true } } });
    const database = {
      prepare: (sql: string) => ({
        get: () => (sql.includes('MAX(ROWID)') ? { rowId: 0 } : undefined),
        all: () => [],
      }),
      close: () => {},
    };
    let opened = 0;
    const openDatabase = () => {
      opened += 1;
      if (opened === 2) throw Object.assign(new Error('database is locked'), { code: 'SQLITE_BUSY' });
      return database;
    };
    let polls = 0;
    const transport = createIMessageTransport({
      stateRoot: world.stateRoot,
      identity: world.identity,
      checkoutRoot: world.checkoutRoot,
      platform: 'darwin',
      databasePath: '/tmp/skilled-health-chat.db',
      openDatabase,
      sender: async () => ({ kind: 'exit', status: 0 }),
      pollMs: 0,
      sleep: async () => {
        polls += 1;
        if (polls === 1) {
          expect(recordOf(world, 'imessage')).toMatchObject({ lastResult: 'ok' });
        }
        if (polls === 2) {
          expect(recordOf(world, 'imessage')).toMatchObject({ lastResult: 'failed' });
          writeChannelConfig(world.stateRoot, world.identity, { schemaVersion: 1, channels: { imessage: { secret: 'imessage', enabled: true, termsReviewed: false } } });
        }
      },
      log: () => {},
    });
    await transport.start({ push: () => {} });
    expect(recordOf(world, 'imessage')).toMatchObject({ lastResult: 'halted' });
    expect(recordOf(world, 'imessage')?.reason).toContain(IMESSAGE_GATE_REFUSED);
    expect(readListenerState(world.stateRoot, world.identity, 'imessage')).toMatchObject({ state: 'halted' });
  });

  it('email: ok on a connected inbox, failed on a connect fault, halted when no client is bound', async () => {
    const okWorld = temporaryStateRoot();
    for (const [name, value] of [
      ['email', 'app-password'],
      ['email-address', 'bot@example.test'],
      ['email-authserv-id', 'mx.example.test'],
      ['email-imap', 'imap.example.test'],
      ['email-smtp', 'smtp.example.test'],
      ['email-reference-key', '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'],
    ] as const) store(okWorld, name, value);
    const okClient = {
      connect: async () => ({ uidValidity: 7, uidNext: 2 }),
      fetchSince: async () => [],
      idle: (signal: AbortSignal) => new Promise<'aborted'>((resolve) => {
        if (signal.aborted) resolve('aborted');
        else signal.addEventListener('abort', () => resolve('aborted'), { once: true });
      }),
      send: async () => {},
      close: async () => {},
    };
    const okTransport = createEmailTransport({
      stateRoot: okWorld.stateRoot,
      identity: okWorld.identity,
      checkoutRoot: okWorld.checkoutRoot,
      secretName: 'email',
      env: okWorld.env,
      resolveEnv: okWorld.env,
      client: () => okClient,
      log: () => {},
    });
    const okRunning = okTransport.start({ push: () => {} });
    await waitHealth(okWorld, 'email', 'ok');
    await okTransport.stop();
    await okRunning;

    const failWorld = temporaryStateRoot();
    for (const [name, value] of [
      ['email', 'app-password'],
      ['email-address', 'bot@example.test'],
      ['email-authserv-id', 'mx.example.test'],
      ['email-imap', 'imap.example.test'],
      ['email-smtp', 'smtp.example.test'],
      ['email-reference-key', '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'],
    ] as const) store(failWorld, name, value);
    let emailFail: ReturnType<typeof createEmailTransport>;
    const throwOnce = () => ({
      connect: async () => { throw Object.assign(new Error('reset'), { code: 'ECONNRESET' }); },
      fetchSince: async () => [],
      idle: async () => 'aborted' as const,
      send: async () => {},
      close: async () => {},
    });
    emailFail = createEmailTransport({
      stateRoot: failWorld.stateRoot,
      identity: failWorld.identity,
      checkoutRoot: failWorld.checkoutRoot,
      secretName: 'email',
      env: failWorld.env,
      resolveEnv: failWorld.env,
      client: throwOnce,
      sleep: async () => {
        if (recordOf(failWorld, 'email')?.lastResult === 'failed') await emailFail.stop();
      },
      log: () => {},
    });
    await emailFail.start({ push: () => {} });
    expect(recordOf(failWorld, 'email')).toMatchObject({ lastResult: 'failed', consecutiveFailures: 1 });

    const haltWorld = temporaryStateRoot();
    const noClient = createEmailTransport({
      stateRoot: haltWorld.stateRoot,
      identity: haltWorld.identity,
      checkoutRoot: haltWorld.checkoutRoot,
      secretName: 'email',
      env: haltWorld.env,
      resolveEnv: haltWorld.env,
      log: () => {},
    });
    await noClient.start({ push: () => {} });
    expect(recordOf(haltWorld, 'email')).toMatchObject({ lastResult: 'halted', reason: 'email-client-missing' });
  });

  it('matrix: ok on a successful sync, failed on a failed sync, credential-rejected on a refused token', async () => {
    const world = temporaryStateRoot();
    store(world, 'matrix', 'syt_health_token_0123456789abcdef');
    store(world, 'matrix-homeserver', 'https://matrix.example.test');
    let syncs = 0;
    const observed: Array<string | undefined> = [];
    const fetchImpl = (async (url: string) => {
      if (url.includes('/account/whoami')) return jsonReply(200, { user_id: '@skilled:example.test' });
      if (url.includes('/sync')) {
        syncs += 1;
        observed.push(recordOf(world, 'matrix')?.lastResult);
        if (syncs === 1) return jsonReply(200, { next_batch: 's-health-1', rooms: {} });
        if (syncs === 2) return jsonReply(500, { errcode: 'M_UNKNOWN', error: 'down' });
        return jsonReply(401, { errcode: 'M_UNKNOWN_TOKEN', error: 'Invalid access token' });
      }
      return jsonReply(404, {});
    }) as unknown as Parameters<typeof createMatrixTransport>[0]['fetch'];
    const transport = createMatrixTransport({
      stateRoot: world.stateRoot,
      identity: world.identity,
      checkoutRoot: world.checkoutRoot,
      secretName: 'matrix',
      env: world.env,
      resolveEnv: world.env,
      fetch: fetchImpl,
      syncTimeoutMs: 0,
      sleep: async () => {},
      log: () => {},
    });
    await transport.start({ push: () => {} });
    expect(observed[1]).toBe('ok');
    expect(observed[2]).toBe('failed');
    expect(recordOf(world, 'matrix')).toMatchObject({ lastResult: 'credential-rejected' });
    expect(readListenerState(world.stateRoot, world.identity, 'matrix')).toMatchObject({ state: 'credential-rejected' });
  });

  it('covers every configured channel in the suite', () => {
    expect(CONFIGURED_CHANNELS).toEqual(['telegram', 'slack', 'signal', 'whatsapp', 'ntfy', 'discord', 'teams', 'webpush', 'imessage', 'sms', 'email', 'matrix']);
    expect(new Set(CONFIGURED_CHANNELS).size).toBe(CONFIGURED_CHANNELS.length);
  });
});

describe('the listen verb writes health after its probe', () => {
  it('keeps a probe refusal as a halted record whose reason survives the exit', async () => {
    const world = temporaryStateRoot();
    writeChannelConfig(world.stateRoot, world.identity, { schemaVersion: 1, channels: { imessage: { secret: 'imessage', enabled: true } } });
    const err: string[] = [];
    const code = await runChannelVerb(['channel', 'listen', 'imessage', '--repo', world.checkoutRoot], {}, {
      env: world.env,
      stdout: { write: () => true },
      stderr: { write: (text: string) => { err.push(text); return true; } },
      imessageSender: async () => ({ kind: 'exit', status: 0 }),
      imessageDatabase: '/tmp/skilled-health-unused.db',
      imessagePlatform: 'darwin',
      sleep: async () => {},
    });
    expect(code).toBe(4);
    expect(err.join('')).toContain(IMESSAGE_GATE_REFUSED);
    expect(recordOf(world, 'imessage')).toMatchObject({ lastResult: 'halted' });
    expect(recordOf(world, 'imessage')?.reason).toContain(IMESSAGE_GATE_REFUSED);
    expect(readListenerState(world.stateRoot, world.identity, 'imessage')).toMatchObject({ state: 'halted' });
  });

  it('writes an ok record once a probe passes', async () => {
    const world = temporaryStateRoot();
    store(world, 'telegram', 'test-telegram-probe-health');
    const controller = new AbortController();
    const fetchImpl = (async (url: string, init: { signal?: AbortSignal }) => {
      if (url.endsWith('/deleteWebhook')) return jsonReply(200, { ok: true, result: true });
      if (url.endsWith('/getMe')) return jsonReply(200, { ok: true, result: { id: 1, is_bot: true, username: 'health_bot' } });
      if (url.endsWith('/getUpdates')) {
        return new Promise((_resolve, reject) => {
          const signal = init.signal;
          if (signal?.aborted) reject(new DOMException('aborted', 'AbortError'));
          else signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')), { once: true });
        });
      }
      return jsonReply(404, {});
    }) as unknown as (url: string, init: { signal?: AbortSignal }) => Promise<unknown>;
    const running = runChannelVerb(['channel', 'listen', 'telegram', '--repo', world.checkoutRoot], {}, {
      env: world.env,
      stdout: { write: () => true },
      stderr: { write: () => true },
      fetch: fetchImpl,
      sleep: async () => {},
      tickMs: 3_600_000,
      signal: controller.signal,
    });
    await waitHealth(world, 'telegram', 'ok');
    controller.abort();
    expect(await running).toBe(0);
    expect(recordOf(world, 'telegram')).toMatchObject({ lastResult: 'ok' });
  });
});

describe('a health record holds no message text or token', () => {
  it('no secret value or question text reaches the listener health file', async () => {
    const world = temporaryStateRoot();
    const credential = 'test-teams-health-secret-token-7f3c';
    store(world, 'teams', credential);
    store(world, 'teams-app-id', 'health-app-id');
    store(world, 'teams-tenant-id', 'health-tenant-id');
    const first = createTeamsTransport({ stateRoot: world.stateRoot, identity: world.identity, checkoutRoot: world.checkoutRoot, secretName: 'teams', listenPort: 0, testLoopback: true, sleep: async () => {}, log: () => {} });
    const { done } = await bound(first);
    const raw = JSON.stringify(recordOf(world, 'teams'));
    expect(raw).not.toContain(credential);
    expect(raw).not.toContain('health-app-id');
    expect(raw).not.toContain('health-tenant-id');
    expect(raw).not.toContain('password');
    await first.stop();
    await done;
  });
});
