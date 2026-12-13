---
title: "Tasks: Phase 4: detection-attempt-flag"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "detection attempt flag tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 4: detection-attempt-flag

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

`CORE` is `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs`. `TEST` is `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Read the detection branch (`CORE`). Verify: `rg -n "const undelivered = " CORE` prints one line.
- [ ] T002 Record the baseline after child 003 (`TEST`). Verify: `node --test TEST` prints `fail 0`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T003 Add the attempt field and the detection condition (`CORE`). Verify: `rg -n "detectionAttemptedForAskedAtMs" CORE` prints lines.
- [ ] T004 Write the field on every attempt (`CORE`). Verify: the no-candidate test passes.
- [ ] T005 Add the deferral and no-candidate tests (`TEST`). Verify: `node --test TEST` lists them as passing.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T006 Run the whole suite (`TEST`). Verify: `node --test TEST` prints `fail 0`.
- [ ] T007 Run the deferral test against the pre-change core. Verify: it fails before and passes after.
- [ ] T008 Review the diff with `@review` and record the verdict in `implementation-summary.md`. Verify: `rg -n "Review" implementation-summary.md` prints the verdict line.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed: red before, green after
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Research**: `../../005-open-gaps-research/research/research.md` section 5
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
- [ ] CHK-002 [P0] Technical approach defined in plan.md
- [ ] CHK-003 [P1] Baseline recorded after child 003
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] `node --check` on `CORE` exits 0
- [ ] CHK-011 [P0] No new warning in the test output
- [ ] CHK-012 [P1] A detection that throws records the attempt and fails open
- [ ] CHK-013 [P1] No ephemeral ids in code comments
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] All acceptance criteria met
- [ ] CHK-021 [P0] Deferral test red before, green after
- [ ] CHK-022 [P1] Existing detection tests pass
- [ ] CHK-023 [P1] Delivery count unchanged by the Writes
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [ ] CHK-FIX-001 [P0] Finding class: `cross-consumer`. Every deferral runtime shares the branch.
- [ ] CHK-FIX-002 [P0] Same-class producer inventory: `rg -n "detectCandidatePacket\(" CORE` shows one caller.
- [ ] CHK-FIX-003 [P0] Consumer inventory: `rg -n "classify-deferral" .skilled .opencode .vibe` lists the adapters.
- [ ] CHK-FIX-004 [P0] Tests cover marker set with candidate, marker set without candidate, and a second write.
- [ ] CHK-FIX-005 [P1] Matrix axes listed in `plan.md`.
- [ ] CHK-FIX-006 [P1] N/A: the helper reads no process-wide state.
- [ ] CHK-FIX-007 [P1] Evidence pinned to this child's commit.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No hardcoded secrets
- [ ] CHK-031 [P0] Detection's in-root and symlink checks unchanged
- [ ] CHK-032 [P1] N/A: no auth surface
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Spec/plan/tasks synchronized
- [ ] CHK-041 [P1] The branch comment in `CORE` states why detection is separate from delivery
- [ ] CHK-042 [P2] N/A: no README describes detection
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Temp files in scratch/ only
- [ ] CHK-051 [P1] scratch/ cleaned before completion
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | 0/12 |
| P1 Items | 13 | 0/13 |
| P2 Items | 1 | 0/1 |

**Verification Date**: 2026-12-13
<!-- /ANCHOR:summary -->
