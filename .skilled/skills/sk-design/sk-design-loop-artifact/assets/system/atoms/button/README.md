# Button

The one button face, also worn by a link that acts like a button.

![Button](./button.png)

## Overview

| Fact | Value |
|---|---|
| Layer | Atom |
| Code | [`button.css`](./button.css), [`button.js`](./button.js) |
| Classes | `.button`, `.button.quiet` |
| Script | `button(cls, onclick, ...kids)` |
| Used by | The page head, the panel, the lane picker and empty views |

## When to use it

### Use it for

- An action on the page, such as Open all.
- A switch, with `aria-pressed`.

### Use something else

- A row or a card that opens the panel: [item row](../../molecules/item-row/README.md).
- The rest of a long list: [fold list](../../molecules/fold-list/README.md).

## States

| State | What changes |
|---|---|
| Hover | The fill takes `--background-hover` |
| On | A tick, a stronger edge and `--surface-selected` |
| Quiet | No edge and no fill, for the lesser of two actions |

## Keyboard and screen reader

- `Enter` and `Space` press it.
- A switch reads as pressed or not pressed.

## Notes for engineers

- It is 42 pixels high, and 44 on a touch screen.
