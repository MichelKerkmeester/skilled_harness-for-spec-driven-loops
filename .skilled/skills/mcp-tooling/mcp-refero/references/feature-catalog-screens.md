---
title: "mcp-refero: SCREENS"
description: "Feature catalog for the SCREENS category of the mcp-refero skill."
version: 1.0.1.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "refero search screens tool"
  - "search screens refero"
  - "screen search refero"
  - "refero get screen tool"
  - "get screen refero"
  - "screen detail refero"
  - "refero similar screens tool"
  - "get similar screens refero"
  - "comparable screens refero"
  - "refero screen image tool"
  - "get screen image refero"
  - "refero screenshot"
  - "refero screens"
  - "refero search screens"
  - "refero similar screens"
  - "refero screen image"
---

# mcp-refero: SCREENS

Search and retrieve concrete UI patterns from real shipped apps: screen metadata, `ux_patterns`, `ui_elements`, `page_types`, similar screens, and raw screenshots. The platform argument is required on search; company and element research runs through query terms plus the `site` and `ui_elements` result facets.

| Feature | One-line description | Class | Canonical callable |
|---|---|---|---|
| [Search screens](#refero_search_screens) | Literal semantic search with required platform; paginated UUID records with rich metadata | READ-ONLY | `refero.refero_refero_search_screens({ query, platform, page?, response_format? })` |
| [Get screen detail](#refero_get_screen) | Full metadata for screen UUID(s) (exactly one of `screen_id` \| `screen_ids[]`); never takes `image_size`/`include_similar` | READ-ONLY | `refero.refero_refero_get_screen({ screen_id \| screen_ids, response_format? })` |
| [Similar screens](#refero_get_similar_screens) | Comparable screens for one materially relevant hit; `limit` 1-20, default 10 | READ-ONLY | `refero.refero_refero_get_similar_screens({ screen_id, limit?, response_format? })` |
| [Screen image](#refero_get_screen_image) | Raw screenshot; `image_size: "thumbnail"\|"full"` (default thumbnail); **never** takes `response_format` | READ-ONLY | `refero.refero_refero_get_screen_image({ screen_id, image_size? })` |

See [Screens](#screens) for the metadata-first ordering and the image-last rule.

## refero_search_screens

Per-tool leaf for refero_search_screens: platform-scoped literal screen search returning paginated UUID records with site, refero_url, page_types, ux_patterns, ui_elements, colors, and content; read-only.

Literal semantic search over real shipped app screens — the entry point of the screens layer and the home of app/company and element research (through query terms plus the `site` and `ui_elements` facets; no `search_apps`/`search_elements` tools exist). READ-ONLY. Canonical callable: `refero.refero_refero_search_screens({ query, platform, page?, response_format? })` (doubled prefix; confirm via `tool_info` first).

| Contract item | Value |
|---|---|
| Required args | `query: string` (screen type, component, state, company); `platform: "web"\|"ios"` |
| Optional args | `page` (default 1); `response_format?` (tool_info runtime check) |
| Returns | Paginated UUID records with `site`, `page_url`, `refero_url`, thumbnail, `page_types`, `ux_patterns`, `ui_elements`, colors, content |

### How It Works

Most screen questions are answered from this tool's metadata alone: which sites ship the pattern, which `ux_patterns` and `ui_elements` appear, which `page_types` carry it. Shortlist on that metadata, then fetch detail only for justified UUIDs via [`refero_get_screen`](#refero_get_screen). Unknown fields are preserved; citations use each record's `refero_url`.

### Implementation

| File | Role |
|---|---|
| `tool-surface.md` | Args, the required platform enum, result shape, and the facet rule (Section 1) |
| `../manual-testing-playbook/read-only/format-text-retrieval.md` | The response_format discipline scenario exercising this tool |
| `../examples/metadata-first-lookup.md` | Worked metadata-first Code Mode invocation |

### Related

- Domain overview: [Screens](#screens)

## refero_get_screen

Per-tool leaf for refero_get_screen: full screen metadata for shortlisted UUIDs (exactly one of screen_id or screen_ids); never takes image_size or include_similar; read-only.

Full screen-metadata retrieval for UUIDs shortlisted by [`refero_search_screens`](#refero_search_screens). READ-ONLY. Canonical callable: `refero.refero_refero_get_screen({ screen_id | screen_ids, response_format? })` (doubled prefix; confirm via `tool_info` first).

| Contract item | Value |
|---|---|
| Required args | Exactly one of `screen_id: string` \| `screen_ids: string[]` (UUID strings, never numeric) |
| Optional args | `response_format?` (tool_info runtime check) |
| Returns | Full screen metadata: fonts, tags, description/layout/functions |
| Negative knowledge | **Never** takes `image_size` or `include_similar` — deprecated legacy arguments; reject on sight |

### How It Works

Runs only for a metadata-justified shortlist, and answers with text: fonts, tags, layout, and functions. A screenshot is a different tool ([`refero_get_screen_image`](#refero_get_screen_image)) and a later funnel step; comparables are [`refero_get_similar_screens`](#refero_get_similar_screens). Failed batches retry with fewer IDs. Citations use `refero_url`.

### Implementation

| File | Role |
|---|---|
| `tool-surface.md` | The ID union, result shape, and the deprecated-argument negative knowledge (Sections 1-2) |
| `../manual-testing-playbook/read-only/funnel-walk.md` | The full-funnel scenario exercising this tool at the screens layer |
| `../examples/metadata-first-lookup.md` | Worked shortlist-then-detail Code Mode invocation |

### Related

- Domain overview: [Screens](#screens)

## refero_get_similar_screens

Per-tool leaf for refero_get_similar_screens: comparable screens for one materially relevant hit, the only tool carrying limit (1-20, default 10); read-only.

Comparable-screen retrieval, run only AFTER one screen has proven materially relevant — never as a first-pass search substitute. READ-ONLY. Canonical callable: `refero.refero_refero_get_similar_screens({ screen_id, limit?, response_format? })` (doubled prefix; confirm via `tool_info` first).

| Contract item | Value |
|---|---|
| Required args | `screen_id: string` (single UUID) |
| Optional args | `limit` 1-20, default 10 — **the only tool with `limit`** (search pagination uses `page`); `response_format?` |
| Returns | Comparable screen records |

### How It Works

Widens from one confirmed hit sideways: visually and functionally similar shipped screens. Its `limit` is the lone survivor of the legacy `limit`/`offset` era — using `limit` on any search tool is deprecated-surface drift and gets rejected. Similarity is evidence of convention, never a taste verdict; ranking stays out of design judgment. Citations use each record's `refero_url`.

### Implementation

| File | Role |
|---|---|
| `tool-surface.md` | The 1-20 bound and the only-tool-with-limit rule (Sections 1-2) |
| `../manual-testing-playbook/read-only/styles-funnel.md` | The funnel-order discipline (similar only after one relevant hit) |
| `../examples/funnel-styles-screens-flows.md` | Worked Code Mode invocation |

### Related

- Domain overview: [Screens](#screens)

## refero_get_screen_image

Per-tool leaf for refero_get_screen_image: raw screenshot retrieval for one screen UUID, thumbnail before full, the one tool that never takes response_format; read-only.

Raw screenshot retrieval — the funnel's last resort, requested only when text metadata cannot answer. READ-ONLY. Canonical callable: `refero.refero_refero_get_screen_image({ screen_id, image_size? })` (doubled prefix; confirm via `tool_info` first).

| Contract item | Value |
|---|---|
| Required args | `screen_id: string` (single UUID) |
| Optional args | `image_size: "thumbnail"\|"full"` (default thumbnail; thumbnail always tried first) |
| Returns | Raw screenshot image content |
| Negative knowledge | **Never** takes `response_format` — the one text-format exclusion in the eight-tool surface |

### How It Works

Sits at the end of the metadata-first ordering: search -> shortlist -> detail -> similar -> **thumbnail** -> **full**. The image is visual evidence cited alongside the screen's `refero_url`; it is never cached or copied into this repo, and reproducing it in a design is a quality and licensing failure. `image_size` belongs to this tool only — passing it to [`refero_get_screen`](#refero_get_screen) is deprecated-surface drift.

### Implementation

| File | Role |
|---|---|
| `tool-surface.md` | The image-size enum, the image-last rule, and the response_format exclusion (Sections 1-2) |
| `../manual-testing-playbook/read-only/format-text-retrieval.md` | The scenario proving the response_format exclusion holds |
| `../examples/screen-image-fetch.md` | Worked thumbnail-before-full Code Mode invocation |

### Related

- Domain overview: [Screens](#screens)

## Screens

**Screens (refero_search_screens / refero_get_screen / refero_get_similar_screens / refero_get_screen_image)**

Search and retrieve Refero real-app screen references: platform-scoped search, full screen metadata, similar screens, and raw screenshots, read-only with metadata-first ordering and images last.

Carries concrete UI patterns from real shipped apps: page structure, components, states, copy, and product-specific patterns, for both `web` and `ios` platforms. This is also the layer for app/company research and element research, through query terms plus the `site` and `ui_elements` result facets; no dedicated app or element tools exist.

All four tools are READ-ONLY. Screen IDs are UUID strings, never numbers.

### How It Works

`refero.refero_refero_search_screens({ query, platform, page?, response_format? })` takes a literal semantic query (screen type, component, state, company) and the required `platform: "web"|"ios"`, returning paginated UUID records with `site`, `page_url`, `refero_url`, thumbnail, `page_types`, `ux_patterns`, `ui_elements`, colors, and content. Shortlist on that metadata, then `refero.refero_refero_get_screen({ screen_id | screen_ids, response_format? })` retrieves full metadata for exactly one of the ID union; it never takes `image_size` or `include_similar` (deprecated legacy arguments). `refero.refero_refero_get_similar_screens({ screen_id, limit?, response_format? })` runs only after one screen is materially relevant (`limit` 1-20, default 10, the only tool with `limit`). `refero.refero_refero_get_screen_image({ screen_id, image_size? })` returns the raw screenshot and is the last resort when text cannot answer, `thumbnail` before `full`; it is the one tool that **never** takes `response_format`. Citations use `refero_url`.

### Implementation

| File | Layer | Role |
|---|---|---|
| `references/tool-surface.md` | Shared | Screen tool arguments, bounds, result shape, and the deprecated-argument negative knowledge |
| `references/mcp-wiring.md` | Shared | Doubled-prefix callable rule and the discovery-first contract |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/read-only/styles-funnel.md` | Manual playbook | Funnel ordering including the screens shortlist step |
| `manual-testing-playbook/pairing/design-pairing.md` | Manual playbook | Screen evidence pairs with sk-design-md-generator for a measured Style Reference before any design verdict |

### Related

Per-tool leaves in this domain:
- [refero_search_screens](#refero_search_screens) - platform-scoped screen search (metadata facets)
- [refero_get_screen](#refero_get_screen) - full screen metadata (never `image_size`/`include_similar`)
- [refero_get_similar_screens](#refero_get_similar_screens) - comparables after one relevant hit (`limit` 1-20)
- [refero_get_screen_image](#refero_get_screen_image) - raw screenshot, image last (never `response_format`)
- [Styles](feature-catalog-styles.md#styles) covers visual direction, the funnel's first stop
- [Flows](feature-catalog-flows.md#flows) covers the journeys screens are reconstructed from when flows are sparse
