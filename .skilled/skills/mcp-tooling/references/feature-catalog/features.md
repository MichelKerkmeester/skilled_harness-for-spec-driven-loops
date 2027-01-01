---
title: "mcp-tooling: Features"
description: "What each feature of mcp-tooling does and which files hold it."
trigger_phrases:
  - "workflow-vs-transport two-axis routing"
  - "conditional compiled front door and legacy fallback"
importance_tier: "normal"
contextType: "general"
version: 1.2.8.0
---

# mcp-tooling: Features

[All features](feature-catalog.md) · [Workflow-Vs-Transport Two-Axis Routing](#workflow-vs-transport-two-axis-routing) · [Conditional Compiled Front Door And Legacy Fallback](#conditional-compiled-front-door-and-legacy-fallback)

---

## Workflow-Vs-Transport Two-Axis Routing

Use this to see how the mcp-tooling hub picks a packet for a request. The hub is registry-driven and dispatches five MCP-bridge packets across two workflow modes and three read-only transports.

### How it works

#### Two-axis model

- `mode-registry.json` lists the five packets in one `modes[]` array.
- The discriminator is `packetKind`. It separates workflow packets that may change local or external workflow state from transports that only bridge an external design surface.
- `packetKind: "workflow"` covers `mcp-click-up` and `mcp-notion`. Workflow packets own state-changing lifecycle boundaries.
- `packetKind: "transport"` covers `mcp-figma`, `mcp-refero` and `mcp-mobbin`.
- Figma, Refero and Mobbin use `sk-design-md-generator` when measured reference extraction is required.
- Workflow packets must apply packet-specific authorization and verification gates.
- Transports bridge external read or explicit-export surfaces.

#### Routing rule

- `hub-router.json` decides whether a request resolves to a single mode, an ordered bundle or deferred disambiguation.
- Resolution reads `hub-router.json`, scores `routerSignals` and `vocabularyClasses`, applies `routerPolicy.tieBreak`, then reads `mode-registry.json` for each candidate's packet and safety metadata before loading the selected packet(s).
- `routerPolicy.tieBreak` keeps workflow modes before transports when signals are near-tied.
- A scored route loads exactly the selected mode's declared resources. `routerPolicy.defaultResource` is fallback-only and is not unioned into a scored route.

#### Outcomes

- The router resolves to `single` for one dominant signal.
- It resolves to `orderedBundle` for multiple explicit near-tied signals.
- It resolves to `defer` when no signal identifies a mode.

### Limits

- A transport never supplies the design verdict itself.
- The three transports remain `mutatesWorkspace: false` in this workspace.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-tooling/SKILL.md` | Document | States the packet boundaries and the short routing summary that points at the machine router. |
| `.skilled/skills/mcp-tooling/mode-registry.json` | Config | Declarative registry for all five packets. |
| `.skilled/skills/mcp-tooling/hub-router.json` | Config | Router signals, vocabulary classes and tie-break policy. |
| `.skilled/skills/mcp-tooling/ROUTER.md` | Document | Machine router: intent map, resource map and loading levels, plus the two-axis model, routing rule and outcomes in section 5. |
| `.skilled/commands/doctor/scripts/parent-skill-check.cjs` | Test | Structural hub conformance and registry/router consistency. |
| `.skilled/skills/mcp-tooling/manual-testing-playbook/hub-routing/clickup-task-management.md` | Playbook | Routes a ClickUp task prompt to the `mcp-click-up` workflow mode on one dominant signal. |
| `.skilled/skills/mcp-tooling/manual-testing-playbook/hub-routing/figma-transport.md` | Playbook | Routes a Figma prompt to the `mcp-figma` transport and checks the transport pairing rule. |
| `.skilled/skills/mcp-tooling/manual-testing-playbook/hub-routing/ambiguous-defer.md` | Playbook | Checks that an ambiguous prompt defers and assembles no packet resources. |

### Related

- [Conditional compiled front door and legacy fallback](#conditional-compiled-front-door-and-legacy-fallback)

---

## Conditional Compiled Front Door And Legacy Fallback

Use this to route a request through the compiled front door when it is serving. The resolver serves only when the tri-state runtime flag permits it and the promoted activation manifest is fresh and authorizes compiled serving. Otherwise the legacy registry-driven `hub-router.json` and `mode-registry.json` contract remains authoritative.

### How it works

#### Resolution order

Run the status probe before treating a compiled result as evidence:

```bash
node .skilled/bin/compiled-route-status.cjs --hub mcp-tooling
```

Write the task to `<task-file>` with your file-write tool first, then use the front door:

```bash
node .skilled/bin/compiled-route.cjs --hub mcp-tooling --prompt-file <task-file>
```

Never pass the task through a heredoc. A task line that matches the delimiter ends it and runs the lines after it as shell. The front door also takes the task inline:

```bash
node .skilled/bin/compiled-route.cjs --hub mcp-tooling --prompt "Use ClickUp to mark the onboarding task done"
```

Then read the result:

- A `route` result may be followed directly.
- A `route` decision may also carry `resources`, the files the `ROUTER.md` map picks for the prompt. Read those and skip `ROUTER.md`. Without the key, read `ROUTER.md`.
- A `clarify` or `defer` result requires disambiguation.
- A legacy sentinel, stale-manifest cause or resolver error means the caller must use the registry-driven route and record compiled serving as unavailable for that run.

#### Tri-state flag

- `SPECKIT_COMPILED_ROUTING=1` requests compiled resolution but cannot override an invalid or stale activation manifest.
- `SPECKIT_COMPILED_ROUTING=0`, `false` or `off` forces legacy routing.
- Unset behavior is determined by the runtime's activation cohort and manifest. It is not a promise that this hub is currently compiled-serving.

### Limits

- Adding a packet or changing hub routing does not promote a compiled shadow child automatically.
- A stale activation manifest is expected drift after source changes, not proof that the legacy router is broken.
- After a hub registry or router change, run the status command and record its `causeCode`. Do not call a legacy result compiled-serving evidence.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-tooling/SKILL.md` | Document | Tells callers to use the compiled front door when it is serving. |
| `.skilled/bin/compiled-route.cjs` | Code | Conditional compiled-route CLI front door. |
| `.skilled/bin/compiled-route-status.cjs` | Code | Reports serving authority and cause code. |
| `.skilled/skills/mcp-tooling/mode-registry.json` | Config | Declares the six source modes. |
| `.skilled/skills/mcp-tooling/hub-router.json` | Config | Supplies the source routing policy and vocabulary. |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/ci-skill-root-metadata.cjs` | Test | Checks the generated leaf manifest and root metadata class. |
| `.skilled/skills/mcp-tooling/manual-testing-playbook/hub-routing/refero-design-reference.md` | Playbook | Routes a design-reference prompt through the compiled front door and names the blocker when it cannot start. |
| `.skilled/skills/mcp-tooling/manual-testing-playbook/hub-routing/notion-workspace-data.md` | Playbook | Routes a Notion prompt through the compiled front door and records its full JSON as evidence. |

### Related

- [Workflow-vs-transport two-axis routing](#workflow-vs-transport-two-axis-routing)
