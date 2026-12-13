// ───────────────────────────────────────────────────────────────────
// MODULE: Synthesis Closeout Write Inventory Tests
// ───────────────────────────────────────────────────────────────────

import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  createDeepResearchEventRegistry,
  prepareDeepResearchEvent,
} from '../../lib/deep-research-ledger-schema/index.js';

import type {
  DeepResearchEventStem,
  DeepResearchPayloadMap,
  DeepResearchReplayMetadata,
  DeepResearchScopeMap,
} from '../../lib/deep-research-ledger-schema/index.js';

const closeoutScript = join(dirname(fileURLToPath(import.meta.url)), '../../scripts/synthesis-closeout.cjs');

const TIMESTAMP = '2026-05-24T03:04:05.000Z';
const SESSION_ID = 'session-writes-001';
// A research synthesis closes only when it states what the evidence shows and
// what it does not, so every fixture that expects a completion carries both.
const CLAIM_SECTIONS = '# Output\n\n## Supported Claims\n\n## Non-Claims\n';

type WriteEntry = { dispatchId: string; attempt: number };
type WriteInventory = { completed: WriteEntry[]; uncertain: WriteEntry[] };

type StagedRecord = {
  eventName: string;
  stem: DeepResearchEventStem;
  scope: DeepResearchScopeMap[DeepResearchEventStem];
  data: Record<string, unknown> & { writes?: WriteInventory };
};

type ReceiptOptions = {
  attempt?: number;
  sandboxMode?: string | null;
  exitStatus?: number | null;
  signal?: string | null;
};

function intentFacts({ attempt = 1, sandboxMode = 'workspace-write' }: ReceiptOptions = {}): Record<string, unknown> {
  return {
    command: 'claude',
    args: ['-p', 'prompt'],
    cwd: '/tmp/worktree',
    executor: { kind: 'cli-claude-code', sandboxMode },
    iteration: 1,
    attempt,
    retryOf: null,
  };
}

function completionFacts(options: ReceiptOptions = {}): Record<string, unknown> {
  return {
    ...intentFacts(options),
    childPid: 4242,
    exitStatus: options.exitStatus === undefined ? 0 : options.exitStatus,
    signal: options.signal === undefined ? null : options.signal,
    sessionId: SESSION_ID,
  };
}

// The receipts a dispatch leaves are the only record of its exit, so a fixture
// writes the same INTENT and COMPLETION files the audit wrapper writes, with the
// archive slot a retry moves the earlier pair into.
function writeReceipt(
  receiptsDir: string,
  dispatchId: string,
  phase: 'intent' | 'completion',
  facts: Record<string, unknown>,
  archiveAttempt?: number,
): void {
  const slot = archiveAttempt === undefined ? '' : `.attempt-${archiveAttempt}`;
  fs.writeFileSync(
    join(receiptsDir, `dispatch-${dispatchId}${slot}.${phase}.json`),
    JSON.stringify({
      version: 1,
      type: 'dispatch_receipt',
      phase,
      dispatchId,
      issuedAt: TIMESTAMP,
      facts,
      mac: '0'.repeat(64),
    }),
    'utf8',
  );
}

type ResearchFixture = {
  artifactDir: string;
  eventDir: string;
  result: ReturnType<typeof spawnSync>;
};

function createResearchFixture(
  root: string,
  options: { receipts?: (receiptsDir: string) => void; synthesis?: string } = {},
): ResearchFixture {
  const artifactDir = join(root, 'artifacts');
  const eventDir = join(root, 'events');
  const receiptsDir = join(artifactDir, 'dispatch-receipts');
  fs.mkdirSync(receiptsDir, { recursive: true });
  fs.mkdirSync(eventDir, { recursive: true });

  const stateLog = join(artifactDir, 'deep-research-state.jsonl');
  const registryPath = join(artifactDir, 'findings-registry.json');
  fs.writeFileSync(stateLog, `${JSON.stringify({ type: 'iteration', iteration: 1, findingsCount: 0 })}\n`);
  fs.writeFileSync(join(artifactDir, 'deep-research-config.json'), JSON.stringify({
    topic: 'Synthesis writes',
    mode: 'research',
    sessionId: SESSION_ID,
    parentSessionId: null,
  }));
  fs.writeFileSync(registryPath, JSON.stringify({
    keyFindings: [],
    metrics: { sourceFindings: 0, reconstructionGaps: 0 },
  }));
  fs.writeFileSync(join(artifactDir, 'research.md'), options.synthesis ?? CLAIM_SECTIONS);
  fs.writeFileSync(join(artifactDir, 'deep-research-dashboard.md'), '# Dashboard\n');
  options.receipts?.(receiptsDir);

  const result = spawnSync(process.execPath, [
    closeoutScript,
    '--mode', 'research',
    '--event-dir', eventDir,
    '--artifact-dir', artifactDir,
    '--state-log', stateLog,
    '--registry', registryPath,
    '--output', join(artifactDir, 'research.md'),
    '--dashboard', join(artifactDir, 'deep-research-dashboard.md'),
    '--stop-reason', 'maxIterationsReached',
    '--answered-count', '0',
    '--total-questions', '0',
  ], { encoding: 'utf8' });

  return { artifactDir, eventDir, result };
}

function readStagedEvent(eventDir: string): StagedRecord {
  const eventPath = ['synthesis_complete.json', 'synthesis_incomplete.json']
    .map((name) => join(eventDir, name))
    .find((candidate) => fs.existsSync(candidate));
  if (!eventPath) throw new Error(`closeout staged no synthesis event: ${eventDir}`);
  const staged = JSON.parse(fs.readFileSync(eventPath, 'utf8')) as Record<string, unknown>;
  return {
    eventName: path.basename(eventPath, '.json'),
    stem: staged.stem as DeepResearchEventStem,
    scope: staged.scope as DeepResearchScopeMap[DeepResearchEventStem],
    data: staged.data as Record<string, unknown>,
  };
}

function replayMetadata(): DeepResearchReplayMetadata {
  return {
    fingerprint_version: 1,
    final_digest: 'a'.repeat(64),
    replay_input_digests: { configuration: 'b'.repeat(64) },
  };
}

// The gateway refuses a payload its stem does not describe, so a staged record is
// run through the preflight an append takes rather than compared field by field.
function gatewayAccepts(staged: StagedRecord): boolean {
  try {
    prepareDeepResearchEvent({
      stem: staged.stem,
      scope: staged.scope,
      data: staged.data as DeepResearchPayloadMap[DeepResearchEventStem],
      prevEventHash: '0'.repeat(64),
      replay: replayMetadata(),
      eventId: 'event-1',
      streamId: 'deep-research-run-1',
      streamSequence: 1,
      occurredAt: TIMESTAMP,
      recordedAt: TIMESTAMP,
      producer: { name: 'synthesis-closeout-writes', version: '1' },
      authorityEpoch: 1,
      correlationId: 'run-writes-1',
      causationId: null,
      idempotencyKey: 'deep-research-event-1',
    }, createDeepResearchEventRegistry());
    return true;
  } catch {
    return false;
  }
}

function failureMessage(result: ReturnType<typeof spawnSync>): string {
  return `${result.stdout ?? ''}\n${result.stderr ?? ''}`;
}

describe('synthesis-closeout write inventory', () => {
  it('lists a dispatch whose intent recorded no completion as uncertain', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'synthesis-closeout-writes-intent-'));
    try {
      const fixture = createResearchFixture(root, {
        receipts: (receiptsDir) => writeReceipt(receiptsDir, 'alpha-i1-1a2b', 'intent', intentFacts()),
      });

      expect(fixture.result.status, failureMessage(fixture.result)).toBe(0);
      const staged = readStagedEvent(fixture.eventDir);
      expect(staged.eventName).toBe('synthesis_complete');
      expect(staged.data.writes).toEqual({
        completed: [],
        uncertain: [{ dispatchId: 'alpha-i1-1a2b', attempt: 1 }],
      });
      expect(gatewayAccepts(staged)).toBe(true);

      // A ledger written before the inventory existed carries no `writes`, so the
      // same record has to pass the gateway without it, while a field the stem
      // does not describe is still refused.
      const withoutWrites = { ...staged.data };
      delete withoutWrites.writes;
      expect(gatewayAccepts({ ...staged, data: withoutWrites })).toBe(true);
      expect(gatewayAccepts({ ...staged, data: { ...staged.data, undocumented: 1 } })).toBe(false);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it('leaves a read-only dispatch out of both lists', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'synthesis-closeout-writes-read-only-'));
    try {
      const fixture = createResearchFixture(root, {
        receipts: (receiptsDir) => {
          writeReceipt(receiptsDir, 'beta-i1-3c4d', 'intent', intentFacts({ sandboxMode: 'read-only' }));
          writeReceipt(
            receiptsDir,
            'beta-i1-3c4d',
            'completion',
            completionFacts({ sandboxMode: 'read-only' }),
          );
          writeReceipt(receiptsDir, 'gamma-i1-5e6f', 'intent', intentFacts({ sandboxMode: 'read-only' }));
        },
      });

      expect(fixture.result.status, failureMessage(fixture.result)).toBe(0);
      const staged = readStagedEvent(fixture.eventDir);
      expect(staged.eventName).toBe('synthesis_complete');
      expect(staged.data.writes).toEqual({ completed: [], uncertain: [] });
      expect(gatewayAccepts(staged)).toBe(true);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it('reads the archived attempts a retry left beside the current one', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'synthesis-closeout-writes-archived-'));
    try {
      const fixture = createResearchFixture(root, {
        receipts: (receiptsDir) => {
          writeReceipt(receiptsDir, 'delta-i1-7a8b', 'intent', intentFacts({ attempt: 1 }), 1);
          writeReceipt(
            receiptsDir,
            'delta-i1-7a8b',
            'completion',
            completionFacts({ attempt: 1, exitStatus: 1 }),
            1,
          );
          writeReceipt(receiptsDir, 'delta-i1-7a8b', 'intent', intentFacts({ attempt: 2 }));
          writeReceipt(receiptsDir, 'delta-i1-7a8b', 'completion', completionFacts({ attempt: 2 }));

          writeReceipt(receiptsDir, 'epsilon-i1-9c0d', 'intent', intentFacts({ attempt: 1 }), 1);
          writeReceipt(
            receiptsDir,
            'epsilon-i1-9c0d',
            'completion',
            completionFacts({ attempt: 1, exitStatus: null, signal: 'SIGKILL' }),
            1,
          );
          writeReceipt(receiptsDir, 'epsilon-i1-9c0d', 'intent', intentFacts({ attempt: 2 }));
          writeReceipt(receiptsDir, 'epsilon-i1-9c0d', 'completion', completionFacts({ attempt: 2 }));
        },
      });

      expect(fixture.result.status, failureMessage(fixture.result)).toBe(0);
      const staged = readStagedEvent(fixture.eventDir);
      expect(staged.eventName).toBe('synthesis_complete');
      expect(staged.data.writes).toEqual({
        completed: [
          { dispatchId: 'delta-i1-7a8b', attempt: 2 },
          { dispatchId: 'epsilon-i1-9c0d', attempt: 2 },
        ],
        uncertain: [
          { dispatchId: 'delta-i1-7a8b', attempt: 1 },
          { dispatchId: 'epsilon-i1-9c0d', attempt: 1 },
        ],
      });
      expect(gatewayAccepts(staged)).toBe(true);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it('names the writes of a synthesis that could not close as complete', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'synthesis-closeout-writes-incomplete-'));
    try {
      const fixture = createResearchFixture(root, {
        synthesis: '# Output\n\n## Supported Claims\n',
        receipts: (receiptsDir) => writeReceipt(receiptsDir, 'zeta-i1-1f2a', 'intent', intentFacts()),
      });

      expect(fixture.result.status, failureMessage(fixture.result)).toBe(2);
      const staged = readStagedEvent(fixture.eventDir);
      expect(staged.eventName).toBe('synthesis_incomplete');
      expect(staged.data.writes).toEqual({
        completed: [],
        uncertain: [{ dispatchId: 'zeta-i1-1f2a', attempt: 1 }],
      });
      expect(gatewayAccepts(staged)).toBe(true);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});
