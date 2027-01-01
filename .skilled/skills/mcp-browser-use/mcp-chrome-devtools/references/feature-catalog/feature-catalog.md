---
title: "mcp-chrome-devtools: Feature Catalog"
description: "Unified feature inventory for the mcp-chrome-devtools skill: the bdg CLI (primary, 300+ CDP methods across 53 domains) and the Chrome DevTools MCP via Code Mode (fallback, 29 exposed tools, dual isolated instances plus a live instance in the user's own Chrome)."
version: 1.0.14.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "mcp-chrome-devtools feature catalog"
---

# mcp-chrome-devtools: Feature Catalog

## Overview

The mcp-chrome-devtools skill routes browser debugging between the bdg CLI and the Chrome DevTools MCP. An AI agent uses it to debug, test and audit web pages.

| Category | Features | Details |
|---|---|---|
| [CLI bdg lifecycle](#cli-bdg-lifecycle) | 4 | [features--cli.md](features--cli.md) |
| [Protocol discovery](#protocol-discovery) | 4 | [features--cli.md](features--cli.md) |
| [DOM and screenshot](#dom-and-screenshot) | 4 | [features--cli.md](features--cli.md) |
| [Console and network](#console-and-network) | 3 | [features--cli.md](features--cli.md) |
| [MCP parallel instances](#mcp-parallel-instances) | 8 | [features--mcp-parallel-instances.md](features--mcp-parallel-instances.md) |
| [Automation and performance](#automation-and-performance) | 4 | [features--cli.md](features--cli.md) |
| [Recovery and troubleshooting](#recovery-and-troubleshooting) | 5 | [features--cli.md](features--cli.md) |

---

## CLI bdg lifecycle

| Feature | What it does |
|---|---|
| [Install + version](features--cli.md#install--version) | Verify the bdg CLI is installed and reports its version before browser work. |
| [Session start](features--cli.md#session-start) | Start a CDP browser session on a URL with bdg. |
| [Session status](features--cli.md#session-status) | Check whether a browser session is active before sending CDP commands. |
| [Session stop](features--cli.md#session-stop) | Terminate the active session and release the browser process. |

---

## Protocol discovery

| Feature | What it does |
|---|---|
| [List CDP domains](features--cli.md#list-cdp-domains) | List the 53 CDP domains the live browser exposes. |
| [Describe domain or method](features--cli.md#describe-domain-or-method) | Describe a CDP domain or inspect one method's signature. |
| [Search CDP methods](features--cli.md#search-cdp-methods) | Find CDP methods by keyword in the live catalog. |
| [Raw CDP execution](features--cli.md#raw-cdp-execution) | Execute any discovered CDP method with optional JSON parameters. |

---

## DOM and screenshot

| Feature | What it does |
|---|---|
| [Query selector](features--cli.md#query-selector) | Find page elements by CSS selector and read their text content. |
| [Eval JavaScript](features--cli.md#eval-javascript) | Run JavaScript in the page context and return the result. |
| [Screenshot capture](features--cli.md#screenshot-capture) | Write a PNG screenshot of the current page to a file. |
| [Viewport emulation](features--cli.md#viewport-emulation) | Emulate device viewport sizes for responsive testing. |

---

## Console and network

| Feature | What it does |
|---|---|
| [Console logs](features--cli.md#console-logs) | Read console messages from the active page as JSON. |
| [Cookie management](features--cli.md#cookie-management) | Read and inject browser cookies for authenticated flows. |
| [HAR export](features--cli.md#har-export) | Export network activity as a HAR file for jq analysis. |

---

## MCP parallel instances

| Feature | What it does |
|---|---|
| [Code Mode invocation](features--mcp-parallel-instances.md#code-mode-invocation) | Runs every MCP browser call inside Code Mode `call_tool_chain()` with the manual namespace naming for each tool. |
| [Dual-instance parallel](features--mcp-parallel-instances.md#dual-instance-parallel) | Drives `chrome_devtools_1` and `chrome_devtools_2` as two isolated browsers from one Code Mode call, one call after another. |
| [Page management](features--mcp-parallel-instances.md#page-management) | Opens, switches and closes tabs within one MCP instance with `new_page`, `select_page` and `close_page`. |
| [Context isolation](features--mcp-parallel-instances.md#context-isolation) | Gives each isolated manual its own browser process and cookie storage with `--isolated=true`, so instances never share state. |
| [Session cleanup](features--mcp-parallel-instances.md#session-cleanup) | Wraps Code Mode browser calls in `try/finally` so `close_page` always runs and no browser process leaks. |
| [Live instance](features--mcp-parallel-instances.md#live-instance) | Attaches `chrome_devtools_live` to the Chrome you already have open for signed-in work in background tabs it opens and closes itself. |
| [Headless instance](features--mcp-parallel-instances.md#headless-instance) | Drives the headless signed-in browser on port 9333 through `chrome_devtools_headless`, so signed-in work runs with no window. |
| [Lighthouse and performance trace](features--mcp-parallel-instances.md#lighthouse-and-performance-trace) | Scores accessibility, SEO and best practices with `lighthouse_audit` and measures Core Web Vitals with the trace tools, MCP lane only. |

---

## Automation and performance

| Feature | What it does |
|---|---|
| [Performance baseline](features--cli.md#performance-baseline) | Capture metrics, HAR, screenshot, console and DOM stats in one baseline run. |
| [Animation testing](features--cli.md#animation-testing) | Assert animation performance against configurable thresholds with exit codes. |
| [Multi-viewport testing](features--cli.md#multi-viewport-testing) | Test rendering across desktop, laptop, tablet and phone viewports. |
| [CI integration](features--cli.md#ci-integration) | Chain the example scripts in CI with set -e and their exit codes. |

---

## Recovery and troubleshooting

| Feature | What it does |
|---|---|
| [Missing browser](features--cli.md#missing-browser) | Fix the error when no Chrome, Chromium or Edge browser is found. |
| [Dead session recovery](features--cli.md#dead-session-recovery) | Recover after the browser process dies with stop and a fresh start. |
| [Port conflict](features--cli.md#port-conflict) | Free port 9222 when another process holds the CDP debugging port. |
| [Linux sandbox errors](features--cli.md#linux-sandbox-errors) | Fix Failed to move to new namespace with ordered sandbox fixes. |
| [Cleanup leak detection](features--cli.md#cleanup-leak-detection) | Detect leaked Chrome processes by counting them across bdg stop. |

---

## Notes

- Use the MCP lane when browser work chains with other Code Mode tools.
- The skill runs natively on macOS and Linux. Windows works through WSL only.
- The two isolated manuals launch `chrome-devtools-mcp` over stdio via `npx`.
- MCP tool names are a subset of CDP. The pinned `chrome-devtools-mcp@0.26.0` exposes them from `tools/list`.
- The registered-state snapshot of all four manuals lives in `../../assets/utcp-chrome-devtools-manuals.md`.
- Exact prompts, commands, expected signals and pass/fail criteria live in `../../manual-testing-playbook/manual-testing-playbook.md`.
