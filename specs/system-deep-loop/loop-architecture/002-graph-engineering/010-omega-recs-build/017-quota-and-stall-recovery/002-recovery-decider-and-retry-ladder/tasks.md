---
title: "Tasks: Phase 2: recovery-decider-and-retry-ladder"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "recovery decider and retry ladder tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 2: recovery-decider-and-retry-ladder

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`

Commands run from `.skilled/skills/system-deep-loop/runtime`. `Q` is `scripts/lib/quota-recovery.cjs`. `P` is `scripts/fanout-pool.cjs`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Confirm phase 001 shipped the `rate_limit` class (`scripts/lib/cli-guards.cjs`). Verify: `rg -n "RATE_LIMIT" scripts/lib/cli-guards.cjs` prints at least one line. Evidence: `RATE_LIMIT: 'rate_limit'` at `cli-guards.cjs:42` and two more lines.
- [x] T002 Record the pool and fan-out suite baseline (`tests/unit/fanout-pool.vitest.ts`). Verify: `npx vitest run tests/unit/fanout-pool.vitest.ts tests/unit/fanout-run.vitest.ts` exits 0 and its pass count is written in this task line. Evidence: exit 0, 2 files, 305 passed (2026-12-17).
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Create `decideQuotaAction` with the ladder, the hourly cap, the 6-hour wait cap and the final classes (`scripts/lib/quota-recovery.cjs`). Verify: `node -e "console.log(require('./scripts/lib/quota-recovery.cjs').decideQuotaAction('rate_limit',null,{models:[]}).action)"` prints `retry_after_delay`. Evidence: prints `retry_after_delay`. The decider takes a fourth `options` argument (`nowMs`, `recentRecoveryAtMs`, `modelId`) because the hourly cap needs the lineage's history and a pure decider cannot keep it.
- [x] T004 Delay the requeue by the verdict through a per-lineage not-before time (`scripts/fanout-pool.cjs`). Verify: `rg -n 'decideQuotaAction|notBefore' scripts/fanout-pool.cjs` prints the call and the check. Evidence: `decideQuotaAction` call at `fanout-pool.cjs:1017`, `notBeforeMs` check at `:981`. A delayed item sits off the queue in `delayedItems`, holding no slot.
- [x] T005 Add `quota_action` and `delay_ms` to the `retry_scheduled` event (`scripts/fanout-pool.cjs`). Verify: `rg -n 'quota_action' scripts/fanout-pool.cjs` prints one line. Evidence: `quota_action` at `fanout-pool.cjs:1060`, with `delay_ms`, `quota_reason` and, when present, `quota_target` and `reset_at`.
- [x] T006 Route `wait_until_reset` through `buildWaitCheckpoint` and `waitUntilCheckpointExpires` (`scripts/fanout-run.cjs`). Verify: `rg -n 'wait_until_reset' scripts/fanout-run.cjs` prints the branch. Evidence: `fanout-run.cjs:3181` writes the `wait_until_reset` row; `waitForQuotaReset` builds a per-lineage checkpoint with `buildWaitCheckpoint` and awaits `waitUntilCheckpointExpires`; the pool calls it through `quotaRecovery.waitUntilReset` (`fanout-run.cjs:5677`).
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T007 Write one test per decision row (`tests/unit/quota-recovery.vitest.ts`). Verify: `npx vitest run tests/unit/quota-recovery.vitest.ts` exits 0 with at least 9 cases. Evidence: exit 0, 14 passed.
- [x] T008 Add a fake-clock test that no delayed lineage is requeued early (`tests/unit/fanout-pool.vitest.ts`). Verify: `npx vitest run tests/unit/fanout-pool.vitest.ts` exits 0 and the new case is listed. Evidence: exit 0, 59 passed; `does not requeue a rate-limited lineage before its 60 s delay ends` at `fanout-pool.vitest.ts:1615`.
- [x] T009 Rerun the T002 suites (`tests/unit/fanout-run.vitest.ts`). Verify: the T002 command exits 0 with the T002 pass count or higher. Evidence: exit 0, 2 files, 308 passed, the T002 count plus the 3 new pool cases.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Every row in `acceptance-criteria.md` is `Met`
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance**: See `acceptance-criteria.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md Evidence: spec.md §4.
- [x] CHK-002 [P0] Phase 001's handoff check passed Evidence: phase 001 strict validation PASSED and its measured command prints `rate_limit`.
- [x] CHK-003 [P1] The operator approved the build Evidence: operator chose "Build all four" on 2026-12-17, recorded in the 004 decision record.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `node --check` exits 0 on every changed `.cjs` file Evidence: `node --check` exits 0 on `quota-recovery.cjs`, `fanout-pool.cjs` and `fanout-run.cjs`.
- [x] CHK-011 [P0] No comment in the change names a spec path or task id Evidence: new comments state reasons only.
- [x] CHK-012 [P1] `decideQuotaAction` reads no clock or environment except through its arguments Evidence: `rg -n "Date.now|process.env" scripts/lib/quota-recovery.cjs` prints nothing; the clock comes only from `options.nowMs`.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met Evidence: acceptance-criteria.md AC-001..AC-006 Met.
- [x] CHK-021 [P0] The fake-clock pool test passes Evidence: see T008.
- [x] CHK-022 [P1] The over-cap reset and unknown-class rows return `fail` Evidence: test rows at `quota-recovery.vitest.ts:53` and `:69`.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] The decider reads no credential Evidence: the decider reads only its four arguments.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same four verdicts Evidence: all three name retry_after_delay, reroute, wait_until_reset and fail.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Scripted 429 fixtures live in `scratch/` only Evidence: no fixture files were needed: the scripted errors are inline in the two test files, and `scratch/` holds nothing.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 6 | 6/6 |
| P1 Items | 5 | 5/5 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-17
<!-- /ANCHOR:summary -->

---
