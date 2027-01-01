---
title: "sk-design-diagram: Feature Catalog"
description: "Unified reference combining the complete feature inventory and current-reality reference for the sk-design-diagram workflow packet in the sk-design hub."
last_updated: "2026-08-12"
version: 1.2.6.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "sk-design-diagram"
  - "create diagram skill"
  - "diagram feature catalog"
  - "diagram generation import export"
  - "feature catalog"
---

# sk-design-diagram: Feature Catalog

## Overview

sk-design-diagram produces editorial diagrams as single self-contained `.html` files with inline SVG and redraws draw.io and Mermaid sources into the same design system. An agent runs it through the `/design:diagram` command or natural-language routing, from the first diagram in a project to a manual PNG or SVG export.

| Category | Features | Details |
|---|---|---|
| [Diagram generation](#diagram-generation) | 4 | [features--generation-and-commands.md](features--generation-and-commands.md) |
| [Import and export](#import-and-export) | 3 | [features--import-export.md](features--import-export.md) |
| [Command and hub integration](#command-and-hub-integration) | 2 | [features--generation-and-commands.md](features--generation-and-commands.md) |

---

## Diagram generation

| Feature | What it does |
|---|---|
| [Type selection and routing](features--generation-and-commands.md#type-selection-and-routing) | Routes each diagram request to one of five intents and picks one of the 27 diagram types before drawing. |
| [Editorial style and connectors](features--generation-and-commands.md#editorial-style-and-connectors) | Defines the visual contract for every diagram: semantic color and typography tokens, the 4px grid, the complexity budget and five connector rules. |
| [Onboarding flow](features--generation-and-commands.md#onboarding-flow) | Gates the first diagram in a project on a customized style guide and extracts a skin from a URL, an installed skill or a local folder. |
| [Primitive variants](features--generation-and-commands.md#primitive-variants) | Loads four optional primitives on explicit request: annotation callouts, the sketchy filter, the terminal skin and the monochrome icon library. |

---

## Import and export

| Feature | What it does |
|---|---|
| [draw.io import](features--import-export.md#drawio-import) | Redraws a draw.io source file into a new editorial diagram via the drawio_extract.py digest, at a chosen format, size, detail level and audience. |
| [Mermaid import](features--import-export.md#mermaid-import) | Redraws a Mermaid file or fenced block into a fresh editorial diagram via the mermaid_extract.py digest, without the renderer layout or theme. |
| [Export guidance](features--import-export.md#export-guidance) | Produces a portable SVG or PNG of a generated diagram next to its HTML file, by a manual procedure that never modifies the source. |

---

## Command and hub integration

| Feature | What it does |
|---|---|
| [create-diagram command](features--generation-and-commands.md#create-diagram-command) | Runs /design:diagram as a thin router that loads a presentation contract, resolves :auto or :confirm mode and executes the bound workflow YAML. |
| [Hub registration](features--generation-and-commands.md#hub-registration) | Registers the packet in the sk-design hub with its command, aliases, router signals and command metadata, and no packet-local advisor identity. |

---

## Notes

- Everything runs locally.
