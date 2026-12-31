---
title: "Refresh by the loop runner"
description: "The deep-loop runner rebuilds the board after each recorded item, so a run never builds by hand."
trigger_phrases:
  - "loop runner refreshes the board"
  - "board stays current while the loop runs"
  - "refreshBoard loop.cjs"
  - "runner builds the board"
version: 1.0.0.0
---

# Refresh by the loop runner

## 1. OVERVIEW

A running loop keeps its board current without anyone building by hand. The deep-loop runner rebuilds the board after each recorded item, so the pages never drift behind the work.

## 2. HOW IT WORKS

The runner's refresh walks from the packet up to the folder named `specs`, looking for the first `board.json`. Without one, or with the answer none, there is nothing to refresh and the walk returns. With a live or local answer it runs the mode's `board.cjs build` in its own process group under a time limit, so a stuck build cannot hold the loop. The runner also keeps the board's own files out of the tree digests it records, so a rebuild never looks like a change to the work. The detached driver tells its lead the same rule in prose: note an item before it starts and when it ends, and build nothing by hand because the runner does it.

## 3. SOURCE FILES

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

## 4. SOURCE METADATA

- Group: Integrations
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `integrations/loop-runner-refresh.md`
