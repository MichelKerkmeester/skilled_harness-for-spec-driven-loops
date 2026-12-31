---
title: "mcp-chrome-devtools: DOM AND SCREENSHOT"
description: "Feature catalog for the DOM AND SCREENSHOT category of the mcp-chrome-devtools skill."
version: 1.0.3.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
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
---

# mcp-chrome-devtools: DOM AND SCREENSHOT

4 features covering DOM inspection, JavaScript evaluation, and visual capture.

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
- [Raw CDP execution](feature-catalog-protocol-discovery.md#raw-cdp-execution)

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
- [Console logs](feature-catalog-console-and-network.md#console-logs)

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
- [Multi-viewport testing](feature-catalog-automation-and-performance.md#multi-viewport-testing)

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
- [Multi-viewport testing](feature-catalog-automation-and-performance.md#multi-viewport-testing)
