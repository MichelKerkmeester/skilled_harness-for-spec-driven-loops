---
title: "Step row"
description: "One step of a run with its mark and its result in the bots terminal app."
trigger_phrases:
  - "bots tui step row"
  - "run step result"
version: 1.0.0.0
---

# Step row

---

## 1. OVERVIEW

One step of a run with its first row and the rows under it.

**Anatomy.**

- **Clock.** The first row opens with the clock time where the width gives the row a clock. Five cells hold the time and two blanks follow it. The time is in Faint outside a box.
- **Mark.** Next is the step mark and one blank. A thought has `∴` in Secondary. Speech has `●` in Text. A task has `⎿` in Secondary. A note has `◦` in Secondary most times. An error note has `×` in Failed Dot. A warning note has `↻` in Secondary. A plan with every item done has `✓` in Done Green. Any other plan has `◐` in Work Blue. A running tool has `◐` in Work Blue. A tool with state ok has `✓` in Done Green. A failed tool has `×` in Failed Dot and in Box Error inside a box. A denied tool has `⊘` in Stopped Faint. Any other tool state and a gap have `◇` in Unknown Ink. A subagent step has its state mark two cells in where the clock is drawn. A narrow subagent row has `⎿` in Secondary outside a box in place of its state mark.
- **Verb and title.** Where the step has a verb it has a seven cell field with a clock and a six cell field without a clock. The title is in Text. A thought title is in Thought and italics. A gap title is in Secondary with the dim weight at 16 colours and in mono. A tool title in a box is in bold Text.
- **Fact.** The fact is at the right edge. A running tool shows the word running or the time so far or both in Work Blue unless a time row under its output shows the time. A failed fact is in Error Red outside a box and in Box Error inside a box. Other facts on an unpicked step are in Faint outside a box and in Box Text inside a box.
- **Rows under the head.** Rows under the first row start in the verb column. Below 24 rows a thought puts `│` in Rule before each row with one blank after the bar. Speech has no bar and is under the title words. Added rows are in Added Green and removed rows are in Error Red outside a box. Inside a box added rows keep Added Green and removed rows are in Box Error. Most other output in a box is in Box Text. Words an edit changes are in reverse video in the steps drawing.
- **Plan items.** Each plan item opens with its own mark. A done item has `✓` in Done Green and its words in Secondary. The item at work has `◐` in Work Blue and its words in Text. An open item has `◌` in Scheduled Faint and its words in Secondary. Any other item state has `◇` in Unknown Ink. Later rows of an item are two cells in from its mark.
- **Rows about the whole run.** A busy row and an asks row have the run mark in its state colour. The asks row has its verb in Attention Yellow. The busy row has its verb in Secondary. Their words are in Text and their facts are in the state colour at the right edge. The first row of a note opens with `◦` in Secondary. The first row of a sentence that says no thought words came opens with `∴` in Secondary one cell in.
- **Call on the chat page.** A single call opens with `●` in its state colour. Its verb is bold in Text and its title is in Text. Command facts are in Faint at the right edge. A call with output names the toggle key behind its title where the whole title and the facts and the key words fit.
- **Group on the chat page.** Calls in a row have one sentence under the same round mark. The sentence counts calls by kind. The failed count is in Error Red. The denied and stopped counts are in Text. A folded group names the toggle key at its end where the sentence and the counts and the whole key words fit.
- **Edit rows on the chat page.** An edit puts each changed row on a ground where grounds draw. An added row is on Added Row with Added Gutter under its number column and Added Word under changed words. A removed row is on Removed Row with Removed Gutter under its number column and Removed Word under changed words. The sign and number column are in Added Green on an added row and in Error Red on a removed row. Code after the number column has the colours of its language where the file names a language. Plain code is in Text where no language is named. Rows around the change are in Faint on no ground.
- **Box ground.** A tool in a box is on a ground from edge to edge where a ground draws. A running tool is on Box Running. A tool with state ok is on Box Done. A tool in any other state is on Box Failed.
- **Picked step.** A picked step outside a box has a bold title on the selection band where the band draws. A picked step in a box keeps the ground of its state where the ground draws. Its clock time is in bold Text and reverse video where the row has a clock and the ground draws. Its verb is in bold Text and reverse video where the row has no clock and the ground draws.

**States.**

| State | What the reader sees |
|---|---|
| `running` | The `◐` mark in Work Blue. The verb Run. The command. The time so far at the right edge in Work Blue |
| `picked` | A bold title on the selection band. The `✓` mark in Done Green. Output under the head |
| `failed and folded` | The `×` mark in Failed Dot. `exit 1` at the right edge. The last output line in Error Red. A fold count under it with `▸` |
| `edit open` | The `✓` mark and the Edit verb and the file path. `+3 -1` at the right edge. Added lines in Added Green and removed lines in Error Red. Lines around the change in Secondary. Changed words in reverse video |
| `box running` | Box rows on Box Running. The `◐` mark in Work Blue. A bold Text title. The time so far at the right edge in Work Blue |
| `box done` | Box rows on Box Done. Output in Box Text. `exit 0` at the right edge in Box Text. A row with `Took 8.2s` in Box Text |
| `box failed` | Box rows on Box Failed. The `×` mark and the fact in Box Error. Output in Box Text |
| `box changed word` | Box rows on Box Done. The removed line in Box Error. The added line in Added Green. The changed word in reverse video |
| `thinking` | The `∴` mark in Secondary. Thinking in Thought italics. Thought rows after `│` in Rule with words in Thought italics |
| `says` | The `●` mark in Text. The word Says as the title. Spoken words in Text under the title |
| `plan` | The `◐` mark in Work Blue. Plan and `2 of 4 done`. Each item with its own mark. Done items in Done Green. The item at work in Work Blue with words in Text. The open item in Scheduled Faint with words in Secondary |
| `denied` | The `⊘` mark in Stopped Faint. `denied` at the right edge in Faint. Reason words in Text under the head |
| `hostile text` | A failed Read step with cleaned title words. The last output row is cleaned words cut with `…` at the edge. No escape sequence reaches the screen |

**Keys.** In the steps view `Up` and `Down` pick a step. `Enter` opens the picked step or folds it. `Ctrl+O` opens every step or folds them all. A click on a step row picks that step and opens or folds it. On the chat page in the whole form `Ctrl+O` opens or folds all tool output. A click on a call or a group in the whole form toggles its output in place. A click on a whole thought folds or opens it. In the short form on the chat page a click on a step opens the steps view at that step. While the stop question stands in the steps view `Enter` stops the run and the other step keys and clicks do nothing.

**Looks by terminal.**

- **Truecolour and 256 colours:** Box grounds draw. Diff grounds draw. The selection band draws. A tool box is on Box Running or Box Done or Box Failed from edge to edge. Changed edit rows on the chat page are on Added Row or Removed Row grounds. A picked step outside a box is on the selection band.
- **16 colours:** Box grounds draw none. Diff grounds draw none. The selection band draws none. Inks have the nearest colour in the reader palette. Secondary words take the dim weight. A picked head title is bold in reverse video.
- **Mono:** Colour draws none. Grounds draw none. Weights stay. Thought words stay in italics. A boxed title stays bold. A picked title stays bold in reverse video. Changed words in the steps drawing stay in reverse video. Signs and words keep the meaning.
- **`--ascii`:** Box grounds draw none. Diff grounds draw none. The selection band draws none. Colour and weights follow the tier. State marks have stand-ins `*` for working and `+` for done and `x` for failed and `-` for stopped and `o` for scheduled and `?` for unknown and `!` for needs you and `r` for recurring. Other marks have stand-ins `=` for a call dot and `|` for a thought bar and `\` for a nested step and `~` for a thought and `[+]` for a fold count and `...` for cut text. A picked step outside a box has `>` after its mark at 256 colours and at truecolour.

**Usage.**

- Use it in the steps view for one step with its rows under its head.
- Use its quiet call line and group sentence and diff rows on the chat page.
- Use the timeline event part for the head row of a run on the bot page.
- Use the status mark part for a row that only needs the state sign beside a name.
- Never write a step mark of your own.

Rust: `step_lines(step, rows, picked, now, offset, width, look)`, `box_ground(record, fold, look)`, `on_ground(line, width, ground)`, `note_line(row, offset, width, look)`, `head_line(step, picked, now, offset, width, look)`, `group_line(steps, width, look)`, `call_line(step, now, width, look)`, `diff_lines(rows, width, look, lang)`, `edit_lang(step, row)` and `fact_spans(fact, ink, look)`.

---

## 2. PICTURE

![Every state of the step row](step-row.png)

---

## 3. SOURCE

- [`step_row.rs`](step_row.rs)
