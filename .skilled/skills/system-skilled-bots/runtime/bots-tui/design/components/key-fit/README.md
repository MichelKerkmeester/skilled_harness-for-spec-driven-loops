---
title: "Key fit"
description: "The rule that shortens and drops footer keys on a narrow row so the most needed keys stay."
trigger_phrases:
  - "bots tui key fit"
  - "footer key fitting rule"
  - "narrow footer keys"
version: 1.0.0.0
---

# Key fit

---

## 1. OVERVIEW

The rule that shortens and drops keys on a narrow footer so the most needed keys stay.

**Anatomy.** This part draws nothing by itself. Its result has a chip, hints and a gap.

- **Chip.** The result has the chip word from the screen that uses the rule or it has no chip.
- **Hints.** Hints come in long words with the most needed hint first. The result has the hints that remain and the words each remaining hint has now.
- **Gap.** Row text has one blank cell at the left. The gap is four cells when the width given to the rule is 40 or more and two cells when the width is below 40.

When all parts fit with the chip, every hint keeps its long words. When the row is too wide, hints that say Move or Scroll after arrow signs go first. The remaining hints then take their shortest forms. The first remaining hint and the Esc hint keep a word in their shortest form at this stage and other hints can take the shortest form of all. A Ctrl hint that is not the first remaining hint can fall back to the key alone apart from `Ctrl+C Leave`. Some long hints have a short form with a word still in it. `Ctrl+N Next question` can become `Ctrl+N Next` and `Enter Read on` can become `Enter Read` and `i Show ids` can become `i Ids`. Below 28 columns `Enter Send Yes` starts as `Enter Yes` and `Enter Send No` starts as `Enter No`.

A `1 Yes` hint with a following `3 No` hint is one unit and every other hint is a unit on its own. Units drop from the end while the row is too wide apart from the first remaining unit and the unit with Esc. The chip goes when the row is still too wide with the chip or when a dropped unit holds a `1 Yes` hint or a `2 No` hint or a `3 No` hint. Dropped units then come back while they fit without the chip. When the fitted row has room, shown hints regain longer forms one hint at a time from the first remaining hint. Esc loses its word only when the row still does not fit after the chip has gone.

**States.**

This part draws nothing by itself and has no gallery states or picture of its own. Its picture is the footer-keys picture and it shows the fitting in [footer-keys](../footer-keys/README.md).

**Keys.** None act here because this rule draws no cells for a key or click to hit.

**Looks by terminal.**

- **Truecolour, 256 colours and 16 colours:** No change because this rule draws nothing by itself.
- **Mono:** No change and the hint words stay the same.
- **`--ascii`:** On screen the arrow signs read `^v` in place of `↑↓` and the left-right signs read `<>` in place of `←→`. Each sign is one cell wide so fitting does not change.

**Usage.**

- Use this rule for a footer row of hints that has to fit a width. Give hints in long words in order of need and include the Esc hint when the way out has to stay.
- Never shorten or drop hints in your own way on one screen. One rule has to fit all footers alike.
- Use [footer-keys](../footer-keys/README.md) instead when a screen needs the full footer bar with chip and status words. Use this page only when deciding how hints give way on a narrow row.

Rust: `fit_keys(chip, keys, width)` and `Fitted::text()`.

---

## 2. PICTURE

![Every state of the footer keys](footer-keys.png)

---

## 3. SOURCE

- [`key_fit.rs`](key_fit.rs)
