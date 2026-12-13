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

- [x] T001 Read `operatorTextOf` (`CORE`). Verify: `rg -n "export function operatorTextOf" CORE` prints one line. [EVIDENCE: `CORE:959`]
- [x] T002 Record the baselines after child 004 (`TEST`, `spec-gate-claude.test.mjs`). Verify: both print `fail 0`. [EVIDENCE: core 169 pass, 3 skipped; Claude 14 pass, both fail 0]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Parameterize the strip and thread the list through (`CORE`). Verify: `rg -n "task-notification" CORE` prints nothing. [EVIDENCE: `CORE:942-967`; `rg` prints nothing]
- [x] T004 Name and pass the Claude list (`hooks/claude/spec-gate-classify.mjs`). Verify: `rg -n "task-notification" hooks/claude/spec-gate-classify.mjs` prints the list. [EVIDENCE: `hooks/claude/spec-gate-classify.mjs:16` and the `runClassifyGate` call at line 34]
- [x] T005 Update the wrapper tests, add the second-wrapper and adapter tests, update the README. Verify: both suites list them as passing. [EVIDENCE: `TEST:2156`, `TEST:2175`, `TEST:2191`, `spec-gate-claude.test.mjs:163`; README line 45 rewritten]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T006 Run the whole suite (`TEST`). Verify: `node --test TEST` prints `fail 0`. [EVIDENCE: 176 tests, 173 pass, 0 fail, 3 skipped]
- [x] T007 Run `spec-gate-claude.test.mjs`. Verify: `fail 0`. [EVIDENCE: 15 tests, 15 pass, 0 fail]
- [x] T008 Review the diff with `@review` and record the verdict in `implementation-summary.md`. Verify: `rg -n "Review" implementation-summary.md` prints the verdict line. [EVIDENCE: APPROVED, advisory score 95/100; its P2 escaping test added and shown to fail with the escape removed]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: the core names no wrapper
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

- [x] CHK-001 [P0] Requirements documented in spec.md [EVIDENCE: spec.md REQ-001 to REQ-004]
- [x] CHK-002 [P0] Technical approach defined in plan.md [EVIDENCE: plan.md]
- [x] CHK-003 [P1] Baselines recorded after child 004 [EVIDENCE: 169 and 14 pass before the change]
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `node --check` on `CORE` exits 0 [EVIDENCE: `node --check` exit 0 on the core and the Claude adapter]
- [x] CHK-011 [P0] No new warning in the test output [EVIDENCE: no warning lines in either suite]
- [x] CHK-012 [P1] An empty or invalid list returns the prompt unchanged [EVIDENCE: `CORE:961-964`; `TEST:2191` passes]
- [x] CHK-013 [P1] No ephemeral ids in code comments [EVIDENCE: the new comments carry no id]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met [EVIDENCE: acceptance-criteria.md AC-001 to AC-004 Met]
- [x] CHK-021 [P0] Claude adapter report-only test passes [EVIDENCE: `spec-gate-claude.test.mjs:163` passes]
- [x] CHK-022 [P1] Existing wrapper tests pass with the list [EVIDENCE: five wrapper tests pass `reportWrappers: ['task-notification']`, from `TEST:2069`]
- [x] CHK-023 [P1] Second-wrapper and prose tests pass [EVIDENCE: `TEST:2156`, `TEST:2175` and prose test `TEST:2120` pass]
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Finding class: `cross-consumer`. Every classify adapter reaches the core. [EVIDENCE: every classify adapter reaches `classifyIntent` at `CORE:2240`]
- [x] CHK-FIX-002 [P0] Same-class producer inventory: `rg -n "operatorTextOf" CORE` shows one caller. [EVIDENCE: one caller at `CORE:2262`]
- [x] CHK-FIX-003 [P0] Consumer inventory: `rg -n "runClassifyGate\(" .skilled .opencode .vibe` lists the adapters. [EVIDENCE: Claude, Codex, Cursor, Devin, DSH, Pi and Vibe call `runClassifyGate`; OpenCode calls `classifyIntent` at `.opencode/plugins/system-spec-gate.js:238`]
- [x] CHK-FIX-004 [P0] Parser tests cover an empty list, one name, two names, mixed text and prose naming the tag. [EVIDENCE: empty `TEST:2191`, one name `TEST:2069`, two names `TEST:2156`, mixed `TEST:2175`, prose `TEST:2120`]
- [x] CHK-FIX-005 [P1] Matrix axes listed in `plan.md`. [EVIDENCE: plan.md:77]
- [x] CHK-FIX-006 [P1] N/A: the helper reads no process-wide state.
- [x] CHK-FIX-007 [P1] Evidence pinned to this child's commit. [EVIDENCE: this child's commit]
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets [EVIDENCE: diff has no secret]
- [x] CHK-031 [P0] Wrapper names are escaped before building the pattern [EVIDENCE: `CORE:944`]
- [x] CHK-032 [P1] N/A: no auth surface
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec/plan/tasks synchronized [EVIDENCE: docs updated together]
- [x] CHK-041 [P1] The adapter comment states why the list lives there [EVIDENCE: `hooks/claude/spec-gate-classify.mjs:8-15`]
- [x] CHK-042 [P2] `hooks/lib/spec-gate/README.md` says the adapter names the wrappers [EVIDENCE: `hooks/lib/spec-gate/README.md:45`]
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
