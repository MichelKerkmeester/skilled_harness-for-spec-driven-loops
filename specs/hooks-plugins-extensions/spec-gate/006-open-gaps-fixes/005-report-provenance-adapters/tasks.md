---
title: "Tasks: Phase 5: report-provenance-adapters"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "report provenance adapters tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 5: report-provenance-adapters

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

- [ ] T001 Read `operatorTextOf` (`CORE`). Verify: `rg -n "export function operatorTextOf" CORE` prints one line.
- [ ] T002 Record the baselines after child 004 (`TEST`, `spec-gate-claude.test.mjs`). Verify: both print `fail 0`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T003 Parameterize the strip and thread the list through (`CORE`). Verify: `rg -n "task-notification" CORE` prints nothing.
- [ ] T004 Name and pass the Claude list (`hooks/claude/spec-gate-classify.mjs`). Verify: `rg -n "task-notification" hooks/claude/spec-gate-classify.mjs` prints the list.
- [ ] T005 Update the wrapper tests, add the second-wrapper and adapter tests, update the README. Verify: both suites list them as passing.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T006 Run the whole suite (`TEST`). Verify: `node --test TEST` prints `fail 0`.
- [ ] T007 Run `spec-gate-claude.test.mjs`. Verify: `fail 0`.
- [ ] T008 Review the diff with `@review` and record the verdict in `implementation-summary.md`. Verify: `rg -n "Review" implementation-summary.md` prints the verdict line.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed: the core names no wrapper
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Research**: `../../005-open-gaps-research/research/research.md` section 8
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
- [ ] CHK-003 [P1] Baselines recorded after child 004
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] `node --check` on `CORE` exits 0
- [ ] CHK-011 [P0] No new warning in the test output
- [ ] CHK-012 [P1] An empty or invalid list returns the prompt unchanged
- [ ] CHK-013 [P1] No ephemeral ids in code comments
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] All acceptance criteria met
- [ ] CHK-021 [P0] Claude adapter report-only test passes
- [ ] CHK-022 [P1] Existing wrapper tests pass with the list
- [ ] CHK-023 [P1] Second-wrapper and prose tests pass
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [ ] CHK-FIX-001 [P0] Finding class: `cross-consumer`. Every classify adapter reaches the core.
- [ ] CHK-FIX-002 [P0] Same-class producer inventory: `rg -n "operatorTextOf" CORE` shows one caller.
- [ ] CHK-FIX-003 [P0] Consumer inventory: `rg -n "runClassifyGate\(" .skilled .opencode .vibe` lists the adapters.
- [ ] CHK-FIX-004 [P0] Parser tests cover an empty list, one name, two names, mixed text and prose naming the tag.
- [ ] CHK-FIX-005 [P1] Matrix axes listed in `plan.md`.
- [ ] CHK-FIX-006 [P1] N/A: the helper reads no process-wide state.
- [ ] CHK-FIX-007 [P1] Evidence pinned to this child's commit.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No hardcoded secrets
- [ ] CHK-031 [P0] Wrapper names are escaped before building the pattern
- [ ] CHK-032 [P1] N/A: no auth surface
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Spec/plan/tasks synchronized
- [ ] CHK-041 [P1] The adapter comment states why the list lives there
- [ ] CHK-042 [P2] `hooks/lib/spec-gate/README.md` says the adapter names the wrappers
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
