# Help panel

The docked panel that lists the keys for the current place.

![Help panel gallery](./help-panel.png)

| Fact | Value |
|---|---|
| Layer | Organism |
| Kind | Single part |
| Rust module | `help_panel` |
| Code | [`help_panel.rs`](../../../../src/components/help_panel.rs) |
| Follows | Own design |

## When to use it

### Use it for

- The keys for the place where the panel opened.
- Every key in one list by section.

### Use something else

- To run a named command now use [Palette panel](../palette-panel/README.md).
- For only the most needed keys use [Footer keys](../footer-keys/README.md).

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Rule | One bold rule as the first row where the pane gives it a row | Yes |
| Section heading | A section name on a row of its own | No |
| Key rows | Key words with their description beside or under them | No |
| Rows below count | A count of rows below the shown rows | Yes |

- The panel docks at the foot of the pane.
- The panel stands one column in from each edge.
- One blank row stands between two sections.
- The height follows the key list under the rule.
- The panel is never taller than the pane.

## Sizes

- Below six rows in the pane the rule has no row of its own.
- A long description wraps under the description column where width allows.
- Where the width cannot hold both the description goes under the key words two cells in. The basic keys stack below 46 columns.
- From 20 rows in the pane one blank row stands under the content.

## States

| State | What changes |
|---|---|
| `whole` | The list starts at its first section row in a tall body |
| `scrolled` | The list starts two rows in. The last row counts the rows below |
| `narrow` | On a narrow terminal each key stands over its words, which sit two cells in |
| `no rule` | In a body under six rows the panel starts with its section row and draws no bold rule |

<!-- component-pages:state-pictures:start -->
### Each state

**whole**

![whole](states/whole.png)

**scrolled**

![scrolled](states/scrolled.png)

**narrow**

![narrow](states/narrow.png)

**no rule**

![no rule](states/no-rule.png)
<!-- component-pages:state-pictures:end -->

## Behaviour

### Key rows

- A section name heads the keys under it.
- Key rows draw in Text in regular weight.
- Key words stand at the left of a key row.
- The description stands beside the key words where width allows.
- The count uses the longest form that fits.
- The count can shrink to the down sign alone.

### Looks by terminal

- Truecolour and 256 colours draw the rule bold in Frame Blue.
- Section names are bold in Text at those tiers.
- Key rows are regular in Text. The rows below count is regular in Text.
- No fill draws behind the rows at those tiers.
- At 16 colours words take the nearest palette colours.
- Section names are bold and reversed at 16 colours.
- The rule stays bold in its nearest word at 16 colours.
- Mono draws no colour. Section names keep bold and reverse video.

### Mono and ASCII

- The rule keeps bold in mono. Key rows stay regular in mono.
- `--ascii` draws the rule as `-`. The down sign in the count is `v`.

## Keyboard and mouse

### Keyboard

- `?` opens the panel at rest and while typing with an empty message.
- `?` closes the panel while the panel is open.
- `Up` and `Down` scroll the list by one row.
- `PgUp` and `PgDn` scroll the list by one page.
- `Esc` closes the panel.
- `Ctrl+C` closes the panel too.
- `Ctrl+P` closes this panel and opens the command menu.

### Mouse

- With the mouse on, the wheel scrolls the list by one row.
- Clicks inside the panel do nothing.

## Properties

<!-- component-pages:properties:start -->
| Function | Takes | Gives | Meaning |
|---|---|---|---|
| `draw_help` | `frame: &mut Frame, body: Rect, state: &State, look: &Look` | - | Draws the help panel at the bottom of the main pane, as tall as its own key list. |
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
| Name | Value | Meaning |
|---|---|---|
| `roles.row` | `text` | A row of a list. |
| `roles.row_selected` | `bold, reversed at 16 colours and in mono` | The row the cursor is on, which patches the row it lies over. |
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
### Pages

- [Help](../../../pages/help/README.md)

### Other files

- Shared screens file: `src/screens/mod.rs`
<!-- component-pages:where-used:end -->
