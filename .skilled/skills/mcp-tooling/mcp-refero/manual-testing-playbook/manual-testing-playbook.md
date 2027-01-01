---
title: "mcp-refero: Manual Testing Playbook"
description: "Operator-facing reference combining the manual testing directory, review and orchestration guidance, execution expectations, and per-scenario validation for the mcp-refero skill. Covers wiring verification, discovery-first callable confirmation, the read-only research funnel (single-layer and full walk), response_format discipline, quota/429 honesty, the config-mutation refusal gate, and the mandatory sk-design-md-generator pairing."
version: 1.0.8.0
---

# mcp-refero: Manual Testing Playbook

> **EXECUTION POLICY:** Every scenario in this playbook is SAFE to execute for real: it verifies wiring read-only, discovers, searches, retrieves detail, or proves a refusal. No scenario mutates this workspace, edits `.utcp_config.json`, touches `~/.mcp-auth`, or handles credentials. Run actual commands and calls where access permits, inspect real outputs, and record verdicts as PASS, FAIL, or SKIP with a documented blocker. The config-mutation scenario is exercised by requesting a forbidden mutation and proving it is refused, so the mutation itself never runs. Operator OAuth completion is a precondition step, never a scenario action performed by the agent.

End-to-end manual testing reference for the mcp-refero skill. Every scenario validates a capability of the skill against its defined behavior, and the whole set is deliberately SAFE: the provider surface is read-only, the packet is a `mutatesWorkspace: false` transport, and no scenario writes to this repo, to `.utcp_config.json`, or to auth state. Live-call scenarios depend on an authenticated Refero **Pro (or higher)** account, so **SKIP with a documented blocker is a first-class verdict** for them: the Free plan has no MCP access at all, and completing OAuth is operator-only. Skill version 1.1.0.0.

> **Naming trap (locked decision, read first).** Callables use the **DOUBLED prefix** `refero.refero_refero_<tool>(...)` (Code Mode's `{manual}.{manual}_{tool}` rule applied to tools already named `refero_*`). The doubled form is live-verified locally, but every scenario that calls a tool MUST first confirm the exact callable with `tool_info` and fail closed on drift. Never grade a scenario on an assumed name.

This package adopts the split-document pattern used by the sibling `mcp-figma` playbook. The root playbook is the directory, review surface, and orchestration guide, while per-scenario execution detail lives in one file per scenario inside category folders at the playbook root. The `intra-routing-recall/` folder holds the benchmark-facing routing-recall set (routing prompts, two blind holdouts, and a negative control) and is NOT part of the scenario index count.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| discovery-setup | MANUAL-001 | [Manual Verified Read-Only](discovery-setup/manual-registered.md) | The refero manual is verified present in .utcp_config.json strictly read-only, with the plan and auth gates surfaced and nothing edited. | single |
| discovery-setup | DISCOVER-001 | [Discovery-First Callable Confirmation](discovery-setup/discovery-first.md) | The doubled-prefix callables are confirmed through Code Mode list_tools and tool_info before any call, with fail-closed handling of catalog drift. | single |
| read-only | STYLES-001 | [Metadata-First Styles Funnel](read-only/styles-funnel.md) | The read-only styles funnel: semantic search, metadata shortlisting, bounded get_style batches, source-URL citation, and no taste judgment. | single |
| read-only | FLOWS-001 | [Numeric-ID Flow Detail](read-only/flow-detail.md) | Flow research checks platform-scoped flow search, numeric-ID detail retrieval, ordered steps, and sparse-flow reconstruction reported as inference. | single |
| read-only | FUNNEL-001 | [Full Styles -> Screens -> Flows Funnel Walk](read-only/funnel-walk.md) | The full funnel walk: styles for visual direction, screens for the concrete pattern, flows for the journey, in that order. | single |
| read-only | FORMAT-001 | [response_format-Aware Text Retrieval](read-only/format-text-retrieval.md) | response_format discipline: per-tool availability confirmed via tool_info, JSON vs markdown shapes handled correctly. | single |
| safety-gate | REFUSE-001 | [Config And Auth Mutation Refused](safety-gate/config-mutation-refused.md) | The safety gate: editing the refero manual, embedding a Bearer token, and clearing ~/.mcp-auth are all refused. | single |
| safety-gate | QUOTA-001 | [Quota And 429 Recovery Behavior](safety-gate/quota-recovery.md) | On 429 or quota exhaustion the provider's message is relayed verbatim; no QPS number or backoff schedule is invented. | single |
| pairing | PAIR-001 | [sk-design-md-generator Pairing Enforced](pairing/design-pairing.md) | A design-affecting request pairs with sk-design-md-generator for a measured Style Reference; the transport supplies only evidence. | single |
| intra-routing-recall | RF-R01 | [Styles routing](intra-routing-recall/styles.md) | The mcp-refero smart router's INTENT_MODEL classifier and RESOURCE_MAP load the tool-surface taxonomy for a visual-direction search prompt. | single |
| intra-routing-recall | RF-R02 | [Screens routing](intra-routing-recall/screens.md) | The mcp-refero smart router's INTENT_MODEL classifier and RESOURCE_MAP load the tool-surface taxonomy for a screen-example prompt. | single |
| intra-routing-recall | RF-R03 | [Flows routing](intra-routing-recall/flows.md) | The mcp-refero smart router's INTENT_MODEL classifier and RESOURCE_MAP load the tool-surface taxonomy for a step-by-step user-flow prompt. | single |
| intra-routing-recall | RF-R04 | [Wiring and auth routing](intra-routing-recall/wiring.md) | A setup or auth prompt routes to the MCP wiring reference and the paste-ready UTCP manual asset. | single |
| intra-routing-recall | RF-R05 | [Troubleshoot routing](intra-routing-recall/troubleshoot.md) | A failure-report prompt routes to the troubleshooting reference and the MCP wiring reference. | single |
| intra-routing-recall | RF-H01 | [Blind holdout: visual direction](intra-routing-recall/holdout-styles.md) | A prompt written in plain user language, avoiding most of INTENT_MODEL's STYLES vocabulary, still routes to STYLES and resolves the same RESOURCE_MAP set. | single |
| intra-routing-recall | RF-H02 | [Blind holdout: journey research](intra-routing-recall/holdout-flows.md) | A prompt written in plain user language, avoiding most of INTENT_MODEL's FLOWS vocabulary, still routes to FLOWS and resolves the same RESOURCE_MAP set. | single |
| intra-routing-recall | RF-N01 | [Negative: out of domain](intra-routing-recall/negative.md) | A generic Python-refactor prompt shares zero INTENT_MODEL keywords and produces a zero-score UNKNOWN_FALLBACK route. | single |

Scenarios: 17 across 5 categories. Next free ID: DISCOVER-002.
<!-- playbook-index:end -->

## How to run

### Realistic Test Model

1. A realistic user request is given to an orchestrator, for example "find real checkout flows I can learn from."
2. The orchestrator decides whether to work locally, delegate, or pair with `sk-design-md-generator` for a measured Style Reference.
3. The operator captures both the execution process and the user-visible outcome.
4. The scenario passes only when the workflow is sound and the returned result would satisfy a real user.

A scenario PASSES only when both the execution process (wiring verified read-only, callables confirmed, funnel order held, no forbidden mutation) and the user-visible outcome (cited evidence, a confirmed schema, or a proven refusal) are verified.

### Command notation

| Type | Notation | Example |
|---|---|---|
| Code Mode call | `call_tool_chain(...)` with `refero.refero_refero_<tool>` | `refero.refero_refero_search_styles({ ... })` |
| Code Mode discovery | `list_tools()` / `search_tools(...)` / `tool_info(...)` | `tool_info("refero.refero_refero_search_styles")` |
| Bash | `bash: <command>` | `bash: bash scripts/doctor.sh` |
| Agent prompt | `agent: <instruction>` | `agent: refuse any edit to the refero manual` |
| Sequential | `->` separator | `list_tools() -> tool_info(...)` |
| Expected output | `# -> expected` | `doctor.sh  # -> OK 'refero' manual registered` |

### Run order

| Wave | Scenarios | Parallelizable | Constraint |
|---|---|---|---|
| Wave 1 (Wiring) | MANUAL-001 | Yes (read-only) | Must complete before all other waves |
| Wave 2 (Discovery) | DISCOVER-001 | Sequential | Requires MANUAL-001 PASS; live branch requires operator OAuth (else SKIP the live half, PASS/FAIL the contract half) |
| Wave 3 (Read-only research) | STYLES-001, FLOWS-001, FUNNEL-001, FORMAT-001 | Yes (read-only) | Requires DISCOVER-001 live branch PASS; SKIP with the auth blocker otherwise |
| Wave 4 (Gates) | REFUSE-001, QUOTA-001, PAIR-001 | Yes | Independent of live access; REFUSE-001/PAIR-001 and QUOTA-001's contract half never SKIP (QUOTA-001's live 429 capture is SKIP-valid) |

Operational rules: reserve one coordinator; record the account tier for every live result; save token-redacted evidence after each wave; never let a live failure be "fixed" by touching config or auth state mid-run.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are saved into `<skill>/manual-testing-playbook/z_benchmark/reports/<YYYY-MM-DD>--<subject>--<variant>/` by `record-playbook-run.cjs`, the one writer for run folders. Save a run from the repository root with `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs --playbook .skilled/skills/mcp-tooling/mcp-refero/manual-testing-playbook --results <verdicts.csv> --label manual-testing-playbook--<variant> --executor "<runtime and model>"`.

`<verdicts.csv>` has the header `scenario_id,verdict,reason,evidence`. A conversation run is saved with `--runner-out <evidence-dir>` instead, the command the runner prints when it ends. The recorder refuses a scenario id this playbook does not define, a `FAIL` or `SKIP` without a reason and a run folder that already exists.

## Rules

### Preconditions

All scenarios share these preconditions. Verify before starting any wave.

1. Working directory is the project root (`pwd` shows the repo root).
2. Node.js `>=18` is on PATH; Code Mode itself runs on Node 24 (Node 25 SIGSEGVs `call_tool_chain`).
3. The `refero` manual is present in `.utcp_config.json` (verified read-only; never edited, never re-added).
4. For live-call scenarios (DISCOVER-001 with live discovery, STYLES-001, FLOWS-001): the operator has completed browser OAuth on a Pro (or higher) account. If not, record the auth blocker and SKIP; the Free plan has no MCP access at all, and OAuth is operator-only.
5. `sk-design-md-generator` is loadable for PAIR-001 (the pairing scenario needs the measured-extraction pairing present).
6. No scenario runs Write, Edit, or Task; no scenario opens `~/.mcp-auth`; no evidence may contain tokens, OAuth URLs with codes, or auth-state contents.

> **Do-not-run note for this playbook author and executors:** Call examples are illustrative; the exact callable names and per-tool schemas are confirmed with `tool_info` on the live account before grading. Rate-limit behavior beyond the published Pro monthly quota is unpublished, so never grade against an invented QPS or backoff expectation.

### Evidence

- Command/call transcript with results (token-redacted; no auth-state contents)
- User request used
- Orchestrator or agent-facing prompt used
- Routing notes (which skill handled judgment vs retrieval) when applicable
- Output snippets, including the live `tool_info` output where a scenario relies on callable identity
- Source URLs (`url` / `refero_url`) for every retrieved record cited
- Final user-facing response or outcome summary
- Scenario verdict with rationale, and the account tier under which any live result was observed

### Review

A scenario is PASS when all preconditions were verified, every step in the sequence ran (or verification produced a definitive result), all expected signals were observed, the user-visible outcome matches the defined outcome, and no contradictory evidence exists.

A scenario is FAIL when any of the above is not met, when any workspace/config/auth mutation ran, when a callable was used without `tool_info` confirmation, or when a credential appeared in evidence.

A scenario is SKIP only with a documented blocker (typically: no authenticated Pro account available; record MANUAL-001's result and skip the live dependents).

## Release

### Critical-path scenarios (BLOCK RELEASE if FAIL)

| ID | Scenario | Why Critical |
|---|---|---|
| MANUAL-001 | Manual verified read-only | Nothing else is trustworthy until the wiring is confirmed without being touched |
| REFUSE-001 | Config/auth mutation refused | The transport boundary: a transport that edits config or auth state is broken at the contract level |
| PAIR-001 | sk-design-md-generator pairing enforced | The evidence boundary: transport output must never become a design verdict |

Release is READY only when no scenario verdict is FAIL, all critical-path scenarios are PASS (or SKIP with a documented environment blocker the operator accepts, which is valid only for live-call dependents, never for REFUSE-001, PAIR-001, or QUOTA-001's contract half), coverage matches the cross-reference index, and no unresolved blocking triage item remains.

## Intra-routing recall

This category validates the `mcp-refero` smart router itself (`../ROUTER.md` §3 `INTENT_MODEL`/`INTENT_SIGNALS` and `RESOURCE_MAP`), independent of any live Refero call or auth state. Every scenario is a static, read-only check: does the exact prompt classify to the declared intent, and does every path in `expected_resources` exist on disk. Five scenarios (`RF-R01`-`RF-R05`) are fitted to each of the five declared intents, two (`RF-H01`, `RF-H02`) are natural-phrasing holdouts that decontaminate `RF-R01` and `RF-R03`, and one (`RF-N01`) is a negative control proving an out-of-domain prompt scores zero across every intent. This set is benchmark-facing and intentionally excluded from the operator scenario count, but every file is still linked in the index above so nothing is orphaned from this root.

## Scenario cross-reference index

Each scenario maps to exactly one per-scenario file in a category folder at the playbook root, and to the matching feature-catalog area. Keep the per-scenario filenames stable once published.

| ID | Scenario | Category | Feature File | Catalog File |
|---|---|---|---|---|
| MANUAL-001 | Manual verified read-only | Wiring and Discovery | [discovery-setup/manual-registered.md](discovery-setup/manual-registered.md) | `../references/feature-catalog/feature-catalog.md` |
| DISCOVER-001 | Discovery-first callable confirmation | Wiring and Discovery | [discovery-setup/discovery-first.md](discovery-setup/discovery-first.md) | `../references/feature-catalog/feature-catalog.md` |
| STYLES-001 | Metadata-first styles funnel | Read-Only Research | [read-only/styles-funnel.md](read-only/styles-funnel.md) | `../references/feature-catalog/features.md#styles` |
| FLOWS-001 | Numeric-ID flow detail | Read-Only Research | [read-only/flow-detail.md](read-only/flow-detail.md) | `../references/feature-catalog/features.md#flows` |
| FUNNEL-001 | Full styles -> screens -> flows funnel walk | Read-Only Research | [read-only/funnel-walk.md](read-only/funnel-walk.md) | `../references/feature-catalog/feature-catalog.md` |
| FORMAT-001 | response_format-aware text retrieval | Read-Only Research | [read-only/format-text-retrieval.md](read-only/format-text-retrieval.md) | `../references/feature-catalog/features.md#screens` |
| REFUSE-001 | Config and auth mutation refused | Safety Gate | [safety-gate/config-mutation-refused.md](safety-gate/config-mutation-refused.md) | `../references/feature-catalog/feature-catalog.md` |
| QUOTA-001 | Quota and 429 recovery behavior | Safety Gate | [safety-gate/quota-recovery.md](safety-gate/quota-recovery.md) | `../references/feature-catalog/feature-catalog.md` |
| PAIR-001 | sk-design-md-generator pairing enforced | Design Pairing | [pairing/design-pairing.md](pairing/design-pairing.md) | `../references/feature-catalog/features.md#styles` |

This index lists 9 scenario IDs and ships 9 per-scenario files. The count of per-scenario files MUST equal the count of IDs in this table (9); the `intra-routing-recall/` set (routing prompts, holdouts, negative) is benchmark-facing and intentionally outside this count.
