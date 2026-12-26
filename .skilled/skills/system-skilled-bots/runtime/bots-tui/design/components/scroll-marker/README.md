---
title: "Scroll marker"
description: "The line that counts what a scrolled page hides and names the way back."
trigger_phrases:
  - "bots tui scroll marker"
  - "lines above below marker"
version: 1.0.0.0
---

# Scroll marker

---

## 1. OVERVIEW

The line that counts what a scrolled page hides and names the way back.

**Anatomy.**

- **Opening.** Every form opens with two blank cells and one arrow.
- **Earlier count.** The earlier form counts display lines above the window. It reads `1 line above` for one line and `<n> lines above` for more lines. It names `PgUp` after the count.
- **Named operator line.** The earlier form may name the first line of the newest operator message wholly above the window after the count in Faint. That name is cut to the row with `…`.
- **Earlier lines form.** Where no message is wholly above the window and only part of the first message shows above it the earlier lines form shows the count with no named line. On a narrow row it drops `PgUp` first and then drops the count words apart from the number and then shows the arrow alone.
- **Newer count.** The newer form counts newer messages below the window. Its full form reads `1 newer message` for one message and `<n> newer messages` for more messages with `Jump to bottom` and `End` after it. The next form reads `<n> newer` with `Jump to bottom` after it. The next form reads `Jump to bottom` with no count and no `End`. The last form is the arrow alone.
- **No newer message.** With no message below the window the newer form reads `Jump to bottom` with `End` after it where that form fits and then `Jump to bottom` with no `End` and then the arrow alone.
- **Below count.** The below form counts the lines of a turn too tall for the window under its last row. It reads `1 more line` for one line and `<n> more lines` for more lines.
- **Below shortening.** Where the command acts here the longest fitting form shows: the count with `/transcript read all` and then the count with `/transcript` and then `<n> more` and then the arrow alone. Under an open question the longest fitting form shows the count alone first and then `<n> more` and then the arrow alone.
- **Marker ink.** The count and the key words and the command are in Text. The named operator line is in Faint.

**States.**

| State | What the reader sees |
|---|---|
| `earlier` | Two blank cells and `↑ 3 lines above · PgUp` in Text. |
| `newer whole` | Two blank cells and `↓ 3 newer · Jump to bottom` in Text at 40 columns. The longer form with `End` does not fit at 40 columns. |
| `newer short` | Two blank cells and `↓ Jump to bottom` in Text at 20 columns. |
| `newer bare` | Two blank cells and the down arrow alone at 8 columns. |
| `below whole` | Two blank cells and `↓ 26 more lines · /transcript read all` in Text. The whole form fills 40 columns to the last cell. |
| `below bare` | Two blank cells and the down arrow alone at 8 columns. |

**Keys.**

- `PgUp` pages the transcript up by one page.
- `End` jumps to the bottom of the transcript at rest. While typing a draft `End` moves the caret to the end of its draft line and at the end of the draft it also jumps the transcript to the bottom.
- A click on an earlier marker jumps to the top of the transcript. A click on a newer marker jumps to the bottom of the transcript. A click on a below marker has no jump of its own.
- Typing `/transcript read all` in the slash list under the input and pressing `Enter` opens the whole transcript viewer where no open question holds the keys. The short `/transcript` form names the same command.

**Looks by terminal.**

- **Truecolour and 256 colours:** The marker is Text at regular weight. A named operator line is Faint after the count.
- **16 colours:** The marker takes the terminal's own text colour and the named line takes the dark grey palette word. No weight changes.
- **Mono:** No colour shows. The same arrows and the same words show at regular weight and the arrow direction carries the side.
- **`--ascii`:** The up arrow sign is `^` and the down arrow sign is `v`. The middle dot sign is `-`. A cut name ends in `...`. Colours follow the tier.

**Usage.**

- Use the earlier marker at the top of a scrolled transcript window that hides lines above it.
- Use the earlier lines form where only part of the first message shows above the window and no message is wholly above it.
- Use the newer marker at the foot of a window that hides newer messages below it.
- Use the below form under the last row of a turn too tall for the window.
- Draw no marker at an end the window already shows in full.

Rust: `newer_marker(n, width, look)`, `earlier_line(lines, width, look)`, `earlier_line_naming(lines, above, width, look)`, `earlier_lines_line(lines, width, look)`, `newer_line(n, width, look)` and `below_line(n, width, look, read_all)`.

---

## 2. PICTURE

![Every state of the scroll marker](scroll-marker.png)

---

## 3. SOURCE

- [`scroll_marker.rs`](scroll_marker.rs)
