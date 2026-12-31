---
title: "mcp-aside-devtools: INSTALL"
description: "Feature catalog for the INSTALL category of the mcp-aside-devtools skill."
version: 1.0.3.0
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
---

# mcp-aside-devtools: INSTALL

Operator-invoked setup and diagnostics: the official curl installer for macOS and Linux, the packaged wrapper and the read-only doctor.

| Feature | One-line description | Class | Canonical invocation |
|---|---|---|---|
| CLI install (operator-invoked) | Official curl bootstrap installer. The wrapper adds a platform gate, a pinned sha256 check and idempotency | MUTATING (host install) | `bash scripts/install.sh` |
| Health diagnostics | Read-only doctor: binary, version, account, MCP handshake, the four default tools and the registered manual | READ-ONLY | `bash scripts/doctor.sh` |
| CLI settings | Read the effective settings. The `save-sessions`, `computer-use` and `analytics` switches are operator-invoked | READ-ONLY to read, MUTATING to switch | `aside settings get` |
| CLI update (operator-invoked) | Check for and install the newest release | MUTATING (host install) | `aside update` |

See [Install](#install) for prerequisites, the preflight fixture discipline and the never-install-implicitly rule. See [Settings and update](#settings-and-update) for the settings group, the Computer Use switch and the updater.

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
| `../INSTALL-GUIDE.md` | Guide | Full install, sign-in, permission tiers, registered MCP wiring |
| `scripts/install.sh` | Script | Operator-invoked installer wrapper with a macOS and Linux platform gate |
| `scripts/doctor.sh` | Script | Read-only diagnostics with handshake probe, default tool inventory and manual check |
| `../mcp-servers/aside-cli/README.md` | Server package | Install pointer for the binary |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `../manual-testing-playbook/cli-lifecycle/install-version.md` | Manual playbook | ASD-001 install + version check |
| `../manual-testing-playbook/cli-lifecycle/help-fixture.md` | Manual playbook | ASD-002 version-pinned help fixture capture |
| `../manual-testing-playbook/cli-lifecycle/account-status.md` | Manual playbook | ASD-003 read-only account state |

### Related

- [Troubleshoot](feature-catalog.md#troubleshoot-1) covers missing-binary and signed-out recovery
- [Mcp](feature-catalog-mcp.md#mcp) covers the registered manual the doctor verifies

## Settings and update

The aside settings group and aside update on Aside 2.x: read the effective CLI settings, and the three switches and the updater that change the user's machine or account and stay operator-invoked.

Reads the CLI settings and names the switches this skill never flips. `aside settings get` prints the effective CLI settings as JSON. The three switches change an account or the machine. `aside update` installs a new release.

The capability class is READ-ONLY for `aside settings get` and MUTATING for the rest of the group and for `aside update`. A mutating command here is operator-invoked. This skill names it and stops.

Every command on this page was read from `aside settings --help` and `aside update --help` on 2.26.1206.512. None was run. Not yet run on 2.26.1206.512.

### How It Works

`aside settings get` prints the effective settings as JSON. Run it to see what a run will do before it starts. Its output can name an account, so it follows the capture rules in `../SKILL.md` and stays out of the repository.

The three switches each take `enable` or `disable`:

- `aside settings save-sessions <value>` puts CLI runs on the browser chat list or keeps them off it. Off is the default.
- `aside settings computer-use <value>` lets Aside control native apps on this computer, as the app's Agents settings do. `aside mcp --computer-use` depends on it.
- `aside settings analytics <value>` turns usage analytics on or off for an account.

`aside settings computer-use enable` is the precondition behind the Computer Use MCP mode. `../SKILL.md` forbids this skill from enabling Computer Use, so the operator runs the switch and this skill reports that it is needed.

`aside update` checks for a newer release and installs it. `-y` skips the confirmation. `aside --update` is a shortcut for the same command. An update changes the build that every reference here was recorded on, so the doctor and the help fixture run again after one.

The default account and browser profile are not set here. `aside account use` chooses them.

The `aside settings` group and `aside update` are new in 2.x.

### Implementation

| File | Layer | Role |
|---|---|---|
| `aside-cli-reference.md` | Shared | The Setup rows for `aside settings` and `aside update`, and the rule that keeps them operator-invoked |
| `mcp-wiring.md` | Shared | The Computer Use MCP mode that the `computer-use` switch gates |
| `scripts/doctor.sh` | Script | The read-only check to rerun after an update |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `../manual-testing-playbook/cli-lifecycle/help-fixture.md` | Manual playbook | ASD-002 captures the help that lists `aside settings` and `aside update` |

No scenario runs a settings switch or the updater, because each one changes the operator's machine or account.

### Related

- [Install](#install) covers the installer and the doctor
- [Mcp](feature-catalog-mcp.md#mcp) covers the MCP modes, Computer Use included
- [Session control](feature-catalog-task.md#session-control) covers the sessions that `save-sessions` shows or hides
