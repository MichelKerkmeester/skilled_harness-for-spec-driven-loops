---
title: "Sidebar"
description: "The rows of the bots list with the title, the marks, the names and the age of each bot."
trigger_phrases:
  - "bots tui sidebar"
  - "bots list rows"
  - "bots panel list"
version: 1.0.0.0
---

# Sidebar

---

## 1. OVERVIEW

The rows of the bots list, with the title at the top and one row for each bot.

**Anatomy.**

- **Title row.** It has a leading blank and `Bots` in Secondary in bold. The total bot count follows in Faint after `·`. While a filter is on, the filter word is in Secondary and the hidden count follows in Faint. The word `stale` is in Warning Amber while the board read failed. While bots wait, the right edge shows `? 1 needs you` in Attention Yellow for one waiting bot and `? 2 need you` for more than one.
- **Groups.** A blank row separates groups and a heading is over each group. The [group heading](../group-heading/README.md) page shows the heading look. The waiting group lists the bot that waited longest first. Every other group lists the newest change first.
- **Lead and pick cell.** From 40 columns a blank lead column is at the left edge. The pick cell shows `❯` in bold on the shown bot and a blank on every other bot.
- **State mark.** It is `?` in Attention Yellow for a waiting bot. It is `◐` in Work Blue for a working bot. It is `×` in Failed Dot for a failed bot. It is `⊘` in Stopped Faint when the operator stopped the failed run. It is `✓` in Done Green for a done bot. It is `◌` in Scheduled Faint for a scheduled bot. It is `○` in Faint for an idle bot.
- **Name.** It follows the state mark and is in Text in regular weight. On the shown bot it is bold.
- **Grant words.** `NO QUESTIONS` follows the name in Text in bold while a live bypass grant lets the bot act unasked.
- **Status and news.** The status words are in Faint and stay whole. A bot row normally shows `Needs you`, `Working`, `Run failed`, `Stopped`, `Done`, `Scheduled`, `No run yet` and `Idle`. While an answered filter is on, the word is `Answered`. A question outcome can replace the group word on a scheduled or idle bot. News is in Faint behind the status words while it fits the main row. The separator `·` is between them on the main row when the news does not start with the status words. News can name the current step of a working bot. It can name why a failed or stopped run ended. It can name what a finished run did. It can name the schedule of a scheduled bot. In the Working group, a working bot with a reason has `needs a look` as its news.
- **Right edge.** The age is in Faint at the right edge. The word `new` is before the age while the last run ended unseen and the row has an age. The word `new` alone is at the right edge when the row has no age. A row with working news or waiting news or needs-a-look news shows no `new`.
- **Long name.** A name too long for its row is cut in the middle and both ends stay. The status word stays whole while the name gives way.
- **Rows under a bot.** They are indented under the name in Secondary. A waiting question wraps whole there. News wraps whole there while it does not fit the main row. A piece of news is in one place only.
- **Other repositories.** Each repository row has the same pick cell and `?` in Attention Yellow and the repository name in Text. A picked repository name is bold. The count row under it is in Secondary and reads `<n> question` for one or `<n> questions` for more.
- **Window counts.** A scrolled list can show `↑ <n> more` or `↓ <n> more` in Faint on its first or last row. The count names the bots and repositories out of view in that direction.
- **Keys row.** It is in Faint and reads `↑↓ move · Enter open · Esc close`. While a filter is on, the last words are `Esc Clear filter`.

**States.**

| State | What the reader sees |
|---|---|
| `four bots` | The title with its bot count. A heading over each group. One main row per bot. A waiting question on the rows under its bot |
| `an unseen run` | The word `new` before the age of a bot whose last run ended unseen. The shown bot row has the selection band at truecolour and 256 colours |
| `a long question` | A long waiting question wraps whole on the rows under its bot. No row in this state cuts it with an ellipsis |
| `a bot that never ran` | This bot is last among the bot rows and has the idle mark `○`. Its status words are `No run yet` |

**Keys.**

- Up and Down arrows move between bots in the list and wrap at the ends. When other repositories are listed, the arrows can land on a repository row too.
- `Enter` opens the shown bot page and gives it the keys. `Enter` on a picked repository row opens that repository page.
- `Tab` gives the keys to the shown bot page while the list is open. `Tab` from the page opens the list.
- `Alt+S` opens and closes the list. The `/bots` command opens the list over the page.
- `Esc` closes the list. While a filter is on, the first `Esc` clears the filter.
- With the mouse on, a click on a bot row or on a wrapped row under a bot shows that bot and closes the list over it.
- With the mouse on, a click on a quiet heading folds or opens its group while the list stays open.
- With the mouse on, a click on another repository row or its count row opens its page.

**Looks by terminal.**

- **Truecolour and 256 colours:** the selection band is behind the words and marks of the picked bot row and the rows under it. The blanks between them stay without it. The shown bot name is bold in Text on the band. The state marks keep the colours in Anatomy.
- **16 colours:** no band fills the row. The picked bot name and its `❯` are bold in reverse video. Each ink takes the nearest word of the reader's palette. The waiting mark is bold here.
- **Mono:** no colour draws and no band fills the row. The picked bot name and its `❯` are bold in reverse video. Whole status words and distinct marks carry the meaning.
- **`--ascii`:** no band fills the row even in colour. The pick mark is `>`. The idle mark is `.`. The separator is `-`. The ellipsis is `...`. The arrows in the keys row are `^` and `v`. Run state marks take the plain stand-ins from the [status mark](../status-mark/README.md) page.

**Usage.**

- Use these rows for the bots list over the page while a reader picks a bot or scans every bot at once.
- Use the [status mark](../status-mark/README.md) page for one state sign outside a list.
- Use the [group heading](../group-heading/README.md) page for the heading over a group.
- Never draw a second sign for a bot state. The mark and the status words already say it.

Rust: `title(state, look)`, `group_mark(look, group)`, `mark_sign(look, mark)`, `panel_question(state, row)`, `panel_age(state, row, group)`, `step_words(step)`, `bot_mark(look, row, group)`, `panel_news_text(state, look, row)`, `list_status_words(row, group)`, `list_lead(width)`, `list_bot_line(state, look, row, group, picked, width)`, `wrap_under_rows(state, row, group, width, separator)`, `list_under_lines(state, look, row, group, width)`, `list_keys_line(state, look, width)` and `list_title_line(state, look, width)`.

---

## 2. PICTURE

![Every state of the sidebar](sidebar.png)

---

## 3. SOURCE

- [`sidebar.rs`](sidebar.rs)
