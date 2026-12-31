# Element helper

The two functions every other script is written with.

## Overview

| Fact | Value |
|---|---|
| Layer | Helper |
| Code | [`element.js`](./element.js) |
| Script | `h(tag, attrs, ...kids)`, `byId(id)` |
| Used by | Every script |

## When to use it

### Use it for

- Every element a script makes.

### Use something else

- Markup in a string. Only the fixed shapes of [state icon](../icon/README.md) are written that way.

## Notes for engineers

- Text always goes in as text, so a note from the records can never become markup.
