---
title: "Loop Progress Artifact Rule"
description: "The one command that makes a loop progress artifact, the question a run may ask, the moments of an update and the handover line."
trigger_phrases:
  - "progress board question"
  - "loop progress artifact question"
  - "board ask rule"
  - "progress board answers"
  - "board handover line"
importance_tier: normal
contextType: reference
version: 1.0.6.0
---

# Loop Progress Artifact Rule

How an artifact starts and how a session hands it over.

---

## 1. OVERVIEW

### Purpose

One command makes an artifact of any packet, and every session that ends tells the next where it stands.

### When to Use

A run may start an artifact, or a session with one ends.

---

## 2. THE ONE COMMAND

`board.cjs show --packet <dir>` reads, checks and builds, then prints the state and one next step with the command to run. It asks nothing. An unchanged live page ends there. Without `--out` the typed command is the yes: a packet without an answer, or with a stored `none`, becomes `live`, and a stored `local` stays local. With `--out <dir>` page, notes and address stand in that folder and the packet does not change. A problem is one line `problem: <what>; <repair>`.

`/design:board` runs it and puts the page online with the artifact tool.

---

## 3. THE QUESTION AND THE ANSWERS

Only a typed `/design:board` is the yes. A loop, a goal and a request in plain words ask once, never reworded: "Do you want a loop progress artifact for this work?" `board.cjs ask --packet <dir>` prints `ask: true` with these words, or `ask: false`. A stored answer is never asked again. `--board` answers in advance.

- **Live page and local files**: `set --answer live` keeps the local page and one live page at a single https address.
- **Local files only**: `set --answer local` keeps the page and publishes nothing.
- **No board**: `set --answer none` removes the built pages and keeps the notes.

The local page is `board.html` in the folder that owns the artifact.

---

## 4. THE MOMENTS OF AN UPDATE

- An item is recorded in a loop: the loop runner rebuilds the artifact. Nobody writes a note per item.
- The packet is saved with `--full-auto`: the save rebuilds the artifact once it is done, silently.
- The notes changed outside a loop: run `show` again.

An artifact that fails or is missing changes no exit code and no word of a save.

---

## 5. THE HANDOVER LINE

A run that leaves an artifact behind ends its handover note with one line:

`Board: <packet>/board.html, <address or local>, <current or behind>`

The word local stands for an artifact without an address. Current or behind is what `board.cjs status --packet <dir>` says of the live page.

---

## 6. RELATED RESOURCES

- [`command-reference.md`](./command-reference.md) - the options of `show`, `ask` and `set`.
- [`publishing-and-privacy.md`](./publishing-and-privacy.md) - how the live page gets its address.
