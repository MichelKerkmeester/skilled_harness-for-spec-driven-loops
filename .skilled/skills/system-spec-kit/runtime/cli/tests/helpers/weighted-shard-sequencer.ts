// ───────────────────────────────────────────────────────────────────
// MODULE: Weighted Shard Sequencer
// ───────────────────────────────────────────────────────────────────

import path from 'node:path';
import { BaseSequencer, type TestSpecification } from 'vitest/node';

// Median seconds per file on a GitHub runner. Vitest divides shards by file count,
// which put the slowest files together in one shard. Only files of 5 s or more are
// listed. A stale number makes the shards less even and never leaves a file out.
export const FILE_SECONDS: Readonly<Record<string, number>> = {
  'upgrade-legacy-core-b.vitest.ts': 153,
  'upgrade-legacy-core-c.vitest.ts': 147,
  'upgrade-legacy-core-a.vitest.ts': 136,
  'progressive-validation.vitest.ts': 114,
  'upgrade-legacy-containment.vitest.ts': 109,
  'draft-auto-repair.vitest.ts': 61,
  'repair-derived.vitest.ts': 55,
  'upgrade-legacy-refresh-markers.vitest.ts': 46,
  'archive-track.vitest.ts': 44,
  'placeholder-token-gate.vitest.ts': 38,
  'relocate-real-pipeline.vitest.ts': 35,
  'scaffold-passes-its-own-gate.vitest.ts': 22,
  'upgrade-legacy-host-root.vitest.ts': 20,
  'validation-gate-hardening.vitest.ts': 16,
  'validation-engine-coherence.vitest.ts': 14,
  'subtrack-predicate-parity.vitest.ts': 13,
  'create-track-refresh.vitest.ts': 12,
  'upgrade-level-sections.vitest.ts': 11,
  'relocate.vitest.ts': 10,
  'task-enrichment.vitest.ts': 9,
  'create-root-numbering.vitest.ts': 9,
  'scaffold-golden-snapshots.vitest.ts': 9,
  'save-continuity-write.vitest.ts': 7,
  'sweep-lane-residue.vitest.ts': 7,
  'trigger-index-rebuild-workflow.vitest.ts': 7,
  'multi-ai-council-validator.vitest.ts': 7,
  'canonical-save-validation.vitest.ts': 5,
};

// An unlisted file is a short one or a new one.
const DEFAULT_SECONDS = 1;

function secondsOf(file: string): number {
  return FILE_SECONDS[path.basename(file)] ?? DEFAULT_SECONDS;
}

function longestFirst(a: string, b: string): number {
  return secondsOf(b) - secondsOf(a) || (a < b ? -1 : a > b ? 1 : 0);
}

// Gives each file, longest first, to the shard with the least time so far. Every
// shard job computes the same division from the same file list, so each file lands
// in exactly one shard.
export function divideByTime(files: readonly string[], count: number): string[][] {
  const shards = Array.from({ length: count }, () => ({ seconds: 0, files: [] as string[] }));
  for (const file of [...files].sort(longestFirst)) {
    const target = shards.reduce((least, shard) => (shard.seconds < least.seconds ? shard : least));
    target.files.push(file);
    target.seconds += secondsOf(file);
  }
  return shards.map((shard) => shard.files);
}

export default class WeightedShardSequencer extends BaseSequencer {
  async shard(specs: TestSpecification[]): Promise<TestSpecification[]> {
    const shard = this.ctx.config.shard;
    if (!shard) return specs;
    const own = new Set(divideByTime(specs.map((spec) => spec.moduleId), shard.count)[shard.index - 1]);
    return specs.filter((spec) => own.has(spec.moduleId));
  }

  // A long file that starts last keeps its shard busy after the others are done.
  // A run without a shard keeps vitest's own order, which knows the local timings.
  async sort(specs: TestSpecification[]): Promise<TestSpecification[]> {
    if (!this.ctx.config.shard) return super.sort(specs);
    return [...specs].sort((a, b) => longestFirst(a.moduleId, b.moduleId));
  }
}
