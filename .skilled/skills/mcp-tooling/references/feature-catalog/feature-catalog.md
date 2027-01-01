---
title: "mcp-tooling: Feature Catalog"
description: "Current-state inventory for the mcp-tooling hub, covering five workflow-vs-transport modes, metadata routing, generated leaf resources, and the conditional compiled-routing front door."
last_updated: "2026-09-20"
version: 1.2.10.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "mcp-tooling feature catalog"
  - "mcp-tooling hub capabilities"
  - "workflow vs transport routing"
  - "mcp-tooling compiled routing"
  - "workflow vs transport two-axis routing"
  - "mcp-tooling hub-router scoring"
  - "mode-registry.json five modes"
  - "mcp-tooling smart routing"
  - "compiled routing and legacy fallback"
  - "SPECKIT_COMPILED_ROUTING"
  - "compiled route front door"
  - "mcp-tooling compiled routing"
---

# mcp-tooling: Feature Catalog

## Overview

The mcp-tooling hub picks the packet that fits a request and hands the request off to it instead of calling an external tool itself. Use the hub when a task touches ClickUp, Notion, Figma, Refero or Mobbin.

| Category | Features | Details |
|---|---|---|
| [Workflow-vs-transport routing](#workflow-vs-transport-routing) | 1 | [features.md](features.md) |
| [Compiled routing](#compiled-routing) | 1 | [features.md](features.md) |

---

## Workflow-vs-transport routing

| Feature | What it does |
|---|---|
| [Workflow-Vs-Transport Two-Axis Routing](features.md#workflow-vs-transport-two-axis-routing) | Resolves each request to a single mode, an ordered bundle or a defer across two workflow modes and three read-only transports. |

---

## Compiled routing

| Feature | What it does |
|---|---|
| [Conditional Compiled Front Door And Legacy Fallback](features.md#conditional-compiled-front-door-and-legacy-fallback) | Serves a compiled routing decision only when the runtime flag and a promoted, fresh activation manifest allow it, and falls back to registry routing otherwise. |

---

## Notes

Run the structural and generated-state checks from the repository root:

```bash
node .skilled/commands/doctor/scripts/parent-skill-check.cjs .skilled/skills/mcp-tooling
node .skilled/skills/sk-doc/sk-create-skill/scripts/ci-skill-root-metadata.cjs --skills-dir .skilled/skills
node .skilled/skills/sk-doc/sk-create-skill/scripts/ci-skill-derived-freshness.cjs --skills-dir .skilled/skills --format json
```

| File | Role |
|---|---|
| `mode-registry.json` | Canonical mode identity, packet kind, backend, tool surface, aliases and advisor routing class |
| `hub-router.json` | Stage-one policy, signal classes and tie-break order |
| [`ROUTER.md`](../../ROUTER.md) | Stage-two packet-qualified leaf routing for each selected mode |
| `graph-metadata.json` | Single advisor identity, graph context and the union of the hub's routing vocabulary |
| `leaf-manifest.json` | Generated mode-to-leaf inventory from the registry and packet files. Never hand-edit it. |
| `manual-testing-playbook/` | Hub routing scenarios and coverage claims |
| `manual-testing-playbook/z_benchmark/` | Historical Lane C archive plus dated current-run reports |
