# Health

The list that names what each bot needs from you, in the place of the input, with the transcript above it.

![Health](./screenshots/health.png)

| Fact | Value |
|---|---|
| Opens from | `Alt+E` or the `health` entry in the command menu |
| Main code | [`health.rs`](../../../src/state/health.rs) |
| Drawing | [`health_page.rs`](../../../src/components/health_page.rs) |
| Keys | [`keys/health.rs`](../../../src/keys/health.rs) |

## What you can do

- Read one row for each bot that needs a look.
- Read why the list puts that bot where it stands.
- Read the next run time where the board names a future run.
- Read a fix command on a row of its own.
- Read one line for each listener that needs a look.
- Show the ids behind a held bot or a lost job.
- Move the pick and open a bot's page with `Enter`.

## Layout

| Area | Holds | Built from |
|---|---|---|
| List | The rows between two rules in the place of the input | [Health page](../../components/organisms/health-page/README.md) |
| Title row | `Health` at the left with the count of problems at the right | [Health page](../../components/organisms/health-page/README.md) |
| Hint row | `↑↓ move · Enter open · i show ids · Esc close` | [Health page](../../components/organisms/health-page/README.md) |
| Bot row | Pick mark, state mark, name, status words and age, with detail and fix lines under it | [Status mark](../../components/atoms/status-mark/README.md) |
| Listener row | One line per listener that needs a look | [Health page](../../components/organisms/health-page/README.md) |
| Note row | A calm line, a waiting line or a line about an older read | [Health page](../../components/organisms/health-page/README.md) |

## Terminal width

| Width | What changes |
|---|---|
| Every width | The same list draws in the place of the input. Long rows wrap. |
| Title count does not fit | The count drops and the title stands alone. |
| A bot name is too long | The name wraps under itself. The mark stands on the first line only. |
| Rows go past the list | The first and last rows count the rows above and below, as `↑ <n> more`. |
| A short screen | The hint row drops first, then the title. |

## States

| State | What shows | Picture |
|---|---|---|
| `blocks` | Bot rows stand under the title row. A repair block and a listener row follow where they are needed. | [View](./screenshots/health.png) |
| `calm` | The title stands alone with no count. The page reads `Every bot is fine.` | [View](./screenshots/health-calm.png) |
| Waiting | One note row says no status read has landed yet. | [View](./screenshots/health-waiting.png) |
| Stale | A note row names the failed newest read. Older rows stand under it. | [View](./screenshots/health-stale.png) |
| Read failed | One note row names the failed read. No bot row stands. | [View](./screenshots/health-read-failed.png) |
| Ids shown | A held bot names the id that holds it, and a lost job row names its label. | [View](./screenshots/health-ids-shown.png) |

## Rules

### Which bots get a row

- A bot in the `Needs you` group always gets a row.
- A bot in the `Failed` group always gets a row.
- Any other bot gets a row only when a fault line stands for it.
- A paused bot gets no row for that word alone.
- A disabled bot gets no row for that word alone.

### Cause and next run lines

- A wait line gives the age of the oldest question it knows. With no known question, it gives no age.
- A failed line gives the age of the last run where the run time reads.
- A failed line gives the reason where a reason stands.
- A stopped bot reads `Stopped` with no reason.
- A bot in `Needs you` shows no next run time.

### Indent and fix lines

- Detail and fix lines stand under the bot's row, indented under its name.
- The words over a fix line read `to fix it, run:`.
- A fix line copies whole.
- The screen never runs a fix command.

### Held bots

- With ids off, a held bot reads `Held by an open question`.
- A bot in `Needs you` shows no held line with ids off.
- With ids on, the held line names the id that holds the bot.

### Lost jobs and paths

- A lost schedule job adds a `Schedule is not loaded` line.
- With ids on, each lost job gets a line with its label.
- A path line names a path that is missing or unreadable.
- A moved bot names its old path and its new path.
- A reinstall need names each reason, as `Its schedule needs a reinstall: schedule file changed since install`. Without a reason it reads `Its schedule needs a reinstall`.

### Listeners

- Only a listener that is degraded, credential-rejected, halted or down gets a line.
- `up` and any other state get no line.
- A listener row names its state and channel, as `listener down: telegram`.
- Listener rows draw in Error Red.
- Listener rows stand after the bot rows.

### Reads and scroll

- Opening the list starts no read. It reads the status the screen already holds.
- A failed later read keeps the older rows under a stale note.
- The title and the hint keep their place while the rows move under them.
- One blank row stands over each bot's rows.
- One blank row stands over the listener rows or the calm line.

### Colours and signs

- Bot names draw in Text.
- Detail lines draw in Faint.
- Note rows draw in Faint.
- The words `to fix it, run:` draw in Faint and the fix command in Accent.
- The mark takes the ink of its state.
- A stopped bot takes the stopped ink for its mark.
- The count at the right of the title row draws in Faint.

## Keyboard and mouse

### Keys

- `Up` and `Down`: move the pick between rows.
- `Enter`: open the picked bot's page. A listener row has no page.
- `i`: show the ids or hide them again.
- `Esc`: close the list.
- `Alt+E`: open or close the list.
- `Ctrl+N` or `Alt+N`: open the next waiting question where one waits.

### Mouse

- A click on a row puts the pick on it and opens nothing. A click on the picked row opens it.
- With the mouse on, the wheel scrolls one row.

## Change this page

- Words: [`change-words.md`](../../../../skilled-bot-status/references/design-system/change-words.md)
- Picture: [`change-a-picture.md`](../../../../skilled-bot-status/references/design-system/change-a-picture.md)
