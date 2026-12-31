# Page head

The name of a view with its count and its controls.

![Page head](./page-head.png)

## Overview

| Fact | Value |
|---|---|
| Layer | Molecule |
| Code | [`page-head.css`](./page-head.css) |
| Classes | `.page-head` |
| Script | `pageHead(title, count, ...controls)` in `section.js` |
| Used by | Roadmap, Kanban and Decisions |

## When to use it

### Use it for

- The top of a view.

### Use something else

- The overview, which opens with the progress.

## States

| State | What changes |
|---|---|
| Small tablet and phone | The controls move under the name |

## Keyboard and screen reader

- The count on Kanban is read again after a filter changes.
