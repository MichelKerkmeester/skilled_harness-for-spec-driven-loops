---
title: "Tasks: Phase 4: command-wording"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "command wording tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 4: command-wording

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

`C` is `.skilled/commands`. `CC` is `.skilled/skills/system-deep-loop/runtime/scripts/compile-command-contracts.cjs`. `DRIFT` is `.skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs`. `MANIFEST` is `.skilled/commands/doctor/scripts/agents-md-manifest.cjs`. `CHECK` is `.skilled/commands/doctor/scripts/agents-md-check.cjs`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baseline inventory (`spec.md`). Verify: `git ls-files -z $C | xargs -0 rg -n 'Gate 3|Gate-3' | wc -l` prints 59 and `git ls-files -z $C | xargs -0 rg -l 'Gate 3|Gate-3' | wc -l` prints 23.
- [x] T002 [P] Confirm the compiler and drift check are green (`$CC`, `$DRIFT`). Verify: `node $DRIFT` exits 0 and prints `[CONTRACT DRIFT] OK commands=2`.
- [x] T003 [P] Confirm the phase 003 handoff is green (`AGENTS.md`, `$MANIFEST`). Verify: `node $MANIFEST --check` prints `[agents-md-manifest] PASS: 43 sections, 27 pins, derived matches AGENTS.md` and `node $CHECK --source` prints `STATUS=OK rows=12 findings=0 unknown=0`.
- [x] T004 [P] Confirm no doctor test asserts the fixture's old Gate 3 line (`$C/doctor/scripts/tests`). Verify: `rg -n 'File modifications require the spec folder question' $C/doctor/scripts/tests --glob '!**/fixtures/**'` prints no line and `git diff --quiet -- $C/doctor/scripts/tests/fixtures` exits 0.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T005 Reword the deep router, presentations and legacy bodies (`$C/deep/loop.md`, `$C/deep/assets/deep-loop-presentation.txt`, `$C/deep/assets/deep-research-presentation.txt`, `$C/deep/assets/deep-review-presentation.txt`, `$C/deep/research.md`, `$C/deep/review.md`, `$C/deep/assets/legacy/deep-research.body.markdown`, `$C/deep/assets/legacy/deep-review.body.markdown`). Verify: `rg -n 'through Gate 3|Gate 3 spec folder question|the Gate 3 answer|Gate 3 answer as its spec folder' $C/deep --glob '!assets/compiled/**'` prints no line.
- [x] T006 Reword the speckit YAML setup wording (`$C/speckit/assets/speckit-plan.yaml`, `$C/speckit/assets/speckit-complete.yaml`, `$C/speckit/assets/speckit-implement.yaml`, `$C/speckit/assets/speckit-resume.yaml`, `$C/speckit/assets/speckit-ai-council.yaml`). Verify: `rg -n 'spec folder question is Gate 3|Re-evaluate Gate 3|because Gate 3 is a required stop|Gate 3 was skipped|asking gate_3\.standard_question' $C/speckit` prints no line.
- [x] T007 Reword the speckit save and handoff folder wording (`$C/speckit/save.md`, `$C/speckit/handoff.md`, `$C/speckit/assets/save-presentation.txt`). Verify: `rg -n 'Gate 3 carry-over|Gate 3 answer|Gate 3 was answered|Gate 3 was never answered' $C/speckit` prints no line.
- [x] T008 Keep every `keep`, `doctor-copy` and `fixture` row unchanged (`$C/deep/assets/deep-research.yaml`, `$C/doctor`, `$C/doctor/scripts/tests/fixtures/sk-skill-convert/source/sk-git/SKILL.md`, child-dispatch strings and `:auto` satisfied lines). Verify: `git diff --quiet -- $C/doctor $C/deep/assets/deep-research.yaml` exits 0, `rg -n 'Gate 3 is already satisfied by that folder' $C/deep/research.md $C/deep/review.md` prints 2 lines and `rg -n 'Gate 3 is pre-resolved' $C/speckit/assets/speckit-plan.yaml $C/speckit/assets/speckit-complete.yaml $C/speckit/assets/speckit-implement.yaml $C/speckit/assets/speckit-ai-council.yaml` prints 5 lines.
- [x] T009 Regenerate both compiled deep contracts after all source edits (`$CC`). Verify: `node $CC --command deep/review --write` prints `.skilled/commands/deep/assets/compiled/deep-review.contract.markdown` and `node $CC --command deep/research --write` prints `.skilled/commands/deep/assets/compiled/deep-research.contract.markdown`, then `node $DRIFT` exits 0 and prints `[CONTRACT DRIFT] OK commands=2`.
- [x] T010 Confirm `/speckit:complete` gains no new folder-binding step (`$C/speckit/assets/speckit-complete-presentation.txt`, `$C/speckit/assets/speckit-complete.yaml`). Verify: `rg -n 'Q1\. Spec Folder' $C/speckit/assets/speckit-complete-presentation.txt` prints line 72, `git diff --quiet -- $C/speckit/assets/speckit-complete-presentation.txt` exits 0 and `git diff -U0 -- $C/speckit/assets/speckit-complete.yaml` shows only the line 493 wording pair.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T011 Run the closing inventory gate (`$C`). Verify: `git ls-files -z $C | xargs -0 rg -n 'Gate 3|Gate-3' | wc -l` prints 36, `git ls-files -z $C | xargs -0 rg -l 'Gate 3|Gate-3' | wc -l` prints 13, and the file list is the 13 allowlisted files in `spec.md`.
- [x] T012 Run the negative ownership phrase gate (`$C`). Verify: `git ls-files -z $C | xargs -0 rg -n 'Gate 3 answer|Gate 3 spec folder question|spec folder question is Gate 3|because Gate 3 is a required stop|Re-evaluate Gate 3|Resolve the owning spec folder through Gate 3|Gate 3 carry-over|Gate 3 was answered|Gate 3 was never answered|Gate 3 was skipped|asking gate_3\.standard_question'` prints no line and exits 1.
- [x] T013 Run the compiled contract drift check (`$DRIFT`). Verify: `node $DRIFT` exits 0 and prints `[CONTRACT DRIFT] OK commands=2`.
- [x] T014 Run the doctor regression checks (`$C/doctor`, `$MANIFEST`, `$CHECK`). Verify: `git diff --name-only -- $C/doctor` prints no line, `node $MANIFEST --check` prints the PASS line and exits 0, and `node $CHECK --source` prints `STATUS=OK rows=12 findings=0 unknown=0`.
- [x] T015 Check added prose hygiene (`$C`). Verify: `git diff -U0 -- $C | rg '^\+[^+]' | rg ';|—|, (and|or) '` prints no line.
- [x] T016 Record the baseline and final counts plus AC evidence in `implementation-summary.md`. Verify: `rg -o 'YOUR_VALUE_HERE' implementation-summary.md | wc -l` prints 0.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Closing grep gate prints 36 hits across 13 allowlisted files and no reword passage
- [x] `node $DRIFT` exits 0 with `[CONTRACT DRIFT] OK commands=2`
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance criteria**: See `acceptance-criteria.md`
- **Research**: `../research/research.md` ranked step 5 and the Command audit table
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

A blocked task is marked `[B]` with the blocking command output pasted under it.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] `spec.md` lists REQ-001 to REQ-010 and the inventory of 23 files, 59 hits and one class per row.
- [x] CHK-002 [P0] `plan.md` names the target wording for every reword passage plus both compiled contract rebuild commands and the drift check.
- [x] CHK-003 [P1] The baseline exact grep output is recorded before edits.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Every `reword` row is reworded while `keep`, `doctor-copy`, `fixture` and `regenerate` targets are not hand-edited.
- [x] CHK-011 [P0] Both compiled contracts are rebuilt only with the compiler and `node $DRIFT` exits 0 with `[CONTRACT DRIFT] OK commands=2`.
- [x] CHK-012 [P1] New prose has no em dash, no semicolon and no serial comma: `git diff -U0 -- $C | rg '^\+[^+]' | rg ';|—|, (and|or) '` prints no line.
- [x] CHK-013 [P1] No `.skilled/commands/doctor` path changes and both phase 003 manifest checks still exit 0.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every `acceptance-criteria.md` row is `Met` with observed evidence.
- [x] CHK-021 [P0] The closing grep gate prints 36 hits across 13 allowlisted files and leaves no `reword` row, and the negative phrase grep prints no line.
- [x] CHK-022 [P1] Each reworded passage is true with the flag off and on and names the command's own setup as the asker or binder of the folder.
- [x] CHK-023 [P1] `/speckit:complete` keeps its existing Q1 Spec Folder path and only its line 493 attribution changes.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] Wording never states that command-only mode disables `SYSTEM_SPEC_GATE_ENFORCE` and no auth or secret surface changes.
- [x] CHK-031 [P0] No file outside `.skilled/commands` changes in the implementation, apart from this phase's packet docs.
- [x] CHK-032 [P1] Internal identifiers `gate_3`, `gate_3_compliance` and `gate3_classification` stay intact and only prose is reworded.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] `spec.md`, `plan.md` and `tasks.md` agree on 23 files, 59 hits and class totals of 23 reword, 4 regenerate, 20 doctor-copy, 1 fixture and 11 keep.
- [x] CHK-041 [P1] `implementation-summary.md` records the observed counts and evidence after implementation.
- [x] CHK-042 [P2] Barter overlay copies wait for phase 006 and hook session-handover docs outside `.skilled/commands` stay out of scope.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temporary inventory output stays in the session scratchpad and never enters the repo.
- [x] CHK-051 [P1] `git status --short` shows only `.skilled/commands` edits and this phase's packet docs during implementation.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 8/8 |
| P1 Items | 10 | 10/10 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-16
<!-- /ANCHOR:summary -->

---
