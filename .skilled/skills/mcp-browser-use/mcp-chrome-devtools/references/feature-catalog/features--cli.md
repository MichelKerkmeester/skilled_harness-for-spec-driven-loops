---
title: "mcp-chrome-devtools: CLI FEATURES"
description: "Feature catalog for CLI BDG LIFECYCLE, PROTOCOL DISCOVERY, DOM AND SCREENSHOT, CONSOLE AND NETWORK, AUTOMATION AND PERFORMANCE and RECOVERY AND TROUBLESHOOTING."
version: 1.0.4.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "install bdg"
  - "bdg --version"
  - "browser-debugger-cli install"
  - "check bdg installed"
  - "bdg start session"
  - "open url in browser cli"
  - "start browser debugging session"
  - "bdg status"
  - "check browser session state"
  - "session health check"
  - "bdg stop"
  - "stop browser session"
  - "session cleanup trap"
  - "list cdp domains"
  - "bdg cdp --list"
  - "what cdp domains exist"
  - "bdg cdp --describe"
  - "describe cdp domain"
  - "cdp method signature"
  - "bdg cdp --search"
  - "search cdp methods"
  - "find cdp method by keyword"
  - "bdg cdp command"
  - "raw cdp method"
  - "execute cdp with parameters"
  - "bdg dom query"
  - "query dom selector"
  - "find element in page"
  - "bdg dom eval"
  - "bdg js"
  - "run javascript in browser cli"
  - "bdg screenshot"
  - "capture page screenshot cli"
  - "screenshot without puppeteer"
  - "viewport emulation"
  - "device metrics override"
  - "mobile viewport testing cli"
  - "bdg console"
  - "get console logs cli"
  - "browser console errors"
  - "bdg network cookies"
  - "get browser cookies cli"
  - "set cookie cdp"
  - "bdg har export"
  - "export network trace"
  - "har file analysis"
  - "performance baseline script"
  - "performance regression capture"
  - "bdg performance metrics"
  - "animation performance test"
  - "animation testing script"
  - "layout recalc thresholds"
  - "multi viewport test"
  - "responsive design validation cli"
  - "cross device screenshots"
  - "browser tests in ci"
  - "ci visual regression pipeline"
  - "bdg pipeline integration"
  - "could not find chrome"
  - "chrome path not found"
  - "CHROME_PATH"
  - "no active session error"
  - "session recovery bdg"
  - "browser crashed restart"
  - "port 9222 in use"
  - "EADDRINUSE 9222"
  - "cdp port conflict"
  - "failed to move to new namespace"
  - "chrome sandbox linux"
  - "no-sandbox flag"
  - "leaked chrome process"
  - "orphaned browser process"
  - "session leak detection"
---

# mcp-chrome-devtools: CLI FEATURES

**CLI BDG LIFECYCLE**

4 features covering install verification and the single-session lifecycle (start, status, stop).

**PROTOCOL DISCOVERY**

4 features covering progressive disclosure of the CDP surface — always discover before executing.

**DOM AND SCREENSHOT**

4 features covering DOM inspection, JavaScript evaluation, and visual capture.

**CONSOLE AND NETWORK**

3 features covering console log retrieval, cookie operations, and network trace export.

**AUTOMATION AND PERFORMANCE**

4 features covering the production example scripts and CI/CD integration patterns.

**RECOVERY AND TROUBLESHOOTING**

5 features covering the documented failure modes and their recoveries. One more failure mode lives in the Eval JavaScript entry. In bdg 0.6.10, `bdg dom eval` on a session port other than 9222 exits 83 with `Session target not found` (see [Eval JavaScript](#eval-javascript)).

## Install + version

command -v bdg then bdg --version — verify the CLI before first use.

Verify the `bdg` binary before any browser work: `command -v bdg` confirms presence, `bdg --version 2>&1` returns the version string. Install with `npm install -g browser-debugger-cli@0.6.10` (bdg 0.6.10 needs Node.js 20 or later. Windows works through WSL only).

### How It Works

The SKILL.md ALWAYS rule "Check CLI availability first" makes this the entry gate for the whole skill: CLI present means the CLI path is preferred, absent means either install it or fall back to the MCP path. If `bdg` is installed but not found, fix PATH via `npm config get prefix`.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `SKILL.md` §3 | CLI | Installation and verification contract |
| `INSTALL-GUIDE.md` §3 | Guide | Step-by-step install with validation checkpoints |
| `scripts/install.sh` | Script | Embedded installer |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/cli-bdg-lifecycle/install-version.md` | Manual playbook | BDG-001 scenario contract |

### Related

- [Session start](#session-start)
- [Missing browser](#missing-browser)

## Session start

bdg <url> — open a URL and start the CDP browser session.

`bdg <url> 2>&1` launches Chrome/Chromium and opens a CDP session against the given URL. Exactly one session is active at a time: `bdg` has no session-id, name, or selector option, so a second `bdg <url>` fails with `Error: Session already running` until you run `bdg stop`.

### How It Works

The canonical lifecycle is Start, Verify, Execute, Stop. Always capture stderr with `2>&1`, verify with `bdg status` before CDP commands, and never execute CDP commands without an active session (SKILL.md NEVER rule 1). Production scripts add retry logic and timeouts around the start.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `SKILL.md` §7 | CLI | Essential command list (`bdg <url>`) |
| `references/session-management.md` §4 | Reference | Start patterns, retry logic, timeout |
| `INSTALL-GUIDE.md` §6 | Guide | Session command reference |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/cli-bdg-lifecycle/session-start.md` | Manual playbook | BDG-002 scenario contract |

### Related

- [Session status](#session-status)
- [Session stop](#session-stop)

## Session status

bdg status --json: session JSON with an active flag, plus session detail when a session runs.

`bdg status --json 2>&1` returns valid JSON describing the current session. Plain `bdg status` prints text. The JSON has no `state` key. It always carries `version` and `active`. With no session it is `{"version":"0.6.10","active":false}`. An active session adds detail such as `port`, `targetId` and a nested page `url`.

### How It Works

Verify session status before every CDP command (SKILL.md ALWAYS rule 3). The standard gate is `bdg status --json 2>/dev/null | jq -e '.active'`; `bdg status --json` reports `active` as true or false, and `stale` when the recorded bdg process is gone. Plain `bdg status` prints text, not JSON. The session_management reference builds a health-check function on top of it with distinct exit codes.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `SKILL.md` §7 | CLI | Essential command list (`bdg status`) |
| `references/session-management.md` §5 | Reference | Status check patterns and health-check function |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/cli-bdg-lifecycle/status-json.md` | Manual playbook | BDG-003 scenario contract |

### Related

- [Session start](#session-start)
- [Dead session recovery](#dead-session-recovery)

## Session stop

bdg stop — cleanly terminate the session and release the browser.

`bdg stop 2>&1` cleanly terminates the active session and releases the browser process. Leaving sessions running is a NEVER rule; a leaked session leaves an orphaned Chrome process and can make the next script fail.

### How It Works

In shell scripts, register cleanup with `trap "bdg stop 2>&1" EXIT INT TERM` so the session stops even on errors or interrupts. Verify shutdown with `bdg status` reporting no active session and `pgrep -f chrome` showing no leaked processes.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `SKILL.md` §4, §7 | CLI | Stop rule and trap pattern |
| `references/session-management.md` §9 | Reference | Trap-based cleanup and stop verification |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/cli-bdg-lifecycle/session-stop.md` | Manual playbook | BDG-004 scenario contract |

### Related

- [Cleanup leak detection](#cleanup-leak-detection)
- [Session start](#session-start)

## List CDP domains

bdg cdp --list — enumerate all CDP domains (Page, Network, Runtime, DOM, ...).

`bdg cdp --list` enumerates the 53 CDP domains available in the live browser (Page, Network, Runtime, DOM, and more). This is step one of progressive disclosure: discover before executing, never hardcode method lists.

### How It Works

Because the list comes from the live protocol catalog, it is always current — the anti-pattern is guessing method names and getting `Error: Method not found`. Follow with `--describe` on the discovered domain.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `SKILL.md` §7 | CLI | Discovery command list |
| `references/cdp-patterns.md` §7 | Reference | Progressive-disclosure before/after pattern |
| `INSTALL-GUIDE.md` §6 | Guide | Discovery command reference |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/protocol-discovery/list-cdp-domains.md` | Manual playbook | BDG-005 scenario contract |

### Related

- [Describe domain or method](#describe-domain-or-method)
- [Search CDP methods](#search-cdp-methods)

## Describe domain or method

bdg cdp --describe <domain|method> — method signatures for a domain or one method's parameters.

`bdg cdp --describe Page` returns a Page domain summary with command and event counts and names no methods; `bdg cdp Page --list` lists the methods (navigate, reload, captureScreenshot, ...).

### How It Works

Step two and three of progressive disclosure: after `--list` finds the domain, `--describe` confirms the exact method name and signature before execution. This eliminates trial-and-error and keeps documentation current with the live browser.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `SKILL.md` §7 | CLI | Discovery command list |
| `references/cdp-patterns.md` §7 | Reference | Discovery pattern with validation checkpoints |
| `INSTALL-GUIDE.md` §6 | Guide | Discovery command reference |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/protocol-discovery/describe-page-domain.md` | Manual playbook | BDG-006 scenario contract |

### Related

- [List CDP domains](#list-cdp-domains)
- [Raw CDP execution](#raw-cdp-execution)

## Search CDP methods

bdg cdp --search <term> — find CDP methods by keyword.

`bdg cdp --search screenshot` returns matching methods (e.g. `Page.captureScreenshot`) from the live CDP catalog. Use-case driven discovery: search `cookie`, `performance`, `DOM`, or `intercept` to find the right method family.

### How It Works

Search is the shortcut when you know the capability but not the domain. Combine with `--describe` on the hit to confirm the signature before executing.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `SKILL.md` §7 | CLI | Discovery command list |
| `references/cdp-patterns.md` §7 | Reference | Finding methods by use case |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/protocol-discovery/search-cdp-method.md` | Manual playbook | BDG-007 scenario contract |

### Related

- [Describe domain or method](#describe-domain-or-method)
- [List CDP domains](#list-cdp-domains)

## Raw CDP execution

bdg cdp <Method> ['<json>'] — execute any discovered CDP method with optional JSON parameters.

`bdg cdp Page.reload 2>&1` executes a CDP method directly; `bdg cdp Network.setCookie --params '{"name":"x","value":"y"}' 2>&1` passes JSON parameters. This is the full-surface escape hatch beyond the helper commands — the CLI reaches 300+ methods across 53 domains.

### How It Works

Requires an active session and a discovered method name (never assume names without discovery — SKILL.md NEVER rule 5). Domain patterns for Page, DOM, Network, Runtime, Memory, and Performance live in the CDP patterns reference; prefer helper commands (`bdg dom query`, `bdg console --list`) when one exists.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `SKILL.md` §7 | CLI | Raw CDP command reference |
| `references/cdp-patterns.md` §4 | Reference | Per-domain CDP command patterns |
| `INSTALL-GUIDE.md` §6 | Guide | Raw CDP examples |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/protocol-discovery/describe-page-domain.md` | Manual playbook | Discovery precondition (BDG-006) |

### Related

- [Search CDP methods](#search-cdp-methods)
- [Viewport emulation](#viewport-emulation)

## Query selector

bdg dom query "<selector>" — return matching DOM elements with text content.

`bdg dom query ".my-class" 2>&1` returns matching elements with their text content. Supports class, id, and attribute selectors (`"[data-testid='login']"`). Simpler than the raw `DOM.querySelector` CDP path, which needs a `nodeId` from `DOM.getDocument` first.

### How It Works

Requires an active session. For node-level operations (outer HTML, attributes) drop down to the DOM domain CDP methods; for a quick existence/content check the helper is the right tool.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `SKILL.md` §7 | CLI | Helper command list (`bdg dom query`) |
| `references/cdp-patterns.md` §4 | Reference | DOM domain patterns and helper alternative |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/dom-and-screenshot/query-selector.md` | Manual playbook | BDG-008 scenario contract |

### Related

- [Eval JavaScript](#eval-javascript)
- [Raw CDP execution](#raw-cdp-execution)

## Eval JavaScript

bdg dom eval "<expression>" — execute JavaScript in the page context and return the result.

`bdg dom eval "document.title" 2>&1` executes an expression in the page context and returns the result. Works for reads (`localStorage.getItem('theme')`), counts (`document.querySelectorAll('a').length`), and interactions (`document.querySelector('#submit-btn').click()`).

### How It Works

The helper wraps the Runtime domain (`Runtime.evaluate` with `returnByValue`). Pipe results through `jq` for structured extraction, and chain eval with screenshot/console capture to verify interaction effects.

#### Port limit in bdg 0.6.10

`bdg dom eval` works only when the session runs on port 9222. On any other session port it exits 83 with `Session target not found`, even though the tab is still open. `bdg dom click`, `fill`, `submit` and `pressKey` hard-code 9222 the same way. Screenshots, console reads and `bdg cdp` keep working. Start the session without `-p` when 9222 is free. Otherwise read the value with `bdg cdp Runtime.evaluate --params '{"expression":"document.title","returnByValue":true}'`, which works on any port. The full entry is `references/troubleshooting.md` §6.

A result can hold a live token or cookie. Read storage keys instead of values and redact any value before quoting it (SKILL.md ALWAYS rule 7).

### Implementation

| File | Layer | Role |
|------|-------|------|
| `SKILL.md` §7 | CLI | Helper command list (`bdg dom eval`) |
| `references/cdp-patterns.md` §4 | Reference | Runtime domain patterns and helper alternative |
| `INSTALL-GUIDE.md` §8 | Guide | JavaScript execution examples |
| `references/troubleshooting.md` §6 | Reference | `Session target not found` on a session port other than 9222 |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/dom-and-screenshot/eval-javascript.md` | Manual playbook | BDG-009 scenario contract |

### Related

- [Query selector](#query-selector)
- [Console logs](#console-logs)

## Screenshot capture

bdg dom screenshot <path> — write a PNG of the current page.

`bdg dom screenshot /tmp/test.png 2>&1` writes a PNG of the current page (verify with the PNG magic bytes `89 50 4e 47`). The CDP alternative `Page.captureScreenshot` returns base64 and supports viewport clips and scale.

### How It Works

The performance target is capture in under 2 seconds. The graceful-degradation pattern tries the helper first and falls back to `bdg cdp Page.captureScreenshot | jq -r '.result.data' | base64 -d` when the helper fails. On the MCP path the equivalent is `take_screenshot`.

A screenshot of a logged-in page can show session data. Keep it in a scratch folder outside the repository or in a path the repository ignores. Never commit it (SKILL.md ALWAYS rule 7).

### Implementation

| File | Layer | Role |
|------|-------|------|
| `SKILL.md` §7 | CLI | Helper command list (`bdg dom screenshot`) |
| `references/cdp-patterns.md` §5 | Reference | Full screenshot workflow with fallback |
| `INSTALL-GUIDE.md` §6 | Guide | Screenshot usage patterns and MCP equivalent |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/dom-and-screenshot/screenshot-capture.md` | Manual playbook | BDG-010 scenario contract (critical path) |

### Related

- [Viewport emulation](#viewport-emulation)
- [Multi-viewport testing](#multi-viewport-testing)

## Viewport emulation

bdg cdp Emulation.setDeviceMetricsOverride — emulate device sizes for responsive testing.

`bdg cdp Emulation.setDeviceMetricsOverride --params '{"width":375,"height":667,"deviceScaleFactor":2,"mobile":true}' 2>&1` switches the page to an emulated device viewport. Combine with screenshot capture for responsive validation.

### How It Works

The multi-viewport example script lists desktop (1920x1080), laptop (1366x768), tablet (768x1024) and mobile (375x667, 414x896 with `mobile: true`). It passes each viewport's JSON through `--params`, because bdg 0.6.10 rejects it as a second positional argument with `too many arguments` (see `examples/README.md` §3.3). On the MCP path the equivalent tool is `resize_page`.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `references/cdp-patterns.md` §4 | Reference | Layout and metrics patterns |
| `examples/multi-viewport-test.sh` | Script | Production multi-viewport workflow |
| `INSTALL-GUIDE.md` §10 | Guide | MCP `resize_page` equivalence |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `examples/README.md` §3.3 | Manual playbook | Viewport matrix, outputs, and exit codes |

### Related

- [Screenshot capture](#screenshot-capture)
- [Multi-viewport testing](#multi-viewport-testing)

## Console logs

bdg console --list --json: console messages from the active page under .messages.

`bdg console --list --json 2>&1` returns a JSON object from the active page. It holds `success`, `summary`, `errors`, `warnings` and, with `--list`, `messages`. Each message carries `type` and `text`, not `level`. Without `--json` the command prints human-readable text. Filter errors with `jq '.messages[] | select(.type == "error")'`, or read the deduplicated `.errors`. The retrieval target is under 1 second.

### How It Works

Enable the Runtime domain first (`bdg cdp Runtime.enable`) for full coverage, then list and filter. The console-log-analysis workflow counts errors and extracts `type: text` pairs for reports. On the MCP path the equivalent tool is `list_console_messages`.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `SKILL.md` §7 | CLI | Helper command list (`bdg console --list`) |
| `references/cdp-patterns.md` §5 | Reference | Console log analysis workflow |
| `INSTALL-GUIDE.md` §6 | Guide | Console pattern and MCP equivalent |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/console-and-network/console-list.md` | Manual playbook | BDG-011 scenario contract |

### Related

- [Eval JavaScript](#eval-javascript)
- [HAR export](#har-export)

## Cookie management

bdg network getCookies and bdg cdp Network.setCookie — read and inject browser cookies.

`bdg network getCookies --json 2>&1` returns the cookie array (empty is valid); `bdg cdp Network.setCookie --params '{"name":"auth_token","value":"...","domain":"example.com","secure":true,"httpOnly":true}' 2>&1` injects one. Delete via `Network.deleteCookies`, clear all via `Network.clearBrowserCookies`.

Cookie values are live session secrets (SKILL.md ALWAYS rule 7). Print names and domains, not values, with `jq 'map({name, domain})'`. Inject a throwaway value, never a real session token. Redact cookie values before quoting any output in a reply, report or file.

### How It Works

Enable the Network domain first (`bdg cdp Network.enable`). The cookie-session workflow exports current cookies to JSON in a scratch folder outside the repository, injects a throwaway auth token, reloads, and screenshots the authenticated state. This is the standard way to test authenticated flows from the terminal. Delete the dump when the test is done and never commit it.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `references/cdp-patterns.md` §4-5 | Reference | Network domain patterns and cookie workflow |
| `INSTALL-GUIDE.md` §6, §8 | Guide | Cookie manipulation and session management examples |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/console-and-network/cookies-retrieval.md` | Manual playbook | BDG-012 scenario contract |

### Related

- [HAR export](#har-export)
- [Context isolation](features--mcp-parallel-instances.md#context-isolation)

## HAR export

bdg network har <path> — export network activity as a HAR file.

`bdg network har /tmp/trace.har 2>&1` writes the session's network activity as a HAR file (validate with `jq '.log.version'`). Export target is under 3 seconds.

A HAR file carries `Cookie` and `Authorization` headers verbatim, so it can hold live session cookies and bearer tokens. Write it to a scratch folder outside the repository or to a path the repository ignores. Never commit it. Redact those values before quoting any entry (SKILL.md ALWAYS rule 7).

### How It Works

Enable network tracking first (`bdg cdp Network.enable`), let the page load (`sleep 5`), then export. Analyze with `jq`: slow requests via `select(.time > 1000)`, failures via `select(.response.status >= 400)`. Delete the file when the analysis is done. The performance-baseline script captures a HAR alongside metrics and screenshots and writes them under the temp folder by default.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `SKILL.md` §7 | CLI | Helper command list (`bdg network har`) |
| `references/cdp-patterns.md` §5 | Reference | Network monitoring workflow with jq analysis |
| `examples/performance-baseline.sh` | Script | HAR capture in the baseline bundle |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/console-and-network/har-export.md` | Manual playbook | BDG-013 scenario contract |

### Related

- [Cookie management](#cookie-management)
- [Performance baseline](#performance-baseline)

## Performance baseline

examples/performance-baseline.sh — metrics, HAR, screenshot, console, and DOM stats in one capture.

`./performance-baseline.sh [url] [output-dir]` captures a comprehensive baseline: performance metrics (Layout, Script, Task durations), a network HAR trace, a screenshot, console logs, DOM statistics, and a formatted summary — all timestamped for historical comparison.

### How It Works

Built on `bdg cdp Performance.enable` / `Performance.getMetrics` plus HAR export and screenshot capture. Use before/after an optimization and diff the `TaskDuration` metric with `jq`, or run in CI for pre-deployment validation.

The script writes under the temp folder by default, because the HAR file and screenshot can hold session secrets (SKILL.md ALWAYS rule 7). Pass an output folder that the repository ignores to keep the results.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `examples/performance-baseline.sh` | Script | The production baseline workflow |
| `references/cdp-patterns.md` §4, §8 | Reference | Performance domain patterns and monitoring pipeline |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `examples/README.md` §3.1 | Manual playbook | Usage, captured outputs, and use cases |

### Related

- [HAR export](#har-export)
- [CI integration](#ci-integration)

## Animation testing

examples/animation-testing.sh — layout/recalc/task-duration assertions with thresholds and exit codes.

`./animation-testing.sh [url] [selector] [trigger-class]` asserts animation performance: layout count (3 or fewer), style recalc count (5 or fewer), task duration (200ms or less), plus before/after visual states and console error checks. Exit `0` means all assertions passed, `1` means one or more failed.

### How It Works

Thresholds are configurable in the script (`MAX_LAYOUT_COUNT`, `MAX_RECALC_COUNT`, `MAX_TASK_DURATION`), and animation wait times are adjustable per animation duration. Suited for pre-deployment animation validation, regression testing, and CI animation checks.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `examples/animation-testing.sh` | Script | The assertion workflow |
| `references/cdp-patterns.md` §4 | Reference | Performance metrics collection under the hood |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `examples/README.md` §3.2, §5 | Manual playbook | Usage, thresholds, exit codes, customization |

### Related

- [Performance baseline](#performance-baseline)
- [Multi-viewport testing](#multi-viewport-testing)

## Multi-viewport testing

examples/multi-viewport-test.sh — desktop/laptop/tablet/mobile rendering with per-viewport captures.

`./multi-viewport-test.sh [url] [selector] [trigger-class]` tests page rendering across desktop (1920x1080), laptop (1366x768), tablet (768x1024), mobile (375x667), and mobile large (414x896), capturing per-viewport screenshots, metrics and console logs. A missing selector exits `1`. Each viewport is set with `bdg cdp Emulation.setDeviceMetricsOverride --params '<json>'`, and a console error read from `bdg console --list --json` fails that viewport (see `examples/README.md` §3.3).

### How It Works

Viewports are driven by `bdg cdp Emulation.setDeviceMetricsOverride` with `mobile: true` for phone sizes, and the `VIEWPORTS` array is extendable in the script. Pairs with ImageMagick `compare` for visual-diff workflows across environments.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `examples/multi-viewport-test.sh` | Script | The viewport matrix workflow |
| `references/cdp-patterns.md` §4 | Reference | Device metrics override pattern |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `examples/README.md` §3.3, §4 | Manual playbook | Viewport list, outputs, visual-diff workflow |

### Related

- [Viewport emulation](#viewport-emulation)
- [Screenshot capture](#screenshot-capture)

## CI integration

Exit-code driven chaining of the example scripts with set -e and trap cleanup for pipelines.

All three example scripts return semantic exit codes, so a CI job chains them under `set -e`: baseline capture, animation assertions, then the viewport matrix — failing the pipeline on the first assertion miss.

The viewport matrix also fails on a console error, read from `bdg console --list --json` (see `examples/README.md` §3.3).

### How It Works

The scripts use configurable thresholds for automated validation and timestamped output for historical comparison. Each script calls `bdg stop` inline rather than through a trap, and inside a container `bdg` adds `--disable-gpu`, `--disable-dev-shm-usage`, `--disable-software-rasterizer` and `--single-process` by itself. `bdg` 0.6.10 reads no `CHROME_FLAGS` variable.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `examples/README.md` §4 | Guide | ci-visual-tests chaining pattern |
| `INSTALL-GUIDE.md` §4 | Guide | CI/CD security flags |
| `references/session-management.md` §9 | Reference | Trap-based cleanup the scripts rely on |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `examples/README.md` §3 | Manual playbook | Per-script exit-code contracts |

### Related

- [Performance baseline](#performance-baseline)
- [Linux sandbox errors](#linux-sandbox-errors)

## Missing browser

CHROME_PATH env var — clear failure and fix when Chrome/Chromium cannot be found.

When no Chrome/Chromium/Edge is resolvable, `bdg <url>` fails with a clear `Error: No Chrome installations detected`, or names the bad path when `CHROME_PATH` points at a file that does not exist. Fix by setting `CHROME_PATH` (macOS: `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`; Linux: `/usr/bin/google-chrome`) and persisting it in the shell profile.

### How It Works

Escalation rule: if Chrome/Chromium cannot be found after the env fix, stop and report (SKILL.md ESCALATE IF 1). The playbook verifies the negative branch by pointing `CHROME_PATH` at a non-existent binary and asserting a non-zero exit with a named-binary error.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `references/troubleshooting.md` | Reference | Error/cause/fix for Chrome not found |
| `INSTALL-GUIDE.md` §2, §9 | Guide | Platform paths and PATH persistence |
| `SKILL.md` §6 | CLI | `CHROME_PATH` runtime note |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/recovery-and-failure/missing-browser.md` | Manual playbook | BDG-019 scenario contract |

### Related

- [Install + version](#install--version)
- [Linux sandbox errors](#linux-sandbox-errors)

## Dead session recovery

bdg stop then restart — recover after a crashed or killed browser process.

When the browser process dies, subsequent commands fail with a clear session error (`Error: No active session`). Recovery: `bdg stop 2>&1` to clear state, then a fresh `bdg <url>` — the session_management reference wraps this in a retry loop with a health check.

### How It Works

Zombie debugging processes can block restart; find them with `ps aux | grep -i chrome | grep -i debug` and clear with `pkill -f "chrome.*remote-debugging"`. Escalate when sessions still fail after 3 retries (SKILL.md ESCALATE IF 2).

### Implementation

| File | Layer | Role |
|------|-------|------|
| `references/session-management.md` §8 | Reference | Session error recovery function |
| `references/troubleshooting.md` | Reference | Session won't start diagnostics |
| `INSTALL-GUIDE.md` §9 | Guide | Error/cause/fix row for no-active-session |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/recovery-and-failure/dead-session.md` | Manual playbook | BDG-021 scenario contract (destructive, throwaway sessions only) |

### Related

- [Session status](#session-status)
- [Cleanup leak detection](#cleanup-leak-detection)

## Port conflict

lsof -i :9222 and kill — free the CDP debugging port when EADDRINUSE blocks startup.

The Chrome DevTools Protocol runs on localhost port 9222. `Port 9222 is already in use.` means another process holds it: find it with `lsof -i :9222`, free it with `kill -9 $(lsof -t -i :9222)`, and confirm `lsof -i :9222` returns nothing.

### How It Works

Port 9222 grants full browser control, so it must stay localhost-bound (`--remote-debugging-address=127.0.0.1`; verify with `lsof -i :9222` showing `127.0.0.1:9222`, not `*:9222`) and firewalled from external access. The same conflict also blocks the MCP server startup.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `INSTALL-GUIDE.md` §4, §9 | Guide | Security considerations and port-conflict fixes |
| `references/troubleshooting.md` | Reference | Diagnostic sequence for startup failures |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/recovery-and-failure/dead-session.md` | Manual playbook | Restart path exercised in BDG-021 |

### Related

- [Dead session recovery](#dead-session-recovery)
- [Code Mode invocation](features--mcp-parallel-instances.md#code-mode-invocation)

## Linux sandbox errors

User namespaces before a hand-started Chrome — ordered fixes for namespace errors.

`Failed to move to new namespace` on Linux means the Chrome sandbox is restricted. Fix in order of preference: enable user namespaces (`sudo sysctl -w kernel.unprivileged_userns_clone=1`), then Chrome started by hand with `--disable-setuid-sandbox`, and only as last resort with `--no-sandbox`. `bdg` 0.6.10 reads no `CHROME_FLAGS` variable and has no option for extra Chrome arguments, so a flagged Chrome is started outside `bdg` and attached with `bdg --chrome-ws-url <url>`.

### How It Works

The sandbox provides process isolation, so avoid disabling it unless necessary: default sandbox is best, setuid-only-disabled is medium, no-sandbox is poor. Containerized runs prefer `docker run --cap-add=SYS_ADMIN`.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `INSTALL-GUIDE.md` §4, §9 | Guide | Sandbox security table and ordered fixes |
| `references/troubleshooting.md` | Reference | Platform-aware diagnostics |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/manual-testing-playbook.md` §2 | Manual playbook | Platform preconditions for all scenarios |

### Related

- [Missing browser](#missing-browser)
- [CI integration](#ci-integration)

## Cleanup leak detection

pgrep -f chrome before/after bdg stop — detect and clear leaked browser processes.

Omitting `bdg stop` leaks a Chrome process. Detection: baseline `pgrep -f chrome` count, start a session (count rises), run `bdg stop` (count returns to baseline or below). The playbook treats a persistent post-stop increase as a FAIL.

### How It Works

Prevention is trap-based cleanup (`trap cleanup EXIT INT TERM` around `bdg stop`), which guarantees release even on errors and interrupts. Destructive playbook runs must verify no leaked processes after each wave.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `references/session-management.md` §9 | Reference | Trap-based cleanup before/after pattern |
| `SKILL.md` §4 | CLI | NEVER leave sessions running |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/recovery-and-failure/cleanup-leak.md` | Manual playbook | BDG-022 scenario contract (destructive) |

### Related

- [Session stop](#session-stop)
- [Session cleanup](features--mcp-parallel-instances.md#session-cleanup) — Session Cleanup (MCP)
