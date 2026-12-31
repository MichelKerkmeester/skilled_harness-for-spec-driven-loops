---
title: "runtime/: COUNCIL"
description: "Feature catalog for the COUNCIL category of the runtime skill."
version: 1.4.2.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "multi-seat dispatch"
  - "multi-seat-dispatch.cjs"
  - "dispatch council seats"
  - "parallel seat execution"
  - "per-seat outcome aggregation"
  - "divergent pivot seat cap"
  - "council quorum retry"
  - "maxCouncilSeatOutputs"
  - "pivot attempt 2"
---

# runtime/: COUNCIL

These entries cover the seat-dispatch helper that the divergent pivot in `deep-loop/divergent-pivot.ts` calls when a stalled research or review run convenes seats. The council folder also documents the divergent pivot's per-attempt seat cap and council retry.

## Multi-seat dispatch

Runs seat executors in parallel for one council round; preserves seat result order; returns fulfilled or rejected per-seat outcomes plus round summary counts.

This feature belongs to the council group and is catalogued as F018 in the `runtime/` inventory.

### How It Works

Promise.allSettled-based fan-out across N seats per council round. Each seat receives the round prompt and an isolated workspace; results are preserved in seat order regardless of completion order. Per-round summary counts (fulfilled / rejected / total) emitted to the round JSONL alongside per-seat outcomes.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/council/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/council/multi-seat-dispatch.cjs` | Runtime | Parallel seat dispatcher with order-preserving result aggregation. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/council/multi-seat-dispatch.vitest.ts` | Automated test | Primary regression coverage for Multi-seat dispatch. |

### Related

- Primary sources: `lib/council/multi-seat-dispatch.cjs`, `tests/council/multi-seat-dispatch.vitest.ts`

## Divergent pivot seat cap and council retry

A divergent pivot council runs at most three seats per attempt, and a retryable first-attempt quorum failure reopens the pivot once as attempt 2.

A divergent pivot runs a council of seats. The seat cap is three per council attempt. When the first attempt misses council quorum in a retryable way, the workflow reopens the pivot once as attempt 2, and that retry is the only re-entry.

### How It Works

#### Seat Cap

`maxCouncilSeatOutputs` defaults to 3 in `runtime/lib/deep-loop/divergent-pivot.ts`. The research and review pivot scripts scope the seat count to the current pivot id and attempt.

#### One Retry

When finalize reports a retryable council quorum failure, the research and review command workflows reopen the pivot once as attempt 2. The skip condition stops any further retry, so attempt 2 never reopens.

#### Attempt Identity

Seat event ids include the attempt number, so attempt 2 does not reuse attempt 1 event ids or seat paths. `runtime/scripts/divergent-pivot.cjs` carries the attempt number and the retry signal through its `prepare` and `finalize` subcommands, which is the seam the workflows call.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/divergent-pivot.ts` | Shared | Seat cap default, seat scope and retryable quorum result. |
| `.skilled/skills/system-deep-loop/runtime/scripts/divergent-pivot.cjs` | Script | Carries the attempt number and retry signal through `prepare` and `finalize`. |
| `.skilled/skills/system-deep-loop/deep-research/scripts/divergent-research-pivot.ts` | Script | Scopes the research seat count to the pivot id and attempt. |
| `.skilled/skills/system-deep-loop/deep-review/scripts/divergent-review-pivot.ts` | Script | Scopes the review seat count to the pivot id and attempt. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Command workflow | `step_retry_divergent_pivot_once` reopens the research pivot once as attempt 2 after a retryable quorum failure. |
| `.skilled/commands/deep/assets/deep-review.yaml` | Command workflow | `step_retry_divergent_pivot_once` reopens the review pivot once as attempt 2 after a retryable quorum failure. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/tests/integration/divergent-pivot.vitest.ts` | Vitest | Seat scope, the attempt-2 retry, and attempt identity cases. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/divergent-pivot-seat-scope.vitest.ts` | Vitest | Seat-count scope per pivot id and attempt. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/divergent-pivot-cli.vitest.ts` | Vitest | The CLI seam: `finalize` prints a retryable quorum failure, and a second `prepare` returns attempt 2 with three missing seats and attempt-2 seat paths. |
| `.skilled/skills/system-deep-loop/runtime/tests/council/multi-seat-dispatch.vitest.ts` | Vitest | Multi-seat dispatch with any seat ids, unchanged by this behavior. |
| `.skilled/skills/system-deep-loop/runtime/manual-testing-playbook/council/divergent-council-quorum-retry.md` | Manual playbook | DLR-062: three seats per attempt and one retry after a first-attempt quorum miss. |

### Related

- [Multi-seat dispatch](#multi-seat-dispatch)
