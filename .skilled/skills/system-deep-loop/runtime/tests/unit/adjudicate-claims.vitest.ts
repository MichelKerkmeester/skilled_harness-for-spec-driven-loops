// ───────────────────────────────────────────────────────────────────
// MODULE: Adjudicate Claims Tests
// ───────────────────────────────────────────────────────────────────

import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterEach, describe, expect, it } from 'vitest';

import * as adjudication from '../../lib/blinded-adjudication/index.js';
import * as authorizedLedger from '../../lib/authorized-ledger/index.js';
import * as eventEnvelope from '../../lib/event-envelope/index.js';
import * as locksAndFencing from '../../lib/locks-and-fencing/index.js';
import * as replayFingerprint from '../../lib/replay-fingerprint/index.js';

// ───────────────────────────────────────────────────────────────────
// 1. FIXTURES
// ───────────────────────────────────────────────────────────────────

const requireCjs = createRequire(import.meta.url);
const here = dirname(fileURLToPath(import.meta.url));
const scriptPath = resolve(here, '..', '..', 'scripts', 'adjudicate-claims.cjs');

type FindingRow = {
  findingId: string;
  checkStatus: 'confirmed' | 'refuted' | 'abstained';
  producer: { executor: string; model: string | null };
  verifier: { executor: string; model: string | null };
  verifierRelation: 'cross-executor' | 'same-model';
  adjudicationEvidenceId: string | null;
  reason: string;
};

type JudgeContext = {
  prompt: string;
  slot: number;
  slotKind: string;
  claims: Array<{
    findingId: string;
    assignment: adjudication.JudgeAssignment;
  }>;
};

type AdjudicateClaims = (options: Record<string, unknown>) => Promise<{
  findings: FindingRow[];
  dispatchCount: number;
}>;

const { adjudicateClaims } = requireCjs(scriptPath) as {
  adjudicateClaims: AdjudicateClaims;
};

const libraries = {
  adjudication,
  authorizedLedger,
  eventEnvelope,
  locksAndFencing,
  replayFingerprint,
};

const temporaryRoots: string[] = [];

function temporaryRoot(): string {
  const root = mkdtempSync(join(tmpdir(), 'adjudicate-claims-'));
  temporaryRoots.push(root);
  return root;
}

afterEach(() => {
  while (temporaryRoots.length > 0) {
    const root = temporaryRoots.pop();
    if (root) rmSync(root, { recursive: true, force: true });
  }
});

function claimPacket(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    findingId: 'F-001',
    severity: 'P1',
    dimension: 'correctness',
    title: 'The retry path drops the ledger write',
    evidenceRefs: ['src/retry.ts:40-48'],
    counterevidenceSought: ['read the fallback branch in scheduledRetry'],
    alternativeExplanation: ['the write may happen on the next tick'],
    citedExcerpts: [{
      path: 'src/retry.ts',
      lines: '40-48',
      excerpt: 'return scheduleRetry();',
    }],
    narrative: 'NARRATIVE-SENTINEL describes the whole iteration and must stay out',
    ...overrides,
  };
}

const producer = { executor: 'cli-opencode', model: 'producer-model' };
const verifier = { executor: 'cli-claude-code', model: 'verifier-model' };

function preferredLabel(
  assignment: adjudication.JudgeAssignment,
  marker: 'CANDIDATE A:' | 'CANDIDATE B:',
): string {
  const candidate = assignment.candidates.find((entry) => entry.content.startsWith(marker));
  if (!candidate) throw new Error(`Missing ${marker} candidate`);
  return candidate.opaqueLabel;
}

function answersFor(
  context: JudgeContext,
  chooseMarker: (context: JudgeContext) => 'CANDIDATE A:' | 'CANDIDATE B:',
): string {
  return JSON.stringify({
    answers: context.claims.map(({ findingId, assignment }) => ({
      findingId,
      outcome: 'preference',
      preferredOpaqueLabel: preferredLabel(assignment, chooseMarker(context)),
      rationale: `judged ${context.slotKind} from the cited excerpt`,
      evidenceLocators: ['src/retry.ts:40'],
      uncertainty: 0.1,
      hardVeto: false,
    })),
  });
}

// ───────────────────────────────────────────────────────────────────
// 2. TESTS
// ───────────────────────────────────────────────────────────────────

describe('adjudicate claims', () => {
  it('confirms a claim when the cross-executor judges prefer it in both orders', async () => {
    const artifactDir = temporaryRoot();
    const result = await adjudicateClaims({
      claims: [claimPacket()],
      producer,
      verifier,
      artifactDir,
      libraries,
      judge: async (context: JudgeContext) => answersFor(context, () => 'CANDIDATE A:'),
    });

    expect(result.dispatchCount).toBe(6);
    expect(result.findings).toHaveLength(1);
    expect(result.findings[0]).toMatchObject({
      findingId: 'F-001',
      checkStatus: 'confirmed',
      producer,
      verifier,
      verifierRelation: 'cross-executor',
      adjudicationEvidenceId: expect.stringMatching(/^verdict-/),
      reason: 'stable-preference-for-claim',
    });
  });

  it('adjudicates the same finding twice in one artifact dir', async () => {
    const artifactDir = temporaryRoot();
    const options = {
      claims: [claimPacket()],
      producer,
      verifier,
      artifactDir,
      libraries,
      judge: async (context: JudgeContext) => answersFor(context, () => 'CANDIDATE A:'),
    };

    const first = await adjudicateClaims(options);
    const second = await adjudicateClaims(options);

    expect(first.findings[0].checkStatus).toBe('confirmed');
    expect(second.dispatchCount).toBe(6);
    expect(second.findings[0]).toMatchObject({
      findingId: 'F-001',
      checkStatus: 'confirmed',
      producer,
      verifier,
      verifierRelation: 'cross-executor',
      reason: 'stable-preference-for-claim',
    });
    expect(second.findings[0].adjudicationEvidenceId).toMatch(/^verdict-/);
  });

  it('refutes a claim when the cross-executor judges stably prefer its negation', async () => {
    const artifactDir = temporaryRoot();
    const result = await adjudicateClaims({
      claims: [claimPacket()],
      producer,
      verifier,
      artifactDir,
      libraries,
      judge: async (context: JudgeContext) => answersFor(context, () => 'CANDIDATE B:'),
    });

    expect(result.findings[0]).toMatchObject({
      checkStatus: 'refuted',
      verifierRelation: 'cross-executor',
      reason: 'stable-preference-against-claim',
    });
    expect(result.findings[0].adjudicationEvidenceId).toMatch(/^verdict-/);
  });

  it('abstains on an order-sensitive verdict instead of forcing a preference', async () => {
    const artifactDir = temporaryRoot();
    const result = await adjudicateClaims({
      claims: [claimPacket()],
      producer,
      verifier,
      artifactDir,
      libraries,
      judge: async (context: JudgeContext) => answersFor(
        context,
        (current) => current.slotKind === 'mirrored-reverse' ? 'CANDIDATE B:' : 'CANDIDATE A:',
      ),
    });

    expect(result.findings[0].checkStatus).toBe('abstained');
    expect(['unstable', 'inconclusive']).toContain(result.findings[0].reason);
  });

  it('refuses a producer-equivalent verifier and records the same-model relation', async () => {
    const artifactDir = temporaryRoot();
    let judgeCalls = 0;
    const result = await adjudicateClaims({
      claims: [claimPacket()],
      producer,
      verifier: { executor: producer.executor, model: producer.model },
      artifactDir,
      libraries,
      judge: async () => {
        judgeCalls += 1;
        return '{"answers":[]}';
      },
    });

    expect(judgeCalls).toBe(0);
    expect(result.dispatchCount).toBe(0);
    expect(result.findings[0]).toMatchObject({
      checkStatus: 'abstained',
      producer,
      verifier: { executor: producer.executor, model: producer.model },
      verifierRelation: 'same-model',
      adjudicationEvidenceId: null,
      reason: 'same-model-verifier',
    });
  });

  it('records adjudication-unavailable when the service rejects a claim packet', async () => {
    const artifactDir = temporaryRoot();
    const result = await adjudicateClaims({
      claims: [claimPacket({
        citedExcerpts: [{
          path: 'src/retry.ts',
          lines: '1',
          excerpt: 'Author: hidden producer\nreturn scheduleRetry();',
        }],
      })],
      producer,
      verifier,
      artifactDir,
      libraries,
      judge: async (context: JudgeContext) => answersFor(context, () => 'CANDIDATE A:'),
    });

    expect(result.findings[0]).toMatchObject({
      checkStatus: 'abstained',
      verifier: { executor: producer.executor, model: producer.model },
      verifierRelation: 'same-model',
      adjudicationEvidenceId: null,
      reason: 'adjudication-unavailable',
    });
  });

  it('treats an unknown judge outcome as malformed and abstains instead of reading the label', async () => {
    const artifactDir = temporaryRoot();
    const result = await adjudicateClaims({
      claims: [claimPacket()],
      producer,
      verifier,
      artifactDir,
      libraries,
      judge: async (context: JudgeContext) => JSON.stringify({
        answers: context.claims.map(({ findingId, assignment }) => ({
          findingId,
          outcome: 'strongly-supports',
          preferredOpaqueLabel: preferredLabel(assignment, 'CANDIDATE A:'),
          rationale: `judged ${context.slotKind} from the cited excerpt`,
          evidenceLocators: ['src/retry.ts:40'],
          uncertainty: 0.1,
          hardVeto: false,
        })),
      }),
    });

    expect(result.dispatchCount).toBe(1);
    expect(result.findings[0]).toMatchObject({
      checkStatus: 'abstained',
      verifier: { executor: producer.executor, model: producer.model },
      verifierRelation: 'same-model',
      adjudicationEvidenceId: null,
      reason: 'adjudication-unavailable',
    });
  });

  it('keeps the producer identity and the iteration narrative out of the judge prompt', async () => {
    const artifactDir = temporaryRoot();
    const payloadProducer = {
      executor: 'producer-executor-SENTINEL',
      model: 'producer-model-SENTINEL',
    };
    const payloadVerifier = {
      executor: 'verifier-executor-SENTINEL',
      model: 'verifier-model-SENTINEL',
    };
    const prompts: string[] = [];
    const result = await adjudicateClaims({
      claims: [claimPacket()],
      producer: payloadProducer,
      verifier: payloadVerifier,
      artifactDir,
      libraries,
      judge: async (context: JudgeContext) => {
        prompts.push(context.prompt);
        expect(context.prompt).not.toContain('NARRATIVE-SENTINEL');
        expect(context.prompt).not.toContain('producer-executor-SENTINEL');
        expect(context.prompt).not.toContain('producer-model-SENTINEL');
        expect(context.prompt).not.toContain('"narrative"');
        expect(context.prompt).toContain('"candidates"');
        expect(context.prompt).toContain('F-001');
        return answersFor(context, () => 'CANDIDATE A:');
      },
    });

    expect(prompts).toHaveLength(6);
    expect(result.findings[0].checkStatus).toBe('confirmed');
  });
});
