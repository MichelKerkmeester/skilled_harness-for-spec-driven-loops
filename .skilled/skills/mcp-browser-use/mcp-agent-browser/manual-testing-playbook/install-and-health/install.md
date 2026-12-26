---
title: "AGB-010 -- Install"
description: "This scenario validates install for `AGB-010`. Install agent-browser on this Mac through the install script of this mode."
version: 1.0.0.0
---

# AGB-010 -- Install

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `AGB-010`.

---

## 1. OVERVIEW

Install agent-browser on this Mac through the install script of this mode.

### Why This Matters

The scenario proves one feature of the mode on a local page with no window and its recorded run carries the date 2026-12-26.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `AGB-010` and confirm the expected signals without contradictory evidence.

- Objective: Install agent-browser on this Mac through the install script of this mode.
- Real user request: `Install agent-browser on this Mac through the install script of this mode.`
- Prompt: `Install agent-browser on this Mac through the install script of this mode.`
- Expected execution process: run the commands in order from the repository root on macOS, read each output and exit status, then judge them against the pass/fail criteria.
- Expected signals: Step 1 installs the pinned release and exits 0
- Desired user-visible outcome: Install agent-browser on this Mac through the install script of this mode.
- Pass/fail: PASS if the install exits 0 and the version read through the wrapper prints a version. FAIL if the install errors, or the version read fails after it.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Install agent-browser on this Mac through the install script of this mode.`

### Commands

1. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/install.sh`
2. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --version`

### Expected

- Step 1 installs the pinned release and exits 0
- Step 2 prints the installed version and exits 0

### Evidence

The install output, the version read and each exit status.

Recorded run: NOT RUN on 2026-12-26. This scenario needs an install on this Mac, which waits for the finished install script and an operator yes. The trial installed 0.45.1 into a throwaway folder only.

### Pass / Fail

- **Pass**: the install exits 0 and the version read through the wrapper prints a version.
- **Fail**: the install errors, or the version read fails after it.

### Failure Triage

1. Read INSTALL-GUIDE.md and rerun the failing step in the open to capture the first error line.
2. Check that no earlier install folder blocks the script and record the state before any cleanup.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `install-and-health/install.md` | Canonical per-feature execution contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/install.sh` | Installs agent-browser on this Mac |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/INSTALL-GUIDE.md` | The install steps and their checks |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/feature-catalog/install-and-health/install.md` | Feature catalog entry: Install |

---

## 5. SOURCE METADATA

- Group: Install And Health
- Playbook ID: AGB-010
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `install-and-health/install.md`
