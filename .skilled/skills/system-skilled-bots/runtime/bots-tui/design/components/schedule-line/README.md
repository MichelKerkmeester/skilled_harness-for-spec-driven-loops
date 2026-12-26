---
title: "Schedule line"
description: "The top lines of a bot page that say its schedule and next run and name a source the page could not read."
trigger_phrases:
  - "bots tui schedule line"
  - "when a bot runs next"
  - "bot schedule"
version: 1.0.0.0
---

# Schedule line

---

## 1. OVERVIEW

The top lines of a bot page say when a bot runs next and name what could not be read.

**Anatomy.**

- **Schedule label.** The label Schedule draws in Faint. It pads to the value column with three blanks after the label. The value column widens to the Permissions label width where the permissions line also stands.
- **Schedule words.** Schedule words draw in Secondary. They read the trimmed summary where the read carries one. They read Scheduled where only a next fire stands known. They read On demand where neither stands known.
- **Next time.** Where a next fire stands known three blanks and a Next label in Faint and one blank and the time in Secondary follow. The time reads the clock alone on the same day. On another day it reads a day word or a date with the clock. An unreadable next fire time reads `?`.
- **Right words.** The right edge can carry NO QUESTIONS in bold Text where a live bypass stands for the shown bot. It carries ` until <time>` in Faint after those words. The right edge can carry stale in Warning Amber where the read is stale. Stale follows the bypass words after three blanks where both stand. Right words end on the last column only where at least four blanks part them from the left words.
- **Narrow line.** Where the line is narrow Next gives way first. The right words give way next. The clipped schedule words stand last. The cut row ends with `…`.
- **Permissions line.** Where permissions stand the same part draws a permissions line under the schedule line. Its Permissions label draws in Faint at the same value column. Its `<n> active` words draw in Secondary.
- **Unread line.** Where a source could not be read the same part draws an unread line under the schedule line and the permissions line. It opens with two blanks. It draws in Faint. Its words read runs unavailable and questions unavailable and runs and questions unavailable for those sources. Timeline words read timeline unavailable with the first error line after a colon where an error stands.

**States.**

| State | What the reader sees |
|---|---|
| `scheduled` | The schedule words stand with a Next time beside them. |
| `no schedule, stale` | The schedule words read On demand and stale stands at the right edge. |
| `a live bypass` | NO QUESTIONS stands at the right edge in bold Text with its until time. |
| `runs unavailable` | The unread line draws two blanks and runs unavailable in Faint. |

**Keys.** None. The line takes no key and draws no key hint. Keys that edit or pause a bot are in the bots list. A click on the line does nothing.

**Looks by terminal.**

- **Truecolour and 256 colours:** Labels draw in Faint and values draw in Secondary. NO QUESTIONS draws in bold Text and stale draws in Warning Amber. No fill draws.
- **16 colours:** Faint labels and Secondary values share the same dark grey word and stay regular weight. The words and the gaps carry the split between label and value. NO QUESTIONS stays bold in Text. Stale stays in Warning Amber.
- **Mono:** No colour draws. NO QUESTIONS stays bold and every other word stays regular. The cut mark stays as `…`.
- **`--ascii`:** Colours stay as the tier gives them. The cut mark becomes `...`.

**Usage.**

- Use the schedule line at the top of the bot page where the reader needs the schedule and the next fire at a glance.
- Draw the permissions line and the unread line from this same part under it where they stand.
- Use the detail block instead where the reader needs the conversation fields.
- Never add a key hint to this line. The keys that edit or pause the bot are in the bots list.

Rust: `permissions_line(look, active, width)`, `schedule_line(state, look, schedule, stale, width)`, `unread_words(unread, error)`, `unread_line(look, unread, error, width)`.

---

## 2. PICTURE

![Every state of the schedule line](schedule-line.png)

---

## 3. SOURCE

- [`schedule_line.rs`](schedule_line.rs)
