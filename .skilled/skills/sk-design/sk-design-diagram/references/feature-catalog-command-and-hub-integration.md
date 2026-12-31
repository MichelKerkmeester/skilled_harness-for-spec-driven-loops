---
title: "sk-design-diagram: COMMAND AND HUB INTEGRATION"
description: "Feature catalog for the COMMAND AND HUB INTEGRATION category of the sk-design-diagram skill."
version: 1.2.1.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "create-diagram command"
  - "/design:diagram"
  - "diagram command router"
  - "create diagram auto confirm mode"
  - "presentation contract"
  - "hub registration"
  - "mode-registry.json entry"
  - "hub-router.json signals"
  - "sk-design advisor identity"
  - "packet registration"
---

# sk-design-diagram: COMMAND AND HUB INTEGRATION

## create-diagram command

**create-diagram command (/design:diagram)**

The /design:diagram router - a thin router that loads a presentation contract, resolves :auto or :confirm mode, and executes the bound workflow YAML.

The `/design:diagram` router — a thin router that loads a presentation contract, resolves `:auto` or `:confirm` mode, and executes the bound workflow YAML.

The command is a thin router, not the workflow itself. It separates execution routing from user-facing presentation: the router loads the presentation contract, resolves the execution mode, and binds a workflow YAML, while every prompt, setup/status dashboard, and result display comes from the presentation contract. The caller is a user invoking `/design:diagram <target>.html [description] [--import source] [--type type] [:auto|:confirm]`, and the main failure mode is a missing owned asset, which stops the router with the missing path reported.

### How It Works

#### Router contract

The router owns three assets: the presentation contract (`diagram-presentation.txt`), the auto workflow (`diagram-auto.yaml`), and the confirm workflow (`diagram-confirm.yaml`). If any referenced asset is missing, the router stops and reports the missing path. It reads the presentation contract, runs its Phase 0 verification and setup resolution, resolves the execution mode from `$ARGUMENTS` or the setup answer (`:auto` or `:confirm`), loads the workflow YAML bound to that mode, and executes it step by step.

#### Modes and workflow

`:auto` executes autonomously with pre-bound setup answers for non-interactive setup; `:confirm` (or an omitted mode) runs the same steps as an interactive, checkpointed workflow, so it is the default. The bound workflow runs the diagram pipeline: detect the generate/import/export request shape, load the style guide plus the matching `references/types/type-*.md` or import/export reference, draw or redraw against the shared design system and complexity budget, and validate the accessible-SVG contract before delivery. The `--import` and `--type` arguments route directly into shape detection and type selection.

#### Presentation boundary

User-facing wording — startup questions, Phase 0 verification, the setup dashboard, confirmation prompts, status display, completion display, and next-step text — lives only in `diagram-presentation.txt`. The router never invents visible wording for those surfaces; it only selects the workflow YAML and execution mode. The command's metadata registers the same choreography in `command-metadata.json`: load the `sk-design` hub routing table, load the `sk-design-diagram` mode contract, then load the presentation contract before resolving setup and execution mode.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/commands/design/diagram.md` | Handler | The `/design:diagram` router contract: owned assets, mode routing, execution targets, and the presentation boundary |
| `.skilled/commands/design/assets/diagram-auto.yaml` | Shared | The bound workflow executed in `:auto` mode |
| `.skilled/commands/design/assets/diagram-confirm.yaml` | Shared | The bound workflow executed in `:confirm` mode (also the default when mode is omitted) |
| `.skilled/commands/design/assets/diagram-presentation.txt` | Shared | The presentation contract that owns all user-facing wording |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/command-and-hub-integration/design-diagram-command.md` | Manual playbook | Scenario CMD-001 verifies the router loads the presentation contract, binds the correct workflow YAML, and produces the diagram without inventing prompts |
| `.skilled/skills/sk-design/command-metadata.json` | Reference | Anchor for the `/design:diagram` command metadata and choreography |

### Related

- [Hub registration](#hub-registration) — the hub registration that binds the `/design:diagram` command to this packet

## Hub registration

The packet's registration in the sk-design hub: workflowMode, command, and aliases in mode-registry.json, router signals in hub-router.json, leaves in leaf-manifest.json, command metadata, and the no-packet-local-graph-metadata.json invariant.

The packet's registration in the `sk-design` hub: `workflowMode`, command, and aliases in `mode-registry.json`, router signals in `hub-router.json`, and command choreography in `command-metadata.json`, with no packet-local advisor metadata.

`sk-design-diagram` is a nested workflow packet under the `sk-design` parent hub. It carries no independent advisor identity: discovery, routing, and command dispatch all resolve through the three hub-owned registry files, keeping `sk-design` as the single advisor root for its modes, matching the pattern the hub's other modes use.

### How It Works

#### mode-registry.json entry

The packet registers as `workflowMode: "sk-design-diagram"`, `packetKind: "workflow"`, `backendKind: "template-scaffold"`, bound to `packet`/`packetSkillName: "sk-design-diagram"` and `command: "/design:diagram"`. Its tool surface allows `Read`/`Write`/`Edit`/`Bash`/`Grep`/`Glob`, forbids `Task`, and declares `mutatesWorkspace: true`. The entry carries 27 aliases spanning generation (`create diagram`, `diagram`, `architecture diagram`, `sequence diagram`, `ER diagram`, `state machine diagram`, `data model diagram`, `swimlane`, `venn diagram`, `org chart`, `quadrant diagram`, `gantt chart`), import/export (`draw.io`, `drawio`, `mermaid diagram`, `redraw diagram`, `export diagram`), and the merged `sk-create-flowchart` ASCII/markdown vocabulary (`create flowchart`, `flowchart`, `ASCII flowchart`, `workflow diagram`, `text diagram`, `text characters`, `decision tree`, `decision branch`, `parallel execution diagram`, `approval loop diagram`).

#### hub-router.json signals

The router's `tieBreak` list includes `sk-design-diagram` alongside the hub's other modes. Its own entry under `routerSignals` (`"sk-design-diagram": { "weight": 3, "classes": ["create-diagram-aliases"], "resources": ["sk-design-diagram/SKILL.md"] }`) binds the packet to a dedicated `create-diagram-aliases` keyword class carrying the full alias set plus additional signal phrases (`entity relationship diagram`, `radar chart`, `high-level diagram`, `medallion diagram`, `data flow diagram`, `self-contained HTML diagram`, `editorial diagram`) beyond the mode-registry alias list, so natural-language requests route correctly even when they don't match an alias verbatim.

#### No packet-local advisor identity

The packet root carries no `graph-metadata.json`, `description.json`, `mode-registry.json`, or `hub-router.json` of its own — advisor identity and cross-packet routing live exclusively at the `sk-design` hub root, per the standard/nested-workflow-packet contract. `validate_skill_package.py` is the packaging gate that enforces this shape at intake, and `ci-skill-root-metadata.cjs` is the fleet-wide audit that confirms the hub itself stays class H clean after the registration.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-design/mode-registry.json` | Registry | The `sk-design-diagram` `workflowMode` entry: command, aliases, tool surface |
| `.skilled/skills/sk-design/hub-router.json` | Registry | The `create-diagram-aliases` weighted keyword class and `tieBreak` membership |
| `.skilled/skills/sk-design/command-metadata.json` | Registry | The `/design:diagram` command choreography entry |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/command-and-hub-integration/hub-registration.md` | Manual playbook | Scenario CMD-002 verifies the packet resolves through hub routing without a packet-local advisor identity |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/validate_skill_package.py` | Test harness | Packaging gate that enforces the no-packet-local-metadata invariant |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/ci-skill-root-metadata.cjs` | Test harness | Fleet-wide audit confirming the `sk-design` hub stays class H clean |

### Related

- [create-diagram command](#create-diagram-command) — the `/design:diagram` router this registration binds to
