// ───────────────────────────────────────────────────────────────────
// MODULE: Trial statistics for repeated verify runs
// ───────────────────────────────────────────────────────────────────
// A noisy verify can pass by luck on one run and fail on the next, so a single
// exit cannot tell a real improvement from an alternating scorer. These bounds
// compare repeated runs instead and count a difference only when the candidate
// clears the baseline's noise band.

'use strict';

const DEFAULT_Z = 1.96;

/**
 * Wilson score interval for a pass count, clipped to the 0..1 range.
 *
 * @param {number} successes - Runs that passed.
 * @param {number} runs - Runs observed; zero returns the whole interval.
 * @param {number} z - Normal quantile the caller wants the band at.
 * @returns {{ lower: number, upper: number }} The interval bounds.
 */
function wilsonInterval(successes, runs, z) {
  if (runs === 0) {
    return { lower: 0, upper: 1 };
  }
  const p = successes / runs;
  const denom = 1 + (z * z) / runs;
  const center = (p + (z * z) / (2 * runs)) / denom;
  const margin = (z / denom) * Math.sqrt((p * (1 - p)) / runs + (z * z) / (4 * runs * runs));
  return {
    lower: Math.max(0, center - margin),
    upper: Math.min(1, center + margin),
  };
}

/**
 * Decide whether a candidate's pass rate clears a baseline's noise band.
 *
 * The trial floor is 4 because that is the smallest n at which a clean flip
 * from 0 passes to n passes clears this bound at z 1.96.
 *
 * @param {{ passes: number, runs: number }} candidate - Passes and runs on the changed tree.
 * @param {{ passes: number, runs: number }} baseline - Passes and runs on the untouched tree.
 * @param {number} [z=1.96] - Normal quantile, so a caller can widen or tighten the band.
 * @returns {{ passed: boolean, candidate_lower: number, baseline_upper: number }}
 */
function compareTrials(candidate, baseline, z = DEFAULT_Z) {
  const candidateLower = wilsonInterval(candidate.passes, candidate.runs, z).lower;
  const baselineUpper = wilsonInterval(baseline.passes, baseline.runs, z).upper;
  return {
    passed: candidateLower > baselineUpper,
    candidate_lower: candidateLower,
    baseline_upper: baselineUpper,
  };
}

module.exports = { wilsonInterval, compareTrials };
