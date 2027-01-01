# Lanes

The columns of the board, one per state, with the cards of that state.

## 1. OVERVIEW

![Lanes](./lanes.png)

| Fact | Value |
|---|---|
| Layer | Organism |
| Code | [`lanes.css`](./lanes.css), [`lanes.js`](./lanes.js) |
| Order | Waiting, ready, running, in review, trouble, done |

---

## 2. WHEN TO USE IT

### Use it for

- All items by state.

### Use something else

- Items by group: [List](../list/README.md).

---

## 3. ANATOMY

| Slot | Holds | Class |
|---|---|---|
| Lane | One state | `.lane` |
| Label | The state on its own ground, with a count | `.lane > header` |
| Cards | Six at most, four in done | `.lane ul` |
| More | Shows the rest of the lane | `.more` |
| Scroll bar | A second one above the lanes | `.track-top` |

---

## 4. STATES

| State | What changes |
|---|---|
| Empty lane | `Nothing here.` in a dashed box |
| Opened lane | All cards, also after a filter |
| Phone | One lane at a time, with trouble first and empty lanes last |

---

## 5. BEHAVIOUR

- Only the label of a lane wears the state colour. Its border is neutral.
- Done shows the newest item first.
- The scroll bar hides when all lanes fit.

---

## 6. KEYBOARD AND SCREEN READER

- `Tab`: moves through the cards of a lane.
- A lane reads its state as its name.

---

## 7. FUNCTIONS

| Function | Gives |
|---|---|
| `lanes` | The scroll bar and the lanes |

---

## 8. WHERE IT IS USED

- [Board](../../pages/board/README.md)
