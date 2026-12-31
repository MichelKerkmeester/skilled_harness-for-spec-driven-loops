# Line

Rows for a box: one item, or one question for the reader.

![Line](./line.png)

## Overview

| Fact | Value |
|---|---|
| Layer | Molecule |
| Code | [`line.css`](./line.css), [`line.js`](./line.js) |
| Row padding | 10 px and 18 px |

## When to use it

### Use it for

- A short list of items in a box.
- A question that waits for an answer.

### Use something else

- An item on the board: [Card](../card/README.md).

## Anatomy

| Slot | Holds | Class |
|---|---|---|
| Box | A title, a second line and the rows | `.box` |
| Row | State icon, title, second line and a date | `.line` |
| Question | Group, title, detail and advice | `.ask` |
| Advice | What the board recommends | `.adv` |
| Empty | One line of words | `.none` |

## States

| State | What changes |
|---|---|
| Hover | `--hover` fills a row that can be pressed |
| No rows | The box says so in words |
| No advice | The question stands without the advice box |

## Keyboard and screen reader

- `Return`: opens the detail panel of a row.
- A question is text and takes no key.

## Functions

| Function | Gives |
|---|---|
| `panel` | The box |
| `itemLine` | One item as a row |
| `emptyLine` | The words of an empty box |
| `question` | One question |

## More classes

| Class | Use it for |
|---|---|
| `.page` | The title of a page without a filter |

## Where it is used

- [Overview](../../pages/overview/README.md)
- [Decisions](../../pages/decisions/README.md)
