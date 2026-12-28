// ───────────────────────────────────────────────────────────────────
// MODULE: Channel Contract Tests
// ───────────────────────────────────────────────────────────────────
//
// Bots channel: the adapter contract, the config entry, the reply table and
// token redaction.

import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { userInfo } from 'node:os';
import { dirname, join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import {
  acquireListenLease,
  CAPABILITY_KEYS,
  CAPABILITY_MATRIX,
  CHANNEL_DESCRIPTORS,
  CHANNEL_NAMES,
  channelConfigFile,
  channelVerbCheck,
  narrowTier,
  CONFIGURED_CHANNELS,
  NETWORK_CHANNEL_NAMES,
  checkDeclared,
  createChatPacer,
  listenLeaseFile,
  readChannelConfig,
  readListenerHealth,
  redactToken,
  REPLIES,
  TIER_VERBS,
  verbRefusedReply,
} from '../lib/channel.js';
import { NETWORK_CHAT_CHANNELS } from '../lib/conversation.js';
import { CHAT_CHANNELS, DELIVERY_CHANNELS } from '../lib/delivery.js';
import { fakeTransport, runBots, temporaryStateRoot } from './channel-support.js';
import { cleanupTemp, HAS_SKILLED, REAL_CHECKOUT } from './support.js';

import type { ChannelInbound, ChannelOutboundIntent } from '../lib/channel.js';

afterEach(cleanupTemp);

/** The item every reply and intent in this file names. */
const ITEM = '20261125T210504Z-3f9d2b11';

/** The refusal every undeclared operation answers with, whatever the transport. */
const UNSUPPORTED = {
  ok: false,
  error: {
    kind: 'unsupported',
    message: expect.any(String),
    unsupported: true,
    retryable: false,
    sentBeforeError: false,
  },
};

/** A text intent, the one operation every transport declares. */
function textIntent(): ChannelOutboundIntent {
  return { kind: 'text', idempotencyKey: 'k-text', conversationId: '81234567', text: 'hi', itemId: null, choices: null };
}

/** A buttons intent, the operation a transport without buttons must refuse. */
function buttonsIntent(): ChannelOutboundIntent {
  return {
    kind: 'buttons',
    idempotencyKey: 'k-buttons',
    conversationId: '81234567',
    text: 'hi',
    itemId: ITEM,
    choices: ['YES', 'NO'],
  };
}

describe('bots channel', () => {
  it('refuses an undeclared operation', async () => {
    const fake = fakeTransport({ name: 'telegram', capabilities: { buttons: false, receiveText: false, groupKnown: false, edit: false, file: false } });

    const declared = fake.declaredCapabilities();
    for (const key of CAPABILITY_KEYS) expect(declared[key]).toBe(key === 'sendText');

    for (const kind of ['buttons', 'edit', 'react', 'file'] as const) {
      const intent: ChannelOutboundIntent = {
        kind,
        idempotencyKey: `k-${kind}`,
        conversationId: '81234567',
        text: 'hi',
        itemId: kind === 'buttons' ? ITEM : null,
        choices: kind === 'buttons' ? ['YES', 'NO'] : null,
      };
      await expect(fake.send(intent)).resolves.toEqual(UNSUPPORTED);
    }

    const sent = await fake.send(textIntent());
    expect(sent.ok).toBe(true);
    if (sent.ok) {
      expect(Array.isArray(sent.receipt.platformMessageIds)).toBe(true);
      expect(typeof sent.receipt.primaryPlatformMessageId).toBe('string');
    }

    for (const name of CHANNEL_NAMES) {
      expect(CAPABILITY_MATRIX[name].sendText).toBe(true);
      expect(CAPABILITY_MATRIX[name].edit).toBe(name === 'slack' || name === 'telegram' || name === 'discord' || name === 'teams' || name === 'matrix');
      expect(CAPABILITY_MATRIX[name].react).toBe(false);
      // Only the two transports that upload a file declare one; every other channel sends a file part as its link.
      expect(CAPABILITY_MATRIX[name].file).toBe(name === 'slack' || name === 'telegram');
    }

    expect(checkDeclared('signal', CAPABILITY_MATRIX.signal, buttonsIntent())).toEqual(UNSUPPORTED);
    expect(checkDeclared('signal', CAPABILITY_MATRIX.signal, textIntent())).toBeNull();
  });

  it('builds the message model', async () => {
    const fake = fakeTransport({ name: 'telegram' });
    const seen: ChannelInbound[] = [];
    await fake.start({ push: (message) => seen.push(message) });

    const typed = fake.deliver({ text: 'hello', conversation: { id: '81234567', isGroup: false }, sender: { id: '81234567' } });
    expect(Object.keys(typed).sort()).toEqual([
      'actionId',
      'channel',
      'conversation',
      'messageId',
      'raw',
      'replyToId',
      'sender',
      'text',
      'timestampUnixMs',
    ]);
    expect(Object.keys(typed.conversation).sort()).toEqual(['id', 'isGroup']);
    expect(Object.keys(typed.sender)).toEqual(['id']);
    expect(typed.actionId).toBeNull();
    expect(typed.channel).toBe('telegram');
    expect(typeof typed.timestampUnixMs).toBe('number');
    expect(seen).toEqual([typed]);

    const press = fake.deliver({ text: '', actionId: 'approval-v1:20261125T210504Z-3f9d2b11:2' });
    expect(press.actionId).toMatch(/^approval-v1:[0-9TZ-]+[0-9a-f]+:[0-9]+$/);
    expect(press.text).toBe('');

    const intent: ChannelOutboundIntent = {
      kind: 'buttons',
      idempotencyKey: 'notice-20261125T210504Z-3f9d2b11-telegram',
      conversationId: '81234567',
      text: 'Press a button to answer.',
      itemId: ITEM,
      choices: ['email', 'chat'],
    };
    expect(intent.itemId).toBe(ITEM);
    expect(intent.choices).toEqual(['email', 'chat']);

    const sent = await fake.send(intent);
    expect(sent.ok).toBe(true);
    if (sent.ok) {
      expect(Array.isArray(sent.receipt.platformMessageIds)).toBe(true);
      expect(typeof sent.receipt.primaryPlatformMessageId).toBe('string');
    }
    expect(fake.calls).toContainEqual({ op: 'send', intent });
  });

  it('writes the config entry', () => {
    const world = temporaryStateRoot();
    const me = userInfo().username;

    expect(runBots(world, ['channel', 'roster', 'add', me, '--role', 'owner']).status).toBe(0);
    expect(runBots(world, ['channel', 'link', 'telegram']).status).toBe(0);

    const file = channelConfigFile(world.stateRoot, world.identity);
    expect(readChannelConfig(world.stateRoot, world.identity)).toEqual({
      ok: true,
      value: { schemaVersion: 1, channels: { telegram: { secret: 'telegram', enabled: true } } },
    });
    const raw = readFileSync(file, 'utf8');
    expect(JSON.parse(raw)).toEqual({ schemaVersion: 1, channels: { telegram: { secret: 'telegram', enabled: true } } });
    expect(raw).not.toMatch(/token/i);
    expect(statSync(file).mode & 0o777).toBe(0o600);

    expect(runBots(world, ['channel', 'link', 'slack', '--secret', 'team-slack']).status).toBe(0);
    expect(readChannelConfig(world.stateRoot, world.identity)).toEqual({
      ok: true,
      value: {
        schemaVersion: 1,
        channels: {
          telegram: { secret: 'telegram', enabled: true },
          slack: { secret: 'team-slack', enabled: true },
        },
      },
    });

    expect(runBots(world, ['channel', 'unlink', 'telegram']).status).toBe(0);
    expect(readChannelConfig(world.stateRoot, world.identity)).toEqual({
      ok: true,
      value: {
        schemaVersion: 1,
        channels: {
          telegram: { secret: 'telegram', enabled: false },
          slack: { secret: 'team-slack', enabled: true },
        },
      },
    });

    const tooLong = runBots(world, ['channel', 'link', 'whatsapp', '--secret', 'a'.repeat(49)]);
    expect(tooLong.status).toBe(4);
    expect(tooLong.stderr).toContain('secret-name-invalid');
    const afterRefusal = readChannelConfig(world.stateRoot, world.identity);
    expect(afterRefusal.ok).toBe(true);
    if (afterRefusal.ok) expect(afterRefusal.value.channels.whatsapp).toBeUndefined();

    expect(runBots(world, ['channel', 'link', 'whatsapp', '--secret', 'a'.repeat(48)]).status).toBe(0);
  }, 120_000);

  it.skipIf(!HAS_SKILLED)('matches every reply golden (needs the specs messaging goldens)', () => {
    const golden = join(
      REAL_CHECKOUT,
      'specs',
      'system-skilled-bots',
      '003-openbot-parity-build',
      '011-messaging-channels',
      '001-channel-ux-and-message-map',
      'design',
      'golden',
    );
    const read = (name: string): string => readFileSync(join(golden, name), 'utf8').replace(/\n$/, '');
    const item = ITEM;

    expect(Object.keys(REPLIES).sort()).toEqual([
      'M07',
      'M08',
      'M09',
      'M10',
      'M11',
      'M12',
      'M13',
      'M14',
      'M15',
      'M16',
      'M17',
      'M18',
      'M19',
      'M20',
      'M24',
    ]);

    expect(REPLIES.M07({ choice: '2', itemId: item, actor: 'ada' })).toBe(read('M07-answer-recorded.txt'));
    expect(REPLIES.M08({ itemId: item })).toBe(read('M08-answer-duplicate.txt'));
    expect(REPLIES.M09({ channel: 'telegram', code: '482913' })).toBe(read('M09-link-code.txt'));
    expect(REPLIES.M10({ actor: 'ada' })).toBe(read('M10-link-confirmed.txt'));
    expect(REPLIES.M11({ channel: 'telegram' })).toBe(read('M11-channel-unlinked.txt'));
    expect(REPLIES.M12({ codesLeft: 2 })).toBe(read('M12-link-code-wrong.txt'));
    expect(REPLIES.M13({ seconds: 247 })).toBe(read('M13-channel-locked.txt'));
    expect(REPLIES.M14({ actor: 'mallory' })).toBe(read('M14-answer-not-approver.txt'));
    expect(REPLIES.M24({ actor: 'mallory' })).toBe(read('M24-run-not-approver.txt'));
    expect(REPLIES.M15({ itemId: item, instant: '2026-11-26T21:05:04Z' })).toBe(read('M15-item-expired.txt'));
    expect(REPLIES.M16()).toBe(read('M16-channel-group-approval.txt'));
    expect(REPLIES.M17()).toBe(read('M17-channel-roster-missing.txt'));
    expect(REPLIES.M18({ itemId: item, instant: '2026-11-25T21:06:30Z' })).toBe(read('M18-item-answered-differently.txt'));
    expect(REPLIES.M19({ itemId: item })).toBe(read('M19-item-busy.txt'));
    expect(REPLIES.M20({ highest: 2 })).toBe(read('M20-reply-not-a-choice.txt'));

    expect(REPLIES.M07({ choice: 'NO', itemId: item, actor: 'ada' })).toBe(
      `Answer NO recorded for item ${item} by ada. The run resumes.`,
    );
    expect(REPLIES.M13({ seconds: 0.2 })).toContain('for 1 more seconds');
  });

  it('redacts a token in a URL', () => {
    expect(redactToken('https://api.telegram.org/bot123:abc/getUpdates', '123:abc')).toBe(
      'https://api.telegram.org/bot<redacted>/getUpdates',
    );

    const error = new Error('request to https://api.telegram.org/bot123:abc/sendMessage failed, reason: 123:abc');
    const redacted = redactToken(error.message, '123:abc');
    expect(redacted).toContain('bot<redacted>/sendMessage');
    expect(redacted).not.toContain('123:abc');
    expect(redacted.split('<redacted>')).toHaveLength(3);

    expect(redactToken('no token here', '')).toBe('no token here');
    expect(redactToken('no token here', null)).toBe('no token here');
  });
});

/** Write one listen lease file for the telegram listener of a world, as a listener that took it would. */
function plantLease(world: { stateRoot: string; identity: string }, pid: number, startedAt: string, processStartToken?: string): void {
  const file = listenLeaseFile(world.stateRoot, world.identity, 'telegram');
  mkdirSync(dirname(file), { recursive: true });
  const lease = processStartToken === undefined
    ? { schemaVersion: 1, pid, nonce: 'planted0', startedAt }
    : { schemaVersion: 1, pid, nonce: 'planted0', startedAt, processStartToken };
  writeFileSync(file, `${JSON.stringify(lease)}\n`);
}

/** Take a lease in a scratch world and return the start token it records for this process. */
function capturedProcessStartToken(): string | undefined {
  const world = temporaryStateRoot();
  const taken = acquireListenLease(world.stateRoot, world.identity, 'telegram');
  if (!taken.ok) throw new Error(taken.reason);
  return taken.value.processStartToken;
}

describe('IO-13 listener health reads the listen lease', () => {
  it('reads a lease with a live pid and a start since boot as up, with that start', () => {
    const world = temporaryStateRoot();
    const startedAt = new Date().toISOString();
    plantLease(world, process.pid, startedAt);
    expect(readListenerHealth(world.stateRoot, world.identity, 'telegram')).toEqual({ state: 'up', since: startedAt, pid: process.pid });
  });

  it('reads a lease started before boot as down, and a new listener reclaims it', () => {
    const world = temporaryStateRoot();
    // This process is alive, so only the start before boot makes the lease stale.
    plantLease(world, process.pid, '2000-01-01T00:00:00.000Z');
    expect(readListenerHealth(world.stateRoot, world.identity, 'telegram')).toEqual({ state: 'down' });
    const taken = acquireListenLease(world.stateRoot, world.identity, 'telegram');
    expect(taken.ok).toBe(true);
    if (!taken.ok) throw new Error(taken.reason);
    expect(taken.value.nonce).not.toBe('planted0');
    expect(readListenerHealth(world.stateRoot, world.identity, 'telegram')).toEqual({ state: 'up', since: taken.value.startedAt, pid: process.pid });
  });

  it('reads a lease with pid 0 as down', () => {
    const world = temporaryStateRoot();
    plantLease(world, 0, new Date().toISOString());
    expect(readListenerHealth(world.stateRoot, world.identity, 'telegram')).toEqual({ state: 'down' });
  });

  it('reads a lease whose process is gone as down, and reads no lease as down', () => {
    const world = temporaryStateRoot();
    expect(readListenerHealth(world.stateRoot, world.identity, 'telegram')).toEqual({ state: 'down' });
    plantLease(world, 2147483646, new Date().toISOString());
    expect(readListenerHealth(world.stateRoot, world.identity, 'telegram')).toEqual({ state: 'down' });
  });

  it('reclaims a listener lock reused number when the process start differs', () => {
    const world = temporaryStateRoot();
    // The pid belongs to this living process, so only the start token can show the number changed hands.
    // One extra character marks the token as another start.
    const realToken = capturedProcessStartToken();
    const differingToken = realToken === undefined ? 'planted-different-start' : `${realToken}X`;
    plantLease(world, process.pid, new Date().toISOString(), differingToken);
    expect(readListenerHealth(world.stateRoot, world.identity, 'telegram')).toEqual({ state: 'down' });

    const taken = acquireListenLease(world.stateRoot, world.identity, 'telegram');
    expect(taken.ok).toBe(true);
    if (!taken.ok) throw new Error(taken.reason);
    expect(taken.value.pid).toBe(process.pid);
    expect(taken.value.nonce).not.toBe('planted0');
    expect(taken.value.processStartToken).not.toBe(differingToken);
  });

  it('keeps a listener lock with the matching process start held', () => {
    const world = temporaryStateRoot();
    const startedAt = new Date().toISOString();
    // The token comes from a lease this process took so it names this process exactly.
    plantLease(world, process.pid, startedAt, capturedProcessStartToken());
    expect(readListenerHealth(world.stateRoot, world.identity, 'telegram')).toEqual({ state: 'up', since: startedAt, pid: process.pid });
    expect(acquireListenLease(world.stateRoot, world.identity, 'telegram')).toMatchObject({ ok: false, reason: 'channel-listening' });
  });

  it('reads up a matching token lease even with a start before boot', () => {
    const world = temporaryStateRoot();
    const startedAt = '2000-01-01T00:00:00.000Z';
    // The token names this living process so the token comparison alone decides.
    // The start sits before boot so the wall clock gate would read it down.
    plantLease(world, process.pid, startedAt, capturedProcessStartToken());
    expect(readListenerHealth(world.stateRoot, world.identity, 'telegram')).toEqual({ state: 'up', since: startedAt, pid: process.pid });
    expect(acquireListenLease(world.stateRoot, world.identity, 'telegram')).toMatchObject({ ok: false, reason: 'channel-listening' });
  });

  it('keeps an older lock file with a live pid held and a dead pid free', () => {
    const held = temporaryStateRoot();
    const startedAt = new Date().toISOString();
    // A lease with no process start reads by the pid rule alone as it always has.
    plantLease(held, process.pid, startedAt);
    expect(readListenerHealth(held.stateRoot, held.identity, 'telegram')).toEqual({ state: 'up', since: startedAt, pid: process.pid });
    expect(acquireListenLease(held.stateRoot, held.identity, 'telegram')).toMatchObject({ ok: false, reason: 'channel-listening' });

    const free = temporaryStateRoot();
    plantLease(free, 2147483646, new Date().toISOString());
    expect(readListenerHealth(free.stateRoot, free.identity, 'telegram')).toEqual({ state: 'down' });
    expect(acquireListenLease(free.stateRoot, free.identity, 'telegram').ok).toBe(true);
  });
});

describe('per-chat send interval', () => {
  /** A clock that only moves when the pacer sleeps, so every wait is read exactly. */
  function heldClock(start = Date.parse('2026-12-12T10:00:00.000Z')) {
    let at = start;
    const sleeps: number[] = [];
    return {
      sleeps,
      read: () => at,
      clock: {
        now: () => new Date(at),
        sleep: async (ms: number) => {
          sleeps.push(ms);
          at += ms;
        },
      },
    };
  }

  it('declares the interval each provider documents', () => {
    expect(CHANNEL_DESCRIPTORS.telegram).toMatchObject({ minIntervalMs: 1000, groupMinIntervalMs: 3000 });
    expect(CHANNEL_DESCRIPTORS.slack).toMatchObject({ minIntervalMs: 1000, groupMinIntervalMs: 1000 });
    expect(CHANNEL_DESCRIPTORS.teams).toMatchObject({ minIntervalMs: 500, groupMinIntervalMs: 500 });
    expect(CHANNEL_DESCRIPTORS.imessage).toMatchObject({ minIntervalMs: 1000, groupMinIntervalMs: 1000 });
    expect(CHANNEL_DESCRIPTORS.sms).toMatchObject({ minIntervalMs: 1000, groupMinIntervalMs: 1000 });
    for (const name of ['terminal', 'signal', 'whatsapp', 'ntfy', 'discord', 'webpush', 'matrix'] as const) {
      expect(CHANNEL_DESCRIPTORS[name]).toMatchObject({ minIntervalMs: 0, groupMinIntervalMs: 0 });
    }
  });

  it('spaces posts to one chat by the interval and never delays another chat', async () => {
    const held = heldClock();
    const pacer = createChatPacer(CHANNEL_DESCRIPTORS.telegram, held.clock);
    const posts: { chat: string; at: number }[] = [];
    for (const chat of ['81234567', '81234567', '99887766', '81234567']) {
      await pacer.wait(chat, false);
      posts.push({ chat, at: held.read() });
    }
    const first = posts.filter((post) => post.chat === '81234567').map((post) => post.at);
    expect(first[1] - first[0]).toBe(1000);
    expect(first[2] - first[1]).toBeGreaterThanOrEqual(1000);
    // The other chat's first post went out with no wait of its own.
    expect(held.sleeps).toEqual([1000, 1000]);
  });

  it('spaces a group by its own interval and waits for nothing on a channel that declares none', async () => {
    const held = heldClock();
    const group = createChatPacer(CHANNEL_DESCRIPTORS.telegram, held.clock);
    await group.wait('-1001234567890', true);
    await group.wait('-1001234567890', true);
    expect(held.sleeps).toEqual([3000]);

    const none = heldClock();
    const signal = createChatPacer(CHANNEL_DESCRIPTORS.signal, none.clock);
    await signal.wait('+15550122', false);
    await signal.wait('+15550122', false);
    expect(none.sleeps).toEqual([]);
  });
});

describe('the channel names come from one list', () => {
  const LIB = resolve(import.meta.dirname, '..', 'lib');
  const CLI = resolve(import.meta.dirname, '..', '..', '..', '..', 'bin', 'bots.cjs');

  it('derives every runtime and CLI list from the one list', () => {
    const network = CHANNEL_NAMES.filter((name) => name !== 'terminal');
    expect(NETWORK_CHANNEL_NAMES).toEqual(network);
    expect(CONFIGURED_CHANNELS).toEqual(network);
    expect(CHAT_CHANNELS).toEqual(network);
    expect(NETWORK_CHAT_CHANNELS).toEqual(network);
    expect(DELIVERY_CHANNELS).toEqual(['desktop', ...network]);
    expect(Object.keys(CHANNEL_DESCRIPTORS)).toEqual([...CHANNEL_NAMES]);
    expect(Object.keys(CAPABILITY_MATRIX)).toEqual([...CHANNEL_NAMES]);

    const { channelLists } = createRequire(import.meta.url)(CLI) as { channelLists: () => { network: string[]; listen: string[] } };
    expect(channelLists().network).toEqual(network);
    expect(channelLists().listen).toEqual([...network, 'terminal']);
  });

  /**
   * Every channel list one source text holds: an array literal, on one line or
   * many, or a union type, that names three or more channels.
   */
  function channelLists(text: string): string[] {
    const name = "'(?:terminal|telegram|slack|signal|whatsapp)'";
    const found: string[] = [];
    for (const match of text.matchAll(/\[([^[\]]*)\]/g)) {
      const body = match[1] ?? '';
      if ((body.match(new RegExp(name, 'g')) ?? []).length >= 3) found.push(`[${body.replace(/\s+/g, ' ').trim()}]`);
    }
    for (const match of text.matchAll(new RegExp(`${name}(?:\\s*\\|\\s*${name}){2,}`, 'g'))) found.push(match[0].replace(/\s+/g, ' '));
    return found;
  }

  it('finds no second hard-coded list in the runtime or the CLI', () => {
    // The one list in the channel module is the only one allowed.
    const files = [...readdirSync(LIB).filter((file) => file.endsWith('.ts')).map((file) => join(LIB, file)), CLI];
    const lists = files.flatMap((file) => channelLists(readFileSync(file, 'utf8')).map((list) => `${file.slice(file.lastIndexOf('/') + 1)}: ${list}`));
    expect(lists).toEqual(["channel.ts: ['terminal', 'telegram', 'slack', 'signal', 'whatsapp', 'ntfy', 'discord', 'teams', 'webpush', 'imessage', 'sms', 'email', 'matrix']"]);
  });

  it('the drift check sees a list written over several lines and a union type', () => {
    expect(channelLists("const A = [\n  'telegram',\n  'slack',\n  'whatsapp',\n];")).toEqual(["['telegram', 'slack', 'whatsapp',]"]);
    expect(channelLists("type B = 'telegram' | 'slack'\n  | 'signal';")).toEqual(["'telegram' | 'slack' | 'signal'"]);
    expect(channelLists("const C = ['telegram', 'slack'];")).toEqual([]);
  });
});

describe('the channel trust tier', () => {
  it('declares a tier on every channel descriptor: the chat channels at a and b, send-only ntfy and web push at d, signed-webhook teams at b, iMessage and spoofable sms at e, email at c, matrix at a', () => {
    for (const name of CHANNEL_NAMES) {
      expect(Object.keys(TIER_VERBS), name).toContain(CHANNEL_DESCRIPTORS[name].tier);
    }
    expect(Object.fromEntries(CHANNEL_NAMES.map((name) => [name, CHANNEL_DESCRIPTORS[name].tier]))).toEqual({
      terminal: 'a',
      telegram: 'a',
      slack: 'a',
      signal: 'a',
      whatsapp: 'b',
      ntfy: 'd',
      discord: 'a',
      teams: 'b',
      webpush: 'd',
      imessage: 'e',
      sms: 'e',
      email: 'c',
      matrix: 'a',
    });
  });

  it('grants every verb to a and b, only answer to c and d, and answer after a link to e', () => {
    const verbs = ['answer', 'start', 'chat'] as const;
    const granted = (tier: keyof typeof TIER_VERBS, linked: boolean) => verbs.filter((verb) => channelVerbCheck({ tier }, verb, linked) === 'allowed');
    expect(granted('a', true)).toEqual(['answer', 'start', 'chat']);
    expect(granted('b', true)).toEqual(['answer', 'start', 'chat']);
    expect(granted('c', true)).toEqual(['answer']);
    expect(granted('d', true)).toEqual(['answer']);
    expect(granted('e', true)).toEqual(['answer']);
    expect(granted('e', false)).toEqual([]);
    expect(channelVerbCheck({ tier: 'e' }, 'answer', false)).toBe('link-required');
    expect(channelVerbCheck({ tier: 'e' }, 'start', true)).toBe('verb-refused');
  });

  it('lets a passed tier narrow a channel and never widen it', () => {
    expect(narrowTier('a', 'c')).toBe('c');
    expect(narrowTier('e', 'a')).toBe('e');
    expect(narrowTier('b', undefined)).toBe('b');
  });

  it('refuses with one line that names the verb the channel lacks', () => {
    expect(verbRefusedReply({ channel: 'email', verb: 'start' })).toBe('This email chat lacks the start verb, so no run was started.');
    expect(verbRefusedReply({ channel: 'email', verb: 'chat' })).toBe('This email chat lacks the chat verb, so the message was not taken.');
    expect(verbRefusedReply({ channel: 'sms', verb: 'answer' })).toBe('This sms chat lacks the answer verb, so the answer was not recorded.');
  });
});
