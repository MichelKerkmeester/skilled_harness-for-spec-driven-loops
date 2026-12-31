# Bar

The name of the board and the four views.

![Bar](./bar.png)

## Overview

| Fact | Value |
|---|---|
| Layer | Organism |
| Code | [`bar.css`](./bar.css) |
| Classes | `.bar`, `.board-name`, `nav` |
| Script | `markTabs()` in `router.js` |
| Used by | Every view |

## When to use it

### Use it for

- The way between the views.

### Use something else

- A jump inside a view: [route](../route/README.md).

## States

| State | What changes |
|---|---|
| Open view | Heavier words with a line under them |
| Decisions wait | A count beside Decisions |
| Tablet and phone | The name of the board leaves |

## Keyboard and screen reader

- The open view is read as the current page.
- The count is read as "2 waiting".

## Notes for engineers

- It stays at the top. `--bar-clear` tells other parts how much it covers.
