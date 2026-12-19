// ───────────────────────────────────────────────────────────────────
// MODULE: Fan-out admits a lane's own records only with a gateway event behind them
// ───────────────────────────────────────────────────────────────────
// The runner judges a lane's state-log rows through the ledger events the append gateway
// wrote for them: a row must name the lane's own session, every iteration row needs an
// iteration event from that session, and the event must pass its mode's field rules. The
// merge, for its part, no longer trusts a lineage the runner never reported on, and drops a
// delta finding that carries no id of its own instead of inventing one.

import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  createDeepResearchEventRegistry,
  createDeepResearchLedgerPayload,
  findMistypedDeepResearchField,
} from '../../lib/deep-research-ledger-schema/deep-research-ledger-schema';

const here = fileURLToPath(new URL('.', import.meta.url));
const scriptsDir = resolve(here, '..', '..', 'scripts');
const requireCjs = createRequire(import.meta.url);
const { admitLineageRecords, readLineageLedgerEvents } = requireCjs(join(scriptsDir, 'fanout-run.cjs'));
const { loadDeltaFindings, mergeResearchRegistries, readLineageTrust } = requireCjs(join(scriptsDir, 'fanout-merge.cjs'));

const SESSION = 'fanout-alpha-1797000000000-abc123';
const ZERO = '0'.repeat(64);
const REPLAY = { final_digest: ZERO, fingerprint_version: 1, replay_input_digests: {} };
const SCHEMA = { registry: createDeepResearchEventRegistry(), findMistypedField: findMistypedDeepResearchField };

const tempDirs: string[] = [];
afterEach(() => {
  vi.restoreAllMocks();
  while (tempDirs.length > 0) rmSync(tempDirs.pop() as string, { recursive: true, force: true });
});

function makeLineageDir(): string {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'fanout-admission-')));
  tempDirs.push(dir);
  mkdirSync(join(dir, 'deep-research-ledger', 'frames'), { recursive: true });
  return dir;
}

function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  const record = value as Record<string, unknown>;
  const members = Object.keys(record)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`);
  return `{${members.join(',')}}`;
}

const previousRecordHashByLineage = new Map<string, string>();

// One iteration-completed frame, its payload built and digested by the mode's own schema,
// with a record hash chained to the previous frame written for the same lineage.
function writeIterationFrame(lineageDir: string, sequence: number, iteration: number, options: {
  runId?: string;
  data?: Record<string, unknown>;
  recordHash?: string;
} = {}): void {
  const runId = options.runId ?? SESSION;
  const data = {
    status: 'complete',
    rawNewInfoRatio: 0.5,
    trustedEvidenceYield: 0,
    outputDigest: ZERO,
    ruledOutApproachRefs: [],
    nextFocusCausationId: `next-focus-${iteration}`,
    ...options.data,
  };
  const payload = createDeepResearchLedgerPayload(
    'deep_research.iteration_completed',
    { runId, lineageId: runId, iteration },
    ZERO,
    REPLAY,
    data as never,
  );
  const event = { event_type: 'deep-research.ledger.iteration-completed', event_version: 1, payload };
  const canonicalEventBytes = Buffer.from(JSON.stringify(event), 'utf8').toString('base64');
  const hashInput = {
    frame_version: 1,
    ledger_id: 'deep-research-ledger',
    sequence,
    prev_record_hash: previousRecordHashByLineage.get(lineageDir) ?? ZERO,
    canonical_event_hash: createHash('sha256').update(canonicalJson(event), 'utf8').digest('hex'),
    authorization_ref: {},
    receipt: {},
    canonical_event_bytes: canonicalEventBytes,
  };
  const recordHash = options.recordHash
    ?? createHash('sha256').update(canonicalJson(hashInput), 'utf8').digest('hex');
  previousRecordHashByLineage.set(lineageDir, recordHash);
  const frame = { ...hashInput, record_hash: recordHash };
  writeFileSync(
    join(lineageDir, 'deep-research-ledger', 'frames', `${String(sequence).padStart(16, '0')}.frame`),
    JSON.stringify(frame),
  );
}

function admit(lineageDir: string, records: unknown[]) {
  return admitLineageRecords(records, {
    loopType: 'research',
    sessionId: SESSION,
    frames: readLineageLedgerEvents('research', lineageDir),
    schema: SCHEMA,
  });
}

const iterationRow = (iteration: number, extra: Record<string, unknown> = {}) => ({
  type: 'iteration', iteration, run: iteration, status: 'complete', ...extra,
});

describe('fan-out record admission at the runner', () => {
  it('admits iteration rows each backed by a valid event from the lane session', () => {
    const lineageDir = makeLineageDir();
    writeIterationFrame(lineageDir, 1, 1);
    writeIterationFrame(lineageDir, 2, 2);

    // `run` is the iteration counter, not a session, so an integer there is never an identity claim.
    expect(admit(lineageDir, [
      { type: 'config', sessionId: SESSION },
      iterationRow(1, { sessionId: SESSION }),
      iterationRow(2),
      { type: 'event', event: 'synthesis_complete' },
    ])).toBeNull();
  });

  it('rejects an iteration whose event breaks its field rules and names the field', () => {
    const lineageDir = makeLineageDir();
    writeIterationFrame(lineageDir, 1, 1, { data: { rawNewInfoRatio: 'high' } });

    const failure = admit(lineageDir, [iterationRow(1)]);
    expect(failure).toMatchObject({
      event: 'deep-research.ledger.iteration-completed',
      field: 'data.rawNewInfoRatio',
    });
    expect(failure.detail).toContain('fails its field rules at data.rawNewInfoRatio');
  });

  it('rejects a row that names another session, naming the identity field', () => {
    const lineageDir = makeLineageDir();
    writeIterationFrame(lineageDir, 1, 1);

    const failure = admit(lineageDir, [iterationRow(1, { runId: 'fanout-beta-1797000000000-zzz999' })]);
    expect(failure).toMatchObject({ event: 'iteration', field: 'runId' });
    expect(failure.detail).toContain(`not this lane's session ${SESSION}`);
  });

  it('rejects an iteration row with no event behind it, and one backed only by another run', () => {
    const noFrame = makeLineageDir();
    writeIterationFrame(noFrame, 1, 1);
    expect(admit(noFrame, [iterationRow(1), iterationRow(2)])).toMatchObject({
      event: 'deep-research.ledger.iteration-completed',
      field: 'iteration',
    });

    // A genuine event from another run is not this lane's: it backs nothing here.
    const foreignFrame = makeLineageDir();
    writeIterationFrame(foreignFrame, 1, 1, { runId: 'fanout-beta-1797000000000-zzz999' });
    const failure = admit(foreignFrame, [iterationRow(1)]);
    expect(failure).toMatchObject({ field: 'iteration' });
    expect(failure.detail).toContain('was not written through the append gateway');
  });

  it('ignores a frame with a tampered record hash and every frame after it', () => {
    const lineageDir = makeLineageDir();
    writeIterationFrame(lineageDir, 1, 1);
    writeIterationFrame(lineageDir, 2, 2, { recordHash: 'f'.repeat(64) });
    writeIterationFrame(lineageDir, 3, 3);

    const frames = readLineageLedgerEvents('research', lineageDir);
    expect(frames.map((frame: { event: unknown }) => frame.event === null)).toEqual([false, true, true]);
  });

  it('ignores a frame whose sequence skips the next number', () => {
    const lineageDir = makeLineageDir();
    writeIterationFrame(lineageDir, 1, 1);
    writeIterationFrame(lineageDir, 3, 2);

    const frames = readLineageLedgerEvents('research', lineageDir);
    expect(frames.map((frame: { event: unknown }) => frame.event === null)).toEqual([false, true]);
  });
});

describe('fan-out record admission at the merge', () => {
  it('reads a lineage absent from the runner summary as unreported and does not trust it', () => {
    const lineageDir = makeLineageDir();
    const trust = readLineageTrust({ lineages: [] }, 'ghost', lineageDir);
    expect(trust.runnerStatus).toBe('unreported');

    const merged = mergeResearchRegistries([{
      label: 'ghost',
      stateRecords: [],
      registry: { keyFindings: [{ id: 'A', text: 'finding A', addedAtIteration: 1 }], resolvedQuestions: [], openQuestions: [] },
      trust,
    }]);
    expect(merged.keyFindings[0]._untrusted).toEqual([{ lineage: 'ghost', reason: 'runner_unreported' }]);
  });

  it('rejects a delta finding with no id instead of giving it a made-up one', () => {
    const lineageDir = makeLineageDir();
    mkdirSync(join(lineageDir, 'deltas'));
    writeFileSync(join(lineageDir, 'deltas', 'iter-1.jsonl'), [
      JSON.stringify({ type: 'finding', id: 'F-1', title: 'kept' }),
      JSON.stringify({ type: 'finding', title: 'no id' }),
      '{not json',
    ].join('\n'));
    const stderr = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);

    const byRun = loadDeltaFindings(lineageDir, lineageDir, 'alpha');
    expect(byRun.get(1).filter(Boolean).map((finding: { id: string }) => finding.id)).toEqual(['F-1']);
    const warnings = stderr.mock.calls.map(([text]) => JSON.parse(String(text)));
    expect(warnings.map((warning) => [warning.type, warning.row, warning.reason])).toEqual([
      ['delta_finding_rejected', 2, 'the finding row carries no string id'],
      ['delta_finding_rejected', 3, 'the row is not valid JSON'],
    ]);
  });
});
