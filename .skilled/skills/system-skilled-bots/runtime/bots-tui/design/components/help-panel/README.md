---
title: "Help panel"
description: "The docked panel that lists keys by section under one rule."
trigger_phrases:
  - "bots tui help panel"
  - "bots tui keys list"
version: 1.0.0.0
---

# Help panel

---

## 1. OVERVIEW

The docked panel that lists the keys for the current place by section.

**Anatomy.**

- **Rule.** The panel docks at the foot of the pane. It has one column in from each edge. One bold rule in Frame Blue is its first row where the pane gives it a row. In a pane under six rows the rule has no row of its own.
- **Section heading.** A section name has a row of its own in bold Text.
- **Key rows.** Key rows under the heading are regular Text. The key words are at the left. The description is beside the key words where the width allows. A long description wraps under the description column. Where the width cannot hold key words and description side by side the description goes under the key words two cells in.
- **Blank row.** One blank row is between two sections.
- **Rows below count.** The panel height follows the key list under the rule. It is never taller than the pane. Where the list goes on and room allows the last shown row is a count of the rows below in Text regular. The count uses the longest form that fits. It can shrink to the down sign alone.

**States.**

| State | What the reader sees |
|---|---|
| `whole` | The list starts at its first section row in a tall body |
| `scrolled` | A short body starts the list two rows in. It ends with the count of the rows below |

**Keys.**

- `?` opens the panel while the message is empty. It closes the panel while the panel is open.
- `↑` and `↓` scroll the list by one row.
- `PageUp` and `PageDown` scroll the list by one page.
- `Esc` closes the panel. `Ctrl+C` closes the panel as well.
- `Ctrl+P` closes this panel and opens the command menu.
- With the mouse on the wheel scrolls the list by one row. Clicks inside the panel do nothing.

**Looks by terminal.**

- **Truecolour and 256 colours:** The rule is Frame Blue and bold. Section names are bold Text. Key rows are regular Text. The count of rows below is regular Text. No fill is behind the rows.
- **16 colours:** Words take the nearest words of the reader palette. Section names are bold and reversed. The rule stays bold in its nearest word.
- **Mono:** No colour is shown. Section names keep bold and reverse video. The rule keeps bold. Key rows stay regular.
- **`--ascii`:** The rule is `-`. The down sign in the count is `v`. No band is behind any row.

**Usage.**

- Use this panel to read the keys for the place where the panel opened.
- Use the command menu instead to run a named command now.
- Use the footer keys instead where only the most needed keys are wanted.

Rust: `draw_help(frame, body, state, look)`.

---

## 2. PICTURE

![Every state of the help panel](help-panel.png)

---

## 3. SOURCE

- [`help_panel.rs`](help_panel.rs)
