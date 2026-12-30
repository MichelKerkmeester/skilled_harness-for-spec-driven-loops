---
title: "bots-tui src/layout: where things go on the screen"
description: "The geometry of the bots-ui frame: the three bands, the body split into the main region, a pane's rule and text rectangle, the answer panel's docked rows and the menu, help panel and health page docks."
trigger_phrases:
  - "bots-tui layout geometry"
  - "frame bands and pane geometry"
  - "answer panel rows and palette confirm fit"
version: 1.0.5.0
---

# bots-tui src/layout: where things go on the screen

---

## 1. OVERVIEW

`layout/` owns where things go on the screen. A function here takes a rectangle, a state or both and returns a rectangle, a line list, a count or a line range. Nothing in the folder draws a cell, so a component asks where its view is and then draws into it.

`frame.rs` splits the terminal into the three bands the shell uses and splits the body into the region the main panes take. It also gives the rows under a narrow list that say why the questions could not be read. `pane.rs` gives a body's text rectangle inside its plain rules and hands out the blank rows between groups. `chat.rs` measures the chat pane: the display lines of the transcript with the turn marks among them, the fixed rows that stand above the input, the rows the transcript's window, the draft and the composer take, the viewer's sizes and the scroll steps the chat keys move by. `chat/block.rs` picks the steps that stand under a run at work and gives their rows. `chat/talk.rs` gives the rows of a question at rest and of an answered one and the one set of words for how a run stands. `live.rs` places the live view and turns each step into its rows, so the keys scroll by the rows the frame draws. `overlay.rs` docks a panel to the bottom of the main pane and `overlay/card.rs` turns the open question into rows and says what a frame showed of it. `palette.rs` docks the panels to the bottom of the main pane, each under its own rule: the command menu, the help panel, the health page, the settings and run-detail sheets and the conversation fields. It gives the menu its entry window and decides whether its confirm line can be read whole, gives the help panel and the health page their rows and the rows each shows at once, and returns the rows the pane above keeps while any of them is open. On the bot page, where those panels would leave the pane no row above its input, `panels_main` docks them above the input instead. It also maps a click to the menu entry under it, and `outside_menu` tells a click beside the drawn menu from one on it. `slash_list.rs` measures the slash command list that rides under the input on a conversation page: whether it rides there, the letters typed after the slash, the rows it takes, the window it draws, the count row `(chosen/total)` that closes a list longer than it shows, the entry a click names and whether the confirm question stands whole. `screens::draw_shell` draws them into that one rectangle in the order `src/screens/README.md` gives, so the help panel lands over the menu and the health page. The open question docks under nothing: on a conversation page it stands as a screen in the place of the input, and only when the screen cannot hold what an answer needs does its card take the window. The bot page's fields dock in `screens/mod.rs` through `overlay::dock`.

The folder holds no style. It names no colour, no weight, no border and no glyph. The sizes it measures with come from `style::metrics`, so the frame, the key logic and the layout read one set of numbers.

---

## 2. DIRECTORY TREE

```text
layout/
├── mod.rs      # declares the seven modules
├── frame.rs    # the three bands, the body split and the body rectangle
├── pane.rs     # a pane's geometry and the blank rows between groups
├── live.rs     # where the live view draws and the rows each step of a run takes
├── overlay.rs  # the docked panels' place and the words of a card that is gone
├── overlay/
│   └── card.rs # the open question as rows, and what a frame counts as read
├── palette.rs  # the menu, the help panel and the health page, their windows and the confirm line
├── slash_list.rs # the slash command list under the input: its rows, window and clicks
├── chat.rs     # the transcript's lines, rows, windows and scroll steps and the viewer's sizes
├── chat/
│   ├── block.rs # the steps under a run at work: whole thoughts and the lines of the tools, or one line each in a small window
│   ├── groups.rs # which calls fold into one quiet line, and the sentence that line reads
│   ├── kept.rs  # the kept steps of a run, laid out where the run stands or above the ask that parked it
│   └── talk.rs  # the rows of a question at rest and of an answered one, and how a run stands in words
└── README.md
```

---

## 3. KEY FILES

| File | Key items |
|---|---|
| `mod.rs` | `chat`, `frame`, `live`, `overlay`, `palette`, `pane`, `slash_list` |
| `frame.rs` | `Bands`, `BodySplit`, `bands`, `split_body`, `split_in`, `body_rect`, `questions_failure` |
| `pane.rs` | `Geometry`, `geometry`, `rhythm` |
| `live.rs` | `LiveAreas`, `HeadWords`, `areas`, `has_clock`, `text_column`, `verb_column`, `body_column`, `has_bar`, `words_column`, `folded_words`, `fold_of`, `is_boxed`, `head_room`, `cut_to`, `head_words`, `drawn_head`, `has_took_row`, `is_final`, `whole_words`, `earlier_lines`, `step_rows`, `step_rows_within`, `matching_lines`, `match_row`, `note_rows`, `runtime_name` |
| `overlay.rs` | `rule_rows`, `dock`, `withdrawn_cause_words` |
| `overlay/card.rs` | `Tone`, `Run`, `Line`, `Content`, `Shown`, `Scroll`, `CardView`, `card_content`, `card_view`, `next_page`, `words_width`, `first_row`, `draw_card`, `saw` |
| `palette.rs` | `Menu`, `HelpRow`, `Help`, `HealthPage`, `menu`, `help`, `sheet_rect`, `health`, `health_page_rows`, `panels_main`, `above_input`, `chat_input_drawn`, `menu_entry_at`, `menu_panel`, `outside_menu`, `pane`, `help_rows`, `palette_window`, `window_start`, `confirm_text`, `pass_confirm_text`, `confirm_line`, `palette_confirm_shown` |
| `slash_list.rs` | `rides_under_input`, `typed`, `list_rows`, `count_row`, `row_free`, `confirm_shown`, `entry_at`, `list_drawn`, `window`, `confirm_row_texts` |
| `chat.rs` | `TextLine`, `ChatLine`, `ChatScroll`, `viewer_lines`, `viewer_width`, `viewer_rows`, `viewer_max`, `card_drawn`, `chat_width`, `chat_composer_framed`, `chat_transcript_rows`, `chat_window_rows`, `chat_draft_width`, `chat_draft_rows`, `chat_draft_drawn_rows`, `chat_text_lines`, `chat_turn_lines`, `sent_run_works`, `working_line_stands`, `working_began`, `working_line_rows`, `chat_sent_line`, `page_form`, `chat_lines`, `talk_rows`, `transcript_matches`, `chat_window`, `chat_max_scroll`, `chat_max_scroll_over`, `chat_scroll`, `chat_scroll_over`, `chat_talk_drawn`, `chat_talk_drawn_over`, `text_column`, `step_column`, `question_page`, `question_rect` |
| `chat/block.rs` | `BlockRow`, `MARK_CELLS`, `block_rows`, `step_cells`, `is_spoken` |
| `chat/groups.rs` | `PageRow`, `CallRow`, `never_folds`, `folds_into_group`, `page_rows`, `group_state`, `group_sentence`, `command_facts`, `call_rows` |
| `chat/kept.rs` | `NO_STEP`, `KeptRow`, `KeptDraw`, `step_form`, `kept_rows` |
| `chat/talk.rs` | `TalkRow`, `TalkKind`, `PageAnswer`, `page_answer`, `resting_rows`, `answer_rows`, `leads_to_steps`, `active_permissions`, `back_words`, `taken_back_rows`, `thought_words`, `spoken_words` |

`mod.rs` declares the seven modules and holds no code of its own.

### Frame bands

`bands(area)` returns a `Bands` with three rectangles:

| Band | Where it sits |
|---|---|
| `top` | The first row, the header line. |
| `body` | Every row between the strip and the status bar, `area.height - CHROME_ROWS` rows tall, and `CHROME_ROWS` is 2. |
| `footer` | The last row, the status bar. |

Every offset goes through saturating arithmetic, so a smaller frame yields empty rectangles and never an underflow. `body_rect(state)` builds a rectangle from the state's size, takes the body band from `bands` and splits it with `split_body`, so the reducer and the frame never disagree about where the pane sits or how wide a line in it is. `components::too_small` owns the one line the shell draws when the terminal is below the floor.

`split_body(body)` returns a `BodySplit` with the region the main panes draw into, rules included: the body less `BODY_MARGIN` (1) page column at each side, at every width. No column stands beside the page, and the bots list stands in the place of the input rather than in a region of the body. `split_in(body, state)` gives the draw, the click and the key logic one split. Inside a region `pane::geometry` draws a rule around each pane from `RULED_FROM_ROWS` (3) rows.

### Pane geometry

`geometry(area)` returns a `Geometry` for one pane. Every body the screen draws, the page's transcript and the first-run page alike, takes the same geometry.

A page and a transcript stand in one pane and never split, so the text starts on the first row inside the pane's top rule and runs to the row above its bottom rule at every width.

Every pane's text stands two columns inside its rule, the side and one blank, and keeps the region's whole width. `visible` is the number of lines the pane shows inside its two rules, and `width` is the column count those lines are cut to.

`rhythm(heights, rows)` hands out the blank rows between blocks: one entry per block, a blank row after every block but the last, which takes none. The entry count follows the blocks, and neither the heights nor the rows change an entry, so a group heading reads as the start of a section at any pane height.

### The rows above the talk

`chat_top_rows(state)` counts the rows between the tabs and the talk. `chat_schedule_row(state)` is true from `NARROW_BELOW` (60) columns, while the bot's schedule was read and no question card holds the keys, so below 60 columns the schedule row is hidden. `chat_permissions(state)` adds a row while a permission stands. The day lines are lines of the talk itself, one `ChatLine::Day` above the first row of each day, and they stay at every width.

### The fixed rows above the input

The fixed rows stand between the transcript's window and the input's top rule and do not scroll. From top to bottom they are the notice, the held step, the search line or rename prompt, the queued line, the file list, the folded question and the working line, and `chat_head_rows(state)` counts them in that order with their blanks. A row stands only while there is something to say. The folded question's row and card give way while a list stands in the place of the input, where the list itself names the question, and come back when the list closes.

`working_line_stands(state)` is true while a send is out to the shown bot or the shown bot has a working run on a conversation page, so a run this app did not send gets the row too, and false while the bot's open question holds the keys in place of the input. `working_line_rows(state)` is the one row the line takes, plus the blank row above it on a conversation page from `TALK_AIR_FROM_ROWS` (24) rows on. `input_air_rows(state)` counts the blank between that line, or the talk, and the input's top rule from the same height on, and none where a scrolled window's marker stands on that rule. A screen that is not a conversation keeps one blank under the line from `PANEL_AIR_FROM_ROWS` (36) rows on. `working_began(state)` is the instant the line counts its time from: the working run's own start, or the send's own start until the page names the run it began, which `sent_run_works(state)` decides. The transcript draws no head row for a run the working line stands for, so the line is the only row that says a run works.

`chat_sent_line(state)` is the send in flight whose text no read message carries yet. The page draws it at the foot as the operator's own turn under a blank row, so the line one sends stands at once before the bot's file has it, and a read message carries the send once it is the operator's, holds the same text and was appended no earlier than the send started. Its last row carries `sending…` at the right end, or a quiet row of its own at the right edge where the text leaves no room. A line that was refused and is sent again stands once. A reader who scrolled up keeps the same rows when the fixed working rows appear and when an answer lands: `chat_window` measures the window at its former height and spends marker and blank rows rather than moving the text.

### The open question

A turn's words start on `text_column(state)`, two columns in on a narrow page and seven under the speaker on a wide one, which is a window of `NARROW_BELOW` (60) columns or more with a pane of 54 cells or more, so the wrap, the draw and the copy by mouse read one value. A step of a run stands in the talk at the same column as the messages at every width: its mark on `step_column()`, the message's text column less the cells the mark and the blank after it take, and its words where a message's words start. `text_column(state)` stays for the rows of questions and answers and for the rows that open with a clock time. `question_page(state)` is true while the open question's card fills the whole window: whenever the question screen is not open and the card is opened or draws unboxed. On a conversation page the screen stands in the place of the input while it holds what an answer needs, so the card takes the window only when the screen cannot hold it, in a small window or under a very long question; a page that is no conversation keeps the card's own drawing. The replies and the send line keep their rows and only the question scrolls.

### Answer panel rows

`dock(main, content_rows)` returns the rectangle the pane above keeps and the panel's own. The panel takes one rule row, the content rows and one blank row when the main pane has 20 rows to spend. It never takes more than the whole pane. Under six rows the panel draws no rule row, which `rule_rows` answers.

An open question docks under nothing. `card_view(state)` returns the open card as the rows a frame draws, with the place of each answer and of the caret, and `draw_card` builds them for the room the card may take. Every text of a bot goes through `text::shown`, so nothing in it draws as nothing or as more rows than it has.

`saw` tells the card what a frame showed once that frame stands on the screen. Only rows built here count as read, so a yes can never count for a row that no frame drew. `next_page` gives the rows `Enter Read on` moves by.

### The live view

`areas(state)` returns a `LiveAreas`: the title, the line that names the other bots, the steps and the status line. From `LIVE_PANEL_FROM` (100) columns the live view draws under the header line and its rules; below it no header line is drawn and the steps start at the top row, and from `NARROW_BELOW` (60) columns on a frame of `TITLE_ROW_FROM_ROWS` (24) rows or more, while more than one bot is read, a line naming the other bots stands under the title.

`head_words` gives the first row of a step at a width: its verb, its title and its facts. `step_rows_within` gives every row the step takes, folded or open, and `fold_of` says which form a window of this size gives its steps: how many rows of a thought it keeps, whether a tool stands in a box from 24 rows on and whether blank rows open and close that box from 36 and part it from within from 48. `window_fold` adds whether the screen draws no ground, where the blank edge rows go. `drawn_head` leaves the time out of the first row where the box says it on a row of its own, and `has_took_row` says whether it does. For a command at work with output that row stays empty here, and `step_row.rs` draws its clock as `Elapsed 4s`. `matching_lines` and `match_row` answer the find, so a match opens on the row that holds it. `note_rows` gives the sentences about the run over the first step and under the last one, among them why no thinking shows and that the steps could not be read.

`block_rows` in `chat/block.rs` picks the steps the page draws under a run at work, its newest thought always among them. From 24 rows it fills the window from the newest step back, with whole thoughts and the lines of the tools. The newest edit of a run at work stands whole, also when it is taller than the window, and the page scrolls over it so a change never hides. A thought too long for its room keeps its last lines under a count, and a step that finds no room for all its rows keeps its first one. The steps that find no room at all are counted in one row above them, with the ones the store let go, which also says how many of them failed. The row reads `1 step not shown` for one, and adds `, <n> failed` when some of them failed. In a smaller window, and while a question card holds the page, each step takes one line, four on a wide page and three on a narrower one.

### The command menu and the help panel

`menu(state, main)` returns a `Menu` at one main pane: the panel's own rectangle, the first entry and the one past the last entry it draws and whether the confirm line stands under them. The menu is as tall as its own content, so it takes its head of four rows, the entries the pane can hold and the confirm line under one blank row, plus one row for the note while the filter matches nothing. It is never taller than the pane it docks to. The confirm line takes its rows before the entries do, because a line the operator cannot read whole must not send. In a low pane the entries give way to it first, then the blank rows of the head and then the filter line, which `Menu.head` counts. A line the pane still cannot hold is left out rather than cut. Then `Menu.taller` is set and the panel says `Make the window taller.`

`help(state, main)` returns a `Help`: the panel's own rectangle, every row of the key list and the rows it shows at once. The panel is as tall as its key list, so a list the pane holds whole takes no row the pane above needs.

`health(state, main)` returns a `HealthPage` the same way: the page's own rectangle, every row under its title wrapped to the panel's width, a detail indented under its bot and the fix command deeper still, and the rows it shows at once under the kept title. `health_page_rows` is that wrap, so the scroll counts the rows the page draws.

`pane(state, main)` returns the rows of the main pane the pane above keeps while a panel is open. The answer panel is already taken off the rectangle the caller passes. The command menu, the help panel and the health page dock to the bottom of what is left, and the help panel draws over the menu, so the one that starts higher decides where the pane's own rows end.

`help_rows(state, width)` lays the key list out with one section name before the keys it heads and one blank row between two sections. A row holds one key in a cell of `HELP_CELL` (24) columns with its description beside it, or the description on the rows under it where fewer than `HELP_DESCRIPTION_MIN` (16) columns are left beside the cell, so no word is cut.

`window_start(selected, scroll, visible)` returns the first entry the panel draws and moves it only as far as keeps the selection in view. A selection above the window becomes the start and a selection below it lands on the last visible row. A window that holds no row starts at 0. `palette_window(selected, scroll, visible, len)` returns that start and the entry after the last one drawn, clamped to `len`.

`confirm_text(verb, bot, name)` builds the two rows a verb waits on: the question with what follows from a yes, such as `Pause digest?  Its schedule stops until you resume it`, and the command under it, `bots pause -- digest`. `name` is the bot's alias with its id behind it and the command holds the id. `pass_confirm_text(name)` words the confirm line of `no questions`. `Enter` says yes and `Esc` goes back. The names are made printable. `chat.rs`'s `rename_line(text, width)` draws the rename prompt's row at one width, keeping the end of the typed text and the caret in view and dropping the keys before the text would shrink under eight cells.

`palette_confirm_shown(state)` reports whether the frame shows the confirm line whole, and `confirm_frame(state)` names the line a frame draws whole, none in a window too small for the screen. `card_drawn` records it after each whole frame, and the key handler sends only where `confirm_was_drawn(state)` finds the line that stands now to be the recorded one, so a confirm line the operator did not read whole never sends. The footer asks it too and leaves `Enter Yes` out while the line is missing. `components/palette_panel.rs` reads `Menu.confirm` to decide whether to draw the line under its entries, and `components/palette_confirm.rs` builds the line itself.

---

## 4. BOUNDARIES

| Boundary | Rule |
|---|---|
| Drawing | No file draws a cell, names a widget or takes a `Frame`. A component asks for a rectangle or a line list and draws into it. |
| Style | The only style name is `style::metrics`, for the sizes the frame, the key logic and the layout share. No file names a colour, a weight, a border or a glyph. |
| Imports | The crate modules this folder may name are `ids`, `model`, `state`, `text` and `style`, and the import table in `tests/architecture.rs` narrows `style` to `style::metrics`. From `ratatui` it takes only `layout::Rect`, and the files that wrap words measure text with `unicode_width::UnicodeWidthStr`. |
| State | Every function reads a `&State` or a rectangle and returns a value. Nothing here changes the state. |
| Shared measurement | `update/overlay.rs` calls `card_view`, `first_row`, `next_page` and `words_width` of `layout::overlay::card`, and `update/shell.rs` and `components/footer_keys.rs` call `layout::palette::palette_confirm_shown`. In the other direction `overlay/card.rs` reads the open `Card` of `state::card`, `palette.rs` calls `state::palette_listed`, `state::bot_name_with_id`, `state::help_groups` and `state::help_key_rows`, and `components/slash_list.rs` reads the list's measures from `layout::slash_list`. The reducer and the frame therefore page and draw from one measurement. |
| Ownership | The row labels and the entry list belong to `state/` and the wrapped lines to `text/`. The colours, the glyphs and the cells belong to `style/` and to the component that draws. |

`overlay/card.rs` reads the open question from `state::card`, makes every text of a bot printable through `text::shown` and measures the typed words with `text::draft`. `overlay.rs` names only `text::printable`, for a cause of withdrawal it does not know.

---

## 5. VALIDATION

Run from the repository root.

```bash
cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --lib
cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test architecture
cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test panes
```

The first command runs the `mod tests` blocks in `frame.rs`, `pane.rs`, `overlay.rs` and `palette.rs` with the rest of the crate's unit tests. The second runs the import table this folder must keep. The third builds states, reads the body band from `bands` and draws the pane bodies through the screens that call this folder. Expected result: each target prints a `test result: ok` line and cargo exits 0.

---

## 6. RELATED

- [`../README.md`](../README.md) the modules of the bots-ui binary
- [`../text/README.md`](../text/README.md) the string helpers this folder calls
- [`../../README.md`](../../README.md) the crate: build, run, keys and exit codes
- [`../../design/README.md`](../../design/README.md) the frame fixtures the drawn frames must match
- [`../../tests/README.md`](../../tests/README.md) the integration tests
- [the module layout design](../../../../../../specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/010-ui-architecture/design/ui-architecture.md) the design document for the module layout
