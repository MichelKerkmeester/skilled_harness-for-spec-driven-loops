---
title: "Progress Board Pages"
description: "The four views and the way between them."
trigger_phrases:
  - "progress board pages"
  - "board design pages"
importance_tier: normal
contextType: reference
version: 1.0.1.0
---

# Progress Board Pages

The four views and the way between them.

---

## 1. OVERVIEW

### What belongs here

- A page places parts and sets the order in which they are read.
- The router reads the address, draws the view and puts back what the reader had open.

### Parts

Each part has a folder with its code, its README and its picture. A helper that draws nothing has no picture.

| Part | What it is |
|---|---|
| [Overview](./overview/README.md) | The first view: how far the work is, what needs the reader and what runs. |
| [Roadmap](./roadmap/README.md) | All groups in order, with their items. |
| [Kanban](./kanban/README.md) | The items as cards, in one lane per state. |
| [Decisions](./decisions/README.md) | What waits for an answer, then every decision that was made. |
| [Router](./router/README.md) | Reads the address, draws the view and puts back what the reader had open. |

---

## 2. SEE AND CHANGE

Open [`design-system.html`](../../previews/design-system.html) in a browser to see the parts. The rules for a change stand in [`DESIGN.md`](../../../DESIGN.md).
