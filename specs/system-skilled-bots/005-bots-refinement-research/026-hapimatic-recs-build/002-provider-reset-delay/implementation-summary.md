---
title: "Implementation Summary: Phase 2: provider-reset-delay"
description: "Carries an optional provider-stated reset time from the deep-loop dispatch_failure row through bots dispatch and the runner to the request drain, with fallback to the ten-minute floor and a seven-day cap."
trigger_phrases:
  - "provider reset delay implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/026-hapimatic-recs-build/002-provider-reset-delay"
    last_updated_at: "2026-12-18T00:15:00Z"
    last_updated_by: "builder-agent"
    recent_action: "Implemented provider reset delay and recorded observed verification"
    next_safe_action: "Finish remaining verification"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-026-002"
      parent_session_id: null
    completion_pct: 90
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 002-provider-reset-delay |
| **Completed** | 2026-12-18 |
| **Level** | 2 |
| **Status** | Complete |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The deep-loop audited runner now extracts an optional provider reset time from the same filtered outage output the marker classifier reads and writes it as an optional numeric `resetAt` on `dispatch_failure` rows. A structured `resetsAt` or `resets_at` field on a JSON error or result event takes precedence over strict same-day local prose `try again at <h>:<mm> AM/PM` or `resets at <h>[:<mm>] AM/PM`, case-insensitive with an optional space before am/pm. A past, missing or unparseable time leaves the field off the row, the field is written only with a matched outage marker and a safe positive integer, and the duplicate check compares it too. Both the synchronous and asynchronous runners compute and pass the value identically.

The bots dispatch reads `resetAt` from a failure row only when it is a safe positive integer and includes it on the `provider-unavailable` `DispatchOutcome`. The runner copies it onto the failed `RunOutcome` only when the reason is `provider-unavailable`. `request-queue.ts` exports `PROVIDER_RESET_MAX_MS = 7 * 24 * 60 * 60_000` beside `PROVIDER_WAIT_MIN_MS`. `routeOutcome` accepts `now`, honors a `resetAt` that is a safe integer after now and at most `PROVIDER_RESET_MAX_MS` ahead by returning `minDelayMs = Math.max(PROVIDER_WAIT_MIN_MS, resetAt - now)`, and otherwise keeps the ten-minute floor; the drain passes `now: now()` and the existing `deferRequest` persists the result.

The deep-loop ledger schema, `DispatchFailureData`, the legacy upcaster optional field list and the projection contract accept and project the optional numeric `resetAt`, keeping old rows without it valid. Two new test files cover the behavior and the listed guides, test READMEs and feature-catalog files describe it and name the tests.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Changes were made only in the files named by `spec.md` section 3 plus the packet documentation. Both new test files were written and run against unchanged code first, then all implementation and documentation changes were applied. No hapimatic-core code or text was copied, no network or paid API was used, and no state-changing git command was run.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

- Keep `resetAt` as one optional epoch-ms number on the existing `dispatch_failure` row, provider-unavailable `DispatchOutcome` and failed `RunOutcome`; no queue field, timer, config key, dependency or log line was added.
- Prefer structured JSON reset fields over prose, accept structured values below `1e12` as epoch seconds and at or above `1e12` as epoch milliseconds, and anchor prose to the local parse day without rolling a past time forward.
- Reject missing, past, unparseable, non-integer, NaN, infinite, non-positive or more-than-seven-days-ahead reset values to the existing ten-minute floor; a reset at or below the floor still waits the floor.
- Apply the reset wait only to the `provider-unavailable` route; `cost-capped` still quarantines and the channel queue Retry-After ceiling is untouched.
- Keep the existing `deferRequest` persistence path so the wait survives a drain restart with the same request id, attempt count and deferral count.
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

### Failing first against unchanged code

- `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/provider-reset-delay.vitest.ts)` printed `Test Files  1 failed (1)` and `Tests  11 failed (11)`.
- `(cd .skilled/skills/system-deep-loop/runtime && npx vitest run tests/unit/executor-audit-provider-reset.vitest.ts)` printed `Test Files  1 failed (1)` and `Tests  6 failed (6)`.

### After the change

- `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/provider-reset-delay.vitest.ts)` printed `Test Files  1 passed (1)` and `Tests  11 passed (11)`.
- `(cd .skilled/skills/system-deep-loop/runtime && npx vitest run tests/unit/executor-audit-provider-reset.vitest.ts)` printed `Test Files  1 passed (1)` and `Tests  6 passed (6)`.
- Deep-loop single-file neighbors passed: `tests/unit/executor-audit.vitest.ts` 96/96, `tests/unit/executor-audit-async-parity.vitest.ts` 5/5, `tests/unit/executor-audit-ledger-projection.vitest.ts` 18/18, `tests/unit/deep-research-ledger-schema.vitest.ts` 64/64, `tests/unit/dispatch-failure.vitest.ts` 2/2, `tests/unit/check-projection-coverage.vitest.ts` 8/8.
- Bots single-file neighbors passed: `tests/provider-wait.vitest.ts` 7/7, `tests/request-queue.vitest.ts` 70/70, `tests/run-logic-review.vitest.ts` 10/10, `tests/runner.vitest.ts` 109/109, `tests/dispatch.vitest.ts` 55/55, `tests/runner-hardening.vitest.ts` 17/17, `tests/channel-queue-retry-ceiling.vitest.ts` 8/8.
- `npm run -s typecheck` in `.skilled/skills/system-skilled-bots/runtime` exited 0.
- `npm run -s typecheck` in `.skilled/skills/system-deep-loop/runtime` exited 0.
- `npm run -s typecheck:tests` in `.skilled/skills/system-deep-loop/runtime` exited 2 with four errors in the untouched `tests/unit/fanout-pool.vitest.ts` at lines 1691, 1702, 1703 and 1706 (`pool` does not exist in type `PoolItem`).
- Doc searches `rg -n -i 'reset time|resetAt|seven days'` matched `USER-GUIDE.md`, `ARCHITECTURE.md`, `feature-catalog/runs/run-control-and-recovery.md` and `executor-audit.md`; `rg -n 'provider-reset-delay.vitest.ts|executor-audit-provider-reset.vitest.ts'` matched both tests READMEs, the bots feature catalog and the deep-loop feature catalog.
- Diff checks found no added spec path, phase number, task id or requirement id in code comments, no package.json change, and no new `console.` or `process.env` line in the changed runtime libraries.
- `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/005-bots-refinement-research/026-hapimatic-recs-build/002-provider-reset-delay --strict` printed `Summary: Errors: 0  Warnings: 0` and `RESULT: PASSED`.

### Not run

- The whole bots vitest suite, the T001 whole-suite baseline, and the bots-tui cargo test and clippy checks were not run because the operator instruction forbids whole-suite and cargo runs for this build. The corresponding rows remain unticked in `tasks.md`.
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Whole-suite and cargo verification open** The whole bots vitest suite, whole-suite baseline and bots-tui `cargo test`/`cargo clippy` were not run per operator instruction, so tasks T001, T015, T018 and checklist items CHK-003, CHK-021 and CHK-024 remain unticked.
2. **Pre-existing `typecheck:tests` failure** `npm run -s typecheck:tests` in the deep-loop runtime exits 2 on the out-of-scope, untouched `tests/unit/fanout-pool.vitest.ts` `pool` type errors, so task T016 stayed unticked at closeout. Closed 2026-12-18 in `../005-open-ends`, which fixed those type errors, so `typecheck:tests` exits 0 and T016 is ticked.
3. **First deferral only** A provider reset up to seven days away is honored on the first provider deferral; the existing six-hour `WAIT_AGE_BOUND_MS` still applies to a later deferral, as designed in the spec.
<!-- /ANCHOR:limitations -->

---
