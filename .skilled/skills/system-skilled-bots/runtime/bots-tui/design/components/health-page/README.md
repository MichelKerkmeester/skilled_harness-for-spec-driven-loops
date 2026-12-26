---
title: "Health page"
description: "The sheet that names each bot that needs a look and each listener that is down."
trigger_phrases:
  - "bots tui health page"
  - "bots tui health sheet"
version: 1.0.0.0
---

# Health page

---

## 1. OVERVIEW

The sheet that names each bot that needs a look and each listener that is down.

**Anatomy.**

- **Title row.** The sheet stands in the place of the page. The title row has `Health` at the left in Secondary. The title keeps its place while the rows under it scroll. A count at the right is in Faint where it fits. The count reads `1 bot to look at` or `<n> bots to look at`. No count is shown where no bot needs a look.
- **Blank row.** A blank row opens each bot block.
- **Bot heading.** The heading has a bot mark and one space before the bot name. The bot name is in Text. A long name wraps under itself with no mark on the following rows.
- **Detail lines.** Detail lines are two cells in under the name in Secondary. They can say how long a wait has stood. They can say when a last run failed and its reason. They can name the next run time. Fault detail lines name setup faults under the name.
- **Fix line.** The words `to fix it, run:` are a detail line two cells in. The fix line has its own row four cells in in Secondary.
- **Ids lines.** Holder ids and lost job labels stay out until `i` asks for them.
- **Listener lines.** A blank row comes before the listener group. A listener line for a listener that needs a look is after the bot blocks with no indent in Error Red. It reads `listener <state>: <channel> (<identity>)`.
- **Note row.** A note row is in Secondary. It can say that no status read has landed yet. It can say that the newest status read failed. It can say that an older read is in its place. The calm line `Every bot is fine.` is also a note row.
- **Wrapped lines.** Long words wrap under their own indent. No value is cut.
- **Rows below count.** Where room allows the last row is a count of the rows below in Text regular. The count uses the longest form that fits. It can shrink to the down sign alone.

**States.**

| State | What the reader sees |
|---|---|
| `blocks` | A title count at the right in Faint. One block for each bot that needs a look has its mark and name and indented lines under it. A down listener line in Error Red follows the blocks |
| `calm` | The title stands alone at the left. A blank row follows. `Every bot is fine.` is in Secondary |

**Keys.**

- `Alt+E` opens the sheet. It closes the sheet while the sheet is open.
- `↑` and `↓` scroll the rows by one row.
- `PageUp` and `PageDown` scroll the rows by one page.
- `i` toggles holder ids and lost job labels. It puts the first row back at the top.
- `Esc` closes the sheet. `Ctrl+C` closes the sheet as well.
- `Ctrl+P` closes this sheet and opens the command menu.
- `Ctrl+N` or `Alt+N` opens the next waiting question where one waits.
- With the mouse on the wheel scrolls the rows by one row. Clicks inside the sheet do nothing.

**Looks by terminal.**

- **Truecolour and 256 colours:** The title is Secondary. The count is Faint. Bot names are Text. Bot marks have the ink of their group state. An idle bot mark is Faint. Detail lines and fix lines and notes are Secondary. Listener lines are Error Red. The rows below count is Text regular. No fill is behind the health rows.
- **16 colours:** Words take the nearest words of the reader palette. Detail lines and fix lines and notes also take dim weight. A needs-you bot mark also takes bold. No fill is behind the rows.
- **Mono:** No colour is shown. Detail lines and fix lines and notes keep dim weight. Bot marks keep a distinct sign for each state.
- **`--ascii`:** The down sign in the count is `v`. Cut text takes `...`. Bot marks take `!` for needs you, `x` for failed, `*` for working, `o` for scheduled, `+` for done, `.` for idle and `-` for stopped.

**Usage.**

- Use this sheet to see every bot that needs a look and every listener that needs a look in one read.
- Copy a fix command from its own row four cells in. The screen never runs that command.
- Use the bots list instead to pick a bot or to read the everyday list.
- This page describes the Health title mode. The same sheet also draws `Settings` and `RUN DETAIL` under other titles where the caller asks for them.

Rust: `draw_health(frame, body, state, look)`, `row_line(row, look, width, under)`, `more_below(left, width, look)` and `wrapped_rows(main, state)`.

---

## 2. PICTURE

![Every state of the health page](health-page.png)

---

## 3. SOURCE

- [`health_page.rs`](health_page.rs)
