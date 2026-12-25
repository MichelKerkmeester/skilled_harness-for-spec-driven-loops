---
title: "bots-tui src/screens: what stands where and the order the frame draws in"
description: "The screen layer of the bots-ui terminal: the band split, the draw order, the last two passes over the frame, the bots list layer and the bot page."
trigger_phrases:
  - "bots-tui screens"
  - "terminal frame draw order"
  - "pane screen"
version: 1.0.3.0
---

# bots-tui src/screens: what stands where and the order the frame draws in

---

## 1. OVERVIEW

`screens/` decides what stands where on the frame and in which order the frame is drawn. It reads a `State` and the `Options`, splits the terminal area into three bands on every screen but a conversation, draws each band and hands the body to the bot page. A conversation is the whole terminal: its page draws from the first row to the last, and the bots list opens over the lower part of the page. Nothing here holds state, opens a file or starts a process.

`mod.rs` holds the band split, the draw order and the ASCII pass, and paints the page with the bots list over the lower part of the page. `bot_panel.rs` builds the bots list and fixes its place in `list_place`, which the draw and the click both read, and `bot_page.rs` builds the shown bot's page from the parts in `components/`, and each returns the lines it built rather than drawing them. `live_run.rs` draws the live view of a run's steps into the areas `layout::live` gives.

---

## 2. ARCHITECTURE

The three bands are fixed. The body takes the rows the other two leave, so a frame of height `h` places the bands like this.

```text
band      rows            what draws there
top       row 0           the header line: the brand, what needs you and the read age or a flag; a conversation draws no header line
body      rows 1 .. h-2   the shown bot's page, with the bots list over it while it is open; a conversation's page is the whole terminal instead
footer    row h-1         the status bar: the keys at the left, and a toast, the exit hint, a failure or a finished run at the right; a conversation draws its own foot at the foot of the terminal
```

The body is `h - 2` rows tall. A pane of three rows or more keeps its first and last rows for its rule, or for its caption and a blank row where it stands open. A shorter pane, such as one a docked panel leaves, draws no rule and no caption and keeps every row for its text. So the floor of 24 columns by 8 rows still leaves four text rows.

`draw_shell` fixes the order, and that order is not the band order. A later draw covers an earlier one, so the order is the rule that keeps a panel readable.

```text
 1  the header line
 2  the status bar, its right end measured first so the keys take the room it leaves
 3  the rule under the header line
 4  the page in the main region, then the bots list at its place over it while it is open
 5  the page a sheet stands in place of, such as the permissions page or the page of another repository
 6  the command menu, when one is open
 7  the help panel, when one is open
 8  the health page, when one is open
 9  the conversation's fields panel, when one is open
10  the rule over the status bar, only where its row holds no words
11  the transcript viewer, when one is open
```

A conversation draws none of these bands: its page takes the whole terminal, then the bots list layer, the command menu and the transcript viewer draw over it in that order. While an open question takes the whole window, `draw_shell` draws the header line the card leaves room for, the answer keys on the footer row and the question, and stops there.

While the live view is open `draw_shell` draws no page. `draw_live` draws the status bar, the live view and the help panel when it is open, and from `LIVE_PANEL_FROM` (100) columns also the header line and its rules. The run detail opens over the live view as the whole window.

At every width the page has one layout: the bots list opens over the lower part of the page while it holds the keys, and closing it gives the page back with its draft, caret, scroll and mode as they were left. While an open question takes the whole body, `draw_shell` draws the header line, the status bar and the question and stops there.

The two full-width rules frame the body. The top one draws before the panes so a pane's title can stand on it, and the bottom one is laid after every panel and only on a row that holds no words, so a docked panel's last line is never overdrawn and a panel's own style never recolours the rule.

The page draws before the command menu, so an open menu covers the body. The help panel draws over the command menu, so the keys it lists never sit under the menu. The help panel and the health page open from keys of their own, `?` and `Alt+E`, and neither binds the key that opens the other, so at most one of them is open at a time and their order among themselves never covers one with another. The fields panel draws after them, and the transcript viewer draws last of all. The command menu, the help panel, the health page and the fields panel all draw into the main region, and the bots list layer draws under them, so a sheet draws over the list. The viewer alone covers the whole body, and its keys take the status bar, because no other key acts while it is open.

`draw` runs a fixed sequence before any band draws. It clears the whole area, which leaves a band that draws nothing as a blank row. It returns while `state.size` is still `Size::default()`, so the frame before the loop learns its size stays empty. It builds a `Theme` from the `Options`. It draws the too-small line alone below `MIN_COLS` of 24 or `MIN_ROWS` of 8, naming the size the terminal has and the floor it needs. Otherwise it calls `draw_shell`.

`ascii_pass` runs only when the theme asks for ASCII. It walks every cell of the area and gives each non-ASCII symbol the stand-in `style::ascii::ascii_symbol` holds. A symbol that covered more than one cell leaves a space in each cell to its right, so the row keeps its width. One pass is enough because every stand-in is itself ASCII.

`skip_covered_columns` is the last step of every frame. It marks the blank column a wide glyph covers as one the frame's diff leaves alone, because a terminal has already carried its cursor past both of the glyph's columns by the time such a blank arrives: written as a cell of its own, the blank and the cell after it land one column to the right and take the character the row holds there. The mark changes no symbol, so no row redraws in full.

The main region is the body less its one page column at each side, at every width. While the repository has a status read and no bot, `mod.rs` draws the first-run check page there in place of the bot page, so a repository with no bot still says how to set one up.

---

## 3. DIRECTORY TREE

```text
src/screens/
├── mod.rs       # the band split, the draw order, the size floor and the last two passes
├── bot_panel.rs # the bots list layer: every bot once, grouped and folded
├── bot_page.rs  # the bot page: timeline, fixed rows, question card and composer
├── buttons.rs   # the words that work as buttons now and the cells of each
├── live_run.rs  # the live view: title, other bots, steps, find line and status line
└── README.md
```

---

## 4. KEY FILES

| File | Item | What it owns |
|---|---|---|
| `mod.rs` | `draw` | Clears the area, waits for the first size, builds the theme, draws the size floor or the shell, runs the ASCII pass and marks the covered columns last. |
| `mod.rs` | `draw_shell` | Draws the page over the whole terminal on a conversation and the three shell bands on every other screen, the bots list layer, the panels and the transcript viewer in the order above. |
| `mod.rs` | `ascii_pass` | Gives every non-ASCII cell its stand-in and blanks the cells a wide symbol covered. |
| `mod.rs` | `skip_covered_columns` | Marks the blank column a wide glyph covers as one the frame's diff skips, so an incremental write cannot shift the rest of the row. |
| `bot_page.rs` | `chat_pane` | Builds the transcript window, the fixed rows above the input with the working line among them, and the composer, and returns them as a `Body` and an optional `Composer`. |
| `bot_page.rs` | `chat_line`, `STALE_NOTE` | Turns one `ChatLine` into a line through the scroll marker, the turn, the sent line and its `sending…` mark, the timeline row or the stale note. The working line is not one of these: `chat_pane` draws it in the fixed block above the input. |
| `buttons.rs` | `buttons`, `button_at` | Name every button a click can press now with its cells, and the one under a cell. The press, the light under the pointer and the time a button stood in its place read this one list. |
| `live_run.rs` | `draw` | Draws the title, the line of other bots, the steps in the window, the status line and the find line that takes its place. |
| `live_run.rs` | `newest_cells`, `word_cells` | Name the cells of `End Newest`, which take a click, and the cells of the steps' own words, which the marks of a find may cover. |

A pane screen builds a `Body` and never draws it. `pane_frame::Body` carries the title and the lines, and `pane_frame::Composer` carries the draft rows and the caret. On a conversation it carries the two full-width rules around the input, the slash list under the lower rule and the two footer lines. On a screen that keeps a frame it carries one plain rule above the draft rows, drawn while no open card holds the keys, and that rule carries any stash flag and any arrow counting the draft lines the window hides. On those screens no status line stands under it, because the keys live on the status bar.

---

## 5. BOUNDARIES

| Boundary | Rule |
|---|---|
| Reads | `&State` and `&Options` at the root, a `&State` and a `&Look` in a pane screen, and a `&State` and a `&Theme` in `mod.rs`. Every read is shared, so no draw can change what the next draw sees. |
| Writes | The ratatui `Frame` at the root, and the lines a pane screen returns. No screen writes a file, a socket or a child process. |
| Sibling calls | A `crate::screens` path appears only in `mod.rs` and names the three screens it calls. A pane screen calls the parts in `components/` and never another pane screen. |
| Draw calls | Only `mod.rs` calls the shell parts, the six panels and the transcript viewer, and only `mod.rs` calls `pane_frame::paint_open`. A pane screen returns lines. |
| Imports | The architecture test's row for `screens` allows `model`, `keys`, `state`, `layout`, `text`, `style`, `components`, `screens` and the crate root. The root item it names is `Options`. |
| Look | The look comes from `Theme`, which the root builds from the `Options`. A pane screen receives the resolved `&Look` and never builds one. |
| Text | A runtime string passes `text::printable` before it joins a line. A pane screen that draws a message cuts it with `text::clip` or the shared `clip_spans`. |
| Glyphs | A screen names a sheet glyph and never a stand-in. The ASCII pass is the one place a non-ASCII byte is replaced. |

A change to what a key does belongs in the key table, and a change to what a payload means belongs in the reducer. This folder answers one question only: where a line stands, and in which order it is painted.

---

## 6. VALIDATION

Run from the repository root.

```bash
cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --test panes
cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --test render_keys
cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --lib
```

Expected result: each target prints a `test result: ok` line and cargo exits 0. The pane target holds no ignored check.

All three targets exercise this folder. `--test panes` draws the pane bodies and whole frames at both sizes and compares them against the frames the design fixes, and it reads the line count `body::draw` returns to prove a large payload stays inside the body height. `--test render_keys` draws the whole shell at both sizes, proves every bound key reaches a footer line and reads the size floor line. `--lib` runs the unit tests inside `mod.rs`, which draw one frame and read its rows back.

---

## 7. RELATED

- [`../README.md`](../README.md) the binary modules that call the screens
- [`../components/README.md`](../components/README.md) the parts a pane is built from
- [`../../README.md`](../../README.md) the crate: build, run, keys and exit codes
- [`../../design/README.md`](../../design/README.md) the frame fixtures the pane tests read
