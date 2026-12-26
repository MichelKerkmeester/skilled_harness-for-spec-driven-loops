---
title: "First run"
description: "The page body drawn while a repository holds no bot, with its checks and the setup command."
trigger_phrases:
  - "bots tui first run"
  - "no bot in repository"
  - "repository setup page"
version: 1.0.0.0
---

# First run

---

## 1. OVERVIEW

The page body while a repository holds no bot.

**Anatomy.**

- **Title line.** It reads `Your AI teammate` in bold Text. It is the first body line. The body has no separate caption line.
- **No bot line.** It reads `No bot in this repository yet.` in Faint under the title.
- **Blank row.** One blank row follows the no bot line.
- **Bots check.** The mark `✓` is in Done Green and a blank cell and the words `bots CLI answered the status read` in Text follow it. The mark alone has the state colour.
- **Index check.** A built index has the mark `✓` in Done Green and the words `status index built` in Text. It has no hung command under it. A missing index has the mark `◌` in Scheduled Faint and the words `status index not built yet` in Text. It has a hung command under it.
- **Bot check.** The mark `◌` is in Scheduled Faint and the words `bot none installed` in Text follow it.
- **Hung command.** A hung command is under its check in Faint. Its first line has two blank cells and the nested mark `⎿` and two blank cells before the command words. Wrapped command lines have five blank cells before the command words and no nested mark. They start in the same column as the first line words.
- **Blank row.** One blank row follows the checks.
- **Setup line.** It reads `bots setup sets up this repository and its first bot.` in Text. It wraps at the body width.
- **Preview block.** A body of 20 rows or more adds a blank row. It adds the quiet sentence `The bots list fills in once a bot is installed.` It then adds the preview lines. A shorter body has no preview block.
- **Preview lines.** Each part name is in Text in a column of 12 cells. The words after it are in Faint. The `Bots` words read `Each bot and what it is doing, one key away.` The `Page` words read `The shown bot's story: its runs, asks and replies.` The `Card` words read `A question a bot waits on, answered in place.` The `Message` words read `Write to the shown bot under its page.`
- **Cut line.** A long line that is not wrapped cuts at the body width with `…` at the end.

**States.**

| State | What you see |
|---|---|
| `index built` | The title is first in the body. The bots CLI check has `✓` in Done Green. The index check reads `status index built` with `✓` in Done Green and no hung command under it. The bot check has `◌` in Scheduled Faint with `/bots:create to write the first one` hung under it in Faint. The frame ends there. The blank row and setup line after the checks fall below this frame. No preview lines show in this frame |
| `index missing` | The title is first in the body. The bots CLI check has `✓` in Done Green. The index check reads `status index not built yet` with `◌` in Scheduled Faint and `bots status --rebuild` hung under it in Faint. The bot check has `◌` in Scheduled Faint as the last visible content line. Its hung command and the setup line fall below this frame. No preview lines show in this frame |

**Keys.** No key or click acts on these body lines. No input line is part of this body.

**Looks by terminal.**

- **Truecolour and 256 colours:** The title is bold in Text. Check words are in Text. Quiet lines are in Faint. Marks are in Done Green and Scheduled Faint. No fill draws.
- **16 colours:** Words and marks take the nearest colour of the reader palette. The title stays bold. No fill draws.
- **Mono:** No colour draws and no fill draws. The title stays bold. Marks keep their signs. The nested mark keeps its sign.
- **`--ascii`:** A done check is `+`. An open check is `o`. The nested mark is `\`. The cut mark is `...`.

**Usage.**

- Use it for the whole page body while a repository holds no bot. It names the checks that passed and the gaps still open and the commands that close them.
- Use welcome when a bot is chosen and its conversation is empty.
- Use empty state for one short fixed note line where a whole page body is too much.

Rust: `first_run_body(state, look, area)`.

---

## 2. PICTURE

![Every state of the first run](first-run.png)

---

## 3. SOURCE

- [`first_run.rs`](first_run.rs)
