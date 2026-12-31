---
title: "deep-loop: ROUTING"
description: "Feature catalog for the ROUTING category of the deep-loop skill."
version: 1.0.3.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "Advisor routing"
  - "loop advisor identity"
  - "metadata routing class"
  - "system-deep-loop advisor"
  - "Hub and mode routing"
  - "system-deep-loop hub"
  - "loop workflow mode"
  - "deep-loop packet"
---

# deep-loop: ROUTING

These entries describe how the loop mode is discovered and selected. The hub keeps one advisor identity and routes by `workflowMode` through the mode registry.

## Advisor routing

Publishes the loop mode under the single system-deep-loop advisor identity.

The deep-loop family exposes one advisor skill identity and three workflow modes. The loop mode does not add its own advisor entry. It is resolved by skill membership under `system-deep-loop`, and its vocabulary is published through the hub's single metadata file.

### How It Works

#### Registry Contract

The mode registry entry for `loop` sets `workflowMode` to `loop`, `runtimeLoopType` to `null` and `backendKind` to `custom`. Its `advisorRouting.routingClass` is `metadata`, which the registry defines as resolution by skill membership with no advisor map entry. The loop carries no legacy advisor id and no lexical alias set in the advisor projection maps.

The registry also lists the mode aliases `dynamic loop`, `loop mode`, `bounded loop` and `loop contract`. It names `deep-loop` as the packet, `/deep:loop` as the command and `null` as the agent.

#### Single Identity

The `system-deep-loop` hub carries the only `graph-metadata.json` for the family. Its skill id is `system-deep-loop`, its family is `deep-loop` and its intent signals include `/deep:loop`, `dynamic loop`, `loop mode`, `bounded loop`, `loop contract`, `loop.md`, `build a loop`, `rotation loop`, `graph loop` and `verified loop`. A mode packet carries no graph metadata, so the advisor discovers one identity rather than one per mode.

#### Projection Drift Guard

The advisor keeps hardcoded projection maps and does not read the registry at runtime. A CI drift guard asserts that each projection map equals the registry projection. Because the loop routing class is `metadata`, the guard requires no loop entry in the lexical maps, and the loop remains reachable through the shared identity.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/mode-registry.json` | Registry | Declares the loop mode, aliases and metadata routing class. |
| `.skilled/skills/system-deep-loop/graph-metadata.json` | Metadata | Publishes the single advisor identity and the loop intent signals. |
| `.skilled/skills/system-deep-loop/SKILL.md` | Skill contract | States that the advisor routes every deep-loop query to the single identity. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/routing-registry-drift-guard.vitest.ts` | Vitest | Asserts the advisor projection maps match the mode registry projection. |
| `.skilled/bin/tests/compiled-route-admission.test.cjs` | Automated test | Exercises the compiled route admission path for a hub. |

### Related

- [Hub and mode routing](#hub-and-mode-routing) - The hub route that selects the loop mode.

## Hub and mode routing

Routes a loop request through the system-deep-loop hub to the deep-loop packet and its contract.

The hub classifies a request, resolves one `workflowMode` and loads the matching packet. A loop request resolves to the `deep-loop` packet, and that packet's router loads the loop contract on every invocation. The hub stays free of per-mode logic.

### How It Works

#### Stage One Classification

The hub router scores the `loop` mode from its loop aliases, which include `deep loop mode`, `/deep:loop`, `dynamic loop`, `loop mode`, `bounded loop`, `loop contract`, `loop.md`, `build a loop`, `deep loop with a verification command`, `on the fly loop`, `rotation loop`, `graph loop`, `verified loop`, `verification command and a clear stop condition`, `verification command and clear stop condition` and `verification command and stop condition`. The tie-break order is research, review and loop. The router policy leaves `defaultMode` as `null` and treats the `defaultResource` list as a defer-time suggestion, so an unclear deep-loop intent asks for disambiguation instead of guessing.

The compiled route is resolved with `node .skilled/bin/compiled-route.cjs --hub system-deep-loop --prompt-file <task-file>`. A `route` outcome carries its targets, a `clarify` or `defer` outcome asks the operator and a `reject` outcome refuses.

#### Mode Registry

The mode registry names the loop entry with `workflowMode` set to `loop`, `runtimeLoopType` set to `null` and `backendKind` set to `custom`. The explicit null matters because the loop does not use the runtime convergence backend. The registry also names `deep-loop` as the packet, `deep-loop` as the packet skill name, `/deep:loop` as the command and `null` as the agent.

#### Stage Two Packet Routing

The packet `ROUTER.md` is the stage-two router. It has one leaf, `references/loop-contract.md`, and loads it on every loop invocation. Its `LOOP_MODE` intent has weight 4 and fires on `/deep:loop`, `bounded verified loop`, `dynamic loop mode` or `create a loop in a packet`. When none of those signals match, it returns `UNKNOWN_FALLBACK` with a checklist that asks for the owning goal and the result the loop should deliver. The contract still loads because it is the always-on leaf.

#### Boundary

The hub owns classification and packet selection only. The loop packet owns the goal row, work table, state log, runner commands and stop conditions. The command surface `/deep:loop` reaches the same packet, so the hub route and the command stay complementary rather than forking the contract.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/hub-router.json` | Registry | Declares the loop vocabulary class, mode resources and tie-break order. |
| `.skilled/skills/system-deep-loop/mode-registry.json` | Registry | Declares the loop workflow mode, packet, command and backend kind. |
| `.skilled/skills/system-deep-loop/SKILL.md` | Skill contract | Describes stage-one and stage-two routing and the compiled route command. |
| `.skilled/skills/system-deep-loop/deep-loop/ROUTER.md` | Router | Maps a loop intent to the loop contract leaf. |
| `.skilled/skills/system-deep-loop/deep-loop/SKILL.md` | Skill contract | Defines the loop mode and its required contract load. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/bin/tests/compiled-route-admission.test.cjs` | Automated test | Exercises compiled route admission for a hub. |
| `.skilled/skills/system-skilled-advisor/runtime/tests/routing-registry-drift-guard.vitest.ts` | Vitest | Keeps the registry projection and the advisor maps aligned. |

### Related

- [Advisor routing](#advisor-routing) - The advisor identity behind the hub route.
