# Health

The sheet that names what each bot needs from you.

![Health](./screenshots/health.png)

| Fact | Value |
|---|---|
| Opens from | `Alt+E` or the `health` entry in the command menu |
| Main code | [`health.rs`](../../../src/state/health.rs) |
| Drawing | [`health_page.rs`](../../../src/components/health_page.rs) |
| Keys | [`keys/health.rs`](../../../src/keys/health.rs) |

## What you can do

- Read one block for each bot that needs a look.
- Read why the list puts that bot where it stands.
- Read the next run time where the board names a future run.
- Read a fix command on a row of its own.
- Read one line for each listener that needs a look.
- Show the ids behind a held bot or a lost job.
- Scroll the blocks when they pass the sheet.

## Layout

| Area | Holds | Built from |
|---|---|---|
| Header | The brand, the counts and the warnings over the sheet | [Header](../../components/organisms/header/README.md) |
| Title | `Health` at the left with the count of listed bots at the right | [Health page](../../components/organisms/health-page/README.md) |
| Bot block | A mark, the bot name and detail lines under the name | [Status mark](../../components/atoms/status-mark/README.md) |
| Listener lines | One line per listener that needs a look | [Health page](../../components/organisms/health-page/README.md) |
| Note line | A calm line, a waiting line or a line about an older read | [Health page](../../components/organisms/health-page/README.md) |
| Footer | The `HEALTH` chip with the keys of the sheet | [Footer keys](../../components/organisms/footer-keys/README.md) |

## Terminal width

| Width | What changes |
|---|---|
| Every width | The same sheet draws over the page. Long lines wrap at the sheet width. |
| Title count does not fit | The count drops and the title stands alone. |
| A bot name is too long | The name wraps under itself. The mark stands on the first line only. |
| Rows go past the sheet | The last row counts the lines below in the longest form that fits. |

## States

| State | What shows | Picture |
|---|---|---|
| `blocks` | Bot blocks stand under the title. A listener line follows where one needs a look. | [View](./screenshots/health.png) |
| `calm` | The title stands alone. The page reads `Every bot is fine.` | [View](./screenshots/health-calm.png) |
| Waiting | One note line says no status read has landed yet. | [View](./screenshots/health-waiting.png) |
| Stale | A note line names the failed newest read. Older rows stand under it. | [View](./screenshots/health-stale.png) |
| Read failed | One note line names the failed read. No bot block stands. | [View](./screenshots/health-read-failed.png) |
| Ids shown | A held bot names the id that holds it, and a lost job line names its label. | [View](./screenshots/health-ids-shown.png) |

## Rules

### Which bots get a block

- A bot in the `Needs you` group always gets a block.
- A bot in the `Failed` group always gets a block.
- Any other bot gets a block only when a fault line stands for it.
- A paused bot gets no block for that word alone.
- A disabled bot gets no block for that word alone.

### Cause and next run lines

- A wait line gives the age of the oldest question it knows. With no known question, it gives no age.
- A failed line gives the age of the last run where the run time reads.
- A failed line gives the reason where a reason stands.
- A stopped bot reads `Stopped` with no reason.
- A bot in `Needs you` shows no next run time.

### Indent and fix lines

- Detail lines stand two cells in under the bot name.
- A fix line stands four cells in.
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
- A reinstall need names each reason.

### Listeners

- Only `degraded`, `credential-rejected`, `halted` and `down` get a line.
- `up` and any other state get no line.
- A listener line reads `listener <state>: <channel> (<identity>)`.
- Listener lines draw in Error Red.
- Listener lines stand after the bot blocks.

### Reads and scroll

- Opening the page starts no read. It reads the status the screen already holds.
- A failed later read keeps the older rows under a stale note.
- The title stays in place. The rows scroll under it.
- One blank row stands over each bot block.
- One blank row stands over the listener lines or the calm line.

### Colours and signs

- Bot names draw in Text.
- Detail lines draw in Secondary.
- Note lines draw in Secondary.
- The mark takes the ink of its group state.
- A stopped bot takes the stopped ink for its mark.
- The count at the right of the title draws in Faint.

## Keyboard and mouse

### Scroll and ids

- `Up` and `Down` scroll one row.
- `PgUp` and `PgDn` scroll one page.
- `i` shows the ids or hides them again.
- `i` puts the first row back at the top.

### Keys that leave the sheet

- `Esc` goes back.
- `Alt+E` closes the sheet.
- `Ctrl+C` closes the sheet.
- `Ctrl+P` closes the sheet. It opens the command menu.
- `Ctrl+N` or `Alt+N` opens the next waiting question where one waits.

### Mouse

- With the mouse on, the wheel scrolls one row.

## Change this page

- Words: [`change-words.md`](../../../../skilled-bot-status/references/design-system/change-words.md)
- Picture: [`change-a-picture.md`](../../../../skilled-bot-status/references/design-system/change-a-picture.md)
