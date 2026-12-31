---
title: "Progress Board Molecules"
description: "Small groups of atoms that do one job in more than one view."
trigger_phrases:
  - "progress board molecules"
  - "board design molecules"
importance_tier: normal
contextType: reference
version: 1.0.0.0
---

# Progress Board Molecules

Small groups of atoms that do one job in more than one view.

---

## 1. OVERVIEW

### What belongs here

- A molecule uses atoms and tokens.
- It never knows which view it stands in. A view that needs another look says so in its own file.

### Files

| File | What it holds |
|---|---|
| [`item-row.css`](./item-row.css), [`item-row.js`](./item-row.js) | One item with its state, note and facts |
| [`fact.css`](./fact.css) | A title with a sentence that cannot be pressed |
| [`list-box.css`](./list-box.css) | The frames of a list and its empty sentence |
| [`fold-list.css`](./fold-list.css), [`fold-list.js`](./fold-list.js) | A long list that opens in steps |
| [`question.css`](./question.css), [`question.js`](./question.js) | A decision that waits for the reader |
| [`section.css`](./section.css), [`section.js`](./section.js) | A titled part of a view, and the head of a view |
| [`page-head.css`](./page-head.css) | The look of the head of a view |

---

## 2. SEE AND CHANGE

Open [`design-system.html`](../../previews/design-system.html) in a browser to see the parts. The rules for a change stand in [`DESIGN.md`](../../../DESIGN.md).
