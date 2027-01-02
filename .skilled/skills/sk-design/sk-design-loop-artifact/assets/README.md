---
title: "sk-design-loop-artifact Assets"
description: "What stands in the assets folder of the loop progress artifact: the design system sources, the previews and the notes schema."
trigger_phrases:
  - "progress board design system files"
  - "loop progress artifact design system files"
  - "board preview page"
  - "board assets"
importance_tier: normal
contextType: reference
version: 1.0.7.0
---

# sk-design-loop-artifact Assets

To see the design system, open [`previews/design-system.html`](./previews/design-system.html) in a browser, or read [`system/README.md`](./system/README.md), where each folder shows its own pictures.

---

## 1. OVERVIEW

### Purpose

The folder holds the look of the artifact. Two pages are made to be opened. The other files are the sources behind them, and the generator joins those sources into every artifact it builds.

### Files

| Path | What it is | Open in a browser |
|---|---|---|
| `previews/design-system.html` | Every colour, size, state and small part | Yes |
| `previews/sample-board.html` | A whole artifact with sample data and its four views | Yes |
| [`system/tokens/`](./system/tokens/README.md) | The colours and the lengths, light and dark | No, source |
| [`system/atoms/`](./system/atoms/README.md) | The smallest parts: base, button, element, icon, meter, tag | No, source |
| [`system/molecules/`](./system/molecules/README.md) | The card of an item and the rows of a box | No, source |
| [`system/organisms/`](./system/organisms/README.md) | The changes, the charts, the files, the lanes, the lead, the list and the panel | No, source |
| [`system/pages/`](./system/pages/README.md) | The four views and the router between them | No, source |
| [`system/model/`](./system/model/README.md) | The board data as words and lists | No, source |
| [`system/preview/`](./system/preview/README.md) | What only the two previews use | No, source |
| `system/shell.html.tmpl` | The frame the generator fills | No, source |
| `notes.schema.json` | The shape of `board-notes.json` | No, data |

---

## 2. AFTER A CHANGE

The previews are built from the same parts as a real artifact, so never edit them by hand. Run these after a change in `system/`. The second one draws every picture of the design system:

```bash
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/build-previews.cjs
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/build-pictures.cjs
```

A test fails when a stored preview no longer matches its parts, when a folder has no README or picture, or when a README leaves out a function.
