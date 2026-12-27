# Too small

The one line for a terminal below the size the shell can draw.

![Too small gallery](./too-small.png)

| Fact | Value |
|---|---|
| Layer | Atom |
| Kind | Single part |
| Rust module | `too_small` |
| Code | [`too_small.rs`](../../../../src/components/too_small.rs) |
| Follows | Own design |

## When to use it

### Use it for

- A terminal below the floor the shell needs.
- A window the reader must resize before work can start.

### Use something else

- At 24 columns and 8 rows or more use the normal screen.
- For the size tables use [Sizes page](../../tokens/metrics/README.md).

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Line | One line on the first row | No |

- No mark opens the line.
- The words draw in Text at regular weight.
- No fill stands behind the words.
- The area clips the line at its width.

## Sizes

- The floor is a width under 24 columns.
- The floor is also a height under 8 rows.
- The shell draws the normal screen at that size and larger.

## States

| State | What changes |
|---|---|
| `one` | One line on the first row. It reads `Too small · Ctrl+D Exit` in this frame |
| `full sizes` | One line names the current size and the needed size and the exit key |
| `exit key alone` | Only `Ctrl+D Exit` stands where the other words no longer fit |

<!-- component-pages:state-pictures:start -->
### Each state

**one**

![one](states/one.png)

**full sizes**

![full sizes](states/full-sizes.png)

**exit key alone**

![exit key alone](states/exit-key-alone.png)
<!-- component-pages:state-pictures:end -->

## Behaviour

### Line forms

- The full line reads `Too small <cols>x<rows> · needs 24x8 · Ctrl+D Exit`.
- The first size is the size the terminal has.
- The needed size is 24x8.
- The short line reads `Too small · Ctrl+D Exit` where the full line does not fit.
- The shortest line is `Ctrl+D Exit` where the short line does not fit.

### Looks by terminal

- Truecolour and 256 colours draw the words in Text.
- At 16 colours the words take the terminal own text colour.
- Mono draws no colour.
- The words stay regular weight in mono.
- With `--ascii` the separator is `-`.
- Other words stay as they are with `--ascii`.

## Keyboard and mouse

### Keyboard

- `Ctrl+D` leaves the app in one press on this screen.
- `Ctrl+C` does nothing on this screen.

### Mouse

- None. No click acts on the line.

## Properties

<!-- component-pages:properties:start -->
| Function | Takes | Gives | Meaning |
|---|---|---|---|
| `line` | `cols: u16, rows: u16, look: &Look` | `String` | The one line the shell draws below the floor: the size the terminal has, the size the screen needs and the key that leaves it. |
| `draw` | `frame: &mut Frame, area: Rect, look: &Look` | - | Draws the one line on the first row of an area too small to hold the shell. |
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
| Name | Value | Meaning |
|---|---|---|
| `glyphs.separator` | `· / -` | The dot between two pieces of one line. |
| `roles.note` | `text` | A note beside the shell. |
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
### Pages

- [Too small](../../../pages/too-small/README.md)

### Other files

- Shared screens file: `src/screens/mod.rs`
<!-- component-pages:where-used:end -->

## Notes for engineers

- Resize to at least 24 columns and 8 rows for the normal screen.
- The full line names how far to resize rather than only that the window is short.
