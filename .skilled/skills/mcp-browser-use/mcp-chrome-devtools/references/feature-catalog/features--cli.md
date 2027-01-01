---
title: "mcp-chrome-devtools: CLI features"
description: "Feature catalog for CLI bdg lifecycle, protocol discovery, DOM and screenshot, console and network, automation and performance and recovery and troubleshooting."
version: 1.0.7.0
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

# mcp-chrome-devtools: CLI features

[All features](feature-catalog.md) · [Install + version](#install--version) · [Session start](#session-start) · [Session status](#session-status) · [Session stop](#session-stop) · [List CDP domains](#list-cdp-domains) · [Describe domain or method](#describe-domain-or-method) · [Search CDP methods](#search-cdp-methods) · [Raw CDP execution](#raw-cdp-execution) · [Query selector](#query-selector) · [Eval JavaScript](#eval-javascript) · [Screenshot capture](#screenshot-capture) · [Viewport emulation](#viewport-emulation) · [Console logs](#console-logs) · [Cookie management](#cookie-management) · [HAR export](#har-export) · [Performance baseline](#performance-baseline) · [Animation testing](#animation-testing) · [Multi-viewport testing](#multi-viewport-testing) · [CI integration](#ci-integration) · [Missing browser](#missing-browser) · [Dead session recovery](#dead-session-recovery) · [Port conflict](#port-conflict) · [Linux sandbox errors](#linux-sandbox-errors) · [Cleanup leak detection](#cleanup-leak-detection)

---

## Install + version

Verify the `bdg` binary before any browser work. Install it with `npm install -g browser-debugger-cli@0.6.10` if it is missing. bdg 0.6.10 needs Node.js 20 or later. Windows works through WSL only.

**Example:**

```bash
command -v bdg
bdg --version 2>&1
```

### How it works

- `command -v bdg` confirms the binary is present. `bdg --version 2>&1` returns the version string.
- The SKILL.md ALWAYS rule "Check CLI availability first" makes this the entry gate for the whole skill.
- CLI present means the CLI path is preferred. Absent means install it or fall back to the MCP path.
- If `bdg` is installed but not found, fix PATH via `npm config get prefix`.

### Source

| File | Type | Role |
|---|---|---|
| `SKILL.md` §3 | Document | Installation and verification contract |
| `INSTALL-GUIDE.md` §3 | Document | Step-by-step install with validation checkpoints |
| `scripts/install.sh` | Code | Embedded installer |
| `manual-testing-playbook/cli-bdg-lifecycle/install-version.md` | Playbook | Verifies the CLI is installed and returns its version (BDG-001) |

### Related

- [Session start](#session-start)
- [Missing browser](#missing-browser)

---

## Session start

Open a URL and start the CDP browser session. `bdg <url> 2>&1` launches Chrome or Chromium and opens a CDP session against the given URL. Exactly one session is active at a time.

**Example:** `bdg https://example.com 2>&1`

### How it works

- The canonical lifecycle is Start, Verify, Execute, Stop.
- Always capture stderr with `2>&1` and verify with `bdg status` before CDP commands.
- Never execute CDP commands without an active session (SKILL.md NEVER rule 1).
- `bdg` has no session-id, name or selector option. A second `bdg <url>` fails with `Error: Session already running` until you run `bdg stop`.
- Production scripts add retry logic and timeouts around the start.

### Source

| File | Type | Role |
|---|---|---|
| `SKILL.md` §7 | Document | Essential command list (`bdg <url>`) |
| `references/session-management.md` §4 | Document | Start patterns, retry logic, timeout |
| `INSTALL-GUIDE.md` §6 | Document | Session command reference |
| `manual-testing-playbook/cli-bdg-lifecycle/session-start.md` | Playbook | Starts a session on a URL and confirms it is active (BDG-002) |

### Related

- [Session status](#session-status)
- [Session stop](#session-stop)

---

## Session status

Check whether a browser session is running before you send CDP commands. The JSON output describes the current session. Plain `bdg status` prints text.

**Example:** `bdg status --json 2>&1`

### How it works

- The JSON has no `state` key. It always carries `version` and `active`.
- With no session it is `{"version":"0.6.10","active":false}`.
- An active session adds detail such as `port`, `targetId` and a nested page `url`.
- `bdg status --json` reports `active` as true or false. It reports `stale` when the recorded bdg process is gone.
- Verify session status before every CDP command (SKILL.md ALWAYS rule 3).
- The standard gate is `bdg status --json 2>/dev/null | jq -e '.active'`.
- The session_management reference builds a health-check function on top of it with distinct exit codes.

### Source

| File | Type | Role |
|---|---|---|
| `SKILL.md` §7 | Document | Essential command list (`bdg status`) |
| `references/session-management.md` §5 | Document | Status check patterns and health-check function |
| `manual-testing-playbook/cli-bdg-lifecycle/status-json.md` | Playbook | Checks the JSON status output for an active session (BDG-003) |

### Related

- [Session start](#session-start)
- [Dead session recovery](#dead-session-recovery)

---

## Session stop

End the browser session and release the Chrome process when your work is done.

**Example:** `bdg stop 2>&1`

### How it works

- `bdg stop 2>&1` cleanly terminates the active session and releases the browser process.
- Leaving sessions running is a NEVER rule. A leaked session leaves an orphaned Chrome process and can make the next script fail.
- In shell scripts, register cleanup with `trap "bdg stop 2>&1" EXIT INT TERM` so the session stops even on errors or interrupts.
- Verify shutdown with `bdg status` reporting no active session and `pgrep -f chrome` showing no leaked processes.

### Source

| File | Type | Role |
|---|---|---|
| `SKILL.md` §4, §7 | Document | Stop rule and trap pattern |
| `references/session-management.md` §9 | Document | Trap-based cleanup and stop verification |
| `manual-testing-playbook/cli-bdg-lifecycle/session-stop.md` | Playbook | Stops the session and confirms no Chrome process leaks (BDG-004) |

### Related

- [Cleanup leak detection](#cleanup-leak-detection)
- [Session start](#session-start)

---

## List CDP domains

See every CDP domain the live browser exposes. Discover the protocol surface before you execute anything.

**Example:** `bdg cdp --list`

### How it works

- `bdg cdp --list` enumerates the 53 CDP domains available in the live browser (Page, Network, Runtime, DOM and more).
- This is step one of progressive disclosure: discover before executing, never hardcode method lists.
- The list comes from the live protocol catalog, so it is always current.
- The anti-pattern is guessing method names and getting `Error: Method not found`.
- Follow with `--describe` on the discovered domain.

### Source

| File | Type | Role |
|---|---|---|
| `SKILL.md` §7 | Document | Discovery command list |
| `references/cdp-patterns.md` §7 | Document | Progressive-disclosure before/after pattern |
| `INSTALL-GUIDE.md` §6 | Document | Discovery command reference |
| `manual-testing-playbook/protocol-discovery/list-cdp-domains.md` | Playbook | Lists the live CDP domains (BDG-005) |

### Related

- [Describe domain or method](#describe-domain-or-method)
- [Search CDP methods](#search-cdp-methods)

---

## Describe domain or method

Get method signatures for a CDP domain or a single method. `bdg cdp --describe <domain|method>` shows a domain summary or one method's parameters.

**Example:** `bdg cdp --describe Page`

### How it works

- `bdg cdp --describe Page` returns a Page domain summary with command and event counts and names no methods.
- `bdg cdp Page --list` lists the methods (navigate, reload, captureScreenshot, ...).
- This is steps two and three of progressive disclosure. After `--list` finds the domain, `--describe` confirms the exact method name and signature before execution.
- This eliminates trial-and-error and keeps documentation current with the live browser.

### Source

| File | Type | Role |
|---|---|---|
| `SKILL.md` §7 | Document | Discovery command list |
| `references/cdp-patterns.md` §7 | Document | Discovery pattern with validation checkpoints |
| `INSTALL-GUIDE.md` §6 | Document | Discovery command reference |
| `manual-testing-playbook/protocol-discovery/describe-page-domain.md` | Playbook | Describes the Page domain and lists its methods (BDG-006) |

### Related

- [List CDP domains](#list-cdp-domains)
- [Raw CDP execution](#raw-cdp-execution)

---

## Search CDP methods

Find CDP methods by keyword when you know the capability but not the domain.

**Example:** `bdg cdp --search screenshot`

### How it works

- `bdg cdp --search <term>` searches the live CDP catalog.
- `bdg cdp --search screenshot` returns matching methods (e.g. `Page.captureScreenshot`).
- Search `cookie`, `performance`, `DOM` or `intercept` to find the right method family.
- Combine with `--describe` on the hit to confirm the signature before executing.

### Source

| File | Type | Role |
|---|---|---|
| `SKILL.md` §7 | Document | Discovery command list |
| `references/cdp-patterns.md` §7 | Document | Finding methods by use case |
| `manual-testing-playbook/protocol-discovery/search-cdp-method.md` | Playbook | Finds methods by keyword, for example screenshot (BDG-007) |

### Related

- [Describe domain or method](#describe-domain-or-method)
- [List CDP domains](#list-cdp-domains)

---

## Raw CDP execution

Run any discovered CDP method straight from the terminal. This is the full-surface escape hatch beyond the helper commands. The CLI reaches 300+ methods across 53 domains.

**Example:** `bdg cdp Page.reload 2>&1`

### How it works

- The signature is `bdg cdp <Method> ['<json>']`. Optional JSON parameters pass through `--params` as `bdg cdp <Method> --params '<json>'`.
- `bdg cdp Page.reload 2>&1` executes a CDP method directly.
- `bdg cdp Network.setCookie --params '{"name":"x","value":"y"}' 2>&1` passes JSON parameters.
- It requires an active session and a discovered method name. Never assume names without discovery (SKILL.md NEVER rule 5).
- Domain patterns for Page, DOM, Network, Runtime, Memory and Performance live in the CDP patterns reference.
- Prefer helper commands (`bdg dom query`, `bdg console --list`) when one exists.

### Source

| File | Type | Role |
|---|---|---|
| `SKILL.md` §7 | Document | Raw CDP command reference |
| `references/cdp-patterns.md` §4 | Document | Per-domain CDP command patterns |
| `INSTALL-GUIDE.md` §6 | Document | Raw CDP examples |
| `manual-testing-playbook/protocol-discovery/describe-page-domain.md` | Playbook | Discovery precondition before raw calls (BDG-006) |

### Related

- [Search CDP methods](#search-cdp-methods)
- [Viewport emulation](#viewport-emulation)

---

## Query selector

Look up elements in the page with a CSS selector and read their text.

**Example:** `bdg dom query ".my-class" 2>&1`

### How it works

- `bdg dom query "<selector>"` returns matching elements with their text content.
- It supports class, id and attribute selectors (`"[data-testid='login']"`).
- It is simpler than the raw `DOM.querySelector` CDP path, which needs a `nodeId` from `DOM.getDocument` first.
- It requires an active session.
- For node-level operations (outer HTML, attributes) drop down to the DOM domain CDP methods. For a quick existence or content check the helper is the right tool.

### Source

| File | Type | Role |
|---|---|---|
| `SKILL.md` §7 | Document | Helper command list (`bdg dom query`) |
| `references/cdp-patterns.md` §4 | Document | DOM domain patterns and helper alternative |
| `manual-testing-playbook/dom-and-screenshot/query-selector.md` | Playbook | Queries a selector and checks the returned text (BDG-008) |

### Related

- [Eval JavaScript](#eval-javascript)
- [Raw CDP execution](#raw-cdp-execution)

---

## Eval JavaScript

Evaluate an expression inside the page and read the result.

**Example:** `bdg dom eval "document.title" 2>&1`

### How it works

- `bdg dom eval "<expression>"` executes an expression in the page context and returns the result.
- It works for reads (`localStorage.getItem('theme')`), counts (`document.querySelectorAll('a').length`) and interactions (`document.querySelector('#submit-btn').click()`).
- The helper wraps the Runtime domain (`Runtime.evaluate` with `returnByValue`).
- Pipe results through `jq` for structured extraction and chain eval with screenshot or console capture to verify interaction effects.

### Limits

- A result can hold a live token or cookie. Read storage keys instead of values and redact any value before quoting it (SKILL.md ALWAYS rule 7).

#### Port limit in bdg 0.6.10

- `bdg dom eval` works only when the session runs on port 9222.
- On any other session port it exits 83 with `Session target not found`, even though the tab is still open.
- `bdg dom click`, `fill`, `submit` and `pressKey` hard-code 9222 the same way.
- Screenshots, console reads and `bdg cdp` keep working.
- Start the session without `-p` when 9222 is free.
- Otherwise read the value with `bdg cdp Runtime.evaluate --params '{"expression":"document.title","returnByValue":true}'`, which works on any port.
- The full entry is `references/troubleshooting.md` §6.

### Source

| File | Type | Role |
|---|---|---|
| `SKILL.md` §7 | Document | Helper command list (`bdg dom eval`) |
| `references/cdp-patterns.md` §4 | Document | Runtime domain patterns and helper alternative |
| `INSTALL-GUIDE.md` §8 | Document | JavaScript execution examples |
| `references/troubleshooting.md` §6 | Document | `Session target not found` on a session port other than 9222 |
| `manual-testing-playbook/dom-and-screenshot/eval-javascript.md` | Playbook | Evaluates an expression in the page and checks the result (BDG-009) |

### Related

- [Query selector](#query-selector)
- [Console logs](#console-logs)

---

## Screenshot capture

Save a PNG image of the current page.

**Example:** `bdg dom screenshot /tmp/test.png 2>&1`

### How it works

- `bdg dom screenshot <path>` writes a PNG of the current page. Verify it with the PNG magic bytes `89 50 4e 47`.
- The CDP alternative `Page.captureScreenshot` returns base64 and supports viewport clips and scale.
- The performance target is capture in under 2 seconds.
- The graceful-degradation pattern tries the helper first and falls back to `bdg cdp Page.captureScreenshot | jq -r '.result.data' | base64 -d` when the helper fails.
- On the MCP path the equivalent is `take_screenshot`.

### Limits

- A screenshot of a logged-in page can show session data.
- Keep it in a scratch folder outside the repository or in a path the repository ignores. Never commit it (SKILL.md ALWAYS rule 7).

### Source

| File | Type | Role |
|---|---|---|
| `SKILL.md` §7 | Document | Helper command list (`bdg dom screenshot`) |
| `references/cdp-patterns.md` §5 | Document | Full screenshot workflow with fallback |
| `INSTALL-GUIDE.md` §6 | Document | Screenshot usage patterns and MCP equivalent |
| `manual-testing-playbook/dom-and-screenshot/screenshot-capture.md` | Playbook | Captures a PNG and verifies its magic bytes (BDG-010, critical path) |

### Related

- [Viewport emulation](#viewport-emulation)
- [Multi-viewport testing](#multi-viewport-testing)

---

## Viewport emulation

Switch the page to an emulated device viewport for responsive testing. Combine it with screenshot capture for responsive validation.

**Example:**

```bash
bdg cdp Emulation.setDeviceMetricsOverride --params '{"width":375,"height":667,"deviceScaleFactor":2,"mobile":true}' 2>&1
```

### How it works

- The general form is `bdg cdp Emulation.setDeviceMetricsOverride --params '<json>'`.
- The example switches the page to an emulated device viewport.
- The multi-viewport example script lists desktop (1920x1080), laptop (1366x768), tablet (768x1024) and mobile (375x667, 414x896 with `mobile: true`).
- It passes each viewport's JSON through `--params`, because bdg 0.6.10 rejects it as a second positional argument with `too many arguments` (see `examples/README.md` §3.3).
- On the MCP path the equivalent tool is `resize_page`.

### Source

| File | Type | Role |
|---|---|---|
| `references/cdp-patterns.md` §4 | Document | Layout and metrics patterns |
| `examples/multi-viewport-test.sh` | Code | Production multi-viewport workflow |
| `INSTALL-GUIDE.md` §10 | Document | MCP `resize_page` equivalence |
| `examples/README.md` §3.3 | Document | Viewport matrix, outputs and exit codes |

No test.

### Related

- [Screenshot capture](#screenshot-capture)
- [Multi-viewport testing](#multi-viewport-testing)

---

## Console logs

Inspect what the active page logs to its console.

**Example:** `bdg console --list --json 2>&1`

### How it works

- `bdg console --list --json 2>&1` returns a JSON object from the active page.
- It holds `success`, `summary`, `errors` and `warnings`. With `--list` it also holds `messages`.
- Each message carries `type` and `text`, not `level`.
- Without `--json` the command prints human-readable text.
- Filter errors with `jq '.messages[] | select(.type == "error")'`, or read the deduplicated `.errors`.
- The retrieval target is under 1 second.
- Enable the Runtime domain first (`bdg cdp Runtime.enable`) for full coverage, then list and filter.
- The console-log-analysis workflow counts errors and extracts `type: text` pairs for reports.
- On the MCP path the equivalent tool is `list_console_messages`.

### Source

| File | Type | Role |
|---|---|---|
| `SKILL.md` §7 | Document | Helper command list (`bdg console --list`) |
| `references/cdp-patterns.md` §5 | Document | Console log analysis workflow |
| `INSTALL-GUIDE.md` §6 | Document | Console pattern and MCP equivalent |
| `manual-testing-playbook/console-and-network/console-list.md` | Playbook | Lists console messages and checks their JSON shape (BDG-011) |

### Related

- [Eval JavaScript](#eval-javascript)
- [HAR export](#har-export)

---

## Cookie management

Read and inject browser cookies in the active session.

**Example:** `bdg network getCookies --json 2>&1`

### How it works

- `bdg network getCookies --json 2>&1` returns the cookie array. An empty array is valid.
- Inject one with `bdg cdp Network.setCookie --params '<json>'`.
- `bdg cdp Network.setCookie --params '{"name":"auth_token","value":"...","domain":"example.com","secure":true,"httpOnly":true}' 2>&1` shows a full injection.
- Delete via `Network.deleteCookies`. Clear all via `Network.clearBrowserCookies`.
- Enable the Network domain first (`bdg cdp Network.enable`).
- The cookie-session workflow exports current cookies to JSON in a scratch folder outside the repository, injects a throwaway auth token, reloads and screenshots the authenticated state. This is the standard way to test authenticated flows from the terminal.
- Delete the dump when the test is done and never commit it.

### Limits

- Cookie values are live session secrets (SKILL.md ALWAYS rule 7).
- Print names and domains, not values, with `jq 'map({name, domain})'`.
- Inject a throwaway value, never a real session token.
- Redact cookie values before quoting any output in a reply, report or file.

### Source

| File | Type | Role |
|---|---|---|
| `references/cdp-patterns.md` §4-5 | Document | Network domain patterns and cookie workflow |
| `INSTALL-GUIDE.md` §6, §8 | Document | Cookie manipulation and session management examples |
| `manual-testing-playbook/console-and-network/cookies-retrieval.md` | Playbook | Reads cookies without printing values (BDG-012) |

### Related

- [HAR export](#har-export)
- [Context isolation](features--mcp-parallel-instances.md#context-isolation)

---

## HAR export

Export the session's network activity as a HAR file for later analysis.

**Example:** `bdg network har /tmp/trace.har 2>&1`

### How it works

- `bdg network har <path>` writes the session's network activity as a HAR file. Validate it with `jq '.log.version'`.
- The export target is under 3 seconds.
- Enable network tracking first (`bdg cdp Network.enable`), let the page load (`sleep 5`), then export.
- Analyze with `jq`: slow requests via `select(.time > 1000)`, failures via `select(.response.status >= 400)`.
- Delete the file when the analysis is done.
- The performance-baseline script captures a HAR alongside metrics and screenshots and writes them under the temp folder by default.

### Limits

- A HAR file carries `Cookie` and `Authorization` headers verbatim, so it can hold live session cookies and bearer tokens.
- Write it to a scratch folder outside the repository or to a path the repository ignores. Never commit it.
- Redact those values before quoting any entry (SKILL.md ALWAYS rule 7).

### Source

| File | Type | Role |
|---|---|---|
| `SKILL.md` §7 | Document | Helper command list (`bdg network har`) |
| `references/cdp-patterns.md` §5 | Document | Network monitoring workflow with jq analysis |
| `examples/performance-baseline.sh` | Code | HAR capture in the baseline bundle |
| `manual-testing-playbook/console-and-network/har-export.md` | Playbook | Exports a HAR file and validates it with jq (BDG-013) |

### Related

- [Cookie management](#cookie-management)
- [Performance baseline](#performance-baseline)

---

## Performance baseline

Capture a performance baseline in one run for regression testing.

**Example:** `./performance-baseline.sh https://example.com`

### How it works

- `./performance-baseline.sh [url] [output-dir]` captures performance metrics (Layout, Script, Task durations), a network HAR trace, a screenshot, console logs, DOM statistics and a formatted summary.
- All output is timestamped for historical comparison.
- It is built on `bdg cdp Performance.enable` / `Performance.getMetrics` plus HAR export and screenshot capture.
- Use it before and after an optimization and diff the `TaskDuration` metric with `jq`, or run it in CI for pre-deployment validation.

### Limits

- The script writes under the temp folder by default, because the HAR file and screenshot can hold session secrets (SKILL.md ALWAYS rule 7).
- Pass an output folder that the repository ignores to keep the results.

### Source

| File | Type | Role |
|---|---|---|
| `examples/performance-baseline.sh` | Code | The production baseline workflow |
| `references/cdp-patterns.md` §4, §8 | Document | Performance domain patterns and monitoring pipeline |
| `examples/README.md` §3.1 | Document | Usage, captured outputs and use cases |

No test.

### Related

- [HAR export](#har-export)
- [CI integration](#ci-integration)

---

## Animation testing

Check that animations stay within layout, recalc and duration budgets.

**Example:** `./animation-testing.sh https://example.com ".hero" "animate-in"`

### How it works

- `./animation-testing.sh [url] [selector] [trigger-class]` asserts layout count (3 or fewer), style recalc count (5 or fewer) and task duration (200ms or less).
- It also captures before/after visual states and runs console error checks.
- Exit `0` means all assertions passed. Exit `1` means one or more failed.
- Thresholds are configurable in the script (`MAX_LAYOUT_COUNT`, `MAX_RECALC_COUNT`, `MAX_TASK_DURATION`).
- Animation wait times are adjustable per animation duration.
- It suits pre-deployment animation validation, regression testing and CI animation checks.

### Source

| File | Type | Role |
|---|---|---|
| `examples/animation-testing.sh` | Code | The assertion workflow |
| `references/cdp-patterns.md` §4 | Document | Performance metrics collection under the hood |
| `examples/README.md` §3.2, §5 | Document | Usage, thresholds, exit codes, customization |

No test.

### Related

- [Performance baseline](#performance-baseline)
- [Multi-viewport testing](#multi-viewport-testing)

---

## Multi-viewport testing

Test page rendering across desktop, laptop, tablet and phone sizes with per-viewport captures.

**Example:** `./multi-viewport-test.sh https://example.com ".hero" "animate-in"`

### How it works

- `./multi-viewport-test.sh [url] [selector] [trigger-class]` tests rendering across desktop (1920x1080), laptop (1366x768), tablet (768x1024), mobile (375x667) and mobile large (414x896).
- It captures per-viewport screenshots, metrics and console logs.
- Each viewport is set with `bdg cdp Emulation.setDeviceMetricsOverride --params '<json>'`, with `mobile: true` for phone sizes.
- The `VIEWPORTS` array is extendable in the script.
- It pairs with ImageMagick `compare` for visual-diff workflows across environments.

### Limits

- A missing selector exits `1`.
- A console error read from `bdg console --list --json` fails that viewport (see `examples/README.md` §3.3).

### Source

| File | Type | Role |
|---|---|---|
| `examples/multi-viewport-test.sh` | Code | The viewport matrix workflow |
| `references/cdp-patterns.md` §4 | Document | Device metrics override pattern |
| `examples/README.md` §3.3, §4 | Document | Viewport list, outputs, visual-diff workflow |

No test.

### Related

- [Viewport emulation](#viewport-emulation)
- [Screenshot capture](#screenshot-capture)

---

## CI integration

Chain the example scripts in a CI pipeline with their exit codes. All three scripts return semantic exit codes, so a job under `set -e` fails on the first assertion miss.

### How it works

1. Baseline capture.
2. Animation assertions.
3. The viewport matrix.

- The viewport matrix also fails on a console error, read from `bdg console --list --json` (see `examples/README.md` §3.3).
- The scripts use configurable thresholds for automated validation and timestamped output for historical comparison.
- Each script calls `bdg stop` inline rather than through a trap.
- Inside a container `bdg` adds `--disable-gpu`, `--disable-dev-shm-usage`, `--disable-software-rasterizer` and `--single-process` by itself.

### Limits

- `bdg` 0.6.10 reads no `CHROME_FLAGS` variable.

### Source

| File | Type | Role |
|---|---|---|
| `examples/README.md` §4 | Document | ci-visual-tests chaining pattern |
| `INSTALL-GUIDE.md` §4 | Document | CI/CD security flags |
| `references/session-management.md` §9 | Document | Trap-based cleanup the scripts rely on |
| `examples/README.md` §3 | Document | Per-script exit-code contracts |

No test.

### Related

- [Performance baseline](#performance-baseline)
- [Linux sandbox errors](#linux-sandbox-errors)

---

## Missing browser

`bdg <url>` fails when no Chrome, Chromium or Edge browser is resolvable. The failure is clear and the fix is `CHROME_PATH`.

### How it works

- `bdg <url>` fails with `Error: No Chrome installations detected` when no browser is resolvable.
- When `CHROME_PATH` points at a file that does not exist, the error names the bad path.
- Fix it by setting `CHROME_PATH` and persisting it in the shell profile. macOS path: `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`. Linux path: `/usr/bin/google-chrome`.
- Escalation rule: if Chrome or Chromium cannot be found after the env fix, stop and report (SKILL.md ESCALATE IF 1).
- The playbook verifies the negative branch by pointing `CHROME_PATH` at a non-existent binary and asserting a non-zero exit with a named-binary error.

### Source

| File | Type | Role |
|---|---|---|
| `references/troubleshooting.md` | Document | Error/cause/fix for Chrome not found |
| `INSTALL-GUIDE.md` §2, §9 | Document | Platform paths and PATH persistence |
| `SKILL.md` §6 | Document | `CHROME_PATH` runtime note |
| `manual-testing-playbook/recovery-and-failure/missing-browser.md` | Playbook | Points CHROME_PATH at a missing binary and checks the error (BDG-019) |

### Related

- [Install + version](#install--version)
- [Linux sandbox errors](#linux-sandbox-errors)

---

## Dead session recovery

Recover when the browser process dies and commands fail with a session error.

**Example:** `bdg stop 2>&1`

### How it works

- When the browser process dies, subsequent commands fail with `Error: No active session`.
- Recovery: run `bdg stop 2>&1` to clear state, then a fresh `bdg <url>`.
- The session_management reference wraps this in a retry loop with a health check.
- Zombie debugging processes can block restart. Find them with `ps aux | grep -i chrome | grep -i debug` and clear them with `pkill -f "chrome.*remote-debugging"`.
- Escalate when sessions still fail after 3 retries (SKILL.md ESCALATE IF 2).

### Source

| File | Type | Role |
|---|---|---|
| `references/session-management.md` §8 | Document | Session error recovery function |
| `references/troubleshooting.md` | Document | Session won't start diagnostics |
| `INSTALL-GUIDE.md` §9 | Document | Error/cause/fix row for no-active-session |
| `manual-testing-playbook/recovery-and-failure/dead-session.md` | Playbook | Kills the browser process and verifies a fresh restart (BDG-021, destructive, throwaway sessions only) |

### Related

- [Session status](#session-status)
- [Cleanup leak detection](#cleanup-leak-detection)

---

## Port conflict

Free the CDP debugging port when `EADDRINUSE` blocks startup. The Chrome DevTools Protocol runs on localhost port 9222.

**Example:** `lsof -i :9222`

### How it works

- `Port 9222 is already in use.` means another process holds the port.
- Find it with `lsof -i :9222`, free it with `kill -9 $(lsof -t -i :9222)` and confirm `lsof -i :9222` returns nothing.
- Port 9222 grants full browser control, so it must stay localhost-bound and firewalled from external access.
- Bind it with `--remote-debugging-address=127.0.0.1`. Verify with `lsof -i :9222` showing `127.0.0.1:9222`, not `*:9222`.
- The same conflict also blocks the MCP server startup.

### Source

| File | Type | Role |
|---|---|---|
| `INSTALL-GUIDE.md` §4, §9 | Document | Security considerations and port-conflict fixes |
| `references/troubleshooting.md` | Document | Diagnostic sequence for startup failures |
| `manual-testing-playbook/recovery-and-failure/dead-session.md` | Playbook | Restart path exercised in BDG-021 |

### Related

- [Dead session recovery](#dead-session-recovery)
- [Code Mode invocation](features--mcp-parallel-instances.md#code-mode-invocation)

---

## Linux sandbox errors

Fix `Failed to move to new namespace` on Linux, where the Chrome sandbox is restricted. Apply the fixes in order of preference.

### How it works

1. Enable user namespaces with `sudo sysctl -w kernel.unprivileged_userns_clone=1`.
2. Start Chrome by hand with `--disable-setuid-sandbox`.
3. Only as a last resort, start it with `--no-sandbox`.

- `bdg` 0.6.10 reads no `CHROME_FLAGS` variable and has no option for extra Chrome arguments.
- A flagged Chrome is started outside `bdg` and attached with `bdg --chrome-ws-url <url>`.
- Containerized runs prefer `docker run --cap-add=SYS_ADMIN`.

### Limits

- The sandbox provides process isolation, so avoid disabling it unless necessary.
- Default sandbox is best, setuid-only-disabled is medium, no-sandbox is poor.

### Source

| File | Type | Role |
|---|---|---|
| `INSTALL-GUIDE.md` §4, §9 | Document | Sandbox security table and ordered fixes |
| `references/troubleshooting.md` | Document | Platform-aware diagnostics |
| `manual-testing-playbook/manual-testing-playbook.md`, "Preconditions" | Document | Platform preconditions for all scenarios |

No test.

### Related

- [Missing browser](#missing-browser)
- [CI integration](#ci-integration)

---

## Cleanup leak detection

Detect a leaked Chrome process when `bdg stop` was omitted. Count Chrome processes before, during and after a session.

**Example:** `pgrep -f chrome`

### How it works

- Omitting `bdg stop` leaks a Chrome process.
- Detection: take a baseline `pgrep -f chrome` count, start a session (the count rises), run `bdg stop` (the count returns to baseline or below).
- The playbook treats a persistent post-stop increase as a FAIL.
- Prevention is trap-based cleanup (`trap cleanup EXIT INT TERM` around `bdg stop`), which guarantees release even on errors and interrupts.
- Destructive playbook runs must verify no leaked processes after each wave.

### Source

| File | Type | Role |
|---|---|---|
| `references/session-management.md` §9 | Document | Trap-based cleanup before/after pattern |
| `SKILL.md` §4 | Document | NEVER leave sessions running |
| `manual-testing-playbook/recovery-and-failure/cleanup-leak.md` | Playbook | Counts Chrome processes before, during and after stop (BDG-022, destructive) |

### Related

- [Session stop](#session-stop)
- [Session cleanup (MCP)](features--mcp-parallel-instances.md#session-cleanup)
