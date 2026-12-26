---
title: "AGB-005 -- Sessions and kept login"
description: "This scenario validates sessions and kept login for `AGB-005`. Keep login state in a profile folder across a close and a new session and inspect the live session."
version: 1.0.0.0
---

# AGB-005 -- Sessions and kept login

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `AGB-005`.

---

## 1. OVERVIEW

Keep login state in a profile folder across a close and a new session and inspect the live session.

### Why This Matters

The scenario proves one feature of the mode on a local page with no window and its recorded run carries the date 2026-12-26.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `AGB-005` and confirm the expected signals without contradictory evidence.

- Objective: Keep login state in a profile folder across a close and a new session and inspect the live session.
- Real user request: `Use agent-browser with a profile folder on the local trial page, close it and reopen it in a new session.`
- Prompt: `Use agent-browser with a profile folder on the local trial page, close it and reopen it in a new session.`
- Expected execution process: run the commands in order from the repository root on macOS, read each output and exit status, then judge them against the pass/fail criteria.
- Expected signals: Step 2 reports the storage value and the cookie login kept on the first start
- Desired user-visible outcome: Keep login state in a profile folder across a close and a new session and inspect the live session.
- Pass/fail: PASS if the cookie survives the close and new start and the storage value rises by one between the two reads. FAIL if the second start loses the cookie or the storage value, or close fails.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Use agent-browser with a profile folder on the local trial page, close it and reopen it in a new session.`

### Commands

1. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb5 --profile /tmp/ags-profile open http://127.0.0.1:8317/`
2. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb5 eval 'JSON.stringify([localStorage.n,document.cookie])'`
3. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb5 session info --json`
4. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb5 close`
5. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb6 --profile /tmp/ags-profile open http://127.0.0.1:8317/`
6. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb6 eval 'JSON.stringify([localStorage.n,document.cookie])'`
7. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb6 close`

### Expected

- Step 2 reports the storage value and the cookie login kept on the first start
- Step 3 names the session and the namespace skilled with a live pid
- Step 6 reports the storage value one higher than step 2 with the same cookie, which proves the profile kept the state
- Steps 4 and 7 print Browser closed and exit 0

### Evidence

Both storage and cookie reads, the session info JSON and the two close results. Cookie values beyond the trial marker are never quoted.

Recorded run: PASS on 2026-12-26. The first start read storage 1 with cookie login=kept, close exited 0 and a new session on the same profile read storage 2 with the same cookie. session info named the agb1 session in namespace skilled in a parallel run of the same day.

### Pass / Fail

- **Pass**: the cookie survives the close and new start and the storage value rises by one between the two reads.
- **Fail**: the second start loses the cookie or the storage value, or close fails.

### Failure Triage

1. Confirm both starts used the same --profile folder path and retry once on a fresh folder.
2. Read session list and close any session still holding the profile, then record both runs.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `sessions-and-tabs/sessions-and-kept-login.md` | Canonical per-feature execution contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/references/cli-reference.md` | Session, profile and restore options |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh` | Sets the namespace and blocks variables that change the browser |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/feature-catalog/sessions-and-tabs/sessions-and-kept-login.md` | Feature catalog entry: Sessions and kept login |

---

## 5. SOURCE METADATA

- Group: Sessions And Tabs
- Playbook ID: AGB-005
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `sessions-and-tabs/sessions-and-kept-login.md`
