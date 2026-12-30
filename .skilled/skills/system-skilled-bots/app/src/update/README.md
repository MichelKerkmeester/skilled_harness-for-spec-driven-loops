---
title: "bots-tui src/update: the reducer that changes the screen state"
description: "Every change to the bots-ui screen state: the message entry, the key and action routing, the reads and their generations, the chat flows, the list moves, the answer panel and the shell actions."
trigger_phrases:
  - "bots-tui reducer"
  - "message to effect"
  - "key action routing and reads"
version: 1.0.5.0
---

# bots-tui src/update: the reducer that changes the screen state

---

## 1. OVERVIEW

`update/` owns every change to the screen state. `update(state, msg)` is the one entry the loop calls, `on_key` turns a press into the action the key table binds, `apply` routes an action to the file that owns it and `refresh` issues the reads a poll owes. The functions that ask the loop to act return `Effect` values, so no file starts a child process, reads a file or draws a cell.

The files split by area, so a contributor edits the file named for the flow being changed. `mod.rs` holds the entry points, the mouse and selection routes, `apply` and the readline edit. `answers.rs` holds the answer and verb replies, the stop of a run and the taking back of an answer, `chat.rs` the chat pane, `kept.rs` the reads of finished runs near the window and of the run behind an open question a read names, and how they land, `lists.rs` showing a bot and the next waiting question, `live.rs` the live view and the follow that reads a run's steps, `overlay.rs` the open question, `permissions.rs` the page of permissions and the page of another repository and `reads.rs` the reads and the identity filter. `shell.rs` holds the shell actions, palette and help, and `tabs.rs` holds the open-bot tab state, switching, closing and page snapshots. `test_support.rs` holds the fixtures the tests share, and `attention_tests.rs` holds the tests that take the operator to what needs them.

The folder names the drawing modules only to ask where a cell was drawn. The footer, the open-bot tab row, the bots panel and the page's own rows answer a pointer hit, and no drawing module calls back into this folder, so the direction stays one way. The crate modules this folder may name are `ids`, `model`, `keys`, `state`, `layout`, `text`, `style`, `clipboard`, `selection`, `components` and `screens`, as the import table in `tests/architecture.rs` has it. The same table allows only `ratatui::layout` from `ratatui`. `select_region` builds the body `Rect`, `press_cell` tests a cell against it and `plain_look` builds the style look the row hit tests and the scroll clamp measure with.

---

## 2. DIRECTORY TREE

```text
update/
├── mod.rs             # the entry points, the mouse routes, apply and the readline edit
├── answers.rs         # the answer and verb replies, the stop of a run and taking an answer back
├── chat.rs            # the chat actions, sends, searches, file list and editor reply
├── kept.rs            # the reads of finished runs near the window and of the run behind an open question a read names, and how they land
├── lists.rs           # showing a bot, the next waiting question and the card
├── live.rs            # the live view: opening, moving, folding, finding, stopping and the one follow
├── overlay.rs         # the open question's keys, paging and reply
├── permissions.rs     # the page of permissions and the page of another repository
├── reads.rs           # refresh, fetch replies, generations and identity
├── shell.rs           # the focus, the palette, the help panel, the health page, the grants and run reads and quit
├── tabs.rs            # open-bot tabs: open-or-focus, switch, close, snapshot and restore
├── test_support.rs    # fixtures the reducer tests share, under cfg(test)
├── attention_tests.rs # the keys and clicks that take the operator to what needs them, under cfg(test)
└── README.md
```

---

## 3. KEY FILES

| File | Key items |
|---|---|
| `mod.rs` | `update`, `mark_touched`, `on_tick`, `tick_exit_hint`, `on_resize`, `on_key`, `on_wheel`, `on_click`, `select_region`, `press_cell`, `open_at`, `select_rows`, `copy_selection`, `on_drag`, `on_multi_click`, `click_panel`, `click_chat`, `apply`, `plain_look`, `readline_edit`, `palette_on_paste` |
| `answers.rs` | `on_answered`, `send_verb`, `on_verb_sent`, `stop_run`, `take_back_newest`, `take_back_key`, `drops_after_take_back`, `take_back`, `on_took_back` |
| `chat.rs` | `scroll_lines`, `scroll_page`, `off_rest_lines`, `close_chat_lines`, `history_search_key`, `transcript_search_key`, `transcript_search_jump`, `viewer_key`, `toggle_all_tool_output`, `early_draft`, `chat_first_choice`, `start_bot`, `clear_transcript`, `choose_chat_bot`, `choose_conversation`, `draft_failed_run`, `on_chat_action`, `removed_notice`, `on_chat_sent`, `draft_for_send`, `take_sent_draft`, `start_chat_send`, `restore_failed_text`, `file_list_key`, `EDITOR_UNSET`, `on_editor_done`, `restore_queued_text`, `add_send_note`, `list_conversations`, `on_conversations_listed`, `list_owed_conversations`, `open_rename`, `rename_key`, `on_renamed`, `keep_chips_whole`, `chat_on_paste` |
| `kept.rs` | `wanted_kept`, `settle_kept`, `on_kept_steps`, `on_kept_ended` |
| `lists.rs` | `open_next_waiting`, `wait_for_questions`, `settle_owed_question`, `open_shown_question`, `rest_waiting`, `leave_sheets`, `open_card`, `edit_bot`, `on_bot_edited`, `show_bot`, `show_bot_step`, `enter_page`, `refresh_now` |
| `live.rs` | `open`, `close`, `on_action`, `on_wheel`, `on_click`, `on_steps`, `on_ended`, `on_page_read`, `settle`, `live_find_key`, `find_paste` |
| `overlay.rs` | `open_question`, `close_prompt`, `answer_with`, `keep_typed_answer`, `stash_answer_draft`, `on_overlay_action`, `scroll_question`, `click_answer`, `read_change_again`, `overlay_on_paste`, `on_card_verb`, `overlay_on_answered`, `card_tick`, `reconcile_overlay`, `card_run_shown`, `reveal_card`, `resize_question`, `place_question`, `follows_card` |
| `permissions.rs` | `open`, `open_elsewhere`, `close`, `refresh`, `on_action`, `on_wheel`, `on_click`, `on_listed`, `on_taken` |
| `reads.rs` | `refresh`, `away`, `merge_refresh`, `on_fetched`, `RowsSnapshot`, `rows_snapshot`, `rows_changed`, `seed_history`, `generation_of`, `set_in_flight`, `store_read`, `mark_read_failed`, `issue_fetch`, `issue_chat_fetch`, `keep_answered_rows`, `trim_slash`, `own_identity`, `scoped`, `learn_identity`, `keep_own_rows` |
| `tabs.rs` | `open_or_focus`, `open_shown_tab`, `step`, `close_active`, `close_tab`, `reconcile` |
| `shell.rs` | `arm_first_row`, `scroll_help`, `on_shell_action`, `issue_grants_fetch`, `on_grants_listed`, `on_run_shown` |
| `test_support.rs` | `item`, `inbox_read`, `unchanged`, `overlay`, `activity_row`, `status_payload`, `inbox_payload`, `activity_payload`, `deliver`, `phase_of`, `answers` |
| `attention_tests.rs` | `alt_n_lands_on_the_next_waiting_bots_card`, `a_landed_card_answer_leaves_a_receipt_and_keeps_the_bot`, `the_bots_column_sorts_by_attention`, `a_click_or_alt_j_k_selects_a_bot`, `an_unseen_run_counts_on_the_activity_tab_until_its_bot_is_shown`, `the_footer_leads_with_the_cards_action`, `the_finish_line_draws_on_the_chat_tab`, `a_finished_send_holds_its_window_once`, `a_finished_send_is_named_once_when_the_read_lands_late`, `a_send_leaves_another_run_of_its_bot_to_finish_on_its_own`, `alt_j_keeps_its_order_across_a_status_read`, `alt_j_walks_past_an_unseen_bot_without_skipping`, `alt_n_keeps_a_half_typed_answer`, `the_menu_lists_each_waiting_item_oldest_first`, `a_menu_answer_lands_where_alt_n_would`, `a_question_word_never_arms_its_answer`, `a_failed_row_becomes_an_unsent_chat_draft`, `the_shown_bots_failed_run_becomes_a_draft_from_another_tab`, `the_failure_draft_sets_a_typed_draft_aside`, `focus_a_run_that_lands_unfocused_stays_unseen_until_focus_returns`, `focus_unknown_and_focused_mark_the_shown_run_at_once`, `a_bot_with_two_questions_ranks_by_its_oldest`, `after_an_answer_the_bots_next_question_waits_to_be_asked_for`, `a_failed_runs_detail_asks_why_that_run_failed`, `the_next_question_opens_from_every_sheet`, `health_and_the_list_name_the_same_bots_in_the_same_order` |

`mod.rs` declares the ten shipped modules and imports the helpers its entry points call. `test_support.rs` and `attention_tests.rs` sit behind `#[cfg(test)]`, so the import table reads them as test code and never as shipped modules.

### The entry points

`update` matches one `Msg` and returns the effects it asks for. A key press clears the selection on a move, a confirmation or a typed character, then gives the key to an open file list, transcript search, history search or viewer before anything else, then lets a start-up draft take a character, then resolves the action through `on_key`. A tab change clears the selection again. A wheel step scrolls the viewer, the open panel or the active pane, a press arms the button or the cell under it, a release copies the drag's selection or else clicks what the press armed, a click runs a footer key or selects a tab or row and a paste reaches the open search, the prompt, the menu or the chat draft in that order. A resize stores the size and re-clamps the scroll, a tick sets the clock and refreshes when the poll is due and a landed fetch is stored before the first status read chooses a chat bot.

`mark_touched` ends the quiet wait on a key, a paste or a landed write and pulls the next poll in to five seconds, or to now when `away` says that nobody touched the screen for five minutes. It stores the time in `touched_at`. `on_tick` clears an expired exit hint, sets `state.now` and calls `refresh` at `next_poll_at`. `tick_exit_hint` keeps the hint for `EXIT_HINT_MS` from the tick before the press.

`on_key` resolves the press against `context_stack` and `cond`. A modified `Enter` that binds nowhere else runs as `Enter`, so a chat draft's newline key is the only difference. Any key but an exit key clears the hint first, because only a second exit press may quit. Three guards stand before the table. For one second after an answer was taken back, `drops_after_take_back` drops another Ctrl key. While the operator is asked whether a run must stop, `stop_key` lets `Enter` stop it, `Esc` keep it and a second `Ctrl+C` leave the app while the run goes on. On the page any other key closes that question and does its usual job, and `settle_stop` takes the question away once the run ended or another bot is shown. While the first read of the questions is out and one was asked for, `held_key` holds every key but the few it names. `apply` routes one action: the shell actions, the close chain, the open question's keys, the page's and the message box's own actions, the steps view, the pages of permissions and of another repository and the detail keys.

The mouse lives here too. `on_press` arms what the left button went down on and `on_release` hands it to `on_click` only when it comes up on the same button, cell, tab or line of the bots panel. `on_click` runs a footer key hint, selects a tab or a list row, opens a prompt row, or focuses and positions the chat composer. A click on a row under `Elsewhere` in the bots panel opens the page of that repository through `permissions::open_elsewhere`, also beside an open card. `open_at` opens an `http` or `https` link under a modified click. `copy_selection` returns no effect for an empty selection or one that is only blanks.

`readline_edit` applies one word move, word delete, delete to end or put back to a text and its caret, and keeps what the word delete before the caret and the delete to end removed in `killed`. The chat draft and the prompt's typed line share it, so both follow one editing rule.

### The reads

`refresh` issues a read for every surface that is due and not already in flight. While `identity_pending` holds it reads the status surface alone, because no other read can be filtered to this checkout yet. Otherwise it reads the inbox, Activity on every tab because the shared status row reports it, the status surface, the board and the timeline and transcript of the shown bot. The poll also reads the grants when they are due. An open permissions page is read again. `merge_refresh` turns those into one `FetchRefresh` when the inbox and at least one other read are due, and its `page` names the bot and the conversation. The call sets `next_poll_at` five seconds on, ten after a quiet poll or thirty after a quiet poll of a screen that was left alone with no send out, and marks the screen quiet.

`on_fetched` drops a reply whose generation is not the surface's newest, clears the in-flight flag, remembers the selected text and stores the reply. A read that moves other text under the selection clears it, so a later release copies nothing stale.

`on_read` keeps the transcript window where it was when a chat read lands above it. It stores the payload, seeds the chat history from the conversation's own human lines, sets or clears the read's status line, keeps the answered marks and their rows, learns the own identity from a status read, drops every foreign row and counts the open items once the inbox rows are final. A read that finds new rows ends the quiet wait. A failed read keeps the surface's rows, stores the composed line and draws its words on the status row. The selection reconciles after every read that holds a list, the overlay after an inbox read and a status read reconciles both lists.

Generations keep a slow reply from landing on a newer state. `issue_fetch` increments a surface's generation and marks it in flight unless a fetch is already out, and `issue_chat_fetch` reads a named conversation through `FetchConversation` or the bot's own through `Fetch`. `own_identity` matches a status bot row's path to the `--repo` checkout, and `trim_slash` makes two spellings of one path compare equal. `learn_identity` reads the own identity and the foreign needs-you items, and `keep_own_rows` drops every status row, activity row and inbox item that belongs to another identity.

### The chat actions

`on_chat_action` keeps every chip of a draft whole around the action it runs. The crate-visible `chat_action` then works by mode. At rest the arrows move the transcript window one line and the page keys one window, and both count from the line the window at rest really ends on: a page keeps one line of the text in view, and neither key nor the wheel comes to rest on the lines a turn too tall for the window left under it, which the whole-transcript viewer owns. A transcript search jump is the one scroll that rests there, because the reader named that line. `Enter` focuses the composer, and a letter typed on the page focuses it and starts the message. While typing, the keys insert and delete at the caret, move by word or by line, stash and recall the draft, step through the sent lines, open the file list, hand the draft to the editor, send it or queue it behind a send.

A send cleans the draft before it leaves. `draft_for_send` strips the hidden characters, expands each chip to its whole paste and returns the trimmed text with the count it removed, and a removal draws the notice `removed_notice` writes. `take_sent_draft` empties the draft and keeps the line as the newest history entry once. `start_chat_send` records the send in flight and returns `ChatSendTo` for a named conversation or `ChatSend` for the bot's own. While it is out, the sent line carries `sending…` at the right end of its last row, or on a row of its own at the right edge where the text leaves no room. A line queued behind a send waits for that send to return, and only one line waits at a time.

`toggle_all_tool_output` opens the output of every group and command on the page while any stands folded, or folds them all when all stand open. It keeps the row at the top of the window in place, and a thought is left alone because a click folds it. A page with no group or command does nothing.

`on_chat_sent` ends the send and reads the transcript again when a message was appended to the bot on screen. A code of 0, 5 or 6 needs no note, because the line is saved, and a warning becomes the status line: a code of 5 or 6 names it `Source::ChatWaiting`, since that line waits rather than fails, and any other code names it `Source::ChatSend`. A send that lands with no warning clears either of those lines, so a waiting notice goes when the next send lands clean, while a removal notice stays for its own send's count. Any other code puts the queued line and the sent text back in front of the draft. A held line and a sent line each return only to their own bot and conversation, because the send's reply names the conversation it was written in. `restore_failed_text` prepends the text and closes the file list, because its `@` no longer stands where it opened. `restore_queued_text` puts a held line back only on its own bot and conversation, and otherwise leaves a note naming the bot it was not sent to. The notice for removed hidden characters outlives its own send's reply, so its count stays readable.

The searches and the viewer take their keys before the table. `history_search_key` edits a reverse history query and previews the match, `transcript_search_key` edits a transcript query then steps through its matches and `viewer_key` scrolls the full-screen transcript. `file_list_key` narrows the file list, closes it on a space and replaces the `@` and its text with the highlighted path only while that `@` still stands before the caret. `on_editor_done` puts the edited file back as the draft, drops the one line feed an editor adds and clears the paste chips it expanded. `chat_on_paste` inserts a paste at the caret, reads a carriage return pair as one line feed and turns a paste over ten lines into one chip naming its line count.

The conversation list is read once at a time. `list_conversations` issues the read, and `on_conversations_listed` keeps a list only when it belongs to the bot still chosen. `list_owed_conversations` runs when a transcript read lands and reads the list when it was never read for the chosen bot, or when it lacks a conversation that now has messages, so the pane's title names the conversation after the screen opens, after a pick and after a new conversation's first send, while an empty conversation asks for nothing on every poll. That read is quiet: a failure of it draws no line, and it is asked once per bot, conversation and message count, so a list that keeps failing is not read on every poll.

The menu's `rename` entry opens the rename prompt through `open_rename`, on the bot page at rest with a bot chosen. `rename_key` takes the keys while it is open: characters fill it, `Backspace` takes the last one, `Enter` returns `Effect::RenameConversation` with the title as typed and `Esc` or `Ctrl+C` closes it, while the exit, redraw and suspend keys pass to the table. `on_renamed` toasts a landed rename and reads the list again, and puts a refusal's line on the status line as `Source::Rename`, which the bot page draws on its notice row.

### Showing a bot

`show_bot` shows a bot on the page and keeps the page the shown bot leaves behind for its tab. `show_bot_step` moves to the next or previous bot in the order the panel draws and wraps. While the panel holds the keys the page is a preview, so walking the panel opens no tab.

`enter_page` answers `Enter` on a bot in the panel. It opens the card of that bot's oldest question when one waits, else it puts the keys in the message box. `open_next_waiting` walks the waiting questions, oldest first. While the first read of them is out, `wait_for_questions` remembers the press and `settle_owed_question` opens the question once the read lands.

`edit_bot` opens the shown bot's file in the editor, and a `pause` or `resume` entry of the command menu opens the confirm line of that verb. `refresh_now` reads everything again.

### The answer panel

`open_question` opens the card of one listed question and reads the change its run left behind. The card itself is the model in `state/card.rs`, which decides what a key does, and this file runs what it answers. Up and Down move a mark over the answers and choose nothing. A number, `Enter` on a marked answer or a click on an answer chooses it and sends nothing, and the chosen answer or own words stand on the send line first. `Enter` or a click on `Send` sends what is chosen, or shows the next part while the operator did not read to the end. `Esc` goes one step back.

`keep_typed_answer` keeps the words for their item when the card closes, so opening it again finds them. `overlay_on_paste` puts a paste into the words, and a card that opened by itself gives the paste to the message box. `overlay_on_answered` closes the card on an answer that landed and names one that failed after its card was left. `reconcile_overlay` brings the card in line with the newest read and `card_tick` lets a question run out without a key.

### The live view

`open` starts the view on the shown bot's newest run or on the run named, and remembers the question it was opened from. Closing the view by a key brings that card back with nothing chosen. `settle` runs after every message: an open question closes the view, one follow at most reads the run that is wanted and every step gets its rows.

`on_steps` takes the records of the follow that is out and drops those of an older one. A follow that broke goes on from the record after the last one, once per page read. While a view is held no step that arrives moves a row in the window, and a run that starts since is named and not opened. While the view asks whether the run must stop, only `Enter` and `Esc` answer. With the view closed the follow goes on for the page while the shown bot works.

### The shell and the writes

`on_shell_action` owns the palette, the help panel and the health page, which opens on `OpenHealth` without a read and shares the help panel's scroll keys and close. The open-bot tab actions open or focus a tab, switch tabs restoring each bot's page snapshot, and close a tab focusing the right neighbour or else the left before it refreshes. The help panel and the health page scroll by a row or a page and stop at their last page. A focus report sets the state's focus and returns no effect, and the `note_seen` the reducer runs after every message reads it. The palette arms its first row on the first arrow, resets that arming when its filter changes and runs the entry the filter holds. A verb entry waits on its confirm line, a key entry runs the action it names, the bot entry opens the chosen bot on its page, the print entry writes the conversation on exit. A confirm line sends only when the frame shows it whole. `Close` clears the palette and the help panel first, then the prompt and then the chat pane.

`answers.rs` takes the two writes. `on_answered` removes the pending answer, draws a warning or clears its own line, records the outcome word the answered row draws and hands the reply to the open panel. `send_verb` marks one operator verb pending and returns its effect. `on_verb_sent` removes that pending entry, draws a refusal or reads again on a landed verb.

---

## 4. BOUNDARIES

| Boundary | Rule |
|---|---|
| Drawing | No file draws a cell. The entry points change the state and some return effects, and the frame draws the result. |
| Imports | The crate modules this folder may name are `ids`, `model`, `keys`, `state`, `layout`, `text`, `style`, `clipboard`, `selection`, `components` and `screens`, and `tests/architecture.rs` holds that row. From `ratatui` it takes only `layout::Rect` and `layout::Position`. |
| Direction | This folder reads `state`, `layout`, `components` and `screens`, and none of them calls it. The drawing modules answer a pointer hit and never drive a change. |
| Child processes | No file builds a `Command` or spawns a child. Every read and write leaves as an `Effect`, and a worker in `data.rs` hands it to `cli/`, which runs the child. |
| State ownership | `state/` holds the fields and the read-only questions. This folder changes them and owns every transition between them. |
| Time | The folder reads `state.now` and never the machine's clock. `on_tick` is the one place a new time enters. |
| Look | `plain_look` builds the look the row hit tests and the scroll clamp measure with, and it names the style sheet rather than a colour or a glyph. |
| Test code | `test_support.rs` and `attention_tests.rs` are declared under `#[cfg(test)]`, so the import table and the shipped build never read their fixtures or their tests. |

---

## 5. VALIDATION

Run from the repository root.

```bash
cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --lib
cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test architecture
cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test answer_flow
cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test chat
```

The first command runs the `mod tests` blocks in `mod.rs`, `answers.rs`, `chat.rs`, `lists.rs`, `overlay.rs`, `reads.rs` and `shell.rs`, and the tests in `attention_tests.rs`, with the rest of the crate's unit tests. The second runs the import table this folder must keep. The third drives the answer panel through the fake CLI. The fourth drives the chat flows and the frames they draw. Expected result: each target prints a `test result: ok` line and cargo exits 0.

---

## 6. RELATED

- [`../README.md`](../README.md) the modules of the bots-ui binary
- [`../state/README.md`](../state/README.md) the screen state this folder changes
- [`../keys/README.md`](../keys/README.md) the key table a press resolves against
- [`../layout/README.md`](../layout/README.md) the geometry the scroll clamp measures with
- [`../cli/README.md`](../cli/README.md) the child processes the effects reach
- [`../../README.md`](../../README.md) the crate: build, run, keys and exit codes
- [`../../tests/README.md`](../../tests/README.md) the integration tests
