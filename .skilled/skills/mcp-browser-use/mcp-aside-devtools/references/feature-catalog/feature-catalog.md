---
title: "mcp-aside-devtools: Feature Catalog"
description: "Unified capability inventory for the mcp-aside-devtools orchestrator on Aside 2.x: the task, repl, mcp, memory, install, troubleshoot and headless domains plus the DevTools-parity family, mapped over the agent-task CLI, the deterministic REPL and the registered Aside MCP manual, with the mutation class and the evidence status of each capability."
last_updated: "2026-12-06"
version: 1.1.6.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "aside"
  - "aside feature catalog"
  - "aside capabilities"
  - "aside chrome devtools parity"
  - "aside error"
  - "aside not working"
  - "aside troubleshoot"
  - "aside unbound profile"
  - "aside memory search"
  - "aside memory list"
  - "aside history search"
  - "aside mcp memory"
  - "aside headless"
  - "headless aside profile"
  - "signed-in headless browser"
  - "aside without a window"
  - "chrome_devtools_headless aside"
---

# mcp-aside-devtools: Feature Catalog

This document is the canonical capability inventory for the `mcp-aside-devtools` skill. The root catalog is the directory. It maps the Smart Router intent domains from `../../ROUTER.md` onto the lanes the skill routes between: the natural-language agent task, the deterministic Playwright-style REPL, read-only memory and history, and the Aside MCP server through Code Mode. Every capability below traces to the packet's references, examples or playbook scenarios.

> **Registration status (read first).** The `aside` UTCP manual **is registered** in `.utcp_config.json`. The snapshot is [`../assets/utcp-aside-manual.md`](../../assets/utcp-aside-manual.md). Code Mode `list_tools()` listed four registry names on 2026-12-06: `aside.aside.exec`, `aside.aside.repl`, `aside.aside.browser_profiles` and `aside.aside.memory_search`. The fixture is [`../../references/discovery-fixture-2026-12-06.json`](../discovery-fixture-2026-12-06.json). Inside `call_tool_chain` the TypeScript form is `aside.aside_repl(args)`. Only that callable was confirmed with `tool_info()`, so confirm the other three before their first use. Rediscover in each session, because `tools.listChanged` is true.

> **Verification note.** The command surface and the MCP inventory are evidence for build `2.26.1206.512`, recorded on 2026-12-06. [`aside-2-0-research-2026-12-06.md`](../aside-2-0-research-2026-12-06.md) says which claims were run, which were read from the installed help and which come from Aside's docs alone. Capture `aside --help` and run `tools/list` again before relying on a flag or a tool name.

## OVERVIEW

Use this catalog as the inventory for the `mcp-aside-devtools` surface. The numbered sections group the capability areas, so a reader can move from the summary into one area without losing the lane context.

The surface has one prerequisite and four lanes. Everything depends on the **installed, signed-in `aside` binary**. The CLI installs on macOS and Linux, and a Linux host drives an Aside app on another machine through a remote host. Aside's own models fail closed when the account is signed out. From there the router picks a lane. A goal goes to `aside exec`. A deterministic step that must leave evidence goes to `aside repl`. The user's own context comes from `aside memory` and `aside history`. Work chained with other Code Mode tools goes through the registered `aside` manual.

Some things stay out of scope. This skill never installs or updates the binary implicitly. It never registers a second `aside` manual. It never invents typed subcommands: `aside navigate`, `aside dom`, `aside screenshot`, `aside console` and `aside network` do not exist. It never calls a script-assembled network log a HAR export. It never enables Computer Use.

### Capability class

Browser lanes act on live pages under the signed-in Aside account. Agent tasks and REPL steps are MUTATING on the browser side: tabs, navigation and form actions. They stay read-only against this workspace, except for artifact writes the operator directs. Diagnostics are READ-ONLY: `doctor.sh`, account status and the MCP handshake probe. Memory and history are READ-ONLY. A capability that no probe has run on `2.26.1206.512` says so in its own file.

### Capability areas

| Capability area | Intent role | Key constraint |
|---|---|---|
| Task | Outcome-oriented browser-agent goals, session control and remote hosts | Approval, MFA and CAPTCHA pauses are human-only boundaries |
| Repl | Deterministic browser steps that leave evidence, site skills and Sub-profiles | An artifact is proven by its bytes |
| Mcp | Code Mode composition through the registered `aside` manual | Four default tools on `2.26.1206.512`. Rediscover in each session |
| Memory | Read-only memory and history | Returned personal data stays out of the repository and out of reports |
| Install | Operator-invoked install, verification and diagnostics | Never install or update implicitly |
| Troubleshoot | Failure classification and recovery | PROFILE_UNBOUND is a binding state and never an auth failure |
| Headless | Signed-in runs in a headless copy of the Aside profile, with no window | Driven through `chrome_devtools_headless`, never through Aside's agent |

## TASK

Outcome-oriented browser-agent work. `aside exec` runs a natural-language goal under the signed-in account. The `aside session` group continues, redirects and ends a task. `--host` runs it on another machine.

| Feature | One-line description | Class | Canonical invocation |
|---|---|---|---|
| Direct agent task | Natural-language multi-step browser goal under the signed-in account | MUTATING (browser-side) | `aside exec --agent other --title "<task name>" "<task>"` |
| Session continuation | Continue a prior session | MUTATING (browser-side) | `aside session resume <id> "<prompt>"` |
| Run controls | Provider, model, permission mode, JSON result and timeout | MUTATING (browser-side) | `aside exec --json --timeout 5m ...` |
| Account and profile selection | Run under a chosen account and browser profile | MUTATING (browser-side) | `--account <id>`, `--profile <id>` |
| Session control | List, inspect, steer, queue, stop, archive and delete a session | MUTATING (Aside-side) | `aside session inspect <id>` |
| Remote hosts | Sign the CLI in and run a session on another machine | MUTATING (CLI host and account) | `aside host list`, `--host <id-or-name>` |

See [Task](features--repl-and-task.md#task) for the boundary rules and the pause model, [Session control](features--repl-and-task.md#session-control) for the `aside session` group and the retry rule after a timeout, and [Remote hosts](features--repl-and-task.md#remote-hosts) for hosts, `aside login` and Remote Control.

### Task

Outcome-oriented browser-agent work through the aside CLI. Natural-language tasks, session continuation with aside session resume, explicit exec with provider, model and permission controls, and account or profile selection. Approval-gated and mutating on the browser side.

See [features--repl-and-task.md](features--repl-and-task.md#task)

### Session control

Session control through the aside CLI: list, inspect, resume, stop, steer, queue, archive and delete a task session. Mutating on the Aside side. The steer, queue and delete commands work only on a local host.

See [features--repl-and-task.md](features--repl-and-task.md#session-control)

### Remote hosts

Remote host selection and CLI sign-in through the aside CLI. Covers aside login and aside logout. Covers the aside host list, profiles, use and status commands and the --host flag. A CLI on one machine can drive the Aside app on another machine. Mutating on the CLI host and account side.

See [features--repl-and-task.md](features--repl-and-task.md#remote-hosts)

## REPL

Deterministic proof steps. `aside repl` runs Playwright-style JavaScript for tabs, snapshots, screenshots and PDFs. Site skills and Sub-profiles live in the same sandbox.

| Feature | One-line description | Class | Canonical invocation |
|---|---|---|---|
| Deterministic browser steps | Playwright-style ES2023 REPL: `openTab(url)`, `snapshot(page)` | MUTATING (browser-side) | `aside repl --agent other --title "<task name>" "<JavaScript>"` |
| Evidence capture | Screenshot and PDF artifacts checked by their bytes, not by the tool response | MUTATING (writes artifacts) | One evaluation that opens the tab, writes the file under the session folder and reads it back with `fs` (ASD-007) |
| Site skills | Aside's ready-made recipes for sites it already knows how to drive | READ-ONLY to browse, MUTATING to install | `aside skills list`, `aside skills show <name>` |
| Sub-profiles | A separate cookie jar for a second account of one site | MUTATING (browser-side) | `subProfiles.create(name)`, then `openTab(url, { subProfile: name })` |

See [Repl](features--repl-and-task.md#repl) for the evidence lane and the artifact rule, [Site skills](features--repl-and-task.md#site-skills) for the site skills and the operator-invoked `aside skills install`, and [Sub-profiles](features--repl-and-task.md#sub-profiles) for the Sub-profile lifetime and the 403 rule.

### Repl

Deterministic browser steps through aside repl. One process keeps a Playwright-style ES2023 context for tabs, snapshots, screenshots and PDFs. An artifact is proven by its bytes, never by a successful tool response.

See [features--repl-and-task.md](features--repl-and-task.md#repl)

### Site skills

Aside's own site skills through the aside CLI. List the recipes shipped with the build and read one by name. Write Aside's aside-browser skill into coding agents. Browsing is read-only and the install is mutating and operator-invoked.

See [features--repl-and-task.md](features--repl-and-task.md#site-skills)

### Sub-profiles

Separate cookie jars for a second account of one site inside the aside repl sandbox. Create one with subProfiles.create and open a tab into it. Aside's guide and docs give the lifetime and the 403 rule. Neither was timed. The capability class is MUTATING on the browser side.

See [features--repl-and-task.md](features--repl-and-task.md#sub-profiles)

## MCP

Code Mode composition. `aside mcp` is a local stdio process with no credential field. Its default mode lists four tools on `2.26.1206.512`. The registered `aside` manual makes them reachable from `call_tool_chain()` after discovery.

| Feature | One-line description | Class | Canonical invocation |
|---|---|---|---|
| Stdio handshake and discovery | `initialize` then `tools/list`. Four default tools: `exec`, `repl`, `browser_profiles` and `memory_search` | READ-ONLY | `bash examples/mcp-handshake-probe.sh` |
| Code Mode composition | Chain browser work with other Code Mode tools through the registered manual | MUTATING (browser-side) | `aside.aside_repl({ code, agent, title })`. Registry name `aside.aside.repl` |
| Profile selection | List browser profiles and bind a call to one | READ-ONLY to list | `browser_profiles`, then `profile_id` on `repl` or `exec` |

See [Mcp](features--install-and-mcp.md#mcp) for the three server modes, the rediscovery mandate and the profile selection steps.

### Mcp

The Aside MCP transport: aside mcp over local stdio, four default tools across three server modes, profile selection through browser_profiles, the runtime rediscovery mandate and Code Mode composition through the one registered aside manual.

See [features--install-and-mcp.md](features--install-and-mcp.md#mcp)

## INSTALL

Operator-invoked setup and diagnostics: the official curl installer for macOS and Linux, the packaged wrapper and the read-only doctor.

| Feature | One-line description | Class | Canonical invocation |
|---|---|---|---|
| CLI install (operator-invoked) | Official curl bootstrap installer. The wrapper adds a platform gate, a pinned sha256 check and idempotency | MUTATING (host install) | `bash scripts/install.sh` |
| Health diagnostics | Read-only doctor: binary, version, account, MCP handshake, the four default tools and the registered manual | READ-ONLY | `bash scripts/doctor.sh` |
| CLI settings | Read the effective settings. The `save-sessions`, `computer-use` and `analytics` switches are operator-invoked | READ-ONLY to read, MUTATING to switch | `aside settings get` |
| CLI update (operator-invoked) | Check for and install the newest release | MUTATING (host install) | `aside update` |

See [Install](features--install-and-mcp.md#install) for prerequisites, the preflight fixture discipline and the never-install-implicitly rule. See [Settings and update](features--install-and-mcp.md#settings-and-update) for the settings group, the Computer Use switch and the updater.

### Install

Operator-invoked install and read-only diagnostics for the aside CLI: the official macOS and Linux curl installer, the packaged idempotent wrapper, the preflight fixture discipline and the doctor health check.

See [features--install-and-mcp.md](features--install-and-mcp.md#install)

### Settings and update

The aside settings group and aside update on Aside 2.x: read the effective CLI settings, and the three switches and the updater that change the user's machine or account and stay operator-invoked.

See [features--install-and-mcp.md](features--install-and-mcp.md#settings-and-update)

## TROUBLESHOOT

Failure classification and recovery. It separates binding, auth, transport, daemon and timeout failures, and it keeps the remaining capability gaps fail-closed.

| Feature | One-line description | Class | Canonical entry point |
|---|---|---|---|
| Error taxonomy and recovery | PROFILE_UNBOUND, signed-out, dead child, daemon outage, timed-out session and inventory drift | READ-ONLY | [`references/troubleshooting.md`](../troubleshooting.md) |
| Guarded capability probes | Console and network probes that record each listener's own outcome | READ-ONLY (probe) | Playbook ASD-012 and ASD-013 |

See [Troubleshoot](#troubleshoot-1) for the recovery sequences and the gaps that still fail closed.

### Troubleshoot

Failure classification and recovery for the aside surface: PROFILE_UNBOUND vs auth, signed-out fail-closed behavior, dead stdio child vs daemon outage, missing binary, timed-out sessions, inventory drift, and the capability gaps that still fail closed.

**Troubleshoot (failure classification and recovery)**

Failure classification and recovery for the aside surface: PROFILE_UNBOUND vs auth, signed-out fail-closed behavior, dead stdio child vs daemon outage, missing binary, timed-out sessions, inventory drift, and the capability gaps that still fail closed.

Carries diagnosis discipline: every failure gets classified by its real cause before any recovery is attempted, and an absent capability fails closed instead of being promised. The taxonomy separates states that look alike. A browser-unbound REPL or MCP call (PROFILE_UNBOUND) is never a missing credential. A dead stdio child is never a daemon outage, and stderr tells them apart. Built-in models failing after sign-out is account state, not breakage. A process that reports `timed_out` is still running, not lost.

All troubleshooting capabilities are READ-ONLY. Diagnose, classify and report. A recovery action that mutates state (re-sign-in, respawn, reinstall) stays operator-owned or probe-scoped.

#### How It Works

`command not found: aside` is CLI_MISSING. Either the CLI is absent or `~/.local/bin` is off PATH. Report the official installer as operator-invoked guidance and never run it. The installer supports macOS and Linux on arm64 or x64. Windows installs from the Aside app under Settings > Developers. A Linux host has no local Aside app, so it drives one through a remote host. CLI_OUTDATED shows as `aside guide` being an unknown command, or as `aside --version` printing 1.x. `aside update` installs the newest release, and `aside --update` is its shortcut. Both stay operator-invoked. Built-in models failing after sign-out is SIGNED_OUT. It fails closed by design, so recover with `aside account use <id>` or a fresh sign-in. API-key providers keep working. `This task is not bound to a browser profile.` is PROFILE_UNBOUND. It is a binding failure and never an auth failure. Confirm the Aside app is running and signed in, list profiles with `aside host profiles`, and pass one with `--profile <id>`. Over MCP, call the `browser_profiles` tool and pass a returned id as `profile_id`. A killed `aside mcp` child shows EOF or broken-pipe symptoms. Stderr separates it from DAEMON_UNAVAILABLE, which a respawn cannot fix. Respawn once and confirm no leaked processes. A `tools/list` that differs from the recorded inventory is MCP_TOOLS_DRIFT and is a finding, not a failure. The recorded default inventory on 2.26.1206.512 is `exec`, `repl`, `browser_profiles` and `memory_search`, and `repl` requires only `code`. Re-run discovery and save a fresh dated fixture.

`--timeout` ending with exit 1, or `outcome: timed_out`, is SESSION_TIMED_OUT. The session is still running. Run `aside session inspect <id>`, then wait, `aside session stop <id>` or `aside session resume <id> "<prompt>"`. Never start the same task again first. A task that waits on an approval, a handoff card, a CAPTCHA, MFA or a passkey is SESSION_WAITING. Report what it waits on and let the user finish it. `aside repl` exits 1 when the code throws, so a failed probe reads as a failure without inspecting the payload.

Guarded probes cover the remaining gaps. `page.on('console')` throws with `page event "console" is not supported. Read page.console.logs() instead.` Read console lines with `page.console.logs()`, which returned one entry with `level`, `message` and `timestamp` when recorded on 2.26.1206.512 on 2026-12-06. `page.on('request')` and `page.on('response')` deliver events. Register both before the navigation. One `page.goto` recorded on 2.26.1206.512 on 2026-12-06 produced two requests and two responses with status 200. Native HAR export, Lighthouse and raw CDP are still absent. A script can write its own JSON from the network events, and that file is script-assembled, never a HAR export. `page.context` is undefined, so context cookies and `addCookies()` stay a gap. On the 1.26 line all three listeners threw, so a script that must run on both builds wraps each listener in its own `try` and `catch`. A call that is absent from the discovered surface is CAPABILITY_UNAVAILABLE and fails closed. A clean unsupported result is a valid PASS. No parity with `bdg console --list` is claimed. Three Code Mode callables other than `aside.aside_repl` were not confirmed with `tool_info()`, so confirm each before its first use. Human-only boundaries (MFA, CAPTCHA, identity checks, vault unlock, approvals) pause tasks. Plan for resumable waiting, never bypasses. `ASIDE_DEBUG=1` adds raw error causes to CLI output, and the CLI must run as the same OS user as Aside Browser.

#### Implementation

| File | Layer | Role |
|---|---|---|
| `references/troubleshooting.md` | Shared | Full error taxonomy and recovery sequences |
| `references/session-management.md` | Shared | Binding, daemon, and concurrency model behind the failures |
| `scripts/doctor.sh` | Script | One-command read-only triage across all surfaces |

#### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/recovery-and-failure/missing-binary.md` | Manual playbook | ASD-014 CLI_MISSING diagnosis without installing |
| `manual-testing-playbook/recovery-and-failure/dead-mcp-process.md` | Manual playbook | ASD-015 dead-child classification and clean respawn |
| `manual-testing-playbook/mcp-transport/unbound-profile-error.md` | Manual playbook | ASD-010 PROFILE_UNBOUND classification |
| `manual-testing-playbook/probes-and-gaps/console-probe.md` | Manual playbook | ASD-012 console capture probe on 2.x with the older-build fallback |
| `manual-testing-playbook/probes-and-gaps/network-probe.md` | Manual playbook | ASD-013 network event capture probe with script-assembled JSON |

#### Related

- [Install](features--install-and-mcp.md#install) covers the doctor that runs this triage end-to-end
- [Mcp](features--install-and-mcp.md#mcp) covers the transport whose failures this domain classifies

## DEVTOOLS PARITY

A family that mirrors the Chrome DevTools capability surface (`mcp-chrome-devtools`) through the one lane Aside exposes for structured browser work: the Playwright-style `page` API inside `aside repl`. On `2.26.1206.512` console lines come from `page.console.logs()`, and network events come from the `request` and `response` page events. `page.on('console')` still throws. Three gaps remain: **no native HAR export**, **no built-in Lighthouse audit** and **no raw CDP**. `page.context` is undefined, so context cookies stay a gap too. A request for one of these goes to `mcp-chrome-devtools`.

| Feature | One-line description | Class | Canonical repl pattern |
|---|---|---|---|
| DOM inspection and JS eval | Query, evaluate and read structure | READ-ONLY | `snapshot(page)`, `page.evaluate`, `page.$eval` |
| Screenshots and PDF | Page capture and print | MUTATING (artifacts) | `page.screenshot({ path })`, `page.pdf({ path })` |
| Console and network capture | Console lines and request and response events. No native HAR | READ-ONLY | `page.console.logs()`, `page.on('request')`, `page.on('response')` |
| Cookies and storage | Page-visible cookie names and storage keys | READ-ONLY read, MUTATING write | `page.evaluate` over `document.cookie` and `localStorage`. `page.context` is undefined |
| Performance timing | Navigation and paint metrics. No Lighthouse | READ-ONLY | `page.evaluate(performance.getEntriesByType(...))` |
| Navigation and multi-tab | Open, attach, navigate and enumerate. No parallel isolation | MUTATING (browser-side) | `openTab`, `attachActiveBrowserTab`, `page.goto`, `tabs` |

See [DOM Inspection and JS Evaluation](features--devtools-parity.md#dom-inspection-and-js-evaluation), [Screenshots, Element Captures, and PDF](features--devtools-parity.md#screenshots-element-captures-and-pdf), [Console and Network Capture](features--devtools-parity.md#console-and-network-capture), [Cookies and Web Storage](features--devtools-parity.md#cookies-and-web-storage), [Performance Timing and Web Vitals](features--devtools-parity.md#performance-timing-and-web-vitals) and [Chrome DevTools capability -> Aside repl pattern](features--devtools-parity.md#chrome-devtools-capability---aside-repl-pattern).

### Chrome DevTools capability -> Aside repl pattern

Each DevTools capability with its Aside repl pattern and its evidence status on `2.26.1206.512`. `recorded` means a probe ran it on 2026-12-06. `not yet run` means the pattern is documented and no probe ran it on this build. `gap` means Aside has no equivalent.
| DevTools capability | Aside repl pattern | File(s) | Status |
|---|---|---|---|
| Raw CDP domain access | none. Playwright-style API only | none | **gap: no CDP** |

See [features--devtools-parity.md](features--devtools-parity.md#chrome-devtools-capability---aside-repl-pattern)

### DOM Inspection and JS Evaluation

Chrome-DevTools DOM-panel and console-eval parity through the aside repl on Aside 2.26.1206.512: the recorded snapshot(page) object with tree, refs and diff, the reading order from repl-api, ref ids as locator ids and page.evaluate read back through page.console.logs(). Aside has no typed aside dom subcommand.

See [features--devtools-parity.md](features--devtools-parity.md#dom-inspection-and-js-evaluation)

### Screenshots, Element Captures, and PDF

Chrome-DevTools visual-capture parity through the aside repl: page.screenshot and page.pdf as recorded on build 2.26.1206.512, the artifact bytes as the only proof, the option parity that is not yet run and annotatedScreenshot as the Aside-native visual check.

See [features--devtools-parity.md](features--devtools-parity.md#screenshots-element-captures-and-pdf)

### Console and Network Capture

Chrome-DevTools Console and Network panel parity in the aside repl on Aside 2.26.1206.512. page.console.logs() returns console lines and page.on('console') throws. page.on('request') and page.on('response') deliver network events. There is no native HAR export, so a script assembles its own JSON.

See [features--devtools-parity.md](features--devtools-parity.md#console-and-network-capture)

### Cookies and Web Storage

Chrome-DevTools Application-panel parity through the aside repl on Aside 2.26.1206.512. Page-visible cookie names and localStorage/sessionStorage keys through page.evaluate, values redacted. page.context is undefined on 2.26.1206.512, so context cookies stay a gap.

See [features--devtools-parity.md](features--devtools-parity.md#cookies-and-web-storage)

### Performance Timing and Web Vitals

Chrome-DevTools Performance parity through the aside repl with page.evaluate over the Performance API: navigation timing, resource entries and paint metrics. The Lighthouse gap stays. Aside has no built-in Lighthouse audit, no trace recorder and no raw CDP, so a Lighthouse-parity run needs external tooling.

See [features--devtools-parity.md](features--devtools-parity.md#performance-timing-and-web-vitals)

## MEMORY

The context lane. `aside memory` and `aside history` read the user's own stored context, so a task can find it before asking the user. Over MCP the default server carries `memory_search`, and `aside mcp --memory` carries four read-only tools with no browser control.

| Feature | One-line description | Class | Canonical invocation |
|---|---|---|---|
| Memory search | Read Aside's memory | READ-ONLY | `aside memory search "<query>" --json` |
| History search | Read what the user saw and did. Needs Context Awareness on | READ-ONLY | `aside history search "<query>"` |
| MCP memory mode | Four read-only memory and history tools | READ-ONLY | `aside mcp --memory` |

See [Memory and history](#memory-and-history) for the command groups, the memory-mode tool table and the private-data rule.

### Memory and history

Read-only access to Aside's memory and browsing history through the aside CLI and the MCP memory mode. Covers the aside memory and aside history command groups, the memory_search tool on the default server, the four tools of aside mcp --memory and the rule that returned personal data stays out of the repository and out of reports.

Read-only access to Aside's memory and browsing history through the aside CLI and the MCP memory mode. Covers the aside memory and aside history command groups, the memory_search tool on the default server, the four tools of aside mcp --memory and the rule that returned personal data stays out of the repository and out of reports.

Carries the context lane: the user's own stored context, read before asking the user for it. `aside memory search <query...>`, `aside memory list`, `aside memory show <path>` and `aside memory path` read Aside's memory. `aside history search [query...]` and `aside history read <id...>` read what the user saw and did.

The capability class is READ-ONLY. Neither group writes to the user's memory, to their history or to this workspace.

`aside history search` returns results only while Context Awareness is on in the Aside app. Never edit a memory file. When the user wants Aside to remember something, send it through `aside exec`.

Over MCP the default server carries `memory_search` beside `exec`, `repl` and `browser_profiles`. `aside mcp --memory` carries the four read-only tools `memory_search`, `memory_read`, `history_search` and `history_read`, with no browser control.

Results can hold the user's personal data. They stay out of the repository and out of reports.

#### How It Works

Run `aside --version 2>&1` and `aside --help 2>&1` first, because the command surface is version-pinned. `aside guide` prints Aside's own usage guide for the installed build.

Read memory before asking the user. `aside memory search "<query>" --json` is the form this skill uses when a task needs the user's own context. `aside memory list` lists what is stored. `aside memory show <path>` reads the entry at a given path. `aside memory path` reports the memory path.

History covers what the user saw or did. `aside history search [query...]` takes an optional query. `aside history read <id...>` reads entries by id. Both return results only while Context Awareness is on in the Aside app. While it is off, `aside history search` exits 1 and says so on stderr.

The default `aside mcp` server lists four tools. `exec` requires `prompt`. `repl` requires only `code`. `browser_profiles` requires nothing. `memory_search` requires `queries` and takes `max_results`. That inventory was recorded on 2.26.1206.512 on 2026-12-06 by a stdio `initialize` and `tools/list`.

`aside mcp --memory` lists four tools and no browser control:

| Tool | Required | Other inputs |
|---|---|---|
| `memory_search` | `queries` | `max_results` |
| `memory_read` | `path` | none |
| `history_search` | none | `queries`, `from`, `to`, `app`, `domain`, `limit`, `offset` |
| `history_read` | `ids` | `match`, `context_lines`, `offset` |

The history tools return results only while Context Awareness is on in the Aside app. All three MCP modes accept `--account`, `--profile`, `--host` and `--incognito`.

In Code Mode the registry name is `aside.aside.memory_search` and the TypeScript form is `aside.aside_memory_search(args)`. `list_tools()` listed that name on 2.26.1206.512 on 2026-12-06. Only `aside.aside_repl` was confirmed with `tool_info()`, so confirm `aside.aside_memory_search` before its first use.

The registered `aside` manual starts the default mode, so it carries memory search and no history tools. A second manual for `aside mcp --memory` has no caller today, because the default server already searches memory and the CLI covers history.

Boundary rules. `aside memory` and `aside history` are read-only, so no lane writes a memory file. Keep returned values out of files in the repository and out of reports. Record the command, the result shape and the count instead of the values.

Evidence. The `tools/list` inventory of both servers was recorded on 2.26.1206.512 on 2026-12-06. Scenario ASD-030 ran one `aside memory search --json` and one `aside history search` on that build the same day, with every result piped into a counter. The memory search exited 0 and returned an array of 5 items, each with the keys `chunkId`, `date`, `excerpt`, `headings`, `line`, `lineEnd`, `path`, `relevance`, `score` and `title`. Context Awareness was off, so the history search exited 1 with no output and the stderr line `Error: Context Awareness is disabled — stored history is not readable.` A history search with Context Awareness on, `aside history read`, `aside memory list` and `aside memory show` are Not yet run on 2.26.1206.512.

#### Implementation

| File | Layer | Role |
|---|---|---|
| `references/aside-cli-reference.md` | Shared | The `aside memory` and `aside history` command groups, their read-only class and the private-data rule |
| `references/mcp-wiring.md` | Shared | `memory_search` on the default server, the four `aside mcp --memory` tools and the Code Mode callable name |

#### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/mcp-transport/memory-mode-discovery.md` | Manual playbook | ASD-025 memory mode tool discovery and read-only memory search |
| `manual-testing-playbook/cli-lifecycle/memory-history-search.md` | Manual playbook | ASD-030 CLI memory and history search, counts only |

#### Related

- [Mcp](features--install-and-mcp.md#mcp) covers the default `aside mcp` server and Code Mode registration
- [Task](features--repl-and-task.md#task) covers `aside exec --agent other --title "<short task name>"`, the lane to use when the user wants Aside to remember something
- [Troubleshoot](#troubleshoot-1) covers signed-out and transport failure recovery

## HEADLESS

The no-window lane. Aside's agent, REPL and MCP work in the visible app. A task that must leave the user's screens alone runs a headless copy of the Aside profile, started by the hub script and driven through the `chrome_devtools_headless` Code Mode manual.

| Feature | One-line description | Class | Canonical invocation |
|---|---|---|---|
| Headless signed-in run | A copy of the Aside profile with every login, run with no window on port 9333 | MUTATING (browser-side), READ-ONLY on the real profile | `bash .skilled/skills/mcp-browser-use/shared/scripts/headless-profile.sh start --browser aside --json` |

See [Headless signed-in runs](#headless-signed-in-runs) for the clone model, the refresh, stop and wipe rules and what the copy lacks.

### Headless signed-in runs

A headless copy of the Aside profile that carries every login the user has in Aside, started by the hub script headless-profile.sh and driven through the chrome_devtools_headless Code Mode manual. No window reaches a screen. The capability class is MUTATING on the browser side and READ-ONLY against the real Aside profile.

A headless copy of the Aside profile that carries every login the user has in Aside, started by the hub script headless-profile.sh and driven through the chrome_devtools_headless Code Mode manual. No window reaches a screen. The capability class is MUTATING on the browser side and READ-ONLY against the real Aside profile.

`aside exec`, `aside repl` and the Aside MCP always work in the visible Aside app. A task that must leave the user's screens alone runs a headless copy of the Aside profile instead. The hub script `headless-profile.sh` makes the copy, starts it with no window and prints the address a DevTools client connects to.

The copy carries every login the user has in Aside, so a signed-in page opens signed in. It is driven through the `chrome_devtools_headless` Code Mode manual with the Chrome DevTools tool set. Aside's own agent, REPL and MCP do not drive it.

The capability class is MUTATING on the browser side, because pages in the copy can change site state under the user's account. The real Aside profile is only read.

Evidence is one run on 2026-12-16. A ClickUp task page opened signed in, in about 2 seconds over CDP and about 5 seconds through `chrome-devtools-mcp`, and no window reached a screen. The script itself is covered by `headless-profile.test.sh` against a fake browser.

#### How It Works

Start the copy and read the address from the JSON:

```bash
bash .skilled/skills/mcp-browser-use/shared/scripts/headless-profile.sh start --browser aside --json
```

The script copies the real Aside profile with an instant APFS copy and runs it as `--headless=new` on `http://127.0.0.1:9333`. The `chrome_devtools_headless` manual runs `chrome-devtools-mcp --browserUrl http://127.0.0.1:9333`, so a Code Mode chain reaches the copy through it. `bdg --chrome-ws-url <page websocket>` works too.

The copy is a snapshot. After the user signs in to a new site in Aside, run `refresh` so the copy picks up that login. Run `stop` when the task ends and `wipe` to delete the copy. The copy lives under `${XDG_STATE_HOME:-~/.local/state}/skilled/headless-browser`, or under `SKILLED_HEADLESS_STATE`, in a `0700` folder outside any repository, because it holds live session cookies.

The copy has no Aside memory, history, session control or Vault autofill, so a task that needs them runs in the Aside app. Bladebro cannot drive the headless copy, because Aside opens no page target that Bladebro's launcher accepts.

#### Implementation

| File | Layer | Role |
|---|---|---|
| `SKILL.md` | Mode | Headless Signed-In Runs section: the start command, the refresh and stop rules and what the copy lacks |
| `../shared/scripts/headless-profile.sh` | Hub | Copies the profile, starts it headless and reports its state |
| `../../SKILL.md` | Hub | The no-window route, the clone model and the driving rules |

#### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/mcp-transport/headless-signed-in-run.md` | Manual playbook | ASD-031 starts the copy, reads a signed-in page through `chrome_devtools_headless` and stops it |
| `../shared/scripts/tests/headless-profile.test.sh` | Automated test | Covers the script against a fake browser |

#### Related

- [Sub-profiles](features--repl-and-task.md#sub-profiles) covers a second account of one site inside the visible app
- [Mcp](features--install-and-mcp.md#mcp) covers the registered `aside` manual, which works in the visible app

## 10. CAPABILITY COUNT SUMMARY

Each area lists its features. The DevTools-parity family holds six features that mirror the Chrome DevTools surface through the repl.

| Section | Area | Capabilities | Feature(s) |
|---|---|---|---|
| 2 | Task | 6 | [Task](features--repl-and-task.md#task), [Session control](features--repl-and-task.md#session-control), [Remote hosts](features--repl-and-task.md#remote-hosts) |
| 3 | Repl | 4 | [Repl](features--repl-and-task.md#repl), [Site skills](features--repl-and-task.md#site-skills), [Sub-profiles](features--repl-and-task.md#sub-profiles) |
| 4 | Mcp | 3 | [Mcp](features--install-and-mcp.md#mcp) |
| 5 | Install | 4 | [Install](features--install-and-mcp.md#install), [Settings and update](features--install-and-mcp.md#settings-and-update) |
| 6 | Troubleshoot | 2 | [Troubleshoot](#troubleshoot-1) |
| 7 | DevTools Parity | 6 | `devtools-parity/` (6 leaves) |
| 8 | Memory | 3 | [Memory and history](#memory-and-history) |
| 9 | Headless | 1 | [Headless signed-in runs](#headless-signed-in-runs) |
| **Total** | **7 areas + parity** | **29 capabilities** | **18 features** |

> The command surface is the one `aside --help` prints on the installed build, and [`aside-cli-reference.md`](../aside-cli-reference.md) records it for `2.26.1206.512`. Nothing else may be invented. Two items are not yet run on that build: whether a fresh `aside mcp` process binds a profile without an explicit `profile_id`, and which permission mode the server inherits. The capability gaps (no native HAR export, no Lighthouse audit, no parallel isolation, no raw CDP, no context cookies) are documented in the DevTools-parity family.
