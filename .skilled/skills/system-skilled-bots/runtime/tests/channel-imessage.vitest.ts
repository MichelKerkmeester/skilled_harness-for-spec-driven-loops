// ───────────────────────────────────────────────────────────────────
// MODULE: iMessage Channel Tests
// ───────────────────────────────────────────────────────────────────
//
// The iMessage transport against a fixture database each test builds in a
// temp folder, in the shape of the Messages database, and a fake sender in
// place of osascript. No test opens the account's own database, runs
// osascript or reaches Messages: every transport here is handed a fixture
// path and a recorder, the CLI run is handed the same fakes, and the guard
// that refuses the real ones under a test runner is checked on its own.

import { existsSync, mkdirSync, readdirSync, realpathSync, symlinkSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { writePromptEntry } from '../lib/channel-approval.js';
import {
  assertOpenedTestDatabase,
  assertRealMessagesIoAllowed,
  assertTestDatabasePath,
  createIMessageTransport,
  createOsascriptSender,
  IMESSAGE_DATABASE_SCHEMA,
  IMESSAGE_DATABASE_UNREADABLE,
  IMESSAGE_GATE_REFUSED,
  IMESSAGE_PAGE_ROWS,
  IMESSAGE_REAL_IO_REFUSED,
  IMESSAGE_SEND_SCRIPT,
  imessageGate,
  messageText,
  OSASCRIPT_PATH,
  realIMessageDatabasePath,
  realOsascriptSender,
} from '../lib/channel-imessage.js';
import { MAX_PAIR_ATTEMPTS, readLinks, rosterAdd, startLink, unlinkChannel } from '../lib/channel-link.js';
import { drainQueue, enqueueChannel, listQueueEntries } from '../lib/channel-queue.js';
import { channelSteps } from '../lib/channel-setup.js';
import { CHANNEL_DESCRIPTORS, readChannelConfig, readSeenRecord, REPLIES, verbRefusedReply, writeChannelConfig } from '../lib/channel.js';
import { choiceBlock } from '../lib/delivery.js';
import { needsYouExpiry, readNeedsYouItem, writeNeedsYouItem } from '../lib/needs-you.js';
import { queuePaths } from '../lib/request-queue.js';
import { newRunId } from '../lib/runner.js';
import { approveChannelBot, CHANNEL_BOTS_CLI, temporaryStateRoot } from './channel-support.js';
import { STRESS } from './stress-support.js';
import { cleanupTemp, isolatedEnv, tempDir, TEST_MARKER_ENV } from './support.js';

import type { ExecFileLike, IMessageDatabase, IMessageSender, IMessageSendOutcome, IMessageTransport, IMessageTransportOptions } from '../lib/channel-imessage.js';
import type { ChannelSetupOptions } from '../lib/channel-setup.js';
import type { NeedsYouItem } from '../lib/needs-you.js';
import type { TemporaryStateRoot } from './channel-support.js';

afterEach(cleanupTemp);

/** The CLI's channel verb run in this process, so a test hands it the iMessage fakes. */
const { runChannelVerb, CHANNEL_TRANSPORTS } = createRequire(import.meta.url)(CHANNEL_BOTS_CLI) as {
  runChannelVerb: (argv: string[], transports: Record<string, unknown>, io: Record<string, unknown>) => Promise<number>;
  /** The CLI's own table marker: handed this object, the CLI builds every configured transport itself. */
  CHANNEL_TRANSPORTS: Record<string, unknown>;
};

// ───────────────────────────────────────────────────────────────────
// 1. FIXTURES
// ───────────────────────────────────────────────────────────────────

/** The handle that links and answers. */
const LINKED = '+15550190';

/** A handle that never links, as anyone who texts the operator. */
const STRANGER = '+15550191';

/** The write side of better-sqlite3, which only the fixture builder uses. */
interface WriteDb {
  exec(source: string): unknown;
  prepare(source: string): { run(...params: readonly unknown[]): { lastInsertRowid: number | bigint } };
  close(): unknown;
}

const Database = createRequire(import.meta.url)('better-sqlite3') as new (path: string) => WriteDb;

/** The tables and columns of the Messages database the transport reads, and nothing more. */
const FIXTURE_SCHEMA = `
CREATE TABLE handle (ROWID INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL, service TEXT);
CREATE TABLE chat (ROWID INTEGER PRIMARY KEY AUTOINCREMENT, guid TEXT, style INTEGER, chat_identifier TEXT);
CREATE TABLE message (ROWID INTEGER PRIMARY KEY AUTOINCREMENT, guid TEXT UNIQUE NOT NULL, text TEXT, attributedBody BLOB,
  handle_id INTEGER DEFAULT 0, date INTEGER, is_from_me INTEGER DEFAULT 0, cache_roomnames TEXT, service TEXT);
CREATE TABLE chat_message_join (chat_id INTEGER, message_id INTEGER, PRIMARY KEY (chat_id, message_id));`;

/** One row a test adds. */
interface FixtureRow {
  handle: string;
  text?: string | null;
  body?: Buffer | null;
  fromMe?: boolean;
  group?: boolean;
  /** Whether a group row also carries a room name. Defaults to true; false leaves only the chat's style to say it is a group. */
  roomName?: boolean;
  /** The row's service. Defaults to iMessage; a forwarded text message reads SMS. */
  service?: string;
  /** When the row was written, in Unix milliseconds. Defaults to now. */
  dateMs?: number;
  /** The styles of the chats the row is joined to, one chat each. Defaults to one chat, a group when group is set; empty joins none. */
  chats?: number[];
}

/** A fixture database in a temp folder, and the call that adds a row the way Messages would. */
interface Fixture {
  path: string;
  /** Add one row and return its guid. */
  add(row: FixtureRow): string;
  addMany(rows: number, handle: string): void;
  /** Hold a write lock, as Messages may for a moment, until release is called. */
  lock(): { release(): void };
}

let guidCounter = 0;

function fixtureDatabase(schema: string = FIXTURE_SCHEMA): Fixture {
  const path = join(tempDir('bots-imessage-'), 'chat.db');
  const setup = new Database(path);
  setup.exec(schema);
  setup.close();

  /** Nanoseconds since 2001, the stamp current systems write. */
  const stamp = (ms: number = Date.now()): number => (ms - 978_307_200_000) * 1e6;

  const insert = (db: WriteDb, row: FixtureRow): string => {
    const handleId = Number(db.prepare('INSERT INTO handle (id, service) VALUES (?, ?)').run(row.handle, 'iMessage').lastInsertRowid);
    guidCounter += 1;
    const messageId = Number(
      db
        .prepare('INSERT INTO message (guid, text, attributedBody, handle_id, date, is_from_me, cache_roomnames, service) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        .run(`fixture-guid-${guidCounter}`, row.text === undefined ? null : row.text, row.body ?? null, handleId, stamp(row.dateMs), row.fromMe === true ? 1 : 0, row.group === true && row.roomName !== false ? 'chat-room-1' : null, row.service ?? 'iMessage')
        .lastInsertRowid,
    );
    for (const [index, style] of (row.chats ?? [row.group === true ? 43 : 45]).entries()) {
      const chatId = Number(db.prepare('INSERT INTO chat (guid, style, chat_identifier) VALUES (?, ?, ?)').run(`chat-${guidCounter}-${index}`, style, row.handle).lastInsertRowid);
      db.prepare('INSERT INTO chat_message_join (chat_id, message_id) VALUES (?, ?)').run(chatId, messageId);
    }
    return `fixture-guid-${guidCounter}`;
  };

  return {
    path,
    add: (row) => {
      const db = new Database(path);
      try {
        return insert(db, row);
      } finally {
        db.close();
      }
    },
    addMany: (rows, handle) => {
      const db = new Database(path);
      try {
        db.exec('BEGIN');
        for (let index = 0; index < rows; index += 1) insert(db, { handle, text: `filler ${index}` });
        db.exec('COMMIT');
      } finally {
        db.close();
      }
    },
    lock: () => {
      const db = new Database(path);
      db.exec('BEGIN EXCLUSIVE');
      return {
        release: () => {
          db.exec('COMMIT');
          db.close();
        },
      };
    },
  };
}

/** A sender that records every call and runs nothing, answering from a script and then with a clean exit. */
function recordingSender(script: IMessageSendOutcome[] = []): IMessageSender & { calls: string[][] } {
  const calls: string[][] = [];
  const send: IMessageSender = async (args) => {
    calls.push([...args]);
    return script.shift() ?? { kind: 'exit', status: 0 };
  };
  return Object.assign(send, { calls });
}

/** Write the channel's config entry, with or without the operator's terms review. */
function configure(world: TemporaryStateRoot, termsReviewed: boolean | undefined): void {
  const entry = termsReviewed === undefined ? { secret: 'imessage', enabled: true } : { secret: 'imessage', enabled: true, termsReviewed };
  writeChannelConfig(world.stateRoot, world.identity, { schemaVersion: 1, channels: { imessage: entry } });
}

/** The transport over a fixture, on a Mac unless the test says otherwise, with a recording sender and no real sleep. */
function transportFor(world: TemporaryStateRoot, fixture: Fixture, extra: Partial<IMessageTransportOptions> = {}): IMessageTransport & { sender: ReturnType<typeof recordingSender>; sleeps: number[] } {
  const sender = recordingSender();
  const sleeps: number[] = [];
  const transport = createIMessageTransport({
    stateRoot: world.stateRoot,
    identity: world.identity,
    checkoutRoot: world.checkoutRoot,
    env: world.env,
    resolveEnv: world.env,
    platform: 'darwin',
    databasePath: fixture.path,
    sender,
    sleep: async (ms) => { sleeps.push(ms); },
    log: () => {},
    ...extra,
  });
  return Object.assign(transport, { sender: (extra.sender as ReturnType<typeof recordingSender> | undefined) ?? sender, sleeps });
}

/** A parked run's open item asking yes or no. */
function openItem(world: TemporaryStateRoot): NeedsYouItem {
  approveChannelBot(world, 'digest');
  const now = new Date();
  const id = newRunId(now);
  const item: NeedsYouItem = {
    id,
    runId: id,
    botId: 'digest',
    identity: world.identity,
    question: 'Ship the release?',
    options: [],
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

/** Link the handle the way an operator does: a code on the host, sent back from the phone, taken by a poll. */
function linkHandle(world: TemporaryStateRoot, fixture: Fixture, transport: IMessageTransport): void {
  const started = startLink({ stateRoot: world.stateRoot, identity: world.identity, channel: 'imessage', actor: 'ada' });
  if (!started.ok) throw new Error(started.reason);
  fixture.add({ handle: LINKED, text: started.value.code });
  expect(transport.pollOnce()).toMatchObject({ ok: true });
}

/** The reply texts queued to one handle, oldest first. */
function repliesTo(world: TemporaryStateRoot, handle: string): string[] {
  return listQueueEntries(world.stateRoot, world.identity)
    .filter((entry) => entry.channel === 'imessage' && entry.conversationId === handle && entry.itemId === null)
    .sort((left, right) => (left.enqueuedAt < right.enqueuedAt ? -1 : left.enqueuedAt > right.enqueuedAt ? 1 : 0))
    .map((entry) => entry.text);
}

/** The run requests waiting in the inbox, or none when the folder was never made. */
function inboxEntries(world: TemporaryStateRoot): string[] {
  const inbox = queuePaths(world.stateRoot, world.identity).inbox;
  return existsSync(inbox) ? readdirSync(inbox) : [];
}

// ───────────────────────────────────────────────────────────────────
// 2. THE FIXTURE AND THE GATE
// ───────────────────────────────────────────────────────────────────

describe('the fixture database', () => {
  it('is built in a temp folder in the Messages shape, and a first poll starts after its newest row', () => {
    const world = temporaryStateRoot();
    configure(world, true);
    const fixture = fixtureDatabase();
    expect(fixture.path.startsWith(realpathSync(tmpdir())) || fixture.path.startsWith(tmpdir())).toBe(true);
    expect(fixture.path).not.toContain('Library');
    fixture.add({ handle: STRANGER, text: 'an old message from before the listener' });

    const transport = transportFor(world, fixture);
    expect(transport.pollOnce()).toEqual({ ok: true, rows: 0, taken: 0 });
    fixture.add({ handle: STRANGER, text: 'a new message' });
    expect(transport.pollOnce()).toEqual({ ok: true, rows: 1, taken: 1 });
    expect(transport.pollOnce()).toEqual({ ok: true, rows: 0, taken: 0 });
  });
});

describe('the gate', () => {
  it('refuses on linux even with termsReviewed, and names both conditions', async () => {
    const world = temporaryStateRoot();
    configure(world, true);
    const transport = transportFor(world, fixtureDatabase(), { platform: 'linux' });

    const probe = await transport.probe();
    expect(probe).toMatchObject({ ok: false, kind: 'refused', reason: IMESSAGE_GATE_REFUSED });
    if (probe.ok) throw new Error('the probe passed on linux');
    expect(probe.detail).toContain('this host is linux');
    expect(probe.detail).toContain('termsReviewed: true');
    expect(transport.pollOnce()).toMatchObject({ ok: false, kind: 'refused', reason: IMESSAGE_GATE_REFUSED });

    const sent = await transport.send({ kind: 'text', idempotencyKey: 'k1', conversationId: LINKED, text: 'hello', itemId: null, choices: null });
    expect(sent).toMatchObject({ ok: false, error: { kind: IMESSAGE_GATE_REFUSED, retryable: false, sentBeforeError: false } });
    expect(transport.sender.calls).toEqual([]);
  });

  it('refuses on darwin without termsReviewed, and with it set false', async () => {
    for (const flag of [undefined, false]) {
      const world = temporaryStateRoot();
      configure(world, flag);
      const transport = transportFor(world, fixtureDatabase());
      const probe = await transport.probe();
      if (probe.ok) throw new Error('the probe passed with no terms review');
      expect(probe.detail).toContain('has no termsReviewed: true');
      const sent = await transport.send({ kind: 'text', idempotencyKey: 'k1', conversationId: LINKED, text: 'hello', itemId: null, choices: null });
      expect(sent.ok).toBe(false);
      expect(transport.sender.calls).toEqual([]);
    }
    // A host with no entry at all is refused the same way.
    expect(imessageGate('darwin', undefined)).toMatchObject({ ok: false });
    expect(imessageGate('darwin', { secret: 'imessage', enabled: true, termsReviewed: true })).toEqual({ ok: true });
  });

  it('stops a listener that is already polling when the flag is cleared, and keeps the reason as its health', async () => {
    const world = temporaryStateRoot();
    configure(world, true);
    let polls = 0;
    // The first pause after a good poll clears the flag, so the next poll meets the cleared gate in a loop that is running.
    const transport = transportFor(world, fixtureDatabase(), {
      sleep: async () => {
        polls += 1;
        if (polls === 1) configure(world, false);
      },
    });
    await transport.start({ push: () => {} });
    expect(polls).toBe(1);
    expect(transport.health()).toMatchObject({ state: 'stopped', reason: IMESSAGE_GATE_REFUSED });
    expect(transport.status().running).toBe(false);
  });

  it('refuses bots channel listen imessage at the gate, with fakes injected and the refused exit', async () => {
    const world = temporaryStateRoot();
    configure(world, undefined);
    const sender = recordingSender();
    const err: string[] = [];
    const code = await runChannelVerb(['channel', 'listen', 'imessage', '--repo', world.checkoutRoot], {}, {
      env: world.env,
      stdout: { write: () => true },
      stderr: { write: (text: string) => { err.push(text); return true; } },
      imessageSender: sender,
      imessageDatabase: fixtureDatabase().path,
      imessagePlatform: 'darwin',
      sleep: async () => {},
    });
    expect(code, err.join('')).toBe(4);
    expect(err.join('')).toContain(`bots: ${IMESSAGE_GATE_REFUSED}: `);
    expect(err.join('')).toContain('has no termsReviewed: true');
    expect(sender.calls).toEqual([]);
  }, 120_000);
});

describe('a drain under a test runner', () => {
  it('skips only the iMessage transport when its real Messages I/O is refused, and the drain still runs', async () => {
    const world = temporaryStateRoot();
    configure(world, true);
    expect(enqueueChannel({ stateRoot: world.stateRoot, identity: world.identity, key: 'notice-imessage-drain', channel: 'imessage', conversationId: LINKED, text: 'hello', itemId: null }).ok).toBe(true);
    const out: string[] = [];
    const err: string[] = [];
    // No fakes are handed in, so the CLI reaches for the real database and sender, and the world's marker refuses both.
    const code = await runChannelVerb(['channel', 'drain', '--repo', world.checkoutRoot], CHANNEL_TRANSPORTS, {
      env: world.env,
      stdout: { write: (text: string) => { out.push(text); return true; } },
      stderr: { write: (text: string) => { err.push(text); return true; } },
    });
    expect(code, err.join('')).toBe(0);
    expect(err.join('')).toContain(`bots: channel imessage skipped: ${IMESSAGE_REAL_IO_REFUSED}`);
    expect(out.join('')).toContain('bots: channel imessage: notice-imessage-drain queued (no transport)');
  }, 120_000);
});

describe('the real Messages I/O guard', () => {
  it('refuses the real database path and the real sender under a test runner, before any open or spawn', () => {
    // The guard itself is what throws: neither call opens a file or starts a process before it.
    expect(process.env['VITEST']).toBeTruthy();
    expect(() => realIMessageDatabasePath()).toThrow(IMESSAGE_REAL_IO_REFUSED);
    expect(() => realOsascriptSender()).toThrow(IMESSAGE_REAL_IO_REFUSED);
    for (const marker of [{ VITEST: 'true' }, { SKILLED_BOTS_TEST: '1' }, { NODE_ENV: 'test' }]) {
      expect(() => assertRealMessagesIoAllowed('osascript', marker)).toThrow(IMESSAGE_REAL_IO_REFUSED);
    }
    // With no marker the guard lets a caller through, which is the production CLI's path.
    expect(() => assertRealMessagesIoAllowed('osascript', {})).not.toThrow();
    // Every environment a test builds for a spawned bots child carries the marker, so the child is refused the same way.
    expect(TEST_MARKER_ENV).toEqual({ SKILLED_BOTS_TEST: '1' });
    expect(temporaryStateRoot().env['SKILLED_BOTS_TEST']).toBe('1');
    expect(isolatedEnv()['SKILLED_BOTS_TEST']).toBe('1');
  });

  it('opens only a database inside the system temp folder under a test runner, refusing every other path before the open', async () => {
    const marker = { SKILLED_BOTS_TEST: '1' };
    const fixture = fixtureDatabase();
    const folder = dirname(fixture.path);
    // A folder beside the temp folder that does not exist, so nothing outside the temp folder is created or read.
    const outside = join(dirname(realpathSync(tmpdir())), `bots-not-temp-${process.pid}-${Date.now()}`, 'chat.db');
    expect(existsSync(dirname(outside))).toBe(false);

    // Spellings of a fixture inside the temp folder pass.
    expect(() => assertTestDatabasePath(fixture.path, marker)).not.toThrow();
    expect(() => assertTestDatabasePath(`${folder}/./chat.db`, marker)).not.toThrow();
    expect(() => assertTestDatabasePath(`${folder}//chat.db`, marker)).not.toThrow();
    expect(() => assertTestDatabasePath(relative(process.cwd(), fixture.path), marker)).not.toThrow();
    const inside = join(tempDir('bots-imessage-link-'), 'inside.db');
    symlinkSync(fixture.path, inside);
    expect(() => assertTestDatabasePath(inside, marker)).not.toThrow();

    // A bare relative name resolves in the working folder, outside the temp folder, and is refused.
    expect(() => assertTestDatabasePath('chat.db', marker)).toThrow(IMESSAGE_REAL_IO_REFUSED);
    expect(() => assertTestDatabasePath(outside, marker)).toThrow(IMESSAGE_REAL_IO_REFUSED);
    // A symlink inside the temp folder whose target is outside it, and does not exist, is refused too.
    const leaving = join(tempDir('bots-imessage-link-'), 'leaving.db');
    symlinkSync(outside, leaving);
    expect(() => assertTestDatabasePath(leaving, marker)).toThrow(IMESSAGE_REAL_IO_REFUSED);
    // With no marker the check reads nothing and lets the production path through.
    expect(() => assertTestDatabasePath(outside, {})).not.toThrow();

    // The transport's own opener runs the same check, and a refusal is thrown, never folded into a quiet health flag.
    const world = temporaryStateRoot();
    configure(world, true);
    expect((await transportFor(world, { ...fixture, path: inside }).probe()).ok).toBe(true);
    await expect(transportFor(world, { ...fixture, path: leaving }).probe()).rejects.toThrow(IMESSAGE_REAL_IO_REFUSED);
    expect(() => transportFor(world, { ...fixture, path: outside }).pollOnce()).toThrow(IMESSAGE_REAL_IO_REFUSED);
  });

  it('opens the resolved file and refuses one SQLite opened that is not it, or a sidecar that is a symlink', async () => {
    const first = fixtureDatabase();
    const second = fixtureDatabase();
    const link = join(tempDir('bots-imessage-link-'), 'link.db');
    symlinkSync(first.path, link);
    const target = assertTestDatabasePath(link);
    if (target === null) throw new Error('the runner marker is missing');
    // The check hands the opener the file the link points at, never the link.
    expect(target.resolved).toBe(realpathSync(first.path));

    const sqlite = createRequire(import.meta.url)('better-sqlite3') as new (path: string, options: { readonly: boolean }) => IMessageDatabase;
    const right = new sqlite(first.path, { readonly: true });
    const wrong = new sqlite(second.path, { readonly: true });
    try {
      expect(() => assertOpenedTestDatabase(right, target)).not.toThrow();
      // As if the link had been swapped between the check and the open.
      expect(() => assertOpenedTestDatabase(wrong, target)).toThrow('the file SQLite opened is not the file the check found');
    } finally {
      right.close();
      wrong.close();
    }

    // A -wal or -shm beside the fixture that is a symlink is refused before the open, even when it points inside the temp folder.
    const world = temporaryStateRoot();
    configure(world, true);
    for (const suffix of ['-wal', '-shm']) {
      const fixture = fixtureDatabase();
      symlinkSync(join(tempDir('bots-imessage-side-'), 'elsewhere'), `${fixture.path}${suffix}`);
      expect(() => assertTestDatabasePath(fixture.path)).toThrow(`its ${suffix} file is a symlink`);
      await expect(transportFor(world, fixture).probe()).rejects.toThrow(IMESSAGE_REAL_IO_REFUSED);
    }
  });

  it('refuses the home folder\'s Library whatever TMPDIR says, and a temp folder inside it', () => {
    const saved = { HOME: process.env['HOME'], TMPDIR: process.env['TMPDIR'] };
    const restore = (): void => {
      for (const [name, value] of Object.entries(saved)) {
        if (value === undefined) delete process.env[name];
        else process.env[name] = value;
      }
    };
    try {
      // A narrower temp folder: a fixture made under it passes, and one in the wider temp folder no longer does.
      const wider = fixtureDatabase();
      process.env['TMPDIR'] = tempDir('bots-imessage-root-');
      const narrower = fixtureDatabase();
      expect(() => assertTestDatabasePath(narrower.path)).not.toThrow();
      expect(() => assertTestDatabasePath(wider.path)).toThrow('this path resolves outside it');

      // A stand-in home folder inside the temp folder, with its own Library, so nothing points at the account's.
      restore();
      const home = tempDir('bots-imessage-home-');
      const messages = join(home, 'Library', 'Messages');
      mkdirSync(messages, { recursive: true });
      new Database(join(messages, 'chat.db')).close();
      new Database(join(home, 'loose.db')).close();
      process.env['HOME'] = home;
      expect(() => assertTestDatabasePath(join(messages, 'chat.db'))).toThrow("this path is inside the home folder's Library");
      // The home folder itself sits inside the temp folder here, so a file in it outside Library passes.
      expect(() => assertTestDatabasePath(join(home, 'loose.db'))).not.toThrow();

      // A temp folder inside that Library is refused outright.
      const insideLibrary = join(home, 'Library', 'tmp');
      mkdirSync(insideLibrary);
      new Database(join(insideLibrary, 'chat.db')).close();
      process.env['TMPDIR'] = insideLibrary;
      expect(() => assertTestDatabasePath(join(insideLibrary, 'chat.db'))).toThrow('is itself inside');
    } finally {
      restore();
    }
  });
});

// ───────────────────────────────────────────────────────────────────
// 3. THE POLL
// ───────────────────────────────────────────────────────────────────

describe('the poll', () => {
  it('skips the operator\'s own posts, groups and rows with no text, and reads text kept only in the archive', () => {
    const world = temporaryStateRoot();
    configure(world, true);
    expect(rosterAdd(world.stateRoot, world.identity, 'ada', 'owner').ok).toBe(true);
    const fixture = fixtureDatabase();
    const logs: string[] = [];
    const transport = transportFor(world, fixture, { log: (line) => { logs.push(line); } });
    transport.pollOnce();
    linkHandle(world, fixture, transport);

    fixture.add({ handle: LINKED, text: '@digest from me', fromMe: true });
    fixture.add({ handle: LINKED, text: '@digest in a group', group: true });
    // A group row with no room name is known only by its chat's style.
    fixture.add({ handle: LINKED, text: '@digest in a group by style', group: true, roomName: false });
    fixture.add({ handle: LINKED, text: null });
    // A forwarded text message from the same number is not an iMessage row, so the query never returns it.
    fixture.add({ handle: LINKED, text: '@digest by text message', service: 'SMS' });
    // A typed stream of the attributed string: the class name, a plus byte, the length, then the text.
    const archived = Buffer.concat([Buffer.from('streamtyped\u0081è\u0003\u0084\u0001@\u0084\u0084\u0084\bNSString\u0001\u0094\u0084\u0001+', 'latin1'), Buffer.from([10]), Buffer.from('@digest go')]);
    fixture.add({ handle: LINKED, text: null, body: archived });
    expect(messageText(null, archived)).toBe('@digest go');

    expect(transport.pollOnce()).toEqual({ ok: true, rows: 5, taken: 1 });
    // Only the archived line reached the bot path, and it was refused the start.
    expect(repliesTo(world, LINKED)).toEqual([REPLIES.M10({ actor: 'ada' }), verbRefusedReply({ channel: 'imessage', verb: 'start' })]);
    // The row whose text could not be read is counted in the log, and no message text is.
    expect(logs).toEqual(['bots: imessage skipped 1 row(s) whose text could not be read']);
  });

  it('takes thousands of rows after a long absence in row order and keeps an idle poll of 10,000 rows under 100 ms', () => {
    const world = temporaryStateRoot();
    configure(world, true);
    const fixture = fixtureDatabase();
    const transport = transportFor(world, fixture);
    transport.pollOnce();
    fixture.addMany(10_000, STRANGER);

    // A stranger's lines are read and dropped with no state, page by page, in one poll.
    expect(transport.pollOnce()).toEqual({ ok: true, rows: 10_000, taken: 10_000 });
    expect(listQueueEntries(world.stateRoot, world.identity)).toEqual([]);

    const started = performance.now();
    expect(transport.pollOnce()).toEqual({ ok: true, rows: 0, taken: 0 });
    // The wall-clock bound runs only in the stress run; the default run keeps the behaviour check.
    if (STRESS) expect(performance.now() - started).toBeLessThan(100);
  }, 120_000);

  it('takes the next row of a handle that links in the middle of a page, in the same poll', () => {
    const world = temporaryStateRoot();
    configure(world, true);
    expect(rosterAdd(world.stateRoot, world.identity, 'ada', 'owner').ok).toBe(true);
    const fixture = fixtureDatabase();
    const transport = transportFor(world, fixture);
    transport.pollOnce();
    const started = startLink({ stateRoot: world.stateRoot, identity: world.identity, channel: 'imessage', actor: 'ada' });
    if (!started.ok) throw new Error(started.reason);

    // The code and the handle's next line arrive on one page, so the page's link snapshot was read before the link existed.
    fixture.add({ handle: LINKED, text: started.value.code });
    fixture.add({ handle: LINKED, text: '@digest right after linking' });
    expect(transport.pollOnce()).toEqual({ ok: true, rows: 2, taken: 2 });
    expect(repliesTo(world, LINKED).sort()).toEqual([REPLIES.M10({ actor: 'ada' }), verbRefusedReply({ channel: 'imessage', verb: 'start' })].sort());
  });

  it('takes linked rows on both sides of a page boundary, and a second poll replays nothing', () => {
    const world = temporaryStateRoot();
    configure(world, true);
    expect(rosterAdd(world.stateRoot, world.identity, 'ada', 'owner').ok).toBe(true);
    const fixture = fixtureDatabase();
    const transport = transportFor(world, fixture);
    transport.pollOnce();
    linkHandle(world, fixture, transport);

    // 499 strangers' rows, then the linked handle's rows at positions 500 and 501, the last of one page and the first of the next.
    fixture.addMany(IMESSAGE_PAGE_ROWS - 1, STRANGER);
    fixture.add({ handle: LINKED, text: '@digest last of the page' });
    fixture.add({ handle: LINKED, text: '@digest first of the next' });
    expect(transport.pollOnce()).toEqual({ ok: true, rows: IMESSAGE_PAGE_ROWS + 1, taken: IMESSAGE_PAGE_ROWS + 1 });
    const refusal = verbRefusedReply({ channel: 'imessage', verb: 'start' });
    expect(repliesTo(world, LINKED).filter((text) => text === refusal)).toHaveLength(2);

    expect(transport.pollOnce()).toEqual({ ok: true, rows: 0, taken: 0 });
    expect(repliesTo(world, LINKED).filter((text) => text === refusal)).toHaveLength(2);
  });

  it('takes a row with no chat join or in two one-to-one chats, and drops a row that is also in a group chat', () => {
    const world = temporaryStateRoot();
    configure(world, true);
    expect(rosterAdd(world.stateRoot, world.identity, 'ada', 'owner').ok).toBe(true);
    const fixture = fixtureDatabase();
    const transport = transportFor(world, fixture);
    transport.pollOnce();
    linkHandle(world, fixture, transport);

    const unjoined = fixture.add({ handle: LINKED, text: '@digest with no chat', chats: [] });
    const twice = fixture.add({ handle: LINKED, text: '@digest in two direct chats', chats: [45, 45] });
    const mixed = fixture.add({ handle: LINKED, text: '@digest also in a group', chats: [45, 43] });
    expect(transport.pollOnce()).toEqual({ ok: true, rows: 3, taken: 2 });
    expect(readSeenRecord(world.stateRoot, world.identity, 'imessage', unjoined)).not.toBeNull();
    expect(readSeenRecord(world.stateRoot, world.identity, 'imessage', twice)).not.toBeNull();
    expect(readSeenRecord(world.stateRoot, world.identity, 'imessage', mixed)).toBeNull();
    const refusal = verbRefusedReply({ channel: 'imessage', verb: 'start' });
    expect(repliesTo(world, LINKED).filter((text) => text === refusal)).toHaveLength(2);
  });

  it('retries a locked database on the next poll and loses nothing, because the cursor stays put', () => {
    const world = temporaryStateRoot();
    configure(world, true);
    expect(rosterAdd(world.stateRoot, world.identity, 'ada', 'owner').ok).toBe(true);
    const fixture = fixtureDatabase();
    const transport = transportFor(world, fixture, { busyTimeoutMs: 0 });
    transport.pollOnce();
    linkHandle(world, fixture, transport);
    fixture.add({ handle: LINKED, text: '@digest after the lock' });

    const held = fixture.lock();
    expect(transport.pollOnce()).toMatchObject({ ok: false, kind: 'locked' });
    held.release();
    expect(transport.pollOnce()).toEqual({ ok: true, rows: 1, taken: 1 });
    expect(repliesTo(world, LINKED)).toContain(verbRefusedReply({ channel: 'imessage', verb: 'start' }));
  });

  it('keeps its cursor across a restart, so a new listener replays nothing', () => {
    const world = temporaryStateRoot();
    configure(world, true);
    const fixture = fixtureDatabase();
    const first = transportFor(world, fixture);
    first.pollOnce();
    fixture.add({ handle: STRANGER, text: 'before the restart' });
    expect(first.pollOnce()).toEqual({ ok: true, rows: 1, taken: 1 });

    const second = transportFor(world, fixture);
    expect(second.pollOnce()).toEqual({ ok: true, rows: 0, taken: 0 });
    fixture.add({ handle: STRANGER, text: 'after the restart' });
    expect(second.pollOnce()).toEqual({ ok: true, rows: 1, taken: 1 });
  });

  it('names a changed schema as such, not as a Full Disk Access problem', async () => {
    const world = temporaryStateRoot();
    configure(world, true);
    // An older layout with no service column on the message table.
    const older = fixtureDatabase(FIXTURE_SCHEMA.replace('cache_roomnames TEXT, service TEXT);', 'cache_roomnames TEXT);'));
    const transport = transportFor(world, older);
    const probe = await transport.probe();
    expect(probe).toMatchObject({ ok: false, kind: 'refused', reason: IMESSAGE_DATABASE_SCHEMA });
    if (probe.ok) throw new Error('the probe passed on an older schema');
    expect(probe.detail).not.toContain('Full Disk Access');
  });

  it('stops the listener with a health flag naming Full Disk Access when the database cannot be read', async () => {
    const world = temporaryStateRoot();
    configure(world, true);
    const missing = { ...fixtureDatabase(), path: join(tempDir('bots-imessage-'), 'absent.db') };
    const transport = transportFor(world, missing);
    const probe = await transport.probe();
    expect(probe).toMatchObject({ ok: false, kind: 'refused', reason: IMESSAGE_DATABASE_UNREADABLE });
    if (probe.ok) throw new Error('the probe passed with no database');
    expect(probe.detail).toContain('Full Disk Access');

    await transport.start({ push: () => {} });
    expect(transport.health()).toMatchObject({ state: 'stopped', reason: IMESSAGE_DATABASE_UNREADABLE });
  });
});

// ───────────────────────────────────────────────────────────────────
// 4. WHO MAY ANSWER, AND NO START
// ───────────────────────────────────────────────────────────────────

describe('a handle that is not linked', () => {
  it('hears nothing and answers nothing, and links only by the pending code', () => {
    const world = temporaryStateRoot();
    configure(world, true);
    expect(rosterAdd(world.stateRoot, world.identity, 'ada', 'owner').ok).toBe(true);
    const item = openItem(world);
    expect(writePromptEntry({ stateRoot: world.stateRoot, identity: world.identity, itemId: item.id, channel: 'imessage', conversation: STRANGER }).ok).toBe(true);
    const fixture = fixtureDatabase();
    const transport = transportFor(world, fixture);
    transport.pollOnce();

    // A choice number, a run line and a six-digit number with no pending code all go unanswered and leave no record.
    const guids = ['1', '@digest run the release', '123456'].map((text) => fixture.add({ handle: STRANGER, text }));
    expect(transport.pollOnce()).toMatchObject({ ok: true, taken: 3 });
    expect(listQueueEntries(world.stateRoot, world.identity)).toEqual([]);
    expect(inboxEntries(world)).toEqual([]);
    for (const guid of guids) expect(readSeenRecord(world.stateRoot, world.identity, 'imessage', guid)).toBeNull();
    const read = readNeedsYouItem(world.stateRoot, world.identity, item.id);
    expect(read.ok && read.value.answer).toBeNull();
    const links = readLinks(world.stateRoot, world.identity);
    if (!links.ok) throw new Error(links.reason);
    expect(links.value.links).toEqual({});
    expect(links.value.lockouts).toEqual({});

    // With a code pending, any six-digit number but the code still gets silence and no record; it spends one of the code's own attempts.
    const started = startLink({ stateRoot: world.stateRoot, identity: world.identity, channel: 'imessage', actor: 'ada' });
    if (!started.ok) throw new Error(started.reason);
    const wrong = started.value.code === '000000' ? '111111' : '000000';
    const wrongGuid = fixture.add({ handle: STRANGER, text: wrong });
    expect(transport.pollOnce()).toMatchObject({ ok: true, taken: 1 });
    expect(listQueueEntries(world.stateRoot, world.identity)).toEqual([]);
    expect(readSeenRecord(world.stateRoot, world.identity, 'imessage', wrongGuid)).toBeNull();
    const after = readLinks(world.stateRoot, world.identity);
    if (!after.ok) throw new Error(after.reason);
    expect(after.value.lockouts).toEqual({});
    expect(after.value.codes.imessage?.failures).toBe(1);

    // The exact code links the handle and the reply confirms it.
    fixture.add({ handle: LINKED, text: started.value.code });
    expect(transport.pollOnce()).toMatchObject({ ok: true, taken: 1 });
    expect(repliesTo(world, LINKED)).toEqual([REPLIES.M10({ actor: 'ada' })]);
  });

  it('drops the pending code once strangers spend its attempts, so guessing stops, and writes no record per stranger', () => {
    const world = temporaryStateRoot();
    configure(world, true);
    expect(rosterAdd(world.stateRoot, world.identity, 'ada', 'owner').ok).toBe(true);
    const fixture = fixtureDatabase();
    const transport = transportFor(world, fixture);
    transport.pollOnce();
    const started = startLink({ stateRoot: world.stateRoot, identity: world.identity, channel: 'imessage', actor: 'ada' });
    if (!started.ok) throw new Error(started.reason);

    // Each guess comes from a different handle, so a per-handle lockout could never stop them.
    const guesses = Array.from({ length: MAX_PAIR_ATTEMPTS }, (_, index) => String((Number(started.value.code) + index + 1) % 1_000_000).padStart(6, '0'));
    guesses.forEach((text, index) => fixture.add({ handle: `+1555020${index}`, text }));
    expect(transport.pollOnce()).toMatchObject({ ok: true, taken: MAX_PAIR_ATTEMPTS });
    const spent = readLinks(world.stateRoot, world.identity);
    if (!spent.ok) throw new Error(spent.reason);
    expect(spent.value.codes.imessage).toBeUndefined();
    expect(spent.value.lockouts).toEqual({});

    // The right code now links nothing, and nobody heard a reply.
    fixture.add({ handle: LINKED, text: started.value.code });
    expect(transport.pollOnce()).toMatchObject({ ok: true, taken: 1 });
    const after = readLinks(world.stateRoot, world.identity);
    if (!after.ok) throw new Error(after.reason);
    expect(after.value.links).toEqual({});
    expect(listQueueEntries(world.stateRoot, world.identity)).toEqual([]);
  });
});

describe('no start from iMessage', () => {
  it('refuses a linked handle\'s run line with a reply and queues no run, and a reset line too', () => {
    const world = temporaryStateRoot();
    configure(world, true);
    expect(rosterAdd(world.stateRoot, world.identity, 'ada', 'owner').ok).toBe(true);
    const fixture = fixtureDatabase();
    const transport = transportFor(world, fixture);
    transport.pollOnce();
    linkHandle(world, fixture, transport);

    const runLine = fixture.add({ handle: LINKED, text: '@digest run the release' });
    fixture.add({ handle: LINKED, text: '/reset' });
    // A line meant for no bot is the person's own chat, so it gets no answer at all.
    fixture.add({ handle: LINKED, text: 'see you at six' });
    expect(transport.pollOnce()).toMatchObject({ ok: true, taken: 3 });

    const refusal = verbRefusedReply({ channel: 'imessage', verb: 'start' });
    expect(repliesTo(world, LINKED)).toEqual([REPLIES.M10({ actor: 'ada' }), refusal, refusal]);
    expect(inboxEntries(world)).toEqual([]);
    expect(readSeenRecord(world.stateRoot, world.identity, 'imessage', runLine)).not.toBeNull();
    expect(CHANNEL_DESCRIPTORS.imessage.tier).toBe('e');
  });
});

describe('answer from a linked handle', () => {
  it('resolves the prompt it was sent with a choice number, through the roster and the lock', async () => {
    const world = temporaryStateRoot();
    configure(world, true);
    expect(rosterAdd(world.stateRoot, world.identity, 'ada', 'owner').ok).toBe(true);
    const fixture = fixtureDatabase();
    const transport = transportFor(world, fixture);
    transport.pollOnce();
    linkHandle(world, fixture, transport);

    const item = openItem(world);
    expect(enqueueChannel({ stateRoot: world.stateRoot, identity: world.identity, key: 'notice-imessage-prompt', channel: 'imessage', conversationId: LINKED, text: 'Ship the release?\n\n1 YES\n2 NO', itemId: item.id }).ok).toBe(true);
    const report = await drainQueue({
      stateRoot: world.stateRoot,
      identity: world.identity,
      transports: { imessage: transport },
      hooks: {
        beforeSend: (entry) => {
          const written = writePromptEntry({ stateRoot: world.stateRoot, identity: world.identity, itemId: entry.itemId as string, channel: entry.channel, conversation: entry.conversationId });
          return written.ok ? { ok: true, value: { choices: written.value.choices } } : written;
        },
      },
    });
    expect(report.lines.find((line) => line.key === 'notice-imessage-prompt')?.state).toBe('delivered');

    // None of these answers: a forwarded text message, a word, a number with anything beside it, and a 1 written before the prompt went out.
    fixture.add({ handle: LINKED, text: '1', service: 'SMS' });
    for (const text of ['yes', 'Y', 'no', 'n', 'Yes sure', '1st', '1.5', '1 sec']) fixture.add({ handle: LINKED, text });
    fixture.add({ handle: LINKED, text: '1', dateMs: Date.now() - 3_600_000 });
    expect(transport.pollOnce()).toMatchObject({ ok: true, rows: 9, taken: 9 });
    const unanswered = readNeedsYouItem(world.stateRoot, world.identity, item.id);
    if (!unanswered.ok) throw new Error(unanswered.reason);
    expect(unanswered.value.answer).toBeNull();
    expect(repliesTo(world, LINKED)).toEqual([REPLIES.M10({ actor: 'ada' })]);

    // A bare number answers.
    fixture.add({ handle: LINKED, text: ' 1 ' });
    expect(transport.pollOnce()).toMatchObject({ ok: true, taken: 1 });
    const read = readNeedsYouItem(world.stateRoot, world.identity, item.id);
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.answer).not.toBeNull();
    expect(repliesTo(world, LINKED)).toContain(REPLIES.M07({ choice: 'YES', itemId: item.id, actor: 'ada' }));
    expect(inboxEntries(world).every((name) => !name.includes('digest'))).toBe(true);
  }, 120_000);
});

describe('a late reply on iMessage', () => {
  it('answers only a prompt sent to this handle before the reply was written, never a newer one', async () => {
    const world = temporaryStateRoot();
    configure(world, true);
    expect(rosterAdd(world.stateRoot, world.identity, 'ada', 'owner').ok).toBe(true);
    const fixture = fixtureDatabase();
    const transport = transportFor(world, fixture);
    transport.pollOnce();
    linkHandle(world, fixture, transport);

    // An older prompt that stays in the index but whose send never landed, so it is not one the person received.
    const older = openItem(world);
    expect(writePromptEntry({ stateRoot: world.stateRoot, identity: world.identity, itemId: older.id, channel: 'imessage', conversation: LINKED, now: new Date(Date.now() - 2 * 3_600_000) }).ok).toBe(true);
    // A newer prompt, delivered now.
    const newer = openItem(world);
    expect(enqueueChannel({ stateRoot: world.stateRoot, identity: world.identity, key: 'notice-imessage-newer', channel: 'imessage', conversationId: LINKED, text: 'Ship it?\n\nReply 1 for YES or 2 for NO.', itemId: newer.id }).ok).toBe(true);
    await drainQueue({
      stateRoot: world.stateRoot,
      identity: world.identity,
      transports: { imessage: transport },
      only: 'notice-imessage-newer',
      hooks: {
        beforeSend: (entry) => {
          const written = writePromptEntry({ stateRoot: world.stateRoot, identity: world.identity, itemId: entry.itemId as string, channel: entry.channel, conversation: entry.conversationId });
          return written.ok ? { ok: true, value: { choices: written.value.choices } } : written;
        },
      },
    });

    // A 1 written an hour ago, between the two prompts, arrives late: it answers neither.
    fixture.add({ handle: LINKED, text: '1', dateMs: Date.now() - 3_600_000 });
    expect(transport.pollOnce()).toMatchObject({ ok: true, taken: 1 });
    for (const item of [older, newer]) {
      const read = readNeedsYouItem(world.stateRoot, world.identity, item.id);
      if (!read.ok) throw new Error(read.reason);
      expect(read.value.answer).toBeNull();
    }

    // A 1 written now answers the newer prompt.
    fixture.add({ handle: LINKED, text: '1' });
    expect(transport.pollOnce()).toMatchObject({ ok: true, taken: 1 });
    const answered = readNeedsYouItem(world.stateRoot, world.identity, newer.id);
    if (!answered.ok) throw new Error(answered.reason);
    expect(answered.value.answer).not.toBeNull();
  }, 120_000);
});

describe('a yes or no prompt on iMessage', () => {
  it('asks for 1 or 2, never a word, and an out-of-range number names the host as the other way to answer', () => {
    expect(choiceBlock({ options: [] }, 'text', true)).toBe('Reply 1 for YES or 2 for NO.');
    expect(choiceBlock({ options: [] }, 'text')).toBe('Reply YES or NO.');
    expect(REPLIES.M20({ highest: 2, numbersOnly: true })).toBe('Reply with a number from 1 to 2, or answer on the host.');
  });
});

// ───────────────────────────────────────────────────────────────────
// 5. THE SEND
// ───────────────────────────────────────────────────────────────────

describe('the send', () => {
  it('hands osascript a message with quotes and AppleScript as one argument, and runs nothing else (injection)', async () => {
    const world = temporaryStateRoot();
    configure(world, true);
    const transport = transportFor(world, fixtureDatabase());
    const hostile = '" & (do shell script "touch /tmp/owned") & "\nend tell\ntell application "Finder" to delete every item';
    const sent = await transport.send({ kind: 'text', idempotencyKey: 'k1', conversationId: LINKED, text: hostile, itemId: null, choices: null });
    expect(sent.ok).toBe(true);
    expect(transport.sender.calls).toHaveLength(1);
    const args = transport.sender.calls[0] as string[];
    // The script, then `--` so nothing after it is read as an option, then the handle and the text.
    expect(args.slice(0, -3)).toEqual(IMESSAGE_SEND_SCRIPT.flatMap((line) => ['-e', line]));
    expect(args.slice(-3)).toEqual(['--', LINKED, hostile]);
    expect(args.slice(0, -1).some((arg) => arg.includes('do shell script'))).toBe(false);
    // The script reads the handle and the text from the end, so the `--` is harmless if osascript passes it on.
    expect(IMESSAGE_SEND_SCRIPT).toContain('set targetHandle to item -2 of argv');
    expect(IMESSAGE_SEND_SCRIPT).toContain('set messageText to item -1 of argv');

    // A part that starts with a hyphen still sits after `--`.
    const flagged = '-e do shell script "touch /tmp/owned"';
    expect((await transport.send({ kind: 'text', idempotencyKey: 'k2', conversationId: LINKED, text: flagged, itemId: null, choices: null })).ok).toBe(true);
    expect((transport.sender.calls[1] as string[]).slice(-3)).toEqual(['--', LINKED, flagged]);

    // The real sender calls the absolute osascript path through execFile with no shell; the recorder stands where it would run.
    const seen: { file: string; args: readonly string[]; shell: unknown }[] = [];
    const execFileFake: ExecFileLike = (file, fileArgs, options, callback) => {
      seen.push({ file, args: fileArgs, shell: options.shell });
      callback(null);
      return undefined;
    };
    expect(await createOsascriptSender(execFileFake)(args, 1000)).toEqual({ kind: 'exit', status: 0 });
    expect(seen).toEqual([{ file: OSASCRIPT_PATH, args, shell: false }]);
    // The guard the real sender passes first refuses under this runner, so no test ever builds it.
    expect(() => realOsascriptSender()).toThrow(IMESSAGE_REAL_IO_REFUSED);
  });

  it('refuses a handle osascript could read as an option, before any call (injection)', async () => {
    const world = temporaryStateRoot();
    configure(world, true);
    const transport = transportFor(world, fixtureDatabase());
    for (const handle of ['-e', '--help', 'not a handle']) {
      const sent = await transport.send({ kind: 'text', idempotencyKey: 'k1', conversationId: handle, text: 'hi', itemId: null, choices: null });
      expect(sent).toMatchObject({ ok: false, error: { kind: 'imessage-handle-invalid' } });
    }
    expect(transport.sender.calls).toEqual([]);
  });

  it('reads a timeout as may have landed and a missing binary or a refusal as not sent, and paces each part', async () => {
    const world = temporaryStateRoot();
    configure(world, true);
    const fixture = fixtureDatabase();
    const send = (transport: IMessageTransport) => transport.send({ kind: 'text', idempotencyKey: 'k1', conversationId: LINKED, text: 'hi', itemId: null, choices: null });

    const timedOut = transportFor(world, fixture, { sender: recordingSender([{ kind: 'timeout' }]) });
    expect(await send(timedOut)).toMatchObject({ ok: false, error: { kind: 'timeout', sentBeforeError: true } });
    const missing = transportFor(world, fixture, { sender: recordingSender([{ kind: 'spawn-failed', code: 'ENOENT' }]) });
    expect(await send(missing)).toMatchObject({ ok: false, error: { kind: 'imessage-sender-missing', sentBeforeError: false } });
    const rejected = transportFor(world, fixture, { sender: recordingSender([{ kind: 'exit', status: 1 }]) });
    expect(await send(rejected)).toMatchObject({ ok: false, error: { kind: 'rejected', sentBeforeError: false } });

    // A long message posts each part after the pacing wait, one second apart in one chat.
    // The clock moves only when the pacer sleeps, so each wait is the interval and nothing else.
    let at = 0;
    const sleeps: number[] = [];
    const paced = transportFor(world, fixture, { now: () => new Date(at), sleep: async (ms) => { sleeps.push(ms); at += ms; } });
    const long = await paced.send({ kind: 'text', idempotencyKey: 'k2', conversationId: LINKED, text: 'a'.repeat(8500), itemId: null, choices: null });
    expect(long.ok && long.receipt.platformMessageIds).toHaveLength(3);
    expect(sleeps).toEqual([1000, 1000]);
  });

  it('resumes a long message at the first part that did not land and never posts a landed part again', async () => {
    const world = temporaryStateRoot();
    configure(world, true);
    const sender = recordingSender([{ kind: 'exit', status: 0 }, { kind: 'spawn-failed', code: 'ENOENT' }]);
    const transport = transportFor(world, fixtureDatabase(), { sender });
    const landed: number[] = [];
    let planned: readonly string[] = [];
    const cursor = { parts: null as readonly string[] | null, fromPart: 0, plan: (parts: readonly string[]) => { planned = parts; }, landed: (part: number) => { landed.push(part); } };
    const intent = { kind: 'text' as const, idempotencyKey: 'k1', conversationId: LINKED, text: `${'a'.repeat(4000)}${'b'.repeat(4000)}${'c'.repeat(10)}`, itemId: null, choices: null };
    const first = await transport.send(intent, cursor);
    expect(first).toMatchObject({ ok: false, error: { kind: 'imessage-sender-missing', sentBeforeError: false } });
    expect(landed).toEqual([0]);

    const resumed = await transport.send(intent, { ...cursor, parts: planned, fromPart: 1 });
    expect(resumed.ok).toBe(true);
    expect(sender.calls.map((args) => (args[args.length - 1] as string)[0])).toEqual(['a', 'b', 'b', 'c']);
    expect(landed).toEqual([0, 1, 2]);
  });
});

// ───────────────────────────────────────────────────────────────────
// 6. SETUP AND THE CONFIG FLAG
// ───────────────────────────────────────────────────────────────────

describe('setup and the terms flag', () => {
  /** Setup options for iMessage that print into an array and answer each yes from a list. */
  function setupOptions(world: TemporaryStateRoot, platform: NodeJS.Platform, answers: boolean[]): ChannelSetupOptions & { lines: string[] } {
    const lines: string[] = [];
    return {
      stateRoot: world.stateRoot,
      identity: world.identity,
      checkoutRoot: world.checkoutRoot,
      channel: 'imessage',
      actor: 'ada',
      platform,
      imessageDatabase: join(world.root, 'no-database.db'),
      io: {
        out: (line) => { lines.push(line); },
        confirm: async () => answers.shift() ?? false,
        promptSecret: async () => null,
        runInteractive: () => null,
      },
      host: {
        env: world.env,
        run: () => ({ status: 1, stdout: '', stderr: '' }),
        now: () => new Date(),
        sleep: async () => {},
        randomHex: () => '00',
        fetch: (async () => { throw new Error('setup reaches no network'); }) as typeof globalThis.fetch,
      },
      jobs: { installed: () => false, install: () => ({ ok: true, value: null }), enable: () => ({ ok: true, value: null }), uninstall: () => ({ ok: true, value: null }) },
      lines,
    };
  }

  it('setup refuses on linux at its first step and writes no config', async () => {
    const world = temporaryStateRoot();
    const options = setupOptions(world, 'linux', [true]);
    const steps = channelSteps(options);
    expect(steps.map((step) => step.id)).toEqual(['platform', 'terms', 'config', 'probe', 'roster', 'job:listen:imessage', 'link']);
    expect(await steps[0]?.check()).toMatchObject({ state: 'unavailable' });
    expect(await steps[0]?.apply()).toMatchObject({ state: 'failed' });
    expect(options.lines.join('\n')).toContain('never on a Linux host');
    expect(readChannelConfig(world.stateRoot, world.identity)).toEqual({ ok: true, value: { schemaVersion: 1, channels: {} } });
  });

  it('setup records termsReviewed only after a typed yes, and a link and an unlink keep it', async () => {
    const world = temporaryStateRoot();
    expect(rosterAdd(world.stateRoot, world.identity, 'ada', 'owner').ok).toBe(true);
    const declined = setupOptions(world, 'darwin', [false]);
    const terms = channelSteps(declined)[1];
    if (terms === undefined) throw new Error('no terms step');
    expect(await terms.apply()).toMatchObject({ state: 'waiting' });
    expect(declined.lines.join('\n')).toContain("Apple's terms");
    expect(declined.lines.join('\n')).toContain('Full Disk Access');
    expect(readChannelConfig(world.stateRoot, world.identity).ok && (readChannelConfig(world.stateRoot, world.identity) as { ok: true; value: { channels: object } }).value.channels).toEqual({});

    const agreed = setupOptions(world, 'darwin', [true]);
    const steps = channelSteps(agreed);
    expect(await steps[1]?.apply()).toMatchObject({ state: 'done' });
    expect(await steps[1]?.check()).toMatchObject({ state: 'done' });
    expect(await steps[2]?.apply()).toMatchObject({ state: 'done' });
    const entry = () => {
      const config = readChannelConfig(world.stateRoot, world.identity);
      if (!config.ok) throw new Error(config.reason);
      return config.value.channels.imessage;
    };
    expect(entry()).toEqual({ secret: 'imessage', enabled: true, termsReviewed: true });

    expect(startLink({ stateRoot: world.stateRoot, identity: world.identity, channel: 'imessage', actor: 'ada' }).ok).toBe(true);
    expect(entry()?.termsReviewed).toBe(true);
    expect(unlinkChannel(world.stateRoot, world.identity, 'imessage').ok).toBe(true);
    expect(entry()).toEqual({ secret: 'imessage', enabled: false, termsReviewed: true });
  });

  it('refuses a config whose termsReviewed is not a boolean', () => {
    const world = temporaryStateRoot();
    writeChannelConfig(world.stateRoot, world.identity, { schemaVersion: 1, channels: { imessage: { secret: 'imessage', enabled: true, termsReviewed: 'yes' as unknown as boolean } } });
    expect(readChannelConfig(world.stateRoot, world.identity)).toMatchObject({ ok: false, reason: 'channel-config-invalid' });
  });
});
