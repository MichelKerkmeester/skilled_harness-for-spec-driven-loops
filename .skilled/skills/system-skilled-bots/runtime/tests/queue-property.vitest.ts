// ───────────────────────────────────────────────────────────────────
// MODULE: Queue Property Tests
// ───────────────────────────────────────────────────────────────────
//
// Hand-picked interleavings only find the case their author thought of. This
// suite drives the real queue and drain through random sequences of enqueue,
// claim, crash, retry and drain, with a fake runner, and checks four laws
// after every step: a request sits in exactly one folder, it is never
// dispatched again once a run of it completed or a drain died holding it after a
// run of it started, its
// attempts never pass the bound, and it always ends in done or quarantine.
// A second suite drives the channel send queue through random failure points
// in a long message and checks that no part reaches the provider twice.
// The seed and the run count are fixed, so a failure repeats exactly.

import { spawnSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import fc from 'fast-check';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { drainQueue, enqueueChannel, queueEntryFile, queueFolder, readQueueEntry } from '../lib/channel-queue.js';
import { createTelegramTransport, TELEGRAM_CHUNK_BYTES } from '../lib/channel-telegram.js';
import { CHAT_SOURCE } from '../lib/conversation.js';
import { claimRequest, enqueueFromCheckout, listInbox, RETRY_BOUND } from '../lib/request-queue.js';
import { setSecret } from '../lib/secrets.js';
import { identityStatePaths } from '../lib/state-root.js';
import { temporaryStateRoot } from './channel-support.js';
import { drain, entries, plantDispatchEvidence, queueOf } from './queue-support.js';
import { botWorld, IDENTITY } from './runner-support.js';
import { cleanupTemp } from './support.js';

import type { FetchLike } from '../lib/channel-telegram.js';
import type { RunBotInput, RunOutcome } from '../lib/runner.js';
import type { TemporaryStateRoot } from './channel-support.js';
import type { BotWorld } from './runner-support.js';

/** What one fake run does when the drain hands it a request. */
type Act = 'completed' | 'failed' | 'busy' | 'held' | 'throw';

/** One step of a generated sequence. */
type Step =
  | { op: 'enqueue'; event: number; chat: boolean }
  | { op: 'drain'; acts: Act[] }
  | { op: 'crash'; pick: number; dispatched: boolean }
  | { op: 'tick'; ms: number };

const ACTS: Act[] = ['completed', 'failed', 'busy', 'held', 'throw'];

const stepArb: fc.Arbitrary<Step> = fc.oneof(
  fc.record({ op: fc.constant('enqueue' as const), event: fc.integer({ min: 0, max: 4 }), chat: fc.boolean() }),
  fc.record({ op: fc.constant('drain' as const), acts: fc.array(fc.constantFrom(...ACTS), { minLength: 1, maxLength: 4 }) }),
  fc.record({ op: fc.constant('crash' as const), pick: fc.nat({ max: 8 }), dispatched: fc.boolean() }),
  fc.record({ op: fc.constant('tick' as const), ms: fc.integer({ min: 0, max: 3 * 60 * 60_000 }) }),
);

/** The pid of a child that has already exited, so no live process holds it. */
function deadPid(): number {
  const child = spawnSync(process.execPath, ['-e', '']);
  if (child.pid === undefined) throw new Error('the exited child reported no pid');
  return child.pid;
}

/** The request ids in one queue folder, sidecars and reason files left out. */
function idsIn(folder: string): string[] {
  return entries(folder)
    .filter((name) => /^rq-[0-9a-f]{32}\.json$/.test(name))
    .map((name) => name.replace(/\.json$/, ''));
}

/** The attempts a queued request file holds. */
function attemptsOf(folder: string, id: string): number {
  return (JSON.parse(readFileSync(join(folder, `${id}.json`), 'utf8')) as { attempts: number }).attempts;
}

/** What the model remembers across one sequence. */
interface Model {
  known: Set<string>;
  dispatches: Map<string, number>;
  /** Requests a run of which completed, or that a drain died holding after a run of it started: none may be dispatched again. */
  final: Set<string>;
  /** Law breaks seen inside a fake run, kept here because the drain catches what a runner throws. */
  broken: string[];
}

let world: BotWorld;
let runCount = 0;

beforeAll(() => {
  world = botWorld();
});

afterAll(cleanupTemp);

/** Check the laws that hold after every step. */
function checkLaws(model: Model): void {
  const folders = queueOf(world);
  const places = new Map<string, string[]>();
  for (const [where, folder] of [
    ['inbox', folders.inbox],
    ['claimed', folders.claimed],
    ['done', folders.done],
    ['quarantine', folders.quarantine],
  ] as const) {
    for (const id of idsIn(folder)) places.set(id, [...(places.get(id) ?? []), where]);
  }
  for (const id of model.known) {
    // Law 1: one folder, never none and never two.
    expect(places.get(id) ?? [], `request ${id} folders`).toHaveLength(1);
    const where = (places.get(id) ?? [])[0];
    // Law 3: a request still queued has attempts left.
    if (where === 'inbox') expect(attemptsOf(folders.inbox, id)).toBeLessThan(RETRY_BOUND);
    // Law 2: dispatches never pass the bound.
    expect(model.dispatches.get(id) ?? 0).toBeLessThanOrEqual(RETRY_BOUND);
  }
  expect(entries(folders.tmp)).toEqual([]);
  expect(model.broken).toEqual([]);
}

async function runSequence(steps: Step[]): Promise<void> {
  runCount += 1;
  rmSync(identityStatePaths(world.stateRoot, IDENTITY).requests.root, { recursive: true, force: true });
  rmSync(identityStatePaths(world.stateRoot, IDENTITY).leases, { recursive: true, force: true });
  const model: Model = { known: new Set(), dispatches: new Map(), final: new Set(), broken: [] };
  let clock = Date.parse('2026-12-05T12:00:00.000Z');
  const folders = queueOf(world);

  const fakeRun = (acts: Act[]) => {
    let call = 0;
    return async (input: RunBotInput): Promise<RunOutcome> => {
      const act = acts[call % acts.length] as Act;
      call += 1;
      const requestId = input.request !== undefined && 'requestId' in input.request ? input.request.requestId : 'none';
      if (act === 'busy') return { kind: 'refused', cause: 'lease-held', detail: 'held by pid 1', runId: `run-${call}`, recordPath: null, itemId: null };
      if (act === 'held') return { kind: 'refused', cause: 'awaiting-resume-hold', detail: null, runId: `run-${call}`, recordPath: null, itemId: null };
      // Law 2: nothing completed, or orphaned after a run of it started, is ever dispatched again.
      if (model.final.has(requestId)) model.broken.push(`${requestId} dispatched after it was final`);
      model.dispatches.set(requestId, (model.dispatches.get(requestId) ?? 0) + 1);
      if (act === 'throw') throw new Error('runner threw');
      if (act === 'failed') return { kind: 'failed', reason: 'error', class: 'environment', runId: `run-${call}`, recordPath: null, recursionGuard: false };
      model.final.add(requestId);
      return { kind: 'completed', runId: `run-${call}`, recordPath: null, answer: null };
    };
  };

  for (const step of steps) {
    if (step.op === 'enqueue') {
      const sent = enqueueFromCheckout(
        world.checkoutRoot,
        { workflowId: 'manual-ok', source: step.chat ? CHAT_SOURCE : 'webhook', eventId: `run${runCount}-evt${step.event}` },
        world.env,
      );
      if (!sent.ok) throw new Error(sent.reason);
      model.known.add(sent.value.requestId);
    } else if (step.op === 'drain') {
      const report = await drain(world, { runBot: fakeRun(step.acts), clock: () => new Date(clock) });
      if (!report.ok) throw new Error(`drain refused: ${report.reason}`);
    } else if (step.op === 'crash') {
      // A drain claims one entry and dies, before or after a run of it started. A started run has
      // written its lease side file, which names the request; an orphan with none goes back.
      const inbox = listInbox(folders);
      if (inbox.length > 0) {
        const name = inbox[step.pick % inbox.length] as string;
        const claimed = claimRequest(folders, name);
        if (claimed.ok) {
          const owner = deadPid();
          writeFileSync(join(folders.claimed, `${name}.owner.json`), `${JSON.stringify({ pid: owner, claimedAt: new Date(clock).toISOString() })}\n`);
          if (step.dispatched) {
            plantDispatchEvidence(world, name.replace(/\.json$/, ''), owner, `crash-${runCount}-${name}`);
            model.final.add(name.replace(/\.json$/, ''));
          }
        }
      }
    } else {
      clock += step.ms;
    }
    checkLaws(model);
  }

  // Law 4: once runs complete and time passes, every request ends in done or quarantine.
  for (let pass = 0; pass < 40 && (listInbox(folders).length > 0 || idsIn(folders.claimed).length > 0); pass += 1) {
    clock += 60 * 60_000;
    const report = await drain(world, { runBot: fakeRun(['completed']), clock: () => new Date(clock) });
    if (!report.ok) throw new Error(`drain refused: ${report.reason}`);
    checkLaws(model);
  }
  for (const id of model.known) {
    const done = idsIn(folders.done).includes(id);
    const quarantined = idsIn(folders.quarantine).includes(id);
    expect(done || quarantined, `request ${id} ended in done or quarantine`).toBe(true);
  }
}

describe('request queue laws', () => {
  it('holds every law over random sequences of enqueue, claim, crash, retry and drain', async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(stepArb, { minLength: 1, maxLength: 24 }), async (steps) => {
        await runSequence(steps);
      }),
      { seed: 20261205, numRuns: 60, endOnFailure: true },
    );
    // Sixty sequences each start real processes, which takes past two minutes
    // when the whole suite shares a loaded machine.
  }, 300_000);
});

describe('channel queue parts', () => {
  /** What the fake provider does with one post. */
  type Post = 'ok' | 'offline' | 'limited' | 'uncertain' | 'rejected';
  const POSTS: Post[] = ['ok', 'ok', 'ok', 'offline', 'limited', 'uncertain', 'rejected'];

  /** One drain pass: alone or beside a second drain over the same queue, and whether the process dies at one post of it. */
  interface Pass {
    concurrent: boolean;
    /** The post of this pass the process dies at, counted from 1, or 0 for none. */
    crashAt: number;
  }

  const passArb: fc.Arbitrary<Pass> = fc.record({
    concurrent: fc.boolean(),
    crashAt: fc.oneof(fc.constant(0), fc.integer({ min: 1, max: 6 })),
  });

  let partWorld: TemporaryStateRoot;

  beforeAll(() => {
    partWorld = temporaryStateRoot();
    const stored = setSecret({ stateRoot: partWorld.stateRoot, identity: partWorld.identity, name: 'telegram', value: 'test-telegram-token-property-1', store: 'file', setBy: null });
    if (!stored.ok) throw new Error(stored.reason);
  });

  it('never lets a part reach the provider twice where it may have landed, over random failures, crashes and concurrent drains', async () => {
    let run = 0;
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: 6 }),
        fc.array(fc.constantFrom(...POSTS), { minLength: 1, maxLength: 16 }),
        fc.array(passArb, { minLength: 1, maxLength: 8 }),
        async (partCount, script, passes) => {
          run += 1;
          rmSync(queueFolder(partWorld.stateRoot, partWorld.identity), { recursive: true, force: true });
          const key = `send-${String(run).padStart(32, '0')}`;
          const text = Array.from({ length: partCount }, (_, at) => String.fromCharCode(0x61 + at).repeat(TELEGRAM_CHUNK_BYTES)).join('');
          // The entry is queued at the sequence's own start, so it is due on the first pass whatever the wall clock reads.
          let clock = Date.parse('2026-12-13T00:00:00.000Z');
          const queued = enqueueChannel({ stateRoot: partWorld.stateRoot, identity: partWorld.identity, key, channel: 'telegram', conversationId: '81234567', text, now: new Date(clock) });
          if (!queued.ok) throw new Error(queued.reason);
          const file = queueEntryFile(partWorld.stateRoot, partWorld.identity, key);

          // Every post that reached the provider and may have landed, per part.
          const mayHaveLanded = new Map<string, number>();
          const landed: string[] = [];
          let call = 0;
          // The pass's own post count, the post it dies at, and the entry file as it stood at that moment.
          let passPosts = 0;
          let crashAt = 0;
          let snapshot: string | null = null;
          const fetch: FetchLike = async (_url, init) => {
            // A process that died sends nothing more, so a later post of the pass never reaches the provider.
            if (snapshot !== null) throw new Error('the process is gone');
            passPosts += 1;
            if (crashAt !== 0 && passPosts === crashAt) snapshot = readFileSync(file, 'utf8');
            const post = script[call % script.length] as Post;
            call += 1;
            if (post === 'offline') throw new TypeError('fetch failed', { cause: Object.assign(new Error('connect ENETUNREACH'), { code: 'ENETUNREACH' }) });
            const part = (JSON.parse(init.body) as { text: string }).text[0] as string;
            if (post === 'limited') return { status: 429, headers: { get: () => null }, text: async () => JSON.stringify({ ok: false, error_code: 429, parameters: { retry_after: 1 } }) };
            if (post === 'rejected') return { status: 400, headers: { get: () => null }, text: async () => JSON.stringify({ ok: false, error_code: 400, description: 'Bad Request' }) };
            mayHaveLanded.set(part, (mayHaveLanded.get(part) ?? 0) + 1);
            if (post === 'uncertain') return { status: 502, headers: { get: () => null }, text: async () => 'bad gateway' };
            landed.push(part);
            return { status: 200, headers: { get: () => null }, text: async () => JSON.stringify({ ok: true, result: { message_id: landed.length } }) };
          };
          const telegram = createTelegramTransport({
            stateRoot: partWorld.stateRoot,
            identity: partWorld.identity,
            checkoutRoot: partWorld.checkoutRoot,
            env: partWorld.env,
            resolveEnv: partWorld.env,
            log: () => {},
            secretName: 'telegram',
            fetch,
            sleep: async () => {},
          });

          for (const pass of passes) {
            passPosts = 0;
            crashAt = pass.crashAt;
            snapshot = null;
            const drainOnce = () => drainQueue({ stateRoot: partWorld.stateRoot, identity: partWorld.identity, transports: { telegram }, now: new Date(clock) });
            if (pass.concurrent) await Promise.all([drainOnce(), drainOnce()]);
            else await drainOnce();
            // A drain that died leaves the file as it stood at the post it died at, and its claim is gone with its process.
            if (snapshot !== null) writeFileSync(file, snapshot);
            clock += 15 * 60_000;
          }

          // No part reaches the provider twice where it may have landed.
          for (const [part, count] of mayHaveLanded) expect(count, `part ${part}`).toBeLessThanOrEqual(1);
          const read = readQueueEntry(partWorld.stateRoot, partWorld.identity, key);
          if (!read.ok) throw new Error(read.reason);
          const entry = read.value;
          const states = new Map(entry.parts.map((part) => [part.text[0] as string, part.state]));
          // A part recorded as landed did land, and a part that landed is recorded as landed or as one that may have.
          for (const part of entry.parts) if (part.state === 'delivered') expect(landed, `part ${part.text[0]}`).toContain(part.text[0]);
          for (const part of landed) expect(['delivered', 'unknown', 'sending'], `part ${part}`).toContain(states.get(part));
          if (entry.state === 'delivered') expect(landed.join('')).toBe(text.split('').filter((_, at) => at % TELEGRAM_CHUNK_BYTES === 0).join(''));
        },
      ),
      { seed: 20261213, numRuns: 80, endOnFailure: true },
    );
  }, 180_000);
});
