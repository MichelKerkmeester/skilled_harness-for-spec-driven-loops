---
title: "Panel"
description: "The bold top rule and shared rows of a docked panel over the page."
trigger_phrases:
  - "bots tui docked panel"
  - "terminal panel top rule"
version: 1.0.0.0
---

# Panel

---

## 1. OVERVIEW

The top rule and shared rows of a docked panel over the page with a bordered box as its other form.

**Anatomy.**

- **Top rule.** In the docked form the top row is one rule across the full width of the panel. It is Frame Blue in bold and it is the only frame mark of a docked panel.
- **Short docked panels.** A pane under six rows gives a docked panel no rule row.
- **Rows under the rule.** The rows under the top rule cover the rectangle below it with blank rows included. No fill shows behind those rows on this sheet at any tier and the rows keep the colours of the page.
- **Bordered box.** The other form draws a plain border on all four sides. One blank column shows inside the left side and one blank column shows inside the right side.
- **Box title.** The box title shows on the top border. The border and the title take the style the caller gives the box.
- **Count above the box.** A nonzero count of hidden rows above the box shows at the right end of the top border with the up arrow and the number.
- **Inside rows.** The rows inside the box show between the side borders with the blank columns at each side.
- **Count below the box.** A nonzero count of hidden rows below the box shows at the right end of the bottom border with the down arrow and the number.
- **Bottom border.** The bottom border closes the box.

**States.**

| State | What the reader sees |
|---|---|
| `plain` | A bordered box 40 columns by 7 rows titled `Approval`. One row inside reads `status   ready`. No count shows on either edge. |
| `above` | The same box with `↑2` at the right end of the top border. The count names two hidden rows above the box. |
| `below` | The same box with `↓3` at the right end of the bottom border. The count names three hidden rows below the box. |
| `both` | The same box with `↑2` at the right end of the top border and `↓3` at the right end of the bottom border. |

**Keys.** None act on the top rule or on the box. The rows inside a panel take the keys of that panel.

**Looks by terminal.**

- **Truecolour and 256 colours:** The top rule is Frame Blue in bold. No fill shows behind the rows under it. A bordered box takes the style its caller gives it.
- **16 colours:** The top rule takes the nearest blue palette word and stays bold. No fill shows behind the rows under it.
- **Mono:** No colour shows and no fill shows. The top rule stays bold. The box has the weight its caller gives it.
- **`--ascii`:** The top rule sign is `-` and the box top and bottom borders are `-`. The box sides are `|` and the box corners are `+`. The up count sign is `^` and the down count sign is `v`. Colours follow the tier.

**Usage.**

- Use the top rule over the rows of a panel docked at the foot over the page.
- Use the bordered box form where a panel needs a border of its own. Give it a count where it hides rows above the box or below the box so the edge names the hidden rows.
- Use the rule part instead for the plain Rule rules of a pane on a framed screen.

Rust: `rule_line(look, width)`, `raise(frame, rect, rule_rows, look)` and `block(look, title, above, below, style)`.

---

## 2. PICTURE

![Every state of the panel](panel.png)

---

## 3. SOURCE

- [`panel.rs`](panel.rs)
