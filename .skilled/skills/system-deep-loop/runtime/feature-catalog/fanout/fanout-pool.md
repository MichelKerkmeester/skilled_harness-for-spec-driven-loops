---
title: "Fan-out worker pool"
description: "Concurrency-capped pool primitive with injected worker, never-throws per-item settlement, ordered results, and a JSONL status ledger."
trigger_phrases:
  - "fan-out worker pool"
  - "fanout-pool.cjs"
  - "run capped pool"
  - "concurrency-capped fanout"
  - "orchestration status ledger"
version: 1.4.2.0
---

# Fan-out worker pool

---

## 1. OVERVIEW

Pure pool primitive — the worker function is injected by the caller so this module is
agnostic to what work it is running. `runCappedPool` keeps at most `concurrency` promises
in flight at any time, settles every item individually with timing metadata, emits ledger
events via an optional `onEvent` callback, and returns ordered results regardless of
completion order. `settleItem` wraps each worker call in a try/catch so one rejection
never sinks the pool. `appendStatusLedger` and `writeOrchestrationSummary` generalize the
packet-122 orchestration-status.log/orchestration-summary.json pattern into reusable helpers.

### Why This Matters

Reusable concurrency primitive. Any future parallel workload in the deep-loop stack can use
this pool without reimplementing the concurrency cap, settlement contract, or ledger shape.

---

## 2. HOW IT WORKS

Fully shipped in `fanout-pool.cjs`. Pure CJS (no TSX bootstrap), no CLI entry point, exports
only. A `concurrency` that is set must be a finite positive integer; when it is not,
`runCappedPool` throws a `TypeError` naming `concurrency` and the received value before any
worker runs. An unset value runs one item at a time. The results array is pre-sized to
preserve index order. `all_failed` is true only when every item fails — callers check this
before writing a partial summary.

The summary carries a `concurrency` block: `configured`, the width the pool ran at,
`observed_peak`, the most workers in flight at once, and `mean_in_flight`, the time-weighted
mean occupancy over the run, so a slot held for a moment by a skipped item still shows.
`orchestration-summary.json` carries the same block; a stopped run records `configured` only.

A queued item may carry a `priority` from 0 (most urgent) to 9. When any queued item sets
one, `pump` starts the entry with the lowest effective rank, where the rank drops by one for
each full `priorityAgeUpMs` waited since the item's first enqueue and floors at 0; ties fall
to index order and a retry keeps its first enqueue time. An unset priority ranks as 5 while
any queued item has one. The queue is fixed at pool start, so aging cannot reorder entries
until ranks floor to 0, where index order decides; with no priority set the start order is
plain index order.

The pool also learns a `preempted` outcome: a worker result that reports it is not counted
failed, keeps its retry count and is requeued with no retry charge, so the item runs again on
its next turn. A `preempted` ledger row closes the attempt for the readers that decide
orphans and retries.

An optional lag-ceiling stall detector watches for a hung worker rather than queue
backpressure. The lag metric is time-since-last-completion-while-work-is-pending, tracked
through `lastProgressAtMs` and reset on every settlement, so a healthy fan-out wider than its
concurrency keeps the clock reset and the gauge stays silent. When `lagCeilingMs > 0` and the
oldest-pending lag reaches the ceiling, the pool emits a single `lag_ceiling_exceeded` event
carrying `metric: 'time_since_last_completion'`. The committed `lagCeilingMs` default is 0
(disabled), so the gauge is opt-in. The recommended production value is 120000ms.

---

## 3. SOURCE FILES

### Implementation

| File | Role |
|---|---|
| `scripts/fanout-pool.cjs` | `runCappedPool`, `settleItem`, `buildPoolSummary`, `appendStatusLedger`, `writeOrchestrationSummary` |

### Validation

| File | Role |
|---|---|
| `tests/unit/fanout-pool.vitest.ts` | Concurrency cap respected under gated workers, single-failure isolation, all-fail summary flag, ordered results, `onEvent` ledger emission, empty pool |
| `tests/unit/fanout-pool.vitest.ts` | Refusal, width, priority and preempt: a `TypeError` naming `concurrency` before any worker runs, one item at a time when the width is unset, the configured width and the peak slots held and the mean in flight for a serial worker under a wider width, index order when no queued priority is set, the most urgent lineage starting first with its rank on the `started` event, an unset priority ranking 5, every aged rank flooring to 0 after nine age-up windows, a retried entry keeping its first enqueue time, an equal-rank tie broken by item index, a preempted attempt requeued with no retry spent and succeeding on its next turn, one lineage preempted twice counted once, a lineage rejected once its preempt requeues pass the cap, and a `preempted` row closing the attempt with no orphan and no retry charge |

---

## 4. SOURCE METADATA

- Group: Fan-Out
- Catalog source: `feature-catalog/fanout/fanout-pool.md`
- Primary source files: `scripts/fanout-pool.cjs`
Related references:
- [fanout-config-schema.md](../../feature-catalog/fanout/fanout-config-schema.md) — Fan-out config schema
- [fanout-run.md](../../feature-catalog/fanout/fanout-run.md) — Fan-out CLI lineage driver
