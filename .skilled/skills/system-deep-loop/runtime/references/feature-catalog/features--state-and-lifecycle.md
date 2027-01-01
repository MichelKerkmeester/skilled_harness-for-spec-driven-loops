---
title: "runtime/: State and lifecycle"
description: "Feature catalog for state safety, lifecycle and observability."
version: 1.4.3.0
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

# runtime/: State and lifecycle

[All features](feature-catalog.md) · [Atomic state](#atomic-state) · [JSONL repair](#jsonl-repair) · [Loop lock](#loop-lock) · [Permissions gate](#permissions-gate) · [Atomic-state serialize-diff](#atomic-state-serialize-diff) · [Atomic-state integrity helpers](#atomic-state-integrity-helpers) · [Atomic-state deferred writer](#atomic-state-deferred-writer) · [JSONL lock-held merge](#jsonl-lock-held-merge) · [Loop-lock heartbeat hardening](#loop-lock-heartbeat-hardening) · [Loop-lock single-flight decision](#loop-lock-single-flight-decision) · [Torn-tail recovery marker ordering](#torn-tail-recovery-marker-ordering) · [Legacy projection](#legacy-projection) · [Ledger authority](#ledger-authority) · [Abortable chunked sleep](#abortable-chunked-sleep) · [Lifecycle taxonomy guards](#lifecycle-taxonomy-guards) · [Byte-offset log regions](#byte-offset-log-regions) · [Single-loop telemetry heartbeat](#single-loop-telemetry-heartbeat) · [Unified observability event envelope](#unified-observability-event-envelope)

---

## Atomic state

Use it to write JSON state files so a crash never leaves a half-written file. State safety feature F006 in the `runtime/` inventory.

### How it works

- Serializes the state as JSON, writes a temp file, fsyncs it, renames it into place and cleans up on failure.
- Shipped, source-backed behavior, not a roadmap claim. Runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/` cover it.

### Source

| File | Type | Role |
|---|---|---|
| `lib/deep-loop/atomic-state.ts` | Code | Atomic JSON serialization, temp-file writes, fsync, rename and cleanup on failure. |
| `tests/unit/atomic-state.vitest.ts` | Test | Primary regression coverage for Atomic state. |
| `manual-testing-playbook/state-safety/atomic-state.md` | Playbook | Checks the source anchors and runs the matching test command. |

### Related

- [JSONL repair](#jsonl-repair)

---

## JSONL repair

Use it to repair a corrupted JSONL tail so valid records can be appended again. State safety feature F007 in the `runtime/` inventory.

### How it works

- Detects the valid prefix and truncates the corrupt tail, without preserving partial trailing lines.
- Accounts for the bytes and appends new valid records after the repair.
- Shipped, source-backed behavior, not a roadmap claim. Runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/` cover it.

### Source

| File | Type | Role |
|---|---|---|
| `lib/deep-loop/jsonl-repair.ts` | Code | Valid-prefix detection, corrupt-tail truncation, byte accounting and append-after-repair. |
| `tests/unit/jsonl-repair.vitest.ts` | Test | Primary regression coverage for JSONL repair. |
| `manual-testing-playbook/state-safety/jsonl-repair.md` | Playbook | Checks the source anchors and runs the matching test command. |

### Related

- [Atomic state](#atomic-state)
- [Loop lock](#loop-lock)

---

## Loop lock

Use it to give one writer at a time access to loop state. State safety feature F008 in the `runtime/` inventory.

### How it works

- Defines the lock file schema.
- Refuses a live holder. Detects a stale lock and replaces it.
- Refreshes the heartbeat and releases only for the owner.
- Shipped, source-backed behavior, not a roadmap claim. Runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/` cover it.

### Source

| File | Type | Role |
|---|---|---|
| `lib/deep-loop/loop-lock.ts` | Code | Lock file schema, live-holder refusal, stale replacement, heartbeat refresh and owner-only release. |
| `tests/unit/loop-lock.vitest.ts` | Test | Primary regression coverage for Loop lock. |
| `manual-testing-playbook/state-safety/loop-lock.md` | Playbook | Checks the source anchors and runs the matching test command. |

### Related

- [JSONL repair](#jsonl-repair)
- [Permissions gate](#permissions-gate)

---

## Permissions gate

Use it to decide whether a tool call may run before dispatch, using packet-local, repo-wide and external permission rules. State safety feature F009 in the `runtime/` inventory.

### How it works

- Maps the tool operation and resolves the path.
- Applies glob specificity and denies by default.
- Returns allow and deny reasons.
- The module itself is shipped: it is built and its test suite passes. Runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/` cover it.

### Limits

- Not wired into any executor dispatch path. `evaluateToolCall` and `evaluatePreDispatchToolCalls` have zero production callers today, so no live dispatch is currently gated by this code.
- Prompt-level and sandbox-level controls remain the active protection until it is connected.

### Source

| File | Type | Role |
|---|---|---|
| `lib/deep-loop/permissions-gate.ts` | Code | Tool operation mapping, path resolution, glob specificity, default-deny and allow/deny reasons. |
| `tests/unit/permissions-gate.vitest.ts` | Test | Primary regression coverage for Permissions gate. |
| `manual-testing-playbook/state-safety/permissions-gate.md` | Playbook | Checks the source anchors and runs the matching test command. |

### Related

- [Loop lock](#loop-lock)

---

## Atomic-state serialize-diff

Use it to let snapshot writers skip the fsync and rename when the canonical serialized state has not changed. State safety feature F028 in the `runtime/` inventory.

### How it works

- `writeStateIfChangedAtomic()` canonicalizes and serializes the incoming state and compares it against a per-path cache keyed by canonical path.
- Returns `false` for no-change skips.
- Keeps `writeStateAtomic()` available for callers that must force a durable write.
- Shipped, source-backed behavior, not a roadmap claim. Runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/` cover it.

### Source

| File | Type | Role |
|---|---|---|
| `lib/deep-loop/atomic-state.ts` | Code | Skips fsync and rename when canonical serialized state has not changed. |
| `tests/unit/atomic-state.vitest.ts` | Test | Primary regression coverage for Atomic-state serialize-diff. |
| `manual-testing-playbook/state-safety/atomic-state-serialize-diff.md` | Playbook | Checks the source anchors and runs the matching test command. |

---

## Atomic-state integrity helpers

Use it to check the integrity of object and registry JSON files. State safety feature F029 in the `runtime/` inventory.

### How it works

- Adds SHA-256 integrity helpers for object and registry JSON, without applying the contract to append-only JSONL.
- `computeIntegrityHash()` hashes canonical JSON and `stampIntegrity()` writes `_integrity`.
- `verifyIntegrity()` recomputes the digest, warns on mismatch and returns `false` without fail-fast blocking.
- Shipped, source-backed behavior, not a roadmap claim. Runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/` cover it.

### Source

| File | Type | Role |
|---|---|---|
| `lib/deep-loop/atomic-state.ts` | Code | SHA-256 integrity helpers for object and registry JSON. |
| `tests/unit/atomic-state.vitest.ts` | Test | Primary regression coverage for Atomic-state integrity helpers. |
| `manual-testing-playbook/state-safety/atomic-state-integrity-helpers.md` | Playbook | Checks the source anchors and runs the matching test command. |

---

## Atomic-state deferred writer

Use it to coalesce rapid snapshot writes into one atomic write per path. State safety feature F030 in the `runtime/` inventory.

### How it works

- `createDeferredAtomicWriter()` debounces writes per path and flushes the newest pending state.
- Performs a dirty-again reflush if content changes during an in-flight fsync.
- Exposes `flushNow()` plus `close()` for deterministic draining.
- Keeps JSONL appends immediate while superseded snapshot writes are coalesced.
- Shipped, source-backed behavior, not a roadmap claim. Runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/` cover it.

### Source

| File | Type | Role |
|---|---|---|
| `lib/deep-loop/atomic-state.ts` | Code | Per-path deferred and debounced atomic writer. |
| `tests/unit/atomic-state.vitest.ts` | Test | Primary regression coverage for Atomic-state deferred writer. |
| `manual-testing-playbook/state-safety/atomic-state-deferred-writer.md` | Playbook | Checks the source anchors and runs the matching test command. |

---

## JSONL lock-held merge

Use it to merge recovered fan-out events into a JSONL log without duplicates. State safety feature F033 in the `runtime/` inventory.

### How it works

- `mergeJsonlUnderLock()` rereads the current JSONL, unions incoming records by stable identity and writes the merged file atomically under the lock.
- `fanout-salvage.cjs` uses it instead of bare append, so recovered events are deduplicated before the atomic rewrite.
- Shipped, source-backed behavior, not a roadmap claim. Runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/` cover it.

### Source

| File | Type | Role |
|---|---|---|
| `lib/deep-loop/jsonl-repair.ts` | Code | Lock-held JSONL merge for fan-out salvage. |
| `scripts/fanout-salvage.cjs` | Code | Uses the lock-held merge instead of bare append. |
| `tests/unit/jsonl-repair.vitest.ts` | Test | Primary regression coverage for JSONL lock-held merge. |
| `manual-testing-playbook/state-safety/jsonl-lock-held-merge.md` | Playbook | Checks the source anchors and runs the matching test command. |

---

## Loop-lock heartbeat hardening

Use it to keep a held loop lock provably owned while a run is active. State safety feature F034 in the `runtime/` inventory.

### How it works

- `startHeartbeat()` and `stopHeartbeat()` refresh the held lock on a cadence, with TTL-aware refresh.
- Writes `phase` and `lastActivityIso` metadata.
- Stops the heartbeat when refresh can no longer prove ownership.
- Shipped, source-backed behavior, not a roadmap claim. Runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/` cover it.

### Source

| File | Type | Role |
|---|---|---|
| `lib/deep-loop/loop-lock.ts` | Code | TTL-aware heartbeat refresh with phase and last-activity metadata. |
| `tests/unit/loop-lock.vitest.ts` | Test | Primary regression coverage for Loop-lock heartbeat hardening. |
| `manual-testing-playbook/state-safety/loop-lock-heartbeat-hardening.md` | Playbook | Checks the source anchors and runs the matching test command. |

---

## Loop-lock single-flight decision

Use it to let concurrent acquire attempts for one lock collapse behind a single live holder on one host. State safety feature F035 in the `runtime/` inventory.

### How it works

- Opt-in through `acquireLoopLock(..., { hostLocalSingleFlight: true })`.
- Probes a host-local lease before file-lock acquisition and refuses live same-host holders.
- Treats dead holder state as replaceable, without changing the default durable file-lock path.
- Shipped, source-backed behavior, not a roadmap claim. Runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/` cover it.

### Source

| File | Type | Role |
|---|---|---|
| `lib/deep-loop/loop-lock.ts` | Code | Opt-in host-local single-flight acquisition. |
| `tests/unit/loop-lock.vitest.ts` | Test | Primary regression coverage for Loop-lock single-flight decision. |
| `manual-testing-playbook/state-safety/loop-lock-single-flight-decision.md` | Playbook | Checks the source anchors and runs the matching test command. |

---

## Torn-tail recovery marker ordering

Use it to recover a torn ledger tail after a crash without losing track of the quarantined bytes. State safety feature F052 in the `runtime/` inventory.

### How it works

#### Marker before rename

- `quarantineTornTailUnlocked()` used to `renameSync` the torn final frame into `quarantine/` first and only then write the `O_EXCL` recovery marker, leaving a window where a crash produced a quarantined file with no durable record explaining it.
- The ordering is now inverted. The quarantined digest is computed from the candidate bytes already in memory.
- The complete recovery record is built, including `quarantined_file`, `quarantined_digest` and `recovery_hash`.
- The marker is written with `O_CREAT|O_EXCL|O_WRONLY|O_NOFOLLOW` plus `writeFileSync`/`fsyncSync`/`closeSync`.
- `fsyncDirectory()` on the recoveries directory makes the marker durable before `renameSync` moves the bytes into `quarantine/`, `chmodSync` and fsyncs the frames and quarantine directories.

#### Replay on restart

- `readRecoveryEvidenceUnlocked()` gained one replay branch. When a valid marker exists but its quarantine file does not, it looks for the still-unmoved frame at that sequence.
- It compares the frame bytes against the marker's recorded `quarantined_digest` and, on an exact match, completes the interrupted rename.
- Any other case throws the pre-existing byte-preservation integrity error (`FRAME_HASH_MISMATCH`), unchanged.
- The digest pins exactly which bytes may move, so replay can never quarantine the wrong frame.

#### Coverage

- Shipped, source-backed behavior, not a roadmap claim. Runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/` cover it.

### Limits

- A crash during the marker write itself still leaves a partial marker that fails the trailing-newline and recovery-hash checks in `readRecoveryEvidenceUnlocked()`. That window is unchanged because it existed identically under the old ordering.

### Source

| File | Type | Role |
|---|---|---|
| `lib/authorized-ledger/immutable-frame-store.ts` | Code | Writes the durable recovery marker before the rename into quarantine and replays an interrupted move by digest match. |
| `tests/unit/authorized-ledger.vitest.ts` | Test | Primary regression coverage for Torn-tail recovery marker ordering. |
| `manual-testing-playbook/state-safety/torn-tail-recovery-marker-ordering.md` | Playbook | Checks the marker-before-rename ordering and runs the crash-injection test. |

---

## Legacy projection

Use it to project the append-only ledger into the legacy state file that existing readers consume. State safety feature F053 in the `runtime/` inventory.

### How it works

- `LEGACY_PROJECTION_MANIFEST` names each surface, its disposition, its refresh boundary and its readers. `requireProjectableManifestEntry()` rejects a surface that is not projectable.
- `LegacyProjectionEngine.project()` writes the projected bytes. The fold step derives them from the replayed events and a replay fingerprint.
- `appendModeEvent` resolves a projection contract. Its default resolver returns a contract for research and null for every other mode.
- Shipped, source-backed behavior, not a roadmap claim. Runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/` cover it.

### Limits

- The projection refresh inside the append gateway is wired for deep-research only.
- A null contract leaves `projectionRefreshed` false and sets `projectionError` to "No projection contract registered for mode <mode>". The append still succeeds.
- Run through the shipped CLI with the same command shape and a fresh run directory each time.
- Research exits 0 with `projectionRefreshed` true and the legacy state file and watermark written.
- Review exits 0 with `projectionRefreshed` false and no legacy state file.
- Alignment exits 0 with `projectionRefreshed` false and no legacy state file.
- A caller must read `projectionRefreshed`, not the exit code, to know whether the legacy file was refreshed.

### Source

| File | Type | Role |
|---|---|---|
| `lib/legacy-projections/legacy-projection-manifest.ts` | Code | Manifest of projectable surfaces, dispositions, refresh boundaries and readers. |
| `lib/legacy-projections/legacy-projection-engine.ts` | Code | Writes the projected legacy bytes. |
| `lib/legacy-projections/legacy-projection-fold.ts` | Code | Folds replayed events into projected state. |
| `lib/legacy-projections/deep-research-contract.ts` | Code | The one registered projection contract. |
| `tests/unit/legacy-projections.test.ts` | Test | Primary regression coverage for Legacy projection. |

---

## Ledger authority

Use it to authorize every canonical append against the mode's durable authority record. State safety feature F054 in the `runtime/` inventory.

### How it works

- `AuthorityRegistry` is the sole production writer of per-mode authority records, one JSON file per mode under its root.
- `AUTHORITY_FLIP_MODE_ORDER` freezes the mode order. A mode outside it is refused: the gateway CLI exits 2 with `AUTHORITY_DENIED` and writes nothing.
- The record states the admitted types are `legacy_authoritative`, `shadowing`, `cutover_ready`, `new_authoritative_reversible`, `new_authoritative_final` and `rollback_pending`.
- Constructing the registry writes no record. A mode with no persisted record reads as `legacy_authoritative`, the default a read falls back to rather than a stored value.
- As the system ships, every mode in the frozen order holds a stored `new_authoritative_final` record. Authority has moved to the ledger and the legacy shadow writer has been dropped.
- A `legacy_authoritative` read now means an absent record, not the shipped state of an enabled mode.
- The exit contract of the gateway CLI is: 0 = the event is durable in the ledger, 1 = script error where the input never reached authority, 2 = refused at the authority boundary.
- Shipped, source-backed behavior, not a roadmap claim. Runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/` cover it.

### Limits

- Exit 0 speaks only to ledger durability. It says nothing about the legacy projection.

### Source

| File | Type | Role |
|---|---|---|
| `lib/per-mode-authority-flip/authority-registry.ts` | Code | Per-mode authority records, one JSON file per mode under its root. |
| `lib/mode-append-gateway/append-mode-event.ts` | Code | Authorizes each append against the mode's record. |
| `tests/unit/per-mode-authority-flip.vitest.ts` | Test | Primary regression coverage for Ledger authority. |
| `tests/unit/mode-append-gateway.vitest.ts` | Test | Append-gateway authorization coverage. |
| `tests/unit/deep-research-authority-composition.vitest.ts` | Test | Deep-research authority composition coverage. |

---

## Abortable chunked sleep

Use it for waits that a caller can cancel, including executor-run cancellation at the executor boundary. Lifecycle feature F031 in the `runtime/` inventory.

### How it works

- `abortableSleep()` waits in `SLEEP_CHUNK_MS` slices.
- Clears pending timeouts on abort and removes listeners on completion.
- Rejects with `signal.reason` and accepts composed abort signals for executor-run cancellation.
- Shipped, source-backed behavior, not a roadmap claim. Runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/` cover it.

### Source

| File | Type | Role |
|---|---|---|
| `lib/deep-loop/sleep.ts` | Code | Abortable chunked sleep for cancellable waits. |
| `tests/unit/sleep.vitest.ts` | Test | Primary regression coverage for Abortable chunked sleep. |
| `manual-testing-playbook/lifecycle/abortable-chunked-sleep.md` | Playbook | Checks the source anchors and runs the matching test command. |

---

## Lifecycle taxonomy guards

Use it to share one loop lifecycle status and stop-reason contract across consumers. Lifecycle feature F032 in the `runtime/` inventory.

### How it works

- `lifecycle-taxonomy.cjs` exports `LoopActiveStatus`, `LoopStopReason`, `LEGAL_TRANSITIONS` and `createPausedWaitGate()` so consumers share the same active-state, terminal-reason and resume-resolution contract.
- Promotes the loop lifecycle status and stop-reason taxonomy with legal transitions and a one-shot paused-wait resume gate.
- Shipped, source-backed behavior, not a roadmap claim. Runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/` cover it.

### Source

| File | Type | Role |
|---|---|---|
| `lib/deep-loop/lifecycle-taxonomy.cjs` | Code | lifecycle taxonomy + transition guards. |
| `tests/unit/lifecycle-taxonomy-guards.vitest.ts` | Test | Primary regression coverage for Lifecycle taxonomy guards. |
| `manual-testing-playbook/lifecycle/lifecycle-taxonomy-guards.md` | Playbook | Checks the source anchors and runs the matching test command. |

---

## Byte-offset log regions

Use it to stamp seekable byte-region metadata on iteration records and look the offsets up in the deep-research dashboard. Observability feature F036 in the `runtime/` inventory.

### How it works

- `post-dispatch-validate.ts` records `logOffset`, `logSize` and `logPath` after transcript writes.
- The YAML schema declares the optional fields.
- `reduce-state.cjs` displays the region values for dashboard lookup.
- Shipped, source-backed behavior, not a roadmap claim. Runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/` cover it.

### Source

| File | Type | Role |
|---|---|---|
| `lib/deep-loop/post-dispatch-validate.ts` | Code | Records the byte-region fields after transcript writes. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Config | Declares the optional log-region fields. |
| `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs` | Code | Displays the region values for dashboard lookup. |
| `tests/unit/post-dispatch-validate.vitest.ts` | Test | Primary regression coverage for Byte-offset log regions. |
| `tests/unit/deep-research-reduce-state.vitest.ts` | Test | Primary regression coverage for Byte-offset log regions. |
| `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state-sparkline.test.cjs` | Test | Primary regression coverage for Byte-offset log regions. |
| `manual-testing-playbook/observability/byte-offset-log-regions.md` | Playbook | Checks the source anchors and runs the matching test command. |

---

## Single-loop telemetry heartbeat

Use it to emit telemetry heartbeat rows for a single loop run. Observability feature F046 in the `runtime/` inventory.

### How it works

- Adds heartbeat rows for started, progress and terminal lifecycle events.
- `deep-research.yaml` emits heartbeat rows tagged `label:"single"` with fan-out-shaped gauges.
- `atomic-state.ts` suppresses unchanged telemetry rows through serialized-diff gating, so a no-change write is skipped.
- Shipped, source-backed behavior, not a roadmap claim. Runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/` cover it.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/commands/deep/assets/deep-research.yaml` | Config | Emits the single-loop heartbeat rows. |
| `lib/deep-loop/atomic-state.ts` | Code | Suppresses unchanged telemetry rows through serialized-diff gating. |
| `tests/unit/atomic-state.vitest.ts` | Test | Primary regression coverage for Single-loop telemetry heartbeat. |
| `manual-testing-playbook/observability/single-loop-telemetry-heartbeat.md` | Playbook | Checks the source anchors and runs the matching test command. |

---

## Unified observability event envelope

Use it to emit runtime events in one shared envelope. Observability feature F047 in the `runtime/` inventory.

### How it works

- `observability-events.cjs` normalizes payloads into `schema_version`, `event_id`, `producer`, `stream`, `subject`, `event`, `status` and native `payload`.
- Fanout-run, convergence, status and research YAML producers append through it.
- Routes core runtime emitters through the envelope without migrating legacy rows.
- Shipped, source-backed behavior, not a roadmap claim. Runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/` cover it.

### Source

| File | Type | Role |
|---|---|---|
| `lib/deep-loop/observability-events.cjs` | Code | Normalizes payloads into the unified event envelope. |
| `scripts/convergence.cjs` | Code | Appends events through the envelope. |
| `scripts/fanout-run.cjs` | Code | Appends events through the envelope. |
| `scripts/status.cjs` | Code | Appends events through the envelope. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Config | Research YAML producer appends through the envelope. |
| `tests/unit/observability-events.vitest.ts` | Test | Primary regression coverage for Unified observability event envelope. |
| `tests/integration/status-script.vitest.ts` | Test | Primary regression coverage for Unified observability event envelope. |
| `manual-testing-playbook/observability/unified-observability-event-envelope.md` | Playbook | Checks the source anchors and runs the matching test command. |
