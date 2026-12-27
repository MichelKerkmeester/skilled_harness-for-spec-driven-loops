# Sizes and widths

Which widths and heights change the drawing and what gives way first.

## In short

- Sizes live in `metrics.rs` where keys read them too.
- Sizes live in the sheet where only drawing reads them.
- Below 24 columns or 8 rows the too small line draws.
- A narrow row drops words and keys in a set order.
- One layout draws the conversation at every width.

## Breakpoints

| Width or height | What changes |
|---|---|
| Under 24 columns or 8 rows | The too small line draws |
| Under 40 columns | The header drops words past the first count |
| Under 60 columns | Narrow forms draw in place of wide forms |
| Under 80 columns | An open question takes the whole body |
| From 100 columns | The live view keeps the header line and its rules |
| From 24 rows | A pane title stands on a row of its own |

- 60 columns is the narrow step for the whole screen.
- 80 columns is the step for a question beside the page.
- 100 columns is the step for the live view header.
- 24 rows is the step for a pane title row.
- A short frame sets the pane title on its rule.

## What gives way first

### Header

- The header gives up `BOTS` when the brand cannot fit.
- Under 40 columns only the first count stands on the header line.

### Footer keys

- The footer drops arrow hints before it shortens words.
- The footer shortens each hint before it drops a key.
- The footer drops keys from the last one backwards.
- The first key and `Esc` stay at every width.
- `Esc` can stand alone when its word cannot fit.
- The mode chip goes when those two cannot fit beside it.

### Menu

- A menu gives its entries to the confirm line first.

### In the live view

- Under 60 columns the clock column goes.
- Under 60 columns a path shows its file name alone.
- From 24 rows a tool stands in a box.
- The box ground draws only at 256 colours and in truecolour.
- From 36 rows blank rows open and close a grounded box.
- From 48 rows a blank row parts the output from within a grounded box.

## Rows that stand still

- The header line takes the first row where it draws.
- The footer keys take the last row where they draw.
- The body takes every row between those two bands.
- On a framed screen one page column stands at each side of the body.
- The composer grows to 30 percent of the rows at most.
- On a short screen it may still grow to five rows.
- Fixed rows above the input never scroll away.

## Related

- [Constraints](constraints.md)
- [Tokens](tokens.md)
- [Too small](../components/atoms/too-small/README.md)
- [Key fit](../components/atoms/key-fit/README.md)
