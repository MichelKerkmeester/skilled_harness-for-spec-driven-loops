---
title: "Markdown"
description: "One rendered line of a bot reply, with each run styled by its meaning."
trigger_phrases:
  - "bots tui markdown"
  - "reply formatting"
  - "bold code and lists in replies"
version: 1.0.0.0
---

# Markdown

---

## 1. OVERVIEW

One rendered line of a bot reply with each run in the look for its meaning.

**Anatomy.**

- **Plain words.** They are in Text at regular weight.
- **Bold words.** They are bold in Text.
- **Italic words.** They are italic in Text.
- **Heading.** The heading words are bold and underlined in Text. Inline code inside a heading keeps the inline code look.
- **Inline code.** It is in Code Text on the Hover fill.
- **List item.** It opens with `◦` in Secondary and a blank cell. The marker the reply typed never shows.
- **Quote line.** It opens with `▎` in Secondary and a blank cell before the quoted words.
- **Task item.** A done task opens with `✓` in Done Green. An open task opens with `○` in Faint.
- **Link.** The label shows first in plain Text. The target follows in parentheses in plain Text when the label differs from the target. The target shows once alone when the label is blank or the label equals the target.
- **Fenced code with colouring off.** Every run is in one plain Text look.
- **Fenced code with colouring on.** Plain code words are in Text. Keywords are bold in Keyword Cyan. Strings are in Literal Yellow. Comments are italic in Secondary. Numbers are in Code Text. Added diff lines are in Added Green. Removed diff lines are in Error Red.
- **Thought line.** Every run has the Thought ink and the italic weight. Bold runs keep the bold weight. Its list mark is `•` in place of `◦`.
- **Table.** The header words are bold in Text. A rule in Rule spans the table width under the header. The rows pad cells into columns with two blank cells between columns when the table fits the render width. A table wider than the render width shows its source rows as typed and wrapped like plain lines.
- **Horizontal rule.** It draws `─` cell by cell in Rule across the line width.

**States.**

| State | What you see |
|---|---|
| `inline` | A heading in bold underlined Text. Bold words and italic words in Text. Inline code in Code Text on the Hover fill. A list item with `◦` in Secondary |
| `block` | Fenced rust lines in one plain Text look in this frame |
| `quote, tasks, table and rule` | A quote bar in Secondary. A done task with `✓` in Done Green. An open task with `○` in Faint. A bold table header in Text over a rule in Rule. Table rows padded into columns. A final rule drawn cell by cell in Rule |

**Keys.** `Alt+H` on the conversation page turns code colouring in replies off or back on. A Cmd-click on macOS opens a web link under the pointer. A Ctrl-click elsewhere opens a web link under the pointer. Only `http` and `https` links open.

**Looks by terminal.**

- **Truecolour and 256 colours:** The runs have the inks named in Anatomy. The Hover fill is behind inline code. Code kinds take their own inks while code colouring is on.
- **16 colours:** The runs take the nearest colour of the reader palette. No Hover fill is behind inline code. The bullet mark has the dim weight. The quote bar has the dim weight. The rule mark has the dim weight. Bold and italic and underline stay.
- **Mono:** No colour draws and no inline fill draws. Bold and italic and underline stay. The bullet mark has the dim weight. The quote bar has the dim weight. The rule mark has the dim weight. Keyword runs stay bold while code colouring is on. Comment runs stay italic while code colouring is on.
- **`--ascii`:** The bullet mark is `-`. The thought list mark is `-`. The quote bar is `|`. The rule mark is `-`. A done task is `+`. An open task is `.`.

**Usage.**

- Use it for the runs inside one rendered reply line.
- Use the thought form for the runs inside one thought line.
- Use turn for a whole message with its hanging mark column.
- Use step row for a step line in the steps view. Use it when the line belongs to a thought or a tool step there.
- Use highlight for one standalone code line shown by code kind alone.

Rust: `md_spans(look, line, highlight)` and `thought_spans(look, line)`.

---

## 2. PICTURE

![Every state of the markdown](markdown.png)

---

## 3. SOURCE

- [`markdown.rs`](markdown.rs)
