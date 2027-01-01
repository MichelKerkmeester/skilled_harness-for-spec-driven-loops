---
title: "mcp-tooling: Feature Catalog"
description: "Current-state inventory for the mcp-tooling hub, covering five workflow-vs-transport modes, metadata routing, generated leaf resources, and the conditional compiled-routing front door."
last_updated: "2026-09-20"
version: 1.2.8.0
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

This catalog inventories the live `mcp-tooling` hub surface. The hub scores and dispatches five MCP-bridge packets across a workspace-mutating workflow axis and a read-only external-transport axis. A conditional compiled-routing front door may resolve the same decision ahead of registry-driven routing when its activation manifest is fresh; otherwise the legacy hub router remains authoritative.

## OVERVIEW

Use this catalog as the current-state inventory for the `mcp-tooling` hub. The hub does not call an external tool itself — it selects one of two workflow packets, one of three transports, an ordered bundle, or a deferred disambiguation, then hands off to the selected packet.

| Axis | Modes | Contract |
|---|---|---|
| Workflow | `mcp-click-up`, `mcp-notion` | May change local or external workflow state and must apply packet-specific authorization and verification gates |
| Transport | `mcp-figma`, `mcp-refero`, `mcp-mobbin` | External read or explicit-export surfaces; remain `mutatesWorkspace:false` in this workspace |

## WORKFLOW-VS-TRANSPORT ROUTING

### Workflow-Vs-Transport Two-Axis Routing

`mode-registry.json` and `hub-router.json` jointly resolve a request to a single mode, an ordered bundle, or a deferred disambiguation across the five packets. `routerPolicy.tieBreak` keeps workflow modes before transports when signals are near-tied.
Workflow packets own state-changing lifecycle boundaries. Transport packets bridge external design surfaces and do not decide design themselves: Figma, Refero, and Mobbin pair with `sk-design-md-generator` when measured reference extraction is needed.

**Workflow-Vs-Transport Two-Axis Routing (mcp-tooling)**

How the mcp-tooling hub scores and dispatches five MCP-bridge packets across two workflow modes and three read-only transports.

`mcp-tooling` is registry-driven: `mode-registry.json` lists five packets in one `modes[]` array, and `hub-router.json` decides whether a request resolves to a single mode, an ordered bundle, or deferred disambiguation.

The hub's discriminator is `packetKind`, which separates workflow packets that may change local or external workflow state from transports that only bridge an external design surface.

#### How It Works

##### Two-Axis Model

`packetKind: "workflow"` covers `mcp-click-up` and `mcp-notion`. `packetKind: "transport"` covers `mcp-figma`, `mcp-refero`, and `mcp-mobbin`; all remain `mutatesWorkspace: false` in this workspace.

Figma, Refero, and Mobbin use `sk-design-md-generator` when measured reference extraction is required. A transport never supplies the design verdict itself.

##### Routing Rule

Resolution reads `hub-router.json`, scores `routerSignals` and `vocabularyClasses`, applies `routerPolicy.tieBreak`, then reads `mode-registry.json` for each candidate's packet and safety metadata before loading the selected packet(s). A scored route loads exactly the selected mode's declared resources; `routerPolicy.defaultResource` is fallback-only and is not unioned into a scored route.

##### Outcomes

The router resolves to `single` for one dominant signal, `orderedBundle` for multiple explicit near-tied signals, or `defer` when no signal identifies a mode.

#### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/mcp-tooling/SKILL.md` | Shared | States the packet boundaries and the short routing summary that points at the machine router. |
| `.skilled/skills/mcp-tooling/mode-registry.json` | Shared | Declarative registry for all five packets. |
| `.skilled/skills/mcp-tooling/hub-router.json` | Shared | Router signals, vocabulary classes, and tie-break policy. |
| `.skilled/skills/mcp-tooling/ROUTER.md` | Shared | Machine router: intent map, resource map and loading levels, plus the two-axis model, routing rule and outcomes in section 5. |

#### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/commands/doctor/scripts/parent-skill-check.cjs` | Automated test | Structural hub conformance and registry/router consistency. |
| `.skilled/skills/mcp-tooling/manual-testing-playbook/` | Manual playbook | Positive, negative, ambiguous, and holdout routing scenarios. |

## COMPILED ROUTING

### Conditional Compiled Front Door And Legacy Fallback

`node .skilled/bin/compiled-route.cjs --hub mcp-tooling --prompt-file <task-file>` (write the task there with your file tool, never a heredoc) is the conditional front door. It may serve a compiled decision only when the runtime flag and the promoted activation manifest both authorize it. A legacy sentinel, stale-manifest status, or resolver error leaves registry-driven routing authoritative.
The activation manifest is not promoted by adding an ordinary packet. After a hub registry or router change, run the status command and record its `causeCode`; do not call a legacy result compiled-serving evidence.
```bash
node .skilled/bin/compiled-route-status.cjs --hub mcp-tooling
node .skilled/bin/compiled-route.cjs --hub mcp-tooling --prompt "Use ClickUp to mark the onboarding task done"
```

**Compiled Routing And Legacy Fallback (compiled-route.cjs)**

How mcp-tooling conditionally resolves the compiled per-hub router contract and falls back to registry-driven routing when serving is withheld or stale.

`mcp-tooling` exposes a compiled-route front door, but compiled serving is conditional. The resolver may serve only when the tri-state runtime flag permits it and the promoted activation manifest is fresh and authorizes compiled serving. Otherwise the legacy registry-driven `hub-router.json` and `mode-registry.json` contract remains authoritative.

Adding a packet or changing hub routing does not promote a compiled shadow child automatically. A stale activation manifest is expected drift after source changes, not proof that the legacy router is broken.

#### How It Works

##### Resolution Order

Run the status probe before treating a compiled result as evidence:

```bash
node .skilled/bin/compiled-route-status.cjs --hub mcp-tooling
```

Then use the front door:

```bash
node .skilled/bin/compiled-route.cjs --hub mcp-tooling --prompt-file <task-file>
```

Write the task to `<task-file>` with your file-write tool first. Never pass it through a heredoc, because a task line that matches the delimiter ends it and runs the lines after it as shell.

A `route` result may be followed directly. A `route` decision may also carry `resources`, the files the `ROUTER.md` map picks for the prompt. Read those and skip `ROUTER.md`. Without the key, read `ROUTER.md`. A `clarify` or `defer` result requires disambiguation. A legacy sentinel, stale-manifest cause, or resolver error means that the caller must use the registry-driven route and record compiled serving as unavailable for that run.

##### Tri-State Flag

`SPECKIT_COMPILED_ROUTING=1` requests compiled resolution but cannot override an invalid or stale activation manifest. `SPECKIT_COMPILED_ROUTING=0`, `false`, or `off` forces legacy routing. Unset behavior is determined by the runtime's activation cohort and manifest; it is not a promise that this hub is currently compiled-serving.

#### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/mcp-tooling/SKILL.md` | Shared | Tells callers to use the compiled front door when it is serving. |
| `.skilled/bin/compiled-route.cjs` | Script | Conditional compiled-route CLI front door. |
| `.skilled/bin/compiled-route-status.cjs` | Script | Reports serving authority and cause code. |
| `.skilled/skills/mcp-tooling/mode-registry.json` | Source | Declares the six source modes. |
| `.skilled/skills/mcp-tooling/hub-router.json` | Source | Supplies the source routing policy and vocabulary. |

#### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-tooling/manual-testing-playbook/` | Manual playbook | Records source-router outcomes and compiled availability. |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/ci-skill-root-metadata.cjs` | Automated test | Checks the generated leaf manifest and root metadata class. |

## GENERATED RESOURCES AND VALIDATION

The root `ROUTER.md` maps each selected mode to packet-qualified leaf resources. `leaf-manifest.json` is generated from the registry and packet files; it must never be hand-edited. The single hub `graph-metadata.json` carries the advisor identity and the union of the hub's routing vocabulary.

Run the structural and generated-state checks from the repository root:

```bash
node .skilled/commands/doctor/scripts/parent-skill-check.cjs .skilled/skills/mcp-tooling
node .skilled/skills/sk-doc/sk-create-skill/scripts/ci-skill-root-metadata.cjs --skills-dir .skilled/skills
node .skilled/skills/sk-doc/sk-create-skill/scripts/ci-skill-derived-freshness.cjs --skills-dir .skilled/skills --format json
```

## SOURCE FILES

| File | Role |
|---|---|
| `mode-registry.json` | Canonical mode identity, packet kind, backend, tool surface, aliases, and advisor routing class |
| `hub-router.json` | Stage-one policy, signal classes, and tie-break order |
| [`ROUTER.md`](../../ROUTER.md) | Stage-two packet-qualified leaf routing |
| `graph-metadata.json` | Single advisor identity and graph/routing context |
| `leaf-manifest.json` | Generated mode-to-leaf inventory |
| `manual-testing-playbook/` | Hub routing scenarios and coverage claims |
| `manual-testing-playbook/z_benchmark/` | Historical Lane C archive plus dated current-run reports |
