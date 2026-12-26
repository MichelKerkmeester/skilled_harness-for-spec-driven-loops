---
title: "AGB-002 -- Page actions"
description: "This scenario validates page actions for `AGB-002`. Fill a field by selector, click the button by role and name and read the changed title."
version: 1.0.0.0
---

# AGB-002 -- Page actions

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `AGB-002`.

---

## 1. OVERVIEW

Fill a field by selector, click the button by role and name and read the changed title.

### Why This Matters

The scenario proves one feature of the mode on a local page with no window and its recorded run carries the date 2026-12-26.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `AGB-002` and confirm the expected signals without contradictory evidence.

- Objective: Fill a field by selector, click the button by role and name and read the changed title.
- Real user request: `Use agent-browser to fill the Name field on the local trial page with hello and click the Go button.`
- Prompt: `Use agent-browser to fill the Name field on the local trial page with hello and click the Go button.`
- Expected execution process: run the commands in order from the repository root on macOS, read each output and exit status, then judge them against the pass/fail criteria.
- Expected signals: Step 1 exits 0 and prints Trial page
- Desired user-visible outcome: Fill a field by selector, click the button by role and name and read the changed title.
- Pass/fail: PASS if both actions exit 0 and the title reads clicked hello. FAIL if an action errors or the title stays at Trial page.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Use agent-browser to fill the Name field on the local trial page with hello and click the Go button.`

### Commands

1. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 open http://127.0.0.1:8317/`
2. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 fill '#n' hello`
3. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 find role button click --name Go`
4. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 get title`

### Expected

- Step 1 exits 0 and prints Trial page
- Step 2 prints Done and exits 0
- Step 3 prints Done and exits 0
- Step 4 prints clicked hello and exits 0

### Evidence

The fill result, the click result, the title read and each exit status.

Recorded run: PASS on 2026-12-26. fill and the role lookup click each printed Done with exit 0 and get title printed clicked hello.

### Pass / Fail

- **Pass**: both actions exit 0 and the title reads clicked hello.
- **Fail**: an action errors or the title stays at Trial page.

### Failure Triage

1. Take a fresh snapshot and confirm the textbox and the button refs before retrying the actions.
2. Run the fill by ref from the snapshot and record which targeting failed.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `page-work/page-actions.md` | Canonical per-feature execution contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/references/cli-reference.md` | The action commands and their targeting rules |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh` | The start script every action runs through |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/feature-catalog/page-work/page-actions.md` | Feature catalog entry: Page actions |

---

## 5. SOURCE METADATA

- Group: Page Work
- Playbook ID: AGB-002
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `page-work/page-actions.md`
