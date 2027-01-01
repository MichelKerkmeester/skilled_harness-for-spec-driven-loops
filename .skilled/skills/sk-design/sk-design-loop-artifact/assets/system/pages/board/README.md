# Board

The items as cards in lanes, the view a board opens with.

## 1. OVERVIEW

![Board](./board.png)

| Fact | Value |
|---|---|
| Layer | Page |
| Code | [`board.js`](./board.js) |
| Address | `#board` |

---

## 2. WHAT YOU CAN DO

- See all items by state.
- Open a card for its details.
- Move to a lane from a figure.

---

## 3. LAYOUT

| Area | Holds | Built from |
|---|---|---|
| Lead | Figures, next item, critical path and trouble | [Lead](../../organisms/lead/README.md) |
| Lanes | One lane per state with its cards | [Lanes](../../organisms/lanes/README.md) |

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

---

## 6. KEYBOARD AND SCREEN READER

- `Tab`: moves through the lead and then the cards.

---

## 7. WHERE IT IS USED

- [Router](../router/README.md)
