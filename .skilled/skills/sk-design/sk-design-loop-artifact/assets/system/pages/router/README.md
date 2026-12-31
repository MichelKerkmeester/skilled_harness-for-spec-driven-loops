# Router

Reads the address, draws the view and puts back what the reader had open.

## Overview

| Fact | Value |
|---|---|
| Layer | Helper |
| Code | [`router.js`](./router.js) |
| Script | `start()`, `go(e)`, `render(arg)`, `markTabs()` |
| Used by | The page itself |

## When to use it

### Use it for

- A new view, or a new kind of link inside the page.

### Use something else

- What stands in a view: the folder of that view.

## Notes for engineers

- An address is `#view` or `#view/target`, such as `#roadmap/003`.
- The state of a view is kept in the browser history and nowhere else.
