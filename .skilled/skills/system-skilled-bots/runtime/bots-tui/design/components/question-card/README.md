---
title: "Question card"
description: "The open question of a bot with its answers and its send row, as a screen, a box on the page or a card across the whole window."
trigger_phrases:
  - "bots tui question card"
  - "open question card"
  - "answer card"
version: 1.0.0.0
---

# Question card

---

## 1. OVERVIEW

The card carries one open question from a bot until the reader answers it or puts it off.

**Anatomy.**

- **Title or top rule.** Boxed and whole window forms show a title row first. The title and full rules draw in Frame Blue and bold. The screen form shows one full rule on top. It has no title and no box.
- **Question tabs.** Where the card holds several questions a tab row shows under the title or top rule.
- **Who asks.** It shows who wants what. On screen who asks draws in Frame Blue and bold. On boxed and whole window forms who asks draws in Text.
- **Deadline.** Where the card carries a deadline it can show beside who asks. It can show above who asks where it does not fit beside. It can show short in the title row where the title carries it. It draws in Faint. It draws in Warning Amber in its last hour. In the title row it draws in Frame Blue and bold apart from its last hour.
- **Question.** It shows the question words. On screen the question draws in bold Text. On boxed and whole window forms the question draws in Text.
- **Evidence.** Where evidence stands it shows what the bot wants to do. Dashed label rules frame it on boxed and whole window forms where a label stands. On screen the evidence scrolls as text under the head. Plain evidence draws in Text. Added lines draw in Added Green. Removed lines draw in Error Red. Hidden pieces draw in Warning Amber. On screen rows of a delete command draw in Error Red and bold apart from hidden pieces.
- **Notes and place.** Notes and place rows follow the evidence where the card carries them. Warning notes draw in Warning Amber. Other notes draw in Secondary.
- **Answers.** Numbered answers show in order. A chosen or marked answer has a `❯` mark and draws in bold Text. Other answers that cannot be chosen draw in Faint. Other open answers draw in Secondary on boxed and whole window forms while the card takes answers. Other open answers draw in Text on screen while the card takes answers.
- **Review.** Where a batch review stands it replaces the answers. One cut row per question shows with a submit line under them.
- **Send line.** On screen a chosen answer can stand as a short send line in place of the options.
- **Your words.** Where the words line is open it shows your words. The first text row has a `>` words mark where that row shows. The caret shows in your words where the words line stands and the card is not closed.
- **Last line.** Where the last line stands it says what happens next in Secondary. The words `Not sent.` draw in Error Red where an answer did not land.
- **Send row.** Where a button row stands it shows a Send button. It shows a Change button where Esc lets go of a chosen answer and the row has room for Change.
- **Frame close.** A boxed card is at most 64 columns wide in total. It has side edges. It ends with a bottom edge. Blanks past a box take the page ground. A whole window form can have a rule over the last line. It can have a rule under the button row. The screen form can have a second rule at its foot. A quiet key row can stand under that rule where nothing is chosen and the row has room.

Long rows are cut at the card width.

**States.**

| State | What the reader sees |
|---|---|
| `open` | A top rule shows first. Who asks shows with a deadline in Warning Amber at the right. The bold question shows under it. Numbered answers show under the question. A second rule and a quiet key row close the screen. |

**Keys.** Up and Down move the mark over the answers and choose nothing. They scroll a text that has not been read to its end. They move in your words where your words are open. PgUp and PgDn move by one page. A number chooses its answer where digits choose. A number types into your words where digits are text. Typing letters puts your words on the card where the card takes typing. Your words are never a yes. Enter shows the next part of a text that was not read to its end. Enter sends a chosen answer where no unread text stands first. Esc goes one step back where a step back stands. A step back can let go of a chosen answer. A step back can fold opened evidence. A step back can return to your words from the send line. Esc puts the card off where no step back stands. The question still waits after Esc puts it off. Ctrl+O opens folded evidence. Ctrl+O folds opened evidence again. Ctrl+] folds the question away. Ctrl+] brings it back. A plain terminal may send that key as Ctrl+5. Left and Right change how long a chosen permission stands where your words are not open. Left and Right and Home and End move the caret where your words are open. Backspace deletes a character before the caret where your words are open. Ctrl+J adds a line to your words without sending them where your words are open. Shift+Enter and Alt+Enter do the same. On a batch card Tab and Alt+] show the next question. Alt+[ shows the previous question. A click on an answer chooses it. A click on a live Send button sends it. A click on a live Change button lets go of a chosen answer. A click on a question tab opens that question. A click on a live submit line sends the batch answers.

**Looks by terminal.**

- **Truecolour and 256 colours:** A boxed card and a whole window card stand on the Card Surface fill. The screen form stands on the page ground. A resting button that stands out stands on the Button fill. The Change button has no fill at rest. Resting answers on the screen stand on no fill. A chosen button or a button under the pointer stands on the Button Lit fill even on the screen. A pressed button draws reversed.
- **16 colours:** No card surface and no button fill draws. The nearest palette colour carries each ink. Quiet words and dashed rules also take dim weight. A button that stands out takes `[` at its first cell and `]` at its last cell. A button under the pointer takes an underline.
- **Mono:** No colour and no fill draws. Bold words stay bold. Buttons that stand out keep their brackets. A button under the pointer takes an underline. The signs stay as `▸` and `>` and `❯` and `…`.
- **`--ascii`:** No card surface and no button fill draws. Colours stay as the tier gives them. Buttons that stand out keep their brackets. The fold mark becomes `[+]`. The words mark becomes `:`. The cut mark added by this part becomes `...`. Full rules and dashed rules become `-`. Box sides become `|` and box corners become `+`.

**Usage.**

- Use it for a question or permission that needs an answer now.
- Use the timeline event part instead for a question at rest in the talk or an answered question.
- Use the elsewhere page instead where a question waits in another repository.
- Draw answers only through this card while the question is open.

Rust: `open_line(look, open, row, width)`, `draw_page(frame, state, look)`.

---

## 2. PICTURE

![Every state of the question card](question-card.png)

---

## 3. SOURCE

- [`question_card.rs`](question_card.rs)
