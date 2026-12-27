# Sidebar

The rows of the bots list with its title, its groups and one row for each bot.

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
- Scanning every bot and its state in one list.
- Reading a waiting question under its bot row.

### Use something else

- For one state sign outside a list use [Status mark](../../atoms/status-mark/README.md).
- For the heading over a group alone use [Group heading](../../molecules/group-heading/README.md).
- For one run on a bot page use [Timeline event](../timeline-event/README.md).

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Title row | `Bots` and its counts at the edges | No |
| Group heading | The name and count of one group | No |
| Bot row | Pick cell, mark, name, grant words, status, news and age | No |
| Rows under a bot | The question or the news that did not fit | Yes |
| Keys row | The keys that move, open and close | No |

### Title row

- The title row has a leading blank. `Bots` stands in Secondary and bold.
- The total bot count follows in Faint after the separator.
- While a filter is on the filter word stands in Secondary after the separator.
- The hidden count follows the filter word in Faint.
- The word `stale` stands in Warning Amber while the board read failed.
- While bots wait the right edge shows the waiting count in Attention Yellow.

### Groups and order

- A blank row separates groups and a heading stands over each group.
- The waiting group lists the bot that waited longest first.
- Every other group lists the newest change first.
- Needs you, Elsewhere, Failed and Working always stand open.
- Scheduled, Done and Idle stand open while a filter is on.
- The quiet groups stand open while the shown bot is in the group.
- Otherwise the last fold or open of the reader holds.
- With neither they stand open where the whole list fits its rows and folded where it does not.

### Folded groups and scrolling

- A folded quiet group shows a fold mark and its count on the heading.
- The waiting heading reads `May need you` while the first read of the questions failed.
- A scrolled list shows a count in Faint of the bots out of view in that direction.
- That count stands on the first row or the last row of the list.
- A filter that matches no bot shows its empty line instead of the groups.

### Bot row start

- From 40 columns a blank lead column stands at the left edge.
- The pick cell shows a focus mark in bold on the shown bot.
- Every other bot leaves the pick cell blank.
- The state mark follows the pick cell.
- The name follows the state mark in Text in regular weight.
- On the shown bot the name is bold.

### Marks and grant words

- A waiting bot mark is `?` in Attention Yellow.
- A working bot mark is `◐` in Work Blue.
- A failed bot mark is `×` in Failed Dot.
- A bot stopped by the operator takes the stopped mark `⊘` in Stopped Faint.
- A done bot mark is `✓` in Done Green for a done bot.
- A scheduled bot mark is `◌` in Scheduled Faint for a scheduled bot.

### Idle mark and status

- An idle bot mark is `○` in Faint.
- `NO QUESTIONS` follows the name in Text and bold while a live grant lets the bot act unasked.
- Status words are in Faint and stay whole.
- A bot row normally shows `Needs you` or `Working` or `Run failed` or `Stopped`.
- Other status words are `Done`, `Scheduled`, `No run yet` and `Idle`.
- While an answered filter is on the status word is `Answered`.

### News and right edge

- News stands in Faint behind the status words while it fits the main row.
- The separator stands between the status and the news where the news does not start with the status word.
- News can name the current step of a working bot.
- News can name why a failed or stopped run ended.
- News can name what a finished run did or the schedule of a scheduled bot.
- In the Working group a working bot with a reason has `needs a look` as its news.

### Age and long names

- The age stands in Faint at the right edge.
- The word `new` stands before the age while the last run ended unseen and the row has an age.
- The word `new` alone stands at the right edge when the row has no age.
- A row with working news or waiting news or needs-a-look news shows no `new`.
- A name too long for its row is cut in the middle so both ends stay.

### Rows under a bot

- The status word stays whole while the name gives way.
- Rows under a bot are indented under the name in Secondary.
- A waiting question wraps whole there.
- News wraps whole there while it does not fit the main row.
- A piece of news stands in one place only.
- With no question text to show, the news reads `Open question, text not read`.

## States

| State | What changes |
|---|---|
| `four bots` | The title with its bot count. A heading over each group and one main row per bot |
| `an unseen run` | The word `new` before the age of a bot whose last run ended unseen |
| `a long question` | A long waiting question wraps whole on the rows under its bot |
| `a bot that never ran` | This bot stands last with the idle mark `○` and the words `No run yet` |
| `elsewhere rows` | While questions wait in another repository, its name stands under Elsewhere with a `<n> questions` row under it |
| `filtered list` | While a filter is on, the title shows the filter word and the hidden count and the keys row ends with `Esc Clear filter` |
| `a filter with no match` | While a filter is on and no bot passes it, the groups give way to the filter empty line `Nothing waits on you.` |
| `a folded group` | While a quiet group is folded, only its heading with the fold mark and count stands and its bot rows are absent |
| `a scrolled list` | While the list holds more bots than fit its rows, the first and last rows count the bots out of view in each direction |
| `a bot with no questions` | While a live bypass grant stands for a bot, bold `NO QUESTIONS` follows its name |
| `a working bot that needs a look` | While a working bot run died and its child still holds the bot, its row reads `Working` with `needs a look` behind it |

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

**a folded group**

![a folded group](states/a-folded-group.png)

**a scrolled list**

![a scrolled list](states/a-scrolled-list.png)

**a bot with no questions**

![a bot with no questions](states/a-bot-with-no-questions.png)

**a working bot that needs a look**

![a working bot that needs a look](states/a-working-bot-that-needs-a-look.png)
<!-- component-pages:state-pictures:end -->

## Behaviour

### Other repositories

- Rows for other repositories stand under Elsewhere with a waiting count.
- Each repository row has the same pick cell and a needs-you mark.
- The repository name stands in Text and a picked repository name is bold.
- The count row under it is in Secondary.
- It reads `<n> question` for one and `<n> questions` for more.

### Keys row

- The keys row is in Faint.
- It reads `↑↓ move · Enter open · Esc close`.
- While a filter is on the last words are `Esc Clear filter`.

### Looks by terminal

- Truecolour and 256 colours put the selection band behind the picked bot row.
- The band also stands behind the rows under that bot there.
- The blanks between those rows stay without the band there.
- At 16 colours no band fills the row.
- At 16 colours the picked bot name and its focus mark are bold in reverse video.
- Mono draws no colour and no band. The picked name and focus mark stay bold and reversed.

### ASCII look

- No band fills the row with `--ascii`.
- The pick mark is `>` with `--ascii`.
- The idle mark is `.` with `--ascii`.
- The separator is `-` and the ellipsis is `...` with `--ascii`.
- The arrows in the keys row are `^` and `v` with `--ascii`.

## Keyboard and mouse

### Keyboard

- `Up` and `Down` move between bots in the list. They wrap at the ends.
- The arrows can land on a repository row where other repositories are listed.
- `Enter` opens the shown bot page and gives it the keys.
- `Enter` on a picked repository row opens that repository page.
- `Tab` gives the keys to the shown bot page while the list is open.

### Opening and closing

- `Tab` from the page opens the list.
- `Alt+S` opens and closes the list.
- `Esc` clears the filter first while a filter is on.
- The next `Esc` closes the list.

### Mouse

- A click on a bot row shows that bot and closes the list over it.
- A click on a wrapped row under a bot does the same.
- A click on a quiet heading folds or opens its group while the list stays open.
- A click on another repository row or its count row opens its page.

## Properties

<!-- component-pages:properties:start -->
<details>
<summary><b>All 15 properties</b></summary>

| Function | Takes | Gives | Meaning |
|---|---|---|---|
| `title` | `state: &State, look: &Look` | `Line<'static>` | The list's title for its pane's top rule: how many bots it lists. |
| `group_mark` | `look: &Look, group: Group` | `(&'static str, ratatui::style::Style)` | The glyph of a panel group with the style it draws in. |
| `mark_sign` | `look: &Look, mark: BotMark` | `(&'static str, ratatui::style::Style)` | The glyph of a bot's mark with the style it draws in. |
| `panel_question` | `state: &'a State, row: &StatusRow` | `Option<&'a InboxItem>` | The question and age must refer to the same waiting item. |
| `panel_age` | `state: &State, row: &StatusRow, group: Group` | `Option<String>` | - |
| `step_words` | `step: &RunStep` | `String` | The words of a step the runtime reports: the verb its kind asks for before its title, the bare word for an older runtime's thought, and the title without its markdown marks. Each surface adds the lead that says what the step means to it and makes the words printable. |
| `bot_mark` | `look: &Look, row: &StatusRow, group: Group` | `(&'static str, ratatui::style::Style)` | The mark of one bot in its group, with its ink. |
| `panel_news_text` | `state: &State, look: &Look, row: &StatusRow` | `Option<String>` | The welcome screen keeps the full status description. |
| `list_status_words` | `row: &StatusRow, group: Group` | `String` | The status of a bot in whole words for its main row in the full-width list: the group's title, or a more specific word where the bot's own state says more than the group does. |
| `list_lead` | `width: usize` | `usize` | The blank columns in front of the list's headings and marks at a width: they put both in the column the title and the words of the page stand in. |
| `list_bot_line` | `state: &State, look: &Look, row: &StatusRow, group: Group, picked: bool, width: usize` | `Line<'static>` | A bot's main row in the full-width list: the pick mark, the state mark, the name, the status in whole words with the news behind it while that news fits, and the age at the right edge, with the word `new` before the age while the bot's last run ended unseen. News that does not fit stays off the row whole, to wrap on the rows under the bot instead of cutting here. |
| `wrap_under_rows` | `state: &State, row: &StatusRow, group: Group, width: usize, separator: &str` | `Vec<String>` | The wrapped rows under a bot's main row at `width` columns, without styling: the question of a waiting bot, or the news behind its status word where that news does not fit the main row. Both wrap rather than cut, so a long text stands whole at any width the list draws. The separator is a string, not a look, because a click counts these rows with no look at hand: every look's separator glyph is one cell, so the rows count the same whatever glyph the drawing later uses. |
| `list_under_lines` | `state: &State, look: &Look, row: &StatusRow, group: Group, width: usize` | `Vec<Line<'static>>` | The wrapped rows under a bot's main row in the full-width list, indented to stand under the bot's name. Every row belongs to the bot, so a click on any of them means the same bot. |
| `list_keys_line` | `state: &State, look: &Look, width: usize` | `Line<'static>` | The key legend row of the full-width list: the keys that move, open and close. `Esc` takes a filter off before it closes the list, and says so while one is on. |
| `list_title_line` | `state: &State, look: &Look, width: usize` | `Line<'static>` | The title row of the full-width list: how many bots there are, the filter and how many bots it hides while one is on, whether the groups may be out of date, and how many bots wait on an answer at the right edge. |

</details>
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
<details>
<summary><b>All 16 tokens</b></summary>

| Name | Value | Meaning |
|---|---|---|
| `roles.pane_title` | `dim` | The title of a pane. |
| `roles.row_band` | `bold` | The selected row on its band: the selected weight, drawn through the selection surface, which carries the band's fill, so the parts that use the selected weight as plain bold stay unbanded. |
| `roles.row_meta` | `faint` | A row's age and the muted second lines under it. |
| `glyphs.idle` | `○ / .` | The mark after a bot that never ran, in the bots column. |
| `glyphs.separator` | `· / -` | The dot between two pieces of one line. |
| `glyphs.ellipsis` | `… / ...` | The mark that stands for text cut short, which `clip` measures. |
| `glyphs.focus_mark` | `❯ / >` | The mark in front of the focused row. |
| `roles.row` | `text` | A row of a list. |
| `roles.row_picked` | `bold, reversed at 16 colours and in mono` | The ink the words of the row the cursor is on take over their own weight, where no band marks the row: nothing on a sheet that bands it. |
| `roles.flag_bypass` | `text, bold` | The words on a bot that asks no questions, on the bots panel and the bot page. |
| `roles.tile` | `dim` | The initial tile a bot is named by, one letter on its band. |
| `glyphs.arrow_up` | `↑ / ^` | An arrow pointing up. |
| `glyphs.arrow_down` | `↓ / v` | An arrow pointing down. |
| `roles.footer_key` | - | A key on the status bar, ahead of its quiet label. |
| `roles.flag_stale` | `stale` | The header's warning that the readings are stale. |
| `roles.mark_needs_you` | `needs_you, bold at 16 colours and in mono` | The mark for a run waiting for an answer. |

</details>
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
### Pages

- [Bots list](../../../pages/bots-list/README.md): `src/screens/bot_panel.rs`
- [Live view](../../../pages/live-view/README.md): `src/screens/live_run.rs`

### Parts

- [Group heading](../../molecules/group-heading/README.md)
- [Health page](../health-page/README.md)
- [Welcome](../welcome/README.md)
<!-- component-pages:where-used:end -->

## Notes for engineers

- Never draw a second sign for a bot state.
- The mark and the status words already say the state.
- A group mark and a bot mark read through the status mark signs.
- News that does not fit wraps under the bot and is never cut on the main row.
