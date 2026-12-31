# Previews

Two finished pages that show the design system. Open them in a browser.

![A whole board with sample data](./sample-board.png)

## Overview

| Page | What it shows |
|---|---|
| [`sample-board.html`](./sample-board.html) | A whole board with sample data and its five views |
| [`design-system.html`](./design-system.html) | Every colour, size and small part |

## The design system page

![The design system page](./design-system.png)

## Rules

- Never edit a page by hand. It is built from [`system/`](../system/README.md).
- The sample is an invented photo archive.
- Neither page needs a server or loads anything from elsewhere.

## Build them again

```bash
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/build-previews.cjs
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/build-pictures.cjs
```
