---
title: "DLR-024 -- Fan-out worker pool concurrency cap"
description: "Validate runCappedPool refuses a width that cannot be a concurrency, records the configured width, observed peak and mean in flight, starts the lowest aged priority first, requeues a preempted attempt without a retry, isolates per-item failures, returns ordered results, emits ledger events, and reports all_failed when every item fails."
version: 1.4.5.0
---

# DLR-024 -- Fan-out worker pool concurrency cap

This document captures the validation contract, execution flow, and metadata for `DLR-024`.

---

## 1. OVERVIEW

Validates the concurrency-capped pool primitive in `fanout-pool.cjs`.

### Why This Matters

Reusable primitive used by `fanout-run.cjs`. If the cap is not enforced, all CLI lineages
spawn simultaneously and exhaust system resources. If a single failure sinks the pool, one
weak executor cancels all other lineages. A width the pool quietly narrows to one spends a
whole run at a fraction of the parallelism the caller asked for, and a summary that omits the
width leaves a reader unable to tell the two apart. Plain index order hands the widest slots to
whichever lineage sits first, and a paused lineage charged a retry pays for work it never got
to do.

---

## 2. SCENARIO CONTRACT

- Objective: Confirm `runCappedPool` refuses a width that cannot be a concurrency, records the configured width, observed peak and mean in flight, starts the lowest aged priority first while one is set, requeues a preempted attempt without spending a retry, isolates failures, preserves result order, and emits JSONL ledger events.
- Layer partition: pool primitive.
- Real user request: `Validate the fan-out worker pool and confirm its 56 cases pass and match the documented concurrency, width, priority, preemption and isolation contracts.`
- Expected signals: Gated-worker test confirms `maxActive()` ≤ concurrency; a width of 0, -1, 2.5, NaN or `"3"` throws a `TypeError` naming `concurrency` and the received value with no worker call, while an unset width runs one item at a time; the summary carries `concurrency.configured`, `concurrency.observed_peak` and `concurrency.mean_in_flight`, with width 3 over 2 items giving peak 2, one item under width 4 giving peak 1 and a mean near 1, and an empty pool giving peak 0; priorities `[5, 0, 5]` under width 1 start index 1 first and every `started` event carries its `priority` and `effective_rank`, an unset priority ranks as 5 beside a set one, nine age-up windows floor every rank to 0 so index order decides, a retry keeps its first enqueue time and an equal rank falls to the lower index; a worker result `{ preempted: true }` emits one `preempted` event with `terminal: false`, writes no `retry_scheduled` event and settles `fulfilled` with `retry_attempts` 0 on its next turn; `all_failed` flag is true only when every item fails; results array preserves index order.
- Pass/fail: PASS only if all 56 cases in `tests/unit/fanout-pool.vitest.ts` pass with EXIT 0 and source inspection confirms the refusal, the width block, the aged rank pick and the preempt requeue; FAIL otherwise.

---

## 3. TEST EXECUTION

### Prerequisites

- Working directory is repository root.
- `scripts/fanout-pool.cjs` present.

### Prompt

- Prompt: `Validate the fan-out worker pool and confirm its 56 cases pass and match the documented concurrency, width, priority, preemption and isolation contracts.`

### Commands

1. Inspect `scripts/fanout-pool.cjs` — confirm `normalizeConcurrency` refuses a set width that is not a finite positive integer with a `TypeError` naming `concurrency` and the received value (`NaN` rendered as `NaN`), returns 1 when the value is unset, and pre-sizes the results array.
2. `bash: cd .skilled/skills/system-deep-loop/runtime && npx vitest run tests/unit/fanout-pool.vitest.ts -t "refuses a concurrency that cannot be a width|runs one item at a time when no concurrency is set"`. Confirm both selected cases pass: the first refuses 0, -1, 2.5, NaN and `"3"` before any worker call, and the second starts one item at a time with `maxActive()` 1.
3. Inspect `buildPoolSummary` — confirm the summary carries `concurrency` with `configured`, `observed_peak` and `mean_in_flight`, the last computed as the slot-time integral over the pool wall time, plus `preempted` counting distinct lineages rather than preempt events.
4. `bash: cd .skilled/skills/system-deep-loop/runtime && npx vitest run tests/unit/fanout-pool.vitest.ts -t "records the configured width|records peak 1|resolves an empty pool"`. Confirm the three width cases: width 3 over 2 items gives `configured` 3 and `observed_peak` 2, one item under width 4 gives peak 1 and a mean near 1, and an empty pool gives peak 0 with the exact summary key set.
5. Inspect `pickQueuedIndex` and `effectivePriorityRank` — confirm the plain `queue.shift()` path while no queued entry sets a priority, that the lowest effective rank wins, that the rank drops by one for each full `ageUpMs` (default 600000) waited since the entry's first enqueue and floors at 0, that an equal rank falls to the lower item index and that an unset priority ranks as 5.
6. `bash: cd .skilled/skills/system-deep-loop/runtime && npx vitest run tests/unit/fanout-pool.vitest.ts -t "starts lineages in index order|starts the most urgent lineage first|ranks an unset priority as 5|floors every aged rank|keeps the first enqueue time|breaks an equal-rank tie"`. Confirm every selected case passes: index order with no priority set, priorities `[5, 0, 5]` under width 1 starting index 1 first with each `started` event tagged, an unset priority ranked beside a set one, nine age-up windows flooring every rank to 0, a retry keeping its first enqueue time and an equal-rank tie falling to the lower index.
7. Inspect `handleSettledResult` — confirm an output `{ preempted: true }` is not counted failed, leaves the retry count untouched, emits one `preempted` event with `terminal: false` and requeues the index, and that three requeues are followed by a rejected settlement on the fourth attempt, once the requeues pass `MAX_PREEMPT_REQUEUES`.
8. `bash: cd .skilled/skills/system-deep-loop/runtime && npx vitest run tests/unit/fanout-pool.vitest.ts -t "requeues a preempted attempt|counts one lineage preempted twice|settles a lineage rejected once its preempt requeues|treats a preempted row as closing"`. Confirm every selected case passes: a preempted attempt settles `fulfilled` on its next turn with no `retry_scheduled` event and `preempted` 1 in the summary, two preempts of one lineage count once, the requeue cap rejects the item, and a ledger ending in `preempted` reads as closed with no orphan and no retry charge.
9. `bash: cd .skilled/skills/system-deep-loop/runtime && npx vitest run tests/unit/fanout-pool.vitest.ts`. Confirm the whole file passes with `Tests  56 passed (56)`, `Test Files  1 passed (1)` and 0 failed, including the cap case (`maxActive()` ≤ concurrency), the failure-isolation case, the ordered-results case, the `all_failed` case and the ledger-emission case.

### Expected Outcome

56/56 pass. A width that cannot be a concurrency is refused before any worker runs, and an unset width runs one item at a time. The summary reports the configured width, the observed peak and the mean in flight. The pick starts the lowest aged rank first and falls back to index order when no priority is set. A preempted attempt is requeued with its retry count intact and settles on its next turn while the summary counts it outside `failed`. The cap is respected, one rejection does not sink the pool, ordered results are preserved, `all_failed` is correct and `onEvent` receives the started, completed and failed events.

### Evidence

- Source excerpts from `scripts/fanout-pool.cjs` showing the anchors named in the commands above, read from the current files rather than recalled.
- Captured stdout and exit status for every command run in this section.
- The refusal message and the summary `concurrency` block captured from the step 2 and step 4 runs, and one `started` event from the step 6 run showing its `priority` and `effective_rank`.
- Output from `tests/unit/fanout-pool.vitest.ts` naming the assertions that carry the expected signals.
- A triage note for any non-PASS outcome that names which expected signal was absent or contradicted.

### Failure Triage

- Concurrency cap exceeded: `maxActive()` > configured cap.
- Refusal not thrown: a run with width 0, -1, 2.5, NaN or `"3"` returns a summary instead of a `TypeError`, so a serial run nobody asked for runs to completion.
- Width block absent or peak wrong: `concurrency.configured` missing from the summary, or `observed_peak` equal to the configured width on a two-item run, which means the peak was read from configuration rather than from held slots.
- Pick out of rank order: a `started` row whose `effective_rank` is above another queued entry's, or index order used while an entry sets a priority, so the plain queue path ran with priorities present.
- Preempted attempt charged a retry: a `retry_scheduled` event, or `retry_attempts` above 0, after a `{ preempted: true }` result.
- One rejection propagates to pool promise: entire pool rejects instead of settling individually.
- Results out of order: index not preserved across async completions.

---

## 4. SOURCE FILES

### Implementation

| File | Role |
|---|---|
| `scripts/fanout-pool.cjs` | `runCappedPool`, `settleItem`, `buildPoolSummary`, `appendStatusLedger`, `writeOrchestrationSummary` |

### Validation

| File | Role |
|---|---|
| `tests/unit/fanout-pool.vitest.ts` | 56 unit tests: refusal, width block, priority pick, preempt requeue, concurrency cap under gated workers, single-failure isolation, all-failed summary flag, ordered results, `onEvent` ledger emission, empty pool |

---

## 5. SOURCE METADATA

- Group: Fan-Out
- Playbook ID: DLR-024
- Feature catalog entry: `references/feature-catalog/features--fanout-results-and-recovery.md#fan-out-worker-pool`
- Scenario file path: `manual-testing-playbook/fanout/fanout-pool-concurrency-cap.md`
- Canonical root source: `manual-testing-playbook/manual-testing-playbook.md`
- Expected verdict mode: GREEN when all 56 cases pass and source anchors agree
- Wall-time estimate: 5-10 min
