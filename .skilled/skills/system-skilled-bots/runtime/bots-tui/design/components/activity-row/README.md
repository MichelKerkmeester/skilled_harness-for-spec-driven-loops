---
title: "Activity row"
description: "The words behind one activity row: its time, its question, its reason and its progress."
trigger_phrases:
  - "bots tui activity row"
  - "activity row words"
  - "working row time"
version: 1.0.0.0
---

# Activity row

---

## 1. OVERVIEW

The words for one activity row, with no drawing of its own.

**Anatomy.** This part draws no cell and no line. It gives plain words for a row to use.

- **Time word.** A working row time counts how long the run has worked and is a span such as `3m`. It is `?` when the start time cannot be read. It is `0s` when the start is ahead of the clock. A recurring row time is the schedule when the row has one. Every other row time is an age phrase such as `3m ago`.
- **Question word.** It shows the first open question for the bot in inbox order. The row has no question word when no question is open for the bot.
- **Reason word.** A failed, stopped or working row with a reason code gives the reason in short words. It also gives detail words when the read gives a detail. Other rows and a blank reason code give no reason word.
- **Progress word.** A working row with no reason and with progress data gives a progress word. It reads `no output yet` when the progress data has no last output time. Otherwise it reads `last <event> <age> · <size>`. The event word is `output` when the read names no last event. The size is `512 B` in bytes or one decimal place in KB or MB such as `1.5 KB` and `2.0 MB`.
- **Quiet effect on progress.** While the row is quiet, the age drops out of the progress word.
- **Quiet word.** It reads `quiet 6m` for a working row with no reason when the read names a last output time and nothing has been written for more than five minutes.
- **In the sidebar.** A Working group row with a reason uses `needs a look` as its news.

**States.** None. This part draws nothing by itself and has no state of its own. The picture below is the sidebar picture. See the [sidebar](../sidebar/README.md) page for the rows shown.

**Keys.** None. No key or click acts on these words alone. The row around the words takes the keys and the clicks.

**Looks by terminal.**

- **Truecolour and 256 colours:** no colour is set by this part. The drawing row sets every colour.
- **16 colours:** no colour is set by this part. The drawing row sets every colour.
- **Mono:** no colour is set by this part. The words stay whole.
- **`--ascii`:** no colour is set by this part. The separator in the progress word is `-`.

**Usage.**

- Use it for the wording of one activity row. Ask for the reason first for a working row. The progress word and the quiet word give way to a reason.
- Use the [sidebar](../sidebar/README.md) page for a bot row a reader sees.
- Use the [status mark](../status-mark/README.md) page for the sign in front of a row.

Rust: `working_age(now, row)`, `activity_time(state, row)`, `question(state, row)`, `reason(row)`, `progress(state, look, row, quiet)` and `quiet(state, row)`.

---

## 2. PICTURE

![The sidebar rows](sidebar.png)

---

## 3. SOURCE

- [`activity_row.rs`](activity_row.rs)
