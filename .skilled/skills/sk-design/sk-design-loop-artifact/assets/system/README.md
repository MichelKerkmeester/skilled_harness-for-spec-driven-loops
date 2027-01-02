# Design system

The sources of the loop progress artifact. The generator joins them into one page.

## 1. OVERVIEW

![The board view](./pages/board/board.png)

| I want to see | Open |
|---|---|
| The whole design system in a browser | [`previews/design-system.html`](../previews/design-system.html) |
| A whole board in a browser | [`previews/sample-board.html`](../previews/sample-board.html) |
| The colours and the sizes | [Tokens](./tokens/README.md) |
| The smallest parts | [Atoms](./atoms/README.md) |
| Cards and rows | [Molecules](./molecules/README.md) |
| Changes, charts, files, lanes, lead, list and panel | [Organisms](./organisms/README.md) |
| The four views | [Pages](./pages/README.md) |
| The data behind the views | [Model](./model/README.md) |
| What only the previews use | [Preview sources](./preview/README.md) |
| The rules of the look | [`DESIGN.md`](../../DESIGN.md) |

---

## 2. WHAT A FOLDER HOLDS

- A part has its `.css`, its `.js` when it draws something, its README and its pictures.
- Folder, files and main picture share one name, such as `atoms/icon/icon.css`.
- A view also has a picture in light and one on a phone.
- `shell.html.tmpl` is the frame the generator fills.

---

## 3. RULES

- A layer uses the layers before it: tokens, atoms, molecules, organisms, pages.
- `scripts/lib/page.cjs` lists every file in the order the page reads it.
- The joined page drops comments and indentation, so write them for the reader.

---

## 4. AFTER A CHANGE

Follow [`assets/README.md`](../README.md). A test fails when a folder has no README or no picture, or when a README leaves out a function.
