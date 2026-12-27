// ───────────────────────────────────────────────────────────────────
// MODULE: SMS Channel Tests
// ───────────────────────────────────────────────────────────────────
//
// The SMS transport runs against a fake Twilio: a REST server on 127.0.0.1 at
// an ephemeral port that records every send, and a signer that builds the
// X-Twilio-Signature header the way Twilio documents it. The webhook listener
// also binds an ephemeral loopback port, so no test reaches a network beyond
// loopback, sends a real text or reads a real credential. A parked run on the
// stub executor is the fixture that gives the channel a prompt to answer.

import { createHmac } from 'node:crypto';
import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';

import { afterEach, describe, expect, it } from 'vitest';

import { answerItem } from '../lib/answer.js';
import { NOT_APPROVER_REPLY_COOLDOWN_MS, readApprovalIndex, writePromptEntry } from '../lib/channel-approval.js';
import { mayStartFromChat, pairChat, readLinks, rosterAdd, startLink } from '../lib/channel-link.js';
import { drainQueue, listQueueEntries } from '../lib/channel-queue.js';
import {
  createSmsTransport,
  EMPTY_TWIML,
  parseTwilioForm,
  SMS_LISTEN_HOST,
  signedUrlForms,
  SMS_NOT_LINKED,
  SMS_REFUSAL_REPLIES_MAX,
  smsChoiceNumber,
  twilioSignature,
  twilioSignatureOk,
} from '../lib/channel-sms.js';
import { CAPABILITY_MATRIX, CHANNEL_DESCRIPTORS, pruneSeenRecords, readSeenRecord, REPLIES, verbRefusedReply } from '../lib/channel.js';
import { readNeedsYouItem } from '../lib/needs-you.js';
import { queuePaths } from '../lib/request-queue.js';
import { readRunRecord } from '../lib/run-record.js';
import { runBot } from '../lib/runner.js';
import { setSecret } from '../lib/secrets.js';
import { operatorsFile } from '../lib/state-root.js';
import { botWorld, IDENTITY, waitFor, writeBot } from './runner-support.js';
import { stressIt } from './stress-support.js';
import { cleanupTemp } from './support.js';

import type { IncomingMessage, ServerResponse } from 'node:http';
import type { DrainHooks } from '../lib/channel-queue.js';
import type { SmsTransport, SmsTransportOptions } from '../lib/channel-sms.js';
import type { BotWorld } from './runner-support.js';

afterEach(cleanupTemp);

// ───────────────────────────────────────────────────────────────────
// 1. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The auth token the tests store, so no test reads a real one. */
const FAKE_AUTH = 'test-twilio-auth-token-sms-1';

/** The account SID the tests store. */
const ACCOUNT_SID = 'ACtest0000000000000000000000000001';

/** The Twilio number the host sends from. */
const FROM_NUMBER = '+15550100';

/** The public address Twilio signs, the one the VM's ingress answers on. */
const WEBHOOK_URL = 'https://sms.example.test/sms?host=one';

/** The operator's linked phone. */
const PHONE = '+15550123';

/** A second linked phone, for the pacing case. */
const SECOND_PHONE = '+15550124';

/** A number no link names. */
const STRANGER = '+15550199';

/** Texts that hold a number but are not one, each of which must answer nothing. */
const NOT_A_NUMBER: readonly string[] = ['1st thing tomorrow', '1st let me check', '2nd thoughts: no', '1.5', '1-800 call me', '1, wait no', '2 because the chat option is quicker', '1 sec'];

/** The question a parked run asks, with two options, so a prompt carries a choice block. */
const PARK = 'STUB:decide=Which channel?\nSTUB:option=email\nSTUB:option=chat\n';

// ───────────────────────────────────────────────────────────────────
// 2. HELPERS
// ───────────────────────────────────────────────────────────────────

/** Store the four SMS vault values, leaving out the one a test names as missing. */
function storeSmsSecrets(world: BotWorld, skip?: string): void {
  const values: Array<[string, string]> = [
    ['sms', FAKE_AUTH],
    ['sms-account-sid', ACCOUNT_SID],
    ['sms-from', FROM_NUMBER],
    ['sms-webhook-url', WEBHOOK_URL],
  ];
  for (const [name, value] of values) {
    if (name === skip) continue;
    const stored = setSecret({ stateRoot: world.stateRoot, identity: IDENTITY, name, value, store: 'file', setBy: null });
    if (!stored.ok) throw new Error(stored.reason);
  }
}

/** Make one number an owner's linked phone, through the same code a text sends back. */
function linkPhone(world: BotWorld, phone = PHONE): void {
  const added = rosterAdd(world.stateRoot, IDENTITY, 'ada', 'owner');
  if (!added.ok) throw new Error(added.reason);
  const started = startLink({ stateRoot: world.stateRoot, identity: IDENTITY, channel: 'sms', actor: 'ada' });
  if (!started.ok) throw new Error(started.reason);
  const paired = pairChat({ stateRoot: world.stateRoot, identity: IDENTITY, channel: 'sms', chatId: phone, senderId: phone, text: started.value.code });
  if (!paired.ok || paired.value.kind !== 'linked') throw new Error('the phone did not link');
}

/** One request the fake Twilio REST server received. */
interface TwilioCall {
  path: string;
  authorization: string | undefined;
  form: Record<string, string>;
}

/** One scripted answer of the fake Twilio REST server. */
interface TwilioReply {
  status: number;
  body: string;
  headers?: Record<string, string>;
}

/** A fake Twilio REST API on loopback that answers each send from its script and records it. */
async function fakeTwilio(script: TwilioReply[] = []): Promise<{ base: string; calls: TwilioCall[]; close(): Promise<void> }> {
  const calls: TwilioCall[] = [];
  let sent = 0;
  const server = createServer((request: IncomingMessage, response: ServerResponse) => {
    const chunks: Buffer[] = [];
    request.on('data', (chunk: Buffer) => chunks.push(chunk));
    request.on('end', () => {
      const form = Object.fromEntries(new URLSearchParams(Buffer.concat(chunks).toString('utf8')));
      calls.push({ path: request.url ?? '', authorization: request.headers.authorization, form });
      const reply = script.shift() ?? { status: 201, body: JSON.stringify({ sid: `SMfake${String(++sent).padStart(30, '0')}`, status: 'queued' }) };
      response.writeHead(reply.status, { 'content-type': 'application/json', ...(reply.headers ?? {}) });
      response.end(reply.body);
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const bound = server.address();
  if (bound === null || typeof bound === 'string') throw new Error('the fake bound no port');
  return {
    base: `http://127.0.0.1:${bound.port}`,
    calls,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

/** An SMS transport whose listener takes an ephemeral port and whose sends reach the fake, never Twilio. */
function smsTransport(world: BotWorld, extra: Partial<SmsTransportOptions> = {}): SmsTransport {
  return createSmsTransport({
    stateRoot: world.stateRoot,
    identity: IDENTITY,
    checkoutRoot: world.checkoutRoot,
    secretName: 'sms',
    env: world.env,
    resolveEnv: world.env,
    skilledTree: world.skilledTree,
    // A dead loopback port, so a send a test did not point at the fake fails on the host instead of leaving it.
    apiBase: 'http://127.0.0.1:9',
    listenPort: 0,
    sleep: async () => {},
    log: () => {},
    ...extra,
  });
}

/** Start one transport on its ephemeral port and hand back the base URL and the run a test awaits at the end. */
async function listening(transport: SmsTransport): Promise<{ base: string; done: Promise<void> }> {
  const done = transport.start({ push: () => {} });
  await waitFor(() => transport.address() !== null);
  const bound = transport.address();
  if (bound === null) throw new Error('the transport bound no port');
  return { base: `http://127.0.0.1:${bound.port}`, done };
}

/** The form fields of one inbound text, in the order Twilio sends them. */
function inboundForm(messageSid: string, from: string, body: string): Array<[string, string]> {
  return [
    ['ToCountry', 'US'],
    ['SmsMessageSid', messageSid],
    ['NumMedia', '0'],
    ['SmsSid', messageSid],
    ['SmsStatus', 'received'],
    ['Body', body],
    ['To', FROM_NUMBER],
    ['MessageSid', messageSid],
    ['AccountSid', ACCOUNT_SID],
    ['From', from],
    ['ApiVersion', '2010-04-01'],
  ];
}

/** Post one form to the webhook, signed with the given header or with the fake signer when none is given. */
async function postText(
  base: string,
  params: Array<[string, string]>,
  signature: string | null = twilioSignature(FAKE_AUTH, WEBHOOK_URL, params),
  rawBody?: string,
): Promise<{ status: number; text: string }> {
  const headers: Record<string, string> = { 'content-type': 'application/x-www-form-urlencoded' };
  if (signature !== null) headers['x-twilio-signature'] = signature;
  const body = rawBody ?? new URLSearchParams(params).toString();
  const response = await fetch(`${base}/sms?host=one`, { method: 'POST', headers, body });
  return { status: response.status, text: await response.text() };
}

/** Run a bot that parks on a question with the given delivery, two options unless a test names other stub lines, and hand back its run and item. */
async function parkedRun(world: BotWorld, id: string, delivery: string, stub = PARK): Promise<{ runId: string; itemId: string }> {
  writeBot(world, id, `---\nid: ${id}\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: ${delivery}\n---\nReport on the notes folder.\n${stub}`);
  const outcome = await runBot(world.input(id));
  if (outcome.kind !== 'awaiting-decision') throw new Error(`expected a parked run, got ${outcome.kind}`);
  return { runId: outcome.runId, itemId: outcome.itemId };
}

/** The item a parked run left, for a test that needs only that. */
async function parked(world: BotWorld, id: string, delivery: string, stub = PARK): Promise<string> {
  return (await parkedRun(world, id, delivery, stub)).itemId;
}

/** The drain hooks a real caller binds: the approval index entry is written before the entry goes sending. */
function hooks(world: BotWorld): DrainHooks {
  return {
    beforeSend: (entry) => {
      const written = writePromptEntry({ stateRoot: world.stateRoot, identity: IDENTITY, itemId: entry.itemId as string, channel: entry.channel, conversation: entry.conversationId });
      return written.ok ? { ok: true, value: { choices: written.value.choices } } : written;
    },
  };
}

/** Send every queued prompt through the transport against the fake, so the chat holds a delivered prompt. */
async function deliverPrompts(world: BotWorld, apiBase: string): Promise<void> {
  const sender = smsTransport(world, { apiBase });
  await drainQueue({ stateRoot: world.stateRoot, identity: IDENTITY, transports: { sms: sender }, hooks: hooks(world) });
}

/** The answer an item holds, or null while it is open. */
function answerOf(world: BotWorld, itemId: string): string | null {
  const read = readNeedsYouItem(world.stateRoot, IDENTITY, itemId);
  if (!read.ok) throw new Error(read.reason);
  return read.value.answer === null ? null : read.value.answer.text;
}

/** The replies the transport queued, oldest first. */
function replies(world: BotWorld): string[] {
  return listQueueEntries(world.stateRoot, IDENTITY)
    .filter((entry) => entry.channel === 'sms' && entry.idempotencyKey.startsWith('reply-'))
    .map((entry) => entry.text);
}

/** The request files the world's inbox holds, so a test proves no run was started. */
function inboxFiles(world: BotWorld): string[] {
  const inbox = queuePaths(world.stateRoot, IDENTITY).inbox;
  return existsSync(inbox) ? readdirSync(inbox).filter((name) => name.endsWith('.json')) : [];
}

// ───────────────────────────────────────────────────────────────────
// 3. THE FAKE TWILIO AND THE PARSERS
// ───────────────────────────────────────────────────────────────────

describe('the fake Twilio signer', () => {
  it('fake: signs the URL followed by each sorted name and value, HMAC-SHA1 in base64', () => {
    // The string is built by hand in the documented order, so the signer is checked against the rule rather than against itself.
    const params: Array<[string, string]> = [['To', '+15550100'], ['Body', 'Hi there'], ['From', '+15550123']];
    const data = 'https://sms.example.test/sms?host=oneBodyHi thereFrom+15550123To+15550100';
    expect(twilioSignature(FAKE_AUTH, 'https://sms.example.test/sms?host=one', params)).toBe(createHmac('sha1', FAKE_AUTH).update(data).digest('base64'));
  });

  it('fake: the REST fake answers a send with a message sid and records the form', async () => {
    const twilio = await fakeTwilio();
    const response = await fetch(`${twilio.base}/2010-04-01/Accounts/x/Messages.json`, { method: 'POST', body: 'To=%2B1&Body=hi' });
    expect(response.status).toBe(201);
    expect((JSON.parse(await response.text()) as { sid: string }).sid).toMatch(/^SMfake/);
    expect(twilio.calls[0]?.form).toEqual({ To: '+1', Body: 'hi' });
    await twilio.close();
  });
});

describe('the signature check cost', () => {
  stressIt('signature: one check of a full inbound form takes well under 2 ms', () => {
    const params = inboundForm('SMtiming00000000000000000000000001', PHONE, '2');
    const header = twilioSignature(FAKE_AUTH, WEBHOOK_URL, params);
    const runs = 2000;
    const started = process.hrtime.bigint();
    for (let at = 0; at < runs; at += 1) expect(twilioSignatureOk(header, FAKE_AUTH, WEBHOOK_URL, params)).toBe(true);
    const perCheckMs = Number(process.hrtime.bigint() - started) / 1e6 / runs;
    expect(perCheckMs).toBeLessThan(2);
  });
});

describe('the keyword rule', () => {
  it('keyword: only a leading choice number counts, never a word', () => {
    for (const word of ['STOP', 'START', 'HELP', 'UNSUBSCRIBE', 'yes', 'no', 'Y', 'N', 'stop 2', '', '  ', '0', '012345', '123456', ...NOT_A_NUMBER]) {
      expect(smsChoiceNumber(word), word).toBeNull();
    }
    expect(smsChoiceNumber('2')).toBe(2);
    expect(smsChoiceNumber(' 2 ')).toBe(2);
    expect(smsChoiceNumber('2\n')).toBe(2);
  });

  it('malformed: a broken escape or bytes that are not UTF-8 make the whole form malformed', () => {
    expect(parseTwilioForm(Buffer.from('Body=%ZZ&From=%2B1'))).toBeNull();
    expect(parseTwilioForm(Buffer.from([0x42, 0x6f, 0x64, 0x79, 0x3d, 0xff]))).toBeNull();
    expect(parseTwilioForm(Buffer.from('Body=Hi+there&From=%2B15550123'))).toEqual([['Body', 'Hi there'], ['From', '+15550123']]);
  });
});

// ───────────────────────────────────────────────────────────────────
// 4. THE WEBHOOK
// ───────────────────────────────────────────────────────────────────

describe('the sms webhook', () => {
  it('loopback: binds 127.0.0.1 only', async () => {
    const world = botWorld();
    storeSmsSecrets(world);
    const transport = smsTransport(world);
    const { done } = await listening(transport);
    expect(transport.address()?.host).toBe(SMS_LISTEN_HOST);
    expect(SMS_LISTEN_HOST).toBe('127.0.0.1');
    await transport.stop();
    await done;
  }, 120_000);

  it('signature: a missing, wrong or other-URL signature answers 403 and nothing reaches the shared path', async () => {
    const world = botWorld();
    storeSmsSecrets(world);
    const twilio = await fakeTwilio();
    linkPhone(world);
    const itemId = await parked(world, 'ask-sms', `{targets: [sms:${PHONE}]}`);
    await deliverPrompts(world, twilio.base);
    const linksBefore = JSON.stringify(readLinks(world.stateRoot, IDENTITY));
    const queueBefore = listQueueEntries(world.stateRoot, IDENTITY).length;

    const transport = smsTransport(world);
    const { base, done } = await listening(transport);
    const params = inboundForm('SMforged000000000000000000000001', PHONE, '2');

    expect(await postText(base, params, null)).toEqual({ status: 403, text: '' });
    expect(await postText(base, params, twilioSignature('not-the-auth-token', WEBHOOK_URL, params))).toEqual({ status: 403, text: '' });
    // A signature over another address is refused, so a request replayed to this host from another webhook does not count.
    expect(await postText(base, params, twilioSignature(FAKE_AUTH, 'https://elsewhere.example.test/sms', params))).toEqual({ status: 403, text: '' });
    // A tampered body under a signature made for the original is refused.
    const tampered = inboundForm('SMforged000000000000000000000001', PHONE, '1');
    expect(await postText(base, tampered, twilioSignature(FAKE_AUTH, WEBHOOK_URL, params))).toEqual({ status: 403, text: '' });
    expect(await postText(base, params, 'not base64 at all')).toEqual({ status: 403, text: '' });

    expect(answerOf(world, itemId)).toBeNull();
    expect(readSeenRecord(world.stateRoot, IDENTITY, 'sms', 'SMforged000000000000000000000001')).toBeNull();
    expect(listQueueEntries(world.stateRoot, IDENTITY)).toHaveLength(queueBefore);
    expect(JSON.stringify(readLinks(world.stateRoot, IDENTITY))).toBe(linksBefore);

    // The same text with Twilio's signature is taken, so the refusals above were the signature's.
    expect(await postText(base, params)).toEqual({ status: 200, text: EMPTY_TWIML });
    expect(answerOf(world, itemId)).toBe('chat');

    await transport.stop();
    await done;
    await twilio.close();
  }, 120_000);

  it('malformed: a signed request whose form does not decode answers 400 and is not taken', async () => {
    const world = botWorld();
    storeSmsSecrets(world);
    linkPhone(world);
    const transport = smsTransport(world);
    const { base, done } = await listening(transport);

    const params = inboundForm('SMmalformed00000000000000000001', PHONE, '2');
    const signature = twilioSignature(FAKE_AUTH, WEBHOOK_URL, params);
    expect((await postText(base, params, signature, `${new URLSearchParams(params).toString()}&Body=%ZZ`)).status).toBe(400);
    expect(readSeenRecord(world.stateRoot, IDENTITY, 'sms', 'SMmalformed00000000000000000001')).toBeNull();
    expect(replies(world)).toEqual([]);

    await transport.stop();
    await done;
  }, 120_000);

  it('answer: a linked number texting 2 twice resolves the prompt once with choice 2', async () => {
    const world = botWorld();
    storeSmsSecrets(world);
    const twilio = await fakeTwilio();
    linkPhone(world);
    const itemId = await parked(world, 'ask-sms', `{targets: [sms:${PHONE}]}`);
    await deliverPrompts(world, twilio.base);

    // The prompt went out as numbered text, so the person reads the number a reply sends.
    const prompt = twilio.calls.find((call) => call.form.Body?.includes('Which channel?'));
    expect(prompt?.form.Body).toContain('1  email');
    expect(prompt?.form.Body).toContain('2  chat');
    const index = readApprovalIndex(world.stateRoot, IDENTITY);
    expect(index.ok && index.value.index.prompts[itemId]?.channel).toBe('sms');

    const transport = smsTransport(world);
    const { base, done } = await listening(transport);

    const first = inboundForm('SManswer000000000000000000000001', PHONE, '2');
    expect(await postText(base, first)).toEqual({ status: 200, text: EMPTY_TWIML });
    // Twilio posting the same text again is dropped by its message id.
    expect(await postText(base, first)).toEqual({ status: 200, text: EMPTY_TWIML });
    const second = inboundForm('SManswer000000000000000000000002', PHONE, '2');
    expect(await postText(base, second)).toEqual({ status: 200, text: EMPTY_TWIML });

    expect(answerOf(world, itemId)).toBe('chat');
    expect(replies(world)).toEqual([REPLIES.M07({ choice: '2', itemId, actor: 'ada' })]);

    await transport.stop();
    await done;
    await twilio.close();
  }, 120_000);

  it('answer: a yes or no prompt names the numbers, because no word answers, and 1 answers yes', async () => {
    const world = botWorld();
    storeSmsSecrets(world);
    const twilio = await fakeTwilio();
    linkPhone(world);
    const itemId = await parked(world, 'ask-yes-no', `{targets: [sms:${PHONE}]}`, 'STUB:decide=Ship the fix tonight?\n');
    await deliverPrompts(world, twilio.base);

    const prompt = twilio.calls.find((call) => call.form.Body?.includes('Ship the fix tonight?'));
    expect(prompt?.form.Body?.endsWith('Reply 1 for YES or 2 for NO.')).toBe(true);
    expect(prompt?.form.Body).not.toContain('Reply YES or NO.');

    const transport = smsTransport(world);
    const { base, done } = await listening(transport);
    expect((await postText(base, inboundForm('SMyesno0000000000000000000000001', PHONE, 'YES'))).status).toBe(200);
    expect(answerOf(world, itemId)).toBeNull();
    expect((await postText(base, inboundForm('SMyesno0000000000000000000000002', PHONE, '1'))).status).toBe(200);
    expect(answerOf(world, itemId)).toBe('yes');
    expect(replies(world)).toEqual([REPLIES.M07({ choice: 'YES', itemId, actor: 'ada' })]);

    await transport.stop();
    await done;
    await twilio.close();
  }, 120_000);

  it('keyword: STOP, START, HELP, yes and a number glued to other text answer nothing and get no reply', async () => {
    const world = botWorld();
    storeSmsSecrets(world);
    const twilio = await fakeTwilio();
    linkPhone(world);
    // A yes or no prompt held by this phone, so a text misread as 1 would approve it.
    const itemId = await parked(world, 'ask-yes-no', `{targets: [sms:${PHONE}]}`, 'STUB:decide=Ship the fix tonight?\n');
    await deliverPrompts(world, twilio.base);
    const held = readApprovalIndex(world.stateRoot, IDENTITY);
    expect(held.ok && held.value.index.prompts[itemId]?.channel).toBe('sms');

    const transport = smsTransport(world);
    const { base, done } = await listening(transport);
    const words = ['STOP', 'START', 'HELP', 'yes', 'no', '', ...NOT_A_NUMBER];
    for (const [at, word] of words.entries()) {
      const sid = `SMkeyword${String(at).padStart(24, '0')}`;
      expect((await postText(base, inboundForm(sid, PHONE, word))).status).toBe(200);
      expect(readSeenRecord(world.stateRoot, IDENTITY, 'sms', sid), word).not.toBeNull();
    }

    expect(answerOf(world, itemId)).toBeNull();
    expect(replies(world)).toEqual([]);

    await transport.stop();
    await done;
    await twilio.close();
  }, 120_000);

  it('no start: a text addressed to a bot starts no run, before or after a link', async () => {
    const world = botWorld();
    storeSmsSecrets(world);
    writeBot(world, 'digest', '---\nid: digest\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\n---\nReport on the notes folder.\n');

    const transport = smsTransport(world);
    const { base, done } = await listening(transport);

    // Before a link the number is a stranger, so it is not even told why.
    expect((await postText(base, inboundForm('SMnostart00000000000000000000001', PHONE, '@digest run the report'))).status).toBe(200);
    expect(inboxFiles(world)).toEqual([]);
    expect(replies(world)).toEqual([]);

    linkPhone(world);
    expect((await postText(base, inboundForm('SMnostart00000000000000000000002', PHONE, '@digest run the report'))).status).toBe(200);
    expect(inboxFiles(world)).toEqual([]);
    expect(replies(world)).toEqual([verbRefusedReply({ channel: 'sms', verb: 'start' })]);

    // The tier refuses start and chat before the roster is asked, linked or not, and grants answer only to a linked number.
    for (const verb of ['start', 'chat'] as const) {
      expect(mayStartFromChat(world.stateRoot, IDENTITY, 'ada', CHANNEL_DESCRIPTORS.sms, verb)).toBe('verb-refused');
      expect(mayStartFromChat(world.stateRoot, IDENTITY, null, CHANNEL_DESCRIPTORS.sms, verb)).toBe('verb-refused');
    }
    expect(mayStartFromChat(world.stateRoot, IDENTITY, null, CHANNEL_DESCRIPTORS.sms, 'answer')).toBe('link-required');
    expect(mayStartFromChat(world.stateRoot, IDENTITY, 'ada', CHANNEL_DESCRIPTORS.sms, 'answer')).toBe('approver');

    await transport.stop();
    await done;
  }, 120_000);

  it('signature: a signature over the address with the default port written out is taken, both ways round', async () => {
    expect(signedUrlForms('https://sms.example.test/sms?host=one')).toEqual(['https://sms.example.test/sms?host=one', 'https://sms.example.test:443/sms?host=one']);
    expect(signedUrlForms('https://sms.example.test:443/sms')).toEqual(['https://sms.example.test:443/sms', 'https://sms.example.test/sms']);
    // Another port or host is never a twin, so the check stays bound to the stored address.
    expect(signedUrlForms('https://sms.example.test:8443/sms')).toEqual(['https://sms.example.test:8443/sms']);

    for (const [stored, signedOver] of [[WEBHOOK_URL, 'https://sms.example.test:443/sms?host=one'], ['https://sms.example.test:443/sms?host=one', 'https://sms.example.test/sms?host=one']]) {
      const world = botWorld();
      storeSmsSecrets(world);
      expect(setSecret({ stateRoot: world.stateRoot, identity: IDENTITY, name: 'sms-webhook-url', value: stored, store: 'file', setBy: null }).ok).toBe(true);
      linkPhone(world);
      const transport = smsTransport(world);
      const { base, done } = await listening(transport);
      const params = inboundForm('SMport00000000000000000000000001', PHONE, 'STOP');
      expect((await postText(base, params, twilioSignature(FAKE_AUTH, signedOver, params))).status, stored).toBe(200);
      expect(readSeenRecord(world.stateRoot, IDENTITY, 'sms', 'SMport00000000000000000000000001'), stored).not.toBeNull();
      // A signature over another port is still refused.
      const other = inboundForm('SMport00000000000000000000000002', PHONE, 'STOP');
      expect((await postText(base, other, twilioSignature(FAKE_AUTH, 'https://sms.example.test:8443/sms?host=one', other))).status, stored).toBe(403);
      await transport.stop();
      await done;
    }
  }, 120_000);

  it('signature: a replayed signed request never answers a later prompt, even past the old seven-day prune', async () => {
    const world = botWorld();
    storeSmsSecrets(world);
    const twilio = await fakeTwilio();
    linkPhone(world);
    const first = await parked(world, 'ask-first', `{targets: [sms:${PHONE}]}`);
    await deliverPrompts(world, twilio.base);
    const transport = smsTransport(world);
    const { base, done } = await listening(transport);

    const captured = inboundForm('SMreplay000000000000000000000001', PHONE, '2');
    expect((await postText(base, captured)).status).toBe(200);
    expect(answerOf(world, first)).toBe('chat');

    // A sweep with the clock eight days on removes nothing, because SMS seen records are kept for good.
    expect(pruneSeenRecords(world.stateRoot, IDENTITY, 'sms', new Date(Date.now() + 8 * 24 * 60 * 60 * 1000))).toBe(0);
    expect(readSeenRecord(world.stateRoot, IDENTITY, 'sms', 'SMreplay000000000000000000000001')).not.toBeNull();

    const later = await parked(world, 'ask-later', `{targets: [sms:${PHONE}]}`);
    await deliverPrompts(world, twilio.base);
    expect((await postText(base, captured)).status).toBe(200);
    expect(answerOf(world, later)).toBeNull();

    await transport.stop();
    await done;
    await twilio.close();
  }, 120_000);

  it('answer: an out-of-range number gets a hint that names no word, and refusal replies stop after the cap', async () => {
    const world = botWorld();
    storeSmsSecrets(world);
    const twilio = await fakeTwilio();
    linkPhone(world);
    const itemId = await parked(world, 'ask-sms', `{targets: [sms:${PHONE}]}`);
    await deliverPrompts(world, twilio.base);
    let clock = new Date('2026-12-13T10:00:00Z');
    const transport = smsTransport(world, { now: () => clock });
    const { base, done } = await listening(transport);

    const hint = REPLIES.M20({ highest: 2, numbersOnly: true });
    expect(hint).toBe('Reply with a number from 1 to 2, or answer on the host.');
    for (let at = 0; at < SMS_REFUSAL_REPLIES_MAX + 2; at += 1) {
      expect((await postText(base, inboundForm(`SMcap${String(at).padStart(27, '0')}`, PHONE, '3'))).status).toBe(200);
    }
    // Only the first three refusals are texted back, so a spoofed sender cannot turn each text into a paid one.
    expect(replies(world)).toEqual(Array.from({ length: SMS_REFUSAL_REPLIES_MAX }, () => hint));
    expect(answerOf(world, itemId)).toBeNull();

    // An hour on, the phone is told again.
    clock = new Date(clock.getTime() + 60 * 60 * 1000 + 1);
    expect((await postText(base, inboundForm('SMcap1000000000000000000000000001', PHONE, '3'))).status).toBe(200);
    expect(replies(world)).toHaveLength(SMS_REFUSAL_REPLIES_MAX + 1);

    // A real answer is confirmed whatever the cap holds.
    expect((await postText(base, inboundForm('SMcap2000000000000000000000000001', PHONE, '2'))).status).toBe(200);
    expect(answerOf(world, itemId)).toBe('chat');
    expect(replies(world)).toHaveLength(SMS_REFUSAL_REPLIES_MAX + 2);
    expect(replies(world)).toContain(REPLIES.M07({ choice: '2', itemId, actor: 'ada' }));

    await transport.stop();
    await done;
    await twilio.close();
  }, 120_000);

  it('answer: a stale link whose actor left the roster earns at most the capped refusals, however many numbers it sends', async () => {
    const world = botWorld();
    storeSmsSecrets(world);
    const twilio = await fakeTwilio();
    linkPhone(world);
    const itemId = await parked(world, 'ask-sms', `{targets: [sms:${PHONE}]}`);
    await deliverPrompts(world, twilio.base);
    // The roster is handed to another owner by hand, so the phone's link outlives its actor's place on it.
    writeFileSync(operatorsFile(world.stateRoot, IDENTITY), `${JSON.stringify({ schemaVersion: 1, owner: 'zed', members: [] })}\n`);
    // Each text comes once the pause between two refusals of one actor is over, so the cap alone holds the later ones back.
    let at = 0;
    const transport = smsTransport(world, { now: () => new Date(Date.parse('2026-12-13T10:00:00Z') + at * NOT_APPROVER_REPLY_COOLDOWN_MS) });
    const { base, done } = await listening(transport);

    for (; at < SMS_REFUSAL_REPLIES_MAX + 2; at += 1) {
      expect((await postText(base, inboundForm(`SMstale${String(at).padStart(25, '0')}`, PHONE, '1'))).status).toBe(200);
    }
    expect(replies(world)).toEqual(Array.from({ length: SMS_REFUSAL_REPLIES_MAX }, () => REPLIES.M14({ actor: 'ada' })));
    expect(answerOf(world, itemId)).toBeNull();

    await transport.stop();
    await done;
    await twilio.close();
  }, 120_000);

  it('answer: slips that use up the cap never silence the notice that a real answer was not recorded', async () => {
    const world = botWorld();
    storeSmsSecrets(world);
    const twilio = await fakeTwilio();
    linkPhone(world);
    const itemId = await parked(world, 'ask-sms', `{targets: [sms:${PHONE}]}`);
    await deliverPrompts(world, twilio.base);
    const transport = smsTransport(world, { now: () => new Date('2026-12-13T10:00:00Z') });
    const { base, done } = await listening(transport);

    for (let at = 0; at < SMS_REFUSAL_REPLIES_MAX; at += 1) {
      expect((await postText(base, inboundForm(`SMslip${String(at).padStart(26, '0')}`, PHONE, '3'))).status).toBe(200);
    }
    expect(replies(world)).toHaveLength(SMS_REFUSAL_REPLIES_MAX);

    // The host answers first, so the phone's answer lands on an item already answered another way.
    const host = answerItem({ checkoutRoot: world.checkoutRoot, itemId, text: 'email', env: world.env, surface: 'terminal', actor: 'ada' });
    if (!host.ok) throw new Error(host.reason);
    const answered = readNeedsYouItem(world.stateRoot, IDENTITY, itemId);
    if (!answered.ok || answered.value.answer === null) throw new Error('expected the host answer');

    expect((await postText(base, inboundForm('SMslip1000000000000000000000000001', PHONE, '2'))).status).toBe(200);
    expect(answerOf(world, itemId)).toBe('email');
    const notice = replies(world).at(-1) ?? '';
    expect(replies(world)).toHaveLength(SMS_REFUSAL_REPLIES_MAX + 1);
    expect(notice).toContain(`Item ${itemId} was already answered at `);
    expect(notice).toContain('Your answer was not recorded.');

    await transport.stop();
    await done;
    await twilio.close();
  }, 120_000);

  it('not linked: a number with no link is never sent a prompt, cannot answer and is never texted, until it sends the host code', async () => {
    const world = botWorld();
    storeSmsSecrets(world);
    const twilio = await fakeTwilio();
    const { itemId, runId } = await parkedRun(world, 'ask-sms', `{targets: [sms:${STRANGER}]}`);
    await deliverPrompts(world, twilio.base);
    expect(rosterAdd(world.stateRoot, IDENTITY, 'ada', 'owner').ok).toBe(true);

    // Delivery refuses the unlinked number with a named reason, so no prompt is queued and nothing is posted.
    const record = readRunRecord(world.stateRoot, IDENTITY, runId);
    if (!record.ok) throw new Error(record.reason);
    const row = record.value.record.delivery.find((entry) => entry.channel === 'sms');
    expect(row?.state).toBe('not-attempted');
    expect(row?.evidence).toContain('channel-not-linked');
    expect(listQueueEntries(world.stateRoot, IDENTITY).filter((entry) => entry.channel === 'sms')).toEqual([]);
    expect(twilio.calls).toEqual([]);

    // The transport refuses the number too, so no other path can text it.
    const direct = await smsTransport(world, { apiBase: twilio.base }).send({ kind: 'text', idempotencyKey: 'sms-stranger', conversationId: STRANGER, text: 'hello', itemId: null, choices: null });
    expect(direct.ok === false && direct.error).toMatchObject({ kind: SMS_NOT_LINKED, retryable: false, sentBeforeError: false });
    expect(twilio.calls).toEqual([]);

    const transport = smsTransport(world);
    const { base, done } = await listening(transport);

    // With no link its 2 answers nothing and a wrong code is not answered either.
    expect((await postText(base, inboundForm('SMstranger0000000000000000000001', STRANGER, '2'))).status).toBe(200);
    expect((await postText(base, inboundForm('SMstranger0000000000000000000002', STRANGER, '000000'))).status).toBe(200);
    expect(answerOf(world, itemId)).toBeNull();
    expect(replies(world)).toEqual([]);

    // The code the host printed links the number, and that confirmation is the one text a stranger can earn.
    const started = startLink({ stateRoot: world.stateRoot, identity: IDENTITY, channel: 'sms', actor: 'ada' });
    if (!started.ok) throw new Error(started.reason);
    expect((await postText(base, inboundForm('SMstranger0000000000000000000003', STRANGER, started.value.code))).status).toBe(200);
    expect(replies(world)).toEqual([REPLIES.M10({ actor: 'ada' })]);

    await transport.stop();
    await done;
    await twilio.close();
  }, 120_000);
});

// ───────────────────────────────────────────────────────────────────
// 5. THE SEND
// ───────────────────────────────────────────────────────────────────

describe('the sms send', () => {
  it('send: posts each part to the Messages endpoint with Basic auth, waiting the pacing interval between parts', async () => {
    const world = botWorld();
    storeSmsSecrets(world);
    const twilio = await fakeTwilio();
    const waits: number[] = [];
    const fixed = new Date('2026-12-13T10:00:00Z');
    linkPhone(world);
    linkPhone(world, SECOND_PHONE);
    const transport = smsTransport(world, { apiBase: twilio.base, now: () => fixed, sleep: async (ms) => { waits.push(ms); } });

    const result = await transport.send({ kind: 'text', idempotencyKey: 'sms-long', conversationId: PHONE, text: 'a'.repeat(1700), itemId: null, choices: null });
    expect(result.ok).toBe(true);
    expect(twilio.calls).toHaveLength(2);
    for (const call of twilio.calls) {
      expect(call.path).toBe(`/2010-04-01/Accounts/${ACCOUNT_SID}/Messages.json`);
      expect(call.authorization).toBe(`Basic ${Buffer.from(`${ACCOUNT_SID}:${FAKE_AUTH}`).toString('base64')}`);
      expect(call.form.To).toBe(PHONE);
      expect(call.form.From).toBe(FROM_NUMBER);
    }
    expect(twilio.calls[0]?.form.Body).toHaveLength(1600);
    expect(twilio.calls[1]?.form.Body).toHaveLength(100);
    // The first part goes at once and the second waits the descriptor's interval.
    expect(waits).toEqual([CHANNEL_DESCRIPTORS.sms.minIntervalMs]);
    expect(result.ok && result.receipt.platformMessageIds).toHaveLength(2);

    // The wait is the sending number's, because Twilio limits the number and not the recipient, so a text to another phone queues behind the first.
    const other = await transport.send({ kind: 'text', idempotencyKey: 'sms-other', conversationId: SECOND_PHONE, text: 'hello', itemId: null, choices: null });
    expect(other.ok).toBe(true);
    expect(waits).toEqual([CHANNEL_DESCRIPTORS.sms.minIntervalMs, 2 * CHANNEL_DESCRIPTORS.sms.minIntervalMs]);
    await twilio.close();
  }, 120_000);

  it('send: classifies a throttle, an opt-out, a server error and an unreachable host, and never shows the token', async () => {
    const world = botWorld();
    storeSmsSecrets(world);
    linkPhone(world);
    const cases: Array<{ reply: TwilioReply; kind: string; retryable: boolean; sentBeforeError: boolean; retryAfterMs?: number }> = [
      { reply: { status: 429, body: JSON.stringify({ code: 20429, message: 'Too Many Requests' }), headers: { 'retry-after': '3' } }, kind: 'rate-limited', retryable: true, sentBeforeError: false, retryAfterMs: 3000 },
      { reply: { status: 400, body: JSON.stringify({ code: 21610, message: 'Attempt to send to unsubscribed recipient' }) }, kind: 'sms-opted-out', retryable: false, sentBeforeError: false },
      { reply: { status: 401, body: JSON.stringify({ code: 20003, message: 'Authenticate' }) }, kind: 'rejected', retryable: false, sentBeforeError: false },
      { reply: { status: 503, body: 'unavailable' }, kind: 'server-error', retryable: false, sentBeforeError: true },
      { reply: { status: 201, body: '{}' }, kind: 'unreadable-response', retryable: false, sentBeforeError: true },
    ];
    for (const held of cases) {
      const twilio = await fakeTwilio([held.reply]);
      const result = await smsTransport(world, { apiBase: twilio.base }).send({ kind: 'text', idempotencyKey: 'sms-error', conversationId: PHONE, text: 'hello', itemId: null, choices: null });
      if (result.ok) throw new Error('expected a failed send');
      const error = result.error as typeof result.error & { retryAfterMs?: number };
      expect(error.kind, held.kind).toBe(held.kind);
      expect(error.retryable, held.kind).toBe(held.retryable);
      expect(error.sentBeforeError, held.kind).toBe(held.sentBeforeError);
      expect(error.retryAfterMs, held.kind).toBe(held.retryAfterMs);
      expect(error.message).not.toContain(FAKE_AUTH);
      await twilio.close();
    }

    // A socket dropped after the request was written may have landed, so the send ends uncertain and is never repeated.
    const dropper = createServer((request) => {
      request.on('data', () => {});
      request.on('end', () => request.socket.destroy());
    });
    await new Promise<void>((resolve) => dropper.listen(0, '127.0.0.1', () => resolve()));
    const dropped = dropper.address();
    if (dropped === null || typeof dropped === 'string') throw new Error('the dropper bound no port');
    const hangUp = await smsTransport(world, { apiBase: `http://127.0.0.1:${dropped.port}` }).send({ kind: 'text', idempotencyKey: 'sms-dropped', conversationId: PHONE, text: 'hello', itemId: null, choices: null });
    expect(hangUp.ok === false && hangUp.error).toMatchObject({ kind: 'transport-error', retryable: false, sentBeforeError: true });
    await new Promise<void>((resolve) => dropper.close(() => resolve()));

    // A refused connection on a loopback port just closed sent nothing, so the entry stays queued.
    const probe = createServer();
    await new Promise<void>((resolve) => probe.listen(0, '127.0.0.1', () => resolve()));
    const closed = probe.address();
    await new Promise<void>((resolve) => probe.close(() => resolve()));
    if (closed === null || typeof closed === 'string') throw new Error('no port to close');
    const offline = await smsTransport(world, { apiBase: `http://127.0.0.1:${closed.port}` }).send({ kind: 'text', idempotencyKey: 'sms-offline', conversationId: PHONE, text: 'hello', itemId: null, choices: null });
    expect(offline.ok === false && offline.error).toMatchObject({ kind: 'channel-offline', sentBeforeError: false });
  }, 120_000);

  it('send: refuses an undeclared operation and a missing secret before any call', async () => {
    const world = botWorld();
    storeSmsSecrets(world, 'sms-from');
    linkPhone(world);
    const twilio = await fakeTwilio();
    const transport = smsTransport(world, { apiBase: twilio.base });
    const buttons = await transport.send({ kind: 'buttons', idempotencyKey: 'sms-buttons', conversationId: PHONE, text: 'pick', itemId: 'x', choices: ['YES', 'NO'] });
    expect(buttons.ok === false && buttons.error.unsupported).toBe(true);
    const missing = await transport.send({ kind: 'text', idempotencyKey: 'sms-missing', conversationId: PHONE, text: 'hello', itemId: null, choices: null });
    expect(missing.ok === false && missing.error).toMatchObject({ kind: 'secret-unknown', sentBeforeError: false });
    expect(twilio.calls).toEqual([]);
    expect(CAPABILITY_MATRIX.sms).toMatchObject({ sendText: true, receiveText: true, buttons: false, numberedReply: true, edit: false });
    await twilio.close();
  }, 120_000);

  it('send: the probe refuses a webhook URL Twilio could not sign over https', async () => {
    const world = botWorld();
    storeSmsSecrets(world, 'sms-webhook-url');
    expect(await smsTransport(world).probe()).toMatchObject({ ok: false, kind: 'secret' });
    const stored = setSecret({ stateRoot: world.stateRoot, identity: IDENTITY, name: 'sms-webhook-url', value: 'http://sms.example.test/sms', store: 'file', setBy: null });
    expect(stored.ok).toBe(true);
    expect(await smsTransport(world).probe()).toMatchObject({ ok: false, kind: 'failed' });
    const fixed = setSecret({ stateRoot: world.stateRoot, identity: IDENTITY, name: 'sms-webhook-url', value: WEBHOOK_URL, store: 'file', setBy: null });
    expect(fixed.ok).toBe(true);
    expect(await smsTransport(world).probe()).toEqual({ ok: true, name: 'twilio' });
  }, 120_000);
});
