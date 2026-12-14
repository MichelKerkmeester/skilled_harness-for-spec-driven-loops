---
title: "Tasks: Phase 7: stale-limitation-records"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "stale limitation records tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 7: stale-limitation-records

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

`S2` is `specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/implementation-summary.md`. `S4` is `specs/hooks-plugins-extensions/spec-gate/004-agent-report-prompt-filter/implementation-summary.md`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Confirm children 002 to 006 are committed (`git log`). Verify: `git log --oneline` lists each child's `fix(spec-gate)` commit. [EVIDENCE: `fcd2ba216e8` 001, `ed7acae40eb` 002, `8639470f30e` 003, `3dfd48e3a06` 004, `f82aa35ee9e` 005, `7dbacb5120c` 006]
- [x] T002 Rerun the registration sync test (`cli/tests/hook-registration-sync.vitest.ts`). Verify: `npx vitest run` prints `12 passed`. [EVIDENCE: `Tests 12 passed (12)`; the file pins 124 bindings]
- [x] T003 [P] Rerun the advisor settings parity test (`tests/hooks/settings-driven-invocation-parity.vitest.ts`). Verify: `npx vitest run` prints `41 passed`. [EVIDENCE: `Tests 41 passed (41)`; the file pins `SessionStart: 10`]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Rewrite limitation 12 with 124 bindings, 10 SessionStart entries and both passing (`S2`). Verify: `rg -n "124" S2` prints the entry. [EVIDENCE: S2 limitation 12]
- [x] T005 Mark limitation 5 resolved by child 004 (`S2`). Verify: `rg -n "Resolved" S2` lists it. [EVIDENCE: S2 limitation 5 cites `3dfd48e3a06`]
- [x] T006 Mark limitation 8 resolved by child 006 (`S2`). Verify: `rg -n "Resolved" S2` lists it. [EVIDENCE: S2 limitation 8 cites `7dbacb5120c`]
- [x] T007 Mark limitation 13 resolved by child 003 (`S2`). Verify: `rg -n "Resolved" S2` lists it. [EVIDENCE: S2 limitation 13 cites `8639470f30e`]
- [x] T008 Mark limitation 1 resolved by child 005 (`S4`). Verify: `rg -n "Resolved" S4` prints it. [EVIDENCE: S4 limitation 1 cites `f82aa35ee9e`, marked resolved in part]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 Validate packet 002 (`validate.sh --strict`). Verify: prints `RESULT: PASSED`. [EVIDENCE: Errors 0, `RESULT: PASSED`]
- [x] T010 Validate packet 004 (`validate.sh --strict`). Verify: prints `RESULT: PASSED`. [EVIDENCE: after `repair-derived.cjs --apply` refreshed graph metadata, Errors 0, Warnings 1 (LEVEL_MATCH, present before), `RESULT: PASSED`]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: no edited entry contradicts a run on the final branch
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Research**: `../../005-open-gaps-research/research/research.md` section 14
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

- [x] CHK-001 [P0] Requirements documented in spec.md [EVIDENCE: spec.md REQ-001 to REQ-003]
- [x] CHK-002 [P0] Technical approach defined in plan.md [EVIDENCE: plan.md]
- [x] CHK-003 [P1] Children 002 to 006 committed [EVIDENCE: T001]
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] N/A: no code changes
- [x] CHK-011 [P1] Each edited entry keeps its original meaning [EVIDENCE: each entry keeps its original text and gains a resolution sentence]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met [EVIDENCE: acceptance-criteria.md AC-001 to AC-003 Met]
- [x] CHK-021 [P0] Both registration tests pass on the final branch [EVIDENCE: 12/12 and 41/41]
- [x] CHK-022 [P1] Packets 002 and 004 validate strict [EVIDENCE: T009 and T010]
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets [EVIDENCE: documentation only, no secret]
- [x] CHK-031 [P1] N/A: documentation only
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec/plan/tasks synchronized [EVIDENCE: docs updated together]
- [x] CHK-041 [P1] Each resolution names the child and its commit [EVIDENCE: four entries cite a child and its commit; limitation 12 cites this child and the test runs]
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only [EVIDENCE: no temp files]
- [x] CHK-051 [P1] scratch/ cleaned before completion [EVIDENCE: scratch/ holds only its placeholder]
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 6 | 6/6 |
| P1 Items | 9 | 9/9 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-13
<!-- /ANCHOR:summary -->
