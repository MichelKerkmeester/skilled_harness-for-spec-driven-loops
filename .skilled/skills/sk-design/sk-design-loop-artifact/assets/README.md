---
title: "sk-design-loop-artifact Assets"
description: "What stands in the assets folder of the progress board: the design system sources, the previews and the notes schema."
trigger_phrases:
  - "progress board design system files"
  - "board preview page"
  - "board assets"
importance_tier: normal
contextType: reference
version: 1.0.2.0
---

# sk-design-loop-artifact Assets

To see the design system, open [`previews/design-system.html`](./previews/design-system.html) in a browser. It needs no server and loads nothing from elsewhere.

---

## 1. OVERVIEW

### Purpose

The folder holds the look of the board. Two pages are made to be opened. The other files are the sources behind them, and the generator joins those sources into every board it builds.

### Files

| Path | What it is | Open in a browser |
|---|---|---|
| `previews/design-system.html` | Every colour, type size, state and part | Yes |
| `previews/sample-board.html` | A whole board with sample data and its four views | Yes |
| [`system/tokens/`](./system/tokens/README.md) | Colours, type, sizes and motion, light and dark | No, source |
| [`system/atoms/`](./system/atoms/README.md) | The smallest parts: icons, buttons, tags | No, source |
| [`system/molecules/`](./system/molecules/README.md) | Rows, questions, lists and sections | No, source |
| [`system/organisms/`](./system/organisms/README.md) | The bar, the panel, a roadmap group, a lane | No, source |
| [`system/pages/`](./system/pages/README.md) | The four views and the way between them | No, source |
| [`system/model/`](./system/model/README.md) | The board data as words and lists | No, source |
| [`system/preview/`](./system/preview/README.md) | What only the two previews use | No, source |
| `system/shell.html.tmpl` | The frame the generator fills | No, source |
| `notes.schema.json` | The shape of `board-notes.json` | No, data |

---

## 2. AFTER A CHANGE

The previews are built from the same parts as a real board, so never edit them by hand. Run these after a change in `system/`. The second one draws the picture beside each part:

```bash
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/build-previews.cjs
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/build-pictures.cjs
```

A test fails when a stored preview no longer matches its parts.
