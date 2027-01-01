# Router

The header bar, the filter row and the address that names the open view.

## 1. OVERVIEW

![Router](./router.png)

| Fact | Value |
|---|---|
| Layer | Page |
| Code | [`router.css`](./router.css), [`router.js`](./router.js) |
| Address | `#overview`, `#board`, `#graph`, `#decisions` |

---

## 2. WHEN TO USE IT

### Use it for

- The way between the four views.
- The theme.
- The filter of all views but the decisions.

---

## 3. LAYOUT

| Area | Holds | Built from |
|---|---|---|
| Brand | Title, folder and the moment of the build | `.brand` |
| Views | Four links, two with a count | `.views` |
| Theme | A sun for light and a moon for dark | `.theme` |
| Filter row | Search, group, state, clear and the count | `.filters` |
| Tab bar | The four links at the bottom of a phone | `.tabs` |

---

## 4. IN LIGHT

![Router in light](./router-light.png)

---

## 5. STATES

| State | What changes |
|---|---|
| Open view | Its link has a soft ground |
| Long title | It takes two lines, three on a phone |
| Under 1080 px | The icons go |
| Under 860 px | The links move to the tab bar. It stands at the end of the page and sticks to the window, so nothing ends behind it. The open view has a pill behind its icon, and the number of questions stands on Decisions |

---

## 6. BEHAVIOUR

- The page starts dark. A choice is kept in this browser under `board-theme`.
- An unknown address opens the board.
- The old address `#list` still opens the board with the list.
- The router starts the page, so it is joined last.

---

## 7. KEYBOARD AND SCREEN READER

- `Tab`: moves through the links, the theme and the filter.
- The open view is marked with `aria-current`.
- A change of the count is read out.

---

## 8. FUNCTIONS

| Function | Gives |
|---|---|
| `setTheme` | Nothing. It sets and remembers the theme |
| `themeSwitch` | The two theme buttons |
| `viewLink` | The link of one view |
| `viewLinks` | The links of all views |
| `brand` | The title and the folder |
| `resultCount` | How many items pass the filter |
| `drawHeader` | Nothing. It draws the bar and the filter row |
| `clearFilter` | Nothing. It empties the filter |
| `drawMain` | Nothing. It draws the open view |
| `refresh` | Nothing. It draws the view and keeps the search field |
| `drawPage` | Nothing. It draws the whole page |
| `openRoute` | Nothing. It opens the view in the address |

---

## 9. WHERE IT IS USED

- Every view.
