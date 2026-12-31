---
title: "sk-design-loop-artifact: INTEGRATIONS"
description: "Feature catalog for the INTEGRATIONS category of the sk-design-loop-artifact skill."
version: 1.0.2.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "loop runner refreshes the board"
  - "board stays current while the loop runs"
  - "refreshBoard loop.cjs"
  - "runner builds the board"
  - "board question in the commands"
  - "--board flag"
  - "command asks the board question"
  - "speckit plan board question"
  - "board line of a handover"
  - "Board: packet local current"
  - "handover note board"
  - "hand over a board"
---

# sk-design-loop-artifact: INTEGRATIONS

## Refresh by the loop runner

The deep-loop runner rebuilds the board after each recorded item, so a run never builds by hand.

A running loop keeps its board current without anyone building by hand. The deep-loop runner rebuilds the board after each recorded item, so the pages never drift behind the work.

### How It Works

The runner's refresh walks from the packet up to the folder named `specs`, looking for the first `board.json`. Without one, or with the answer none, there is nothing to refresh and the walk returns. With a live or local answer it runs the mode's `board.cjs build` in its own process group under a time limit, so a stuck build cannot hold the loop. The runner also keeps the board's own files out of the tree digests it records, so a rebuild never looks like a change to the work. The detached driver tells its lead the same rule in prose: note an item before it starts and when it ends, and build nothing by hand because the runner does it.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Loop runner | The refresh walk, the build call and the digest exclusions |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/detached-driver.cjs` | Detached driver | The note-and-never-build rule given to the lead |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Node test | The runner's board refresh against a fake generator |
| `.skilled/skills/sk-design/sk-design-loop-artifact/references/progress-board.md` | Reference | The update moments the runner carries out |

## Refresh after a save

A full-auto save rebuilds the board when it ends, silently, and never changes the save.

A save that ends in full-auto mode keeps the board current without anyone building by hand. The save runs the mode's `board.cjs build` once it is done, and every failure of that build is silent.

### How It Works

The continuity writer of system-spec-kit calls the refresh after a successful save in full-auto mode. It finds `board.cjs` relative to its own file, in the source and the dist layout, and returns when the board skill is not installed. The build itself decides whether the packet has a stored yes, so a packet without one is left alone. The build runs in its own process group under a time limit of 10 seconds, which `LOOP_BOARD_TIMEOUT_MS` may lower, and the save waits for it because the caller reads the page as soon as the save returns. However the build ends, its process group is ended. The save has already succeeded at that point: its exit code and its output are final, and no word of the build reaches them.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/cli/continuity/generate-context.ts` | Continuity writer | The refresh call, the script walk and the time limit |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Generator | The build the save runs |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/references/progress-board.md` | Reference | The update moments the save carries out |

## The question in the commands

The calling commands carry the one agreed question in their setup, take the --board flag and store the answer with set.

The calling commands carry the board question in their own setup, in the same words the mode uses. A command that takes `--board=live|local|none` answers the question in advance; without the flag, `ask` decides whether the question appears.

### How It Works

The deep-loop, create-goal and speckit plan, complete and implement commands each name the question once in their presentation contract, with the same three choices, and each takes the `--board` flag in its argument hint. The flag binds the answer, so the run never asks. Without the flag the command runs `board.cjs ask` against the packet: `:auto` asks only the board question when `ask` prints true, and a run that cannot ask makes no board, stores nothing and says so. Once the answer is given, from the flag or from the reply, the command stores it with `board.cjs set`. A resume never asks, and a stored answer is never asked again. The one wording lives in the mode's rule reference, and every command copies it from there.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/references/progress-board.md` | Rule reference | The one agreed question, the flag rule and the auto rule |
| `.skilled/commands/speckit/assets/speckit-plan-presentation.txt` | Command contract | The plan setup questions including the board question |
| `.skilled/commands/deep/assets/deep-loop-presentation.txt` | Command contract | The loop setup questions including the board question |
| `.skilled/commands/create/goal.md` | Command router | The goal command that starts the parent-goal ask |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [spec-command.md](../manual-testing-playbook/command-surfaces/spec-command.md) | Manual playbook | A spec command asks once in the same words and stores the answer |
| [auto-with-flag.md](../manual-testing-playbook/command-surfaces/auto-with-flag.md) | Manual playbook | The flag answers in advance and no question is asked |
| [auto-without-flag.md](../manual-testing-playbook/command-surfaces/auto-without-flag.md) | Manual playbook | Auto mode without the flag asks only the board question |

## The board line of a handover

A run that leaves a board behind ends its handover note with one line naming the packet, the address or local, and current or behind.

A run that leaves a board behind ends its handover note with one line: `Board: <packet>, <address or local>, <current or behind>`. The next session reads that line first.

### How It Works

The rule reference holds the line and its three parts. The packet is the folder the board belongs to. The address is the live page address, or the word local when the board keeps local pages only. Current or behind says whether the live page matches the work now, as `board.cjs status` reports. The speckit handoff command names the board in the note it writes, so a handover that leaves a board never loses track of it.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/references/progress-board.md` | Rule reference | The handover line and its three parts |
| `.skilled/commands/speckit/handoff.md` | Command router | The handover note that names the board |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [handover.md](../manual-testing-playbook/updates/handover.md) | Manual playbook | A handover note ends with the one board line |
