# Icons

Small drawings for a state, a view or a control.

![Icons](./icon.png)

## Overview

| Fact | Value |
|---|---|
| Layer | Atom |
| Code | [`icon.css`](./icon.css), [`icon.js`](./icon.js) |
| Size | 15 px |

## When to use it

### Use it for

- The state of an item, beside its word.
- A view, a control or a sign.

### Use something else

- The state as a label: [Tags](../tag/README.md).

## Anatomy

| Slot | Holds | Class |
|---|---|---|
| State icon | One of six states, in the state colour | `.ic` |
| Navigation icon | One shape, in the colour of the text beside it | `.nav-ic` |

## States

| State | What changes |
|---|---|
| Waiting | A ring of dashes |
| Ready | A ring with a play sign |
| Running | A ring, half filled |
| In review | A ring with a dot |
| Trouble | A filled circle with an exclamation mark |
| Done | A filled circle with a check |

## Behaviour

- `STATE_WORDS` holds the word of each state.
- `FLAG_WORDS` holds the reason of an item in trouble.
- The shape differs per state, so colour is never the only sign.

## Keyboard and screen reader

- An icon is hidden from a screen reader. A button with only an icon needs an `aria-label`.

## Functions

| Function | Gives |
|---|---|
| `stateIcon` | The icon of a state |
| `navIcon` | The icon of a view or a control |

## Where it is used

- [Line](../../molecules/line/README.md)
- [Lead](../../organisms/lead/README.md)
- [Detail panel](../../organisms/panel/README.md)
- [List](../../pages/list/README.md)
- [Graph](../../pages/graph/README.md)
- [Decisions](../../pages/decisions/README.md)
- [Router](../../pages/router/README.md)
