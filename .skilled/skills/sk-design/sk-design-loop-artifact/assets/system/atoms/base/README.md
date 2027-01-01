# Base

The reset, the page font and the classes that hand a part its state colour.

## 1. OVERVIEW

![Base](./base.png)

| Fact | Value |
|---|---|
| Layer | Atom |
| Code | [`base.css`](./base.css), [`media.css`](./media.css) |
| Joined | `base.css` first and `media.css` last |

---

## 2. WHEN TO USE IT

### Use it for

- A second line in quiet text.
- A path, a date or a number in the code font.
- A part that has to wear a state colour.

### Use something else

- A label with a ground: [Tags](../tag/README.md).

---

## 3. ANATOMY

| Slot | Holds | Class |
|---|---|---|
| Code text | Paths, dates and counts | `.mono` |
| Quiet text | A second line | `.muted` |
| Hidden text | Words for a screen reader only | `.sr` |
| One line | Text that ends in dots | `.t` |
| Open boxes | What a done item still has open | `.opencount` |

---

## 4. STATES

| State | What changes |
|---|---|
| `.waiting` `.ready` `.running` `.review` `.trouble` `.done` | Set `--c`, `--ct` and `--soft` to the colour, text and ground of that state |
| Focus | A line of 2 px in `--accent` around any control |

---

## 5. BEHAVIOUR

- `media.css` holds the rules for narrow windows, touch and motion.
- It comes last because its rules override the parts.
- The phone layout starts under 860 px.
- Motion runs only for a reader who did not ask for less.

---

## 6. KEYBOARD AND SCREEN READER

- The focus line shows for the keyboard and never after a click.

---

## 7. WHERE IT IS USED

- Every part.
