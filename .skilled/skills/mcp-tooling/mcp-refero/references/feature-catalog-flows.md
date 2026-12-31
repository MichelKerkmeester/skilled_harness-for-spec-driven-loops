---
title: "mcp-refero: FLOWS"
description: "Feature catalog for the FLOWS category of the mcp-refero skill."
version: 1.0.1.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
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
---

# mcp-refero: FLOWS

Search and retrieve multi-step journeys: ordered steps with per-step screen UUID, goal, action, system response, and `related_queries` for widening. Flow IDs are numeric, the only numeric layer.

| Feature | One-line description | Class | Canonical callable |
|---|---|---|---|
| [Search flows](#refero_search_flows) | Task/journey search with required platform; paginated summaries with **numeric** flow IDs | READ-ONLY | `refero.refero_refero_search_flows({ query, platform, page?, response_format? })` |
| [Get flow detail](#refero_get_flow) | Ordered steps for numeric flow ID(s) (exactly one of `flow_id` \| `flow_ids[]`) | READ-ONLY | `refero.refero_refero_get_flow({ flow_id \| flow_ids, response_format? })` |

See [Flows](#flows) for the numeric-ID rule and the sparse-flow reconstruction discipline.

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
| `../manual-testing-playbook/read-only/flow-detail.md` | The numeric-typing scenario exercising this tool |
| `../examples/funnel-styles-screens-flows.md` | Worked Code Mode invocation |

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
| `../manual-testing-playbook/read-only/flow-detail.md` | The numeric-typing and sparse-handling scenario exercising this tool |
| `../examples/funnel-styles-screens-flows.md` | Worked Code Mode invocation |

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
- [Screens](feature-catalog-screens.md#screens) covers the screens used to reconstruct sparse journeys
- [Styles](feature-catalog-styles.md#styles) covers visual direction, which flows never carry
