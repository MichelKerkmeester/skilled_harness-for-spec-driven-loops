---
title: "Status mark"
description: "The one sign and colour that say how a run stands, the same in every list of the bots terminal app."
trigger_phrases:
  - "bots tui status mark"
  - "run state sign"
version: 1.0.0.0
---

# Status mark

---

## 1. OVERVIEW

The one sign in front of a run, a bot or a question that says how it stands.

**Anatomy.** One cell with one sign. The sign comes from the glyph table of the style sheet and its colour from the mark role of the same state. The part draws no blank around itself, so the row that holds it sets the distance to the next word. It never paints a fill behind the sign.

**States.**

| State | Sign | Colour | Meaning |
|---|---|---|---|
| `needs you` | `?` | Attention Yellow | A run or a question waits for your answer |
| `working` | `◐` | Work Blue | A run is at work |
| `scheduled` | `◌` | Scheduled Faint | A run is planned |
| `done` | `✓` | Done Green | A run finished |
| `stopped` | `⊘` | Stopped Faint | Someone stopped the run |
| `failed` | `×` | Failed Dot | A run failed |
| `recurring` | `↻` | Recurring Faint | A routine that runs again and again |
| `unknown` | `◇` | The terminal's own text colour | The app does not know this state yet |

A question that no longer waits keeps the sign of its state in the quiet hint colour, because yellow always asks for an answer. `standing_mark` makes that choice.

**Keys.** None. The mark is never the target of a key or a click by itself. The row around it takes them.

**Looks by terminal.**

- **Truecolour and 256 colours:** the sign in the ink of its state.
- **16 colours:** the nearest colour of the reader's own palette. `needs you` is bold here, because yellow alone is weak on many palettes.
- **Mono:** no colour at all. Each state has its own sign, so the meaning stays.
- **`--ascii`:** the plain stand-ins `!` for needs you, `*` working, `o` scheduled, `+` done, `-` stopped, `x` failed, `r` recurring and `?` unknown. Note that `?` means unknown here and needs you everywhere else.

**Usage.**

- Use it in front of anything that has a run state. Never write a sign of your own for one.
- Always put a word near it that says the same, so nobody has to learn the signs.
- Take the colour from `state_color` when a word beside the mark shares its meaning.
- Use `standing_mark` for a question in a list, since it knows whether the question still waits.
- A new run state needs a sign in both columns of the glyph table, a mark role and a row on this page.

Rust: `marker(state, look)`, `state_color(look, state)` and `standing_mark(standing, look)`.

---

## 2. PICTURE

![Every state of the status mark](status-mark.png)

---

## 3. SOURCE

- [`status_mark.rs`](status_mark.rs)
