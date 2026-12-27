# Highlight

The colours that each kind of code draws in on one line.

![Highlight gallery](./highlight.png)

| Fact | Value |
|---|---|
| Layer | Atom |
| Kind | Single part |
| Rust module | `highlight` |
| Code | [`highlight.rs`](../../../../src/components/highlight.rs) |
| Follows | Own design |

## When to use it

### Use it for

- One line in a fenced block with a known tag.
- A diff line in a fenced block.
- Code in a step row through `diff_code_ink`.

### Use something else

- For a whole reply line with prose use [Markdown](../../molecules/markdown/README.md).
- For the changed rows of an edit use [Step row](../../molecules/step-row/README.md).
- For a block with no known tag draw plain words in Text.

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Runs | Parts of one line from left to right | No |
| Plain run | Code with no kind of its own | Yes |

- The runs join back into the same line.
- No letter changes when the line splits into runs.
- Each line is read alone.
- No state carries from the line above.

## States

| State | What changes |
|---|---|
| `rust` | Reserved words in Keyword Cyan and bold. Strings in Literal Yellow. Comments in Secondary and italics. Numbers in Code Text |
| `diff` | Added whole in Added Green. Removed whole in Error Red. Hunks in Keyword Cyan bold. Context and file headers in Text |

<!-- component-pages:state-pictures:start -->
### Each state

**rust**

![rust](states/rust.png)

**diff**

![diff](states/diff.png)
<!-- component-pages:state-pictures:end -->

## Behaviour

### Kinds of code

- Plain code draws in Text at regular weight.
- A quoted string draws in Literal Yellow. A single-quoted string draws in Literal Yellow in Script, Python and Shell code.
- A Rust character literal draws in Literal Yellow. A Rust lifetime such as `'a` stays plain.
- A comment draws in Secondary and italics. A comment opener inside a string stays in the string.
- A number that starts after a word character stays plain. A number run takes letters and dots after its first digit.
- `diff_code_ink` draws added and removed kinds as plain code.
- The sign at the start of an edit row already shows the change.

### Tag names

- A known tag names Rust or Python or shell or JSON.
- A known tag also names Diff or the scripting family.
- Tags `js`, `ts`, `jsx`, `tsx`, `mjs` and `cjs` name the scripting family.
- Tags `rs`, `py`, `sh`, `bash`, `zsh`, `console`, `jsonc` and `patch` name their families too.
- Tag case does not matter.
- An unknown tag or no tag shows the whole line in Text as one plain run.
- Unknown code never takes a colour by guess.

### Looks by terminal

- Truecolour and 256 colours give each run its ink in full.
- At 16 colours each run takes the nearest colour of the reader palette.
- Reserved words stay bold in mono. Comments keep italics in mono.
- Mono draws no colour on any run.
- The plus and minus signs at the start of diff lines still show the change in mono.
- With `--ascii` ASCII letters and signs stay unchanged.
- This part draws no sign of its own. This part puts no fill behind a run.

## Keyboard and mouse

### Keyboard

- `Alt+H` at rest on a page turns code colouring off and back on.

### Mouse

- None. No click acts on one run by itself.
- A click on code in a step row reaches the step around it.

## Properties

<!-- component-pages:properties:start -->
| Function | Takes | Gives | Meaning |
|---|---|---|---|
| `code_spans` | `look: &Look, tag: &str, text: &str` | `Vec<Span<'static>>` | The spans of one standalone line of a block tagged `tag`. |
| `token_style` | `look: &Look, token: Token` | `Style` | The style a kind of code draws in, the one place a token meets its role. |
| `diff_code_ink` | `look: &Look, token: Token` | `Style` | The ink a run of code draws in on a row of a diff: the ink of its kind, where a kind only the diff itself marks, added or removed, draws as plain code, since the row's own sign says that already. |
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
| Name | Value | Meaning |
|---|---|---|
| `roles.md_block` | `text` | A line of a fenced block in a reply. |
| `roles.code_keyword` | `keyword, bold` | A reserved word in a highlighted block. |
| `roles.code_string` | `literal` | A quoted literal in a highlighted block. |
| `roles.code_comment` | `dim, italic` | A comment in a highlighted block. |
| `roles.code_number` | `code` | A number in a highlighted block. |
| `roles.code_added` | `added` | A line a highlighted diff adds. |
| `roles.code_removed` | `error` | A line a highlighted diff removes. |
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
### Parts

- [Markdown](../../molecules/markdown/README.md)
- [Step row](../../molecules/step-row/README.md)

### Other files

- Markdown file: `src/text/markdown.rs`
<!-- component-pages:where-used:end -->

## Notes for engineers

- A rendered reply does not come through `code_spans`.
- Its block runs meet their roles through `token_style`.
- Highlighting off draws in the same plain style as an unknown tag.
