---
title: "sk-design-loop-artifact: BOARD BASICS"
description: "Feature catalog for the BOARD BASICS category of the sk-design-loop-artifact skill."
version: 1.0.2.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "board ask command"
  - "store the board answer"
  - "board.json answer"
  - "ask before making a board"
  - "board loop states"
  - "board states from the loop"
  - "loop-state.jsonl board"
  - "item states on the board"
  - "board phase states"
  - "goal phases on the board"
  - "phase status words board"
  - "child phases on the board"
  - "board notes"
  - "note a loop item"
  - "board todo list"
  - "notes file board-notes.json"
---

# sk-design-loop-artifact: BOARD BASICS

## Ask and store the answer

Runs ask to decide whether the one board question is asked and set to store the answer in the owning folder's board.json.

One command decides whether a run asks the board question, and one command stores the answer. `ask` prints `ask: true` or `ask: false` with a `reason:` line and writes nothing. `set` writes `board.json` in the owning folder.

### How It Works

`ask` prints false when an answer is already stored. Without one it prints true when `--starting loop` or `--starting parent-goal` is given, when the owner has a child phase that holds a `goal.md`, or when the packet or one of its child phases holds a `loop.md`. Otherwise it prints false, so a plain packet is never asked.

`set --answer live|local|none` writes the answer file in the owner the store resolves: the packet itself when it has child phases, else the folder that holds the board. For a live or local answer it also creates `board-notes.json` when missing and adds the ignore lines. For a none answer it removes the built pages of this board and keeps the notes. A second `set` keeps the address, the theme and the include list unless new values are given. The owner walk and the ask rules live in the store library; the commands themselves are thin wrappers in the generator.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Generator | The ask and set commands and their output lines |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs` | Store | The owner walk, the ask rules and the answer file |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Node test | The ask, owner and answer cases of the generator |
| [new-loop.md](../manual-testing-playbook/asking/new-loop.md) | Manual playbook | A fresh loop asks once and stores the local answer |
| [no-board.md](../manual-testing-playbook/asking/no-board.md) | Manual playbook | The none answer stores none and builds no pages |
| [resume.md](../manual-testing-playbook/command-surfaces/resume.md) | Manual playbook | A stored answer is never asked again |

## States from a loop

Reads the loop's items from loop.md and their recorded rows from loop-state.jsonl and states each item open, running, in review, done or unknown.

A loop packet's board shows the loop's own items in their own states. The records library reads the items from `loop.md` and their recorded rows from `loop-state.jsonl`, and states each item open, running, in review, done or unknown.

### How It Works

The item list comes from the loop contract table in `loop.md`, parsed with the same parser the deep-loop runner uses when it is present. The recorded rows decide the state: an item with no row is open, a started row marks it running, a row in review marks it in review, a verified row marks it done, and a row the reader cannot place marks it unknown. `status` prints the counts as one line, `board: <answer>, N done, N in review, N running, N open, N unknown`, and the board view groups the items by these states. An item that repeats over areas carries its area in the id the board shows.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/records.cjs` | Records | The loop items and their states from the packet's records |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Generator | The status line and the data the pages are built from |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Node test | The loop-state and unknown cases of the generator |
| [new-loop.md](../manual-testing-playbook/asking/new-loop.md) | Manual playbook | A loop packet's board is built from its loop records |

## States from phase records

Reads the child phase folders of a goal packet and states each phase from the status words in its own records.

A goal packet's board shows its child phases in the states their own records carry. The records library reads the numbered child phase folders in name order and states each phase from the status words in its `spec.md` and goal records.

### How It Works

The status words are matched longest first, so a long phrase wins over its first word: complete, completed, done, implemented, landed, shipped, closed, superseded and withdrawn read done; review and in review read in review; in progress and active read running; draft, planned, pending, ready, not started, scaffolded and approved read open. A phase whose records hold no deciding row reads unknown. A done word makes the phase done, and the board counts the boxes and criteria its records still leave open: the item shows "N boxes still open". A record that exists but cannot be read keeps the phase unknown. The owner rule puts the board of a goal packet on the parent folder, so the phases appear as the board's items.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/records.cjs` | Records | The status words and the phase states |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs` | Store | The child phase folders and the owner rule |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Node test | The phase-state cases of the generator |
| [parent-goal.md](../manual-testing-playbook/asking/parent-goal.md) | Manual playbook | A goal packet's board states its phases |

## Notes and todo

Writes optional notes. An item never owes one, and only other work without a note stops the build.

The notes are the board's memory: one or two plain sentences, written for a reader who was not there. A plain board needs none of them. `note` writes them, `todo` names other work that still owes a note or evidence, and the build refuses only while other work has no note or done other work has no evidence.

### How It Works

`note --item <id> --text <text>` notes a loop item or a phase, with an optional title and phase folder. An item without a written note carries the first sentence of the description in its spec, cut at 200 characters. `note --now <text>` and `--purpose <text>` set the header lines. `note --decision <title> --text <text>` records a decision, `--ask <title> --text <text>` records a question that waits, and `--answered <title>` removes it. The command refuses an unknown item id and an empty text. The notes live in `board-notes.json` in the owning folder, in the shape the notes schema declares. The build names other work without a note, and done other work without evidence, on stderr before it writes anything. An item is never named.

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
| [small-model.md](../manual-testing-playbook/updates/small-model.md) | Manual playbook | A session notes one item and rebuilds |
