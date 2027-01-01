# Buttons

Buttons, selects and the search field in one shape.

## 1. OVERVIEW

![Buttons](./button.png)

| Fact | Value |
|---|---|
| Layer | Atom |
| Code | [`button.css`](./button.css) |
| Height | 32 px, 44 px for touch and on a phone |

---

## 2. WHEN TO USE IT

### Use it for

- An action.
- A choice from a list.
- A search.

### Use something else

- A switch between two choices, class `.seg`: [List](../../organisms/list/README.md).
- A link to a view: [Router](../../pages/router/README.md).

---

## 3. ANATOMY

| Slot | Holds | Class |
|---|---|---|
| Button | Words or an icon | `.btn` |
| Select | A list of choices | `.sel` |
| Search field | An icon and an input | `.search` |

---

## 4. VARIANTS

| Value | Looks like | Use it for |
|---|---|---|
| `.btn` | A border on `--surface` | The normal action |
| `.btn.ghost` | No border | A quiet action, such as `Clear` |
| `.btn.sq` | A square | An icon alone |

---

## 5. STATES

| State | What changes |
|---|---|
| Hover | `--hover` fills the ground |
| Focus | A line of 2 px in `--accent` |
| Search in use | The line stands around the whole field |

---

## 6. KEYBOARD AND SCREEN READER

- `Return` or `Space`: presses the button.
- A select and a search field need an `aria-label`.

---

## 7. WHERE IT IS USED

- [Detail panel](../../organisms/panel/README.md)
- [List](../../organisms/list/README.md)
- [Router](../../pages/router/README.md)
