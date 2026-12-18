// ───────────────────────────────────────────────────────────────────
// MODULE: Executor Audit Provider Reset Tests
// ───────────────────────────────────────────────────────────────────
//
// A provider outage can state when the limit resets. The audited runner
// records that time as an optional resetAt beside the matched marker, and
// the ledger schema must accept and project the field for old and new rows.

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import {
  createDeepResearchEventRegistry,
  decideDeepResearchCompatibility,
  prepareDeepResearchEvent,
  upcastLegacyDeepResearchRecord,
} from '../../lib/deep-research-ledger-schema/index.js';
import * as executorAudit from '../../lib/deep-loop/executor-audit.js';
import {
  CLI_DISPATCH_STACK_ENV,
  emitDispatchFailure,
  runAuditedExecutorCommand,
  runAuditedExecutorCommandAsync,
} from '../../lib/deep-loop/executor-audit.js';
import { createDeepResearchProjectionContract } from '../../lib/legacy-projections/index.js';

import type {
  DeepResearchEventInput,
  DeepResearchReplayMetadata,
} from '../../lib/deep-research-ledger-schema/index.js';
import type { ExecutorConfig } from '../../lib/deep-loop/executor-config.js';

const dirs: string[] = [];

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function temp(): string {
  const dir = mkdtempSync(join(tmpdir(), 'executor-audit-provider-reset-'));
  dirs.push(dir);
  return dir;
}

function codexExecutor(): ExecutorConfig {
  return {
    kind: 'cli-codex',
    model: 'gpt-5.5',
    reasoningEffort: 'high',
    serviceTier: null,
    sandboxMode: null,
    timeoutSeconds: 20,
  } as ExecutorConfig;
}

const extractProviderResetAt = (executorAudit as unknown as {
  extractProviderResetAt?: (stdout: string, stderr: string, nowMs: number) => number | null;
}).extractProviderResetAt;

function extract(stdout: string, stderr: string, nowMs: number): number | null {
  if (extractProviderResetAt === undefined) throw new Error('extractProviderResetAt is not exported');
  return extractProviderResetAt(stdout, stderr, nowMs);
}

function localTime(year: number, month: number, day: number, hour: number, minute = 0): number {
  return new Date(year, month, day, hour, minute, 0, 0).getTime();
}

function readRows(path: string): Array<Record<string, unknown>> {
  return readFileSync(path, 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => JSON.parse(line) as Record<string, unknown>);
}

function runnerInput(dir: string, script: string) {
  writeFileSync(join(dir, 'state.jsonl'), '', 'utf8');
  return {
    command: process.execPath,
    args: ['-e', script],
    cwd: dir,
    timeoutSeconds: 20,
    stateLogPath: join(dir, 'state.jsonl'),
    executor: codexExecutor(),
    iteration: 1,
    guardContext: {
      env: { PATH: process.env.PATH, [CLI_DISPATCH_STACK_ENV]: '' },
      ancestryCmdlines: [],
      statePaths: [],
    },
    echoStdout: false,
    onStdout: () => {},
    onStderr: () => {},
  };
}

const REPLAY: DeepResearchReplayMetadata = {
  fingerprint_version: 1,
  final_digest: 'b'.repeat(64),
  replay_input_digests: { configuration: 'c'.repeat(64) },
};

describe('extractProviderResetAt', () => {
  it('extractProviderResetAt prefers structured fields and parses strict prose anchored to the parse day', () => {
    const now = localTime(2026, 11, 17, 9);
    const structuredMs = now + 2 * 60 * 60_000;
    const resultLine = JSON.stringify({
      type: 'result',
      is_error: true,
      result: 'Claude AI usage limit reached, try again at 11:26 AM',
      resetsAt: structuredMs,
    });
    expect(extract(resultLine, '', now)).toBe(structuredMs);

    const seconds = Math.floor((now + 3 * 60 * 60_000) / 1000);
    const errorEvent = JSON.stringify({ type: 'error', resets_at: seconds });
    expect(extract(errorEvent, '', now)).toBe(seconds * 1000);

    expect(extract('', 'Error: usage limit reached, try again at 11:26 AM', now)).toBe(localTime(2026, 11, 17, 11, 26));
    expect(extract('', 'error: usage limit reached TRY AGAIN AT 11:26am', now)).toBe(localTime(2026, 11, 17, 11, 26));
    expect(extract('', 'Claude AI usage limit reached, resets at 5pm', now)).toBe(localTime(2026, 11, 17, 17));
    expect(extract('', 'usage limit reached; RESETS AT 5 PM', now)).toBe(localTime(2026, 11, 17, 17));

    // A prose time already past on the parse day stays past instead of rolling to tomorrow.
    expect(extract('', 'usage limit reached, try again at 8:00 AM', now)).toBeNull();
    expect(extract('', 'usage limit reached', now)).toBeNull();
    expect(extract('', 'usage limit reached, try again at 13:00 PM', now)).toBeNull();
  });

  it('skips a prose reset time already past and takes a later future one', () => {
    const now = localTime(2026, 11, 17, 9);
    expect(extract('', 'usage limit reached, try again at 8:00 AM, resets at 5pm', now)).toBe(localTime(2026, 11, 17, 17));
    expect(extract('', 'resets at 5pm\nusage limit reached, try again at 8:00 AM', now)).toBe(localTime(2026, 11, 17, 17));
    expect(extract('', 'try again at 8:00 AM, then try again at 8:30 AM', now)).toBeNull();
  });

  it('ignores reset text in a tool result and ordinary report prose', () => {
    const now = localTime(2026, 11, 17, 9);
    const toolResult = JSON.stringify({
      type: 'user',
      message: {
        content: [{ type: 'tool_result', content: 'docs say: usage limit reached, resets at 5pm' }],
      },
    });
    expect(extract(toolResult, '', now)).toBeNull();

    const report = Array.from(
      { length: 30 },
      (_, index) => `Finding ${index + 1}: the dashboard says resets at 5pm and try again at 11:26 AM`,
    ).join('\n');
    expect(extract(report, '', now)).toBeNull();
  });
});

describe('dispatch_failure resetAt rows', () => {
  it('writeDispatchFailure records resetAt only with a matched outage marker', () => {
    const resetAt = Date.now() + 60 * 60_000;
    const validDir = temp();
    const validLog = join(validDir, 'state.jsonl');
    writeFileSync(validLog, '', 'utf8');
    emitDispatchFailure(validLog, codexExecutor(), 'crash', 1, 'executor exited with status 1', 'rate limit', 'session-1', resetAt);
    expect(readRows(validLog)).toHaveLength(1);
    expect(readRows(validLog)[0]).toMatchObject({
      event: 'dispatch_failure',
      reason: 'crash',
      iteration: 1,
      detail: 'executor exited with status 1',
      executorUnavailable: true,
      matchedMarker: 'rate limit',
      resetAt,
    });

    // The duplicate check compares the reset time as well as the marker pair.
    emitDispatchFailure(validLog, codexExecutor(), 'crash', 1, 'executor exited with status 1', 'rate limit', 'session-1', resetAt);
    expect(readRows(validLog)).toHaveLength(1);
    emitDispatchFailure(validLog, codexExecutor(), 'crash', 1, 'executor exited with status 1', 'rate limit', 'session-1', resetAt + 1000);
    expect(readRows(validLog)).toHaveLength(2);

    const noMarkerDir = temp();
    const noMarkerLog = join(noMarkerDir, 'state.jsonl');
    writeFileSync(noMarkerLog, '', 'utf8');
    emitDispatchFailure(noMarkerLog, codexExecutor(), 'crash', 1, 'executor exited with status 1', null, 'session-1', resetAt);
    expect(Object.hasOwn(readRows(noMarkerLog)[0] as object, 'resetAt')).toBe(false);

    for (const invalid of [Number.NaN, Number.POSITIVE_INFINITY, 1.5, -1, 0]) {
      const dir = temp();
      const stateLogPath = join(dir, 'state.jsonl');
      writeFileSync(stateLogPath, '', 'utf8');
      emitDispatchFailure(stateLogPath, codexExecutor(), 'crash', 1, 'executor exited with status 1', 'rate limit', 'session-1', invalid);
      expect(Object.hasOwn(readRows(stateLogPath)[0] as object, 'resetAt')).toBe(false);
    }
  });

  it('writes resetAt as a number beside the unchanged marker', () => {
    const resetAt = Date.now() + 60 * 60_000;
    const dir = temp();
    const stateLogPath = join(dir, 'state.jsonl');
    writeFileSync(stateLogPath, '', 'utf8');
    emitDispatchFailure(stateLogPath, codexExecutor(), 'crash', 1, 'executor exited with status 1', 'rate limit', 'session-1', resetAt);
    const row = readRows(stateLogPath)[0] as Record<string, unknown>;
    expect(Object.keys(row).sort()).toEqual([
      'detail',
      'event',
      'executor',
      'executorUnavailable',
      'iteration',
      'matchedMarker',
      'reason',
      'resetAt',
      'timestamp',
      'type',
    ].sort());
    expect(typeof row.resetAt).toBe('number');
    expect(row.resetAt).toBe(resetAt);
    expect(row.detail).toBe('executor exited with status 1');
    expect(row.matchedMarker).toBe('rate limit');
  });

  it('writeDispatchFailure records resetAt only with a matched outage marker and both runners agree', async () => {
    const resetAt = Date.now() + 2 * 60 * 60_000;
    const payload = JSON.stringify({
      type: 'result',
      is_error: true,
      result: 'Claude AI usage limit reached',
      resetsAt: resetAt,
    });
    const script = `process.stdout.write(${JSON.stringify(`${payload}\n`)}); process.exit(1)`;

    const syncDir = temp();
    runAuditedExecutorCommand(runnerInput(syncDir, script));
    const syncRow = readRows(join(syncDir, 'state.jsonl'))[0] as Record<string, unknown>;
    expect(syncRow).toMatchObject({
      event: 'dispatch_failure',
      reason: 'crash',
      iteration: 1,
      executorUnavailable: true,
      matchedMarker: 'usage limit',
      resetAt,
    });

    const asyncDir = temp();
    await runAuditedExecutorCommandAsync(runnerInput(asyncDir, script));
    const asyncRow = readRows(join(asyncDir, 'state.jsonl'))[0] as Record<string, unknown>;
    expect(asyncRow).toMatchObject({
      event: 'dispatch_failure',
      reason: 'crash',
      iteration: 1,
      executorUnavailable: true,
      matchedMarker: 'usage limit',
      resetAt,
    });

    const { timestamp: _syncTimestamp, ...syncShape } = syncRow;
    const { timestamp: _asyncTimestamp, ...asyncShape } = asyncRow;
    expect(asyncShape).toEqual(syncShape);

    const quietDir = temp();
    runAuditedExecutorCommand(runnerInput(quietDir, "process.stderr.write('Error: usage limit reached\\n'); process.exit(1)"));
    const quietRow = readRows(join(quietDir, 'state.jsonl'))[0] as Record<string, unknown>;
    expect(quietRow.matchedMarker).toBe('usage limit');
    expect(Object.hasOwn(quietRow, 'resetAt')).toBe(false);
  });
});

describe('dispatch_failure ledger compatibility', () => {
  it('upcasts and projects a dispatch_failure row with resetAt while old rows stay valid', () => {
    const baseRecord = {
      type: 'event',
      event: 'dispatch_failure',
      executor: {
        kind: 'cli-claude-code',
        model: 'claude-opus-4-6',
        reasoningEffort: 'high',
        serviceTier: null,
      },
      reason: 'crash',
      iteration: 3,
      detail: 'executor exited with status 1',
      executorUnavailable: true,
      matchedMarker: 'rate limit',
      timestamp: '2026-05-24T00:00:00Z',
      sessionId: 'session-1',
    };
    const resetAt = 1_800_000_000_000;
    const withReset = {
      type: baseRecord.type,
      event: baseRecord.event,
      executor: baseRecord.executor,
      reason: baseRecord.reason,
      iteration: baseRecord.iteration,
      detail: baseRecord.detail,
      executorUnavailable: baseRecord.executorUnavailable,
      matchedMarker: baseRecord.matchedMarker,
      resetAt,
      timestamp: baseRecord.timestamp,
      sessionId: baseRecord.sessionId,
    };

    function roundTrip(record: Record<string, unknown>) {
      expect(decideDeepResearchCompatibility(record)).toMatchObject({
        status: 'migrate',
        reasonCode: 'registered-pure-upcaster',
        targetStem: 'deep_research.dispatch_failure',
      });
      const result = upcastLegacyDeepResearchRecord(record, {
        scope: { runId: 'run-reset', lineageId: 'lineage-reset' },
        prevEventHash: '0'.repeat(64),
        replay: REPLAY,
      });
      if (result.status !== 'migrated') throw new Error(result.decision.reasonCode);
      const prepared = prepareDeepResearchEvent({
        stem: result.targetStem,
        scope: result.scope,
        prevEventHash: result.prevEventHash,
        replay: result.replay,
        data: result.data,
        eventId: 'event-dispatch-failure-reset',
        streamId: 'deep-research-run-reset',
        streamSequence: 1,
        occurredAt: result.occurredAt as string,
        recordedAt: '2026-05-24T00:00:00.000Z',
        producer: { name: 'deep-research-shadow-schema', version: '1' },
        authorityEpoch: 1,
        correlationId: 'run-reset',
        causationId: null,
        idempotencyKey: 'legacy-dispatch-failure-reset',
      } as DeepResearchEventInput<'deep_research.dispatch_failure'>, createDeepResearchEventRegistry());
      const contract = createDeepResearchProjectionContract();
      const projected = contract.reduce(contract.base.state, {
        effective: prepared,
      } as never);
      return { prepared, row: projected.rows[0] as Record<string, unknown> };
    }

    const withResetResult = roundTrip(withReset);
    expect(withResetResult.prepared.envelope.payload.data).toMatchObject({ resetAt });
    expect(withResetResult.row).toEqual(withReset);
    expect(Object.keys(withResetResult.row)).toEqual(Object.keys(withReset));

    const oldResult = roundTrip(baseRecord);
    expect(Object.hasOwn(oldResult.row, 'resetAt')).toBe(false);
    expect(oldResult.row).toEqual(baseRecord);
  });
});
