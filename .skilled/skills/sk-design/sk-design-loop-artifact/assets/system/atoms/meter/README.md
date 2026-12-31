# Meter

A thin bar with the share of done items.

![Meter](./meter.png)

## Overview

| Fact | Value |
|---|---|
| Layer | Atom |
| Code | [`meter.css`](./meter.css), [`meter.js`](./meter.js) |
| Height | `--s-3`, 3 px |

## When to use it

### Use it for

- A share that also stands beside it as a number.

### Use something else

- Shares of all states: [Charts](../../organisms/chart/README.md).

## Anatomy

| Slot | Holds | Class |
|---|---|---|
| Track | The whole width | `.pbar` |
| Fill | The done part | `.pbar i` |

## States

| State | What changes |
|---|---|
| Nothing done | The track alone |
| All done | The fill covers the track |

## Behaviour

- The fill always wears the done colour.
- An empty list gives 0 percent.

## Keyboard and screen reader

- The bar is hidden from a screen reader. The number says it.

## Functions

| Function | Gives |
|---|---|
| `donePercent` | The share as a whole number |
| `meterBar` | The bar |

## Where it is used

- [Lead](../../organisms/lead/README.md)
- [Card](../../molecules/card/README.md)
