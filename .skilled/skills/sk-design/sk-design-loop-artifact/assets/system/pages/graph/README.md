# Graph

The order of the work: items as nodes, what they wait for as wires.

## 1. OVERVIEW

![Graph](./graph.png)

| Fact | Value |
|---|---|
| Layer | Page |
| Code | [`graph.css`](./graph.css), [`graph.js`](./graph.js) |
| Address | `#graph` |

---

## 2. WHAT YOU CAN DO

- See what waits for what.
- Play the recorded history step by step.
- Zoom, or fit the whole graph.

---

## 3. LAYOUT

| Area | Holds | Built from |
|---|---|---|
| Figures | The strip of the lead alone | [Lead](../../organisms/lead/README.md) |
| Switch | Open work or everything, on a large board | `.which` |
| Canvas | Nodes and wires on a grid of dots | `.canvas` |
| Zoom | Larger, smaller and fit all | `.zoom` |
| Key | What the two marked wires mean | `.key` |
| Replay | Step, play and a slider | `.replay` |

---

## 4. IN LIGHT AND ON A PHONE

| Light | Phone |
|---|---|
| ![Graph in light](./graph-light.png) | ![Graph on a phone](./graph-phone.png) |

---

## 5. STATES

| State | What changes |
|---|---|
| Work flowing | A wide dashed wire in the state colour |
| Longest chain left | A thick wire in `--ink` |
| Pointer on a node | Its neighbours stay, the rest dims |
| Replay step | The changed node glows and its wire shows the number |
| No recorded order | Rows below the graph |

---

## 6. BEHAVIOUR

- More than 60 items start with the open work.
- A long history plays faster.
- The step goes back to the present when you leave the view.

---

## 7. KEYBOARD AND SCREEN READER

- `Tab`: moves through the nodes.
- `Left` and `Right` on the slider: move one step.
- The words under the canvas are read at each step.

---

## 8. FUNCTIONS

| Function | Gives |
|---|---|
| `layout` | The position of every item |
| `openItems` | The open work with what it waits for |
| `graph` | The whole view |

---

## 9. WHERE IT IS USED

- [Router](../router/README.md)
