# Test map: tests removed with the tabs

Every test function that existed at `303919a79f0` and is gone from the crate after this phase, with the test that now covers the behaviour or the reason nothing does. A test that was rewritten in place under the same name is not listed, since it still runs. 144 functions are listed. Built from `git show 303919a79f0:<file>` against the working tree by matching `#[test]` function names.

## Test functions

| File | Removed test | Replacement or reason |
|---|---|---|
| `src/app.rs` | `tx_10_a_tab_key_and_a_return_together_on_a_list_both_act` | Rewritten as `tx_10_a_tab_key_and_a_return_together_on_the_panel_both_act` (`src/app.rs`). |
| `src/components/activity_row.rs` | `a_failed_or_stopped_row_says_why_on_its_second_line` | The Activity list rows are deleted; the bots panel rows are covered by `sidebar` and `bot_panel` unit tests. |
| `src/components/activity_row.rs` | `a_working_row_says_what_the_run_is_doing` | The Activity list rows are deleted; the bots panel rows are covered by `sidebar` and `bot_panel` unit tests. |
| `src/components/activity_row.rs` | `a_row_with_no_progress_keeps_one_line` | The Activity list rows are deleted; the bots panel rows are covered by `sidebar` and `bot_panel` unit tests. |
| `src/components/activity_row.rs` | `a_row_with_no_reason_keeps_one_line` | The Activity list rows are deleted; the bots panel rows are covered by `sidebar` and `bot_panel` unit tests. |
| `src/components/activity_row.rs` | `a_dead_working_row_says_why_instead_of_its_progress` | The Activity list rows are deleted; the bots panel rows are covered by `sidebar` and `bot_panel` unit tests. |
| `src/components/activity_row.rs` | `a_blank_reason_leaves_a_working_row_its_progress` | The Activity list rows are deleted; the bots panel rows are covered by `sidebar` and `bot_panel` unit tests. |
| `src/components/activity_row.rs` | `a_quiet_working_row_says_how_long_it_has_been_quiet` | The Activity list rows are deleted; the bots panel rows are covered by `sidebar` and `bot_panel` unit tests. |
| `src/components/activity_row.rs` | `a_done_run_not_yet_seen_draws_heavier` | The Activity list rows are deleted; the bots panel rows are covered by `sidebar` and `bot_panel` unit tests. |
| `src/components/chat_status.rs` | `a_wide_line_names_the_branch_the_count_the_keys_and_what_waits` | The page's own hint line is deleted so one status bar remains; the bar is covered by `footer_keys` and `status_line` tests. |
| `src/components/chat_status.rs` | `a_narrow_line_drops_the_keys` | The page's own hint line is deleted so one status bar remains; the bar is covered by `footer_keys` and `status_line` tests. |
| `src/components/chat_status.rs` | `no_branch_and_nothing_waiting_draw_nothing_in_their_place` | The page's own hint line is deleted so one status bar remains; the bar is covered by `footer_keys` and `status_line` tests. |
| `src/components/chat_status.rs` | `the_branch_takes_its_icon_only_under_the_nerd_font` | The page's own hint line is deleted so one status bar remains; the bar is covered by `footer_keys` and `status_line` tests. |
| `src/components/composer.rs` | `the_ruled_composer_stands_between_two_plain_rules` | The composer draws one rule now; covered by `ui_25` in `tests/panes`. |
| `src/components/first_run.rs` | `a_tall_body_adds_the_tab_lines_and_a_short_one_drops_them` | The tab preview became the four parts; covered by the rewritten `first_run` unit test. |
| `src/components/footer_keys.rs` | `key_line_follows_the_context` | Rewritten as `footer_follows_focus` (`src/components/footer_keys.rs`). |
| `src/components/header.rs` | `the_label_reads_the_shown_tabs_own_read` | The header reads one age now; covered by the `header` unit tests. |
| `src/components/inbox_row.rs` | `the_age_takes_the_rows_last_columns` | The Inbox list rows are deleted with the Inbox screen; the card shows a waiting item. |
| `src/components/inbox_row.rs` | `a_row_too_narrow_for_the_age_keeps_the_question_alone` | The Inbox list rows are deleted with the Inbox screen; the card shows a waiting item. |
| `src/components/overlay_panel.rs` | `overlay_labels_are_drawn` | The docked answer panel is deleted; the card draws the ask, covered by `tests/answer_flow/card.rs` and `question_card` unit tests. |
| `src/components/overlay_panel.rs` | `the_panel_docks_to_the_bottom_under_one_rule` | The docked answer panel is deleted; the card draws the ask, covered by `tests/answer_flow/card.rs` and `question_card` unit tests. |
| `src/components/overlay_panel.rs` | `the_title_follows_the_shape` | The docked answer panel is deleted; the card draws the ask, covered by `tests/answer_flow/card.rs` and `question_card` unit tests. |
| `src/components/overlay_panel.rs` | `the_replies_are_numbered_and_the_chosen_one_is_marked` | The docked answer panel is deleted; the card draws the ask, covered by `tests/answer_flow/card.rs` and `question_card` unit tests. |
| `src/components/overlay_panel.rs` | `the_status_line_draws_only_what_it_says` | The docked answer panel is deleted; the card draws the ask, covered by `tests/answer_flow/card.rs` and `question_card` unit tests. |
| `src/components/overlay_panel.rs` | `a_refused_answer_keeps_its_words_and_its_command` | The docked answer panel is deleted; the card draws the ask, covered by `tests/answer_flow/card.rs` and `question_card` unit tests. |
| `src/components/overlay_panel.rs` | `gone_lists_its_replies_without_digits` | The docked answer panel is deleted; the card draws the ask, covered by `tests/answer_flow/card.rs` and `question_card` unit tests. |
| `src/components/overlay_panel.rs` | `the_grant_draws_its_reason_and_its_confirm` | The docked answer panel is deleted; the card draws the ask, covered by `tests/answer_flow/card.rs` and `question_card` unit tests. |
| `src/components/overlay_panel.rs` | `the_confirm_is_drawn_only_while_it_is_open` | The docked answer panel is deleted; the card draws the ask, covered by `tests/answer_flow/card.rs` and `question_card` unit tests. |
| `src/components/overlay_panel.rs` | `the_list_behind_the_panel_loses_its_mark` | The docked answer panel is deleted; the card draws the ask, covered by `tests/answer_flow/card.rs` and `question_card` unit tests. |
| `src/components/overlay_panel.rs` | `a_short_pane_pages_with_the_marker` | The docked answer panel is deleted; the card draws the ask, covered by `tests/answer_flow/card.rs` and `question_card` unit tests. |
| `src/components/overlay_panel.rs` | `sending_dims_every_key` | The docked answer panel is deleted; the card draws the ask, covered by `tests/answer_flow/card.rs` and `question_card` unit tests. |
| `src/components/overlay_panel.rs` | `typing_draws_the_line_and_the_cursor` | The docked answer panel is deleted; the card draws the ask, covered by `tests/answer_flow/card.rs` and `question_card` unit tests. |
| `src/components/overlay_panel.rs` | `a_short_body_drops_the_title` | The docked answer panel is deleted; the card draws the ask, covered by `tests/answer_flow/card.rs` and `question_card` unit tests. |
| `src/keys/tests.rs` | `alt_2_selects_inbox` | Alt+1..4 bind nothing; covered by `alt_digits_and_brackets_bind_nothing`. |
| `src/keys/tests.rs` | `bracket_right_cycles_forward` | The brackets bind nothing; covered by `alt_digits_and_brackets_bind_nothing`. |
| `src/keys/tests.rs` | `bracket_left_cycles_back` | The brackets bind nothing; covered by `alt_digits_and_brackets_bind_nothing`. |
| `src/keys/tests.rs` | `list_keys_move_the_selection` | The list keys are deleted; panel arrows are covered by `tab_toggles_focus_from_every_zone` and the pty walk in `vr_16`. |
| `src/keys/tests.rs` | `the_inbox_key_reads_the_key_table` | `inbox_key` is deleted; the title names `next_waiting_key`, covered by `bot_page` title tests. |
| `src/screens/activity.rs` | `the_caption_names_only_the_counts_above_zero` | The Activity screen is deleted; the page timeline carries a bot's runs. |
| `src/screens/activity.rs` | `the_empty_activity_page_lists_the_bots_below_the_sidebar_width` | The Activity screen is deleted; the page timeline carries a bot's runs. |
| `src/screens/activity.rs` | `a_stale_list_dates_itself_in_place_of_the_counts` | The Activity screen is deleted; the page timeline carries a bot's runs. |
| `src/screens/bot_page.rs` | `the_caption_names_the_bot_and_its_messages` | The title no longer counts messages; covered by `chat/identity.rs` title tests. |
| `src/screens/bot_page.rs` | `the_status_line_stands_under_the_input_frame` | The page hint line is deleted; one status bar remains. |
| `src/screens/bot_page.rs` | `a_send_in_flight_turns_the_caption_to_working` | The caption is gone; the working turn draws in the timeline, covered by `chat` flow tests. |
| `src/screens/inbox.rs` | `the_empty_inbox_page_names_what_lands_in_it` | The Inbox screen is deleted; Alt+N walks waiting items onto the card. |
| `src/screens/inbox.rs` | `a_stale_inbox_dates_itself_in_place_of_the_counts` | The Inbox screen is deleted; Alt+N walks waiting items onto the card. |
| `src/screens/routines.rs` | `a_stale_list_dates_itself_in_place_of_the_count` | The Routines screen is deleted; the page's schedule line carries a bot's routine, covered by `bot_page` tests. |
| `src/screens/routines.rs` | `block_starts_follow_the_heights_and_their_gaps` | The Routines screen is deleted; the page's schedule line carries a bot's routine, covered by `bot_page` tests. |
| `src/screens/routines.rs` | `window_first_holds_the_selected_block` | The Routines screen is deleted; the page's schedule line carries a bot's routine, covered by `bot_page` tests. |
| `src/update/attention_tests.rs` | `alt_j_on_a_list_passes_a_bot_with_no_row` | Lists are deleted; bot stepping is covered by the `step_bot` test in `src/state/attention.rs`. |
| `src/update/attention_tests.rs` | `the_footer_leads_with_the_selected_rows_action` | List row actions are deleted; panel and page footers are covered by `footer_follows_focus`. |
| `src/update/lists.rs` | `selection_is_a_row_key_per_pane` | Per-pane list selection is deleted. |
| `src/update/overlay.rs` | `close_while_sending_keeps_the_answer` | The docked panel is deleted; the card keeps a pending answer, covered by `tests/answer_flow/card.rs`. |
| `src/update/overlay.rs` | `ui_30_y_sends_only_while_the_last_line_of_the_ask_is_shown` | The docked panel is deleted; `y` on the card is covered by `tests/answer_flow/card.rs`. |
| `src/update/overlay.rs` | `ui_30_picking_the_grant_row_opens_the_confirm_line_and_sends_nothing` | The docked panel is deleted; the grant row on the card is covered by `chat/flow.rs` via Alt+N. |
| `src/update/overlay.rs` | `ui_30_enter_sends_only_while_the_confirm_line_is_shown` | The docked panel is deleted; arm-then-send on the card is covered by `a_digit_arms_a_choice_and_enter_sends_it`. |
| `src/update/shell.rs` | `select_tab_switches_and_refreshes` | Tabs are deleted. |
| `tests/answer_flow/refusal.rs` | `expired_item_cannot_be_answered` | Rewritten on the card as `an_expired_item_never_arms` (`tests/answer_flow/card.rs`), which also checks the bar names no answer key. |
| `tests/gallery.rs` | `shown_look_draws_the_icons_only_for_the_value_one` | The branch glyph it checked went with the page hint line; the icon rule is covered by `an_icon_draws_only_under_the_nerd_font`. |
| `tests/panes.rs` | `io_11_routines_tab_draws_next_fire_and_last_run` | A list tab drawing check, deleted with the lists. |
| `tests/panes.rs` | `io_11_event_start_draws_no_next_fire` | A list tab drawing check, deleted with the lists. |
| `tests/panes.rs` | `vr_04_the_activity_title_holds_the_counts_the_bar_drops` | A list tab drawing check, deleted with the lists. |
| `tests/panes.rs` | `vr_04_the_header_gives_the_age_of_an_old_activity_read` | A list tab drawing check, deleted with the lists. |
| `tests/panes.rs` | `vr_06_selected_row_reads_by_reverse_video_not_a_mark` | A list tab drawing check, deleted with the lists. |
| `tests/panes.rs` | `vr_07_detail_is_text_with_no_border` | A list tab drawing check, deleted with the lists. |
| `tests/panes.rs` | `vr_07_times_read_as_an_age_and_a_local_date` | A list tab drawing check, deleted with the lists. |
| `tests/panes.rs` | `vr_08_empty_panes_start_where_the_first_row_would` | A list tab drawing check, deleted with the lists. |
| `tests/panes.rs` | `vr_10_panels_dock_to_the_bottom_and_fit_their_content` | Docked panels are deleted; the card draws in the timeline. |
| `tests/panes/activity.rs` | `activity_groups_draw_in_payload_order` | Activity list drawing is deleted with the screen. |
| `tests/panes/activity.rs` | `activity_body_reads_the_counts_over_its_rows` | Activity list drawing is deleted with the screen. |
| `tests/panes/activity.rs` | `activity_blank_rows_follow_the_blocks_that_fit` | Activity list drawing is deleted with the screen. |
| `tests/panes/activity.rs` | `activity_scrolls_the_heading_off_the_top` | Activity list drawing is deleted with the screen. |
| `tests/panes/activity.rs` | `down_moves_the_mark_and_the_detail` | Activity list drawing is deleted with the screen. |
| `tests/panes/budget.rs` | `two_thousand_rows_visit_at_most_the_body_height` | Rewritten against the panel: `two_thousand_bots_draw_the_panel_under_16ms` (`tests/panes/budget.rs`) draws 2,000 bots and asserts the panel draws at most its own rows and never the last bot. |
| `tests/panes/budget.rs` | `two_thousand_rows_draw_under_16ms` | Rewritten against the panel: `two_thousand_bots_draw_the_panel_under_16ms` draws the whole frame with 2,000 bots under 16ms at 140x40 and 80x24. |
| `tests/panes/clip.rs` | `clip_never_splits_a_wide_cell` | Rewritten against the panel: `a_wide_bot_name_is_cut_on_a_cell_boundary` (`tests/panes/budget.rs`) cuts a CJK bot name on a whole cell with the ellipsis; page clipping is covered by `chat` identity tests. |
| `tests/panes/column.rs` | `below_100_columns_no_column_draws` | The list detail column is deleted. |
| `tests/panes/dl_07.rs` | `dl_07_detail_is_raised_and_the_list_is_not` | A list design-language check, deleted with the lists. |
| `tests/panes/dl_08.rs` | `dl_08_the_dark_picked_row_is_banded_with_no_mark` | A list design-language check, deleted with the lists. |
| `tests/panes/dl_09.rs` | `dl_09_needs_you_and_failed_glyphs_sit_on_a_chip` | A list design-language check, deleted with the lists. |
| `tests/panes/filter.rs` | `io_25_filter_on_activity_draws_only_matching_bot_ids` | The list tab filters are deleted; the panel filter replaces them, covered by `a_panel_filter_names_itself_and_esc_takes_it_off` (`tests/render_keys.rs`). |
| `tests/panes/filter.rs` | `io_25_filter_alone_clears_it` | The list tab filters are deleted; Esc takes the panel filter off, covered by `a_panel_filter_names_itself_and_esc_takes_it_off`. |
| `tests/panes/filter.rs` | `io_25_filter_that_matches_nothing_says_so` | The list tab filters are deleted; the panel filter names itself on the panel's head, covered by `a_panel_filter_names_itself_and_esc_takes_it_off`. |
| `tests/panes/filter.rs` | `io_25_filter_on_routines_moves_only_over_shown_rows` | The Routines tab is deleted; the panel filter narrows the panel's bots, covered by `a_panel_filter_names_itself_and_esc_takes_it_off`. |
| `tests/panes/fold.rs` | `the_quiet_groups_draw_folded` | List folding of Activity rows is deleted; the panel folds Done, covered by `bot_panel` tests. |
| `tests/panes/fold.rs` | `failed_reason_lines_fold_the_quiet_groups_before_the_tail_is_clipped` | List folding of Activity rows is deleted; the panel folds Done, covered by `bot_panel` tests. |
| `tests/panes/fold.rs` | `a_selected_heading_opens_its_group` | List folding of Activity rows is deleted; the panel folds Done, covered by `bot_panel` tests. |
| `tests/panes/fold.rs` | `a_click_on_a_folded_heading_opens_it` | List folding of Activity rows is deleted; the panel folds Done, covered by `bot_panel` tests. |
| `tests/panes/fold.rs` | `ascii_folds_draw_plus_and_minus` | List folding of Activity rows is deleted; the panel folds Done, covered by `bot_panel` tests. |
| `tests/panes/fold.rs` | `a_list_that_fits_draws_every_group_open` | List folding of Activity rows is deleted; the panel folds Done, covered by `bot_panel` tests. |
| `tests/panes/inbox.rs` | `inbox_rows_match_the_frame` | Inbox list drawing is deleted with the screen. |
| `tests/panes/inbox.rs` | `inbox_groups_draw_below_their_caption_in_order` | Inbox list drawing is deleted with the screen. |
| `tests/panes/inbox.rs` | `expired_item_draws_dimmed_without_answer_key` | Inbox list drawing is deleted with the screen. |
| `tests/panes/inbox.rs` | `answered_row_draws_its_outcome_word` | Inbox list drawing is deleted with the screen. |
| `tests/panes/inbox.rs` | `unknown_state_draws_dimmed_without_answer_key` | Inbox list drawing is deleted with the screen. |
| `tests/panes/inbox.rs` | `a_one_row_list_above_a_panel_draws_the_question_line` | Inbox list drawing is deleted with the screen. |
| `tests/panes/markers.rs` | `panes_draw_the_ascii_markers` | List row markers are deleted with the lists. |
| `tests/panes/markers.rs` | `scheduled_recurring_and_unknown_carry_their_own_glyph` | List row markers are deleted with the lists. |
| `tests/panes/reorder.rs` | `selection_survives_reorder` | List reordering is deleted with the lists; panel ordering is covered by `attention` tests. |
| `tests/panes/routines.rs` | `routine_row_draws_bot_id_sentence_and_state` | Routines list drawing is deleted with the screen. |
| `tests/panes/routines.rs` | `routines_empty_line_says_what_a_routine_is` | Routines list drawing is deleted with the screen. |
| `tests/panes/routines.rs` | `two_routines_at_92x12_draw_one_whole_routine_and_the_next_started` | Routines list drawing is deleted with the screen. |
| `tests/panes/sanitize.rs` | `control_characters_never_reach_the_buffer` | Rewritten against the panel and page: `hostile_text_never_reaches_the_frame_raw` (`tests/render_keys.rs`) draws a question with control characters and a bidi override, and a bot id with an escape, through the panel line, the page title, the card, the menu and the folded ask row at 140x40 and 80x24, and asserts none reaches the frame raw. |
| `tests/panes/states.rs` | `loading_draws_a_named_line` | Loading, empty and error bodies of the list tabs are deleted; the page's own states are covered by `bot_page` and `chat` tests. |
| `tests/panes/states.rs` | `error_keeps_rows_and_sets_stale` | Loading, empty and error bodies of the list tabs are deleted; the page's own states are covered by `bot_page` and `chat` tests. |
| `tests/panes/states.rs` | `every_state_frame_matches` | Loading, empty and error bodies of the list tabs are deleted; the page's own states are covered by `bot_page` and `chat` tests. |
| `tests/panes/wide.rs` | `detail_draws_as_a_text_column_at_120` | The list detail column is deleted. |
| `tests/panes/wide.rs` | `vr_15_portrait_keeps_the_selected_row_in_the_bottom_rows` | List selection is deleted; the stacked panel is covered by the narrow layout tests. |
| `tests/render_keys.rs` | `io_25_drill_on_a_needs_you_row_opens_its_inbox_item` | Drill between list tabs is deleted with the tabs. |
| `tests/render_keys.rs` | `io_25_drill_under_an_inbox_filter_opens_its_own_item` | Drill between list tabs is deleted with the tabs. |
| `tests/render_keys.rs` | `io_25_drill_with_two_open_items_opens_the_oldest` | Drill between list tabs is deleted with the tabs. |
| `tests/render_keys.rs` | `io_25_drill_on_a_routine_selects_its_last_run` | Drill between list tabs is deleted with the tabs. |
| `tests/render_keys.rs` | `io_25_drill_from_a_routine_clears_the_activity_filter` | Drill between list tabs is deleted with the tabs. |
| `tests/render_keys.rs` | `io_25_drill_on_a_done_row_does_nothing` | Drill between list tabs is deleted with the tabs. |
| `tests/render_keys.rs` | `ui_26_j_on_routines_moves_down_and_k_moves_up` | List j/k moves are deleted with the lists. |
| `tests/render_keys.rs` | `ui_26_j_in_an_open_menu_is_text` | Removed with its list fixture; typed text in the menu is covered by `ui_07_slash_is_text_inside_the_menu`. |
| `tests/render_keys.rs` | `tx_03_d_opens_the_detail_at_80_and_esc_returns_to_the_same_row` | The list detail key `d` is deleted with the lists. |
| `tests/render_keys.rs` | `tx_03_a_second_d_closes_the_detail` | The list detail key `d` is deleted with the lists. |
| `tests/render_keys.rs` | `tx_03_d_does_nothing_where_the_column_already_draws` | The list detail key `d` is deleted with the lists. |
| `tests/render_keys.rs` | `tx_03_d_opens_the_detail_only_where_the_page_stacks_none` | The list detail key `d` is deleted with the lists. |
| `tests/render_keys.rs` | `tx_03_d_opens_on_inbox_and_routines_and_needs_a_selected_row` | The list detail key `d` is deleted with the lists. |
| `tests/render_keys.rs` | `tx_03_the_detail_closes_its_context_when_its_row_is_gone` | The list detail key `d` is deleted with the lists. |
| `tests/render_keys.rs` | `tx_03_help_lists_the_detail_key_only_below_the_column` | The list detail key `d` is deleted with the lists. |
| `tests/render_keys.rs` | `tx_14_ctrl_p_on_inbox_lists_the_inbox_keys_and_enter_open_opens_the_prompt` | The list tabs it opened are deleted; palette listing is covered by `tx_14_multi_key_labels_and_the_menu_keys_are_not_listed`. |
| `tests/render_keys.rs` | `tx_14_routines_enter_open_drills_and_a_verb_still_confirms` | The list tabs it opened are deleted; palette listing is covered by `tx_14_multi_key_labels_and_the_menu_keys_are_not_listed`. |
| `tests/render_keys.rs` | `tx_24_enter_on_routines_opens_activity_and_esc_returns_to_the_same_row` | Drill between list tabs is deleted with the tabs. |
| `tests/render_keys.rs` | `tx_24_a_drill_to_the_inbox_returns_after_the_prompt_closes` | Drill between list tabs is deleted with the tabs. |
| `tests/render_keys.rs` | `tx_24_a_tab_key_after_the_drill_drops_the_origin` | Drill between list tabs is deleted with the tabs. |
| `tests/render_keys.rs` | `tx_24_esc_selects_the_row_the_drill_left` | Drill between list tabs is deleted with the tabs. |
| `tests/render_keys.rs` | `tx_24_the_bot_command_after_a_drill_drops_the_origin` | Drill between list tabs is deleted with the tabs. |
| `tests/render_keys.rs` | `tx_24_the_detail_closes_before_the_drill_returns` | Drill between list tabs is deleted with the tabs. |
| `tests/render_keys.rs` | `tx_26_the_wheel_moves_the_list_and_scrolls_help` | List clicks and wheel are deleted with the lists; the wheel over the picker is covered in `pty_smoke`. |
| `tests/render_keys.rs` | `tx_26_the_wheel_under_a_prompt_leaves_the_list_alone` | List clicks and wheel are deleted with the lists; the wheel over the picker is covered in `pty_smoke`. |
| `tests/render_keys.rs` | `tx_26_the_wheel_and_the_click_do_nothing_without_the_flag` | List clicks and wheel are deleted with the lists; the wheel over the picker is covered in `pty_smoke`. |
| `tests/render_keys.rs` | `tx_26_a_click_on_an_activity_row_selects_it_and_nothing_else_does` | List clicks and wheel are deleted with the lists; the wheel over the picker is covered in `pty_smoke`. |
| `tests/render_keys.rs` | `tx_26_a_click_on_an_inbox_row_selects_it_and_nothing_else_does` | List clicks and wheel are deleted with the lists; the wheel over the picker is covered in `pty_smoke`. |
| `tests/render_keys.rs` | `tx_26_a_click_on_a_routine_selects_it_and_nothing_else_does` | List clicks and wheel are deleted with the lists; the wheel over the picker is covered in `pty_smoke`. |
| `tests/render_keys.rs` | `tx_26_a_click_keeps_the_drawn_window_so_a_second_click_selects_the_same_row` | List clicks and wheel are deleted with the lists; the wheel over the picker is covered in `pty_smoke`. |
| `tests/render_keys.rs` | `tx_26_a_row_click_does_nothing_under_a_menu_prompt_or_detail` | List clicks and wheel are deleted with the lists; the wheel over the picker is covered in `pty_smoke`. |
| `tests/render_keys.rs` | `tx_26_a_row_click_under_a_filter_selects_the_drawn_row` | List clicks and wheel are deleted with the lists; the wheel over the picker is covered in `pty_smoke`. |
| `tests/render_keys.rs` | `tx_26_a_click_sets_the_anchor_and_a_first_run_selects_nothing` | List clicks and wheel are deleted with the lists; the wheel over the picker is covered in `pty_smoke`. |
| `tests/render_keys.rs` | `tx_26_a_click_on_the_docked_detail_selects_nothing` | List clicks and wheel are deleted with the lists; the wheel over the picker is covered in `pty_smoke`. |
| `tests/render_keys.rs` | `tx_26_a_click_on_an_ask_choice_takes_the_key_path` | Rewritten against the card: `a_click_on_a_card_reply_arms_it_and_a_second_click_sends_it` (`tests/render_keys.rs`) clicks a reply under `--mouse` at 140x40 and 80x24; the first click arms it and the second sends it. |
| `tests/render_keys.rs` | `a_failed_row_offers_the_ask_key_and_a_done_row_does_not` | The Activity row ask key is deleted with the list. |

## Golden entries

47 golden entry names from the base no longer appear. Five were renamed to the one screen and still record a frame: `sizes: the chat tab` is `sizes: the page`, `keys: the shell on chat` is `keys: the shell on the page`, `sweep: the palette over activity` is `sweep: the palette over the page`, `first run: activity` is `first run: the page` and `tiers: activity` is `tiers: the page`. The other 42 recorded a list tab, a tab mark or the docked detail page (activity, inbox, routines, clip, filter, markers, reorder, sanitize, stale, wide, sweep, sizes, keys, tabs and tiers entries for a list tab) and went with the screens they drew.

## Mockup frames

13 frames left `design/mockups.md`: the Inbox and Routines tab frames and the loading, empty, stale and error frames of the Activity, Inbox and Routines tabs. The page, the header, the card overlays, the palette and the too-small line keep their frames.
