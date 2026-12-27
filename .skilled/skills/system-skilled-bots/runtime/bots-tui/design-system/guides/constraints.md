# Constraints

What a terminal allows and what the screen gives up first when room runs out.

## In short

- The reader's terminal owns the font and the cell size.
- Colour depth comes from the terminal and not from the app.
- Mono and ASCII keep every meaning without colour or new signs.
- The screen draws nothing useful below the size floor.
- Motion is only the working marks and the polls behind them.

## Terminals own the face

- The app sets no font and no font size.
- One cell holds one sign at most.
- A wide character is cut whole and never split across cells.
- The reader's own palette decides the 16 colour words.
- The terminal background stays the ground of the page.

## Colour depth

- Truecolour comes from `COLORTERM` set to `truecolor` or to `24bit`.
- The 256 colour table comes from a `TERM` that holds `256color`.
- Every other terminal takes the 16 colour words.
- No ink draws in the cyan or magenta slot at 16 colours.
- A fill draws only at 256 colours and at truecolour.
- The 16 colour tier and mono draw a picked row in reverse video.

## Mono and ASCII

### How mono starts

- `NO_COLOR` with a value asks for mono.
- `TERM` set to `dumb` asks for mono.
- Stdout that is not a terminal asks for mono.
- `--mono` asks for mono.
- `--mono` wins over the theme name.

### What mono and ASCII draw

- Mono drops every colour.
- Mono drops every fill.
- Mono keeps glyphs, rules and weights.
- `--ascii` swaps each sign for its plain stand-in.
- A last pass swaps any sign that still is not ASCII.

### Web links

- A link pair draws only on a named terminal that reads it.
- The pair never draws in mono or with `--ascii`.
- Only `http` and `https` runs get a pair.
- Every other scheme reads as plain text.

### Nerd Font signs

- `--nerd-font` is the only switch for icon signs.
- The app never detects the font on its own.
- No frame draws an icon sign today.
- An ASCII frame draws the plain stand-in in all cases.

## Size floor

- The narrowest drawn frame is 24 columns wide.
- The shortest drawn frame is 8 rows tall.
- Below that floor the too small part draws one line.
- `Ctrl+D` exits from that line.
- No key acts on a frame below the floor apart from exit.

## Motion

- The working line star steps every 250 ms.
- A run at work in a list draws `◐`.
- That mark does not move.
- `--no-motion` holds the star still.
- `BOTS_NO_MOTION=1` does the same thing.

### A still frame

- A still frame keeps the first star frame.
- In ASCII the star stand-in is `*` at every step.

### Polls

- A key brings the faster poll back.
- A landed send brings the faster poll back.

## Related

- [Sizes and widths](sizes-and-widths.md)
- [Icons](icons.md)
- [Tokens](tokens.md)
- [Too small](../components/atoms/too-small/README.md)
