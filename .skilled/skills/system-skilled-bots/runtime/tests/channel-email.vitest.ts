// ───────────────────────────────────────────────────────────────────
// MODULE: Email Channel Tests
// ───────────────────────────────────────────────────────────────────
//
// Every test drives the real email transport over a fake mail client that
// stands where an SMTP and an IMAP server stand, so no test opens a socket,
// reaches a mail server or uses a real credential. The raw replies are the
// fixtures under fixtures/email, filled with the reference a prompt was sent.

import { createHash, createHmac } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { removePromptEntry, writePromptEntry } from '../lib/channel-approval.js';
import { attachmentsFolder, fileRung, markdownRung, promptFallbackRung, promptRung } from '../lib/channel-format.js';
import {
  BUTTONS_PROMPT_LINE,
  createEmailTransport,
  EMAIL_AUTHSERV_NONE,
  EMAIL_IDLE_REISSUE_MS,
  EMAIL_PLAIN_TEXT_REPLY,
  EMAIL_RECONNECT_MS,
  EMAIL_TOKEN_MISSING_REPLY,
  EMAIL_TOKEN_REFUSED_REPLY,
  emailTokensFile,
  fromAddress,
  parseAuthenticationResults,
  readEmailTokens,
} from '../lib/channel-email.js';
import { MAX_PAIR_ATTEMPTS, pairChat, readLinks, rosterAdd, startLink } from '../lib/channel-link.js';
import { drainQueue, enqueueChannel, listQueueEntries, noticeKey, readQueueEntry, resendDeadLetter, resendKey } from '../lib/channel-queue.js';
import { readListenerHealthRecord, REPLIES, verbRefusedReply } from '../lib/channel.js';
import { choiceBlock } from '../lib/delivery.js';
import { needsYouExpiry, readNeedsYouItem, writeNeedsYouItem } from '../lib/needs-you.js';
import { listInbox, queuePaths } from '../lib/request-queue.js';
import { newRunId } from '../lib/runner.js';
import { setSecret } from '../lib/secrets.js';
import { seedEmailLink } from './channel-support.js';
import { approveBots, botWorld, IDENTITY } from './runner-support.js';
import { cleanupTemp } from './support.js';

import type { EmailClientFactory, EmailFetched, EmailOutbound, EmailTransport } from '../lib/channel-email.js';
import type { ChannelInbound, SendCursor } from '../lib/channel.js';
import type { DrainHooks } from '../lib/channel-queue.js';
import type { NeedsYouItem } from '../lib/needs-you.js';
import type { BotWorld } from './runner-support.js';

afterEach(cleanupTemp);

// ───────────────────────────────────────────────────────────────────
// 1. HELPERS
// ───────────────────────────────────────────────────────────────────

/** The operator's linked address, the address every fixture is from. */
const OPS = 'ops@example.com';

/** The made-up app password, distinct so a leak into a log is found by a plain search. */
const APP_CREDENTIAL = 'test-email-app-password-7c1e';

/** The fixture folder. */
const FIXTURES = join(import.meta.dirname, 'fixtures', 'email');

/** The made-up reference key, 256 bits as hex, the shape setup generates. */
const REFERENCE_KEY = '5e'.repeat(32);

/** A world with ada on the roster, the six email values stored and ops@example.com linked to ada. */
function world(): BotWorld {
  const made = botWorld();
  approveBots(made);
  expect(rosterAdd(made.stateRoot, IDENTITY, 'ada', 'owner').ok).toBe(true);
  for (const [name, value] of [['email', APP_CREDENTIAL], ['email-address', 'bots@example.net'], ['email-authserv-id', 'mx.example.net'], ['email-imap', 'imap.example.net'], ['email-smtp', 'smtp.example.net:465'], ['email-reference-key', REFERENCE_KEY]]) {
    const stored = setSecret({ stateRoot: made.stateRoot, identity: IDENTITY, name, value, store: 'file', setBy: null, env: { PATH: '' } });
    if (!stored.ok) throw new Error(stored.reason);
  }
  seedEmailLink({ stateRoot: made.stateRoot, identity: IDENTITY, checkoutRoot: made.checkoutRoot, env: made.env }, OPS);
  return made;
}

/** One open needs-you item, written straight to the state root. */
function item(made: BotWorld, options: string[] | null): NeedsYouItem {
  const created = new Date();
  const id = newRunId(created);
  const written: NeedsYouItem = {
    id,
    runId: id,
    botId: 'manual-ok',
    identity: IDENTITY,
    question: 'Which channel?',
    options,
    // A run that asks which channel wants an answer. An item without this field is read as an approval, which a mail may only refuse.
    asks: 'answer',
    createdAt: created.toISOString(),
    expiresAt: needsYouExpiry(created, 7),
    evidence: [],
    prompt: 'The parked prompt.',
    specFolder: null,
    answer: null,
    resumeRequestId: null,
  };
  const stored = writeNeedsYouItem(made.stateRoot, written);
  if (!stored.ok) throw new Error(stored.reason);
  return written;
}

/** A fake mail client: it records every submission and serves an inbox the test fills. */
interface FakeMail {
  factory: EmailClientFactory;
  sent: EmailOutbound[];
  inbox: EmailFetched[];
  connects: number;
  idles: number;
  fetches: number[];
  /** Scripted submission failures, thrown in order before the script runs out. */
  failures: unknown[];
  /** Add one mail with the next UID, and wake a running IDLE when asked. */
  deliver(raw: Buffer, wake?: boolean): void;
  /** Drop the connection under a running IDLE. */
  drop(): void;
}

function fakeMail(): FakeMail {
  let nextUid = 1;
  let wake: ((value: 'exists' | 'aborted') => void) | null = null;
  let fail: ((error: unknown) => void) | null = null;
  const mail: FakeMail = {
    sent: [],
    inbox: [],
    connects: 0,
    idles: 0,
    fetches: [],
    failures: [],
    deliver: (raw, shouldWake = false) => {
      mail.inbox.push({ uid: nextUid, raw });
      nextUid += 1;
      if (shouldWake && wake !== null) wake('exists');
    },
    drop: () => {
      if (fail !== null) fail(Object.assign(new Error('connection reset'), { code: 'ECONNRESET' }));
    },
    factory: () => ({
      connect: async () => {
        mail.connects += 1;
        return { uidValidity: 7, uidNext: nextUid };
      },
      fetchSince: async (afterUid: number) => {
        mail.fetches.push(afterUid);
        return mail.inbox.filter((entry) => entry.uid > afterUid);
      },
      idle: (signal: AbortSignal) => {
        mail.idles += 1;
        return new Promise<'exists' | 'aborted'>((resolve, reject) => {
          wake = resolve;
          fail = reject;
          signal.addEventListener('abort', () => resolve('aborted'), { once: true });
        });
      },
      send: async (message: EmailOutbound) => {
        const failure = mail.failures.shift();
        if (failure !== undefined) throw failure;
        mail.sent.push(message);
      },
      close: async () => {},
    }),
  };
  return mail;
}

/** A clock whose waits end only when the test fires them, or when their signal aborts. */
interface FakeClock {
  asked: number[];
  sleep(ms: number, signal?: AbortSignal): Promise<void>;
  /** End every pending wait of exactly this length. */
  fire(ms: number): void;
  pending(ms: number): number;
}

function fakeClock(): FakeClock {
  const waits: Array<{ ms: number; resolve: () => void }> = [];
  return {
    asked: [],
    sleep(ms, signal) {
      this.asked.push(ms);
      return new Promise<void>((resolve) => {
        const entry = { ms, resolve };
        waits.push(entry);
        signal?.addEventListener('abort', () => {
          waits.splice(waits.indexOf(entry), 1);
          resolve();
        }, { once: true });
      });
    },
    fire(ms) {
      for (const entry of waits.filter((wait) => wait.ms === ms)) {
        waits.splice(waits.indexOf(entry), 1);
        entry.resolve();
      }
    },
    pending(ms) {
      return waits.filter((wait) => wait.ms === ms).length;
    },
  };
}

/** The transport under test over the fake client, with every log line kept. */
function transportFor(made: BotWorld, mail: FakeMail, extra: { logs?: string[]; clock?: FakeClock; client?: EmailClientFactory | null } = {}): EmailTransport {
  const logs = extra.logs ?? [];
  return createEmailTransport({
    stateRoot: made.stateRoot,
    identity: IDENTITY,
    checkoutRoot: made.checkoutRoot,
    secretName: 'email',
    env: made.env,
    resolveEnv: made.env,
    ...(extra.client === null ? {} : { client: extra.client ?? mail.factory }),
    ...(extra.clock === undefined ? {} : { sleep: (ms: number, signal?: AbortSignal) => extra.clock?.sleep(ms, signal) ?? Promise.resolve() }),
    log: (line) => logs.push(line),
  });
}

/** Send one item's prompt to an address the way a drain does, so the address holds it, and return the reference and the notice's id. */
async function sendPrompt(made: BotWorld, mail: FakeMail, asked: NeedsYouItem, to = OPS): Promise<{ token: string; messageId: string; notice: EmailOutbound }> {
  const queued = enqueueChannel({
    stateRoot: made.stateRoot,
    identity: IDENTITY,
    key: noticeKey(asked.runId, 'email'),
    channel: 'email',
    conversationId: to,
    text: `Skilled bot ops: needs your decision\nWhich channel?\n\n${BUTTONS_PROMPT_LINE}`,
    itemId: asked.id,
    runId: asked.runId,
  });
  if (!queued.ok) throw new Error(queued.reason);
  const before = mail.sent.length;
  await drainQueue({
    stateRoot: made.stateRoot,
    identity: IDENTITY,
    transports: { email: transportFor(made, mail) },
    hooks: {
      beforeSend: (entry) => {
        const written = writePromptEntry({ stateRoot: made.stateRoot, identity: IDENTITY, itemId: entry.itemId as string, channel: entry.channel, conversation: entry.conversationId });
        return written.ok ? { ok: true, value: { choices: written.value.choices } } : written;
      },
      afterFailed: (entry) => {
        removePromptEntry(made.stateRoot, IDENTITY, entry.itemId as string, { channel: entry.channel, conversation: entry.conversationId });
      },
    },
  });
  expect(mail.sent.length).toBe(before + 1);
  const notice = mail.sent[mail.sent.length - 1];
  const token = /\[bots-([0-9a-f]{32})\]$/.exec(notice.subject)?.[1];
  if (token === undefined) throw new Error('the prompt carried no reference');
  return { token, messageId: notice.messageId, notice };
}

/** One fixture, filled with a reference and the notice it answers, with the CRLF line ends a mail server stores. */
function fixture(name: string, fill: { token: string; inReplyTo: string; from?: string }): Buffer {
  let text = readFileSync(join(FIXTURES, `${name}.eml`), 'utf8').split('{{TOKEN}}').join(fill.token).split('{{IN_REPLY_TO}}').join(fill.inReplyTo);
  if (fill.from !== undefined) text = text.replace(/^From: .*$/m, `From: <${fill.from}>`);
  return Buffer.from(text.replace(/\r?\n/g, '\r\n'), 'latin1');
}

/** A mail the operator's server authenticated, built field by field for the cases no fixture covers. `auth` replaces the whole stamp. */
function authenticMail(fields: { body: string; subject?: string; from?: string; extraHeaders?: string; inReplyTo?: string; dkimDomain?: string; auth?: string }): Buffer {
  const from = fields.from ?? OPS;
  const lines = [
    `Authentication-Results: ${fields.auth ?? `mx.example.net; dkim=pass header.d=${fields.dkimDomain ?? from.slice(from.indexOf('@') + 1)}; dmarc=pass`}`,
    `From: <${from}>`,
    'To: bots@example.net',
    `Subject: ${fields.subject ?? 'Re: Skilled bot ops'}`,
    ...(fields.inReplyTo === undefined ? [] : [`In-Reply-To: ${fields.inReplyTo}`]),
    ...(fields.extraHeaders === undefined ? [] : [fields.extraHeaders]),
    'Content-Type: text/plain; charset=utf-8',
    '',
    fields.body,
  ];
  return Buffer.from(lines.join('\r\n'), 'utf8');
}

/** Every reply the channel queued to one address, in queue order. */
function repliesTo(made: BotWorld, address: string): string[] {
  return listQueueEntries(made.stateRoot, IDENTITY)
    .filter((entry) => entry.channel === 'email' && entry.conversationId === address && entry.idempotencyKey.startsWith('reply-'))
    .map((entry) => entry.text);
}

/** The answer an item holds, or null. */
function answerOf(made: BotWorld, itemId: string): string | null {
  const read = readNeedsYouItem(made.stateRoot, IDENTITY, itemId);
  if (!read.ok) throw new Error(read.reason);
  return read.value.answer?.text ?? null;
}

/** Store one email value in the world's vault. */
function storeValue(made: BotWorld, name: string, value: string): void {
  const stored = setSecret({ stateRoot: made.stateRoot, identity: IDENTITY, name, value, store: 'file', setBy: null, env: { PATH: '' } });
  if (!stored.ok) throw new Error(stored.reason);
}

/** Every file under a folder, read as text, so a test can search the whole state root at once. */
function everyFile(folder: string): Array<{ path: string; text: string }> {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => {
      const path = join(entry.parentPath, entry.name);
      return { path, text: readFileSync(path, 'latin1') };
    });
}

/** The digest the store keeps for one reference. */
function digestOf(token: string): string {
  return createHash('sha256').update(`email-prompt-reference\n${token}`).digest('hex');
}

/** Let pending promise work run, a turn at a time, until a check holds. */
async function until(check: () => boolean): Promise<void> {
  for (let turn = 0; turn < 500; turn += 1) {
    if (check()) return;
    await new Promise((resolve) => setImmediate(resolve));
  }
  throw new Error('the condition never held');
}

// ───────────────────────────────────────────────────────────────────
// 2. TESTS
// ───────────────────────────────────────────────────────────────────

describe('the email notice', () => {
  it('notice: a prompt goes out with its numbered choices and a reference the store keeps only as a digest', async () => {
    const made = world();
    const mail = fakeMail();
    const asked = item(made, ['merge', 'open a PR']);
    const { token, notice } = await sendPrompt(made, mail, asked);

    expect(notice).toMatchObject({ from: 'bots@example.net', to: OPS, subject: `Skilled bot ops: needs your decision [bots-${token}]`, headers: { 'Auto-Submitted': 'auto-generated' } });
    expect(notice.text).toBe(`Skilled bot ops: needs your decision\nWhich channel?\n\nReply to this email with the number of your choice alone on the first line:\n1  merge\n2  open a PR\n\nPrompt reference, keep it in the reply: bots-${token}\n`);
    // The line delivery writes for a buttons prompt is the line the mail replaces, so the two never drift apart.
    expect(choiceBlock({ options: ['merge'] }, 'buttons')).toBe(BUTTONS_PROMPT_LINE);
    // Nothing anywhere in the state root holds the reference: the store keeps its digest, and the parts the queue keeps carry a placeholder.
    const files = everyFile(made.stateRoot);
    expect(files.filter((file) => file.text.toLowerCase().includes(token)).map((file) => file.path)).toEqual([]);
    expect(files.filter((file) => file.text.includes(digestOf(token))).map((file) => file.path)).toEqual([emailTokensFile(made.stateRoot, IDENTITY)]);
    expect(files.some((file) => file.text.includes('{prompt reference '))).toBe(true);
    expect(Object.values(readEmailTokens(made.stateRoot, IDENTITY).tokens)).toMatchObject([{ itemId: asked.id, conversation: OPS, used: false }]);

    // A yes or no prompt asks for the word, and a plain notice carries no reference at all.
    // Only a question a plain yes settles is one. `Which channel?` wants words, so it would offer nothing to press.
    const yesNo: NeedsYouItem = { ...item(made, null), question: 'Keep this change?' };
    const reworded = writeNeedsYouItem(made.stateRoot, yesNo);
    if (!reworded.ok) throw new Error(reworded.reason);
    const second = await sendPrompt(made, mail, yesNo);
    expect(second.notice.text).toContain('Reply to this email with YES or NO alone on the first line.');
    const plain = await transportFor(made, mail).send({ kind: 'text', idempotencyKey: 'plain-1', conversationId: OPS, text: 'Run finished\nAll good.', itemId: null, choices: null });
    expect(plain.ok).toBe(true);
    expect(mail.sent[mail.sent.length - 1]).toMatchObject({ subject: 'Run finished', text: 'Run finished\nAll good.' });
  }, 120_000);

  it('notice: an unlinked or uppercase target is refused before any mail is written, and no bound client is refused too', async () => {
    const made = world();
    const mail = fakeMail();
    const intent = { kind: 'text' as const, idempotencyKey: 'k1', conversationId: 'stranger@example.com', text: 'hello', itemId: null, choices: null };
    expect(await transportFor(made, mail).send(intent)).toMatchObject({ ok: false, error: { kind: 'channel-unlinked', sentBeforeError: false } });
    expect(await transportFor(made, mail).send({ ...intent, conversationId: 'OPS@example.com' })).toMatchObject({ ok: false, error: { kind: 'email-address-invalid' } });
    const unbound = transportFor(made, mail, { client: null });
    expect(await unbound.send({ ...intent, conversationId: OPS })).toMatchObject({ ok: false, error: { kind: 'email-client-missing', retryable: false, sentBeforeError: false } });
    expect(await unbound.probe()).toMatchObject({ ok: false, kind: 'failed', detail: expect.stringContaining('email-client-missing') });
    expect(await transportFor(made, mail).probe()).toEqual({ ok: true, name: 'bots@example.net' });
    // A reference store that does not parse fails the prompt before any mail goes out, and is never overwritten blind.
    // The parser's message would quote the damaged text, which holds an address, so a fixed message stands in for it.
    const damaged = `{"schemaVersion":1,"tokens":{"x":{"conversation":${OPS}}}}`;
    mkdirSync(dirname(emailTokensFile(made.stateRoot, IDENTITY)), { recursive: true });
    writeFileSync(emailTokensFile(made.stateRoot, IDENTITY), damaged);
    const broken = await transportFor(made, mail).send({ ...intent, conversationId: OPS, kind: 'buttons', itemId: 'ny-1', choices: ['merge', 'hold'] });
    expect(broken).toEqual({ ok: false, error: { kind: 'email-store-invalid', message: 'email-store-invalid: tokens.json does not parse', unsupported: false, retryable: false, sentBeforeError: false } });
    // An answer read while the store is damaged throws the same fixed message, so the mail stays unread and nothing names the address.
    expect(() => transportFor(made, mail).takeMail({ uid: 1, raw: authenticMail({ body: '1', subject: `Re: x [bots-${'a'.repeat(32)}]` }) }, 7)).toThrow(/^email-store-invalid: tokens.json does not parse$/);
    expect(readFileSync(emailTokensFile(made.stateRoot, IDENTITY), 'utf8')).toBe(damaged);
    // A stored value that is not usable is named, and the probe says which one, before any client is built.
    expect(setSecret({ stateRoot: made.stateRoot, identity: IDENTITY, name: 'email-authserv-id', value: 'mx example net', store: 'file', setBy: null, env: { PATH: '' } }).ok).toBe(true);
    expect(await transportFor(made, mail).send({ ...intent, conversationId: OPS })).toMatchObject({ ok: false, error: { kind: 'email-authserv-invalid', sentBeforeError: false } });
    expect(await transportFor(made, mail).probe()).toMatchObject({ ok: false, kind: 'failed', detail: expect.stringContaining('email-authserv-invalid') });
    expect(mail.sent).toEqual([]);
  }, 120_000);

  it('send errors: each failure is classified, and a resumed send posts only the parts that did not land', async () => {
    const made = world();
    const mail = fakeMail();
    const transport = transportFor(made, mail);
    const intent = { kind: 'text' as const, idempotencyKey: 'k2', conversationId: OPS, text: 'hello', itemId: null, choices: null };
    mail.failures.push(
      Object.assign(new Error('connect refused'), { code: 'ECONNREFUSED' }),
      Object.assign(new Error('mailbox unavailable'), { responseCode: 550 }),
      Object.assign(new Error('try later'), { responseCode: 451 }),
      Object.assign(new Error('socket hang up'), { code: 'ECONNRESET' }),
    );
    expect(await transport.send(intent)).toMatchObject({ ok: false, error: { kind: 'channel-offline', retryable: false, sentBeforeError: false } });
    expect(await transport.send(intent)).toMatchObject({ ok: false, error: { kind: 'rejected', retryable: false, sentBeforeError: false } });
    expect(await transport.send(intent)).toMatchObject({ ok: false, error: { kind: 'server-busy', retryable: true, sentBeforeError: false } });
    expect(await transport.send(intent)).toMatchObject({ ok: false, error: { kind: 'transport-error', sentBeforeError: true } });

    // A server that never answers is cut off by the send timeout and reads as a submission that may have landed.
    const silent = createEmailTransport({
      stateRoot: made.stateRoot,
      identity: IDENTITY,
      checkoutRoot: made.checkoutRoot,
      secretName: 'email',
      sendTimeoutMs: 20,
      client: () => ({ ...mail.factory({} as never), send: () => new Promise<void>(() => {}) }),
      log: () => {},
    });
    const timed = await silent.send(intent);
    expect(timed).toMatchObject({ ok: false, error: { kind: 'timeout', sentBeforeError: true } });
    if (!timed.ok) expect(timed.error.message).not.toContain(OPS);

    const landed: number[] = [];
    const cursor: SendCursor = { parts: ['part one', 'part two'], fromPart: 1, plan: () => {}, landed: (part) => landed.push(part) };
    const resumed = await transport.send(intent, cursor);
    expect(resumed.ok).toBe(true);
    expect(mail.sent.map((message) => [message.text, message.subject])).toEqual([['part two', 'hello (2/2)']]);
    expect(landed).toEqual([1]);

    // A two-part prompt whose second part failed resumes, in a new transport as after a crash, with the reference the first
    // part carried and the notice id its record holds, and the parts the queue kept never held the reference.
    const asked = item(made, ['merge', 'open a PR']);
    const long = `Skilled bot ops: needs your decision\n${'context line\n'.repeat(5_000)}Which channel?\n\n${BUTTONS_PROMPT_LINE}`;
    const prompt = { kind: 'buttons' as const, idempotencyKey: 'k3', conversationId: OPS, text: long, itemId: asked.id, choices: ['merge', 'open a PR'] };
    let planned: string[] = [];
    mail.sent.length = 0;
    mail.failures.push(undefined, Object.assign(new Error('connection reset'), { code: 'ECONNRESET' }));
    expect((await transport.send(prompt, { parts: null, fromPart: 0, plan: (texts) => { planned = [...texts]; }, landed: () => {} })).ok).toBe(false);
    expect(planned).toHaveLength(2);
    expect(mail.sent).toHaveLength(1);
    const firstToken = /\[bots-([0-9a-f]{32})\]$/.exec(mail.sent[0].subject)?.[1] ?? '';
    expect(firstToken).toMatch(/^[0-9a-f]{32}$/);
    expect(planned.join('')).not.toContain(firstToken);
    expect(planned[1]).toContain('{prompt reference ');
    expect((await transportFor(made, mail).send(prompt, { parts: planned, fromPart: 1, plan: () => {}, landed: () => {} })).ok).toBe(true);
    const last = mail.sent[mail.sent.length - 1];
    expect(last.subject).toBe(`Skilled bot ops: needs your decision (2/2) [bots-${firstToken}]`);
    expect(last.text).toContain(`Prompt reference, keep it in the reply: bots-${firstToken}`);
    const records = Object.values(readEmailTokens(made.stateRoot, IDENTITY).tokens).filter((record) => record.itemId === asked.id);
    expect(records).toHaveLength(1);
    expect(last.messageId).toBe(records[0].messageId);
    // A reply to the resumed notice is bound to it, so it answers.
    expect(writePromptEntry({ stateRoot: made.stateRoot, identity: IDENTITY, itemId: asked.id, channel: 'email', conversation: OPS }).ok).toBe(true);
    expect(transport.takeMail({ uid: 1, raw: fixture('genuine', { token: firstToken, inReplyTo: last.messageId }) }, 7).pushed).toBe(true);
    expect(answerOf(made, asked.id)).toBe('open a PR');
  }, 120_000);
  it('ladder: a prompt always takes the buttons rung, a refused mail never falls to a second form, and a file goes and is resent as its link', async () => {
    const made = world();
    const mail = fakeMail();
    // Email draws its choices as numbered lines with no count or label cap, shows no Markdown and uploads no file.
    expect(promptRung('email', Array.from({ length: 40 }, (_, at) => `choice ${at} ${'x'.repeat(120)}`))).toBe('buttons');
    expect(promptFallbackRung('email')).toBe('numbered');
    expect(markdownRung('email')).toBe('plain');
    expect(fileRung('email', 1)).toBe('link');

    const asked = item(made, ['merge', 'open a PR']);
    const hooks: DrainHooks = {
      beforeSend: (entry) => {
        const written = writePromptEntry({ stateRoot: made.stateRoot, identity: IDENTITY, itemId: entry.itemId as string, channel: entry.channel, conversation: entry.conversationId });
        return written.ok ? { ok: true, value: { choices: written.value.choices } } : written;
      },
    };
    const drain = () => drainQueue({ stateRoot: made.stateRoot, identity: IDENTITY, transports: { email: transportFor(made, mail) }, hooks });
    const key = noticeKey(asked.runId, 'email');
    const fallback = 'Which channel?\n\nReply with a number:\n1  merge\n2  open a PR';
    expect(enqueueChannel({ stateRoot: made.stateRoot, identity: IDENTITY, key, channel: 'email', conversationId: OPS, text: `Which channel?\n\n${BUTTONS_PROMPT_LINE}`, itemId: asked.id, runId: asked.runId, rich: { kind: 'buttons', fallback } }).ok).toBe(true);

    // A mail server's refusal proves nothing about the form, so the prompt ends failed and no plain mail without a reference follows.
    mail.failures.push(Object.assign(new Error('mailbox unavailable'), { responseCode: 550 }));
    await drain();
    expect(mail.failures).toEqual([]);
    expect(mail.sent).toEqual([]);
    const refused = readQueueEntry(made.stateRoot, IDENTITY, key);
    expect(refused.ok && [refused.value.state, refused.value.parts[0].form]).toEqual(['failed', 'buttons']);

    // The resend goes out on the buttons rung again, so the mail carries a fresh reference a reply can answer by.
    expect(resendDeadLetter({ stateRoot: made.stateRoot, identity: IDENTITY, key }).ok).toBe(true);
    await drain();
    expect(mail.sent).toHaveLength(1);
    expect(mail.sent[0].subject).toMatch(/\[bots-[0-9a-f]{32}\]$/);
    expect(mail.sent[0].text).toContain('Reply to this email with the number of your choice alone on the first line:');
    const resent = readQueueEntry(made.stateRoot, IDENTITY, resendKey(key));
    expect(resent.ok && [resent.value.state, resent.value.parts[0].form]).toEqual(['delivered', 'buttons']);

    // A file part goes out as its link, and a resend of it sends that link text again, never the caption alone.
    const folder = attachmentsFolder(made.stateRoot, IDENTITY);
    mkdirSync(folder, { recursive: true });
    const path = join(folder, 'report.txt');
    writeFileSync(path, 'report');
    const link = `Report: ${path}`;
    expect(enqueueChannel({ stateRoot: made.stateRoot, identity: IDENTITY, key: 'send-email-file', channel: 'email', conversationId: OPS, text: 'Report', rich: { kind: 'file', fallback: link, path } }).ok).toBe(true);
    mail.sent.length = 0;
    mail.failures.push(Object.assign(new Error('mailbox unavailable'), { responseCode: 550 }));
    await drain();
    const failedFile = readQueueEntry(made.stateRoot, IDENTITY, 'send-email-file');
    expect(failedFile.ok && [failedFile.value.state, failedFile.value.parts[0].form]).toEqual(['failed', 'link']);
    expect(resendDeadLetter({ stateRoot: made.stateRoot, identity: IDENTITY, key: 'send-email-file' }).ok).toBe(true);
    await drain();
    expect(mail.sent.map((message) => message.text)).toEqual([link]);
  }, 120_000);
});

describe('the reference key', () => {
  it('reference key: references come from a random key of their own, so the store tests no password guess and only rotating that key voids open prompts', async () => {
    const made = world();
    const mail = fakeMail();
    const logs: string[] = [];
    const first = item(made, ['merge', 'open a PR']);
    const second = item(made, ['ship', 'hold']);
    const one = await sendPrompt(made, mail, first);
    const two = await sendPrompt(made, mail, second);
    const transport = transportFor(made, mail, { logs });

    // The stored digest is the reference keyed by the reference key, and keying it by the app password gives nothing the store holds.
    const records = Object.entries(readEmailTokens(made.stateRoot, IDENTITY).tokens);
    const [id, record] = records.find(([, entry]) => entry.itemId === first.id) ?? [];
    if (id === undefined || record === undefined) throw new Error('expected the first prompt\'s record');
    const keyed = (key: Buffer | string): string => createHmac('sha256', key).update(`email-prompt-reference\n${id}`).digest('hex').slice(0, 32);
    expect(keyed(Buffer.from(REFERENCE_KEY, 'hex'))).toBe(one.token);
    expect(digestOf(one.token)).toBe(record.digest);
    expect(digestOf(keyed(APP_CREDENTIAL))).not.toBe(record.digest);

    // A new app password leaves an open prompt answerable, because the password keys no reference.
    storeValue(made, 'email', 'test-email-app-password-rotated-2b9d');
    expect(transport.takeMail({ uid: 1, raw: fixture('genuine', { token: one.token, inReplyTo: one.messageId }) }, 7).pushed).toBe(true);
    expect(answerOf(made, first.id)).toBe('open a PR');

    // A new reference key leaves every open prompt unanswerable by mail: the reply is told so and nothing is recorded.
    storeValue(made, 'email-reference-key', 'a7'.repeat(32));
    expect(transport.takeMail({ uid: 2, raw: fixture('genuine', { token: two.token, inReplyTo: two.messageId }) }, 7).pushed).toBe(true);
    expect(answerOf(made, second.id)).toBeNull();
    expect(repliesTo(made, OPS).at(-1)).toBe(EMAIL_TOKEN_REFUSED_REPLY);
    expect(logs.at(-1)).toBe('bots: email answer refused: email-token-key-rotated');

    // A key that is not 64 hex digits stops a send before any mail is written.
    storeValue(made, 'email-reference-key', 'not-a-key');
    const before = mail.sent.length;
    expect(await transport.send({ kind: 'text', idempotencyKey: 'k9', conversationId: OPS, text: 'hello', itemId: null, choices: null })).toMatchObject({ ok: false, error: { kind: 'email-reference-key-invalid', sentBeforeError: false } });
    expect(mail.sent).toHaveLength(before);
    expect(logs.join('\n')).not.toContain(REFERENCE_KEY);
  }, 120_000);
});

describe('the email trust rule', () => {
  it('genuine: an authenticated reply with the reference answers its prompt once, and no log carries the reference, the address or the prompt', async () => {
    const made = world();
    const mail = fakeMail();
    const logs: string[] = [];
    const asked = item(made, ['merge', 'open a PR']);
    const { token, messageId } = await sendPrompt(made, mail, asked);
    const transport = transportFor(made, mail, { logs });

    const raw = fixture('genuine', { token, inReplyTo: messageId });
    expect(transport.takeMail({ uid: 1, raw }, 7)).toEqual({ pushed: true, address: OPS });
    // The plain part says 2 and the HTML part says 1, so the answer came from the plain text alone.
    expect(answerOf(made, asked.id)).toBe('open a PR');
    expect(repliesTo(made, OPS)).toEqual([REPLIES.M07({ choice: '2', itemId: asked.id, actor: 'ada' })]);
    expect(Object.values(readEmailTokens(made.stateRoot, IDENTITY).tokens)[0]?.used).toBe(true);

    // The same mail read again under its own UID is dropped, and a second copy is a spent reference.
    expect(transport.takeMail({ uid: 1, raw }, 7)).toEqual({ pushed: false, address: null });
    const again = Buffer.from(fixture('genuine', { token, inReplyTo: messageId }).toString('latin1').replace('\r\n\r\n2\r\n', '\r\n\r\n1\r\n'), 'latin1');
    expect(transport.takeMail({ uid: 2, raw: again }, 7).pushed).toBe(true);
    expect(answerOf(made, asked.id)).toBe('open a PR');
    expect(repliesTo(made, OPS)).toEqual([REPLIES.M07({ choice: '2', itemId: asked.id, actor: 'ada' }), EMAIL_TOKEN_REFUSED_REPLY]);

    const text = logs.join('\n');
    expect(text).not.toContain(token);
    expect(text).not.toContain(OPS);
    expect(text).not.toContain('Which channel');
    expect(text).not.toContain(APP_CREDENTIAL);
  }, 120_000);

  it('forged: an Authentication-Results forged below the server\'s own, another authserv-id or an unaligned signature answers nothing and gets no reply', async () => {
    const made = world();
    const mail = fakeMail();
    const logs: string[] = [];
    const asked = item(made, ['merge', 'open a PR']);
    const { token, messageId } = await sendPrompt(made, mail, asked);
    const transport = transportFor(made, mail, { logs });

    expect(transport.takeMail({ uid: 1, raw: fixture('forged-header', { token, inReplyTo: messageId }) }, 7).pushed).toBe(false);
    expect(transport.takeMail({ uid: 2, raw: fixture('wrong-authserv', { token, inReplyTo: messageId }) }, 7).pushed).toBe(false);
    // A pass for a domain other than the From domain is not aligned.
    expect(transport.takeMail({ uid: 3, raw: authenticMail({ body: '2', subject: `Re: x [bots-${token}]`, dkimDomain: 'attacker.test' }) }, 7).pushed).toBe(false);
    // A mail the server never stamped is not trusted at all.
    const unstamped = authenticMail({ body: '2', subject: `Re: x [bots-${token}]` }).toString('utf8').replace(/^Authentication-Results:.*\r\n/, '');
    expect(transport.takeMail({ uid: 4, raw: Buffer.from(unstamped) }, 7).pushed).toBe(false);

    expect(logs).toEqual([
      'bots: email message refused: email-dkim-unaligned',
      'bots: email message refused: email-authserv-mismatch',
      'bots: email message refused: email-dkim-unaligned',
      'bots: email message refused: email-auth-missing',
    ]);
    expect(answerOf(made, asked.id)).toBeNull();
    expect(repliesTo(made, OPS)).toEqual([]);
    // The reference was never spent, so the operator's genuine reply still answers.
    expect(transport.takeMail({ uid: 5, raw: fixture('genuine', { token, inReplyTo: messageId }) }, 7).pushed).toBe(true);
    expect(answerOf(made, asked.id)).toBe('open a PR');
  }, 120_000);

  it('providers: Gmail\'s header.i stamp and Microsoft 365\'s stamp with no authserv-id are read, a DMARC pass alone is not, and every other shape is refused', async () => {
    const made = world();
    const mail = fakeMail();
    const logs: string[] = [];
    const asked = item(made, ['merge', 'open a PR']);
    const { token, messageId } = await sendPrompt(made, mail, asked);
    // Both prompts go out before any mail is read, so a drain sends only the prompt it was asked to.
    const second = item(made, ['ship', 'hold']);
    const prompt = await sendPrompt(made, mail, second);
    const transport = transportFor(made, mail, { logs });

    // Gmail names the signer as header.i with no header.d, under its own authserv-id.
    storeValue(made, 'email-authserv-id', 'mx.google.com');
    expect(transport.takeMail({ uid: 1, raw: fixture('gmail', { token, inReplyTo: messageId }) }, 7).pushed).toBe(true);
    expect(answerOf(made, asked.id)).toBe('open a PR');

    // Each stamp below is the topmost header of a mail that asks to start a run, so a trusted one gets the verb refusal and an untrusted one is dropped.
    storeValue(made, 'email-authserv-id', 'mx.example.net');
    const shapes: Array<[string, boolean]> = [
      ['mx.example.net; dkim=pass header.i=@example.com header.s=s1 header.b=AbC', true],
      ['mx.example.net; dkim=pass header.i=ops@example.com', true],
      ['mx.example.net;dkim=pass header.d=example.com', true],
      ['mx.example.net; dkim=fail reason="signature verification failed" header.d=other.test; dkim=pass header.d=example.com', true],
      // DMARC passes on SPF alone or on a relaxed match with a sibling domain, so it is never proof on its own.
      ['mx.example.net; dkim=fail header.d=example.com; spf=pass smtp.mailfrom=bounce.example.com; dmarc=pass header.from=example.com', false],
      ['mx.example.net; dkim=none; dmarc=pass (p=NONE sp=NONE dis=NONE) header.from=example.com', false],
      ['mx.example.net; dkim=pass header.i=@attacker.test', false],
      ['mx.example.net; dkim=pass header.d=attacker.test header.i=@example.com', false],
      ['mx.example.net; dkim=pass header.i=@sub.example.com', false],
      ['mx.example.net; dmarc=pass header.from=attacker.test', false],
      ['mx.example.net; dmarc=fail header.from=example.com', false],
      ['mx.example.net; dkim=pass', false],
      ['spf=pass smtp.mailfrom=example.com; dkim=pass header.d=example.com', false],
    ];
    shapes.forEach(([auth, trusted], index) => {
      expect(transport.takeMail({ uid: 10 + index, raw: authenticMail({ body: '@manual-ok run', auth }) }, 7).pushed, auth).toBe(trusted);
    });
    expect(logs.slice(-9)).toEqual([...Array(8).fill('bots: email message refused: email-dkim-unaligned'), 'bots: email message refused: email-authserv-mismatch']);

    // Microsoft 365 writes no authserv-id, comments and a semicolon with no space. It parses,
    // and it is trusted only once setup pinned that shape by storing the authserv-id as none.
    const m365 = fixture('m365', { token: 'b'.repeat(32), inReplyTo: '<none@example.com>' });
    const stamp = /^Authentication-Results: ((?:.*\r\n )*.*)\r\n/m.exec(m365.toString('latin1'))?.[1] ?? '';
    expect(parseAuthenticationResults(stamp.replace(/\r\n /g, ' '))).toEqual({
      authservId: null,
      results: [
        { method: 'spf', result: 'pass', properties: { 'smtp.mailfrom': 'example.com' } },
        { method: 'dkim', result: 'pass', properties: { 'header.d': 'example.com' } },
        { method: 'dmarc', result: 'pass', properties: { action: 'none', 'header.from': 'example.com' } },
        { method: 'compauth', result: 'pass', properties: { reason: '100' } },
      ],
    });
    expect(transport.takeMail({ uid: 40, raw: fixture('m365', { token: prompt.token, inReplyTo: prompt.messageId }) }, 7).pushed).toBe(false);
    expect(logs.at(-1)).toBe('bots: email message refused: email-authserv-mismatch');
    storeValue(made, 'email-authserv-id', EMAIL_AUTHSERV_NONE);
    // With the pin, a topmost header that names any server is refused, so a named stamp forged above cannot stand in.
    expect(transport.takeMail({ uid: 41, raw: fixture('genuine', { token: prompt.token, inReplyTo: prompt.messageId }) }, 7).pushed).toBe(false);
    expect(logs.at(-1)).toBe('bots: email message refused: email-authserv-mismatch');
    expect(transport.takeMail({ uid: 42, raw: fixture('m365', { token: prompt.token, inReplyTo: prompt.messageId }) }, 7).pushed).toBe(true);
    expect(answerOf(made, second.id)).toBe('hold');
  }, 120_000);

  it('token: a reply with no reference, another prompt\'s reference or another address\'s reference answers nothing', async () => {
    const made = world();
    const mail = fakeMail();
    const first = item(made, ['merge', 'open a PR']);
    const second = item(made, ['ship', 'hold']);
    const one = await sendPrompt(made, mail, first);
    const two = await sendPrompt(made, mail, second);
    seedEmailLink({ stateRoot: made.stateRoot, identity: IDENTITY, checkoutRoot: made.checkoutRoot, env: made.env }, 'dev@example.com');
    const transport = transportFor(made, mail);

    expect(transport.takeMail({ uid: 1, raw: fixture('no-token', { token: one.token, inReplyTo: one.messageId }) }, 7).pushed).toBe(true);
    // A reply to the first prompt's mail carrying the second prompt's reference.
    expect(transport.takeMail({ uid: 2, raw: fixture('genuine', { token: two.token, inReplyTo: one.messageId }) }, 7).pushed).toBe(true);
    // The first prompt's reference sent back from another linked address.
    expect(transport.takeMail({ uid: 3, raw: fixture('genuine', { token: one.token, inReplyTo: one.messageId, from: 'dev@example.com' }) }, 7).pushed).toBe(true);
    // Two references in one reply name no one prompt.
    expect(transport.takeMail({ uid: 4, raw: authenticMail({ body: `2\n\n> bots-${two.token}`, subject: `Re: x [bots-${one.token}]` }) }, 7).pushed).toBe(true);

    expect(repliesTo(made, OPS)).toEqual([EMAIL_TOKEN_MISSING_REPLY, EMAIL_TOKEN_REFUSED_REPLY, EMAIL_TOKEN_REFUSED_REPLY]);
    expect(repliesTo(made, 'dev@example.com')).toEqual([EMAIL_TOKEN_REFUSED_REPLY]);
    expect(answerOf(made, first.id)).toBeNull();
    expect(answerOf(made, second.id)).toBeNull();
    expect(Object.values(readEmailTokens(made.stateRoot, IDENTITY).tokens).every((record) => !record.used)).toBe(true);
  }, 120_000);

  it('strict answer: only a bare first line answers, never 1st, 1.5, a quoted choice, a signature or the HTML part', async () => {
    const made = world();
    const mail = fakeMail();
    const asked = item(made, ['merge', 'open a PR']);
    const { token, messageId } = await sendPrompt(made, mail, asked);
    const transport = transportFor(made, mail);
    const subject = `Re: Skilled bot ops [bots-${token}]`;
    // A fullwidth or an Arabic-Indic digit is not an ASCII number, so it reads as chat too.
    const bodies = ['1st', '1.5', '> 2', '-- \nOps\n2', '2 please', 'Sent from my phone\n\n2', '\uFF12', '\u0662'];
    bodies.forEach((body, index) => {
      expect(transport.takeMail({ uid: index + 1, raw: authenticMail({ body, subject, inReplyTo: messageId }) }, 7).pushed).toBe(true);
    });
    // An HTML-only reply from the linked, authenticated address answers nothing, and is told to answer in plain text.
    const htmlOnly = authenticMail({ body: '<p>2</p>', subject, inReplyTo: messageId }).toString('utf8').replace('text/plain', 'text/html');
    expect(transport.takeMail({ uid: 20, raw: Buffer.from(htmlOnly) }, 7).pushed).toBe(true);

    expect(answerOf(made, asked.id)).toBeNull();
    expect(repliesTo(made, OPS)).toEqual([...bodies.map(() => verbRefusedReply({ channel: 'email', verb: 'start' })), EMAIL_PLAIN_TEXT_REPLY]);
    // A number past the last choice is told the range, and the reference stays unspent.
    expect(transport.takeMail({ uid: 21, raw: authenticMail({ body: '3', subject, inReplyTo: messageId }) }, 7).pushed).toBe(true);
    expect(repliesTo(made, OPS).at(-1)).toBe(REPLIES.M20({ highest: 2 }));
    expect(Object.values(readEmailTokens(made.stateRoot, IDENTITY).tokens)[0]?.used).toBe(false);
    // A byte order mark before the number is not part of it, and a client that capitalised the reference still names it.
    expect(transport.takeMail({ uid: 22, raw: authenticMail({ body: '\uFEFF2', subject: `Re: Skilled bot ops [BOTS-${token.toUpperCase()}]`, inReplyTo: messageId }) }, 7).pushed).toBe(true);
    expect(answerOf(made, asked.id)).toBe('open a PR');
  }, 120_000);

  it('no alone: an approval the mail cannot show whole takes a typed NO and no YES', async () => {
    const made = world();
    const mail = fakeMail();
    const asked: NeedsYouItem = { ...item(made, null), question: 'Delete the old drafts?', asks: 'approval' };
    const stored = writeNeedsYouItem(made.stateRoot, asked);
    if (!stored.ok) throw new Error(stored.reason);
    // The queued text is not the message that shows the whole action, so the prompt offers NO alone.
    const { token, messageId, notice } = await sendPrompt(made, mail, asked);
    expect(notice.text).toContain('Reply to this email with NO alone on the first line.');
    const transport = transportFor(made, mail);
    const subject = `Re: x [bots-${token}]`;

    transport.takeMail({ uid: 1, raw: authenticMail({ body: 'YES', subject, inReplyTo: messageId }) }, 7);
    expect(answerOf(made, asked.id)).toBeNull();
    transport.takeMail({ uid: 2, raw: authenticMail({ body: 'NO', subject, inReplyTo: messageId }) }, 7);
    expect(answerOf(made, asked.id)?.toLowerCase()).toBe('no');
  }, 120_000);

  it('no start: a mail that says @bot run starts no run and is told the channel lacks the start verb', async () => {
    const made = world();
    const mail = fakeMail();
    const transport = transportFor(made, mail);
    expect(transport.takeMail({ uid: 1, raw: authenticMail({ body: '@manual-ok run the report now' }) }, 7)).toEqual({ pushed: true, address: OPS });
    expect(listInbox(queuePaths(made.stateRoot, IDENTITY))).toEqual([]);
    expect(repliesTo(made, OPS)).toEqual([verbRefusedReply({ channel: 'email', verb: 'start' })]);
  }, 120_000);

  it('not linked: an authenticated mail from an unlinked address answers nothing and is never written to, until its own code links it', async () => {
    const made = world();
    const mail = fakeMail();
    const asked = item(made, ['merge', 'open a PR']);
    const { token, messageId } = await sendPrompt(made, mail, asked);
    const transport = transportFor(made, mail);
    const stranger = 'stranger@example.com';

    expect(transport.takeMail({ uid: 1, raw: fixture('genuine', { token, inReplyTo: messageId, from: stranger }) }, 7).pushed).toBe(false);
    expect(transport.takeMail({ uid: 2, raw: authenticMail({ body: '@manual-ok run', from: stranger }) }, 7).pushed).toBe(false);
    expect(transport.takeMail({ uid: 3, raw: authenticMail({ body: '123456', from: stranger }) }, 7).pushed).toBe(false);
    expect(repliesTo(made, stranger)).toEqual([]);
    expect(answerOf(made, asked.id)).toBeNull();

    // The code the host minted links the address, and only then does it hear back.
    const started = startLink({ stateRoot: made.stateRoot, identity: IDENTITY, channel: 'email', actor: 'ada' });
    if (!started.ok) throw new Error(started.reason);
    expect(transport.takeMail({ uid: 4, raw: authenticMail({ body: started.value.code, from: stranger }) }, 7)).toEqual({ pushed: true, address: stranger });
    expect(repliesTo(made, stranger)).toEqual([REPLIES.M10({ actor: 'ada' })]);
  }, 120_000);

  it('automatic: an autoresponder mail from the linked address is never answered, so two robots cannot loop', async () => {
    const made = world();
    const mail = fakeMail();
    const transport = transportFor(made, mail);
    const marks: Array<{ extraHeaders?: string; from?: string }> = [
      { extraHeaders: 'Auto-Submitted: auto-replied' },
      { extraHeaders: 'Auto-Submitted: notreally' },
      { extraHeaders: 'Precedence: bulk' },
      { extraHeaders: 'Precedence: list' },
      { extraHeaders: 'Precedence: junk' },
      { extraHeaders: 'Precedence: auto_reply' },
      { extraHeaders: 'X-Autoreply: yes' },
      { extraHeaders: 'List-Id: <ops.lists.example.com>' },
      { extraHeaders: 'List-Unsubscribe: <mailto:leave@lists.example.com>' },
      { extraHeaders: 'Return-Path: <>' },
      { extraHeaders: 'Return-Path:' },
      { from: 'mailer-daemon@example.com' },
      { from: 'Postmaster@example.com' },
    ];
    for (const address of ['mailer-daemon@example.com', 'postmaster@example.com']) {
      seedEmailLink({ stateRoot: made.stateRoot, identity: IDENTITY, checkoutRoot: made.checkoutRoot, env: made.env }, address);
    }
    marks.forEach((mark, index) => {
      expect(transport.takeMail({ uid: index + 1, raw: authenticMail({ body: '@manual-ok I am away until Monday.', ...mark }) }, 7).pushed, JSON.stringify(mark)).toBe(false);
    });
    expect(listQueueEntries(made.stateRoot, IDENTITY).filter((entry) => entry.idempotencyKey.startsWith('reply-'))).toEqual([]);
    // A person's mail may say so outright, and is answered as usual.
    expect(transport.takeMail({ uid: 50, raw: authenticMail({ body: '@manual-ok run', extraHeaders: 'Auto-Submitted: no' }) }, 7).pushed).toBe(true);
    expect(repliesTo(made, OPS)).toEqual([verbRefusedReply({ channel: 'email', verb: 'start' })]);
  }, 120_000);

  it('malformed: a mail that does not parse is refused without a crash and is never read twice', async () => {
    const made = world();
    const mail = fakeMail();
    const logs: string[] = [];
    const transport = transportFor(made, mail, { logs });
    const cases: Buffer[] = [
      Buffer.from([0xff, 0xfe, 0x00, 0x01, 0x02]),
      Buffer.from('no header here\r\n\r\n2'),
      Buffer.from(''),
      Buffer.from(authenticMail({ body: '2' }).toString('utf8').replace('Content-Type: text/plain; charset=utf-8', 'Content-Type: multipart/mixed; boundary="b"')),
      Buffer.from(authenticMail({ body: '!!!not base64!!!' }).toString('utf8').replace('Content-Type: text/plain; charset=utf-8', 'Content-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: base64')),
      Buffer.from(authenticMail({ body: '2' }).toString('utf8').replace('dkim=pass', 'dkim=pass (unclosed comment')),
      Buffer.from(authenticMail({ body: '2' }).toString('utf8').replace('To: bots@example.net', 'From: <other@example.com>\r\nTo: bots@example.net')),
      Buffer.from(authenticMail({ body: '2' }).toString('utf8').replace('From: <ops@example.com>', 'From: ops@example.com, dev@example.com')),
      authenticMail({ body: '2'.repeat(300 * 1024) }),
      authenticMail({ body: '\r\n\r\n   \r\n' }),
    ];
    cases.forEach((raw, index) => {
      expect(() => transport.takeMail({ uid: index + 1, raw }, 7), `case ${index}`).not.toThrow();
    });
    // Only the empty body came from the linked address with a stamp that held, so only it is told why.
    expect(repliesTo(made, OPS)).toEqual([EMAIL_PLAIN_TEXT_REPLY]);
    expect(logs).toEqual([
      'bots: email message refused: email-message-malformed',
      'bots: email message refused: email-message-malformed',
      'bots: email message refused: email-message-malformed',
      'bots: email message refused: email-message-malformed',
      'bots: email message refused: email-message-malformed',
      'bots: email message refused: email-auth-malformed',
      'bots: email message refused: email-from-invalid',
      'bots: email message refused: email-from-invalid',
      'bots: email message refused: email-message-too-large',
      'bots: email message refused: email-body-empty',
    ]);
    // Each refused mail left a seen record, so a second read of the same UID does nothing and logs nothing.
    transport.takeMail({ uid: 1, raw: cases[0] }, 7);
    expect(logs).toHaveLength(cases.length);
  }, 120_000);
});

describe('the sender and the link code', () => {
  it('from: a display name, a comment, an encoded word or an escaped quote never stands in for the real address', () => {
    const cases: Array<[string, string | null]> = [
      ['"ops@example.com" <attacker@evil.test>', 'attacker@evil.test'],
      ['attacker@evil.test (ops@example.com)', 'attacker@evil.test'],
      ['=?utf-8?Q?ops@example.com?= <attacker@evil.test>', 'attacker@evil.test'],
      ['"Ops \\"<ops@example.com>\\"" <attacker@evil.test>', 'attacker@evil.test'],
      ['Ops (nested (comment) <ops@example.com>) <OPS@Example.COM>', 'ops@example.com'],
      ['Ops <ops@example.com> trailing', null],
      ['team: ops@example.com;', null],
      ['<@route.test:ops@example.com>', null],
      ['ops@example.com, dev@example.com', null],
      ['Ops <ops@example.com', null],
    ];
    for (const [value, address] of cases) expect(fromAddress(value), value).toBe(address);
  });

  it('link spam: hundreds of authenticated strangers sending six digits leave the links file bounded and get no reply', async () => {
    const made = world();
    const mail = fakeMail();
    const logs: string[] = [];
    const transport = transportFor(made, mail, { logs });
    const lockouts = (): Record<string, { failures: number; lockedUntil: string | null }> => {
      const read = readLinks(made.stateRoot, IDENTITY);
      if (!read.ok) throw new Error(read.reason);
      return read.value.lockouts;
    };
    const stranger = (index: number): string => `s${index}@spam${index % 7}.test`;

    // With no code waiting, six digits guess at nothing, so no stranger is written down at all.
    for (let index = 0; index < 300; index += 1) {
      expect(transport.takeMail({ uid: index + 1, raw: authenticMail({ body: '123456', from: stranger(index) }) }, 7).pushed).toBe(false);
    }
    expect(Object.keys(lockouts())).toEqual([]);

    // While a code waits, wrong guesses void it after MAX_PAIR_ATTEMPTS, so at most that many strangers are written down.
    const started = startLink({ stateRoot: made.stateRoot, identity: IDENTITY, channel: 'email', actor: 'ada' });
    if (!started.ok) throw new Error(started.reason);
    const wrong = started.value.code === '000000' ? '111111' : '000000';
    for (let index = 300; index < 600; index += 1) {
      expect(transport.takeMail({ uid: index + 1, raw: authenticMail({ body: wrong, from: stranger(index) }) }, 7).pushed).toBe(false);
    }
    expect(Object.keys(lockouts())).toHaveLength(MAX_PAIR_ATTEMPTS);
    const read = readLinks(made.stateRoot, IDENTITY);
    expect(read.ok && read.value.codes.email).toBeUndefined();
    expect(listQueueEntries(made.stateRoot, IDENTITY).filter((entry) => entry.idempotencyKey.startsWith('reply-'))).toEqual([]);
    expect(logs.join('\n')).not.toMatch(/@spam/);

    // A lock that ran out is dropped on the next write, whichever chat makes it, so a stranger who never returns leaves nothing.
    const again = startLink({ stateRoot: made.stateRoot, identity: IDENTITY, channel: 'email', actor: 'ada' });
    if (!again.ok) throw new Error(again.reason);
    const persistent = stranger(300);
    const guess = again.value.code === '000000' ? '111111' : '000000';
    for (let attempt = 0; attempt < MAX_PAIR_ATTEMPTS; attempt += 1) {
      transport.takeMail({ uid: 700 + attempt, raw: authenticMail({ body: guess, from: persistent }) }, 7);
    }
    const lock = lockouts()[`email:${persistent}`];
    if (lock === undefined || lock.lockedUntil === null) throw new Error('expected the stranger to be locked');
    const later = new Date(Date.parse(lock.lockedUntil) + 1_000);
    expect(pairChat({ stateRoot: made.stateRoot, identity: IDENTITY, channel: 'email', chatId: 'other@example.org', senderId: 'other@example.org', text: 'hello', now: later })).toEqual({ ok: true, value: { kind: 'not-a-code' } });
    expect(lockouts()[`email:${persistent}`]).toBeUndefined();
  }, 120_000);
});

describe('the IDLE listener', () => {
  it('idle: IDLE is issued again after 29 minutes and reads the inbox then, and a dropped connection reconnects and reads the mail it missed once', async () => {
    const made = world();
    const mail = fakeMail();
    const clock = fakeClock();
    const logs: string[] = [];
    const pushedTo: ChannelInbound[] = [];
    // A mail already in the box before the first connect is not the channel's to answer.
    mail.deliver(authenticMail({ body: '@manual-ok old mail' }));
    const transport = transportFor(made, mail, { clock, logs });
    const running = transport.start({ push: (inbound) => pushedTo.push(inbound) });

    await until(() => mail.idles === 1);
    expect(mail.connects).toBe(1);
    expect(clock.pending(EMAIL_IDLE_REISSUE_MS)).toBe(1);
    expect(repliesTo(made, OPS)).toEqual([]);
    expect(readListenerHealthRecord(made.stateRoot, IDENTITY, 'email')?.lastResult).toBe('ok');

    // Twenty-nine minutes pass: the IDLE ends, the inbox is read and a new IDLE starts on the same connection, so a
    // mail the server never announced is answered at the re-issue.
    mail.deliver(authenticMail({ body: '@manual-ok unannounced' }));
    clock.fire(EMAIL_IDLE_REISSUE_MS);
    await until(() => mail.idles === 2);
    expect(mail.connects).toBe(1);
    expect(repliesTo(made, OPS)).toHaveLength(1);

    // New mail wakes the IDLE, is read and answered, and the wake leaves no stale re-issue wait behind.
    mail.deliver(authenticMail({ body: '@manual-ok run' }), true);
    await until(() => mail.idles === 3);
    expect(repliesTo(made, OPS)).toHaveLength(2);
    expect(clock.pending(EMAIL_IDLE_REISSUE_MS)).toBe(1);

    // A mail lands while the connection is down: the listener waits, reconnects and reads it once.
    mail.deliver(authenticMail({ body: '@manual-ok missed' }));
    mail.drop();
    await until(() => clock.pending(EMAIL_RECONNECT_MS) === 1);
    expect(readListenerHealthRecord(made.stateRoot, IDENTITY, 'email')?.lastResult).toBe('failed');
    clock.fire(EMAIL_RECONNECT_MS);
    await until(() => mail.idles === 4);
    expect(mail.connects).toBe(2);
    expect(repliesTo(made, OPS)).toHaveLength(3);
    expect(readListenerHealthRecord(made.stateRoot, IDENTITY, 'email')?.lastResult).toBe('ok');

    // A second drop and reconnect reads nothing new, so no mail is answered twice.
    mail.drop();
    await until(() => clock.pending(EMAIL_RECONNECT_MS) === 1);
    clock.fire(EMAIL_RECONNECT_MS);
    await until(() => mail.idles === 5);
    expect(repliesTo(made, OPS)).toHaveLength(3);
    expect(pushedTo.map((inbound) => inbound.conversation.id)).toEqual([OPS, OPS, OPS]);
    expect(logs).toEqual(['bots: email connection lost (ECONNRESET); reconnecting', 'bots: email recovered after 1 failed connects', 'bots: email connection lost (ECONNRESET); reconnecting', 'bots: email recovered after 1 failed connects']);

    await transport.stop();
    await running;
    expect(transport.status().running).toBe(false);
  }, 120_000);
});
