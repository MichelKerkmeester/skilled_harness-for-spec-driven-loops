# Question card

The open question of a bot with its answers and its send row until the reader answers it.

![Question card gallery](./question-card.png)

| Fact | Value |
|---|---|
| Layer | Organism |
| Kind | Single part |
| Rust module | `question_card` |
| Code | [`question_card.rs`](../../../../src/components/question_card.rs) |
| Follows | Own design |

## When to use it

### Use it for

- A question or permission that needs an answer now.
- Choosing between the numbered answers of an open question.
- Typing your own words as the answer where the card takes typing.

### Use something else

- For a question at rest in the talk use [Timeline event](../timeline-event/README.md).
- For a question waiting in another repository use [Elsewhere page](../elsewhere-page/README.md).
- To take back a standing permission later use [Permissions page](../permissions-page/README.md).

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Top rule or title | Frame Blue rule or title row | No |
| Who asks | Who wants what with its deadline | No |
| Tab row | One tab per question and a Send tab where several questions stand | Yes |
| Question | The question words | No |
| Evidence | What the bot wants to do | Yes |
| Answers | Numbered answers | No |
| Words | Your typed answer | Yes |
| Last line | What happens next | Yes |
| Keys row | The quiet keys under the bottom rule | Yes |

### Rows

- Boxed and whole window forms show a title row first.
- The screen form shows one full rule on top with no title and no box.
- A tab row shows under the who asks row where the card holds several questions.
- The who asks row names the count where several questions stand, as `shop-helper asks 3 questions`.
- On screen who asks draws in Frame Blue and bold.
- On boxed and whole window forms who asks draws in Text.
- The deadline draws in Faint beside who asks. A tight card shows the short deadline in Frame Blue in its title.
- In its last hour the deadline draws in Warning Amber.

### Question and evidence

- On screen the question draws in bold Text.
- On boxed and whole window forms the question draws in Text.
- A wide screen puts an answer's description under its name in Faint. A narrow screen puts it beside the name.
- Dashed label rules frame the evidence on boxed and whole window forms where a label stands.
- On screen the evidence scrolls as text under the head.
- Plain evidence draws in Text.
- Added lines draw in Added Green and removed lines draw in Error Red.

### Notes and answers

- Hidden pieces of evidence draw in Warning Amber.
- Warning notes draw in Warning Amber and other notes draw in Secondary.
- Numbered answers show in order.
- The screen opens with nothing chosen. Its keys row reads `Nothing is chosen yet`.
- A chosen answer stands on the selection band in bold Frame Blue with the prompt mark in front of it.
- Other answers that cannot be chosen draw in Faint.
- Open answers draw in Secondary on boxed forms while the card takes answers.

### Screen answers and words

- Open answers draw in Text on screen while the card takes answers.
- On screen a chosen answer replaces the options with one send line, as ` ❯ 1. Best code wins`.
- Under the send line the row reads `Enter to send` in bold Text and `Esc to change` in Faint.
- Where the words line is open it shows your words.
- The first text row has a words mark where that row shows.
- The caret shows in your words where the words line stands and the card is not closed.
- Where a batch review stands it shows each question with its chosen answer.

### Send row and frame

- Where the last line stands it says what happens next in Secondary.
- The words `Not sent.` draw in Error Red where an answer did not land.
- Where a button row stands it shows a Send button.
- The row shows a Change button where `Esc` lets go of a chosen answer and the row has room.
- A boxed card is at most 64 columns wide in total with side edges and a bottom edge.
- Blanks past a box take the page ground.

## Variants

### Form

| Value | Looks like | Use it for |
|---|---|---|
| `screen` | One top rule on the page ground with no box | A question or permission on a conversation page |
| `boxed` | A box on the card surface at most 64 columns wide | A page that holds a box for the card |
| `whole window` | The card takes the window on the card surface | A small window or a very long question |

## Sizes

- A boxed card is at most 64 columns wide.
- A boxed card stands only from 80 columns where the page holds a box.
- Below that width the card takes the window or stands as a screen.
- Long rows are cut at the card width.

## States

| State | What changes |
|---|---|
| `open` | A top rule shows first. Who asks shows with its deadline. The bold question and numbered answers follow |
| `boxed card` | A person sees this box in the talk on a wide page. It holds the card on its surface |
| `whole window` | A person sees the whole card fill the window where no box stands on a small window |
| `batch tab row` | The tab row names `Question 1` to `Question 8` and ends on `Send`. Answered tabs draw in Done Green |
| `batch review` | The review shows each question with its chosen answer, then `Enter to send` and `Esc to change` |
| `typed words` | A person sees the words line here while your own words stand in the card |
| `chosen answer` | The chosen answer stands as a send line on the band, with `Enter to send` and `Esc to change` under it |

<!-- component-pages:state-pictures:start -->
### Each state

**open**

![open](states/open.png)

**boxed card**

![boxed card](states/boxed-card.png)

**whole window**

![whole window](states/whole-window.png)

**batch tab row**

![batch tab row](states/batch-tab-row.png)

**batch review**

![batch review](states/batch-review.png)

**typed words**

![typed words](states/typed-words.png)

**chosen answer**

![chosen answer](states/chosen-answer.png)
<!-- component-pages:state-pictures:end -->

## Behaviour

### Ground and buttons

- The boxed card and the whole window card stand on the Card Surface fill.
- The screen form stands on the page ground.
- A resting button that stands out stands on the Button fill.
- The Change button has no fill at rest.
- A chosen button or a button under the pointer stands on the Button Lit fill.
- A pressed button draws reversed.

### Ink by tone

- Border runs draw in Frame Blue and bold.
- Strong runs draw in Text and bold.
- Quiet runs, fold marks and the words mark draw in Secondary.
- Faint runs draw in Faint and stale runs draw in Warning Amber.
- Dash runs draw in Dash.
- Danger runs draw in Error Red.

### Looks by terminal

- At 16 colours no card surface and no button fill draws.
- At 16 colours the nearest palette colour carries each ink.
- At 16 colours a button that stands out takes brackets at its first cell and its last cell.
- Mono draws no colour and no fill.
- In mono bold words stay bold and buttons that stand out keep their brackets.
- In mono a button under the pointer takes an underline.

### ASCII look

- No card surface and no button fill draws with `--ascii`.
- Buttons that stand out keep their brackets with `--ascii`.
- The fold mark becomes `[+]` with `--ascii`.
- The words mark becomes `:` with `--ascii`.
- Full rules and dashed rules become `-` with `--ascii`.
- Box sides become `|` and box corners become `+` with `--ascii`.

## Keyboard and mouse

### Choosing

- A question and a permission open with nothing chosen.
- `Up` and `Down` move the mark over the answers. They choose nothing on their own.
- A number chooses its answer at once.
- `Enter` chooses the marked answer where nothing is chosen yet.
- A second `Enter` sends the chosen answer.
- `Esc` goes one step back: the chosen answer, the opened text, then the card.
- `Esc` puts a waiting question off where no step back stands.
- `Esc` closes a card that takes no answer.

### Typing

- Typing letters puts your words on the card where the card takes typing.
- Your typed words never send as a yes.
- A card that opened by itself sends letters and paste to the message box.
- A card that opened by itself takes no number for two seconds without a key.
- The arrows do nothing on a card that opened by itself.
- `Up` and `Down` move the caret where the words editor stands open.
- `Left` and `Right` change the end of a chosen standing permission where your words are not open.

### Evidence

- `Ctrl+O` opens folded evidence and folds opened evidence again.
- `Up` and `Down` scroll the evidence where the evidence is longer than its room.
- `Enter` reads on where unread evidence stands and nothing is chosen.
- `PgUp` and `PgDn` move by one page.
- `Ctrl+]` folds the question away and brings it back.
- `Ctrl+5` does the same as `Ctrl+]`.

### Batch questions

- `Tab` shows the next batch question or the batch review.
- `Alt+]` shows the next batch question or the batch review.
- `Alt+[` shows the previous batch question or the batch review.
- `Ctrl+B` opens the note editor of the shown batch question or closes it again.
- On a batch tab a chosen answer is put aside, never sent. The review sends the set.
- Send opens when every required question has an answer.

### Mouse

- A click on an answer chooses it.
- A click on a live Send button sends it.
- A click on a live Change button lets go of a chosen answer.
- A click on a question tab opens that question.
- A click on the Send tab opens the review.

## Properties

<!-- component-pages:properties:start -->
| Function | Takes | Gives | Meaning |
|---|---|---|---|
| `open_line` | `look: &Look, open: &CardView, row: usize, width: usize` | `Line<'static>` | One row of the open card in the inks of the sheet, blank up to `width` where the box ends. |
| `draw_page` | `frame: &mut Frame, state: &State, look: &Look` | - | Draws the open question over the whole window, where the page holds no box for it, and the question screen at the foot of a conversation page. Its rows already carry the title, the answers and what happens next, so nothing is placed here but the caret in the operator's words. The screen stands on the page's ground; a card that takes the window keeps the card's own surface. |
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
<details>
<summary><b>All 14 tokens</b></summary>

| Name | Value | Meaning |
|---|---|---|
| `glyphs.fold_closed` | `▸ / [+]` | The mark before a folded group's heading. |
| `glyphs.ellipsis` | `… / ...` | The mark that stands for text cut short, which `clip` measures. |
| `roles.panel_rule` | `accent, bold` | The rule a docked panel draws across its top, which sets it apart from the pane above. |
| `roles.row` | `text` | A row of a list. |
| `roles.md_bold` | `text, bold` | A reply's bold run. |
| `roles.hint` | `dim, dim at 16 colours and in mono` | A hint under a list or a prompt. |
| `roles.row_meta` | `faint` | A row's age and the muted second lines under it. |
| `roles.flag_stale` | `stale` | The header's warning that the readings are stale. |
| `roles.panel_dash` | - | The dashed rules a prompt draws above and below the text it asks about. |
| `roles.code_added` | `added` | A line a highlighted diff adds. |
| `roles.code_removed` | `error` | A line a highlighted diff removes. |
| `roles.turn_failed` | `error` | The reason a chat send failed, on its row above the input. |
| `roles.row_picked` | `bold, reversed at 16 colours and in mono` | The ink the words of the row the cursor is on take over their own weight, where no band marks the row: nothing on a sheet that bands it. |
| `roles.mark_done` | `done` | The mark for a run that finished. |

</details>
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
### Pages

- [Conversation](../../../pages/conversation/README.md): `src/screens/bot_page.rs`
- [Question](../../../pages/question/README.md)

### Other files

- Shared screens file: `src/screens/mod.rs`
<!-- component-pages:where-used:end -->

## Notes for engineers

- This file paints rows from the measured card view.
- The layout measures the title, the answers and what happens next.
- This file places only the caret in your words.
- A sign whose stand-in is wider takes its cells from the next blank ones.
