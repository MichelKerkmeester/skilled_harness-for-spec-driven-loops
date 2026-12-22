// ───────────────────────────────────────────────────────────────
// MODULE: Lifecycle Routing Stress Test
// ───────────────────────────────────────────────────────────────

import { describe, expect, it } from 'vitest';

import { applyAgeHaircutToLane, derivedAgeMultiplier } from '../../lib/lifecycle/age-haircut.js';
import { lifecycleStatusForPath } from '../../lib/lifecycle/archive-handling.js';

describe('lifecycle routing stress behavior', () => {
  it('sa-014 applies age haircuts only to derived lanes across a broad age range', () => {
    const now = new Date('2026-04-30T00:00:00.000Z');
    const derivedScores = Array.from({ length: 720 }, (_, ageDays) => {
      const generatedAt = new Date(now.getTime() - ageDays * 86_400_000);
      return applyAgeHaircutToLane(
        { trustLane: 'derived_generated', score: 1 },
        { generatedAt, now, halfLifeDays: 90 },
      ).score;
    });
    const authorScores = Array.from({ length: 720 }, (_, ageDays) => {
      const generatedAt = new Date(now.getTime() - ageDays * 86_400_000);
      return applyAgeHaircutToLane(
        { trustLane: 'explicit_author', score: 1 },
        { generatedAt, now, halfLifeDays: 90 },
      ).score;
    });

    expect(authorScores.every((score) => score === 1)).toBe(true);
    expect(Math.max(...derivedScores)).toBe(1);
    expect(Math.min(...derivedScores)).toBe(0.1);
    expect(derivedScores[0]).toBeGreaterThan(derivedScores[180]);
    expect(derivedScores[180]).toBeGreaterThan(derivedScores[360]);
    expect(derivedAgeMultiplier({ generatedAt: now, now, lifecycleStatus: 'deprecated' })).toBe(0.25);
    expect(derivedAgeMultiplier({ generatedAt: now, now, lifecycleStatus: 'archived' })).toBe(0);
    expect(derivedAgeMultiplier({ generatedAt: now, now, lifecycleStatus: 'future' })).toBe(0);
  });

  it('sa-016 tells archive and future skill paths apart from active ones across a large corpus', () => {
    const sourcePaths = [
      ...Array.from({ length: 500 }, (_, index) => `.skilled/skills/active-${index}/graph-metadata.json`),
      ...Array.from({ length: 240 }, (_, index) => `.skilled/skills/z_archive/archived-${index}/graph-metadata.json`),
      ...Array.from({ length: 160 }, (_, index) => `.skilled\\skill\\z-future\\future-${index}\\graph-metadata.json`),
    ];
    const statuses = sourcePaths.map((sourcePath) => lifecycleStatusForPath(sourcePath));

    expect(statuses.filter((status) => status === 'active')).toHaveLength(500);
    expect(statuses.filter((status) => status === 'archived')).toHaveLength(240);
    expect(statuses.filter((status) => status === 'future')).toHaveLength(160);
  });
});
