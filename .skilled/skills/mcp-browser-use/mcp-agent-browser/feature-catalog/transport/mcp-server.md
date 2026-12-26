---
title: "MCP server"
description: "`agent-browser mcp` starts a stdio server with typed `agent_browser_*` tools for Code Mode and other MCP clients."
trigger_phrases:
  - "mcp server"
  - "MCP server mcp"
  - "agent-browser mcp server"
version: 1.0.2.0
---

# MCP server (mcp)

## 1. OVERVIEW

`agent-browser mcp` starts a stdio server with typed `agent_browser_*` tools for Code Mode and other MCP clients.

---

## 2. HOW IT WORKS

### Tools

The server exposes the browser commands as typed tools such as `agent_browser_snapshot` and `agent_browser_open`. Each call can carry a session name so several isolated browsers run side by side. The server instructions name the core profile as active at startup.

### Guard boundary

The wrapper allows the `mcp` command with every tools profile but `debug` and `all`. It refuses `mcp call`. It cannot check the arguments inside later tool calls. Those calls run under the server environment and config of the mode, so the wiring reference records which server settings this mode allows.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/references/mcp-wiring.md` | Shared | How the server is wired for this hub |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/assets/utcp-agent-browser-manual.md` | Shared | The Code Mode entry to add after an approval |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh` | Script | Allows the mcp command through the start script |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/manual-testing-playbook/transport/mcp-server.md` | Manual playbook | Scenario AGB-009 proves this feature on a local page |

---

## 4. SOURCE METADATA

- Group: Transport
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `transport/mcp-server.md`

Related references:
- [page-reading.md](../page-work/page-reading.md) - Page reading
- [sessions-and-kept-login.md](../sessions-and-tabs/sessions-and-kept-login.md) - Sessions and kept login
