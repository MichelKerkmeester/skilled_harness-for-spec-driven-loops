---
title: "Header"
description: "The top line that says what needs you and what failed on framed screens."
trigger_phrases:
  - "bots tui header line"
  - "terminal top bar counts"
  - "needs you failed counts"
version: 1.0.0.0
---

# Header

---

## 1. OVERVIEW

The top line on the framed screens that says what needs you and what failed.

**Anatomy.**

- **Opening blank.** The line opens with one blank cell.
- **Brand.** `BOTS` shows after the opening blank in Text in bold where the row holds it.
- **Brand room.** The brand drops below 40 columns. It also drops where the first news item has no room beside it.
- **News order.** News words show in this order: waiting words, failed count, one warning and waiting elsewhere words.
- **Waiting words.** The waiting words read `1 needs you` for one waiting bot and `<n> need you` for more waiting bots. The count covers distinct bots with a question waiting. Where the first read of the questions has failed the words `Questions not read` take the place of the count in Error Red.
- **Failed count.** The failed words read `<n> failed`. On a row below 60 columns the failed count gives way to a take back notice for another bot.
- **Warning.** One warning follows at most. A failed status read gives `status failed`. A reading marked stale gives `stale` with its age where the time is known and `stale` alone where it is not. A listener in trouble gives `listener` with each flagged state and its channels after a colon. The flagged states show in this order: `credential-rejected`, `halted`, `down` and `degraded`. Channels in each state are sorted and listed once. A failed status read wins over a stale reading and a stale reading wins over a listener warning.
- **Waiting elsewhere.** The words `<n> waiting elsewhere` show only from 60 columns.
- **Spacing.** Two blank cells part two news items. Four blank cells part the brand from the first news item on a wide row and two blank cells part them on a narrow row below 60 columns where the brand shows.
- **Items with no room.** A news item with no room on the row is left out. Below 40 columns only the first news item can show.
- **Narrow failure warning.** On a narrow row a failure warning takes the place of the failed count where the row has too little room for all its words.
- **Overflow warning.** A warning with no room on the row goes back to the caller for another row.
- **Not sent.** A send that failed after its card was left gives `Not sent: <bot>` in Error Red at the right edge.
- **Taken back.** A question reopened by a take back in the last ten seconds gives `Taken back` at the right edge where the reopened question fills the window.
- **Take back offer.** A take back offer for another bot gives `Ctrl+X` in bold Text at the right edge with its words in Secondary. At 60 columns and wider the words can read `Take back <bot> <n>s` and then `Take back <n>s`. At 40 to 59 columns the words can read `Take back <n>s`. Below 40 columns the words can read `<bot> <n>s` and then `<n>s`. The longest fitting form shows.
- **Next question.** Where another question waits and the questions read has landed the next question key shows in bold Text at the right edge with its words in Secondary. Where the only waiting question is one put off the words are `Answer` and then the key alone. Otherwise the words are `Next question` and then `Next` and then the key alone. The longest fitting form shows.
- **Read age.** With no notice at the right edge and no other waiting question and no warning the read age gives `Updated` with its age in Faint where the reading is at least 60 seconds old and the row is at least 60 columns wide.

**States.**

| State | What the reader sees |
|---|---|
| `full` | `BOTS` in bold Text after the opening blank. `1 needs you` in Attention Yellow. `1 failed` in Error Red. `Ctrl+N Next question` at the right edge with the key in bold Text. |
| `branch` | The same words as `full`. The branch name does not show on this line. |
| `stale flag` | The `full` line with `stale 12s` in Warning Amber after the failed count. |
| `status failed` | The `full` line with `status failed` in Error Red after the failed count. |
| `listener down` | The `full` line with `listener down: telegram` in Error Red after the failed count. |
| `waiting elsewhere` | The `full` line with `2 waiting elsewhere` in Attention Yellow after the failed count. |
| `flag overflow` | A line 24 columns wide with no brand. `1 needs you` shows after the opening blank at the left and `Ctrl+N` alone shows at the right edge. The header hands the `stale 12s` warning to the footer row below it. That row is as narrow and keeps its keys, so the warning does not show in this picture. |

**Keys.** The line itself takes no key or click as its own target. `Ctrl+N` and `Alt+N` open the next question waiting on you. `Ctrl+X` takes back the newest answer while its take back words show at the right edge.

**Looks by terminal.**

- **Truecolour and 256 colours:** The brand is Text in bold. Waiting words and waiting elsewhere words are Attention Yellow. The failed count and failure warnings are Error Red. `Questions not read` and a `Not sent: <bot>` message are Error Red. A stale warning is Warning Amber. Right edge keys are Text in bold with their words in Secondary. `Taken back` is Secondary and the read age is Faint. No fill shows on the line.
- **16 colours:** The nearest palette colours take their place. Waiting words take the yellow palette word and are bold. `Questions not read` takes the red palette word. The brand and the right edge keys stay bold. No fill shows on the line.
- **Mono:** No colour shows and no fill shows. The brand and the right edge keys and waiting words stay bold. Warnings and the failed count and `Questions not read` are regular weight in plain words.
- **`--ascii`:** No sign on this line takes an ASCII stand-in. Words and blanks stay as drawn and colours follow the tier.

**Usage.**

- Use the line at the top of the framed screens that keep a header line.
- Use it for the waiting count and the failed count and the warning on those screens.
- Use the conversation footer lines instead on a conversation page.

Rust: `title(state)`, `flag(state)`, `listener_flag(state)`, `is_failure(text)`, `waiting_elsewhere(state)`, `updated_label(state)`, `top_bar(state, width, look)` and `draw_top_bar(frame, area, state, look)`.

---

## 2. PICTURE

![Every state of the header](header.png)

---

## 3. SOURCE

- [`header.rs`](header.rs)
