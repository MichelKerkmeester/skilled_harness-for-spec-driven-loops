# Preview sources

What only the two preview pages use. No real board holds any of it.

## 1. OVERVIEW

![The design system page these files draw](../../previews/design-system.png)

| Fact | Value |
|---|---|
| Layer | Beside the layers |
| Code | [`specimen.js`](./specimen.js), [`specimen.css`](./specimen.css), [`sample.json`](./sample.json), [`docs.json`](./docs.json) |
| Result | [`previews/`](../../previews/README.md) |

---

## 2. WHAT IT HOLDS

| File | Use it for |
|---|---|
| `specimen.js` | One section per token group and per small part |
| `specimen.css` | The layout of those sections |
| `sample.json` | An invented photo archive with 30 items |
| `docs.json` | The texts of three invented documents, so the sample board can open them |

---

## 3. RULES

- The sample is invented. Never put real board data here, because this repository is public.
- Each section has an id such as `specimen-card`. The picture script finds it by that id.
- Colours and sizes are read from the page, so a new token shows by itself.

---

## 4. ADD AN EXAMPLE

1. Add a `section` with an id in `specimen.js`.
2. Add its picture to `scripts/build-pictures.cjs`.
3. Build the previews and draw the picture.
