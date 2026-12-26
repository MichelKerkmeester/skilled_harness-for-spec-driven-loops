---
title: "Working line"
description: "The one row above the input with a moving star and the name of the work while a run of the shown bot works."
trigger_phrases:
  - "bots tui working line"
  - "run at work line"
  - "working star line"
version: 1.0.0.0
---

# Working line

---

## 1. OVERVIEW

The one row above the input that names a run at work and counts its time.

**Anatomy.**

- **Lead.** One blank opens the row. A moving star follows and one blank follows the star.
- **Work words.** Words then name the work. A reported step has a verb for its kind before its title and an ellipsis after the title. The verbs are Running and Reading and Editing and Searching. With no reported step the words are `Working…`.
- **Bracketed time.** A bracketed time follows the words and counts from the start of the run. A send counts from its own start until the page names its run.
- **Star steps.** The star steps through four shapes every quarter second.
- **Right-edge key.** The key is at the right edge as `Ctrl+T` plus the word `Steps` while the page names the run. On a small page the word `Steps` falls away.
- **Cutting.** A long name loses its end first and the time stays whole. The key loses its word first and then falls away whole when the name needs the room. A cut name keeps eight cells while a key still shows.
- **Stop question.** A stop question takes the whole row while it shows. It opens with a clock time and two blanks and prints Stop plus the bot name plus a question mark. The words `This ends its run.` follow only when the row also holds the answering keys. The answering keys are `Enter Stop` and `Esc Keep` only when the row holds them.
- **Stopping words.** While a stop runs the row prints `Stopping…` and no bracketed time.

**States.**

| State | What shows |
|---|---|
| `one` | A moving star and `Working…` and `(3s)` are on the row with no key at the right edge |

**Keys.**

- Ctrl+T opens the steps view.
- With mouse capture on a click on the row opens the steps view while nothing covers the page.
- Ctrl+C asks whether the run must stop while the run works.
- Enter stops the run while the stop question shows on the row.
- Esc keeps the run while the stop question shows on the row.
- A second Ctrl+C while the stop question shows leaves the app.

**Looks by terminal.**

- **Truecolour and 256 colours:** The star and the work words are regular in Work Blue. The bracketed time is in Faint. The key `Ctrl+T` is in Text and the word `Steps` is in Faint. A stop question clock is in Faint and its question is in Text and its answering keys are in Secondary. No fill draws.
- **16 colours:** Work Blue falls to the reader blue. Faint falls to the reader dark grey. Text stays the terminal own colour. The stop keys gain a dim weight at this tier.
- **Mono:** No colour draws. The star and the words and the time and the key stay. The star still moves.
- **`--ascii`:** The star is `*` in every frame so the star shows no step. An ellipsis is `...`.

**Usage.**

- Use it above the input for any working run of the shown bot.
- A run can show here with no send from this app.
- Use it as the only row on a conversation page that says a run works.
- Use the status mark part in a list row for a run state outside this row.
- Use a run head row in the timeline for a run that no longer works.

Rust: `line(state, look, width)`.

---

## 2. PICTURE

![The working line](working-line.png)

---

## 3. SOURCE

- [`working_line.rs`](working_line.rs)
