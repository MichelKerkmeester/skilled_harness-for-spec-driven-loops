---
title: "Components of the bots terminal app"
description: "One folder per visual part of bots-tui, each with a page on how to use it, a picture of every state and a link to its source."
trigger_phrases:
  - "bots tui components"
  - "terminal design system"
  - "bots ui component reference"
version: 1.0.0.0
---

# Components of the bots terminal app

---

## 1. OVERVIEW

The terminal app `bots-tui` is built from 35 parts. Each part has a folder here with three things: a page that says how to use it, a link to a picture of every state it can draw and a link to its source file. Colours, weights and spacing are not repeated on the pages. They stand in [`DESIGN.md`](../DESIGN.md), and the code takes them from the style sheet alone.

---

## 2. THE PARTS

| Part | What it is | States |
|---|---|---|
| [activity-row](activity-row/README.md) | One row of activity: the focus mark, the status mark and three columns | shown by [sidebar](sidebar/README.md) |
| [button-look](button-look/README.md) | How a button looks at rest, under the pointer, chosen and pressed | 5 |
| [composer](composer/README.md) | The input of the chat with its two rules, the caret and the lines under it | 7 |
| [detail-block](detail-block/README.md) | The fields of the shown conversation under the transcript | 2 |
| [elsewhere-page](elsewhere-page/README.md) | The page of a question that waits in another repository | 1 |
| [empty-state](empty-state/README.md) | The short notes a page draws while it has nothing to show | 3 |
| [first-run](first-run/README.md) | The page while the repository holds no bot | 2 |
| [footer-keys](footer-keys/README.md) | The keys at the foot of the screen, the most needed first | 8 |
| [group-heading](group-heading/README.md) | The heading over a group of rows in a list | 5 |
| [header](header/README.md) | The line at the top of the framed screens | 7 |
| [health-page](health-page/README.md) | The page that names each bot that needs a look | 2 |
| [help-panel](help-panel/README.md) | The panel with every key, in sections | 2 |
| [highlight](highlight/README.md) | The colour each kind of code draws in | 2 |
| [key-fit](key-fit/README.md) | The rule that shortens and drops keys on a narrow footer | shown by [footer-keys](footer-keys/README.md) |
| [markdown](markdown/README.md) | One line of a reply with its bold, code, links and lists | 3 |
| [palette-confirm](palette-confirm/README.md) | The rows that ask before a menu entry runs | 1 |
| [palette-panel](palette-panel/README.md) | The command menu with its filter and rows | 5 |
| [panel](panel/README.md) | The rule and the raised rows every docked panel shares | 4 |
| [pane-frame](pane-frame/README.md) | The frame of one pane: rule, title, lines and input | 4 |
| [permissions-page](permissions-page/README.md) | The page of standing permissions | 2 |
| [question-card](question-card/README.md) | An open question with its answers and buttons | 1 |
| [rule](rule/README.md) | The plain rule of a pane with its title on it | 3 |
| [schedule-line](schedule-line/README.md) | The line that says when a bot runs next | 4 |
| [scroll-marker](scroll-marker/README.md) | The line that counts what a scrolled page hides | 6 |
| [selection-mark](selection-mark/README.md) | The look of cells you select with the pointer | 1 |
| [sidebar](sidebar/README.md) | The rows of the bots list | 4 |
| [slash-list](slash-list/README.md) | The list of slash commands under the input | 4 |
| [status-line](status-line/README.md) | The right end of the footer: a notice, a failure or a run that just ended | 7 |
| [status-mark](status-mark/README.md) | The sign and colour that say how a run stands | 8 |
| [step-row](step-row/README.md) | One step of a run with its result and its rows | 13 |
| [timeline-event](timeline-event/README.md) | One run or one question on the page of a bot | 5 |
| [too-small](too-small/README.md) | The one line on a terminal too small to use | 1 |
| [turn](turn/README.md) | One message of the conversation, yours or the bot's | 8 |
| [welcome](welcome/README.md) | The page of a conversation that has no message yet | 5 |
| [working-line](working-line/README.md) | The line above the input that names the run at work | 1 |

---

## 3. HOW A PAGE IS WRITTEN

[`status-mark`](status-mark/README.md) is the example to copy. A page opens with one sentence of purpose under `## 1. OVERVIEW` and has these parts in this order, and the gallery test fails when one is missing:

| Heading | What it says |
|---|---|
| **Anatomy.** | What the part draws, in drawing order, and what each piece holds |
| **States.** | Every state the gallery draws, each by its name in backticks |
| **Keys.** | The keys and clicks that act on the part, or that there are none |
| **Looks by terminal.** | What changes at truecolour, 256 colours, 16 colours, mono and `--ascii` |
| **Usage.** | When to use the part and when to use another one |
| `## 2. PICTURE` | The picture of the part |
| `## 3. SOURCE` | The link to the source file |

Write a page for someone who reads no Rust. The functions stand on one line at the end of **Usage.**

---

## 4. AFTER A CHANGE

Each picture remembers the frames it was drawn from. A part that draws in a new way therefore fails the gallery test until its picture is drawn again. Run the test first, because it writes the frames:

```bash
cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --test gallery
python3 .skilled/skills/system-skilled-bots/scripts/component_pictures.py .skilled/skills/system-skilled-bots/runtime/bots-tui/target/tmp/gallery/pictures
```

With `CARGO_TARGET_DIR` set, the frames stand under that folder. The script needs Pillow and no browser. Then read the page of the part and bring it in line. A new part needs a folder, both links, a page and a row in section 2.

---

## 5. RELATED

- [`../DESIGN.md`](../DESIGN.md) holds the colours, the weights and the structure of the page.
- [`../../src/components/README.md`](../../src/components/README.md) says how the parts are built and what they may read.
- [`../../tests/gallery.rs`](../../tests/gallery.rs) draws every state and checks this folder.
