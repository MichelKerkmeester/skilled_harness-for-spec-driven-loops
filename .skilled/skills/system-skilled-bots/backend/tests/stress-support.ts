// ───────────────────────────────────────────────────────────────────
// MODULE: Stress Run Switch
// ───────────────────────────────────────────────────────────────────
//
// The default run proves each contract with a few repetitions. A stress run,
// `npm run test:stress`, adds the high-repetition races and the wall-clock
// budgets. Both depend on machine load, so they belong on a quiet machine
// running nothing else, where a slow result means a slow runtime rather than
// a busy neighbour.

import { describe, it } from 'vitest';

/** True when SKILLED_BOTS_STRESS=1 asks for the stress run. */
export const STRESS = process.env.SKILLED_BOTS_STRESS === '1';

/** A case that runs only in the stress run, such as a wall-clock budget. */
export const stressIt = it.runIf(STRESS);

/** A group of cases that runs only in the stress run. */
export const stressDescribe = describe.runIf(STRESS);

/** The default repetition count, or the stress count when the stress run is on. */
export function repetitions(normal: number, stress: number): number {
  return STRESS ? stress : normal;
}
