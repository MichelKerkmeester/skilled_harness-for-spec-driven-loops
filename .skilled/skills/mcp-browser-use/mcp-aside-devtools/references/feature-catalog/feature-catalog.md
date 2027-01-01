---
title: "mcp-aside-devtools: Feature Catalog"
description: "Unified capability inventory for the mcp-aside-devtools orchestrator on Aside 2.x: the task, repl, mcp, memory, install, troubleshoot and headless domains plus the DevTools-parity family, mapped over the agent-task CLI, the deterministic REPL and the registered Aside MCP manual, with the mutation class and the evidence status of each capability."
last_updated: "2026-12-06"
version: 1.1.8.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "aside"
  - "aside feature catalog"
  - "aside capabilities"
  - "aside chrome devtools parity"
  - "aside error"
  - "aside not working"
  - "aside troubleshoot"
  - "aside unbound profile"
  - "aside memory search"
  - "aside memory list"
  - "aside history search"
  - "aside mcp memory"
  - "aside headless"
  - "headless aside profile"
  - "signed-in headless browser"
  - "aside without a window"
  - "chrome_devtools_headless aside"
---

# mcp-aside-devtools: Feature Catalog

## Overview

mcp-aside-devtools lets a coding agent drive the user's signed-in Aside browser through agent tasks, a deterministic REPL and an MCP server. Stored memory and history stay read-only and the operator uses the skill to install, check and troubleshoot the Aside CLI.

| Category | Features | Details |
|---|---|---|
| [Task](#task) | 3 | [features--repl-and-task.md](features--repl-and-task.md) |
| [REPL](#repl) | 3 | [features--repl-and-task.md](features--repl-and-task.md) |
| [MCP](#mcp) | 1 | [features--install-and-mcp.md](features--install-and-mcp.md) |
| [Install](#install) | 2 | [features--install-and-mcp.md](features--install-and-mcp.md) |
| [Troubleshoot](#troubleshoot) | 1 | [features--install-and-mcp.md](features--install-and-mcp.md) |
| [DevTools parity](#devtools-parity) | 6 | [features--devtools-parity.md](features--devtools-parity.md) |
| [Memory](#memory) | 1 | [features--repl-and-task.md](features--repl-and-task.md) |
| [Headless](#headless) | 1 | [features--install-and-mcp.md](features--install-and-mcp.md) |

---

## Task

| Feature | What it does |
|---|---|
| [Task](features--repl-and-task.md#task) | Runs goal-driven multi-step browser tasks under the signed-in account with provider, model and permission controls. |
| [Session control](features--repl-and-task.md#session-control) | Lists, inspects, resumes, steers, queues, stops, archives and deletes running or paused task sessions. |
| [Remote hosts](features--repl-and-task.md#remote-hosts) | Chooses the machine a session runs on through aside host commands and the --host flag and signs the CLI in with aside login. |

---

## REPL

| Feature | What it does |
|---|---|
| [Repl](features--repl-and-task.md#repl) | Runs deterministic Playwright-style browser steps that leave evidence artifacts such as screenshots and PDFs. |
| [Site skills](features--repl-and-task.md#site-skills) | Lists and shows Aside's ready-made site recipes and installs the aside-browser skill into coding agents. |
| [Sub-profiles](features--repl-and-task.md#sub-profiles) | Creates separate cookie jars inside a browser profile so one agent can work several accounts of one site. |

---

## MCP

| Feature | What it does |
|---|---|
| [Mcp](features--install-and-mcp.md#mcp) | Runs the Aside MCP server over local stdio in three modes with four default tools and one registered manual for Code Mode composition. |

---

## Install

| Feature | What it does |
|---|---|
| [Install](features--install-and-mcp.md#install) | Installs the aside CLI on macOS or Linux with the official curl installer and checks the install read-only with the doctor script. |
| [Settings and update](features--install-and-mcp.md#settings-and-update) | Reads the effective aside CLI settings as JSON and names the three switches and the updater that change the machine or account. |

---

## Troubleshoot

| Feature | What it does |
|---|---|
| [Troubleshoot](features--install-and-mcp.md#troubleshoot) | Classifies each aside failure by its real cause from a missing binary to an unbound profile, stays read-only and lets absent capabilities fail closed. |

---

## DevTools parity

| Feature | What it does |
|---|---|
| [Chrome DevTools capability -> Aside repl pattern](features--devtools-parity.md#chrome-devtools-capability---aside-repl-pattern) | Opens, attaches, navigates and closes tabs from the Aside repl, the analog of the Chrome DevTools page commands, with each helper's evidence status. |
| [DOM Inspection and JS Evaluation](features--devtools-parity.md#dom-inspection-and-js-evaluation) | Reads page structure with snapshot(page) and runs page-context JavaScript with page.evaluate in the Aside repl, using ref ids as locator ids. |
| [Screenshots, Element Captures, and PDF](features--devtools-parity.md#screenshots-element-captures-and-pdf) | Captures page images and PDFs with page.screenshot and page.pdf in the Aside repl and proves each artifact by its bytes, while element capture is not recorded. |
| [Console and Network Capture](features--devtools-parity.md#console-and-network-capture) | Reads console lines with page.console.logs() and captures request and response events with page.on listeners, while no native HAR export exists. |
| [Cookies and Web Storage](features--devtools-parity.md#cookies-and-web-storage) | Reads page-visible cookie names and storage keys through page.evaluate in the Aside repl, while page.context is undefined so context cookies stay a gap. |
| [Performance Timing and Web Vitals](features--devtools-parity.md#performance-timing-and-web-vitals) | Measures navigation, paint and resource timing through page.evaluate over the Performance API, while no Lighthouse audit or trace tool exists. |

---

## Memory

| Feature | What it does |
|---|---|
| [Memory and history](features--repl-and-task.md#memory-and-history) | Reads the user's stored memory and browsing history through the aside CLI and the MCP memory mode, read-only. |

---

## Headless

| Feature | What it does |
|---|---|
| [Headless signed-in runs](features--install-and-mcp.md#headless-signed-in-runs) | Runs a headless copy of the Aside profile that carries every login and is driven through the chrome_devtools_headless manual with no window. |

---

## Notes

- Every lane needs the `aside` binary installed and signed in.
- Browser lanes act on live pages under the signed-in account and stay read-only against this workspace, except for artifact writes the operator directs.
- The detail files mark which capabilities were recorded on `2.26.1206.512` and which were not run.
