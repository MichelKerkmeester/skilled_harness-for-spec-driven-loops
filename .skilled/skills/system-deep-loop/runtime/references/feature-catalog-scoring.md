---
title: "runtime/: SCORING"
description: "Feature catalog for the SCORING category of the runtime skill."
version: 1.4.1.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "bayesian scorer"
  - "bayesian-scorer.ts"
  - "score executor reliability"
  - "laplace smoothing success probability"
  - "demotion threshold check"
  - "convergence score-delta"
  - "convergence-score-delta"
  - "convergence score-delta runtime"
  - "scoring convergence score-delta"
---

# runtime/: SCORING

These entries cover the compact Bayesian scoring primitive used by runtime routing decisions and the convergence score-delta signal.

## Bayesian scorer

Scores executor reliability and decides when enough evidence supports demotion.

This feature belongs to the scoring group and is catalogued as F010 in the `runtime/` inventory.

### How It Works

Smoothed success scoring and demotion threshold checks.

The scorer has no production caller. It is a test-only primitive, and its unit test is the only code that imports it.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/deep-loop/bayesian-scorer.ts` | Runtime | Smoothed success scoring and demotion threshold checks. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/bayesian-scorer.vitest.ts` | Automated test | Primary regression coverage for Bayesian scorer. |

### Related

- Primary sources: `lib/deep-loop/bayesian-scorer.ts`, `tests/unit/bayesian-scorer.vitest.ts`

## Convergence score-delta

Adds a convergence score-delta signal comparing the current graph score with the prior snapshot.

This feature belongs to the scoring group and is catalogued as F038 in the `runtime/` inventory.

### How It Works

`convergence.cjs` reads the prior snapshot before creating the new one, emits `scoreDelta` and `scoreDeltaNote`, and can add an opt-in `improvementEffect` trace when requested.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `scripts/convergence.cjs` | Runtime | convergence score-delta signal. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/integration/convergence-script.vitest.ts` | Automated test | Primary regression coverage for Convergence score-delta. |
| `tests/unit/convergence-score-delta.vitest.ts` | Automated test | Primary regression coverage for Convergence score-delta. |

### Related

- Primary sources: `scripts/convergence.cjs`, `tests/integration/convergence-script.vitest.ts`, `tests/unit/convergence-score-delta.vitest.ts`
- [scoring](feature-catalog-scoring.md) — Scoring category
