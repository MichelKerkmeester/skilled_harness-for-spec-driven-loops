---
title: "Tasks: Phase 3: quota-pool-registry-and-account-switch"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "quota pool registry and account switch tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 3: quota-pool-registry-and-account-switch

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

Commands run from `.skilled/skills/system-deep-loop/runtime`. `R` is `scripts/lib/quota-pool-registry.cjs`. `F` is `scripts/fanout-run.cjs`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Record the operator's answer on how OpenCode Go accounts switch (`spec.md`). Verify: `rg -n 'UNKNOWN' spec.md` prints nothing in the open questions section.
- [ ] T002 Record the router and fan-out suite baseline (`tests/unit/fallback-router.vitest.ts`). Verify: `npx vitest run tests/unit/fallback-router.vitest.ts tests/unit/fanout-run.vitest.ts` exits 0 and its pass count is written in this task line.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T003 Build the registry from executor config and validate it with `validateFallbackGraph` (`scripts/lib/quota-pool-registry.cjs`). Verify: `node -e` loading a two-pool fixture prints two `quota_pool` values.
- [ ] T004 Call `resolveFallback` on the `reroute` verdict and narrow `envGrant` to the target pool's key (`scripts/fanout-run.cjs`). Verify: `rg -n 'resolveFallback' scripts/fanout-run.cjs` prints the call.
- [ ] T005 Write a reroute ledger row naming both pools and the grant id (`scripts/fanout-run.cjs`). Verify: `rg -n 'quota_reroute' scripts/fanout-run.cjs` prints the row builder.
- [ ] T006 [P] Replace the shipped claim with the runtime caller and its limits (`feature-catalog/executor/fallback-router.md`). Verify: `rg -n 'shipped behavior' feature-catalog/executor/fallback-router.md` prints nothing.
- [ ] T007 [P] Correct the `fallback-router.ts` row (`lib/deep-loop/README.md`). Verify: `rg -n 'fallback-router.ts' lib/deep-loop/README.md` prints a row naming the quota reroute.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T008 Write registry, reroute and grant tests with fixture credential keys (`tests/unit/quota-pool-registry.vitest.ts`). Verify: `npx vitest run tests/unit/quota-pool-registry.vitest.ts` exits 0 and a case asserts pool A's key is absent after reroute.
- [ ] T009 Rerun the T002 suites (`tests/unit/fanout-run.vitest.ts`). Verify: the T002 command exits 0 with the T002 pass count or higher.
- [ ] T010 Rerun the measured search (`spec.md`). Verify: `rg -l 'resolveFallback|createFallbackRouter' .skilled .opencode` lists a file under `runtime/scripts/`.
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
- [ ] CHK-002 [P0] The operator answered the account-switch question
- [ ] CHK-003 [P1] The operator approved the build
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] `node --check` exits 0 on every changed `.cjs` file
- [ ] CHK-011 [P0] No comment in the change names a spec path or task id
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] All acceptance criteria met
- [ ] CHK-021 [P1] The both-pools-exhausted case ends after one hop
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] Each pool's grant names exactly one credential key
- [ ] CHK-031 [P0] No credential value appears in a ledger row or test snapshot
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Catalog §2 and the README row match the runtime caller
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Fixture configs live in the test file or `scratch/` only
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 7 | 0/7 |
| P1 Items | 4 | 0/4 |
| P2 Items | 0 | 0/0 |

**Verification Date**: Not yet verified (planning only)
<!-- /ANCHOR:summary -->

---
