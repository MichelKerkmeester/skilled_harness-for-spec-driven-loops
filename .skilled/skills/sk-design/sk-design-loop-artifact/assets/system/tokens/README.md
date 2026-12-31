---
title: "Progress Board Tokens"
description: "Every shared value of the board: colours, type, sizes and motion."
trigger_phrases:
  - "progress board tokens"
  - "board design tokens"
importance_tier: normal
contextType: reference
version: 1.0.0.0
---

# Progress Board Tokens

Every shared value of the board: colours, type, sizes and motion.

---

## 1. OVERVIEW

### What belongs here

- A part reads the roles of `theme.css` and the lengths of `sizes.css`, never the palette.
- A theme stored with a board overrides roles by name, so renaming a role breaks stored themes.

### Files

| File | What it holds |
|---|---|
| [`palette.css`](./palette.css) | Raw colours with no meaning attached |
| [`theme.css`](./theme.css) | What each colour and type style means, light and dark together |
| [`sizes.css`](./sizes.css) | Spaces, corners, text steps, icons, heights and page widths |
| [`motion.css`](./motion.css) | The two durations |

---

## 2. SEE AND CHANGE

Open [`design-system.html`](../../previews/design-system.html) in a browser to see the parts. The rules for a change stand in [`DESIGN.md`](../../../DESIGN.md).
