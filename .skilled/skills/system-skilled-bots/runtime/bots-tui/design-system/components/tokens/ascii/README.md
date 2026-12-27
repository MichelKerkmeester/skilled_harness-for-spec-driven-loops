# Plain signs

The last ASCII pass gives each non-ASCII drawn sign a plain stand-in.

| Fact | Value |
|---|---|
| Layer | Tokens |
| Rust module | `style::ascii` |
| Code | [`ascii.rs`](../../../../src/style/ascii.rs) |

## When to use it

- To know what an ASCII frame draws for a sign a part did not choose.
- To change the stand-in one sign takes in an ASCII frame.
- To check that no byte at or above 0x80 reaches an ASCII screen.

## What it holds

### The pass

| Name | Use it for |
|---|---|
| `ascii_symbol` | The ASCII fallback for one drawn cell symbol |

- It returns `None` when the symbol is already ASCII.
- It returns a stand-in otherwise.
- Every fallback is itself ASCII.
- One pass over the frame is enough for that reason.

### Signs by group

| Signs | Use it for |
|---|---|
| Separator and ellipsis | `·` becomes `-`. The cut mark becomes `.` |
| Arrows up or right | The up arrow becomes `^`. Right and prompt marks become `>` |
| Arrows down or left | The down arrow becomes `v`. The left arrow and `‹` become `<` |
| State marks | Working `*`, scheduled `o`, done `+`, failed `x` and stopped `-`. The ballot mark also becomes `x`. Recurring and unknown become `?` |
| Reply marks | The reply dot becomes `=`. The heavy star becomes `~`. The small circle becomes `.` |
| Bullets | `◦` and `•` become `-` |
| Other marks | `⎿` and `↪` become `\` |
| Rules and boxes | A rule becomes `-`. A side rule becomes `\|`. A corner or junction becomes `+`. A dashed rule becomes `-` |
| Quotes | Curly quotes become `"` |
| Fold marks | A closed fold becomes `+`. An open fold becomes `-` |
| Command join | `⏎` becomes the semicolon character |
| Other box signs | Any other one-cell box sign becomes `+` |
| All other signs | Any other sign becomes `?` |

## Rules

- Per-site choices pick the glyphs they know first.
- This pass maps whatever is left.
- A border or a payload cannot put a high byte on the screen through it.
- Meaning signs keep their meaning here.
- A fold mark in one cell keeps only its sign.

## Change it safely

1. Change the match arm in `ascii.rs` for the sign.
2. Keep the fallback itself ASCII.
3. Run the tests of `ascii.rs` through cargo from the repository root.
4. Draw the changed pictures before you commit them.
