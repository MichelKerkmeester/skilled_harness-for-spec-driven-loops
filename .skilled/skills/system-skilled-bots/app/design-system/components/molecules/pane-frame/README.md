# Pane frame

The frame of one pane with its title and lines and optional input.

![Pane frame gallery](./pane-frame.png)

| Fact | Value |
|---|---|
| Layer | Molecule |
| Kind | Frame other parts fill |
| Rust module | `pane_frame` |
| Code | [`pane_frame.rs`](../../../../src/components/pane_frame.rs) |

## When to use it

### Use it for

- One pane with a title and body lines.
- One pane with an optional input at its foot.
- The rules over and under the body of a framed pane.

### Use something else

- For only rules and a title use [Rule](../../atoms/rule/README.md).
- For a docked panel use [Panel](../panel/README.md).

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Top rule | A rule across the full width | Yes |
| Title | The pane title on or over the top rule | Yes |
| Body lines | The lines inside the frame | No |
| Input rows | Composer rows at the foot | Yes |
| Input edges | One edge over the input and one under it | Yes |
| Bottom rule | A rule across the full width | Yes |

- The frame clears the whole pane rectangle first.
- No side rule stands in this frame.
- Body lines use every column of the pane.

## Sizes

- Below three rows no rule stands.
- From three rows the top and bottom rules stand.
- From 24 rows on a framed screen the title stands on its own row.
- A rule stands under the title row where the pane is over three rows.

## States

| State | What changes |
|---|---|
| `narrow` | Focused pane at 80 by 10. Four body lines. One input row between two edge rows |
| `wide chat` | Focused pane at 120 by 10. Two body lines. No input stands in the pane |
| `open chat` | Open pane at 80 by 22 with no title. Failed run and question over the input |
| `file list` | Open pane at 80 by 22 with no title. Chosen `notes.md` after the focus mark |
| `unfocused` | The rule and title draw quiet while another place holds the keys |
| `title row` | The title stands on its own row with a rule under it |
| `title row alone` | The title stands on its own row with no rule under it |
| `picked row` | The selection fill runs to both edges behind a short picked line |
| `bare input` | The input row stands at the foot with no edge row over or under it |
| `too short` | No rule stands and the body lines start on the first row |

<!-- component-pages:state-pictures:start -->
### Each state

**narrow**

![narrow](states/narrow.png)

**wide chat**

![wide chat](states/wide-chat.png)

**open chat**

![open chat](states/open-chat.png)

**file list**

![file list](states/file-list.png)

**unfocused**

![unfocused](states/unfocused.png)

**title row**

![title row](states/title-row.png)

**title row alone**

![title row alone](states/title-row-alone.png)

**picked row**

![picked row](states/picked-row.png)

**bare input**

![bare input](states/bare-input.png)

**too short**

![too short](states/too-short.png)
<!-- component-pages:state-pictures:end -->

## Behaviour

### Rules and title

- In the short form an empty title leaves the top rule whole.
- The short form sets the title on the top rule.
- The short form title starts at the pane's first column. One blank cell stands after it before the rule starts again.
- The tall form gives the title the first row alone. An empty title leaves that row blank.
- The rules stand in Rule.
- The focused title stands bold in Text.
- The quiet title stands in Secondary.

### Body lines

- Body lines keep every row over the input rows.
- A picked body row takes the selection fill across the pane.
- Web links in body lines take link wrapping where the terminal supports links and the look is not mono or ASCII.
- The visible words of a link keep colour and weight.

### Input rows

- An input edge stands only where the caller gives one.
- The bottom edge stands only where a top edge stands and the framed edges fit.
- Input rows that do not fit lose rows at the top.
- The caret row stays in view after that loss.

### Looks in colour

- Truecolour and 256 colours: rules stand in Rule.
- Truecolour and 256 colours: the focused title is bold in Text.
- Truecolour and 256 colours: the quiet title stands in Secondary.
- 16 colours: inks take the nearest palette colour.
- 16 colours: the focused title stays bold with dim rules.
- 16 colours: no fill stands behind a picked row.

### Looks in mono and ASCII

- Mono: no colour draws. The focused title stays bold.
- `--ascii`: the rule sign is `-` and the cut mark is `...`.

## Keyboard and mouse

### Keyboard

- None. No key acts on the frame itself.

### Mouse

- None on the frame itself.
- A caller reads a click in the body with `row_at`.
- A modified click on a web link opens an `http` or `https` link.

## Properties

<!-- component-pages:properties:start -->
| Function | Takes | Gives | Meaning |
|---|---|---|---|
| `rows_under` | `&self` | `usize` | The rows the composer takes under its own text rows where it draws its frame: the bottom edge. The keys live on the screen's one hint bar, so no status line stands under it. |
| `list_rect` | `area: Rect, titled: bool` | `Rect` | The rectangle a body's list lines are painted into, the first line on its first row. |
| `body_lines_rect` | `area: Rect, titled: bool, conversation: bool, under: u16` | `Rect` | The rectangle a page's body lines are drawn in: a conversation draws them from the first row of `area`, every other screen from the list rect inside the pane's rules, and in both cases the composer stands at the foot, so its `under` rows are left out. The draw, the click reading and the copy all read this one rectangle, so a click lands on the row the eye sees. |
| `composer_window` | `lines: usize, caret_row: usize, height: usize` | `(usize, usize)` | The window of a page composer's lines that a window `height` rows tall draws, as the first line drawn and how many lines follow it. |
| `row_at` | `area: Rect, titled: bool, conversation: bool, composer: Option<&Composer>, keys: &[Option<K>], column: u16, row: u16` | `Option<K>` | The row key drawn at one screen cell, read from the keys a list body built beside its lines. |
| `band` | `frame: &mut Frame, rect: Rect, lines: &[Line<'static>], look: &Look` | - | Paints the selection band under every line that stands on the selection fill, across the whole width of `rect`, the first line on its first row. |
| `link_cells` | `frame: &mut Frame, rect: Rect, look: &Look` | - | Wraps every web link drawn in `rect` in OSC 8 pairs, so a click or a tap opens its target. |
| `paint` | `frame: &mut Frame, area: Rect, look: &Look, body: Body, composer: Option<Composer>, caret: bool, focused: bool` | `usize` | Draws one pane body inside its rule and returns the number of list lines it built. |
| `paint_open` | `frame: &mut Frame, area: Rect, look: &Look, body: Body, composer: Option<Composer>, caret: bool, focused: bool, ruled: bool` | `usize` | Draws one pane body on the page and returns the number of list lines it built. The page draws no box, so an open pane and a ruled one draw the same plain rules above and below the text. |
| `new` | `inner: B` | `LinkRuns<B>` | Wraps `inner`, the backend that writes to the terminal. |
| `inner` | `&self` | `&B` | The wrapped backend. |
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
No roles or glyphs or spacing values were found in the part file.
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
### Pages

- [Conversation](../../../pages/conversation/README.md): `src/screens/bot_page.rs`

### Parts

- [Composer](../../organisms/composer/README.md)
- [First run](../../organisms/first-run/README.md)
- [Health page](../../organisms/health-page/README.md)
- [Palette panel](../../organisms/palette-panel/README.md)
- [Permissions page](../../organisms/permissions-page/README.md)

### Other files

- Buttons screen: `src/screens/buttons.rs`
- Lib file: `src/lib.rs`
- Shared screens file: `src/screens/mod.rs`
<!-- component-pages:where-used:end -->

## Notes for engineers

- `body_lines_rect` is the one rectangle for draw and click reading.
- `LinkRuns` sends each web link once per run of cells.
- `LinkRuns` rewrites a wide glyph span after a redraw overlap.
