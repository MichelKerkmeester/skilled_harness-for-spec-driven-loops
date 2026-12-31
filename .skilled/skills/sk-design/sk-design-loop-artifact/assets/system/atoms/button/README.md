# Buttons

Buttons, selects and the search field in one shape.

![Buttons](./button.png)

## Overview

| Fact | Value |
|---|---|
| Layer | Atom |
| Code | [`button.css`](./button.css) |
| Height | 32 px, 40 px for touch and 44 px on a phone |

## When to use it

### Use it for

- An action.
- A choice from a list.
- A search.

### Use something else

- A switch between two choices, class `.seg`: [List](../../pages/list/README.md).
- A link to a view: [Router](../../pages/router/README.md).

## Anatomy

| Slot | Holds | Class |
|---|---|---|
| Button | Words or an icon | `.btn` |
| Select | A list of choices | `.sel` |
| Search field | An icon and an input | `.search` |

## Variants

| Value | Looks like | Use it for |
|---|---|---|
| `.btn` | A border on `--surface` | The normal action |
| `.btn.ghost` | No border | A quiet action, such as `Clear` |
| `.btn.sq` | A square | An icon alone |

## States

| State | What changes |
|---|---|
| Hover | `--hover` fills the ground |
| Focus | A line of 2 px in `--accent` |
| Search in use | The line stands around the whole field |

## Keyboard and screen reader

- `Return` or `Space`: presses the button.
- A select and a search field need an `aria-label`.

## Where it is used

- [Detail panel](../../organisms/panel/README.md)
- [List](../../pages/list/README.md)
- [Router](../../pages/router/README.md)
