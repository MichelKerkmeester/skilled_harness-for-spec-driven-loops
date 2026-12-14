---
title: "CLI Executor Two-Axis Dispatch Routing"
description: "`mode-registry.json` and `hub-router.json` jointly resolve a request to a single executor, an ordered bundle, or a deferred disambiguation across the hub's five modes."
trigger_phrases:
  - "cli executor two-axis dispatch routing"
  - "system-cli-orchestration hub-router scoring"
  - "cli-opencode cli-claude-code cli-codex dispatch"
  - "system-cli-orchestration smart routing"
version: 1.7.5.0
---

# CLI Executor Two-Axis Dispatch Routing (system-cli-orchestration)

## 1. OVERVIEW

`system-cli-orchestration` is registry-driven: `mode-registry.json` lists all five modes in one `modes[]` array, and `hub-router.json` decides whether a request resolves to a single mode, an ordered bundle, or a deferred disambiguation.

The five executor packets, `cli-opencode`, `cli-claude-code`, `cli-codex`, `cli-pi` and `cli-mistral-vibe`, are `packetKind: "workflow"`. Each one classifies dispatch intent, chooses or confirms a provider and conducts the dispatched session.

---

## 2. HOW IT WORKS

### Two-Axis Model

Every workflow packet orchestrates a CLI binary whose dispatched writes land in this repository's own workspace (`mutatesWorkspace: true`). The five workflows are primary, independently-routable dispatch workflows rather than variants layered on a shared backend, and `tieBreak` lists all five, with no transport to order after them.

### Routing Rule

Resolution reads `hub-router.json`, scores `routerSignals` and `vocabularyClasses`, applies `routerPolicy.tieBreak`, then reads `mode-registry.json` for each candidate's `packetKind`, `backendKind`, `toolSurface`, and `advisorRouting` before loading the selected packet(s).

### DeepSeek Model Requests

A request that names a DeepSeek model with a runtime goes to that runtime, so "use cli-opencode with deepseek-v4.1-flash" resolves to `cli-opencode`.

### Outcomes

The router resolves to `single` (one dominant executor signal routes to one mode), an `orderedBundle` (multiple explicitly requested executors route in tie-break order), or a `defer` (unclear or contradictory dispatch intent asks for disambiguation — the router does not silently default to `cli-opencode` on genuine ambiguity).

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-cli-orchestration/ROUTER.md` | Shared | §5 states the two-axis model, routing rule, and outcome set. |
| `.skilled/skills/system-cli-orchestration/mode-registry.json` | Shared | Declarative registry for the five executor packets. It declares no extension, because every mode in this hub is a workflow that writes into this repository's workspace. |
| `.skilled/skills/system-cli-orchestration/hub-router.json` | Shared | Router signals, vocabulary classes, and tie-break policy. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/commands/doctor/scripts/parent-skill-check.cjs` | Automated test | Structural hub conformance, including the tool-surface-union invariant. |

---

## 4. SOURCE METADATA

- Group: CLI Executor Two-Axis Dispatch Routing
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `cli-executor-dispatch-routing/cli-executor-dispatch-routing.md`

Related references:
- [compiled-routing-and-legacy-fallback.md](../compiled-routing-and-legacy-fallback/compiled-routing-and-legacy-fallback.md) — the opt-in compiled-routing layer that resolves ahead of this registry-driven routing when enabled.
