---
title: "Progress Board Atoms"
description: "The smallest parts: one icon, one button or one bar at a time."
trigger_phrases:
  - "progress board atoms"
  - "board design atoms"
importance_tier: normal
contextType: reference
version: 1.0.0.0
---

# Progress Board Atoms

The smallest parts: one icon, one button or one bar at a time.

---

## 1. OVERVIEW

### What belongs here

- An atom draws one thing and reads its values from the tokens.
- An atom never uses a molecule or an organism.

### Files

| File | What it holds |
|---|---|
| [`base.css`](./base.css) | Browser defaults, the page text and the focus ring |
| [`text.css`](./text.css) | Quiet text, facts, counts and words for a screen reader |
| [`element.js`](./element.js) | The two helpers that every script is written with |
| [`icon.css`](./icon.css), [`icon.js`](./icon.js) | The state icons and the arrow |
| [`button.css`](./button.css), [`button.js`](./button.js) | The one button face |
| [`tag.css`](./tag.css) | A pill for a count or a short state |
| [`meter.css`](./meter.css), [`meter.js`](./meter.js) | The progress bar |
| [`select.css`](./select.css) | The group list on Kanban |

---

## 2. SEE AND CHANGE

Open [`design-system.html`](../../previews/design-system.html) in a browser to see the parts. The rules for a change stand in [`DESIGN.md`](../../../DESIGN.md).
