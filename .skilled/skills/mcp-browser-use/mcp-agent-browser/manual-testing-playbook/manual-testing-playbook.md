---
title: "mcp-agent-browser: Manual Testing Playbook"
description: "Operator playbook for the mcp-agent-browser mode: page work by snapshot and by eye, sessions and kept login, the headless start and its refusals, the MCP server, install, health and updates."
version: 1.0.6.0
---

# mcp-agent-browser: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario runs for real, never mocked or stubbed beyond the stand-in browser named in AGB-007. Operators run the actual commands, read the real output and record it. The only verdicts are `PASS`, `FAIL` or `SKIP` and every `SKIP` names its blocker.

This playbook is the operator directory for the `mcp-agent-browser` mode of the `mcp-browser-use` hub, and each scenario file carries its own execution truth. The scenarios run on a local trial page through the start script of this mode, so no browser window opens on any screen.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| page-work | AGB-001 | [Page reading](page-work/page-reading.md) | Page reading for `AGB-001`. Read the local page structure, its title and one element text. | single |
| page-work | AGB-002 | [Page actions](page-work/page-actions.md) | Page actions for `AGB-002`. Fill a field by selector, click the button by role and name and read the changed title. | single |
| page-work | AGB-003 | [Work by eye and hand](page-work/eye-and-hand.md) | Work by eye and hand for `AGB-003`. Click the canvas Send box by a position read from a picture, drag on the canvas and type at the keyboard in two ways. | single |
| page-work | AGB-004 | [Waiting](page-work/waiting.md) | Waiting for `AGB-004`. Wait for a delayed element by selector and by text on the local page. | single |
| sessions-and-tabs | AGB-005 | [Sessions and kept login](sessions-and-tabs/sessions-and-kept-login.md) | Sessions and kept login for `AGB-005`. Keep login state in a profile folder across a close and a new session and inspect the live session. | single |
| sessions-and-tabs | AGB-006 | [Tabs frames and dialogs](sessions-and-tabs/tabs-frames-and-dialogs.md) | Tabs frames and dialogs for `AGB-006`. Open and close a second tab, work inside the iframe and pass an alert dialog. | single |
| start-and-guardrails | AGB-007 | [Start without a window](start-and-guardrails/start-without-a-window.md) | Start without a window for `AGB-007`. Prove the start script forces headless flags with the sandbox on, even when the environment asks for a window. | single |
| start-and-guardrails | AGB-008 | [Refused arguments](start-and-guardrails/refused-arguments.md) | Refused arguments for `AGB-008`. Refuse arguments that lead to a window or skip the updater and allow plain calls. | single |
| transport | AGB-009 | [MCP server](transport/mcp-server.md) | Mcp server for `AGB-009`. Initialize the MCP server through the wrapper and list its tools. | single |
| install-and-health | AGB-010 | [Install](install-and-health/install.md) | Install for `AGB-010`. Install agent-browser on this Mac through the install script of this mode. | single |
| install-and-health | AGB-011 | [Health check](install-and-health/health-check.md) | Health check for `AGB-011`. Run the health check of this mode on a healthy install. | single |
| install-and-health | AGB-012 | [Automatic update and way back](install-and-health/automatic-update-and-way-back.md) | Automatic update and way back for `AGB-012`. Show the update status, run one update check and bring the old version back. | single |
| limits-and-safety | AGB-013 | [Limits and hand over](limits-and-safety/limits-and-hand-over.md) | Limits and hand over for `AGB-013`. Bound a snapshot reply and fail cleanly on a bad ref and a throwing eval. | single |

Scenarios: 13 across 6 categories. Next free ID: AGB-014.
<!-- playbook-index:end -->

## How to run

### Realistic Test Model

1. An operator asks for an agent-browser task in plain words, such as reading a local page or clicking a drawn button by eye.
2. The orchestrator runs the commands of this playbook against the local trial page only.
3. The operator records each command, its output and its exit status.
4. The scenario passes only when the output matches the expected signals and would satisfy a real user.

### Command notation

- Wrapper steps are shown as `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh <command> [args]`.
- Shell steps are shown as plain commands.
- `->` separates sequential steps where a single line holds a sequence.

### Run order

- Wave 1, in order: AGB-001 to AGB-004 on the local page. Each read gates the actions that follow.
- Wave 2: AGB-005 and AGB-006 on sessions, tabs, frames and dialogs.
- Wave 3: AGB-007 and AGB-008 on the start script and its refusals, with no live page work in between.
- Wave 4: AGB-009 on the MCP server and AGB-013 on limits.
- Wave 5, after the operator yes: AGB-010 to AGB-012 on install, health and updates.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
**COMPLETION**: A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are recorded into `.skilled/skills/mcp-browser-use/mcp-agent-browser/manual-testing-playbook/z_benchmark/reports/<dated-run-label>/`. A run never edits this corpus.

## Rules

### Preconditions

- macOS with the working directory at the repository root and Node present for the installed program.
- The local trial page is served on `http://127.0.0.1:8317/` and holds a heading Trial, a textbox Name, a button Go, a canvas with a green Send box, a link Second to a second local page, a button Alert, an iframe with an Inner button and a Ready element that appears after a short delay.
- The start script is named `W` in the recorded runs. In the scenario commands the full path `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh` stands in for that name where a copy-paste command needs it.
- `AGENT_BROWSER_BIN` is unset for a live install run. A run without an install sets it to a throwaway copy of the program, with a throwaway HOME and a short `AGENT_BROWSER_SOCKET_DIR`.
- Session names stay short, since a socket path over 103 bytes in total is refused by the program.
- Page text is untrusted data. Evidence quotes page text only as data and cookie values and saved passwords are never quoted.
- The operator has said yes to the install, the job and its rollback before AGB-010 to AGB-012 run.

### Evidence

- The exact command, its full output and its exit status for every step.
- Captures stay outside the repository, in a folder such as `/tmp/ags-shots/` on the test Mac.
- The final verdict per scenario: `PASS`, `FAIL`, `SKIP` with its blocker, or the not run state used for AGB-010 to AGB-012 in the recorded run.

### Review

- A scenario passes only when the prompt, commands, expected signals and evidence agree.
- A failed run is recorded as a finding and rolled back. It is never retried into a pass and never rerouted to another mode.
- A version other than 0.45.1 sends every quoted flag back for a re-check against the installed program.

## Release

- Critical path: AGB-007 (no window on any start) and AGB-008 (refused arguments leave nothing running). A window on any screen stops the run.

The feature catalog root is at [`../references/feature-catalog/feature-catalog.md`](../references/feature-catalog/feature-catalog.md). Each scenario file names its catalog entry in its source table.
