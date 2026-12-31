---
title: "runtime/: TESTING"
description: "Feature catalog for the TESTING category of the runtime skill."
version: 1.4.0.15
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "hermetic test isolation"
  - "hermetic-test-isolation"
  - "hermetic test isolation runtime"
  - "testing hermetic test isolation"
  - "record-replay cassette harness"
  - "record-replay-cassette-harness"
  - "record-replay cassette harness runtime"
  - "testing record-replay cassette harness"
---

# runtime/: TESTING

These entries cover shared runtime/ test harnesses used to keep script and fan-out behavior reproducible.

## Hermetic test isolation

Adds shared hermetic test environments so runtime tests can run in parallel without touching real HOME, temp, or database paths.

This feature belongs to the testing group and is catalogued as F048 in the `runtime/` inventory.

### How It Works

`createHermeticEnv()` returns an isolated HOME, DB path, tmp dir, child process environment, and cleanup function; fanout-run tests inject that environment per test and clean it after execution.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/helpers/spawn-cjs.ts` | Automated test | Primary regression coverage for Hermetic test isolation. |
| `tests/unit/fanout-run.vitest.ts` | Automated test | Primary regression coverage for Hermetic test isolation. |

### Related

- Primary sources: `tests/helpers/spawn-cjs.ts`, `tests/unit/fanout-run.vitest.ts`
- [testing](feature-catalog-testing.md) — Testing category

## Record-replay cassette harness

Adds record/replay helpers for script-level cassette regressions with redaction and hermetic environment integration.

This feature belongs to the testing group and is catalogued as F049 in the `runtime/` inventory.

### How It Works

`recordScriptRun()` captures normalized argv/stdin/stdout/exit envelopes, `replayScriptRun()` compares current script behavior against a cassette, and convergence/fanout tests use the helpers for pinned regressions.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/helpers/spawn-cjs.ts` | Automated test | Primary regression coverage for Record-replay cassette harness. |
| `tests/integration/convergence-script.vitest.ts` | Automated test | Primary regression coverage for Record-replay cassette harness. |
| `tests/unit/fanout-run.vitest.ts` | Automated test | Primary regression coverage for Record-replay cassette harness. |

### Related

- Primary sources: `tests/helpers/spawn-cjs.ts`, `tests/integration/convergence-script.vitest.ts`, `tests/unit/fanout-run.vitest.ts`
- [testing](feature-catalog-testing.md) — Testing category
