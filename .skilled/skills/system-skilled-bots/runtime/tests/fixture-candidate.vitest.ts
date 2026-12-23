// ───────────────────────────────────────────────────────────────────
// MODULE: Regression Fixture Candidate Tests
// ───────────────────────────────────────────────────────────────────
//
// A finished run becomes a reviewed regression fixture, and a check pairs
// repeated stub samples against the last baseline so a pass that was lost
// shows up as lost-pass. Every test works in a temp world: a temp state
// root, a temp checkout and the codex stub first on PATH. No test calls a
// model or reaches the network.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { digestOf } from '../lib/approval.js';
import { answerItem } from '../lib/answer.js';
import {
  baselineFile,
  candidateFile,
  checkCandidateAnswer,
  checkFixtures,
  findCandidateByRunId,
  fixturesFolder,
  formatFixtureReport,
  pairSamples,
  readCandidate,
  settleCandidateAnswer,
  writeCandidate,
} from '../lib/fixture-candidate.js';
import { buildBotLabel, FIXTURE_CANDIDATES_BOT_ID, RESERVED_BOT_IDS } from '../lib/label.js';
import { ITEM_KINDS, readNeedsYouItem, writeNeedsYouItem } from '../lib/needs-you.js';
import { writeRunRecord } from '../lib/run-record.js';
import { identityStatePaths, writeStateFile } from '../lib/state-root.js';
import { botWorld, filesUnder, IDENTITY, runCli } from './runner-support.js';
import { STRESS } from './stress-support.js';
import { cleanupTemp, isolatedEnv, tempDir, tempRepo } from './support.js';

import type { FixtureCandidate } from '../lib/fixture-candidate.js';
import type { RunRecord } from '../lib/run-record.js';
import type { BotWorld } from './runner-support.js';

afterEach(cleanupTemp);

const BOT_ID = 'manual-ok';
const STUB = join('bots', BOT_ID, 'acceptance.json');
const CHECKER = resolve(import.meta.dirname, '..', '..', 'scripts', 'bot-check.cjs');

// Built at run time so no token-shaped literal sits in the repository.
const FAKE_SECRET = ['planted', '-fixture-', 'value-', '7c4a9e2f'].join('');
const PROMPT_TEXT = 'PROMPT-TEXT-UNIQUE-51be';

/** A run record with every field group filled, for one run of one bot. */
function baseRecord(
  world: BotWorld,
  runId: string,
  overrides: { botId?: string; definitionDigest?: string; exit?: RunRecord['exit'] } = {},
): RunRecord {
  const botId = overrides.botId ?? BOT_ID;
  const runFolder = tempDir('bots-run-');
  return {
    schemaVersion: 1,
    identity: {
      repository: IDENTITY,
      repositoryPath: world.checkoutRoot,
      botId,
      runId,
      definitionDigest: overrides.definitionDigest ?? digestOf(readFileSync(join(world.checkoutRoot, 'bots', botId, 'BOT.md'))),
    },
    request: { requestId: null, leaseNonce: null, resultEventId: null, firedSlot: null },
    dispatch: {
      source: 'manual',
      scheduledAt: null,
      dispatchedAt: '2026-12-17T09:00:00.000Z',
      latenessSeconds: null,
      latenessClass: null,
      skippedSlots: null,
    },
    budget: {
      declared: { maxIterations: 1, maxDurationMinutes: 5, timeoutSeconds: 60 },
      measured: { iterations: 1, elapsedMinutes: 0.1, costUsd: null, costSource: null },
    },
    posture: { isolation: 'shared', sandbox: 'workspace-write', executorKind: 'cli-codex', model: null, apps: [] },
    exit: overrides.exit ?? { reason: 'converged', class: null, needsYouItemId: null },
    evidence: {
      runFolder,
      ledgerDir: null,
      receiptDir: null,
      observabilityStream: null,
      worktreePath: null,
      branch: null,
    },
    delivery: [],
  };
}

/** Write one run record for a bot in a world. */
function writeRecord(
  world: BotWorld,
  runId: string,
  overrides: { botId?: string; definitionDigest?: string; exit?: RunRecord['exit'] } = {},
): RunRecord {
  const record = baseRecord(world, runId, overrides);
  const written = writeRunRecord(world.stateRoot, record);
  if (!written.ok) throw new Error(`${written.reason} ${written.detail ?? ''}`);
  return record;
}

/** Write the bot's acceptance stub, with its request prompt when one is given. */
function writeStub(world: BotWorld, prompt: string | null, extra: Record<string, unknown> = {}): void {
  writeFileSync(
    join(world.checkoutRoot, STUB),
    JSON.stringify({ ...(prompt === null ? {} : { prompt }), expect: { outcome: 'completed' }, ...extra }),
  );
}

/** Write a run record and propose it, optionally answering it to promoted or rejected. */
function seedCandidate(
  world: BotWorld,
  runId: string,
  options: { botId?: string; definitionDigest?: string; state?: 'candidate' | 'promoted' | 'rejected' } = {},
): void {
  writeRecord(world, runId, options);
  const proposed = writeCandidate({
    stateRoot: world.stateRoot,
    identity: IDENTITY,
    checkoutRoot: world.checkoutRoot,
    runId,
    expiryDays: 7,
    env: world.env,
  });
  if (!proposed.ok) throw new Error(`${proposed.reason} ${proposed.detail ?? ''}`);
  if (options.state === 'promoted' || options.state === 'rejected') {
    const answered = answerItem({
      checkoutRoot: world.checkoutRoot,
      itemId: runId,
      text: options.state === 'promoted' ? 'confirm' : 'reject',
      env: world.env,
      surface: 'terminal',
      actor: 'ada',
    });
    if (!answered.ok) throw new Error(`${answered.reason} ${answered.detail ?? ''}`);
  }
}

/** Every byte written under one folder, as one text, for a leak grep. */
function textUnder(root: string): string {
  return filesUnder(root)
    .map((file) => readFileSync(file, 'utf8'))
    .join('\n');
}

const { wilsonInterval } = createRequire(import.meta.url)('../../../system-deep-loop/deep-loop/scripts/trial-stats.cjs') as {
  wilsonInterval: (successes: number, runs: number, z?: number) => { lower: number; upper: number };
};

describe('fixture candidate propose', () => {
  it('propose writes a candidate and one review item', () => {
    const world = botWorld();
    writeStub(world, 'Review the last commit. PROMPT-4f1c');
    writeRecord(world, 'run-ok');
    writeRecord(world, 'run-fail', { exit: { reason: 'failed-exit', class: 'author', needsYouItemId: null } });

    for (const runId of ['run-ok', 'run-fail']) {
      const proposed = runCli(world, ['fixture', 'propose', runId]);
      expect(proposed.status, proposed.stderr).toBe(0);
      expect(proposed.stderr).toBe('');
      expect(proposed.stdout).toContain(runId);

      const path = candidateFile(world.stateRoot, IDENTITY, BOT_ID, runId);
      expect(existsSync(path)).toBe(true);
      const stored = JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
      expect(stored).toMatchObject({
        botId: BOT_ID,
        sourceRunId: runId,
        definitionDigest: expect.stringMatching(/^sha256:[0-9a-f]{64}$/),
        prompt: 'Review the last commit. PROMPT-4f1c',
        state: 'candidate',
      });

      const item = readNeedsYouItem(world.stateRoot, IDENTITY, runId);
      expect(item.ok).toBe(true);
      if (!item.ok) return;
      expect(item.value).toMatchObject({
        id: runId,
        runId,
        botId: FIXTURE_CANDIDATES_BOT_ID,
        kind: 'fixture-candidate',
        options: ['confirm', 'reject'],
      });
      expect(item.value.answer).toBeNull();
      expect(ITEM_KINDS).toContain('fixture-candidate');
    }
  }, 60_000);

  it('propose refuses a run that is not finished', () => {
    const world = botWorld();
    writeStub(world, null);
    writeRecord(world, 'run-refused', {
      exit: {
        reason: 'refused',
        class: null,
        needsYouItemId: null,
        refusal: { cause: 'identity-unknown', itemId: null, detail: 'no identity' },
      },
    });
    writeRecord(world, 'run-parked', {
      exit: { reason: 'awaiting-decision', class: 'operator', needsYouItemId: 'item-parked' },
    });

    const cases: Array<[string[], string]> = [
      [['fixture', 'propose', 'run-refused'], 'fixture-source-refused'],
      [['fixture', 'propose', 'run-parked'], 'fixture-source-parked'],
      [['fixture', 'propose', 'nosuch-run'], 'run-record-missing'],
      [['fixture', 'propose', '../x'], 'run-id-invalid'],
    ];
    for (const [args, reason] of cases) {
      const refused = runCli(world, args);
      expect(refused.status, reason).toBe(4);
      expect(refused.stdout).toBe('');
      expect(refused.stderr).toContain(reason);
    }
    expect(existsSync(fixturesFolder(world.stateRoot, IDENTITY))).toBe(false);
  }, 60_000);

  it('propose refuses a hidden character in the prompt', () => {
    const world = botWorld();
    writeStub(world, 'Review \u202E reversed');
    writeRecord(world, 'run-hidden');

    const refused = runCli(world, ['fixture', 'propose', 'run-hidden']);
    expect(refused.status).toBe(4);
    expect(refused.stdout).toBe('');
    expect(refused.stderr).toContain('fixture-hidden-character');
    expect(existsSync(candidateFile(world.stateRoot, IDENTITY, BOT_ID, 'run-hidden'))).toBe(false);
    expect(existsSync(identityStatePaths(world.stateRoot, IDENTITY).needsYou + '/run-hidden.json')).toBe(false);

    writeStub(world, 'Review\u{E0041} the last commit.');
    const tagged = runCli(world, ['fixture', 'propose', 'run-hidden']);
    expect(tagged.status).toBe(4);
    expect(tagged.stderr).toContain('U+E0041');
  }, 60_000);

  it('propose keeps what the stub expects, and refuses a hidden character or a stored secret in it', () => {
    const world = botWorld();
    const expected = (text: string) => ({ expect: { outcome: 'completed', answerContains: [text] } });
    writeRecord(world, 'run-expect');
    writeStub(world, null, expected('Which \u202E street'));
    expect(runCli(world, ['fixture', 'propose', 'run-expect']).stderr).toContain('fixture-hidden-character');
    writeStub(world, null, expected(`Key ${FAKE_SECRET}`));
    const input = { stateRoot: world.stateRoot, identity: IDENTITY, checkoutRoot: world.checkoutRoot, runId: 'run-expect', expiryDays: 7, env: { ...world.env, FIXTURE_TOKEN: FAKE_SECRET } };
    expect(writeCandidate(input)).toMatchObject({ ok: false, reason: 'fixture-secret' });
    expect(existsSync(fixturesFolder(world.stateRoot, IDENTITY))).toBe(false);

    writeStub(world, null, expected('Which street'));
    expect(writeCandidate(input).ok).toBe(true);
    expect(readCandidate(world.stateRoot, IDENTITY, BOT_ID, 'run-expect')).toMatchObject({ ok: true, value: { prompt: null, ...expected('Which street') } });
  }, 60_000);

  it('reads a candidate written before the expected result was kept, and refuses a damaged one', () => {
    const world = botWorld();
    writeStub(world, null);
    seedCandidate(world, 'run-old');
    const path = candidateFile(world.stateRoot, IDENTITY, BOT_ID, 'run-old');
    const { expect: _expect, ...older } = JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
    writeFileSync(path, JSON.stringify(older));
    expect(readCandidate(world.stateRoot, IDENTITY, BOT_ID, 'run-old')).toMatchObject({ ok: true, value: { expect: null } });
    for (const damaged of ['x', { outcome: 'other', answerContains: [] }, { outcome: 'completed', answerContains: [1] }, { outcome: 'completed' }]) {
      writeFileSync(path, JSON.stringify({ ...older, expect: damaged }));
      expect(readCandidate(world.stateRoot, IDENTITY, BOT_ID, 'run-old')).toMatchObject({ ok: false, reason: 'candidate-invalid', detail: 'expect' });
    }
  }, 60_000);

  it('finds a candidate by its run id alone, and none for another run', () => {
    const world = botWorld();
    writeStub(world, 'Review the last commit.');
    writeRecord(world, 'run-found');
    expect(runCli(world, ['fixture', 'propose', 'run-found']).status).toBe(0);
    expect(findCandidateByRunId(world.stateRoot, IDENTITY, 'run-found')).toMatchObject({
      ok: true,
      value: { botId: BOT_ID, candidate: { prompt: 'Review the last commit.' } },
    });
    expect(findCandidateByRunId(world.stateRoot, IDENTITY, 'run-other')).toEqual({ ok: true, value: null });
  }, 60_000);

  it('propose refuses a second item and the limit', () => {
    const world = botWorld();
    writeStub(world, 'Review the last commit.');
    writeRecord(world, 'run-item');
    const existing = writeNeedsYouItem(world.stateRoot, {
      id: 'run-item',
      runId: 'run-item',
      botId: 'skill-proposals',
      identity: IDENTITY,
      question: 'Propose skill report?',
      options: ['confirm', 'reject'],
      createdAt: '2026-12-17T09:00:00.000Z',
      expiresAt: '2026-12-24T09:00:00.000Z',
      evidence: [],
      prompt: 'Propose skill report?',
      specFolder: null,
      answer: null,
      resumeRequestId: null,
      kind: 'skill-proposal',
    });
    expect(existing.ok).toBe(true);
    const second = runCli(world, ['fixture', 'propose', 'run-item']);
    expect(second.status).toBe(4);
    expect(second.stderr).toContain('review-already-exists');
    expect(existsSync(candidateFile(world.stateRoot, IDENTITY, BOT_ID, 'run-item'))).toBe(false);

    const duplicateWorld = botWorld();
    writeStub(duplicateWorld, 'Review the last commit.');
    writeRecord(duplicateWorld, 'run-dup');
    expect(runCli(duplicateWorld, ['fixture', 'propose', 'run-dup']).status).toBe(0);
    const again = runCli(duplicateWorld, ['fixture', 'propose', 'run-dup']);
    expect(again.status).toBe(4);
    expect(again.stderr).toContain('review-already-exists');

    const limitWorld = botWorld();
    writeStub(limitWorld, 'Review the last commit.');
    for (let index = 0; index < 50; index += 1) {
      const runId = `run-${index}`;
      writeStateFile(candidateFile(limitWorld.stateRoot, IDENTITY, BOT_ID, runId), {
        schemaVersion: 1,
        botId: BOT_ID,
        sourceRunId: runId,
        definitionDigest: `sha256:${'a'.repeat(64)}`,
        prompt: null,
        expect: null,
        state: index % 2 === 0 ? 'candidate' : 'promoted',
        createdAt: '2026-12-17T09:00:00.000Z',
        reviewedBy: null,
        reviewedAt: null,
      } satisfies FixtureCandidate);
    }
    writeRecord(limitWorld, 'run-51');
    const overLimit = runCli(limitWorld, ['fixture', 'propose', 'run-51']);
    expect(overLimit.status).toBe(4);
    expect(overLimit.stderr).toContain('fixture-limit');
    expect(existsSync(candidateFile(limitWorld.stateRoot, IDENTITY, BOT_ID, 'run-51'))).toBe(false);
  }, 60_000);

  it('propose never overwrites a damaged candidate', () => {
    const world = botWorld();
    writeStub(world, null);
    writeRecord(world, 'run-damaged');
    const path = candidateFile(world.stateRoot, IDENTITY, BOT_ID, 'run-damaged');
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, '{ broken');

    const refused = runCli(world, ['fixture', 'propose', 'run-damaged']);
    expect(refused.status).toBe(4);
    expect(refused.stderr).toContain('candidate-invalid');
    expect(readFileSync(path, 'utf8')).toBe('{ broken');
  }, 60_000);

  it('review promotes or retires a candidate', async () => {
    const world = botWorld();
    writeStub(world, 'Review the last commit.');
    writeRecord(world, 'run-promote');
    writeRecord(world, 'run-reject');
    for (const runId of ['run-promote', 'run-reject']) {
      expect(runCli(world, ['fixture', 'propose', runId]).status).toBe(0);
    }

    const confirmed = runCli(world, ['answer', 'run-promote', 'confirm']);
    expect(confirmed.status, confirmed.stderr).toBe(0);
    expect(confirmed.stdout).toContain('fixture-candidate review recorded');
    const promoted = JSON.parse(readFileSync(candidateFile(world.stateRoot, IDENTITY, BOT_ID, 'run-promote'), 'utf8')) as Record<string, unknown>;
    expect(promoted.state).toBe('promoted');
    expect(typeof promoted.reviewedBy).toBe('string');
    expect((promoted.reviewedBy as string).length).toBeGreaterThan(0);
    expect(Number.isNaN(Date.parse(promoted.reviewedAt as string))).toBe(false);

    const rejectedAnswer = runCli(world, ['answer', 'run-reject', 'reject']);
    expect(rejectedAnswer.status, rejectedAnswer.stderr).toBe(0);
    const rejected = JSON.parse(readFileSync(candidateFile(world.stateRoot, IDENTITY, BOT_ID, 'run-reject'), 'utf8')) as Record<string, unknown>;
    expect(rejected.state).toBe('rejected');
    expect(Number.isNaN(Date.parse(rejected.reviewedAt as string))).toBe(false);

    const seen: string[] = [];
    const checked = await checkFixtures({
      stateRoot: world.stateRoot,
      identity: IDENTITY,
      checkoutRoot: world.checkoutRoot,
      botId: BOT_ID,
      repeats: 1,
      runFixture: (fixture) => {
        seen.push(fixture.sourceRunId);
        return { passed: true, runId: 'sample-1' };
      },
    });
    expect(checked.ok).toBe(true);
    expect(seen).toEqual(['run-promote']);
  }, 60_000);

  it('binds a yes to the file that was read, before and after the answer is written, and a no to nothing', () => {
    const world = botWorld();
    writeStub(world, 'Review the last commit.');
    seedCandidate(world, 'run-bound');
    const file = candidateFile(world.stateRoot, IDENTITY, BOT_ID, 'run-bound');
    const found = findCandidateByRunId(world.stateRoot, IDENTITY, 'run-bound');
    const read = readNeedsYouItem(world.stateRoot, IDENTITY, 'run-bound');
    if (!found.ok || found.value === null || !read.ok) throw new Error('the candidate or its item does not read');
    const shown = found.value.digest;
    const place = { stateRoot: world.stateRoot, identity: IDENTITY };
    const changed = { ok: false, reason: 'proposal-changed', detail: 'run-bound' };
    expect(checkCandidateAnswer({ ...place, item: read.value, shown })).toEqual({ ok: true, value: 'fits' });

    const edited = readFileSync(file, 'utf8').replace('Review the last commit.', 'Review nothing.');
    writeFileSync(file, edited);
    expect(checkCandidateAnswer({ ...place, item: read.value, shown })).toEqual(changed);
    const answered = { ...read.value, answer: { text: 'confirm', answeredAt: '2026-12-17T10:00:00.000Z', by: 'ada', scope: 'once' as const } };
    expect(settleCandidateAnswer({ ...place, item: answered, decision: 'confirm', shown })).toEqual(changed);
    expect(readFileSync(file, 'utf8')).toBe(edited);

    const rejected = answerItem({ checkoutRoot: world.checkoutRoot, itemId: 'run-bound', text: 'reject', env: world.env, surface: 'terminal', actor: 'ada', shown });
    expect(rejected).toMatchObject({ ok: true, value: { status: 'reviewed' } });
    expect(readCandidate(world.stateRoot, IDENTITY, BOT_ID, 'run-bound')).toMatchObject({ ok: true, value: { state: 'rejected' } });
    // A test that is gone is not the one that was read either.
    expect(checkCandidateAnswer({ ...place, item: { ...read.value, runId: 'run-gone' }, shown })).toMatchObject({ ok: false, reason: 'proposal-changed' });
  }, 60_000);
});

describe('fixture pairing rule', () => {
  it('pairing rule counts lost passes', () => {
    const lost = pairSamples({ f1: [true, true, true] }, { f1: [true, false, true] });
    expect(lost.verdict).toBe('lost-pass');
    expect(lost.b).toBe(0);
    expect(lost.c).toBe(1);

    const clean = pairSamples({ f1: [true, true] }, { f1: [true, true] });
    expect(clean.verdict).toBe('no-lost-pass');
    expect(clean.c).toBe(0);
    expect(clean.b).toBe(0);

    const first = pairSamples(null, { f1: [true, true] });
    expect(first.verdict).toBe('baseline-recorded');
    expect(first.c).toBe(0);
    expect(first.b).toBe(0);
    expect(first.fixtures.find((fixture) => fixture.fixtureId === 'f1')?.status).toBe('new');

    const missing = pairSamples({ f1: [true, true, true] }, { f1: [true] });
    expect(missing.verdict).toBe('lost-pass');
    expect(missing.c).toBe(2);

    const absentFixture = pairSamples({ f1: [true] }, {});
    expect(absentFixture.verdict).toBe('lost-pass');
    expect(absentFixture.c).toBe(1);

    const regained = pairSamples({ f1: [false, false] }, { f1: [true, false] });
    expect(regained.verdict).toBe('no-lost-pass');
    expect(regained.b).toBe(1);
    expect(regained.c).toBe(0);

    const fresh = pairSamples({ old: [true, true] }, { old: [true, true], added: [true, false] });
    expect(fresh.verdict).toBe('no-lost-pass');
    expect(fresh.fixtures.find((fixture) => fixture.fixtureId === 'added')?.status).toBe('new');
    expect(fresh.b).toBe(0);
    expect(fresh.c).toBe(0);
  });

  it('pairing rule decides 50 fixtures at 10 repeats under 50 ms', () => {
    const baseline: Record<string, boolean[]> = {};
    const current: Record<string, boolean[]> = {};
    for (let fixture = 0; fixture < 50; fixture += 1) {
      baseline[`fixture-${fixture}`] = Array.from({ length: 10 }, (_, index) => (index + fixture) % 3 !== 0);
      current[`fixture-${fixture}`] = Array.from(
        { length: 10 },
        (_, index) => (index + fixture) % 3 !== 0 && !(fixture === 7 && index === 4),
      );
    }
    const started = performance.now();
    const result = pairSamples(baseline, current);
    const elapsed = performance.now() - started;
    expect(result.verdict).toBe('lost-pass');
    expect(result.c).toBe(1);
    // The wall-clock bound runs only in the stress run; the default run keeps the behaviour check.
    if (STRESS) expect(elapsed).toBeLessThan(50);
  });

  it('report interval comes from the shared function', () => {
    const expected = wilsonInterval(2, 2, 1.96);
    const paired = pairSamples({ f1: [false, false] }, { f1: [true, true] });
    expect(paired.b).toBe(2);
    expect(paired.c).toBe(0);
    expect(paired.verdict).toBe('no-lost-pass');
    expect(paired.interval).toEqual(expected);

    const report = formatFixtureReport({
      botId: BOT_ID,
      repeats: 2,
      verdict: paired.verdict,
      b: paired.b,
      c: paired.c,
      interval: paired.interval,
      currentDefinitionDigest: `sha256:${'c'.repeat(64)}`,
      resultsPath: null,
      baselinePath: null,
      baselineUpdated: true,
      fixtures: paired.fixtures.map((fixture) => ({
        fixtureId: fixture.fixtureId,
        status: 'ok',
        definitionDigest: `sha256:${'d'.repeat(64)}`,
        samples: [],
        passed: 2,
        total: 2,
        b: fixture.b,
        c: fixture.c,
      })),
    });
    expect(report.join('\n')).toContain(`interval ${expected.lower}..${expected.upper}`);

    const libDir = resolve(import.meta.dirname, '..', 'lib');
    for (const name of readdirSync(libDir)) {
      if (!name.endsWith('.ts')) continue;
      expect(readFileSync(join(libDir, name), 'utf8'), name).not.toMatch(/\bfunction\s+wilson/i);
    }
  });
});

describe('fixture candidate check', () => {
  it('check reports a lost pass and keeps the baseline', async () => {
    const world = botWorld();
    writeStub(world, 'Review the last commit. PROMPT-9d2c');
    seedCandidate(world, 'run-a', { state: 'promoted' });
    seedCandidate(world, 'run-b', { state: 'promoted' });
    let flip = false;
    const runner = (fixture: FixtureCandidate, sampleIndex: number) => ({
      passed: !(flip && fixture.sourceRunId === 'run-a' && sampleIndex === 1),
      runId: `${fixture.sourceRunId}-s${sampleIndex}`,
    });

    const first = await checkFixtures({
      stateRoot: world.stateRoot,
      identity: IDENTITY,
      checkoutRoot: world.checkoutRoot,
      botId: BOT_ID,
      repeats: 3,
      runFixture: runner,
      now: new Date('2026-12-17T10:00:00Z'),
    });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.value.verdict).toBe('baseline-recorded');
    expect(first.value.baselineUpdated).toBe(true);
    expect(existsSync(baselineFile(world.stateRoot, IDENTITY, BOT_ID))).toBe(true);
    const baselineBefore = readFileSync(baselineFile(world.stateRoot, IDENTITY, BOT_ID), 'utf8');

    flip = true;
    const second = await checkFixtures({
      stateRoot: world.stateRoot,
      identity: IDENTITY,
      checkoutRoot: world.checkoutRoot,
      botId: BOT_ID,
      repeats: 3,
      runFixture: runner,
      now: new Date('2026-12-17T10:05:00Z'),
    });
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(second.value.verdict).toBe('lost-pass');
    expect(second.value.c).toBe(1);
    expect(second.value.b).toBe(0);
    expect(second.value.baselineUpdated).toBe(false);
    expect(readFileSync(baselineFile(world.stateRoot, IDENTITY, BOT_ID), 'utf8')).toBe(baselineBefore);
    const report = formatFixtureReport(second.value).join('\n');
    expect(report).toContain('lost-pass');
    expect(report).toContain('c 1');
    expect(report).toContain('stub-only');

    const cliWorld = botWorld();
    writeStub(cliWorld, 'Review the last commit. CLI-PROMPT-5a1b');
    writeRecord(cliWorld, 'run-cli-1');
    writeRecord(cliWorld, 'run-cli-2');
    for (const runId of ['run-cli-1', 'run-cli-2']) {
      expect(runCli(cliWorld, ['fixture', 'propose', runId]).status).toBe(0);
      expect(runCli(cliWorld, ['answer', runId, 'confirm']).status).toBe(0);
    }
    const baselineRun = runCli(cliWorld, ['fixture', 'check', BOT_ID, '--repeats', '3']);
    expect(baselineRun.status, baselineRun.stderr).toBe(0);
    expect(baselineRun.stdout).toContain('baseline-recorded');
    const cliBaseline = readFileSync(baselineFile(cliWorld.stateRoot, IDENTITY, BOT_ID), 'utf8');
    writeStub(cliWorld, 'Review the last commit. CLI-PROMPT-5a1b', {
      expect: { outcome: 'completed', answerContains: ['a line the stub never prints'] },
    });
    const lostRun = runCli(cliWorld, ['fixture', 'check', BOT_ID, '--repeats', '3']);
    expect(lostRun.status).toBe(1);
    expect(lostRun.stdout).toContain('lost-pass');
    expect(readFileSync(baselineFile(cliWorld.stateRoot, IDENTITY, BOT_ID), 'utf8')).toBe(cliBaseline);
    expect(runCli(cliWorld, ['fixture', 'check', BOT_ID, '--repeats', '11']).status).toBe(2);
  }, 180_000);

  it('no secret or prompt text is written or printed', async () => {
    const secretWorld = botWorld({ PLANTED_FIXTURE_SECRET: FAKE_SECRET });
    writeFileSync(
      join(secretWorld.checkoutRoot, STUB),
      JSON.stringify({ prompt: `Use ${FAKE_SECRET} now ${PROMPT_TEXT}`, expect: { outcome: 'completed' } }),
    );
    writeRecord(secretWorld, 'run-secret');

    const refused = runCli(secretWorld, ['fixture', 'propose', 'run-secret']);
    expect(refused.status).toBe(4);
    expect(refused.stdout).toBe('');
    expect(refused.stderr).toContain('fixture-secret');
    expect(refused.stderr).toContain('PLANTED_FIXTURE_SECRET');
    expect(refused.stderr).not.toContain(FAKE_SECRET);
    expect(refused.stderr).not.toContain(PROMPT_TEXT);
    expect(existsSync(candidateFile(secretWorld.stateRoot, IDENTITY, BOT_ID, 'run-secret'))).toBe(false);
    const stateText = textUnder(secretWorld.stateRoot);
    expect(stateText).not.toContain(FAKE_SECRET);
    expect(stateText).not.toContain(PROMPT_TEXT);

    const world = botWorld();
    const safePrompt = 'PROMPT-SAFE-TEXT-8d21';
    writeStub(world, safePrompt);
    writeRecord(world, 'run-leak');
    const proposed = writeCandidate({
      stateRoot: world.stateRoot,
      identity: IDENTITY,
      checkoutRoot: world.checkoutRoot,
      runId: 'run-leak',
      expiryDays: 7,
      env: world.env,
    });
    expect(proposed.ok).toBe(true);
    expect(runCli(world, ['answer', 'run-leak', 'confirm']).status).toBe(0);
    const checked = await checkFixtures({
      stateRoot: world.stateRoot,
      identity: IDENTITY,
      checkoutRoot: world.checkoutRoot,
      botId: BOT_ID,
      repeats: 1,
      runFixture: () => ({ passed: true, runId: 'sample-run' }),
      now: new Date('2026-12-17T11:00:00Z'),
    });
    expect(checked.ok).toBe(true);
    if (!checked.ok) return;
    expect(formatFixtureReport(checked.value).join('\n')).not.toContain(safePrompt);
    expect(readFileSync(checked.value.resultsPath as string, 'utf8')).not.toContain(safePrompt);
    expect(readFileSync(checked.value.baselinePath as string, 'utf8')).not.toContain(safePrompt);
    expect(readFileSync(checked.value.resultsPath as string, 'utf8')).not.toContain(FAKE_SECRET);
  }, 60_000);

  it('check prints no fixtures and writes no baseline', async () => {
    const world = botWorld();
    const result = await checkFixtures({
      stateRoot: world.stateRoot,
      identity: IDENTITY,
      checkoutRoot: world.checkoutRoot,
      botId: BOT_ID,
      repeats: 3,
      runFixture: () => {
        throw new Error('no fixture should run');
      },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.verdict).toBe('no-fixtures');
    expect(result.value.fixtures).toEqual([]);
    expect(result.value.baselineUpdated).toBe(false);
    expect(existsSync(baselineFile(world.stateRoot, IDENTITY, BOT_ID))).toBe(false);

    const cli = runCli(world, ['fixture', 'check', BOT_ID]);
    expect(cli.status).toBe(0);
    expect(cli.stdout).toContain('no fixtures');
    expect(existsSync(baselineFile(world.stateRoot, IDENTITY, BOT_ID))).toBe(false);
  }, 60_000);

  it('check counts a refused sample as a failed pass', async () => {
    const world = botWorld();
    writeStub(world, 'Review the last commit.');
    seedCandidate(world, 'run-refused-sample', { state: 'promoted' });
    const baseline = await checkFixtures({
      stateRoot: world.stateRoot,
      identity: IDENTITY,
      checkoutRoot: world.checkoutRoot,
      botId: BOT_ID,
      repeats: 1,
      runFixture: (fixture) => ({ passed: true, runId: `${fixture.sourceRunId}-ok` }),
      now: new Date('2026-12-17T12:00:00Z'),
    });
    expect(baseline.ok).toBe(true);
    if (!baseline.ok) return;
    expect(baseline.value.verdict).toBe('baseline-recorded');

    const disabled = runCli(world, ['disable', BOT_ID]);
    expect(disabled.status, disabled.stderr).toBe(0);
    const checked = runCli(world, ['fixture', 'check', BOT_ID, '--repeats', '1']);
    expect(checked.status).toBe(1);
    expect(checked.stdout).toContain('lost-pass');
  }, 120_000);

  it('check lists a new fixture and adds it to the baseline', async () => {
    const world = botWorld();
    writeStub(world, 'Review the last commit.');
    seedCandidate(world, 'run-old', { state: 'promoted' });
    const passRunner = (fixture: FixtureCandidate) => ({
      passed: true,
      runId: `${fixture.sourceRunId}-ok`,
    });
    const first = await checkFixtures({
      stateRoot: world.stateRoot,
      identity: IDENTITY,
      checkoutRoot: world.checkoutRoot,
      botId: BOT_ID,
      repeats: 2,
      runFixture: passRunner,
      now: new Date('2026-12-17T12:10:00Z'),
    });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.value.verdict).toBe('baseline-recorded');

    seedCandidate(world, 'run-new', { state: 'promoted' });
    const second = await checkFixtures({
      stateRoot: world.stateRoot,
      identity: IDENTITY,
      checkoutRoot: world.checkoutRoot,
      botId: BOT_ID,
      repeats: 2,
      runFixture: passRunner,
      now: new Date('2026-12-17T12:15:00Z'),
    });
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(second.value.verdict).toBe('no-lost-pass');
    expect(second.value.baselineUpdated).toBe(true);
    expect(second.value.fixtures.find((fixture) => fixture.fixtureId === 'run-new')?.status).toBe('new');
    expect(second.value.b).toBe(0);
    expect(second.value.c).toBe(0);
    expect(formatFixtureReport(second.value).join('\n')).toContain('run-new new');
    const baseline = JSON.parse(readFileSync(baselineFile(world.stateRoot, IDENTITY, BOT_ID), 'utf8')) as {
      fixtures: Record<string, boolean[]>;
    };
    expect(Object.keys(baseline.fixtures).sort()).toEqual(['run-new', 'run-old']);
    expect(baseline.fixtures['run-new']).toEqual([true, true]);
  }, 60_000);

  it('check shows both digests when the definition changed', async () => {
    const world = botWorld();
    writeStub(world, 'Review the last commit.');
    const sourceDigest = `sha256:${'1'.repeat(64)}`;
    seedCandidate(world, 'run-digest', { state: 'promoted', definitionDigest: sourceDigest });
    const botPath = join(world.checkoutRoot, 'bots', BOT_ID, 'BOT.md');
    writeFileSync(botPath, `${readFileSync(botPath, 'utf8')}\nChanged body.\n`);
    const currentDigest = digestOf(readFileSync(botPath));
    expect(currentDigest).not.toBe(sourceDigest);

    const checked = await checkFixtures({
      stateRoot: world.stateRoot,
      identity: IDENTITY,
      checkoutRoot: world.checkoutRoot,
      botId: BOT_ID,
      repeats: 1,
      runFixture: () => ({ passed: true, runId: 'sample' }),
      now: new Date('2026-12-17T12:20:00Z'),
    });
    expect(checked.ok).toBe(true);
    if (!checked.ok) return;
    expect(checked.value.currentDefinitionDigest).toBe(currentDigest);
    const report = formatFixtureReport(checked.value).join('\n');
    expect(report).toContain(sourceDigest);
    expect(report).toContain(currentDigest);
  }, 60_000);

  it('check refuses a missing bot and keeps the baseline', async () => {
    const world = botWorld();
    const path = baselineFile(world.stateRoot, IDENTITY, 'nosuch');
    writeStateFile(path, {
      schemaVersion: 1,
      botId: 'nosuch',
      recordedAt: '2026-12-17T09:00:00.000Z',
      definitionDigest: `sha256:${'e'.repeat(64)}`,
      repeats: 1,
      fixtures: { f: [true] },
    });
    const before = readFileSync(path, 'utf8');
    const missing = await checkFixtures({
      stateRoot: world.stateRoot,
      identity: IDENTITY,
      checkoutRoot: world.checkoutRoot,
      botId: 'nosuch',
      repeats: 1,
      runFixture: () => ({ passed: true, runId: 'sample' }),
    });
    expect(missing.ok).toBe(false);
    if (missing.ok) return;
    expect(missing.reason).toBe('bot-missing');
    expect(readFileSync(path, 'utf8')).toBe(before);

    const traversal = await checkFixtures({
      stateRoot: world.stateRoot,
      identity: IDENTITY,
      checkoutRoot: world.checkoutRoot,
      botId: '../escape',
      repeats: 1,
      runFixture: () => ({ passed: true, runId: 'sample' }),
    });
    expect(traversal.ok).toBe(false);
    if (traversal.ok) return;
    expect(traversal.reason).toBe('bot-id-invalid');

    const cli = runCli(world, ['fixture', 'check', 'nosuch']);
    expect(cli.status).toBe(4);
    expect(cli.stderr).toContain('bot-missing');
    expect(readFileSync(path, 'utf8')).toBe(before);
  }, 60_000);

  it('fixture verb is refused inside a run', () => {
    const world = botWorld();
    const child = { ...world, env: { ...world.env, SKILLED_BOT_RUN_ID: 'r1' } };
    const proposed = runCli(child, ['fixture', 'propose', 'run-1']);
    expect(proposed.status).toBe(2);
    expect(proposed.stderr).toContain('child-write-refused');
    const checked = runCli(child, ['fixture', 'check', BOT_ID]);
    expect(checked.status).toBe(2);
    expect(checked.stderr).toContain('child-write-refused');

    const checkout = tempRepo();
    mkdirSync(join(checkout, 'bots', 'fixture-candidates'), { recursive: true });
    writeFileSync(
      join(checkout, 'bots', 'fixture-candidates', 'BOT.md'),
      ['---', 'id: fixture-candidates', 'trigger: {kind: manual}', 'runtime: {kind: cli-codex}', 'isolation: shared', '---', 'Body.', ''].join('\n'),
    );
    const checker = spawnSync(process.execPath, [CHECKER, checkout], { encoding: 'utf8', env: isolatedEnv() });
    expect(checker.stdout).toContain('FAIL: reserved-id:');
    expect(checker.status).toBe(1);
    expect(RESERVED_BOT_IDS).toContain(FIXTURE_CANDIDATES_BOT_ID);
    expect(buildBotLabel(IDENTITY, FIXTURE_CANDIDATES_BOT_ID, 0)).toMatchObject({ ok: false, reason: 'bot-id-reserved' });
  }, 60_000);
});
