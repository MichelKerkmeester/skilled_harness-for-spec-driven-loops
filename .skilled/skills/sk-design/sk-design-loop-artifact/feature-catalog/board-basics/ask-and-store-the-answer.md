---
title: "Ask and store the answer"
description: "Runs ask to decide whether the one board question is asked and set to store the answer in the owning folder's board.json."
trigger_phrases:
  - "board ask command"
  - "store the board answer"
  - "board.json answer"
  - "ask before making a board"
version: 1.0.0.0
---

# Ask and store the answer

## 1. OVERVIEW

One command decides whether a run asks the board question, and one command stores the answer. `ask` prints `ask: true` or `ask: false` with a `reason:` line and writes nothing. `set` writes `board.json` in the owning folder.

## 2. HOW IT WORKS

`ask` prints false when an answer is already stored. Without one it prints true when `--starting loop` or `--starting parent-goal` is given, when the owner has a child phase that holds a `goal.md`, or when the packet or one of its child phases holds a `loop.md`. Otherwise it prints false, so a plain packet is never asked.

`set --answer live|local|none` writes the answer file in the owner the store resolves: the packet itself when it has child phases, else the folder that holds the board. For a live or local answer it also creates `board-notes.json` when missing and adds the ignore lines. For a none answer it removes the built pages of this board and keeps the notes. A second `set` keeps the address, the theme and the include list unless new values are given. The owner walk and the ask rules live in the store library; the commands themselves are thin wrappers in the generator.

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Generator | The ask and set commands and their output lines |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs` | Store | The owner walk, the ask rules and the answer file |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Node test | The ask, owner and answer cases of the generator |
| [new-loop.md](../../manual-testing-playbook/asking/new-loop.md) | Manual playbook | A fresh loop asks once and stores the local answer |
| [no-board.md](../../manual-testing-playbook/asking/no-board.md) | Manual playbook | The none answer stores none and builds no pages |
| [resume.md](../../manual-testing-playbook/command-surfaces/resume.md) | Manual playbook | A stored answer is never asked again |

## 4. SOURCE METADATA

- Group: Board basics
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `board-basics/ask-and-store-the-answer.md`
