---
title: "Progress Board Rule"
description: "The one command that makes a board, the question a run may ask, the moments of an update and the handover line."
trigger_phrases:
  - "progress board question"
  - "board ask rule"
  - "progress board answers"
  - "board handover line"
importance_tier: normal
contextType: reference
version: 1.0.4.0
---

# Progress Board Rule

How a board starts and how a session hands it over.

---

## 1. OVERVIEW

### Purpose

One command makes a board of any packet, and every session that ends tells the next where it stands.

### When to Use

A run may start a board, or a session with one ends.

---

## 2. THE ONE COMMAND

`board.cjs show --packet <dir>` reads, checks and builds, then prints the state and one next step with the command to run. It asks nothing. An unchanged live page ends there. A plain board needs no notes. Without `--out` the typed command is the yes: a packet without an answer, or with a stored `none`, becomes `live`, and a stored `local` stays local. With `--out <dir>` page, notes and address stand in that folder and the packet does not change. A problem is one line `problem: <what>; <repair>`.

`/design:board` runs it and puts the page online with the artifact tool.

---

## 3. THE QUESTION AND THE ANSWERS

A calling command may still ask, never reworded: "Do you want a progress board for this work?", with the choices A) Live page and local files, B) Local files only, C) No board. `board.cjs ask --packet <dir>` prints `ask: true` or `ask: false` with a reason. A stored answer is never asked again. A `--board` flag answers in advance.

- **Live page and local files**: `set --answer live` keeps the local page and one live page at a single https address.
- **Local files only**: `set --answer local` keeps the page and publishes nothing.
- **No board**: `set --answer none` removes the built pages and keeps the notes.

The local page is `board.html` in the folder that owns the board, for any runtime to open.

---

## 4. THE MOMENTS OF AN UPDATE

- An item is recorded in a loop: the loop runner rebuilds the board. Nobody writes a note per item.
- The packet is saved with `--full-auto`: the save rebuilds the board once it is done, silently.
- The notes changed outside a loop: run `show` again.

A board that fails or is missing changes no exit code and no word of a save.

---

## 5. THE HANDOVER LINE

A run that leaves a board behind ends its handover note with one line:

`Board: <packet>/board.html, <address or local>, <current or behind>`

The word local stands for a board without an address. Current or behind is what `board.cjs status --packet <dir>` says of the live page.

---

## 6. RELATED RESOURCES

- [`command-reference.md`](./command-reference.md) - the options of `show`, `ask` and `set`.
- [`publishing-and-privacy.md`](./publishing-and-privacy.md) - how the live page gets its address.
