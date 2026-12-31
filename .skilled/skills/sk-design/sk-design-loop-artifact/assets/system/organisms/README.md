---
title: "Progress Board Organisms"
description: "The large parts that give a view its shape."
trigger_phrases:
  - "progress board organisms"
  - "board design organisms"
importance_tier: normal
contextType: reference
version: 1.0.0.0
---

# Progress Board Organisms

The large parts that give a view its shape.

---

## 1. OVERVIEW

### What belongs here

- An organism is made of molecules and atoms.
- It may be used by one view only, as the lane is by Kanban.

### Files

| File | What it holds |
|---|---|
| [`bar.css`](./bar.css) | The board name and the four tabs |
| [`panel.css`](./panel.css), [`panel.js`](./panel.js) | Everything about one item, and the folder links |
| [`roadmap-group.css`](./roadmap-group.css), [`roadmap-group.js`](./roadmap-group.js) | One group with its items and the line through them |
| [`route.css`](./route.css), [`route.js`](./route.js) | The line of groups above the roadmap |
| [`lane.css`](./lane.css), [`lane.js`](./lane.js) | One Kanban lane with its cards |

---

## 2. SEE AND CHANGE

Open [`design-system.html`](../../previews/design-system.html) in a browser to see the parts. The rules for a change stand in [`DESIGN.md`](../../../DESIGN.md).
