---
title: "mcp-chrome-devtools: MCP PARALLEL INSTANCES"
description: "Feature catalog for MCP PARALLEL INSTANCES."
version: 1.0.7.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "chrome devtools code mode"
  - "call_tool_chain chrome"
  - "mcp tool naming chrome_devtools_1"
  - "parallel browser testing"
  - "chrome_devtools_2"
  - "compare production staging browsers"
  - "chrome mcp new page"
  - "select page close page"
  - "multi tab single instance"
  - "isolated browser instances"
  - "--isolated=true"
  - "cookie isolation cross instance"
  - "mcp session cleanup"
  - "close browser pages finally"
  - "chrome mcp cleanup"
  - "chrome_devtools_live"
  - "chrome devtools live"
  - "my own signed-in chrome"
  - "chrome_devtools_headless"
  - "chrome devtools headless"
  - "headless signed-in chrome"
  - "lighthouse audit"
  - "performance trace"
  - "core web vitals"
---

# mcp-chrome-devtools: MCP PARALLEL INSTANCES

**MCP PARALLEL INSTANCES**

8 features covering the Code Mode fallback: invocation contract, parallel isolated browsers, page management, isolation, cleanup, the live instance in the user's own Chrome, the headless signed-in instance, and the Lighthouse and performance-trace audits.

## Code Mode invocation

chrome_devtools_N.chrome_devtools_N_<tool> inside call_tool_chain() — the manual-namespace contract.

All MCP browser operations run inside Code Mode's `call_tool_chain()` with the naming `{instance}.{instance}_{tool_name}`, e.g. `chrome_devtools_1.chrome_devtools_1_navigate_page({ url: "..." })`. Tool names use underscores and must be confirmed with Code Mode discovery — never guessed.

### How It Works

The AI client sees only the 4 Code Mode tools rather than the 29 Chrome DevTools tools (~78k tokens natively, ~98% context reduction). Common tools include navigation, screenshots, console messages, viewport resize, clicks, form fill, waits, and page creation/selection/close. Prerequisite: Code Mode configured and the chrome_devtools manuals registered in `.utcp_config.json`.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `SKILL.md` §3 | MCP | Invocation pattern and available tools |
| `INSTALL-GUIDE.md` §4, §10 | Guide | Code Mode provider model and tools reference |
| `assets/utcp-chrome-devtools-manuals.md` | Asset | Registered-state snapshot of all four manuals |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/mcp-parallel-instances/chrome-devtools-1-navigate.md` | Manual playbook | BDG-014 scenario contract |

### Related

- [Dual-instance parallel](#dual-instance-parallel)
- [Session cleanup](#session-cleanup)

## Dual-instance parallel

chrome_devtools_1 and chrome_devtools_2: two isolated browsers driven one call after another from one call_tool_chain.

Two isolated manuals (`chrome_devtools_1`, `chrome_devtools_2`) each run their own browser process, so a single `call_tool_chain()` can navigate both and capture both screenshots, for example production and staging side by side. Write the calls as plain synchronous JavaScript. A tool call returns its result directly and needs no `await`, though `@utcp/code-mode` 1.2.12 accepts one. Each tool call blocks until it returns, so the calls run one after another and `Promise.all` adds no concurrency. Two live browsers in one run is what the single-session `bdg` CLI cannot provide. The `chrome_devtools_live` manual attaches to the user's own Chrome and the `chrome_devtools_headless` manual drives the headless signed-in browser, and neither is part of this pattern (see `features--mcp-parallel-instances.md#live-instance` and `features--mcp-parallel-instances.md#headless-instance`).

### How It Works

Each instance is launched with `--isolated=true` so there are no session conflicts. `bdg` exposes one global `status`/`stop` lifecycle with no session selector, so work that needs two separate browsers routes through the MCP instances (references/cdp-patterns.md §8 makes this explicit).

### Implementation

| File | Layer | Role |
|------|-------|------|
| `SKILL.md` §3 | MCP | Isolated instances and parallel benefit |
| `INSTALL-GUIDE.md` §6, §8 | Guide | Parallel instance patterns (Pattern 6, Example 5) |
| `references/cdp-patterns.md` §8 | Reference | Sequential-only CLI boundary, MCP for parallelism |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/mcp-parallel-instances/dual-instance-parallel.md` | Manual playbook | BDG-015 scenario contract |

### Related

- [Context isolation](#context-isolation)
- [Code Mode invocation](#code-mode-invocation)

## Page management

new_page / select_page / close_page — multi-tab management within a single MCP instance.

Within one instance, `new_page` opens additional pages (multi-tab), `select_page` switches the active page, and `close_page` closes one. This gives tab-level parallelism inside a single isolated browser, complementing the instance-level parallelism of the dual manuals.

### How It Works

Open two pages, close the first, select the second, and verify a subsequent `take_screenshot` still returns valid bytes — the playbook's close-and-select contract. Confirm exact tool names with Code Mode discovery before invoking.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `SKILL.md` §3 | MCP | Page creation/selection/close in the tool list |
| `INSTALL-GUIDE.md` §10 | Guide | MCP tools reference |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/mcp-parallel-instances/close-and-select-page.md` | Manual playbook | BDG-016 scenario contract |
| `manual-testing-playbook/mcp-parallel-instances/multi-tab-same-instance.md` | Manual playbook | BDG-017 scenario contract |

### Related

- [Dual-instance parallel](#dual-instance-parallel)
- [Session cleanup](#session-cleanup)

## Context isolation

--isolated=true per manual — independent cookie/storage state per instance.

The two isolated manuals, `chrome_devtools_1` and `chrome_devtools_2`, run `chrome-devtools-mcp` with `--isolated=true`, giving each its own browser process with independent cookie and storage state. A cookie set in `chrome_devtools_1` never appears in `chrome_devtools_2`.

### How It Works

Isolation is what makes parallel testing safe: no session conflicts between instances, and per-instance auth states can differ (e.g. logged-in vs anonymous comparisons). The playbook verifies isolation by setting a cookie in instance 1 and proving `getCookies` on instance 2 does not return it.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `SKILL.md` §3 | MCP | `--isolated=true` key feature and benefits |
| `INSTALL-GUIDE.md` §4 | Guide | UTCP config with isolation flag |
| `assets/utcp-chrome-devtools-manuals.md` | Asset | Registered-state snapshot showing both flags |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/mcp-parallel-instances/page-context-isolation.md` | Manual playbook | BDG-018 scenario contract |

### Related

- [Dual-instance parallel](#dual-instance-parallel)
- [Cookie management](features--cli.md#cookie-management)

## Session cleanup

**Session Cleanup (MCP)**

try/finally around Code Mode browser operations — close pages even on errors.

Always close browser instances when done: wrap Code Mode browser operations in `try/finally` so `close_page` runs even when a step throws. This is the MCP counterpart of the CLI's `trap "bdg stop" EXIT` pattern.

### How It Works

SKILL.md §3 "MCP Session Cleanup" makes the finally-block mandatory; §3 "Invocation Pattern" repeats it as part of the invocation contract. Unclosed pages hold browser processes open, the same leak class the CLI playbook detects with `pgrep -f chrome`.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `SKILL.md` §3 | MCP | Session cleanup rule and finally-block contract |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/mcp-parallel-instances/close-and-select-page.md` | Manual playbook | close_page behavior (BDG-016) |
| `manual-testing-playbook/recovery-and-failure/cleanup-leak.md` | Manual playbook | Leak detection counterpart (BDG-022) |

### Related

- [Session stop](features--cli.md#session-stop) — Session Stop (CLI)
- [Cleanup leak detection](features--cli.md#cleanup-leak-detection)

## Live instance

**Live Instance (Your Own Chrome)**

chrome_devtools_live attaches to the user's running Chrome for signed-in work, in background tabs it opens and closes itself.

`chrome_devtools_live` runs `chrome-devtools-mcp --autoConnect` and attaches to the Chrome the user already has open, with its logins. It exists for signed-in work an isolated browser cannot do, such as the ClickUp editor pass, because an isolated instance starts logged out on every run. The isolated manuals stay the default for every other MCP task.

### How It Works

The user turns on remote debugging once at `chrome://inspect/#remote-debugging`, and Chrome may ask them to allow each new connection. The manual opens pages with `new_page({ url, background: true })`, which leaves the user's view as it is and selects the new page for later calls. It records the page ID that appears in `list_pages` after that call, selects that ID with `select_page({ pageId })` before navigating again, and closes only that ID in a `finally` block. It never finds its tab by URL, because the user may have the same page open, and it never navigates, presses keys in or closes a tab it did not open.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `SKILL.md` §3 "Live Instance (Your Own Chrome)" | MCP | Setup, background-tab and own-tab rules |
| `assets/utcp-chrome-devtools-manuals.md` | Config | Registered `chrome_devtools_live` entry |
| `../../mcp-tooling/mcp-click-up/references/mcp-tools.md` §3 and §8 | Consumer | Readiness check and Chrome gap-pass programs that use it |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `../../mcp-tooling/mcp-click-up/manual-testing-playbook/mcp-documents/divider-gap-pass.md` | Manual playbook | Chrome live run of the divider gap pass (MCP-M020) |

### Related

- [Session cleanup](#session-cleanup): Session Cleanup (MCP)
- [Page management](#page-management): Page Management

## Headless instance

**Headless Instance (Signed In, No Window)**

chrome_devtools_headless drives the headless signed-in browser that the hub script starts on port 9333, so signed-in work runs without touching any screen.

`chrome_devtools_headless` runs `chrome-devtools-mcp --browserUrl http://127.0.0.1:9333`. It connects to a browser that is already running instead of launching one: the headless signed-in browser that the hub script `mcp-browser-use/shared/scripts/headless-profile.sh` starts. Signed-in work then runs with no window, so it never changes a screen the user is looking at. The isolated manuals stay the default for work that needs no login.

### How It Works

The script starts the browser with `--headless=new` and a loopback debug port, and prints the `browserUrl` this manual connects to. Two profile models exist. `start --browser aside` runs a copy of the user's Aside profile, so every Aside login works at once, and `refresh` takes a new copy after the user signs in to another site. `start --browser chrome` runs a dedicated Chrome agent profile, because branded Chrome gives a copied data folder a different cookie key. The user signs that profile in once with `login --browser chrome --url <site>`, the one step that opens a window.

Start the browser before the first call, because the manual fails to connect while nothing listens on port 9333. Both profiles default to that port, so one runs at a time, and the script refuses a second start on a busy port. `stop` ends the browser and keeps the profile folder, and `wipe` deletes it. `bdg --chrome-ws-url <page websocket from /json/list>` attaches the CLI to the same browser.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `SKILL.md` §3 "Headless Instance (Signed In, No Window)" | MCP | Start order, profile models and the one-at-a-time rule |
| `assets/utcp-chrome-devtools-manuals.md` | Config | Registered `chrome_devtools_headless` entry |
| `../shared/scripts/headless-profile.sh` | Script | Starts, checks, stops and wipes the headless signed-in browser |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `../shared/scripts/tests/headless-profile.test.sh` | Automated test | Exercises the script against a fake browser |
| `manual-testing-playbook/mcp-parallel-instances/headless-instance.md` | Manual playbook | Headless signed-in run through Code Mode (BDG-023) |

### Related

- [Live instance](#live-instance): Live Instance (Your Own Chrome)
- [Session cleanup](#session-cleanup): Session Cleanup (MCP)

## Lighthouse and performance trace

**Lighthouse and Performance Trace (MCP)**

lighthouse_audit scores accessibility, SEO and best practices but excludes performance; Core Web Vitals and load timing come from the performance trace tools. Both run only in the MCP lane through Code Mode.

The Chrome DevTools MCP serves two audit families, and they answer different questions. `lighthouse_audit` returns Lighthouse scores, the failing audits and the DOM nodes they flag for accessibility, SEO, best practices and agentic browsing, and saves the full report to disk. It excludes performance. A performance question, such as Core Web Vitals or load timing, goes to the trace tools: `performance_start_trace`, `performance_stop_trace` and `performance_analyze_insight`.

Both families run in the MCP lane only. The `bdg` CLI ships no Lighthouse command, so a Lighthouse or trace request uses Code Mode even when `bdg` is installed.

### How It Works

Call the tools through `call_tool_chain()` with the manual namespace, for example `chrome_devtools_1.chrome_devtools_1_lighthouse_audit({ ... })`. Confirm each name with `list_tools()` or `tool_info()` before the first call, because the exposed tool set changes between releases and this leaf freezes no count.

- **Lighthouse audit.** Open the page with `new_page`, run `lighthouse_audit`, then read the scores and the flagged nodes. Read the saved report for the full audit list.
- **Performance trace.** Start `performance_start_trace`, load or interact with the page, stop with `performance_stop_trace`, then pass a named insight from the result to `performance_analyze_insight`.
- **Cleanup.** Close the pages the program opened in a `finally` block, as the session-cleanup leaf describes.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `SKILL.md` | MCP | Lane choice: the CLI first, the MCP for capabilities the CLI does not ship |
| `assets/utcp-chrome-devtools-manuals.md` | Config | Registered `chrome_devtools_1`, `chrome_devtools_2`, `chrome_devtools_live` and `chrome_devtools_headless` manuals |
| `../mcp-aside-devtools/references/discovery-fixture-2026-07-16.json` | Evidence | A `list_tools()` snapshot that lists `lighthouse_audit` and the three trace tools |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `../manual-testing-playbook/hub-routing/lighthouse-performance-audit.md` | Manual playbook | Routing only: MT-013 proves a Lighthouse request reaches this mode. No scenario runs the audit or a trace yet |

### Related

- [Code Mode invocation](#code-mode-invocation): Code Mode Invocation
- [Session cleanup](#session-cleanup): Session Cleanup (MCP)
