---
title: "sk-doc: PACKET ROUTING"
description: "Each of the hub's twelve packets owns a single `Keyword triggers:` line as the source of truth for its routing vocabulary. Modes and packets are separately addressable: the `sk-create-skill` packet backs three modes (`sk-create-skill`, `sk-create-skill-parent` and `sk-create-skill-catalog`), so the fourteen workflow modes span twelve packets rather than mapping one-to-one. `mode-registry.json` and `hub-router.json` are synchronized runtime projections, not an independently-maintained second source."
version: 2.1.4.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "packet-authored registry-projected routing"
  - "sk-doc discriminator"
  - "sk-doc keyword triggers source of truth"
  - "sk-doc smart routing"
---

# sk-doc: PACKET ROUTING

## Packet-Authored, Registry-Projected Routing

**Packet-Authored, Registry-Projected Routing (sk-doc)**

Each of the hub's twelve packets owns a single `Keyword triggers:` line as the source of truth for its routing vocabulary. Modes and packets are separately addressable: the `sk-create-skill` packet backs three modes (`sk-create-skill`, `sk-create-skill-parent` and `sk-create-skill-catalog`), so the fourteen workflow modes span twelve packets rather than mapping one-to-one. `mode-registry.json` and `hub-router.json` are synchronized runtime projections, not an independently-maintained second source.

`sk-doc` routing is registry-driven at runtime and packet-authored at source. Each of its twelve nested packets owns a single `Keyword triggers:` line that is the source of truth for that packet's routing vocabulary; `mode-registry.json` and `hub-router.json` are synchronized projections the hub reads without re-deriving the mapping during a request.

The skill advisor routes any documentation- or component-authoring query to the single identity `sk-doc`; the hub then picks the packet.

### How It Works

#### The Discriminator

`workflowMode` is the public packet key — `sk-create-skill`, `sk-create-skill-parent`, `sk-create-readme`, `sk-create-agent`, `sk-create-command`, `sk-create-skill-catalog`, `sk-create-manual-testing-playbook`, `sk-create-benchmark`, `sk-create-changelog`, `sk-create-frontmatter`, `sk-create-repo-rule`, `sk-create-with-human-voice`, `sk-create-goal`, and `sk-create-quality-control`. `sk-create-skill-parent` and `sk-create-skill-catalog` are modes layered over the same `sk-create-skill` packet rather than distinct ones. `packetKind` is `workflow` for every packet — there is no surface axis at this hub; the `sk-create-quality-control` validate/score/optimize pipeline is universal doctrine shared from `shared/`, not orthogonal stack-evidence. `backendKind` is `template-scaffold` for every `create-*` generator and `create-quality-control` for the quality-control mode itself.

#### Packet-Authored Vocabulary

Because each packet's `Keyword triggers:` line is authored at the packet, adding or changing routing vocabulary is a packet-local edit; `mode-registry.json` and `hub-router.json` are then kept synchronized as read-only runtime projections rather than a second, independently-maintained source of routing truth.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-doc/SKILL.md` | Shared | States the packet-authored/registry-projected contract and the discriminator. |
| `.skilled/skills/sk-doc/mode-registry.json` | Shared | Synchronized runtime projection of all twelve packets. |
| `.skilled/skills/sk-doc/hub-router.json` | Shared | Router signal data consumed alongside the registry. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/commands/doctor/scripts/parent-skill-check.cjs` | Automated test | Structural hub conformance, including the tool-surface-union invariant and registry/packet-vocabulary synchronization checks. |

### Related

- [Compiled Routing And Legacy Fallback](feature-catalog.md#compiled-routing-and-legacy-fallback) — the opt-in compiled-routing layer that resolves ahead of this registry-driven routing when enabled.
