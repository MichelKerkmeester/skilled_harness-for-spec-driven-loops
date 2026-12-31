# Kanban lane

One state with its cards.

![Kanban lane](./lane.png)

## Overview

| Fact | Value |
|---|---|
| Layer | Organism |
| Code | [`lane.css`](./lane.css), [`lane.js`](./lane.js) |
| Classes | `.lane`, `.lane-head`, `.card`, `.flag` |
| Script | `kanbanLane(state, inLane, none)`, `kanbanCard(item, note, proof)` |
| Used by | Kanban |

## When to use it

### Use it for

- The items of one state.

### Use something else

- Items in the order of the work: [roadmap group](../roadmap-group/README.md).

## States

| State | What changes |
|---|---|
| Hover on a card | A stronger edge and a lighter fill |
| In trouble | The card says why in red words |
| Same note on most cards | The lane says it once, above the cards |

## Keyboard and screen reader

- `Enter` on a card opens the panel.

## Notes for engineers

- Tint, title and icon all come from `--tone`, so a new state needs one colour only.
