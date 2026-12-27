# Sizes and breakpoints

The sizes the frame and the key logic both read so they cannot drift apart.

| Fact | Value |
|---|---|
| Layer | Tokens |
| Rust module | `style::metrics` |
| Code | [`metrics.rs`](../../../../src/style/metrics.rs) |

## When to use it

- To change the smallest frame the shell draws.
- To change a width where a screen takes its narrow form.
- To change a panel size or a composer size the key logic measures.
- To know which size a frame height decides.

## What it holds

### Shell floor

| Name | Use it for |
|---|---|
| `MIN_COLS` | The narrowest frame the shell draws |
| `MIN_ROWS` | The shortest frame the shell draws |
| `CHROME_ROWS` | The header line rows plus the status bar rows |
| `BODY_MARGIN` | Page columns at each side of the body |

### Breakpoints

| Name | Use it for |
|---|---|
| `TITLE_ROW_FROM_ROWS` | Frame rows that give each pane a title row |
| `titles_rows` | Whether a frame of given rows gives title rows |
| `NARROW_BELOW` | The width below which narrow forms draw |
| `LIVE_PANEL_FROM` | The width from which the live view draws its header |
| `QUESTION_PAGE_BELOW` | The width below which an open question takes the page |

### Panels

| Name | Use it for |
|---|---|
| `PANEL_MAX_COLS` | A panel widest width |
| `PANEL_MARGIN` | Columns a panel gives up to the body |
| `PANEL_PADDING` | Padding inside a panel border |

### Composer and help

| Name | Use it for |
|---|---|
| `COMPOSER_FRAMED_ROWS` | Text rows from which the composer draws its rules |
| `composer_max_rows` | Rows the input grows to at most for a terminal height. It is thirty percent of the rows and at least five rows |
| `HELP_CELL` | Columns one help label holds |
| `HELP_DESCRIPTION_MIN` | Fewest columns a key description keeps beside its cell |

## Rules

### Key logic

- The frame and the key logic read the same size.
- No key acts on the resize line below the floor.
- No key counts a row the frame does not draw.

### Narrow width

- Below `NARROW_BELOW` the header drops words a wide row holds.
- Below `NARROW_BELOW` the page never takes the wide form.
- Below `NARROW_BELOW` no schedule line stands.
- A health sheet stacks a value under its label below that width.
- The live view shortens words below that width.
- The live view also drops the clock column below that width.

### Composer

- A conversation composer draws its rules at every height. Another screen needs `COMPOSER_FRAMED_ROWS` body rows.

## Change it safely

1. Change the constant here in `metrics.rs`.
2. Keep the frame reading and the key reading on the same constant.
3. Run `.skilled/bin/heavy-run run -- env BOTS_TOKENS_WRITE=1 cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --test design_md` from the repository root.
4. Run the gallery test and draw the changed pictures before you commit them.
