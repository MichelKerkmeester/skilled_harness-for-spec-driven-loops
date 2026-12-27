# Colours, weights and glyph words

The types and builders that carry one sheet value to every terminal tier.

| Fact | Value |
|---|---|
| Layer | Tokens |
| Rust module | `style::look` |
| Code | [`look.rs`](../../../../src/style/look.rs) |

## When to use it

- To add a colour that must draw at every tier.
- To add an ink or a role or a glyph the sheet does not name yet.
- To add a weight a role carries at every tier or at 16 colours only.
- To read a sheet value through `Look` in a part.

## What it holds

### Colour values

| Name | Use it for |
|---|---|
| `Colour` | One colour with its value at each of the three tiers |
| `c16` | The 16-colour tier value |
| `c256` | The 256-colour tier value |
| `rgb` | The truecolour tier value |
| `word` | One terminal word at every tier |
| `idx` | One table index at every tier |
| `hex` | One `#rrggbb` value at every tier |
| `tiers` | One value chosen per tier |

### Inks and roles

The ink rows here name the palette inks. The [Style sheet](../sheet/README.md) page names every ink and its use group.

| Name | Use it for |
|---|---|
| `Ink` | A named colour a role draws in |
| `text` | Ordinary text |
| `dim` | Secondary text |
| `accent` | Prompt rules, prompt titles, card borders and a panel top rule |
| `stale` | A stale reading, a danger or a hidden part on a card |
| `error` | An error |
| `needs_you` | A run waiting for an answer |
| `working` | A run in progress |
| `scheduled` | A run that has not started |
| `done` | A run that finished |
| `stopped` | A run that was stopped |
| `recurring` | A run that repeats on a schedule |
| `unknown` | A state word this build does not know |
| `Role` | An optional ink and an optional ground ink with their weights |
| `Roles` | The closed list of roles, one per part |
| `role` | A role in one ink with no weight and no ground |
| `Role.on` | A role on one background ink |
| `on_top` | A role with no ink or ground. It patches what it lies on |
| `button` | Fill, underline and reverse video for button words by flag |

### Glyph words

| Name | Use it for |
|---|---|
| `Glyph` | One sign with its ASCII stand-in and its Nerd Font icon |
| `Glyph.glyph` | The glyph a Unicode terminal draws |
| `Glyph.stand_in` | The ASCII stand-in for that glyph |
| `Glyph.icon` | The Nerd Font icon or none where there is none |
| `Glyphs` | The closed list of glyphs the screen draws |
| `glyph` | A glyph with no Nerd Font icon |
| `icon` | A mark that exists only as a Nerd Font icon |

### Frames and surfaces

| Name | Use it for |
|---|---|
| `Frames` | Moving frames with their ASCII stand-ins |
| `spinner` | Frames for a turning mark. No part draws it now |
| `star` | Frames for the working line while a run works |
| `Surface` | A plane a part draws on |
| `Pair` | One fill with the inks that read on it |
| `pair` | One surface pair from its fill and five inks |
| `PairSet` | The pair each surface draws in |
| `Borders` | The border kind every panel draws |
| `Spacing` | Column widths the drawing code reads |

### Weights

| Name | Use it for |
|---|---|
| `bold` | Bold at every tier |
| `dim` | Dim at every tier |
| `italic` | Italic at every tier |
| `underlined` | An underline at every tier |
| `reversed` | Reverse video at every tier |
| `bold16` | Bold at the 16-colour tier only |
| `dim16` | Dim at the 16-colour tier only |
| `italic16` | Italic at the 16-colour tier only |
| `underlined16` | Underline at the 16-colour tier only |
| `reversed16` | Reverse video at the 16-colour tier only |

### The resolver

| Name | Use it for |
|---|---|
| `Look` | A sheet at one tier with its drawing flags |
| `role` | The style one role draws in at this look |
| `on` | This look scoped to one surface |
| `glyph` | The glyph, stand-in or icon this look draws |
| `filled` | Whether a role draws a background at this look |
| `banded` | Whether a band draws at this look |
| `spinner` | The spinner frame for an instant |
| `star_spinner` | The star frame for an instant |
| `ground` | The style for a whole block ground where a band draws, or none |
| `spacing` | The spacing widths the drawing code reads |
| `panel_box` | The bordered box a panel draws |

## Rules

### Values

- A part takes a look and never a value.
- Every sheet value comes from the sheet alone.
- A role names an ink rather than a colour.
- A palette is a change to the inks alone.
- Every builder is `const fn`.
- A bad hex fails the build at its line.
- A missing field fails the build at its line.

### Tiers

- Mono drops every colour after the sheet resolves.
- Mono keeps both weight sets so a carried meaning still shows.
- Weights at 16 colours only hold where a colour alone cannot carry a meaning.
- An ASCII frame still draws the stand-in for a glyph with an icon. An icon-only glyph has an empty stand-in and draws nothing there.

## Change it safely

1. Add the field to its struct in `look.rs` and its value in `sheet.rs`.
2. Read it in parts by role or glyph or ink name.
3. Run `.skilled/bin/heavy-run run -- env BOTS_TOKENS_WRITE=1 cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --test design_md` from the repository root.
4. Run the gallery test and draw the changed pictures before you commit them.
