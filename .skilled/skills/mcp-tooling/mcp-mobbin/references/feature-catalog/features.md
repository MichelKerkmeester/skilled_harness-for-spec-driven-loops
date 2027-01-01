---
title: "mcp-mobbin: Features"
description: "What each feature of mcp-mobbin does and which files hold it."
trigger_phrases:
  - "apps"
  - "screens"
  - "flows"
  - "elements"
importance_tier: "normal"
contextType: "general"
version: 1.0.6.0
---

# mcp-mobbin: Features

[All features](feature-catalog.md) · [Apps](#apps) · [Screens](#screens) · [Flows](#flows) · [Elements](#elements)

---

## Apps

Use this to research how a named app, company or product category handles a design problem across real shipped screens. There is no `search_apps` tool. App research is a query intent over the single documented `search_screens` tool, compared through the `app_name` and `platform` fields of the returned metadata and the visible patterns in the inline images.

**Example:** `mobbin.mobbin_search_screens({ query, platform, limit? })`

### How it works

- Compose the query from the app, company or category and the comparison goal, for example `"banking apps onboarding identity verification"`.
- Add `platform: "ios"` or `"web"`, inferred from context. Ask when unclear.
- Start at `limit: 5`.
- The confirmed callable is `mobbin.mobbin_search_screens({ query, platform, limit? })` (2026-07-16 fixture). Re-confirm with `tool_info` per session.
- Compare the returned `screens[]` records through `app_name`, `platform`, structure and visible patterns. Correlate each inline image to its record by `index`.
- Cite every reference used by its `mobbin_url`. Report `failed[]` entries as partial success.
- Widening beyond ~15 results needs an explicit ask first.

Query shapes for common goals:

| Goal | Query shape | Example |
|---|---|---|
| Category comparison | `<category> apps <design problem>` | `"banking apps onboarding identity verification"` |
| Named-app study | `<app or company> <surface or state>` | `"Airbnb search results filtering"` |
| Cross-platform contrast | Same query, one call per `platform` value | `"subscription paywall"` on `ios`, then `web` |

### Limits

Traced to [the tool surface contract](../tool-surface.md).

- Rate limit (§3): 60 requests per 60 seconds per user. Comparison sweeps across many categories consume the window fast. On 429 honor `Retry-After`, then exponential backoff with jitter.
- Plan gating (§3): MCP requires Pro, Team, or Enterprise (Free excluded). Per-plan usage caps within eligible tiers are undocumented. Never claim a caps matrix.
- Auth (§3, via `mcp-wiring.md` §4): browser OAuth only. No API key exists to wire.
- Schema honesty (§1): the `deep` question is resolved (2026-07-16). `mode: "deep" | "standard"` is a real `search_screens` input. Preserve unknown response fields and never invent undeclared parameters.
- The capability is read-only. Multiple results are evidence for comparison, never a measured Style Reference. Extracting design tokens belongs to `sk-design-md-generator`.
- Results are evidence, never a chooser.

### Source

| File | Type | Role |
|---|---|---|
| `references/tool-surface.md` | Document | The single-tool contract, app-intent query design and the completeness boundary |
| `references/mcp-wiring.md` | Document | Callable naming and the discovery-first contract |
| `manual-testing-playbook/read-only/screens-search.md` | Playbook | Tries the search contract that app-intent queries run on |
| `manual-testing-playbook/pairing/design-pairing.md` | Playbook | Tries the pairing with sk-design-md-generator for a measured Style Reference |
| `.skilled/skills/mcp-tooling/mcp-mobbin/manual-testing-playbook/limits-access/rate-limit-backoff.md` | Playbook | Scenario that names this feature |

### Related

- [Screens](#screens) covers the underlying screen-search contract.
- [Flows](#flows) covers journey reconstruction across an app's screens.

---

## Screens

Research concrete UI patterns from real shipped apps: screen types, states and jobs, for both `ios` and `web` platforms. This is the home domain of the single documented tool, `search_screens`. Every other intent (apps, flows, elements) is a query design over it.

**Example:** `mobbin.mobbin_search_screens({ query, platform, limit? })`

### How it works

- The confirmed callable `mobbin.mobbin_search_screens({ query, platform, limit? })` takes a natural-language `query` derived from the user's actual words.
- `platform: "ios"|"web"` is required in practice. Infer it from context. Ask when unclear.
- `limit` defaults to 5, with ~15 as ceiling guidance. Ask before widening materially.
- The call returns `screens: [{ index, id, app_name, mobbin_url, image_url, platform }]`, a `failed[]` list and inline images in the same order as the metadata. `index` correlates image to record.

The official operating sequence:

1. Announce a short search plan.
2. Call in the same turn.
3. Visually inspect the returned references (content, structure, styling, interaction). Compare repeats and meaningful differences.
4. Answer from evidence tied to returned screens.

- Cite by `mobbin_url`. Report `failed[]` and missing images as partial success. Preserve unknown response fields untouched.

Query shapes for common goals:

| Goal | Query shape | Example |
|---|---|---|
| Screen type + state | `<platform-context> <screen> <state>` | `"iOS subscription cancellation confirmation"` |
| Job-to-be-done | `<surface> <job>` | `"web empty-state dashboard"` |
| Smoke check | Any concrete screen phrase at `limit: 1` | `"onboarding"` with `limit: 1` |

### Limits

Traced to [the tool surface contract](../tool-surface.md).

- Rate limit (§3): 60 requests per 60 seconds per user. On 429 honor `Retry-After`, then exponential backoff with jitter. Never invent finer burst contracts.
- Plan gating (§3): MCP requires Pro, Team, or Enterprise (Free excluded). Exact denial semantics are UNVERIFIED. Relay the provider's message verbatim.
- Context pressure (§1 hard constraints): each screen carries an inline image. Keep `limit` at 5 and widen only after asking.
- The live-declared result schema (2026-07-16 fixture) is `{ query, screens[{id, app_name, mobbin_url, image_url, platform}] }`. No detail or image-download tool exists. No live search response is recorded yet.
- The formerly disputed `deep` parameter is confirmed as the client-settable `mode` input (`"deep" | "standard" | "fast"`), alongside `limit`, `exclude_screen_ids` and `image_format`. Invent no parameters and strip no unknown fields.
- The capability is read-only.

### Source

| File | Type | Role |
|---|---|---|
| `references/tool-surface.md` | Document | Inputs, response shape, inline-image ordering and the resolved `deep` mode |
| `references/mcp-wiring.md` | Document | Callable naming and the discovery-first contract |
| `manual-testing-playbook/read-only/screens-search.md` | Playbook | Tries the screen-search contract and citation discipline |
| `manual-testing-playbook/pairing/design-pairing.md` | Playbook | Tries the pairing with sk-design-md-generator for a measured Style Reference |
| `.skilled/skills/mcp-tooling/mcp-mobbin/manual-testing-playbook/read-only/platform-filter.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/mcp-tooling/mcp-mobbin/manual-testing-playbook/discovery-setup/discovery-first.md` | Playbook | Scenario that names this feature |

### Related

- [Apps](#apps) covers category comparison over the same tool.
- [Elements](#elements) covers component-in-context analysis within returned screens.

---

## Flows

Research multi-step journeys as they ship in real apps: onboarding progressions, recovery paths and checkout journeys. Live discovery on 2026-07-16 found a dedicated `search_flows` tool, which supersedes the research baseline (`../../references/discovery-fixture-2026-07-16.json`). `search_screens` remains available for screens-level journey queries.

**Example:** `mobbin.mobbin_search_flows({ query, platform, limit?, page? })`

### How it works

- Compose the query as one user journey, for example `"onboarding with personalization steps"` or `"forgot-password recovery"`, plus the platform (`"ios"` or `"web"`, inferred or asked), with a low `limit`.
- The confirmed callable is `mobbin.mobbin_search_flows({ query, platform, limit?, page? })` (registry name `mobbin.mobbin.search_flows`, TS callable `mobbin.mobbin_search_flows(...)`, 2026-07-16 fixture). Re-confirm with `tool_info` per session. `page` max 20.
- The response is flow objects with `name`, `actions[]`, `screen_count` and ordered per-screen previews (`screens[].position`).
- Use the returned `position` ordering as retrieved fact. Label any interpolation beyond it (skipped screens, inferred intermediate states) explicitly as inference.
- For screens-level queries, `mobbin.mobbin_search_screens({ query, platform, limit? })` still applies with the old reconstruction-as-inference discipline.
- Cite every flow and screen used by its `mobbin_url`. Report missing images as partial success.
- Pair `sk-design-md-generator` for a measured Style Reference of extracted design tokens.

Query shapes for common goals:

| Goal | Query shape | Example |
|---|---|---|
| Journey overview | `<journey> progression` | `"first-run onboarding progression"` |
| Target step | `<journey> <step>` | `"checkout payment method selection"` |
| Recovery path | `<failure> recovery` | `"forgot-password recovery"` on `web` |

### Limits

Traced to [the tool surface contract](../tool-surface.md).

- Rate limit (§3): 60 requests per 60 seconds per user. Reconstructing a journey often takes several queries, so budget the window. On 429 honor `Retry-After`, then exponential backoff with jitter.
- Plan gating (§3): MCP requires Pro, Team, or Enterprise (Free excluded). Entitlement denials are relayed verbatim, never guessed.
- Flow tool exists (§1 completeness boundary, updated 2026-07-16): `search_flows` is live-discovered. Sequence claims beyond its returned ordering stay labeled inference. No other flow-family tools may be invented.
- Schema honesty (§1): the `deep` conflict is resolved (a `mode` input on `search_screens`). No invented parameters on any tool.
- The capability is read-only. Anything beyond the tool's returned ordering is inference and is always labeled as such.

### Source

| File | Type | Role |
|---|---|---|
| `references/tool-surface.md` | Document | The flow-intent workflow and the reconstruction-as-inference rule |
| `references/mcp-wiring.md` | Document | Callable naming and the discovery-first contract |
| `manual-testing-playbook/read-only/flow-intent.md` | Playbook | Tries flow-intent search with labeled reconstruction |
| `manual-testing-playbook/pairing/design-pairing.md` | Playbook | Tries the pairing with sk-design-md-generator for a measured Style Reference |

### Related

- [Screens](#screens) covers the underlying screen-search contract flows reconstruct from.
- [Apps](#apps) covers comparing the same journey across apps.

---

## Elements

Research how real apps handle a specific UI element in a specific context or state: bottom sheets, inline validation, confirmation dialogs and tab bars. There is no `search_elements` or element-detail tool. Element research is a query intent over the single documented `search_screens` tool, analyzed within the returned screens.

**Example:** `mobbin.mobbin_search_screens({ query, platform, limit? })`

### How it works

- Compose the query from the component plus its context and state, for example `"bottom-sheet destructive confirmation"` or `"inline validation on signup"`, plus the platform (`ios` or `web`, inferred or asked), starting at `limit: 5`.
- The confirmed callable is `mobbin.mobbin_search_screens({ query, platform, limit? })` (2026-07-16 fixture). Re-confirm with `tool_info` per session.
- Analyze the element's behavior within the returned screens: placement, states, hierarchy and interaction cues visible in the inline images.
- Compare across the `screens[]` records by `index` and `app_name`.
- Cite every screen used by its `mobbin_url`. Report `failed[]` and missing images as partial success.
- Pair `sk-design-md-generator` for a measured Style Reference of extracted design tokens. Element evidence informs it. It is not itself a measured token set.

Query shapes for common goals:

| Goal | Query shape | Example |
|---|---|---|
| Component + context | `<component> <context>` | `"bottom-sheet destructive confirmation"` |
| Component + state | `<component> <state> on <surface>` | `"inline validation on signup"` |
| Behavior comparison | `<component>` compared across `app_name` values in one result set | `"tab bar"` at `limit: 5` |

### Limits

Traced to [the tool surface contract](../tool-surface.md).

- Rate limit (§3): 60 requests per 60 seconds per user. On 429 honor `Retry-After`, then exponential backoff with jitter.
- Plan gating (§3): MCP requires Pro, Team, or Enterprise (Free excluded). No per-tool tier gates may be invented.
- No detail tool (§1 completeness boundary): `search_elements` and element-detail tools do not exist. Behavior is observed in returned screens only.
- Schema honesty (§1): the `deep` conflict is resolved (a `mode` input on `search_screens`, 2026-07-16 fixture). Unknown response fields are preserved untouched.
- The capability is read-only. Element behavior is observed in the returned evidence, never fetched from an invented detail tool.

### Source

| File | Type | Role |
|---|---|---|
| `references/tool-surface.md` | Document | The element-intent workflow and the no-fabricated-tools boundary |
| `references/mcp-wiring.md` | Document | Callable naming and the discovery-first contract |
| `manual-testing-playbook/read-only/screens-search.md` | Playbook | Tries the search contract that element-intent queries run on |
| `manual-testing-playbook/pairing/design-pairing.md` | Playbook | Tries the pairing with sk-design-md-generator for a measured Style Reference |

### Related

- [Screens](#screens) covers the underlying screen-search contract.
- [Flows](#flows) covers element behavior across a journey's steps.
