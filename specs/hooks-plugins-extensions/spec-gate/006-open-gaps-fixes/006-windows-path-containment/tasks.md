---
title: "Tasks: Phase 6: windows-path-containment"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "windows path containment tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 6: windows-path-containment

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

- [ ] T001 List the string containment tests (`CORE`). Verify: `rg -n "startsWith\('/'\)" CORE` prints the lines.
- [ ] T002 Record the core and Stop baselines after child 005. Verify: both print no failure.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T003 Add the containment helper and use it (`CORE`). Verify: the table tests pass.
- [ ] T004 Switch absolute tests and normalize classification (`CORE`, `session-stop.ts`). Verify: `rg -n "startsWith\('/'\)" CORE` prints nothing.
- [ ] T005 Add the win32 and posix table tests (`TEST`). Verify: `node --test TEST` lists them as passing.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T006 Run the whole suite (`TEST`). Verify: `node --test TEST` prints `fail 0`.
- [ ] T007 Rebuild the runtime and run the Stop suite. Verify: no failure.
- [ ] T008 Review the diff with `@review` and record the verdict in `implementation-summary.md`. Verify: `rg -n "Review" implementation-summary.md` prints the verdict line.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed: no string containment test remains
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Research**: `../../005-open-gaps-research/research/research.md` section 9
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
- [ ] CHK-003 [P1] Baselines recorded after child 005
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] `node --check` on `CORE` exits 0
- [ ] CHK-011 [P0] No new warning in the test output
- [ ] CHK-012 [P1] Callers keep their fail direction
- [ ] CHK-013 [P1] No ephemeral ids in code comments
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] All acceptance criteria met
- [ ] CHK-021 [P0] win32 and posix table tests pass
- [ ] CHK-022 [P1] Existing exemption tests pass
- [ ] CHK-023 [P1] Stop suite passes after rebuild
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [ ] CHK-FIX-001 [P0] Finding class: `class-of-bug`. Several sites share the separator assumption.
- [ ] CHK-FIX-002 [P0] Same-class producer inventory: `rg -n "startsWith\('/'\)|\+ '/'" CORE` reviewed.
- [ ] CHK-FIX-003 [P0] Consumer inventory: `rg -n "isExemptTargetPath" .skilled .opencode .vibe` lists the callers.
- [ ] CHK-FIX-004 [P0] Path table tests cover same path, child, sibling prefix, parent escape, drive letter, UNC and mixed separators.
- [ ] CHK-FIX-005 [P1] Matrix axes listed in `plan.md`.
- [ ] CHK-FIX-006 [P1] N/A: the helper reads no process-wide state.
- [ ] CHK-FIX-007 [P1] Evidence pinned to this child's commit.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No hardcoded secrets
- [ ] CHK-031 [P0] Realpath canonicalization still runs before containment
- [ ] CHK-032 [P1] N/A: no auth surface
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Spec/plan/tasks synchronized
- [ ] CHK-041 [P1] The helper comment states the containment rule
- [ ] CHK-042 [P2] N/A: no README describes containment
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
