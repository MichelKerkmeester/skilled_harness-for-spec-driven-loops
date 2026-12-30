# Welcome

The block a conversation page draws in the transcript's space while it holds no turn yet.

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
- The start header for a chosen bot with an empty conversation.
- The main keys on the centred forms.

### Use something else

- For a message once words stand in the transcript use [Turn](../../molecules/turn/README.md).
- For one short fixed note line use [Empty state](../../molecules/empty-state/README.md).
- For the whole page body while a repository holds no bot use [First run](../first-run/README.md).

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Start header | The program's name, its key rows and the line that says how to begin | Yes |
| Heading lines | The strong line and its quiet lines on the centred forms | Yes |
| Blank row | Space before the key lines | Yes |
| Key lines | Keys in one column with their words | Yes |
| Click line | What a click does with the mouse on | Yes |

### Start header

- A chosen bot with an empty conversation gets the start header at the top of the page.
- A blank row, the name `bots` in bold Frame Blue, then a blank row open it.
- Each key row opens on one blank cell. The key stands in Text in a column of 12 cells, its words in Faint.
- The keys read `/` with `for commands` and `/bots` with the count of bots.
- `Ctrl+N` reads `to open the next bot that needs you`. `Ctrl+T` reads `to read each step`.
- `Ctrl+D` reads `twice to leave`.
- The closing line reads `<bot> has no conversation yet. Write a message to start one.` in Faint.
- A short page gives up key rows from the bottom so the closing line stays.

### Heading lines

- The centred forms draw a strong heading line in bold and quiet lines in Faint.
- The loading form names the bot in bold with the ready count in Faint, as ` · 2 bots ready`.
- Its second line reads `Loading the conversation.` in Faint.
- The no bots form reads `No bots in this repository yet.` in bold and `Create one with /bots:create.` in Faint.
- The no bot chosen form reads `No bot chosen.` in bold. Its second line reads `Press Tab and pick one in the bots list.` in Faint.
- The failed read form reads `Could not load <bot>` in bold with its cause in Faint.
- A refused form draws each of its lines in Faint.

### Key lines

- The key block centres as one block across the width.
- Each key is in Text in a column of 15 cells. Each description follows in Faint.
- The lines read `Tab` with `bots list` and `?` with `every key`.
- One line reads `/ Ctrl+P` with `commands`.
- The ready and loading forms draw no key lines.
- The click line reads `click` with `any bot, row, button` where the mouse is on.
- Each key line is one click target across its key and description words.

## States

| State | What changes |
|---|---|
| `ready` | The start header stands at the top: the name `bots`, five key rows and the line that says how to begin |
| `loading` | The bot name and the ready count stand first. `Loading the conversation.` in Faint follows |
| `refused` | The refusal line is in Faint. A blank row follows it and the key lines follow that row |
| `no bot` | `No bots in this repository yet.` is bold and `Create one with /bots:create.` follows in Faint |
| `folded` | One centred line reads `? help` with no other line standing |
| `read failed` | `Could not load <bot>` stands bold with cause and keys under it when a transcript read fails |
| `no bot chosen` | `No bot chosen.` stands bold with the Tab line under it when bots exist and none is chosen |
| `last run failed` | The start header stands the same when the bot's last run failed. No run line stands in the block |
| `never ran` | The start header stands the same for a bot that never ran. The block names no run |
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

- The centred forms centre in their rows with blank rows above them.
- The start header stands at the top of the page.
- The block draws only while a conversation holds no turn.

### Truecolour and 256 colours

- The strong heading line draws bold.
- Quiet lines are in Faint.
- Keys are in Text.
- Descriptions are in Faint.
- The start header's name draws bold in Frame Blue.
- No fill draws in any look.

### At 16 colours

- Words take the nearest colour of the reader palette.
- The strong heading stays bold at 16 colours.

### Mono

- Mono draws no colour.
- Mono draws no fill.
- The bold heading stays bold in mono.

### ASCII look

- The separator is `-` with `--ascii`.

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
- The start header's rows take no click.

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
