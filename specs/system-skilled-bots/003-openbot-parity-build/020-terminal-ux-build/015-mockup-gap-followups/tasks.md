---
title: "Tasks: Close the four mockup gaps the review redesign left open: the right pane row, the composer chip, the stale open-tab mark and the design note drift"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "mockup gap followups tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Close the four mockup gaps the review redesign left open: the right pane row, the composer chip, the stale open-tab mark and the design note drift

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

Every command runs from the worktree root. `C` is `.skilled/skills/system-skilled-bots/runtime/bots-tui`. `G` is `specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/014-loop-finish-the-review-redesign/scratch/verify/crate-gate.sh`, which runs fmt, clippy with warnings denied and every test target.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baseline gate on main after the 785 merge. Verify: the gate at `c24199b8847` sums to 1,238 passed, 0 failed. [VERIFIED_AT:c24199b8847]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 A titled frame of 24 rows or more draws its divider row across the right pane with `┼` at the divider column, and the pane body starts under it (`$C/src/screens/mod.rs`, `$C/src/layout/pane.rs`, `$C/src/components/pane_frame.rs`, `$C/src/components/rule.rs`, `$C/src/screens/bot_page.rs`). Verify: `sed -n '6,7p' $C/tests/golden/mockups.txt` prints the rule with `┼` then the schedule line. [VERIFIED_AT:87c28aa7fc5]
- [x] T003 The composer's first draft row opens on `WRITE  <bot>` where the width holds it (`$C/src/components/composer.rs`). Verify: `sed -n '28p' $C/tests/golden/mockups.txt` prints `WRITE  archive ❯ Summarize the canary results when ready.`, and `the_chip_names_the_bot_and_drops_on_a_narrow_page` passes. [VERIFIED_AT:87c28aa7fc5]
- [x] T004 A stale working row stands while its run id is newer than the status payload's last run, and drops after 30 seconds otherwise (`$C/src/state/attention.rs`). Verify: `a_stale_working_row_stands_until_its_run_is_recorded` and `the_working_row_comes_from_a_fresh_read` pass. [VERIFIED_AT:87c28aa7fc5]
- [x] T005 Fix the divider row's fallout: the body rows count the title row, the card-reply and click_chat titled looks, the first-run page with no rule and the sidebar rule `across` (`$C/src/state/mod.rs`, `$C/src/update/mod.rs`, `$C/src/update/chat.rs`, `$C/src/components/first_run.rs`, `$C/src/screens/bot_panel.rs`). Verify: the gate is green. [VERIFIED_AT:87c28aa7fc5]
- [x] T006 The palette and help panels clear their rows across the full pane width, so the page's title rule and transcript letters no longer bleed beside them (`$C/src/components/palette_panel.rs`, `$C/src/components/help_panel.rs`). Verify: the golden diff turns `│ T  run` into `│    run`. [VERIFIED_AT:87c28aa7fc5]
- [x] T007 Restate the tests the shorter body moved: render_keys ui_23 checks col 0 from the row under the title rule, panes vr_02 uses `body_rect.height - 2 - titled`, ui_06 runs at 100x24 and io_01 checks `1 short` and `more lines` at 80x24 (`$C/tests/render_keys.rs`, `$C/tests/panes.rs`, `$C/tests/chat/flow.rs`, `$C/tests/answer_flow/prompt_list.rs`). Verify: the gate is green. Operator answer for ui_06 and io_01: "Keep layout, restate (Recommended)". [VERIFIED_AT:87c28aa7fc5]
- [x] T008 Describe the chip, the junction and the diagnosis-first run detail sheet (`$C/design/DESIGN.md`, `.skilled/skills/system-skilled-bots/USER-GUIDE.md`, `.skilled/skills/system-skilled-bots/skilled-bot-status/references/terminal-screen.md`). Verify: `rg -n 'WRITE  <bot>' $C/design/DESIGN.md` prints line 127. [VERIFIED_AT:87c28aa7fc5]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 Run the crate gate from the final code state. Verify: `bash $G` prints `passed 1241 failed 0 test_rc=0` and exits 0. [VERIFIED_AT:87c28aa7fc5]
- [x] T010 Run the release `pty_smoke`. Verify: `cargo test --release --locked --manifest-path $C/Cargo.toml --test pty_smoke` prints 35 passed and exits 0. [VERIFIED_AT:87c28aa7fc5]
- [x] T011 Retake every published picture and rebuild the contact sheet and indexes. Shots 116 and 117 raced the refresh read on main too, so their script now waits for digest's question first and passed 3 of 3 runs. Verify: `014/scratch/verify/retake.sh` prints `checked 143 files, 0 older than the last crate commit`. [VERIFIED_AT:a740dd6161e]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: the retaken pictures are published and the retake check reports 0 older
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
- [x] CHK-002 [P0] Technical approach defined in plan.md: the architecture names each changed component
- [x] CHK-003 [P1] Dependencies identified and available: the capture harness ran the full retake
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `cargo fmt --check` and clippy with `-D warnings` exit 0 (inside `$G`)
- [x] CHK-011 [P0] No test target prints a failed test: `passed 1241 failed 0`
- [x] CHK-012 [P1] The chip drops on a narrow page rather than cut the prompt (`the_chip_names_the_bot_and_drops_on_a_narrow_page`)
- [x] CHK-013 [P1] No code comment names a spec path, packet number or task id (the pre-commit comment gate passed on `87c28aa7fc5`)
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met
- [x] CHK-021 [P0] Manual testing complete: the retaken pictures show the divider row and the chip
- [x] CHK-022 [P1] Edge cases tested: a stale row with an equal run id drops, a narrow composer drops the chip, the first-run page draws no title rule
- [x] CHK-023 [P1] Error scenarios validated: N/A, no error path changed
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Each gap maps to a requirement: the right pane row to REQ-001, the stale mark to REQ-002, the chip to REQ-004, the doc drift to REQ-005.
- [x] CHK-FIX-002 [P0] Same-class producers: every pane that draws under a titled frame was rerendered through the goldens, which is how the palette and help bleed surfaced.
- [x] CHK-FIX-003 [P0] Consumer inventory completed for the pane body rect: page, panel, click targets and covering sheets (plan affected surfaces).
- [x] CHK-FIX-004 [P0] N/A: no security, path, parser or redaction change.
- [x] CHK-FIX-005 [P1] Matrix axes: frame height (under 24, 24 and over), titled or not, covering sheet or not. Each has goldens.
- [x] CHK-FIX-006 [P1] N/A: no change reads process-wide state.
- [x] CHK-FIX-007 [P1] Evidence is pinned to `87c28aa7fc5` and `a740dd6161e`.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets: the change is layout and one grouping rule
- [x] CHK-031 [P0] Input validation: the chip prints the bot name through the same text path as the tab strip
- [x] CHK-032 [P1] N/A: the screen adds no auth surface
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same six requirements
- [x] CHK-041 [P1] `DESIGN.md` describes the chip and the junction
- [x] CHK-042 [P2] `terminal-screen.md` names the junction rule
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch only: the retake runs lived in the session scratchpad
- [x] CHK-051 [P1] `scratch/` is empty
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | 12/12 |
| P1 Items | 14 | 14/14 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-20
<!-- /ANCHOR:summary -->
