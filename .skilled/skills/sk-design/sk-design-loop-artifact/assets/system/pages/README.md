---
title: "Progress Board Pages"
description: "The four views and the way between them."
trigger_phrases:
  - "progress board pages"
  - "board design pages"
importance_tier: normal
contextType: reference
version: 1.0.0.0
---

# Progress Board Pages

The four views and the way between them.

---

## 1. OVERVIEW

### What belongs here

- A page places parts and sets the order in which they are read.
- `router.js` reads the address, draws the view and puts back what the reader had open.

### Files

| File | What it holds |
|---|---|
| [`overview.css`](./overview.css), [`overview.js`](./overview.js) | How far the work is, what needs the reader and what runs |
| [`roadmap.js`](./roadmap.js) | The groups in order. Its look stands in the organisms |
| [`kanban.css`](./kanban.css), [`kanban.js`](./kanban.js) | The lanes and their filters |
| [`decisions.css`](./decisions.css), [`decisions.js`](./decisions.js) | What waits for an answer and what was decided |
| [`router.js`](./router.js) | The address, the tabs, the back button and the start |

---

## 2. SEE AND CHANGE

Open [`design-system.html`](../../previews/design-system.html) in a browser to see the parts. The rules for a change stand in [`DESIGN.md`](../../../DESIGN.md).
