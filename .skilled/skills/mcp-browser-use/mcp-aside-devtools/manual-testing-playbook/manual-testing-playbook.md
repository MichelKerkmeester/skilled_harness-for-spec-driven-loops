---
title: "MCP Aside Devtools: Manual Testing Playbook"
description: "Operator-facing reference combining the manual testing directory, review/orchestration guidance, execution expectations, and per-feature validation files for the mcp-aside-devtools skill."
version: 1.1.5.0
---

# MCP Aside Devtools: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario MUST be executed for real — not mocked, not stubbed, not classified as "unautomatable". AI agents executing these scenarios must run the actual commands, inspect real files, call real handlers, and verify real outputs. The only acceptable classifications are PASS, FAIL, or SKIP (with a specific sandbox blocker documented). "UNAUTOMATABLE" is not a valid status.

This playbook is the operator directory for the `mcp-aside-devtools` skill. The root playbook acts as the operator directory, review protocol, and orchestration guide while per-feature files carry the scenario-specific execution truth. Aside is the AI-browser surface for OpenCode. The CLI (`aside`) is the primary interface, with an agent-task lane (`aside exec`), a deterministic REPL lane (`aside repl`) and a session group for control. The Aside MCP server (`aside mcp`, stdio) is the Code Mode composition fallback. The target build for this packet is 2.26.1206.512.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| cli-lifecycle | ASD-001 | [Install + version check](cli-lifecycle/install-version.md) | `command -v aside` resolves and `aside --version` returns a 2.x version string. | single |
| cli-lifecycle | ASD-002 | [Help fixture capture](cli-lifecycle/help-fixture.md) | Saving `aside --help` output as a fixture and confirming the documented command groups and run flags. | single |
| cli-lifecycle | ASD-003 | [Account status](cli-lifecycle/account-status.md) | `aside account list` and `aside account status` report sign-in state without mutating it. | single |
| cli-lifecycle | ASD-027 | [Site skills browse](cli-lifecycle/site-skills-browse.md) | `aside skills list` names the site skills the build ships and `aside skills show slack` prints one, both read-only. | single |
| cli-lifecycle | ASD-030 | [Memory and history search from the CLI](cli-lifecycle/memory-history-search.md) | `aside memory search` and `aside history search` answer read-only while only the result counts reach the evidence. | single |
| agent-task | ASD-004 | [Direct natural-language task](agent-task/direct-task.md) | Running a read-only natural-language task and judging the user-visible outcome, with pauses treated as human gates. | single |
| agent-task | ASD-005 | [Session continuation](agent-task/session-continuation.md) | Continuing a prior task with `aside session resume <id>` and confirming prior context is actually used. | single |
| agent-task | ASD-022 | [Session inspect and stop](agent-task/session-inspect-stop.md) | A run that outlives a `--timeout` wait, then inspects and stops the session that is still running before any retry. | single |
| agent-task | ASD-023 | [JSON result shape](agent-task/json-result-shape.md) | The fields each run lane prints and on keeping the recorded `repl` shape apart from the documented `exec` shape. | single |
| agent-task | ASD-029 | [Host list and status](agent-task/host-list-status.md) | `aside host status` names the default session host and `aside host list --json` lists the hosts, both read-only. | single |
| repl-evidence | ASD-006 | [REPL open tab](repl-evidence/repl-open-tab.md) | `aside repl` round-tripping an `openTab()` call against a bound browser context. | single |
| repl-evidence | ASD-007 | [Screenshot artifact verification](repl-evidence/repl-screenshot-artifact.md) | Writing a real PNG via `page.screenshot` into the session folder and verifying it by existence, a size above 0 and magic bytes inside the same REPL evaluation. | single |
| repl-evidence | ASD-028 | [Sub-profile for a second account](repl-evidence/sub-profile-second-account.md) | The Sub-profile calls for `ASD-028` in one aside REPL evaluation: create a Sub-profile, open example.com inside it, list it and remove it again. | single |
| mcp-transport | ASD-008 | [MCP stdio handshake](mcp-transport/mcp-handshake.md) | Completing a JSON-RPC initialize against a spawned `aside mcp` process, confirming the four default tools are listed, and closing the process cleanly. | single |
| mcp-transport | ASD-009 | [tools/list runtime discovery](mcp-transport/tools-list-discovery.md) | Capturing the tools/list inventory as a fixture and reporting drift from the four-tool inventory recorded on build 2.26.1206.512. | single |
| mcp-transport | ASD-010 | [Profile binding](mcp-transport/unbound-profile-error.md) | A returned `profileId` binds a `repl` call and a not-bound error classifies as PROFILE_UNBOUND, never auth. | single |
| mcp-transport | ASD-011 | [Code Mode discovery](mcp-transport/code-mode-discovery.md) | Code Mode discovery of the registered aside manual for `ASD-011` on Aside 2.26.1206.512 and confirms the exact Aside callable names. | single |
| mcp-transport | ASD-024 | [Four-tool default inventory](mcp-transport/four-tool-inventory.md) | The default MCP tool inventory for `ASD-024` against the recorded four-tool result, so any missing name is reported as version drift with a fresh fixture. | single |
| mcp-transport | ASD-025 | [Memory-mode discovery](mcp-transport/memory-mode-discovery.md) | The read-only inventory that `aside mcp --memory` advertises and on keeping memory and history content out of the evidence. | single |
| mcp-transport | ASD-031 | [Headless signed-in run](mcp-transport/headless-signed-in-run.md) | A headless copy of the Aside profile opens a signed-in page with no window and that `stop` ends the copy. | single |
| probes-and-gaps | ASD-012 | [Console capture probe (guarded)](probes-and-gaps/console-probe.md) | The console listener throws and `page.console.logs()` returns the entries, recorded as a guarded probe. | single |
| probes-and-gaps | ASD-013 | [Network capture probe (guarded)](probes-and-gaps/network-probe.md) | The request and response listeners register and deliver events on a bound page, with no native HAR export. | single |
| devtools-parity | ASD-016 | [DOM query + inspection](devtools-parity/dom-query-inspection.md) | `page.$eval`, `page.evaluate` and `snapshot` read a bound tab through the aside REPL. | single |
| devtools-parity | ASD-017 | [Full-page screenshot + PDF capture](devtools-parity/screenshot-pdf-capture.md) | `page.screenshot({ fullPage })` and `page.pdf` write valid artifacts, each verified by magic bytes. | single |
| devtools-parity | ASD-018 | [Console + network event capture](devtools-parity/console-network-capture.md) | Console lines come from `page.console.logs()` and the network listeners deliver events, with no HAR parity claimed. | single |
| devtools-parity | ASD-019 | [Cookies + web storage read](devtools-parity/cookies-storage.md) | `page.context` is undefined and that page-visible cookie names and storage keys stay readable, redacted. | single |
| devtools-parity | ASD-020 | [Performance timing + Lighthouse gap](devtools-parity/performance-timing.md) | Performance-API timing returns navigation and paint metrics and that the verdict states the Lighthouse gap. | single |
| devtools-parity | ASD-021 | [Navigation + multi-tab management](devtools-parity/navigation-multi-tab.md) | Tabs are listed, opened, navigated and counted on a bound profile, with the no-parallel-isolation gap noted. | single |
| devtools-parity | ASD-026 | [Console log capture](devtools-parity/console-log-capture.md) | `page.console.logs()` returns the console lines of a bound tab, each with level, message and timestamp. | single |
| recovery-and-failure | ASD-014 | [Missing binary](recovery-and-failure/missing-binary.md) | A restricted PATH makes the doctor report CLI_MISSING with install guidance and that nothing is installed. | single |
| recovery-and-failure | ASD-015 | [Dead MCP process (DESTRUCTIVE)](recovery-and-failure/dead-mcp-process.md) | dead-child recovery for `ASD-015`. It kills a probe-owned aside mcp process, verifies the failure classification, and confirms a clean respawn with no leaks. | single |
| intra-routing-recall | AD-R01 | [Task routing](intra-routing-recall/task.md) | A natural-language multi-step browser-agent prompt scores TASK and loads exactly RESOURCE_MAP['TASK']. | single |
| intra-routing-recall | AD-R02 | [REPL routing](intra-routing-recall/repl.md) | A deterministic, evidence-oriented Playwright-flavored prompt scores REPL and loads exactly RESOURCE_MAP['REPL']. | single |
| intra-routing-recall | AD-R03 | [MCP routing](intra-routing-recall/mcp.md) | A Code Mode tool-chaining prompt scores MCP and loads exactly RESOURCE_MAP['MCP'] as a full declared set, not a partial one. | single |
| intra-routing-recall | AD-R04 | [Install routing](intra-routing-recall/install.md) | A first-time setup prompt scores INSTALL and loads exactly RESOURCE_MAP['INSTALL']. | single |
| intra-routing-recall | AD-R05 | [Troubleshoot routing](intra-routing-recall/troubleshoot.md) | A failure-report prompt scores TROUBLESHOOT and loads exactly RESOURCE_MAP['TROUBLESHOOT']. | single |
| intra-routing-recall | AD-H01 | [Blind holdout: scripted evidence](intra-routing-recall/holdout-repl.md) | Scripted, replayable-evidence phrasing still scores REPL without saying 'repl' or 'playwright'. | single |
| intra-routing-recall | AD-H02 | [Blind holdout: stalled automation](intra-routing-recall/holdout-troubleshoot.md) | stalled-automation phrasing still scores TROUBLESHOOT without saying 'aside' or 'mcp'. | single |
| intra-routing-recall | AD-N01 | [Negative: out of domain](intra-routing-recall/negative.md) | An out-of-domain prompt scores zero on every intent and loads no resources, only the disambiguation checklist and a suggested (not loaded) fallback. | single |

Scenarios: 39 across 8 categories. Next free ID: ASD-032.
<!-- playbook-index:end -->

## How to run

1. A realistic operator request is given to an orchestrator (e.g., "open example.com in Aside and prove what it renders").
2. The orchestrator decides the lane: agent-task CLI (outcome), `aside repl` (deterministic proof), or the Aside MCP `repl` tool via Code Mode (composition, with the callable discovered first).
3. The operator captures both the execution process and the user-visible outcome.
4. The scenario passes only when the workflow is sound and the returned artifact (screenshot file, fixture, discovered inventory) is independently verified.

Command notation: CLI commands are shown as `aside exec --agent other --title "<short task name>" "<task>"` or `aside repl --agent other --title "<short task name>" "<code>"`. MCP requests are shown as JSON-RPC method and call names: `initialize`, `tools/list`, `tools/call(repl)`, `tools/call(exec)` and `tools/call(browser_profiles)`. Code Mode calls are shown as the TypeScript call surface `aside.aside_repl({ code, agent, title })`. Bash steps are shown as `bash: <command>`. `->` separates sequential steps.

### Run order

- **Wave 1 (read-only CLI)**: ASD-001, ASD-002, ASD-003, ASD-027, ASD-029, ASD-030.
- **Wave 2 (browser lanes)**: ASD-004, ASD-005, ASD-022, ASD-023, ASD-006, ASD-007, ASD-028. Use a single writer and run sequentially on one profile.
- **Wave 3 (MCP transport)**: ASD-008, ASD-009, ASD-010, ASD-011, ASD-024, ASD-025, ASD-031.
- **Wave 4 (guarded probes)**: ASD-012, ASD-013. A fail-closed outcome is a valid PASS.
- **Wave 4b (DevTools parity)**: ASD-016, ASD-017, ASD-018, ASD-019, ASD-020, ASD-021, ASD-026. All need a bound authorized session.
- **Wave 5 (failure injection)**: ASD-014, ASD-015. Run last and verify no leaked processes after.

### Epistemic ground rules

- The MCP tool inventory is version-pinned evidence. On 2.26.1206.512 the default server lists four tools: `exec`, `repl`, `browser_profiles` and `memory_search`.
- Console lines come from `page.console.logs()`. `page.on('console')` still throws. Read page.console.logs() instead.
- The request and response listeners deliver events. Register them before the navigation they should see.
- `page.context` is undefined, so context cookies and `addCookies()` stay a gap. Page-visible cookie names and storage keys are still readable through `page.evaluate`.
- Two honest gaps stay flagged, never claimed. There is no native HAR export. There is no Lighthouse audit, so a Lighthouse score or a raw CDP trace routes to `mcp-chrome-devtools`.
- The guarded probes ASD-012 and ASD-013 record each listener's own outcome, one guard per event. A fail-closed outcome is a valid PASS.
- A browser profile is chosen, not guessed. A "This task is not bound to a browser profile." message is still a binding failure and never an auth failure.

## Rules

### Preconditions

- Working directory is project root.
- The host is macOS or Linux on arm64 or x64. Windows installs from the Aside app.
- `aside` CLI is installed and resolvable: `command -v aside` returns a path (except ASD-014, which simulates absence).
- `aside --version` prints a 2.x build. A version that names the 1.26 line is CLI_OUTDATED and fails the run.
- An Aside account is signed in for browser-touching scenarios (`aside account status` succeeds), or the sign-out state is the scenario's subject.
- ASD-011 (Code Mode discovery) requires a session with the code_mode MCP loaded. SKIP is valid only with the documented blocker "no Code Mode session available".
- Browsers and profiles: one writer per account and profile. The browser-touching scenarios run sequentially on one profile, and read-only work may run beside a writer.
- Destructive scenario ASD-015 (dead MCP process) MUST run only against a probe-spawned `aside mcp` process, never against a process another workflow owns.

### Evidence

- Full command transcript for CLI scenarios (including exit codes, stderr via `2>&1`).
- The output and the exit status are recorded together. `aside repl` exits 1 when the code throws, so exit 0 alone is not a pass signal.
- JSON-RPC request/response transcript for MCP scenarios.
- Captured artifacts: screenshot file paths with PNG-magic confirmation, help/version fixtures, tools/list fixtures.
- The user request that triggered the orchestration flow and the orchestrator prompt (verbatim).
- Final user-facing outcome and PASS / FAIL / SKIP verdict (SKIP requires a specific, documented blocker).
- For ASD-015, evidence of process cleanup (no leaked `aside mcp` processes via `pgrep -f "aside mcp"` or equivalent).
- Redaction: no cookies, credentials, private DOM, request headers or bodies in saved evidence. Key names and field values only, never a cookie, memory or history value.
- Captures stay in scratch paths outside the repository and are never committed (SKILL.md ALWAYS rule 8).

### Review

- A scenario is PASS only when preconditions, prompt, commands, expected signals, and evidence all line up.
- A feature is PASS only when every mapped scenario is PASS (or SKIP with a valid blocker).
- Keep feature-specific caveats in linked feature files instead of duplicating them in the root.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL`, or `SKIP` outcome and reason are recorded into `mcp-aside-devtools/manual-testing-playbook/z_benchmark/reports/<dated-run-label>/`.

## Release

Release is READY only when all critical scenarios pass, coverage is complete, and no blocking triage item remains. Critical-path scenarios: ASD-001 (install + version), ASD-006 (REPL open tab), ASD-008 (MCP handshake). A FAIL on any of these blocks release.
