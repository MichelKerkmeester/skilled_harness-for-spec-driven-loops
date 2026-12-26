---
title: "Slash list"
description: "The commands that match the typed slash words under the input, with the chosen command marked and its detail beside its name."
trigger_phrases:
  - "bots tui slash list"
  - "slash commands under input"
  - "command list under input"
version: 1.0.0.0
---

# Slash list

---

## 1. OVERVIEW

The matching commands under the input while the slash words narrow the command menu to one short list.

**Anatomy.**

- **Place.** The list rides between the lower rule of the input and the two footer lines on a conversation page.
- **Lead blanks.** Entry rows start with three blanks at 40 columns or more. Entry rows start with no blanks below 40 columns. The count row and the no-match row start with the same lead blanks.
- **Mark slot.** Each entry row has a two-cell mark slot after the lead. The chosen row has `→ ` in the slot and every other entry row has two blanks in the slot.
- **Name column.** Names pad to one shared column. The column fits the longest shown name plus two blanks and holds nine cells at least.
- **Matched letters.** The letters the filter matches are bold in the name.
- **Detail words.** Detail words follow the name in Faint.
- **Key at the end.** An entry keeps any key at its end whole after a `·` separator and the detail words give way first.
- **Run name and mark.** A run entry name is its age with `run` in front. An older-steps entry name is its age with `steps` in front. A run state mark follows the name padding and stands before the detail words.
- **Count row.** A count row follows the entries when more commands match than entry rows show and the window leaves a spare row for it. It reads as the chosen position over total matches and it starts after the lead and two blanks so it aligns under the names.
- **No-match row.** A filter with no match shows one row with `Nothing matches` plus the filter words.
- **Confirm rows.** A confirm question takes its rows whole or draws nothing at all. Confirm rows start at the first column.
- **Window size.** At most five entry rows draw around the chosen row. A short window draws fewer rows and keeps one transcript row.

**States.**

| State | What shows |
|---|---|
| `first chosen` | Five rows show with the arrow on the first row and a count row follows |
| `later chosen` | Five rows show with the arrow on the third row and a count row follows |
| `narrowed` | Rows match the typed `r`. The arrow is on the first row and the matched letters are bold |
| `no match` | One row shows `Nothing matches zzz.` after the lead blanks |

**Keys.**

- A slash with an empty draft opens the menu. Ctrl+P opens the menu.
- Printable letters narrow the filter and Backspace deletes a filter character while no confirm question stands.
- Up and Down move the choice while no confirm question stands.
- Enter runs the chosen command when a row is armed and no confirm question stands.
- Esc closes the menu while no confirm question stands.
- Enter sends the confirm question and Esc steps back to the list while a confirm question stands.
- With mouse capture on a click on an entry row starts that entry through its confirm question where one waits.
- With mouse capture on a click outside the list closes the menu or steps back from a confirm question.
- A click on the count row or on the no-match row or on a confirm row names no command.

**Looks by terminal.**

- **Truecolour and 256 colours:** Names are in Text. Details and the count are in Faint. Matched letters are bold in Text. The words on the chosen row are bold and their cells take the selection fill and the chosen row wears `→`.
- **16 colours:** No fill draws. Names and details use the reader palette. The words on the chosen row are bold in reversed video and the chosen row wears `→`.
- **Mono:** No colour draws and no fill draws. The words on the chosen row are bold in reversed video and the chosen row wears `→`. Matched letters stay bold.
- **`--ascii`:** The arrow is `>`. The separator is `-`. Cut detail ends on `...`. No fill draws and the chosen row stays bold.

**Usage.**

- Use it under the input while the command menu rides on a conversation page.
- Use the palette panel part instead on any screen where the menu does not ride under the input.
- Keep the chosen row in view inside the five rows.
- Draw a confirm question whole or not at all.

Rust: `rows(state, look, width)`.

---

## 2. PICTURE

![Every state of the slash list](slash-list.png)

---

## 3. SOURCE

- [`slash_list.rs`](slash_list.rs)
