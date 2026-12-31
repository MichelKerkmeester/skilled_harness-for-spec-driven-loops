---
title: "sk-design-loop-artifact Assets"
description: "What stands in the assets folder of the progress board: the design system sources, the previews and the notes schema."
trigger_phrases:
  - "progress board design system files"
  - "board preview page"
  - "board assets"
importance_tier: normal
contextType: reference
version: 1.0.0.0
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
| `system/tokens.css` | All design values, light and dark | No, source |
| `system/parts/<name>.css` and `.js` | The style and the script of one part | No, source |
| `system/shell.html.tmpl` | The frame the generator fills | No, source |
| `system/specimen.css` and `.js` | What only the design system preview adds | No, source |
| `system/sample.json` | The made-up work both previews show | No, data |
| `notes.schema.json` | The shape of `board-notes.json` | No, data |

---

## 2. AFTER A CHANGE

The previews are built from the same parts as a real board, so never edit them by hand. Run this after a change in `system/`:

```bash
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/build-previews.cjs
```

A test fails when a stored preview no longer matches its parts.
