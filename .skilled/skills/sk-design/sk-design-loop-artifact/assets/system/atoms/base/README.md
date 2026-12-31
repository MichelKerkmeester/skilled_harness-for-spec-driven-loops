# Base

What every element starts from: reset browser defaults, the page text and the focus ring.

![Base](./base.png)

## Overview

| Fact | Value |
|---|---|
| Layer | Atom |
| Code | [`base.css`](./base.css) |
| Classes | `:focus-visible`, `.is-target` |
| Used by | Every part |

## When to use it

### Use it for

- The look of a plain element, such as a link or a heading.
- The one focus ring of the board. The picture shows it on the first button.

### Use something else

- The look of one part: the file of that part.

## States

| State | What changes |
|---|---|
| Focused by key | A ring in `--accent-text` stands two pixels outside the part |
| Focused by a tap | No ring |
| Jumped to | The part takes `.is-target` and shows the ring |

## Notes for engineers

- The panel script sets `data-pointer` on the page after a tap and removes it after a key.
