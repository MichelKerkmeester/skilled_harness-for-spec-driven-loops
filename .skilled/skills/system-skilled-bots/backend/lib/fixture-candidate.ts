// ───────────────────────────────────────────────────────────────────
// MODULE: Regression Fixture Candidates
// ───────────────────────────────────────────────────────────────────
//
// A finished run can be kept as a reviewed regression fixture. The candidate
// and its check results live under the identity's state root, never in the
// checkout, so a confirm writes nothing the bot's repository can see. One
// needs-you item reviews a candidate, and the check replays every promoted
// fixture through repeated stub runs, pairing each sample with the last
// baseline so a pass that was lost shows up as lost-pass. The pairing rule is
// the same paired sign rule with a regression cap of zero the deep-loop
// benchmark uses, and its Wilson interval comes from the shared trial-stats
// script rather than a second copy here.

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

import { botsFolder } from './bots-folder.cjs';
import { classifyAction, clipAction } from './action-kind.js';
import { isAcceptanceExpectation, readAcceptance } from './acceptance.js';
import { decideApproval } from './approval-ladder.js';
import { digestOf } from './approval.js';
import { collectAllKnownSecrets, findSecretLiteral } from './dispatch.js';
import { FIXTURE_CANDIDATES_BOT_ID } from './label.js';
import { itemKind, needsYouExpiry, normalizeAnswer, readNeedsYouItem, writeNeedsYouItem } from './needs-you.js';
import { AWAITING_DECISION, readRunRecord } from './run-record.js';
import { findHiddenCharacter } from './skill-proposal.js';
import { identityStatePaths, isSafeSegment, writeGenerationStamp, writeStateFile } from './state-root.js';

import type { AcceptanceExpectation } from './acceptance.js';
import type { NeedsYouItem } from './needs-you.js';
import type { Result } from './repo-config.js';

const requireCjs = createRequire(import.meta.url);
const { wilsonInterval } = requireCjs('../engine/trial-stats.cjs') as {
  wilsonInterval: (successes: number, runs: number, z: number) => { lower: number; upper: number };
};

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The most candidate or promoted fixtures one bot may hold. */
export const FIXTURE_LIMIT = 50;

/** The default and largest repeat counts one check may ask for. */
export const FIXTURE_REPEATS_DEFAULT = 3;
export const FIXTURE_REPEATS_MAX = 10;

/** A regression cap of zero: one lost pass fails the check. */
export const FIXTURE_REGRESSION_CAP = 0;

/** The normal quantile the Wilson interval is read at, the same the deep-loop benchmark uses. */
const FIXTURE_Z = 1.96;

/** The states a fixture candidate can stand in. */
export const CANDIDATE_STATES = ['candidate', 'promoted', 'rejected'] as const;
export type CandidateState = (typeof CANDIDATE_STATES)[number];

/** One fixture candidate as it is stored under the state root. */
export interface FixtureCandidate {
  schemaVersion: 1;
  botId: string;
  sourceRunId: string;
  definitionDigest: string;
  prompt: string | null;
  /**
   * What the bot's stub expected when this was proposed, for the person who reviews it. A check judges by the stub as it
   * stands then. Null when the bot had no stub and on a candidate written before this was kept.
   */
  expect: AcceptanceExpectation | null;
  state: CandidateState;
  createdAt: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
}

/** Everything one propose call needs. */
export interface WriteCandidateInput {
  stateRoot: string;
  identity: string;
  checkoutRoot: string;
  runId: string;
  expiryDays: number;
  env?: NodeJS.ProcessEnv;
  now?: Date;
}

/** Where one propose call landed. */
export interface WriteCandidateResult {
  itemId: string;
  botId: string;
  sourceRunId: string;
  candidatePath: string;
  state: 'candidate';
}

/** One fixture's baseline or current samples, keyed by the fixture's source run id. */
export type SampleMap = Readonly<Record<string, readonly boolean[]>>;

/** One fixture's paired counts. */
export interface FixturePairing {
  fixtureId: string;
  status: 'compared' | 'new';
  baselineSamples: number;
  currentSamples: number;
  b: number;
  c: number;
  lost: boolean;
}

/** The pure pairing rule's answer. */
export interface PairingResult {
  verdict: 'lost-pass' | 'no-lost-pass' | 'baseline-recorded';
  b: number;
  c: number;
  cap: typeof FIXTURE_REGRESSION_CAP;
  interval: { lower: number; upper: number };
  fixtures: FixturePairing[];
}

/** What one fixture run reported back. */
export interface FixtureRunSample {
  passed: boolean;
  runId: string | null;
}

/** The injected runner one check calls once per fixture and sample. */
export type FixtureRunner = (
  fixture: FixtureCandidate,
  sampleIndex: number,
) => FixtureRunSample | Promise<FixtureRunSample>;

/** Everything one check call needs. */
export interface CheckFixturesInput {
  stateRoot: string;
  identity: string;
  checkoutRoot: string;
  botId: string;
  repeats: number;
  runFixture: FixtureRunner;
  now?: Date;
}

/** One fixture's checked samples and paired counts. */
export interface CheckedFixture {
  fixtureId: string;
  status: 'new' | 'lost' | 'ok';
  definitionDigest: string;
  samples: FixtureRunSample[];
  passed: number;
  total: number;
  b: number;
  c: number;
}

/** What one check wrote and concluded. */
export interface CheckFixturesResult {
  botId: string;
  repeats: number;
  verdict: 'lost-pass' | 'no-lost-pass' | 'baseline-recorded' | 'no-fixtures';
  b: number;
  c: number;
  interval: { lower: number; upper: number };
  currentDefinitionDigest: string;
  fixtures: CheckedFixture[];
  resultsPath: string | null;
  baselinePath: string | null;
  baselineUpdated: boolean;
}

/** The stored baseline of one bot's fixtures. */
export interface FixtureBaseline {
  schemaVersion: 1;
  botId: string;
  recordedAt: string;
  definitionDigest: string;
  repeats: number;
  fixtures: Record<string, boolean[]>;
}

// ───────────────────────────────────────────────────────────────────
// 2. PATHS
// ───────────────────────────────────────────────────────────────────

/** The identity's fixtures folder. Nothing creates it here. */
export function fixturesFolder(stateRoot: string, identity: string): string {
  return join(identityStatePaths(stateRoot, identity).base, 'fixtures');
}

/** One bot's fixture folder. */
export function botFixtureFolder(stateRoot: string, identity: string, botId: string): string {
  return join(fixturesFolder(stateRoot, identity), botId);
}

/** One candidate's folder, keyed by the source run it came from. */
export function candidateFolder(stateRoot: string, identity: string, botId: string, runId: string): string {
  return join(botFixtureFolder(stateRoot, identity, botId), 'candidates', runId);
}

/** One candidate file. */
export function candidateFile(stateRoot: string, identity: string, botId: string, runId: string): string {
  return join(candidateFolder(stateRoot, identity, botId, runId), 'candidate.json');
}

/** One bot's results folder. */
export function resultsFolder(stateRoot: string, identity: string, botId: string): string {
  return join(botFixtureFolder(stateRoot, identity, botId), 'results');
}

/** One check's results file, named by its stamp. */
export function resultFile(stateRoot: string, identity: string, botId: string, stamp: string): string {
  return join(resultsFolder(stateRoot, identity, botId), `${stamp}.json`);
}

/** One bot's baseline file. */
export function baselineFile(stateRoot: string, identity: string, botId: string): string {
  return join(botFixtureFolder(stateRoot, identity, botId), 'baseline.json');
}

function errorDetail(error: unknown): string {
  const code = (error as NodeJS.ErrnoException | null)?.code;
  if (typeof code === 'string') return code;
  return error instanceof Error ? error.message : String(error);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isInstant(value: unknown): value is string {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value));
}

// ───────────────────────────────────────────────────────────────────
// 3. READ & VALIDATE CANDIDATES
// ───────────────────────────────────────────────────────────────────

function parseCandidate(raw: unknown, botId: string, runId: string): Result<FixtureCandidate> {
  if (!isPlainObject(raw)) return { ok: false, reason: 'candidate-invalid', detail: 'expected an object' };
  if (raw.schemaVersion !== 1) return { ok: false, reason: 'candidate-invalid', detail: 'schemaVersion' };
  if (raw.botId !== botId) return { ok: false, reason: 'candidate-invalid', detail: 'botId' };
  if (raw.sourceRunId !== runId) return { ok: false, reason: 'candidate-invalid', detail: 'sourceRunId' };
  if (typeof raw.definitionDigest !== 'string' || raw.definitionDigest === '') {
    return { ok: false, reason: 'candidate-invalid', detail: 'definitionDigest' };
  }
  if (raw.prompt !== null && typeof raw.prompt !== 'string') {
    return { ok: false, reason: 'candidate-invalid', detail: 'prompt' };
  }
  const expect = raw.expect ?? null;
  if (expect !== null && !isAcceptanceExpectation(expect)) return { ok: false, reason: 'candidate-invalid', detail: 'expect' };
  if (!(CANDIDATE_STATES as readonly unknown[]).includes(raw.state)) {
    return { ok: false, reason: 'candidate-invalid', detail: 'state' };
  }
  if (!isInstant(raw.createdAt)) return { ok: false, reason: 'candidate-invalid', detail: 'createdAt' };
  if (raw.reviewedBy !== null && typeof raw.reviewedBy !== 'string') {
    return { ok: false, reason: 'candidate-invalid', detail: 'reviewedBy' };
  }
  if (raw.reviewedAt !== null && !isInstant(raw.reviewedAt)) {
    return { ok: false, reason: 'candidate-invalid', detail: 'reviewedAt' };
  }
  return {
    ok: true,
    value: {
      schemaVersion: 1,
      botId,
      sourceRunId: runId,
      definitionDigest: raw.definitionDigest,
      prompt: raw.prompt as string | null,
      expect,
      state: raw.state as CandidateState,
      createdAt: raw.createdAt,
      reviewedBy: raw.reviewedBy as string | null,
      reviewedAt: raw.reviewedAt as string | null,
    },
  };
}

/** One candidate with the SHA-256 of the bytes it was read from, so a digest never names other bytes than the text beside it. */
function readCandidateFile(
  stateRoot: string,
  identity: string,
  botId: string,
  runId: string,
): Result<{ candidate: FixtureCandidate; digest: string }> {
  if (!isSafeSegment(botId)) return { ok: false, reason: 'bot-id-invalid', detail: botId };
  if (!isSafeSegment(runId)) return { ok: false, reason: 'run-id-invalid', detail: runId };
  const path = candidateFile(stateRoot, identity, botId, runId);
  let bytes: Buffer;
  try {
    bytes = readFileSync(path);
  } catch (error: unknown) {
    const code = (error as NodeJS.ErrnoException | null)?.code;
    if (code === 'ENOENT') return { ok: false, reason: 'candidate-missing' };
    return { ok: false, reason: 'candidate-unreadable', detail: code ?? 'unknown error' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(bytes.toString('utf8'));
  } catch {
    return { ok: false, reason: 'candidate-invalid', detail: 'not valid JSON' };
  }
  const candidate = parseCandidate(parsed, botId, runId);
  if (!candidate.ok) return candidate;
  return { ok: true, value: { candidate: candidate.value, digest: createHash('sha256').update(bytes).digest('hex') } };
}

/**
 * Read one candidate back and check every field.
 *
 * @returns The candidate, or `candidate-missing`, `candidate-unreadable` or `candidate-invalid`.
 */
export function readCandidate(stateRoot: string, identity: string, botId: string, runId: string): Result<FixtureCandidate> {
  const read = readCandidateFile(stateRoot, identity, botId, runId);
  return read.ok ? { ok: true, value: read.value.candidate } : read;
}

/**
 * List every candidate of one bot. A damaged candidate file is reported rather
 * than skipped, so a caller never silently overwrites or ignores it.
 *
 * @returns The candidates sorted by source run id, or the first refusal.
 */
export function listCandidates(stateRoot: string, identity: string, botId: string): Result<FixtureCandidate[]> {
  if (!isSafeSegment(botId)) return { ok: false, reason: 'bot-id-invalid', detail: botId };
  const folder = join(botFixtureFolder(stateRoot, identity, botId), 'candidates');
  let entries: Array<{ name: string; isDirectory(): boolean }>;
  try {
    entries = readdirSync(folder, { withFileTypes: true });
  } catch (error: unknown) {
    const code = (error as NodeJS.ErrnoException | null)?.code;
    if (code === 'ENOENT') return { ok: true, value: [] };
    return { ok: false, reason: 'candidate-unreadable', detail: code ?? 'unknown error' };
  }
  const candidates: FixtureCandidate[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || !isSafeSegment(entry.name)) continue;
    const path = candidateFile(stateRoot, identity, botId, entry.name);
    if (!existsSync(path)) {
      return { ok: false, reason: 'candidate-invalid', detail: `${entry.name}: missing candidate.json` };
    }
    const read = readCandidate(stateRoot, identity, botId, entry.name);
    if (!read.ok) return { ok: false, reason: 'candidate-invalid', detail: `${entry.name}: ${read.reason}` };
    candidates.push(read.value);
  }
  candidates.sort((left, right) => left.sourceRunId.localeCompare(right.sourceRunId));
  return { ok: true, value: candidates };
}

/** Find a candidate by source run id across every bot folder, with the digest of its file, for the answer seam and the review card. */
export function findCandidateByRunId(
  stateRoot: string,
  identity: string,
  runId: string,
): Result<{ botId: string; candidate: FixtureCandidate; digest: string; path: string } | null> {
  if (!isSafeSegment(runId)) return { ok: false, reason: 'run-id-invalid', detail: runId };
  let entries: Array<{ name: string; isDirectory(): boolean }>;
  try {
    entries = readdirSync(fixturesFolder(stateRoot, identity), { withFileTypes: true });
  } catch (error: unknown) {
    const code = (error as NodeJS.ErrnoException | null)?.code;
    if (code === 'ENOENT') return { ok: true, value: null };
    return { ok: false, reason: 'candidate-unreadable', detail: code ?? 'unknown error' };
  }
  for (const entry of entries) {
    if (!entry.isDirectory() || !isSafeSegment(entry.name)) continue;
    const path = candidateFile(stateRoot, identity, entry.name, runId);
    if (!existsSync(path)) continue;
    const read = readCandidateFile(stateRoot, identity, entry.name, runId);
    if (!read.ok) return { ok: false, reason: 'candidate-invalid', detail: `${entry.name}/${runId}` };
    return { ok: true, value: { botId: entry.name, ...read.value, path } };
  }
  return { ok: true, value: null };
}

// ───────────────────────────────────────────────────────────────────
// 4. REVIEW ITEM & WRITE
// ───────────────────────────────────────────────────────────────────

/**
 * The one item that reviews a fixture candidate. The item carries the reserved
 * bot id, so it names a review queue and never holds a real bot, and its kind
 * keeps the hold off as well.
 *
 * @returns The item, or the refusal `classifyAction` gives for the question.
 */
export function candidateReviewItem(input: {
  identity: string;
  runId: string;
  candidatePath: string;
  runFolder: string;
  now: Date;
  expiryDays: number;
}): Result<NeedsYouItem> {
  const question = `Propose fixture from run ${input.runId}?`;
  const classified = classifyAction(question);
  if (!classified.ok) return classified;
  return {
    ok: true,
    value: {
      id: input.runId,
      runId: input.runId,
      botId: FIXTURE_CANDIDATES_BOT_ID,
      identity: input.identity,
      question,
      options: ['confirm', 'reject'],
      createdAt: input.now.toISOString(),
      expiresAt: needsYouExpiry(input.now, input.expiryDays),
      evidence: [input.candidatePath, input.runFolder],
      prompt: question,
      specFolder: null,
      answer: null,
      resumeRequestId: null,
      kind: 'fixture-candidate',
      proposalType: null,
      proposalFact: null,
      proposalBotId: null,
      grants: {
        kind: classified.value,
        action: clipAction(question),
        rung: decideApproval({ kind: classified.value }).rung,
        scope: null,
        grantedBy: null,
        grantedAt: null,
      },
    },
  };
}

/**
 * Turn one finished run into a fixture candidate and the review item that asks
 * about it. Every check runs before the first write, so a refusal leaves the
 * state root byte for byte unchanged. The prompt is the bot's acceptance stub
 * prompt, the request text an on-request acceptance run would carry, and it
 * keeps what that stub expects.
 *
 * @returns Where the candidate landed, or the first refusal.
 */
export function writeCandidate(input: WriteCandidateInput): Result<WriteCandidateResult> {
  if (!isSafeSegment(input.runId)) return { ok: false, reason: 'run-id-invalid', detail: input.runId };

  const read = readRunRecord(input.stateRoot, input.identity, input.runId);
  if (!read.ok) {
    if (read.reason === 'record-missing') return { ok: false, reason: 'run-record-missing', detail: input.runId };
    return read;
  }
  const record = read.value.record;

  if (record.exit.refusal !== undefined && record.exit.refusal !== null) {
    return { ok: false, reason: 'fixture-source-refused', detail: record.exit.refusal.cause };
  }
  if (record.exit.reason === 'refused') return { ok: false, reason: 'fixture-source-refused', detail: input.runId };
  if (record.exit.reason === AWAITING_DECISION || record.exit.needsYouItemId !== null) {
    return { ok: false, reason: 'fixture-source-parked', detail: input.runId };
  }

  const existing = readNeedsYouItem(input.stateRoot, input.identity, input.runId);
  if (existing.ok) {
    const kind = itemKind(existing.value);
    return { ok: false, reason: 'review-already-exists', detail: `${input.runId} (${kind})` };
  }
  // A damaged item file is never overwritten, so only a missing one goes on.
  if (existing.reason !== 'item-missing') return existing;

  const botId = record.identity.botId;
  if (!isSafeSegment(botId)) return { ok: false, reason: 'bot-id-invalid', detail: botId };

  const listed = listCandidates(input.stateRoot, input.identity, botId);
  if (!listed.ok) return listed;
  if (listed.value.some((candidate) => candidate.sourceRunId === input.runId)) {
    return { ok: false, reason: 'review-already-exists', detail: input.runId };
  }
  const active = listed.value.filter((candidate) => candidate.state === 'candidate' || candidate.state === 'promoted');
  if (active.length >= FIXTURE_LIMIT) return { ok: false, reason: 'fixture-limit', detail: botId };

  const stub = readAcceptance(join(input.checkoutRoot, botsFolder(input.checkoutRoot), botId));
  const prompt = stub.ok ? stub.value.prompt : null;
  const expect = stub.ok ? stub.value.expect : null;
  // The review shows both, so the expected lines are held to what the prompt is.
  const shown = [...(prompt === null ? [] : [prompt]), ...(expect?.answerContains ?? [])];
  if (shown.length > 0) {
    for (const text of shown) {
      const hidden = findHiddenCharacter(text);
      if (hidden !== null) return { ok: false, reason: 'fixture-hidden-character', detail: `${hidden.codePoint} at line ${hidden.line}` };
    }
    const allKnown = collectAllKnownSecrets(input.env ?? process.env, input.checkoutRoot, input.stateRoot, input.identity);
    if (!allKnown.ok) return allKnown;
    for (const text of shown) {
      const match = findSecretLiteral(text, allKnown.value);
      if (match !== null) return { ok: false, reason: 'fixture-secret', detail: match.name };
    }
  }

  const now = input.now ?? new Date();
  const candidate: FixtureCandidate = {
    schemaVersion: 1,
    botId,
    sourceRunId: input.runId,
    definitionDigest: record.identity.definitionDigest,
    prompt,
    expect,
    state: 'candidate',
    createdAt: now.toISOString(),
    reviewedBy: null,
    reviewedAt: null,
  };
  const path = candidateFile(input.stateRoot, input.identity, botId, input.runId);
  const item = candidateReviewItem({
    identity: input.identity,
    runId: input.runId,
    candidatePath: path,
    runFolder: record.evidence.runFolder,
    now,
    expiryDays: input.expiryDays,
  });
  if (!item.ok) return item;

  try {
    writeStateFile(path, candidate);
  } catch (error: unknown) {
    return { ok: false, reason: 'fixture-unwritten', detail: errorDetail(error) };
  }
  const written = writeNeedsYouItem(input.stateRoot, item.value);
  if (!written.ok) return written;
  writeGenerationStamp(input.stateRoot, input.identity, now);

  return {
    ok: true,
    value: { itemId: input.runId, botId, sourceRunId: input.runId, candidatePath: path, state: 'candidate' },
  };
}

// ───────────────────────────────────────────────────────────────────
// 5. THE ANSWER SEAM
// ───────────────────────────────────────────────────────────────────

/**
 * The half of an answer that runs before anything is written. A damaged
 * candidate refuses the answer so the operator sees it; a missing one is no
 * candidate and settles nothing. With `shown`, the digest of the candidate file
 * the operator read, a file that is gone or holds other bytes refuses
 * `proposal-changed`.
 *
 * @returns `fits` to go on, `not-a-candidate` for any other item, or the refusal.
 */
export function checkCandidateAnswer(input: {
  stateRoot: string;
  identity: string;
  item: NeedsYouItem;
  shown?: string | null;
}): Result<'fits' | 'not-a-candidate'> {
  if (itemKind(input.item) !== 'fixture-candidate') return { ok: true, value: 'not-a-candidate' };
  const found = findCandidateByRunId(input.stateRoot, input.identity, input.item.runId);
  if (!found.ok) return found;
  if (typeof input.shown === 'string' && found.value?.digest !== input.shown) {
    return { ok: false, reason: 'proposal-changed', detail: input.item.runId };
  }
  if (found.value === null) return { ok: true, value: 'not-a-candidate' };
  return { ok: true, value: 'fits' };
}

/**
 * The half of an answer that runs after the answer is written. A confirm
 * promotes the candidate, a reject retires it, and both record who answered
 * and when. `shown` is compared again here, because the file can change between
 * the check and this write.
 *
 * @returns `recorded`, `not-a-candidate` for any other item, or the refusal.
 */
export function settleCandidateAnswer(input: {
  stateRoot: string;
  identity: string;
  item: NeedsYouItem;
  decision: 'confirm' | 'reject';
  shown?: string | null;
}): Result<'recorded' | 'not-a-candidate'> {
  if (itemKind(input.item) !== 'fixture-candidate') return { ok: true, value: 'not-a-candidate' };
  if (input.item.answer === null) return { ok: false, reason: 'item-unanswered', detail: input.item.id };
  const found = findCandidateByRunId(input.stateRoot, input.identity, input.item.runId);
  if (!found.ok) return found;
  if (found.value === null) return { ok: true, value: 'not-a-candidate' };
  // A settled candidate holds other bytes because the settle wrote them, so the same answer sent twice still passes.
  if (typeof input.shown === 'string' && found.value.candidate.state === 'candidate' && found.value.digest !== input.shown) {
    return { ok: false, reason: 'proposal-changed', detail: input.item.runId };
  }
  const answer = normalizeAnswer(input.item.answer);
  const updated: FixtureCandidate = {
    ...found.value.candidate,
    state: input.decision === 'confirm' ? 'promoted' : 'rejected',
    reviewedBy: answer.by ?? 'unknown',
    reviewedAt: answer.answeredAt,
  };
  try {
    writeStateFile(found.value.path, updated);
  } catch (error: unknown) {
    return { ok: false, reason: 'candidate-unwritten', detail: errorDetail(error) };
  }
  return { ok: true, value: 'recorded' };
}

// ───────────────────────────────────────────────────────────────────
// 6. THE PURE PAIRING RULE
// ───────────────────────────────────────────────────────────────────

/**
 * Pair baseline and current samples per fixture by sample index and count the
 * pairs that lost a pass and the pairs that regained one.
 *
 * A baseline pass with no current sample counts as a lost pass, because a
 * fixture that ran out of samples must not hide a regression. A fixture with
 * no baseline samples is new and adds nothing to either count. With no
 * baseline at all the verdict is `baseline-recorded`.
 */
export function pairSamples(baseline: SampleMap | null, current: SampleMap): PairingResult {
  const ids: string[] = [];
  const seen = new Set<string>();
  for (const id of Object.keys(current)) {
    seen.add(id);
    ids.push(id);
  }
  if (baseline !== null) {
    for (const id of Object.keys(baseline)) {
      if (seen.has(id)) continue;
      seen.add(id);
      ids.push(id);
    }
  }

  const fixtures: FixturePairing[] = [];
  let b = 0;
  let c = 0;
  for (const fixtureId of ids) {
    const baseSeries = baseline === null ? undefined : baseline[fixtureId];
    const currentSeries = current[fixtureId] ?? [];
    if (baseSeries === undefined) {
      fixtures.push({
        fixtureId,
        status: 'new',
        baselineSamples: 0,
        currentSamples: currentSeries.length,
        b: 0,
        c: 0,
        lost: false,
      });
      continue;
    }
    let fixtureB = 0;
    let fixtureC = 0;
    for (let index = 0; index < baseSeries.length; index += 1) {
      const passedBefore = baseSeries[index] === true;
      const hasCurrent = index < currentSeries.length;
      const passedNow = hasCurrent ? currentSeries[index] === true : false;
      if (passedBefore && !passedNow) fixtureC += 1;
      else if (!passedBefore && hasCurrent && passedNow) fixtureB += 1;
    }
    b += fixtureB;
    c += fixtureC;
    fixtures.push({
      fixtureId,
      status: 'compared',
      baselineSamples: baseSeries.length,
      currentSamples: currentSeries.length,
      b: fixtureB,
      c: fixtureC,
      lost: fixtureC > 0,
    });
  }

  const verdict: PairingResult['verdict'] =
    baseline === null ? 'baseline-recorded' : c > FIXTURE_REGRESSION_CAP ? 'lost-pass' : 'no-lost-pass';
  return {
    verdict,
    b,
    c,
    cap: FIXTURE_REGRESSION_CAP,
    interval: wilsonInterval(b, b + c, FIXTURE_Z),
    fixtures,
  };
}

// ───────────────────────────────────────────────────────────────────
// 7. BASELINE, CHECK & REPORT
// ───────────────────────────────────────────────────────────────────

function parseBaseline(raw: unknown, botId: string): Result<FixtureBaseline> {
  if (!isPlainObject(raw)) return { ok: false, reason: 'baseline-invalid', detail: 'expected an object' };
  if (raw.schemaVersion !== 1) return { ok: false, reason: 'baseline-invalid', detail: 'schemaVersion' };
  if (raw.botId !== botId) return { ok: false, reason: 'baseline-invalid', detail: 'botId' };
  if (!isInstant(raw.recordedAt)) return { ok: false, reason: 'baseline-invalid', detail: 'recordedAt' };
  if (typeof raw.definitionDigest !== 'string' || raw.definitionDigest === '') {
    return { ok: false, reason: 'baseline-invalid', detail: 'definitionDigest' };
  }
  if (typeof raw.repeats !== 'number' || !Number.isInteger(raw.repeats) || raw.repeats < 1) {
    return { ok: false, reason: 'baseline-invalid', detail: 'repeats' };
  }
  if (!isPlainObject(raw.fixtures)) return { ok: false, reason: 'baseline-invalid', detail: 'fixtures' };
  const fixtures: Record<string, boolean[]> = {};
  for (const [fixtureId, samples] of Object.entries(raw.fixtures)) {
    if (!isSafeSegment(fixtureId)) return { ok: false, reason: 'baseline-invalid', detail: 'fixture id' };
    if (!Array.isArray(samples) || samples.some((sample) => typeof sample !== 'boolean')) {
      return { ok: false, reason: 'baseline-invalid', detail: fixtureId };
    }
    fixtures[fixtureId] = [...(samples as boolean[])];
  }
  return {
    ok: true,
    value: {
      schemaVersion: 1,
      botId,
      recordedAt: raw.recordedAt,
      definitionDigest: raw.definitionDigest,
      repeats: raw.repeats,
      fixtures,
    },
  };
}

/**
 * Read one bot's baseline.
 *
 * @returns The baseline, null when none was recorded yet, or `baseline-invalid`.
 */
export function readBaseline(stateRoot: string, identity: string, botId: string): Result<FixtureBaseline | null> {
  if (!isSafeSegment(botId)) return { ok: false, reason: 'bot-id-invalid', detail: botId };
  const path = baselineFile(stateRoot, identity, botId);
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch (error: unknown) {
    const code = (error as NodeJS.ErrnoException | null)?.code;
    if (code === 'ENOENT') return { ok: true, value: null };
    return { ok: false, reason: 'baseline-invalid', detail: code ?? 'unknown error' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'baseline-invalid', detail: 'not valid JSON' };
  }
  return parseBaseline(parsed, botId);
}

/** A filename-safe stamp from one instant. */
function resultStamp(now: Date): string {
  return now.toISOString().replace(/[:.]/g, '-');
}

/**
 * Run every promoted fixture of one bot `repeats` times through the injected
 * runner, pair the samples with the last baseline, write the results under
 * the bot's fixture folder and move the baseline only on `no-lost-pass` or on
 * a first run. A fixture whose runner throws or is refused counts as a failed
 * sample, so one broken fixture cannot hide a lost pass.
 */
export async function checkFixtures(input: CheckFixturesInput): Promise<Result<CheckFixturesResult>> {
  if (!isSafeSegment(input.botId)) return { ok: false, reason: 'bot-id-invalid', detail: input.botId };
  if (!Number.isInteger(input.repeats) || input.repeats < 1 || input.repeats > FIXTURE_REPEATS_MAX) {
    return { ok: false, reason: 'repeats-invalid', detail: String(input.repeats) };
  }
  const botPath = join(input.checkoutRoot, botsFolder(input.checkoutRoot), input.botId, 'BOT.md');
  let botBytes: Buffer;
  try {
    botBytes = readFileSync(botPath);
  } catch (error: unknown) {
    const code = (error as NodeJS.ErrnoException | null)?.code;
    if (code === 'ENOENT' || code === 'ENOTDIR') return { ok: false, reason: 'bot-missing', detail: input.botId };
    return { ok: false, reason: 'bot-missing', detail: `${input.botId} (${code ?? 'unreadable'})` };
  }
  const currentDefinitionDigest = digestOf(botBytes);
  const now = input.now ?? new Date();

  const listed = listCandidates(input.stateRoot, input.identity, input.botId);
  if (!listed.ok) return listed;
  const promoted = listed.value
    .filter((candidate) => candidate.state === 'promoted')
    .sort((left, right) => left.sourceRunId.localeCompare(right.sourceRunId));
  if (promoted.length === 0) {
    return {
      ok: true,
      value: {
        botId: input.botId,
        repeats: input.repeats,
        verdict: 'no-fixtures',
        b: 0,
        c: 0,
        interval: wilsonInterval(0, 0, FIXTURE_Z),
        currentDefinitionDigest,
        fixtures: [],
        resultsPath: null,
        baselinePath: null,
        baselineUpdated: false,
      },
    };
  }

  const baselineRead = readBaseline(input.stateRoot, input.identity, input.botId);
  if (!baselineRead.ok) return baselineRead;
  const baseline = baselineRead.value;

  const currentMap: Record<string, boolean[]> = {};
  const checkedFixtures: Array<Omit<CheckedFixture, 'status' | 'b' | 'c'>> = [];
  for (const fixture of promoted) {
    const samples: FixtureRunSample[] = [];
    for (let sampleIndex = 0; sampleIndex < input.repeats; sampleIndex += 1) {
      let sample: FixtureRunSample;
      try {
        sample = await input.runFixture(fixture, sampleIndex);
      } catch {
        sample = { passed: false, runId: null };
      }
      samples.push({ passed: sample.passed === true, runId: typeof sample.runId === 'string' ? sample.runId : null });
    }
    currentMap[fixture.sourceRunId] = samples.map((sample) => sample.passed);
    checkedFixtures.push({
      fixtureId: fixture.sourceRunId,
      definitionDigest: fixture.definitionDigest,
      samples,
      passed: samples.filter((sample) => sample.passed).length,
      total: samples.length,
    });
  }

  const promotedIds = new Set(promoted.map((fixture) => fixture.sourceRunId));
  const baselineForPairing: SampleMap | null =
    baseline === null
      ? null
      : Object.fromEntries(
          Object.entries(baseline.fixtures).filter(([fixtureId]) => promotedIds.has(fixtureId)),
        );
  const pairing = pairSamples(baselineForPairing, currentMap);
  const pairByFixture = new Map(pairing.fixtures.map((row) => [row.fixtureId, row]));
  const fixtures: CheckedFixture[] = checkedFixtures.map((fixture) => {
    const row = pairByFixture.get(fixture.fixtureId);
    const status: CheckedFixture['status'] =
      row === undefined || row.status === 'new' ? 'new' : row.c > 0 ? 'lost' : 'ok';
    return {
      ...fixture,
      status,
      b: row?.b ?? 0,
      c: row?.c ?? 0,
    };
  });

  const stamp = resultStamp(now);
  const resultsPath = resultFile(input.stateRoot, input.identity, input.botId, stamp);
  const baselinePath = baselineFile(input.stateRoot, input.identity, input.botId);
  const resultsDocument = {
    schemaVersion: 1,
    botId: input.botId,
    recordedAt: now.toISOString(),
    repeats: input.repeats,
    currentDefinitionDigest,
    verdict: pairing.verdict,
    b: pairing.b,
    c: pairing.c,
    interval: pairing.interval,
    fixtures: fixtures.map((fixture) => ({
      fixtureId: fixture.fixtureId,
      definitionDigest: fixture.definitionDigest,
      passed: fixture.passed,
      total: fixture.total,
      b: fixture.b,
      c: fixture.c,
      samples: fixture.samples.map((sample, sampleIndex) => ({
        sampleIndex,
        passed: sample.passed,
        runId: sample.runId,
      })),
    })),
  };
  try {
    writeStateFile(resultsPath, resultsDocument);
  } catch (error: unknown) {
    return { ok: false, reason: 'fixture-unwritten', detail: errorDetail(error) };
  }

  const baselineUpdated = pairing.verdict === 'no-lost-pass' || pairing.verdict === 'baseline-recorded';
  if (baselineUpdated) {
    const nextBaseline: FixtureBaseline = {
      schemaVersion: 1,
      botId: input.botId,
      recordedAt: now.toISOString(),
      definitionDigest: currentDefinitionDigest,
      repeats: input.repeats,
      fixtures: currentMap,
    };
    try {
      writeStateFile(baselinePath, nextBaseline);
    } catch (error: unknown) {
      return { ok: false, reason: 'fixture-unwritten', detail: errorDetail(error) };
    }
  }

  return {
    ok: true,
    value: {
      botId: input.botId,
      repeats: input.repeats,
      verdict: pairing.verdict,
      b: pairing.b,
      c: pairing.c,
      interval: pairing.interval,
      currentDefinitionDigest,
      fixtures,
      resultsPath,
      baselinePath,
      baselineUpdated,
    },
  };
}

/**
 * Render one check's plain report. The report names both digests per fixture
 * and the current definition, says the check is stub-only, and never carries
 * a fixture prompt or a secret value.
 */
export function formatFixtureReport(result: CheckFixturesResult): string[] {
  if (result.verdict === 'no-fixtures') return ['bots: no fixtures'];
  const lines = [
    `bots: fixture check ${result.botId}; stub-only; repeats ${result.repeats}`,
    'stub-only: a stub pass shows the plumbing works, not prompt behaviour',
    `definition current ${result.currentDefinitionDigest}`,
  ];
  for (const fixture of result.fixtures) {
    lines.push(
      `fixture ${fixture.fixtureId} ${fixture.status} source ${fixture.definitionDigest} current ${result.currentDefinitionDigest} passed ${fixture.passed}/${fixture.total}`,
    );
  }
  lines.push(`verdict ${result.verdict} b ${result.b} c ${result.c}`);
  lines.push(`interval ${result.interval.lower}..${result.interval.upper}`);
  return lines;
}
