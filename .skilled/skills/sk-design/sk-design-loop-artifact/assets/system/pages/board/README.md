# Board

The items as cards in lanes or as rows in a list, the view a board opens with.

## 1. OVERVIEW

![Board](./board.png)

| Fact | Value |
|---|---|
| Layer | Page |
| Code | [`board.css`](./board.css), [`board.js`](./board.js) |
| Address | `#board` |

---

## 2. WHAT YOU CAN DO

- See all items by state.
- Switch between cards in lanes and rows in a list with `View type`. The choice is remembered in this browser under `board-view`.
- Open an item for its details.
- Move to a lane from a figure.

---

## 3. LAYOUT

| Area | Holds | Built from |
|---|---|---|
| Lead | Figures, next item, critical path and trouble | [Lead](../../organisms/lead/README.md) |
| View type | The switch between cards and rows, above the items | `.viewtype` |
| Lanes | One lane per state with its cards | [Lanes](../../organisms/lanes/README.md) |
| List | Every item as a row, when the switch says list | [List](../../organisms/list/README.md) |

---

## 4. IN LIGHT AND ON A PHONE

| Light | Phone |
|---|---|
| ![Board in light](./board-light.png) | ![Board on a phone](./board-phone.png) |

---

## 5. STATES

| State | What changes |
|---|---|
| Filter | Only the cards that pass show |
| Empty lane | The lane stays, with words |
| The old address `#list` | The board opens with the list |

---

## 6. KEYBOARD AND SCREEN READER

- `Tab`: moves through the lead and then the cards.

---

## 7. FUNCTIONS

| Function | Gives |
|---|---|
| `setViewType` | Nothing. It chooses cards or rows and remembers the choice |
| `viewTypeSwitch` | The switch between cards and rows, with its hint |

---

## 8. WHERE IT IS USED

- [Router](../router/README.md)
