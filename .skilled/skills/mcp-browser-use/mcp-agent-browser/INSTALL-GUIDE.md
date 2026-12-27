---
title: "Agent Browser Installation Guide"
description: "Install agent-browser through the packet scripts after an operator yes and verify the CLI and the MCP server and the update job and remove it again."
version: 1.0.1.0
---

# Agent Browser Installation Guide

> Install `agent-browser` through the packet scripts after an operator yes. Verify the CLI lane and the MCP lane and the update job. Remove the program and the job again when the work is done.

---

## 0. AI-FIRST INSTALL GUIDE

Paste this prompt to an AI agent to run the install with you.

```text
Install agent-browser on this host. Steps:
1. Run `uname -s` and `uname -m` and `command -v agent-browser`. Report each result.
2. If a path prints for agent-browser then report its version through the start script and stop.
3. State the rollback. Ask me for a yes. Then run: bash .skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/install.sh
4. Run: bash .skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/doctor.sh
5. Run the version command through the start script and report the version line.
6. Do not run a direct program upgrade and do not run `npm update -g agent-browser` without asking me first.
Report each step output and stop on any failure.
```

### Quick Success Check

```bash
command -v agent-browser
.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --version
```

Expect a path on the first line. Expect one version line on the second command. This guide fixes no host version number.

---

## 1. OVERVIEW

### Core Principle

Install is an operator decision. A workflow reports the install command and stops. It never installs on its own. The one automatic path is the update job. That job runs only after an operator asked for the job. The checks and probes live in [`references/install-and-verify.md`](references/install-and-verify.md). This guide walks the same install through the packet scripts.

### Distribution

`agent-browser` ships as the npm package `agent-browser`. The package holds one native program per platform. A trial on a Mac used the `agent-browser-darwin-arm64` program of version 0.45.1. The trial ran from a throwaway folder and did not install on the host.

### Two Surfaces After Install

| Surface | Launch | Use |
|---|---|---|
| CLI | `scripts/agent-browser.sh` of this mode | The default transport for browser work in this mode |
| MCP server | `scripts/agent-browser.sh mcp` over stdio | The MCP transport when a client asks for it |

The MCP server is registered in `.utcp_config.json` as `agent_browser`, for the checkout this guide ships in. The command lane works without it. See [`references/mcp-wiring.md`](references/mcp-wiring.md).

### No Window Rule

Every browser start in this mode goes through `scripts/agent-browser.sh`. That script forces the headless Chrome script of this mode. It loads the config file of this mode with the window off. It refuses flags and commands that would lead to a window. The full refusal list is in section 9 of [`references/cli-reference.md`](references/cli-reference.md).

---

## 2. PREREQUISITES

### Platform Support

- **macOS.** The trial ran on macOS arm64. The update job on a Mac runs at login and every six hours after an operator installs it.
- **Linux.** The scheduler of the host runs the update verb on a cadence that the operator chose. This mode installs no job of its own on Linux.
- **Node.js and npm.** The npm install path needs them. Record the version lines from `node --version` and `npm --version`.
- **A Chrome or Chromium program.** The headless Chrome script looks at the Google Chrome app path and the Chromium app path and the PATH names `google-chrome` and `chromium` and `chromium-browser`. It exits with code 127 when it finds none.

---

## 3. INSTALLATION

### Step 1: Get the operator yes

State the rollback first. For a full removal run `remove-job` on a Mac job and then run `npm uninstall -g agent-browser`. On Linux remove the host scheduler entry first and then run the same uninstall command.

### Step 2: Run the install wrapper

```bash
bash .skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/install.sh
```

Stop on a failure. Do not work around a failed install with a direct program upgrade. The start script refuses `upgrade` with exit code 2.

### Step 3: Run the health check

```bash
bash .skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/doctor.sh
```

Read the output and the exit status. A failure stops the install. Report the failure text to the operator.

### Step 4: Record the version

```bash
.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --version
```

Record the version line in the run report. The update job can move that version forward later.

---

## 4. CONFIGURATION

### Automatic Updates

Installing the job needs an operator yes once. After that yes the job looks for a new release on its schedule.

```bash
S=.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/auto-update.sh
bash $S install-job
bash $S status
bash $S update
bash $S rollback
bash $S remove-job
```

`install-job` puts the scheduled job on the host. `status` shows the updater status. `update` runs one update pass now. `rollback` brings the previous version back. `remove-job` takes the scheduled job off the host and leaves the program installed.

On a Mac the job runs at login and every six hours. On Linux let the scheduler of the host run the `update` verb. This mode installs no job of its own on Linux.

A new version runs only after the npm signatures pass and the build attestation check passes. A version that fails its test on a local page leaves the old version in place. The checks prove an unchanged download from its publisher. They never prove a release harmless. The full limit text is in [`references/install-and-verify.md`](references/install-and-verify.md).

The mode script calls the shared updater for both browsers. The shared updater lives at `shared/scripts/browser-auto-update.sh` and stages and swaps and runs the job for this browser and for Bladebro.

The image of the bots fixes its own version of this program. The host job does not change that image. A host update changes the host install only.

### MCP Launch

Code Mode reaches the server through the `agent_browser` entry in `.utcp_config.json`. Any other MCP client launches the stdio server with the start script and the argument `mcp`. The default core profile lists 36 tools. Discover tool names in the client session. The `extraArgs` limit and the headed gap are in [`references/mcp-wiring.md`](references/mcp-wiring.md).

### Start Script Setup

The start script sets the browser path to the headless Chrome script of this mode. It sets the config path to the config file of this mode. That config file holds the window off. It unsets the headed env value and the engine env value and the provider env value and the auto connect env value and the cdp env value and the plugins env value. It turns the Chrome age check off for each start. Details are in section 9 of [`references/cli-reference.md`](references/cli-reference.md).

---

## 5. VERIFICATION

### One-Command Health Check

```bash
bash .skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/doctor.sh
```

Expect a pass result for the installed program. Read the output and the exit status. Stop on a failure and report the failure text.

### Refusal Probe

```bash
.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --headed open about:blank
```

Expect exit code 2. Nothing runs after that refusal. A browser window must not open.

### Full Verification Checklist

- [ ] The operator said yes to the install
- [ ] `command -v agent-browser` prints a path
- [ ] The start script `--version` command prints one version line
- [ ] The doctor script passes for the installed program
- [ ] The refusal probe exits with code 2
- [ ] A local test page probe through the start script ends each command with exit code 0
- [ ] The MCP server lists 36 tools in the core profile when the MCP lane is used
- [ ] The `status` verb of `scripts/auto-update.sh` ran and its output was read when the job is installed
- [ ] No direct program upgrade ran at any point

---

## 6. UNINSTALLATION

On a Mac run `remove-job` first when the job is installed. On Linux remove the host scheduler entry that calls the `update` verb. Then remove the program.

```bash
bash .skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/auto-update.sh remove-job
npm uninstall -g agent-browser
```

The uninstall command removes the npm package and its native program. It does not delete profile folders that a task created. It does not delete saved state files that a task created. Delete such folders only after you confirm that no needed login lives in them.

When an update misbehaves run the `rollback` verb instead of a full removal. That verb brings the previous version back. A full removal is the path above.

---

## 7. TROUBLESHOOTING

| Symptom | Fix |
|---|---|
| `agent-browser is not installed` with exit 127 | The program is missing. Ask for an operator yes and run `scripts/install.sh` |
| `no Chrome or Chromium found` with exit 127 | Install Chrome or Chromium. Or set `CHROME_PATH` to a Chrome program file |
| Exit 2 from the start script | Read the refusal text. Use a form from section 9 of [`references/cli-reference.md`](references/cli-reference.md) |
| Socket path refused as too long | Shorten the session name and the socket folder |
| Unknown ref or stale ref errors | Take a fresh snapshot and use a current ref |
| MCP tool count differs from 36 | The profile or the version changed. Discover the tools again in the client |
| A direct upgrade temptation | Do not run it. Use the `update` verb of `scripts/auto-update.sh` |

---

## 8. RELATED RESOURCES

- [`references/install-and-verify.md`](references/install-and-verify.md): steps and checks and probes and removal.
- [`references/cli-reference.md`](references/cli-reference.md): commands and exit codes and errors and refusals.
- [`references/eye-and-hand.md`](references/eye-and-hand.md): picture work by position.
- [`references/mcp-wiring.md`](references/mcp-wiring.md): the stdio server and the `extraArgs` limit and the registry fact.
- [`scripts/README.md`](scripts/README.md): what each script does.
