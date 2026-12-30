# Health page

The list that names the bots and listeners that need a look, in the place of the input.

![Health page gallery](./health-page.png)

| Fact | Value |
|---|---|
| Layer | Organism |
| Kind | Single part |
| Rust module | `health_page` |
| Code | [`health_page.rs`](../../../../src/components/health_page.rs) |
| Follows | Own design |

## When to use it

### Use it for

- Every bot that needs a look in one read.
- Every listener that needs a look beside the bot rows.
- The settings list and one run's page, which this module draws too.

### Use something else

- To pick a bot use [Sidebar](../sidebar/README.md).
- To run a named command use [Palette panel](../palette-panel/README.md).

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Title row | `Health` at the left with the count of problems at the right | No |
| Hint row | The list's keys, as `↑↓ move · Enter open · i show ids · Esc close` | Yes |
| Bot rows | One row for each bot that needs a look, with detail and fix lines under it | Yes |
| Listener rows | One line for each listener that needs a look | Yes |
| Note row | A calm line, a waiting line or a line about an older read | Yes |
| Count rows | A count of the rows outside the window, as `↑ <n> more` | Yes |

- The title and the hint keep their place while the rows under them move.
- A short screen drops the hint row first and the title after it.
- No count shows where no problem stands.
- A blank row opens each bot's rows.
- A bot row opens on its pick mark, its state mark and its name.
- The picked row wears a `›` mark and the selection band.
- Detail and fix lines stand indented past the bot's name column.

## States

| State | What changes |
|---|---|
| `blocks` | Bot rows stand under the title and hint. Detail lines, a repair block and listener rows follow where they are needed |
| `calm` | The title stands alone with no count. One note row reads `Every bot is fine.` |
| `run detail` | One run's page covers the screen, with its hint line, its input between two rules and the footer rows |
| `settings` | The settings list stands in the place of the input, with its search row and one row per setting |
| `read failed` | One note row names the failed read. No bot row stands |
| `ids shown` | Held bots and lost jobs name their holder and job ids |

<!-- component-pages:state-pictures:start -->
### Each state

**blocks**

![blocks](states/blocks.png)

**calm**

![calm](states/calm.png)

**run detail**

![run detail](states/run-detail.png)

**settings**

![settings](states/settings.png)

**read failed**

![read failed](states/read-failed.png)

**ids shown**

![ids shown](states/ids-shown.png)
<!-- component-pages:state-pictures:end -->

## Behaviour

### Which bots get a row

- A bot in the `Needs you` group always gets a row.
- A bot in the `Failed` group always gets a row.
- Any other bot gets a row only when a fault line stands for it.
- A paused bot gets no row for that word alone.
- A disabled bot gets no row for that word alone.

### Lines under a bot

- A wait line gives the age of the oldest question it knows. With no known question, it gives no age.
- A failed line gives the age of the last run where the run time reads, and the reason where one stands.
- A stopped bot reads `Stopped` with no reason.
- Detail and fix lines stand under the bot's row, indented past its name column.
- The words over a fix command read `to fix it, run:`.
- A fix command copies whole from its own row. The screen never runs it.

### Held bots and lost jobs

- With ids off, a held bot reads `Held by an open question`.
- With ids on, the held line names the id that holds the bot.
- A lost schedule job adds a `Schedule is not loaded` line.
- With ids on, each lost job gets a line with its label.
- `i` shows the ids or hides them again.

### Listeners

- Only a listener that is degraded, credential-rejected, halted or down gets a line.
- `up` and any other state get no line.
- A listener row reads `listener <state>: <channel>`, as `listener down: telegram`.
- With ids on, the row adds the identity in brackets.
- Listener rows draw in Error Red with a `×` mark.
- Listener rows stand after the bot rows, under one blank row.

### Notes and reads

- A calm list reads `Every bot is fine.` under one blank row.
- Before the first read lands, a note reads `No status read has landed yet.`
- A failed newest read keeps the older rows under a stale note.
- Opening the list starts no read. It shows the status the screen already holds.

### The settings list and a run's page

- The same module draws the settings list in the place of the input.
- The settings list holds a search row and one row for each setting.
- A run's page covers the whole screen. It holds its rows, a dim hint line, the input between two accent rules and the two footer rows.
- On a run's page the arrow keys scroll the rows instead of moving a pick.

### Colours of titles and rows

- The title draws bold in Text.
- The count and the hint row draw in Faint.
- Bot names draw in Text.
- The picked row stands on the selection band. Its `›` mark and its name draw bold in Accent.
- Bot marks take the ink of their state.

### Colours of other lines

- Detail lines and note rows draw in Faint.
- The words `to fix it, run:` draw in Faint. The fix command draws in Accent.

### At 16 colours

- Words take the nearest palette colours.
- Faint lines take the terminal's dark gray.
- A needs-you mark is bold.

### Mono

- Mono draws no colour.
- Bot marks keep a distinct sign for each state.

### ASCII look

- `--ascii` draws `v` for the down sign in the count rows.
- Cut text takes `...` with `--ascii`.
- Marks take `!` for needs you, `x` for failed and `*` for working.
- Marks take `o` for scheduled, `+` for done and `.` for idle.
- The stopped mark takes `-` with `--ascii`.
- The pick mark takes `>` with `--ascii`.

## Keyboard and mouse

### Keys

- `Up` and `Down` move the pick one row.
- `Enter` opens the picked bot's page. A listener row has no page.
- `i` shows the ids or hides them again.
- `Esc` closes the list. On the settings list it clears a typed search first.
- `Alt+E` closes the list.
- `Ctrl+C` closes the list.
- `Ctrl+P` closes the list and opens the command menu.
- `Ctrl+N` or `Alt+N` opens the next waiting question where one waits.

### On a run's page

- `Up` and `Down` scroll the rows.
- `PgUp` and `PgDn` move by one page.
- `Ctrl+T` opens the steps of the run.

### Mouse

- A click on a row puts the pick on it and opens nothing. A click on the picked row does what `Enter` does.
- With the mouse on, the wheel scrolls one row.

## Properties

<!-- component-pages:properties:start -->
| Function | Takes | Gives | Meaning |
|---|---|---|---|
| `row_line` | `row: &HealthRow, look: &Look, width: usize` | `Line<'static>` | One row of a run's page as the conversation draws it: the mark that leads the row in its column, then each part of its words in its own ink. |
| `draw_list` | `frame: &mut Frame, place: ListPlace, lines: Vec<Line<'static>>, look: &Look` | - | A list between its two rules, in the place of the input: the rules of the message box, the picked row's band under them, then the lines. |
| `more_rows` | `left: usize, up: bool, look: &Look` | `Line<'static>` | The row that counts what stands above or below a list's window. |
| `health_columns` | `state: &State, list: &HealthList` | `ListColumns` | The columns the bot rows of one health list share. |
| `health_row_line` | `state: &State, look: &Look, list: &HealthList, columns: ListColumns, index: usize, width: usize` | `Line<'static>` | One row of the health list. A bot's row and a listener's row wear the pick mark and the band while picked. What stands under a bot starts on the column its words do. |
| `health_place` | `state: &State, screen: Rect` | `ListPlace` | The rows the open health or settings list takes on a screen. |
| `more_below` | `left: usize, width: usize, look: &Look` | `Line<'static>` | The last row of a sheet that goes on: how many of its lines are below, in the longest form that fits. The keys that reach them stand in the footer. |
| `wrapped_rows` | `main: Rect, state: &State` | `Vec<(u16, u16, Join)>` | The drawn rows of the sheet that carry on the row above, by screen row, with the column their words start on and how they join, so a copy reads a wrapped value whole. |
| `draw_health` | `frame: &mut Frame, body: Rect, state: &State, look: &Look` | - | Draws the open list at the foot of `body`, or the run's page over the whole of it. |
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
<details>
<summary><b>All 23 tokens</b></summary>

| Name | Value | Meaning |
|---|---|---|
| `glyphs.ellipsis` | `… / ...` | The mark that stands for text cut short, which `clip` measures. |
| `roles.row` | `text` | A row of a list. |
| `roles.md_bold` | `text, bold` | A reply's bold run. |
| `roles.row_meta` | `faint` | A row's age and the muted second lines under it. |
| `roles.md_bullet` | `accent` | The mark that opens an item of a reply's list. |
| `roles.turn_failed` | `error` | The reason a chat send failed, on its row above the input. |
| `glyphs.reply` | `● / =` | The mark that opens a bot's reply. |
| `roles.pane_rule` | `rule, dim at 16 colours and in mono` | The thin rounded rule around a pane that does not hold the keys. |
| `glyphs.accent_bullet` | `◉ / o` | The mark that opens an item of a reply's list, drawn in the accent. |
| `glyphs.rule` | `─ / -` | A horizontal rule. |
| `roles.composer_frame` | `accent` | The rounded frame around the chat input. |
| `glyphs.arrow_up` | `↑ / ^` | An arrow pointing up. |
| `glyphs.arrow_down` | `↓ / v` | An arrow pointing down. |
| `glyphs.separator` | `· / -` | The dot between two pieces of one line. |
| `roles.flag_failed` | `error` | The header's flag for a failed run. |
| `glyphs.failed` | `× / x` | A run that failed. |
| `glyphs.arrow_to` | - | An arrow pointing at a result. |
| `roles.mark_failed` | `failed_dot` | The mark for a run that failed. |
| `roles.status_failed` | `text` | The status line when the last reading failed. |
| `roles.note` | `text` | A note beside the shell. |
| `glyphs.composer_prompt` | `❯ / >` | The prompt in front of the composer. |
| `roles.hint` | `dim, dim at 16 colours and in mono` | A hint under a list or a prompt. |
| `roles.composer` | `text` | The line the operator types on. |

</details>
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
### Pages

- [Bots list](../../../pages/bots-list/README.md): `src/screens/bot_panel.rs`
- [Health](../../../pages/health/README.md)
- [Run detail](../../../pages/run-detail/README.md)
- [Settings](../../../pages/settings/README.md)

### Parts

- [Help panel](../help-panel/README.md)

### Other files

- Shared screens file: `src/screens/mod.rs`
- Shared update file: `src/update/mod.rs`
<!-- component-pages:where-used:end -->
