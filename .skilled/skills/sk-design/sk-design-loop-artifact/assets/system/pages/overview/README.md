# Overview

The first view: how far the work is, what needs the reader and what runs.

![Overview](./overview.png)

## Overview

| Fact | Value |
|---|---|
| Layer | Page |
| Code | [`overview.css`](./overview.css), [`overview.js`](./overview.js) |
| Classes | `.summary`, `.urgent`, `.results` |
| Script | `overview()` |
| Used by | The tab Overview |

## When to use it

### Use it for

- A look at the whole board in one minute.

### Use something else

- The items in order: [roadmap](../roadmap/README.md).

## States

| State | What changes |
|---|---|
| New board | One sentence says when the first items show |
| Tablet | Two columns, with the decisions above them |
| Phone | One column |

## Keyboard and screen reader

- The jumps under the bar move to the part they name.

## Notes for engineers

- What needs the reader stands before what runs, and what runs before what is done.
