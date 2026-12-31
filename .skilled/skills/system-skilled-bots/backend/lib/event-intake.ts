// ───────────────────────────────────────────────────────────────────
// MODULE: Event Intake Listener
// ───────────────────────────────────────────────────────────────────
//
// An operator-side listener that takes one provider's webhooks on
// 127.0.0.1 only. It checks the body size, then the signature over the
// raw bytes, then the signed timestamp where the provider sends one, then
// reads the event, filters it against each bot's event start and enqueues
// one request per matching bot. A duplicate, a filtered event and a paused
// or disabled bot are all answered 200, so a provider never retries them.
// The intake is never a bot: the CLI refuses it inside a bot run. The
// signing secret is read from the vault when the listener starts and never
// appears in a log line or an answer.

import { createServer } from 'node:http';
import { existsSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { botsFolder } from './bots-folder.cjs';
import { translateCronStarts } from './cron-translator.js';
import { definitionPath, readDefinition } from './definition.js';
import { adapterFor, checkTimestamp, readEventId, readEventName, timestampSignedSources, verifySignature } from './event-adapters.js';
import { enqueueRequest, pruneSeenMarkers, queueContext, queueFolders } from './request-queue.js';
import { buildRequest, deriveIdempotencyKey, eventDigest, eventMatchesStart, renderEventFields, seenMarkerText } from './request-record.js';
import { httpsAddress, readRunRecord, writeRunRecord } from './run-record.js';
import { checkStartsFloor, cronExpressions } from './routine.js';
import { resolveSecret } from './secrets.js';
import { schedulePeriodSeconds } from './slot-accounting.js';
import { identityStatePaths, isSafeSegment, writeGenerationStamp } from './state-root.js';
import { readSwitch } from './switches.js';

import type { IncomingMessage, ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { PollCatchUp, Trigger } from './definition.js';
import type { EventAdapter, IntakeHeaders, IntakeProvider } from './event-adapters.js';
import type { Result } from './repo-config.js';
import type { EnqueueResult } from './request-queue.js';
import type { DeliveryEntry, PullRequestEvidence, RunRecord } from './run-record.js';
import type { QueuedRequest } from './request-record.js';
import type { SecretStoreOptions } from './secrets.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The one address the intake binds, so a webhook is never taken from a public interface. */
export const INTAKE_HOST = '127.0.0.1';

/** The port the intake binds when the operator names none. */
export const DEFAULT_INTAKE_PORT = 47800;

/** The path that answers whether the listener is up. It reads no body. */
export const HEALTH_PATH = '/healthz';

/** The path a provider posts its events to. */
export const EVENT_PATH = '/';

/** The vault name one provider's signing secret is stored under unless the operator names another. */
export function defaultSecretName(provider: IntakeProvider): string {
  return `${provider}-webhook`;
}

/** What one bot did with an event: the four outcomes that all reach a provider as 200. */
export type IntakeOutcome = 'enqueued' | 'duplicate' | 'paused' | 'disabled';

/** What one bot made of one event. */
export interface IntakeBotResult {
  /** The bot the event matched. */
  botId: string;
  /** What the intake did with the event for this bot. */
  outcome: IntakeOutcome;
  /** The request the event became, or null when the bot took nothing. */
  requestId: string | null;
}

/** One answer as this module builds it, before it is written to a response. */
export interface IntakeAnswer {
  /** The HTTP status the answer carries. */
  status: number;
  /** The JSON body the answer carries. */
  body: Record<string, unknown>;
}

/** Everything one event is handled with: the provider's facts, the queue it lands in and the secret it is checked against. */
export interface IntakeContext {
  /** The row of the provider the listener serves. */
  adapter: EventAdapter;
  /** The checkout whose bots the event is filtered against. */
  checkoutRoot: string;
  /** The repository identity of that checkout. */
  identity: string;
  /** The user-level state root the requests are enqueued under. */
  stateRoot: string;
  /** The signing secret's value, held in memory only and never logged or answered. */
  secret: string;
  /** The clock a signed timestamp is checked against. */
  now: () => Date;
}

/** What a caller gives to start the listener. */
export interface IntakeOptions {
  /** The provider whose webhooks this listener takes. */
  provider: IntakeProvider;
  /** The checkout whose bots the events are filtered against. */
  checkoutRoot: string;
  /** The port to bind, which defaults to `DEFAULT_INTAKE_PORT`, and 0 lets the system pick a free one. */
  port?: number;
  /** The vault name of the signing secret, defaulting to `defaultSecretName`. */
  secretName?: string;
  /** The environment identity and the state root are read from, defaulting to the process's own. */
  env?: NodeJS.ProcessEnv;
  /** Where the secret store reads from, defaulting to that environment. */
  secretStore?: SecretStoreOptions;
  /** The clock, defaulting to the system one. */
  now?: () => Date;
  /** Where one line per answer goes, defaulting to standard error. */
  log?: (line: string) => void;
}

/** A listener that is up, with the address it bound and a way to stop it. */
export interface IntakeServer {
  /** The address the socket bound, read back from the server, so a caller can check the bind. */
  host: string;
  /** The port it bound, which is the one the system picked when 0 was asked for. */
  port: number;
  /** Milliseconds a client has to send its headers, read back from the server. */
  headersTimeout: number;
  /** Milliseconds a client has to send its whole request, read back from the server. */
  requestTimeout: number;
  /** Stop the listener and resolve once it has closed. */
  close(): Promise<void>;
}

// ───────────────────────────────────────────────────────────────────
// 2. HELPERS
// ───────────────────────────────────────────────────────────────────

/** One refusal in the shape every answer takes. A reason is a fixed word, never a value taken from the request. */
function refusal(status: number, reason: string): IntakeAnswer {
  return { status, body: { ok: false, reason } };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** One bot the intake serves: its event start and the catch-up limits it opted into, null when it did not. */
export interface PollBot {
  /** The bot's id, which is its folder name. */
  botId: string;
  /** The event start that matches the provider's events. */
  trigger: Extract<Trigger, { kind: 'event' }>;
  /** The age and count limits one poll pass keeps for this bot. */
  pollCatchUp: PollCatchUp | null;
}

/**
 * The bots of one checkout that take this provider's events, sorted by id.
 * The bots are read on every event, so a bot added or stopped needs no
 * restart. A definition that does not read, or whose id is not its folder
 * name, is skipped rather than failing the whole event.
 */
function eventBots(checkoutRoot: string, provider: IntakeProvider): PollBot[] {
  let names: string[];
  try {
    names = readdirSync(join(checkoutRoot, botsFolder(checkoutRoot)));
  } catch {
    return [];
  }
  const bots: PollBot[] = [];
  for (const name of names) {
    if (!isSafeSegment(name)) continue;
    const definition = readDefinition(definitionPath(checkoutRoot, name));
    if (!definition.ok) continue;
    if (definition.value.id !== name) continue;
    const trigger = definition.value.trigger;
    if (trigger.kind !== 'event') continue;
    if (trigger.source !== provider) continue;
    bots.push({ botId: name, trigger, pollCatchUp: definition.value.pollCatchUp });
  }
  return bots.sort((left, right) => (left.botId < right.botId ? -1 : left.botId > right.botId ? 1 : 0));
}

/** Write one answer as JSON, with the newline a line-based client expects. */
function send(response: ServerResponse, answer: IntakeAnswer): void {
  response.writeHead(answer.status, { 'content-type': 'application/json' });
  response.end(`${JSON.stringify(answer.body)}\n`);
}

/**
 * One line's worth of what an answer holds, for the log. A refusal is its
 * reason, a health answer says so and an event answer counts what each bot
 * did with it, so an operator reads the outcome without the body.
 */
function summary(answer: IntakeAnswer): string {
  const body = answer.body;
  if (body.ok === false) return typeof body.reason === 'string' ? body.reason : 'refused';
  const bots = Array.isArray(body.bots) ? body.bots : null;
  if (bots === null) return 'healthz';
  const counts: Record<IntakeOutcome, number> = { enqueued: 0, duplicate: 0, paused: 0, disabled: 0 };
  for (const entry of bots) {
    if (!isPlainObject(entry)) continue;
    const outcome = entry.outcome;
    if (outcome === 'enqueued' || outcome === 'duplicate' || outcome === 'paused' || outcome === 'disabled') {
      counts[outcome] += 1;
    }
  }
  const event = typeof body.event === 'string' ? body.event : '';
  return `${event} enqueued=${counts.enqueued} duplicate=${counts.duplicate} paused=${counts.paused} disabled=${counts.disabled}`;
}

/** One delegated run whose recorded vendor branch an opened pull request matched. */
export interface DelegatedPullRequestMatch {
  runId: string;
  botId: string;
  url: string;
  branch: string;
  number: number | null;
}

function pullRequestUrl(payload: Record<string, unknown>, identity: string, number: number | null): string | null {
  const pr = isPlainObject(payload.pull_request) ? payload.pull_request : null;
  const html = typeof pr?.html_url === 'string' ? pr.html_url.trim() : '';
  if (html !== '') return httpsAddress(html);
  if (pr?.html_url !== undefined && pr?.html_url !== null && typeof pr?.html_url !== 'string') return null;
  if (number === null) return null;
  const repository = isPlainObject(payload.repository) && typeof payload.repository.full_name === 'string'
    && /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(payload.repository.full_name)
    ? payload.repository.full_name
    : identity;
  return `https://github.com/${repository}/pull/${number}`;
}

/**
 * Close the loop for a delegated run: find the single pending run whose
 * recorded vendor branch is the opened pull request's head branch, write the
 * opened pull request into its evidence and mark the URL delivered on its
 * delivery list. A fork or deleted head repository matches no run, an
 * ambiguous branch updates none, and an event that matches no run reads every record
 * but writes none.
 */
export function mapDelegatedPullRequest(context: Pick<IntakeContext, 'stateRoot' | 'identity'>, payload: Record<string, unknown>): Result<DelegatedPullRequestMatch[]> {
  const pr = isPlainObject(payload.pull_request) ? payload.pull_request : null;
  const head = isPlainObject(pr?.head) ? pr.head : null;
  const headRepo = isPlainObject(head?.repo) ? head.repo : null;
  const repository = isPlainObject(payload.repository) ? payload.repository : null;
  // A fork or deleted head never closes a delegated run, but the same event may still start
  // other bots, so it matches nothing here instead of refusing the event. Hosts treat
  // owner/name case-insensitively, so every name is compared lower-cased.
  const headRepoName = typeof headRepo?.full_name === 'string' ? headRepo.full_name.trim().toLowerCase() : '';
  const repoName = typeof repository?.full_name === 'string' ? repository.full_name.trim().toLowerCase() : '';
  if (headRepoName === '' || repoName === '' || headRepoName !== repoName) return { ok: true, value: [] };

  const branch = typeof head?.ref === 'string' ? head.ref.trim() : '';
  if (branch === '') return { ok: true, value: [] };
  const rawNumber = typeof payload.number === 'number' ? payload.number : pr?.number;
  const number = typeof rawNumber === 'number' && Number.isInteger(rawNumber) && rawNumber > 0 ? rawNumber : null;
  const url = pullRequestUrl(payload, context.identity, number);
  if (url === null) return { ok: true, value: [] };
  const base = isPlainObject(pr?.base) && typeof pr.base.ref === 'string' && pr.base.ref.trim() !== '' ? pr.base.ref.trim() : null;

  const recordsDir = identityStatePaths(context.stateRoot, context.identity).records;
  let names: string[];
  try {
    names = readdirSync(recordsDir).filter((name) => name.endsWith('.json')).sort();
  } catch {
    return { ok: true, value: [] };
  }
  const candidates: Array<{ record: RunRecord; pull: PullRequestEvidence }> = [];
  for (const name of names) {
    const runId = name.slice(0, -'.json'.length);
    if (!isSafeSegment(runId)) continue;
    const read = readRunRecord(context.stateRoot, context.identity, runId);
    if (!read.ok) continue;
    const record = read.value.record;
    if (record.identity.repository.toLowerCase() !== repoName) continue;
    const evidence = record.evidence as unknown as Record<string, unknown>;
    const pull = evidence.pullRequest;
    if (!isPlainObject(pull) || pull.state !== 'pending') continue;
    const recordedBranch = typeof evidence.vendorBranch === 'string' ? evidence.vendorBranch.trim() : '';
    if (recordedBranch === '' || recordedBranch !== branch) continue;
    candidates.push({ record, pull: pull as unknown as PullRequestEvidence });
  }
  if (candidates.length !== 1) return { ok: true, value: [] };
  const candidate = candidates[0] as { record: RunRecord; pull: PullRequestEvidence };
  const record = candidate.record;
  const existing = candidate.pull;
  const pull: PullRequestEvidence = {
    state: 'opened',
    reason: null,
    detail: null,
    branch,
    base: base ?? existing.base ?? '',
    pushed: true,
    number,
    url,
  };
  const delivery = [...record.delivery];
  const entry: DeliveryEntry = { channel: 'pull-request', target: url, state: 'delivered', evidence: 'pull-request' };
  const at = delivery.findIndex((item) => item.channel === 'pull-request' && item.target === url);
  if (at === -1) delivery.push(entry);
  else delivery[at] = entry;
  const written = writeRunRecord(context.stateRoot, { ...record, evidence: { ...record.evidence, pullRequest: pull }, delivery });
  if (!written.ok) return written;
  writeGenerationStamp(context.stateRoot, context.identity);
  return { ok: true, value: [{ runId: record.identity.runId, botId: record.identity.botId, url, branch, number }] };
}

// ───────────────────────────────────────────────────────────────────
// 3. HANDLE ONE EVENT
// ───────────────────────────────────────────────────────────────────

/**
 * Take one provider event and enqueue one request per bot it matches.
 *
 * The order is the whole point. The size bound runs before any byte is
 * parsed, the signature runs over the raw bytes before the body is read as
 * text, and the signed timestamp runs before the event is read. The event
 * name is read before the bots are filtered, and the event id is required
 * only once a bot takes the event, so an event no bot takes is answered 200
 * even with no id. A duplicate, a filtered event and a bot that is paused
 * or disabled all answer 200, so a provider never retries them, while a bad
 * signature and a stale timestamp answer 401 so it may.
 *
 * @param context - The provider's facts, the queue and the signing secret.
 * @param rawBody - The request body exactly as it arrived, so the signature covers those bytes.
 * @param headers - The request headers by lower-case name.
 * @returns The answer to send, with one result per bot the event matched.
 */
export function handleIntakeEvent(context: IntakeContext, rawBody: Buffer, headers: IntakeHeaders): IntakeAnswer {
  const adapter = context.adapter;

  if (rawBody.length > adapter.bodyLimitBytes) return refusal(413, 'intake-body-too-large');
  if (!verifySignature(adapter, rawBody, headers, context.secret)) return refusal(401, 'intake-signature-invalid');

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody.toString('utf8'));
  } catch {
    return refusal(400, 'intake-body-invalid');
  }
  if (!isPlainObject(payload)) return refusal(400, 'intake-body-invalid');

  const clock = checkTimestamp(adapter, payload, context.now());
  if (!clock.ok) return refusal(401, clock.reason);

  const name = readEventName(adapter, headers, payload);
  if (!name.ok) return refusal(400, 'intake-event-invalid');
  const eventType = name.value;

  let delegated: DelegatedPullRequestMatch[] | null = null;
  if (adapter.provider === 'github' && eventType === 'pull_request' && payload.action === 'opened') {
    const mapped = mapDelegatedPullRequest({ identity: context.identity, stateRoot: context.stateRoot }, payload);
    if (!mapped.ok) return refusal(500, 'intake-enqueue-failed');
    delegated = mapped.value;
  }

  const matched = eventBots(context.checkoutRoot, adapter.provider)
    .filter((bot) => eventMatchesStart(bot.trigger, eventType, payload));

  // An event no bot takes is answered before its id is required, so a provider that sends none for an event nothing wants never gets a refusal it would retry.
  if (matched.length === 0) {
    return {
      status: 200,
      body: {
        ok: true,
        provider: adapter.provider,
        event: eventType,
        bots: [],
        ...(delegated !== null && delegated.length > 0 ? { delegated } : {}),
      },
    };
  }

  const id = readEventId(adapter, headers, payload);
  if (!id.ok) return refusal(400, 'intake-event-invalid');
  const eventId = id.value;

  const prompt = renderEventFields({ ...payload, event: eventType }, adapter.promptFields);
  const results: IntakeBotResult[] = [];

  for (const bot of matched) {
    if (readSwitch(context.stateRoot, context.identity, bot.botId, 'disabled') !== null) {
      results.push({ botId: bot.botId, outcome: 'disabled', requestId: null });
      continue;
    }
    if (readSwitch(context.stateRoot, context.identity, bot.botId, 'paused') !== null) {
      results.push({ botId: bot.botId, outcome: 'paused', requestId: null });
      continue;
    }

    const request = buildRequest({
      kind: 'run',
      workflowId: bot.botId,
      prompt,
      source: adapter.provider,
      eventId,
      origin: `intake ${adapter.provider} ${eventType}`,
      target: { identity: context.identity, path: context.checkoutRoot },
      now: context.now(),
    });
    if (!request.ok) return refusal(500, 'intake-enqueue-failed');

    const sent = enqueueStatusEntryOnce(context, bot.botId, payload, request.value);
    if (!sent.ok) return refusal(500, 'intake-enqueue-failed');

    results.push({ botId: bot.botId, outcome: sent.value.status, requestId: sent.value.requestId });
  }

  return { status: 200, body: { ok: true, provider: adapter.provider, event: eventType, bots: results } };
}

// ───────────────────────────────────────────────────────────────────
// 4. THE LISTENER
// ───────────────────────────────────────────────────────────────────

/**
 * Bind the intake on the loopback address and answer one provider's
 * webhooks until the operator stops it.
 *
 * The secret is resolved once, before the port is bound, so a listener
 * that cannot read its secret never takes a request. A refused secret
 * comes back as it is and its reason and detail never hold a value.
 *
 * @param options - The provider, the checkout, the port and the overrides.
 * @returns The running listener with the address it bound, or a refusal for a bad config, an unknown identity, an unreadable secret or a port that could not be bound.
 */
export async function startIntake(options: IntakeOptions): Promise<Result<IntakeServer>> {
  const adapter = adapterFor(options.provider);
  const env = options.env ?? process.env;
  const now = options.now ?? (() => new Date());
  const log = options.log ?? ((line: string) => { process.stderr.write(`${line}\n`); });

  const queue = queueContext(options.checkoutRoot, env);
  if (!queue.ok) return queue;
  const { identity, stateRoot } = queue.value;

  const secretName = options.secretName ?? defaultSecretName(options.provider);
  const secret = resolveSecret(stateRoot, identity, secretName, options.secretStore ?? { env });
  if (!secret.ok) return secret;
  // A value file emptied outside the vault's own set reads back empty, and an empty HMAC key would let anyone sign an event.
  if (secret.value.trim() === '') return { ok: false, reason: 'secret-empty', detail: `${secretName} holds no value` };

  // A marker of a source that signs a timestamp is replayable only while its time is fresh, so the old ones may go as it starts.
  const days = queue.value.config.retention.seenMarkerDays;
  if (typeof days === 'number') {
    const pruned = pruneSeenMarkers(queueFolders(stateRoot, identity), {
      sources: timestampSignedSources(),
      maxAgeDays: days,
      now: now(),
    });
    if (pruned.ok && pruned.value.removed.length > 0) log(`intake: pruned ${pruned.value.removed.length} seen markers`);
  }

  const context: IntakeContext = {
    adapter,
    checkoutRoot: options.checkoutRoot,
    identity,
    stateRoot,
    secret: secret.value,
    now,
  };

  const server = createServer((request: IncomingMessage, response: ServerResponse) => {
    const path = (request.url ?? '/').split('?')[0];
    const method = request.method ?? '';
    // The log names only a route this listener serves, so no text the client chose reaches a log line.
    const route = path === HEALTH_PATH || path === EVENT_PATH ? path : '-';

    // Every answer leaves by this one door, so a line is logged for each and no line can hold a header, a body or the secret.
    const reply = (answer: IntakeAnswer): void => {
      send(response, answer);
      log(`intake: ${options.provider} ${method} ${route} ${answer.status} ${summary(answer)}`);
    };

    if (path === HEALTH_PATH) {
      reply(method === 'GET' ? { status: 200, body: { ok: true } } : refusal(405, 'intake-method-not-allowed'));
      return;
    }

    if (path === EVENT_PATH) {
      if (method !== 'POST') {
        reply(refusal(405, 'intake-method-not-allowed'));
        return;
      }

      // A body past the limit is still read to its end, so the client reads the answer instead of a reset, but its bytes are dropped rather than kept.
      const chunks: Buffer[] = [];
      let total = 0;
      request.on('data', (chunk: Buffer): void => {
        total += chunk.length;
        if (total > adapter.bodyLimitBytes) return;
        chunks.push(chunk);
      });
      request.on('end', (): void => {
        try {
          if (total > adapter.bodyLimitBytes) {
            reply(refusal(413, 'intake-body-too-large'));
            return;
          }
          reply(handleIntakeEvent(context, Buffer.concat(chunks), request.headers));
        } catch {
          reply(refusal(500, 'intake-enqueue-failed'));
        }
      });
      return;
    }

    reply(refusal(404, 'intake-not-found'));
  });

  return new Promise<Result<IntakeServer>>((resolve) => {
    const close = (): Promise<void> => new Promise<void>((resolveClose) => {
      server.close(() => resolveClose());
    });

    // A port another process holds is reported as one refusal, and the error code is the whole detail.
    server.once('error', (error: Error) => {
      const code = (error as NodeJS.ErrnoException | null)?.code;
      resolve({ ok: false, reason: 'intake-listen-failed', detail: typeof code === 'string' ? code : 'unknown error' });
    });

    server.once('listening', () => {
      const { address, port } = server.address() as AddressInfo;
      log(`intake: listening on ${address}:${port} for ${options.provider}`);
      resolve({
        ok: true,
        value: {
          host: address,
          port,
          headersTimeout: server.headersTimeout,
          requestTimeout: server.requestTimeout,
          close,
        },
      });
    });

    // A client gets ten seconds for its headers and thirty for the whole request, so an oversized body that is drained cannot hold the listener for Node's five minute default.
    server.headersTimeout = 10_000;
    server.requestTimeout = 30_000;
    server.listen(options.port ?? DEFAULT_INTAKE_PORT, INTAKE_HOST);
  });
}

// ───────────────────────────────────────────────────────────────────
// 5. THE POLL LEG
// ───────────────────────────────────────────────────────────────────

/** The vault name the ClickUp API token is read under unless the operator names another. */
export const DEFAULT_POLL_TOKEN_NAME = 'clickup-api';

/** A task id a status entry may carry: 1 to 64 letters, digits, underscores or hyphens. */
export const STATUS_TASK_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

/** One entry into a status, as a poll of the provider finds it. */
export interface StatusEntry {
  /** The task that moved. */
  taskId: string;
  /** The status it entered. */
  status: string;
  /** When it entered that status, in UNIX milliseconds. */
  enteredAt: number;
}

/** What the poll leg did with one entry for one bot. */
export interface ReconcileResult {
  /** The bot the entry matched. */
  botId: string;
  /** The shared status-entry id both legs build. */
  eventId: string;
  /** What the intake did with the entry for this bot. */
  outcome: IntakeOutcome | 'skipped';
  /** The request the entry became, or null when the bot took nothing. */
  requestId: string | null;
  /** The task that moved, present on a decision of a pass where a bot opted into the catch-up. */
  taskId?: string;
  /** When the task entered its status, present beside `taskId`. */
  enteredAt?: number;
  /** The status the task entered, present beside `taskId`. */
  status?: string;
  /** One fixed reason word, present on a decision that queued nothing new in a catch-up pass. */
  reason?: string;
}

/** The fixed reason words a poll decision that queued nothing new carries. */
export const POLL_SKIP_REASONS: readonly string[] = [
  'older-than-max-age',
  'over-max-tasks',
  'catch-up-not-enabled',
  'already-queued',
  'bot-paused',
  'bot-disabled',
];

/**
 * The shared id of one entry into a status. Both legs build it from the task
 * and the time it entered the status, because a poll returns no webhook id
 * and no history item id.
 *
 * @param taskId - The task that moved, which must match `STATUS_TASK_ID_PATTERN`.
 * @param enteredAt - When it entered the status, as UNIX milliseconds or as the provider's digit string.
 * @returns The id, or null when either part is not one this module takes.
 */
export function statusEntryEventId(taskId: unknown, enteredAt: unknown): string | null {
  if (typeof taskId !== 'string' || !STATUS_TASK_ID_PATTERN.test(taskId)) return null;
  let ms: number;
  if (typeof enteredAt === 'string') {
    if (!/^\d{1,16}$/.test(enteredAt)) return null;
    ms = Number(enteredAt);
  } else if (typeof enteredAt === 'number' && Number.isSafeInteger(enteredAt) && enteredAt >= 0) {
    ms = enteredAt;
  } else {
    return null;
  }
  return `status:${taskId}:${ms}`;
}

/** The status-entry id a webhook body carries, so the webhook leg claims the marker the poll leg later meets. */
function webhookStatusEntryId(payload: Record<string, unknown>): string | null {
  if (payload.event !== 'taskStatusUpdated') return null;
  const first = Array.isArray(payload.history_items) ? payload.history_items[0] : undefined;
  if (!isPlainObject(first)) return null;
  if (first.field !== 'status') return null;
  return statusEntryEventId(payload.task_id, first.date);
}

/**
 * Enqueue one request, claiming the status-entry marker first when the event
 * is one entry into a status.
 *
 * The status-entry marker is claimed before the request is enqueued and
 * released again when the enqueue fails, so the provider's retry enqueues it,
 * while a crash between the two still loses the event rather than running it
 * twice.
 *
 * @param context - The provider's facts, the queue and the signing secret.
 * @param botId - The bot the event matched, whose marker names the entry.
 * @param payload - The event as the provider sent it.
 * @param request - The request the event became.
 * @returns `enqueued` with the inbox path, or `duplicate` naming the request already sent.
 */
function enqueueStatusEntryOnce(
  context: IntakeContext,
  botId: string,
  payload: Record<string, unknown>,
  request: Parameters<typeof enqueueRequest>[1],
): ReturnType<typeof enqueueRequest> {
  const entryId = context.adapter.provider === 'clickup' ? webhookStatusEntryId(payload) : null;
  if (entryId === null) return enqueueRequest(context.stateRoot, request);

  const key = deriveIdempotencyKey({ source: context.adapter.provider, eventId: entryId });
  if (!key.ok) return key;

  const folders = queueFolders(context.stateRoot, context.identity);
  const markerPath = join(folders.seen, eventDigest(botId, key.value));
  try {
    writeFileSync(markerPath, seenMarkerText(request), { flag: 'wx', mode: 0o600 });
  } catch (error: unknown) {
    const code = (error as NodeJS.ErrnoException | null)?.code;
    if (code === 'EEXIST') return { ok: true, value: { status: 'duplicate', requestId: request.id, path: null } };
    return { ok: false, reason: 'seen-marker-failed', detail: typeof code === 'string' ? code : 'unknown error' };
  }

  // A marker left behind by a failed enqueue would answer the provider's retry as a duplicate and lose the event.
  try {
    const sent = enqueueRequest(context.stateRoot, request);
    if (!sent.ok) rmSync(markerPath, { force: true });
    return sent;
  } catch (error: unknown) {
    rmSync(markerPath, { force: true });
    throw error;
  }
}

/**
 * Why a bot is left out of the poll, read the same way the poll reads it.
 *
 * A bot with no cron start never opted into the poll, so it is not a
 * refusal. A definition that does not read is the same, since there is
 * nothing to check.
 *
 * @param checkoutRoot - The checkout whose bot is read.
 * @param botId - The folder name of the bot, which is its id.
 * @param now - The clock the floor is measured around.
 * @returns Undefined when the bot holds no cron start or does not read, null when its starts translate and keep the floor, else the reason it is left out.
 */
function pollFloorRefusal(checkoutRoot: string, botId: string, now: Date): string | null | undefined {
  const definition = readDefinition(definitionPath(checkoutRoot, botId));
  if (!definition.ok) return undefined;
  const expressions = cronExpressions(definition.value.routine, definition.value.trigger);
  if (expressions.length === 0) return undefined;
  const translation = translateCronStarts(expressions);
  if (!translation.ok) return translation.reason;
  // The floor is read here as the checker reads it, so a poll start the checker refuses never polls.
  const floor = checkStartsFloor(expressions, schedulePeriodSeconds(translation.value, now));
  return floor.ok ? null : floor.reason;
}

/**
 * The bots of one checkout that take this provider's events and hold a cron
 * start, which is the bot's opt-in to the poll. A bot whose cron starts break
 * the 15-minute floor is left out.
 */
export function pollBots(checkoutRoot: string, provider: IntakeProvider, now: Date = new Date()): PollBot[] {
  return eventBots(checkoutRoot, provider).filter((bot) => pollFloorRefusal(checkoutRoot, bot.botId, now) === null);
}

/** What the fetch seam of one poll returns: the entries read and whether the read stopped at the page cap. */
export interface PollFetchResult {
  /** The status entries the read found. */
  entries: StatusEntry[];
  /** Whether the read stopped at the page cap, so newer changes wait for the next pass. */
  truncated: boolean;
}

/** What a caller gives to reconcile one pass of status entries. */
export interface ReconcileOptions {
  /** Whether the read behind these entries stopped at the page cap. */
  capped?: boolean;
  /** The bots the caller read, so one pass parses each definition once. Defaulting to a fresh read. */
  bots?: PollBot[];
  /** The enqueue seam, defaulting to the queue's own write, so a preview probes the seen marker read-only. */
  enqueue?: (stateRoot: string, request: QueuedRequest) => Result<EnqueueResult>;
}

/**
 * Enqueue one request per bot for each status entry a poll found.
 *
 * The poll leg runs inside the operator-side intake and never in a bot or a
 * precheck. Each entry is enqueued under the shared key, so its seen marker
 * is the status-entry marker the webhook leg claims. The listener's process
 * runs this pass too, so it answers webhooks between two entries.
 *
 * When at least one bot opted into the catch-up, each opted-in bot keeps the
 * newest entries of this pass within its own age and count limits and every
 * other decision carries one fixed reason word. A bot that did not opt in
 * keeps nothing of a capped pass, with the reason `catch-up-not-enabled`, so
 * one bot's opt-in never moves another bot's tasks in silence. Without an
 * opted-in bot the pass decides exactly as it always did.
 *
 * @param context - The provider's facts, the queue and the clock, without a signing secret.
 * @param entries - The status entries the poll found, in the order it found them.
 * @param options - Whether the read was capped, the bots read by the caller and the enqueue seam.
 * @returns One result per bot the entries reached, or a refusal when a request could not be built or enqueued.
 */
export async function reconcileStatusEntries(
  context: Omit<IntakeContext, 'secret'>,
  entries: readonly StatusEntry[],
  options: ReconcileOptions = {},
): Promise<Result<ReconcileResult[]>> {
  const provider = context.adapter.provider;
  if (provider !== 'clickup') return { ok: true, value: [] };

  const bots = options.bots ?? pollBots(context.checkoutRoot, provider, context.now());
  const enqueue = options.enqueue ?? enqueueRequest;
  const catchUpActive = bots.some((bot) => bot.pollCatchUp !== null);
  const results: ReconcileResult[] = [];

  // Each entry's shared id and the payload the starts match against, built once for the gate and the loop.
  const prepared = entries.map((entry) => {
    const eventId = statusEntryEventId(entry.taskId, entry.enteredAt);
    if (eventId === null || typeof entry.status !== 'string') return null;
    const payload: Record<string, unknown> = {
      event: 'taskStatusUpdated',
      task_id: entry.taskId,
      history_items: [{ field: 'status', date: eventId.slice(eventId.lastIndexOf(':') + 1), after: { status: entry.status } }],
    };
    return { entry, eventId, payload };
  });

  // The catch-up gate: per bot, the reason each entry of this pass is skipped, newest first within the bot's limits.
  const skipReasons = new Map<string, Map<number, string>>();
  if (catchUpActive) {
    for (const bot of bots) {
      const reasons = new Map<number, string>();
      const matching = prepared
        .map((row, index) => (row !== null && eventMatchesStart(bot.trigger, 'taskStatusUpdated', row.payload) ? index : -1))
        .filter((index) => index >= 0);
      if (bot.pollCatchUp === null) {
        // A bot that did not opt in keeps nothing of a capped pass, and the reason says why.
        if (options.capped === true) for (const index of matching) reasons.set(index, 'catch-up-not-enabled');
      } else {
        const limit = bot.pollCatchUp;
        const oldest = context.now().getTime() - limit.maxAgeDays * 86_400_000;
        const newestFirst = [...matching].sort((left, right) => {
          const a = prepared[left]?.entry;
          const b = prepared[right]?.entry;
          if (a === undefined || b === undefined) return 0;
          return b.enteredAt - a.enteredAt || (a.taskId < b.taskId ? -1 : a.taskId > b.taskId ? 1 : 0);
        });
        const seen = identityStatePaths(context.stateRoot, context.identity).requests.seen;
        let kept = 0;
        for (const index of newestFirst) {
          const row = prepared[index];
          if (row === null) continue;
          if (row.entry.enteredAt < oldest) {
            reasons.set(index, 'older-than-max-age');
            continue;
          }
          // The seen marker is asked before the count, so a task already queued takes no max_tasks place.
          const key = deriveIdempotencyKey({ source: provider, eventId: row.eventId });
          if (key.ok && existsSync(join(seen, eventDigest(bot.botId, key.value)))) continue;
          if (kept >= limit.maxTasks) {
            reasons.set(index, 'over-max-tasks');
            continue;
          }
          kept += 1;
        }
      }
      skipReasons.set(bot.botId, reasons);
    }
  }

  for (let index = 0; index < prepared.length; index += 1) {
    const row = prepared[index];
    if (row === null) continue;
    // Each entry writes files synchronously, so a long backlog would hold every webhook until its end.
    await new Promise<void>((resolve) => { setImmediate(resolve); });
    const { entry, eventId, payload } = row;

    for (const bot of bots) {
      const skipped = skipReasons.get(bot.botId)?.get(index);
      if (skipped !== undefined) {
        results.push({ botId: bot.botId, eventId, outcome: 'skipped', requestId: null, taskId: entry.taskId, enteredAt: entry.enteredAt, status: entry.status, reason: skipped });
        continue;
      }
      if (!eventMatchesStart(bot.trigger, 'taskStatusUpdated', payload)) continue;

      // The entry fields ride along in a catch-up pass, so the report and the preview name the task without parsing the id.
      const decide = (outcome: ReconcileResult['outcome'], requestId: string | null, reason: string | null): void => {
        const result: ReconcileResult = { botId: bot.botId, eventId, outcome, requestId };
        if (catchUpActive && reason !== null) result.reason = reason;
        if (catchUpActive) {
          result.taskId = entry.taskId;
          result.enteredAt = entry.enteredAt;
          result.status = entry.status;
        }
        results.push(result);
      };

      if (readSwitch(context.stateRoot, context.identity, bot.botId, 'disabled') !== null) {
        decide('disabled', null, 'bot-disabled');
        continue;
      }
      if (readSwitch(context.stateRoot, context.identity, bot.botId, 'paused') !== null) {
        decide('paused', null, 'bot-paused');
        continue;
      }

      const request = buildRequest({
        kind: 'run',
        workflowId: bot.botId,
        prompt: renderEventFields(payload, context.adapter.promptFields),
        source: provider,
        eventId,
        origin: `intake ${provider} reconcile taskStatusUpdated`,
        target: { identity: context.identity, path: context.checkoutRoot },
        now: context.now(),
      });
      if (!request.ok) return { ok: false, reason: 'intake-enqueue-failed' };

      let sent: ReturnType<typeof enqueueRequest>;
      try {
        sent = enqueue(context.stateRoot, request.value);
      } catch {
        // A queue folder that takes no write throws, and the poll's caller keeps only a refusal it is answered.
        return { ok: false, reason: 'intake-enqueue-failed' };
      }
      if (!sent.ok) return { ok: false, reason: 'intake-enqueue-failed' };

      decide(sent.value.status, sent.value.requestId, sent.value.status === 'duplicate' ? 'already-queued' : null);
    }
  }

  return { ok: true, value: results };
}

/** What a caller gives to run one poll. */
export interface PollOptions {
  /** The provider whose status entries are polled. */
  provider: IntakeProvider;
  /** The checkout whose bots the entries are filtered against. */
  checkoutRoot: string;
  /** The vault name of the API token, defaulting to `DEFAULT_POLL_TOKEN_NAME`. */
  tokenName?: string;
  /** The environment identity and the state root are read from, defaulting to the process's own. */
  env?: NodeJS.ProcessEnv;
  /** Where the token store reads from, defaulting to that environment. */
  secretStore?: SecretStoreOptions;
  /** The clock, defaulting to the system one. */
  now?: () => Date;
  /** The bots the caller read, so one pass parses each definition once. Defaulting to a fresh read. */
  bots?: PollBot[];
  /** Reads the status entries from the provider with the token. It is the one seam a provider call goes through, so the token never reaches a file, argv or a log. */
  fetchEntries: (token: string) => Promise<PollFetchResult>;
}

/**
 * Read the poll token from the vault by name, the one read the poll leg and the preview share.
 *
 * @param stateRoot - The user-level state root the vault lives under.
 * @param identity - The repository identity the vault belongs to.
 * @param tokenName - The vault name of the token.
 * @param secretStore - Where the token store reads from.
 * @returns The token value, or a refusal for an unreadable or empty one.
 */
export function resolvePollToken(
  stateRoot: string,
  identity: string,
  tokenName: string,
  secretStore: SecretStoreOptions,
): Result<string> {
  const token = resolveSecret(stateRoot, identity, tokenName, secretStore);
  if (!token.ok) return token;
  // A value file emptied outside the vault's own set reads back empty, and an empty token would poll as nobody.
  if (token.value.trim() === '') return { ok: false, reason: 'secret-empty', detail: `${tokenName} holds no value` };
  return { ok: true, value: token.value };
}

/**
 * Poll one provider for the status entries it holds and reconcile them into
 * the queue.
 *
 * The token is read from the vault by name and handed only to the fetch seam.
 * A read that stopped at the page cap keeps today's refusal unless at least
 * one bot opted into the catch-up.
 *
 * @param options - The provider, the checkout, the token name and the overrides.
 * @returns One result per bot the entries reached, or a refusal for a bad config, an unknown identity, an unreadable or empty token, a capped read no bot opted into or a failed poll.
 */
export async function pollIntake(options: PollOptions): Promise<Result<ReconcileResult[]>> {
  const env = options.env ?? process.env;
  const now = options.now ?? (() => new Date());

  const queue = queueContext(options.checkoutRoot, env);
  if (!queue.ok) return queue;
  const { identity, stateRoot } = queue.value;

  const token = resolvePollToken(stateRoot, identity, options.tokenName ?? DEFAULT_POLL_TOKEN_NAME, options.secretStore ?? { env });
  if (!token.ok) return token;

  let got: PollFetchResult;
  try {
    got = await options.fetchEntries(token.value);
  } catch {
    // A provider's own text could hold the token, so the refusal carries no detail.
    return { ok: false, reason: 'intake-poll-failed' };
  }

  const bots = options.bots ?? pollBots(options.checkoutRoot, options.provider, now());
  // Every later pass meets the same backlog, so a capped read no bot opted into is told apart from a failure the next slot can heal.
  if (got.truncated && !bots.some((bot) => bot.pollCatchUp !== null)) return { ok: false, reason: 'intake-poll-backlog' };

  return reconcileStatusEntries(
    { adapter: adapterFor(options.provider), checkoutRoot: options.checkoutRoot, identity, stateRoot, now },
    got.entries,
    { capped: got.truncated, bots },
  );
}

/**
 * The cron expressions of every bot that holds a cron start beside an event
 * start of this provider. Those starts are when the intake polls the
 * provider, and they never run a bot by themselves.
 *
 * @param checkoutRoot - The checkout whose bots are read.
 * @param provider - The provider the event starts name.
 * @param now - The clock the floor is measured around, defaulting to the system one.
 * @returns The expressions, each once, sorted, and empty when no bot polls.
 */
export function pollStartExpressions(checkoutRoot: string, provider: IntakeProvider, now: Date = new Date()): string[] {
  const expressions = new Set<string>();
  for (const bot of pollBots(checkoutRoot, provider, now)) {
    const definition = readDefinition(definitionPath(checkoutRoot, bot.botId));
    if (!definition.ok) continue;
    for (const start of definition.value.routine?.starts ?? []) {
      if (start.kind === 'cron') expressions.add(start.expression);
    }
  }
  return [...expressions].sort();
}

/**
 * The bots of one checkout that the poll leaves out, each with the reason
 * it is left out. The skip itself is the same one the poll takes, so this
 * reads it and never changes it.
 *
 * A bot whose cron starts do not translate is named by the translator's
 * reason and a bot whose starts come under the floor is named by the floor's
 * reason. A bot that holds no cron start is not left out, since it never
 * opted into the poll.
 *
 * @param checkoutRoot - The checkout whose bots are read.
 * @param provider - The provider the event starts name.
 * @param now - The clock the floor is measured around, defaulting to the system one.
 * @returns One entry per left-out bot, with its id and the reason, in the order the event bots are read.
 */
export function pollLeftOut(checkoutRoot: string, provider: IntakeProvider, now: Date = new Date()): Array<{ botId: string; reason: string }> {
  const leftOut: Array<{ botId: string; reason: string }> = [];
  for (const bot of eventBots(checkoutRoot, provider)) {
    const refusal = pollFloorRefusal(checkoutRoot, bot.botId, now);
    if (typeof refusal === 'string') leftOut.push({ botId: bot.botId, reason: refusal });
  }
  return leftOut;
}
