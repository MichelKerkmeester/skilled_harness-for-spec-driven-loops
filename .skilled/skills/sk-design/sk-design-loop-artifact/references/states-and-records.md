---
title: "States and Records"
description: "Which record decides the state of an item on a loop progress artifact, why an item shows unknown, and what to correct."
trigger_phrases:
  - "board state unknown"
  - "progress board item state"
  - "loop progress artifact item state"
  - "why is the item in review"
  - "board records"
importance_tier: normal
contextType: reference
version: 1.0.6.0
---

# States and Records

Open this when an item shows a state you did not expect. The answer is always in a record, never in a note.

---

## 1. OVERVIEW

### Purpose

Find the record behind a state, so the record gets corrected and not the page.

### When to Use

- An item shows unknown, or stays in review after the work ended.
- A phase and a loop item seem to describe the same work.
- Two items carry an id you did not write.

### Core Principle

Doubt never reads as done. When a record is missing, cut off or contradicts itself, the artifact shows less progress and not more. An item waits for the ids in `after`. Only they decide whether it is ready. The phases its spec names as Predecessor or under Dependencies stand in `from`. They draw wires in the graph and never decide a state.

---

## 2. STATES OF A PHASE

A phase is a numbered child folder, such as `001-name`, that holds a `spec.md`. The status row in `spec.md` decides:

| Status word | State |
|---|---|
| draft, planned, pending, ready, not started, scaffolded, approved | Open |
| in progress, active | Running |
| review, in review | In review |
| complete, completed, done, implemented, landed, shipped, closed, superseded, withdrawn | Done |
| No status row, two rows that disagree, or another word | Unknown |

A done word makes the item done. The artifact then counts the boxes and the criteria its records still leave open, and the item shows the count: "N boxes still open". A record that exists but cannot be read keeps the item unknown, because an unreadable record cannot be counted.

---

## 3. STATES OF A LOOP ITEM

The items come from the table in `loop.md`, and their history from `loop-state.jsonl`. The latest row of an item decides:

| Latest record | State | The artifact adds |
|---|---|---|
| No row yet, and the runner lists the item as open | Open | |
| Started and not finished | Running | |
| Verified | Done | |
| Verified, but a watched file changed afterwards | In review | Changed since its check |
| Failed | In review | Check failed |
| Repaired, and not checked again yet | In review | Repaired |
| Taken back | In review | Rolled back |
| A row that cannot be placed, or a contract changed after approval | Unknown | |

An item that repeats over areas shows once per area, with the area in its id.

---

## 4. WHEN A PHASE AND A LOOP ITEM MEET

- A loop item named like a phase folder decides that phase and gets no row of its own.
- A note with `--phase <folder>` ties an item to a phase. The item then decides the phase and keeps its own row.
- When several items decide one phase, the one that needs most attention wins: trouble, then unknown, running, in review and open. Done comes last.
- Items that share an id get their folder number in front, so a note always reaches one row.

---

## 5. REPAIR AN UNKNOWN STATE

1. Run `status` and see how many items are unknown.
2. Open the record the tables above name for that item.
3. For a phase, correct the status row or the box that is cut off.
4. For a loop, run the loop's own `status` command. It says which row or which contract change it refuses.
5. Build again.

Do not change a record to get a nicer artifact. When you cannot tell what happened, leave it unknown and ask the owner.

---

## 6. RELATED RESOURCES

- [States from phase records](feature-catalog/features.md#states-from-phase-records) - the phase rules with their source files and tests.
- [States from a loop](feature-catalog/features.md#states-from-a-loop) - the loop rules with their source files and tests.
- [`command-reference.md`](./command-reference.md) - the options of `status` and `note`.
