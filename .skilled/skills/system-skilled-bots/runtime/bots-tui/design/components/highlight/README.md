---
title: "Highlight"
description: "The colours each kind of code draws in, in the bots terminal app."
trigger_phrases:
  - "bots tui highlight"
  - "code colour by kind"
version: 1.0.0.0
---

# Highlight

---

## 1. OVERVIEW

The colours for each kind of code in one line.

**Anatomy.**

- **Runs.** One line splits into runs from left to right. The runs join back into the same line with no letters changed. Each run has the colour and weight of its kind of code.
- **Plain code.** Plain code is in Text at regular weight.
- **Reserved words.** Reserved words are in Keyword Cyan and bold.
- **Quoted text.** A quoted string or a Rust character literal is in Literal Yellow.
- **Comments.** A comment is in Secondary and italics.
- **Numbers.** A number is in Code Text.
- **Diff lines.** An added line is whole in Added Green. A removed line is whole in Error Red. A hunk line is whole in Keyword Cyan and bold. File header lines that start with `+++` or `---` are in Text.
- **Tag.** A known tag names Rust or Python or shell or JSON or a diff or the scripting family. JavaScript and TypeScript tags name that one family. Tag case does not matter.
- **Unknown tag.** An unknown tag or no tag shows the whole line in Text as one plain run.
- **One line at a time.** Each line is read alone with no state from the line above it.
- **Changed edit row.** On a chat page edit row the code after the gutter shows added and removed kinds in Text. The sign at the start of the row already shows the change.

**States.**

| State | What the reader sees |
|---|---|
| `rust` | `fn` and `let` are in Keyword Cyan and bold. `42` is in Code Text. `// the answer` is in Secondary and italics. `"hi"` is in Literal Yellow. All other words are in Text |
| `diff` | `@@ -1 +1 @@` is whole in Keyword Cyan and bold. `-old line` is whole in Error Red. `+new line` is whole in Added Green |

**Keys.** `Alt+H` turns code colouring off and back on. No click acts on one run by itself. The block or step around the code takes clicks.

**Looks by terminal.**

- **Truecolour and 256 colours:** Runs have their inks in full. Reserved words stay bold. Comments stay in italics. This part puts no fill behind a run.
- **16 colours:** Runs have the nearest colour in the reader palette. Reserved words stay bold. Comments stay in italics. No fill is behind a run at this tier.
- **Mono:** No colour is on any run. Reserved words keep bold weight. Comments keep italic weight. Other kinds keep regular weight. The plus and minus signs at the start of diff lines still show the change.
- **`--ascii`:** Letters and signs stay unchanged. This part draws no sign of its own. Colour and weights follow the tier.

**Usage.**

- Use it for one line in a fenced block with a known tag.
- Use the markdown part for a whole reply line with prose and marks.
- Use the step row part for the changed rows of an edit in the steps view and on the chat page.
- Never guess a colour for an unknown tag. Unknown and untagged code is plain in Text.
- Let an added or removed kind stay plain on a chat page edit row because the sign already shows the change.

Rust: `code_spans(look, tag, text)`, `token_style(look, token)` and `diff_code_ink(look, token)`.

---

## 2. PICTURE

![Every state of the highlight](highlight.png)

---

## 3. SOURCE

- [`highlight.rs`](highlight.rs)
