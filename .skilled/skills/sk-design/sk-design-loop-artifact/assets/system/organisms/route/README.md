# Route

The line of groups above the roadmap.

![Route](./route.png)

## Overview

| Fact | Value |
|---|---|
| Layer | Organism |
| Code | [`route.css`](./route.css), [`route.js`](./route.js) |
| Classes | `.route`, `.route-count`, `.route-name` |
| Script | `route()` |
| Used by | The roadmap |

## When to use it

### Use it for

- The progress of every group in one look.
- A jump to a group.

### Use something else

- The way between views: [bar](../bar/README.md).

## States

| State | What changes |
|---|---|
| In trouble or live | The state icon stands beside the number |
| Phone | Only the number and the bar show |

## Keyboard and screen reader

- It is read as the navigation "Jump to group", with the name of each group.

## Notes for engineers

- It stays under the bar while the page scrolls.
