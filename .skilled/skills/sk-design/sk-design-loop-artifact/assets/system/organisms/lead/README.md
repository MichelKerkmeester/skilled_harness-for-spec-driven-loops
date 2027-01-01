# Lead

What stands above the overview and the board: figures, the next item, the critical path and trouble.

## 1. OVERVIEW

![Lead](./lead.png)

| Fact | Value |
|---|---|
| Layer | Organism |
| Code | [`lead.css`](./lead.css), [`lead.js`](./lead.js) |
| State bar | 2 px with round ends, left in a figure |

---

## 2. WHEN TO USE IT

### Use it for

- The first answer a reader looks for: how far is it, and what is next.

### Use something else

- The share of all states: [Charts](../chart/README.md).

---

## 3. ANATOMY

| Slot | Holds | Class |
|---|---|---|
| Figures | Progress, running, waiting, trouble and questions | `.figs` |
| Next item | The ready item that opens the way for the most others | `.next` |
| Critical path | The longest chain of open work, six steps at most | `.crit` |
| Trouble line | Every item in trouble with its reason | `.warn` |

---

## 4. STATES

| State | What changes |
|---|---|
| No trouble | The figure reads `all clear` and the line is left out |
| Nothing ready | The next item is left out |
| Phone | Four figures without second lines. Path and trouble scroll sideways |

---

## 5. BEHAVIOUR

- A figure moves to its lane or to its group when the board shows a list. From another view it opens the board first.
- The figures follow the chosen group.
- The graph shows the figures alone.

---

## 6. KEYBOARD AND SCREEN READER

- `Return`: opens the item or moves to the lane.
- A step of the path reads its title and its state.

---

## 7. FUNCTIONS

| Function | Gives |
|---|---|
| `figures` | The strip of figures |
| `lead` | All four slots |
| `goLane` | Nothing. It moves to the items of a state |

---

## 8. MORE CLASSES

| Class | Use it for |
|---|---|
| `.flag` | The words `Do this next` and `Advice` |
| `.node-pill` | One step of the critical path |

---

## 9. WHERE IT IS USED

- [Overview](../../pages/overview/README.md)
- [Board](../../pages/board/README.md)
- [Graph](../../pages/graph/README.md)
