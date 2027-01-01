---
title: "mcp-figma: Feature Catalog"
description: "Unified capability inventory for the mcp-figma skill, covering figma-ds-cli connect/daemon, inspect, design-system extract/import, render/create, tokens/variables, export, a11y/analysis, and the optional Figma MCP via Code Mode, with each capability tagged read-only, mutating, or destructive."
last_updated: "2026-06-14"
version: 1.1.6.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "figma cli"
  - "figma-ds-cli"
  - "feature catalog"
  - "figma connect"
  - "figma-ds-cli connect --safe"
  - "figma daemon status"
  - "figma yolo connect"
  - "figma unpatch"
  - "figma inspect"
  - "figma find nodes"
  - "figma node tree"
  - "figma get node"
  - "read-only figma inspect"
  - "figma extract design system"
  - "figma DESIGN.md"
  - "figma import tokens"
  - "figma import design system"
  - "design tokens json"
  - "figma variables"
  - "figma var bind"
  - "figma tokens"
  - "figma var delete-all"
  - "var:name binding"
  - "figma export"
  - "figma export css"
  - "figma export-jsx"
  - "figma export-storybook"
  - "export figma asset"
  - "figma a11y audit"
  - "figma analyze"
  - "figma analyze-url"
  - "figma gradient extract"
  - "figma verify"
  - "figma mcp"
  - "figma-console-mcp"
  - "figma code mode"
  - "figma_FIGMA_ACCESS_TOKEN"
  - "pull figma design context"
---

# mcp-figma: Feature Catalog

## Overview

`mcp-figma` drives the installed Figma Desktop app from the terminal through the silships `figma-ds-cli` to connect, inspect, author, modify and export designs, tokens and components. A coding agent uses it when it works with a live Figma document.

| Category | Features | Details |
|---|---|---|
| [Connect and daemon](#connect-and-daemon) | 1 | [features.md](features.md) |
| [Inspect](#inspect) | 1 | [features.md](features.md) |
| [Design-system extract and import](#design-system-extract-and-import) | 1 | [features.md](features.md) |
| [Render and create](#render-and-create) | 1 | [features.md](features.md) |
| [Tokens and variables](#tokens-and-variables) | 1 | [features.md](features.md) |
| [Export](#export) | 1 | [features.md](features.md) |
| [A11Y and analysis](#a11y-and-analysis) | 1 | [features.md](features.md) |
| [Optional MCP context](#optional-mcp-context) | 1 | [features.md](features.md) |

---

## Connect and daemon

| Feature | What it does |
|---|---|
| [Connect and daemon](features.md#connect-and-daemon) | Bring up and keep the terminal to Figma Desktop link, with a safe plugin connect by default and a consent-gated yolo patch. |

---

## Inspect

| Feature | What it does |
|---|---|
| [Inspect](features.md#inspect) | Read the live Figma document without changing it: find and get nodes, walk the tree and bindings, list files, slots and specs. |

---

## Design-system extract and import

| Feature | What it does |
|---|---|
| [Design-system extract and import](features.md#design-system-extract-and-import) | Move a design system out of Figma read-only into a DESIGN.md file, or import token sources into Figma collections behind a gate. |

---

## Render and create

| Feature | What it does |
|---|---|
| [Render and create](features.md#render-and-create) | Author content in the Figma document behind gates, from JSX renders and create primitives to layout, variants and combos. |

---

## Tokens and variables

| Feature | What it does |
|---|---|
| [Tokens and variables](features.md#tokens-and-variables) | Manage Figma variables and collections, bind var:name references and visualize tokens, with gated writes and destructive bulk deletes. |

---

## Export

| Feature | What it does |
|---|---|
| [Export](features.md#export) | Write assets and code out of the document, such as screenshots, CSS, Tailwind, JSX and Storybook, with an explicit output path when writing local files. |

---

## A11Y and analysis

| Feature | What it does |
|---|---|
| [A11y and analysis](features.md#a11y-and-analysis) | Audit and analyze the document without changing it, with accessibility checks, general analysis, URL analysis, verification and gradient extraction. |

---

## Optional MCP context

| Feature | What it does |
|---|---|
| [Optional MCP context](features.md#optional-mcp-context) | Reach Figma through an opt-in MCP, either the Code Mode figma manual or Figma's official server where the runtime allows it. |

---

## Notes

- The canonical binary is `figma-ds-cli` from silships (npm, MIT).
- The npm package `figma-cli` is an unrelated tool (unic/figma-cli, bin `figma`). Never run `npm i -g figma-cli`.
- The `figma-cli` command exists only when it is installed from the silships repo.
- Verify any verb, flag or output with `figma-ds-cli <command> --help` before relying on it.
- Do not run `figma-ds-cli` against a live document without verifying the command and its gating class first.
- The docs mention `voice`, `chat` and `prop combine`, but the source has no such commands.
