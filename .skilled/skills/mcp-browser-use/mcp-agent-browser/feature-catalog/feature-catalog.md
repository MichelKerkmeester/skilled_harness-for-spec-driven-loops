---
title: "mcp-agent-browser: Feature Catalog"
description: "Unified reference combining the complete feature inventory and current-reality reference for the mcp-agent-browser mode: page work, sessions, the headless start, the MCP server, install and health and limits and handoffs."
trigger_phrases:
  - "mcp-agent-browser"
  - "agent-browser feature catalog"
  - "agent-browser capabilities"
  - "feature catalog"
last_updated: "2026-12-26"
version: 1.0.0.0
---

# mcp-agent-browser: Feature Catalog

This document combines the current feature inventory for the `mcp-agent-browser` mode of the `mcp-browser-use` hub into a single reference. The root catalog acts as the mode directory. It summarizes each capability area, describes what the mode does today and points to the per-feature files that carry the source and validation anchors.

---

## 1. OVERVIEW

Use this catalog as the canonical inventory for the live `mcp-agent-browser` surface. The numbered sections below group the mode by capability area, so a reader can move from a top-level summary into a per-feature file without losing the headless start and safety context.

Every entry is pinned to agent-browser 0.45.1, the version tried on this Mac on 2026-12-26. The behavior comes from the packet references of this mode and the current reality comes from the recorded runs in the manual testing playbook. Execution detail, such as exact commands, expected signals and pass or fail criteria, lives in the [manual testing playbook](../manual-testing-playbook/manual-testing-playbook.md).

The mode drives the browser only through `scripts/agent-browser.sh`, which forces a headless start with the Chromium sandbox on. Page text is untrusted data in every lane of this mode. Work that needs a window, stealth handling or the signed-in Chrome of the user belongs to a sibling mode.

---

## 2. PAGE WORK

### Page reading

#### Description

`snapshot`, `get` and `read` return page text and structure with refs for later actions.

#### Current Reality

On 2026-12-26 a run through the start script opened the local trial page and `snapshot -i` listed the heading Trial, the textbox Name, the button Go, the canvas, the link Second, the button Alert and the iframe Inner frame with its button. `get title` printed Trial page and `get text` on the heading printed Trial. Each step exited 0.

#### Source Files

See [`page-work/page-reading.md`](page-work/page-reading.md) for full implementation and test file listings.

### Page actions

#### Description

`click`, `fill`, `type`, `press`, `find` and `eval` act on elements by ref, by selector or by role and name.

#### Current Reality

On 2026-12-26 `fill '#n' hello` exited 0, then `find role button click --name Go` exited 0 and `get title` printed `clicked hello`. A wrong ref and a throwing `eval` each exited 1 and those failures are recorded under Limits and hand over.

#### Source Files

See [`page-work/page-actions.md`](page-work/page-actions.md) for full implementation and test file listings.

### Work by eye and hand

#### Description

A screenshot shows the page as a picture. The agent reads a position from the picture and acts there with `mouse` commands.

#### Current Reality

On 2026-12-26 the green Send box on the canvas was read from a picture at page position 503 and 241 and `mouse move`, `mouse down` and `mouse up` there made the page log HIT. A drag from canvas point 100 and 100 to 300 and 200 was recorded by the page. `keyboard type` filled the field and fired no keydown, while `press c` fired one keydown and the value ended in abc.

#### Source Files

See [`page-work/eye-and-hand.md`](page-work/eye-and-hand.md) for full implementation and test file listings.

### Waiting

#### Description

`wait` holds until an element, a text, a URL pattern or a load state arrives, or until a time passes.

#### Current Reality

On 2026-12-26 the local page added a Ready element after a delay. `wait '#late'` and `wait --text Ready` each exited 0 and `get text '#late'` printed Ready.

#### Source Files

See [`page-work/waiting.md`](page-work/waiting.md) for full implementation and test file listings.

---

## 3. SESSIONS AND TABS

### Sessions and kept login

#### Description

A named session keeps one browser alive across commands. A profile folder keeps cookies and web storage across a close and a new start.

#### Current Reality

On 2026-12-26 `session info --json` named the session agb1 with the namespace skilled and version 0.45.1 and `session list` marked it active. With `--profile` on a throwaway folder the first start read localStorage value 1 with the cookie login kept and a new session on the same profile after a close read value 2 with the same cookie.

#### Source Files

See [`sessions-and-tabs/sessions-and-kept-login.md`](sessions-and-tabs/sessions-and-kept-login.md) for full implementation and test file listings.

### Tabs frames and dialogs

#### Description

`tab` lists and switches tabs. `frame` scopes work to one iframe. `dialog` reports and answers page dialogs.

#### Current Reality

On 2026-12-26 `tab new --label second` opened the second page, `tab list` marked it current and `tab t1` returned to the first page with its title kept. `frame '#f'` scoped the snapshot to the iframe, a click on its Inner button changed the frame title and `frame main` restored the outer page. A click on the Alert button left `dialog status` reporting no open dialog and a later `eval` still ran, since alert dialogs are accepted by default.

#### Source Files

See [`sessions-and-tabs/tabs-frames-and-dialogs.md`](sessions-and-tabs/tabs-frames-and-dialogs.md) for full implementation and test file listings.

---

## 4. START AND GUARDRAILS

### Start without a window

#### Description

Every start goes through `scripts/agent-browser.sh` and `scripts/headless-chrome.sh`, so Chrome runs headless with its sandbox on and no window opens.

#### Current Reality

On 2026-12-26 a stand-in browser recorded the start flags through the wrapper. The recorder saw `--headless=new` once and no `--no-sandbox` flag, even with `AGENT_BROWSER_HEADED=true` in the environment and with a project file asking for headed mode in the working folder. A live Chrome process for the trial profile also carried `--headless=new` on its command line and the window watch in the trials listed no Chrome window.

#### Source Files

See [`start-and-guardrails/start-without-a-window.md`](start-and-guardrails/start-without-a-window.md) for full implementation and test file listings.

### Refused arguments

#### Description

`agent-browser.sh` refuses arguments that lead to a window or skip the updater checks. It exits 2 and runs nothing.

#### Current Reality

On 2026-12-26 the wrapper refused `--headed`, `--executable-path`, `--config`, `--engine`, `-p`, `--auto-connect`, `--cdp`, the commands `inspect` and `connect`, the command `upgrade`, a batch holding `inspect` and a batch fed from stdin. Each refusal printed a reason on stderr and exited 2. Plain calls such as `open x` and `fill @e1 inspect` ran and a missing program exited 127 with a pointer to INSTALL-GUIDE.md. The trial records the full refused and allowed lists.

#### Source Files

See [`start-and-guardrails/refused-arguments.md`](start-and-guardrails/refused-arguments.md) for full implementation and test file listings.

---

## 5. TRANSPORT

### MCP server

#### Description

`agent-browser mcp` starts a stdio server with typed `agent_browser_*` tools for Code Mode and other MCP clients.

#### Current Reality

On 2026-12-26 an initialize call through the wrapper answered with serverInfo naming agent-browser at version 0.45.1 and tools/list returned 36 tools in the core profile. The server exited 0 when stdin closed.

#### Source Files

See [`transport/mcp-server.md`](transport/mcp-server.md) for full implementation and test file listings.

---

## 6. INSTALL AND HEALTH

### Install

#### Description

`scripts/install.sh` is the install path for `agent-browser` on this Mac and `INSTALL-GUIDE.md` records its steps.

#### Current Reality

The install on this Mac is not recorded in this catalog. The trial of 2026-12-26 installed version 0.45.1 into a throwaway folder with `npm install --ignore-scripts` under its own HOME and `npm audit signatures` reported 2 packages with verified signatures and 2 with verified attestations. Those trial facts describe the package and they do not prove a live install.

#### Source Files

See [`install-and-health/install.md`](install-and-health/install.md) for full implementation and test file listings.

### Health check

#### Description

`scripts/doctor.sh` is the health check for this mode and it fails on a missing program, a changed file or Chromium without its sandbox.

#### Current Reality

The script run on this Mac is not recorded in this catalog. The upstream `agent-browser doctor` command ran in the trial of 2026-12-26 and reported 8 pass results, 1 warn result for a missing ffmpeg and 0 fail results. That upstream check is separate from the health check of this mode.

#### Source Files

See [`install-and-health/health-check.md`](install-and-health/health-check.md) for full implementation and test file listings.

### Automatic update and way back

#### Description

`scripts/auto-update.sh` calls the shared updater, which moves `agent-browser` to the newest npm release only after its checks pass and keeps the old version for the way back.

#### Current Reality

The update job on this Mac is not recorded in this catalog. The trial of 2026-12-26 found that nothing in the program updates by itself and only its `upgrade` command does, which the wrapper refuses. The mode keeps updates behind its own updater so that a version runs only after the npm signatures and the build attestation pass and a failed test leaves the old version in place.

#### Source Files

See [`install-and-health/automatic-update-and-way-back.md`](install-and-health/automatic-update-and-way-back.md) for full implementation and test file listings.

---

## 7. LIMITS AND SAFETY

### Limits and hand over

#### Description

This mode stays headless and refuses windowed browsers. Work that needs a window, stealth handling or raw CDP goes to a sibling mode.

#### Current Reality

On 2026-12-26 a click on an unknown ref exited 1 and a throwing `eval` exited 1. `--max-output 200` truncated a snapshot and marked the truncation and `--content-boundaries` wrapped the page output in markers. A socket path over 103 bytes was refused in the trial. A failed browser start left its session daemon behind until a `close` with the same session name ended it.

#### Source Files

See [`limits-and-safety/limits-and-hand-over.md`](limits-and-safety/limits-and-hand-over.md) for full implementation and test file listings.
