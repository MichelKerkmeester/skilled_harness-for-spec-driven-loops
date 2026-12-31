---
title: "Progress Board Atoms"
description: "The smallest parts: one icon, one button or one bar at a time."
trigger_phrases:
  - "progress board atoms"
  - "board design atoms"
importance_tier: normal
contextType: reference
version: 1.0.1.0
---

# Progress Board Atoms

The smallest parts: one icon, one button or one bar at a time.

---

## 1. OVERVIEW

### What belongs here

- An atom draws one thing and reads its values from the tokens.
- An atom never uses a molecule or an organism.

### Parts

Each part has a folder with its code, its README and its picture. A helper that draws nothing has no picture.

| Part | What it is |
|---|---|
| [Base](./base/README.md) | What every element starts from: reset browser defaults, the page text and the focus ring. |
| [Text](./text/README.md) | Small text roles that stand inside every other part. |
| [State icon](./icon/README.md) | The mark of a state, always beside its word, and the arrow for folds and links. |
| [Button](./button/README.md) | The one button face, also worn by a link that acts like a button. |
| [Tag](./tag/README.md) | A small pill for a count or a short state. |
| [Progress bar](./meter/README.md) | The share of the work that is done. |
| [Select](./select/README.md) | The native list of the browser with the face of a button. |
| [Element helper](./element/README.md) | The two functions every other script is written with. |

---

## 2. SEE AND CHANGE

Open [`design-system.html`](../../previews/design-system.html) in a browser to see the parts. The rules for a change stand in [`DESIGN.md`](../../../DESIGN.md).
