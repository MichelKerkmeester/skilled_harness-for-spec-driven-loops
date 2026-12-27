// ───────────────────────────────────────────────────────────────────
// MODULE: Web Push Channel Tests
// ───────────────────────────────────────────────────────────────────
//
// The web push transport against the published encryption vectors, a fake
// push service on a loopback port and the page server it binds. No case
// reaches a real push service: every device endpoint names the local fake,
// and every key is a throwaway, either the published example's or one the
// case generates.

import { readFileSync, writeFileSync } from 'node:fs';
import { createServer, request as httpRequest } from 'node:http';
import { resolve } from 'node:path';
import { createPublicKey, verify } from 'node:crypto';

import { afterEach, describe, expect, it } from 'vitest';

import { approvalText } from '../lib/approval-text.js';
import { approvalQuestionOf, writePromptEntry } from '../lib/channel-approval.js';
import { linksFile, readLinks, rosterAdd, startLink } from '../lib/channel-link.js';
import { enqueueChannel, noticeKey } from '../lib/channel-queue.js';
import {
  createWebPushTransport,
  deviceIdFor,
  endpointUsable,
  isPublicAddress,
  issueAnswerToken,
  readRefs,
  readSubscriptions,
  subscriptionsFile,
  WEBPUSH_CONTENT_SECURITY_POLICY,
  WEBPUSH_LINK_CODE_PATTERN,
  WEBPUSH_LISTEN_HOST,
  WEBPUSH_SUBSCRIBE_FAILURE_LIMIT,
} from '../lib/channel-webpush.js';
import { needsYouExpiry, prepareApprovalItem, readNeedsYouItem, writeNeedsYouItem } from '../lib/needs-you.js';
import { newRunId } from '../lib/runner.js';
import { setSecret } from '../lib/secrets.js';
import { decryptPushPayload, deriveKeys, encryptPushPayload, fromBase64Url, toBase64Url, vapidAuthorization, vapidPublicKey } from '../lib/webpush-crypto.js';
import { CONFORMANCE_WEBPUSH_DEVICE, seedWebPushDevice } from './channel-support.js';
import { approveBots, botWorld, IDENTITY } from './runner-support.js';
import { cleanupTemp } from './support.js';

import type { IncomingHttpHeaders } from 'node:http';

import type { WebPushTransport } from '../lib/channel-webpush.js';
import type { NeedsYouItem } from '../lib/needs-you.js';
import type { BotWorld } from './runner-support.js';

afterEach(cleanupTemp);

// ───────────────────────────────────────────────────────────────────
// 1. HELPERS
// ───────────────────────────────────────────────────────────────────

/** The subscription store of one world. */
function subscriptionsFileOf(made: BotWorld): string {
  return subscriptionsFile(made.stateRoot, IDENTITY);
}

/** The published RFC 8291 example, every value base64url. */
const VECTORS = JSON.parse(readFileSync(resolve(import.meta.dirname, 'fixtures', 'webpush-vectors.json'), 'utf8')) as Record<string, string>;

/** A token key long enough for the transport, distinct so a leak into a reply or a log is found by a plain search. */
const TOKEN_KEY = 'test-webpush-token-key-0123456789abcdef';

/** The group every case pushes to. */
const GROUP = 'skilled-conformance';

/** The question a parked prompt asks. No byte of it may reach a push. */
const QUESTION = 'Merge the fix branch into main tonight?';

/** The action an approval of the same question shows. */
const MERGE = { command: 'git merge fix' };

/** One push the fake push service took. */
interface Taken {
  path: string;
  headers: IncomingHttpHeaders;
  body: Buffer;
}

/** A fake push service on a loopback port: it records every push and answers each with the next status a case queued, 201 by default. */
async function pushService(): Promise<{ origin: string; taken: Taken[]; statuses: number[]; close(): Promise<void> }> {
  const taken: Taken[] = [];
  const statuses: number[] = [];
  const server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on('data', (chunk: Buffer) => chunks.push(chunk));
    request.on('end', () => {
      taken.push({ path: request.url ?? '', headers: request.headers, body: Buffer.concat(chunks) });
      const status = statuses.shift() ?? 201;
      response.writeHead(status, status === 201 ? { location: `/msg/${taken.length}` } : {});
      response.end();
    });
  });
  await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready));
  const address = server.address();
  const port = typeof address === 'object' && address !== null ? address.port : 0;
  return {
    origin: `http://127.0.0.1:${port}`,
    taken,
    statuses,
    close: () => new Promise<void>((done) => server.close(() => done())),
  };
}

/** A world whose roster names ada and whose vault holds the three web push values. */
function world(): BotWorld {
  const made = botWorld();
  approveBots(made);
  expect(rosterAdd(made.stateRoot, IDENTITY, 'ada', 'owner').ok).toBe(true);
  for (const [name, value] of [['webpush', TOKEN_KEY], ['webpush-vapid', VECTORS.applicationServerPrivateKey], ['webpush-origin', 'https://bots.example.com']]) {
    const stored = setSecret({ stateRoot: made.stateRoot, identity: IDENTITY, name, value, store: 'file', setBy: null });
    if (!stored.ok) throw new Error(stored.reason);
  }
  return made;
}

/**
 * One open needs-you item, prepared as a run prepares it, and its prompt entry on the web push group, as a drain writes
 * it. It offers two replies, or it is an approval when it shows an action.
 */
function prompt(made: BotWorld, action: Record<string, string> = {}): NeedsYouItem {
  const created = new Date();
  const id = newRunId(created);
  const prepared = prepareApprovalItem({
    id,
    runId: id,
    botId: 'manual-ok',
    identity: IDENTITY,
    question: QUESTION,
    options: Object.keys(action).length === 0 ? ['merge', 'wait'] : null,
    createdAt: created.toISOString(),
    expiresAt: needsYouExpiry(created, 7),
    evidence: [],
    prompt: 'The parked prompt.',
    specFolder: null,
    answer: null,
    resumeRequestId: null,
  }, action);
  if (!prepared.ok) throw new Error(prepared.reason);
  const item = prepared.value;
  const stored = writeNeedsYouItem(made.stateRoot, item);
  if (!stored.ok) throw new Error(stored.reason);
  if (item.asks === 'approval') {
    // The choices of an approval are read from the message that was queued for it.
    const { text } = approvalText(approvalQuestionOf(item, null), 'webpush');
    const queued = enqueueChannel({ stateRoot: made.stateRoot, identity: IDENTITY, key: noticeKey(id, 'webpush'), channel: 'webpush', conversationId: GROUP, text, itemId: id, runId: id });
    if (!queued.ok) throw new Error(queued.reason);
  }
  const entry = writePromptEntry({ stateRoot: made.stateRoot, identity: IDENTITY, itemId: id, channel: 'webpush', conversation: GROUP });
  if (!entry.ok) throw new Error(entry.reason);
  return item;
}

/** The transport over the real fetch, with its page server on an ephemeral loopback port and its log kept. The loopback seam lets the fake push service stand in. */
function transport(made: BotWorld, logs: string[] = [], extra: Partial<Parameters<typeof createWebPushTransport>[0]> = {}): WebPushTransport {
  return createWebPushTransport({
    allowLoopbackEndpoints: true,
    stateRoot: made.stateRoot,
    identity: IDENTITY,
    checkoutRoot: made.checkoutRoot,
    secretName: 'webpush',
    env: made.env,
    resolveEnv: made.env,
    listenPort: 0,
    log: (line) => logs.push(line),
    ...extra,
  });
}

/** Start the page server and wait until it has bound. */
async function serve(adapter: WebPushTransport): Promise<{ base: string; running: Promise<void> }> {
  const running = adapter.start({ push: () => {} });
  for (let tries = 0; adapter.address() === null && tries < 200; tries += 1) await new Promise((wait) => setTimeout(wait, 5));
  const bound = adapter.address();
  if (bound === null) throw new Error('the page server did not bind');
  return { base: `http://${bound.host}:${bound.port}`, running };
}

/** Post JSON to the page server and read the JSON it answers. */
async function postJson(base: string, path: string, body: unknown, type = 'application/json'): Promise<{ status: number; data: Record<string, unknown> }> {
  const response = await fetch(`${base}${path}`, { method: 'POST', headers: { 'content-type': type }, body: typeof body === 'string' ? body : JSON.stringify(body) });
  const text = await response.text();
  let data: Record<string, unknown> = {};
  try {
    data = JSON.parse(text) as Record<string, unknown>;
  } catch {
    data = {};
  }
  return { status: response.status, data };
}

/** Open one push the fake took with the conformance device's own key. */
function opened(push: Taken): Record<string, unknown> {
  return JSON.parse(decryptPushPayload({
    body: push.body,
    userAgentPrivateKey: fromBase64Url(CONFORMANCE_WEBPUSH_DEVICE.privateKey),
    authSecret: fromBase64Url(CONFORMANCE_WEBPUSH_DEVICE.auth),
  }).toString('utf8')) as Record<string, unknown>;
}

/** Send one prompt to the group as a drain would, and return the page reference its push names. */
async function sendPrompt(adapter: WebPushTransport, service: { taken: Taken[] }, item: NeedsYouItem): Promise<string> {
  const sent = await adapter.send({
    kind: 'buttons',
    idempotencyKey: `prompt-${item.id}`,
    conversationId: GROUP,
    text: `Skilled bot manual-ok: needs your decision\n${QUESTION}\n\nPress a button to answer.`,
    itemId: item.id,
    choices: item.options ?? ['YES', 'NO'],
  });
  if (!sent.ok) throw new Error(`${sent.error.kind}: ${sent.error.message}`);
  const url = String(opened(service.taken[service.taken.length - 1]).url);
  return url.slice(url.indexOf('#') + 1);
}

// ───────────────────────────────────────────────────────────────────
// 2. CRYPTO
// ───────────────────────────────────────────────────────────────────

describe('web push crypto', () => {
  it('matches the published vectors for web push message encryption', () => {
    const body = encryptPushPayload({
      plaintext: fromBase64Url(VECTORS.plaintext),
      userAgentPublicKey: fromBase64Url(VECTORS.userAgentPublicKey),
      authSecret: fromBase64Url(VECTORS.authSecret),
      salt: fromBase64Url(VECTORS.salt),
      senderPrivateKey: fromBase64Url(VECTORS.applicationServerPrivateKey),
    });
    expect(toBase64Url(body)).toBe(toBase64Url(Buffer.concat([fromBase64Url(VECTORS.header), fromBase64Url(VECTORS.ciphertext)])));

    // Each derivation step matches the published value, so a fault is named by the step that drifted.
    const keys = deriveKeys({
      ecdhSecret: fromBase64Url(VECTORS.ecdhSecret),
      authSecret: fromBase64Url(VECTORS.authSecret),
      userAgentPublicKey: fromBase64Url(VECTORS.userAgentPublicKey),
      senderPublicKey: fromBase64Url(VECTORS.applicationServerPublicKey),
      salt: fromBase64Url(VECTORS.salt),
    });
    expect(Object.fromEntries(Object.entries(keys).map(([name, value]) => [name, toBase64Url(value)]))).toEqual({
      ecdhSecret: VECTORS.ecdhSecret,
      prkKey: VECTORS.prkKey,
      ikm: VECTORS.ikm,
      prk: VECTORS.prk,
      cek: VECTORS.cek,
      nonce: VECTORS.nonce,
    });
    expect(toBase64Url(vapidPublicKey(VECTORS.applicationServerPrivateKey) as Buffer)).toBe(VECTORS.applicationServerPublicKey);

    // The user agent opens what the module sealed, the round trip a browser runs.
    expect(decryptPushPayload({ body, userAgentPrivateKey: fromBase64Url(VECTORS.userAgentPrivateKey), authSecret: fromBase64Url(VECTORS.authSecret) }).toString('utf8'))
      .toBe('When I grow up, I want to be a watermelon');
  });

  it('vectors: refuses a subscription key that is not a P-256 point', () => {
    const bad = Buffer.alloc(65, 7);
    bad[0] = 4;
    expect(() => encryptPushPayload({ plaintext: Buffer.from('x'), userAgentPublicKey: bad, authSecret: fromBase64Url(VECTORS.authSecret) })).toThrow(/webpush-key-invalid/);
  });

  it('vectors: signs a VAPID token for the push service origin that verifies under the stored key', () => {
    const now = new Date('2026-12-13T10:00:00.000Z');
    const header = vapidAuthorization({ endpoint: 'https://push.example.net/send/abc', subject: 'https://bots.example.com', privateKey: VECTORS.applicationServerPrivateKey, now }) as string;
    const match = /^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/.exec(header);
    if (match === null) throw new Error(`not a VAPID header: ${header}`);
    expect(match[4]).toBe(VECTORS.applicationServerPublicKey);
    const claims = JSON.parse(fromBase64Url(match[2]).toString('utf8')) as Record<string, unknown>;
    expect(claims).toEqual({ aud: 'https://push.example.net', exp: Math.floor(now.getTime() / 1000) + 12 * 3600, sub: 'https://bots.example.com' });
    const publicKey = createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: toBase64Url(fromBase64Url(match[4]).subarray(1, 33)), y: toBase64Url(fromBase64Url(match[4]).subarray(33)) }, format: 'jwk' });
    expect(verify('sha256', Buffer.from(`${match[1]}.${match[2]}`), { key: publicKey, dsaEncoding: 'ieee-p1363' }, fromBase64Url(match[3]))).toBe(true);
    expect(vapidAuthorization({ endpoint: 'https://push.example.net/x', subject: 'https://bots.example.com', privateKey: 'not-a-key', now })).toBeNull();
  });
});

// ───────────────────────────────────────────────────────────────────
// 3. THE SEND
// ───────────────────────────────────────────────────────────────────

describe('web push send', () => {
  it('no prompt text: a prompt push holds a title and a link to a page reference and nothing else', async () => {
    const made = world();
    const service = await pushService();
    try {
      seedWebPushDevice({ stateRoot: made.stateRoot, identity: IDENTITY, checkoutRoot: made.checkoutRoot, env: made.env }, 'ada', `${service.origin}/push/one`);
      const item = prompt(made);
      const ref = await sendPrompt(transport(made), service, item);

      expect(service.taken).toHaveLength(1);
      const push = service.taken[0];
      expect(push.headers['content-encoding']).toBe('aes128gcm');
      expect(String(push.headers.authorization)).toMatch(/^vapid t=[^ ]+, k=/);
      const notice = opened(push);
      expect(Object.keys(notice).sort()).toEqual(['title', 'url']);
      expect(notice.title).toBe('Skilled bot manual-ok: needs your decision');
      expect(notice.url).toBe(`https://bots.example.com/#${ref}`);
      // Neither the question, the choices, the item id nor a token rides the notice.
      const plain = JSON.stringify(notice);
      for (const leaked of [QUESTION, 'merge', item.id, ...readRefs(made.stateRoot, IDENTITY).refs[ref].issued]) expect(plain).not.toContain(leaked);
      // The encrypted body never carries the question in clear either.
      expect(push.body.toString('latin1')).not.toContain('Merge the fix');
    } finally {
      await service.close();
    }
  }, 120_000);

  it('no prompt text: a group with no device fails with a named reason, and an expired device is removed', async () => {
    const made = world();
    const adapter = transport(made);
    const none = await adapter.send({ kind: 'text', idempotencyKey: 'n1', conversationId: GROUP, text: 'Skilled bot x: done', itemId: null, choices: null });
    expect(none).toMatchObject({ ok: false, error: { kind: 'webpush-no-subscription', retryable: false, sentBeforeError: false } });

    const service = await pushService();
    try {
      const deviceId = seedWebPushDevice({ stateRoot: made.stateRoot, identity: IDENTITY, checkoutRoot: made.checkoutRoot, env: made.env }, 'ada', `${service.origin}/push/gone`);
      service.statuses.push(410);
      const gone = await adapter.send({ kind: 'text', idempotencyKey: 'n2', conversationId: GROUP, text: 'Skilled bot x: done', itemId: null, choices: null });
      expect(gone).toMatchObject({ ok: false, error: { kind: 'webpush-subscription-gone' } });
      expect(readSubscriptions(made.stateRoot, IDENTITY).devices[deviceId]).toBeUndefined();
    } finally {
      await service.close();
    }
  }, 120_000);
});

// ───────────────────────────────────────────────────────────────────
// 4. THE PAGE SERVER
// ───────────────────────────────────────────────────────────────────

describe('web push page server', () => {
  it('loopback: binds 127.0.0.1 only and serves the page under a strict content security policy', async () => {
    const made = world();
    const adapter = transport(made);
    const { base, running } = await serve(adapter);
    try {
      expect(adapter.address()?.host).toBe(WEBPUSH_LISTEN_HOST);
      expect(WEBPUSH_LISTEN_HOST).toBe('127.0.0.1');
      const page = await fetch(`${base}/`);
      expect(page.status).toBe(200);
      expect(page.headers.get('content-security-policy')).toBe(WEBPUSH_CONTENT_SECURITY_POLICY);
      expect(await page.text()).toContain('<script src="/app.js" defer></script>');
      const key = (await (await fetch(`${base}/api/key`)).json()) as { publicKey: string };
      expect(key.publicKey).toBe(VECTORS.applicationServerPublicKey);
      expect((await fetch(`${base}/../secrets`)).status).toBe(404);
    } finally {
      await adapter.stop();
      await running;
    }
    expect(adapter.address()).toBeNull();
  }, 120_000);

  it('subscribes a device only with the link code minted on the host', async () => {
    const made = world();
    const adapter = transport(made);
    const { base, running } = await serve(adapter);
    try {
      const subscription = { endpoint: 'https://push.example.net/send/device-1', keys: { p256dh: CONFORMANCE_WEBPUSH_DEVICE.p256dh, auth: CONFORMANCE_WEBPUSH_DEVICE.auth } };
      const wrong = await postJson(base, '/api/subscribe', { conversation: 'phone', code: 'A'.repeat(22), subscription });
      expect(wrong.status).toBe(403);
      expect(readSubscriptions(made.stateRoot, IDENTITY).devices).toEqual({});

      const started = startLink({ stateRoot: made.stateRoot, identity: IDENTITY, channel: 'webpush', actor: 'ada' });
      if (!started.ok) throw new Error(started.reason);
      // The host mints 128 random bits for the page, never a six-digit chat code, and the page refuses one.
      expect(started.value.code).toMatch(WEBPUSH_LINK_CODE_PATTERN);
      const sixDigits = await postJson(base, '/api/subscribe', { conversation: 'phone', code: '123456', subscription });
      expect(sixDigits).toMatchObject({ status: 400, data: { error: 'webpush-code-invalid' } });
      const linked = await postJson(base, '/api/subscribe', { conversation: 'phone', code: started.value.code, subscription });
      expect(linked).toEqual({ status: 200, data: { reply: 'Linked. This chat now answers as ada.' } });
      const deviceId = deviceIdFor(subscription.endpoint);
      expect(readSubscriptions(made.stateRoot, IDENTITY).devices[deviceId]).toMatchObject({ conversation: 'phone', endpoint: subscription.endpoint });
      const links = readLinks(made.stateRoot, IDENTITY);
      expect(links.ok && links.value.links[`webpush:${deviceId}`]?.actor).toBe('ada');
    } finally {
      await adapter.stop();
      await running;
    }
  }, 120_000);

  it('replay: a valid token answers its prompt once and the same token posted again is refused', async () => {
    const made = world();
    const service = await pushService();
    const logs: string[] = [];
    const adapter = transport(made, logs);
    const { base, running } = await serve(adapter);
    try {
      seedWebPushDevice({ stateRoot: made.stateRoot, identity: IDENTITY, checkoutRoot: made.checkoutRoot, env: made.env }, 'ada', `${service.origin}/push/one`);
      const item = prompt(made);
      const ref = await sendPrompt(adapter, service, item);

      const view = await postJson(base, '/api/prompt', { ref });
      expect(view.status).toBe(200);
      const choices = view.data.choices as { choice: number; label: string; token: string }[];
      expect(choices.map((choice) => choice.label)).toEqual(['merge', 'wait']);

      const first = await postJson(base, '/api/answer', { itemId: item.id, choice: 1, token: choices[0].token });
      expect(first).toEqual({ status: 200, data: { reply: `Answer 1 recorded for item ${item.id} by ada. The run resumes.`, reason: null } });
      const answered = readNeedsYouItem(made.stateRoot, IDENTITY, item.id);
      if (!answered.ok) throw new Error(answered.reason);
      expect(answered.value.answer).toMatchObject({ text: 'merge', by: 'ada', surface: 'channel:webpush' });

      const replayed = await postJson(base, '/api/answer', { itemId: item.id, choice: 1, token: choices[0].token });
      expect(replayed).toEqual({ status: 409, data: { error: 'webpush-token-replayed' } });
      // The other choice's token reaches the answer path, which finds the item already answered and records nothing.
      const other = await postJson(base, '/api/answer', { itemId: item.id, choice: 2, token: choices[1].token });
      expect(other.status).toBe(200);
      expect(other.data.reason).toBe('item-answered-differently');
      const after = readNeedsYouItem(made.stateRoot, IDENTITY, item.id);
      expect(after.ok && after.value.answer).toEqual(answered.value.answer);
      // The page reference is gone once answered, so the notice's link opens nothing that answers.
      expect((await postJson(base, '/api/prompt', { ref })).status).toBe(410);
      expect(logs.join('\n')).not.toContain(choices[0].token);
    } finally {
      await adapter.stop();
      await running;
      await service.close();
    }
  }, 120_000);

  it('forged: a token made with another key, or posted with another choice, is refused and answers nothing', async () => {
    const made = world();
    const service = await pushService();
    const adapter = transport(made);
    const { base, running } = await serve(adapter);
    try {
      seedWebPushDevice({ stateRoot: made.stateRoot, identity: IDENTITY, checkoutRoot: made.checkoutRoot, env: made.env }, 'ada', `${service.origin}/push/one`);
      const item = prompt(made);
      const ref = await sendPrompt(adapter, service, item);
      const choices = (await postJson(base, '/api/prompt', { ref })).data.choices as { token: string }[];

      const forged = issueAnswerToken('an-attacker-key-that-is-not-the-host-key', item.id, 1).token;
      expect(await postJson(base, '/api/answer', { itemId: item.id, choice: 1, token: forged })).toEqual({ status: 403, data: { error: 'webpush-token-forged' } });
      // The token of choice 2 does not answer choice 1, because the HMAC binds the pair.
      expect(await postJson(base, '/api/answer', { itemId: item.id, choice: 1, token: choices[1].token })).toEqual({ status: 403, data: { error: 'webpush-token-forged' } });
      const read = readNeedsYouItem(made.stateRoot, IDENTITY, item.id);
      expect(read.ok && read.value.answer).toBeNull();
      // Nothing burnt, so the real token still answers.
      expect((await postJson(base, '/api/answer', { itemId: item.id, choice: 2, token: choices[1].token })).status).toBe(200);
    } finally {
      await adapter.stop();
      await running;
      await service.close();
    }
  }, 120_000);

  it('approval: a yes the host cannot stand behind records nothing and spends no token, and the no answers once', async () => {
    const made = world();
    const service = await pushService();
    const adapter = transport(made);
    const { base, running } = await serve(adapter);
    try {
      seedWebPushDevice({ stateRoot: made.stateRoot, identity: IDENTITY, checkoutRoot: made.checkoutRoot, env: made.env }, 'ada', `${service.origin}/push/one`);
      const item = prompt(made, MERGE);
      const ref = await sendPrompt(adapter, service, item);
      const choices = (await postJson(base, '/api/prompt', { ref })).data.choices as { label: string; token: string }[];
      expect(choices.map((choice) => choice.label)).toEqual(['YES', 'NO']);

      // The run left no record, so nobody knows what else it changed. A second post meets the same refusal, not a spent token.
      for (let post = 0; post < 2; post += 1) {
        const yes = await postJson(base, '/api/answer', { itemId: item.id, choice: 1, token: choices[0].token });
        expect(yes).toMatchObject({ status: 200, data: { reason: 'approval-not-shown' } });
      }
      const open = readNeedsYouItem(made.stateRoot, IDENTITY, item.id);
      expect(open.ok && open.value.answer).toBeNull();

      expect(await postJson(base, '/api/answer', { itemId: item.id, choice: 2, token: choices[1].token })).toMatchObject({ status: 200, data: { reason: null } });
      const refused = readNeedsYouItem(made.stateRoot, IDENTITY, item.id);
      expect(refused.ok && refused.value.answer).toMatchObject({ text: 'no', scope: 'deny', by: 'ada', surface: 'channel:webpush' });
      expect(await postJson(base, '/api/answer', { itemId: item.id, choice: 2, token: choices[1].token })).toEqual({ status: 409, data: { error: 'webpush-token-replayed' } });
    } finally {
      await adapter.stop();
      await running;
      await service.close();
    }
  }, 120_000);

  it.each([
    ['a question with replies', {}],
    ['an approval', MERGE],
  ])('roster: an answer to %s from a device linked to an actor off the roster is refused and records nothing', async (_label, action) => {
    const made = world();
    const service = await pushService();
    const adapter = transport(made);
    const { base, running } = await serve(adapter);
    try {
      seedWebPushDevice({ stateRoot: made.stateRoot, identity: IDENTITY, checkoutRoot: made.checkoutRoot, env: made.env }, 'mallory', `${service.origin}/push/one`);
      const item = prompt(made, action);
      const ref = await sendPrompt(adapter, service, item);
      const choices = (await postJson(base, '/api/prompt', { ref })).data.choices as { token: string }[];
      const refused = await postJson(base, '/api/answer', { itemId: item.id, choice: 1, token: choices[0].token });
      expect(refused).toEqual({ status: 200, data: { reply: "mallory is not an owner or member of this host's roster, so the answer was not recorded.", reason: 'answer-not-approver' } });
      const read = readNeedsYouItem(made.stateRoot, IDENTITY, item.id);
      expect(read.ok && read.value.answer).toBeNull();
    } finally {
      await adapter.stop();
      await running;
      await service.close();
    }
  }, 120_000);

  it('malformed: refuses a body over 1 KB, a body that is not JSON and a body sent as a form', async () => {
    const made = world();
    const adapter = transport(made);
    const { base, running } = await serve(adapter);
    try {
      expect(await postJson(base, '/api/answer', { itemId: 'x', choice: 1, token: 'a'.repeat(2000) })).toEqual({ status: 413, data: { error: 'webpush-body-too-large' } });
      expect(await postJson(base, '/api/answer', '{"itemId": ')).toEqual({ status: 400, data: { error: 'webpush-body-malformed' } });
      expect(await postJson(base, '/api/answer', { itemId: 'x', choice: 'one', token: 't' })).toEqual({ status: 400, data: { error: 'webpush-answer-malformed' } });
      expect(await postJson(base, '/api/answer', 'itemId=x&choice=1', 'application/x-www-form-urlencoded')).toEqual({ status: 415, data: { error: 'webpush-body-malformed' } });
    } finally {
      await adapter.stop();
      await running;
    }
  }, 120_000);
});

// ───────────────────────────────────────────────────────────────────
// 5. HARDENING
// ───────────────────────────────────────────────────────────────────

describe('web push hardening', () => {
  it('takes only a public https push endpoint, by name and by every resolved address', () => {
    expect(endpointUsable('https://fcm.googleapis.com/fcm/send/abc')).toBe(true);
    for (const refused of [
      'http://127.0.0.1:8787/', 'http://[::1]:8787/', 'https://127.0.0.1/', 'https://169.254.169.254/latest', 'https://10.0.0.5/x',
      'https://[::ffff:127.0.0.1]/', 'https://localhost:22/', 'https://printer.local/', 'https://db.internal/', 'https://intranet/',
      'https://user:pass@push.example.net/', 'http://push.example.net/',
    ]) expect(endpointUsable(refused), refused).toBe(false);
    // The loopback fake is taken only behind the test seam.
    expect(endpointUsable('http://127.0.0.1:8787/', true)).toBe(true);

    expect(isPublicAddress('142.250.74.10')).toBe(true);
    expect(isPublicAddress('2a00:1450:4001:82a::200a')).toBe(true);
    for (const refused of [
      '127.0.0.1', '10.1.2.3', '172.20.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '224.0.0.1', '255.255.255.255',
      '::1', '::', 'fe80::1', 'fd00::1', 'ff02::1', '::ffff:127.0.0.1', '::ffff:10.0.0.1', '64:ff9b::a00:1', '2002:a00:1::1', 'not-an-address',
    ]) expect(isPublicAddress(refused), refused).toBe(false);
  });

  it('refuses a push whose name resolves to an internal address, and posts nothing', async () => {
    const made = world();
    const posted: string[] = [];
    const fakeFetch = async (url: string) => {
      posted.push(url);
      return { status: 201, headers: { get: () => null } };
    };
    const conformance = { stateRoot: made.stateRoot, identity: IDENTITY, checkoutRoot: made.checkoutRoot, env: made.env };
    seedWebPushDevice(conformance, 'ada', 'https://push.example.net/send/one');
    for (const internal of ['10.0.0.5', '169.254.169.254', '::ffff:127.0.0.1']) {
      const adapter = transport(made, [], { allowLoopbackEndpoints: false, fetch: fakeFetch, lookup: async () => [{ address: '142.250.74.10', family: 4 }, { address: internal, family: internal.includes(':') ? 6 : 4 }] });
      const sent = await adapter.send({ kind: 'text', idempotencyKey: `r-${internal}`, conversationId: GROUP, text: 'Skilled bot x', itemId: null, choices: null });
      expect(sent, internal).toMatchObject({ ok: false, error: { kind: 'webpush-endpoint-refused' } });
    }
    expect(posted).toEqual([]);
    // A name that resolves only to public addresses is posted to.
    const fine = transport(made, [], { allowLoopbackEndpoints: false, fetch: fakeFetch, lookup: async () => [{ address: '142.250.74.10', family: 4 }] });
    expect((await fine.send({ kind: 'text', idempotencyKey: 'ok', conversationId: GROUP, text: 'Skilled bot x', itemId: null, choices: null })).ok).toBe(true);
    expect(posted).toEqual(['https://push.example.net/send/one']);
  });

  it('refuses a subscribe with an internal or plain http endpoint and stores nothing', async () => {
    const made = world();
    const adapter = transport(made, [], { allowLoopbackEndpoints: false });
    const { base, running } = await serve(adapter);
    try {
      const started = startLink({ stateRoot: made.stateRoot, identity: IDENTITY, channel: 'webpush', actor: 'ada' });
      if (!started.ok) throw new Error(started.reason);
      for (const endpoint of ['https://169.254.169.254/latest', 'http://127.0.0.1:8787/', 'https://localhost/x']) {
        const refused = await postJson(base, '/api/subscribe', { conversation: 'phone', code: started.value.code, subscription: { endpoint, keys: { p256dh: CONFORMANCE_WEBPUSH_DEVICE.p256dh, auth: CONFORMANCE_WEBPUSH_DEVICE.auth } } });
        expect(refused, endpoint).toEqual({ status: 400, data: { error: 'webpush-subscribe-malformed' } });
      }
      expect(readSubscriptions(made.stateRoot, IDENTITY).devices).toEqual({});
    } finally {
      await adapter.stop();
      await running;
    }
  }, 120_000);

  it('keeps wrong codes out of the links file, throttles only them, and links a correct code at once after the limit trips', async () => {
    const made = world();
    const at = Date.parse('2026-12-13T10:00:00.000Z');
    const adapter = transport(made, [], { now: () => new Date(at) });
    const { base, running } = await serve(adapter);
    try {
      const started = startLink({ stateRoot: made.stateRoot, identity: IDENTITY, channel: 'webpush', actor: 'ada', now: new Date(at) });
      if (!started.ok) throw new Error(started.reason);
      const linksBefore = readFileSync(linksFile(made.stateRoot, IDENTITY), 'utf8');
      const wrong = started.value.code === 'A'.repeat(22) ? 'B'.repeat(22) : 'A'.repeat(22);
      const statuses: number[] = [];
      for (let attempt = 0; attempt < WEBPUSH_SUBSCRIBE_FAILURE_LIMIT + 10; attempt += 1) {
        const subscription = { endpoint: `https://push.example.net/send/forged-${attempt}`, keys: { p256dh: CONFORMANCE_WEBPUSH_DEVICE.p256dh, auth: CONFORMANCE_WEBPUSH_DEVICE.auth } };
        statuses.push((await postJson(base, '/api/subscribe', { conversation: 'phone', code: wrong, subscription })).status);
      }
      expect(statuses.filter((status) => status === 403)).toHaveLength(WEBPUSH_SUBSCRIBE_FAILURE_LIMIT);
      expect(statuses.filter((status) => status === 429)).toHaveLength(10);
      // Nothing a wrong code sends reaches the shared links file, and the operator's code is still pending.
      expect(readFileSync(linksFile(made.stateRoot, IDENTITY), 'utf8')).toBe(linksBefore);
      const pending = readLinks(made.stateRoot, IDENTITY);
      expect(pending.ok && pending.value.codes.webpush?.code).toBe(started.value.code);

      // With the limit tripped and the clock not moved, the real code still links the operator's device.
      const subscription = { endpoint: 'https://push.example.net/send/real', keys: { p256dh: CONFORMANCE_WEBPUSH_DEVICE.p256dh, auth: CONFORMANCE_WEBPUSH_DEVICE.auth } };
      const linked = await postJson(base, '/api/subscribe', { conversation: 'phone', code: started.value.code, subscription });
      expect(linked).toEqual({ status: 200, data: { reply: 'Linked. This chat now answers as ada.' } });
      const after = readLinks(made.stateRoot, IDENTITY);
      expect(after.ok && Object.keys(after.value.lockouts)).toEqual([]);
      expect(after.ok && after.value.codes.webpush).toBeUndefined();
    } finally {
      await adapter.stop();
      await running;
    }
  }, 120_000);

  it('roster: a refused press from an off-roster device leaves the approver\'s own token able to answer', async () => {
    const made = world();
    const service = await pushService();
    const adapter = transport(made);
    const { base, running } = await serve(adapter);
    try {
      const conformance = { stateRoot: made.stateRoot, identity: IDENTITY, checkoutRoot: made.checkoutRoot, env: made.env };
      seedWebPushDevice(conformance, 'ada', `${service.origin}/push/ada`);
      // A second device in the same group, linked to an actor the roster does not name.
      const mallory = `${service.origin}/push/mallory`;
      const subscriptions = readSubscriptions(made.stateRoot, IDENTITY);
      writeFileSync(subscriptionsFileOf(made), JSON.stringify({ schemaVersion: 1, devices: { ...subscriptions.devices, [deviceIdFor(mallory)]: { conversation: GROUP, endpoint: mallory, p256dh: CONFORMANCE_WEBPUSH_DEVICE.p256dh, auth: CONFORMANCE_WEBPUSH_DEVICE.auth, subscribedAt: new Date().toISOString() } } }));
      const links = JSON.parse(readFileSync(linksFile(made.stateRoot, IDENTITY), 'utf8')) as { links: Record<string, unknown> };
      links.links[`webpush:${deviceIdFor(mallory)}`] = { channel: 'webpush', chatId: deviceIdFor(mallory), senderId: deviceIdFor(mallory), actor: 'mallory', linkedAt: new Date().toISOString() };
      writeFileSync(linksFile(made.stateRoot, IDENTITY), JSON.stringify(links));

      const item = prompt(made);
      await sendPrompt(adapter, service, item);
      expect(service.taken).toHaveLength(2);
      const refs = Object.entries(readRefs(made.stateRoot, IDENTITY).refs);
      const refOf = (endpoint: string) => (refs.find(([, record]) => record.deviceId === deviceIdFor(endpoint)) as [string, unknown])[0];
      const malloryChoices = (await postJson(base, '/api/prompt', { ref: refOf(mallory) })).data.choices as { token: string }[];
      const adaChoices = (await postJson(base, '/api/prompt', { ref: refOf(`${service.origin}/push/ada`) })).data.choices as { token: string }[];

      const refused = await postJson(base, '/api/answer', { itemId: item.id, choice: 2, token: malloryChoices[1].token });
      expect(refused.data.reason).toBe('answer-not-approver');
      const answered = await postJson(base, '/api/answer', { itemId: item.id, choice: 1, token: adaChoices[0].token });
      expect(answered).toEqual({ status: 200, data: { reply: `Answer 1 recorded for item ${item.id} by ada. The run resumes.`, reason: null } });
    } finally {
      await adapter.stop();
      await running;
      await service.close();
    }
  }, 120_000);

  it('shows the question on the page reached by the reference, while the push still holds none of it', async () => {
    const made = world();
    const service = await pushService();
    const adapter = transport(made);
    const { base, running } = await serve(adapter);
    try {
      seedWebPushDevice({ stateRoot: made.stateRoot, identity: IDENTITY, checkoutRoot: made.checkoutRoot, env: made.env }, 'ada', `${service.origin}/push/one`);
      const item = prompt(made);
      const ref = await sendPrompt(adapter, service, item);
      const view = await postJson(base, '/api/prompt', { ref });
      expect(String(view.data.detail)).toContain(QUESTION);
      expect(JSON.stringify(opened(service.taken[0]))).not.toContain(QUESTION);
    } finally {
      await adapter.stop();
      await running;
      await service.close();
    }
  }, 120_000);

  it('replay: a used token is still refused by a transport started again over the same state, and an expired one is refused', async () => {
    const made = world();
    const service = await pushService();
    let at = Date.now();
    const first = transport(made, [], { now: () => new Date(at) });
    const one = await serve(first);
    let ref = '';
    let choices: { token: string }[] = [];
    let itemId = '';
    try {
      seedWebPushDevice({ stateRoot: made.stateRoot, identity: IDENTITY, checkoutRoot: made.checkoutRoot, env: made.env }, 'ada', `${service.origin}/push/one`);
      const item = prompt(made);
      itemId = item.id;
      ref = await sendPrompt(first, service, item);
      choices = (await postJson(one.base, '/api/prompt', { ref })).data.choices as { token: string }[];
      expect((await postJson(one.base, '/api/answer', { itemId, choice: 1, token: choices[0].token })).status).toBe(200);
    } finally {
      await first.stop();
      await one.running;
    }

    const second = transport(made, [], { now: () => new Date(at) });
    const two = await serve(second);
    try {
      expect(await postJson(two.base, '/api/answer', { itemId, choice: 1, token: choices[0].token })).toEqual({ status: 409, data: { error: 'webpush-token-replayed' } });

      // A second prompt's tokens expire with their reference.
      const later = prompt(made);
      const laterRef = await sendPrompt(second, service, later);
      const laterChoices = (await postJson(two.base, '/api/prompt', { ref: laterRef })).data.choices as { token: string }[];
      at += 8 * 24 * 60 * 60 * 1000;
      expect(await postJson(two.base, '/api/prompt', { ref: laterRef })).toEqual({ status: 410, data: { error: 'webpush-ref-gone' } });
      expect(await postJson(two.base, '/api/answer', { itemId: later.id, choice: 1, token: laterChoices[0].token })).toEqual({ status: 410, data: { error: 'webpush-token-expired' } });
    } finally {
      await second.stop();
      await two.running;
      await service.close();
    }
  }, 120_000);

  it('loopback: refuses a request whose Host names neither the page origin nor the loopback address', async () => {
    const made = world();
    const adapter = transport(made);
    const { running } = await serve(adapter);
    try {
      const bound = adapter.address() as { host: string; port: number };
      const status = (host: string) => new Promise<number>((done, fail) => {
        const outgoing = httpRequest({ host: bound.host, port: bound.port, path: '/', headers: { host } }, (incoming) => {
          incoming.resume();
          done(incoming.statusCode ?? 0);
        });
        outgoing.on('error', fail);
        outgoing.end();
      });
      expect(await status('rebind.attacker.example')).toBe(421);
      expect(await status('bots.example.com')).toBe(200);
      expect(await status(`127.0.0.1:${bound.port}`)).toBe(200);
    } finally {
      await adapter.stop();
      await running;
    }
  }, 120_000);
});
