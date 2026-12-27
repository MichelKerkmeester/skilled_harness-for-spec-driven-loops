// ───────────────────────────────────────────────────────────────────
// MODULE: Credential Gateway Tests
// ───────────────────────────────────────────────────────────────────
//
// Every upstream here is a fake on loopback that records what reached it,
// every key is a marker string and every executor is a fake codex placed
// first on PATH, so no test reaches a provider, spends money, reads a real
// credential or opens a keychain.

import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer, request as httpRequest } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { parseExecutorConfig } from '../../../system-deep-loop/runtime/lib/deep-loop/executor-config.js';
import { dispatchHeadless, METERED_KEYS } from '../lib/dispatch.js';
import {
  GATEWAY_BIND_REFUSED,
  GATEWAY_KEY_SECRETS,
  callEstimateUsd,
  capRefusal,
  gatewayPaths,
  ledgerKeyFor,
  loadGatewayKeys,
  mintRunToken,
  prepareGatewayRun,
  probeGateway,
  raiseLedgerFloor,
  readGatewaySpend,
  readLedger,
  routedChildEnv,
  startGateway,
} from '../lib/gateway.js';
import { routeOutcome } from '../lib/request-drain.js';
import { readRunRecord } from '../lib/run-record.js';
import { runBot } from '../lib/runner.js';
import { setSecret } from '../lib/secrets.js';
import { CHANNEL_BOTS_CLI, temporaryStateRoot } from './channel-support.js';
import { approveBots, botWorld, filesUnder, IDENTITY, writeBot } from './runner-support.js';
import { stressIt } from './stress-support.js';
import { cleanupTemp, tempDir, TEST_MARKER_ENV } from './support.js';

import type { IncomingHttpHeaders, Server } from 'node:http';
import type { DispatchInput } from '../lib/dispatch.js';
import type { GatewayKeys, GatewayPaths, GatewayRoute, RunningGateway } from '../lib/gateway.js';

const closers: Array<() => Promise<void>> = [];

afterEach(async () => {
  for (const close of closers.splice(0).reverse()) await close();
  cleanupTemp();
});

/** The real keys the gateway holds in these tests: markers, never a credential. */
const OPENAI_KEY = 'gateway-test-openai-key-5d1e9b7c';
const ANTHROPIC_KEY = 'gateway-test-anthropic-key-a3f08e26';
const KEYS: GatewayKeys = { openai: OPENAI_KEY, anthropic: ANTHROPIC_KEY };

/**
 * Values a host shell could carry, which a routed child must never start with. Each has a space
 * in it, so no secret scanner reads a marker as a credential; the login keeps the subscription
 * token's prefix, which the gateway drops by.
 */
const HOST_MARKERS = {
  OPENAI_API_KEY: 'host openai key marker 71c4',
  CODEX_API_KEY: 'host codex key marker 0b9e',
  ANTHROPIC_API_KEY: 'host anthropic key marker 6d2a',
  CLAUDE_CODE_OAUTH_TOKEN: 'sk-ant-oat login marker 93f1',
};

/** gpt-6-sol at 2 and 10 dollars per million: 2,000 input and 500 output tokens cost $0.009. */
const PRICED = 'gpt-6-sol';
const CALL_USAGE = { input: 2_000, output: 500 };
const CALL_USD = 0.009;

/**
 * A call that declares a 900-token answer on the priced model: its own estimate prices to just
 * under a cent, so two of them cannot both hold room under a one-cent cap.
 */
const NEAR_CAP_BODY = { model: PRICED, input: 'hello', max_output_tokens: 900 };

/** Wait for a condition the gateway reaches asynchronously, polling no longer than the deadline. */
async function until(condition: () => boolean, deadlineMs = 10_000): Promise<void> {
  const deadline = Date.now() + deadlineMs;
  while (!condition()) {
    if (Date.now() > deadline) throw new Error('timed out waiting for the gateway');
    await new Promise((resolveWait) => setTimeout(resolveWait, 25));
  }
}

interface SeenCall {
  method: string;
  url: string;
  headers: IncomingHttpHeaders;
  body: string;
}

/**
 * A fake provider on loopback. It answers the OpenAI Responses route and the Anthropic Messages
 * route with the usage it is told, streamed when the call asks for a stream. Its first calls can
 * be made to fail, and its answers can be held until the case releases them, so a case can
 * break a call mid-flight or prove two calls overlapped without waiting on a timer.
 */
async function fakeUpstream(
  usage = CALL_USAGE,
  options: { failFirst?: number; hold?: boolean } = {},
): Promise<{ url: string; calls: SeenCall[]; release: () => void; close: () => Promise<void> }> {
  const calls: SeenCall[] = [];
  const held: Array<() => void> = [];
  let holding = options.hold === true;
  const release = (): void => {
    holding = false;
    for (const answer of held.splice(0)) answer();
  };
  const server: Server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => {
      const body = Buffer.concat(chunks).toString('utf8');
      calls.push({ method: req.method ?? '', url: req.url ?? '', headers: req.headers, body });
      const answer = (): void => {
        if (res.destroyed) return;
        if (calls.length <= (options.failFirst ?? 0)) {
          res.writeHead(500, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ error: { type: 'server_error', message: 'the fake refused this call' } }));
          return;
        }
        const parsed = JSON.parse(body || '{}') as { model?: string; stream?: boolean };
        const model = parsed.model ?? PRICED;
        if (req.url?.startsWith('/v1/messages')) {
          const anthropicUsage = { input_tokens: usage.input, output_tokens: usage.output, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };
          if (parsed.stream === true) {
            res.writeHead(200, { 'content-type': 'text/event-stream' });
            res.write(`event: message_start\ndata: ${JSON.stringify({ type: 'message_start', message: { model, usage: { ...anthropicUsage, output_tokens: 1 } } })}\n\n`);
            res.write(`event: content_block_delta\ndata: ${JSON.stringify({ type: 'content_block_delta', delta: { text: 'hi' } })}\n\n`);
            res.end(`event: message_delta\ndata: ${JSON.stringify({ type: 'message_delta', usage: { output_tokens: usage.output } })}\n\n`);
            return;
          }
          res.writeHead(200, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ model, content: [{ type: 'text', text: 'hi' }], usage: anthropicUsage }));
          return;
        }
        const openaiUsage = { input_tokens: usage.input, input_tokens_details: { cached_tokens: 0 }, output_tokens: usage.output };
        if (parsed.stream === true) {
          res.writeHead(200, { 'content-type': 'text/event-stream' });
          res.write(`event: response.output_text.delta\ndata: ${JSON.stringify({ type: 'response.output_text.delta', delta: 'hi' })}\n\n`);
          res.end(`event: response.completed\ndata: ${JSON.stringify({ type: 'response.completed', response: { model, usage: openaiUsage } })}\n\n`);
          return;
        }
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ object: 'response', model, output_text: 'hi', usage: openaiUsage }));
      };
      if (holding) held.push(answer);
      else answer();
    });
  });
  await new Promise<void>((resolveListen) => server.listen(0, '127.0.0.1', () => resolveListen()));
  const address = server.address() as { port: number };
  const close = (): Promise<void> => new Promise((resolveClose) => {
    release();
    server.close(() => resolveClose());
    server.closeAllConnections();
  });
  return { url: `http://127.0.0.1:${address.port}`, calls, release, close };
}

function must<T>(result: { ok: true; value: T } | { ok: false; reason: string; detail?: string }): T {
  if (!result.ok) throw new Error(`${result.reason}: ${result.detail ?? ''}`);
  return result.value;
}

/** A state root with a fake upstream and a running gateway in front of it. */
async function world(options: { usage?: typeof CALL_USAGE; now?: () => Date; keys?: GatewayKeys; stateRoot?: string; failFirst?: number; hold?: boolean } = {}) {
  const stateRoot = options.stateRoot ?? tempDir('bots-gateway-state-');
  const upstream = await fakeUpstream(options.usage, {
    ...(options.failFirst !== undefined ? { failFirst: options.failFirst } : {}),
    ...(options.hold !== undefined ? { hold: options.hold } : {}),
  });
  closers.push(upstream.close);
  const gateway = must(await startGateway({
    stateRoot,
    identity: IDENTITY,
    keys: options.keys ?? KEYS,
    port: 0,
    upstreams: { openai: upstream.url, anthropic: upstream.url },
    ...(options.now !== undefined ? { now: options.now } : {}),
  }));
  closers.push(gateway.close);
  return { stateRoot, paths: gatewayPaths(stateRoot, IDENTITY), upstream, gateway };
}

function token(paths: GatewayPaths, runId: string, extra: { provider?: 'openai' | 'anthropic'; maxCostUsd?: number | null; expiresAt?: string; ledgerKey?: string } = {}): string {
  return mintRunToken(paths, {
    runId,
    provider: extra.provider ?? 'openai',
    ledgerKey: extra.ledgerKey ?? `request-${runId}`,
    maxCostUsd: extra.maxCostUsd ?? null,
    expiresAt: extra.expiresAt ?? new Date(Date.now() + 60_000).toISOString(),
  });
}

async function call(gateway: RunningGateway, runId: string, bearer: string | null, body: Record<string, unknown> = { model: PRICED, input: 'hello' }, provider: 'openai' | 'anthropic' = 'openai') {
  const path = provider === 'openai' ? 'openai/v1/responses' : 'anthropic/v1/messages';
  const answer = await fetch(`${gateway.baseUrl}/r/${runId}/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(bearer === null ? {} : { authorization: `Bearer ${bearer}` }) },
    body: JSON.stringify(body),
  });
  return { status: answer.status, text: await answer.text() };
}

// ───────────────────────────────────────────────────────────────────
// THE GATEWAY SERVICE
// ───────────────────────────────────────────────────────────────────

describe('the credential gateway', () => {
  it('refuses to bind any address but 127.0.0.1 and writes no endpoint', async () => {
    const stateRoot = tempDir('bots-gateway-state-');
    for (const host of ['0.0.0.0', '::', '::1', 'localhost', '192.168.1.10']) {
      expect(await startGateway({ stateRoot, identity: IDENTITY, keys: KEYS, host, port: 0 })).toMatchObject({ ok: false, reason: GATEWAY_BIND_REFUSED });
    }
    expect(existsSync(gatewayPaths(stateRoot, IDENTITY).endpoint)).toBe(false);
  });

  it('forwards a call with its run token carrying the real key, and the token never reaches the upstream', async () => {
    const w = await world();
    const openaiToken = token(w.paths, 'run-a');
    const answered = await call(w.gateway, 'run-a', openaiToken);
    expect(answered.status).toBe(200);
    // The fake upstream answered with usage, the smoke check that the fake reports what the cap reads.
    expect(JSON.parse(answered.text)).toMatchObject({ usage: { input_tokens: 2_000, output_tokens: 500 } });
    const [openaiCall] = w.upstream.calls;
    expect(openaiCall?.url).toBe('/v1/responses');
    expect(openaiCall?.headers.authorization).toBe(`Bearer ${OPENAI_KEY}`);

    const anthropicToken = token(w.paths, 'run-b', { provider: 'anthropic' });
    expect((await call(w.gateway, 'run-b', anthropicToken, { model: 'claude-test-model', max_tokens: 8 }, 'anthropic')).status).toBe(200);
    const anthropicCall = w.upstream.calls[1];
    expect(anthropicCall?.url).toBe('/v1/messages');
    expect(anthropicCall?.headers['x-api-key']).toBe(ANTHROPIC_KEY);
    expect(anthropicCall?.headers.authorization).toBeUndefined();
    for (const seen of w.upstream.calls) expect(JSON.stringify(seen)).not.toMatch(new RegExp(`${openaiToken}|${anthropicToken}`));
  });

  it('refuses a missing, unknown, expired or another run\'s token with 401 and forwards none of them', async () => {
    let clock = new Date('2026-12-13T10:00:00Z');
    const w = await world({ now: () => clock });
    const expired = token(w.paths, 'run-old', { expiresAt: '2026-12-13T10:05:00Z' });
    // An expiry that does not parse is an expiry this process cannot vouch for, so the token is dead.
    const unreadable = token(w.paths, 'run-bad', { expiresAt: 'never' });
    const otherRun = token(w.paths, 'run-b', { expiresAt: '2026-12-13T11:00:00Z' });
    const otherProvider = token(w.paths, 'run-a', { provider: 'anthropic', expiresAt: '2026-12-13T11:00:00Z' });
    clock = new Date('2026-12-13T10:06:00Z');
    const cases: Array<[string, string | null, string]> = [
      ['run-a', null, 'token-unknown'],
      ['run-a', 'f'.repeat(64), 'token-unknown'],
      ['run-old', expired, 'token-expired'],
      ['run-bad', unreadable, 'token-expired'],
      ['run-a', otherRun, 'token-scope'],
      ['run-a', otherProvider, 'token-scope'],
    ];
    for (const [runId, bearer, code] of cases) {
      const answered = await call(w.gateway, runId, bearer);
      expect(answered.status, code).toBe(401);
      expect(answered.text).toContain(code);
    }
    expect(w.upstream.calls).toEqual([]);
  });

  it('refuses the next call once the request has spent its cap, and keeps the cap through a restart', async () => {
    const w = await world();
    const capped = token(w.paths, 'run-a', { maxCostUsd: 0.01 });
    expect((await call(w.gateway, 'run-a', capped)).status).toBe(200);
    // One call short of the cap, so the second still goes; the cap is a ceiling approximate by one call.
    expect((await call(w.gateway, 'run-a', capped)).status).toBe(200);
    const refused = await call(w.gateway, 'run-a', capped);
    expect(refused.status).toBe(402);
    expect(refused.text).toContain('cost-capped: cap-reached');
    expect(refused.text).toContain('$0.018');
    expect(w.upstream.calls).toHaveLength(2);
    const ledger = readLedger(w.paths, 'request-run-a');
    expect(ledger).toMatchObject({ spentUsd: 0.018, inflight: {}, capped: { runId: 'run-a' }, runs: { 'run-a': { calls: 2, spentUsd: 0.018, refused: 1 } } });

    // A restarted gateway reads the same ledger, so the spend survives it.
    await w.gateway.close();
    const again = must(await startGateway({ stateRoot: w.stateRoot, identity: IDENTITY, keys: KEYS, port: 0, upstreams: { openai: w.upstream.url } }));
    closers.push(again.close);
    expect((await call(again, 'run-a', capped)).status).toBe(402);
    expect(w.upstream.calls).toHaveLength(2);
  });

  it('forwards one of six calls that arrive together when their own reserves fill the cap', async () => {
    const w = await world();
    const capped = token(w.paths, 'run-a', { maxCostUsd: 0.01 });
    // This call's own estimate is what it holds: an answer budget of 900 tokens prices just under a cent.
    const estimate = callEstimateUsd(Buffer.from(JSON.stringify(NEAR_CAP_BODY)), PRICED);
    expect(estimate).not.toBeNull();
    expect(estimate ?? 0).toBeGreaterThan(0.005);
    expect(estimate ?? 0).toBeLessThan(0.01);
    const answers = await Promise.all(Array.from({ length: 6 }, () => call(w.gateway, 'run-a', capped, NEAR_CAP_BODY)));
    expect(answers.filter((answer) => answer.status === 200)).toHaveLength(1);
    expect(answers.filter((answer) => answer.status === 402)).toHaveLength(5);
    // One call reached the provider, so the fan-out cannot spend six times the declared cap.
    expect(w.upstream.calls).toHaveLength(1);
    const ledger = readLedger(w.paths, 'request-run-a');
    expect(ledger).toMatchObject({ spentUsd: CALL_USD, inflight: {}, runs: { 'run-a': { calls: 1, refused: 5 } } });
    // The refusal names the room the calls in flight hold, not a figure the request has spent.
    const refused = answers.find((answer) => answer.status === 402);
    expect(refused?.text).toContain('cost-capped: cap-in-flight');
    expect(refused?.text).toContain('of $0.01');
  });

  it('counts settled spend in the room a hold may take, so concurrent calls after spend cannot pass the cap', async () => {
    const w = await world({ hold: true });
    mkdirSync(w.paths.spend, { recursive: true });
    writeFileSync(join(w.paths.spend, 'request-run-a.json'), JSON.stringify({
      key: 'request-run-a',
      spentUsd: 0.005,
      runs: {},
      capped: null,
      updatedAt: null,
      inflight: {},
    }));
    // Two of these calls fit under the whole cap but not under the room the settled spend leaves,
    // so only a hold measured against that room refuses the second one.
    const smallBody = { model: PRICED, input: 'hello', max_output_tokens: 300 };
    const estimate = callEstimateUsd(Buffer.from(JSON.stringify(smallBody)), PRICED) ?? 0;
    const roomUsd = 0.01 - 0.005;
    expect(estimate).toBeGreaterThan(0);
    expect(2 * estimate).toBeLessThanOrEqual(0.01);
    expect(2 * estimate).toBeGreaterThan(roomUsd);
    const capped = token(w.paths, 'run-a', { maxCostUsd: 0.01 });
    // The first call is admitted and held at the provider, so its hold is live when the second arrives.
    const first = call(w.gateway, 'run-a', capped, smallBody);
    await until(() => w.upstream.calls.length === 1);
    // A gateway that wrongly admits the second call holds it at the provider too, so wait for
    // either its refusal or its arrival there rather than for an answer that never comes.
    let secondStatus: number | null = null;
    const second = call(w.gateway, 'run-a', capped, smallBody).then((answer) => {
      secondStatus = answer.status;
    });
    await until(() => secondStatus !== null || w.upstream.calls.length > 1);
    // Only one call reached the provider, so settled spend plus the live hold cannot pass the cap together.
    expect(w.upstream.calls).toHaveLength(1);
    expect(secondStatus).toBe(402);
    w.upstream.release();
    expect((await first).status).toBe(200);
    await second;
  });

  it('releases the room a failed call held, so the next call of the run is forwarded', async () => {
    const w = await world({ failFirst: 1 });
    const capped = token(w.paths, 'run-a', { maxCostUsd: 0.01 });
    expect((await call(w.gateway, 'run-a', capped, NEAR_CAP_BODY)).status).toBe(500);
    // Nothing was spent, and a hold left behind would refuse the next call for room it no longer needs.
    expect(readLedger(w.paths, 'request-run-a').inflight).toEqual({});
    expect((await call(w.gateway, 'run-a', capped, NEAR_CAP_BODY)).status).toBe(200);
    expect(w.upstream.calls).toHaveLength(2);
    expect(readLedger(w.paths, 'request-run-a')).toMatchObject({ spentUsd: CALL_USD, inflight: {}, runs: { 'run-a': { calls: 2 } } });
  });

  it('stops counting a hold whose run is past its token expiry, so a dead call never blocks the request', async () => {
    const w = await world();
    mkdirSync(w.paths.spend, { recursive: true });
    writeFileSync(join(w.paths.spend, 'request-run-a.json'), JSON.stringify({
      key: 'request-run-a',
      spentUsd: 0,
      runs: {},
      capped: null,
      updatedAt: null,
      inflight: { '0d1e2f3a4b5c6d7e': { runId: 'run-gone', usd: 0.5, expiresAt: new Date(Date.now() - 60_000).toISOString() } },
    }));
    const capped = token(w.paths, 'run-a', { maxCostUsd: 0.01 });
    expect((await call(w.gateway, 'run-a', capped, NEAR_CAP_BODY)).status).toBe(200);
    expect(readLedger(w.paths, 'request-run-a')).toMatchObject({ spentUsd: CALL_USD, inflight: {}, runs: { 'run-a': { calls: 1 } } });
  });

  it('charges a cut off call the room it held and releases the hold when its child gives up on the answer', async () => {
    const w = await world({ hold: true });
    const capped = token(w.paths, 'run-a', { maxCostUsd: 0.01 });
    const body = JSON.stringify(NEAR_CAP_BODY);
    const client = httpRequest(`${w.gateway.baseUrl}/r/run-a/openai/v1/responses`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body), authorization: `Bearer ${capped}` },
    }, (answer) => answer.resume());
    client.on('error', () => undefined);
    client.end(body);
    await until(() => w.upstream.calls.length === 1);
    await until(() => Object.values(readLedger(w.paths, 'request-run-a').inflight).some((hold) => hold.runId === 'run-a'));
    // The hold is read from the ledger while the call is live, so the charge is checked against what the gateway reserved rather than a second run of the pricing.
    const held = Object.values(readLedger(w.paths, 'request-run-a').inflight).find((hold) => hold.runId === 'run-a')?.usd;
    // A literal, so a wrong answer-budget estimate or a hold clamped to the cap fails here.
    expect(held).toBeCloseTo(0.009032, 6);
    client.destroy();
    // A call nobody reads may still be billed, so it is charged what it held and its hold is cleared.
    await until(() => readLedger(w.paths, 'request-run-a').runs['run-a']?.unreported === 1);
    const ledger = readLedger(w.paths, 'request-run-a');
    expect(ledger).toMatchObject({ inflight: {}, runs: { 'run-a': { unreported: 1 } } });
    expect(ledger.runs['run-a']?.spentUsd).toBeCloseTo(held ?? Number.NaN, 6);
    expect(ledger.spentUsd).toBeCloseTo(held ?? Number.NaN, 6);
    // The room left is the cap less that charge, and this call alone still takes what is left of it.
    w.upstream.release();
    expect((await call(w.gateway, 'run-a', capped, NEAR_CAP_BODY)).status).toBe(200);
    expect(w.upstream.calls).toHaveLength(2);
  });

  it('forwards every call of a run with no cap and still records its spend', async () => {
    const w = await world();
    const open = token(w.paths, 'run-a');
    for (let index = 0; index < 3; index += 1) expect((await call(w.gateway, 'run-a', open)).status).toBe(200);
    expect(readLedger(w.paths, 'request-run-a')).toMatchObject({ spentUsd: 0.027, capped: null, runs: { 'run-a': { calls: 3 } } });
  });

  it('reads a streamed answer\'s usage from its final event, passes the stream through whole, and caps from the next call', async () => {
    const w = await world({ usage: { input: 2_000, output: 1_000 } });
    const capped = token(w.paths, 'run-a', { maxCostUsd: 0.01 });
    const streamed = await call(w.gateway, 'run-a', capped, { model: PRICED, input: 'hello', stream: true });
    expect(streamed.status).toBe(200);
    expect(streamed.text).toContain('response.output_text.delta');
    expect(streamed.text).toContain('response.completed');
    expect(readLedger(w.paths, 'request-run-a').spentUsd).toBe(0.014);
    expect((await call(w.gateway, 'run-a', capped, { model: PRICED, input: 'again', stream: true })).status).toBe(402);

    // An Anthropic stream carries its input on the start event and its output on the last delta.
    const claude = token(w.paths, 'run-b', { provider: 'anthropic' });
    expect((await call(w.gateway, 'run-b', claude, { model: 'claude-test-model', stream: true, max_tokens: 8 }, 'anthropic')).status).toBe(200);
    expect(readLedger(w.paths, 'request-run-b').runs['run-b']).toMatchObject({ calls: 1, unpriced: 'unpriced:claude-test-model' });
  });

  it('refuses a call that names an unpriced model under a cap, forwarding nothing', async () => {
    const w = await world();
    const capped = token(w.paths, 'run-a', { maxCostUsd: 1 });
    const refused = await call(w.gateway, 'run-a', capped, { model: 'claude-test-model', input: 'hello' });
    expect(refused.status).toBe(402);
    expect(refused.text).toContain('cost-capped: unpriced:claude-test-model');
    expect(w.upstream.calls).toEqual([]);
  });

  it('answers 502 naming the upstream error when the upstream is down, and records it on the run', async () => {
    const w = await world();
    await w.upstream.close();
    const open = token(w.paths, 'run-a');
    const answered = await call(w.gateway, 'run-a', open);
    expect(answered.status).toBe(502);
    expect(answered.text).toContain('upstream-unreachable: ECONNREFUSED');
    expect(readLedger(w.paths, 'request-run-a').runs['run-a']).toMatchObject({ upstreamErrors: 1, spentUsd: 0 });
  });

  stressIt('adds under 20 ms per call against a loopback fake, measured over 100 calls', async () => {
    const w = await world();
    const open = token(w.paths, 'run-a');
    const body = JSON.stringify({ model: PRICED, input: 'hello' });
    const timed = async (url: string, headers: Record<string, string>): Promise<number> => {
      const started = performance.now();
      for (let index = 0; index < 100; index += 1) await (await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body })).text();
      return (performance.now() - started) / 100;
    };
    const direct = await timed(`${w.upstream.url}/v1/responses`, {});
    const routed = await timed(`${w.gateway.baseUrl}/r/run-a/openai/v1/responses`, { authorization: `Bearer ${open}` });
    expect(routed - direct, `direct ${direct.toFixed(2)} ms, routed ${routed.toFixed(2)} ms`).toBeLessThan(20);
  }, 60_000);
});

// ───────────────────────────────────────────────────────────────────
// KEYS AND THE CHILD ENVIRONMENT
// ───────────────────────────────────────────────────────────────────

describe('the keys a gateway holds and the environment a routed child gets', () => {
  it('reads only the two API-key names, never a subscription login, and forwards nothing without a key', async () => {
    const vault = new Map([
      ['claude-code-oauth-token', HOST_MARKERS.CLAUDE_CODE_OAUTH_TOKEN],
      ['openai-api-key', OPENAI_KEY],
    ]);
    const asked: string[] = [];
    const keys = loadGatewayKeys((name) => {
      asked.push(name);
      const value = vault.get(name);
      return value === undefined ? { ok: false, reason: 'secret-missing' } : { ok: true, value };
    });
    expect(asked.sort()).toEqual(Object.values(GATEWAY_KEY_SECRETS).sort());
    expect(keys).toEqual({ openai: OPENAI_KEY });
    // A subscription login stored under the API-key name is still a login, so it is dropped.
    expect(loadGatewayKeys((name) => (name === 'anthropic-api-key' ? { ok: true, value: HOST_MARKERS.CLAUDE_CODE_OAUTH_TOKEN } : { ok: false, reason: 'secret-missing' }))).toEqual({});

    const w = await world({ keys });
    const claude = token(w.paths, 'run-a', { provider: 'anthropic' });
    const answered = await call(w.gateway, 'run-a', claude, { model: 'claude-test-model' }, 'anthropic');
    expect(answered.status).toBe(503);
    expect(answered.text).toContain('gateway-key-missing');
    expect(w.upstream.calls).toEqual([]);
  });

  it('strips every metered key, provider base URL and login from a routed child and sets its run token', () => {
    const env = { PATH: '/usr/bin', HOME: '/home/ada', ...HOST_MARKERS, AZURE_OPENAI_API_KEY: 'azure marker', MISTRAL_API_KEY: 'mistral marker', ANTHROPIC_BASE_URL: 'https://elsewhere.example', CLAUDE_CODE_USE_BEDROCK: '1' };
    const openai = routedChildEnv(env, 'openai', 'http://127.0.0.1:47810', 'run-a', 'run-token');
    expect(openai).toEqual({ PATH: '/usr/bin', HOME: '/home/ada', OPENAI_BASE_URL: 'http://127.0.0.1:47810/r/run-a/openai/v1', OPENAI_API_KEY: 'run-token' });
    const anthropic = routedChildEnv(env, 'anthropic', 'http://127.0.0.1:47810', 'run-a', 'run-token');
    expect(anthropic).toEqual({ PATH: '/usr/bin', HOME: '/home/ada', ANTHROPIC_BASE_URL: 'http://127.0.0.1:47810/r/run-a/anthropic', ANTHROPIC_AUTH_TOKEN: 'run-token' });
    // Every key the metered guard knows is gone, so a key added to that list cannot slip past routing.
    for (const key of METERED_KEYS) expect(anthropic[key] === undefined || anthropic[key] === 'run-token', key).toBe(true);
  });
});

// ───────────────────────────────────────────────────────────────────
// ROUTED DISPATCH
// ───────────────────────────────────────────────────────────────────

/**
 * A fake codex: it calls the Responses route of whatever base URL its environment names, as many
 * times as the prompt's `CALLS=` line says, with the model its `MODEL=` line names, and writes the
 * environment it saw and the status of each call under its home.
 */
const FAKE_CODEX = `'use strict';
const fs = require('node:fs');
const path = require('node:path');
if (process.argv.includes('--version')) { process.stdout.write('codex-cli 0.0.0-fake\\n'); process.exit(0); }
const prompt = fs.readFileSync(0, 'utf8');
const calls = Number((/CALLS=(\\d+)/.exec(prompt) || [])[1] || '1');
const model = (/MODEL=([A-Za-z0-9._-]+)/.exec(prompt) || [])[1] || '${PRICED}';
(async () => {
  const statuses = [];
  for (let index = 0; index < calls; index += 1) {
    try {
      const answer = await fetch(process.env.OPENAI_BASE_URL + '/responses', { method: 'POST', headers: { authorization: 'Bearer ' + process.env.OPENAI_API_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ model, input: 'hello' }) });
      await answer.text();
      statuses.push(answer.status);
    } catch (error) {
      statuses.push(String((error && error.cause && error.cause.code) || error));
    }
  }
  fs.writeFileSync(path.join(process.env.HOME, 'fake-codex.json'), JSON.stringify({ env: process.env, statuses }));
  process.stdout.write('fake codex done\\n');
})();
`;

function fakeCodexDir(): string {
  const dir = tempDir('bots-gateway-bin-');
  writeFileSync(join(dir, 'fake-codex.cjs'), FAKE_CODEX);
  writeFileSync(join(dir, 'codex'), '#!/bin/sh\nexec node "$(dirname "$0")/fake-codex.cjs" "$@"\n');
  chmodSync(join(dir, 'codex'), 0o755);
  return dir;
}

function childSaw(home: string): { env: Record<string, string>; statuses: Array<number | string> } | null {
  const path = join(home, 'fake-codex.json');
  return existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as { env: Record<string, string>; statuses: Array<number | string> }) : null;
}

const CODEX = parseExecutorConfig({ kind: 'cli-codex', model: PRICED, sandboxMode: 'read-only', timeoutSeconds: 60 });

function routedInput(stateRoot: string, input: { runId: string; prompt: string; route?: Partial<GatewayRoute> }): DispatchInput & { home: string } {
  const folder = tempDir('bots-gateway-run-');
  writeFileSync(join(folder, 'state.jsonl'), '');
  const home = tempDir('bots-gateway-home-');
  return {
    home,
    executor: CODEX,
    prompt: input.prompt,
    cwd: tempDir('bots-gateway-cwd-'),
    runId: input.runId,
    parentEnv: { PATH: `${fakeCodexDir()}:${dirname(process.execPath)}:/usr/bin:/bin`, HOME: home, TMPDIR: tempDir('bots-gateway-tmp-'), ...TEST_MARKER_ENV, ...HOST_MARKERS },
    boundSeconds: 60,
    boundIsBudget: false,
    stateLogPath: join(folder, 'state.jsonl'),
    receiptDir: join(folder, 'receipts'),
    stdoutLogPath: join(folder, 'stdout.log'),
    guard: { ancestryCmdlines: [], statePaths: [] },
    metered: true,
    gateway: { stateRoot, identity: IDENTITY, requestId: null, resumedRunId: null, maxCostUsd: null, model: PRICED, ...input.route },
  };
}

describe('a routed dispatch', () => {
  it('reaches the upstream only through the gateway, with no real key in the child, and takes the gateway\'s count', async () => {
    const w = await world();
    const input = routedInput(w.stateRoot, { runId: 'run-routed', prompt: 'CALLS=2' });
    const outcome = await dispatchHeadless(input);
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ clean: true, dispatched: true, gatewayCost: { costUsd: 2 * CALL_USD, costSource: 'gateway' } });
    const seen = childSaw(input.home);
    expect(seen?.statuses).toEqual([200, 200]);
    expect(seen?.env.OPENAI_BASE_URL).toBe(`${w.gateway.baseUrl}/r/run-routed/openai/v1`);
    expect(seen?.env.OPENAI_API_KEY).toMatch(/^[0-9a-f]{64}$/);
    const childEnv = JSON.stringify(seen?.env);
    for (const value of [...Object.values(HOST_MARKERS), OPENAI_KEY, ANTHROPIC_KEY]) expect(childEnv).not.toContain(value);
    expect(Object.keys(seen?.env ?? {}).filter((key) => key === 'CODEX_API_KEY' || key === 'CLAUDE_CODE_OAUTH_TOKEN' || key === 'ANTHROPIC_API_KEY')).toEqual([]);
    expect(w.upstream.calls.map((seenCall) => seenCall.headers.authorization)).toEqual([`Bearer ${OPENAI_KEY}`, `Bearer ${OPENAI_KEY}`]);
    // The token is revoked once the run ends, so it opens nothing afterwards.
    expect(readdirSync(w.paths.tokens)).toEqual([]);
    expect((await call(w.gateway, 'run-routed', seen?.env.OPENAI_API_KEY ?? null)).status).toBe(401);

    // No file the run, the gateway or the child wrote holds a real key or a host credential.
    const written = [w.stateRoot, input.home, dirname(input.stateLogPath), input.cwd].flatMap(filesUnder);
    expect(written.length).toBeGreaterThan(3);
    for (const file of written) {
      const text = readFileSync(file, 'utf8');
      for (const value of [OPENAI_KEY, ANTHROPIC_KEY, ...Object.values(HOST_MARKERS)]) expect(text.includes(value), `${file} holds ${value}`).toBe(false);
    }
  }, 60_000);

  it('ends a run cost-capped once a call of it is refused at the cap, with the gateway\'s figure', async () => {
    const w = await world();
    const input = routedInput(w.stateRoot, { runId: 'run-capped', prompt: 'CALLS=3', route: { requestId: 'req-1', maxCostUsd: 0.01 } });
    const outcome = await dispatchHeadless(input);
    expect(outcome).toMatchObject({ clean: false, reason: 'cost-capped', class: 'budget', detail: expect.stringMatching(/^cap-reached:/), gatewayCost: { costUsd: 0.018, costSource: 'gateway' } });
    expect(childSaw(input.home)?.statuses).toEqual([200, 200, 402]);
    // The drain never runs a capped run again.
    expect(routeOutcome({ kind: 'failed', reason: 'cost-capped', class: 'budget', runId: 'run-capped', recordPath: null, recursionGuard: false })).toMatchObject({ kind: 'quarantine', reason: 'cost-capped' });
  }, 60_000);

  it('refuses a routed run before any child starts when no gateway answers, and never goes direct', async () => {
    const stateRoot = tempDir('bots-gateway-state-');
    const upstream = await fakeUpstream();
    closers.push(upstream.close);
    const noEndpoint = routedInput(stateRoot, { runId: 'run-down', prompt: 'CALLS=1' });
    expect(await dispatchHeadless(noEndpoint)).toMatchObject({ clean: false, reason: 'gateway-unavailable', dispatched: false });
    expect(childSaw(noEndpoint.home)).toBeNull();

    // An endpoint left by a gateway that died points at a port nothing answers on.
    const stopped = await world({ stateRoot });
    const endpoint = readFileSync(stopped.paths.endpoint, 'utf8');
    await stopped.gateway.close();
    writeFileSync(stopped.paths.endpoint, endpoint);
    const stale = routedInput(stateRoot, { runId: 'run-stale', prompt: 'CALLS=1' });
    const outcome = await dispatchHeadless(stale);
    expect(outcome).toMatchObject({ clean: false, reason: 'gateway-unavailable', dispatched: false });
    expect(outcome.detail).toContain('no gateway answered');
    expect(childSaw(stale.home)).toBeNull();
    expect([...upstream.calls, ...stopped.upstream.calls]).toEqual([]);
  }, 60_000);

  it('refuses a routed run as seatbelt-unavailable without attaching a gateway cost', async () => {
    const w = await world();
    const input = routedInput(w.stateRoot, { runId: 'run-seatbelt', prompt: 'CALLS=1' });
    const outcome = await dispatchHeadless({ ...input, confinement: 'seatbelt', sandboxExecPath: join(input.cwd, 'absent-sandbox-exec') });
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ clean: false, reason: 'seatbelt-unavailable', dispatched: false });
    expect(outcome.gatewayCost).toBeUndefined();
    expect(childSaw(input.home)).toBeNull();
    expect(w.upstream.calls).toEqual([]);
  }, 30_000);

  it('settles a run whose call is still held as unreported, not $0, in agreement with the ledger', async () => {
    const w = await world({ hold: true });
    const prepared = await prepareGatewayRun({
      route: { stateRoot: w.stateRoot, identity: IDENTITY, requestId: null, resumedRunId: null, maxCostUsd: 1, model: PRICED },
      kind: 'cli-codex',
      runId: 'run-held',
      boundSeconds: 60,
      env: {},
    });
    expect(prepared.kind).toBe('routed');
    if (prepared.kind !== 'routed') return;
    const controller = new AbortController();
    const pending = fetch(`${prepared.env.OPENAI_BASE_URL as string}/responses`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${prepared.env.OPENAI_API_KEY as string}` },
      body: JSON.stringify({ model: PRICED, input: 'hello' }),
      signal: controller.signal,
    }).then((answer) => answer.text()).catch(() => null);
    await until(() => w.upstream.calls.length === 1
      && Object.values(readLedger(w.paths, 'run-run-held').inflight).some((hold) => hold.runId === 'run-held'));
    // The hold is read from the ledger while the call is live, so the charge is checked against what the gateway reserved rather than a second run of the pricing.
    const held = Object.values(readLedger(w.paths, 'run-run-held').inflight).find((hold) => hold.runId === 'run-held')?.usd;
    // A literal, so a wrong answer-budget estimate or a hold clamped to the cap fails here.
    expect(held).toBeCloseTo(0.04098, 6);
    const settled = prepared.settle();
    expect(settled.cost).toEqual({ costUsd: null, costSource: 'unreported' });

    controller.abort();
    await pending;
    await until(() => readLedger(w.paths, 'run-run-held').runs['run-held']?.unreported === 1);
    // The abandoned call is charged what it held, so the ledger records that charge even though the run settled as unreported.
    const ledger = readLedger(w.paths, 'run-run-held');
    expect(ledger).toMatchObject({ inflight: {}, runs: { 'run-held': { unreported: 1 } } });
    expect(ledger.runs['run-held']?.spentUsd).toBeCloseTo(held ?? Number.NaN, 6);
    expect(ledger.spentUsd).toBeCloseTo(held ?? Number.NaN, 6);
  }, 30_000);
});

// ───────────────────────────────────────────────────────────────────
// ONE CAP PER REQUEST
// ───────────────────────────────────────────────────────────────────

describe('the spend ledger', () => {
  it('keys a retry, a resume and a recovery of one request to one ledger, and a direct run to its own', () => {
    const paths = gatewayPaths(tempDir('bots-gateway-state-'), IDENTITY);
    expect(ledgerKeyFor(paths, { requestId: 'req-1', resumedRunId: null, runId: 'run-1' })).toBe('request-req-1');
    // A retry and a recovery keep the request id; only the run id is new.
    expect(ledgerKeyFor(paths, { requestId: 'req-1', resumedRunId: null, runId: 'run-2' })).toBe('request-req-1');
    // A resume is a request of its own, so it finds the ledger through the run it continues.
    token(paths, 'run-1', { ledgerKey: 'request-req-1' });
    expect(ledgerKeyFor(paths, { requestId: 'req-resume', resumedRunId: 'run-1', runId: 'run-3' })).toBe('request-req-1');
    expect(ledgerKeyFor(paths, { requestId: null, resumedRunId: null, runId: 'run-direct' })).toBe('run-run-direct');
    // An id that is not a safe file name is keyed by its digest, never written as a path.
    expect(ledgerKeyFor(paths, { requestId: '../etc/passwd', resumedRunId: null, runId: 'run-4' })).toMatch(/^request-[0-9a-f]{40}$/);
  });

  it('draws on an explicit ledger key before the resume and request ledgers, and ignores an unsafe one', () => {
    const paths = gatewayPaths(tempDir('bots-gateway-state-'), IDENTITY);
    token(paths, 'run-1', { ledgerKey: 'request-req-1' });
    expect(ledgerKeyFor(paths, { requestId: 'req-new', resumedRunId: 'run-1', runId: 'run-bridged', ledgerKey: 'ready-ready-1' })).toBe('ready-ready-1');
    expect(ledgerKeyFor(paths, { requestId: 'req-new', resumedRunId: 'run-1', runId: 'run-bridged', ledgerKey: '../x' })).toBe('request-req-1');
    expect(ledgerKeyFor(paths, { requestId: 'req-new', resumedRunId: null, runId: 'run-bridged', ledgerKey: '../x' })).toBe('request-req-new');
  });

  it('raises an empty ready ledger to another host\'s floor, carries that spend, and leaves a higher ledger alone', () => {
    const stateRoot = tempDir('bots-gateway-state-');
    const paths = gatewayPaths(stateRoot, IDENTITY);
    const at = new Date('2026-12-16T12:00:00.000Z');
    raiseLedgerFloor(stateRoot, IDENTITY, 'ready-ready-1', 0.008, at);
    const raised = readLedger(paths, 'ready-ready-1');
    expect(raised).toMatchObject({ key: 'ready-ready-1', spentUsd: 0.008, carriedUsd: 0.008, updatedAt: at.toISOString() });

    const before = readFileSync(join(paths.spend, 'ready-ready-1.json'), 'utf8');
    raiseLedgerFloor(stateRoot, IDENTITY, 'ready-ready-1', 0.004, new Date(at.getTime() + 1_000));
    expect(readFileSync(join(paths.spend, 'ready-ready-1.json'), 'utf8')).toBe(before);

    for (const [index, floor] of [Number.NaN, -0.01, 0].entries()) {
      const key = `ready-ignored-${index}`;
      raiseLedgerFloor(stateRoot, IDENTITY, key, floor, at);
      expect(existsSync(join(paths.spend, `${key}.json`))).toBe(false);
    }

    // The floor counts against the cap, so a cap equal to the other host's spend refuses this run.
    expect(capRefusal({ maxCostUsd: 0.008, model: PRICED, ledger: raised })).toMatch(/^cap-reached:/);
  });

  it('reads a ready ledger keyed to a bridged run with its spend net of carried spend', () => {
    const stateRoot = tempDir('bots-gateway-state-');
    const paths = gatewayPaths(stateRoot, IDENTITY);
    mkdirSync(paths.spend, { recursive: true });
    const updatedAt = '2026-12-16T12:00:00.000Z';
    writeFileSync(join(paths.spend, 'ready-ready-1.json'), JSON.stringify({
      key: 'ready-ready-1',
      spentUsd: 0.012,
      carriedUsd: 0.008,
      runs: {},
      inflight: {},
      capped: null,
      updatedAt,
    }));
    expect(readGatewaySpend(stateRoot, IDENTITY)).toEqual({
      ok: true,
      value: [{ botId: null, requestId: null, runId: null, readyId: 'ready-1', usd: 0.004, at: updatedAt }],
    });
  });

  it('refuses the retry, the resume and the recovery of a capped request before any child starts, and lets a direct run go', async () => {
    const w = await world();
    const first = routedInput(w.stateRoot, { runId: 'run-first', prompt: 'CALLS=3', route: { requestId: 'req-1', maxCostUsd: 0.01 } });
    expect(await dispatchHeadless(first)).toMatchObject({ reason: 'cost-capped' });
    const callsAfterFirst = w.upstream.calls.length;

    // A retry and a recovery reach the gateway with the same request id, cap and prompt and differ
    // only in the run id, so one dispatch stands for both; the ledger-key test above already checks
    // that both keep the request id.
    const retryOrRecovery = routedInput(w.stateRoot, { runId: 'run-retry', prompt: 'CALLS=1', route: { requestId: 'req-1', maxCostUsd: 0.01 } });
    const resume = routedInput(w.stateRoot, { runId: 'run-resume', prompt: 'CALLS=1', route: { requestId: 'req-resume', resumedRunId: 'run-first', maxCostUsd: 0.01 } });
    for (const input of [retryOrRecovery, resume]) {
      const outcome = await dispatchHeadless(input);
      expect(outcome, input.runId).toMatchObject({ clean: false, reason: 'cost-capped', dispatched: false, detail: expect.stringMatching(/^cap-reached:/) });
      expect(childSaw(input.home), input.runId).toBeNull();
    }
    expect(w.upstream.calls).toHaveLength(callsAfterFirst);

    // A direct run of the same bot has no request, so its spend starts from nothing.
    const direct = routedInput(w.stateRoot, { runId: 'run-direct', prompt: 'CALLS=1', route: { maxCostUsd: 0.01 } });
    expect(await dispatchHeadless(direct)).toMatchObject({ clean: true, gatewayCost: { costUsd: CALL_USD, costSource: 'gateway' } });
  }, 90_000);

  it('refuses a capped run whose model has no price before it starts, and runs the same model with no cap', async () => {
    const w = await world();
    const capped = routedInput(w.stateRoot, { runId: 'run-unpriced', prompt: 'CALLS=1 MODEL=claude-test-model', route: { maxCostUsd: 1, model: 'claude-test-model' } });
    expect(await dispatchHeadless(capped)).toMatchObject({ clean: false, reason: 'cost-capped', detail: 'unpriced:claude-test-model', dispatched: false });
    const unpinned = routedInput(w.stateRoot, { runId: 'run-unpinned', prompt: 'CALLS=1', route: { maxCostUsd: 1, model: null } });
    expect(await dispatchHeadless(unpinned)).toMatchObject({ clean: false, reason: 'cost-capped', detail: 'unpriced:unknown', dispatched: false });
    expect(childSaw(capped.home)).toBeNull();
    expect(w.upstream.calls).toEqual([]);

    const open = routedInput(w.stateRoot, { runId: 'run-open', prompt: 'CALLS=1 MODEL=claude-test-model', route: { maxCostUsd: null, model: 'claude-test-model' } });
    const outcome = await dispatchHeadless(open);
    expect(outcome).toMatchObject({ clean: true, dispatched: true, gatewayCost: { costUsd: null, costSource: 'unpriced:claude-test-model' } });
  }, 60_000);
});

// ───────────────────────────────────────────────────────────────────
// A ROUTED BOT, END TO END
// ───────────────────────────────────────────────────────────────────

describe('a routed bot run', () => {
  it('records a capped run as cost-capped with the gateway as its cost source, and refuses the request\'s next run unstarted', async () => {
    const bin = fakeCodexDir();
    const w = botWorld({ PATH: [bin, dirname(process.execPath), '/usr/bin', '/bin'].join(':') });
    writeBot(w, 'capped', [
      '---',
      'id: capped',
      'trigger: {kind: manual}',
      `runtime: {kind: cli-codex, model: ${PRICED}}`,
      'isolation: shared',
      'metered: true',
      'gateway: true',
      'budget: {maxCostUsd: 0.01}',
      '---',
      'Answer the question. CALLS=3',
      '',
    ].join('\n'));
    approveBots(w);
    const upstream = await fakeUpstream();
    closers.push(upstream.close);
    const gateway = must(await startGateway({ stateRoot: w.stateRoot, identity: IDENTITY, keys: KEYS, port: 0, upstreams: { openai: upstream.url } }));
    closers.push(gateway.close);

    const request = { kind: 'queued' as const, requestId: 'req-capped', source: 'test', firedSlot: null, prompt: 'Go.' };
    const outcome = await runBot(w.input('capped', { request }));
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ kind: 'failed', reason: 'cost-capped' });
    if (outcome.kind !== 'failed') throw new Error('expected a failed run');
    const record = must(readRunRecord(w.stateRoot, IDENTITY, outcome.runId)).record;
    expect(record.exit).toMatchObject({ reason: 'cost-capped', class: 'budget', detail: 'cap-reached: spent $0.018 of $0.01' });
    expect(record.budget.measured).toMatchObject({ costUsd: 0.018, costSource: 'gateway' });
    expect(record.budget.declared.maxCostUsd).toBe(0.01);
    expect(upstream.calls).toHaveLength(2);

    const again = await runBot(w.input('capped', { request }));
    expect(again).toMatchObject({ kind: 'failed', reason: 'cost-capped' });
    expect(upstream.calls).toHaveLength(2);
  }, 120_000);

  it('records a routed run refused before any child starts with null cost, not $0', async () => {
    const bin = fakeCodexDir();
    const w = botWorld({ PATH: [bin, dirname(process.execPath), '/usr/bin', '/bin'].join(':') });
    writeBot(w, 'refused', [
      '---',
      'id: refused',
      'trigger: {kind: manual}',
      `runtime: {kind: cli-codex, model: ${PRICED}}`,
      'isolation: shared',
      'metered: true',
      'gateway: true',
      '---',
      'Answer the question.',
      '',
    ].join('\n'));
    approveBots(w);
    const upstream = await fakeUpstream();
    closers.push(upstream.close);
    const gateway = must(await startGateway({ stateRoot: w.stateRoot, identity: IDENTITY, keys: KEYS, port: 0, upstreams: { openai: upstream.url } }));
    closers.push(gateway.close);

    const outcome = await runBot(w.input('refused', {
      buildCommand: () => {
        throw new Error('refused before any child starts');
      },
    }));
    expect(outcome).toMatchObject({ kind: 'failed', reason: 'executor-command-invalid' });
    if (outcome.kind !== 'failed') throw new Error('expected a failed run');
    const record = must(readRunRecord(w.stateRoot, IDENTITY, outcome.runId)).record;
    expect(record.budget.measured).toMatchObject({ costUsd: null, costSource: null });
    expect(upstream.calls).toEqual([]);
  }, 120_000);
});

// ───────────────────────────────────────────────────────────────────
// THE GATEWAY VERB
// ───────────────────────────────────────────────────────────────────

/** The gateway verb body, loaded once from the CLI, so a case can hand it a port and a signal. */
const cli = createRequire(import.meta.url)(CHANNEL_BOTS_CLI) as {
  parseArgs: (argv: string[]) => Record<string, unknown>;
  runGatewayVerb: (argv: string[], io: { env: NodeJS.ProcessEnv; stderr: { write(text: string): void }; signal?: AbortSignal; port?: number }) => Promise<number>;
};

describe('bots gateway serve', () => {
  it('refuses to start inside a bot run, before it reads anything', async () => {
    expect(cli.parseArgs(['gateway', 'serve'])).toMatchObject({ verb: 'gateway', args: ['serve'] });
    expect(cli.parseArgs(['gateway'])).toMatchObject({ error: 'gateway needs serve' });
    let stderr = '';
    const code = await cli.runGatewayVerb(['gateway', 'serve'], { env: { AI_SESSION_CHILD: '1' }, stderr: { write: (text) => { stderr += text; } } });
    expect(code).toBe(2);
    expect(stderr).toBe('bots: child-write-refused: gateway runs no write inside a bot run\n');
  });

  it('serves on loopback with the vault key it names, never printing it, and stops when aborted', async () => {
    const w = temporaryStateRoot();
    expect(setSecret({ stateRoot: w.stateRoot, identity: w.identity, name: 'openai-api-key', value: OPENAI_KEY, store: 'file', setBy: null }).ok).toBe(true);
    let stderr = '';
    const controller = new AbortController();
    const run = cli.runGatewayVerb(['gateway', 'serve', '--repo', w.checkoutRoot], { env: w.env, stderr: { write: (text) => { stderr += text; } }, signal: controller.signal, port: 0 });
    const deadline = Date.now() + 20_000;
    while (!stderr.includes('listening on') && Date.now() < deadline) await new Promise((resolveWait) => setTimeout(resolveWait, 50));
    expect(stderr).toMatch(/^bots: gateway listening on 127\.0\.0\.1:\d+; keys held for openai\n$/);
    expect(await probeGateway(gatewayPaths(w.stateRoot, w.identity))).toMatchObject({ ok: true });
    controller.abort();
    expect(await run).toBe(0);
    expect(stderr).not.toContain(OPENAI_KEY);
    // A stopped gateway takes its endpoint with it, so the next routed run is refused rather than sent anywhere.
    expect(existsSync(gatewayPaths(w.stateRoot, w.identity).endpoint)).toBe(false);
  }, 60_000);
});
