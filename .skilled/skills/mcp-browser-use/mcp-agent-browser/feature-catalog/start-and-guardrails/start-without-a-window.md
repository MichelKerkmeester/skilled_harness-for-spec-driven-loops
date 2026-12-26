---
title: "Start without a window"
description: "Every start goes through `scripts/agent-browser.sh` and `scripts/headless-chrome.sh`, so Chrome runs headless with its sandbox on and no window opens."
trigger_phrases:
  - "start without a window"
  - "Start without a window agent-browser.sh"
  - "agent-browser.sh"
version: 1.0.0.0
---

# Start without a window (agent-browser.sh)

## 1. OVERVIEW

Every start goes through `scripts/agent-browser.sh` and `scripts/headless-chrome.sh`, so Chrome runs headless with its sandbox on and no window opens.

---

## 2. HOW IT WORKS

### Two scripts in a row

`agent-browser.sh` hands its own config file with headed set to false to the program and points the browser path at `headless-chrome.sh`. The second script puts its own headless switch first and drops `--headless` values from the caller, since Chrome takes the last of two equal switches. It also drops `--no-sandbox`, which the program adds by itself in a container.

### Why both layers

A project file named agent-browser.json in the working folder can switch windows on and `AGENT_BROWSER_HEADED=false` does not stop it. The wrapper therefore removes the headed, engine, provider, auto-connect, cdp and plugins variables and loads its own config file instead of the project file.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh` | Script | Forces the config file and the headless browser path |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/headless-chrome.sh` | Script | Stands in for Chrome and fixes the final flags |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.json` | Shared | The config file with headed set to false |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/manual-testing-playbook/start-and-guardrails/start-without-a-window.md` | Manual playbook | Scenario AGB-007 proves this feature on a local page |

---

## 4. SOURCE METADATA

- Group: Start And Guardrails
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `start-and-guardrails/start-without-a-window.md`

Related references:
- [refused-arguments.md](refused-arguments.md) - Refused arguments
