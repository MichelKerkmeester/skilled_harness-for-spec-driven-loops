---
title: "Tasks: Phase 3: question-destination-intent"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "question destination intent tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 3: question-destination-intent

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

- [x] T001 Read `bindQuestionToolAnswer` (`CORE`). Verify: `rg -n "export function bindQuestionToolAnswer" CORE` prints one line.
- [x] T002 Record the baseline after child 001 (`TEST`). Verify: `node --test TEST` prints `pass 165` and `fail 0`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add the destination-intent helper (`CORE`). Verify: `rg -n "not_destination_question" CORE` prints a line.
- [x] T004 Call it before the bind and skip writes (`CORE`). Verify: the reproduction prints `accepted:false` for the first two questions.
- [x] T005 Add the non-placement and real-wording tests (`TEST`). Verify: `node --test TEST` lists them as passing.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T006 Run the whole suite (`TEST`). Verify: `node --test TEST` prints `fail 0`.
- [x] T007 Run the reproduction (`scratchpad/repro-gap4.mjs`). Verify: false, false, true.
- [x] T008 Review the diff with `@review` and record the verdict in `implementation-summary.md`. Verify: `rg -n "Review" implementation-summary.md` prints the verdict line.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: the reproduction prints false, false, true
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Research**: `../../005-open-gaps-research/research/research.md` section 7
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
- [x] CHK-003 [P1] Baseline recorded after child 001: 165 pass, 0 fail, 3 skipped
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `node --check` on `CORE` exits 0
- [x] CHK-011 [P0] No new warning in the test output
- [x] CHK-012 [P1] A question the helper cannot read writes no state
- [x] CHK-013 [P1] No ephemeral ids in code comments
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met
- [x] CHK-021 [P0] Reproduction prints false, false, true [EVIDENCE: repro-gap4.mjs output]
- [x] CHK-022 [P1] Every existing binder test keeps its reason
- [x] CHK-023 [P1] Each real recorded wording binds
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Finding class: `cross-consumer`. Seven readers share the binder.
- [x] CHK-FIX-002 [P0] Same-class producer inventory: `rg -n "SPEC_QUESTION_TEXT_REGEX" CORE` shows the binder as the only user.
- [x] CHK-FIX-003 [P0] Consumer inventory: `rg -n "bindQuestionToolAnswer" .skilled .opencode .vibe` lists the readers and adapters.
- [x] CHK-FIX-004 [P0] Parser table tests cover where, bare which, which with verb, Gate 3 marker, header-only and non-placement forms.
- [x] CHK-FIX-005 [P1] Matrix axes listed in `plan.md`.
- [x] CHK-FIX-006 [P1] N/A: the helper reads no process-wide state.
- [x] CHK-FIX-007 [P1] Evidence pinned to this child's commit.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets
- [x] CHK-031 [P0] Path validation unchanged and still applied
- [x] CHK-032 [P1] N/A: no auth surface
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec/plan/tasks synchronized
- [x] CHK-041 [P1] The binder comment in `CORE` states the destination rule
- [x] CHK-042 [P2] README updated to the destination rule [EVIDENCE: hooks/lib/spec-gate/README.md binder paragraph]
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
