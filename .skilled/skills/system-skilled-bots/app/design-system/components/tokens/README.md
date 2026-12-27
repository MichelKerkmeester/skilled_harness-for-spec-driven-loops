# Tokens

Tokens hold values only and draw nothing by themselves.

## What belongs here

- A part reads a role, a glyph or a spacing value through the look.
- A part never carries a raw colour, weight or sign value of its own.
- A new field joins its struct in `look.rs` and its value in `sheet.rs`.
- Sizes that keys read stand in `metrics.rs`.
- Spacing values for drawing stand in `sheet.rs`.

## Parts

<!-- component-pages:folder-list:start -->
- [`ascii`](ascii/README.md): Plain signs in `ascii.rs`.
- [`look`](look/README.md): Colours, weights and glyph words in `look.rs`.
- [`metrics`](metrics/README.md): Sizes and breakpoints in `metrics.rs`.
- [`sheet`](sheet/README.md): Style sheet in `sheet.rs`.
- [`theme`](theme/README.md): Theme in `mod.rs`.
<!-- component-pages:folder-list:end -->
