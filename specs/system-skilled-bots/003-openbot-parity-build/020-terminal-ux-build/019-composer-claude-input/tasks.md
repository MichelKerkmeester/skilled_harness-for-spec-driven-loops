---
title: "Tasks: Phase 19: composer-claude-input"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "composer claude input tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 19: composer-claude-input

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A `[x]` task appends `[VERIFIED_AT:<sha>]`.

Every command runs from the worktree root. `C` is `.skilled/skills/system-skilled-bots/runtime/bots-tui`. `K` is `specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/008-docs-and-pictures/scratch/capture`. `G` is `specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/014-loop-finish-the-review-redesign/scratch/verify/crate-gate.sh`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the crate gate baseline on main. Verify: `bash $G` prints `failed 0`. Evidence: Baseline `passed 1255 failed 0`, the count 018 closed at. [VERIFIED_AT:fda0db47c39]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Put the bot's name in capitals as the last field of the composer's top rule, after the counts and the stash mark, and drop the stash first and the name last on a narrow rule (`$C/src/components/composer.rs`). Verify: `bash $G` passes `the_ruled_composer_stands_under_one_rule_naming_the_bot` and `a_narrow_page_keeps_the_name_on_the_rule_and_the_row_bare`. Evidence: Both pass in the gate run. `frame_edge` pushes `stash` first and the label last, then removes fields from the front. [VERIFIED_AT:fda0db47c39]
- [x] T003 Replace `composer_chip`, `composer_lead`, `CHIP_MODE`, `CHIP_GAP` and `CHIP_MIN_DRAFT` with one `composer_label`, and take the lead out of the draft width (`$C/src/layout/chat.rs`). Verify: `rg -n "composer_lead|composer_chip|CHIP_MODE|CHIP_GAP|CHIP_MIN_DRAFT" $C` prints nothing. Evidence: rg exit 1 with no output. [VERIFIED_AT:fda0db47c39]
- [x] T004 Move the click-to-caret column to the prompt's two columns (`$C/src/screens/bot_page.rs`). Verify: `bash $G` passes the chat and panes composer tests. Evidence: The re-pointed assertions in `tests/chat.rs` and `tests/panes.rs` pass. [VERIFIED_AT:fda0db47c39]
- [x] T005 Re-record the goldens and the design frames, and update `DESIGN.md`, the crate README and the packet copy of `mockups.md` (`$C/tests/golden/*.txt`, `$C/design/*.md`, `003-terminal-screen/001-ux-and-component-map/design/mockups.md`). Verify: `grep -n "ARCHIVE" $C/design/mockups.md` prints the named rule. Evidence: Lines 96 and 141 read `─ ARCHIVE ──` over `❯   Message archive`. [VERIFIED_AT:fda0db47c39]
- [x] T006 Fix the racy wait of phone shot 11, which matched a frame drawn before the inbox loaded the card (`$K/shots-phone.tsv`). Verify: `bash $K/capture.sh --set phone --only 11 --no-window` passes three times. Evidence: The wait changed from `Three merges` to `cache bump.`, three of three runs passed, then the full phone set passed. [VERIFIED_AT:fda0db47c39]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T007 Retake both sets, publish them and republish the pairs page. Verify: `bash .../scratch/verify/retake.sh` prints `0 older than the last crate commit`. Evidence: Desktop exit 0 with 125 run rows and 129 PNGs, phone exit 0 with 16, `checked 147 files, 0 older than the last crate commit`, `index.md` at version 1.8.5.0 and head `fda0db47c39`, pairs page Version 3 at its artifact URL. No retaken frame holds `WRITE  <bot>` in the composer. [VERIFIED_AT:fda0db47c39]
- [x] T008 Run the crate gate from the final state and validate the packet. Verify: the gate prints `failed 0` and `validate.sh <019> --strict` prints `RESULT: PASSED`. Evidence: Crate gate `passed 1256 failed 0 test_rc=0`, baseline 1255 plus one net test, and strict validation `RESULT: PASSED`. [VERIFIED_AT:fda0db47c39]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Every row of `acceptance-criteria.md` is Met
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance criteria**: See `acceptance-criteria.md`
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

A blocked task is marked `[B]` with the reason beside it, and after three failed fixes for the same symptom it goes to the operator with options.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md: REQ-001 to REQ-006 exist
- [x] CHK-002 [P0] Technical approach defined in plan.md: the architecture names `frame_edge` and `composer_label`
- [x] CHK-003 [P1] Dependencies identified and available: 018 is merged to main at `7745fbe4c2b`
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] The crate's fmt and clippy exit 0 [EVIDENCE: the crate gate runs fmt and clippy and exits 0]
- [x] CHK-011 [P0] No test target prints a failed test [EVIDENCE: crate gate `failed 0`]
- [x] CHK-012 [P1] No key or state field changes [EVIDENCE: the crate commit touches only drawing, layout, the click column, tests and frames]
- [x] CHK-013 [P1] No code comment names a spec path, packet number or task id [EVIDENCE: the pre-commit comment hygiene gate passed on the crate commit]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met [EVIDENCE: every row of acceptance-criteria.md is Met]
- [x] CHK-021 [P0] The named rule and the bare row each have a test [EVIDENCE: `the_ruled_composer_stands_under_one_rule_naming_the_bot`, `the_bot_name_stands_on_the_rule_in_its_quiet_weight`, `the_rule_names_the_bot_in_plain_text_under_the_nerd_font`]
- [x] CHK-022 [P1] Edge cases tested: a narrow page, a long draft and a stash [EVIDENCE: `a_narrow_page_keeps_the_name_on_the_rule_and_the_row_bare`, `a_ruled_edge_counts_the_rows_outside_the_window`, `tx_13_ctrl_s_stashes_the_draft_and_brings_it_back` reads ` stash ─ HELLO ──`]
- [x] CHK-023 [P1] Error scenarios validated: a capture whose wait text matches too early is fixed, not retried until it passes [EVIDENCE: shot 11's wait now reads `cache bump.`, a frame-recording replay showed main passed only by luck]
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Each requirement maps to a task and an AC row. [EVIDENCE: REQ-001 to REQ-006 map to T002 to T008 and AC-001 to AC-006]
- [x] CHK-FIX-002 [P0] Same-class producers: every caller of the removed chip helpers moved to `composer_label` or the bare row. [EVIDENCE: `rg` for the removed names prints nothing]
- [x] CHK-FIX-003 [P0] Consumer inventory: goldens, design frames, the packet copy, capture waits and published shots re-read. [EVIDENCE: frames re-recorded in the crate commit, `rg -n "WRITE" shots-*.tsv` prints nothing, every published shot retaken]
- [x] CHK-FIX-004 [P0] N/A: no write path changes. [EVIDENCE: N/A, the change is drawing only]
- [x] CHK-FIX-005 [P1] Matrix axes: desktop and phone grids. [EVIDENCE: both capture sets retaken and published]
- [x] CHK-FIX-006 [P1] N/A: no process-wide state read. [EVIDENCE: N/A, no process-wide state read]
- [x] CHK-FIX-007 [P1] Evidence pinned to commits. [EVIDENCE: evidence observed at `fda0db47c39`]
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets [EVIDENCE: no secret in the diff]
- [x] CHK-031 [P0] Input validation unchanged [EVIDENCE: no input path changed]
- [x] CHK-032 [P1] N/A: no auth surface [EVIDENCE: N/A, the change is drawing only]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same composer [EVIDENCE: all three describe the name on the rule and the bare `❯` row]
- [x] CHK-041 [P1] `frame_edge` documents the drop order [EVIDENCE: its doc comment says the stash drops first and the name last]
- [x] CHK-042 [P2] README and `DESIGN.md` updated [EVIDENCE: both changed in the crate commit]
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only [EVIDENCE: the main-crate build and the pairs builder live in the session scratchpad]
- [x] CHK-051 [P1] No untracked evidence PNG is committed [EVIDENCE: the docs commit stages only the git-tracked frame text, run files and published shots]
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | 12/12 |
| P1 Items | 13 | 13/13 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-20
<!-- /ANCHOR:summary -->

---
