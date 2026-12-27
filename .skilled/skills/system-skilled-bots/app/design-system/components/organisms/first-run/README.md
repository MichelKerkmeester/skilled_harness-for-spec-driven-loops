# First run

The page body drawn while a repository holds no bot.

![First run gallery](./first-run.png)

| Fact | Value |
|---|---|
| Layer | Organism |
| Kind | Single part |
| Rust module | `first_run` |
| Code | [`first_run.rs`](../../../../src/components/first_run.rs) |
| Follows | Own design |

## When to use it

### Use it for

- The whole page body after a status read that names no bot.
- Checks that passed and gaps that stay open.

### Use something else

- For an empty conversation of a chosen bot use [Welcome](../welcome/README.md).
- For one short note line use [Empty state](../../molecules/empty-state/README.md).

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Title | `Your AI teammate` as the first body line | No |
| No bot line | Words that say no bot stands here yet | No |
| Checks | Three checks with a mark and words each | No |
| Hung commands | A command under the check it closes | Yes |
| Setup line | Words that name the setup command | No |
| Preview lines | Four part names with words after each | Yes |

- The body has no separate caption line.
- One blank row follows the no bot line.
- One blank row follows the checks.
- A hung command shows two cells, the nested mark and two cells before its words.
- Wrapped command lines indent five cells under the first line words.
- Setup words wrap at the body width.
- A line that is not wrapped cuts at the body width with an ellipsis at the end.

## Sizes

- From 20 body rows a blank row and a quiet sentence precede the preview lines.
- Below 20 body rows the checks and the setup line stand alone.

## States

| State | What changes |
|---|---|
| `index built` | CLI and index checks `✓` in Done Green. No hung command under the index. Bot check open in Scheduled Faint |
| `index missing` | CLI check `✓` in Done Green. Index check `◌` in Scheduled Faint. Rebuild command hangs under it in Faint |
| `tall with preview` | A blank row and four preview lines stand under the setup line on a tall body |
| `narrow wrapped commands` | Hung commands wrap onto indented rows and the setup words wrap at the width |

<!-- component-pages:state-pictures:start -->
### Each state

**index built**

![index built](states/index-built.png)

**index missing**

![index missing](states/index-missing.png)

**tall with preview**

![tall with preview](states/tall-with-preview.png)

**narrow wrapped commands**

![narrow wrapped commands](states/narrow-wrapped-commands.png)
<!-- component-pages:state-pictures:end -->

## Behaviour

### Checks

- The checks stand in the order `bots CLI`, `status index` and `bot`.
- The mark alone carries the state colour on a check row.
- The bots CLI check reads `bots CLI answered the status read`.
- A built index reads `status index built` with no hung command.
- A missing index reads `status index not built yet`. Its hung command is `bots status --rebuild`.
- The bot check reads `bot none installed` in every state.
- Its hung command reads `/bots:create to write the first one`.

### Preview lines

- Each part name stands in Text in a column of 12 cells.
- The words after a part name draw in Faint.
- The sentence before them reads `The bots list fills in once a bot is installed.` in Faint.
- The `Bots` line reads `Each bot and what it is doing, one key away.`
- The `Page` line reads `The shown bot's story: its runs, asks and replies.`
- The `Card` line reads `A question a bot waits on, answered in place.`
- The `Message` line reads `Write to the shown bot under its page.`

### Truecolour and 256 colours

- The title draws bold in Text.
- Check words draw in Text.
- Quiet lines draw in Faint.
- Marks draw in Done Green and Scheduled Faint.
- No fill draws behind the words at any tier.

### At 16 colours

- Words and marks take the nearest palette colour.
- The title stays bold.

### Mono

- Mono draws no colour and no fill.
- The title stays bold in mono.
- Marks keep their signs in mono.
- The nested mark keeps its sign in mono.

### ASCII look

- `--ascii` draws `+` for a done check.
- `--ascii` draws `o` for an open check.
- `--ascii` draws `\` for the nested mark.
- `--ascii` draws `...` for cut text.

## Keyboard and mouse

### Keyboard

- None on these lines. No input line is part of this body.

### Mouse

- None on these lines.

## Properties

<!-- component-pages:properties:start -->
| Function | Takes | Gives | Meaning |
|---|---|---|---|
| `first_run_body` | `state: &State, look: &Look, area: Rect` | `Body` | The body the three list panes draw while no bot is installed, as plain lines from the top left: what answered, what is still missing with the command that closes it and what each part of the screen holds. |
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
| Name | Value | Meaning |
|---|---|---|
| `glyphs.ellipsis` | `… / ...` | The mark that stands for text cut short, which `clip` measures. |
| `roles.app_title` | `text, bold` | The product name at the top of the frame. |
| `roles.row` | `text` | A row of a list. |
| `roles.row_meta` | `faint` | A row's age and the muted second lines under it. |
| `glyphs.nested` | `⎿ / \` | The mark that hangs a detail under the line it belongs to. |
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
### Pages

- [First run](../../../pages/first-run/README.md)

### Other files

- Shared screens file: `src/screens/mod.rs`
<!-- component-pages:where-used:end -->
