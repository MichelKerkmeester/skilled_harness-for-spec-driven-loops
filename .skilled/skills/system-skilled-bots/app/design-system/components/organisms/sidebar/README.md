# Sidebar

The rows of the bots list with its title, its keys, its search line and one flat row for each bot.

![Sidebar gallery](./sidebar.png)

| Fact | Value |
|---|---|
| Layer | Organism |
| Kind | Single part |
| Rust module | `sidebar` |
| Code | [`sidebar.rs`](../../../../src/components/sidebar.rs) |
| Follows | Own design |

## When to use it

### Use it for

- The bots list over the page while the reader picks a bot.
- Scanning every bot and its state in one flat list.
- Reading what a waiting bot asks beside its name.

### Use something else

- For one state sign outside a list use [Status mark](../../atoms/status-mark/README.md).
- For one run on a bot page use [Timeline event](../timeline-event/README.md).

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Title row | `Bots` with its count and the waiting count at the right | No |
| Keys row | The keys that search, move, open and close | No |
| Search line | The typed search and its caret | No |
| Bot row | Pick cell, mark, name, grant words, status, news and age | No |
| Elsewhere row | Another repository with its waiting count | Yes |
| Note line | What a read says while no row can stand | Yes |
| Count rows | How many rows stand above and below the window | Yes |

### Title row

- `Bots` stands bold with the count of the bots after it.
- The word `stale` stands while the board read failed or the status read is old.
- While bots wait the right edge shows their count in the attention ink.

### Order

- Every bot stands once on its own flat row, in attention order.
- The bots that wait stand first, the longest wait first.
- Then a failed run not seen yet, then the bots at work, then the rest.
- No heading and no blank row parts one state from another.

### Bot row

- The pick cell shows the focus mark on the picked bot and stays blank otherwise.
- The state mark follows the pick cell, then the name in its column.
- `NO QUESTIONS` follows the name in bold while a live bypass stands.
- The status words follow, with the news behind a separator while it fits.
- News that does not fit is cut with the ellipsis on the row.
- The age stands at the right edge, with `new` before it while a run ended unseen.

### The name column

- One column serves every row of a list, so the names line up.
- The column is the longest name, never over a third of the row or eight cells, whichever is more.
- A name too long for its column is cut in the middle, so both ends stay.
- Too little room means under eight cells, or under the whole name when that is shorter.
- Where the name would get too little room, the time leaves the row first.
- Where that is still too little, the status words are cut with the ellipsis.
- The `NO QUESTIONS` words give way after the status words, and the mark is never cut.
- The name keeps at least its first four characters at every width.

### Search line

- The search line stands under the keys with `>` and the typed words.
- Typing narrows the list to the bots whose name or id holds the words.
- `Esc` clears the search first and closes the list on the next press.

### Empty result

- A search that matches no bot shows `Nothing matches` with the typed words.
- The note stands in place of the rows, and no row in it can be picked.

### Elsewhere rows

- A repository where questions wait stands as one flat row after the bots that wait.
- Its row carries the pick cell, a mark, its name and its waiting count.
- A typed search lists bots only, so no elsewhere row stands in a searched list.

### A scrolled list

- A list taller than its window counts the rows above and below the rows in view.
- The counts stand on the first and the last row of the window.

## States

| State | What shows |
|---|---|
| `four bots` | The title with its count and one flat row per bot |
| `an unseen run` | The word `new` before the age of a bot whose last run ended unseen |
| `a long question` | A waiting question cut with the ellipsis where it does not fit |
| `a bot that never ran` | The idle mark and the words `No run yet` on the last row |
| `elsewhere rows` | Another repository with its waiting count after the bots that wait |
| `filtered list` | A typed search that narrows the list to the bots its words name |
| `a filter with no match` | A search that matches no bot, with the note in place of the rows |
| `a scrolled list` | The counts of the rows above and below the window |
| `a bot with no questions` | Bold `NO QUESTIONS` after the name while a live bypass stands |
| `a working bot that needs a look` | A working row whose run died, with `needs a look` as its news |

<!-- component-pages:state-pictures:start -->
### Each state

**four bots**

![four bots](states/four-bots.png)

**an unseen run**

![an unseen run](states/an-unseen-run.png)

**a long question**

![a long question](states/a-long-question.png)

**a bot that never ran**

![a bot that never ran](states/a-bot-that-never-ran.png)

**elsewhere rows**

![elsewhere rows](states/elsewhere-rows.png)

**filtered list**

![filtered list](states/filtered-list.png)

**a filter with no match**

![a filter with no match](states/a-filter-with-no-match.png)

**a scrolled list**

![a scrolled list](states/a-scrolled-list.png)

**a bot with no questions**

![a bot with no questions](states/a-bot-with-no-questions.png)

**a working bot that needs a look**

![a working bot that needs a look](states/a-working-bot-that-needs-a-look.png)
<!-- component-pages:state-pictures:end -->

## Behaviour

### Other repositories

- A repository where questions wait stands after the bots that wait, with its count.
- Its row has the same pick cell and a needs-you mark.
- The repository name stands in the text ink, bold while picked.
- It reads `1 question` for one and `n questions` for more.

### Keys row

- The keys row reads `type to search`, the arrows, `Enter open`, `/ actions` and `Esc close`.
- While bots wait it adds `Ctrl+N next question`.
- A narrow row drops whole hints, the arrows first, and never the way out.
- While a search is typed the last words read `Esc clear`.

### Looks by terminal

- Truecolour and 256 colours put the selection band behind the picked row.
- At 16 colours no band fills the row.
- At 16 colours the picked name and its focus mark are bold in reverse video.
- Mono draws no colour and no band, and the picked name stays bold and reversed.

### ASCII look

- No band fills the row with `--ascii`.
- The pick mark is `>` with `--ascii`.
- The idle mark is `.` with `--ascii`.
- The separator is `-` and the ellipsis is `...` with `--ascii`.
- The arrows in the keys row are `^` and `v` with `--ascii`.

## Keyboard and mouse

### Keyboard

- `Up` and `Down` move between the rows of the list.
- A printable character joins the typed search.
- `Enter` opens the picked bot and gives it the keys.
- `Enter` on a picked repository row opens that repository's page.
- `Tab` gives the keys to the page while the list stands open.

### Opening and closing

- `Tab` from the page opens the list, and `Alt+S` opens and closes it.
- `Esc` clears the search first while one is typed.
- The next `Esc` closes the list.

### Mouse

- A click on a bot's row puts the pick on it. A click on the picked row opens that bot and closes the list over it.
- A click on another repository's row picks it. A click on the picked row opens its page.

## Properties

<!-- component-pages:properties:start -->
<details>
<summary><b>All 14 properties</b></summary>

| Function | Takes | Gives | Meaning |
|---|---|---|---|
| `group_mark` | `look: &Look, group: Group` | `(&'static str, ratatui::style::Style)` | The glyph of a panel group with the style it draws in. |
| `mark_sign` | `look: &Look, mark: BotMark` | `(&'static str, ratatui::style::Style)` | The glyph of a bot's mark with the style it draws in. |
| `panel_question` | `state: &'a State, row: &StatusRow` | `Option<&'a InboxItem>` | The question and age must refer to the same waiting item. |
| `step_words` | `step: &RunStep` | `String` | The words of a step the runtime reports: the verb its kind asks for before its title, the bare word for an older runtime's thought, and the title without its markdown marks. Each surface adds the lead that says what the step means to it and makes the words printable. |
| `bot_mark` | `look: &Look, row: &StatusRow, group: Group` | `(&'static str, ratatui::style::Style)` | The mark of one bot in its group, with its ink. |
| `list_status_words` | `row: &StatusRow, group: Group` | `String` | The status of a bot in whole words for its main row in the full-width list: the group's title, or a more specific word where the bot's own state says more than the group does. |
| `list_lead` | `width: usize` | `usize` | The blank columns in front of the list's headings and marks at a width: they put both in the column the title and the words of the page stand in. |
| `list_title_line` | `state: &State, look: &Look, width: usize` | `Line<'static>` | The title of the bots list: how many bots there are, whether their rows may be out of date, and how many wait on an answer at the right. |
| `list_keys_line` | `state: &State, look: &Look, width: usize` | `Line<'static>` | The keys of the bots list. A narrow row drops whole hints: the arrows first, which every list shares, then the key that reaches the next question, then the others from the last one. The way out never goes. `Esc` takes a search off before it closes the list, and says so while one is typed. |
| `time_column` | `state: &State, bots: impl Iterator<Item = &'a str>` | `usize` | The time column of a list: room for the longest time of its bots, and never less than a time of a few seconds takes, so the words do not move as the seconds pass. |
| `pick_mark` | `look: &Look, picked: bool` | `(&'static str, ratatui::style::Style)` | The mark in front of a list's row and the style it and the picked row's name draw in: the accent in bold, reversed where no band can draw. A row that is not picked keeps the column. |
| `bot_line` | `state: &State, look: &Look, row: &StatusRow, picked: bool, columns: ListColumns, width: usize` | `Line<'static>` | One bot's row in a list: the pick mark, the state mark, the name, the state in whole words with what it is about, and the time one cell in from the right edge. The name keeps its floor of cells before anything behind it: the time leaves the row first, then the state words are cut with the ellipsis, and the mark never is. `NO QUESTIONS` stays whole longer than the state words. |
| `fault_line` | `look: &Look, mark: Option<BotMark>, name: &str, said: &str, picked: bool, columns: ListColumns, width: usize` | `Line<'static>` | A bot's row that says a fault of its setup in the place of its state. |
| `search_line` | `look: &Look, search: &str, width: usize` | `(Line<'static>, usize)` | The search line of a list and the column its caret stands on. A search longer than the row shows its end, where the typing lands. |

</details>
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
<details>
<summary><b>All 16 tokens</b></summary>

| Name | Value | Meaning |
|---|---|---|
| `glyphs.idle` | `○ / .` | The mark after a bot that never ran, in the bots column. |
| `roles.row_meta` | `faint` | A row's age and the muted second lines under it. |
| `roles.md_bold` | `text, bold` | A reply's bold run. |
| `glyphs.separator` | `· / -` | The dot between two pieces of one line. |
| `roles.flag_stale` | `stale` | The header's warning that the readings are stale. |
| `glyphs.needs_you` | `? / !` | A run waiting for an answer. |
| `roles.mark_needs_you` | `needs_you, bold at 16 colours and in mono` | The mark for a run waiting for an answer. |
| `glyphs.ellipsis` | `… / ...` | The mark that stands for text cut short, which `clip` measures. |
| `glyphs.arrow_up` | `↑ / ^` | An arrow pointing up. |
| `glyphs.arrow_down` | `↓ / v` | An arrow pointing down. |
| `roles.md_bullet` | `accent` | The mark that opens an item of a reply's list. |
| `roles.row_picked` | `bold, reversed at 16 colours and in mono` | The ink the words of the row the cursor is on take over their own weight, where no band marks the row: nothing on a sheet that bands it. |
| `glyphs.reply` | `● / =` | The mark that opens a bot's reply. |
| `roles.row` | `text` | A row of a list. |
| `roles.flag_bypass` | `text, bold` | The words on a bot that asks no questions, on the bots panel and the bot page. |
| `roles.composer` | `text` | The line the operator types on. |

</details>
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
### Pages

- [Bots list](../../../pages/bots-list/README.md): `src/screens/bot_panel.rs`
- [Live view](../../../pages/live-view/README.md): `src/screens/live_run.rs`

### Parts

- [Health page](../health-page/README.md)

### Other files

- Shared screens file: `src/screens/mod.rs`
<!-- component-pages:where-used:end -->

## Notes for engineers

- Never draw a second sign for a bot state.
- The mark and the status words already say the state.
- News that does not fit is cut on the row and never wraps under the bot.
