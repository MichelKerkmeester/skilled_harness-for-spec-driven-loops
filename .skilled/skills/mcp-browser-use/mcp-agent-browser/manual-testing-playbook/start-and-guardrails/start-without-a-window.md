---
title: "AGB-007 -- Start without a window"
description: "This scenario validates start without a window for `AGB-007`. Prove the start script forces headless flags with the sandbox on, even when the environment asks for a window."
version: 1.0.0.0
---

# AGB-007 -- Start without a window

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `AGB-007`.

---

## 1. OVERVIEW

Prove the start script forces headless flags with the sandbox on, even when the environment asks for a window.

### Why This Matters

The scenario proves one feature of the mode on a local page with no window and its recorded run carries the date 2026-12-26.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `AGB-007` and confirm the expected signals without contradictory evidence.

- Objective: Prove the start script forces headless flags with the sandbox on, even when the environment asks for a window.
- Real user request: `Start agent-browser through the wrapper with AGENT_BROWSER_HEADED=true and show that no window opens.`
- Prompt: `Start agent-browser through the wrapper with AGENT_BROWSER_HEADED=true and show that no window opens.`
- Expected execution process: run the commands in order from the repository root on macOS, read each output and exit status, then judge them against the pass/fail criteria.
- Expected signals: Step 2 fails to start a real browser since the stand-in exits at once and step 3 prints 1 for the headless flag
- Desired user-visible outcome: Prove the start script forces headless flags with the sandbox on, even when the environment asks for a window.
- Pass/fail: PASS if the recorder shows one headless flag and no no-sandbox flag and the live start opens the page with no window visible. FAIL if the recorder shows a missing headless flag or any no-sandbox flag, or a window appears during step 6.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Start agent-browser through the wrapper with AGENT_BROWSER_HEADED=true and show that no window opens.`

### Commands

1. `printf '%s\n' '#!/usr/bin/env bash' 'printf "%s\n" "$@" > /tmp/ags-args.txt' 'exit 0' > /tmp/ags-rec.sh && chmod +x /tmp/ags-rec.sh`
2. `CHROME_PATH=/tmp/ags-rec.sh AGENT_BROWSER_HEADED=true .skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agbR open about:blank`
3. `grep -c -- '^--headless=new$' /tmp/ags-args.txt`
4. `grep -c -- '--no-sandbox' /tmp/ags-args.txt`
5. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agbR close`
6. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 open http://127.0.0.1:8317/`
7. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 close`

### Expected

- Step 2 fails to start a real browser since the stand-in exits at once and step 3 prints 1 for the headless flag
- Step 4 prints 0 for the no-sandbox flag
- Step 5 ends the leftover session daemon from the failed start
- Step 6 opens the local page with no window on any screen and step 7 closes it

### Evidence

The two flag counts, the stand-in failure line and the live open and close results. The failed start in step 2 is expected and is not a verdict on its own.

Recorded run: PASS on 2026-12-26. The recorder counted headless 1 and no-sandbox 0 with AGENT_BROWSER_HEADED=true set. A live Chrome process for a trial profile carried --headless=new and a close with the same session name ended the daemon the failed stand-in start left behind.

### Pass / Fail

- **Pass**: the recorder shows one headless flag and no no-sandbox flag and the live start opens the page with no window visible.
- **Fail**: the recorder shows a missing headless flag or any no-sandbox flag, or a window appears during step 6.

### Failure Triage

1. Record the full flag list from the stand-in and check the wrapper config file path before retrying.
2. Stop at once if a window opens and record which step opened it, since that breaks the mode promise.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `start-and-guardrails/start-without-a-window.md` | Canonical per-feature execution contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh` | Forces the config file and the headless browser path |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/headless-chrome.sh` | Stands in for Chrome and fixes the final flags |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.json` | The config file with headed set to false |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/feature-catalog/start-and-guardrails/start-without-a-window.md` | Feature catalog entry: Start without a window |

---

## 5. SOURCE METADATA

- Group: Start And Guardrails
- Playbook ID: AGB-007
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `start-and-guardrails/start-without-a-window.md`
