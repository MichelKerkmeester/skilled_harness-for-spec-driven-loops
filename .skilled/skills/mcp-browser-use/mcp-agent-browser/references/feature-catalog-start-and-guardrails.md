---
title: "mcp-agent-browser: START AND GUARDRAILS"
description: "Feature catalog for the START AND GUARDRAILS category of the mcp-agent-browser skill."
version: 1.0.1.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "start without a window"
  - "Start without a window agent-browser.sh"
  - "agent-browser.sh"
  - "refused arguments"
  - "Refused arguments agent-browser.sh"
  - "agent-browser.sh"
---

# mcp-agent-browser: START AND GUARDRAILS

## Start without a window

**Start without a window (agent-browser.sh)**

Every start goes through `scripts/agent-browser.sh` and `scripts/headless-chrome.sh`, so Chrome runs headless with its sandbox on and no window opens.

Every start goes through `scripts/agent-browser.sh` and `scripts/headless-chrome.sh`, so Chrome runs headless with its sandbox on and no window opens.

### How It Works

#### Two scripts in a row

`agent-browser.sh` hands its own config file with headed set to false to the program and points the browser path at `headless-chrome.sh`. The second script puts its own headless switch first and drops `--headless` values from the caller, since Chrome takes the last of two equal switches. It also drops `--no-sandbox`, which the program adds by itself in a container.

#### Why both layers

A project file named agent-browser.json in the working folder can switch windows on and `AGENT_BROWSER_HEADED=false` does not stop it. The wrapper therefore removes the headed, engine, provider, auto-connect, cdp and plugins variables and loads its own config file instead of the project file.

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

### Related

- [Refused arguments](#refused-arguments)

## Refused arguments

**Refused arguments (agent-browser.sh)**

`agent-browser.sh` refuses arguments that lead to a window or skip the updater checks. It exits 2 and runs nothing.

`agent-browser.sh` refuses arguments that lead to a window or skip the updater checks. It exits 2 and runs nothing.

### How It Works

#### What is refused

Any `--headed` form is refused since this mode never shows a window. Browser choice and connection arguments are refused for the same reason. The commands `inspect` and `connect` lead to a browser that can have a window and `upgrade` is refused since it skips the checks of the updater. `--namespace` is refused since it can reach a session that has a window. `mcp call` and the MCP profiles `debug` and `all` are refused since they reach the refused commands. A batch goes through the same check per item, with quotes and backslashes taken out first, and batch commands from stdin are refused since they cannot be checked.

#### Scope of the guard

The check guards against a slip by a caller of the wrapper. It does not guard a caller that runs the program itself and arguments inside an MCP tool call do not pass through the wrapper.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh` | Script | The argument check and the exit 2 refusals |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/manual-testing-playbook/start-and-guardrails/refused-arguments.md` | Manual playbook | Scenario AGB-008 proves this feature on a local page |

### Related

- [Start without a window](#start-without-a-window)
