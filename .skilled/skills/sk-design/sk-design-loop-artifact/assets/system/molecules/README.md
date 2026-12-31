---
title: "Progress Board Molecules"
description: "Small groups of atoms that do one job in more than one view."
trigger_phrases:
  - "progress board molecules"
  - "board design molecules"
importance_tier: normal
contextType: reference
version: 1.0.1.0
---

# Progress Board Molecules

Small groups of atoms that do one job in more than one view.

---

## 1. OVERVIEW

### What belongs here

- A molecule uses atoms and tokens.
- It never knows which view it stands in. A view that needs another look says so in its own file.

### Parts

Each part has a folder with its code, its README and its picture. A helper that draws nothing has no picture.

| Part | What it is |
|---|---|
| [Item row](./item-row/README.md) | One item in a list, with its state, its note and its facts. |
| [Fact](./fact/README.md) | A title with a sentence that cannot be pressed. |
| [List box](./list-box/README.md) | The two frames of a list, and the sentence that stands in an empty one. |
| [Fold list](./fold-list/README.md) | A long list that opens in steps. |
| [Question](./question/README.md) | A decision that waits for the reader, with advice and the group it holds up. |
| [Section](./section/README.md) | A titled part of a view. |
| [Page head](./page-head/README.md) | The name of a view with its count and its controls. |

---

## 2. SEE AND CHANGE

Open [`design-system.html`](../../previews/design-system.html) in a browser to see the parts. The rules for a change stand in [`DESIGN.md`](../../../DESIGN.md).
