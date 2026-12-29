---
title: "Acceptance Criteria: Phase 2: questions-and-permissions"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "questions and permissions acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/002-questions-and-permissions"
    last_updated_at: "2026-12-29T23:09:18Z"
    last_updated_by: "claude-code"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "002-questions-and-permissions"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 2: questions-and-permissions

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 002-questions-and-permissions
**Level:** 2
**Status:** Draft
**Date:** 2026-12-29
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given an open single question, When the ask screen draws at 120 by 40 and 80 by 24, Then header, expiry, question and each option with its number, label and description stand and nothing is chosen | `the_six_question_and_permission_screens_draw_at_both_sizes` in `.skilled/skills/system-skilled-bots/app/tests/question_screen_frames.rs` passes | Unmet | - | - |
| AC-002 | REQ-002 | Given a chosen answer on a single question, When the ask-send screen draws and Enter is pressed twice, Then the send line keeps the number and description, one Enter sends once and a second Enter sends nothing | `the_send_line_sends_once_by_enter_and_once_by_click` in `.skilled/skills/system-skilled-bots/app/tests/question_screen_frames.rs` passes | Unmet | - | - |
| AC-003 | REQ-003 | Given three questions in one ask, When ask-many draws, Then the tab row names Question 1 to Question 3 and Send with answered marks, the header names three questions and the footer counts one of three answered | `the_six_question_and_permission_screens_draw_at_both_sizes` in `.skilled/skills/system-skilled-bots/app/tests/question_screen_frames.rs` passes | Unmet | - | - |
| AC-004 | REQ-004 | Given all three answers, When the Send tab opens, Then every question stands in full with its answer number, label and description and one Enter sends one answer call | `esc_on_send_keeps_every_answer_and_one_enter_sends` in `.skilled/skills/system-skilled-bots/app/tests/answer_flow/batch.rs` passes | Unmet | - | - |
| AC-005 | REQ-005 | Given a delete permission with a long command, When approve draws at 120 by 40 and 80 by 24, Then the tool row, waiting line, whole command, place and expiry stand and nothing is chosen | `a_permission_keeps_its_command_place_and_expiry_at_80` in `.skilled/skills/system-skilled-bots/app/tests/question_screen_frames.rs` and `a_long_permission_keeps_command_place_and_expiry_at_eighty` in `.skilled/skills/system-skilled-bots/app/tests/answer_sizes.rs` pass | Unmet | - | - |
| AC-006 | REQ-006 | Given the second answer chosen on a permission, When approve-send draws, Then the chosen number and full label with end marks stand and the whole command and place stay on screen until Enter | `a_permission_is_sent_with_its_end` in `.skilled/skills/system-skilled-bots/app/tests/answer_flow/card.rs` and the permission frame checks in `.skilled/skills/system-skilled-bots/app/tests/question_screen_frames.rs` pass | Unmet | - | - |
| AC-007 | REQ-007 | Given a question that just opened, When a key or click arrives before a frame or before the two second wait, Then nothing is chosen and nothing is sent, and every send needs a chosen step first | `two_steps_and_the_wait_hold_for_both_kinds_by_keys` and `two_steps_and_the_wait_hold_for_both_kinds_by_clicks` in `.skilled/skills/system-skilled-bots/app/tests/answer_flow/card.rs` pass | Unmet | - | - |
| AC-008 | REQ-008 | Given a cut, masked, expired or changed command, When a yes or typed yes arrives, Then the yes is refused and the protected tests keep their assertions, and a permission at 80 by 24 shows command, place and expiry | The tests `a_masked_command_gets_no_yes`, `a_command_that_came_in_part_gets_no_yes`, `a_changed_command_takes_the_choice_away` and `too_late_keeps_the_words` pass unchanged | Unmet | - | - |
| AC-009 | REQ-009 | Given a card with several questions, When Tab, Shift+Tab, left or right is pressed, Then the tab moves that way, and while words are typed left and right move the cursor only | `left_right_and_shift_tab_move_between_the_questions` in `.skilled/skills/system-skilled-bots/app/tests/answer_flow/batch.rs` passes | Unmet | - | - |
| AC-010 | REQ-010 | Given a batch screen with mouse on, When a tab is clicked or held, Then a click opens the tab and sends nothing and a held click does nothing, and Send opens only with every required answer | The click cases in `.skilled/skills/system-skilled-bots/app/tests/question_screen_frames.rs` and `a_click_on_submit_sends_one_batch_answer` in `.skilled/skills/system-skilled-bots/app/tests/answer_flow/batch.rs` pass | Unmet | - | - |
| AC-011 | REQ-011 | Given 5 to 8 questions at 80 columns, When the tab row draws for the last question, Then the shown tab stays in view with a cut mark at each hidden end and a click lands on the drawn name | `the_question_tabs_name_questions_and_send_and_scroll_at_80` and `a_click_on_a_drawn_tab_of_a_scrolled_eight_tab_row_opens_it` in `.skilled/skills/system-skilled-bots/app/tests/question_screen_frames.rs` pass | Unmet | - | - |
| AC-012 | REQ-012 | Given a required and an optional question, When the optional one is empty and the required one has an answer, Then Send opens and sends an empty entry for the optional one, and Send stays shut while the required one is empty | `the_send_tab_waits_for_every_required_answer` in `.skilled/skills/system-skilled-bots/app/tests/question_screen_frames.rs` and `the_send_tab_opens_only_when_every_required_question_is_answered` in `.skilled/skills/system-skilled-bots/app/tests/answer_flow/batch.rs` pass | Unmet | - | - |
| AC-013 | REQ-013 | Given a chosen answer or the Send screen, When Esc is pressed, Then a single send line drops its choice and keeps typed words, the Send screen returns to the last question with every pick kept and an open evidence fold folds first | `esc_on_send_keeps_every_answer_and_one_enter_sends` in `.skilled/skills/system-skilled-bots/app/tests/answer_flow/batch.rs` and `esc_goes_back_one_step_at_a_time` in `.skilled/skills/system-skilled-bots/app/tests/answer_flow/card.rs` pass | Unmet | - | - |
| AC-014 | REQ-014 | Given a question with options, When `Something else` is chosen or a letter is typed and Enter is pressed twice, Then words stand in quotes on the send line first, send only on the second Enter and never send when empty or over the limit | `something_else_keeps_typed_words_for_the_send_line` in `.skilled/skills/system-skilled-bots/app/tests/answer_flow/typing.rs` passes | Unmet | - | - |
| AC-015 | REQ-015 | Given a waiting question, its answer and its expiry, When the transcript draws, Then the tool row and still yellow waiting line stand while waiting and after the answer or expiry only the plain tool row and the outcome rows stand | `the_tool_row_and_waiting_line_follow_the_answer_and_expiry` in `.skilled/skills/system-skilled-bots/app/tests/question_screen_frames.rs` passes | Unmet | - | - |
| AC-016 | REQ-016 | Given every screen at 120 by 40 and 80 by 24, When it draws and the command is long, Then all proposal facts stand, descriptions sit beside options at 80, the command pages with `Enter Read on` and times and counts end one cell before the edge | `the_six_question_and_permission_screens_draw_at_both_sizes` and `a_permission_keeps_its_command_place_and_expiry_at_80` in `.skilled/skills/system-skilled-bots/app/tests/question_screen_frames.rs` pass | Unmet | - | - |
| AC-017 | REQ-017 | Given a mono or ASCII look, When the new marks draw, Then each mark is one cell with an ASCII stand-in and no meaning rests on colour alone | `cargo test --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml sheet_stand_ins_are_ascii` exits 0 and `rg -n 'glyph\("■"|glyph\("□"|glyph\("←"' .skilled/skills/system-skilled-bots/app/src/style/sheet.rs` prints lines | Unmet | - | - |
| AC-018 | REQ-018 | Given the six screens and ask rows, When they draw, Then only Orca inks and the yellow needs ink for a wait stand, no fact is invented and no new runtime field is added | `rg -n 'PayloadQuestion|required' .skilled/skills/system-skilled-bots/app/src/model.rs` prints the payload lines and the full app suite exits 0 | Unmet | - | - |

`Verified-At` stays last because `check-completion.sh` reads Status and Waiver by position. When a row turns `Met`, write the commit its evidence was observed at, plus `:<digest12>` when the rule hands one out, so EVIDENCE_STATE_FINGERPRINT can warn once a watched path moves past it.

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Unmet` | Not yet satisfied. Blocks closure. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met` or `Unmet`. Write `ADR-NNN` when the row is
`Waived` or `Superseded`, naming a decision record that exists in
`decision-record.md`. A waiver naming an ADR that is not there fails validation:
the point of a waiver is that someone recorded the reasoning, so an unbacked
waiver is treated as an unmet criterion rather than as a pass.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** No

AC-001 is unmet and the phase has not been implemented or verified.
<!-- /ANCHOR:closure -->
