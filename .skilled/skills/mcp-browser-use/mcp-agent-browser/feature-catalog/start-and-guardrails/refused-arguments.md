---
title: "Refused arguments"
description: "`agent-browser.sh` refuses arguments that lead to a window or skip the updater checks. It exits 2 and runs nothing."
trigger_phrases:
  - "refused arguments"
  - "Refused arguments agent-browser.sh"
  - "agent-browser.sh"
version: 1.0.0.0
---

# Refused arguments (agent-browser.sh)

## 1. OVERVIEW

`agent-browser.sh` refuses arguments that lead to a window or skip the updater checks. It exits 2 and runs nothing.

---

## 2. HOW IT WORKS

### What is refused

Any `--headed` form is refused since this mode never shows a window. Browser choice and connection arguments are refused for the same reason. The commands `inspect` and `connect` lead to a browser that can have a window and `upgrade` is refused since it skips the checks of the updater. `--namespace` is refused since it can reach a session that has a window. `mcp call` and the MCP profiles `debug` and `all` are refused since they reach the refused commands. A batch goes through the same check per item, with quotes and backslashes taken out first, and batch commands from stdin are refused since they cannot be checked.

### Scope of the guard

The check guards against a slip by a caller of the wrapper. It does not guard a caller that runs the program itself and arguments inside an MCP tool call do not pass through the wrapper.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh` | Script | The argument check and the exit 2 refusals |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/manual-testing-playbook/start-and-guardrails/refused-arguments.md` | Manual playbook | Scenario AGB-008 proves this feature on a local page |

---

## 4. SOURCE METADATA

- Group: Start And Guardrails
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `start-and-guardrails/refused-arguments.md`

Related references:
- [start-without-a-window.md](start-without-a-window.md) - Start without a window
