---
title: "mcp-refero: SCREENS FLOWS AND STYLES"
description: "Feature catalog for SCREENS, FLOWS and STYLES."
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
  - "refero search flows tool"
  - "search flows refero"
  - "flow search refero"
  - "refero get flow tool"
  - "get flow refero"
  - "flow detail refero"
  - "refero flows"
  - "refero search flows"
  - "refero get flow"
  - "user flow reference"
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

# mcp-refero: SCREENS FLOWS AND STYLES

**SCREENS**

Search and retrieve concrete UI patterns from real shipped apps: screen metadata, `ux_patterns`, `ui_elements`, `page_types`, similar screens, and raw screenshots. The platform argument is required on search; company and element research runs through query terms plus the `site` and `ui_elements` result facets.

| Feature | One-line description | Class | Canonical callable |
|---|---|---|---|
| [Search screens](#refero_search_screens) | Literal semantic search with required platform; paginated UUID records with rich metadata | READ-ONLY | `refero.refero_refero_search_screens({ query, platform, page?, response_format? })` |
| [Get screen detail](#refero_get_screen) | Full metadata for screen UUID(s) (exactly one of `screen_id` \| `screen_ids[]`); never takes `image_size`/`include_similar` | READ-ONLY | `refero.refero_refero_get_screen({ screen_id \| screen_ids, response_format? })` |
| [Similar screens](#refero_get_similar_screens) | Comparable screens for one materially relevant hit; `limit` 1-20, default 10 | READ-ONLY | `refero.refero_refero_get_similar_screens({ screen_id, limit?, response_format? })` |
| [Screen image](#refero_get_screen_image) | Raw screenshot; `image_size: "thumbnail"\|"full"` (default thumbnail); **never** takes `response_format` | READ-ONLY | `refero.refero_refero_get_screen_image({ screen_id, image_size? })` |

See [Screens](#screens) for the metadata-first ordering and the image-last rule.

**FLOWS**

Search and retrieve multi-step journeys: ordered steps with per-step screen UUID, goal, action, system response, and `related_queries` for widening. Flow IDs are numeric, the only numeric layer.

| Feature | One-line description | Class | Canonical callable |
|---|---|---|---|
| [Search flows](#refero_search_flows) | Task/journey search with required platform; paginated summaries with **numeric** flow IDs | READ-ONLY | `refero.refero_refero_search_flows({ query, platform, page?, response_format? })` |
| [Get flow detail](#refero_get_flow) | Ordered steps for numeric flow ID(s) (exactly one of `flow_id` \| `flow_ids[]`) | READ-ONLY | `refero.refero_refero_get_flow({ flow_id \| flow_ids, response_format? })` |

See [Flows](#flows) for the numeric-ID rule and the sparse-flow reconstruction discipline.

**STYLES**

Search and retrieve visual-direction references: typography, palette, layout, spacing, surfaces, components, and do/don't rules from real web marketing and product pages. Styles are the official first stop for any visual task; strong references stay strong or get rejected, never averaged into a generic middle.

| Feature | One-line description | Class | Canonical callable |
|---|---|---|---|
| [Search styles](#refero_search_styles) | Semantic search over style references; paginated UUID records with title, source URL, preview | READ-ONLY | `refero.refero_refero_search_styles({ query, page?, response_format? })` |
| [Get style detail](#refero_get_style) | Full style reference(s) for shortlisted UUIDs (exactly one of `style_id` \| `style_ids[]`) | READ-ONLY | `refero.refero_refero_get_style({ style_id \| style_ids, response_format? })` |

See [Styles](#styles) for the coverage boundary, batching bound, and the funnel role.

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
| `../../manual-testing-playbook/read-only/format-text-retrieval.md` | The response_format discipline scenario exercising this tool |
| `../../examples/metadata-first-lookup.md` | Worked metadata-first Code Mode invocation |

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
| `../../manual-testing-playbook/read-only/funnel-walk.md` | The full-funnel scenario exercising this tool at the screens layer |
| `../../examples/metadata-first-lookup.md` | Worked shortlist-then-detail Code Mode invocation |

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
| `../../manual-testing-playbook/read-only/styles-funnel.md` | The funnel-order discipline (similar only after one relevant hit) |
| `../../examples/funnel-styles-screens-flows.md` | Worked Code Mode invocation |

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
| `../../manual-testing-playbook/read-only/format-text-retrieval.md` | The scenario proving the response_format exclusion holds |
| `../../examples/screen-image-fetch.md` | Worked thumbnail-before-full Code Mode invocation |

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
- [Styles](#styles) covers visual direction, the funnel's first stop
- [Flows](#flows) covers the journeys screens are reconstructed from when flows are sparse

## refero_search_flows

Per-tool leaf for refero_search_flows: platform-scoped task/journey search returning paginated summaries with numeric flow IDs, site, steps summary, problem, and description; read-only.

Task-journey search over real shipped flows — the entry point of the flows layer and the only search returning **numeric** IDs. READ-ONLY. Canonical callable: `refero.refero_refero_search_flows({ query, platform, page?, response_format? })` (doubled prefix; confirm via `tool_info` first).

| Contract item | Value |
|---|---|
| Required args | `query: string` (task/journey: "cancel subscription", "checkout"); `platform: "web"\|"ios"` |
| Optional args | `page` (default 1); `response_format?` (tool_info runtime check) |
| Returns | Paginated summaries with **numeric** flow IDs, site, steps summary, problem, description |

### How It Works

Searches journey logic, not visuals: step count, entry/exit states, decision points, recovery paths. The returned IDs are numbers — the one place UUID habits break — and they feed [`refero_get_flow`](#refero_get_flow) only. When results are sparse, the query is broadened or the journey is reconstructed from related screens with the reconstruction reported as inference. Unknown fields are preserved.

### Implementation

| File | Role |
|---|---|
| `tool-surface.md` | Args, the numeric-ID rule, and the sparse-flow discipline (Sections 1, 3) |
| `../../manual-testing-playbook/read-only/flow-detail.md` | The numeric-typing scenario exercising this tool |
| `../../examples/funnel-styles-screens-flows.md` | Worked Code Mode invocation |

### Related

- Domain overview: [Flows](#flows)

## refero_get_flow

Per-tool leaf for refero_get_flow: ordered journey steps for numeric flow IDs (exactly one of flow_id or flow_ids), each step carrying screen UUID, goal, action, system response, and related_queries; read-only.

Ordered-step retrieval for flows shortlisted by [`refero_search_flows`](#refero_search_flows). READ-ONLY. Canonical callable: `refero.refero_refero_get_flow({ flow_id | flow_ids, response_format? })` (doubled prefix; confirm via `tool_info` first).

| Contract item | Value |
|---|---|
| Required args | Exactly one of `flow_id: number` \| `flow_ids: number[]` (numeric — a UUID here is a typing violation) |
| Optional args | `response_format?` (tool_info runtime check) |
| Returns | Ordered steps: per-step screen UUID, goal, action, system response, metadata, `related_queries` |
| Batching note | A local observation caps batches at 10 IDs — a heuristic, not a published contract; confirm via `tool_info` |

### How It Works

Retrieves one relevant journey and reads its logic: goals, actions, system responses, completion states. `related_queries` widens the search when one journey is not enough. Each step's screen UUID can hop back into the screens layer for visual detail. Failed batches retry with fewer IDs; typings never cross (flows numeric, screens/styles UUID).

### Implementation

| File | Role |
|---|---|
| `tool-surface.md` | The numeric ID union, step shape, and the batch heuristic (Sections 1, 5) |
| `../../manual-testing-playbook/read-only/flow-detail.md` | The numeric-typing and sparse-handling scenario exercising this tool |
| `../../examples/funnel-styles-screens-flows.md` | Worked Code Mode invocation |

### Related

- Domain overview: [Flows](#flows)

## Flows

**Flows (refero_search_flows / refero_get_flow)**

Search and retrieve Refero user-flow references: platform-scoped journey search and ordered step detail with numeric flow IDs, read-only, with sparse-flow reconstruction reported as inference.

Carries multi-step journeys: step count, entry and exit states, decision points, and recovery paths from real shipped apps, for both `web` and `ios` platforms. Flows answer journey-logic questions, not visual-style questions.

Both tools are READ-ONLY. Flow IDs are **numeric**, the only numeric layer; styles and screens use UUID strings, and the typings are never interchangeable.

### How It Works

`refero.refero_refero_search_flows({ query, platform, page?, response_format? })` searches task journeys ("cancel subscription", "checkout") with the required platform and returns paginated summaries with numeric flow IDs, site, steps summary, problem, and description. `refero.refero_refero_get_flow({ flow_id | flow_ids, response_format? })` retrieves exactly one of `flow_id` (number) or `flow_ids` (number array) and returns the ordered steps: per-step screen UUID, goal, action, system response, metadata, and `related_queries` for widening. A local observation caps flow batches at 10 IDs; that is a batching heuristic, not a published contract, and is confirmed via `tool_info`. When flows are sparse, the query is broadened or the journey is reconstructed from related screens, and the reconstruction is **reported as inference**, never presented as retrieved fact.

### Implementation

| File | Layer | Role |
|---|---|---|
| `references/tool-surface.md` | Shared | Flow tool arguments, the numeric-ID rule, and the sparse-flow discipline |
| `references/mcp-wiring.md` | Shared | Doubled-prefix callable rule and the discovery-first contract |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/read-only/flow-detail.md` | Manual playbook | A numeric-ID flow detail returns ordered steps read-only |

### Related

Per-tool leaves in this domain:
- [refero_search_flows](#refero_search_flows) - task/journey search (numeric flow IDs)
- [refero_get_flow](#refero_get_flow) - ordered step retrieval (numeric ID union; batch heuristic 10)
- [Screens](#screens) covers the screens used to reconstruct sparse journeys
- [Styles](#styles) covers visual direction, which flows never carry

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
| `../../manual-testing-playbook/read-only/styles-funnel.md` | The metadata-first funnel scenario exercising this tool |
| `../../examples/funnel-styles-screens-flows.md` | Worked Code Mode invocation |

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
| `../../manual-testing-playbook/read-only/styles-funnel.md` | The bounded-batch funnel scenario exercising this tool |
| `../../examples/funnel-styles-screens-flows.md` | Worked Code Mode invocation |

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
- [Screens](#screens) covers the in-app and iOS patterns styles do not
- [Flows](#flows) covers multi-step journeys
