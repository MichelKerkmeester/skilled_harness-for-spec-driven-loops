---
title: "mcp-aside-devtools: DEVTOOLS PARITY"
description: "Feature catalog for the DEVTOOLS PARITY category of the mcp-aside-devtools skill."
version: 1.0.10.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "aside open tab"
  - "aside navigate"
  - "aside multi tab"
  - "aside attach browser tab"
  - "aside dom query"
  - "aside page evaluate"
  - "aside querySelector"
  - "aside dom inspection"
  - "aside screenshot"
  - "aside full page screenshot"
  - "aside element screenshot"
  - "aside pdf"
  - "aside console capture"
  - "aside network capture"
  - "aside page.on request"
  - "aside har"
  - "aside cookies"
  - "aside localStorage"
  - "aside sessionStorage"
  - "aside context cookies"
  - "aside performance"
  - "aside web vitals"
  - "aside navigation timing"
  - "aside lighthouse"
---

# mcp-aside-devtools: DEVTOOLS PARITY

A family that mirrors the Chrome DevTools capability surface (`mcp-chrome-devtools`) through the one lane Aside exposes for structured browser work: the Playwright-style `page` API inside `aside repl`. On `2.26.1206.512` console lines come from `page.console.logs()`, and network events come from the `request` and `response` page events. `page.on('console')` still throws. Three gaps remain: **no native HAR export**, **no built-in Lighthouse audit** and **no raw CDP**. `page.context` is undefined, so context cookies stay a gap too. A request for one of these goes to `mcp-chrome-devtools`.

| Feature | One-line description | Class | Canonical repl pattern |
|---|---|---|---|
| DOM inspection and JS eval | Query, evaluate and read structure | READ-ONLY | `snapshot(page)`, `page.evaluate`, `page.$eval` |
| Screenshots and PDF | Page capture and print | MUTATING (artifacts) | `page.screenshot({ path })`, `page.pdf({ path })` |
| Console and network capture | Console lines and request and response events. No native HAR | READ-ONLY | `page.console.logs()`, `page.on('request')`, `page.on('response')` |
| Cookies and storage | Page-visible cookie names and storage keys | READ-ONLY read, MUTATING write | `page.evaluate` over `document.cookie` and `localStorage`. `page.context` is undefined |
| Performance timing | Navigation and paint metrics. No Lighthouse | READ-ONLY | `page.evaluate(performance.getEntriesByType(...))` |
| Navigation and multi-tab | Open, attach, navigate and enumerate. No parallel isolation | MUTATING (browser-side) | `openTab`, `attachActiveBrowserTab`, `page.goto`, `tabs` |

See [DOM Inspection and JS Evaluation](#dom-inspection-and-js-evaluation), [Screenshots, Element Captures, and PDF](#screenshots-element-captures-and-pdf), [Console and Network Capture](#console-and-network-capture), [Cookies and Web Storage](#cookies-and-web-storage), [Performance Timing and Web Vitals](#performance-timing-and-web-vitals) and [Chrome DevTools capability -> Aside repl pattern](#chrome-devtools-capability---aside-repl-pattern).

## Chrome DevTools capability -> Aside repl pattern

**Navigation and Multi-Tab Management (DevTools parity)**

Chrome-DevTools page-lifecycle parity through the aside repl on Aside 2.26.1206.512: openTab, tabs, attachBrowserTab, attachActiveBrowserTab, closeTab, plus page.goto and waitForLoadState. Records each helper's evidence status, the single-session multi-tab surface and the honest gap on parallel isolated instances.

Chrome DevTools MCP's `new_page` / `select_page` / `navigate_page` / `list_pages` map onto Aside's tab helpers plus the Playwright page API. The tab helpers are `openTab(url)`, `tabs` (`Page[]`), `attachBrowserTab(targetId)`, `attachActiveBrowserTab()`, `getTabByTargetId(targetId)` and `closeTab(tab)`. The page methods are `page.goto()` and `page.waitForLoadState()`. `listBrowserTabs()` lists the user's open Aside Browser tabs without attaching.

Evidence status comes from [repl-api.md](../repl-api.md) section 3. `openTab` and `closeTab` ran in the REPL probe recorded on 2.26.1206.512 on 2026-12-06. `tabs`, `attachBrowserTab` and `getTabByTargetId` come from `aside guide repl` alone. `listBrowserTabs` and `attachActiveBrowserTab` exist on the build and were not called. Run `aside guide repl` before the first REPL call of a session, because it wins when it disagrees with this file.

Capability class: MUTATING (browser navigation, tab open, tab close). Honest gap: Aside has no parallel isolated-instance model. There is no `chrome_devtools_1` / `chrome_devtools_2` dual-manual. There is no `--isolated=true` equivalent. Several tabs inside one session are supported. Parallel isolated browsers are not. Keep one writer per account and profile.

`subProfiles` is the one separation Aside offers. It gives a separate cookie jar for a second account of one site. Use it for accounts of one site. Never use it to run two writers on the same account. See [Sub-profiles](features--repl-and-task.md#sub-profiles).

### How It Works

A fresh repl starts neutral, so `page` may be null. Bind first. Attach the user's active tab, attach a specific open tab, or open a new one. Run the script from a file:

```bash
aside repl --agent other --title "Tab navigation" --file nav.js
```

```js
// See what is already open before assuming a page (no attach)
const open = await listBrowserTabs();
console.log(JSON.stringify(open));

// Attach the user's current tab (preferred for a read-only "the page I'm on" request)
const p1 = await attachActiveBrowserTab();
console.log(p1.url());

// Or open a fresh tab: when no relevant tab exists, and for every step that clicks, types or presses keys
const p2 = await openTab('https://example.com'); // waits until interactive, mutates page and tabs
console.log(p2.url());

// Navigate and wait for load (DevTools navigate_page analog)
await page.goto('https://example.com/pricing', { waitUntil: 'load' });
await page.waitForLoadState('networkidle');
console.log(page.url());

// Viewport emulation (DevTools device-toolbar / Emulation.setDeviceMetricsOverride analog)
await page.setViewportSize({ width: 390, height: 844 }); // mobile
console.log(page.viewportSize());

// Enumerate this session's attached tabs, then close one
console.log(tabs.length);
await closeTab(p2); // closing the last tab leaves page null
```

`page.goto()` ran inside the capture probe recorded on 2.26.1206.512 on 2026-12-06. `page.waitForLoadState()` and `page.setViewportSize()` come from `aside guide repl` and were not called. Not yet run on 2.26.1206.512. Confirm each result on a bound session before relying on it.

Constraints. `attachBrowserTab` and `attachActiveBrowserTab` need a bound browser profile. A run is bound when it names a profile: `aside host profiles` lists the ids and `--profile <id>` selects one, and the MCP `browser_profiles` tool lists them for `profile_id`. Without that, a call answers `This task is not bound to a browser profile.` That is a binding failure and never an auth failure. Recovery is in [troubleshooting.md](../troubleshooting.md).

Use `openTab()` when no relevant tab exists, when the operator asks for a new page, and for every step that changes something. Never attach to the user's active tab for a step that changes something. Close only the tab you opened.

Working beside the user was measured on the 1.26 line on 2026-11-06 and not repeated on 2.x. There `openTab()` opened a background tab the user never saw, and the active tab in each of the user's windows was the same before and after. Inside that tab `document.visibilityState` was `visible` and `document.hasFocus()` was `true`, so `page.evaluate` and `page.keyboard.press` worked there. `chrome.tabs.create` was refused. Not yet run on 2.26.1206.512. The measurement is in [session-management.md](../session-management.md) section 6.

### Implementation

| File | Layer | Role |
|---|---|---|
| `references/repl-api.md` | Shared | REPL globals, reading order and the recorded, present or documented status of each tab helper |
| `references/session-management.md` | Shared | Browser-profile and sub-profile state, single-writer posture and the working-beside-the-user measurement |
| `references/troubleshooting.md` | Shared | PROFILE_UNBOUND classification (binding, not auth) |
| `references/discovery-fixture-2026-12-06.json` | Fixture | MCP tool inventory and server version recorded on 2.26.1206.512 |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/devtools-parity/navigation-multi-tab.md` | Manual playbook | ASD-021 attach or open, `page.goto`, `page.waitForLoadState` and multi-tab enumeration, with a SKIP-valid path when no session is bound |
| `manual-testing-playbook/repl-evidence/repl-open-tab.md` | Manual playbook | ASD-006 baseline deterministic tab open |

### Related

- [DOM Inspection and JS Evaluation](#dom-inspection-and-js-evaluation) covers reading a bound tab once attached
- [Console and Network Capture](#console-and-network-capture) covers listeners registered before navigation
- [Sub-profiles](features--repl-and-task.md#sub-profiles) covers the separate cookie jar for a second account of one site

## DOM Inspection and JS Evaluation

**DOM Inspection and JS Evaluation (DevTools parity)**

Chrome-DevTools DOM-panel and console-eval parity through the aside repl on Aside 2.26.1206.512: the recorded snapshot(page) object with tree, refs and diff, the reading order from repl-api, ref ids as locator ids and page.evaluate read back through page.console.logs(). Aside has no typed aside dom subcommand.

Chrome DevTools' Elements panel and Console eval map onto the `aside repl` through a Playwright-like `page`. `page` is a recorded global on `2.26.1206.512`, and `aside guide repl` is its contract, so read [repl-api.md](../repl-api.md) before the first call. There is no typed `aside navigate`, `aside dom`, `aside screenshot`, `aside console` or `aside network` subcommand ([aside-cli-reference.md](../aside-cli-reference.md) section 2). Deterministic page work goes through the REPL. This is the honest analog of `bdg dom query` and `bdg dom eval`: the same capability, expressed as Playwright calls rather than as a command group.

Capability class: READ-ONLY against the page. Keep an inspection expression read-only. An evaluation that writes does change the page. The primary read path is `snapshot(page)`. On `2.26.1206.512` it returned an object with the keys `tree`, `refs` and `diff`. That result was recorded on 2026-12-06. Prefer a snapshot over a screenshot for reading structure, because the snapshot carries the element refs the browser agent acts on.

Pass `--agent other --title "<short task name>"` on every `aside repl` call, so the user sees which agent is using their browser and why.

### How It Works

Read a page in the order [repl-api.md](../repl-api.md) section 4 gives. Take the interactive snapshot first. Take a full snapshot when the narrowed one is not enough. Snapshot once more only when the page is still changing. Use a screenshot for a visual check. Print `tree` first. Print `diff` after an action.

```bash
aside repl --agent other --title "Inspect the DOM" --file dom.js
```

```js
// A fresh `aside repl` starts with `page` unset, so open a tab first.
await openTab('https://example.com');

// 1. Interactive snapshot. Recorded: object with tree, refs and diff.
const s1 = await snapshot(page, { interactive: true });
console.log(s1.tree);

// 2. Full snapshot, and a scope narrowed by CSS selector.
const s2 = await snapshot(page);
console.log(s2.tree);
const s3 = await snapshot(page, { selector: '[role="dialog"]' });
console.log(s3.tree);

// 3. Page-context JS, the DevTools Console-eval analog.
await page.evaluate(() => console.log(document.title));
const logs1 = await page.console.logs();
console.log(logs1.map(e => e.message));

// 4. Visual check without ref ids. Recorded: PNG bytes written under ./artifacts/.
await page.screenshot({ path: './artifacts/dom.png' });
```

The snapshot options are `interactive` for interactive elements only and `showHidden`. Add one of `ref` or `selector` to narrow the scope. `selector` takes a CSS selector such as `[role="dialog"]`, not a role name. `page.evaluate` runs the code in page context. Read its `console.log` lines back with `page.console.logs()`, which returns entries with `level`, `message` and `timestamp`.

Recorded on `2.26.1206.512` on 2026-12-06: the `snapshot(page, { interactive: true })` result shape, a `page.evaluate` call that printed into the page console, `page.console.logs()` returning that line and `page.screenshot` writing PNG bytes. Not yet run on 2.26.1206.512: a snapshot narrowed by `selector`, `showHidden` or `ref`, a `page.locator(...)` read and `annotatedScreenshot(page)`.

Ref ids such as `e12` are virtual locator ids. Pass one to `page.locator('e12')`. Never mix one into a CSS selector. A new snapshot invalidates every earlier ref id, so take a fresh snapshot after each action. An action is unconfirmed until a fresh snapshot shows the expected state. `openTab()` and `click()` already wait for the page to settle, so add no `sleep()` right after them. Prefer a locator action with a ref id over `page.evaluate()` for interaction. Print a snapshot whole. The REPL warns when a script cuts one with `slice()` or `substring()`. It truncates a long one itself with a notice.

`page` starts unset. Call `openTab(url)` or attach a tab before the first read. When the user means a page that is already open, call `listBrowserTabs()` first and attach the match. Use `attachActiveBrowserTab()` only when the user asks about the current page. `page.context` is undefined on this build, so a context cookie read stays a gap. Read page-visible cookie names and storage keys with `page.evaluate`. Record names and keys only.

`aside repl` exits 1 when the code throws, so read the output. Exit 0 alone is not a pass signal. A one-shot `aside repl` closes its session when the command ends, so check a written file inside the same command. To continue a task, run `aside session resume <id> "<prompt>"`. There is no `--session` flag. Keep private page text out of saved evidence. Never paste a cookie, memory or history value into a report.

### Implementation

| File | Layer | Role |
|---|---|---|
| `references/repl-api.md` | Reference | The REPL globals with their status, the reading order and the recorded snapshot, evaluate and screenshot behavior (§3, §4, §5) |
| `references/aside-cli-reference.md` | Shared | `aside repl` options, the exit codes and the rule that no typed `aside dom` subcommand exists (§2, §3) |
| `references/aside-2-0-research-2026-12-06.md` | Research | The probe list behind every recorded claim on this page (§3) |
| `references/discovery-fixture-2026-12-06.json` | Fixture | MCP tool inventory on `2.26.1206.512`. The `repl` tool requires only `code`, so the same sandbox runs over MCP |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/devtools-parity/dom-query-inspection.md` | Manual playbook | ASD-016 DOM query + evaluate + snapshot round trip |

### Related

- [Repl](features--repl-and-task.md#repl) covers the deterministic evidence lane this parity family extends
- [Screenshots, Element Captures, and PDF](#screenshots-element-captures-and-pdf) covers visual capture, and [Chrome DevTools capability -> Aside repl pattern](#chrome-devtools-capability---aside-repl-pattern) covers binding a tab first

## Screenshots, Element Captures, and PDF

**Screenshots, Element Captures, and PDF (DevTools parity)**

Chrome-DevTools visual-capture parity through the aside repl: page.screenshot and page.pdf as recorded on build 2.26.1206.512, the artifact bytes as the only proof, the option parity that is not yet run and annotatedScreenshot as the Aside-native visual check.

Chrome DevTools' capture-screenshot, capture-full-size and capture-node commands cover a page image, a full-page image and a single-element image. `aside repl` exposes two page-level calls, `page.screenshot(options?)` and `page.pdf(options?)`, plus `annotatedScreenshot(page)` for an image with ref ids drawn on it. Recorded on 2.26.1206.512 on 2026-12-06: `page.screenshot({ path: './artifacts/probe.png' })` wrote 84,637 bytes that start with the PNG signature, and `page.pdf({ path: './artifacts/p.pdf' })` wrote a file that starts with `%PDF`. Section 5 of [`repl-api.md`](../repl-api.md) is the current record. Section 3 of [`aside-2-0-research-2026-12-06.md`](../aside-2-0-research-2026-12-06.md) lists the probes that were run.

No per-element capture call is recorded on 2.26.1206.512. `annotatedScreenshot(page)` exists on the build as a function and was not called there. So element capture is documented but not recorded: the `repl` tool exposes `locator.screenshot(options?)`, which captures a single element and was not run on 2.26.1206.512. Not yet run on 2.26.1206.512.

Capability class: MUTATING (writes artifacts to operator-directed paths). The honesty rule is unchanged. An artifact is proven by its bytes. A PNG is a non-empty file whose first four bytes are `89 50 4e 47`. A PDF starts with `%PDF`. A successful tool response never substitutes for the file check.

### How It Works

Write files under `./artifacts/` in the session folder, which `pwd` prints. A one-shot `aside repl "<code>"` closes its session when the command ends, so a written file is checked inside the same command. A shell check afterwards finds nothing. Pass `--agent other --title "<short task name>"` on the call so the user sees who is using their browser. Run the block below from a file with `aside repl --agent other --title "capture evidence" --file capture.js`.

The calls in this block use the recorded path-only form. The byte check is the point of the block, not the tool response:

```js
await openTab('https://example.com');
await fs.mkdir('./artifacts', { recursive: true });
try {
  // DevTools "capture screenshot" analog, in the recorded path-only form
  await page.screenshot({ path: './artifacts/page.png' });

  // Print to PDF, the Playwright print path, with no native DevTools equivalent
  await page.pdf({ path: './artifacts/page.pdf' });

  const png = await fs.readFile('./artifacts/page.png');
  const pdf = await fs.readFile('./artifacts/page.pdf');
  console.log(JSON.stringify({
    png: { size: png.length, magic: png.subarray(0, 4).toString('hex') },
    pdf: { size: pdf.length, head: pdf.subarray(0, 4).toString('latin1') }
  }));
} finally {
  for (const f of ['page.png', 'page.pdf']) {
    await fs.rm('./artifacts/' + f, { force: true });
  }
}
```

Delete the files in a `finally` block, because either one can show a signed-in page. Verify every capture inside the same evaluation: size above zero, `89504e47` for a PNG and `%PDF` for a PDF. Keep a single writer per account and profile, as section 6 of [`session-management.md`](../session-management.md) explains. Redact sensitive on-screen content from any artifact you share.

The recorded run passed only `path` to each call. It passed no `fullPage`, no `clip`, no PDF `format` and no `type`. Those option names came from the 1.26 line's discovery fixture and are not part of the 2.26 record. Read `aside guide repl` and confirm each name before relying on it. The DevTools option parity for `fullPage`, `clip`, element capture and PDF `format` is unproven. Not yet run on 2.26.1206.512.

On the 1.26 line the REPL confined file writes to its session folder, which `pwd` prints. A `/tmp` screenshot path was redirected there with a `[WARN]` line. `page.pdf` refused a `/tmp` path as escaping the session directory. That behavior is not in the 2.26 record. Not yet run on 2.26.1206.512. Keep both paths relative to `./artifacts/` on any build.

`annotatedScreenshot(page)` is the Aside-native visual check. It draws ref ids on the image, so it pairs with a snapshot, and it has no direct DevTools analog. Not yet run on 2.26.1206.512.

### Implementation

| File | Layer | Role |
|---|---|---|
| `references/discovery-fixture-2026-07-16.json` | Fixture | Capture option lists from the 1.26 line, kept as history and not as a 2.x contract |
| `examples/repl-evidence-capture.sh` | Example | Open, screenshot and PNG-magic check in one `aside repl` evaluation, with the CLI form and `--agent`/`--title`. It ran on 2.26.1206.512 on 2026-12-06 and printed a PASS line for an 84,666-byte PNG |
| `references/repl-api.md` | Reference | Section 5 holds the recorded screenshot and PDF writes. Section 3 marks each capture call as recorded, present or documented |
| `references/aside-2-0-research-2026-12-06.md` | Research record | Section 3 lists the capture probes that were run on 2.26.1206.512 |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/devtools-parity/screenshot-pdf-capture.md` | Manual playbook | A page-level PNG and a PDF in one evaluation, each checked by its own bytes |
| `manual-testing-playbook/repl-evidence/repl-screenshot-artifact.md` | Manual playbook | Baseline screenshot artifact verification in the REPL evidence lane |

### Related

- [Repl](features--repl-and-task.md#repl) is the core evidence lane. This file covers the visual-capture calls.
- [repl-api.md](../repl-api.md) section 5 records the screenshot and PDF writes and the magic-byte rule.
- [Performance Timing and Web Vitals](#performance-timing-and-web-vitals) covers the non-visual measurement parity

## Console and Network Capture

**Console and Network Capture (DevTools parity)**

Chrome-DevTools Console and Network panel parity in the aside repl on Aside 2.26.1206.512. page.console.logs() returns console lines and page.on('console') throws. page.on('request') and page.on('response') deliver network events. There is no native HAR export, so a script assembles its own JSON.

Chrome DevTools' Console list and Network panel map onto Playwright calls in the `aside repl`. Earlier research flagged console and network capture as UNKNOWN, because Aside exposes no dedicated console or network tool. The discovery fixture ([`../../references/discovery-fixture-2026-07-16.json`](../discovery-fixture-2026-07-16.json)) suggested the `page.on` listeners for console, request and response. The 1.26 line rejected all three.

**Recorded result on Aside 2.26.1206.512 (2026-12-06).** `page.on('console')` throws with: page event "console" is not supported. Read page.console.logs() instead. `page.console.logs()` returned one entry with `level`, `message` and `timestamp` after a `console.log` in the page. `page.on('request')` and `page.on('response')` registered. One `page.goto` after them produced two requests and two responses with status 200. Both captures work on this build, each through a different call.

Capability class: READ-ONLY. Listeners only observe. There is **no native HAR export** (contrast `bdg network har`). A script can collect request and response records from the two listeners and write its own JSON file. That file is assembled by the script. It is not a HAR that Aside produced.

### How It Works

Three rules govern the form below. Register the network listeners before the navigation that should produce the events. Read console lines with `page.console.logs()` after the page logs them. Keep the `page.on('console')` call inside a `try`/`catch` only to show the recorded failure.

Run the script from a file:

```bash
aside repl --agent other --title "console and network capture" --file capture.js
```

```js
await openTab('https://example.com');

const net = [];
let consoleListener = 'registered';

try {
  // The console event is unsupported on 2.x, so this call throws and the catch records the error
  page.on('console', () => {});
} catch (e) {
  consoleListener = 'UNSUPPORTED: ' + e.message;
}

// Both network events deliver, so register them before the navigation they should see
page.on('request', r => net.push({ phase: 'req', url: r.url(), method: r.method() }));
page.on('response', r => net.push({ phase: 'res', url: r.url(), status: r.status() }));

await page.evaluate(() => console.log('capture sentinel'));
await page.goto('https://example.com/');

const logged = await page.console.logs();
const consoleLines = logged.map(l => ({ level: l.level, message: l.message, timestamp: l.timestamp }));
console.log(JSON.stringify({ consoleListener, consoleLines: consoleLines.slice(0, 20), net: net.slice(0, 20) }));
```

The `page.on('console')` call throws on 2.26.1206.512. The `page.console.logs()` call returns the lines instead. Each console entry carries `level`, `message` and `timestamp`. The recorded run read two requests and two responses with status 200 through the two network listeners.

The 2026-12-06 run did not write the collected records to a file, so that step is Not yet run on 2.26.1206.512. A script that saves one may write it under `./artifacts/`. Name the result "Playwright event capture, HAR-equivalent assembled by the caller". Never call it a HAR export.

On the 1.26 line all three listeners threw. A script that must run on both builds wraps each listener in its own `try` and `catch` and reports the outcome per event.

Constraints: needs a bound tab. Redact cookies and credentials from saved evidence. Also redact request and response headers and bodies. Record names, urls and status codes only. Never claim parity with a dedicated console tool or with a native HAR file.

### Implementation

| File | Layer | Role |
|---|---|---|
| `references/discovery-fixture-2026-07-16.json` | Fixture | Shows `page` is a Playwright `Page`, with `aside.aside.repl` as the only Aside browser tool on the 1.26 line |
| `references/discovery-fixture-2026-12-06.json` | Fixture | Records the default and memory MCP tool inventories on 2.26.1206.512 |
| `references/repl-api.md` | Reference | §5 records the console, network and HAR behavior on 2.26.1206.512 |
| `references/aside-2-0-research-2026-12-06.md` | Research record | §3 lists the REPL capture probe that was run on 2026-12-06 |
| `references/aside-online-research-2026-07-17.md` | Reference | Earlier build record. §8 moves console and network capture from UNKNOWN to pattern-documented for the 1.26 line |
| `references/troubleshooting.md` | Shared | §4 fail-closed policy for the console gap and the HAR gap |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/devtools-parity/console-log-capture.md` | Manual playbook | ASD-026 console read through `page.console.logs()` (SKIP-valid without a bound session) |
| `manual-testing-playbook/devtools-parity/console-network-capture.md` | Manual playbook | ASD-018 console and network event capture on 2.26.1206.512 (SKIP-valid without a bound session) |
| `manual-testing-playbook/probes-and-gaps/console-probe.md` | Manual playbook | ASD-012 guarded console probe on 2.26.1206.512, with the 1.26 line kept as history |
| `manual-testing-playbook/probes-and-gaps/network-probe.md` | Manual playbook | ASD-013 guarded network probe, with the HAR gap |

### Related

- [Cookies and Web Storage](#cookies-and-web-storage) covers page-visible cookie names and storage keys
- [Performance Timing and Web Vitals](#performance-timing-and-web-vitals) covers timing measurement without a Lighthouse export

## Cookies and Web Storage

**Cookies and Web Storage (DevTools parity)**

Chrome-DevTools Application-panel parity through the aside repl on Aside 2.26.1206.512. Page-visible cookie names and localStorage/sessionStorage keys through page.evaluate, values redacted. page.context is undefined on 2.26.1206.512, so context cookies stay a gap.

Chrome DevTools' Application panel (Cookies, Local Storage, Session Storage) maps onto `page.evaluate` in the repl. The discovery fixture ([`../../references/discovery-fixture-2026-07-16.json`](../discovery-fixture-2026-07-16.json)) confirms `page` is a real Playwright `Page`. That suggested `page.context().cookies()` and `page.context().addCookies()` as the `bdg network getCookies` and `Network.setCookie` analogs. `page.context` is undefined on 2.26.1206.512, so neither call is available.

**Recorded result on Aside 2.26.1206.512 (2026-12-06).** The probe read `typeof page.context` against `https://example.com` and it came back undefined. The probe did not call `page.context()`. Context cookies, including HttpOnly ones and their domains, cannot be read this way. `addCookies()` is unavailable for the same reason. The `page.evaluate` read of page-visible cookie names and storage keys is not among the probes the research record lists. Not yet run on 2.26.1206.512. A run on the 1.26 line, on 2026-11-22, read those names and keys without error. Retry `page.context().cookies()` only when a later build reports `typeof page.context` as `"function"`.

Capability class: READ-ONLY for reads of cookie names and storage keys, MUTATING for writes such as `localStorage.setItem`. Cookies and storage are sensitive. Redact values from every log, transcript, saved capture, report and reply. Record names and keys only (SKILL.md ALWAYS rule 8). Saved password values stay hidden from the agent, per `references/session-management.md` section 4.

### How It Works

The read below opens its own tab, records whether the context API exists and reads names and keys only. The API check was recorded on 2.26.1206.512 on 2026-12-06. The name and key reads are not among the probes the research record lists. Not yet run on 2.26.1206.512. The storage write after the read has not been run either.

Run it from a file:

```bash
aside repl --agent other --title "Read cookie names and storage keys" --file cookies.js
```

```js
await openTab('https://example.com');
// Records the context-cookie gap instead of calling page.context(), which is unavailable
const contextApi = typeof page.context;
// Page-visible cookie names and storage keys, with values left out
const st = await page.evaluate(() => ({
  cookieNames: document.cookie.split('; ').filter(Boolean).map(c => c.split('=')[0]),
  local: Object.keys(localStorage),
  session: Object.keys(sessionStorage),
}));
console.log(JSON.stringify({ contextApi, cookieNames: st.cookieNames, storage: { local: st.local, session: st.session } }));

// Write a storage key (MUTATING)
await page.evaluate(() => localStorage.setItem('demo', '1'));
console.log('storage set');
```

`aside repl` exits 1 when the code throws, so read the output. Exit 0 alone is not a pass signal. `document.cookie` cannot see HttpOnly cookies or cookie domains, and the probe ran against a plain example page, not a signed-in site. Reading context cookies and injecting a cookie through `addCookies()` are gaps on 2.26.1206.512.

Constraints: needs a bound tab. Choose a browser profile with `aside host profiles` and `--profile <id>`. The `--account u0:<PROFILE_ID>` form works too. Add `--host <id-or-name>` when the session runs on a remote host, and pick the profile from `aside host profiles` on that host. Over MCP, use the `browser_profiles` tool with `profile_id`. An existing session keeps the profile it started with. Aside has no isolated browser instance, so do not expect a `chrome_devtools_1`-style split. Cookie and storage state stays inside the browser profile. A Sub-profile gives a second account of one site its own cookie jar. It is not a way to run two writers on one account. Keep one writer per account and profile. Redact all values. Log names and keys only unless the operator explicitly needs a value.

### Implementation

| File | Layer | Role |
|---|---|---|
| `references/discovery-fixture-2026-07-16.json` | Fixture | Proves `page` is a Playwright `Page` |
| `references/discovery-fixture-2026-12-06.json` | Fixture | Records the MCP tool inventory on 2.26.1206.512, where `repl` requires only `code`, so the same sandbox runs over MCP |
| `references/repl-api.md` | Shared | §5 records the `page.context` gap and the `page.evaluate` read. §7 records the Sub-profile cookie jar |
| `references/session-management.md` | Shared | §2 records the profile binding and §6 the one-writer-per-profile posture. §4 records that saved password values stay hidden |
| `references/aside-2-0-research-2026-12-06.md` | Research | §3 lists every probe that ran. The `page.context` check is among them, the name and key reads are not |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/devtools-parity/cookies-storage.md` | Manual playbook | ASD-019 context-cookie check plus the cookie-name and storage-key read, with values redacted (SKIP-valid without a bound session) |

### Related

- [Console and Network Capture](#console-and-network-capture) covers the request and response events recorded on 2.26.1206.512
- [Chrome DevTools capability -> Aside repl pattern](#chrome-devtools-capability---aside-repl-pattern) covers binding a tab before reading its state

## Performance Timing and Web Vitals

**Performance Timing and Web Vitals (DevTools parity)**

Chrome-DevTools Performance parity through the aside repl with page.evaluate over the Performance API: navigation timing, resource entries and paint metrics. The Lighthouse gap stays. Aside has no built-in Lighthouse audit, no trace recorder and no raw CDP, so a Lighthouse-parity run needs external tooling.

Chrome DevTools' Performance panel and the Chrome DevTools MCP's `performance_start_trace` and `lighthouse_audit` map only PARTIALLY onto Aside. Timing metrics come from `page.evaluate` over the browser Performance API: navigation timing, resource entries and paint metrics. The default `aside mcp` server lists four tools on 2.26.1206.512: `exec`, `repl`, `browser_profiles` and `memory_search`. None of them runs a Lighthouse audit. A DevTools performance trace has no dedicated tool in that list.

That is the honest gap. Timing metrics through the Performance API are available. A Lighthouse score is not, so a Lighthouse-parity run needs external tooling, such as a separate Lighthouse run against the URL. A request for a Lighthouse score, for raw CDP or for an isolated browser instance routes to `mcp-chrome-devtools`, because Aside has none of the three.

Capability class: READ-ONLY. Measurement only. `page.evaluate` runs page-context JavaScript, and it was recorded on 2.26.1206.512 on 2026-12-06 inside the REPL capture probe. The Performance API calls in section 2 were not run. Not yet run on 2.26.1206.512. The Lighthouse gap rests on the recorded tool inventory and not on a failed call.

### How It Works

`page` starts unset. Open a tab inside the same evaluation with `openTab(url)`. A separate call must attach a tab first. `aside repl` exits 1 when the code throws, so read the output. Exit 0 alone is not a pass signal.

Run the code from a file:

```bash
aside repl --agent other --title "Measure page load timing" --file perf.js
```

```js
// Navigation timing (DevTools "Timing" / performance_start_trace analog, coarse)
const nav = await page.evaluate(() => {
  const [n] = performance.getEntriesByType('navigation');
  return n ? { ttfbMs: n.responseStart, domContentLoadedMs: n.domContentLoadedEventEnd, loadMs: n.loadEventEnd } : null;
});
console.log(JSON.stringify(nav));

// Paint / web-vitals-style metrics
const paint = await page.evaluate(() =>
  performance.getEntriesByType('paint').map(p => ({ name: p.name, startMs: p.startTime }))
);
console.log(JSON.stringify(paint)); // includes first-contentful-paint

// Slowest resources (Network waterfall analog, coarse)
const slow = await page.evaluate(() =>
  performance.getEntriesByType('resource')
    .map(r => ({ name: r.name, durationMs: Math.round(r.duration) }))
    .sort((a, b) => b.durationMs - a.durationMs).slice(0, 10)
);
console.log(JSON.stringify(slow));
```

Honest gap wording: report these as "Performance-API timing metrics", never as a Lighthouse score or a DevTools performance trace. If a Lighthouse-parity audit is required, state that Aside does not provide it and route to external Lighthouse tooling.

An empty `paint` list or a `loadMs` of 0 means the load event had not fired when the read ran. Register `page.on('load', fn)` before the `page.goto`, then read the entries after the listener fires. `load` is one of the supported page events that the `page.on('console')` error names. Report numbers and verdicts only. Keep cookie, memory and history values out of the report.

Not yet run on 2.26.1206.512.

### Implementation

| File | Layer | Role |
|---|---|---|
| `references/discovery-fixture-2026-12-06.json` | Fixture | Records the default inventory of four tools on 2.26.1206.512, none for a Lighthouse audit or a trace |
| `references/repl-api.md` | Shared | §5 records `page.evaluate` and lists the supported page events |
| `references/troubleshooting.md` | Shared | §4 keeps the Lighthouse, raw CDP and isolated-instance gaps fail-closed |
| `references/aside-2-0-research-2026-12-06.md` | Research | §3 lists every probe that ran. No performance probe is among them |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/devtools-parity/performance-timing.md` | Manual playbook | ASD-020 Performance-API timing capture plus the Lighthouse-gap assertion. Not yet run on 2.26.1206.512. SKIP-valid without a bound session |

### Related

- [Console and Network Capture](#console-and-network-capture) covers the `page.on('request')` and `page.on('response')` events for request-level timing
- [DOM Inspection and JS Evaluation](#dom-inspection-and-js-evaluation) covers the `page.evaluate` primitive these metrics build on
