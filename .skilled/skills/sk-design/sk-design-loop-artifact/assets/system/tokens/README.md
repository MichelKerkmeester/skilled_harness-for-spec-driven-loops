# Tokens

Every colour and every length of the page, by name.

![Colours in dark](./palette.png)

## Overview

| Fact | Value |
|---|---|
| Layer | Tokens |
| Code | [`palette.css`](./palette.css), [`sizes.css`](./sizes.css) |
| Values | In the two files and in [`DESIGN.md`](../../../DESIGN.md) |

## In light

![Colours in light](./palette-light.png)

## Sizes

![Sizes](./sizes.png)

## When to use it

- Every colour and every length of 3 px or more in a part.

## What it holds

### Colours

| Name | Use it for |
|---|---|
| `--canvas`, `--surface`, `--lane` | The page, a card and a lane |
| `--ink`, `--ink-2`, `--muted` | Main text, second text and facts |
| `--line`, `--line-2` | A border and a stronger border |
| `--waiting` to `--done` | The state colours, each with a `-text` and a `-soft` partner |
| `--gold`, `--gold-line`, `--gold-soft` | The item to do next and its path |

### Lengths

| Name | Use it for |
|---|---|
| `--t-xs` to `--t-xl` | Text steps |
| `--w`, `--w-b`, `--w-h` | Weights |
| `--r-s` to `--pill` | Corners |
| `--s-3` to `--s-460` | Gaps, padding and sizes, named by their value |

## Rules

- One `light-dark()` value holds both themes of a colour.
- Text shades pass 4.5 to 1.
- A media query keeps its own number, because it cannot read a token.

## Change it safely

1. Change the value in its file, or add a token there.
2. Bring the table in `DESIGN.md` up to date.
3. Build the previews and draw the pictures again, as [`assets/README.md`](../../README.md) says.
