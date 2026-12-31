# Item row

One item in a list, with its state, its note and its facts.

![Item row](./item-row.png)

## Overview

| Fact | Value |
|---|---|
| Layer | Molecule |
| Code | [`item-row.css`](./item-row.css), [`item-row.js`](./item-row.js) |
| Classes | `.row`, `.row-end`, `.row-sub` |
| Script | `itemRow(item, end, facts)`, `statusRow(item)`, `otherRow(job)` |
| Used by | The overview and Other work on the roadmap |

## When to use it

### Use it for

- An item in a list that a reader can open.

### Use something else

- An item inside a roadmap group: [roadmap group](../../organisms/roadmap-group/README.md).
- A title with nothing to open: [fact](../fact/README.md).

## States

| State | What changes |
|---|---|
| Hover and press | A fill behind the whole row |
| In trouble | The icon and the words at the right turn red |
| Phone | The state moves under the title |

## Keyboard and screen reader

- `Enter` opens the panel.
- A row that shows only a date still reads its state.

## Notes for engineers

- In a list without a box the fill reaches ten pixels past the text.
