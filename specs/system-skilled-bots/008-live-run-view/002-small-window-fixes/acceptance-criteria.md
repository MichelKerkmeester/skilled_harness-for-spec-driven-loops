---
title: "Acceptance Criteria: Phase 2: small-window-fixes"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "small window fixes acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/008-live-run-view/002-small-window-fixes"
    last_updated_at: "2026-12-22T14:06:33Z"
    last_updated_by: "scaffold"
    recent_action: "Wrote the evidence of each criterion"
    next_safe_action: "Run the final gate and meet AC-021"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-002-small-window-fixes"
      parent_session_id: null
    completion_pct: 90
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 2: small-window-fixes

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** `system-skilled-bots/008-live-run-view/002-small-window-fixes`
**Level:** 2
**Status:** Draft
**Date:** 2026-12-22
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given the questions are not read yet, When the operator presses Alt+N, `1` and Enter, Then no `ChatSend` is made and the question opens when the read lands. A failed read is named | `$T --test chat question`, tests `an_early_next_question_never_reaches_a_message` and `a_failed_question_read_ends_the_wait`. Seen: cargo run of 2026-12-22 lists both tests ok | Met | - | - |
| AC-002 | REQ-002 | Given a question of 260 characters with three answers, When it is answered at each size of REQ-002, picked and typed, Then one answer is sent in every case | `$T --test answer_flow long_question`. Seen: cargo run of 2026-12-22 lists `a_long_question_is_answered_at_every_size` and `a_typed_answer_to_a_long_question_is_sent` ok | Met | - | - |
| AC-003 | REQ-003 | Given a question that is not seen to its end, When a burst of Enter arrives before a draw, or the window is resized between choose and send, Then no answer is sent | `$T --test answer_flow a_burst_of_enter`. Seen: cargo run of 2026-12-22 lists `a_burst_of_enter_sends_nothing_before_a_draw` ok | Met | - | - |
| AC-004 | REQ-004 | Given a window narrower than 60 columns and one bot, When the app starts and Tab is pressed, Then the list fills the body first and the page fills it after Tab | `$T --test panes sixty` and `$T --lib a_narrow_start_opens_on_the_list`. Seen: cargo run of 2026-12-22 lists the two `sixty` panes tests and `a_narrow_start_opens_on_the_list` ok | Met | - | - |
| AC-005 | REQ-005 | Given a waiting bot, or a failed questions read, When the top line is drawn at 24, 40, 59, 60 and 80 columns, Then it shows the count, or `Questions not read` | `$T --lib a_failed_question_read_is_named` and golden entry `failed questions read`. Seen: cargo run of 2026-12-22 lists `a_failed_question_read_is_named_at_every_width` ok, golden 0 failed | Met | - | - |
| AC-006 | REQ-006 | Given an open question with a chosen answer at 40x24, When the window becomes 120x40, or a page read lands, Then the chosen answer is still on the screen | `$T --lib keeps_the_chosen_answer_in_view` prints 2 passed. Seen: cargo run of 2026-12-22 lists the resize and page read tests ok | Met | - | - |
| AC-007 | REQ-007 | Given an open question, When it is drawn at 24, 40, 54, 60 and 80 columns, Then the deadline is shown and `Ctrl+O` is not named | `$T --lib a_deadline_outlives_a_long_name` and golden entries `question:`. Seen: cargo run of 2026-12-22 lists `a_deadline_outlives_a_long_name` ok, golden 0 failed | Met | - | - |
| AC-008 | REQ-008 | Given an open question at 80x12 and 80x24, When the question scrolls, Then the box stays and every answer and the send line stay in place | `$T --lib the_answers_stay_when_the_question_scrolls` and golden entry `question: unread`. Seen: cargo run of 2026-12-22 lists `the_answers_stay_when_the_question_scrolls` ok, golden 0 failed | Met | - | - |
| AC-009 | REQ-009 | Given more hints than fit, When the bottom line is drawn from 24 columns up, Then hints get shorter, go from the last and the first stays beside an error | `$T --lib a_hint_gets_shorter`. Seen: cargo run of 2026-12-22 lists `a_hint_gets_shorter_before_it_goes` and `the_first_hint_outlives_a_wide_status` ok | Met | - | - |
| AC-010 | REQ-010 | Given a failed first questions read and a status read with open questions, When the list is drawn, Then those bots stand under `MAY NEED YOU` with `Open question, text not read` | `$T --lib an_unread_question_still_marks` and golden entry `failed questions read`. Seen: cargo run of 2026-12-22 lists `an_unread_question_still_marks_its_bot` ok, golden 0 failed | Met | - | - |
| AC-011 | REQ-011 | Given a window narrower than 60 columns, When the operator clicks, copies text or resizes across 60 columns, Then the click acts on the drawn view, the copy is whole and the view stays | `$T --test panes sixty` and `$T --lib a_narrow_copy_takes_the_whole_text`. Seen: cargo run of 2026-12-22 lists the `sixty` panes tests and `a_narrow_copy_takes_the_whole_text` ok | Met | - | - |
| AC-012 | REQ-012 | Given two bot names that differ only at the end, When the list is 25 columns wide, Then the two drawn names differ | `$T --lib two_long_names_stay_apart`. Seen: cargo run of 2026-12-22 lists `two_long_names_stay_apart` ok | Met | - | - |
| AC-013 | REQ-013 | Given a waiting bot, a working bot and a bot with a bypass, When the list is drawn, Then the second lines show the asking sentence, no output text and the bypass mark | `$T --lib a_waiting_row_shows_what_is_asked`. Seen: cargo run of 2026-12-22 lists `a_waiting_row_shows_what_is_asked` ok | Met | - | - |
| AC-014 | REQ-014 | Given a run with an answer of several lines, When its run detail opens, Then every line can be read | `$T --lib a_run_keeps_its_whole_answer`. Seen: cargo run of 2026-12-22 lists `a_run_keeps_its_whole_answer` ok | Met | - | - |
| AC-015 | REQ-015 | Given a run with long paths, When run detail is drawn at 40 and 80 columns, Then no value is cut and the marker counts the lines left | `$T --lib no_value_is_cut` and golden entry `run detail: long values`. Seen: cargo run of 2026-12-22 lists `no_value_is_cut` ok, golden 0 failed | Met | - | - |
| AC-016 | REQ-016 | Given a pane of height 0, a long help and a first run at 24 columns, When each is drawn, Then no `❯` is drawn, help counts the lines below and the commands are whole | `$T --lib a_pane_of_no_rows`, `$T --lib help_says_when_more` and `$T --lib a_first_run_command`. Seen: cargo run of 2026-12-22 lists all three tests ok | Met | - | - |
| AC-017 | REQ-017 | Given the command menu is open, When an entry is chosen, Then its plain words and its real command are shown, and typing `pau` finds `pause` first | `$T --lib the_menu_says_what` and golden entry `command menu`. Seen: cargo run of 2026-12-22 lists `the_menu_says_what_a_command_does` ok, golden 0 failed | Met | - | - |
| AC-018 | REQ-018 | Given a path wider than its line, When it is drawn and then copied, Then it breaks after `/` or `-` and the copy equals the path | `$T --lib a_long_path_breaks_at_a_slash`. Seen: cargo run of 2026-12-22 lists `a_long_path_breaks_at_a_slash` ok | Met | - | - |
| AC-019 | REQ-019 | Given the final state, When golden frames are compared, Then all match, and each changed frame at 80x24 or 120x40 is named with its requirement in `implementation-summary.md` | `$T --test golden` prints 0 failed. Seen: golden 11 passed, 0 failed, 1 ignored, and the frames are named in `implementation-summary.md` | Met | - | - |
| AC-022 | REQ-022 | Given a bot with a waiting question on the shown page, When the operator types `1` and Enter, or clicks an answer twice, with no key pressed before, Then the answer is written and no `ChatSend` is made, at 24, 57, 80 and 120 columns. Given a draft with words, Then typing goes on in the draft and a click still picks the answer. Given the draft `approve` and a waiting question, When the operator presses Enter twice, Then the answer `approve` is written once and no `ChatSend` is made | `$T --test answer_flow waiting_question`. Seen: cargo run of 2026-12-22 lists the `waiting_question` tests ok, and task T066 records the real terminal | Met | - | - |
| AC-020 | REQ-020 | Given the document list in `plan.md` section 5, When the documents are searched for the removed layout, Then no document describes it and each listed file was read | the `rg` commands of the document tasks in `tasks.md` print nothing. Seen: the searches print nothing, `git status` shows every listed document as changed and the reading is recorded by the builds, not repeated here | Met | - | - |
| AC-021 | REQ-021 | Given the final state, When the crate gate runs, Then every command exits 0 and the design copies are equal | crate gate in `plan.md` section 5. Waits for the final gate: the release build and the copy of the two design files to the packet folders, which still differ | Unmet | - | - |

`$T` is the test command named in `tasks.md`. Each named test must be listed as passed, because a filter that finds nothing also ends on `ok`.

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

Every row but AC-021 is met on the uncommitted tree. AC-021 waits for the final gate.
<!-- /ANCHOR:closure -->
