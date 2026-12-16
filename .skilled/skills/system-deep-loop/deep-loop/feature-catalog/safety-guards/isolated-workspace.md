---
title: "Isolated workspace guard"
description: "Runs a mutating item in a throwaway copy and applies its diff to the live tree only after a pass on an unchanged tree."
trigger_phrases:
  - "Isolated workspace guard"
  - "isolate line"
  - "throwaway loop workspace"
  - "loop diff apply"
version: 1.0.1.0
---

# Isolated workspace guard

## 1. OVERVIEW

Runs a mutating item in a throwaway copy and applies its diff to the live tree only after a pass on an unchanged tree.

A mutating executor writes the files it owns. Without isolation a failed item leaves its partial edits in the live tree for the next reader to trip over. The guard moves that work into a copy made at `start`, verifies it there and lets only a passing diff reach the live tree. It is opt-in per item, so a packet without the line keeps the in-place behavior.

---

## 2. HOW IT WORKS

### The Isolate Line

An optional `isolate: <id>, <id>` line names the mutating items that run in a copy, and one id is enough. Every id must exist, appear once and mutate files. `check` refuses an empty id list with `loop.md isolate line must use "isolate: <id>, <id>" with at least one item id`, an unknown id with `loop.md isolate line names unknown item id "<id>"`, a repeated id with `loop.md isolate line names item id "<id>" more than once`, a read-only item with `loop.md isolate line names read-only item "<id>"`, and a second line with `loop.md may contain only one isolate line`.

### The Copy At Start

`start` removes any earlier copy still on disk for that unit, then lists the live tree's tracked and untracked files and copies them into a directory made with the `loop-workspace-` prefix under the system temp directory. The copy leaves out the packet's `loop-state.jsonl` and `.loop-pinned/`, so runner-owned state never lands in the diff. It runs one private commit inside the copy so later changes diff against the tree it received. The `started` row stores `workspace.path` and `workspace.live_fingerprint`, and `start` prints the path for the executor to work in. No branch and no git worktree is created.

The copy holds tracked and untracked files only. An ignored dependency tree such as `node_modules` is not copied, so only an item whose verify runs from the copied files belongs on the line.

### Verify, Apply Or Discard

`record --run` reads the open workspace from the latest `started` row for the unit and refuses with `isolated item <id> has no open workspace; run start first` when there is none, when a work row already closed it, or when its path is gone. The verify runs with the copy as its working directory.

On a failure the live tree is untouched, the row stores `workspace` with `applied: false`, and the runner removes the copy after the row is written. On a pass the runner stages the copy's changes, reads a binary diff and compares the live fingerprint with the one taken at `start`. A changed live tree refuses the pass with `isolated item <id> is refused: the live tree changed since start`, keeps the copy and prints its path for inspection. A diff the live tree will not take refuses with `isolated item <id> is refused: its diff does not apply to the live tree`. Otherwise the runner applies the binary diff, stores `workspace` with `path`, `diff_sha256`, `files` and `applied: true`, and removes the copy. The row's `tree` fingerprint is read from the live tree after the apply, so an applied pass is not reported stale. A refusal writes no row.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Script | Parses the `isolate:` line, creates and fingerprints the copy at `start`, and verifies, applies or discards it at `record --run`. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract | Documents the line, the copy rules, the row fields and the refusals. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Workflow | Passes the workspace path to the executor as its working directory. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Covers isolate-line refusals, the copy of uncommitted files, an applied pass, a discarded failure, a live write that refuses the pass and a record without an open workspace. |

---

## 4. SOURCE METADATA

- Group: Safety guards
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `safety-guards/isolated-workspace.md`

Related references:
- [start-command.md](../runner-commands/start-command.md) - Creates the copy and the started row.
- [record-command.md](../runner-commands/record-command.md) - Runs the verify in the copy and applies the diff.
- [protected-files.md](protected-files.md) - Pins the scorer bytes a verify reads.
