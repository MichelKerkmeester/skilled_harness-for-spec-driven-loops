// ───────────────────────────────────────────────────────────────────
// MODULE: Discord Channel Tests
// ───────────────────────────────────────────────────────────────────
//
// The Discord transport against a fake Gateway and a fake REST server on one
// loopback port, so no test reaches Discord, sends a real message or reads a
// real token. The transport uses Node's own WebSocket and fetch against the
// fake, which speaks just enough of the Gateway: hello, identify, ready,
// resume, resumed, invalid session, heartbeat and dispatch. The cases that
// need no socket drive one dispatch through the transport's receive over a
// scripted fetch and a clock the test moves.

import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { dirname } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { queueAnsweredPromptEdits, writePromptEntry } from '../lib/channel-approval.js';
import {
  clearDiscordHealth,
  createDiscordTransport,
  DISCORD_CLOSE_AUTH_FAILED,
  DISCORD_CLOSE_WAIT_MS,
  DISCORD_HEARTBEAT_MAX_MS,
  DISCORD_INTERACTION_EDIT_MS,
  DISCORD_IDENTIFY_STOP,
  DISCORD_IDENTIFY_WAIT_STEP_MS,
  DISCORD_IDENTIFY_WINDOW_MS,
  DISCORD_INTENTS,
  DISCORD_INTERACTION_TOKEN_MS,
  discordSessionFile,
  readDiscordHealth,
  readDiscordSession,
} from '../lib/channel-discord.js';
import { CHANNEL_OFFLINE } from '../lib/channel-errors.js';
import { linksFile, pairChat, rosterAdd, startLink } from '../lib/channel-link.js';
import { drainQueue, enqueueChannel, listQueueEntries, readQueueEntry, replyKey } from '../lib/channel-queue.js';
import { answeredPromptLine, listenHealthFile, promptOpenElsewhereReply, readListenerHealthRecord, readListenerState, readSeenRecord } from '../lib/channel.js';
import { listNeedsYouItems, readNeedsYouItem } from '../lib/needs-you.js';
import { runBot } from '../lib/runner.js';
import { setSecret } from '../lib/secrets.js';
import { CHANNEL_BOTS_CLI, temporaryStateRoot } from './channel-support.js';
import { botWorld, IDENTITY, waitFor, writeBot } from './runner-support.js';
import { cleanupTemp } from './support.js';

import type { IncomingMessage, Server } from 'node:http';
import type { AddressInfo, Socket } from 'node:net';
import type { DrainHooks } from '../lib/channel-queue.js';
import type { DiscordSocketLike, DiscordTransport, DiscordTransportOptions, FetchLike } from '../lib/channel-discord.js';
import type { NeedsYouItem } from '../lib/needs-you.js';
import type { TemporaryStateRoot } from './channel-support.js';
import type { BotWorld } from './runner-support.js';

// ───────────────────────────────────────────────────────────────────
// 1. FIXTURES
// ───────────────────────────────────────────────────────────────────

/** The bot token every world stores, long and distinct so a leak anywhere is found by a plain search. */
const TOKEN = 'test-discord-bot-token-0123456789abcdef';

/** The bot's own user id, which a guild message mentions. */
const BOT_ID = '1090000000000000900';

/** The application id a press carries, which the press-token edit is made under. */
const APP_ID = '1090000000000000901';

/** The direct chat with the bot, and the person in it. */
const DM_CHAT = '1090000000000000200';
const ADA = '1090000000000000300';

/** A second direct chat, linked to the same actor. */
const DM_CHAT_2 = '1090000000000000210';
const ADA_2 = '1090000000000000310';

/** A person who never linked a chat. */
const EVE = '1090000000000000301';
const EVE_CHAT = '1090000000000000201';

/** A guild and one of its channels. */
const GUILD = '1090000000000000400';
const GUILD_CHAT = '1090000000000000401';

/** The question a parked run asks, with two options, so a prompt carries buttons. */
const PARK = 'STUB:decide=Which channel?\nSTUB:option=email\nSTUB:option=chat\n';

const servers: Server[] = [];
const sockets: Socket[] = [];

afterEach(async () => {
  for (const socket of sockets.splice(0)) socket.destroy();
  await Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve) => server.close(() => resolve()))));
  cleanupTemp();
});

/** Store the bot token in a world's vault. */
function storeToken(stateRoot: string, identity: string): void {
  const stored = setSecret({ stateRoot, identity, name: 'discord', value: TOKEN, store: 'file', setBy: null });
  if (!stored.ok) throw new Error(stored.reason);
}

/** Make one direct chat an owner's linked chat, so a press reaches the answer path without a link handshake. */
function linkChat(stateRoot: string, identity: string, chatId: string, senderId: string): void {
  const added = rosterAdd(stateRoot, identity, 'ada', 'owner');
  if (!added.ok) throw new Error(added.reason);
  const started = startLink({ stateRoot, identity, channel: 'discord', actor: 'ada' });
  if (!started.ok) throw new Error(started.reason);
  const paired = pairChat({ stateRoot, identity, channel: 'discord', chatId, senderId, text: started.value.code });
  if (!paired.ok || paired.value.kind !== 'linked') throw new Error('expected a linked chat');
}

/** Write a bot, run it and hand back the item a parked run left, delivered to the direct chat. */
async function parked(world: BotWorld, id = 'ask-dc'): Promise<string> {
  writeBot(world, id, `---\nid: ${id}\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: {targets: [discord:${DM_CHAT}]}\n---\nReport on the notes folder.\n${PARK}`);
  const outcome = await runBot(world.input(id));
  if (outcome.kind !== 'awaiting-decision') throw new Error(`expected a parked run, got ${outcome.kind}`);
  return outcome.itemId;
}

/** One needs-you item, or a throw naming the read refusal. */
function itemOf(world: BotWorld, itemId: string): NeedsYouItem {
  const read = readNeedsYouItem(world.stateRoot, IDENTITY, itemId);
  if (!read.ok) throw new Error(read.reason);
  return read.value;
}

/** The drain hooks the CLI binds: the approval index entry before a prompt goes out, and the rewrites of answered prompts before each pass. */
function hooks(world: BotWorld): DrainHooks {
  return {
    beforeSend: (entry) => {
      const written = writePromptEntry({ stateRoot: world.stateRoot, identity: IDENTITY, itemId: entry.itemId as string, channel: entry.channel, conversation: entry.conversationId });
      return written.ok ? { ok: true, value: { choices: written.value.choices } } : written;
    },
    beforePass: (now) => { queueAnsweredPromptEdits({ stateRoot: world.stateRoot, identity: IDENTITY, now }); },
  };
}

/** Write a session file by hand, so a case starts from a counter or a session it names. */
function writeSession(stateRoot: string, identity: string, session: Record<string, unknown>): void {
  const file = discordSessionFile(stateRoot, identity);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify({ schemaVersion: 1, sessionId: null, sequence: null, resumeUrl: null, userId: null, identifies: [], ...session })}\n`);
}

/** Identify instants, one a second, ending one hour before now. */
function stamps(count: number, endingMsAgo = 3_600_000): string[] {
  const end = Date.now() - endingMsAgo;
  return Array.from({ length: count }, (_, index) => new Date(end - (count - index) * 1000).toISOString());
}

/** One press dispatch, as the Gateway delivers it. */
function pressFrame(press: { id: string; chatId: string; senderId: string; customId: string; messageId: string; token?: string; guild?: boolean }): string {
  const user = { id: press.senderId, username: 'ada' };
  return JSON.stringify({
    op: 0,
    t: 'INTERACTION_CREATE',
    s: 40,
    d: {
      id: press.id,
      application_id: APP_ID,
      type: 3,
      token: press.token ?? `press-token-${press.id}`,
      channel_id: press.chatId,
      ...(press.guild === true ? { guild_id: GUILD, member: { user } } : { user }),
      data: { custom_id: press.customId, component_type: 2 },
      message: { id: press.messageId, channel_id: press.chatId },
    },
  });
}

/** One created message dispatch. */
function messageFrame(message: { id: string; chatId: string; senderId: string; content: string; guild?: boolean; mentions?: string[] }): string {
  return JSON.stringify({
    op: 0,
    t: 'MESSAGE_CREATE',
    s: 41,
    d: {
      id: message.id,
      type: 0,
      channel_id: message.chatId,
      ...(message.guild === true ? { guild_id: GUILD } : {}),
      author: { id: message.senderId, username: 'someone' },
      content: message.content,
      timestamp: '2026-12-13T10:00:00.000000+00:00',
      mentions: (message.mentions ?? []).map((id) => ({ id })),
      attachments: [],
    },
  });
}

// ───────────────────────────────────────────────────────────────────
// 2. SCRIPTED FETCH
// ───────────────────────────────────────────────────────────────────

/** One REST call a scripted fetch received. */
interface RestCall {
  method: string;
  path: string;
  headers: Record<string, string>;
  body: Record<string, unknown>;
}

/** One scripted answer. */
interface RestAnswer {
  status: number;
  body?: unknown;
  headers?: Record<string, string>;
}

/**
 * A fetch that answers every Discord route the transport calls, records each
 * call and never reaches a network. `answer` may override any route.
 */
function scriptedFetch(answer?: (call: RestCall) => RestAnswer | null): { fetch: FetchLike; calls: RestCall[] } {
  const calls: RestCall[] = [];
  let posted = 0;
  const fetchImpl: FetchLike = async (url, init) => {
    const path = new URL(url).pathname.replace(/^\/api\/v10/, '');
    const call: RestCall = { method: init.method, path, headers: init.headers, body: init.body === undefined ? {} : (JSON.parse(init.body) as Record<string, unknown>) };
    calls.push(call);
    const scripted = answer?.(call) ?? null;
    let reply: RestAnswer;
    if (scripted !== null) reply = scripted;
    else if (path === '/users/@me') reply = { status: 200, body: { id: BOT_ID, username: 'skilled' } };
    else if (path.endsWith('/callback')) reply = { status: 204 };
    else if (init.method === 'POST' && /^\/channels\/\d+\/messages$/.test(path)) {
      posted += 1;
      reply = { status: 200, body: { id: `10900000000000005${String(posted).padStart(2, '0')}` } };
    } else if (init.method === 'PATCH') reply = { status: 200, body: { id: path.split('/').at(-1) } };
    else reply = { status: 404, body: { message: '404: Not Found', code: 0 } };
    const text = reply.body === undefined ? '' : JSON.stringify(reply.body);
    return { status: reply.status, headers: { get: (name: string) => reply.headers?.[name.toLowerCase()] ?? null }, text: async () => text };
  };
  return { fetch: fetchImpl, calls };
}

/** A Discord transport over a scripted fetch, a clock the test owns and no socket. */
function scriptedTransport(world: { stateRoot: string; checkoutRoot: string; env: NodeJS.ProcessEnv }, identity: string, fetch: FetchLike, extra: Partial<DiscordTransportOptions> = {}): DiscordTransport {
  return createDiscordTransport({
    stateRoot: world.stateRoot,
    identity,
    checkoutRoot: world.checkoutRoot,
    secretName: 'discord',
    env: world.env,
    resolveEnv: world.env,
    fetch,
    socket: () => {
      throw new Error('this case opens no socket');
    },
    sleep: async () => {},
    log: () => {},
    ...extra,
  });
}

/**
 * A socket with no network behind it, whose peer stays connected and answers
 * nothing unless the case says so: a close call fires no close event, as with
 * a Gateway that went silent.
 */
class SilentSocket implements DiscordSocketLike {
  readonly sent: Array<{ op: number; d: unknown }> = [];
  readonly closes: number[] = [];
  private readonly listeners = new Map<string, Array<(event: { data?: unknown; code?: number }) => void>>();

  constructor(readonly url: string) {}

  send(data: string): void {
    this.sent.push(JSON.parse(data) as { op: number; d: unknown });
  }

  close(code?: number): void {
    this.closes.push(code ?? 1000);
  }

  addEventListener(type: string, listener: (event: { data?: unknown; code?: number }) => void): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }

  /** Deliver one Gateway payload as a message event. */
  deliver(payload: unknown): void {
    this.emit('message', { data: JSON.stringify(payload) });
  }

  /** Fire one event on the socket, as a peer that answers late would. */
  emit(type: string, event: { data?: unknown; code?: number }): void {
    for (const listener of this.listeners.get(type) ?? []) listener(event);
  }
}

/** A transport whose every connect opens a silent socket the case drives. */
function silentTransport(world: { stateRoot: string; checkoutRoot: string; env: NodeJS.ProcessEnv }, identity: string, fetch: FetchLike, opened: SilentSocket[]): DiscordTransport {
  return scriptedTransport(world, identity, fetch, {
    socket: (url) => {
      const socket = new SilentSocket(url);
      opened.push(socket);
      return socket;
    },
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  });
}

/** A ready event for one silent socket, with the session a resume names. */
const READY = { op: 0, s: 1, t: 'READY', d: { session_id: 'sess-silent', resume_gateway_url: 'wss://gateway-us-east1-b.discord.gg', user: { id: BOT_ID }, application: { id: APP_ID } } };

// ───────────────────────────────────────────────────────────────────
// 3. THE FAKE GATEWAY AND REST SERVER
// ───────────────────────────────────────────────────────────────────

/** One Gateway connection the fake accepted. */
interface GatewayConnection {
  path: string;
  /** Every payload the client sent, in order. */
  ops: Array<{ op: number; d: unknown }>;
  /** The close code the client sent, or null while it sent none. */
  clientClose: number | null;
  send(value: unknown): void;
  close(code: number): void;
  drop(): void;
}

/** One REST request the fake received, with the instant it arrived. */
interface ServedCall extends RestCall {
  at: number;
}

/** What a case may script on the fake. */
interface FakeScript {
  /** Whether a resume is taken. False answers it with an invalid session. */
  resumeValid: boolean;
  /** A close code to answer an identify with, in place of the ready event. */
  identifyClose: number | null;
  /** Runs when a press acknowledgement arrives, before the fake answers it. */
  onCallback: (() => void) | null;
  /** Overrides one REST answer. */
  rest: ((call: RestCall) => RestAnswer | null) | null;
}

/** The fake Discord: one loopback port that serves the REST API under /api/v10 and the Gateway on /gateway and /resume. */
interface FakeDiscord {
  apiBase: string;
  gatewayUrl: string;
  connections: GatewayConnection[];
  calls: ServedCall[];
  script: FakeScript;
  /** The identifies the fake has seen across every connection. */
  identifies(): number;
  /** The resumes the fake has seen across every connection, each with the session and sequence it named. */
  resumes(): Array<{ token: unknown; session_id: unknown; seq: unknown }>;
  /** Send one dispatch on the newest connection, with the next sequence. */
  dispatch(t: string, d: unknown): void;
  /** The newest connection. */
  current(): GatewayConnection;
}

/** The Gateway's accept header for one client key, as RFC 6455 defines it. */
function acceptKey(key: string): string {
  return createHash('sha1').update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64');
}

/** One unmasked server frame. */
function frame(opcode: number, payload: Buffer): Buffer {
  const length = payload.length;
  const head = length < 126 ? Buffer.from([0x80 | opcode, length]) : length < 65_536 ? Buffer.from([0x80 | opcode, 126, length >> 8, length & 0xff]) : Buffer.concat([Buffer.from([0x80 | opcode, 127]), (() => { const big = Buffer.alloc(8); big.writeBigUInt64BE(BigInt(length)); return big; })()]);
  return Buffer.concat([head, payload]);
}

/** Start the fake Discord on a loopback port. */
async function fakeDiscord(): Promise<FakeDiscord> {
  const connections: GatewayConnection[] = [];
  const calls: ServedCall[] = [];
  const script: FakeScript = { resumeValid: true, identifyClose: null, onCallback: null, rest: null };
  let sequence = 0;
  let sessions = 0;
  let posted = 0;
  let port = 0;
  // Every dispatch of the current session, so a resume replays the ones after the sequence it names, as Discord does.
  let history: Array<{ t: string; s: number; d: unknown }> = [];

  const server = createServer((request, response) => {
    let raw = '';
    request.on('data', (chunk: Buffer) => { raw += chunk.toString('utf8'); });
    request.on('end', () => {
      const path = (request.url ?? '').replace(/^\/api\/v10/, '');
      const headers = Object.fromEntries(Object.entries(request.headers).map(([key, value]) => [key, String(value)]));
      const call: ServedCall = { method: request.method ?? '', path, headers, body: raw === '' ? {} : (JSON.parse(raw) as Record<string, unknown>), at: Date.now() };
      calls.push(call);
      const reply = (status: number, body?: unknown): void => {
        response.writeHead(status, { 'content-type': 'application/json' });
        response.end(body === undefined ? '' : JSON.stringify(body));
      };
      const scripted = script.rest?.(call) ?? null;
      if (scripted !== null) {
        response.writeHead(scripted.status, { 'content-type': 'application/json', ...(scripted.headers ?? {}) });
        response.end(scripted.body === undefined ? '' : JSON.stringify(scripted.body));
        return;
      }
      if (path === '/users/@me') return reply(200, { id: BOT_ID, username: 'skilled' });
      if (call.method === 'POST' && path.endsWith('/callback')) {
        script.onCallback?.();
        return reply(204);
      }
      if (call.method === 'POST' && /^\/channels\/\d+\/messages$/.test(path)) {
        posted += 1;
        return reply(200, { id: `10900000000000006${String(posted).padStart(2, '0')}` });
      }
      if (call.method === 'PATCH') return reply(200, { id: path.split('/').at(-1) });
      return reply(404, { message: '404: Not Found', code: 0 });
    });
  });

  server.on('upgrade', (request: IncomingMessage, socket: Socket) => {
    sockets.push(socket);
    const key = String(request.headers['sec-websocket-key'] ?? '');
    socket.write(['HTTP/1.1 101 Switching Protocols', 'Upgrade: websocket', 'Connection: Upgrade', `Sec-WebSocket-Accept: ${acceptKey(key)}`, '', ''].join('\r\n'));

    const connection: GatewayConnection = {
      path: (request.url ?? '').split('?')[0] as string,
      ops: [],
      clientClose: null,
      send: (value) => { if (!socket.destroyed) socket.write(frame(0x1, Buffer.from(JSON.stringify(value), 'utf8'))); },
      close: (code) => {
        if (socket.destroyed) return;
        socket.write(frame(0x8, Buffer.from([code >> 8, code & 0xff])));
        socket.end();
      },
      drop: () => { socket.destroy(); },
    };
    connections.push(connection);

    const onText = (text: string): void => {
      const payload = JSON.parse(text) as { op: number; d: unknown };
      connection.ops.push(payload);
      if (payload.op === 1) connection.send({ op: 11 });
      if (payload.op === 2) {
        if (script.identifyClose !== null) {
          connection.close(script.identifyClose);
          return;
        }
        sessions += 1;
        sequence = 1;
        history = [];
        connection.send({ op: 0, t: 'READY', s: sequence, d: { v: 10, session_id: `sess-${sessions}`, resume_gateway_url: `ws://127.0.0.1:${port}/resume`, user: { id: BOT_ID, username: 'skilled', bot: true }, application: { id: APP_ID }, guilds: [] } });
      }
      if (payload.op === 6) {
        if (!script.resumeValid) {
          connection.send({ op: 9, d: false });
          return;
        }
        // Discord replays every missed event first and sends the resumed event after them.
        const from = Number((payload.d as { seq: unknown }).seq);
        for (const missed of history.filter((event) => event.s > from)) connection.send({ op: 0, t: missed.t, s: missed.s, d: missed.d });
        sequence = Math.max(sequence, from) + 1;
        connection.send({ op: 0, t: 'RESUMED', s: sequence, d: {} });
      }
    };

    let buffer = Buffer.alloc(0);
    socket.on('data', (chunk: Buffer) => {
      buffer = Buffer.concat([buffer, chunk]);
      while (buffer.length >= 2) {
        const opcode = (buffer[0] as number) & 0x0f;
        const masked = ((buffer[1] as number) & 0x80) !== 0;
        let length = (buffer[1] as number) & 0x7f;
        let offset = 2;
        if (length === 126) {
          if (buffer.length < 4) return;
          length = buffer.readUInt16BE(2);
          offset = 4;
        } else if (length === 127) {
          if (buffer.length < 10) return;
          length = Number(buffer.readBigUInt64BE(2));
          offset = 10;
        }
        const maskLength = masked ? 4 : 0;
        if (buffer.length < offset + maskLength + length) return;
        const mask = buffer.subarray(offset, offset + maskLength);
        const payload = Buffer.from(buffer.subarray(offset + maskLength, offset + maskLength + length));
        if (masked) for (let index = 0; index < payload.length; index += 1) payload[index] = (payload[index] as number) ^ (mask[index % 4] as number);
        buffer = buffer.subarray(offset + maskLength + length);
        if (opcode === 0x1) onText(payload.toString('utf8'));
        else if (opcode === 0x8) {
          connection.clientClose = payload.length >= 2 ? payload.readUInt16BE(0) : null;
          if (!socket.destroyed) {
            socket.write(frame(0x8, payload.subarray(0, 2)));
            socket.end();
          }
        } else if (opcode === 0x9) socket.write(frame(0xa, payload));
      }
    });
    socket.on('error', () => {});

    connection.send({ op: 10, d: { heartbeat_interval: 41_250 } });
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  servers.push(server);
  port = (server.address() as AddressInfo).port;

  return {
    apiBase: `http://127.0.0.1:${port}/api/v10`,
    gatewayUrl: `ws://127.0.0.1:${port}/gateway`,
    connections,
    calls,
    script,
    identifies: () => connections.reduce((count, connection) => count + connection.ops.filter((op) => op.op === 2).length, 0),
    resumes: () => connections.flatMap((connection) => connection.ops.filter((op) => op.op === 6).map((op) => op.d as { token: unknown; session_id: unknown; seq: unknown })),
    dispatch: (t, d) => {
      sequence += 1;
      history.push({ t, s: sequence, d });
      connections.at(-1)?.send({ op: 0, t, s: sequence, d });
    },
    current: () => {
      const last = connections.at(-1);
      if (last === undefined) throw new Error('no Gateway connection yet');
      return last;
    },
  };
}

/** A Discord transport over the fake, with the real WebSocket and fetch and a short reconnect wait. */
function liveTransport(world: { stateRoot: string; checkoutRoot: string; env: NodeJS.ProcessEnv }, identity: string, fake: FakeDiscord, lines: string[] = []): DiscordTransport {
  return createDiscordTransport({
    stateRoot: world.stateRoot,
    identity,
    checkoutRoot: world.checkoutRoot,
    secretName: 'discord',
    env: world.env,
    resolveEnv: world.env,
    apiBase: fake.apiBase,
    gatewayUrl: fake.gatewayUrl,
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, Math.min(ms, 20))),
    log: (line) => { lines.push(line); },
  });
}

/** The channel verb body, loaded once from the CLI, so a listen run takes a scripted fetch. */
const { runChannelVerb } = createRequire(import.meta.url)(CHANNEL_BOTS_CLI) as {
  runChannelVerb: (
    argv: string[],
    transports: Record<string, unknown>,
    io: { env: NodeJS.ProcessEnv; stdout: { write(text: string): void }; stderr: { write(text: string): void }; fetch?: FetchLike; socket?: unknown; sleep?: (ms: number) => Promise<void>; tickMs?: number; signal?: AbortSignal },
  ) => Promise<number>;
};

/** One listen run of the real CLI verb over a scripted fetch, so a case reads the exit code and stderr. */
async function listenRun(world: TemporaryStateRoot, fetch: FetchLike): Promise<{ code: number; err: string }> {
  let err = '';
  const code = await runChannelVerb(['channel', 'listen', 'discord', '--repo', world.checkoutRoot], {}, {
    env: world.env,
    stdout: { write: () => {} },
    stderr: { write: (text: string) => { err += text; } },
    fetch,
    socket: () => {
      throw new Error('this listen run must open no socket');
    },
    sleep: async () => {},
    tickMs: 3_600_000,
  });
  return { code, err };
}

// ───────────────────────────────────────────────────────────────────
// 4. THE HANDSHAKE
// ───────────────────────────────────────────────────────────────────

describe('the fake Gateway and REST server', () => {
  it('takes the hello, one identify with the direct and guild message intents only, and the ready event', async () => {
    const world = temporaryStateRoot();
    storeToken(world.stateRoot, world.identity);
    const fake = await fakeDiscord();
    const transport = liveTransport(world, world.identity, fake);

    expect(await transport.probe()).toEqual({ ok: true, name: 'skilled' });
    expect(fake.calls[0]).toMatchObject({ method: 'GET', path: '/users/@me' });
    expect(fake.calls[0]?.headers.authorization).toBe(`Bot ${TOKEN}`);

    const running = transport.start({ push: () => {} });
    await waitFor(() => readDiscordSession(world.stateRoot, world.identity).sessionId === 'sess-1');
    const identify = fake.current().ops.find((op) => op.op === 2)?.d as { token: string; intents: number };
    expect(identify.token).toBe(TOKEN);
    expect(identify.intents).toBe(DISCORD_INTENTS);
    expect(DISCORD_INTENTS).toBe((1 << 9) | (1 << 12));
    // The message content intent is never asked for, because direct messages and mentions carry content without it.
    expect(identify.intents & (1 << 15)).toBe(0);

    const session = readDiscordSession(world.stateRoot, world.identity);
    expect(session).toMatchObject({ sessionId: 'sess-1', sequence: 1, userId: BOT_ID, resumeUrl: expect.stringContaining('/resume') });
    expect(session.identifies).toHaveLength(1);
    // The session file holds what a resume needs and never the token.
    expect(JSON.stringify(session)).not.toContain(TOKEN);

    await transport.stop();
    await running;
    // The listener's own close keeps the session resumable, so it is never 1000 or 1001.
    expect(fake.current().clientClose).toBe(4000);
  }, 60_000);
});

// ───────────────────────────────────────────────────────────────────
// 5. RESUME AND THE IDENTIFY COUNTER
// ───────────────────────────────────────────────────────────────────

describe('resume across a dropped socket and a relaunch', () => {
  it('resumes after a dropped socket and after a forced listener crash, and never identifies again', async () => {
    const world = temporaryStateRoot();
    storeToken(world.stateRoot, world.identity);
    const fake = await fakeDiscord();
    const first = liveTransport(world, world.identity, fake);
    const firstRun = first.start({ push: () => {} });
    await waitFor(() => readDiscordSession(world.stateRoot, world.identity).sessionId === 'sess-1');

    // A guild message that does not mention the bot is not an event, but its sequence is still kept.
    fake.dispatch('MESSAGE_CREATE', JSON.parse(messageFrame({ id: '1090000000000000701', chatId: GUILD_CHAT, senderId: EVE, content: 'hello all', guild: true })).d);
    await waitFor(() => readDiscordSession(world.stateRoot, world.identity).sequence === 2);

    // The socket drops with no close frame: the same listener resumes from the kept sequence.
    fake.current().drop();
    await waitFor(() => fake.resumes().length === 1);
    expect(fake.resumes()[0]).toEqual({ token: TOKEN, session_id: 'sess-1', seq: 2 });
    expect(fake.current().path).toBe('/resume/');
    await waitFor(() => readDiscordSession(world.stateRoot, world.identity).sequence === 3);

    // A forced crash: the listener stops and a new one starts from nothing but the files, as a relaunched job does.
    await first.stop();
    await firstRun;
    const second = liveTransport(world, world.identity, fake);
    const secondRun = second.start({ push: () => {} });
    await waitFor(() => fake.resumes().length === 2);
    expect(fake.resumes()[1]).toEqual({ token: TOKEN, session_id: 'sess-1', seq: 3 });
    await second.stop();
    await secondRun;

    expect(fake.identifies()).toBe(1);
    expect(readDiscordSession(world.stateRoot, world.identity).identifies).toHaveLength(1);
  }, 60_000);

  it('identifies once, and counts it, after the Gateway refuses a resume', async () => {
    const world = temporaryStateRoot();
    storeToken(world.stateRoot, world.identity);
    const fake = await fakeDiscord();
    fake.script.resumeValid = false;
    writeSession(world.stateRoot, world.identity, { sessionId: 'sess-stale', sequence: 7, resumeUrl: fake.gatewayUrl.replace('/gateway', '/resume'), identifies: stamps(1) });

    const transport = liveTransport(world, world.identity, fake);
    const running = transport.start({ push: () => {} });
    await waitFor(() => readDiscordSession(world.stateRoot, world.identity).sessionId === 'sess-1');
    await transport.stop();
    await running;

    expect(fake.resumes()).toEqual([{ token: TOKEN, session_id: 'sess-stale', seq: 7 }]);
    expect(fake.identifies()).toBe(1);
    expect(readDiscordSession(world.stateRoot, world.identity).identifies).toHaveLength(2);
  }, 60_000);
});

describe('the resume address', () => {
  it('drops a resume address that is not a Discord Gateway host, so the token never goes there, and identifies instead', async () => {
    const world = temporaryStateRoot();
    storeToken(world.stateRoot, world.identity);
    const fake = await fakeDiscord();
    writeSession(world.stateRoot, world.identity, { sessionId: 'sess-planted', sequence: 3, resumeUrl: 'wss://gateway.example.net/resume', identifies: stamps(1) });
    const opened: string[] = [];
    const transport = createDiscordTransport({
      stateRoot: world.stateRoot,
      identity: world.identity,
      checkoutRoot: world.checkoutRoot,
      secretName: 'discord',
      env: world.env,
      apiBase: fake.apiBase,
      gatewayUrl: fake.gatewayUrl,
      socket: (url) => {
        opened.push(url);
        return new (globalThis as unknown as { WebSocket: new (address: string) => ReturnType<NonNullable<DiscordTransportOptions['socket']>> }).WebSocket(url);
      },
      sleep: async () => {},
      log: () => {},
    });

    const running = transport.start({ push: () => {} });
    await waitFor(() => readDiscordSession(world.stateRoot, world.identity).sessionId === 'sess-1');
    await transport.stop();
    await running;

    expect(opened.every((url) => url.startsWith(fake.gatewayUrl))).toBe(true);
    expect(fake.resumes()).toEqual([]);
    expect(fake.identifies()).toBe(1);
  }, 60_000);
});

describe('a silent Gateway', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('gives up on a socket whose heartbeat goes unanswered once the close wait passes, and resumes on a new one', async () => {
    vi.useFakeTimers();
    const world = temporaryStateRoot();
    storeToken(world.stateRoot, world.identity);
    const opened: SilentSocket[] = [];
    const transport = silentTransport(world, world.identity, scriptedFetch().fetch, opened);
    const running = transport.start({ push: () => {} });
    await vi.advanceTimersByTimeAsync(0);
    expect(opened).toHaveLength(1);
    const first = opened[0] as SilentSocket;
    first.deliver({ op: 10, d: { heartbeat_interval: 1000 } });
    first.deliver(READY);

    // The first beat goes out inside one interval, and the next interval finds it unacknowledged.
    await vi.advanceTimersByTimeAsync(2000);
    expect(first.sent.filter((payload) => payload.op === 1).length).toBeGreaterThan(0);
    expect(first.closes).toEqual([4000]);
    expect(opened).toHaveLength(1);

    // The peer never answers the close, and the loop connects again all the same.
    await vi.advanceTimersByTimeAsync(DISCORD_CLOSE_WAIT_MS + 60_000);
    expect(opened).toHaveLength(2);
    const second = opened[1] as SilentSocket;
    expect(second.url).toContain('gateway-us-east1-b.discord.gg');
    second.deliver({ op: 10, d: { heartbeat_interval: 60_000 } });
    expect(second.sent.find((payload) => payload.op === 6)?.d).toMatchObject({ session_id: 'sess-silent', seq: 1 });

    // The abandoned socket answers late: a dispatch, then its close and an error. None of it reaches the loop.
    first.deliver({ op: 0, s: 9, t: 'READY', d: { session_id: 'sess-stale', resume_gateway_url: 'wss://gateway-stale.discord.gg', user: { id: BOT_ID } } });
    first.emit('close', { code: 4000 });
    first.emit('error', {});
    await vi.advanceTimersByTimeAsync(10_000);
    expect(readDiscordSession(world.stateRoot, world.identity)).toMatchObject({ sessionId: 'sess-silent', sequence: 1, resumeUrl: 'wss://gateway-us-east1-b.discord.gg' });
    expect(opened).toHaveLength(2);
    expect(second.closes).toEqual([]);
    expect(transport.status().running).toBe(true);

    await transport.stop();
    await vi.advanceTimersByTimeAsync(DISCORD_CLOSE_WAIT_MS);
    await running;
  });

  it('does not beat without a pause when the server asks for a wait no timer can hold', async () => {
    vi.useFakeTimers();
    const world = temporaryStateRoot();
    storeToken(world.stateRoot, world.identity);
    const opened: SilentSocket[] = [];
    const transport = silentTransport(world, world.identity, scriptedFetch().fetch, opened);
    const running = transport.start({ push: () => {} });
    await vi.advanceTimersByTimeAsync(0);
    const timers = vi.spyOn(globalThis, 'setTimeout');
    vi.spyOn(Math, 'random').mockReturnValue(1);
    (opened[0] as SilentSocket).deliver({ op: 10, d: { heartbeat_interval: 2 ** 40 } });
    expect(timers.mock.calls.map((call) => call[1])).toContain(DISCORD_HEARTBEAT_MAX_MS);
    vi.restoreAllMocks();

    await transport.stop();
    await vi.advanceTimersByTimeAsync(DISCORD_CLOSE_WAIT_MS);
    await running;
  });

  it('acknowledges a press the moment it arrives, while an earlier press still waits on its own acknowledgement', async () => {
    const world = temporaryStateRoot();
    storeToken(world.stateRoot, world.identity);
    const opened: SilentSocket[] = [];
    const callbacks: Array<{ path: string; at: number }> = [];
    const wire = scriptedFetch();
    const slow: FetchLike = async (url, init) => {
      if (url.endsWith('/callback')) {
        callbacks.push({ path: new URL(url).pathname, at: Date.now() });
        if (callbacks.length === 1) await new Promise((resolve) => setTimeout(resolve, 1500));
      }
      return wire.fetch(url, init);
    };
    const transport = silentTransport(world, world.identity, slow, opened);
    const running = transport.start({ push: () => {} });
    await waitFor(() => opened.length === 1);
    const socket = opened[0] as SilentSocket;
    socket.deliver({ op: 10, d: { heartbeat_interval: 60_000 } });
    socket.deliver(READY);

    const press = (id: string, s: number) => ({ ...JSON.parse(pressFrame({ id, chatId: DM_CHAT, senderId: ADA, customId: 'approval-v1:item:1', messageId: '1090000000000000590' })), s });
    socket.deliver(press('1090000000000000811', 2));
    socket.deliver(press('1090000000000000812', 3));
    await waitFor(() => callbacks.length === 2);

    // The second press did not wait out the first one's slow acknowledgement.
    expect((callbacks[1]?.at ?? Infinity) - (callbacks[0]?.at ?? 0)).toBeLessThan(500);
    await waitFor(() => readDiscordSession(world.stateRoot, world.identity).sequence === 3);
    // Each press is acknowledged once, not again when the queue reaches it.
    expect(callbacks).toHaveLength(2);

    await transport.stop();
    await running;
  }, 60_000);
});

describe('an event that fails is replayed', () => {
  it('holds the sequence before a failed event through a resume whose replay fails it again, and moves on once the replay takes it', async () => {
    const world = temporaryStateRoot();
    storeToken(world.stateRoot, world.identity);
    linkChat(world.stateRoot, world.identity, DM_CHAT, ADA);
    const fake = await fakeDiscord();
    const lines: string[] = [];
    const transport = liveTransport(world, world.identity, fake, lines);
    const running = transport.start({ push: () => {} });
    await waitFor(() => readDiscordSession(world.stateRoot, world.identity).sessionId === 'sess-1');
    const failures = (): number => lines.filter((line) => line.includes('kept for a replay')).length;
    const hello = (JSON.parse(messageFrame({ id: '1090000000000000721', chatId: DM_CHAT, senderId: ADA, content: 'hello' })) as { d: unknown }).d;

    // A damaged links file fails the event, so the kept sequence stays before it.
    const links = readFileSync(linksFile(world.stateRoot, world.identity), 'utf8');
    writeFileSync(linksFile(world.stateRoot, world.identity), '{ torn');
    fake.dispatch('MESSAGE_CREATE', hello);
    await waitFor(() => failures() === 1);
    expect(readDiscordSession(world.stateRoot, world.identity).sequence).toBe(1);

    // The resume replays the event ahead of the resumed event, and it fails again there.
    fake.current().send({ op: 7, d: null });
    await waitFor(() => failures() === 2);
    writeFileSync(linksFile(world.stateRoot, world.identity), links);
    // The reconnect request follows the resumed event on the socket, so the resumed event is taken before the next connect.
    fake.current().send({ op: 7, d: null });
    await waitFor(() => fake.resumes().length === 2);

    // The second resume still starts before the failed event, and its replay takes it.
    expect(fake.resumes().map((resume) => resume.seq)).toEqual([1, 1]);
    await waitFor(() => readSeenRecord(world.stateRoot, world.identity, 'discord', 'message:1090000000000000721') !== null);
    await waitFor(() => readDiscordSession(world.stateRoot, world.identity).sequence === 4);

    await transport.stop();
    await running;
  }, 60_000);
});

describe('the identify cap', () => {
  it('at the stop line stays alive, marks itself degraded until the window clears, then identifies again', async () => {
    const world = temporaryStateRoot();
    storeToken(world.stateRoot, world.identity);
    const fake = await fakeDiscord();
    writeSession(world.stateRoot, world.identity, { identifies: stamps(DISCORD_IDENTIFY_STOP) });
    // Only the clock is faked, so the fake Gateway's sockets keep real timers while the wait spans a day of clock time.
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      const startedAt = Date.now();
      const waits: number[] = [];
      let identifiesDuringWait = -1;
      let recordDuringWait: ReturnType<typeof readListenerHealthRecord> = null;
      let flagDuringWait: ReturnType<typeof readDiscordHealth> = null;
      const transport = createDiscordTransport({
        stateRoot: world.stateRoot,
        identity: world.identity,
        checkoutRoot: world.checkoutRoot,
        secretName: 'discord',
        env: world.env,
        resolveEnv: world.env,
        apiBase: fake.apiBase,
        gatewayUrl: fake.gatewayUrl,
        sleep: async (ms) => {
          if (waits.length === 0) {
            identifiesDuringWait = fake.identifies();
            recordDuringWait = readListenerHealthRecord(world.stateRoot, world.identity, 'discord');
            flagDuringWait = readDiscordHealth(world.stateRoot, world.identity);
          }
          waits.push(ms);
          vi.setSystemTime(Date.now() + ms);
          await new Promise((resolve) => setImmediate(resolve));
        },
        log: () => {},
      });
      const running = transport.start({ push: () => {} });
      // waitFor reads the faked clock for its deadline, which the wait moves a day ahead, so this case counts real ticks instead.
      for (let tick = 0; tick < 3000 && readDiscordSession(world.stateRoot, world.identity).sessionId !== 'sess-1'; tick += 1) {
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
      await transport.stop();
      await running;

      const flag = flagDuringWait as ReturnType<typeof readDiscordHealth>;
      expect(flag).toMatchObject({ state: 'identify-cap', identifies: DISCORD_IDENTIFY_STOP, stopAt: DISCORD_IDENTIFY_STOP });
      const clearsAt = flag?.state === 'identify-cap' ? flag.clearsAt : '';
      expect(identifiesDuringWait).toBe(0);
      expect(recordDuringWait).toMatchObject({ lastResult: 'failed', resumesAt: clearsAt });
      expect(waits.every((ms) => ms > 0 && ms <= DISCORD_IDENTIFY_WAIT_STEP_MS)).toBe(true);
      expect(startedAt + waits.reduce((sum, ms) => sum + ms, 0)).toBeGreaterThanOrEqual(Date.parse(clearsAt));
      expect(fake.identifies()).toBe(1);
      expect(transport.halted()).toBeNull();
      // The ready event clears the flag and the next success writes over the waiting record.
      expect(readDiscordHealth(world.stateRoot, world.identity)).toBeNull();
      expect(readListenerHealthRecord(world.stateRoot, world.identity, 'discord')).toMatchObject({ lastResult: 'ok' });
      expect(readListenerHealthRecord(world.stateRoot, world.identity, 'discord')?.resumesAt).toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
  }, 60_000);

  it('identifies one below the stop line and counts it, and an identify older than 24 hours no longer counts', async () => {
    const world = temporaryStateRoot();
    storeToken(world.stateRoot, world.identity);
    const fake = await fakeDiscord();
    const aged = stamps(50, DISCORD_IDENTIFY_WINDOW_MS + 3_600_000);
    writeSession(world.stateRoot, world.identity, { identifies: [...aged, ...stamps(DISCORD_IDENTIFY_STOP - 1)] });

    const transport = liveTransport(world, world.identity, fake);
    const running = transport.start({ push: () => {} });
    await waitFor(() => readDiscordSession(world.stateRoot, world.identity).sessionId === 'sess-1');
    await transport.stop();
    await running;

    expect(fake.identifies()).toBe(1);
    expect(transport.halted()).toBeNull();
    // The aged identifies left the window and the new one is on file, so the next start that must identify refuses.
    expect(readDiscordSession(world.stateRoot, world.identity).identifies).toHaveLength(DISCORD_IDENTIFY_STOP);
  }, 60_000);

  it('the listen verb at the stop line keeps running and waiting, opens no socket, and ends cleanly when stopped', async () => {
    const world = temporaryStateRoot();
    storeToken(world.stateRoot, world.identity);
    writeSession(world.stateRoot, world.identity, { identifies: stamps(DISCORD_IDENTIFY_STOP + 5) });
    const wire = scriptedFetch();
    const stopper = new AbortController();
    let err = '';

    const code = await runChannelVerb(['channel', 'listen', 'discord', '--repo', world.checkoutRoot], {}, {
      env: world.env,
      stdout: { write: () => {} },
      stderr: { write: (text: string) => { err += text; } },
      fetch: wire.fetch,
      socket: () => {
        throw new Error('this listen run must open no socket');
      },
      // The first wait step is where the operator stops it; the listener was still alive to hear the stop.
      sleep: async () => { stopper.abort(); },
      tickMs: 3_600_000,
      signal: stopper.signal,
    });

    expect(code).toBe(0);
    expect(err).toContain(`bots: discord identify-cap: ${DISCORD_IDENTIFY_STOP + 5} identifies in 24 hours`);
    expect(err).toContain('the listener waits and identifies again after');
    expect(err).not.toContain('stopped:');
    expect(err).not.toContain(TOKEN);
    expect(wire.calls.map((call) => call.path)).toEqual(['/users/@me']);
    expect(readListenerHealthRecord(world.stateRoot, world.identity, 'discord')?.resumesAt).toEqual(expect.any(String));
  }, 60_000);
});

// ───────────────────────────────────────────────────────────────────
// 6. A REJECTED TOKEN
// ───────────────────────────────────────────────────────────────────

describe('a Gateway closed for good', () => {
  it('flags a fatal close so a relaunch opens no socket and spends no identify, until a setup probe clears the flag', async () => {
    const world = temporaryStateRoot();
    storeToken(world.stateRoot, world.identity);
    const fake = await fakeDiscord();
    fake.script.identifyClose = 4014;
    // An earlier run's rejected token, since replaced, must not outlive this halt in status.
    mkdirSync(dirname(listenHealthFile(world.stateRoot, world.identity, 'discord')), { recursive: true });
    writeFileSync(listenHealthFile(world.stateRoot, world.identity, 'discord'), JSON.stringify({ schemaVersion: 1, pid: 1, lastResult: 'credential-rejected', lastAt: '2019-06-01T00:00:00.000Z', consecutiveFailures: 0 }));

    const first = liveTransport(world, world.identity, fake);
    await first.start({ push: () => {} });
    expect(first.halted()).toContain('gateway-closed');
    expect(readDiscordHealth(world.stateRoot, world.identity)).toMatchObject({ state: 'gateway-closed', code: 4014 });
    expect(fake.identifies()).toBe(1);
    expect(readListenerHealthRecord(world.stateRoot, world.identity, 'discord')).toMatchObject({ lastResult: 'halted', reason: 'gateway-closed 4014' });
    expect(readListenerState(world.stateRoot, world.identity, 'discord')).toMatchObject({ state: 'halted', reason: 'gateway-closed 4014' });

    // The kept-alive job relaunches the listener, which stops before any connect.
    const relaunched = liveTransport(world, world.identity, fake);
    await relaunched.start({ push: () => {} });
    expect(relaunched.halted()).toContain('bots setup channel discord');
    expect(fake.connections).toHaveLength(1);
    expect(fake.identifies()).toBe(1);

    // Once the flag is cleared, the next start connects and identifies again.
    clearDiscordHealth(world.stateRoot, world.identity);
    fake.script.identifyClose = null;
    const fixed = liveTransport(world, world.identity, fake);
    const running = fixed.start({ push: () => {} });
    await waitFor(() => readDiscordSession(world.stateRoot, world.identity).sessionId !== null);
    expect(fake.identifies()).toBe(2);
    await fixed.stop();
    await running;
  }, 60_000);
});

describe('a 401 is fatal', () => {
  it('stops the listener for good when the Gateway closes with 4004', async () => {
    const world = temporaryStateRoot();
    storeToken(world.stateRoot, world.identity);
    const fake = await fakeDiscord();
    fake.script.identifyClose = DISCORD_CLOSE_AUTH_FAILED;

    const transport = liveTransport(world, world.identity, fake);
    await transport.start({ push: () => {} });

    // One connect and no retry, so a revoked token never drives a loop of refused connects.
    expect(fake.connections).toHaveLength(1);
    expect(transport.rejection()).toMatchObject({ itemId: expect.stringMatching(/^listen-discord-\d+$/) });
    expect(transport.status().running).toBe(false);
    const notices = listNeedsYouItems(world.stateRoot, world.identity).items.filter((listing) => listing.item.botId.includes('discord'));
    expect(notices).toHaveLength(1);
    // The health file beside the lease records the rejection, so status reads credential-rejected once the listener exits.
    expect(readListenerHealthRecord(world.stateRoot, world.identity, 'discord')).toMatchObject({ lastResult: 'credential-rejected' });
  }, 60_000);

  it('stops a running listener when REST answers 401 to a send, and the send is not retried', async () => {
    const world = temporaryStateRoot();
    storeToken(world.stateRoot, world.identity);
    const fake = await fakeDiscord();
    const transport = liveTransport(world, world.identity, fake);
    const running = transport.start({ push: () => {} });
    await waitFor(() => readDiscordSession(world.stateRoot, world.identity).sessionId === 'sess-1');

    fake.script.rest = (call) => (call.method === 'POST' && call.path.startsWith('/channels/') ? { status: 401, body: { message: '401: Unauthorized', code: 0 } } : null);
    const result = await transport.send({ kind: 'text', idempotencyKey: 'send-401', conversationId: DM_CHAT, text: 'hello', itemId: null, choices: null });
    await running;

    expect(result).toMatchObject({ ok: false, error: { kind: 'rejected', retryable: false, sentBeforeError: false } });
    expect(JSON.stringify(result)).not.toContain(TOKEN);
    expect(transport.rejection()).not.toBeNull();
    expect(fake.connections).toHaveLength(1);
    expect(fake.current().clientClose).toBe(4000);
    // The session went live first, then the rejection ended it, and the health file says so.
    expect(readListenerHealthRecord(world.stateRoot, world.identity, 'discord')).toMatchObject({ lastResult: 'credential-rejected' });
  }, 60_000);

  it('the listen verb exits 0 and names the secret when the probe draws a 401, before any socket', async () => {
    const world = temporaryStateRoot();
    storeToken(world.stateRoot, world.identity);
    const wire = scriptedFetch((call) => (call.path === '/users/@me' ? { status: 401, body: { message: '401: Unauthorized', code: 0 } } : null));

    const run = await listenRun(world, wire.fetch);

    expect(run.code).toBe(0);
    expect(run.err).toMatch(/bots: discord rejected the credential: set a new one with bots secret set discord; needs-you item listen-discord-\d+/);
    expect(run.err).not.toContain(TOKEN);
  }, 60_000);
});

// ───────────────────────────────────────────────────────────────────
// 7. PRESSES, EDITS AND SENDS
// ───────────────────────────────────────────────────────────────────

describe('a press is acknowledged first', () => {
  it('ack: answers a press with a deferred update before the item lock and within 3 seconds, then rewrites the prompt through the press token', async () => {
    const world = botWorld();
    storeToken(world.stateRoot, IDENTITY);
    linkChat(world.stateRoot, IDENTITY, DM_CHAT, ADA);
    const itemId = await parked(world);
    const fake = await fakeDiscord();
    const transport = liveTransport(world, IDENTITY, fake);

    // The prompt goes out with one button per choice, each carrying the action id the answer path parses.
    await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { discord: transport }, hooks: hooks(world) });
    const prompt = fake.calls.find((call) => call.method === 'POST' && call.path === `/channels/${DM_CHAT}/messages`);
    expect(prompt?.body.components).toEqual([
      { type: 1, components: [
        { type: 2, style: 2, label: '1  email', custom_id: `approval-v1:${itemId}:1` },
        { type: 2, style: 2, label: '2  chat', custom_id: `approval-v1:${itemId}:2` },
      ] },
    ]);
    expect(prompt?.body.allowed_mentions).toEqual({ parse: [] });
    const promptId = listQueueEntries(world.stateRoot, IDENTITY).find((entry) => entry.itemId === itemId)?.platformMessageIds.at(-1) as string;

    const running = transport.start({ push: () => {} });
    await waitFor(() => readDiscordSession(world.stateRoot, IDENTITY).sessionId === 'sess-1');

    // At the acknowledgement nothing has been written for the press: no answer, no seen record.
    const atAck: { answer: unknown; seen: unknown } = { answer: 'unset', seen: 'unset' };
    fake.script.onCallback = () => {
      atAck.answer = itemOf(world, itemId).answer;
      atAck.seen = readSeenRecord(world.stateRoot, IDENTITY, 'discord', 'interaction:1090000000000000801');
    };
    const dispatchedAt = Date.now();
    fake.dispatch('INTERACTION_CREATE', JSON.parse(pressFrame({ id: '1090000000000000801', chatId: DM_CHAT, senderId: ADA, customId: `approval-v1:${itemId}:1`, messageId: promptId, token: 'press-token-ack' })).d);
    await waitFor(() => itemOf(world, itemId).answer !== null);

    const ack = fake.calls.find((call) => call.path.endsWith('/callback'));
    expect(ack?.path).toBe('/interactions/1090000000000000801/press-token-ack/callback');
    expect(ack?.body).toEqual({ type: 6 });
    expect((ack?.at ?? Number.POSITIVE_INFINITY) - dispatchedAt).toBeLessThan(3000);
    expect(atAck).toEqual({ answer: null, seen: null });
    expect(itemOf(world, itemId).answer).toMatchObject({ text: 'email', by: 'ada', surface: 'channel:discord' });

    // The rewrite goes through the press's own token while it is fresh, and removes the buttons.
    await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { discord: transport }, hooks: hooks(world) });
    const edit = fake.calls.find((call) => call.method === 'PATCH');
    expect(edit?.path).toBe(`/webhooks/${APP_ID}/press-token-ack/messages/@original`);
    expect(edit?.headers.authorization).toBeUndefined();
    expect(edit?.body.components).toEqual([]);
    expect(String(edit?.body.content).endsWith(answeredPromptLine({ answer: 'email', actor: 'ada', surface: 'channel:discord' }))).toBe(true);

    await transport.stop();
    await running;
  }, 120_000);

  it('late edit: a prompt answered more than 15 minutes after its press is rewritten by the bot-message edit', async () => {
    const world = botWorld();
    storeToken(world.stateRoot, IDENTITY);
    linkChat(world.stateRoot, IDENTITY, DM_CHAT, ADA);
    const itemId = await parked(world);
    let clock = new Date();
    const wire = scriptedFetch();
    const transport = scriptedTransport(world, IDENTITY, wire.fetch, { now: () => clock });
    await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { discord: transport }, hooks: hooks(world), now: clock });
    const promptId = listQueueEntries(world.stateRoot, IDENTITY).find((entry) => entry.itemId === itemId)?.platformMessageIds.at(-1) as string;

    await transport.receive(pressFrame({ id: '1090000000000000802', chatId: DM_CHAT, senderId: ADA, customId: `approval-v1:${itemId}:2`, messageId: promptId }));
    expect(itemOf(world, itemId).answer).toMatchObject({ text: 'chat', by: 'ada' });

    clock = new Date(clock.getTime() + DISCORD_INTERACTION_TOKEN_MS + 60_000);
    await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { discord: transport }, hooks: hooks(world), now: clock });

    const edits = wire.calls.filter((call) => call.method === 'PATCH');
    expect(edits.map((call) => call.path)).toEqual([`/channels/${DM_CHAT}/messages/${promptId}`]);
    expect(edits[0]?.headers.authorization).toBe(`Bot ${TOKEN}`);
    expect(edits[0]?.body.components).toEqual([]);
  }, 120_000);

  it('edit boundary: 14 and a half minutes after its press, while the press token still lives, the rewrite already uses the bot-message edit', async () => {
    const world = botWorld();
    storeToken(world.stateRoot, IDENTITY);
    linkChat(world.stateRoot, IDENTITY, DM_CHAT, ADA);
    const itemId = await parked(world);
    let clock = new Date();
    const wire = scriptedFetch();
    const transport = scriptedTransport(world, IDENTITY, wire.fetch, { now: () => clock });
    await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { discord: transport }, hooks: hooks(world), now: clock });
    const promptId = listQueueEntries(world.stateRoot, IDENTITY).find((entry) => entry.itemId === itemId)?.platformMessageIds.at(-1) as string;

    await transport.receive(pressFrame({ id: '1090000000000000807', chatId: DM_CHAT, senderId: ADA, customId: `approval-v1:${itemId}:2`, messageId: promptId }));
    expect(itemOf(world, itemId).answer).toMatchObject({ text: 'chat', by: 'ada' });

    clock = new Date(clock.getTime() + DISCORD_INTERACTION_EDIT_MS + 30_000);
    expect(clock.getTime() - Date.now()).toBeLessThan(DISCORD_INTERACTION_TOKEN_MS);
    await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { discord: transport }, hooks: hooks(world), now: clock });

    const edits = wire.calls.filter((call) => call.method === 'PATCH');
    expect(edits.map((call) => call.path)).toEqual([`/channels/${DM_CHAT}/messages/${promptId}`]);
  }, 120_000);

  it('a press with an unknown custom id is acknowledged and answers nothing, and one for a prompt another chat holds gets the open-elsewhere reply', async () => {
    const world = botWorld();
    storeToken(world.stateRoot, IDENTITY);
    linkChat(world.stateRoot, IDENTITY, DM_CHAT, ADA);
    linkChat(world.stateRoot, IDENTITY, DM_CHAT_2, ADA_2);
    const itemId = await parked(world);
    const wire = scriptedFetch();
    const transport = scriptedTransport(world, IDENTITY, wire.fetch);
    await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { discord: transport }, hooks: hooks(world) });

    // A custom id that is no action id is validated away before it reaches the answer path.
    await transport.receive(pressFrame({ id: '1090000000000000803', chatId: DM_CHAT, senderId: ADA, customId: 'not-an-action', messageId: '1090000000000000599' }));
    expect(wire.calls.filter((call) => call.path.endsWith('/callback'))).toHaveLength(1);
    expect(itemOf(world, itemId).answer).toBeNull();
    expect(listQueueEntries(world.stateRoot, IDENTITY).some((entry) => entry.idempotencyKey === replyKey('discord', DM_CHAT, 'interaction:1090000000000000803'))).toBe(false);

    // A press from a second linked chat names a prompt the first chat holds, so it is told where the prompt is open.
    await transport.receive(pressFrame({ id: '1090000000000000804', chatId: DM_CHAT_2, senderId: ADA_2, customId: `approval-v1:${itemId}:1`, messageId: '1090000000000000598' }));
    const reply = listQueueEntries(world.stateRoot, IDENTITY).find((entry) => entry.idempotencyKey === replyKey('discord', DM_CHAT_2, 'interaction:1090000000000000804'));
    expect(reply?.text).toBe(promptOpenElsewhereReply({ channel: 'discord', sameChannel: true }));
    expect(itemOf(world, itemId).answer).toBeNull();

    // A replay of a press already taken is dropped before a second acknowledgement.
    await transport.receive(pressFrame({ id: '1090000000000000804', chatId: DM_CHAT_2, senderId: ADA_2, customId: `approval-v1:${itemId}:1`, messageId: '1090000000000000598' }));
    expect(wire.calls.filter((call) => call.path.endsWith('/callback'))).toHaveLength(2);
  }, 120_000);

  it('a press from a Discord user who is not linked is acknowledged and refused by the roster check', async () => {
    const world = botWorld();
    storeToken(world.stateRoot, IDENTITY);
    linkChat(world.stateRoot, IDENTITY, DM_CHAT, ADA);
    const itemId = await parked(world);
    const wire = scriptedFetch();
    const transport = scriptedTransport(world, IDENTITY, wire.fetch);
    await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { discord: transport }, hooks: hooks(world) });

    await transport.receive(pressFrame({ id: '1090000000000000805', chatId: EVE_CHAT, senderId: EVE, customId: `approval-v1:${itemId}:1`, messageId: '1090000000000000597' }));
    // The same press in the linked chat but from another sender is refused the same way.
    await transport.receive(pressFrame({ id: '1090000000000000806', chatId: DM_CHAT, senderId: EVE, customId: `approval-v1:${itemId}:1`, messageId: '1090000000000000597' }));

    expect(wire.calls.filter((call) => call.path.endsWith('/callback'))).toHaveLength(2);
    expect(itemOf(world, itemId).answer).toBeNull();
    const replies = listQueueEntries(world.stateRoot, IDENTITY).filter((entry) => entry.idempotencyKey.startsWith('reply-'));
    expect(replies).toEqual([]);
    expect(readSeenRecord(world.stateRoot, IDENTITY, 'discord', 'interaction:1090000000000000805')).not.toBeNull();
  }, 120_000);

  it('takes a guild message only when it mentions the bot', async () => {
    const world = temporaryStateRoot();
    storeToken(world.stateRoot, world.identity);
    const wire = scriptedFetch();
    const transport = scriptedTransport(world, world.identity, wire.fetch);
    await transport.receive(JSON.stringify({ op: 0, t: 'READY', s: 1, d: { session_id: 'sess-x', resume_gateway_url: 'wss://resume.example', user: { id: BOT_ID } } }));

    await transport.receive(messageFrame({ id: '1090000000000000711', chatId: GUILD_CHAT, senderId: EVE, content: 'hello all', guild: true }));
    expect(readSeenRecord(world.stateRoot, world.identity, 'discord', 'message:1090000000000000711')).toBeNull();

    await transport.receive(messageFrame({ id: '1090000000000000712', chatId: GUILD_CHAT, senderId: EVE, content: `<@${BOT_ID}> hello`, guild: true, mentions: [BOT_ID] }));
    expect(readSeenRecord(world.stateRoot, world.identity, 'discord', 'message:1090000000000000712')).not.toBeNull();
  }, 60_000);
});

describe('sends', () => {
  it('cuts a long text at 2,000 code points and paces each call by the route the headers closed', async () => {
    const world = temporaryStateRoot();
    storeToken(world.stateRoot, world.identity);
    const slept: number[] = [];
    let clock = new Date('2026-12-13T10:00:00.000Z');
    // The first post leaves the route with no calls, open again 1.5 seconds later.
    let posts = 0;
    const wire = scriptedFetch((call) => {
      if (call.method !== 'POST') return null;
      posts += 1;
      return posts === 1 ? { status: 200, body: { id: '1090000000000000550' }, headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset-after': '1.5' } } : null;
    });
    const transport = scriptedTransport(world, world.identity, wire.fetch, {
      now: () => clock,
      sleep: async (ms) => {
        slept.push(ms);
        clock = new Date(clock.getTime() + ms);
      },
    });

    const result = await transport.send({ kind: 'text', idempotencyKey: 'send-long', conversationId: DM_CHAT, text: `${'a'.repeat(2000)}${'é'.repeat(10)}`, itemId: null, choices: null });

    expect(result.ok).toBe(true);
    expect(wire.calls.map((call) => [...String(call.body.content)].length)).toEqual([2000, 10]);
    expect(slept).toEqual([1500]);
  });

  it('holds every call once the refused requests reach the guard, and a 429 carries the wait the provider named', async () => {
    const world = temporaryStateRoot();
    storeToken(world.stateRoot, world.identity);
    const wire = scriptedFetch((call) => (call.method === 'POST' ? { status: 429, body: { message: 'You are being rate limited.', retry_after: 2.5, global: false } } : null));
    const transport = scriptedTransport(world, world.identity, wire.fetch, { invalidRequestLimit: 3 });
    const intent = { kind: 'text' as const, idempotencyKey: 'send-guard', conversationId: DM_CHAT, text: 'hello', itemId: null, choices: null };

    const first = await transport.send(intent);
    expect(first).toMatchObject({ ok: false, error: { kind: 'rate-limited', retryable: true, retryAfterMs: 2500 } });
    await transport.send(intent);
    await transport.send(intent);
    const held = await transport.send(intent);

    expect(held).toMatchObject({ ok: false, error: { kind: 'invalid-request-guard', retryable: true, sentBeforeError: false } });
    expect(wire.calls).toHaveLength(3);
  });

  it('offline: a send whose REST call is refused before it connects stays queued with its attempt count', async () => {
    const world = botWorld();
    storeToken(world.stateRoot, IDENTITY);
    const closed = createServer();
    await new Promise<void>((resolve) => closed.listen(0, '127.0.0.1', () => resolve()));
    const port = (closed.address() as AddressInfo).port;
    await new Promise<void>((resolve) => closed.close(() => resolve()));

    const queued = enqueueChannel({ stateRoot: world.stateRoot, identity: IDENTITY, key: 'discord-offline-1', channel: 'discord', conversationId: DM_CHAT, text: 'Skilled bot ask: completed' });
    if (!queued.ok) throw new Error(queued.reason);
    const transport = createDiscordTransport({ stateRoot: world.stateRoot, identity: IDENTITY, checkoutRoot: world.checkoutRoot, secretName: 'discord', env: world.env, apiBase: `http://127.0.0.1:${port}/api/v10`, log: () => {} });

    const report = await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { discord: transport } });

    expect(report.refusal?.reason).toBe(CHANNEL_OFFLINE);
    expect(report.refusal?.detail).not.toContain(TOKEN);
    expect(readQueueEntry(world.stateRoot, IDENTITY, 'discord-offline-1')).toMatchObject({ ok: true, value: { state: 'queued', attempts: 0 } });
  }, 60_000);

  it('cursor: a 429 on part 2 of 3 keeps part 1 on record, and the next drain posts parts 2 and 3 only', async () => {
    const world = temporaryStateRoot();
    storeToken(world.stateRoot, world.identity);
    let posts = 0;
    const wire = scriptedFetch((call) => {
      if (call.method !== 'POST') return null;
      posts += 1;
      return posts === 2 ? { status: 429, body: { message: 'You are being rate limited.', retry_after: 1, global: false } } : null;
    });
    const key = 'discord-parts-1';
    const queued = enqueueChannel({ stateRoot: world.stateRoot, identity: world.identity, key, channel: 'discord', conversationId: DM_CHAT, text: `${'a'.repeat(2000)}${'b'.repeat(2000)}${'c'.repeat(10)}` });
    if (!queued.ok) throw new Error(queued.reason);

    const now = new Date();
    await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { discord: scriptedTransport(world, world.identity, wire.fetch) }, now });
    const held = readQueueEntry(world.stateRoot, world.identity, key);
    if (!held.ok) throw new Error(held.reason);
    expect(held.value.state).toBe('queued');
    expect(held.value.parts.map((part) => part.state)).toEqual(['delivered', 'queued', 'queued']);

    await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { discord: scriptedTransport(world, world.identity, wire.fetch) }, now: new Date(now.getTime() + 10 * 60_000) });
    const done = readQueueEntry(world.stateRoot, world.identity, key);
    if (!done.ok) throw new Error(done.reason);
    expect(done.value.state).toBe('delivered');
    expect(done.value.platformMessageIds).toHaveLength(3);
    // Part 2 was refused once and then posted with part 3, and part 1 was never posted again.
    expect(wire.calls.filter((call) => call.method === 'POST').map((call) => String(call.body.content)[0])).toEqual(['a', 'b', 'b', 'c']);
  });

  it('cursor: a resumed buttons prompt posts only the stored parts from the one given, with the buttons on the last part, and reports each', async () => {
    const world = temporaryStateRoot();
    storeToken(world.stateRoot, world.identity);
    const wire = scriptedFetch();
    const landed: Array<[number, string]> = [];
    const planned: string[][] = [];
    const cursor = {
      parts: ['part one', 'part two', 'part three'],
      fromPart: 1,
      plan: (parts: readonly string[]) => planned.push([...parts]),
      landed: (part: number, id: string) => landed.push([part, id]),
    };
    const result = await scriptedTransport(world, world.identity, wire.fetch).send({ kind: 'buttons', idempotencyKey: 'send-resumed', conversationId: DM_CHAT, text: 'ignored once the parts are fixed', itemId: 'item-1', choices: ['email', 'chat'] }, cursor);

    expect(result.ok).toBe(true);
    expect(wire.calls.map((call) => [call.body.content, call.body.components === undefined])).toEqual([['part two', true], ['part three', false]]);
    expect(planned).toEqual([]);
    expect(landed.map(([part]) => part)).toEqual([1, 2]);
    if (result.ok) expect(result.receipt.platformMessageIds).toEqual(landed.map(([, id]) => id));
  });

  it('names only an invalid form body a refusal of the form, so only that one may send the fallback', async () => {
    const world = temporaryStateRoot();
    storeToken(world.stateRoot, world.identity);
    const answers: Array<[string, RestAnswer, boolean]> = [
      ['form body', { status: 400, body: { message: 'Invalid Form Body', code: 50035 } }, true],
      ['missing access', { status: 403, body: { message: 'Missing Access', code: 50001 } }, false],
      ['other 400', { status: 400, body: { message: 'Cannot send an empty message', code: 50006 } }, false],
      ['server', { status: 502 }, false],
    ];
    for (const [name, answer, formRefused] of answers) {
      const wire = scriptedFetch((call) => (call.method === 'POST' && call.path.startsWith('/channels/') ? answer : null));
      const result = await scriptedTransport(world, world.identity, wire.fetch).send({ kind: 'text', idempotencyKey: `send-form-${name}`, conversationId: DM_CHAT, text: 'hello', itemId: null, choices: null });
      expect(result.ok, name).toBe(false);
      if (!result.ok) expect(result.error.formRefused === true, name).toBe(formRefused);
    }
  });

  it('refuses a chat id that is not a snowflake before any secret or call', async () => {
    const world = temporaryStateRoot();
    const wire = scriptedFetch();
    const transport = scriptedTransport(world, world.identity, wire.fetch);
    const result = await transport.send({ kind: 'text', idempotencyKey: 'send-bad', conversationId: '../../users/@me', text: 'hello', itemId: null, choices: null });
    expect(result).toMatchObject({ ok: false, error: { kind: 'discord-target-invalid', retryable: false, sentBeforeError: false } });
    expect(wire.calls).toEqual([]);
  });
});
