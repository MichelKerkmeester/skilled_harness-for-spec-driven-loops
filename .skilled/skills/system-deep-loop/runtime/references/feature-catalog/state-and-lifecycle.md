---
title: "runtime/: STATE AND LIFECYCLE"
description: "Feature catalog for STATE SAFETY, LIFECYCLE and OBSERVABILITY."
version: 1.4.2.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "atomic state"
  - "atomic-state.ts"
  - "write state atomically"
  - "fsync rename temp-file"
  - "crash-safe JSON state"
  - "jsonl repair"
  - "jsonl-repair.ts"
  - "repair corrupted jsonl"
  - "corrupt-tail truncation"
  - "append after repair"
  - "loop lock"
  - "loop-lock.ts"
  - "acquire loop lock"
  - "stale-lock detection"
  - "heartbeat refresh lock"
  - "permissions gate"
  - "permissions-gate.ts"
  - "evaluate tool permissions"
  - "default-deny tool access"
  - "glob specificity permission rules"
  - "atomic-state serialize-diff"
  - "atomic-state-serialize-diff"
  - "atomic-state serialize-diff runtime"
  - "state safety atomic-state serialize-diff"
  - "atomic-state integrity helpers"
  - "atomic-state-integrity-helpers"
  - "atomic-state integrity helpers runtime"
  - "state safety atomic-state integrity helpers"
  - "atomic-state deferred writer"
  - "atomic-state-deferred-writer"
  - "atomic-state deferred writer runtime"
  - "state safety atomic-state deferred writer"
  - "jsonl lock-held merge"
  - "jsonl-lock-held-merge"
  - "jsonl lock-held merge runtime"
  - "state safety jsonl lock-held merge"
  - "loop-lock heartbeat hardening"
  - "loop-lock-heartbeat-hardening"
  - "loop-lock heartbeat hardening runtime"
  - "state safety loop-lock heartbeat hardening"
  - "loop-lock single-flight decision"
  - "loop-lock-single-flight-decision"
  - "loop-lock single-flight decision runtime"
  - "state safety loop-lock single-flight decision"
  - "torn-tail recovery marker ordering"
  - "torn-tail-recovery-marker-ordering"
  - "torn-tail recovery marker ordering runtime"
  - "state safety torn-tail recovery marker ordering"
  - "legacy projection"
  - "legacy-projection"
  - "legacy projection runtime"
  - "state safety legacy projection"
  - "ledger authority"
  - "ledger-authority"
  - "ledger authority runtime"
  - "state safety ledger authority"
  - "abortable chunked sleep"
  - "abortable-chunked-sleep"
  - "abortable chunked sleep runtime"
  - "lifecycle abortable chunked sleep"
  - "lifecycle taxonomy guards"
  - "lifecycle-taxonomy-guards"
  - "lifecycle taxonomy guards runtime"
  - "lifecycle lifecycle taxonomy guards"
  - "byte-offset log regions"
  - "byte-offset-log-regions"
  - "byte-offset log regions runtime"
  - "observability byte-offset log regions"
  - "single-loop telemetry heartbeat"
  - "single-loop-telemetry-heartbeat"
  - "single-loop telemetry heartbeat runtime"
  - "observability single-loop telemetry heartbeat"
  - "unified observability event envelope"
  - "unified-observability-event-envelope"
  - "unified observability event envelope runtime"
  - "observability unified observability event envelope"
---

# runtime/: STATE AND LIFECYCLE

**STATE SAFETY**

These entries cover atomic writes, JSONL repair, loop locking, and permission checks that keep loop state mutation controlled.

**LIFECYCLE**

These entries cover cancellable waits and lifecycle status contracts shared by deep-loop consumers.

**OBSERVABILITY**

These entries cover runtime telemetry, event envelopes, and seekable log-region metadata.

## Atomic state

Writes JSON state files through temp-file, fsync, rename, and cleanup semantics.

This feature belongs to the state safety group and is catalogued as F006 in the `runtime/` inventory.

### How It Works

Atomic JSON serialization, temp-file writes, fsync, rename, and cleanup on failure.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/deep-loop/atomic-state.ts` | Runtime | Atomic JSON serialization, temp-file writes, fsync, rename, and cleanup on failure. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/atomic-state.vitest.ts` | Automated test | Primary regression coverage for Atomic state. |

### Related

- Primary sources: `lib/deep-loop/atomic-state.ts`, `tests/unit/atomic-state.vitest.ts`
- [JSONL repair](#jsonl-repair)

## JSONL repair

Repairs corrupted JSONL tails and appends valid records without preserving partial trailing lines.

This feature belongs to the state safety group and is catalogued as F007 in the `runtime/` inventory.

### How It Works

Valid-prefix detection, corrupt-tail truncation, byte accounting, and append-after-repair.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/deep-loop/jsonl-repair.ts` | Runtime | Valid-prefix detection, corrupt-tail truncation, byte accounting, and append-after-repair. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/jsonl-repair.vitest.ts` | Automated test | Primary regression coverage for JSONL repair. |

### Related

- Primary sources: `lib/deep-loop/jsonl-repair.ts`, `tests/unit/jsonl-repair.vitest.ts`
- [Atomic state](#atomic-state)
- [Loop lock](#loop-lock)

## Loop lock

Provides a single-writer lock with stale-lock detection, heartbeat refresh, and owner-scoped release.

This feature belongs to the state safety group and is catalogued as F008 in the `runtime/` inventory.

### How It Works

Lock file schema, live-holder refusal, stale replacement, heartbeat refresh, and owner-only release.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/deep-loop/loop-lock.ts` | Runtime | Lock file schema, live-holder refusal, stale replacement, heartbeat refresh, and owner-only release. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/loop-lock.vitest.ts` | Automated test | Primary regression coverage for Loop lock. |

### Related

- Primary sources: `lib/deep-loop/loop-lock.ts`, `tests/unit/loop-lock.vitest.ts`
- [JSONL repair](#jsonl-repair)
- [Permissions gate](#permissions-gate)

## Permissions gate

Evaluates pre-dispatch tool calls against packet-local, repo-wide, and external permission rules.

This feature belongs to the state safety group and is catalogued as F009 in the `runtime/` inventory.

### How It Works

Tool operation mapping, path resolution, glob specificity, default-deny, and allow/deny reasons.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat the module itself as shipped: it is built and its test suite passes. It is not wired into any executor dispatch path — `evaluateToolCall` and `evaluatePreDispatchToolCalls` have zero production callers today, so no live dispatch is currently gated by this code. Prompt-level and sandbox-level controls remain the active protection until it is connected.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/deep-loop/permissions-gate.ts` | Runtime | Tool operation mapping, path resolution, glob specificity, default-deny, and allow/deny reasons. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/permissions-gate.vitest.ts` | Automated test | Primary regression coverage for Permissions gate. |

### Related

- Primary sources: `lib/deep-loop/permissions-gate.ts`, `tests/unit/permissions-gate.vitest.ts`
- [Loop lock](#loop-lock)

## Atomic-state serialize-diff

Adds writeStateIfChangedAtomic() so snapshot writers skip fsync and rename when canonical serialized state has not changed.

Adds `writeStateIfChangedAtomic()` so snapshot writers skip fsync and rename when canonical serialized state has not changed.

This feature belongs to the state safety group and is catalogued as F028 in the `runtime/` inventory.

### How It Works

Canonicalizes and serializes the incoming state, compares it against a per-path cache keyed by canonical path, returns `false` for no-change skips, and keeps `writeStateAtomic()` available for callers that must force a durable write.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/deep-loop/atomic-state.ts` | Runtime | atomic-state serialize-diff. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/atomic-state.vitest.ts` | Automated test | Primary regression coverage for Atomic-state serialize-diff. |

### Related

- Primary sources: `lib/deep-loop/atomic-state.ts`, `tests/unit/atomic-state.vitest.ts`
- [state safety](#atomic-state) — State safety category

## Atomic-state integrity helpers

Adds SHA-256 integrity helpers for object and registry JSON without applying the contract to append-only JSONL.

This feature belongs to the state safety group and is catalogued as F029 in the `runtime/` inventory.

### How It Works

`computeIntegrityHash()` hashes canonical JSON, `stampIntegrity()` writes `_integrity`, and `verifyIntegrity()` recomputes the digest, warns on mismatch, and returns `false` without fail-fast blocking.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/deep-loop/atomic-state.ts` | Runtime | atomic-state SHA-256 integrity helpers. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/atomic-state.vitest.ts` | Automated test | Primary regression coverage for Atomic-state integrity helpers. |

### Related

- Primary sources: `lib/deep-loop/atomic-state.ts`, `tests/unit/atomic-state.vitest.ts`
- [state safety](#atomic-state) — State safety category

## Atomic-state deferred writer

Adds a per-path deferred atomic writer that coalesces superseded snapshot writes while keeping JSONL appends immediate.

This feature belongs to the state safety group and is catalogued as F030 in the `runtime/` inventory.

### How It Works

`createDeferredAtomicWriter()` debounces writes, flushes the newest pending state, performs a dirty-again reflush if content changes during an in-flight fsync, and exposes `flushNow()` plus `close()` for deterministic draining.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/deep-loop/atomic-state.ts` | Runtime | atomic-state deferred/debounced writer. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/atomic-state.vitest.ts` | Automated test | Primary regression coverage for Atomic-state deferred writer. |

### Related

- Primary sources: `lib/deep-loop/atomic-state.ts`, `tests/unit/atomic-state.vitest.ts`
- [state safety](#atomic-state) — State safety category

## JSONL lock-held merge

Adds a lock-held JSONL merge path for fan-out salvage so recovered events are deduplicated before atomic rewrite.

This feature belongs to the state safety group and is catalogued as F033 in the `runtime/` inventory.

### How It Works

`mergeJsonlUnderLock()` rereads current JSONL, unions incoming records by stable identity, writes the merged file atomically under the lock, and `fanout-salvage.cjs` uses it instead of bare append.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/deep-loop/jsonl-repair.ts` | Runtime | JSONL lock-held merge for fan-out salvage. |
| `scripts/fanout-salvage.cjs` | Runtime | JSONL lock-held merge for fan-out salvage. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/jsonl-repair.vitest.ts` | Automated test | Primary regression coverage for JSONL lock-held merge. |

### Related

- Primary sources: `lib/deep-loop/jsonl-repair.ts`, `scripts/fanout-salvage.cjs`, `tests/unit/jsonl-repair.vitest.ts`
- [state safety](#atomic-state) — State safety category

## Loop-lock heartbeat hardening

Hardens loop-lock ownership with TTL-aware heartbeat refresh plus phase and last-activity metadata.

This feature belongs to the state safety group and is catalogued as F034 in the `runtime/` inventory.

### How It Works

`startHeartbeat()` and `stopHeartbeat()` refresh the held lock on a cadence, write `phase` and `lastActivityIso`, and stop the heartbeat when refresh can no longer prove ownership.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/deep-loop/loop-lock.ts` | Runtime | loop-lock heartbeat hardening. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/loop-lock.vitest.ts` | Automated test | Primary regression coverage for Loop-lock heartbeat hardening. |

### Related

- Primary sources: `lib/deep-loop/loop-lock.ts`, `tests/unit/loop-lock.vitest.ts`
- [state safety](#atomic-state) — State safety category

## Loop-lock single-flight decision

Adds opt-in host-local single-flight acquisition so concurrent acquire attempts for one lock collapse behind one live holder.

This feature belongs to the state safety group and is catalogued as F035 in the `runtime/` inventory.

### How It Works

`acquireLoopLock(..., { hostLocalSingleFlight: true })` probes a host-local lease before file-lock acquisition, refuses live same-host holders, and treats dead holder state as replaceable without changing the default durable file-lock path.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/deep-loop/loop-lock.ts` | Runtime | loop-lock single-flight decision. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/loop-lock.vitest.ts` | Automated test | Primary regression coverage for Loop-lock single-flight decision. |

### Related

- Primary sources: `lib/deep-loop/loop-lock.ts`, `tests/unit/loop-lock.vitest.ts`
- [state safety](#atomic-state) — State safety category

## Torn-tail recovery marker ordering

Writes the durable torn-tail recovery marker before renaming the torn frame into quarantine, and replays an interrupted move by digest match on restart.

This feature belongs to the state safety group and is catalogued as F052 in the `runtime/` inventory.

### How It Works

`quarantineTornTailUnlocked()` used to `renameSync` the torn final frame into `quarantine/` first and only then write the `O_EXCL` recovery marker, leaving a window where a crash produced a quarantined file with no durable record explaining it. The ordering is now inverted: the quarantined digest is computed from the candidate bytes already in memory, the complete recovery record (including `quarantined_file`, `quarantined_digest`, and `recovery_hash`) is built, the marker is written with `O_CREAT|O_EXCL|O_WRONLY|O_NOFOLLOW` plus `writeFileSync`/`fsyncSync`/`closeSync`, and `fsyncDirectory()` on the recoveries directory makes the marker durable before `renameSync` moves the bytes into `quarantine/`, `chmodSync`, and fsyncs the frames and quarantine directories.

`readRecoveryEvidenceUnlocked()` gained one replay branch: when a valid marker exists but its quarantine file does not, it looks for the still-unmoved frame at that sequence, compares its bytes against the marker's recorded `quarantined_digest`, and on an exact match completes the interrupted rename. Any other case throws the pre-existing byte-preservation integrity error (`FRAME_HASH_MISMATCH`), unchanged. The digest pins exactly which bytes may move, so replay can never quarantine the wrong frame.

A crash during the marker write itself still leaves a partial marker that fails the trailing-newline and recovery-hash checks in `readRecoveryEvidenceUnlocked()` -- that window is unchanged by this work because it existed identically under the old ordering.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/authorized-ledger/immutable-frame-store.ts` | Runtime | torn-tail recovery marker ordering. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/authorized-ledger.vitest.ts` | Automated test | Primary regression coverage for Torn-tail recovery marker ordering. |

### Related

- Primary sources: `lib/authorized-ledger/immutable-frame-store.ts`, `tests/unit/authorized-ledger.vitest.ts`
- [state safety](#atomic-state) — State safety category

## Legacy projection

Projects the append-only ledger into the legacy state file that existing readers consume; the append-gateway refresh is wired for deep-research only.

A projection turns the append-only ledger into the legacy state file that existing readers consume. `LEGACY_PROJECTION_MANIFEST` names each surface, its disposition, its refresh boundary, and its readers; `requireProjectableManifestEntry()` rejects a surface that is not projectable.

This feature belongs to the state safety group and is catalogued as F053 in the `runtime/` inventory.

### How It Works

`LegacyProjectionEngine.project()` writes the projected bytes; the fold step derives them from the replayed events and a replay fingerprint.

The projection refresh inside the append gateway is wired for deep-research only. `appendModeEvent` resolves a projection contract, and its default resolver returns a contract for research and null for every other mode. A null contract leaves `projectionRefreshed` false and sets `projectionError` to "No projection contract registered for mode <mode>", and the append still succeeds.

Measured through the shipped CLI, same command shape, fresh run directory each: research exits 0 with `projectionRefreshed` true and the legacy state file and watermark written; review exits 0 with `projectionRefreshed` false and no legacy state file; alignment exits 0 with `projectionRefreshed` false and no legacy state file. A caller must read `projectionRefreshed`, not the exit code, to know whether the legacy file was refreshed.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/legacy-projections/legacy-projection-manifest.ts` | Runtime | Manifest of projectable surfaces, dispositions, refresh boundaries, and readers. |
| `lib/legacy-projections/legacy-projection-engine.ts` | Runtime | Writes the projected legacy bytes. |
| `lib/legacy-projections/legacy-projection-fold.ts` | Runtime | Folds replayed events into projected state. |
| `lib/legacy-projections/deep-research-contract.ts` | Runtime | The one registered projection contract. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/legacy-projections.test.ts` | Automated test | Primary regression coverage for Legacy projection. |

### Related

- Primary sources: `lib/legacy-projections/legacy-projection-engine.ts`, `tests/unit/legacy-projections.test.ts`
- [state safety](#atomic-state) — State safety category

## Ledger authority

AuthorityRegistry is the sole production writer of per-mode authority records; every canonical append is authorized against the mode's durable record.

`AuthorityRegistry` is the sole production writer of per-mode authority records, one JSON file per mode under its root. Every canonical append is authorized against the mode's record.

This feature belongs to the state safety group and is catalogued as F054 in the `runtime/` inventory.

### How It Works

`AUTHORITY_FLIP_MODE_ORDER` freezes the mode order. A mode outside it is refused: the gateway CLI exits 2 with `AUTHORITY_DENIED` and writes nothing. The record states the type admits are `legacy_authoritative`, `shadowing`, `cutover_ready`, `new_authoritative_reversible`, `new_authoritative_final`, and `rollback_pending`.

Constructing the registry writes no record. A mode with no persisted record reads as `legacy_authoritative`, the default a read falls back to rather than a stored value. As the system ships, every mode in the frozen order holds a stored `new_authoritative_final` record: authority has moved to the ledger and the legacy shadow writer has been dropped. A `legacy_authoritative` read now means an absent record, not the shipped state of an enabled mode.

The exit contract of the gateway CLI is: 0 = the event is durable in the ledger, 1 = script error where the input never reached authority, 2 = refused at the authority boundary. Exit 0 speaks only to ledger durability; it says nothing about the legacy projection.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/per-mode-authority-flip/authority-registry.ts` | Runtime | Per-mode authority records, one JSON file per mode under its root. |
| `lib/mode-append-gateway/append-mode-event.ts` | Runtime | Authorizes each append against the mode's record. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/per-mode-authority-flip.vitest.ts` | Automated test | Primary regression coverage for Ledger authority. |
| `tests/unit/mode-append-gateway.vitest.ts` | Automated test | Append-gateway authorization coverage. |
| `tests/unit/deep-research-authority-composition.vitest.ts` | Automated test | Deep-research authority composition coverage. |

### Related

- Primary sources: `lib/per-mode-authority-flip/authority-registry.ts`, `tests/unit/per-mode-authority-flip.vitest.ts`
- [state safety](#atomic-state) — State safety category

## Abortable chunked sleep

Adds an abortable chunked sleep primitive for cancellable waits and executor-boundary abort-signal composition.

This feature belongs to the lifecycle group and is catalogued as F031 in the `runtime/` inventory.

### How It Works

`abortableSleep()` waits in `SLEEP_CHUNK_MS` slices, clears pending timeouts on abort, removes listeners on completion, rejects with `signal.reason`, and accepts composed abort signals for executor-run cancellation.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/deep-loop/sleep.ts` | Runtime | abortable chunked sleep. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/sleep.vitest.ts` | Automated test | Primary regression coverage for Abortable chunked sleep. |

### Related

- Primary sources: `lib/deep-loop/sleep.ts`, `tests/unit/sleep.vitest.ts`
- [lifecycle](#abortable-chunked-sleep) — Lifecycle category

## Lifecycle taxonomy guards

Promotes loop lifecycle status and stop-reason taxonomy with legal transitions and a one-shot paused-wait resume gate.

This feature belongs to the lifecycle group and is catalogued as F032 in the `runtime/` inventory.

### How It Works

`lifecycle-taxonomy.cjs` exports `LoopActiveStatus`, `LoopStopReason`, `LEGAL_TRANSITIONS`, and `createPausedWaitGate()` so consumers share the same active-state, terminal-reason, and resume-resolution contract.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/deep-loop/lifecycle-taxonomy.cjs` | Runtime | lifecycle taxonomy + transition guards. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/lifecycle-taxonomy-guards.vitest.ts` | Automated test | Primary regression coverage for Lifecycle taxonomy guards. |

### Related

- Primary sources: `lib/deep-loop/lifecycle-taxonomy.cjs`, `tests/unit/lifecycle-taxonomy-guards.vitest.ts`
- [lifecycle](#abortable-chunked-sleep) — Lifecycle category

## Byte-offset log regions

Stamps seekable byte-region metadata on iteration records and surfaces those offsets in the deep-research dashboard.

This feature belongs to the observability group and is catalogued as F036 in the `runtime/` inventory.

### How It Works

`post-dispatch-validate.ts` records `logOffset`, `logSize`, and `logPath` after transcript writes; the YAML schema declares the optional fields; `reduce-state.cjs` displays the region values for dashboard lookup.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/deep-loop/post-dispatch-validate.ts` | Runtime | byte-offset log regions. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Integration | byte-offset log regions. |
| `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs` | Integration | byte-offset log regions. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/post-dispatch-validate.vitest.ts` | Automated test | Primary regression coverage for Byte-offset log regions. |
| `tests/unit/deep-research-reduce-state.vitest.ts` | Automated test | Primary regression coverage for Byte-offset log regions. |
| `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state-sparkline.test.cjs` | Automated test | Primary regression coverage for Byte-offset log regions. |

### Related

- Primary sources: `lib/deep-loop/post-dispatch-validate.ts`, `.skilled/commands/deep/assets/deep-research.yaml`, `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs`, `tests/unit/post-dispatch-validate.vitest.ts`, `tests/unit/deep-research-reduce-state.vitest.ts`, `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state-sparkline.test.cjs`
- [observability](#byte-offset-log-regions) — Observability category

## Single-loop telemetry heartbeat

Adds single-loop telemetry heartbeat rows for started, progress, and terminal lifecycle events with no-change write suppression.

This feature belongs to the observability group and is catalogued as F046 in the `runtime/` inventory.

### How It Works

`deep-research.yaml` emits heartbeat rows tagged `label:"single"` with fan-out-shaped gauges, while `atomic-state.ts` suppresses unchanged telemetry rows through serialized-diff gating.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/commands/deep/assets/deep-research.yaml` | Integration | single-loop telemetry heartbeat. |
| `lib/deep-loop/atomic-state.ts` | Runtime | single-loop telemetry heartbeat. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/atomic-state.vitest.ts` | Automated test | Primary regression coverage for Single-loop telemetry heartbeat. |

### Related

- Primary sources: `.skilled/commands/deep/assets/deep-research.yaml`, `lib/deep-loop/atomic-state.ts`, `tests/unit/atomic-state.vitest.ts`
- [observability](#byte-offset-log-regions) — Observability category

## Unified observability event envelope

Adds a unified observability event envelope and routes core runtime emitters through it without migrating legacy rows.

This feature belongs to the observability group and is catalogued as F047 in the `runtime/` inventory.

### How It Works

`observability-events.cjs` normalizes payloads into `schema_version`, `event_id`, `producer`, `stream`, `subject`, `event`, `status`, and native `payload`; fanout-run, convergence, status, and research YAML producers append through it.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/deep-loop/observability-events.cjs` | Runtime | unified observability event envelope. |
| `scripts/convergence.cjs` | Runtime | unified observability event envelope. |
| `scripts/fanout-run.cjs` | Runtime | unified observability event envelope. |
| `scripts/status.cjs` | Runtime | unified observability event envelope. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Integration | unified observability event envelope. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/observability-events.vitest.ts` | Automated test | Primary regression coverage for Unified observability event envelope. |
| `tests/integration/status-script.vitest.ts` | Automated test | Primary regression coverage for Unified observability event envelope. |

### Related

- Primary sources: `lib/deep-loop/observability-events.cjs`, `scripts/convergence.cjs`, `scripts/fanout-run.cjs`, `scripts/status.cjs`, `.skilled/commands/deep/assets/deep-research.yaml`, `tests/unit/observability-events.vitest.ts`, `tests/integration/status-script.vitest.ts`
- [observability](#byte-offset-log-regions) — Observability category
