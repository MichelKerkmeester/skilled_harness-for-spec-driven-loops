---
title: "MCP Code Mode: Manual Testing Playbook"
description: "Operator-facing reference combining the manual testing directory, integrated review/orchestration guidance, execution expectations, and per-feature validation files for the mcp-code-mode skill."
version: 1.0.9.0
---

# MCP Code Mode: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario MUST be executed for real — not mocked, not stubbed, not classified as "unautomatable". AI agents executing these scenarios must run the actual commands, inspect real files, call real handlers, and verify real outputs. The only acceptable classifications are PASS, FAIL, or SKIP (with a specific sandbox blocker documented). "UNAUTOMATABLE" is not a valid status.

This document combines the full manual-validation contract for the `mcp-code-mode` skill into a single reference. The root playbook acts as the operator directory, review protocol, and orchestration guide while per-feature files carry the scenario-specific execution truth. Code Mode is the foundational orchestrator for ALL external MCP tool calls (ClickUp, Figma, Chrome DevTools, GitHub, Notion, Refero, Mobbin); it defines the manual-namespace contract (`manual.tool` form), the environment-variable prefixing rule, and the `call_tool_chain` execution semantics that other MCP skills cross-reference.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| core-tools | CM-001 | [list_tools enumeration](core-tools/list-tools-enumeration.md) | `list_tools()` returns the full set of registered external MCP tools using the canonical `manual.manual_tool` namespace pattern. | single |
| core-tools | CM-002 | [search_tools relevance](core-tools/search-tools-relevance.md) | `search_tools` returns tools relevant to a task description, bounded by `limit`. | single |
| core-tools | CM-003 | [tool_info schema](core-tools/tool-info-schema.md) | `tool_info` returns parameter schema, description, and required fields for a known tool. | single |
| core-tools | CM-004 | [call_tool_chain execution](core-tools/call-tool-chain-execution.md) | `call_tool_chain` executes a TypeScript snippet that invokes external tools and returns the result. | single |
| manual-namespace-contract | CM-005 | [Correct manual.tool form](manual-namespace-contract/correct-manual-tool-form.md) | Calling a tool with the correct `manual.manual_tool` namespace (e.g., `clickup.clickup_get_teams`) succeeds and returns expected data. | single |
| manual-namespace-contract | CM-006 | [Wrong-form error](manual-namespace-contract/wrong-form-error.md) | Calling without the manual prefix returns a deterministic 'tool not found' error referencing the wrong-form name. | single |
| manual-namespace-contract | CM-007 | [list_tools dot vs underscore](manual-namespace-contract/list-tools-dot-vs-underscore.md) | `list_tools()` returns names in `a.b.c` dot form but the calling syntax requires the dot-to-underscore translation `a.b_c`. | single |
| env-var-prefixing | CM-008 | [Prefixed env load](env-var-prefixing/prefixed-env-load.md) | A `.env` entry like `clickup_CLICKUP_API_KEY=pk_xxx` is visible to the wrapped ClickUp MCP server. | single |
| env-var-prefixing | CM-009 | [Unprefixed env not found](env-var-prefixing/unprefixed-env-not-found.md) | An unprefixed `CLICKUP_API_KEY` (without `clickup_` prefix) is NOT visible to the wrapped server, producing a deterministic auth error. | single |
| env-var-prefixing | CM-010 | [validate_config script](env-var-prefixing/validate-config-script.md) | The script reports missing required env vars and exits non-zero. | single |
| multi-tool-workflows | CM-011 | [Sequential chain](multi-tool-workflows/sequential-chain.md) | `call_tool_chain` can execute two tools in order with the second consuming the first's output. | single |
| multi-tool-workflows | CM-012 | [Promise.all parallel](multi-tool-workflows/promise-all-parallel.md) | Three independent tool calls inside `Promise.all` execute in parallel and all results return. | single |
| multi-tool-workflows | CM-013 | [try/catch error path](multi-tool-workflows/try-catch-error-path.md) | Wrapping a failing call in try/catch lets the chain continue and return both the error and a fallback result. | single |
| clickup-and-chrome-via-cm | CM-014 | [ClickUp create-read-delete](clickup-and-chrome-via-cm/clickup-create-read-delete.md) | The round-trip values match and cleanup succeeds in a single chain. | single |
| clickup-and-chrome-via-cm | CM-015 | [Chrome navigate + screenshot](clickup-and-chrome-via-cm/chrome-navigate-screenshot.md) | A chain can navigate Chrome to a URL then take a screenshot through `chrome_devtools_1` MCP. | single |
| clickup-and-chrome-via-cm | CM-016 | [Sibling-pair handover](clickup-and-chrome-via-cm/sibling-pair-handover.md) | A chain can capture a Chrome screenshot then create a ClickUp task referencing the screenshot — both MCPs in one execution. | single |
| clickup-and-chrome-via-cm | CM-029 | [Chrome DevTools headless manual via CM](clickup-and-chrome-via-cm/chrome-headless-manual.md) | Discovery of the manual and one read against the headless signed-in browser on port 9333. | single |
| third-party-via-cm | CM-017 | [Figma file metadata](third-party-via-cm/figma-file-metadata.md) | The Figma MCP returns name, lastModified, and document tree for a known file. | single |
| third-party-via-cm | CM-018 | [Refero search sites](third-party-via-cm/refero-search-sites.md) | `refero.refero_refero_search_sites` returns a paginated list of site records for a query. | single |
| third-party-via-cm | CM-019 | [GitHub list user repos](third-party-via-cm/github-list-user-repos.md) | `github_list_user_repos` returns the authenticated user's repos. | single |
| third-party-via-cm | CM-020 | [Notion search workspace](third-party-via-cm/notion-search-workspace.md) | `notion_search` returns workspace pages and databases. | single |
| third-party-via-cm | CM-028 | [Peekaboo via CM: permissions check](third-party-via-cm/peekaboo-permissions-check.md) | Discovery of the peekaboo tools and one read-only permissions call that touches no screen. | single |
| third-party-via-cm | CM-030 | [Mobbin list collections](third-party-via-cm/mobbin-list-collections.md) | `mobbin.mobbin_list_collections` returns the saved collections of the signed-in Mobbin account. | single |
| recovery-and-config | CM-021 | [Invalid config error (DESTRUCTIVE)](recovery-and-config/invalid-config-error.md) | Code Mode warns and starts without tools when `.utcp_config.json` has malformed JSON, then restores cleanly. | single |
| recovery-and-config | CM-022 | [Disabled server omitted](recovery-and-config/disabled-server-omitted.md) | `"disabled": true` for a manual removes its tools from `list_tools()` output and re-enabling restores them. | single |
| recovery-and-config | CM-023 | [Timeout escalation](recovery-and-config/timeout-escalation.md) | A chain that exceeds the timeout aborts within the expected window with a deterministic timeout error. | single |
| recovery-and-config | CM-024 | [Deregister/re-register cycle (DESTRUCTIVE)](recovery-and-config/deregister-reregister-cycle.md) | `deregister_manual` removes a manual at runtime and `register_manual` restores it without restarting Code Mode. | single |
| recovery-and-config | CM-025 | [Partial-chain rollback](recovery-and-config/partial-chain-rollback.md) | A chain that creates a ClickUp task then fails on a follow-up call leaves the task created (no automatic rollback) and is recoverable via manual cleanup. | single |
| recovery-and-config | CM-026 | [Missing manual entry](recovery-and-config/missing-manual-entry.md) | Calling a tool whose manual is not in `.utcp_config.json` returns a deterministic error referencing the missing manual. | single |
| plugins-and-hooks | mcp-route-guard | [MCP Route Guard](plugins-and-hooks/mcp-route-guard.md) | Manual scenario validating the mcp-route-guard PreToolUse routing advisory guard. | single |
| plugins-and-hooks | CM-027 | [MCP Route Guard conversation follow-up](plugins-and-hooks/mcp-route-guard-conversation.md) | The MCP Route Guard conversation follow-up for `CM-027` across Claude Code, OpenCode and Pi when a native ClickUp MCP server is configured. | conversation |

Scenarios: 31 across 8 categories. Next free ID: CM-031.
<!-- playbook-index:end -->

> Navigation index only. Per-scenario routing gold lives in each feature file's YAML frontmatter (`expected_workflow_mode` + `expected_leaf_resources`).

## How to run

### Realistic Test Model

1. A realistic operator request is given to an orchestrator (e.g., "create a ClickUp task from a Figma design").
2. The orchestrator decides whether to call native tools, delegate via Code Mode, or invoke another CLI/runtime.
3. The operator captures both the execution process and the user-visible outcome.
4. The scenario passes only when the workflow is sound and the returned result would satisfy a real user.

### Command notation

- Native Code Mode tools shown as `tool_name({ key: value })` (e.g., `list_tools()`, `call_tool_chain({ code: "..." })`).
- External MCP tools shown as `manual.manual_tool({ key: value })` (e.g., `clickup.clickup_create_task({ ... })`).
- TypeScript snippets inside `call_tool_chain` shown verbatim within the `code` argument.
- Bash steps shown as `bash: <command>`.
- `->` separates sequential steps.
- Placeholders like `<task_id>` MUST be resolved before execution and the actual value captured in evidence.

### Run order

- **Wave 1 (parallel-safe)**: Core tools (CM-001..CM-004), Manual namespace (CM-005..CM-007), Env-var prefixing (CM-008..CM-010), Multi-tool workflows non-destructive (CM-011..CM-013).
- **Wave 2 (read-only external MCPs)**: ClickUp/Chrome/third-party via CM read paths (CM-014, CM-015, CM-017, CM-018, CM-019, CM-020, CM-028, CM-029, CM-030) — require credentials or a local manual but don't mutate state. CM-028 calls only Peekaboo's permissions check, and CM-029 needs the headless browser started by `headless-profile.sh`.
- **Wave 3 (writes external state)**: Sibling-pair handover (CM-016) — coordinates ClickUp + Chrome together; isolate from Wave 2.
- **Wave 4 (destructive / config mutation)**: CM-021 (invalid config), CM-022 (disabled server), CM-024 (deregister/re-register), CM-025 (partial-chain rollback). Run last; restore after each.
- After each wave, save evidence and rotate orchestrator context before the next wave.
- Pre-assign explicit scenario IDs to each wave before execution.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are saved into `<skill>/manual-testing-playbook/z_benchmark/reports/<YYYY-MM-DD>--<subject>--<variant>/` by `record-playbook-run.cjs`, the one writer for run folders. Save a run from the repository root with `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs --playbook .skilled/skills/mcp-code-mode/manual-testing-playbook --results <verdicts.csv> --label manual-testing-playbook--<variant> --executor "<runtime and model>"`.

`<verdicts.csv>` has the header `scenario_id,verdict,reason,evidence`. A conversation run is saved with `--runner-out <evidence-dir>` instead, the command the runner prints when it ends. The recorder refuses a scenario id this playbook does not define, a `FAIL` or `SKIP` without a reason and a run folder that already exists.

## Rules

### Preconditions

- Working directory is project root containing `.utcp_config.json` and `.env`.
- Node.js >= 18 is installed and resolvable via `node --version`.
- The Code Mode native tools (`call_tool_chain`, `search_tools`, `list_tools`, `tool_info`) are available in the current session.
- At least one external MCP server is configured in `.utcp_config.json` (e.g., `clickup`, `figma`, `chrome_devtools_1`, `refero`, `github`, `notion`).
- For scenarios that exercise an external MCP, the corresponding API token / credential is set in `.env` with the `{manual_name}_` prefix (see the env-var-prefixing scenarios).
- Destructive scenarios CM-021 (invalid config recovery) and CM-024 (deregister/re-register cycle) MUST run against a backup `.utcp_config.json`; restore the original after execution.

### Evidence

- Full command or tool-call transcript including `code` argument when calling `call_tool_chain`.
- The user request that triggered the orchestration flow.
- The exact orchestrator prompt when the scenario depends on routing behavior.
- Key observable outputs: tool names returned, tool counts, env-var values (REDACTED), error messages, execution timings.
- Final user-facing outcome and a PASS / PARTIAL / FAIL verdict.
- For destructive scenarios, evidence of restore / cleanup state.

### Review

- A scenario is PASS only when preconditions, prompt, commands, expected signals, and evidence all line up.
- A feature is PASS only when every mapped scenario is PASS.
- Keep feature-specific caveats in linked feature files instead of duplicating them in the root.

## Release

Release is READY only when all critical scenarios pass, coverage is complete, and no blocking triage item remains.
Critical-path scenarios for Code Mode: CM-005 (manual-namespace contract), CM-008 (env-var prefixing), CM-011 (sequential chain). A FAIL on any of these blocks release.

## Doctor command scenarios

The `/doctor:mcp` scenarios now live in the [system-skilled-doctor playbook](../../system-skilled-doctor/manual-testing-playbook/manual-testing-playbook.md).

## Automated test cross-reference

| Test Module | Coverage | Playbook Overlap |
|---|---|---|
| `.skilled/skills/mcp-code-mode/scripts/validate_config.py` | `.utcp_config.json` schema + env-var presence | CM-010 |
| `.skilled/hooks/mcp-route-guard/lib/mcp-route-guard.test.cjs` | Shared route-guard core + Claude-hook unit assertions | mcp-route-guard |

> Note: most Code Mode behavior is exercised through the live MCP servers it wraps, not through dedicated unit tests in the skill itself. The playbook scenarios serve as the primary regression surface.
