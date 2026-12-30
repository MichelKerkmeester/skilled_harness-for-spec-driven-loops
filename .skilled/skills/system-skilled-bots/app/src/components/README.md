---
title: "bots-tui src/components: the visual parts of the screen"
description: "The component library of the bots-ui terminal: one visual part per file, plain functions that read a Look and return the lines of one part or draw one band of the frame."
trigger_phrases:
  - "bots-tui component library"
  - "terminal visual parts"
  - "component gallery"
version: 1.0.5.0
---

# bots-tui src/components: the visual parts of the screen

---

## 1. OVERVIEW

`components/` holds every visible part of the bots-ui screen. Each file owns one part, and each part is a plain function that takes a `Look` and either returns the lines it built or draws them into a ratatui `Frame`. The folder reads the state it is handed. It opens no file, starts no process and never reads the clock.

The parts fall into kinds by what they build. A row part builds one line of a list from one payload row. A page part builds lines a screen wraps in `pane_frame::Body`. A shell part draws one band of the frame, such as the header line or the status bar. A panel part docks to the bottom of the main pane under one bold rule, such as the command menu or the help panel. The health page stands in the place of the page instead. The question card is a timeline part: the page draws it inline, and while the cursor is on it the card carries the answer flow's lines. The bots list builds the lines its layer is drawn from instead of drawing them.

On a terminal whose look draws surfaces, the parts also give the frame its depth. A part that draws on a plane names it through `Look::on`, one of the raised, selection or ask surfaces, so the roles it asks for resolve against that plane's pair, a pair of six colours: the fill and the five inks chosen against it. The sheet still names a chrome surface and the ask draws through its pair, but no part paints the chrome fill. The header line and the status bar draw on the page with no fill. The ruled sheet lifts no plane but the selection band behind a picked row, and its other fill is the band behind the operator's chat line. The surfaces draw only at 256 colours and truecolor, so a 16-colour, mono or `--ascii` frame keeps the page and every part draws as it did. No part names a fill value of its own.

`mod.rs` declares the 35 part files and holds `clip_spans`, the styled cut that the row parts share.

---

## 2. ARCHITECTURE

```text
                   style::sheet::SHEET
                            │
                    style::look::Look
                            │
    state::State ───────────┤
    model::*     ───────────┤
                            ▼
                    one part function
                            │
        ┌───────────────────┴────────────────────┐
        ▼                                        ▼
  Line, Vec<Line>, Body, Composer           a draw call
  a pane screen passes it to paint          over one band or panel
        │                                        │
        ▼                                        ▼
  pane_frame::paint  ────────────────────▶  ratatui Frame
```

A part that returns lines leaves the placement to its caller. `pane_frame::paint` draws the pane title, the body's lines and the composer, then sets the terminal cursor on the composer's caret. A part that draws a band is handed one band and a panel part is handed the main pane, so the band split and the body split stay in `screens/` and `layout/`.

The fills are painted by the part that owns the rectangle, not by the lines it returns. `pane_frame::paint` draws each pane's rule with its title, paints the selection band across the body behind its picked row, and writes the OSC 8 pair into the cells of a web link. `panel::raise` asks for the raised style on a docked panel's rows. That style holds no fill so the rows keep the page ground. A fill reaches the blanks between a part's runs because a `Paragraph` styles only the cells that hold a glyph.

The look is the only source of a colour, a weight, a border or a glyph. `Look::role` returns the `Style` of a role, `Look::glyph` returns the character a glyph line names, `Look::spacing` returns the column widths and `Look::panel_box` returns the bordered box a frame may draw a panel's rows inside. `Look::on` scopes the look to one surface, so the roles a part asks for resolve against that surface's pair, `Look::surface_style` paints a whole rectangle with its fill, `Look::links` says whether the frame may carry an OSC 8 pair and `Look::banded` says whether the band behind an operator turn draws at this look.

A link is written into the buffer after its paragraph has drawn, because a span drops the escape bytes a cell would need. `text::web_links` names the `http` and `https` runs in one drawn row. `pane_frame::paint` wraps each cell of a run in its own whole OSC 8 pair, so any subset of cells the diff redraws opens and closes on the right target, the pair costs no column and no cell's text changes. The screen draws through `pane_frame::LinkRuns`, a backend wrapper that sends each run of same-target cells in one draw as one open, the bare characters and one close, so a full redraw pays a link's target once per row, not once per cell. The pair is written only for a terminal that named itself in `TERM_PROGRAM` as `Orca`, `iTerm.app`, `WezTerm` or `ghostty`, and only while the frame is neither mono nor `--ascii`. A label in any other scheme draws as plain text.

---

## 3. DIRECTORY TREE

The folder is flat. Every Rust file below holds one part, and `mod.rs` is the root that declares them.

```text
src/components/
├── mod.rs              # the library root and clip_spans, the styled cut the row parts share
├── activity_row.rs     # one activity row: the focus mark, the state marker and three columns
├── button_look.rs      # how the cells of a button draw at rest, under the pointer, chosen and pressed
├── composer.rs         # the chat composer: draft rows, caret, the rules that count hidden rows, the slash list under them and the two footer lines
├── detail_block.rs     # the shown conversation's fields, docked under the transcript
├── elsewhere_page.rs  # the page of a question that waits in another repository, with the commands that open it
├── empty_state.rs      # the notes the page draws while its conversation holds nothing to show
├── first_run.rs        # the page drawn while the repository holds no bot
├── footer_keys.rs      # the status bar: the keys at its left, read from the key table, and the bar end at its right
├── group_heading.rs    # the heading line over a group of activity rows
├── header.rs           # the header line: the brand, what needs you, a warning and one thing at its right edge, such as the next question, the way to take an answer back or the read age
├── highlight.rs        # the role each kind of code draws in, and a one-line block helper the gallery draws with
├── health_page.rs      # the health page in the place of the page: its title and a block per bot that needs a look, paged, and one run's detail as a short conversation
├── help_panel.rs       # the help panel: the bold rule it docks under and the sections of keys it pages
├── key_fit.rs          # the one rule that fits a footer's keys into the width
├── markdown.rs         # one rendered line of a reply, each run in the role its meaning names
├── palette_confirm.rs  # the confirm rows a menu draws under its entries, a verb's or the pass's
├── palette_panel.rs    # the command menu: its rule, title line, filter line, rows and confirm text
├── pane_frame.rs       # one pane's rule and title, its lines, the composer, the fills, the OSC 8 cells and the paint call
├── panel.rs            # the bold rule every docked panel draws, the rows under it and the bordered box a frame may still use
├── permissions_page.rs # the page of standing permissions, one block for each, with the ended ones below
├── question_card.rs    # the open question, as a screen in the place of the input, a box on the page or across the whole window
├── rule.rs             # a pane's plain rule with its title on the top edge
├── schedule_line.rs    # the line under the page title: when the bot runs next, and the line that counts its permissions
├── scroll_marker.rs    # the markers naming the messages or the earlier lines a scrolled transcript hides
├── selection_mark.rs   # the selection role patched over the cells a selection covers
├── sidebar.rs          # the rows of the bots list layer: a bot's mark, name, status words and age, and the wrapped rows under it — a waiting bot's question, or the news behind its status word where that does not fit the main row
├── slash_list.rs       # the slash command list under the input: its name column, rows, chosen command's `→` mark and count row, drawn from the measures of `layout::slash_list`
├── step_row.rs         # one step of a run: its mark, what it did, the fact at its right edge and the rows under it
├── status_line.rs      # the status bar's right end: the exit hint, a toast, the failure, the unplaced flag or a run that just finished
├── status_mark.rs      # the marker glyph one run state draws and the style it draws in
├── timeline_event.rs   # the line that closes a run's turn, the run's newest steps, a question at rest or answered, the expired questions' group line and the split line that sets a right part on the last column
├── too_small.rs        # the one line drawn below the size floor
├── turn.rs             # one transcript turn: its mark, text lines, failed note, sent line with its `sending…` mark and the mark's own row
├── welcome.rs          # the Chat block while a conversation holds no turn: the start header of a chosen bot and the centred forms with their key lines
├── working_line.rs     # the row of any run at work of the shown bot, docked above the input, with a star that moves
└── README.md
```

---

## 4. KEY FILES

| File | Item | What it owns |
|---|---|---|
| `mod.rs` | `clip_spans` | Cuts styled spans to a display width, keeps each span's style and marks the cut with the sheet ellipsis, so a wide cell is never split. |
| `pane_frame.rs` | `Body`, `Composer` | The two shapes a screen passes on. `Body` carries the title and the lines, and `Composer` carries the draft rows, the caret, the frame's two edges and the status line under them. |
| `pane_frame.rs` | `paint` | Draws one pane and returns the number of lines it built, which the pane budget test reads, so a long payload costs no more than a short one. It draws the pane's rule with its title, paints the selection band where the sheet bands its picked row and writes the OSC 8 link cells. |
| `pane_frame.rs` | `band`, `sheet_rows` | Paints a row that stands on the selection fill across the rectangle's whole width, before its paragraph draws. The fill reaches the row's first and last cell and covers the blanks between spans, and a look that draws no surface paints nothing. |
| `pane_frame.rs` | `link_cells` | Writes one OSC 8 pair into the cells of each `http` or `https` run in a chat reply or the page. A look without links writes nothing, so every cell keeps its text, its ink and its fill. |
| `pane_frame.rs` | `LinkRuns` | The backend wrapper the screen draws through. It sends each run of neighbouring same-target link cells in one draw as one open, the bare characters and one close, so a link's bytes grow with its length once per row. |
| `panel.rs` | `raise` | Sets the empty raised style on a docked panel's rows under its rule. Blank rows are included. It returns the rectangle below the rule and the look those rows draw with. |
| `header.rs` | `draw_top_bar` | Draws the header line on the page: the brand in bold, the waiting and failed counts and any warning, and one thing at its right end. No cell of it holds a fill. |
| `status_mark.rs` | `state_color`, `marker` | A state draws as its glyph in its own colour, never on a chip, at every tier. |
| `welcome.rs` | `welcome_rows` | The welcome block's rows. A chosen bot with an empty conversation gets the start header from the first row: the program's name, the keys that matter and a line saying how to begin. The other forms keep the block centred on the open page of the chat pane. |
| `turn.rs` | `head_line`, `text_line`, `failed_text_line`, `sent_text_line`, `sending_mark_line`, `failed_note_line` | One turn's head line, its text lines, the sent line with its quiet `sending…` mark at the right end, the mark's own row where the text leaves no room, and the failed note. The chat pane draws every turn as plain text on the page, a blank row between two exchanges. |
| `composer.rs` | `chat_composer_block` | The composer's rows and caret. On a conversation page it draws the two full-width rules around the input, the slash list under the lower rule and the two footer lines. On the screens that keep a frame it draws one plain grey rule above them, carrying the counts of the draft rows the window hides. `pane_frame::paint_open` draws it at the foot of the chat pane, on the page. |
| `panel.rs` | `rule_line`, `block` | `rule_line` is the bold rule a docked panel draws across its top row, the one mark that sets it off from the pane above. `block` is the bordered box a frame may still draw a panel's rows inside, and a nonzero `above` or `below` adds a right-aligned count of the rows it hides. |
| `sidebar.rs` | `list_bot_line`, `list_under_lines`, `list_title_line`, `list_keys_line` | The rows of the bots list layer: a bot's main row with its pick mark, state mark, name, status in whole words and age, the wrapped rows under it — a waiting bot's question, or the news behind its status word where that does not fit the main row — the title row and the key legend row. |
| `slash_list.rs` | `rows`, `name_columns` | The slash command list under the input on a conversation page: the width of its name column, the rows it draws, the `→` mark in front of the chosen command and the quiet count row `(chosen/total)` when more commands match than the list shows. Every measure it reads — whether the list rides under the input, its rows, window, count row and confirm question — comes from `layout::slash_list`. |
| `markdown.rs` | `md_spans` | The spans of one rendered reply line: the sheet's list mark in place of the typed marker and each block run in its kind's role while highlighting is on. |
| `highlight.rs` | `token_style`, `code_spans` | `token_style` is the one place a kind of code meets its role, and a rendered reply's block runs reach it through `md_spans`. `code_spans` tokenizes one standalone line by its tag. No screen calls it: the gallery and this file's tests draw with it. |
| `health_page.rs` | `row_line`, `wrapped_rows`, `draw_health` | The sheet of the health page and the settings, titled `Health` or `Settings`, its rows in their roles under the kept title. One run's detail draws here with no title: the run as a short conversation with its blocks, the line that closes it and its id, then the key hints between two rules where the input would stand and the page's two footer rows. |
| `step_row.rs` | `step_lines`, `box_ground`, `on_ground`, `head_line`, `note_line`, `call_line`, `group_line`, `diff_lines`, `fact_spans`, `edit_lang` | One step as the live view draws it, the ground of a tool's box and a row laid on it to the edge, its first row alone as the page draws it under a run at work and a sentence about the run, and the quiet rows the conversation page draws: a call as one line with its dot, its verb in bold and how long it took at the right edge, a row of calls as one sentence, the rows under a call with how it ended and what it printed, and an edit's changed rows on their grounds with the code in its language's inks. |
| `timeline_event.rs` | `event_line`, `block_lines`, `talk_line`, `day_line`, `expired_line` | The closing line of a run or the detail under it, the rows of its newest steps, one row of a question, the line where the page's day changes and the line the expired questions fold into. |
| `key_fit.rs` | `fit_keys`, `Fitted` | Fits the keys of a footer into its width, so no screen shortens or drops a key in its own way. |
| `permissions_page.rs` | `draw`, `page_rect`, `permission_at`, `page_keys` | The page of standing permissions and the row a click names. |
| `elsewhere_page.rs` | `draw` | The page that says where to answer a question of another repository. |
| `status_mark.rs` | `marker`, `state_color` | The one place a `RunState` becomes a character and the one place it becomes a style, so a state reads the same in every list. |
| `empty_state.rs` | `note_line`, `chat_empty_lines`, `CHAT_NO_BOTS`, `CHAT_NO_BOT`, `CHAT_EMPTY_NOTE` | The fixed words the page draws when it holds nothing, so one state reads the same wherever it shows. |
| `first_run.rs` | `first_run_body` | The page drawn while the repository holds no bot, naming the setup command and the one gap the reader can close. |
| `button_look.rs` | `button_cells`, `Shows` | Draws some cells of a line as a button. A look with fills puts one behind the words, and one without them turns the blank at each end into a bracket. |
| `footer_keys.rs` | `labels`, `bar_line`, `draw`, `footer_buttons`, `key_at`, `page_footer`, `run_hint`, `run_footer` | The chip and the keys of the place the screen is in, the most needed key first. `key_fit.rs` decides what a narrow bar shortens and drops. The status line stands at its right end. A conversation page and a run's detail draw no bar: they end on two quiet footer rows, and a run's detail names its keys in one clickable row above them. |

---

## 5. BOUNDARIES

| Boundary | Rule |
|---|---|
| Inputs | Every part takes a `&Look`, and beside it the payload row, the state, the area or the width it draws from. The one exception is `palette_confirm::text_lines`, which takes the `Style` the palette already resolved so the panel and its confirm line draw as one. |
| Outputs | A part returns a `Line`, a `Vec<Line>`, a `Body` or a `Composer`, or it draws into the `Frame` it was handed. Nothing here writes a file, a socket or a child process. |
| Look | A colour, a weight, a border and a glyph come from `style::sheet::SHEET` through `Look`. No file here spells one. |
| Surfaces | A part names a plane, never a fill. It draws through `Look::on(surface)` so the roles it asks for resolve against that plane's pair, or paints a whole rectangle with `Look::surface_style`. No part paints the chrome fill, and the ask draws through the chrome pair. The surfaces draw only at 256 colours and truecolor, so a 16-colour, mono or `--ascii` frame keeps the page and every part draws as it did. |
| Chips | Only the mode word of the footer draws on a chip. A needs-you or failed glyph is the bare glyph in its own colour at every tier. |
| No look literal | `tests/architecture.rs` scans every drawing file for a colour, a modifier, a foreground or background call, a border, a padding, a glyph escape and any literal above ASCII. A hit fails the run and names the file and the word. `header.rs` and `footer_keys.rs` build one fixed 16-colour look through `Look::new` so a title and a key line can read a separator with no frame behind them. That is a sheet read and not a literal. |
| No screen call | A part never calls a pane screen. A pane screen calls the parts and `pane_frame::paint`. |
| Imports | The architecture test's row for `components` allows `model`, `keys`, `state`, `layout`, `text`, `style` and `components`, which is the folder itself. A `crate::screens` reference or a crate root item fails, and so does a grouped `use crate::{...}` line or a `super::` in `mod.rs`. |
| Text | Every runtime string passes `text::printable` before it reaches a cell, so a control character cannot move the cursor. |
| Clipping | `text::clip` cuts a plain string and `clip_spans` cuts styled spans. Both walk display cells, so a wide character is never split across two cells and later spans are dropped rather than drawn past the width. |
| Glyphs | A part names a sheet glyph and never a stand-in. The ASCII pass in `screens::draw` replaces a non-ASCII cell at the end of an ASCII frame, so one pass covers every band. |
| Links | `pane_frame` writes the only OSC 8 pair in the folder, and only for an `http` or `https` run in a chat reply or the page. The pair needs `TERM_PROGRAM` to be `Orca`, `iTerm.app`, `WezTerm` or `ghostty`, and the frame to be neither mono nor `--ascii`. Any other scheme and any other terminal leave the label as plain text. |

---

## 6. VALIDATION

Run from the repository root. The first command is the gallery.

```bash
cargo test -q --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test gallery -- --nocapture
```

Expected result: the run prints each component name, each state name and the drawn rows as ANSI, writes the same frames under the crate's target tmpdir as `<component>.ans` and `<component>.txt`, and ends with `test result: ok. 6 passed`.

The gallery holds six checks:

- `every_component_has_every_state` compares the `STATES` table with the files on disk, so a file without a row, a row without a file, a wrong count and a state drawn twice all fail. The table names 269 states across 35 component files.
- `every_state_draws` draws each entry into a test terminal a margin larger than its area, so a blank state and a draw that lands outside its area both fail.
- `every_key_reaches_a_cell` moves one line of the style sheet at a time and fails when no drawn state changes, so a key that no part reads is named.
- `gallery_shows_every_component` prints and writes the frames.
- `every_component_has_its_page_and_picture` holds [`design-system/components`](../../design-system/components/README.md) to the library. A part without a page, a page that leaves out a state, a broken link and a picture drawn from older frames all fail, and the message names the command that draws new pictures.
- `composer_surroundings_keep_their_order_and_the_cursor_in_the_composer` draws the chat page at five sizes with every neighbour the composer has today, and again with the fields panel, the command menu and help docked, so a neighbour that changes its order, shares the composer's row or covers the top bar fails, and so does a typed character that leaves the cursor off the prompt row.

The architecture test holds the two rules above.

```bash
cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test architecture
cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --lib
```

Expected result: `test result: ok. 6 passed` for the architecture target and a `test result: ok` line for the unit tests each part carries in its own `mod tests`.

---

## 7. RELATED

- [`../README.md`](../README.md) the binary modules that call the library
- [`../screens/README.md`](../screens/README.md) the panes built from these parts
- [`../../design/README.md`](../../design/README.md) the frame fixtures the pane tests read
- [component pages](../../design-system/components/README.md) each part with a picture of its states and when to use it
