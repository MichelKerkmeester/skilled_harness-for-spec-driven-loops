---
title: "bots-tui src/state: the screen state and the questions the screen asks of it"
description: "The screen state and the read-only questions the reducer and the frame ask of it: the remote payloads, the pane views, the chat view, the panels, the status line and the selection."
trigger_phrases:
  - "bots-tui screen state"
  - "remote payload and pane view"
  - "state questions for the reducer and the frame"
version: 1.0.5.0
---

# bots-tui src/state: the screen state and the questions the screen asks of it

---

## 1. OVERVIEW

`state/` owns the screen state and every question the rest of the binary asks of it. `mod.rs` holds `State` with the fields the loop hands in and the view draws: the tick clock and the reader's zone, the terminal size, one remote payload per surface, the chat view, the open overlay, the palette, the help panel, the status line and the selection. The other files group the types and the read-only questions by area, so a caller reaches `state::chat_bots` or `state::run_standing` without knowing which file holds it.

Nothing in the folder draws a cell, starts a child process or changes a terminal mode. A function here takes the state or a payload and returns a value, a key or a line list. `update/` changes the state, `layout/` measures with it and `components/` and `screens/` draw it. The one exception is `history_preview`, which writes the match a reverse search shows into the draft and is crate-visible only.

The folder holds no look. It names no colour, weight, border or glyph, and the sizes it compares with come from `style::metrics`. The crate modules this folder may name are `ids`, `model`, `keys`, `text`, `style` and `clipboard`, as the import table in `tests/architecture.rs` has it. `style` is read for `metrics`. `clipboard` is read for the `Copied` message. The same table allows this folder only `ratatui::layout`, for the `Rect` a selection keeps, and the folder measures text with `unicode_width`. `chat.rs` reads a refusal with `serde_json`.

---

## 2. DIRECTORY TREE

```text
state/
├── mod.rs      # the state, the remote payload and the pane view
├── attention.rs # the waiting items, the attention order of the bots and the unseen runs
├── card.rs     # the open question as a model: its answers, what was read, the mark the arrows move, what is chosen and what Enter sends
├── chat.rs     # the chat view, searches, held asks and notices
├── context.rs  # the key context stack, the conditions a row reads and the exit hint
├── health.rs   # the health page's scroll, the rows it draws from the status read and one run's detail rows
├── help.rs     # the help panel's groups, title and rows
├── identity.rs # a bot's alias, a conversation's title and the rename prompt
├── kept.rs     # the steps of finished runs kept per run beside the live store
├── live.rs     # the steps of one run as they arrive and the place the live view holds in them
├── messages.rs # the messages, the effects and the replies
├── overlay.rs  # the answer panel's data, rows and grant expiry
├── palette.rs  # the command menu and its entries
├── permissions.rs # the page of standing permissions and the page of another repository
├── pointer.rs  # the buttons by name and what the left button went down on
├── status.rs   # the status line, outcome marks, toasts and counts
├── tabs.rs     # the ordered open-bot tabs, active id and per-bot page snapshots
├── timeline.rs # the bot page timeline view and its rows
└── README.md
```

---

## 3. KEY FILES

| File | Key items |
|---|---|
| `mod.rs` | `PaneState`, `Remote`, `Size`, `State`, `Focus`, `Selection`, `RowCount`, `utc`, `start_state`, `Remote::pane_state`, `State::identity_pending`, `State::too_small`, `State::body_rows`, `State::list_shown`, `State::has_bots`, `State::title_row` |
| `attention.rs` | `waiting_items`, `next_needs_you`, `bot_working`, `working_row`, `quiet_for`, `QUIET_MS`, `run_failed`, `BotMark`, `bot_mark`, `unseen`, `unseen_count`, `shown_bot`, `baseline_seen`, `note_seen`, `bots_by_attention`, `step_bot`, `step_order`, `failed_runs`, `failed_draft` |
| `card.rs` | `Card`, `Facts`, `Ask`, `Sort`, `Answer`, `Gate`, `Title`, `Deadline`, `LastLine`, `Opening`, `Enter`, `Esc`, `Arrows`, `Reply`, `Scope`, `After`, `Found`, `Ended`, `Room` |
| `chat.rs` | `ChatSending`, `ChatQueued`, `FileList`, `ChatView`, `ChatMode`, `HistorySearch`, `TranscriptSearch`, `HELD_REASONS`, `FILE_LIST_MAX`, `NoticeKey`, `print_text`, `chat_bots`, `history_matches`, `chat_queued_line`, `file_list_filter`, `file_list_matches`, `file_list_passes`, `refusal_of`, `refusal_words`, `chat_held`, `chat_held_step_words`, `notice_key_label`, `chat_unanswered`, `letters_are_text`, `ChatView::sending_to_chosen` |
| `context.rs` | `ExitHint`, `EXIT_HINT_MS`, `exit_hint_text`, `context_stack`, `cond`, `chat_fields_open` |
| `health.rs` | `Health`, `Settings`, `HealthRow`, `RunRead`, `CALM_LINE`, `health_rows`, `settings_rows`, `run_rows` |
| `help.rs` | `Help`, `help_groups`, `help_lines`, `help_key_rows` |
| `identity.rs` | `RenamePrompt`, `trusted_aliases`, `rebuild_aliases`, `bot_alias`, `bot_name`, `bot_name_with_id`, `conversation_title`, `shown_title` |
| `kept.rs` | `KeptRun`, `KeptRuns`, `RUNS_KEPT` | The steps of finished runs kept per run beside the live store. |
| `live.rs` | `STEPS_KEPT`, `StepStore`, `ReaderState`, `RunStep`, `Usage`, `LiveView`, `LiveFind`, `FindRestore`, `Place`, `StepRows`, `Fold`, `StepLine`, `StepLineKind`, `newest_run`, `working_run`, `newer_run`, `step_count`, `step_place`, `live_matches`, `step_text` |
| `messages.rs` | `Msg`, `Read`, `Payload`, `AnswerOk`, `ReadError`, `AnswerError`, `ChatOk`, `ChatError`, `FailKind`, `Effect`, `Scope`, `Verb`, `Verb::word` |
| `overlay.rs` | `Overlay`, `OverlayView`, `Phase`, `Sent`, `Given`, `TakeBackOffer`, `State::take_back_offer`, `State::permission_kept`, `State::card_facts`, `State::note_read`, `State::was_read`, `State::card_answer`, `bypass_expiry` |
| `palette.rs` | `Palette`, `Palette::confirming`, `Command`, `MenuEntry`, `Command::name`, `menu_bot`, `palette_listed`, `palette_armed`, `expired_count`, `initials_at`, `pass_offer`, `PASS_HOURS` |
| `permissions.rs` | `PermissionsPage`, `TakenBack`, `Listed`, `ElsewherePage`, `Folder`, `is_active`, `is_pass`, `at_work_on`, `waiting_there`, `commands` |
| `pointer.rs` | `Button`, `Armed` |
| `status.rs` | `FINISHED_MS`, `Finished`, `Announced`, `Toast`, `TOAST_MS`, `StatusLine`, `Source`, `Outcome`, `AnsweredRow`, `LastSaid`, `is_notice`, `read_failure_text`, `open_count`, `bot_count`, `working_count`, `finished_run`, `spinner_moving`, `first_run` |

`mod.rs` declares the seventeen modules and re-exports what the rest of the crate names. `card`, `kept`, `permissions` and `status` are public modules. The other thirteen are private and reached through their re-exports. The reducer names `state::status::Toast`. The helpers another folder calls stay `pub(crate)`: `utc`, `history_preview`, `detail_open`, `newest_run`, `working_run`, `palette_keys`, `ask_run_id`, `ask_steps_held` and `item_run_id`. The helpers only this folder calls are `pub(super)`, among them `stack_of`, `stack_with`, `help_stack`, `cond_with`, `help_labels`, `palette_needle`, `entry_at_word_start` and `entry_inside_word`, and `mod.rs` re-exports `stack_of`, `help_stack` and `cond_with` privately.

### The state, the remote payload and the pane view

`State` separates what came back from what is on screen. A `Remote<T>` holds the payload of the last good read, the tick time it landed, the composed line of the last failure, whether a fetch is out and the generation of the newest fetch. `Remote::pane_state` derives `Loading`, `Error`, `Stale`, `Empty` or `Rows` from those fields, so a pane never stores the state it draws. `RowCount` gives a payload the row count that tells `Empty` from `Rows`, and it is implemented for `Vec<T>`, `StatusPayload` and `Transcript`.

`Size` holds the terminal's columns and rows, and `Selection` holds the cell a drag began on, the cell it reached and the body it stays inside.

`State::default` reads no clock, holds no payload and reads UTC, so a test starts from a known screen. `start_state(checkout)` opens on the page and sets `start_on_chat`, so the first status read chooses a bot and focuses the composer. The questions on `State` read the size and the payload: `identity_pending` reports a named checkout with no status read yet, `too_small` compares the size with `MIN_COLS` and `MIN_ROWS`, `body_rows` takes `CHROME_ROWS` and a titled frame's rule off the terminal, `list_shown` reports whether the bots list is open in the place of the input, `title_row` whether each pane takes a row under the header line, and `has_bots` whether a status read names a bot for the list to show.

### The chat view

`ChatView` keeps the page's chat across bot changes: the chosen bot and conversation, the mode, the draft and its caret, the saved draft, the killed text, the stash, the paste chips, the sent history, the transcript scroll, the send in flight, the queued line, the listed conversations, whether a listing is out and whether highlighting is off. `ChatMode` is `Main` or `Typing`.

The questions read that view. `chat_bots` lists the bots the checkout defines, or every bot row of the status read, sorted and without repeats. `history_matches` walks the sent lines newest first, `file_list_filter` reads the text between the `@` and the caret and `file_list_matches` narrows the listing to `FILE_LIST_MAX` rows. `print_text` renders the transcript as plain text when the menu's print command ran, with every control character masked except a tab.

A refusal is read once. `refusal_of` pulls the reason and detail out of the JSON object the runtime prints and `refusal_words` turns them into one sentence with a next step when the reason has one. `chat_held` reports the refusals no typed line can fix and `notice_key_label` names the resend or retry key in the mode the chat is in. `chat_unanswered` reports a human message with no bot reply after it, and the newest human message does not count while its send is out.

### The key questions and the exit hint

`context_stack` returns the contexts the key table resolves against, front first. `stack_of` orders them: the too-small screen alone, then an open question as `Card` over `Overlay`, the palette, the help panel, the health page, the live view, the page of permissions, the page of another repository, the detail page and finally the zone's contexts: typing or picking stands in `Composer`, and at rest the panel adds `Panel` and the page `Page`, each over `Main`.

`cond` returns the `Cond` facts a row reads. It covers the focused zone, the card and the prompt's phase and the chat draft, and it gates the chat facts on no overlay and no palette holding the keys. `detail_open` counts the conversation's fields panel as the open detail, and `chat_fields_open` asks for that docked fields panel.

`exit_hint_text` draws the hint at a row width. A queued line is named first because the quit abandons it, then an unsent draft or stash and the short form stands when the long one does not fit the width.

### The steps and the live view

`StepStore` holds the steps of one bot's run and stands apart from the view, because the steps are also read while the view is closed. `add` cleans every text of a record and merges a later record of the same step into the first one, so a running step becomes the finished one in its place. The letters of `add` join the text of a thought or an answer, or the output of a command at work, and the finished step replaces them. A command that printed more than its live lines hold gets the row `MORE_CAME` of `text/words.rs`. The store keeps the newest `STEPS_KEPT` (2,000) steps and counts the ones that left.

`LiveView` is present while the view is open. `Place` says whether the view follows the newest step or stands still at one row, and `open` names the steps that differ from `open_all`. `LiveFind` keeps the text of a find, the match last gone to and the view as it was, which closing the find gives back. `live_over` says whether the run is over, `live_question` names the question it ended on and `step_text` is all that `c` copies.

### The panels, the rows and the status line

`Health` keeps the health page's scroll and whether `i` shows the ids, which is off each time the page opens. `health_rows` builds the page from the status read: every bot under `Needs you` and `Failed` in the bots list and every other bot with a setup fault, with the marks and the order of that list. The first row under a bot is the cause, then the next run, then the faults and the fix command as a row of its own. A line per listener that is down follows, or `CALM_LINE` when nothing needs a look. A read that has not landed, a failed first read and an older read behind a failed one each draw a line that says so. Every payload string passes through `printable` there, once.

`Focus` is `Unknown` until the terminal reports focus, then `Focused` or `Unfocused`. `note_seen` marks the shown bot's run seen only while the focus is not `Unfocused`, so a run that lands while the screen is unfocused stays unseen until the focus comes back.

`Sent` is an answer on its way and `Given` the newest one that landed. `take_back_offer` names the answer `Ctrl+X` takes back now: for ten seconds the newest one given from this window, whatever bot is shown, and after them the newest one of the shown bot until its run starts. `permission_kept` says whether the permission given with it stands.

`Overlay` captures the item id, its options and the item as it stood on open, and `Phase` is `Idle`, `Typing`, `Sending` or `Gone`. `OverlayView` keeps the first shown line, the killed text, the answers on their way, the newest one given and the cards that were left with their choice and their words. The answers of a card and what each key does to it are `card.rs`'s. `card_facts` gives a card what it is built from, `card_answer` names the answer it holds and `bypass_expiry` is the end of a permission given now.

`Palette` keeps the filter, the selected entry, the scroll, the confirm the menu waits on and whether a move armed the first row. `palette_listed` builds the entries where the menu opened, ranks names that start with the typed letters first, then names that hold them, then detail matches, and leaves out the keys that open the menu or exit. `palette_armed` reports whether `Enter` runs a row. `pass_offer` names the bot and the question that `no questions` answers, or nothing. It is offered for the oldest open approval of the shown bot, never for paying, sending, merging, deploying or credentials. `Help` holds the panel's scroll, `help_groups` builds the groups its opening context and its modes draw, and `help_lines` wraps each key with its description.


`identity.rs` owns the names the screen draws. `trusted_aliases` reads each bot's alias from its status row, else the checkout's alias map, and keeps only an alias of 1 to 32 lowercase letters, digits and dashes that is no listed bot's id and that no other listed bot carries, so other runtime text never draws as a name and a drawn name always leads to its bot. `rebuild_aliases` stores that map on `State::aliases` after every read once the status rows are final, and `bot_alias` is one lookup in it. `bot_name` is the alias or the id, `bot_name_with_id` is `<alias> (<id>)` or the id, `conversation_title` reads a conversation's title from the last list read of its bot through `text::title_line`, and `shown_title` is the title of the conversation the bot page shows. `RenamePrompt` is the open rename prompt: the bot, the named conversation or none, and the title typed so far. `chat.rs` offers each bot's alias and id as `@<name>` rows ahead of the files once a letter follows the at-sign.

`status.rs` owns what the status bar and the header line count. `Source` names the call a line came from and `StatusLine` holds it, and `is_notice` reads that source to tell a line that reports no failure: `ChatWaiting` marks a send whose line waits behind a busy bot, so the words the CLI writes there never decide it, and `ChatSend` marks a removal notice by its own fixed wording. `Toast` ages out after `TOAST_MS` and `Finished` after `FINISHED_MS`. `Announced` holds the run a chat send named, so a later Activity read does not name that run again. `AnsweredRow` marks an answered item with its outcome and the inbox generation. `finished_run` compares two activity reads by bot and run id and reports a run that went from working to done or failed, with a failure leading. `open_count`, `bot_count` and `working_count` count the rows the header line and the pane titles show, while the status bar counts only the runs that just finished, `spinner_moving` is true while a chat send is out and `first_run` is a status read that names no bot.

---

## 4. BOUNDARIES

| Boundary | Rule |
|---|---|
| Drawing | No file draws a cell, names a widget or takes a `Frame`. A function returns a value, a key or a line list. |
| Style | The folder names no colour, weight, border or glyph. `style::metrics` gives it the sizes it compares with. |
| Imports | The crate modules this folder may name are `ids`, `model`, `keys`, `text`, `style` and `clipboard`, and `tests/architecture.rs` holds that row. `style` supplies `metrics`. From `ratatui` it takes only `layout::Rect`. |
| Direction | `update/`, `layout/`, `components/` and `screens/` read this folder, and it reads none of them. The state is the base both the reducer and the frame share. |
| Mutation | Every function reads the state and returns a value, except `history_preview`, which writes the previewed history line into the draft. |
| Payloads | `messages.rs` holds the wire payload variants and the reply types. Parsing a payload belongs to `cli/`, and storing one belongs to `update/`. |
| Ownership | The fields and the derived states belong here. The transitions belong to `update/`, and the colours, glyphs and cells belong to `style/`, `components/` and `screens/`. |

`update/` imports the types this folder defines and calls its helpers to read a list, a label or a context stack. `layout/` reads this folder's rows, labels and panel lists and measures them into rectangles, so the reducer and the frame page and draw from one measurement.

---

## 5. VALIDATION

Run from the repository root.

```bash
cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --lib
cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test architecture
cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test answer_flow
cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test panes
```

The first command runs the `mod tests` block in `overlay.rs` with the rest of the crate's unit tests. The second runs the import table this folder must keep. The third drives the answer panel and the inbox it answers through the fake CLI. The fourth builds states and draws the pane bodies that read them. Expected result: each target prints a `test result: ok` line and cargo exits 0.

---

## 6. RELATED

- [`../README.md`](../README.md) the modules of the bots-ui binary
- [`../update/README.md`](../update/README.md) the reducer that changes this state
- [`../keys/README.md`](../keys/README.md) the key table the context stack resolves against
- [`../layout/README.md`](../layout/README.md) the geometry the frame measures from this state
- [`../text/README.md`](../text/README.md) the string helpers this folder calls
- [`../../README.md`](../../README.md) the crate: build, run, keys and exit codes
- [`../../tests/README.md`](../../tests/README.md) the integration tests
