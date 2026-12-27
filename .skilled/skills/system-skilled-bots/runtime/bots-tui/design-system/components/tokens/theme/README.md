# Theme

The drawing flags, tier and palette for one frame.

| Fact | Value |
|---|---|
| Layer | Tokens |
| Rust module | `style` |
| Code | [`mod.rs`](../../../../src/style/mod.rs) |

## When to use it

- To change what a mono theme or an ASCII flag does.
- To change which sheet every theme name draws from.
- To read the palette one theme draws with.
- To add a drawing flag a look carries.

## What it holds

### Theme fields

| Name | Use it for |
|---|---|
| `mono` | Draw without colour |
| `ascii` | Draw with ASCII glyphs only |
| `tier` | The colour tier the terminal takes |
| `name` | The picked theme name. Every name reads the dark sheet |
| `links` | Whether the terminal reads a hyperlink pair |
| `still` | Whether the working mark stands still |
| `nerd_font` | Whether the terminal has a Nerd Font. An ASCII frame draws the stand-in instead of the icon |
| `titled` | Whether each pane gets a title row of its own. It starts false and the screen sets it for each frame |

### Theme methods

| Name | Use it for |
|---|---|
| `new` | Copy the drawing flags and tier out of the options |
| `draws_mono` | Whether the look draws without colour |
| `look` | The look a component draws with |
| `colors` | The palette this theme draws with |

### Palette colours

| Name | Use it for |
|---|---|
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
| `all` | The twelve colours in declaration order |

### Style modules

| Name | Use it for |
|---|---|
| `ascii` | The last ASCII pass symbol table |
| `look` | The sheet types, builders and resolver |
| `metrics` | Sizes the drawing code and key logic both read |
| `sheet` | Inks, roles, glyphs, frames, borders, spacing and surfaces |

## Rules

### Sheet

- A component holds a look for sheet values. Footer arrow words are sheet constants a part may name.
- Every theme name draws the one dark sheet.
- `still` holds the spinner at the working glyph. It holds the star at its first frame.
- The sheet stays the one place a colour is decided.
- The theme tier is read once at start.

### Mono and links

- Mono drops its colours.
- The mono theme picked by name also draws mono.
- A mono palette resets all twelve colours.
- A hyperlink pair is never written in a mono frame.
- A hyperlink pair is never written in an ASCII frame.

## Change it safely

1. Change the flag or palette reading in `mod.rs`.
2. Add the option that feeds it where options are read.
3. Run `.skilled/bin/heavy-run run -- env BOTS_TOKENS_WRITE=1 cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --test design_md` from the repository root.
4. Run the gallery test and draw the changed pictures before you commit them.
