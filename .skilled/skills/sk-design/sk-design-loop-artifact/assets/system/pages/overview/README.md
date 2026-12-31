# Overview

Where the work stands, on one page.

![Overview](./overview.png)

## Overview

| Fact | Value |
|---|---|
| Layer | Page |
| Code | [`overview.js`](./overview.js) |
| Address | `#overview` |

## What you can do

- Read how far the work is and what is next.
- Open the board on one group.
- Read the questions that wait for you.

## Layout

| Area | Holds | Built from |
|---|---|---|
| Lead | Figures, next item, critical path and trouble | [Lead](../../organisms/lead/README.md) |
| Charts | Progress by group and items by state | [Charts](../../organisms/chart/README.md) |
| Working now | Running items with their agents | [Line](../../molecules/line/README.md) |
| Questions | What waits for an answer | [Line](../../molecules/line/README.md) |
| Done last | Five items, newest first | [Line](../../molecules/line/README.md) |

## In light and on a phone

| Light | Phone |
|---|---|
| ![Overview in light](./overview-light.png) | ![Overview on a phone](./overview-phone.png) |

## States

| State | What changes |
|---|---|
| Nothing runs | `Nothing is running.` |
| Nothing done | `Nothing is done yet.` |
| Filter | Every box follows the filter row |

## Keyboard and screen reader

- `Tab`: moves through the lead, the charts and the rows.

## Where it is used

- [Router](../router/README.md)
