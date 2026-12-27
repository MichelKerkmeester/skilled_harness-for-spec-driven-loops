# Palette panel

The docked command menu that lists the commands for the place where it opens.

![Palette panel gallery](./palette-panel.png)

| Fact | Value |
|---|---|
| Layer | Organism |
| Kind | Single part |
| Rust module | `palette_panel` |
| Code | [`palette_panel.rs`](../../../../src/components/palette_panel.rs) |
| Follows | Own design |

## When to use it

### Use it for

- The command menu where it docks at the foot of the pane.
- Typing a filter that narrows the commands for this place.
- A second ask under the entries before a command sends.

### Use something else

- For the menu under the input of a conversation use [Slash list](../slash-list/README.md).
- To read the keys for the current place use [Help panel](../help-panel/README.md).

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Rule | One bold rule across the panel width | Yes |
| Title row | `Commands` and the count at the right edge | No |
| Filter line | A slash and the typed filter words | Yes |
| Entries | The matching commands or verb entries | No |
| Last command row | The real command of the chosen entry | Yes |

### Head

- The panel docks at the foot of the pane with one blank column at each edge.
- One bold rule in Frame Blue is the first row where the pane gives it a row.
- In a pane under six rows the rule has no row of its own.
- The title row has `Commands` in bold Text at the left.
- The count is in Faint at the right where room allows.
- The count reads like `1 of 3` and reads `0 of 0` with no match.

### Filter and refusal

- A blank row follows the title row. It goes away when the head has too few rows.
- The filter line shows a slash and the typed words in Text. It goes away when the head has too few rows.
- A refusal shows in Error Red under the filter line. It goes away when the head has too few rows.
- With no refusal that row stays blank.
- A filter with no match shows a row that reads `Nothing matches zzz.`
- The words after the slash in that row are the typed filter words.

### Entries

- Every entry reserves two cells at the left for the chosen mark.
- Other entries leave the two cells blank.
- The entry name is in Text.
- Names pad to one shared column for the entries in view.
- The column has at least two cells after the longest name in view.
- The column is at least nine cells wide.

### Entry words

- Letters matched by the first typed word are bold in the name.
- Words after the name are in Faint.
- Long detail ends with an ellipsis after its last whole word.
- An entry keeps its key whole at the end after a separator.
- A run entry detail starts with its state mark and one blank.
- A settled question keeps its mark in Secondary through `standing_mark`.

### Confirm and last row

- A blank row can come before confirm rows under the entries.
- In a low pane the entries give way to confirm rows first.
- The head then gives up its blank rows and then the filter line.
- The panel shows `Make the window taller.` in Text where the confirm rows cannot stand whole.
- The last row names the real command in Faint where the panel keeps a row for it.
- A long command keeps both ends and cuts the middle with an ellipsis.

## States

| State | What changes |
|---|---|
| `all` | The unfiltered list for this place. The first entry stands chosen |
| `filtered` | The filter line reads `/r`. Only matching entries stand and matched letters are bold |
| `no match` | The title count reads `0 of 0`. One row reads `Nothing matches zzz.` |
| `none armed` | No entry has a chosen mark or a band. Matched letters are still bold |
| `scrolled` | A short panel shows a window of entries ending on the last entry |
| `refusal` | After a refused ask command the refusal stands in Error Red under the filter line |
| `make the window taller` | In a panel too short for its confirm line the words ask for a taller window in their place |
| `short head` | In a low panel with a confirm line the title stands alone over the confirm rows |
| `run entries` | When the shown bot has runs its menu names each run by age with a standing mark before its words |

<!-- component-pages:state-pictures:start -->
### Each state

**all**

![all](states/all.png)

**filtered**

![filtered](states/filtered.png)

**no match**

![no match](states/no-match.png)

**none armed**

![none armed](states/none-armed.png)

**scrolled**

![scrolled](states/scrolled.png)

**refusal**

![refusal](states/refusal.png)

**make the window taller**

![make the window taller](states/make-the-window-taller.png)

**short head**

![short head](states/short-head.png)

**run entries**

![run entries](states/run-entries.png)
<!-- component-pages:state-pictures:end -->

## Behaviour

### Arming

- A match inside a word arms no row by itself.
- `Enter` runs nothing until an arrow arms a row.
- The first arrow arms the first entry when no entry is armed.
- Typing in the filter sends the selection back to the first entry.
- A refusal clears when the filter changes.

### Looks by terminal

- Truecolour and 256 colours draw the rule in bold Frame Blue.
- The chosen entry stands on a band across the whole panel width there.
- At 16 colours no band stands under the chosen entry.
- At 16 colours the title is bold and reversed.
- Matched letters are also bold and reversed at 16 colours.
- Mono draws no colour and no band.
- In mono the rule and the chosen mark stay bold.

### ASCII look

- The rule and the separator are `-` with `--ascii`.
- Cut text takes `...` with `--ascii`.
- Run marks take `!` for needs you and `*` for working with `--ascii`.
- Run marks take `o` for scheduled and `+` for done with `--ascii`.
- Run marks take `-` for stopped and `x` for failed with `--ascii`.
- Run marks take `r` for recurring and `?` for unknown with `--ascii`.

## Keyboard and mouse

### Keyboard

- `Ctrl+P` opens the menu.
- A slash opens the menu where it does not start typed text.
- Printable keys type into the filter.
- The first line of a paste types into the filter outside confirm rows.
- `Backspace` deletes the last filter character.

### Moving and running

- `Up` and `Down` move the chosen entry.
- `Enter` runs the chosen entry where one is armed.
- `Esc` closes the menu outside confirm rows.
- `Ctrl+C` closes the menu with or without a confirm question.

### Confirm keys

- `Enter` sends the confirm question where the confirm rows stand whole.
- `Esc` goes back to the entry list while a confirm question stands.

### Mouse

- A click on an entry chooses it and runs it outside confirm rows.
- A click outside the panel closes the menu outside confirm rows.
- The wheel arms the first entry or moves the chosen entry by one row outside confirm rows.

## Properties

<!-- component-pages:properties:start -->
| Function | Takes | Gives | Meaning |
|---|---|---|---|
| `draw_palette` | `frame: &mut Frame, body: Rect, state: &State, look: &Look` | - | Draws the command menu at the bottom of the main pane, as tall as its own content. |
| `run_name` | `command: &Command, age: &str` | `String` | The name of an entry for one run: what it opens and the age that tells the run from the others. |
| `entry_line` | `look: &Look, entry: &MenuEntry, past: Option<&(String, RunStanding)>, marked: bool, columns: usize, needle: &str, width: usize` | `Line<'static>` | One entry: the mark the selected row opens with, its verb padded to the sheet's column so every command starts in the same one, and the command the verb runs, muted. |
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
| Name | Value | Meaning |
|---|---|---|
| `roles.row` | `text` | A row of a list. |
| `roles.flag_failed` | `error` | The header's flag for a failed run. |
| `spacing.palette_name` | `9` | The columns a palette entry's name takes. |
| `glyphs.ellipsis` | `… / ...` | The mark that stands for text cut short, which `clip` measures. |
| `roles.row_meta` | `faint` | A row's age and the muted second lines under it. |
| `roles.row_picked` | `bold, reversed at 16 colours and in mono` | The ink the words of the row the cursor is on take over their own weight, where no band marks the row: nothing on a sheet that bands it. |
| `glyphs.separator` | `· / -` | The dot between two pieces of one line. |
| `roles.row_selected` | `bold, reversed at 16 colours and in mono` | The row the cursor is on, which patches the row it lies over. |
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
### Pages

- [Command menu](../../../pages/command-menu/README.md)

### Parts

- [Slash list](../slash-list/README.md)

### Other files

- Shared screens file: `src/screens/mod.rs`
<!-- component-pages:where-used:end -->

## Notes for engineers

- A verb entry raises confirm rows instead of running at once.
- A pass entry for a read question raises confirm rows.
- A pass entry for an unread question opens its question card.
- The name column grows only to names in view.
