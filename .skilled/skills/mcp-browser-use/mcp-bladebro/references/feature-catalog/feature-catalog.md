---
title: "mcp-bladebro: Feature Catalog"
description: "Unified reference combining the complete feature inventory and current-reality reference for the mcp-bladebro mode: the CLI and MCP transports, the agent browser, the real-browser lanes, install and health, and the limits and safety gates."
last_updated: "2026-12-26"
version: 1.0.9.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "mcp-bladebro"
  - "bladebro feature catalog"
  - "bladebro capabilities"
  - "feature catalog"
---

# mcp-bladebro: Feature Catalog

This document combines the current feature inventory for the `mcp-bladebro` mode of the `mcp-browser-use` hub into a single reference. The root catalog acts as the mode's directory: it summarizes each capability area, describes what Bladebro does today, and points to the category files that carry the source and validation anchors.

## OVERVIEW

Use this catalog as the canonical inventory for the live `mcp-bladebro` surface. The numbered sections below group the mode by capability area, so a reader can move from a top-level summary into a category file without losing the lane and safety context.

Every entry is pinned to Bladebro v4.8.2. The behavior comes from the packet's `SKILL.md` and `references/`, which follow the upstream documentation, and the current reality comes from the recorded runs in `manual-testing-playbook/z_benchmark/reports/`. Execution detail, such as exact commands, expected signals and pass or fail criteria, lives in the [manual testing playbook](../../manual-testing-playbook/manual-testing-playbook.md).

Bladebro exposes five tools, `act`, `see`, `state`, `run` and `vision`, through two transports that share the same handlers. The CLI is the default. `bladebro mcp` through Code Mode is the fallback. The owned agent browser is the default lane, and the real-browser `rb` lanes run only on an explicit operator request. The installed `bladebro help` also lists commands this packet does not document, such as `nav`, `audit`, `audio`, `hermes` and `update`. They stay out of this catalog until the packet covers them.

## TRANSPORT

### CLI lane and output envelope

The `bladebro` CLI is the default transport, with a persistent daemon, a `--json` envelope carrying `ok`, `is_error` and `text`, and exit codes 0, 1 and 2.
The CLI is chosen when `command -v bladebro` succeeds and `bladebro doctor` passes. The first command starts a daemon that keeps one browser for later commands, `--no-daemon` runs one command with its own browser, and `bladebro stop` shuts the daemon down. The live macOS runs judged every CLI result by its exit code and its `ok` field.

See [features--browsers-and-transport.md](features--browsers-and-transport.md#cli-lane-and-output-envelope)

### MCP lane through Code Mode

`bladebro mcp` is a local stdio server with the same five tools, reached from Code Mode through the registered `bladebro` manual with synchronous calls.
Over stdio, `tools/list` names act, see, state, run and vision. Code Mode discovery exposed `bladebro.bladebro_{act,see,state,run,vision}`, and a live `bladebro_see` call returned the example.com text. A call written with `await` failed, so calls are synchronous. Callable names are confirmed again in each session.

See [features--browsers-and-transport.md](features--browsers-and-transport.md#mcp-lane-through-code-mode)

## AGENT BROWSER

### Agent-browser isolation

The Bladebro-owned agent-browser profile is the default lane, and `BLADE_HOME` or `BLADE_FRESH=1` isolates a task from ordinary Bladebro data.
Every agent-browser probe ran on the owned profile on macOS arm64 and passed. The default data root is `~/.local/state/blade`, and `bladebro doctor` prints the path that resolved. A running daemon keeps its launch settings, so isolation settings apply only to a daemon started after they are set.

See [features--browsers-and-transport.md](features--browsers-and-transport.md#agent-browser-isolation)

### Page reads

`see` reads a page without acting, returning the page model with refs, the main text, headings, text search, a scoped subtree, structured extraction or console and network logs.
`see content` and `see model` passed live on example.com with `ok: true` and exit 0, and the model listed a ref for the page's one link. Large results come back as an artifact path plus a paging receipt.

See [features--browsers-and-transport.md](features--browsers-and-transport.md#page-reads)

### Page actions

`act` targets a control by ref, selector, label, text or coordinates and runs one action, such as click, type, fill, press, eval or download.
`act click` by positional text and by `--text` both navigated once on example.com. An accepted click or submit dispatches once. After a disconnect leaves an outcome unknown, the destination is inspected before an action is sent again.

See [features--browsers-and-transport.md](features--browsers-and-transport.md#page-actions)

### Step plans

`run` executes a plan of reads, actions, branches and bounded loops in one call, and `act batch` runs a straight sequence.
A two-step plan that navigates and reads returned `"status":"completed"` with each step `ok`. A malformed step exits 1 with a usage error that names the valid actions. Completed actions stay in effect when a later step stops.

See [features--browsers-and-transport.md](features--browsers-and-transport.md#step-plans)

### Marked screenshots

`vision` saves a PNG and returns its `image_path`, optionally overlaid with numbered ref badges through `--marks`.
`vision --marks --json` passed live with an `image_path` to a PNG and a count of marked elements. The structural model is cheaper and gives actionable refs, so vision is the last resort.

See [features--browsers-and-transport.md](features--browsers-and-transport.md#marked-screenshots)

### Tabs, cookies and sessions

`state` lists and switches tabs, reads and sets cookies and web storage, saves and loads named sessions, and sets resource blocking.
`state tabs` passed live with the current tab marked. Cookie, storage and named-session data stay out of the repository and out of replies.

See [features--browsers-and-transport.md](features--browsers-and-transport.md#tabs-cookies-and-sessions)

## REAL BROWSER

### Lane selection and status

`rb use`, `rb profile` and `rb mode` choose the browser, the profile and the mechanism, and `rb status` shows the selection, all on explicit operator request only.
Selecting the Aside binary, a staged profile copy and `clone` passed live, with the status reading `STANDBY` before the lane turned on. The status labels the browser `Google Chrome (Chrome)` even with an Aside binary override.

See [features--browsers-and-transport.md](features--browsers-and-transport.md#lane-selection-and-status)

### Clone mode

`clone` imports the selected profile into a Bladebro-owned copy that refreshes from the real browser, which can stay open and is never written to.
`rb on` imported the copy and reported the lane `ON`, then `ACTIVE`. Reads on that lane failed in both recorded runs with the Aside binary, once on example.com and once on a signed-in site. Each read exited 1 with `Chrome launch failed: no page target available`. A 2026-12-16 run with a Chrome profile and `rb visible off` launched the clone as `--headless=new`, opened no window on any screen and kept the profile's cookies. No read on a stock Chromium binary is recorded yet.

See [features--browsers-and-transport.md](features--browsers-and-transport.md#clone-mode)

### Attach mode

Attach drives a browser the caller already runs on a fixed debug port, through the per-command `--port <N>` flag, and leaves that browser open.
Attaching to a running Aside on port 9333 passed in both recorded runs, once on example.com and once on a signed-in site. Each read-only content, model and eval read returned `ok: true` and exit 0, and a fixed port reported `webdriver=false`. While the port is open, any local process can drive that browser.

See [features--browsers-and-transport.md](features--browsers-and-transport.md#attach-mode)

### Pause, resume and switch back

`rb pause` blocks input, navigation, downloads, collection and tab work while reads, waits and eval continue, `rb resume` re-enables input, and `rb off` returns to the agent browser.
`rb off` passed live in both teardown runs. `rb pause` and `rb resume` appear in the upstream documentation and in `bladebro help rb`, and no recorded run exercised them.

See [features--browsers-and-transport.md](features--browsers-and-transport.md#pause-resume-and-switch-back)

## INSTALL AND HEALTH

### Pinned install and digest check

An operator-approved `npm install -g --ignore-scripts bladebro@4.8.2` adds the native binary through optional dependencies with no lifecycle script, and the SHA-256 of the native binary and of the two JS launcher files is checked against recorded digests before first use.
The pinned install passed live on macOS arm64, and the installed native binary matched the v4.8.2 sidecar digest. `scripts/install.sh` wraps the install with lifecycle scripts off, the launcher and native binary digest checks and the version check, and removes the install again on a mismatch. Nothing installs Bladebro without an operator yes.

See [features--install-and-safety.md](features--install-and-safety.md#pinned-install-and-digest-check)

### Health diagnostics

`bladebro doctor` reports the data root, the browser and the release state, and `scripts/doctor.sh` adds the pin, digest, MCP handshake and manual checks, all read-only.
`bladebro --version` reported 4.8.2 and `bladebro doctor` called Bladebro operational, with advisories for a profile folder created on first run and an available update. The run stayed on the pinned version. `scripts/doctor.sh` exits 1 only on a digest mismatch or a missing `bladebro` manual. After an automatic update it takes the digests from the record of that update.

See [features--install-and-safety.md](features--install-and-safety.md#health-diagnostics)

### Automatic update

`scripts/auto-update.sh` moves an existing npm install of Bladebro to the newest release after a digest check, a signature check and a test on a local page, and puts the old version back when the new one fails.
Twelve cases passed on macOS arm64 in throwaway copies of the 4.8.2 install, with 4.11.0 as the new release. They cover a good update with a rollback, a wrong digest, a failed test before and after the move, a daemon in use, two runs at once, a missing install and five states that a killed or an older run left. Six of them passed in a Linux arm64 container too. The macOS watch showed no browser window. The job runs on macOS through launchd. Linux has no job of its own.

See [features--install-and-safety.md](features--install-and-safety.md#automatic-update)

### Teardown and rollback

`rb off`, `rb forget` and `bladebro stop` return to the agent browser, wipe a clone and stop the daemon, and `npm uninstall -g bladebro` rolls the install back after an operator yes.
The lane reset passed live in both runs that turned the real-browser lane on, ending with the status `STANDBY`. The uninstall was skipped while it waits for operator approval, and Bladebro stays installed on the test host.

See [features--install-and-safety.md](features--install-and-safety.md#teardown-and-rollback)

## LIMITS AND SAFETY

### Capability gaps and handoffs

Bladebro has no HAR export, heap snapshot, performance trace, Lighthouse audit, raw CDP passthrough or cross-origin iframe content, so those requests go to the sibling modes.
`mcp-chrome-devtools` covers HAR, heap, trace, Lighthouse, raw CDP and CDP frame methods, and `mcp-aside-devtools` covers deterministic signed-in proof and Playwright frames. Extensions and session video recording are also outside the upstream tool surface.

See [features--install-and-safety.md](features--install-and-safety.md#capability-gaps-and-handoffs)

### Consent gates and blocked verdicts

Real-browser lanes and stealth runs need an explicit operator request, a chosen profile and a confirmed site, and a `blocked:` verdict ends the task without a retry.
The playbook puts these gates in front of every real-browser scenario, and the earliest run records document the operator's approval before the real-browser steps ran. No recorded run met a `blocked:` verdict. The rule to stop on one is binding packet guidance rather than observed behavior.

See [features--install-and-safety.md](features--install-and-safety.md#consent-gates-and-blocked-verdicts)
