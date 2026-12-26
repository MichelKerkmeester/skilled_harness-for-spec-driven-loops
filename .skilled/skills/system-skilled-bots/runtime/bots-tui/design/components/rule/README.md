---
title: "Rule"
description: "The plain top and bottom rules of a pane with its title on the top rule."
trigger_phrases:
  - "bots tui pane rule"
  - "terminal pane title rule"
version: 1.0.0.0
---

# Rule

---

## 1. OVERVIEW

The plain rules at the top and bottom of a pane with the pane title on the top rule.

**Anatomy.**

- **Top rule.** In the short form the top row is a rule across the full width.
- **Title on the rule.** In the short form the title shows on the top rule at the first column of the pane. One blank cell follows the title and the rule shows again after the blank where room allows. An empty title leaves the top rule whole.
- **Title row.** On a tall frame with title rows the title has the first row to itself.
- **Rule under the title row.** A rule across the full width shows under the title row when the frame is ruled and the pane is taller than three rows.
- **Long title.** A long title is cut by cells and ends in `…`.
- **Title ink.** The focused title is Text in bold and the quiet title is Secondary. A span in the title keeps the ink its caller gives it.
- **Bottom rule.** The bottom row is a rule across the full width.
- **Sides and corners.** No side rule shows and no corner shows.
- **Small panes.** Nothing draws below two columns or below two rows.
- **Rule ink.** The rule is in Rule in both forms.

**States.**

| State | What the reader sees |
|---|---|
| `focused with counts` | A pane 60 columns by 4 rows. The title reads `Bots 7 · 2 need you` with `Bots 7` in bold Text and the count part in Attention Yellow. A blank cell follows the title and the top rule shows again after it. The bottom rule shows whole. |
| `quiet` | A pane 40 columns by 3 rows. The title `hello` shows on the top rule in Secondary. The bottom rule shows whole. |
| `a long title` | A pane 16 columns by 3 rows. The focused title `Activity and more` is cut and ends in `…` with one blank cell at the right edge. The bottom rule shows whole. |

**Keys.** None. The rule and the title are never the target of a key or a click by themselves. The lines inside the pane take them.

**Looks by terminal.**

- **Truecolour and 256 colours:** The rule is in Rule at regular weight. The focused title is Text in bold and the quiet title is Secondary.
- **16 colours:** The nearest palette colours take their place. The rule has a dim weight. The focused title stays bold.
- **Mono:** No colour shows. The focused title stays bold and the rule stays dim. The quiet title is regular weight with no colour.
- **`--ascii`:** The rule sign is `-`. A title cut short ends in `...`. Colours follow the tier.

**Usage.**

- Use it for the rules and title of a pane on a framed screen.
- Use the title alone when a pane is open on the page and shows no rule around its caption.
- Use the panel part instead for a panel docked at the foot over the page under a bold Frame Blue rule.
- Use the pane frame instead when the pane also needs its body lines and its input placed inside the rules.

Rust: `caption_line(width, title, focused, look)`, `title_on_rule(frame, (x, y), width, title, focused, look)` and `draw(frame, area, title, focused, ruled, look)`.

---

## 2. PICTURE

![Every state of the rule](rule.png)

---

## 3. SOURCE

- [`rule.rs`](rule.rs)
