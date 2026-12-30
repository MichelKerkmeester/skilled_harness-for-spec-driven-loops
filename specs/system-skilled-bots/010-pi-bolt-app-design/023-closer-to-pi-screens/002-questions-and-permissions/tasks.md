---
title: "Tasks: Phase 2: questions-and-permissions"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "questions and permissions tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 2: questions-and-permissions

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. When `spec.md` declares a Watch Set, a `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests`.

Every command in a Verify line runs from the repository root. Tests run once at the end of the phase in T031, not after each task.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Confirm the six proposal files and their notes stand in the design folder (`specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/scratch/proposals/notes-questions-lists.md`). Verify: `ls specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/scratch/proposals/ask-120.mk specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/scratch/proposals/ask-many-send-80.mk specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/scratch/proposals/approve-send-120.mk` prints all three paths. [VERIFIED_AT:03833c97562]
- [x] T002 Confirm today's frame lines that this phase changes stand in the 120 column references (`specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/scratch/references/app-120-ask.txt`). Verify: `rg -n '\? asked you a question' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/scratch/references/app-120-ask.txt` prints one line. [VERIFIED_AT:03833c97562]
- [x] T003 Confirm the baseline card source and test files exist (`.skilled/skills/system-skilled-bots/app/src/state/card.rs`). Verify: `ls .skilled/skills/system-skilled-bots/app/src/state/card.rs .skilled/skills/system-skilled-bots/app/tests/answer_flow/batch.rs .skilled/skills/system-skilled-bots/app/tests/question_screen_frames.rs` prints all three paths. [VERIFIED_AT:03833c97562]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 [P] Change the tab labels to Question 1 to Question 8 and Send and keep the answered marks (`.skilled/skills/system-skilled-bots/app/src/state/card.rs`). Verify: `rg -n 'Question \{|"Send"' .skilled/skills/system-skilled-bots/app/src/state/card.rs` prints the tab label lines. [VERIFIED_AT:03833c97562]
- [x] T005 [P] Close the Send tab until every required question holds an answer and leave an optional question free (`.skilled/skills/system-skilled-bots/app/src/state/card.rs`). Verify: `rg -n 'batch_complete' .skilled/skills/system-skilled-bots/app/src/state/card.rs` prints the review and Send gate lines. [VERIFIED_AT:03833c97562]
- [x] T006 [P] Make one Enter on the Send screen send the whole set and make Esc return to the last question with every pick kept (`.skilled/skills/system-skilled-bots/app/src/state/card.rs`). Verify: `rg -n 'Enter::Send\(self.batch_reply\(\)\)' .skilled/skills/system-skilled-bots/app/src/state/card.rs` prints one line. [VERIFIED_AT:03833c97562]
- [x] T007 [P] Return each review row with its question text and its chosen answer number, label and description (`.skilled/skills/system-skilled-bots/app/src/state/card.rs`). Verify: `rg -n 'pub fn review_rows|description' .skilled/skills/system-skilled-bots/app/src/state/card.rs` prints the review row lines. [VERIFIED_AT:03833c97562]
- [x] T008 Add the filled square, empty square, left arrow and end marks to the glyph sheet with ASCII stand-ins (`.skilled/skills/system-skilled-bots/app/src/style/sheet.rs`). Verify: `rg -n 'glyph\("■"|glyph\("□"|glyph\("←"|glyph\("›"|glyph\("‹"' .skilled/skills/system-skilled-bots/app/src/style/sheet.rs` prints at least four lines. [VERIFIED_AT:03833c97562]
- [x] T009 Draw option descriptions under each option at 120 columns and beside each option at 80 columns and keep the whole command, place and expiry on the permission screen (`.skilled/skills/system-skilled-bots/app/src/layout/overlay/question_screen.rs`). Verify: `rg -n 'description|where_rows|deadline' .skilled/skills/system-skilled-bots/app/src/layout/overlay/question_screen.rs` prints the description, place and deadline lines. [VERIFIED_AT:03833c97562]
- [x] T010 Draw the ask-send and approve-send lines with the chosen number, description and end marks (`.skilled/skills/system-skilled-bots/app/src/layout/overlay/question_screen.rs`). Verify: `rg -n 'SEND_KEY|UNTIL_KEY|marks' .skilled/skills/system-skilled-bots/app/src/layout/overlay/question_screen.rs` prints the send line and end mark lines. [VERIFIED_AT:03833c97562]
- [x] T011 Draw the tab row, the answered count, the full Send screen list and the footer keys for ask-many and ask-many-send (`.skilled/skills/system-skilled-bots/app/src/layout/overlay/question_screen.rs`). Verify: `rg -n 'tab_line|review_rows|on_review' .skilled/skills/system-skilled-bots/app/src/layout/overlay/question_screen.rs` prints the tab row and review lines. [VERIFIED_AT:03833c97562]
- [x] T012 Make the tab row show a window of tabs around the shown tab with a cut mark at each hidden end and click cells for 5 to 8 questions at 80 columns (`.skilled/skills/system-skilled-bots/app/src/layout/overlay/card.rs`). Verify: `rg -n 'fn tab_line|lo > 0|hi < stops.len' .skilled/skills/system-skilled-bots/app/src/layout/overlay/card.rs` prints the tab window lines. [VERIFIED_AT:03833c97562]
- [x] T013 Draw the new tab, arrow and end marks through the look so mono and ASCII keep one cell each (`.skilled/skills/system-skilled-bots/app/src/components/question_card.rs`). Verify: `rg -n 'glyph|Tone::' .skilled/skills/system-skilled-bots/app/src/components/question_card.rs` prints the look and tone lines. [VERIFIED_AT:03833c97562]
- [x] T014 Expose the ask count, kind and waiting state for the tool row without a new runtime field (`.skilled/skills/system-skilled-bots/app/src/state/timeline.rs`). Verify: `rg -n 'fn asked_words|fn run_standing' .skilled/skills/system-skilled-bots/app/src/state/timeline.rs` prints two lines. [VERIFIED_AT:03833c97562]
- [x] T015 Build the tool row `● Ask ...` and the waiting line and drop the waiting line after the answer or expiry (`.skilled/skills/system-skilled-bots/app/src/layout/chat/talk.rs`). Verify: `rg -n 'Waiting for your answer|Ask ' .skilled/skills/system-skilled-bots/app/src/layout/chat/talk.rs` prints the tool row and waiting line lines. [VERIFIED_AT:03833c97562]
- [x] T016 Place the tool row and the waiting line in the transcript where the run row stood (`.skilled/skills/system-skilled-bots/app/src/layout/chat.rs`). Verify: `rg -n 'PageItem::Run|resting_rows|TalkKind' .skilled/skills/system-skilled-bots/app/src/layout/chat.rs` prints the run and question row lines. [VERIFIED_AT:03833c97562]
- [x] T017 Draw the tool row and waiting line in the needs and quiet inks with the ASCII star (`.skilled/skills/system-skilled-bots/app/src/components/timeline_event.rs`). Verify: `rg -n 'Waiting for your answer|star|needs_you' .skilled/skills/system-skilled-bots/app/src/components/timeline_event.rs` prints the tool row and waiting line ink lines. [VERIFIED_AT:03833c97562]
- [x] T018 Update the boxed tab label and review frame expectations to Question 1 to Question 8 and Send (`.skilled/skills/system-skilled-bots/app/tests/card_frames.rs`). Verify: `rg -c 'Submit' .skilled/skills/system-skilled-bots/app/tests/card_frames.rs` prints nothing. [VERIFIED_AT:03833c97562]
- [x] T019 Add the frame test `the_six_question_and_permission_screens_draw_at_both_sizes` for the six screens at 120 by 40 and 80 by 24 (`.skilled/skills/system-skilled-bots/app/tests/question_screen_frames.rs`). Verify: `rg -n 'fn the_six_question_and_permission_screens_draw_at_both_sizes' .skilled/skills/system-skilled-bots/app/tests/question_screen_frames.rs` prints one line. [VERIFIED_AT:03833c97562]
- [x] T020 Add the frame test `the_question_tabs_name_questions_and_send_and_scroll_at_80` for 5 to 8 questions at 80 columns (`.skilled/skills/system-skilled-bots/app/tests/question_screen_frames.rs`). Verify: `rg -n 'fn the_question_tabs_name_questions_and_send_and_scroll_at_80' .skilled/skills/system-skilled-bots/app/tests/question_screen_frames.rs` prints one line. [VERIFIED_AT:03833c97562]
- [x] T021 Add the frame test `the_send_tab_waits_for_every_required_answer` for a required and an optional question (`.skilled/skills/system-skilled-bots/app/tests/question_screen_frames.rs`). Verify: `rg -n 'fn the_send_tab_waits_for_every_required_answer' .skilled/skills/system-skilled-bots/app/tests/question_screen_frames.rs` prints one line. [VERIFIED_AT:03833c97562]
- [x] T022 Add the frame test `a_permission_keeps_its_command_place_and_expiry_at_80` for a long command at 80 by 24 (`.skilled/skills/system-skilled-bots/app/tests/question_screen_frames.rs`). Verify: `rg -n 'fn a_permission_keeps_its_command_place_and_expiry_at_80' .skilled/skills/system-skilled-bots/app/tests/question_screen_frames.rs` prints one line. [VERIFIED_AT:03833c97562]
- [x] T023 Add the frame test `the_tool_row_and_waiting_line_follow_the_answer_and_expiry` for the two ask rows (`.skilled/skills/system-skilled-bots/app/tests/question_screen_frames.rs`). Verify: `rg -n 'fn the_tool_row_and_waiting_line_follow_the_answer_and_expiry' .skilled/skills/system-skilled-bots/app/tests/question_screen_frames.rs` prints one line. [VERIFIED_AT:03833c97562]
- [x] T024 Add the flow test `the_send_tab_opens_only_when_every_required_question_is_answered` (`.skilled/skills/system-skilled-bots/app/tests/answer_flow/batch.rs`). Verify: `rg -n 'fn the_send_tab_opens_only_when_every_required_question_is_answered' .skilled/skills/system-skilled-bots/app/tests/answer_flow/batch.rs` prints one line. [VERIFIED_AT:03833c97562]
- [x] T025 Add the flow test `esc_on_send_keeps_every_answer_and_one_enter_sends` (`.skilled/skills/system-skilled-bots/app/tests/answer_flow/batch.rs`). Verify: `rg -n 'fn esc_on_send_keeps_every_answer_and_one_enter_sends' .skilled/skills/system-skilled-bots/app/tests/answer_flow/batch.rs` prints one line. [VERIFIED_AT:03833c97562]
- [x] T026 Add the flow test `something_else_keeps_typed_words_for_the_send_line` (`.skilled/skills/system-skilled-bots/app/tests/answer_flow/typing.rs`). Verify: `rg -n 'fn something_else_keeps_typed_words_for_the_send_line' .skilled/skills/system-skilled-bots/app/tests/answer_flow/typing.rs` prints one line. [VERIFIED_AT:03833c97562]
- [x] T027 Add the size test `a_long_permission_keeps_command_place_and_expiry_at_eighty` (`.skilled/skills/system-skilled-bots/app/tests/answer_sizes.rs`). Verify: `rg -n 'fn a_long_permission_keeps_command_place_and_expiry_at_eighty' .skilled/skills/system-skilled-bots/app/tests/answer_sizes.rs` prints one line. [VERIFIED_AT:03833c97562]
- [x] T028 Update the batch send helper and the old two Enter review expectations to the one Enter on Send flow (`.skilled/skills/system-skilled-bots/app/tests/answer_flow/batch.rs`). Verify: `rg -n 'the first review Enter only chooses' .skilled/skills/system-skilled-bots/app/tests/answer_flow/batch.rs` prints nothing. [VERIFIED_AT:03833c97562]
- [x] T029 Update the existing batch screen and review frame tests to Question labels, Send and the full review (`.skilled/skills/system-skilled-bots/app/tests/question_screen_frames.rs`). Verify: `rg -c 'Submit' .skilled/skills/system-skilled-bots/app/tests/question_screen_frames.rs` prints nothing. [VERIFIED_AT:03833c97562]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T034 Move between the tabs with left, right and Shift+Tab and leave them alone while words are typed (`.skilled/skills/system-skilled-bots/app/src/keys/overlay.rs`). Verify: `rg -n 'fn left_right_and_shift_tab_move_between_the_questions' .skilled/skills/system-skilled-bots/app/tests/answer_flow/batch.rs` prints one line. [VERIFIED_AT:03833c97562]
- [x] T030 Confirm the protected safety tests keep their unchanged assertions for a masked, cut, expired and changed command (`.skilled/skills/system-skilled-bots/app/tests/answer_flow/lock.rs`). Verify: `rg -n 'a_masked_command_gets_no_yes|a_command_that_came_in_part_gets_no_yes|a_changed_command_takes_the_choice_away|too_late_keeps_the_words' .skilled/skills/system-skilled-bots/app/tests/answer_flow/lock.rs .skilled/skills/system-skilled-bots/app/tests/card_frames.rs .skilled/skills/system-skilled-bots/app/tests/answer_flow/refusal.rs` prints four lines. [VERIFIED_AT:03833c97562]
- [x] T031 Run the whole app suite once from the final state (`spec.md`). Verify: `cargo test --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml` exits 0 with no failed test. Evidence: 2163 passed, 0 failed in GitHub run 52803717013 at bec0660371d. [VERIFIED_AT:03833c97562]
- [x] T032 Mark every acceptance row Met with observed evidence (`acceptance-criteria.md`). Verify: `rg -c '\| Unmet \|' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/002-questions-and-permissions/acceptance-criteria.md` prints nothing. Evidence: all 18 rows are Met. [VERIFIED_AT:03833c97562]
- [x] T033 Validate this packet with strict rules (`tasks.md`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/002-questions-and-permissions --strict --quiet` prints `RESULT: PASSED`. [VERIFIED_AT:03833c97562]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] The whole app suite passes on macOS and Linux and every acceptance row is Met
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

- [x] CHK-001 [P0] Requirements documented in spec.md, section 4. Verify: `rg -n '^## 4. REQUIREMENTS' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/002-questions-and-permissions/spec.md` prints one line. Evidence: section 4 of `spec.md`.
- [x] CHK-002 [P0] Technical approach defined in plan.md, section 3. Verify: `rg -n '^## 3. ARCHITECTURE' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/002-questions-and-permissions/plan.md` prints one line. Evidence: section 3 of `plan.md`.
- [x] CHK-003 [P1] Dependencies named in plan.md, section 6. Verify: `rg -n '^## 6. DEPENDENCIES' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/002-questions-and-permissions/plan.md` prints one line. Evidence: section 6 of `plan.md`.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `cargo clippy --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --all-targets -- -D warnings` exits 0. Verify: exit status 0. Evidence: exit 0.
- [x] CHK-011 [P0] No new comment names a packet, a phase, a task or a finding. Verify: `rg -n '023-closer-to-pi-screens|002-questions-and-permissions|T0[0-9][0-9]' .skilled/skills/system-skilled-bots/app/src/state/card.rs .skilled/skills/system-skilled-bots/app/src/layout/overlay/question_screen.rs` prints nothing new. Evidence: a search of the added lines of 03833c97562 finds none.
- [x] CHK-012 [P1] Every new mark draws through the look with an ASCII stand-in. Verify: `rg -n 'glyph\("■"|glyph\("□"|glyph\("←"|glyph\("›"|glyph\("‹"' .skilled/skills/system-skilled-bots/app/src/style/sheet.rs` prints at least four lines. Evidence: the five marks stand in `src/style/sheet.rs`.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every row of acceptance-criteria.md is Met with observed evidence. Verify: `rg -c '\| Unmet \|' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/002-questions-and-permissions/acceptance-criteria.md` prints nothing. Evidence: AC-001 to AC-018.
- [x] CHK-021 [P0] The whole app suite ran once from the final state and printed no failed test. Verify: `cargo test --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml` exits 0 with no failed test. Evidence: 2163 passed, 0 failed.
- [x] CHK-022 [P0] The protected safety tests keep their unchanged assertions. Verify: `rg -n 'a_masked_command_gets_no_yes|a_command_that_came_in_part_gets_no_yes|a_changed_command_takes_the_choice_away|too_late_keeps_the_words' .skilled/skills/system-skilled-bots/app/tests/answer_flow/lock.rs .skilled/skills/system-skilled-bots/app/tests/card_frames.rs .skilled/skills/system-skilled-bots/app/tests/answer_flow/refusal.rs` prints four lines. Evidence: the four tests are the same as before the phase.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase is a new screen phase and fixes no reported finding.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] A permission shows its whole command, place and expiry before a yes and at 80 by 24. Verify: the test `a_permission_keeps_its_command_place_and_expiry_at_80` in `.skilled/skills/system-skilled-bots/app/tests/question_screen_frames.rs` passes. Evidence: the test passed.
- [x] CHK-031 [P0] No yes opens for a cut, masked, expired or changed command and nothing is chosen on open. Verify: the tests `a_masked_command_gets_no_yes`, `a_command_that_came_in_part_gets_no_yes`, `a_changed_command_takes_the_choice_away` and `too_late_keeps_the_words` pass unchanged. Evidence: the four tests passed unchanged.
- [x] CHK-032 [P1] Every answer still takes two steps and the waiting line is still with no timer. Verify: the tests in `.skilled/skills/system-skilled-bots/app/tests/answer_flow/card.rs` pass and `rg -n 'Waiting for your answer' .skilled/skills/system-skilled-bots/app/tests/question_screen_frames.rs` prints one line. Evidence: the tests of `answer_flow/card.rs` passed.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks agree on the six screens, the tab labels, Send gating and the two ask rows. Verify: `rg -n 'Question 1|Send|waiting line' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/002-questions-and-permissions/spec.md` prints lines. Evidence: the three name the same words.
- [x] CHK-041 [P1] Code comments state the durable why without packet labels. Verify: `rg -n '023-closer-to-pi-screens|002-questions-and-permissions' .skilled/skills/system-skilled-bots/app/src` prints nothing new. Evidence: a search of the added lines of 03833c97562 finds none.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temporary files live in the session scratch folder only. Verify: `ls specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/002-questions-and-permissions` prints only the packet files and scratch. Evidence: the work stood in copies outside the repository.
- [x] CHK-051 [P1] scratch/ holds no build output at completion. Verify: `ls specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/002-questions-and-permissions/scratch` prints only the phase scratch files. Evidence: the diff of 03833c97562 holds none.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 9 | 9/9 |
| P1 Items | 7 | 7/7 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-30
<!-- /ANCHOR:summary -->

---
