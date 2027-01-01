# Element

The helpers every script of the page is written with.

## 1. OVERVIEW

![Element](./element.png)

| Fact | Value |
|---|---|
| Layer | Atom |
| Code | [`element.js`](./element.js) |
| Picture | A card, drawn with these helpers only |

---

## 2. WHEN TO USE IT

### Use it for

- Every element a part draws.
- Every small drawing that comes as svg.

---

## 3. ANATOMY

| Slot | Holds | Class |
|---|---|---|
| Element | A tag with attributes, listeners and children | None |
| Drawing | An svg from shapes in this repository | The class you pass |

---

## 4. STATES

- None. The helpers draw what they get.

---

## 5. BEHAVIOUR

- Text goes in as text, so a note never becomes markup.
- `null`, `false` and empty text are left out, so a part can write a condition in place.
- `svg` takes markup. Never give it text from a record.

---

## 6. KEYBOARD AND SCREEN READER

- An svg is hidden from a screen reader. The words stand beside it.

---

## 7. FUNCTIONS

| Function | Gives |
|---|---|
| `$` | The first element that matches a selector |
| `h` | One element |
| `svg` | One svg |

---

## 8. WHERE IT IS USED

- Every script of the page.
