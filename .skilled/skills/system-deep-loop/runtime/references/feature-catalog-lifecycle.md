---
title: "runtime/: LIFECYCLE"
description: "Feature catalog for the LIFECYCLE category of the runtime skill."
version: 1.4.0.15
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "abortable chunked sleep"
  - "abortable-chunked-sleep"
  - "abortable chunked sleep runtime"
  - "lifecycle abortable chunked sleep"
  - "lifecycle taxonomy guards"
  - "lifecycle-taxonomy-guards"
  - "lifecycle taxonomy guards runtime"
  - "lifecycle lifecycle taxonomy guards"
---

# runtime/: LIFECYCLE

These entries cover cancellable waits and lifecycle status contracts shared by deep-loop consumers.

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
- [lifecycle](feature-catalog-lifecycle.md) — Lifecycle category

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
- [lifecycle](feature-catalog-lifecycle.md) — Lifecycle category
