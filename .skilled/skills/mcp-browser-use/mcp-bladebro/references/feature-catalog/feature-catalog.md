---
title: "mcp-bladebro: Feature Catalog"
description: "Unified reference combining the complete feature inventory and current-reality reference for the mcp-bladebro mode: the CLI and MCP transports, the agent browser, the real-browser lanes, install and health, and the limits and safety gates."
last_updated: "2026-12-26"
version: 1.0.11.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "mcp-bladebro"
  - "bladebro feature catalog"
  - "bladebro capabilities"
  - "feature catalog"
---

# mcp-bladebro: Feature Catalog

## Overview

mcp-bladebro drives a Chromium-family browser through the Bladebro CLI or the `bladebro mcp` server, on a Bladebro-owned agent browser by default and on the operator's own browser only on explicit request. Agents use it for browser tasks in the mcp-browser-use hub, while the real-browser lanes and installs wait for an operator yes.

| Category | Features | Details |
|---|---|---|
| [Transport](#transport) | 2 | [features--browsers-and-transport.md](features--browsers-and-transport.md) |
| [Agent browser](#agent-browser) | 6 | [features--browsers-and-transport.md](features--browsers-and-transport.md) |
| [Real browser](#real-browser) | 4 | [features--browsers-and-transport.md](features--browsers-and-transport.md) |
| [Install and health](#install-and-health) | 4 | [features--install-and-safety.md](features--install-and-safety.md) |
| [Limits and safety](#limits-and-safety) | 2 | [features--install-and-safety.md](features--install-and-safety.md) |

---

## Transport

| Feature | What it does |
|---|---|
| [CLI lane and output envelope](features--browsers-and-transport.md#cli-lane-and-output-envelope) | Serves as the default transport, with a persistent daemon, a JSON output envelope and exit codes for success, failure and usage errors. |
| [MCP lane through Code Mode](features--browsers-and-transport.md#mcp-lane-through-code-mode) | Reaches the same five tools through a local stdio server from Code Mode, with synchronous calls and discovery in each session. |

---

## Agent browser

| Feature | What it does |
|---|---|
| [Agent-browser isolation](features--browsers-and-transport.md#agent-browser-isolation) | Runs tasks on the Bladebro-owned agent browser by default and keeps one task's cookies, sessions and artifacts apart from another's. |
| [Page reads](features--browsers-and-transport.md#page-reads) | Returns the page model with refs, the main text, the headings, a text search, a scoped subtree, an extraction or the logs, without acting. |
| [Page actions](features--browsers-and-transport.md#page-actions) | Runs one action on a control picked by ref, selector, label, text or coordinates, such as click, type, fill, press, eval or download. |
| [Step plans](features--browsers-and-transport.md#step-plans) | Executes a plan with branches and bounded loops in one call and a straight sequence as a batch. |
| [Marked screenshots](features--browsers-and-transport.md#marked-screenshots) | Captures the page as a PNG with optional numbered ref badges and returns the image path. |
| [Tabs, cookies and sessions](features--browsers-and-transport.md#tabs-cookies-and-sessions) | Manages tabs, cookies, web storage, named sessions and resource blocking. |

---

## Real browser

| Feature | What it does |
|---|---|
| [Lane selection and status](features--browsers-and-transport.md#lane-selection-and-status) | Picks the browser, profile and mechanism of the real-browser lane and prints the current selection, only on an explicit operator request. |
| [Clone mode](features--browsers-and-transport.md#clone-mode) | Imports the selected profile into a Bladebro-owned copy that refreshes from the real browser, which can stay open and is never written to. |
| [Attach mode](features--browsers-and-transport.md#attach-mode) | Attaches to a browser the caller already runs on a fixed debug port and leaves that browser open and caller-owned. |
| [Pause, resume and switch back](features--browsers-and-transport.md#pause-resume-and-switch-back) | Pauses input while reads continue, resumes input and switches back to the agent browser. |

---

## Install and health

| Feature | What it does |
|---|---|
| [Pinned install and digest check](features--install-and-safety.md#pinned-install-and-digest-check) | Installs Bladebro at the pinned 4.8.2 release with lifecycle scripts off and checks the native binary and launcher digests before first use. |
| [Health diagnostics](features--install-and-safety.md#health-diagnostics) | Reports the data root, browser and release state of an install and adds pin, digest, MCP handshake and manual checks, all read-only. |
| [Automatic update](features--install-and-safety.md#automatic-update) | Moves an existing npm install to the newest release after digest, signature and local page test checks and restores the old version on failure. |
| [Teardown and rollback](features--install-and-safety.md#teardown-and-rollback) | Resets the real-browser lane, stops the daemon and, after an operator yes, uninstalls the package and data root. |

---

## Limits and safety

| Feature | What it does |
|---|---|
| [Capability gaps and handoffs](features--install-and-safety.md#capability-gaps-and-handoffs) | Lists what Bladebro cannot do and the sibling modes that cover the routed gaps. |
| [Consent gates and blocked verdicts](features--install-and-safety.md#consent-gates-and-blocked-verdicts) | Gates real-browser lanes, stealth runs and installs behind an operator yes and ends the task on a blocked verdict without a retry. |

---

## Notes

- The installed `bladebro help` lists commands the packet does not document, such as `nav`, `audit`, `audio`, `hermes` and `update`.
