# Detail panel

All that is known of one item, at the right side of the window.

![Detail panel](./panel.png)

## Overview

| Fact | Value |
|---|---|
| Layer | Organism |
| Code | [`panel.css`](./panel.css), [`panel.js`](./panel.js) |
| Width | 460 px, the whole width on a phone |

## When to use it

### Use it for

- The details of an item, from any view.

### Use something else

- A summary: [Card](../../molecules/card/README.md).

## Anatomy

| Slot | Holds | Class |
|---|---|---|
| Head | Group, folder name and spec title | `.phead` |
| Spec folder | The path, a copy button and the documents | `.where`, `.files` |
| Facts | State, proof and last change | `.facts` |
| Agents | Every agent with its role | `.crew` |
| Reason and note | Why it is in trouble, else what happens | `.why`, `.note` |
| Order | What comes before and after | `.links` |
| Parts and history | Rows with a state icon | `.hist` |

## States

| State | What changes |
|---|---|
| Copied | The button reads `Copied` |
| Copy refused | The button reads `Select the path` |
| No data | The slot is left out. Only a missing note is named |

## Behaviour

- A press outside the panel closes it.
- A linked item takes the place of the present one.

## Keyboard and screen reader

- `Esc`: closes the panel.
- The panel reads the folder name as its title.
- The focus stays inside while it is open.

## Functions

| Function | Gives |
|---|---|
| `showPanel` | Nothing. It fills and opens the panel |
| `copyButton` | A button that copies a path |

## More classes

| Class | Use it for |
|---|---|
| `.link` | A row that moves the panel to another item |
| `.path` | A path that may break anywhere |

## Where it is used

- [Card](../../molecules/card/README.md)
- [Line](../../molecules/line/README.md)
- [Lead](../lead/README.md)
- [List](../../pages/list/README.md)
- [Graph](../../pages/graph/README.md)
