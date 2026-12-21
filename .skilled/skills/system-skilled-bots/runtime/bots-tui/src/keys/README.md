---
title: "bots-tui src/keys: the key table of the bots-ui screen"
description: "Every row the one-screen key table binds, the context it binds in and the conditions that gate it, the order a press resolves in, the labels the status bar and the help panel read and the mouse labels the help panel lists."
trigger_phrases:
  - "bots-tui key table"
  - "key rows, contexts and conditions"
  - "command menu entries and key labels"
version: 2.0.0.0
---

# bots-tui src/keys: the key table of the bots-ui screen

---

## 1. OVERVIEW

`keys/` owns the key table. Every binding the one-screen shell accepts is a row here, with the context it binds in, the conditions that gate it, the action it yields and the label the frame draws. A press arrives as a `Key` and `resolve` walks the context stack, so the first row whose context, key and conditions match gives the `Action` the reducer runs. No function in the folder changes the state and none draws a cell.

The four row files split by owner, so a contributor edits the file named for the zone the key belongs to. `shell.rs` holds the panel, page and shared shell keys (focus, bot and tab movement, palette, help, refresh, edit, pause, health, exit, redraw, suspend and the stacked-panel expand and collapse rows), `chat.rs` holds the bot page's scroll, typing, send, stash, history, search and title keys, `overlay.rs` holds the question card and prompt keys, and `health.rs` holds the health page's scroll, page and close keys. `mod.rs` holds the types, the conditions, the resolution and the palette's view of the table.

The folder holds no look and no size. It names no colour, glyph or width, so a label and a description are the only text it owns. The status bar and the help panel read those labels from this table, so one row is written once and shown wherever it is named.

The crate modules this folder may name are `ids` and `keys` itself, as the import table in `tests/architecture.rs` has it. `ids` is there for the ids a few actions carry. The same table allows this module no `ratatui` path at all.

---

## 2. DIRECTORY TREE

```text
keys/
├── mod.rs      # the types, the conditions, the resolution and the palette view
├── chat.rs     # the page's scroll, typing, send, history, search and title keys
├── health.rs   # the health page's scroll, page and close keys
├── overlay.rs  # the question card and prompt keys
├── shell.rs    # the panel, page and shared shell keys
├── tests.rs    # the table's tests
└── README.md
```

---

## 3. KEY FILES

| File | Key items |
|---|---|
| `mod.rs` | `Context`, `Key`, `KeyMatch`, `When`, `FooterLine`, `Row`, `ExitKey`, `Action`, `Cond`, `SelectKey`, `MOUSE_LABELS`, `OPEN_LINK_LABEL`, `MOUSE_HELP`, `rows`, `next_waiting_key`, `resolve`, `resolve_in`, `row_holds`, `acts_off_card`, `label_priority`, `palette_entries`, `palette_entries_in`, `palette_filtered`, `palette_filtered_in`, `palette_action`, `palette_action_in`, `description_of`, `description_in` |
| `shell.rs` | `SHELL_ROWS`, `STACK_ROWS`, `STACK_BACK_ROWS`, `SHELL_SPLIT` |
| `overlay.rs` | `OVERLAY_ROWS` |
| `chat.rs` | `CHAT_ROWS` |
| `health.rs` | `HEALTH_ROWS` |
| `tests.rs` | The test body of the `mod tests` that `mod.rs` declares under `#[cfg(test)]` |

`mod.rs` declares the four row modules and re-exports their tables, so the rest of the crate names `keys::SHELL_ROWS` and its siblings without a module path.

### One row

| Field | What it holds |
|---|---|
| `context` | The one context the row binds in. |
| `key` | What the press must be. |
| `when` | Every condition that must hold, and nothing for a row that always binds. |
| `action` | What the reducer runs. |
| `label` | The text the frame draws for the key. |
| `description` | The sentence the help panel draws beside the label. |
| `line` | The footer line the label lands on. |

`KeyMatch` is what a row matches: `Exact(key)` for one key, `Digit` for the digits 1 to 9 where 0 never counts and `Printable` for any character that is not a control character. `Key` is the press after the event source maps it, and it carries `Char`, `Alt(char)`, `Ctrl(char)`, the named keys, `ShiftEnter`, `AltEnter` and `CopySelection` beside one `Other` for a key the screen does not bind.

`Context` names the eleven places a press can land: `Main` (the one screen at rest), `Panel` (the bots panel holding the keys), `Page` (the shown bot's page holding the keys at rest), `Card` (the question card answering), `Overlay` (the decision or choice prompt), `Palette` (the command menu), `TooSmall` (below the size floor), `Composer` (the message box typing), `Help` (the help panel), `Detail` (the conversation fields) and `Health` (the health page).

`When` names one condition a row needs beyond its context, and `Cond` holds the facts those conditions read. The conditions cover the prompt's phase (`NoOptions`, `Options`, `NotTyping`, `Typing`, `NotGone`, `NotSending`, `Confirming`, `NotConfirming`, `Bypassing`, `OnCard`, `NotOnCard`, `Armed`, `NotArmed`), the page and panel (`StackedPanel`, `Expanded`, `Filtered`, `BotShown`, `TabsMany`, `TabOpen`), and the chat draft (`AfterBackslash`, `EmptyDraft`, `NotHeld`, `Sending`, `NotQueued`, `WordStart`, `FailedRun`). `Cond::default` is the closed and idle screen, which is what a caller uses when it needs the rows that bind there.

`Action` is what a key does, and the variants read in groups: focus and selection, the bot and tab order (`NextTab`, `PrevTab`, `CloseTab`, `NextBot`, `PrevBot`, `ExpandPage`, `CollapsePage`), the page and card, the palette, help, health and detail panels, the prompt's answer, the typed line's caret and its deletes, the chat's send, stash, search and history, and the way out. `Action::Pick` and `TypeChar` carry a payload slot the pressed character fills, and `Action::Exit` carries the exit key so the first press draws the hint and the second one quits.

`FooterLine` is where a label lands: `One` and `Two` are the footer's two lines, and `Help` is listed in the help panel and drawn on no footer line. `ExitKey` is the two keys that leave the screen, `CtrlC` and `CtrlD`, and `ExitKey::name` is how the exit hint writes one.

### Resolution

`next_waiting_key()` returns the label of the key bound to the next waiting question, such as `Alt+N`, so a line that sends the reader to the next question never types the key itself.

`resolve(&stack, &key, &cond)` returns the `Action` of the first row that matches, or `None`. It walks the context stack from its first entry, and inside one context it walks the table in the order `rows()` yields. A context nearer the front of the stack therefore wins over one further back, and a row nearer the front of the table wins inside one context. `resolve_in` takes the rows a caller hands it, so a test proves the walk on its own table.

`rows()` yields the tables in this order: `STACK_ROWS`, then `SHELL_ROWS` up to `SHELL_SPLIT`, then `CHAT_ROWS`, then the rest of `SHELL_ROWS`, then `STACK_BACK_ROWS`, `OVERLAY_ROWS` and `HEALTH_ROWS`. `SHELL_SPLIT` is 9 and marks the first shell rows (the focus and panel movement rows), so the chat rows sit between them and the shared shell keys. `STACK_ROWS` come first so `Enter` and `Esc` on a bot in the panel stacked above the page act on the panel rather than the row behind it. `STACK_BACK_ROWS` come after the shell rows, so `Esc` on the expanded stacked page gives the panel its rows back only once nothing nearer took the key.

`action_for` fills the pressed character into the action a row carries. A `Digit` match on a `Pick(_)` row becomes the digit pressed, and a `Printable` match on a `PaletteType(_)` or a `TypeChar(_)` row becomes the character pressed. Any other match returns the row's action unchanged, so a row written without a payload slot keeps the value it holds.

`row_holds(&row, &cond)` reports whether every condition on one row holds, without looking at a key. The footer and the help panel call it so they list only the rows that can fire in the state the screen is in.

### The palette's view

`palette_entries` returns the rows the command menu lists: one row per distinct label, taken from the rows bound in the main context, on the page or on the card, in table order. `palette_entries_in` takes the rows a caller hands it. `palette_filtered` and `palette_filtered_in` narrow that list to the labels whose lowercased text contains the lowercased filter, and they keep the table order so typing a filter never reorders the menu.

`palette_action` returns the action of the first row with a label that is bound where the menu was opened, because one label can cover several rows. `palette_action_in` takes the rows to search. A label bound nowhere in that stack returns `None`.

`description_of` returns the description of the first row with a label anywhere in the table. `description_in` returns the description of the first row with that label that is bound in one stack and one set of facts, and falls back to the first row with the label anywhere. The stack-aware form exists because one label can name two keys that do different things where each binds, as `Enter` does on the prompt and in the message box.

`label_priority` orders the labels of one footer line. The exit key comes first and the help key next. The ways out, such as a back, a close, a quit and an exit, come next, then Tab, which moves focus between the panel and the page, and then everything else.

### The mouse labels

`SelectKey` names the key a terminal needs to select text while the screen captures the mouse: `Fn` on macOS Terminal, `Option` on iTerm2 and `Shift` on most other terminals, with `Shift` as the default. `lib.rs::select_key` picks the variant from the terminal program, the state carries it and `SelectKey::label` returns the label the help panel lists for it.

`MOUSE_LABELS` holds the six labels of the mouse group in the order the help panel shows them, and `MOUSE_HELP` holds the description of each, the three native selection labels included. `OPEN_LINK_LABEL` is `Cmd-click open link` on macOS and `Ctrl-click open link` everywhere else. These labels hold no key row, so the two description functions read their descriptions from `MOUSE_HELP`.

---

## 4. BOUNDARIES

| Boundary | Rule |
|---|---|
| Drawing | No file names a ratatui path, a colour, a weight, a border or a width. `RATATUI_TABLE` in `tests/architecture.rs` allows this module none, so nothing here can draw. |
| Imports | The crate modules this folder may name are `ids` and itself. The row files take their types from `super`. |
| State | Every row is a `&'static Row` and every function reads a stack, a key and a `Cond`. Nothing here changes the state, starts a process or writes a file. |
| One label, one entry | The status bar, the help panel and the menu all find a row by its label, so a label is the table's public name. Two rows that share a label share one footer place, one menu entry and one description. |
| Row order | The order inside a table is the precedence inside one context, so a row is written beside the rows of its own file and the order of the tables carries the rest. |
| Test code | `tests.rs` is declared under `#[cfg(test)]`, so `tests/architecture.rs` reads it as test code and never as a source of rows. |

`state/context.rs` builds both halves of a press: `context_stack` returns the contexts the screen stands in and `cond` returns the facts a row reads. `update/mod.rs` calls `resolve` with those two. `components/footer_keys.rs` reads `rows`, `row_holds`, `acts_off_card` and `label_priority`, and `update/overlay.rs` reads `acts_off_card` to tell the keys a card out of the window still takes. `state/help.rs` reads `rows`, `row_holds`, `description_in` and the mouse labels. `state/palette.rs` reads `rows`, `row_holds`, `resolve` and `description_in` to describe the keys its menu offers.

---

## 5. VALIDATION

Run from the repository root.

```bash
cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --lib
cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --test architecture
cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --test render_keys
```

The first command runs the `tests.rs` module with the rest of the crate's unit tests. The second runs the import table this folder must keep. The third proves every bound key draws in the context it binds. Expected result: each target prints a `test result: ok` line and cargo exits 0.

---

## 6. RELATED

- [`../README.md`](../README.md) the modules of the bots-ui binary
- [`../style/README.md`](../style/README.md) the style sheet and the sizes the footer draws with
- [`../components/README.md`](../components/README.md) the parts that draw the labels this table holds
- [`../../README.md`](../../README.md) the crate: build, run, keys and exit codes
- [`../../tests/README.md`](../../tests/README.md) the integration tests
- [the module layout design](../../../../../../../specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/010-ui-architecture/design/ui-architecture.md) the design document for the module layout
