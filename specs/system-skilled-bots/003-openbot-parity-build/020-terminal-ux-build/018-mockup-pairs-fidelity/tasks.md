---
title: "Tasks: Published shots that match the approved mockups"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "mockup pairs fidelity tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Published shots that match the approved mockups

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

- [x] T001 Record the crate gate baseline. Verify: `bash $G` prints `failed 0`. Evidence: Baseline `passed 1251 failed 0`, the count 017 closed at. [VERIFIED_AT:d23ec60e4e3]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Pin the open card directly above the notice row and drop the composer rule while the card holds the keys (`$C/src/layout/chat.rs`, `$C/src/components/composer.rs`). Verify: `bash $G` passes `the_open_card_stands_directly_above_the_notice`. Evidence: The test passes in the gate run. [VERIFIED_AT:d23ec60e4e3]
- [x] T003 Fall back to the status read for the header's `Updated` age (`$C/src/components/header.rs`). Verify: `bash $G` passes `the_read_age_falls_back_to_the_status_read_without_a_page_read`. Evidence: The test passes in the gate run. [VERIFIED_AT:d23ec60e4e3]
- [x] T004 Open no tab on a panel walk and give the shown bot its tab when the page takes the keys (`$C/src/update/tabs.rs`, `$C/src/update/mod.rs`, `$C/src/components/tab_strip.rs`). Verify: `bash $G` passes `a_panel_walk_opens_no_tab_until_the_page_takes_the_keys`. Evidence: The test passes in the gate run. [VERIFIED_AT:d23ec60e4e3]
- [x] T005 Open quiet panel groups while the whole panel fits, keeping the operator's fold or open (`$C/src/screens/bot_panel.rs`, `$C/src/state/mod.rs`). Verify: `bash $G` passes `quiet_groups_open_only_while_the_whole_panel_fits`. Evidence: The test passes in the gate run. [VERIFIED_AT:d23ec60e4e3]
- [x] T006 Build the mockup capture world: the `world=` scenario key and time tokens in `capture.sh`, `build-mockup-world.py` and its `payloads/mockup-*.json`, and new key scripts for rows 130 to 133 (`$K/`). Verify: frames `13[0-3]-*.txt` carry the mockup data. Evidence: 130 reads `PgUp  43 earlier` and the drafted canary line, 131 reads `DECISION  1 of 2`, `Expires in 12m` and the hello draft notice, 132 reads `No retry in progress` and the three last-run steps, 133 matches the crate's own Mockup 4 golden. [VERIFIED_AT:d23ec60e4e3]
- [x] T007 Draw plain text in JetBrains Mono Medium with the Nerd Font kept for icons, and box lines three pixels thick (`$K/render_wide.py`, `$K/publish-sheet.py`). Verify: `rg -n "TEXT_PATH" $K/render_wide.py` and `rg -n "LINE_THICK = 3" $K/render_wide.py` each print a row. Evidence: Both lines are present, and the Medium against SemiBold comparison kept Medium because it holds the bold hierarchy. [VERIFIED_AT:d23ec60e4e3]
- [x] T008 Give shot 122 a beat between `Escape` and `Alt+J`, which arrived together and never reached the digest tab (`$K/shots-desktop.tsv`). Verify: `bash $K/capture.sh --set desktop --only 122 --no-window` shows `? digest ×`. Evidence: The retaken frame shows the `archive ×    ? digest ×` tab strip. [VERIFIED_AT:d23ec60e4e3]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 Retake both sets, publish them and republish the pairs page. Verify: `retake.sh` prints `0 older than the last crate commit`. Evidence: Phone run exit 0, desktop run clean after T008, `checked 147 files, 0 older than the last crate commit`, `index.md` at version 1.8.4.0 and head `d23ec60e4e3`, pairs page Version 2 at its artifact URL. [VERIFIED_AT:d23ec60e4e3]
- [x] T010 Run the crate gate from the final state and validate the packet. Verify: the gate prints `failed 0` and `validate.sh <018> --strict` prints `RESULT: PASSED`. Evidence: Crate gate `passed 1255 failed 0 test_rc=0`, baseline 1251 plus the four new tests; strict validation `RESULT: PASSED`. [VERIFIED_AT:d23ec60e4e3]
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

- [x] CHK-001 [P0] Requirements documented in spec.md: REQ-001 to REQ-009 exist
- [x] CHK-002 [P0] Technical approach defined in plan.md: the architecture names each changed component
- [x] CHK-003 [P1] Dependencies identified and available: the mockups and the capture kit exist
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] The crate's fmt and clippy exit 0 [EVIDENCE: the crate gate runs fmt and clippy and exits 0]
- [x] CHK-011 [P0] No test target prints a failed test [EVIDENCE: crate gate `failed 0`]
- [x] CHK-012 [P1] The crate's `tests/fixtures/payloads` stay unchanged [EVIDENCE: the crate commit touches no fixture payload]
- [x] CHK-013 [P1] No code comment names a spec path, packet number or task id [EVIDENCE: the pre-commit comment hygiene gate passed on the crate commit]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met [EVIDENCE: every row of acceptance-criteria.md is Met]
- [x] CHK-021 [P0] Each screen fix has a test that fails without it [EVIDENCE: four new tests, one per REQ-001/002, REQ-003, REQ-004 and REQ-005]
- [x] CHK-022 [P1] Edge cases tested: a crowded panel still folds, a page with no read keeps its label [EVIDENCE: `quiet_groups_open_only_while_the_whole_panel_fits` covers the crowded panel, the header test covers the missing chat read]
- [x] CHK-023 [P1] Error scenarios validated: a capture whose wait text never shows fails the run [EVIDENCE: shot 122 failed the first desktop run with `the text never showed`, then passed after T008]
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Each requirement maps to a task and an AC row. [EVIDENCE: REQ-001 to REQ-009 map to T002 to T009 and AC-001 to AC-010]
- [x] CHK-FIX-002 [P0] Same-class producers: every surface that opens a tab goes through `swap_page` or `open_shown_tab`. [EVIDENCE: the panel walk, `Enter`, `Tab` and the focus actions in `update/mod.rs` each route through them]
- [x] CHK-FIX-003 [P0] Consumer inventory: goldens, design frames and published shots re-read. [EVIDENCE: goldens and `design/*.md` re-recorded in the crate commit, every published shot retaken]
- [x] CHK-FIX-004 [P0] N/A: no write path changes. [EVIDENCE: N/A, the tab and panel changes are view state only]
- [x] CHK-FIX-005 [P1] Matrix axes: desktop and phone grids. [EVIDENCE: both capture sets retaken and published]
- [x] CHK-FIX-006 [P1] N/A: no process-wide state read. [EVIDENCE: N/A, no process-wide state read]
- [x] CHK-FIX-007 [P1] Evidence pinned to commits. [EVIDENCE: evidence observed at `d23ec60e4e3`]
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets [EVIDENCE: no secret in the diff]
- [x] CHK-031 [P0] Input validation unchanged [EVIDENCE: no input path changed]
- [x] CHK-032 [P1] Capture payloads hold fixture data only [EVIDENCE: `payloads/mockup-*.json` are built from the crate's golden builders]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same nine requirements [EVIDENCE: spec, plan and tasks name REQ-001 to REQ-009]
- [x] CHK-041 [P1] The published index names the new head, font and version [EVIDENCE: `index.md` reads head `d23ec60e4e3`, the Medium font line and version 1.8.4.0]
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in the session scratchpad only [EVIDENCE: trial captures and the pairs build stayed in the session scratchpad]
- [x] CHK-051 [P1] `scratch/` holds no temp output [EVIDENCE: `scratch/` is empty]
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 11 | 11/11 |
| P1 Items | 13 | 13/13 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-20
<!-- /ANCHOR:summary -->
