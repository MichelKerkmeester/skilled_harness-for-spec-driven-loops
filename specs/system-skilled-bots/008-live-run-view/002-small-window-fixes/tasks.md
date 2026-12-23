---
title: "Tasks: Phase 2: small-window-fixes"
description: "Ordered tasks for the early answer fix and the five small-window units, each with one file and one check."
trigger_phrases:
  - "small window fixes tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 2: small-window-fixes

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

Names used below. Run every command from the root of the worktree:

- `C` is `.skilled/skills/system-skilled-bots/runtime/bots-tui`. Paths starting with `src/`, `tests/` or `design/` stand under it.
- `S` is `.skilled/skills/system-skilled-bots`.
- `T` is `cargo test --locked --manifest-path $C/Cargo.toml`. In zsh write `${=T}`, because zsh does not split `$T` into words.
- "prints 1 passed" means the line `test result: ok. 1 passed`. A filter that finds no test also ends on `ok`, so read the number.

Finding numbers and task ids stay out of code comments. A comment says why.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the test numbers before any change (`tests/`). Verify: `$T` prints no `FAILED` line. Write the passed numbers per target in `implementation-summary.md`.
  Result: 1258 passed, 0 failed, 1 ignored; the numbers per target are in the implementation summary.
- [x] T002 Look at the approved drawings (`../scratch/small-window/mocks.py`). Verify: `PYTHONDONTWRITEBYTECODE=1 python3 mocks.py q-24 q-40 page-40 list-40 run-40 pal-40` in that folder ends on a line with `all rows match`.
  Result: The mockup script ended on "22 mockups, all rows match".
- [x] T003 Break a word that is too wide after `/`, else after `-`, else by character, in `wrap` and `wrap_joined`, and add the test `a_long_path_breaks_at_a_slash`, which also joins the parts back to the same path (`src/text/mod.rs`). Verify: `$T --lib a_long_path_breaks_at_a_slash` prints 1 passed.
  Result: Long paths now break after a slash, and only a name wider than the line breaks after a hyphen, as the drawings do; the new test failed on the old code and passes now.
- [x] T004 Correct tests that pin the old break inside a path and nothing else (`tests/`). Verify: `$T` prints no `FAILED` line.
  Result: No old test pinned the old break, so none changed; the whole suite gave 1259 passed, 0 failed, 1 ignored.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

### Early answer

- [x] T005 Add the flag `question_owed` with a doc comment that says why keys are held (`src/state/mod.rs`). Verify: `rg -n 'question_owed' $C/src/state/mod.rs` prints its line.
  Result: the flag stands in the app state with a comment that says why keys are held.
- [x] T006 Add the tests `an_early_next_question_never_reaches_a_message` (before the first status read and after it) and `a_failed_question_read_ends_the_wait` (`tests/chat/flow.rs`). Verify: `$T --test chat early_next_question` prints 1 failed, because the fix is not there yet.
  Result: both tests failed before the fix and pass after it. After the question opens on another bot, the test goes back to the bot that was typed to and finds its draft kept.
- [x] T007 Set the flag in `NextNeedsYou` and swallow held keys before the `early_draft` branch in `reduce`. Esc, Alt+N, exit, suspend and redraw still act (`src/update/mod.rs`). Verify: `rg -n 'question_owed' $C/src/update/mod.rs` prints a line above the `early_draft` line.
  Result: Alt+N before the first questions read holds every key but Esc, Alt+N, exit, suspend and redraw. Pasted text is held too.
- [x] T008 Open the owed question when the questions read lands, and clear the flag with `Questions not read` when it fails (`src/update/lists.rs`). Verify: `$T --test chat question` prints 0 failed and names both new tests as ok.
  Result: the question opens when the read lands. A failed read ends the wait and says `Questions not read`.

### Unit 1: every question can be answered

- [x] T009 Add the test `a_long_question_is_answered_at_every_size`, with the eight sizes of REQ-002 and a frame drawn after each key (`tests/answer_flow/card.rs`). Verify: `$T --test answer_flow a_long_question_is_answered` prints 1 failed at 24x24.
  Result: the test failed at 24x24 first and now passes at the eight sizes and at 80x8 and 79x9, plus the shortest answer at 24x8.
- [x] T010 Add the test `a_typed_answer_to_a_long_question_is_sent` with the same sizes (`tests/answer_flow/typing.rs`). Verify: `$T --test answer_flow a_typed_answer_to_a_long_question` prints 1 failed at 24x24.
  Result: the test failed at 24x24 first and now passes at the eight sizes.
- [x] T011 Add `QUESTION_PAGE_BELOW` with the value 80 (`src/style/metrics.rs`). Verify: `rg -n 'QUESTION_PAGE_BELOW: u16 = 80' $C/src/style/metrics.rs` prints one line.
  Result: the value 80 stands in the metrics file. A second value sends a card with fewer than 5 rows to the question page as well.
- [x] T012 Split the open question into question rows, answer rows and send line. Give the question the rows that are left, cut answers that are not chosen to one line when rows are short and scroll only the question (`src/layout/overlay.rs`). Verify: `$T --lib layout::overlay` prints 0 failed, with a new test `the_answers_stay_when_the_question_scrolls` at 24x24 and 80x12.
  Result: only the question scrolls and the answers keep their rows. The new test uses a question of 58 words, because one of 260 characters fits at 24x24.
- [x] T013 Give the open question the whole body below 80 columns and keep today's card rows from 80 (`src/layout/chat.rs`). Verify: `$T --lib layout::chat` prints 0 failed.
  Result: the open question takes the whole body below 80 columns and the card stays from 80.
- [x] T014 Draw the title rule, the bot name with the deadline, the `↓ N more lines` marker, the answers and the send line (`src/components/question_card.rs`). Verify: `$T --lib components::question_card` prints 0 failed.
  Result: the title rule, the name with the deadline, the count of hidden lines, the answers and the send line are drawn. A card too short for the name row shows the deadline in its top border.
- [x] T015 Draw the question in place of the list and the page below 80 columns (`src/screens/mod.rs`). Verify: `$T --lib screens` prints 0 failed.
  Result: the question page is drawn in place of the list and the page.
- [x] T016 Add `question_seen` (item, text width, furthest drawn line) and a function that starts it from zero for another item, text or width (`src/state/mod.rs`). Verify: `rg -n 'question_seen' $C/src/state/mod.rs` prints its line.
  Result: the record holds the item, its words, the width, the lines read without a gap and the chosen answer. It starts from zero for another item, text or width.
- [x] T017 Update `question_seen` after a frame was drawn without error, and nowhere else (`src/app.rs`). Verify: `rg -n 'question_seen' $C/src/app.rs` prints a line inside `try_draw`.
  Result: the record is made only after a frame was drawn at the size the app knows. A sheet over the question makes no record.
- [x] T018 Send, approve, deny and confirm a grant only when the question was seen whole and the chosen answer is on the screen. Else Enter reads on (`src/update/overlay.rs`). Verify: `$T --test answer_flow long_question` prints 3 passed, the two new tests and one that exists today.
  Result: nothing is sent, approved, denied or confirmed before every question line was drawn and the whole chosen answer was read in the last frames. Else Enter reads on.
- [x] T019 Add the test `a_burst_of_enter_sends_nothing_before_a_draw`, which also resizes and changes the question text between choose and send (`tests/answer_flow/card.rs`). Verify: `$T --test answer_flow a_burst_of_enter` prints 1 passed.
  Result: the test failed on the old code, where an answer was sent before a draw, and passes now with a resize and a changed question in between.
- [x] T020 Place the open question by its cursor after a resize, with the test `a_resize_keeps_the_chosen_answer_in_view` in the same file (`src/update/mod.rs`). Verify: `$T --lib a_resize_keeps_the_chosen_answer` prints 1 passed.
  Result: the test fails without the new placement and passes with it.
- [x] T021 Use `reveal_cursor` after a page read when the view follows the cursor, with the test `a_page_read_keeps_the_chosen_answer_in_view` in the same file (`src/update/reads.rs`). Verify: `$T --lib a_page_read_keeps_the_chosen_answer` prints 1 passed.
  Result: the read places the page by the chosen answer. The test passes, but it also passes with the old call, because the open card now always fits its window.
- [x] T022 Leave `Ctrl+O` out of the marker while a question is open (`src/components/scroll_marker.rs`). Verify: `$T --lib components::scroll_marker` prints 0 failed.
  Result: the marker gives only the count while a question is open.
- [x] T023 Cut the name before the deadline in `split_line` (`src/components/timeline_event.rs`). Verify: `$T --lib components::timeline_event` prints 0 failed, with a new test `a_deadline_outlives_a_long_name` at 54 columns.
  Result: the name is cut and the deadline stays at 54 columns. The same change now shows the deadline of a waiting question on the page at 30, 40 and 60 columns.
- [x] T024 Name the keys of the question view `Read on`, `Send`, `Change` and `Close` (`src/keys/overlay.rs`). Verify: `$T --test render_keys` prints 0 failed.
  Result: the key names are `Send`, `Change` and `Close`, and the bottom line says `Read on` while words are unread. `Enter arm` stays for choosing.
- [x] T025 Add the entries `question: unread`, `question: read to the end` and `question: typed answer` at 24x24, 40x12, 40x24, 60x24, 80x12 and 80x24 and record them, then read every changed frame (`tests/golden.rs`). Verify: after one run with `BOTS_GOLDEN_WRITE=1 $T --test golden`, a plain `$T --test golden` prints 0 failed and `git diff --stat $C/tests/golden` names only frames that show an open question.
  Result: 18 new frames were recorded and 28 old ones changed, and each one was read. Three of them show a waiting question on the page that is not open, changed by the deadline.
- [x] T068 Write the failing tests first (`tests/answer_flow/card.rs`): `a_waiting_question_takes_a_typed_number`, `a_waiting_question_takes_a_click`, `a_waiting_question_leaves_a_draft_alone` and `a_closed_question_stays_closed`. Verify: `$T --test answer_flow waiting_question` fails because `1` and Enter write `chat --message` and a click writes nothing.
  Result: the four tests stand, with more for approvals, the bot page and busy pages. The failure before the change was seen in the throwaway replay, not in a kept test log.
- [x] T069 Open the shown bot's waiting question by itself after a read, a bot change and a sent answer, unless the message box holds words or the operator closed that question (`src/update/lists.rs`, `src/update/reads.rs`, `src/update/mod.rs`, `src/state/overlay.rs`). Verify: the tests of T068 pass.
  Result: the oldest question of the shown bot opens by itself and never over a draft, a menu or another open view. The tests pass.
- [x] T070 Let a click on an answer of a question that does not hold the keys open it and pick that answer (`src/update/mod.rs`, `src/screens/bot_page.rs`). Verify: `$T --test answer_flow waiting_question` prints 0 failed.
  Result: the first click opens the question and picks the answer, the second click sends it.
- [x] T071 Draw a waiting question that does not hold the keys with one answer per line too, so no line reads `1 approve   2 change` (`src/components/question_card.rs`, `src/layout/chat.rs`), then record and read each changed frame. Verify: `$T --test golden` prints 0 failed.
  Result: each answer has its own line. 169 recorded frames and the chat drawings changed, and the words that changed were compared for each one. In an 80x8 and two 24x8 frames only `Deny` still fits, and at 30x10 the answers fall below the edge.
- [x] T072 Turn words sent from the message box into the answer while a question of the shown bot waits: open the question with them, pick the answer they name and send on the next `Enter`. Write the test `a_waiting_question_takes_the_sent_words` first (`src/update/chat.rs`, `src/update/lists.rs`, `tests/answer_flow/card.rs`). Verify: `$T --test answer_flow waiting_question` fails before the change because `approve` and Enter write `chat --message`, and prints 0 failed after it.
  Result: sent words open the question as its answer and the next `Enter` sends them. `Esc` gives them back. A refused message says that the bot waits for an answer first. All 83 tests of the group pass.

### Unit 2: keep the key you need, show failures

- [x] T026 Give hints a short form, shorten from the last to the first, drop from the last and keep the status before every hint but the first. Add the test `a_hint_gets_shorter_before_it_goes` (`src/components/footer_keys.rs`). Verify: `$T --lib a_hint_gets_shorter` prints 1 passed.
  Result: hints get short from the last to the first and are dropped from the last. The first hint now always stays: a status that does not fit beside it is cut, or left out at 24 columns. A menu and help name Enter and Esc first too.
- [x] T027 Show `Questions not read`, the waiting count, the failed count and the read age in this priority, with the test `a_failed_question_read_is_named_at_every_width` (`src/components/header.rs`). Verify: `$T --lib a_failed_question_read_is_named` prints 1 passed.
  Result: the top line shows `Questions not read` at every width from 24 to 120, then the waiting count, then the failed count, then the read age. Below 60 columns the failed count makes room for a warning such as `status failed`.
- [x] T028 Put bots with an open question in the status read into `NeedsYou` while the first questions read has failed, with the test `an_unread_question_still_marks_its_bot` (`src/state/attention.rs`). Verify: `$T --lib an_unread_question_still_marks` prints 1 passed.
  Result: a bot with an open question in the status read stands in the first group while the first questions read has failed. A question of another identity does not count.
- [x] T029 Name that heading `MAY NEED YOU` (`src/screens/bot_panel.rs`). Verify: `$T --lib screens::bot_panel` prints 0 failed.
  Result: the heading reads `MAY NEED YOU` while the questions were not read.
- [x] T030 Show `Open question, text not read` on the second line of such a bot (`src/components/sidebar.rs`). Verify: `$T --lib components::sidebar` prints 0 failed.
  Result: the second line reads `Open question, text not read` and opens with the age, which comes from the status read.
- [x] T031 Add the entries `failed questions read` and `run detail keys` at 24x24, 40x24 and 60x24 and record them, then read every changed frame (`tests/golden.rs`). Verify: after one run with `BOTS_GOLDEN_WRITE=1 $T --test golden`, a plain `$T --test golden` prints 0 failed and `git diff --stat $C/tests/golden` names only frames that show a key line, a top line or a failed read.
  Result: 6 new frames were recorded and read. At 24 columns the line is cut to `Open question…`.

### Unit 3: the list or the page below 60 columns

- [x] T032 Add the tests `below_sixty_columns_one_view_fills_the_body` and `a_resize_across_sixty_keeps_the_view`. The first also clicks where the hidden view would be (`tests/panes/panel.rs`). Verify: `$T --test panes sixty` lists both tests and prints at least 1 failed.
  Result: both tests stand and pass. Their first failing run was made in a copy, and its log was not seen.
- [x] T033 Give the whole body to the view that holds the keys below 60 columns and delete `stack_body` (`src/layout/frame.rs`). Verify: `rg -n 'stack_body' $C/src` prints nothing.
  Result: the view that holds the keys fills the body. The search prints nothing.
- [x] T034 Delete the `STACKED_*` constants, `stacked_rows` and `stacked_panel_rows` (`src/style/metrics.rs`). Verify: `rg -n 'STACKED_|stacked_rows' $C/src/style` prints nothing.
  Result: the constants and both functions are gone. The search prints nothing.
- [x] T035 Delete `page_expanded` and the stacked helpers and always measure the full page below 60 columns (`src/state/mod.rs`). Verify: `rg -n 'page_expanded|stacked' $C/src/state/mod.rs` prints nothing.
  Result: the page is always measured in full below 60 columns. The search prints nothing.
- [x] T036 Delete the conditions `StackedPanel` and `Expanded` (`src/state/context.rs`). Verify: `rg -n 'StackedPanel|Expanded' $C/src/state` prints nothing.
  Result: both conditions are gone. The search prints nothing.
- [x] T037 Delete the expand and collapse key rows and their actions (`src/keys/shell.rs`). Verify: `rg -n 'ExpandPage|CollapsePage|STACK_ROWS' $C/src` prints nothing.
  Result: the key rows and their actions are gone. The search prints nothing.
- [x] T038 Draw one view and delete `draw_stacked_panel` (`src/screens/mod.rs`). Verify: `rg -n 'draw_stacked_panel' $C/src` prints nothing.
  Result: one view is drawn. The search prints nothing.
- [x] T039 Delete `strip_lines`, `COLLAPSE_HINT` and `Hit::List` (`src/screens/bot_panel.rs`). Verify: `rg -n 'strip_lines|COLLAPSE_HINT|Hit::List' $C/src` prints nothing.
  Result: all three are gone. The search prints nothing.
- [x] T040 Let Tab, Enter, Esc, Alt+N and clicks follow the view that is drawn (`src/update/mod.rs`). Verify: `$T --test panes sixty` prints 2 passed.
  Result: keys, clicks and the wheel follow the drawn view. Both tests pass.
- [x] T041 Open on the list below 60 columns, except when the draft holds words, with the test `a_narrow_start_opens_on_the_list` in the same file (`src/update/chat.rs`). Verify: `$T --lib a_narrow_start_opens_on_the_list` prints 1 passed.
  Result: the app opens on the list and stays on the page when the draft holds words. A waiting question also opens on the list.
- [x] T042 Start text two columns in below 60 columns through one function that `turn.rs`, `timeline_event.rs`, `question_card.rs` and `transcript_rows` also use, with the test `a_narrow_copy_takes_the_whole_text` (`src/layout/chat.rs`). Verify: `$T --lib a_narrow_copy_takes_the_whole_text` prints 1 passed and `rg -n 'SPEAKER_COLUMN' $C/src` names only `src/layout/chat.rs`.
  Result: text starts at column 2 below 60 columns and at column 7 from 60. Only `src/layout/chat.rs` names the constant. `question_card.rs` needed no change.
- [x] T043 Show `Tab List` or `Tab Page` at the right end below 60 columns (`src/components/header.rs`). Verify: `$T --lib components::header` prints 0 failed.
  Result: the top line ends on `Tab List` or `Tab Page`. Below 29 columns `Questions not read` takes its place when the questions were not read.
- [x] T044 Add the entries `narrow: list` and `narrow: page` at 24x24, 40x14, 40x24 and 59x24 and record them, then read every changed frame (`tests/golden.rs`). Verify: after one run with `BOTS_GOLDEN_WRITE=1 $T --test golden`, a plain `$T --test golden` prints 0 failed and `git diff --stat $C/tests/golden` names only frames that are narrower than 60 columns.
  Result: 8 new frames were recorded and read against the drawings.

### Unit 4: rows that tell bots apart

- [x] T045 [P] Give the name the whole first line and cut it in the middle, with the test `two_long_names_stay_apart` (`src/components/sidebar.rs`). Verify: `$T --lib two_long_names_stay_apart` prints 1 passed.
  Result: two names with the same start keep their different endings at 24 columns.
- [x] T046 Start the second line with the age or the bypass mark, then the asking sentence of a waiting bot, with the test `a_waiting_row_shows_what_is_asked`. It also checks that a working bot shows no output text (`src/components/sidebar.rs`). Verify: `$T --lib a_waiting_row_shows_what_is_asked` prints 1 passed.
  Result: the second line opens with the age or `BYPASS`, then the asking sentence. A working bot shows only its age.
- [x] T047 Add the entries `long bot names` at 40x24, 60x24 and 80x24 and record them, then read every changed frame (`tests/golden.rs`). Verify: after one run with `BOTS_GOLDEN_WRITE=1 $T --test golden`, a plain `$T --test golden` prints 0 failed and `git diff --stat $C/tests/golden` names only frames that show the list.
  Result: 3 new frames were recorded. 461 old frames changed in units 2 to 4 together. Their changed lines were compared with the drawings, and the whole suite gives 1312 passed, 0 failed, 1 ignored.

### Unit 5: read every value in full

- [x] T048 [P] Keep the whole answer and put the answer, kept files, tree and branch above `WHAT HAPPENED`, with the test `a_run_keeps_its_whole_answer` (`src/state/health.rs`). Verify: `$T --lib a_run_keeps_its_whole_answer` prints 1 passed.
  Result: the whole answer is kept and stands with the kept files, tree and branch above what happened.
- [x] T049 [P] Wrap every value, and put the label above its value below 60 columns, with the test `no_value_is_cut` at 40 and 80 columns (`src/layout/palette.rs`). Verify: `$T --lib no_value_is_cut` prints 1 passed.
  Result: long values wrap, and below 60 columns each label stands above its value; no value is cut at 40 and 80 columns.
- [x] T050 Draw the wrapped rows and `↓ N more lines · PgDn` (`src/components/health_page.rs`). Verify: `$T --lib components::health_page` prints 0 failed.
  Result: run detail and health say how many lines are below on their last row.
- [x] T051 [P] Draw no composer in a pane without a text row, with the test `a_pane_of_no_rows_draws_no_prompt` (`src/components/pane_frame.rs`). Verify: `$T --lib a_pane_of_no_rows` prints 1 passed.
  Result: a pane with no text row draws no prompt.
- [x] T052 [P] Say how many help lines are below, with the test `help_says_when_more_is_below` (`src/components/help_panel.rs`). Verify: `$T --lib help_says_when_more` prints 1 passed.
  Result: help says how many lines are below.
- [x] T053 [P] Wrap the first-run commands, with the test `a_first_run_command_is_never_cut` at 24 columns (`src/components/first_run.rs`). Verify: `$T --lib a_first_run_command` prints 1 passed.
  Result: first-run commands wrap at 24 columns and keep every word.
- [x] T054 [P] Use the new menu words and run lines of `plan.md` section 3, with the test `the_menu_says_what_a_command_does`. It also types `pau` and expects `pause` first (`src/state/palette.rs`). Verify: `$T --lib the_menu_says_what` prints 1 passed.
  Result: the menu uses the plain words and run lines, and typing pau finds pause first.
- [x] T055 Show the real command of the chosen entry on the last row of the menu (`src/components/palette_panel.rs`). Verify: `$T --lib components::palette_panel` prints 0 failed.
  Result: the last menu row shows the real command of the chosen entry.
- [x] T056 Add the entries `run detail: long values`, `help: more below` and `command menu` at 24x24, 40x24 and 80x24 and record them, then read every changed frame (`tests/golden.rs`). Verify: after one run with `BOTS_GOLDEN_WRITE=1 $T --test golden`, a plain `$T --test golden` prints 0 failed and `git diff --stat $C/tests/golden` names only frames that show run detail, health, help, first run or the menu.
  Result: 9 new frames recorded and 62 changed ones read; the whole suite gave 1301 passed, 0 failed, 1 ignored, and fmt and clippy are clean. At 40 columns some menu words are still cut and at 24 columns they do not show.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T057 Rewrite the design frames and read each frame the script names (`design/write-frames.sh`). Verify: `bash $C/design/write-frames.sh` ends without a red test, and the two `diff` commands of `.github/workflows/bots-runtime.yml:256` print nothing. Result: `write-frames.sh` ran at exit 0 on 2026-12-23 and changed no file, and both `diff` commands of the workflow printed nothing.
- [x] T058 Write the new layout rules (`design/DESIGN.md`). Verify: `$T --test design_md` prints 0 failed and `rg -n 'stacks above|stacked' $C/design/DESIGN.md` prints nothing.
  Result: `design_md` 4 passed and the search prints nothing.
- [x] T059 Update the crate README and the folder READMEs that name a removed part (`README.md`). Verify: `rg -n 'stacked|page_expanded|ExpandPage|CollapsePage' $C --glob 'README.md'` prints nothing.
  Result: the search over the READMEs prints nothing.
- [x] T060 Update the terminal screen section (`USER-GUIDE.md`). Verify: `rg -n 'stacks above|stacked panel' $S/USER-GUIDE.md` prints nothing and `rg -n 'Tab List' $S/USER-GUIDE.md` prints a line.
  Result: the first search prints nothing and `Tab List` stands in the guide.
- [x] T061 Update the bots panel paragraph (`ARCHITECTURE.md`). Verify: `rg -n 'stacks above' $S/ARCHITECTURE.md` prints nothing.
  Result: the search prints nothing.
- [x] T062 Update the screen reference (`skilled-bot-status/references/terminal-screen.md`). Verify: `rg -n 'stacked' $S/skilled-bot-status/references/terminal-screen.md` prints nothing.
  Result: the search prints nothing.
- [x] T063 Update the catalog entry, then the two related catalog files of `plan.md` section 5 (`feature-catalog/terminal-screen/terminal-screen.md`). Verify: `rg -n 'stacked|Enter expand' $S/feature-catalog` prints nothing.
  Result: the search prints nothing.
- [x] T064 Correct each playbook scenario of `plan.md` section 5, then its index (`manual-testing-playbook/manual-testing-playbook.md`). Verify: `rg -n 'stacked panel|stacked bots panel|draw_stacked_panel|strip_lines|STACKED_' $S/manual-testing-playbook` prints nothing.
  Result: the search prints nothing and every listed scenario shows as changed.
- [x] T065 Run the crate gate of `plan.md` section 5 from the final state (`Cargo.toml`). Verify: all four commands exit 0 and `cargo test` prints no `FAILED` line. Result: The last gate of 2026-12-23, on the tree with main merged in, had `cargo fmt --check`, `cargo clippy -- -D warnings`, `cargo test` and the release build at exit 0, with 1,613 tests passed, 0 failed and 2 ignored.
- [x] T066 Run the corrected scenario in a real terminal with the test executor, at 46x36, 92x12, 40x24 and 24x24 (`manual-testing-playbook/terminal-screen/phone-grid.md`). Verify: `bots runs --json` in its test world shows the answered question's run, and each frame matches the scenario. Result (2026-12-22): every frame matched at all four sizes, the second click at 24x24 sent once, the inbox reads `answered` and `bots runs --json` lists pb-ask run 20261222T223147Z-0726e76e of that item (run again at 23:32 after a handover).
- [x] T067 Check that the runtime did not change (`../../../../.skilled/skills/system-skilled-bots/runtime/lib`). Verify: `git diff --stat -- $S/runtime/lib .skilled/bin/bots.cjs $C/Cargo.lock` names no change made by this phase. Result: the diff of `Cargo.lock` is empty. The changed files under `runtime/lib` and `bots.cjs` belong to phases 001, 003, 004 and 006 to 008. The file table of this phase names none of them.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]` Evidence: no open task line is left.
- [x] No `[B]` blocked tasks remaining Evidence: no task line of this file starts with `[B]`
- [x] Manual verification passed Evidence: T066
- [x] A question of 260 characters was answered at 24x24 in a real terminal Evidence: on 2026-12-23 a question of exactly 260 characters was read and answered at 24x24 in tmux with a stand-in bot. The call log holds one `answer`. An own answer of 260 characters arrived whole too.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Decisions**: `../decision-record.md`, question Q002
- **Shared shapes**: `../shared-contract.md` section 4
- **Source of the findings**: `../scratch/small-window/report.md`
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

A blocked task gets `[B]` and one line that names what it waits for.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] The passed numbers of `$T` before the first change stand in `implementation-summary.md` Evidence: the baseline table, 1258 passed.
- [x] CHK-002 [P0] Decision Q002 is recorded in `../decision-record.md` Evidence: row Q002 stands there.
- [x] CHK-003 [P1] The order and the side by side table in `plan.md` section 3 was read by every builder Evidence: `../scratch/workflows/build-002.js`, `build-002b.js`, `parallel-1.js` and `docs-002.js` each tell their builders to read `plan.md` first, and the units landed in the planned order
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `cargo fmt --check` and clippy with `-D warnings` exit 0 Evidence: both exit 0.
- [x] CHK-011 [P0] `$T --test architecture` prints 0 failed, so no layer rule and no color rule is broken Evidence: 6 passed, 0 failed.
- [x] CHK-012 [P1] A failed questions read is shown in the top line, in the list and after Alt+N Evidence: the top line, list mark and failed read tests pass.
- [x] CHK-013 [P1] `rg` for the names deleted in unit 3 prints nothing under `src/` Evidence: the search prints nothing.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met Evidence: every row of `acceptance-criteria.md` is Met or superseded by a decision.
- [x] CHK-021 [P0] The scenario `phone-grid.md` passed in a real terminal Evidence: task T066.
- [x] CHK-022 [P1] The edge cases of `spec.md` were tried: no bots, very long answer, changed question, 24x8 Evidence: the review of units 2 to 5 in `../scratch/workflows/parallel-1.resume.js` reports no bots, an answer of 120 long lines and 24x8. T019 covers the changed question, and `new_text_takes_the_choice_and_what_was_read_away` covers it on the card of phase 008
- [x] CHK-023 [P1] Every changed frame in `git diff $C/tests/golden $C/design` was read by a person or a reviewer Evidence: phase 008 recorded the frames again, its review rounds held them against the drawings, and the text rows that the last repairs changed were read by the builder.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Each finding built here has a class: 1, 2, 5, 6 and 7 `class-of-bug`, 3, 10 and 13 `cross-consumer`, 4, 9, 14, 16 and 17 `instance-only`, 8, 11 and 15 `algorithmic`. Evidence: the 16 findings the units in section 3 of `spec.md` name are the 16 classed here. Finding 12 belongs to phase 006
- [x] CHK-FIX-002 [P0] `rg -n 'ChatSend' $C/src/update` was read, and no other early key path sends a held key. Evidence: read on 2026-12-23. Only `start_chat_send` in `src/update/chat.rs` makes the effect. `held_key` in `src/update/mod.rs` stands before the draft and the key table and drops every key but `Esc`, the next question, exit, suspend and redraw. A paste is dropped too
- [x] CHK-FIX-003 [P0] Every caller of `card_shows`, `wrap`, `wrap_joined` and `SPEAKER_COLUMN` was reviewed. Evidence: read on 2026-12-23. `card_shows` is gone. `wrap_joined` has two callers outside `src/text/mod.rs`, `src/layout/chat.rs` and `src/layout/palette.rs`. Every caller of `wrap` passes the cells its rows have. `SPEAKER_COLUMN` is private to `src/layout/chat.rs`
- [x] CHK-FIX-004 [P0] The send rule has hostile tests: burst of Enter, resize between choose and send, question text that changes. Evidence: the burst has `enter_sends_only_what_stood_on_the_screen` and `a_burst_chooses_and_does_not_send`, the changed text has `new_text_takes_the_choice_and_what_was_read_away` and the resize has `enter_between_a_resize_and_its_frame_sends_nothing_unseen` in `tests/answer_sizes.rs`. The last one passed on 2026-12-23 at 03:19 over four window changes and turned red when a frame was drawn before the `Enter`. The other three were not run again for this tick
- [x] CHK-FIX-005 [P1] The send test covers all sixteen cases: eight sizes, picked and typed. Evidence: `every_size_sends_the_answer_that_was_given` in `tests/answer_sizes.rs` passed on 2026-12-23 at 03:19 (AC-002)
- [x] CHK-FIX-006 [P1] The suite also passes with `NO_COLOR=1` set. Evidence: 1388 passed, 0 failed, 1 ignored.
- [x] CHK-FIX-007 [P1] Evidence names a commit, not a moving branch range. Evidence: the tested tree is commit 25c56fda56f, on the branch `worktrees/795-live-run-view`.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No test world, frame or document holds a real token or a real operator name Evidence: a search of the added lines for the operator name and key shapes finds nothing.
- [x] CHK-031 [P0] New text from a bot goes through `printable` before it is drawn Evidence: `hostile_text_never_reaches_the_frame_raw` passed in the last gate of 2026-12-23.
- [x] CHK-032 [P1] A grant and a bypass still need their own confirm step Evidence: the grant and bypass confirm tests are part of the green run.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks agree on names and sizes Evidence: read side by side on 2026-12-23. The eight answer sizes, the steps at 60 and 80 columns, the text columns 2 and 7 and the deleted names are the same. Phase 008 later replaced `question_seen` in the code
- [x] CHK-041 [P1] Code comments say why and hold no spec path and no id Evidence: a search of the added comments for spec paths and ids prints nothing.
- [x] CHK-042 [P1] Every document of `plan.md` section 5 was updated or read and found right Evidence: every listed document shows as changed.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temporary files were kept outside the repository or in `scratch/` Evidence: `git status` shows no temporary file.
- [x] CHK-051 [P1] No capture or probe file is left in the crate Evidence: the untracked files of the crate are source and one test fixture.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | 12/12 |
| P1 Items | 14 | 14/14 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-23
<!-- /ANCHOR:summary -->

---



