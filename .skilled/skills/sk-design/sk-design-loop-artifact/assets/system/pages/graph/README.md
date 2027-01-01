# Graph

The order of the work: items as nodes, what they wait for as plain wires and what their spec names before them as dashed wires.

## 1. OVERVIEW

![Graph](./graph.png)

| Fact | Value |
|---|---|
| Layer | Page |
| Code | [`graph.css`](./graph.css), [`graph.js`](./graph.js) |
| Address | `#graph` |

---

## 2. WHAT YOU CAN DO

- See what waits for what, and what each spec names as coming before.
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
| Key | What each line in the picture means | `.key` |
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
| A wait wire | A plain line with an arrow head. The item waits for the one before |
| A named-before wire | A thin dashed line with an arrow head. The spec names the phase before. It never decides a state, never flows and never joins the longest chain |
| Work flowing | A wide dashed wire in the state colour |
| Longest chain left | A thick wire in `--ink`, only when the picture holds one |
| A node | The folder name, cut with an ellipsis and whole in `title`. Below it the text of the item, three lines at most, and the badge at the foot. A done node keeps full ink and its softer border |
| Pointer on a node | Its neighbours over both kinds of links stay, the rest dims |
| Replay step | The changed node glows and its wire shows the number. A named-before wire carries it only when no wait wire enters the item |
| No recorded order | Rows below the parts |

---

## 6. BEHAVIOUR

- More than 60 items start with the open work, which keeps the phases before it over `from` as well.
- Items with a link stand in parts that hang together over both kinds of links. Parts stand one below another, and small parts beside each other when they fit the width.
- A part gets one column per step, over `after` and `from` together. A part that is mostly a chain wraps into rows when its columns do not fit the canvas. Each row reads left to right and the next starts at the left below. The wire between rows goes out to the right, down into the gap, left through the gap and into the next node from the left. A part that is no chain keeps one column per step.
- Wires run through the channels between columns and the gaps between rows, so no wire crosses a node.
- The key names only the kinds of line the picture holds. On a narrow page it stands below the canvas, so it covers no node.
- When no chain of work is left, the words under the canvas say so instead of naming a thick line.
- A graph starts at 90 percent or larger, so its text can be read, and pans when it does not fit. `Fit all` may go smaller.
- On a touch screen the first tap shows the links of an item and the second opens it.
- A phone shows a chain one item below another.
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
| `layout` | The place of every item and the route of every wire |
| `roundPath` | A wire as one path with round corners |
| `openItems` | The open work with what waits for it and what its spec names before it |
| `graph` | The whole view |

---

## 9. WHERE IT IS USED

- [Router](../router/README.md)
