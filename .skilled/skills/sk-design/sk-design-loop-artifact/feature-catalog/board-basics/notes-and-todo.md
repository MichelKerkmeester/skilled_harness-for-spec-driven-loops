---
title: "Notes and todo"
description: "Writes the plain notes a board needs, lists the items still without one, and stops the build when a done, running or in-review item has no note."
trigger_phrases:
  - "board notes"
  - "note a loop item"
  - "board todo list"
  - "notes file board-notes.json"
version: 1.0.0.0
---

# Notes and todo

## 1. OVERVIEW

The notes are the board's memory: one or two plain sentences per item, written for a reader who was not there. `note` writes them, `todo` lists the items still without one, and the build refuses while a done, running or in-review item has no note.

## 2. HOW IT WORKS

`note --item <id> --text <text>` notes a loop item or a phase, with an optional title and phase folder. `note --now <text>` and `--purpose <text>` set the header lines. `note --decision <title> --text <text>` records a decision, `--ask <title> --text <text>` records a question that waits, and `--answered <title>` removes it. The command refuses an unknown item id and an empty text. `todo` prints one line per done, running or in-review item without a note as `<id>: <title>`, or `nothing to write`. The notes live in `board-notes.json` in the owning folder, in the shape the notes schema declares, and the build names each item that still needs one on stderr before it writes anything.

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Generator | The note and todo commands and the build refusal |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs` | Store | The notes file and its shape checks |
| `.skilled/skills/sk-design/sk-design-loop-artifact/assets/notes.schema.json` | Schema | The shape of the notes file |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Node test | The notes and todo cases of the generator |
| `.skilled/skills/sk-design/sk-design-loop-artifact/assets/notes.schema.json` | Schema | The notes shape the store validates against |
| [small-model.md](../../manual-testing-playbook/updates/small-model.md) | Manual playbook | A session notes one item and rebuilds |
| [parent-goal.md](../../manual-testing-playbook/asking/parent-goal.md) | Manual playbook | The build names the running phase without a note |

## 4. SOURCE METADATA

- Group: Board basics
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `board-basics/notes-and-todo.md`
