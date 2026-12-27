# Palette confirm

The confirm rows under the command menu entries in the palette panel.

![Palette confirm gallery](./palette-confirm.png)

| Fact | Value |
|---|---|
| Layer | Molecule |
| Kind | Single part |
| Rust module | `palette_confirm` |
| Code | [`palette_confirm.rs`](../../../../src/components/palette_confirm.rs) |

## When to use it

### Use it for

- A verb that waits for a second `Enter` under menu entries.
- A no questions pass that waits under menu entries.
- The taller window words where a confirm line cannot stand whole.

### Use something else

- For a confirm under the input on a conversation use [Slash list](../../organisms/slash-list/README.md).
- For the menu entries use [Palette panel](../../organisms/palette-panel/README.md).

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Supplied rows | Words taken whole from the menu layout | No |

- This part has no panel of its own.
- This part has no rule or title of its own.
- These rows add no blank row and no mark.

## States

| State | What changes |
|---|---|
| `in the palette` | Confirm rows stand under the entries. One blank row stands before them where the pane holds it |
| `taller` | When a confirm line cannot stand whole the words ask for a taller window instead |
| `wrapped` | At a narrow width the confirm words wrap over several rows so the command reads whole |

<!-- component-pages:state-pictures:start -->
### Each state

**in the palette**

![in the palette](states/in-the-palette.png)

**taller**

![taller](states/taller.png)

**wrapped**

![wrapped](states/wrapped.png)
<!-- component-pages:state-pictures:end -->

## Behaviour

### Supplied text

- The caller supplies the text whole with its label included.
- The rows split the text at each line break.
- Each supplied part wraps to the caller width.
- Every row takes the one style the caller sets.

### Verb and pass forms

- A verb form names the verb and the bot on its first row.
- The verb form says what the verb does on that row.
- The next supplied row puts the real command two cells in.
- A pass form puts the question on its first supplied row.
- The next supplied row names one hour as its length.
- That row names twenty times at most as its limit.
- Where the pane cannot hold the confirm line whole, the taller form supplies `Make the window taller.`

### Looks by terminal

- Truecolour and 256 colours: rows take the caller style in Text.
- 16 colours: rows take the caller style in the terminal's own text colour.
- Mono: rows take the caller style with no colour.
- `--ascii`: these rows have no sign from the glyph table.

## Keyboard and mouse

### Keyboard

- A second `Enter` sends the verb or the pass where the whole confirm line stands.
- `Esc` steps back to the entry list and clears the confirm or the pass.
- `Ctrl+C` closes the menu.

### Mouse

- A click outside the panel steps back to the entry list.
- The rows themselves take no click.

## Properties

<!-- component-pages:properties:start -->
| Function | Takes | Gives | Meaning |
|---|---|---|---|
| `text_lines` | `text: &str, width: usize, style: Style` | `Vec<Line<'static>>` | A confirm line's rows at one width, wrapped so the command it names is read whole before the next key acts on it. The text comes whole, its label included, from the menu's layout. |
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
No roles or glyphs or spacing values were found in the part file.
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
### Pages

- [Command menu](../../../pages/command-menu/README.md)

### Parts

- [Palette panel](../../organisms/palette-panel/README.md)
<!-- component-pages:where-used:end -->

## Notes for engineers

- `text_lines` wraps each supplied part at the given width.
- The style comes whole from the caller for every row.
