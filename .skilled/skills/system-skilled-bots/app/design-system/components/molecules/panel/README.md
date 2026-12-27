# Panel

The bold top rule of a docked panel and its bordered box form.

![Panel gallery](./panel.png)

| Fact | Value |
|---|---|
| Layer | Molecule |
| Kind | Two forms |
| Rust module | `panel` |
| Code | [`panel.rs`](../../../../src/components/panel.rs) |

## When to use it

### Use it for

- A panel docked at the foot over the page under one top rule.
- A bordered box where a panel needs a border of its own.
- Hidden row counts on the edges of that box.

### Use something else

- For plain pane rules use [Rule](../../atoms/rule/README.md).
- For a pane with body and input use [Pane frame](../pane-frame/README.md).

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Top rule | One rule across the panel width | Yes |
| Panel rows | Rows under the top rule | No |
| Box border | A plain border on all four sides | Yes |
| Box title | The panel name on the top border | Yes |
| Hidden counts | Counts of rows hidden over or under the box | Yes |

- The top rule is the only frame mark of a docked panel.
- One blank column stands inside each side of the box.
- Inside rows stand between the side borders.

## Sizes

- A pane under six rows gives a docked panel no rule row.
- The box in the picture stands 40 columns by 7 rows.

## States

| State | What changes |
|---|---|
| `plain` | A bordered box titled `Approval` with no count on either edge |
| `above` | `↑2` stands at the right end of the top border |
| `below` | `↓3` stands at the right end of the bottom border |
| `both` | `↑2` stands on the top border and `↓3` on the bottom border |
| `docked` | When a panel docks at the foot of the pane one bold rule stands across its top with its rows under it |

<!-- component-pages:state-pictures:start -->
### Each state

**plain**

![plain](states/plain.png)

**above**

![above](states/above.png)

**below**

![below](states/below.png)

**both**

![both](states/both.png)

**docked**

![docked](states/docked.png)
<!-- component-pages:state-pictures:end -->

## Behaviour

### Docked form

- The top rule repeats the rule sign across the full width.
- The top rule stands bold in Frame Blue.
- Rows under the rule cover the rectangle below it.
- Blank rows under the rule take the raised surface too.
- On this sheet that raised surface draws no fill.
- A short panel is raised from its first row.

### Bordered box

- The border and title take the style the caller gives the box.
- A count over zero stands at the right end of the top border. It reads an up arrow and the number.
- A count under the box stands at the right end of the bottom border. It reads a down arrow and the number.
- No count stands where its number is zero.

### Looks by terminal

- Truecolour and 256 colours: the top rule is bold in Frame Blue.
- 16 colours: the top rule takes the nearest blue and stays bold.
- Mono: no colour draws and the top rule stays bold.
- Mono: the box takes the weight its caller gives it.
- `--ascii`: the top rule sign is `-`.
- `--ascii`: the up count sign is `^` and the down count sign is `v`.
- `--ascii`: the box keeps plain border signs in that frame.

## Keyboard and mouse

### Keyboard

- None. No key acts on the top rule or the box.

### Mouse

- None. No click acts on the top rule or the box.
- Rows inside a panel take the clicks of that panel.

## Properties

<!-- component-pages:properties:start -->
| Function | Takes | Gives | Meaning |
|---|---|---|---|
| `rule_line` | `look: &Look, width: u16` | `Line<'static>` | The rule a docked panel draws across its top row, the one mark that separates it from the pane above it. |
| `raise` | `frame: &mut Frame, rect: Rect, rule_rows: u16, look: &Look` | `(Rect, Look)` | Paints a docked panel's rows under its rule on the raised surface, and returns the rectangle those rows take and the look they are drawn with. |
| `block` | `look: &Look, title: impl Into<Line<'static>>, above: usize, below: usize, style: Style` | `Block<'static>` | Builds the bordered box a panel draws its rows inside. |
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
| Name | Value | Meaning |
|---|---|---|
| `glyphs.rule` | `─ / -` | A horizontal rule. |
| `roles.panel_rule` | `accent, bold` | The rule a docked panel draws across its top, which sets it apart from the pane above. |
| `glyphs.arrow_up` | `↑ / ^` | An arrow pointing up. |
| `glyphs.arrow_down` | `↓ / v` | An arrow pointing down. |
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
### Pages

- [Help](../../../pages/help/README.md)

### Parts

- [Health page](../../organisms/health-page/README.md)
- [Help panel](../../organisms/help-panel/README.md)
- [Palette panel](../../organisms/palette-panel/README.md)

### Other files

- Shared screens file: `src/screens/mod.rs`
<!-- component-pages:where-used:end -->

## Notes for engineers

- `raise` returns the row rectangle under the rule.
- `raise` returns the look on the raised surface.
- `block` adds each count after the title in draw order.
