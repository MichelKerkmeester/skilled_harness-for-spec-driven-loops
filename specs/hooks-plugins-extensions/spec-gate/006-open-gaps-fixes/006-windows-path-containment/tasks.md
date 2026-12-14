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

- [x] T001 List the string containment tests (`CORE`). Verify: `rg -n "startsWith\('/'\)" CORE` prints the lines. [EVIDENCE: two `startsWith('/')` sites at the pre-change `isExemptTargetPath` and `existingMutationTargetPath`, plus the `isPathWithin` prefix test]
- [x] T002 Record the core and Stop baselines after child 005. Verify: both print no failure. [EVIDENCE: core 173 pass, 3 skipped; Stop 37/37]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add the containment helper and use it (`CORE`). Verify: the table tests pass. [EVIDENCE: `CORE:1956`; table test `TEST:872` passes]
- [x] T004 Switch absolute tests and normalize classification (`CORE`, `session-stop.ts`). Verify: `rg -n "startsWith\('/'\)" CORE` prints nothing. [EVIDENCE: `CORE:2034`, `CORE:2045`, `CORE:2226`, `CORE:1886`, `CORE:1899`, `session-stop.ts:222`; prompt spec paths normalized by `normalizePromptSpecPaths` in `classifyIntent`; `rg` prints nothing]
- [x] T005 Add the win32 and posix table tests (`TEST`). Verify: `node --test TEST` lists them as passing. [EVIDENCE: `TEST:872` passes]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T006 Run the whole suite (`TEST`). Verify: `node --test TEST` prints `fail 0`. [EVIDENCE: 179 tests, 176 pass, 0 fail, 3 skipped; other hook test files 83/83]
- [x] T007 Rebuild the runtime and run the Stop suite. Verify: no failure. [EVIDENCE: `npm run build` exit 0; Stop suite 37/37]
- [x] T008 Review the diff with `@review` and record the verdict in `implementation-summary.md`. Verify: `rg -n "Review" implementation-summary.md` prints the verdict line. [EVIDENCE: first review APPROVED 91/100 with two P2s, both fixed; second review APPROVED 96/100; its P2 narrowing applied and tested both ways]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: no string containment test remains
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

- [x] CHK-001 [P0] Requirements documented in spec.md [EVIDENCE: spec.md REQ-001 to REQ-004]
- [x] CHK-002 [P0] Technical approach defined in plan.md [EVIDENCE: plan.md]
- [x] CHK-003 [P1] Baselines recorded after child 005 [EVIDENCE: 173 and 37 pass before the change]
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `node --check` on `CORE` exits 0 [EVIDENCE: `node --check` exit 0]
- [x] CHK-011 [P0] No new warning in the test output [EVIDENCE: no warning lines in the suite output]
- [x] CHK-012 [P1] Callers keep their fail direction [EVIDENCE: `isExemptTargetPath` still returns true outside the project and the binding callers still reject outside paths; existing exemption tests pass]
- [x] CHK-013 [P1] No ephemeral ids in code comments [EVIDENCE: the new comments carry no id]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met [EVIDENCE: acceptance-criteria.md AC-001 to AC-004 Met]
- [x] CHK-021 [P0] win32 and posix table tests pass [EVIDENCE: `TEST:872` passes]
- [x] CHK-022 [P1] Existing exemption tests pass [EVIDENCE: whole core suite 0 fail]
- [x] CHK-023 [P1] Stop suite passes after rebuild [EVIDENCE: Stop suite 37/37 after rebuild]
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Finding class: `class-of-bug`. Several sites share the separator assumption. [EVIDENCE: containment, absolute tests, exempt classification, detection paths and the Stop bound-path rule all changed]
- [x] CHK-FIX-002 [P0] Same-class producer inventory: `rg -n "startsWith\('/'\)|\+ '/'" CORE` reviewed. [EVIDENCE: the one remaining `${root}/` test at `CORE:1917` reads git paths already normalized to `/`]
- [x] CHK-FIX-003 [P0] Consumer inventory: `rg -n "isExemptTargetPath" .skilled .opencode .vibe` lists the callers. [EVIDENCE: core `CORE:2510` and `CORE:2531`, `hooks/codex/spec-gate-enforce.mjs:27`, `hooks/devin/permission-request-policy.mjs:128`]
- [x] CHK-FIX-004 [P0] Path table tests cover same path, child, sibling prefix, parent escape, drive letter, UNC and mixed separators. [EVIDENCE: `TEST:872` rows: same, child, mixed, sibling prefix, parent escape, other drive, UNC, `..foo`]
- [x] CHK-FIX-005 [P1] Matrix axes listed in `plan.md`. [EVIDENCE: plan.md:77]
- [x] CHK-FIX-006 [P1] N/A: the helper reads no process-wide state.
- [x] CHK-FIX-007 [P1] Evidence pinned to this child's commit. [EVIDENCE: this child's commit]
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets [EVIDENCE: diff has no secret]
- [x] CHK-031 [P0] Realpath canonicalization still runs before containment [EVIDENCE: `realpathOrNearestExisting` calls unchanged before every `isPathWithin` call]
- [x] CHK-032 [P1] N/A: no auth surface
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec/plan/tasks synchronized [EVIDENCE: docs updated together]
- [x] CHK-041 [P1] The helper comment states the containment rule [EVIDENCE: JSDoc above `CORE:1956`]
- [x] CHK-042 [P2] N/A: no README describes containment
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only [EVIDENCE: the red-proof probe ran in the session scratchpad]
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
