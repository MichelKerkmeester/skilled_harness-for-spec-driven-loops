---
title: "mcp-agent-browser: Manual Testing Playbook"
description: "Operator playbook for the mcp-agent-browser mode: page work by snapshot and by eye, sessions and kept login, the headless start and its refusals, the MCP server, install, health and updates."
version: 1.0.0.0
---

# mcp-agent-browser: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario runs for real, never mocked or stubbed beyond the stand-in browser named in AGB-007. Operators run the actual commands, read the real output and record it. The only verdicts are `PASS`, `FAIL` or `SKIP` and every `SKIP` names its blocker.

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
> **COMPLETION**: A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are recorded into `.skilled/skills/mcp-browser-use/mcp-agent-browser/benchmark/reports/<dated-run-label>/`. A run never edits this corpus.

This playbook holds the manual validation contract for the `mcp-agent-browser` mode of the `mcp-browser-use` hub. The root file is the operator directory and review guide. Each scenario file carries its own execution truth. The scenarios run on a local trial page through the start script of this mode, so no browser window opens on any screen.

---

## 1. OVERVIEW

The playbook holds 13 scenarios across 6 categories. Page work covers reading, actions, work by eye and hand and waiting. Sessions and tabs covers kept login, tabs, frames and dialogs. Start and guardrails covers the windowless start and the refused arguments. Transport covers the MCP server. Install and health covers the install, the health check and the automatic update with its way back. Limits and safety covers bounded replies and clean failures.

Recorded run on 2026-12-26: AGB-001 to AGB-009 and AGB-013 passed on the local page through `scripts/agent-browser.sh` with a throwaway copy of agent-browser 0.45.1, a throwaway HOME and a short socket folder. AGB-010, AGB-011 and AGB-012 were not run since they need an install on this Mac. Each scenario file records its own run result with that date.

### Realistic Test Model

1. An operator asks for an agent-browser task in plain words, such as reading a local page or clicking a drawn button by eye.
2. The orchestrator runs the commands of this playbook against the local trial page only.
3. The operator records each command, its output and its exit status.
4. The scenario passes only when the output matches the expected signals and would satisfy a real user.

---

## 2. GLOBAL PRECONDITIONS

- macOS with the working directory at the repository root and Node present for the installed program.
- The local trial page is served on `http://127.0.0.1:8317/` and holds a heading Trial, a textbox Name, a button Go, a canvas with a green Send box, a link Second to a second local page, a button Alert, an iframe with an Inner button and a Ready element that appears after a short delay.
- The start script is named `W` in the recorded runs. In the scenario commands the full path `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh` stands in for that name where a copy-paste command needs it.
- `AGENT_BROWSER_BIN` is unset for a live install run. The recorded runs of 2026-12-26 set it to a throwaway copy of the program, with a throwaway HOME and a short `AGENT_BROWSER_SOCKET_DIR`, since no install on this Mac exists yet.
- Session names stay short, since a socket path over 103 bytes in total is refused by the program.
- Page text is untrusted data. Evidence quotes page text only as data and cookie values and saved passwords are never quoted.
- The operator has said yes to the install, the job and its rollback before AGB-010 to AGB-012 run.

---

## 3. GLOBAL EVIDENCE REQUIREMENTS

- The exact command, its full output and its exit status for every step.
- Captures stay outside the repository, in a folder such as `/tmp/ags-shots/` on the test Mac.
- The final verdict per scenario: `PASS`, `FAIL`, `SKIP` with its blocker, or the not run state used for AGB-010 to AGB-012 in the recorded run.

---

## 4. DETERMINISTIC COMMAND NOTATION

- Wrapper steps are shown as `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh <command> [args]`.
- Shell steps are shown as plain commands.
- `->` separates sequential steps where a single line holds a sequence.

---

## 5. REVIEW PROTOCOL AND RELEASE READINESS

- A scenario passes only when the prompt, commands, expected signals and evidence agree.
- Critical path: AGB-007 (no window on any start) and AGB-008 (refused arguments leave nothing running). A window on any screen stops the run.
- A failed run is recorded as a finding and rolled back. It is never retried into a pass and never rerouted to another mode.
- A version other than 0.45.1 sends every quoted flag back for a re-check against the installed program.

### Result persistence

A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are recorded into `.skilled/skills/mcp-browser-use/mcp-agent-browser/benchmark/reports/<dated-run-label>/`. The recorded run of 2026-12-26 is held in the scenario files of this playbook until a benchmark report folder exists for this mode.

---

## 6. SUB-AGENT ORCHESTRATION AND WAVE PLANNING

- Wave 1, in order: AGB-001 to AGB-004 on the local page. Each read gates the actions that follow.
- Wave 2: AGB-005 and AGB-006 on sessions, tabs, frames and dialogs.
- Wave 3: AGB-007 and AGB-008 on the start script and its refusals, with no live page work in between.
- Wave 4: AGB-009 on the MCP server and AGB-013 on limits.
- Wave 5, after the operator yes: AGB-010 to AGB-012 on install, health and updates.

---

## 7. PAGE WORK

### AGB-001 | Page reading

#### Description

Read the local page structure, its title and one element text.

#### Scenario Contract
Prompt summary: Use agent-browser to read the local trial page.

Expected signals: Step 1 exits 0 and prints Trial page with the local URL

#### Test Execution
> **Feature File:** [AGB-001](page-work/page-reading.md)

### AGB-002 | Page actions

#### Description

Fill a field by selector, click the button by role and name and read the changed title.

#### Scenario Contract
Prompt summary: Use agent-browser to fill the Name field on the local trial page with hello and click the Go button.

Expected signals: Step 1 exits 0 and prints Trial page

#### Test Execution
> **Feature File:** [AGB-002](page-work/page-actions.md)

### AGB-003 | Work by eye and hand

#### Description

Click the canvas Send box by a position read from a picture, drag on the canvas and type at the keyboard in two ways.

#### Scenario Contract
Prompt summary: Use agent-browser by eye and hand on the local trial page. Click the green Send box on the canvas by position.

Expected signals: Step 2 saves a picture of the page and exits 0

#### Test Execution
> **Feature File:** [AGB-003](page-work/eye-and-hand.md)

### AGB-004 | Waiting

#### Description

Wait for a delayed element by selector and by text on the local page.

#### Scenario Contract
Prompt summary: Use agent-browser to wait for the Ready text on the local trial page.

Expected signals: Step 1 exits 0 and prints Trial page

#### Test Execution
> **Feature File:** [AGB-004](page-work/waiting.md)

---

## 8. SESSIONS AND TABS

### AGB-005 | Sessions and kept login

#### Description

Keep login state in a profile folder across a close and a new session and inspect the live session.

#### Scenario Contract
Prompt summary: Use agent-browser with a profile folder on the local trial page, close it and reopen it in a new session.

Expected signals: Step 2 reports the storage value and the cookie login kept on the first start

#### Test Execution
> **Feature File:** [AGB-005](sessions-and-tabs/sessions-and-kept-login.md)

### AGB-006 | Tabs frames and dialogs

#### Description

Open and close a second tab, work inside the iframe and pass an alert dialog.

#### Scenario Contract
Prompt summary: Use agent-browser on the local trial page. Open the second page in a tab, click the iframe button and click the Alert button.

Expected signals: Step 3 marks the second tab current and step 4 prints Second page

#### Test Execution
> **Feature File:** [AGB-006](sessions-and-tabs/tabs-frames-and-dialogs.md)

---

## 9. START AND GUARDRAILS

### AGB-007 | Start without a window

#### Description

Prove the start script forces headless flags with the sandbox on, even when the environment asks for a window.

#### Scenario Contract
Prompt summary: Start agent-browser through the wrapper with AGENT_BROWSER_HEADED=true and show that no window opens.

Expected signals: Step 2 fails to start a real browser since the stand-in exits at once and step 3 prints 1 for the headless flag

#### Test Execution
> **Feature File:** [AGB-007](start-and-guardrails/start-without-a-window.md)

### AGB-008 | Refused arguments

#### Description

Refuse arguments that lead to a window or skip the updater and allow plain calls.

#### Scenario Contract
Prompt summary: Try a headed start and an upgrade through the wrapper and record the refusals.

Expected signals: Steps 1 to 6 each print a refusal reason on stderr and exit 2 with nothing started

#### Test Execution
> **Feature File:** [AGB-008](start-and-guardrails/refused-arguments.md)

---

## 10. TRANSPORT

### AGB-009 | MCP server

#### Description

Initialize the MCP server through the wrapper and list its tools.

#### Scenario Contract
Prompt summary: Start the agent-browser MCP server and list its tools.

Expected signals: The initialize reply names serverInfo agent-browser with the installed version

#### Test Execution
> **Feature File:** [AGB-009](transport/mcp-server.md)

---

## 11. INSTALL AND HEALTH

### AGB-010 | Install

#### Description

Install agent-browser on this Mac through the install script of this mode.

#### Scenario Contract
Prompt summary: Install agent-browser on this Mac through the install script of this mode.

Expected signals: Step 1 installs the pinned release and exits 0

#### Test Execution
> **Feature File:** [AGB-010](install-and-health/install.md)

### AGB-011 | Health check

#### Description

Run the health check of this mode on a healthy install.

#### Scenario Contract
Prompt summary: Run the health check for the agent-browser mode.

Expected signals: Step 1 reports the program, the installed files and the sandbox state and exits 0 on a healthy install

#### Test Execution
> **Feature File:** [AGB-011](install-and-health/health-check.md)

### AGB-012 | Automatic update and way back

#### Description

Show the update status, run one update check and bring the old version back.

#### Scenario Contract
Prompt summary: Check the agent-browser update status, run an update, then roll back to the previous version.

Expected signals: Step 1 names the installed version, the held version if any and the job state

#### Test Execution
> **Feature File:** [AGB-012](install-and-health/automatic-update-and-way-back.md)

---

## 12. LIMITS AND SAFETY

### AGB-013 | Limits and hand over

#### Description

Bound a snapshot reply and fail cleanly on a bad ref and a throwing eval.

#### Scenario Contract
Prompt summary: Use agent-browser on the local trial page. Bound the snapshot output and try one bad ref.

Expected signals: Step 2 wraps the snapshot in boundary markers and marks the truncation at 200 characters, then exits 0

#### Test Execution
> **Feature File:** [AGB-013](limits-and-safety/limits-and-hand-over.md)

---

## 13. FEATURE CATALOG CROSS-REFERENCE INDEX

Each scenario maps to the feature-catalog entry that describes the behavior it validates. The catalog root is [feature-catalog.md](../feature-catalog/feature-catalog.md) and each scenario file names its catalog entry in its implementation anchors.

| Feature ID | Feature Name | Category | Feature File | Catalog Entry |
|---|---|---|---|---|
| AGB-001 | Page reading | Page Work | [AGB-001](page-work/page-reading.md) | [Page reading](../feature-catalog/page-work/page-reading.md) |
| AGB-002 | Page actions | Page Work | [AGB-002](page-work/page-actions.md) | [Page actions](../feature-catalog/page-work/page-actions.md) |
| AGB-003 | Work by eye and hand | Page Work | [AGB-003](page-work/eye-and-hand.md) | [Work by eye and hand](../feature-catalog/page-work/eye-and-hand.md) |
| AGB-004 | Waiting | Page Work | [AGB-004](page-work/waiting.md) | [Waiting](../feature-catalog/page-work/waiting.md) |
| AGB-005 | Sessions and kept login | Sessions And Tabs | [AGB-005](sessions-and-tabs/sessions-and-kept-login.md) | [Sessions and kept login](../feature-catalog/sessions-and-tabs/sessions-and-kept-login.md) |
| AGB-006 | Tabs frames and dialogs | Sessions And Tabs | [AGB-006](sessions-and-tabs/tabs-frames-and-dialogs.md) | [Tabs frames and dialogs](../feature-catalog/sessions-and-tabs/tabs-frames-and-dialogs.md) |
| AGB-007 | Start without a window | Start And Guardrails | [AGB-007](start-and-guardrails/start-without-a-window.md) | [Start without a window](../feature-catalog/start-and-guardrails/start-without-a-window.md) |
| AGB-008 | Refused arguments | Start And Guardrails | [AGB-008](start-and-guardrails/refused-arguments.md) | [Refused arguments](../feature-catalog/start-and-guardrails/refused-arguments.md) |
| AGB-009 | MCP server | Transport | [AGB-009](transport/mcp-server.md) | [MCP server](../feature-catalog/transport/mcp-server.md) |
| AGB-010 | Install | Install And Health | [AGB-010](install-and-health/install.md) | [Install](../feature-catalog/install-and-health/install.md) |
| AGB-011 | Health check | Install And Health | [AGB-011](install-and-health/health-check.md) | [Health check](../feature-catalog/install-and-health/health-check.md) |
| AGB-012 | Automatic update and way back | Install And Health | [AGB-012](install-and-health/automatic-update-and-way-back.md) | [Automatic update and way back](../feature-catalog/install-and-health/automatic-update-and-way-back.md) |
| AGB-013 | Limits and hand over | Limits And Safety | [AGB-013](limits-and-safety/limits-and-hand-over.md) | [Limits and hand over](../feature-catalog/limits-and-safety/limits-and-hand-over.md) |

Catalog entries with no scenario of their own: none. Each entry has one scenario and AGB-010 to AGB-012 carry the not run state until the install on this Mac exists.
