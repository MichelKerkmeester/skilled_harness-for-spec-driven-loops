---
title: "Tasks: Give edit_lines the exact line count, check its edits and accept Pi 1.11.0 in the benchmark"
description: "Ordered tasks for the line-count notice, the edit_lines quality check and the Pi 1.11.0 benchmark version."
trigger_phrases:
  - "edit lines line count tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Give edit_lines the exact line count, check its edits and accept Pi 1.11.0 in the benchmark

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests` when `spec.md` declares a Watch Set.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the extension baseline (`.pi/extensions/pi-cache-optimizer/package.json`). Verify: `npm test` prints `pass 120` and `tsc --noEmit` exits 0.
- [x] T002 [P] Record the hook baseline (`.skilled/hooks/post-edit-quality/tests/`). Verify: `node --test .skilled/hooks/post-edit-quality/tests/*.test.cjs` prints `pass 9`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add the notice cases and see them fail (`.pi/extensions/pi-cache-optimizer/tests/hash-verified-edits.test.ts`). Verify: `npm test` fails before T004. [EVIDENCE: the review cases gave the wrong output on the old code before the fix] [VERIFIED_AT:73259eecec9]
- [x] T004 Add the line-count notice and the tool text (`.pi/extensions/pi-cache-optimizer/index.ts`). Verify: `npm test` prints `fail 0`. [EVIDENCE: `npm test` 136 of 136] [VERIFIED_AT:73259eecec9]
- [x] T005 [P] Run the quality checks after `edit_lines`, with a Pi suite (`.skilled/hooks/post-edit-quality/pi/post-edit-quality.ts`). Verify: `node --test .skilled/hooks/post-edit-quality/tests/*.test.cjs` prints `fail 0`. [EVIDENCE: hook suite 14 of 14] [VERIFIED_AT:73259eecec9]
- [x] T006 [P] Pin Pi 1.11.0 and test the drift (`.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs`). Verify: `behavior-bench-run.test.cjs` prints `all assertions passed`. [EVIDENCE: `all assertions passed`, exit 0] [VERIFIED_AT:73259eecec9]
- [x] T007 Update the docs (`.pi/extensions/pi-cache-optimizer/README.md`). Verify: `rg -n '1\.10\.0' .skilled/skills/system-deep-loop/shared/behavior-benchmark` prints only the drift case. [EVIDENCE: only the drift case names 1.10.0] [VERIFIED_AT:73259eecec9]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Read a file through Pi 1.11.0's own read tool, the hook and `edit_lines` (`.pi/extensions/pi-cache-optimizer/index.ts`). Verify: each notice equals the file's line count and the edit applies. [EVIDENCE: 1,295 reads, no wrong count, 1,080 edits applied] [VERIFIED_AT:73259eecec9]
- [x] T009 Check the installed Pi against the preflight (`.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs`). Verify: `preflightLeg('pi-opencode-go-flash')` returns version 1.11.0. [EVIDENCE: version 1.11.0 with all five flags] [VERIFIED_AT:73259eecec9]
- [x] T010 Review the change (`spec.md`). Verify: the review reports no P0 and no open P1. [EVIDENCE: fourth review returned APPROVED with no P0 and no P1] [VERIFIED_AT:73259eecec9]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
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
- [x] CHK-003 [P1] Pi 1.11.0 installed: `pi --version` prints 1.11.0
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `tsc --noEmit` exits 0 in the extension [EVIDENCE: `tsc --noEmit` exit 0]
- [x] CHK-011 [P1] Comments state the reason and name no packet or task [EVIDENCE: comment check clean and the review found none]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met [EVIDENCE: 6 of 6 rows Met]
- [x] CHK-021 [P0] The three suites report 0 failures [EVIDENCE: 136, 14 and `all assertions passed`]
- [x] CHK-022 [P1] Each read kind and both final-newline states are covered [EVIDENCE: cases in `hash-verified-edits.test.ts` and the real-read run]
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Every sentence and example about `line_count` agrees with the notice [EVIDENCE: tool text case in `hash-verified-edits.test.ts`]
- [x] CHK-FIX-002 [P0] Consumers checked: `rg -n edit_lines .skilled/hooks .pi/extensions` [EVIDENCE: only the Pi adapter, the extension and their docs and tests name it]
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No secret added, and the refusal of a moved line is unchanged [EVIDENCE: no diff inside `validateEdits`]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks agree with the code [EVIDENCE: spec, plan and the AC-002 row amended for the final design]
- [x] CHK-041 [P1] The four READMEs, `framework.md` and the fork record are updated [EVIDENCE: in commit 73259eecec9]
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] No temporary file is left in the packet or the repository [EVIDENCE: the check scripts lived outside the repository]
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 8/8 |
| P1 Items | 6 | 6/6 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-23
<!-- /ANCHOR:summary -->

---



