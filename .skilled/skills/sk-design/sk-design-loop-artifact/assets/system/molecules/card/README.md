# Card

One item on the board with its state, path, parts, order and agents.

## 1. OVERVIEW

![Card](./card.png)

| Fact | Value |
|---|---|
| Layer | Molecule |
| Code | [`card.css`](./card.css), [`card.js`](./card.js) |
| State bar | 2 px with round ends, as high as the top line |

---

## 2. WHEN TO USE IT

### Use it for

- An item in a lane.

### Use something else

- An item in a box: [Line](../line/README.md).
- All details of an item: [Detail panel](../../organisms/panel/README.md).

---

## 3. ANATOMY

| Slot | Holds | Class |
|---|---|---|
| Top | The folder name and, when needed, a state tag | `.ctop` |
| Title | What the item is about: the note, else the label, else the folder name | `.title` |
| Path | The folder from the opened packet on | `.idline` |
| Reason | Why the state is unknown | `.blocker` |
| Parts | Done and all parts, with a bar | `.subs` |
| Order | What it waits for and what waits for it | `.deps` |
| Agents | Three at most, with effort and command line | `.agents` |

---

## 4. STATES

| State | What changes |
|---|---|
| Waiting, ready | The bar in the state colour and the order in words |
| Trouble | The tag shows, with the reason when the state is unknown |
| Done | The date and the boxes still open |
| Next item | A stronger edge and `Do this next` |
| Hover | A stronger edge and a shadow |

---

## 5. BEHAVIOUR

- A slot without data is left out.
- An agent in flight reads `running now`.
- No agent shows on a done item.

---

## 6. KEYBOARD AND SCREEN READER

- `Return`: opens the detail panel.
- The whole card is one button.

---

## 7. FUNCTIONS

| Function | Gives |
|---|---|
| `card` | The card of an item |
| `itemText` | What the item is about: the note, else the label, else the folder name |
| `waitingCount` | How many open items wait for it |
| `waitingWords` | The same in words |
| `orderLines` | The order lines of the card |
| `agentNames` | The models in one line |
| `agentSpec` | Effort and command line of one agent |
| `agentLines` | The agents on the card |
| `agentList` | The agents in the detail panel |

---

## 8. MORE CLASSES

| Class | Use it for |
|---|---|
| `.crew` | The agents in the detail panel |
| `.waits`, `.state` | Quiet words in a list row |

---

## 9. WHERE IT IS USED

- [Lanes](../../organisms/lanes/README.md)
- [Detail panel](../../organisms/panel/README.md)
- [Overview](../../pages/overview/README.md)
- [List](../../organisms/list/README.md)
- [Decisions](../../pages/decisions/README.md)
