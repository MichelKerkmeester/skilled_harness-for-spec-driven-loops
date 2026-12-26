---
title: "Footer keys"
description: "The keys at the foot of the screen, the most needed first, with the status words at the right end of the same row."
trigger_phrases:
  - "bots tui footer keys"
  - "terminal footer key hints"
  - "bots tui status bar"
version: 1.0.0.0
---

# Footer keys

---

## 1. OVERVIEW

The row at the foot of the framed screens shows the keys for the place on screen and puts the most needed key first.

**Anatomy.**

- **Blank cell.** The row opens with one blank cell.
- **Chip.** The chip follows when the row keeps one and it shows one blank, the chip word and one blank. Chip words are READ / WRITE / BOTS / MENU / HELP / HEALTH / SETTINGS / RUN / LIVE / STEPS / ANSWER and PERMISSIONS.
- **Hints.** Most hints open with the key and then say what the key does. Arrow hints and a choice range such as `1-3 Choose` name keys in another form and `Type your answer` has no key word. Hints show in order of need for the place on screen and a hint shows only while its key still does that job there.
- **Gaps.** Four cells separate parts when the width given to fitting is 40 or more and two cells separate them below that width.
- **Status words.** The status words are at the right end when they fit beside the keys and their room is reserved before the keys take the rest of the row. On a narrow row the `bots-ui:` prefix drops before the cause is cut beside the first key. An exit warning takes the row alone without chip or keys when it cannot fit beside the keys.

On a conversation the foot is usually two quiet rows and not this key row.

- **Place words.** The first row shows the folder name when it is known and the branch in parentheses after the folder when it is known and the shown bot after a separator dot.
- **Warning and status words.** A warning takes the place of the folder and the bot while it is present. Status words take the whole first row while they are present.
- **Waiting cue.** The cue for another waiting bot is at the right end of the first row and its long form names the first waiting bot with a count of the rest when several wait. Its short form counts the waiting bots when names do not fit beside the left words. It has no place while the bots list is open over the page.
- **Run values.** The second row shows token counts and cost for the shown bot's last run at the left and each value shows only when the app knows it.
- **Model.** The model is at the right when the app knows it for that run. It gives way whole rather than being cut when the values and the model cannot fit with at least one blank between them. Values that are too long on their own are cut at the end.

**States.**

| State | What the reader sees |
|---|---|
| `page` | The READ chip is at the left and the keys for reading the page follow it. |
| `card` | The ANSWER chip is at the left. The first hint shows how to choose the answer and the other card keys follow it. |
| `panel` | The BOTS chip is at the left and the keys for the bots list follow it. |
| `typing` | The WRITE chip is at the left and the keys for writing and sending follow it. |
| `answer panel` | The ANSWER chip is at the left and the keys belong to the open question in its panel. |
| `palette` | The MENU chip is at the left. Hints show `Enter Run`, `↑↓ Move` and `Esc Back`. |
| `help` | The HELP chip is at the left. Hints show `↑↓ Scroll` and `Esc Back`. |
| `shortened` | At 30 columns the READ chip stays and gaps are two cells. Only `Enter Type` and `Esc Bots` remain and the scroll hint and commands hint have dropped away. |

**Keys.** A left click with the mouse on presses the key named by a hint while this bar holds the keys. The pointer lights a hint that has a key behind it and a press reverses its words. Arrow hints and a choice-range hint have no single key behind them and this row gives them no press. The chip and the status words have no press either. Keyboard keys named in the hints act on the screen around the row and do not act on the row itself.

**Looks by terminal.**

- **Truecolour and 256 colours:** Other chips are bold Text on Message Band and the ANSWER chip is bold Text on Question Band. The first key is bold Text, other keys are regular Text and the words after a key are regular Secondary. A hint under the pointer has a Button Lit fill and status words keep their own colours. Conversation rows are regular Faint apart from a warning, the cue and any status words. A failed read warning is regular Error Red, a stale warning is regular Warning Amber, the read age is regular Faint and the waiting cue is regular Attention Yellow.
- **16 colours:** The chip has no fill and is bold Text in reverse video. The waiting cue is bold Attention Yellow. A hint under the pointer is underlined and a press reverses it.
- **Mono:** Nothing has colour and the chip has no fill. The chip keeps bold weight and reverse video, the first key keeps bold weight and the waiting cue keeps bold weight. A hint under the pointer is underlined and a press reverses it.
- **`--ascii`:** The chip has no fill and keeps bold reverse video. Arrow hints read `^v Move` and `^v Scroll` and the until hint reads `<> Until`. Token arrows on the second conversation row read `^` and `v`. The separator dot reads `-` and cut text on the conversation rows ends in `...`. A hint under the pointer is underlined and a press reverses it.

**Usage.**

- Use this row at the foot of the framed screens when the reader needs the keys for the place in front of them. Name only keys that work in that place now and put the key needed most first.
- Let the [key-fit rule](../key-fit/README.md) shorten or drop hints on a narrow row. Never cut a hint in your own way on one screen.
- On a conversation use the two quiet rows instead. Draw this key row there only while a question takes the whole window.
- Use the [help panel](../help-panel/README.md) instead when the reader needs every key in one list.
- Leave the status words at the right end to the [status line](../status-line/README.md) part. On a framed row this part reserves room for them and may drop the prefix or cut them when the row is narrow. On a conversation the first row shows status words in place of the place words.

Rust: `labels(state, line)`, `key_line(state, line, width)`, `bar_line(state, width)`, `footer_buttons(state)`, `key_at(state, column, row)`, `draw(frame, area, state, look, status)` and `page_footer(state, look, width)`.

---

## 2. PICTURE

![Every state of the footer keys](footer-keys.png)

---

## 3. SOURCE

- [`footer_keys.rs`](footer_keys.rs)
