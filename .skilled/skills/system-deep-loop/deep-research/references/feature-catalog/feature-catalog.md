---
title: "deep-research: Feature Catalog"
description: "Unified reference combining the complete feature inventory and current-reality reference for the deep-research autonomous research loop."
version: 1.14.23.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "deep-research feature catalog"
---

# deep-research: Feature Catalog

## Overview

deep-research runs an autonomous research loop that investigates a topic over many iterations and writes a research document when its stop rules end the run. Operators start it with the `/deep:research` command and read the packet it leaves behind.

| Category | Features | Details |
|---|---|---|
| [Loop lifecycle](#loop-lifecycle) | 11 | [features--loop-lifecycle.md](features--loop-lifecycle.md) |
| [State management](#state-management) | 10 | [features--state-and-output.md](features--state-and-output.md) |
| [Convergence](#convergence) | 7 | [features--convergence.md](features--convergence.md) |
| [Research output](#research-output) | 2 | [features--state-and-output.md](features--state-and-output.md) |

---

## Loop lifecycle

| Feature | What it does |
|---|---|
| [Initialization](features--loop-lifecycle.md#initialization) | Creates the research packet, its canonical state files and the lineage mode before the first iteration runs. |
| [Iteration dispatch](features--loop-lifecycle.md#iteration-dispatch) | Runs one fresh-context research iteration, captures its evidence and syncs the packet state afterward. |
| [Convergence check](features--loop-lifecycle.md#convergence-check) | Decides after each iteration whether the loop continues, enters recovery or reaches a legal stop. |
| [Synthesis](features--loop-lifecycle.md#synthesis) | Compiles the iteration trail into the canonical research document and closes the loop state. |
| [Memory save](features--loop-lifecycle.md#memory-save) | Preserves the finished packet through the supported continuity save boundary after synthesis. |
| [Fan-out loop dispatch](features--loop-lifecycle.md#fan-out-loop-dispatch) | Runs several research lineages in parallel through three opt-in workflow steps. |
| [Run-now control](features--loop-lifecycle.md#run-now-control) | Forces one immediate iteration out of cadence through a one-shot sentinel file. |
| [Per-iteration lineage context refresh](features--loop-lifecycle.md#per-iteration-lineage-context-refresh) | Refreshes the next prompt's context line from the lineage state the reducer just rewrote. |
| [Loop-wide dry-run](features--loop-lifecycle.md#loop-wide-dry-run) | Previews the workflow with safe reads and halts before every mutation boundary. |
| [Resource Map Emission](features--loop-lifecycle.md#resource-map-emission) | Emits a ten-category resource map coverage ledger from converged delta evidence at synthesis. |
| [Completed-run extension (--extend)](features--loop-lifecycle.md#completed-run-extension---extend) | Adds N iterations to a completed run in the same session and generation and records one run_extended event. |

---

## State management

| Feature | What it does |
|---|---|
| [JSONL state log](features--state-and-output.md#jsonl-state-log) | Append-only JSONL ledger of config, iteration and lifecycle events for a packet, re-read by the reducer, convergence and recovery logic. |
| [Strategy tracking](features--state-and-output.md#strategy-tracking) | Turns iteration lines and event records into a readable picture of answered questions, dead ends, next focus and stop blockers. |
| [Config management](features--state-and-output.md#config-management) | Holds the immutable loop contract with budgets, thresholds, retry ceilings, file protections and runtime capability pointers. |
| [Injection inbox provenance](features--state-and-output.md#injection-inbox-provenance) | Lets operators and analyst flows add questions during an active run through an append-only inbox that keeps the origin of each question. |
| [Question conflict ownership](features--state-and-output.md#question-conflict-ownership) | Makes the registry the question owner and records inbox disagreements as explicit conflict events with operator decisions. |
| [Rejected-pattern cache](features--state-and-output.md#rejected-pattern-cache) | Keeps rejected candidates in a bounded cache so they stay out of next-focus and recovery selection until removed or reset. |
| [Ideas backlog lifecycle](features--state-and-output.md#ideas-backlog-lifecycle) | Promotes recurring leaf-agent ideas through a reducer-owned observation threshold and ranking rules. |
| [Dashboard sparkline trend](features--state-and-output.md#dashboard-sparkline-trend) | Renders novelty and score history as dashboard sparklines and can emit an advisory event when the recent trend is flat for the configured window. |
| [Next Focus free-text guard](features--state-and-output.md#next-focus-free-text-guard) | Derives the next focus from open questions and the latest leaf so answered questions and status free text cannot hijack it. |
| [Findings gate and focusAlignment read leaf fields](features--state-and-output.md#findings-gate-and-focusalignment-read-leaf-fields) | Judges what each leaf wrote, failing unenumerated findings and holding runs that answer outside their key questions. |

---

## Convergence

| Feature | What it does |
|---|---|
| [Three-signal model](features--convergence.md#three-signal-model) | Nominates STOP or CONTINUE from a weighted vote over novelty, noise and question coverage. |
| [Anti-convergence floor](features--convergence.md#anti-convergence-floor) | Blocks a convergence STOP until a configured minimum iteration floor clears. |
| [Stuck detection](features--convergence.md#stuck-detection) | Counts no-progress runs and routes the loop into targeted recovery instead of blind repetition. |
| [Quality guards](features--convergence.md#quality-guards) | Blocks weak or incomplete stops until source diversity and focus alignment pass. |
| [Graph convergence](features--convergence.md#graph-convergence) | Folds coverage-graph signals into the legal-stop evaluation when graph events exist. |
| [Divergent convergence mode](features--convergence.md#divergent-convergence-mode) | Turns an eligible legal STOP into a bounded scope-expansion pivot instead of immediate synthesis. |
| [Expansive depth mode (--depth-mode=expansive)](features--convergence.md#expansive-depth-mode---depth-modeexpansive) | Seeds depth-one frontier nodes, admits proposals under caps and holds a convergence stop while frontier nodes stay open. |

---

## Research output

| Feature | What it does |
|---|---|
| [Progressive synthesis](features--state-and-output.md#progressive-synthesis) | Keeps the research document live during the loop while the workflow still owns the final synthesis pass. |
| [Negative knowledge](features--state-and-output.md#negative-knowledge) | Carries ruled-out approaches and dead ends through iteration files, reducer sync and final synthesis as first-class output. |
