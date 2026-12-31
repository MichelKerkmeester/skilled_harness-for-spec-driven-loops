# Roadmap group

One group of the work that folds open to its items.

![Roadmap group](./roadmap-group.png)

## Overview

| Fact | Value |
|---|---|
| Layer | Organism |
| Code | [`roadmap-group.css`](./roadmap-group.css), [`roadmap-group.js`](./roadmap-group.js) |
| Classes | `.group`, `.group-head`, `.stop`, `.links` |
| Script | `roadmapGroup(group)` |
| Used by | The roadmap |

## When to use it

### Use it for

- A phase or a group with its items in order.

### Use something else

- The progress of all groups at a glance: [route](../route/README.md).

## States

| State | What changes |
|---|---|
| Closed | The name, tags, progress and count |
| Open | The decisions that wait, the items and the links |
| Done | The line turns green |
| In trouble or running | The title of that item is heavier |

## Keyboard and screen reader

- `Enter` on the head opens and closes the group.

## Notes for engineers

- The line has no gap. Every row draws its own piece from its top to its bottom.
- The items are drawn on the first opening.
