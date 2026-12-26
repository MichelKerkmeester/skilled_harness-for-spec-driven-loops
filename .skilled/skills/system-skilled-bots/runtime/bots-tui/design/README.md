---
title: "Design: the frame fixtures the tests read"
description: "The two approved screen design copies the crate's frame tests load, the source each one comes from, and the dark page's style reference the design_md test holds to the sheet."
trigger_phrases:
  - "bots ui design fixtures"
  - "frame test mockups"
version: 1.0.0.0
---

# Design: the frame fixtures the tests read

---

## 1. OVERVIEW

`design/` holds the two approved screen designs the crate's frame tests read, the script that writes them, and [`DESIGN.md`](DESIGN.md), the dark page's style reference. Each frame file is a copy of a design document the packet owns, and the tests treat every frame in it as a contract. The look the frames draw is described in [`../README.md`](../README.md), and the dark page's inks, roles and structure in `DESIGN.md`.

Current state:

- `mockups.md` and `chat-mockups.md` are the only frame documents a test loads.
- `DESIGN.md` is read by the `design_md` test, which fails, naming the drifting ink, when a dark ink in [`../src/style/sheet.rs`](../src/style/sheet.rs) and its row in the token table disagree, or when one side holds an ink the other lacks.
- Each file is a byte copy of its source, and CI fails on any difference between the two.
- `components/` holds one folder per visual part, with its page, its picture and its source. The `gallery` test reads it.

---

## 2. HOW A FRAME IS READ

`tests/common/frames.rs` loads a frame from `mockups.md` and `tests/chat/support.rs` loads one from `chat-mockups.md`, both through `load_frame_in`. The helper finds the frame by its heading, matching a line that reads exactly `### <heading>` and stopping at the next `### ` line, then finds the size line `**<cols>x<rows>**` and reads the `text` fence under it. It then checks the frame by its size: the block must hold exactly `rows` lines and no line may be wider than `cols` cells, and every line comes back padded to `cols` so a drawn row compares without trimming.

---

## 3. WHERE A FRAME COMES FROM

The frames come from the crate's own tests. [`write-frames.sh`](write-frames.sh) runs the frame comparisons with `BOTS_FRAMES_WRITE=1`, which rewrites both documents from the cells the screen draws, and then copies each document over its source. CI diffs each fixture against its source and fails on any difference, so the two move together. When more than ten frames changed, the script refuses to copy: it prints `refusing to copy` and every changed frame's name and exits non-zero, because a change that wide is a redesign to check by eye. Rerun it with `BOTS_FRAMES_ACCEPT=1` once each named frame has been reviewed.

| Fixture | Source |
|---|---|
| `mockups.md` | [The terminal screen design](../../../../../../specs/system-skilled-bots/003-openbot-parity-build/003-terminal-screen/001-ux-and-component-map/design/mockups.md) |
| `chat-mockups.md` | [The chat pane design](../../../../../../specs/system-skilled-bots/003-openbot-parity-build/010-conversations/001-chat-ux-and-pane-map/design/mockups.md) |

---

## 4. FILES

| File | What it holds |
|---|---|
| `mockups.md` | One frame per screen state at 80x24 and 120x40, and the too-small screen at 30x7, in the document the screen's frame tests read. |
| `chat-mockups.md` | The conversation's twelve states at 80x24 and 120x40, the copy the chat frame tests read. |
| `DESIGN.md` | The dark page as a style reference: every dark ink with its hex, 256 index and 16-colour word, the role each element draws in, the page's structure and how it matches Claude Code's dark theme. |
| [`components/`](components/README.md) | One folder per visual part: how to use it, a picture of every state and a link to its source. |
| `write-frames.sh` | Rewrites both frame documents from what the tests draw and copies each over its source. |

---

## 5. RELATED

- [`../README.md`](../README.md) covers the crate, its build, its keys, the screen's look and its validation.
- [`terminal-screen.md`](../../../skilled-bot-status/references/terminal-screen.md) describes the rest of the screen: the frame grammar, the key map, the glyph table, the component inventory, the architecture and the payload contracts.
