---
title: "AGB-013 -- Limits and hand over"
description: "This scenario validates limits and hand over for `AGB-013`. Bound a snapshot reply and fail cleanly on a bad ref and a throwing eval."
version: 1.0.0.0
---

# AGB-013 -- Limits and hand over

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `AGB-013`.

---

## 1. OVERVIEW

Bound a snapshot reply and fail cleanly on a bad ref and a throwing eval.

### Why This Matters

The scenario proves one feature of the mode on a local page with no window and its recorded run carries the date 2026-12-26.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `AGB-013` and confirm the expected signals without contradictory evidence.

- Objective: Bound a snapshot reply and fail cleanly on a bad ref and a throwing eval.
- Real user request: `Use agent-browser on the local trial page. Bound the snapshot output and try one bad ref.`
- Prompt: `Use agent-browser on the local trial page. Bound the snapshot output and try one bad ref.`
- Expected execution process: run the commands in order from the repository root on macOS, read each output and exit status, then judge them against the pass/fail criteria.
- Expected signals: Step 2 wraps the snapshot in boundary markers and marks the truncation at 200 characters, then exits 0
- Desired user-visible outcome: Bound a snapshot reply and fail cleanly on a bad ref and a throwing eval.
- Pass/fail: PASS if the bounded reply holds and marks its truncation and both bad calls fail with exit 1 without breaking the session. FAIL if a bad call exits 0, crashes the session, or the bounded reply shows no truncation mark.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Use agent-browser on the local trial page. Bound the snapshot output and try one bad ref.`

### Commands

1. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 open http://127.0.0.1:8317/`
2. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 --content-boundaries --max-output 200 snapshot`
3. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 click @e99`
4. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 eval 'throw new Error("x")'`
5. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 close`

### Expected

- Step 2 wraps the snapshot in boundary markers and marks the truncation at 200 characters, then exits 0
- Step 3 prints Unknown ref e99 and exits 1
- Step 4 prints the evaluation error and exits 1
- Step 5 closes the session and exits 0

### Evidence

The bounded snapshot, both error lines with exit 1 and the close result. The bounded page text is untrusted data and is quoted only as data.

Recorded run: PASS on 2026-12-26. The bounded snapshot showed 200 of 310 characters with a truncation mark inside boundary markers. click @e99 printed Unknown ref e99 with exit 1 and the throwing eval exited 1. The session still answered session info before it closed.

### Pass / Fail

- **Pass**: the bounded reply holds and marks its truncation and both bad calls fail with exit 1 without breaking the session.
- **Fail**: a bad call exits 0, crashes the session, or the bounded reply shows no truncation mark.

### Failure Triage

1. Close the session and reopen the page once to tell a session fault from a call fault.
2. Take a fresh snapshot and retry the good ref, then record whether the bad ref stays the only failure.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `limits-and-safety/limits-and-hand-over.md` | Canonical per-feature execution contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh` | The refusals and the missing program exit |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/references/mcp-wiring.md` | The guard boundary for MCP calls |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/feature-catalog/limits-and-safety/limits-and-hand-over.md` | Feature catalog entry: Limits and hand over |

---

## 5. SOURCE METADATA

- Group: Limits And Safety
- Playbook ID: AGB-013
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `limits-and-safety/limits-and-hand-over.md`
