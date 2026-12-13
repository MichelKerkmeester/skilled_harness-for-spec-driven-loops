---
title: "Tasks: Phase 1: trigger-turn-placement-cue"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "trigger turn placement cue tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 1: trigger-turn-placement-cue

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

- [x] T001 Read the self-bind branch (`CORE` around `classifyIntent`). Verify: `rg -n "Trigger-turn self-binding" CORE` prints one line.
- [x] T002 Record the baseline (`TEST`). Verify: `node --test TEST` prints `pass 163` and `fail 0`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add the placement-cue helper (`CORE`). Verify: `rg -n "placement" CORE` shows the helper.
- [x] T004 Require the cue in the self-bind branch before it binds (`CORE`). Verify: the reproduction prints `{"status":"open"}`.
- [x] T005 Add the pasted-report test and one test per cue form (`TEST`). Verify: `node --test TEST` lists the new test names as passing.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T006 Run the whole suite (`TEST`). Verify: `node --test TEST` prints `fail 0`.
- [x] T007 Run the reproduction (`scratchpad/repro-gap3.mjs`). Verify: it prints `{"status":"open"}`.
- [x] T008 Review the diff with `@review` and record the verdict in `implementation-summary.md`. Verify: `rg -n "Review" implementation-summary.md` prints the verdict line.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: the reproduction prints `open`
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Research**: `../../005-open-gaps-research/research/research.md` section 6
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

- [x] CHK-001 [P0] Requirements documented in spec.md
- [x] CHK-002 [P0] Technical approach defined in plan.md
- [x] CHK-003 [P1] Baseline recorded: 163 pass, 0 fail, 3 skipped
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `node --check` on `CORE` exits 0 [EVIDENCE: CHECK_OK]
- [x] CHK-011 [P0] No new warning in the test output
- [x] CHK-012 [P1] A prompt the helper cannot read leaves the gate open
- [x] CHK-013 [P1] No ephemeral ids in code comments
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met [EVIDENCE: acceptance-criteria.md, four rows Met]
- [x] CHK-021 [P0] Reproduction prints `open` [EVIDENCE: repro-gap3.mjs printed {"status":"open"}]
- [x] CHK-022 [P1] Two-folder and missing-folder controls stay open
- [x] CHK-023 [P1] Each cue form binds
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Finding class: `instance-only`. The self-bind branch is the only trigger-turn bind from prompt text.
- [x] CHK-FIX-002 [P0] Same-class producer inventory: `rg -n "extractSpecFolderCandidate\(" CORE` shows the self-bind branch as the only trigger-turn caller.
- [x] CHK-FIX-003 [P0] Consumer inventory: the helper is module-private and the branch's callers are the classify adapters, which pass the prompt through.
- [x] CHK-FIX-004 [P0] Parser table tests cover cue present, cue absent, two folders, missing folder and bare-name forms.
- [x] CHK-FIX-005 [P1] Matrix axes listed in `plan.md`: cue, folder count, existence, path form.
- [x] CHK-FIX-006 [P1] N/A: the helper reads no process-wide state.
- [x] CHK-FIX-007 [P1] Evidence pinned to this child's commit.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets
- [x] CHK-031 [P0] Path validation unchanged and still applied after the cue check
- [x] CHK-032 [P1] N/A: no auth surface
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec/plan/tasks synchronized
- [x] CHK-041 [P1] The self-bind comment in `CORE` states the cue rule
- [x] CHK-042 [P2] N/A: no README describes self-bind
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only
- [x] CHK-051 [P1] scratch/ cleaned before completion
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
