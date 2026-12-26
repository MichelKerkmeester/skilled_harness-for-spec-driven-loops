---
title: "AGB-009 -- MCP server"
description: "This scenario validates mcp server for `AGB-009`. Initialize the MCP server through the wrapper and list its tools."
version: 1.0.0.0
---

# AGB-009 -- MCP server

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `AGB-009`.

---

## 1. OVERVIEW

Initialize the MCP server through the wrapper and list its tools.

### Why This Matters

The scenario proves one feature of the mode on a local page with no window and its recorded run carries the date 2026-12-26.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `AGB-009` and confirm the expected signals without contradictory evidence.

- Objective: Initialize the MCP server through the wrapper and list its tools.
- Real user request: `Start the agent-browser MCP server and list its tools.`
- Prompt: `Start the agent-browser MCP server and list its tools.`
- Expected execution process: run the commands in order from the repository root on macOS, read each output and exit status, then judge them against the pass/fail criteria.
- Expected signals: The initialize reply names serverInfo agent-browser with the installed version
- Desired user-visible outcome: Initialize the MCP server through the wrapper and list its tools.
- Pass/fail: PASS if initialize answers with the server name and version and tools/list returns a non-empty tool list. FAIL if the server exits before answering or tools/list returns no tools.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Start the agent-browser MCP server and list its tools.`

### Commands

1. `printf '%s\n%s\n%s\n' '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"t","version":"1"}}}' '{"jsonrpc":"2.0","method":"notifications/initialized"}' '{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}' | .skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh mcp`

### Expected

- The initialize reply names serverInfo agent-browser with the installed version
- The tools/list reply returns the full core tool list, which held 36 tools in the recorded run
- The server exits 0 when stdin closes

### Evidence

The initialize and tools/list replies. Tool schemas hold no page data and no secrets.

Recorded run: PASS on 2026-12-26. initialize answered with serverInfo agent-browser version 0.45.1 and tools/list returned 36 tools in the core profile. The server exited 0 at end of stdin.

### Pass / Fail

- **Pass**: initialize answers with the server name and version and tools/list returns a non-empty tool list.
- **Fail**: the server exits before answering or tools/list returns no tools.

### Failure Triage

1. Run the mcp command directly from the installed program to separate a wrapper fault from a server fault.
2. Record the server stderr and the exact request lines before retrying.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `transport/mcp-server.md` | Canonical per-feature execution contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/references/mcp-wiring.md` | How the server is wired for this hub |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh` | Allows the mcp command through the start script |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/feature-catalog/transport/mcp-server.md` | Feature catalog entry: MCP server |

---

## 5. SOURCE METADATA

- Group: Transport
- Playbook ID: AGB-009
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `transport/mcp-server.md`
