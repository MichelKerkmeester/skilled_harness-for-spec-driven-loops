---
title: "mcp-agent-browser: Feature Catalog"
description: "Unified reference combining the complete feature inventory and current-reality reference for the mcp-agent-browser mode: page work, sessions, the headless start, the MCP server, install and health and limits and handoffs."
last_updated: "2026-12-26"
version: 1.0.4.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "mcp-agent-browser"
  - "agent-browser feature catalog"
  - "agent-browser capabilities"
  - "feature catalog"
  - "mcp server"
  - "MCP server mcp"
  - "agent-browser mcp server"
  - "limits and hand over"
  - "Limits and hand over agent-browser.sh"
  - "agent-browser.sh"
---

# mcp-agent-browser: Feature Catalog

## Overview

mcp-agent-browser drives a headless Chrome through the agent-browser program to read pages, act on them, keep sessions and run an MCP server. An agent uses this mode when it must work on web pages without a window, while Code Mode reaches the same work through the MCP server.

| Category | Features | Details |
|---|---|---|
| [Page work](#page-work) | 4 | [features.md](features.md) |
| [Sessions and tabs](#sessions-and-tabs) | 2 | [features.md](features.md) |
| [Start and guardrails](#start-and-guardrails) | 2 | [features.md](features.md) |
| [Transport](#transport) | 1 | [features.md](features.md) |
| [Install and health](#install-and-health) | 3 | [features.md](features.md) |
| [Limits and safety](#limits-and-safety) | 1 | [features.md](features.md) |

---

## Page work

| Feature | What it does |
|---|---|
| [Page reading](features.md#page-reading) | Reads page text and structure with refs for later actions through snapshot, get and read. |
| [Page actions](features.md#page-actions) | Acts on page elements by ref, by selector or by role and name with click, fill, type, press, find and eval. |
| [Work by eye and hand](features.md#work-by-eye-and-hand) | Works from a screenshot picture, reading positions in picture pixels and acting there with mouse commands. |
| [Waiting](features.md#waiting) | Waits for an element, a text, a URL pattern, a load state or a time to pass before the next step. |

---

## Sessions and tabs

| Feature | What it does |
|---|---|
| [Sessions and kept login](features.md#sessions-and-kept-login) | Keeps one browser alive across commands with a named session and keeps cookies and web storage across a restart with a profile folder. |
| [Tabs frames and dialogs](features.md#tabs-frames-and-dialogs) | Lists and switches tabs, scopes work to one iframe and reports and answers page dialogs. |

---

## Start and guardrails

| Feature | What it does |
|---|---|
| [Start without a window](features.md#start-without-a-window) | Forces every start through scripts/agent-browser.sh and scripts/headless-chrome.sh so Chrome runs headless with its sandbox on. |
| [Refused arguments](features.md#refused-arguments) | The wrapper refuses arguments that lead to a window or skip the updater checks, exits 2 and runs nothing. |

---

## Transport

| Feature | What it does |
|---|---|
| [MCP server](features.md#mcp-server) | Starts a stdio MCP server with typed agent_browser_* tools for Code Mode and other MCP clients. |

---

## Install and health

| Feature | What it does |
|---|---|
| [Install](features.md#install) | Installs agent-browser on this Mac through scripts/install.sh, with the steps recorded in INSTALL-GUIDE.md. |
| [Health check](features.md#health-check) | Runs the doctor.sh health check, which fails on a missing program, a changed file or Chromium without its sandbox. |
| [Automatic update and way back](features.md#automatic-update-and-way-back) | Updates agent-browser to the newest npm release after checks pass and keeps the old version for the way back. |

---

## Limits and safety

| Feature | What it does |
|---|---|
| [Limits and hand over](features.md#limits-and-hand-over) | States what the mode refuses, exits 127 when the program is missing and hands window, stealth or CDP work to a sibling mode. |

---

## Notes

- Every entry is pinned to agent-browser 0.45.1, the version tried on this Mac on 2026-12-26.
- Execution detail, such as exact commands, expected signals and pass or fail criteria, lives in the [manual testing playbook](../../manual-testing-playbook/manual-testing-playbook.md).
