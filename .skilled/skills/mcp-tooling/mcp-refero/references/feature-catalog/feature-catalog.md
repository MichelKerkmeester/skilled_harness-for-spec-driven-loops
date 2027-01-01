---
title: "mcp-refero: Feature Catalog"
description: "Unified capability inventory for the mcp-refero transport: the eight read-only Refero MCP tools across the styles, screens, and flows layers, each with its canonical doubled-prefix callable, arguments, bounds, and read-only classification."
last_updated: "2026-07-16"
version: 1.0.4.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "refero"
  - "refero feature catalog"
  - "refero capabilities"
---

# mcp-refero: Feature Catalog

## Overview

mcp-refero searches Refero's library of real shipped UI references: visual styles, app screens and user flows. A designer or agent uses it as read-only evidence during design work.

| Category | Features | Details |
|---|---|---|
| [Styles](#styles) | 3 | [features.md](features.md) |
| [Screens](#screens) | 5 | [features.md](features.md) |
| [Flows](#flows) | 3 | [features.md](features.md) |

---

## Styles

| Feature | What it does |
|---|---|
| [refero_search_styles](features.md#refero_search_styles) | Searches web style references by semantic query and returns paginated records. |
| [refero_get_style](features.md#refero_get_style) | Fetches full style references for shortlisted UUIDs in batches of 3-4. |
| [Styles](features.md#styles) | The styles layer: semantic search and full detail of web visual-direction references. |

---

## Screens

| Feature | What it does |
|---|---|
| [refero_search_screens](features.md#refero_search_screens) | Searches real shipped app screens by semantic query and platform and returns paginated records with metadata. |
| [refero_get_screen](features.md#refero_get_screen) | Fetches full metadata for one or more shortlisted screen UUIDs. |
| [refero_get_similar_screens](features.md#refero_get_similar_screens) | Finds comparable screens for one materially relevant screen, limited to 1-20 results. |
| [refero_get_screen_image](features.md#refero_get_screen_image) | Returns the raw screenshot of one screen, thumbnail before full. |
| [Screens](features.md#screens) | The screens layer: search, detail, similar screens and raw screenshots of real shipped apps. |

---

## Flows

| Feature | What it does |
|---|---|
| [refero_search_flows](features.md#refero_search_flows) | Searches real shipped user flows by task and platform and returns numeric flow IDs. |
| [refero_get_flow](features.md#refero_get_flow) | Fetches the ordered steps of one or more flows by numeric ID. |
| [Flows](features.md#flows) | The flows layer: journey search and ordered step detail with numeric IDs. |

---

## Notes

- Live calls need an authenticated Pro or higher plan. The endpoint answers HTTP 401 otherwise. The Free plan has no MCP access.
- The already-registered `refero` manual bridges the endpoint through `npx -y mcp-remote`.
- The transport never mutates this workspace (`mutatesWorkspace: false`, Write/Edit/Task forbidden), never edits the `refero` manual and never touches auth state.
- The only writes are the provider-side quota consumption and the operator-owned auth state that `mcp-remote` maintains outside this repo.
- No rate limits are published beyond the Pro quota of 8,000 calls per month.
- The skill issues no taste, accessibility, responsiveness or readiness verdict.
- No `get_app` or `get_element` tools exist. Reject `_tool` names and `get_design_guidance` on sight.
- Callables use the doubled prefix `refero.refero_refero_<tool>(...)`, live-verified locally. Code Mode names a tool `{manual}.{manual}_{tool}` and the tool names already begin with `refero_`, so the prefix doubles.

| Feature | One-line description |
|---|---|
| [Search styles](features.md#refero_search_styles) | Semantic search over style references, returning paginated UUID records with title, source URL and preview. |
| [Get style detail](features.md#refero_get_style) | Full style reference(s) for shortlisted UUIDs (exactly one of `style_id` \| `style_ids[]`). |
| [Search screens](features.md#refero_search_screens) | Literal semantic search with required platform, returning paginated UUID records with rich metadata. |
| [Get screen detail](features.md#refero_get_screen) | Full metadata for screen UUID(s) (exactly one of `screen_id` \| `screen_ids[]`). It never takes `image_size`/`include_similar`. |
| [Similar screens](features.md#refero_get_similar_screens) | Comparable screens for one materially relevant hit. `limit` takes 1-20, default 10. |
| [Screen image](features.md#refero_get_screen_image) | Raw screenshot with `image_size: "thumbnail"\|"full"` (default thumbnail). It **never** takes `response_format`. |
| [Search flows](features.md#refero_search_flows) | Task/journey search with required platform, returning paginated summaries with **numeric** flow IDs. |
| [Get flow detail](features.md#refero_get_flow) | Ordered steps for numeric flow ID(s) (exactly one of `flow_id` \| `flow_ids[]`). |
