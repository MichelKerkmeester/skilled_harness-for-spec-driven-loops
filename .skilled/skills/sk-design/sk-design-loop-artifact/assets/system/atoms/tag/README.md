# Tags

Small labels for a state, a file, a count or a group.

![Tags](./tag.png)

## Overview

| Fact | Value |
|---|---|
| Layer | Atom |
| Code | [`tag.css`](./tag.css), [`tag.js`](./tag.js) |
| Text | `--t-xs`, 11 px |

## When to use it

### Use it for

- A state that needs a word on a card.
- The name of a file.
- A count beside a title.

### Use something else

- The state as a sign: [Icons](../icon/README.md).

## Anatomy

| Slot | Holds | Class |
|---|---|---|
| State tag | The word of a state on its soft ground | `.tag` |
| Chip | A file name or a group | `.chip` |
| Count | A number | `.count` |
| Kicker | The group above a title | `.kicker` |

## States

| State | What changes |
|---|---|
| Trouble | The tag gives the reason, such as `Check failed` |
| Next item | The tag reads `Do this next` |
| Any other state | The tag gives the word of the state |

## Behaviour

- A card shows a tag only in trouble and on the next item. The lane says the rest.

## Keyboard and screen reader

- The words are read as plain text.

## Functions

| Function | Gives |
|---|---|
| `stateTag` | The state tag of an item |

## Where it is used

- [Card](../../molecules/card/README.md)
- [Line](../../molecules/line/README.md)
- [Detail panel](../../organisms/panel/README.md)
- [Lanes](../../organisms/lanes/README.md)
- [List](../../pages/list/README.md)
- [Graph](../../pages/graph/README.md)
- [Decisions](../../pages/decisions/README.md)
