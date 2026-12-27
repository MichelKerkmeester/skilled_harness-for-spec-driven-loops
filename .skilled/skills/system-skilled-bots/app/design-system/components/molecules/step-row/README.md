# Step row

One step of a run with its mark and the rows under its head.

![Step row gallery](./step-row.png)

| Fact | Value |
|---|---|
| Layer | Molecule |
| Kind | Single part |
| Rust module | `step_row` |
| Code | [`step_row.rs`](../../../../src/components/step_row.rs) |

## When to use it

### Use it for

- One step in the steps view with its rows under its head.
- One quiet call or call group on the chat page.
- Changed edit rows on the chat page.

### Use something else

- For the head row of a run use [Timeline event](../../organisms/timeline-event/README.md).
- For one state sign beside a name use [Status mark](../../atoms/status-mark/README.md).
- For reply runs inside a turn use [Markdown](../markdown/README.md).

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Clock | Five cells for the clock time | Yes |
| Mark | One step mark cell | No |
| Verb | The kind of the step in its field | Yes |
| Title | What the step did | No |
| Fact | One fact at the right edge | Yes |
| Body rows | Rows under the head row | Yes |

- Two blank cells follow the clock where a clock stands.
- One blank cell follows the mark. A picked row outside a box holds `>` there instead in a colour ASCII frame.
- Body rows start in the verb column. A thought bar stands there and its words follow the bar.
- A subagent step stands two cells further in with a clock.

## Sizes

- The head row carries a clock from 58 columns.
- The verb field takes seven cells with a clock.
- The verb field takes six cells without a clock.
- The title and fact cut to the room the row leaves.
- A tool step stands in a box where the caller fold is boxed.
- The steps view sets that fold from 24 rows.

## States

| State | What changes |
|---|---|
| `running` | `◐` in Work Blue with `running 41s` at the right edge |
| `picked` | A bold title on the selection band and `8.2s` at the right |
| `failed and folded` | `×` in Failed Dot with `exit 1` and the last output in Error Red |
| `edit open` | `✓` in Done Green with `+3 -1` and added and removed lines |
| `box running` | Rows on Box Running with a bold title in Text |
| `box done` | Rows on Box Done with output and `exit 0` in Box Text |
| `box failed` | Rows on Box Failed with mark and fact in Box Error |
| `box changed word` | The changed word stands in reverse video on Box Done |
| `thinking` | `∴` in Secondary and thought words in Thought italics |
| `says` | `●` in Text with spoken words under the title in Text |
| `plan` | `◐` in Work Blue with each plan item under its own mark |
| `denied` | `⊘` in Stopped Faint with `denied` in Faint at the right |
| `hostile text` | A failed Read step with cleaned words cut at the edge |
| `quiet group` | Folded calls read as one sentence with the failed count in Error Red and the toggle key at the right |
| `quiet call` | One call with a bold verb and its facts at the right edge on the chat page |
| `quiet diff` | Added and removed rows stand on their grounds with context rows quiet and groundless |
| `plan all done` | The head mark is the done tick in Done Green when every plan item is done |
| `box picked` | A picked step in its box keeps the box ground and reads from its bold head |
| `asks` | The run level asks row with its clock and needs you mark after a run ends on a question |

<!-- component-pages:state-pictures:start -->
### Each state

**running**

![running](states/running.png)

**picked**

![picked](states/picked.png)

**failed and folded**

![failed and folded](states/failed-and-folded.png)

**edit open**

![edit open](states/edit-open.png)

**box running**

![box running](states/box-running.png)

**box done**

![box done](states/box-done.png)

**box failed**

![box failed](states/box-failed.png)

**box changed word**

![box changed word](states/box-changed-word.png)

**thinking**

![thinking](states/thinking.png)

**says**

![says](states/says.png)

**plan**

![plan](states/plan.png)

**denied**

![denied](states/denied.png)

**hostile text**

![hostile text](states/hostile-text.png)

**quiet group**

![quiet group](states/quiet-group.png)

**quiet call**

![quiet call](states/quiet-call.png)

**quiet diff**

![quiet diff](states/quiet-diff.png)

**plan all done**

![plan all done](states/plan-all-done.png)

**box picked**

![box picked](states/box-picked.png)

**asks**

![asks](states/asks.png)
<!-- component-pages:state-pictures:end -->

## Behaviour

### Head marks

- A thought has `∴` in Secondary.
- Speech has `●` in Text.
- A task has `⎿` in Secondary.

### Note and plan marks

- A note has `◦` in Secondary most times.
- An error note has `×` in Failed Dot.
- A warning note has `↻` in Secondary.
- A plan with every item done has `✓` in Done Green.
- Any other plan has `◐` in Work Blue.

### Tool marks

- A running tool has `◐` in Work Blue.
- A tool with state ok has `✓` in Done Green.
- A failed tool has `×` in Failed Dot outside a box.
- A failed tool in a box has its mark in Box Error.

### Denied and other tool marks

- A denied tool has `⊘` in Stopped Faint.
- Any other tool state has `◇` in Unknown Ink.
- A gap has `◇` in Unknown Ink.
- A narrow subagent row has `⎿` in Secondary in place of its mark.

### Title words

- The title stands in Text outside a box.
- A thought title stands in Thought italics.
- A gap title stands in Secondary with dim weight at 16 colours and in mono.
- A tool title in a box stands bold in Text.

### Facts at the right

- A running fact reads `running` plus its time with a clock where the start is known.
- Without a clock it reads the time alone where the start is known.
- Without a start it reads `running`.
- A took row under the output takes the time. The head fact is then empty.
- A failed fact stands in Error Red outside a box.
- Facts other than a running fact and a failed fact stand in Faint outside a box.

### Thought and speech rows

- A thought outside a box puts `│` in Rule before each row.
- One blank cell stands after that thought bar.
- Speech rows have no bar and stand under the title words.

### Edited and boxed rows

- Added rows stand in Added Green outside a box.
- Removed rows stand in Error Red outside a box.
- Removed rows in a box stand in Box Error.
- Most other output in a box stands in Box Text.
- Body rows of a denied tool in a box stand in Text.
- Words an edit changes stand in reverse video.

### Took rows

- An empty took row reads `Elapsed` plus its time in Box Text.
- An empty took row reads `Running` where no start stands.

### Plan items

- A done plan item has `✓` in Done Green.
- The item at work has `◐` in Work Blue.
- An open plan item has `◌` in Scheduled Faint.
- Any other plan item state has `◇` in Unknown Ink.
- The item at work carries its words in Text.
- Other plan item words stand in Secondary.

### Busy and asks rows

- A busy row has the working mark in Work Blue.
- An asks row has the needs you mark in Attention Yellow.
- The busy verb stands in Secondary.
- The asks verb stands in Attention Yellow.
- Their words stand in Text.
- Their facts stand in the ink of the run state.

### Note rows

- A no thinking row opens with `∴` in Secondary one cell in.
- Other note rows open with `◦` in Secondary.
- A note row that starts with a blank has no mark.

### Single call rows

- A single call opens with `●` in the ink of its state.
- Its verb stands bold in Text.
- Its title stands in Text.
- Command facts stand in Faint at the right edge.
- A call with output names `(Ctrl+O)` behind its title where it fits. The long form `(Ctrl+O to toggle)` stands first where it fits.

### Call group rows

- A call group sentence counts calls by kind under one dot.
- The failed count in that sentence stands in Error Red.
- The denied and stopped counts stand in Text.

### Added and removed diff rows

- An added diff row stands on Added Row.
- Its gutter stands on Added Gutter in Added Green.
- Its changed words stand on Added Word.
- A removed diff row stands on Removed Row.
- Its gutter stands on Removed Gutter in Error Red.
- Its changed words stand on Removed Word.

### Context diff rows

- Rows around a change stand in Faint on no ground.
- Code after the gutter takes the colours of its language. With no language it stands in Text.

### Box grounds

- A running tool in a box stands on Box Running.
- A tool with state ok in a box stands on Box Done.
- A tool in any other state in a box stands on Box Failed.
- That ground reaches from edge to edge where it draws.

### Picked steps

- A picked head row outside a box stands on the selection band.
- A picked step in a box keeps the ground of its state where the ground draws.
- Its clock or verb takes the picked cell style in that box.
- A picked title takes the picked weight in both forms.

### Looks in colour

- Truecolour and 256 colours: box grounds and diff grounds draw.
- Truecolour and 256 colours: the selection band draws on a picked head row.
- 16 colours: box grounds and diff grounds draw none.
- 16 colours: inks take the nearest palette colour.
- 16 colours: a picked title is bold in reverse video.

### Looks in mono and ASCII

- Mono: no colour draws. A picked title stays bold in reverse video.
- Mono: changed words in the steps drawing stay in reverse video.
- `--ascii`: grounds draw none and state marks take glyph stand-ins. A picked head row outside a box holds `>` after its mark in a colour ASCII frame.

## Keyboard and mouse

### Keyboard

- `Up` and `Down` pick a step in the steps view.
- `Enter` opens the picked step or folds it.
- `Ctrl+O` opens every step or folds them all.
- `Ctrl+O` toggles all tool output on the chat page.

### Mouse

- A click on a step row in the steps view picks that step.
- That click opens or folds that step.
- A click on a chat call toggles its output in place.
- A click on a chat call group toggles its output in place.
- A click on a whole thought folds or opens it.

## Properties

<!-- component-pages:properties:start -->
| Function | Takes | Gives | Meaning |
|---|---|---|---|
| `step_lines` | `step: &RunStep, rows: &StepRows, picked: bool, now: EpochMs, offset: fn(EpochMs) -> i64, width: u16, look: &Look` | `Vec<Line<'static>>` | One step drawn from its rows, one line for each of them. The rows of a tool's box stand on the ground of its state from edge to edge, the picked one's as well. |
| `box_ground` | `record: &StepRecord, fold: Fold, look: &Look` | `Option<Style>` | The ground of a tool's box: one while it runs, one when it worked and one when it did not. None where no ground can draw, and the mark of the step then says it alone. |
| `on_ground` | `mut line: Line<'static>, width: u16, ground: Option<Style>` | `Line<'static>` | A line over a ground that reaches from edge to edge. A run of the line that brings a fill of its own keeps it. |
| `note_line` | `row: &StepLine, offset: fn(EpochMs) -> i64, width: u16, look: &Look` | `Line<'static>` | One row the view says about the run, in the columns of the steps around it. |
| `head_line` | `step: &RunStep, picked: bool, now: EpochMs, offset: fn(EpochMs) -> i64, width: u16, look: &Look` | `Line<'static>` | The first row of a step: its clock time where the width has room for one, its mark, what it did and the fact pinned to the right edge. |
| `group_line` | `steps: &[&RunStep], width: u16, look: &Look` | `Line<'static>` | The line of a folded group of calls: the dot of the group's state, the sentence the calls read as one, and the quiet hint with the key that opens them. The count of the calls that failed stands in the error ink. When the width runs out the hint goes first, whole and never cut in the middle — the long hint first, then the short one where it fits — then the words that count the calls are cut with the ellipsis, and the counts of the calls that did not work stay whole as long as they fit the row at all. |
| `call_line` | `step: &RunStep, now: EpochMs, width: u16, look: &Look` | `Line<'static>` | One call on the quiet page, as a single line: its dot, the verb and what it did, and at the right edge the facts `command_facts` gives. A long title is cut; the facts stay whole while the row holds them. A call that printed something names the key that opens and folds it behind its title, where the row holds that beside the whole title and the facts. |
| `diff_lines` | `rows: &[StepLine], width: u16, look: &Look, lang: Option<Lang>` | `Vec<Line<'static>>` | The rows of an edit on the quiet page, without a box. An added row stands on the added ground and a removed row on the removed one, each with the quieter ground on the gutter that opens the row and the stronger one on the words the edit changed. The gutter keeps the ink of its sign, and the code after it draws in the inks of its language, every other word in the bright plain ink. A row around the change draws in one quiet ink on no ground at all, so only the lines an edit changed stand out. The first row of the step draws as its words alone; a caller that wants its mark and its facts draws that row separately. |
| `edit_lang` | `step: &RunStep, row: &StepLine` | `Option<Lang>` | The language the code of a row of an edit draws in, from the file the row belongs to. An edit of one file gives every row the language of that file's path. An edit of several files gives a row the language of the file it names, and none where it names no file, so the code of a row that does not say its file draws plain. |
| `fact_spans` | `fact: &str, ink: Style, look: &Look` | `Vec<Span<'static>>` | The fact at the right edge of a head as spans: a count that opens on `+` draws in the added ink and one that opens on `-` in the removed ink, so the head of an edit says what it did in the inks its rows draw in. Any other word keeps the ink it is given. |
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
<details>
<summary><b>All 33 tokens</b></summary>

| Name | Value | Meaning |
|---|---|---|
| `glyphs.ellipsis` | `… / ...` | The mark that stands for text cut short, which `clip` measures. |
| `glyphs.divider` | `│ / \|` | The column between two panes. |
| `roles.pane_rule` | `rule, dim at 16 colours and in mono` | The thin rounded rule around a pane that does not hold the keys. |
| `roles.box_text` | `box_text, dim at 16 colours and in mono` | What a tool printed, on the ground of its box. |
| `glyphs.fold_closed` | `▸ / [+]` | The mark before a folded group's heading. |
| `roles.box_running` | - | The ground of a tool that runs. |
| `roles.box_done` | - | The ground of a tool that worked. |
| `roles.box_failed` | - | The ground of a tool that failed, was refused or never ended. |
| `roles.word_changed` | `reversed` | A word an edit changed inside its line. |
| `roles.hint` | `dim, dim at 16 colours and in mono` | A hint under a list or a prompt. |
| `glyphs.list_bullet` | `◦ / -` | The mark that opens an item of a reply's list. |
| `roles.row_meta` | `faint` | A row's age and the muted second lines under it. |
| `roles.row` | `text` | A row of a list. |
| `roles.turn_head` | `text, bold` | The speaker a turn's head names, in bold primary ink. |
| `roles.mark_working` | `working` | The mark for a run in progress. |
| `glyphs.separator` | `· / -` | The dot between two pieces of one line. |
| `roles.box_error` | `box_error` | A failure and a removed line, on the ground of a box. |
| `roles.turn_failed` | `error` | The reason a chat send failed, on its row above the input. |
| `roles.thought` | `thought, italic, dim at 16 colours and in mono` | A bot's thinking. |
| `roles.row_selected` | `bold, reversed at 16 colours and in mono` | The row the cursor is on, which patches the row it lies over. |
| `roles.row_picked` | `bold, reversed at 16 colours and in mono` | The ink the words of the row the cursor is on take over their own weight, where no band marks the row: nothing on a sheet that bands it. |
| `glyphs.nested` | `⎿ / \` | The mark that hangs a detail under the line it belongs to. |
| `glyphs.reply` | `● / =` | The mark that opens a bot's reply. |
| `roles.turn_text` | `text` | The words of a turn of the transcript. |
| `roles.code_added` | `added` | A line a highlighted diff adds. |
| `roles.code_removed` | `error` | A line a highlighted diff removes. |
| `roles.md_bold` | `text, bold` | A reply's bold run. |
| `roles.add_row` | - | The ground of a line a diff adds. |
| `roles.add_gutter` | - | The ground of the number column of a line a diff adds, quieter than the row. |
| `roles.add_word` | - | The ground of a word an added line changed, stronger than the row. |
| `roles.del_row` | - | The ground of a line a diff removes. |
| `roles.del_gutter` | - | The ground of the number column of a line a diff removes, quieter than the row. |
| `roles.del_word` | - | The ground of a word a removed line changed, stronger than the row. |

</details>
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
### Pages

- [Conversation](../../../pages/conversation/README.md): `src/screens/bot_page.rs`
- [Live view](../../../pages/live-view/README.md): `src/screens/live_run.rs`

### Parts

- [Timeline event](../../organisms/timeline-event/README.md)
<!-- component-pages:where-used:end -->

## Notes for engineers

- `fact_spans` draws a `+` count in Added Green.
- `fact_spans` draws a `-` count in Error Red.
- `edit_lang` reads the language from the file of the row.
- Never write a step mark of your own.
