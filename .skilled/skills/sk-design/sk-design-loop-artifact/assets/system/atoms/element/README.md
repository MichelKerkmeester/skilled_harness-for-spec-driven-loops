# Element

The helpers every script of the page is written with.

![Element](./element.png)

## Overview

| Fact | Value |
|---|---|
| Layer | Atom |
| Code | [`element.js`](./element.js) |
| Picture | A card, drawn with these helpers only |

## When to use it

### Use it for

- Every element a part draws.
- Every small drawing that comes as svg.

## Anatomy

| Slot | Holds | Class |
|---|---|---|
| Element | A tag with attributes, listeners and children | None |
| Drawing | An svg from shapes in this repository | The class you pass |

## States

- None. The helpers draw what they get.

## Behaviour

- Text goes in as text, so a note never becomes markup.
- `null`, `false` and empty text are left out, so a part can write a condition in place.
- `svg` takes markup. Never give it text from a record.

## Keyboard and screen reader

- An svg is hidden from a screen reader. The words stand beside it.

## Functions

| Function | Gives |
|---|---|
| `$` | The first element that matches a selector |
| `h` | One element |
| `svg` | One svg |

## Where it is used

- Every script of the page.
