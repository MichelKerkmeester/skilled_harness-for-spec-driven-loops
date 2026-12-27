# Health page

The sheet that names the bots and listeners that need a look.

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
- Every listener that needs a look beside the bot blocks.

### Use something else

- To pick a bot use [Sidebar](../sidebar/README.md).
- To run a named command use [Palette panel](../palette-panel/README.md).

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Title row | `Health` at the left with its count at the right where it fits | No |
| Bot blocks | One block for each bot that needs a look | Yes |
| Detail lines | Lines under a bot name in Secondary | Yes |
| Fix line | A repair command on its own row | Yes |
| Listener lines | One line for each listener that needs a look | Yes |
| Note row | A calm line or a line about the status read | Yes |
| Rows below count | A count of rows below the shown rows | Yes |

- The title keeps its place while the rows under it scroll.
- No count shows where no bot needs a look.
- A blank row opens each bot block.
- A bot heading has a mark and one blank before the bot name.
- A long name wraps under itself with no mark on following rows.
- Detail lines sit two cells in under the name.
- Long detail words wrap under their own indent. No detail value is cut.

## States

| State | What changes |
|---|---|
| `blocks` | Title count `<n> bots to look at` in Faint at right. Bot blocks follow with indented lines. A listener line in Error Red follows the blocks |
| `calm` | Title alone at left. Blank row then `Every bot is fine.` in Secondary |
| `run detail` | When a run is opened its title stands over a rule with its diagnosis, fields and steps under it |
| `settings` | When the settings sheet opens its title stands over one row for each setting |
| `read failed` | When the first status read fails one note line stands under the title with no bot blocks |
| `ids shown` | When ids are shown held bots and lost jobs name their holder and job ids |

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

### Bots

- The page lists bots under Needs you and Failed.
- Any other bot stands on the page only for a setup fault.
- Bot blocks stand in the bots list attention order.
- A cause line stands before the fault lines under the bot name.
- A next run line can stand after the cause line.
- Detail lines can name how long a wait has stood.
- Detail lines can name a last failure and its reason.

### Held bots and lost jobs

- Holder ids and lost job labels stay out until `i` asks for them.
- Pressing `i` puts the first row back at the top.
- A lost job adds a `Schedule is not loaded` detail line.

### Notes and listeners

- A note can read `No status read has landed yet.`
- A note can say the newest status read failed over an older read.
- A note can read `The status read failed: <error>` after a failed first read.
- A listener line reads `listener <state>: <channel> (<identity>)` in Error Red.
- The listener states are `degraded`, `credential-rejected`, `halted` and `down`.
- A blank row stands before the listener lines.

### Fix lines

- Fix words `to fix it, run:` are a detail line two cells in.
- The fix command has its own row four cells in.
- The screen never runs that command.
- A reader can copy the whole command from its own row.

### Same sheet under other titles

- The same sheet draws `Settings` where the caller asks for settings.
- It draws `RUN DETAIL` for the detail of one run.
- This page describes the sheet under the `Health` title.
- `i` does nothing while a run detail stands.

### Colours of titles and names

- The `Health` title draws in Secondary.
- The count draws in Faint.
- Bot names draw in Text.
- Bot marks take the ink of their group state.
- An idle bot mark draws in Faint.
- A stopped bot mark draws in Stopped Faint.

### Colours of other lines

- Detail lines draw in Secondary.
- Fix lines draw in Secondary.
- Note lines draw in Secondary.
- Listener lines draw in Error Red.
- The rows below count draws in Text.

### At 16 colours

- Words take the nearest palette colours.
- Detail lines take dim weight at 16 colours.
- Fix lines take dim weight at 16 colours.
- Note lines take dim weight at 16 colours.
- A needs-you mark is bold at 16 colours.

### Mono

- Mono draws no colour.
- Detail lines keep dim weight in mono.
- Fix lines keep dim weight in mono.
- Note lines keep dim weight in mono.
- A needs-you mark stays bold in mono.
- Bot marks keep a distinct sign for each state in mono.

### ASCII look

- `--ascii` draws `v` for the down sign in the count.
- Cut text takes `...` with `--ascii`.
- Marks take `!` for needs you, `x` for failed and `*` for working.
- Marks take `o` for scheduled, `+` for done and `.` for idle.
- The stopped mark takes `-` with `--ascii`.

## Keyboard and mouse

### Scroll and ids

- `Up` and `Down` scroll the rows by one row.
- `PgUp` and `PgDn` scroll the rows by one page.
- `i` toggles holder ids and lost job labels.

### Closing the sheet

- `Alt+E` closes the sheet while it is open.
- `Esc` closes the sheet.
- `Ctrl+C` closes the sheet.
- `Ctrl+P` closes this sheet and opens the command menu.
- `Ctrl+N` and `Alt+N` open the next waiting question where one waits.

### Mouse

- With the mouse on, the wheel scrolls the rows by one row.
- A click inside the sheet runs no key.

## Properties

<!-- component-pages:properties:start -->
| Function | Takes | Gives | Meaning |
|---|---|---|---|
| `row_line` | `row: &HealthRow, look: &Look, width: usize, under: Style` | `Line<'static>` | One page row as a line in its role: a bot's name and state word in the panel's one bold, a listener that is down in the failure role, a calm or waiting line in the hint role, and every detail and fix command in the row role. The run detail sheet's rows draw in the roles its sections name: headings in the secondary bold, the diagnosis on the error band, fields with a muted label and their value's ink, and steps with the glyph in its state ink. |
| `more_below` | `left: usize, width: usize, look: &Look` | `Line<'static>` | The last row of a sheet that goes on: how many of its lines are below, in the longest form that fits. The keys that reach them stand in the footer. |
| `wrapped_rows` | `main: Rect, state: &State` | `Vec<(u16, u16, Join)>` | The drawn rows of the sheet that carry on the row above, by screen row, with the column their words start on and how they join, so a copy reads a wrapped value whole. |
| `draw_health` | `frame: &mut Frame, body: Rect, state: &State, look: &Look` | - | Draws the sheet in the place of the page: its title on the first row and its rows under it, the rows left over blank on the raised surface. The run detail draws a rule under its title. |
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
<details>
<summary><b>All 23 tokens</b></summary>

| Name | Value | Meaning |
|---|---|---|
| `roles.row` | `text` | A row of a list. |
| `glyphs.ellipsis` | `… / ...` | The mark that stands for text cut short, which `clip` measures. |
| `glyphs.separator` | `· / -` | The dot between two pieces of one line. |
| `roles.row_selected` | `bold, reversed at 16 colours and in mono` | The row the cursor is on, which patches the row it lies over. |
| `roles.flag_failed` | `error` | The header's flag for a failed run. |
| `roles.hint` | `dim, dim at 16 colours and in mono` | A hint under a list or a prompt. |
| `roles.day_heading` | `dim, bold` | The name of a day on the page, in bold secondary ink. |
| `glyphs.rule` | `─ / -` | A horizontal rule. |
| `roles.pane_rule` | `rule, dim at 16 colours and in mono` | The thin rounded rule around a pane that does not hold the keys. |
| `roles.mark_done` | `done` | The mark for a run that finished. |
| `roles.code_string` | `literal` | A quoted literal in a highlighted block. |
| `roles.flag_stale` | `stale` | The header's warning that the readings are stale. |
| `roles.row_meta` | `faint` | A row's age and the muted second lines under it. |
| `glyphs.done` | `✓ / +` | A run that finished. |
| `glyphs.failed` | `× / x` | A run that failed. |
| `roles.pane_title` | `dim` | The title of a pane. |
| `roles.pane_title_focus` | `text, bold` | The title of the pane that holds the keys, drawn on its rule. |
| `roles.mark_needs_you` | `needs_you, bold at 16 colours and in mono` | The mark for a run waiting for an answer. |
| `roles.footer_key_primary` | `text, bold` | The footer's primary key, the first key the mode draws, in bold primary ink. |
| `roles.footer_key_secondary` | `dim` | Secondary ink keeps labels quieter than their keys. |
| `glyphs.arrow_down` | `↓ / v` | An arrow pointing down. |
| `roles.note` | `text` | A note beside the shell. |
| `roles.panel_rule` | `accent, bold` | The rule a docked panel draws across its top, which sets it apart from the pane above. |

</details>
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
### Pages

- [Health](../../../pages/health/README.md)
- [Run detail](../../../pages/run-detail/README.md)
- [Settings](../../../pages/settings/README.md)

### Parts

- [Help panel](../help-panel/README.md)

### Other files

- Shared screens file: `src/screens/mod.rs`
- Shared update file: `src/update/mod.rs`
<!-- component-pages:where-used:end -->
