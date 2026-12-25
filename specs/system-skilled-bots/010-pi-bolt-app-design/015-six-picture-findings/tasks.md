---
title: "Tasks: Phase 15: six-picture-findings"
description: "The ordered tasks of phase 15 with a check for each."
trigger_phrases:
  - "six picture findings tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 15: six-picture-findings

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record how many tests pass before the change (`implementation-summary.md`). Verify: `cargo test` and `npx vitest run` exit 0 and both numbers stand in the file. Evidence: app 1,958 and runtime 6,119 passed, 0 failed in both.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Let one button stand out (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/question_card.rs`). Verify: `only_the_button_that_enter_presses_stands_out` passes. Evidence: it passes.
- [x] T003 Keep the marker on the first row (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs`). Verify: `the_banner_takes_the_first_row_and_never_stands_over_two_blanks` passes. Evidence: it passes at four sizes that meet both cuts.
- [x] T004 Part the calls of an opened group (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat/groups.rs`). Verify: `an_open_call_keeps_one_own_line_under_the_sentence` passes. Evidence: it passes with one and with two open calls.
- [x] T005 Name the key on a call (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/step_row.rs`). Verify: `a_call_line_names_the_key_only_where_there_is_output` passes. Evidence: it passes at three widths.
- [x] T006 Move both lists in and write the headings in normal case (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/sidebar.rs`). Verify: `open_panel_headings_align_and_counts_share_the_title_ink` and `the_chosen_command_wears_a_mark` pass. Evidence: both pass.
- [x] T007 Mark the changed words in a larger block (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/live.rs`). Verify: `a_line_that_became_two_marks_only_its_new_words` passes. Evidence: it passes.
- [x] T008 Bring the documents in line (`.skilled/skills/system-skilled-bots/USER-GUIDE.md`). Verify: a search for the old headings finds only card titles. Evidence: it does.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 Run both suites from the final state (`.skilled/skills/system-skilled-bots/runtime`). Verify: no failed test, with the difference to T001 written down. Evidence: App: 1,961 passed against 1,958, 0 failed, 2 ignored. Runtime: 6,119 passed in both, 0 failed, 11 skipped.
- [x] T010 Look at the changed states in the running app (`pictures/`). Verify: 14 PNG files. Evidence: 14 pictures. The seven states show the six repairs at both sizes
- [x] T011 Fill every row of the criteria (`acceptance-criteria.md`). Verify: `rg -c '\| Unmet \|' acceptance-criteria.md` prints nothing. Evidence: 6 of 6 `Met`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] The `pictures` folder holds 14 PNG files. Evidence: seven states at each of two sizes.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Research**: See `../006-research-pi-chat-ux-parity/research/research.md`
- **Operator answers**: See `../decision-record.md`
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

- [x] CHK-001 [P0] Requirements documented in spec.md, section 4
- [x] CHK-002 [P0] Technical approach defined in plan.md, section 3
- [x] CHK-003 [P1] Dependencies named in plan.md, section 6
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `cargo clippy --all-targets -- -D warnings` and `cargo fmt --check` exit 0. Evidence: both exit 0 on commit `b7172256a71`.
- [x] CHK-011 [P0] No comment names a packet, a phase, a task or a finding. Evidence: a search of the added comment lines finds none.
- [x] CHK-012 [P0] `npm run -s typecheck` in the runtime exits 0. Evidence: exits 0.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every row of acceptance-criteria.md is `Met` with observed evidence. Evidence: 6 of 6 `Met`.
- [x] CHK-021 [P0] Both suites ran again from the final state and the difference to the start is written down. Evidence: the numbers stand at T009.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No secret and no personal data stands in a test, a fixture or a picture. Evidence: the values and bots are invented, and the pictures show the same scenes as phase 13.
- [x] CHK-031 [P0] The hold-back test and the card tests that refuse a yes still pass. Evidence: both suites pass, those tests among them.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] README, design document and terminal reference match what this phase changed. Evidence: Guide, design document, terminal reference, README files, changelog and the test scenarios name the new look.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temporary files stand in the session scratch folder only. Evidence: logs stood in the scratch and state folders. The capture script stays in `scratch`, since the next change of the page needs it.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 9 | 9/9 |
| P1 Items | 3 | 3/3 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-25
<!-- /ANCHOR:summary -->
