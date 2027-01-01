# Overview

Where the work stands, on one page.

## 1. OVERVIEW

![Overview](./overview.png)

| Fact | Value |
|---|---|
| Layer | Page |
| Code | [`overview.js`](./overview.js) |
| Address | `#overview` |

---

## 2. WHAT YOU CAN DO

- Read how far the work is and what is next.
- Open the board on one group.
- Read the questions that wait for you.

---

## 3. LAYOUT

| Area | Holds | Built from |
|---|---|---|
| Lead | Figures, next item, critical path and trouble | [Lead](../../organisms/lead/README.md) |
| Charts | Progress by group and items by state | [Charts](../../organisms/chart/README.md) |
| Working now | Running items with their agents | [Line](../../molecules/line/README.md) |
| Questions | What waits for an answer, left out when nothing waits | [Line](../../molecules/line/README.md) |
| Done last | Five items, newest first | [Line](../../molecules/line/README.md) |
| Before and after | One card per topic in a grid, with its related specs. Left out without a topic | [Changes](../../organisms/changes/README.md) |

---

## 4. IN LIGHT AND ON A PHONE

| Light | Phone |
|---|---|
| ![Overview in light](./overview-light.png) | ![Overview on a phone](./overview-phone.png) |

---

## 5. STATES

| State | What changes |
|---|---|
| Nothing runs | `Nothing is running.` |
| Nothing done | `Nothing is done yet.` |
| Filter | Every box follows the filter row |

---

## 6. KEYBOARD AND SCREEN READER

- `Tab`: moves through the lead, the charts and the rows.

---

## 7. WHERE IT IS USED

- [Router](../router/README.md)
