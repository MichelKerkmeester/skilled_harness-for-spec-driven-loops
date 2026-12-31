# List

Every item as a row, in groups that fold.

![List](./list.png)

## Overview

| Fact | Value |
|---|---|
| Layer | Page |
| Code | [`list.css`](./list.css), [`list.js`](./list.js) |
| Address | `#list` |

## What you can do

- Read all items in one column.
- Group them by group or by state.
- Show only the work that is ready.

## Layout

| Area | Holds | Built from |
|---|---|---|
| Figures | The strip of the lead alone | [Lead](../../organisms/lead/README.md) |
| Head | The count, the two groupings and the ready switch | `.listbox > header` |
| Group | A title that folds, with its count | `.lgroup` |
| Row | State icon, title, path, words and a date | `.lrow` |

## In light and on a phone

| Light | Phone |
|---|---|
| ![List in light](./list-light.png) | ![List on a phone](./list-phone.png) |

## States

| State | What changes |
|---|---|
| Nothing matches | `No item matches.` with a button `Show all` |
| Large board | Finished groups start closed |
| Search | Every group opens, so no match stays hidden |
| By state | Trouble comes first and done last |

## Keyboard and screen reader

- `Return`: opens an item or folds a group.
- A group title reads whether it is open.
- The focus stays on a switch after a press.

## Functions

| Function | Gives |
|---|---|
| `listRows` | The groups with their rows |

## More classes

| Class | Use it for |
|---|---|
| `.seg` | A switch between two choices, also in the graph |
| `.toggle` | A switch that is on or off |

## Where it is used

- [Router](../router/README.md)
