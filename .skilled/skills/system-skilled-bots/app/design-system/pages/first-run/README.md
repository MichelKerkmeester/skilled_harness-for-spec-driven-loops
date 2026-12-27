# First run

The page body while a repository holds no bot.

![First run](./screenshots/first-run.png)

| Fact | Value |
|---|---|
| Opens from | A landed status read that names no bot |
| Main code | [`mod.rs`](../../../src/screens/mod.rs) |
| Drawing | [`first_run.rs`](../../../src/components/first_run.rs) |
| State | [`status.rs`](../../../src/state/status.rs) |

## What you can do

- Read what answered the status read.
- Read what is still missing.
- Read the command that closes a gap where one exists.
- Read the one setup command for the repository.
- Read what each part of the screen will hold.

## Layout

| Area | Holds | Built from |
|---|---|---|
| Title | `Your AI teammate` on the first body row | [First run](../../components/organisms/first-run/README.md) |
| No bot line | One quiet line under the title | [First run](../../components/organisms/first-run/README.md) |
| Checks | Three lines with a mark in front of each | [Status mark](../../components/atoms/status-mark/README.md) |
| Commands under checks | A command under its check with the nested mark | [First run](../../components/organisms/first-run/README.md) |
| Setup line | One line under a blank row | [First run](../../components/organisms/first-run/README.md) |
| Preview | A note plus four rows that name the parts of the screen | [First run](../../components/organisms/first-run/README.md) |

## Terminal width

| Width | What changes |
|---|---|
| Body under 20 rows | The preview drops. Checks plus the setup line stay. |
| Body of 20 rows or more | The preview stands under the setup line. |
| A setup line is too long | It wraps at the body width. No word is cut. |
| A command under a check is too long | It wraps under its first word column. |
| A check line is too long | It is cut at the body width with the cut mark. |
| A preview row is too long | It is cut at the body width with the cut mark. |

## States

| State | What shows | Picture |
|---|---|---|
| `index missing` | The index check carries the scheduled mark. Its rebuild command hangs under it. | [View](./screenshots/first-run.png) |
| `index built` | The index check carries the done mark. No rebuild command hangs under it. | [View](./screenshots/first-run-index-built.png) |
| Short body | Checks and the setup line stand alone. The preview rows are absent. | [View](./screenshots/first-run-short-body.png) |
| No status read yet | This page does not draw. The no-bot welcome stands in its place. | [View](./screenshots/first-run-no-status.png) |
| First read failed | This page does not draw. A refused form shows the error line. | [View](./screenshots/first-run-read-failed.png) |

## Rules

### When it stands

- The page stands only after a status read has landed.
- The page stands only where that read names no bot.
- A failed later read keeps the page on the older read.
- While the first read waits, this page does not draw.
- With no landed read and no error, the no-bot welcome stands in its place.
- With a failed first read, a refused form stands in its place.
- No input line stands on this page.

### Title row

- No rule stands under the blank title row over this page.

### Check words

- The `bots CLI` check always carries the done mark here.
- Its words read `bots CLI answered the status read`.
- A built index reads `status index built` with the done mark.
- A missing index reads `status index not built yet`.
- A missing index hangs `bots status --rebuild` under it.

### Bot check and gaps

- The bot check reads `bot none installed`.
- The bot check hangs `/bots:create to write the first one` under it.
- A check with a gap has no done mark. It carries the scheduled mark.

### Setup and preview

- The setup line reads `bots setup sets up this repository and its first bot.`
- The setup line is part of the page at every height. A very low window cuts it off, because this page does not scroll.
- A blank row stands over the preview note.
- The preview note reads `The bots list fills in once a bot is installed.`
- Preview rows name `Bots`, `Page`, `Card` and `Message`.
- Each preview row says what that part will hold.
- Part names take 12 columns. Their words start in one column.

### Colours and signs

- The mark alone carries the colour of its state.
- Check words draw in Text.
- Quiet lines draw in Faint.
- Preview part names draw in Text.
- The title draws in bold Text.
- No fill draws behind the lines.

## Keyboard and mouse

### Keyboard

- No key acts on the check lines.

### Mouse

- No click target stands on the check lines.

## Change this page

- Words: [`change-words.md`](../../../../skilled-bot-status/references/design-system/change-words.md)
- Picture: [`change-a-picture.md`](../../../../skilled-bot-status/references/design-system/change-a-picture.md)
