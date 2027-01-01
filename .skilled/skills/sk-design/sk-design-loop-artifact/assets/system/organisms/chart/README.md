# Charts

The two charts of the overview and the grid they stand in.

## 1. OVERVIEW

![Charts](./chart.png)

| Fact | Value |
|---|---|
| Layer | Organism |
| Code | [`chart.css`](./chart.css), [`chart.js`](./chart.js) |
| Kind | Drawn by hand, no chart library |

---

## 2. WHEN TO USE IT

### Use it for

- Progress per group.
- The share of each state.

### Use something else

- One share: [Meter](../../atoms/meter/README.md).

---

## 3. ANATOMY

| Slot | Holds | Class |
|---|---|---|
| Bar per group | Done, in review, running, trouble and open | `.crow` |
| Axis and legend | Counts and state words | `.axis`, `.legend` |
| Donut | The share of each of the six states | `.donut` |
| Grid | Two boxes beside each other | `.bento` |

---

## 4. STATES

| State | What changes |
|---|---|
| Hover | `--hover` fills the row of a group |
| Filter | Both charts count only what passes |
| Under 1180 px | The boxes stand below each other |

---

## 5. BEHAVIOUR

- The longest bar is the largest group.
- A press on a group opens the board on that group.

---

## 6. KEYBOARD AND SCREEN READER

- `Return`: opens the board on that group.
- A bar reads its group and all its counts.
- The donut is hidden. Its list says the numbers.

---

## 7. FUNCTIONS

| Function | Gives |
|---|---|
| `groupChart` | The bar chart |
| `stateDonut` | The donut and its list |

---

## 8. WHERE IT IS USED

- [Overview](../../pages/overview/README.md)
