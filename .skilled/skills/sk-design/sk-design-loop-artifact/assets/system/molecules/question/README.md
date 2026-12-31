# Question

A decision that waits for the reader, with advice and the group it holds up.

![Question](./question.png)

## Overview

| Fact | Value |
|---|---|
| Layer | Molecule |
| Code | [`question.css`](./question.css), [`question.js`](./question.js) |
| Classes | `.question`, `.questions` |
| Script | `questionCard(decision)`, `questionSection(title)` |
| Used by | The overview and Decisions |

## When to use it

### Use it for

- A choice only the reader can make.

### Use something else

- A decision that was made: [fact](../fact/README.md).

## States

| State | What changes |
|---|---|
| Hover on the link | The words get a line under them |
| Jumped to | The ring stands around the card |

## Keyboard and screen reader

- The link reads the group and how much of it is done.

## Notes for engineers

- There are no answer buttons. The page cannot send anything, so the answer is given in the chat.
