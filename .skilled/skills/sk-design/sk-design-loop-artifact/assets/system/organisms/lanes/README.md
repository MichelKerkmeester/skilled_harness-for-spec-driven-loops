# Lanes

The columns of the board, one per state, with the cards of that state.

![Lanes](./lanes.png)

## Overview

| Fact | Value |
|---|---|
| Layer | Organism |
| Code | [`lanes.css`](./lanes.css), [`lanes.js`](./lanes.js) |
| Order | Waiting, ready, running, in review, trouble, done |

## When to use it

### Use it for

- All items by state.

### Use something else

- Items by group: [List](../../pages/list/README.md).

## Anatomy

| Slot | Holds | Class |
|---|---|---|
| Lane | One state | `.lane` |
| Label | The state on its own ground, with a count | `.lane > header` |
| Cards | Six at most, four in done | `.lane ul` |
| More | Shows the rest of the lane | `.more` |
| Scroll bar | A second one above the lanes | `.track-top` |

## States

| State | What changes |
|---|---|
| Empty lane | `Nothing here.` in a dashed box |
| Opened lane | All cards, also after a filter |
| Phone | One lane at a time, with trouble first |

## Behaviour

- Only the label and the edge of a lane wear the state colour.
- Done shows the newest item first.
- The scroll bar hides when all lanes fit.

## Keyboard and screen reader

- `Tab`: moves through the cards of a lane.
- A lane reads its state as its name.

## Functions

| Function | Gives |
|---|---|
| `lanes` | The scroll bar and the lanes |

## Where it is used

- [Board](../../pages/board/README.md)
