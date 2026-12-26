---
title: "Timeline event"
description: "One run or one question on the page of a bot in the bots terminal app."
trigger_phrases:
  - "bots tui timeline event"
  - "bot page run row"
version: 1.0.0.0
---

# Timeline event

---

## 1. OVERVIEW

The rows that put one run and one question and one day in time order on the page of a bot.

**Anatomy.**

- **Day name.** The day line has only the day name at the left. It shows `Today` for the day in the reader zone. It shows a date such as `24 Nov` for another day and adds the year in a different year. The name is bold in Secondary.
- **Hidden line marker.** A marked day line has the count of lines above at the right edge in Faint. The separator dot is in Faint and `PgUp` follows it in bold Text. A narrow marked day line has the day name alone.
- **Clock.** A run head opens with the clock time in Faint and two blanks.
- **Run mark.** The mark shows the run state in its state colour. A run that asked and no longer waits keeps its `?` mark in Secondary.
- **Run words.** The words are in Text. A working run shows the time so far. A done run joins its length with `in` where a length is known. A failed or stopped run joins its length with `after` where a length is known.
- **Step count.** A step count is in Faint after a separator dot on a wide page where the count is known.
- **Reason.** A reason follows a separator dot where a reason is shown. On a failed run the words and the reason are in Error Red. On other runs the words and the reason are in Text.
- **Steps key.** `Ctrl+T` is in Text at the right edge where the key leads to steps. The long form adds `Steps` in Faint after it. A small page has only the key.
- **Facts on a narrow row.** Whole facts go before the main words lose an end.
- **Detail row.** A detail row is under a head with no steps under it. It is nine cells in on a wide page. It is two cells in on a small page and on a middle page. Its words are in Secondary and lose an end to the ellipsis at the row end.
- **Stop question.** While the stop question stands the head gives way to it. It opens with the clock in Faint and `Stop <bot>?` in Text. The words `This ends its run.` follow where there is room for them. `Enter Stop` and `Esc Keep` follow in Secondary with two blanks before them and two blanks between them. A narrow row drops `This ends its run.` before the keys. A row too narrow for the keys has only the clock and the question.
- **Working steps.** Under a working run the newest steps are in the message columns. A thought opens with `∴` in Secondary. Speech opens with `●` in Text. Tool steps are one blank in. The short form writes `Think` for a thought and `Says` for speech on the first row. A row that counts hidden steps opens with `▸` in Faint and has its words in Faint.
- **Question at rest.** A question at rest opens with `?` and bold Text words. Its mark is in Attention Yellow while it waits and in Secondary after the wait ends. Its deadline is at the right in Faint or in Warning Amber in its last hour.
- **Answered question.** An answered question opens with the clock in Faint. Its mark and words are in Done Green for an accepted answer and in Stopped Faint for a refused answer. The words `runs next` follow a separator dot in Faint where a next run follows. A stale piece is in Warning Amber in place of the row ink.
- **Taken back row.** A taken back row opens with the clock in Faint. It has the stopped mark and words in Stopped Faint for a reopened question and for an expired question. It has no mark and its first row words are in Text for a run that already started on the answer.
- **Way back.** The way back is at the right edge where an offer is shown. `Ctrl+X` is in Text and the words after it are in Faint with the seconds left where seconds are shown. Words for a click only way back are in Faint alone.
- **Expired fold line.** Expired and withdrawn questions fold into one line. The fold mark and the count are in Secondary. The mark is `▸` while folded and `▾` while open. One kind names questions or permissions after its count. Both kinds together have an expired count and a withdrawn count with no noun after either count. The command words are in Secondary after a separator dot. The line reads `/expired shows them` or `/expired folds them` where the whole words fit. A narrow line keeps only `/expired` and then has no command words. Count words lose an end last. No warning colour is on this line.
- **Right edge fact.** A fact at the right edge keeps its whole words while the words at the left lose an end where both do not fit. A fact goes whole rather than leave fewer than eight cells for the words at the left.

**States.**

| State | What the reader sees |
|---|---|
| `working` | The `◐` mark in Work Blue. The clock in Faint. The words `working 10m` in Text |
| `done` | The `✓` mark in Done Green. The clock in Faint. The word `done` in Text |
| `failed` | The `×` mark in Failed Dot. The words `failed` and the reason `git push rejected` in Error Red after a separator dot |
| `stopped` | The `⊘` mark in Stopped Faint. The words `stopped` and the reason `stopped by ada` in Text after a separator dot |
| `day line` | `Today` alone on its row in bold Secondary |

**Keys.** `Ctrl+T` opens the steps where a run head names it. `PgUp` pages up to the hidden lines where a marked day line names it. While the stop question stands `Enter` stops the run and `Esc` keeps it. `Ctrl+X` takes back the newest answer where the row names it. A click on the way back words takes it back too. A click on a run head that leads to steps opens the steps view. A click on a whole thought folds or opens it. A click on a call in the whole form toggles its output in place. In the short form a click on a step opens the steps view at that step. A click on an answered question opens the talk whole in the viewer with nothing folded. The `/expired` command shows or folds the expired group.

**Looks by terminal.**

- **Truecolour and 256 colours:** Inks are as Anatomy names them. No tool step under a working run is on a box ground on the page.
- **16 colours:** Inks have the nearest colour in the reader palette. Stop keys and expired command words and detail words in Secondary take the dim weight. The day name and the question words and the waiting mark keep bold weight.
- **Mono:** Colour draws none. The day name keeps bold weight. Question words keep bold weight. Thought words keep italic weight. Stop keys and expired command words and detail words in Secondary keep the dim weight. Signs and words keep the meaning.
- **`--ascii`:** Signs for states have stand-ins `*` for working and `+` for done and `x` for failed and `-` for stopped and `!` for a waiting question and `?` for an unknown state. The separator dot is `-`. The reply mark is `=`. The thought mark is `~`. The nested mark is `\`. Fold marks are `[+]` and `[-]`. Cut text is `...` in place of `…`. Colour and weights follow the tier.

**Usage.**

- Use it for the head row of a run on the bot page.
- Use its detail row under a head with no steps under it.
- Use it for the day line where the day changes on the page.
- Use it for a question at rest and an answered question in the talk.
- Use it for the expired fold line and the stop question row.
- Use the step row part in the steps view for one step whole.
- Use the status mark part where a row only needs the state sign beside a name.

Rust: `split_line(left, right, width, ellipsis)`, `event_line(state, look, run, row, width)`, `standing_line(state, look, line, width)`, `stop_line(state, look, clock, width)`, `block_lines(state, look, width)`, `place_step_line(line, full, ground)`, `talk_line(look, row, width)`, `expired_line(look, expired, withdrawn, permissions, open, width)`, `day_name(state, day)`, `day_line(state, look, day, width)` and `day_line_marked(state, look, day, hidden, width)`.

---

## 2. PICTURE

![Every state of the timeline event](timeline-event.png)

---

## 3. SOURCE

- [`timeline_event.rs`](timeline_event.rs)
