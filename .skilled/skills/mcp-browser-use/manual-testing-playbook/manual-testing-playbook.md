---
title: "mcp-browser-use: Manual Testing Playbook"
description: "Operator index for mcp-browser-use hub routing across its four browser modes, two blind holdouts and the defer contract."
version: 1.2.4.0
---

# mcp-browser-use: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario runs for real, never mocked or stubbed. Operators run the actual commands, read the real output and record it. The only verdicts are `PASS`, `FAIL` or `SKIP`, and every `SKIP` names its blocker.

This is the hub-level operator index for four modes: `mcp-aside-devtools`, `mcp-agent-browser`, `mcp-bladebro` and `mcp-chrome-devtools`. It checks which mode the hub picks for a request. Each mode packet owns its own behavior checks in its own playbook. The frontmatter of each scenario is routing gold, so the admission check replays every prompt through the compiled router.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| hub-routing | MT-001 | [Browser debugging request routes to mcp-chrome-devtools](hub-routing/chrome-devtools-browser-debug.md) | A Chrome DevTools HAR request landing on mcp-chrome-devtools. | single |
| hub-routing | MT-007 | [Aside browser task routes to mcp-aside-devtools](hub-routing/aside-browser-automation.md) | An Aside browser request with REPL evidence landing on mcp-aside-devtools. | single |
| hub-routing | MT-014 | [Generic browser request routes to mcp-aside-devtools](hub-routing/generic-browser-work-aside.md) | A browser request that names no tool landing on mcp-aside-devtools, the first mode in the hub order. | single |
| hub-routing | MT-015 | [agent-browser request routes to mcp-agent-browser](hub-routing/agent-browser-open-page.md) | A named agent-browser request landing on mcp-agent-browser. | single |
| hub-routing | MT-012 | [Bladebro stealth request routes to mcp-bladebro](hub-routing/bladebro-stealth-browser.md) | A named Bladebro stealth request landing on mcp-bladebro. | single |
| hub-routing | MT-013 | [Lighthouse audit routes to mcp-chrome-devtools](hub-routing/lighthouse-performance-audit.md) | A Lighthouse audit landing on mcp-chrome-devtools with the Lighthouse leaves. | single |
| hub-routing | MT-004 | [Ambiguous tool request defers](hub-routing/ambiguous-defer.md) | A request with no per-mode signal deferring instead of defaulting. | single |
| hub-routing | MT-H01 | [Blind holdout: browser inspection routes to mcp-chrome-devtools](hub-routing/holdout-browser-inspect.md) | The plain-language network and DOM inspection request landing on mcp-chrome-devtools. | single |
| hub-routing | MT-H04 | [Blind holdout: autonomous signed-in browser task defers](hub-routing/holdout-agentic-browser.md) | A plain-language autonomous browser task that mixes agentic and signed-in proof wording and so defers. | single |

Scenarios: 9 across 1 categories. Next free ID: MT-016.
<!-- playbook-index:end -->

## How to run

### Realistic Test Model

1. An operator phrases a browser request the way a user would.
2. The compiled router for `mcp-browser-use` picks a mode or defers.
3. The operator records the command, the JSON and the exit status.
4. The scenario passes only when the decision matches the gold.

### Command notation

- Each scenario runs one command through `node .skilled/bin/compiled-route.cjs --hub mcp-browser-use`. The scenario files print the inline form, `--prompt "<text>"`, which is safe for their fixed prompts because none holds a quote, a backtick or a dollar sign.
- For any other prompt use `--prompt-file <task-file>`, after the prompt is written to that file with the file-write tool. A file has no closing line, so nothing in the prompt reaches the shell.
- The prompt is quoted exactly as the scenario gives it.

### Run order

- All 9 scenarios are read-only and parallel-safe. Run them in one wave, then run the admission check.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
> **COMPLETION**: A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are recorded into `.skilled/skills/mcp-browser-use/manual-testing-playbook/z_benchmark/reports/<dated-run-label>/`. A run never edits this corpus.

The latest recorded playbook run is `2026-11-21--manual-testing-playbook--hub-routing--post-review`. Routing replays, which run the advisor and the front door together, live under `compiled-routing/`; the newest is `2026-11-24--two-stage-replay--compiled--p2-triage`. The reports `README.md` lists every run.

## Rules

### Preconditions

- The working directory is the repository root.
- `node .skilled/bin/compiled-route.cjs --hub mcp-browser-use` starts and prints JSON.
- No browser, account or network is needed. Routing reads only the hub files.

### Evidence

- The exact command, its exit status and the full JSON per scenario.
- The `effectivePolicyHash` the router printed, so a later run can tell whether the policy changed.
- The admission report for the hub after the scenarios run.

### Review

- A scenario passes only when the routed mode, or the defer, matches its gold.
- A drift is a routing finding for the routing owner. The prompt and the gold stay as they are.

## Release

- The hub is ready only when `node .skilled/bin/compiled-route-admission.cjs --hub mcp-browser-use` reports no drift and no stale gold.

## Feature catalog

The hub has no feature catalog. Each mode packet keeps its own catalog where one exists.
