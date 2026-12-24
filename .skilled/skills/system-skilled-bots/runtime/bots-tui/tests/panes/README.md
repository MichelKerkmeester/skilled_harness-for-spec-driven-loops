---
title: "bots-tui tests/panes: the pane test modules"
description: "The pane test modules that draw each screen body at 80x24 and 120x40 and compare it against the frame fixtures."
trigger_phrases:
  - "bots-tui pane tests"
  - "pane frame fixtures"
version: 1.1.0.0
---

# bots-tui tests/panes: the pane test modules

---

## 1. OVERVIEW

This folder holds the modules of the `panes` integration target. The target root is `../panes.rs`. An integration test file is a crate root, so the root names each module with a `#[path]` attribute and loads `common` beside them.

Every module builds a `State` through the helpers in `support.rs` and draws the pane body or the whole frame on a `TestBackend`. A module that compares against a frame the design fixes goes through `assert_rows` or `assert_body`. The first-run module reads the drawn text instead. A module that needs a payload reads it from `../fixtures/payloads/` through `include_str!`, so the test draws the bytes that file holds.

---

## 2. FILES

| File | What it proves | Tests |
|---|---|---|
| `budget.rs` | Below 60 columns one view has every row of the body, 2,000 bots draw the panel within its own rows and within ten times the draw of 10 bots at 140x40 and 80x24, and a wide bot name is cut on a whole cell with the ellipsis. | `one_view_has_every_row_under_60_columns`, `two_thousand_bots_draw_within_ten_times_a_ten_bot_frame`, `a_wide_bot_name_is_cut_on_a_cell_boundary` |
| `chat.rs` | The page draws the transcript's first turn opening on the prompt mark at column 1, with no head row above it and no facts line under it, and builds no more lines than its window holds. | `chat_body_draws_the_first_message` |
| `column.rs` | The bots list layer over the page: its title names the count of bots in every chat mode, the same bots are listed once at 59 and at 60 columns, and every bot the checkout defines is listed, a bot that never ran last with its idle mark. | `the_list_title_names_the_bot_count_in_every_chat_mode`, `the_list_layer_draws_the_same_bots_at_59_and_60_columns`, `every_defined_bot_is_listed_and_a_new_one_stands_last` |
| `dl_04.rs` | The header line stands on the page itself at every width and tier, and the key row with it but the mode chip's own band. | `dl_04_top_bar_and_key_row_draw_no_band` |
| `dl_11.rs` | A reply that holds a web address writes a whole hyperlink pair into every cell the address covers, so any part of the address a redraw paints still opens and closes on the page it named. Taking the pairs out of every cell leaves the frame the same one drawn with no link at all. An address of another scheme, a mono screen and an ASCII screen each write no sequence. | `dl_11_an_http_url_carries_an_osc8_pair`, `dl_11_other_schemes_mono_and_ascii_write_none` |
| `dl_15.rs` | The chat composer stands on the page under its rule inside the pane, its rule and every input row keeping no fill, while a mono screen draws the same words and a page with no bot chosen, which keeps no composer, raises nothing. | `dl_15_composer_stands_on_the_raised_pair` |
| `dl_17.rs` | The welcome block the page centres while the shown bot's conversation holds no turn keeps the page inside the pane's rule, its blank row and its key lines included. A mono screen keeps no fill, so the words alone carry the block. | `dl_17_welcome_block_stands_on_the_raised_pair` |
| `drawn.rs` | Whole screens held against their drawings: Health at 80, 60, 46 and 32 columns, the first screen of a checkout where no bot was chatted with yet, and the help beside the list. |
| `first_run.rs` | The check page drawn while the repository holds no bot: what answered, what is missing, how to install the first bot and the `bots setup` command, plus a repository with a bot, a status read that has not landed and the ascii flag. | `io_30_a_repository_with_no_bot_draws_the_check_page`, `fs_09_the_first_run_page_names_bots_setup`, `io_30_a_repository_with_a_bot_never_draws_it`, `io_30_the_index_line_says_built_when_it_is`, `io_30_no_status_read_draws_no_check_page`, `io_30_the_check_page_is_ascii_under_the_flag` |
| `panel.rs` | The bots panel: a bot that failed and asks draws once under Needs you, each state reads by its own glyph and word at every tier and a click reads the rows the draw laid out and hands the bot to the page. Below 60 columns one view fills the body, a click never reaches the hidden view and a resize across 60 columns keeps the view that held the keys. | `panel_draws_a_failed_bot_that_asks_once_in_needs_you`, `panel_glyph_and_word_name_each_state_at_every_tier`, `panel_click_reads_the_rows_the_draw_laid_out`, `panel_click_hands_the_bot_to_the_page`, `below_sixty_columns_one_view_fills_the_body`, `a_resize_across_sixty_keeps_the_view` |
| `snapshot.rs` | Every whole frame the table names matches the design at 80x24 and 120x40, the header with a failed status read and the filtered command menu, and every correction names a frame the table draws. | `frames!` expands each table row into `<name>_80x24` and `<name>_120x40`, and `corrections_name_only_real_frames` checks the corrections |
| `support.rs` | The shared helpers: the fixture readers, the state builders, the key press, the draw calls and the frame comparison. | `NOW`, `now`, `activity_fixture`, `inbox_fixture`, `routines_fixture`, `status_fixture`, `chat_fixture`, `eight`, `surface_of`, `bump`, `base`, `opened`, `land`, `fail`, `land_stale`, `PANE_FRAMES`, `press`, `frame_state`, `draw_body`, `draw_frame`, `reversed_rows`, `Correction`, `CORRECTIONS`, `expected_frame`, `write_frame`, `assert_rows`, `assert_body`, `boxed`, `in_pane`, `in_last_pane`, `in_second_pane` |
| `tabs.rs` | The bots open as tabs above the page: opening, focusing, switching back to a page as it was left, closing, Ctrl+Right reaching every open tab, the panel row of the open bot, the lines the page no longer repeats, a bot that leaves the board, the list layer's size sweep and the first-visit ask. | `tabs_open_focuses_the_existing_tab_and_restores_its_page`, `tabs_open_restores_the_transcript_without_waiting_for_a_read`, `tabs_open_send_landing_after_its_tab_is_backgrounded`, `tabs_open_refused_send_returns_to_its_own_tab`, `tabs_background_refusal_keeps_the_shown_history_index`, `tabs_close_last_leaves_the_choose_a_bot_page`, `narrow_panel_keeps_each_age_beside_its_name`, `panel_tab_active_row_keeps_its_subtitle`, `deduped_chrome_at_every_size_and_tier`, `ctrl_right_reaches_every_open_tab`, `list_layer_size_sweep`, `tabs_removed_when_a_board_read_leaves_the_bot_out`, `b_key_removal_keeps_conversations_and_the_first_visit_ask`, `a_panel_walk_opens_no_tab_until_the_page_takes_the_keys` |
| `timeline.rs` | A run's detail opens from the menu entry for the page's run, reads that run and draws its reason, times and steps on the sheet at 80x24, 70x16 and 60x14 with nothing cut, its menu entry leads with the run id's short form and ends on an ellipsis where it does not fit at 80, 70 and 60 columns, a failed read says so and a late reply for another run is dropped; thirty questions that can no longer be answered draw as one folded line with their count at the same sizes, the menu opens and folds the group, an open question stays a card until the clock passes its expiry, and an expired question's parked turn folds with it. | `run_detail_opens_from_the_menu_and_draws_reason_times_and_steps`, `run_detail_entry_names_its_run_and_fits_the_menu`, `run_detail_says_a_failed_read_and_drops_a_late_reply`, `expired_questions_fold_into_one_group_with_a_count`, `expired_group_leaves_open_questions_and_takes_their_parked_turns`, `an_open_question_joins_the_group_when_the_clock_passes_its_expiry`, `expired_sample_draws_one_group_of_thirty` |
| `wide.rs` | No width draws a column of bots beside the page: the bots list opens as a layer over the whole terminal at every width, a bot's row in the layer says the first thing that holds for it, an old read claims no work, the 92x12 landscape cuts no key and a turn of the terminal redraws the whole frame. | `no_width_draws_a_bots_column_beside_the_page`, `vr_14_list_line_follows_the_first_rule_that_applies`, `vr_14_list_never_claims_work_from_an_old_read`, `vr_15_landscape_draws_every_screen_without_a_cut_key`, `vr_15_a_turn_redraws_the_whole_frame` |

The list screens' tests went with the screens; the rewrite or reason for each is recorded in the phase that removed them. The sanitize test is rewritten against the panel and page as `hostile_text_never_reaches_the_frame_raw` in `../render_keys.rs`.

`support.rs` opens with `#![allow(dead_code)]` because a module uses only the helpers it needs, and the target compiles every module together.

The five tests in `wide.rs` prove, one line each:

- `no_width_draws_a_bots_column_beside_the_page` no width draws a column of bots beside the page: the page draws whole at every width, and the bots are one key away in a layer over the whole terminal. A status read that names no bot draws no count anywhere.
- `vr_14_list_line_follows_the_first_rule_that_applies` a bot's row in the layer names its group by a glyph and a word, so a failed run, a parked run, an ended run and a bot that never ran each read as their own words, and an exit that failed is never dressed as an ending.
- `vr_14_list_never_claims_work_from_an_old_read` the layer says a bot works only from an Activity read fresh enough to describe the screen, so a read past that window and a screen that never read leave the bot's last run in the past.
- `vr_15_landscape_draws_every_screen_without_a_cut_key` at 92x12 every screen draws without cutting a word: no list tab docks its detail, the conversation's foot keeps its rule, its input row and its two quiet lines whole, and the approval keeps its question and its first reply.
- `vr_15_a_turn_redraws_the_whole_frame` a redraw after the frame changes size paints every cell again, so the screen that returns to the portrait size draws exactly what a fresh draw of that size draws and no cell of the wider frame survives the turn.

---

## 3. INPUTS

`support.rs` reads each payload from `../fixtures/payloads/` through `include_str!`, by name.

| Fixture | Reader | What it holds |
|---|---|---|
| [`activity.json`](../fixtures/payloads/activity.json) | `activity_fixture` | The activity groups and their rows, the sample the activity frames are drawn from. |
| [`inbox.json`](../fixtures/payloads/inbox.json) | `inbox_fixture` | The open and expired items the inbox frames are drawn from. |
| [`routines.json`](../fixtures/payloads/routines.json) | `routines_fixture` | The routines the routines frames are drawn from. |
| [`status.json`](../fixtures/payloads/status.json) | `status_fixture` | The status payload every state starts from. |
| [`chat-transcript.json`](../fixtures/payloads/chat-transcript.json) | `chat_fixture` | The transcript the chat body draws. |

The frames come from `../../design/mockups.md`, loaded through `../common/frames.rs`. `load_frame` finds a frame by its `### <heading>` line and its `**<cols>x<rows>**` size line, checks the block holds exactly that many rows and that no line is wider than the column count and pads every line to the full width. `expected_frame` then applies the `CORRECTIONS` rows for that heading and size before the comparison.

The headings this target compares are the header with a failed status read and the filtered command menu, from the `frames!` table in `snapshot.rs`. `support.rs` lists the four page and header frames the pane tests and the golden record build by name in `PANE_FRAMES`. `chat-mockups.md` is not read here, because `chat.rs` checks the drawn text rather than a whole frame.

---

## 4. THE TIMING TEST

`two_thousand_bots_draw_within_ten_times_a_ten_bot_frame` in `budget.rs` runs with the rest of the target.

The test lands a status read of 2,000 bots with the first one shown, then times five draws of the whole frame, each next to a draw of 10 bots, through `screens::draw` on a `TestBackend` at 140x40 and again at 80x24. It asserts the best draw of 2,000 bots stays under ten times the best draw of 10. On a development machine it is about four times. The same draw must name at least one bot row and no more rows than the size holds, with the last bot of the 2,000 left out of the frame.

Both draws slow down together on a loaded runner, so a failure points at work that grows with the number of bots.

---

## 5. VALIDATION

Run from the repository root.

```bash
cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --test panes
```

Expected result: a `test result: ok` line with no ignored test reported, and exit 0.

The timing test runs with the rest, so a loaded machine can fail it. Rerun on a quiet machine before treating that failure as a regression.

---

## 6. RELATED

- [`../README.md`](../README.md) the crate integration tests
- [`../common/README.md`](../common/README.md) the shared frame loader
- [`../fixtures/payloads/README.md`](../fixtures/payloads/README.md) the payload samples
- [`../../design/README.md`](../../design/README.md) the frame fixtures
