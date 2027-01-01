---
title: "system-deep-loop: Feature Catalog"
description: "Current-state inventory for the system-deep-loop hub, covering its three registry-driven workflow modes and the default-on compiled-routing fast path that resolves ahead of them."
last_updated: "2026-12-10"
version: 1.0.17.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "system-deep-loop feature catalog"
  - "system-deep-loop hub capabilities"
  - "deep-loop mode classification"
  - "bounded loop mode"
  - "/deep:loop"
  - "system-deep-loop compiled routing"
  - "fan-out write containment"
  - "preserve rather than revert out-of-scope writes"
  - "unattributed out-of-scope writes"
  - "shared checkout churn detection"
  - "compiled routing and legacy fallback"
  - "SPECKIT_COMPILED_ROUTING"
  - "compiled route front door"
  - "system-deep-loop compiled routing"
---

# system-deep-loop: Feature Catalog

## Overview

The `system-deep-loop` hub classifies a request into a research, review or loop packet through `mode-registry.json` and loads the resolved packet. The `/deep:*` commands and native agent types reach the same packets through their own static routers.

| Category | Features | Details |
|---|---|---|
| [Deep-loop mode routing](#deep-loop-mode-routing) | 4 | [features.md](features.md) |
| [Fan-out write containment](#fan-out-write-containment) | 1 | [features.md](features.md) |
| [Compiled routing](#compiled-routing) | 1 | [features.md](features.md) |

---

## Deep-loop mode routing

| Feature | What it does |
|---|---|
| [Registry-Driven Deep-Loop Mode Classification](features.md#registry-driven-deep-loop-mode-classification) | Classifies a request into a research, review or loop packet through mode-registry.json and loads the resolved packet. |
| [Loop Mode (/deep:loop)](features.md#loop-mode-deeploop) | Runs a bounded, verified work loop from a contract in goal.md and loop.md, with loop.cjs validating the contract before every command and recording results. |
| [Depth mode flag (--depth-mode)](features.md#depth-mode-flag---depth-mode) | Selects default or expansive depth on /deep:research and /deep:review without changing the registry-driven mode classification. |
| [Completed-run extension flags (--extend, --extend-minutes)](features.md#completed-run-extension-flags---extend---extend-minutes) | Reopens a completed single-executor /deep:research or /deep:review run in place with --extend=N and adds minutes to its budget with --extend-minutes=M. |

---

## Fan-out write containment

| Feature | What it does |
|---|---|
| [Fan-Out Write Containment](features.md#fan-out-write-containment) | Keeps a dispatched fan-out lane's writes inside its lineage directory and preserves out-of-scope writes instead of undoing them. |

---

## Compiled routing

| Feature | What it does |
|---|---|
| [Compiled Routing And Legacy Fallback](features.md#compiled-routing-and-legacy-fallback) | Resolves the mode through a compiled router ahead of the registry-driven classification, on by default with SPECKIT_COMPILED_ROUTING=0 as the kill-switch. |
