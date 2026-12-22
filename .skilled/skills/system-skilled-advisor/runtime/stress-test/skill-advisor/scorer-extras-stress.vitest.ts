// ───────────────────────────────────────────────────────────────
// MODULE: sa-022 / sa-023 — Scorer Extras Stress Test
// ───────────────────────────────────────────────────────────────

import { describe, expect, it } from 'vitest';

import { scoreAdvisorPrompt } from '../../lib/scorer/fusion.js';
import { createFixtureProjection } from '../../lib/scorer/projection.js';
import { DEFAULT_SCORER_WEIGHTS, SCORER_LANES } from '../../lib/scorer/weights-config.js';
import type { SkillProjection } from '../../lib/scorer/types.js';

function skillProjection(input: {
  readonly id: string;
  readonly keywords?: readonly string[];
  readonly intentSignals?: readonly string[];
  readonly derivedTriggers?: readonly string[];
}): SkillProjection {
  return {
    id: input.id,
    kind: 'skill',
    family: 'stress',
    category: 'stress',
    name: input.id,
    description: `${input.id} scorer extras stress projection`,
    keywords: input.keywords ?? [],
    domains: ['stress', 'advisor'],
    intentSignals: input.intentSignals ?? [],
    derivedTriggers: input.derivedTriggers ?? [],
    derivedKeywords: input.derivedTriggers ?? [],
    sourcePath: null,
    lifecycleStatus: 'active',
  };
}

describe('sa-022 / sa-023 — scorer extras', () => {
  it('emits complete prompt-safe lane attribution across a wide candidate set', () => {
    const target = skillProjection({
      id: 'lane-attribution-target',
      keywords: ['packet 044 scorer extras', 'lane attribution'],
      intentSignals: ['generate stress tests'],
      derivedTriggers: ['skill advisor scorer extras'],
    });
    const projection = createFixtureProjection([
      ...Array.from({ length: 240 }, (_, index) => skillProjection({
        id: `background-skill-${index}`,
        keywords: [`background-${index}`, `shared-${index % 13}`],
        intentSignals: [`background intent ${index % 17}`],
        derivedTriggers: [`background derived ${index % 19}`],
      })),
      target,
    ]);

    const result = scoreAdvisorPrompt('generate packet 044 scorer extras lane attribution stress tests', {
      workspaceRoot: process.cwd(),
      projection,
      confidenceThreshold: 0,
      uncertaintyThreshold: 1,
      includeAllCandidates: true,
    });
    const recommendation = result.recommendations[0];

    expect(recommendation?.skill).toBe('lane-attribution-target');
    expect(recommendation?.laneContributions.map((entry) => entry.lane)).toEqual([...SCORER_LANES]);
    expect(recommendation?.laneContributions).toHaveLength(4);
    for (const contribution of recommendation?.laneContributions ?? []) {
      expect(contribution.rawScore).toBeGreaterThanOrEqual(0);
      expect(contribution.weight).toBe(DEFAULT_SCORER_WEIGHTS[contribution.lane]);
      expect(contribution.weightedScore).toBeGreaterThanOrEqual(0);
      expect(typeof contribution.shadowOnly).toBe('boolean');
      expect(JSON.stringify(contribution)).not.toContain('private@example.com');
    }
  });
});
