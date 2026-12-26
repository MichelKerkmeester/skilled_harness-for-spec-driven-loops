---
title: "AGB-008 -- Refused arguments"
description: "This scenario validates refused arguments for `AGB-008`. Refuse arguments that lead to a window or skip the updater and allow plain calls."
version: 1.0.0.0
---

# AGB-008 -- Refused arguments

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `AGB-008`.

---

## 1. OVERVIEW

Refuse arguments that lead to a window or skip the updater and allow plain calls.

### Why This Matters

The scenario proves one feature of the mode on a local page with no window and its recorded run carries the date 2026-12-26.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `AGB-008` and confirm the expected signals without contradictory evidence.

- Objective: Refuse arguments that lead to a window or skip the updater and allow plain calls.
- Real user request: `Try a headed start and an upgrade through the wrapper and record the refusals.`
- Prompt: `Try a headed start and an upgrade through the wrapper and record the refusals.`
- Expected execution process: run the commands in order from the repository root on macOS, read each output and exit status, then judge them against the pass/fail criteria.
- Expected signals: Steps 1 to 9 each print a refusal reason on stderr and exit 2 with nothing started
- Desired user-visible outcome: Refuse arguments that lead to a window or skip the updater and allow plain calls.
- Pass/fail: PASS if every refusal exits 2 before any browser starts and the plain call is not refused by the wrapper. FAIL if a refused call starts anything, exits with a status other than 2, or a plain call is refused.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Try a headed start and an upgrade through the wrapper and record the refusals.`

### Commands

1. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --headed open x`
2. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh inspect`
3. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh upgrade`
4. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --config x open y`
5. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh connect 9222`
6. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --cdp 9222 snapshot`
7. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh batch "open x" "'connect' 9222"`
8. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh mcp --tools debug`
9. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --namespace other open x`
10. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh open x`

### Expected

- Steps 1 to 9 each print a refusal reason on stderr and exit 2 with nothing started
- Step 10 runs the program and exits with the program status, which is 0 with a stand-in program and a launch error without one

### Evidence

Each stderr line and exit status. A separate missing program run with an empty PATH for the wrapper exits 127 and points at INSTALL-GUIDE.md.

Recorded run: PASS on 2026-12-26. The wrapper refused --headed, inspect, upgrade, --config, connect, --cdp, a quoted connect inside a batch, the MCP profile debug and --namespace with exit 2 and a printed reason each time. A plain open call through a stand-in program exited 0 and a run with no program on PATH exited 127.

### Pass / Fail

- **Pass**: every refusal exits 2 before any browser starts and the plain call is not refused by the wrapper.
- **Fail**: a refused call starts anything, exits with a status other than 2, or a plain call is refused.

### Failure Triage

1. Read the refusal line names and compare them with the wrapper check before retrying.
2. Run the plain call with a stand-in program through AGENT_BROWSER_BIN to separate wrapper refusals from program errors.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `start-and-guardrails/refused-arguments.md` | Canonical per-feature execution contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh` | The argument check and the exit 2 refusals |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/feature-catalog/start-and-guardrails/refused-arguments.md` | Feature catalog entry: Refused arguments |

---

## 5. SOURCE METADATA

- Group: Start And Guardrails
- Playbook ID: AGB-008
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `start-and-guardrails/refused-arguments.md`
