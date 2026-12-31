# Kanban

The items as cards, in one lane per state.

![Kanban](./kanban.png)

## Overview

| Fact | Value |
|---|---|
| Layer | Page |
| Code | [`kanban.css`](./kanban.css), [`kanban.js`](./kanban.js) |
| Classes | `.board`, `.lane-picker` |
| Script | `kanban(groupKey)` |
| Used by | The tab Kanban |

## When to use it

### Use it for

- What is open, runs or is in trouble, in all groups or in one.

### Use something else

- The order of the work: [roadmap](../roadmap/README.md).

## States

| State | What changes |
|---|---|
| Lanes do not fit | The board scrolls sideways, and lanes never wrap |
| Nothing found | One sentence with a button to show all |
| Phone | The lanes stand below each other, with buttons to jump |

## Keyboard and screen reader

- The new count is read after a filter changes.

## Notes for engineers

- The chosen group stands in the address, so a link to it can be shared.
