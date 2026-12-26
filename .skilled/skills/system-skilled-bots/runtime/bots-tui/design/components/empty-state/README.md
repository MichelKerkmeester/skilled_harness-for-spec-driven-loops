---
title: "Empty state"
description: "Short fixed notes for a page that has nothing to show yet."
trigger_phrases:
  - "bots tui empty state"
  - "no messages note"
  - "no bot chosen note"
version: 1.0.0.0
---

# Empty state

---

## 1. OVERVIEW

Short fixed notes for a page that has nothing to show yet.

**Anatomy.**

- **Fixed line.** Each note is one line. The words start two blank cells in. No mark is before the words. The words are in Text at regular weight.
- **Cut line.** A line too wide for its width cuts at the width with `…` at the end.
- **No messages lines.** The first line reads `No messages yet.` The second line reads `Press Enter, type a line and press Enter to send it to <bot>.`
- **Other notes.** The same one line form draws short page notes. It draws the stale read note with the words `Messages from the last successful read stay on screen.` It draws the file list notes `listing files…` and `no files`. It draws a held step note with the step words.

**States.**

| State | What you see |
|---|---|
| `no bot` | `No bot chosen. Press Tab and pick one in the bots list.` in Text two blank cells in |
| `no bots` | `No bots installed.` in Text two blank cells in |
| `no messages` | `No messages yet.` first. The send line second. It reads `Press Enter, type a line and press Enter to send it to reviewer.` in this frame |

**Keys.** No key or click acts on the note itself. The `no bot` line names `Tab` for the bots list. The no messages send line names `Enter` for starting to type and for sending.

**Looks by terminal.**

- **Truecolour and 256 colours:** The words are in Text. No fill is behind them.
- **16 colours:** The words have the terminal's own text colour. No fill is behind them.
- **Mono:** No colour draws. The words stay at regular weight.
- **`--ascii`:** The words stay as they are. The cut mark is `...` in place of `…`.

**Usage.**

- Use it for one short fixed note line inside a page. Use it for a stale read note. Use it for a file list note with no files.
- Use welcome for a centred empty conversation block with a heading. Use it for key lines or a last run line there.
- Use first run for the whole page body while a repository holds no bot.

Rust: `note_line(look, text, width)` and `chat_empty_lines(look, bot, width)`.

---

## 2. PICTURE

![Every state of the empty state](empty-state.png)

---

## 3. SOURCE

- [`empty_state.rs`](empty_state.rs)
