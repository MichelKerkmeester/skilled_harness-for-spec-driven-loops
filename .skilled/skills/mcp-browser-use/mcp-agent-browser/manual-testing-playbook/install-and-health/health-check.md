---
title: "AGB-011 -- Health check"
description: "This scenario validates health check for `AGB-011`. Run the health check of this mode on a healthy install."
version: 1.0.0.0
---

# AGB-011 -- Health check

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `AGB-011`.

---

## 1. OVERVIEW

Run the health check of this mode on a healthy install.

### Why This Matters

The scenario proves one feature of the mode on a local page with no window and its recorded run carries the date 2026-12-26.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `AGB-011` and confirm the expected signals without contradictory evidence.

- Objective: Run the health check of this mode on a healthy install.
- Real user request: `Run the health check for the agent-browser mode.`
- Prompt: `Run the health check for the agent-browser mode.`
- Expected execution process: run the commands in order from the repository root on macOS, read each output and exit status, then judge them against the pass/fail criteria.
- Expected signals: Step 1 reports the program, the installed files and the sandbox state and exits 0 on a healthy install
- Desired user-visible outcome: Run the health check of this mode on a healthy install.
- Pass/fail: PASS if the health check exits 0 and names no missing program, changed file or sandbox fault. FAIL if the health check exits 1 or names a fault on a healthy install.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Run the health check for the agent-browser mode.`

### Commands

1. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/doctor.sh`
2. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --version`

### Expected

- Step 1 reports the program, the installed files and the sandbox state and exits 0 on a healthy install
- Step 2 prints the installed version and exits 0

### Evidence

The health check output and exit status, plus the version read.

Recorded run: NOT RUN on 2026-12-26. This scenario needs the installed program and the finished health script. The upstream doctor command alone reported 8 pass results, 1 warn result and 0 fail results in the trial.

### Pass / Fail

- **Pass**: the health check exits 0 and names no missing program, changed file or sandbox fault.
- **Fail**: the health check exits 1 or names a fault on a healthy install.

### Failure Triage

1. Read the first fault line and confirm the program path it checked.
2. Compare the installed files with the update record before touching the install.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `install-and-health/health-check.md` | Canonical per-feature execution contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/doctor.sh` | The health check of this mode |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/references/install-and-verify.md` | The install and verify steps |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/feature-catalog/install-and-health/health-check.md` | Feature catalog entry: Health check |

---

## 5. SOURCE METADATA

- Group: Install And Health
- Playbook ID: AGB-011
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `install-and-health/health-check.md`
