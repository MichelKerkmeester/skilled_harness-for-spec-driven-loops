---
title: "Too small"
description: "The one line the shell draws on a terminal too small to use, with the size it needs and the key that leaves it."
trigger_phrases:
  - "bots tui too small"
  - "terminal too small line"
  - "resize terminal message"
version: 1.0.0.0
---

# Too small

---

## 1. OVERVIEW

The one line for a terminal below the size the shell can draw.

**Anatomy.**

- **Line.** One line is on the first row in Text at regular weight. No mark opens it.
- **Full line.** It reads `Too small <cols>x<rows> · needs 24x8 · Ctrl+D Exit` where the width holds the full line. The first size is the actual size. The needed size is 24x8.
- **Shorter line.** It reads `Too small · Ctrl+D Exit` where the full line does not fit and that shorter line fits.
- **Shortest line.** The fallback line is `Ctrl+D Exit` where the shorter line does not fit. The area clips it when the width is below its full width.

**States.**

| State | What you see |
|---|---|
| `one` | One line on the first row. It reads `Too small · Ctrl+D Exit` in this frame |

**Keys.** `Ctrl+D` leaves the app in one press on this screen. No click acts on the line.

**Looks by terminal.**

- **Truecolour and 256 colours:** The words are in Text. No fill is behind them.
- **16 colours:** The words have the terminal's own text colour. No fill is behind them.
- **Mono:** No colour draws. The words stay at regular weight.
- **`--ascii`:** The separator is `-` in place of `·`. The other words stay as they are.

**Usage.**

- Use it only below the floor. The floor is a width under 24 columns or a height under 8 rows.
- Resize to at least 24 columns and 8 rows for the normal screen. The shell draws the normal screen at that size and larger.

Rust: `line(cols, rows, look)` and `draw(frame, area, look)`.

---

## 2. PICTURE

![Every state of the too small](too-small.png)

---

## 3. SOURCE

- [`too_small.rs`](too_small.rs)
