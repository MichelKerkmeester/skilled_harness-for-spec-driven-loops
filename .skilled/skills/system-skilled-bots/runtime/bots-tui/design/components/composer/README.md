---
title: "Composer"
description: "The chat input between its rules, with the prompt, the draft and the caret for a message to the shown bot."
trigger_phrases:
  - "bots tui composer"
  - "chat input"
  - "message box"
version: 1.0.0.0
---

# Composer

---

## 1. OVERVIEW

The input at the foot of the chat where a message to the shown bot takes shape.

**Anatomy.**

- **Top rule.** On a conversation page a full-width rule runs above the input rows. It carries `stash` at its right end while a draft is set aside. It counts draft rows above the window as `↑ 1 more line` or `↑ 2 more lines`. A narrow rule drops a field whole and it drops `stash` first.
- **First input row.** It opens with a blank and the prompt `❯` and a blank.
- **Draft or placeholder words.** The row shows the wrapped draft. With no draft it shows the placeholder words. At rest a refusal holds the composer and the refusal words show on the input row instead.
- **Later rows.** Every later row opens with three blanks and draft text. Its text aligns under the first draft word.
- **Caret.** The caret is on the cell where the next character lands.
- **Filter words.** While the slash list rides under the input on a conversation page the input row shows a slash and the filter words and the draft hides.
- **Bottom rule.** A full-width rule runs below the input rows. It counts draft rows below the window with a down arrow. A narrow rule drops the count whole.
- **Other framed screens.** One rule runs above the input rows and the screen rule below closes the composer. Later draft rows there open with two blanks.
- **Bare form.** A bare composer has one row with the prompt and the draft row under the caret. It has no rule.

**States.**

| State | What shows |
|---|---|
| `idle` | The prompt and the placeholder words are in Secondary between two rules |
| `typing empty` | The prompt is bold in Text and the placeholder words are in Secondary |
| `typing` | The prompt is bold in Text and the draft is regular in Text |
| `several rows` | Wrapped draft rows are between the rules with the prompt on the first shown row. The top rule counts the rows above the window and no count shows below because the caret is at the end |
| `bare` | One row shows the prompt and the draft row with the caret. No rule draws |
| `bare wrapped` | One row shows the caret row of a long draft and the other draft rows do not show |
| `sending` | The draft is empty with placeholder words in Secondary and a bold prompt in Text while a send is out |

**Keys.**

- Enter or a printable letter starts typing at rest unless a refusal holds the composer.
- With mouse capture on a click in the input focuses it and puts the caret on the clicked cell.
- Enter sends the draft while typing. Enter while a send is out queues the draft when nothing is queued yet.
- Backslash then Enter adds a line. Ctrl+J or Shift+Enter or Alt+Enter adds a line.
- Esc stops typing and keeps the draft.
- Ctrl+S while typing sets the draft aside and a second Ctrl+S brings it back.
- Backspace deletes the character before the caret while typing.
- Left and Right move the caret between characters. Home and End move the caret to the ends of its line. Up and Down recall sent lines while typing and no menu is open.

**Looks by terminal.**

- **Truecolour and 256 colours:** Rules are in Rule. Counts and `stash` are in Secondary. Placeholder words are in Secondary. While typing the prompt is bold in Text and the draft is regular in Text.
- **16 colours:** The same words and rules use the reader palette. Rule and Secondary take a dim weight at this tier. The typing prompt stays bold in Text.
- **Mono:** No colour draws. The rules stay. Counts and placeholder words keep a dim weight. The typing prompt stays bold.
- **`--ascii`:** The prompt is `>`. A rule is `-`. An up count arrow is `^` and a down count arrow is `v`. An ellipsis is `...`.

**Usage.**

- Use it for a message draft to the shown bot at the foot of the chat.
- The placeholder reads `Answer` plus the bot name only while a question of that bot waits open. A folded question or a put-off question returns the placeholder to `Message` plus the bot name.
- Draw no message box while an open question holds the keys. Answer through the question screen or the question card instead.
- Keep the `stash` word on the top rule while a draft sits set aside.

Rust: `chat_composer_block(state, look, width, framed)` and `draft_start(state, rows, drawn)`.

---

## 2. PICTURE

![Every state of the composer](composer.png)

---

## 3. SOURCE

- [`composer.rs`](composer.rs)
