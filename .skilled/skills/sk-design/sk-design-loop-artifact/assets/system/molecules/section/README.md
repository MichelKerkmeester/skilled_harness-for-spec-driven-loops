# Section

A titled part of a view.

![Section](./section.png)

## Overview

| Fact | Value |
|---|---|
| Layer | Molecule |
| Code | [`section.css`](./section.css), [`section.js`](./section.js) |
| Classes | `.tier-1`, `.tier-2`, `.tier-3`, `.under` |
| Script | `section(tier, title, count, body, under, id)` |
| Used by | Every view |

## When to use it

### Use it for

- Tier 1 for what the reader has to act on.
- Tier 2 for what goes on now.
- Tier 3 for the record.

### Use something else

- The name of a whole view: [page head](../page-head/README.md).

## States

| State | What changes |
|---|---|
| With trouble | The title In trouble turns red |

## Keyboard and screen reader

- The title is a heading, so a reader can jump between sections.

## Notes for engineers

- A section with an `id` can be linked to. It then takes focus.
