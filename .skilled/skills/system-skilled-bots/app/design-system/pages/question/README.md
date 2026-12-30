# Question

An open question of the shown bot that waits for your answer.

![Question](./screenshots/question.png)

| Fact | Value |
|---|---|
| Opens from | An open question of the shown bot |
| Main code | [`question_screen.rs`](../../../src/layout/overlay/question_screen.rs) |
| Keys | [`keys/overlay.rs`](../../../src/keys/overlay.rs) |

## What you can do

- Choose a numbered answer of the shown bot.
- Type your own words as the answer.
- Read the ask in the transcript as `● Ask 1 question`, with `✻ Waiting for your answer (asked HH:MM)` under it while it waits.
- Answer several questions of one ask through their tabs and the Send screen.
- Read the evidence the bot shows for what it wants to do.
- Put the question off and answer it later.
- Fold the question away and bring it back.

## Layout

| Area | Holds | Built from |
|---|---|---|
| Screen | The question between two rules in the place of the input | [Question card](../../components/organisms/question-card/README.md) |
| Transcript | The ask as `● Ask 1 question` and the waiting line under it | [Timeline event](../../components/organisms/timeline-event/README.md) |
| Card | The same question with a title rule where the page holds a box | [Question card](../../components/organisms/question-card/README.md) |
| Whole window | The card takes the whole window when the screen cannot hold it | [Question card](../../components/organisms/question-card/README.md) |
| Keys | The keys of the card where a key line draws. A quiet row names them on the screen | [Footer keys](../../components/organisms/footer-keys/README.md) |

## Terminal width

| Width | What changes |
|---|---|
| At any width | A question the screen cannot hold takes the whole window |
| Where name and deadline do not fit in one row | The deadline stands above the name |
| From 80 columns where the page holds a box | The boxed card is at most 64 columns wide |

## States

| State | What shows | Picture |
|---|---|---|
| Main | A wait with nothing chosen yet | [View](./screenshots/question.png) |
| Choice prompt | Numbered options stand as the answers. No yes or no rows stand | [View](./screenshots/question-choice.png) |
| Typed answer | Your words stand under the marked answer | [View](./screenshots/question-typed.png) |
| Refused answer | The answer was refused. A `Not sent.` line says why | [View](./screenshots/question-refused.png) |
| Permission on offer | A permission card shows the command over the answers | [View](./screenshots/question-permission.png) |
| Evidence open | The evidence stands open over the answers. A patch shows its lines | [View](./screenshots/question-evidence.png) |
| Partly read | Part of a long question stands unread. The area ends on a count of more lines | [View](./screenshots/question-partly-read.png) |
| Sending answer | The chosen answer is sending. The card keys are locked | [View](./screenshots/question-sending.png) |
| Outcome unknown | It may have arrived. The card says it is checked again in a moment | [View](./screenshots/question-outcome-unknown.png) |
| Expired | The time ran out. No answers stand to choose | [View](./screenshots/question-expired.png) |
| Withdrawn | The bot took the question back. No answers stand to choose | [View](./screenshots/question-withdrawn.png) |
| Narrow | The same wait in a narrow window | [View](./screenshots/question-narrow.png) |

## Rules

### Choosing an answer

- `Up` and `Down` move a mark over the answers. They choose nothing.
- Stepping to another answer lets go of the chosen answer.
- A number chooses its answer where that answer can be chosen.
- `Enter` on a marked answer shows the send line.
- A second `Enter` sends the chosen answer, and only 700 ms after the `Enter` that chose, so a held key sends nothing.
- Your own words never count as yes.
- A `No` with your words opens its send line with `No, `.

### Several questions in one ask

- A tab row stands under the top rule: `←`, one tab per question named `Question 1` and so on, then `Send`, then `→`.
- A tab marks `■` where its question holds an answer and `□` where it does not. The `Send` tab marks `✓` while it shows.
- `Tab` moves to the next question, and to the Send screen once every required question holds an answer.
- The Send screen reads each question back with its chosen answer. Nothing sends before `Enter`.
- The quiet row counts the answers, as `1 of 3 answered · nothing is sent yet`.

### Reading the question

- Only the question scrolls. The answers stay in place.
- Where part of the question stands unread the area ends on `↓ N more lines`.
- No yes can be chosen while text stands unread.
- `Enter` reads on while nothing is chosen and text stands unread.
- `Ctrl+O` opens or folds the evidence.

### Opening and putting off

- A card that opened by itself takes no number for two quiet seconds.
- A key the card ignores starts the two seconds again.
- Its arrows do nothing while the card stands untaken.
- A letter or a paste goes to the message box while the card stands untaken.
- On a card you opened, any letter that is no shortcut starts your words.
- `Esc` goes one step back first. Only then does it put the question off.
- `Ctrl+]` folds the question away. The same key brings it back.

### Colours and signs

- The card rules draw in Frame Blue.
- Who asks draws in Frame Blue on the screen.
- A delete command draws in Error Red and bold.
- A deadline in its last hour draws in Warning Amber.

## Keyboard and mouse

### Choosing

- `Up` and `Down` move the mark over the answers. They choose nothing.
- `1` to `9`: choose the answer with that number where it can be chosen.
- `Enter`: choose a marked answer. A second `Enter` sends it, 700 ms after the first at the soonest.
- `Left` and `Right`: change how long a chosen permission stands where your words are not open.

### Typing and leaving

- Letters put your words on the card where the card takes typing.
- `Left` and `Right` move the caret while your words are open.
- `Esc`: go one step back first. A step back can let go of the chosen answer.
- `Ctrl+O`: open or fold the evidence.
- `Ctrl+]`: fold the question away or bring it back.

### Mouse

- A click on an answer chooses it. A repeat press inside the click window chooses nothing.
- A click on Send sends it where the Send button stands.
- A click on Change steps back. Where the send line stands it goes back to your words.

## Change this page

- Words: [`change-words.md`](../../../../skilled-bot-status/references/design-system/change-words.md)
- Picture: [`change-a-picture.md`](../../../../skilled-bot-status/references/design-system/change-a-picture.md)
