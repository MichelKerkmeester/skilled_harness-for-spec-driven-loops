---
title: "MCP Chrome DevTools: Manual Testing Playbook"
description: "Operator-facing reference combining the manual testing directory, integrated review/orchestration guidance, execution expectations, and per-feature validation files for the mcp-chrome-devtools skill."
version: 1.0.13.0
---

# MCP Chrome DevTools: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario MUST be executed for real — not mocked, not stubbed, not classified as "unautomatable". AI agents executing these scenarios must run the actual commands, inspect real files, call real handlers, and verify real outputs. The only acceptable classifications are PASS, FAIL, or SKIP (with a specific sandbox blocker documented). "UNAUTOMATABLE" is not a valid status.

This playbook is the operator directory for the `mcp-chrome-devtools` skill, and each scenario file carries its own execution truth. The CLI (`bdg`) is the primary interface for sequential operations, while the MCP `chrome_devtools_1` / `chrome_devtools_2` instances (accessed via Code Mode, see CM-005..CM-007 for the manual-namespace contract) enable parallel browser instances.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| cli-bdg-lifecycle | BDG-001 | [Install + version](cli-bdg-lifecycle/install-version.md) | `bdg` is on PATH and reports a version string. | single |
| cli-bdg-lifecycle | BDG-002 | [Session start](cli-bdg-lifecycle/session-start.md) | `bdg <url>` starts a CDP session against the given URL and bdg status reports active state. | single |
| cli-bdg-lifecycle | BDG-003 | [Status JSON](cli-bdg-lifecycle/status-json.md) | `bdg status --json` returns valid JSON that reports an active session and its url. | single |
| cli-bdg-lifecycle | BDG-004 | [Session stop](cli-bdg-lifecycle/session-stop.md) | `bdg stop` cleanly terminates an active session and no Chrome processes leak. | single |
| protocol-discovery | BDG-005 | [List CDP domains](protocol-discovery/list-cdp-domains.md) | `bdg cdp --list` returns a non-empty catalog containing common Chrome DevTools Protocol domains. | single |
| protocol-discovery | BDG-006 | [Describe Page domain](protocol-discovery/describe-page-domain.md) | `bdg cdp --describe Page` summarizes the domain and `bdg cdp Page --list` names the core navigate and reload methods. | single |
| protocol-discovery | BDG-007 | [Search CDP method](protocol-discovery/search-cdp-method.md) | `bdg cdp --search screenshot` returns matches that include `Page.captureScreenshot` or equivalent. | single |
| dom-and-screenshot | BDG-008 | [Query selector](dom-and-screenshot/query-selector.md) | `bdg dom query "h1"` returns the matching element with text content from the active page. | single |
| dom-and-screenshot | BDG-009 | [Eval JavaScript](dom-and-screenshot/eval-javascript.md) | `bdg dom eval "document.title"` returns the page title string. | single |
| dom-and-screenshot | BDG-010 | [Screenshot capture](dom-and-screenshot/screenshot-capture.md) | `bdg dom screenshot` writes a valid PNG file to disk with correct magic bytes. | single |
| console-and-network | BDG-011 | [Console list](console-and-network/console-list.md) | `bdg console --list --json` returns JSON containing a message logged from the active page. | single |
| console-and-network | BDG-012 | [Cookies retrieval](console-and-network/cookies-retrieval.md) | `bdg network getCookies --json` returns a valid JSON array (possibly empty) for the active page. | single |
| console-and-network | BDG-013 | [HAR export](console-and-network/har-export.md) | `bdg network har` writes a valid HAR-format JSON file to disk. | single |
| mcp-parallel-instances | BDG-014 | [chrome_devtools_1 navigate via Code Mode](mcp-parallel-instances/chrome-devtools-1-navigate.md) | A navigate + screenshot round-trip via the manual-namespace contract returns valid bytes. | single |
| mcp-parallel-instances | BDG-015 | [Dual-instance parallel](mcp-parallel-instances/dual-instance-parallel.md) | Each instance navigates and writes its own valid PNG. | single |
| mcp-parallel-instances | BDG-016 | [Close + select page](mcp-parallel-instances/close-and-select-page.md) | `close_page` and `select_page` correctly manage multiple pages within a single MCP instance. | single |
| mcp-parallel-instances | BDG-017 | [Multi-tab same instance](mcp-parallel-instances/multi-tab-same-instance.md) | Additional pages can be opened within a single `chrome_devtools_1` instance and switched between via `select_page`. | single |
| mcp-parallel-instances | BDG-018 | [Page-context isolation cross-instance](mcp-parallel-instances/page-context-isolation.md) | A cookie set in instance 1 does not appear in instance 2. | single |
| mcp-parallel-instances | BDG-023 | [Headless signed-in instance](mcp-parallel-instances/headless-instance.md) | A signed-in page loading with no window and on a clean stop. | single |
| recovery-and-failure | BDG-019 | [Missing browser](recovery-and-failure/missing-browser.md) | `bdg` returns a clear, actionable error when no Chrome / Chromium / Edge is resolvable. | single |
| recovery-and-failure | BDG-020 | [Invalid URL](recovery-and-failure/invalid-url.md) | `bdg <bad-url>` exits non-zero and stderr names the URL parse failure. | single |
| recovery-and-failure | BDG-021 | [Dead session (DESTRUCTIVE)](recovery-and-failure/dead-session.md) | Killing the underlying Chrome process produces a clear bdg error and that a fresh session restart fully recovers. DESTRUCTIVE: kills the active Chrome process. | single |
| recovery-and-failure | BDG-022 | [Cleanup leak detection (DESTRUCTIVE)](recovery-and-failure/cleanup-leak.md) | Omitting `bdg stop` leaks a Chrome process and that calling `bdg stop` returns the process count to baseline. DESTRUCTIVE: spawns and counts real Chrome… | single |
| intra-routing-recall | CD-R01 | [CLI routing](intra-routing-recall/cli.md) | The mcp-chrome-devtools smart router's INTENT_SIGNALS classifier and RESOURCE_MAP load the CDP patterns and session-management references for a… | single |
| intra-routing-recall | CD-R02 | [MCP routing](intra-routing-recall/mcp.md) | The mcp-chrome-devtools smart router's INTENT_SIGNALS classifier and RESOURCE_MAP load the session-management and CDP patterns references for a… | single |
| intra-routing-recall | CD-R03 | [Install routing](intra-routing-recall/install.md) | The mcp-chrome-devtools smart router's INTENT_SIGNALS classifier and RESOURCE_MAP load the troubleshooting reference for a not-installed/setup prompt. | single |
| intra-routing-recall | CD-R04 | [Troubleshoot routing](intra-routing-recall/troubleshoot.md) | The mcp-chrome-devtools smart router's INTENT_SIGNALS classifier and RESOURCE_MAP load the troubleshooting reference for a mid-run failure prompt. | single |
| intra-routing-recall | CD-R05 | [Automation routing](intra-routing-recall/automation.md) | The mcp-chrome-devtools smart router's INTENT_SIGNALS classifier and RESOURCE_MAP load the CDP patterns and session-management references for a CI/pipeline… | single |
| intra-routing-recall | CD-H01 | [Blind holdout: session drop](intra-routing-recall/holdout-troubleshoot.md) | A prompt written in plain user language, blind to most of INTENT_SIGNALS's TROUBLESHOOT vocabulary except the two recorded exceptions, still routes to… | single |
| intra-routing-recall | CD-H02 | [Blind holdout: shell-driven](intra-routing-recall/holdout-cli.md) | A prompt written in plain user language, blind to most of INTENT_SIGNALS's CLI vocabulary, still routes to CLI and resolves the same RESOURCE_MAP set. | single |
| intra-routing-recall | CD-N01 | [Negative: out of domain](intra-routing-recall/negative.md) | A generic report-summarization prompt, which shares zero INTENT_SIGNALS keywords with any mcp-chrome-devtools intent, produces a zero-score UNKNOWN_FALLBACK… | single |

Scenarios: 31 across 7 categories. Next free ID: BDG-024.
<!-- playbook-index:end -->

## How to run

### Realistic Test Model

1. A realistic operator request is given to an orchestrator (e.g., "screenshot example.com and email it to me").
2. The orchestrator decides whether to call `bdg` directly (sequential, lower-overhead) or invoke `chrome_devtools_1` via Code Mode (parallel-instance capable).
3. The operator captures both the execution process and the user-visible outcome.
4. The scenario passes only when the workflow is sound and the returned artifact (screenshot file, console log, HAR file) is correct.

### Command notation

- CLI commands are shown as `bdg <subcommand> [args]` (e.g., `bdg https://example.com`, `bdg dom screenshot /tmp/x.png`).
- MCP tool calls are shown as `chrome_devtools_N.chrome_devtools_N_<tool>({ ... })` (per the manual-namespace contract — see CM-005).
- Bash steps are shown as `bash: <command>`.
- `->` separates sequential steps.

### Run order

- **Wave 1 (parallel-safe CLI)**: BDG-001 install, BDG-002 session start, BDG-003 status, BDG-005..BDG-007 protocol discovery, BDG-011 console.
- **Wave 2 (read-only browser ops)**: BDG-008 query, BDG-010 screenshot, BDG-012 cookies, BDG-013 HAR (single browser instance).
- **Wave 3 (MCP parallel instances)**: BDG-014..BDG-018 require `chrome_devtools_1` and optionally `chrome_devtools_2`; depend on CM-005..CM-007 for naming and CM-014..CM-016 for the via-Code-Mode pattern.
- **Wave 4 (destructive / failure injection)**: BDG-021 dead session, BDG-022 cleanup leak. Run last; verify no leaked processes after.
- After each wave, save evidence and rotate orchestrator context before the next wave.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are saved into `<skill>/manual-testing-playbook/z_benchmark/reports/<YYYY-MM-DD>--<subject>--<variant>/` by `record-playbook-run.cjs`, the one writer for run folders. Save a run from the repository root with `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs --playbook .skilled/skills/mcp-browser-use/mcp-chrome-devtools/manual-testing-playbook --results <verdicts.csv> --label manual-testing-playbook--<variant> --executor "<runtime and model>"`.

`<verdicts.csv>` has the header `scenario_id,verdict,reason,evidence`. A conversation run is saved with `--runner-out <evidence-dir>` instead, the command the runner prints when it ends. The recorder refuses a scenario id this playbook does not define, a `FAIL` or `SKIP` without a reason and a run folder that already exists.

## Rules

### Preconditions

- Working directory is project root.
- `bdg` CLI is installed and resolvable: `command -v bdg` returns a path.
- A Chrome / Chromium / Edge browser is installed and resolvable (`which google-chrome chromium-browser chromium`).
- For MCP-based scenarios, `chrome_devtools_1` (and optionally `chrome_devtools_2`) are configured in `.utcp_config.json`.
- The operator has internet access OR a local test page available for navigation.
- Destructive scenarios `BDG-021` (dead-session recovery) and `BDG-022` (cleanup leak) MUST run only against throwaway sessions; never against an active long-running browser session.

### Evidence

- Full command transcript for CLI scenarios (including `bdg` exit codes).
- Tool-call transcript for MCP scenarios.
- Captured artifacts: screenshot file paths, HAR file paths, console message transcripts.
- Captures stay in scratch paths outside the repository and are never committed. Redact cookie and authorization values before any output is quoted (SKILL.md ALWAYS rule 7).
- The user request that triggered the orchestration flow.
- The orchestrator prompt (verbatim).
- Final user-facing outcome and PASS / FAIL / SKIP verdict (SKIP requires a specific, documented sandbox blocker).
- For destructive scenarios, evidence of session cleanup (no leaked browser processes via `pgrep -f chrome` or equivalent).

### Review

- A scenario is PASS only when preconditions, prompt, commands, expected signals, and evidence all line up.
- A feature is PASS only when every mapped scenario is PASS.
- Keep feature-specific caveats in linked feature files instead of duplicating them in the root.

## Release

- Release is READY only when all critical scenarios pass, coverage is complete, and no blocking triage item remains.
- Critical-path scenarios for Chrome DevTools: BDG-001 (install + version), BDG-002 (session start), BDG-010 (screenshot capture). A FAIL on any of these blocks release.

## Automated test cross-reference

| Test Module | Coverage | Playbook Overlap |
|---|---|---|
| `bdg --version` (built-in) | Install verification | BDG-001 |
| Chrome DevTools Protocol catalog (live) | Domain + method discovery | BDG-005..BDG-007 |
| `shared/scripts/tests/headless-profile.test.sh` | Headless signed-in browser script against a fake browser | BDG-023 |

> Note: most Chrome DevTools behavior is exercised end-to-end through the live browser, not through dedicated unit tests. The playbook scenarios serve as the primary regression surface. Cross-skill scenarios (BDG-014..BDG-018 and BDG-023) depend on the CM playbook for the manual-namespace and `call_tool_chain` contracts.

---

## Intra-routing recall (benchmark-facing, not an operator scenario)

This category validates the `mcp-chrome-devtools` smart router itself (`../ROUTER.md` §3 `INTENT_SIGNALS` and `RESOURCE_MAP`), independent of any live `bdg` session or Chrome instance. Every scenario is a static, read-only check: does the exact prompt classify to the declared intent, and does every path in `expected_resources` exist on disk. The set stays apart from the operator scenarios, and the index above links every file.
