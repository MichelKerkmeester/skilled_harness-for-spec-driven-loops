# List

Every item as a row, in groups that fold.

## 1. OVERVIEW

![List](./list.png)

| Fact | Value |
|---|---|
| Layer | Organism |
| Code | [`list.css`](./list.css), [`list.js`](./list.js) |
| Address | None. The board shows the list. The old `#list` opens the board with it |

---

## 2. WHAT YOU CAN DO

- Read all items in one column.
- Group them by group or by state.
- Show only the work that is ready.

---

## 3. LAYOUT

| Area | Holds | Built from |
|---|---|---|
| Head | The count, the two groupings and the ready switch | `.listbox > header` |
| Group | A title that folds, with its count | `.lgroup` |
| Row | State icon, the folder name as the caption, the description as the larger text, then the path, words and a date | `.lrow` |

---

## 4. IN LIGHT AND ON A PHONE

| Light | Phone |
|---|---|
| ![List in light](./list-light.png) | ![List on a phone](./list-phone.png) |

---

## 5. STATES

| State | What changes |
|---|---|
| Nothing matches | `No item matches.` with a button `Show all` |
| Large board | Finished groups start closed |
| Search | Every group opens, so no match stays hidden |
| By state | Trouble comes first and done last |
| Long group title | It takes up to three lines and the head grows. The icon and the count stay on the first line |

---

## 6. KEYBOARD AND SCREEN READER

- `Return`: opens an item or folds a group.
- A group title reads whether it is open.
- The focus stays on a switch after a press.

---

## 7. FUNCTIONS

| Function | Gives |
|---|---|
| `listRows` | The groups with their rows |
| `switchButton` | One button of a switch |
| `listBox` | The list with its head |

---

## 8. MORE CLASSES

| Class | Use it for |
|---|---|
| `.seg` | A switch between two choices, also in the graph |
| `.toggle` | A switch that is on or off |

---

## 9. WHERE IT IS USED

- [Board](../../pages/board/README.md)
