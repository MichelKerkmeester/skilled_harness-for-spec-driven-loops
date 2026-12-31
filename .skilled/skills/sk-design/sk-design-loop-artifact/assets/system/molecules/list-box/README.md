# List box

The two frames of a list, and the sentence that stands in an empty one.

![List box](./list-box.png)

## Overview

| Fact | Value |
|---|---|
| Layer | Molecule |
| Code | [`list-box.css`](./list-box.css) |
| Classes | `.box`, `.plain`, `.empty`, `.empty-page` |
| Script | `plainList()` in `section.js` |
| Used by | Every view |

## When to use it

### Use it for

- `.box` for a list or an empty view that stands alone.
- `.plain` for a list under a title, with lines between the rows.

### Use something else

- Cards beside each other: [lane](../../organisms/lane/README.md).

## States

| State | What changes |
|---|---|
| Empty list | One quiet sentence |
| Empty view | One sentence in the middle, with a button when there is a way back |

## Notes for engineers

- Keep it to one frame. A box inside a box makes the page look busy.
