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

- [ ] T001 Confirm phase 001 shipped the `rate_limit` class (`scripts/lib/cli-guards.cjs`). Verify: `rg -n "RATE_LIMIT" scripts/lib/cli-guards.cjs` prints at least one line.
- [ ] T002 Record the pool and fan-out suite baseline (`tests/unit/fanout-pool.vitest.ts`). Verify: `npx vitest run tests/unit/fanout-pool.vitest.ts tests/unit/fanout-run.vitest.ts` exits 0 and its pass count is written in this task line.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T003 Create `decideQuotaAction` with the ladder, the hourly cap, the 6-hour wait cap and the final classes (`scripts/lib/quota-recovery.cjs`). Verify: `node -e "console.log(require('./scripts/lib/quota-recovery.cjs').decideQuotaAction('rate_limit',null,{models:[]}).action)"` prints `retry_after_delay`.
- [ ] T004 Delay the requeue by the verdict through a per-lineage not-before time (`scripts/fanout-pool.cjs`). Verify: `rg -n 'decideQuotaAction|notBefore' scripts/fanout-pool.cjs` prints the call and the check.
- [ ] T005 Add `quota_action` and `delay_ms` to the `retry_scheduled` event (`scripts/fanout-pool.cjs`). Verify: `rg -n 'quota_action' scripts/fanout-pool.cjs` prints one line.
- [ ] T006 Route `wait_until_reset` through `buildWaitCheckpoint` and `waitUntilCheckpointExpires` (`scripts/fanout-run.cjs`). Verify: `rg -n 'wait_until_reset' scripts/fanout-run.cjs` prints the branch.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T007 Write one test per decision row (`tests/unit/quota-recovery.vitest.ts`). Verify: `npx vitest run tests/unit/quota-recovery.vitest.ts` exits 0 with at least 9 cases.
- [ ] T008 Add a fake-clock test that no delayed lineage is requeued early (`tests/unit/fanout-pool.vitest.ts`). Verify: `npx vitest run tests/unit/fanout-pool.vitest.ts` exits 0 and the new case is listed.
- [ ] T009 Rerun the T002 suites (`tests/unit/fanout-run.vitest.ts`). Verify: the T002 command exits 0 with the T002 pass count or higher.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Every row in `acceptance-criteria.md` is `Met`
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

- [ ] CHK-001 [P0] Requirements documented in spec.md
- [ ] CHK-002 [P0] Phase 001's handoff check passed
- [ ] CHK-003 [P1] The operator approved the build
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] `node --check` exits 0 on every changed `.cjs` file
- [ ] CHK-011 [P0] No comment in the change names a spec path or task id
- [ ] CHK-012 [P1] `decideQuotaAction` reads no clock or environment except through its arguments
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] All acceptance criteria met
- [ ] CHK-021 [P0] The fake-clock pool test passes
- [ ] CHK-022 [P1] The over-cap reset and unknown-class rows return `fail`
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] The decider reads no credential
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Spec, plan and tasks name the same four verdicts
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Scripted 429 fixtures live in `scratch/` only
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 6 | 0/6 |
| P1 Items | 5 | 0/5 |
| P2 Items | 0 | 0/0 |

**Verification Date**: Not yet verified (planning only)
<!-- /ANCHOR:summary -->

---
