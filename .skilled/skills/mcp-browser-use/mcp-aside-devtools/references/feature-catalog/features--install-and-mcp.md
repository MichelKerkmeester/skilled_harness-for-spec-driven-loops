---
title: "mcp-aside-devtools: Install and MCP"
description: "Feature catalog for install and MCP."
version: 1.0.7.0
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

# mcp-aside-devtools: Install and MCP

[All features](feature-catalog.md) · [Install](#install) · [Settings and update](#settings-and-update) · [Mcp](#mcp) · [Troubleshoot](#troubleshoot) · [Headless signed-in runs](#headless-signed-in-runs)

---

## Install

Use this to put the `aside` binary on a macOS or Linux host and to check that the install is healthy. Running the installer is the operator's call. The diagnostics change nothing.

**Example:** `bash scripts/install.sh`

### How it works

#### Install and update

- Distribution is the official curl bootstrap installer, not npm and not a GitHub package.
- It supports macOS and Linux on arm64 or x64 and places the shim at `~/.local/bin/aside` by default.
- The packaged wrapper `bash scripts/install.sh` gates on macOS and Linux on arm64 or x64, downloads the official installer, checks its pinned sha256 and runs it only on a match.
- It no-ops when `aside` is already on PATH unless `--force` is passed.
- It passes `ASIDE_CLI_VERSION`, `ASIDE_CLI_INSTALL_DIR` and `ASIDE_CLI_BIN_DIR` through to the official installer.
- The wrapper needs `curl` to fetch the installer and either `shasum` or `sha256sum` to check the digest.
- `aside update` installs the newest release. `aside --update` is its shortcut. Both stay operator-invoked.

#### Sign-in and preflight

- Sign in with `aside login` and confirm its code in the Aside app. Read the state with `aside account list` and `aside account status`.
- A Linux host has no local Aside app, so it drives one through a remote host: `aside login`, then `aside host use <device>`.
- Run the preflight before every use, in this order:
  1. Run `command -v aside`.
  2. Run `aside --version 2>&1`.
  3. Save `aside --help 2>&1` as a version-pinned fixture.
- Never freeze flag spellings from memory. When the installed help disagrees with this skill, the installed help wins. `aside guide` is the freshest source.

#### Doctor

- `bash scripts/doctor.sh` checks platform, binary, version and account state.
- It warns when `aside --version` prints a 1.x version. It reports a Linux host as driving a remote Aside host.
- It runs a watchdog-guarded MCP stdio handshake probe and checks the four default MCP tools: `exec`, `repl`, `browser_profiles` and `memory_search`. A missing tool name is reported as drift.
- It verifies the registered `aside` manual in `.utcp_config.json`. An absent manual is an error because registration regressed, so the doctor exits 1.
- The doctor reports every finding without writing anything.

### Limits

- Installation is MUTATING on the host and strictly operator-invoked. The skill never runs the installer or `aside update` implicitly.
- The wrapper refuses `ASIDE_CLI_BASE_URL`, because the archive the installer downloads is not verified.
- Windows installs from the Aside app.
- Diagnostics are READ-ONLY: `scripts/doctor.sh` changes nothing, installs nothing and never prints secrets.

### Source

| File | Type | Role |
|---|---|---|
| `INSTALL-GUIDE.md` | Document | Full install, sign-in, permission tiers, registered MCP wiring |
| `scripts/install.sh` | Code | Operator-invoked installer wrapper with a macOS and Linux platform gate |
| `scripts/doctor.sh` | Code | Read-only diagnostics with handshake probe, default tool inventory and manual check |
| `mcp-servers/aside-cli/README.md` | Document | Install pointer for the binary |
| `manual-testing-playbook/cli-lifecycle/install-version.md` | Playbook | ASD-001 install + version check |
| `manual-testing-playbook/cli-lifecycle/help-fixture.md` | Playbook | ASD-002 version-pinned help fixture capture |
| `manual-testing-playbook/cli-lifecycle/account-status.md` | Playbook | ASD-003 read-only account state |

### Related

- [Troubleshoot](#troubleshoot) covers missing-binary and signed-out recovery
- [Mcp](#mcp) covers the registered manual the doctor verifies

---

## Settings and update

Use this to read the effective CLI settings and to see which switches change your account or machine. This skill names those switches and never flips them.

**Example:** `aside settings get`

### How it works

- `aside settings get` prints the effective settings as JSON. Run it to see what a run will do before it starts.
- Its output can name an account, so it follows the capture rules in `SKILL.md` and stays out of the repository.
- The three switches each take `enable` or `disable`:
  - `aside settings save-sessions <value>` puts CLI runs on the browser chat list or keeps them off it. Off is the default.
  - `aside settings computer-use <value>` lets Aside control native apps on this computer, as the app's Agents settings do. `aside mcp --computer-use` depends on it.
  - `aside settings analytics <value>` turns usage analytics on or off for an account.
- `aside settings computer-use enable` is the precondition behind the Computer Use MCP mode. `SKILL.md` forbids this skill from enabling Computer Use, so the operator runs the switch and this skill reports that it is needed.
- `aside update` checks for a newer release and installs it. `-y` skips the confirmation. `aside --update` is a shortcut for the same command.
- An update changes the build that every reference here was recorded on, so the doctor and the help fixture run again after one.
- The default account and browser profile are not set here. `aside account use` chooses them.
- The `aside settings` group and `aside update` are new in 2.x.

### Limits

- The capability class is READ-ONLY for `aside settings get` and MUTATING for the rest of the group and for `aside update`. A mutating command here is operator-invoked. This skill names it and stops.
- Every command on this page was read from `aside settings --help` and `aside update --help` on 2.26.1206.512. None was run. Not yet run on 2.26.1206.512.
- No scenario runs a settings switch or the updater, because each one changes the operator's machine or account.

### Source

| File | Type | Role |
|---|---|---|
| `references/aside-cli-reference.md` | Document | Setup rows for `aside settings` and `aside update` plus the rule that keeps them operator-invoked |
| `references/mcp-wiring.md` | Document | The Computer Use MCP mode that the `computer-use` switch gates |
| `scripts/doctor.sh` | Code | The read-only check to rerun after an update |
| `manual-testing-playbook/cli-lifecycle/help-fixture.md` | Playbook | ASD-002 captures the help that lists `aside settings` and `aside update` |

### Related

- [Install](#install) covers the installer and the doctor
- [Mcp](#mcp) covers the MCP modes, Computer Use included
- [Session control](features--repl-and-task.md#session-control) covers the sessions that `save-sessions` shows or hides

---

## Mcp

Use this to chain browser work with other Code Mode tools through the Aside MCP server. Discovery comes first in every session.

**Example:** `aside mcp`

### How it works

#### Transport and inventory

- `aside mcp` is a client-spawned local stdio process with no URL, port, token or credential field. It inherits the signed-in CLI account and provider context.
- On `2.26.1206.512` (protocol `2024-11-05`) the default inventory holds four tools: `exec`, `repl`, `browser_profiles` and `memory_search`. The `repl` tool requires only `code`, and its other inputs are optional.
- That inventory is evidence for one build, never a permanent contract.

#### The registered manual

- The `aside` UTCP manual is registered in `.utcp_config.json` (registered 2026-07-16). Its byte-true snapshot is `../../assets/utcp-aside-manual.md`, also cited as `../assets/utcp-aside-manual.md`.
- Recorded on 2026-12-06 with Code Mode `list_tools()`: the registry names are `aside.aside.exec`, `aside.aside.repl`, `aside.aside.browser_profiles` and `aside.aside.memory_search`. The registry form is dotted, `{manual}.{server}.{tool}`.
- The fixture is `../discovery-fixture-2026-12-06.json`, also cited as `../../references/discovery-fixture-2026-12-06.json`.
- Inside `call_tool_chain` the TypeScript callable takes the underscore form, `aside.aside_repl(args)`. Only `aside.aside_repl` was confirmed with `tool_info()`. Confirm the other three the same way before their first use. Per-session rediscovery still precedes first invocation.

#### Discovery and invocation

- Discovery first, always: `initialize` then `tools/list` against the spawned process. `bash examples/mcp-handshake-probe.sh` does both and reports the inventory.
- Post-registration, run Code Mode `search_tools()`, `list_tools()` and `tool_info()` on every intended callable.
- Because `tools.listChanged` is true, save the discovered schema as a versioned fixture and never hardcode tool names.
- Once discovery-confirmed, invoke inside `call_tool_chain()` with try/catch, explicit timeouts (the `repl` tool advertises 120 s) and cleanup in `finally`. Verify artifacts independently of the tool response.

#### Modes

| Mode | Launch | Serves |
|---|---|---|
| Browser (default) | `aside mcp` | `exec`, `repl`, `browser_profiles` and `memory_search` |
| Memory | `aside mcp --memory` | `memory_search`, `memory_read`, `history_search` and `history_read`, with no browser control |
| Computer Use | `aside mcp --computer-use [--app <NAME_OR_BUNDLE_ID>]` | One `repl` tool whose only app API is `computer`, for native apps on this machine |

- All three modes accept `--account`, `--profile`, `--host` and `--incognito`.
- The memory mode is read-only, and its history tools return results only while Context Awareness is on in the Aside app.
- The Computer Use mode works only after the user turns Computer Use on with `aside settings computer-use enable` or in the app's settings. It follows the app's allowed-apps rules. Turning it on is the user's decision. This skill never enables it and never starts that mode unless the user asked for native-app control. It was not started on `2.26.1206.512`.

#### Profile selection

- A server process uses the account's first browser profile unless told otherwise. Call `browser_profiles` to list the profiles.
- Pass a returned `profileId` as `profile_id` to `repl` or to a new `exec` session. Omit `profile_id` when continuing an `exec` session with `session_id`. Changing `profile_id` on `repl` resets its variables and attached tabs.
- The same choice on the CLI is `aside host profiles` plus `--profile <id>`.
- Pass `agent` and `title` on every `exec` and `repl` call, as on the CLI, so the user sees who is using their browser and why.

### Limits

- On builds before 2.x a fresh `aside mcp` process could answer `This task is not bound to a browser profile.` and no selection call existed. On 2.x that message is a binding failure and never an auth failure.
- Recover with the profile selection above: check that the Aside app is running and signed in, list the profiles, pass one explicitly and stop if the message persists.
- Not yet run on `2.26.1206.512`: whether a fresh process binds without an explicit `profile_id`.
- There are no first-class `navigate`, `dom`, `screenshot`, `console` or `network` MCP tools. Deterministic page work goes through the `repl` tool.
- Exactly one manual is registered, on purpose. A second manual for `aside mcp --memory` has no caller today, because the default server already searches memory and the CLI covers history. A second parallel browser manual needs a controlled multi-client test first.
- Not yet run on `2.26.1206.512`: which permission mode the `aside mcp` server inherits. `aside mcp` takes no `--permission` flag.

### Source

| File | Type | Role |
|---|---|---|
| `references/mcp-wiring.md` | Document | Transport, the three modes, handshake, rediscovery mandate, profile selection, registered-manual shape |
| `references/discovery-fixture-2026-12-06.json` | Config | Recorded handshake and tool inventories for the default and memory modes |
| `assets/utcp-aside-manual.md` | Document | Byte-true snapshot of the registered manual plus post-registration checklist |
| `mcp-servers/aside-mcp/README.md` | Document | Registration pointer and remaining discovery steps |
| `examples/mcp-handshake-probe.sh` | Code | Initialize and tools/list probe with clean process shutdown |
| `manual-testing-playbook/mcp-transport/mcp-handshake.md` | Playbook | ASD-008 stdio initialize handshake |
| `manual-testing-playbook/mcp-transport/tools-list-discovery.md` | Playbook | ASD-009 runtime inventory discovery with drift reporting |
| `manual-testing-playbook/mcp-transport/four-tool-inventory.md` | Playbook | ASD-024 four-tool default inventory check |
| `manual-testing-playbook/mcp-transport/memory-mode-discovery.md` | Playbook | ASD-025 memory-mode inventory check |
| `manual-testing-playbook/mcp-transport/unbound-profile-error.md` | Playbook | ASD-010 binding state and PROFILE_UNBOUND classification |
| `manual-testing-playbook/mcp-transport/code-mode-discovery.md` | Playbook | ASD-011 Code Mode callable confirmation against the registered manual |

### Related

- [Repl](features--repl-and-task.md#repl) covers the same REPL surface on the CLI lane
- [Troubleshoot](#troubleshoot) covers PROFILE_UNBOUND and dead-child classification

---

## Troubleshoot

Use this when something fails. Every failure gets classified by its real cause before any recovery is attempted, and an absent capability fails closed instead of being promised.

### How it works

#### Classify first

- The taxonomy separates states that look alike. A browser-unbound REPL or MCP call (PROFILE_UNBOUND) is never a missing credential.
- A dead stdio child is never a daemon outage, and stderr tells them apart.
- Built-in models failing after sign-out is account state, not breakage. A process that reports `timed_out` is still running, not lost.
- All troubleshooting capabilities are READ-ONLY. Diagnose, classify and report. A recovery action that mutates state (re-sign-in, respawn, reinstall) stays operator-owned or probe-scoped.

#### Recovery by state

- `command not found: aside` is CLI_MISSING. Either the CLI is absent or `~/.local/bin` is off PATH. Report the official installer as operator-invoked guidance and never run it.
- The installer supports macOS and Linux on arm64 or x64. Windows installs from the Aside app under Settings > Developers. A Linux host has no local Aside app, so it drives one through a remote host.
- CLI_OUTDATED shows as `aside guide` being an unknown command, or as `aside --version` printing 1.x. `aside update` installs the newest release, and `aside --update` is its shortcut. Both stay operator-invoked.
- Built-in models failing after sign-out is SIGNED_OUT. It fails closed by design, so recover with `aside account use <id>` or a fresh sign-in. API-key providers keep working.
- `This task is not bound to a browser profile.` is PROFILE_UNBOUND. It is a binding failure and never an auth failure. Confirm the Aside app is running and signed in, list profiles with `aside host profiles`, and pass one with `--profile <id>`.
- Over MCP, call the `browser_profiles` tool and pass a returned id as `profile_id`.
- A killed `aside mcp` child shows EOF or broken-pipe symptoms. Stderr separates it from DAEMON_UNAVAILABLE, which a respawn cannot fix. Respawn once and confirm no leaked processes.
- A `tools/list` that differs from the recorded inventory is MCP_TOOLS_DRIFT and is a finding, not a failure. The recorded default inventory on 2.26.1206.512 is `exec`, `repl`, `browser_profiles` and `memory_search`, and `repl` requires only `code`. Re-run discovery and save a fresh dated fixture.
- `--timeout` ending with exit 1, or `outcome: timed_out`, is SESSION_TIMED_OUT. The session is still running. Run `aside session inspect <id>`, then wait, `aside session stop <id>` or `aside session resume <id> "<prompt>"`. Never start the same task again first.
- A task that waits on an approval, a handoff card, a CAPTCHA, MFA or a passkey is SESSION_WAITING. Report what it waits on and let the user finish it.

#### Guarded probes

- `page.on('console')` throws with `page event "console" is not supported. Read page.console.logs() instead.` Read console lines with `page.console.logs()`, which returned one entry with `level`, `message` and `timestamp` when recorded on 2.26.1206.512 on 2026-12-06.
- `page.on('request')` and `page.on('response')` deliver events. Register both before the navigation. One `page.goto` recorded on 2.26.1206.512 on 2026-12-06 produced two requests and two responses with status 200.

### Limits

- Native HAR export, Lighthouse and raw CDP are still absent. A script can write its own JSON from the network events, and that file is script-assembled, never a HAR export.
- `page.context` is undefined, so context cookies and `addCookies()` stay a gap.
- On the 1.26 line all three listeners threw, so a script that must run on both builds wraps each listener in its own `try` and `catch`.
- A call that is absent from the discovered surface is CAPABILITY_UNAVAILABLE and fails closed. A clean unsupported result is a valid PASS. No parity with `bdg console --list` is claimed.
- Three Code Mode callables other than `aside.aside_repl` were not confirmed with `tool_info()`, so confirm each before its first use.
- Human-only boundaries (MFA, CAPTCHA, identity checks, vault unlock, approvals) pause tasks. Plan for resumable waiting, never bypasses.
- `aside repl` exits 1 when the code throws, so a failed probe reads as a failure without inspecting the payload.
- `ASIDE_DEBUG=1` adds raw error causes to CLI output, and the CLI must run as the same OS user as Aside Browser.

### Source

| File | Type | Role |
|---|---|---|
| `references/troubleshooting.md` | Document | Full error taxonomy and recovery sequences |
| `references/session-management.md` | Document | Binding, daemon and concurrency model behind the failures |
| `scripts/doctor.sh` | Code | One-command read-only triage across all surfaces |
| `manual-testing-playbook/recovery-and-failure/missing-binary.md` | Playbook | ASD-014 CLI_MISSING diagnosis without installing |
| `manual-testing-playbook/recovery-and-failure/dead-mcp-process.md` | Playbook | ASD-015 dead-child classification and clean respawn |
| `manual-testing-playbook/mcp-transport/unbound-profile-error.md` | Playbook | ASD-010 PROFILE_UNBOUND classification |
| `manual-testing-playbook/probes-and-gaps/console-probe.md` | Playbook | ASD-012 console capture probe on 2.x with the older-build fallback |
| `manual-testing-playbook/probes-and-gaps/network-probe.md` | Playbook | ASD-013 network event capture probe with script-assembled JSON |

### Related

- [Install](#install) covers the doctor that runs this triage end-to-end
- [Mcp](#mcp) covers the transport whose failures this domain classifies

---

## Headless signed-in runs

Use this when a task must leave your screens alone. It runs a headless copy of your Aside profile, so a signed-in page opens signed in and no window reaches a screen.

**Example:** `bash .skilled/skills/mcp-browser-use/shared/scripts/headless-profile.sh start --browser aside --json`

### How it works

- `aside exec`, `aside repl` and the Aside MCP always work in the visible Aside app. A task that must leave the user's screens alone runs a headless copy of the Aside profile instead.
- The hub script `headless-profile.sh` makes the copy, starts it with no window and prints the address a DevTools client connects to. Start it with the example above and read the address from the JSON.
- The script copies the real Aside profile with an instant APFS copy and runs it as `--headless=new` on `http://127.0.0.1:9333`.
- The `chrome_devtools_headless` manual runs `chrome-devtools-mcp --browserUrl http://127.0.0.1:9333`, so a Code Mode chain reaches the copy through it. `bdg --chrome-ws-url <page websocket>` works too.
- The copy carries every login the user has in Aside, so a signed-in page opens signed in. It is driven through the `chrome_devtools_headless` Code Mode manual with the Chrome DevTools tool set. Aside's own agent, REPL and MCP do not drive it.
- The copy is a snapshot. After the user signs in to a new site in Aside, run `refresh` so the copy picks up that login. Run `stop` when the task ends and `wipe` to delete the copy.
- The copy lives under `${XDG_STATE_HOME:-~/.local/state}/skilled/headless-browser`, or under `SKILLED_HEADLESS_STATE`, in a `0700` folder outside any repository, because it holds live session cookies.
- Evidence is one run on 2026-12-16. A ClickUp task page opened signed in, in about 2 seconds over CDP and about 5 seconds through `chrome-devtools-mcp`. No window reached a screen. The script itself is covered by `headless-profile.test.sh` against a fake browser.

### Limits

- The capability class is MUTATING on the browser side, because pages in the copy can change site state under the user's account. The real Aside profile is only read.
- The copy has no Aside memory, history, session control or Vault autofill, so a task that needs them runs in the Aside app.
- Bladebro cannot drive the headless copy, because Aside opens no page target that Bladebro's launcher accepts.

### Source

| File | Type | Role |
|---|---|---|
| `SKILL.md` | Document | Headless Signed-In Runs section: the start command, the refresh and stop rules and what the copy lacks |
| `../shared/scripts/headless-profile.sh` | Code | Copies the profile, starts it headless and reports its state |
| `../../SKILL.md` | Document | The no-window route, the clone model and the driving rules |
| `manual-testing-playbook/mcp-transport/headless-signed-in-run.md` | Playbook | ASD-031 starts the copy, reads a signed-in page through `chrome_devtools_headless` and stops it |
| `../shared/scripts/tests/headless-profile.test.sh` | Test | Covers the script against a fake browser |

### Related

- [Sub-profiles](features--repl-and-task.md#sub-profiles) covers a second account of one site inside the visible app
- [Mcp](#mcp) covers the registered `aside` manual, which works in the visible app
