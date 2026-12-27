# Rule

The plain top and bottom rules of a pane with its title on the top rule.

![Rule gallery](./rule.png)

| Fact | Value |
|---|---|
| Layer | Atom |
| Kind | Single part |
| Rust module | `rule` |
| Code | [`rule.rs`](../../../../src/components/rule.rs) |
| Follows | Own design |

## When to use it

### Use it for

- The rules and title of a pane on a framed screen.
- A pane title that must stand on its top rule.
- A pane title row with a rule under it on a tall frame.

### Use something else

- For a title alone on an open pane use `caption_line` from this part.
- For a panel docked at the foot use [Panel](../../molecules/panel/README.md).
- For body lines and input inside rules use [Pane frame](../../molecules/pane-frame/README.md).

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Top rule | A rule across the full width | No |
| Title | Pane words on the top rule | Yes |
| Bottom rule | A rule across the full width | No |

- No side rule and no corner shows.
- On the top rule form an empty title leaves the top rule whole.
- On that form one blank cell follows the title on the rule.
- The rule shows again after that blank where room allows.
- A span in the title keeps the ink its caller gives it.
- Nothing draws below two columns.
- Nothing draws below two rows.

## Sizes

- On a tall frame the title has the first row to itself.
- A rule shows under that title row on a ruled frame.
- That rule shows only when the pane is taller than three rows.
- A framed screen gives title rows from 24 frame rows on. A conversation gives none.
- In a pane frame no rule draws below three rows.

## States

| State | What changes |
|---|---|
| `focused with counts` | The title `Bots 7` in Text bold. The count part in Attention Yellow. The rule in Rule |
| `quiet` | The title in Secondary at regular weight. The rule in Rule |
| `a long title` | The focused title is cut by cells. It ends in the ellipsis sign. One blank cell stands at the right edge |
| `title row` | The title stands on its own row with a rule under it |
| `title row alone` | The title stands on its own row with no rule under it |
| `empty title` | No title stands on the top rule so the rule runs whole |

<!-- component-pages:state-pictures:start -->
### Each state

**focused with counts**

![focused with counts](states/focused-with-counts.png)

**quiet**

![quiet](states/quiet.png)

**a long title**

![a long title](states/a-long-title.png)

**title row**

![title row](states/title-row.png)

**title row alone**

![title row alone](states/title-row-alone.png)

**empty title**

![empty title](states/empty-title.png)
<!-- component-pages:state-pictures:end -->

## Behaviour

### Titles

- A long title is cut by cells and ends in the ellipsis sign.
- The focused title draws in Text and bold.
- The quiet title draws in Secondary.
- The rule draws in Rule in both forms.
- The focused rule and the quiet rule share the same ink.

### Looks by terminal

- Truecolour and 256 colours draw the rule in Rule at regular weight.
- At 16 colours the rule takes a dim weight. The focused title stays bold at 16 colours.
- Mono draws no colour.
- The focused title stays bold in mono. The rule stays dim in mono.
- The quiet title is regular weight in mono.
- With `--ascii` the rule sign is `-`. A cut title ends in `...`.

## Keyboard and mouse

### Keyboard

- None. The rule and title take no key by themselves.
- The lines inside the pane take keys.

### Mouse

- None. The rule and title take no click by themselves.
- The lines inside the pane take clicks.

## Properties

<!-- component-pages:properties:start -->
| Function | Takes | Gives | Meaning |
|---|---|---|---|
| `caption_line` | `width: usize, title: &Line<'static>, focused: bool, look: &Look` | `Line<'static>` | A pane's caption with no rule around it, clipped to `width`: the title in the title's role, a span that styles itself keeping its own ink, for a pane that stands open on the page. |
| `title_on_rule` | `frame: &mut Frame, (x, y): (u16, u16), width: u16, title: &Line<'static>, focused: bool, look: &Look` | - | Draws a pane's title over a ruled row, in the text's own columns: a blank, the caption and a blank, starting one column before `x`, so the rule under it meets neither end of the words. An empty title draws nothing and leaves the rule whole. |
| `draw` | `frame: &mut Frame, area: Rect, title: &Line<'static>, focused: bool, ruled: bool, look: &Look` | - | Draws a pane with no box: a plain rule across its top row with the title on it and one across its bottom row, the sides left as they are, so a run of panes reads as one ruled page. |
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
| Name | Value | Meaning |
|---|---|---|
| `roles.pane_rule_focus` | `rule, dim at 16 colours and in mono` | The rule around the pane that holds the keys. |
| `roles.pane_title_focus` | `text, bold` | The title of the pane that holds the keys, drawn on its rule. |
| `roles.pane_rule` | `rule, dim at 16 colours and in mono` | The thin rounded rule around a pane that does not hold the keys. |
| `roles.pane_title` | `dim` | The title of a pane. |
| `glyphs.ellipsis` | `… / ...` | The mark that stands for text cut short, which `clip` measures. |
| `glyphs.rule` | `─ / -` | A horizontal rule. |
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
### Pages

- [Live view](../../../pages/live-view/README.md): `src/screens/live_run.rs`

### Parts

- [Pane frame](../../molecules/pane-frame/README.md)
<!-- component-pages:where-used:end -->

## Notes for engineers

- `draw` leaves the sides as they are.
- `title_on_rule` draws nothing for an empty title.
- `title_on_rule` draws nothing below two columns.
- A page that names itself in its first line can leave its blank title row with no rule under it.
