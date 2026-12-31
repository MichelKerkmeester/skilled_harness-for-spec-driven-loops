---
title: "States from phase records"
description: "Reads the child phase folders of a goal packet and states each phase from the status words in its own records."
trigger_phrases:
  - "board phase states"
  - "goal phases on the board"
  - "phase status words board"
  - "child phases kanban"
version: 1.0.0.0
---

# States from phase records

## 1. OVERVIEW

A goal packet's board shows its child phases in the states their own records carry. The records library reads the numbered child phase folders in name order and states each phase from the status words in its `spec.md` and goal records.

## 2. HOW IT WORKS

The status words are matched longest first, so a long phrase wins over its first word: complete, completed, done, implemented, shipped and closed read done; review and in review read in review; in progress and active read running; draft, planned, pending, not started, scaffolded and approved read open. A phase whose records hold no deciding row reads unknown. The owner rule puts the board of a goal packet on the parent folder, so the phases appear as the board's items and a running or done phase without a note stops the build by name.

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/records.cjs` | Records | The status words and the phase states |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs` | Store | The child phase folders and the owner rule |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Node test | The phase-state cases of the generator |
| [parent-goal.md](../../manual-testing-playbook/asking/parent-goal.md) | Manual playbook | A goal packet's board states its phases and notes the running one |

## 4. SOURCE METADATA

- Group: Board basics
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `board-basics/phase-states.md`
