---
title: "mcp-mobbin: Feature Catalog"
description: "Unified capability inventory for the mcp-mobbin transport: the single documented read tool search_screens and the four query-intent research domains (apps, screens, flows, elements) it serves, each with the confirmed Code Mode callable, documented inputs, and read-only classification."
last_updated: "2026-07-16"
version: 1.0.4.0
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

This document is the canonical capability inventory for the `mcp-mobbin` skill. The root catalog acts as the system-level directory: it names the three live-discovered tools (2026-07-16 fixture), maps the research intents onto them, and tags every capability read-only, since the entire live-listed provider surface is read-only. The skill searches Mobbin's library of real app UI screenshots through the registered `mobbin` Code Mode manual as design-research evidence, with `sk-design-md-generator` as the measured-extraction companion (a live site's real CSS to a Style Reference of extracted design tokens) for any measured-reference pairing.

> **Naming status (read first).** The Code Mode callables are **CONFIRMED by live pre-auth discovery 2026-07-16** ([`discovery-fixture-2026-07-16.json`](../discovery-fixture-2026-07-16.json)): dotted discovery names `mobbin.mobbin.{search_screens,search_flows,search_sections}`, TS callables `mobbin.mobbin_search_screens(...)` etc. The `mobbin` manual **is registered**; an authenticated call passed on 2026-12-16 ([run report](../../../../mcp-code-mode/manual-testing-playbook/z_benchmark/reports/2026-12-16--manual-testing-playbook--manual-inventory-final/README.md)). A per-session `tool_info` confirmation still precedes first use, and the packet fails closed on drift.

> **Verification note.** Live discovery (2026-07-16) lists **three read-only tools**, superseding the one-tool documented contract from the official `mobbin/skills` repository. Live calls require a paid account (Pro, Team, or Enterprise; Free has no MCP access) and completed browser OAuth — there is no API key. Declared input/output schemas are in the fixture; no live search response is recorded yet — verify any argument or result field with `tool_info` before relying on it, and preserve unknown response fields, never strip them.

## OVERVIEW

Use this catalog as the inventory for the `mcp-mobbin` surface. The numbered sections below group the four research intents so readers can move from a top-level summary into per-domain detail without losing the read-only, single-tool context.

The capability surface has one hard prerequisite and three live tools. Everything depends on **access**: the hosted endpoint requires browser OAuth for CALLS (HTTP 401 otherwise; no API key exists) on a paid plan, bridged by the registered `mobbin` manual (`npx -y mcp-remote`, empty env), and rate-limited to 60 requests per 60 seconds per user. Live pre-auth discovery (2026-07-16 fixture) lists **three read-only tools**: `search_screens` (`query`, `platform` `"ios"`|`"web"`, `mode` `"deep"`|`"standard"`|`"fast"`, `limit`, `exclude_screen_ids`, `image_format`) serving the app/screen/element intents, plus `search_flows` (journey research with ordered per-screen previews) and `search_sections` (website-section research). Declared `search_screens` output: `{ query, screens[{id, app_name, mobbin_url, image_url, platform}] }`; the research-documented `index`/`failed[]` fields are absent from the declared schema — verify on first authenticated call.

A note on what stays out of scope. This skill is the retrieval transport, not measured extraction: a Style Reference DESIGN.md of real, extracted design tokens belongs to `sk-design-md-generator`. The transport never mutates this workspace (`mutatesWorkspace: false`; Write/Edit/Task forbidden), never edits or re-adds the registered `mobbin` manual (operator-owned), never touches auth state, and never invents tools beyond the live-discovered inventory. The formerly disputed `deep` parameter is resolved (2026-07-16): it is a real client-settable `mode` value on `search_screens`.

### Capability class

Every capability below is READ-ONLY against both this workspace and the provider's documented surface. The only writes anywhere in the workflow are the provider-side rate-limit consumption and the operator-owned auth state that `mcp-remote` maintains outside this repo. The official skill's optional evidence-board writer is excluded from this transport. If live discovery ever returns a mutation-capable tool, it is refused — the read-only guarantee is an authorization boundary.

### Capability areas

| Capability area | Intent role | Key constraint |
|---|---|---|
| Apps | Category/company comparison across returned screens | Compare `app_name`/platform/patterns; results are evidence, never a chooser |
| Screens | Concrete UI patterns, states, components | Name the screen/state/job; start at `limit: 5`; cite `mobbin_url` |
| Flows | Journey research via the dedicated `search_flows` tool (live-discovered 2026-07-16) | Ordered per-screen previews (`position`) returned; anything beyond the returned ordering is labeled inference |
| Elements | Component behavior in context | Analyze within returned screens; no element-detail tool exists |
| Sections | Website-section research via `search_sections` (live-discovered 2026-07-16) | One section per query; results carry `site_name` |

## APPS

Category and company research: name the app, company, or category plus the comparison goal, then compare `app_name`, platform, structure, and visible patterns across the returned screens.

| Feature | One-line description | Class | Canonical callable (CONFIRMED 2026-07-16) |
|---|---|---|---|
| App-intent screen search | Category/company query over the screen library, compared through `app_name` and visible patterns | READ-ONLY | `mobbin.mobbin_search_screens({ query, platform, limit? })` |

See [Apps](#apps-1) for query design and the evidence-not-chooser rule.

### Apps

App and category research through Mobbin's single search_screens tool: name the app, company, or category plus the comparison goal, then compare app_name, platform, and visible patterns across returned screens, read-only.

**Apps (app-intent queries over search_screens)**

App and category research through Mobbin's single search_screens tool: name the app, company, or category plus the comparison goal, then compare app_name, platform, and visible patterns across returned screens, read-only.

Carries app- and category-level research: how a named app, company, or product category handles a design problem, compared across real shipped screens. There is **no `search_apps` tool** — app research is a query intent over the single documented `search_screens` tool, compared through the `app_name` and `platform` fields of the returned metadata and the visible patterns in the inline images.

The capability is READ-ONLY. Multiple results are evidence for comparison, never a measured Style Reference: extracting design tokens belongs to `sk-design-md-generator`.

#### How It Works

Compose the query from the app/company/category and the comparison goal — for example `"banking apps onboarding identity verification"` — plus `platform: "ios"` or `"web"` inferred from context (ask when unclear), starting at `limit: 5`. The confirmed callable is `mobbin.mobbin_search_screens({ query, platform, limit? })` (2026-07-16 fixture, re-confirm with `tool_info` per session). Compare the returned `screens[]` records through `app_name`, `platform`, structure, and visible patterns; correlate each inline image to its record by `index`; cite every reference used by its `mobbin_url`; and report `failed[]` entries as partial success. Widening beyond ~15 results needs an explicit ask first.

##### Query-intent recipes

| Goal | Query shape | Example |
|---|---|---|
| Category comparison | `<category> apps <design problem>` | `"banking apps onboarding identity verification"` |
| Named-app study | `<app or company> <surface or state>` | `"Airbnb search results filtering"` |
| Cross-platform contrast | Same query, one call per `platform` value | `"subscription paywall"` on `ios`, then `web` |

##### Cross-cutting constraints (traced to [`tool-surface.md`](../tool-surface.md))

- **Rate limit** (§3): 60 requests per 60 seconds per user — comparison sweeps across many categories consume the window fast; on 429 honor `Retry-After`, then exponential backoff with jitter.
- **Plan gating** (§3): MCP requires Pro, Team, or Enterprise (Free excluded); per-plan usage caps within eligible tiers are undocumented — never claim a caps matrix.
- **Auth** (§3, via `mcp-wiring.md` §4): browser OAuth only; no API key exists to wire.
- **Schema honesty** (§1): the `deep` question is resolved (2026-07-16) — `mode: "deep" | "standard"` is a real `search_screens` input; preserve unknown response fields and never invent undeclared parameters.

#### Implementation

| File | Layer | Role |
|---|---|---|
| `references/tool-surface.md` | Shared | The single-tool contract, app-intent query design, and the completeness boundary |
| `references/mcp-wiring.md` | Shared | Callable naming and the discovery-first contract |

#### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/read-only/screens-search.md` | Manual playbook | The search contract app-intent queries run on |
| `manual-testing-playbook/pairing/design-pairing.md` | Manual playbook | App evidence pairs with sk-design-md-generator for a measured Style Reference |

#### Related

- [Screens](#screens-1) covers the underlying screen-search contract
- [Flows](#flows-1) covers journey reconstruction across an app's screens

## SCREENS

Concrete UI-pattern research: name the screen type, state, or job and the platform, inspect the returned metadata and inline images, and cite every used reference by `mobbin_url`.

| Feature | One-line description | Class | Canonical callable (CONFIRMED 2026-07-16) |
|---|---|---|---|
| Screen-intent search | Literal screen/state/job query; ordered `screens[]` metadata + inline images + `failed[]` | READ-ONLY | `mobbin.mobbin_search_screens({ query, platform, limit? })` |

See [Screens](#screens-1) for the input contract, response shape, and context discipline.

### Screens

Concrete screen research through Mobbin's search_screens tool: name the screen type, state, or job plus platform, inspect ordered screens[] metadata and inline images, cite mobbin_url, report failed[] honestly, read-only.

**Screens (search_screens, the documented tool)**

Concrete screen research through Mobbin's search_screens tool: name the screen type, state, or job plus platform, inspect ordered screens[] metadata and inline images, cite mobbin_url, report failed[] honestly, read-only.

Carries concrete UI-pattern research from real shipped apps: screen types, states, and jobs ("iOS subscription cancellation confirmation", "web empty-state dashboard"), for both `ios` and `web` platforms. This is the home domain of the **single documented tool** — every other intent (apps, flows, elements) is a query design over it.

The capability is READ-ONLY. The live-declared result schema (2026-07-16 fixture) is `{ query, screens[{id, app_name, mobbin_url, image_url, platform}] }`; no detail or image-download tool exists. The formerly disputed `deep` parameter is confirmed as the client-settable `mode` input (`"deep" | "standard" | "fast"`), alongside `limit`, `exclude_screen_ids`, and `image_format`; no live search response is recorded yet.

#### How It Works

The confirmed callable `mobbin.mobbin_search_screens({ query, platform, limit? })` takes a natural-language `query` derived from the user's actual words, the required-in-practice `platform: "ios"|"web"` (infer from context; unclear -> ask), and `limit` defaulting to 5 (~15 ceiling guidance; ask before widening materially). It returns `screens: [{ index, id, app_name, mobbin_url, image_url, platform }]`, a `failed[]` list, and inline images in the same order as the metadata — `index` correlates image to record. Follow the official operating sequence: announce a short search plan, call in the same turn, visually inspect the returned references (content, structure, styling, interaction; compare repeats and meaningful differences), and answer from evidence tied to returned screens. Cite by `mobbin_url`; report `failed[]` and missing images as partial success; preserve unknown response fields untouched.

##### Query-intent recipes

| Goal | Query shape | Example |
|---|---|---|
| Screen type + state | `<platform-context> <screen> <state>` | `"iOS subscription cancellation confirmation"` |
| Job-to-be-done | `<surface> <job>` | `"web empty-state dashboard"` |
| Smoke check | Any concrete screen phrase at `limit: 1` | `"onboarding"` with `limit: 1` |

##### Cross-cutting constraints (traced to [`tool-surface.md`](../tool-surface.md))

- **Rate limit** (§3): 60 requests per 60 seconds per user; on 429 honor `Retry-After`, then exponential backoff with jitter — never invent finer burst contracts.
- **Plan gating** (§3): MCP requires Pro, Team, or Enterprise (Free excluded; exact denial semantics UNVERIFIED — relay the provider's message verbatim).
- **Context pressure** (§1 hard constraints): each screen carries an inline image; keep `limit` at 5 and widen only after asking.
- **Schema honesty** (§1): the `deep` conflict is resolved (a `mode` input, 2026-07-16 fixture); no invented parameters, no stripped unknown fields.

#### Implementation

| File | Layer | Role |
|---|---|---|
| `references/tool-surface.md` | Shared | Inputs, response shape, inline-image ordering, and the resolved `deep` mode |
| `references/mcp-wiring.md` | Shared | Callable naming and the discovery-first contract |

#### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/read-only/screens-search.md` | Manual playbook | The screen-search contract and citation discipline |
| `manual-testing-playbook/pairing/design-pairing.md` | Manual playbook | Screen evidence pairs with sk-design-md-generator for a measured Style Reference |

#### Related

- [Apps](#apps-1) covers category comparison over the same tool
- [Elements](#elements-1) covers component-in-context analysis within returned screens

## FLOWS

Journey research: `search_flows` (live-discovered 2026-07-16) returns flow objects with ordered per-screen previews (`screens[].position`), `actions[]`, and `screen_count` — superseding the old screens-only reconstruction guidance. Label anything beyond the returned ordering as inference.

| Feature | One-line description | Class | Canonical callable (CONFIRMED 2026-07-16) |
|---|---|---|---|
| Flow search | One-journey query; ordered flow objects with per-screen previews and pagination (`page` max 20) | READ-ONLY | `mobbin.mobbin_search_flows({ query, platform, limit?, page? })` |
| Flow-intent screen search | Journey/step query over screens when a flow object is not needed | READ-ONLY | `mobbin.mobbin_search_screens({ query, platform, limit? })` |

See [Flows](#flows-1) for the reconstruction-as-inference rule.

### Flows

Journey research through Mobbin's live-discovered search_flows tool (2026-07-16), with search_screens as the screens-level fallback: describe one journey, use the returned ordered per-screen previews, and label anything beyond the returned ordering as inference, read-only.

**Flows (flow-intent queries over search_screens)**

Journey research through Mobbin's live-discovered search_flows tool (2026-07-16), with search_screens as the screens-level fallback: describe one journey, use the returned ordered per-screen previews, and label anything beyond the returned ordering as inference, read-only.

Carries multi-step journey research: onboarding progressions, recovery paths, checkout journeys, and other flows as they ship in real apps. **Live discovery on 2026-07-16 supersedes the research baseline** (`../../references/discovery-fixture-2026-07-16.json`): a dedicated **`search_flows` tool exists** — registry name `mobbin.mobbin.search_flows`, TS callable `mobbin.mobbin_search_flows(...)` — returning flow objects with `name`, `actions[]`, `screen_count`, and ordered per-screen previews (`screens[].position`). `search_screens` remains available for screens-level journey queries.

The capability is READ-ONLY, with one hard honesty rule: anything beyond the tool's returned ordering is inference, and it is always labeled as such.

#### How It Works

Compose the query as one user journey — for example `"onboarding with personalization steps"` or `"forgot-password recovery"` — plus the platform (`"ios"`|`"web"`, inferred or asked), with a low `limit`. The confirmed callable is `mobbin.mobbin_search_flows({ query, platform, limit?, page? })` (2026-07-16 fixture; re-confirm with `tool_info` per session; `page` max 20). The response is flow objects with ordered per-screen previews — use the returned `position` ordering as retrieved fact, and label any interpolation beyond it (skipped screens, inferred intermediate states) explicitly as inference. For screens-level queries, `mobbin.mobbin_search_screens({ query, platform, limit? })` still applies with the old reconstruction-as-inference discipline. Cite every flow and screen used by its `mobbin_url`, report missing images as partial success, and pair `sk-design-md-generator` for a measured Style Reference of extracted design tokens.

##### Query-intent recipes

| Goal | Query shape | Example |
|---|---|---|
| Journey overview | `<journey> progression` | `"first-run onboarding progression"` |
| Target step | `<journey> <step>` | `"checkout payment method selection"` |
| Recovery path | `<failure> recovery` | `"forgot-password recovery"` on `web` |

##### Cross-cutting constraints (traced to [`tool-surface.md`](../tool-surface.md))

- **Rate limit** (§3): 60 requests per 60 seconds per user — reconstructing a journey often takes several queries; budget the window, and on 429 honor `Retry-After`, then exponential backoff with jitter.
- **Plan gating** (§3): MCP requires Pro, Team, or Enterprise (Free excluded); entitlement denials are relayed verbatim, never guessed.
- **Flow tool exists** (§1 completeness boundary, updated 2026-07-16): `search_flows` is live-discovered; sequence claims beyond its returned ordering stay labeled inference. No other flow-family tools may be invented.
- **Schema honesty** (§1): the `deep` conflict is resolved (a `mode` input on `search_screens`); no invented parameters on any tool.

#### Implementation

| File | Layer | Role |
|---|---|---|
| `references/tool-surface.md` | Shared | The flow-intent workflow and the reconstruction-as-inference rule |
| `references/mcp-wiring.md` | Shared | Callable naming and the discovery-first contract |

#### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/read-only/flow-intent.md` | Manual playbook | Flow-intent search with labeled reconstruction |
| `manual-testing-playbook/pairing/design-pairing.md` | Manual playbook | Flow evidence pairs with sk-design-md-generator for a measured Style Reference |

#### Related

- [Screens](#screens-1) covers the underlying screen-search contract flows reconstruct from
- [Apps](#apps-1) covers comparing the same journey across apps

## ELEMENTS

Component-in-context research: name the component plus its context or state, and analyze element behavior within the returned screens; no element-detail tool exists to call.

| Feature | One-line description | Class | Canonical callable (CONFIRMED 2026-07-16) |
|---|---|---|---|
| Element-intent screen search | Component+context/state query; behavior analyzed within returned screens | READ-ONLY | `mobbin.mobbin_search_screens({ query, platform, limit? })` |

See [Elements](#elements-1) for query design and the no-fabricated-tools boundary.

### Elements

Component-in-context research through Mobbin's search_screens tool: name the component plus its context or state, analyze element behavior within returned screens, and never fabricate an element-detail tool, read-only.

**Elements (element-intent queries over search_screens)**

Component-in-context research through Mobbin's search_screens tool: name the component plus its context or state, analyze element behavior within returned screens, and never fabricate an element-detail tool, read-only.

Carries component-level research: how real apps handle a specific UI element in a specific context or state — bottom sheets, inline validation, confirmation dialogs, tab bars. There is **no `search_elements` or element-detail tool** — element research is a query intent over the single documented `search_screens` tool, analyzed within the returned screens.

The capability is READ-ONLY, with a hard fabrication boundary: element behavior is observed in the returned evidence, never fetched from an invented detail tool.

#### How It Works

Compose the query from the component plus its context and state — for example `"bottom-sheet destructive confirmation"` or `"inline validation on signup"` — plus the platform (`ios`|`web`, inferred or asked), starting at `limit: 5`. The confirmed callable is `mobbin.mobbin_search_screens({ query, platform, limit? })` (2026-07-16 fixture, re-confirm with `tool_info` per session). Analyze the element's behavior within the returned screens: placement, states, hierarchy, interaction cues visible in the inline images, compared across the `screens[]` records by `index` and `app_name`. Cite every screen used by its `mobbin_url`, report `failed[]` and missing images as partial success, and pair `sk-design-md-generator` for a measured Style Reference of extracted design tokens — element evidence informs it, it is not itself a measured token set.

##### Query-intent recipes

| Goal | Query shape | Example |
|---|---|---|
| Component + context | `<component> <context>` | `"bottom-sheet destructive confirmation"` |
| Component + state | `<component> <state> on <surface>` | `"inline validation on signup"` |
| Behavior comparison | `<component>` compared across `app_name` values in one result set | `"tab bar"` at `limit: 5` |

##### Cross-cutting constraints (traced to [`tool-surface.md`](../tool-surface.md))

- **Rate limit** (§3): 60 requests per 60 seconds per user; on 429 honor `Retry-After`, then exponential backoff with jitter.
- **Plan gating** (§3): MCP requires Pro, Team, or Enterprise (Free excluded); no per-tool tier gates may be invented.
- **No detail tool** (§1 completeness boundary): `search_elements` and element-detail tools do not exist; behavior is observed in returned screens only.
- **Schema honesty** (§1): the `deep` conflict is resolved (a `mode` input on `search_screens`, 2026-07-16 fixture); unknown response fields are preserved untouched.

#### Implementation

| File | Layer | Role |
|---|---|---|
| `references/tool-surface.md` | Shared | The element-intent workflow and the no-fabricated-tools boundary |
| `references/mcp-wiring.md` | Shared | Callable naming and the discovery-first contract |

#### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/read-only/screens-search.md` | Manual playbook | The search contract element-intent queries run on |
| `manual-testing-playbook/pairing/design-pairing.md` | Manual playbook | Element evidence pairs with sk-design-md-generator for a measured Style Reference |

#### Related

- [Screens](#screens-1) covers the underlying screen-search contract
- [Flows](#flows-1) covers element behavior across a journey's steps

## 6. CAPABILITY COUNT SUMMARY

Each capability area maps to exactly one feature.

| Section | Area | Tools involved | Feature |
|---|---|---|---|
| 2 | Apps | 1 (`search_screens`) | [Apps](#apps-1) |
| 3 | Screens | 1 (`search_screens`) | [Screens](#screens-1) |
| 4 | Flows | 2 (`search_flows`, `search_screens`) | [Flows](#flows-1) |
| 5 | Elements | 1 (`search_screens`) | [Elements](#elements-1) |
| **Total** | **4 intent areas** | **3 live tools** (`search_sections` noted in the areas table pending a dedicated leaf) | **4 features** |

> The live-listed surface (2026-07-16 fixture) is exactly `search_screens`, `search_flows`, and `search_sections` — all read-only. There are still no `search_apps`, `search_elements`, detail, or image-download tools, and none may be invented. Keep the features in sync as the provider surface evolves, treat any live drift from the fixture three-tool baseline as a fail-closed escalation, and refuse any mutation-capable tool that discovery ever returns.
