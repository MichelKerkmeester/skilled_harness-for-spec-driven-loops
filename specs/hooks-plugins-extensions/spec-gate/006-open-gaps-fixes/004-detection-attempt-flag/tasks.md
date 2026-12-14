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

- [x] T001 Read the detection branch (`CORE`). Verify: `rg -n "const undelivered = " CORE` prints one line. [EVIDENCE: `rg` prints `CORE:2559`]
- [x] T002 Record the baseline after child 003 (`TEST`). Verify: `node --test TEST` prints `fail 0`. [EVIDENCE: child 003 baseline 167 pass, 0 fail, 3 skipped]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add the attempt field and the detection condition (`CORE`). Verify: `rg -n "detectionAttemptedForAskedAtMs" CORE` prints lines. [EVIDENCE: `CORE:2561-2562`]
- [x] T004 Write the field on every attempt (`CORE`). Verify: the no-candidate test passes. [EVIDENCE: `CORE:2562-2563` writes the field before detection runs; no-candidate test `TEST:3728` passes]
- [x] T005 Add the deferral and no-candidate tests (`TEST`). Verify: `node --test TEST` lists them as passing. [EVIDENCE: `TEST:3700` and `TEST:3728` pass]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T006 Run the whole suite (`TEST`). Verify: `node --test TEST` prints `fail 0`. [EVIDENCE: 172 tests, 169 pass, 0 fail, 3 skipped]
- [x] T007 Run the deferral test against the pre-change core. Verify: it fails before and passes after. [EVIDENCE: pre-change core fails both (autoBound undefined, expected true); post-change passes both]
- [x] T008 Review the diff with `@review` and record the verdict in `implementation-summary.md`. Verify: `rg -n "Review" implementation-summary.md` prints the verdict line. [EVIDENCE: APPROVED, advisory score 95/100, one P2 fixed in spec.md]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: red before, green after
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

- [x] CHK-001 [P0] Requirements documented in spec.md [EVIDENCE: spec.md REQ-001 to REQ-004]
- [x] CHK-002 [P0] Technical approach defined in plan.md [EVIDENCE: plan.md]
- [x] CHK-003 [P1] Baseline recorded after child 003 [EVIDENCE: 167 pass before the change]
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `node --check` on `CORE` exits 0 [EVIDENCE: `node --check` exit 0]
- [x] CHK-011 [P0] No new warning in the test output [EVIDENCE: suite output has no warning lines]
- [x] CHK-012 [P1] A detection that throws records the attempt and fails open [EVIDENCE: the attempt is written before `detectCandidatePacket` runs, and the outer catch at the end of `evaluateMutation` allows the mutation]
- [x] CHK-013 [P1] No ephemeral ids in code comments [EVIDENCE: the one added comment carries no id]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met [EVIDENCE: acceptance-criteria.md AC-001 to AC-004 Met]
- [x] CHK-021 [P0] Deferral test red before, green after [EVIDENCE: red exit 1 before, pass 2 after]
- [x] CHK-022 [P1] Existing detection tests pass [EVIDENCE: whole suite 0 fail]
- [x] CHK-023 [P1] Delivery count unchanged by the Writes [EVIDENCE: `TEST:3728` asserts `questionDeliveredCount` unchanged]
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Finding class: `cross-consumer`. Every deferral runtime shares the branch. [EVIDENCE: Vibe, Pi and OpenCode deferral callers all reach `CORE:2561`]
- [x] CHK-FIX-002 [P0] Same-class producer inventory: `rg -n "detectCandidatePacket\(" CORE` shows one caller. [EVIDENCE: one caller at `CORE:2564`]
- [x] CHK-FIX-003 [P0] Consumer inventory: `rg -n "classify-deferral" .skilled .opencode .vibe` lists the adapters. [EVIDENCE: `.vibe/plugins/repo-guards/spec-gate-classify.mjs`, `hooks/pi/spec-gate-classify.ts`, `.opencode/plugins/system-spec-gate.js:253`]
- [x] CHK-FIX-004 [P0] Tests cover marker set with candidate, marker set without candidate, and a second write. [EVIDENCE: `TEST:3700` marker with candidate; `TEST:3728` marker without candidate and a second write]
- [x] CHK-FIX-005 [P1] Matrix axes listed in `plan.md`. [EVIDENCE: plan.md]
- [x] CHK-FIX-006 [P1] N/A: the helper reads no process-wide state.
- [x] CHK-FIX-007 [P1] Evidence pinned to this child's commit. [EVIDENCE: this child's commit]
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets [EVIDENCE: diff has no secret]
- [x] CHK-031 [P0] Detection's in-root and symlink checks unchanged [EVIDENCE: `detectCandidatePacket` and `packetAndSpecWithinSpecRoot` untouched in the diff]
- [x] CHK-032 [P1] N/A: no auth surface
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec/plan/tasks synchronized [EVIDENCE: docs updated together]
- [x] CHK-041 [P1] The branch comment in `CORE` states why detection is separate from delivery [EVIDENCE: `CORE:2560`]
- [x] CHK-042 [P2] N/A: no README describes detection
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only [EVIDENCE: proofs ran in the session scratchpad]
- [x] CHK-051 [P1] scratch/ cleaned before completion [EVIDENCE: scratch/ holds only its placeholder]
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | 12/12 |
| P1 Items | 13 | 13/13 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-13
<!-- /ANCHOR:summary -->
