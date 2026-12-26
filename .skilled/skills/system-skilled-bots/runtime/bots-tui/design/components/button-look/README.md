---
title: "Button look"
description: "How live button words draw at rest and under the pointer and chosen and pressed, over the ink the words already carry."
trigger_phrases:
  - "bots tui button look"
  - "button at rest chosen pressed"
  - "button hover look"
version: 1.0.0.0
---

# Button look

---

## 1. OVERVIEW

The fill and the marks that say a word acts as a button now.

**Anatomy.**

- **Button cells.** The part patches only the button cells of a line and leaves every cell outside those cells alone.
- **Words and ink.** It changes no word and moves no column. The words keep their own ink so a warning word inside a button still reads as a warning.
- **Fill at rest.** A standing-out button has the Button fill behind its cells where the look holds a fill.
- **Lit fill.** A button under the pointer or chosen has the Button Lit fill behind its cells where the look holds a fill.
- **Brackets.** Where no fill draws a standing-out button has brackets in place of the blank cell at each end.
- **Underline.** Where no fill draws a button under the pointer has an underline under its words.
- **Pressed video.** Reversed video is on the words while the pointer button stays down on the button.

**States.**

| State | What shows |
|---|---|
| `rest` | A standing-out button has the Button fill at truecolour and 256 colours. It has brackets where no fill draws |
| `under the pointer` | The Button Lit fill is behind the words at truecolour and 256 colours. An underline is under the words where no fill draws |
| `chosen` | The Button Lit fill is behind the words at truecolour and 256 colours. No fill draws at 16 colours or in mono or under `--ascii` and a standing-out button has brackets there |
| `pressed` | The lit button is in reversed video while the pointer button stays down |
| `a word under the pointer` | A plain word lights only while the pointer is on it and shows no brackets and no fill at rest |

**Keys.**

- No key draws this look by itself.
- A key choice made by the holding row shows as the chosen look.
- With mouse capture on a pointer press on a live button shows the pressed look. A release on the same button runs it.

**Looks by terminal.**

- **Truecolour and 256 colours:** A standing-out button at rest has the Button fill. A button under the pointer or chosen has the Button Lit fill. A pressed button under the pointer adds reversed video over its lit fill. A word that only lights under the pointer has no fill at rest.
- **16 colours:** No fill draws because both button inks fall to the terminal own ground at this tier. A standing-out button takes brackets in its end blanks. A button under the pointer takes an underline. A pressed button takes reversed video. Chosen alone adds no mark beyond those brackets at this tier.
- **Mono:** No colour draws and no fill draws. A standing-out button takes brackets. A button under the pointer takes an underline. A pressed button takes reversed video. Chosen alone adds no mark at this tier beyond the brackets on a standing-out button.
- **`--ascii`:** No fill draws. Brackets stay as `[` and `]`. A button under the pointer takes an underline. A pressed button takes reversed video. Chosen alone adds no mark at this tier beyond the brackets on a standing-out button.

**Usage.**

- Use it on live button words on a question card and on a footer hint under the pointer and on take-back words under the pointer.
- Stand a button out at rest only where the button should show at rest.
- Leave the stand-out mark off a footer hint and off take-back words so plain words light only under the pointer.
- Leave a blank cell at each end of the button cells.
- Use plain words instead for text that does nothing now.

Rust: `button_cells(look, line, cells, shows)`.

---

## 2. PICTURE

![Every state of the button look](button-look.png)

---

## 3. SOURCE

- [`button_look.rs`](button_look.rs)
