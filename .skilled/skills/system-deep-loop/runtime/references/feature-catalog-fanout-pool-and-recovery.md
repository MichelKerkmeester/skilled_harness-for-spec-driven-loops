---
title: "runtime/: FAN-OUT"
description: "Feature catalog for the FAN-OUT category of the runtime skill."
version: 1.4.2.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "fan-out config schema"
  - "parseFanoutConfig"
  - "configure fanout executors"
  - "lineage executor schema"
  - "expand lineages label collision"
  - "fan-out worker pool"
  - "fanout-pool.cjs"
  - "run capped pool"
  - "concurrency-capped fanout"
  - "orchestration status ledger"
  - "fixed-rate overrun accounting"
  - "fixed-rate-overrun-accounting"
  - "fixed-rate overrun accounting runtime"
  - "fan-out fixed-rate overrun accounting"
  - "fan-out stall watchdog"
  - "fanout-stall-watchdog"
  - "fan-out stall watchdog runtime"
  - "fan-out fan-out stall watchdog"
  - "persisted-wait crash resume"
  - "persisted-wait-crash-resume"
  - "persisted-wait crash resume runtime"
  - "fan-out persisted-wait crash resume"
---

# runtime/: FAN-OUT

These entries cover the opt-in multi-executor fan-out layer: config schema extensions, the
concurrency-capped pool primitive, the CLI lineage driver, write-failure salvage, and the
cross-lineage merge. Together they generalize the manual multi-model pattern proven in the
packet-122 prototype into a first-class command-driven feature.

## Fan-out config schema

Adds `lineageExecutorSchema`, `fanoutConfigSchema`, `parseFanoutConfig`, and `expandLineages` on top of the existing single-executor config without modifying it.

Adds the opt-in multi-executor config representation above the existing `executorConfigSchema`.
Defines `lineageExecutorSchema` (executorConfigSchema extended with a dir-safe `label`
matching `/^[a-z0-9][a-z0-9-]*$/`, `count` int≥1 default 1, `iterations` int≥1|null default
null), `fanoutConfigSchema` (`executors[]` min 1, `concurrency` int≥1 default 2),
`parseFanoutConfig` (delegates each entry's executor subset to the existing
`parseExecutorConfig` — reuses all kind/model/flag rules — then enforces unique labels and
collision-safe count expansion), and `expandLineages` (count=1 keeps base label; count>1
yields `label-1…label-N`, each with count:1).

A lineage may set `priority` from 0 (most urgent) to 9, which the pool uses to pick among
queued lineages; an unset priority ranks as 5 while any queued lineage sets one. The fan-out
control shape adds two positive-integer durations: `priorityAgeUpMs` (default 600000), the wait
after which a queued lineage's rank drops by one, and `preemptGraceMs` (default 1800000), how
long a preempt request may stand before it expires. `parseFanoutConfig` passes both through,
and a manifest branch and its replicas carry `priority`.

### Why This Matters

Foundation for all fan-out dispatch. If this schema drifts, all downstream pool, CLI driver,
salvage, and merge primitives will receive malformed lineage descriptors.

### How It Works

Fully shipped in `executor-config.ts`. `parseFanoutConfig` validates uniqueness of declared
labels AND of expanded labels (e.g. a base label `x` with count:3 must not collide with
another declared label `x-2`). The optional `lineageId` field on
`RunAuditedExecutorCommandInput` and `buildExecutorAuditRecord` is a companion addition —
conditionally spread so records are byte-identical when absent (parity guaranteed).

### Implementation

| File | Role |
|---|---|
| `lib/deep-loop/executor-config.ts` | `lineageExecutorSchema` (~L294), `fanoutConfigSchema` (~L304), `parseFanoutConfig` (~L323), `expandLineages` (~L381) |
| `lib/deep-loop/executor-audit.ts` | Optional `lineageId` on `RunAuditedExecutorCommandInput` (~L106) and `buildExecutorAuditRecord` (~L491); conditional spread preserves byte-identical single-executor records |

### Validation And Tests

| File | Role |
|---|---|
| `tests/unit/executor-config.vitest.ts` | 9 fan-out tests added to the existing 27: happy path, unique-label enforcement, expanded-label collision detection, count expansion (label-1…label-N), per-entry kind validation reuse (cli-opencode requires model) |

### Related

- Catalog source: `feature-catalog-fanout-pool-and-recovery.md#fan-out-config-schema`
- Primary source files: `lib/deep-loop/executor-config.ts`, `lib/deep-loop/executor-audit.ts`
- [Fan-out worker pool](#fan-out-worker-pool)

## Fan-out worker pool

Concurrency-capped pool primitive with injected worker, never-throws per-item settlement, ordered results, and a JSONL status ledger.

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

### How It Works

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

### Implementation

| File | Role |
|---|---|
| `scripts/fanout-pool.cjs` | `runCappedPool`, `settleItem`, `buildPoolSummary`, `appendStatusLedger`, `writeOrchestrationSummary` |

### Validation And Tests

| File | Role |
|---|---|
| `tests/unit/fanout-pool.vitest.ts` | Concurrency cap respected under gated workers, single-failure isolation, all-fail summary flag, ordered results, `onEvent` ledger emission, empty pool |
| `tests/unit/fanout-pool.vitest.ts` | Refusal, width, priority and preempt: a `TypeError` naming `concurrency` before any worker runs, one item at a time when the width is unset, the configured width and the peak slots held and the mean in flight for a serial worker under a wider width, index order when no queued priority is set, the most urgent lineage starting first with its rank on the `started` event, an unset priority ranking 5, every aged rank flooring to 0 after nine age-up windows, a retried entry keeping its first enqueue time, an equal-rank tie broken by item index, a preempted attempt requeued with no retry spent and succeeding on its next turn, one lineage preempted twice counted once, a lineage rejected once its preempt requeues pass the cap, and a `preempted` row closing the attempt with no orphan and no retry charge |

### Related

- Catalog source: `feature-catalog-fanout-pool-and-recovery.md#fan-out-worker-pool`
- Primary source files: `scripts/fanout-pool.cjs`
- [Fan-out config schema](#fan-out-config-schema)
- [Fan-out CLI lineage driver](feature-catalog-fanout-run.md#fan-out-cli-lineage-driver)

## Fixed-rate overrun accounting

Records fixed-rate scheduling overruns without replaying missed slots or violating single-flight dispatch semantics.

This feature belongs to the fan-out group and is catalogued as F037 in the `runtime/` inventory.

### How It Works

`fanout-run.cjs` measures each slot with monotonic `process.hrtime`, persists `slotDurationMs`, derives clamped `skippedCount`, and the YAML schema declares both fields for persisted state readers.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `scripts/fanout-run.cjs` | Runtime | fixed-rate overrun accounting. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Integration | fixed-rate overrun accounting. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/fanout-run.vitest.ts` | Automated test | Primary regression coverage for Fixed-rate overrun accounting. |

### Related

- Primary sources: `scripts/fanout-run.cjs`, `.skilled/commands/deep/assets/deep-research.yaml`, `tests/unit/fanout-run.vitest.ts`
- [fanout](feature-catalog.md#fan-out) — Fan-out category

## Fan-out stall watchdog

Adds an opt-in fan-out stall watchdog that aborts and requeues lineages when pending lag crosses a configured ceiling.

This feature belongs to the fan-out group and is catalogued as F044 in the `runtime/` inventory.

### How It Works

`fanout-pool.cjs` accepts `lagCeilingMs` plus `lagCeilingAction:"abort-requeue"`, attaches abort handles per active slot, emits timeout failure-class ledger events, and leaves default pool behavior unchanged.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `scripts/fanout-pool.cjs` | Runtime | fanout stall watchdog. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/fanout-pool.vitest.ts` | Automated test | Primary regression coverage for Fan-out stall watchdog. |

### Related

- Primary sources: `scripts/fanout-pool.cjs`, `tests/unit/fanout-pool.vitest.ts`
- [fanout](feature-catalog.md#fan-out) — Fan-out category

## Persisted-wait crash resume

Persists a pre-dispatch wait checkpoint and resumes waiting state before dispatch after a crash restart.

This feature belongs to the fan-out group and is catalogued as F045 in the `runtime/` inventory.

### How It Works

`fanout-run.cjs` writes nullable `nextRunAt` and `remainingDelayMs` at the wait boundary, classifies `resume-waiting` before dispatch startup logic, and treats missing legacy fields as null safe defaults.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `scripts/fanout-run.cjs` | Runtime | persisted-wait crash resume. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Integration | persisted-wait crash resume. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/fanout-run.vitest.ts` | Automated test | Primary regression coverage for Persisted-wait crash resume. |

### Related

- Primary sources: `scripts/fanout-run.cjs`, `.skilled/commands/deep/assets/deep-research.yaml`, `tests/unit/fanout-run.vitest.ts`
- [fanout](feature-catalog.md#fan-out) — Fan-out category
