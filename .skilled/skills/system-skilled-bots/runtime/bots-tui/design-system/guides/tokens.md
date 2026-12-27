# Tokens

Which value to use for a colour and where that value stands.

## In short

- Name an ink for a colour and never spell the colour.
- Name a role for a part and never spell its ink.
- Name a glyph for a sign and never spell the sign.
- Read every value from the tables in [DESIGN.md](../DESIGN.md).
- Change a value in the sheet and in its table together.

## Kinds of token

| Kind | Holds | Writer |
|---|---|---|
| Ink | One colour at each tier | The style sheet |
| Role | An ink with weights and a ground | The style sheet |
| Glyph | A sign with a plain stand-in | The style sheet |
| Spacing | Column widths for drawing only | The style sheet |
| Metric | Sizes that keys read too | The metrics file |

- An ink carries a 16 colour word, a 256 index and an RGB value.
- A role adds weights at every tier and at 16 colours.
- A glyph adds a stand-in for an ASCII frame.
- A spacing value moves only where drawing reads it.
- A metric value moves keys and drawing together.

## Which one to use

- Use the text ink for body words and row words.
- Use the dim ink for a heading over a group of rows.
- Use the faint ink for times, meta and footer words.
- Use the needs you role for what waits on an answer.
- Use the working role for a run at work and its verb.
- Use the done role for a finished run.
- Use the failed role for a failure and its mark.

### Grounds

- Use a ground role where a band or a box draws behind words.
- Use the selection surface for the picked row band.
- Use no ground at 16 colours, in mono and in ASCII.
- Let reverse video stand in where no ground draws.
- Let a part name its plane and never a fill value.

## Source and check

- The sheet in [`sheet.rs`](../../src/style/sheet.rs) holds each value once.
- The tables in [DESIGN.md](../DESIGN.md) hold each ink value for readers.
- The design test fails when sheet and table disagree.
- The gallery sweep fails when a listed sheet line moves no cell.
- A token change lands with its picture drawn again.

## Related

- [Visual language](visual-language.md)
- [Sizes and widths](sizes-and-widths.md)
- [Token files](../tokens/README.md)
- [Design token tables](../DESIGN.md)
