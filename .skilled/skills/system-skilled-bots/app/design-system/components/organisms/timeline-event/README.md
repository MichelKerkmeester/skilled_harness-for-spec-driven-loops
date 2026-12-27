# Timeline event

The rows that put one run, one question and one day in time order on a bot page.

![Timeline event gallery](./timeline-event.png)

| Fact | Value |
|---|---|
| Layer | Organism |
| Kind | Single part |
| Rust module | `timeline_event` |
| Code | [`timeline_event.rs`](../../../../src/components/timeline_event.rs) |
| Follows | Own design |

## When to use it

### Use it for

- The head row of a run on a bot page.
- The detail row under a head with no steps under it.
- The day line where the day changes on the page.
- A question at rest and an answered question in the talk.
- The expired fold line and the stop question row.

### Use something else

- For one step whole in the steps view use [Step row](../../molecules/step-row/README.md).
- For one state sign beside a name use [Status mark](../../atoms/status-mark/README.md).
- For an open question that needs an answer use [Question card](../question-card/README.md).

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Day line | The day name alone at the left | No |
| Run head | Clock, mark and state words | No |
| Stop question | Clock, the stop question and its keys | Yes |
| Detail row | Words under a head with no steps | Yes |
| Talk row | A question at rest or an answered one | Yes |
| Fold line | The count of expired and withdrawn questions | Yes |

### Day line

- The day line has only the day name at the left.
- It shows `Today` for the day in the reader's zone.
- It shows a date such as `24 Nov` for another day.
- It adds the year for a day in another year.
- The name is bold in Secondary.
- A marked day line has the count of lines above at the right edge in Faint.

### Marked day line

- The separator dot on a marked day line is in Faint.
- `PgUp` follows that dot in bold Text.
- A narrow marked day line has the day name alone.
- The name and the marker keep at least two cells between them.

### Run head

- A run head opens with the clock time in Faint and two blanks.
- The mark shows the run state in its state colour.
- A run that asked and no longer waits keeps its `?` mark in Secondary.
- The words draw in Text on a run that did not fail.
- A working run shows the time so far.
- A done run joins its length with `in` where a length is known.

### Run facts

- A failed or stopped run joins its length with `after` where a length is known.
- A step count is in Faint after a separator dot on a wide page where the count is known.
- A reason follows a separator dot where a reason is shown.
- On a failed run the words and the reason are in Error Red.
- On other runs the words and the reason are in Text.
- `Ctrl+T` stands in Text at the right edge where the key leads to steps.

### Steps key and detail

- The long form adds `Steps` in Faint after `Ctrl+T`.
- A small page has only the key there.
- Whole facts stand before the main words lose an end.
- A detail row stands under a head with no steps under it.
- It is nine cells in on a wide page.
- It is two cells in on a small page and on a middle page.

### Detail and stop question

- Detail words are in Secondary.
- Detail words lose an end to the ellipsis at the row end.
- While the stop question stands the head gives way to it.
- It opens with the clock in Faint and `Stop <bot>?` in Text.
- The words `This ends its run.` follow where there is room for them.
- `Enter Stop` and `Esc Keep` draw in Secondary.
- Two blanks stand before the keys and between them.

### Stop question narrow

- A narrow row drops `This ends its run.` before the keys.
- A row too narrow for the keys has only the clock and the question.
- The question itself is never cut.

## States

| State | What changes |
|---|---|
| `working` | The working mark in Work Blue. The clock in Faint. The words `working 10m` in Text |
| `done` | The done mark in Done Green. The clock in Faint. The word `done` in Text |
| `failed` | The failed mark in Failed Dot. The words `failed` and its reason in Error Red |
| `stopped` | The stopped mark in Stopped Faint. The words `stopped` and its reason in Text |
| `day line` | `Today` alone on its row in bold Secondary |
| `stop question` | A person sees this row in place of the head while a working run is asked to stop |
| `a waiting question` | A person sees this row while a question still waits. Its deadline is in its last hour |
| `an answered question` | A person sees this row after a question was answered yes. It says a run follows next |
| `an expired fold line` | A person sees this line where expired and withdrawn questions fold into one count |
| `a marked day line` | A person sees this day line while lines above the window are hidden on the page |
| `done with its steps key` | A person sees this head on the newest done run. It names the step count and key |

<!-- component-pages:state-pictures:start -->
### Each state

**working**

![working](states/working.png)

**done**

![done](states/done.png)

**failed**

![failed](states/failed.png)

**stopped**

![stopped](states/stopped.png)

**day line**

![day line](states/day-line.png)

**stop question**

![stop question](states/stop-question.png)

**a waiting question**

![a waiting question](states/a-waiting-question.png)

**an answered question**

![an answered question](states/an-answered-question.png)

**an expired fold line**

![an expired fold line](states/an-expired-fold-line.png)

**a marked day line**

![a marked day line](states/a-marked-day-line.png)

**done with its steps key**

![done with its steps key](states/done-with-its-steps-key.png)
<!-- component-pages:state-pictures:end -->

## Behaviour

### Run head order

- The count goes before the key word does where the row is narrow.
- The reason goes before the time is ever cut.
- A fact at the right edge keeps its whole words while left words lose an end.
- A fact goes whole rather than leave fewer than eight cells for the words at the left.
- No tool step under a working run stands on a box ground on the page.

### Working steps

- Under a working run the newest steps stand in the message columns.
- A thought opens with a thinking mark in Secondary.
- Speech opens with a reply mark in Text.
- Tool steps are one blank in.

### Short form

- The short form stands below 24 rows and while a question card holds the page.
- It shows four steps on a wide page.
- It shows three steps on a narrower page.
- The short form writes `Think` for a thought on the first row.
- The short form writes `Says` for speech on the first row.

### Talk rows

- A row that counts hidden steps opens with a fold mark in Faint with its words in Faint.
- A question at rest opens with `?` and bold Text words.
- Its mark is in Attention Yellow while it waits.
- Its mark is in Secondary after the wait ends.
- Its deadline stands at the right in Faint.
- Its deadline stands in Warning Amber in its last hour.

### Answered rows

- An answered question opens with the clock in Faint.
- Its mark and words are in Done Green for an accepted answer.
- Its mark and words are in Stopped Faint for a refused answer.
- The words `runs next` follow a separator dot in Faint where a next run follows.
- A stale piece is in Warning Amber in place of the row ink.
- A taken back row for a reopened question has the stopped mark and Stopped Faint words.

### Way back and fold line

- A taken back row for a run already started has no mark.
- Its first row words are in Text for a run that already started on the answer.
- The way back stands at the right edge where an offer is shown.
- `Ctrl+X` is in Text and the words after it are in Faint with the seconds left where seconds are shown.
- Words for a click only way back are in Faint alone.
- Expired and withdrawn questions fold into one line with no warning colour.

### Fold line words

- The fold mark and the count are in Secondary on that line.
- The mark is a closed fold mark while folded and an open fold mark while open.
- One kind names questions or permissions after its count.
- Both kinds together have an expired count and a withdrawn count with no noun after either count.
- The command words are in Secondary after a separator dot.
- The line reads `/expired shows them` or `/expired folds them` where the whole words fit.

### Looks by terminal

- At 16 colours inks take the nearest colour of the reader palette.
- Stop keys and expired command words take dim weight at 16 colours.
- Detail words in Secondary take dim weight at 16 colours.
- The day name, question words and waiting mark keep bold weight at 16 colours.
- Mono draws no colour.
- In mono the day name and question words keep bold weight.

### Mono and ASCII looks

- Thought words keep italic weight in mono.
- Stop keys and expired command words keep dim weight in mono.
- Signs for states take `*`, `+`, `x` and `-` stand-ins with `--ascii`.
- Those stand-ins mean working, done, failed and stopped with `--ascii`.
- The separator dot is `-` and the reply mark is `=` with `--ascii`.
- The thought mark is `~` with `--ascii`. Fold marks are `[+]` and `[-]` with `--ascii`.

## Keyboard and mouse

### Keyboard

- `Ctrl+T` opens the steps where a run head names it.
- `PgUp` pages up to the hidden lines where a marked day line names it.
- While the stop question stands `Enter` stops the run.
- While the stop question stands `Esc` keeps it.
- `Ctrl+X` takes back the newest answer where the row names it.
- The `/expired` command shows or folds the expired group.

### Mouse

- A click on the way back words takes it back too.
- A click on a run head that leads to steps opens the steps view.
- A click on a whole thought folds it or opens it again.
- A click on a call in the whole form toggles its output in place.
- In the short form a click on a step opens the steps view at that step.
- A click on an answered question opens the talk whole in the viewer.

## Properties

<!-- component-pages:properties:start -->
| Function | Takes | Gives | Meaning |
|---|---|---|---|
| `split_line` | `left: Vec<Span<'static>>, right: Vec<Span<'static>>, width: usize, ellipsis: &str` | `Line<'static>` | One line with words on the left and a short fact that ends on the line's last cell, where the composer's rule ends too. |
| `event_line` | `state: &State, look: &Look, run: &RunEntry, row: usize, width: usize` | `Line<'static>` | One row of a run's entry: the head row, or the detail row under a head that has no steps, indented to the head's words. |
| `standing_line` | `state: &State, look: &Look, line: StandingLine, width: usize` | `Line<'static>` | The row of a run. A fact goes whole where the row has no room for it: first the count, then the reason and never the time. The key gives up its word before the reason goes. |
| `stop_line` | `state: &State, look: &Look, clock: &str, width: usize` | `Option<Line<'static>>` | The question that stands in the row of the shown bot's run once the operator asked to stop it. Absent while nobody did. The keys that answer it stand behind it in the hint ink, two spaces apart, because the page draws no key legend row of its own. |
| `block_lines` | `state: &State, look: &Look, width: usize` | `Vec<Line<'static>>` | The rows of the run at work under the words of its head, one line for each row of the block, so a page lays the block out once for all of them. |
| `place_step_line` | `mut line: Line<'static>, full: u16, ground: Option<Style>` | `Line<'static>` | A step row of the talk drawn through the steps view, placed at the page's step column. The row was laid out in `step_cells` cells, which carry the clock column of the steps view where the width has one: those first 7 cells are dropped here — the clock span and its blanks on a head row, leading blanks of the padding on any other row — and one blank is put in front, so the mark stands at `step_column()` and the words at the message's column while the right edge stays the edge of the page. Where the width has no clock column the row is laid out one cell narrower than the page and takes the one blank alone. A row with nothing drawn stays empty. |
| `talk_line` | `look: &Look, row: &TalkRow, width: usize` | `Line<'static>` | One row of a question at rest, of an answered one or of what a take back did. |
| `expired_line` | `look: &Look, expired: usize, withdrawn: usize, permissions: bool, open: bool, width: usize` | `Line<'static>` | The one line the page's expired and withdrawn questions fold into: the fold mark, how many there are in the heading's weight, and the command that opens or folds them in the quiet ink. |
| `day_name` | `state: &State, day: i64` | `String` | The name a day in the operator's own zone reads by: `Today` for the day the screen's clock is on there, and the date for every older day, so a page read days later still says which day its turns belong to. |
| `day_line` | `state: &State, look: &Look, day: i64, width: usize` | `Line<'static>` | The line where the page's day changes: the day's name in the secondary ink, bold, left alone on the row so the turns under it read as one day's conversation. |
| `day_line_marked` | `state: &State, look: &Look, day: i64, hidden: usize, width: usize` | `Line<'static>` | The day line carrying the marker for the lines a cut window hides above it: the day's name on the left, and at the right edge the key that pages up to them with the count of lines it reaches, so the count stands on the day it hides rather than on a row of its own. A row too narrow for both keeps the name alone. |
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
<details>
<summary><b>All 17 tokens</b></summary>

| Name | Value | Meaning |
|---|---|---|
| `glyphs.ellipsis` | `… / ...` | The mark that stands for text cut short, which `clip` measures. |
| `roles.hint` | `dim, dim at 16 colours and in mono` | A hint under a list or a prompt. |
| `roles.row` | `text` | A row of a list. |
| `roles.row_meta` | `faint` | A row's age and the muted second lines under it. |
| `roles.turn_failed` | `error` | The reason a chat send failed, on its row above the input. |
| `glyphs.separator` | `· / -` | The dot between two pieces of one line. |
| `glyphs.fold_closed` | `▸ / [+]` | The mark before a folded group's heading. |
| `roles.thought` | `thought, italic, dim at 16 colours and in mono` | A bot's thinking. |
| `roles.turn_text` | `text` | The words of a turn of the transcript. |
| `glyphs.reply` | `● / =` | The mark that opens a bot's reply. |
| `roles.code_comment` | `dim, italic` | A comment in a highlighted block. |
| `roles.md_bold` | `text, bold` | A reply's bold run. |
| `roles.flag_stale` | `stale` | The header's warning that the readings are stale. |
| `glyphs.fold_open` | `▾ / [-]` | The mark before a folded group's heading while the group is open. |
| `roles.group_heading` | `dim` | A heading over a group of rows. |
| `roles.day_heading` | `dim, bold` | The name of a day on the page, in bold secondary ink. |
| `roles.footer_key_primary` | `text, bold` | The footer's primary key, the first key the mode draws, in bold primary ink. |

</details>
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
### Pages

- [Conversation](../../../pages/conversation/README.md): `src/screens/bot_page.rs`

### Parts

- [Working line](../../molecules/working-line/README.md)
<!-- component-pages:where-used:end -->

## Notes for engineers

- A narrow marked day line keeps the day name alone.
- The count words on the fold line lose an end last.
- A narrow fold line keeps only `/expired` and then has no command words.
- Cut text is `...` in place of the ellipsis sign with `--ascii`.
