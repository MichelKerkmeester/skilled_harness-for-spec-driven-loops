---
title: "deep-loop: Feature Catalog"
description: "Unified reference combining the complete feature inventory and current-reality reference for the deep-loop system."
last_updated: "2026-12-24"
version: 1.0.15.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "deep-loop feature catalog"
  - "dynamic loop mode"
  - "bounded verified loop"
  - "loop contract and runner"
  - "Detached run command"
  - "detached.cjs start"
  - "detached loop run"
  - "run a loop detached"
---

# deep-loop: Feature Catalog

## Overview

deep-loop runs a bounded work loop in the spec packet that owns the work. An operator starts it with `/deep:loop` when a goal needs work with a verify command and a clear stop condition.

| Category | Features | Details |
|---|---|---|
| [Command surface](#command-surface) | 3 | [features--commands-contract-and-routing.md](features--commands-contract-and-routing.md) |
| [Loop contract](#loop-contract) | 3 | [features--commands-contract-and-routing.md](features--commands-contract-and-routing.md) |
| [Runner commands](#runner-commands) | 9 | [features--runner-contract-and-recovery.md](features--runner-contract-and-recovery.md), [features--runner-items.md](features--runner-items.md) |
| [Safety guards](#safety-guards) | 8 | [features--safety-guards.md](features--safety-guards.md) |
| [Routing](#routing) | 2 | [features--commands-contract-and-routing.md](features--commands-contract-and-routing.md) |
| [Detached runs](#detached-runs) | 1 | [features--runner-contract-and-recovery.md](features--runner-contract-and-recovery.md) |

---

## Command surface

| Feature | What it does |
|---|---|
| [Deep loop command](features--commands-contract-and-routing.md#deep-loop-command) | Routes a /deep:loop request into the spec packet that owns the work and loads the mode skill, router and loop contract before the workflow runs. |
| [Execution modes](features--commands-contract-and-routing.md#execution-modes) | Runs the setup and dispatch as `:auto` without a prompt or `:confirm` with a setup prompt and an approval gate before round one. |
| [Setup and result presentation](features--commands-contract-and-routing.md#setup-and-result-presentation) | Defines the setup prompt, approval display, round line, result displays and next-step suggestions an operator sees during a loop run. |

---

## Loop contract

| Feature | What it does |
|---|---|
| [Goal Loop decision](features--commands-contract-and-routing.md#goal-loop-decision) | Declares the loop shape, cap and no-progress exit in one row of the Decisions table in the owning goal.md. |
| [Loop table](features--commands-contract-and-routing.md#loop-table) | Defines ordered work in loop.md as one table with six columns, dependencies and one verify command per row. |
| [Loop shapes](features--commands-contract-and-routing.md#loop-shapes) | Matches the work table to a list, rotation or graph plan and sets how next selects ready items and how each shape stops the loop. |

---

## Runner commands

| Feature | What it does |
|---|---|
| [Check command](features--runner-contract-and-recovery.md#check-command) | Validates goal.md, loop.md, the verify commands and the protected paths before work starts and refuses a broken contract or state log. |
| [Next command](features--runner-items.md#next-command) | Shows which loop items are ready to dispatch now, with the current round and the stop value. |
| [Start command](features--runner-items.md#start-command) | Marks a ready item as in flight before its executor is dispatched. |
| [Record command](features--runner-items.md#record-command) | Appends an item's result to the state log after baseline, repair and stop guards, running the verify itself only with `--run`. |
| [Status command](features--runner-items.md#status-command) | Reports loop progress, open items, findings and the stop reason. |
| [Rollback command](features--runner-contract-and-recovery.md#rollback-command) | Appends one rollback row that supersedes a verified work row or a passed final row. |
| [Rebind command](features--runner-contract-and-recovery.md#rebind-command) | Records the operator's approval of an edited contract or a moved packet so the existing state log stays usable. |
| [Review command](features--runner-contract-and-recovery.md#review-command) | Asks a second executor whether each mutating verify can fail and records the verdict as a verify_review row. |
| [Stop values](features--runner-items.md#stop-values) | Decides the loop stop from failure caps, failed items, completion and rotation progress and says what each stop refuses. |

---

## Safety guards

| Feature | What it does |
|---|---|
| [Single-writer rule](features--safety-guards.md#single-writer-rule) | Keeps one mutating writer active per worktree during dispatch. |
| [Verified record guard](features--safety-guards.md#verified-record-guard) | Allows a verified row only after the runner observed the verify pass itself, plus a failed baseline or reasoned skip for mutating items. |
| [Verify review gate](features--safety-guards.md#verify-review-gate) | Requires a passing review before an :auto pin or verify swap, unless `--no-review` opts out, and after a second fail an operator yes pins with a plain rebind. |
| [Protected files guard](features--safety-guards.md#protected-files-guard) | Hashes declared project files into the approved contract and refuses stateful runner commands after a protected file changes. |
| [Noisy verify trials guard](features--safety-guards.md#noisy-verify-trials-guard) | Grades a noisy mutating item over 4 to 20 runs and verifies the record only when it clears the baseline's Wilson interval. |
| [Isolated workspace guard](features--safety-guards.md#isolated-workspace-guard) | Runs a mutating item in a throwaway copy and applies its diff to the live tree only after a pass on an unchanged tree. |
| [State binding and refusals](features--safety-guards.md#state-binding-and-refusals) | Binds every state row to one packet and one worktree and refuses state files that could redirect a write. |
| [Detached stop guard](features--safety-guards.md#detached-stop-guard) | Stops a detached run by file first and signals its process group only when the recorded start time still matches. |

---

## Routing

| Feature | What it does |
|---|---|
| [Advisor routing](features--commands-contract-and-routing.md#advisor-routing) | Publishes the loop mode under the single system-deep-loop advisor identity, resolved by skill membership with no advisor map entry. |
| [Hub and mode routing](features--commands-contract-and-routing.md#hub-and-mode-routing) | Routes a loop request through the system-deep-loop hub to the deep-loop packet, which owns the loop contract. |

---

## Detached runs

| Feature | What it does |
|---|---|
| [Detached run command](features--runner-contract-and-recovery.md#detached-run-command) | Runs a loop under a driver process of its own with start, status, stop and note-line for a handover to a later session. |
