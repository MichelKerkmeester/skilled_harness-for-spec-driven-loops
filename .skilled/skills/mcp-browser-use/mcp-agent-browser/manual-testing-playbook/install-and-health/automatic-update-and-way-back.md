---
title: "AGB-012 -- Automatic update and way back"
description: "This scenario validates automatic update and way back for `AGB-012`. Show the update status, run one update check and bring the old version back."
version: 1.0.0.0
---

# AGB-012 -- Automatic update and way back

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `AGB-012`.

---

## 1. OVERVIEW

Show the update status, run one update check and bring the old version back.

### Why This Matters

The scenario proves one feature of the mode on a local page with no window and its recorded run carries the date 2026-12-26.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `AGB-012` and confirm the expected signals without contradictory evidence.

- Objective: Show the update status, run one update check and bring the old version back.
- Real user request: `Check the agent-browser update status, run an update, then roll back to the previous version.`
- Prompt: `Check the agent-browser update status, run an update, then roll back to the previous version.`
- Expected execution process: run the commands in order from the repository root on macOS, read each output and exit status, then judge them against the pass/fail criteria.
- Expected signals: Step 1 names the installed version, the held version if any and the job state
- Desired user-visible outcome: Show the update status, run one update check and bring the old version back.
- Pass/fail: PASS if the update leaves a working program after its checks and rollback restores the prior version which the wrapper still runs. FAIL if an update lands without its checks passing, a failed test replaces the old version, or rollback fails to restore it.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Check the agent-browser update status, run an update, then roll back to the previous version.`

### Commands

1. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/auto-update.sh status`
2. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/auto-update.sh update`
3. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/auto-update.sh status`
4. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/auto-update.sh rollback`
5. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --version`

### Expected

- Step 1 names the installed version, the held version if any and the job state
- Step 2 either moves to the newest release after its checks pass or reports that the installed version is current and exits 0 either way
- Step 4 brings the previous version back and step 5 prints that version

### Evidence

Each status output, the update result, the rollback result and the closing version read.

Recorded run: NOT RUN on 2026-12-26. This scenario needs the live install and job on this Mac. The wrapper already refuses the built-in upgrade command so updates stay behind the shared updater.

### Pass / Fail

- **Pass**: the update leaves a working program after its checks and rollback restores the prior version which the wrapper still runs.
- **Fail**: an update lands without its checks passing, a failed test replaces the old version, or rollback fails to restore it.

### Failure Triage

1. Stop the job with the remove command named in INSTALL-GUIDE.md and record the status output before any repair.
2. Read the updater log under ~/.local/share and compare the recorded digests with the installed files.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `install-and-health/automatic-update-and-way-back.md` | Canonical per-feature execution contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/auto-update.sh` | Calls the shared updater for this browser |
| `.skilled/skills/mcp-browser-use/shared/scripts/browser-auto-update.sh` | Stages, checks, swaps, records and schedules updates |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/references/install-and-verify.md` | The update steps and what the checks do not prove |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/feature-catalog/install-and-health/automatic-update-and-way-back.md` | Feature catalog entry: Automatic update and way back |

---

## 5. SOURCE METADATA

- Group: Install And Health
- Playbook ID: AGB-012
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `install-and-health/automatic-update-and-way-back.md`
