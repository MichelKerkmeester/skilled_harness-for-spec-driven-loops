# Meter

A thin bar with the share of done items.

## 1. OVERVIEW

![Meter](./meter.png)

| Fact | Value |
|---|---|
| Layer | Atom |
| Code | [`meter.css`](./meter.css), [`meter.js`](./meter.js) |
| Height | `--s-3`, 3 px |

---

## 2. WHEN TO USE IT

### Use it for

- A share that also stands beside it as a number.

### Use something else

- Shares of all states: [Charts](../../organisms/chart/README.md).

---

## 3. ANATOMY

| Slot | Holds | Class |
|---|---|---|
| Track | The whole width | `.pbar` |
| Fill | The done part | `.pbar i` |

---

## 4. STATES

| State | What changes |
|---|---|
| Nothing done | The track alone |
| All done | The fill covers the track |

---

## 5. BEHAVIOUR

- The fill always wears the done colour.
- An empty list gives 0 percent.

---

## 6. KEYBOARD AND SCREEN READER

- The bar is hidden from a screen reader. The number says it.

---

## 7. FUNCTIONS

| Function | Gives |
|---|---|
| `donePercent` | The share as a whole number |
| `meterBar` | The bar |

---

## 8. WHERE IT IS USED

- [Lead](../../organisms/lead/README.md)
- [Card](../../molecules/card/README.md)
