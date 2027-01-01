# Line

Rows for a box: one item, or one question for the reader.

## 1. OVERVIEW

![Line](./line.png)

| Fact | Value |
|---|---|
| Layer | Molecule |
| Code | [`line.css`](./line.css), [`line.js`](./line.js) |
| Row padding | 10 px and 18 px |

---

## 2. WHEN TO USE IT

### Use it for

- A short list of items in a box.
- A question that waits for an answer.

### Use something else

- An item on the board: [Card](../card/README.md).

---

## 3. ANATOMY

| Slot | Holds | Class |
|---|---|---|
| Box | A title, a second line and the rows | `.box` |
| Row | State icon, the folder name as the caption, the description as the larger text, a last line and a date | `.line` |
| Question | Group, title, detail and advice | `.ask` |
| Advice | What the board recommends | `.adv` |
| Empty | One line of words | `.none` |

---

## 4. STATES

| State | What changes |
|---|---|
| Hover | `--hover` fills a row that can be pressed |
| No rows | The box says so in words |
| No advice | The question stands without the advice box |

---

## 5. KEYBOARD AND SCREEN READER

- `Return`: opens the detail panel of a row.
- A question is text and takes no key.

---

## 6. FUNCTIONS

| Function | Gives |
|---|---|
| `panel` | The box |
| `itemLine` | One item as a row |
| `partHead` | The head of a part of a page |
| `emptyLine` | The words of an empty box |
| `question` | One question |

---

## 7. MORE CLASSES

| Class | Use it for |
|---|---|
| `.page` | The title of a page without a filter |

---

## 8. WHERE IT IS USED

- [Overview](../../pages/overview/README.md)
- [Decisions](../../pages/decisions/README.md)
