---
title: "mcp-refero: Screens flows and styles"
description: "Feature catalog for screens, flows and styles."
version: 1.0.4.0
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

# mcp-refero: Screens flows and styles

[All features](feature-catalog.md) · [refero_search_screens](#refero_search_screens) · [refero_get_screen](#refero_get_screen) · [refero_get_similar_screens](#refero_get_similar_screens) · [refero_get_screen_image](#refero_get_screen_image) · [Screens](#screens) · [refero_search_flows](#refero_search_flows) · [refero_get_flow](#refero_get_flow) · [Flows](#flows) · [refero_search_styles](#refero_search_styles) · [refero_get_style](#refero_get_style) · [Styles](#styles)

---

## refero_search_screens

Search real shipped app screens with a literal semantic query. This is the entry point of the screens layer. It is read-only.

**Example:** `refero.refero_refero_search_screens({ query: "saas pricing page tier comparison", platform: "web", response_format: "json" })`

### How it works

- The canonical callable is `refero.refero_refero_search_screens({ query, platform, page?, response_format? })`. The prefix is doubled. Confirm it with `tool_info` before the first call.

| Contract item | Value |
|---|---|
| Required args | `query: string` (screen type, component, state or company) and `platform: "web"\|"ios"` |
| Optional args | `page` (default 1) and `response_format?` (a `tool_info` runtime check) |
| Returns | Paginated UUID records with `site`, `page_url`, `refero_url`, thumbnail, `page_types`, `ux_patterns`, `ui_elements`, colors and content |

- Most screen questions are answered from the returned metadata alone: which sites ship the pattern, which `ux_patterns` and `ui_elements` appear, which `page_types` carry it.
- Shortlist on that metadata. Then fetch detail only for justified UUIDs with [refero_get_screen](#refero_get_screen).
- App, company and element research runs through query terms plus the `site` and `ui_elements` result facets.
- Unknown fields are preserved. Citations use each record's `refero_url`.

### Limits

- No `search_apps` or `search_elements` tools exist.

### Source

| File | Type | Role |
|---|---|---|
| `tool-surface.md` | Document | Arguments, the required platform enum, the result shape, and the facet rule (Section 1) |
| `../../manual-testing-playbook/read-only/format-text-retrieval.md` | Playbook | Tries `response_format` discipline on this tool: `tool_info` first, then JSON and markdown searches |
| `../../examples/metadata-first-lookup.md` | Document | Worked metadata-first Code Mode invocation |

### Related

- Domain overview: [Screens](#screens)

---

## refero_get_screen

Fetch the full metadata of screens shortlisted by [refero_search_screens](#refero_search_screens). It is read-only.

### How it works

- The canonical callable is `refero.refero_refero_get_screen({ screen_id | screen_ids, response_format? })`. The prefix is doubled. Confirm it with `tool_info` before the first call.

| Contract item | Value |
|---|---|
| Required args | Exactly one of `screen_id: string` \| `screen_ids: string[]` (UUID strings, never numeric) |
| Optional args | `response_format?` (a `tool_info` runtime check) |
| Returns | Full screen metadata: fonts, tags, description, layout and functions |

- It runs only for a metadata-justified shortlist and answers with text: fonts, tags, layout and functions.
- A screenshot is a different tool ([refero_get_screen_image](#refero_get_screen_image)) and a later funnel step. Comparables are [refero_get_similar_screens](#refero_get_similar_screens).
- Failed batches retry with fewer IDs.
- Citations use `refero_url`.

### Limits

- It never takes `image_size` or `include_similar`. These are deprecated legacy arguments. Reject them on sight.

### Source

| File | Type | Role |
|---|---|---|
| `tool-surface.md` | Document | The ID union, the result shape, and the deprecated-argument negative knowledge (Sections 1-2) |
| `../../manual-testing-playbook/read-only/funnel-walk.md` | Playbook | Walks the full funnel and fetches detail for the shortlisted screen |
| `../../examples/metadata-first-lookup.md` | Document | Worked shortlist-then-detail Code Mode invocation |

### Related

- Domain overview: [Screens](#screens)

---

## refero_get_similar_screens

Find screens comparable to one screen that has already proven materially relevant. It is read-only.

### How it works

- The canonical callable is `refero.refero_refero_get_similar_screens({ screen_id, limit?, response_format? })`. The prefix is doubled. Confirm it with `tool_info` before the first call.

| Contract item | Value |
|---|---|
| Required args | `screen_id: string` (single UUID) |
| Optional args | `limit` 1-20, default 10. This is the only tool with `limit`. Search pagination uses `page`. It also takes `response_format?` |
| Returns | Comparable screen records |

- It widens from one confirmed hit sideways to visually and functionally similar shipped screens.
- Its `limit` is the lone survivor of the legacy `limit`/`offset` era.
- Citations use each record's `refero_url`.

### Limits

- Never use it as a first-pass search substitute.
- Using `limit` on any search tool is deprecated-surface drift and gets rejected.
- Similarity is evidence of convention, never a taste verdict. Ranking stays out of design judgment.

### Source

| File | Type | Role |
|---|---|---|
| `tool-surface.md` | Document | The 1-20 bound on `limit` and the rule that this is the only tool with `limit` (Sections 1-2) |
| `../../examples/funnel-styles-screens-flows.md` | Document | Worked Code Mode invocation |

No test.

### Related

- Domain overview: [Screens](#screens)

---

## refero_get_screen_image

Fetch the raw screenshot of one screen only when the text metadata cannot answer. It is read-only.

### How it works

- The canonical callable is `refero.refero_refero_get_screen_image({ screen_id, image_size? })`. The prefix is doubled. Confirm it with `tool_info` before the first call.

| Contract item | Value |
|---|---|
| Required args | `screen_id: string` (single UUID) |
| Optional args | `image_size: "thumbnail"\|"full"` (default thumbnail. Always try thumbnail first) |
| Returns | Raw screenshot image content |

- It sits at the end of the metadata-first ordering: search -> shortlist -> detail -> similar -> thumbnail -> full.
- The image is visual evidence cited alongside the screen's `refero_url`.

### Limits

- It is never cached or copied into this repo.
- Reproducing it in a design is a quality and licensing failure.
- This tool never takes `response_format`. This is the one text-format exclusion in the eight-tool surface.
- `image_size` belongs to this tool only. Passing it to [refero_get_screen](#refero_get_screen) is deprecated-surface drift.

### Source

| File | Type | Role |
|---|---|---|
| `tool-surface.md` | Document | The image-size enum, the image-last rule, and the `response_format` exclusion (Sections 1-2) |
| `../../manual-testing-playbook/read-only/format-text-retrieval.md` | Playbook | Proves the image tool never takes `response_format` |
| `../../examples/screen-image-fetch.md` | Document | Worked thumbnail-before-full Code Mode invocation |

### Related

- Domain overview: [Screens](#screens)

---

## Screens

Use this layer to research concrete UI patterns from real shipped apps: page structure, components, states, copy and product-specific patterns. It covers both `web` and `ios` platforms. All four tools are read-only, and screen IDs are UUID strings, never numbers.

### How it works

- The layer has four tools: [refero_search_screens](#refero_search_screens), [refero_get_screen](#refero_get_screen), [refero_get_similar_screens](#refero_get_similar_screens) and [refero_get_screen_image](#refero_get_screen_image).

#### Search screens

- `refero.refero_refero_search_screens({ query, platform, page?, response_format? })` takes a literal semantic query (screen type, component, state or company) and the required `platform: "web"|"ios"`.
- It returns paginated UUID records with `site`, `page_url`, `refero_url`, thumbnail, `page_types`, `ux_patterns`, `ui_elements`, colors and content.
- Shortlist on that metadata before any detail call.
- App, company and element research runs through query terms plus the `site` and `ui_elements` result facets.

#### Get screen detail

- `refero.refero_refero_get_screen({ screen_id | screen_ids, response_format? })` retrieves full metadata for exactly one of the ID union.
- It never takes `image_size` or `include_similar`. These are deprecated legacy arguments.

#### Get similar screens

- `refero.refero_refero_get_similar_screens({ screen_id, limit?, response_format? })` runs only after one screen is materially relevant.
- `limit` takes 1-20, default 10. This is the only tool with `limit`.

#### Get the screen image

- `refero.refero_refero_get_screen_image({ screen_id, image_size? })` returns the raw screenshot. It is the last resort when text cannot answer, `thumbnail` before `full`.
- It is the one tool that never takes `response_format`.

#### Citations and pairing

- Citations use `refero_url`.
- Screen evidence pairs with `sk-design-md-generator` for a measured Style Reference before any design verdict.

### Limits

- No dedicated app or element tools exist.

### Source

| File | Type | Role |
|---|---|---|
| `references/tool-surface.md` | Document | Screen tool arguments, bounds, result shape, and the deprecated-argument negative knowledge |
| `references/mcp-wiring.md` | Document | Doubled-prefix callable rule and the discovery-first contract |
| `manual-testing-playbook/read-only/funnel-walk.md` | Playbook | Walks the full styles, screens and flows funnel including the screens shortlist step |
| `manual-testing-playbook/pairing/design-pairing.md` | Playbook | Tries the design pairing: `sk-design-md-generator` is paired before retrieval and the transport gives no verdict |
| `.skilled/skills/mcp-tooling/mcp-refero/manual-testing-playbook/read-only/format-text-retrieval.md` | Playbook | Scenario that names this feature |

### Related

- [Search screens](#refero_search_screens) for platform-scoped search with metadata facets
- [Get screen detail](#refero_get_screen) for full metadata, never `image_size` or `include_similar`
- [Get similar screens](#refero_get_similar_screens) for comparables after one relevant hit, `limit` 1-20
- [Get the screen image](#refero_get_screen_image) for the raw screenshot, image last, never `response_format`
- [Styles](#styles) covers visual direction, the funnel's first stop
- [Flows](#flows) covers the journeys screens are reconstructed from when flows are sparse

---

## refero_search_flows

Search real shipped user flows by task or journey. This is the entry point of the flows layer and the only search that returns numeric IDs. It is read-only.

**Example:** `refero.refero_refero_search_flows({ query: "upgrade to paid plan", platform: "web", response_format: "json" })`

### How it works

- The canonical callable is `refero.refero_refero_search_flows({ query, platform, page?, response_format? })`. The prefix is doubled. Confirm it with `tool_info` before the first call.

| Contract item | Value |
|---|---|
| Required args | `query: string` (task or journey, for example "cancel subscription" or "checkout") and `platform: "web"\|"ios"` |
| Optional args | `page` (default 1) and `response_format?` (a `tool_info` runtime check) |
| Returns | Paginated summaries with numeric flow IDs, site, steps summary, problem and description |

- It searches journey logic, not visuals: step count, entry and exit states, decision points, recovery paths.
- The returned IDs are numbers. This is the one place UUID habits break, and they feed [refero_get_flow](#refero_get_flow) only.
- When results are sparse, broaden the query or reconstruct the journey from related screens. Report the reconstruction as inference.
- Unknown fields are preserved.

### Source

| File | Type | Role |
|---|---|---|
| `tool-surface.md` | Document | Args, the numeric-ID rule, and the sparse-flow discipline (Sections 1, 3) |
| `../../manual-testing-playbook/read-only/flow-detail.md` | Playbook | Tries platform-scoped flow search and numeric IDs |
| `../../examples/funnel-styles-screens-flows.md` | Document | Worked Code Mode invocation |

### Related

- Domain overview: [Flows](#flows)

---

## refero_get_flow

Fetch the ordered steps of flows shortlisted by [refero_search_flows](#refero_search_flows). It is read-only.

### How it works

- The canonical callable is `refero.refero_refero_get_flow({ flow_id | flow_ids, response_format? })`. The prefix is doubled. Confirm it with `tool_info` before the first call.

| Contract item | Value |
|---|---|
| Required args | Exactly one of `flow_id: number` \| `flow_ids: number[]` (numeric. A UUID here is a typing violation) |
| Optional args | `response_format?` (a `tool_info` runtime check) |
| Returns | Ordered steps: per-step screen UUID, goal, action, system response, metadata and `related_queries` |
| Batching note | A local observation caps batches at 10 IDs. That is a heuristic, not a published contract. Confirm via `tool_info` |

- It retrieves one relevant journey and reads its logic: goals, actions, system responses, completion states.
- `related_queries` widens the search when one journey is not enough.
- Each step's screen UUID can hop back into the screens layer for visual detail.
- Failed batches retry with fewer IDs.

### Limits

- Typings never cross. Flows are numeric, screens and styles use UUID strings.

### Source

| File | Type | Role |
|---|---|---|
| `tool-surface.md` | Document | The numeric ID union, step shape, and the batch heuristic (Sections 1, 5) |
| `../../manual-testing-playbook/read-only/flow-detail.md` | Playbook | Tries numeric-ID detail, ordered steps, and sparse handling |
| `../../examples/funnel-styles-screens-flows.md` | Document | Worked Code Mode invocation |

### Related

- Domain overview: [Flows](#flows)

---

## Flows

Use this layer to research multi-step journeys from real shipped apps: step count, entry and exit states, decision points and recovery paths. It covers both `web` and `ios` platforms. Both tools are read-only.

### How it works

- The layer has two tools: [refero_search_flows](#refero_search_flows) and [refero_get_flow](#refero_get_flow).
- `refero.refero_refero_search_flows({ query, platform, page?, response_format? })` searches task journeys ("cancel subscription", "checkout") with the required platform.
- It returns paginated summaries with numeric flow IDs, site, steps summary, problem and description.
- `refero.refero_refero_get_flow({ flow_id | flow_ids, response_format? })` retrieves exactly one of `flow_id` (number) or `flow_ids` (number array).
- It returns the ordered steps: per-step screen UUID, goal, action, system response, metadata and `related_queries` for widening.
- A local observation caps flow batches at 10 IDs. That is a batching heuristic, not a published contract. Confirm it via `tool_info`.
- When flows are sparse, broaden the query or reconstruct the journey from related screens. Report the reconstruction as inference, never as retrieved fact.

### Limits

- Flow IDs are numeric. This is the only numeric layer. Styles and screens use UUID strings, and the typings are never interchangeable.
- Flows answer journey-logic questions, not visual-style questions.

### Source

| File | Type | Role |
|---|---|---|
| `references/tool-surface.md` | Document | Flow tool arguments, the numeric-ID rule, and the sparse-flow discipline |
| `references/mcp-wiring.md` | Document | Doubled-prefix callable rule and the discovery-first contract |
| `manual-testing-playbook/read-only/flow-detail.md` | Playbook | Tries numeric-ID flow detail: ordered steps read-only, sparse reconstruction reported as inference |

### Related

- [Search flows](#refero_search_flows) for task and journey search with numeric flow IDs
- [Get flow detail](#refero_get_flow) for ordered steps with the numeric ID union and a batch heuristic of 10
- [Screens](#screens) covers the screens used to reconstruct sparse journeys
- [Styles](#styles) covers visual direction, which flows never carry

---

## refero_search_styles

Search Refero's style references with a semantic query. This is the entry point of the styles layer and the first call of any visual task. It is read-only.

**Example:** `refero.refero_refero_search_styles({ query: "developer tools saas pricing page", response_format: "json" })`

### How it works

- The canonical callable is `refero.refero_refero_search_styles({ query, page?, response_format? })`. The prefix is doubled. Confirm it with `tool_info` before the first call.

| Contract item | Value |
|---|---|
| Required args | `query: string` (semantic: product, domain or audience plus a concrete aesthetic direction) |
| Optional args | `page` (default 1, never legacy `limit` or `offset`) and `response_format?` (a `tool_info` runtime check) |
| Returns | `{ pagination, records[] }`: style UUID, title, source `url`, `preview_url`, platform and description |

- Search 3-5 semantic angles per brief. Then shortlist on the returned metadata (title, description, platform) before any detail call.
- Records carry UUID strings. The shortlist feeds [refero_get_style](#refero_get_style), never a flow tool.
- With `response_format: "json"` the response is the `{ pagination: { count, page, next_page, total_count, total_pages }, records }` object.
- Unknown fields are preserved because the provider documents that fields can grow.
- Citations use each record's source `url`.

### Limits

- Coverage is web marketing/product pages only. There are no in-app, auth/settings or iOS style systems.

### Source

| File | Type | Role |
|---|---|---|
| `tool-surface.md` | Document | Args, bounds, result shape, and the funnel role (Section 1) |
| `../../manual-testing-playbook/read-only/styles-funnel.md` | Playbook | Tries semantic search and metadata shortlisting |
| `../../examples/funnel-styles-screens-flows.md` | Document | Worked Code Mode invocation |

### Related

- Domain overview: [Styles](#styles)

---

## refero_get_style

Fetch the full style reference for UUIDs shortlisted by [refero_search_styles](#refero_search_styles). It is read-only.

### How it works

- The canonical callable is `refero.refero_refero_get_style({ style_id | style_ids, response_format? })`. The prefix is doubled. Confirm it with `tool_info` before the first call.

| Contract item | Value |
|---|---|
| Required args | Exactly one of `style_id: string` \| `style_ids: string[]` (UUID strings, never numeric) |
| Optional args | `response_format?` (a `tool_info` runtime check) |
| Returns | Visual thesis, color/token roles, typography, layout, spacing, surfaces/elevation, components, imagery and do/don't rules |
| Batching bound | 3-4 UUIDs per call. Full styles run ~10-15k characters each. Failed batches retry with fewer IDs |

- One primary direction gets selected from the retrieved references. Bounded details may be borrowed.
- For design-affecting use, pair with `sk-design-md-generator` for a measured Style Reference (extracted design tokens).
- Citations use each style's source `url`.

### Limits

- Run it only after a metadata shortlist, never speculatively over a whole result page.
- Strong references are never averaged into a generic middle.

### Source

| File | Type | Role |
|---|---|---|
| `tool-surface.md` | Document | The exactly-one-of ID union, batching bound, and result shape (Section 1) |
| `../../manual-testing-playbook/read-only/styles-funnel.md` | Playbook | Tries bounded batches and source-URL citation |
| `../../examples/funnel-styles-screens-flows.md` | Document | Worked Code Mode invocation |

### Related

- Domain overview: [Styles](#styles)

---

## Styles

Use this layer for visual direction from real shipped web pages: typography, color and token roles, layout, spacing, surfaces and elevation, components, imagery and do/don't rules. Styles are the official first stop for any visual task in the styles -> screens -> flows funnel. Both tools are read-only.

### How it works

- The layer has two tools: [refero_search_styles](#refero_search_styles) and [refero_get_style](#refero_get_style).
- `refero.refero_refero_search_styles({ query, page?, response_format? })` runs a semantic search over 3-5 angles. Each angle combines product, domain or audience with a concrete aesthetic direction.
- It returns `{ pagination, records[] }`. Each record carries the style UUID, title, source `url`, `preview_url`, platform and description.
- Shortlist on that metadata before any detail call.
- `refero.refero_refero_get_style({ style_id | style_ids, response_format? })` retrieves the full reference for exactly one of `style_id` (string UUID) or `style_ids` (string array).
- Full styles are large, roughly 10-15k characters each. Batches stay at 3-4 UUIDs, and a failed batch is retried with fewer IDs.
- One primary direction gets selected. Bounded details may be borrowed. Strong references are never averaged into a generic middle.
- For design-affecting use, pair with `sk-design-md-generator` for a measured Style Reference (extracted design tokens).
- Citations use the record's source `url`.

### Limits

- Coverage is web marketing/product pages only: landing, pricing, editorial and SaaS sites.
- There are no in-app dashboards, auth/settings screens or iOS style systems here. In-app and iOS material lives in the screens layer.

### Source

| File | Type | Role |
|---|---|---|
| `references/tool-surface.md` | Document | Style tool arguments, bounds, result shape, and the funnel role |
| `references/mcp-wiring.md` | Document | Doubled-prefix callable rule and the discovery-first contract |
| `manual-testing-playbook/read-only/styles-funnel.md` | Playbook | Tries the metadata-first styles funnel read-only with cited evidence |
| `.skilled/skills/mcp-tooling/mcp-refero/manual-testing-playbook/pairing/design-pairing.md` | Playbook | Scenario that names this feature |

### Related

- [Search styles](#refero_search_styles) for semantic style search with paginated UUID records
- [Get style detail](#refero_get_style) for full style retrieval, batched 3-4 UUIDs
- [Screens](#screens) covers the in-app and iOS patterns styles do not
- [Flows](#flows) covers multi-step journeys
