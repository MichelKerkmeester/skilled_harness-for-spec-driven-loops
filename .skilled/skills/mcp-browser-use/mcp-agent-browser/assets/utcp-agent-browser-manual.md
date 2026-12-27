---
title: "Agent Browser Code Mode Manual - entry to add"
description: "The agent_browser entry for .utcp_config.json, ready to paste once an operator approves it: stdio through the start script of this mode, with the check before and after."
trigger_phrases:
  - "agent-browser utcp config"
  - "agent-browser manual snippet"
  - "agent-browser code mode manual"
importance_tier: normal
contextType: implementation
version: 1.0.2.0
---

# Agent Browser Code Mode Manual - entry to add

The one place this packet states the `agent_browser` manual JSON. Other files link here instead of copying it.

---

## 1. OVERVIEW

### Purpose

This asset holds the entry that makes the MCP server of `agent-browser` callable from Code Mode. It is registered in `.utcp_config.json` beside the manuals of the other browser modes. The command lane still does the normal work without it.

### Usage

Registering it in another project changes a config that every session shares, so an operator has to approve it first. Look whether it is there already:

```bash
jq '.manual_call_templates[] | select(.name == "agent_browser")' .utcp_config.json
```

No output means that it is not registered. After an approved registration the command prints the object in section 2. The live config wins and this file is synced from it.

---

## 2. THE ENTRY

Code Mode starts the server as a child process over stdio. There is no URL, port or remote endpoint. The `env` block is empty because the server needs no credential.

`command` names the start script of this mode and never the bare `agent-browser` program. The script starts Chrome without a window and with its sandbox on, and it refuses the tool profiles that can reach another browser. The path starts at the root of the checkout, where Code Mode is started. For a client that starts elsewhere put the absolute path of the checkout in front of it.

```json
{
  "name": "agent_browser",
  "call_template_type": "mcp",
  "config": {
    "mcpServers": {
      "agent_browser": {
        "transport": "stdio",
        "command": ".skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh",
        "args": [
          "mcp"
        ],
        "env": {}
      }
    }
  }
}
```

---

## 3. CHECKS

- [x] The server answers over stdio. A trial of version 0.45.1 got a reply to `initialize` and listed 36 tools in the `core` profile.
- [ ] `agent-browser` is installed on the host that runs Code Mode. `scripts/doctor.sh` exits 0 there.
- [ ] The manual is registered. The jq command prints the entry.
- [ ] Code Mode finds the tools. Confirm the names with `search_tools("agent_browser")` and `tool_info()` in each session before you call one, because they can change with the version.

---

## 4. RELATED RESOURCES

- [`mcp-wiring.md`](../references/mcp-wiring.md): when the MCP lane applies and what `extraArgs` can reach.
- [`install-and-verify.md`](../references/install-and-verify.md): the install and the health check.
- [`scripts/agent-browser.sh`](../scripts/agent-browser.sh): the start script the entry names.
