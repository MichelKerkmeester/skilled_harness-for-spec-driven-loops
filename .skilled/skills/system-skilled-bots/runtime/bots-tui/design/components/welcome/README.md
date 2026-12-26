---
title: "Welcome"
description: "The centred block a conversation page draws while it holds no turn yet."
trigger_phrases:
  - "bots tui welcome"
  - "empty conversation block"
  - "conversation with no messages"
version: 1.0.0.0
---

# Welcome

---

## 1. OVERVIEW

The block in place of a conversation while it holds no turn.

**Anatomy.**

- **Heading lines.** They draw first and centred across the width. The strong heading line is bold. The quiet heading lines are in Faint.
- **Ready lines.** The first line has the bot name in bold and the ready count in Faint after it. The count reads `· 1 bot ready` for one bot. It reads `· N bots ready` for more bots.
- **Last run line.** A bot with no last run has `No run yet` in Faint as its second line. A bot with a last run has a mark and blank cell and age words in Faint as its second line. The mark is `✓` in Done Green for an ended run. The words read `Last run ended <age>` for an ended run. The mark is `×` in Failed Dot for a failed run. The words read `Last run failed <age>` for a failed run.
- **Summary line.** Two blank cells and the summary words in Faint follow the last run line when the run left summary words for it.
- **Loading line.** It reads `Loading the conversation.` in Faint under the bot name and ready count.
- **Refused lines.** Each refused line is in Faint.
- **No bots lines.** The first line reads `No bots in this repository yet.` in bold. The second line reads `Create one with /bots:create.` in Faint.
- **No bot chosen lines.** The first line reads `No bot chosen.` in bold. The second line reads `Press Tab and pick one in the bots list.` in Faint.
- **Failed read lines.** The first line reads `Could not load <bot>` in bold. The cause is in Faint under it. A third quiet line holds the refresh and detail keys for the current letter mode.
- **Blank row.** One blank row is between the heading lines and the key lines where key lines draw.
- **Key lines.** The key block centres as one block across the width. Each key is in Text in a column of 15 cells. Each description follows that column in Faint. The lines read `Tab` with `bots list` and `?` with `every key` and `/ Ctrl+P` with `commands`.
- **Click line.** It is the last key line when the mouse is on and the form has key lines. It reads `click` with `any bot, row, button`.
- **Ready and loading forms.** They have no key lines. The footer lists those keys instead.
- **Short space.** Lines drop from the bottom when the rows run out. A trailing blank row drops. Below three rows the block folds to the centred line `? help`. A form with key lines folds to the same line when its key block is wider than the page. A long heading line cuts at the page width instead of folding.
- **Placement.** The block centres in its rows with blank rows above it. A ready bot named in the status read with no last run keeps its two heading lines at the top of its rows. The ready lines start at the first transcript row on the conversation page.

**States.**

| State | What you see |
|---|---|
| `ready` | The bot name is bold with the ready count in Faint. A done last run line with `✓` in Done Green follows it. The summary line `Ship the release?` in Faint follows the last run line. No key lines stand here |
| `loading` | The bot name and the ready count are first. `Loading the conversation.` in Faint follows them. No key lines stand here |
| `refused` | The refusal line is in Faint. A blank row follows it. The key lines follow that row. The click line is last in this frame |
| `no bot` | `No bots in this repository yet.` is bold. `Create one with /bots:create.` in Faint follows it. A blank row and the key lines follow that line. The click line is last in this frame |
| `folded` | One line centred across the width reads `? help` |

**Keys.** Each key line has one click target across its key and description words. A click on the `Tab` line opens the bots list where a bot exists. A click on the `?` line opens help. A click on the `/ Ctrl+P` line opens the command menu. A click on the click line starts typing where a bot is chosen and the composer is not held. A click on the folded `? help` line opens help. At rest `Tab` opens the bots list where a bot exists. With an empty draft `?` opens help and `/` opens the command menu. `Ctrl+P` opens the command menu. `Enter` starts typing where a bot is chosen and the composer is not held. The failed read heading reads `Ctrl+P refresh · Ctrl+P fields` when letters type words. It reads `r Retry · d Technical details` when letters act as keys.

**Looks by terminal.**

- **Truecolour and 256 colours:** The strong heading line is bold. Quiet lines are in Faint. Keys are in Text and descriptions are in Faint. Last run marks are in Done Green and Failed Dot. No fill draws.
- **16 colours:** Words take the nearest colour of the reader palette. No fill draws. The bold heading stays bold.
- **Mono:** No colour draws and no fill draws. The bold heading stays bold. Last run marks keep their signs.
- **`--ascii`:** The separator is `-`. A done last run mark is `+`. A failed last run mark is `x`. The cut mark is `...` where a heading cuts. The folded line stays `? help`.

**Usage.**

- Use it in place of a transcript while a conversation holds no turn.
- Use turn for a message once words are in the transcript.
- Use empty state for one short fixed note line where a whole centred block is too much.
- Use first run for the whole page body while a repository holds no bot and the status read has landed with no bot.

Rust: `welcome_rows(state, look, form, width, rows)` and `form_for_no_bot(state)`.

---

## 2. PICTURE

![Every state of the welcome](welcome.png)

---

## 3. SOURCE

- [`welcome.rs`](welcome.rs)
