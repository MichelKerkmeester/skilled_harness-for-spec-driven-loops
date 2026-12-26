---
title: "Selection mark"
description: "The reversed cells a pointer selection covers, over the glyphs and inks the covered rows already draw."
trigger_phrases:
  - "bots tui selection mark"
  - "text selection cells"
  - "drag selection look"
version: 1.0.0.0
---

# Selection mark

---

## 1. OVERVIEW

The reversed video on the cells a pointer selection covers.

**Anatomy.**

- **Covered cells.** The part patches each covered cell inside its region and leaves every other cell alone.
- **Glyphs and inks.** It changes no glyph and it changes no ink and it lays no fill of its own. Covered cells keep the glyph and the ink and the ground they already draw.
- **Reverse video.** Reverse video alone marks the covered cells so the terminal swaps ink and ground where those cells are.
- **Region edge.** The region stops at the screen edge.

**States.**

| State | What shows |
|---|---|
| `two rows` | The tail of the first row and the head of the next row are reversed in reading order |

**Keys.**

- With mouse capture on a drag in body text selects cells from the press point to the pointer.
- A drag that starts on a button selects nothing.
- A release copies the selected text and a selection of blanks only copies nothing.
- A double click selects the word or path or link under the pointer.
- A triple click selects the drawn text on the row under the pointer.
- Ctrl+Shift+C copies the current selection again.

**Looks by terminal.**

- **Truecolour and 256 colours:** Covered cells are in reversed video and keep the ink and ground each cell already draws.
- **16 colours:** Covered cells are in reversed video and keep the reader palette colours each cell already draws.
- **Mono:** Covered cells are in reversed video with no colour at all.
- **`--ascii`:** Covered cells are in reversed video and keep the stand-in glyphs the rows beneath already draw.

**Usage.**

- Use it on cells a pointer drag covers.
- Use it on the word a double click selects and on the line a triple click selects.
- Use the picked row band instead for the row a key or a click chose in a list.
- Use this mark only for cells the pointer selected.

Rust: `draw(frame, region, covers, look)`.

---

## 2. PICTURE

![The selection mark over two rows](selection-mark.png)

---

## 3. SOURCE

- [`selection_mark.rs`](selection_mark.rs)
