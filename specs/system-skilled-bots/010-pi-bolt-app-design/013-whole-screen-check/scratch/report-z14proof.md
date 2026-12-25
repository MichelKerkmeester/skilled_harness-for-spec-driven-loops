# Report z14proof: do today's tests prove the ACs of 009-012?

Read-only review. Every verdict below comes from reading the test's assertions, not its name. A test counts only when an assertion would fail if the feature broke. Line numbers are the `fn`/`it` line on disk at review time. No build, no cargo was run.

Verdict counts over the 34 rows: 26 PROVEN, 7 PARTLY, 1 MISSING.

In-work files (being written by other workers): `tests/question_screen_frames.rs` and `tests/chat/open.rs` exist on disk with the tests cited below, but their content may move; `tests/chat/working_line.rs` and `tests/chat/copy.rs` are absent on disk, so a missing test there is marked "in work". `tests/zz_scratch_d10copy.rs` is another worker's scratch frame printer ("Deleted after use"), not a test.

---

## 009-one-transcript

### AC-001 — PROVEN
A run with a thought, two commands, an edit and an answer ends; all five stand in order, once each.
- Tests: `tests/chat/ended.rs:281` `an_ended_run_read_back_keeps_its_work_in_order_once` (driven as the app drives it: live steps land, the follow turns, a `FetchRunSteps` effect is asserted, the kept steps are read back, the reply lands); `tests/chat/transcript.rs:549` `a_recorded_run_ends_and_its_work_stands_in_order_once`.
- Assertion that would fail: `assert_words_once_in_order` requires `frame.matches(word).count() == 1` and in-order position for THOUGHT, SENTENCE, EDIT, ANSWER folded, and for THOUGHT, SENTENCE, COMMAND_ONE, OUTPUT_ONE, COMMAND_TWO, OUTPUT_TWO, EDIT, ANSWER opened; `assert_kept_steps_in_order` requires the kept steps `[0,1,2,3]` in order with dedup equal to expected (each once); each command title must stand 0 times outside the fold. Both sizes.
- Nuance: folded, the two commands stand as one counting sentence ("Ran 2 shell commands") and their titles are asserted absent; each command's own line stands once only when opened. If AC-001 means five separate rows while folded, the tests assert the opposite by design (folding is 010's criterion).

### AC-002 — PROVEN
A recorded run with an invented secret, read back: the output holds the hidden mark and not the value. Verification cell: a new test in `runtime/tests`.
- Tests: `runtime/tests/cli-follow.vitest.ts:186` `prints a finished run the real writer recorded, with the hidden mark where a secret stood`; supported by `runtime/tests/run-steps-recorder.vitest.ts:61` `writes a line soon after it lands, with split bytes joined and late secrets hidden` and `runtime/tests/secrets.vitest.ts:904` `redacts the plain, hex, base64 and URL-encoded forms` (describe `post-run scan`, line 902).
- Assertion that would fail (cli-follow:186): the invented secret (`['invented','value','1237'].join('-')`) is written into the raw log as a thinking text, a command and the command's output; the test first asserts `readFileSync(log).toContain(secret)` (the secret is really in the input, so the cleaning is not vacuous), then reads the steps file back through the real `bots show --follow --jsonl` and asserts `run.stdout` equals the steps file byte for byte, `run.stdout.not.toContain(secret)`, the thinking text contains `[redacted: demo-token]`, both tool titles contain the mark, the ok tool's output contains the mark, and a clean text passes through unchanged. run-steps-recorder:61 asserts `steps[2].text === 'token [redacted: gateway-run-token] end'` after `addSecret('gateway-run-token','madeForThisRun1234')` and a log line holding that value. secrets:904 asserts stdout contains `[redacted: demo]` and not the value in plain/hex/base64/url forms, and `runFolderText` (secrets.vitest.ts:793, every file under the run folder, steps file included) does not contain the value.
- Contrast: the bots-tui test `tests/chat/quiet.rs:322` does NOT prove this row (see 010 AC-003): its value never enters the input.

### AC-003 — PARTLY
A run whose folder was removed; the conversation opens with its answer and one line that the work was not kept.
- Test: `tests/chat/transcript.rs:643` `a_run_without_a_steps_file_shows_its_answer_and_the_line`.
- Assertion that would fail: `frame.matches("The work of this run was not kept.").count() == 1` and `frame.matches("The answer.").count() == 1`, both sizes; no step rows stand (every Kept line has step == NO_STEP) and the line stands at row 2.
- Exact part no assertion checks: the Given. The test injects `Msg::KeptEnded { end: FollowEnd::NothingKept }` directly; no test removes a run's folder and watches the conversation open. The runtime side proves the no-steps-file outcome (`runtime/tests/cli-follow.vitest.ts:246` `says steps-not-kept for a finished run without a steps file and ends by itself` → exit 4, `bots: steps-not-kept: No steps were kept for this run.`; `runtime/tests/run-follow.vitest.ts:185` same for a live run), but the wiring from a removed folder to the TUI's NothingKept state is not asserted in one test.

### AC-004 — PROVEN
A thought longer than the window; its first and last sentence can both be read by scrolling.
- Test: `tests/chat/transcript.rs:702` `a_thought_longer_than_the_page_is_whole_and_scrolls`.
- Assertion that would fail: an 80-line thought draws `thought_rows >= 80` (whole) on a page taller than the window; at rest the frame contains `thought line 79` (the end shows); scrolled to max it contains `thought line 0` and not `thought line 79` (the start shows by scrolling). Both sizes. Note: "sentence" is modeled as a line (`thought line N`).

### AC-005 — PROVEN
Output over the stored limit and rows above the window each use their one wording. Verification cell: rg finds one place per wording and the frame tests pass.
- Test: `tests/chat/ended.rs:420` `an_ended_run_draws_cut_output_and_rows_above_in_one_wording_each`.
- Assertion that would fail: folded, `make report` stands once and `line one` zero times; opened, `make report`, `line one`, `line two` and `40 lines cut here` each stand exactly once; scrolled up, ` lines above` stands exactly once. Both sizes.
- rg check (run for this report): `lines cut here` has one producer in src (`src/text/words.rs:66`); `lines above` has one producer (`src/text/words.rs:35-36`, `lines_above`, with unit tests at words.rs:95-97). Every other hit is a test expectation. Both halves of the verification cell hold.

### AC-006 — PROVEN
A reader who scrolled up; ten steps arrive; the top row is the same.
- Tests: `tests/chat/transcript.rs:200` `a_scrolled_reader_keeps_the_same_top_row_when_ten_steps_arrive`; `tests/chat/transcript.rs:774` `kept_steps_landing_while_the_reader_is_up_leave_the_top_row` (kept steps landing, window below the run and ending inside it).
- Assertion that would fail: after each of ten landing steps, `assert_held` compares `rows_above_run` to the held rows with `assert_eq!` on the whole vec and on `rows.first()` (the top row); guarded by `held.len() > 4` so the window really shows rows above the run. Both sizes.

### AC-007 — PROVEN
A conversation with 200 runs; steps are read for the runs near the screen only. Verification cell: a test that counts the read calls.
- Tests: `tests/chat/ended.rs:501` `opening_a_page_of_200_ended_runs_asks_only_for_those_near_the_window` (200 runs); `tests/chat/transcript.rs:854` `opening_a_page_with_many_runs_asks_only_for_those_near_the_window` (60 runs).
- Assertion that would fail (ended.rs:501): every `Effect::FetchRunSteps` run_id is collected across drained passes; asked is non-empty, `asked.len() <= RUNS_KEPT`, `asked.len() <= 2 * window`, and every asked run satisfies `n + 2 * window >= 200` (no run far above the window was asked). Both sizes. Code check: `src/update/kept.rs` `wanted_kept` collects only runs whose lines stand near the window, sorts by distance and truncates to `RUNS_KEPT` (`src/state/kept.rs:25`, = 40) — the test's band assertion matches that code.

---

## 010-quiet-tools

### AC-001 — PROVEN
A group of four calls with one failure, drawn folded: the dot is red and the sentence holds `1 failed`. Verification cell: a new test in `step_row.rs`.
- Tests: `src/components/step_row.rs:1291` `a_folded_group_of_four_with_one_failure_draws_a_red_dot_and_1_failed`; `tests/chat/quiet.rs:169` `four_calls_with_one_failure_are_one_line_with_a_red_dot` (page level).
- Assertion that would fail: step_row:1291 requires the group line to contain `Read 2 files, ran 2 shell commands` and `1 failed`, `spans[0].style.fg == failed ink` and `!= done ink`, and the failure to win the dot while another call runs. quiet.rs:169 requires exactly one row containing `Read 2 files`, holding `ran 2 shell commands` and `1 failed`, no call title on any row, and the dot cell's buffer fg equal to `state_color(Failed)` — both sizes, working and finished page. Code check: `src/layout/chat/groups.rs:156` `group_state` (a failure wins), `groups.rs:184` `group_sentence_parts` (the ` · 1 failed` count), `src/components/step_row.rs:552` `group_line` + `quiet_dot`.

### AC-002 — PARTLY
An edit of 20 lines at both sizes; its changed lines stand there. Verification cell: approved frames at both sizes.
- Tests: `tests/chat/quiet.rs:217` `an_edit_keeps_its_changed_lines`; `src/components/step_row.rs:894` `step_lines_ink_a_diff`; `src/components/step_row.rs:1505` `the_gutter_of_an_edit_ends_at_one_column`.
- Assertion that would fail (quiet.rs:217): both sizes, working and finished page, rows starting with `-` ending `a` and with `+` ending `b`, `c`, `d` stand, and the file name stands.
- Exact part no assertion checks: the 20-line scale. quiet.rs:217's patch has 4 changed lines; step_row.rs:894 uses a 2-line patch; the gutter test uses 8 changed rows at one width. No test draws an edit of 20 lines. The verification cell names approved frames, not a test.

### AC-003 — PARTLY
Output with an invented secret, folded and opened: no row holds the value. Verification cell: a new test in `tests/chat`.
- Test: `tests/chat/quiet.rs:322` `a_held_back_value_stands_in_no_row`.
- Assertion that would fail: every row of the folded frame and of the opened frame is scanned for `VALUE` (`invented-value-123`) and must not contain it; the opened frame must draw `[redacted: INVENTED_TOKEN]`; the folded frame must not draw `token=`. Both sizes; the toggle is asserted per run.
- Exact part no assertion checks: the invented secret is not really in the input. The record's output is the already-redacted string `token=[redacted: INVENTED_TOKEN]\nmode=quiet`; `VALUE` appears nowhere in it. So "no row holds the value" is vacuous — the test would still pass if redaction broke, because the component never receives the value. What is proven: folded rows hold no output, and the opened output draws the mark. The raw-secret half is proven only on the runtime side (009 AC-002), not in bots-tui.

### AC-004 — PARTLY
Two reads and one command in a row; one sentence names all three. Verification cell: an approved frame.
- Tests: `tests/chat/quiet.rs:169` and `src/components/step_row.rs:1291` prove folding into one sentence for a group of four (2 reads + 2 commands): one line holds `Read 2 files, ran 2 shell commands` and no call title stands on a row of its own.
- Exact part no assertion checks: the three-call case. Every folding assertion in the tree uses the four-call fixture; a grep for `ran 1 shell command` finds nothing. No test draws two reads and one command and asserts one sentence names all three.

### AC-005 — PROVEN
A command that runs with no output yet: the line holds its clock, and after the end its line count. Verification cell: a new test in `step_row.rs`.
- Tests: `src/components/step_row.rs:1103` `step_lines_count_the_clock_of_a_running_box`; `src/components/step_row.rs:1374` `a_running_command_line_holds_its_clock_and_its_line_count`; `tests/chat/quiet.rs:244` `a_running_command_shows_its_lines_and_its_clock` (page level).
- Assertion that would fail: step_row:1103 — a running command that printed nothing draws exactly one non-empty row ending `running 4s` (clock held, no output rows); one that printed `one\ntwo` draws the output plus `Elapsed 4s` under it, moving to `Elapsed 1m 05s` at 65 s. step_row:1374 — running: `npm test`, `14 lines`, `4s`; ended: `14 lines` kept, `4s` gone. quiet.rs:244 — both sizes, one row with `make test` holding `3 lines` and `4s`, output words absent while running.

### AC-006 — PROVEN (file in work)
A finished command; Ctrl+O and then a click; the output opens and folds. Verification cell: a new test in `tests/chat`.
- Tests: `tests/chat/open.rs:188` `ctrl_o_opens_and_folds_a_commands_output`; `tests/chat/open.rs:227` `a_click_opens_and_folds_that_command_only`.
- Assertion that would fail: open.rs:188 — both sizes, working and finished page: folded frame holds `make test` and no `alpha`; Ctrl+O makes `alpha` and `beta` stand with no send effect; Ctrl+O again makes `alpha` gone. open.rs:227 — a click on the `make build` row opens `alpha` and not `beta`; a second click folds it.
- Caveats: `tests/chat/open.rs` is one of the four in-work files; the tests exist on disk now but may move. The two ways are proven in separate tests, not in one mixed Ctrl+O-then-click sequence.

### AC-007 — PROVEN
A page with reads, a command and an edit; only rows of the edit have a ground colour. Verification cell: a test that reads the cell colours.
- Tests: `tests/chat/quiet.rs:269` `only_changed_lines_have_a_ground` (page level, reads cell colours); `src/components/step_row.rs:1406` `only_diff_rows_carry_a_ground` (component level).
- Assertion that would fail (quiet.rs:269): both sizes, RGB; a page with an edit + a command is drawn beside a page with only the command; any row grounded in the first but not the second must start with `-` or `+`; `diff_rows >= 4`; the edit's head row (`src/form.rs`) and the command row (`make build`) stand on no ground. step_row:1406 — at C256 and RGB every non-diff row carries no ground (`bgs.iter().all(|bg| bg.is_none())`), added rows carry only add grounds, removed rows only del grounds, and a changed word on a removed row draws in the plain ink, not the error ink.

### AC-008 — PROVEN (note)
A running step under a reply, both marks in their bright half; their colours differ. Verification cell: a test that reads the cell colours.
- Test: `src/components/step_row.rs:1547` `a_running_dot_and_a_reply_mark_differ`.
- Assertion that would fail: at C16, C256 and RGB, `assert_ne!(mark_working fg, turn_text fg)`; the running call's own line and folded group draw their dot in working ink; the reply head's mark draws in reply ink and `!= working`.
- Note: the "bright half" precondition is not constructed as such — `Look::new` takes (sheet, tier, mono, ascii) and there is no bright/dim variant in the style code; the test reads the standard sheet's two role inks at three tiers and asserts they differ.

### AC-009 — MISSING (in work)
A selection over a tool call and a diff, copied: the text holds no mark, branch or border. Verification cell: a new test in `selection.rs`.
- No test selects over a tool call and a diff and copies. Existing copy tests cover other rows: `tests/chat/transcript.rs:921` `a_copy_over_kept_rows_takes_their_words_without_the_marks` (drag over the kept thought row `hmm thought` → `Effect::Copy` text trims to `hmm thought`, no mark or indent), `tests/chat.rs:2918` `tx_26_a_release_and_ctrl_shift_c_copy_the_selection` (reply text `Three merges`), `tests/chat.rs:3233` `tx_26_a_drag_over_wrapped_turns_copies_the_message_text`.
- Exact part no assertion checks: the whole criterion as written — a copy whose selection spans a tool call row and a diff row, asserting no mark, branch or border in the copied text. The named `tests/selection.rs` does not exist; `tests/chat/copy.rs` is in work and absent on disk, so this row is "in work" rather than dead.

---

## 011-working-line-input-and-slash

### AC-001 — PARTLY (page-level part in work)
A run that executes an invented test command; the row above the input holds that command. Verification cell: an approved frame at both sizes.
- Tests: `src/components/working_line.rs:267` `names_the_step_the_runtime_reports`; `src/components/working_line.rs:335` `a_long_command_keeps_its_time_and_its_key_whole`; `src/components/working_line.rs:394` `the_working_line_reads_as_a_run_at_work`; page level: `tests/chat/motion.rs:307` (a working line draws, `working 45s`).
- Assertion that would fail (working_line.rs:267): a run whose activity row reports the command step `npm test` draws `Run npm test` on the working line, whole when it fits; a long command is cut with the ellipsis at 80 columns while the clock and `Ctrl+T` stay whole; :335 repeats at 80 and 60 columns.
- Exact part no assertion checks: the page-level placement. No test draws the whole page and asserts the row above the input holds an invented test command at both sizes; motion.rs's fixture reports no step, so its working line says `working 45s`, not a command. `tests/chat/working_line.rs` is in work and absent on disk. The verification cell names approved frames, not a test.

### AC-002 — PROVEN
A run at work; the operator sends a line and takes it back; it is called queued, and then it is in the input again. Verification cell: a new test in `tests/chat`.
- Tests: `tests/chat/queued.rs:40` `alt_up_takes_the_queued_line_back_into_the_draft`; `tests/chat.rs:4271` `tx_06_a_click_on_the_queued_line_takes_it_back_and_the_notice_keeps_its_click`; "called queued": `tests/chat/motion.rs:321` (inside `only_the_star_the_dot_and_the_clock_move`) and `tests/chat.rs:4237` `tx_06_the_quit_hint_names_a_queued_line_it_drops`.
- Assertion that would fail: queued.rs:40 — Enter during a send queues `next one`; Alt+Up gives empty effects (sends nothing), clears the queue, sets draft == `next one draft` (the line stands in front of the draft) with the caret after it, keeps the send out, and no drawn row holds `queued` + `next one` any more; the same at rest. chat.rs:4271 — a click on the drawn queued line sends nothing, clears the queue and puts `waiting` back in the draft. "Called queued": motion.rs:321 asserts the drawn frame contains `queued` while the queued line stands (both sizes; the row label is drawn by `src/screens/bot_page.rs:1438` as `  queued {separator} {text}`), and chat.rs:4237 asserts the drawn hint `Second Ctrl+D quits · the queued line is not sent`.
- Note: the positive `queued` assertion is a frame-wide contains, not tied to the row's cells; the row-level tie comes from the negative assertions (queued.rs:64, chat.rs:4263).

### AC-003 — PROVEN
A text of 20 lines typed at 40 and at 24 rows; the input takes 12 and 7 rows. Verification cell: a new test in `composer.rs`.
- Test: `src/components/composer.rs:813` `a_twenty_line_draft_takes_twelve_rows_at_forty_and_seven_at_twenty_four`.
- Assertion that would fail: a 20-line draft gives `chat_draft_drawn_rows == 12` at 40 terminal rows and `== 7` at 24, with `chat_window_rows >= 3` at both.
- Note: the draft is placed in the state (`page_state(rows, Typing, draft)`), not typed key by key.

### AC-004 — PARTLY
An empty input; `/` is typed; at most five commands stand under it and the footer row is the same. Verification cell: an approved frame at both sizes.
- Tests: `tests/chat/slash.rs:109` `at_most_five_commands_stand_under_the_input`; `tests/chat/slash.rs:79` `the_footer_stays_when_the_list_opens`; the `/` trigger: `tests/render_keys.rs:3374` `tx_26_question_mark_and_slash_first_open_help_and_the_menu_before_the_read` and `tests/chat/open.rs:369` `the_transcript_opens_by_its_slash_command`.
- Assertion that would fail: slash.rs:109 — both sizes, the rows between the input's lower rule and the footer number <= 5, draw the first five commands (run, stop, pause, resume, enable) in order, and `disable` (the sixth) stands nowhere; slash.rs:79 — the footer's two rows are byte-equal before and after the list opens. render_keys.rs:3374 — pressing `/` on a fresh state gives `palette.is_some()` and an empty draft; open.rs:369 — `/` + `transcript` + Enter opens the viewer.
- Exact part no assertion checks: the combination. Both frame-reading tests open the list with Ctrl+P; no test types `/` on an empty input and then reads the frame for the five-command limit and the unchanged footer.

### AC-005 — PROVEN
A steps file where a tool ended and text grows; the current step names the text and not the tool. Verification cell: a new test in `runtime/tests`, with its first result written down.
- Test: `runtime/tests/run-control.vitest.ts:320` `it('names the growing text when a tool ended beside it')` (describe `the current step of a live run`, line 267); supported by `:296` `is the newest running tool, else the newest tool, thought or speech`.
- Assertion that would fail: a steps file with a running tool, that tool's end record and a growing say gives `readRunStep(...)` toEqual `{kind:'say', title:'The build passed.', since: at(4), running: true}` — the text is named, not the tool.
- Note: "with its first result written down" is a packet-doc artifact, not a test assertion; the 011 packet docs were not checked for it.

### AC-006 — PARTLY
Every hint on the page; the key test reads it; each key is one the plain key table holds. Verification cell: a new test in `tests/render_keys.rs`.
- Tests: `tests/render_keys.rs:374` `every_hint_names_a_plain_key`; `tests/render_keys.rs:230` `every_bound_label_is_drawn`.
- Assertion that would fail: render_keys.rs:374 — ShiftEnter and CopySelection are asserted not plain, a list of keys asserted plain; every key-table row binding a non-plain key must not name it in its label, with a panic for any newly non-plain key (the set is closed); drawn footers, frames and help across eleven states must not contain `Shift+Enter` or `Ctrl+Shift+C`. render_keys.rs:230 — every key-table row's label is drawn in its context or listed in help.
- Exact part no assertion checks: drawn hints are not parsed key by key against the plain table. Only the two recorded non-plain names are searched for in the drawn text; a hint naming any other string outside the plain table (a typo, an unbound key) would pass unchecked.

### AC-007 — PROVEN
Two frames one second apart; only the star, the dot and the clock differ. Verification cell: a new test in `tests/chat`.
- Tests: `tests/chat/motion.rs:307` `only_the_star_the_dot_and_the_clock_move`; `tests/chat/motion.rs:350` `nothing_moves_out_of_place_between_two_ticks`.
- Assertion that would fail: motion.rs:307 — two draws of the same state one second apart (`now += 1000`); every differing cell is classified and `out_of_place` must be empty; and the comparison must have seen the allowed motion (a Star diff and a Clock diff exist), so the pair is not merely identical; both sizes; the fixture asserts `working 45s` and `queued` draw. motion.rs:350 — 100 ms apart: no clock digit moves, the star steps one frame.

---

## 012-questions-and-approvals

### AC-001 — PROVEN
A question and a permission; an option is chosen; nothing is sent before a second step, and the wait applies. Verification cell: the answer flow tests with both kinds.
- Tests: `tests/answer_flow/card.rs:180` `two_steps_and_the_wait_hold_for_both_kinds_by_keys`; `tests/answer_flow/card.rs:206` `two_steps_and_the_wait_hold_for_both_kinds_by_clicks`; `tests/answer_flow/typing.rs:25` `a_typed_yes_chooses_and_does_not_send`.
- Assertion that would fail: card.rs:180 — for a permission and a question with replies: Enter on the open card sends nothing AND `chosen()` stays None; a blind `1` chooses; a blind Enter in the same burst (before a frame showed the choice) sends nothing while the choice stays; after `show()`, Enter sends the expected call. card.rs:206 — the same by clicks (a click on an answer never sends; a Send click before a frame sends nothing). typing.rs:25 — a typed yes: the first Enter only chooses (effects empty), the second sends.

### AC-002 — PROVEN (note)
A new permission; Enter pressed twice with a second between; nothing is allowed. Verification cell: a new test in `card.rs`.
- Tests: `src/state/card.rs:3419` `a_permission_opens_unchosen_and_two_enters_allow_nothing`; `tests/render_keys.rs:4245` `a_fresh_card_ignores_two_enters`.
- Assertion that would fail: card.rs:3419 — a permission opens with `chosen() == None`; two Enters with a drawn frame (`read(&mut card)`) between them: each `press_enter()` is not `Enter::Send` and `chosen()` stays None. render_keys.rs:4245 — two Enters on a fresh card through the app send no answer and the card stays open.
- Note: the interval between the presses is modeled as a drawn frame, not a second of clock time — the test's doc states the card keeps no clock of its own, and no test advances `state.now` between the two Enters. The danger the AC guards (a double Enter allowing a yes) is proven impossible because the first Enter neither chooses nor sends.

### AC-003 — PROVEN
A command that is cut, masked, expired or changed; a yes is tried; it is refused in all four cases. Verification cell: the card tests of today pass unchanged, with one row per case.
- cut: `tests/card_frames.rs:956` `a_command_that_came_in_part_gets_no_yes` asserts `!choose(1) && choose(3)` for a command that came in part (`standing.because == "cut"` maps to `Ask.cut` in `src/state/overlay.rs:281`). Caveat: card_frames.rs is outside the assigned reading list; inside it, `src/state/card.rs:3796` `a_masked_or_cut_command_gets_no_yes` asserts the cut line wording (`Say no and ask hello to show less.`) but does NOT assert `choose(1)` refused for the cut case — only for masked.
- masked: `src/state/card.rs:3796` (`!choose(1)`; typed `yes` → `Enter::Nothing`; label `Yes is not possible: part of the command is hidden`); `tests/answer_flow/lock.rs:111` `a_masked_command_gets_no_yes` (chosen stays None on `1`; typed yes + Enter empty; chosen becomes No); `tests/card_opens.rs:521` `a_masked_command_says_why_a_typed_yes_does_nothing` (`Say no: hidden secret.` drawn; Enter writes nothing).
- expired: `tests/answer_flow/no_write.rs:106` `a_question_that_ran_out_takes_no_answer` (Yes chosen, `now += 5h`, Enter empty, `EXPIRED` drawn); `tests/card_frames.rs:975` EXPIRED case (answers empty). Caveat: `src/state/card.rs:3561` `the_deadline_warns_in_its_last_hour_and_goes_when_it_passed` asserts only the deadline text and last_hour flag, not a yes refusal.
- changed: `tests/answer_flow/refusal.rs:216` `a_changed_command_takes_the_choice_away` (Yes chosen; a read with the changed command `rm -r src` → chosen None, Enter empty); `src/state/card.rs:3877` `new_text_takes_the_choice_and_what_was_read_away` (chosen → None, `!choose(1)`); `tests/answer_flow/lock.rs:126` `a_yes_waits_for_the_changed_files`.

### AC-004 — PROVEN (file in work)
A permission with and without a standing offer; the offer with its end stands only in the first. Verification cell: approved frames.
- Test: `tests/question_screen_frames.rs:469` `a_standing_offer_names_its_end`.
- Assertion that would fail: both sizes; with the standing offer the frame draws `until tomorrow 21:14`; with `offer:false` it draws `Asks every time` and no row contains `until`.

### AC-005 — PROVEN (file in work)
The deny editor at 80 by 24; bot, question, command and expiry stand on the screen. Verification cell: an approved frame at 80 by 24.
- Test: `tests/question_screen_frames.rs:303` `the_deny_editor_keeps_bot_question_command_and_deadline`.
- Assertion that would fail: both sizes including 80x24, after choosing 3 (No): rows draw `hello wants to delete`, `Delete last year's build folders?`, `rm -r dist/2025-*`, `Expires in 4h`; the chosen row carries `❯ 3  No`; a words line (`>`) stands open; at least 3 transcript rows stay above.

### AC-006 — PROVEN
A send line for option 1; `2` and then a deliberate send; option 2 is sent. Verification cell: a new test in `card.rs`.
- Tests: `src/state/card.rs:4103` `a_digit_on_the_send_line_chooses_that_option`; app level: `tests/answer_flow/card.rs:56` `a_permission_is_sent_with_its_end`.
- Assertion that would fail: card.rs:4103 — with option 1 chosen (the send line for option 1), typed `2` returns `Typed::Chose` and `chosen()` becomes option 2 (Standing); `press_enter()` alone is `Enter::Nothing` (the digit sends nothing); after `read(&mut card)` (a frame) `press_enter()` sends `approve` with `Scope::Always{24}` — option 2, not the option the line showed. card.rs:56 (answer_flow) — `2`, arrows, Enter → `approve` with `Scope::Always(8)`.

### AC-007 — PROVEN (file in work)
A question at both sizes; it stands where the input was and rows of the conversation stand above it. Verification cell: approved frames at both sizes.
- Test: `tests/question_screen_frames.rs:232` `the_question_stands_where_the_input_was_with_the_conversation_above`.
- Assertion that would fail: both sizes; the question rect is x=0, width=cols, bottom == rows-2 (directly above the two footer rows); one full-width rule on top and no box characters anywhere; the input (`Answer hello`) and the draft are not drawn while the state keeps the draft; the facts stand; at least 3 transcript rows above the screen at 80x24; after Ctrl+] the input returns with the draft and the footer rows are byte-equal to the page's own.

### AC-008 — PROVEN (file in work)
One question with a chosen option; Enter or a click on the send line; the answer is sent once. Verification cell: a new test in `tests/answer_flow`.
- Test: `tests/question_screen_frames.rs:345` `the_send_line_sends_once_by_enter_and_once_by_click`. Counting support in `tests/answer_flow`: `tests/answer_flow/click.rs:63` `two_clicks_send_one_answer`, `tests/answer_flow/card.rs:232` `a_fast_double_click_on_send_sends_one_answer`, `tests/answer_flow/lock.rs:194` `a_second_press_while_sending_does_nothing`.
- Assertion that would fail: question_screen_frames.rs:345 — both sizes. By Enter: after `1` the frame draws `❯ Yes`, `Enter to send`, `Esc to change` and no `  2  ` beside the line; one Enter gives `sends(effects) == exactly [("approve", Some(Once))]` (`sends()` collects ALL `SendAnswer` effects); a second Enter gives empty. By click: a click on the answer chooses and sends nothing; a click on the send line gives exactly one; a second click on the send line gives empty. click.rs:63 and card.rs:232 count `SendAnswer` effects (`calls.len() == 1`).
- Caution for reading other tests: answer_flow's `sent()` helper (`tests/answer_flow/support.rs:261`) returns only the FIRST `SendAnswer` via `find_map`, so an Enter-test using `sent()` alone would not prove "once".

### AC-009 — PROVEN (note; file in work)
A folded permission; it is drawn and Ctrl+] or Ctrl+5 comes; the line says that typing does not answer it, and the screen returns. Verification cell: a new test in `tests/answer_flow`.
- Tests: `tests/question_screen_frames.rs:497` `a_folded_permission_says_that_typing_does_not_answer_it`; `tests/answer_flow/fold.rs:17` `a_folded_card_waits_and_comes_back_with_its_words`; `tests/answer_flow/fold.rs:44` `ctrl_5_does_the_same`; `tests/answer_flow/fold.rs:68` `typing_while_folded_answers_nothing`.
- Assertion that would fail: question_screen_frames.rs:497 — Ctrl+] folds; a drawn row contains both `Ctrl+] brings it back` and `typing does not answer the permission`; the input stands again (`❯ Answer hello`); typed letters reach the message box and send nothing; Enter sends nothing to the permission. fold.rs:17 and :44 — Ctrl+] and Ctrl+5 each fold the card away (`opened == None`, question still waiting) and bring it back with its words, sending nothing; fold.rs:68 — typing while folded reaches the message box and answers nothing.
- Note: the drawn hint line is asserted only for the Ctrl+] fold; no test draws the frame after a Ctrl+5 fold. That path is proven only transitively, because fold.rs:44 asserts the same folded state (overlay none, closed_questions, words kept).

### AC-010 — PROVEN (file in work)
The deny row has the focus; the hint says that Enter denies and asks for instructions. Verification cell: an approved frame.
- Test: `tests/question_screen_frames.rs:446` `the_deny_row_says_what_enter_does`.
- Assertion that would fail: both sizes, after `3`: a row trims to exactly `Enter denies and asks for instructions`, and Enter sends exactly `[("deny", Some(Deny))]` — the hint says what Enter does and Enter does it.

### AC-011 — PROVEN (file in work)
An option of 72 cells at 60 columns; all its words stand there. Verification cell: an approved frame at 60 columns.
- Test: `tests/question_screen_frames.rs:407` `a_long_option_wraps_at_60_columns`.
- Assertion that would fail: the option is asserted 72 cells (`assert_eq!(reply.len(), 72)`); at 60 columns every word of the option stands in some row; the option takes two rows, the first carries `  1  `, and the second starts at the same indent as the option's text and contains `to the cart page now`.

---

## The five hard cases of 013-whole-screen-check

1. A held Enter — `tests/full_page.rs:1043` `a_held_enter_on_the_composer_sends_once_and_queues_nothing`. EXISTS, proves the case. Five Enters, each followed by a drawn frame; `sent_texts` collected across all effects equals exactly `["half a thought"]`; after every press `queued.is_none()`; the send holds the whole draft; the draft is empty; the mode is unchanged; both sizes.
2. A double press — `tests/full_page.rs:1083` `a_double_enter_on_the_composer_sends_once_and_queues_nothing`. EXISTS. Two Enters with and without a frame between them; sent equals exactly one text; no queue; both sizes.
3. A click that slips — `tests/full_page.rs:1153` `a_click_that_slips_on_the_page_acts_nowhere`. EXISTS. Press on a transcript word cell, release on the composer input row: effects empty, mode/draft/caret/scroll unchanged, no selection, at rest and while typing; control case: a square click on the release cell does act (so the slip is what prevented action); footer-hint slips on the question page where a key press moves the hints under the pointer, with a `checked > 0` guard; both sizes.
4. A resize on the send line — `tests/full_page.rs:1341` `a_resize_on_the_typing_page_keeps_the_draft`. EXISTS. Resize 120x40 ↔ 80x24 while typing: the size takes, the draft stands whole, the caret and mode are kept; an Enter before a frame draws and one after send the whole draft at most once (`sent.len() <= 1`), never a part, never twice, no queue. Note: "send line" is read as the composer input row while typing; the send count is "at most one", so zero sends would also pass this test (other tests, e.g. full_page.rs:1043, prove Enter sends).
5. A switch of bots with an open question — `tests/answer_flow/switch.rs:18` `a_switch_of_bots_with_an_open_question_keeps_the_words_and_the_question`. EXISTS. For a question and a permission: Alt+J with the card open switches the bot, leaves the card, sends nothing, the question stays Open with no answer in the inbox, and the words are kept per item in `answer_drafts`; Alt+K back reopens the card with the words and sends nothing.

All five hard cases have a test on disk today.

---

## CHECK: three PROVEN rows re-opened against the code

1. 010 AC-001 — `src/layout/chat/groups.rs:156` `group_state` returns Failed when any call failed (a failure wins even while another call runs); `groups.rs:184` `group_sentence_parts` builds the ` · 1 failed` count; `src/components/step_row.rs:552` `group_line` with `quiet_dot` colors the dot via `state_color`. The tests' assertions (dot fg == failed ink, `1 failed` in the sentence, no title on its own row) match these code paths; if `group_state` ignored failures, the dot assertion would fail.
2. 012 AC-008 — `src/state/card.rs:1579` `press_enter` returns `Enter::Nothing` unless `seen == turn` (a frame drew the current turn) and sets `phase = Phase::Sending` on `Enter::Send`; `src/update/overlay.rs:617` `mirror` marks the overlay `Phase::Sending` while the item is in `pending_answers`. This is exactly the wait-then-send-once behavior question_screen_frames.rs:345 asserts (a blind Enter sends nothing; one Enter sends exactly one `SendAnswer`; the second finds the Sending phase).
3. 009 AC-007 — `src/update/kept.rs` `wanted_kept` (around lines 60-115) collects only runs whose lines stand near the window, sorts by distance, truncates to `RUNS_KEPT` (`src/state/kept.rs:25`, = 40) and issues `FetchRunSteps` only for those; ended.rs:501's band assertion (every asked run within `2 * window` of the window) matches this code.

## Files read with no AC-relevant tests

`tests/chat/identity.rs`, `tests/chat/timeline.rs`, `tests/chat/views.rs`, `tests/chat/snapshot.rs`, `tests/chat/support.rs`, most of `tests/chat/flow.rs` (its `ui_12` working-line tests cover the operator's own send, not a run's command), `tests/answer_flow.rs` (io_16 I/O tests only), `tests/answer_flow/take_back.rs`, `writes.rs`, `quit.rs`, most of `tests/card_opens.rs` and `tests/render_keys.rs`, `runtime/tests/run-follow.vitest.ts` (follow mechanics; its steps-not-kept case is cited under 009 AC-003), `runtime/tests/run-control.vitest.ts` lines 1-266 (stop, watchdog, output ceiling), `runtime/tests/cli-follow.vitest.ts` except the two cited tests, `runtime/tests/secret-matcher.vitest.ts` (redactor unit tests; the value is really in the input there, but they are matcher units, not a recorded run read back).

---

# Addendum, 2026-12-24: the four gaps above, closed by the implementation worker (g14gaps)

The review above marked 010 AC-002, 010 AC-004, 011 AC-004 PARTLY and read hard case 4 as the composer. This addendum records what the implementation worker did about exactly those four rows. All commands ran in `.skilled/skills/system-skilled-bots/runtime/bots-tui` with `CARGO_TARGET_DIR=/Volumes/ExternalSSD/builds/skilled-bots-tui/target-g14gaps`, `--locked`, started through `heavy-run`. No `src/` file was changed; no existing test was weakened, skipped or deleted. Three scratch probe files (`tests/zz_scratch_z14probe*.rs`) were created to read the app's real behavior and deleted after use.

## 010 AC-002 — an edit of 20 lines: NOT closed with a test; the app folds the changed lines

Per the task's own instruction ("when the app folds or cuts a part of them, do not write the test around it: say so with the function that does it, and stop there"), no test was written for this row. The probe (a patch of 20 changed lines, each with its own word, `oldword01..10`/`newword01..10`, on the working page and the finished page at 120x40 and 80x24) found:

- At rest, 12 of the 20 changed lines stand at 120x40 and 7 of 20 at 80x24, on both pages; the rest stand as one count row ("8 more lines" at 120x40, "13 more lines" at 80x24).
- Scrolling never reaches the rest: 40 `Key::Up` presses at each size and page left the visible set unchanged (12/20 and 7/20); the folded lines are not among the page's rows at all.
- The function that does it: `boxed_edit_rows` (`src/layout/live.rs:985`), which truncates the patch rows through `folded` (`src/layout/live.rs:807`) to `EDIT_ROWS` = 12 (`src/layout/live.rs:94`, when the window has air, rows >= `AIR_FROM_ROWS` = 36 at `src/layout/live.rs:84`) or `EDIT_ROWS_SMALL` = 7 (`src/layout/live.rs:95`), and appends the count row from `more_row` (`src/layout/live.rs:1080`). On the chat page a tool that is not open draws through `step_rows_within` → `body_rows` → `boxed_tool_rows` → `boxed_edit_rows`, because `fold_of` sets `boxed` from `ROOMY_FROM_ROWS` = 24 rows (`src/layout/live.rs:81`), true at both 120x40 and 80x24. (Under 24 rows the path is `folded_edit_rows`, `src/layout/live.rs:951`, which folds even harder: 4 or 2 changed lines.)
- Opening the tool draws the whole patch: a direct state toggle showed 20 of 20 words at 120x40 on both pages and 16 of 20 in the window at 80x24 on the finished page (with a lines-above marker). Caveat: this opened-case observation comes from toggling `is_tool_open` directly, not from the real Ctrl+O key path — in the probed state Ctrl+O opened nothing (no step was picked), so the opened case is unverified through the key path.

So the AC's "its changed lines stand there" does not hold at the 20-line scale for a closed edit: the app folds by design, and the existing `an_edit_keeps_its_changed_lines` (`tests/chat/quiet.rs`) covers only a 4-line patch, under the fold limit. Whether the fold itself should change is a spec decision, not a test gap this worker may close.

## 010 AC-004 — two reads and one command: CLOSED

New test `tests/chat/quiet.rs:218` `two_reads_and_one_command_are_one_sentence`. Both sizes (120x40, 80x24), working and finished pages: exactly one frame row contains `Read 2 files`, that row also contains `ran 1 shell command`, and no call title (`src/a.rs`, `src/b.rs`, `make build`) stands on any row. Can-fail proof: mutating the expectation to `ran 2 shell commands` turned the test red (`120x40: "● Read 2 files, ran 1 shell command (Ctrl+O to toggle)"`); reverted, green.

## 011 AC-004 — `/` typed on an empty input: CLOSED

New test `tests/chat/slash.rs:110` `a_typed_slash_opens_the_list_and_keeps_the_footer`. Both sizes: `Key::Char('/')` on the empty input opens the list (`palette.is_some()`), the footer's two rows are byte-equal before and after, and the rows between the input's lower rule and the footer are non-empty and number at most five (five stand: run, stop, pause, resume, enable). This is the combination the review found missing: the frame-reading tests opened the list with Ctrl+P, this one types `/`. Can-fail proof: mutating `listed.len() <= 5` to `<= 4` turned the test red (`120x40: 5 commands stand under the input, more than five`); reverted, green.

## Hard case 4 — a resize on the send line: CLOSED, on the question screen's send line

New file `tests/answer_flow/resize.rs` with `a_resize_on_the_send_line_sends_nothing_by_itself` (`tests/answer_flow/resize.rs:77`), registered at `tests/answer_flow.rs:24`. This pins the send line of the open question (the review read hard case 4 as the composer input row; the composer case already exists at `tests/full_page.rs:1341`). A permission with a chosen yes stands on its send line at 120x40; the window shrinks to 80x24 and grows back. What the code does, read and pinned:

- Each `Msg::Resize` gives no effect at all — the resize sends nothing by itself, and the chosen yes survives.
- An `Enter` that comes before the new frame was drawn sends exactly the answer that stood there (`approve`, `Scope::Once`), never another one, and a second `Enter` sends nothing. The reducer's guard is `press_enter`'s `seen == turn` check (`src/state/card.rs:1580`); a resize does not bump the card's turn (`Msg::Resize` at `src/update/mod.rs:455` calls only `card.free_shape`, `src/state/card.rs:1364`, which clears the held box shape), so the reducer sends the stood answer. The app loop's outer guard additionally time-gates such an Enter in the real loop (`SEND_WAIT` = 350 ms at `src/app.rs:120`, with `card_since`/`last_frame_size`; "a resize moves every cell, so the send line starts its wait anew", `src/app.rs:920`) — the answer_flow harness exercises the reducer, and this test pins the reducer's behavior, consistent with the module's existing tests.
- After a frame was drawn at the new size, `Enter` sends exactly one answer; a second sends nothing.
- A click hit-tests the live view at the current size: the cell where the send line stood before the resize sends nothing at 80x24 (with no frame drawn since the resize, and after one), the cell where the send line stands now sends exactly one answer, and after the window grows back the old cell sends exactly one answer again (the send line is drawn under it now).

Can-fail proof: mutating the expected call from `approve`/`Once` to `deny`/`Deny` turned the test red (the early Enter sent `approve`/`Once`); reverted, green.

## Verification, final state

- `cargo test --locked --test chat quiet` → exit 0, 8 passed (includes `quiet::two_reads_and_one_command_are_one_sentence`).
- `cargo test --locked --test chat slash` → exit 0, 16 passed (includes `slash::a_typed_slash_opens_the_list_and_keeps_the_footer`).
- `cargo test --locked --test answer_flow` → exit 0, 76 passed (includes `resize::a_resize_on_the_send_line_sends_nothing_by_itself`).
- `cargo clippy --locked --tests -- -D warnings` → exit 0, no warnings.
- Each new test was proven able to fail by mutating one expected value, seeing it red, and putting it back (details per row above); all three were re-run green after the revert.

Files changed: `tests/chat/quiet.rs` (one test added), `tests/chat/slash.rs` (one test added), `tests/answer_flow/resize.rs` (new), `tests/answer_flow.rs` (mod line only). Open items: 010 AC-002 stays unmet at the 20-line scale because the app folds closed edits (`boxed_edit_rows`); the opened-edit case was observed only through a direct state toggle, not the Ctrl+O key path.
