---
title: "Pane frame"
description: "The frame of one pane with its title and its lines and an optional input at its foot."
trigger_phrases:
  - "bots tui pane frame"
  - "pane title rule and input"
  - "terminal pane frame"
version: 1.0.0.0
---

# Pane frame

---

## 1. OVERVIEW

The frame of one pane: its title and its lines and an optional input at its foot.

**Anatomy.**

- **Cleared area.** The frame clears the whole pane rectangle before it draws anything else.
- **Top rule.** In the short form the top row is a rule across the full width. An empty title leaves that rule whole.
- **Title on the rule.** In the short form the title shows on the top rule at the first column of the pane. One blank cell follows the title and the rule shows again after the blank where room allows.
- **Title row.** On a tall frame with title rows the title has the first row to itself.
- **Rule under the title row.** A rule across the full width shows under the title row when the frame is ruled and the pane is taller than three rows.
- **Body lines.** The body lines show inside the rules where rules draw. No side rule shows and the lines use every column of the pane. The lines keep the rows above the input.
- **Short panes.** Below three rows no rule shows and the lines use every row.
- **Picked row.** A picked body row has a fill across the full width of the pane where the sheet gives the selection a fill.
- **Web link.** An `http://` or `https://` address in the body lines has link wrapping where the terminal supports links. The visible words keep their colour and weight.
- **Input top edge.** A top edge row shows above the input rows when the caller gives one and the pane has room for the edges and the input rows.
- **Input rows.** The input rows show at the foot inside the frame. They take the last rows of the text rectangle inside the rules. Rows that do not fit give way at the top so the caret row stays in view. Where the edges do not fit the input rows show alone.
- **Input bottom edge.** A bottom edge row shows below the input rows only where the caller gives one and the framed edges fit.
- **Bottom rule.** From three rows of height the last row is a rule across the full width.

**States.**

| State | What the reader sees |
|---|---|
| `narrow` | A focused pane 80 columns by 10 rows. The title shows on the top rule. Four body lines show under it. One input row shows at the foot between two edge rows. |
| `wide chat` | A focused pane 120 columns by 10 rows. The title shows on the top rule. Two body lines show under it. No input shows in the pane. |
| `open chat` | An open chat pane 80 columns by 22 rows with no title. The top rule shows whole. The talk shows a failed run with its reason. The question of the bot shows under it and above the input. |
| `file list` | An open chat pane 80 columns by 22 rows with no title. The file list shows above the input. The chosen path `notes.md` shows after the focus mark. |

**Keys.** No key or click acts on the frame itself. A click in the body lines reaches the row under the pointer. A click in the input of a chat pane moves the caret to the clicked cell. Typing goes to the input rows while the input has focus. A Ctrl-click or Cmd-click on an `http://` or `https://` link in the body lines opens it.

**Looks by terminal.**

- **Truecolour and 256 colours:** The rules are in Rule. The focused title is Text in bold and the quiet title is Secondary. A picked row has its fill across the pane.
- **16 colours:** The nearest palette colours take their place. The focused title stays bold. The rules have a dim weight and no fill shows behind a picked row.
- **Mono:** No colour shows and no fill shows. The focused title stays bold and the rules stay dim. The words and the rules carry the meaning.
- **`--ascii`:** The rule sign is `-`. A title cut short ends in `...`. Colours follow the tier and no fill shows.

**Usage.**

- Use the frame for one pane with a title and body lines and an optional input at its foot.
- Use the rule part alone when a pane needs only its rules and its title and no body lines or input placed inside them.
- Use the panel part instead for a panel docked at the foot over the page under a bold Frame Blue rule.

Rust: `list_rect(area, titled)`, `body_lines_rect(area, titled, conversation, under)`, `composer_window(lines, caret_row, height)`, `row_at(area, titled, conversation, composer, keys, column, row)`, `band(frame, rect, lines, look)`, `link_cells(frame, rect, look)`, `paint(frame, area, look, body, composer, caret, focused)`, `paint_open(frame, area, look, body, composer, caret, focused, ruled)`, `LinkRuns::new(inner)`, `LinkRuns::inner(&self)` and `Composer::rows_under(&self)`.

---

## 2. PICTURE

![Every state of the pane frame](pane-frame.png)

---

## 3. SOURCE

- [`pane_frame.rs`](pane_frame.rs)
