# Repair order: leftover code and three states of the bots app

Read on 2026-12-23 between 02:00 and 02:35 by search and reading only. Build, clippy, tests, golden and gallery: not run. No code, test or recorded frame was changed.

All paths start at `.skilled/skills/system-skilled-bots/runtime/bots-tui/`. Other agents edit these files, so line numbers can be off. Search by name and read the file again before each edit.

"Dead" means that a word search over `src` and `tests` found no use in the shipped app. There is no `benches` folder. The app is a library, so an unused `pub` item gives no compiler warning. An unused import does warn, and CI runs clippy on all targets with warnings denied.

No `allow` attribute covers any item below, so none has to go.

## Order of work

1. Block G, the old take back command.
2. Blocks A and B, the two dead records.
3. Block H, small leftovers.
4. Block F, the old drawing of a question at rest.
5. Blocks C, D and E together. They share `OverlayView` and the key table.
6. States I, J and K.

Build, lint and test after each block. Record frames again only where a block says so. Look at each changed frame before you keep it.

## Answer per name

| Name | Verdict | Block |
|---|---|---|
| `question_seen_after`, `QuestionSeen`, `question_seen` | Dead, no test names them | A |
| `reading` in `layout/chat.rs` | Dead, no test. `state/card.rs` has another `Reading` that is alive | B |
| `grant_confirm_text` | Dead, no test | C |
| `layout::overlay::card_answer` | Reached only by test states | D |
| `State::card_answer` | Alive, keep it | D |
| `QUESTION_CARD_ROWS` | Dead, named only in READMEs. `QUESTION_PAGE_BELOW` is alive | H |
| `Command::Revoke` | Dead, built nowhere, also not in tests | G |

## A. The record of what a question showed

Remove:

- `src/layout/chat.rs`: `question_seen_after` and `QuestionSeen` in the `use crate::state` line. The function always returns `None` and has no caller.
- `src/state/overlay.rs`: `Part`, `QuestionFrame`, `AnswerFrame`, `QuestionSeen` and their methods `whole`, `joined`, `after`, `asked_of`, `answer_of` and `same_question`.
- `src/state/mod.rs`: `AnswerFrame`, `Part`, `QuestionFrame` and `QuestionSeen` in the re-export, the field `question_seen` and its default.
- README text: `src/layout/README.md` and `src/state/README.md`.

Keep `state::card::Part`. It is another type and it is alive.

Green build: no test names these items.

## B. `reading` in the layout

Remove `reading` and the struct `Reading` in `src/layout/chat.rs`. No caller and no test. Keep `use crate::state::card::Enter` until `enter_reads_on` goes in block D.

## C. The old confirm line of a standing permission

Remove:

- `src/layout/overlay.rs`: `grant_confirm_text`.
- `src/state/overlay.rs`: `confirming_bypass`, `grant_expiry`, `GRANT_HOURS`, `BYPASS_HOURS`, `OverlayView::bypass_hours` and the test `ui_30_grant_expiry_is_one_hour_after_now`.
- `src/state/mod.rs`: the same names in the re-export.
- Imports in `src/layout/overlay.rs` that this leaves unused.

Keep `bypass_expiry`. `Given::from_sent` uses it.

Do this with D, because `layout::overlay::card_answer` still calls `bypass_hours`.

## D. The footer of the old prompt

`layout::overlay::card_answer` is called only by `prompt_place` in `src/components/footer_keys.rs`. `prompt_place` runs only when an overlay is open and no card is. The shipped app opens both together in `open_question` (`src/update/overlay.rs`) and closes both together. Only test states have an overlay without a card.

Remove:

- `src/components/footer_keys.rs`: `prompt_place`. In `place()` both the `None` arm of `Context::Card` and the arm of `Context::Overlay` give `Place { chip: "ANSWER", hints: Vec::new() }`.
- `src/components/footer_keys.rs`, `label_rows`: the parts that read the overlay, the reply under the cursor and the armed answer. Keep the function itself. `labels`, `kept_rows` and `narrowed_place` use it.
- `src/layout/overlay.rs`: `card_answer` and `armed_escape`.
- `src/layout/chat.rs`: `enter_reads_on`, `card_shows` and then the import `state::card::Enter`.
- `src/keys/mod.rs`: `acts_off_card`.

Keep the method `State::card_answer` in `src/state/overlay.rs`. `src/update/overlay.rs` calls it.

Tests that hold an overlay without a card must open the real card first:

- `tests/golden.rs`: `prompt_state` and its four entries `keys: the prompt with ...` and `keys: the prompt typing ...`. Use the helper `open_card_on`. Search the file for other `Overlay {` builders. Record these frames again.
- `tests/panes.rs`: two builders.
- `tests/gallery/frame.rs`: two builders, among them the entry "answer panel".
- `tests/render_keys.rs`: `every_bound_label_is_drawn`.
- `src/components/composer.rs` and `src/components/status_line.rs`: one builder each in the test modules.

## E. The old answer flow in the key table

No row of any key table uses the items below. Remove them:

- `src/keys/mod.rs`, `Action`: `Deny`, `ApproveOnce`, `PickRow`, `GrantConfirm`, `GrantBack`, `BypassLonger`, `BypassShorter`, `Arm`, `SendArmed`, `Disarm` and `StopTyping`, with their arms in `label_priority` and in `src/update/mod.rs`. Keep `Pick(_)`.
- `src/keys/mod.rs`, `When`: `NoOptions`, `Options`, `NotGone`, `Bypassing`, `OnCard`, `NotOnCard`, `Armed` and `NotArmed`, with their arms in `row_holds`. Keep `NotSending`, `Confirming`, `NotConfirming`, `Typing` and `NotTyping`.
- `src/keys/mod.rs`, `Cond`: `has_options`, `gone`, `bypassing`, `on_card` and `armed`.
- `src/state/context.rs`: the lines that fill these fields and the half of `confirming` that reads `overlay_view.confirm`.
- `src/state/help.rs`: the group "Answering a question card" builds three conditions with `on_card`, `has_options` and `armed`. One `Cond::default()` replaces them. The drawn labels must stay the same.
- `src/state/overlay.rs`, `OverlayView`: `cursor`, `confirm`, `armed`, `follows_cursor`, `question_top`, `answer_top`, `lead` and `bypass_length`. Keep `OverlayView.on_card`. It is alive in `layout/chat.rs`, `state/context.rs`, `state/timeline.rs` and `update/`. Only the `Cond` field of the same name goes.
- `src/update/mod.rs`, `on_resize`: the block that sets `question_top` and `answer_top` to zero.
- `src/state/overlay.rs`: `list_rows`, `row_label` and `UNGATED_KINDS`.
- `Phase::Refused`: only tests build it. Remove it with its arms in `src/state/context.rs` and `src/layout/overlay.rs`.

Optional last step: `InboxItem.grants`, `ItemEntry.grants` and the struct `Grant` in `src/model.rs` are then only copied in `src/state/timeline.rs` and read by nobody. `StandingGrant` is alive.

Tests to change:

- `src/keys/tests.rs`: `DIGIT_ROWS`, `GATED_ROWS`, `row_holds_reads_the_conditions` and each other line that names a removed action or condition. Rewrite `row_holds_reads_the_conditions` with a living condition, such as `When::Confirming`.
- `tests/render_keys.rs`: `every_bound_label_is_drawn` sets `confirm`, `cursor` and `grants`.
- `src/update/attention_tests.rs`, `tests/golden.rs` and `tests/gallery/timeline.rs`: lines that set a removed field.

## F. The old drawing of a question at rest

The page now draws `talk::resting_rows` and `question_card::open_line`. Only tests still call the old drawing.

Remove:

- `src/components/question_card.rs`: `kind_word`, `DeadlineRole`, `expiry`, `card_line`, `deadline`, `receipt_line` and the imports they leave unused.
- `src/layout/chat.rs`: `card_rows`, `resting_replies` and `CARD_HEAD_LINES`.

Keep `open_line`, `draw_page`, `ground`, `ink`, `WORDS_MARK`, `withdrawn_cause_words` and `split_line`.

Tests:

- `src/components/question_card.rs`: the test module (8 tests) covers the removed functions. Remove it. Before that, check that `src/layout/chat/talk.rs` has a test for each rule that still holds, such as the words of an expired question.
- `tests/gallery/timeline.rs`: `card()`, `card_entry` and the four `question_card` entries. Put one entry in their place that draws `open_line` from a real card. `tests/gallery.rs` holds a table with `("question_card", 4)`. Set the new count there and in `tests/gallery/README.md`.

`ListRow` then stands only in `card_reply_at` (`src/screens/bot_page.rs`), which always returns `ListRow::Choice(usize::MAX)`. Return `Option<ItemId>`, change the caller in `src/update/mod.rs` and the test next to `card_reply_at`, then remove `ListRow`. This needs E first.

`Receipt` is alive. Its field `next` is read only by one test in `src/update/attention_tests.rs`. Remove the field, the lines in `answers.rs` that set it and that assertion.

## G. The old take back command in the menu

Remove:

- `src/state/palette.rs`: `Command::Revoke`, its arm, the field `Palette.revoke`, its part in `confirming()` and the import `StandingGrant`.
- `src/update/shell.rs`: the arm that runs `Command::Revoke`, the confirm branch for `palette.revoke`, `palette.revoke = None`, the `Revoke` arm in `on_grants_listed` and `on_revoked`.
- `src/components/palette_panel.rs`: the `Command::Revoke` arm.
- `src/layout/palette.rs`: `revoke_text`, its branch in `confirm_line`, `Command::Revoke` in the `matches!` and the unused imports. The parameter `labelled` of `confirm_line` then does nothing. Remove it and change its two callers.
- `src/state/messages.rs`: `Effect::RevokeGrant` and `Msg::Revoked`.
- `src/data.rs`: `Job::Revoke` with its arms. `src/app.rs`: the arm of `Effect::RevokeGrant`. `src/update/mod.rs`: the import and the arm of `Msg::Revoked`.
- `src/cli/write.rs`: `revoke_grant`, with its re-export in `src/cli/mod.rs`.
- README text: `src/cli/README.md` and `src/update/README.md`.

Keep `revoke_detached`, `grant_revoke_argv`, `take_permission` and the read of the permissions. The permissions page and the `NO QUESTIONS` mark use them.

Test to change: `grants_revoke_and_run_show_pass_their_ids_after_the_double_dash` in `tests/cli_client.rs`. Drop the call of `revoke_grant`, its logged line and its import, then rename the test. No other test names `grant_revoke_argv`, and `revoke_detached` still uses it. Assert its words in the same test, so the id is still proven to stand after the double dash.

Tests that stay as they are: `the_menu_leads_to_the_permissions_and_revokes_nothing` and the check in `src/state/palette.rs` that no entry says "revoke".

## H. Small leftovers

Remove, no use in the shipped app:

- `src/style/metrics.rs`: `QUESTION_CARD_ROWS`. Three READMEs name it: `src/`, `src/style/` and `src/layout/`.
- `src/layout/overlay/card.rs`: `evidence_view`. Check the import `View` after it.
- `src/layout/frame.rs`: `docked_rect`.
- `src/text/mod.rs`: `head_within`.
- `src/model.rs`: `until_label` with `ui_30_until_label_writes_the_time_within_a_day` and `ui_30_until_label_writes_the_date_past_a_day`. The test `civil_from_days_inverts_days_from_civil` ends on two `until_label` lines. Drop only those two lines.

Simplify:

- `src/layout/overlay.rs`: `split` now returns the whole area and an empty one. Remove it and use the area itself at its two callers in `src/screens/mod.rs`.
- `src/components/composer.rs`: the `card_holds_keys` branches in `chat_hint`, `chat_hint_row` and `chat_composer`. The page draws no message box while a card holds the keys, so "Close the question to write to" and "Draft saved for" are never drawn. The test `composer_gives_way_to_the_draft_notice_while_the_card_holds_the_keys` and the helper `card_open` go with them.
- Parameters that nothing reads: `_bot` in `working_line::line` and `_pause` in `schedule_line`. The `_state` of `run_rows` is needed in state I.

Check first, do not remove on this list alone:

- `confirm_view` in `src/layout/palette.rs`, `draw_confirm_line` in `src/components/palette_confirm.rs` and `PANEL_MAX_COLS` in `src/style/metrics.rs`. Only the gallery entry `palette_confirm` seems to reach them.
- `WRAPS_ON`, `QUOTE_OPEN` and `QUOTE_CLOSE` in `src/style/sheet.rs`. Only tests use them, but drawing 1.1 names these marks. Find out whether the drawing code writes the marks by hand. If so, make it use the constants.

README text that is out of date: `src/README.md`, `src/state/README.md`, `src/keys/README.md` and `src/layout/README.md`. Search them for each removed name. Also change `manual-testing-playbook/terminal-screen/real-window-captures.md`. Its line on `question_card.rs` names `card_line` and `kind_word`.

Not part of this order: older helpers that only tests use and that were there before this work, such as `tile_labels` and `sidebar_lines`.

## I. State 1: one set of words for a run (drawing 6.8)

The drawing says: "One function gives mark and words. List, page, menu, steps view and run detail call it." Today only `run_head` (`timeline_event.rs`) and `line` (`working_line.rs`) call `run_standing`.

The words it wants:

- `◐ working 12m · 38 steps`
- `✓ done in 12m · 38 steps`
- `× failed after 4m · Postcheck failed`
- `? asked you a question`
- `⊘ stopped after 3m`

A narrow row drops the count first, then the reason and never the time.

### I1. Move the function

Move `RunStanding`, `run_standing` and `run_length` from `src/layout/chat/talk.rs` to `src/state/timeline.rs`. Re-export them in `src/state/mod.rs`. The menu and the run detail build their words in `state`, and `tests/architecture.rs` does not let `state` import `layout`.

Change the imports in `talk.rs`, `timeline_event.rs` and `working_line.rs`. Move the test `a_length_reads_in_its_coarsest_units` along. Add a field `took: Option<String>` to `RunStanding` with the text of `run_length`. Fill it in `working_line.rs` too.

### I2. Complete `run_standing`

- State `failed` with reason `stopped-by-operator` reads as `stopped`.
- State `stopped` with reason `awaiting-decision` reads as asked.
- A run whose steps were read to the end with `awaiting-decision` reads as asking while its question is open. After that it reads as asked.
- A run whose steps have the outcome `FollowEnd::NoEnd` and no end reads `ended`, without a time.

Test: one table with a row per case above.

### I3. Steps view, `src/screens/live_run.rs`

- Remove the struct `Standing`, the constant `ASKED` and the body of `standing()`. Build a `RunEntry` from `state.read_run()`, or from `steps.run` with state `working`, then call `run_standing`.
- `heads()` and `run_facts()` use `took` in place of `span`. Today a run of 65 minutes reads `1h` here and `1h 5m` in the talk.
- `status()` never draws why a run failed. Add the reason after the count. When the row is narrow the count goes first, then the reason. The held place `step n of m` stays.

Test: a failed run draws `× failed after 4m · 38 steps · Postcheck failed` on a wide row and `× failed after 4m · Postcheck failed` on a narrower one.

### I4. Menu, `src/state/palette.rs`

- `page_runs` writes the raw state word and `, reason`. Write `standing.words`, then ` · ` and the count when `state.steps` holds that run to its end, then ` · ` and the reason.
- `run_label` returns the raw word. Return the `RunState` of the standing.
- `entry_line` in `src/components/palette_panel.rs` draws its mark from that state.

Tests: `the_menu_says_what_a_command_does` expects "stopped, Waiting for your answer" and must expect the new words. Record the menu frames in `tests/golden/panels.txt` again. They show `× failed, Postcheck failed` today.

Two gaps beside the words:

- Drawing 4.5 wants entries `steps 2h ago` that open the steps of an older run. Today the entry reads `run 2h ago` and opens the run detail. This needs its own command that calls `open(state, Some(run_id))` in `src/update/live.rs`.
- The page read has no step count for older runs. The runtime has to send one before the menu can show it.

### I5. Run detail

- `src/state/health.rs`, `run_rows`: build a `RunEntry` from the run detail and call `run_standing(state, ..)`. State: asked for `awaiting-decision`, stopped for `stopped-by-operator`, failed when `exit_failed` says so, else done. Length: minutes times 60,000.
- `HealthRow::Diagnosis { ok, reason }` carries the standing and the count in place of `ok`.
- `src/components/health_page.rs`: draw the mark, the words, the count and the reason in place of `✓ DONE` and `× FAILED`. The red band asks `ok: false` today. Ask for the failed state.
- `src/layout/palette.rs`: the wrap of `Diagnosis` counts 10 or 12 cells for the old chip. Count the new words.

Tests: the `Diagnosis` tests in `health.rs` and `layout/palette.rs`, the lines with `FAILED` in `tests/panes/timeline.rs` and the frames of the run detail.

### I6. List, `src/components/sidebar.rs`

- `panel_result` already draws the reason in plain words. Take it from the shared function.
- A run that you stopped stands under `FAILED` with `×`. The drawing says `⊘`. Give `panel_name_line` the stopped mark when `exit_reason` is `stopped-by-operator`.
- A done run shows the bot's answer. Keep that. The status read holds no length and no count, so the last part of drawing 6.8 cannot be drawn there.

No drawing shows which group a stopped run stands in. Leave the group until that is decided.

The words "Last run failed 4m ago" in `last_run` (`src/components/welcome.rs`) are not on the list of drawing 6.8. Leave them.

## J. State 2: the stop question while the talk loads

Yes, this is against the drawings. Section 1.3 says that `Ctrl+C` asks in the row of the run. It also says that `Enter` sends only what you could see.

`stop_line` is drawn only by the row of a run at work. While the talk loads, fails to load or has that row outside the window, there is no such row. Only the footer then says that `Enter` stops the run.

Smallest repair, in `chat_pane` (`src/screens/bot_page.rs`): after `lines.resize(head + rows, ..)` put the stop line on the last row of the talk when both hold:

- `state.timelines.stop_asks` names the shown bot.
- No drawn row carries the question. That is so when `welcome_form` stands, or when the window has neither `ChatLine::Working` nor the first row of a run with state `working`.

Call `stop_line(state, look, clock, width)`. The clock is the local time of the activity row of the bot, or empty text when there is none. With empty text `stop_line` still starts with two spaces, which is fine. No row count changes.

Test: a page that loads, with the bot at work. Press `Ctrl+C`. "Stop hello?" stands on the page at 80, 46 and 32 columns. A second case with the loaded talk shows the question once.

## K. State 3: a kept draft in READ

Yes, this is against the drawings in effect. Section 6.1 says that a letter in READ starts the message with that letter. Section 1.3 says that `Esc` keeps the draft. Today the kept draft is hidden and the letter joins it, so you send words you did not see. No drawing shows READ with a kept draft.

Smallest repair, in `src/components/composer.rs`. No key changes:

- `chat_composer`: draw the hint row at rest only when the draft is empty or when `chat_held(state)` has something to say. Else draw the draft, with prompt and text in the `hint` ink.
- `chat_bare_composer`: the same.
- The caret stays hidden at rest. `src/screens/mod.rs` already asks for `ChatMode::Typing`.

`chat_draft_drawn_rows` already keeps rows free for the whole draft in READ, so a long draft leaves blank rows today. This repair fills them.

Tests:

- New: type `abc`, press `Esc` and `abc` still stands on the page. Type `d` and the draft is `abcd`.
- `tx_26_a_composer_click_places_the_caret` in `tests/render_keys.rs` looks for `❯ Message hello` while a draft is kept. It must look for the draft. Decide there whether the first click also places the caret. Today it does not.
- `composer_frame_holds_its_role_while_typing` holds a draft at rest and should stay green.
- Golden frames with a kept draft at rest, such as `chat_typing_left`, change. Record them again.

## Open points

1. In which group of the list does a run stand that you stopped? No drawing says it.
2. The step count of older runs in the menu needs a new field from the runtime.
3. Does a run with state `stopped` that is not your own stop, such as a refusal, also read `⊘ stopped`? If so, its reason should stand behind it.
4. `exit_failed` in `src/state/health.rs` does not count an unknown class as failed. The runtime counts every class as failed. The two can disagree on one run.
5. That a stop by the operator arrives as `failed` on the page is read from the runtime code. It was not seen in a live run.
