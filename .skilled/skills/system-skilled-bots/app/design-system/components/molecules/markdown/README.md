# Markdown

One rendered line of a reply with each run styled by its meaning.

![Markdown gallery](./markdown.png)

| Fact | Value |
|---|---|
| Layer | Molecule |
| Kind | Single part |
| Rust module | `markdown` |
| Code | [`markdown.rs`](../../../../src/components/markdown.rs) |

## When to use it

### Use it for

- The runs inside one rendered reply line.
- The runs inside one thought line in thought form.

### Use something else

- For a whole message use [Turn](../turn/README.md).
- For a step line use [Step row](../step-row/README.md).
- For one code line by kind alone use [Highlight](../../atoms/highlight/README.md).

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Plain run | Words with no structure | Yes |
| Emphasis run | Bold or italic or heading words | Yes |
| Code run | Inline code or fenced code words | Yes |
| Mark run | A bullet or a quote bar or a task mark | Yes |
| Rule run | Rule cells across the line | Yes |

- Plain words stand in Text at regular weight.
- Bold words stand bold in Text.
- Italic words stand italic in Text.
- Heading words stand bold and underlined in Text.
- Inline code inside a heading keeps the inline code look.

## States

| State | What changes |
|---|---|
| `inline` | Bold underlined heading in Text. Italic words in Text. Code in Code Text on Hover. List mark in Secondary |
| `block` | Fenced rust lines in one plain Text look in this frame |
| `quote, tasks, table and rule` | Quote bar in Secondary. Done task in Done Green. Open task in Faint |
| `highlighted block` | Fenced rust runs take per-kind colours when reply colouring stands on |
| `thought lines` | Every run stands quiet and italic with the thought bullet when a bot thinks |
| `highlighted diff block` | Added and removed lines stand in green and red when a reply colours a diff block |

<!-- component-pages:state-pictures:start -->
### Each state

**inline**

![inline](states/inline.png)

**block**

![block](states/block.png)

**quote, tasks, table and rule**

![quote, tasks, table and rule](states/quote-tasks-table-and-rule.png)

**highlighted block**

![highlighted block](states/highlighted-block.png)

**thought lines**

![thought lines](states/thought-lines.png)

**highlighted diff block**

![highlighted diff block](states/highlighted-diff-block.png)
<!-- component-pages:state-pictures:end -->

## Behaviour

### Inline runs

- Inline code stands in Code Text on Hover.
- A list item opens with `◦` in Secondary and one blank cell.
- The marker the reply typed never shows.
- A quote line opens with `▎` in Secondary and one blank cell.
- A done task opens with `✓` in Done Green.
- An open task opens with `○` in Faint.
- A rule repeats the rule sign in Rule across its cells.

### Fenced code

- Colouring off draws every fenced run in one plain Text look.
- Keywords stand bold in Keyword Cyan while colouring stands on.
- Strings stand in Literal Yellow while colouring stands on.
- Comments stand italic in Secondary while colouring stands on.
- Numbers stand in Code Text while colouring stands on.
- Added diff lines stand in Added Green while colouring stands on.
- Removed diff lines stand in Error Red while colouring stands on.

### Thought lines

- Every thought run takes the Thought ink.
- Every thought run takes the italic weight.
- Bold thought runs keep the bold weight.
- The thought list mark is `•` in place of `◦`.

### Tables and links

- Plain header words stand bold in Text over a rule in Rule.
- Table cells pad into columns with two blank cells between columns.
- A table wider than the render width shows its source rows wrapped.
- A link label stands first. Its plain words stand in Text.
- Marked label words keep their marks.
- The target follows in parentheses where the label differs from the target.
- The target stands once alone where label and target match or label is blank.

### Looks in colour

- Truecolour and 256 colours: runs take the named inks with Hover behind inline code.
- 16 colours: runs take the nearest palette colour with no Hover fill.
- 16 colours: the bullet mark and quote bar take the dim weight.

### Looks in mono and ASCII

- Mono: no colour draws and bold and italic stay.
- Mono: keyword runs stay bold while colouring stands on.
- Mono: comment runs stay italic while colouring stands on.
- Mono: the bullet mark and quote bar take dim weight.
- `--ascii`: the bullet mark is `-` and the quote bar is `|`.
- `--ascii`: a done task is `+` and an open task is `.`.

## Keyboard and mouse

### Keyboard

- `Alt+H` turns code colouring in replies off or back on.

### Mouse

- None on these runs alone.
- A modified click on a web link opens an `http` or `https` link.

## Properties

<!-- component-pages:properties:start -->
| Function | Takes | Gives | Meaning |
|---|---|---|---|
| `md_spans` | `look: &Look, line: &MdLine, highlight: bool` | `Vec<Span<'static>>` | The spans of one rendered line, left to right. |
| `thought_spans` | `look: &Look, line: &MdLine` | `Vec<Span<'static>>` | The spans of one rendered line of a bot's thinking: the same marks, all of them quiet and italic, so a thought never reads as speech. |
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
<details>
<summary><b>All 17 tokens</b></summary>

| Name | Value | Meaning |
|---|---|---|
| `roles.turn_text` | `text` | The words of a turn of the transcript. |
| `roles.md_bold` | `text, bold` | A reply's bold run. |
| `roles.md_italic` | `text, italic` | A reply's italic run. |
| `roles.md_code` | `code` | A reply's inline code run. |
| `roles.md_heading` | `text, bold, underlined` | A reply's heading line. |
| `glyphs.accent_bullet` | `◉ / o` | The mark that opens an item of a reply's list, drawn in the accent. |
| `roles.md_bullet` | `accent` | The mark that opens an item of a reply's list. |
| `roles.md_block` | `text` | A line of a fenced block in a reply. |
| `glyphs.quote_bar` | `▎ / \|` | The bar a block quote's lines start with in a reply. |
| `roles.hint` | `dim, dim at 16 colours and in mono` | A hint under a list or a prompt. |
| `glyphs.rule` | `─ / -` | A horizontal rule. |
| `roles.divider` | `rule, dim at 16 colours and in mono` | The column between two panes. |
| `glyphs.done` | `✓ / +` | A run that finished. |
| `roles.mark_done` | `done` | The mark for a run that finished. |
| `glyphs.idle` | `○ / .` | The mark after a bot that never ran, in the bots column. |
| `roles.row_meta` | `faint` | A row's age and the muted second lines under it. |
| `roles.thought` | `thought, italic, dim at 16 colours and in mono` | A bot's thinking. |

</details>
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
### Pages

- [Conversation](../../../pages/conversation/README.md): `src/layout/chat.rs`, `src/layout/chat/block.rs`, `src/layout/chat/talk.rs`, `src/screens/bot_page.rs`
- [Live view](../../../pages/live-view/README.md): `src/layout/live.rs`, `src/state/live.rs`

### Parts

- [Health page](../../organisms/health-page/README.md)
- [Sidebar](../../organisms/sidebar/README.md)
- [Step row](../step-row/README.md)
- [Timeline event](../../organisms/timeline-event/README.md)
- [Turn](../turn/README.md)

### Other files

- Palette file: `src/layout/palette.rs`
- Selection file: `src/selection.rs`
- Shared text file: `src/text/mod.rs`
<!-- component-pages:where-used:end -->

## Notes for engineers

- `md_spans` styles each segment by its mark.
- `thought_spans` draws the line as markdown and patches the thought role over it.
