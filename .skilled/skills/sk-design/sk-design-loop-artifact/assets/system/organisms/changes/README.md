# Changes

How a thing worked before, what changed and how it works now.

## 1. OVERVIEW

![Changes](./changes.png)

| Fact | Value |
|---|---|
| Layer | Organism |
| Code | [`changes.css`](./changes.css), [`changes.js`](./changes.js) |

---

## 2. WHEN TO USE IT

### Use it for

- What is different for somebody who uses the result.

### Use something else

- What was decided and why: a row of [Line](../../molecules/line/README.md).

---

## 3. ANATOMY

| Slot | Holds | Class |
|---|---|---|
| Topics | The cards in a grid, one to three columns, each at least 460 px wide | `.topics` |
| Topic | A title, three texts and its specs, at most 960 px wide | `.topic` |
| Before | How it worked, on a deeper ground | `.step.before` |
| What changed | What is different | `.step.change` |
| How it works now | What the reader does and sees, on a raised ground | `.step.after` |
| Related specs | One button per spec, with its state | `.specs` |

---

## 4. STATES

| State | What changes |
|---|---|
| No spec on this board | The row of specs is left out |
| Wide screen | Two or more topics stand beside each other |
| A topic of 680 px or less, or a phone | The three texts stand under each other |

---

## 5. KEYBOARD AND SCREEN READER

- `Tab`: moves through the specs. `Return` opens one.
- Each text has its own heading below the title of the topic.

---

## 6. FUNCTIONS

| Function | Gives |
|---|---|
| `changeBox` | One topic with its three texts and its specs |
| `changeSpecs` | The buttons of the related specs |

---

## 7. WHERE IT IS USED

- [Overview](../../pages/overview/README.md)
