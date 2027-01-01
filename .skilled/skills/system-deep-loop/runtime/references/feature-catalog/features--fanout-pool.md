---
title: "runtime/: Fanout pool"
description: "Feature catalog for the fan-out pool and scheduling."
version: 1.9.6.0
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

# runtime/: Fanout pool

[All features](feature-catalog.md) · [Fan-out config schema](#fan-out-config-schema) · [Fan-out worker pool](#fan-out-worker-pool) · [Fixed-rate overrun accounting](#fixed-rate-overrun-accounting) · [Fan-out stall watchdog](#fan-out-stall-watchdog) · [Persisted-wait crash resume](#persisted-wait-crash-resume)

---

## Fan-out config schema

Defines the opt-in multi-executor config and validates it into lineage descriptors for the pool and the CLI driver. Fully shipped in `executor-config.ts`.

### How it works

- `lineageExecutorSchema` extends `executorConfigSchema` with a dir-safe `label` matching `/^[a-z0-9][a-z0-9-]*$/`, `count` int≥1 default 1, and `iterations` int≥1|null default null.
- `fanoutConfigSchema` takes `executors[]` min 1 and `concurrency` int≥1 default 2.
- `parseFanoutConfig` delegates each entry's executor subset to the existing `parseExecutorConfig`, reusing all kind/model/flag rules. It then enforces unique labels and collision-safe count expansion.
- `expandLineages` keeps the base label when count is 1 and yields `label-1…label-N` when count is above 1, each with count:1.
- `parseFanoutConfig` validates uniqueness of declared labels and of expanded labels. A base label `x` with count:3 must not collide with another declared label `x-2`.
- A lineage may set `priority` from 0 (most urgent) to 9, which the pool uses to pick among queued lineages. An unset priority ranks as 5 while any queued lineage sets one.
- The fan-out control shape adds two positive-integer durations. `priorityAgeUpMs` (default 600000) is the wait after which a queued lineage's rank drops by one. `preemptGraceMs` (default 1800000) is how long a preempt request may stand before it expires. `parseFanoutConfig` passes both through, and a manifest branch and its replicas carry `priority`.
- The optional `lineageId` field on `RunAuditedExecutorCommandInput` and `buildExecutorAuditRecord` is a companion addition. It is conditionally spread so records are byte-identical when absent (parity guaranteed).
- Foundation for all fan-out dispatch. If this schema drifts, all downstream pool, CLI driver, salvage and merge primitives will receive malformed lineage descriptors.

### Limits

- The existing single-executor `executorConfigSchema` is not modified. The fan-out representation sits above it.

### Source

| File | Type | Role |
|---|---|---|
| `lib/deep-loop/executor-config.ts` | Code | `lineageExecutorSchema` (~L294), `fanoutConfigSchema` (~L304), `parseFanoutConfig` (~L323), `expandLineages` (~L381) |
| `lib/deep-loop/executor-audit.ts` | Code | Optional `lineageId` on `RunAuditedExecutorCommandInput` (~L106) and `buildExecutorAuditRecord` (~L491). Conditional spread preserves byte-identical single-executor records |
| `tests/unit/executor-config.vitest.ts` | Test | 9 fan-out tests added to the existing 27: happy path, unique-label enforcement, expanded-label collision detection, count expansion (label-1…label-N), per-entry kind validation reuse (cli-opencode requires model) |
| `manual-testing-playbook/fanout/fanout-config-schema.md` | Playbook | DLR-023: validates `parseFanoutConfig` and `expandLineages`, unique-label enforcement, collision detection, count expansion and `lineageId` byte-identity when absent |
| `.skilled/skills/system-deep-loop/runtime/manual-testing-playbook/fanout/artifact-dir-override-parity.md` | Playbook | Scenario that names this feature |

### Related

- [Fan-out worker pool](#fan-out-worker-pool)

---

## Fan-out worker pool

Runs work items with at most `concurrency` promises in flight. The worker function is injected by the caller, so any parallel workload in the deep-loop stack can use the pool without reimplementing the concurrency cap, settlement contract or ledger shape.

### How it works

#### Settlement and results

- `runCappedPool` keeps at most `concurrency` promises in flight, settles every item individually with timing metadata, emits ledger events via an optional `onEvent` callback, and returns ordered results regardless of completion order.
- `settleItem` wraps each worker call in a try/catch so one rejection never sinks the pool.
- `appendStatusLedger` and `writeOrchestrationSummary` generalize the packet-122 orchestration-status.log/orchestration-summary.json pattern into reusable helpers.
- A `concurrency` that is set must be a finite positive integer. When it is not, `runCappedPool` throws a `TypeError` naming `concurrency` and the received value before any worker runs. An unset value runs one item at a time.
- The results array is pre-sized to preserve index order. `all_failed` is true only when every item fails, and callers check this before writing a partial summary.
- The summary carries a `concurrency` block: `configured`, the width the pool ran at, `observed_peak`, the most workers in flight at once, and `mean_in_flight`, the time-weighted mean occupancy over the run, so a slot held for a moment by a skipped item still shows. `orchestration-summary.json` carries the same block, and a stopped run records `configured` only.

#### Priority and preemption

- A queued item may carry a `priority` from 0 (most urgent) to 9. When any queued item sets one, `pump` starts the entry with the lowest effective rank. The rank drops by one for each full `priorityAgeUpMs` waited since the item's first enqueue and floors at 0. Ties fall to index order and a retry keeps its first enqueue time. An unset priority ranks as 5 while any queued item has one.
- The queue is fixed at pool start, so aging cannot reorder entries until ranks floor to 0, where index order decides. With no priority set the start order is plain index order.
- The pool also learns a `preempted` outcome. A worker result that reports it is not counted failed, keeps its retry count and is requeued with no retry charge, so the item runs again on its next turn. A `preempted` ledger row closes the attempt for the readers that decide orphans and retries.

#### Stall detection

- An optional lag-ceiling stall detector watches for a hung worker rather than queue backpressure. The lag metric is time-since-last-completion-while-work-is-pending, tracked through `lastProgressAtMs` and reset on every settlement, so a healthy fan-out wider than its concurrency keeps the clock reset and the gauge stays silent.
- When `lagCeilingMs > 0` and the oldest-pending lag reaches the ceiling, the pool emits a single `lag_ceiling_exceeded` event carrying `metric: 'time_since_last_completion'`. The recommended production value is 120000ms.

### Limits

- No CLI entry point. Fully shipped in `fanout-pool.cjs` as pure CJS (no TSX bootstrap), exports only.
- The stall gauge is opt-in. The committed `lagCeilingMs` default is 0 (disabled).

### Source

| File | Type | Role |
|---|---|---|
| `scripts/fanout-pool.cjs` | Code | `runCappedPool`, `settleItem`, `buildPoolSummary`, `appendStatusLedger`, `writeOrchestrationSummary` |
| `tests/unit/fanout-pool.vitest.ts` | Test | Concurrency cap respected under gated workers, single-failure isolation, all-fail summary flag, ordered results, `onEvent` ledger emission, empty pool |
| `tests/unit/fanout-pool.vitest.ts` | Test | Refusal, width, priority and preempt. A `TypeError` naming `concurrency` before any worker runs, one item at a time when the width is unset, the configured width and the peak slots held and the mean in flight for a serial worker under a wider width, index order when no queued priority is set, the most urgent lineage starting first with its rank on the `started` event, an unset priority ranking 5, every aged rank flooring to 0 after nine age-up windows, a retried entry keeping its first enqueue time, an equal-rank tie broken by item index, a preempted attempt requeued with no retry spent and succeeding on its next turn, one lineage preempted twice counted once, a lineage rejected once its preempt requeues pass the cap and a `preempted` row closing the attempt with no orphan and no retry charge |
| `manual-testing-playbook/fanout/fanout-pool-concurrency-cap.md` | Playbook | DLR-024: validates the concurrency cap, the width refusal, priority order, preempt requeue with no retry charge, per-item failure isolation and ordered results |

### Related

- [Fan-out config schema](#fan-out-config-schema)
- [Fan-out CLI lineage driver](features--fanout-run.md#fan-out-cli-lineage-driver)

---

## Fixed-rate overrun accounting

Keeps a fixed-rate fan-out schedule honest when a slot overruns. Missed slots are counted, not replayed, and single-flight dispatch semantics stay intact. It belongs to the fan-out group and is catalogued as F037 in the `runtime/` inventory.

### How it works

- `fanout-run.cjs` measures each slot with monotonic `process.hrtime`, persists `slotDurationMs`, and derives clamped `skippedCount`.
- The schema in `.skilled/commands/deep/assets/deep-research.yaml` declares both fields for persisted state readers.
- The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Source

| File | Type | Role |
|---|---|---|
| `scripts/fanout-run.cjs` | Code | Measures each slot with monotonic `process.hrtime`, persists `slotDurationMs` and derives clamped `skippedCount` |
| `.skilled/commands/deep/assets/deep-research.yaml` | Config | Declares `slotDurationMs` and `skippedCount` for persisted state readers |
| `tests/unit/fanout-run.vitest.ts` | Test | Covers `slotDurationMs` and clamped `skippedCount` on completed dispatch slots |
| `manual-testing-playbook/fanout/fixed-rate-overrun-accounting.md` | Playbook | DLR-039: confirms the overrun accounting behaves as documented against its implementation and tests |

### Related

- [Fan-out category](feature-catalog.md#fan-out)

---

## Fan-out stall watchdog

Watches pending lag in a fan-out and acts when a worker hangs. It aborts and requeues lineages once lag crosses the configured ceiling. Opt-in. It belongs to the fan-out group and is catalogued as F044 in the `runtime/` inventory.

### How it works

- `fanout-pool.cjs` accepts `lagCeilingMs` plus `lagCeilingAction:"abort-requeue"`, attaches abort handles per active slot, and emits timeout failure-class ledger events.
- The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Limits

- Opt-in. Default pool behavior is unchanged.

### Source

| File | Type | Role |
|---|---|---|
| `scripts/fanout-pool.cjs` | Code | Accepts `lagCeilingMs` plus `lagCeilingAction:"abort-requeue"`, attaches abort handles per active slot and emits timeout failure-class ledger events |
| `tests/unit/fanout-pool.vitest.ts` | Test | Covers the lag ceiling event and the abort-requeue action on a hung worker |
| `manual-testing-playbook/fanout/fanout-stall-watchdog.md` | Playbook | DLR-046: confirms the stall watchdog behaves as documented against its implementation and tests |

### Related

- [Fan-out category](feature-catalog.md#fan-out)

---

## Persisted-wait crash resume

Saves where a pre-dispatch wait stood, so a crash restart can pick the wait up again before dispatch. It belongs to the fan-out group and is catalogued as F045 in the `runtime/` inventory.

### How it works

- `fanout-run.cjs` writes nullable `nextRunAt` and `remainingDelayMs` at the wait boundary.
- It classifies `resume-waiting` before dispatch startup logic and treats missing legacy fields as null safe defaults.
- The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Source

| File | Type | Role |
|---|---|---|
| `scripts/fanout-run.cjs` | Code | Writes nullable `nextRunAt` and `remainingDelayMs` at the wait boundary and classifies `resume-waiting` before dispatch startup logic |
| `.skilled/commands/deep/assets/deep-research.yaml` | Config | Treats missing wait-checkpoint fields as null safe defaults |
| `tests/unit/fanout-run.vitest.ts` | Test | Covers the wait checkpoint, the `resume-waiting` classification and the null defaults after resume |
| `manual-testing-playbook/fanout/persisted-wait-crash-resume.md` | Playbook | DLR-047: confirms the crash resume behaves as documented against its implementation and tests |

### Related

- [Fan-out category](feature-catalog.md#fan-out)
