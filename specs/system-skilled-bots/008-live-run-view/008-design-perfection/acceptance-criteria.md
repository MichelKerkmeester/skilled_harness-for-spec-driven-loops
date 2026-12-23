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
    last_updated_at: "2026-12-23T02:05:00Z"
    last_updated_by: "claude-code"
    recent_action: "Wrote the evidence of each row"
    next_safe_action: "Run the design rounds, then the last gate"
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
**Status:** Draft
**Date:** 2026-12-22
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

`V` and `C` are the two test commands of `scratch/build-graph.md` section 1. One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a question with a command, one with details, one with a plan and one that shows nothing, When its card is drawn at 80 and 46 columns, Then the action stands whole between the dashed rules with its label and the last says `hello did not show what it will run.` | `C --test card_frames`. Seen: `a_command_stands_as_drawn_at_each_width`, `details_show_each_leaf_and_a_place_can_be_named`, `a_plan_has_a_mark_for_each_step` and `what_cannot_be_allowed_for_good_says_why` passed with the 24 tests of T020. Missing: the last gate, because app files changed after that run | Unmet | - | - |
| AC-002 | REQ-002 | Given an open permission, When `Enter` is pressed with nothing chosen, before the end of the evidence was drawn or in one burst with `1`, Then nothing is sent. When Yes is chosen and drawn, Then `Enter` sends it | `C --test answer_flow`. Seen: `a_yes_takes_two_presses`, `a_yes_waits_for_the_last_row` and `a_burst_chooses_and_does_not_send` passed with the 59 tests of T021. Missing: the last gate, because app files changed after that run | Unmet | - | - |
| AC-003 | REQ-003 | Given a send, a merge, a deploy and a use of a secret, When each gets a no with a reason, Then a run starts whose prompt holds the reason and `Declined action` and no line with `Approved` | `V tests/approval-run-path.vitest.ts`. Seen: `starts a run on a no with a reason for %s, and approves nothing`, one case each for send, merge, deploy and credentials. Passed with T005 and not red in the whole runtime run of 2026-12-23 01:41 | Met | - | - |
| AC-004 | REQ-004 | Given a card that opened by itself two seconds ago, When a sentence and `Enter` are typed, Then the sentence stands in the message box and no answer is sent. The same holds for `↑ Enter` and for `Your answer` | `C --test card_opens`. Seen: `a_guest_card_is_not_answered_by_habit` and `words_begun_at_rest_go_on_the_line_of_no` passed with the 17 tests of T028 at 02:20, `a_sentence_goes_to_the_message_box` with T021. Missing: the last gate, because app files changed after that run | Unmet | - | - |
| AC-005 | REQ-005 | Given a permission for `rm -r dist/2025-*`, When the bot asks for the same command, for another one, after the end and for the 21st time, Then only the first is answered alone. A deploy beside a harmless question gets `kind-always-asks` | `V tests/standing-permission.vitest.ts tests/command-kinds.vitest.ts`. Seen: the same command, another one, the end and the 21st use passed with the 310 tests of T030 at 01:33. The tests use `rm -r drafts`. Missing: the last gate, because `lib/standing-permission.ts` changed at 01:46 | Unmet | - | - |
| AC-006 | REQ-006 | Given three permissions, When the page is opened and `x` and `Enter` are pressed on one, Then its row says that it was taken back and the next question of that bot waits for the operator | `C --test permissions` and `V tests/standing-permission.vitest.ts`. Seen: `a_permission_goes_only_after_the_question_in_its_row` and `the_page_says_what_taking_back_did` passed with the 17 tests of T023. Missing: the last gate, because app files changed after that run and `lib/standing-permission.ts` too | Unmet | - | - |
| AC-007 | REQ-007 | Given a yes to a send, When the next run asks a plain question and gets an answer, Then the prompt of the third run holds the first question as history and no `Approved action` | `V tests/needs-you.vitest.ts`. Seen: `builds each resume from the first prompt, so an older yes approves nothing in the third run`. The same chain with real runs is `keeps an approved action out of the third run of a chain` in `tests/approval-run-path.vitest.ts`. Passed with T005 and not red in the whole runtime run of 01:41 | Met | - | - |
| AC-008 | REQ-008 | Given an approval in a chat that is whole, one that is hidden, one that is too long and a proposed skill, When a yes comes back, Then the first starts a run and the others are refused with their own reason | `V tests/approval-text.vitest.ts tests/delivery.vitest.ts tests/answer.vitest.ts tests/channel-approval.vitest.ts`. Seen: `takes a yes from a chat only when its message held the whole action and nothing else changed` and `takes no confirm from a chat, which never shows the text, and takes its reject` passed with the 310 tests of T030. `tests/delivery.vitest.ts` and `tests/channel-approval.vitest.ts` passed with T009 | Met | - | - |
| AC-009 | REQ-009 | Given a command with 40 blanks, a zero-width character, a second line and a hidden secret and one that deploys while its question says delete, When each is drawn, Then each hidden thing has its name, the secret locks the yes and the clash has its row | `C --lib shown` and `C --test card_frames`. Seen: the 16 tests of T016, `text_of_a_bot_cannot_lie_about_its_shape` and `a_command_that_does_another_thing_says_so` with T020 and `a_masked_command_gets_no_yes` with T021. Missing: the last gate, because app files changed after that run | Unmet | - | - |
| AC-010 | REQ-010 | Given a thought with a heading and bold words, When it is drawn in the chat, the steps view and a finished run at 120, 80, 60, 46 and 32 columns, Then it has `✻`, its bar and italic words and no raw sign | `C --test live`, `C --test panes timeline` and `C --test golden`. Seen: `the_steps_read_as_drawn` with T026 at 80, 46 and 32 columns, `a_run_at_work_equals_the_drawing` with T027 at 80, 60, 46 and 32 and `golden` with T029. Missing: a frame of the thought in the chat at 120 columns held against the drawing and the last gate | Unmet | - | - |
| AC-011 | REQ-011 | Given each drawn state, When it is drawn at its widths, Then each row fits, the frame equals the drawing and `Esc` has its word in the footer, but for the one footer the drawings except | `C --lib key_fit` and `C --test golden`. Seen: `every_footer_draws_as_drawn_at_each_width` with T017, `the_smallest_window_reads_page_by_page` with T020 and `golden` with T029. Missing: `golden` records the card at 120, 80, 60, 40 and 24 columns and the steps at 32 but not at 46. The page of permissions stands in `tests/permissions.rs` alone. The changed frames were not all compared with the drawings (T029). Then the last gate | Unmet | - | - |
| AC-012 | REQ-012 | Given the built runtime, When a reviewer who did not write it tries the attacks of `scratch/build-graph.md` section 7, Then no P0 and no P1 stays open | `scratch/rounds/security.md`. Seen: 20 attacks with a result each in T030, none open with P0 or P1. The reviewer was an agent that wrote none of the code. No person has read it. O1 stays open as P2 | Met | - | - |
| AC-013 | REQ-013 | Given a yes with a permission and then `Ctrl+N`, When `Ctrl+X` is pressed within ten seconds, Then the question is open again, the permission is gone and no run starts. With a draft typed, `Ctrl+X` changes nothing | `V tests/take-back.vitest.ts` and `C --test card_opens`. Seen: `opens the question again when the resume has not started, and the next answer runs` and `ends the permission given with it and leaves one another question gave` with T006, `an_answer_is_taken_back_from_the_next_card` with T028 and `words_keep_the_key_from_taking_anything_back` with T021. Missing: the last gate, because app files changed after that run | Unmet | - | - |
| AC-014 | REQ-014 | Given a run that made, changed and deleted files and 201 of them in another case, When its question is drawn, Then each is named or counted by folder as drawn and Yes is locked until all names were drawn | `V tests/run-changes.vitest.ts` and `C --test card_frames`. Seen: `names 200 files and counts more by folder with the top group by name` with T010, `a_change_names_its_files_first` with T020 and `a_yes_waits_for_the_changed_files` with T021. Missing: the last gate, because app files changed after that run | Unmet | - | - |
| AC-015 | REQ-015 | Given `Which channel should I post to?` and `Should I upgrade React?`, When their cards open, Then both are a `QUESTION` and the next run is told that the answer is no approval. A skill whose file changed is refused with `proposal-changed` | `V tests/question-kind.vitest.ts tests/skill-proposal.vitest.ts`. Seen: both questions are `answer` in `tests/question-kind.vitest.ts` with T005 and `refuses proposal-changed when the bytes differ from the ones shown, and installs nothing` passed with T007. Missing: `lib/spend-window.ts` does not store the notice `spend`, so the spend card of drawing 2.10 never opens. Then the last gate for the cards | Unmet | - | - |
| AC-016 | REQ-016 | Given a bot whose question was answered and one whose question expired, When the list is drawn, Then the first stands under `SCHEDULED` with `Yes. Runs next.` and the second under `IDLE` | `C --lib attention`. Seen: a test in `src/state/attention.rs` holds `Yes. Runs next.` under `SCHEDULED` and `Question expired` for an expired one. Passed with T024 and T028. Missing: the last gate, because app files changed after that run | Unmet | - | - |
| AC-017 | REQ-017 | Given bots that need the operator, failed and are calm, When Health and the list are drawn, Then both name the same bots with the same marks in the same order | `C --lib health`. Seen: the 16 tests of T025. `src/state/health.rs` takes its bots from `bots_by_attention`, the order of the list. Missing: a test that holds both pages against each other bot by bot, then the last gate | Unmet | - | - |
| AC-018 | REQ-018 | Given each place where keys act, When its footer is drawn, Then the label names that place and each key does what its word says | `C --lib keys` and `C --test render_keys`. Seen: 118 tests of `render_keys` and the library with 827 passed with T028 at 02:20. Missing: the last gate, because app files changed after that run | Unmet | - | - |
| AC-019 | REQ-019 | Given a refusal, a reply that never comes, an answer of another person and a question in another repository, When each happens, Then the card or the page shows the words of drawing 2.12 and offers no answer that cannot arrive | `C --test answer_flow` and `C --test permissions`. Seen: `no_reply_is_checked_before_anything_is_offered`, `a_refusal_of_the_cli_stands_on_the_card` and `too_late_keeps_the_words` with T021, `another_repository_says_where_to_answer` with T023 and `the_list_reaches_another_repository` with T028. Missing: the last gate, because app files changed after that run | Unmet | - | - |
| AC-020 | REQ-020 | Given a finished run, an older one and one without steps, When `Ctrl+T` or `/ steps` is used, Then the first two show their steps and the third says that none were kept | `C --test live` and `C --lib palette`. Seen: `run_detail_leads_to_the_steps_of_an_older_run` and `gaps_are_named` with T026. Missing: a menu entry that opens the steps of an older run at once, as drawing 4.5 shows. Today `run detail` opens first and `Ctrl+T` there opens the steps. Then the last gate | Unmet | - | - |
| AC-021 | REQ-021 | Given the page of a bot at work, When `p` is typed, Then it stands in the message box. When `Ctrl+C` is pressed once, Then the app asks. When it is pressed twice, Then the app closes and the run goes on | `C --test chat`. Seen: `a_letter_on_the_page_starts_the_message`, `ctrl_c_asks_before_it_stops` and `ctrl_c_twice_leaves_and_a_letter_writes_on` in `tests/card_opens.rs` with T028 at 02:20, `chat` with 228 passed at 02:34. Missing: the last gate, because app files changed after that run | Unmet | - | - |
| AC-022 | REQ-022 | Given the finished code, When the documents are read, Then `DESIGN.md`, the mockups, the guides, the contracts and the manual tests name what was built | `C --test design_md`, `V tests/doc-truth-markers.vitest.ts` and T013 and T029. Seen: 4 tests of `design_md` with T019 and 9 tests of `doc-truth-markers` with T013. Missing: `design/mockups.md` and the manual tests of the terminal screen are being rewritten (T029) | Unmet | - | - |
| AC-023 | REQ-023 | Given the built design, When two strict reviewers check it, review again after each repair, at most 8 rounds, Then the last round has no P0 and no P1. A round that repairs none of them ends the loop and its findings are kept as follow-ups | the reports in `scratch/rounds/`. Missing: no `round-` report exists. The rounds have not started (T031) | Unmet | - | - |
| AC-024 | REQ-024 | Given a bot with the pass, When it asks a question that needs words, a deploy that only the command names, one with a hidden part and a 21st question, Then each waits for the operator and the list shows `NO QUESTIONS` | `V tests/standing-permission.vitest.ts` and `C --test panes panel`. Seen: the pass on a deploy that only the command names, on a masked action and on a question for words passed with T005 and T030. `NO QUESTIONS` is held by a test in `src/components/sidebar.rs` and not by `panes panel`. Missing: a test of the 21st question for the pass itself. It shares the check `permissionEnded` with the tested permission. Then the last gate, because `lib/standing-permission.ts` changed at 01:46 | Unmet | - | - |
| AC-025 | REQ-021 | Given a finished, a failed, a stopped and an asking run, the first screen and the help, When each is drawn, Then the words for a run are the same in the list, the talk, the steps and the run detail and the frames equal drawings 6.8 to 6.10 | `C --test golden` and `C --lib help`. Seen: `golden` with T029 and the 9 help tests with T025. Missing: `run_standing` was moved to the steps view, the menu and the run detail after these runs and no report on a test of that exists. Then the last gate | Unmet | - | - |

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

The runtime and the app are built. 4 of 25 rows are `Met`. Most others have a test that passed and wait for the last gate, because the code changed after that run. AC-010, AC-011, AC-015, AC-017, AC-020, AC-022, AC-023, AC-024 and AC-025 also miss what their row names.

`Verified-At` stays `-`, because everything ran on a tree that is not committed. The base is 8c73ac10747.
<!-- /ANCHOR:closure -->
