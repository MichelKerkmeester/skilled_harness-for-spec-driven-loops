# Welcome

The centred block a conversation page draws while it holds no turn yet.

![Welcome gallery](./welcome.png)

| Fact | Value |
|---|---|
| Layer | Organism |
| Kind | Single part |
| Rust module | `welcome` |
| Code | [`welcome.rs`](../../../../src/components/welcome.rs) |
| Follows | Own design |

## When to use it

### Use it for

- The block in place of a transcript while a conversation holds no turn.
- Naming the chosen bot and what its last run did.
- Offering the main keys where no bot is ready to take typing.

### Use something else

- For a message once words stand in the transcript use [Turn](../../molecules/turn/README.md).
- For one short fixed note line use [Empty state](../../molecules/empty-state/README.md).
- For the whole page body while a repository holds no bot use [First run](../first-run/README.md).

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Heading lines | The strong line and its quiet lines | No |
| Blank row | Space before the key lines | Yes |
| Key lines | Keys in one column with their words | Yes |
| Click line | What a click does with the mouse on | Yes |

### Heading lines

- Heading lines draw first and centred across the width.
- The strong heading line is bold.
- The quiet heading lines are in Faint.
- The first ready line has the bot name in bold.
- The ready count follows it in Faint.
- The count reads `· 1 bot ready` for one bot.

### Ready lines

- The count reads `· N bots ready` for more bots.
- A bot with no last run has `No run yet` in Faint as its second line.
- A bot with a last run has a mark, a blank cell and age words in Faint as its second line.
- The mark is `✓` in Done Green for an ended run.
- The words read `Last run ended <age>` for an ended run.
- The mark is `×` in Failed Dot for a failed run.

### More ready lines

- The words read `Last run failed <age>` for a failed run.
- Two blank cells and the bot's news words in Faint follow the last run line where the run left news words.
- The loading line reads `Loading the conversation.` in Faint under the bot name.
- Each refused line is in Faint.
- A refused line can be the first line of a failed status read.
- A refused line can be the words of a held send step.

### Other headings

- The failed read form stands after a failed transcript read.
- The no bots first line reads `No bots in this repository yet.` in bold.
- Its second line reads `Create one with /bots:create.` in Faint.
- The no bot chosen first line reads `No bot chosen.` in bold.
- Its second line reads `Press Tab and pick one in the bots list.` in Faint.
- The failed read first line reads `Could not load <bot>` in bold.
- The cause stands in Faint under that heading line.

### Failed read keys line

- A third quiet line holds the refresh and detail keys for the current letter mode.
- One blank row stands between the heading lines and the key lines where key lines draw.

### Key lines

- The key block centres as one block across the width.
- Each key is in Text in a column of 15 cells.
- Each description follows that column in Faint.
- The lines read `Tab` with `bots list` and `?` with `every key`.
- One line reads `/ Ctrl+P` with `commands`.
- It is the last key line when the mouse is on and the form has key lines.

### Click line

- The click line reads `click` with `any bot, row, button`.
- Ready and loading forms have no key lines.

## States

| State | What changes |
|---|---|
| `ready` | The bot name is bold with the ready count in Faint. A last run line follows. News words can follow that line |
| `loading` | The bot name and the ready count stand first. `Loading the conversation.` in Faint follows |
| `refused` | The refusal line is in Faint. A blank row follows it and the key lines follow that row |
| `no bot` | `No bots in this repository yet.` is bold and `Create one with /bots:create.` follows in Faint |
| `folded` | One centred line reads `? help` with no other line standing |
| `read failed` | `Could not load <bot>` stands bold with cause and keys under it when a transcript read fails |
| `no bot chosen` | `No bot chosen.` stands bold with the Tab line under it when bots exist and none is chosen |
| `last run failed` | The failed mark and failure age follow the bot name when its last run failed |
| `never ran` | `No run yet` stands under the bot name at the page top when the chosen bot has no run |
| `no click line` | The key lines end at the commands line with no click line when the mouse is off |

<!-- component-pages:state-pictures:start -->
### Each state

**ready**

![ready](states/ready.png)

**loading**

![loading](states/loading.png)

**refused**

![refused](states/refused.png)

**no bot**

![no bot](states/no-bot.png)

**folded**

![folded](states/folded.png)

**read failed**

![read failed](states/read-failed.png)

**no bot chosen**

![no bot chosen](states/no-bot-chosen.png)

**last run failed**

![last run failed](states/last-run-failed.png)

**never ran**

![never ran](states/never-ran.png)

**no click line**

![no click line](states/no-click-line.png)
<!-- component-pages:state-pictures:end -->

## Behaviour

### Short space

- At zero rows or zero width the block draws nothing.
- Lines drop from the bottom when the rows run out.
- A trailing blank row drops with them.
- Below three rows the block folds to the centred line `? help`.
- A form with key lines folds to the same line when its key block is wider than the page.
- A long heading line cuts at the page width instead of folding.
- The folded line centres in its rows with blank rows above it.

### Placement

- The block centres in its rows with blank rows above it.
- On a conversation page a ready block starts at the first transcript row.
- The block draws where a conversation holds no turn.

### Truecolour and 256 colours

- The strong heading line draws bold.
- Quiet lines are in Faint.
- Keys are in Text.
- Descriptions are in Faint.
- Last run marks are in Done Green and Failed Dot.
- No fill draws in any look.

### At 16 colours

- Words take the nearest colour of the reader palette.
- The strong heading stays bold at 16 colours.

### Mono

- Mono draws no colour.
- Mono draws no fill.
- The bold heading stays bold in mono.
- Last run marks keep their signs in mono.

### ASCII look

- The separator is `-` with `--ascii`.
- A done last run mark is `+` with `--ascii`.
- A failed last run mark is `x` with `--ascii`.

## Keyboard and mouse

### Keyboard

- At rest `Tab` opens the bots list where a bot exists.
- With an empty draft `?` opens help.
- With an empty draft `/` opens the command menu.
- `Ctrl+P` opens the command menu.
- `Enter` starts typing where a bot is chosen and the composer is not held.
- The failed read heading reads `Ctrl+P refresh · Ctrl+P fields` when letters type words.
- The heading reads `r Retry · d Technical details` when letters act as keys.

### Mouse

- Each key line has one click target across its key and description words.
- A click on the `Tab` line opens the bots list where a bot exists.
- A click on the `?` line opens help.
- A click on the `/ Ctrl+P` line opens the command menu.
- A click on the click line focuses the composer where a bot is chosen.
- A click there focuses the composer only where the composer is not held.

### Folded line click

- A click on the folded `? help` line opens help.

## Properties

<!-- component-pages:properties:start -->
| Function | Takes | Gives | Meaning |
|---|---|---|---|
| `welcome_rows` | `state: &State, look: &Look, form: &Form, width: usize, rows: usize` | `Vec<WelcomeRow>` | The block's rows in `width` columns and `rows` rows: the start header from the top for a chosen bot, every other form centred. Lines drop from the bottom of a centred block when the rows run out; below three rows, or where a key line does not fit the width, the block folds to the one line `? help`. |
| `form_for_no_bot` | `state: &State` | `Form` | The form the pane is in, for the state it holds. |
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
| Name | Value | Meaning |
|---|---|---|
| `roles.row` | `text` | A row of a list. |
| `roles.row_meta` | `faint` | A row's age and the muted second lines under it. |
| `roles.panel_rule` | `accent, bold` | The rule a docked panel draws across its top, which sets it apart from the pane above. |
| `glyphs.separator` | `· / -` | The dot between two pieces of one line. |
| `glyphs.ellipsis` | `… / ...` | The mark that stands for text cut short, which `clip` measures. |
| `roles.row_band` | `bold` | The selected row on its band: the selected weight, drawn through the selection surface, which carries the band's fill, so the parts that use the selected weight as plain bold stay unbanded. |
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
### Pages

- [Conversation](../../../pages/conversation/README.md): `src/screens/bot_page.rs`

### Other files

- Shared update file: `src/update/mod.rs`
<!-- component-pages:where-used:end -->

## Notes for engineers

- The cut mark with `--ascii` is `...` where a heading cuts.
- The folded line stays `? help` with `--ascii`.
- Bot names and the failed read cause go through `printable` before they draw.
