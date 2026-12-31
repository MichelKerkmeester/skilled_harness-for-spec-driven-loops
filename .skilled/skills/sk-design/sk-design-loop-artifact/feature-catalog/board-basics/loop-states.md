---
title: "States from a loop"
description: "Reads the loop's items from loop.md and their recorded rows from loop-state.jsonl and states each item open, running, in review, done or unknown."
trigger_phrases:
  - "board loop states"
  - "kanban states from the loop"
  - "loop-state.jsonl board"
  - "item states on the board"
version: 1.0.0.0
---

# States from a loop

## 1. OVERVIEW

A loop packet's board shows the loop's own items in their own states. The records library reads the items from `loop.md` and their recorded rows from `loop-state.jsonl`, and states each item open, running, in review, done or unknown.

## 2. HOW IT WORKS

The item list comes from the loop contract table in `loop.md`, parsed with the same parser the deep-loop runner uses when it is present. The recorded rows decide the state: an item with no row is open, a started row marks it running, a row in review marks it in review, a verified row marks it done, and a row the reader cannot place marks it unknown. `status` prints the counts as one line, `board: <answer>, N done, N in review, N running, N open, N unknown`, and the kanban page groups the items by these states. An item that repeats over areas carries its area in the id the board shows.

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/records.cjs` | Records | The loop items and their states from the packet's records |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Generator | The status line and the data the pages are built from |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Node test | The loop-state and unknown cases of the generator |
| [new-loop.md](../../manual-testing-playbook/asking/new-loop.md) | Manual playbook | A loop packet's board is built from its loop records |

## 4. SOURCE METADATA

- Group: Board basics
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `board-basics/loop-states.md`
