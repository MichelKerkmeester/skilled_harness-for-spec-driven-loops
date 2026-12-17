---
title: "Tasks: Phase 8: deep-loop-phased-folder"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "deep loop phased folder tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 8: deep-loop-phased-folder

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

`S` is `.skilled/skills/system-deep-loop/runtime/scripts/phased-folder.cjs`. `D` is `.skilled/commands/deep`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Read the three deep command setups, workflows and the `create.sh` phase flags (`D/assets/*.txt`, `D/assets/*.yaml`, `create.sh`). Verify: `rg -c -i "phase.parent|phased" D/*.md D/assets/*.txt D/assets/*.yaml` printed no match before the change.
- [x] T002 Scaffold this child under the 009 phase parent (`create.sh --phase --parent ... --level 2`). Verify: `ls 008-deep-loop-phased-folder` lists `spec.md`, `plan.md`, `tasks.md`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add `resolve` with the decisions `use`, `create-child`, `create-sibling`, `create-parent`, `refuse` and `needs-folder`, plus `--resume` and `--apply` (`S`). Verify: `node S resolve --mode research --candidate <009 parent>` prints `"decision":"create-child"`.
- [x] T004 Add `followups` with one to four `--phase "<name>::<desc>"`, `--level` and `--apply` (`S`). Verify: five `--phase` values print `at most 4 follow-up phases per call` and exit 64.
- [x] T005 Add the unit, apply and parity tests (`phased-folder.vitest.ts`). Verify: `npx vitest run tests/unit/phased-folder.vitest.ts` prints `Tests 14 passed (14)`.
- [x] T006 [P] Add the phased folder rule to the router contracts (`D/research.md`, `D/review.md`, `D/loop.md`). Verify: `rg -c phased-folder.cjs D/*.md` prints 1 for each file.
- [x] T007 [P] Rewrite the folder question and add the resolve step and `--spec-folder` binding (`D/assets/deep-*-presentation.txt`). Verify: `rg -c phased-folder.cjs` prints 5, 5 and 2.
- [x] T008 [P] Add `step_enforce_phased_folder` and `step_scaffold_followup_phases` (`D/assets/deep-*.yaml`). Verify: `rg -c phased-folder.cjs` prints 3 for each and all three parse as YAML.
- [x] T009 Regenerate the compiled contracts (`D/assets/compiled/*.contract.markdown`). Verify: `check-contract-drift.cjs` prints `[CONTRACT DRIFT] OK commands=2`.
- [x] T010 Fill the phase 8 rows of the parent map (`../spec.md`). Verify: `rg -n 'TBD|Phase 8 scope' ../spec.md` prints nothing.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T011 Run `resolve` on real packets without `--apply`. Verify: a phase parent prints `create-child`, a phase child `create-sibling`, a track root and a missing path `create-parent`, a plain packet `refuse` with exit 2, and no candidate `needs-folder` with exit 2.
- [x] T012 Run the sk-code drift guards and the mirror check. Verify: `run-all-drift-guards.sh` prints `all 4 guards PASSED` and `sync-runtime-mirrors.cjs --check` prints `124 mirrors across 4 trees are in sync`.
- [x] T013 Run the full deep-loop runtime suite. Verify: `npx vitest run` in the runtime prints `failed` 0, or each failure passes when rerun alone.
- [x] T014 Validate this child and the parent. Verify: `validate.sh <folder> --strict` prints `RESULT: PASSED` for both.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: `resolve` printed the expected decision for each real packet kind
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Decisions**: See `decision-record.md`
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Evidence: REQ-001 to REQ-007.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Evidence: one shared resolver called from setup, guard and completion.
- [x] CHK-003 [P1] Dependencies identified and available. Evidence: the apply test runs the real `create.sh` phase mode.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Code passes lint/format checks. Evidence: `node --check` on the script exits 0 and the drift guards pass.
- [x] CHK-011 [P0] No console errors or warnings. Evidence: the unit file prints 14 passed with no stderr.
- [x] CHK-012 [P1] Error handling implemented. Evidence: usage errors exit 64, refusals exit 2, a failed `create.sh` exits 1.
- [x] CHK-013 [P1] Code follows project patterns. Evidence: the module header and numbered sections match the other runtime scripts.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Evidence: `acceptance-criteria.md` rows all Met.
- [x] CHK-021 [P0] Manual testing complete. Evidence: T011.
- [x] CHK-022 [P1] Edge cases tested. Evidence: no candidate, five follow-ups and a plain packet each exit as the spec's edge cases say.
- [x] CHK-023 [P1] Error scenarios validated. Evidence: the refuse reason names the packet's track as the place for a new phase parent.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Each actionable finding has a finding class. Evidence: one `class-of-bug` finding, deep runs bound to any folder.
- [x] CHK-FIX-002 [P0] Same-class producer inventory completed. Evidence: `/deep:research`, `/deep:review` and `/deep:loop` are the three commands that bind a run folder, and all three changed.
- [x] CHK-FIX-003 [P0] Consumer inventory completed. Evidence: the plan's affected-surfaces table names `create.sh`, `is-phase-parent.ts`, the setups, workflows, compiled contracts and fan-out lineages.
- [x] CHK-FIX-004 [P0] Security/path fixes include adversarial tests. Evidence: a candidate outside the `specs/` roots is refused by a unit test.
- [x] CHK-FIX-005 [P1] Matrix axes listed. Evidence: three modes by six decisions, with and without `--resume`.
- [x] CHK-FIX-006 [P1] Hostile env variant executed. Evidence: N/A, the script reads no process-wide state beyond its arguments.
- [x] CHK-FIX-007 [P1] Evidence pinned to a diff range. Evidence: working tree over `fd046819e7e`.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Evidence: the script reads no credential.
- [x] CHK-031 [P0] Input validation implemented. Evidence: NFR-S01, a candidate outside the specs roots is refused before any write.
- [x] CHK-032 [P1] Auth/authz working correctly. Evidence: N/A, no auth surface.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec/plan/tasks synchronized.
- [x] CHK-041 [P1] Code comments adequate. Evidence: the module header states why a plain packet is refused, with no spec ids.
- [x] CHK-042 [P2] README updated. Evidence: N/A, the command docs carry the rule.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Evidence: the edit scripts stayed in the session scratchpad and tests use temp directories.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Evidence: `ls -A scratch` prints only `.gitkeep`.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | 12/12 |
| P1 Items | 13 | 13/13 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-17
<!-- /ANCHOR:summary -->

---
