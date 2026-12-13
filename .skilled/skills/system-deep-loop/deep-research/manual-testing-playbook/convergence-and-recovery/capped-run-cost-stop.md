---
title: "DR-079 -- Capped run stops with maxCostReached"
description: "This scenario validates that a research run with `maxCostUsd` refuses its next dispatch once a settled provider cost reaches the cap, that a cost the provider never reported blocks the run as unknown instead of free, and that a cap set on the native executor is refused before the first admit, for `DR-079`."
version: 1.16.15.0
---

# DR-079 -- Capped run stops with maxCostReached

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors, and metadata for `DR-079`.

---

## 1. OVERVIEW

This scenario validates the run cost cap end to end: the guard that refuses a cap the executor cannot report, the admit that denies the next dispatch, and the settle that names what the iteration spent.

### Why This Matters

`maxIterations` and `maxDurationMinutes` bound a single-executor research run in iterations and minutes, not in money. A cap that stops one iteration late still holds a spend ceiling. A cap that reads an unreported cost as zero does not, because the run keeps dispatching while its ledger says it spent nothing. The operator has to see the refusal reason, the settled cost and the remaining budget together before trusting an overnight run to a dollar figure.

---

## 2. SCENARIO CONTRACT

Operators run the cost CLI against a probe artifact directory, then read the workflow steps that bind the stop and the stop reason enum that names it.

- Objective: Confirm that a settled provider cost at or above `maxCostUsd` denies the next admit with `maxCostReached`, that a null or zero cost settles as unknown and denies with `costUnknown`, and that a cap on the native executor is refused before the first admit opens a ledger.
- Real user request: `I put a dollar cap on my overnight research run. If it spends the cap, will it really stop, and can I see what it spent?`
- Prompt: `Check that a research run with maxCostUsd refuses its next dispatch once a settled provider cost reaches the cap, that a cost the provider never reported blocks the run as unknown instead of free, and that a cap set on the native executor is refused before the first admit. Return a PASS or FAIL verdict with the reason.`
- Expected execution process: Read the guard, run the over-cap probe consisting of one admit, one settle and the next admit, repeat the probe with no cost log, then read the admit and settle steps and the synthesis stop reason rule.
- Expected signals: The first admit is granted with a reservation id. The settle reports the provider cost it read and zero remaining. The next admit is denied with `maxCostReached` and `budget_exhausted`. A probe with no `.out` log settles `unknown_usage` with a null cost and denies the next admit with `costUnknown`. `maxCostReached` is the last member of the stop reason enum. The workflow skips to `phase_synthesis` on that denial instead of ending the run.
- Desired user-visible outcome: The user is told the run stopped because the cap was reached, what the crossing iteration spent, and that the partial findings are still synthesized.
- Pass/fail: PASS if the over-cap probe denies with `maxCostReached`, the unknown-cost probe denies with `costUnknown`, the settled cost matches the provider log, and the workflow binds the stop to synthesis; FAIL if a denied run dispatches, a null or zero cost settles as spend, or the stop reason is re-derived from state rows.

---

## 3. TEST EXECUTION

### Prerequisites

- Working directory is the repository root.
- The probe writes only under `/tmp/dr-cost-cap` and `/tmp/dr-cost-unknown`, so no run folder is touched.
- The runtime suites are installed under `.skilled/skills/system-deep-loop/runtime`, needed by command 9.

### Prompt

- Prompt: `Check that a research run with maxCostUsd refuses its next dispatch once a settled provider cost reaches the cap, that a cost the provider never reported blocks the run as unknown instead of free, and that a cap set on the native executor is refused before the first admit. Return a PASS or FAIL verdict with the reason.`

### Commands

1. `rg -n -A 15 "step_reject_native_max_cost" .skilled/commands/deep/assets/deep-research.yaml`
2. `mkdir -p /tmp/dr-cost-cap/iterations && printf '%s\n' '{"type":"result","total_cost_usd":1.2}' > /tmp/dr-cost-cap/iterations/iteration-001.out`
3. `node .skilled/skills/system-deep-loop/runtime/scripts/cost-budget.cjs admit --artifact-dir /tmp/dr-cost-cap --max-cost-usd 1.00 --iteration 1`
4. `node .skilled/skills/system-deep-loop/runtime/scripts/cost-budget.cjs settle --artifact-dir /tmp/dr-cost-cap --max-cost-usd 1.00 --iteration 1`
5. `node .skilled/skills/system-deep-loop/runtime/scripts/cost-budget.cjs admit --artifact-dir /tmp/dr-cost-cap --max-cost-usd 1.00 --iteration 2`
6. `mkdir -p /tmp/dr-cost-unknown/iterations && node .skilled/skills/system-deep-loop/runtime/scripts/cost-budget.cjs admit --artifact-dir /tmp/dr-cost-unknown --max-cost-usd 1.00 --iteration 1 && node .skilled/skills/system-deep-loop/runtime/scripts/cost-budget.cjs settle --artifact-dir /tmp/dr-cost-unknown --max-cost-usd 1.00 --iteration 1 && node .skilled/skills/system-deep-loop/runtime/scripts/cost-budget.cjs admit --artifact-dir /tmp/dr-cost-unknown --max-cost-usd 1.00 --iteration 2`
7. `rg -n "step_check_max_cost|step_settle_iteration_cost|maxCostReached from step_check_max_cost" .skilled/commands/deep/assets/deep-research.yaml`
8. `rg -n "maxCostReached" .skilled/skills/system-deep-loop/runtime/lib/deep-loop/lifecycle-taxonomy.cjs`
9. `.skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest run --config .skilled/skills/system-deep-loop/runtime/vitest.config.ts .skilled/skills/system-deep-loop/runtime/tests/unit/run-cost-budget.vitest.ts .skilled/skills/system-deep-loop/runtime/tests/unit/lifecycle-taxonomy.vitest.ts --no-coverage`

### Expected

Command 1 prints the guard step, its skip condition for the native executor, `halt: true`, the `FAIL` status and the message that names `maxCostUsd`, so a cap the native executor cannot measure is refused rather than treated as spend the run made. Command 3 prints `"allowed":true`, `"reason":"granted"`, `"reservationId":"admit-g1-i1"` and `"remainingCostUsd":1`. Command 4 prints `"status":"anomaly"`, `"budgetReason":"actual_exceeds_reservation"`, `"costUsd":1.2`, `"costUnknown":false` and `"remainingCostUsd":0`. Command 5 prints `"allowed":false`, `"reason":"maxCostReached"`, `"budgetReason":"budget_exhausted"` and `"remainingCostUsd":0`. Command 6 prints three JSON lines: a granted admit, a settle with `"status":"unknown_usage"`, `"costUsd":null` and `"costUnknown":true`, and an admit with `"reason":"costUnknown"` and `"costUnknown":true`. Command 7 prints the admit step, the settle step and the synthesis rule line that binds `maxCostReached from step_check_max_cost`, and reading the admit step shows the denial that sets the stop reason and skips to `phase_synthesis`. Command 8 prints `maxCostReached` as the last member of both the stop reason map and the `LoopStopReasonValue` typedef. Command 9 exits 0 with no failed test.

### Evidence

- The JSON line each of commands 3, 4, 5 and 6 printed, with the exit status of each.
- The `rg` matches from commands 1, 7 and 8, read from the current source.
- The vitest summary line from command 9.

### Pass / Fail

- **Pass**: The over-cap probe denies the second admit with `maxCostReached` and reports the cost the log carried, the unknown-cost probe denies with `costUnknown` and a null cost, the guard names the field it refuses, and the workflow keeps the run bound for synthesis.
- **Fail**: A denied run still dispatches, a cost that was never reported settles as spend, the stop reason is re-derived from a state row, or the run ends without synthesizing its partial findings.

### Failure Triage

- A second admit that is granted: read `remainingCostUsd` from the settle line. A remaining value above zero means the settle did not commit the cost, so check that the iteration's `.out` file name matches `iteration-001.out` and carries a `step_finish` part cost or a `result` total.
- A settle that reports `reservation_conflict`: the iteration was never admitted, and the ledger has no reservation to settle. Run the admit for that iteration first.
- A zero that settles as spend: check the settle step's note and the CLI's `readIterationProviderCostUsd` call, which turns an exactly zero total into a null receipt.
- A stop that never reaches synthesis: check the denial branch's `skip_to` and the synthesis stop reason rule, which binds `maxCostReached` from the admit step rather than from a state row.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| `manual-testing-playbook.md` | Root directory page and scenario summary |
| `../../feature-catalog/state-management/config-management.md` | Feature-catalog entry for the run config fields, including the cap and the two retry ceilings |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/commands/deep/assets/deep-research.yaml` | The native-executor guard, the admit step, the settle step and the synthesis stop reason rule |
| `.skilled/skills/system-deep-loop/runtime/scripts/cost-budget.cjs` | The `admit` and `settle` CLI, the provider cost read and the all-attempts log rule |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/run-cost-budget.ts` | The ledger wrapper: the admit denial reasons, the settle statuses and the generation-open path |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/lifecycle-taxonomy.cjs` | The stop reason enum that carries `maxCostReached` |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/run-cost-budget.vitest.ts` | The overrun, unknown-cost, exact-cap and cap-change cases |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/lifecycle-taxonomy.vitest.ts` | The exact stop reason list ending in `maxCostReached` |

---

## 5. SOURCE METADATA

- Group: CONVERGENCE AND RECOVERY
- Playbook ID: DR-079
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `convergence-and-recovery/capped-run-cost-stop.md`
- Feature catalog status: `feature-catalog/state-management/config-management.md` names the cost cap and the two retry ceilings among the run config fields.
