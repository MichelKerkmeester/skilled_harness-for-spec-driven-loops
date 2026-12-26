---
title: "AGB-004 -- Waiting"
description: "This scenario validates waiting for `AGB-004`. Wait for a delayed element by selector and by text on the local page."
version: 1.0.0.0
---

# AGB-004 -- Waiting

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `AGB-004`.

---

## 1. OVERVIEW

Wait for a delayed element by selector and by text on the local page.

### Why This Matters

The scenario proves one feature of the mode on a local page with no window and its recorded run carries the date 2026-12-26.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `AGB-004` and confirm the expected signals without contradictory evidence.

- Objective: Wait for a delayed element by selector and by text on the local page.
- Real user request: `Use agent-browser to wait for the Ready text on the local trial page.`
- Prompt: `Use agent-browser to wait for the Ready text on the local trial page.`
- Expected execution process: run the commands in order from the repository root on macOS, read each output and exit status, then judge them against the pass/fail criteria.
- Expected signals: Step 1 exits 0 and prints Trial page
- Desired user-visible outcome: Wait for a delayed element by selector and by text on the local page.
- Pass/fail: PASS if both waits exit 0 and the element text reads Ready. FAIL if a wait times out or the text read is empty.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Use agent-browser to wait for the Ready text on the local trial page.`

### Commands

1. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 open http://127.0.0.1:8317/`
2. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 wait '#late'`
3. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 wait --text Ready`
4. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 get text '#late'`

### Expected

- Step 1 exits 0 and prints Trial page
- Step 2 prints Done and exits 0 once the delayed element exists
- Step 3 prints Ready and exits 0
- Step 4 prints Ready and exits 0

### Evidence

The two wait results, the text read and each exit status.

Recorded run: PASS on 2026-12-26. wait by selector printed Done with exit 0, wait by text printed Ready with exit 0 and get text on the delayed element printed Ready.

### Pass / Fail

- **Pass**: both waits exit 0 and the element text reads Ready.
- **Fail**: a wait times out or the text read is empty.

### Failure Triage

1. Reload the page and run step 2 at once so the wait covers the delay window.
2. Confirm the delayed element in a snapshot and record the timing of both runs.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `page-work/waiting.md` | Canonical per-feature execution contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/references/cli-reference.md` | The wait forms and their timeouts |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh` | The start script every wait runs through |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/feature-catalog/page-work/waiting.md` | Feature catalog entry: Waiting |

---

## 5. SOURCE METADATA

- Group: Page Work
- Playbook ID: AGB-004
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `page-work/waiting.md`
