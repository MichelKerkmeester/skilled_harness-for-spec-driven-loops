---
title: "agent-browser-mcp"
description: "Setup pointer for the MCP server inside agent-browser, started over stdio through the start script of this mode. Its Code Mode entry is not registered."
trigger_phrases:
  - "agent-browser mcp setup"
  - "register agent-browser mcp"
  - "agent-browser stdio server"
version: 1.0.0.0
---

# agent-browser-mcp

> Nothing to install here. The server is part of the `agent-browser` program and starts on demand over stdio.

---

## 1. OVERVIEW

### At a Glance

| Aspect | What you get |
|---|---|
| **Use it for** | Browser work that chains with other tools in one client, or several sessions side by side |
| **Invoke with** | `../../scripts/agent-browser.sh mcp` as a child process of the client |
| **Works on** | stdin and stdout, with no URL, no port and no credential |
| **Produces** | 36 tools in the `core` profile with version 0.45.1 |

### What It Does

The command line is the default way to use this mode. The server offers the same work as typed tools. Its Code Mode entry stands in one place, [`utcp-agent-browser-manual.md`](../../assets/utcp-agent-browser-manual.md), and is not registered in `.utcp_config.json`. An operator decides on that.

---

## 2. SET UP AND DISCOVER

1. Install the program, see [`../agent-browser-cli/README.md`](../agent-browser-cli/README.md).
2. Point the client at the absolute path of `scripts/agent-browser.sh` with the argument `mcp`. The bare program would lose the guard against windows.
3. List the tools in the session and use the names it prints. They can change with the version.
4. Give each call its own `session` value and close that session at the end.

The start script refuses the tool profiles `debug` and `all` and the form `mcp call`. It cannot see the arguments inside a tool call, so never ask for a window there.

---

## 3. RELATED DOCUMENTS

- [`../../references/mcp-wiring.md`](../../references/mcp-wiring.md): the limits of `extraArgs`, sessions and profiles
- [`../../assets/utcp-agent-browser-manual.md`](../../assets/utcp-agent-browser-manual.md): the Code Mode entry
- [`../agent-browser-cli/README.md`](../agent-browser-cli/README.md): the program that hosts this server
