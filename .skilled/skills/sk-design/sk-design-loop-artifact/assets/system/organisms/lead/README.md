# Lead

What stands above the overview and the board: figures, the next item, the critical path and trouble.

![Lead](./lead.png)

## Overview

| Fact | Value |
|---|---|
| Layer | Organism |
| Code | [`lead.css`](./lead.css), [`lead.js`](./lead.js) |
| State bar | 2 px with round ends, left in a figure |

## When to use it

### Use it for

- The first answer a reader looks for: how far is it, and what is next.

### Use something else

- The share of all states: [Charts](../chart/README.md).

## Anatomy

| Slot | Holds | Class |
|---|---|---|
| Figures | Progress, running, waiting, trouble and questions | `.figs` |
| Next item | The ready item that opens the way for the most others | `.next` |
| Critical path | The longest chain of open work, six steps at most | `.crit` |
| Trouble line | Every item in trouble with its reason | `.warn` |

## States

| State | What changes |
|---|---|
| No trouble | The figure reads `all clear` and the line is left out |
| Nothing ready | The next item is left out |
| Phone | Four figures without second lines. Path and trouble scroll sideways |

## Behaviour

- A figure moves to its lane. From another view it opens the board first.
- The figures follow the chosen group.
- List and graph show the figures alone.

## Keyboard and screen reader

- `Return`: opens the item or moves to the lane.
- A step of the path reads its title and its state.

## Functions

| Function | Gives |
|---|---|
| `figures` | The strip of figures |
| `lead` | All four slots |
| `goLane` | Nothing. It moves to the lane of a state |

## More classes

| Class | Use it for |
|---|---|
| `.flag` | The words `Do this next` and `Advice` |
| `.node-pill` | One step of the critical path |

## Where it is used

- [Overview](../../pages/overview/README.md)
- [Board](../../pages/board/README.md)
- [List](../../pages/list/README.md)
- [Graph](../../pages/graph/README.md)
