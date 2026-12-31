# Fold list

A long list that opens in steps.

![Fold list](./fold-list.png)

## Overview

| Fact | Value |
|---|---|
| Layer | Molecule |
| Code | [`fold-list.css`](./fold-list.css), [`fold-list.js`](./fold-list.js) |
| Classes | `.more`, `.less` |
| Script | `foldList(box, all, render, options)` |
| Used by | Every list of the board |

## When to use it

### Use it for

- Any list that can grow long.

### Use something else

- A roadmap group, which folds as a whole: [roadmap group](../../organisms/roadmap-group/README.md).

## States

| State | What changes |
|---|---|
| Closed | The first rows with "Show 4 more" |
| Partly open | "Show 24 more of 40" |
| Open | "Show fewer" with the arrow up |

## Keyboard and screen reader

- Focus goes to the first new row.

## Notes for engineers

- The page remembers how far a list was open when the reader comes back.
- Closing scrolls the page along, so the button stays under the pointer.
