# State icon

The mark of a state, always beside its word, and the arrow for folds and links.

![State icon](./icon.png)

## Overview

| Fact | Value |
|---|---|
| Layer | Atom |
| Code | [`icon.css`](./icon.css), [`icon.js`](./icon.js) |
| Classes | `.state-icon`, `.caret` |
| Script | `stateIcon(kind)`, `caret()` |
| Used by | Rows, cards, lanes, the route and the panel |

## When to use it

### Use it for

- The state of an item, a lane or a group.
- An arrow that says a press opens or leads somewhere.

### Use something else

- A count of items in one state: a [tag](../tag/README.md).

## States

| State | What changes |
|---|---|
| `open` | An empty ring |
| `running` | A half filled ring in amber |
| `review` | A ring with a dot in blue |
| `done` | A soft green disc with a tick |
| `trouble` | A full red disc with an exclamation mark |
| `question-mark` | A ring with a question mark, for a decision that waits |

## Keyboard and screen reader

- The icon is hidden from a screen reader, because the word beside it says the same.

## Notes for engineers

- The inside takes `--face`, the colour of the surface it stands on. A part with its own surface sets it again.
