---
title: "Tasks: Phase 2: buttons-and-mouse"
description: "The ordered tasks of phase 2 with a check for each."
trigger_phrases:
  - "buttons and mouse tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 2: buttons-and-mouse

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|---|---|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the suite result of the unchanged code (`scratch/`). Verify: the log ends with one `test result` line per test file. Evidence: `scratch/baseline-tests.txt`, 1,613 passed and 0 failed.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Send press, release and move as messages (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/event.rs`). Verify: the event tests pass. Evidence: `src/event.rs` sends `Press`, `Release` and `Move` with their cell.
- [x] T003 Name the buttons and arm on press, act on release (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/mod.rs`). Verify: a slide off a button leaves the state unchanged in its test. Evidence: `a_press_let_go_elsewhere_does_nothing` passes.
- [x] T004 Add the focus, the settle and the double click guard (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/app.rs`). Verify: each guard has a test that fails when the guard is taken out. Evidence: the guard run took each guard out and its test failed each time.
- [x] T005 Draw answers, Send and Change as buttons and return their cells (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/overlay/card.rs`). Verify: the card frame tests pass at every size. Evidence: `tests/card_frames.rs` and `tests/answer_sizes.rs` pass.
- [x] T006 Wire Send, Change and Take back (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/overlay.rs`). Verify: the two click test sends exactly one answer. Evidence: `two_clicks_send_one_answer` passes.
- [x] T007 Light up footer hints and buttons (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/footer_keys.rs`). Verify: a moved pointer changes the drawn cells in its test. Evidence: the light under the pointer is tested, and `a_footer_hint_is_pressed_on_the_cells_it_draws` holds from 24 to 120 columns.
- [x] T008 Change the documents about a click (`.skilled/skills/system-skilled-bots/runtime/bots-tui/README.md`). Verify: the search for `never sends` prints no line that denies the new rule. Evidence: the search prints README lines 206 and 266 only, on choosing by key and on a paste, both still true.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 Run the whole suite, clippy and the format check (`.skilled/skills/system-skilled-bots/runtime/bots-tui`). Verify: all exit 0 and the test count is not below the baseline. Evidence: 1,627 passed, 0 failed, 2 ignored, which is 14 more than the baseline. clippy 0, fmt 0.
- [x] T010 Send real mouse bytes to the app in tmux (`pictures/`). Verify: one click leaves the question open and the second one on Send answers it. Evidence: `scratch/mouse-run.txt`, four sizes, no answer after one click and one after the second.
- [x] T011 Look at the pictures at 120, 80 and 46 columns (`pictures/`). Verify: each look of a button can be told apart. Evidence: 22 pictures from the final build, each look can be told apart.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] The pictures and the tmux session show an answer sent with two clicks
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Research**: See `../001-research-pi-bolt-terminal-design/research/research.md`
- **Operator answers**: See `../decision-record.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|---|---|---|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md, section 4
- [x] CHK-002 [P0] Technical approach defined in plan.md, section 3
- [x] CHK-003 [P1] Dependencies named in plan.md, section 6
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `cargo clippy --all-targets -- -D warnings` and `cargo fmt --check` exit 0. Evidence: both exit 0 on the final code
- [x] CHK-011 [P0] No comment names a packet, a phase, a task or a finding. Evidence: a search of the added comment lines finds none
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every row of acceptance-criteria.md is `Met` with observed evidence. Evidence: 12 of 12 `Met`
- [x] CHK-021 [P0] The whole suite ran again from the final state and its delta against the baseline is written down. Evidence: 1,627 against 1,613, no failure
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No secret and no personal data stands in a test, a fixture or a picture. Evidence: the pictures come from a stand-in with invented bots
- [x] CHK-031 [P0] No path sends an answer from one click. Evidence: `two_clicks_send_one_answer`, the double click test and `scratch/mouse-run.txt`
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] README, user guide, architecture and drawings describe the same two clicks. Evidence: the four documents and the hand test were changed together
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temporary files stand in the session scratch folder only. Evidence: `scratch/` holds the test log, the mouse log and the review
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|---|---|---|
| P0 Items | 8 | 8/8 |
| P1 Items | 3 | 3/3 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-23
<!-- /ANCHOR:summary -->
