# Permissions

The page that lists standing permissions and takes one back after a check.

![Permissions](./screenshots/permissions.png)

| Fact | Value |
|---|---|
| Opens from | `Alt+P` or the `permissions` entry in the command menu |
| Main code | [`permissions.rs`](../../../src/state/permissions.rs) |
| Drawing | [`permissions_page.rs`](../../../src/components/permissions_page.rs) |
| Keys | [`keys/permissions.rs`](../../../src/keys/permissions.rs) |

## What you can do

- Read what each standing permission covers.
- Read until when each standing permission stands.
- Read how often each permission was used where the runtime says so.
- Take the picked standing permission back after one question.
- Open the last use of the picked permission.
- Read the outcome of the last permission taken back.

## Layout

| Area | Holds | Built from |
|---|---|---|
| Header | The brand over the page | [Header](../../components/organisms/header/README.md) |
| Title | `Permissions` with the active count at the right | [Permissions page](../../components/organisms/permissions-page/README.md) |
| Intro | Intro text in Secondary with a blank row under it | [Permissions page](../../components/organisms/permissions-page/README.md) |
| Block head | A pick mark, a bot name, its reach and its end fact | [Permissions page](../../components/organisms/permissions-page/README.md) |
| Under lines | A note line, a command row or a used row under a head | [Permissions page](../../components/organisms/permissions-page/README.md) |
| Ended | An `Ended` heading with ended rows under it | [Permissions page](../../components/organisms/permissions-page/README.md) |
| Foot | The result of the last try to take a permission back | [Permissions page](../../components/organisms/permissions-page/README.md) |
| Footer | The `PERMISSIONS` chip with the keys of the page | [Footer keys](../../components/organisms/footer-keys/README.md) |

## Terminal width

| Width | What changes |
|---|---|
| Head and end fact fit | The end fact stands at the right edge. |
| Head and end fact do not fit | The head is cut. The fact wraps four cells in. |
| Note and used lines | They wrap at the page width less four cells. |
| A command is too long | One row shows its first line. It ends on the cut mark where more follows. |
| Rows go past the page | The picked permission stays in view. The last row counts the lines below. |
| A block is taller than the page | Its question stays in view while the page asks. |
| Title plus count do not fit | The count drops. The title stands alone. |

## States

| State | What shows | Picture |
|---|---|---|
| `listed` | Standing blocks stand under the intro. Ended rows stand below them. | [View](./screenshots/permissions.png) |
| `empty` | The title shows `0 active`. One none line stands in place of the standing blocks. Ended rows can still follow. | [View](./screenshots/permissions-empty.png) |
| Reading | One line reads `Reading the permissions.` | [View](./screenshots/permissions-reading.png) |
| Read failed | Error lines say nothing here proves that none stands. No block stands under them. | [View](./screenshots/permissions-read-failed.png) |
| Read failed, rows kept | Error lines stand over the blocks of an earlier read. | [View](./screenshots/permissions-failed-kept.png) |
| Ask to take back | The picked block asks whether to take it back, and the footer names Enter and Esc. | [View](./screenshots/permissions-ask-take-back.png) |
| Take back failed | A failed foot line at the foot of the page says it could not be taken back. | [View](./screenshots/permissions-take-back-failed.png) |

## Rules

### Standing

- A permission does not stand with an end reason on it.
- A permission does not stand with the `ended` state on it.
- A permission stands while its end time is in the future.
- With no readable end time, a permission counts as standing.
- The standing row with the latest end stands first. The grant id breaks a tie.
- The title count drops while a read error stands.

### Ended and pick

- An ended row leaves a day after its end time.
- An ended row with no readable end time does not stand.
- At most five ended rows stand.
- The right fact of an ended row says why it ended.
- The pick stays with its permission by id across reads.
- The first row is picked while the picked id is not listed.

### Reach words

- A pass reaches `every question`.
- A place reach reads `share with`, `send to`, `post to` or `only` plus its place.
- A command reach reads `this exact command`.
- Any other reach reads `an older permission`.

### Notes and used rows

- A pass adds a note about questions that still ask.
- A place reach adds the line `You do not see the text first.`
- The end fact reads `until` with a time or `end not known`.
- A used row reads `Not used yet` at zero uses.
- A used row names its limit where one stands.
- A used row names the last use time where one stands.

### Taking one back

- This page takes a permission back. It gives none.
- `x` asks only when the picked permission still stands.
- `x` asks only when no take back waits for an answer.
- While the page asks, the row reads `Take this back? <bot> asks again next time.`
- While it waits, its row reads `Taking it back.`
- `Up` and `Down` close the ask.

### Closing the ask and the outcome

- A click on another block closes the ask.
- A pick key, the wheel or a click on a block clears the outcome.
- `x` and an `Enter` for the last use clear the outcome.
- The foot opens with the done sign or the failed sign.

| Outcome | What the foot says |
|---|---|
| Taken back plain | The bot asks again next time. |
| Taken back reopened | One question is open again. |
| Taken back at work | The bot is at work on it. `/stop` ends the run. |
| Failed | It could not be taken back. The list is read again. |
| No answer | It may be taken back. The list is read again. |

### Colours and signs

- The picked block stands on the selection band where the band draws.
- The picked name draws in bold.
- Standing names draw in Text.
- Ended heads and their reason facts draw in Faint.
- Note and used lines draw in Secondary.
- Ask and take-back lines draw in Text.
- A failed read line draws in Error Red.

## Keyboard and mouse

### Keyboard

- `Up` and `Down` move the pick by one permission. They stop at the ends.
- `x` asks to take the picked permission back.
- `Enter` opens the last use when the picked permission has a last run or a source question.
- `Enter` takes it back where the page asks.
- `Esc` keeps it where the page asks.
- `Esc` goes back where the page does not ask.

### Keys that leave the page

- `Ctrl+C` goes back.
- `Ctrl+P` closes the page. It opens the command menu.
- `Ctrl+N` or `Alt+N` opens the next waiting question where one waits.

### Mouse

- The wheel moves the pick by one permission. It does nothing while the page asks.
- A click on a block picks that permission.
- A click on another block closes the ask.

## Change this page

- Words: [`change-words.md`](../../../../skilled-bot-status/references/design-system/change-words.md)
- Picture: [`change-a-picture.md`](../../../../skilled-bot-status/references/design-system/change-a-picture.md)
