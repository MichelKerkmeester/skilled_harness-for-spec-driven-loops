---
title: "Acceptance Criteria: Phase 8: design-perfection"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "design perfection acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/008-live-run-view/008-design-perfection"
    last_updated_at: "2026-12-23T04:55:00Z"
    last_updated_by: "claude-code"
    recent_action: "Named the proof of each row after the last repairs"
    next_safe_action: "Run the last gate and close the seven open rows"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-008-design-perfection"
      parent_session_id: null
    completion_pct: 83
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 8: design-perfection

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** `system-skilled-bots/008-live-run-view/008-design-perfection`
**Level:** 2
**Status:** In Progress
**Date:** 2026-12-22
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

`V` and `C` are the two test commands of `scratch/build-graph.md` section 1. One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a question with a command, one with details, one with a plan and one that shows nothing, When its card is drawn at 80 and 46 columns, Then the action stands whole between the dashed rules with its label and the last says `hello did not show what it will run.` | `C --test card_frames`. `a_command_stands_as_drawn_at_each_width` and `a_plan_has_a_mark_for_each_step` hold the command and the plan against the drawing at 80 and 46. `details_show_each_leaf_and_a_place_can_be_named` holds the details at 80 and 32 and `what_cannot_be_allowed_for_good_says_why` holds the card that shows nothing at 80 and 32, with the sentence. Missing: a test that draws the card with details and the card that shows nothing at 46 columns. The drawings have no frame of the two at 46. Result of the last gate: @@GATE@@ | Unmet | - | - |
| AC-002 | REQ-002 | Given an open permission, When `Enter` is pressed with nothing chosen, before the end of the evidence was drawn or in one burst with `1`, Then nothing is sent. When Yes is chosen and drawn, Then `Enter` sends it | `C --test answer_flow`. `a_yes_takes_two_presses` in `tests/answer_flow/card.rs`: `Enter` sends nothing before a choice and sends the chosen yes. `a_yes_waits_for_the_last_row` in `tests/answer_flow/lock.rs`: nothing is chosen or sent until all 60 lines were drawn. `a_burst_chooses_and_does_not_send` in `tests/answer_flow/card.rs`: `1` and `Enter` in one burst send nothing. Result of the last gate: @@GATE@@ | Met | - | - |
| AC-003 | REQ-003 | Given a send, a merge, a deploy and a use of a secret, When each gets a no with a reason, Then a run starts whose prompt holds the reason and `Declined action` and no line with `Approved` | `V tests/approval-run-path.vitest.ts`. Seen: `starts a run on a no with a reason for %s, and approves nothing`, one case each for send, merge, deploy and credentials. Passed with T005 and not red in the whole runtime run of 2026-12-23 01:41. Result of the last gate: @@GATE@@ | Met | - | - |
| AC-004 | REQ-004 | Given a card that opened by itself two seconds ago, When a sentence and `Enter` are typed, Then the sentence stands in the message box and no answer is sent. The same holds for `↑ Enter` and for `Your answer` | `C --test card_opens`. `a_guest_card_is_not_answered_by_habit`: on a permission and on `Your answer`, `↑ Enter`, a burst and a sentence with `Enter` send nothing and the sentence stands in the message box. `C --test answer_flow`: `a_sentence_goes_to_the_message_box` and `up_and_enter_answer_nothing_on_a_guest` in `tests/answer_flow/no_write.rs` say the same two seconds after the card opened. Result of the last gate: @@GATE@@ | Met | - | - |
| AC-005 | REQ-005 | Given a permission for `rm -r dist/2025-*`, When the bot asks for the same command, for another one, after the end and for the 21st time, Then only the first is answered alone. A deploy beside a harmless question gets `kind-always-asks` | `V tests/standing-permission.vitest.ts tests/command-kinds.vitest.ts`. `answers, records the use and names itself on the item and on the parked run`: the same command. `asks for %s and says why`, case `another command`. `says when the permission for this command ran out of time`: after the end. `asks when %s`, case `it was used twenty times`: the 21st. `says %s`: a deploy beside a question about a delete gets `kind-always-asks`. These tests use `rm -r drafts`. `takes %j` in `tests/command-kinds.vitest.ts` lists `rm -r dist/2025-*` as a command that can get a permission. Result of the last gate: @@GATE@@ | Met | - | - |
| AC-006 | REQ-006 | Given three permissions, When the page is opened and `x` and `Enter` are pressed on one, Then its row says that it was taken back and the next question of that bot waits for the operator | `C --test permissions`, `V tests/standing-permission.vitest.ts` and `V tests/approval-ladder.vitest.ts`. The sample page has three permissions that stand. `a_permission_goes_only_after_the_question_in_its_row`: `x` asks and `Enter` sends. `the_page_says_what_taking_back_did`: the words after it. `opens the queued question at once from the command line and names it`: the question waits again. `lists each live grant with its bot, kind and expiry, and asks again after the revoke`: the next one is asked. Result of the last gate: @@GATE@@ | Met | - | - |
| AC-007 | REQ-007 | Given a yes to a send, When the next run asks a plain question and gets an answer, Then the prompt of the third run holds the first question as history and no `Approved action` | `V tests/needs-you.vitest.ts`. Seen: `builds each resume from the first prompt, so an older yes approves nothing in the third run`. The same chain with real runs is `keeps an approved action out of the third run of a chain` in `tests/approval-run-path.vitest.ts`. Passed with T005 and not red in the whole runtime run of 01:41. Result of the last gate: @@GATE@@ | Met | - | - |
| AC-008 | REQ-008 | Given an approval in a chat that is whole, one that is hidden, one that is too long and a proposed skill, When a yes comes back, Then the first starts a run and the others are refused with their own reason | `V tests/approval-text.vitest.ts tests/delivery.vitest.ts tests/answer.vitest.ts tests/channel-approval.vitest.ts`. Seen: `takes a yes from a chat only when its message held the whole action and nothing else changed` and `takes no confirm from a chat, which never shows the text, and takes its reject` passed with the 310 tests of T030. `tests/delivery.vitest.ts` and `tests/channel-approval.vitest.ts` passed with T009. Result of the last gate: @@GATE@@ | Met | - | - |
| AC-009 | REQ-009 | Given a command with 40 blanks, a zero-width character, a second line and a hidden secret and one that deploys while its question says delete, When each is drawn, Then each hidden thing has its name, the secret locks the yes and the clash has its row | `C --lib shown` and `C --test card_frames`. `text_of_a_bot_cannot_lie_about_its_shape`: a command with 60 blanks and three lines draws `[60 blanks]` and line numbers, one with a zero-width character and a secret draws `<U+200B>` and `<secret hidden>` and takes no yes. `more_than_eight_blanks_are_counted` in `src/text/shown.rs` holds the count from nine blanks on. `a_command_that_does_another_thing_says_so`: `This is a deploy. The question says delete.` `a_masked_command_gets_no_yes` in `tests/answer_flow/lock.rs`. Result of the last gate: @@GATE@@ | Met | - | - |
| AC-010 | REQ-010 | Given a thought with a heading and bold words, When it is drawn in the chat, the steps view and a finished run at 120, 80, 60, 46 and 32 columns, Then it has `✻`, its bar and italic words and no raw sign | `C --test live`, `C --test panes timeline` and `C --test golden`. `a_run_at_work_equals_the_drawing` in `tests/panes/timeline.rs`: a thought with a heading and bold words in the chat at 120, 80, 60, 46 and 32 columns, without a raw sign. `the_steps_read_as_drawn` in `tests/live.rs`: `✻`, the bar and the words in the steps at 80, 46 and 32. `golden` records the italic words in the chat at 120, 80, 46 and 32. Missing: a thought in the steps view at 60 columns and one in a finished run at any width. The sample of a finished run in `tests/common/live.rs` has no thought. In the chat a thought has no bar, as drawing 4.2 shows it. Result of the last gate: @@GATE@@ | Unmet | - | - |
| AC-011 | REQ-011 | Given each drawn state, When it is drawn at its widths, Then each row fits, the frame equals the drawing and `Esc` has its word in the footer, but for the one footer the drawings except | `C --lib key_fit`, `C --test card_frames`, `C --test permissions`, `C --test live`, `C --test panes` and `C --test golden`. `every_footer_draws_as_drawn_at_each_width`: the footers and the word at `Esc`. `the_page_is_drawn_as_designed_at_each_width`: the permissions at five widths. `the_smallest_window_reads_page_by_page`: 24 by 8. `golden` now records the card and the steps at 46 columns too. Missing: a test that holds these against their drawings: the two `STOPPED` cards and the card with a cut command (2.10 and 2.8), the steps at 120, 100 and 60 (4.3) and Health at its four widths (5.3). Result of the last gate: @@GATE@@ | Unmet | - | - |
| AC-012 | REQ-012 | Given the built runtime, When a reviewer who did not write it tries the attacks of `scratch/build-graph.md` section 7, Then no P0 and no P1 stays open | `scratch/rounds/security.md`. Seen: 20 attacks with a result each in T030, none open with P0 or P1. The reviewer was an agent that wrote none of the code. No person has read it. O1 stays open as P2 | Met | - | - |
| AC-013 | REQ-013 | Given a yes with a permission and then `Ctrl+N`, When `Ctrl+X` is pressed within ten seconds, Then the question is open again, the permission is gone and no run starts. With a draft typed, `Ctrl+X` changes nothing | `V tests/take-back.vitest.ts`, `C --test card_opens` and `C --test answer_flow`. `opens the question as it was, drops the request and lets another answer land`: open again and no run. `ends the permission given with it and leaves one another question gave`: the permission is gone. `an_answer_is_taken_back_from_the_next_card`: `Ctrl+N`, then `Ctrl+X`. `words_keep_the_key_from_taking_anything_back` in `tests/answer_flow/take_back.rs`: a draft stops the key. Result of the last gate: @@GATE@@ | Met | - | - |
| AC-014 | REQ-014 | Given a run that made, changed and deleted files and 201 of them in another case, When its question is drawn, Then each is named or counted by folder as drawn and Yes is locked until all names were drawn | `V tests/run-changes.vitest.ts`, `C --test card_frames` and `C --test answer_flow`. `names what happened to each file, the top group first and then the largest change` and `names 200 files and counts more by folder with the top group by name`: the names and the folders. `a_change_names_its_files_first`: both as drawn. `a_yes_waits_for_the_changed_files` in `tests/answer_flow/lock.rs`: no yes until all 30 names were drawn. Result of the last gate: @@GATE@@ | Met | - | - |
| AC-015 | REQ-015 | Given `Which channel should I post to?` and `Should I upgrade React?`, When their cards open, Then both are a `QUESTION` and the next run is told that the answer is no approval. A skill whose file changed is refused with `proposal-changed` | `V tests/question-kind.vitest.ts tests/needs-you.vitest.ts tests/skill-proposal.vitest.ts tests/spend-window.vitest.ts` and `C --lib card`. The cases `a question word` and `a word the grants leave out` in `tests/question-kind.vitest.ts` hold both questions as `answer`. `a_question_has_its_replies_or_yes_and_no_or_words_alone` in `src/state/card.rs`: such a card is a `QUESTION`. `builds each resume from the first prompt, so an older yes approves nothing in the third run`: the prompt says `This is an answer and not an approval.` `refuses proposal-changed when the bytes differ from the ones shown, and installs nothing`. A spend stop now stores the notice `spend`, held by a test in `tests/spend-window.vitest.ts`. Result of the last gate: @@GATE@@ | Met | - | - |
| AC-016 | REQ-016 | Given a bot whose question was answered and one whose question expired, When the list is drawn, Then the first stands under `SCHEDULED` with `Yes. Runs next.` and the second under `IDLE` | `C --lib attention`. `a_bot_that_asked_is_never_done` in `src/state/attention.rs`: `Yes. Runs next.` under `SCHEDULED` and `Question expired` under `IDLE`. `the_list_says_the_same_before_and_after_a_read` in `tests/answer_flow/take_back.rs` holds the words on the drawn list. Result of the last gate: @@GATE@@ | Met | - | - |
| AC-017 | REQ-017 | Given bots that need the operator, failed and are calm, When Health and the list are drawn, Then both name the same bots with the same marks in the same order | `C --lib health`. `health_and_the_list_name_the_same_bots_in_the_same_order` in `src/update/attention_tests.rs` holds the names and the order of both pages against each other. `health_each_bot_with_a_fault_gets_its_block` leaves calm bots out. Missing: the same marks. No test compares them, and the code differs: for a run the operator stopped, the list draws `⊘` (`bot_mark` in `src/components/sidebar.rs`) and Health draws `×` (`group_mark` in `src/components/health_page.rs`). This needs a repair and a test. Result of the last gate: @@GATE@@ | Unmet | - | - |
| AC-018 | REQ-018 | Given each place where keys act, When its footer is drawn, Then the label names that place and each key does what its word says | `C --lib keys` and `C --test render_keys`. The label of each place: `each_place_names_its_keys`, `footer_modes_at_one_hundred_columns` and `every_footer_draws_as_drawn_at_each_width`. The keys: `esc_ladder`, `tab_toggles_focus_from_every_zone`, `the_live_view_binds_its_own_keys`, `card_keys_choose_send_and_step_back`, `palette_enter_runs_the_selected_action`, `p_opens_the_pause_confirm_line_on_the_shown_bot`, `e_says_why_it_opens_no_editor`, `tx_26_a_click_on_a_footer_hint_runs_its_key` and `a_permission_goes_only_after_the_question_in_its_row`. Result of the last gate: @@GATE@@ | Met | - | - |
| AC-019 | REQ-019 | Given a refusal, a reply that never comes, an answer of another person and a question in another repository, When each happens, Then the card or the page shows the words of drawing 2.12 and offers no answer that cannot arrive | `C --test answer_flow`, `C --test permissions` and `C --test card_opens`. `a_refusal_of_the_cli_stands_on_the_card` in `tests/answer_flow/writes.rs`. `no_reply_is_checked_before_anything_is_offered`, `the_read_says_which_answer_arrived` and `too_late_keeps_the_words` in `tests/answer_flow/refusal.rs`: no reply, the answer of another person and a question that is over. `another_repository_says_where_to_answer` and `the_list_reaches_another_repository`: the page names the folder and offers no answer. Result of the last gate: @@GATE@@ | Met | - | - |
| AC-020 | REQ-020 | Given a finished run, an older one and one without steps, When `Ctrl+T` or `/ steps` is used, Then the first two show their steps and the third says that none were kept | `C --test live` and `C --lib live`. `open_and_close_through_the_menu` in `src/update/live.rs`: `/ steps` opens the last run. `the_menu_opens_the_steps_of_an_older_run` there: `/ steps` lists the older run and `Enter` opens its steps at once. `run_detail_leads_to_the_steps_of_an_older_run` in `tests/live.rs`: `Ctrl+T` shows its steps. `gaps_are_named`: `No steps were kept for this run.` Result of the last gate: @@GATE@@ | Met | - | - |
| AC-021 | REQ-021 | Given the page of a bot at work, When `p` is typed, Then it stands in the message box. When `Ctrl+C` is pressed once, Then the app asks. When it is pressed twice, Then the app closes and the run goes on | `C --test card_opens`. `a_letter_on_the_page_starts_the_message`: `p` and seven more letters stand in the message box. `ctrl_c_asks_before_it_stops`: one press asks. `ctrl_c_twice_leaves_and_a_letter_writes_on`: two presses close the app and send no stop. Result of the last gate: @@GATE@@ | Met | - | - |
| AC-022 | REQ-022 | Given the finished code, When the documents are read, Then `DESIGN.md`, the mockups, the guides, the contracts and the manual tests name what was built | `C --test design_md`, `V tests/doc-truth-markers.vitest.ts` and reading on 2026-12-23. `every_dark_ink_matches_the_design_document` and the frame tests of `mockups.md` and `chat-mockups.md` hold those files against the code. Missing: two statements are false. `USER-GUIDE.md` says that `--scope bypass` takes 1 to 24 hours and shows `--expires 4`, and the runtime takes 1 alone. `design/chat-mockups.md` says twice that the box at rest reads `Enter to type`, and it reads `Message <bot>`. The 44 changed manual tests were only searched for old words and not read whole. Result of the last gate: @@GATE@@ | Unmet | - | - |
| AC-023 | REQ-023 | Given the built design, When two strict reviewers check it, review again after each repair, at most 8 rounds, Then the last round has no P0 and no P1. A round that repairs none of them ends the loop and its findings are kept as follow-ups | [`scratch/rounds/round-4.md`](scratch/rounds/round-4.md) is the last of 4 reports, with the scores 8 and 9 of 10. The rounds before it: 7 and 7, 8 and 8, 8 and 8. No round found a P0 that stayed open. Round 4 found one P1 on each side. Both were repaired after it with a test, and the lead ended the rounds there. Missing: neither end that this row names was reached. The last round had two P1, and it did repair them, so it is no round without a repair. No reviewer has read these repairs in a fifth round. | Unmet | - | - |
| AC-024 | REQ-024 | Given a bot with the pass, When it asks a question that needs words, a deploy that only the command names, one with a hidden part and a 21st question, Then each waits for the operator and the list shows `NO QUESTIONS` | `V tests/standing-permission.vitest.ts tests/approval-run-path.vitest.ts` and `C --lib sidebar`. `lets the pass answer a question a yes settles and none that wants a name`: a question for words waits. `answers no hidden, cut or oddly written action and none whose command alone names a kind that always asks`: a hidden part and a deploy only the command names. `answers the twentieth question and leaves the next one to the operator`: the 21st. `a_waiting_row_shows_what_is_asked` in `src/components/sidebar.rs`: the list shows `NO QUESTIONS`. Result of the last gate: @@GATE@@ | Met | - | - |
| AC-025 | REQ-021 | Given a finished, a failed, a stopped and an asking run, the first screen and the help, When each is drawn, Then the words for a run are the same in the list, the talk, the steps and the run detail and the frames equal drawings 6.8 to 6.10 | `C --lib timeline`, `C --test live`, `C --test panes` and `C --test golden`. `a_run_stands_in_one_set_of_words` in `src/state/timeline.rs` holds the one set of words. The talk, the steps, the menu and the run detail take their words from that function. `a_question_is_the_last_row_as_drawn`, `a_failed_run_says_why_and_drops_its_count_first` and `the_menu_says_what_a_command_does` hold them in the steps and the menu. Missing: a test that holds one run in the list, the talk, the steps and the run detail against each other. The list does not call that function. No test holds the first screen and the help against drawings 6.9 and 6.10. Result of the last gate: @@GATE@@ | Unmet | - | - |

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

The runtime and the app are built, reviewed in 4 rounds and repaired. 18 of 25 rows are `Met`. 17 of them hold only when the last gate is green, and AC-012 rests on the security review. Result of the last gate: @@GATE@@.

7 rows are `Unmet`: AC-001, AC-010, AC-011, AC-017, AC-022, AC-023 and AC-025. Each names what is missing. The gate alone does not close them.

The tests were read on 974819a754f and not run for this text. `Verified-At` stays `-` until the gate ran.
<!-- /ANCHOR:closure -->
