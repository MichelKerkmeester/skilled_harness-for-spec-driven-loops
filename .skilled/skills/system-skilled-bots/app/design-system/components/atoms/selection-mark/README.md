# Selection mark

The reversed video on the cells a pointer selection covers.

![Selection mark gallery](./selection-mark.png)

| Fact | Value |
|---|---|
| Layer | Atom |
| Kind | Single part |
| Rust module | `selection_mark` |
| Code | [`selection_mark.rs`](../../../../src/components/selection_mark.rs) |
| Follows | Own design |

## When to use it

### Use it for

- Cells a pointer drag covers in body text.
- The word a double click selects.
- The row text a triple click selects.

### Use something else

- For the row a key chose in a list use the picked row band.
- For a button the pointer presses use [Button look](../button-look/README.md).

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Covered cells | Cells the selection covers in its region | No |

- The part patches each covered cell inside its region. It leaves every other cell alone.
- Covered cells keep the glyph, ink and ground they already draw. The part lays no fill of its own.
- The region stops at the screen edge.
- In the app the selection stays in the body text. It does not cover a pane rule or the side gap.

## States

| State | What changes |
|---|---|
| `two rows` | The tail of the first row is reversed. The head of the next row is reversed |

<!-- component-pages:state-pictures:start -->
### Each state

**two rows**

![two rows](states/two-rows.png)
<!-- component-pages:state-pictures:end -->

## Behaviour

### Covered cells

- Reverse video alone marks the covered cells.
- The terminal swaps ink and ground where those cells stand.
- A drag that starts on a button selects nothing.

### Looks by terminal

- Truecolour and 256 colours draw covered cells in reverse video.
- At 16 colours covered cells draw in reverse video.
- Mono draws covered cells in reverse video with no colour.
- With `--ascii` covered cells draw in reverse video.
- Stand-in glyphs under the mark stay as the rows draw them.

## Keyboard and mouse

### Keyboard

- `Ctrl+Shift+C` copies the current selection again.
- The terminal must report Ctrl+Shift apart from Ctrl+C for this key.

### Mouse

- With mouse capture on, a drag in body text selects cells from the press point to the pointer.
- A release copies the selected text.
- A selection of blanks only copies nothing.
- A double click selects the word or path or link under the pointer. It drops trailing sentence punctuation from the end.
- A triple click selects from the first to the last drawn cell on the row under the pointer.

## Properties

<!-- component-pages:properties:start -->
| Function | Takes | Gives | Meaning |
|---|---|---|---|
| `draw` | `frame: &mut Frame, region: Rect, covers: impl Fn(u16, u16) -> bool, look: &Look` | - | Patches each cell of the region the selection covers with the selection role, so the text under it keeps its glyphs and its ink and only gains the mark. |
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
| Name | Value | Meaning |
|---|---|---|
| `roles.selection` | `reversed` | The cells an in-app text selection covers, which patches the cells it lies over. |
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
### Other files

- Shared screens file: `src/screens/mod.rs`
<!-- component-pages:where-used:end -->

## Notes for engineers

- Use this mark only for cells the pointer selected.
- The shell patches the selection over whatever the cells already draw.
