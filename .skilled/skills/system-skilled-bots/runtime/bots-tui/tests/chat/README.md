---
title: "bots-tui tests/chat: the chat page test modules"
description: "The chat target's modules: the frame states the snapshot tests compare, the flows behind the send and the helpers that build both."
trigger_phrases:
  - "bots-tui chat test modules"
  - "chat page frame snapshots"
version: 1.0.0.0
---

# bots-tui tests/chat: the chat page test modules

---

## 1. OVERVIEW

This folder holds the modules of the `chat` integration test target. The target root, `tests/chat.rs`, is a crate root, so it names each module by its file under this folder. `support.rs` builds the states the frames are drawn from, `snapshot.rs` compares whole frames against the approved chat mockups, `flow.rs` drives the send, the footer and the quit through the real reducer, `identity.rs` reads a bot's alias and a conversation's title wherever the screen names them, `timeline.rs` draws the bot page as one timeline, its schedule line first and the newest turn just above the composer, and `views.rs` opens every view by its key and by its slash command and proves the bots list leaves a half-written draft unchanged. `timeline.rs` draws one card per open question and marks a source that did not read instead of blanking it.

The folder reads two things outside itself. It opens payload fixtures under `../fixtures/payloads/` by file name, and it loads chat frames out of `../../design/chat-mockups.md` by heading and size. It writes nothing.

```text
tests/chat.rs
  mod common    -> tests/common/frames.rs and tests/common/fixture.rs
  mod flow      -> tests/chat/flow.rs
  mod identity  -> tests/chat/identity.rs
  mod snapshot  -> tests/chat/snapshot.rs
  mod support   -> tests/chat/support.rs
  mod timeline  -> tests/chat/timeline.rs
  mod views     -> tests/chat/views.rs
```

---

## 2. FILES

| File | What it proves | Tests or helpers |
|---|---|---|
| `chat.rs` | The tests that sit in the crate root file: a send that stays with its bot, the cursor after the draft, the empty-draft hint, the conversations the command menu lists for the shown bot, the caret's move between draft rows and the one-line step of a scrolled transcript's wheel, whose first row is a blank at the top of the conversation and names no count where only lines of the first message stand above it, the page step that keeps one line in view, and the first Up on a reply taller than the window, both counted from the line the window at rest ends on. | `io_06_f106_a_send_stays_with_its_bot_when_the_operator_picks_another`, `io_06_f110_typing_places_the_cursor_after_the_draft`, `ui_01_the_cursor_sits_after_the_draft_only_while_typing`, `ui_22_an_empty_draft_draws_the_hint_until_a_character_is_typed`, `io_33_the_menu_lists_and_reads_a_conversation`, `io_33_an_empty_list_lists_no_conversation`, `ui_18_up_in_a_two_row_draft_moves_the_caret_and_keeps_the_text`, `ui_18_up_on_the_first_row_recalls_history`, `ui_18_a_short_row_takes_the_caret_to_its_end`, `tx_26_every_wheel_notch_moves_the_transcript_one_line`, `tx_26_a_scrolled_window_never_counts_zero_earlier_messages`, `tx_26_a_window_at_rest_with_one_tall_turn_never_counts_zero_earlier`, `tx_26_page_up_and_down_leave_no_line_undrawn`, `tx_26_the_first_up_on_a_tall_reply_stays_on_the_lines_in_view` |
| `flow.rs` | The chat flows through the real reducer and the real send: the exit routing of `chat_send`, the footer lines per mode, the reads that keep landing while a send is out, the send's own process group, the quit that returns at once, a paste that keeps its line feeds, the caret's moves, the draft history and a sent line read back through the transcript. | `exit_0_reads_the_transcript_again`, `exit_5_reads_the_parked_reply`, `exit_1_reads_the_failure_and_names_it`, `exit_2_puts_the_draft_back`, `exit_4_puts_the_draft_back_and_sends_once_more`, `keys_main_lines`, `keys_typing_lines`, `keys_sending_lines`, `worker_reads_go_on_while_a_send_is_out`, `worker_send_has_no_deadline_and_its_own_group`, `quit_does_not_wait_for_a_chat_send`, `ui_06_a_200_character_draft_draws_its_first_and_last_word_in_at_most_6_rows`, `ui_06_a_long_draft_draws_6_rows_and_counts_the_rest`, `paste_lands_at_the_caret_with_its_line_feeds`, `ui_19_ctrl_j_between_two_words_sends_one_message_with_one_line_feed`, `ui_19_a_paste_keeps_its_line_feeds`, `ui_20_typing_ac_then_left_then_b_gives_abc`, `ui_20_home_end_and_backspace_act_at_the_caret`, `ui_20_left_and_right_stop_at_the_ends`, `ui_20_the_cursor_sits_on_the_caret_cell`, `ui_20_draft_caret_maps_a_wrapped_draft`, `ui_13_enter_removes_a_zero_width_space_and_names_the_count`, `send_reads_back_through_the_transcript`, `ui_12_the_working_line_counts_the_seconds_since_the_send`, `ui_14_a_fresh_start_fills_the_history_from_the_transcript`, `ui_15_ctrl_u_clears_abc_and_up_brings_it_back`, `ui_15_an_empty_draft_is_left_and_stores_nothing`, `ui_15_a_draft_equal_to_the_newest_line_is_not_stored_twice`, `ui_11_a_scrolled_window_counts_the_newer_messages_below_it`, `ui_06_a_long_draft_leaves_three_transcript_rows`, `ui_11_page_up_to_the_limit_reaches_the_first_message`, `ui_11_a_short_scrolled_window_keeps_a_message_line`, `ui_11_a_five_row_window_shows_every_message_text_while_scrolling`, `ui_11_a_transcript_that_fits_does_not_scroll`, `ui_11_every_window_and_scroll_step_draws_a_message_text`, `ui_12_a_short_window_keeps_the_working_line`, `ui_12_a_four_and_five_row_window_keeps_the_working_line` |
| `identity.rs` | A bot's alias where the screen names it, a conversation's title on the chat page, the prompt that renames a conversation and the at-sign list that offers a bot's alias. | `id_a_bot_reads_by_its_alias_and_one_without_by_its_id`, `id_the_checkout_alias_map_names_a_bot_its_row_does_not`, `id_an_alias_outside_the_grammar_reads_as_the_id`, `id_the_bots_list_names_the_bot_by_its_alias`, `id_activity_and_inbox_rows_name_the_bot_by_its_alias`, `id_the_finished_run_notice_names_the_bot_by_its_alias`, `id_the_chat_title_and_a_reply_name_the_bot_by_its_alias`, `id_the_status_payload_reads_the_alias_keys`, `id_the_list_payload_reads_titles_and_the_alias`, `id_the_chat_title_names_the_conversation_title`, `id_the_menu_lists_a_conversation_by_its_id_and_title`, `id_a_title_is_made_safe_to_draw`, `id_long_and_wide_titles_draw_within_the_pane`, `id_the_rename_key_opens_a_prompt_and_enter_renames`, `id_esc_cancels_the_rename`, `id_a_refused_rename_shows_on_the_notice_row`, `id_a_landed_rename_reads_the_list_again`, `id_a_landed_transcript_reads_its_conversation_list_once`, `id_the_rename_stands_in_the_menu`, `id_the_rename_argv_passes_the_title_as_one_argument`, `id_the_at_list_offers_aliases_and_inserts_the_address`, `id_an_empty_at_list_offers_files_alone`, `id_a_draft_with_an_alias_address_draws_and_sends_unchanged`, `id_a_reply_from_an_addressed_bot_names_its_alias`, `id_routines_the_detail_head_and_the_ask_row_name_the_alias`, `id_a_list_read_for_a_title_fails_quietly_and_once`, `id_the_welcome_block_names_the_alias`, `id_a_changed_chat_closes_the_rename_and_renames_nothing`, `id_an_alias_equal_to_another_bots_id_reads_as_the_id`, `id_an_alias_two_bots_share_reads_as_each_id`, `id_the_trusted_aliases_are_built_when_a_read_lands`, `id_a_paste_fills_the_rename_prompt_as_one_line`, `id_a_narrow_prompt_keeps_the_typed_end_in_view`, `id_the_menu_cuts_a_long_title_after_the_id`, `id_a_menu_list_read_is_never_quiet`, `id_the_confirm_line_names_the_alias_and_the_id`, `id_the_card_names_the_alias` |
| `snapshot.rs` | Every row of a whole frame against the approved chat frame, at `80x24` and at `120x40`, and that each frame loads with the row count its size names. | `frame_c01_80x24` through `frame_c12_120x40`, a narrow and a wide test per heading, plus `chat_mockups_load_at_both_sizes` |
| `support.rs` | The states the frames are drawn from and the helpers that build them. It opens each payload by file name through `payload_path` and loads each frame through `expected`. | `NOW`, `now()`, `HELLO`, `hello()`, `payload_path`, `transcript`, `status_fixture`, `inbox_items`, `land`, `fail_chat`, `UNREADABLE`, `base`, `land_chat`, `CHAT_FRAMES`, `frame_state`, `draw_frame`, `expected` |
| `views.rs` | Every view of the app opens by its key and by its slash command, the menu-only views open by their slash commands, the bots list leaves a half-written draft unchanged, Esc closes the list and keeps the draft, caret and scroll, and Enter opens the picked bot. | `every_view_opens_by_its_key_and_its_slash_command`, `the_menu_only_views_open_by_their_slash_commands`, `the_bots_list_leaves_a_half_written_draft_unchanged`, `esc_closes_the_list_and_keeps_draft_caret_and_scroll`, `enter_opens_the_picked_bot` |

`flow.rs` keeps its own private helpers: `chat_state` starts from `base` with the transcript landed, `app_on_chat` builds an `App` on the chat page at `80x24`, `sent` runs the real `chat_send` against one fixture scenario and reduces its outcome, `assert_labels_drawn` checks every bound row of `keys::CHAT_ROWS` against the two footer lines, `wait_for_line` polls the fixture log and `kill_group_of` kills the process group a sleeping send leads.

The composer is one muted rule and under it one row for the mark and the draft. A body under nine rows keeps that row with no rule.

The six look tests in the crate root, one line each:

| Test | What it proves |
|---|---|
| `vr_09_the_dark_operator_turn_stands_on_the_band` | On the dark page the operator's turn stands on the `#373737` band across the pane's text width at 256 colours and truecolor, and mono drops the band. |
| `vr_09_a_reply_head_carries_its_time_and_name_above_the_text` | A reply's head row holds its clock time in the muted ink and the bot's name in the head ink above the text, and no facts line follows the text. |
| `vr_09_composer_mark_turns_bold_while_typing` | The composer's mark takes the typing weight while a draft is written and the resting weight when it is not. The composer draws no second rule and the one it has keeps one weight. |
| `vr_09_folded_ask_draws_from_16_body_rows` | The open question draws once, as the card at the foot of the page, and never as a line of its own above the composer. |
| `vr_09_newest_turn_meets_the_input_at_every_size` | A desktop transcript that fits reads from the top, two rows under the caption, while a narrow or short body keeps its newest turn above the composer and a filled desktop window keeps that same bottom edge. |
| `vr_09_a_desktop_window_that_cannot_hold_the_conversation_ends_on_its_last_row` | A desktop window that cannot hold the whole conversation ends on the newest turn's last text row, with its empty rows above its lines, and a scrolled window spends that last row on the jump marker. |

---

## 3. INPUTS

### Payload Fixtures

`payload_path(name)` joins the crate's `../fixtures/payloads/` folder with one file name, so a test opens the payload it names and never lists the folder. `parse_fixture` reads the bytes and parses them, and a missing or malformed file panics with its path.

| Fixture | Read by | What it holds |
|---|---|---|
| `../fixtures/payloads/status.json` | `status_fixture()` | The status payload `base` lands, so the page draws its bot count. |
| `../fixtures/payloads/inbox.json` | `inbox_items()` | The inbox payload `base` lands, so the page marks the inbox with its count. |
| `../fixtures/payloads/chat-empty.json` | `land_chat` | A conversation with no messages. |
| `../fixtures/payloads/chat-transcript.json` | `land_chat` | The loaded conversation the flow tests start from, two human lines each answered by a bot reply, so it ends on a bot reply. |
| `../fixtures/payloads/chat-sending.json` | `land_chat` | The same conversation with a human line still unanswered. |
| `../fixtures/payloads/chat-reply.json` | `land_chat` | The conversation with the reply to that line appended. |
| `../fixtures/payloads/chat-parked.json` | `land_chat` | The conversation whose reply parked as a needs-you item. |
| `../fixtures/payloads/chat-failed.json` | `land_chat` | The conversation whose reply reads `failed: executor exited 1`. |
| `../fixtures/payloads/chat-redacted.json` | `land_chat` | The conversation whose reply carries a `[redacted: release-token]` span. |
| `../fixtures/payloads/chat-unanswered.json` | `land_chat` | The conversation that ends on a human line nobody answered. |

### Chat Mockups

`expected(heading, size)` calls `super::common::frames::load_frame_in("chat-mockups.md", heading, size)`. That loader finds the `### <heading>` section, then the `**<size>**` line inside it, then the `text` fence under that line and pads every row to the declared width. `CHAT_FRAMES` names the headings, and `frame_state` builds the state each one is drawn from.

| Heading | State `frame_state` builds |
|---|---|
| `Chat, loading` | `base` with no chat read landed. |
| `Chat, empty` | `base` with `chat-empty.json` landed. |
| `Chat, loaded` | `base` with `chat-transcript.json` landed. |
| `Chat, composing` | The loaded state in `ChatMode::Typing` with a draft. |
| `Chat, sending` | `chat-sending.json` landed, `ChatMode::Typing` and `sending` set. |
| `Chat, reply arrived` | `base` with `chat-reply.json` landed. |
| `Chat, parked with its item id` | `base` with `chat-parked.json` landed. |
| `Chat, failed with its reason` | `chat-failed.json` landed and `last_error` set from `Source::ChatSend`. |
| `Chat, redacted reply` | `base` with `chat-redacted.json` landed. |
| `Chat, unanswered message` | `base` with `chat-unanswered.json` landed. |
| `Chat, stale with the rows kept` | A transcript landed at an older instant, then `fail_chat` with `UNREADABLE`. |
| `Chat, load error with no rows` | `base` with `fail_chat` and no rows. |

### Fixture Scenarios

`flow.rs` reaches the fake bots CLI through `fixture(name, scenario)`, which passes the scenario as `--fixture-scenario`. The scenario decides what a `chat --message` call does.

| Scenario | What the fake CLI does |
|---|---|
| `ok` | Appends the human line and a `fixture reply`, then exits 0. |
| `chat-park` | Appends a needs-you reply and exits 5. |
| `chat-fail` | Appends a failed reply and exits 1. |
| `chat-usage` | Exits 2 with `bots: chat: the message is empty`. |
| `chat-refuse-body-secret` | Exits 4 with `bots: body-secret`. |
| `chat-sleep` | Sleeps a minute before it answers. |
| `chat-slow` | Sleeps two seconds before it answers. |

---

## 4. VALIDATION

Run from the repository root.

```bash
cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --test chat
```

Expected result: every target prints a `test result: ok` line and cargo exits 0.

---

## 5. RELATED

- [`../README.md`](../README.md) the crate integration tests
- [`../common/README.md`](../common/README.md) the shared frame loader
- [`../fixtures/payloads/README.md`](../fixtures/payloads/README.md) the payload samples
- [`../../design/README.md`](../../design/README.md) the frame fixtures
