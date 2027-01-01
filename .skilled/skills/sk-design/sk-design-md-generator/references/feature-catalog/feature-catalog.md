---
title: "md-generator: Feature Catalog"
description: "Unified capability inventory for the md-generator skill, covering extraction, clustering, v3 Style Reference DESIGN.md writing, validation, reporting, and per-feature detection across a three-phase pipeline."
last_updated: "2026-06-26"
version: 1.0.5.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "design system extraction"
  - "DESIGN.md generation"
  - "tokens.json output"
  - "extract design tokens from url"
  - "anti-hallucination design reference"
  - "design md feature catalog"
  - "extract design tokens"
  - "crawl website for css"
  - "npx ts-node scripts/extract.ts"
  - "run extraction phase"
  - "tokens.json from url"
  - "OKLCH color clustering"
  - "token stability classification"
  - "L1 L2 L3 L4 tokens"
  - "color role naming"
  - "cluster tokens by stability"
  - "generate visual report"
  - "design md html preview"
  - "report-gen.ts tokens.json"
  - "visual design preview"
  - "fidelity proof artifact"
  - "md-generator procedure card inventory"
  - "design system extraction card"
  - "design-md-generator private card"
  - "measured extraction card"
---

# md-generator: Feature Catalog

## Overview

md-generator captures a live website's real, measured CSS and turns it into a v3 Style Reference DESIGN.md that AI agents build against without hallucinating values. Design agents use it to ground design work in a live site, source design system, screenshot or brand reference.

| Category | Features | Details |
|---|---|---|
| [Extract](#extract) | 1 | [features--extraction.md](features--extraction.md) |
| [Cluster and classify](#cluster-and-classify) | 1 | [features--extraction.md](features--extraction.md) |
| [Write DESIGN.md](#write-designmd) | 1 | [features--write-and-validate.md](features--write-and-validate.md) |
| [Validate](#validate) | 1 | [features--write-and-validate.md](features--write-and-validate.md) |
| [Report and preview](#report-and-preview) | 1 | [features--write-and-validate.md](features--write-and-validate.md) |
| [Feature extractors](#feature-extractors) | 1 | [features--extraction.md](features--extraction.md) |
| [Interaction capture](#interaction-capture) | 1 | [features--extraction.md](features--extraction.md) |
| [Procedure cards](#procedure-cards) | 1 | [features--write-and-validate.md](features--write-and-validate.md) |

---

## Extract

| Feature | What it does |
|---|---|
| [Extract](features--extraction.md#extract) | Crawls a live URL at five viewport widths with Playwright and writes the computed CSS values to tokens.json. |

---

## Cluster and classify

| Feature | What it does |
|---|---|
| [Cluster and classify](features--extraction.md#cluster-and-classify) | Groups extracted colors into named roles in OKLCH space and gives each token an L1 to L4 stability class that gates what enters DESIGN.md. |

---

## Write DESIGN.md

| Feature | What it does |
|---|---|
| [Write DESIGN.md](features--write-and-validate.md#write-designmd) | Writes the v3 Style Reference DESIGN.md from tokens.json under the cardinal fidelity rule, pasting deterministic value sections and composing prose only. |

---

## Validate

| Feature | What it does |
|---|---|
| [Validate](features--write-and-validate.md#validate) | Checks every hex in DESIGN.md against tokens.json, confirms required v3 sections and Quick Start fidelity and flags format violations and phantom colors. |

---

## Report and preview

| Feature | What it does |
|---|---|
| [Report and preview](features--write-and-validate.md#report-and-preview) | Renders an HTML report, a visual preview and a fidelity proof from tokens.json for human review and team handoff. |

---

## Feature extractors

| Feature | What it does |
|---|---|
| [Feature extractors](features--extraction.md#feature-extractors) | Six detectors run inline during extraction and record accessibility, dark mode, framework, icon, motion and design boundary data. |

---

## Interaction capture

| Feature | What it does |
|---|---|
| [Interaction Capture](features--extraction.md#interaction-capture) | Captures hover, focus, active and disabled states of page elements and records style diffs that the cluster phase folds into component variants in tokens.json. |

---

## Procedure cards

| Feature | What it does |
|---|---|
| [Md-Generator Procedure Card Inventory](features--write-and-validate.md#md-generator-procedure-card-inventory) | Lists the one private design-md-generator procedure card and its mutating-mode tool boundary. |

---

## Notes

- Prerequisite: `cd backend && npm install && npx playwright install chromium` installs the tool chain before any phase runs.
- The skill is the extraction and format-fidelity engine of the `sk-design-*` family. It captures what already exists. The sibling `interface` skill invents new direction instead.
