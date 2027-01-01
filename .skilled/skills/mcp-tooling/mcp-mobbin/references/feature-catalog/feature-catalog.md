---
title: "mcp-mobbin: Feature Catalog"
description: "Unified capability inventory for the mcp-mobbin transport: the single documented read tool search_screens and the four query-intent research domains (apps, screens, flows, elements) it serves, each with the confirmed Code Mode callable, documented inputs, and read-only classification."
last_updated: "2026-07-16"
version: 1.0.5.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "mobbin"
  - "mobbin feature catalog"
  - "mobbin capabilities"
  - "mobbin apps"
  - "mobbin app research"
  - "mobbin app comparison"
  - "mobbin category research"
  - "mobbin screens"
  - "mobbin screen examples"
  - "mobbin search screens"
  - "mobbin ui patterns"
  - "mobbin flows"
  - "mobbin ux flow"
  - "mobbin user journey"
  - "mobbin flow references"
  - "mobbin elements"
  - "mobbin component examples"
  - "mobbin element research"
  - "mobbin ui elements"
---

# mcp-mobbin: Feature Catalog

## Overview

mcp-mobbin searches Mobbin's library of real app UI screenshots through the registered `mobbin` Code Mode manual. Use it when design research needs real shipped screens, flows or elements as read-only evidence.

| Category | Features | Details |
|---|---|---|
| [Apps](#apps) | 1 | [features.md](features.md) |
| [Screens](#screens) | 1 | [features.md](features.md) |
| [Flows](#flows) | 1 | [features.md](features.md) |
| [Elements](#elements) | 1 | [features.md](features.md) |

---

## Apps

| Feature | What it does |
|---|---|
| [Apps](features.md#apps) | Compare how a named app, company or category handles a design problem across real shipped screens. |

---

## Screens

| Feature | What it does |
|---|---|
| [Screens](features.md#screens) | Find real shipped app screens by type, state or job and cite every reference used. |

---

## Flows

| Feature | What it does |
|---|---|
| [Flows](features.md#flows) | Research multi-step journeys in real apps and label anything beyond the returned ordering as inference. |

---

## Elements

| Feature | What it does |
|---|---|
| [Elements](features.md#elements) | Study how real apps handle one UI element in a specific context or state within returned screens. |

---

## Notes

### Access and wiring

- A call without browser OAuth returns HTTP 401.
- The registered `mobbin` manual bridges the hosted endpoint with `npx -y mcp-remote` and an empty env. An authenticated call passed on 2026-12-16 ([run report](../../../../mcp-code-mode/manual-testing-playbook/z_benchmark/reports/2026-12-16--manual-testing-playbook--manual-inventory-final/README.md)).

### Tool surface

- Live discovery on 2026-07-16 ([discovery fixture](../discovery-fixture-2026-07-16.json)) lists three read-only tools: `search_screens`, `search_flows` and `search_sections`. This supersedes the one-tool contract of the official `mobbin/skills` repository.
- `search_sections` does website-section research, one section per query. Results carry `site_name`.
- The declared `search_screens` output omits the research-documented `index` and `failed[]` fields. Verify on the first authenticated call.

### Naming

- Discovery uses dotted names `mobbin.mobbin.{search_screens,search_flows,search_sections}`. TS callables use underscores, for example `mobbin.mobbin_search_screens(...)`. Confirm each session with `tool_info` before first use.

### Read-only boundary

- The transport never mutates this workspace (`mutatesWorkspace: false`, Write/Edit/Task forbidden). It never edits or re-adds the operator-owned `mobbin` manual, never touches auth state and never invents tools.
- The only writes are provider-side rate-limit consumption and the operator-owned auth state that `mcp-remote` maintains outside this repo. The official skill's optional evidence-board writer is excluded from this transport.
- A mutation-capable tool from live discovery is refused. The read-only guarantee is an authorization boundary. Live drift from the fixture three-tool baseline fails closed.

### Measured extraction

- `sk-design-md-generator` is the companion for measured extraction: a live site's real CSS becomes a Style Reference of extracted design tokens.
