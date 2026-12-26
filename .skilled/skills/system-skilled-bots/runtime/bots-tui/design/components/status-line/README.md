---
title: "Status line"
description: "One news item at the right end of the footer, from an exit warning to a run that just ended."
trigger_phrases:
  - "bots tui status line"
  - "footer failure notice"
  - "run just finished line"
version: 1.0.0.0
---

# Status line

---

## 1. OVERVIEW

The right end of the footer shows one news item at a time, from an exit warning to a run that just ended.

**Anatomy.** Only one case draws at a time and the earlier case in this list wins.

- **Exit warning.** It is first when a second press to quit is pending. Its long form says that the second press quits, names a queued line that would not be sent and names an unsent draft with its bot when a draft or a stash would be lost. When the long form is too wide for the row, the short form names the queued line or the draft that the press would drop.
- **Short message.** A short message follows for three seconds. A failed short message has the failed mark before its words and a plain short message has no mark.
- **Newest failure.** It draws its first line only and control characters in that line read as `?`. A send notice draws plain words with no mark. Other failures show the failed mark, one blank and then the words. A failure gives way when the notice row above the input or the rows under the bots list already draw it.
- **Suffixes.** A resend label can follow the failure words after a separator dot. A re-run command can follow in words that read `Re-run:` plus the command. Each suffix shows only when the whole line with that suffix fits the room left for the failure words.
- **Header warning.** A warning that the header line had no room for follows the failure. It shows the handed-over words with no mark.
- **Run that just ended.** It is last and shows for five seconds when no earlier case draws. Its sign comes from the status mark. Its words name the bot and say done or failed. A count after `+` names more finished runs.

The failed mark uses Failed Dot ink. Failure words use Text ink. A done sign and its words use Text ink together in one run. A failed sign is separate from its Text words. A handed-over failure flag uses Error Red ink and a handed-over stale flag uses Warning Amber ink. Other words here use Text ink. In the footer the `bots-ui:` prefix drops before the cause is cut when the room is short.

**States.**

| State | What the reader sees |
|---|---|
| `keys alone` | Nothing shows at the right end and the keys at the left are alone. |
| `failure` | The failed mark `×` in Failed Dot ink opens the status words. The words `bots: inbox --json exited 1: index locked` follow in Text ink. |
| `failure with re-run` | The failed mark `×` opens the status words. The words read `bots-ui: answer timed out after 1s, it may have landed Re-run: bots answer -- a approve --scope once`. |
| `notice` | The words `Removed 2 hidden characters before sending.` show in Text ink with no mark. |
| `exit hint` | The words `Second Ctrl+C quits` show in Text ink. |
| `exit hint with a draft` | The long words `Second Ctrl+C quits and drops the unsent draft to hello` show whole in Text ink. The chip is gone and only `Enter Type` and `Esc` remain at the left. |
| `blank` | At the right end the status words are only the failed mark `×` in Failed Dot ink and one blank cell. No words follow the mark. |

**Keys.** No key or click acts on this line by itself. Its words can name the next press and the keys they name act on the screen around the line. The status words are not a button and name no key press.

**Looks by terminal.**

- **Truecolour and 256 colours:** Failure words are regular Text and the failed mark is regular Failed Dot. A handed-over failure flag is regular Error Red and a handed-over stale flag is regular Warning Amber. Other words are regular Text and no words have a fill behind them.
- **16 colours:** No words have a fill behind them. Words in Text ink use the terminal default colour. The failed mark and Error Red ink both use the reader red and Warning Amber ink uses the reader yellow.
- **Mono:** No colour draws and all words are regular weight. The failed mark still reads `×` and the done sign still reads `✓`.
- **`--ascii`:** The failed mark reads `x` and the done sign reads `+`. The dot in the resend label reads `-`. No words have a fill behind them.

**Usage.**

- Use this line for one short news item at the right end of the footer. Keep it to one item because an earlier case in the Anatomy order replaces a later one.
- Keep failure words to one line because this part draws the first line only.
- Do not draw the same failure again here when the notice row above the input or the rows under the bots list already draw it.
- Use the header line instead for counts and for warnings that fit at the top. Hand over only a warning that the header line had no room for.
- Use the working line instead while a run is at work and use this line only after the run has ended.
- On a conversation let these words take the first quiet footer row while they are present. The place words return when the status words go.

Rust: `status_text(state, look)`, `without_speaker(parts, room)`, `bar_parts(state, look, width, overflow)` and `bar_text(state, width, look, overflow)`.

---

## 2. PICTURE

![Every state of the status line](status-line.png)

---

## 3. SOURCE

- [`status_line.rs`](status_line.rs)
