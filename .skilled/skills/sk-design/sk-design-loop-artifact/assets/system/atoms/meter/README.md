# Progress bar

The share of the work that is done.

![Progress bar](./meter.png)

## Overview

| Fact | Value |
|---|---|
| Layer | Atom |
| Code | [`meter.css`](./meter.css), [`meter.js`](./meter.js) |
| Classes | `.meter` |
| Script | `meter(done, all)` |
| Used by | The overview, the route and the roadmap group |

## When to use it

### Use it for

- Progress beside its number.

### Use something else

- A share without a number near it. The bar alone does not say enough.

## States

| State | What changes |
|---|---|
| Rest only | The bar is not a control |

## Keyboard and screen reader

- Hidden from a screen reader, because the number stands beside it.

## Notes for engineers

- It is always green, also when there is trouble.
