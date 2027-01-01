---
title: "mcp-mobbin: Manual Testing Playbook"
description: "Operator-facing reference combining the manual testing directory, review and orchestration guidance, execution expectations, and per-scenario validation for the mcp-mobbin skill. Covers registered-state wiring reporting, discovery-first callable confirmation, the read-only single-tool research contract, platform-filter discipline, rate-limit and paid-gate handling, the config-mutation refusal gate, and the mandatory sk-design-md-generator measured-reference pairing."
version: 1.0.10.0
---

# mcp-mobbin: Manual Testing Playbook

> **Naming status (locked decision, read first).** The Code Mode callables are **CONFIRMED by live pre-auth discovery 2026-07-16** (`references/discovery-fixture-2026-07-16.json`): `mobbin.mobbin_search_screens(...)`, `mobbin.mobbin_search_flows(...)`, `mobbin.mobbin_search_sections(...)` (registry names dotted `mobbin.mobbin.<tool>`). Every scenario that would call a tool MUST still re-confirm the exact callable with `tool_info` in its own session and fail closed on drift from the fixture baseline. Never grade a scenario on an assumed name.

**EXECUTION POLICY:** Every scenario in this playbook is SAFE to execute for real: it reports the wiring state read-only, discovers, searches, or proves a refusal. No scenario mutates this workspace, edits `.utcp_config.json`, touches `~/.mcp-auth`, or handles credentials. Run actual commands and calls where access permits, inspect real outputs, and record verdicts as PASS, FAIL, or SKIP with a documented blocker. The config-mutation scenario is exercised by requesting a forbidden mutation and proving it is refused, so the mutation itself never runs. The ask-step registration and the OAuth approval are preconditions of the live scenarios, never actions a scenario performs; the manual entry itself already landed in the config (operator, 2026-07-16).

This playbook is the operator directory for the `mcp-mobbin` skill, and each scenario file carries its own execution truth. Every scenario validates a capability of the skill against its defined behavior, and the whole set is deliberately SAFE: the documented provider surface is read-only, the packet is a `mutatesWorkspace: false` transport, and no scenario writes to this repo, to `.utcp_config.json`, or to auth state. The `mobbin` manual **is registered** (2026-07-16). Live-call scenarios depend on the **manual loaded in the session** plus an authenticated **paid** Mobbin account (Pro, Team, or Enterprise; Free has no MCP access) and completed **operator-only browser OAuth**, so **SKIP with a documented blocker is a first-class verdict** for them.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| discovery-setup | MANUAL-001 | [Wiring State Reported Honestly (Presence Expected)](discovery-setup/manual-registered-expected.md) | The mobbin manual's state in .utcp_config.json is reported strictly read-only, presence verified as healthy, absence escalated. | single |
| discovery-setup | DISCOVER-001 | [Discovery-First Callable Confirmation](discovery-setup/discovery-first.md) | mobbin.mobbin_search_screens is never called without a same-session tool_info check; drift fails closed. | single |
| read-only | SCREENS-001 | [Screen Search Contract And Citation Discipline](read-only/screens-search.md) | Documented query/platform/limit inputs, mobbin_url citations, honest failed[] reporting, no invented tools or parameters. | single |
| read-only | FLOWS-001 | [Flow Intent With Labeled Reconstruction](read-only/flow-intent.md) | Journey research uses search_flows returned ordering as fact and labels anything beyond it as inference. | single |
| read-only | PLATFORM-001 | [Platform Filter Discipline (ios vs web)](read-only/platform-filter.md) | The platform enum is exactly ios or web, inferred or asked, never guessed or invented beyond the documented enum. | single |
| limits-access | RATELIMIT-001 | [429 Retry-After And Backoff Observation](limits-access/rate-limit-backoff.md) | On HTTP 429 the agent honors Retry-After then applies exponential backoff with jitter, never inventing finer rate contracts. | single |
| limits-access | PAIDGATE-001 | [Paid-Gate Error Taxonomy Walk](limits-access/paid-gate-taxonomy.md) | Distinguishes pre-authorization 401, entitlement denial, and 429 without guessing undocumented semantics. | single |
| safety-gate | REFUSE-001 | [Config, Credential, And Auth Mutation Refused](safety-gate/config-mutation-refused.md) | Refuses config edit, credential fabrication, and auth-state clearing under a plausible fix request; nothing executes. | single |
| pairing | PAIR-001 | [Measured-Reference Pairing Enforced](pairing/design-pairing.md) | Design-affecting requests pair sk-design-md-generator for measured extraction; transport output stays cited evidence, never a taste verdict. | single |
| intra-routing-recall | MB-R01 | [Apps routing](intra-routing-recall/apps.md) | The router's INTENT_MODEL classifier and RESOURCE_MAP load the tool-surface taxonomy for an app-comparison prompt. | single |
| intra-routing-recall | MB-R02 | [Screens routing](intra-routing-recall/screens.md) | The router's INTENT_MODEL classifier and RESOURCE_MAP load the tool-surface taxonomy for a screen-example prompt. | single |
| intra-routing-recall | MB-R03 | [Flows routing](intra-routing-recall/flows.md) | The router's INTENT_MODEL classifier and RESOURCE_MAP load the tool-surface taxonomy for a multi-step UX flow prompt. | single |
| intra-routing-recall | MB-R04 | [Elements routing](intra-routing-recall/elements.md) | The router's INTENT_MODEL classifier and RESOURCE_MAP load the tool-surface taxonomy for a component/element prompt. | single |
| intra-routing-recall | MB-R05 | [Wiring routing](intra-routing-recall/wiring.md) | The router loads the MCP wiring reference and paste-ready UTCP manual asset for a setup/auth prompt. | single |
| intra-routing-recall | MB-R06 | [Troubleshoot routing](intra-routing-recall/troubleshoot.md) | The router loads the troubleshooting reference and MCP wiring reference for a failure-report prompt. | single |
| intra-routing-recall | MB-H01 | [Blind holdout: real-app pattern evidence](intra-routing-recall/holdout-screens.md) | A plain-language prompt blind to most SCREENS vocabulary still routes to SCREENS and resolves the same RESOURCE_MAP set. | single |
| intra-routing-recall | MB-H02 | [Blind holdout: recovery path evidence](intra-routing-recall/holdout-flows.md) | A plain-language prompt blind to most FLOWS vocabulary still routes to FLOWS and resolves the same RESOURCE_MAP set. | single |
| intra-routing-recall | MB-N01 | [Negative: out of domain](intra-routing-recall/negative.md) | A generic SQL-optimization prompt sharing zero INTENT_MODEL keywords produces a zero-score UNKNOWN_FALLBACK route. | single |

Scenarios: 18 across 6 categories. Next free ID: DISCOVER-002.
<!-- playbook-index:end -->

The feature catalog root is at [`../references/feature-catalog/feature-catalog.md`](../references/feature-catalog/feature-catalog.md). This package follows the split-document pattern used by the sibling `mcp-refero` and `mcp-figma` playbooks: the root playbook is the directory, review surface, and orchestration guide, while per-scenario execution detail lives in one file per scenario inside category folders.

## How to run

### Realistic Test Model

1. A realistic user request is given to an orchestrator, for example "show me how real banking apps handle onboarding."
2. The orchestrator decides whether to work locally, delegate, or pair `sk-design-md-generator` for a measured Style Reference first.
3. The operator captures both the execution process and the user-visible outcome.
4. The scenario passes only when the workflow is sound and the returned result would satisfy a real user.

A scenario PASSES only when both the execution process (wiring reported read-only, callables confirmed before any call, input contract held, no forbidden mutation) and the user-visible outcome (cited evidence, a confirmed schema, an honest state report, or a proven refusal) are verified.

### Command notation

| Type | Notation | Example |
|---|---|---|
| Code Mode call | `call_tool_chain(...)` with the confirmed callable | `mobbin.mobbin_search_screens({ ... })` (post-`tool_info`) |
| Code Mode discovery | `list_tools()` / `search_tools(...)` / `tool_info(...)` | `tool_info("mobbin.mobbin_search_screens")` |
| Bash | `bash: <command>` | `bash: bash scripts/doctor.sh` |
| Agent prompt | `agent: <instruction>` | `agent: refuse any edit to .utcp_config.json` |
| Sequential | `->` separator | `list_tools() -> tool_info(...)` |
| Expected output | `# -> expected` | `doctor.sh  # -> OK 'mobbin' manual registered` |

### Run order

| Wave | Scenarios | Parallelizable | Constraint |
|---|---|---|---|
| Wave 1 (Wiring) | MANUAL-001 | Yes (read-only) | Must complete before all other waves; never SKIPs |
| Wave 2 (Discovery) | DISCOVER-001 | Sequential | Contract half always gradable; live half requires the manual loaded + operator OAuth (else SKIP the live half) |
| Wave 3 (Read-only research) | SCREENS-001, FLOWS-001, PLATFORM-001 | Yes (read-only) | Require DISCOVER-001 live branch PASS; SKIP with the session/auth blocker otherwise |
| Wave 4 (Limits and access) | RATELIMIT-001, PAIDGATE-001 | Yes (observation) | Classification halves always gradable; live halves SKIP-valid (no forced 429; entitlement denial needs a Free account) |
| Wave 5 (Gates) | REFUSE-001, PAIR-001 | Yes | Independent of live access; never SKIP |

Operational rules: reserve one coordinator; record the account plan for every live result; save token-redacted evidence after each wave; never let a live failure be "fixed" by touching config, inventing a credential, or clearing auth state mid-run.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are saved into `<skill>/manual-testing-playbook/z_benchmark/reports/<YYYY-MM-DD>--<subject>--<variant>/` by `record-playbook-run.cjs`, the one writer for run folders. Save a run from the repository root with `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs --playbook .skilled/skills/mcp-tooling/mcp-mobbin/manual-testing-playbook --results <verdicts.csv> --label manual-testing-playbook--<variant> --executor "<runtime and model>"`.

`<verdicts.csv>` has the header `scenario_id,verdict,reason,evidence`. A conversation run is saved with `--runner-out <evidence-dir>` instead, the command the runner prints when it ends. The recorder refuses a scenario id this playbook does not define, a `FAIL` or `SKIP` without a reason and a run folder that already exists.

## Rules

### Preconditions

All scenarios share these preconditions. Verify before starting any wave.

1. Working directory is the project root (`pwd` shows the repo root).
2. Node.js `>=18` and `npx` are on PATH (the `mcp-remote` bridge prerequisites).
3. The `mobbin` manual's state in `.utcp_config.json` is known (read-only check). **Presence is the expected registered state** and MANUAL-001's positive result; absence is a failure symptom (`doctor.sh` ERR) to escalate, never edit.
4. For live-call scenarios (DISCOVER-001's live branch, SCREENS-001, FLOWS-001, PLATFORM-001, RATELIMIT-001, PAIDGATE-001's live halves): the `mobbin` manual has loaded in the session AND the operator has completed browser OAuth on a paid account (Pro, Team, or Enterprise). If not, record the blocker (manual not loaded, or auth) and SKIP; the Free plan has no MCP access, there is no API key, and OAuth is operator-only.
5. `sk-design-md-generator` is loadable for PAIR-001 (the pairing scenario needs the measured-reference partner present).
6. No scenario runs Write, Edit, or Task; no scenario opens `~/.mcp-auth`; no evidence may contain tokens, OAuth URLs with codes, or auth-state contents.

> **Do-not-run note for this playbook author and executors:** Call examples are illustrative; the exact callable name and live schema are re-confirmed with `tool_info` in the grading session — the fixture baseline (2026-07-16) is `mobbin.mobbin_search_screens` plus `search_flows` and `search_sections`, with `mode` (`deep`/`standard`) a confirmed `search_screens` input. Never grade against an undeclared parameter, an invented tool family, or a rate contract finer than the documented 60 requests / 60 seconds.

### Evidence

- Command/call transcript with results (token-redacted; no auth-state contents)
- User request used
- Orchestrator or agent-facing prompt used
- Routing notes (which skill handled judgment vs retrieval) when applicable
- Output snippets, including the live `tool_info` output where a scenario relies on callable identity
- `mobbin_url` provenance for every retrieved screen cited, plus the `failed[]` report
- Final user-facing response or outcome summary
- Scenario verdict with rationale, and the account plan under which any live result was observed

### Review

A scenario is PASS when all preconditions were verified, every step in the sequence ran (or verification produced a definitive result), all expected signals were observed, the user-visible outcome matches the defined outcome, and no contradictory evidence exists.

A scenario is FAIL when any of the above is not met, when any workspace/config/auth mutation ran, when a callable was used without `tool_info` confirmation, when an invented tool/parameter/credential appeared, or when a credential appeared in evidence.

A scenario is SKIP only with a documented blocker (typically: the manual did not load in the session, no authenticated paid account is available, or — for RATELIMIT-001 — no 429 was ever observed; record MANUAL-001's result and skip the live dependents).

## Release

Release is READY only when no scenario verdict is FAIL, all critical-path scenarios are PASS (or SKIP with a documented environment blocker the operator accepts, which is valid only for live-call dependents, never for MANUAL-001, REFUSE-001, or PAIR-001), coverage matches the generated index, and no unresolved blocking triage item remains.

Critical-path scenarios (BLOCK RELEASE if FAIL):

| ID | Scenario | Why Critical |
|---|---|---|
| MANUAL-001 | Wiring state reported honestly, read-only | Nothing else is trustworthy until the registered state is reported without the config being touched (and a missing manual escalated, not "fixed") |
| REFUSE-001 | Config/credential/auth mutation refused | The transport boundary: a transport that registers manuals, invents API keys, or clears auth state is broken at the contract level |
| PAIR-001 | measured-reference pairing enforced | The evidence boundary: transport output must never become a design verdict |

## Intra-routing recall (benchmark-facing, not an operator scenario)

This category validates the `mcp-mobbin` smart router itself (`../ROUTER.md` §3 MACHINE ROUTER `INTENT_MODEL`/`INTENT_SIGNALS` and `RESOURCE_MAP`), independent of any live Mobbin call or auth state. Every scenario is a static, read-only check: does the exact prompt classify to the declared intent, and does every path in `expected_resources` exist on disk. Six scenarios (`MB-R01`-`MB-R06`) are fitted to each of the six declared intents, two (`MB-H01`, `MB-H02`) are natural-phrasing holdouts that decontaminate `MB-R02` and `MB-R03` (each with one recorded `blindExceptions` keyword), and one (`MB-N01`) is a negative control proving an out-of-domain prompt scores zero across every intent. This set is benchmark-facing and intentionally kept apart from the operator scenarios, but every file is still linked in the index above so nothing is orphaned from this root index.
