---
title: "runtime/: OBSERVABILITY"
description: "Feature catalog for the OBSERVABILITY category of the runtime skill."
version: 1.4.2.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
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

# runtime/: OBSERVABILITY

These entries cover runtime telemetry, event envelopes, and seekable log-region metadata.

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
- [observability](feature-catalog-observability.md) — Observability category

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
- [observability](feature-catalog-observability.md) — Observability category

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
- [observability](feature-catalog-observability.md) — Observability category
