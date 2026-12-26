---
title: "AGB-006 -- Tabs frames and dialogs"
description: "This scenario validates tabs frames and dialogs for `AGB-006`. Open and close a second tab, work inside the iframe and pass an alert dialog."
version: 1.0.0.0
---

# AGB-006 -- Tabs frames and dialogs

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `AGB-006`.

---

## 1. OVERVIEW

Open and close a second tab, work inside the iframe and pass an alert dialog.

### Why This Matters

The scenario proves one feature of the mode on a local page with no window and its recorded run carries the date 2026-12-26.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `AGB-006` and confirm the expected signals without contradictory evidence.

- Objective: Open and close a second tab, work inside the iframe and pass an alert dialog.
- Real user request: `Use agent-browser on the local trial page. Open the second page in a tab, click the iframe button and click the Alert button.`
- Prompt: `Use agent-browser on the local trial page. Open the second page in a tab, click the iframe button and click the Alert button.`
- Expected execution process: run the commands in order from the repository root on macOS, read each output and exit status, then judge them against the pass/fail criteria.
- Expected signals: Step 3 marks the second tab current and step 4 prints Second page
- Desired user-visible outcome: Open and close a second tab, work inside the iframe and pass an alert dialog.
- Pass/fail: PASS if the second tab opens and closes, the frame click changes only the frame title and the alert click leaves no blocking dialog. FAIL if a tab switch loses the first page, the frame click misses, or a dialog blocks the later eval.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Use agent-browser on the local trial page. Open the second page in a tab, click the iframe button and click the Alert button.`

### Commands

1. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 open http://127.0.0.1:8317/`
2. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 tab new --label second http://127.0.0.1:8317/second.html`
3. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 tab list`
4. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 get title`
5. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 tab t1`
6. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 frame '#f'`
7. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 click '#inner'`
8. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 eval 'document.title'`
9. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 frame main`
10. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 eval 'document.title'`
11. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 click '#alertb'`
12. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 dialog status`
13. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 eval '1+1'`
14. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 tab close second`
15. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 tab list`
16. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 close`

### Expected

- Step 3 marks the second tab current and step 4 prints Second page
- Step 5 returns to the first tab and step 8 prints inner clicked from inside the frame
- Step 10 prints the outer page title again after frame main
- Step 12 reports no open dialog since alert dialogs are accepted by default and step 13 prints 2
- Step 15 lists only the first tab

### Evidence

The tab lists, the three title reads, the dialog status and each exit status.

Recorded run: PASS on 2026-12-26. tab new with label second opened the second page, tab list marked it current and tab t1 returned to the first page. The frame click set the frame title to inner clicked and frame main restored the outer title clicked hello. After the Alert click, dialog status reported no open dialog, eval printed 2 and the labeled tab closed leaving one tab.

### Pass / Fail

- **Pass**: the second tab opens and closes, the frame click changes only the frame title and the alert click leaves no blocking dialog.
- **Fail**: a tab switch loses the first page, the frame click misses, or a dialog blocks the later eval.

### Failure Triage

1. Run dialog status and dialog dismiss, then repeat the blocked step once and record both runs.
2. Take a snapshot in the main frame and confirm the iframe ref before switching into it again.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `sessions-and-tabs/tabs-frames-and-dialogs.md` | Canonical per-feature execution contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/references/cli-reference.md` | Tab, frame and dialog commands |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh` | The start script every tab command runs through |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/feature-catalog/sessions-and-tabs/tabs-frames-and-dialogs.md` | Feature catalog entry: Tabs frames and dialogs |

---

## 5. SOURCE METADATA

- Group: Sessions And Tabs
- Playbook ID: AGB-006
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `sessions-and-tabs/tabs-frames-and-dialogs.md`
