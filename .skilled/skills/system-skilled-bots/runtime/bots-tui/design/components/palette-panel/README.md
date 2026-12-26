---
title: "Palette panel"
description: "The docked command menu with its filter line and entries and last command row."
trigger_phrases:
  - "bots tui command menu"
  - "bots tui palette panel"
version: 1.0.0.0
---

# Palette panel

---

## 1. OVERVIEW

The docked command menu that lists the commands for the place where it opens.

**Anatomy.**

- **Rule.** The panel docks at the foot of the pane. It has one column in from each edge. One bold rule in Frame Blue is its first row where the pane gives it a row. In a pane under six rows the rule has no row of its own.
- **Title row.** The title row has `Commands` at the left in bold Text. The count is in Faint at the right where room allows. The count reads like `1 of 3`.
- **Blank row.** A blank row follows the title row where the head keeps it.
- **Filter line.** Where the head keeps it the filter line has `/` and the typed words after it in Text.
- **Refusal row.** Where the head keeps the row under the filter line it shows a refusal in Error Red or it stays blank.
- **Chosen mark space.** Every entry reserves two cells at the left for the chosen mark. Other entries leave the two cells blank.
- **Name column.** The entry name is in Text. Names pad to one shared column. The column has at least two cells after the longest name in view. It is at least nine cells wide.
- **Matched letters.** Letters matched by the first typed word are bold in the name.
- **Run mark.** A run entry names its age. Its detail starts with its state mark and one space.
- **Detail words.** The words after the name are in Faint. Long detail ends with `…`.
- **Key at end.** Where an entry has a key the key stays whole at the end after the separator `·`.
- **Confirm rows.** A blank row can come before confirm rows under the entries. In a low pane the entries give way to confirm rows first. The head then gives up its blank rows and then the filter line. Where confirm rows cannot stand whole the panel shows `Make the window taller.` in Text in their place.
- **Last command row.** Where the panel keeps a row for it the last row names the real command of the chosen verb or run entry in Faint. A long command keeps both ends and cuts the middle with `…`.

**States.**

| State | What the reader sees |
|---|---|
| `all` | The unfiltered list for this place. The first entry is chosen |
| `filtered` | The filter line reads `/r`. Only matching entries are shown. Matched letters are bold |
| `no match` | The title count reads `0 of 0`. A row reads `Nothing matches zzz.` |
| `none armed` | No entry has a chosen mark or a band. Matched letters are still bold. `Enter` runs nothing until an arrow arms a row |
| `scrolled` | A short panel shows a window of entries ending on the last entry. The last entry is chosen |

**Keys.**

- `Ctrl+P` opens the menu. `/` opens the menu when the slash does not start typed text.
- Printable keys type into the filter. The selection goes back to the first entry. A refusal clears when the filter changes.
- The first line of a paste types into the filter outside confirm rows.
- `Backspace` deletes the last filter character. The selection goes back to the first entry.
- `↑` and `↓` move the chosen entry. The first arrow arms the first entry when no entry is armed.
- `Enter` runs the chosen entry where one is armed. A verb entry raises confirm rows. A pass entry for a question read to its end raises confirm rows. A pass entry for an unread question opens its question card.
- `Esc` closes the menu outside confirm rows. `Ctrl+C` closes the menu as well.
- With the mouse on a click on an entry chooses it and runs it as `Enter` would outside confirm rows.
- With the mouse on a click outside the panel closes the menu outside confirm rows.
- With the mouse on the wheel arms the first entry or moves the chosen entry by one row outside confirm rows.

**Looks by terminal.**

- **Truecolour and 256 colours:** The rule is Frame Blue and bold. The title is bold Text. The filter line and entry names are Text. The count and detail words and last command row are Faint. A refusal is Error Red. The chosen entry is on a band across the whole panel width. A run mark has the ink of its state. A run that asked and no longer waits has its mark in Secondary.
- **16 colours:** Words take the nearest words of the reader palette. The title and matched letters are bold and reversed. The chosen mark at the left is bold and reversed. No band is under the chosen entry. A needs-you run mark is bold where the run has not settled.
- **Mono:** No colour or band is shown. The rule is bold. The title and matched letters and chosen mark are bold and reversed. Run marks keep their signs.
- **`--ascii`:** The rule and separator are `-`. Cut text takes `...`. Run marks take `!` for needs you, `*` for working, `o` for scheduled, `+` for done, `-` for stopped, `x` for failed, `r` for recurring and `?` for unknown. A rich colour frame keeps `>` as the chosen mark. A 16-colour frame leaves the chosen mark blank. No band is drawn in an ASCII frame.

**Usage.**

- Use this docked panel where the command menu belongs at the foot of the pane.
- Type to narrow the list. Press an arrow once to arm the first row where the filter matched only inside a word. Then use the arrows to move.
- Use the confirm rows under the entries for a second ask before a verb or a pass for a question read to its end sends.
- Use the slash list under the input instead on a conversation where the menu rides under the input.
- Use the help panel instead to read the keys for the current place.

Rust: `draw_palette(frame, body, state, look)`.

---

## 2. PICTURE

![Every state of the palette panel](palette-panel.png)

---

## 3. SOURCE

- [`palette_panel.rs`](palette_panel.rs)
