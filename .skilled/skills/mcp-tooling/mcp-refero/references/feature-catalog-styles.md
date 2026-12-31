---
title: "mcp-refero: STYLES"
description: "Feature catalog for the STYLES category of the mcp-refero skill."
version: 1.0.1.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "refero search styles tool"
  - "search styles refero"
  - "style search refero"
  - "refero get style tool"
  - "get style refero"
  - "full style reference"
  - "refero styles"
  - "refero search styles"
  - "refero get style"
  - "visual direction reference"
---

# mcp-refero: STYLES

Search and retrieve visual-direction references: typography, palette, layout, spacing, surfaces, components, and do/don't rules from real web marketing and product pages. Styles are the official first stop for any visual task; strong references stay strong or get rejected, never averaged into a generic middle.

| Feature | One-line description | Class | Canonical callable |
|---|---|---|---|
| [Search styles](#refero_search_styles) | Semantic search over style references; paginated UUID records with title, source URL, preview | READ-ONLY | `refero.refero_refero_search_styles({ query, page?, response_format? })` |
| [Get style detail](#refero_get_style) | Full style reference(s) for shortlisted UUIDs (exactly one of `style_id` \| `style_ids[]`) | READ-ONLY | `refero.refero_refero_get_style({ style_id \| style_ids, response_format? })` |

See [Styles](#styles) for the coverage boundary, batching bound, and the funnel role.

## refero_search_styles

Per-tool leaf for refero_search_styles: semantic style search returning paginated UUID records with title, source URL, preview URL, platform, and description; read-only, web marketing/product coverage only.

Semantic search over Refero's style references — the entry point of the styles layer and the first call of any visual task. READ-ONLY. Canonical callable: `refero.refero_refero_search_styles({ query, page?, response_format? })` (doubled prefix; confirm via `tool_info` first).

| Contract item | Value |
|---|---|
| Required args | `query: string` (semantic: product/domain/audience + concrete aesthetic direction) |
| Optional args | `page` (default 1; never legacy `limit`/`offset`); `response_format?` (tool_info runtime check) |
| Returns | `{ pagination, records[] }`: style UUID, title, source `url`, `preview_url`, platform, description |
| Coverage | Web marketing/product pages ONLY — no in-app, auth/settings, or iOS style systems |

### How It Works

Search 3-5 semantic angles per brief, then shortlist on the returned metadata (title, description, platform) before any detail call. Records carry UUID strings — the shortlist feeds [`refero_get_style`](#refero_get_style), never a flow tool. With `response_format: "json"` the response is the `{ pagination: { count, page, next_page, total_count, total_pages }, records }` object; unknown fields are preserved because the provider documents that fields can grow. Citations use each record's source `url`.

### Implementation

| File | Role |
|---|---|
| `tool-surface.md` | Args, bounds, result shape, and the funnel role (Section 1) |
| `../manual-testing-playbook/read-only/styles-funnel.md` | The metadata-first funnel scenario exercising this tool |
| `../examples/funnel-styles-screens-flows.md` | Worked Code Mode invocation |

### Related

- Domain overview: [Styles](#styles)

## refero_get_style

Per-tool leaf for refero_get_style: full style reference retrieval for shortlisted UUIDs (exactly one of style_id or style_ids), batched 3-4 because full styles run 10-15k characters; read-only.

Full style-reference retrieval for UUIDs shortlisted by [`refero_search_styles`](#refero_search_styles). READ-ONLY. Canonical callable: `refero.refero_refero_get_style({ style_id | style_ids, response_format? })` (doubled prefix; confirm via `tool_info` first).

| Contract item | Value |
|---|---|
| Required args | Exactly one of `style_id: string` \| `style_ids: string[]` (UUID strings, never numeric) |
| Optional args | `response_format?` (tool_info runtime check) |
| Returns | Visual thesis, color/token roles, typography, layout, spacing, surfaces/elevation, components, imagery, do/don't rules |
| Batching bound | 3-4 UUIDs per call — full styles run ~10-15k characters each; failed batches retry with fewer IDs |

### How It Works

Runs only after a metadata shortlist — never speculatively over a whole result page. One primary direction gets selected from the retrieved references; bounded details may be borrowed; strong references are never averaged into a generic middle. For design-affecting use, pair with `sk-design-md-generator` for a measured Style Reference (extracted design tokens). Citations use each style's source `url`.

### Implementation

| File | Role |
|---|---|
| `tool-surface.md` | The exactly-one-of ID union, batching bound, and result shape (Section 1) |
| `../manual-testing-playbook/read-only/styles-funnel.md` | The bounded-batch funnel scenario exercising this tool |
| `../examples/funnel-styles-screens-flows.md` | Worked Code Mode invocation |

### Related

- Domain overview: [Styles](#styles)

## Styles

**Styles (refero_search_styles / refero_get_style)**

Search and retrieve Refero visual-direction style references: semantic style search plus full style detail, read-only, web marketing/product coverage only, batched 3-4 UUIDs.

Carries visual direction: typography, color and token roles, layout, spacing, surfaces and elevation, components, imagery, and do/don't rules from real shipped web pages. Styles are the official **first stop for any visual task** in the styles -> screens -> flows funnel.

Both tools are READ-ONLY. Coverage is **web marketing/product pages ONLY** (landing, pricing, editorial, SaaS sites), not in-app dashboards, auth/settings screens, or iOS style systems; in-app and iOS material lives in the screens layer.

### How It Works

`refero.refero_refero_search_styles({ query, page?, response_format? })` runs a semantic search: 3-5 angles combining product/domain/audience with a concrete aesthetic direction. It returns `{ pagination, records[] }` where each record carries the style UUID, title, source `url`, `preview_url`, platform, and description. Shortlist on that metadata, then `refero.refero_refero_get_style({ style_id | style_ids, response_format? })` retrieves the full reference for exactly one of `style_id` (string UUID) or `style_ids` (string array). Full styles are large, roughly 10-15k characters each, so batches stay at 3-4 UUIDs; a failed batch is retried with fewer IDs. One primary direction gets selected, bounded details may be borrowed, and strong references are never averaged into a generic middle. For design-affecting use, pair with `sk-design-md-generator` for a measured Style Reference (extracted design tokens); citations use the record's source `url`.

### Implementation

| File | Layer | Role |
|---|---|---|
| `references/tool-surface.md` | Shared | Style tool arguments, bounds, result shape, and the funnel role |
| `references/mcp-wiring.md` | Shared | Doubled-prefix callable rule and the discovery-first contract |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/read-only/styles-funnel.md` | Manual playbook | The metadata-first styles funnel returns cited evidence read-only |

### Related

Per-tool leaves in this domain:
- [refero_search_styles](#refero_search_styles) - semantic style search (paginated UUID records)
- [refero_get_style](#refero_get_style) - full style retrieval (batched 3-4 UUIDs)
- [Screens](feature-catalog-screens.md#screens) covers the in-app and iOS patterns styles do not
- [Flows](feature-catalog-flows.md#flows) covers multi-step journeys
