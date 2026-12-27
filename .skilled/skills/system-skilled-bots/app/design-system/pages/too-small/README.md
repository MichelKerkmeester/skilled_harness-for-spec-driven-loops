# Too small

The one line for a terminal below the size the shell can draw.

![Too small](./screenshots/too-small.png)

| Fact | Value |
|---|---|
| Opens from | After the first resize, a width under 24 columns or a height under 8 rows |
| Main code | [`mod.rs`](../../../src/screens/mod.rs) |
| Drawing | [`too_small.rs`](../../../src/components/too_small.rs) |
| Floor sizes | [`metrics.rs`](../../../src/style/metrics.rs) |
| Keys | [`keys/shell.rs`](../../../src/keys/shell.rs) |

## What you can do

- Read the size of the terminal where the full line fits.
- Read the size the screen needs where the full line fits.
- Leave the app with `Ctrl+D`.

## Layout

| Area | Holds | Built from |
|---|---|---|
| Line | One line on the first row in Text | [Too small](../../components/atoms/too-small/README.md) |
| Rest of frame | Blank rows. The shell draws nothing else. | [Too small](../../components/atoms/too-small/README.md) |

## Terminal width

| Width | What changes |
|---|---|
| 24 columns or more with 8 rows or more | The normal shell draws in place of this line. |
| Full line fits in the width | The line names both sizes plus `Ctrl+D Exit`. |
| Full line does not fit but the short line fits | The line reads `Too small` plus `Ctrl+D Exit`. |
| Short line does not fit | The line reads `Ctrl+D Exit` alone. The frame clips it where needed. |
| Height under 8 rows | This line draws at every width. Its form still follows the width. |

## States

| State | What shows | Picture |
|---|---|---|
| `one` | One line stands on the first row. | [View](./screenshots/too-small.png) |
| Full line | The line names the size, the floor and the exit key on a wide but short terminal. | [View](./screenshots/too-small-full-line.png) |
| Exit key alone | Only the exit key stands where the words no longer fit. | [View](./screenshots/too-small-exit-alone.png) |
| Blank before first resize | The whole frame stays blank before the first resize arrives. | [View](./screenshots/too-small-blank.png) |

## Rules

### Shape

- The floor is 24 columns by 8 rows.
- After a size arrives, below the floor the shell draws one line only.
- A size before the first resize draws no line at all.
- The first size on the full line is the terminal size.
- The second size on the full line is the floor size.
- The separator comes from the glyph table.

### Colours and signs

- The line draws in Text at regular weight.
- No fill draws behind the line.
- No mark opens the line.

## Keyboard and mouse

### Keyboard

- `Ctrl+D` leaves the app in one press.
- No other key acts on this screen.

### Mouse

- The wheel moves nothing while the terminal is too small.

## Change this page

- Words: [`change-words.md`](../../../../skilled-bot-status/references/design-system/change-words.md)
- Picture: [`change-a-picture.md`](../../../../skilled-bot-status/references/design-system/change-a-picture.md)
