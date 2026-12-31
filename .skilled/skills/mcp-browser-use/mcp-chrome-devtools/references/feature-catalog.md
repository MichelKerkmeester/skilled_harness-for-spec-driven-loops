---
title: "mcp-chrome-devtools: Feature Catalog"
description: "Unified feature inventory for the mcp-chrome-devtools skill: the bdg CLI (primary, 300+ CDP methods across 53 domains) and the Chrome DevTools MCP via Code Mode (fallback, 29 exposed tools, dual isolated instances plus a live instance in the user's own Chrome)."
version: 1.0.10.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "mcp-chrome-devtools feature catalog"
---

# mcp-chrome-devtools: Feature Catalog

Complete feature inventory for both approaches in the mcp-chrome-devtools skill. This catalog describes **what ships today** — not roadmap aspirations. Execution detail (exact prompts, commands, expected signals, pass/fail criteria) lives in the manual testing playbook (`../manual-testing-playbook/manual-testing-playbook.md`).

## OVERVIEW

The mcp-chrome-devtools skill routes browser debugging between two complementary approaches:

- **bdg CLI** (`npm install -g browser-debugger-cli@0.6.10`) — the primary surface. Direct, fast, token-efficient terminal access to the Chrome DevTools Protocol: 300+ CDP methods across 53 domains, self-documenting via `--list` / `--describe` / `--search`, Unix-pipe composable. One global session lifecycle (`bdg <url>` / `bdg status` / `bdg stop`) with no session selector, so sessions run sequentially.
- **Chrome DevTools MCP via Code Mode**: the fallback for multi-tool integration and parallel browsers. Two isolated manuals (`chrome_devtools_1`, `chrome_devtools_2`) are registered in `.utcp_config.json`, each launching `chrome-devtools-mcp` over stdio via `npx` with `--isolated=true`, invoked through `call_tool_chain()` with the naming `{instance}.{instance}_{tool_name}`. A third manual, `chrome_devtools_live`, runs with `--autoConnect` and attaches to the user's own Chrome for signed-in work. A fourth, `chrome_devtools_headless`, runs with `--browserUrl http://127.0.0.1:9333` and drives the headless signed-in browser that the hub script `shared/scripts/headless-profile.sh` starts, so signed-in work runs with no window.

> **Verification note.** MCP tool names are a subset of CDP (29 exposed tools from `tools/list` on the pinned chrome-devtools-mcp@0.26.0) and must be confirmed with Code Mode discovery (`list_tools()` / `tool_info()`) before invocation — never guess a tool name. The registered-state snapshot of all four manuals lives in `../assets/utcp-chrome-devtools-manuals.md`.

Routing is **capability-based**: prefer the CLI when it fits (../SKILL.md Rule "Check CLI availability first"), and use MCP when browser work must chain with other Code Mode tools or run in parallel isolated instances.

| Metric | Value |
|--------|-------|
| CLI CDP surface | 300+ methods across 53 domains (self-discovered, never hardcoded) |
| MCP exposed tools | 29 (via Code Mode; confirm names with discovery) |
| CLI install | `npm install -g browser-debugger-cli@0.6.10` |
| MCP manuals | `chrome_devtools_1` + `chrome_devtools_2` in `.utcp_config.json`, both `--isolated=true`, plus `chrome_devtools_live` with `--autoConnect` for signed-in work in the user's own Chrome and `chrome_devtools_headless` with `--browserUrl` for signed-in work with no window |
| MCP invocation | `chrome_devtools_N.chrome_devtools_N_<tool_name>` via `call_tool_chain()` |
| Platforms | macOS and Linux native; Windows via WSL only |

## CLI BDG LIFECYCLE

4 features covering install verification and the single-session lifecycle (start, status, stop).

### Install + version

`command -v bdg` then `bdg --version` — verify the CLI before first use; install with `npm install -g browser-debugger-cli@0.6.10`.

See [feature-catalog-cli-bdg-lifecycle.md](feature-catalog-cli-bdg-lifecycle.md#install--version)

### Session start

`bdg <url>` — open a URL and start the CDP browser session. One active session at a time.

See [feature-catalog-cli-bdg-lifecycle.md](feature-catalog-cli-bdg-lifecycle.md#session-start)

### Session status

`bdg status --json` — JSON session state (`active`, plus a nested `url`); verify active before any CDP command.

See [feature-catalog-cli-bdg-lifecycle.md](feature-catalog-cli-bdg-lifecycle.md#session-status)

### Session stop

`bdg stop` — cleanly terminate the session and release the browser; trap-based cleanup in scripts.

See [feature-catalog-cli-bdg-lifecycle.md](feature-catalog-cli-bdg-lifecycle.md#session-stop)

## PROTOCOL DISCOVERY

4 features covering progressive disclosure of the CDP surface — always discover before executing.

### List CDP domains

`bdg cdp --list` — enumerate all 53 CDP domains (Page, Network, Runtime, DOM, ...).

See [feature-catalog-protocol-discovery.md](feature-catalog-protocol-discovery.md#list-cdp-domains)

### Describe domain or method

`bdg cdp --describe <domain|method>` — domain metadata (description, command and event counts) for a domain, or parameters and return type for one method.

See [feature-catalog-protocol-discovery.md](feature-catalog-protocol-discovery.md#describe-domain-or-method)

### Search CDP methods

`bdg cdp --search <term>` — find methods by keyword (e.g. `--search screenshot` finds `Page.captureScreenshot`).

See [feature-catalog-protocol-discovery.md](feature-catalog-protocol-discovery.md#search-cdp-methods)

### Raw CDP execution

`bdg cdp <Method> --params '<json>'` — execute any discovered CDP method, passing optional JSON parameters through `--params`.

See [feature-catalog-protocol-discovery.md](feature-catalog-protocol-discovery.md#raw-cdp-execution)

## DOM AND SCREENSHOT

4 features covering DOM inspection, JavaScript evaluation, and visual capture.

### Query selector

`bdg dom query "<selector>"` — return matching elements with text content; simpler than raw `DOM.querySelector`.

See [feature-catalog-dom-and-screenshot.md](feature-catalog-dom-and-screenshot.md#query-selector)

### Eval JavaScript

`bdg dom eval "<expression>"` — execute JavaScript in the page context and return the result.

See [feature-catalog-dom-and-screenshot.md](feature-catalog-dom-and-screenshot.md#eval-javascript)

### Screenshot capture

`bdg dom screenshot <path>` — write a PNG of the current page; CDP alternative is `Page.captureScreenshot`.

See [feature-catalog-dom-and-screenshot.md](feature-catalog-dom-and-screenshot.md#screenshot-capture)

### Viewport emulation

`bdg cdp Emulation.setDeviceMetricsOverride --params '<json>'` — emulate device sizes for responsive testing.

See [feature-catalog-dom-and-screenshot.md](feature-catalog-dom-and-screenshot.md#viewport-emulation)

## CONSOLE AND NETWORK

3 features covering console log retrieval, cookie operations, and network trace export.

### Console logs

`bdg console --list --json`: a JSON object with the messages under `.messages`. Filter errors with `jq '.messages[] | select(.type == "error")'`.

See [feature-catalog-console-and-network.md](feature-catalog-console-and-network.md#console-logs)

### Cookie management

`bdg network getCookies` and `bdg cdp Network.setCookie --params '<json>'` — read and inject cookies (requires `Network.enable`).

See [feature-catalog-console-and-network.md](feature-catalog-console-and-network.md#cookie-management)

### HAR export

`bdg network har <path>` — export network activity as a HAR file for `jq` analysis of slow or failed requests.

See [feature-catalog-console-and-network.md](feature-catalog-console-and-network.md#har-export)

## MCP PARALLEL INSTANCES

8 features covering the Code Mode fallback: invocation contract, parallel isolated browsers, page management, isolation, cleanup, the live instance in the user's own Chrome, the headless signed-in instance, and the Lighthouse and performance-trace audits.

### Code Mode invocation

`chrome_devtools_1.chrome_devtools_1_<tool>({ ... })` inside `call_tool_chain()` — the manual-namespace contract for all MCP browser operations.

See [feature-catalog-mcp-parallel-instances.md](feature-catalog-mcp-parallel-instances.md#code-mode-invocation)

### Dual-instance parallel

`chrome_devtools_1` and `chrome_devtools_2`: two isolated browser processes driven from one `call_tool_chain()`. The calls run one after another, not concurrently.

See [feature-catalog-mcp-parallel-instances.md](feature-catalog-mcp-parallel-instances.md#dual-instance-parallel)

### Page management

`new_page` / `select_page` / `close_page` — multi-tab management within a single instance.

See [feature-catalog-mcp-parallel-instances.md](feature-catalog-mcp-parallel-instances.md#page-management)

### Context isolation

`--isolated=true` per manual — independent cookie/storage state per instance, no session conflicts.

See [feature-catalog-mcp-parallel-instances.md](feature-catalog-mcp-parallel-instances.md#context-isolation)

### Session cleanup

`try/finally` around Code Mode browser operations — close pages even on errors so no browser leaks.

See [feature-catalog-mcp-parallel-instances.md](feature-catalog-mcp-parallel-instances.md#session-cleanup)

### Live instance

`chrome_devtools_live` with `--autoConnect`: attaches to the user's own signed-in Chrome, opens background pages and closes only the page ID it opened.

See [feature-catalog-mcp-parallel-instances.md](feature-catalog-mcp-parallel-instances.md#live-instance)

### Headless instance

`chrome_devtools_headless` with `--browserUrl http://127.0.0.1:9333`: drives the headless signed-in browser that `headless-profile.sh` starts from a copy of the Aside profile or a dedicated Chrome agent profile, so signed-in work never touches a screen.

See [feature-catalog-mcp-parallel-instances.md](feature-catalog-mcp-parallel-instances.md#headless-instance)

### Lighthouse and performance trace

`lighthouse_audit` for accessibility, SEO and best-practice scores, which excludes performance, and `performance_start_trace` / `performance_stop_trace` / `performance_analyze_insight` for Core Web Vitals. MCP lane only: `bdg` ships no Lighthouse command.

See [feature-catalog-mcp-parallel-instances-lighthouse-and-performance-trace.md](feature-catalog-mcp-parallel-instances-lighthouse-and-performance-trace.md#lighthouse-and-performance-trace)

## AUTOMATION AND PERFORMANCE

4 features covering the production example scripts and CI/CD integration patterns.

### Performance baseline

`examples/performance-baseline.sh` — metrics, HAR trace, screenshot, console logs, and DOM statistics in one capture for regression testing.

See [feature-catalog-automation-and-performance.md](feature-catalog-automation-and-performance.md#performance-baseline)

### Animation testing

`examples/animation-testing.sh` — layout/recalc/task-duration assertions with configurable thresholds and exit codes.

See [feature-catalog-automation-and-performance.md](feature-catalog-automation-and-performance.md#animation-testing)

### Multi-viewport testing

`examples/multi-viewport-test.sh` — desktop/laptop/tablet/mobile rendering with per-viewport screenshots, metrics, and console checks.

See [feature-catalog-automation-and-performance.md](feature-catalog-automation-and-performance.md#multi-viewport-testing)

### CI integration

Exit-code driven chaining of the example scripts with `set -e` and trap-based cleanup for pipelines.

See [feature-catalog-automation-and-performance.md](feature-catalog-automation-and-performance.md#ci-integration)

## RECOVERY AND TROUBLESHOOTING

5 features covering the documented failure modes and their recoveries. One more failure mode lives in the Eval JavaScript entry. In bdg 0.6.10, `bdg dom eval` on a session port other than 9222 exits 83 with `Session target not found` (see [Eval JavaScript](feature-catalog-dom-and-screenshot.md#eval-javascript)).

### Missing browser

`CHROME_PATH` env var — clear failure and fix when Chrome/Chromium cannot be found.

See [feature-catalog-recovery-and-troubleshooting.md](feature-catalog-recovery-and-troubleshooting.md#missing-browser)

### Dead session recovery

`bdg stop` then restart — recover after a crashed or killed browser process.

See [feature-catalog-recovery-and-troubleshooting.md](feature-catalog-recovery-and-troubleshooting.md#dead-session-recovery)

### Port conflict

`lsof -i :9222` and kill — free the CDP debugging port when `EADDRINUSE` blocks startup.

See [feature-catalog-recovery-and-troubleshooting.md](feature-catalog-recovery-and-troubleshooting.md#port-conflict)

### Linux sandbox errors

User namespaces before a hand-started Chrome: ordered fixes for `Failed to move to new namespace`.

See [feature-catalog-recovery-and-troubleshooting.md](feature-catalog-recovery-and-troubleshooting.md#linux-sandbox-errors)

### Cleanup leak detection

`pgrep -f chrome` before/after `bdg stop` — detect and clear leaked browser processes.

See [feature-catalog-recovery-and-troubleshooting.md](feature-catalog-recovery-and-troubleshooting.md#cleanup-leak-detection)

## Feature Count Summary

| Category | Count |
|----------|-------|
| CLI bdg Lifecycle | 4 |
| Protocol Discovery | 4 |
| DOM and Screenshot | 4 |
| Console and Network | 3 |
| MCP Parallel Instances | 8 |
| Automation and Performance | 4 |
| Recovery and Troubleshooting | 5 |
| **TOTAL** | **32** |
