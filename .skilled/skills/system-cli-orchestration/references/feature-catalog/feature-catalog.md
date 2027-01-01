---
title: "system-cli-orchestration: Feature Catalog"
description: "Current-state inventory for CLI executor routing, compiled dispatch, authorization, session-isolated goal bindings and the experimental Mistral Vibe mode."
last_updated: "2026-11-19"
version: 1.7.28.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "system-cli-orchestration feature catalog"
  - "system-cli-orchestration hub capabilities"
  - "cli executor dispatch routing"
  - "system-cli-orchestration compiled routing"
  - "cross-runtime goal isolation"
  - "Mistral Vibe Dispatch Mode"
  - "cli executor two-axis dispatch routing"
  - "system-cli-orchestration hub-router scoring"
  - "cli-opencode cli-claude-code cli-codex dispatch"
  - "system-cli-orchestration smart routing"
  - "compiled routing and legacy fallback"
  - "SPECKIT_COMPILED_ROUTING"
  - "compiled route front door"
  - "system-cli-orchestration compiled routing"
  - "cli dispatch authorization"
  - "dispatch inspector classification"
  - "quote-safe executor normalization"
  - "shouldDenyPiDispatch pi authorization gate"
  - "OpenCode Version Detection"
  - "opencode version detection"
  - "resolveOpencodeBinary version probe"
  - "Mistral Vibe Dispatch Mode"
  - "mistral vibe in print mode"
  - "vibe print mode"
  - "delegate to vibe"
  - "cli-mistral-vibe"
---

# system-cli-orchestration: Feature Catalog

## Overview

The hub resolves which CLI executor packet conducts a dispatched session instead of running the CLI itself. Use it when a task must run through an external CLI executor such as OpenCode, Claude Code, Codex, Pi or Mistral Vibe.

| Category | Features | Details |
|---|---|---|
| [CLI executor dispatch routing](#cli-executor-dispatch-routing) | 1 | [features.md](features.md) |
| [Compiled routing](#compiled-routing) | 1 | [features.md](features.md) |
| [CLI dispatch authorization and inspection](#cli-dispatch-authorization-and-inspection) | 1 | [features.md](features.md) |
| [Session-isolated goal bindings](#session-isolated-goal-bindings) | 1 | - |
| [OpenCode version detection](#opencode-version-detection) | 1 | [features.md](features.md) |
| [Mistral Vibe dispatch mode](#mistral-vibe-dispatch-mode) | 1 | [features.md](features.md) |

---

## CLI executor dispatch routing

| Feature | What it does |
|---|---|
| [CLI Executor Two-Axis Dispatch Routing](features.md#cli-executor-two-axis-dispatch-routing) | Resolves a request to one executor, an ordered bundle or a deferred disambiguation across the five workflow modes. |

---

## Compiled routing

| Feature | What it does |
|---|---|
| [Compiled Routing And Legacy Fallback](features.md#compiled-routing-and-legacy-fallback) | Lets a compiled router resolve the mode before registry-driven routing, on by default, with SPECKIT_COMPILED_ROUTING=0 as the kill-switch. |

---

## CLI dispatch authorization and inspection

| Feature | What it does |
|---|---|
| [Shared Dispatch Inspector And Pi Authorization Gate](features.md#shared-dispatch-inspector-and-pi-authorization-gate) | Classifies a Bash command as direct, ambiguous or none and turns that into an allow or deny decision for Pi dispatches. |

---

## Session-isolated goal bindings

| Feature | What it does |
|---|---|
| [Native Session Scope And Legacy Quarantine](../../../../hooks/goal/README.md) | Stores one goal record per workspace, runtime and session id, binds that session to a packet `goal.md` and never injects legacy `active-goal.json`. |

---

## OpenCode version detection

| Feature | What it does |
|---|---|
| [OpenCode Version Detection](features.md#opencode-version-detection) | Resolves the OpenCode binary, parses its --version output into a family and dispatches only when the family is v2. |

---

## Mistral Vibe dispatch mode

| Feature | What it does |
|---|---|
| [Mistral Vibe Dispatch Mode](features.md#mistral-vibe-dispatch-mode) | Runs one task through vibe -p print mode over a closed DeepSeek V4.1 Flash roster, pinned to vibe 3.2 and still experimental. |
