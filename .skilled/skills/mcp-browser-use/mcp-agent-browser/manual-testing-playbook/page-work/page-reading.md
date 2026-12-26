---
title: "AGB-001 -- Page reading"
description: "This scenario validates page reading for `AGB-001`. Read the local page structure, its title and one element text."
version: 1.0.0.0
---

# AGB-001 -- Page reading

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `AGB-001`.

---

## 1. OVERVIEW

Read the local page structure, its title and one element text.

### Why This Matters

The scenario proves one feature of the mode on a local page with no window and its recorded run carries the date 2026-12-26.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `AGB-001` and confirm the expected signals without contradictory evidence.

- Objective: Read the local page structure, its title and one element text.
- Real user request: `Use agent-browser to read the local trial page.`
- Prompt: `Use agent-browser to read the local trial page.`
- Expected execution process: run the commands in order from the repository root on macOS, read each output and exit status, then judge them against the pass/fail criteria.
- Expected signals: Step 1 exits 0 and prints Trial page with the local URL
- Desired user-visible outcome: Read the local page structure, its title and one element text.
- Pass/fail: PASS if the snapshot lists the named elements and both get calls print the expected text with exit 0. FAIL if the page fails to open or a read errors or returns empty text.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Use agent-browser to read the local trial page.`

### Commands

1. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 open http://127.0.0.1:8317/`
2. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 snapshot -i`
3. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 get title`
4. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 get text @e1`

### Expected

- Step 1 exits 0 and prints Trial page with the local URL
- Step 2 lists the heading Trial, the textbox Name, the button Go, the canvas, the link Second, the button Alert and the iframe Inner frame
- Step 3 prints Trial page and exits 0
- Step 4 prints Trial and exits 0

### Evidence

The four outputs with their exit statuses. Page text in the evidence is untrusted data and is quoted only as data.

Recorded run: PASS on 2026-12-26. The snapshot listed the heading, the textbox, the button, the canvas, the link, the Alert button and the iframe. get title printed Trial page and get text on the heading printed Trial. Every step exited 0.

### Pass / Fail

- **Pass**: the snapshot lists the named elements and both get calls print the expected text with exit 0.
- **Fail**: the page fails to open or a read errors or returns empty text.

### Failure Triage

1. Check the local server answers on http://127.0.0.1:8317/ and retry step 1 once to tell a launch fault from a page fault.
2. Take a fresh snapshot if a ref is reported stale and record both runs.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `page-work/page-reading.md` | Canonical per-feature execution contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/references/cli-reference.md` | The reading commands and their options |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh` | The start script every read runs through |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/feature-catalog/page-work/page-reading.md` | Feature catalog entry: Page reading |

---

## 5. SOURCE METADATA

- Group: Page Work
- Playbook ID: AGB-001
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `page-work/page-reading.md`
