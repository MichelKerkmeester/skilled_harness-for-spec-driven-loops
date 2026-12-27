# Permissions page

The page that lists the permissions that stand and lets the reader take one back.

![Permissions page gallery](./permissions-page.png)

| Fact | Value |
|---|---|
| Layer | Organism |
| Kind | Single part |
| Rust module | `permissions_page` |
| Code | [`permissions_page.rs`](../../../../src/components/permissions_page.rs) |
| Follows | Own design |

## When to use it

### Use it for

- Reviewing every standing permission in this repository.
- Taking one standing permission back.
- Reading how often a permission was used and when it ends.

### Use something else

- To give a permission now use [Question card](../question-card/README.md).
- For the shown bot active count alone use [Schedule line](../../atoms/schedule-line/README.md).

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Title | `Permissions` and the active count | No |
| Intro | What a permission does and does not check | No |
| Blocks | One block for each standing permission | No |
| Ended rows | Permissions that ended and why | Yes |
| Foot outcome | What the last take back did | Yes |

### Title and intro

- The title shows `Permissions` in bold Text.
- After a good read the title shows the active count in Faint at the right edge where it fits.
- No count shows before a good read.
- No count shows after a failed read.
- Secondary lines say `A permission skips a question. It does not check what the bot then does.`
- A blank row follows the intro lines.

### Read state

- After a failed read Error Red lines say `The permissions could not be read. Nothing here is proof that none stands.`
- A blank row and the old list can follow where a good read landed before the failure.
- While the first read has not landed and no failure stands Secondary lines say `Reading the permissions.`
- The page stops there while that reading line stands.
- Where no permission stands and the read did not fail a Text line reads `None. A question offers one when it can be skipped safely.`

### Block head

- Each standing permission has a block.
- A blank row parts the blocks.
- The picked block opens with a focus mark in bold Text.
- Other blocks open with two blanks.
- The head names the bot and its reach.
- Picked name words take bold.

### Reach

- A pass reads `every question`.
- A `share` place permission reads `share with <place>`.
- A `send` place permission reads `send to <place>`.
- A `post` place permission reads `post to <place>`.
- Any other place kind reads `only <place>`.
- A command permission with no target reads `this exact command`.
- Another permission reads `an older permission`.

### End fact

- A standing head puts its end fact at the right edge in Text.
- The fact reads `until <day>` where the end time parses.
- The fact reads `end not known` where the end time does not parse.
- Where head and fact do not fit together the head is cut with an ellipsis.
- The fact wraps four cells in under the head in that case.

### Block notes

- A pass adds the line `Pay, send, merge, deploy, secrets and questions without a yes still ask.` in Secondary four cells in.
- A place permission adds `You do not see the text first.` in Secondary four cells in.

### Command row

- A non-pass command permission with no target adds one cut row for its command four cells in.
- Plain pieces of the command draw in Secondary.
- Stale pieces of the command draw in Warning Amber.
- The command row ends with one blank and the ellipsis where more follows.

### Use row

- A use row draws in Secondary four cells in where a use count stands.
- No use row draws where no use count stands.
- The row reads `Not used yet` at zero uses.
- With no limit the count word is `time` for one use and `times` for more uses.
- With a limit the row reads `Used <n> of <most> times`.
- The row adds `, last <day>` where the last use time parses.

### Ask and picked block

- While the page asks about a block a Text row four cells in reads `Take this back? <bot> asks again next time.`
- While a take back waits for its answer a Text row four cells in reads `Taking it back.`
- The picked block stands on the selection band where the band draws.

### Ended permissions

- Ended permissions follow under a heading in Secondary.
- The heading reads `Ended`.
- Ended name words and the reason fact draw in Faint.
- A picked ended name takes bold.
- An ended permission leaves the page a day past its end time.
- At most five ended permissions stand.

### Why ended

- Reasons include `time was up`, `taken back` and `another checkout`.
- Other reasons read `used up`, `used <n> times` and `<bot> changed`.
- Others read `<bot> has full access`, `<bot> could change it here` and `ended`.

### Foot outcome

- Foot rows stand at the bottom while the last take back outcome stands.
- The first foot row opens with a done mark in Done Green after a take back that went through.
- It opens with a failed mark in Failed Dot after a failed take back.
- It opens with a failed mark in Failed Dot after a take back with no answer.
- Later foot rows stand two cells in.
- Foot words draw in Text.

### Foot words

- An asks again outcome reads `Taken back. <bot> asks again next time.`
- A reopened outcome reads `Taken back. 1 question is open again.`
- An at work outcome reads `Taken back. <bot> is already at work on it.` with `/stop ends the run.` as its second line.
- A failed outcome reads `It could not be taken back.` with `The list is read again.` as its second line.
- An unknown outcome reads `No answer came. It may be taken back.` with `The list is read again.` as its second line.

## States

| State | What changes |
|---|---|
| `listed` | The title shows `<n> active` at right. One block stands picked with its mark and bold name words |
| `empty` | The title shows `0 active` at the right edge. The none line draws in Text |
| `read failed` | When the first read fails the Error Red lines stand under the title and nothing else stands |
| `reading` | Before the first read lands one hint line says the permissions are being read |
| `ended` | Permissions that ended stand faint under an Ended heading below the standing blocks |
| `take-back ask` | When a take back is asked about its question stands inside the picked block |
| `taken back` | After a take back that went through a done mark foot row stands at the page bottom |
| `take-back failed` | After a take back that failed a failed mark foot row stands at the page bottom |

<!-- component-pages:state-pictures:start -->
### Each state

**listed**

![listed](states/listed.png)

**empty**

![empty](states/empty.png)

**read failed**

![read failed](states/read-failed.png)

**reading**

![reading](states/reading.png)

**ended**

![ended](states/ended.png)

**take-back ask**

![take-back ask](states/take-back-ask.png)

**taken back**

![taken back](states/taken-back.png)

**take-back failed**

![take-back failed](states/take-back-failed.png)
<!-- component-pages:state-pictures:end -->

## Behaviour

### Pick and window

- The window keeps the picked permission in view.
- The ask about a block stays in view while the page asks.
- The last row of a window that goes on counts the lines below.
- No count row stands for rows left out above the window.

### Truecolour and 256 colours

- Standing heads draw in Text.
- Ended heads and facts draw in Faint.
- Quiet lines draw in Secondary.
- A failed read draws in Error Red.
- The picked block stands on the selection band across the page width.

### At 16 colours

- No selection band draws at 16 colours.
- Picked name words take bold and reverse video at 16 colours.
- Quiet lines take dim weight at 16 colours.

### Mono

- Mono draws no colour.
- Mono draws no band.
- The title stays bold in mono.
- Picked name words stay bold and reversed in mono.
- Quiet lines stay dim in mono.
- Stale command pieces keep regular weight in mono.
- The foot signs keep their signs in mono.

### ASCII look

- No selection band draws with `--ascii`.
- The pick mark becomes `>` with `--ascii`.
- The separator becomes `-` with `--ascii`.
- The more lines arrow becomes `v` with `--ascii`.
- The cut mark becomes `...` with `--ascii`.
- The done sign becomes `+` with `--ascii`.
- The failed sign becomes `x` with `--ascii`.

## Keyboard and mouse

### Keyboard

- `Up` and `Down` move the pick by one permission. The pick stops at the ends.
- `Up` and `Down` also close the ask where the page asks about a permission.
- `x` asks to take the picked standing permission back.
- While the page asks `Enter` takes it back.
- While the page asks `Esc` keeps it.
- Where the page does not ask `Enter` opens the last use named in the record.

### Last use keys

- That use is the steps of the last run or the question it came from.
- Where that question no longer stands open `Enter` shows its bot.
- The footer names `Enter Last use` only where the page does not ask.
- The footer names it only where no take back waits and the picked permission names a last use.

### Footer and leaving keys

- The footer names `↑↓ Move` only where more than one permission is listed.
- The footer names `x` only where the page does not ask, no take back waits and the picked permission stands.
- `Ctrl+P` closes the page and opens the command menu.
- `Ctrl+N` and `Alt+N` open the next waiting question where one waits.
- `Ctrl+C` closes the page.
- `Esc` goes back where the page does not ask.

### Mouse

- The wheel moves the pick by one permission where the page does not ask.
- A click on a block picks that permission.
- A click on another block closes the ask.
- A click on a block clears the foot outcome.

## Properties

<!-- component-pages:properties:start -->
| Function | Takes | Gives | Meaning |
|---|---|---|---|
| `page_keys` | `state: &State` | `Option<PageKeys>` | The keys of the open page as they stand now, absent while neither page is open. A key that would do nothing is not named. |
| `page_rect` | `state: &State` | `Rect` | The rectangle both pages draw into: the body between the header and the footer, less its one page column at each side. |
| `permission_at` | `state: &State, column: u16, row: u16` | `Option<String>` | The permission drawn at one screen cell, by its id. |
| `draw` | `frame: &mut Frame, area: Rect, state: &State, look: &Look` | - | Draws the page of permissions into `area`, whatever stood there before. |
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
<details>
<summary><b>All 16 tokens</b></summary>

| Name | Value | Meaning |
|---|---|---|
| `glyphs.arrow_down` | `↓ / v` | An arrow pointing down. |
| `roles.hint` | `dim, dim at 16 colours and in mono` | A hint under a list or a prompt. |
| `roles.pane_title_focus` | `text, bold` | The title of the pane that holds the keys, drawn on its rule. |
| `roles.row_meta` | `faint` | A row's age and the muted second lines under it. |
| `roles.row` | `text` | A row of a list. |
| `roles.flag_failed` | `error` | The header's flag for a failed run. |
| `roles.group_heading` | `dim` | A heading over a group of rows. |
| `glyphs.ellipsis` | `… / ...` | The mark that stands for text cut short, which `clip` measures. |
| `roles.row_picked` | `bold, reversed at 16 colours and in mono` | The ink the words of the row the cursor is on take over their own weight, where no band marks the row: nothing on a sheet that bands it. |
| `glyphs.focus_mark` | `❯ / >` | The mark in front of the focused row. |
| `glyphs.separator` | `· / -` | The dot between two pieces of one line. |
| `roles.flag_stale` | `stale` | The header's warning that the readings are stale. |
| `glyphs.failed` | `× / x` | A run that failed. |
| `roles.mark_failed` | `failed_dot` | The mark for a run that failed. |
| `glyphs.done` | `✓ / +` | A run that finished. |
| `roles.mark_done` | `done` | The mark for a run that finished. |

</details>
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
### Pages

- [Permissions](../../../pages/permissions/README.md)

### Parts

- [Elsewhere page](../elsewhere-page/README.md)
- [Footer keys](../footer-keys/README.md)

### Other files

- Permissions file: `src/update/permissions.rs`
- Shared screens file: `src/screens/mod.rs`
<!-- component-pages:where-used:end -->

## Notes for engineers

- The page gives no way to give a permission.
