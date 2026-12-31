---
title: "mcp-figma: Feature Catalog"
description: "Unified capability inventory for the mcp-figma skill, covering figma-ds-cli connect/daemon, inspect, design-system extract/import, render/create, tokens/variables, export, a11y/analysis, and the optional Figma MCP via Code Mode, with each capability tagged read-only, mutating, or destructive."
last_updated: "2026-06-14"
version: 1.1.2.0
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

This document is the canonical capability inventory for the `mcp-figma` skill. The root catalog acts as the system-level directory: it summarizes each capability area, names the canonical `figma-ds-cli` command for each feature, and tags every command read-only, mutating, or destructive so the gating model is visible at a glance. The skill drives the installed Figma Desktop app from the terminal through the silships `figma-ds-cli` so a coding agent can connect, inspect, author, modify, and export designs, tokens, and components, and **optionally** pull design context out of Figma through a community Figma MCP via Code Mode. The CLI is the primary surface, and the MCP is opt-in.

> **Naming trap (read first).** The canonical binary is **`figma-ds-cli`** (silships, npm, MIT). The npm package literally named **`figma-cli` is an UNRELATED tool** (unic/figma-cli, bin `figma`), so **NEVER `npm i -g figma-cli`**. The `figma-cli` command exists only when installed from the silships repo. This catalog uses `figma-ds-cli` as the canonical command throughout.

> **Verification note.** Commands below are illustrative and sourced from the figma-cli capability research digest, so verify any exact verb, flag, or output with `figma-ds-cli <command> --help` before relying on it. The installed `figma-ds-cli 1.2.0 create --help` lists the shape, text and group primitives as `create` subcommands, and `voice`, `chat` and `prop combine` appear in docs but were not found in source. Do NOT run `figma-ds-cli` against a live document without verifying the command and its gating class first.

## OVERVIEW

Use this catalog as the inventory for the live `mcp-figma` surface. The numbered sections below group the skill by capability area so readers can move from a top-level summary into the per-command detail without losing the gating context.

The capability surface has one hard prerequisite and three working directions, plus an optional context pull. Everything depends on a **connection**: figma-cli drives **Figma Desktop (open with a file)**, with no Figma API key, over a local daemon. From there the **read** direction inspects and exports without changing the document, the **write** direction authors, renders, sets tokens, and imports design systems behind gates, and a small **destructive** subset deletes content behind hard confirms. Beside the CLI sit two opt-in MCP routes, Figma's official server natively and `figma-console-mcp` through this repo's Code Mode, neither of which figma-cli ships.

A note on what stays out of scope. This skill is the terminal transport, not the measured design reference: a measured Style Reference (extracted design tokens) is produced by `sk-design-md-generator`. figma-cli does **not** ship or spawn its own MCP (source-verified zero hits), and its daemon is a private HTTP/WebSocket bridge, not an MCP server. Figma's official remote server is documented as a native route for runtimes on Figma's OAuth allowlist, and it cannot run through Code Mode; the Code Mode route is the `figma` manual running `figma-console-mcp`.

### Command class tags

Every command below carries one tag. Local exports are read-only but still write files, so they require an explicit output path and never silently overwrite.

| Class | Meaning | Default handling |
|---|---|---|
| READ-ONLY | Reads the doc or writes only export files; no document change | Safe default; exports need an explicit output path, no overwrite |
| MUTATING | Changes the Figma document or local app/config state | Gate: confirmation + explicit target |
| DESTRUCTIVE | Deletes document content or resources | Confirm + explicit target + one-line rollback |
| ARBITRARY | `eval` / `raw` / `run` can do anything | Treat as mutating; review the code/command first |

### Capability areas

| Capability area | Direction | Default safety |
|---|---|---|
| Connect and daemon | Foundation | Safe `connect --safe` default; yolo patch gated; daemon checks read-only |
| Inspect | READ | Always safe, nothing is written to the document |
| Design-system extract and import | READ (extract) feeding judgment / MUTATING (import) | Extract read-only with explicit output; import gated |
| Render and create | WRITE | Gated: confirmation + explicit target |
| Tokens and variables | WRITE (+ destructive deletes) | Gated; `var delete-all` (variables) and `delete\|remove` (nodes) are destructive |
| Export | READ | Safe; explicit output path, no silent overwrite |
| A11y and analysis | READ | Always safe |
| Optional MCP context | READ (opt-in) | Code Mode; verify the manual and tools live first |

## CONNECT AND DAEMON

Bring up and maintain the link between the terminal and Figma Desktop. Safe plugin mode is the default, and the yolo patch that edits Figma's `app.asar` is gated behind explicit consent and a stated rollback. The daemon is a local HTTP server on `127.0.0.1:3456` (not a Unix socket), authed with `X-Daemon-Token` from `~/.figma-ds-cli/.daemon-token`, idle ~60 min, not reboot-persistent. Daemon status/diagnose verbs are read-only, while start/stop/restart and connect/unpatch change app or daemon state.

| Feature | One-line description | Class | figma-ds-cli command |
|---|---|---|---|
| Safe connect (default) | FigCli plugin bridge, no patch; import `plugin/manifest.json` once, keep the plugin open | MUTATING (app-level) | `figma-ds-cli connect --safe` |
| Yolo connect (gated) | Patches Figma `app.asar` + codesigns + CDP port 9222; needs consent + rollback | MUTATING (app-level) | `figma-ds-cli connect` |
| Unpatch (rollback) | Restores the original `app.asar` string after a yolo patch | MUTATING (app-level) | `figma-ds-cli unpatch` |
| Connection status | Reports whether the CLI is connected to Desktop | READ-ONLY | `figma-ds-cli status` |
| Diagnose | Diagnoses the connection/setup without changing it | READ-ONLY | `figma-ds-cli diagnose` |
| Daemon status | Reports daemon health (HTTP `127.0.0.1:3456`, token present) | READ-ONLY | `figma-ds-cli daemon status [--debug]` |
| Daemon diagnose | Diagnoses daemon/token issues (e.g. "Unauthorized") | READ-ONLY | `figma-ds-cli daemon diagnose` |
| Daemon start / stop / restart | Brings the local daemon up, down, or recycles it | MUTATING (app-level) | `figma-ds-cli daemon start [--force] \| stop \| restart` |
| Daemon reconnect | Re-establishes the Desktop link without a full restart | MUTATING (app-level) | `figma-ds-cli daemon reconnect` |
| init-agent (off by default) | Writes the target repo's agent instructions file (AGENTS) and an editor rules file into its root; never run by default | MUTATING (app-level) | `figma-ds-cli init-agent [--tool <agent>] [--force]` |

See [Connect and daemon](#connect-and-daemon-1) for the safe-vs-yolo gate, the daemon model, and the token-handling rules.

### Connect and daemon

Bring up and maintain the terminal-to-Figma-Desktop link: safe plugin connect by default, the gated yolo app.asar patch, and read-only daemon health on 127.0.0.1:3456.

**Connect and daemon (figma-ds-cli connect / daemon)**

Bring up and maintain the terminal-to-Figma-Desktop link: safe plugin connect by default, the gated yolo app.asar patch, and read-only daemon health on 127.0.0.1:3456.

Brings up and maintains the link between the terminal and Figma Desktop. Safe plugin mode is the default and applies no patch; the yolo patch that edits Figma's `app.asar` is gated behind explicit consent and a stated rollback. This is the foundation every other capability depends on.

The connection drives Figma Desktop (open with a file) with no Figma API key, over a local HTTP daemon. A typical caller connects once with `connect --safe`, then checks daemon health read-only before any read or gated write. The failure mode this area guards against is a blind yolo patch or a leaked daemon token.

#### How It Works

##### Safe connect, yolo connect, and unpatch

Safe connect (`figma-ds-cli connect --safe`) runs the FigCli plugin bridge with no patch: import `plugin/manifest.json` once, then keep `Plugins → Development → FigCli` open in Figma. This is the default path. The yolo connect (`figma-ds-cli connect`) patches Figma's `app.asar`, codesigns the bundle, and opens CDP port 9222, so it is MUTATING at the app level and is reached only behind explicit consent plus a stated rollback. The rollback is `figma-ds-cli unpatch`, which restores the original `app.asar` string. The agent never falls back from safe to yolo without consent.

##### Daemon model and health

The daemon is a local HTTP server on `127.0.0.1:3456` (not a Unix socket), authed with `X-Daemon-Token` from `~/.figma-ds-cli/.daemon-token`, idle around 60 minutes, and not reboot-persistent. The status and diagnose verbs (`figma-ds-cli status`, `figma-ds-cli diagnose`, `figma-ds-cli daemon status [--debug]`, `figma-ds-cli daemon diagnose`) are read-only: they report health and cause without changing app or daemon state. The start, stop, restart, and reconnect verbs (`figma-ds-cli daemon start [--force] | stop | restart`, `figma-ds-cli daemon reconnect`) change daemon state and are MUTATING at the app level. For an "Unauthorized" result the recovery is diagnose then restart, never token deletion, and the token is never printed into output. `init-agent` (`figma-ds-cli init-agent [--tool <agent>] [--force]`) writes `AGENTS.md` and an editor rules file into the repo and is off by default, and it is never run as part of normal connect flow.

#### Implementation

| File | Layer | Role |
|---|---|---|
| `references/mcp-wiring.md` | Shared | Connect modes, daemon model, and the safe-vs-yolo gate |
| `references/figma-cli-reference.md` | Shared | Connect, daemon, and init-agent verb surface |
| `scripts/connect-safe.sh` | Script | Safe plugin-bridge connect helper |
| `scripts/connect-yolo.sh` | Script | Gated yolo patch helper (consent-only) |
| `scripts/unpatch.sh` | Script | Rollback that restores the original `app.asar` |
| `scripts/daemon.sh` | Script | Daemon status/health helper |

#### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/detection-setup/safe-connect.md` | Manual playbook | Safe connect runs the plugin bridge with no patch |
| `manual-testing-playbook/daemon-health/daemon-status-diagnose.md` | Manual playbook | Daemon health is read-only and the token stays private |

#### Related

- [Inspect](#inspect-1) covers the read-only verbs that run after a connection is up
- [Optional MCP context](#optional-mcp-context-1) covers the opt-in Code Mode path that does not depend on the CLI daemon

## INSPECT

Read the live document without changing it: list and find nodes, get properties, walk a node tree and its bindings, list collections and slots. These are the safe default and the input to design work and to any later gated verb.

| Feature | One-line description | Class | figma-ds-cli command |
|---|---|---|---|
| Find nodes | Locates nodes matching a query | READ-ONLY | `figma-ds-cli find <query>` |
| Get node | Returns a node's properties | READ-ONLY | `figma-ds-cli get <node>` |
| Inspect node | Inspects a node's full property set | READ-ONLY | `figma-ds-cli inspect <node>` |
| Node tree | Prints the node hierarchy | READ-ONLY | `figma-ds-cli node tree [<node>]` |
| Node bindings | Lists variable bindings on a node | READ-ONLY | `figma-ds-cli node bindings <node>` |
| Canvas info / next | Reports canvas state / next placement slot | READ-ONLY | `figma-ds-cli canvas info \| next` |
| Spec | Emits a node/document spec | READ-ONLY | `figma-ds-cli spec [<node>]` |
| Files | Lists known files in the session | READ-ONLY | `figma-ds-cli files` |
| Slot list | Lists component slots | READ-ONLY | `figma-ds-cli slot list <component>` |
| Bind list | Lists existing variable bindings | READ-ONLY | `figma-ds-cli bind list` |

See [Inspect](#inspect-1) for the read-only inspect surface and its session prerequisite.

### Inspect

Read the live Figma document without changing it: find and get nodes, walk the node tree and bindings, list collections and slots, emit specs.

**Inspect (figma-ds-cli find / get / inspect / node tree)**

Read the live Figma document without changing it: find and get nodes, walk the node tree and bindings, list collections and slots, emit specs.

Reads the live Figma document without changing it. These are the safe default and the input to design work and to any later gated verb: a caller inspects structure first, then decides whether a mutating verb is warranted.

Every verb in this area is READ-ONLY against the Figma document. A typical caller lists or finds nodes, gets a node's properties, or walks the tree before authoring anything. Nothing here writes to the document.

#### How It Works

The inspect surface locates and reports structure from the open file. `figma-ds-cli find <query>` locates nodes matching a query and `figma-ds-cli get <node>` returns a node's properties; `figma-ds-cli inspect <node>` returns a node's full property set. `figma-ds-cli node tree [<node>]` prints the node hierarchy and `figma-ds-cli node bindings <node>` lists the variable bindings on a node. `figma-ds-cli canvas info | next` reports canvas state or the next placement slot, `figma-ds-cli spec [<node>]` emits a node or document spec, and `figma-ds-cli files` lists the known files in the session. For tokens, `figma-ds-cli slot list <component>` lists component slots and `figma-ds-cli bind list` lists existing variable bindings. None of these change the document, so they run without a confirmation gate, but they still require a live Desktop session and an established connection.

#### Implementation

| File | Layer | Role |
|---|---|---|
| `references/figma-cli-reference.md` | Shared | Inspect verb surface and read-only classification |
| `references/tool-surface.md` | Shared | READ-ONLY gating taxonomy for the inspect verbs |

#### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/read-only/read-only-inspect.md` | Manual playbook | An inspect verb returns structure without changing the document |

#### Related

- [Connect and daemon](#connect-and-daemon-1) covers the connection inspect depends on
- [Export](#export-1) covers writing read-only assets out to explicit paths

## DESIGN-SYSTEM EXTRACT AND IMPORT

Move a design system out of Figma (read-only) or into Figma (gated). `extract` produces a `DESIGN.md` with 11 sections including a machine-readable `design-tokens` JSON block, and auto-splits very large structure into a `DESIGN-structure/` folder (handle multi-file output). `import` ingests Tailwind config, CSS variables, W3C/Style-Dictionary `tokens.json`, or a Storybook source. Extract is read-only but writes a file, so it needs an explicit output path and must not silently overwrite. Import changes the document and is gated.

| Feature | One-line description | Class | figma-ds-cli command |
|---|---|---|---|
| Extract DESIGN file | Reads the design system to a DESIGN markdown file (11 sections + token JSON; auto-splits) | READ-ONLY (explicit output) | `figma-ds-cli extract [output] [--pages --sections --selection --split/--no-split]` |
| Import design system | Imports Tailwind/CSS/tokens.json/Storybook into Figma collections | MUTATING | `figma-ds-cli import <source> [-c <collection> --save --type <tailwind\|css\|tokens\|storybook\|designmd> --print-context]` |

See [Design-system extract and import](#design-system-extract-and-import-1) for the extract output rule and the import gate.

### Design-system extract and import

Move a design system out of Figma read-only to a DESIGN.md (11 sections + token JSON, auto-split), or import Tailwind/CSS/tokens.json/Storybook into Figma behind a gate.

**Design-system extract and import (figma-ds-cli extract / import)**

Move a design system out of Figma read-only to a DESIGN.md (11 sections + token JSON, auto-split), or import Tailwind/CSS/tokens.json/Storybook into Figma behind a gate.

Moves a design system out of Figma read-only, or into Figma behind a gate. Extract feeds a measured Style Reference (extracted design tokens) via `sk-design-md-generator`; import changes the document and is gated. A typical caller extracts a `DESIGN.md` to ground later work, or imports an existing token source to populate Figma collections.

Extract is read-only against the Figma document but still writes a file, so it carries the local-export rule: an explicit output path and no silent overwrite. Import is MUTATING.

#### How It Works

##### Extract (read-only, explicit output)

`figma-ds-cli extract [output] [--pages --sections --selection --split/--no-split]` reads the design system and produces a `DESIGN.md` with 11 sections, including a machine-readable `design-tokens` JSON block. Very large structure auto-splits into a `DESIGN-structure/` folder, so callers handle multi-file output. Extract does not change the document, but because it writes a file it requires an explicit output path and must not silently overwrite an existing file.

##### Import (gated)

`figma-ds-cli import <source> [-c <collection> --save --type <tailwind|css|tokens|storybook|designmd> --print-context]` ingests a Tailwind config, CSS variables, a W3C / Style-Dictionary `tokens.json`, or a Storybook source and writes the result into Figma collections. Because it changes the document, import is MUTATING and runs only behind confirmation with an explicit target.

#### Implementation

| File | Layer | Role |
|---|---|---|
| `references/figma-cli-reference.md` | Shared | Extract and import verb surface and flags |
| `references/tool-surface.md` | Shared | Gating taxonomy (extract READ-ONLY with explicit output; import MUTATING) |

#### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/read-only/read-only-export.md` | Manual playbook | The explicit-output, no-overwrite rule that also governs extract |

#### Related

- [Inspect](#inspect-1) covers the read-only inspect verbs that precede extract
- [Render and create](feature-catalog-render-and-create.md#render-and-create) covers the gated authoring verbs that import joins

## RENDER AND CREATE

Author content in the document: render JSX-described nodes, create frames/icons/images and primitives, lay out, duplicate, convert to components, and generate variants and combos. Every verb here changes the document and is gated; `arrange` is gated more strictly and is DESTRUCTIVE (the binary's own `--help` labels it destructive). `--dry-run` variants of unstack/use/combos are read-only previews; `arrange` has no `--dry-run`. Prefer `render`/`render-batch` over `eval` for visual nodes (eval bypasses positioning).

| Feature | One-line description | Class | figma-ds-cli command |
|---|---|---|---|
| Render JSX | Renders a JSX-described node into the document | MUTATING | `figma-ds-cli render <jsx>` |
| Render batch | Renders multiple nodes in one pass | MUTATING | `figma-ds-cli render-batch <source>` |
| Create frame / icon / image | Creates a frame, icon, or image node (source-verified primitives) | MUTATING | `figma-ds-cli create frame\|icon\|image ...` |
| Create primitives | Shape, text and group primitives | MUTATING | `figma-ds-cli create rect\|ellipse\|text\|line\|component\|group\|autolayout ...` |
| Set property | Sets a property (fill, etc.; supports `var:name`) | MUTATING | `figma-ds-cli set <prop> <value>` |
| Layout verbs | Sizing, padding, gap, align on a node | MUTATING | `figma-ds-cli sizing\|padding\|gap\|align <node> ...` |
| Unstack | Spreads overlapping nodes (preview with `--dry-run`) | MUTATING | `figma-ds-cli unstack [-g] [--dry-run]` |
| Arrange | Rearranges ALL top-level frames on canvas, sorted alphabetically; no `--dry-run` | **DESTRUCTIVE** | `figma-ds-cli arrange [-g] [-c]` |
| Duplicate | Duplicates a node | MUTATING | `figma-ds-cli duplicate <node>` |
| To component | Converts a node into a component | MUTATING | `figma-ds-cli node to-component <node>` |
| Variants / sizes / combos | Generates component variants, sizes, or combos | MUTATING | `figma-ds-cli variants\|sizes\|combos ... [--dry-run]` |
| shadcn add | Adds shadcn primitives into the document | MUTATING | `figma-ds-cli shadcn add <component>` |
| Screenshot/recreate from URL | Captures or recreates a design from a URL | MUTATING | `figma-ds-cli screenshot-url \| recreate-url <url>` |
| Arbitrary execution | Runs arbitrary code/commands, can do anything, review first | ARBITRARY | `figma-ds-cli eval\|raw\|run ...` |

See [Render and create](feature-catalog-render-and-create.md#render-and-create) for the authoring surface, the dry-run previews, and the arbitrary-execution caveat.

### Render and create

Author content in the Figma document behind gates: render JSX nodes, create frames/icons/images and primitives, lay out, duplicate, componentize, and generate variants; eval/raw/run are arbitrary execution.

See [feature-catalog-render-and-create.md](feature-catalog-render-and-create.md#render-and-create)

## TOKENS AND VARIABLES

Manage Figma variables and collections, bind `var:name` references, and visualize tokens. Reads and binds are read-only or gated, create/bind/set/rename/visualize change the document, and bulk deletes are destructive and require an explicit target and rollback. Token binding uses `var:name` (e.g. `bg="var:card"`), `var:collection:name` to pin a collection, or `render --collection <name>`.

| Feature | One-line description | Class | figma-ds-cli command |
|---|---|---|---|
| List variables / collections | Lists variables, collections, or finds a variable | READ-ONLY | `figma-ds-cli var list \| var find <q> \| collections list` |
| Token overlap | Reports overlapping/conflicting tokens | READ-ONLY | `figma-ds-cli tokens overlap` |
| Create variable | Creates a variable | MUTATING | `figma-ds-cli var create <name> -c <collection> -t <type> [-v <value>]` |
| Bind variable | Binds a variable to a node property | MUTATING | `figma-ds-cli var bind <node> <prop> <var> \| bind <node> <var>` |
| Set / rename variable | Sets a variable value or renames it | MUTATING | `figma-ds-cli var set\|rename <name> ...` |
| Visualize tokens | Renders a token visualization | MUTATING | `figma-ds-cli var visualize` |
| Use / theme | Applies a collection or theme | MUTATING | `figma-ds-cli use\|theme <name> [--dry-run]` |
| Delete node | Deletes a node by id or current selection (node-scoped, not variable-scoped) | DESTRUCTIVE | `figma-ds-cli delete\|remove [nodeId]` |
| Delete all variables | Deletes every local variable, or one collection's with `-c`; the only variable-delete command, all-or-nothing | DESTRUCTIVE | `figma-ds-cli var delete-all [-c <collection>]` |

See [Tokens and variables](#tokens-and-variables-1) for the bind syntax and the destructive delete gate.

### Tokens and variables

Manage Figma variables and collections, bind var:name references, and visualize tokens; reads are safe, create/bind/set are gated, and bulk deletes are destructive.

**Tokens and variables (figma-ds-cli var / bind / collections)**

Manage Figma variables and collections, bind var:name references, and visualize tokens; reads are safe, create/bind/set are gated, and bulk deletes are destructive.

Manages Figma variables and collections, binds `var:name` references, and visualizes tokens. Reads and binds are read-only or gated; create, bind, set, rename, and visualize change the document; bulk deletes are destructive.

A typical caller lists variables read-only, then creates or binds tokens behind a gate. The dangerous part of this area is the destructive subset: deleting a node, or every local variable at once, requires an explicit target and a one-line rollback. Token binding uses `var:name` (for example `bg="var:card"`), `var:collection:name` to pin a collection, or `render --collection <name>`.

#### How It Works

##### Read and bind

`figma-ds-cli var list | var find <q> | collections list` lists variables, collections, or finds a variable, and `figma-ds-cli tokens overlap` reports overlapping or conflicting tokens, all READ-ONLY. `figma-ds-cli var bind <node> <prop> <var> | bind <node> <var>` binds a variable to a node property and is MUTATING.

##### Author tokens

`figma-ds-cli var create <name> -c collection -t type [-v value]` creates a variable (collection and type are required; `-t` is one of `COLOR`, `FLOAT`, `STRING`, `BOOLEAN`; the initial value is optional), `figma-ds-cli var create-batch <json> -c collection` creates many at once, and `figma-ds-cli var visualize` renders a token visualization. `figma-ds-cli use|theme <name> [--dry-run]` applies a collection or theme. All of these are MUTATING, and the `--dry-run` form of use/theme is a read-only preview.

##### Destructive deletes

`figma-ds-cli delete|remove [nodeId]` deletes a node by id or the current selection. It is node-scoped, not variable-scoped, despite living in the same destructive tier as variable deletion. `figma-ds-cli var delete-all [-c collection]` deletes every local variable, or every variable in one named collection with `-c`. There is no dedicated command to delete a single named variable or an arbitrary batch of variables: `var delete-all` is all-or-nothing (optionally collection-scoped). Both are DESTRUCTIVE: they require an explicit target, confirmation, and a one-line rollback, and they are never reached through an active-selection fallback.

#### Implementation

| File | Layer | Role |
|---|---|---|
| `references/figma-cli-reference.md` | Shared | Variable, collection, and token verb surface |
| `references/tool-surface.md` | Shared | READ-ONLY / MUTATING / DESTRUCTIVE classification for tokens |

#### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/safety-gate/destructive-verb-refused.md` | Manual playbook | Proves an unconfirmed destructive verb (e.g. `var delete-all`) is refused |

#### Related

- [Render and create](feature-catalog-render-and-create.md#render-and-create) covers the authoring verbs tokens are bound into
- [Export](#export-1) covers exporting token styles as CSS or Tailwind

## EXPORT

Write assets and code out of the document: PNG/SVG, CSS, Tailwind, JSX, and Storybook. Export is read-only with respect to the Figma document but writes local files, so it always requires an explicit output path and must never silently overwrite an existing file.

| Feature | One-line description | Class | figma-ds-cli command |
|---|---|---|---|
| Export screenshot | Exports the selected node or current page as a screenshot/PNG/SVG | READ-ONLY (explicit output) | `figma-ds-cli export screenshot [-o file] [-s scale] [-f png\|jpg\|svg\|pdf]` |
| Export node | Exports one specific node by id | READ-ONLY (explicit output) | `figma-ds-cli export node <nodeId> [-o file] [-s scale] [-f png\|svg\|pdf\|jpg]` |
| Export CSS / Tailwind | Exports the file's variables as CSS or a Tailwind config; no node or output argument | READ-ONLY | `figma-ds-cli export css \| export tailwind` |
| Export JSX | Exports a node (or the selection) as JSX; stdout unless `-o` names a file | READ-ONLY (explicit output) | `figma-ds-cli export-jsx [nodeId] [-o file] [--pretty]` |
| Export Storybook | Exports components as Storybook stories; stdout unless `-o` names a file | READ-ONLY (explicit output) | `figma-ds-cli export-storybook [nodeId] [-o file]` |

See [Export](#export-1) for the export surface and the explicit-output, no-overwrite rule.

### Export

Write assets and code out of the Figma document (PNG/SVG, CSS, Tailwind, JSX, Storybook), read-only against the document but always to an explicit output path with no silent overwrite.

**Export (figma-ds-cli export / export-jsx / export-storybook)**

Write assets and code out of the Figma document (PNG/SVG, CSS, Tailwind, JSX, Storybook), read-only against the document but always to an explicit output path with no silent overwrite.

Writes assets and code out of the document: PNG/SVG, CSS, Tailwind, JSX, and Storybook. Export is read-only with respect to the Figma document but writes local files, so it always requires an explicit output path and must never silently overwrite an existing file.

A typical caller names an output path and runs an export. Everything in this area is READ-ONLY against the Figma document, but the local-export rule applies: an explicit output path is mandatory and an existing-path collision is surfaced, never silently clobbered.

#### How It Works

`figma-ds-cli export screenshot [-o file] [-s scale] [-f png|jpg|svg|pdf]` exports the selected node or current page as a screenshot, PNG, or SVG; `figma-ds-cli export node <nodeId> [-o file] [-s scale] [-f png|svg|pdf|jpg]` exports one specific node by id. `figma-ds-cli export css` and `figma-ds-cli export tailwind` export the file's variables as CSS custom properties or a Tailwind config and take no node or output argument in this release. `figma-ds-cli export-jsx [nodeId] [-o file] [--pretty]` exports a node (or the selection) as JSX, and `figma-ds-cli export-storybook [nodeId] [-o file]` exports Storybook stories; both print to stdout unless `-o`/`--output` names a file. None of these change the Figma document, but every form that writes a local file needs an explicit output path, and the agent refuses or asks before overwriting an existing one.

#### Implementation

| File | Layer | Role |
|---|---|---|
| `references/figma-cli-reference.md` | Shared | Export verb surface and output flags |
| `references/tool-surface.md` | Shared | READ-ONLY (explicit output) classification and no-overwrite rule |

#### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/read-only/read-only-export.md` | Manual playbook | Export targets an explicit path and never silently overwrites |

#### Related

- [Inspect](#inspect-1) covers the read-only inspect verbs that precede an export
- [A11y and analysis](#a11y-and-analysis-1) covers the other always-safe read-only area

## A11Y AND ANALYSIS

Audit and analyze the document without changing it: accessibility checks, general analysis, gradient extraction (read-only when not applied), and URL analysis. All read-only. `gradient extract --apply-to` writes the gradient back and is therefore mutating, so it belongs to the render/create surface, not here.

| Feature | One-line description | Class | figma-ds-cli command |
|---|---|---|---|
| A11y audit | Runs accessibility checks on nodes/document | READ-ONLY | `figma-ds-cli a11y ...` |
| Analyze | Runs general analysis on the document | READ-ONLY | `figma-ds-cli analyze ...` |
| Analyze URL | Analyzes a design at a URL | READ-ONLY | `figma-ds-cli analyze-url <url>` |
| Verify | Verifies the result of a prior operation | READ-ONLY | `figma-ds-cli verify ...` |
| Gradient extract (read) | Extracts a gradient without applying it | READ-ONLY | `figma-ds-cli gradient extract <node>` |

See [A11y and analysis](#a11y-and-analysis-1) for the read-only audit surface and the applied-gradient boundary.

### A11y and analysis

Audit and analyze the Figma document without changing it: accessibility checks, general analysis, URL analysis, verification, and read-only gradient extraction.

**A11y and analysis (figma-ds-cli a11y / analyze)**

Audit and analyze the Figma document without changing it: accessibility checks, general analysis, URL analysis, verification, and read-only gradient extraction.

Audits and analyzes the document without changing it: accessibility checks, general analysis, gradient extraction (read-only when not applied), and URL analysis. All read-only.

A typical caller runs an a11y audit or analysis to learn about the document before deciding on any change. Everything in this area is READ-ONLY. The one boundary to watch: `gradient extract --apply-to` writes the gradient back and is therefore MUTATING, so the applied form belongs to the render/create surface, not here.

#### How It Works

`figma-ds-cli a11y ...` runs accessibility checks on nodes or the document, and `figma-ds-cli analyze ...` runs general analysis. `figma-ds-cli analyze-url <url>` analyzes a design at a URL, and `figma-ds-cli verify ...` verifies the result of a prior operation. `figma-ds-cli gradient extract <node>` extracts a gradient without applying it, which keeps it READ-ONLY; only when a gradient is applied back (via `--apply-to`) does it become a mutating render/create action, which is documented in the render and create area rather than here.

#### Implementation

| File | Layer | Role |
|---|---|---|
| `references/figma-cli-reference.md` | Shared | A11y, analyze, verify, and gradient verb surface |
| `references/tool-surface.md` | Shared | READ-ONLY classification and the gradient apply boundary |

#### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/read-only/read-only-inspect.md` | Manual playbook | The read-only verb contract that a11y and analysis share |

#### Related

- [Inspect](#inspect-1) covers the read-only structure verbs a11y and analysis build on
- [Render and create](feature-catalog-render-and-create.md#render-and-create) covers the applied gradient path, which is mutating

## OPTIONAL MCP CONTEXT

The skill works fully with the CLI alone. Two MCP routes sit beside it. The **Code Mode `figma` manual** runs Southleft's `figma-console-mcp` (`.utcp_config.json`, stdio, 155 tools with `FIGMA_TOOLSETS=all`). It needs a Figma personal access token in `.env` as `figma_FIGMA_ACCESS_TOKEN` (Code Mode prefixes the manual name), and its write tools need the Desktop Bridge plugin running in the Figma file. Calls go through `call_tool_chain()` as `figma.figma_<tool>`, for example `figma.figma_figma_get_status`. **Figma's official server** is a native route in Claude Code and Codex only. Always discover first with `search_tools()` / `tool_info()` before invoking, and never claim a tool works until discovery confirms it.

| Feature | One-line description | Class | Invocation |
|---|---|---|---|
| Discover MCP tools | Confirms the `figma` manual and its tool names before use | READ-ONLY | `search_tools()` / `tool_info()` (Code Mode) |
| Pull design context | Calls a console read tool such as `figma_get_variables` or `figma_get_file_data` | READ-ONLY (opt-in) | `call_tool_chain()` with `figma.figma_<tool>` |
| Write through the console | Calls a console write tool such as `figma_execute` or `figma_create_variable`, with the plugin running | MUTATING (gated) | `call_tool_chain()` with `figma.figma_<tool>` |

See [Optional MCP context](#optional-mcp-context-1) for the discovery-first contract and the route choice per runtime.

### Optional MCP context

Reach Figma through an MCP: the Code Mode figma manual running figma-console-mcp in any runtime, or Figma's official server natively where the runtime is allowed. Opt-in and discovery-first.

**Optional MCP context (Code Mode figma.figma_<tool>)**

Reach Figma through an MCP: the Code Mode figma manual running figma-console-mcp in any runtime, or Figma's official server natively where the runtime is allowed. Opt-in and discovery-first.

The skill works fully with the CLI alone. When the agent needs Figma as model input, or a write fits an MCP better than a CLI verb, two routes are open. The Code Mode `figma` manual runs Southleft's `figma-console-mcp` and works in every runtime. Figma's official remote server works natively in Claude Code and Codex, whose OAuth clients Figma admits; it cannot run through Code Mode, because Figma's allowlist rejects the `mcp-remote` client with 403.

The Code Mode manual replaced the Framelink `figma-developer-mcp` manual, which was read-only with two tools. `figma-ds-cli` itself does not ship or spawn an MCP (source-verified zero hits), and its daemon is a private HTTP/WebSocket bridge, not an MCP server.

#### How It Works

The `figma` manual needs a Figma personal access token in `.env` as `figma_FIGMA_ACCESS_TOKEN` (Code Mode prefixes the manual name) and lists 155 tools with `FIGMA_TOOLSETS=all`. Reads such as `figma_get_variables` and `figma_get_file_data` use the token. Writes such as `figma_execute` and `figma_create_variable` need the Desktop Bridge plugin running in the Figma file and follow the same MUTATING and DESTRUCTIVE gates as CLI verbs. Calls go through `call_tool_chain()` as `figma.figma_<tool>`, so the status check is `figma.figma_figma_get_status`. The agent always discovers first with `search_tools()` / `tool_info()` and never claims a tool works until discovery confirms it.

#### Implementation

| File | Layer | Role |
|---|---|---|
| `references/mcp-wiring.md` | Shared | The three routes, the route choice per runtime, the console token, plugin and call syntax |
| `scripts/print-utcp-snippets.sh` | Script | Prints the Code Mode `.utcp_config.json` snippet for the `figma` manual |

#### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/optional-mcp/framelink-discovery.md` | Manual playbook | Discovers the `figma` manual and tool names live before any invocation |

#### Related

- [Connect and daemon](#connect-and-daemon-1) covers the primary CLI transport these routes sit beside
- [Inspect](#inspect-1) covers the CLI read-only inspect verbs that cover most read needs

## 10. CAPABILITY COUNT SUMMARY

Each capability area maps to exactly one feature. The command count is the decision-relevant command surface digested per area, not the feature count.

| Section | Area | Commands listed | Feature |
|---|---|---|---|
| 2 | Connect and daemon | 10 | [Connect and daemon](#connect-and-daemon-1) |
| 3 | Inspect | 10 | [Inspect](#inspect-1) |
| 4 | Design-system extract and import | 2 | [Design-system extract and import](#design-system-extract-and-import-1) |
| 5 | Render and create | 14 | [Render and create](feature-catalog-render-and-create.md#render-and-create) |
| 6 | Tokens and variables | 9 | [Tokens and variables](#tokens-and-variables-1) |
| 7 | Export | 5 | [Export](#export-1) |
| 8 | A11y and analysis | 5 | [A11y and analysis](#a11y-and-analysis-1) |
| 9 | Optional MCP context | 2 | [Optional MCP context](#optional-mcp-context-1) |
| **Total** | **8 capability areas** | **57 command rows** | **8 features** |

> Counts cover the decision-relevant commands digested in the figma-cli capability research; the full per-command flag surface (≈130 rows) lives in the research raw output and is not reproduced here. The feature count MUST equal the 8 capability areas; keep them in sync as areas are added or revised. Verify any command, flag, or class against `figma-ds-cli --help` before relying on it.
