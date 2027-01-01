# Detail panel

All that is known of one item, at the right side of the window.

## 1. OVERVIEW

![Detail panel](./panel.png)

| Fact | Value |
|---|---|
| Layer | Organism |
| Code | [`panel.css`](./panel.css), [`panel.js`](./panel.js) |
| Width | 460 px, 722 px while a document is open, the whole width on a phone |

---

## 2. WHEN TO USE IT

### Use it for

- The details of an item, from any view.

### Use something else

- A summary: [Card](../../molecules/card/README.md).

---

## 3. ANATOMY

| Slot | Holds | Class |
|---|---|---|
| Head | Folder name as the caption, what the item is about as the title | `.phead` |
| Reason | Why it is in trouble, first below the head | `.why` |
| Facts | Group, state, proof and last change | `.facts` |
| Spec folder | The path, a copy button and the file tree | `.where`, `.ftree` |
| Agents | Every agent with its role | `.crew` |
| Order | What comes before and after, each with its folder, text and state | `.links` |
| Parts and history | Rows with a state icon | `.hist` |
| Reader | The head and the text of one document, in place of the item | `.phead`, `.doc` |

---

## 4. STATES

| State | What changes |
|---|---|
| Copied | The button reads `Copied` |
| Copy refused | The button reads `Select the path` |
| Reading a document | The panel is wider and its head shows the folder and the file |
| No data | The slot is left out. Only a missing note is named |

---

## 5. BEHAVIOUR

- A press outside the panel closes it.
- A linked item takes the place of the present one.
- A file with a text opens the reader in the same panel: [Files](../files/README.md).
- Back returns to the item at the same scroll place, with the focus on the file.
- The panel is wider while it shows a document.

---

## 6. KEYBOARD AND SCREEN READER

- `Esc`: closes the panel.
- The panel reads what the item is about as its title.
- The focus stays inside while it is open.
- The focus goes to the head of a document. Back returns it to the file.

---

## 7. FUNCTIONS

| Function | Gives |
|---|---|
| `showPanel` | Nothing. It fills and opens the panel, and takes a return from the reader |
| `copyButton` | A button that copies a path |

---

## 8. MORE CLASSES

| Class | Use it for |
|---|---|
| `.link` | A row that moves the panel to another item, with its folder, its text and its state |
| `.path` | A path that may break anywhere |

---

## 9. WHERE IT IS USED

- [Card](../../molecules/card/README.md)
- [Line](../../molecules/line/README.md)
- [Lead](../lead/README.md)
- [List](../list/README.md)
- [Graph](../../pages/graph/README.md)
