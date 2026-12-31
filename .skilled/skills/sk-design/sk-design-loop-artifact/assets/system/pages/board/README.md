# Board

The items as cards in lanes, the view a board opens with.

![Board](./board.png)

## Overview

| Fact | Value |
|---|---|
| Layer | Page |
| Code | [`board.js`](./board.js) |
| Address | `#board` |

## What you can do

- See all items by state.
- Open a card for its details.
- Move to a lane from a figure.

## Layout

| Area | Holds | Built from |
|---|---|---|
| Lead | Figures, next item, critical path and trouble | [Lead](../../organisms/lead/README.md) |
| Lanes | One lane per state with its cards | [Lanes](../../organisms/lanes/README.md) |

## In light and on a phone

| Light | Phone |
|---|---|
| ![Board in light](./board-light.png) | ![Board on a phone](./board-phone.png) |

## States

| State | What changes |
|---|---|
| Filter | Only the cards that pass show |
| Empty lane | The lane stays, with words |

## Keyboard and screen reader

- `Tab`: moves through the lead and then the cards.

## Where it is used

- [Router](../router/README.md)
