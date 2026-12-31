# Panel

Everything the records say about one item.

![Panel](./panel.png)

## Overview

| Fact | Value |
|---|---|
| Layer | Organism |
| Code | [`panel.css`](./panel.css), [`panel.js`](./panel.js) |
| Classes | `dialog`, `.panel-head`, `.panel-body`, `.folder` |
| Script | `showPanel(item, from)`, `cardsLink(group, cls)` |
| Used by | Every row and card |

## When to use it

### Use it for

- The details that are too much for a row.

### Use something else

- Anything a reader must see without a press. That belongs on the page.

## States

| State | What changes |
|---|---|
| Desktop | Slides in from the right |
| Phone | Rises from the bottom, up to 85 percent of the screen |
| Fact missing | Its line is left out |
| Folder cannot be linked | The path stands there as text |

## Keyboard and screen reader

- Focus goes to Close, and back to the row afterwards.
- `Escape` and a press beside the panel close it.

## Notes for engineers

- Only a plain `https` address, or the folder above a local page, may become a link.
