---
title: "sk-doc: Feature Catalog"
description: "Current-state inventory for the sk-doc hub, covering its packet-authored, registry-projected routing across eleven documentation-authoring packets, the default-on compiled-routing fast path that resolves ahead of it, the stage-two leaf route replay with its keep rule, the shared validator's changelog entry check and render checks, the render ledger and rewrite guard, the advisory goal-criteria lint and the skill format check that converts a skill in place."
last_updated: "2026-11-05"
version: 2.3.19.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "sk-doc feature catalog"
  - "sk-doc hub capabilities"
  - "packet-authored registry routing"
  - "sk-doc compiled routing"
  - "changelog entry frontmatter check"
  - "goal criteria lint"
  - "citation drift census across doc families"
  - "shared frontmatter value warning"
  - "skill format check and convert"
  - "convert a skill in place"
  - "render checks"
  - "render ledger and rewrite guard"
  - "compiled routing and legacy fallback"
  - "SPECKIT_COMPILED_ROUTING"
  - "compiled route front door"
  - "sk-doc compiled routing"
  - "skill format check and convert"
  - "how far is a skill from the skilled format"
  - "convert a skill in place"
  - "/doctor:sk-skill"
---

# sk-doc: Feature Catalog

## Overview

The `sk-doc` hub resolves which of its workflow modes a request belongs to and hands off to the packet that owns it instead of authoring documentation itself. The skill advisor routes documentation and component authoring queries to the hub.

| Category | Features | Details |
|---|---|---|
| [Packet routing](#packet-routing) | 2 | [features--modes-and-routing.md](features--modes-and-routing.md) |
| [Compiled routing](#compiled-routing) | 1 | [features--modes-and-routing.md](features--modes-and-routing.md) |
| [Document validation](#document-validation) | 8 | [features--modes-and-routing.md](features--modes-and-routing.md) |
| [Skill format conversion](#skill-format-conversion) | 1 | [features--skill-format.md](features--skill-format.md) |

---

## Packet routing

| Feature | What it does |
|---|---|
| [Packet-Authored, Registry-Projected Routing](features--modes-and-routing.md#packet-authored-registry-projected-routing) | Routes a request to one of fourteen workflow modes across eleven packets, each packet owning its own keyword triggers. |
| [Leaf Route Replay](features--modes-and-routing.md#leaf-route-replay) | Replays a parent hub's stage-two keyword block against the committed gold with zero model calls and judges keep, drop or stop, except sk-code's surface slice. |

---

## Compiled routing

| Feature | What it does |
|---|---|
| [Compiled Routing And Legacy Fallback](features--modes-and-routing.md#compiled-routing-and-legacy-fallback) | Resolves the mode through the compiled router before the registry-driven packet routing, with `SPECKIT_COMPILED_ROUTING=0` as the kill-switch. |

---

## Document validation

| Feature | What it does |
|---|---|
| [Changelog Entry Frontmatter Check](features--modes-and-routing.md#changelog-entry-frontmatter-check) | Blocks a changelog entry that lacks the required search metadata, so every entry stays findable by component and version. |
| [Citation Drift Scan](features--modes-and-routing.md#citation-drift-scan) | Reports dead file-and-line citations in the tracked skill docs so an author can repair them before a reader follows one. |
| [Citation Drift Census Across Doc Families](features--modes-and-routing.md#citation-drift-census-across-doc-families) | Extends the citation drift scan to the spec docs with per-family counts and a git-derived redirect table for moved citations. |
| [Shared Frontmatter Value Warning](features--modes-and-routing.md#shared-frontmatter-value-warning) | Warns, never blocks, when contextType or importance_tier is outside the shared value list that system-spec-kit owns. |
| [Render Checks](features--modes-and-routing.md#render-checks) | Flags a document that validates but reads wrong once rendered, and fails strict packaging on any finding. |
| [Render Ledger And Rewrite Guard](features--modes-and-routing.md#render-ledger-and-rewrite-guard) | Records the render findings a doc may keep and the docs code depends on, and guards rewrites before commit. |
| [Catalog tool entry point](features--modes-and-routing.md#catalog-tool-entry-point) | One entry point `catalog.py` owns the computed parts of a catalog. |
| [Playbook tool entry point](features--modes-and-routing.md#playbook-tool-entry-point) | One entry point `playbook.cjs` owns the computed parts of a playbook. |

---

## Skill format conversion

| Feature | What it does |
|---|---|
| [Skill Format Check And Convert](features--skill-format.md#skill-format-check-and-convert) | Checks one skill or the whole fleet against the Skilled format row by row, then converts one skill after a plan and your yes. |

---

## Notes

- An advisory lint in `sk-create-goal` flags goal criteria a reader cannot check from the line alone.
