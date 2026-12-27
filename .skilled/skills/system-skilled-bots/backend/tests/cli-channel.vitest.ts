// ───────────────────────────────────────────────────────────────────
// MODULE: CLI Channel Verb Tests
// ───────────────────────────────────────────────────────────────────
//
// bots channel link, unlink and roster: the pairing code, the link record and
// the operators.json roster.

import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { userInfo } from 'node:os';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { answeredPromptLine, listenHealthFile, listenLeaseFile, readChannelConfig, recordLastInbound, writeChannelConfig } from '../lib/channel.js';
import { countNotApprover, readApprovalIndex, writeEscalation, writePromptEntry } from '../lib/channel-approval.js';
import { pairChat, readLinks, resolveLink, rosterAdd, startLink } from '../lib/channel-link.js';
import { slackNoMetadataFile } from '../lib/channel-slack.js';
import { drainQueue, enqueueChannel, listQueueEntries, noticeKey, queueEntryFile, readQueueEntry, sendKey } from '../lib/channel-queue.js';
import { attachmentsFolder } from '../lib/channel-format.js';
import { listNeedsYouItems, needsYouExpiry, writeNeedsYouItem } from '../lib/needs-you.js';
import { setSecret } from '../lib/secrets.js';
import { newRunId } from '../lib/runner.js';
import { channelFolder, identityStatePaths, operatorsFile, writeStateFile } from '../lib/state-root.js';
import { approveChannelBot, CHANNEL_BOTS_CLI, fakeTransport, runBots, temporaryStateRoot } from './channel-support.js';
import { cleanupTemp } from './support.js';

import type { NeedsYouItem } from '../lib/needs-you.js';
import type { TemporaryStateRoot } from './channel-support.js';

/**
 * The channel verb body, loaded once from the CLI.
 *
 * A spawned CLI cannot be handed a fake transport, so the list, send and drain
 * tests call this in process with a scripted transport table and two streams
 * that collect what the verb printed.
 */
const { runChannelVerb } = createRequire(import.meta.url)(CHANNEL_BOTS_CLI) as {
  runChannelVerb: (
    argv: string[],
    transports: Record<string, unknown>,
    io: {
      env: NodeJS.ProcessEnv;
      stdout: { write(text: string): void };
      stderr: { write(text: string): void };
    },
  ) => Promise<number>;
};

afterEach(cleanupTemp);

/** The six-digit code a link printed, wherever the pty put it. */
function linkCode(stdout: string): string {
  const match = /bots: telegram link code ([0-9]{6}), valid for 5 minutes/.exec(stdout);
  if (match === null) throw new Error(`no link code in: ${stdout}`);
  return match[1];
}

/** The operators.json path of a world's identity. */
function rosterPath(world: TemporaryStateRoot): string {
  return operatorsFile(world.stateRoot, world.identity);
}

/** The parsed operators.json of a world's identity. */
function readOperators(world: TemporaryStateRoot): unknown {
  return JSON.parse(readFileSync(rosterPath(world), 'utf8'));
}

/** Whether a folder is absent or holds no entry. */
function isEmptyFolder(path: string): boolean {
  return !existsSync(path) || readdirSync(path).length === 0;
}

describe('bots channel link', () => {
  it('links a chat that sends the code', () => {
    const world = temporaryStateRoot();
    const me = userInfo().username;

    const added = runBots(world, ['channel', 'roster', 'add', me, '--role', 'owner']);
    expect(added.status).toBe(0);

    const linked = runBots(world, ['channel', 'link', 'telegram']);
    expect(linked.status).toBe(0);
    expect(linked.stdout).toMatch(/^bots: telegram link code [0-9]{6}, valid for 5 minutes\n$/);
    const code = linkCode(linked.stdout);

    const paired = pairChat({
      stateRoot: world.stateRoot,
      identity: world.identity,
      channel: 'telegram',
      chatId: '81234567',
      senderId: '81234567',
      text: code,
    });
    if (!paired.ok) throw new Error(paired.reason);
    if (paired.value.kind !== 'linked') throw new Error(`the chat did not link: ${paired.value.kind}`);
    expect(paired.value.link.actor).toBe(me);
    expect(paired.value.link.senderId).toBe('81234567');

    const links = readLinks(world.stateRoot, world.identity);
    if (!links.ok) throw new Error(links.reason);
    const record = links.value.links['telegram:81234567'];
    expect(record).toBeDefined();
    expect(Object.keys(record ?? {}).sort()).toEqual(['actor', 'channel', 'chatId', 'linkedAt', 'senderId']);
    expect(links.value.codes.telegram).toBeUndefined();

    const second = pairChat({
      stateRoot: world.stateRoot,
      identity: world.identity,
      channel: 'telegram',
      chatId: '81234568',
      senderId: '81234568',
      text: code,
    });
    if (!second.ok) throw new Error(second.reason);
    expect(second.value.kind).toBe('wrong-code');
    const afterSecond = readLinks(world.stateRoot, world.identity);
    if (!afterSecond.ok) throw new Error(afterSecond.reason);
    expect(Object.keys(afterSecond.value.links)).toEqual(['telegram:81234567']);

    const unlinked = resolveLink(world.stateRoot, world.identity, 'telegram', '4242', '4242');
    expect(unlinked).toEqual({ ok: false, reason: 'channel-unlinked', detail: 'no link' });

    const hello = pairChat({
      stateRoot: world.stateRoot,
      identity: world.identity,
      channel: 'telegram',
      chatId: '4242',
      senderId: '4242',
      text: 'hello',
    });
    if (!hello.ok) throw new Error(hello.reason);
    expect(hello.value).toEqual({ kind: 'not-a-code' });

    expect(isEmptyFolder(identityStatePaths(world.stateRoot, world.identity).records)).toBe(true);
  }, 120_000);

  it("links a member's chat with --as", () => {
    const world = temporaryStateRoot();
    expect(runBots(world, ['channel', 'roster', 'add', 'ada', '--role', 'owner']).status).toBe(0);
    expect(runBots(world, ['channel', 'roster', 'add', 'bob']).status).toBe(0);

    if (userInfo().username !== 'bob') {
      const refused = runBots(world, ['channel', 'link', 'telegram', '--as', 'bob']);
      expect(refused.status).toBe(2);
      expect(refused.stderr.startsWith('bots: --as needs a tty')).toBe(true);
    }

    if (process.platform === 'darwin') {
      const pty = runBots(world, ['channel', 'link', 'telegram', '--as', 'bob'], { tty: true });
      expect(pty.status).toBe(0);
      const code = linkCode(pty.stdout);

      const paired = pairChat({
        stateRoot: world.stateRoot,
        identity: world.identity,
        channel: 'telegram',
        chatId: '5550002',
        senderId: '5550002',
        text: code,
      });
      if (!paired.ok) throw new Error(paired.reason);
      if (paired.value.kind !== 'linked') throw new Error(`the chat did not link: ${paired.value.kind}`);
      expect(paired.value.link.actor).toBe('bob');

      const refused = runBots(world, ['channel', 'link', 'telegram', '--as', 'mallory'], { tty: true });
      expect(refused.status).toBe(4);
      expect(refused.stdout).toContain('bots: answer-not-approver: mallory');
    }
  }, 120_000);

  it('refuses a --secret the vault would refuse before anything is asked', () => {
    const world = temporaryStateRoot();
    for (const args of [
      ['channel', 'link', 'telegram', '--secret', 'Bad_Name'],
      ['channel', 'setup', 'telegram', '--secret', 'Bad_Name'],
    ]) {
      const refused = runBots(world, args);
      expect(refused.status, args.join(' ')).toBe(2);
      expect(refused.stderr.split('\n')[0], args.join(' ')).toBe('bots: --secret takes a secret name');
    }
  });

  it('unlinks a chat', () => {
    const world = temporaryStateRoot();
    const me = userInfo().username;
    expect(runBots(world, ['channel', 'roster', 'add', me, '--role', 'owner']).status).toBe(0);

    const linked = runBots(world, ['channel', 'link', 'telegram']);
    expect(linked.status).toBe(0);
    const code = linkCode(linked.stdout);
    const paired = pairChat({
      stateRoot: world.stateRoot,
      identity: world.identity,
      channel: 'telegram',
      chatId: '81234567',
      senderId: '81234567',
      text: code,
    });
    if (!paired.ok) throw new Error(paired.reason);
    expect(paired.value.kind).toBe('linked');

    const unlinked = runBots(world, ['channel', 'unlink', 'telegram']);
    expect(unlinked.status).toBe(0);
    expect(unlinked.stdout).toBe('');

    const links = readLinks(world.stateRoot, world.identity);
    if (!links.ok) throw new Error(links.reason);
    expect(Object.values(links.value.links).filter((entry) => entry.channel === 'telegram')).toEqual([]);

    const config = readChannelConfig(world.stateRoot, world.identity);
    if (!config.ok) throw new Error(config.reason);
    expect(config.value.channels.telegram).toEqual({ secret: 'telegram', enabled: false });

    expect(resolveLink(world.stateRoot, world.identity, 'telegram', '81234567', '81234567')).toEqual({
      ok: false,
      reason: 'channel-unlinked',
      detail: 'no link',
    });

    expect(runBots(world, ['channel', 'unlink', 'irc']).status).toBe(2);
  }, 120_000);
});

describe('bots channel roster', () => {
  it('defaults the role to member', () => {
    const world = temporaryStateRoot();

    expect(runBots(world, ['channel', 'roster', 'add', 'ada', '--role', 'owner']).status).toBe(0);
    expect(readOperators(world)).toEqual({ schemaVersion: 1, owner: 'ada', members: [] });
    expect(statSync(rosterPath(world)).mode & 0o777).toBe(0o600);

    expect(runBots(world, ['channel', 'roster', 'add', 'grace']).status).toBe(0);
    expect(readOperators(world)).toEqual({ schemaVersion: 1, owner: 'ada', members: ['grace'] });

    expect(runBots(world, ['channel', 'roster', 'add', 'hank', '--role', 'member']).status).toBe(0);
    expect(readOperators(world)).toEqual({ schemaVersion: 1, owner: 'ada', members: ['grace', 'hank'] });

    const listed = runBots(world, ['channel', 'roster', 'list']);
    expect(listed.status).toBe(0);
    expect(listed.stdout).toBe('owner ada\nmember grace\nmember hank\n');

    const refused = runBots(world, ['channel', 'roster', 'add']);
    expect(refused.status).toBe(2);
    expect(refused.stderr).toContain('channel roster add needs a name');
    expect(refused.stderr).toContain('usage: bots');
  }, 120_000);

  it('replaces the owner and leaves the members', () => {
    const world = temporaryStateRoot();
    expect(runBots(world, ['channel', 'roster', 'add', 'ada', '--role', 'owner']).status).toBe(0);
    expect(runBots(world, ['channel', 'roster', 'add', 'bob']).status).toBe(0);

    expect(runBots(world, ['channel', 'roster', 'add', 'carol', '--role', 'owner']).status).toBe(0);
    expect(readOperators(world)).toEqual({ schemaVersion: 1, owner: 'carol', members: ['bob'] });

    const listed = runBots(world, ['channel', 'roster', 'list']);
    expect(listed.stdout).toBe('owner carol\nmember bob\n');

    const before = readFileSync(rosterPath(world), 'utf8');
    const refused = runBots(world, ['channel', 'roster', 'remove', 'carol']);
    expect(refused.status).toBe(4);
    expect(refused.stderr).toContain('bots: channel-roster-owner');
    expect(readFileSync(rosterPath(world), 'utf8')).toBe(before);
  }, 120_000);

  it('writes nothing for an actor already on the roster', () => {
    const world = temporaryStateRoot();
    expect(runBots(world, ['channel', 'roster', 'add', 'ada', '--role', 'owner']).status).toBe(0);
    expect(runBots(world, ['channel', 'roster', 'add', 'bob']).status).toBe(0);

    const before = readFileSync(rosterPath(world), 'utf8');
    const beforeMtime = statSync(rosterPath(world)).mtimeMs;

    expect(runBots(world, ['channel', 'roster', 'add', 'bob']).status).toBe(0);
    expect(runBots(world, ['channel', 'roster', 'add', 'bob', '--role', 'member']).status).toBe(0);
    expect(runBots(world, ['channel', 'roster', 'add', 'ada', '--role', 'owner']).status).toBe(0);

    expect(readFileSync(rosterPath(world), 'utf8')).toBe(before);
    expect(statSync(rosterPath(world)).mtimeMs).toBe(beforeMtime);
  }, 120_000);

  it('exits 0 for a remove of a non-member', () => {
    const world = temporaryStateRoot();
    expect(runBots(world, ['channel', 'roster', 'add', 'ada', '--role', 'owner']).status).toBe(0);
    const before = readFileSync(rosterPath(world), 'utf8');

    const removed = runBots(world, ['channel', 'roster', 'remove', 'zoe']);
    expect(removed.status).toBe(0);
    expect(removed.stderr).toBe('bots: zoe is not on the roster\n');
    expect(readFileSync(rosterPath(world), 'utf8')).toBe(before);
  }, 120_000);

  it('prints no roster on an absent file', () => {
    const world = temporaryStateRoot();

    const listed = runBots(world, ['channel', 'roster', 'list']);
    expect(listed.status).toBe(0);
    expect(listed.stdout).toBe('');
    expect(listed.stderr).toBe(
      'bots: no roster\nA name appears here once you add it with bots channel roster add <name> --role owner.\n',
    );
    expect(existsSync(rosterPath(world))).toBe(false);

    const refused = runBots(world, ['channel', 'link', 'telegram']);
    expect(refused.status).toBe(4);
    expect(refused.stderr).toBe(
      'bots: channel-roster-missing: add an owner first: run bots channel roster add <name> --role owner\n',
    );
  }, 120_000);

  it('leaves the owner and the other members on a remove', () => {
    const world = temporaryStateRoot();
    expect(runBots(world, ['channel', 'roster', 'add', 'ada', '--role', 'owner']).status).toBe(0);
    for (const name of ['bob', 'carol', 'dave']) {
      expect(runBots(world, ['channel', 'roster', 'add', name]).status).toBe(0);
    }

    expect(runBots(world, ['channel', 'roster', 'remove', 'carol']).status).toBe(0);
    expect(readOperators(world)).toEqual({ schemaVersion: 1, owner: 'ada', members: ['bob', 'dave'] });
  }, 120_000);

  it('refuses a member on an absent roster', () => {
    const world = temporaryStateRoot();

    const refused = runBots(world, ['channel', 'roster', 'add', 'bob', '--role', 'member']);
    expect(refused.status).toBe(4);
    expect(refused.stderr).toBe(
      'bots: channel-roster-missing: add an owner first: run bots channel roster add <name> --role owner\n',
    );
    expect(existsSync(rosterPath(world))).toBe(false);
  }, 120_000);
});

// ───────────────────────────────────────────────────────────────────
// IN-PROCESS CHANNEL VERBS
// ───────────────────────────────────────────────────────────────────

/** What one in-process channel verb exited with and printed. */
interface VerbRun {
  code: number;
  stdout: string;
  stderr: string;
}

/**
 * Run one channel verb in this process against a world's checkout and state
 * root.
 *
 * The verb writes only to the two strings this collects, so a test reads what
 * an operator would see without spawning a process.
 */
async function verb(world: TemporaryStateRoot, args: string[], transports: Record<string, unknown> = {}): Promise<VerbRun> {
  let stdout = '';
  let stderr = '';
  const code = await runChannelVerb(['channel', ...args, '--repo', world.checkoutRoot], transports, {
    env: world.env,
    stdout: { write: (text: string): void => { stdout += text; } },
    stderr: { write: (text: string): void => { stderr += text; } },
  });
  return { code, stdout, stderr };
}

/**
 * Link one chat to the operator's own name.
 *
 * The roster add is ignored when it writes nothing, because a world that
 * linked before already names this owner.
 */
function linkChat(world: TemporaryStateRoot, chatId: string): void {
  const me = userInfo().username;
  rosterAdd(world.stateRoot, world.identity, me, 'owner');
  const started = startLink({ stateRoot: world.stateRoot, identity: world.identity, channel: 'telegram', actor: me, secret: null });
  if (!started.ok) throw new Error(started.reason);
  const paired = pairChat({
    stateRoot: world.stateRoot,
    identity: world.identity,
    channel: 'telegram',
    chatId,
    senderId: chatId,
    text: started.value.code,
  });
  if (!paired.ok) throw new Error(paired.reason);
  if (paired.value.kind !== 'linked') throw new Error(`the chat did not link: ${paired.value.kind}`);
}

/**
 * Link one WhatsApp chat to the operator's own name.
 *
 * Each chat takes its own code, because a code is removed on first use.
 */
function linkWhatsApp(world: TemporaryStateRoot, chatId: string): void {
  const me = userInfo().username;
  rosterAdd(world.stateRoot, world.identity, me, 'owner');
  const started = startLink({ stateRoot: world.stateRoot, identity: world.identity, channel: 'whatsapp', actor: me, secret: null });
  if (!started.ok) throw new Error(started.reason);
  const paired = pairChat({
    stateRoot: world.stateRoot,
    identity: world.identity,
    channel: 'whatsapp',
    chatId,
    senderId: chatId,
    text: started.value.code,
  });
  if (!paired.ok) throw new Error(paired.reason);
  if (paired.value.kind !== 'linked') throw new Error(`the chat did not link: ${paired.value.kind}`);
}

describe('bots channel list', () => {
  it('lists both channels', async () => {
    const world = temporaryStateRoot();
    linkChat(world, '81234567');
    // The link writes the telegram entry, so the config is written last.
    writeChannelConfig(world.stateRoot, world.identity, {
      schemaVersion: 1,
      channels: {
        telegram: { secret: 'telegram', enabled: true },
        slack: { secret: 'slack-app-token', enabled: false },
      },
    });
    const queued = enqueueChannel({
      stateRoot: world.stateRoot,
      identity: world.identity,
      key: sendKey('telegram', '81234567', 'hello', new Date()),
      channel: 'telegram',
      conversationId: '81234567',
      text: 'hello',
    });
    if (!queued.ok) throw new Error(queued.reason);
    countNotApprover(world.stateRoot, world.identity, 'mallory');
    countNotApprover(world.stateRoot, world.identity, 'mallory');

    const json = await verb(world, ['list', '--json']);
    expect(json.code).toBe(0);
    expect(JSON.parse(json.stdout)).toEqual({
      version: 1,
      channels: [
        { name: 'slack', enabled: false, secret: 'slack-app-token', linkedChats: 0, queueDepth: 0, held: 0, listener: 'down', listenerSince: null, listenerReason: null, listenerResumesAt: null },
        { name: 'telegram', enabled: true, secret: 'telegram', linkedChats: 1, queueDepth: 1, held: 0, listener: 'down', listenerSince: null, listenerReason: null, listenerResumesAt: null },
      ],
      notApprover: [{ actor: 'mallory', failures: 2, lastAttemptAt: expect.any(String) }],
      windows: [],
    });
    expect(json.stdout.trimEnd().split('\n')).toHaveLength(1);

    const text = await verb(world, ['list']);
    expect(text.code).toBe(0);
    const lines = text.stdout.split('\n');
    expect(lines).toContain('slack disabled secret slack-app-token linked 0 queued 0');
    expect(lines).toContain('telegram enabled secret telegram linked 1 queued 1');
    expect(lines).toContain('listener telegram down');
    expect(lines).toContain('notApprover mallory 2');
  }, 120_000);
});

describe('bots channel send', () => {
  it('sends one entry twice within a minute', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date('2026-11-28T10:00:05.000Z'));
      const world = temporaryStateRoot();
      linkChat(world, '81234567');
      const fake = fakeTransport();

      const first = await verb(world, ['send', 'telegram', '81234567', 'hello'], { telegram: fake });
      expect(first.code).toBe(0);
      expect(first.stdout).toMatch(/^bots: channel telegram: send-[0-9a-f]{32} delivered\n$/);

      const second = await verb(world, ['send', 'telegram', '81234567', 'hello'], { telegram: fake });
      expect(second.code).toBe(0);
      expect(second.stdout).toMatch(/^bots: channel telegram: send-[0-9a-f]{32} delivered\n$/);

      const sends = fake.calls.filter((call) => call.op === 'send');
      expect(sends).toHaveLength(1);
      expect(sends[0].intent?.kind).toBe('text');
      expect(sends[0].intent?.text).toBe('hello');

      const entries = listQueueEntries(world.stateRoot, world.identity);
      expect(entries).toHaveLength(1);
      expect(entries[0].state).toBe('delivered');

      const unlinked = await verb(world, ['send', 'telegram', '99999999', 'hello'], { telegram: fake });
      expect(unlinked.code).toBe(4);
      expect(unlinked.stderr).toBe(
        'bots: channel-unlinked: telegram:99999999; link it with bots channel link telegram\n',
      );
    } finally {
      vi.useRealTimers();
    }
  }, 120_000);
});

describe('bots channel drain', () => {
  it('exits 1 when a due entry failed', async () => {
    const world = temporaryStateRoot();
    const signalKey = sendKey('signal', '+15550001', 'hello', new Date());
    const signalQueued = enqueueChannel({
      stateRoot: world.stateRoot,
      identity: world.identity,
      key: signalKey,
      channel: 'signal',
      conversationId: '+15550001',
      text: 'hello',
    });
    if (!signalQueued.ok) throw new Error(signalQueued.reason);

    // No transport for signal, so the entry stays queued and changes no exit code.
    const noTransport = await verb(world, ['drain'], {});
    expect(noTransport.code).toBe(0);
    const stillQueued = readQueueEntry(world.stateRoot, world.identity, signalKey);
    if (!stillQueued.ok) throw new Error(stillQueued.reason);
    expect(stillQueued.value.state).toBe('queued');

    const telegramKey = sendKey('telegram', '81234567', 'bye', new Date());
    const telegramQueued = enqueueChannel({
      stateRoot: world.stateRoot,
      identity: world.identity,
      key: telegramKey,
      channel: 'telegram',
      conversationId: '81234567',
      text: 'bye',
    });
    if (!telegramQueued.ok) throw new Error(telegramQueued.reason);

    const fake = fakeTransport({
      sends: [{
        ok: false,
        error: {
          kind: 'bad-request',
          message: 'Bad Request: chat not found',
          unsupported: false,
          retryable: false,
          sentBeforeError: false,
        },
      }],
    });

    const failed = await verb(world, ['drain'], { telegram: fake });
    expect(failed.code).toBe(1);
    expect(failed.stdout).toContain(`bots: channel telegram: ${telegramKey} failed`);
    const read = readQueueEntry(world.stateRoot, world.identity, telegramKey);
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.state).toBe('failed');
  }, 120_000);

  it('exits 4 when the drain is refused', async () => {
    const world = temporaryStateRoot();
    const key = sendKey('signal', '+15550001', 'hello', new Date());
    const queued = enqueueChannel({
      stateRoot: world.stateRoot,
      identity: world.identity,
      key,
      channel: 'signal',
      conversationId: '+15550001',
      text: 'hello',
    });
    if (!queued.ok) throw new Error(queued.reason);

    const fake = fakeTransport({
      name: 'signal',
      sends: [{
        ok: false,
        error: {
          kind: 'channel-daemon-unreachable',
          message: 'signal-cli daemon not reachable',
          unsupported: false,
          retryable: false,
          sentBeforeError: false,
        },
      }],
    });

    const refused = await verb(world, ['drain'], { signal: fake });
    expect(refused.code).toBe(4);
    expect(refused.stderr).toContain('bots: channel-daemon-unreachable: signal-cli daemon not reachable');
    const read = readQueueEntry(world.stateRoot, world.identity, key);
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.state).toBe('queued');
    expect(read.value.attempts).toBe(0);
  }, 120_000);
});

describe('IO-09 channel list empty state teaches', () => {
  it('prints the teaching line under the empty line', async () => {
    const world = temporaryStateRoot();

    const text = await verb(world, ['list']);
    expect(text.code).toBe(0);
    expect(text.stdout).toBe('');
    const lines = text.stderr.split('\n');
    const empty = lines.indexOf('bots: no channel configured');
    expect(empty).toBeGreaterThanOrEqual(0);
    expect(lines[empty + 1]).toBe('A channel appears here once a chat is linked with bots channel link <channel>.');

    const json = await verb(world, ['list', '--json']);
    expect(json.code).toBe(0);
    expect(JSON.parse(json.stdout)).toEqual({ version: 1, channels: [], notApprover: [], windows: [] });
    expect(json.stderr).not.toContain('A channel appears here');
  }, 120_000);
});

/** Write one open needs-you item for a world's identity, straight to its state root. */
function writeOpenItem(world: TemporaryStateRoot): NeedsYouItem {
  approveChannelBot(world, 'ops');
  const created = new Date();
  const id = newRunId(created);
  const item: NeedsYouItem = {
    id,
    runId: id,
    botId: 'ops',
    identity: world.identity,
    question: 'Merge or open a PR?',
    options: ['merge', 'open a PR'],
    createdAt: created.toISOString(),
    expiresAt: needsYouExpiry(created, 7),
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

describe('IO-13 channel list shows each listener', () => {
  it('reports a listener down with no lease, and up since its lease start', async () => {
    const world = temporaryStateRoot();
    writeChannelConfig(world.stateRoot, world.identity, {
      schemaVersion: 1,
      channels: {
        telegram: { secret: 'telegram', enabled: true },
      },
    });

    const downJson = await verb(world, ['list', '--json']);
    expect(downJson.code).toBe(0);
    expect(JSON.parse(downJson.stdout).channels[0]).toMatchObject({ name: 'telegram', listener: 'down', listenerSince: null });

    const down = await verb(world, ['list']);
    expect(down.code).toBe(0);
    expect(down.stdout.split('\n')).toContain('listener telegram down');

    // A listener running now holds a lease naming its own pid, so a planted one reads as live.
    const startedAt = new Date().toISOString();
    const leaseFile = listenLeaseFile(world.stateRoot, world.identity, 'telegram');
    mkdirSync(dirname(leaseFile), { recursive: true });
    writeFileSync(leaseFile, `${JSON.stringify({ schemaVersion: 1, pid: process.pid, nonce: 'planted0', startedAt })}\n`);

    const upJson = await verb(world, ['list', '--json']);
    expect(upJson.code).toBe(0);
    expect(JSON.parse(upJson.stdout).channels[0]).toMatchObject({ name: 'telegram', listener: 'up', listenerSince: startedAt });

    const up = await verb(world, ['list']);
    expect(up.code).toBe(0);
    expect(up.stdout.split('\n')).toContain(`listener telegram up since ${startedAt}`);

    // Three failed polls in a row written by the live listener read degraded, still since its lease start.
    writeFileSync(listenHealthFile(world.stateRoot, world.identity, 'telegram'), `${JSON.stringify({ schemaVersion: 1, pid: process.pid, lastResult: 'failed', lastAt: startedAt, consecutiveFailures: 3 })}\n`);
    const degradedJson = await verb(world, ['list', '--json']);
    expect(JSON.parse(degradedJson.stdout).channels[0]).toMatchObject({ listener: 'degraded', listenerSince: startedAt });

    // A listener that stopped on a rejected credential reads credential-rejected once its lease is gone.
    writeFileSync(listenHealthFile(world.stateRoot, world.identity, 'telegram'), `${JSON.stringify({ schemaVersion: 1, pid: process.pid, lastResult: 'credential-rejected', lastAt: startedAt, consecutiveFailures: 0 })}\n`);
    writeFileSync(leaseFile, '');
    const rejected = await verb(world, ['list']);
    expect(rejected.stdout.split('\n')).toContain('listener telegram credential-rejected');
  }, 120_000);

  /** Every folder and file under a root with its bytes, so two reads of a tree can be compared whole. */
  function treeOf(root: string): Record<string, string> {
    const out: Record<string, string> = {};
    const walk = (folder: string): void => {
      for (const entry of readdirSync(folder, { withFileTypes: true })) {
        const path = `${folder}/${entry.name}`;
        if (entry.isDirectory()) {
          out[`${path}/`] = '';
          walk(path);
        } else {
          out[path] = readFileSync(path).toString('base64');
        }
      }
    };
    walk(root);
    return out;
  }

  it('reads the listeners for the doctor without writing: no folder, no lock, and an expired prompt kept on disk', async () => {
    const world = temporaryStateRoot();
    writeChannelConfig(world.stateRoot, world.identity, { schemaVersion: 1, channels: { telegram: { secret: 'telegram', enabled: true } } });
    // A config written by hand leaves the queue and seen folders uncreated, the state of a machine no listener ran on.
    const channels = channelFolder(world.stateRoot, world.identity);
    rmSync(join(channels, 'queue'), { recursive: true, force: true });
    rmSync(join(channels, 'seen'), { recursive: true, force: true });
    const expired = { channel: 'telegram', conversation: 'tg-1', choices: ['yes', 'no'], expiresAt: '2026-01-01T00:00:00.000Z', sentAt: '2025-12-31T00:00:00.000Z' };
    writeFileSync(join(channels, 'approvals.json'), `${JSON.stringify({ schemaVersion: 1, prompts: { 'item-old': expired }, notApprover: {} })}\n`);
    const before = treeOf(world.stateRoot);

    const listed = await verb(world, ['list', '--json']);
    expect(listed.code).toBe(0);
    expect(JSON.parse(listed.stdout).channels[0]).toMatchObject({ name: 'telegram', held: 0, listener: 'down' });
    expect(treeOf(world.stateRoot)).toEqual(before);
  }, 120_000);

  it('routes enable and disable of a listener id to its job, and names the install when none is installed', () => {
    const world = temporaryStateRoot();

    const enabled = runBots(world, ['enable', 'listen:telegram']);
    expect(enabled.status).toBe(4);
    expect(enabled.stderr).toContain('bots: no listen:telegram job is installed; run bots schedule install listen:telegram');
    expect(enabled.stderr).not.toContain('no bot listen:telegram');

    const disabled = runBots(world, ['disable', 'listen:telegram']);
    expect(disabled.status).toBe(4);
    expect(disabled.stderr).toContain('bots: no listen:telegram job is installed; run bots schedule install listen:telegram');
    expect(disabled.stderr).not.toContain('no bot listen:telegram');
  }, 120_000);

  it('routes enable and disable of a daemon or tunnel id to its job, and names the install when none is installed', () => {
    const world = temporaryStateRoot();

    for (const id of ['daemon:signal', 'tunnel:whatsapp']) {
      const enabled = runBots(world, ['enable', id]);
      expect(enabled.status).toBe(4);
      expect(enabled.stderr).toContain(`bots: no ${id} job is installed; run bots schedule install ${id}`);
      expect(enabled.stderr).not.toContain(`no bot ${id}`);

      const disabled = runBots(world, ['disable', id]);
      expect(disabled.status).toBe(4);
      expect(disabled.stderr).toContain(`bots: no ${id} job is installed; run bots schedule install ${id}`);
      expect(disabled.stderr).not.toContain(`no bot ${id}`);
    }
  }, 120_000);
});

describe('WF-09 enable and disable of an intake id take the job path', () => {
  it('routes enable and disable of intake:clickup to its job, and names the install when none is installed', () => {
    const world = temporaryStateRoot();

    const enabled = runBots(world, ['enable', 'intake:clickup']);
    expect(enabled.status).toBe(4);
    expect(enabled.stderr).toContain('bots: no intake:clickup job is installed; run bots schedule install intake:clickup');
    expect(enabled.stderr).not.toContain('no bot intake:clickup');

    const disabled = runBots(world, ['disable', 'intake:clickup']);
    expect(disabled.status).toBe(4);
    expect(disabled.stderr).toContain('bots: no intake:clickup job is installed; run bots schedule install intake:clickup');
    expect(disabled.stderr).not.toContain('no bot intake:clickup');
  }, 120_000);
});

describe('IO-10 channel list counts the prompts a chat holds', () => {
  it('prints a held line and a held count for a chat with one open prompt', async () => {
    const world = temporaryStateRoot();
    linkChat(world, '81234567');
    // The link writes the telegram entry, so the config is written last.
    writeChannelConfig(world.stateRoot, world.identity, {
      schemaVersion: 1,
      channels: {
        telegram: { secret: 'telegram', enabled: true },
      },
    });
    const item = writeOpenItem(world);
    const prompted = writePromptEntry({
      stateRoot: world.stateRoot,
      identity: world.identity,
      itemId: item.id,
      channel: 'telegram',
      conversation: '81234567',
    });
    if (!prompted.ok) throw new Error(prompted.reason);

    const json = await verb(world, ['list', '--json']);
    expect(json.code).toBe(0);
    expect(JSON.parse(json.stdout).channels[0].held).toBe(1);

    const text = await verb(world, ['list']);
    expect(text.code).toBe(0);
    expect(text.stdout.split('\n')).toContain('held telegram 81234567 1');

    const quiet = temporaryStateRoot();
    writeChannelConfig(quiet.stateRoot, quiet.identity, {
      schemaVersion: 1,
      channels: {
        telegram: { secret: 'telegram', enabled: true },
      },
    });
    const quietJson = await verb(quiet, ['list', '--json']);
    expect(quietJson.code).toBe(0);
    expect(JSON.parse(quietJson.stdout).channels[0].held).toBe(0);
    const quietText = await verb(quiet, ['list']);
    expect(quietText.code).toBe(0);
    expect(quietText.stdout.split('\n').filter((line) => line.startsWith('held '))).toEqual([]);
  }, 120_000);
});

describe('a failed send drops only its own holder', () => {
  /** An item whose telegram prompt went out 11 minutes ago, so its escalation to a signal chat is already due. */
  function escalatedPrompt(world: TemporaryStateRoot): NeedsYouItem {
    const item = writeOpenItem(world);
    const sent = writePromptEntry({ stateRoot: world.stateRoot, identity: world.identity, itemId: item.id, channel: 'telegram', conversation: '81234567', now: new Date(Date.now() - 11 * 60_000) });
    if (!sent.ok) throw new Error(sent.reason);
    const queued = enqueueChannel({
      stateRoot: world.stateRoot,
      identity: world.identity,
      key: noticeKey(item.runId, 'telegram'),
      channel: 'telegram',
      conversationId: '81234567',
      text: 'Merge or open a PR?',
      itemId: item.id,
      runId: item.runId,
    });
    if (!queued.ok) throw new Error(queued.reason);
    const recorded = writeEscalation({
      stateRoot: world.stateRoot,
      identity: world.identity,
      itemId: item.id,
      runId: item.runId,
      afterMs: 10 * 60_000,
      targets: [{ channel: 'signal', conversation: '+15550001', chatThreadId: null, text: 'Merge or open a PR?\n\nReply with a number:\n1  merge\n2  open a PR', notifyOnly: false }],
      first: { channel: 'telegram', conversation: '81234567' },
      now: new Date(Date.now() - 11 * 60_000),
    });
    if (!recorded.ok) throw new Error(recorded.reason);
    return item;
  }

  const refusal = { ok: false as const, error: { kind: 'bad-request', message: 'unknown recipient', unsupported: false, retryable: false, sentBeforeError: false } };

  function holders(world: TemporaryStateRoot, itemId: string): string[] {
    const read = readApprovalIndex(world.stateRoot, world.identity);
    if (!read.ok) throw new Error(read.reason);
    return (read.value.index.prompts[itemId]?.holders ?? []).map((holder) => `${holder.channel}:${holder.conversation}`);
  }

  it('keeps the first holder when the escalated chat\'s send fails', async () => {
    const world = temporaryStateRoot();
    const item = escalatedPrompt(world);

    const run = await verb(world, ['drain'], { telegram: fakeTransport(), signal: fakeTransport({ name: 'signal', sends: [refusal] }) });
    expect(run.stdout).toContain(`bots: channel telegram: ${noticeKey(item.runId, 'telegram')} delivered`);
    expect(run.stdout).toContain(`bots: channel signal: ${noticeKey(item.runId, 'signal')} failed`);
    expect(holders(world, item.id)).toEqual(['telegram:81234567']);
  }, 120_000);

  it('counts a prompt once in each holder\'s held line of channel list', async () => {
    const world = temporaryStateRoot();
    const item = escalatedPrompt(world);
    await verb(world, ['drain'], { telegram: fakeTransport(), signal: fakeTransport({ name: 'signal' }) });
    expect(holders(world, item.id)).toEqual(['telegram:81234567', 'signal:+15550001']);
    writeChannelConfig(world.stateRoot, world.identity, {
      schemaVersion: 1,
      channels: { signal: { secret: 'signal', enabled: true }, telegram: { secret: 'telegram', enabled: true } },
    });

    const text = await verb(world, ['list']);
    expect(text.code).toBe(0);
    expect(text.stdout.split('\n').filter((line) => line.startsWith('held '))).toEqual(['held signal +15550001 1', 'held telegram 81234567 1']);
    const json = await verb(world, ['list', '--json']);
    expect(JSON.parse(json.stdout).channels.map((row: { name: string; held: number }) => [row.name, row.held])).toEqual([['signal', 1], ['telegram', 1]]);
  }, 120_000);

  it('leaves no holder when every holder\'s send fails, and the item stays open to answer on the host', async () => {
    const world = temporaryStateRoot();
    const item = escalatedPrompt(world);

    const run = await verb(world, ['drain'], { telegram: fakeTransport({ sends: [refusal] }), signal: fakeTransport({ name: 'signal', sends: [refusal] }) });
    expect(run.code).toBe(1);
    expect(run.stdout).toContain(`bots: channel telegram: ${noticeKey(item.runId, 'telegram')} failed`);
    expect(run.stdout).toContain(`bots: channel signal: ${noticeKey(item.runId, 'signal')} failed`);
    expect(holders(world, item.id)).toEqual([]);
    expect(listNeedsYouItems(world.stateRoot, world.identity).items.find((listing) => listing.item.id === item.id)).toMatchObject({ state: 'open' });
  }, 120_000);
});

describe('IO-35 channel list carries who keeps trying to answer', () => {
  it('holds an actor refused twice with count 2 and the last attempt time', async () => {
    const world = temporaryStateRoot();
    writeChannelConfig(world.stateRoot, world.identity, {
      schemaVersion: 1,
      channels: {
        telegram: { secret: 'telegram', enabled: true },
      },
    });
    countNotApprover(world.stateRoot, world.identity, 'mallory', new Date('2026-11-30T10:00:00.000Z'));
    countNotApprover(world.stateRoot, world.identity, 'mallory', new Date('2026-11-30T10:05:00.000Z'));

    const json = await verb(world, ['list', '--json']);
    expect(json.code).toBe(0);
    expect(JSON.parse(json.stdout).notApprover).toEqual([
      { actor: 'mallory', failures: 2, lastAttemptAt: '2026-11-30T10:05:00.000Z' },
    ]);
  }, 120_000);
});

describe('IO-28 channel list shows the WhatsApp window of each linked chat', () => {
  it('prints a closed, an open and an unknown window and carries them in --json', async () => {
    const world = temporaryStateRoot();
    linkWhatsApp(world, '15550000001');
    linkWhatsApp(world, '15550000002');
    linkWhatsApp(world, '15550000003');
    // The first chat last wrote 25 hours ago, the second one hour ago and the third never, so each window reads differently.
    const day = 24 * 60 * 60 * 1000;
    const closedLast = new Date(Date.now() - 25 * 60 * 60 * 1000);
    const openLast = new Date(Date.now() - 60 * 60 * 1000);
    recordLastInbound(world.stateRoot, world.identity, 'whatsapp', '15550000001', closedLast);
    recordLastInbound(world.stateRoot, world.identity, 'whatsapp', '15550000002', openLast);
    const closedSince = new Date(closedLast.getTime() + day).toISOString();
    const openUntil = new Date(openLast.getTime() + day).toISOString();

    const json = await verb(world, ['list', '--json']);
    expect(json.code).toBe(0);
    expect(JSON.parse(json.stdout).windows).toEqual([
      { channel: 'whatsapp', chatId: '15550000001', state: 'closed', until: null, since: closedSince },
      { channel: 'whatsapp', chatId: '15550000002', state: 'open', until: openUntil, since: null },
      { channel: 'whatsapp', chatId: '15550000003', state: 'unknown', until: null, since: null },
    ]);

    const text = await verb(world, ['list']);
    expect(text.code).toBe(0);
    const lines = text.stdout.split('\n');
    expect(lines).toContain(`window whatsapp 15550000001 closed since ${closedSince}`);
    expect(lines).toContain(`window whatsapp 15550000002 open until ${openUntil}`);
    expect(lines).toContain('window whatsapp 15550000003 unknown');
  }, 120_000);
});

describe('IO-27 the drain verb rewrites a prompt answered on the host', () => {
  it('sends one edit of the delivered prompt after a terminal answer', async () => {
    const world = temporaryStateRoot();
    linkChat(world, '81234567');
    const item = writeOpenItem(world);
    const key = sendKey('telegram', '81234567', item.question, new Date());
    const queued = enqueueChannel({
      stateRoot: world.stateRoot,
      identity: world.identity,
      key,
      channel: 'telegram',
      conversationId: '81234567',
      text: item.question,
      itemId: item.id,
    });
    if (!queued.ok) throw new Error(queued.reason);
    const fake = fakeTransport();

    const first = await verb(world, ['drain'], { telegram: fake });
    expect(first.code).toBe(0);
    const prompt = readQueueEntry(world.stateRoot, world.identity, key);
    if (!prompt.ok) throw new Error(prompt.reason);
    expect(prompt.value.state).toBe('delivered');
    expect(prompt.value.platformMessageIds).toEqual(['fake-1']);

    // The answer is written on the host, so only the drain's own pass hook can queue the rewrite.
    const answered = writeNeedsYouItem(world.stateRoot, {
      ...item,
      answer: { text: 'merge', answeredAt: new Date().toISOString(), by: 'ada', surface: 'terminal' },
    });
    if (!answered.ok) throw new Error(answered.reason);

    const second = await verb(world, ['drain'], { telegram: fake });
    expect(second.code).toBe(0);
    const edits = fake.calls.filter((call) => call.op === 'send' && call.intent?.kind === 'edit');
    expect(edits).toHaveLength(1);
    expect(edits[0].intent?.editMessageId).toBe('fake-1');
    expect(edits[0].intent?.editSuffix).toBe(answeredPromptLine({ answer: 'merge', actor: 'ada', surface: 'terminal' }));

    // The rewrite is keyed by the item and the chat, so a third pass sends no second edit.
    await verb(world, ['drain'], { telegram: fake });
    expect(fake.calls.filter((call) => call.op === 'send' && call.intent?.kind === 'edit')).toHaveLength(1);
  }, 120_000);
});

describe('bots channel listen after a rejected credential', () => {
  /** One provider answer a scripted wire repeats for its method. */
  type WireReply = { status: number; body: unknown };

  /** One listen run over a scripted wire, so the provider is never reached and no real token is used. */
  async function listenOver(world: TemporaryStateRoot, routes: Record<string, WireReply>): Promise<VerbRun> {
    let stdout = '';
    let stderr = '';
    const fetch = async (url: string) => {
      const reply = routes[url.slice(url.lastIndexOf('/') + 1)];
      if (reply === undefined) throw new Error(`no route for ${url}`);
      const raw = JSON.stringify(reply.body);
      return { status: reply.status, headers: { get: () => null }, text: async () => raw };
    };
    const listen = runChannelVerb as unknown as (argv: string[], transports: Record<string, unknown>, io: Record<string, unknown>) => Promise<number>;
    const code = await listen(['channel', 'listen', 'telegram', '--repo', world.checkoutRoot], {}, {
      env: world.env,
      stdout: { write: (text: string): void => { stdout += text; } },
      stderr: { write: (text: string): void => { stderr += text; } },
      fetch,
      sleep: async () => {},
      tickMs: 3_600_000,
      signal: new AbortController().signal,
    });
    return { code, stdout, stderr };
  }

  const UNAUTHORIZED: WireReply = { status: 401, body: { ok: false, error_code: 401, description: 'Unauthorized' } };

  it('prints one line naming the channel and the notice when the token is rejected mid-loop, and on the restart probe', async () => {
    const world = temporaryStateRoot();
    const stored = setSecret({ stateRoot: world.stateRoot, identity: world.identity, name: 'telegram', value: 'test-telegram-token-rejected-2', store: 'file', setBy: null });
    if (!stored.ok) throw new Error(stored.reason);

    const running = await listenOver(world, {
      deleteWebhook: { status: 200, body: { ok: true, result: true } },
      getMe: { status: 200, body: { ok: true, result: { id: 1, is_bot: true, username: 'acme_bot' } } },
      getUpdates: UNAUTHORIZED,
    });
    expect(running.code).toBe(0);
    const notices = listNeedsYouItems(world.stateRoot, world.identity).items.filter((listing) => listing.item.botId === 'listen:telegram');
    expect(notices).toHaveLength(1);
    const itemId = notices[0].item.id;
    const lines = running.stderr.split('\n').filter((line) => line !== '');
    expect(lines).toEqual([
      'bots: telegram ready as @acme_bot',
      `bots: telegram rejected the credential: set a new one with bots secret set telegram; needs-you item ${itemId}`,
    ]);
    expect(existsSync(listenLeaseFile(world.stateRoot, world.identity, 'telegram'))).toBe(false);

    // A kept-alive job restarted with the same token meets the rejection on its probe and reuses the open notice.
    const restarted = await listenOver(world, { deleteWebhook: UNAUTHORIZED });
    expect(restarted.code).toBe(0);
    expect(restarted.stderr.trim()).toBe(`bots: telegram rejected the credential: set a new one with bots secret set telegram; needs-you item ${itemId}`);
    expect(listNeedsYouItems(world.stateRoot, world.identity).items.filter((listing) => listing.item.botId === 'listen:telegram')).toHaveLength(1);
  }, 120_000);

  it('reads credential-rejected, not down, after a probe rejection on a listener that never polled', async () => {
    const world = temporaryStateRoot();
    writeChannelConfig(world.stateRoot, world.identity, { schemaVersion: 1, channels: { telegram: { secret: 'telegram', enabled: true } } });
    const stored = setSecret({ stateRoot: world.stateRoot, identity: world.identity, name: 'telegram', value: 'test-telegram-token-rejected-4', store: 'file', setBy: null });
    if (!stored.ok) throw new Error(stored.reason);

    // A start after a reboot meets the revoked token on its probe, before any poll runs.
    const run = await listenOver(world, { deleteWebhook: UNAUTHORIZED });
    expect(run.code).toBe(0);
    expect(existsSync(listenLeaseFile(world.stateRoot, world.identity, 'telegram'))).toBe(false);
    const listed = await verb(world, ['list', '--json']);
    expect(JSON.parse(listed.stdout).channels[0]).toMatchObject({ name: 'telegram', listener: 'credential-rejected', listenerSince: null });
  }, 120_000);

  it('exits 1 and says so when the rejected credential notice cannot be written', async () => {
    const world = temporaryStateRoot();
    const stored = setSecret({ stateRoot: world.stateRoot, identity: world.identity, name: 'telegram', value: 'test-telegram-token-rejected-3', store: 'file', setBy: null });
    if (!stored.ok) throw new Error(stored.reason);
    // A file where the needs-you folder belongs, so no notice can be written there.
    const folder = identityStatePaths(world.stateRoot, world.identity).needsYou;
    mkdirSync(dirname(folder), { recursive: true });
    writeFileSync(folder, 'not a folder\n');

    const run = await listenOver(world, { deleteWebhook: UNAUTHORIZED });
    expect(run.code).toBe(1);
    const lines = run.stderr.split('\n').filter((line) => line !== '');
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^bots: telegram rejected the credential: set a new one with bots secret set telegram; no needs-you item was written: /);
    expect(existsSync(listenLeaseFile(world.stateRoot, world.identity, 'telegram'))).toBe(false);
  }, 120_000);
});

describe('bots channel dead, resend and dismiss', () => {
  /** One entry on disk in the state a test names, last moved two hours ago. */
  function deadEntry(world: TemporaryStateRoot, key: string, state: 'unknown' | 'failed' | 'delivered', parts: Array<'delivered' | 'unknown' | 'queued'> = [state === 'delivered' ? 'delivered' : 'unknown']): void {
    const then = new Date(Date.now() - 2 * 3_600_000);
    const made = enqueueChannel({ stateRoot: world.stateRoot, identity: world.identity, key, channel: 'telegram', conversationId: '81234567', text: 'hello', now: then });
    if (!made.ok) throw new Error(made.reason);
    writeStateFile(queueEntryFile(world.stateRoot, world.identity, key), {
      ...made.value.entry,
      state,
      nextAttemptAt: null,
      updatedAt: then.toISOString(),
      parts: parts.map((partState, at) => ({ text: `part ${at + 1}`, state: partState, platformMessageIds: partState === 'delivered' ? [`m${at + 1}`] : [] })),
      error: state === 'delivered' ? null : { kind: 'transport-error', message: 'socket hang up', unsupported: false, retryable: false, sentBeforeError: true },
    });
  }

  /** One channel verb with a typed answer for its confirmation line. */
  async function answered(world: TemporaryStateRoot, args: string[], typed: string, whileAsked?: () => void): Promise<VerbRun & { asked: number }> {
    let stdout = '';
    let stderr = '';
    let asked = 0;
    const run = runChannelVerb as unknown as (argv: string[], transports: Record<string, unknown>, io: Record<string, unknown>) => Promise<number>;
    const code = await run(['channel', ...args, '--repo', world.checkoutRoot], {}, {
      env: world.env,
      stdout: { write: (text: string): void => { stdout += text; } },
      stderr: { write: (text: string): void => { stderr += text; } },
      readLine: () => { asked += 1; whileAsked?.(); return typed; },
    });
    return { code, stdout, stderr, asked };
  }

  it('dead lists every unknown and failed entry with its key, channel, chat, age and landed parts', async () => {
    const world = temporaryStateRoot();
    deadEntry(world, 'send-dead-a', 'unknown', ['delivered', 'unknown', 'queued']);
    deadEntry(world, 'send-dead-b', 'delivered');

    const json = await verb(world, ['dead', '--json']);
    expect(json.code).toBe(0);
    const document = JSON.parse(json.stdout) as { version: number; deadLetters: Array<Record<string, unknown>> };
    expect(document.version).toBe(1);
    expect(document.deadLetters).toHaveLength(1);
    expect(document.deadLetters[0]).toMatchObject({ key: 'send-dead-a', channel: 'telegram', conversationId: '81234567', state: 'unknown', partCount: 3, landedParts: [1] });
    expect(document.deadLetters[0]?.ageSeconds).toBeGreaterThanOrEqual(7200);

    const text = await verb(world, ['dead']);
    expect(text.code).toBe(0);
    expect(text.stdout).toMatch(/^send-dead-a telegram 81234567 unknown age 2h0m landed 1\/3 \(socket hang up\)\n$/);
  });

  it('dead says there are none and exits 0 on an empty queue, and channel list names a channel only once it has one', async () => {
    const world = temporaryStateRoot();
    const empty = await verb(world, ['dead']);
    expect(empty).toMatchObject({ code: 0, stdout: '' });
    expect(empty.stderr).toContain('bots: no dead letters');

    writeChannelConfig(world.stateRoot, world.identity, { schemaVersion: 1, channels: { telegram: { secret: 'telegram', enabled: true } } });
    deadEntry(world, 'send-dead-c', 'failed', ['queued']);
    const listed = await verb(world, ['list']);
    expect(listed.stdout.split('\n')).toContain('dead telegram 1');
    const json = await verb(world, ['list', '--json']);
    expect((JSON.parse(json.stdout) as { dead?: unknown }).dead).toEqual([{ channel: 'telegram', count: 1 }]);
  });

  it('resend shows the landed parts, asks a typed yes, and queues a new key that never reuses the old one', async () => {
    const world = temporaryStateRoot();
    deadEntry(world, 'send-dead-d', 'unknown', ['delivered', 'unknown']);

    const declined = await answered(world, ['resend', 'send-dead-d'], 'no');
    expect(declined.code).toBe(4);
    expect(declined.stderr).toContain('bots: nothing resent');
    expect(listQueueEntries(world.stateRoot, world.identity)).toHaveLength(1);

    const resent = await answered(world, ['resend', 'send-dead-d'], 'yes');
    expect(resent.code).toBe(0);
    expect(resent.asked).toBe(1);
    expect(resent.stdout).toContain('bots: parts 1 of 2 landed\n');
    expect(resent.stdout).toContain('bots: part 2 may have landed too\n');
    const keys = listQueueEntries(world.stateRoot, world.identity).map((entry) => entry.idempotencyKey);
    expect(keys).toHaveLength(2);
    const fresh = keys.find((key) => key !== 'send-dead-d') as string;
    expect(fresh).toMatch(/^resend-[0-9a-f]{32}$/);
    expect(resent.stdout).toContain(`bots: channel telegram: send-dead-d resent as ${fresh}; it goes out on the next drain\n`);
    const old = readQueueEntry(world.stateRoot, world.identity, 'send-dead-d');
    expect(old.ok && old.value.resentAs).toBe(fresh);
    expect((await verb(world, ['dead', '--json'])).stdout).toBe('{"version":1,"deadLetters":[]}\n');
  });

  it('resend of an entry that may have landed says so before the typed yes, even when its stored error says nothing went out', async () => {
    const world = temporaryStateRoot();
    deadEntry(world, 'send-dead-doubt', 'unknown', ['queued']);
    const file = queueEntryFile(world.stateRoot, world.identity, 'send-dead-doubt');
    const read = readQueueEntry(world.stateRoot, world.identity, 'send-dead-doubt');
    if (!read.ok) throw new Error(read.reason);
    writeStateFile(file, { ...read.value, mayHaveLanded: true, error: { kind: 'rejected', message: 'refused', unsupported: false, retryable: false, sentBeforeError: false } });

    const listed = await verb(world, ['dead']);
    expect(listed.stdout).toContain(' may have landed (refused)');
    const resent = await answered(world, ['resend', 'send-dead-doubt'], 'yes');
    expect(resent.code).toBe(0);
    expect(resent.stdout).toContain('bots: an earlier try of part 1 may have landed, so a resend may post it a second time\n');
    expect(resent.stdout.indexOf('may post it a second time')).toBeLessThan(resent.stdout.indexOf('resent as'));
    expect(listQueueEntries(world.stateRoot, world.identity)).toHaveLength(2);
  });

  it('resend of a file part queues its fallback text naming the link and no upload, after the typed yes', async () => {
    const world = temporaryStateRoot();
    const folder = attachmentsFolder(world.stateRoot, world.identity);
    mkdirSync(folder, { recursive: true });
    const path = join(folder, 'report.txt');
    writeFileSync(path, 'report');
    const then = new Date(Date.now() - 2 * 3_600_000);
    const made = enqueueChannel({ stateRoot: world.stateRoot, identity: world.identity, key: 'send-dead-file', channel: 'telegram', conversationId: '81234567', text: 'The nightly report', rich: { kind: 'file', fallback: `The nightly report: ${path}`, path }, now: then });
    if (!made.ok) throw new Error(made.reason);
    writeStateFile(queueEntryFile(world.stateRoot, world.identity, 'send-dead-file'), {
      ...made.value.entry,
      state: 'unknown',
      nextAttemptAt: null,
      updatedAt: then.toISOString(),
      parts: [{ text: 'The nightly report', state: 'unknown', platformMessageIds: [], form: 'upload' }],
      error: { kind: 'transport-error', message: 'upload timed out', unsupported: false, retryable: false, sentBeforeError: true },
    });

    const resent = await answered(world, ['resend', 'send-dead-file'], 'yes');
    expect(resent.code).toBe(0);
    expect(resent.asked).toBe(1);
    const fresh = listQueueEntries(world.stateRoot, world.identity).find((entry) => entry.idempotencyKey.startsWith('resend-'));
    expect(fresh?.text).toBe(`The nightly report: ${path}`);
    expect(fresh?.rich).toBeUndefined();

    // The resend goes out as one plain message, and nothing is uploaded.
    const fake = fakeTransport();
    await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { telegram: fake }, only: fresh?.idempotencyKey });
    expect(fake.calls.filter((call) => call.op === 'send').map((call) => [call.intent?.kind, call.intent?.text, call.intent?.filePath])).toEqual([['text', `The nightly report: ${path}`, undefined]]);
  });

  it('dismiss closes a dead letter so it leaves the list, and refuses one that is not a dead letter', async () => {
    const world = temporaryStateRoot();
    deadEntry(world, 'send-dead-e', 'failed', ['queued']);

    const dismissed = await verb(world, ['dismiss', 'send-dead-e']);
    expect(dismissed).toMatchObject({ code: 0, stdout: 'bots: channel telegram: send-dead-e dismissed\n' });
    expect(JSON.parse((await verb(world, ['dead', '--json'])).stdout)).toEqual({ version: 1, deadLetters: [] });

    const again = await verb(world, ['dismiss', 'send-dead-e']);
    expect(again.code).toBe(4);
    expect(again.stderr).toBe('bots: queue-not-dead-letter: send-dead-e is dismissed\n');
    const resend = await answered(world, ['resend', 'send-dead-e'], 'yes');
    expect(resend.code).toBe(4);
    expect(resend.asked).toBe(0);
  });

  it('dismiss --older-than closes a pile after a typed yes, and a no closes nothing', async () => {
    const world = temporaryStateRoot();
    deadEntry(world, 'send-dead-p1', 'unknown');
    deadEntry(world, 'send-dead-p2', 'failed', ['queued']);

    const declined = await answered(world, ['dismiss', '--older-than', '1h'], 'no');
    expect(declined.code).toBe(4);
    expect(declined.stdout).toContain('bots: 2 dead letter(s) older than 1h, the oldest ');
    expect(JSON.parse((await verb(world, ['dead', '--json'])).stdout).deadLetters).toHaveLength(2);

    const closed = await answered(world, ['dismiss', '--older-than', '1h'], 'yes');
    expect(closed.code).toBe(0);
    expect(closed.stdout).toContain('bots: dismissed 2\n');
    expect(JSON.parse((await verb(world, ['dead', '--json'])).stdout)).toEqual({ version: 1, deadLetters: [] });

    const bad = await verb(world, ['dismiss', '--older-than', 'soon']);
    expect(bad.code).toBe(2);
  });

  it('dismiss --older-than closes only the entries its prompt counted', async () => {
    const world = temporaryStateRoot();
    deadEntry(world, 'send-dead-s1', 'unknown');
    // An entry that becomes a dead letter of that age while the operator reads the prompt.
    const closed = await answered(world, ['dismiss', '--older-than', '1h'], 'yes', () => deadEntry(world, 'send-dead-s2', 'failed', ['queued']));

    expect(closed.stdout).toContain('bots: 1 dead letter(s) older than 1h');
    expect(closed.stdout).toContain('bots: dismissed 1\n');
    expect((JSON.parse((await verb(world, ['dead', '--json'])).stdout) as { deadLetters: Array<{ key: string }> }).deadLetters.map((dead) => dead.key)).toEqual(['send-dead-s2']);
  });

  it('channel list names a Slack workspace that refused message metadata and the file to delete', async () => {
    const world = temporaryStateRoot();
    writeChannelConfig(world.stateRoot, world.identity, { schemaVersion: 1, channels: { slack: { secret: 'slack', enabled: true } } });
    const flag = slackNoMetadataFile(world.stateRoot, world.identity, 'slack');
    writeStateFile(flag, { schemaVersion: 1, error: 'invalid_metadata_format', at: '2026-12-13T08:00:00.000Z' });

    const text = await verb(world, ['list']);
    expect(text.stdout).toContain(`slack-no-metadata slack since 2026-12-13T08:00:00.000Z: unknown Slack sends cannot be looked up; once the Slack app accepts message metadata, delete ${flag}\n`);
    const json = JSON.parse((await verb(world, ['list', '--json'])).stdout) as { slackNoMetadata?: unknown };
    expect(json.slackNoMetadata).toEqual([{ secret: 'slack', since: '2026-12-13T08:00:00.000Z', error: 'invalid_metadata_format', file: flag }]);
  });

  it('dead prints the oldest 50 and says how many newer ones it left out', async () => {
    const world = temporaryStateRoot();
    for (let at = 0; at < 52; at += 1) deadEntry(world, `send-dead-cap${String(at).padStart(2, '0')}`, 'unknown');

    const text = await verb(world, ['dead']);
    const lines = text.stdout.trimEnd().split('\n');
    expect(lines).toHaveLength(51);
    expect(lines.at(-1)).toBe('and 2 newer dead letters; --json lists them all');
    expect(JSON.parse((await verb(world, ['dead', '--json'])).stdout).deadLetters).toHaveLength(52);
  });

  it('dismiss and resend refuse an argument that is not a queue key before they read anything', async () => {
    const world = temporaryStateRoot();
    const refused = await verb(world, ['dismiss', '../escape']);
    expect(refused.code).toBe(2);
    expect(refused.stderr).toContain('bots: channel dismiss takes a queue key: ../escape');
  });
});
