---
title: "Palette confirm"
description: "The confirm question rows under the command menu entries."
trigger_phrases:
  - "bots tui confirm line"
  - "bots tui palette confirm"
version: 1.0.0.0
---

# Palette confirm

---

## 1. OVERVIEW

The words under the menu entries that ask once more before a bot command or a no-questions pass sends.

**Anatomy.**

- **Rows.** This part has no panel and no rule and no title of its own.
- **Supplied lines.** It takes words whole from the menu layout. It splits the words at each line break.
- **Wrapping.** Each part wraps to the width the caller gives. A long supplied line wraps at spaces where it can. Every row has the one style the caller sets. These rows add no blank row and no mark. They do not cut supplied text.
- **Verb form.** A verb form names the verb and the bot. It says what the verb does. Its next supplied row puts the real command two cells in.
- **Pass form.** A pass form puts the question on its first supplied row. Its next supplied row names its length and its limit.
- **Taller row.** The panel uses the same rows for `Make the window taller.` where a confirm line cannot stand whole in the pane.

**States.**

| State | What the reader sees |
|---|---|
| `in the palette` | Confirm rows are under the menu entries after a blank row. The text names the verb and the bot and puts the real command on the next row two cells in |

**Keys.**

- A second `Enter` sends the verb or the pass where the confirm rows stand whole.
- `Esc` steps back to the entry list and clears the confirm.
- `Ctrl+C` closes the menu as well.
- Typing letters and paste do not reach the filter while the confirm rows stand. The letter `y` does nothing there.
- With the mouse on a click inside the panel does nothing while the confirm rows stand. A click outside the panel steps back to the entry list. The wheel does nothing while the confirm rows stand.

**Looks by terminal.**

- **Truecolour and 256 colours:** Rows take the style the caller sets. In the palette panel that style is Text ink at regular weight. No fill or band is behind these rows.
- **16 colours:** Rows take the style the caller sets at this tier. In the palette panel that style is the terminal's own text colour at regular weight. No fill is behind these rows.
- **Mono:** Rows take the caller style with no colour. In the palette panel that style stays regular. The words carry the whole ask.
- **`--ascii`:** These rows have no sign from the glyph table. The words read as the caller supplies them.

**Usage.**

- Use these rows only under menu entries for a verb or a pass that waits for a second `Enter`.
- Supply the text whole to these rows. These rows wrap supplied text and do not cut it.
- Use the slash list under the input instead where the menu rides under the input on a conversation.

Rust: `text_lines(text, width, style)`.

---

## 2. PICTURE

![Every state of the palette confirm](palette-confirm.png)

---

## 3. SOURCE

- [`palette_confirm.rs`](palette_confirm.rs)
