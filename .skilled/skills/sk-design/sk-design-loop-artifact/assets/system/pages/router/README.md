# Router

The header bar, the filter row and the address that names the open view.

![Router](./router.png)

## Overview

| Fact | Value |
|---|---|
| Layer | Page |
| Code | [`router.css`](./router.css), [`router.js`](./router.js) |
| Address | `#overview`, `#board`, `#list`, `#graph`, `#decisions` |

## When to use it

### Use it for

- The way between the five views.
- The theme.
- The filter of all views but the decisions.

## Layout

| Area | Holds | Built from |
|---|---|---|
| Brand | Title, folder and the moment of the build | `.brand` |
| Views | Five links, two with a count | `.views` |
| Theme | Auto, light and dark | `.theme` |
| Filter row | Search, group, state, clear and the count | `.filters` |
| Tab bar | The five links at the bottom of a phone | `.tabs` |

## In light

![Router in light](./router-light.png)

## States

| State | What changes |
|---|---|
| Open view | Its link has a soft ground |
| Under 1080 px | The icons and the folder go |
| Under 860 px | The links move to the tab bar |

## Behaviour

- The page starts dark. A choice is kept in this browser under `board-theme`.
- An unknown address opens the board.
- The router starts the page, so it is joined last.

## Keyboard and screen reader

- `Tab`: moves through the links, the theme and the filter.
- The open view is marked with `aria-current`.
- A change of the count is read out.

## Functions

| Function | Gives |
|---|---|
| `setTheme` | Nothing. It sets and remembers the theme |
| `themeSwitch` | The three theme buttons |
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

## Where it is used

- Every view.
