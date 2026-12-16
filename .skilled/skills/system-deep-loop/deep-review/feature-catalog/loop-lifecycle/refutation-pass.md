---
title: "Refutation pass"
description: "Dispatches one bounded extra iteration before a clean provisional verdict locks, hunting for a P0 or P1 the earlier rounds ruled out too early."
trigger_phrases:
  - "refutation pass"
  - "step_refutation_pass"
  - "kind: refutation"
  - "no-refutation"
  - "deep_review.refutation_pass"
version: 1.0.0.0
---

# Refutation pass

## 1. OVERVIEW

Dispatches one bounded extra iteration before a clean provisional verdict locks, hunting for a P0 or P1 the earlier rounds ruled out too early.

The pass is the one challenge a presumed-clean verdict gets before the verdict is committed. A review that found nothing is exactly the result a missed blocker hides behind, so the run spends one more iteration trying to contradict its own provisional PASS or CONDITIONAL instead of trusting the rounds that produced it.

---

## 2. HOW IT WORKS

### Admission

`step_refutation_pass` sits between `step_adversarial_selfcheck` and `step_derive_verdict`. On a single-executor run it refreshes the registry, reads the provisional verdict from `review-verdict.cjs`, and on PASS or CONDITIONAL dispatches exactly one iteration in one dimension with the same `config.executor.timeoutSeconds` as any iteration. The pass hunts for a P0 or P1 the earlier rounds ruled out too early; it never opens a new dimension and never widens the review target.

### Dimension Focus

The dimension is the refutation focus the registry carries in `dimensionYield.refutationFocus`, the one with the highest share of refuted plus abstained checks among its P0 and P1 claims, with ties and an empty yield broken by the canonical order. When the registry carries no yield or an empty focus, the pass takes the first canonical dimension present in `reviewDimensions`, in the order correctness, security, traceability and maintainability, and falls back to `correctness`, so a custom dimension never leads the pass.

### Recording And Skips

The pass records a `deep_review.refutation_pass` event with `dimension`, `outcome` (`none-found` or `finding-raised` when it ran, `skipped` when it did not), `findingIds` and `reason`, and the reducer projects the latest event onto the findings registry as `refutationPass`. Its iteration row carries `kind: refutation`, and `convergence.cjs` leaves that row out of `orderedIterationRecords`, the stuck count, the consecutive-failure count and the coverage signals, so an extend or resume never counts the pass as a loop iteration or a coverage claim. Any P0 or P1 the pass raises passes the typed packet check and the self-check before `step_derive_verdict` reads the refreshed registry.

A provisional FAIL, a zero-iteration run and `--no-refutation` each append a `skipped` event with its reason and dispatch nothing; an iteration that times out or fails is recorded as a skipped pass, never as `none-found`, and is not retried. A fan-out root skips the step and states it in the report only, because the root has no state log before closeout, and a dry run halts at the self-check's state-mutation boundary before the step.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/commands/deep/assets/deep-review.yaml` | Command workflow | Defines `step_refutation_pass`, its provisional-verdict branches and the event heredoc. |
| `.skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs` | Script | Projects the latest event onto the registry as `refutationPass` and names the refutation focus in `dimensionYield`. |
| `.skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs` | Script | Leaves a `kind: refutation` row out of the iteration order, the stuck count, the failure count and the coverage signals. |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-review-ledger-schema/deep-review-ledger-schema.ts` | Schema | Declares the `deep_review.refutation_pass` payload and its outcome enum. |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-review-reducers/deep-review-reducer.ts` | Shared | Routes the stem and folds the event without changing the projected state. |
| `.skilled/skills/system-deep-loop/deep-review/assets/prompt-pack-iteration.md.tmpl` | Asset | Carries the REFUTATION PASS instruction the dispatched iteration runs. |
| `.skilled/skills/system-deep-loop/deep-review/references/protocol/loop-protocol.md` | Protocol | Defines the step, its skips and the event fields. |
| `.skilled/skills/system-deep-loop/deep-review/references/state/state-format.md` | Schema | Defines the event payload and the `kind: refutation` iteration marker. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/tests/unit/refutation-pass-yaml-contract.vitest.ts` | Vitest | Step placement, PASS and CONDITIONAL dispatch, the FAIL, zero-iteration and `--no-refutation` skips, the report-only fan-out skip and the focus fallback. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-state-reducer.vitest.ts` | Vitest | Folds `finding-raised`, which turns PASS into CONDITIONAL, and `none-found`, which leaves PASS standing. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/stop-decision.vitest.ts` | Vitest | A refutation row leaves the stuck count and the consecutive-failure count unchanged. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-reducers.vitest.ts` | Vitest | Folds the event without a throw. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-ledger-schema.vitest.ts` | Vitest | Accepts a valid payload and rejects an unknown outcome. |

---

## 4. SOURCE METADATA

- Group: Loop lifecycle
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `loop-lifecycle/refutation-pass.md`

Related references:
- [convergence-check.md](convergence-check.md) - Convergence check
- [synthesis.md](synthesis.md) - Synthesis
