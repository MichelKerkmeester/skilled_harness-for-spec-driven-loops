// ───────────────────────────────────────────────────────────────────
// MODULE: Listener Credential Tests
// ───────────────────────────────────────────────────────────────────
//
// A Telegram or Slack listener whose token the provider rejects stops with one
// needs-you notice instead of retrying forever, and a transient fault waits a
// doubling delay up to the shared cap, logged once when the row opens and once
// when it closes. Every provider call is a scripted fake, so no test reaches
// the network and no real token is used.

import { readFileSync } from 'node:fs';

import { afterEach, describe, expect, it } from 'vitest';

import { answerItem } from '../lib/answer.js';
import { readListenerHealthRecord } from '../lib/channel.js';
import { createSignalTransport } from '../lib/channel-signal.js';
import { createSlackTransport } from '../lib/channel-slack.js';
import { createTelegramTransport, TELEGRAM_POLL_RETRY_MS } from '../lib/channel-telegram.js';
import { createListenerBackoff, LISTENER_BACKOFF_MAX_MS } from '../lib/listener-backoff.js';
import { listenerNoticeBotId, listNeedsYouItems } from '../lib/needs-you.js';
import { setSecret } from '../lib/secrets.js';
import { statusReport } from '../lib/status.js';
import { needsYouFile } from '../lib/state-root.js';
import { temporaryStateRoot } from './channel-support.js';
import { cleanupTemp } from './support.js';

import type { FetchLike, SocketFactory } from '../lib/channel-slack.js';
import type { NeedsYouItem } from '../lib/needs-you.js';
import type { TemporaryStateRoot } from './channel-support.js';

afterEach(cleanupTemp);

// ───────────────────────────────────────────────────────────────────
// 1. FIXTURES
// ───────────────────────────────────────────────────────────────────

const TELEGRAM_TOKEN = 'test-telegram-token-revoked-1';
const SLACK_APP_TOKEN = 'xapp-test-slack-app-token-revoked-1';
const SLACK_BOT_TOKEN = 'xoxb-test-slack-bot-token-revoked-1';

/** One scripted provider answer. */
interface Reply {
  status?: number;
  body: unknown;
}

/**
 * A fetch that answers each provider method from its own script, the last
 * answer repeating once the script runs out, and counts every call.
 */
function scriptedFetch(
  routes: Record<string, Reply[]>,
  onCall?: (method: string, count: number) => void,
): { fetch: FetchLike; calls: string[] } {
  const calls: string[] = [];
  const fetch: FetchLike = async (url) => {
    const method = url.slice(url.lastIndexOf('/') + 1);
    calls.push(method);
    onCall?.(method, calls.filter((name) => name === method).length);
    const script = routes[method];
    if (script === undefined) throw new Error(`no route for ${method}`);
    const reply = script.length > 1 ? (script.shift() as Reply) : script[0];
    const raw = JSON.stringify(reply.body);
    return { status: reply.status ?? 200, headers: { get: () => null }, text: async () => raw };
  };
  return { fetch, calls };
}

/**
 * Record one wait and yield to the event loop instead of sleeping, so a loop
 * that never ends fails on the test timeout rather than spinning on
 * microtasks forever.
 */
function waitTurn(sleeps: number[], ms: number): Promise<void> {
  sleeps.push(ms);
  return new Promise<void>((resolve) => { setImmediate(resolve); });
}

/** Store one token in a world's file vault. */
function storeSecret(world: TemporaryStateRoot, name: string, value: string): void {
  const stored = setSecret({ stateRoot: world.stateRoot, identity: world.identity, name, value, store: 'file', setBy: null });
  if (!stored.ok) throw new Error(stored.reason);
}

/** The credential notices a world's inbox holds for one channel's listener, open or not. */
function notices(world: TemporaryStateRoot, channel: 'telegram' | 'slack'): NeedsYouItem[] {
  return listNeedsYouItems(world.stateRoot, world.identity).items
    .map((listing) => listing.item)
    .filter((item) => item.botId === listenerNoticeBotId(channel));
}

/** A Telegram listener over a scripted wire, with the waits and the log lines recorded. */
function telegramOver(world: TemporaryStateRoot, wire: { fetch: FetchLike }, sleeps: number[], logs: string[]) {
  return createTelegramTransport({
    stateRoot: world.stateRoot,
    identity: world.identity,
    checkoutRoot: world.checkoutRoot,
    secretName: 'telegram',
    env: world.env,
    resolveEnv: world.env,
    fetch: wire.fetch,
    sleep: (ms) => waitTurn(sleeps, ms),
    log: (line) => { logs.push(line); },
  });
}

/** A Slack listener over a scripted wire and a socket factory no test reaches, with the waits and the log lines recorded. */
function slackOver(world: TemporaryStateRoot, wire: { fetch: FetchLike }, sleeps: number[], logs: string[]) {
  const socket: SocketFactory = () => { throw new Error('a rejected token must open no socket'); };
  return createSlackTransport({
    stateRoot: world.stateRoot,
    identity: world.identity,
    checkoutRoot: world.checkoutRoot,
    secretName: 'slack',
    env: world.env,
    resolveEnv: world.env,
    fetch: wire.fetch,
    socket,
    sleep: (ms) => waitTurn(sleeps, ms),
    log: (line) => { logs.push(line); },
  });
}

const TELEGRAM_UNAUTHORIZED: Reply = { status: 401, body: { ok: false, error_code: 401, description: 'Unauthorized' } };
const TELEGRAM_SERVER_ERROR: Reply = { status: 502, body: { ok: false, error_code: 502, description: 'Bad Gateway' } };
const TELEGRAM_EMPTY: Reply = { body: { ok: true, result: [] } };
const SLACK_REVOKED: Reply = { body: { ok: false, error: 'token_revoked' } };
const SLACK_INTERNAL: Reply = { status: 500, body: { ok: false, error: 'internal_error' } };

// ───────────────────────────────────────────────────────────────────
// 2. TELEGRAM
// ───────────────────────────────────────────────────────────────────

describe('listener credentials telegram', () => {
  it('ends the loop on a getUpdates 401 with one notice and no second poll', async () => {
    const world = temporaryStateRoot();
    storeSecret(world, 'telegram', TELEGRAM_TOKEN);
    const wire = scriptedFetch({ getUpdates: [TELEGRAM_UNAUTHORIZED] });
    const sleeps: number[] = [];
    const logs: string[] = [];
    const transport = telegramOver(world, wire, sleeps, logs);
    // The status index exists before the rejection, so the notice shows only if its write moved the identity's stamp.
    expect(statusReport({ stateRoot: world.stateRoot, env: world.env }).ok).toBe(true);

    await transport.start({ push: () => {} });

    expect(wire.calls).toEqual(['getUpdates']);
    expect(sleeps).toEqual([]);
    expect(transport.status().running).toBe(false);

    const raised = notices(world, 'telegram');
    expect(raised).toHaveLength(1);
    const notice = raised[0];
    expect(notice.kind).toBe('failure-notice');
    expect(notice.answer).toBeNull();
    expect(notice.question).toContain('telegram listener stopped');
    expect(notice.question).toContain('bots secret set telegram');
    expect(notice.evidence[0]).toContain('getUpdates rejected with HTTP 401');
    expect(transport.rejection()).toEqual({ itemId: notice.id, detail: notice.evidence[0] });

    const status = statusReport({ stateRoot: world.stateRoot, env: world.env });
    if (!status.ok) throw new Error(status.reason);
    expect(status.value.rows.filter((row) => row.kind === 'needs-you').map((row) => row.kind === 'needs-you' && row.itemId)).toEqual([notice.id]);

    // The token never reaches the notice, its log or the stored file.
    expect(readFileSync(needsYouFile(world.stateRoot, world.identity, notice.id), 'utf8')).not.toContain(TELEGRAM_TOKEN);
    expect(logs.join('\n')).not.toContain(TELEGRAM_TOKEN);
  });
});

// ───────────────────────────────────────────────────────────────────
// 3. SLACK
// ───────────────────────────────────────────────────────────────────

describe('listener credentials slack', () => {
  it('ends the loop on a rejected apps.connections.open code with one notice', async () => {
    const world = temporaryStateRoot();
    storeSecret(world, 'slack', SLACK_APP_TOKEN);
    storeSecret(world, 'slack-bot', SLACK_BOT_TOKEN);
    const wire = scriptedFetch({ 'apps.connections.open': [SLACK_REVOKED] });
    const sleeps: number[] = [];
    const logs: string[] = [];
    const transport = slackOver(world, wire, sleeps, logs);

    await transport.start({ push: () => {} });

    expect(wire.calls).toEqual(['apps.connections.open']);
    expect(sleeps).toEqual([]);
    expect(transport.status().running).toBe(false);

    const raised = notices(world, 'slack');
    expect(raised).toHaveLength(1);
    expect(raised[0].question).toContain('check secrets slack (xapp-) and slack-bot (xoxb-)');
    expect(raised[0].evidence[0]).toContain('token_revoked');
    expect(transport.rejection()?.itemId).toBe(raised[0].id);
    expect(readFileSync(needsYouFile(world.stateRoot, world.identity, raised[0].id), 'utf8')).not.toContain(SLACK_APP_TOKEN);
  });
});

// ───────────────────────────────────────────────────────────────────
// 4. RESTART
// ───────────────────────────────────────────────────────────────────

describe('listener credentials restart', () => {
  it('raises no second notice while the first is open, and a fresh one once it is dismissed', async () => {
    const world = temporaryStateRoot();
    storeSecret(world, 'telegram', TELEGRAM_TOKEN);

    const first = telegramOver(world, scriptedFetch({ getUpdates: [TELEGRAM_UNAUTHORIZED] }), [], []);
    await first.start({ push: () => {} });
    const firstId = first.rejection()?.itemId;
    expect(typeof firstId).toBe('string');

    // A kept-alive job restarted with the same token reuses the open notice.
    const second = telegramOver(world, scriptedFetch({ getUpdates: [TELEGRAM_UNAUTHORIZED] }), [], []);
    await second.start({ push: () => {} });
    expect(second.rejection()?.itemId).toBe(firstId);
    expect(notices(world, 'telegram')).toHaveLength(1);

    // A dismissed notice is closed, so the next rejection is told again.
    const dismissed = answerItem({ checkoutRoot: world.checkoutRoot, env: world.env, itemId: firstId as string, text: 'dismiss', surface: 'terminal' });
    expect(dismissed.ok).toBe(true);
    const third = telegramOver(world, scriptedFetch({ getUpdates: [TELEGRAM_UNAUTHORIZED] }), [], []);
    await third.start({ push: () => {} });
    expect(third.rejection()?.itemId).not.toBe(firstId);
    expect(notices(world, 'telegram')).toHaveLength(2);
  });
});

// ───────────────────────────────────────────────────────────────────
// 5. BACKOFF
// ───────────────────────────────────────────────────────────────────

describe('listener credentials backoff', () => {
  it('doubles from the base delay to the cap and reports the row it closes', () => {
    const backoff = createListenerBackoff(5_000);
    const steps = Array.from({ length: 10 }, () => backoff.fail());
    expect(steps.map((step) => step.waitMs)).toEqual([5_000, 10_000, 20_000, 40_000, 60_000, 60_000, 60_000, 60_000, 60_000, 60_000]);
    expect(steps.map((step) => step.first)).toEqual([true, false, false, false, false, false, false, false, false, false]);
    expect(LISTENER_BACKOFF_MAX_MS).toBe(60_000);

    expect(backoff.succeed()).toBe(10);
    // A success with no fault before it closes no row, and the next fault starts over at the base.
    expect(backoff.succeed()).toBe(0);
    expect(backoff.fail()).toEqual({ waitMs: 5_000, first: true });
  });

  it('logs a ten-failure telegram outage in two lines', async () => {
    const world = temporaryStateRoot();
    storeSecret(world, 'telegram', TELEGRAM_TOKEN);
    const sleeps: number[] = [];
    const logs: string[] = [];
    let transport: ReturnType<typeof createTelegramTransport> | null = null;
    // Ten failed polls, one that recovers, then the stop lands on the poll after it.
    const wire = scriptedFetch(
      { getUpdates: [...Array.from({ length: 10 }, () => TELEGRAM_SERVER_ERROR), TELEGRAM_EMPTY] },
      (method, count) => { if (method === 'getUpdates' && count === 12) void transport?.stop(); },
    );
    transport = telegramOver(world, wire, sleeps, logs);

    await transport.start({ push: () => {} });

    expect(sleeps).toEqual([5_000, 10_000, 20_000, 40_000, 60_000, 60_000, 60_000, 60_000, 60_000, 60_000]);
    expect(sleeps[0]).toBe(TELEGRAM_POLL_RETRY_MS);
    expect(logs).toHaveLength(2);
    expect(logs[0]).toContain('bots: telegram getUpdates failed: HTTP 502');
    expect(logs[1]).toBe('bots: telegram recovered after 10 failed polls');
    expect(notices(world, 'telegram')).toEqual([]);
  });

  it('backs a slack connect off before a rejection ends it', async () => {
    const world = temporaryStateRoot();
    storeSecret(world, 'slack', SLACK_APP_TOKEN);
    storeSecret(world, 'slack-bot', SLACK_BOT_TOKEN);
    const wire = scriptedFetch({ 'apps.connections.open': [SLACK_INTERNAL, SLACK_INTERNAL, SLACK_INTERNAL, SLACK_REVOKED] });
    const sleeps: number[] = [];
    const logs: string[] = [];
    const transport = slackOver(world, wire, sleeps, logs);

    await transport.start({ push: () => {} });

    expect(sleeps).toEqual([2_000, 4_000, 8_000]);
    expect(logs).toEqual(['bots: slack connect failed: apps.connections.open failed: HTTP 500 internal_error']);
    expect(wire.calls).toHaveLength(4);
    expect(notices(world, 'slack')).toHaveLength(1);
  });

  it('logs a separate signal outage again once a stream has connected in between', async () => {
    const world = temporaryStateRoot();
    storeSecret(world, 'signal', '+15550100');
    const sleeps: number[] = [];
    const logs: string[] = [];
    let calls = 0;
    let transport: ReturnType<typeof createSignalTransport> | null = null;
    // Down, then a stream that connects and drops mid-read, then down again, then the stop.
    const fetch = (async () => {
      calls += 1;
      if (calls === 2) {
        const body = new ReadableStream<Uint8Array>({ pull(controller) { controller.error(new Error('stream reset')); } });
        return new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } });
      }
      if (calls === 4) void transport?.stop();
      throw new Error('connect ECONNREFUSED');
    }) as unknown as typeof globalThis.fetch;
    transport = createSignalTransport({
      stateRoot: world.stateRoot,
      identity: world.identity,
      checkoutRoot: world.checkoutRoot,
      secretName: 'signal',
      env: world.env,
      resolveEnv: world.env,
      daemonUrl: 'http://127.0.0.1:1',
      fetch,
      sleep: (ms) => waitTurn(sleeps, ms),
      log: (line) => { logs.push(line); },
    });

    await transport.start({ push: () => {} });

    // The connect closed the first row, so the drop opens a second one at the base wait and is logged.
    expect(sleeps).toEqual([2_000, 2_000, 4_000]);
    expect(logs).toHaveLength(3);
    expect(logs[0]).toContain('ECONNREFUSED');
    expect(logs[1]).toBe('bots: signal recovered after 1 failed connects');
    expect(logs[2]).toContain('stream reset');
  });
});

// ───────────────────────────────────────────────────────────────────
// 6. HEALTH
// ───────────────────────────────────────────────────────────────────

describe('listener credentials health', () => {
  it('writes the failure streak of a telegram outage beside the lease and clears it on the poll that recovers', async () => {
    const world = temporaryStateRoot();
    storeSecret(world, 'telegram', TELEGRAM_TOKEN);
    const streaks: Array<number | null> = [];
    let transport: ReturnType<typeof createTelegramTransport> | null = null;
    // Each poll reads the record the poll before it wrote, so the streak is seen as it grows.
    const wire = scriptedFetch(
      { getUpdates: [TELEGRAM_SERVER_ERROR, TELEGRAM_SERVER_ERROR, TELEGRAM_SERVER_ERROR, TELEGRAM_EMPTY] },
      (method, count) => {
        if (method !== 'getUpdates') return;
        streaks.push(readListenerHealthRecord(world.stateRoot, world.identity, 'telegram')?.consecutiveFailures ?? null);
        if (count === 5) void transport?.stop();
      },
    );
    transport = telegramOver(world, wire, [], []);

    await transport.start({ push: () => {} });

    expect(streaks).toEqual([null, 1, 2, 3, 0]);
    expect(readListenerHealthRecord(world.stateRoot, world.identity, 'telegram')).toMatchObject({ pid: process.pid, lastResult: 'ok', consecutiveFailures: 0 });
  });

  it('records a rejected credential as the last result, with no token in the file', async () => {
    const world = temporaryStateRoot();
    storeSecret(world, 'slack', SLACK_APP_TOKEN);
    storeSecret(world, 'slack-bot', SLACK_BOT_TOKEN);
    const transport = slackOver(world, scriptedFetch({ 'apps.connections.open': [SLACK_INTERNAL, SLACK_REVOKED] }), [], []);

    await transport.start({ push: () => {} });

    const record = readListenerHealthRecord(world.stateRoot, world.identity, 'slack');
    expect(record).toMatchObject({ lastResult: 'credential-rejected', consecutiveFailures: 1 });
    expect(JSON.stringify(record)).not.toContain('xapp-');
  });
});

describe('listener credentials health of a socket', () => {
  it('counts a slack socket that closes before its first frame as a failed connect, and one that hears a frame as healthy', async () => {
    const world = temporaryStateRoot();
    storeSecret(world, 'slack', SLACK_APP_TOKEN);
    storeSecret(world, 'slack-bot', SLACK_BOT_TOKEN);
    const opened = { body: { ok: true, url: 'wss://example.invalid/socket' } };
    const streaks: Array<number | null> = [];
    let transport: ReturnType<typeof createSlackTransport> | null = null;
    let sockets = 0;
    // Three sockets drop before any frame, the fourth hears one, then the stop lands on the fifth connect.
    const socket: SocketFactory = () => {
      sockets += 1;
      const n = sockets;
      const listeners = new Map<string, Array<(event: { data?: unknown }) => void>>();
      setImmediate(() => {
        if (n === 4) for (const fn of listeners.get('message') ?? []) fn({ data: JSON.stringify({ type: 'hello' }) });
        for (const fn of listeners.get('close') ?? []) fn({});
      });
      return {
        send: () => {},
        close: () => {},
        addEventListener: (type, fn) => { listeners.set(type, [...(listeners.get(type) ?? []), fn]); },
      };
    };
    const wire = scriptedFetch({ 'apps.connections.open': [opened] }, (method, count) => {
      if (method !== 'apps.connections.open') return;
      streaks.push(readListenerHealthRecord(world.stateRoot, world.identity, 'slack')?.consecutiveFailures ?? null);
      if (count === 5) void transport?.stop();
    });
    transport = createSlackTransport({
      stateRoot: world.stateRoot,
      identity: world.identity,
      checkoutRoot: world.checkoutRoot,
      secretName: 'slack',
      env: world.env,
      resolveEnv: world.env,
      fetch: wire.fetch,
      socket,
      sleep: (ms) => waitTurn([], ms),
      log: () => {},
    });

    await transport.start({ push: () => {} });

    expect(streaks).toEqual([null, 1, 2, 3, 0]);
  });
});
