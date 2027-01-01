---
title: "mcp-chrome-devtools: MCP parallel instances"
description: "Feature catalog for MCP parallel instances."
version: 1.0.9.0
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

# mcp-chrome-devtools: MCP parallel instances

[All features](feature-catalog.md) · [Code Mode invocation](#code-mode-invocation) · [Dual-instance parallel](#dual-instance-parallel) · [Page management](#page-management) · [Context isolation](#context-isolation) · [Session cleanup](#session-cleanup) · [Live instance](#live-instance) · [Headless instance](#headless-instance) · [Lighthouse and performance trace](#lighthouse-and-performance-trace)

---

## Code Mode invocation

Use this to run any Chrome DevTools MCP tool from a Code Mode script. Every call goes through `call_tool_chain()` with the manual namespace, for example `chrome_devtools_1.chrome_devtools_1_navigate_page({ url: "..." })`.

**Example:** `chrome_devtools_1.chrome_devtools_1_navigate_page({ url: "https://example.com" })`

### How it works
- Call tools as `chrome_devtools_N.chrome_devtools_N_<tool>` inside `call_tool_chain()`, with the naming `{instance}.{instance}_{tool_name}`, for example `chrome_devtools_1.chrome_devtools_1_<tool>({ ... })`.
- The AI client sees only the 4 Code Mode tools instead of the 29 Chrome DevTools tools (~78k tokens natively, ~98% context reduction).
- Common tools cover navigation, screenshots, console messages, viewport resize, clicks, form fill, waits and page creation, selection and close.
- Prerequisite: Code Mode is configured and the chrome_devtools manuals are registered in `.utcp_config.json`.

### Limits
- Tool names use underscores. Confirm each name with Code Mode discovery. Never guess one.

### Source
| File | Type | Role |
|---|---|---|
| `SKILL.md` §3 | Document | Invocation pattern and available tools |
| `INSTALL-GUIDE.md` §4, §10 | Document | Code Mode provider model and tools reference |
| `assets/utcp-chrome-devtools-manuals.md` | Document | Registered-state snapshot of all four manuals |
| `manual-testing-playbook/mcp-parallel-instances/chrome-devtools-1-navigate.md` | Playbook | Opens example.com in instance 1 through Code Mode and checks the screenshot PNG (BDG-014) |

### Related
- [Dual-instance parallel](#dual-instance-parallel)
- [Session cleanup](#session-cleanup)

---

## Dual-instance parallel

Use this to drive two isolated browsers from one Code Mode script, for example production and staging side by side. The manuals `chrome_devtools_1` and `chrome_devtools_2` each run their own browser process, so one `call_tool_chain()` can navigate both and capture both screenshots.

**Example:**
```
chrome_devtools_1.chrome_devtools_1_navigate_page({ url: 'https://example.com' })
chrome_devtools_2.chrome_devtools_2_navigate_page({ url: 'https://example.org' })
```

### How it works
- Write the calls as plain synchronous JavaScript. A tool call returns its result directly and needs no `await`, though `@utcp/code-mode` 1.2.12 accepts one.
- Each instance is launched with `--isolated=true`, so there are no session conflicts.

### Limits
- Each tool call blocks until it returns, so the calls run one after another and `Promise.all` adds no concurrency.
- Two live browsers in one run is what the single-session `bdg` CLI cannot provide. `bdg` exposes one global `status`/`stop` lifecycle with no session selector, so work that needs two separate browsers routes through the MCP instances (references/cdp-patterns.md §8 makes this explicit).
- The `chrome_devtools_live` manual attaches to the user's own Chrome and the `chrome_devtools_headless` manual drives the headless signed-in browser. Neither is part of this pattern.

### Source
| File | Type | Role |
|---|---|---|
| `SKILL.md` §3 | Document | Isolated instances and parallel benefit |
| `INSTALL-GUIDE.md` §6, §8 | Document | Parallel instance patterns (Pattern 6, Example 5) |
| `references/cdp-patterns.md` §8 | Document | Sequential-only CLI boundary, MCP for parallelism |
| `manual-testing-playbook/mcp-parallel-instances/dual-instance-parallel.md` | Playbook | Drives both instances from one call and checks both screenshot PNGs (BDG-015) |

### Related
- [Context isolation](#context-isolation)
- [Code Mode invocation](#code-mode-invocation)
- [Live instance](#live-instance)
- [Headless instance](#headless-instance)

---

## Page management

Use this to work with several tabs inside one MCP instance. `new_page` opens additional pages, `select_page` switches the active page and `close_page` closes one.

### How it works
- This gives tab-level parallelism inside a single isolated browser, complementing the instance-level parallelism of the dual manuals.
- The playbook contract: open two pages, close the first, select the second and verify a subsequent `take_screenshot` still returns valid bytes.
- Confirm exact tool names with Code Mode discovery before invoking.

### Source
| File | Type | Role |
|---|---|---|
| `SKILL.md` §3 | Document | Page creation/selection/close in the tool list |
| `INSTALL-GUIDE.md` §10 | Document | MCP tools reference |
| `manual-testing-playbook/mcp-parallel-instances/close-and-select-page.md` | Playbook | Opens two pages, closes the first, selects the second and screenshots the survivor (BDG-016) |
| `manual-testing-playbook/mcp-parallel-instances/multi-tab-same-instance.md` | Playbook | Opens a second page in one instance and switches between the pages (BDG-017) |

### Related
- [Dual-instance parallel](#dual-instance-parallel)
- [Session cleanup](#session-cleanup)

---

## Context isolation

Use this when two instances must not share state. The manuals `chrome_devtools_1` and `chrome_devtools_2` run `chrome-devtools-mcp` with `--isolated=true`, so each gets its own browser process with independent cookie and storage state.

### How it works
- A cookie set in `chrome_devtools_1` never appears in `chrome_devtools_2`.
- Isolation is what makes parallel testing safe: no session conflicts between instances and per-instance auth states can differ, for example logged-in vs anonymous comparisons.
- The playbook verifies isolation by setting a cookie in instance 1 and proving `getCookies` on instance 2 does not return it.

### Source
| File | Type | Role |
|---|---|---|
| `SKILL.md` §3 | Document | `--isolated=true` key feature and benefits |
| `INSTALL-GUIDE.md` §4 | Document | UTCP config with isolation flag |
| `assets/utcp-chrome-devtools-manuals.md` | Document | Registered-state snapshot showing both flags |
| `manual-testing-playbook/mcp-parallel-instances/page-context-isolation.md` | Playbook | Sets a cookie in instance 1 and proves instance 2 cannot read it (BDG-018) |

### Related
- [Dual-instance parallel](#dual-instance-parallel)
- [Cookie management](features--cli.md#cookie-management)

---

## Session cleanup

Use this so no browser process leaks. Wrap Code Mode browser operations in `try/finally` so `close_page` runs even when a step throws. This is the MCP counterpart of the CLI's `trap "bdg stop" EXIT` pattern.

### How it works
- SKILL.md §3 "MCP Session Cleanup" makes the finally-block mandatory. §3 "Invocation Pattern" repeats it as part of the invocation contract.
- Unclosed pages hold browser processes open, the same leak class the CLI playbook detects with `pgrep -f chrome`.

### Source
| File | Type | Role |
|---|---|---|
| `SKILL.md` §3 | Document | Session cleanup rule and finally-block contract |
| `manual-testing-playbook/mcp-parallel-instances/close-and-select-page.md` | Playbook | Closes a page and confirms the surviving page still works (BDG-016) |
| `manual-testing-playbook/recovery-and-failure/cleanup-leak.md` | Playbook | Counts Chrome processes before and after stop to detect leaks (BDG-022) |

### Related
- [Session stop](features--cli.md#session-stop)
- [Cleanup leak detection](features--cli.md#cleanup-leak-detection)

---

## Live instance

Use this for signed-in work in the Chrome you already have open, such as the ClickUp editor pass. `chrome_devtools_live` runs `chrome-devtools-mcp --autoConnect` and attaches to that Chrome with its logins, because an isolated instance starts logged out on every run. The isolated manuals stay the default for every other MCP task.

### How it works
- The user turns on remote debugging once at `chrome://inspect/#remote-debugging`. Chrome may ask them to allow each new connection.
- The manual opens pages with `new_page({ url, background: true })`, which leaves the user's view as it is and selects the new page for later calls.
- It records the page ID that appears in `list_pages` after that call, selects that ID with `select_page({ pageId })` before navigating again and closes only that ID in a `finally` block.

### Limits
- It never finds its tab by URL, because the user may have the same page open.
- It never navigates, presses keys in or closes a tab it did not open.

### Source
| File | Type | Role |
|---|---|---|
| `SKILL.md` §3 "Live Instance (Your Own Chrome)" | Document | Setup, background-tab and own-tab rules |
| `assets/utcp-chrome-devtools-manuals.md` | Document | Registered `chrome_devtools_live` entry |
| `../../mcp-tooling/mcp-click-up/references/mcp-tools.md` §3 and §8 | Document | Readiness check and Chrome gap-pass programs that use it |
| `../../mcp-tooling/mcp-click-up/manual-testing-playbook/mcp-documents/divider-gap-pass.md` | Playbook | Chrome live run of the divider gap pass (MCP-M020) |

### Related
- [Session cleanup](#session-cleanup)
- [Page management](#page-management)

---

## Headless instance

Use this for signed-in work that must not touch any screen. `chrome_devtools_headless` runs `chrome-devtools-mcp --browserUrl http://127.0.0.1:9333`. It connects to the headless signed-in browser that the hub script `mcp-browser-use/shared/scripts/headless-profile.sh` starts, instead of launching its own. The isolated manuals stay the default for work that needs no login.

**Example:** `bash .skilled/skills/mcp-browser-use/shared/scripts/headless-profile.sh start --browser aside --json`

### How it works
- The script starts the browser with `--headless=new` and a loopback debug port. It prints the `browserUrl` this manual connects to.
- `start --browser aside` runs a copy of the user's Aside profile, so every Aside login works at once. `refresh` takes a new copy after the user signs in to another site.
- `start --browser chrome` runs a dedicated Chrome agent profile, because branded Chrome gives a copied data folder a different cookie key. The user signs that profile in once with `login --browser chrome --url <site>`, the one step that opens a window.
- Signed-in work then runs with no window, so it never changes a screen the user is looking at.
- `stop` ends the browser and keeps the profile folder. `wipe` deletes it.
- `bdg --chrome-ws-url <page websocket from /json/list>` attaches the CLI to the same browser.

### Limits
- Start the browser before the first call, because the manual fails to connect while nothing listens on port 9333.
- Both profiles default to port 9333, so one runs at a time and the script refuses a second start on a busy port.

### Source
| File | Type | Role |
|---|---|---|
| `SKILL.md` §3 "Headless Instance (Signed In, No Window)" | Document | Start order, profile models and the one-at-a-time rule |
| `assets/utcp-chrome-devtools-manuals.md` | Document | Registered `chrome_devtools_headless` entry |
| `../shared/scripts/headless-profile.sh` | Code | Starts, checks, stops and wipes the headless signed-in browser |
| `../shared/scripts/tests/headless-profile.test.sh` | Test | Exercises the script against a fake browser |
| `manual-testing-playbook/mcp-parallel-instances/headless-instance.md` | Playbook | Runs a signed-in page load through Code Mode with no window (BDG-023) |

### Related
- [Live instance](#live-instance)
- [Session cleanup](#session-cleanup)

---

## Lighthouse and performance trace

Use this to audit a page or measure its speed through Code Mode. `lighthouse_audit` scores accessibility, SEO, best practices and agentic browsing but excludes performance. The trace tools `performance_start_trace`, `performance_stop_trace` and `performance_analyze_insight` answer Core Web Vitals and load timing.

### How it works
- Both families run in the MCP lane only. The `bdg` CLI ships no Lighthouse command, so a Lighthouse or trace request uses Code Mode even when `bdg` is installed.
- `lighthouse_audit` returns Lighthouse scores, the failing audits and the DOM nodes they flag. It saves the full report to disk.
- Call the tools through `call_tool_chain()` with the manual namespace, for example `chrome_devtools_1.chrome_devtools_1_lighthouse_audit({ ... })`.
- **Lighthouse audit.** Open the page with `new_page`, run `lighthouse_audit`, then read the scores and the flagged nodes. Read the saved report for the full audit list.
- **Performance trace.** Start `performance_start_trace`, load or interact with the page, stop with `performance_stop_trace`, then pass a named insight from the result to `performance_analyze_insight`.
- **Cleanup.** Close the pages the program opened in a `finally` block, as the session-cleanup leaf describes.

### Limits
- The exposed tool set changes between releases and this leaf freezes no count. Confirm each name with `list_tools()` or `tool_info()` before the first call.

### Source
| File | Type | Role |
|---|---|---|
| `SKILL.md` | Document | Lane choice: the CLI first, the MCP for capabilities the CLI does not ship |
| `assets/utcp-chrome-devtools-manuals.md` | Document | Registered `chrome_devtools_1`, `chrome_devtools_2`, `chrome_devtools_live` and `chrome_devtools_headless` manuals |
| `../mcp-aside-devtools/references/discovery-fixture-2026-07-16.json` | Config | A `list_tools()` snapshot that lists `lighthouse_audit` and the three trace tools |
| `../manual-testing-playbook/hub-routing/lighthouse-performance-audit.md` | Playbook | Routing only: MT-013 proves a Lighthouse request reaches this mode. No scenario runs the audit or a trace yet |

### Related
- [Code Mode invocation](#code-mode-invocation)
- [Session cleanup](#session-cleanup)
