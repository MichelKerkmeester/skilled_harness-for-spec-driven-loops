---
title: "mcp-aside-devtools: INSTALL AND MCP"
description: "Feature catalog for INSTALL and MCP."
version: 1.0.6.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "install aside"
  - "aside setup"
  - "aside doctor"
  - "aside not found"
  - "aside settings"
  - "aside settings get"
  - "aside settings computer-use"
  - "aside update"
  - "aside mcp"
  - "aside code mode"
  - "aside tools list"
  - "aside utcp manual"
---

# mcp-aside-devtools: INSTALL AND MCP

**INSTALL**

Operator-invoked setup and diagnostics: the official curl installer for macOS and Linux, the packaged wrapper and the read-only doctor.

| Feature | One-line description | Class | Canonical invocation |
|---|---|---|---|
| CLI install (operator-invoked) | Official curl bootstrap installer. The wrapper adds a platform gate, a pinned sha256 check and idempotency | MUTATING (host install) | `bash scripts/install.sh` |
| Health diagnostics | Read-only doctor: binary, version, account, MCP handshake, the four default tools and the registered manual | READ-ONLY | `bash scripts/doctor.sh` |
| CLI settings | Read the effective settings. The `save-sessions`, `computer-use` and `analytics` switches are operator-invoked | READ-ONLY to read, MUTATING to switch | `aside settings get` |
| CLI update (operator-invoked) | Check for and install the newest release | MUTATING (host install) | `aside update` |

See [Install](#install) for prerequisites, the preflight fixture discipline and the never-install-implicitly rule. See [Settings and update](#settings-and-update) for the settings group, the Computer Use switch and the updater.

**MCP**

Code Mode composition. `aside mcp` is a local stdio process with no credential field. Its default mode lists four tools on `2.26.1206.512`. The registered `aside` manual makes them reachable from `call_tool_chain()` after discovery.

| Feature | One-line description | Class | Canonical invocation |
|---|---|---|---|
| Stdio handshake and discovery | `initialize` then `tools/list`. Four default tools: `exec`, `repl`, `browser_profiles` and `memory_search` | READ-ONLY | `bash examples/mcp-handshake-probe.sh` |
| Code Mode composition | Chain browser work with other Code Mode tools through the registered manual | MUTATING (browser-side) | `aside.aside_repl({ code, agent, title })`. Registry name `aside.aside.repl` |
| Profile selection | List browser profiles and bind a call to one | READ-ONLY to list | `browser_profiles`, then `profile_id` on `repl` or `exec` |

See [Mcp](#mcp) for the three server modes, the rediscovery mandate and the profile selection steps.

## Install

**Install (setup and diagnostics for the aside binary)**

Operator-invoked install and read-only diagnostics for the aside CLI: the official macOS and Linux curl installer, the packaged idempotent wrapper, the preflight fixture discipline and the doctor health check.

Carries setup and health: getting the `aside` binary onto a macOS or Linux host, verifying it with fixtures and diagnosing the whole surface read-only. Distribution is an official curl bootstrap installer, not npm and not a GitHub package. It supports macOS and Linux on arm64 or x64 and places the shim at `~/.local/bin/aside` by default. Windows installs from the Aside app.

Installation is MUTATING on the host and strictly operator-invoked: the skill never runs the installer or `aside update` implicitly. Diagnostics are READ-ONLY: `scripts/doctor.sh` changes nothing, installs nothing and never prints secrets.

### How It Works

Install with the packaged wrapper `bash scripts/install.sh`. It gates on macOS and Linux on arm64 or x64, downloads the official installer, checks its pinned sha256 and runs it only on a match. It no-ops when `aside` is already on PATH unless `--force` is passed. It passes `ASIDE_CLI_VERSION`, `ASIDE_CLI_INSTALL_DIR` and `ASIDE_CLI_BIN_DIR` through to the official installer. It refuses `ASIDE_CLI_BASE_URL` because the archive the installer downloads is not verified. The wrapper needs `curl` to fetch the installer and either `shasum` or `sha256sum` to check the digest. `aside update` installs the newest release. `aside --update` is its shortcut. Both stay operator-invoked.

Sign in with `aside login` and confirm its code in the Aside app. Read the state with `aside account list` and `aside account status`. A Linux host has no local Aside app, so it drives one through a remote host: `aside login`, then `aside host use <device>`.

The preflight discipline applies before every use. Run `command -v aside`, then `aside --version 2>&1`, then save `aside --help 2>&1` as a version-pinned fixture. Never freeze flag spellings from memory. When the installed help disagrees with this skill, the installed help wins. `aside guide` is the freshest source.

`bash scripts/doctor.sh` checks platform, binary, version and account state. It warns when `aside --version` prints a 1.x version. It reports a Linux host as driving a remote Aside host. It runs a watchdog-guarded MCP stdio handshake probe and checks the four default MCP tools: `exec`, `repl`, `browser_profiles` and `memory_search`. A missing tool name is reported as drift. It verifies the registered `aside` manual in `.utcp_config.json`. An absent manual is an error because registration regressed, so the doctor exits 1. The doctor reports every finding without writing anything.

### Implementation

| File | Layer | Role |
|---|---|---|
| `INSTALL-GUIDE.md` | Guide | Full install, sign-in, permission tiers, registered MCP wiring |
| `scripts/install.sh` | Script | Operator-invoked installer wrapper with a macOS and Linux platform gate |
| `scripts/doctor.sh` | Script | Read-only diagnostics with handshake probe, default tool inventory and manual check |
| `mcp-servers/aside-cli/README.md` | Server package | Install pointer for the binary |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/cli-lifecycle/install-version.md` | Manual playbook | ASD-001 install + version check |
| `manual-testing-playbook/cli-lifecycle/help-fixture.md` | Manual playbook | ASD-002 version-pinned help fixture capture |
| `manual-testing-playbook/cli-lifecycle/account-status.md` | Manual playbook | ASD-003 read-only account state |

### Related

- [Troubleshoot](feature-catalog.md#troubleshoot-1) covers missing-binary and signed-out recovery
- [Mcp](#mcp) covers the registered manual the doctor verifies

## Settings and update

The aside settings group and aside update on Aside 2.x: read the effective CLI settings, and the three switches and the updater that change the user's machine or account and stay operator-invoked.

Reads the CLI settings and names the switches this skill never flips. `aside settings get` prints the effective CLI settings as JSON. The three switches change an account or the machine. `aside update` installs a new release.

The capability class is READ-ONLY for `aside settings get` and MUTATING for the rest of the group and for `aside update`. A mutating command here is operator-invoked. This skill names it and stops.

Every command on this page was read from `aside settings --help` and `aside update --help` on 2.26.1206.512. None was run. Not yet run on 2.26.1206.512.

### How It Works

`aside settings get` prints the effective settings as JSON. Run it to see what a run will do before it starts. Its output can name an account, so it follows the capture rules in `SKILL.md` and stays out of the repository.

The three switches each take `enable` or `disable`:

- `aside settings save-sessions <value>` puts CLI runs on the browser chat list or keeps them off it. Off is the default.
- `aside settings computer-use <value>` lets Aside control native apps on this computer, as the app's Agents settings do. `aside mcp --computer-use` depends on it.
- `aside settings analytics <value>` turns usage analytics on or off for an account.

`aside settings computer-use enable` is the precondition behind the Computer Use MCP mode. `SKILL.md` forbids this skill from enabling Computer Use, so the operator runs the switch and this skill reports that it is needed.

`aside update` checks for a newer release and installs it. `-y` skips the confirmation. `aside --update` is a shortcut for the same command. An update changes the build that every reference here was recorded on, so the doctor and the help fixture run again after one.

The default account and browser profile are not set here. `aside account use` chooses them.

The `aside settings` group and `aside update` are new in 2.x.

### Implementation

| File | Layer | Role |
|---|---|---|
| `references/aside-cli-reference.md` | Shared | The Setup rows for `aside settings` and `aside update`, and the rule that keeps them operator-invoked |
| `references/mcp-wiring.md` | Shared | The Computer Use MCP mode that the `computer-use` switch gates |
| `scripts/doctor.sh` | Script | The read-only check to rerun after an update |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/cli-lifecycle/help-fixture.md` | Manual playbook | ASD-002 captures the help that lists `aside settings` and `aside update` |

No scenario runs a settings switch or the updater, because each one changes the operator's machine or account.

### Related

- [Install](#install) covers the installer and the doctor
- [Mcp](#mcp) covers the MCP modes, Computer Use included
- [Session control](features--repl-and-task.md#session-control) covers the sessions that `save-sessions` shows or hides

## Mcp

**Mcp (stdio transport and Code Mode composition)**

The Aside MCP transport: aside mcp over local stdio, four default tools across three server modes, profile selection through browser_profiles, the runtime rediscovery mandate and Code Mode composition through the one registered aside manual.

Carries the composition lane: browser work chained with other Code Mode tools through the Aside MCP server. `aside mcp` is a client-spawned local **stdio** process with no URL, port, token or credential field. It inherits the signed-in CLI account and provider context. On `2.26.1206.512` (protocol `2024-11-05`) the default inventory holds four tools: `exec`, `repl`, `browser_profiles` and `memory_search`. The `repl` tool requires only `code`, and its other inputs are optional. That inventory is evidence for one build, never a permanent contract.

The `aside` UTCP manual **is registered** in `.utcp_config.json` (registered 2026-07-16). The byte-true snapshot is [`../assets/utcp-aside-manual.md`](../../assets/utcp-aside-manual.md). **Recorded on 2026-12-06** with Code Mode `list_tools()`: the registry names are `aside.aside.exec`, `aside.aside.repl`, `aside.aside.browser_profiles` and `aside.aside.memory_search`. The registry form is dotted, `{manual}.{server}.{tool}`. The fixture is [`../../references/discovery-fixture-2026-12-06.json`](../discovery-fixture-2026-12-06.json). Inside `call_tool_chain` the TypeScript callable takes the underscore form, `aside.aside_repl(args)`. Only `aside.aside_repl` was confirmed with `tool_info()`. Confirm the other three the same way before their first use. Per-session rediscovery still precedes first invocation.

### How It Works

Discovery first, always: `initialize` then `tools/list` against the spawned process (`bash examples/mcp-handshake-probe.sh` does both and reports the inventory), and, post-registration, Code Mode `search_tools()`/`list_tools()`/`tool_info()` on every intended callable. Because `tools.listChanged` is true, save the discovered schema as a versioned fixture and never hardcode tool names. Once discovery-confirmed, invoke inside `call_tool_chain()` with try/catch, explicit timeouts (the `repl` tool advertises 120 s) and cleanup in `finally`. Verify artifacts independently of the tool response.

| Mode | Launch | Serves |
|---|---|---|
| Browser (default) | `aside mcp` | `exec`, `repl`, `browser_profiles` and `memory_search` |
| Memory | `aside mcp --memory` | `memory_search`, `memory_read`, `history_search` and `history_read`, with no browser control |
| Computer Use | `aside mcp --computer-use [--app <NAME_OR_BUNDLE_ID>]` | One `repl` tool whose only app API is `computer`, for native apps on this machine |

All three modes accept `--account`, `--profile`, `--host` and `--incognito`. The memory mode is read-only, and its history tools return results only while Context Awareness is on in the Aside app. The Computer Use mode works only after the user turns Computer Use on with `aside settings computer-use enable` or in the app's settings, and it follows the app's allowed-apps rules. Turning it on is the user's decision. This skill never enables it and never starts that mode unless the user asked for native-app control. It was not started on `2.26.1206.512`.

Profile selection: a server process uses the account's first browser profile unless told otherwise. Call `browser_profiles` to list the profiles. Pass a returned `profileId` as `profile_id` to `repl` or to a new `exec` session. Omit `profile_id` when continuing an `exec` session with `session_id`. Changing `profile_id` on `repl` resets its variables and attached tabs. The same choice on the CLI is `aside host profiles` plus `--profile <id>`. Pass `agent` and `title` on every `exec` and `repl` call, as on the CLI, so the user sees who is using their browser and why.

Constraints: on builds before 2.x a fresh `aside mcp` process could answer `This task is not bound to a browser profile.` and no selection call existed. On 2.x that message is a binding failure and never an auth failure. Recover with the profile selection above: check that the Aside app is running and signed in, list the profiles, pass one explicitly and stop if the message persists. Not yet run on `2.26.1206.512`: whether a fresh process binds without an explicit `profile_id`. There are no first-class `navigate`, `dom`, `screenshot`, `console` or `network` MCP tools. Deterministic page work goes through the `repl` tool. Exactly one manual is registered, on purpose. A second manual for `aside mcp --memory` has no caller today, because the default server already searches memory and the CLI covers history. A second parallel browser manual needs a controlled multi-client test first. Not yet run on `2.26.1206.512`: which permission mode the `aside mcp` server inherits. `aside mcp` takes no `--permission` flag.

### Implementation

| File | Layer | Role |
|---|---|---|
| `references/mcp-wiring.md` | Shared | Transport, the three modes, handshake, rediscovery mandate, profile selection, registered-manual shape |
| `references/discovery-fixture-2026-12-06.json` | Evidence fixture | Recorded handshake and tool inventories for the default and memory modes |
| `assets/utcp-aside-manual.md` | Asset | Byte-true snapshot of the registered manual plus post-registration checklist |
| `mcp-servers/aside-mcp/README.md` | Server package | Registration pointer and remaining discovery steps |
| `examples/mcp-handshake-probe.sh` | Example | Initialize and tools/list probe with clean process shutdown |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/mcp-transport/mcp-handshake.md` | Manual playbook | ASD-008 stdio initialize handshake |
| `manual-testing-playbook/mcp-transport/tools-list-discovery.md` | Manual playbook | ASD-009 runtime inventory discovery with drift reporting |
| `manual-testing-playbook/mcp-transport/four-tool-inventory.md` | Manual playbook | ASD-024 four-tool default inventory check |
| `manual-testing-playbook/mcp-transport/memory-mode-discovery.md` | Manual playbook | ASD-025 memory-mode inventory check |
| `manual-testing-playbook/mcp-transport/unbound-profile-error.md` | Manual playbook | ASD-010 binding state and PROFILE_UNBOUND classification |
| `manual-testing-playbook/mcp-transport/code-mode-discovery.md` | Manual playbook | ASD-011 Code Mode callable confirmation against the registered manual |

### Related

- [Repl](features--repl-and-task.md#repl) covers the same REPL surface on the CLI lane
- [Troubleshoot](feature-catalog.md#troubleshoot-1) covers PROFILE_UNBOUND and dead-child classification
