# Tokens

Every shared value of the app in one JSON file beside its Rust sources.

## In short

- `tokens.json` holds inks, roles, glyphs and sizes.
- Rust holds each value once in the style files.
- A test writes the JSON file and a plain run checks it.
- Never edit a value in the JSON file by hand.

## The JSON file

### Inks

- [tokens.json](tokens.json) names each ink with its meaning.
- Each ink row holds its truecolour value and its 256 index.
- Those two values are null only for the terminal's own colour.
- Each ink row always holds its 16 colour word.

### Roles, glyphs and sizes

- Each role row holds its ink name or a null value.
- Each role row holds its weight word or a null value.
- Each glyph row holds its sign and its ASCII stand-in.
- Each glyph row holds its Nerd Font sign or a null value.
- Spacing rows and metric rows hold each size by name.

## Write and check

- Run `BOTS_TOKENS_WRITE=1 .skilled/bin/heavy-run run -- cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --test design_md` to write it.
- Run the same command with no switch to check it.
- The plain run fails when the JSON file differs.

## Sources

- Inks, roles and glyphs live in [`sheet.rs`](../../src/style/sheet.rs).
- Types and weights live in [`look.rs`](../../src/style/look.rs).
- Sizes that keys read live in [`metrics.rs`](../../src/style/metrics.rs).
- Glyph stand-ins stand in [`sheet.rs`](../../src/style/sheet.rs).
- [`ascii.rs`](../../src/style/ascii.rs) holds the last pass for symbols outside the glyph table.
- The theme lives in [`mod.rs`](../../src/style/mod.rs).
- Ink tables stand in [DESIGN.md](../DESIGN.md).

## Token pages

- [Style sheet](../components/tokens/sheet/README.md)
- [Colours, weights and glyph words](../components/tokens/look/README.md)
- [Sizes and breakpoints](../components/tokens/metrics/README.md)
- [Plain signs](../components/tokens/ascii/README.md)
- [Theme](../components/tokens/theme/README.md)
