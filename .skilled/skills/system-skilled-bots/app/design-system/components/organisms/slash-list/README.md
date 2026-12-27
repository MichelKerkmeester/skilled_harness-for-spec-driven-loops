# Slash list

The matching commands under the input while the slash words narrow the command menu.

![Slash list gallery](./slash-list.png)

| Fact | Value |
|---|---|
| Layer | Organism |
| Kind | Single part |
| Rust module | `slash_list` |
| Code | [`slash_list.rs`](../../../../src/components/slash_list.rs) |
| Follows | Own design |

## When to use it

### Use it for

- The command menu where it rides under the input on a conversation page.
- Narrowing the commands with the typed slash words.
- A confirm question whole under the input before a command sends.

### Use something else

- On any other screen use [Palette panel](../palette-panel/README.md).
- To read the keys for the current place use [Help panel](../help-panel/README.md).

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Entry rows | The matching commands around the chosen one | No |
| Mark slot | The arrow on the chosen row | No |
| Count row | The chosen position over total matches | Yes |
| No-match row | That no command fits the filter | Yes |
| Confirm rows | The confirm question whole or nothing | Yes |

### Place and lead

- The list rides between the lower rule of the input and the two footer lines.
- Entry rows start with three blanks at 40 columns or more.
- Entry rows start with no blanks below 40 columns.
- The count row starts with the same lead blanks.
- The no-match row starts with the same lead blanks.
- Confirm rows start at the first column with no lead blanks.

### Entry rows

- Each entry row has a two-cell mark slot after the lead.
- The chosen row has an arrow and one blank in that slot.
- Every other entry row has two blanks in that slot.
- Names pad to one shared column for the entries in view.
- The column fits the longest shown name plus two blanks.
- The column holds nine cells at least.

### Entry words

- Letters matched by the first typed word are bold in the name.
- Detail words follow the name in Faint.
- An entry keeps any key whole at its end after a separator.
- Detail words give way before that key does.
- A run entry name is its age with `run` in front.
- An older-steps entry name is its age with `steps` in front.
- A run state mark follows the name padding and stands before the detail words.

### Count and confirm

- A count row follows the entries where more commands match than rows stand and a spare row stands after them.
- It reads as the chosen position over total matches.
- It starts after the lead and two blanks so it aligns under the names.
- A confirm question takes its rows whole or draws nothing at all.
- At most five entry rows draw around the chosen row.

## States

| State | What changes |
|---|---|
| `first chosen` | Five rows stand with the arrow on the first row and a count row follows |
| `later chosen` | Five rows stand with the arrow on the third row and a count row follows |
| `narrowed` | Rows match the typed `r`. The arrow stands on the first row and matched letters are bold |
| `no match` | One row shows `Nothing matches zzz.` after the lead blanks |
| `confirm question` | The confirm words stand whole at the first column in place of the entries while a command waits to send |
| `no row armed` | No arrow stands on any row while the filter matches only inside a word and no arrow has armed one |
| `run entries` | Run names by age with a state mark before the detail stand in the list when the timeline lists runs |
| `short window` | Fewer entry rows stand when a short window leaves only a few rows for the list |

<!-- component-pages:state-pictures:start -->
### Each state

**first chosen**

![first chosen](states/first-chosen.png)

**later chosen**

![later chosen](states/later-chosen.png)

**narrowed**

![narrowed](states/narrowed.png)

**no match**

![no match](states/no-match.png)

**confirm question**

![confirm question](states/confirm-question.png)

**no row armed**

![no row armed](states/no-row-armed.png)

**run entries**

![run entries](states/run-entries.png)

**short window**

![short window](states/short-window.png)
<!-- component-pages:state-pictures:end -->

## Behaviour

### Window

- A short window draws fewer rows and keeps one transcript row.
- A window that leaves no row draws no list at all.
- The chosen row stays in view inside the window.
- The first arrow arms the first entry where no row is armed.
- No count row stands where all matches fit in the window.
- No count row stands while a confirm question holds the list.

### Looks by terminal

- Truecolour and 256 colours draw names in Text.
- Details and the count draw in Faint there.
- Matched letters are bold in Text there.
- The words on the chosen row are bold there.
- Their cells take the selection fill there and the chosen row wears an arrow.
- No fill draws at 16 colours or in mono.

### Picked row by look

- At 16 colours the words on the chosen row are bold in reversed video.
- In mono the words on the chosen row are bold in reversed video.
- In mono matched letters stay bold.
- No band is painted under these rows in any look.

### ASCII look

- The arrow is `>` with `--ascii`.
- The separator is `-` with `--ascii`.
- Cut detail ends on `...` with `--ascii`.
- No fill draws with `--ascii` and the chosen row stays bold.

## Keyboard and mouse

### Opening and typing

- A slash with an empty draft opens the menu.
- `Ctrl+P` opens the menu.
- Printable letters narrow the filter while no confirm question stands.
- `Backspace` deletes a filter character while no confirm question stands.

### Moving and sending

- `Up` and `Down` move the choice while no confirm question stands.
- `Enter` runs the chosen command where a row is armed and no confirm question stands. It runs nothing where the window leaves the list no row.
- `Enter` sends the confirm question while a confirm question stands.
- `Esc` closes the menu while no confirm question stands.
- `Esc` steps back to the list while a confirm question stands.

### Mouse

- A click on an entry row starts that entry through its confirm question where one waits.
- A click outside the list closes the menu or steps back from a confirm question.
- A click on the count row names no command.
- A click on the no-match row names no command.
- A click on a confirm row names no command.
- The wheel arms the first entry or moves the chosen entry by one row.
- The wheel does nothing while a confirm question stands.

## Properties

<!-- component-pages:properties:start -->
| Function | Takes | Gives | Meaning |
|---|---|---|---|
| `rows` | `state: &State, look: &Look, width: usize` | `Vec<Line<'static>>` | The list's rows as drawn: up to five matching commands around the selection, the count row where more commands match than stand, the no-match row when the filter matches nothing, or the confirm text when one waits, whole or not at all. |
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
| Name | Value | Meaning |
|---|---|---|
| `spacing.palette_name` | `9` | The columns a palette entry's name takes. |
| `roles.row` | `text` | A row of a list. |
| `glyphs.arrow_to` | - | An arrow pointing at a result. |
| `roles.row_picked` | `bold, reversed at 16 colours and in mono` | The ink the words of the row the cursor is on take over their own weight, where no band marks the row: nothing on a sheet that bands it. |
| `roles.row_meta` | `faint` | A row's age and the muted second lines under it. |
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
### Pages

- [Command menu](../../../pages/command-menu/README.md): `src/update/shell.rs`
- [Conversation](../../../pages/conversation/README.md): `src/layout/chat.rs`

### Parts

- [Composer](../composer/README.md)

### Other files

- Palette file: `src/layout/palette.rs`
- Shared screens file: `src/screens/mod.rs`
<!-- component-pages:where-used:end -->

## Notes for engineers

- Entry rows reuse the palette panel entry drawing.
- The two lists therefore align their words the same way.
- The chosen row wears the arrow itself in the reserved mark cell.
- No band is painted under these rows.
