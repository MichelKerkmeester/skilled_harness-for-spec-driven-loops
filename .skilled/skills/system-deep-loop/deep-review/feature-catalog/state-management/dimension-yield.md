---
title: "Dimension yield"
description: "The registry's advisory per-dimension account of what the review raised and what its checks made of it."
trigger_phrases:
  - "dimension yield"
  - "dimensionYield"
  - "refutation focus"
  - "missRate"
  - "per-dimension yield"
version: 1.0.0.0
---

# Dimension yield

## 1. OVERVIEW

The registry's advisory per-dimension account of what the review raised and what its checks made of it.

Each dimension is scored by the way its P0 and P1 claims turned out, not by how many files it touched, so a reader can see which dimension the checks kept overturning. The block names where the next refutation pass should hunt; it is evidence about the review, never an input to its verdict.

---

## 2. HOW IT WORKS

### The Block

`dimensionYield` is a field on `deep-review-findings-registry.json`, built by the reducer. It holds one entry per configured dimension, keyed by the dimension name, with `raised`, `confirmed`, `refuted`, `abstained`, `falsePositive`, `refutationRaised`, `missRate` and `sampleSize`; a block-level `refutationFocus` scalar sits beside the entries so a reader walks dimensions by name instead of treating every key as an entry. Only P0 and P1 claims count, because a P2 is advisory polish and never says whether the pass read a dimension. `raised` and `sampleSize` count the dimension's claims, `confirmed`, `refuted` and `abstained` count the `checkStatus` their self-check rows recorded, `falsePositive` counts claims retired with `resolution: false_positive`, and `refutationRaised` counts the claims the refutation pass raised there.

### Rates And Focus

`missRate` is `refutationRaised / max(1, confirmed + refutationRaised)`, so inside one run it is 0 in every dimension until the refutation pass raises something and the rate only becomes informative as passes accumulate. The refutation focus is the dimension with the highest share of refuted plus abstained checks among its P0 and P1 claims, `(refuted + abstained) / max(1, raised)`; ties and an empty yield fall back to the canonical order, and only the configured dimensions are weighed, so a limited run never sends the pass into a dimension it never reads. A run with no findings yields zeros in every dimension, `missRate` 0 and `sampleSize` 0, with no division error.

### Advisory Scope

The block is advisory. It picks the refutation dimension and appears as the dashboard `DIMENSION YIELD` section and as the Executive Summary table of the review report, with the sample size printed beside every rate. No convergence weight, gate or verdict reads it, and `missRate` stays a reported field.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs` | Script | Builds `dimensionYield`, picks the refutation focus and renders the dashboard section. |
| `.skilled/commands/deep/assets/deep-review.yaml` | Command workflow | Binds `registry.dimensionYield.refutationFocus` as the refutation dimension and writes the report table. |
| `.skilled/skills/system-deep-loop/deep-review/references/state/state-format.md` | Schema | Defines the block fields, the two formulas and the advisory scope. |
| `.skilled/skills/system-deep-loop/deep-review/references/protocol/loop-protocol.md` | Protocol | States how the refutation pass reads the focus. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-state-reducer.vitest.ts` | Vitest | The two-dimension fixture with its counts and focus, the configured-subset focus and the empty run with zeros. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/refutation-pass-yaml-contract.vitest.ts` | Vitest | The step reads `dimensionYield.refutationFocus` and falls back to the canonical order. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/review-depth-mode-golden.vitest.ts` | Vitest | The golden registry and dashboard carry the yield block and its section. |

---

## 4. SOURCE METADATA

- Group: State management
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `state-management/dimension-yield.md`

Related references:
- [findings-registry.md](findings-registry.md) - Findings registry
- [dashboard.md](dashboard.md) - Dashboard
