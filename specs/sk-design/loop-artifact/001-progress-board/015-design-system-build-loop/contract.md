---
title: "Contract: The data, the parts and the one command of the board"
description: "What the workers build and what the outside checks read, so each phase can start without asking."
trigger_phrases:
  - "board data contract"
  - "board show output"
importance_tier: "normal"
contextType: "general"
---
# Contract: The data, the parts and the one command of the board

The approved drawing stands in `../010-board-redesign/scratch/designs/e-final/`. This file fixes what the drawing leaves open.

## 1. AN ITEM

An item is a phase of the packet or a row of its loop. A folder below a phase is a part of that phase and never an item. When a loop row works on a phase, both are one item.

| Field | Meaning | When the record holds nothing |
|---|---|---|
| `id` | Folder number, or loop id | Always there |
| `title` | Folder name, or loop id | Always there |
| `label` | Title of the spec, or the evidence bar | Empty |
| `state` | `open`, `running`, `review`, `done` or `unknown` | `unknown` |
| `reason` | Why the state is unknown, in one plain sentence | Left out unless unknown |
| `note` | The written note, else the first sentence of the spec description, at most 200 characters | Empty |
| `open` | How many boxes and criteria are still open in a done item | Left out |
| `proof` | What closes a done item. `superseded` or `withdrawn` stands in it when the status says so | Left out |
| `at` | Last change named by the record | Left out |
| `after` | Ids it waits for | `[]` |
| `parts` | Parts as `{title, state, path}` | `[]` |
| `agents` | `{model, effort, cli, role, on}`, only what a table or run record names | `[]` |
| `path`, `files` | Folder from the repository root, and the main documents in it | Path is always there |

The board data also has `events`: `{id, to, at}` in order of time, from the loop log and the dates in the records.

## 2. STATES

- `Complete`, `Completed`, `Done`, `Closed`, `Landed`, `Implemented`, `Superseded` and `Withdrawn` at the start of a status mean done, also when a colon, a full stop or more text follows.
- `Review` and `In review` mean in review. `In progress` means running. `Planned`, `Draft`, `Pending` and `Ready` mean open.
- A sentence that only begins with such a word, such as `Complete the import first`, gives no state.
- The status of the spec decides. When it says done while boxes in `tasks.md` or the criteria of `goal.md` are open, or a criterion is unmet, the item is done and `open` counts them. A card then says `4 boxes still open`. A record that exists and cannot be read still makes the item unknown.

## 3. AGENTS

The executor cell of a loop table is read as `<model> <effort> through <command line>`. `Mistral 5 Flash max through Vibe` gives the model `Mistral 5 Flash`, the effort `max` and the command line `Vibe`. A cell such as `the lead of this loop` or `local agent` names no agent. `on` is true only for a unit the loop log shows in flight.

## 4. THE ONE COMMAND

`board.cjs show --packet <dir> [--out <dir>]` reads, checks, builds and prints at most 10 lines:

```text
page: <path of the page>
title: <title for the artifact>
live: <address, or none>
state: 159 items, 131 done, 9 running, 12 review, 2 open, 5 unknown
next: <one line: what to do with the page>
```

- It asks nothing. Without `--out` it stores the answer `live` when none is stored. A stored `none` becomes `live`, because the person now asks for a board.
- With `--out` it writes the page only there and changes nothing in the packet.
- A problem is one line `problem: <what>; <repair>`. A secret or private address still stops the page with exit 1.
- One page holds all five views. The old commands keep working.

## 5. AUTOMATIC

- After a yes the page is built again after each loop item, as today, and after each save of the packet through `generate-context.js --full-auto`.
- A board that fails, hangs or is missing changes no exit code and no output of the save.
- Bringing the page online needs the artifact tool of the runtime. The one line `publish: <path> <address>` tells the agent to do it, and no question follows.

A worker run keeps its journal in `scratch/runs/<name>/out/`, outside git. A review names its run in a line `Run: <name>` and the code it read in a line `tree <hash>`, which `check.cjs tree` prints.

## 6. LIMITS

| What | Limit |
|---|---|
| `/design:board` command file | 2,000 bytes, and it names no other file to read |
| Output of `show` | 10 lines |
| Files read for a plain question about a board | 16,000 bytes |
| Code and style a page carries, joined from `assets/system/` | 90,000 bytes |
| Raw values outside `assets/system/tokens/` | No colour, and no length of 3 px or more except in a media or container query |
| Reading 160 phases | 2 seconds |
| A board made by a fresh agent | 3,000 tokens, counted as bytes of its journal divided by four: what it read, wrote and got back |
